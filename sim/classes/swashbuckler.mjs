/**
 * Swashbuckler (Player Core 2): a Dexterity duelist who earns panache with bravado actions and spends it on
 * finishers. One spec per remaster style (the six `swashbuckler-style` features): battledancer, braggart, fencer,
 * gymnast, rascal, wit.
 *
 * Every number is read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) or the Paizo snapshot:
 *
 * - **Chassis** (snapshot): 10 Hit Points, Dexterity key, light armor trained → expert 13 → master 19; weapons trained →
 *   expert 5 → master 13; Reflex expert → master 7 → legendary 13; Perception expert → master 11; Confident Evasion
 *   (7), Assured Evasion (13), Reinforced Ego (17) as save adjustments; Weapon Specialization 7, greater 15.
 * - **Panache** (`class-features/panache.json`) from **bravado** actions (pf2e's trait text: a success gives panache, a
 *   failure that is not critical gives it until the end of the next turn). Tumble Through (`actions/basic/…`,
 *   Acrobatics against Reflex DC, a move) is bravado for every style; each style adds its own:
 *     battledancer  Perform (Performance against Will DC; Fascinating Performance needs a critical success in combat,
 *                   a success with Focused Fascination)                         `class-features/battledancer.json`
 *     braggart      Demoralize (Intimidation against Will DC, frightened 1 / 2, immune a minute)  `braggart.json`
 *     fencer        Feint (Deception against Perception DC: off-guard to your next melee attack this turn, a critical
 *                   success to your melee attacks until the end of your next turn)                  `fencer.json`
 *     gymnast       Trip (Athletics against Reflex DC, attack: prone, a critical success +1d6)    `gymnast.json`
 *     rascal        Dirty Trick (Thievery against Reflex DC, attack: clumsy 1 for a round, a critical success until
 *                   the target Interacts — read as the fight)                                       `rascal.json`
 *     wit           Bon Mot (Diplomacy against Will DC: −2 status to Will and Perception, −3 on a critical success)
 * - **Stylish Combatant**: +1 circumstance to bravado checks in an encounter (+2 at Swashbuckler Expertise, 9th);
 *   +5 status Speed with panache, raised by **Vivacious Speed** (3rd: +10, +5 at 7, 11, 15, 19; half without panache).
 * - **Precise Strike** (`class-features/precise-strike.json`): agile or finesse melee Strikes +2 precision, a finisher
 *   2d6 instead; +1 and +1d6 at 5, 9, 13, 17.
 * - **Confident Finisher** (`actions/class/swashbuckler/confident-finisher.json`): a Strike that deals half the finisher
 *   precision on a failure. A finisher needs panache, spends it, and forbids attack actions for the rest of the turn.
 * - **Opportune Riposte** (3rd): a reaction Strike at a foe in reach that critically fails a Strike against you.
 * - **Weapon Expertise** (5th): critical specialization — the rapier's sword group, off-guard until the start of your
 *   next turn. **Exemplary Finisher** (9th): the style's rider on a finisher hit. **Keen Flair** (15th): a 19 that hits
 *   with a master weapon is a critical hit. **Eternal Confidence** (19th): every finisher has Confident Finisher's
 *   failure effect.
 *
 * Weapon `equipment/rapier.json` (d6 piercing, deadly d8, finesse, sword); the best light armor for the Dexterity
 * (`equipment/leather-armor.json`, `studded-leather-armor.json`, explorer's clothing) — the guides' kit.
 *
 * Approximations and gaps:
 * - Fascinated (Battledancer) and Bon Mot's Perception penalty change nothing the engine reads; Bon Mot's −2 to Will
 *   does, against the Reference cleric's will-save spells.
 * - The Speed bonus is the one without panache (the spec's Speed is fixed for a fight).
 * - Swaggering Initiative's +2 to initiative is not played (initiative is Perception for everyone), only its panache.
 * - Panache Paragon's extra action is not restricted to bravado actions.
 *
 * Sources for the Default lines (summarised; their ratings, not their words):
 *   [MAG] Magnus's swashbuckler guide, https://docs.google.com/document/d/1YXNrab4KxW3biT35a36y7mdlKl8tChkqwmPOWzsI-o4
 *         (https://www.reddit.com/r/Pathfinder2e/comments/1k6w6dw/): Braggart the best style; Fencer, Gymnast and Wit
 *         good; Battledancer and Rascal weak. Rapier, leather armor then explorer's clothing. Charmed Life (2),
 *         Combination Finisher for Gymnast and Rascal or Reactive Strike (6), Bleeding Finisher (8), Reflexive Riposte or
 *         Derring-Do for Gymnast (10), Cheat Death (12), Perfect Finisher (14), Deadly Grace (16), Parry and Riposte
 *         (18), Inexhaustible Countermoves (20).
 *   [OPT] Optimisation guide, https://docs.google.com/document/d/1LMsx3189jx-M68NNPnMkB_neboI52s9v7ZEzEtqPdBc —
 *         Braggart the go-to, Gymnast and Rascal hurt by the attack trait; takes Flashy Dodge at 1st and Get Used to
 *         Disappointment at 12th (dissent: Cheat Death).
 *   [RB-S] RPGBOT (legacy), https://rpgbot.net/p2/characters/classes/swashbuckler/ — Charmed Life, Bleeding Finisher,
 *         Cheat Death, Perfect Finisher and Deadly Grace agree; Derring-Do its strongest 10th-level pick.
 *   [AoN] https://2e.aonprd.com/Classes.aspx?ID=63
 */
import { at, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, has, modifiersOn, removeCondition, valueOf } from "../rules/conditions.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../rules/degree.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { applyEffects, dealDamage, flankers, saveAction, strike, strike as strikeRun, stride, traitsOf } from "../engine/actions.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, withinReach } from "../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import {
    PERCEPTION_DC, bestArmor, checkOddsOf, chassisFor, classFeatureSlugs, coverageOf, featureLevel, primarySkill, rollCheck,
    saveAdjustmentsAt, secondarySkill, skillModifier,
} from "./paizo.mjs";

import { extraActions, extraPlugins } from "./swashbuckler/extras.mjs";

const CLS = "swashbuckler";
const STYLES = ["battledancer", "braggart", "fencer", "gymnast", "rascal", "wit"];

/** Default line per style: the guides' common picks, the 1st-level feat by style. */
const COMMON = { 2: "charmed-life", 4: "swaggering-initiative", 6: "reactive-strike", 8: "bleeding-finisher", 10: "reflexive-riposte", 12: "cheat-death", 14: "perfect-finisher", 16: "deadly-grace", 18: "parry-and-riposte", 20: "inexhaustible-countermoves" };
const DEFAULTS = {
    battledancer: { ...COMMON, 1: "focused-fascination" },
    braggart: { ...COMMON, 1: "youre-next" },
    fencer: { ...COMMON, 1: "goading-feint" },
    gymnast: { ...COMMON, 1: "extravagant-parry", 6: "combination-finisher", 10: "derring-do" },
    rascal: { ...COMMON, 1: "extravagant-parry", 6: "combination-finisher" },
    wit: { ...COMMON, 1: "extravagant-parry" },
};

