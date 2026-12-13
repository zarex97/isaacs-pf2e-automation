/**
 * Ranger (Player Core): a Band class. Hunt Prey and a Hunter's Edge, with the first-level flourish that spends it.
 *
 * Every number is read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`):
 *
 *   actions/class/ranger/hunt-prey.json   1 action, concentrate: one creature is your prey until you name another.
 *   class-features/flurry.json            MAP against the prey −3/−6 (agile −2/−4) instead of −5/−10 (−4/−8).
 *   class-features/precision.json         the first hit on the prey in a round deals 1d8 precision; 2d8 at 11, 3d8 at 19.
 *   class-features/outwit.json            +1 circumstance AC against the prey's attacks (the skill bonuses don't fight).
 *   class-features/masterful-hunter-*.json (17) flurry −2/−4 (agile −1/−2) with a master weapon; precision's second
 *                                         hit 1d8 (19: 2d8, and a third hit 1d8); outwit +2 AC with master armor (19).
 *   class-features/swift-prey.json        (19) Hunt Prey as a free action if it is the turn's first action.
 *   feats/class/ranger/level-1/hunted-shot.json    1 action, flourish: two Strikes at the prey with a reload-0 weapon.
 *   feats/class/ranger/level-1/twin-takedown.json  1 action, flourish: two Strikes at the prey, one per melee weapon.
 *
 * Proficiencies (expert weapons at 5, master at 13), save adjustments and weapon specialization come from the Paizo
 * snapshot through `chassisFor`.
 *
 * The Default line is the archer: flurry, Hunted Shot and a longbow (equipment/longbow.json: 1d8 piercing, deadly d10,
 * volley 30 ft, range 100), standing 35 feet behind the line so volley's −2 does not apply. It is the ranger's signature
 * build — Hunted Shot is the class's own two-shot feat and the ranger is pf2e's archer — and it gives the Band its one
 * ranged martial, where the rogue already covers melee precision. `picks: { 1: "twin-takedown" }` gives the other line:
 * Strength, two shortswords (equipment/shortsword.json: 1d6 piercing, agile, finesse, versatile S) and Twin Takedown.
 * (Double Slice is a fighter feat, not a ranger's.)
 *
 * The edge's effects are applied without engine support: an attack against the prey is rolled with an adjusted copy
 * of the Strike (flurry's MAP as an offsetting untyped bonus — MAP is untyped — and precision's dice as an extra
 * precision instance), swapped in at `actionStart`; outwit's AC is an effect on the ranger for the length of the
 * prey's turn.
 */
import { at, attribute, weaponStrike } from "../chassis.mjs";
import { addEffect } from "../rules/conditions.mjs";
import { strike as strikeAction } from "../engine/actions.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { distance, foesOf, isRanged, isUp } from "../engine/state.mjs";
import { planValue, scoreOf } from "../policy/greedy.mjs";
import { chassisFor, classData, featureLevel, primarySkill, saveAdjustmentsAt, secondarySkill, skillModifier } from "./paizo.mjs";

export const meta = {
    id: "ranger",
    catalogue: { class: "ranger" },
    name: "Ranger",
    subclasses: ["flurry", "precision", "outwit"],
    defaultSubclass: "flurry",
    slots: { 1: ["hunted-shot", "twin-takedown"] },
};

/** Armor a ranger can wear (trained in light and medium), from equipment/*.json. */
const ARMOR = [
    { name: "explorer's clothing", category: "unarmored", item: 0, dexCap: 5 },
    { name: "leather armor", category: "light", item: 1, dexCap: 4 },
    { name: "studded leather armor", category: "light", item: 2, dexCap: 3 },
    { name: "hide armor", category: "medium", item: 3, dexCap: 2 },
    { name: "breastplate", category: "medium", item: 4, dexCap: 1 },
];

function bestArmor(dex) {
    return ARMOR.reduce((b, o) => (o.item + Math.min(dex, o.dexCap) > b.item + Math.min(dex, b.dexCap) ? o : b));
}

const LINES = {
    "hunted-shot": {
        key: "dex",
        attributes: { dex: "key", con: "mid", wis: "low", str: "low", int: "dump", cha: "dump" },
        weapon: { id: "longbow", die: "d8", type: "piercing", traits: ["deadly-d10", "volley-30"], range: 100, attribute: "dex" },
        formation: { formation: "back", backDistance: 35 },
    },
    "twin-takedown": {
        key: "str",
        attributes: { str: "key", dex: "low", con: "mid", wis: "low", int: "dump", cha: "dump" },
        weapon: { id: "shortsword", die: "d6", type: "piercing", traits: ["agile", "finesse", "versatile-s"], attribute: "str" },
        formation: {},
    },
};

/* ------------------------------------------------------------------------------------------------ */
/*  Hunt Prey and the edge                                                                          */
/* ------------------------------------------------------------------------------------------------ */

function huntOf(actor) {
    return (actor.memory.hunt ??= { prey: null, hits: 0, flourished: false, acted: 0, planning: false, fresh: false });
}

