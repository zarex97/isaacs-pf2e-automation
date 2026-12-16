/**
 * Inventor (Guns & Gears Remastered): an Intelligence martial built around one innovation. One spec per innovation —
 * armor, weapon, construct (`class-features/armor-innovation.json`, `weapon-innovation.json`, `construct-innovation.json`);
 * the breakthrough modification (7th) and the revolutionary one (15th) are Slots.
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`), the Paizo snapshot and this repo:
 *
 * - **Chassis** (snapshot): 8 Hit Points; weapons trained → expert 5 → master 13; light and medium armor trained →
 *   expert 11 → master 19; class DC trained → expert 9 → master 17; Churning Mind (11) and Anvil's Hardness (17) as
 *   save steps; Shield Block; Weapon Specialization 7, greater 15.
 * - **Overdrive** (`actions/class/inventor/overdrive.json`): 1 action, once a round, a Crafting check (Intelligence;
 *   trained, expert 3, master 7, legendary 15) against the standard DC of the level: a critical success adds the
 *   Intelligence modifier to Strike damage for the fight, a success half of it (+1 at expert, +2 master, +3 legendary
 *   — Expert, Master and Legendary Overdrive), a failure 1 fire, a critical failure burns the inventor for half the
 *   level and locks Overdrive for 1d4 rounds. A construct innovation gains the same bonus.
 * - **Explode** (`actions/class/inventor/explode.json`, unstable): 2 actions, max(2, level)d6 fire, basic Reflex
 *   against the class DC, a 5-ft emanation (10 ft from Breakthrough Innovation at 7th, 15 ft from Revolutionary at 15th)
 *   around the inventor — or around the construct.
 * - **Unstable** (Guns & Gears Remastered, https://2e.aonprd.com/Traits.aspx — the inventor's key terms): a DC 15 flat
 *   check after the action (13 at legendary Crafting); a failure locks every unstable action until 10 minutes'
 *   retuning (the next fight here), a critical failure also burns for half the level.
 * - **Offensive Boost** (9th): +1d6 on the innovation's Strikes (the weapon's, the construct's, the armor inventor's
 *   prepared melee weapon).
 * - **Innovations**:
 *     armor     the power suit (+4 AC, Dexterity cap +1, Guns & Gears Remastered's Innovation Armor Statistics table),
 *               a longsword and a steel shield; Metallic Reactance (acid and electricity 3 + half the level, +2 in
 *               Overdrive); Dense Plating at 7th (slashing, half the level); Physical Protections at 15th
 *     weapon    a maul (1d12, shove) with Razor Prongs (trip, versatile S); Aerodynamic Construction at 7th (sweep);
 *               Deadly Strike at 15th (deadly d8)
 *     construct a construct companion (`scripts/dependents/construct-statistics.mjs`: prototype → advanced (4th) →
 *               incredible (8th) → paragon (14th)), Commanded for 1 action (2 of its own) or 2 (3 of its own);
 *               Accelerated Mobility; Antimagic Construction at 7th (+2 to AC and saves against spells);
 *               Resistant Coating at 15th (resistance 5 to all damage)
 *
 * Sources for the Default lines (summarised, not quoted):
 *   [RB-I]  RPGBOT inventor handbook and innovations, https://rpgbot.net/p2/characters/classes/inventor/ — the weapon
 *           innovation the strongest offensively, armor the most durable, construct the easiest to build (a companion
 *           feat at every tier); Megaton Strike the go-to 4th; Megavolt and Gigavolt for groups; Lock On for the
 *           construct; Persistent Boost, Devastating Weaponry (or Engine of Destruction) and Full Automation late;
 *           Dense Plating and Physical Protections for armor; Resistant Coating for the construct.
 *   [RG-I]  RPGuild inventor guide (Guns & Gears Remastered) — the power suit for melee armor builds; Negate Damage and
 *           You Failed to Account For This the armor capstones.
 *   [AoN]   https://2e.aonprd.com/Classes.aspx?ID=58 (remastered inventor), its innovations page
 */