/** Every class feat the code plays, by level. */
const FEATS = {
    1: ["extravagant-parry", "youre-next", "goading-feint", "focused-fascination", "flashy-dodge", "elegant-buckler", "flying-blade", "disarming-flair", "one-for-all"],
    2: ["charmed-life", "unbalancing-finisher", "finishing-follow-through", "tumble-behind-swashbuckler", "antagonize", "retreating-finisher", "after-you", "enjoy-the-show"],
    4: ["swaggering-initiative", "even-the-odds", "twirling-throw", "dastardly-dash", "guardians-deflection-swashbuckler", "impaling-finisher", "leading-dance"],
    6: ["reactive-strike", "combination-finisher", "precise-finisher", "vexing-tumble", "agile-maneuvers", "fight-or-flight"],
    8: ["bleeding-finisher", "stunning-finisher", "vivacious-bravado", "distracting-toss", "dual-finisher", "flashy-roll"],
    10: ["reflexive-riposte", "derring-do", "targeting-finisher", "stumbling-finisher", "buckler-dance", "switcheroo"],
    12: ["cheat-death", "mobile-finisher", "get-used-to-disappointment", "the-bigger-they-are"],
    14: ["perfect-finisher", "impossible-riposte", "flamboyant-leap"],
    16: ["deadly-grace", "felicitous-riposte", "revitalizing-finisher"],
    18: ["parry-and-riposte", "lethal-finisher", "incredible-luck-swashbuckler"],
    20: ["inexhaustible-countermoves", "illimitable-finisher", "panache-paragon"],
};

/** A feat only with another, or only with a weapon Slot. */
const NEEDS = {
    "flashy-roll": (f) => f.has("flashy-dodge"),
    "dual-finisher": (f, gear) => gear === "pair",
    "distracting-toss": (f, gear) => gear === "thrown",
};

const slots = { 0: ["rapier", "thrown", "buckler", "pair"] };
for (const [level, list] of Object.entries(FEATS)) {
    const def = DEFAULTS.braggart[level];
    slots[level] = [def, ...list.filter((s) => s !== def)];
}

const inert = (reason) => ({ status: "inert", reason });
const unmodelled = (reason) => ({ status: "unmodelled", reason });

export const meta = {
    id: CLS,
    name: "Swashbuckler",
    catalogue: { class: CLS },
    subclasses: STYLES,
    defaultSubclass: "wit",
    slots,
    handles: [
        ...Object.values(FEATS).flat(), ...STYLES,
        "panache", "precise-strike", "confident-finisher", "swashbucklers-style", "stylish-combatant", "vivacious-speed",
        "opportune-riposte", "fortitude-expertise", "weapon-expertise", "weapon-expertise-swashbuckler", "weapon-specialization",
        "exemplary-finisher", "swashbuckler-expertise", "perception-mastery", "light-armor-expertise", "martial-weapon-mastery",
        "greater-weapon-specialization", "keen-flair", "eternal-confidence", "light-armor-mastery",
    ],
    partial: {
        "stylish-combatant": "the Speed bonus is read without panache",
        "swaggering-initiative": "the +2 to initiative is not played",
        "panache-paragon": "the extra action is not restricted to bravado actions",
        battledancer: "Fascinating Performance fascinates one creature a fight",
        "tumble-behind-swashbuckler": "every Tumble Through is taken to pass the foe",
        "disarming-flair": "the foe's grip is read as −2 to its attacks for a round",
        "leading-dance": "the foe is led toward the nearest ally that is out of reach of it",
        "dual-finisher": "with a main-gauche in the other hand",
        "impaling-finisher": "one roll against both; the damage is rolled for each",
        "flashy-roll": "its 10 feet of Stride are taken only when the swashbuckler is badly hurt",
        "flamboyant-leap": "a leap of up to twice the Speed, with no check for its distance",
        "one-for-all": "the Aid is given to the ally's next attack",
        wit: "Bon Mot's Perception penalty is not read",
        rascal: "a critical success's clumsy lasts the fight (until the target Interacts)",
    },
    marks: {
        "plummeting-roll": inert("falling"),
        "brandishing-draw": inert("the weapon is drawn before every benchmark fight"),
        "swan-dive": inert("swimming"),
        "stylish-tricks": inert("skill increases and skill feats"),
        "flamboyant-athlete": inert("climb, swim and jump distances change nothing: the grid has no walls, water or height"),
        "cannonball-fall": inert("needs a height to fall from"),
        "halyard-strike": inert("needs a rope"),
        "continuous-flair": inert("exploration"),
        "confident-evasion": { status: "modelled" },
        "assured-evasion": { status: "modelled" },
        "reinforced-ego": { status: "modelled" },
    },
};

/* ------------------------------------------------------------------------------------------------ */
/*  Gear and styles                                                                                  */
/* ------------------------------------------------------------------------------------------------ */

// equipment/rapier.json: martial, 1d6 piercing, deadly d8, disarm, finesse; sword group.
const RAPIER = { id: "rapier", die: "d6", type: "piercing", traits: ["deadly-d8", "disarm", "finesse"], group: "sword" };
/** The weapon Slot (0): the rapier, a thrown dagger (Flying Blade, Twirling Throw) or the rapier with a buckler (Elegant Buckler, Buckler Dance). */
const WEAPONS = {
    rapier: RAPIER,
    thrown: { id: "dagger", die: "d4", type: "piercing", traits: ["agile", "finesse", "thrown-10", "versatile-s"], group: "knife" },
    buckler: RAPIER,
    pair: RAPIER,
};
// equipment/main-gauche.json: martial, 1d4 piercing, agile, finesse, disarm, parry.
const MAIN_GAUCHE = { id: "main-gauche", die: "d4", type: "piercing", traits: ["agile", "disarm", "finesse", "parry"], group: "knife" };
// equipment/*.json: AC bonus and Dexterity cap.
const LIGHT = [
    { name: "explorer's clothing", category: "unarmored", item: 0, dexCap: 5 },
    { name: "leather armor", category: "light", item: 1, dexCap: 4 },
    { name: "studded leather armor", category: "light", item: 2, dexCap: 3 },
];

const ATTRIBUTES = {
    charisma: { dex: "key", cha: "high", con: "mid", wis: "low", str: "low", int: "dump" },
    gymnast: { dex: "key", str: "high", con: "mid", wis: "low", cha: "low", int: "dump" },
    rascal: { dex: "key", con: "high", wis: "mid", str: "low", cha: "low", int: "dump" },
};

/* ------------------------------------------------------------------------------------------------ */
/*  State                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

function stateOf(owner) {
    return (owner.memory.swash ??= fresh());
}

function fresh() {
    return { finished: false, gainedThisTurn: false, marks: new Map(), riposteExtra: 0, enemyExtra: 0, charmed: false, failedAgainst: new Set(), lastFinisherTargets: new Set(), finisherTargets: new Set(), first: null };
}

const hasPanache = (c) => c.effects.some((e) => e.slug === "panache");

/** Gain panache: lasting, or until the end of the swashbuckler's next turn. */
function gainPanache(fight, owner, cfg, { temporary = false } = {}) {
    const m = stateOf(owner);
    const held = owner.effects.find((e) => e.slug === "panache");
    if (held && !held.expiry) return;
    const ownTurn = fight.current === owner;
    const expiry = temporary ? { of: owner.id, phase: "end", turns: ownTurn ? 2 : 1 } : null;
    addEffect(owner, { slug: "panache", feature: "Panache", modifiers: [], expiry }, owner.id);
    m.gainedThisTurn = true;
    if (cfg.feats.has("vivacious-bravado") && ownTurn) owner.temp = Math.max(owner.temp, cfg.level + cfg.cha);
}