/** Precision dice on the prey's nth hit this round (0-based). */
function precisionDice(level, hits) {
    if (hits === 0) return at({ 1: 1, 11: 2, 19: 3 }, level);
    if (hits === 1) return level >= 19 ? 2 : level >= 17 ? 1 : 0;
    if (hits === 2) return level >= 19 ? 1 : 0;
    return 0;
}

/** The untyped bonus that turns the standard MAP into flurry's against the prey. */
function flurryOffset(level, weaponRank, traits, attacksMade) {
    const n = Math.min(2, attacksMade);
    if (n <= 0) return 0;
    const agile = traits.includes("agile");
    const standard = (agile ? 4 : 5) * n;
    const masterful = level >= 17 && weaponRank >= 3;
    const step = masterful ? (agile ? 1 : 2) : (agile ? 2 : 3);
    return standard - step * n;
}

function makeHunter({ level, edge, weaponRank, armorRank }) {
    const outwitAC = level >= 17 && armorRank >= 3 ? 2 : 1;

    /** The Strike as it is rolled against `target`: volley, and the edge against the prey. */
    const adjusted = (actor, action, target, attacksMade, hits = huntOf(actor).hits) => {
        const h = huntOf(actor);
        const traits = action.traits ?? [];
        let attack = action.attack;
        let extra = action.extra;
        if (traits.includes("volley-30") && distance(actor, target) <= 30) attack -= 2;
        if (target && target === h.prey) {
            if (edge === "flurry") attack += flurryOffset(level, weaponRank, traits, attacksMade);
            if (edge === "precision") {
                const n = precisionDice(level, hits);
                if (n) extra = [...(extra ?? []), { formula: `${n}d8`, type: action.type, precision: true }];
            }
        }
        return attack === action.attack && extra === action.extra ? action : { ...action, attack, extra };
    };

    const plugin = {
        id: `hunters-edge-${edge}`,
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.hunt = null;
                huntOf(owner);
            },
            turnStart: ({ owner, actor }) => {
                const h = huntOf(owner);
                if (actor === owner) Object.assign(h, { hits: 0, flourished: false, acted: 0 });
                if (edge === "outwit" && actor === h.prey) {
                    addEffect(owner, { slug: "outwit", modifiers: [{ domains: ["ac"], value: outwitAC, type: "circumstance" }] }, owner.id);
                }
            },
            turnEnd: ({ owner, actor }) => {
                if (edge === "outwit" && actor === huntOf(owner).prey) {
                    owner.effects = owner.effects.filter((e) => !(e.slug === "outwit" && e.source === owner.id));
                }
            },
            actionStart: ({ owner, actor, action, choice }) => {
                if (actor !== owner) return;
                huntOf(owner).acted += 1;
                if (action.kind === "strike") choice.action = adjusted(owner, action, choice.targets[0], owner.attacksMade);
            },
            strike: ({ owner, actor, target, degree }) => {
                const h = huntOf(owner);
                if (actor === owner && target === h.prey && degree >= 2) h.hits += 1;
            },
        },
    };
    return { adjusted, plugin };
}

/** Whether a Strike with `action` can reach `target` now (the policy's own test). */
function inReach(actor, action, target) {
    const d = distance(actor, target);
    return isRanged(action) ? d <= (action.range ?? 30) * 6 : d <= (action.reach ?? 5);
}

/**
 * Hunted Shot or Twin Takedown: two Strikes at the prey for one action, once a turn (flourish). Planning counts it
 * as two attacks; while planning, it is offered only before the plan has attacked (a flourish leads the turn).
 */
function flourishAction(id, weapon, hunter) {
    const planStart = new WeakMap();
    const allowed = (actor, state) => {
        const h = huntOf(actor);
        if (state === actor) return !h.flourished;
        if (!planStart.has(state)) planStart.set(state, state.attacksMade);
        return state.attacksMade === planStart.get(state) && (h.fresh || !h.flourished);
    };
    return {
        id, kind: "custom", cost: 1, traits: ["flourish", "attack"], attacksCounted: 2,
        candidates: (fight, actor, state) => {
            const prey = huntOf(actor).prey;
            if (!prey || !isUp(prey) || !allowed(actor, state) || !inReach(actor, weapon, prey)) return [];
            return [{ targets: [prey] }];
        },
        score: (fight, actor, cand, state) => {
            const prey = cand.targets[0];
            const h = huntOf(actor);
            const m = state.attacksMade;
            const first = hunter.adjusted(actor, weapon, prey, m, h.hits);
            const look = strikeOutlook(fight, actor, first, prey, { attacksMade: m });
            const hit = look.p[2] + look.p[3];
            const s = (action, am) => scoreOf(fight, actor, { action, targets: [prey] }, { attacksMade: am, actionsLeft: state.actionsLeft });
            return s(first, m)
                + hit * s(hunter.adjusted(actor, weapon, prey, m + 1, h.hits + 1), m + 1)
                + (1 - hit) * s(hunter.adjusted(actor, weapon, prey, m + 1, h.hits), m + 1);
        },
        run: (fight, actor, choice) => {
            const h = huntOf(actor);
            h.flourished = true;
            for (let i = 0; i < 2; i++) {
                if (!isUp(actor) || !isUp(h.prey)) break;
                strikeAction(fight, actor, { action: hunter.adjusted(actor, weapon, h.prey, actor.attacksMade), targets: [h.prey] });
            }
        },
    };
}

