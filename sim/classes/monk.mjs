/**
 * Monk (Player Core 2): an unarmored flurry striker. pf2e gives the monk no subclass; its stance is the choice that
 * shapes a monk most, so the Subclass axis is the remaster stance a Build fights in. Every number below is read from
 * pf2e's packs (`../pf2e-14-dev/packs/pf2e/`, snapshotted in `sim/data/paizo-feats.json` and `paizo-spells.json`) or
 * from the Paizo snapshot (`sim/data/paizo-classes.json`, which `chassisFor` uses).
 *
 * ── Sources for the Default lines (remaster first; summarised, not quoted) ─────────────────────────────────────────
 *
 *   RPGBOT, Monk Handbook                     https://rpgbot.net/p2/characters/classes/monk/
 *   Tarondor's Guide to the (Remastered) Monk https://paizo.com/threads/rzs76blj
 *                                             https://www.reddit.com/r/Pathfinder2e/comments/1o8rbr9/tarondors_guide_to_the_pathfinder_second_edition/
 *   r/Pathfinder2e, "Need help picking monk feats"     https://www.reddit.com/r/Pathfinder2e/comments/1q8nz7a/need_help_picking_monk_feats/
 *   r/Pathfinder2e, "Stunning Fist feels like the most overrated feat"
 *                                             https://www.reddit.com/r/Pathfinder2e/comments/1y3dcb3/possible_hot_take_stunning_fist_feels_like_the/
 *   r/Pathfinder2e, "Strongest possible monk build"     https://www.reddit.com/r/Pathfinder2e/comments/1i4pgjk/strongest_possible_monk_build_with_free_archetype/
 *   r/Pathfinder2e, "How good is this AC-focused monk build?"
 *                                             https://www.reddit.com/r/Pathfinder2e/comments/1yivzhu/how_good_is_this_acfocused_monk_build/
 *   r/Pathfinder2e, "Remaster Monk"            https://www.reddit.com/r/Pathfinder2e/comments/1e73x5v/remaster_monk/
 *   Paizo forums, "101 Monk Builds"           https://paizo.com/threads/rzs434oz
 *   Paizo forums, "Monastic Archer Monk build help"     https://paizo.com/threads/rzs7d2ng
 *   YouTube, "Monk Level 1 Stances Tier Ranking"        https://www.youtube.com/watch?v=1LgWRcnEHXM
 *
 * What they agree on, in short: take the stance you mean to fight in at 1st; Stunning Blows at 2nd is the majority
 * pick (the "overrated" thread is the dissent: incapacitation blunts it against bosses, and some take Qi Spells
 * first); Qi Spells for Inner Upheaval soon after; the stance's own follow-up at 6th where it has one (Crane Flutter
 * and Stumbling Feint are rated highest; Tiger Slash and Dragon Roar are rated weak by RPGBOT, which would take
 * Advanced Qi Spells' Qi Blast instead — kept as the alternative); Stand Still as the generic reaction; Prevailing
 * Position at 10th; Meditative Focus once a Build has two qi spells, Reflexive Stance for stance monks (RPGBOT and
 * Tarondor both list it; Meditative Focus is the dissent for qi-heavy lines); Diamond Fists at 18th (strongest on
 * agile and forceful stances); Impossible Technique at 20th. Monastic Archer lines skip the unarmed-only feats and take
 * Triangle Shot. Mountain monks take Mountain Stronghold and Mountain Quake; Ironblood is the Strength weapon-style
 * pick at 8th; Tangled Forest is the movement-denial pick.
 *
 * ── Chassis and class features (`class-features/*.json`) ──────────────────────────────────────────────────────────
 *
 * - Hit Points 10 + Constitution; unarmed and simple trained → expert 5 → master 13; unarmored defense expert →
 *   master 13 → legendary 17; saves expert; class DC trained → expert 9 → master 17; Perception expert at 5; qi spell
 *   proficiency trained → expert 9 → master 17 (Monk Expertise, Graceful Legend): the snapshot, through `chassisFor`.
 * - Powerful Fist: the fist is 1d6. Flurry of Blows: one action, flourish, two unarmed Strikes, MAP as normal.
 * - Mystic, Metal and Adamantine Strikes: no benchmark creature resists by material (Inert).
 * - Incredible Movement: +5 × floor((level + 5) / 4) status to Speed.
 * - Expert Strikes: the brawling group's critical specialization (Fortitude against the class DC or slowed 1).
 * - Path to Perfection (7th), Second (11th), Third (15th): Slots 7, 11 and 15 choose the save.
 * - Perfected Form (19th): the first Strike of a turn treats a die below 10 as a 10.
 *
 * ── Stances (the Subclasses) ──────────────────────────────────────────────────────────────────────────────────────
 *
 *   tiger            1d8 S agile finesse; a critical hit adds 1d4 persistent bleed
 *   mountain         1d8 B forceful, the only Strike; +4 item AC, Dex cap +0 (+1 Stronghold, +2 Quake), Speed −5
 *   dragon           1d10 B backswing
 *   wolf             1d8 P agile backstabber finesse; trip while flanking (a Trip on a flanked foe)
 *   crane            1d6 B agile finesse, the only Strike; +1 circumstance AC
 *   stumbling        1d8 B agile backstabber finesse, the only Strike; an enemy that hits you is off-guard to your
 *                    next stumbling swing before the end of your next turn
 *   rushing-goat     1d8 B forceful shove, the only Strike; + circumstance damage per die after a Stride
 *   twisting-petal   1d6 S agile finesse shove
 *   reflective-ripple 1d6 B agile disarm finesse trip; +1 circumstance to Trip (a Trip action)
 *   flood            1d8 B trip, the only Strike; held breath: casting a spell ends it, so no qi spell in it
 *   cobra (4th)      1d4 P agile deadly d10 finesse venomous (1 persistent poison, 2 with greater striking), the
 *                    only Strike; +1 circumstance to Fortitude. Before 4th the Build stands in Tiger Stance.
 *   ironblood (8th)  1d8 B parry sweep; resistance 2/3/4/5 to all damage. Before 8th, Dragon Stance.
 *   tangled-forest (8th) 1d8 S agile finesse; an enemy in reach moving away saves (Reflex, class DC) or is stopped.
 *                    Before 8th, Tiger Stance.
 *   kaiju (8th)      1d8 B backswing fatal d12 reach, the only Strike; Large (reach 10), clumsy 1; a critical hit
 *                    splashes 1 per die within 10 feet. Before 8th, Dragon Stance.
 *   monastic-archer  a longbow (1d8 P deadly d10 volley 30, range 100) the only Strike, Flurry with it, monk abilities
 *                    with it within 50 feet; at the back.
 *   shooting-stars (2nd) shuriken (1d4 P agile, thrown 20) with monk abilities. Before 2nd, Tiger Stance.
 *
 * Every class feat to 20th is in the Catalogue (`meta.marks`, `meta.handles`); the ones this file plays are named in
 * `meta.handles`, each playable when picked at a Slot. The approximations each one makes are in its own comment.
 *
 * Known simplifications: Flurry's two hits are not combined against resistance (no benchmark creature resists);
 * forceful and backswing are self effects set between Strikes; Tiger Stance's 10-foot Step, sweep, parry (except
 * through Ironblood Surge), the water traits, and the push of Tiger Slash are not modelled; a stance's Speed penalty
 * is on the spec whether in the stance or not; a qi spell's choice is fixed (Inner Upheaval, Qi Blast, Medusa's Wrath,
 * Qi Form); "once per hour" and "once per 10 minutes" are once per fight (the day's rests are 10 minutes apart).
 */
import { at, runes, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, has, modifiersOn, removeCondition } from "../rules/conditions.mjs";
import { DOMAINS, stack, touching } from "../rules/modifiers.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { CRITICAL_FAILURE, CRITICAL_SUCCESS, DEGREES, SUCCESS, degreeDistribution, judge } from "../rules/degree.mjs";
import { applyEffects, areaTargets, checkSetup, dealDamage, flankers, heal, saveAction, saveDCOf, saveSetup, stride, strike } from "../engine/actions.mjs";
import { fileCredits, resolveRoll } from "../engine/resolve.mjs";
import { checkOdds, saveEV, strikeEV, strikeOutlook } from "../engine/ev.mjs";
import { moveToward } from "../engine/grid.mjs";
import { distance, foesOf, isRanged, isUp, reachOf, saveOf, withinReach } from "../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { addDice } from "../extract.mjs";
import { chassisFor, classData, featureLevel, primarySkill, secondarySkill, skillModifier, spell } from "./paizo.mjs";

const SLUG = "monk";

/** pf2e's class feat levels. */
const FEAT_LEVELS = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];

/* ------------------------------------------------------------------------------------------------ */
/*  The stances                                                                                     */
/* ------------------------------------------------------------------------------------------------ */

const DEX = { dex: "key", str: "mid", con: "mid", wis: "low", int: "dump", cha: "dump" };
const STR = { str: "key", dex: "mid", con: "mid", wis: "low", int: "dump", cha: "dump" };

/** Each stance: its feat, its level, its Strike, the build that wields it, and what it does besides. */
const STANCES = {
    tiger: {
        feat: "tiger-stance", level: 1, name: "Tiger Stance", attributes: DEX,
        strike: { id: "tiger-claw", name: "Tiger Claw", die: "d8", type: "slashing", traits: ["agile", "finesse", "nonlethal", "unarmed"] },
        bleed: true,
    },
    mountain: {
        feat: "mountain-stance", level: 1, name: "Mountain Stance", attributes: { str: "key", dex: "low", con: "mid", wis: "mid", int: "dump", cha: "dump" },
        strike: { id: "falling-stone", name: "Falling Stone", die: "d8", type: "bludgeoning", traits: ["forceful", "nonlethal", "unarmed"] },
        exclusive: true, speed: -5, mountain: true,
    },
    dragon: {
        feat: "dragon-stance", level: 1, name: "Dragon Stance", attributes: { ...STR, cha: "low" },
        strike: { id: "dragon-tail", name: "Dragon Tail", die: "d10", type: "bludgeoning", traits: ["backswing", "nonlethal", "unarmed"] },
    },
    wolf: {
        feat: "wolf-stance", level: 1, name: "Wolf Stance", attributes: DEX,
        strike: { id: "wolf-jaw", name: "Wolf Jaw", die: "d8", type: "piercing", traits: ["agile", "backstabber", "finesse", "nonlethal", "unarmed"] },
        trip: "flanking",
    },
    crane: {
        feat: "crane-stance", level: 1, name: "Crane Stance", attributes: { dex: "key", str: "low", con: "mid", wis: "mid", int: "dump", cha: "dump" },
        strike: { id: "crane-wing", name: "Crane Wing", die: "d6", type: "bludgeoning", traits: ["agile", "finesse", "nonlethal", "unarmed"] },
        exclusive: true, circumstanceAC: 1,
    },
    stumbling: {
        feat: "stumbling-stance", level: 1, name: "Stumbling Stance", attributes: { dex: "key", cha: "mid", con: "mid", str: "low", wis: "low", int: "dump" },
        strike: { id: "stumbling-swing", name: "Stumbling Swing", die: "d8", type: "bludgeoning", traits: ["agile", "backstabber", "finesse", "nonlethal", "unarmed"] },
        exclusive: true, stumbling: true, deception: true,
    },
    "rushing-goat": {
        feat: "rushing-goat-stance", level: 1, name: "Rushing Goat Stance", attributes: STR,
        strike: { id: "ramming-horn", name: "Ramming Horn", die: "d8", type: "bludgeoning", traits: ["forceful", "nonlethal", "shove", "unarmed"] },
        exclusive: true, charge: true,
    },
    "twisting-petal": {
        feat: "twisting-petal-stance", level: 1, name: "Twisting Petal Stance", attributes: { dex: "key", cha: "mid", con: "mid", str: "low", wis: "low", int: "dump" },
        strike: { id: "gale-blossom", name: "Gale Blossom", die: "d6", type: "slashing", traits: ["agile", "finesse", "nonlethal", "shove", "unarmed"] },
        deception: true, feintBonus: 1,
    },
    "reflective-ripple": {
        feat: "reflective-ripple-stance", level: 1, name: "Reflective Ripple Stance", attributes: DEX,
        strike: { id: "flowing-wave", name: "Flowing Wave", die: "d6", type: "bludgeoning", traits: ["agile", "disarm", "finesse", "nonlethal", "trip", "unarmed", "water"] },
        trip: "always", tripBonus: 1,
    },
    flood: {
        feat: "flood-stance", level: 1, name: "Flood Stance", attributes: STR,
        strike: { id: "flooded-river", name: "Flooded River", die: "d8", type: "bludgeoning", traits: ["nonlethal", "trip", "unarmed", "water"] },
        exclusive: true, breath: true,
    },
    cobra: {
        feat: "cobra-stance", level: 4, name: "Cobra Stance", attributes: DEX, precursor: "tiger",
        strike: { id: "cobra-fang", name: "Cobra Fang", die: "d4", type: "piercing", traits: ["agile", "deadly-d10", "finesse", "unarmed", "venomous"] },
        exclusive: true, cobra: true,
    },
    ironblood: {
        feat: "ironblood-stance", level: 8, name: "Ironblood Stance", attributes: STR, precursor: "dragon",
        strike: { id: "iron-sweep", name: "Iron Sweep", die: "d8", type: "bludgeoning", traits: ["nonlethal", "parry", "sweep", "unarmed"] },
        ironblood: true,
    },
    "tangled-forest": {
        feat: "tangled-forest-stance", level: 8, name: "Tangled Forest Stance", attributes: DEX, precursor: "tiger",
        strike: { id: "lashing-branch", name: "Lashing Branch", die: "d8", type: "slashing", traits: ["agile", "finesse", "nonlethal", "unarmed"] },
        hold: true,
    },
    kaiju: {
        feat: "kaiju-stance", level: 8, name: "Kaiju Stance", attributes: STR, precursor: "dragon",
        strike: { id: "shattering-earth", name: "Shattering Earth", die: "d8", type: "bludgeoning", traits: ["backswing", "fatal-d12", "reach", "unarmed"], reach: 10 },
        exclusive: true, kaiju: true,
    },
    "monastic-archer": {
        feat: "monastic-archer-stance", level: 1, name: "Monastic Archer Stance", attributes: { dex: "key", wis: "mid", con: "mid", str: "low", int: "dump", cha: "dump" },
        strike: { id: "longbow", name: "Longbow", die: "d8", type: "piercing", traits: ["deadly-d10", "volley-30"], range: 100, group: "bow" },
        exclusive: true, ranged: true, abilityRange: 50, formation: { formation: "back", backDistance: 35 },
    },
    "shooting-stars": {
        feat: "shooting-stars-stance", level: 2, name: "Shooting Stars Stance", attributes: DEX, precursor: "tiger",
        strike: { id: "shuriken", name: "Shuriken", die: "d4", type: "piercing", traits: ["agile", "monk", "thrown"], range: 20, group: "dart", damageAttribute: "str" },
        ranged: true, abilityRange: 20,
    },
};