function losePanache(owner) {
    owner.effects = owner.effects.filter((e) => e.slug !== "panache");
}

/* ------------------------------------------------------------------------------------------------ */
/*  Off-guard to the swashbuckler alone (a Feint): marks laid on the target for its own Strikes      */
/* ------------------------------------------------------------------------------------------------ */

const MARK = "swash-off-guard";

function layMark(owner, target) {
    if (target.effects.some((e) => e.slug === MARK && e.source === owner.id)) return false;
    addEffect(target, { slug: MARK, feature: "Feint", modifiers: [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }] }, owner.id);
    return true;
}

function liftMark(owner, target) {
    target.effects = target.effects.filter((e) => !(e.slug === MARK && e.source === owner.id));
}

function withMark(owner, target, fn) {
    if (!stateOf(owner).marks.has(target)) return fn();
    const laid = layMark(owner, target);
    try {
        return fn();
    } finally {
        if (laid) liftMark(owner, target);
    }
}

/* ------------------------------------------------------------------------------------------------ */
/*  Bravado                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

/** What panache is worth now: a finisher's extra over a plain Strike, this turn or the next. */
function panacheGain(fight, actor, cfg, target, state) {
    if (hasPanache(actor) && !actor.effects.find((e) => e.slug === "panache")?.expiry) return 0;
    if (!target) return 0;
    const am = Math.min(2, state.attacksMade + (state.actionsLeft >= 3 ? 1 : 0));
    const plain = scoreOf(fight, actor, { action: cfg.strike, targets: [target] }, { ...state, attacksMade: am });
    const fin = scoreOf(fight, actor, { action: cfg.finisherStrike, targets: [target] }, { ...state, attacksMade: am });
    const gain = Math.max(0, fin - plain) + 0.3 * threatPerAction(fight, actor);
    return state.actionsLeft >= 2 ? gain : 0.8 * gain;
}

/** A bravado check: the style's action or Tumble Through, against a creature's DC. */
function bravadoAction({ id, feature, skill, base, dc, dcDomains, attack = false, traits = [], effects, reach = 5, cfg, oncePerTarget = false, extraScore = () => 0 }) {
    return {
        id, kind: "custom", cost: 1, traits: [...traits, "bravado", ...(attack ? ["attack"] : [])], feature, bravado: true,
        candidates: (fight, actor) => foesOf(fight, actor)
            .filter((f) => withinReach(actor, f, reach) && !(oncePerTarget && f.immuneTo.has(`${id}:${actor.id}`)))
            .map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const map = attack ? (state.attacksMade >= 2 ? -10 : state.attacksMade === 1 ? -5 : 0) + (cfg.agileManeuvers && state.attacksMade ? (state.attacksMade >= 2 ? 2 : 1) : 0) : 0;
            const p = checkOddsOf(actor, { base, domains: DOMAINS.skill(skill), target: t, dcBase: dc(t), dcDomains, extra: cfg.stylish + map });
            const gain = panacheGain(fight, actor, cfg, t, state);
            const own = (effects ? p.reduce((s, pd, deg) => s + pd * effectsWorth(fight, actor, t, effects[deg] ?? []), 0) : 0) + extraScore(fight, actor, t, p, state);
            return (p[2] + p[3]) * gain + p[1] * 0.85 * gain + own;
        },
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            const m = stateOf(actor);
            const rollExtra = [{ slug: "stylish-combatant", value: cfg.stylish, type: "circumstance", source: null, domains: [] }];
            if (attack && actor.attacksMade) {
                let map = actor.attacksMade >= 2 ? -10 : -5;
                if (cfg.agileManeuvers) map += actor.attacksMade >= 2 ? 2 : 1;
                rollExtra.push({ slug: "map", value: map, type: "untyped", source: null, domains: [] });
            }
            m.bravadoRoll = true;
            const r = rollCheck(fight, actor, { base, domains: DOMAINS.skill(skill), target: t, dcBase: dc(t), dcDomains, rollExtra });
            m.bravadoRoll = false;
            if (attack) actor.attacksMade += 1;
            if (oncePerTarget) t.immuneTo.add(`${id}:${actor.id}`);
            if (r.degree >= SUCCESS) gainPanache(fight, actor, cfg);
            else if (r.degree === FAILURE) gainPanache(fight, actor, cfg, { temporary: true });
            if (effects) applyEffects(fight, actor, t, effects[r.degree] ?? [], feature);
            fight.emit("check", { actor, target: t, action: choice.action, degree: r.degree });
            cfg.after?.[id]?.(fight, actor, t, r.degree);
        },
    };
}

function effectsWorth(fight, actor, target, effects) {
    return effects.reduce((s, e) => s + effectValue(fight, actor, target, e), 0);
}

