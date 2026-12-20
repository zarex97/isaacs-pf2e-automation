/**
 * Summoner (Impossible Magic, the remaster of Secrets of Magic): a Charisma wave caster whose eidolon does the
 * fighting. One spec per remaster eidolon: aberrant, angel, anger phantom, beast, demon, devotion phantom, dragon,
 * elemental, fey, ooze, plant, swarm, undead (13 of the 15 `class-features/summoner/*-eidolon.json`; construct and
 * psychopomp are Secrets of Magic only).
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) and the Paizo snapshot:
 *
 * - **Chassis** (snapshot): 10 Hit Points; simple weapons and unarmored defense; spellcasting trained → expert 9 →
 *   master 17 (Charisma); the wave caster's two highest ranks (magus.mjs `waveSlots`); a focus pool of 1.
 * - **The eidolon** (`class-features/summoner/eidolon.json`) is a companion (sim/engine/companions.mjs) on the
 *   summoner's seat. Its numbers, as the remaster's Eidolons rules give them (https://2e.aonprd.com/Rules.aspx?ID=3682):
 *   the strength array (Str +4, Dex +2; +2 AC with a Dexterity cap of +3, as the primordial elemental and brazen swarm
 *   arrays print it) and its type's Con, Int, Wis and Cha; four boosts at 5, 10, 15 and 20 and one more at 17
 *   (Eidolon Transcendence); unarmed attacks trained → expert 5 → master 13 (Eidolon Unarmed Expertise and Mastery),
 *   unarmored defense trained → expert 11 → master 19; Perception and saves at the summoner's ranks (Shared Vigilance,
 *   Shared Reflexes, Twin Juggernauts, Shared Resolve); the summoner's armor and handwraps runes (potency, striking,
 *   resilient); Eidolon Weapon Specialization 7 and greater 15. A primary attack 1d8 (trip) and a secondary 1d6 agile
 *   finesse.
 * - **Shared Hit Points** ("you both share a single pool of Hit Points"): the eidolon's Hit Points are the summoner's,
 *   kept equal by the plugin — every loss or heal on one is written onto the other, and damage one enemy action deals
 *   both counts once (the greater). Damage that empties the pool through the eidolon knocks the summoner out; the
 *   summoner at 0 unmanifests the eidolon (`dead`, so it leaves the fight); a rest puts it back beside a standing
 *   summoner. The companion carries `sharesHp`, so the party's Hit Point total counts the pool once (sim/run.mjs).
 * - **Shared actions** ("you and your eidolon share your actions and multiple attack penalty"): the eidolon never takes
 *   a turn of its own. The summoner spends 1 action for the eidolon to take 1, and **Act Together**
 *   (`actions/class/summoner/act-together.json`, once a round) gives one of them an action or activity of 1–3 actions
 *   and the other a single action. One penalty counts for both.
 * - **Boost Eidolon** (`spells/focus/summoner/boost-eidolon.json`, a link cantrip): +2 status to the eidolon's unarmed
 *   damage, 2 per weapon die (to +8), for a round. **Reinforce Eidolon** (2nd): +1 status to AC and saves, resistance
 *   half the rank. **Evolution Surge** is not played (Speed and reach change little on the one-dimensional line).
 * - **Manifest Eidolon** (3 actions; 1 with Instant Manifestation at 19th): the eidolon back beside the summoner.
 * - Each eidolon's initial, symbiosis (7th) and transcendence (17th) abilities, where a fight feels them:
 *     aberrant   Surprising Anatomy (a reaction Strike at an adjacent foe that damages it)
 *     angel      — (holy strikes: no unholy benchmark creature); Angelic Mercy (17th): heal, once a day
 *     anger      Furious Strike (2: counts two attacks, +1/2/3 dice and +1/2/3 damage at 1/10/18); Seething Frenzy (7th)
 *     beast      Beast's Charge (2: two Strides and a Strike, +1 circumstance); Primal Roar (7th: Demoralize every foe);
 *                Whirlwind Maul (17th: a Strike at up to four foes in reach)
 *     demon      Visions of Sin (7th: Will — no reactions / slowed 1 / and confused, once per 10 minutes)
 *     devotion   Dutiful Retaliation (a reaction Strike at a foe within 15 ft that hits the summoner); Devotion Aura (17th)
 *     dragon     Dragon Breath (2: ⌈level/2⌉d6, 30-ft cone, basic Reflex, recharge 1d4 rounds); Draconic Frenzy (7th)
 *     elemental  fire core (+1 fire on Strikes, fire resistance half the level); Elemental Burst (7th: (level−1)d6,
 *                20-ft burst, basic Reflex, once per 10 minutes, the pool loses the level)
 *     fey        two innate cantrips (electric arc) at the summoner's spell attack and DC
 *     ooze       resistance half the level to precision and critical damage; Stretching Pseudopods (7th: reach 10)
 *     plant      Tendril Strike (1: +5 ft reach); Growing Vines (7th: reach 10)
 *     swarm      weakness to area damage equal to its level; Swarming Assault (2: ⌈level/2⌉d6 basic Reflex to the
 *                creatures in its space, recharge 1d4 rounds)
 *     undead     Drain Life (7th: a Strike, then Fortitude — void damage half the level, drained, temporary HP)
 *
 * Approximations: the eidolon is always the strength array; the summoner casts its tradition's damage and control
 * spells from shared slots and otherwise Boosts; abilities that only move a creature on a grid are read as the Strikes
 * they end in.
 *
 * Sources for the Default lines (summarised, not quoted):
 *   [RB-S]  RPGBOT summoner handbook and eidolons, https://rpgbot.net/p2/characters/classes/summoner/ — Act Together with
 *           Boost Eidolon every turn the core loop; Extend Boost, Lifelink Surge and Eidolon's Wrath the link-spell
 *           favourites; the strength eidolon the default; Hulking and Towering Size for reach; dragon and beast the
 *           strongest strikers, angel and fey the support eidolons.
 *   [RD-S]  r/Pathfinder2e, e.g. https://www.reddit.com/r/Pathfinder2e/comments/1uvlw3x/ — how an eidolon earns its keep
 *           (two bodies, one action pool); dissent: Tandem Strike and Magical Onslaught as the better 6th/10th picks.
 *   [AoN]   https://2e.aonprd.com/Classes.aspx?ID=77, https://2e.aonprd.com/Rules.aspx?ID=3682
 */
