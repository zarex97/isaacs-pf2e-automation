/**
 * One encounter: initiative, rounds, turns, until one side is down or the round cap is reached.
 *
 * Positions are on pf2e's grid (engine/grid.mjs, #154): 5-foot squares, every second diagonal 10 feet. Each side
 * starts in a row facing the other `startDistance` feet apart, its back line 25 feet behind; reach, range, areas
 * and flanking are read off where creatures stand, and a Stride ends on a free square, flanking when it can.
 *
 * Events a plugin may hang off (`plugin.on[name](payload)`): encounterStart, turnStart, rollRolled, rollJudged,
 * beforeDamage (lower `hit.amount` to reduce the damage — a champion's reaction),
 * actionStart, actionEnd, moved, shieldBlocked, reacting (set `reaction.cancelled` to stop a Reactive Strike), disrupting (clear `disruption.disrupted` to keep the action), actionDisrupted, strike, save, check, damage, healed, downed, died, effectApplied,
 * actionsLost, sustainStarted, sustained, sustainEnded, turnEnd, encounterEnd. Payloads carry the fight and the
 * combatants involved.
 *
 * Sustained spells (engine/sustain.mjs) lapse at the end of their caster's turn unless Sustained in it, and end at the
 * start of its turn once past their maximum. A spec's `freeSustain: { feature, spellsOnly }` Sustains its best running
 * spell for nothing as each of its turns begins (Effortless Concentration), and is credited with the action it saved.
 */
