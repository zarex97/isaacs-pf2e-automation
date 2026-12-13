/**
 * Kineticist (Rage of Elements): a Constitution-keyed impulse blaster, one spec per single gate. Each gate's build is
 * the element's Elemental Blast, its two 1st-level impulses, one later damaging impulse, and the junctions a single
 * gate earns. Every number below is read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) or from the Paizo snapshot
 * (`sim/data/paizo-classes.json`, which `chassisFor` uses).
 *
 * Chassis and class features (`class-features/*.json`):
 *
 * - **Hit Points** 8 + Constitution; Fortitude expert → master 7 → legendary 15, Reflex expert → master 11, Will
 *   trained → expert 3; light armor and unarmored trained → expert 13 → master 19; **class DC** trained → expert 7
 *   (Kinetic Expertise) → master 15 → legendary 19: the snapshot. Kinetic Durability (7th), Kinetic Quickness (11th)
 *   and Greater Kinetic Durability (15th) are its save adjustments.
 * - **Impulses** (`impulses.json`): an impulse attack uses the class DC's attribute and proficiency, so it is the class
 *   DC − 10, plus a **gate attenuator**'s item bonus (`equipment/gate-attenuator*.json`: +1 at item level 3, +2 at 11;
 *   the major one at 17 stays +2 and raises Constitution, which the key tier's apex step already has). No weapon
 *   potency or striking rune touches a blast, and Weapon Specialization (13th) adds nothing to it: pf2e's blast damage
 *   domains (`src/module/actor/character/elemental-blast.ts`) are not the `weapon-damage`/`unarmed-damage` the
 *   specialization's `FlatModifier` selects.
 * - **Elemental Blast** (`actions/…/elemental-blast.json`): one action, or two adding Constitution as a status bonus to
 *   damage; `1 + floor((level − 1) / 4)` dice (the rule's `DamageAlteration`); air d6 electricity 60 feet, earth d8
 *   bludgeoning 30, fire d6 fire 60, metal d8 slashing 30, water d8 cold 30, wood d8 bludgeoning 30 (wood's other type,
 *   vitality, harms only undead). Only the ranged blast is modelled (see the gaps).
 * - **Kinetic Aura** and **Channel Elements** (`kinetic-aura.json`, `actions/…/channel-elements.json`): impulses need
 *   the aura. It is up as each fight starts (it has no duration, so it is kept up between fights), and falls when the
 *   kineticist is knocked out or uses an **overflow** impulse; Channel Elements (one action) raises it again and makes
 *   a 1-action Elemental Blast as part of the action. **Final Gate** (19th): it rises as a free action at the start of
 *   the turn, blast included.
 * - **Single gate impulse junction** (`kinetic-gate.json`), on any impulse of the element costing two actions or more
 *   (the 2-action blast included): fire, one die size larger; earth, +1 circumstance to AC until the next turn; metal,
 *   half the level in piercing to a creature that damages it in melee until the next turn; wood, temporary Hit Points
 *   equal to the level until the next turn; air (a half-Speed Stride) and water (a 5-foot move) are not modelled.
 * - **Gate's Threshold** (5th, 9th, 13th, 17th, `gates-threshold.json`, `gate-junction.json`): a single gate expands
 *   the portal each time — the critical blast junction at 5th, elemental resistance (equal to the level, immunity at
 *   17th) at 9th, the aura junction at 13th, the skill junction (no combat effect) at 17th. Critical blasts
 *   (`<element>-gate.json`): air pushes 10 feet, earth knocks prone, fire 1d6 persistent fire and metal 1d6 persistent
 *   bleed (plus the attenuator's bonus), water 2 splash per blast die, wood immobilizes until the target's next turn
 *   ends (its DC 10 escape costs an action). Aura junctions modelled: fire's weakness to fire (half the level) for
 *   enemies in the 10-foot aura, wood's 1/2/3 temporary Hit Points for allies starting their turn in it.
 *
 * Impulses (`feats/class/kineticist/level-N/*.json`), each with the formula pf2e prints:
 *
 *   air    Aerial Boomerang (1st; 60-foot line, (floor((L−1)/2)+2)d4 slashing, basic Reflex; one action next turn
 *          returns it for the same again); Storm Spiral (8th, overflow, 3 actions; 20-foot burst within 60,
 *          (floor((L−8)/3)+3)d12 electricity + 1d10 sonic, basic Reflex). Its other 1st-level pick is utility.
 *   earth  Tremor (1st, overflow; 10-foot burst within 30, ceil(L/2)d8 bludgeoning, basic Fortitude, critical failure
 *          prone); Armor in Earth (1st; medium +4 AC, Dex cap +1, Speed −10, heavy +5 from 3rd, with the plate
 *          group's armor specialization, resistance to slashing 1 (medium) or 2 (heavy) + the potency rune — kept up
 *          before each fight); Weight of Stone (6th, overflow, 3 actions; 20-foot-diameter cylinder within 120,
 *          (floor((L−6)/2)+4)d8 bludgeoning, Reflex on the basic ladder).
 *   fire   Flying Flame (1st; a 30-foot path, (floor((L−1)/2)+1)d6 fire, basic Reflex); Scorching Column (1st,
 *          overflow, 3 actions; 10-foot-diameter column within 60, (floor((L−1)/3)+1)d6 fire); Blazing Wave (4th,
 *          overflow; 30-foot cone, (floor((L−4)/2)+4)d6 fire, critical failure prone). The junction makes them d8.
 *   metal  Shard Strike (1st; shards in a 15-foot cone with 1d6 bleed on a critical failure, or spines in a 30-foot
 *          line with clumsy 1, (floor((L−1)/2)+1)d6, basic Reflex); Metal Carapace (1st; medium +3 AC, Dex cap +2,
 *          a steel shield that Shield Blocks, Hardness +1 per 3 levels; shatters on a critical hit, one action to raise
 *          again); Retch Rust (8th, overflow; 30-foot cone, (floor((L−8)/2)+4)d10 slashing, basic Fortitude).
 *   water  Tidal Hands (1st, overflow; a 30-foot cone, (floor((L−1)/2)+1)d8 bludgeoning, basic Reflex, push 5 on a
 *          critical failure); Winter's Clutch (1st; 10-foot burst within 60, (floor((L−1)/2)+2)d4 cold, basic Reflex);
 *          Driving Rain (6th, overflow, 3 actions; 15-foot burst within 120, (floor((L−6)/2)+3)d8 bludgeoning).
 *   wood   Hail of Splinters (1st, overflow; 30-foot cone, (floor((L−1)/2)+1)d4 piercing and as much persistent bleed,
 *          basic Reflex); Hardwood Armor (1st; medium +3 AC, Dex cap +2, a wooden shield, Hardness 3 +1 per 3 levels);
 *          Tumbling Lumber (4th; 30-foot line 10 feet wide, (floor((L−4)/3)+2)d8 bludgeoning, critical failure prone).
 *
 * Approximations and gaps:
 * - **Areas are capped** (`AREA_CAP`): the engine's one-dimensional model catches every foe within an area's size,
 *   which lets a 60-foot line take all eight creatures of a swarm. The caps say how many a template of that shape and
 *   size plausibly catches (a line 2, a 15-foot cone 3, a 30-foot cone 4, a 10-foot burst 3, a 20-foot burst 5).
 * - Only the ranged blast: the engine sends anything with a melee Strike to melee, which a kineticist does not want.
 *   The melee blast's Strength to damage, and its escape from Reactive Strike, are lost.
 * - The kineticist stands at the back (`formation: "back"`) and has its own Stride (`advanceAction`): into blast range,
 *   or up to an area impulse's reach when that impulse beats what it can do from where it stands by more than an action.
 * - Elemental resistance and the aura junctions are standing, not tied to the aura being up.
 * - Persistent damage from a basic save (Hail of Splinters) is applied per degree as an effect: half the dice on a
 *   success, double on a critical failure.
 * - Not modelled: lingering terrain (Scorching Column, Winter's Clutch, Tremor), Driving Rain's concealment, Storm
 *   Spiral's deafened, the forced movement in Weight of Stone and Tumbling Lumber, Aerial Boomerang's whirling square,
 *   the air and water impulse junctions, the earth and metal aura junctions, stance impulses, and class feats beyond
 *   the impulses named above. Armor impulses are taken to be up as each fight starts (10 minutes, renewed at rest).
 */
