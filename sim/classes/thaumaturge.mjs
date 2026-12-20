/**
 * Thaumaturge (Dark Archive Remastered): a Charisma martial who Exploits a Vulnerability and swings a one-handed weapon
 * empowered by an implement. One spec per first implement (the ten `class-features/<implement>.json`); the second
 * implement (5th) and the third (15th) are Slots.
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) and the Paizo snapshot:
 *
 * - **Chassis** (snapshot): 8 Hit Points; weapons trained → expert 5 → master 13; light and medium armor trained →
 *   expert 11 → master 19; Perception expert → master 9; class DC trained → expert 9 → master 17; Disciplined Mind (7),
 *   Perfected Mind (13), Earned Resilience (15) as save steps; Weapon Specialization 7, greater 15.
 * - **Exploit Vulnerability** (`actions/class/thaumaturge/exploit-vulnerability.json`): 1 action, once a round, an
 *   Esoteric Lore check (Charisma; trained, expert 3, master 7, legendary 15) against the creature's standard DC by
 *   level. A failure or better gives **personal antithesis**: weakness 2 + half the level to the thaumaturge's Strikes;
 *   a critical failure leaves the thaumaturge off-guard. Mortal weakness needs a weakness the benchmark's creatures do
 *   not have, so it is never chosen. The weakness is added once per Strike that deals damage (the plugin's
 *   `beforeDamage`), not doubled on a critical hit.
 * - **Implement's Empowerment**: +2 damage per weapon die on Strikes (a one-handed weapon and the implement).
 * - **Intensify Vulnerability** (9th, `actions/…/intensify-vulnerability.json`): 1 action, once a round, not in a round
 *   Exploit Vulnerability was used; the first implement's intensify benefit until the next turn.
 * - **Implements** (initiate · adept 7th for the first, 11th for the second · intensify 9th · paragon 17th):
 *     weapon   Implement's Interruption (a reaction Strike, no penalty, when the target moves, manipulates or
 *              concentrates in reach); critical specialization at 5th; intensify +2 status to attack the target
 *     amulet   Amulet's Abeyance (a reaction: resistance 2 + level to the target's damage to you or an ally within
 *              15 ft); adept: resistance 5 (10 at 15th) to that type until your next turn; intensify +2 status AC and
 *              saves against it; paragon: every ally within 15 ft
 *     regalia  frightened allies within 15 ft lose 1 more at your turn's end; adept: +2 status damage to you and
 *              allies within 15 ft (+3 at 11th, +4 at 17th); intensify: a hit gives an ally +1 circumstance (+2 on a
 *              critical hit) to attack the target
 *     bell     Ring Bell (a reaction to the target's Strike or spell within 30 ft: Will, enfeebled 1 / 2, or Fortitude,
 *              stupefied 1 / 2, until your next turn's end; 3 rounds adept; 2 / 3 paragon); intensify −2 to those saves
 *     chalice  Drink from the Chalice (1 action, once a round): a sip, temporary HP equal to the level; or drained once
 *              per 10 minutes, 3 × level healing; adept doubles the sip after a critical hit or bleed (not modelled)
 *     mirror   Mirror's Reflection (1 action): in two places at once — read as the target flanked (off-guard) until
 *              your next turn; adept: shards, 2 + half the level to foes adjacent when an adjacent foe damages you;
 *              intensify: concealed (read as concealed to every foe)
 *     shield   Shield Block with a steel shield; at 5th, Raise a Shield free with Exploit Vulnerability; adept: blocks
 *              spell damage too; intensify: Hardness + Charisma
 *     tome     adept: a Recall Knowledge at each turn's start, +1 circumstance to the next attack on a success;
 *              intensify: a d20 set aside, used for the next Strike at the target when it is 11 or more
 *     wand     Fling Magic (2 actions: (⌈level/2⌉+2)d4 basic Reflex at class DC, 60 ft; boosted to d6 once, recharged
 *              at the next turn's end); adept: 120 ft and 1d10 persistent fire on a failure; intensify +level damage;
 *              paragon: a 20-ft burst
 *     lantern  revelation and light: nothing a benchmark fight hides
 *
 * Sources for the Default lines (summarised, not quoted):
 *   [RB-T]  RPGBOT remastered thaumaturge, implements and feats, https://rpgbot.net/p2/characters/classes/remastered-thaumaturge/
 *           — Charisma key, a one-handed weapon and medium armor; weapon, regalia and amulet the combat implements.
 *   [WR-T]  the-whiteroom thaumaturge optimisation guide, https://the-whiteroom.github.io/thaumaturge-optimisation-guide
 *           — implement pairs; bell the weakest; Twin Weakness no better than two Strikes on average.
 *   [RD-T]  r/Pathfinder2e, https://www.reddit.com/r/Pathfinder2e/comments/1qh8uuu/ (remaster changes) and
 *           https://www.reddit.com/r/Pathfinder2e/comments/1q7orqy/ (one action, one reaction, one passive implement).
 *   [AoN]   https://2e.aonprd.com/Actions.aspx?ID=3545, https://2e.aonprd.com/Actions.aspx?ID=3547
 */