const STANCE_BY_FEAT = Object.fromEntries(Object.entries(STANCES).map(([k, s]) => [s.feat, k]));

/* ------------------------------------------------------------------------------------------------ */
/*  The Default lines                                                                               */
/* ------------------------------------------------------------------------------------------------ */

/** The generic line (see the sources above); each stance overrides its own Slots. */
// Re-picked from the Swaps for Band v4 (#207): 10 Harmonize Self and 16 Winding Flow, over Prevailing Position and Reflexive Stance.
const BASE_LINE = {
    2: "stunning-blows", 4: "qi-spells", 6: "advanced-qi-spells", 8: "stand-still", 10: "harmonize-self",
    12: "meditative-focus", 14: "peerless-form", 16: "winding-flow", 18: "diamond-fists", 20: "impossible-technique",
};

const LINE_OVERRIDES = {
    tiger: { 6: "tiger-slash", 8: "advanced-qi-spells" },
    mountain: { 6: "mountain-stronghold", 8: "advanced-qi-spells", 14: "mountain-quake" },
    dragon: { 6: "dragon-roar", 8: "advanced-qi-spells" },
    wolf: { 6: "wolf-drag", 8: "advanced-qi-spells" },
    crane: { 6: "crane-flutter", 8: "advanced-qi-spells" },
    stumbling: { 6: "stumbling-feint", 8: "advanced-qi-spells" },
    "rushing-goat": { 6: "momentous-charge", 8: "advanced-qi-spells", 12: "five-gods-ram" },
    "twisting-petal": { 8: "scattering-in-spring", 12: "whirling-in-the-summer-storm" },
    "reflective-ripple": { 8: "rippling-spin", 12: "wave-spiral" },
    // Flood holds its breath, and casting a spell ends it: no qi spells on this line.
    flood: { 4: "stand-still", 6: "culverts-collapse", 8: "one-inch-punch", 10: "prevailing-position", 12: "reflexive-stance", 16: "master-of-many-styles" },
    cobra: { 1: "tiger-stance", 4: "cobra-stance", 6: "qi-spells", 8: "advanced-qi-spells", 10: "cobra-envenom", 12: "prevailing-position" },
    ironblood: { 1: "dragon-stance", 8: "ironblood-stance", 14: "ironblood-surge" },
    "tangled-forest": { 1: "tiger-stance", 8: "tangled-forest-stance" },
    kaiju: { 1: "dragon-stance", 8: "kaiju-stance", 14: "world-breaking-footfall" },
    "monastic-archer": { 8: "harmonize-self", 10: "prevailing-position", 12: "meditative-focus", 18: "triangle-shot" },
    "shooting-stars": { 1: "tiger-stance", 2: "shooting-stars-stance", 4: "stunning-blows", 6: "qi-spells", 8: "advanced-qi-spells", 18: "grandmaster-qi-spells" },
};