import { at, attribute, runes, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, has, removeCondition, valueOf } from "../rules/conditions.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { affordable, areaTargets, costOf, dealDamage, execute, heal, knockOut, saveAction, strike } from "../engine/actions.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { companionOf } from "../engine/companions.mjs";
import { moveToward } from "../engine/grid.mjs";
import { distance, foesOf, isUp, withinReach } from "../engine/state.mjs";
import { candidates, choose as greedyChoose, effectValue, planValue, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { castSpell, casterPolicy } from "./wizard.mjs";
import { waveSlots } from "./magus.mjs";
import { cantripRank, catalogueMarks, chassisFor, classData, classFeatureSlugs, coverageOf, rollCheck, skillModifier } from "./paizo.mjs";

import { arrival, bond, eidolonActions, extrasPlugin, ownActions } from "./summoner/extras.mjs";

const CLS = "summoner";

/** src/module/dc.ts `dcByLevel`: the standard DC of a level (Extend Boost's check). */
const DC_BY_LEVEL = [13, 14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
const levelDC = (level) => DC_BY_LEVEL[Math.max(-1, Math.min(25, level)) + 1];

/** Each eidolon: tradition, its printed Con/Int/Wis/Cha, Speed, primary attack damage type, and what the plugin reads. */
const EIDOLONS = {
    aberrant: { tradition: "occult", con: 2, wis: 1, type: "slashing" },
    angel: { tradition: "divine", con: 1, wis: 1, type: "bludgeoning" },
    "anger-phantom": { tradition: "occult", con: 3, wis: -1, type: "bludgeoning" },
    beast: { tradition: "primal", con: 3, wis: 1, type: "piercing" },
    demon: { tradition: "divine", con: 3, wis: -1, type: "slashing" },
    "devotion-phantom": { tradition: "occult", con: 3, wis: 0, type: "bludgeoning" },
    dragon: { tradition: "arcane", con: 1, wis: 0, type: "slashing" },
    elemental: { tradition: "primal", con: 3, wis: 1, type: "bludgeoning" },
    fey: { tradition: "primal", con: 0, wis: -1, type: "bludgeoning" },
    ooze: { tradition: "arcane", con: 3, wis: 1, type: "bludgeoning", speed: 20 },
    plant: { tradition: "primal", con: 3, wis: 1, type: "bludgeoning" },
    swarm: { tradition: "primal", con: 3, wis: 0, type: "piercing" },
    undead: { tradition: "divine", con: 3, wis: 1, type: "slashing" },
};
const TYPES = Object.keys(EIDOLONS);
const FEATURE = Object.fromEntries(TYPES.map((t) => [t, `${t}-eidolon`]));

/** The Default line (every eidolon shares it: the guides' choices are the link spells and size evolutions). */
// Re-picked from the Swaps for Band v4 (#207): 8 Eidolon's Retort, 10 Protective Bond and 12 Alacritous Action, over Hulking Size, Magical Onslaught and Link Focus.
const LINE = { 1: "extend-boost", 2: "reinforce-eidolon", 4: "lifelink-surge", 6: "eidolons-wrath", 8: "eidolons-retort", 10: "protective-bond", 12: "alacritous-action", 14: "resilient-shell", 16: "eidolons-trample", 18: "hobbling-criticals", 20: "eternal-boost" };
const PLAYS = {
    1: ["extend-boost", "advanced-weaponry", "energy-heart"],
    2: ["reinforce-eidolon", "ranged-combatant", "alacritous-action", "magical-understudy"],
    4: ["lifelink-surge", "bloodletting-claws", "defend-summoner", "dual-energy-heart", "reactive-dismissal", "tandem-movement"],
    6: ["eidolons-wrath", "tandem-strike", "eidolons-retort", "blood-frenzy", "master-summoner", "ostentatious-arrival"],
    8: ["hulking-size", "energy-resistance", "boost-summons", "constricting-hold", "magical-adept", "protective-pose", "surprising-leap"],
    10: ["magical-onslaught", "nimble-form", "merciless-rend", "protective-bond", "transpose", "weighty-impact"],
    12: ["link-focus", "towering-size", "grasping-limbs", "summoners-call", "flexible-transmogrification"],
    14: ["resilient-shell", "spell-repelling-form", "guiding-retort", "piercing-jab", "share-eidolon-magic"],
    16: ["eidolons-trample", "effortless-concentration", "ever-vigilant-senses"],
    18: ["hobbling-criticals", "magical-master"],
    20: ["eternal-boost", "twin-eidolon", "legendary-summoner"],
};
/** A feat only with another, or only for some eidolons. */
const NEEDS = {
    "blood-frenzy": (f) => f.has("bloodletting-claws"),
    "guiding-retort": (f) => f.has("eidolons-retort"),
    "magical-adept": (f) => f.has("magical-understudy"),
    "magical-master": (f) => f.has("magical-adept"),
    "share-eidolon-magic": (f) => f.has("magical-understudy"),
    "legendary-summoner": (f) => f.has("master-summoner"),
    "boost-summons": (f) => f.has("master-summoner"),
    "effortless-concentration": (f) => f.has("master-summoner"),
    "grasping-limbs": (f) => f.has("advanced-weaponry"),
    "constricting-hold": (f) => f.has("advanced-weaponry"),
    "merciless-rend": (f, type) => EIDOLONS[type].type === "slashing",
    "piercing-jab": (f, type) => EIDOLONS[type].type === "piercing",
};
const slots = {};
for (const [lvl, list] of Object.entries(PLAYS)) slots[lvl] = [LINE[lvl], ...list.filter((s) => s !== LINE[lvl])];

export const meta = {
    id: CLS,
    name: "Summoner",
    catalogue: { class: CLS },
    subclasses: TYPES,
    defaultSubclass: "swarm",
    slots,
    handles: [
        ...new Set(Object.values(PLAYS).flat()), ...Object.values(FEATURE),
        "eidolon", "evolution-feat", "summoner-spellcasting", "spell-repertoire", "spell-repertoire-summoner", "link-spells", "shared-vigilance", "signature-spells",
        "eidolon-unarmed-expertise", "eidolon-symbiosis", "eidolon-weapon-specialization", "expert-spellcaster", "shared-reflexes",
        "eidolon-defensive-expertise", "twin-juggernauts", "simple-weapon-expertise", "weapon-specialization", "eidolon-unarmed-mastery",
        "defensive-robes", "shared-resolve", "greater-eidolon-specialization", "master-spellcaster", "eidolon-transcendence",
        "instant-manifestation", "eidolon-defensive-mastery",
    ],
    partial: {
        eidolon: "the eidolon is always the strength array; its Evolution Surge is not played",
        "aberrant-eidolon": "Unfathomable Mind and Maddening Whispers wait on mental effects the benchmark does not use",
        "angel-eidolon": "Hallowed Strikes and Traveler's Aura meet no unholy creature or environment",
        "demon-eidolon": "Demonic Strikes meet no holy creature; Blasphemous Decree is not cast",
        "devotion-phantom-eidolon": "Steadfast Devotion waits on mental effects the benchmark does not use",
        "dragon-eidolon": "Empower Breath is not played",
        "elemental-eidolon": "Elemental Maelstrom is read as Whirlwind Maul's Strikes",
        "fey-eidolon": "Fey Mischief's and Fey Chicanery's spells are not cast",
        "ooze-eidolon": "Flowing Engulf is not played",
        "plant-eidolon": "Field of Roots is not played",
        "swarm-eidolon": "the dispersed form, Redistribute and Sickening Assault are not played",
        "undead-eidolon": "Rejuvenation is not played",
        "anger-phantom-eidolon": "the Anger Aura meets no benchmark resistance",
        "eidolons-trample": "read as a 30-ft line of the secondary attack's damage, basic Reflex",
        "magical-onslaught": "the cantrip is the summoner's damage cantrip; off-guard applies to it on a hit",
        "twin-eidolon": "the summoner fights as a second copy of the eidolon's Strikes",
        "advanced-weaponry": "the grapple trait on the primary attack, and with it the Trip and Grapple its traits allow",
        "grasping-limbs": "a hold lasts two of the eidolon's turns, or until the target Escapes",
        "piercing-jab": "the hold lasts to the end of the target's next turn",
        "guiding-retort": "the target is moved straight off",
        "summoners-call": "used when the pool is under two fifths and the eidolon is the one beset",
        "reactive-dismissal": "used when the blow would empty the pool and this keeps it from doing so",
        "master-summoner": "the slot is one rank under the highest where there is one; the creature is the strongest the Roster has for the tradition (construct, animal, plant or undead)",
        "effortless-concentration": "Sustains the Master Summoner's creature",
        "flexible-transmogrification": "the evolution chosen each day is Bloodletting Claws, or Alacritous Action when that is held",
        "protective-pose": "the Medicine bonus is not played",
        "magical-master": "the spells are the tradition's line at each rank",
    },
    marks: catalogueMarks({
        inert: {
            "a Secrets of Magic eidolon the remaster does not reprint": ["construct-eidolon", "psychopomp-eidolon"],
            "attribute boosts are the chassis's tiers": ["ability-boosts"],
            "free heightening: the Default line casts each spell at its slot's rank": ["unlimited-signature-spells"],
            "the Build's evolutions are already the ones chosen for the fight": ["true-transmogrification"],
            "a size, a Speed or a mount nothing in the engine reads": ["airborne-form", "burrowing-form", "steed-form", "shrink-down", "miniaturize"],
            "outside combat": ["dual-studies", "expanded-senses", "glider-form", "unfetter-eidolon", "amphibious-form", "skilled-partner", "vibration-sense"],
        },
        unmodelled: {
            "the summoner inside its eidolon, with no turn of its own: not written": ["meld-into-eidolon"],
            "a form that cannot Strike, for three actions: not written": ["phase-out"],
        },
    }),
};

/* ------------------------------------------------------------------------------------------------ */
/*  The eidolon                                                                                      */
/* ------------------------------------------------------------------------------------------------ */

/** An attribute with four boosts at 5, 10, 15 and 20 (a boost to +4 or more adds ½), plus `apex` from 17th. */
function boosted(base, level, apex = 0) {
    let v = base;
    for (const l of [5, 10, 15, 20]) if (level >= l) v += v >= 4 ? 0.5 : 1;
    return Math.floor(v) + (level >= 17 ? apex : 0);
}

const STATE = "summoner";
function stateOf(owner) {
    return (owner.memory[STATE] ??= { actedTogether: -1, boostUntil: -1, breathAt: 0, assaultAt: 0, burstUsed: false, visionsUsed: new Set(), mercy: false, pool: null, frenzy: false, lifelink: 0, roarUsed: new Set() });
}
const eidolonOf = (fight, owner) => companionOf(fight, owner, `${owner.id}:eidolon`);

/**
 * The eidolon's companion spec at `level`: Strikes off a pseudo-chassis at its own attributes and the summoner's runes.
 */
function eidolonSpec(level, type, cfg, summoner) {
    const e = EIDOLONS[type];
    const ranks = classData(CLS).ranks;
    const attr = { str: boosted(4, level, 1), dex: boosted(2, level), con: boosted(e.con, level), wis: boosted(e.wis, level), int: 0, cha: 0 };
    const unarmed = at({ 1: 1, 5: 2, 13: 3 }, level);
    const unarmored = at({ 1: 1, 11: 2, 19: 3 }, level);
    const prof = (rank) => (rank > 0 ? level + 2 * rank : 0);
    const spec = level >= 15 ? "greater" : level >= 7 ? "spec" : null;
    const pc = { level, attr, weaponProf: prof(unarmed), weaponRank: unarmed, specialization: spec };
    const reach = (cfg.feats.has("towering-size") ? 15 : cfg.feats.has("hulking-size") || (["ooze", "plant"].includes(type) && level >= 7) ? 10 : 5);
    const fire = type === "elemental" ? [{ formula: "1", type: "fire" }] : [];
    const primary = { ...weaponStrike(pc, { id: "eidolon-primary", name: "Primary attack", die: "d8", type: e.type, traits: ["unarmed", "trip"], reach, extra: fire }), dice: runes.strikingDice(level) };
    const secondary = { ...weaponStrike(pc, { id: "eidolon-secondary", name: "Secondary attack", die: "d6", type: e.type === "bludgeoning" ? "bludgeoning" : "slashing", traits: ["unarmed", "agile", "finesse"], reach, extra: fire }), dice: runes.strikingDice(level) };
    if (cfg.feats.has("nimble-form")) secondary.traits = [...secondary.traits, "nimble"];
    const actions = [primary, secondary, ...typeActions(type, level, cfg, { primary, secondary, attr })];
    if (cfg.feats.has("ranged-combatant")) actions.push({ ...weaponStrike(pc, { id: "eidolon-ranged", name: "Ranged attack", die: "d4", type: "force", traits: ["unarmed", "magical", "propulsive"], range: 30, damageAttribute: null }) });
    const save = (rank, a) => a + prof(rank) + runes.resilient(level);
    const saveAdjustments = {};
    if (level >= 11) saveAdjustments.fortitude = { success: "to-critical-success" };
    if (level >= 15) saveAdjustments.will = { success: "to-critical-success" };
    const resist = {};
    if (type === "elemental") resist.fire = Math.max(1, Math.floor(level / 2));
    // energy-heart.json (1st), dual-energy-heart.json (4th), energy-resistance.json (8th): resistance to the energy types it is tuned to, half the level, the level with Energy Resistance
    // (fire, and cold with the second heart: the energies the Roster deals most).
    {
        const per = cfg.feats.has("energy-resistance") ? level : Math.max(1, Math.floor(level / 2));
        if (cfg.feats.has("energy-heart")) resist.fire = Math.max(resist.fire ?? 0, per);
        if (cfg.feats.has("dual-energy-heart")) resist.cold = Math.max(resist.cold ?? 0, per);
    }
    if (cfg.feats.has("resilient-shell")) for (const t of ["bludgeoning", "piercing", "slashing"]) resist[t] = level >= 17 ? 6 : 5;
    return {
        id: `${summoner}:eidolon`, name: `Eidolon (${type})`, level,
        hp: cfg.hp, sharesHp: true, diesAtZero: true,
        ac: 10 + prof(unarmored) + Math.min(attr.dex, 3) + 2 + runes.armorPotency(level),
        speed: (e.speed ?? 25) + (cfg.feats.has("alacritous-action") ? 10 : 0), perception: attr.wis + prof(at(ranks.perception, level)),
        saves: { fortitude: save(at(ranks.fortitude, level), attr.con), reflex: save(at(ranks.reflex, level), attr.dex), will: save(at(ranks.will, level), attr.wis) },
        skills: { intimidation: skillModifier(0, 1, level), athletics: skillModifier(attr.str, level >= 7 ? 2 : 1, level) },
        spellDC: cfg.spellDC, classDC: cfg.spellDC,
        saveAdjustments,
        ...(Object.keys(resist).length || type === "swarm" ? { iwr: { resistances: resist, ...(type === "swarm" ? { weaknesses: {} } : {}) } } : {}),
        actions,
        policy: { score: (cand, { actor }) => (actor.memory.only && !actor.memory.only(cand.action) ? 0 : cand.action.gate?.(actor) === false ? 0 : undefined) },
    };
}

/** The eidolon type's own activities. */
function typeActions(type, level, cfg, { primary, secondary }) {
    const out = [];
    const strikeAt = (fight, eid, t, action, opts = {}) => (isUp(t) && isUp(eid) ? strike(fight, eid, { action, targets: [t] }, opts) : null);
    const owner = (fight, eid) => fight.byId.get(eid.spec.companionOf);
    if (type === "beast") {
        out.push({
            id: "beasts-charge", kind: "custom", cost: 2, traits: ["eidolon"], feature: "beasts-charge",
            candidates: (fight, eid) => foesOf(fight, eid).filter((f) => !withinReach(eid, f, primary.reach) && distance(eid, f) <= 2 * eid.spec.speed + primary.reach).map((f) => ({ targets: [f] })),
            score: (fight, eid, cand, state) => scoreOf(fight, eid, { action: { ...primary, attack: primary.attack + 1 }, targets: cand.targets }, state),
            run: (fight, eid, choice) => {
                const t = choice.targets[0];
                const moved = Math.max(0, distance(eid, t) - primary.reach);
                moveToward(null, eid, t, 1000, primary.reach);
                strikeAt(fight, eid, t, moved >= 20 ? { ...primary, attack: primary.attack + 1 } : primary);
            },
        });
        if (level >= 7) {
            out.push({
                id: "primal-roar", kind: "custom", cost: 2, traits: ["auditory", "eidolon"], feature: "primal-roar",
                candidates: (fight, eid) => (stateOf(owner(fight, eid)).roarUsed.size < foesOf(fight, eid).length ? [{ targets: foesOf(fight, eid).filter((f) => !stateOf(owner(fight, eid)).roarUsed.has(f)) }] : []),
                score: (fight, eid, cand) => cand.targets.reduce((s, t) => s + 0.6 * effectValue(fight, eid, t, { type: "condition", slug: "frightened", value: 1 }), 0),
                run: (fight, eid, choice) => {
                    for (const t of choice.targets) {
                        stateOf(owner(fight, eid)).roarUsed.add(t);
                        const r = rollCheck(fight, eid, { base: eid.spec.skills.intimidation + 2, domains: DOMAINS.skill("intimidation"), target: t, dcBase: 10 + t.spec.saves.will, dcDomains: DOMAINS.saveDC("will") });
                        if (r.degree >= 2) addCondition(t, { slug: "frightened", value: r.degree === 3 ? 2 : 1, source: eid.id, feature: "primal-roar" });
                    }
                },
            });
        }
        if (level >= 17) out.push(maulAction(primary));
    } else if (type === "anger-phantom") {
        const n = level >= 18 ? 3 : level >= 10 ? 2 : 1;
        const furious = { ...primary, id: "furious-strike", attacksCounted: 2, damage: primary.damage.replace(/^(\d+)d8/, (m, d) => `${Number(d) + n}d8`).replace(/([+-]\d+)?$/, (m) => `+${(m ? Number(m) : 0) + n}`) };
        out.push({ ...furious, cost: 2, feature: "furious-strike" });
    } else if (type === "dragon") {
        const breath = { id: "dragon-breath", kind: "save", cost: 2, dc: cfg.spellDC, save: "reflex", basic: true, damage: `${Math.ceil(level / 2)}d6`, type: "fire", area: { type: "cone", size: 30 }, traits: ["eidolon", "arcane"], feature: "dragon-breath", range: 30, gate: (eid) => eid.memory.breathReady !== false };
        out.push(breath);
        if (level >= 7) {
            out.push({
                id: "draconic-frenzy", kind: "custom", cost: 2, traits: ["eidolon"], feature: "draconic-frenzy",
                candidates: (fight, eid) => foesOf(fight, eid).filter((f) => withinReach(eid, f, primary.reach)).map((f) => ({ targets: [f] })),
                score: (fight, eid, cand, state) => scoreOf(fight, eid, { action: primary, targets: cand.targets }, state) + scoreOf(fight, eid, { action: secondary, targets: cand.targets }, { ...state, attacksMade: state.attacksMade + 1 }) + scoreOf(fight, eid, { action: secondary, targets: cand.targets }, { ...state, attacksMade: state.attacksMade + 2 }),
                run: (fight, eid, choice) => {
                    for (const a of [primary, secondary, secondary]) {
                        const r = strikeAt(fight, eid, choice.targets[0], a);
                        if (r?.degree === 3) eid.memory.breathReady = true;
                    }
                },
            });
        }
    } else if (type === "demon" && level >= 7) {
        out.push({
            id: "visions-of-sin", kind: "save", cost: 2, dc: cfg.spellDC, save: "will", range: 30, traits: ["divine", "eidolon", "emotion", "mental"], feature: "visions-of-sin",
            frequency: { per: "encounter", max: 1 }, area: { type: "single" },
            effects: {
                failure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "end" } }],
                criticalFailure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "end" } }, { type: "condition", slug: "stunned", value: 1 }],
            },
        });
    } else if (type === "elemental" && level >= 7) {
        out.push({ id: "elemental-burst", kind: "save", cost: 2, dc: cfg.spellDC, save: "reflex", basic: true, damage: `${Math.max(6, level - 1)}d6`, type: "fire", area: { type: "burst", size: 20 }, range: 60, traits: ["concentrate", "eidolon"], feature: "elemental-burst", frequency: { per: "encounter", max: 1 }, selfCost: level });
        if (level >= 17) out.push(maulAction(primary, "elemental-maelstrom", 3));
    } else if (type === "fey") {
        out.push({ ...castSpell("electric-arc", { spellDC: cfg.spellDC, spellAttack: cfg.spellAttack }, { rank: cantripRank(level) }), id: "fey-electric-arc", feature: "fey-gift-spells" });
    } else if (type === "plant") {
        out.push({ ...primary, id: "tendril-strike", reach: primary.reach + 5, lunging: true, feature: "tendril-strike" });
    } else if (type === "swarm") {
        out.push({ id: "swarming-assault", kind: "save", cost: 2, dc: cfg.spellDC, save: "reflex", basic: true, damage: `${Math.ceil(level / 2)}d6`, type: "piercing", area: { type: "emanation", size: 5 }, traits: ["eidolon"], feature: "swarming-assault", gate: (eid) => eid.memory.assaultReady !== false });
    } else if (type === "undead" && level >= 7) {
        out.push({
            id: "drain-life", kind: "custom", cost: 2, traits: ["divine", "eidolon", "void"], feature: "drain-life",
            candidates: (fight, eid) => foesOf(fight, eid).filter((f) => withinReach(eid, f, primary.reach)).map((f) => ({ targets: [f] })),
            score: (fight, eid, cand, state) => { const { p } = strikeOutlook(fight, eid, primary, cand.targets[0], { attacksMade: state.attacksMade }); return scoreOf(fight, eid, { action: primary, targets: cand.targets }, state) + (p[2] + p[3]) * (Math.floor(level / 2) * 0.7 + cand.targets[0].level * 0.4); },
            run: (fight, eid, choice) => {
                const t = choice.targets[0];
                const r = strikeAt(fight, eid, t, primary);
                if (!r || r.degree < 2 || !isUp(t)) return;
                const [res] = saveAction(fight, eid, { action: { id: "drain-life-save", kind: "save", dc: cfg.spellDC, save: "fortitude", feature: "drain-life" }, targets: [t] });
                const degree = Math.max(0, (res?.degree ?? 2) - (r.degree === 3 ? 1 : 0));
                if (degree <= 2) dealDamage(fight, { actor: eid, target: t, byType: new Map([["void", Math.floor(level / 2)]]), feature: "drain-life" });
                if (degree <= 1) { const o = owner(fight, eid); setTemp(o, eid, Math.max(eid.temp, t.level * (degree === 0 ? 2 : 1))); }
            },
        });
    }
    return out;
}

