/**
 * Magus (Impossible Magic, the remaster of Secrets of Magic): a Strength or Dexterity striker who loads a spell into a
 * Strike. One spec per hybrid study (the ten `class-features/magus/*` studies).
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) and the Paizo snapshot:
 *
 * - **Chassis** (snapshot): 8 Hit Points; weapons trained → expert 5 → master 13; light and medium armor trained →
 *   expert 11 → master 17; spellcasting trained → expert 9 → master 17 (Intelligence); Twofold Will (9) and
 *   Spell-Tempered Body (15) as save steps; Weapon Specialization 7, greater 15.
 * - **Spellstrike** (`actions/class/magus/spellstrike.json`): 2 actions — a melee Strike carrying a 1- or 2-action
 *   spell with a spell attack or a save. An attack spell uses the Strike's degree; a save spell is saved against
 *   unless the Strike critically failed. Counts as two attacks, the penalty applied after. Then it is spent until
 *   recharged: a 1-action concentrate action, or casting a conflux spell.
 * - **Arcane Cascade** (`actions/class/magus/arcane-cascade.json`): a stance; melee Strikes deal 1 extra damage (2 with
 *   weapon specialization, 3 with greater) and resistance of the same to spells.
 * - **Spells**: the wave caster's two highest ranks (`waveSlots`, the Magus Spells per Day table read as two slots of
 *   each of the two highest ranks from 5th, the new rank's first slot at its odd level), five cantrips. The Default
 *   line prepares the guides' Spellstrike spells: thunderstrike, briny bolt, lightning bolt (fireball once Expansive
 *   Spellstrike can spread it), sudden bolt, disintegrate, chain lightning, polar ray; cantrips ignition (melee) and
 *   gouging claw for the melee studies, frostbite and electric arc for the ranged ones.
 * - **Hybrid studies** (`class-features/magus/<study>.json`) and their conflux spells (`spells/focus/*`):
 *     inexorable iron      temporary HP of half the level entering the stance and each turn in it (two-handed);
 *                          thunderous strike (Strike, 15-ft cone basic Fortitude, prone on a critical failure)
 *     laughing shadow      +5 ft Speed in the stance; 3/5/7 cascade damage against an off-guard foe; dimensional
 *                          assault (teleport, then Strike — no Reactive Strike)
 *     sparkling targe      Shield Block; a raised shield's bonus to saves against spells, and blocks spell damage
 *                          with Hardness + the cascade resistance; shielding strike (Raise a Shield, then Strike)
 *     starlit span         Spellstrike with a bow in the first range increment; shooting star (ranged Strike)
 *     twisting tree        a staff: two-handed reach, trip; spinning staff (two Strikes at two foes)
 *     twofold tine         a second weapon whose cascade damage is 2/4/6 once the first has struck; force fling
 *     aloof firmament      a one-handed sword, free hand; after flying or leaping the next Strike's cascade is 4/6/8;
 *                          sky laughs at waves (Fly, then Strike with that bonus)
 *     resurgent maelstrom  an improvised weapon (d6, forceful two-handed); turbulent tide (Strike, adjacent foes Fort
 *                          or pushed 5/10 ft); shattering spellstrike at 4th (+2d6 force, the weapon breaks)
 *     unfurling brocade    qi-infused fabric (a bladed scarf, d6, reach 10, trip); home among mulberry leaves
 *                          (Strike; immobilized until your next turn on a hit, clumsy 1 on a critical hit)
 *     volatile spark       Spellstrike with a firearm (arquebus) in the first range increment; booming blast (firearm
 *                          Strike, then a 20-ft emanation Will save or frightened 1/2)
 *
 * Approximations: the spell carried by a Spellstrike is cast at its slot's rank with the Strike's degree read as its
 * attack roll; the eclectic Strike-variant riders (cover, concealment, teleport) have nothing to bite on in the
 * one-dimensional model, so dimensional assault, shooting star and force fling are read as a plain Strike that
 * recharges Spellstrike; the twofold tine's second weapon is read as the second and later Strikes of a turn.
 *
 * Sources for the Default lines (summarised, not quoted):
 *   [RB-M]  RPGBOT magus handbook and hybrid studies, https://rpgbot.net/p2/characters/classes/magus/ — Expansive
 *           Spellstrike the 2nd-level must, inexorable iron and laughing shadow the strongest melee studies, starlit span
 *           the ranged one; Reactive Strike for melee magi; Hasted Assault and Supreme Spellstrike at the top end.
 *   [RD-M]  r/Pathfinder2e remaster threads on Impossible Magic, e.g. https://www.reddit.com/r/Pathfinder2e/search?q=impossible+magic+magus
 *           — thunderstrike at every rank as the workhorse, Running Recharge and Rapid Recharge to keep Spellstrike
 *           charged; dissent: Magus's Analysis over Running Recharge at 4th for builds that Recall Knowledge.
 *   [AoN]   https://2e.aonprd.com/Classes.aspx?ID=76 (class), https://2e.aonprd.com/HybridStudies.aspx
 */
import { runes, weaponStrike } from "../chassis.mjs";
import { counteractBest, counteractValue } from "../bestiary.mjs";
import { addCondition, addEffect, has, modifiersOn, removeCondition } from "../rules/conditions.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, STRIKE } from "../rules/degree.mjs";
import { instancesOf, readDamage, rollDamage } from "../rules/damage.mjs";
import { applyEffects, areaTargets, dealDamage, heal, saveAction, strike } from "../engine/actions.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { addObstacle, centreOf, inArea, moveToward, removeObstacles, retreat } from "../engine/grid.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { martialPlugin } from "./fighter.mjs";
import { levelDC } from "./inventor/core.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, isSpellAction, withinReach } from "../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { autoHit, castSpell, casterPolicy, steadyPlugin } from "./wizard.mjs";
import { PERCEPTION_DC, cantripRank, catalogueMarks, chassisFor, checkOddsOf, classFeatureSlugs, coverageOf, featureLevel, primarySkill, rollCheck, saveAdjustmentsAt, secondarySkill, shieldHardness, skillModifier } from "./paizo.mjs";

const CLS = "magus";

/**
 * A wave caster's slots (the magus's and the summoner's Spells per Day tables): one 1st-rank slot at 1st, two at 2nd;
 * from 3rd the two highest ranks, the new rank's first slot at its odd level and a second at the even level after.
 */
export function waveSlots(level) {
    if (level <= 1) return { 1: 1 };
    if (level === 2) return { 1: 2 };
    const top = Math.min(9, Math.ceil(level / 2));
    return { [top - 1]: 2, [top]: level % 2 === 1 && level < 17 ? 1 : 2 };
}

const STUDIES = ["inexorable-iron", "laughing-shadow", "sparkling-targe", "starlit-span", "twisting-tree", "twofold-tine", "aloof-firmament", "resurgent-maelstrom", "unfurling-brocade", "volatile-spark"];
const RANGED = new Set(["starlit-span", "volatile-spark"]);

/** Weapons (equipment/*.json) per study. */
const WEAPONS = {
    // greatsword: 1d12 slashing, versatile P, two-hand.
    "inexorable-iron": { id: "greatsword", die: "d12", type: "slashing", traits: ["versatile-p"] },
    // scimitar: 1d6 slashing, forceful, sweep — one-handed, the other hand free.
    "laughing-shadow": { id: "scimitar", die: "d6", type: "slashing", traits: ["forceful", "sweep"], attribute: "dex", finesse: true },
    // longsword 1d8 and a steel shield (+2, Hardness by the wealth curve).
    "sparkling-targe": { id: "longsword", die: "d8", type: "slashing", traits: ["versatile-p"] },
    // composite shortbow: 1d6, deadly d10, propulsive, range 60.
    "starlit-span": { id: "composite-shortbow", die: "d6", type: "piercing", traits: ["deadly-d10", "propulsive"], range: 60, attribute: "dex", damageAttribute: null, propulsive: true },
    // a staff in both hands (twisting tree): 1d8, reach, trip, parry.
    "twisting-tree": { id: "staff", die: "d8", type: "bludgeoning", traits: ["trip", "parry"], reach: 10 },
    // a shortsword and a scimitar: the agile one first.
    "twofold-tine": { id: "shortsword", die: "d6", type: "piercing", traits: ["agile", "finesse", "versatile-s"] },
    // a one-handed sword with a free hand: longsword.
    "aloof-firmament": { id: "longsword", die: "d8", type: "slashing", traits: ["versatile-p"] },
    // a two-handed improvised weapon: d6 minimum, forceful.
    "resurgent-maelstrom": { id: "improvised", die: "d6", type: "bludgeoning", traits: ["forceful", "versatile-p", "versatile-s"] },
    // qi-infused fabric as a bladed scarf: 1d6 slashing, reach, trip, disarm.
    "unfurling-brocade": { id: "qi-fabric", die: "d6", type: "slashing", traits: ["trip", "disarm"], reach: 10 },
    // arquebus: 1d8 piercing, concussive, fatal d12, range 150, kickback.
    "volatile-spark": { id: "arquebus", die: "d8", type: "piercing", traits: ["concussive", "fatal-d12", "kickback"], range: 150, attribute: "dex", damageAttribute: null, reload: true },
};
const ARMOR = { light: { name: "studded leather", category: "light", item: 2, dexCap: 3 }, medium: { name: "breastplate", category: "medium", item: 4, dexCap: 1 } };

/** The Default line: one row per level, the studies' deviations after. */
// Re-picked from the Swaps for Band v4 (#207): 4 Force Fang, over Running Recharge.
const COMMON = { 1: "maguss-analysis", 2: "expansive-spellstrike", 4: "force-fang", 6: "reactive-strike", 8: "spell-swipe", 10: "rapid-recharge", 12: "conflux-focus", 14: "hasted-assault", 16: "resounding-cascade", 18: "versatile-spellstrike", 20: "supreme-spellstrike" };
const DEVIATE = {
    "starlit-span": { 6: "conjurers-countermeasure", 8: "runic-impression", 16: "dispelling-spellstrike" },
    "volatile-spark": { 6: "conjurers-countermeasure", 8: "runic-impression", 16: "dispelling-spellstrike" },
    "twofold-tine": { 4: "recharging-flurry" },
    "resurgent-maelstrom": { 4: "shattering-spellstrike" },
    "sparkling-targe": { 4: "emergency-targe" },
};
const line = (study) => ({ ...COMMON, ...(DEVIATE[study] ?? {}) });

