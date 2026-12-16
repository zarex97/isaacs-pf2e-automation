/**
 * The Necromancer's feats beside the first ones written: each read from `packs/pf2e/feats/class/necromancer/**` and the grave
 * spells they teach (`spells/focus/necromancer/*.json`).
 *
 *   extraActions(K, cfg)          what it does on its turn
 *   infused(actions, r, struck)   Infuse Void's variants of the grave spells that deal damage
 *   vampiric(actions)             Vampiric Spell's variants of the spells that do
 *   extraPlugin(K, cfg)           its reactions, the fields it leaves, and what the shapes do after
 *
 * `K` carries necromancer.mjs's own helpers: `stateOf`, `thrallsOf`, `raiseThrall`, `destroyThrall`, `saveSpec`.
 */
import { addCondition, has } from "../../rules/conditions.mjs";
import { averageOf } from "../../rules/dice.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../../rules/degree.mjs";
import { checkAction, dealDamage, heal, saveAction, strike } from "../../engine/actions.mjs";
import { endAffliction, expose } from "../../engine/affliction.mjs";
import { saveEV, strikeEV } from "../../engine/ev.mjs";
import { moveToward } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, hasTrait, isRanged, isUp, makeCombatant } from "../../engine/state.mjs";
import { effectValue, pressureOn, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { levelDC } from "../inventor/core.mjs";
import { maneuversOf } from "../weapon-traits.mjs";

const FOCUS = { spell: true, resource: { focus: 1 } };
const living = (c) => !hasTrait(c, "undead", "construct");
const bodies = (fight, owner) => fight.combatants.filter((c) => isUp(c) && !c.spec.thrall && c !== owner);
const held = (c) => ["grabbed", "immobilized", "restrained"].some((s) => has(c, s));
const spot = (position) => ({ spec: {}, position: { ...position } });
/** The foes less the friends a field would hold, each friend dearer. */
const balance = (fight, owner, at, feet) => bodies(fight, owner).filter((c) => distance(c, at) <= feet).reduce((s, c) => s + (c.side === owner.side ? -1.5 : 1), 0);

/** What a possessed creature would do with one of its Strikes: the best of them on a neighbour of its own side. */
function turned(fight, owner, t, attacksMade) {
    let best = null;
    for (const a of t.spec.actions.filter((x) => x.kind === "strike" && !x.spell)) {
        for (const f of foesOf(fight, owner)) {
            if (f === t || !isUp(f) || distance(t, f) > (isRanged(a) ? (a.range ?? 30) : (a.reach ?? 5))) continue;
            const v = strikeEV(fight, t, a, f, { attacksMade });
            if (!best || v > best.v) best = { a, f, v };
        }
    }
    return best;
}

/** The creature that would rise strongest from this fight's dead. */
const corpse = (fight, owner) => fight.combatants.filter((c) => c.dead && c.side !== owner.side && !c.raised && !hasTrait(c, "construct") && c.spec.companionOf == null && c.spec.actions.some((a) => a.kind === "strike"))
    .sort((a, b) => b.level - a.level)[0];

/** Two actions of a reanimated creature: its best Strike twice, on the foe it hurts most (the plan would price its owner's turn, and that turn this one). */
function risen(fight, owner, c) {
    const blow = (n) => Math.max(0, ...c.spec.actions.flatMap((a) => foesOf(fight, owner).filter(isUp).map((f) => strikeEV(fight, c, a, f, { attacksMade: n }))));
    return blow(0) + blow(1);
}

function asReanimated(c) {
    const strikes = c.spec.actions.filter((a) => a.kind === "strike" && !a.spell).map((a) => ({ ...a, effects: undefined, onHit: undefined, onCrit: undefined }));
    return { ...c.spec, name: `${c.spec.name} (reanimated)`, hp: 100, iwr: undefined, reactions: [], actions: strikes, resources: undefined, diesAtZero: true };
}

export function extraActions(K, cfg) {
    const { cantripRank: r, feats } = cfg;
    const out = [];
    if (feats.has("desperate-surge")) {
        // desperate-surge.json (10th), once per 10 minutes: a Grapple or a Trip on the spell attack.
        for (const m of maneuversOf({ traits: ["trip", "grapple"], reach: 5 })) {
            const act = { ...m, id: `desperate-${m.id}`, feature: "desperate-surge", skill: "desperate-surge" };
            out.push({
                id: act.id, name: `Desperate Surge (${m.name})`, kind: "custom", cost: 1, traits: ["attack", "necromancer"], feature: "desperate-surge",
                candidates: (fight, owner) => (K.stateOf(owner).surged === fight ? [] : foesOf(fight, owner).filter((f) => isUp(f) && distance(owner, f) <= 5 && !has(f, m.id === "trip" ? "prone" : "grabbed")).map((f) => ({ targets: [f] }))),
                score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: act, targets: cand.targets }, state),
                run: (fight, owner, choice) => { K.stateOf(owner).surged = fight; checkAction(fight, owner, { action: act, targets: choice.targets }); },
            });
        }
    }
    if (feats.has("march-of-the-dead")) {
        // march-of-the-dead.json (8th), 3 actions, once a day: the thralls within 60 feet Stride; a foe three of them stand beside saves, or is slowed 1 and encumbered to the next turn.
        const heavy = ["slowed", "clumsy"].map((slug) => ({ type: "condition", slug, value: 1, duration: { turns: 1, phase: "start" } }));
        const weigh = K.saveSpec("march-of-the-dead", "fortitude", { basic: false, effects: { failure: heavy, criticalFailure: heavy } });
        const surrounded = (fight, owner) => {
            const free = new Set(K.thrallsOf(fight, owner).filter((t) => !t.spec.tendril && distance(owner, t) <= 60));
            const pairs = [];
            for (const f of foesOf(fight, owner).filter(isUp).sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a))) {
                const go = [...free].filter((t) => distance(t, f) <= (t.spec.speed ?? 15) + 5).sort((a, b) => distance(a, f) - distance(b, f)).slice(0, 3);
                if (go.length < 3) continue;
                for (const t of go) free.delete(t);
                pairs.push([f, go]);
            }
            return pairs;
        };
        out.push({
            id: "march-of-the-dead", name: "March of the Dead", kind: "custom", cost: 3, traits: ["necromancer"], feature: "march-of-the-dead", frequency: { per: "day", max: 1 },
            candidates: (fight, owner) => { const s = surrounded(fight, owner); return s.length ? [{ targets: s.map((x) => x[0]), sent: s }] : []; },
            score: (fight, owner, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, owner, { action: weigh, targets: [t] }, state), 0),
            run: (fight, owner, choice) => {
                for (const [f, go] of choice.sent) for (const t of go) moveToward(fight, t, f, t.spec.speed ?? 15, 5);
                const caught = foesOf(fight, owner).filter((f) => isUp(f) && K.thrallsOf(fight, owner).filter((t) => distance(t, f) <= 5).length >= 3);
                if (caught.length) saveAction(fight, owner, { action: weigh, targets: caught });
            },
        });
    }
    if (feats.has("collateral-reinforcement")) {
        // collateral-reinforcement.json (6th): the thralls are immune to areas for a round.
        const blasts = (f) => isUp(f) && f.spec.actions.some((a) => a.kind === "save" && a.area && a.area.type !== "single");
        out.push({
            id: "collateral-reinforcement", name: "Collateral Reinforcement", kind: "custom", cost: 1, traits: ["necromancer"], feature: "collateral-reinforcement",
            candidates: (fight, owner) => (K.stateOf(owner).sheltered === fight.round || K.thrallsOf(fight, owner).length < 3 || !foesOf(fight, owner).some(blasts) ? [] : [{ targets: [] }]),
            score: (fight, owner) => 0.08 * K.thrallsOf(fight, owner).length * threatPerAction(fight, owner),
            run: (fight, owner) => { K.stateOf(owner).sheltered = fight.round; },
        });
    }
    if (feats.has("ghostly-stride") && cfg.weapon) {
        // ghostly-stride.json (4th): half the Speed, through enemies, answered by nothing.
        const reach = cfg.weapon.reach ?? 5;
        out.push({
            id: "ghostly-stride", name: "Ghostly Stride", kind: "custom", cost: 1, traits: [], feature: "ghostly-stride",
            candidates: (fight, owner) => (held(owner) || foesOf(fight, owner).some((f) => isUp(f) && distance(owner, f) <= reach) ? [] : foesOf(fight, owner).filter((f) => isUp(f) && distance(owner, f) <= reach + 10).map((f) => ({ targets: [f] }))),
            score: (fight, owner, cand, state) => (state.actionsLeft < 2 ? 0 : 0.92 * scoreOf(fight, owner, { action: cfg.weapon, targets: cand.targets }, state)),
            run: (fight, owner, choice) => {
                fight.tumble = () => true;
                try { moveToward(fight, owner, choice.targets[0], 10, reach); } finally { delete fight.tumble; }
            },
        });
    }
    if (feats.has("sanguine-transference") && r >= 4) {
        // sanguine-transference.json (8th), a Focus Point, 1 action, 60 feet: the necromancer and a thrall change places; nothing answers it, and nothing holds the necromancer.
        const beside = (fight, owner, c, feet) => foesOf(fight, owner).filter((f) => isUp(f) && distance(c, f) <= feet);
        out.push({
            id: "sanguine-transference", name: "Sanguine Transference", kind: "custom", cost: 1, ...FOCUS, traits: ["concentrate", "focus", "manipulate", "necromancer"], feature: "sanguine-transference",
            candidates: (fight, owner) => {
                const list = K.thrallsOf(fight, owner).filter((t) => t.spec.hp === 1 && !t.spec.tendril && distance(owner, t) <= 60);
                const pressed = beside(fight, owner, owner, 5).length > 0;
                // The reaper goes to a foe, the puppeteer away from one.
                if (cfg.weapon) return pressed ? [] : list.flatMap((t) => beside(fight, owner, t, 5).map((f) => ({ targets: [f], thrall: t }))).slice(0, 4);
                return pressed ? list.filter((t) => !beside(fight, owner, t, 10).length).slice(0, 2).map((t) => ({ targets: [], thrall: t })) : [];
            },
            score: (fight, owner, cand, state) => (cfg.weapon ? (state.actionsLeft < 2 ? 0 : 0.9 * scoreOf(fight, owner, { action: cfg.weapon, targets: cand.targets }, state)) : 0.3 * pressureOn(fight, owner)) - 0.4 * threatPerAction(fight, owner),
            run: (fight, owner, choice) => {
                [owner.position, choice.thrall.position] = [{ ...choice.thrall.position }, { ...owner.position }];
                for (const s of ["grabbed", "restrained", "immobilized"]) if (owner.conditions.get(s)?.source) owner.conditions.delete(s);
            },
        });
    }
    if (feats.has("blossoming-gore") && r >= 5) {
        // blossoming-gore.json (10th), 2 actions, 60 feet: a thrall falls and roses cover 20 feet about it for a minute: bleed to whoever enters or starts a turn there, friends too, and a save against drained at the turn's end.
        const bleed = 10 + 2 * (r - 5);
        out.push({
            id: "blossoming-gore", name: "Blossoming Gore", kind: "custom", cost: 2, ...FOCUS, traits: ["concentrate", "focus", "manipulate", "necromancer", "thrall"], feature: "blossoming-gore",
            candidates: (fight, owner) => (K.stateOf(owner).roses?.fight === fight ? [] : K.thrallsOf(fight, owner).filter((t) => t.spec.hp === 1 && distance(owner, t) <= 60).map((t) => ({ targets: [], thrall: t, n: balance(fight, owner, t, 20) })).filter((c) => c.n > 0).sort((a, b) => b.n - a.n).slice(0, 2)),
            score: (fight, owner, cand) => cand.n * 1.8 * bleed,
            run: (fight, owner, choice) => {
                K.stateOf(owner).roses = { fight, at: spot(choice.thrall.position), bleed };
                K.destroyThrall(fight, owner, choice.thrall, cfg);
            },
        });
    }
    if (feats.has("temporary-possession") && r >= 8) {
        // temporary-possession.json (16th), 1 action: a thrall falls; a foe within 15 feet of it, Will, incapacitation: 1, 2 or 3 of its actions are the necromancer's, its Strikes on their penalty; then it is stunned 1.
        const save = { ...K.saveSpec("temporary-possession", "will", { basic: false }), incapacitation: true, rank: r };
        const actions = [3, 2, 1, 0];
        out.push({
            id: "temporary-possession", name: "Temporary Possession", kind: "custom", cost: 1, ...FOCUS, traits: ["concentrate", "focus", "incapacitation", "manipulate", "necromancer", "possession"], feature: "temporary-possession",
            candidates: (fight, owner) => K.thrallsOf(fight, owner).filter((t) => t.spec.hp === 1 && distance(owner, t) <= 30).flatMap((t) => foesOf(fight, owner).filter((f) => isUp(f) && !hasTrait(f, "construct") && distance(t, f) <= 15).map((f) => ({ targets: [f], thrall: t }))).slice(0, 5),
            score: (fight, owner, cand, state) => {
                const t = cand.targets[0];
                const { p } = saveEV(fight, owner, save, t);
                const blow = turned(fight, owner, t, state.attacksMade)?.v ?? 0.2 * threatPerAction(fight, t);
                const stun = effectValue(fight, owner, t, { type: "condition", slug: "stunned", value: 1 });
                return p.reduce((s, pd, d) => s + pd * (actions[d] ? stun + blow * (1 + 0.55 * (actions[d] - 1)) : 0), 0) - 0.3 * threatPerAction(fight, owner);
            },
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                K.destroyThrall(fight, owner, choice.thrall, cfg);
                const [res] = saveAction(fight, owner, { action: save, targets: [t] });
                const n = res ? actions[res.degree] : 0;
                for (let i = 0; i < n && isUp(t); i++) {
                    const blow = turned(fight, owner, t, owner.attacksMade);
                    if (!blow) { addCondition(t, { slug: "prone", source: owner.id, feature: "temporary-possession" }); break; }
                    const before = blow.f.hp + blow.f.temp;
                    strike(fight, t, { action: { ...blow.a, feature: "temporary-possession" }, targets: [blow.f] }, { attacksMade: owner.attacksMade, reaction: true });
                    owner.attacksMade += 1;
                    fight.telemetry.add(owner.seat, "contributed", Math.max(0, before - blow.f.hp - blow.f.temp), "temporary-possession");
                }
                if (n && isUp(t)) {
                    addCondition(t, { slug: "stunned", value: 1, source: owner.id, feature: "temporary-possession" });
                    K.stateOf(owner).lingers = t.id;
                }
            },
        });
    }
    if (feats.has("dread-mosquito-storm") && r >= 9) {
        // dread-mosquito-storm.json (18th), 3 actions, a 60-foot burst within 120 feet, a minute: 1 void and Fortitude against necrotic blood for whoever starts a turn there. Aimed past the foes, off the party.
        const centres = (fight, owner) => {
            const party = [owner, ...bodies(fight, owner).filter((c) => c.side === owner.side)];
            const mid = { x: party.reduce((s, c) => s + c.position.x, 0) / party.length, y: party.reduce((s, c) => s + c.position.y, 0) / party.length };
            return foesOf(fight, owner).filter(isUp).flatMap((f) => [0, 30, 55].map((past) => {
                const d = Math.max(1, Math.hypot(f.position.x - mid.x, f.position.y - mid.y));
                const along = (axis) => Math.round((f.position[axis] + ((f.position[axis] - mid[axis]) / d) * past) / 5) * 5;
                return spot({ x: along("x"), y: along("y") });
            })).filter((at) => distance(owner, at) <= 120);
        };
        out.push({
            id: "dread-mosquito-storm", name: "Dread Mosquito Storm", kind: "custom", cost: 3, ...FOCUS, traits: ["concentrate", "disease", "focus", "manipulate", "necromancer", "void"], feature: "dread-mosquito-storm",
            candidates: (fight, owner) => {
                if (K.stateOf(owner).storm?.fight === fight) return [];
                const best = centres(fight, owner).map((at) => ({ at, n: balance(fight, owner, at, 60) - (distance(owner, at) <= 60 ? 1.5 : 0) })).sort((a, b) => b.n - a.n)[0];
                return best?.n > 0 ? [{ targets: [], at: best.at, n: best.n }] : [];
            },
            score: (fight, owner, cand) => cand.n * 1.7 * averageOf("3d10"),
            run: (fight, owner, choice) => { K.stateOf(owner).storm = { fight, at: choice.at, until: fight.round + 10 }; },
        });
    }
    if (feats.has("reanimate-foe") && r >= 9) {
        // reanimate-foe.json (18th), 3 actions: a thrall goes into a foe's corpse; Undead Lore against its level's DC: it rises with 100 Hit Points and its Strikes, a minion, losing 15 a turn, or 50 at half damage.
        out.push({
            id: "reanimate-foe", name: "Reanimate Foe", kind: "custom", cost: 3, ...FOCUS, traits: ["concentrate", "focus", "manipulate", "necromancer"], feature: "reanimate-foe",
            candidates: (fight, owner) => (corpse(fight, owner) && !fight.combatants.some((c) => c.decays && isUp(c)) && foesOf(fight, owner).some(isUp) && K.thrallsOf(fight, owner).some((t) => t.spec.hp === 1 && distance(owner, t) <= 30) ? [{ targets: [] }] : []),
            score: (fight, owner) => {
                // Priced off the board: putting it there would ask where it stands, and so what everyone's turn is worth.
                const body = corpse(fight, owner);
                const v = risen(fight, owner, makeCombatant({ ...asReanimated(body), id: "reanimated-probe", side: owner.side, seat: owner.seat, companionOf: owner.id, plugins: [] }, { ...body.position }));
                return 2.5 * Math.max(0, v - 0.8 * threatPerAction(fight, owner));
            },
            run: (fight, owner) => {
                const body = corpse(fight, owner);
                K.destroyThrall(fight, owner, K.thrallsOf(fight, owner).find((t) => t.spec.hp === 1), cfg);
                body.raised = true;
                const total = fight.rng.die(20) + (owner.spec.skills.occultism ?? 0);
                const dc = levelDC(body.level);
                if (total <= dc - 10) { K.raiseThrall(fight, owner, cfg, body.position); owner.focus += 1; return; }
                const c = fight.summon(owner, asReanimated(body));
                c.position = { ...body.position };
                moveToward(fight, c, { ...body.position }, 1000, 5);
                Object.assign(c, { summonLife: null, decays: total < dc ? 50 : 15, weak: total < dc });
            },
        }, {
            id: "command-reanimated", name: "Command the reanimated", kind: "custom", cost: 1, traits: ["auditory", "concentrate"], feature: "reanimate-foe",
            candidates: (fight, owner) => fight.combatants.filter((c) => c.decays && c.spec.companionOf === owner.id && isUp(c) && c.commanded !== fight.round).map((c) => ({ targets: [], minion: c })),
            score: (fight, owner, cand) => risen(fight, owner, cand.minion) * (cand.minion.weak ? 0.5 : 1),
            run: (fight, owner, choice) => {
                choice.minion.commanded = fight.round;
                fight.subTurn(choice.minion, 2);
            },
        });
    }
    return out;
}

