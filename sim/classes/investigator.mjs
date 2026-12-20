/**
 * Investigator (Player Core 2): an Intelligence striker who Devises a Stratagem — rolls the d20 first, then strikes
 * with it, Intelligence to hit and Strategic Strike's precision dice. One spec per methodology: alchemical sciences,
 * empiricism, forensic medicine, interrogation, and the Palatine Detective class archetype (esoterica).
 *
 * Every number is read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) or the Paizo snapshot:
 *
 * - **Chassis** (snapshot): 8 Hit Points, Intelligence key; weapons trained → expert 5 → master 13; light armor
 *   trained → expert 13 → master 19; Perception expert → master 7 → legendary 13; Will expert → master 11 → legendary
 *   17, Reflex expert → master 15, Fortitude trained → expert 9; Dogged Will (11), Savvy Reflexes (15), Greater Dogged
 *   Will (17) as save adjustments; Weapon Specialization 7, greater 15.
 * - **Devise a Stratagem** (`actions/class/investigator/devise-a-stratagem.json`): one action, once a round; roll a d20
 *   now and use it for the first Strike at the chosen creature before your next turn, with Intelligence instead of
 *   Strength or Dexterity (a ranged weapon, or an agile or finesse melee one). The die is rolled into the plugin's
 *   memory and substituted at the `rollRolled` event, so the policy scores that Strike against a known face.
 * - **Strategic Strike** (`class-features/strategic-strike.json`): such a Strike +1d6 precision; +1d6 at 5, 9, 13, 17.
 * - Methodologies (`class-features/*-methodology.json`, `palatine-detective.json`):
 *     alchemical sciences  versatile vials equal to Intelligence a day; Quick Tincture (`actions/…/quick-tincture.json`)
 *                          makes an Elixir of Life (`equipment/elixir-of-life-*.json`: minor 1d6, lesser 3d6+6 at 5,
 *                          moderate 5d6+12 at 9, greater 7d6+18 at 13, major 8d6+21 at 15, true 10d6+27 at 19), drunk
 *                          with a second action
 *     empiricism           an Intelligence skill and Expeditious Inspection: nothing a fight reads
 *     forensic medicine    Battle Medicine (Medicine at DC 15/20/30/40 by rank, 2d8 / 4d8 + 0/10/30/50, + level), each
 *                          creature once a day (immune an hour, longer than the benchmark day); Treat Wounds at rests
 *     interrogation        Pointed Question (`actions/…/pointed-question.json`: Diplomacy against Will DC, success: the
 *                          target is off-guard to your Devise a Stratagem Strike this turn; immune an hour)
 *     palatine detective   a divine and an occult cantrip, Intelligence, trained: `telekinetic-projectile`; Palatine
 *                          Detective Dedication takes the 2nd-level class feat
 *
 * Weapon: `equipment/shortbow.json` (d6 piercing, deadly d10, range 60, reload 0) — the guides' pick — and the gear
 * Slot `0`'s alternative, a rapier (`equipment/rapier.json`, d6, deadly d8, finesse). Studded leather armor.
 *
 * Approximations and gaps:
 * - Known Weaknesses' +1 to allies' next attack is read as −1 circumstance to the subject's AC until the start of the
 *   next turn (everyone's attacks, the investigator's too). Connect the Dots' bonus is on the ally's attacks, not only
 *   against the creature.
 * - Pursue a Lead, Clue In and every investigation-bound benefit are Inert: no benchmark fight is an investigation.
 *
 * Sources for the Default lines (summarised; their ratings, not their words):
 *   [GM]   GazeboMimic's investigator guide (Player Core 2), https://docs.google.com/document/d/1uamjFPi0PDc3jfm8aQGbDv4tqQ-6xFXP
 *          — Alchemical Sciences the best methodology, Palatine Detective close, Forensic Medicine and Interrogation
 *          middling, Empiricism last; the shortbow for most; Known Weaknesses (1), Shared Stratagem (2), Alchemical
 *          Discoveries (4, alchemical sciences), Defensive Stratagem (8), Suspect of Opportunity (10), Share Tincture or
 *          Just as Planned (12), Didactic Strike (16), Trickster's Ace (18), Just the Facts (20).
 *   [RB-I] RPGBOT (legacy), https://rpgbot.net/p2/characters/classes/investigator/ — Alchemical Sciences first too;
 *          dissent: Interrogation the weakest, Known Weaknesses only modest, crossbow or rapier.
 *   [PZ-I] Paizo forums, https://paizo.com/threads/rzs5owr4 — the remaster smoother, not stronger; still behind the rogue.
 *   [AoN]  https://2e.aonprd.com/Methodologies.aspx, https://2e.aonprd.com/Archetypes.aspx?ID=306
 */