/** What this spec plays when picked at a Slot. */
const PLAYS = {
    1: ["maguss-analysis", "arcane-fists", "raise-a-tome"],
    2: ["expansive-spellstrike", "force-fang", "cantrip-expansion"],
    4: ["running-recharge", "recharging-flurry", "shattering-spellstrike", "burning-cascade", "devastating-spellstrike", "distracting-spellstrike", "emergency-targe", "distant-waterbirds-poise", "student-of-the-staff", "exploding-bullet", "starlit-eyes"],
    6: ["reactive-strike", "conjurers-countermeasure", "spell-crash", "knowledge-is-power", "shielded-tome"],
    8: ["spell-swipe", "runic-impression", "capture-magic", "standby-spell", "crosscurrent-counter", "whirlpools-pull"],
    10: ["rapid-recharge", "killshots-report", "sustaining-steel", "cascading-ray", "dazzling-block", "dimensional-disappearance", "lunging-spellstrike", "maelstrom-flow", "meteoric-spellstrike", "split-spellstrike", "unsheathing-the-sword-light", "vermillion-threads"],
    12: ["conflux-focus", "sprinting-spellstrike"],
    14: ["hasted-assault", "arcane-shroud", "preternatural-parry"],
    16: ["resounding-cascade", "dispelling-spellstrike"],
    18: ["versatile-spellstrike", "stolen-spell"],
    20: ["supreme-spellstrike", "whirlwind-spell"],
};
const slots = {};
for (const [lvl, list] of Object.entries(PLAYS)) {
    const def = COMMON[lvl];
    slots[lvl] = [def, ...new Set([...list, ...Object.values(DEVIATE).map((d) => d[lvl]).filter(Boolean)].filter((s) => s !== def))];
}

const STUDY_FEATURES = Object.fromEntries(STUDIES.map((s) => [s, s]));

export const meta = {
    id: CLS,
    name: "Magus",
    catalogue: { class: CLS },
    subclasses: STUDIES,
    defaultSubclass: "twisting-tree",
    slots,
    handles: [
        "steady-spellcasting", "steady-spellcasting-magus", "spell-retaliation", "overwhelming-spellstrike", "devastating-spellstrike",
        ...new Set(Object.values(PLAYS).flat()), ...STUDIES,
        "arcane-cascade", "spellstrike", "magus-spellcasting", "hybrid-study", "conflux-spells", "weapon-expertise", "studious-spells",
        "weapon-specialization", "twofold-will", "expert-spellcaster", "medium-armor-expertise", "weapon-mastery", "greater-weapon-specialization",
        "spell-tempered-body", "medium-armor-mastery", "master-spellcaster", "double-spellstrike", "reflex-expertise",
    ],
    partial: {
        "starlit-span": "ignoring an ally's lesser cover changes nothing on the grid",
        "volatile-spark": "the spell's damage is not read against the weakest of three resistances",
        "twofold-tine": "the second weapon is read as the turn's second and later Strikes",
        "laughing-shadow": "the free-hand cascade bonus is not doubled on a critical hit",
        "aloof-firmament": "only sky laughs at waves' flight sets up the higher cascade damage",
        "studious-spells": "the free Arcane Cascade after a studious spell is read as the stance being up already",
        "maguss-analysis": "the Recall Knowledge matters only with Knowledge Is Power; each creature is analysed once",
        "knowledge-is-power": "from Magus's Analysis alone; the bonuses last to the end of the next turn, for the magus and its allies",
        "emergency-targe": "against Strikes and spell attacks; a +1 from the shield cantrip without a shield",
        "dazzling-block": "a blinded creature never spends an action on its eyes",
        "dimensional-disappearance": "used without its Strike, to end a turn unseen; that conflux spell recharges Spellstrike too",
        "split-spellstrike": "both Strikes use the same weapon's numbers",
        "sprinting-spellstrike": "with Lightning Bolt, the line area spell it prepares",
        "arcane-shroud": "false vitality, or mountain resilience against three foes or more, as the fight starts",
        "stolen-spell": "spells that deal damage or need a save; cast on its own, not inside a Spellstrike",
        "student-of-the-staff": "the club group's critical specialization and the stance's deadly; which runes it bears is the standard gear's",
        "maelstrom-flow": "the frost rune's die",
        "raise-a-tome": "for the studies with a free hand, which lose what the free hand gave",
        "whirlpools-pull": "with the conflux spell, never a cantrip",
        "versatile-spellstrike": "read as one more top-rank Spellstrike spell a day",
        "supreme-spellstrike": "the extra action recharges Spellstrike when it is spent, else is a Strike",
        "hasted-assault": "the extra action is read as a Strike or Stride, as the text allows",
        "arcane-fists": "only the fist's die and trait; the default lines carry weapons",
    },
    marks: catalogueMarks({
        inert: {
            "the Build prepares the Spellstrike spell it carries already; Standby Spell only saves preparing it between days": ["standby-spell"],
            "outside combat": ["heaven-earth-encompassing-sleeves", "magic-sense-magus", "familiar", "enhanced-familiar", "alertness", "perception-expertise"],
            "the weapon is drawn before every benchmark fight": ["spirit-sheath"],
            "no water on these battlefields": ["convergent-tides"],
            "nothing breaks a weapon but the maelstrom's own feats, which destroy it": ["surface-tension"],
        },
        unmodelled: {
            "a bought scroll or staff the standard gear does not hold": ["strikers-scroll", "fused-staff"],
        },
    }),
};

/* ------------------------------------------------------------------------------------------------ */
/*  State                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

const LEVEL = {
    spec: featureLevel(CLS, /^Weapon Specialization/) ?? 7,
    greater: featureLevel(CLS, /^Greater Weapon Specialization/) ?? 15,
    double: featureLevel(CLS, /^Double Spellstrike/) ?? 19,
};
const tierOf = (level) => (level >= LEVEL.greater ? 2 : level >= LEVEL.spec ? 1 : 0);

function stateOf(owner) {
    return (owner.memory.magus ??= fresh());
}
/** `loaded` and `armed`: a firearm's round, and an improvised weapon still whole. */
const fresh = () => ({ charged: true, stance: false, struck: 0, aloof: false, round: -1, loaded: true, armed: true, bullet: false, analysed: new Set(), stolen: null, stoleOnce: false, flow: false, web: null });

/** Spellstrike is recharged; a conflux spell, Recharge Spellstrike and their kin call this. */
function recharge(owner) {
    stateOf(owner).charged = true;
}

