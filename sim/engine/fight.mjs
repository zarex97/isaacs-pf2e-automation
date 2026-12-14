/**
 * One encounter: initiative, rounds, turns, until one side is down or the round cap is reached.
 *
 * Positions are one-dimensional (the range-band model): the party starts at 0 and the enemies at `startDistance`
 * feet. Distance is the gap between two numbers; reach, range, areas and flanking are all read off it. That keeps
 * what positioning costs in pf2e — Striding to close, Reactive Strike on the way, Reach mattering — without a grid.
 *
 * Events a plugin may hang off (`plugin.on[name](payload)`): encounterStart, turnStart, rollRolled, rollJudged,
 * beforeDamage (lower `hit.amount` to reduce the damage — a champion's reaction),
 * actionStart, actionEnd, disrupting (clear `disruption.disrupted` to keep the action), actionDisrupted, strike, save, check, damage, healed, downed, died, effectApplied,
 * actionsLost, sustainStarted, sustained, sustainEnded, turnEnd, encounterEnd. Payloads carry the fight and the
 * combatants involved.
 *
 * Sustained spells (engine/sustain.mjs) lapse at the end of their caster's turn unless Sustained in it, and end at the
 * start of its turn once past their maximum. A spec's `freeSustain: { feature, spellsOnly }` Sustains its best running
 * spell for nothing as each of its turns begins (Effortless Concentration), and is credited with the action it saved.
 */
import { addEffect, endOfTurnDecrements, has, tickExpiries, valueOf } from "../rules/conditions.mjs";
import { applyIWR } from "../rules/damage.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS, judge } from "../rules/degree.mjs";
import { bestSustain, choose as greedyChoose, planValue } from "../policy/greedy.mjs";
import { dealDamage, execute, sustainSpell } from "./actions.mjs";
import { Telemetry, foesOf, isUp, makeCombatant } from "./state.mjs";
import { dropAll, expire, lapse } from "./sustain.mjs";

export class Fight {
    /**
     * @param o.party        combatants (already made, so a day can carry them between fights)
     * @param o.enemies      enemy specs or combatants
     * @param o.rng          seeded generator
     * @param o.plugins      [{ id, on: { event: fn } }]
     * @param o.telemetry    a Telemetry to add to (one is made if absent)
     * @param o.roundCap     rounds before the fight counts as unfinished (default 10)
     * @param o.startDistance feet between the sides at the start (default 30)
     * @param o.allowance    (combatant, action) → may it be used in this fight (the day's resource plan)
     * @param o.fightsLeft   fights left in the day, this one included (1 for the last; a spec may hold a use for it)
     */
    constructor(o) {
        this.rng = o.rng;
        // Flanking positions (engine/actions.mjs flankers): a chance per pair and round, salted per fight.
        this.flankChance = o.flankChance;
        this.flankSalt = Math.floor(o.rng.next() * 4294967296) | 0;
        this.telemetry = o.telemetry ?? new Telemetry();
        this.roundCap = o.roundCap ?? 10;
        this.plugins = [...(o.plugins ?? [])];
        this.allowance = o.allowance ?? (() => true);
        this.fightsLeft = o.fightsLeft ?? 1;
        const start = o.startDistance ?? 30;
        const enemies = o.enemies.map((e) => (e.spec ? e : makeCombatant(e, start)));
        // Formation: a spec with `formation: "back"` starts 25 feet behind its side's line, so a foe must get past
        // the front (and its Reactive Strikes) to reach it.
        const back = (c) => (c.spec.formation === "back" ? c.spec.backDistance ?? 25 : 0);
        for (const e of enemies) e.position = start + back(e);
        for (const p of o.party) p.position = -back(p);
        this.combatants = [...o.party, ...enemies];
        this.byId = new Map(this.combatants.map((c) => [c.id, c]));
        for (const c of this.combatants) for (const p of c.spec.plugins ?? []) this.plugins.push({ ...p, owner: c });
        this.round = 0;
        this.downs = 0;
        this.log = o.log ?? null;
    }

    emit(name, payload) {
        for (const p of this.plugins) p.on?.[name]?.({ fight: this, ...payload, owner: p.owner });
        if (this.log) this.log.push({ round: this.round, event: name, ...summarise(payload) });
    }

    allows(actor, action) {
        return this.allowance(actor, action);
    }