export function defaultLine(subclass) {
    const s = STANCES[subclass];
    return { 1: s.feat, ...BASE_LINE, ...(LINE_OVERRIDES[subclass] ?? {}) };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The Catalogue                                                                                   */
/* ------------------------------------------------------------------------------------------------ */

/** Class feats this file plays, by the level they arrive. */
const PLAYED = {
    1: ["tiger-stance", "mountain-stance", "dragon-stance", "wolf-stance", "crane-stance", "stumbling-stance", "rushing-goat-stance",
        "twisting-petal-stance", "reflective-ripple-stance", "flood-stance", "monastic-archer-stance", "qi-spells"],
    2: ["stunning-blows", "crushing-grab", "shooting-stars-stance", "elemental-fist"],
    4: ["cobra-stance", "flurry-of-maneuvers", "guarded-movement", "harmonize-self", "stand-still", "tributary-circulation"],
    6: ["advanced-qi-spells", "align-qi", "crane-flutter", "culverts-collapse", "dragon-roar", "momentous-charge", "mountain-stronghold",
        "one-inch-punch", "stumbling-feint", "tiger-slash", "whirling-throw", "wolf-drag"],
    8: ["ironblood-stance", "kaiju-stance", "tangled-forest-stance", "mixed-maneuver", "pinning-fire", "rippling-spin", "scattering-in-spring", "wake-to-strife"],
    10: ["cobra-envenom", "knockback-strike", "lessons-of-flux", "prevailing-position", "sleeper-hold", "wave-dashes-rocks", "winding-flow"],
    12: ["disrupt-qi", "dodging-roll", "five-gods-ram", "improved-knockback", "meditative-focus", "reflexive-stance", "wave-spiral", "whirling-in-the-summer-storm", "overwhelming-breath"],
    14: ["ironblood-surge", "mountain-quake", "peerless-form", "shadows-web", "world-breaking-footfall"],
    16: ["master-qi-spells", "one-millimeter-punch", "master-of-many-styles", "shattering-strike-monk"],
    18: ["diamond-fists", "grandmaster-qi-spells", "triangle-shot", "swift-river"],
    20: ["enduring-quickness", "godbreaker", "immortal-techniques", "impossible-technique", "lightning-qi", "wake-of-devastation"],
};

/** Class features this file (or the chassis it builds on) plays. */
const FEATURES = [
    "flurry-of-blows", "powerful-fist", "incredible-movement", "expert-strikes", "perception-expertise", "weapon-specialization",
    "path-to-perfection", "monk-expertise", "second-path-to-perfection", "graceful-mastery", "master-strikes",
    "greater-weapon-specialization", "third-path-to-perfection", "graceful-legend", "perfected-form",
    "mystic-strikes", "metal-strikes", "adamantine-strikes",
];

const inert = (reason) => ({ status: "inert", reason });
const unmodelled = (reason) => ({ status: "unmodelled", reason });

const MARKS = {
    "monastic-weaponry": inert("monk weapon proficiency: every Build fights with its stance's own attack"),
    "advanced-monastic-weaponry": inert("monk weapon proficiency: every Build fights with its stance's own attack"),
    "dancing-leaf": inert("jumping and falling: no benchmark fight has height"),
    "student-of-water": inert("underwater cover and a water feat prerequisite: no benchmark fight is underwater"),
    "deflect-projectile": unmodelled("a reaction to a physical ranged attack: the engine does not offer it a trigger yet (#235)"),
    "projectile-snatching": unmodelled("needs Deflect Projectile, a reaction the engine does not trigger yet (#235)"),
    "return-fire": unmodelled("needs a deflected projectile, which needs the reaction trigger (#235)"),
    "divert-streamflow": unmodelled("a Reposition and a Step: the grid has squares to move a foe to, and Reposition is not played (#195)"),
    "flying-kick": inert("a Leap and a Strike for two actions: no better than Stride and Strike with no terrain"),
    "water-step": inert("striding on liquid: no benchmark fight has water"),
    "wall-run": inert("climbing walls: no benchmark fight has walls or height"),
    "wind-jump": inert("a flying jump: no benchmark fight has height or terrain"),
    "focused-shot": unmodelled("a Strike that ignores concealment and cover, which no creature has until the grid has cover and hiding (#235)"),
    "tangled-forest-rake": unmodelled("a lashing branch Strike plus a Reposition, which is not played on the grid (#195)"),
    "waterfowl-stance": unmodelled("a sword stance whose damage rides Tumble Through and Leap, which the model has no movement for"),
    "snakebirds-shadow": unmodelled("needs Waterfowl Stance, which is not played"),
    "whirling-blade-stance": unmodelled("thrown monk-weapon Strikes chained from target to target: no weapon line is written"),
    "clinging-shadows-initiate": unmodelled("a second, qi-spell stance mid-fight; a Build fights in one stance"),
    "wild-winds-initiate": unmodelled("a second, qi-spell stance mid-fight; a Build fights in one stance"),
    "wild-winds-gust": unmodelled("needs Wild Winds Stance, which is not played"),
    "qi-center": unmodelled("casts a qi-spell stance, which no Build here uses"),
    "fuse-stance": unmodelled("a stance combining two others: no fusion is written"),
};

export const meta = {
    id: "monk",
    catalogue: { class: "monk" },
    name: "Monk",
    subclasses: Object.keys(STANCES),
    defaultSubclass: "mountain",
    handles: [...FEATURES, ...Object.values(PLAYED).flat()],
    marks: MARKS,
    slots: {
        ...Object.fromEntries(FEAT_LEVELS.map((l) => {
            const def = defaultLine("tiger")[l];
            return [l, [def, ...(PLAYED[l] ?? []).filter((x) => x !== def)]];
        })),
        7: ["will", "fortitude", "reflex"],
        11: ["fortitude", "reflex", "will"],
        15: ["will", "fortitude", "reflex"],
    },
};

/* ------------------------------------------------------------------------------------------------ */
/*  Fight state                                                                                      */
/* ------------------------------------------------------------------------------------------------ */

function fresh() {
    return {
        inStance: false, flourished: false, recharge: {}, last: null,
        stumble: new Map(), feint: new Map(), damagedBy: new Set(), medusa: new Set(),
        qiForm: false, lightning: false, envenom: false, waveSpiral: false, windingRound: -1,
        reactAC: null, pendingAttack: null, pendingSave: null, dodge: false, revert: null, surge: false,
    };
}

/** The monk's state for this fight, on the combatant (specs are shared between trials). */
function stateOf(actor) {
    return (actor.memory.monk ??= fresh());
}

/** Whether the policy may take `action` now: the stance's gates, one flourish a turn, Flood's held breath. */
function allowedNow(actor, action, cfg) {
    const m = stateOf(actor);
    if (action.needsStance && !m.inStance) return false;
    if (action.outsideExclusiveStance && m.inStance && cfg.exclusive) return false;
    if ((action.traits ?? []).includes("flourish") && m.flourished) return false;
    if (action.qi && cfg.breath && m.inStance && (action.traits ?? []).includes("concentrate")) return false;
    if (action.lightning && m.lightning) return false;
    if (action.needsStanceKey && (!m.inStance || cfg.stanceKey !== action.needsStanceKey)) return false;
    return true;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Off-guard to the monk alone (Stumbling Stance, a Feint): laid on the target for its own Strikes  */
/* ------------------------------------------------------------------------------------------------ */

const MARK = "monk-off-guard";

function markApplies(owner, target, action, cfg) {
    const m = stateOf(owner);
    if (isRanged(action)) return false;
    if (m.feint.has(target)) return true;
    return cfg.stumbling && action.needsStance && m.stumble.has(target);
}

function layMark(owner, target) {
    if (target.effects.some((e) => e.slug === MARK && e.source === owner.id)) return false;
    addEffect(target, { slug: MARK, feature: "off-guard", modifiers: [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }] }, owner.id);
    return true;
}

function liftMark(owner, target) {
    target.effects = target.effects.filter((e) => !(e.slug === MARK && e.source === owner.id));
}

function withMark(owner, target, on, fn) {
    const laid = on && layMark(owner, target);
    try {
        return fn();
    } finally {
        if (laid) liftMark(owner, target);
    }
}

/** After a Strike: a stumbling mark is spent by the next stumbling swing; a one-attack Feint by the next attack. */
function spendMark(owner, target, action) {
    const m = stateOf(owner);
    if (action.needsStance) m.stumble.delete(target);
    const f = m.feint.get(target);
    if (f?.once) m.feint.delete(target);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Strikes                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

/** The Strike as it is rolled now: Rushing Goat's charge, Qi Form's die, volley within 30 feet. */
function dress(owner, s, target, cfg) {
    const m = stateOf(owner);
    let out = s;
    if (cfg.charge && s.needsStance && m.last === "move") out = { ...out, damage: addDice(out.damage, String(cfg.dice)) };
    if (m.qiForm) out = { ...out, extra: [...(out.extra ?? []), { formula: "1d6", type: "force" }] };
    if (target && (s.traits ?? []).includes("volley-30") && distance(owner, target) <= 30) out = { ...out, attack: out.attack - 2 };
    return out;
}

/** One of the monk's own Strikes, from inside an activity: dressed, marked, rolled. */
function monkStrike(fight, owner, s, target, cfg, opts = {}) {
    const a = dress(owner, s, target, cfg);
    const r = withMark(owner, target, markApplies(owner, target, s, cfg), () => strike(fight, owner, { action: a, targets: [target] }, opts));
    spendMark(owner, target, s);
    return r;
}

/** A Strike's worth to the policy, dressed and marked as it would be rolled. */
function strikeScore(fight, owner, s, target, cfg, state) {
    return withMark(owner, target, markApplies(owner, target, s, cfg), () => scoreOf(fight, owner, { action: dress(owner, s, target, cfg), targets: [target] }, state));
}

/** Its hit chance (success or better) at a MAP. */
function hitChance(fight, owner, s, target, cfg, attacksMade, extraRoll = 0) {
    const p = withMark(owner, target, markApplies(owner, target, s, cfg), () => strikeOutlook(fight, owner, dress(owner, s, target, cfg), target, { attacksMade, extraRoll }).p);
    return p[2] + p[3];
}

function reachOfStrike(s) {
    return isRanged(s) ? s.range * 2 : s.reach ?? 5;
}

/** The Strike worth most against `target` at this MAP, among those allowed now and in reach. */
function bestStrike(fight, actor, strikes, cfg, target, attacksMade, maxRange = Infinity) {
    let best = null;
    let value = -1;
    for (const s of strikes) {
        if (!allowedNow(actor, s, cfg) || !withinReach(actor, target, Math.min(reachOfStrike(s), maxRange))) continue;
        const v = withMark(actor, target, markApplies(actor, target, s, cfg), () => strikeEV(fight, actor, dress(actor, s, target, cfg), target, { attacksMade }));
        if (v > value) [best, value] = [s, v];
    }
    return best;
}

/** Foes some allowed Strike reaches. */
function reachable(fight, actor, strikes, cfg, maxRange = Infinity) {
    return foesOf(fight, actor).filter((f) => strikes.some((s) => allowedNow(actor, s, cfg) && withinReach(actor, f, Math.min(reachOfStrike(s), maxRange))));
}

/** A copy of a Strike with extra weapon dice (One-Inch Punch, Tiger Slash). */
function withDice(s, n) {
    return n ? { ...s, damage: addDice(s.damage, `${n}${s.die}`) } : s;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Checks: Trip, Grapple, Shove, Feint, with Lessons of Flux                                       */
/* ------------------------------------------------------------------------------------------------ */

const until = (owner) => ({ turns: 2, phase: "end", of: "actor" });

/** The maneuvers, as check actions (`engine/actions.mjs` check shape). */
function maneuvers(cfg) {
    const prone = { type: "condition", slug: "prone" };
    return {
        trip: {
            id: "trip", kind: "check", skill: "athletics", against: "reflex", traits: ["attack"], bonus: cfg.tripBonus ?? 0,
            effects: { criticalSuccess: [prone, { type: "damage", formula: "1d6", damageType: "bludgeoning" }], success: [prone], criticalFailure: [{ ...prone, self: true }] },
        },
        grapple: {
            id: "grapple", kind: "check", skill: "athletics", against: "fortitude", traits: ["attack"],
            effects: {
                criticalSuccess: [{ type: "condition", slug: "grabbed", duration: until() }, { type: "condition", slug: "immobilized", duration: until() }],
                success: [{ type: "condition", slug: "grabbed", duration: until() }],
            },
        },
        shove: {
            id: "shove", kind: "check", skill: "athletics", against: "fortitude", traits: ["attack"],
            effects: { criticalSuccess: [{ type: "push", feet: 10 }], success: [{ type: "push", feet: 5 }], criticalFailure: [{ ...prone, self: true }] },
        },
    };
}

/**
 * A skill check against a target's DC, as one of the monk's own actions or reactions. `attacksMade` fixes its MAP;
 * `count: false` keeps it out of MAP. Lessons of Flux rerolls a failed maneuver once a fight. Returns the degree.
 */
function check(fight, owner, target, m, cfg, { attacksMade = owner.attacksMade, count = true, upgrade = false, feature = null } = {}) {
    const setup = checkSetup(fight, owner, m, target, { attacksMade });
    if (m.bonus) setup.rollExtra.push({ slug: `${m.id}-stance`, value: m.bonus, type: "circumstance", source: null, domains: [] });
    let result = resolveRoll(fight, { ...setup, actor: owner, kind: "check" });
    const st = stateOf(owner);
    if (result.degree < SUCCESS && cfg.feats.has("lessons-of-flux") && !st.flux && ["trip", "grapple", "shove"].includes(m.id)) {
        st.flux = true;
        result = resolveRoll(fight, { ...setup, actor: owner, kind: "check" });
    }
    fileCredits(fight, owner, result);
    if (count && (m.traits ?? []).includes("attack")) owner.attacksMade += 1;
    let degree = result.degree;
    if (upgrade && degree === SUCCESS) degree = CRITICAL_SUCCESS;
    applyEffects(fight, owner, target, m.effects?.[DEGREES[degree]], feature ?? m.id);
    if (m.id === "grapple" && degree >= SUCCESS && cfg.feats.has("crushing-grab") && isUp(target)) {
        dealDamage(fight, { actor: owner, target, byType: new Map([["bludgeoning", Math.max(0, cfg.attr.str)]]), physical: true, feature: "crushing-grab" });
    }
    fight.emit("check", { actor: owner, target, action: m, degree });
    return degree;
}

/** A check's worth to the policy: the odds times its effects. */
function checkScore(fight, owner, target, m, cfg, attacksMade) {
    const p = checkOdds(fight, owner, m, target, { attacksMade });
    let v = p.reduce((s, pd, deg) => s + pd * (m.effects?.[DEGREES[deg]] ?? []).reduce((t, e) => t + effectValue(fight, owner, target, e), 0), 0);
    if (m.id === "grapple" && cfg.feats.has("crushing-grab")) v += (p[2] + p[3]) * Math.max(0, cfg.attr.str);
    return v;
}

function grabbedBy(owner, target) {
    const g = target.conditions.get("grabbed");
    return !!g && g.source === owner.id;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Actions                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

/** The stance's effect on the monk: Mountain's item AC, Crane's circumstance AC, Kaiju's clumsy, Cobra's Fortitude. */
function enterStance(owner, cfg) {
    stateOf(owner).inStance = true;
    const mods = [];
    if (cfg.stanceItemAC) mods.push({ domains: ["ac"], value: cfg.stanceItemAC, type: "item" });
    if (cfg.stance.circumstanceAC) mods.push({ domains: ["ac"], value: cfg.stance.circumstanceAC, type: "circumstance" });
    if (cfg.stance.kaiju) mods.push({ domains: ["ac", "reflex"], value: -1, type: "status" });
    if (cfg.stance.cobra) mods.push({ domains: ["fortitude"], value: cfg.feats.has("cobra-envenom") ? 2 : 1, type: "circumstance" });
    if (mods.length) addEffect(owner, { slug: "stance", feature: cfg.stance.feat, modifiers: mods }, null);
}

function leaveStance(owner) {
    stateOf(owner).inStance = false;
    owner.effects = owner.effects.filter((e) => !["stance", "mountain-stronghold", "dragon-roar", "forceful", "backswing", "ironblood-surge"].includes(e.slug));
}

/** Enter the stance: one action, once an encounter (again after leaving it). */
function stanceAction(cfg) {
    return {
        id: cfg.stance.feat, kind: "custom", cost: 1, traits: ["monk", "stance"],
        candidates: (fight, actor) => (stateOf(actor).inStance ? [] : [{ targets: [] }]),
        // Worth more than a Flurry, so it comes first: the stance shapes every Strike and the AC after it.
        score: (fight, actor) => 10 * Math.max(1, threatPerAction(fight, actor)),
        run: (fight, actor) => enterStance(actor, cfg),
    };
}

/** Inner Upheaval's +1 status to attack for the Strikes it makes. */
const UPHEAVAL = { slug: "inner-upheaval", feature: "qi-spells", modifiers: [{ domains: ["attack"], value: 1, type: "status" }] };

/**
 * Flurry of Blows: two Strikes for one action, flourish. `steps` are what the two attacks are ("strike", or a
 * maneuver with Flurry of Maneuvers); `upheaval` is Inner Upheaval's extra dice when it is cast to Flurry. Stunning
 * Blows follows two Strikes at one creature that hit; Stumbling Feint Feints first; Pinning Fire answers two ranged
 * piercing hits.
 */
function flurryAction(cfg, strikes, { id = "flurry-of-blows", steps = ["strike", "strike"], upheaval = null } = {}) {
    const moves = maneuvers(cfg);
    const range = cfg.stance?.abilityRange ?? Infinity;
    const stun = {
        id: "stunning-blows", kind: "save", dc: "class", save: "fortitude", incapacitation: true, rank: cfg.level / 2,
        effects: { failure: [{ type: "condition", slug: "stunned", value: 1 }], criticalFailure: [{ type: "condition", slug: "stunned", value: 3 }] },
    };
    const boosted = (s) => (upheaval ? { ...s, extra: [...(s.extra ?? []), { formula: upheaval, type: "force" }] } : s);
    const scoredAs = (s) => (upheaval ? { ...boosted(s), attack: s.attack + 1 } : s);
    const feint = cfg.feats.has("stumbling-feint") && cfg.stance?.stumbling;
    const allStrikes = steps.every((x) => x === "strike");
    return {
        id, kind: "custom", cost: 1, attacksCounted: 2, qi: !!upheaval,
        traits: upheaval ? ["concentrate", "focus", "monk", "flourish", "attack"] : ["flourish", "monk", "attack"],
        ...(upheaval ? { resource: { focus: 1 }, feature: "qi-spells" } : {}),
        candidates: (fight, actor) => {
            if (stateOf(actor).flourished) return [];
            return reachable(fight, actor, strikes, cfg).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const am = state.attacksMade;
            const sub = { actionsLeft: state.actionsLeft };
            let total = 0;
            let missAll = 1;
            let afterManeuver = 0;
            for (let i = 0; i < 2; i++) {
                if (steps[i] === "strike") {
                    const s = bestStrike(fight, actor, strikes, cfg, t, am + i);
                    if (!s) return 0;
                    const run = () => {
                        const value = scoreOf(fight, actor, { action: dress(actor, scoredAs(s), t, cfg), targets: [t] }, { ...sub, attacksMade: am + i });
                        const look = strikeOutlook(fight, actor, dress(actor, scoredAs(s), t, cfg), t, { attacksMade: am + i, extraAC: afterManeuver });
                        return [value + (afterManeuver ? look.p[2] + look.p[3] : 0), look.p[2] + look.p[3]];
                    };
                    const on = markApplies(actor, t, s, cfg) || (feint && i <= 1);
                    const [v, hit] = withMark(actor, t, on && !feint ? true : markApplies(actor, t, s, cfg), run);
                    total += v;
                    missAll *= 1 - hit;
                } else {
                    const m = moves[steps[i]];
                    if (distance(actor, t) > 5) return 0;
                    const p = checkOdds(fight, actor, m, t, { attacksMade: am + i });
                    total += checkScore(fight, actor, t, m, cfg, am + i);
                    afterManeuver = -2 * (p[2] + p[3]);
                }
            }
            if (feint) total *= 1.1;
            if (cfg.feats.has("stunning-blows") && allStrikes && distance(actor, t) <= range) {
                const { p } = saveEV(fight, actor, stun, t);
                total += (1 - missAll) * (p[1] * effectValue(fight, actor, t, stun.effects.failure[0]) + p[0] * effectValue(fight, actor, t, stun.effects.criticalFailure[0]));
            }
            return total;
        },
        run: (fight, actor, choice) => {
            const target = choice.targets[0];
            const st = stateOf(actor);
            if (upheaval) addEffect(actor, UPHEAVAL, null);
            // Stumbling Feint: a free Feint just before the first Strike; a success makes the target off-guard to both.
            if (feint && allStrikes && isUp(target)) {
                const m = feintCheck(cfg);
                const degree = check(fight, actor, target, m, cfg, { count: false, feature: "stumbling-feint" });
                if (degree >= SUCCESS) st.feint.set(target, { once: false, turns: degree === CRITICAL_SUCCESS ? 2 : 0, flurry: degree === SUCCESS });
            }
            const hits = [];
            let t = target;
            for (let i = 0; i < 2 && isUp(actor); i++) {
                if (steps[i] !== "strike") {
                    if (!isUp(t) || distance(actor, t) > 5) break;
                    hits.push({ t, degree: check(fight, actor, t, moves[steps[i]], cfg, { feature: id }) });
                    continue;
                }
                if (!isUp(t)) t = reachable(fight, actor, strikes, cfg)[0];
                if (!t) break;
                const s = bestStrike(fight, actor, strikes, cfg, t, actor.attacksMade);
                if (!s) break;
                const result = monkStrike(fight, actor, boosted(s), t, cfg);
                hits.push({ t, degree: result?.degree ?? -1, s });
            }
            // A Feint that lasted only for this Flurry ends with it.
            for (const [f, v] of st.feint) if (v.flurry) st.feint.delete(f);
            if (upheaval) actor.effects = actor.effects.filter((e) => e.slug !== UPHEAVAL.slug);
            const both = hits.length === 2 && hits.every((h) => h.t === target);
            if (cfg.feats.has("stunning-blows") && allStrikes && both && hits.some((h) => h.degree >= SUCCESS) && isUp(target) && distance(actor, target) <= range) {
                saveAction(fight, actor, { action: stun, targets: [target] });
            }
            if (cfg.feats.has("pinning-fire") && both && cfg.stance?.ranged && hits.every((h) => h.degree >= SUCCESS) && !actor.reactionUsed && isUp(target)) {
                actor.reactionUsed = true;
                saveAction(fight, actor, { action: PIN, targets: [target] });
            }
        },
    };
}

/** Pinning Fire: Reflex against the class DC or immobilized (pulling the projectiles out is an action it never takes). */
const PIN = {
    id: "pinning-fire", kind: "save", dc: "class", save: "reflex",
    effects: { failure: [{ type: "condition", slug: "immobilized", duration: { turns: 2, phase: "end", of: "target" } }], criticalFailure: [{ type: "condition", slug: "immobilized", duration: { turns: 2, phase: "end", of: "target" } }] },
};

/** A Feint: Deception against Perception DC. Its off-guard is kept by the caller (it is the monk's alone). */
function feintCheck(cfg) {
    return { id: "feint", kind: "check", skill: "deception", against: "perception", traits: ["mental"], bonus: cfg.stance?.feintBonus ?? (cfg.stance?.stumbling ? 1 : 0) };
}

/** A single-Strike activity: `extra` decorates the Strike, `after` runs on its result. */
function strikeActivity(cfg, strikes, { id, cost = 1, traits = [], valid = () => true, decorate = (s) => s, bonusScore = () => 0, after = () => {}, targetsFrom = null, feature = id, ...rest }) {
    return {
        id, kind: "custom", cost, traits: ["attack", ...traits], feature, ...rest,
        candidates: (fight, actor, state) => {
            if (!valid(fight, actor, state)) return [];
            const pool = targetsFrom ? targetsFrom(fight, actor) : reachable(fight, actor, strikes, cfg, rest.extraReach ? Infinity : Infinity);
            return pool.filter((f) => isUp(f) && strikes.some((s) => allowedNow(actor, s, cfg) && distance(actor, f) <= reachOfStrike(s) + (rest.extraReach ?? 0))).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const s = bestStrike(fight, actor, strikes, cfg, t, state.attacksMade, Infinity) ?? strikes.find((x) => allowedNow(actor, x, cfg));
            if (!s) return 0;
            const a = decorate(s, actor, t);
            const v = strikeScore(fight, actor, a, t, cfg, state);
            const hit = hitChance(fight, actor, a, t, cfg, state.attacksMade);
            return v + hit * bonusScore(fight, actor, t, a);
        },
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            const s = bestStrike(fight, actor, strikes, cfg, t, actor.attacksMade, Infinity) ?? strikes.find((x) => allowedNow(actor, x, cfg));
            if (!s || !isUp(t)) return;
            const a = decorate(s, actor, t);
            const before = t.hp + t.temp;
            const r = monkStrike(fight, actor, a, t, cfg);
            after(fight, actor, t, r?.degree ?? -1, before - (t.hp + t.temp), a);
        },
    };
}

/** A save effect from the monk, with a recharge in rounds. */
function areaAction(cfg, { id, cost, save, damage, type, size, effects, recharge = null, basic = true, traits = [], needsStance = true, feature = id }) {
    const act = { id, kind: "save", dc: "class", save, basic, damage: damage ? [{ formula: damage, type }] : [], type, area: { type: "emanation", size }, effects, traits, feature };
    return {
        id, kind: "custom", cost, traits: ["monk", ...traits], needsStance, feature,
        candidates: (fight, actor) => {
            if (recharge && fight.round < (stateOf(actor).recharge[id] ?? 0)) return [];
            const caught = areaTargets(fight, actor, act, null);
            return caught.length ? [{ targets: caught }] : [];
        },
        score: (fight, actor, cand) => cand.targets.reduce((sum, t) => {
            const { ev, p } = saveEV(fight, actor, act, t);
            return sum + ev + p.reduce((x, pd, deg) => x + pd * (effects?.[DEGREES[deg]] ?? []).reduce((y, e) => y + effectValue(fight, actor, t, e), 0), 0);
        }, 0),
        run: (fight, actor, choice) => {
            saveAction(fight, actor, { action: act, targets: choice.targets.filter(isUp) });
            if (recharge) stateOf(actor).recharge[id] = fight.round + 1 + rollFormula("1d4", fight.rng);
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function isAttack(action) {
    return action.kind === "strike" || (action.traits ?? []).includes("attack");
}

function monkPlugin(cfg, strikes) {
    const brawlingSave = {
        id: "brawling-critical", kind: "save", dc: "class", save: "fortitude", feature: "expert-strikes",
        effects: {
            failure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "end" } }],
            criticalFailure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "end" } }],
        },
    };
    const medusaSave = { id: "medusas-wrath", kind: "save", dc: "spell", save: "fortitude", incapacitation: true, rank: 8, feature: "master-qi-spells" };
    const feats = cfg.feats;
    const level = cfg.level;
    const ironResist = () => at({ 8: 2, 12: 3, 16: 4, 20: 5 }, level);
    const melee = strikes.filter((s) => !isRanged(s));
    const bestMelee = (fight, owner, target) => melee.find((s) => allowedNow(owner, s, cfg) && withinReach(owner, target, s.reach ?? 5));

    /** The reaction against an attack on the monk, if any: its AC bonus, decided as the attack starts. */
    const attackReaction = (fight, owner, attacker, action) => {
        const st = stateOf(owner);
        if (owner.reactionUsed || !isUp(owner)) return null;
        const melee = !isRanged(action);
        if (feats.has("impossible-technique")) return null; // kept for the roll itself
        if (feats.has("crane-flutter") && st.inStance && cfg.stanceKey === "crane" && attacker.attacksMade === 0) return { slug: "crane-flutter", value: 3, counter: true };
        if (feats.has("scattering-in-spring") && st.inStance && cfg.stanceKey === "twisting-petal" && melee && withinReach(owner, attacker, reachOf(owner)) && attacker.attacksMade === 0) {
            return { slug: "scattering-in-spring", value: 2, feint: true };
        }
        if (feats.has("prevailing-position") && st.inStance && attacker.attacksMade === 0 && owner.hp < 0.5 * owner.maxHp && cfg.stanceAC <= 1) {
            return { slug: "prevailing-position", value: 4, leave: true };
        }
        return null;
    };

    return {
        id: "monk",
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.monk = fresh();
                if (feats.has("meditative-focus")) owner.focus = owner.focusMax;
                // Reflexive Stance: a stance as initiative is rolled, for no action.
                if (feats.has("reflexive-stance") && cfg.stance) enterStance(owner, cfg);
            },
            downed: ({ owner, target }) => {
                if (target === owner) leaveStance(owner);
            },
            turnStart: ({ fight, owner, actor }) => {
                const st = stateOf(owner);
                if (actor === owner) {
                    st.flourished = false;
                    st.last = null;
                    st.surge = false;
                    owner.effects = owner.effects.filter((e) => e.slug !== "forceful");
                    if (feats.has("master-of-many-styles") && cfg.stance) {
                        enterStance(owner, cfg);
                        // Immortal Techniques: the turn's first stance action gives 20 temporary Hit Points.
                        if (feats.has("immortal-techniques")) owner.temp = Math.max(owner.temp, 20);
                    }
                    // Enduring Quickness: a quickened action, spent on a Stride when nothing is in reach.
                    if (feats.has("enduring-quickness")) {
                        const foes = foesOf(fight, owner);
                        const r = Math.max(...strikes.filter((s) => allowedNow(owner, s, cfg)).map(reachOfStrike), 5);
                        if (foes.length && !foes.some((f) => distance(owner, f) <= r)) {
                            const near = foes.reduce((a, b) => (distance(owner, a) <= distance(owner, b) ? a : b));
                            stride(fight, owner, near, cfg.stance?.ranged ? Math.max(5, r - 5) : r);
                        }
                    }
                    return;
                }
                // Qi Form's corona: 2d6 to a foe that starts its turn within 5 feet.
                if (st.qiForm && actor.side !== owner.side && isUp(actor) && isUp(owner) && distance(owner, actor) <= 5) {
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["force", rollFormula("2d6", fight.rng)]]), feature: "grandmaster-qi-spells" });
                }
            },
            turnEnd: ({ fight, owner, actor }) => {
                const st = stateOf(owner);
                // swift-river.json (18th, free): as the turn ends, a slowed or immobilized condition on the monk ends.
                if (actor === owner && cfg.feats.has("swift-river") && isUp(owner)) {
                    const held = ["slowed", "immobilized"].map((s) => owner.conditions.get(s)).find(Boolean);
                    if (held) {
                        fight.creditRemoval?.(owner, owner, held, "swift-river");
                        owner.conditions.delete(held.slug);
                    }
                }
                if (actor === owner) {
                    st.damagedBy = new Set();
                    for (const [t, n] of st.stumble) if (n <= 1) st.stumble.delete(t); else st.stumble.set(t, n - 1);
                    for (const [t, v] of st.feint) {
                        if (v.once) continue;
                        if (--v.turns <= 0) st.feint.delete(t);
                    }
                    for (const c of fight.combatants) liftMark(owner, c);
                    return;
                }
                // Medusa's Wrath: an ongoing Fortitude save at the end of each of the target's turns.
                if (st.medusa.has(actor) && isUp(actor)) {
                    const [r] = saveAction(fight, owner, { action: medusaSave, targets: [actor] });
                    const held = actor.conditions.get("slowed");
                    const v = (held?.value ?? 0) + (r ? [2, 1, -1, -1][r.degree] : 0);
                    if (v <= 0) {
                        removeCondition(actor, "slowed");
                        st.medusa.delete(actor);
                    } else {
                        actor.conditions.set("slowed", { slug: "slowed", value: v, source: owner.id, expiry: null, feature: "master-qi-spells" });
                        if (v >= 3) {
                            // Unable to act: petrified for good.
                            st.medusa.delete(actor);
                            dealDamage(fight, { actor: owner, target: actor, byType: new Map([["untyped", actor.hp + actor.temp]]), feature: "master-qi-spells" });
                        }
                    }
                }
                // Disrupt Qi: enfeebled until the persistent void damage ends.
                const e = actor.conditions.get("enfeebled");
                if (e?.feature === "disrupt-qi" && e.source === owner.id && !actor.persistent.some((p) => p.source === owner.id && p.type === "void")) removeCondition(actor, "enfeebled");
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const st = stateOf(owner);
                if (actor === owner) {
                    if ((action.traits ?? []).includes("flourish")) st.flourished = true;
                    if (action.lightning) st.lightning = true;
                    if (action.kind === "strike") {
                        const t = choice.targets?.[0];
                        choice.action = dress(owner, action, t, cfg);
                        if (t && markApplies(owner, t, action, cfg)) layMark(owner, t);
                    }
                    // Guarded Movement: +4 circumstance AC against the reactions a move triggers.
                    if (feats.has("guarded-movement") && (action.traits ?? []).includes("move")) {
                        addEffect(owner, { slug: "guarded-movement", feature: "guarded-movement", modifiers: [{ domains: ["ac"], value: 4, type: "circumstance" }] }, owner.id);
                    }
                    return;
                }
                if (actor.side === owner.side || !isUp(owner)) return;
                const targets = choice.targets ?? [];
                // An attack on the monk: an AC reaction, or Impossible Technique held for the roll.
                if (isAttack(action) && targets.includes(owner)) {
                    st.pendingAttack = { attacker: actor, action, done: false };
                    const r = attackReaction(fight, owner, actor, action);
                    if (r) {
                        owner.reactionUsed = true;
                        st.reactAC = { ...r, attacker: actor };
                        addEffect(owner, { slug: "monk-reaction", feature: r.slug, modifiers: [{ domains: ["ac"], value: r.value, type: "circumstance" }] }, owner.id);
                        if (r.leave) leaveStance(owner);
                    }
                }
                // A damaging Reflex save: Dodging Roll, or Prevailing Position's +4.
                if (action.kind === "save" && targets.includes(owner)) {
                    st.pendingSave = { actor, action, done: false };
                    if (action.save === "reflex" && action.damage && !owner.reactionUsed && !feats.has("impossible-technique")) {
                        if (feats.has("dodging-roll")) {
                            owner.reactionUsed = true;
                            st.dodge = true;
                        } else if (feats.has("prevailing-position") && st.inStance && owner.hp < 0.5 * owner.maxHp && cfg.stanceAC <= 1) {
                            owner.reactionUsed = true;
                            addEffect(owner, { slug: "monk-reaction", feature: "prevailing-position", modifiers: [{ domains: ["reflex"], value: 4, type: "circumstance" }] }, owner.id);
                            leaveStance(owner);
                        }
                    }
                }
                // A foe in reach starting a move: Tangled Forest holds it; Stand Still strikes it.
                if ((action.traits ?? []).includes("move") && action.kind !== "step" && isUp(actor)) {
                    const reach = reachOf(owner);
                    if (!reach || !withinReach(owner, actor, reach)) return;
                    const pos = { ...actor.position };
                    if (cfg.stance?.hold && st.inStance && choice.point != null && distance(owner, choice.point) > distance(owner, actor)) {
                        const setup = saveSetup(fight, owner, { dc: "class", save: "reflex" }, actor);
                        const r = resolveRoll(fight, { ...setup, actor: owner, kind: "save" });
                        fileCredits(fight, owner, r);
                        if (r.degree < SUCCESS) {
                            st.revert = { actor, pos };
                            fight.creditDenial(owner.id, 1, threatPerAction(fight, actor), "tangled-forest-stance");
                            return;
                        }
                    }
                    if (feats.has("stand-still") && !owner.reactionUsed) {
                        const s = bestMelee(fight, owner, actor);
                        if (!s) return;
                        owner.reactionUsed = true;
                        const r = monkStrike(fight, owner, { ...s, feature: "stand-still" }, actor, cfg, { attacksMade: 0, reaction: true });
                        if (r?.degree === CRITICAL_SUCCESS) {
                            st.revert = { actor, pos };
                            fight.creditDenial(owner.id, 1, threatPerAction(fight, actor), "stand-still");
                        }
                    }
                }
            },
            actionEnd: ({ owner, actor, action, choice }) => {
                const st = stateOf(owner);
                if (actor === owner) {
                    const t = choice.targets?.[0];
                    if (action.kind === "strike" && t) {
                        liftMark(owner, t);
                        spendMark(owner, t, action);
                    }
                    st.last = (action.traits ?? []).includes("move") || action.kind === "stride" ? "move" : action.id;
                    owner.effects = owner.effects.filter((e) => e.slug !== "guarded-movement");
                    if (action.id === "ironblood-surge") st.surge = true;
                    // Align Qi: casting a monk spell heals level + Wisdom, once a fight.
                    if (feats.has("align-qi") && action.resource?.focus && !st.aligned && owner.hp < owner.maxHp && !owner.reactionUsed) {
                        st.aligned = true;
                        owner.reactionUsed = true;
                        heal(fight_of(owner), owner, owner, level + cfg.attr.wis, "align-qi");
                    }
                    return;
                }
                if (st.revert?.actor === actor) {
                    actor.position = st.revert.pos;
                    st.revert = null;
                }
                if (st.reactAC?.attacker === actor) {
                    owner.effects = owner.effects.filter((e) => !(e.slug === "monk-reaction" && e.source === owner.id));
                    st.reactAC = null;
                }
                if (st.pendingSave?.actor === actor) {
                    owner.effects = owner.effects.filter((e) => !(e.slug === "monk-reaction" && e.source === owner.id));
                    st.pendingSave = null;
                }
                st.pendingAttack = null;
                st.dodge = false;
            },
            // Perfected Form, and Impossible Technique's reroll.
            rollRolled: ({ fight, owner, actor, roller, rolled, kind }) => {
                const st = stateOf(owner);
                if (level >= cfg.perfectedForm && actor === owner && roller === owner && kind === "strike" && owner.attacksMade === 0 && rolled.die < 10) rolled.die = 10;
                if (!feats.has("impossible-technique") || owner.reactionUsed || !isUp(owner)) return;
                const pa = st.pendingAttack;
                if (kind === "strike" && pa && !pa.done && roller === pa.attacker && pa.action.kind === "strike") {
                    pa.done = true;
                    const look = strikeOutlook(fight, pa.attacker, pa.action, owner, { attacksMade: pa.attacker.attacksMade });
                    if (judge(rolled.die, look.modifier, look.dc) >= SUCCESS) {
                        owner.reactionUsed = true;
                        rolled.die = Math.min(rolled.die, fight.rng.die(20));
                    }
                }
                const ps = st.pendingSave;
                if (kind === "save" && ps && !ps.done && roller === owner) {
                    ps.done = true;
                    const setup = saveSetup(fight, ps.actor, ps.action, owner);
                    const mod = setup.rollBase + stack(touching(modifiersOn(owner), setup.rollDomains)).total;
                    const dc = setup.dcBase + stack(touching(modifiersOn(ps.actor), setup.dcDomains)).total;
                    if (judge(rolled.die, mod, dc, setup.adjustments) < SUCCESS) {
                        owner.reactionUsed = true;
                        rolled.die = Math.max(rolled.die, fight.rng.die(20));
                    }
                }
            },
            beforeDamage: ({ owner, actor, target, hit }) => {
                const st = stateOf(owner);
                if (target !== owner) return;
                if (st.dodge && actor?.side !== owner.side) {
                    hit.amount -= level;
                    st.dodge = false;
                }
                // Ironblood Stance: resistance to all damage (Ironblood Surge: the Strength modifier, if higher).
                if (cfg.stance?.ironblood && st.inStance && level >= 8) hit.amount -= st.surge ? Math.max(ironResist(), cfg.attr.str) : ironResist();
            },
            damage: ({ owner, actor, target }) => {
                if (target === owner && actor && actor.side !== owner.side) stateOf(owner).damagedBy.add(actor);
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                const st = stateOf(owner);
                if (actor !== owner) {
                    if (target !== owner || actor.side === owner.side) return;
                    // Stumbling Stance: a foe that hits you is off-guard to your next stumbling swing.
                    if (cfg.stance?.stumbling && st.inStance && degree >= SUCCESS && !isRanged(action)) st.stumble.set(actor, 2);
                    const r = st.reactAC;
                    if (r?.attacker === actor && !r.spent) {
                        r.spent = true;
                        // Crane Flutter: a miss lets the monk strike back at −2.
                        if (r.counter && degree < SUCCESS && isUp(actor) && isUp(owner)) {
                            const s = bestMelee(fight, owner, actor);
                            if (s) monkStrike(fight, owner, { ...s, attack: s.attack - 2, feature: "crane-flutter" }, actor, cfg, { attacksMade: 0, reaction: true });
                        }
                        // Scattering in Spring: a miss lets the monk Feint, a success counting as a critical success.
                        if (r.feint && degree < SUCCESS && isUp(actor) && isUp(owner)) {
                            const d = check(fight, owner, actor, feintCheck(cfg), cfg, { count: false, upgrade: true, feature: "scattering-in-spring" });
                            if (d >= SUCCESS) st.feint.set(actor, { once: false, turns: 2 });
                        }
                    }
                    // Rippling Spin: hit in melee, Step and Trip the attacker.
                    if (feats.has("rippling-spin") && cfg.stanceKey === "reflective-ripple" && st.inStance && degree >= SUCCESS && !isRanged(action)
                        && !owner.reactionUsed && isUp(owner) && isUp(actor) && distance(owner, actor) <= 5) {
                        owner.reactionUsed = true;
                        check(fight, owner, actor, maneuvers(cfg).trip, cfg, { attacksMade: 0, count: false, feature: "rippling-spin" });
                    }
                    return;
                }
                const traits = action.traits ?? [];
                // Forceful: +1 circumstance damage per weapon die on the second attack of the turn, +2 on later ones.
                if (traits.includes("forceful")) {
                    const per = Math.min(2, owner.attacksMade);
                    if (per > 0) addEffect(owner, { slug: "forceful", modifiers: [{ domains: ["strike-damage"], value: per * cfg.dice, type: "circumstance" }] }, null);
                }
                // Backswing: after a miss with it, +1 circumstance to attack for the rest of the turn.
                if (traits.includes("backswing") && degree < SUCCESS) {
                    addEffect(owner, { slug: "backswing", modifiers: [{ domains: ["attack"], value: 1, type: "circumstance" }], expiry: { of: owner.id, phase: "end", turns: 1 } }, null);
                }
                // Dragon Roar's +4 goes on the first hit against a frightened creature.
                if (degree >= SUCCESS && target?.conditions.has("frightened")) owner.effects = owner.effects.filter((e) => e.slug !== "dragon-roar");
                if (degree === CRITICAL_SUCCESS && target) {
                    // Expert Strikes: the brawling group's critical specialization.
                    if (level >= cfg.expertStrikes && action.group === "brawling" && isUp(target)) saveAction(fight, owner, { action: brawlingSave, targets: [target] });
                    // Kaiju Stance: a critical hit splashes 1 per weapon die on everything within 10 feet of the target.
                    if (cfg.stance?.kaiju && action.needsStance) {
                        for (const f of foesOf(fight, owner).filter((x) => distance(x, target) <= 10)) {
                            dealDamage(fight, { actor: owner, target: f, byType: new Map([["bludgeoning", cfg.dice]]), feature: "kaiju-stance" });
                        }
                        // Wake of Devastation: the ground has buckled; the target is pummelled into it (immobilized).
                        if (feats.has("wake-of-devastation") && isUp(target)) addCondition(target, { slug: "immobilized", source: owner.id, expiry: { of: target.id, phase: "end", turns: 2 }, feature: "wake-of-devastation" });
                    }
                }
            },
        },
    };
}