import { at, runes, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, has, removeCondition } from "../rules/conditions.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { dealDamage, heal, saveAction, strike } from "../engine/actions.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { alliesOf, distance, foesOf, isUp, reachOf, isSpellAction, withinReach } from "../engine/state.mjs";
import { scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { aimed, extraActions, extraPlugin, linked, scrolls } from "./thaumaturge/extras.mjs";
import { stupefied } from "./wizard.mjs";
import { catalogueMarks, checkOddsOf, chassisFor, classFeatureSlugs, coverageOf, primarySkill, rollCheck, saveAdjustmentsAt, shieldHardness, skillModifier } from "./paizo.mjs";

const CLS = "thaumaturge";
const IMPLEMENTS = ["weapon", "amulet", "regalia", "bell", "chalice", "lantern", "mirror", "shield", "tome", "wand"];

/** The guides' pairings: second (5th) and third (15th) implement, and which takes the paragon benefit. */
const PAIRS = {
    weapon: [5, "regalia", "amulet", "weapon"], regalia: [5, "weapon", "amulet", "regalia"], amulet: [5, "weapon", "regalia", "amulet"],
    mirror: [5, "weapon", "amulet", "mirror"], shield: [5, "weapon", "amulet", "shield"], tome: [5, "weapon", "regalia", "tome"],
    wand: [5, "regalia", "bell", "wand"], chalice: [5, "weapon", "amulet", "chalice"], lantern: [5, "weapon", "regalia", "weapon"],
    bell: [5, "weapon", "regalia", "weapon"],
};

// Re-picked from the Swaps for Band v4 (#207): 8 Root to Life, as Elaborate Talisman Esoterica needs Talisman Esoterica.
const COMMON = { 1: "diverse-lore", 2: "esoteric-warden", 4: "paired-link", 6: "sympathetic-vulnerabilities", 8: "root-to-life", 10: "twin-weakness", 12: "shared-warding", 14: "esoteric-reflexes", 16: "implements-flight", 18: "implements-assault", 20: "wonder-worker" };
const DEVIATE = { wand: { 8: "cursed-effigy" }, bell: { 8: "cursed-effigy" } };
const line = (impl) => ({ ...COMMON, ...(DEVIATE[impl] ?? {}) });
const PLAYS = {
    1: ["diverse-lore", "root-to-life", "divine-disharmony", "scroll-thaumaturgy"], 2: ["esoteric-warden", "talisman-esoterica"], 4: ["paired-link", "breached-defenses"], 6: ["sympathetic-vulnerabilities", "scroll-esoterica"],
    8: ["elaborate-talisman-esoterica", "cursed-effigy"], 10: ["twin-weakness", "share-weakness"], 12: ["shared-warding", "elaborate-scroll-esoterica"],
    14: ["esoteric-reflexes", "grand-talisman-esoterica"], 16: ["implements-flight", "sever-magic", "seven-part-link"], 18: ["implements-assault", "intense-implement", "grand-scroll-esoterica"], 20: ["wonder-worker", "ubiquitous-weakness"],
};
/** The feats a feat is built on: without one it does nothing. */
const AFTER = {
    "scroll-esoterica": "scroll-thaumaturgy", "elaborate-scroll-esoterica": "scroll-esoterica", "grand-scroll-esoterica": "elaborate-scroll-esoterica",
    "elaborate-talisman-esoterica": "talisman-esoterica", "grand-talisman-esoterica": "talisman-esoterica", "seven-part-link": "paired-link",
    "shared-warding": "esoteric-warden", "ubiquitous-weakness": "share-weakness",
};
const slots = {};
for (const [lvl, list] of Object.entries(PLAYS)) slots[lvl] = [COMMON[lvl], ...new Set(list.filter((s) => s !== COMMON[lvl]).concat(Object.values(DEVIATE).map((d) => d[lvl]).filter(Boolean)))];
// The later implements: a Slot of their own (5th: second, 15th: third), the default from the first implement's pairing.
slots[5] = ["paired", ...IMPLEMENTS];
slots[15] = ["paired", ...IMPLEMENTS];

const BENEFITS = IMPLEMENTS.flatMap((i) => [`initiate-benefit-${i}`, `adept-benefit-${i}`, `paragon-benefit-${i}`]);
const NO_WEAKNESS = "mortal weakness only, and no benchmark creature has a weakness";

export const meta = {
    id: CLS,
    name: "Thaumaturge",
    catalogue: { class: CLS },
    subclasses: IMPLEMENTS,
    defaultSubclass: "chalice",
    slots,
    handles: [
        ...new Set(Object.values(PLAYS).flat().filter((s) => !["diverse-lore", "implements-flight", "scroll-thaumaturgy"].includes(s))),
        ...IMPLEMENTS, ...BENEFITS.filter((b) => !b.endsWith("lantern")),
        "first-implement-and-esoterica", "esoteric-lore", "implements-empowerment", "exploit-vulnerability", "reflex-expertise", "weapon-expertise",
        "second-implement", "implement-adept", "weapon-specialization", "disciplined-mind", "intensify-vulnerability", "thaumaturgic-expertise",
        "medium-armor-expertise", "second-adept", "weapon-mastery", "perfected-mind", "greater-weapon-specialization", "third-implement",
        "earned-resilience", "implement-paragon", "thaumaturgic-mastery", "unlimited-esoterica", "medium-armor-mastery",
    ],
    partial: {
        "paired-link": "the link reaches for the chalice, Share Weakness and Root to Life; no ally here casts a touch spell",
        "seven-part-link": "as Paired Link, for up to six",
        "root-to-life": "the 1-action form",
        "scroll-esoterica": "one spell for each rank, an action more to draw it",
        "wonder-worker": "Eclipse Burst or Spirit Song at 8th rank",
        "talisman-esoterica": "one talisman for each fight, chosen by level",
        "grand-talisman-esoterica": "Tiger Menuki's sweep is not played",
        "divine-disharmony": "in reach, where its Strikes follow",
        "adept-benefit-chalice": "the doubled sip after a critical hit or bleed is not played",
        "adept-benefit-weapon": "a failed Interruption's 1 damage is not played",
        "paragon-benefit-weapon": "an action cannot be disrupted from a reaction here",
        "initiate-benefit-mirror": "the reflection is read as the target flanked until the next turn",
        "paragon-benefit-mirror": "the Strike with the reflection is not played",
        "paragon-benefit-regalia": "only the frightened reduction and the damage aura",
        "initiate-benefit-tome": "the skills and Recall Knowledge bonus change nothing in a fight",
        "paragon-benefit-tome": "the initiative roll with Esoteric Lore is not played",
        "paragon-benefit-chalice": "condition reduction and counteracting afflictions are not played",
        "paragon-benefit-shield": "allies within 15 ft do not share the shield's bonus",
        "sympathetic-vulnerabilities": "personal antithesis reaches creatures of the same benchmark archetype",
    },
    marks: catalogueMarks({
        modelled: { "a proficiency step, from the snapshot's chassis": ["perception-mastery"] },
        inert: {
            "outside combat": ["haunt-ingenuity", "thaumaturges-demesne", "unlimited-demesne"],
            "Recall Knowledge: nothing in a fight": ["diverse-lore", "know-it-all"],
            "the standard gear holds no scrolls; the temporary ones are Scroll Esoterica's": ["scroll-thaumaturgy"],
            "the Build's weapon is never reloaded": ["ammunition-thaumaturgy"],
            "no implement is ever out of hand here": ["call-implement"],
            "the wealth curve's invested items have no activations": ["one-more-activation", "thaumaturges-investiture", "intensify-investiture"],
            "a familiar's abilities never act in the benchmark's fights": ["familiar", "enhanced-familiar", "incredible-familiar"],
            "flight changes nothing: the grid has no height": ["implements-flight"],
        },
        unmodelled: {
            "its light is not played: a few Roster creatures turn invisible (4th-rank Invisibility), none Hides or disguises itself": ["lantern", "initiate-benefit-lantern", "adept-benefit-lantern", "paragon-benefit-lantern"],
            "the Roster's teleports are Inert": ["trespass-teleportation"],
            "misfortune is read as a penalty (Ill Omen), not as a second die": ["turn-away-misfortune"],
        },
    }),
};

/* ------------------------------------------------------------------------------------------------ */
/*  Exploit Vulnerability                                                                            */
/* ------------------------------------------------------------------------------------------------ */

const DC_BY_LEVEL = [13, 14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
const levelDC = (level) => DC_BY_LEVEL[Math.max(-1, Math.min(25, level)) + 1];

function stateOf(owner) {
    return (owner.memory.thaum ??= { target: null, kind: null, exploitedRound: -1, intensifiedRound: -1, intensify: null, reactions: 0, aside: null, tomeBonus: null, boostReady: true, boostAt: 0, drained: false, chaliceRound: -1, warden: null });
}

/** Whether `target` carries the thaumaturge's antithesis (the target, or one of its kind with Sympathetic Vulnerabilities). */
/** The highest weakness a creature has, whatever its type: what Mortal Weakness would apply to a Strike. */
function highestWeakness(target) {
    return Math.max(0, ...Object.entries(target?.spec?.iwr?.weaknesses ?? {}).filter(([k]) => !/area|splash/.test(k)).map(([, v]) => v));
}

/** The highest resistance a Strike could get past (one with an exception: silver, cold iron, adamantine, magic): its type and amount. */
function breachable(target) {
    const iwr = target?.spec?.iwr;
    let best = null;
    for (const key of Object.keys(iwr?.exceptions ?? {})) {
        const v = iwr.resistances?.[key] ?? 0;
        if (v > (best?.amount ?? 0)) best = { type: key, amount: v };
    }
    return best;
}

/** What the weakness adds to a Strike at the target: the antithesis's 2 + half the level, or the mortal weakness found. */
const amountOn = (owner, cfg) => stateOf(owner).amount ?? cfg.weakness;

function antithesisOn(owner, cfg, target) {
    const m = stateOf(owner);
    if (!m.target || !target) return false;
    return target === m.target || (cfg.feats.has("sympathetic-vulnerabilities") && target.name === m.target.name);
}

function exploitAction(cfg) {
    return {
        id: "exploit-vulnerability", kind: "custom", cost: cfg.level >= 19 ? 0 : 1, traits: ["esoterica", "manipulate", "thaumaturge"], feature: "exploit-vulnerability",
        candidates: (fight, actor) => {
            const m = stateOf(actor);
            if (m.exploitedRound === fight.round) return [];
            return foesOf(fight, actor).filter((f) => !antithesisOn(actor, cfg, f) && distance(actor, f) <= 60).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand) => {
            const t = cand.targets[0];
            const p = checkOddsOf(actor, { base: cfg.lore, domains: DOMAINS.skill("esoteric-lore"), dcBase: levelDC(t.level) });
            const { p: hit } = strikeOutlook(fight, actor, cfg.weapon, t, { attacksMade: 0 });
            // The weakness on the Strikes left in the fight: about two a round while the creature stands.
            const rounds = Math.min(3, Math.max(1, (t.hp + t.temp) / Math.max(1, 2 * threatPerAction(fight, actor))));
            const current = stateOf(actor).target;
            const switching = current && isUp(current) ? 0.4 : 1;
            const mortal = Math.max(0, highestWeakness(t) - cfg.weakness) * (p[2] + p[3]);
            return switching * (1 - p[0]) * (cfg.weakness + mortal) * (hit[2] + hit[3]) * 2 * rounds - p[0] * 2;
        },
        run: (fight, actor, choice) => {
            const m = stateOf(actor);
            const t = choice.targets[0];
            m.exploitedRound = fight.round;
            const r = rollCheck(fight, actor, { base: cfg.lore, domains: DOMAINS.skill("esoteric-lore"), dcBase: levelDC(t.level) });
            if (r.degree === 0) {
                addCondition(actor, { slug: "off-guard", source: t.id, expiry: { of: actor.id, phase: "start", turns: 1 } });
                return;
            }
            m.target = t;
            m.kind = "antithesis";
            m.amount = cfg.weakness;
            m.sharedWith = null;
            // A success recalls the highest weakness: mortal weakness applies it, when it beats the antithesis's 2 + half the level.
            const weak = highestWeakness(t);
            const breach = cfg.feats.has("breached-defenses") && r.degree >= 2 ? breachable(t) : null;
            if (r.degree >= 2 && weak > cfg.weakness && !(breach && breach.amount >= weak)) {
                m.kind = "mortal";
                m.amount = weak;
                // ubiquitous-weakness.json (20th): every ally within 30 feet applies it too.
                if (cfg.feats.has("ubiquitous-weakness")) m.sharedWith = new Set(alliesOf(fight, actor, false).filter((a) => isUp(a) && distance(a, actor) <= 30).map((a) => a.id));
            }
            // breached-defenses.json (4th): in place of the weakness, the Strikes bypass the target's highest resistance that has an exception.
            actor.effects = actor.effects.filter((e) => e.slug !== "breached-defenses");
            if (breach && breach.amount >= (m.kind === "mortal" ? m.amount : cfg.weakness)) {
                m.amount = 0;
                addEffect(actor, { slug: "breached-defenses", feature: "breached-defenses", ignoresResistance: [{ amount: Infinity, types: [breach.type], only: t.id }] }, actor.id);
            }
            // Esoteric Warden (2nd): +1 status to AC and the next save against it (+2 on a critical success); Shared
            // Warding (12th) gives it to every ally within 30 ft.
            if (cfg.feats.has("esoteric-warden") && r.degree >= 2) {
                const v = r.degree === 3 ? 2 : 1;
                const who = cfg.feats.has("shared-warding") ? alliesOf(fight, actor).filter((a) => isUp(a) && distance(a, actor) <= 30) : [actor];
                for (const a of who) addEffect(a, { slug: "esoteric-warden", feature: "esoteric-warden", modifiers: [{ domains: ["ac", "saving-throw"], value: v, type: "status" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
            }
            if (cfg.has("shield") && cfg.level >= 5) raiseShield(actor);
        },
    };
}

function raiseShield(actor) {
    if (!actor.spec.shield) return;
    addEffect(actor, { slug: "raise-shield", shieldRaised: true, modifiers: [{ domains: ["ac"], value: actor.spec.shield.ac ?? 2, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
}

/** Intensify Vulnerability: the first implement's intensify benefit until the next turn. */
function intensifyAction(cfg) {
    const impl = cfg.first === "lantern" ? cfg.second : cfg.first;
    return {
        id: "intensify-vulnerability", kind: "custom", cost: cfg.level >= 19 ? 0 : 1, traits: ["concentrate", "esoterica", "magical", "thaumaturge"], feature: "intensify-vulnerability",
        candidates: (fight, actor) => {
            const m = stateOf(actor);
            return m.target && isUp(m.target) && m.exploitedRound !== fight.round && m.intensifiedRound !== fight.round ? [{ targets: [m.target] }] : [];
        },
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const strikes = Math.max(0, Math.min(2, state.actionsLeft - 1));
            const base = (extra) => strikeOutlook(fight, actor, cfg.weapon, t, { attacksMade: state.attacksMade, ...extra });
            if (impl === "weapon") { const a = base({}).p; const b = base({ extraRoll: 2 }).p; return strikes * ((b[2] + 2 * b[3]) - (a[2] + 2 * a[3])) * 12; }
            if (impl === "amulet" || impl === "shield" || impl === "mirror") return 0.35 * threatPerAction(fight, t);
            if (impl === "tome") return strikes > 0 ? 0.25 * threatPerAction(fight, actor) : 0;
            if (impl === "wand") return 0;
            if (impl === "regalia" || impl === "bell") return 0.2 * threatPerAction(fight, actor);
            return 0;
        },
        run: (fight, actor) => {
            const m = stateOf(actor);
            m.intensifiedRound = fight.round;
            m.intensify = impl;
            const exp = { of: actor.id, phase: "start", turns: 1 };
            if (impl === "weapon") addEffect(actor, { slug: "intensify-weapon", feature: "intensify-vulnerability", modifiers: [{ domains: ["attack"], value: 2, type: "status" }], expiry: exp }, actor.id);
            if (impl === "amulet") addEffect(actor, { slug: "intensify-amulet", feature: "intensify-vulnerability", modifiers: [{ domains: ["ac", "saving-throw"], value: 2, type: "status" }], expiry: exp }, actor.id);
            if (impl === "mirror") addEffect(actor, { slug: "intensify-mirror", feature: "intensify-vulnerability", concealed: true, modifiers: [], expiry: exp }, actor.id);
            if (impl === "tome") m.aside = fight.rng.die(20);
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Implement actions                                                                                */
/* ------------------------------------------------------------------------------------------------ */

function implementActions(cfg) {
    const out = [];
    if (cfg.has("wand")) {
        const n = Math.ceil(cfg.level / 2) + 2;
        const paragon = cfg.paragon === "wand";
        const fling = (die, id) => ({
            id, kind: "save", cost: 2, dc: "class", save: "reflex", basic: true, damage: `${n}${die}`, type: "fire", range: cfg.adept.has("wand") ? 120 : 60,
            area: paragon ? { type: "burst", size: 20 } : { type: "single" }, traits: ["concentrate", "magical", "manipulate", "thaumaturge"], feature: "fling-magic",
            effects: cfg.adept.has("wand") ? { failure: [{ type: "persistent", formula: paragon ? "2d10" : "1d10", damageType: "fire" }], criticalFailure: [{ type: "persistent", formula: paragon ? "4d10" : "2d10", damageType: "fire" }] } : undefined,
            boosted: die === "d6",
        });
        out.push(fling("d4", "fling-magic"), fling("d6", "fling-magic-boosted"));
    }
    if (cfg.has("chalice")) {
        out.push({
            id: "drink-from-the-chalice", kind: "custom", cost: 1, traits: ["magical", "manipulate", "thaumaturge"], feature: "drink-from-the-chalice",
            candidates: (fight, actor) => {
                const m = stateOf(actor);
                if (m.chaliceRound === fight.round) return [];
                return alliesOf(fight, actor).filter((a) => isUp(a) && (distance(a, actor) <= 5 || linked(fight, actor, cfg).includes(a)) && (a.hp < a.maxHp * 0.6 || a.temp === 0)).map((a) => ({ targets: [a] }));
            },
            score: (fight, actor, cand) => {
                const t = cand.targets[0];
                const drain = !stateOf(actor).drained && t.hp < t.maxHp * 0.5;
                return drain ? Math.min(3 * cfg.level, t.maxHp - t.hp) * 0.8 : t.temp ? 0 : 0.3 * Math.max(3, cfg.level);
            },
            run: (fight, actor, choice) => {
                const m = stateOf(actor);
                const t = choice.targets[0];
                m.chaliceRound = fight.round;
                if (!m.drained && t.hp < t.maxHp * 0.5) { m.drained = true; heal(fight, actor, t, 3 * cfg.level, "drink-from-the-chalice"); }
                else t.temp = Math.max(t.temp, Math.max(3, cfg.level) + (cfg.level >= 9 && antithesisNear(fight, actor) ? cfg.level : 0));
            },
        });
    }
    if (cfg.has("mirror")) {
        out.push({
            id: "mirrors-reflection", kind: "custom", cost: 1, traits: ["illusion", "magical", "manipulate", "thaumaturge"], feature: "mirrors-reflection",
            candidates: (fight, actor) => { const t = stateOf(actor).target; return t && isUp(t) && !has(t, "off-guard") && withinReach(actor, t, reachOf(actor)) ? [{ targets: [t] }] : []; },
            score: (fight, actor, cand, state) => {
                const t = cand.targets[0];
                const a = strikeOutlook(fight, actor, cfg.weapon, t, { attacksMade: state.attacksMade }).p;
                const b = strikeOutlook(fight, actor, cfg.weapon, t, { attacksMade: state.attacksMade, extraRoll: 2 }).p;
                return (Math.max(0, state.actionsLeft - 1) + 1.5) * ((b[2] + 2 * b[3]) - (a[2] + 2 * a[3])) * 12;
            },
            run: (fight, actor, choice) => addCondition(choice.targets[0], { slug: "off-guard", source: actor.id, expiry: { of: actor.id, phase: "start", turns: 1 }, feature: "mirrors-reflection" }),
        });
    }
    // share-weakness.json (10th, 1 action): an adjacent ally's Strikes apply the mortal weakness, until Exploit Vulnerability ends or it is shared again.
    if (cfg.feats.has("share-weakness")) {
        out.push({
            id: "share-weakness", kind: "custom", cost: 1, traits: ["esoterica", "manipulate", "thaumaturge"], feature: "share-weakness",
            candidates: (fight, actor) => {
                const m = stateOf(actor);
                if (m.kind !== "mortal" || !m.target || !isUp(m.target)) return [];
                return alliesOf(fight, actor, false).filter((a) => isUp(a) && (distance(actor, a) <= 5 || linked(fight, actor, cfg).includes(a)) && !m.sharedWith?.has(a.id)).map((a) => ({ targets: [a] }));
            },
            score: (fight, actor, cand) => 0.6 * stateOf(actor).amount * 2,
            run: (fight, actor, choice) => { stateOf(actor).sharedWith = new Set([choice.targets[0].id]); },
        });
    }
    if (cfg.feats.has("twin-weakness")) {
        out.push({
            id: "twin-weakness", kind: "custom", cost: 2, traits: ["esoterica", "thaumaturge", "attack"], attacksCounted: 2, feature: "twin-weakness",
            candidates: (fight, actor) => { const t = stateOf(actor).target; return t && isUp(t) && withinReach(actor, t, reachOf(actor)) ? [{ targets: [t] }] : []; },
            score: (fight, actor, cand, state) => { const p = strikeOutlook(fight, actor, cfg.weapon, cand.targets[0], { attacksMade: state.attacksMade }).p; return scoreOf(fight, actor, { action: cfg.weapon, targets: cand.targets }, state) + (p[2] + p[3]) * cfg.weakness + (1 - p[0]) * cfg.weakness; },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const made = actor.attacksMade;
                const r = strike(fight, actor, { action: cfg.weapon, targets: [t] }, { attacksMade: made });
                if (r && r.degree > 0 && isUp(t)) dealDamage(fight, { actor, target: t, byType: new Map([["untyped", amountOn(actor, cfg)]]), feature: "twin-weakness" });
                actor.attacksMade = made + 2;
            },
        });
    }
    if (cfg.feats.has("implements-assault")) {
        out.push({
            id: "implements-assault", kind: "custom", cost: 3, traits: ["magical", "thaumaturge", "attack"], feature: "implements-assault",
            candidates: (fight, actor) => { const t = foesOf(fight, actor).filter((f) => distance(actor, f) <= 30); return t.length >= 3 ? [{ targets: t }] : []; },
            score: (fight, actor, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, actor, { action: { ...cfg.weapon, reach: 30 }, targets: [t] }, state), 0),
            run: (fight, actor, choice) => {
                const made = actor.attacksMade;
                for (const t of choice.targets) if (isUp(t) && isUp(actor)) strike(fight, actor, { action: { ...cfg.weapon, reach: 30 }, targets: [t] }, { attacksMade: made });
                actor.attacksMade = made + 1;
            },
        });
    }
    return out;
}

function antithesisNear(fight, actor) {
    const t = stateOf(actor).target;
    return !!t && isUp(t) && distance(actor, t) <= 30;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin: the weakness, the reactions, the auras                                               */
/* ------------------------------------------------------------------------------------------------ */

/** A reaction an implement grants: the base reaction, or Esoteric Reflexes' second one for implements. */
function takeReaction(owner, cfg) {
    const m = stateOf(owner);
    const max = cfg.feats.has("esoteric-reflexes") ? 2 : 1;
    if (m.reactions >= max || (owner.reactionUsed && max === 1)) return false;
    m.reactions += 1;
    if (m.reactions >= max || max === 1) owner.reactionUsed = true;
    return true;
}

function thaumPlugin(cfg) {
    const regaliaDamage = cfg.adept.has("regalia") ? (cfg.level >= 17 ? 4 : cfg.level >= 11 ? 3 : 2) : 0;
    const bellRounds = cfg.adept.has("bell") ? 3 : 1;
    const bellValue = cfg.paragon === "bell" ? 2 : 1;
    return {
        id: "thaumaturge",
        on: {
            encounterStart: ({ fight, owner }) => {
                owner.memory.thaum = undefined;
                stateOf(owner);
                if (regaliaDamage) aura(fight, owner, regaliaDamage);
            },
            turnStart: ({ fight, owner, actor }) => {
                if (actor !== owner) return;
                const m = stateOf(owner);
                m.reactions = 0;
                m.aside = null;
                if (!m.boostReady && fight.round >= m.boostAt) m.boostReady = true;
                if (regaliaDamage) aura(fight, owner, regaliaDamage);
                // The tome's adept benefit: a Recall Knowledge at the turn's start, +1 to the next attack on a success.
                if (cfg.adept.has("tome") && m.target && isUp(m.target)) {
                    const r = rollCheck(fight, owner, { base: cfg.lore, domains: DOMAINS.skill("esoteric-lore"), dcBase: levelDC(m.target.level) });
                    if (r.degree >= 2) addEffect(owner, { slug: "tome-adept", feature: "adept-benefit-tome", modifiers: [{ domains: ["attack"], value: cfg.paragon === "tome" ? 1 : 1, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                }
            },
            turnEnd: ({ fight, owner, actor }) => {
                if (actor !== owner || !cfg.has("regalia")) return;
                // The regalia's inspiring aura: allies within 15 ft lose 1 frightened with you.
                for (const a of alliesOf(fight, owner, false).filter((x) => distance(x, owner) <= 15)) {
                    const f = a.conditions.get("frightened");
                    if (f) { f.value -= 1; if (f.value <= 0) removeCondition(a, "frightened"); }
                }
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const m = stateOf(owner);
                if (actor === owner) {
                    m.striking = action.kind === "strike" || action.strikes || ["twin-weakness", "implements-assault"].includes(action.id);
                    m.flinging = /^fling-magic/.test(action.id);
                    if (action.boosted) { if (!m.boostReady) return; m.boostReady = false; m.boostAt = fight.round + 2; }
                    return;
                }
                if (actor.side === owner.side || !isUp(owner) || !antithesisOn(owner, cfg, actor)) return;
                m.foeAction = action;
                const traits = new Set(action.traits ?? []);
                // Implement's Interruption: the target moves, manipulates or concentrates within reach.
                if (cfg.has("weapon") && (traits.has("move") || traits.has("manipulate") || traits.has("concentrate")) && withinReach(owner, actor, reachOf(owner)) && takeReaction(owner, cfg)) {
                    m.striking = true;
                    strike(fight, owner, { action: cfg.weapon, targets: [actor] }, { attacksMade: 0, reaction: true });
                    m.striking = false;
                }
                // Ring Bell: the target Strikes or casts at you or an ally within 30 ft.
                const target = choice?.targets?.[0];
                if (cfg.has("bell") && target && target.side === owner.side && distance(owner, actor) <= 30 && (action.kind === "strike" || isSpell(action)) && takeReaction(owner, cfg)) {
                    const spell = isSpell(action);
                    const penalty = m.intensify === "bell" && m.intensifiedRound >= fight.round - 1 ? -2 : 0;
                    const cursed = cfg.feats.has("cursed-effigy") ? -2 : 0;
                    const ring = {
                        id: "ring-bell", kind: "save", dc: "class", save: spell ? "fortitude" : "will", feature: "ring-bell", traits: ["auditory", "sonic"],
                        effects: spell
                            ? { failure: [stupefied(bellValue, bellRounds)], criticalFailure: [stupefied(bellValue + 1, bellRounds)] }
                            : { failure: [{ type: "condition", slug: "enfeebled", value: bellValue, duration: { turns: bellRounds + 1, phase: "end" } }], criticalFailure: [{ type: "condition", slug: "enfeebled", value: bellValue + 1, duration: { turns: bellRounds + 1, phase: "end" } }] },
                    };
                    if (penalty || cursed) addEffect(actor, { slug: "bell-penalty", modifiers: [{ domains: ["saving-throw"], value: penalty + cursed, type: "status" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                    saveAction(fight, owner, { action: ring, targets: [actor] });
                    actor.effects = actor.effects.filter((e) => e.slug !== "bell-penalty");
                }
            },
            actionEnd: ({ owner, actor }) => {
                if (actor === owner) { stateOf(owner).striking = false; stateOf(owner).flinging = false; }
                else if (actor.side !== owner.side) stateOf(owner).foeAction = null;
            },
            rollRolled: ({ owner, actor, rolled, kind, target }) => {
                // The tome's intensify: the d20 set aside, used for a Strike at the target when it is worth it.
                const m = stateOf(owner);
                if (actor !== owner || kind !== "strike" || m.aside == null || !antithesisOn(owner, cfg, target)) return;
                if (m.aside >= 11) { rolled.die = m.aside; m.aside = null; }
            },
            strike: ({ fight, owner, actor, target, degree }) => {
                if (actor !== owner || degree < 2 || !isUp(target) || !antithesisOn(owner, cfg, target)) return;
                const m = stateOf(owner);
                // The regalia's intensify: an ally gets +1 circumstance (+2 on a critical hit) to attack the target.
                if (m.intensify === "regalia" && m.intensifiedRound >= fight.round - 1) {
                    const ally = alliesOf(fight, owner, false).find((a) => isUp(a) && !a.spec.companionOf);
                    if (ally) addEffect(ally, { slug: "regalia-intensify", feature: "intensify-vulnerability", modifiers: [{ domains: ["attack"], value: degree === 3 ? 2 : 1, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                }
                // Weapon critical specialization (5th, the weapon implement): a sword's off-guard until your next turn.
                if (degree === 3 && cfg.has("weapon") && cfg.level >= 5) addCondition(target, { slug: "off-guard", source: owner.id, expiry: { of: owner.id, phase: "start", turns: 1 }, feature: "initiate-benefit-weapon" });
            },
            beforeDamage: ({ fight, owner, actor, target, hit, physical }) => {
                const m = stateOf(owner);
                // Personal antithesis: the weakness to the thaumaturge's Strikes; the wand's intensify adds the level to Fling Magic.
                if (actor === owner && antithesisOn(owner, cfg, target)) {
                    if (m.striking) hit.amount += amountOn(owner, cfg);
                    if (m.flinging && m.intensify === "wand" && m.intensifiedRound >= fight.round - 1) hit.amount += cfg.level;
                }
                // share-weakness.json (10th) and ubiquitous-weakness.json (20th): the allies it is given to apply the mortal weakness to their Strikes.
                if (actor && actor !== owner && actor.side === owner.side && physical && m.kind === "mortal" && m.sharedWith?.has(actor.id) && antithesisOn(owner, cfg, target)) hit.amount += m.amount;
                if (!actor || actor.side === owner.side || !antithesisOn(owner, cfg, actor)) return;
                // Amulet's Abeyance: resistance 2 + level to the target's damage to you or an ally within 15 ft.
                const paragonAmulet = cfg.paragon === "amulet";
                if (cfg.has("amulet") && distance(owner, target) <= 15 && takeReaction(owner, cfg)) {
                    const prevented = Math.min(hit.amount, 2 + cfg.level);
                    hit.amount -= prevented;
                    fight.telemetry.add(owner.seat, "mitigated", prevented, "amulets-abeyance");
                    if (cfg.adept.has("amulet")) {
                        const who = paragonAmulet ? alliesOf(fight, owner).filter((a) => distance(a, owner) <= 15) : [target];
                        for (const a of who) addEffect(a, { slug: "amulet-lingering", resistAll: cfg.level >= 15 ? 10 : 5, modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                    }
                    return;
                }
                // The amulet's lingering resistance (adept).
                const linger = target.effects.find((e) => e.slug === "amulet-lingering" && e.source === owner.id);
                if (linger) { const p = Math.min(hit.amount, linger.resistAll); hit.amount -= p; fight.telemetry.add(owner.seat, "mitigated", p, "adept-benefit-amulet"); }
            },
            damage: ({ fight, owner, actor, target }) => {
                // The mirror's adept benefit: an adjacent foe damaging you meets shards, 2 + half the level to foes adjacent.
                if (target !== owner || !cfg.adept.has("mirror") || !actor || actor.side === owner.side || distance(owner, actor) > 5) return;
                if (stateOf(owner).shardRound === fight.round) return;
                stateOf(owner).shardRound = fight.round;
                for (const f of foesOf(fight, owner).filter((x) => distance(owner, x) <= 5)) dealDamage(fight, { actor: owner, target: f, byType: new Map([["slashing", 2 + Math.floor(cfg.level / 2)]]), feature: "adept-benefit-mirror" });
            },
        },
    };
}

function aura(fight, owner, value) {
    for (const a of alliesOf(fight, owner).filter((x) => isUp(x) && distance(x, owner) <= 15)) {
        addEffect(a, { slug: "regalia-aura", feature: "adept-benefit-regalia", modifiers: [{ domains: ["damage"], value, type: "status" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
    }
}

function isSpell(action) {
    return isSpellAction(action);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export function featsOf(impl, level, picks = {}) {
    const l = line(impl);
    const out = new Set();
    for (const lvl of [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]) {
        if (lvl > level) continue;
        const pick = picks[lvl] ?? l[lvl];
        if (pick && pick !== "none") out.add(pick);
    }
    return out;
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = CLS } = {}) {
    const first = IMPLEMENTS.includes(subclass) ? subclass : meta.defaultSubclass;
    const [, pairSecond, pairThird, pairParagon] = PAIRS[first];
    const pick5 = picks[5] && picks[5] !== "paired" && picks[5] !== first ? picks[5] : pairSecond;
    const pick15 = picks[15] && picks[15] !== "paired" && ![first, pick5].includes(picks[15]) ? picks[15] : (pairThird === pick5 ? IMPLEMENTS.find((i) => ![first, pick5].includes(i)) : pairThird);
    const second = level >= 5 ? pick5 : null;
    const third = level >= 15 ? pick15 : null;
    const held = new Set([first, second, third].filter(Boolean));
    const feats = featsOf(first, level, picks);
    for (const [f, needs] of Object.entries(AFTER)) if (feats.has(f) && !feats.has(needs)) feats.delete(f);
    const adept = new Set([level >= 7 ? first : null, level >= 11 ? second : null, feats.has("intense-implement") ? third : null].filter(Boolean));
    const paragon = level >= 17 && [first, second].includes(pairParagon) ? pairParagon : level >= 17 ? first : null;
    const shield = held.has("shield");
    const c = chassisFor(CLS, {
        level, key: "cha", attributes: { cha: "key", str: "high", con: "mid", dex: "low", wis: "low", int: "dump" },
        armor: { category: "medium", item: 4, dexCap: 1 }, weapon: { category: "martial" },
    });
    // equipment/longsword.json: 1d8 slashing, versatile P; Implement's Empowerment +2 per weapon die.
    const dice = runes.strikingDice(level);
    const weapon = { ...weaponStrike(c, { id: "longsword", die: "d8", type: "slashing", traits: ["versatile-p"], bonusDamage: 2 * dice }), group: "sword" };
    const loreRank = at({ 1: 1, 3: 2, 7: 3, 15: 4 }, level);
    const cfg = {
        level, first, second, third, feats, adept, paragon, weapon,
        has: (i) => held.has(i),
        weakness: 2 + Math.floor(level / 2),
        lore: c.attr.cha + level + 2 * loreRank,
        classDC: c.classDC, intimidation: skillModifier(c.attr.cha, primarySkill(level), level),
    };
    const K = { stateOf };
    const cast = scrolls(cfg, c);
    const watches = ["divine-disharmony", "talisman-esoterica", "wonder-worker"].some((f) => feats.has(f));
    const actions = [weapon, exploitAction(cfg), ...implementActions(cfg), ...extraActions(K, cfg), ...cast];
    if (level >= 9) actions.push(intensifyAction(cfg));
    const reactions = shield ? ["shield-block"] : [];
    return {
        id: seat, name: "Thaumaturge", side: "party", level,
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        attributes: c.attr,
        skills: { "esoteric-lore": cfg.lore },
        saveAdjustments: saveAdjustmentsAt(CLS, level),
        ...(shield ? { shield: { ac: 2, hardness: shieldHardness(level) }, reactions } : {}),
        actions,
        ...(cast.length ? { spellDC: c.classDC } : {}),
        plugins: [thaumPlugin(cfg), ...(watches ? [extraPlugin(K, cfg)] : [])],
        policy: {
            score: (cand, { fight, actor, state, base }) => {
                const a = cand.action;
                if (a.boosted && !stateOf(actor).boostReady) return 0;
                if (a.id === "fling-magic" && stateOf(actor).boostReady) return 0;
                if (a.wonder && actor.dayUsed.get("wonder-worker")) return 0;
                // A Strike at the antithesis is scored with its weakness.
                const open = a.kind === "strike" || a.strikes ? aimed(K, cfg, fight, actor, cand.targets[0], state) : 0;
                if ((a.kind === "strike" || a.strikes) && antithesisOn(actor, cfg, cand.targets[0])) {
                    const p = strikeOutlook(fight, actor, cfg.weapon, cand.targets[0], { attacksMade: state.attacksMade }).p;
                    return base + (p[2] + p[3]) * amountOn(actor, cfg) + open;
                }
                if (open) return base + open;
                return undefined;
            },
        },
        coverage: coverageOf(meta, [...classFeatureSlugs(CLS, level), ...held, ...[...held].map((i) => `initiate-benefit-${i}`), ...[...adept].map((i) => `adept-benefit-${i}`), ...(paragon ? [`paragon-benefit-${paragon}`] : []), ...feats]),
        notes: { implements: [...held], adept: [...adept], paragon, feats: [...feats] },
    };
}