import { restore, snapshot } from "./rewind.mjs";
import { centreOf, distance as gridDistance, inReach, moveToward, retreat, walk as feetBetween } from "./grid.mjs";
import { placeSides, setFight } from "./grid.mjs";
import { addEffect, endOfTurnDecrements, has, tickExpiries, valueOf } from "../rules/conditions.mjs";
import { applyIWR } from "../rules/damage.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS, judge } from "../rules/degree.mjs";
import { bestSustain, choose as greedyChoose, conditionPrice, effectsWorth, isPricing, planValue, priorityOf, threatPerAction } from "../policy/greedy.mjs";
import { dealDamage, execute, speedOf, strike as strikeAction, sustainSpell } from "./actions.mjs";
import { atom as makeAtom, atomKey, conditionAtom, modifierAtom } from "../atoms/atom.mjs";
import { spend, turnOf, waste } from "../atoms/ledger.mjs";
import { grantedBy, mark, Telemetry, alliesOf, foesOf, isRanged, isUp, makeCombatant, reachOf, saveOf, skillOf } from "./state.mjs";
import { dropAll, expire, lapse } from "./sustain.mjs";
import { grabbedFails } from "./holds.mjs";
import { tickAfflictions } from "./affliction.mjs";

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
     * @param o.pool         whose Hit Points are the party's (default: the party), for how deep a fight cut into them
     * @param o.number       which fight of the day this is (1 for the first): a paired run's dice are its own
     * @param o.fightsLeft   fights left in the day, this one included (1 for the last; a spec may hold a use for it)
     */
    constructor(o) {
        this.rng = o.rng;
        // Kept so the fight draws from its random source exactly as before the grid: the line's flanking coin's salt.
        this.flankSalt = Math.floor(o.rng.next() * 4294967296) | 0;
        this.telemetry = o.telemetry ?? new Telemetry();
        this.roundCap = o.roundCap ?? 10;
        this.plugins = [...(o.plugins ?? [])];
        this.allowance = o.allowance ?? (() => true);
        this.fightsLeft = o.fightsLeft ?? 1;
        // Whose Hit Points are the party's, the dead and the down of earlier fights included: a shared pool counts once.
        this.pool = (o.pool ?? o.party).filter((c) => c.spec && !c.spec.sharesHp);
        this.poolMax = this.pool.reduce((s, c) => s + c.spec.hp, 0);
        this.peak = 0;
        // Keyed dice (lib/rng.mjs, a paired run): which fight of the day this is, and how often each turn has been begun.
        this.number = o.number ?? 1;
        this.begun = new Map();
        // How creatures pick targets (#159): "priority" (focus and protection by Priority) or "expected" (the most
        // expected damage, closing on the nearest foe — the targeting before #159).
        this.targeting = o.targeting ?? "priority";
        const start = o.startDistance ?? 30;
        const enemies = o.enemies.map((e) => (e.spec ? e : makeCombatant(e, start)));
        // Formation (engine/grid.mjs placeSides): each side's front line in a row `start` feet from the other's, and a
        // spec with `formation: "back"` 25 feet behind its own, so a foe must get past the front (and its Reactive
        // Strikes) to reach it.
        placeSides(o.party, enemies, start);
        setFight(this);
        this.combatants = [...o.party, ...enemies];
        this.byId = new Map(this.combatants.map((c) => [c.id, c]));
        for (const c of this.combatants) for (const p of c.spec.plugins ?? []) this.plugins.push({ ...p, owner: c });
        this.round = 0;
        this.downs = 0;
        this.log = o.log ?? null;
    }

    emit(name, payload) {
        for (const p of this.plugins) {
            const fn = p.on?.[name];
            if (!fn) continue;
            const before = grantedBy(p.owner ?? null);
            const die = name === "rollRolled" ? payload.rolled.die : null;
            const ready = !!this.telemetry.ledger && !!p.owner && !p.owner.reactionUsed;
            const outer = this.telemetry.last;
            if (ready) this.telemetry.last = null;
            fn({ fight: this, ...payload, owner: p.owner });
            // Whoever's code changed the die is credited for it (resolve.mjs), by the name it gave or by its plugin's.
            if (die != null && payload.rolled.die !== die) {
                const changes = (payload.rolled.changes ??= []);
                if (changes.at(-1)?.die !== payload.rolled.die) changes.push({ source: p.owner?.id ?? null, feature: payload.rolled.by ?? `${p.id ?? "a feature"}: a die changed`, die: payload.rolled.die });
                payload.rolled.by = null;
            }
            // A reaction taken in a plugin's code is its feature's: the one it was credited to as it ran, or the plugin's own name.
            if (ready && p.owner.reactionUsed) {
                const [seat, feature] = this.telemetry.last ?? [];
                spend(this.telemetry.ledger, p.owner.seat, seat === p.owner.seat && feature ? feature : p.id ?? "a reaction", { reactions: 1 });
            }
            // Code run inside other code leaves the outer one's name as it found it, unless it had none.
            if (ready) this.telemetry.last ??= outer;
            grantedBy(before);
        }
        if (this.telemetry.ledger && name === "died") leftOver(this, payload.target);
        if (this.log) this.log.push({ round: this.round, event: name, ...summarise(payload) });
    }

    /** The share of the party's Hit Points missing now. */
    missing() {
        return this.poolMax > 0 ? 1 - this.pool.reduce((s, c) => s + (c.dead ? 0 : Math.max(0, c.hp)), 0) / this.poolMax : 0;
    }

    allows(actor, action) {
        return this.allowance(actor, action);
    }

    sideUp(side) {
        return this.combatants.some((c) => c.side === side && isUp(c));
    }

    run() {
        setFight(this);
        this.peak = this.missing();
        for (const c of this.combatants) {
            c.used = new Map();
            c.immuneTo = new Set();
            c.recharging = new Map();
            c.sustaining = [];
        }
        const partyHpStart = this.party().reduce((s, c) => s + Math.max(0, c.hp), 0);
        // Standing effects (a spec's `standing`: compiled feats and features) are on from the first roll of every fight.
        for (const c of this.combatants) for (const s of c.spec.standing ?? []) addEffect(c, { ...s }, c.id);
        this.emit("encounterStart", {});
        // A combatant that can turn time back (engine/rewind.mjs): the fight keeps the turns' starts it may go back to.
        const rewinders = this.combatants.filter((c) => c.spec.rewinds);
        const any = rewinders.some((c) => c.spec.rewinds.any);
        this.history = rewinders.length ? new Map() : null;
        if (rewinders.some((c) => c.spec.rewinds.fight)) this.history.set("start", [snapshot(this)]);
        let order = this.initiative();
        let outcome = "timeout";
        while (this.round < this.roundCap) {
            this.round += 1;
            this.telemetry.round = this.round;
            for (let i = 0; i < order.length; i++) {
                const c = order[i];
                if (this.history && !c.dead && (any || c.spec.rewinds)) this.history.set(c.id, [...(this.history.get(c.id) ?? []).slice(-1), snapshot(this, { of: c.id })]);
                if (c.dead) {
                    // A dead caster sustains nothing.
                    if (c.sustaining?.length) dropAll(this, c);
                    tickAfflictions(this, c);
                    continue;
                }
                this.turn(c);
                if (this.asked) {
                    const back = this.unwind();
                    if (back.of) i = order.findIndex((o) => o.id === back.of) - 1;
                    else {
                        // The encounter over again, from the roll for initiative.
                        order = this.initiative();
                        this.round = 1;
                        i = -1;
                    }
                    continue;
                }
                if (!this.sideUp("enemy")) { outcome = "cleared"; break; }
                if (!this.sideUp("party")) { outcome = "tpk"; break; }
            }
            if (outcome !== "timeout") break;
        }
        this.emit("encounterEnd", { outcome });
        if (this.telemetry.ledger) for (const c of this.combatants) leftOver(this, c);
        const party = this.party();
        return {
            outcome,
            rounds: this.round,
            partyHpStart,
            partyHpEnd: party.reduce((s, c) => s + Math.max(0, c.hp), 0),
            partyMaxHp: party.reduce((s, c) => s + c.maxHp, 0),
            downs: this.downs,
            peak: this.peak,
            deaths: party.filter((c) => c.dead).length,
        };
    }

    /**
     * Ask for time to go back (`spec.rewinds`): to the start of the last turn of `of` (`ago: 1` from inside that creature's own
     * turn, whose start is the latest one kept), or with `start` to the roll for initiative. It happens once the action under
     * way is over; `after()` then runs on the board as it was, before the turn is taken again. False if no such moment is kept.
     */
    rewind({ of = null, ago = 0, start = false, after = null }) {
        const kept = this.history?.get(start ? "start" : of) ?? [];
        const snap = kept[kept.length - 1 - ago];
        if (!snap || this.asked) return false;
        this.asked = { snap, after };
        return true;
    }

    unwind() {
        const { snap, after } = this.asked;
        this.asked = null;
        restore(this, snap);
        // What was kept after that moment has not happened; the moment itself is spent (the turn keeps its own start again).
        for (const [k, kept] of this.history) this.history.set(k, kept.filter((s) => s.n < snap.n));
        this.emit("rewound", { to: snap });
        after?.();
        return snap;
    }

    party() {
        return this.combatants.filter((c) => c.side === "party");
    }

    /** Perception for everyone, with what an effect adds to it (`initiative`); ties go to the enemies, as pf2e breaks them for the GM's creatures. */
    initiative() {
        if (this.rng.at) this.rekey(0, 1);
        // `warnsAllies` (Scout's Warning): the best such bonus of a side goes to its others.
        const warned = (c) => Math.max(0, ...this.combatants.filter((o) => o !== c && o.side === c.side).map((o) => o.spec.warnsAllies ?? 0));
        const rolls = this.combatants.map((c) => ({ c, v: this.rng.die(20) + (c.spec.perception ?? 0) + (c.effects ?? []).reduce((s, e) => s + (e.initiative ?? 0), 0) + warned(c) + (c.side === "enemy" ? 0.5 : 0) }));
        // `goesLast` (After You): it rolls nothing that counts, and acts after everyone.
        for (const r of rolls) if (r.c.spec.goesLast) r.v = -Infinity;
        rolls.sort((a, b) => b.v - a.v);
        return rolls.map((r) => r.c);
    }

    /** Dice of their own for a moment of the fight. A turn taken again (a rewind) is begun again, with other dice. */
    rekey(round, slot) {
        const key = `${round}:${slot}`;
        const times = (this.begun.get(key) ?? 0) + 1;
        this.begun.set(key, times);
        this.rng.at(this.number, round, slot, times);
    }

    turn(c) {
        if (this.rng.at) this.rekey(this.round, 10 + this.combatants.indexOf(c));
        // A companion acts when its owner commands it (`commandAction`), inside the owner's turn, unless it is
        // independent; its own turn only keeps its bookkeeping.
        if (c.spec.companionOf && !c.spec.independent) return this.endTurn(c);
        // What each creature's action is worth, and the damage it faces, are steers: read once a round, or when someone falls (greedy.mjs `memo`).
        const standing = `${this.round}:${this.combatants.reduce((n, o) => n + (isUp(o) ? 1 : 0), 0)}`;
        const steers = this.steersFor === standing ? this.steers : new Map();
        [this.steersFor, this.steers] = [standing, steers];
        this.memo = new Map(steers);
        this.memo.keep = steers;
        for (const o of this.combatants) tickExpiries(o, c.id, "start");
        tickAfflictions(this, c);
        if (c.sustaining?.length) expire(this, c);
        for (const [id, left] of c.recharging) if (left <= 1) c.recharging.delete(id); else c.recharging.set(id, left - 1);
        c.reactionUsed = false;
        c.attacksMade = 0;
        c.actionsLeft = 3;

        if (has(c, "dying")) this.recoveryCheck(c);
        if (!isUp(c)) return this.endTurn(c);

        if (has(c, "quickened")) c.actionsLeft = 4;
        this.loseActions(c);
        this.creditHeld(c);
        this.emit("turnStart", { actor: c });
        if (this.asked) return;
        this.freeSustain(c);
        if (this.lostTurn(c)) return this.endTurn(c);

        if (this.telemetry.ledger) {
            this.told = new Set();
            if (!c.spec.companionOf) turnOf(this.telemetry.ledger, c.seat);
        }
        const policy = c.spec.policy?.choose ?? greedyChoose;
        for (let guard = 0; guard < 8 && c.actionsLeft > 0 && isUp(c) && foesOf(this, c).length; guard++) {
            const choice = policy(this, c);
            if (!choice) break;
            this.creditForcedStride(c, choice);
            execute(this, c, choice);
            if (this.asked) return;
        }
        if (c.spec.spare && !c.spec.companionOf && isUp(c)) this.spareActions(c, policy);
        if (this.asked) return;
        this.endTurn(c);
    }

    /**
     * A Build's `spare: { actions, only }`: that many more actions at the end of each turn, for the actions `only(action)` accepts and
     * nothing else (and closing in to use them). It measures competition (atoms, Task 11): what one feature costs another by taking
     * the actions both want. No Paizo class or homebrew Build has one; only a measuring spec sets it.
     */
    spareActions(c, policy) {
        c.allowed = new Set(c.spec.actions.filter(c.spec.spare.only));
        c.actionsLeft = c.spec.spare.actions ?? 1;
        try {
            for (let guard = 0; guard < 4 && c.allowed.size && c.actionsLeft > 0 && isUp(c) && foesOf(this, c).length; guard++) {
                const choice = policy(this, c);
                if (!choice) break;
                execute(this, c, choice);
                if (this.asked) return;
            }
        } finally {
            delete c.allowed;
            c.actionsLeft = 0;
        }
    }

    /**
     * A creature brought into the fight (a summon spell, a raised corpse): a companion on its caster's side and seat, whose damage is
     * its caster's, set down within 30 feet of the nearest foe and acting when its caster Sustains it (`subTurn`).
     */
    summon(owner, spec, { life = 10 } = {}) {
        const id = `${owner.id}:summon:${(this.summoned = (this.summoned ?? 0) + 1)}`;
        const c = makeCombatant({ ...spec, id, name: spec.name ?? id, side: owner.side, seat: owner.seat, companionOf: owner.id, plugins: [], formation: undefined }, { ...owner.position });
        c.summonedRound = this.round;
        c.summonLife = life;
        this.combatants.push(c);
        this.byId.set(id, c);
        const foe = foesOf(this, owner).filter(isUp).sort((a, b) => gridDistance(owner, a) - gridDistance(owner, b))[0];
        if (foe) moveToward(this, c, foe, 30, 5);
        return c;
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
        this.creditDenial(source, lost, shadow, by.feature, by);
        this.emit("actionsLost", { actor: c, lost, source, shadow });
    }

    /**
     * Paralyzed and petrified take the whole turn; fleeing spends it running from the nearest foe; confused spends
     * it at random — a Strike at whoever stands nearest, friend or foe, else a Stride toward someone (#155). The turn
     * it would have had is priced as a Shadow turn and credited to whoever imposed the condition. Returns whether the
     * turn is gone.
     */
    lostTurn(c) {
        const slug = ["paralyzed", "petrified", "fleeing", "confused"].find((s) => has(c, s));
        if (!slug) return false;
        const cond = c.conditions.get(slug);
        const actions = c.actionsLeft;
        const held = new Map(c.conditions);
        c.conditions.delete(slug);
        this.memo = new Map();
        const shadow = planValue(this, c, actions);
        c.conditions = held;
        this.memo = new Map();
        this.creditDenial(cond.source, actions, shadow, cond.feature, cond);
        this.emit("actionsLost", { actor: c, lost: actions, source: cond.source, shadow });
        if (slug === "fleeing") {
            const near = foesOf(this, c).filter(isUp).sort((a, b) => this.dist(c, a) - this.dist(c, b))[0];
            if (near) retreat(this, c, near, Math.min(2, actions) * (c.spec.speed ?? 25));
        } else if (slug === "confused") {
            for (let i = 0; i < actions && isUp(c); i++) this.confusedAction(c);
        }
        c.actionsLeft = 0;
        return true;
    }

    dist(a, b) {
        return Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
    }

    /** One confused action: a melee Strike at a random creature in reach, else a Stride toward a random one. */
    confusedAction(c) {
        const others = this.combatants.filter((o) => o !== c && isUp(o));
        if (!others.length) return;
        const melee = c.spec.actions.filter((a) => a.kind === "strike" && !isRanged(a));
        const inRange = melee.length ? others.filter((o) => melee.some((a) => inReach(c, o, a.reach ?? 5))) : [];
        if (inRange.length) {
            const t = this.rng.pick(inRange);
            const a = melee.find((x) => inReach(c, t, x.reach ?? 5));
            strikeAction(this, c, { action: a, targets: [t] }, { attacksMade: c.attacksMade });
            c.attacksMade += 1;
        } else {
            moveToward(this, c, this.rng.pick(others), c.spec.speed ?? 25, 5);
        }
    }

    /**
     * Conditions that hold a creature without taking its actions — grabbed, immobilized, restrained, fascinated —
     * cost it the plan it cannot make: the turn priced with and without each, and the difference credited to whoever
     * imposed it (#155).
     */
    creditHeld(c) {
        for (const slug of ["grabbed", "immobilized", "restrained", "fascinated"]) {
            const cond = c.conditions.get(slug);
            if (!cond?.source) continue;
            const source = this.byId.get(cond.source);
            if (!source || source.side === c.side) continue;
            const held = new Map(c.conditions);
            this.memo = new Map();
            const now = planValue(this, c, c.actionsLeft);
            c.conditions.delete(slug);
            this.memo = new Map();
            const free = planValue(this, c, c.actionsLeft);
            c.conditions = held;
            this.memo = new Map();
            if (free > now) this.creditDenial(cond.source, 0, free - now, cond.feature, cond);
        }
    }

    /** What effects landing on `target` are worth to `actor`'s side (policy/greedy.mjs effectsWorth): roll credit. */
    effectsWorth(actor, target, effects) {
        if (!effects?.length) return 0;
        return effectsWorth(this, actor, target, effects);
    }

    /**
     * A condition taken off before it ends — a cleanse, a counteract — is Condition averted: what it would still have
     * cost its bearer, credited to whoever took it off (mitigated for a friend, denial undone for a foe's).
     */
    creditRemoval(actor, bearer, cond, feature = null) {
        if (!isUp(bearer) || bearer.side !== actor.side) return;
        // Priced as though it were not there yet: the condition is lifted for the reading, then put back for the caller.
        const rounds = Math.min(3, cond.expiry?.turns ?? 2);
        bearer.conditions.delete(cond.slug);
        const priced = conditionPrice(this, bearer, cond.slug, cond.value ?? 1) * rounds;
        bearer.conditions.set(cond.slug, cond);
        this.telemetry.add(actor.seat, "mitigated", Math.max(0, priced), feature);
    }

    /**
     * Stupefied: a spell is lost on a failed DC 5 + value flat check (pf2e). The action spent is denied, credited to
     * whoever stupefied the caster. Returns whether the spell is lost.
     */
    stupefiedFails(c, action) {
        const cond = c.conditions.get("stupefied");
        if (!cond || !action.spell) return false;
        if (judge(this.rng.die(20), 0, 5 + cond.value) >= SUCCESS) return false;
        const cost = action.cost ?? 1;
        this.creditDenial(cond.source, cost, cost * threatPerAction(this, c), cond.feature, cond);
        this.emit("actionDisrupted", { actor: c, action });
        return true;
    }

    /** Grabbed: a manipulate action lost to the flat check is denied, credited to whoever holds the creature. */
    grabbedFails(c, action, traits) {
        const cond = grabbedFails(this, c, traits);
        if (!cond) return false;
        const cost = typeof action.cost === "number" ? action.cost : 1;
        this.creditDenial(cond.source, cost, cost * threatPerAction(this, c), cond.feature, cond);
        this.emit("actionDisrupted", { actor: c, action });
        return true;
    }

    /** `by` is the condition that took the actions, or an Atom's key: what the Ledger files it under. */
    creditDenial(source, actions, value, feature = null, by = null) {
        const s = this.byId.get(source);
        if (!s || s.side === undefined) return;
        this.telemetry.add(s.seat, "actionsDenied", actions);
        const key = this.telemetry.ledger ? (typeof by === "string" ? by : by ? conditionAtom(by) : null) : null;
        this.telemetry.add(s.seat, "denialValue", Math.max(0, value), feature, key);
        mark(this, s, "triggered", feature, key);
        if (value > 0) mark(this, s, "changed", feature, key);
    }

    /** Standing up from prone, or Striding back after a shove, is an action someone else made it spend. */
    creditForcedStride(c, choice) {
        const kind = choice.action.kind;
        let source = null;
        let feature = null;
        let by = null;
        if (kind === "stand") ({ source = null, feature = null } = by = c.conditions.get("prone") ?? {});
        else if (kind === "stride" && c.displacedBy) [source, feature, by] = [c.displacedBy, c.displacedFeature ?? null, c.displacedAtom ?? null];
        if (kind === "stride") c.displacedBy = null;
        // Kited (#156): a foe that stepped out of this creature's reach made it spend this Stride to close again —
        // the damage that action would have dealt is damage the foe avoided by where it stood.
        if (kind === "stride" && c.kitedBy) {
            const kiter = this.byId.get(c.kitedBy);
            c.kitedBy = null;
            if (kiter && kiter.side !== c.side) {
                const avoided = planValue(this, c, c.actionsLeft) - planValue(this, c, c.actionsLeft - 1);
                if (avoided > 0) this.telemetry.add(kiter.seat, "mitigated", avoided, "kiting");
            }
        }
        if (!source || source === c.id) return;
        const shadow = planValue(this, c, c.actionsLeft) - planValue(this, c, c.actionsLeft - 1);
        this.creditDenial(source, 1, shadow, feature, by);
        this.emit("actionsLost", { actor: c, lost: 1, source, shadow });
    }

    /**
     * After a creature moves of its own accord (engine/grid.mjs): each foe whose reach it was in and is no longer is
     * marked kited by it, so the Stride that foe spends to close again is credited as damage avoided (#156).
     */
    afterMove(c, from) {
        if (!isUp(c)) return;
        this.emit("moved", { actor: c, from });
        const was = { spec: c.spec, position: from };
        for (const f of foesOf(this, c)) {
            if (!isUp(f)) continue;
            const r = reachOf(f);
            if (r && inReach(f, was, r) && !inReach(f, c, r)) f.kitedBy = c.id;
        }
    }

    /** Tumble Through (#199): Acrobatics against the foe's Reflex DC; a success lets the mover cross its space. */
    tumble(c, foe) {
        const degree = judge(this.rng.die(20), skillOf(c, "acrobatics"), 10 + saveOf(foe, "reflex"));
        this.emit("tumble", { actor: c, foe, degree });
        return degree >= SUCCESS;
    }

    /**
     * Where a Stride took `c` (engine/grid.mjs): with a Ledger, the Strides its Speed past 25 feet and its reach past 5 feet
     * saved it, each worth the action it could spend on something else.
     */
    arrived(c, from, target) {
        if (!this.telemetry.ledger || !target?.spec || isPricing() || c.actionsLeft < 1) return;
        const speed = speedOf(c);
        const walked = feetBetween(from, c.position);
        const short = Math.max(0, gridDistance(c, target) - 5);
        if (speed <= 25 && !short) return;
        const turns = (feet, pace) => Math.max(1, Math.ceil(feet / pace));
        const plain = turns(walked + short, 25);
        const reached = turns(walked, 25);
        const saved = [["reachFrom", "reach", plain - reached], ["speedFrom", "Speed", reached - turns(walked, speed)]].filter(([, , n]) => n > 0);
        if (!saved.length) return;
        const action = Math.max(0, planValue(this, c, c.actionsLeft) - planValue(this, c, c.actionsLeft - 1));
        for (const [from2, name, n] of saved) {
            const feature = c.spec[from2] ?? name;
            const key = atomKey(makeAtom({ kind: "movement", slug: `${name} saves a Stride`, aim: "self" }));
            mark(this, c, "changed", feature, key, n);
            if (action) mark(this, c, "inside", feature, key, n * action);
        }
    }

    /**
     * Bodies in the way (#199): a creature stopped short of a target a straight line would have reached loses about an
     * action of its offence, credited to the foes standing in the way, under Mitigated.
     */
    creditBlocked(mover, blockers) {
        const worth = threatPerAction(this, mover) / blockers.length;
        for (const b of blockers) this.telemetry.add(b.seat, "mitigated", worth, "body-block");
    }

    /**
     * A party line (#199): a party member closing on a foe prefers a square between it and the ally it most wants kept
     * up (its highest Priority, within 30 feet of that foe) — the body in the way. 1 for such a square, else 0.
     */
    squareBonus(c, target, spot) {
        if (c.side !== "party" || this.targeting !== "priority" || !target?.spec || isPricing()) return 0;
        // Who that is changes by the turn, not by the square.
        const key = `ward:${c.id}`;
        if (!this.memo?.has(key)) (this.memo ??= new Map()).set(key, alliesOf(this, c).filter((a) => a !== c && isUp(a)).sort((a, b) => priorityOf(this, b) - priorityOf(this, a))[0] ?? null);
        const ward = this.memo.get(key);
        if (!ward || gridDistance(target, ward) > 30) return 0;
        const p = centreOf(spot);
        const a = centreOf(target);
        const b = centreOf(ward);
        const vx = b.x - a.x, vy = b.y - a.y;
        const len = Math.hypot(vx, vy) || 1;
        const along = ((p.x - a.x) * vx + (p.y - a.y) * vy) / len;
        const across = Math.abs((p.x - a.x) * vy - (p.y - a.y) * vx) / len;
        return along > 0 && along < len && across <= 5 ? 1 : 0;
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
        if (this.telemetry.ledger) lastedTurn(this, c);
        c.kitedBy = null;
        if (!c.dead) this.persistentDamage(c);
        if (c.sustaining?.length) lapse(this, c);
        endOfTurnDecrements(c);
        for (const o of this.combatants) tickExpiries(o, c.id, "end");
        this.emit("turnEnd", { actor: c });
    }

    /**
     * Each persistent damage at the end of its bearer's turn, then a flat check to end it: DC 15, or the effect's own
     * `dc` (21 for one no check ends). Two of one type do not add up: the larger stays (#209).
     */
    persistentDamage(c) {
        const keep = [];
        const largest = new Map();
        for (const p of c.persistent) if (!largest.has(p.type) || averageOf(p.formula) > averageOf(largest.get(p.type).formula)) largest.set(p.type, p);
        for (const p of largest.values()) {
            const amount = rollFormula(p.formula, this.rng);
            const actor = this.byId.get(p.source) ?? null;
            dealDamage(this, { actor, target: c, byType: new Map([[p.type, amount]]), feature: p.feature ?? null, atom: p.atom ?? null });
            if (this.rng.die(20) < (p.dc ?? 15)) keep.push(p);
        }
        c.persistent = c.dead ? [] : keep;
    }
}