/**
 * Hunt Prey, offered when the ranger has no living prey, on the foe its Strike would do most to. Scored as the
 * greedy plan with that prey (the actions left after this one, plus most of next turn's gain) against the plan
 * without it, so it is taken exactly when naming the prey pays for its action.
 */
function huntPreyAction(weapon, { swift, hasSwift }) {
    return {
        id: swift ? "hunt-prey-swift" : "hunt-prey", kind: "custom", cost: swift ? 0 : 1, traits: ["concentrate"],
        candidates: (fight, actor, state) => {
            const h = huntOf(actor);
            if (h.planning || state !== actor) return [];
            if (h.prey && isUp(h.prey)) return [];
            // Swift Prey: free as the turn's first action; the one-action Hunt Prey is offered only after that.
            const first = h.acted === 0 && actor.actionsLeft === 3;
            if (swift ? !first : hasSwift && first) return [];
            const foes = foesOf(fight, actor);
            if (!foes.length) return [];
            const reachable = foes.filter((f) => inReach(actor, weapon, f));
            const pool = reachable.length ? reachable : foes;
            let best = null;
            let bestScore = -Infinity;
            for (const f of pool) {
                const s = reachable.length ? scoreOf(fight, actor, { action: weapon, targets: [f] }, actor) : -distance(actor, f);
                if (s > bestScore) [best, bestScore] = [f, s];
            }
            return [{ targets: [best] }];
        },
        score: (fight, actor, cand, state) => {
            const h = huntOf(actor);
            const saved = { prey: h.prey, hits: h.hits };
            const n = state.actionsLeft;
            const m = state.attacksMade;
            const left = n - (swift ? 0 : 1);
            h.planning = true;
            try {
                const bestNow = planValue(fight, actor, 1, m);
                const without = planValue(fight, actor, n, m);
                h.fresh = true;
                const nextWithout = planValue(fight, actor, 3, 0);
                Object.assign(h, { prey: cand.targets[0], hits: 0 });
                const nextWith = planValue(fight, actor, 3, 0);
                h.fresh = false;
                const withPrey = left > 0 ? planValue(fight, actor, left, m) : 0;
                return bestNow + withPrey - without + 0.8 * Math.max(0, nextWith - nextWithout);
            } finally {
                Object.assign(h, saved, { planning: false, fresh: false });
            }
        },
        run: (fight, actor, choice) => {
            Object.assign(huntOf(actor), { prey: choice.targets[0], hits: 0 });
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The spec                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "ranger" } = {}) {
    const edge = meta.subclasses.includes(subclass) ? subclass : meta.defaultSubclass;
    const lineId = LINES[picks[1]] ? picks[1] : "hunted-shot";
    const line = LINES[lineId];
    const ranks = classData("ranger").ranks;
    const armor = bestArmor(attribute(line.attributes.dex, level));
    const c = chassisFor("ranger", {
        level, key: line.key, attributes: line.attributes,
        armor: { category: armor.category, item: armor.item, dexCap: armor.dexCap },
        weapon: { category: "martial" },
    });
    const weapon = weaponStrike(c, line.weapon);
    const hunter = makeHunter({ level, edge, weaponRank: c.weaponRank, armorRank: at(ranks[armor.category], level) });
    const swift = level >= (featureLevel("ranger", /^Swift Prey/) ?? 19);

    const actions = [
        weapon,
        huntPreyAction(weapon, { swift: false, hasSwift: swift }),
        flourishAction(lineId, weapon, hunter),
    ];
    if (swift) actions.push(huntPreyAction(weapon, { swift: true, hasSwift: true }));

    return {
        id: seat, name: "Ranger", side: "party", level, ...line.formation,
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        skills: {
            survival: skillModifier(c.attr.wis, primarySkill(level), level),
            nature: skillModifier(c.attr.wis, secondarySkill(level), level),
            stealth: skillModifier(c.attr.dex, secondarySkill(level), level),
            athletics: skillModifier(c.attr.str, 1, level),
        },
        saveAdjustments: saveAdjustmentsAt("ranger", level),
        actions,
        plugins: [hunter.plugin],
        policy: {
            // A Strike is scored as it will be rolled: volley, and the edge against the prey.
            score: (cand, { fight, actor, state, helpers }) => {
                if (cand.action.kind !== "strike") return undefined;
                const action = hunter.adjusted(actor, cand.action, cand.targets[0], state.attacksMade);
                if (action === cand.action) return undefined;
                return helpers.scoreOf(fight, actor, { ...cand, action }, state);
            },
        },
        notes: { edge, line: lineId, armor: armor.name, weapon: line.weapon.id },
    };
}