/** The fight a combatant is in, for a plugin handler that was not handed one (Align Qi's heal). */
let CURRENT = null;
function fight_of() {
    return CURRENT;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The build                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

const SAVES = ["fortitude", "reflex", "will"];

/**
 * Path to Perfection's three choices, in feature order. A choice the rules forbid (a second path on the first's save,
 * a third on a save neither chose) or that is not a save — Swaps offer class feats at these Slots too — falls back to
 * the default for that Slot, so a Swap there measures nothing rather than failing.
 */
function pathsFrom(picks) {
    const save = (v) => (SAVES.includes(v) ? v : undefined);
    const first = save(picks[7]) ?? "will";
    const fallback2 = first === "fortitude" ? "will" : "fortitude";
    const second = save(picks[11]) && picks[11] !== first ? picks[11] : fallback2;
    const third = save(picks[15]) && (picks[15] === first || picks[15] === second) ? picks[15] : first;
    return { "Path to Perfection": first, "Second Path to Perfection": second, "Third Path to Perfection": third };
}

/** The Build's feats: its Subclass's Default line, each Slot replaced by a pick, up to the level. */
function featsOf(subclass, level, picks) {
    const line = defaultLine(subclass);
    const out = [];
    for (const slot of FEAT_LEVELS) {
        if (slot > level) continue;
        const pick = picks[slot] ?? line[slot];
        if (pick && pick !== "none") out.push(pick);
    }
    return out;
}

/** One weapon die step up (Diamond Fists). */
const STEP = { d4: "d6", d6: "d8", d8: "d10", d10: "d12", d12: "d12" };

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "monk" } = {}) {
    const own = STANCES[subclass];
    if (!own) throw new Error(`Unknown monk stance "${subclass}"; try ${meta.subclasses.join(", ")}`);
    const featList = featsOf(subclass, level, picks);
    const feats = new Set(featList);
    // The stance fought in: the latest stance feat the Build has taken.
    const stanceKey = [...featList].reverse().map((f) => STANCE_BY_FEAT[f]).find(Boolean) ?? null;
    const stance = stanceKey ? STANCES[stanceKey] : null;
    const attributes = own.attributes;

    // Path to Perfection: master in a save at 7th, a second at 11th, one of them legendary at 15th.
    const paths = pathsFrom(picks);
    const saveRanks = Object.fromEntries(SAVES.map((s) => [s, { 1: 2 }]));
    const rankOf = { "Path to Perfection": [7, 3], "Second Path to Perfection": [11, 3], "Third Path to Perfection": [15, 4] };
    for (const [feature, save] of Object.entries(paths)) {
        const [from, r] = rankOf[feature];
        saveRanks[save][from] = r;
    }
    const saveAdjustments = {};
    for (const a of classData(SLUG).saveAdjustments) {
        if (a.level > level) continue;
        const save = paths[a.feature];
        if (save) saveAdjustments[save] = { ...(saveAdjustments[save] ?? {}), ...a.adjustment };
    }

    const QI_FEATS = ["qi-spells", "harmonize-self", "advanced-qi-spells", "shadows-web", "master-qi-spells", "grandmaster-qi-spells"];
    const qiCount = QI_FEATS.filter((f) => feats.has(f)).length;
    const key = attributes.str === "key" ? "str" : "dex";
    const c = chassisFor(SLUG, {
        level, key, attributes,
        armor: { category: "unarmored", item: 0, dexCap: 99 },
        weapon: { category: "unarmed" },
        spellAttribute: "wis",
        overrides: { ...saveRanks, ...(qiCount ? { spell: { 1: 1, 9: 2, 17: 3 } } : {}) },
    });
    const dice = runes.strikingDice(level);
    const athleticsRank = key === "str" ? primarySkill(level) : secondarySkill(level);
    const skills = {
        athletics: skillModifier(c.attr.str, athleticsRank, level),
        acrobatics: skillModifier(c.attr.dex, key === "dex" ? primarySkill(level) : secondarySkill(level), level),
        deception: skillModifier(c.attr.cha, own.deception ? primarySkill(level) : 0, level),
        intimidation: skillModifier(c.attr.cha, secondarySkill(level), level),
    };

    const cfg = {
        level, feats, stanceKey, stance, exclusive: !!stance?.exclusive, breath: !!stance?.breath, charge: !!stance?.charge,
        dice, attr: c.attr, expertStrikes: featureLevel(SLUG, /^Expert Strikes/) ?? 5, perfectedForm: featureLevel(SLUG, /^Perfected Form/) ?? 19,
        tripBonus: stance?.tripBonus ?? 0, stanceItemAC: 0, stanceAC: 0,
    };
    // Mountain Stance: +4 item AC with a Dexterity cap of +0 (+1 with Mountain Stronghold, +2 with Mountain Quake).
    if (stance?.mountain) {
        const cap = feats.has("mountain-quake") ? 2 : feats.has("mountain-stronghold") ? 1 : 0;
        cfg.stanceItemAC = 4 + Math.min(c.attr.dex, cap) - c.attr.dex;
    }
    cfg.stanceAC = cfg.stanceItemAC + (stance?.circumstanceAC ?? 0) - (stance?.kaiju ? 1 : 0);

    const attackAttr = (traits) => ((traits.includes("finesse") || traits.includes("thrown") || !traits.includes("unarmed")) && c.attr.dex > c.attr.str ? "dex" : "str");
    const diamond = (w) => {
        if (!feats.has("diamond-fists") || !w.traits.includes("unarmed")) return w;
        const had = w.traits.some((t) => t === "forceful" || t.startsWith("deadly"));
        const traits = [...w.traits.filter((t) => !t.startsWith("deadly")), ...(w.traits.includes("forceful") ? [] : ["forceful"]), w.traits.find((t) => t.startsWith("deadly")) ?? "deadly-d10"];
        return { ...w, die: had ? STEP[w.die] : w.die, traits };
    };
    const make = (w, extra = {}) => {
        const weapon = diamond(w);
        const ranged = !!weapon.range;
        const base = weaponStrike(c, { ...weapon, attribute: ranged && !weapon.traits.includes("thrown") ? "dex" : attackAttr(weapon.traits), damageAttribute: weapon.damageAttribute ?? (ranged ? null : "str") });
        // mystic-strikes.json, metal-strikes.json (9th), adamantine-strikes.json (17th): the unarmed attacks are magical, then cold iron and silver, then adamantine.
        const tags = weapon.traits.includes("unarmed") ? ["magical", ...(level >= 9 ? ["cold-iron", "silver"] : []), ...(level >= 17 ? ["adamantine"] : [])] : [];
        return { ...base, die: weapon.die, group: weapon.group ?? "brawling", ...(ranged ? { traits: [...base.traits, "ranged"] } : {}), ...(tags.length ? { damageTags: tags } : {}), ...extra };
    };

    // Powerful Fist: 1d6. Outside an exclusive stance only.
    const fist = make({ id: "fist", name: "Fist", die: "d6", type: "bludgeoning", traits: ["agile", "finesse", "nonlethal", "unarmed"] }, { outsideExclusiveStance: true });
    const strikes = [];
    const actions = [];
    let stanceStrike = null;
    if (stance) {
        const s = stance.strike;
        const backstab = s.traits.includes("backstabber") ? [{ formula: String(at({ 1: 1, 16: 2 }, level)), type: s.type, precision: true, when: "off-guard" }] : [];
        const onHit = [];
        const onCrit = [];
        if (stance.bleed) onCrit.push({ type: "persistent", formula: "1d4", damageType: "bleed" });
        if (stance.cobra) onHit.push({ type: "persistent", formula: String(dice >= 3 ? 2 : 1), damageType: "poison" });
        stanceStrike = make(s, {
            needsStance: true, ...(s.reach ? { reach: s.reach } : {}),
            ...(backstab.length ? { extra: backstab } : {}),
            ...(onHit.length ? { onHit } : {}), ...(onCrit.length ? { onCrit } : {}),
        });
        strikes.push(stanceStrike);
        actions.push(stanceAction(cfg));
    }
    // The stance's Strike first, so it wins a tie; the fist where the stance allows it.
    if (!stance?.ranged || !stance.exclusive) strikes.push(fist);
    actions.push(...strikes, flurryAction(cfg, strikes));
    const moves = maneuvers(cfg);
    const coverage = { modelled: ["Flurry of Blows", "Powerful Fist"], unmodelled: [] };
    const played = (name) => coverage.modelled.push(name);
    if (stance) played(stance.name);
    if (stanceKey === "tiger") coverage.unmodelled.push({ item: "Tiger Stance", what: "its 10-foot Step" });

    // Trip: Reflective Ripple's, Wolf Stance's while flanking, and the maneuver feats'.
    const maneuverFeats = ["flurry-of-maneuvers", "mixed-maneuver", "wake-to-strife", "wave-spiral"].some((f) => feats.has(f));
    const tripWhen = stance?.trip === "always" || maneuverFeats ? "always" : stance?.trip === "flanking" ? "flanking" : null;
    if (tripWhen) {
        actions.push({
            ...moves.trip, cost: 1,
            candidates: (fight, actor, state) => foesOf(fight, actor)
                .filter((f) => distance(actor, f) <= 5 && !has(f, "prone") && (tripWhen === "always" || flankers(fight, actor, f).length))
                .map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => checkScore(fight, actor, cand.targets[0], moves.trip, cfg, state.attacksMade),
            run: (fight, actor, choice) => check(fight, actor, choice.targets[0], moves.trip, cfg),
            kind: "custom",
        });
    }
    // Grapple: for the grappling feats.
    const grappleFeats = ["crushing-grab", "whirling-throw", "sleeper-hold", "wave-dashes-rocks", "godbreaker", "flurry-of-maneuvers", "mixed-maneuver"];
    if (grappleFeats.some((f) => feats.has(f))) {
        actions.push({
            ...moves.grapple, kind: "custom", cost: 1,
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 5 && !grabbedBy(actor, f)).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => checkScore(fight, actor, cand.targets[0], moves.grapple, cfg, state.attacksMade) + (feats.has("whirling-throw") || feats.has("sleeper-hold") ? 2 : 0),
            run: (fight, actor, choice) => check(fight, actor, choice.targets[0], moves.grapple, cfg),
        });
    }

    // Stunning Blows and Flurry of Maneuvers ride the Flurry.
    if (feats.has("stunning-blows")) played("Stunning Blows");
    if (feats.has("flurry-of-maneuvers")) {
        actions.push(flurryAction(cfg, strikes, { id: "flurry-of-maneuvers-trip", steps: ["trip", "strike"] }));
        actions.push(flurryAction(cfg, strikes, { id: "flurry-of-maneuvers-grapple", steps: ["grapple", "strike"] }));
        played("Flurry of Maneuvers");
    }
    if (feats.has("crushing-grab")) played("Crushing Grab");

    // Qi spells. Focus pool: one point per qi-spell feat, three at most.
    const rank = Math.ceil(level / 2);
    const qi = [];
    if (feats.has("qi-spells")) {
        // Inner Upheaval: a Strike or a Flurry with +1 status to attack and 1d6 extra, +1d6 per 4 ranks above 1st.
        const up = `${1 + Math.floor((rank - 1) / 4)}d6`;
        qi.push(flurryAction(cfg, strikes, { id: "inner-upheaval", upheaval: up }));
        // elemental-fist.json (2nd): the extra damage may be electricity, fire, cold, bludgeoning or slashing instead of force, whichever the foe
        // takes most from (a weakness, no resistance).
        const elements = ["force", ...(feats.has("elemental-fist") ? ["electricity", "fire", "cold"] : [])];
        const elementFor = (t) => elements.reduce((best, e) => ((t?.spec?.iwr?.weaknesses?.[e] ?? 0) - (t?.spec?.iwr?.resistances?.[e] ?? 0) > (t?.spec?.iwr?.weaknesses?.[best] ?? 0) - (t?.spec?.iwr?.resistances?.[best] ?? 0) ? e : best), "force");
        const upheavalStrike = (extra) => ({
            id: "inner-upheaval-strike", traits: ["concentrate", "focus", "monk"], resource: { focus: 1 }, qi: true, feature: "qi-spells",
            decorate: (s, actor, t) => ({ ...s, attack: s.attack + 1, extra: [...(s.extra ?? []), { formula: up, type: elementFor(t) }], ...(extra ?? {}) }),
        });
        qi.push(strikeActivity(cfg, strikes, upheavalStrike()));
        // overwhelming-breath.json (12th): a spellshape action first; the spell and its Strikes ignore the target's resistance to physical damage up to the monk's level.
        if (feats.has("overwhelming-breath")) {
            qi.push(strikeActivity(cfg, strikes, { ...upheavalStrike({ ignoresResistance: [{ amount: level, types: "physical" }] }), id: "inner-upheaval-strike-breath", cost: 2, feature: "overwhelming-breath" }));
        }
        played("Qi Spells");
    }
    // shattering-strike.json (16th, 2 actions): an unarmed Strike that bypasses every resistance (the Hardness half does not matter against creatures).
    if (feats.has("shattering-strike-monk")) {
        actions.push(strikeActivity(cfg, strikes, { id: "shattering-strike-monk", cost: 2, decorate: (s) => ({ ...s, ignoresResistance: [{ amount: Infinity, types: "all" }] }), bonusScore: () => 0 }));
        played("Shattering Strike");
    }
    // tributary-circulation.json (4th): +2 circumstance to Will saves (and against poison) until the start of the next turn.
    if (feats.has("tributary-circulation")) {
        actions.push({ id: "tributary-circulation", kind: "buff", self: true, cost: 1, traits: ["concentrate", "monk"], feature: "tributary-circulation",
            effect: { slug: "tributary-circulation", modifiers: [{ domains: ["will"], value: 2, type: "circumstance" }], duration: { turns: 1, phase: "start" } } });
        played("Tributary Circulation");
    }
    if (feats.has("harmonize-self")) {
        // Harmonize Self: heal yourself 8 per rank above 1st (the snapshot's heightening).
        const amount = averageOf(spell("harmonize-self", { rank }).formula);
        qi.push({
            id: "harmonize-self", kind: "custom", cost: 1, traits: ["concentrate", "focus", "healing", "monk"], resource: { focus: 1 }, qi: true,
            candidates: (fight, actor) => (actor.hp < 0.6 * actor.maxHp ? [{ targets: [actor] }] : []),
            score: (fight, actor) => Math.min(amount, actor.maxHp - actor.hp) * (actor.hp < 0.35 * actor.maxHp ? 1.5 : 0.6),
            run: (fight, actor) => heal(fight, actor, actor, amount, "harmonize-self"),
        });
        played("Harmonize Self");
    }
    if (feats.has("advanced-qi-spells")) {
        // Qi Blast (3rd rank): 1, 2 or 3 actions; 15/30/60-foot cone; 2d6/3d6/4d6 force +1d6/+2d6/+2d6 a rank;
        // basic Fortitude, a failure pushes 5 feet, a critical failure 10.
        const steps = Math.max(0, rank - 3);
        const push = { failure: [{ type: "push", feet: 5 }], criticalFailure: [{ type: "push", feet: 10 }] };
        for (const [cost, size, base, per] of [[1, 15, 2, 1], [2, 30, 3, 2], [3, 60, 4, 2]]) {
            qi.push({
                id: `qi-blast-${cost}`, name: "Qi Blast", kind: "save", cost, dc: c.spellDC, save: "fortitude", basic: true, qi: true,
                damage: [{ formula: `${base + per * steps}d6`, type: "force" }], type: "force", area: { type: "cone", size },
                traits: ["concentrate", "focus", "force", "manipulate", "monk"], resource: { focus: 1 }, effects: push, feature: "advanced-qi-spells",
            });
        }
        played("Advanced Qi Spells");
    }
    if (feats.has("shadows-web") && level >= 14) {
        // Shadow's Web (7th rank): 2 actions, 30-foot emanation, 14d4 void +2d4 a rank, Fortitude on the basic ladder;
        // enfeebled 1 (success), 2 (failure), and stunned 1 and immobilized (critical failure).
        const web = spell("shadows-web", { rank, dc: c.spellDC });
        const enf = (v) => ({ type: "condition", slug: "enfeebled", value: v, duration: { turns: 1, phase: "end", of: "target" } });
        qi.push({
            ...web, basic: true, qi: true, resource: { focus: 1 }, feature: "shadows-web",
            effects: {
                success: [enf(1)], failure: [enf(2)],
                criticalFailure: [enf(2), { type: "condition", slug: "stunned", value: 1 }, { type: "condition", slug: "immobilized", duration: { turns: 1, phase: "end", of: "target" } }],
            },
        });
        played("Shadow's Web");
    }
    if (feats.has("master-qi-spells") && level >= 16) {
        // Medusa's Wrath (8th rank): 2 actions, a Strike; a hit slows 1 (a critical hit 2), with an ongoing
        // incapacitation Fortitude save each turn that slows further or recovers; slowed 3 is petrified.
        qi.push(strikeActivity(cfg, strikes, {
            id: "medusas-wrath", cost: 2, traits: ["concentrate", "focus", "manipulate", "monk"], resource: { focus: 1 }, qi: true, feature: "master-qi-spells",
            bonusScore: (fight, actor, t) => (stateOf(actor).medusa.has(t) ? 0 : effectValue(fight, actor, t, { type: "condition", slug: "slowed", value: 1, duration: { turns: 3 } })),
            after: (fight, actor, t, degree) => {
                if (degree < SUCCESS || !isUp(t)) return;
                addCondition(t, { slug: "slowed", value: degree === CRITICAL_SUCCESS ? 2 : 1, source: actor.id, feature: "master-qi-spells" });
                stateOf(actor).medusa.add(t);
            },
        }));
        played("Master Qi Spells");
    }
    if (feats.has("grandmaster-qi-spells") && level >= 18) {
        // Qi Form (9th rank): a minute of 1d6 force on every Strike and a 2d6 corona at 5 feet.
        qi.push({
            id: "qi-form", kind: "custom", cost: 1, traits: ["concentrate", "focus", "monk", "polymorph"], resource: { focus: 1 }, qi: true, feature: "grandmaster-qi-spells",
            candidates: (fight, actor) => (stateOf(actor).qiForm ? [] : [{ targets: [actor] }]),
            score: (fight, actor) => 3.5 * 2 * Math.min(4, foesOf(fight, actor).length + 1) + 2,
            run: (fight, actor) => { stateOf(actor).qiForm = true; },
        });
        played("Grandmaster Qi Spells");
    }
    // Lightning Qi: a qi spell of two actions or more, one action cheaper, once a fight.
    if (feats.has("lightning-qi")) {
        for (const a of [...qi]) if ((a.cost ?? 1) >= 2) qi.push({ ...a, id: `${a.id}-lightning`, cost: a.cost - 1, lightning: true });
        played("Lightning Qi");
    }
    actions.push(...qi);

    // Stance follow-ups and other activities.
    const stanceOnly = (key) => ({ needsStanceKey: key });
    if (feats.has("tiger-slash") && stanceKey === "tiger" && stanceStrike) {
        // Tiger Slash: two extra weapon dice (three at 14th); a critical hit's bleed adds Strength.
        actions.push({
            ...withDice(stanceStrike, level >= 14 ? 3 : 2), id: "tiger-slash", name: "Tiger Slash", cost: 2, feature: "tiger-slash",
            onCrit: [{ type: "persistent", formula: `1d4+${c.attr.str}`, damageType: "bleed" }],
        });
        played("Tiger Slash");
        coverage.unmodelled.push({ item: "Tiger Slash", what: "its 5-foot push" });
    }
    if (feats.has("mountain-stronghold") && stanceKey === "mountain") {
        actions.push({
            id: "mountain-stronghold", kind: "buff", cost: 1, self: true, needsStance: true, traits: ["monk"],
            effect: { slug: "mountain-stronghold", modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }], duration: { turns: 1, phase: "start" } },
        });
        played("Mountain Stronghold");
    }
    if (feats.has("mountain-quake") && stanceKey === "mountain") {
        // Mountain Quake: 20-foot emanation, Strength damage, basic Fortitude, a failure knocks prone; recharge 1d4.
        actions.push(areaAction(cfg, {
            id: "mountain-quake", cost: 1, save: "fortitude", damage: String(Math.max(0, c.attr.str)), type: "bludgeoning", size: 20, recharge: true,
            effects: { failure: [{ type: "condition", slug: "prone" }], criticalFailure: [{ type: "condition", slug: "prone" }] },
        }));
        played("Mountain Quake");
    }
    if (feats.has("dragon-roar") && stanceKey === "dragon") {
        actions.push(dragonRoarAction(10 + skills.intimidation));
        played("Dragon Roar");
    }
    if (feats.has("wolf-drag") && stanceKey === "wolf" && stanceStrike) {
        actions.push({ ...stanceStrike, id: "wolf-drag", name: "Wolf Drag", cost: 2, traits: [...stanceStrike.traits, "fatal-d12"], onHit: [{ type: "condition", slug: "prone" }], feature: "wolf-drag" });
        played("Wolf Drag");
    }
    if (feats.has("crane-flutter") && stanceKey === "crane") played("Crane Flutter");
    if (feats.has("stumbling-feint") && stanceKey === "stumbling") played("Stumbling Feint");
    if (feats.has("momentous-charge") && stanceKey === "rushing-goat") {
        actions.push(chargeAction(cfg, stanceStrike, c.speed ?? 25, { id: "momentous-charge", cost: 2, twice: false }));
        played("Momentous Charge");
    }
    if (feats.has("five-gods-ram") && stanceKey === "rushing-goat") {
        actions.push(chargeAction(cfg, stanceStrike, 25, { id: "five-gods-ram", cost: 3, twice: true }));
        played("Five-Gods Ram");
    }
    if (feats.has("culverts-collapse") && stanceKey === "flood") {
        // Culverts Collapse: a Strike at an enemy that damaged you since your last turn, +1d8 bleed.
        actions.push(strikeActivity(cfg, strikes, {
            id: "culverts-collapse", ...stanceOnly("flood"),
            targetsFrom: (fight, actor) => [...stateOf(actor).damagedBy].filter(isUp),
            bonusScore: () => 4.5 * 2,
            after: (fight, actor, t, degree) => { if (degree >= SUCCESS && isUp(t)) t.persistent.push({ formula: "1d8", type: "bleed", source: actor.id, feature: "culverts-collapse" }); },
        }));
        played("Culvert's Collapse");
    }
    if (feats.has("cobra-envenom") && stanceKey === "cobra") {
        // Cobra Envenom: once a fight, a Strike with 5 more feet of reach; its poison 1d4 per weapon die.
        actions.push(strikeActivity(cfg, strikes, {
            id: "cobra-envenom", extraReach: 5, ...stanceOnly("cobra"), traits: ["poison"],
            valid: (fight, actor) => !stateOf(actor).envenom,
            bonusScore: () => 2.5 * dice * 2,
            after: (fight, actor, t, degree) => {
                stateOf(actor).envenom = true;
                if (degree >= SUCCESS && isUp(t)) t.persistent.push({ formula: `${dice}d4`, type: "poison", source: actor.id, feature: "cobra-envenom" });
            },
        }));
        played("Cobra Envenom");
    }
    if (feats.has("one-inch-punch")) {
        // One-Inch Punch: 2 actions +1 die, 3 actions +2 (doubled at 10th, tripled at 18th); One-Millimeter Punch pushes.
        const mult = level >= 18 ? 3 : level >= 10 ? 2 : 1;
        for (const cost of [2, 3]) {
            const extra = (cost - 1) * mult;
            actions.push(strikeActivity(cfg, strikes, {
                id: `one-inch-punch-${cost}`, cost, feature: "one-inch-punch",
                decorate: (s) => (s.traits.includes("unarmed") ? withDice(s, extra) : s),
                after: (fight, actor, t, degree, dealt) => {
                    if (!feats.has("one-millimeter-punch") || dealt <= 0 || !isUp(t)) return;
                    saveAction(fight, actor, { action: { id: "one-millimeter-punch", kind: "save", dc: "class", save: "fortitude", feature: "one-millimeter-punch", effects: { success: [{ type: "push", feet: 5 }], failure: [{ type: "push", feet: 10 }], criticalFailure: [{ type: "push", feet: 10 * cost }] } }, targets: [t] });
                },
            }));
        }
        played("One-Inch Punch");
        if (feats.has("one-millimeter-punch")) played("One-Millimeter Punch");
    }
    if (feats.has("knockback-strike")) {
        // Knockback Strike: a Strike, then a Shove at the same MAP that does not count; Improved Knockback +5 feet.
        const more = feats.has("improved-knockback") ? 5 : 0;
        const shove = { ...moves.shove, id: "knockback-strike", effects: { criticalSuccess: [{ type: "push", feet: 10 + more }], success: [{ type: "push", feet: 5 + more }] } };
        actions.push(strikeActivity(cfg, strikes, {
            id: "knockback-strike", cost: 2, traits: ["concentrate"],
            bonusScore: (fight, actor, t) => 0.5 * threatPerAction(fight, t),
            after: (fight, actor, t, degree) => { if (degree >= SUCCESS && isUp(t)) check(fight, actor, t, shove, cfg, { attacksMade: actor.attacksMade - 1, count: false }); },
        }));
        played("Knockback Strike");
        if (more) played("Improved Knockback");
    }
    if (feats.has("disrupt-qi")) {
        // Disrupt Qi: a Strike; damage adds floor(level/6)d6 persistent void (3d6 at 18th) and enfeebled 1 while it lasts.
        const n = level >= 18 ? 3 : Math.floor(level / 6);
        actions.push(strikeActivity(cfg, strikes, {
            id: "disrupt-qi", cost: 2, traits: ["void"],
            bonusScore: (fight, actor, t) => n * 3.5 * 2 + effectValue(fight, actor, t, { type: "condition", slug: "enfeebled", value: 1, duration: { turns: 2 } }),
            after: (fight, actor, t, degree, dealt) => {
                if (dealt <= 0 || !isUp(t)) return;
                t.persistent.push({ formula: `${n}d6`, type: "void", source: actor.id, feature: "disrupt-qi" });
                addCondition(t, { slug: "enfeebled", value: 1, source: actor.id, feature: "disrupt-qi" });
            },
        }));
        played("Disrupt Qi");
    }
    if (feats.has("whirling-throw")) {
        // Whirling Throw: Athletics against Fortitude DC on a creature you hold; (floor((10 + 5 × Str) / 10))d6 + Str,
        // thrown away; a critical success leaves it prone.
        const n = Math.floor((10 + 5 * c.attr.str) / 10);
        const feet = 10 + 5 * c.attr.str;
        const dmg = { type: "damage", formula: `${n}d6+${c.attr.str}`, damageType: "bludgeoning" };
        const thr = {
            id: "whirling-throw", kind: "check", skill: "athletics", against: "fortitude", traits: ["attack"],
            effects: {
                criticalSuccess: [dmg, { type: "remove", slug: "grabbed" }, { type: "push", feet }, { type: "condition", slug: "prone" }],
                success: [dmg, { type: "remove", slug: "grabbed" }, { type: "push", feet }],
                criticalFailure: [{ type: "remove", slug: "grabbed" }],
            },
        };
        actions.push({
            ...thr, kind: "custom", cost: 1,
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => grabbedBy(actor, f)).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => {
                const p = checkOdds(fight, actor, thr, cand.targets[0], { attacksMade: state.attacksMade });
                return (p[2] + p[3]) * (n * 3.5 + c.attr.str) + checkScore(fight, actor, cand.targets[0], { ...thr, effects: { criticalSuccess: [{ type: "condition", slug: "prone" }] } }, cfg, state.attacksMade);
            },
            run: (fight, actor, choice) => check(fight, actor, choice.targets[0], thr, cfg),
        });
        played("Whirling Throw");
    }
    if (feats.has("sleeper-hold")) {
        // Sleeper Hold: a Grapple check on a creature you hold, incapacitation: a critical success knocks it out for a
        // minute (the fight), a success leaves it clumsy 1 until the end of its next turn.
        const hold = {
            id: "sleeper-hold", kind: "check", skill: "athletics", against: "fortitude", traits: ["attack"], incapacitation: true,
            effects: { success: [{ type: "condition", slug: "clumsy", value: 1, duration: { turns: 1, phase: "end", of: "target" } }] },
        };
        actions.push({
            ...hold, kind: "custom", cost: 1,
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => grabbedBy(actor, f)).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => {
                const t = cand.targets[0];
                const p = checkOdds(fight, actor, hold, t, { attacksMade: state.attacksMade });
                return p[3] * (t.hp + 3 * threatPerAction(fight, t)) + p[2] * effectValue(fight, actor, t, hold.effects.success[0]);
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const d = check(fight, actor, t, hold, cfg);
                if (d === CRITICAL_SUCCESS && isUp(t)) dealDamage(fight, { actor, target: t, byType: new Map([["untyped", t.hp + t.temp]]), feature: "sleeper-hold" });
            },
        });
        played("Sleeper Hold");
    }
    if (feats.has("wave-dashes-rocks")) {
        // Wave Dashes Rocks: a Strike on a creature you hold, which is let go; damage knocks it prone, clumsy 1 and
        // enfeebled 1 until the end of its next turn.
        const riders = [{ type: "condition", slug: "prone" }, { type: "condition", slug: "clumsy", value: 1, duration: { turns: 1, phase: "end", of: "target" } }, { type: "condition", slug: "enfeebled", value: 1, duration: { turns: 1, phase: "end", of: "target" } }];
        actions.push(strikeActivity(cfg, strikes, {
            id: "wave-dashes-rocks",
            targetsFrom: (fight, actor) => foesOf(fight, actor).filter((f) => grabbedBy(actor, f)),
            bonusScore: (fight, actor, t) => riders.reduce((s, e) => s + effectValue(fight, actor, t, e), 0),
            after: (fight, actor, t, degree, dealt) => {
                removeCondition(t, "grabbed");
                if (dealt > 0 && isUp(t)) applyEffects(fight, actor, t, riders, "wave-dashes-rocks");
            },
        }));
        played("Wave Dashes Rocks");
    }
    if (feats.has("godbreaker") && level >= 20) {
        // Godbreaker: on a creature you hold, up to three Strikes, each lifting it 20 feet; three hits slam it down for
        // another unarmed Strike's damage and 30 falling damage; a miss drops you both from the height reached.
        actions.push({
            id: "godbreaker", kind: "custom", cost: 3, traits: ["attack"], attacksCounted: 3,
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => grabbedBy(actor, f) && distance(actor, f) <= 5).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => {
                const t = cand.targets[0];
                const s = bestStrike(fight, actor, strikes, cfg, t, state.attacksMade);
                if (!s) return 0;
                let v = 0;
                let all = 1;
                for (let i = 0; i < 3; i++) {
                    v += all * strikeEV(fight, actor, s, t, { attacksMade: state.attacksMade + i });
                    all *= hitChance(fight, actor, s, t, cfg, state.attacksMade + i);
                }
                return v + all * (averageOf(s.damage) + 30);
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                let hits = 0;
                for (let i = 0; i < 3 && isUp(t) && isUp(actor); i++) {
                    const s = bestStrike(fight, actor, strikes, cfg, t, actor.attacksMade);
                    if (!s) break;
                    const r = monkStrike(fight, actor, { ...s, feature: "godbreaker" }, t, cfg);
                    if ((r?.degree ?? -1) < SUCCESS) {
                        const fall = 10 * hits;
                        removeCondition(t, "grabbed");
                        if (fall) {
                            dealDamage(fight, { actor, target: t, byType: new Map([["bludgeoning", fall]]), feature: "godbreaker" });
                            dealDamage(fight, { actor: null, target: actor, byType: new Map([["bludgeoning", fall]]) });
                        }
                        return;
                    }
                    hits += 1;
                }
                if (hits === 3 && isUp(t)) dealDamage(fight, { actor, target: t, byType: new Map([["bludgeoning", rollFormula(strikes[0].damage, fight.rng) + 30]]), physical: true, feature: "godbreaker" });
            },
        });
        played("Godbreaker");
    }
    if (feats.has("mixed-maneuver") && level >= 8) {
        // Mixed Maneuver: a Trip and a Grapple at the same MAP, two actions.
        actions.push({
            id: "mixed-maneuver", kind: "custom", cost: 2, traits: ["attack"], attacksCounted: 2,
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 5).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => checkScore(fight, actor, cand.targets[0], moves.trip, cfg, state.attacksMade) + checkScore(fight, actor, cand.targets[0], moves.grapple, cfg, state.attacksMade),
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const m = actor.attacksMade;
                check(fight, actor, t, moves.trip, cfg, { attacksMade: m, count: false });
                if (isUp(t)) check(fight, actor, t, moves.grapple, cfg, { attacksMade: m, count: false });
                actor.attacksMade = m + 2;
            },
        });
        played("Mixed Maneuver");
    }
    if (feats.has("wake-to-strife") && level >= 8) {
        // Wake to Strife: a prone creature in reach saves (Fortitude, class DC); sickened 1 or 2, a failure a free Grapple.
        const ws = { id: "wake-to-strife", kind: "save", dc: "class", save: "fortitude", feature: "wake-to-strife",
            effects: { success: [{ type: "condition", slug: "sickened", value: 1 }], failure: [{ type: "condition", slug: "sickened", value: 2 }], criticalFailure: [{ type: "condition", slug: "sickened", value: 2 }] } };
        actions.push({
            id: "wake-to-strife", kind: "custom", cost: 2, traits: ["occult", "water"],
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => withinReach(actor, f, reachOf(actor)) && has(f, "prone")).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand) => {
                const t = cand.targets[0];
                const { p } = saveEV(fight, actor, ws, t);
                return p.reduce((s, pd, deg) => s + pd * (ws.effects[DEGREES[deg]] ?? []).reduce((x, e) => x + effectValue(fight, actor, t, e), 0), 0);
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                removeCondition(t, "prone");
                const [r] = saveAction(fight, actor, { action: ws, targets: [t] });
                if (r && r.degree <= 1 && isUp(t) && distance(actor, t) <= 5) check(fight, actor, t, moves.grapple, cfg, { count: false, upgrade: r.degree === CRITICAL_FAILURE });
            },
        });
        played("Wake to Strife");
    }
    if (feats.has("wave-spiral") && stanceKey === "reflective-ripple" && level >= 12) {
        // Wave Spiral: once a fight, Trip every creature in a 10-foot emanation at one MAP.
        actions.push({
            id: "wave-spiral", kind: "custom", cost: 2, traits: ["flourish", "occult", "water", "attack"], attacksCounted: 2, needsStance: true,
            candidates: (fight, actor) => {
                if (stateOf(actor).waveSpiral) return [];
                const caught = foesOf(fight, actor).filter((f) => distance(actor, f) <= 10 && !has(f, "prone")).slice(0, 3);
                return caught.length >= 2 ? [{ targets: caught }] : [];
            },
            score: (fight, actor, cand, state) => cand.targets.reduce((s, t) => s + checkScore(fight, actor, t, moves.trip, cfg, state.attacksMade), 0),
            run: (fight, actor, choice) => {
                stateOf(actor).waveSpiral = true;
                const m = actor.attacksMade;
                for (const t of choice.targets) if (isUp(t)) check(fight, actor, t, moves.trip, cfg, { attacksMade: m, count: false, feature: "wave-spiral" });
                actor.attacksMade = m + choice.targets.length;
            },
        });
        played("Wave Spiral");
    }
    if (feats.has("rippling-spin") && stanceKey === "reflective-ripple") played("Rippling Spin");
    if (feats.has("scattering-in-spring") && stanceKey === "twisting-petal") played("Scattering in Spring");
    if (feats.has("whirling-in-the-summer-storm") && stanceKey === "twisting-petal" && level >= 12) {
        // Whirling in the Summer Storm: each enemy in reach saves (Will, the better of class DC and Deception DC) or is
        // off-guard until the end of your next turn. The Shoves after it would push them off the monk: not taken.
        const dc = Math.max(c.classDC, 10 + skills.deception);
        const storm = { id: "whirling-in-the-summer-storm", kind: "save", dc, save: "will", feature: "whirling-in-the-summer-storm",
            effects: { failure: [{ type: "condition", slug: "off-guard", duration: { turns: 2, phase: "end", of: "actor" } }], criticalFailure: [{ type: "condition", slug: "off-guard", duration: { turns: 2, phase: "end", of: "actor" } }] } };
        actions.push({
            id: storm.id, kind: "custom", cost: 3, traits: ["monk"], needsStance: true,
            candidates: (fight, actor) => {
                const near = foesOf(fight, actor).filter((f) => distance(actor, f) <= 5);
                return near.length >= 2 ? [{ targets: near }] : [];
            },
            score: (fight, actor, cand) => cand.targets.reduce((s, t) => {
                const { p } = saveEV(fight, actor, storm, t);
                return s + (p[0] + p[1]) * effectValue(fight, actor, t, storm.effects.failure[0]);
            }, 0),
            run: (fight, actor, choice) => saveAction(fight, actor, { action: storm, targets: choice.targets.filter(isUp) }),
        });
        played("Whirling in the Summer Storm");
    }
    if (feats.has("ironblood-surge") && stanceKey === "ironblood" && level >= 14) {
        actions.push({
            id: "ironblood-surge", kind: "buff", cost: 1, self: true, needsStance: true, traits: ["monk"],
            effect: { slug: "ironblood-surge", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], duration: { turns: 1, phase: "start" } },
        });
        played("Ironblood Surge");
    }
    if (feats.has("world-breaking-footfall") && stanceKey === "kaiju" && level >= 14) {
        actions.push(areaAction(cfg, { id: "world-breaking-footfall", cost: 2, save: "reflex", damage: "7d6", type: "bludgeoning", size: 20, recharge: true }));
        played("World-Breaking Footfall");
    }
    if (feats.has("wake-of-devastation") && stanceKey === "kaiju") played("Wake of Devastation");
    if (feats.has("triangle-shot") && stance?.ranged && stanceKey === "monastic-archer" && level >= 18) {
        actions.push(triangleShot(cfg, strikes));
        played("Triangle Shot");
    }
    if (feats.has("pinning-fire") && stance?.ranged) played("Pinning Fire");
    if (feats.has("winding-flow") && level >= 10) {
        // Winding Flow: once a round, a Stride and a Step for one action.
        actions.push({
            id: "winding-flow", kind: "custom", cost: 1, traits: ["move"],
            candidates: (fight, actor) => {
                if (stateOf(actor).windingRound === fight.round || has(actor, "grabbed") || has(actor, "immobilized")) return [];
                const foes = foesOf(fight, actor);
                if (!foes.length) return [];
                const near = foes.reduce((a, b) => (distance(actor, a) <= distance(actor, b) ? a : b));
                const r = reachOf(actor) || 5;
                return distance(actor, near) > r ? [{ targets: [near], stopAt: r }] : [];
            },
            score: (fight, actor) => 0.8 * Math.max(1, threatPerAction(fight, actor)) + 0.1,
            run: (fight, actor, choice) => {
                stateOf(actor).windingRound = fight.round;
                const t = choice.targets[0];
                moveToward(null, actor, t, (actor.spec.speed ?? 25) + 5, choice.stopAt);
            },
        });
        played("Winding Flow");
    }
    for (const [slug, name] of [["guarded-movement", "Guarded Movement"], ["stand-still", "Stand Still"], ["prevailing-position", "Prevailing Position"],
        ["dodging-roll", "Dodging Roll"], ["meditative-focus", "Meditative Focus"], ["reflexive-stance", "Reflexive Stance"], ["align-qi", "Align Qi"],
        ["lessons-of-flux", "Lessons of Flux"], ["master-of-many-styles", "Master of Many Styles"], ["diamond-fists", "Diamond Fists"],
        ["enduring-quickness", "Enduring Quickness"], ["immortal-techniques", "Immortal Techniques"], ["impossible-technique", "Impossible Technique"],
        ["peerless-form", "Peerless Form"]]) {
        if (feats.has(slug)) played(name);
    }
    if (stance?.hold) played("Tangled Forest Stance");

    // Peerless Form: +2 status to Fortitude and Will.
    const standing = [];
    if (feats.has("peerless-form") && level >= 14) standing.push({ slug: "peerless-form", feature: "peerless-form", modifiers: [{ domains: ["fortitude", "will"], value: 2, type: "status" }] });

    const movement = level >= 3 ? 5 * Math.floor((level + 5) / 4) : 0;
    c.speed = 25 + movement + (stance?.speed ?? 0);
    const plugin = monkPlugin(cfg, strikes);
    // Align Qi heals from a handler that is not handed the fight: keep it.
    plugin.on.encounterStart = ((orig) => (payload) => { CURRENT = payload.fight; orig(payload); })(plugin.on.encounterStart);
    plugin.on.turnStart = ((orig) => (payload) => { CURRENT = payload.fight; orig(payload); })(plugin.on.turnStart);

    return {
        id: seat, name: `Monk (${stance?.name ?? "no stance"})`, side: "party", level,
        ...(stance?.formation ?? {}),
        hp: c.hp, ac: c.ac, speed: c.speed, perception: c.perception, saves: c.saves, classDC: c.classDC,
        ...(qiCount ? { spellDC: c.spellDC, resources: { focus: Math.min(3, qiCount) } } : {}),
        skills,
        saveAdjustments,
        actions,
        ...(standing.length ? { standing } : {}),
        plugins: [plugin],
        policy: {
            score: (cand, { fight, actor, state, helpers }) => {
                if (!allowedNow(actor, cand.action, cfg)) return 0;
                if (cand.action.kind !== "strike") return undefined;
                const t = cand.targets[0];
                return withMark(actor, t, markApplies(actor, t, cand.action, cfg), () => helpers.scoreOf(fight, actor, { ...cand, action: dress(actor, cand.action, t, cfg) }, state));
            },
        },
        coverage,
        notes: { stance: stanceKey, feats: featList },
    };
}

