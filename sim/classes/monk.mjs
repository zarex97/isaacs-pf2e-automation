/**
 * Monk (Player Core 2): an unarmored flurry striker, one spec per remaster stance (the 1st-level class feat that
 * shapes a monk more than anything else). Every number below is read from pf2e's packs
 * (`../pf2e-14-dev/packs/pf2e/`) or from the Paizo snapshot (`sim/data/paizo-classes.json`, which `chassisFor` uses).
 *
 * Chassis and class features (`class-features/*.json`):
 *
 * - **Hit Points** 10 + Constitution, **unarmed and simple** trained → expert 5 (Expert Strikes) → master 13 (Master
 *   Strikes), **unarmored defense** expert → master 13 (Graceful Mastery) → legendary 17 (Graceful Legend), all
 *   saves expert, **class DC** trained → expert 9 (Monk Expertise) → master 17, Perception expert at 5: the snapshot.
 * - **Powerful Fist** (`powerful-fist.json`): the fist's die is d6 (agile, finesse, nonlethal, unarmed, brawling).
 * - **Flurry of Blows** (`flurry-of-blows.json`): one action, flourish, two unarmed Strikes, MAP applied normally.
 *   A `custom` action that runs two real Strikes, so each is rolled, credited and MAP-counted on its own; it carries
 *   `attacksCounted: 2` so the policy's planner advances MAP as the engine does.
 * - **Mystic Strikes** (3rd): magical unarmed attacks — a no-op against the benchmark's enemies, which resist nothing.
 *   Metal Strikes (9th) and Adamantine Strikes (17th) likewise.
 * - **Incredible Movement** (3rd, `incredible-movement.json`): +`5 × floor((level + 5) / 4)` status to Speed.
 * - **Expert Strikes** (5th, `expert-strikes.json`): critical specialization with brawling unarmed attacks — the
 *   brawling group's Fortitude save against the class DC or slowed 1 until the end of the monk's next turn.
 * - **Weapon Specialization** (7th) and **Greater Weapon Specialization** (15th): the chassis's own.
 * - **Path to Perfection** (7th), **Second Path** (11th), **Third Path** (15th) (`path-to-perfection.json` …): the
 *   chosen save to master and success → critical success; a different save likewise at 11th; one of the two to
 *   legendary at 15th with critical failure → failure. `picks[7]`, `picks[11]`, `picks[15]` choose (default Will,
 *   Fortitude, Will). The snapshot's three adjustments all say "chosen", so they are mapped per feature here rather
 *   than through `saveAdjustmentsAt`, which takes one chosen save.
 * - **Perfected Form** (19th, `perfected-form.json`): the first Strike of a turn treats a die below 10 as a 10.
 *
 * Stances (`feats/class/monk/level-1/*-stance.json`, all Player Core 2): entering one is an action, every encounter,
 * and it ends when the monk is knocked out.
 *
 *   tiger     tiger claw 1d8 slashing, agile, finesse; a critical hit adds 1d4 persistent bleed. Dexterity build.
 *   mountain  falling stone 1d8 bludgeoning, forceful; the only Strike allowed in the stance; +4 item bonus to AC with
 *             a Dexterity cap of +0 (stacking with the armor potency rune), Speed −5. Strength build, Dexterity low.
 *   dragon    dragon tail 1d10 bludgeoning, backswing. Strength build.
 *   wolf      wolf jaw 1d8 piercing, agile, backstabber, finesse. Dexterity build.
 *
 * The Default line (class feats): the stance (1st); Qi Spells for Inner Upheaval (2nd, `qi-spells.json`,
 * `spells/…/inner-upheaval.json`: one action, a Strike or a Flurry with +1 status to attack and 1d6 extra damage,
 * +1d6 per 4 ranks, 1 Focus Point); Stunning Blows (4th, `level-2/stunning-blows.json`: both Flurry Strikes at one
 * creature, either hits → Fortitude against the class DC or stunned 1, stunned 3 on a critical failure,
 * incapacitation); and the stance's 6th-level feat (`feats/class/monk/level-6/`):
 *
 *   Tiger Slash          two actions, a tiger claw Strike with two extra dice (three at 14th), crit bleed + Strength
 *   Mountain Stronghold  one action, +2 circumstance to AC until the start of the next turn; Dex cap +1 in the stance
 *   Dragon Roar          one action, 15-foot emanation, Will against Intimidation DC or frightened 1 (2), recharge
 *                        1d4 rounds, each creature once a fight; the next hit on a frightened foe +4 circumstance
 *   Wolf Drag            two actions, a wolf jaw Strike with fatal d12 that knocks the target prone on a hit
 *
 * Approximations and gaps: Flurry's two hits are not combined against resistance (no benchmark enemy resists);
 * forceful and backswing are self effects the plugin sets between Strikes; Mountain Stance's Speed penalty is on the
 * spec, in or out of the stance; Tiger Slash's optional 5-foot push, Tiger Stance's 10-foot Step, the wolf's trip
 * trait while flanking, and Third Path's half damage on a failed damaging save are not modelled; class feats past the
 * 6th level are not taken; the focus pool is one point (one qi spell).
 */