function styleActions(cfg) {
    const out = [];
    const sk = cfg.skills;
    const vs = (save) => (t) => 10 + t.spec.saves[save];
    // Tumble Through: every style's bravado. A move: Reactive Strike answers it, as the engine plays any move.
    out.push(bravadoAction({ id: "tumble-through", feature: "Tumble Through", skill: "acrobatics", base: sk.acrobatics, dc: vs("reflex"), dcDomains: DOMAINS.saveDC("reflex"), traits: ["move"], cfg }));
    // tumble-behind-swashbuckler.json (2nd): the foe is off-guard to the next attack this turn.
    if (cfg.feats.has("tumble-behind-swashbuckler")) cfg.after["tumble-through"] = (fight, actor, t, degree) => { if (degree >= SUCCESS && !stateOf(actor).marks.has(t)) stateOf(actor).marks.set(t, { uses: 1, turns: 0 }); };
    const style = cfg.style;
    if (style === "braggart") {
        out.push(bravadoAction({
            id: "demoralize", feature: "Demoralize", skill: "intimidation", base: sk.intimidation, dc: vs("will"), dcDomains: DOMAINS.saveDC("will"),
            traits: ["auditory", "concentrate", "emotion", "fear", "mental"], reach: 30, cfg, oncePerTarget: true,
            effects: [[], [], [{ type: "condition", slug: "frightened", value: 1 }], [{ type: "condition", slug: "frightened", value: 2 }]],
        }));
    } else if (style === "fencer") {
        out.push(bravadoAction({
            id: "feint", feature: "Feint", skill: "deception", base: sk.deception, dc: (t) => 10 + (t.spec.perception ?? 0), dcDomains: PERCEPTION_DC,
            traits: ["mental"], cfg,
            extraScore: (fight, actor, t, p, state) => {
                const ev = (am) => scoreOf(fight, actor, { action: cfg.strike, targets: [t] }, { ...state, attacksMade: am });
                const marked = (am) => withMarkNow(actor, t, () => ev(am)) - ev(am);
                return p[2] * Math.max(0, marked(state.attacksMade)) + p[3] * Math.max(0, marked(state.attacksMade) + marked(0) + marked(1));
            },
        }));
        cfg.after.feint = (fight, actor, t, degree) => {
            const m = stateOf(actor);
            if (degree === CRITICAL_SUCCESS) m.marks.set(t, { uses: Infinity, turns: 2 });
            else if (degree === SUCCESS) {
                // Goading Feint: the success may instead give the target −2 to its next attack against you.
                if (cfg.feats.has("goading-feint") && actor.actionsLeft === 0) addEffect(t, { slug: "goading-feint", feature: "Goading Feint", modifiers: [{ domains: ["attack"], value: -2, type: "circumstance" }], expiry: { of: t.id, phase: "end", turns: 1 } }, actor.id);
                else m.marks.set(t, { uses: 1, turns: 1 });
            } else if (degree === 0) addCondition(actor, { slug: "off-guard", source: t.id, expiry: { of: actor.id, phase: "end", turns: 2 } });
        };
    } else if (style === "wit") {
        out.push(bravadoAction({
            id: "bon-mot", feature: "Bon Mot", skill: "diplomacy", base: sk.diplomacy, dc: vs("will"), dcDomains: DOMAINS.saveDC("will"),
            traits: ["auditory", "concentrate", "emotion", "linguistic", "mental"], reach: 30, cfg,
            effects: [[], [],
                [{ type: "effect", effect: { slug: "bon-mot", modifiers: [{ domains: ["will", "perception"], value: -2, type: "status" }] } }],
                [{ type: "effect", effect: { slug: "bon-mot", modifiers: [{ domains: ["will", "perception"], value: -3, type: "status" }] } }]],
        }));
    } else if (style === "gymnast") {
        out.push(bravadoAction({
            id: "trip", feature: "Trip", skill: "athletics", base: sk.athletics, dc: vs("reflex"), dcDomains: DOMAINS.saveDC("reflex"), attack: true, cfg,
            effects: [[{ type: "condition", slug: "prone", self: true }], [], [{ type: "condition", slug: "prone" }], [{ type: "condition", slug: "prone" }, { type: "damage", formula: "1d6", damageType: "bludgeoning" }]],
        }));
    } else if (style === "rascal") {
        out.push(bravadoAction({
            id: "dirty-trick", feature: "Dirty Trick", skill: "thievery", base: sk.thievery, dc: vs("reflex"), dcDomains: DOMAINS.saveDC("reflex"), attack: true, traits: ["manipulate"], cfg,
            effects: [[{ type: "condition", slug: "prone", self: true }], [], [{ type: "condition", slug: "clumsy", value: 1, duration: { turns: 1, phase: "end", of: "target" } }], [{ type: "condition", slug: "clumsy", value: 1 }]],
        }));
    } else if (style === "battledancer") {
        // Perform with Fascinating Performance: fascinated for a round on a critical success, on a success with Focused Fascination; then immune for an hour.
        out.push(bravadoAction({ id: "perform", feature: "Perform", skill: "performance", base: sk.performance, dc: vs("will"), dcDomains: DOMAINS.saveDC("will"), traits: ["concentrate"], reach: 30, cfg }));
        cfg.after.perform = (fight, actor, t, degree) => {
            if (degree < (cfg.feats.has("focused-fascination") ? SUCCESS : CRITICAL_SUCCESS) || t.immuneTo.has(`fascinating:${actor.id}`)) return;
            t.immuneTo.add(`fascinating:${actor.id}`);
            addCondition(t, { slug: "fascinated", source: actor.id, feature: "Fascinating Performance", expiry: { of: actor.id, phase: "start", turns: 1 } });
        };
    }
    if (cfg.feats.has("vexing-tumble")) {
        // Vexing Tumble: a half Stride and one Acrobatics check against each enemy passed; a critical success leaves it
        // off-guard to you until the end of your turn, a success at least denies its reactions.
        out.push(bravadoAction({
            id: "vexing-tumble", feature: "Vexing Tumble", skill: "acrobatics", base: sk.acrobatics, dc: vs("reflex"), dcDomains: DOMAINS.saveDC("reflex"), cfg,
            effects: [[], [], [], [{ type: "condition", slug: "off-guard", duration: { turns: 1, phase: "end", of: "actor" } }]],
        }));
    }
    return out;
}

/** The fencer's mark, laid for the policy's look at a Strike. */
function withMarkNow(owner, target, fn) {
    const laid = layMark(owner, target);
    try {
        return fn();
    } finally {
        if (laid) liftMark(owner, target);
    }
}

/* ------------------------------------------------------------------------------------------------ */
/*  Finishers                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

/**
 * A finisher: a Strike with the finisher's precision dice in place of Precise Strike's flat damage, spending panache
 * and closing the turn to attacks. `rider(fight, actor, target, degree)` adds the finisher's own effect.
 */
function finisherAction(cfg, { id, feature, cost = 1, traits = [], rider = null, riderWorth = () => 0, pre = null, candidates = null, fortune = false }) {
    const base = cfg.finisherStrike;
    return {
        id, kind: "custom", cost, traits: ["attack", "finisher", ...traits], feature, finisher: true,
        candidates: candidates ?? ((fight, actor) => foesOf(fight, actor).filter((f) => withinReach(actor, f, cfg.finisherReach)).map((f) => ({ targets: [f] }))),
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const action = thrownTo(actor, t, variantFor(cfg, state.attacksMade, fortune));
            const ev = withMark(actor, t, () => scoreOf(fight, actor, { action, targets: [t] }, state));
            const { p } = strikeOutlook(fight, actor, action, t, { attacksMade: state.attacksMade });
            const confident = cfg.confidentOnFailure(id) ? p[1] * cfg.failureDamage : 0;
            const v = ev + confident + (p[2] + p[3]) * riderWorth(fight, actor, t, p);
            // A finisher ends the turn's attacks: with actions to spare and nothing struck yet, a Strike comes first.
            return state.actionsLeft >= 3 && state.attacksMade === 0 ? 0.5 * v : v + 0.5;
        },
        run: (fight, actor, choice) => {
            const m = stateOf(actor);
            let t = choice.targets[0];
            if (pre) t = pre(fight, actor, t);
            if (!t || !isUp(t) || !withinReach(actor, t, cfg.finisherReach)) return;
            m.fortune = fortune;
            losePanache(actor);
            m.finished = true;
            m.finisherTargets.add(t);
            const r = strike(fight, actor, { action: { ...thrownTo(actor, t, variantFor(cfg, actor.attacksMade, fortune)), feature }, targets: [t] });
            m.fortune = false;
            const degree = r?.degree ?? -1;
            finisherAfter(fight, actor, cfg, t, degree, id, rider);
        },
    };
}

/** A finisher at a foe out of melee reach is thrown (Flying Blade). */
const thrownTo = (actor, t, action) => (distance(actor, t) > 5 ? { ...action, reach: undefined, range: 10 } : action);

function variantFor(cfg, attacksMade, fortune) {
    // Combination Finisher: −4/−8 (agile −3/−6) for a finisher's Strike — an offsetting untyped bonus, MAP being untyped.
    const offset = cfg.feats.has("combination-finisher") ? (attacksMade >= 2 ? 2 : attacksMade === 1 ? 1 : 0) : 0;
    return { ...cfg.finisherStrike, attack: cfg.finisherStrike.attack + offset };
}

function finisherAfter(fight, actor, cfg, t, degree, id, rider) {
    if (degree === FAILURE && cfg.confidentOnFailure(id) && isUp(t)) {
        // Confident Finisher's failure: half the finisher precision (all of it with Precise Finisher), the weapon's type.
        const rolled = rollFormula(`${cfg.finisherDice}d6`, fight.rng);
        const amount = cfg.feats.has("precise-finisher") ? rolled : Math.floor(rolled / 2);
        dealDamage(fight, { actor, target: t, byType: new Map([[cfg.strike.type, amount]]), feature: "Confident Finisher" });
    }
    if (degree >= SUCCESS && isUp(t)) {
        exemplary(fight, actor, cfg, t);
        rider?.(fight, actor, t, degree);
    }
    if (cfg.feats.has("finishing-follow-through") && degree >= SUCCESS && !isUp(t)) gainPanache(fight, actor, cfg);
}