/** Dragon Roar (6th): a 15-foot emanation of fear, recharging in 1d4 rounds, each creature once a fight. */
function dragonRoarAction(dc) {
    const roar = {
        id: "dragon-roar", kind: "save", dc, save: "will", area: { type: "emanation", size: 15 },
        traits: ["auditory", "emotion", "fear", "mental", "monk"],
        effects: { failure: [{ type: "condition", slug: "frightened", value: 1 }], criticalFailure: [{ type: "condition", slug: "frightened", value: 2 }] },
    };
    const fresh = (fight, actor) => areaTargets(fight, actor, roar, null).filter((f) => !f.immuneTo.has(`dragon-roar:${actor.id}`));
    return {
        id: "dragon-roar", kind: "custom", cost: 1, traits: roar.traits, needsStance: true,
        candidates: (fight, actor) => {
            if (fight.round < (stateOf(actor).recharge["dragon-roar"] ?? 0)) return [];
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
            stateOf(actor).recharge["dragon-roar"] = fight.round + rollFormula("1d4", fight.rng);
            addEffect(actor, { slug: "dragon-roar", modifiers: [{ domains: ["strike-damage"], value: 4, type: "circumstance" }], expiry: { of: actor.id, phase: "end", turns: 2 } }, null);
        },
    };
}