import { at, runes, weaponStrike } from "../chassis.mjs";
import { addEffect } from "../rules/conditions.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../rules/degree.mjs";
import { areaTargets, saveAction, strike } from "../engine/actions.mjs";
import { saveEV, strikeEV, strikeOutlook } from "../engine/ev.mjs";
import { distance, foesOf, isUp } from "../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { addDice } from "../extract.mjs";
import { chassisFor, classData, featureLevel, primarySkill, secondarySkill, skillModifier } from "./paizo.mjs";

export const meta = {
    id: "monk",
    catalogue: { class: "monk" },
    name: "Monk",
    subclasses: ["tiger", "mountain", "dragon", "wolf"],
    defaultSubclass: "tiger",
    slots: {
        2: ["qi-spells", "stunning-blows", "none"],
        4: ["stunning-blows", "qi-spells", "none"],
        6: ["stance-feat", "none"],
        7: ["will", "fortitude", "reflex"],
        11: ["fortitude", "reflex", "will"],
        15: ["will", "fortitude", "reflex"],
    },
};

const SLUG = "monk";

/** Feature levels, from the snapshot. */
const LEVEL = {
    incredibleMovement: featureLevel(SLUG, /^Incredible Movement/) ?? 3,
    expertStrikes: featureLevel(SLUG, /^Expert Strikes/) ?? 5,
    perfectedForm: featureLevel(SLUG, /^Perfected Form/) ?? 19,
};

/** The four stances: their Strike, the build that wields it, and the 6th-level feat that goes with it. */
const STANCES = {
    tiger: {
        name: "Tiger Stance",
        strike: { id: "tiger-claw", name: "Tiger Claw", die: "d8", type: "slashing", traits: ["agile", "finesse", "nonlethal", "unarmed"] },
        attributes: { dex: "key", str: "mid", con: "mid", wis: "low", int: "dump", cha: "dump" },
        bleed: true,
    },
    mountain: {
        name: "Mountain Stance",
        strike: { id: "falling-stone", name: "Falling Stone", die: "d8", type: "bludgeoning", traits: ["forceful", "nonlethal", "unarmed"] },
        attributes: { str: "key", dex: "low", con: "mid", wis: "mid", int: "dump", cha: "dump" },
        exclusive: true,
        speed: -5,
    },
    dragon: {
        name: "Dragon Stance",
        strike: { id: "dragon-tail", name: "Dragon Tail", die: "d10", type: "bludgeoning", traits: ["backswing", "nonlethal", "unarmed"] },
        attributes: { str: "key", dex: "mid", con: "mid", wis: "low", int: "dump", cha: "dump" },
    },
    wolf: {
        name: "Wolf Stance",
        strike: { id: "wolf-jaw", name: "Wolf Jaw", die: "d8", type: "piercing", traits: ["agile", "backstabber", "finesse", "nonlethal", "unarmed"] },
        attributes: { dex: "key", str: "mid", con: "mid", wis: "low", int: "dump", cha: "dump" },
    },
};

const SAVES = ["fortitude", "reflex", "will"];

/** The monk's state for this fight, on the combatant (specs are shared between trials). */
function stateOf(actor) {
    return (actor.memory.monk ??= { inStance: false, flourished: false, roarReady: 0 });
}

/** Whether the policy may take `action` now: the stance's gates and one flourish a turn. */
function allowedNow(actor, action, cfg) {
    const m = stateOf(actor);
    if (action.needsStance && !m.inStance) return false;
    if (action.outsideExclusiveStance && m.inStance && cfg.exclusive) return false;
    if ((action.traits ?? []).includes("flourish") && m.flourished) return false;
    return true;
}