const damaging = (a) => !!a.damage && (Array.isArray(a.damage) ? a.damage.some((d) => !d.persistent) : true);
const damageOf = (a) => (Array.isArray(a.damage) ? a.damage.filter((d) => !d.persistent).reduce((s, d) => s + averageOf(d.formula), 0) : averageOf(a.damage));

/** infuse-void.json (8th), 1 action: a grave spell's damage comes with its rank in void. `struck` names the grave spells that deal damage at once. */
export function infused(actions, r, struck) {
    const gain = (fight, owner, cand) => 0.8 * r * cand.targets.length - 0.8 * threatPerAction(fight, owner);
    return actions.filter((a) => struck.has(a.id) && (a.cost ?? 1) <= 2).map((a) => ({
        ...a, id: `${a.id}-infused`, name: `${a.name} [Infuse Void]`, cost: a.cost + 1, infused: r,
        ...(a.kind === "custom" ? { score: (fight, owner, cand, state) => a.score(fight, owner, cand, state) + gain(fight, owner, cand) } : { worth: gain }),
    }));
}

/** vampiric-spell.json (4th), 1 action: half the damage the worst hurt takes, in temporary Hit Points. */
export function vampiric(actions) {
    return actions.filter((a) => a.spell && a.kind !== "custom" && a.kind !== "heal" && damaging(a) && (a.cost ?? 1) <= 2).map((a) => ({
        ...a, cost: (a.cost ?? 1) + 1, shape: "vampiric-spell", shapeCost: 1, drinks: true, name: `${a.name ?? a.id} [Vampiric]`,
        // A temporary Hit Point is worth what would have been struck off.
        worth: (fight, owner, cand) => (a.worth?.(fight, owner, cand) ?? 0) + Math.min(0.5 * pressureOn(fight, owner), Math.max(0, 0.3 * damageOf(a) - owner.temp)),
    }));
}