/** The cascade damage on this Strike (the study's increases), 0 out of the stance or for a ranged Strike. */
function cascadeOn(fight, owner, cfg, action, target) {
    const m = stateOf(owner);
    if (!m.stance || isRanged(action)) return 0;
    const t = tierOf(cfg.level);
    let v = [1, 2, 3][t];
    if (cfg.study === "laughing-shadow" && cfg.freeHand && target && modifiersOn(target).some((x) => x.slug === "off-guard")) v = [3, 5, 7][t];
    if (cfg.study === "twofold-tine" && m.struck > 0) v = [2, 4, 6][t];
    if (cfg.study === "aloof-firmament" && cfg.freeHand && m.aloof) v = [4, 6, 8][t];
    return v;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Spellstrike                                                                                      */
/* ------------------------------------------------------------------------------------------------ */

/** A spell's average damage at a Strike degree (attack spells), or its save score through the policy (save spells). */
function spellWorth(fight, actor, spellAct, target, pStrike, state) {
    if (spellAct.kind === "strike") {
        const avg = instancesOf(spellAct.damage).reduce((s, i) => s + averageOf(i.formula), 0);
        return Math.min(target.hp + target.temp, avg) * pStrike[2] + Math.min(target.hp + target.temp, 2 * avg) * pStrike[3];
    }
    const targets = spellAct.spread ? areaTargets(fight, actor, spellAct, target) : [target];
    return (1 - pStrike[0]) * scoreOf(fight, actor, { action: { ...spellAct, area: spellAct.spread ? spellAct.area : { type: "single" } }, targets }, state);
}

/** Deliver a carried spell at the Strike's degree. */
function deliver(fight, owner, spellAct, target, degree, cfg, caught = null) {
    if (!target || target.dead) return;
    if (spellAct.kind === "strike") {
        if (degree < 2 || !isUp(target)) return;
        const rolled = rollDamage(instancesOf(spellAct.damage), fight.rng, []);
        const { now, persistent } = readDamage(rolled, { multiplier: STRIKE[degree], strikeCrit: degree === CRITICAL_SUCCESS });
        dealDamage(fight, { actor: owner, target, byType: now, crit: degree === CRITICAL_SUCCESS, feature: "spellstrike" });
        for (const p of persistent) target.persistent.push({ formula: String(p.value), type: p.type, source: owner.id, feature: "spellstrike" });
        return;
    }
    if (degree === 0) return; // a critically failed Strike disrupts the spell
    const spread = spellAct.spread && cfg.feats.has("expansive-spellstrike");
    const targets = spread ? caught ?? areaTargets(fight, owner, spellAct, target) : [target];
    saveAction(fight, owner, { action: { ...spellAct, feature: "spellstrike", area: spread ? spellAct.area : { type: "single" } }, targets: targets.filter(isUp) });
}

/**
 * Spellstrike with one carried spell: `targets` 1 (or 2 for Spell Swipe). The candidates are every foe the weapon
 * reaches; its price is the slot or nothing (a cantrip).
 */
function spellstrikeAction(cfg, spellAct, { swipe = false, extraForce = null, dispel = false, variant = null } = {}) {
    const weapon = variant?.weapon ?? cfg.weapon;
    const id = `${variant ? variant.id : swipe ? "spell-swipe" : extraForce ? "shattering-spellstrike" : dispel ? "dispelling-spellstrike" : "spellstrike"}:${spellAct.id}`;
    const rank = Math.ceil(cfg.level / 2);
    return {
        id, name: id, kind: "custom", cost: swipe || dispel ? 3 : 2, feature: variant ? variant.id : swipe ? "spell-swipe" : dispel ? "dispelling-spellstrike" : "spellstrike",
        traits: ["magus", "attack", ...(spellAct.traits ?? []).filter((t) => t === "manipulate" || t === "concentrate")],
        resource: spellAct.resource, frequency: spellAct.frequency, rank: spellAct.rank, carried: spellAct,
        candidates: (fight, actor) => {
            if (!stateOf(actor).charged || (extraForce && !stateOf(actor).stance)) return [];
            const reachable = foesOf(fight, actor).filter((f) => (variant?.reaches ?? inReach)(actor, weapon, f));
            if (variant?.pairs) {
                const out = [];
                for (let i = 0; i < reachable.length; i++) for (let j = i + 1; j < reachable.length; j++) out.push({ targets: [reachable[i], reachable[j]] });
                return out;
            }
            if (!swipe) return reachable.map((f) => ({ targets: [f] }));
            // Spell Swipe's two creatures stand beside each other.
            for (const a of reachable) for (const b of reachable) if (a !== b && distance(a, b) <= 5) return [{ targets: [a, b] }];
            return [];
        },
        score: (fight, actor, cand, state) => {
            let total = 0;
            let carriedOnce = false;
            for (const [i, t] of cand.targets.entries()) {
                const made = state.attacksMade + (variant?.pairs ? i : 0);
                const { p } = strikeOutlook(fight, actor, weapon, t, { attacksMade: made, extraDamage: cascadeOn(fight, actor, cfg, weapon, t) });
                total += scoreOf(fight, actor, { action: weapon, targets: [t] }, { ...state, attacksMade: made });
                // A spell that affects one creature is carried to one of the two.
                if (!(cand.targets.length > 1 && carriedOnce && !manyTargets(spellAct))) total += spellWorth(fight, actor, spellAct, t, p, state);
                carriedOnce = true;
                if (variant?.bonus) total += variant.bonus(fight, actor, t, p, { ...state, attacksMade: made });
                if (extraForce) total += (p[2] + 2 * p[3]) * 7;
                if (dispel) total += (p[2] + p[3]) * counteractValue(fight, actor, { modifier: cfg.spellMod, rank, on: t });
            }
            return total;
        },
        run: (fight, actor, choice) => {
            const made = actor.attacksMade;
            stateOf(actor).charged = false;
            let carriedOnce = false;
            for (const [i, t] of choice.targets.entries()) {
                if (!isUp(t) || !isUp(actor)) continue;
                const caught = variant?.before?.(fight, actor, t, spellAct) ?? null;
                if (!isUp(actor) || (variant?.arrives && !variant.arrives(actor, t))) continue;
                const r = strike(fight, actor, { action: weapon, targets: [t] }, { attacksMade: made + (variant?.pairs ? i : 0) });
                const degree = r?.degree ?? 0;
                variant?.after?.(fight, actor, t, degree, spellAct);
                if (extraForce && degree >= 2) {
                    // The weapon breaks as it lands; a slot spell adds its rank.
                    if (isUp(t)) dealDamage(fight, { actor, target: t, byType: new Map([["force", rollFormula(degree === 3 ? "4d6" : "2d6", fight.rng) + (spellAct.resource?.slot ? spellAct.rank * (degree === 3 ? 2 : 1) : 0)]]), feature: "shattering-spellstrike" });
                    stateOf(actor).armed = false;
                }
                if (!(choice.targets.length > 1 && carriedOnce && !manyTargets(spellAct))) deliver(fight, actor, spellAct, t, degree, cfg, caught);
                if (degree >= 2) carriedOnce = true;
                // distant-waterbirds-poise.json (4th, reaction): a hit, and a Leap away that the creature hit cannot answer, when the turn is done.
                if (cfg.feats.has("distant-waterbirds-poise") && degree >= 2 && !actor.reactionUsed && actor.actionsLeft <= 0 && isUp(actor) && isUp(t) && distance(actor, t) <= 10 && !has(actor, "immobilized") && !has(actor, "grabbed")) {
                    actor.reactionUsed = true;
                    retreat(fight, actor, t, 15);
                }
                // dispelling-spellstrike.json (16th, 3 actions): a hit also counteracts a spell on the target, at half the level and the spell attack modifier.
                if (dispel && degree >= 2 && isUp(t)) counteractBest(fight, actor, { modifier: cfg.spellMod, rank, on: t });
                // killshots-report.json (10th, reaction): a Spellstrike that drops an enemy chains its spell to one within 10 feet.
                if (cfg.feats.has("killshots-report") && !isUp(t) && !actor.reactionUsed && isUp(actor)) {
                    const next = foesOf(fight, actor).find((f) => isUp(f) && distance(f, t) <= 10);
                    if (next) {
                        actor.reactionUsed = true;
                        deliver(fight, actor, spellAct, next, degree, cfg);
                    }
                }
                if (degree >= 2) stateOf(actor).lastStrike = { slot: !!spellAct.resource?.slot, rank: spellAct.rank ?? 1, type: Array.isArray(spellAct.damage) ? spellAct.damage[0]?.type : spellAct.type, hit: [...(stateOf(actor).lastStrike?.round === fight.round ? stateOf(actor).lastStrike.hit : []), t], round: fight.round, made };
            }
            actor.attacksMade = made + 2;
        },
    };
}

/** Whether a carried spell could affect more than one creature: an area, or the few that name several targets. */
const manyTargets = (spellAct) => !!spellAct.spread || /electric-arc|chain-lightning/.test(spellAct.id ?? "");

function inReach(actor, weapon, target) {
    const m = stateOf(actor);
    // An unloaded firearm, or an improvised weapon that has broken, strikes nobody.
    if ((weapon.reload && !m.loaded) || (weapon.improvised && !m.armed)) return false;
    const d = distance(actor, target);
    return isRanged(weapon) ? d <= weapon.range : d <= (weapon.reach ?? 5);
}

/** A 1-action recharge (Recharge Spellstrike, Magus's Analysis, Running Recharge), scored at the Spellstrike it enables. */
function rechargeAction(id, { stride = false, analyse = null } = {}) {
    return {
        id, kind: "custom", cost: 1, traits: ["concentrate", "magus"], feature: id,
        candidates: (fight, actor) => {
            if (stateOf(actor).charged) return [];
            if (id !== "maguss-analysis") return [{ targets: [] }];
            // Each creature can be analysed once a day.
            const t = foesOf(fight, actor).filter((f) => isUp(f) && !stateOf(actor).analysed.has(f.id)).sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a))[0];
            return t ? [{ targets: [t] }] : [];
        },
        // Worth about what a Spellstrike adds over two plain Strikes: the carried spell's damage on a hit.
        score: (fight, actor, cand, state) => (state.actionsLeft >= 3 ? 1.2 : 0.9) * threatPerAction(fight, actor) * (stride ? 1.1 : 1),
        run: (fight, actor, choice) => {
            recharge(actor);
            if (id === "maguss-analysis" && choice.targets[0]) {
                stateOf(actor).analysed.add(choice.targets[0].id);
                analyse?.(fight, actor, choice.targets[0]);
            }
            if (stride) {
                const foe = foesOf(fight, actor).sort((a, b) => distance(actor, a) - distance(actor, b))[0];
                if (foe && distance(actor, foe) > 5 && !has(actor, "immobilized")) moveToward(null, actor, foe, (actor.spec.speed ?? 25) / 2, 5);
            }
        },
    };
}