/** The unarmed Strike worth most against `target` at this MAP, among those allowed now. */
function bestStrike(fight, actor, strikes, cfg, target, attacksMade) {
    let best = null;
    let value = -1;
    for (const s of strikes) {
        if (!allowedNow(actor, s, cfg)) continue;
        const v = strikeEV(fight, actor, s, target, { attacksMade });
        if (v > value) [best, value] = [s, v];
    }
    return best;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Actions                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

/** Enter the stance: one action, once an encounter (again after being knocked out). */
function stanceAction(cfg) {
    return {
        id: `${cfg.stance}-stance`, kind: "custom", cost: 1, traits: ["monk", "stance"],
        candidates: (fight, actor) => (stateOf(actor).inStance ? [] : [{ targets: [] }]),
        // Worth more than a Flurry, so it comes first: the stance shapes every Strike and the AC after it.
        score: (fight, actor) => 10 * Math.max(1, threatPerAction(fight, actor)),
        run: (fight, actor) => {
            stateOf(actor).inStance = true;
            if (cfg.stanceAC) addEffect(actor, { slug: "stance", modifiers: [{ domains: ["ac"], value: cfg.stanceAC, type: "item" }] }, null);
        },
    };
}

/** Inner Upheaval's +1 status to attack for the Strikes it makes. */
const UPHEAVAL_EFFECT = { slug: "inner-upheaval", modifiers: [{ domains: ["attack"], value: 1, type: "status" }] };

/**
 * Flurry of Blows, or Inner Upheaval used to Flurry (`upheaval` = its extra dice): two unarmed Strikes for one
 * action. If the first drops its target the second goes to another foe in reach. Stunning Blows follows when both
 * Strikes went to one creature and either hit.
 */
function flurryAction(cfg, strikes, upheaval = null) {
    const stun = {
        id: "stunning-blows", kind: "save", dc: "class", save: "fortitude", incapacitation: true, rank: cfg.level / 2,
        effects: {
            failure: [{ type: "condition", slug: "stunned", value: 1 }],
            criticalFailure: [{ type: "condition", slug: "stunned", value: 3 }],
        },
    };
    const boosted = (s) => (upheaval ? { ...s, extra: [...(s.extra ?? []), { formula: upheaval, type: "force" }] } : s);
    // For scoring only: the status +1 read as part of the attack bonus.
    const scored = (s) => (upheaval ? { ...boosted(s), attack: s.attack + 1 } : s);
    return {
        id: upheaval ? "inner-upheaval" : "flurry-of-blows",
        kind: "custom",
        cost: 1,
        // Inner Upheaval is not itself a flourish, but Flurrying with it spends the turn's one flourish.
        traits: upheaval ? ["concentrate", "focus", "monk", "flourish", "attack"] : ["flourish", "monk", "attack"],
        attacksCounted: 2,
        ...(upheaval ? { resource: { focus: 1 } } : {}),
        candidates: (fight, actor) => {
            if (stateOf(actor).flourished) return [];
            return foesOf(fight, actor).filter((f) => distance(actor, f) <= 5).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const first = bestStrike(fight, actor, strikes, cfg, t, state.attacksMade);
            const second = bestStrike(fight, actor, strikes, cfg, t, state.attacksMade + 1);
            if (!first || !second) return 0;
            const sub = { actionsLeft: state.actionsLeft, attacksMade: state.attacksMade };
            let total = scoreOf(fight, actor, { action: scored(first), targets: [t] }, sub);
            total += scoreOf(fight, actor, { action: scored(second), targets: [t] }, { ...sub, attacksMade: state.attacksMade + 1 });
            if (cfg.stunningBlows) {
                const h1 = strikeOutlook(fight, actor, scored(first), t, { attacksMade: state.attacksMade }).p;
                const h2 = strikeOutlook(fight, actor, scored(second), t, { attacksMade: state.attacksMade + 1 }).p;
                const anyHit = 1 - (1 - h1[2] - h1[3]) * (1 - h2[2] - h2[3]);
                const { p } = saveEV(fight, actor, stun, t);
                total += anyHit * (p[1] * effectValue(fight, actor, t, stun.effects.failure[0]) + p[0] * effectValue(fight, actor, t, stun.effects.criticalFailure[0]));
            }
            return total;
        },
        run: (fight, actor, choice) => {
            const target = choice.targets[0];
            if (upheaval) addEffect(actor, UPHEAVAL_EFFECT, null);
            const hits = [];
            let t = target;
            for (let i = 0; i < 2 && isUp(actor); i++) {
                if (!isUp(t)) t = foesOf(fight, actor).filter((f) => distance(actor, f) <= 5)[0];
                if (!t) break;
                const s = bestStrike(fight, actor, strikes, cfg, t, actor.attacksMade);
                if (!s) break;
                const result = strike(fight, actor, { action: boosted(s), targets: [t] });
                hits.push({ t, degree: result?.degree ?? -1 });
            }
            if (upheaval) actor.effects = actor.effects.filter((e) => e.slug !== UPHEAVAL_EFFECT.slug);
            if (cfg.stunningBlows && hits.length === 2 && hits[0].t === target && hits[1].t === target
                && hits.some((h) => h.degree >= SUCCESS) && isUp(target)) {
                saveAction(fight, actor, { action: stun, targets: [target] });
            }
        },
    };
}

/** Dragon Roar (6th): a 15-foot emanation of fear, recharging in 1d4 rounds, each creature once a fight. */
function dragonRoarAction(cfg) {
    const roar = {
        id: "dragon-roar", kind: "save", dc: cfg.intimidationDC, save: "will", area: { type: "emanation", size: 15 },
        traits: ["auditory", "emotion", "fear", "mental", "monk"],
        effects: {
            failure: [{ type: "condition", slug: "frightened", value: 1 }],
            criticalFailure: [{ type: "condition", slug: "frightened", value: 2 }],
        },
    };
    const fresh = (fight, actor) => areaTargets(fight, actor, roar, null).filter((f) => !f.immuneTo.has(`dragon-roar:${actor.id}`));
    return {
        id: "dragon-roar", kind: "custom", cost: 1, traits: roar.traits, needsStance: true,
        candidates: (fight, actor) => {
            if (fight.round < stateOf(actor).roarReady) return [];
            const caught = fresh(fight, actor);
            return caught.length ? [{ targets: caught }] : [];
        },
        score: (fight, actor, cand) => cand.targets.reduce((sum, t) => {
            const { p } = saveEV(fight, actor, roar, t);
            return sum + p[1] * effectValue(fight, actor, t, roar.effects.failure[0]) + p[0] * effectValue(fight, actor, t, roar.effects.criticalFailure[0]);
        }, 0) + 2,
        run: (fight, actor, choice) => {
            saveAction(fight, actor, { action: roar, targets: choice.targets });
            for (const t of choice.targets) t.immuneTo.add(`dragon-roar:${actor.id}`);
            stateOf(actor).roarReady = fight.round + rollFormula("1d4", fight.rng);
            addEffect(actor, {
                slug: "dragon-roar",
                modifiers: [{ domains: ["strike-damage"], value: 4, type: "circumstance" }],
                expiry: { of: actor.id, phase: "end", turns: 2 },
            }, null);
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function monkPlugin(cfg) {
    const brawlingSave = {
        id: "brawling-critical", kind: "save", dc: "class", save: "fortitude",
        effects: {
            failure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "end" } }],
            criticalFailure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "end" } }],
        },
    };
    const dice = runes.strikingDice(cfg.level);
    const leaveStance = (owner) => {
        stateOf(owner).inStance = false;
        owner.effects = owner.effects.filter((e) => !["stance", "mountain-stronghold", "dragon-roar", "forceful", "backswing"].includes(e.slug));
    };
    return {
        id: "monk",
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.monk = { inStance: false, flourished: false, roarReady: 0 };
            },
            downed: ({ owner, target }) => {
                if (target === owner) leaveStance(owner);
            },
            turnStart: ({ owner, actor }) => {
                if (actor !== owner) return;
                stateOf(owner).flourished = false;
                owner.effects = owner.effects.filter((e) => e.slug !== "forceful");
            },
            actionStart: ({ owner, actor, action }) => {
                if (actor === owner && (action.traits ?? []).includes("flourish")) stateOf(owner).flourished = true;
            },
            // Perfected Form: the first Strike of the turn (no attack made yet) treats a die below 10 as a 10.
            rollRolled: ({ owner, actor, roller, rolled, kind }) => {
                if (cfg.level < LEVEL.perfectedForm || actor !== owner || roller !== owner || kind !== "strike") return;
                if (owner.attacksMade === 0 && rolled.die < 10) rolled.die = 10;
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                if (actor !== owner) return;
                const traits = action.traits ?? [];
                // Forceful: +1 circumstance damage per weapon die on the second attack of the turn, +2 on later ones.
                if (traits.includes("forceful")) {
                    const per = Math.min(2, owner.attacksMade);
                    if (per > 0) addEffect(owner, { slug: "forceful", modifiers: [{ domains: ["strike-damage"], value: per * dice, type: "circumstance" }] }, null);
                }
                // Backswing: after a miss with it, +1 circumstance to attack for the rest of the turn.
                if (traits.includes("backswing") && degree < SUCCESS) {
                    addEffect(owner, { slug: "backswing", modifiers: [{ domains: ["attack"], value: 1, type: "circumstance" }], expiry: { of: owner.id, phase: "end", turns: 1 } }, null);
                }
                // Dragon Roar's +4 goes on the first hit against a frightened creature.
                if (degree >= SUCCESS && target?.conditions.has("frightened")) owner.effects = owner.effects.filter((e) => e.slug !== "dragon-roar");
                // Expert Strikes: the brawling group's critical specialization.
                if (degree === CRITICAL_SUCCESS && cfg.level >= LEVEL.expertStrikes && action.group === "brawling" && target && isUp(target)) {
                    saveAction(fight, owner, { action: brawlingSave, targets: [target] });
                }
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The build                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

/** Path to Perfection's three choices, in feature order, validated. */
function pathsFrom(picks) {
    const first = picks[7] ?? "will";
    const second = picks[11] ?? (first === "fortitude" ? "will" : "fortitude");
    const third = picks[15] ?? first;
    if (![first, second, third].every((s) => SAVES.includes(s))) throw new Error(`Path to Perfection takes ${SAVES.join(", ")}`);
    if (second === first) throw new Error("Second Path to Perfection must choose a different save");
    if (third !== first && third !== second) throw new Error("Third Path to Perfection must choose a save already chosen");
    return { "Path to Perfection": first, "Second Path to Perfection": second, "Third Path to Perfection": third };
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "monk" } = {}) {
    const stance = STANCES[subclass];
    if (!stance) throw new Error(`Unknown monk stance "${subclass}"; try ${meta.subclasses.join(", ")}`);

    // Path to Perfection: master in a save at 7th, a second at 11th, one of them legendary at 15th.
    const paths = pathsFrom(picks);
    const saveRanks = Object.fromEntries(SAVES.map((s) => [s, { 1: 2 }]));
    const rankOf = { "Path to Perfection": [7, 3], "Second Path to Perfection": [11, 3], "Third Path to Perfection": [15, 4] };
    for (const [feature, save] of Object.entries(paths)) {
        const [from, rank] = rankOf[feature];
        saveRanks[save][from] = rank;
    }
    const saveAdjustments = {};
    for (const a of classData(SLUG).saveAdjustments) {
        if (a.level > level) continue;
        const save = paths[a.feature];
        if (save) saveAdjustments[save] = { ...(saveAdjustments[save] ?? {}), ...a.adjustment };
    }

    const c = chassisFor(SLUG, {
        level, key: stance.attributes.str === "key" ? "str" : "dex",
        attributes: stance.attributes,
        armor: { category: "unarmored", item: 0, dexCap: 99 },
        weapon: { category: "unarmed" },
        overrides: saveRanks,
    });

    // Class feats on the Default line.
    const second = picks[2] ?? "qi-spells";
    const fourth = picks[4] ?? (second === "stunning-blows" ? "qi-spells" : "stunning-blows");
    const feats = new Set();
    if (level >= 2 && second !== "none") feats.add(second);
    if (level >= 4 && fourth !== "none") feats.add(fourth);
    const stanceFeat = level >= 6 && (picks[6] ?? "stance-feat") === "stance-feat";

    const cfg = {
        level, stance: subclass, exclusive: !!stance.exclusive, stunningBlows: feats.has("stunning-blows"),
        intimidationDC: 10 + skillModifier(c.attr.cha, secondarySkill(level), level),
    };
    // Mountain Stance: +4 item bonus to AC with a Dexterity cap of +0 (+1 with Mountain Stronghold), replacing Dexterity.
    if (subclass === "mountain") cfg.stanceAC = 4 + Math.min(c.attr.dex, stanceFeat ? 1 : 0) - c.attr.dex;

    const attackAttr = (traits) => (traits.includes("finesse") && c.attr.dex > c.attr.str ? "dex" : "str");
    const unarmed = (weapon, extra = {}) => ({ ...weaponStrike(c, { ...weapon, attribute: attackAttr(weapon.traits) }), group: "brawling", ...extra });

    // Powerful Fist: 1d6. Outside an exclusive stance only.
    const fistTraits = ["agile", "finesse", "nonlethal", "unarmed"];
    const fist = unarmed({ id: "fist", name: "Fist", die: "d6", type: "bludgeoning", traits: fistTraits }, { outsideExclusiveStance: true });

    // The stance's Strike; backstabber is +1 precision against an off-guard target (+2 with a +3 potency rune).
    const s = stance.strike;
    const backstab = s.traits.includes("backstabber") ? [{ formula: String(at({ 1: 1, 16: 2 }, level)), type: s.type, precision: true, when: "off-guard" }] : null;
    const stanceStrike = unarmed({ ...s, ...(backstab ? { extra: backstab } : {}) }, {
        needsStance: true,
        ...(stance.bleed ? { onCrit: [{ type: "persistent", formula: "1d4", damageType: "bleed" }] } : {}),
    });
    // The stance's Strike first, so it wins a tie (two Strikes that both finish the target).
    const strikes = [stanceStrike, fist];
    const actions = [...strikes, stanceAction(cfg), flurryAction(cfg, strikes)];

    let focus = 0;
    if (feats.has("qi-spells")) {
        // Inner Upheaval: 1d6 extra, +1d6 per 4 ranks above 1st (focus spells are cast at half level, rounded up).
        const rank = Math.ceil(level / 2);
        actions.push(flurryAction(cfg, strikes, `${1 + Math.floor((rank - 1) / 4)}d6`));
        focus = 1;
    }

    if (stanceFeat) {
        if (subclass === "tiger") {
            // Tiger Slash: two extra weapon dice (three at 14th); a critical hit's bleed adds Strength.
            const extraDice = `${level >= 14 ? 3 : 2}${s.die}`;
            actions.push({
                ...stanceStrike, id: "tiger-slash", name: "Tiger Slash", cost: 2, damage: addDice(stanceStrike.damage, extraDice),
                onCrit: [{ type: "persistent", formula: `1d4+${c.attr.str}`, damageType: "bleed" }],
            });
        } else if (subclass === "mountain") {
            actions.push({
                id: "mountain-stronghold", kind: "buff", cost: 1, self: true, needsStance: true, traits: ["monk"],
                effect: { slug: "mountain-stronghold", modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }], duration: { turns: 1, phase: "start" } },
            });
        } else if (subclass === "dragon") {
            actions.push(dragonRoarAction(cfg));
        } else if (subclass === "wolf") {
            actions.push({
                ...stanceStrike, id: "wolf-drag", name: "Wolf Drag", cost: 2, traits: [...stanceStrike.traits, "fatal-d12"],
                onHit: [{ type: "condition", slug: "prone" }],
            });
        }
    }

    const movement = level >= LEVEL.incredibleMovement ? 5 * Math.floor((level + 5) / 4) : 0;
    return {
        id: seat, name: `Monk (${stance.name})`, side: "party", level,
        hp: c.hp, ac: c.ac, speed: 25 + movement + (stance.speed ?? 0), perception: c.perception, saves: c.saves, classDC: c.classDC,
        skills: {
            athletics: skillModifier(c.attr.str, cfg.stance === "tiger" || cfg.stance === "wolf" ? secondarySkill(level) : primarySkill(level), level),
            acrobatics: skillModifier(c.attr.dex, cfg.stance === "tiger" || cfg.stance === "wolf" ? primarySkill(level) : secondarySkill(level), level),
        },
        saveAdjustments,
        ...(focus ? { resources: { focus } } : {}),
        actions,
        plugins: [monkPlugin(cfg)],
        policy: {
            score: (cand, { actor }) => (allowedNow(actor, cand.action, cfg) ? undefined : 0),
        },
    };
}