import { at, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, has, removeCondition } from "../rules/conditions.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS, judge } from "../rules/degree.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { dealDamage, heal, strike, traitsOf } from "../engine/actions.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, withinReach } from "../engine/state.mjs";
import { effectValue, pressureOn, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import {
    PERCEPTION_DC, cantripRank, checkOddsOf, chassisFor, classFeatureSlugs, coverageOf, featureLevel, primarySkill, rollCheck,
    saveAdjustmentsAt, secondarySkill, skillModifier, spell, treatWounds,
} from "./paizo.mjs";

const CLS = "investigator";
const METHODS = ["alchemical-sciences", "empiricism", "forensic-medicine", "interrogation", "palatine-detective"];
const FEATURE = {
    "alchemical-sciences": "alchemical-sciences-methodology", empiricism: "empiricism-methodology",
    "forensic-medicine": "forensic-medicine-methodology", interrogation: "interrogation-methodology", "palatine-detective": "palatine-detective",
};

// Re-picked from the Swaps for Band v4 (#207): 4 Person of Interest and 10 Ongoing Strategy, over Detective's Readiness and Suspect of Opportunity.
const COMMON = { 1: "known-weaknesses", 2: "shared-stratagem", 4: "person-of-interest", 6: "predictive-purchase-investigator", 8: "defensive-stratagem", 10: "ongoing-strategy", 12: "just-as-planned", 14: "sense-the-unseen", 16: "didactic-strike", 18: "tricksters-ace", 20: "just-the-facts" };
const DEFAULTS = {
    "alchemical-sciences": { ...COMMON, 4: "alchemical-discoveries", 12: "share-tincture" },
    empiricism: { ...COMMON },
    "forensic-medicine": { ...COMMON },
    interrogation: { ...COMMON, 12: "make-em-sweat" },
    "palatine-detective": { ...COMMON, 2: "palatine-detective-dedication" },
};

const FEATS = {
    1: ["known-weaknesses"],
    2: ["shared-stratagem", "certain-stratagem", "person-of-interest"],
    4: ["alchemical-discoveries", "scalpels-point"],
    6: ["connect-the-dots"],
    8: ["defensive-stratagem"],
    10: ["suspect-of-opportunity", "ongoing-strategy"],
    12: ["just-as-planned", "share-tincture", "make-em-sweat", "surgical-shock", "foresee-danger"],
    16: ["didactic-strike"],
};
const PICKS = { 4: ["detectives-readiness"], 6: ["predictive-purchase-investigator"], 14: ["sense-the-unseen"], 18: ["tricksters-ace"], 20: ["just-the-facts"] };

const slots = { 0: ["shortbow", "rapier"] };
for (const level of [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]) {
    const def = COMMON[level];
    const list = [...(FEATS[level] ?? []), ...(PICKS[level] ?? [])];
    slots[level] = [def, ...list.filter((s) => s !== def)];
}

const inert = (reason) => ({ status: "inert", reason });
const unmodelled = (reason) => ({ status: "unmodelled", reason });
const INVESTIGATION = "no benchmark fight is one of the investigator's investigations";

export const meta = {
    id: CLS,
    name: "Investigator",
    catalogue: { class: CLS },
    subclasses: METHODS,
    defaultSubclass: "interrogation",
    slots,
    handles: [
        "strategic-bypass",
        ...Object.values(FEATS).flat(), ...Object.values(FEATURE),
        "methodology", "devise-a-stratagem", "strategic-strike", "weapon-expertise", "perception-mastery", "weapon-specialization",
        "fortitude-expertise", "investigator-expertise", "perception-legend", "martial-weapon-mastery", "light-armor-expertise",
        "greater-weapon-specialization", "light-armor-mastery",
    ],
    partial: {
        "known-weaknesses": "the allies' +1 is read as −1 to the subject's AC until the next turn",
        "connect-the-dots": "the ally's bonus is not limited to the creature",
        "palatine-detective": "only one cantrip, at trained proficiency, is cast",
        "didactic-strike": "the 2d6 precision is not doubled on a critical hit",
        "suspect-of-opportunity": "Person of Interest's free Devise a Stratagem against the creature, once an encounter",
    },
    marks: {
        "eliminate-red-herrings": inert(INVESTIGATION),
        "flexible-studies": inert("a skill for the day"),
        "takedown-expert": inert("the Default line uses no club, and nonlethal changes nothing"),
        "thats-odd": inert("exploration"),
        "underworld-investigator": inert("skills"),
        "trap-finder": inert("no benchmark fight has traps"),
        "on-the-case": inert(INVESTIGATION),
        "athletic-strategist": unmodelled("a substituted roll for a maneuver is not played"),
        "exploit-blunder": unmodelled("a Step after a failed Strike changes little on the grid and is not played"),
        "personalized-poisoning": inert("poisons are not used"),
        "solid-lead": inert(INVESTIGATION),
        "keen-recollection": inert("Recall Knowledge outside Known Weaknesses is not played"),
        "skillful-lessons": inert("skill feats"),
        "detectives-readiness": inert(INVESTIGATION),
        "lie-detector": inert("social"),
        "ongoing-investigation": inert("exploration"),
        "strategic-assessment": inert("information the greedy policy has anyway"),
        "deadly-casework": inert(INVESTIGATION),
        "predictive-purchase-investigator": inert("buying an item later changes nothing in a benchmark fight"),
        "thorough-research": inert("Recall Knowledge information"),
        "clue-them-all-in": inert(INVESTIGATION),
        whodunnit: inert(INVESTIGATION),
        "blind-fight": unmodelled("not played: «no benchmark creature is concealed or hidden» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)"),
        "just-one-more-thing": unmodelled("needs a failed Feint, Request or Demoralize"),
        "deductive-improvisation": inert("skills"),
        "empiricists-eye": unmodelled("Point Out is not modelled"),
        "reason-rapidly": inert("Recall Knowledge information"),
        "forensic-countermeasures": inert("downtime"),
        "plot-the-future": inert("downtime"),
        "sense-the-unseen": unmodelled("not played: «no benchmark creature is undetected» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)"),
        "implausible-purchase-investigator": inert("buying an item later changes nothing in a benchmark fight"),
        "reconstruct-the-scene": inert(INVESTIGATION),
        "deduce-habits": inert("downtime"),
        "lead-investigator": inert(INVESTIGATION),
        "tricksters-ace": unmodelled("a contingency spell chosen each day is not modelled"),
        "everyones-a-suspect": inert(INVESTIGATION),
        "just-the-facts": unmodelled("Recall Knowledge's benefits are not modelled"),
        "master-detective": { status: "modelled" },
        "dogged-will": { status: "modelled" },
        "savvy-reflexes": { status: "modelled" },
        "greater-dogged-will": { status: "modelled" },
        "greater-resolve": { status: "modelled" },
    },
};

/* ------------------------------------------------------------------------------------------------ */
/*  Gear                                                                                             */
/* ------------------------------------------------------------------------------------------------ */

const WEAPONS = {
    // equipment/shortbow.json: martial bow, 1d6 piercing, deadly d10, range 60, reload 0.
    shortbow: { id: "shortbow", die: "d6", type: "piercing", traits: ["ranged", "deadly-d10"], range: 60, damageAttribute: null },
    // equipment/rapier.json: martial, 1d6 piercing, deadly d8, disarm, finesse.
    rapier: { id: "rapier", die: "d6", type: "piercing", traits: ["deadly-d8", "disarm", "finesse"], damageAttribute: "str" },
};
// equipment/studded-leather-armor.json: +2 AC, Dexterity cap +3.
const ARMOR = { name: "studded leather armor", category: "light", item: 2, dexCap: 3 };
const ELIXIR = [[1, "1d6"], [5, "3d6+6"], [9, "5d6+12"], [13, "7d6+18"], [15, "8d6+21"], [19, "10d6+27"]];

/** src/module/dc.ts `dcByLevel`: the DC to identify a creature of a level (Known Weaknesses' Recall Knowledge). */
const DC_BY_LEVEL = [13, 14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
const levelDC = (level) => DC_BY_LEVEL[Math.max(-1, Math.min(25, level)) + 1];

/* ------------------------------------------------------------------------------------------------ */
/*  State                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

function stateOf(owner) {
    return (owner.memory.inv ??= fresh());
}

function fresh() {
    return { stored: null, target: null, devisedRound: -1, poi: null, substituted: false, sharedFor: null, defensive: null, pointed: new Set(), aided: new Set() };
}

/** The degree the stored die gives a Strike at `target`, with every modifier now in force. */
function storedOutcome(fight, actor, action, target, state, die) {
    const o = strikeOutlook(fight, actor, action, target, { attacksMade: state.attacksMade });
    const degree = judge(die, o.modifier, o.dc);
    return { degree, damage: o.damage };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Devise a Stratagem                                                                               */
/* ------------------------------------------------------------------------------------------------ */

function deviseAction(cfg) {
    return {
        id: "devise-a-stratagem", kind: "custom", cost: 1, traits: ["concentrate", "investigator"], feature: "Devise a Stratagem",
        candidates: (fight, actor) => {
            const m = stateOf(actor);
            if (m.devisedRound === fight.round) return [];
            return foesOf(fight, actor).filter((f) => inReachOf(actor, cfg.strat, f)).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => {
            if (state.actionsLeft < 2 && !(stateOf(actor).poi === cand.targets[0])) return 0;
            const t = cand.targets[0];
            // The Strike it enables, less the Strike it pushes off the end of the turn (the third, at the worst MAP).
            const strat = scoreOf(fight, actor, { action: cfg.strat, targets: [t] }, state);
            const dropped = scoreOf(fight, actor, { action: cfg.plain, targets: [t] }, { ...state, attacksMade: Math.min(2, state.attacksMade + state.actionsLeft - 1) });
            const free = stateOf(actor).poi === t;
            return free ? strat : Math.max(0.05, strat - dropped + 0.2 * (cfg.feats.has("known-weaknesses") ? threatPerAction(fight, actor) : 0));
        },
        run: (fight, actor, choice) => devise(fight, actor, cfg, choice.targets[0]),
    };
}

function devise(fight, actor, cfg, t) {
    const m = stateOf(actor);
    m.devisedRound = fight.round;
    let die = fight.rng.die(20);
    // Just as Planned: once an hour (once a benchmark day), the d20 rolled twice, the higher kept.
    if (cfg.feats.has("just-as-planned") && !actor.dayUsed.get("just-as-planned") && die < 11) {
        actor.dayUsed.set("just-as-planned", 1);
        die = Math.max(die, fight.rng.die(20));
    }
    // Known Weaknesses: a Recall Knowledge as part of the action; a critical success tells the allies the weakness.
    if (cfg.feats.has("known-weaknesses")) {
        const r = rollCheck(fight, actor, { base: cfg.recall, domains: DOMAINS.skill("society"), dcBase: levelDC(t.level) });
        if (r.degree === CRITICAL_SUCCESS) addEffect(t, { slug: "known-weaknesses", feature: "Known Weaknesses", modifiers: [{ domains: ["ac"], value: -1, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
    }
    // The attack stratagem, unless the die misses and a defensive stratagem is known.
    const deg = storedOutcome(fight, actor, cfg.strat, t, actor, die).degree;
    if (deg <= FAILURE && cfg.feats.has("defensive-stratagem")) {
        m.stored = null;
        m.defensive = t;
        addEffect(actor, { slug: "defensive-stratagem", feature: "Defensive Stratagem", modifiers: [{ domains: ["ac", "saving-throw"], value: 1, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
        return;
    }
    m.stored = die;
    m.target = t;
}

function inReachOf(actor, action, f) {
    return isRanged(action) ? distance(actor, f) <= (action.range ?? 30) * 2 : withinReach(actor, f, action.reach ?? 5);
}

/** The Strike with the stratagem's die: Intelligence to hit, Strategic Strike's dice. */
function stratagemStrike(cfg) {
    return {
        id: "stratagem-strike", kind: "custom", cost: 1, traits: ["attack", ...(isRanged(cfg.strat) ? ["ranged"] : [])], feature: "Strategic Strike",
        candidates: (fight, actor) => {
            const m = stateOf(actor);
            return m.stored && m.target && isUp(m.target) && inReachOf(actor, cfg.strat, m.target) ? [{ targets: [m.target] }] : [];
        },
        score: (fight, actor, cand, state) => {
            const m = stateOf(actor);
            const t = cand.targets[0];
            const { degree, damage } = storedOutcome(fight, actor, cfg.strat, t, state, m.stored);
            const cap = t.hp + t.temp;
            let v = Math.min(cap, damage[degree]);
            if (degree <= FAILURE && cfg.feats.has("certain-stratagem")) v += Math.min(cap, cfg.stratDice * 1.75);
            if (degree >= SUCCESS && (cfg.feats.has("shared-stratagem") || cfg.feats.has("didactic-strike"))) v += effectValue(fight, actor, t, { type: "condition", slug: "off-guard", duration: { turns: 1 } });
            if (damage[degree] >= cap) v += threatPerAction(fight, t);
            return v + 0.5;
        },
        run: (fight, actor, choice) => {
            const m = stateOf(actor);
            const t = choice.targets[0];
            m.substituted = true;
            // strategic-bypass.json (14th): a Strike with the stratagem's substituted roll ignores Intelligence-modifier resistance against each resistance.
            const r = strike(fight, actor, { action: { ...cfg.strat, feature: "Strategic Strike", ...(cfg.feats.has("strategic-bypass") ? { ignoresResistance: [{ amount: cfg.int, types: "all" }] } : {}) }, targets: [t] });
            m.substituted = false;
            m.stored = null;
            const degree = r?.degree ?? -1;
            if (degree >= 0 && degree <= FAILURE && cfg.feats.has("certain-stratagem") && isUp(t)) {
                dealDamage(fight, { actor, target: t, byType: new Map([[cfg.strat.type, Math.floor(rollFormula(`${cfg.stratDice}d6`, fight.rng) / 2)]]), feature: "Certain Stratagem" });
            }
            if (degree === CRITICAL_SUCCESS && cfg.feats.has("scalpels-point") && isUp(t)) t.persistent.push({ formula: "1d6", type: "bleed", source: actor.id, feature: "Scalpel's Point" });
            if (degree >= SUCCESS && isUp(t)) {
                if (cfg.feats.has("didactic-strike")) m.sharedFor = { target: t, allies: "all", used: new Set() };
                else if (cfg.feats.has("shared-stratagem")) m.sharedFor = { target: t, allies: "one", used: new Set() };
            }
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Methodology and feat actions                                                                     */
/* ------------------------------------------------------------------------------------------------ */

function otherActions(cfg) {
    const out = [];
    const took = (s) => cfg.feats.has(s);
    if (cfg.method === "alchemical-sciences") {
        // Quick Tincture an Elixir of Life and drink it (or, with Share Tincture, pass it to an ally): two actions.
        const formula = at(ELIXIR, cfg.level, "1d6");
        out.push({
            id: "quick-tincture", kind: "custom", cost: 2, traits: ["manipulate"], feature: "Quick Tincture", frequency: { per: "day", max: cfg.vials },
            candidates: (fight, actor) => alliesOf(fight, actor).filter((a) => isUp(a) && a.hp < 0.5 * a.maxHp && (a === actor || (took("share-tincture") && distance(a, actor) <= 30))).map((a) => ({ targets: [a] })),
            score: (fight, actor, cand) => {
                const t = cand.targets[0];
                return Math.min(averageOf(formula), t.maxHp - t.hp) * (t.hp < 0.3 * t.maxHp ? 1.3 : 0.6);
            },
            run: (fight, actor, choice) => heal(fight, actor, choice.targets[0], rollFormula(formula, fight.rng), "Quick Tincture"),
        });
    }
    if (cfg.method === "forensic-medicine") {
        // Battle Medicine: one action; each creature once a benchmark day.
        const { modifier, dc, bonus } = cfg.medicine;
        out.push({
            id: "battle-medicine", kind: "custom", cost: 1, traits: ["healing", "manipulate"], feature: "Battle Medicine",
            candidates: (fight, actor) => alliesOf(fight, actor).filter((a) => !a.dead && a.hp < 0.6 * a.maxHp && distance(a, actor) <= 5 && !a.dayUsed.get(`battle-medicine:${actor.id}`)).map((a) => ({ targets: [a] })),
            score: (fight, actor, cand) => {
                const t = cand.targets[0];
                const p = checkOddsOf(actor, { base: modifier, domains: DOMAINS.skill("medicine"), dcBase: dc });
                const amount = p[2] * (9 + bonus + cfg.level) + p[3] * (18 + bonus + cfg.level);
                return Math.min(amount, t.maxHp - t.hp) * (t.hp <= 0 ? 2 : t.hp < 0.3 * t.maxHp ? 1.3 : 0.6);
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                t.dayUsed.set(`battle-medicine:${actor.id}`, 1);
                const r = rollCheck(fight, actor, { base: modifier, domains: DOMAINS.skill("medicine"), dcBase: dc });
                if (r.degree >= SUCCESS) heal(fight, actor, t, rollFormula(r.degree === CRITICAL_SUCCESS ? "4d8" : "2d8", fight.rng) + bonus + cfg.level, "Battle Medicine");
                else if (r.degree === 0) dealDamage(fight, { actor: null, target: t, byType: new Map([["untyped", rollFormula("1d8", fight.rng)]]) });
            },
        });
    }
    if (cfg.method === "interrogation") {
        // Pointed Question: off-guard to the Devise a Stratagem Strike this turn (Make 'Em Sweat: frightened too).
        out.push({
            id: "pointed-question", kind: "custom", cost: 1, traits: ["auditory", "concentrate", "linguistic", "mental"], feature: "Pointed Question",
            candidates: (fight, actor) => {
                const m = stateOf(actor);
                const t = m.target;
                return m.stored && t && isUp(t) && !t.immuneTo.has(`pointed-question:${actor.id}`) ? [{ targets: [t] }] : [];
            },
            score: (fight, actor, cand, state) => {
                const m = stateOf(actor);
                const t = cand.targets[0];
                const p = checkOddsOf(actor, { base: cfg.skills.diplomacy, domains: DOMAINS.skill("diplomacy"), target: t, dcBase: 10 + t.spec.saves.will, dcDomains: DOMAINS.saveDC("will") });
                const before = storedOutcome(fight, actor, cfg.strat, t, state, m.stored);
                if (has(t, "off-guard")) return 0;
                addCondition(t, { slug: "off-guard", source: actor.id, feature: "Pointed Question" });
                const after = storedOutcome(fight, actor, cfg.strat, t, state, m.stored);
                removeCondition(t, "off-guard");
                const gain = Math.max(0, after.damage[after.degree] - before.damage[before.degree]);
                const sweat = took("make-em-sweat") ? effectValue(fight, actor, t, { type: "condition", slug: "frightened", value: 1 }) : 0;
                return state.actionsLeft >= 2 ? (p[2] + p[3]) * (gain + sweat) : 0;
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                t.immuneTo.add(`pointed-question:${actor.id}`);
                const r = rollCheck(fight, actor, { base: cfg.skills.diplomacy, domains: DOMAINS.skill("diplomacy"), target: t, dcBase: 10 + t.spec.saves.will, dcDomains: DOMAINS.saveDC("will") });
                if (r.degree >= SUCCESS) {
                    stateOf(actor).pointed.add(t);
                    if (took("make-em-sweat")) addCondition(t, { slug: "frightened", value: r.degree === CRITICAL_SUCCESS ? 2 : 1, source: actor.id, feature: "Make 'Em Sweat" });
                }
            },
        });
    }
    if (cfg.method === "palatine-detective" && cfg.cantrip) out.push(cfg.cantrip);
    if (took("connect-the-dots")) {
        out.push({
            id: "connect-the-dots", kind: "custom", cost: 2, traits: ["auditory", "concentrate", "linguistic"], feature: "Connect the Dots",
            candidates: (fight, actor) => {
                const ally = alliesOf(fight, actor, false).filter((a) => isUp(a) && a.spec.actions.some((x) => x.kind === "strike")).sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a))[0];
                const foe = foesOf(fight, actor).sort((a, b) => b.hp - a.hp)[0];
                return ally && foe && !foe.immuneTo.has(`connect:${actor.id}`) ? [{ targets: [foe, ally] }] : [];
            },
            score: (fight, actor, cand) => {
                const [foe, ally] = cand.targets;
                const p = checkOddsOf(actor, { base: actor.spec.perception, domains: DOMAINS.perception, target: foe, dcBase: 10 + foe.spec.saves.will, dcDomains: DOMAINS.saveDC("will") });
                return (p[2] * 1 + p[3] * 2) * cfg.leadBonus * 0.05 * threatPerAction(fight, ally) * 2;
            },
            run: (fight, actor, choice) => {
                const [foe, ally] = choice.targets;
                foe.immuneTo.add(`connect:${actor.id}`);
                const r = rollCheck(fight, actor, { base: actor.spec.perception, domains: DOMAINS.perception, target: foe, dcBase: 10 + foe.spec.saves.will, dcDomains: DOMAINS.saveDC("will") });
                if (r.degree >= SUCCESS) addEffect(ally, { slug: "connect-the-dots", feature: "Connect the Dots", once: r.degree === SUCCESS, modifiers: [{ domains: ["attack"], value: cfg.leadBonus, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
                else if (r.degree === 0) addCondition(actor, { slug: "stupefied", value: 1, source: actor.id });
            },
        });
    }
    if (took("surgical-shock")) {
        out.push({
            id: "surgical-shock", kind: "check", skill: "medicine", against: "fortitude", reach: 5, traits: ["attack"], feature: "Surgical Shock", oncePerTarget: true,
            effects: {
                criticalSuccess: [{ type: "condition", slug: "clumsy", value: 3, duration: { turns: 2, phase: "end", of: "actor" } }],
                success: [{ type: "condition", slug: "clumsy", value: 2, duration: { turns: 2, phase: "end", of: "actor" } }],
            },
        });
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function investigatorPlugin(cfg) {
    const took = (s) => cfg.feats.has(s);
    return {
        id: `investigator-${cfg.method}`,
        on: {
            encounterStart: ({ owner }) => { owner.memory.inv = fresh(); },
            turnStart: ({ owner, actor }) => {
                if (actor !== owner) return;
                const m = stateOf(owner);
                // The stratagem's die lasts until the start of the next turn; so does Shared Stratagem's opening.
                m.stored = null;
                m.target = null;
                m.sharedFor = null;
                m.defensive = null;
                m.pointed = new Set();
            },
            rollRolled: ({ owner, actor, kind, rolled }) => {
                const m = stateOf(owner);
                if (actor === owner && kind === "strike" && m.substituted && m.stored) rolled.die = m.stored;
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const m = stateOf(owner);
                const t = choice?.targets?.[0];
                if (actor === owner) {
                    // Pointed Question: off-guard to the stratagem's Strike.
                    if (action.id === "stratagem-strike" && t && m.pointed.has(t)) addCondition(t, { slug: "off-guard", source: owner.id, feature: "Pointed Question", expiry: { of: owner.id, phase: "end", turns: 1 } });
                    return;
                }
                if (actor.side === owner.side && t && m.sharedFor?.target === t && (action.kind === "strike" || traitsOf(action).has("attack"))) {
                    const s = m.sharedFor;
                    if (s.used.has(actor.id) || (s.allies === "one" && s.used.size)) return;
                    s.used.add(actor.id);
                    // Shared Stratagem / Didactic Strike: off-guard to this ally's attack (Didactic: +2d6 precision on a hit).
                    addEffect(t, { slug: "shared-stratagem", feature: s.allies === "all" ? "Didactic Strike" : "Shared Stratagem", modifiers: [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }] }, owner.id);
                    m.didacticFor = s.allies === "all" ? actor : null;
                }
                // Foresee Danger: the attack is against the Perception DC instead, when that is higher.
                if (actor.side !== owner.side && took("foresee-danger") && !owner.reactionUsed && action.kind === "strike" && t === owner) {
                    const gap = 10 + owner.spec.perception - owner.spec.ac;
                    if (gap > 0) {
                        owner.reactionUsed = true;
                        addEffect(owner, { slug: "foresee-danger", feature: "Foresee Danger", modifiers: [{ domains: ["ac"], value: gap, type: "untyped" }] }, owner.id);
                    }
                }
                // Suspect of Opportunity: a hostile action against you makes its author a Person of Interest.
                if (actor.side !== owner.side && took("suspect-of-opportunity") && (choice?.targets ?? []).includes(owner) && !owner.reactionUsed && !owner.used.get("person-of-interest")) {
                    owner.reactionUsed = true;
                    owner.used.set("person-of-interest", 1);
                    m.poi = actor;
                }
            },
            actionEnd: ({ fight, owner, actor, choice }) => {
                const t = choice?.targets?.[0];
                if (t) t.effects = t.effects.filter((e) => !(e.slug === "shared-stratagem" && e.source === owner.id));
                owner.effects = owner.effects.filter((e) => e.slug !== "foresee-danger");
                if (actor !== owner) actor.effects = actor.effects.filter((e) => !(e.slug === "connect-the-dots" && e.once && e.source === owner.id && actor.attacksMade > 0));
                stateOf(owner).didacticFor = null;
            },
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                const m = stateOf(owner);
                if (m.didacticFor && actor === m.didacticFor && m.sharedFor?.target === target) {
                    const extra = rollFormula("2d6", fight.rng);
                    hit.amount += extra;
                    fight.telemetry.add(owner.seat, "contributed", extra, "Didactic Strike");
                    m.didacticFor = null;
                }
            },
            turnEnd: ({ fight, owner, actor }) => {
                // Person of Interest: the first creature Devised against each encounter, free for the rest of it.
                if (actor !== owner || !took("person-of-interest")) return;
                const m = stateOf(owner);
                if (!m.poi && !owner.used.get("person-of-interest")) {
                    const t = foesOf(fight, owner).sort((a, b) => b.hp - a.hp)[0];
                    if (t) {
                        owner.used.set("person-of-interest", 1);
                        m.poi = t;
                    }
                }
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

const LEVEL = { expertise: featureLevel(CLS, /^Investigator Expertise/) ?? 9 };

export function featsOf(method, level, picks = {}) {
    const line = DEFAULTS[method] ?? DEFAULTS["alchemical-sciences"];
    const out = new Set();
    for (const l of [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]) {
        if (l > level) continue;
        const pick = method === "palatine-detective" && l === 2 ? line[l] : picks[l] ?? line[l];
        if (pick && pick !== "none") out.add(pick);
    }
    return out;
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = CLS } = {}) {
    const method = METHODS.includes(subclass) ? subclass : meta.defaultSubclass;
    const feats = featsOf(method, level, picks);
    const gear = picks[0] === "rapier" ? "rapier" : "shortbow";
    const attributes = { int: "key", dex: "high", con: "mid", wis: "low", cha: method === "interrogation" ? "low" : "dump", str: "dump" };
    const c = chassisFor(CLS, { level, key: "int", attributes, armor: ARMOR, weapon: { category: "martial" } });
    const w = WEAPONS[gear];
    const stratDice = 1 + [5, 9, 13, 17].filter((l) => level >= l).length;
    const plainExtra = feats.has("ongoing-strategy") ? [{ formula: String(stratDice), type: w.type, precision: true }] : [];
    const plain = weaponStrike(c, { ...w, attribute: "dex", extra: plainExtra });
    const strat = { ...weaponStrike(c, { ...w, attribute: "int", extra: [{ formula: `${stratDice}d6`, type: w.type, precision: true }] }), id: `${w.id}-stratagem` };
    const rank = primarySkill(level);
    const medRank = method === "forensic-medicine" ? rank : 1;
    const skills = {
        society: skillModifier(c.attr.int, rank, level),
        medicine: skillModifier(c.attr.wis, medRank, level),
        diplomacy: skillModifier(c.attr.cha, method === "interrogation" ? rank : 0, level),
    };
    const medicine = treatWounds(skills.medicine, medRank);
    const cfg = {
        level, method, feats, plain, strat, stratDice, skills, medicine,
        recall: skills.society,
        leadBonus: level >= LEVEL.expertise ? 2 : 1,
        // Versatile vials: Intelligence a day; Alchemical Discoveries one more at expert Crafting, two at master, three at legendary.
        int: c.attr.int,
        vials: c.attr.int + (feats.has("alchemical-discoveries") ? Math.max(0, rank - 1) : 0),
    };
    if (method === "palatine-detective") {
        // The occult cantrip (telekinetic projectile), cast with Intelligence at trained proficiency.
        cfg.cantrip = { ...spell("telekinetic-projectile", { rank: cantripRank(level), attack: c.attr.int + level + 2 }), id: "telekinetic-projectile" };
    }
    const actions = [plain, deviseAction(cfg), stratagemStrike(cfg), ...otherActions(cfg)];
    if (feats.has("person-of-interest") || feats.has("suspect-of-opportunity")) {
        // Against a Person of Interest, Devise a Stratagem is a free action.
        actions.push({
            ...deviseAction(cfg), id: "devise-a-stratagem-free", cost: 0,
            candidates: (fight, actor) => {
                const m = stateOf(actor);
                return m.poi && isUp(m.poi) && m.devisedRound !== fight.round && inReachOf(actor, strat, m.poi) ? [{ targets: [m.poi] }] : [];
            },
        });
    }
    return {
        id: seat, name: "Investigator", side: "party", level,
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        attributes: c.attr, skills,
        ...(method === "forensic-medicine" ? { medicine } : {}),
        saveAdjustments: saveAdjustmentsAt(CLS, level),
        ...(gear === "shortbow" ? { formation: "back", backDistance: 25 } : {}),
        actions,
        plugins: [investigatorPlugin(cfg)],
        policy: {
            score: (cand, { actor }) => {
                const m = stateOf(actor);
                // The first Strike at the stratagem's creature must use its die: the stratagem Strike, not the plain one.
                if (cand.action === plain && m.stored && cand.targets[0] === m.target) return 0;
                return undefined;
            },
        },
        coverage: coverageOf(meta, [...classFeatureSlugs(CLS, level), FEATURE[method], ...[...feats].filter((f) => f !== "palatine-detective-dedication")]),
        notes: { method, weapon: w.id, armor: ARMOR.name, strategicStrike: `${stratDice}d6`, feats: [...feats] },
    };
}