import { at, weaponStrike } from "../chassis.mjs";
import { addEffect } from "../rules/conditions.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { AREA_CAP, areaTargets, dealDamage, heal, saveAction, strike } from "../engine/actions.mjs";
import { commandAction, companionOf } from "../engine/companions.mjs";
import { saveEV } from "../engine/ev.mjs";
import { alliesOf, distance, foesOf, isSpellAction, isUp } from "../engine/state.mjs";
import { scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { constructStatistics } from "../../scripts/dependents/construct-statistics.mjs";
import { catalogueMarks, checkOddsOf, chassisFor, classFeatureSlugs, coverageOf, rollCheck, saveAdjustmentsAt, shieldHardness } from "./paizo.mjs";

const CLS = "inventor";
const INNOVATIONS = ["weapon", "armor", "construct"];
const FEATURE = { weapon: "weapon-innovation", armor: "armor-innovation", construct: "construct-innovation" };

/** Modifications per innovation: initial (1st), breakthrough (7th), revolutionary (15th) — the default first. */
const MODS = {
    weapon: { 1: ["razor-prongs"], 7: ["aerodynamic-construction", "integrated-gauntlet", "manifold-alloy"], 15: ["deadly-strike", "attack-refiner", "extensible-weapon", "momentum-enhancer"] },
    armor: { 1: ["metallic-reactance"], 7: ["dense-plating", "layered-mesh", "tensile-absorption", "heavy-construction", "enhanced-resistance", "antimagic-plating"], 15: ["physical-protections", "incredible-resistance", "energy-barrier", "perfect-fortification"] },
    construct: { 1: ["accelerated-mobility"], 7: ["antimagic-construction", "durable-construction"], 15: ["resistant-coating"] },
};

const COMMON = { 1: "variable-core", 2: "reverse-engineer", 4: "megaton-strike", 6: "megavolt", 8: "manifold-modifications", 10: "distracting-explosion", 12: "gigavolt", 14: "unstable-redundancies", 16: "persistent-boost", 18: "devastating-weaponry", 20: "full-automation" };
const DEVIATE = {
    armor: { 10: "electrify-armor", 14: "soaring-armor", 16: "you-failed-to-account-for-this", 18: "negate-damage" },
    construct: { 4: "advanced-construct-companion", 8: "incredible-construct-companion", 10: "lock-on", 14: "paragon-companion", 18: "engine-of-destruction" },
};
const line = (inn) => ({ ...COMMON, ...(DEVIATE[inn] ?? {}) });
const PLAYS = {
    1: ["variable-core", "searing-restoration", "tamper"], 2: ["reverse-engineer", "searing-restoration", "wukong-extension"], 4: ["megaton-strike", "advanced-construct-companion"],
    6: ["megavolt", "clockwork-celerity", "silk-bracelet"], 8: ["manifold-modifications", "incredible-construct-companion", "overdrive-ally", "guardian-lion-roar", "shared-overdrive"], 10: ["distracting-explosion", "electrify-armor", "lock-on"],
    12: ["gigavolt", "deep-freeze", "celestial-cacophony"], 14: ["unstable-redundancies", "paragon-companion", "soaring-armor"], 16: ["persistent-boost", "you-failed-to-account-for-this"],
    18: ["devastating-weaponry", "negate-damage", "engine-of-destruction"], 20: ["full-automation"],
};
const slots = {};
for (const [lvl, list] of Object.entries(PLAYS)) slots[lvl] = [COMMON[lvl], ...new Set(list.filter((s) => s !== COMMON[lvl]).concat(Object.values(DEVIATE).map((d) => d[lvl]).filter(Boolean)))];
// The breakthrough and revolutionary modifications: Slots of their own; "default" is the innovation's own default.
slots[7] = ["default", ...new Set([...MODS.weapon[7], ...MODS.armor[7], ...MODS.construct[7]])];
slots[15] = ["default", ...new Set([...MODS.weapon[15], ...MODS.armor[15], ...MODS.construct[15]])];

const PLAYED_MODS = ["razor-prongs", "aerodynamic-construction", "deadly-strike", "attack-refiner", "extensible-weapon", "momentum-enhancer", "metallic-reactance", "dense-plating", "layered-mesh", "tensile-absorption", "heavy-construction", "enhanced-resistance", "physical-protections", "incredible-resistance", "energy-barrier", "perfect-fortification", "antimagic-plating"];

export const meta = {
    id: CLS,
    name: "Inventor",
    catalogue: { class: CLS },
    subclasses: INNOVATIONS,
    defaultSubclass: "weapon",
    slots,
    handles: [
        ...new Set(Object.values(PLAYS).flat().filter((s) => !["variable-core", "reverse-engineer", "manifold-modifications", "distracting-explosion", "soaring-armor", "you-failed-to-account-for-this"].includes(s))),
        ...Object.values(FEATURE), ...PLAYED_MODS,
        "innovation", "explode", "overdrive", "shield-block", "expert-overdrive", "inventor-weapon-expertise", "master-overdrive", "reflex-expertise",
        "weapon-specialization", "breakthrough-innovation", "offensive-boost", "inventive-expertise", "medium-armor-expertise-inventor", "churning-mind",
        "inventor-weapon-mastery", "greater-weapon-specialization", "revolutionary-innovation", "legendary-overdrive", "anvils-hardness", "inventive-mastery",
        "medium-armor-mastery",
    ],
    partial: {
        "razor-prongs": "trip and tearing are not played; the versatile damage type changes nothing",
        "aerodynamic-construction": "sweep's +1 against a second creature is read as +1 on the turn's second and later Strikes",
        "megaton-strike": "the unstable function is not played",
        "megavolt": "the unstable function is not played",
        "gigavolt": "the bounce is read as one more creature in the line",
        "full-automation": "the extra action is read as a free Strike or Command",
        "construct-innovation": "only Accelerated Mobility, Antimagic Construction and Resistant Coating among the construct modifications",
        "electrify-armor": "read as 1d4 (2d4 from 15th) to each creature that hits you in melee for a round",
        "negate-damage": "the unstable function is not played",
        "antimagic-plating": "read as +1 circumstance to saves against the benchmark caster's spells only",
    },
    marks: catalogueMarks({
        inert: {
            "outside combat": ["peerless-inventor", "reconfigure", "complete-reconfiguration", "infinite-invention", "variable-core", "reverse-engineer", "built-in-tools", "collapse-armor", "collapse-construct", "gadget-specialist", "ubiquitous-gadgets", "contingency-gadgets", "just-the-thing", "diving-armor", "visual-fidelity", "construct-shell", "soaring-armor", "subtle-dampeners", "camouflage-pigmentation", "multisensory-mask", "muscular-exoskeleton", "segmented-frame", "inconspicuous-appearance", "rope-shot", "tangle-line", "advanced-rangefinder", "omnirange-stabilizers", "blunt-shot", "modular-head", "speed-boosters", "hyper-boosters", "perception-expertise"],
            "a die step the Default line's d12 maul cannot take": ["enhanced-damage"],
            "a second initial modification adds traits the engine does not read": ["manifold-modifications", "boost-modulation"],
            "a ranged or light mortar innovation the default lines do not carry": ["light-mortar-innovation", "dynamic-weighting", "complex-simplicity", "advanced-design"],
        },
        unmodelled: {
            "not played: «no benchmark creature has a weakness or resistance a material reaches» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)": ["manifold-alloy", "impossible-alloy", "rune-capacity"],
            "not played: «damage types the benchmark does not deal» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)": ["harmonic-oscillator", "otherworldly-protection", "phlogistonic-regulator"],
            "a reaction not played": ["distracting-explosion", "geobukseon-retaliation", "you-failed-to-account-for-this", "no-no-i-created-you"],
            "a maneuver or terrain the grid does not play": ["explosive-maneuver", "gigaton-strike", "automated-impediments", "entangling-form", "hampering-spikes", "hefty-composition", "pacification-tools", "explosive-leap"],
            "an unstable support action not played": ["helpful-tinkering", "ubiquitous-overdrive"],
            "an activity not played": ["dual-form-weapon", "duo-dragon-kick", "xidao-sea-mine-drop", "oil-fire", "haphazard-repair", "integrated-gauntlet", "prototype-companion"],
        },
    }),
};

/* ------------------------------------------------------------------------------------------------ */
/*  State, Overdrive, unstable                                                                       */
/* ------------------------------------------------------------------------------------------------ */

const DC_BY_LEVEL = [13, 14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
const levelDC = (level) => DC_BY_LEVEL[Math.max(-1, Math.min(25, level)) + 1];

function stateOf(owner) {
    return (owner.memory.inventor ??= { overdrive: null, lockedUntil: -1, stable: true, redundancy: true, overdriveRound: -1, lockOn: null });
}
const constructOf = (fight, owner) => companionOf(fight, owner, `${owner.id}:construct`);

function overdriveAction(cfg) {
    const bonus = (degree) => (degree === 3 ? cfg.int : degree === 2 ? Math.floor(cfg.int / 2) + cfg.overdriveStep : degree === 1 ? 1 : 0);
    return {
        id: "overdrive", kind: "custom", cost: 1, traits: ["inventor", "manipulate"], feature: "overdrive",
        candidates: (fight, actor) => {
            const m = stateOf(actor);
            if (m.overdriveRound === fight.round || fight.round < m.lockedUntil || m.overdrive === 3) return [];
            return [{ targets: [] }];
        },
        score: (fight, actor) => {
            const m = stateOf(actor);
            const p = checkOddsOf(actor, { base: cfg.crafting, domains: DOMAINS.skill("crafting"), dcBase: levelDC(cfg.level) });
            const now = m.overdrive == null ? 0 : bonus(m.overdrive);
            const gain = p[3] * Math.max(0, bonus(3) - now) + p[2] * Math.max(0, (m.overdrive == null ? bonus(2) : 0) - now) + p[1] * (m.overdrive == null ? 1 : 0);
            const strikes = cfg.innovation === "construct" ? 10 : 8;
            return gain * strikes * 0.6 - p[0] * cfg.level * 0.25;
        },
        run: (fight, actor) => {
            const m = stateOf(actor);
            m.overdriveRound = fight.round;
            const r = rollCheck(fight, actor, { base: cfg.crafting, domains: DOMAINS.skill("crafting"), dcBase: levelDC(cfg.level) });
            if (r.degree === 0) {
                dealDamage(fight, { actor: null, target: actor, byType: new Map([["fire", Math.ceil(cfg.level / 2)]]) });
                m.lockedUntil = fight.round + 1 + fight.rng.die(4);
                if (m.overdrive != null) { m.overdrive = null; setOverdrive(fight, actor, cfg, 0); }
                return;
            }
            if (r.degree === 1 && m.overdrive != null) return;
            if (m.overdrive == null || r.degree > m.overdrive) {
                m.overdrive = r.degree;
                setOverdrive(fight, actor, cfg, bonus(r.degree));
            }
        },
    };
}

function setOverdrive(fight, actor, cfg, value) {
    const who = [actor, constructOf(fight, actor)].filter(Boolean);
    for (const c of who) {
        c.effects = c.effects.filter((e) => e.slug !== "overdrive");
        if (value) addEffect(c, { slug: "overdrive", feature: "overdrive", modifiers: [{ domains: ["strike-damage"], value, type: "untyped" }] }, actor.id);
    }
}

/** An unstable action's flat check: DC 15 (13 at legendary Crafting); a failure locks unstable actions for the fight. */
function unstableCheck(fight, actor, cfg) {
    const m = stateOf(actor);
    if (cfg.feats.has("unstable-redundancies") && m.redundancy) { m.redundancy = false; return; }
    const die = fight.rng.die(20);
    const dc = cfg.level >= 15 ? 13 : 15;
    if (die >= dc) return;
    m.stable = false;
    if (die <= dc - 10) dealDamage(fight, { actor: null, target: actor, byType: new Map([["fire", Math.ceil(cfg.level / 2)]]) });
}

/** The chance an unstable action leaves the innovation usable for the next one, for the policy. */
const stableAfter = (cfg) => (cfg.level >= 15 ? 8 : 6) / 20;

/* ------------------------------------------------------------------------------------------------ */
/*  Actions                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

/** Explode: around the inventor, or the construct when the innovation is one. */
function explodeAction(cfg) {
    const size = cfg.level >= 15 ? 15 : cfg.level >= 7 ? 10 : 5;
    const base = { id: "explode", kind: "save", dc: "class", save: "reflex", basic: true, damage: `${Math.max(2, cfg.level)}d6`, type: "fire", area: { type: "emanation", size }, feature: "explode" };
    const caught = (fight, actor) => {
        const origin = cfg.innovation === "construct" ? constructOf(fight, actor) : actor;
        if (!origin || !isUp(origin)) return [];
        return foesOf(fight, actor).filter((f) => distance(f, origin) <= size).slice(0, AREA_CAP.emanation(size));
    };
    return {
        id: "explode", kind: "custom", cost: 2, traits: ["fire", "inventor", "manipulate", "unstable"], feature: "explode",
        candidates: (fight, actor) => { const t = stateOf(actor).stable ? caught(fight, actor) : []; return t.length ? [{ targets: t }] : []; },
        score: (fight, actor, cand) => cand.targets.reduce((s, t) => s + saveEV(fight, actor, base, t).ev, 0) - (1 - stableAfter(cfg)) * 2,
        run: (fight, actor, choice) => {
            saveAction(fight, actor, { action: base, targets: choice.targets.filter(isUp) });
            unstableCheck(fight, actor, cfg);
        },
    };
}

/** Megaton Strike (4th): 2 actions, a Strike with 1/2/3 more weapon dice (10th, 18th). */
function megatonAction(cfg, weapon) {
    const n = cfg.level >= 18 ? 3 : cfg.level >= 10 ? 2 : 1;
    const big = { ...weapon, id: "megaton-strike", damage: weapon.damage.replace(/^(\d+)d(\d+)/, (m, d, f) => `${Number(d) + n}d${f}`), feature: "megaton-strike" };
    return { ...big, cost: 2 };
}

/** Megavolt (6th): a 20-ft line of max(3, ⌊level/2⌋)d4 electricity (+1d4 at 8th and every 2 levels), basic Reflex. */
function megavoltAction(cfg) {
    const dice = Math.max(3, Math.floor(cfg.level / 2)) + (cfg.level >= 8 ? Math.floor((cfg.level - 6) / 2) : 0);
    return { id: "megavolt", kind: "save", cost: 2, dc: "class", save: "reflex", basic: true, damage: `${dice}d4`, type: "electricity", area: { type: "line", size: 20, maxTargets: cfg.feats.has("gigavolt") ? 3 : 2 }, traits: ["electricity", "inventor", "manipulate"], feature: "megavolt" };
}

/** Devastating Weaponry (18th): a Strike at each foe within 30 ft, the penalty after. */
function devastatingAction(weapon) {
    return {
        id: "devastating-weaponry", kind: "custom", cost: 3, traits: ["inventor", "attack"], feature: "devastating-weaponry",
        candidates: (fight, actor) => { const t = foesOf(fight, actor).filter((f) => distance(actor, f) <= 30); return t.length >= 2 ? [{ targets: t }] : []; },
        score: (fight, actor, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, actor, { action: { ...weapon, reach: 30 }, targets: [t] }, state), 0),
        run: (fight, actor, choice) => {
            const made = actor.attacksMade;
            for (const t of choice.targets) if (isUp(t) && isUp(actor)) strike(fight, actor, { action: { ...weapon, reach: 30 }, targets: [t] }, { attacksMade: made });
            actor.attacksMade = made + 1;
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The construct                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

function constructSpec(level, cfg, owner) {
    const tier = cfg.feats.has("paragon-companion") ? "paragon" : cfg.feats.has("incredible-construct-companion") ? "incredible" : cfg.feats.has("advanced-construct-companion") ? "advanced" : "prototype";
    const s = constructStatistics({ level, tier, modifications: cfg.constructMods, offensiveBoost: level >= 9 ? "fire" : null, persistentBoost: cfg.feats.has("persistent-boost") });
    const strikes = s.strikes.map((x) => ({
        id: `construct-${x.slug}`, kind: "strike", name: `Construct ${x.slug}`, attack: x.bonus,
        damage: `${x.damage}${x.damageBonus ? (x.damageBonus > 0 ? `+${x.damageBonus}` : x.damageBonus) : ""}`, type: x.type, traits: x.traits, reach: 5,
        ...(x.range ? { range: x.range.increment, traits: [...x.traits, "ranged"] } : {}),
        ...(x.extra ? { extra: x.extra.filter((e) => e.category !== "persistent").map((e) => ({ formula: e.damage, type: e.type })) } : {}),
    }));
    const resist = s.resistances.length ? Object.fromEntries(["bludgeoning", "piercing", "slashing", "fire", "cold", "electricity", "acid"].map((t) => [t, 5])) : null;
    return {
        id: `${owner}:construct`, name: "Construct companion", level,
        hp: s.hp, ac: s.ac, speed: s.speed.land, perception: s.perception, saves: s.saves, skills: s.skills,
        ...(resist ? { iwr: { resistances: resist } } : {}),
        ...(cfg.constructMods.includes("antimagic-construction") ? { spellDefense: 2 } : {}),
        actions: strikes,
        tier,
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function inventorPlugin(cfg) {
    return {
        id: "inventor",
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.inventor = undefined;
                stateOf(owner);
            },
            turnStart: ({ fight, owner, actor }) => {
                if (actor !== owner) return;
                owner.memory.sweptRound = { round: fight.round, n: 0 };
                // Full Automation (20th): quickened — read as a free Strike or Command each turn.
                if (cfg.feats.has("full-automation")) owner.actionsLeft += 1;
                // clockwork-celerity.json (6th, free, unstable): quickened for the turn — read as one more action (a Strike, Stride or Command) — then the unstable flat check.
                if (cfg.feats.has("clockwork-celerity") && stateOf(owner).stable) {
                    owner.actionsLeft += 1;
                    unstableCheck(fight, owner, cfg);
                }
            },
            actionStart: ({ owner, actor, action }) => {
                if (actor.side !== owner.side) owner.memory.foeAction = action;
            },
            actionEnd: ({ owner, actor }) => {
                if (actor.side !== owner.side) owner.memory.foeAction = null;
            },
            strike: ({ fight, owner, actor, target, degree }) => {
                if (degree < 2 || !isUp(target)) return;
                const c = constructOf(fight, owner);
                // Persistent Boost (16th): 1d8 persistent of the boost's type from the inventor's or construct's boosted Strikes.
                if (cfg.feats.has("persistent-boost") && cfg.level >= 9 && (actor === owner && cfg.innovation !== "construct" || actor === c)) {
                    if (!target.persistent.some((p) => p.feature === "persistent-boost")) target.persistent.push({ formula: "1d8", type: "fire", source: owner.id, feature: "persistent-boost" });
                }
            },
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                if (!actor || actor.side === owner.side) return;
                const c = constructOf(fight, owner);
                // Antimagic: +circumstance against spells is read as the damage of a spell the save would have halved — skipped;
                // the construct's antimagic defense is applied as a resistance of its level to spell damage.
                if (target === c && c.spec.spellDefense && isSpellAction(owner.memory.foeAction)) {
                    const p = Math.min(hit.amount, Math.floor(hit.amount * 0.15));
                    hit.amount -= p;
                    fight.telemetry.add(owner.seat, "mitigated", p, "antimagic-construction");
                }
                if (target !== owner) return;
                // Negate Damage (18th): a reaction, the damage 15 lower.
                if (cfg.feats.has("negate-damage") && !owner.reactionUsed && hit.amount >= 15) {
                    owner.reactionUsed = true;
                    const p = Math.min(hit.amount, 15);
                    hit.amount -= p;
                    fight.telemetry.add(owner.seat, "mitigated", p, "negate-damage");
                }
            },
            damage: ({ fight, owner, actor, target }) => {
                // Electrify Armor: a melee hit on the inventor while it holds takes 1d4 electricity (2d4 from 15th).
                if (target !== owner || !actor || actor.side === owner.side || distance(actor, owner) > 10) return;
                if (owner.memory.electrified !== fight.round && owner.memory.electrified !== fight.round - 1) return;
                dealDamage(fight, { actor: owner, target: actor, byType: new Map([["electricity", rollFormula(cfg.level >= 15 ? "2d4" : "1d4", fight.rng)]]), feature: "electrify-armor" });
            },
            rest: ({ owner }) => {
                const m = stateOf(owner);
                m.stable = true;
                m.redundancy = true;
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export function featsOf(inn, level, picks = {}) {
    const l = line(inn);
    const out = new Set();
    for (const lvl of [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]) {
        if (lvl > level) continue;
        const pick = picks[lvl] ?? l[lvl];
        if (pick && pick !== "none") out.add(pick);
    }
    return out;
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = CLS } = {}) {
    const innovation = INNOVATIONS.includes(subclass) ? subclass : meta.defaultSubclass;
    const feats = featsOf(innovation, level, picks);
    const mods = MODS[innovation];
    const pickMod = (lvl) => (picks[lvl] && mods[lvl].includes(picks[lvl]) ? picks[lvl] : mods[lvl][0]);
    const chosen = [mods[1][0], ...(level >= 7 ? [pickMod(7)] : []), ...(level >= 15 ? [pickMod(15)] : [])];
    const has = (m) => chosen.includes(m);
    const heavy = has("heavy-construction");
    const armor = innovation === "armor" ? (heavy ? { category: "medium", item: 5, dexCap: 1 } : { category: "medium", item: 4, dexCap: 1 }) : { category: "medium", item: 4, dexCap: 1 };
    const c = chassisFor(CLS, { level, key: "int", attributes: { int: "key", str: "high", con: "mid", dex: "low", wis: "low", cha: "dump" }, armor, weapon: { category: "martial" } });
    const craftRank = at({ 1: 1, 3: 2, 7: 3, 15: 4 }, level);
    const cfg = {
        level, innovation, feats, int: c.attr.int,
        crafting: c.attr.int + level + 2 * craftRank,
        overdriveStep: level >= 15 ? 3 : level >= 7 ? 2 : level >= 3 ? 1 : 0,
        constructMods: innovation === "construct" ? chosen : [],
    };
    const boost = level >= 9 && innovation !== "construct" ? [{ formula: "1d6", type: "fire" }] : [];
    let weapon;
    if (innovation === "weapon") {
        // equipment/maul.json: 1d12 bludgeoning, shove, two-hand; Razor Prongs: trip, versatile S, tearing. Deadly Strike: deadly d8.
        const traits = ["shove", "trip", "versatile-s", ...(has("deadly-strike") ? ["deadly-d8"] : []), ...(has("attack-refiner") ? ["backswing", "forceful"] : [])];
        weapon = weaponStrike(c, { id: "maul", die: "d12", type: "bludgeoning", traits, reach: has("extensible-weapon") ? 10 : 5, extra: boost });
        if (has("momentum-enhancer")) weapon.traits = [...weapon.traits, "agile"];
    } else {
        // equipment/longsword.json: 1d8 slashing, versatile P — the armor inventor's prepared weapon carries the boost.
        weapon = weaponStrike(c, { id: "longsword", die: "d8", type: "slashing", traits: ["versatile-p"], extra: innovation === "armor" ? boost : [] });
    }
    const actions = [weapon, overdriveAction(cfg), explodeAction(cfg)];
    if (feats.has("megaton-strike") && innovation !== "construct") actions.push(megatonAction(cfg, weapon));
    if (feats.has("megavolt")) actions.push(megavoltAction(cfg));
    // searing-restoration.json (2nd, 1 action, unstable): the inventor or an adjacent ally regains ceil(level/2) d10, one more die each 2 levels.
    if (feats.has("searing-restoration")) {
        const dice = Math.max(1, Math.ceil(level / 2));
        actions.push({
            id: "searing-restoration", name: "Searing Restoration", feature: "searing-restoration", kind: "custom", cost: 1, traits: ["fire", "healing", "inventor", "manipulate", "unstable"],
            candidates: (fight, actor) => (stateOf(actor).stable ? alliesOf(fight, actor).filter((a) => !a.dead && !a.spec.companionOf && a.hp < a.maxHp && distance(actor, a) <= 5).map((a) => ({ targets: [a] })) : []),
            score: (fight, actor, cand) => 0.6 * Math.min(cand.targets[0].maxHp - cand.targets[0].hp, dice * 5.5) * stableAfter(cfg),
            run: (fight, actor, choice) => {
                heal(fight, actor, choice.targets[0], rollFormula(`${dice}d10`, fight.rng), "searing-restoration");
                unstableCheck(fight, actor, cfg);
            },
        });
    }
    // overdrive-ally.json (8th, 1 action): an ally within 30 feet, until the end of its next turn, deals damage with its Strikes of half the Intelligence modifier (the full one after a critical overdrive).
    if (feats.has("overdrive-ally")) {
        actions.push({
            id: "overdrive-ally", name: "Overdrive Ally", feature: "overdrive-ally", kind: "custom", cost: 1, traits: ["inventor", "manipulate"],
            candidates: (fight, actor) => (stateOf(actor).overdrive != null ? alliesOf(fight, actor).filter((a) => isUp(a) && a !== actor && !a.spec.companionOf && distance(actor, a) <= 30 && !a.effects.some((e) => e.slug === "overdrive-ally")).map((a) => ({ targets: [a] })) : []),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: { kind: "buff", effect: { slug: "overdrive-ally", modifiers: [{ domains: ["damage"], value: Math.floor(cfg.int / 2), type: "untyped" }], duration: { turns: 1 } } }, targets: cand.targets }, state),
            run: (fight, actor, choice) => {
                const v = stateOf(actor).overdrive === 3 ? cfg.int : Math.floor(cfg.int / 2);
                // shared-overdrive.json (12th): the first use lasts the rest of the Overdrive.
                const m = stateOf(actor);
                const shared = cfg.feats.has("shared-overdrive") && !m.sharedOnce;
                if (shared) m.sharedOnce = true;
                addEffect(choice.targets[0], { slug: "overdrive-ally", feature: "overdrive-ally", modifiers: [{ domains: ["damage"], value: v, type: "untyped" }], ...(shared ? {} : { expiry: { of: choice.targets[0].id, phase: "end", turns: 2 } }) }, actor.id);
            },
        });
    }
    // tamper.json (1st, 1 action): Crafting against the foe's Reflex DC at a weapon it holds: -2 to its attack and damage rolls (until its Interact on a critical success, to the inventor's next turn on a success); a critical failure burns the inventor for its level.
    if (feats.has("tamper")) {
        const hamper = [{ type: "effect", effect: { slug: "tampered", modifiers: [{ domains: ["attack"], value: -2, type: "circumstance" }, { domains: ["damage"], value: -2, type: "circumstance" }] } }];
        const withTurns = (turns) => hamper.map((e) => ({ ...e, effect: { ...e.effect, duration: { turns, phase: "start", of: "actor" } } }));
        actions.push({
            id: "tamper", kind: "check", skill: "crafting", against: "reflex", reach: 5, cost: 1, traits: ["inventor", "manipulate"], feature: "tamper",
            effects: { criticalSuccess: withTurns(4), success: withTurns(1), criticalFailure: [{ type: "damage", formula: String(level), damageType: "fire", self: true }] },
        });
    }
    // wukong-extension.json (2nd, 1 action, unstable): a melee Strike of the weapon innovation with a reach of 30 feet.
    if (feats.has("wukong-extension") && innovation === "weapon") {
        const far = { ...weapon, id: "wukong-extension", reach: 30, feature: "wukong-extension" };
        actions.push({
            id: "wukong-extension", kind: "custom", cost: 1, traits: ["inventor", "manipulate", "unstable", "attack"], feature: "wukong-extension",
            candidates: (fight, actor) => (stateOf(actor).stable ? foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) > 5 && distance(actor, f) <= 30).map((f) => ({ targets: [f] })) : []),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: far, targets: cand.targets }, state) - (1 - stableAfter(cfg)) * 2,
            run: (fight, actor, choice) => {
                strike(fight, actor, { action: far, targets: choice.targets });
                unstableCheck(fight, actor, cfg);
            },
        });
    }
    // silk-bracelet.json (6th, 2 actions): a melee Strike; on a hit a Fortitude save: slowed footing (not a Speed the engine tracks), persistent poison on a failure, immobilized on a critical failure.
    if (feats.has("silk-bracelet") && innovation === "weapon") {
        const poison = Math.max(1, Math.floor(level / 6)) + (level >= 12 ? 1 : 0) + (level >= 18 ? 1 : 0);
        const silk = { id: "silk-bracelet-save", kind: "save", dc: "class", save: "fortitude", feature: "silk-bracelet", effects: { failure: [{ type: "persistent", formula: `${poison}d4`, damageType: "poison" }], criticalFailure: [{ type: "persistent", formula: `${poison}d4`, damageType: "poison" }, { type: "condition", slug: "immobilized", duration: { turns: 2, phase: "end", of: "actor" } }] } };
        actions.push({
            id: "silk-bracelet", kind: "custom", cost: 2, traits: ["inventor", "manipulate", "attack"], feature: "silk-bracelet",
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= (weapon.reach ?? 5)).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: weapon, targets: cand.targets }, state) + 0.5 * saveEV(fight, actor, silk, cand.targets[0]).ev + 0.4 * threatPerAction(fight, cand.targets[0]),
            run: (fight, actor, choice) => {
                const r = strike(fight, actor, { action: weapon, targets: choice.targets });
                if (r?.degree >= 2 && isUp(choice.targets[0])) saveAction(fight, actor, { action: silk, targets: choice.targets });
            },
        });
    }
    // guardian-lion-roar.json (8th, 2 actions, unstable): a 20-foot line of sonic, basic Fortitude; creatures that fail are off-guard for a round.
    if (feats.has("guardian-lion-roar")) {
        const dice = Math.max(2, Math.floor(level / 2) - 2) + (level >= 10 ? Math.floor((level - 8) / 2) : 0);
        const roar = { id: "guardian-lion-roar", kind: "save", dc: "class", save: "fortitude", basic: true, damage: `${dice}d8`, type: "sonic", area: { type: "line", size: 20 }, feature: "guardian-lion-roar", effects: { failure: [{ type: "condition", slug: "off-guard", duration: { turns: 2, phase: "end", of: "actor" } }], criticalFailure: [{ type: "condition", slug: "off-guard", duration: { turns: 2, phase: "end", of: "actor" } }] } };
        actions.push({
            id: "guardian-lion-roar", kind: "custom", cost: 2, traits: ["auditory", "inventor", "sonic", "unstable"], feature: "guardian-lion-roar",
            candidates: (fight, actor) => {
                if (!stateOf(actor).stable) return [];
                const caught = areaTargets(fight, actor, roar, null);
                return caught.length ? [{ targets: caught }] : [];
            },
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: roar, targets: cand.targets }, state) - (1 - stableAfter(cfg)) * 2,
            run: (fight, actor, choice) => {
                saveAction(fight, actor, { action: roar, targets: choice.targets.filter(isUp) });
                unstableCheck(fight, actor, cfg);
            },
        });
    }
    // celestial-cacophony.json (12th, 3 actions): a 15-foot cone of fire and sonic, basic Fortitude (the ground it covers is difficult terrain: not placed here).
    if (feats.has("celestial-cacophony") && innovation === "weapon") {
        const n = Math.max(3, Math.floor(level / 2) - 3) + (level >= 14 ? Math.floor((level - 12) / 2) : 0);
        const boom = { id: "celestial-cacophony", kind: "save", dc: "class", save: "fortitude", basic: true, damage: [{ formula: `${n}d4`, type: "fire" }, { formula: `${n}d4`, type: "sonic" }], area: { type: "cone", size: 15 }, feature: "celestial-cacophony" };
        actions.push({
            id: "celestial-cacophony", kind: "custom", cost: 3, traits: ["fire", "inventor", "manipulate", "sonic", "visual"], feature: "celestial-cacophony",
            candidates: (fight, actor) => {
                const caught = areaTargets(fight, actor, boom, null);
                return caught.length ? [{ targets: caught }] : [];
            },
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: boom, targets: cand.targets }, state),
            run: (fight, actor, choice) => saveAction(fight, actor, { action: boom, targets: choice.targets.filter(isUp) }),
        });
    }
    // deep-freeze.json (12th, 2 actions): cold damage equal to the level at one creature within 60 feet, Reflex against the class DC; slowed 1 on a critical failure.
    if (feats.has("deep-freeze")) {
        actions.push({
            id: "deep-freeze", name: "Deep Freeze", feature: "deep-freeze", kind: "save", cost: 2, dc: "class", save: "reflex", range: 60, damage: String(level), type: "cold", traits: ["cold", "inventor", "manipulate"],
            effects: { criticalFailure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 1, phase: "start" } }] },
        });
    }
    if (feats.has("devastating-weaponry") && innovation === "weapon") actions.push(devastatingAction(weapon));
    if (feats.has("electrify-armor") && innovation === "armor") {
        actions.push({
            id: "electrify-armor", kind: "custom", cost: 1, traits: ["electricity", "inventor", "manipulate"], feature: "electrify-armor",
            candidates: (fight, actor) => (actor.memory.electrified === fight.round || !foesOf(fight, actor).some((f) => distance(f, actor) <= 10) ? [] : [{ targets: [] }]),
            score: (fight, actor) => foesOf(fight, actor).filter((f) => distance(f, actor) <= 10).length * 1.2 * (level >= 15 ? 5 : 2.5) * 0.5,
            run: (fight, actor) => { actor.memory.electrified = fight.round; },
        });
    }
    const companions = [];
    if (innovation === "construct") {
        const spec = constructSpec(level, cfg, seat);
        companions.push(spec);
        const id = spec.id;
        actions.push(commandAction({ id: "command-construct", companion: id, cost: 1, actions: 2 }));
        actions.push(commandAction({ id: "command-construct-2", companion: id, cost: 2, actions: 3 }));
        if (feats.has("megaton-strike")) spec.actions.push(megatonAction(cfg, spec.actions[0]));
        if (feats.has("lock-on")) {
            actions.push({
                id: "lock-on", kind: "custom", cost: 1, traits: ["inventor"], feature: "lock-on",
                candidates: (fight, actor) => { const k = constructOf(fight, actor); return k && isUp(k) && actor.memory.commandedRound !== fight.round && actor.memory.lockedRound !== fight.round ? foesOf(fight, k).filter((f) => distance(k, f) <= 10).map((f) => ({ targets: [f] })) : []; },
                score: (fight, actor, cand, state) => (state.actionsLeft >= 2 ? 0.25 * threatPerAction(fight, constructOf(fight, actor)) * 2 : 0),
                run: (fight, actor) => {
                    actor.memory.lockedRound = fight.round;
                    const k = constructOf(fight, actor);
                    addEffect(k, { slug: "lock-on", feature: "lock-on", modifiers: [{ domains: ["attack"], value: level >= 15 ? 4 : 3, type: "circumstance" }], expiry: { of: actor.id, phase: "end", turns: 1 } }, actor.id);
                },
            });
        }
        if (feats.has("engine-of-destruction")) {
            actions.push({
                id: "engine-of-destruction", kind: "custom", cost: 3, traits: ["inventor"], feature: "engine-of-destruction",
                candidates: (fight, actor) => { const k = constructOf(fight, actor); if (!k || !isUp(k) || actor.memory.commandedRound === fight.round) return []; const t = foesOf(fight, k).filter((f) => distance(k, f) <= 30); return t.length >= 2 ? [{ targets: t }] : []; },
                score: (fight, actor, cand, state) => { const k = constructOf(fight, actor); return cand.targets.reduce((s, t) => s + scoreOf(fight, k, { action: { ...k.spec.actions[0], attack: k.spec.actions[0].attack + 2, reach: 30 }, targets: [t] }, { ...state, attacksMade: 0 }), 0); },
                run: (fight, actor, choice) => {
                    actor.memory.commandedRound = fight.round;
                    const k = constructOf(fight, actor);
                    k.attacksMade = 0;
                    for (const t of choice.targets) if (isUp(t) && isUp(k)) strike(fight, k, { action: { ...k.spec.actions[0], attack: k.spec.actions[0].attack + 2, reach: 30 }, targets: [t] }, { attacksMade: 0 });
                },
            });
        }
    }
    // Armor modifications: resistances.
    const resist = {};
    const half = Math.floor(level / 2);
    if (innovation === "armor") {
        const reactance = (has("enhanced-resistance") ? level : 3 + half);
        resist.acid = reactance;
        resist.electricity = reactance;
        const physical = { "dense-plating": "slashing", "layered-mesh": "piercing", "tensile-absorption": "bludgeoning" };
        for (const [m, t] of Object.entries(physical)) if (has(m)) resist[t] = has("incredible-resistance") ? level : half;
        if (has("physical-protections")) for (const t of ["bludgeoning", "piercing", "slashing"]) resist[t] = Math.max(resist[t] ?? 0, half);
        if (has("energy-barrier")) for (const t of ["acid", "cold", "electricity", "fire", "force", "sonic", "vitality", "void"]) resist[t] = Math.max(resist[t] ?? 0, 2 + half);
    }
    const standing = [];
    if (has("antimagic-plating")) standing.push({ slug: "antimagic-plating", modifiers: [{ domains: ["will", "reflex"], value: 1, type: "circumstance" }] });
    return {
        id: seat, name: "Inventor", side: "party", level,
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        attributes: c.attr, skills: { crafting: cfg.crafting },
        saveAdjustments: saveAdjustmentsAt(CLS, level),
        ...(innovation !== "weapon" ? { shield: { ac: 2, hardness: shieldHardness(level) }, reactions: ["shield-block"] } : {}),
        ...(Object.keys(resist).length ? { iwr: { resistances: resist } } : {}),
        ...(standing.length ? { standing } : {}),
        ...(innovation === "construct" ? { formation: "back", backDistance: 10 } : {}),
        actions,
        companions,
        plugins: [inventorPlugin(cfg)],
        policy: {
            score: (cand, { state, base }) => {
                // Aerodynamic Construction's sweep: +1 to the turn's later Strikes at another creature, read as a little more worth.
                if (cand.action === weapon && has("aerodynamic-construction") && state.attacksMade > 0) return base * 1.05;
                return undefined;
            },
        },
        coverage: coverageOf(meta, [...classFeatureSlugs(CLS, level), FEATURE[innovation], ...chosen.filter((m) => meta.handles.includes(m) || meta.marks[m]), ...feats]),
        notes: { innovation, modifications: chosen, feats: [...feats], ...(companions.length ? { construct: companions[0].tier } : {}) },
    };
}