    sideUp(side) {
        return this.combatants.some((c) => c.side === side && isUp(c));
    }

    run() {
        for (const c of this.combatants) {
            c.used = new Map();
            c.immuneTo = new Set();
            c.sustaining = [];
        }
        const partyHpStart = this.party().reduce((s, c) => s + Math.max(0, c.hp), 0);
        // Standing effects (a spec's `standing`: compiled feats and features) are on from the first roll of every fight.
        for (const c of this.combatants) for (const s of c.spec.standing ?? []) addEffect(c, { ...s }, c.id);
        this.emit("encounterStart", {});
        const order = this.initiative();
        let outcome = "timeout";
        while (this.round < this.roundCap) {
            this.round += 1;
            for (const c of order) {
                if (c.dead) {
                    // A dead caster sustains nothing.
                    if (c.sustaining?.length) dropAll(this, c);
                    continue;
                }
                this.turn(c);
                if (!this.sideUp("enemy")) { outcome = "cleared"; break; }
                if (!this.sideUp("party")) { outcome = "tpk"; break; }
            }
            if (outcome !== "timeout") break;
        }
        this.emit("encounterEnd", { outcome });
        const party = this.party();
        return {
            outcome,
            rounds: this.round,
            partyHpStart,
            partyHpEnd: party.reduce((s, c) => s + Math.max(0, c.hp), 0),
            partyMaxHp: party.reduce((s, c) => s + c.maxHp, 0),
            downs: this.downs,
            deaths: party.filter((c) => c.dead).length,
        };
    }

    party() {
        return this.combatants.filter((c) => c.side === "party");
    }

    /** Perception for everyone; ties go to the enemies, as pf2e breaks them for the GM's creatures. */
    initiative() {
        const rolls = this.combatants.map((c) => ({ c, v: this.rng.die(20) + (c.spec.perception ?? 0) + (c.side === "enemy" ? 0.5 : 0) }));
        rolls.sort((a, b) => b.v - a.v);
        return rolls.map((r) => r.c);
    }

    turn(c) {
        // A companion acts when its owner commands it (`commandAction`), inside the owner's turn, unless it is
        // independent; its own turn only keeps its bookkeeping.
        if (c.spec.companionOf && !c.spec.independent) return this.endTurn(c);
        this.memo = new Map();
        for (const o of this.combatants) tickExpiries(o, c.id, "start");
        if (c.sustaining?.length) expire(this, c);
        c.reactionUsed = false;
        c.attacksMade = 0;
        c.actionsLeft = 3;

        if (has(c, "dying")) this.recoveryCheck(c);
        if (!isUp(c)) return this.endTurn(c);

        this.loseActions(c);
        this.emit("turnStart", { actor: c });
        this.freeSustain(c);

        const policy = c.spec.policy?.choose ?? greedyChoose;
        for (let guard = 0; guard < 8 && c.actionsLeft > 0 && isUp(c) && foesOf(this, c).length; guard++) {
            const choice = policy(this, c);
            if (!choice) break;
            this.creditForcedStride(c, choice);
            execute(this, c, choice);
        }
        this.endTurn(c);
    }

    /**
     * A combatant's actions inside another's turn: a commanded companion's. No start-of-turn bookkeeping, just the
     * policy choosing up to `actions` actions.
     */
    subTurn(c, actions) {
        if (!isUp(c)) return;
        const keep = this.memo;
        this.memo = new Map();
        c.actionsLeft = actions;
        c.attacksMade = 0;
        const policy = c.spec.policy?.choose ?? greedyChoose;
        for (let guard = 0; guard < 6 && c.actionsLeft > 0 && isUp(c) && foesOf(this, c).length; guard++) {
            const choice = policy(this, c);
            if (!choice) break;
            execute(this, c, choice);
        }
        this.memo = keep;
    }

    /**
     * Stunned and slowed take actions at the start of the turn. The lost actions are priced as a Shadow turn — the
     * plan the creature would have made with them, less the plan it can make without — and credited to whoever
     * imposed the condition.
     */
    loseActions(c) {
        const stunned = c.conditions.get("stunned");
        const slowed = c.conditions.get("slowed");
        const fromStun = stunned ? Math.min(3, stunned.value) : 0;
        const fromSlow = slowed ? Math.min(3, slowed.value) : 0;
        const lost = Math.max(fromStun, fromSlow);
        if (!lost) return;
        const by = fromStun >= fromSlow ? stunned : slowed;
        const source = by.source;
        const full = planValue(this, c, 3);
        const left = 3 - lost;
        const shadow = full - planValue(this, c, left);
        c.actionsLeft = left;
        if (stunned) {
            stunned.value -= fromStun;
            if (stunned.value <= 0) c.conditions.delete("stunned");
        }
        this.creditDenial(source, lost, shadow, by.feature);
        this.emit("actionsLost", { actor: c, lost, source, shadow });
    }