/**
 * Momentous Charge (2 actions): Stride, then a ramming horn Strike that pushes 10 feet on a hit and stuns 1 on a
 * critical hit. Five-Gods Ram (3 actions, `twice`): Stride and Strike; a hit pushes 10 and lets you Stride and Strike
 * again at the same MAP; a second hit knocks it prone, a second miss stuns you 1.
 */
function chargeAction(cfg, horn, speed, { id, cost, twice }) {
    const close = (actor, t) => {
        moveToward(null, actor, t, actor.spec.speed ?? speed, horn.reach ?? 5);
    };
    return {
        id, kind: "custom", cost, traits: ["attack", "move"], attacksCounted: twice ? 2 : 1, needsStance: true, feature: id,
        candidates: (fight, actor) => {
            if (has(actor, "grabbed") || has(actor, "immobilized")) return [];
            return foesOf(fight, actor).filter((f) => distance(actor, f) <= (actor.spec.speed ?? speed) + (horn.reach ?? 5)).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const st = stateOf(actor);
            const was = { ...actor.position };
            const last = st.last;
            st.last = "move";
            close(actor, t);
            try {
                const s = dress(actor, horn, t, cfg);
                const look = strikeOutlook(fight, actor, s, t, { attacksMade: state.attacksMade });
                let v = scoreOf(fight, actor, { action: s, targets: [t] }, state) + (look.p[2] + look.p[3]) * 0.5 * threatPerAction(fight, t)
                    + look.p[3] * effectValue(fight, actor, t, { type: "condition", slug: "stunned", value: 1 });
                if (twice) v += (look.p[2] + look.p[3]) * strikeEV(fight, actor, s, t, { attacksMade: state.attacksMade + 1 }) * 1.1;
                return v;
            } finally {
                actor.position = was;
                st.last = last;
            }
        },
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            const st = stateOf(actor);
            const m = actor.attacksMade;
            close(actor, t);
            st.last = "move";
            const r = monkStrike(fight, actor, { ...horn, feature: id }, t, cfg, { attacksMade: m });
            if ((r?.degree ?? -1) < SUCCESS || !isUp(t)) {
                actor.attacksMade = m + (twice ? 2 : 1);
                if (twice) addCondition(actor, { slug: "stunned", value: 1, source: actor.id });
                return;
            }
            applyEffects(fight, actor, t, [{ type: "push", feet: 10 }], id);
            if (!twice && r.degree === CRITICAL_SUCCESS) applyEffects(fight, actor, t, [{ type: "condition", slug: "stunned", value: 1 }], id);
            if (twice) {
                close(actor, t);
                st.last = "move";
                const r2 = monkStrike(fight, actor, { ...horn, feature: id }, t, cfg, { attacksMade: m });
                if ((r2?.degree ?? -1) >= SUCCESS) applyEffects(fight, actor, t, [{ type: "condition", slug: "prone" }], id);
                else addCondition(actor, { slug: "stunned", value: 1, source: actor.id });
                actor.attacksMade = m + 2;
            }
        },
    };
}