import { AREA_CAP } from "../engine/actions.mjs";
import { at, runes } from "../chassis.mjs";
import { addEffect } from "../rules/conditions.mjs";
import { CRITICAL_SUCCESS } from "../rules/degree.mjs";
import { areaTargets, dealDamage, saveAction, stride, strike } from "../engine/actions.mjs";
import { distance, foesOf, isUp } from "../engine/state.mjs";
import { scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { chassisFor, featureLevel, saveAdjustmentsAt } from "./paizo.mjs";

export const meta = {
    id: "kineticist",
    catalogue: { class: "kineticist" },
    name: "Kineticist",
    subclasses: ["air", "earth", "fire", "metal", "water", "wood"],
    defaultSubclass: "fire",
};

const SLUG = "kineticist";

const LEVEL = {
    threshold: featureLevel(SLUG, /^Gate's Threshold/) ?? 5,
    second: featureLevel(SLUG, /^Second Gate's Threshold/) ?? 9,
    third: featureLevel(SLUG, /^Third Gate's Threshold/) ?? 13,
    fourth: featureLevel(SLUG, /^Fourth Gate's Threshold/) ?? 17,
    finalGate: featureLevel(SLUG, /^Final Gate/) ?? 19,
};

/** The engine's own caps (`AREA_CAP` in sim/engine/actions.mjs), applied up front so the spec reads the same number. */
function area(type, size, { wide = false, maxTargets } = {}) {
    return { type, size, maxTargets: maxTargets ?? AREA_CAP[type]?.(size, wide) };
}

/** The kineticist's state for this fight, on the combatant (specs are shared between trials). */
function stateOf(actor) {
    return (actor.memory.kineticist ??= freshState());
}

function freshState() {
    return { aura: true, boomerang: null, woodTemp: false, carapaceBroken: false };
}

/** Whether the policy may take `action` against `target` now: impulses need the aura, and blasts their range. */
function allowedNow(actor, action, target) {
    const m = stateOf(actor);
    if (action.impulse && !m.aura) return false;
    if (action.maxRange != null && target && distance(actor, target) > action.maxRange) return false;
    if (action.kind === "raise-shield" && m.carapaceBroken) return false;
    return true;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Impulses                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

/** A save impulse. `junction` when it costs two actions or more (the single gate's impulse junction). */
function saveImpulse({ id, name, element, cost, damage, type, save, area: a, range, overflow = false, effects }) {
    return {
        id, name, kind: "save", cost, dc: "class", save, basic: true,
        damage: (Array.isArray(damage) ? damage : [damage]).map((d) => (typeof d === "string" ? { formula: d, type } : d)),
        type, area: a, ...(range ? { range } : {}),
        traits: [element, "impulse", "kineticist", "primal", ...(overflow ? ["overflow"] : [])],
        impulse: true, overflow, junction: cost >= 2, element,
        ...(effects ? { effects } : {}),
    };
}

const half = (n) => Math.floor(n / 2);

/** Each gate: its blast, its impulses at a level, its critical blast, its resistances, its armor. */
function gate(element, level, c, attenuator) {
    const steps = (from, per) => Math.floor((level - from) / per);
    const fireDie = 8; // fire's impulse junction: d6 → d8 on its 2-action impulses
    const prone = [{ type: "condition", slug: "prone" }];
    const persistentPlus = (type) => [{ type: "persistent", formula: attenuator ? `1d6+${attenuator}` : "1d6", damageType: type }];
    switch (element) {
        case "air": return {
            name: "Air", die: 6, die2: 6, type: "electricity", range: 60, resist: ["electricity"],
            crit: [{ type: "push", feet: 10 }],
            impulses: [
                saveImpulse({ id: "aerial-boomerang", name: "Aerial Boomerang", element, cost: 2, damage: `${steps(1, 2) + 2}d4`, type: "slashing", save: "reflex", area: area("line", 60) }),
                level >= 8 && saveImpulse({ id: "storm-spiral", name: "Storm Spiral", element, cost: 3, overflow: true, damage: [{ formula: `${steps(8, 3) + 3}d12`, type: "electricity" }, { formula: "1d10", type: "sonic" }], type: "electricity", save: "reflex", area: area("burst", 20), range: 60 }),
            ],
        };
        case "earth": return {
            name: "Earth", die: 8, die2: 8, type: "bludgeoning", range: 30, resist: ["poison"],
            crit: prone,
            impulses: [
                saveImpulse({ id: "tremor", name: "Tremor", element, cost: 2, overflow: true, damage: `${Math.ceil(level / 2)}d8`, type: "bludgeoning", save: "fortitude", area: area("burst", 10), range: 30, effects: { criticalFailure: prone } }),
                level >= 6 && saveImpulse({ id: "weight-of-stone", name: "Weight of Stone", element, cost: 3, overflow: true, damage: `${steps(6, 2) + 4}d8`, type: "bludgeoning", save: "reflex", area: area("burst", 10), range: 120 }),
            ],
            // Armor in Earth: medium +4 / Dex cap +1, heavy +5 from 3rd; Speed −10 (−5 with Strength +3); plate.
            armor: {
                item: level >= 3 ? 5 : 4, dexCap: 1, speed: c.attr.str >= 3 ? -5 : -10,
                resist: { slashing: (level >= 3 ? 2 : 1) + runes.armorPotency(level) },
            },
        };
        case "fire": return {
            name: "Fire", die: 6, die2: fireDie, type: "fire", range: 60, resist: ["cold", "fire"],
            crit: persistentPlus("fire"),
            impulses: [
                // Flying Flame's path can weave; read as a 30-foot line from the kineticist that catches up to three.
                saveImpulse({ id: "flying-flame", name: "Flying Flame", element, cost: 2, damage: `${steps(1, 2) + 1}d${fireDie}`, type: "fire", save: "reflex", area: area("line", 30, { maxTargets: 3 }) }),
                saveImpulse({ id: "scorching-column", name: "Scorching Column", element, cost: 3, overflow: true, damage: `${steps(1, 3) + 1}d${fireDie}`, type: "fire", save: "reflex", area: area("burst", 5), range: 60 }),
                level >= 4 && saveImpulse({ id: "blazing-wave", name: "Blazing Wave", element, cost: 2, overflow: true, damage: `${steps(4, 2) + 4}d${fireDie}`, type: "fire", save: "reflex", area: area("cone", 30), effects: { criticalFailure: prone } }),
            ],
            aura: "weakness",
        };
        case "metal": return {
            name: "Metal", die: 8, die2: 8, type: "slashing", range: 30, resist: ["electricity"],
            crit: persistentPlus("bleed"),
            impulses: [
                saveImpulse({ id: "shard-strike-shards", name: "Shard Strike (shards)", element, cost: 2, damage: `${steps(1, 2) + 1}d6`, type: "slashing", save: "reflex", area: area("cone", 15), effects: { criticalFailure: [{ type: "persistent", formula: "1d6", damageType: "bleed" }] } }),
                saveImpulse({ id: "shard-strike-spines", name: "Shard Strike (spines)", element, cost: 2, damage: `${steps(1, 2) + 1}d6`, type: "piercing", save: "reflex", area: area("line", 30), effects: { criticalFailure: [{ type: "condition", slug: "clumsy", value: 1, duration: { turns: 1, phase: "start" } }] } }),
                level >= 8 && saveImpulse({ id: "retch-rust", name: "Retch Rust", element, cost: 2, overflow: true, damage: `${steps(8, 2) + 4}d10`, type: "slashing", save: "fortitude", area: area("cone", 30) }),
            ],
            // Metal Carapace: medium +3 / Dex cap +2, Speed −5 (none with Strength +2), a steel shield (Hardness 5).
            armor: { item: 3, dexCap: 2, speed: c.attr.str >= 2 ? 0 : -5, shield: { ac: 2, hardness: 5 + steps(1, 3) }, shatters: true },
        };
        case "water": return {
            name: "Water", die: 8, die2: 8, type: "cold", range: 30, resist: ["fire"],
            crit: null, splash: true,
            impulses: [
                saveImpulse({ id: "tidal-hands", name: "Tidal Hands", element, cost: 2, overflow: true, damage: `${steps(1, 2) + 1}d8`, type: "bludgeoning", save: "reflex", area: area("cone", 30), effects: { criticalFailure: [{ type: "push", feet: 5 }] } }),
                saveImpulse({ id: "winters-clutch", name: "Winter's Clutch", element, cost: 2, damage: `${steps(1, 2) + 2}d4`, type: "cold", save: "reflex", area: area("burst", 10), range: 60 }),
                level >= 6 && saveImpulse({ id: "driving-rain", name: "Driving Rain", element, cost: 3, overflow: true, damage: `${steps(6, 2) + 3}d8`, type: "bludgeoning", save: "reflex", area: area("burst", 15), range: 120 }),
            ],
        };
        case "wood": {
            const n = steps(1, 2) + 1;
            const bleed = (formula) => [{ type: "persistent", formula, damageType: "bleed" }];
            return {
                name: "Wood", die: 8, die2: 8, type: "bludgeoning", range: 30, resist: ["poison"],
                crit: [{ type: "condition", slug: "immobilized", duration: { turns: 1, phase: "end", of: "target" } }],
                impulses: [
                    saveImpulse({
                        id: "hail-of-splinters", name: "Hail of Splinters", element, cost: 2, overflow: true, damage: `${n}d4`, type: "piercing", save: "reflex", area: area("cone", 30),
                        effects: { success: bleed(n === 1 ? "1d2" : `${half(n)}d4`), failure: bleed(`${n}d4`), criticalFailure: bleed(`${2 * n}d4`) },
                    }),
                    level >= 4 && saveImpulse({ id: "tumbling-lumber", name: "Tumbling Lumber", element, cost: 2, damage: `${steps(4, 3) + 2}d8`, type: "bludgeoning", save: "reflex", area: area("line", 30, { wide: true }), effects: { criticalFailure: prone } }),
                ],
                // Hardwood Armor: medium +3 / Dex cap +2, Speed −5 (none with Strength +2), a wooden shield (Hardness 3).
                armor: { item: 3, dexCap: 2, speed: c.attr.str >= 2 ? 0 : -5, shield: { ac: 2, hardness: 3 + steps(1, 3) } },
                aura: "blossoms",
            };
        }
        default: throw new Error(`Unknown kinetic gate "${element}"; try ${meta.subclasses.join(", ")}`);
    }
}

/** Channel Elements: raise the aura, and make a 1-action Elemental Blast as part of it. */
function channelAction(blast) {
    const inRange = (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= blast.maxRange);
    return {
        id: "channel-elements", kind: "custom", cost: 1, traits: ["aura", "kineticist", "primal"],
        candidates: (fight, actor) => {
            if (stateOf(actor).aura) return [];
            const targets = inRange(fight, actor);
            return targets.length ? targets.map((t) => ({ targets: [t] })) : [{ targets: [] }];
        },
        score: (fight, actor, cand, state) => 1 + (cand.targets[0] ? scoreOf(fight, actor, { action: blast, targets: cand.targets }, state) : 0),
        run: (fight, actor, choice) => {
            stateOf(actor).aura = true;
            const t = choice.targets[0];
            if (t && isUp(t)) strike(fight, actor, { action: blast, targets: [t] });
        },
    };
}

/** How far from a foe an impulse can be used: an area that starts at the kineticist reaches its size, a burst its range. */
function reachOfImpulse(impulse) {
    return ["line", "cone", "emanation"].includes(impulse.area?.type) ? impulse.area.size : impulse.range ?? 30;
}

/** The best score any offensive action has now, for the policy's "is moving worth an action" test. */
function bestNow(fight, actor, offence, state) {
    let best = 0;
    for (const a of offence) {
        if ((a.cost ?? 1) > state.actionsLeft || !allowedNow(actor, a)) continue;
        if (a.kind === "strike") {
            for (const f of foesOf(fight, actor)) if (distance(actor, f) <= a.maxRange) best = Math.max(best, scoreOf(fight, actor, { action: a, targets: [f] }, state));
        } else {
            for (const targets of impulseTargets(fight, actor, a)) best = Math.max(best, scoreOf(fight, actor, { action: a, targets }, state));
        }
    }
    return best;
}

/** The target lists an area impulse could take from where the kineticist stands. */
function impulseTargets(fight, actor, impulse) {
    if (["line", "cone", "emanation"].includes(impulse.area.type)) {
        const caught = areaTargets(fight, actor, impulse, null);
        return caught.length ? [caught] : [];
    }
    return foesOf(fight, actor).filter((f) => distance(actor, f) <= (impulse.range ?? 30)).map((f) => areaTargets(fight, actor, impulse, f));
}

/**
 * A Stride toward the foes: to bring the blast into range, or to bring an area impulse within reach when the impulse
 * from there beats what can be done from here by more than the action the Stride costs. The engine's own approach
 * only closes to melee or to a Strike's range, and a back-line blaster with a 30-foot cone would otherwise never use it.
 */
function advanceAction(blast, offence, impulses) {
    const after = (fight, actor, cand, fn) => {
        const was = actor.position;
        const gap = cand.targets[0].position - was;
        actor.position += Math.sign(gap) * Math.max(0, Math.min(actor.spec.speed ?? 25, Math.abs(gap) - cand.stopAt));
        try {
            return fn();
        } finally {
            actor.position = was;
        }
    };
    return {
        id: "advance", kind: "custom", cost: 1, traits: ["move"],
        candidates: (fight, actor, state) => {
            const foes = foesOf(fight, actor);
            if (!foes.length || actor.conditions.has("immobilized") || actor.conditions.has("grabbed")) return [];
            const nearest = foes.reduce((a, b) => (distance(actor, a) <= distance(actor, b) ? a : b));
            if (distance(actor, nearest) > blast.maxRange) return [{ targets: [nearest], stopAt: Math.max(5, blast.maxRange - 5) }];
            if (!stateOf(actor).aura) return [];
            return impulses
                .filter((imp) => state.actionsLeft >= 1 + imp.cost && distance(actor, nearest) > reachOfImpulse(imp))
                .map((imp) => ({ targets: [nearest], stopAt: reachOfImpulse(imp), impulse: imp }));
        },
        score: (fight, actor, cand, state) => {
            if (!cand.impulse) return 0.8 * Math.max(1, threatPerAction(fight, actor));
            const left = { actionsLeft: state.actionsLeft - 1, attacksMade: state.attacksMade };
            const there = after(fight, actor, cand, () => Math.max(0, ...impulseTargets(fight, actor, cand.impulse).map((targets) => scoreOf(fight, actor, { action: cand.impulse, targets }, left))));
            const here = bestNow(fight, actor, offence, state);
            const oneAction = bestNow(fight, actor, [blast], { actionsLeft: 1, attacksMade: state.attacksMade });
            return there > here + oneAction ? there : 0;
        },
        run: (fight, actor, choice) => stride(fight, actor, choice.targets[0].position, choice.stopAt),
    };
}

/** Aerial Boomerang's return: one concentrate action on the next turn, the same line again. */
function boomerangReturn(impulse) {
    const back = { ...impulse, id: "aerial-boomerang-return", cost: 1, impulse: false, junction: false, traits: ["air", "concentrate", "kineticist", "primal"] };
    return {
        id: "aerial-boomerang-return", kind: "custom", cost: 1, traits: back.traits,
        candidates: (fight, actor) => {
            const b = stateOf(actor).boomerang;
            if (!b || b.fight !== fight || b.round !== fight.round - 1) return [];
            const caught = foesOf(fight, actor).filter((f) => distance(actor, f) <= back.area.size).sort((x, y) => distance(actor, x) - distance(actor, y)).slice(0, back.area.maxTargets);
            return caught.length ? [{ targets: caught }] : [];
        },
        score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: back, targets: cand.targets }, state),
        run: (fight, actor, choice) => {
            stateOf(actor).boomerang = null;
            saveAction(fight, actor, { action: back, targets: choice.targets });
        },
    };
}

/** Metal Carapace again, after a critical hit shattered it. */
function carapaceAction() {
    return {
        id: "metal-carapace", kind: "custom", cost: 1, traits: ["impulse", "kineticist", "metal", "primal"], impulse: true,
        candidates: (fight, actor) => (stateOf(actor).carapaceBroken ? [{ targets: [] }] : []),
        score: (fight, actor) => 1.5 * Math.max(1, threatPerAction(fight, actor)),
        run: (fight, actor) => {
            stateOf(actor).carapaceBroken = false;
            actor.effects = actor.effects.filter((e) => e.slug !== "carapace-shattered");
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function kineticistPlugin(cfg) {
    const { level, element, blast } = cfg;
    return {
        id: "kineticist",
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.kineticist = freshState();
                if (!isUp(owner)) stateOf(owner).aura = false;
            },
            downed: ({ owner, target }) => {
                if (target === owner) stateOf(owner).aura = false;
            },
            turnStart: ({ fight, owner, actor }) => {
                const m = stateOf(owner);
                if (actor === owner) {
                    if (m.woodTemp) {
                        owner.temp = 0;
                        m.woodTemp = false;
                    }
                    // Final Gate: Channel Elements as a free action, blast and all.
                    if (level >= LEVEL.finalGate && !m.aura) {
                        m.aura = true;
                        const t = foesOf(fight, owner).filter((f) => distance(owner, f) <= blast.maxRange)
                            .sort((x, y) => scoreOf(fight, owner, { action: blast, targets: [y] }) - scoreOf(fight, owner, { action: blast, targets: [x] }))[0];
                        if (t) strike(fight, owner, { action: blast, targets: [t] });
                    }
                    return;
                }
                // Wood's aura junction: allies starting their turn in the aura gain temporary Hit Points.
                if (cfg.aura === "blossoms" && m.aura && actor.side === owner.side && isUp(actor) && distance(owner, actor) <= 10) {
                    actor.temp = Math.max(actor.temp, level >= 15 ? 3 : level >= 10 ? 2 : 1);
                }
            },
            actionStart: ({ owner, actor, action }) => {
                if (actor !== owner || !action.junction || action.element !== element) return;
                // The single gate's impulse junction, before the impulse's own effects.
                if (element === "earth") {
                    addEffect(owner, { slug: "earth-junction", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, null);
                } else if (element === "metal") {
                    addEffect(owner, { slug: "metal-junction", expiry: { of: owner.id, phase: "start", turns: 1 } }, null);
                } else if (element === "wood") {
                    owner.temp = Math.max(owner.temp, level);
                    stateOf(owner).woodTemp = true;
                }
            },
            actionEnd: ({ fight, owner, actor, action }) => {
                if (actor !== owner) return;
                if (action.overflow) stateOf(owner).aura = false;
                if (action.id === "aerial-boomerang") stateOf(owner).boomerang = { fight, round: fight.round };
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                // Water's critical blast: 2 splash per blast die, to the target and the foes beside it.
                if (actor === owner && action.blast && cfg.splash && level >= LEVEL.threshold && degree === CRITICAL_SUCCESS && target) {
                    const amount = 2 * cfg.blastDice;
                    for (const f of foesOf(fight, owner).filter((x) => Math.abs(x.position - target.position) <= 5)) {
                        dealDamage(fight, { actor: owner, target: f, byType: new Map([[action.type, amount]]) });
                    }
                }
                // Metal Carapace shatters on a critical hit.
                if (cfg.shatters && target === owner && actor.side !== owner.side && degree === CRITICAL_SUCCESS && !stateOf(owner).carapaceBroken) {
                    stateOf(owner).carapaceBroken = true;
                    owner.effects = owner.effects.filter((e) => !e.shieldRaised);
                    addEffect(owner, { slug: "carapace-shattered", modifiers: [{ domains: ["ac"], value: -cfg.carapaceAC, type: "untyped" }] }, null);
                }
            },
            damage: ({ fight, owner, actor, target }) => {
                // Metal's impulse junction: a creature that damages the kineticist in melee takes half the level.
                if (target !== owner || !actor || actor.side === owner.side || !isUp(actor) || distance(owner, actor) > 5) return;
                if (!owner.effects.some((e) => e.slug === "metal-junction")) return;
                dealDamage(fight, { actor: owner, target: actor, byType: new Map([["piercing", Math.max(1, half(level))]]) });
            },
            beforeDamage: ({ owner, actor, target, hit }) => {
                // Fire's aura junction: weakness to the kineticist's fire for enemies in the 10-foot aura.
                if (cfg.aura !== "weakness" || actor !== owner || target.side === owner.side || !stateOf(owner).aura) return;
                if (distance(owner, target) <= 10) hit.amount += Math.max(1, half(level));
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The build                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, seat = "kineticist" } = {}) {
    const attributes = { con: "key", dex: "mid", str: "low", wis: "low", int: "dump", cha: "dump" };
    // Probe the chassis once for attributes, then build it with the gate's armor.
    const probe = chassisFor(SLUG, { level, key: "con", attributes });
    const attenuator = at({ 3: 1, 11: 2 }, level);
    const g = gate(subclass, level, probe, attenuator);

    // Light armor: studded leather (+2, Dex cap +3) or leather (+1, cap +4), whichever is better at this Dexterity.
    const dex = probe.attr.dex;
    const light = 2 + Math.min(dex, 3) >= 1 + Math.min(dex, 4) ? { item: 2, dexCap: 3 } : { item: 1, dexCap: 4 };
    const worn = g.armor ?? light;
    const c = chassisFor(SLUG, { level, key: "con", attributes, armor: { category: "light", item: worn.item, dexCap: worn.dexCap } });
    const lightAC = 10 + light.item + Math.min(dex, light.dexCap) + (c.ac - 10 - worn.item - Math.min(dex, worn.dexCap));

    // Elemental Blast: the impulse attack is the class DC − 10 plus the attenuator.
    const attack = c.classDC - 10 + attenuator;
    const blastDice = 1 + Math.floor((level - 1) / 4);
    const critBlast = level >= LEVEL.threshold && g.crit ? { onCrit: g.crit } : {};
    const blast = {
        id: "elemental-blast", name: `Elemental Blast (${g.name})`, kind: "strike", attack, damage: `${blastDice}d${g.die}`, type: g.type,
        range: g.range, maxRange: g.range, traits: ["impulse", "kineticist", "primal", subclass], impulse: true, blast: true, ...critBlast,
    };
    const blast2 = {
        ...blast, id: "elemental-blast-2", name: `${blast.name}, 2 actions`, cost: 2,
        damage: `${blastDice}d${g.die2}+${c.attr.con}`, junction: true, element: subclass,
    };
    const impulses = g.impulses.filter(Boolean);
    const actions = [blast, blast2, ...impulses, channelAction(blast), advanceAction(blast, [blast, blast2, ...impulses], impulses)];
    const boomerang = impulses.find((a) => a.id === "aerial-boomerang");
    if (boomerang) actions.push(boomerangReturn(boomerang));
    if (g.armor?.shatters) actions.push(carapaceAction());

    // Elemental resistance (second threshold): equal to the level, immunity at 17th.
    const iwr = { resistances: { ...(g.armor?.resist ?? {}) }, immunities: [] };
    if (level >= LEVEL.second) {
        for (const t of g.resist) {
            if (level >= LEVEL.fourth) iwr.immunities.push(t);
            else iwr.resistances[t] = Math.max(iwr.resistances[t] ?? 0, level);
        }
    }

    const cfg = {
        level, element: subclass, blast, blastDice, splash: !!g.splash, aura: level >= LEVEL.third ? g.aura : null,
        shatters: !!g.armor?.shatters, carapaceAC: c.ac - lightAC,
    };
    return {
        id: seat, name: `Kineticist (${g.name} Gate)`, side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: 25 + (g.armor?.speed ?? 0), perception: c.perception, saves: c.saves, classDC: c.classDC,
        saveAdjustments: saveAdjustmentsAt(SLUG, level),
        ...(g.armor?.shield ? { shield: g.armor.shield, reactions: ["shield-block"] } : {}),
        ...(Object.keys(iwr.resistances).length || iwr.immunities.length ? { iwr } : {}),
        actions,
        plugins: [kineticistPlugin(cfg)],
        policy: {
            score: (cand, { actor }) => (allowedNow(actor, cand.action, cand.targets?.[0]) ? undefined : 0),
        },
    };
}
