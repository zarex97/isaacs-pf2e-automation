/**
 * Exemplar (War of Immortals): a martial with a divine spark it moves between three ikons — a weapon, a body and a
 * worn one — each with an immanence (while the spark dwells there) and a transcendence (an action that spends the
 * spark, flinging it into another ikon). pf2e gives the class no single subclass; the **weapon ikon** is the Subclass
 * here (the nine of `class-features/*` tagged `exemplar-weapon-ikon`), the body ikon and the worn ikon are Slots `-1`
 * and `0` (chosen before the 1st-level feat), and the root, dominion and sovereignty epithets are Slots `3`, `7`, `15`.
 *
 * Every number is read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) or the Paizo snapshot:
 *
 * - **Chassis** (`classes/exemplar.json`): 10 Hit Points, Strength or Dexterity key; light and medium armor trained →
 *   expert 13 → master 19; weapons trained → expert 5 → master 13; Fortitude and Will expert, Will master 7 with
 *   Unassailable Soul's step and legendary 13, Fortitude master 15 with Mortality Reforged's, Reflex expert 9; class DC
 *   expert 9, master 17. No weapon specialization: **Spirit Striking** (7th, `spirit-striking.json`) adds 2 spirit
 *   damage (3 at master), doubled by Greater Spirit Striking (15th).
 * - **Humble Strikes** (`humble-strikes.json`): a simple weapon's damage die one step larger.
 * - **Divine Spark and Ikons** (`divine-spark-and-ikons.json`, `actions/class/commander/shift-immanence.json`): Shift
 *   Immanence, 1 action once a round, free as initiative is rolled (the spark starts in the weapon ikon). Spark
 *   Transcendence (the transcendence trait in `static/lang/en.json`): once a round, the spark must be in the ikon, and
 *   it is then flung into another ikon — the one worth most to the rest of the turn here.
 * - **Weapon ikons** (immanence `FlatModifier`s, transcendence `actions/class/exemplar/*.json`):
 *     gleaming-blade    greatsword (d12)       +2 spirit per die     Flowing Spirit Strike: two Strikes, the second −2
 *     noble-branch      longspear (d8→d10)     +2 per die            Strike, Breathe, Rend: the weapon's dice again
 *     barrows-edge      greatsword             +1 per die (+3 below half)  Drink of my Foes: heal half the last blow
 *     titans-breaker    maul (d12)             +2 per die            Fracture Mountains: 4/6/8 and 1/2/3 more dice
 *     mortal-harvest    greataxe (d12)         1 persistent per die  Reap the Field: Stride half, Strike another
 *     hands-of-the-wildling  spiked gauntlet (d4→d6, agile)  1 splash per die  Feral Swing: 15-foot cone of Strike damage
 *     starshot          longbow (d8)           1 splash per die      Giant-Felling Comet: 5-foot burst of Strike damage
 *     unfailing-bow     longbow                +1 per die            Arrow Splits Arrow: the same d20 again
 *     shadow-sheath     javelin (d6→d8)        +2 per die (3 off-guard)  Liar's Hidden Blade: a miss struck again, off-guard
 * - **Body ikons**: Scar of the Survivor (+1 status Fortitude; No Scar but This, ceil(level/2)d8 healing), Skin Hard as
 *   Horn (slashing resistance half the level, not against critical hits; Crash Against Me, resistance equal to the level
 *   and the missing attacker off-guard with −2), Gaze Sharp as Steel (+2 status AC against ranged attacks; A Moment
 *   Unending, 1d6/2d6/3d6 precision on the next hit), Eye-Catching Spot (−1 circumstance to melee attacks against the
 *   exemplar; its Captivating Charm's fascinated has no seat).
 * - **Worn ikons**: Victor's Wreath (+1 status to attack rolls for the exemplar and allies within 15 feet), Mirrored
 *   Aegis (+1 status AC within 15 feet), Bands of Imprisonment (+1 status Will), Thousand-League Sandals (Speed is not
 *   changed mid-fight here; nothing). Their transcendences are not offered (re-saves, a Stride for allies).
 * - **Epithets** (`the-*.json`, the dominion and sovereignty features): after a transcendence, one epithet ability —
 *   the highest the Build has that applies. Root: the Mournful (an enemy within 30 feet dazzled until the exemplar's
 *   next turn, once a fight), the Proud (−1 to its attacks and damage against others, +1 against the exemplar), the
 *   Radiant (an ally healed 2 + 2 × level, once a fight), the Brave (a half-Speed Stride toward an enemy), the Cunning (a
 *   free Feint). Dominion: Peerless Under Heaven (critical specialization; frightened 1 on a failed Will), Whose Cry
 *   Is Thunder (a crit's Fortitude or prone; 1d6 electricity to melee attackers until the next turn), Dancer in the
 *   Seasons (temporary Hit Points of half the level), Trespasser in Death's Realm (a crit's Will or enfeebled 1; 1d6
 *   void to enemies starting their turn adjacent), Restless as the Tide (a crit's bludgeoning splash), Born of the
 *   Bones of the Earth (a crit immobilizes), Plunderer of the Hive's Riches (a crit's temporary Hit Points; concealed
 *   until the next turn). Sovereignty: Healer of the World (10 temporary Hit Points to allies within 30 feet, the
 *   dying stabilized), the Last Ruler (a free Demoralize at an enemy that misses the exemplar).
 *
 * Class feats played: `FEATS` below; the Catalogue's marks say why the rest are not.
 *
 * The Default line (summarised, never quoted; majority, dissent noted). The forums treat a weapon ikon as the damage
 * source and Gleaming Blade as the most discussed of them [PZ-I][BOLS]; Paizo's melee sample, Sky King Eternal
 * [AoN-S], takes Victor's Wreath, the Mournful, Peerless Under Heaven and the Last Ruler with Battle Hymn to the Lost,
 * and the forum build in [PZ-B] repeats Wreath, Mournful, Peerless and Battle Hymn; its body ikon is Creation's
 * Beast's Scar of the Survivor. Feats: 1 Energized Spark and 2 Lightning Swap (Sky King; inert here), 4 Through the
 * Needle's Eye (Celestial Archer), 6 Reactive Strike (Creation's Beast; Sky King takes Motionless Cutter), 8 Battle Hymn
 * to the Lost (Sky King), 10 Breath of Vital Ash (Creation's Beast; Sky King's Fish from the Falls' Edge is a
 * once-a-day save), 12 Compliant Gold (Rapid Spark for the ranged ikons), 14 Flow of War, 16 Crown of Rule, 18
 * Eternity-Incinerating Blaze, 20 Exult in Violence — from 12th the samples stop and the line takes the playable feat
 * the forum threads rate. Dissent: a forum poster argues Victor's Wreath's immanence is strong but toggles too often
 * to rely on [PZ-W]; the Swaps measure it against the other worn ikons.
 *
 * Approximations: the spark's moves are chosen by a heuristic worth (immanence over the rest of the turn and the
 * next); an aura ikon reaches allies within 15 feet on the one line; splash reaches foes within 5 feet of the target;
 * Mortal Harvest's persistent damage is fixed rather than rerolled; Flowing Spirit Strike's two blows are not combined
 * for resistances (the benchmark has none); the ranged ikons stand 35 feet back so volley never applies.
 *
 * Sources:
 *   [AoN-S] Paizo's sample exemplars (Celestial Archer, Creation's Beast, Sky King Eternal), https://2e.aonprd.com/ClassSamples.aspx?Class=65
 *   [PZ-I]  Paizo forums, "Exemplar Ikons", https://paizo.com/threads/rzs5tlqg, and "Finding the Exemplar", https://paizo.com/threads/rzs79uwq
 *   [PZ-B]  Paizo forums, "Advice for feeling a better Exemplar", https://paizo.com/threads/rzs7pjqe (Wreath, Mournful, Peerless, Battle Hymn)
 *   [PZ-W]  Paizo forums, "Initial impressions of ikons and epithets", https://paizo.com/threads/rzs43vhj
 *   [BOLS]  Bell of Lost Souls, "How to play an Exemplar" (Aug 2025), https://www.belloflostsouls.net/2025/08/pathfinder-guide-how-to-play-an-exemplar.html
 */