/** Triangle Shot (18th): three bow Strikes at the current MAP −2, counting as two; Stunning Blows; three hits bleed 3d6. */
function triangleShot(cfg, strikes) {
    const bow = strikes[0];
    const stun = {
        id: "stunning-blows", kind: "save", dc: "class", save: "fortitude", incapacitation: true, rank: cfg.level / 2,
        effects: { failure: [{ type: "condition", slug: "stunned", value: 1 }], criticalFailure: [{ type: "condition", slug: "stunned", value: 3 }] },
    };
    const shot = { ...bow, attack: bow.attack - 2, feature: "triangle-shot" };
    return {
        id: "triangle-shot", kind: "custom", cost: 2, traits: ["attack", "concentrate", "fortune"], attacksCounted: 2, needsStance: true,
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= bow.range * 2).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => 3 * strikeScore(fight, actor, shot, cand.targets[0], cfg, state),
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            const m = actor.attacksMade;
            const degrees = [];
            for (let i = 0; i < 3 && isUp(t); i++) degrees.push(monkStrike(fight, actor, shot, t, cfg, { attacksMade: m })?.degree ?? -1);
            actor.attacksMade = m + 2;
            if (!isUp(t)) return;
            if (cfg.feats.has("stunning-blows") && degrees.some((d) => d >= SUCCESS) && distance(actor, t) <= 50) saveAction(fight, actor, { action: stun, targets: [t] });
            if (degrees.length === 3 && degrees.every((d) => d >= SUCCESS) && isUp(t)) t.persistent.push({ formula: "3d6", type: "bleed", source: actor.id, feature: "triangle-shot" });
        },
    };
}