/** A conflux spell: 1 action, 1 Focus Point, a Strike and its rider, and Spellstrike recharged. */
function confluxAction(cfg, { id, weapon = cfg.weapon, before = null, after = null, extraScore = null, extraCascade = false, twoTargets = false }) {
    return {
        id, kind: "custom", cost: 1, traits: ["concentrate", "focus", "magus"], resource: { focus: 1 }, feature: id,
        candidates: (fight, actor) => {
            const reach = foesOf(fight, actor).filter((f) => inReach(actor, weapon, f) || id === "dimensional-assault" && distance(actor, f) <= 30);
            if (twoTargets && reach.length >= 2) return [{ targets: reach.slice(0, 2) }];
            return reach.map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => {
            const m = stateOf(actor);
            let s = 0;
            cand.targets.forEach((t, i) => {
                s += scoreOf(fight, actor, { action: weapon, targets: [t] }, { ...state, attacksMade: state.attacksMade + i });
            });
            if (extraCascade && m.stance) s += 3 * (tierOf(cfg.level) + 1);
            if (!m.charged) s += 0.9 * threatPerAction(fight, actor);
            return s + (extraScore?.(fight, actor, cand) ?? 0);
        },
        run: (fight, actor, choice) => {
            const m = stateOf(actor);
            before?.(fight, actor, choice);
            if (extraCascade) m.aloof = true;
            for (const t of choice.targets) {
                if (!isUp(t) || !isUp(actor)) continue;
                if (!inReach(actor, weapon, t)) moveToward(null, actor, t, 1000, 5);
                const r = strike(fight, actor, { action: weapon, targets: [t] });
                after?.(fight, actor, t, r?.degree ?? 0);
            }
            m.aloof = false;
            recharge(actor);
        },
    };
}

/** The study's conflux spell (and the other conflux spells a feat grants). */
function confluxSpells(cfg) {
    const rank = cantripRank(cfg.level);
    const out = [];
    const s = cfg.study;
    if (s === "inexorable-iron") {
        // spells/focus/thunderous-strike.json: Strike, then a 15-ft cone basic Fortitude for 2 sonic (+1 a rank above 1st); prone on a critical failure.
        const cone = { id: "thunderous-strike-cone", kind: "save", dc: "spell", save: "fortitude", basic: true, damage: [{ formula: String(rank + 1), type: "sonic" }], area: { type: "cone", size: 15 }, effects: { criticalFailure: [{ type: "condition", slug: "prone" }] }, feature: "thunderous-strike" };
        out.push(confluxAction(cfg, { id: "thunderous-strike", after: (fight, actor) => { const t = areaTargets(fight, actor, cone, null); if (t.length) saveAction(fight, actor, { action: cone, targets: t }); }, extraScore: (fight, actor) => 1.5 * Math.min(3, foesOf(fight, actor).filter((f) => distance(actor, f) <= 15).length) * (rank + 1) }));
    } else if (s === "sparkling-targe") {
        // spells/focus/shielding-strike.json: Raise a Shield, then Strike.
        out.push(confluxAction(cfg, { id: "shielding-strike", before: (fight, actor) => raiseShield(actor), extraScore: (fight, actor) => (actor.effects.some((e) => e.shieldRaised) ? 0 : 0.6 * threatPerAction(fight, actor)) }));
    } else if (s === "laughing-shadow") {
        out.push(confluxAction(cfg, { id: "dimensional-assault" }));
    } else if (s === "starlit-span") {
        out.push(confluxAction(cfg, { id: "shooting-star" }));
    } else if (s === "twisting-tree") {
        // spells/focus/spinning-staff.json: a Strike at one foe, then another at a different foe.
        out.push(confluxAction(cfg, { id: "spinning-staff", twoTargets: true }));
    } else if (s === "twofold-tine") {
        out.push(confluxAction(cfg, { id: "force-fling", weapon: { ...cfg.weapon, reach: 15 } }));
    } else if (s === "aloof-firmament") {
        out.push(confluxAction(cfg, { id: "sky-laughs-at-waves", extraCascade: true, weapon: { ...cfg.weapon, reach: 5 + (cfg.speed ?? 25) } }));
    } else if (s === "resurgent-maelstrom") {
        // spells/focus/turbulent-tide.json: Strike; each adjacent creature Fortitude or pushed 5 ft (10 on a critical failure).
        // The weapon breaks with the blow.
        const push = { id: "turbulent-tide-push", kind: "save", dc: "spell", save: "fortitude", area: { type: "emanation", size: 5 }, effects: { failure: [{ type: "push", feet: 5 }], criticalFailure: [{ type: "push", feet: 10 }] }, feature: "turbulent-tide" };
        out.push(confluxAction(cfg, { id: "turbulent-tide", after: (fight, actor) => { stateOf(actor).armed = false; const t = areaTargets(fight, actor, push, null); if (t.length) saveAction(fight, actor, { action: push, targets: t }); } }));
    } else if (s === "unfurling-brocade") {
        // spells/focus/home-among-mulberry-leaves.json: immobilized until your next turn on a hit; clumsy 1 too on a critical hit.
        out.push(confluxAction(cfg, {
            id: "home-among-mulberry-leaves",
            after: (fight, actor, t, degree) => {
                if (degree >= 2 && isUp(t)) addCondition(t, { slug: "immobilized", source: actor.id, expiry: { of: actor.id, phase: "start", turns: 1 }, feature: "home-among-mulberry-leaves" });
                if (degree === 3 && isUp(t)) addCondition(t, { slug: "clumsy", value: 1, source: actor.id, expiry: { of: actor.id, phase: "start", turns: 1 }, feature: "home-among-mulberry-leaves" });
            },
            extraScore: (fight, actor, cand) => 0.5 * effectValue(fight, actor, cand.targets[0], { type: "condition", slug: "immobilized" }),
        }));
    } else if (s === "volatile-spark") {
        // spells/focus/booming-blast.json: a firearm Strike, then each enemy in a 20-ft emanation Will or frightened 1 (2 on a critical failure).
        const fear = { id: "booming-blast-fear", kind: "save", dc: "spell", save: "will", area: { type: "emanation", size: 20 }, effects: { failure: [{ type: "condition", slug: "frightened", value: 1 }], criticalFailure: [{ type: "condition", slug: "frightened", value: 2 }] }, feature: "booming-blast" };
        out.push(confluxAction(cfg, { id: "booming-blast", after: (fight, actor) => { const t = areaTargets(fight, actor, fear, null); if (t.length) saveAction(fight, actor, { action: fear, targets: t }); } }));
    }
    if (cfg.feats.has("force-fang")) {
        // spells/focus/force-fang.json: 1d4+1 force (+1d4+1 per 2 ranks) to a creature in reach, no roll; a conflux spell.
        const n = 1 + Math.floor((rank - 1) / 2);
        const fang = autoHit({ id: "force-fang", name: "Force Fang", formula: `${n}d4+${n}`, cost: 1, range: RANGED.has(s) ? 60 : cfg.weapon.reach ?? 5, rank, resource: { focus: 1 }, traits: ["focus", "force", "magus", "manipulate"] });
        out.push({ ...fang, score: (fight, actor, cand) => fang.score(fight, actor, cand) + (stateOf(actor).charged ? 0 : 0.9 * threatPerAction(fight, actor)), run: (fight, actor, choice) => { fang.run(fight, actor, choice); recharge(actor); } });
    }
    if (cfg.feats.has("runic-impression")) {
        // spells/focus/runic-impression.json: a weapon rune for 1 minute — flaming, +1d6 fire — and Spellstrike recharged.
        out.push({
            id: "runic-impression", kind: "custom", cost: 1, traits: ["focus", "magus", "manipulate"], resource: { focus: 1 },
            candidates: (fight, actor) => (actor.memory.runic ? [] : [{ targets: [] }]),
            score: (fight, actor) => 2 * 3.5 * 0.6 * 3 + (stateOf(actor).charged ? 0 : 0.9 * threatPerAction(fight, actor)),
            run: (fight, actor) => { actor.memory.runic = true; recharge(actor); },
        });
    }
    if (cfg.feats.has("hasted-assault")) {
        // spells/focus/hasted-assault.json: quickened for 1 minute (the extra action for Strike and Stride), a conflux spell.
        out.push({
            id: "hasted-assault", kind: "custom", cost: 1, traits: ["focus", "magus", "manipulate"], resource: { focus: 1 },
            candidates: (fight, actor) => (actor.memory.hasted ? [] : [{ targets: [] }]),
            score: (fight, actor) => 2.5 * threatPerAction(fight, actor) + (stateOf(actor).charged ? 0 : 0.9 * threatPerAction(fight, actor)),
            run: (fight, actor) => { actor.memory.hasted = true; recharge(actor); },
        });
    }
    if (cfg.feats.has("conjurers-countermeasure")) {
        // spells/focus/conjurers-countermeasure.json: resistance 5 (+5 per 3 ranks above 3rd) to spells, while the stance holds.
        out.push({
            id: "conjurers-countermeasure", kind: "custom", cost: 1, traits: ["focus", "magus", "manipulate"], resource: { focus: 1 },
            candidates: (fight, actor) => (actor.memory.countermeasure || !foesOf(fight, actor).some((f) => f.spec.actions.some(isSpell)) ? [] : [{ targets: [] }]),
            score: (fight, actor) => 0.6 * threatPerAction(fight, actor) + (stateOf(actor).charged ? 0 : 0.9 * threatPerAction(fight, actor)),
            run: (fight, actor) => { actor.memory.countermeasure = 5 * (1 + Math.floor((rank - 3) / 3)); recharge(actor); },
        });
    }
    return out;
}

function raiseShield(actor) {
    if (!actor.spec.shield) return;
    addEffect(actor, { slug: "raise-shield", shieldRaised: true, modifiers: [{ domains: ["ac"], value: actor.spec.shield.ac ?? 2, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
}

/** An enemy action that is a spell: the benchmark spellcaster's ray and area, or anything tagged a spell. */
function isSpell(action) {
    return isSpellAction(action);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Arcane Cascade and the plugin                                                                    */
/* ------------------------------------------------------------------------------------------------ */

/** What entering the stance sets off: Arcane Shroud's spell (14th) and Vermillion Threads' web (10th, reaction). */
function onCascade(fight, actor, cfg) {
    const m = stateOf(actor);
    if (cfg.feats.has("arcane-shroud")) {
        // arcane-shroud.json: until the end of the next turn. False Vitality, 10 temporary Hit Points (16 at 4th rank, from 18th level); Mountain Resilience, resistance 5 to physical damage.
        if (foesOf(fight, actor).length >= 3) addEffect(actor, { slug: "arcane-shroud", feature: "arcane-shroud", resistances: { bludgeoning: 5, piercing: 5, slashing: 5 }, expiry: { of: actor.id, phase: "end", turns: 2 } }, actor.id);
        else actor.temp = Math.max(actor.temp, cfg.level >= 18 ? 16 : 10);
    }
    if (cfg.feats.has("vermillion-threads") && !actor.reactionUsed) {
        // vermillion-threads.json: a 15-foot burst of difficult ground about the magus, which ignores it; left, it ends. A slot spell cast in it makes it burn whoever moves there.
        actor.reactionUsed = true;
        const at = { x: actor.position.x, y: actor.position.y };
        const squares = [];
        for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) squares.push({ x: at.x + 5 * i, y: at.y + 5 * j });
        removeObstacles(fight, actor.id, "vermillion-threads");
        addObstacle(fight, { id: "vermillion-threads", owner: actor.id, kind: "difficult", squares });
        m.web = { at, glow: 0, until: -1, burnt: new Map() };
    }
}
const inWeb = (web, c) => Math.max(Math.abs(c.position.x - web.at.x), Math.abs(c.position.y - web.at.y)) <= 15;

function enterStance(fight, actor, cfg) {
    const m = stateOf(actor);
    m.stance = true;
    const t = tierOf(cfg.level);
    if (cfg.study === "inexorable-iron") actor.temp = Math.max(actor.temp, Math.max(1, Math.floor(cfg.level / 2)));
    onCascade(fight, actor, cfg);
    if (cfg.feats.has("burning-cascade")) {
        for (const f of foesOf(fight, actor).filter((x) => distance(actor, x) <= 5)) dealDamage(fight, { actor, target: f, byType: new Map([["force", [1, 2, 3][t]]]), feature: "burning-cascade" });
    }
}

function cascadeAction(cfg) {
    return {
        id: "arcane-cascade", kind: "custom", cost: 1, traits: ["concentrate", "magus", "stance"],
        candidates: (fight, actor) => (stateOf(actor).stance ? [] : [{ targets: [] }]),
        score: (fight, actor) => (RANGED.has(cfg.study) ? 0.4 : 1.2) * threatPerAction(fight, actor) + (cfg.study === "inexorable-iron" ? Math.floor(cfg.level / 2) : 0),
        run: (fight, actor) => enterStance(fight, actor, cfg),
    };
}

function magusPlugin(cfg) {
    const t = tierOf(cfg.level);
    // capture-magic.json (8th, reaction): a spell resisted enters the Arcane Cascade stance, or in it, +2 status to its extra damage until the end of the next turn.
    const capture = (owner) => {
        if (!cfg.feats.has("capture-magic") || owner.reactionUsed || !isUp(owner)) return;
        owner.reactionUsed = true;
        const m = stateOf(owner);
        if (!m.stance) m.stance = true;
        else addEffect(owner, { slug: "capture-magic", feature: "capture-magic", modifiers: [{ domains: ["melee-damage"], value: 2, type: "status" }], expiry: { of: owner.id, phase: "end", turns: 2 } }, owner.id);
    };
    // stolen-spell.json (18th, free, once every 10 minutes): a spell saved against with a critical success, or whose attack critically fails, is the magus's to cast once by the end of its next turn.
    const steal = (owner, action, perfectly) => {
        const m = stateOf(owner);
        if (!perfectly || !cfg.feats.has("stolen-spell") || m.stoleOnce || typeof (action.cost ?? 1) !== "number" || !["save", "strike"].includes(action.kind)) return;
        m.stoleOnce = true;
        m.stolen = { ...action, resource: undefined, frequency: undefined, feature: "stolen-spell", ...(action.kind === "strike" ? { attack: cfg.spellMod } : { dc: "spell" }) };
    };
    return {
        id: "magus",
        on: {
            // spell-retaliation.json (6th, free): a save passed against an enemy's spell, or an enemy's spell attack that fails, recharges Spellstrike.
            save: ({ actor, action, results, owner }) => {
                if (actor.side === owner.side || !action.spell) return;
                const targets = owner.memory.enemySpellTargets ?? [];
                (results ?? []).forEach((r, i) => {
                    if (targets[i] !== owner || r.degree < 2) return;
                    steal(owner, action, r.degree === 3);
                    if (cfg.feats.has("spell-retaliation") && !stateOf(owner).charged) recharge(owner);
                    capture(owner);
                });
            },
            encounterStart: ({ fight, owner }) => {
                owner.memory.magus = fresh();
                owner.memory.runic = false;
                owner.memory.hasted = false;
                owner.memory.countermeasure = 0;
                // Studious Spells (7th): a studious spell cast before the fight lets the stance start free; read as the
                // stance up from the first turn for a magus with a studious spell, and for every magus from 7th.
                if (cfg.level >= 7) {
                    stateOf(owner).stance = true;
                    onCascade(fight, owner, cfg);
                }
            },
            moved: ({ fight, owner, actor }) => {
                const web = stateOf(owner).web;
                if (!web) return;
                if (actor === owner) {
                    // Leaving the web ends it.
                    if (!inWeb(web, owner)) { removeObstacles(fight, owner.id, "vermillion-threads"); stateOf(owner).web = null; }
                    return;
                }
                if (web.glow && fight.round <= web.until && inWeb(web, actor) && web.burnt.get(actor.id) !== fight.round) {
                    web.burnt.set(actor.id, fight.round);
                    saveAction(fight, owner, { action: { id: "vermillion-threads", feature: "vermillion-threads", kind: "save", dc: "spell", save: "reflex", basic: true, damage: String(web.glow), type: "slashing" }, targets: [actor] });
                }
            },
            shieldBlocked: ({ fight, owner, actor, target }) => {
                // dazzling-block.json (10th, free): a 15-foot cone of light at what the shield stopped: Fortitude against the spell DC.
                if (!cfg.feats.has("dazzling-block") || target !== owner || !actor || actor.side === owner.side || !isUp(actor)) return;
                const round = { turns: 1, phase: "start" };
                const light = { id: "dazzling-block", feature: "dazzling-block", kind: "save", dc: "spell", save: "fortitude", area: { type: "cone", size: 15 }, affects: "all", effects: {
                    success: [{ type: "condition", slug: "dazzled", duration: round }], failure: [{ type: "condition", slug: "blinded", duration: round }, { type: "condition", slug: "dazzled" }], criticalFailure: [{ type: "condition", slug: "blinded", duration: round }, { type: "condition", slug: "dazzled" }] } };
                saveAction(fight, owner, { action: light, targets: areaTargets(fight, owner, light, actor).filter((x) => x !== owner) });
            },
            effectApplied: ({ fight, owner, actor, target, effect }) => {
                // crosscurrent-counter.json (8th, reaction): Athletics to Grapple whoever grabbed the magus; a success frees it and pulls the creature beside it.
                if (!cfg.feats.has("crosscurrent-counter") || target !== owner || !actor || actor.side === owner.side || owner.reactionUsed || effect.type !== "condition" || !["grabbed", "restrained"].includes(effect.slug)) return;
                owner.reactionUsed = true;
                const r = rollCheck(fight, owner, { base: cfg.skills.athletics, domains: DOMAINS.skill("athletics"), target: actor, dcBase: 10 + actor.spec.saves.fortitude, dcDomains: DOMAINS.saveDC("fortitude") });
                if (r.degree < 2) return;
                removeCondition(owner, effect.slug);
                addCondition(actor, { slug: r.degree === 3 ? "restrained" : "grabbed", source: owner.id, feature: "crosscurrent-counter", expiry: { of: owner.id, phase: "end", turns: 1 } });
                if (distance(owner, actor) > 5) moveToward(null, actor, owner, distance(owner, actor), 5);
            },
            turnStart: ({ fight, owner, actor }) => {
                if (actor !== owner) return;
                const m = stateOf(owner);
                m.struck = 0;
                if (m.stance && cfg.study === "inexorable-iron") owner.temp = Math.max(owner.temp, Math.max(1, Math.floor(cfg.level / 2)));
                if (owner.memory.hasted) owner.actionsLeft += 1;
                // Supreme Spellstrike (20th): quickened, the extra action to Strike or recharge Spellstrike.
                if (cfg.feats.has("supreme-spellstrike")) {
                    if (!m.charged) recharge(owner);
                    else owner.actionsLeft += 1;
                }
                // Resounding Cascade (16th): allies within 5 feet share the stance's base damage.
                if (cfg.feats.has("resounding-cascade") && m.stance) {
                    for (const a of alliesOf(fight, owner, false).filter((x) => isUp(x) && distance(owner, x) <= 5)) {
                        addEffect(a, { slug: "resounding-cascade", modifiers: [{ domains: ["melee-damage"], value: [1, 2, 3][t], type: "untyped" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                    }
                }
            },
            actionStart: ({ owner, actor, action, choice }) => {
                if (actor.side !== owner.side) {
                    // preternatural-parry.json (14th, reaction, a hand free): +2 circumstance to AC and saves against a Strike or a spell aimed at the magus, to the start of its next turn.
                    if (cfg.feats.has("preternatural-parry") && cfg.freeHand && !owner.reactionUsed && isUp(owner) && choice?.targets?.includes(owner) && (action.kind === "strike" || action.spell)) {
                        owner.reactionUsed = true;
                        addEffect(owner, { slug: "preternatural-parry", feature: "preternatural-parry", modifiers: [{ domains: ["ac", "saving-throw"], value: 2, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                    }
                    owner.memory.foeAction = action;
                    if (action.spell) owner.memory.enemySpellTargets = (choice?.targets ?? []).slice();
                }
                if (actor !== owner) return;
                const kind = action.kind === "strike" ? action : action.carried ? cfg.weapon : null;
                const target = choice?.targets?.[0];
                owner.effects = owner.effects.filter((e) => e.slug !== "cascade-now");
                if (!kind) return;
                const v = cascadeOn(null, owner, cfg, cfg.weapon, target);
                if (v) addEffect(owner, { slug: "cascade-now", feature: "arcane-cascade", modifiers: [{ domains: ["melee-damage"], value: v, type: "untyped" }] }, owner.id);
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                if (actor.side !== owner.side && action.spell && target === owner && degree <= 1) {
                    if (cfg.feats.has("spell-retaliation") && !stateOf(owner).charged) recharge(owner);
                    steal(owner, action, degree === 0);
                    capture(owner);
                }
                if (actor !== owner) return;
                const m = stateOf(owner);
                m.struck += 1;
                // Dimensional Disappearance's invisibility ends with a hostile act.
                owner.effects = owner.effects.filter((e) => e.slug !== "invisible");
                if (action.group === cfg.weapon.group && cfg.weapon.reload && isRanged(action)) {
                    m.loaded = false;
                    // exploding-bullet.json (4th): the round loaded with it scatters 5 feet, 1 fire a weapon die to all there, the target too.
                    if (m.bullet && degree >= 2) for (const x of fight.combatants) if (isUp(x) && x !== owner && distance(x, target) <= 5) dealDamage(fight, { actor: owner, target: x, byType: new Map([["fire", cfg.weapon.strikingDice]]), feature: "exploding-bullet" });
                    m.bullet = false;
                }
                // maelstrom-flow.json (10th): the frost rune, 1d6 cold.
                if (m.flow && degree >= 2 && isUp(target) && action.group === cfg.weapon.group) dealDamage(fight, { actor: owner, target, byType: new Map([["cold", rollFormula("1d6", fight.rng) * (degree === 3 ? 2 : 1)]]), feature: "maelstrom-flow" });
                // student-of-the-staff.json (4th): the club group's critical specialization (pushed 10 feet), and deadly d6 in the stance.
                if (cfg.feats.has("student-of-the-staff") && cfg.study === "twisting-tree" && degree === 3 && action.group === cfg.weapon.group && isUp(target)) {
                    if (m.stance) dealDamage(fight, { actor: owner, target, byType: new Map([["force", rollFormula(`${Math.max(1, cfg.weapon.strikingDice - 1)}d6`, fight.rng)]]), feature: "student-of-the-staff" });
                    if (isUp(target)) applyEffects(fight, owner, target, [{ type: "push", feet: 10 }], "student-of-the-staff");
                }
                // Runic Impression: flaming, 1d6 fire on a hit (doubled on a critical).
                if (owner.memory.runic && degree >= 2 && isUp(target) && action === cfg.weapon) {
                    dealDamage(fight, { actor: owner, target, byType: new Map([["fire", rollFormula("1d6", fight.rng) * (degree === 3 ? 2 : 1)]]), feature: "runic-impression" });
                }
            },
            actionEnd: ({ fight, owner, actor, action }) => {
                // sustaining-steel.json (10th, free): casting a spell from a slot heals the spell's rank, double in the stance.
                if (actor === owner && cfg.feats.has("sustaining-steel") && action.resource?.slot && isUp(owner)) heal(fight, owner, owner, (action.rank ?? 1) * (stateOf(owner).stance ? 2 : 1), "sustaining-steel");
                if (actor.side !== owner.side) owner.memory.foeAction = null;
                if (actor === owner) owner.effects = owner.effects.filter((e) => e.slug !== "cascade-now");
                // A slot spell cast in the web sets its strings alight to the start of the next turn.
                const web = stateOf(owner).web;
                if (actor === owner && web && action.resource?.slot) Object.assign(web, { glow: action.rank ?? 1, until: fight.round + 1 });
            },
            downed: ({ owner, target }) => {
                if (target === owner) stateOf(owner).stance = false;
            },
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                if (target !== owner || !actor || actor.side === owner.side) return;
                const m = stateOf(owner);
                if (!isSpell(owner.memory.foeAction)) return;
                // The stance's resistance to spells, Conjurer's Countermeasure's, and the sparkling targe's Shield Block.
                let r = (m.stance ? [1, 2, 3][t] : 0) + (owner.memory.countermeasure ?? 0);
                if (cfg.study === "sparkling-targe" && m.stance && owner.effects.some((e) => e.shieldRaised) && !owner.reactionUsed) {
                    owner.reactionUsed = true;
                    r += owner.spec.shield.hardness + [1, 2, 3][t];
                }
                const prevented = Math.min(hit.amount, r);
                if (prevented > 0) {
                    hit.amount -= prevented;
                    fight.telemetry.add(owner.seat, "mitigated", prevented, "arcane-cascade");
                }
            },
            rest: ({ owner }) => {
                if (cfg.feats.has("conflux-focus") && !owner.dead) owner.focus = owner.focusMax;
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Spells                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

/** The Spellstrike spells by rank (attack or save, 1–2 actions), the guides' order of preference. */
const SPELLSTRIKE_LINE = {
    1: ["thunderstrike"],
    2: ["briny-bolt", "thunderstrike"],
    3: ["lightning-bolt", "thunderstrike"],
    4: ["sudden-bolt", "lightning-bolt"],
    5: ["sudden-bolt", "lightning-bolt"],
    6: ["disintegrate", "chain-lightning"],
    7: ["disintegrate", "chain-lightning"],
    8: ["polar-ray", "disintegrate"],
    9: ["polar-ray", "chain-lightning"],
};
const EXPANSIVE = { 3: ["fireball", "lightning-bolt"], 4: ["fireball", "sudden-bolt"], 5: ["fireball", "sudden-bolt"] };

function preparedSpells(c, cfg) {
    const slots = waveSlots(cfg.level);
    const out = [];
    for (const [r, n] of Object.entries(slots)) {
        const rank = Number(r);
        const lineR = (cfg.feats.has("expansive-spellstrike") && cfg.squadLean && EXPANSIVE[rank]) || SPELLSTRIKE_LINE[rank];
        const extra = cfg.feats.has("versatile-spellstrike") && rank === Math.max(...Object.keys(slots).map(Number)) ? 1 : 0;
        const copies = new Map();
        for (let i = 0; i < n + extra; i++) copies.set(lineR[i % lineR.length], (copies.get(lineR[i % lineR.length]) ?? 0) + 1);
        for (const [slug, k] of copies) out.push(castSpell(slug, c, { rank, slot: rank, copies: k }));
    }
    return { actions: out, slots };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export function featsOf(study, level, picks = {}) {
    const l = line(study);
    const out = new Set();
    for (const lvl of [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]) {
        if (lvl > level) continue;
        const pick = picks[lvl] ?? l[lvl];
        if (pick && pick !== "none") out.add(pick);
    }
    return out;
}

/** Cascading Ray: 1d4 a rank of the Spellstrike's spell, 1d8 when a slot paid for it. */
const rayDice = (last) => `${Math.max(1, last.rank)}${last.slot ? "d8" : "d4"}`;

/** The Spellstrikes of 4th to 12th that change how the Strike is made or what else it does (`feats/class/magus/*.json`). */
function variantActions(cfg, carried) {
    const out = [];
    const took = (s) => cfg.feats.has(s);
    const slotted = carried.filter((s) => s.resource?.slot);
    const ranged = RANGED.has(cfg.study);
    const others = (fight, actor, t, caught) => fight.combatants.filter((x) => isUp(x) && x !== actor && x !== t && caught(x));
    const worthOf = (list, actor, n) => list.reduce((s, x) => s + (x.side === actor.side ? -1.5 : 1) * Math.min(n, x.hp), 0);
    if (took("distracting-spellstrike") && cfg.freeHand) {
        const dc = (t) => ({ domains: DOMAINS.skill("deception"), target: t, dcBase: 10 + (t.spec.perception ?? 0), dcDomains: PERCEPTION_DC });
        const base = (actor) => cfg.skills.deception + (stateOf(actor).stance ? tierOf(cfg.level) + 1 : 0);
        const variant = {
            id: "distracting-spellstrike",
            bonus: (fight, actor, t, p, state) => {
                if (has(t, "off-guard")) return 0;
                const f = checkOddsOf(actor, { base: base(actor), ...dc(t) });
                const better = strikeOutlook(fight, actor, cfg.weapon, t, { attacksMade: state.attacksMade, extraAC: -2 }).p;
                return (f[2] + f[3]) * (better[2] + better[3] - p[2] - p[3]) * 1.5 * scoreOf(fight, actor, { action: cfg.weapon, targets: [t] }, state) + 0.1;
            },
            before: (fight, actor, t) => {
                const r = rollCheck(fight, actor, { base: base(actor), ...dc(t) });
                if (r.degree >= 2 && !has(t, "off-guard")) addCondition(t, { slug: "off-guard", source: actor.id, feature: "distracting-spellstrike", expiry: { of: actor.id, phase: "end", turns: r.degree === 3 ? 2 : 1 } });
                return null;
            },
            after: (fight, actor, t) => { if (t.conditions.get("off-guard")?.feature === "distracting-spellstrike") removeCondition(t, "off-guard"); },
        };
        for (const s of carried) out.push(spellstrikeAction(cfg, s, { variant }));
    }
    if (took("lunging-spellstrike") && cfg.study === "twisting-tree") {
        // 5 feet more of reach a rank of the slot spell.
        for (const s of slotted) out.push(spellstrikeAction(cfg, s, { variant: { id: "lunging-spellstrike", weapon: { ...cfg.weapon, reach: (cfg.weapon.reach ?? 5) + 5 * s.rank } } }));
    }
    if (took("meteoric-spellstrike") && ranged) {
        // Twice the spell's rank to each creature in the line between, a friend too.
        for (const s of slotted) {
            const type = (Array.isArray(s.damage) ? s.damage[0]?.type : s.type) ?? "force";
            const between = (fight, actor, t) => others(fight, actor, t, (x) => inArea({ type: "line", from: actor, toward: centreOf(t), size: distance(actor, t) }, x));
            out.push(spellstrikeAction(cfg, s, { variant: {
                id: "meteoric-spellstrike",
                bonus: (fight, actor, t) => worthOf(between(fight, actor, t), actor, 2 * s.rank),
                after: (fight, actor, t) => { for (const x of between(fight, actor, t)) dealDamage(fight, { actor, target: x, byType: new Map([[type, 2 * s.rank]]), feature: "meteoric-spellstrike" }); },
            } }));
        }
    }
    if (took("unsheathing-the-sword-light") && ["sparkling-targe", "aloof-firmament"].includes(cfg.study)) {
        // Copies of the sword: twice the spell's rank within 10 feet of the target, as cold iron and silver.
        for (const s of slotted) {
            const near = (fight, actor, t) => others(fight, actor, t, (x) => distance(x, t) <= 10);
            out.push(spellstrikeAction(cfg, s, { variant: {
                id: "unsheathing-the-sword-light",
                bonus: (fight, actor, t) => worthOf(near(fight, actor, t), actor, 2 * s.rank),
                after: (fight, actor, t) => { for (const x of near(fight, actor, t)) dealDamage(fight, { actor, target: x, byType: new Map([[cfg.weapon.type, 2 * s.rank]]), physical: true, feature: "unsheathing-the-sword-light", action: { id: "sword-light", kind: "strike", damageTags: ["cold-iron", "silver"] } }); },
            } }));
        }
    }
    if (took("split-spellstrike") && cfg.study === "twofold-tine") {
        // A Strike with each weapon at two foes, the penalty rising between them, with a spell that could take both.
        for (const s of carried.filter(manyTargets)) out.push(spellstrikeAction(cfg, s, { variant: { id: "split-spellstrike", pairs: true } }));
    }
    if (took("sprinting-spellstrike") && !ranged) {
        // A straight run as long as the line spell, through enemies and unanswered; with Expansive Spellstrike the run is the line.
        for (const s of carried.filter((x) => x.area?.type === "line")) {
            const long = s.area.size;
            out.push(spellstrikeAction(cfg, s, { variant: {
                id: "sprinting-spellstrike",
                reaches: (actor, weapon, t) => !has(actor, "immobilized") && !has(actor, "grabbed") && !has(actor, "restrained") && !withinReach(actor, t, weapon.reach ?? 5) && distance(actor, t) <= long,
                bonus: () => 1,
                before: (fight, actor, t, spellAct) => {
                    const run = areaTargets(fight, actor, spellAct, t);
                    moveToward(null, actor, t, long, 5);
                    return run.includes(t) ? run : [t, ...run];
                },
                arrives: (actor, t) => withinReach(actor, t, cfg.weapon.reach ?? 5),
            } }));
        }
    }
    return out;
}

/** Keeping the weapon fit to strike: the firearm's round, the improvised weapon's replacement, and what its feats add. */
function handActions(cfg) {
    const out = [];
    const took = (s) => cfg.feats.has(s);
    const next = (fight, actor) => 0.9 * threatPerAction(fight, actor);
    if (cfg.weapon.reload) {
        out.push({
            // equipment/arquebus.json, reload 1; exploding-bullet.json makes the round as it loads it.
            id: took("exploding-bullet") ? "exploding-bullet" : "reload", kind: "custom", cost: 1, traits: ["manipulate"], feature: took("exploding-bullet") ? "exploding-bullet" : "reload",
            candidates: (fight, actor) => (stateOf(actor).loaded ? [] : [{ targets: [] }]),
            score: (fight, actor) => 1.15 * next(fight, actor),
            run: (fight, actor) => { Object.assign(stateOf(actor), { loaded: true, bullet: took("exploding-bullet") }); },
        });
        out.push({
            // Reloading Cascade: Arcane Cascade and the reload together.
            id: "reloading-cascade", kind: "custom", cost: 1, traits: ["concentrate", "magus", "manipulate", "stance"], feature: "volatile-spark",
            candidates: (fight, actor) => (stateOf(actor).loaded || stateOf(actor).stance ? [] : [{ targets: [] }]),
            score: (fight, actor) => 1.3 * next(fight, actor),
            run: (fight, actor) => { Object.assign(stateOf(actor), { loaded: true, bullet: took("exploding-bullet") }); enterStance(fight, actor, cfg); },
        });
    }
    if (cfg.weapon.improvised) {
        out.push({
            id: "improvise", name: "Pick up an improvised weapon", kind: "custom", cost: 1, traits: ["manipulate"], feature: "resurgent-maelstrom",
            candidates: (fight, actor) => (stateOf(actor).armed ? [] : [{ targets: [] }]),
            score: (fight, actor) => 1.3 * next(fight, actor),
            run: (fight, actor) => { stateOf(actor).armed = true; },
        });
        if (took("whirlpools-pull")) {
            // whirlpools-pull.json (8th, 1 action): another weapon to hand from within 15 feet, and the conflux spell in the same action.
            const tide = confluxSpells(cfg).find((a) => a.id === "turbulent-tide");
            const armed = (actor, fn) => { const m = stateOf(actor); const was = m.armed; m.armed = true; try { return fn(); } finally { m.armed = was; } };
            out.push({
                ...tide, id: "whirlpools-pull", feature: "whirlpools-pull",
                candidates: (fight, actor) => (stateOf(actor).armed ? [] : armed(actor, () => tide.candidates(fight, actor))),
                score: (fight, actor, cand, state) => armed(actor, () => tide.score(fight, actor, cand, state)) + next(fight, actor),
                run: (fight, actor, choice) => { stateOf(actor).armed = true; tide.run(fight, actor, choice); },
            });
        }
        if (took("maelstrom-flow")) {
            out.push({
                id: "maelstrom-flow", kind: "custom", cost: 1, traits: ["magus"], feature: "maelstrom-flow",
                candidates: (fight, actor) => (stateOf(actor).flow || !stateOf(actor).armed ? [] : [{ targets: [] }]),
                score: () => 2 * 3.5 * 0.6 * 3,
                run: (fight, actor) => { stateOf(actor).flow = true; },
            });
        }
    }
    if (took("dimensional-disappearance") && cfg.study === "laughing-shadow") {
        // dimensional-disappearance.json (10th): Dimensional Assault without its Strike, and Invisibility until a hostile act.
        out.push({
            id: "dimensional-disappearance", kind: "custom", cost: 1, traits: ["concentrate", "focus", "magus"], resource: { focus: 1 }, feature: "dimensional-disappearance",
            candidates: (fight, actor) => (actor.effects.some((e) => e.slug === "invisible") ? [] : [{ targets: [] }]),
            score: (fight, actor, cand, state) => (state.actionsLeft === 1 ? 0.5 * foesOf(fight, actor).filter((f) => distance(actor, f) <= 30).reduce((s, f) => s + threatPerAction(fight, f), 0) : 0) + (stateOf(actor).charged ? 0 : next(fight, actor)),
            run: (fight, actor) => { addEffect(actor, { slug: "invisible", hidden: true, feature: "dimensional-disappearance" }, actor.id); recharge(actor); },
        });
    }
    return out;
}

function stolenAction(cfg) {
    if (!cfg.feats.has("stolen-spell")) return [];
    const aimed = (fight, actor, s) => (s.kind === "strike" ? foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= (s.range ?? 30)).map((f) => ({ targets: [f] })) : [{ targets: areaTargets(fight, actor, s, foesOf(fight, actor)[0]) }].filter((c) => c.targets.length));
    return [{
        id: "stolen-spell", kind: "custom", cost: 2, traits: ["concentrate", "magus"], feature: "stolen-spell",
        candidates: (fight, actor) => { const s = stateOf(actor).stolen; return s ? aimed(fight, actor, s) : []; },
        score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: stateOf(actor).stolen, targets: cand.targets }, state),
        run: (fight, actor, choice) => {
            const s = stateOf(actor).stolen;
            stateOf(actor).stolen = null;
            if (s.kind === "strike") strike(fight, actor, { action: s, targets: choice.targets });
            else saveAction(fight, actor, { action: s, targets: choice.targets.filter(isUp) });
        },
    }];
}

/** knowledge-is-power.json (6th): a critical success at the analysis gives the party +1 circumstance to attack the creature, and to AC and saves against it. */
function knowledge(cfg) {
    return (fight, actor, t) => {
        const r = rollCheck(fight, actor, { base: cfg.skills.arcana, domains: DOMAINS.skill("arcana"), dcBase: levelDC(t.level ?? cfg.level) });
        if (r.degree !== 3) return;
        for (const a of alliesOf(fight, actor).filter(isUp)) addEffect(a, { slug: "knowledge-is-power", feature: "knowledge-is-power", modifiers: [{ domains: ["attack", "ac", "saving-throw"], value: 1, type: "circumstance" }], expiry: { of: actor.id, phase: "end", turns: 2 } }, actor.id);
    };
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = CLS } = {}) {
    const study = STUDIES.includes(subclass) ? subclass : meta.defaultSubclass;
    const feats = featsOf(study, level, picks);
    const w = WEAPONS[study];
    const dexy = !!w.attribute;
    const attributes = dexy ? { dex: "key", int: "high", con: "mid", str: "low", wis: "low", cha: "dump" } : { str: "key", int: "high", con: "mid", dex: "low", wis: "low", cha: "dump" };
    const armor = dexy || study === "aloof-firmament" ? ARMOR.light : ARMOR.medium;
    const c = chassisFor(CLS, { level, key: dexy ? "dex" : "str", attributes, armor, weapon: { category: "martial" }, spellAttribute: "int" });
    const strikingDice = runes.strikingDice(level);
    let weapon = weaponStrike(c, { ...w, attribute: dexy ? "dex" : "str", damageAttribute: w.range ? null : "str" });
    if (w.propulsive) weapon = { ...weapon, damage: weapon.damage.replace(/([+-]\d+)?$/, (m) => { const flat = (m ? Number(m) : 0) + Math.floor(c.attr.str / 2); return flat ? (flat > 0 ? `+${flat}` : `${flat}`) : ""; }) };
    weapon = { ...weapon, group: w.id, strikingDice };
    const laughSpeed = study === "laughing-shadow" ? 5 : 0;
    if (w.reload) weapon.reload = true;
    if (study === "resurgent-maelstrom") weapon.improvised = true;
    // starlit-eyes.json (4th): flat checks against the concealed and the hidden 1 easier, 2 in the stance (up from 7th).
    if (feats.has("starlit-eyes") && w.range) weapon.flatEase = level >= 7 ? 2 : 1;
    // Raise a Tome fills the hand the laughing shadow and the aloof firmament keep free.
    const tome = feats.has("raise-a-tome") && ["laughing-shadow", "aloof-firmament"].includes(study);
    const cfg = { level, study, feats, weapon, speed: 25 + laughSpeed, squadLean: false, spellMod: c.spellAttack, freeHand: ["laughing-shadow", "aloof-firmament", "unfurling-brocade"].includes(study) && !tome };
    cfg.skills = {
        arcana: skillModifier(c.attr.int, primarySkill(level), level),
        athletics: skillModifier(c.attr.str, secondarySkill(level), level),
        deception: skillModifier(c.attr.cha, feats.has("distracting-spellstrike") ? secondarySkill(level) : 0, level),
    };
    const cr = cantripRank(level);
    // cantrip-expansion.json (2nd): two more prepared, for the types the first two lack.
    const cantrips = [...(RANGED.has(study) ? ["frostbite", "electric-arc"] : ["ignition", "gouging-claw"]), ...(feats.has("cantrip-expansion") ? (RANGED.has(study) ? ["ignition", "void-warp"] : ["frostbite", "electric-arc"]) : [])];
    const cantripActs = cantrips.map((slug) => castSpell(slug, c, { rank: cr }));
    const { actions: slotActs, slots } = preparedSpells(c, cfg);
    for (const a of slotActs) a.spread = ["burst", "cone", "line"].includes(a.area?.type);
    const carried = [...cantripActs, ...slotActs];
    const actions = [weapon, cascadeAction(cfg), rechargeAction("recharge-spellstrike")];
    for (const s of carried) actions.push(spellstrikeAction(cfg, s));
    actions.push(...variantActions(cfg, carried), ...handActions(cfg), ...stolenAction(cfg));
    // Spell Swipe and Whirlwind Spell take melee Strikes only.
    if (feats.has("spell-swipe") && !RANGED.has(study)) for (const s of carried) actions.push(spellstrikeAction(cfg, s, { swipe: true }));
    if (feats.has("dispelling-spellstrike")) for (const s of carried) actions.push(spellstrikeAction(cfg, s, { dispel: true }));
    // spell-crash.json (6th, 2 actions): with Spellstrike charged, a prepared slot spell goes off as a 20-foot emanation of 1d10 force a rank, basic Reflex against the spell DC.
    if (feats.has("spell-crash")) {
        for (const r of Object.keys(slots).map(Number).filter((x) => x >= 1)) {
            const crash = { id: `spell-crash-${r}`, kind: "save", dc: "spell", save: "reflex", basic: true, damage: `${r}d10`, type: "force", area: { type: "emanation", size: 20 }, traits: ["arcane", "force", "magus"], feature: "spell-crash" };
            actions.push({
                id: crash.id, kind: "custom", cost: 2, traits: ["magus", "arcane", "force"], resource: { slot: r }, rank: r, feature: "spell-crash",
                candidates: (fight, actor) => {
                    if (!stateOf(actor).charged) return [];
                    const caught = areaTargets(fight, actor, crash, null);
                    return caught.length >= 2 ? [{ targets: caught }] : [];
                },
                score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: crash, targets: cand.targets }, state),
                run: (fight, actor, choice) => {
                    stateOf(actor).charged = false;
                    saveAction(fight, actor, { action: crash, targets: choice.targets.filter(isUp) });
                },
            });
        }
    }
    // cascading-ray.json (10th, 1 action): after a successful Spellstrike of an energy spell, a 120-foot ray from the creature struck at a new target, 1d4 a rank of the spell.
    if (feats.has("cascading-ray")) {
        const ENERGY = new Set(["acid", "cold", "electricity", "fire", "force", "sonic", "vitality", "void"]);
        actions.push({
            id: "cascading-ray", kind: "custom", cost: 1, traits: ["attack", "magus"], feature: "cascading-ray",
            candidates: (fight, actor) => {
                const last = stateOf(actor).lastStrike;
                if (!last || last.round !== fight.round || !ENERGY.has(last.type)) return [];
                const from = last.hit[last.hit.length - 1];
                return foesOf(fight, actor).filter((f) => isUp(f) && !last.hit.includes(f) && distance(from, f) <= 120).map((f) => ({ targets: [f] }));
            },
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: { kind: "strike", attack: c.spellAttack, damage: rayDice(stateOf(actor).lastStrike), type: stateOf(actor).lastStrike.type, range: 120, spell: true }, targets: cand.targets }, { ...state, attacksMade: 1 }),
            run: (fight, actor, choice) => {
                const last = stateOf(actor).lastStrike;
                stateOf(actor).lastStrike = null;
                strike(fight, actor, { action: { id: "cascading-ray", kind: "strike", attack: c.spellAttack, damage: rayDice(last), type: last.type, range: 120, spell: true, traits: ["attack", "magus"] }, targets: choice.targets }, { attacksMade: 1 });
            },
        });
    }
    if (feats.has("shattering-spellstrike")) for (const s of carried) actions.push(spellstrikeAction(cfg, s, { extraForce: true }));
    // overwhelming-spellstrike.json (12th): the spell ignores the level in resistance to acid, cold, electricity, fire and sonic damage.
    if (feats.has("overwhelming-spellstrike")) {
        for (const s of carried.filter((x) => (x.damage ?? x.type))) {
            const a = spellstrikeAction(cfg, { ...s, id: `${s.id}-overwhelming`, ignoresResistance: [{ amount: level, types: "energy" }] });
            actions.push({ ...a, feature: "overwhelming-spellstrike" });
        }
    }
    // devastating-spellstrike.json (4th, inexorable iron): foes within 5 feet of the target take 2 (3 at 9th, 4 at 14th, 5 at 19th) of the spell's damage type.
    if (feats.has("devastating-spellstrike")) {
        const n = level >= 19 ? 5 : level >= 14 ? 4 : level >= 9 ? 3 : 2;
        for (const s of carried.filter((x) => (x.damage ?? x.type))) {
            const base = spellstrikeAction(cfg, s);
            const type = Array.isArray(s.damage) ? s.damage[0].type : s.type;
            actions.push({
                ...base, id: `devastating-${base.id}`, feature: "devastating-spellstrike",
                run: (fight, actor, choice) => {
                    base.run(fight, actor, choice);
                    const centre = choice.targets[0];
                    for (const f of foesOf(fight, actor)) if (f !== centre && isUp(f) && distance(f, centre) <= 5) dealDamage(fight, { actor, target: f, byType: new Map([[type, n + (stateOf(actor).stance ? [1, 2, 3][tierOf(cfg.level)] : 0)]]), feature: "devastating-spellstrike" });
                },
            });
        }
    }
    if (feats.has("maguss-analysis")) actions.push(rechargeAction("maguss-analysis", { analyse: feats.has("knowledge-is-power") ? knowledge(cfg) : null }));
    if (feats.has("running-recharge")) actions.push(rechargeAction("running-recharge", { stride: true }));
    if (feats.has("rapid-recharge")) actions.push({ ...rechargeAction("rapid-recharge"), cost: 0, traits: ["magus"], frequency: { per: "day", max: 1 }, score: (fight, actor) => 1.5 * threatPerAction(fight, actor) });
    if (feats.has("recharging-flurry")) {
        // Recharging Flurry (4th): a Strike with each weapon, then Spellstrike recharged.
        actions.push({
            id: "recharging-flurry", kind: "custom", cost: 2, traits: ["magus", "flourish", "attack"], attacksCounted: 2,
            candidates: (fight, actor) => (stateOf(actor).charged ? [] : foesOf(fight, actor).filter((f) => inReach(actor, weapon, f)).map((f) => ({ targets: [f] }))),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: weapon, targets: cand.targets }, state) + scoreOf(fight, actor, { action: weapon, targets: cand.targets }, { ...state, attacksMade: state.attacksMade + 1 }) + 0.9 * threatPerAction(fight, actor),
            run: (fight, actor, choice) => { for (let i = 0; i < 2; i++) if (isUp(choice.targets[0])) strike(fight, actor, { action: weapon, targets: choice.targets }); recharge(actor); },
        });
    }
    if (feats.has("whirlwind-spell") && !RANGED.has(study)) {
        for (const s of carried.filter((x) => x.resource)) {
            actions.push({ ...spellstrikeAction(cfg, s, { swipe: true }), id: `whirlwind-spell:${s.id}`, candidates: (fight, actor) => { const r = foesOf(fight, actor).filter((f) => inReach(actor, weapon, f)); return stateOf(actor).charged && r.length >= 2 ? [{ targets: r }] : []; } });
        }
    }
    if (feats.has("arcane-fists")) actions.push(weaponStrike(c, { id: "fist", die: "d6", type: "bludgeoning", traits: ["agile", "finesse", "unarmed"] }));
    // Double Spellstrike (19th): two slot spells (combined rank 10 or less) on one Strike, once a day — the top two ranks' first spells.
    if (level >= LEVEL.double) {
        const [a, b] = slotActs.slice(0, 2);
        if (a && b) {
            const one = spellstrikeAction(cfg, a);
            actions.push({
                ...one, id: "double-spellstrike", resource: undefined, frequency: { per: "day", max: 1 },
                candidates: (fight, actor) => (actor.slots[a.rank] > 0 && actor.slots[b.rank] > 0 ? one.candidates(fight, actor) : []),
                score: (fight, actor, cand, state) => one.score(fight, actor, cand, state) + spellWorth(fight, actor, b, cand.targets[0], strikeOutlook(fight, actor, weapon, cand.targets[0], { attacksMade: state.attacksMade }).p, state),
                run: (fight, actor, choice) => {
                    actor.slots[a.rank] -= 1;
                    actor.slots[b.rank] -= 1;
                    const t = choice.targets[0];
                    const made = actor.attacksMade;
                    stateOf(actor).charged = false;
                    const r = strike(fight, actor, { action: weapon, targets: [t] }, { attacksMade: made });
                    deliver(fight, actor, a, t, r?.degree ?? 0, cfg);
                    deliver(fight, actor, b, t, r?.degree ?? 0, cfg);
                    actor.attacksMade = made + 2;
                },
            });
        }
    }
    actions.push(...confluxSpells(cfg));
    const focus = Math.min(3, 1 + ["force-fang", "runic-impression", "hasted-assault", "conjurers-countermeasure"].filter((f) => feats.has(f)).length);
    const shield = study === "sparkling-targe" ? { ac: 2, hardness: shieldHardness(level) } : tome ? { ac: 2, hardness: feats.has("shielded-tome") ? shieldHardness(level) : 3 } : null;
    // emergency-targe.json (4th, reaction): a hit raises the shield (+2), or the shield cantrip (+1), before it is judged.
    const targe = feats.has("emergency-targe") ? [martialPlugin({ acReactions: [{
        id: "emergency-targe", bonus: shield ? 2 : 1, when: (fight, owner, attacker, target) => target === owner && !owner.effects.some((e) => e.shieldRaised || e.slug === "shield-cantrip"),
        after: (fight, owner) => (shield ? raiseShield(owner) : addEffect(owner, { slug: "shield-cantrip", feature: "emergency-targe", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id)),
    }] })] : [];
    const reactions = [...(shield ? ["shield-block"] : []), ...(feats.has("reactive-strike") ? ["reactive-strike"] : [])];
    return {
        id: seat, name: "Magus", side: "party", level,
        hp: c.hp, ac: c.ac, speed: cfg.speed, perception: c.perception, saves: c.saves, classDC: c.classDC, tradition: "arcane", spellDC: c.spellDC,
        attributes: c.attr, skills: cfg.skills,
        saveAdjustments: saveAdjustmentsAt(CLS, level),
        ...(RANGED.has(study) ? { formation: "back", backDistance: 25 } : {}),
        ...(shield ? { shield } : {}),
        ...(reactions.length ? { reactions } : {}),
        resources: { slots, focus },
        actions,
        plugins: [magusPlugin(cfg), ...targe, ...(feats.has("steady-spellcasting") || feats.has("steady-spellcasting-magus") ? [steadyPlugin()] : [])],
        policy: casterPolicy((cand, h) => {
            // A spell a magus prepared is cast through Spellstrike, never on its own.
            if (cand.action.spell && cand.action.kind !== "custom") return 0;
            // A plain Strike needs the gun loaded and the improvised weapon whole.
            if (cand.action === weapon && (weapon.reload || weapon.improvised) && !inReach(h.actor, weapon, cand.targets[0])) return 0;
            // With Spellstrike charged, a plain Strike is worth less than the Spellstrike it delays.
            return undefined;
        }),
        coverage: coverageOf(meta, [...classFeatureSlugs(CLS, level), study, ...feats]),
        notes: { study, weapon: w.id, armor: armor.name, feats: [...feats], slots },
    };
}