/** Exemplary Finisher (9th): the style's rider on a finisher that hits. */
function exemplary(fight, actor, cfg, t) {
    if (cfg.level < cfg.exemplaryLevel) return;
    const style = cfg.style;
    if (style === "braggart") t.immuneTo.delete(`demoralize:${actor.id}`);
    else if (style === "fencer") addCondition(t, { slug: "off-guard", source: actor.id, feature: "Exemplary Finisher", expiry: { of: actor.id, phase: "start", turns: 1 } });
    else if (style === "wit") addEffect(t, { slug: "exemplary-wit", feature: "Exemplary Finisher", modifiers: [{ domains: ["attack"], value: -2, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
    else if (style === "gymnast" && ["prone", "grabbed", "restrained"].some((s) => has(t, s))) {
        dealDamage(fight, { actor, target: t, byType: new Map([[cfg.strike.type, 2 * cfg.weaponDice]]), feature: "Exemplary Finisher" });
    }
    // battledancer's free Step and rascal's −10-foot Speed have nothing to bite on in the one-dimensional model.
}

function finishers(cfg) {
    const out = [finisherAction(cfg, { id: "confident-finisher", feature: "Confident Finisher" })];
    const took = (s) => cfg.feats.has(s);
    const until = (actor) => ({ of: actor.id, phase: "end", turns: 2 });
    if (took("unbalancing-finisher")) {
        out.push(finisherAction(cfg, {
            id: "unbalancing-finisher", feature: "Unbalancing Finisher",
            riderWorth: (fight, actor, t) => effectValue(fight, actor, t, { type: "condition", slug: "off-guard", duration: { turns: 2 } }),
            rider: (fight, actor, t) => addCondition(t, { slug: "off-guard", source: actor.id, feature: "Unbalancing Finisher", expiry: until(actor) }),
        }));
    }
    if (took("retreating-finisher")) out.push(finisherAction(cfg, { id: "retreating-finisher", feature: "Retreating Finisher" }));
    if (took("bleeding-finisher")) {
        out.push(finisherAction(cfg, {
            id: "bleeding-finisher", feature: "Bleeding Finisher",
            riderWorth: (fight, actor, t) => effectValue(fight, actor, t, { type: "persistent", formula: `${cfg.finisherDice}d6` }),
            rider: (fight, actor, t) => t.persistent.push({ formula: `${cfg.finisherDice}d6`, type: "bleed", source: actor.id, feature: "Bleeding Finisher" }),
        }));
    }
    if (took("stunning-finisher")) {
        const stun = { id: "stunning-finisher-save", feature: "Stunning Finisher", kind: "save", dc: "class", save: "fortitude", incapacitation: true, rank: Math.ceil(cfg.level / 2),
            effects: { failure: [{ type: "condition", slug: "stunned", value: 1 }], criticalFailure: [{ type: "condition", slug: "stunned", value: 3 }] } };
        out.push(finisherAction(cfg, {
            id: "stunning-finisher", feature: "Stunning Finisher",
            riderWorth: (fight, actor, t) => 0.35 * threatPerAction(fight, t),
            rider: (fight, actor, t) => saveAction(fight, actor, { action: stun, targets: [t] }),
        }));
    }
    if (took("targeting-finisher")) {
        out.push(finisherAction(cfg, {
            id: "targeting-finisher", feature: "Targeting Finisher",
            riderWorth: (fight, actor, t) => effectValue(fight, actor, t, { type: "condition", slug: "enfeebled", value: 2, duration: { turns: 2 } }),
            // The arm: enfeebled 2 until the end of your next turn (a critical hit's lingering enfeebled 1 is not played).
            rider: (fight, actor, t) => addCondition(t, { slug: "enfeebled", value: 2, source: actor.id, feature: "Targeting Finisher", expiry: until(actor) }),
        }));
    }
    if (took("stumbling-finisher")) {
        out.push(finisherAction(cfg, {
            id: "stumbling-finisher", feature: "Stumbling Finisher",
            riderWorth: (fight, actor, t) => effectValue(fight, actor, t, { type: "push", feet: 5 }),
            rider: (fight, actor, t, degree) => applyEffects(fight, actor, t, [{ type: "push", feet: degree === CRITICAL_SUCCESS ? 10 : 5 }], "Stumbling Finisher"),
        }));
    }
    if (took("mobile-finisher")) {
        out.push(finisherAction(cfg, {
            id: "mobile-finisher", feature: "Mobile Finisher",
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) > 5 && distance(actor, f) <= (actor.spec.speed ?? 25) + 5).map((f) => ({ targets: [f] })),
            pre: (fight, actor, t) => {
                stride(fight, actor, t, 5);
                return t;
            },
        }));
    }
    if (took("perfect-finisher")) out.push(finisherAction(cfg, { id: "perfect-finisher", feature: "Perfect Finisher", traits: ["fortune"], fortune: true }));
    if (took("revitalizing-finisher")) {
        const temp = Math.floor(cfg.level / 2);
        out.push(finisherAction(cfg, {
            id: "revitalizing-finisher", feature: "Revitalizing Finisher",
            riderWorth: (fight, actor) => 0.5 * temp * alliesOf(fight, actor).filter((a) => isUp(a) && distance(a, actor) <= 30).length,
            rider: (fight, actor) => {
                for (const a of alliesOf(fight, actor)) if (isUp(a) && distance(a, actor) <= 30) a.temp = Math.max(a.temp, temp);
            },
        }));
    }
    if (took("lethal-finisher")) out.push(lethalFinisher(cfg));
    if (took("illimitable-finisher")) {
        out.push({
            ...finisherAction(cfg, { id: "illimitable-finisher", feature: "Illimitable Finisher" }),
            traits: ["attack", "finisher", "flourish", "bravado"],
            run: (fight, actor, choice) => {
                // Step and a finisher that is bravado: a hit regains panache, and with it a second finisher in the action.
                let t = choice.targets[0];
                for (let i = 0; i < 2 && t && isUp(t) && isUp(actor); i++) {
                    if (!hasPanache(actor) && i > 0) break;
                    losePanache(actor);
                    stateOf(actor).finished = true;
                    const r = strike(fight, actor, { action: { ...variantFor(cfg, actor.attacksMade, false), feature: "Illimitable Finisher" }, targets: [t] });
                    finisherAfter(fight, actor, cfg, t, r?.degree ?? -1, "illimitable-finisher", null);
                    if ((r?.degree ?? 0) >= SUCCESS) gainPanache(fight, actor, cfg);
                    if (!isUp(t)) t = foesOf(fight, actor).find((f) => distance(actor, f) <= 5);
                }
            },
        });
    }
    return out;
}

/** Lethal Finisher (18th): a hit trades the finisher dice for a Fortitude save's precision damage. */
function lethalFinisher(cfg) {
    const action = finisherAction(cfg, { id: "lethal-finisher", feature: "Lethal Finisher", traits: ["death"] });
    const ladder = ["18d6", "12d6", "6d6", "6"];
    return {
        ...action,
        score: (fight, actor, cand, state) => action.score(fight, actor, cand, state) + 0.5 * 21 * 0.6,
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            if (!t || !isUp(t) || distance(actor, t) > 5) return;
            losePanache(actor);
            stateOf(actor).finished = true;
            // The Strike without the finisher dice, then the save's precision damage.
            const r = strike(fight, actor, { action: { ...cfg.plainNoPrecision, feature: "Lethal Finisher" }, targets: [t] });
            const degree = r?.degree ?? -1;
            if (degree >= SUCCESS && isUp(t)) {
                const save = { id: "lethal-finisher-save", feature: "Lethal Finisher", kind: "save", dc: "class", save: "fortitude", effects: {} };
                const [s] = saveAction(fight, actor, { action: save, targets: [t] });
                const d = Math.max(0, (s?.degree ?? 2) - (degree === CRITICAL_SUCCESS ? 1 : 0));
                if (isUp(t)) dealDamage(fight, { actor, target: t, byType: new Map([[cfg.strike.type, rollFormula(ladder[d], fight.rng)]]), feature: "Lethal Finisher" });
                exemplary(fight, actor, cfg, t);
            }
            finisherAfter(fight, actor, cfg, t, degree === FAILURE ? FAILURE : -1, "lethal-finisher", null);
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Other actions                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

function otherActions(cfg) {
    const out = [];
    if (cfg.feats.has("extravagant-parry")) {
        // +2 circumstance AC (a free hand beside the rapier) until the next turn starts; a miss against it gives panache.
        out.push({
            id: "extravagant-parry", kind: "buff", self: true, cost: 1, traits: ["swashbuckler"], feature: "Extravagant Parry",
            effect: { slug: "extravagant-parry", parry: true, modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }], duration: { turns: 1, phase: "start" } },
        });
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function swashPlugin(cfg) {
    const took = (s) => cfg.feats.has(s);
    const riposte = (fight, owner, foe, feature = "Opportune Riposte") => {
        if (!isUp(owner) || !isUp(foe)) return;
        const m = stateOf(owner);
        const far = distance(owner, foe) > 5;
        if (far && !took("impossible-riposte")) return;
        const extra = m.enemyExtra > 0 ? "enemyExtra" : m.riposteExtra > 0 ? "riposteExtra" : null;
        if (!extra && owner.reactionUsed) return;
        if (extra) m[extra] -= 1;
        else owner.reactionUsed = true;
        m.riposting = took("felicitous-riposte");
        const r = strike(fight, owner, { action: { ...cfg.strike, feature }, targets: [foe] }, { attacksMade: 0, reaction: true });
        m.riposting = false;
        if (cfg.level >= cfg.eternalLevel && r?.degree === FAILURE) finisherAfter(fight, owner, cfg, foe, FAILURE, "eternal", null);
    };
    return {
        id: `swashbuckler-${cfg.style}`,
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.swash = fresh();
                losePanache(owner);
            },
            turnStart: ({ fight, owner, actor }) => {
                const m = stateOf(owner);
                fight.current = actor;
                if (m.first === null) {
                    m.first = actor.id;
                    // Swaggering Initiative: first to act, panache.
                    if (actor === owner && took("swaggering-initiative")) gainPanache(fight, owner, cfg);
                }
                if (actor !== owner) {
                    if (actor.side !== owner.side && took("inexhaustible-countermoves")) m.enemyExtra = 1;
                    return;
                }
                m.finished = false;
                m.gainedThisTurn = false;
                m.lastFinisherTargets = m.finisherTargets;
                m.finisherTargets = new Set();
                m.riposteExtra = took("reflexive-riposte") ? 1 : 0;
                for (const [t, mk] of m.marks) if (--mk.turns < 0) m.marks.delete(t);
                // Even the Odds: flanked as the turn begins — panache until the end of the turn, once an encounter.
                if (took("even-the-odds") && !hasPanache(owner) && !owner.used.get("even-the-odds")) {
                    if (foesOf(fight, owner).some((f) => flankers(fight, f, owner).length)) {
                        owner.used.set("even-the-odds", 1);
                        addEffect(owner, { slug: "panache", feature: "Even the Odds", modifiers: [], expiry: { of: owner.id, phase: "end", turns: 1 } }, owner.id);
                    }
                }
                // Get Used to Disappointment: a free bravado Demoralize at a foe that failed against you last turn.
                if (took("get-used-to-disappointment")) {
                    const foe = foesOf(fight, owner).find((f) => m.failedAgainst.has(f.id) && distance(owner, f) <= 30 && !f.immuneTo.has(`demoralize:${owner.id}`));
                    if (foe) {
                        const r = rollCheck(fight, owner, { base: cfg.skills.intimidation, domains: DOMAINS.skill("intimidation"), target: foe, dcBase: 10 + foe.spec.saves.will, dcDomains: DOMAINS.saveDC("will"),
                            rollExtra: [{ slug: "stylish-combatant", value: cfg.stylish, type: "circumstance", source: null, domains: [] }] });
                        foe.immuneTo.add(`demoralize:${owner.id}`);
                        if (r.degree >= SUCCESS) {
                            gainPanache(fight, owner, cfg);
                            addCondition(foe, { slug: "frightened", value: r.degree === CRITICAL_SUCCESS ? 2 : 1, source: owner.id, feature: "Get Used to Disappointment" });
                        } else if (r.degree === FAILURE) gainPanache(fight, owner, cfg, { temporary: true });
                    }
                }
                m.failedAgainst = new Set();
                if (took("panache-paragon")) owner.actionsLeft += 1;
            },
            turnEnd: ({ fight, owner, actor }) => {
                const m = stateOf(owner);
                if (actor !== owner) {
                    if (actor.side !== owner.side) m.enemyExtra = 0;
                    // Antagonize: a creature it Demoralized stays frightened 1 until it acts against the swashbuckler.
                    if (took("antagonize") && actor.memory.antagonized === owner.id && !actor.memory.hitOut && isUp(actor) && !has(actor, "frightened")) {
                        addCondition(actor, { slug: "frightened", value: 1, source: owner.id, feature: "Antagonize" });
                    }
                    actor.memory.hitOut = false;
                    return;
                }
                for (const [t, mk] of m.marks) if (mk.uses !== Infinity) m.marks.delete(t);
                for (const c of fight.combatants) liftMark(owner, c);
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const m = stateOf(owner);
                if (actor === owner) {
                    const t = choice?.targets?.[0];
                    if (t && (action.kind === "strike" || action.finisher) && m.marks.has(t)) {
                        layMark(owner, t);
                        const mk = m.marks.get(t);
                        if (mk.uses !== Infinity && --mk.uses <= 0) m.marks.delete(t);
                    }
                    return;
                }
                if (actor.side === owner.side || !isUp(owner)) return;
                const targets = choice?.targets ?? [];
                if (!targets.includes(owner)) return;
                if (targets.includes(owner)) actor.memory.hitOut = true;
                // Charmed Life: +2 circumstance to the save, panache on a success.
                if (action.kind === "save" && took("charmed-life") && !owner.reactionUsed) {
                    owner.reactionUsed = true;
                    m.charmed = true;
                    addEffect(owner, { slug: "charmed-life", feature: "Charmed Life", modifiers: [{ domains: ["saving-throw"], value: 2, type: "circumstance" }] }, owner.id);
                }
                // Flashy Dodge: +2 circumstance AC against the attack, panache if it misses.
                if (action.kind === "strike" && took("flashy-dodge") && !owner.reactionUsed) {
                    owner.reactionUsed = true;
                    m.dodging = true;
                    addEffect(owner, { slug: "flashy-dodge", feature: "Flashy Dodge", modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }] }, owner.id);
                }
            },
            actionEnd: ({ owner, actor, choice }) => {
                const m = stateOf(owner);
                if (actor === owner) {
                    const t = choice?.targets?.[0];
                    if (t) liftMark(owner, t);
                    return;
                }
                owner.effects = owner.effects.filter((e) => e.slug !== "charmed-life" && e.slug !== "flashy-dodge");
                m.charmed = false;
                m.dodging = false;
            },
            rollRolled: ({ fight, owner, actor, roller, rolled, kind, degreeAt }) => {
                const m = stateOf(owner);
                // Fortune: Perfect Finisher, Felicitous Riposte, Derring-Do (bravado with panache), Incredible Luck.
                const twice = (actor === owner && kind === "strike" && (m.fortune || m.riposting))
                    || (actor === owner && kind === "check" && m.bravadoRoll && took("derring-do") && hasPanache(owner))
                    || (roller === owner && kind === "save" && m.charmed && took("incredible-luck-swashbuckler"));
                if (twice) rolled.die = Math.max(rolled.die, fight.rng.die(20));
                // Keen Flair: a 19 that hits with a master weapon is a critical hit.
                if (actor === owner && kind === "strike" && cfg.keenFlair && rolled.die === 19 && degreeAt(19) === SUCCESS) rolled.die = 20;
            },
            rollJudged: ({ fight, owner, roller, degree }) => {
                const m = stateOf(owner);
                if (roller === owner && m.charmed && degree >= SUCCESS) gainPanache(fight, owner, cfg, { temporary: true });
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                const m = stateOf(owner);
                if (actor === owner) {
                    // Weapon expertise's critical specialization (sword): off-guard until the start of your next turn.
                    if (degree === CRITICAL_SUCCESS && cfg.critSpec && isUp(target) && !isRanged(action)) {
                        addCondition(target, { slug: "off-guard", source: owner.id, feature: "critical specialization", expiry: { of: owner.id, phase: "start", turns: 1 } });
                    }
                    return;
                }
                if (target !== owner || actor.side === owner.side) return;
                if (degree <= FAILURE) m.failedAgainst.add(actor.id);
                if (m.dodging && degree <= FAILURE) gainPanache(fight, owner, cfg, { temporary: true });
                if (degree === 0 && took("elegant-buckler") && owner.effects.some((e) => e.buckler)) gainPanache(fight, owner, cfg, { temporary: true });
                if (degree <= FAILURE && owner.effects.some((e) => e.parry)) gainPanache(fight, owner, cfg, { temporary: true });
                // Opportune Riposte: a critical failure in reach; Parry and Riposte: any failure, after a finisher hit it.
                const parried = took("parry-and-riposte") && degree === FAILURE && m.lastFinisherTargets.has(actor) && owner.effects.some((e) => e.parry);
                if (cfg.level >= cfg.riposteLevel && (degree === 0 || parried)) riposte(fight, owner, actor);
            },
            beforeDamage: ({ fight, owner, actor, target, hit, crit }) => {
                // Deadly Grace: the rapier's deadly dice doubled on a critical hit.
                if (actor === owner && crit && took("deadly-grace") && cfg.deadlyDice) {
                    let extra = 0;
                    for (let i = 0; i < cfg.deadlyDice; i++) extra += fight.rng.die(8);
                    hit.amount += extra;
                }
                // Cheat Death: stay at 1 Hit Point with panache, doomed 1 more.
                if (target === owner && actor && took("cheat-death") && !owner.reactionUsed && hit.amount >= owner.hp + owner.temp && isUp(owner)) {
                    owner.reactionUsed = true;
                    const kept = hit.amount - (owner.hp + owner.temp - 1);
                    hit.amount -= kept;
                    fight.telemetry.add(owner.seat, "mitigated", kept, "Cheat Death");
                    owner.conditions.set("doomed", { slug: "doomed", value: valueOf(owner, "doomed") + 1, source: null, expiry: null });
                    gainPanache(fight, owner, cfg);
                }
            },
            died: ({ fight, owner, actor }) => {
                // You're Next: Demoralize another creature with +2 when you drop one.
                if (actor !== owner || !took("youre-next") || owner.reactionUsed || !isUp(owner)) return;
                const foe = foesOf(fight, owner).find((f) => distance(owner, f) <= 60 && !f.immuneTo.has(`demoralize:${owner.id}`));
                if (!foe) return;
                owner.reactionUsed = true;
                const r = rollCheck(fight, owner, { base: cfg.skills.intimidation, domains: DOMAINS.skill("intimidation"), target: foe, dcBase: 10 + foe.spec.saves.will, dcDomains: DOMAINS.saveDC("will"),
                    rollExtra: [{ slug: "youre-next", value: 2, type: "circumstance", source: null, domains: [] }] });
                foe.immuneTo.add(`demoralize:${owner.id}`);
                if (r.degree >= SUCCESS) addCondition(foe, { slug: "frightened", value: r.degree === CRITICAL_SUCCESS ? 2 : 1, source: owner.id, feature: "You're Next" });
            },
            check: ({ owner, actor, target, action, degree }) => {
                if (actor === owner && action.id === "demoralize" && degree >= SUCCESS && took("antagonize")) target.memory.antagonized = owner.id;
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

const LEVEL = {
    riposte: featureLevel(CLS, /^Opportune Riposte/) ?? 3,
    exemplary: featureLevel(CLS, /^Exemplary Finisher/) ?? 9,
    expertise: featureLevel(CLS, /^Swashbuckler Expertise/) ?? 9,
    keenFlair: featureLevel(CLS, /^Keen Flair/) ?? 15,
    eternal: featureLevel(CLS, /^Eternal Confidence/) ?? 19,
    weaponExpertise: featureLevel(CLS, /^Weapon Expertise/) ?? 5,
};

/** What swashbuckler/extras.mjs takes from here. */
const KIT = { stateOf, hasPanache, gainPanache, losePanache, panacheGain, bravadoAction, finisherAfter, variantFor, layMark, liftMark };

export function featsOf(style, level, picks = {}) {
    const line = DEFAULTS[style] ?? DEFAULTS.braggart;
    const out = new Set();
    for (const l of Object.keys(FEATS).map(Number)) {
        if (l > level) continue;
        const pick = picks[l] ?? line[l];
        if (pick && pick !== "none" && (!NEEDS[pick] || NEEDS[pick](out, picks[0]))) out.add(pick);
    }
    return out;
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = CLS } = {}) {
    const style = STYLES.includes(subclass) ? subclass : meta.defaultSubclass;
    const feats = featsOf(style, level, picks);
    const attributes = style === "gymnast" ? ATTRIBUTES.gymnast : style === "rascal" ? ATTRIBUTES.rascal : ATTRIBUTES.charisma;
    const dex = at({ 1: 4, 10: 5, 17: 6, 20: 7 }, level);
    const armor = bestArmor(LIGHT, dex);
    const c = chassisFor(CLS, { level, key: "dex", attributes, armor: { category: armor.category, item: armor.item, dexCap: armor.dexCap }, weapon: { category: "martial" } });

    const steps = [5, 9, 13, 17].filter((l) => level >= l).length;
    const preciseFlat = 2 + steps;
    const finisherDice = 2 + steps;
    const W = WEAPONS[picks[0]] ?? RAPIER;
    const buckler = picks[0] === "buckler";
    const strike = weaponStrike(c, { ...W, attribute: "dex", damageAttribute: "str", extra: [{ formula: String(preciseFlat), type: W.type, precision: true }] });
    // The thrown Build fights with a returning dagger: in melee as any finesse weapon, and thrown 10 feet. Flying Blade (1st) puts Precise Strike on the throws in that range, finishers too.
    const throwing = picks[0] === "thrown";
    const flying = throwing && feats.has("flying-blade");
    const dagger = throwing ? weaponStrike(c, { ...W, range: 10, attribute: "dex", damageAttribute: "str", ...(flying ? { extra: [{ formula: String(preciseFlat), type: W.type, precision: true }] } : {}) }) : null;
    const finisherStrike = weaponStrike(c, { ...W, attribute: "dex", damageAttribute: "str", extra: [{ formula: `${finisherDice}d6`, type: W.type, precision: true }] });
    const plainNoPrecision = weaponStrike(c, { ...W, attribute: "dex", damageAttribute: "str" });
    const weaponDice = Number(strike.damage.match(/^(\d+)d/)[1]);

    const rank = primarySkill(level);
    // A skill a feat asks for is trained, and kept up as a second one.
    const lent = (...slugs) => (slugs.some((s) => feats.has(s)) ? secondarySkill(level) : 0);
    const skills = {
        acrobatics: skillModifier(c.attr.dex, rank, level),
        intimidation: skillModifier(c.attr.cha, style === "braggart" ? rank : secondarySkill(level), level),
        deception: skillModifier(c.attr.cha, style === "fencer" ? rank : lent("distracting-toss"), level),
        diplomacy: skillModifier(c.attr.cha, style === "wit" ? rank : lent("one-for-all"), level),
        performance: skillModifier(c.attr.cha, style === "battledancer" ? rank : lent("leading-dance", "enjoy-the-show"), level),
        athletics: skillModifier(c.attr.str, style === "gymnast" ? rank : lent("disarming-flair", "dastardly-dash", "switcheroo", "flamboyant-leap"), level),
        thievery: skillModifier(c.attr.dex, style === "rascal" ? rank : 0, level),
    };
    const cfg = {
        finisherReach: flying ? 10 : 5,
        level, style, feats, skills, strike, finisherStrike, plainNoPrecision, finisherDice, weaponDice,
        cha: c.attr.cha,
        stylish: level >= LEVEL.expertise ? 2 : 1,
        failureDamage: (feats.has("precise-finisher") ? 1 : 0.5) * finisherDice * 3.5,
        confidentOnFailure: (id) => id === "confident-finisher" || level >= LEVEL.eternal,
        agileManeuvers: feats.has("agile-maneuvers"),
        critSpec: level >= LEVEL.weaponExpertise,
        keenFlair: level >= LEVEL.keenFlair,
        deadlyDice: weaponDice >= 4 ? 3 : weaponDice >= 3 ? 2 : 1,
        exemplaryLevel: LEVEL.exemplary, riposteLevel: LEVEL.riposte, eternalLevel: LEVEL.eternal,
        after: {}, dagger, diplomacyRank: style === "wit" ? rank : secondarySkill(level),
        offFinisher: picks[0] === "pair" ? weaponStrike(c, { ...MAIN_GAUCHE, attribute: "dex", damageAttribute: "str", extra: [{ formula: `${finisherDice}d6`, type: "piercing", precision: true }] }) : null,
    };
    const throws = dagger ? [{ ...dagger, id: "thrown-dagger" }] : [];
    // twirling-throw.json (4th, 1 action): a throw with no penalty in the second and third range increments, where Precise Strike does not reach.
    if (dagger && feats.has("twirling-throw")) {
        const far = { ...weaponStrike(c, { ...W, range: 30, attribute: "dex", damageAttribute: "str" }), id: "twirling-throw", feature: "twirling-throw" };
        throws.push({
            id: "twirling-throw", kind: "custom", cost: 1, traits: ["attack"], feature: "twirling-throw",
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) > 10 && distance(actor, f) <= 30).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: far, targets: cand.targets }, state),
            run: (fight, actor, choice) => strikeRun(fight, actor, { action: far, targets: choice.targets }),
        });
    }
    // A raised buckler (+1 circumstance AC; elegant-buckler.json, 1st: +2, and a critical miss against it gives panache) for an action a round, or, in Buckler Dance (10th, stance), for the fight.
    const bucklerActions = [];
    if (buckler) {
        const raised = (extra) => ({ slug: "buckler", buckler: true, modifiers: [{ domains: ["ac"], value: feats.has("elegant-buckler") ? 2 : 1, type: "circumstance" }], ...extra });
        bucklerActions.push({ id: "raise-buckler", kind: "buff", self: true, cost: 1, traits: [], feature: feats.has("elegant-buckler") ? "elegant-buckler" : "raise-buckler", effect: raised({ duration: { turns: 1, phase: "start" } }) });
        if (feats.has("buckler-dance")) bucklerActions.push({ id: "buckler-dance", kind: "buff", self: true, cost: 1, traits: ["stance"], feature: "buckler-dance", effect: raised({ duration: { turns: 100, phase: "start" } }) });
    }
    // Focused Fascination is the battledancer's: it makes a success fascinate, which the engine does not read.
    const actions = [strike, ...styleActions(cfg), ...finishers(cfg), ...otherActions(cfg)];
    actions.push(...extraActions(KIT, cfg, { actions }));

    // Vivacious Speed without panache: half its status bonus, rounded down to 5 feet.
    const bonus = level >= 3 ? 10 + 5 * [7, 11, 15, 19].filter((l) => level >= l).length : 5;
    const speed = 25 + Math.floor(bonus / 2 / 5) * 5;
    return {
        id: seat, name: "Swashbuckler", side: "party", level,
        hp: c.hp, ac: c.ac, speed, perception: c.perception, saves: c.saves, classDC: c.classDC,
        attributes: c.attr, skills,
        saveAdjustments: saveAdjustmentsAt(CLS, level),
        reactions: feats.has("reactive-strike") ? ["reactive-strike"] : [],
        actions: [...actions, ...throws, ...bucklerActions],
        plugins: [swashPlugin(cfg), ...extraPlugins(KIT, cfg)],
        ...(feats.has("after-you") ? { goesLast: true } : {}),
        policy: {
            score: (cand, { fight, actor, state }) => {
                const a = cand.action;
                const m = stateOf(actor);
                // After a finisher, no action with the attack trait this turn.
                if (m.finished && traitsOf(a).has("attack")) return 0;
                if (a.finisher && !hasPanache(actor)) return 0;
                if (a.kind === "strike") {
                    const t = cand.targets[0];
                    return withMark(actor, t, () => scoreOf(fight, actor, cand, state ?? actor));
                }
                return undefined;
            },
        },
        coverage: coverageOf(meta, [...classFeatureSlugs(CLS, level), style, ...feats]),
        notes: { style, armor: armor.name, weapon: RAPIER.id, preciseStrike: preciseFlat, finisher: `${finisherDice}d6`, feats: [...feats] },
    };
}