    creditDenial(source, actions, value, feature = null) {
        const s = this.byId.get(source);
        if (!s || s.side === undefined) return;
        this.telemetry.add(s.seat, "actionsDenied", actions);
        this.telemetry.add(s.seat, "denialValue", Math.max(0, value), feature);
    }

    /** Standing up from prone, or Striding back after a shove, is an action someone else made it spend. */
    creditForcedStride(c, choice) {
        const kind = choice.action.kind;
        let source = null;
        let feature = null;
        if (kind === "stand") ({ source = null, feature = null } = c.conditions.get("prone") ?? {});
        else if (kind === "stride" && c.displacedBy) [source, feature] = [c.displacedBy, c.displacedFeature ?? null];
        if (kind === "stride") c.displacedBy = null;
        if (!source || source === c.id) return;
        const shadow = planValue(this, c, c.actionsLeft) - planValue(this, c, c.actionsLeft - 1);
        this.creditDenial(source, 1, shadow, feature);
        this.emit("actionsLost", { actor: c, lost: 1, source, shadow });
    }

    /** Flat DC 10 + dying: critical success −2, success −1, failure +1, critical failure +2. */
    recoveryCheck(c) {
        const dying = valueOf(c, "dying");
        const degree = judge(this.rng.die(20), 0, 10 + dying);
        const d = c.conditions.get("dying");
        d.value += degree === CRITICAL_SUCCESS ? -2 : degree === SUCCESS ? -1 : degree === FAILURE ? 1 : 2;
        if (d.value <= 0) {
            c.conditions.delete("dying");
            c.conditions.set("wounded", { slug: "wounded", value: valueOf(c, "wounded") + 1, source: null, expiry: null });
        } else if (d.value >= 4 - valueOf(c, "doomed")) {
            c.dead = true;
            this.telemetry.add(c.seat, "deaths", 1);
            this.emit("died", { target: c });
        }
    }

    /**
     * Effortless Concentration (feats/class/shared-class-feats/level-16/effortless-concentration.json): as the turn
     * begins, the effects of a Sustain for one of the caster's active class spells — the one the policy values most.
     */
    freeSustain(c) {
        const free = c.spec.freeSustain;
        if (!free || !isUp(c) || !c.sustaining?.length) return;
        const best = bestSustain(this, c, free.spellsOnly ? (e) => !!e.action.spell : null);
        if (!best) return;
        sustainSpell(this, c, best.sustain, { again: best.again, feature: free.feature });
        this.telemetry.add(c.seat, "actionsSaved", 1, free.feature);
    }

    endTurn(c) {
        if (!c.dead) this.persistentDamage(c);
        if (c.sustaining?.length) lapse(this, c);
        endOfTurnDecrements(c);
        for (const o of this.combatants) tickExpiries(o, c.id, "end");
        this.emit("turnEnd", { actor: c });
    }

    /** Each persistent damage at the end of its bearer's turn, then a DC 15 flat check to end it. */
    persistentDamage(c) {
        const keep = [];
        for (const p of c.persistent) {
            const amount = rollFormula(p.formula, this.rng);
            const actor = this.byId.get(p.source) ?? null;
            dealDamage(this, { actor, target: c, byType: new Map([[p.type, amount]]), feature: p.feature ?? null });
            if (this.rng.die(20) < 15) keep.push(p);
        }
        c.persistent = c.dead ? [] : keep;
    }
}

function summarise(payload) {
    const out = {};
    for (const [k, v] of Object.entries(payload ?? {})) {
        if (v && typeof v === "object" && "spec" in v) out[k] = v.id;
        else if (v && typeof v === "object" && "kind" in v && "id" in v) out[k] = v.id;
        else if (typeof v !== "object" && typeof v !== "function") out[k] = v;
    }
    return out;
}

export { applyIWR };