import { runes, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, has, removeCondition } from "../rules/conditions.mjs";
import { averageOf, parseFormula, rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../rules/degree.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { addDice } from "../extract.mjs";
import { areaTargets, dealDamage, heal, saveAction, strike } from "../engine/actions.mjs";
import { saveEV, strikeEV } from "../engine/ev.mjs";
import { moveToward } from "../engine/grid.mjs";
import { alliesOf, distance, foesOf, hasTrait, isRanged, isUp, withinReach } from "../engine/state.mjs";
import { effectValue, pressureOn, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import {
    PERCEPTION_DC, shieldHardness, bestArmor, catalogueMarks, chassisFor, classFeatureSlugs, coverageOf, primarySkill, rollCheck, saveAdjustmentsAt, skillModifier,
} from "./paizo.mjs";

import { extraActions, extraPlugin } from "./exemplar/extras.mjs";

const CLS = "exemplar";

/* ------------------------------------------------------------------------------------------------ */
/*  Ikons                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

const UP = { d4: "d6", d6: "d8", d8: "d10", d10: "d12", d12: "d12" };

/** The weapon ikons: weapon (equipment/*.json), immanence per weapon die, its kind, and its transcendence. */
const WEAPON_IKONS = {
    "gleaming-blade": { name: "Gleaming Blade", weapon: { id: "greatsword", die: "d12", type: "slashing", traits: ["versatile-p"], group: "sword" }, perDie: 2, transcend: "flowing-spirit-strike" },
    "noble-branch": { name: "Noble Branch", weapon: { id: "longspear", die: "d8", type: "piercing", traits: ["reach"], reach: 10, group: "spear", simple: true }, perDie: 2, transcend: "strike-breathe-rend" },
    "barrows-edge": { name: "Barrow's Edge", weapon: { id: "greatsword", die: "d12", type: "slashing", traits: ["versatile-p"], group: "sword" }, perDie: 1, belowHalf: 3, transcend: "drink-of-my-foes" },
    "titans-breaker": { name: "Titan's Breaker", weapon: { id: "maul", die: "d12", type: "bludgeoning", traits: ["shove"], group: "hammer" }, perDie: 2, transcend: "fracture-mountains" },
    "mortal-harvest": { name: "Mortal Harvest", weapon: { id: "greataxe", die: "d12", type: "slashing", traits: ["sweep"], group: "axe" }, persistentPerDie: 1, transcend: "reap-the-field" },
    "hands-of-the-wildling": { name: "Hands of the Wildling", weapon: { id: "spiked-gauntlet", die: "d4", type: "piercing", traits: ["agile", "free-hand"], group: "brawling", simple: true }, splashPerDie: 1, transcend: "feral-swing" },
    "starshot": { name: "Starshot", ranged: true, weapon: { id: "longbow", die: "d8", type: "piercing", traits: ["deadly-d10"], range: 100, group: "bow" }, splashPerDie: 1, transcend: "giant-felling-comet" },
    "unfailing-bow": { name: "Unfailing Bow", ranged: true, weapon: { id: "longbow", die: "d8", type: "piercing", traits: ["deadly-d10"], range: 100, group: "bow" }, perDie: 1, transcend: "arrow-splits-arrow" },
    "shadow-sheath": { name: "Shadow Sheath", ranged: true, thrown: true, weapon: { id: "javelin", die: "d6", type: "piercing", traits: ["thrown"], range: 30, group: "dart", simple: true }, perDie: 2, offGuard: 3, transcend: "liars-hidden-blade" },
};
const SUBCLASSES = Object.keys(WEAPON_IKONS);
/** The weapon ikons held in one hand: a shield, or the weapon's other half, fits the second. */
const ONE_HANDED = new Set(["hands-of-the-wildling", "shadow-sheath"]);

const BODY_IKONS = ["scar-of-the-survivor", "skin-hard-as-horn", "gaze-sharp-as-steel", "eye-catching-spot"];
const WORN_IKONS = ["victors-wreath", "mirrored-aegis", "bands-of-imprisonment", "thousand-league-sandals"];
const ROOT = ["the-mournful", "the-proud", "the-radiant", "the-brave", "the-cunning", "the-deft"];
const DOMINION = ["peerless-under-heaven", "whose-cry-is-thunder", "dancer-in-the-seasons", "trespasser-in-deaths-realm", "restless-as-the-tide", "born-of-the-bones-of-the-earth", "plunderer-of-the-hives-riches", "of-verse-unbroken"];
const SOVEREIGNTY = ["the-last-ruler", "healer-of-the-world", "teacher-of-heroes", "thief-of-moonlight"];

const NAMES = {
    "scar-of-the-survivor": "Scar of the Survivor", "skin-hard-as-horn": "Skin Hard as Horn", "gaze-sharp-as-steel": "Gaze Sharp as Steel", "eye-catching-spot": "Eye-Catching Spot",
    "victors-wreath": "Victor's Wreath", "mirrored-aegis": "Mirrored Aegis", "bands-of-imprisonment": "Bands of Imprisonment", "thousand-league-sandals": "Thousand-League Sandals",
};

/* ------------------------------------------------------------------------------------------------ */
/*  Slots and the Default line                                                                       */
/* ------------------------------------------------------------------------------------------------ */

// Re-picked from the Swaps for Band v4 (#207): 15 the Healer of the World, over the Last Ruler.
const DEFAULT = {
    [-1]: "scar-of-the-survivor", 0: "victors-wreath", 3: "the-mournful", 7: "peerless-under-heaven", 15: "healer-of-the-world",
    1: "energized-spark", 2: "lightning-swap", 4: "through-the-needles-eye", 6: "reactive-strike", 8: "battle-hymn-to-the-lost",
    10: "breath-of-vital-ash", 12: "compliant-gold", 14: "flow-of-war", 16: "crown-of-rule", 18: "eternity-incinerating-blaze", 20: "exult-in-violence",
};
/** The ranged ikons cannot take Compliant Gold (a melee weapon ikon's). */
const RANGED_LINE = { 12: "rapid-spark" };

/** Every class feat the code plays (or marks Inert and still lets a Build take), by the level it can first be taken. */
const FEATS = {
    1: ["energized-spark", "sanctified-soul", "vow-of-mortal-defiance", "twin-stars"],
    2: ["lightning-swap", "red-gold-mortality", "hurl-at-the-horizon", "leap-the-falls"],
    4: ["through-the-needles-eye", "steel-on-steel", "follow-the-threads-of-fate"],
    6: ["reactive-strike", "flow-of-war", "motionless-cutter", "binding-serpents-celestial-arrow", "riddle-the-sphinx", "shield-of-stone"],
    8: ["battle-hymn-to-the-lost", "rejoice-in-solstice-storm", "forward-gaze-into-life", "additional-ikon", "as-a-thousand-soldiers", "raise-island"],
    10: ["breath-of-vital-ash", "exult-in-violence", "mated-birds-in-paired-flight"],
    12: ["compliant-gold", "rapid-spark", "warped-by-rage"],
    14: ["complete-the-heros-journey", "destined-victory", "infinite-blades-celestial-arrow"],
    16: ["crown-of-rule", "gift-of-the-immortal-herb", "mark-of-the-sage", "shroud-of-ghosts"],
    18: ["eternity-incinerating-blaze", "seven-colored-cosmic-bridge", "branched-tree-of-pain"],
    20: ["cutting-without-blade"],
};
const FEAT_LEVELS = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
const PLAYED = Object.values(FEATS).flat();

/** A feat's requirement on the Build (a dominion epithet, a kind of weapon ikon). */
const NEEDS = {
    "battle-hymn-to-the-lost": (b) => ["peerless-under-heaven", "of-verse-unbroken"].includes(b.dominion),
    "rejoice-in-solstice-storm": (b) => ["whose-cry-is-thunder", "dancer-in-the-seasons"].includes(b.dominion),
    "forward-gaze-into-life": (b) => b.dominion === "trespasser-in-deaths-realm",
    "motionless-cutter": (b) => !b.ikon.ranged && b.ikon.weapon.type === "slashing",
    "compliant-gold": (b) => !b.ikon.ranged,
    "twin-stars": (b) => ONE_HANDED.has(b.weapon),
    "binding-serpents-celestial-arrow": (b) => !!b.ikon.ranged,
    "infinite-blades-celestial-arrow": (b) => !!b.ikon.ranged,
    "mated-birds-in-paired-flight": (b) => !!b.ikon.thrown,
    "shield-of-stone": (b) => b.worn === "mirrored-aegis" && ONE_HANDED.has(b.weapon),
    "as-a-thousand-soldiers": (b) => b.dominion === "plunderer-of-the-hives-riches",
    "raise-island": (b) => ["restless-as-the-tide", "born-of-the-bones-of-the-earth"].includes(b.dominion),
    "branched-tree-of-pain": (b) => ["piercing", "slashing"].includes(b.ikon.weapon.type),
};

function slotTable() {
    const slots = {
        [-1]: BODY_IKONS, 0: WORN_IKONS, 3: ROOT, 7: DOMINION, 15: SOVEREIGNTY,
    };
    for (const l of FEAT_LEVELS) {
        const played = Object.entries(FEATS).filter(([x]) => Number(x) <= l).flatMap(([, s]) => s);
        slots[l] = [...new Set([DEFAULT[l], ...played])];
    }
    return slots;
}

const CHASSIS = "a proficiency or save step, from the snapshot's chassis";
const MARKS = catalogueMarks({
    modelled: {
        [CHASSIS]: ["weapon-expertise", "unassailable-soul", "perception-expertise", "divine-premonition", "godly-expertise", "greater-unassailable-soul",
            "divine-weapon-mastery", "burnished-armor-expertise", "mortality-reforged", "deific-mastery", "perception-mastery", "burnished-armor-mastery"],
    },
    inert: {
        "drawing and stowing weapons, leaping and thrown range have nothing to change in the benchmark's fights": ["lightning-swap", "leap-the-falls", "journey-of-the-sky-chariot"],
        "a skill check on another creature's weapon, or the theft and lore epithets, change nothing in a fight here": ["extract-vow-of-nonviolence", "teacher-of-heroes", "thief-of-moonlight", "the-deft"],
        "spell effects for exploration and downtime": ["strike-rivers-seize-winds", "remake-the-world"],
    },
    unmodelled: {
        "the Builds here do not Trip": ["topple-the-titans"],
        "the ikon let go of to pin a prone foe is the Build's only weapon": ["only-the-worthy"],
        "darkness has no seat in the engine": ["sunwrecker"],
    },
});

export const meta = {
    id: CLS,
    name: "Exemplar",
    catalogue: { class: CLS },
    subclasses: SUBCLASSES,
    defaultSubclass: "barrows-edge",
    slots: slotTable(),
    handles: [
        ...PLAYED, ...ROOT, ...DOMINION, ...SOVEREIGNTY,
        "of-verse-unbroken", "fish-from-the-falls-edge", "reach-for-immortality", "humble-strikes", "divine-spark-and-ikons", "root-epithet", "dominion-epithet", "sovereignty-epithet", "spirit-striking", "greater-spirit-striking", "shield-block",
    ],
    partial: {
        "divine-spark-and-ikons": "One Moment till Glory's new save is read as Will; Captivating Charm is used on casters, whose spells at others it stops",
        "red-gold-mortality": "on healing by spells and abilities; the Roster's regeneration and fast healing are not played",
        "hurl-at-the-horizon": "the Shadow Sheath's 10 feet more; a melee ikon is never thrown",
        "additional-ikon": "a Mirrored Aegis, or a Victor's Wreath when the aegis is worn already",
        "warped-by-rage": "Enlarge's damage and clumsiness, not its reach; Moon Frenzy's temporary Hit Points, not its fangs",
        "gift-of-the-immortal-herb": "the ally who plucks the herb spends its reaction in place of an action",
        "shroud-of-ghosts": "the enemies passed are up to three within half the Speed",
        "only-you-and-i": "-",
        "destined-victory": "the enemy saves to act on others, not to move away",
        "raise-island": "the pillar is not played; those swept are brought beside the exemplar",
        "as-a-thousand-soldiers": "the flight is read as a 50-foot line",
        "cutting-without-blade": "one more ikon feat: Shroud of Ghosts, or Crown of Rule when it is held already",
        "binding-serpents-celestial-arrow": "the immobilization lasts two of the target's turns, or until it Escapes",
        "shield-block": "with the Mirrored Aegis and a one-handed weapon ikon",
        "dancer-in-the-seasons": "the critical hit's Step has nothing to gain on the one line",
        "restless-as-the-tide": "the transcendence's Step or push is not played",
        "born-of-the-bones-of-the-earth": "the difficult terrain is not played; the immobilization lasts a round, or until it Escapes",
        "plunderer-of-the-hives-riches": "-",
        "healer-of-the-world": "the temporary Hit Points last until spent",
        "the-cunning": "Create a Diversion is not played; a successful Feint leaves the target off-guard to the exemplar's melee Strikes",
        "the-brave": "-",
        "rejoice-in-solstice-storm": "the seasons' critical-failure riders are not played",
        "forward-gaze-into-life": "only the cone ahead (void, the one living creatures take) is played",
        "compliant-gold": "-",
        "flow-of-war": "the extra action is not limited to Strike and Stride",
    },
    marks: MARKS,
};
for (const [k, v] of Object.entries(meta.partial)) if (v === "-") delete meta.partial[k];

/** A Build's choices: its ikons and epithets, and its class feats (Default line or picks), filtered by need. */
export function buildOf(level, subclass, picks = {}) {
    const ikon = WEAPON_IKONS[subclass] ? subclass : meta.defaultSubclass;
    const pick = (slot, list) => (list.includes(picks[slot]) ? picks[slot] : DEFAULT[slot]);
    const b = {
        weapon: ikon, ikon: WEAPON_IKONS[ikon],
        body: pick(-1, BODY_IKONS), worn: pick(0, WORN_IKONS),
        root: level >= 3 ? pick(3, ROOT) : null,
        dominion: level >= 7 ? pick(7, DOMINION) : null,
        sovereignty: level >= 15 ? pick(15, SOVEREIGNTY) : null,
    };
    const line = { ...DEFAULT, ...(b.ikon.ranged ? RANGED_LINE : {}) };
    b.feats = new Set();
    for (const l of FEAT_LEVELS) {
        if (l > level) continue;
        const f = picks[l] ?? line[l];
        if (f && f !== "none" && (!NEEDS[f] || NEEDS[f](b))) b.feats.add(f);
    }
    // cutting-without-blade.json (20th): an ikon feat of 16th level or lower chosen each day.
    if (b.feats.has("cutting-without-blade")) b.feats.add(b.feats.has("shroud-of-ghosts") ? "crown-of-rule" : "shroud-of-ghosts");
    // additional-ikon.json (8th): a fourth.
    b.extra = b.feats.has("additional-ikon") ? (b.worn === "mirrored-aegis" ? "victors-wreath" : "mirrored-aegis") : null;
    return b;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The spark                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

function ex(actor) {
    return (actor.memory.exemplar ??= { spark: null, transRound: -1, shiftRound: -1, last: null, onceFoes: new Set(), onceAllies: new Set(), done: new Set(), gold: new Set(), proud: null, crash: false, charged: false, aura: false, critRound: -1, marked: new Set(), forceDie: null, flowUsed: false, rapidUsed: false });
}

/** Put the spark in `ikon`: the immanence effects on the exemplar and its auras. */
function setSpark(fight, owner, cfg, ikon) {
    const s = ex(owner);
    s.spark = ikon;
    owner.effects = owner.effects.filter((e) => !e.slug?.startsWith("immanence:"));
    const mods = [];
    if (ikon === cfg.b.weapon) {
        if (cfg.immanence) mods.push({ domains: ["strike-damage"], value: cfg.immanence, type: "untyped" });
        if (cfg.compliantGold) owner.memory.reachOn = true;
    } else owner.memory.reachOn = false;
    if (ikon === "scar-of-the-survivor") mods.push({ domains: ["fortitude"], value: 1, type: "status" });
    if (ikon === "bands-of-imprisonment") mods.push({ domains: ["will"], value: 1, type: "status" });
    // Thousand-League Sandals: +10 feet status to Speed.
    owner.spec.speed = ikon === "thousand-league-sandals" ? 35 : 25;
    if (mods.length) addEffect(owner, { slug: `immanence:${ikon}`, feature: NAMES[ikon] ?? cfg.b.ikon.name, modifiers: mods }, owner.id);
    refreshAura(fight, owner, cfg);
}

/** Victor's Wreath and Mirrored Aegis: +1 status within 15 feet while the spark dwells there. */
function refreshAura(fight, owner, cfg) {
    const spark = ex(owner).spark;
    const aura = spark === "victors-wreath" ? { slug: "victors-wreath", mods: [{ domains: ["attack"], value: 1, type: "status" }] }
        : spark === "mirrored-aegis" ? { slug: "mirrored-aegis", mods: [{ domains: ["ac"], value: 1, type: "status" }] } : null;
    for (const c of fight.combatants) {
        c.effects = c.effects.filter((e) => !(e.source === owner.id && (e.slug === "aura:victors-wreath" || e.slug === "aura:mirrored-aegis")));
        if (!aura || c.side !== owner.side || !isUp(c) || !isUp(owner) || distance(c, owner) > 15) continue;
        addEffect(c, { slug: `aura:${aura.slug}`, feature: NAMES[aura.slug], modifiers: aura.mods }, owner.id);
    }
}

/** The best of an ikon's own transcendences, were the spark in it now. */
function bestTranscendence(fight, owner, cfg, ikon, actionsLeft) {
    const s = ex(owner);
    const was = { spark: s.spark, trans: s.transRound };
    const left = was.trans === fight.round ? 3 : actionsLeft;
    s.spark = ikon;
    s.transRound = -1;
    let best = 0;
    for (const a of cfg.transcendences) {
        if (a.ikon !== ikon || a.cost > left) continue;
        for (const cand of a.candidates(fight, owner, { actionsLeft: left })) best = Math.max(best, a.score(fight, owner, cand, { actionsLeft: left }));
    }
    s.spark = was.spark;
    s.transRound = was.trans;
    return best;
}

/** What going there to transcend is worth: one transcendence a round, so it is over the weapon ikon's own, given up for it. */
function transcendenceWorth(fight, owner, cfg, ikon, actionsLeft) {
    const best = bestTranscendence(fight, owner, cfg, ikon, actionsLeft);
    return best > 0 ? 0.5 * Math.max(0, best - 0.6 * bestTranscendence(fight, owner, cfg, cfg.b.weapon, 3)) : 0;
}

/** What having the spark in `ikon` is worth for the rest of this turn and the next (a steer, not credit). */
function sparkWorth(fight, owner, cfg, ikon, actionsLeft) {
    const foes = foesOf(fight, owner);
    if (!foes.length) return 0;
    if (ikon === cfg.b.weapon) {
        const strikes = Math.max(0, actionsLeft - 1) + 2;
        const bonus = (cfg.immanence || cfg.immanenceAlt) * 0.6 * strikes;
        const trans = ex(owner).transRound !== fight.round && actionsLeft >= 2 ? 0.5 * Math.max(1, threatPerAction(fight, owner)) : 0;
        return bonus + trans;
    }
    const rage = cfg.b.feats.has("warped-by-rage") && ikon === cfg.b.body ? 4 * 0.6 * 2 : 0;
    return rage + immanenceWorth(fight, owner, cfg, ikon, foes) + transcendenceWorth(fight, owner, cfg, ikon, actionsLeft);
}

/** What a body or a worn ikon's immanence is worth while the spark dwells there. */
function immanenceWorth(fight, owner, cfg, ikon, foes) {
    const allies = alliesOf(fight, owner).filter((a) => isUp(a) && distance(a, owner) <= 15);
    switch (ikon) {
        case "victors-wreath": return allies.reduce((s, a) => s + 0.1 * threatPerAction(fight, a), 0) * 2;
        case "mirrored-aegis": return allies.reduce((s, a) => s + 0.05 * pressureOn(fight, a), 0) * 2;
        case "skin-hard-as-horn": return Math.floor(cfg.level / 2) * Math.min(2, foes.filter((f) => distance(f, owner) <= 10).length) * 1.2;
        case "gaze-sharp-as-steel": return 0.1 * foes.filter((f) => f.spec.actions.some(isRanged)).reduce((s, f) => s + threatPerAction(fight, f), 0);
        case "eye-catching-spot": return 0.05 * pressureOn(fight, owner);
        case "thousand-league-sandals": return foes.every((f) => distance(f, owner) > 30) ? 0.4 * threatPerAction(fight, owner) : 0.2;
        case "scar-of-the-survivor": return owner.hp < owner.maxHp * 0.6 ? 0.5 * cfg.level : 0.3;
        default: return 0.2;
    }
}

/** Where a transcendence flings the spark: the other ikon worth most now. */
function bestOther(fight, owner, cfg, from) {
    const ikons = cfg.ikons.filter((i) => i !== from);
    return ikons.reduce((best, i) => (sparkWorth(fight, owner, cfg, i, owner.actionsLeft) > sparkWorth(fight, owner, cfg, best, owner.actionsLeft) ? i : best));
}

function shiftImmanence(cfg) {
    return {
        id: "shift-immanence", name: "Shift Immanence", feature: "Divine Spark", kind: "custom", cost: 1, traits: ["divine", "exemplar"],
        candidates: (fight, owner) => {
            const s = ex(owner);
            if (s.shiftRound === fight.round) return [];
            return cfg.ikons.filter((i) => i !== s.spark).map((i) => ({ targets: [], ikon: i }));
        },
        score: (fight, owner, cand, state) => sparkWorth(fight, owner, cfg, cand.ikon, state.actionsLeft) - sparkWorth(fight, owner, cfg, ex(owner).spark, state.actionsLeft),
        run: (fight, owner, choice) => {
            ex(owner).shiftRound = fight.round;
            setSpark(fight, owner, cfg, choice.ikon);
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Epithets: one ability after each transcendence                                                   */
/* ------------------------------------------------------------------------------------------------ */

function afterTranscend(fight, owner, cfg, affected = []) {
    const s = ex(owner);
    const foes = foesOf(fight, owner).filter((f) => distance(f, owner) <= 30);
    const fresh = foes.filter((f) => !s.onceFoes.has(`${f.id}`));
    const b = cfg.b;
    // Sovereignty first, then dominion, then root: the first that applies.
    const tries = [];
    if (b.sovereignty === "healer-of-the-world") tries.push(() => {
        const allies = alliesOf(fight, owner).filter((a) => !a.dead && distance(a, owner) <= 30);
        if (!allies.length) return false;
        for (const a of allies) {
            if (a.hp <= 0 && a.conditions.has("dying")) {
                a.conditions.delete("dying");
                addCondition(a, { slug: "wounded", value: (a.conditions.get("wounded")?.value ?? 0) + 1 });
            } else if (a.hp > 0) a.temp = Math.max(a.temp, 10);
        }
        return true;
    });
    if (b.sovereignty === "the-last-ruler") tries.push(() => {
        addEffect(owner, { slug: "the-last-ruler", modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
        return foes.some((f) => distance(f, owner) <= 10);
    });
    if (b.dominion === "peerless-under-heaven") tries.push(() => {
        const t = fresh.filter((f) => !has(f, "frightened"))[0];
        if (!t) return false;
        s.onceFoes.add(`${t.id}`);
        saveAction(fight, owner, { action: { id: "peerless-under-heaven", feature: "Peerless Under Heaven", kind: "save", dc: "class", save: "will", effects: { failure: [{ type: "condition", slug: "frightened", value: 1 }], criticalFailure: [{ type: "condition", slug: "frightened", value: 1 }] } }, targets: [t] });
        return true;
    });
    if (b.dominion === "whose-cry-is-thunder") tries.push(() => {
        addEffect(owner, { slug: "thunder-charged", modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
        return true;
    });
    if (b.dominion === "dancer-in-the-seasons") tries.push(() => {
        owner.temp = Math.max(owner.temp, Math.floor(cfg.level / 2));
        return true;
    });
    if (b.dominion === "trespasser-in-deaths-realm") tries.push(() => {
        addEffect(owner, { slug: "trespasser-aura", modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
        return true;
    });
    if (b.dominion === "plunderer-of-the-hives-riches") tries.push(() => {
        addEffect(owner, { slug: "plunderer-swarm", feature: "Plunderer of the Hive's Riches", concealed: true, modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
        return true;
    });
    if (b.root === "the-mournful") tries.push(() => {
        const t = fresh.filter((f) => !has(f, "dazzled")).sort((x, y) => threatPerAction(fight, y) - threatPerAction(fight, x))[0];
        if (!t) return false;
        s.onceFoes.add(`${t.id}`);
        addCondition(t, { slug: "dazzled", source: owner.id, feature: "The Mournful", expiry: { of: owner.id, phase: "start", turns: 1 } });
        return true;
    });
    if (b.root === "the-proud") tries.push(() => {
        const t = foes.sort((x, y) => threatPerAction(fight, y) - threatPerAction(fight, x))[0];
        if (!t) return false;
        s.proud = { target: t.id, round: fight.round };
        return true;
    });
    if (b.root === "the-radiant") tries.push(() => {
        const a = alliesOf(fight, owner).filter((x) => !x.dead && distance(x, owner) <= 30 && !s.onceAllies.has(x.id) && x.maxHp - x.hp >= 2 * (1 + cfg.level))
            .sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
        if (!a) return false;
        s.onceAllies.add(a.id);
        heal(fight, owner, a, 2 * (1 + cfg.level), "The Radiant");
        return true;
    });
    if (b.root === "the-brave") tries.push(() => {
        const reach = cfg.main.reach ?? 5;
        const f = foesOf(fight, owner).filter((x) => !withinReach(x, owner, reach) && !s.onceFoes.has(`brave:${x.id}`)).sort((x, y) => distance(x, owner) - distance(y, owner))[0];
        if (!f || cfg.b.ikon.ranged) return false;
        s.onceFoes.add(`brave:${f.id}`);
        moveToward(fight, owner, f, (owner.spec.speed ?? 25) / 2, reach);
        return true;
    });
    if (b.root === "the-cunning") tries.push(() => {
        const t = foesOf(fight, owner).filter((f) => withinReach(f, owner, cfg.main.reach ?? 5))[0];
        if (!t || cfg.b.ikon.ranged) return false;
        const r = rollCheck(fight, owner, { base: cfg.deception, domains: DOMAINS.skill("deception"), target: t, dcBase: 10 + (t.spec.perception ?? 0), dcDomains: PERCEPTION_DC });
        if (r.degree >= SUCCESS) s.feinted = { target: t.id, until: fight.round + 1 };
        return true;
    });
    for (const t of tries) if (t()) break;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Transcendences                                                                                   */
/* ------------------------------------------------------------------------------------------------ */

/** A transcendence action: needs the spark in `ikon`, once a round; the spark is flung on, then an epithet fires. */
function transcend(cfg, ikon, o) {
    return {
        id: o.id, ikon, name: o.name, feature: o.name, kind: "custom", cost: o.cost, traits: ["divine", "transcendence", ...(o.traits ?? [])],
        attacksCounted: o.attacksCounted, transcendence: true, ...(o.frequency ? { frequency: o.frequency } : {}),
        candidates: (fight, owner, state) => {
            const s = ex(owner);
            if (s.spark !== ikon || s.transRound === fight.round) return [];
            return o.candidates(fight, owner, state) ?? [];
        },
        score: (fight, owner, cand, state) => {
            const v = o.score(fight, owner, cand, state);
            return v > 0 ? v + 0.3 * Math.max(1, threatPerAction(fight, owner)) : v;
        },
        run: (fight, owner, choice) => {
            const s = ex(owner);
            s.transRound = fight.round;
            s.done.add(ikon);
            o.run(fight, owner, choice);
            if (!isUp(owner)) return;
            setSpark(fight, owner, cfg, bestOther(fight, owner, cfg, ikon));
            afterTranscend(fight, owner, cfg);
        },
    };
}

const inReach = (owner, a, f) => (isRanged(a) ? distance(owner, f) <= (a.range ?? 30) * 2 : withinReach(owner, f, a.reach ?? 5));

function weaponTranscendences(cfg) {
    const main = () => cfg.main;
    const weapon = cfg.b.weapon;
    const out = [];
    const foesInReach = (fight, owner) => foesOf(fight, owner).filter((f) => inReach(owner, cfgStrike(owner, cfg), f));
    const lastHit = (fight, owner) => {
        const l = ex(owner).last;
        return l && l.round === fight.round && l.strike && l.degree >= SUCCESS && isUp(l.target) ? l : null;
    };
    switch (cfg.b.ikon.transcend) {
        case "flowing-spirit-strike": {
            // actions/class/exemplar/flowing-spirit-strike.json: 2 actions; two Strikes at the current penalty, the second
            // −2 unless agile; two attacks for the penalty.
            const second = (a) => ({ ...a, attack: a.attack - ((a.traits ?? []).includes("agile") ? 0 : 2) });
            out.push(transcend(cfg, weapon, {
                id: "flowing-spirit-strike", name: "Flowing Spirit Strike", cost: 2, attacksCounted: 2, traits: ["attack", "spirit"],
                candidates: (fight, owner) => foesInReach(fight, owner).map((f) => ({ targets: [f] })),
                score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: cfgStrike(owner, cfg), targets: cand.targets }, state)
                    + scoreOf(fight, owner, { action: second(cfgStrike(owner, cfg)), targets: cand.targets }, state),
                run: (fight, owner, choice) => {
                    const made = owner.attacksMade;
                    const t = choice.targets[0];
                    strike(fight, owner, { action: cfgStrike(owner, cfg), targets: [t] }, { attacksMade: made });
                    if (isUp(t) && isUp(owner)) strike(fight, owner, { action: second(cfgStrike(owner, cfg)), targets: [t] }, { attacksMade: made });
                    owner.attacksMade = made + 2;
                },
            }));
            break;
        }
        case "strike-breathe-rend": {
            // strike-breathe-rend.json: 1 action, after a successful Strike with the ikon: its weapon dice in spirit damage.
            const formula = () => `${cfg.dice}d${parseFormula(main().damage).dice[0].faces}`;
            out.push(transcend(cfg, weapon, {
                id: "strike-breathe-rend", name: "Strike, Breathe, Rend", cost: 1, traits: ["spirit"],
                candidates: (fight, owner) => (lastHit(fight, owner) ? [{ targets: [lastHit(fight, owner).target] }] : []),
                score: (fight, owner, cand) => Math.min(cand.targets[0].hp, averageOf(formula())),
                run: (fight, owner, choice) => dealDamage(fight, { actor: owner, target: choice.targets[0], byType: new Map([["spirit", rollFormula(formula(), fight.rng)]]), feature: "Strike, Breathe, Rend" }),
            }));
            break;
        }
        case "drink-of-my-foes": {
            out.push(transcend(cfg, weapon, {
                id: "drink-of-my-foes", name: "Drink of my Foes", cost: 1, traits: ["healing", "vitality"],
                candidates: (fight, owner) => (lastHit(fight, owner) && owner.hp < owner.maxHp ? [{ targets: [owner] }] : []),
                score: (fight, owner) => Math.min(owner.maxHp - owner.hp, (ex(owner).last?.dealt ?? 0) / 2) * (owner.hp < owner.maxHp / 2 ? 1.2 : 0.5),
                run: (fight, owner) => heal(fight, owner, owner, Math.floor((ex(owner).last?.dealt ?? 0) / 2), "Drink of my Foes"),
            }));
            break;
        }
        case "fracture-mountains": {
            // fracture-mountains.json: 2 actions, two attacks for the penalty; the immanence becomes 4/6/8 (10th/18th) and
            // 1/2/3 more weapon dice.
            const n = cfg.level >= 18 ? 3 : cfg.level >= 10 ? 2 : 1;
            const flat = (cfg.level >= 18 ? 8 : cfg.level >= 10 ? 6 : 4) - cfg.immanence;
            const v = (owner) => {
                const a = cfgStrike(owner, cfg);
                return { ...a, id: "fracture-mountains-strike", damage: addDice(addDice(a.damage, `${n}d${parseFormula(a.damage).dice[0].faces}`), String(flat)) };
            };
            out.push(transcend(cfg, weapon, {
                id: "fracture-mountains", name: "Fracture Mountains", cost: 2, attacksCounted: 2, traits: ["attack", "spirit"],
                candidates: (fight, owner) => foesInReach(fight, owner).map((f) => ({ targets: [f] })),
                score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: v(owner), targets: cand.targets }, state),
                run: (fight, owner, choice) => {
                    const made = owner.attacksMade;
                    strike(fight, owner, { action: v(owner), targets: choice.targets });
                    owner.attacksMade = made + 2;
                },
            }));
            break;
        }
        case "reap-the-field": {
            // reap-the-field.json: 1 action, after a successful Strike: Stride half, Strike a different creature at that
            // Strike's penalty (counting toward the penalty as normal).
            out.push(transcend(cfg, weapon, {
                id: "reap-the-field", name: "Reap the Field", cost: 1, traits: ["attack"],
                candidates: (fight, owner) => {
                    const l = lastHit(fight, owner);
                    if (!l) return [];
                    const reach = cfgStrike(owner, cfg).reach ?? 5;
                    return foesOf(fight, owner).filter((f) => f !== l.target && distance(owner, f) <= reach + (owner.spec.speed ?? 25) / 2).map((f) => ({ targets: [f] }));
                },
                score: (fight, owner, cand) => scoreOf(fight, owner, { action: cfgStrike(owner, cfg), targets: cand.targets }, { attacksMade: ex(owner).last.made, actionsLeft: 1 }),
                run: (fight, owner, choice) => {
                    const t = choice.targets[0];
                    const reach = cfgStrike(owner, cfg).reach ?? 5;
                    moveToward(fight, owner, t, (owner.spec.speed ?? 25) / 2, reach);
                    if (withinReach(owner, t, reach)) strike(fight, owner, { action: cfgStrike(owner, cfg), targets: [t] }, { attacksMade: ex(owner).last.made });
                },
            }));
            break;
        }
        case "feral-swing":
        case "giant-felling-comet": {
            // feral-swing.json (15-foot cone) and giant-felling-comet.json (5-foot burst within 60): basic Reflex against the
            // class DC, spirit damage equal to the ikon's Strike damage.
            const cone = cfg.b.ikon.transcend === "feral-swing";
            const save = () => ({ id: cfg.b.ikon.transcend, feature: cone ? "Feral Swing" : "Giant-Felling Comet", kind: "save", dc: "class", save: "reflex", basic: true,
                damage: addDice(cfg.main.damage, String(cfg.immanence)), type: "spirit", area: cone ? { type: "cone", size: 15 } : { type: "burst", size: 5 }, range: 60 });
            out.push(transcend(cfg, weapon, {
                id: cfg.b.ikon.transcend, name: cone ? "Feral Swing" : "Giant-Felling Comet", cost: 2, traits: ["spirit"],
                candidates: (fight, owner) => {
                    const a = save();
                    if (cone) {
                        const t = areaTargets(fight, owner, a, null);
                        return t.length ? [{ targets: t }] : [];
                    }
                    return foesOf(fight, owner).filter((f) => distance(owner, f) <= 60).map((f) => ({ targets: areaTargets(fight, owner, a, f) }));
                },
                score: (fight, owner, cand) => cand.targets.reduce((s, t) => s + saveEV(fight, owner, save(), t).ev, 0),
                run: (fight, owner, choice) => saveAction(fight, owner, { action: save(), targets: choice.targets }),
            }));
            break;
        }
        case "arrow-splits-arrow": {
            // arrow-splits-arrow.json: 1 action, after a Strike with the bow: a Strike at the same target with the same d20.
            out.push(transcend(cfg, weapon, {
                id: "arrow-splits-arrow", name: "Arrow Splits Arrow", cost: 1, traits: ["attack"],
                candidates: (fight, owner) => {
                    const l = ex(owner).last;
                    return l && l.round === fight.round && l.strike && l.die >= 11 && isUp(l.target) ? [{ targets: [l.target] }] : [];
                },
                score: (fight, owner, cand, state) => 1.4 * scoreOf(fight, owner, { action: cfgStrike(owner, cfg), targets: cand.targets }, state),
                run: (fight, owner, choice) => {
                    ex(owner).forceDie = ex(owner).last.die;
                    strike(fight, owner, { action: cfgStrike(owner, cfg), targets: choice.targets });
                    ex(owner).forceDie = null;
                },
            }));
            break;
        }
        case "liars-hidden-blade": {
            // liars-hidden-blade.json: 1 action, after a missed Strike with a sheath weapon: another at the same penalty,
            // the target off-guard to it.
            out.push(transcend(cfg, weapon, {
                id: "liars-hidden-blade", name: "Liar's Hidden Blade", cost: 1, traits: ["attack", "spirit"],
                candidates: (fight, owner) => {
                    const l = ex(owner).last;
                    return l && l.round === fight.round && l.strike && l.degree < SUCCESS && isUp(l.target) ? [{ targets: [l.target] }] : [];
                },
                score: (fight, owner, cand) => scoreOf(fight, owner, { action: cfgStrike(owner, cfg), targets: cand.targets }, { attacksMade: ex(owner).last.made, actionsLeft: 1 }) * 1.2,
                run: (fight, owner, choice) => {
                    const t = choice.targets[0];
                    addEffect(t, { slug: "liars-hidden-blade", modifiers: [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }] }, owner.id);
                    strike(fight, owner, { action: cfgStrike(owner, cfg), targets: [t] }, { attacksMade: ex(owner).last.made });
                    owner.attacksMade += 1;
                    t.effects = t.effects.filter((e) => e.slug !== "liars-hidden-blade");
                },
            }));
            break;
        }
    }
    return out;
}

/** The ikon Strike as it is now: with Compliant Gold's reach while the spark is in it. */
function cfgStrike(owner, cfg) {
    return cfg.compliantGold && ex(owner).spark === cfg.b.weapon ? cfg.reachStrike : cfg.main;
}

function bodyTranscendences(cfg) {
    const body = cfg.b.body;
    const out = [];
    if (body === "scar-of-the-survivor") {
        const formula = `${Math.ceil(cfg.level / 2)}d8`;
        out.push(transcend(cfg, body, {
            id: "no-scar-but-this", name: "No Scar but This", cost: 1, traits: ["concentrate", "healing", "vitality"],
            candidates: (fight, owner) => (owner.hp < owner.maxHp ? [{ targets: [owner] }] : []),
            score: (fight, owner) => Math.min(owner.maxHp - owner.hp, averageOf(formula)) * (owner.hp < owner.maxHp / 2 ? 1.2 : 0.4),
            run: (fight, owner) => heal(fight, owner, owner, rollFormula(formula, fight.rng), "No Scar but This"),
        }));
    }
    if (body === "skin-hard-as-horn") {
        out.push(transcend(cfg, body, {
            id: "crash-against-me", name: "Crash Against Me", cost: 1,
            candidates: (fight, owner) => (foesOf(fight, owner).some((f) => distance(f, owner) <= 10) ? [{ targets: [] }] : []),
            score: (fight, owner) => cfg.level * Math.min(2, foesOf(fight, owner).filter((f) => distance(f, owner) <= 10).length) * 0.7,
            run: (fight, owner) => addEffect(owner, { slug: "crash-against-me", modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id),
        }));
    }
    if (body === "gaze-sharp-as-steel") {
        const dice = cfg.level >= 18 ? 3 : cfg.level >= 10 ? 2 : 1;
        out.push(transcend(cfg, body, {
            id: "a-moment-unending", name: "A Moment Unending", cost: 1, traits: ["concentrate", "prediction"],
            candidates: (fight, owner) => (ex(owner).moment ? [] : [{ targets: [] }]),
            score: () => dice * 3.5 * 0.6,
            run: (fight, owner) => (ex(owner).moment = { dice, until: fight.round + 1 }),
        }));
    }
    if (cfg.b.feats.has("breath-of-vital-ash")) {
        // breath-of-vital-ash.json → mark-the-center.json: 1 action, a 15-foot cone; each enemy marked takes 4d6 (+1d6 at
        // 13th and every 3 levels) precision the next time a Strike hits it.
        const n = 4 + (cfg.level >= 13 ? 1 + Math.floor((cfg.level - 13) / 3) : 0);
        out.push(transcend(cfg, body, {
            id: "mark-the-center", name: "Mark the Center", cost: 1,
            candidates: (fight, owner) => {
                const t = areaTargets(fight, owner, { area: { type: "cone", size: 15 } }, null).filter((f) => !ex(owner).marked.has(f.id));
                return t.length ? [{ targets: t }] : [];
            },
            score: (fight, owner, cand) => cand.targets.length * n * 3.5 * 0.6,
            run: (fight, owner, choice) => {
                for (const f of choice.targets) ex(owner).marked.add(f.id);
                ex(owner).markDice = n;
            },
        }));
    }
    return out;
}

function featActions(cfg) {
    const out = [];
    const f = cfg.b.feats;
    if (f.has("through-the-needles-eye")) {
        // through-the-needles-eye.json → blinding-of-the-needle.json: 2 actions; a Strike, on a success Fortitude or blinded
        // for 1 round.
        const blind = { id: "blinding-of-the-needle-save", feature: "Blinding of the Needle", kind: "save", dc: "class", save: "fortitude",
            effects: { failure: [{ type: "condition", slug: "blinded", duration: { turns: 1, phase: "start" } }], criticalFailure: [{ type: "condition", slug: "blinded", duration: { turns: 1, phase: "start" } }] } };
        out.push(transcend(cfg, cfg.b.weapon, {
            id: "blinding-of-the-needle", name: "Blinding of the Needle", cost: 2, traits: ["attack"],
            candidates: (fight, owner) => foesOf(fight, owner).filter((t) => inReach(owner, cfgStrike(owner, cfg), t) && !has(t, "blinded")).map((t) => ({ targets: [t] })),
            score: (fight, owner, cand, state) => {
                const t = cand.targets[0];
                const s = scoreOf(fight, owner, { action: cfgStrike(owner, cfg), targets: [t] }, state);
                const p = saveEV(fight, owner, blind, t).p;
                return s + 0.6 * (p[0] + p[1]) * effectValue(fight, owner, t, { type: "condition", slug: "blinded", duration: { turns: 1 } });
            },
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                const r = strike(fight, owner, { action: cfgStrike(owner, cfg), targets: [t] });
                if (r?.degree >= SUCCESS && isUp(t)) saveAction(fight, owner, { action: blind, targets: [t] });
            },
        }));
    }
    if (f.has("steel-on-steel")) {
        // steel-on-steel.json → ringing-challenge.json: 2 actions, a 30-foot cone; (max(1, floor((level − 2)/2)))d4 spirit and
        // as much sonic, basic Fortitude.
        const n = Math.max(1, Math.floor((cfg.level - 2) / 2));
        const ring = { id: "ringing-challenge", feature: "Ringing Challenge", kind: "save", dc: "class", save: "fortitude", basic: true,
            damage: [{ formula: `${n}d4`, type: "spirit" }, { formula: `${n}d4`, type: "sonic" }], area: { type: "cone", size: 30 } };
        out.push(transcend(cfg, cfg.b.weapon, {
            id: "ringing-challenge", name: "Ringing Challenge", cost: 2, traits: ["sonic", "spirit"],
            candidates: (fight, owner) => {
                const t = areaTargets(fight, owner, ring, null);
                return t.length ? [{ targets: t }] : [];
            },
            score: (fight, owner, cand) => cand.targets.reduce((s, t) => s + saveEV(fight, owner, ring, t).ev, 0),
            run: (fight, owner, choice) => saveAction(fight, owner, { action: ring, targets: choice.targets }),
        }));
    }
    if (f.has("motionless-cutter")) {
        // motionless-cutter.json → sever-four-dragonfly-wings.json: 3 actions; Strike after Strike against different creatures
        // in reach, up to four or the first miss, all at the starting penalty.
        out.push(transcend(cfg, cfg.b.weapon, {
            id: "sever-four-dragonfly-wings", name: "Sever Four Dragonfly Wings", cost: 3, traits: ["attack"],
            candidates: (fight, owner) => {
                const t = foesOf(fight, owner).filter((x) => inReach(owner, cfgStrike(owner, cfg), x));
                return t.length >= 2 ? [{ targets: t.slice(0, 4) }] : [];
            },
            score: (fight, owner, cand, state) => {
                let v = 0;
                let reach = 1;
                for (const t of cand.targets) {
                    const p = scoreOf(fight, owner, { action: cfgStrike(owner, cfg), targets: [t] }, state);
                    v += reach * p;
                    reach *= 0.6;
                }
                return v;
            },
            run: (fight, owner, choice) => {
                const made = owner.attacksMade;
                for (const t of choice.targets) {
                    if (!isUp(owner) || !isUp(t)) continue;
                    const r = strike(fight, owner, { action: cfgStrike(owner, cfg), targets: [t] }, { attacksMade: made });
                    owner.attacksMade = made;
                    if (!r || r.degree < SUCCESS) break;
                }
                owner.attacksMade = made + choice.targets.length;
            },
        }));
    }
    if (f.has("compliant-gold")) {
        // compliant-gold.json → topple-the-pillar-of-heaven.json: 2 actions, a 60-foot line, (max(6, floor(level/2)))d8 of the
        // weapon's type (+1d8 at 14th and every 2 levels), basic Reflex.
        const n = Math.max(6, Math.floor(cfg.level / 2)) + (cfg.level >= 14 ? 1 + Math.floor((cfg.level - 14) / 2) : 0);
        const line = { id: "topple-the-pillar-of-heaven", feature: "Topple the Pillar of Heaven", kind: "save", dc: "class", save: "reflex", basic: true, damage: `${n}d8`, type: cfg.main.type, area: { type: "line", size: 60 } };
        out.push(transcend(cfg, cfg.b.weapon, {
            id: "topple-the-pillar-of-heaven", name: "Topple the Pillar of Heaven", cost: 2,
            candidates: (fight, owner) => {
                const t = areaTargets(fight, owner, line, null);
                return t.length ? [{ targets: t }] : [];
            },
            score: (fight, owner, cand) => cand.targets.reduce((s, t) => s + saveEV(fight, owner, line, t).ev, 0),
            run: (fight, owner, choice) => saveAction(fight, owner, { action: line, targets: choice.targets }),
        }));
    }
    if (f.has("crown-of-rule")) {
        // crown-of-rule.json → heavy-is-the-crown.json: 2 actions, a 15-foot burst within 60; the level in spirit damage,
        // basic Will; a failure kneels (prone).
        const crown = { id: "heavy-is-the-crown", feature: "Heavy is the Crown", kind: "save", dc: "class", save: "will", basic: true, damage: String(cfg.level), type: "spirit",
            area: { type: "burst", size: 15 }, range: 60, effects: { failure: [{ type: "condition", slug: "prone" }], criticalFailure: [{ type: "condition", slug: "prone" }] } };
        const ikon = cfg.b.worn;
        out.push(transcend(cfg, ikon, {
            id: "heavy-is-the-crown", name: "Heavy is the Crown", cost: 2, traits: ["concentrate", "mental", "spirit"],
            candidates: (fight, owner) => foesOf(fight, owner).filter((x) => distance(owner, x) <= 60).map((x) => ({ targets: areaTargets(fight, owner, crown, x) })),
            score: (fight, owner, cand) => cand.targets.reduce((s, t) => {
                const { ev, p } = saveEV(fight, owner, crown, t);
                return s + ev + (p[0] + p[1]) * effectValue(fight, owner, t, { type: "condition", slug: "prone" });
            }, 0),
            run: (fight, owner, choice) => saveAction(fight, owner, { action: crown, targets: choice.targets }),
        }));
    }
    if (f.has("eternity-incinerating-blaze")) {
        // eternity-incinerating-blaze.json → burn-out-of-time.json: 2 actions; a Strike with 3d8 spirit and 3d8 void more.
        const v = (owner) => ({ ...cfgStrike(owner, cfg), id: "burn-out-of-time-strike", extra: [...(cfgStrike(owner, cfg).extra ?? []), { formula: "3d8", type: "spirit" }, { formula: "3d8", type: "void" }] });
        out.push(transcend(cfg, cfg.b.weapon, {
            id: "burn-out-of-time", name: "Burn out of Time", cost: 2, traits: ["attack", "spirit", "void"],
            candidates: (fight, owner) => foesOf(fight, owner).filter((t) => inReach(owner, cfgStrike(owner, cfg), t)).map((t) => ({ targets: [t] })),
            score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: v(owner), targets: cand.targets }, state),
            run: (fight, owner, choice) => strike(fight, owner, { action: v(owner), targets: choice.targets }),
        }));
    }
    if (f.has("seven-colored-cosmic-bridge")) {
        // seven-colored-cosmic-bridge.json → fleeting-arc…json: 3 actions, a 60-foot cone, 9d6 spirit + 9d6 of the weapon's
        // type, basic Fortitude.
        const arc = { id: "fleeting-arc", feature: "Fleeting Arc through Heaven and Earth", kind: "save", dc: "class", save: "fortitude", basic: true,
            damage: [{ formula: "9d6", type: "spirit" }, { formula: "9d6", type: cfg.main.type }], area: { type: "cone", size: 60 } };
        out.push(transcend(cfg, cfg.b.weapon, {
            id: "fleeting-arc", name: "Fleeting Arc through Heaven and Earth", cost: 3,
            candidates: (fight, owner) => {
                const t = areaTargets(fight, owner, arc, null);
                return t.length ? [{ targets: t }] : [];
            },
            score: (fight, owner, cand) => cand.targets.reduce((s, t) => s + saveEV(fight, owner, arc, t).ev, 0),
            run: (fight, owner, choice) => saveAction(fight, owner, { action: arc, targets: choice.targets }),
        }));
    }
    // Hourly dominion activities (once a day here: the day's three fights fit inside an hour).
    const hourly = (id, name, save, cost) => ({
        id, name, feature: name, kind: "custom", cost, traits: ["concentrate", "divine", "exemplar"], frequency: { per: "day", max: 1 },
        candidates: (fight, owner) => {
            const t = areaTargets(fight, owner, save, save.area.type === "burst" ? foesOf(fight, owner)[0] : null);
            return t.length >= 2 || (t.length && fight.fightsLeft <= 1) ? [{ targets: t }] : [];
        },
        score: (fight, owner, cand) => cand.targets.reduce((s, t) => s + saveEV(fight, owner, save, t).ev, 0),
        run: (fight, owner, choice) => saveAction(fight, owner, { action: save, targets: choice.targets }),
    });
    if (f.has("rejoice-in-solstice-storm")) {
        // rejoice-in-solstice-storm.json: 2 actions, once per hour; a 30-foot emanation, 5d8 (+1d8 at 10th and every 2
        // levels), basic Reflex.
        const n = 5 + Math.max(0, Math.floor((cfg.level - 8) / 2));
        out.push(hourly("rejoice-in-solstice-storm", "Rejoice in Solstice Storm", { id: "rejoice-in-solstice-storm", feature: "Rejoice in Solstice Storm", kind: "save", dc: "class", save: "reflex", basic: true, damage: `${n}d8`, type: "electricity", area: { type: "emanation", size: 30 } }, 2));
    }
    if (f.has("forward-gaze-into-life")) {
        // forward-gaze-into-life.json: 2 actions, once per hour; a 15-foot cone of 5d10 void, basic Reflex (the vitality cone
        // behind harms only the undead).
        out.push(hourly("forward-gaze-into-life", "Forward Gaze into Life", { id: "forward-gaze-into-life", feature: "Forward Gaze into Life", kind: "save", dc: "class", save: "reflex", basic: true, damage: "5d10", type: "void", area: { type: "cone", size: 15 } }, 2));
    }
    if (f.has("battle-hymn-to-the-lost")) {
        // battle-hymn-to-the-lost.json: 2 actions, once per hour; a Strike, then a 30-foot cone (melee) of floor(level/4)d10,
        // basic Reflex.
        const hymn = { id: "battle-hymn-cone", feature: "Battle Hymn to the Lost", kind: "save", dc: "class", save: "reflex", basic: true, damage: `${Math.floor(cfg.level / 4)}d10`, type: cfg.main.type,
            area: cfg.b.ikon.ranged ? { type: "burst", size: 10 } : { type: "cone", size: 30 } };
        out.push({
            id: "battle-hymn-to-the-lost", name: "Battle Hymn to the Lost", feature: "Battle Hymn to the Lost", kind: "custom", cost: 2, traits: ["attack", "concentrate", "divine", "exemplar"], frequency: { per: "day", max: 1 },
            candidates: (fight, owner) => foesOf(fight, owner).filter((t) => inReach(owner, cfgStrike(owner, cfg), t)).map((t) => ({ targets: [t] })),
            score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: cfgStrike(owner, cfg), targets: cand.targets }, state)
                + areaTargets(fight, owner, hymn, cand.targets[0]).reduce((s, t) => s + saveEV(fight, owner, hymn, t).ev, 0) - (fight.fightsLeft > 1 ? 4 : 0),
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                strike(fight, owner, { action: cfgStrike(owner, cfg), targets: [t] });
                const caught = areaTargets(fight, owner, hymn, t);
                if (caught.length) saveAction(fight, owner, { action: hymn, targets: caught });
            },
        });
    }
    if (f.has("exult-in-violence")) {
        // exult-in-violence.json: 1 action, after a critical hit this turn; 4d6/7d6 (12th)/10d6 (17th) spirit, basic Reflex,
        // to a different enemy within 30 feet of the target.
        const n = cfg.level >= 17 ? 10 : cfg.level >= 12 ? 7 : 4;
        const pillar = { id: "exult-in-violence", feature: "Exult in Violence", kind: "save", dc: "class", save: "reflex", basic: true, damage: `${n}d6`, type: "spirit" };
        out.push({
            id: "exult-in-violence", name: "Exult in Violence", feature: "Exult in Violence", kind: "custom", cost: 1, traits: ["concentrate", "divine", "exemplar", "light", "spirit"],
            candidates: (fight, owner) => {
                const s = ex(owner);
                if (s.critRound !== fight.round || s.exulted === fight.round) return [];
                const others = foesOf(fight, owner).filter((x) => x.id !== s.critTarget && distance(x, owner) <= 40);
                return others.length ? [{ targets: [others[Math.floor(others.length / 2)]] }] : [];
            },
            score: (fight, owner, cand) => saveEV(fight, owner, pillar, cand.targets[0]).ev,
            run: (fight, owner, choice) => {
                ex(owner).exulted = fight.round;
                const others = foesOf(fight, owner).filter((x) => x.id !== ex(owner).critTarget && distance(x, owner) <= 40);
                const t = others[Math.floor(fight.rng.next() * others.length)] ?? choice.targets[0];
                saveAction(fight, owner, { action: pillar, targets: [t] });
            },
        });
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin: immanences that need the fight, critical specializations, epithets' lasting parts    */
/* ------------------------------------------------------------------------------------------------ */

/** The weapon group's critical specialization, for Peerless Under Heaven. */
function critSpec(fight, owner, cfg, target) {
    switch (cfg.b.ikon.weapon.group) {
        case "sword": addCondition(target, { slug: "off-guard", source: owner.id, feature: "Peerless Under Heaven", expiry: { of: owner.id, phase: "start", turns: 1 } }); break;
        case "spear": addCondition(target, { slug: "clumsy", value: 1, source: owner.id, feature: "Peerless Under Heaven", expiry: { of: owner.id, phase: "start", turns: 1 } }); break;
        case "hammer": addCondition(target, { slug: "prone", source: owner.id, feature: "Peerless Under Heaven" }); break;
        case "axe": {
            const other = foesOf(fight, owner).find((f) => f !== target && distance(f, target) <= 5);
            if (other) dealDamage(fight, { actor: owner, target: other, byType: new Map([[cfg.main.type, rollFormula(`${cfg.dice}d${parseFormula(cfg.main.damage).dice[0].faces}`, fight.rng)]]), feature: "Peerless Under Heaven" });
            break;
        }
        case "brawling":
            saveAction(fight, owner, { action: { id: "brawling-crit", feature: "Peerless Under Heaven", kind: "save", dc: "class", save: "fortitude", effects: { failure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "end" } }], criticalFailure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "end" } }] } }, targets: [target] });
            break;
        case "dart": target.persistent.push({ formula: "1d6", type: "bleed", source: owner.id, feature: "Peerless Under Heaven" }); break;
        default: break;
    }
}

/** A creature brought back from a death: its Hit Points restored, dying and the unconscious state lifted. */
function revive(fight, who, hp, feature) {
    who.dead = false;
    who.conditions.delete("dying");
    who.hp = Math.max(1, Math.min(who.maxHp, hp));
    removeCondition(who, "unconscious");
    fight.telemetry.add(who.seat, "deaths", -1);
    fight.telemetry.add(who.seat, "revives", 1, feature);
}

function exemplarPlugin(cfg) {
    const b = cfg.b;
    return {
        id: "exemplar",
        on: {
            encounterStart: ({ fight, owner }) => {
                owner.memory.exemplar = null;
                ex(owner);
                // sanctified-soul.json: the spirit damage of the exemplar's abilities carries the holy trait, so a weakness to holy applies to it.
                if (cfg.b.feats.has("sanctified-soul")) {
                    addEffect(owner, { slug: "sanctified-soul", feature: "sanctified-soul", tagsAgainst: (target, action) => ((action?.type === "spirit" || (action?.extra ?? []).some((i) => i.type === "spirit")) ? ["holy"] : []) }, owner.id);
                }
                // vow-of-mortal-defiance.json (1st, 1 action): sworn against a holy or unholy creature within 60 feet: the first damage each round to it adds 1d6 spirit.
                owner.memory.vow = null;
                // Shift Immanence as initiative is rolled: the spark starts in the weapon ikon.
                setSpark(fight, owner, cfg, b.weapon);
            },
            turnStart: ({ fight, owner, actor }) => {
                if (actor === owner && owner.memory.vow && isUp(owner.memory.vow) && !owner.effects.some((e) => e.slug === "vow-of-mortal-defiance")) addEffect(owner, { slug: "vow-of-mortal-defiance", feature: "vow-of-mortal-defiance", extraDamage: [{ only: owner.memory.vow.id, damage: "1d6", type: "spirit" }] }, owner.id);
                const s = ex(owner);
                if (actor === owner) {
                    if (s.moment && s.moment.until < fight.round) s.moment = null;
                    if (s.feinted && s.feinted.until < fight.round) s.feinted = null;
                    s.proud = null;
                    // Flow of War (once per hour: once a day here), Rapid Spark (once a day).
                    if (cfg.b.feats.has("flow-of-war") && !owner.memory.flowDay && foesOf(fight, owner).length) {
                        owner.memory.flowDay = true;
                        owner.actionsLeft += 1;
                    }
                    if (cfg.b.feats.has("rapid-spark") && !owner.memory.rapidDay && s.spark !== b.weapon) {
                        owner.memory.rapidDay = true;
                        setSpark(fight, owner, cfg, b.weapon);
                    }
                }
                refreshAura(fight, owner, cfg);
                // Trespasser in Death's Realm: 1d6 void to a living enemy starting its turn next to the exemplar.
                if (actor.side !== owner.side && owner.effects.some((e) => e.slug === "trespasser-aura") && distance(actor, owner) <= 5) {
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["void", rollFormula("1d6", fight.rng)]]), feature: "Trespasser in Death's Realm" });
                }
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const target = choice?.targets?.[0];
                const s = ex(owner);
                if (actor === owner) s.dealt = 0;
                if (actor === owner && action.kind === "strike" && target) {
                    const mods = [];
                    // Barrow's Edge: 3 per die below half; Shadow Sheath: 3 per die against an off-guard target.
                    if (b.ikon.belowHalf && s.spark === b.weapon && target.hp < target.maxHp / 2) mods.push({ domains: ["strike-damage"], value: (b.ikon.belowHalf - b.ikon.perDie) * cfg.dice, type: "untyped" });
                    if (b.ikon.offGuard && s.spark === b.weapon && (has(target, "off-guard") || target.effects.some((e) => (e.modifiers ?? []).some((m) => m.slug === "off-guard")))) mods.push({ domains: ["strike-damage"], value: (b.ikon.offGuard - b.ikon.perDie) * cfg.dice, type: "untyped" });
                    if (mods.length) addEffect(owner, { slug: "ikon-transient", feature: b.ikon.name, modifiers: mods }, owner.id);
                    // The Cunning's Feint: off-guard to the exemplar's melee Strikes.
                    if (s.feinted?.target === target.id && !isRanged(action)) addEffect(target, { slug: "the-cunning", feature: "The Cunning", modifiers: [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }] }, owner.id);
                }
                if (actor.side !== owner.side && action.kind === "strike" && target) {
                    const mods = [];
                    // The Proud: −1 to attacks and damage against others, +1 against the exemplar.
                    if (s.proud?.target === actor.id) {
                        const v = target === owner ? 1 : -1;
                        mods.push({ domains: ["attack"], value: v, type: "status" }, { domains: ["damage"], value: v, type: "status" });
                    }
                    if (target === owner && s.spark === "eye-catching-spot" && !isRanged(action)) mods.push({ domains: ["attack"], value: -1, type: "circumstance" });
                    if (mods.length) addEffect(actor, { slug: "exemplar-on-foe", feature: s.proud ? "The Proud" : "Eye-Catching Spot", modifiers: mods }, owner.id);
                    if (target === owner && s.spark === "gaze-sharp-as-steel" && isRanged(action)) addEffect(owner, { slug: "gaze-ranged", feature: "Gaze Sharp as Steel", modifiers: [{ domains: ["ac"], value: 2, type: "status" }] }, owner.id);
                }
            },
            actionEnd: ({ owner, actor, action, choice }) => {
                owner.effects = owner.effects.filter((e) => e.slug !== "ikon-transient" && e.slug !== "gaze-ranged");
                actor.effects = actor.effects.filter((e) => !(e.slug === "exemplar-on-foe" && e.source === owner.id));
                const target = choice?.targets?.[0];
                if (target) target.effects = target.effects.filter((e) => !(e.slug === "the-cunning" && e.source === owner.id));
                if (actor === owner) {
                    const s = ex(owner);
                    if (!s.pending) s.last = { round: s.last?.round ?? -1, strike: false };
                    s.pending = false;
                }
            },
            rollRolled: ({ owner, actor, rolled, kind, degreeAt }) => {
                if (actor !== owner || kind !== "strike") return;
                const s = ex(owner);
                if (s.forceDie != null) rolled.die = s.forceDie;
                // Branched Tree of Pain: a 19 that would hit is a critical hit.
                if (cfg.b.feats.has("branched-tree-of-pain") && s.spark === b.weapon && rolled.die === 19 && degreeAt(19) === SUCCESS) rolled.die = 20;
                s.lastDie = rolled.die;
            },
            // of-verse-unbroken.json (7th): a critical Strike makes the target Stupefied 1 unless it saves (Will, the class DC).
            // fish-from-the-falls-edge.json (10th, reaction, once a day) and reach-for-immortality.json (20th, once a day): a death within 30 feet
            // (the exemplar's own, at the 20th) is prevented, the one back on its feet with Hit Points.
            died: ({ fight, target, owner }) => {
                if (!isUp(owner) && target !== owner) return;
                const used = (k) => owner.dayUsed.get(k);
                if (target === owner && b.feats.has("reach-for-immortality") && !used("reach-for-immortality")) {
                    owner.dayUsed.set("reach-for-immortality", 1);
                    revive(fight, owner, Math.ceil(owner.maxHp / 2), "reach-for-immortality");
                } else if (target !== owner && target.side === owner.side && !target.spec.companionOf && b.feats.has("fish-from-the-falls-edge") && !used("fish-from-the-falls-edge")
                    && !owner.reactionUsed && distance(owner, target) <= 30) {
                    owner.dayUsed.set("fish-from-the-falls-edge", 1);
                    owner.reactionUsed = true;
                    revive(fight, target, Math.min(target.maxHp, Math.round(rollFormula("5d8", fight.rng))), "fish-from-the-falls-edge");
                    addEffect(target, { slug: "fish-from-the-falls-edge", feature: "fish-from-the-falls-edge", modifiers: [{ domains: ["ac", "saving-throw"], value: 1, type: "status" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                }
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                // The vow's 1d6 is the first damage a round to the sworn creature: spent as a Strike lands, back as the next turn begins.
                if (actor === owner && owner.memory.vow === target && degree >= 2) owner.effects = owner.effects.filter((e) => e.slug !== "vow-of-mortal-defiance");
                const s = ex(owner);
                if (actor === owner && degree === CRITICAL_SUCCESS && b.feats.has("of-verse-unbroken") && target && isUp(target)) {
                    saveAction(fight, owner, { action: { id: "of-verse-unbroken", feature: "of-verse-unbroken", kind: "save", dc: "class", save: "will", traits: ["auditory", "mental"], effects: { failure: [{ type: "effect", effect: { slug: "stupefied", modifiers: [{ domains: ["spell-dc"], value: -1, type: "status" }], duration: { turns: 1, phase: "start" } } }], criticalFailure: [{ type: "effect", effect: { slug: "stupefied", modifiers: [{ domains: ["spell-dc"], value: -1, type: "status" }], duration: { turns: 1, phase: "start" } } }] } }, targets: [target] });
                }
                if (actor === owner) {
                    s.last = { round: fight.round, strike: true, degree, target, die: s.lastDie, made: Math.max(0, owner.attacksMade - (action.attacksCounted ?? 1)), dealt: s.dealt ?? 0 };
                    s.pending = true;
                    s.dealt = 0;
                    if (degree < SUCCESS || !target) return;
                    if (s.spark === b.weapon && isUp(target)) {
                        if (b.ikon.persistentPerDie) target.persistent.push({ formula: String(b.ikon.persistentPerDie * cfg.dice * (degree === CRITICAL_SUCCESS ? 2 : 1)), type: "spirit", source: owner.id, feature: b.ikon.name });
                        if (b.ikon.splashPerDie) {
                            const splash = b.ikon.splashPerDie * cfg.dice;
                            for (const f of foesOf(fight, owner).filter((x) => distance(x, target) <= 5)) dealDamage(fight, { actor: owner, target: f, byType: new Map([["spirit", splash]]), feature: b.ikon.name });
                        }
                    }
                    if (s.moment && isUp(target)) {
                        const dmg = rollFormula(`${s.moment.dice}d6`, fight.rng) * (degree === CRITICAL_SUCCESS ? 2 : 1);
                        s.moment = null;
                        dealDamage(fight, { actor: owner, target, byType: new Map([[action.type ?? "untyped", dmg]]), feature: "A Moment Unending" });
                    }
                    if (degree === CRITICAL_SUCCESS) {
                        s.critRound = fight.round;
                        s.critTarget = target.id;
                        if (!isUp(target)) return;
                        const dom = b.dominion;
                        if (dom === "peerless-under-heaven") critSpec(fight, owner, cfg, target);
                        if (dom === "whose-cry-is-thunder") saveAction(fight, owner, { action: { id: "thunderclap", feature: "Whose Cry Is Thunder", kind: "save", dc: "class", save: "fortitude", effects: { failure: [{ type: "condition", slug: "prone" }], criticalFailure: [{ type: "condition", slug: "prone" }] } }, targets: [target] });
                        if (dom === "trespasser-in-deaths-realm") saveAction(fight, owner, { action: { id: "trespasser-crit", feature: "Trespasser in Death's Realm", kind: "save", dc: "class", save: "will", effects: { failure: [{ type: "condition", slug: "enfeebled", value: 1, duration: { turns: 10, phase: "start" } }], criticalFailure: [{ type: "condition", slug: "enfeebled", value: 1, duration: { turns: 10, phase: "start" } }] } }, targets: [target] });
                        if (dom === "restless-as-the-tide") for (const f of foesOf(fight, owner).filter((x) => distance(x, target) <= 10)) dealDamage(fight, { actor: owner, target: f, byType: new Map([["bludgeoning", cfg.dice]]), feature: "Restless as the Tide" });
                        if (dom === "born-of-the-bones-of-the-earth") addCondition(target, { slug: "immobilized", source: owner.id, feature: "Born of the Bones of the Earth", expiry: { of: target.id, phase: "end", turns: 1 } });
                        if (dom === "plunderer-of-the-hives-riches") owner.temp = Math.max(owner.temp, Math.floor(target.level / 2));
                    }
                }
                // Mark the Center: the next hit by anyone's Strike on a marked enemy.
                if (actor.side === owner.side && target && degree >= SUCCESS && s.marked.has(target.id) && isUp(target)) {
                    s.marked.delete(target.id);
                    dealDamage(fight, { actor: owner, target, byType: new Map([["vitality", rollFormula(`${s.markDice ?? 4}d6`, fight.rng)]]), feature: "Mark the Center" });
                }
                if (actor.side !== owner.side && target === owner) {
                    // Crash Against Me: a miss leaves the attacker off-guard and −2 with that weapon.
                    if (degree < SUCCESS && owner.effects.some((e) => e.slug === "crash-against-me")) {
                        addCondition(actor, { slug: "off-guard", source: owner.id, feature: "Crash Against Me", expiry: { of: actor.id, phase: "start", turns: 1 } });
                        addEffect(actor, { slug: "crash-penalty", feature: "Crash Against Me", modifiers: [{ domains: ["attack"], value: -2, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, owner.id);
                    }
                    // Whose Cry Is Thunder, charged: 1d6 electricity to a melee attacker that hits.
                    if (degree >= SUCCESS && !isRanged(action) && (action.reach ?? 5) <= 5 && owner.effects.some((e) => e.slug === "thunder-charged")) {
                        dealDamage(fight, { actor: owner, target: actor, byType: new Map([["electricity", rollFormula("1d6", fight.rng)]]), feature: "Whose Cry Is Thunder" });
                    }
                    // The Last Ruler: a Demoralize at an enemy that fails to hit.
                    if (degree < SUCCESS && owner.effects.some((e) => e.slug === "the-last-ruler") && isUp(actor) && !actor.immuneTo.has(`demoralize:${owner.id}`)) {
                        actor.immuneTo.add(`demoralize:${owner.id}`);
                        const r = rollCheck(fight, owner, { base: cfg.intimidation, domains: DOMAINS.skill("intimidation"), target: actor, dcBase: 10 + (actor.spec.saves?.will ?? 0), dcDomains: DOMAINS.saveDC("will") });
                        if (r.degree >= SUCCESS) addCondition(actor, { slug: "frightened", value: r.degree === CRITICAL_SUCCESS ? 2 : 1, source: owner.id, feature: "The Last Ruler" });
                    }
                }
            },
            damage: ({ owner, actor, effective }) => {
                if (actor === owner) ex(owner).dealt = (ex(owner).dealt ?? 0) + effective;
            },
            beforeDamage: ({ fight, owner, target, hit, crit, physical }) => {
                if (target !== owner || !physical) return;
                const s = ex(owner);
                let r = 0;
                // Skin Hard as Horn (slashing, not against critical hits); Crash Against Me (the level).
                if (s.spark === "skin-hard-as-horn" && !crit) r = Math.floor(cfg.level / 2);
                if (owner.effects.some((e) => e.slug === "crash-against-me")) r = Math.max(r, cfg.level);
                if (!r) return;
                const prevented = Math.min(hit.amount, r);
                hit.amount -= prevented;
                fight.telemetry.add(owner.seat, "mitigated", prevented, s.spark === "skin-hard-as-horn" ? "Skin Hard as Horn" : "Crash Against Me");
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The spec                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

/** What exemplar/extras.mjs takes from here. */
const KIT = { ex, transcend, cfgStrike, inReach };

const LIGHT_MEDIUM = [
    { name: "studded leather armor", category: "light", item: 2, dexCap: 3 },
    { name: "leather armor", category: "light", item: 1, dexCap: 4 },
    { name: "hide armor", category: "medium", item: 3, dexCap: 2 },
    { name: "breastplate", category: "medium", item: 4, dexCap: 1 },
];

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = CLS } = {}) {
    const b = buildOf(level, subclass, picks);
    const ik = b.ikon;
    const attributes = ik.ranged
        ? { dex: "key", con: "high", str: "mid", wis: "low", cha: "low", int: "dump" }
        : { str: "key", con: "high", dex: "mid", wis: "low", cha: "low", int: "dump" };
    const probe = chassisFor(CLS, { level, key: ik.ranged ? "dex" : "str", attributes, armor: { category: "medium", item: 0, dexCap: 99 } });
    const armor = bestArmor(LIGHT_MEDIUM, probe.attr.dex);
    const c = chassisFor(CLS, { level, key: ik.ranged ? "dex" : "str", attributes, armor: { category: armor.category, item: armor.item, dexCap: armor.dexCap }, weapon: { category: ik.weapon.simple ? "simple" : "martial" } });
    // Spirit Striking (7th): 2 spirit at expert, 3 at master; Greater Spirit Striking (15th) doubles it.
    const spiritStriking = level >= 7 ? (c.weaponRank >= 3 ? 3 : 2) * (level >= 15 ? 2 : 1) : 0;
    const w = ik.weapon;
    const die = w.simple ? UP[w.die] : w.die;
    const dice = runes.strikingDice(level);
    const main = {
        ...weaponStrike(c, { ...w, die, attribute: ik.ranged ? "dex" : "str", ...(ik.thrown ? { damageAttribute: "str" } : {}), bonusDamage: spiritStriking }),
        id: w.id, name: `${w.id} (${ik.name})`, feature: ik.name, group: w.group,
    };
    const immanence = (ik.perDie ?? 0) * dice;
    if (ik.thrown && b.feats.has("hurl-at-the-horizon")) main.range += 10;
    const cfg = {
        ikons: [b.weapon, b.body, b.worn, ...(b.extra ? [b.extra] : [])], shielded: b.worn === "mirrored-aegis" && ONE_HANDED.has(b.weapon),
        athletics: skillModifier(c.attr.str, 1, level),
        level, b, main, dice, immanence, immanenceAlt: ((ik.persistentPerDie ?? 0) + (ik.splashPerDie ?? 0)) * dice,
        compliantGold: b.feats.has("compliant-gold"),
        deception: skillModifier(c.attr.cha, b.root === "the-cunning" ? primarySkill(level) : 0, level),
        intimidation: skillModifier(c.attr.cha, b.root === "the-proud" || b.sovereignty === "the-last-ruler" ? primarySkill(level) : 1, level),
    };
    cfg.reachStrike = { ...main, id: `${w.id}-compliant`, reach: (main.reach ?? 5) + ((w.traits ?? []).includes("reach") ? 10 : 5) };

    const actions = [main, ...(cfg.compliantGold ? [{ ...cfg.reachStrike, needs: "spark" }] : []), shiftImmanence(cfg), ...weaponTranscendences(cfg), ...bodyTranscendences(cfg), ...featActions(cfg), ...extraActions(KIT, cfg)];
    cfg.transcendences = actions.filter((a) => a.transcendence);
    // vow-of-mortal-defiance.json (1st, 1 action, not for the sanctified): swear against a holy or unholy creature within 60 feet until it or the vow's maker is down.
    if (b.feats.has("vow-of-mortal-defiance") && !b.feats.has("sanctified-soul")) {
        actions.push({
            id: "vow-of-mortal-defiance", kind: "custom", cost: 1, traits: ["auditory", "concentrate", "exemplar", "linguistic", "mental"], feature: "vow-of-mortal-defiance",
            candidates: (fight, actor) => (actor.memory.vow && isUp(actor.memory.vow) ? [] : foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 60 && hasTrait(f, "holy", "unholy")).map((f) => ({ targets: [f] }))),
            score: (fight, actor, cand) => 3.5 * 0.65 * 2.5,
            run: (fight, actor, choice) => {
                actor.memory.vow = choice.targets[0];
                addEffect(actor, { slug: "vow-of-mortal-defiance", feature: "vow-of-mortal-defiance", extraDamage: [{ only: choice.targets[0].id, damage: "1d6", type: "spirit" }] }, actor.id);
            },
        });
    }

    const slugs = [...classFeatureSlugs(CLS, level), ...b.feats];
    if (b.root) slugs.push(b.root);
    if (b.dominion) slugs.push(b.dominion);
    if (b.sovereignty) slugs.push(b.sovereignty);
    const coverage = coverageOf(meta, slugs);
    coverage.modelled.push(ik.name, NAMES[b.body], NAMES[b.worn]);

    return {
        id: seat, name: "Exemplar", side: "party", level, subclass: b.weapon,
        ...(ik.ranged ? { formation: "back", backDistance: 35 } : {}),
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        attributes: c.attr,
        skills: { athletics: skillModifier(c.attr.str, 1, level), intimidation: cfg.intimidation, deception: cfg.deception },
        saveAdjustments: saveAdjustmentsAt(CLS, level),
        reactions: [...(b.feats.has("reactive-strike") ? ["reactive-strike"] : []), ...(cfg.shielded ? ["shield-block"] : [])],
        ...(cfg.shielded ? { shield: { ac: 2, hardness: shieldHardness(level) } } : {}),
        // energized-spark.json (1st): spirit damage as fire, the element the Roster is weakest to; sanctified-soul.json (1st): holy for the Builds, whose spirit damage carries it.
        ...(b.feats.has("energized-spark") ? { typeSwap: { spirit: ["fire"] } } : {}),
        ...(b.feats.has("sanctified-soul") ? { traits: ["holy"] } : {}),
        actions,
        plugins: [exemplarPlugin(cfg), extraPlugin(KIT, cfg)],
        policy: {
            score: (cand, { actor }) => {
                const a = cand.action;
                // Compliant Gold's reach holds only while the spark is in the weapon; the plain Strike otherwise.
                if (a.needs === "spark" && ex(actor).spark !== b.weapon) return 0;
                if (cfg.compliantGold && a === main && ex(actor).spark === b.weapon) return 0;
                return undefined;
            },
        },
        coverage,
        notes: { weaponIkon: b.weapon, body: b.body, worn: b.worn, root: b.root, dominion: b.dominion, sovereignty: b.sovereignty, weapon: w.id, armor: armor.name, feats: [...b.feats] },
    };
}