/** Whirlwind Maul / Elemental Maelstrom: a Strike at each foe in reach (up to four), the penalty after. */
function maulAction(primary, id = "whirlwind-maul", cost = 2) {
    return {
        id, kind: "custom", cost, traits: ["eidolon"], feature: id,
        candidates: (fight, eid) => { const t = foesOf(fight, eid).filter((f) => distance(eid, f) <= primary.reach + (cost === 3 ? 25 : 0)).slice(0, 4); return t.length >= 2 ? [{ targets: t }] : []; },
        score: (fight, eid, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, eid, { action: { ...primary, reach: 999 }, targets: [t] }, state), 0),
        run: (fight, eid, choice) => {
            const made = eid.attacksMade;
            for (const t of choice.targets) if (isUp(t) && isUp(eid)) strike(fight, eid, { action: { ...primary, reach: 999 }, targets: [t] }, { attacksMade: made });
            eid.attacksMade = made + choice.targets.length;
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The shared pool                                                                                  */
/* ------------------------------------------------------------------------------------------------ */

function setTemp(owner, eid, v) {
    if (owner) owner.temp = v;
    if (eid) eid.temp = v;
}

/** The eidolon unmanifests: out of the fight until Manifest Eidolon or a rest. */
function unmanifest(eid) {
    if (!eid || eid.dead) return;
    eid.hp = 0;
    eid.dead = true;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Shared actions                                                                                   */
/* ------------------------------------------------------------------------------------------------ */

/** The eidolon takes `n` actions inside the summoner's turn, sharing its multiple attack penalty. */
function eidolonActs(fight, owner, eid, n, { only = null, once = false } = {}) {
    if (!eid || !isUp(eid)) return;
    const keep = fight.memo;
    fight.memo = new Map();
    eid.actionsLeft = n;
    eid.attacksMade = owner.attacksMade;
    eid.memory.only = only;
    try {
        for (let guard = 0; guard < 6 && eid.actionsLeft > 0 && isUp(eid) && foesOf(fight, eid).length; guard++) {
            const choice = greedyChoose(fight, eid);
            if (!choice) break;
            execute(fight, eid, choice);
            if (once) break;
        }
    } finally {
        eid.memory.only = null;
        owner.attacksMade = Math.max(owner.attacksMade, eid.attacksMade);
        eid.actionsLeft = 0;
        fight.memo = keep;
    }
}

/** What the eidolon's best plan with `n` actions (only `only` actions) is worth now, at the shared penalty. */
function eidolonWorth(fight, owner, eid, n, only = null) {
    if (!eid || !isUp(eid)) return 0;
    eid.memory.only = only;
    try {
        return planValue(fight, eid, n, owner.attacksMade);
    } finally {
        eid.memory.only = null;
    }
}

/** The eidolon spends one of the summoner's actions. */
function commandEidolon() {
    return {
        id: "eidolon-action", kind: "custom", cost: 1, traits: [], feature: "eidolon",
        candidates: (fight, owner) => (isUp(eidolonOf(fight, owner) ?? { dead: true, hp: 0, conditions: new Map() }) ? [{ targets: [] }] : []),
        score: (fight, owner) => eidolonWorth(fight, owner, eidolonOf(fight, owner), 1, (a) => costOf(a) <= 1),
        run: (fight, owner) => eidolonActs(fight, owner, eidolonOf(fight, owner), 1, { only: (a) => costOf(a) <= 1, once: true }),
    };
}

/** A view of a combatant whose spec offers only `actions` (to list one action's candidates without the others'). */
function only(actor, actions) {
    return Object.assign(Object.create(Object.getPrototypeOf(actor)), actor, { spec: { ...actor.spec, actions, shield: null } });
}

/** The summoner's own single actions an Act Together may carry (Boost Eidolon and its kin first). */
function ownSingles(fight, owner) {
    const state = { actionsLeft: 1, attacksMade: owner.attacksMade };
    return candidates(fight, only(owner, owner.spec.actions.filter((a) => a.own && costOf(a) === 1)), state).filter((c) => costOf(c.action) === 1 && c.action.own && affordable({ ...owner, actionsLeft: 1 }, c.action) && fight.allows(owner, c.action))
        .map((c) => ({ c, s: scoreOf(fight, owner, c, state) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s)[0] ?? null;
}

/**
 * Act Together, eidolon leading: the eidolon takes an action or activity of `n` actions, the summoner a single action
 * (Boost Eidolon before the eidolon's, anything else after).
 */
function actTogether(n) {
    const only = (a) => costOf(a) === n;
    return {
        id: `act-together-${n}`, kind: "custom", cost: n, traits: ["summoner", "tandem"], feature: "act-together",
        candidates: (fight, owner) => {
            const eid = eidolonOf(fight, owner);
            return eid && isUp(eid) && stateOf(owner).actedTogether !== fight.round ? [{ targets: [] }] : [];
        },
        score: (fight, owner) => eidolonWorth(fight, owner, eidolonOf(fight, owner), n, only) + (ownSingles(fight, owner)?.s ?? 0),
        run: (fight, owner) => {
            stateOf(owner).actedTogether = fight.round;
            const eid = eidolonOf(fight, owner);
            const mine = ownSingles(fight, owner);
            const first = mine && mine.c.action.boost;
            const runMine = () => { if (mine && isUp(owner)) { owner.actionsLeft += 1; execute(fight, owner, mine.c); } };
            if (first) runMine();
            eidolonActs(fight, owner, eid, n, { only, once: true });
            if (!first) runMine();
        },
    };
}

/** Act Together, summoner leading: a 2-action spell, and the eidolon's single action. */
function actTogetherSpell(spellAct) {
    return {
        id: `act-together:${spellAct.id}`, kind: "custom", cost: 2, traits: [...(spellAct.traits ?? []), "tandem"], feature: "act-together",
        resource: undefined, carried: spellAct,
        candidates: (fight, owner) => {
            if (stateOf(owner).actedTogether === fight.round || !affordable({ ...owner, actionsLeft: 2 }, spellAct) || !fight.allows(owner, spellAct)) return [];
            return candidates(fight, only(owner, [spellAct]), { actionsLeft: 2, attacksMade: owner.attacksMade }).filter((c) => c.action === spellAct).map((c) => ({ targets: c.targets }));
        },
        score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: spellAct, targets: cand.targets }, state) + eidolonWorth(fight, owner, eidolonOf(fight, owner), 1, (a) => costOf(a) <= 1),
        run: (fight, owner, choice) => {
            stateOf(owner).actedTogether = fight.round;
            owner.actionsLeft += costOf(spellAct);
            execute(fight, owner, { action: spellAct, targets: choice.targets });
            eidolonActs(fight, owner, eidolonOf(fight, owner), 1, { only: (a) => costOf(a) <= 1, once: true });
        },
    };
}

/** Boost Eidolon (and Reinforce Eidolon): a status bonus on the eidolon for a round (Extend Boost: longer, a Focus Point). */
function boostAction(cfg, { reinforce = false, extended = false } = {}) {
    const id = `${reinforce ? "reinforce" : "boost"}-eidolon${extended ? "-extended" : ""}`;
    return {
        id, kind: "custom", cost: 1, own: true, boost: true, traits: ["cantrip", "concentrate", "summoner"], feature: reinforce ? "reinforce-eidolon" : "boost-eidolon",
        ...(extended ? { resource: { focus: 1 } } : {}),
        candidates: (fight, owner) => {
            const eid = eidolonOf(fight, owner);
            if (!eid || !isUp(eid) || eid.effects.some((e) => e.slug === "boost-eidolon" || e.slug === "reinforce-eidolon")) return [];
            return [{ targets: [eid] }];
        },
        score: (fight, owner, cand, state) => {
            const eid = cand.targets[0];
            const foe = foesOf(fight, eid).sort((a, b) => distance(eid, a) - distance(eid, b))[0];
            if (!foe) return 0;
            const turns = extended ? 3 : 1;
            if (reinforce) return 0.4 * turns * threatPerAction(fight, foe);
            const strikes = Math.min(2, Math.max(1, state.actionsLeft)) + (extended ? 2 * (turns - 1) : 0);
            const p = strikeOutlook(fight, eid, eid.spec.actions[0], foe, { attacksMade: state.attacksMade }).p;
            return strikes * cfg.boost * (p[2] + 2 * p[3]) * 0.8;
        },
        run: (fight, owner, choice) => {
            const eid = choice.targets[0];
            let turns = 1;
            if (extended) {
                const p = rollCheck(fight, owner, { base: cfg.tradSkill, domains: DOMAINS.skill("arcana"), dcBase: cfg.levelDC });
                turns = p.degree === 3 ? 4 : p.degree === 2 ? 3 : 1;
                if (p.degree < 2) owner.focus += 1;
            }
            const mods = reinforce ? [{ domains: ["ac", "saving-throw"], value: 1, type: "status" }] : [{ domains: ["strike-damage"], value: cfg.boost, type: "status" }];
            addEffect(eid, { slug: reinforce ? "reinforce-eidolon" : "boost-eidolon", feature: reinforce ? "reinforce-eidolon" : "boost-eidolon", modifiers: mods, expiry: { of: owner.id, phase: "start", turns } }, owner.id);
        },
    };
}

/** What summoner/extras.mjs takes from here. */
const KIT = { stateOf, eidolonOf, setTemp, unmanifest };

function manifestAction(cfg) {
    return {
        id: "manifest-eidolon", kind: "custom", cost: cfg.level >= 19 ? 1 : 3, own: true, traits: ["concentrate", "manipulate", "summoner"], feature: "manifest-eidolon",
        candidates: (fight, owner) => {
            const eid = eidolonOf(fight, owner);
            return eid && eid.dead && owner.hp > 0 && (stateOf(owner).noManifestUntil ?? -1) < fight.round && foesOf(fight, owner).length ? [{ targets: [] }] : [];
        },
        score: (fight, owner) => 6 * Math.max(1, threatPerAction(fight, owner)) + 10,
        run: (fight, owner) => {
            const eid = eidolonOf(fight, owner);
            if (!eid) return;
            eid.dead = false;
            eid.hp = owner.hp;
            eid.temp = owner.temp;
            eid.conditions = new Map();
            eid.effects = [];
            moveToward(null, eid, owner, 1000, 5);
            cfg.arrival?.(fight, owner, eid);
            eidolonActs(fight, owner, eid, 1, { once: true });
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin: the shared pool, the eidolon's reactions, recharges                                  */
/* ------------------------------------------------------------------------------------------------ */

function summonerPlugin(cfg) {
    return {
        id: "summoner",
        on: {
            encounterStart: ({ fight, owner }) => {
                const m = (owner.memory[STATE] = undefined, stateOf(owner));
                const eid = eidolonOf(fight, owner);
                if (eid) {
                    eid.memory.breathReady = true;
                    eid.memory.assaultReady = true;
                    moveToward(null, eid, { x: owner.position.x, y: owner.position.y + (owner.spec.formation === "back" ? 25 : 0) }, 1000, 5);
                }
                m.pool = null;
            },
            turnStart: ({ fight, owner, actor }) => {
                if (actor !== owner) return;
                const eid = eidolonOf(fight, owner);
                // The eidolon's own turn does nothing, so its "until your next turn" bookkeeping runs here.
                if (eid && isUp(eid)) {
                    // Lost and Altered Actions: the more severe slowed of the two counts once.
                    const extra = valueOf(eid, "slowed") - valueOf(owner, "slowed");
                    if (extra > 0) owner.actionsLeft = Math.max(0, owner.actionsLeft - extra);
                    if (has(eid, "stunned")) { const s = eid.conditions.get("stunned"); owner.actionsLeft = Math.max(0, owner.actionsLeft - s.value); removeCondition(eid, "stunned"); }
                    if (has(eid, "prone")) removeCondition(eid, "prone");
                    // Recharges (Dragon Breath, Swarming Assault: 1d4 rounds).
                    const m = stateOf(owner);
                    if (eid.memory.breathReady === false && fight.round >= m.breathAt) eid.memory.breathReady = true;
                    if (eid.memory.assaultReady === false && fight.round >= m.assaultAt) eid.memory.assaultReady = true;
                    // Lifelink Surge: fast healing on the shared pool.
                    if (m.lifelink > 0) { m.lifelink -= 1; heal(fight, owner, owner, cfg.lifelink, "lifelink-surge"); }
                    // Eternal Boost (20th): quickened for Boost Eidolon — read as the boost on every turn.
                    if (cfg.feats.has("eternal-boost") && !eid.effects.some((e) => e.slug === "boost-eidolon")) {
                        addEffect(eid, { slug: "boost-eidolon", feature: "eternal-boost", modifiers: [{ domains: ["strike-damage"], value: cfg.boost, type: "status" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                    }
                }
                owner.reactionUsed = false;
                if (eid) eid.reactionUsed = false;
            },
            actionStart: ({ fight, owner, actor, action }) => {
                const eid = eidolonOf(fight, owner);
                if (actor === eid && action.id === "dragon-breath") { eid.memory.breathReady = false; stateOf(owner).breathAt = fight.round + 1 + fight.rng.die(4); }
                if (actor === eid && action.id === "swarming-assault") { eid.memory.assaultReady = false; stateOf(owner).assaultAt = fight.round + 1 + fight.rng.die(4); }
                if (actor === eid && action.selfCost) dealDamage(fight, { actor: null, target: eid, byType: new Map([["untyped", Math.min(action.selfCost, eid.hp - 1)]]) });
                if (actor.side !== owner.side) stateOf(owner).foeAction = action;
            },
            actionEnd: ({ owner, actor }) => {
                if (actor.side !== owner.side) stateOf(owner).foeAction = null;
            },
            beforeDamage: ({ fight, owner, actor, target, hit, crit }) => {
                const eid = eidolonOf(fight, owner);
                if (!eid || (target !== owner && target !== eid)) return;
                const m = stateOf(owner);
                // Swarm form: weakness to area damage equal to its level.
                if (target === eid && cfg.type === "swarm" && m.foeAction?.area && m.foeAction.area.type !== "single") hit.amount += cfg.level;
                // Ooze physiology: resistance half the level to the extra damage of a critical hit.
                if (target === eid && cfg.type === "ooze" && crit) {
                    const r = Math.min(hit.amount, Math.max(1, Math.floor(cfg.level / 2)));
                    hit.amount -= r;
                    fight.telemetry.add(owner.seat, "mitigated", r, "ooze-physiology");
                }
                // Reinforce Eidolon's resistance, half the rank.
                if (target === eid && eid.effects.some((e) => e.slug === "reinforce-eidolon")) {
                    const r = Math.min(hit.amount, Math.max(1, Math.floor(cantripRank(cfg.level) / 2)));
                    hit.amount -= r;
                    fight.telemetry.add(owner.seat, "mitigated", r, "reinforce-eidolon");
                }
                // One enemy action that damages both of them takes only the greater amount from the pool.
                if (m.pool && m.pool.action === m.foeAction && m.foeAction) {
                    const already = m.pool.amount;
                    const extra = m.foeAction.area && bond(fight, cfg, owner, already, hit.amount) ? 0 : Math.max(0, hit.amount - already);
                    m.pool.amount = Math.max(already, hit.amount);
                    hit.amount = extra;
                } else if (m.foeAction) {
                    m.pool = { action: m.foeAction, amount: hit.amount };
                }
            },
            damage: ({ fight, owner, actor, target, crit }) => {
                const eid = eidolonOf(fight, owner);
                if (!eid || (target !== owner && target !== eid)) return;
                const other = target === owner ? eid : owner;
                if (other.dead) return;
                other.hp = Math.max(0, target.hp);
                other.temp = target.temp;
                if (target === eid && target.hp <= 0 && owner.hp <= 0 && !has(owner, "unconscious")) knockOut(fight, owner, crit, actor);
                if (target === owner && owner.hp <= 0) unmanifest(eid);
                // Reactions the eidolon makes with the shared reaction.
                if (!actor || actor.side === owner.side || owner.reactionUsed || !isUp(eid) || !isUp(actor)) return;
                if (cfg.type === "aberrant" && target === eid && withinReach(eid, actor, eid.spec.actions[0].reach)) {
                    owner.reactionUsed = true;
                    strike(fight, eid, { action: eid.spec.actions[0], targets: [actor] }, { attacksMade: 0, reaction: true });
                } else if (cfg.type === "devotion-phantom" && target === owner && distance(owner, actor) <= 15 && distance(owner, eid) <= 15 && stateOf(owner).foeAction?.kind === "strike") {
                    owner.reactionUsed = true;
                    strike(fight, eid, { action: { ...eid.spec.actions[0], reach: 999 }, targets: [actor] }, { attacksMade: 0, reaction: true });
                }
            },
            healed: ({ fight, owner, target }) => {
                const eid = eidolonOf(fight, owner);
                if (!eid || eid.dead || (target !== owner && target !== eid)) return;
                const other = target === owner ? eid : owner;
                other.hp = target.hp;
                if (other === owner && owner.hp > 0 && has(owner, "unconscious")) removeCondition(owner, "unconscious");
            },
            strike: ({ fight, owner, actor, target, degree }) => {
                const eid = eidolonOf(fight, owner);
                if (actor !== eid || degree !== 3 || !isUp(target)) return;
                // Hobbling Criticals (18th): Fortitude or clumsy/slowed — read as off-guard and slowed 1 for a round.
                if (cfg.feats.has("hobbling-criticals")) {
                    saveAction(fight, owner, { action: { id: "hobbling-criticals", kind: "save", dc: cfg.spellDC, save: "fortitude", feature: "hobbling-criticals", effects: { failure: [{ type: "condition", slug: "off-guard", duration: { turns: 1, phase: "start" } }], criticalFailure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 1, phase: "start" } }] } }, targets: [target] });
                }
                // Bloodletting Claws (4th): 1d6 persistent bleed on a critical hit with a slashing or piercing attack.
                if (cfg.feats.has("bloodletting-claws")) target.persistent.push({ formula: `1d6+${runes.potency(cfg.level)}`, type: "bleed", source: owner.id, feature: "bloodletting-claws" });
            },
            rest: ({ fight, owner }) => {
                const eid = eidolonOf(fight, owner) ?? fight.combatants.find((c) => c.spec.companionOf === owner.id);
                if (!eid || owner.dead) return;
                eid.hp = owner.hp;
                eid.temp = 0;
                if (owner.hp > 0) eid.dead = false;
                if (cfg.feats.has("link-focus")) owner.focus = owner.focusMax;
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Spells                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

/** The repertoire per tradition and rank (shared slots): the guides' damage and control picks. */
const REPERTOIRE = {
    arcane: { 1: ["thunderstrike"], 2: ["thunderstrike"], 3: ["fireball", "slow"], 4: ["fireball", "slow"], 5: ["howling-blizzard", "synesthesia"], 6: ["chain-lightning", "slow"], 7: ["chain-lightning"], 8: ["polar-ray"], 9: ["chain-lightning"] },
    primal: { 1: ["thunderstrike"], 2: ["thunderstrike"], 3: ["fireball"], 4: ["fireball"], 5: ["howling-blizzard"], 6: ["chain-lightning"], 7: ["chain-lightning"], 8: ["polar-ray"], 9: ["chain-lightning"] },
    divine: { 1: ["fear"], 2: ["fear"], 3: ["fear"], 4: ["divine-wrath"], 5: ["divine-wrath"], 6: ["divine-wrath"], 7: ["divine-wrath"], 8: ["divine-wrath"], 9: ["divine-wrath"] },
    occult: { 1: ["fear"], 2: ["fear"], 3: ["slow"], 4: ["slow"], 5: ["synesthesia"], 6: ["slow"], 7: ["synesthesia"], 8: ["synesthesia"], 9: ["synesthesia"] },
};
const CANTRIP = { arcane: "electric-arc", primal: "electric-arc", divine: "divine-lance", occult: "needle-darts" };

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export function featsOf(level, picks = {}, type = meta.defaultSubclass) {
    const out = new Set();
    for (const lvl of [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]) {
        if (lvl > level) continue;
        const pick = picks[lvl] ?? LINE[lvl];
        if (pick && pick !== "none" && (!NEEDS[pick] || NEEDS[pick](out, type))) out.add(pick);
    }
    // flexible-transmogrification.json (12th): one more evolution of 6th level or lower, chosen each day.
    if (out.has("flexible-transmogrification")) out.add(out.has("bloodletting-claws") ? "alacritous-action" : "bloodletting-claws");
    return out;
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = CLS } = {}) {
    const type = TYPES.includes(subclass) ? subclass : meta.defaultSubclass;
    const e = EIDOLONS[type];
    const feats = featsOf(level, picks, type);
    const c = chassisFor(CLS, {
        level, key: "cha", attributes: { cha: "key", con: "high", dex: "mid", wis: "low", str: "dump", int: "dump" },
        armor: { category: "unarmored", item: 0, dexCap: 99 }, weapon: { category: "simple" }, spellAttribute: "cha",
    });
    const dice = runes.strikingDice(level);
    const cfg = {
        level, type, feats, hp: c.hp, spellDC: c.spellDC, spellAttack: c.spellAttack,
        boost: Math.min(8, 2 * dice), levelDC: levelDC(level),
        tradSkill: skillModifier(attribute("low", level), level >= 7 ? 2 : 1, level),
        lifelink: 4 + 2 * Math.max(0, cantripRank(level) - 2),
        tradition: e.tradition, dice, potency: runes.potency(level), strength: boosted(4, level, 1), cantripRank: cantripRank(level),
    };
    cfg.arrival = arrival(cfg);
    cfg.fist = { ...weaponStrike(c, { id: "fist", die: "d4", type: "bludgeoning", traits: ["agile", "finesse", "unarmed"], attribute: "dex" }), feature: "tandem-strike" };
    const eidolon = eidolonSpec(level, type, cfg, seat);
    eidolonActions(cfg, eidolon, { c, line: REPERTOIRE[e.tradition], cantrips: [CANTRIP[e.tradition], "daze"] });
    const cr = cantripRank(level);
    const slots = waveSlots(level);
    const own = ownActions(KIT, cfg, { slots });
    const spellActs = [];
    for (const [r, n] of Object.entries(slots)) {
        for (const slug of REPERTOIRE[e.tradition][r] ?? []) if (n > 0) spellActs.push({ ...castSpell(slug, c, { rank: Number(r), slot: Number(r) }), own: true });
    }
    const cantrip = { ...castSpell(CANTRIP[e.tradition], c, { rank: cr }), own: true };
    const actions = [commandEidolon(), actTogether(1), actTogether(2), boostAction(cfg), manifestAction(cfg), cantrip, ...spellActs];
    for (const s of [cantrip, ...spellActs]) if (costOf(s) === 2) actions.push(actTogetherSpell(s));
    if (level >= 17 && type === "beast") actions.push(actTogether(2));
    actions.push(...own);
    // share-eidolon-magic.json (14th): the summoner casts the eidolon's innate spells, from the same day's uses.
    if (feats.has("share-eidolon-magic")) actions.push(...eidolon.actions.filter((a) => a.shared).map((a) => ({ ...a, own: true, feature: "share-eidolon-magic" })));
    if (feats.has("reinforce-eidolon")) actions.push(boostAction(cfg, { reinforce: true }));
    if (feats.has("extend-boost")) actions.push(boostAction(cfg, { extended: true }));
    let focus = 1;
    if (feats.has("lifelink-surge")) {
        focus += 1;
        actions.push({
            id: "lifelink-surge", kind: "custom", cost: 1, own: true, traits: ["focus", "healing", "manipulate", "summoner"], resource: { focus: 1 }, feature: "lifelink-surge",
            candidates: (fight, owner) => (owner.hp < owner.maxHp * 0.6 && stateOf(owner).lifelink === 0 ? [{ targets: [] }] : []),
            score: (fight, owner) => Math.min(owner.maxHp - owner.hp, 4 * cfg.lifelink) * 0.6,
            run: (fight, owner) => { stateOf(owner).lifelink = 4; },
        });
    }
    if (feats.has("eidolons-wrath")) {
        focus += 1;
        // spells/focus/summoner/eidolons-wrath.json: 5d6 (+2d6 a rank above 3rd), basic Reflex, cast by the eidolon — a 20-ft emanation from it.
        const wrath = { id: "eidolons-wrath", kind: "save", dc: c.spellDC, save: "reflex", basic: true, damage: `${5 + 2 * Math.max(0, cr - 3)}d6`, type: "spirit", area: { type: "emanation", size: 20 }, feature: "eidolons-wrath" };
        eidolon.actions.push({
            id: "eidolons-wrath", kind: "custom", cost: 2, traits: ["eidolon", "focus"], feature: "eidolons-wrath",
            candidates: (fight, eid) => { const o = fight.byId.get(eid.spec.companionOf); const t = areaTargets(fight, eid, wrath, null); return o && o.focus > 0 && t.length ? [{ targets: t }] : []; },
            score: (fight, eid, cand) => scoreOf(fight, eid, { action: wrath, targets: cand.targets }),
            run: (fight, eid, choice) => { fight.byId.get(eid.spec.companionOf).focus -= 1; saveAction(fight, eid, { action: wrath, targets: choice.targets.filter(isUp) }); },
        });
    }
    if (feats.has("magical-onslaught")) {
        // Magical Onslaught (10th): the eidolon Strikes, then the summoner's damage cantrip at the same creature, off-guard to it on a hit.
        actions.push({
            id: "magical-onslaught", kind: "custom", cost: 2, own: false, traits: ["summoner", "tandem"], feature: "magical-onslaught",
            candidates: (fight, owner) => { const eid = eidolonOf(fight, owner); return eid && isUp(eid) ? foesOf(fight, eid).filter((f) => withinReach(eid, f, eid.spec.actions[0].reach) && distance(owner, f) <= (cantrip.range ?? 30)).map((f) => ({ targets: [f] })) : []; },
            score: (fight, owner, cand, state) => { const eid = eidolonOf(fight, owner); return scoreOf(fight, eid, { action: eid.spec.actions[0], targets: cand.targets }, { ...state, attacksMade: owner.attacksMade }) + scoreOf(fight, owner, { action: cantrip, targets: cand.targets }, state) * 1.1; },
            run: (fight, owner, choice) => {
                const eid = eidolonOf(fight, owner);
                const t = choice.targets[0];
                eid.attacksMade = owner.attacksMade;
                const r = strike(fight, eid, { action: eid.spec.actions[0], targets: [t] });
                owner.attacksMade = eid.attacksMade;
                if (!isUp(t)) return;
                if (r && r.degree >= 2) addCondition(t, { slug: "off-guard", source: owner.id, expiry: { of: owner.id, phase: "end", turns: 1 }, feature: "magical-onslaught" });
                owner.actionsLeft += costOf(cantrip);
                execute(fight, owner, { action: cantrip, targets: [t] });
            },
        });
    }
    if (feats.has("eidolons-trample")) {
        const sec = eidolon.actions[1];
        eidolon.actions.push({ id: "eidolons-trample", kind: "save", cost: 3, dc: c.spellDC, save: "reflex", basic: true, damage: sec.damage, type: "bludgeoning", area: { type: "line", size: 2 * eidolon.speed }, traits: ["eidolon"], feature: "eidolons-trample" });
    }
    if (feats.has("defend-summoner")) {
        eidolon.actions.push({ id: "defend-summoner", kind: "custom", cost: 1, traits: ["eidolon"], feature: "defend-summoner", candidates: (fight, eid) => { const o = fight.byId.get(eid.spec.companionOf); return o && distance(o, eid) <= 5 && !o.effects.some((x) => x.slug === "defend-summoner") ? [{ targets: [o] }] : []; }, score: (fight, eid) => 0.3 * threatPerAction(fight, eid), run: (fight, eid, ch) => addEffect(ch.targets[0], { slug: "defend-summoner", modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }], expiry: { of: ch.targets[0].id, phase: "start", turns: 1 } }, eid.id) });
    }
    if (feats.has("eidolons-retort")) eidolon.reactions = ["reactive-strike"];
    if (feats.has("spell-repelling-form")) eidolon.standing = [{ slug: "spell-repelling-form", modifiers: [{ domains: ["saving-throw"], value: 1, type: "status" }] }];
    // Twin Eidolon (20th): the summoner, transformed, Strikes as its eidolon does.
    if (feats.has("twin-eidolon")) actions.push(...eidolon.actions.filter((a) => a.kind === "strike").map((a) => ({ ...a, id: `twin-${a.id}`, own: true })));
    const saveAdjustments = {};
    if (level >= 11) saveAdjustments.fortitude = { success: "to-critical-success" };
    if (level >= 15) saveAdjustments.will = { success: "to-critical-success" };
    return {
        id: seat, name: "Summoner", side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, tradition: e.tradition, spellDC: c.spellDC, classDC: c.classDC,
        attributes: c.attr, saveAdjustments,
        resources: { slots, focus: Math.min(3, focus) },
        actions,
        companions: [eidolon],
        plugins: [summonerPlugin(cfg), ...extrasPlugin(KIT, cfg)],
        policy: casterPolicy(),
        coverage: coverageOf(meta, [...classFeatureSlugs(CLS, level), FEATURE[type], ...feats]),
        notes: { eidolon: type, tradition: e.tradition, feats: [...feats], slots, eidolonAc: eidolon.ac, eidolonAttack: eidolon.actions[0].attack },
    };
}