export function extraPlugin(K, cfg) {
    const { level: L, feats } = cfg;
    const answer = (owner) => {
        if (owner.reactionUsed || !isUp(owner)) return false;
        owner.reactionUsed = true;
        return true;
    };
    const gore = (fight, owner, c) => {
        const roses = K.stateOf(owner).roses;
        if (roses?.fight !== fight || !isUp(c) || c.spec.thrall || distance(c, roses.at) > 20) return;
        const thorns = { formula: String(roses.bleed), type: "bleed", source: owner.id, feature: "blossoming-gore" };
        const old = c.persistent.find((p) => p.type === "bleed");
        if (!old) c.persistent.push(thorns);
        else if (averageOf(old.formula) < roses.bleed) Object.assign(old, thorns);
    };
    const BLOOD = "necrotic-blood";
    const stage = (value, dice) => ({ damage: [{ formula: `${dice}d10`, type: "void" }], conditions: [{ slug: "sickened", value }] });
    const storm = (fight, owner, c) => {
        dealDamage(fight, { actor: owner, target: c, byType: new Map([["void", 1]]), feature: "dread-mosquito-storm" });
        if (!isUp(c)) return;
        const ill = (c.afflictions ?? []).some((h) => h.affliction.slug === BLOOD);
        const degree = expose(fight, owner, c, { slug: BLOOD, name: "Necrotic Blood", feature: "dread-mosquito-storm", save: "fortitude", dc: owner.spec.spellDC, maxRounds: 6, traits: ["disease"], stages: [stage(1, 3), stage(2, 4), stage(3, 5)] }, { clock: c });
        if (degree !== SUCCESS || ill || !isUp(c)) return;
        // A success still has its first stage, for a round.
        dealDamage(fight, { actor: owner, target: c, byType: new Map([["void", fight.rng.die(10) + fight.rng.die(10) + fight.rng.die(10)]]), feature: "dread-mosquito-storm" });
        if (isUp(c)) addCondition(c, { slug: "sickened", value: 1, source: owner.id, feature: "dread-mosquito-storm" });
    };
    const revive = (fight, owner) => {
        let taken = 0;
        const pull = K.saveSpec("desperate-revival", "fortitude", { basic: false });
        for (const c of bodies(fight, owner).filter((x) => distance(owner, x) <= 60)) {
            const [res] = saveAction(fight, owner, { action: pull, targets: [c] });
            const amount = res ? [2 * c.level, c.level, Math.floor(c.level / 2), 0][res.degree] : 0;
            if (amount > 0 && isUp(c)) taken += dealDamage(fight, { actor: owner, target: c, byType: new Map([["void", amount]]), feature: "desperate-revival" });
        }
        heal(fight, owner, owner, Math.min(taken, Math.floor(owner.maxHp / 2)), "desperate-revival");
    };
    return {
        id: "necromancer-extras",
        on: {
            encounterStart: ({ owner }) => { Object.assign(K.stateOf(owner), { roses: null, storm: null, pool: null, surged: null, sheltered: null, lingers: null, recouped: false, drunk: null, saving: null, reviving: false }); },
            turnStart: ({ fight, owner, actor }) => {
                const m = K.stateOf(owner);
                gore(fight, owner, actor);
                if (m.storm?.fight === fight && fight.round < m.storm.until && isUp(actor) && !actor.spec.thrall && distance(actor, m.storm.at) <= 60) storm(fight, owner, actor);
                // blood-pool.json (14th): an ally by the pool as its turn starts steps into it.
                if (m.pool && actor.side === owner.side && !actor.spec.thrall && isUp(actor) && living(actor) && actor.hp < actor.maxHp && distance(actor, m.pool) <= 10) {
                    m.pool = null;
                    heal(fight, owner, actor, L, "blood-pool");
                }
            },
            turnEnd: ({ fight, owner, actor }) => {
                const m = K.stateOf(owner);
                if (m.roses?.fight === fight && isUp(actor) && !actor.spec.thrall && distance(actor, m.roses.at) <= 20 && actor.persistent.some((p) => p.type === "bleed")) {
                    const drained = (value) => [{ type: "condition", slug: "drained", value }];
                    const [res] = saveAction(fight, owner, { action: K.saveSpec("blossoming-gore", "fortitude", { basic: false, effects: { success: drained(1), failure: drained(1), criticalFailure: drained(2) } }), targets: [actor] });
                    for (let i = res ? Math.max(0, 2 - res.degree) : 0; i > 0; i--) K.raiseThrall(fight, owner, cfg, { x: m.roses.at.position.x + 25, y: m.roses.at.position.y });
                }
                if (actor !== owner) return;
                m.lingers = null;
                for (const c of fight.combatants) if (c.decays && c.spec.companionOf === owner.id && isUp(c) && c.commanded === fight.round) { c.hp -= c.decays; if (c.hp <= 0) c.dead = true; }
            },
            rollRolled: ({ owner, actor, roller, kind, traits, domains }) => {
                K.stateOf(owner).saving = feats.has("poison-drinker") && roller === owner && kind === "save" && traits?.includes("poison") && domains?.includes("fortitude") ? actor : null;
            },
            rollJudged: ({ fight, owner, roller, degree }) => {
                // poison-drinker.json (8th), a reaction: a critical success against a poison heals its level.
                const from = K.stateOf(owner).saving;
                if (!from || roller !== owner) return;
                K.stateOf(owner).saving = null;
                if (degree === CRITICAL_SUCCESS && owner.hp < owner.maxHp && answer(owner)) heal(fight, owner, owner, Math.max(1, from.level ?? 1), "poison-drinker");
            },
            moved: ({ fight, owner, actor }) => { gore(fight, owner, actor); },
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                const m = K.stateOf(owner);
                if (actor?.weak && actor.spec.companionOf === owner.id) hit.amount = Math.floor(hit.amount / 2);
                const a = actor?.acting;
                if (target.spec.thrall && target.spec.companionOf === owner.id && m.sheltered != null && fight.round - m.sheltered <= 1 && actor && actor.side !== owner.side && a?.kind === "save" && a.area && a.area.type !== "single") hit.amount = 0;
                // desperate-revival.json (16th), a reaction, once a day: at 1 Hit Point instead of 0, and every creature within 60 feet drained for it.
                if (feats.has("desperate-revival") && target === owner && owner.hp > 0 && hit.amount >= owner.hp + owner.temp && !(owner.dayUsed.get("desperate-revival") > 0) && answer(owner)) {
                    owner.dayUsed.set("desperate-revival", 1);
                    hit.amount = Math.max(0, owner.hp + owner.temp - 1);
                    m.reviving = true;
                    if (!hit.amount) { m.reviving = false; revive(fight, owner); }
                }
            },
            damage: ({ fight, owner, actor, target, effective, byType }) => {
                const m = K.stateOf(owner);
                if (m.reviving && target === owner) { m.reviving = false; revive(fight, owner); }
                const a = owner.acting;
                if (actor === owner && target.side !== owner.side && a?.drinks) m.drunk = Math.max(m.drunk ?? 0, effective);
                if (actor === owner && target.side !== owner.side && a?.infused && !m.infusing) {
                    m.infusing = true;
                    if (isUp(target)) dealDamage(fight, { actor: owner, target, byType: new Map([["void", a.infused]]), feature: "infuse-void" });
                    m.infusing = false;
                    if (!(target.hp > 0) && !m.recouped) { m.recouped = true; owner.focus = Math.min(owner.focusMax, owner.focus + 1); }
                }
                // temporary-possession.json: half of what the creature still lingered in loses.
                if (m.lingers === target.id && effective > 1 && isUp(owner)) dealDamage(fight, { actor: null, target: owner, byType: new Map([["untyped", Math.floor(effective / 2)]]), feature: "temporary-possession" });
                // blood-pool.json (14th), a reaction: a bleeding creature within 30 feet leaves a pool.
                if (feats.has("blood-pool") && !m.pool && byType?.has?.("bleed") && living(target) && distance(owner, target) <= 30 && answer(owner)) m.pool = spot(target.position);
            },
            actionEnd: ({ owner, actor }) => {
                const m = K.stateOf(owner);
                if (actor !== owner || !m.drunk) return;
                owner.temp = Math.max(owner.temp, Math.floor(m.drunk / 2));
                m.drunk = null;
            },
            died: ({ fight, owner, target }) => {
                const m = K.stateOf(owner);
                if (!target || target.spec.thrall) return;
                if (feats.has("blood-pool") && !m.pool && living(target) && distance(owner, target) <= 30 && alliesOf(fight, owner).some((a) => isUp(a) && !a.spec.thrall && a.hp < a.maxHp) && answer(owner)) m.pool = spot(target.position);
                const ill = (target.afflictions ?? []).find((h) => h.affliction.slug === BLOOD && h.source === owner);
                if (ill) { endAffliction(target, ill); K.raiseThrall(fight, owner, cfg, target.position); }
            },
        },
    };
}