/** What a creature carries that somebody put there: each condition, and each modifier of each effect, as `[source, feature, key, rounds left]`. */
function carried(fight, c) {
    const out = [];
    for (const cond of c.conditions.values()) if (cond.source != null) out.push([fight.byId.get(cond.source), cond.feature, conditionAtom(cond), cond.expiry?.turns ?? (cond.slug === "frightened" ? cond.value : null)]);
    for (const e of c.effects) if (e.source != null) for (const m of e.modifiers ?? []) out.push([fight.byId.get(e.source), e.feature ?? e.slug, modifierAtom({ type: "untyped", ...m, of: e }), e.expiry?.turns ?? null]);
    return out.filter(([by]) => by);
}

/** A turn of `c` ends: whatever is on it has lasted a round more. */
function lastedTurn(fight, c) {
    if (c.dead || c.hp <= 0) return;
    for (const [by, feature, key] of carried(fight, c)) mark(fight, by, "lasted", feature, key);
}

/** `c` died, or the fight is over: the rounds its conditions and effects still had are spent on nobody. */
function leftOver(fight, c) {
    if (!c || c.told === fight) return;
    c.told = fight;
    for (const [by, feature, key, turns] of carried(fight, c)) if (turns > 0) waste(fight.telemetry.ledger, by.seat, feature, key, "unused", turns);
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
