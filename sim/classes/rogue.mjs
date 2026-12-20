/**
 * Rogue (Player Core): a Band class. Sneak Attack, five remaster rackets, Debilitating Strike and Master Strike, and
 * the combat class feats a rogue takes, each played when it is picked at its Slot.
 *
 * ## Default lines and where they come from
 *
 * The rackets are the five remaster ones (`class-features/{thief,ruffian,scoundrel,mastermind,avenger}.json`, all
 * `remaster: true`); Eldritch Trickster is legacy-only and is not a Subclass. Feats are the community's consensus
 * picks for a combat rogue, summarised (never copied) from:
 *
 *   - RPGBOT, "Rogue Handbook: PF2 Class Guide" — https://rpgbot.net/p2/characters/classes/rogue/
 *     Thief the default racket; Nimble Dodge for an otherwise idle reaction; You're Next for an Intimidation rogue;
 *     Dread Striker at 4 (Head Stomp for a ruffian); Analyze Weakness for a mastermind; Tactical Entry / Blind-Fight /
 *     Inspired Stratagem at 8; Precise Debilitations (thief) and Methodical (mastermind) at 10; Bloody Debilitation
 *     the strongest at 12; Instant Opening at 14; Dispelling Slice / Cloud Step at 16; Implausible Infiltration at 18;
 *     Reactive Distraction / Hidden Paragon at 20. Lukewarm on every 2nd-level feat; calls Gang Up a crutch.
 *   - TheGamer, "How To Build A Rogue In Pathfinder 2e Remastered" —
 *     https://www.thegamer.com/pathfinder-2e-remaster-rogue-build-guide/
 *     Nimble Dodge for a thief; Clever Gambit (mastermind), You're Next (scoundrel) as the racket reactions; Dread
 *     Striker (ruffian), Analyze Weakness (mastermind), Gang Up and Opportune Backstab for anyone.
 *   - r/Pathfinder2e, "Building a melee rogue thief…" —
 *     https://www.reddit.com/r/Pathfinder2e/comments/1fdydec/building_a_melee_rogue_thief_what_do_you_think_of/
 *     Gang Up "incredible"; Twin Feint and Quick Draw called traps. "Melee Rogue Build and Tactics" —
 *     https://www.reddit.com/r/Pathfinder2e/comments/1ad3kor/melee_rogue_build_and_tactics/ — Twin Feint and Nimble
 *     Dodge as the thief's turn.
 *   - Tarondor's Guide to the (Remastered) Rogue, Paizo forums — https://paizo.com/threads/rzs5hh0c
 *   - Avenger: Paizo forum threads https://paizo.com/threads/rzs43aj7 and https://paizo.com/threads/rzs67ktu — the
 *     racket is worth taking for a big favored weapon ("a d12 two-hander is better than a normal rogue if the enemy
 *     lives long enough"); dissent: with an agile favored weapon it is only an action tax.
 *
 * Majority picks, with the dissent noted:
 *
 *   thief       Nimble Dodge · Unbalancing Blow · Poison Weapon · Gang Up · Opportune Backstab · Precise Debilitations ·
 *               Bloody Debilitation · Instant Opening · Dispelling Slice · Implausible Infiltration · Hidden Paragon.
 *               Dissent: RPGBOT's Dread Striker at 4 needs a fear source the thief (and the Reference party) lacks;
 *               Reddit's Twin Feint at 1 (a Slot alternative); RPGBOT's Tactical Entry at 8 (positioning, Unmodelled).
 *   ruffian     You're Next · Brutal Beating · Dread Striker · Gang Up · Opportune Backstab · Vicious Debilitations ·
 *               Bloody · Instant Opening · the same 16–20. Dissent: RPGBOT's Head Stomp at 4.
 *   scoundrel   You're Next · Distracting Feint · Dread Striker · Gang Up · Opportune Backstab · Tactical Debilitations ·
 *               Bloody · Instant Opening · the same 16–20. Dissent: Nimble Dodge or Overextending Feint at 1.
 *   mastermind  Nimble Dodge · Clever Gambit · Poison Weapon · Analyze Weakness · Opportune Backstab · Methodical
 *               Debilitations · Bloody · Instant Opening · the same 16–20.
 *   avenger     You're Next · Avenger Dedication (the racket forces it at 2nd) · Dread Striker · Gang Up · Opportune
 *               Backstab · Heartless Debilitations · Bloody · Instant Opening · the same 16–20. A Strength avenger of
 *               Gorum (`deities/…gorum.json`: greatsword) in a breastplate, Hunting Prey to sneak attack with it.
 *
 * ## Numbers, from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) and the Paizo snapshot
 *
 *   class-features/sneak-attack.json   1d6 precision against an off-guard target with an agile or finesse melee
 *                                      weapon (or a ranged one); 2d6 at 5, 3d6 at 11, 4d6 at 17.
 *   class-features/surprise-attack.json first round: creatures that haven't acted are off-guard to you (the rogue
 *                                      is taken to roll Stealth for initiative). The avenger does not have it.
 *   class-features/deny-advantage.json not off-guard to flanking creatures of your level or lower.
 *   class-features/thief.json          Dexterity instead of Strength to melee damage with a finesse weapon.
 *   class-features/ruffian.json        Sneak attack with any simple weapon up to d8 or martial up to d6; critical
 *                                      specialization with those against an off-guard target; medium armor.
 *   class-features/scoundrel.json      A successful Feint: off-guard to your melee attacks until the end of your next
 *                                      turn; a critical success, to everyone's.
 *   class-features/mastermind.json     Recall Knowledge identifies: off-guard to your attacks until the start of your
 *                                      next turn; a critical success, for 1 minute.
 *   class-features/avenger.json        Hunt Prey; sneak attack against your prey with your deity's favored weapon;
 *                                      critical specialization with it against an off-guard target; medium armor.
 *   class-features/weapon-tricks.json  (5) critical specialization with agile or finesse weapons against off-guard.
 *   actions/class/rogue/debilitating-strike.json  (9) on a hit against an off-guard target: enfeebled 1 (or −10 feet
 *                                      Speed) until the end of your next turn; feats add options (below).
 *   class-features/double-debilitation.json       (15) two debilitations at once.
 *   actions/class/rogue/master-strike.json        (19) Fortitude against class DC, incapacitation: success
 *                                      enfeebled 2, failure paralyzed 4 rounds, critical failure killed.
 *   actions/skill/{feint,demoralize,trip,recall-knowledge}.json, src/module/dc.ts (DCs by level).
 *
 * Class feats played (`feats/class/rogue/level-N/*.json`): Nimble Dodge, Twin Feint, Tumble Behind, You're Next (1);
 * Brutal Beating, Unbalancing Blow, Distracting Feint, Underhanded Assault (2); Dread Striker, Poison Weapon, The
 * Harder They Fall (4); Analyze Weakness, Gang Up, Sly Disarm, Twist the Knife (6); Improved Poison Weapon, Nimble
 * Roll, Opportune Backstab, Sidestep, Sly Striker (8); Heartless, Precise, Tactical, Vicious Debilitations, Nimble
 * Strike (10); Bloody and Critical Debilitation, Preparation (12); Defensive Roll, Instant Opening, Leave an Opening
 * (14); Impossible Striker (20). Everything else is marked Inert or Unmodelled in `meta.marks`, with its reason.
 *
 * Proficiencies, save adjustments (Evasive Reflexes, Rogue Resilience, …) and weapon specialization come from the
 * Paizo snapshot through `chassisFor`. Weapons: rapier (d6, deadly d8, finesse) for the Dexterity rackets with a
 * shortsword (d6, agile, finesse) in the off hand when Twin Feint is taken; pick (martial d6, fatal d10) for the
 * ruffian; greatsword (d12, versatile P) for the avenger.
 *
 * "Off-guard to you" (a Feint, Recall Knowledge, Surprise Attack, Dread Striker, Instant Opening) is a per-attacker
 * condition the engine does not have: it is kept in the rogue's memory and laid on the target as an off-guard effect
 * only for the length of the rogue's own Strikes (and the policy's look at them), so allies never benefit from it.
 *
 * Approximations: a debilitation is chosen by a rough worth (precise dice, bleed, weakness, a condition's value);
 * Vicious Debilitations' weakness 5 applies to every physical Strike; Heartless's weakness option is not offered;
 * Methodical Debilitations, the −10-foot Speed option, Nimble Roll's 10-foot Stride and Sly Disarm's dropped weapon
 * (an action lost, as slowed 1) are approximated or left out as the marks say.
 */
import { at, attribute, weaponStrike } from "../chassis.mjs";
import { counteractBest, counteractValue } from "../bestiary.mjs";
import { addCondition, addEffect, modifiersOn } from "../rules/conditions.mjs";
import { DOMAINS, stack, touching } from "../rules/modifiers.mjs";
import { degreeDistribution } from "../rules/degree.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { dealDamage, flankers, saveAction, strike as strikeAction } from "../engine/actions.mjs";
import { saveEV } from "../engine/ev.mjs";
import { fileCredits, resolveRoll } from "../engine/resolve.mjs";
import { coverBetween, inFog, moveToward } from "../engine/grid.mjs";
import { distance, foesOf, isRanged, isUp, reachOf, saveOf, withinReach } from "../engine/state.mjs";
import { effectValue, pressureOn, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { paizoItem } from "../catalogue.mjs";
import { chassisFor, classData, featureLevel, primarySkill, saveAdjustmentsAt, secondarySkill, skillModifier } from "./paizo.mjs";
import { TWIN_DISTRACTION, extraActions, extraPlugin, slipAway } from "./rogue/extras.mjs";

/* ------------------------------------------------------------------------------------------------ */
/*  The Default lines, the Slots, the Catalogue                                                     */
/* ------------------------------------------------------------------------------------------------ */

// Re-picked from the Swaps for Band v4 (#207): 12 Tactical Entry and 16 Spring from the Shadows, over Bloody Debilitation and Dispelling Slice; the avenger's 10 Inspired Stratagem.
const HIGH = { 12: "tactical-entry", 16: "spring-from-the-shadows", 18: "implausible-infiltration", 20: "hidden-paragon" };

/** Each racket's Default line: slot level → class feat. */
const LINES = {
    thief: { 1: "nimble-dodge", 2: "unbalancing-blow", 4: "poison-weapon", 6: "gang-up", 8: "opportune-backstab", 10: "precise-debilitations", 14: "instant-opening", ...HIGH },
    ruffian: { 1: "youre-next", 2: "brutal-beating", 4: "dread-striker", 6: "gang-up", 8: "opportune-backstab", 10: "vicious-debilitations", 14: "instant-opening", ...HIGH },
    scoundrel: { 1: "youre-next", 2: "distracting-feint", 4: "dread-striker", 6: "gang-up", 8: "opportune-backstab", 10: "tactical-debilitations", 14: "instant-opening", ...HIGH },
    mastermind: { 1: "nimble-dodge", 2: "clever-gambit", 4: "poison-weapon", 6: "analyze-weakness", 8: "opportune-backstab", 10: "methodical-debilitations", 14: "instant-opening", ...HIGH },
    avenger: { 1: "youre-next", 2: "avenger-dedication", 4: "dread-striker", 6: "gang-up", 8: "opportune-backstab", 10: "inspired-stratagem", 14: "instant-opening", ...HIGH },
};

/** Class feats this spec plays, by the Slot they first fit. */
const PLAYED = {
    1: ["nimble-dodge", "youre-next", "twin-feint", "tumble-behind-rogue", "overextending-feint"],
    2: ["unbalancing-blow", "brutal-beating", "distracting-feint", "underhanded-assault", "clever-gambit", "mobility", "strong-arm", "quick-draw"],
    4: ["poison-weapon", "dread-striker", "the-harder-they-fall", "head-stomp", "predictable", "reactive-pursuit", "sabotage", "twin-distraction", "haft-striker-stance", "scouts-warning"],
    6: ["gang-up", "analyze-weakness", "sly-disarm", "twist-the-knife", "skirmish-strike", "far-throw", "shove-down", "watch-your-back"],
    8: ["opportune-backstab", "improved-poison-weapon", "nimble-roll", "sidestep", "sly-striker", "tactical-entry", "blind-fight", "bullseye", "inspired-stratagem", "ricochet-stance-rogue", "sawtooth-grapple"],
    10: ["precise-debilitations", "heartless-debilitations", "nimble-strike", "tactical-debilitations", "vicious-debilitations", "methodical-debilitations", "sneak-adept", "haft-beatdown"],
    12: ["bloody-debilitation", "critical-debilitation", "preparation", "spring-from-the-shadows", "fantastic-leap", "felling-shot", "ricochet-feint", "reactive-interference"],
    14: ["instant-opening", "defensive-roll", "leave-an-opening", "stay-down"],
    16: ["dispelling-slice", "perfect-distraction", "swift-elusion", "cognitive-loophole"],
    18: ["powerful-sneak", "sanguine-evasion", "tricksters-ace"],
    20: ["impossible-striker", "hidden-paragon", "reactive-distraction"],
};

/** Class features the code plays (the chassis plays the proficiency ones from the snapshot). */
const FEATURES = [
    "rogues-racket", "sneak-attack", "surprise-attack", "deny-advantage", "weapon-tricks", "debilitating-strike", "double-debilitation", "master-strike",
    "thief", "ruffian", "scoundrel", "mastermind", "avenger",
    "weapon-specialization", "perception-mastery", "rogue-expertise", "master-tricks", "light-armor-expertise", "perception-legend",
    "greater-weapon-specialization", "light-armor-mastery",
];

const WEAPON_SLOT = ["racket-weapon", "starknives", "shortbow", "polearm"];

const inert = (reason) => ({ status: "inert", reason });
const unmodelled = (reason) => ({ status: "unmodelled", reason });

const MARKS = {
    "eldritch-trickster": unmodelled("legacy racket (not remaster); not one of the Subclasses"),
    "plant-evidence": inert("planting an item; nothing in a fight"),
    "trap-finder": inert("traps; no benchmark encounter has one"),
        mug: inert("the Steal changes nothing in a fight; the Strike is an ordinary one"),
    "scoundrels-surprise": inert("needs a disguise kept up before the fight"),
    "anticipate-ambush": inert("an exploration activity"),
    "fog-cloak": inert("mist or fog: no one in the party raises any"),
    "light-step": inert("difficult ground: neither side lays any against the rogue"),
    "delay-trap": inert("traps; no benchmark encounter has one"),
    "predictive-purchase-rogue": inert("buying items; nothing in a fight"),
    "swipe-souvenir": inert("a Steal when escaping a grab; nothing in a fight"),
    "sense-the-unseen": unmodelled("no creature hides until the Roster uses Stealth (#209)"),
    "blank-slate": inert("detection and scrying; nothing in a fight"),
    "cloud-step": inert("Stride over water or air; nothing in the benchmark's fights"),
    "cutthroat-grapple": unmodelled("answers an Escape, which the engine has nobody attempt"),
    "reconstruct-the-scene": inert("an investigation activity"),
    "implausible-infiltration": inert("moving through walls; nothing in the benchmark's fights"),
    "implausible-purchase-rogue": inert("buying items; nothing in a fight"),
};

export const meta = {
    id: "rogue",
    catalogue: { class: "rogue" },
    name: "Rogue",
    subclasses: ["thief", "ruffian", "scoundrel", "mastermind", "avenger"],
    defaultSubclass: "ruffian",
    // The thief's default first, then every feat the spec plays of that level.
    // Slot 0 is the weapon: the racket's own, thrown starknives, a shortbow (the Dexterity rackets), or a polearm for its haft (the Strength ones).
    slots: { 0: WEAPON_SLOT, ...Object.fromEntries(Object.entries(PLAYED).map(([l, list]) => {
        const def = LINES.thief[l];
        return [l, [def, ...list.filter((s) => s !== def)]];
    })) },
    handles: [...FEATURES, ...Object.values(PLAYED).flat()],
    marks: MARKS,
    partial: {
        "sneak-adept": "on Perfect Distraction's Sneak and Underhanded Assault's",
        "quick-draw": "for thrown starknives: each is drawn with the throw",
        "ricochet-feint": "for a scoundrel, whose Feint opens the foe to its melee attacks",
        "sawtooth-grapple": "two sawtooth sabers at the rank of its martial weapons",
        "twin-distraction": "stupefied's flat check to cast is not played",
        "methodical-debilitations": "the flanking one; its other, against a raised shield or cover, has nothing to take away",
        "scouts-warning": "+1, without the Scout exploration activity",
        "cognitive-loophole": "the effect set aside is read as ended",
        "sanguine-evasion": "the mist lasts the moment it takes to drift off, and an action to take shape again",
        "tricksters-ace": "a 4th-rank Heal, as the rogue falls under a third of its Hit Points",
        "hidden-paragon": "with Perfect Distraction, or cover to Hide behind",
        "reactive-distraction": "only where there is cover or concealment to end in",
        "clever-gambit": "used when its turn is done, to make the foe come after it",
        sabotage: "bows and crossbows, at thin wood's Hardness 5 and Broken Threshold 10",
        "felling-shot": "the creature falls prone; its flight matters to nothing else here",
        "haft-striker-stance": "the haft does not serve feats that ask for two weapons, Twin Feint aside",
    },
};

/* ------------------------------------------------------------------------------------------------ */
/*  Builds                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

/** src/module/dc.ts `dcByLevel`: the DC to identify a creature of a level (common rarity). */
const DC_BY_LEVEL = [13, 14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
const levelDC = (level) => DC_BY_LEVEL[Math.max(-1, Math.min(25, level)) + 1];

/** Armor a rogue can wear, from equipment/*.json: AC bonus and Dexterity cap. */
const LIGHT = [
    { name: "explorer's clothing", category: "unarmored", item: 0, dexCap: 5 },
    { name: "leather armor", category: "light", item: 1, dexCap: 4 },
    { name: "studded leather armor", category: "light", item: 2, dexCap: 3 },
];
const MEDIUM = [
    { name: "hide armor", category: "medium", item: 3, dexCap: 2 },
    { name: "breastplate", category: "medium", item: 4, dexCap: 1 },
];

/** The armor that gives the most AC at this Dexterity (ties go to the lighter). */
function bestArmor(options, dex) {
    return options.reduce((b, o) => (o.item + Math.min(dex, o.dexCap) > b.item + Math.min(dex, b.dexCap) ? o : b));
}

/** Each racket's build: attributes by tier, weapon, armor list, and the skills it raises. */
const RACKETS = {
    thief: {
        attributes: { dex: "key", con: "mid", wis: "low", str: "dump", int: "dump", cha: "low" },
        key: "dex", weapon: "rapier", damageAttribute: "dex", armor: LIGHT,
    },
    scoundrel: {
        attributes: { dex: "key", cha: "high", con: "mid", wis: "low", str: "dump", int: "dump" },
        key: "dex", weapon: "rapier", damageAttribute: "str", armor: LIGHT, intimidation: "secondary",
    },
    mastermind: {
        attributes: { dex: "key", int: "high", con: "mid", wis: "low", str: "dump", cha: "dump" },
        key: "dex", weapon: "rapier", damageAttribute: "str", armor: LIGHT,
    },
    ruffian: {
        attributes: { str: "key", dex: "mid", con: "mid", wis: "low", cha: "low", int: "dump" },
        key: "str", weapon: "pick", damageAttribute: "str", armor: [...LIGHT, ...MEDIUM], intimidation: "primary", trip: true,
    },
    avenger: {
        attributes: { str: "key", dex: "low", con: "mid", wis: "low", cha: "mid", int: "dump" },
        key: "str", weapon: "greatsword", damageAttribute: "str", armor: [...LIGHT, ...MEDIUM], intimidation: "primary",
    },
};

const WEAPONS = {
    // equipment/rapier.json: martial, 1d6 piercing, deadly d8, disarm, finesse; sword group.
    rapier: { id: "rapier", die: "d6", type: "piercing", traits: ["deadly-d8", "disarm", "finesse"], group: "sword" },
    // equipment/shortsword.json: martial, 1d6 piercing, agile, finesse, versatile S; sword group.
    shortsword: { id: "shortsword", die: "d6", type: "piercing", traits: ["agile", "finesse", "versatile-s"], group: "sword" },
    // equipment/pick.json: martial, 1d6 piercing, fatal d10; pick group (crit spec: +2 damage per weapon die).
    pick: { id: "pick", die: "d6", type: "piercing", traits: ["fatal-d10"], group: "pick" },
    // equipment/greatsword.json: martial, 1d12 slashing, versatile P; sword group. Gorum's favored weapon.
    // equipment/{starknife,sawtooth-saber,longspear,glaive,shortbow}.json. The glaive is Shelyn's favored weapon, for an avenger.
    starknife: { id: "starknife", die: "d4", type: "piercing", traits: ["agile", "deadly-d6", "finesse", "thrown-20", "versatile-s"], group: "knife" },
    "sawtooth-saber": { id: "sawtooth-saber", die: "d6", type: "slashing", traits: ["agile", "finesse", "twin"], group: "sword" },
    longspear: { id: "longspear", die: "d8", type: "piercing", traits: ["reach", "two-hand"], reach: 10, group: "spear" },
    glaive: { id: "glaive", die: "d8", type: "slashing", traits: ["deadly-d8", "forceful", "reach", "two-hand"], reach: 10, group: "polearm" },
    shortbow: { id: "shortbow", die: "d6", type: "piercing", traits: ["deadly-d10", "ranged"], range: 60, group: "bow" },
    greatsword: { id: "greatsword", die: "d12", type: "slashing", traits: ["versatile-p", "two-hand"], group: "sword" },
};

/** The Build's class feats at a level: the racket's line, each Slot replaced by its pick. */
function featsAt(racket, level, picks) {
    const out = new Set();
    for (const [slot, def] of Object.entries(LINES[racket])) {
        if (Number(slot) > level) continue;
        const pick = picks[slot] ?? def;
        if (pick && pick !== "none") out.add(pick);
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Off-guard to the rogue alone                                                                    */
/* ------------------------------------------------------------------------------------------------ */

const MARK = "rogue-off-guard";

function mem(owner) {
    return (owner.memory.rogue ??= freshMemory());
}

function freshMemory() {
    return {
        marks: new Map(), rkBlocked: new WeakSet(), identified: new WeakSet(), acted: new WeakSet(), demoralized: new WeakSet(),
        prey: null, analyzed: null, poisoned: false, lastSneak: null, extraReactions: 0, defensiveRoll: false,
        inTurn: false, preparedRound: -1, masterStruck: new WeakSet(),
        watched: new WeakSet(), overextended: null, predicted: null, ricochet: false, bullseye: false, haft: false, decoy: undefined,
    };
}

/** How long a mark holds, to keep the longer of two. */
const durability = (m) => (m.phase === null ? 99 : m.turns * 2 + (m.phase === "end" ? 1 : 0) - (m.once ? 10 : 0));

/** Record that `target` is off-guard to the rogue. `phase`/`turns` count the rogue's own turns; `phase: null` lasts the fight; `once` ends with the next attack. */
function mark(owner, target, { meleeOnly = false, phase = null, turns = 0, once = false }) {
    const fresh = { meleeOnly, phase, turns, once };
    const held = mem(owner).marks.get(target);
    if (held && durability(held) > durability(fresh)) return;
    mem(owner).marks.set(target, fresh);
}

/** "Until the end of your next turn", from inside or outside the rogue's own turn. */
const untilEndOfNext = (owner) => (mem(owner).inTurn ? 2 : 1);

function layMark(owner, target) {
    if (target.effects.some((e) => e.slug === MARK && e.source === owner.id)) return false;
    addEffect(target, { slug: MARK, feature: "off-guard to the rogue", modifiers: [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }] }, owner.id);
    return true;
}

function liftMark(owner, target) {
    target.effects = target.effects.filter((e) => !(e.slug === MARK && e.source === owner.id));
}

function tickMarks(owner, phase) {
    for (const [target, m] of mem(owner).marks) {
        if (m.phase === phase && --m.turns <= 0) mem(owner).marks.delete(target);
    }
}

/* ------------------------------------------------------------------------------------------------ */
/*  The rogue: one closure per Build, so every helper reads the same configuration                   */
/* ------------------------------------------------------------------------------------------------ */

function makeRogue(cfg) {
    const { level, racket, feats, weapon, sneakDice, strikingDice, skills } = cfg;
    const has = (slug) => feats.has(slug);
    const tricks = level >= (featureLevel("rogue", /^Weapon Tricks/) ?? 5);
    const debilitating = level >= (featureLevel("rogue", /^Debilitating Strike/) ?? 9);
    const double = level >= (featureLevel("rogue", /^Double Debilitation/) ?? 15);
    const master = level >= (featureLevel("rogue", /^Master Strike/) ?? 19);
    const surprise = racket !== "avenger";
    const sneakAvg = 3.5 * sneakDice;

    /** Whether this rogue's Strike with `action` can deal sneak attack to `target` at all. */
    const sneakEligible = (owner, action, target) => racket !== "avenger" || target === mem(owner).prey || action.offhand;

    /** Critical specialization against an off-guard target: the ruffian's and avenger's weapon from 1st, agile or finesse from Weapon Tricks. */
    const critSpecWith = (action) => {
        if (action.offhand) return tricks;
        if (racket === "ruffian" || racket === "avenger") return true;
        return tricks && action.traits.some((t) => t === "agile" || t === "finesse");
    };

    /** Off-guard to the rogue for reasons it carries: its marks, Surprise Attack, Dread Striker, Gang Up. */
    const markApplies = (fight, owner, target, action) => {
        const m = mem(owner).marks.get(target);
        if (m && !(m.meleeOnly && isRanged(action))) return true;
        if (surprise && fight.round === 1 && !mem(owner).acted.has(target)) return true;
        if (mem(owner).hidden?.has(target)) return true;
        if (has("dread-striker") && target.conditions.has("frightened")) return true;
        if (has("gang-up") && !isRanged(action) && withinReach(owner, target, reachOf(owner))
            && fight.combatants.some((a) => a !== owner && a.side === owner.side && isUp(a) && reachOf(a) > 0 && withinReach(a, target, reachOf(a)))) return true;
        return false;
    };

    /** Whether `target` counts as off-guard to this Strike: flanked (melee), any off-guard on it, or the rogue's own reasons. */
    const offGuardTo = (fight, owner, target, action) => {
        if (markApplies(fight, owner, target, action)) return true;
        if (!isRanged(action) && flankers(fight, owner, target).length) return true;
        return modifiersOn(target).some((m) => m.slug === "off-guard" && m.domains.includes("ac"));
    };

    /** The Strike as rolled against `target`: sneak attack eligibility, Sly / Impossible Striker, Precise Debilitations, Analyze Weakness, poison. */
    const adjust = (fight, owner, action, target) => {
        if (action.kind !== "strike" || !target) return action;
        const m = mem(owner);
        let extra = action.extra ?? [];
        const eligible = sneakEligible(owner, action, target);
        if (!eligible) extra = extra.filter((e) => !e.sneak);
        const add = (inst) => { extra = [...extra, inst]; };
        if (eligible && (has("sly-striker") || has("impossible-striker")) && !offGuardTo(fight, owner, target, action)) {
            if (has("impossible-striker")) add({ formula: `${sneakDice}d6`, type: action.type, precision: true });
            else add({ formula: level >= 14 && sneakDice >= 3 ? "2d6" : "1d6", type: action.type, precision: true });
        }
        if (target.effects.some((e) => e.slug === "rogue-debil-precise" && e.source === owner.id)) add({ formula: "2d6", type: action.type, precision: true });
        if (eligible && m.analyzed?.target === target) add({ formula: `${at({ 6: 2, 11: 3, 17: 4 }, level)}d6`, type: action.type, precision: true, when: "off-guard" });
        if (m.poisoned && !isRanged(action)) add({ formula: has("improved-poison-weapon") ? "2d4" : "1d4", type: "poison" });
        const aimed = m.bullseye && action.thrown ? { attack: action.attack + 1, ignoresConcealed: true, ignoresCover: true } : null;
        return extra === (action.extra ?? []) && !aimed ? action : { ...action, extra, ...aimed };
    };

    /** Whether a Strike can be made as things stand: a throw by what it costs to have a knife in hand, the haft in its stance. */
    const ready = (owner, action) => {
        const m = mem(owner);
        if (action.throwAs) return action.throwAs === (m.ricochet || has("quick-draw") ? "ready" : "drawn");
        return !action.haft || m.haft;
    };

    /** Run `fn` with the rogue's mark laid on `target`, as it would be during the rogue's Strike. */
    const withMark = (fight, owner, target, action, fn, force = false) => {
        const laid = (force || markApplies(fight, owner, target, action)) && layMark(owner, target);
        try {
            return fn();
        } finally {
            if (laid) liftMark(owner, target);
        }
    };

    /** The policy's worth of one of the rogue's Strikes against `target` at a MAP, as it would be rolled. */
    const strikeScore = (fight, owner, action, target, attacksMade, actionsLeft = 3, force = false) =>
        // A melee Strike at a foe out of reach is worth nothing now: the Stride to reach it is another action.
        !ready(owner, action) || (!isRanged(action) && !withinReach(owner, target, action.reach ?? 5)) ? 0 : withMark(fight, owner, target, action, () => scoreOf(fight, owner, { action: adjust(fight, owner, action, target), targets: [target] }, { attacksMade, actionsLeft }), force);

    /** A Strike outside the engine's own executor (a reaction, a feat's two Strikes): adjusted and marked like any other. */
    const rogueStrike = (fight, owner, action, target, { reaction = false, force = false } = {}) => {
        if (!isUp(owner) || !isUp(target)) return null;
        const a = adjust(fight, owner, action, target);
        const laid = (force || markApplies(fight, owner, target, a)) && layMark(owner, target);
        mem(owner).striking = a;
        try {
            return strikeAction(fight, owner, { action: a, targets: [target] }, reaction ? { attacksMade: 0, reaction: true } : {});
        } finally {
            if (laid) liftMark(owner, target);
            consumeOnce(owner, target);
        }
    };

    const consumeOnce = (owner, target) => {
        const m = mem(owner).marks.get(target);
        if (m?.once) mem(owner).marks.delete(target);
    };

    /** What it is worth to make `target` off-guard to the rogue: the Strikes left this turn (up to two) and two next turn. */
    const markGain = (fight, owner, strikes, target, attacksMade, actionsLeft, { nextTurn = true, thisTurn = 2, nextWeight = 1 } = {}) => {
        const best = (am, force) => Math.max(0, ...strikes.map((s) => strikeScore(fight, owner, s, target, am, 3, force)));
        const gain = (am) => Math.max(0, best(am, true) - best(am, false));
        let total = 0;
        for (let i = 0; i < Math.min(thisTurn, actionsLeft); i++) total += gain(attacksMade + i);
        if (nextTurn) total += nextWeight * (gain(0) + gain(1));
        return total;
    };

    /** A reaction, if one is left: the turn's own, then Preparation's extra. */
    const useReaction = (owner) => {
        if (!owner.reactionUsed) {
            owner.reactionUsed = true;
            return true;
        }
        if (mem(owner).extraReactions > 0) {
            mem(owner).extraReactions -= 1;
            return true;
        }
        return false;
    };
    const reactionLeft = (owner) => !owner.reactionUsed || mem(owner).extraReactions > 0;

    return { has, ready, mem, odds, rollSkill, tricks, debilitating, double, master, surprise, sneakAvg, sneakEligible, critSpecWith, markApplies, offGuardTo, adjust, withMark, strikeScore, rogueStrike, consumeOnce, markGain, useReaction, reactionLeft, level, racket, weapon, sneakDice, strikingDice, skills };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Checks                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

/** A skill check's degree odds against a DC, read the same way the roll will be. */
function odds(actor, skill, base, dcOwner, dcBase, dcDomains, extra = 0) {
    const modifier = base + extra + stack(touching(modifiersOn(actor), DOMAINS.skill(skill))).total;
    const dc = dcBase + (dcOwner ? stack(touching(modifiersOn(dcOwner), dcDomains)).total : 0);
    return degreeDistribution(modifier, dc);
}

function rollSkill(fight, actor, { skill, base, target, dcBase, dcDomains, rollExtra = [], action }) {
    const result = resolveRoll(fight, {
        actor, kind: "check",
        roller: actor, rollBase: base, rollDomains: DOMAINS.skill(skill), rollExtra,
        dcOwner: target, dcBase, dcDomains, dcExtra: [],
    });
    fileCredits(fight, actor, result);
    fight.emit("check", { actor, target, action, degree: result.degree });
    return result;
}

const PERCEPTION_DC = ["perception", "dc", "all"];
const perceptionDC = (t) => 10 + (t.spec.perception ?? 0);
const saveDC = (t, save) => 10 + saveOf(t, save);

/* ------------------------------------------------------------------------------------------------ */
/*  Actions                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

function feintAction(R, strikes) {
    return {
        id: "feint", kind: "custom", cost: 1, traits: ["mental"],
        // ricochet-feint.json (12th): in Ricochet Stance, within the thrown weapon's first range increment.
        candidates: (fight, actor) => foesOf(fight, actor)
            .filter((f) => withinReach(actor, f, reachOf(actor)) || (R.has("ricochet-feint") && mem(actor).ricochet && distance(actor, f) <= (strikes.find((s) => s.thrown)?.range ?? 0)))
            .filter((f) => { const m = mem(actor).marks.get(f); return !m || m.once || (m.phase === "end" && m.turns < 2); })
            .map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => {
            const target = cand.targets[0];
            const p = odds(actor, "deception", R.skills.deception, target, perceptionDC(target), PERCEPTION_DC);
            const own = R.markGain(fight, actor, strikes, target, state.attacksMade, state.actionsLeft - 1);
            const everyone = effectValue(fight, actor, target, { type: "condition", slug: "off-guard", duration: { turns: 2 } });
            const distract = R.has("distracting-feint") ? 1 : 0;
            return (p[2] + p[3]) * (own + distract) + p[3] * everyone;
        },
        run: (fight, actor, choice) => {
            const target = choice.targets[0];
            const r = rollSkill(fight, actor, { skill: "deception", base: R.skills.deception, target, dcBase: perceptionDC(target), dcDomains: PERCEPTION_DC, action: choice.action });
            const turns = untilEndOfNext(actor);
            if (r.degree >= 2) {
                mark(actor, target, { meleeOnly: true, phase: "end", turns });
                if (R.has("distracting-feint")) {
                    addEffect(target, { slug: "distracting-feint", feature: "distracting-feint", modifiers: [{ domains: ["reflex", "perception"], value: -2, type: "circumstance" }], expiry: { of: actor.id, phase: "end", turns } }, actor.id);
                }
            }
            if (r.degree === 3) addCondition(target, { slug: "off-guard", source: actor.id, expiry: { of: actor.id, phase: "end", turns }, feature: "feint" });
            if (r.degree === 0) addCondition(actor, { slug: "off-guard", source: target.id, expiry: { of: actor.id, phase: "end", turns } });
        },
    };
}

function recallKnowledgeAction(R, strikes) {
    return {
        id: "recall-knowledge", kind: "custom", cost: 1, traits: ["concentrate", "secret"],
        candidates: (fight, actor) => foesOf(fight, actor)
            .filter((f) => distance(actor, f) <= 60 && !mem(actor).rkBlocked.has(f))
            .filter((f) => { const m = mem(actor).marks.get(f); return !m || m.phase !== null; })
            .map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => {
            const target = cand.targets[0];
            const p = odds(actor, "society", R.skills.society, null, levelDC(target.level), []);
            const thisTurn = R.markGain(fight, actor, strikes, target, state.attacksMade, state.actionsLeft - 1, { nextTurn: false });
            const restOfFight = thisTurn + 2 * R.markGain(fight, actor, strikes, target, 0, 0);
            return p[2] * thisTurn + p[3] * restOfFight;
        },
        run: (fight, actor, choice) => {
            const target = choice.targets[0];
            const r = rollSkill(fight, actor, { skill: "society", base: R.skills.society, target: null, dcBase: levelDC(target.level), dcDomains: [], action: choice.action });
            if (r.degree === 3) mark(actor, target, { phase: null });
            else if (r.degree === 2) mark(actor, target, { phase: "start", turns: 1 });
            if (r.degree >= 2) mem(actor).identified.add(target);
            else mem(actor).rkBlocked.add(target); // a failed Recall Knowledge can't be retried on the same creature
        },
    };
}

/** Demoralize, which feeds Dread Striker: frightened is off-guard to the rogue. */
function demoralizeAction(R, strikes) {
    const DC = DOMAINS.saveDC("will");
    return {
        id: "demoralize", kind: "custom", cost: 1, traits: ["auditory", "concentrate", "emotion", "fear", "mental"],
        candidates: (fight, actor) => foesOf(fight, actor)
            .filter((f) => distance(actor, f) <= 30 && !mem(actor).demoralized.has(f) && !f.conditions.has("frightened"))
            .map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const p = odds(actor, "intimidation", R.skills.intimidation, t, saveDC(t, "will"), DC, mem(actor).watched.has(t) ? 2 : 0);
            const scare = (v) => effectValue(fight, actor, t, { type: "condition", slug: "frightened", value: v });
            const dread = R.has("dread-striker") && !R.markApplies(fight, actor, t, strikes[0])
                ? R.markGain(fight, actor, strikes, t, state.attacksMade, state.actionsLeft - 1, { nextTurn: false }) : 0;
            return p[2] * (scare(1) + dread) + p[3] * (scare(2) + dread);
        },
        run: (fight, actor, choice) => demoralize(fight, actor, R, choice.targets[0], 0, choice.action),
    };
}

function demoralize(fight, actor, R, target, bonus, action = { id: "demoralize" }) {
    mem(actor).demoralized.add(target);
    const rollExtra = bonus ? [{ slug: "youre-next", value: bonus, type: "circumstance", source: null, domains: [] }] : [];
    // Watch Your Back: −2 to the target's Will against fear.
    if (mem(actor).watched.has(target)) rollExtra.push({ slug: "watch-your-back", value: 2, type: "untyped", source: null, domains: [] });
    const r = rollSkill(fight, actor, { skill: "intimidation", base: R.skills.intimidation, target, dcBase: saveDC(target, "will"), dcDomains: DOMAINS.saveDC("will"), rollExtra, action });
    if (r.degree >= 2) addCondition(target, { slug: "frightened", value: r.degree === 3 ? 2 : 1, source: actor.id, feature: action.id });
}

/** Trip (the ruffian's), with The Harder They Fall's damage against an off-guard foe. */
function tripAction(R, strikes) {
    const DC = DOMAINS.saveDC("reflex");
    const damageOf = (fight, actor, t, degree) => {
        if (degree < 2) return null;
        if (!R.has("the-harder-they-fall")) return degree === 3 ? "1d6" : null;
        if (!R.offGuardTo(fight, actor, t, strikes[0])) return degree === 3 ? "1d6" : null;
        return degree === 3 ? `1d6+${R.sneakDice}d6` : "1d6";
    };
    return {
        id: "trip", kind: "custom", cost: 1, traits: ["attack"],
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => withinReach(actor, f, reachOf(actor)) && !f.conditions.has("prone")).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const map = state.attacksMade === 0 ? 0 : state.attacksMade === 1 ? -5 : -10;
            const p = odds(actor, "athletics", R.skills.athletics, t, saveDC(t, "reflex"), DC, map);
            const prone = effectValue(fight, actor, t, { type: "condition", slug: "prone" });
            const avg = (deg) => { const f = damageOf(fight, actor, t, deg); return f ? Math.min(t.hp, averageOf(f)) : 0; };
            return (p[2] + p[3]) * prone + p[2] * avg(2) + p[3] * avg(3) - p[0] * 0.5 * threatPerAction(fight, actor);
        },
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            const map = actor.attacksMade === 0 ? 0 : actor.attacksMade === 1 ? -5 : -10;
            const og = R.offGuardTo(fight, actor, t, strikes[0]);
            const rollExtra = map ? [{ slug: "map", value: map, type: "untyped", source: null, domains: [] }] : [];
            const r = rollSkill(fight, actor, { skill: "athletics", base: R.skills.athletics, target: t, dcBase: saveDC(t, "reflex"), dcDomains: DC, rollExtra, action: choice.action });
            actor.attacksMade += 1;
            if (r.degree >= 2) {
                addCondition(t, { slug: "prone", source: actor.id, feature: "trip" });
                const f = !R.has("the-harder-they-fall") || !og ? (r.degree === 3 ? "1d6" : null) : (r.degree === 3 ? `1d6+${R.sneakDice}d6` : "1d6");
                if (f) dealDamage(fight, { actor, target: t, byType: new Map([["bludgeoning", rollFormula(f, fight.rng)]]), feature: R.has("the-harder-they-fall") ? "the-harder-they-fall" : "trip" });
            }
            if (r.degree === 0) addCondition(actor, { slug: "prone" });
        },
    };
}

/** Hunt Prey (the avenger's): the prey is the one creature its favored weapon sneak attacks. */
function huntPreyAction(R, strikes) {
    const gain = (fight, actor, target, am, left) => {
        const m = mem(actor);
        const was = m.prey;
        const ev = () => Math.max(0, ...strikes.filter((s) => !s.offhand).map((s) => R.strikeScore(fight, actor, s, target, am, left)));
        try {
            m.prey = null;
            const without = ev();
            m.prey = target;
            return Math.max(0, ev() - without);
        } finally {
            m.prey = was;
        }
    };
    return {
        id: "hunt-prey", kind: "custom", cost: 1, traits: ["concentrate"],
        candidates: (fight, actor) => {
            const prey = mem(actor).prey;
            if (prey && isUp(prey)) return [];
            return foesOf(fight, actor).filter((f) => distance(actor, f) <= 60).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            let total = 0;
            for (let i = 0; i < Math.min(2, state.actionsLeft - 1); i++) total += gain(fight, actor, t, state.attacksMade + i, state.actionsLeft - 1 - i);
            return total + gain(fight, actor, t, 0, 3) + gain(fight, actor, t, 1, 2) + 0.5 * gain(fight, actor, t, 0, 3);
        },
        run: (fight, actor, choice) => { mem(actor).prey = choice.targets[0]; },
    };
}

/** Twin Feint: a Strike with each weapon; the target is off-guard to the second. */
function twinFeintAction(R, main, off) {
    return {
        id: "twin-feint", kind: "custom", cost: 2, traits: ["attack"], attacksCounted: 2,
        candidates: (fight, actor) => (R.ready(actor, off) ? foesOf(fight, actor).filter((f) => withinReach(actor, f, Math.min(main.reach ?? 5, off.reach ?? 5))).map((f) => ({ targets: [f] })) : []),
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            return R.strikeScore(fight, actor, main, t, state.attacksMade, state.actionsLeft) + R.strikeScore(fight, actor, off, t, state.attacksMade + 1, state.actionsLeft, true) + (R.has("twin-distraction") ? 0.1 * threatPerAction(fight, t) : 0);
        },
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            const first = R.rogueStrike(fight, actor, main, t);
            const second = R.rogueStrike(fight, actor, off, t, { force: true });
            if (R.has("twin-distraction") && first?.degree >= 2 && second?.degree >= 2 && isUp(t)) saveAction(fight, actor, { action: TWIN_DISTRACTION, targets: [t] });
        },
    };
}

/** A check that makes the target off-guard to the rogue's next attack this turn: Tumble Behind, Sly Disarm. */
function openingCheck({ id, skill, save, traits, cost = 1, range, attack = false, onSuccess, R, strikes }) {
    const DC = DOMAINS.saveDC(save);
    const mapOf = (n) => (!attack ? 0 : n === 0 ? 0 : n === 1 ? -5 : -10);
    return {
        id, kind: "custom", cost, traits,
        candidates: (fight, actor, state) => {
            if (state.actionsLeft < cost + 1) return [];
            return foesOf(fight, actor).filter((f) => distance(actor, f) <= range(actor) && !R.markApplies(fight, actor, f, strikes[0])).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const p = odds(actor, skill, R.skills[skill], t, saveDC(t, save), DC, mapOf(state.attacksMade));
            const am = state.attacksMade + (attack ? 1 : 0);
            const best = (force) => Math.max(0, ...strikes.map((s) => R.strikeScore(fight, actor, s, t, am, state.actionsLeft - cost, force)));
            return (p[2] + p[3]) * Math.max(0, best(true) - best(false)) + (onSuccess?.worth?.(fight, actor, t, p) ?? 0);
        },
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            if (!withinReach(actor, t, reachOf(actor))) moveToward(null, actor, t, 1000, 5);
            const m = mapOf(actor.attacksMade);
            const rollExtra = m ? [{ slug: "map", value: m, type: "untyped", source: null, domains: [] }] : [];
            const r = rollSkill(fight, actor, { skill, base: R.skills[skill], target: t, dcBase: saveDC(t, save), dcDomains: DC, rollExtra, action: choice.action });
            if (attack) actor.attacksMade += 1;
            if (r.degree >= 2) {
                mark(actor, t, { phase: "end", turns: 1, once: true });
                onSuccess?.apply?.(fight, actor, t, r.degree);
            }
        },
    };
}

/** Underhanded Assault: Sneak up to a foe beside an ally and Strike it as though hidden. */
function underhandedAction(R, strikes) {
    const main = strikes[0];
    const allyBeside = (fight, actor, f) => fight.combatants.some((a) => a !== actor && a.side === actor.side && isUp(a) && withinReach(a, f, Math.max(5, reachOf(a))));
    return {
        id: "underhanded-assault", kind: "custom", cost: 2, traits: ["move"],
        candidates: (fight, actor) => foesOf(fight, actor)
            .filter((f) => allyBeside(fight, actor, f) && distance(actor, f) - reachOf(actor) <= (actor.spec.speed ?? 25) / 2)
            .map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const p = odds(actor, "stealth", R.skills.stealth, t, perceptionDC(t), PERCEPTION_DC, -2);
            return (p[2] + p[3]) * R.strikeScore(fight, actor, main, t, state.attacksMade, state.actionsLeft - 2, true);
        },
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            if (!withinReach(actor, t, reachOf(actor))) moveToward(null, actor, t, 1000, reachOf(actor));
            const rollExtra = [{ slug: "underhanded", value: -2, type: "untyped", source: null, domains: [] }];
            const r = rollSkill(fight, actor, { skill: "stealth", base: R.skills.stealth, target: t, dcBase: perceptionDC(t), dcDomains: PERCEPTION_DC, rollExtra, action: choice.action });
            // Sneak Adept (10th): a failure is a success.
            if (r.degree >= (R.has("sneak-adept") ? 1 : 2)) R.rogueStrike(fight, actor, main, t, { force: true });
        },
    };
}

/** Analyze Weakness: the next sneak attack this turn against an identified creature deals more precision dice. */
function analyzeWeaknessAction(R, strikes) {
    return {
        id: "analyze-weakness", kind: "custom", cost: 1, traits: [],
        candidates: (fight, actor, state) => {
            if (state.actionsLeft < 2 || mem(actor).analyzed) return [];
            return foesOf(fight, actor).filter((f) => mem(actor).identified.has(f) && withinReach(actor, f, reachOf(actor))).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const m = mem(actor);
            const ev = () => Math.max(0, ...strikes.map((s) => R.strikeScore(fight, actor, s, t, state.attacksMade, state.actionsLeft - 1)));
            const without = ev();
            m.analyzed = { target: t };
            try {
                return Math.max(0, ev() - without);
            } finally {
                m.analyzed = null;
            }
        },
        run: (fight, actor, choice) => { mem(actor).analyzed = { target: choice.targets[0] }; },
    };
}

/** Twist the Knife: after a melee sneak attack, persistent bleed equal to the sneak attack dice. */
function twistAction(R) {
    return {
        id: "twist-the-knife", kind: "custom", cost: 1, traits: [],
        candidates: (fight, actor) => {
            const t = mem(actor).lastSneak;
            return t && isUp(t) ? [{ targets: [t] }] : [];
        },
        score: (fight, actor, cand) => effectValue(fight, actor, cand.targets[0], { type: "persistent", formula: String(R.sneakDice) }),
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            t.persistent = t.persistent.filter((p) => !(p.type === "bleed" && p.source === actor.id && p.feature === "twist-the-knife"));
            t.persistent.push({ formula: String(R.sneakDice), type: "bleed", source: actor.id, feature: "twist-the-knife" });
        },
    };
}

/** Instant Opening: off-guard to the rogue's attacks until the end of its next turn, no check. */
function instantOpeningAction(R, strikes) {
    return {
        id: "instant-opening", kind: "custom", cost: 1, traits: ["concentrate"],
        candidates: (fight, actor) => foesOf(fight, actor)
            .filter((f) => distance(actor, f) <= 30)
            .filter((f) => { const m = mem(actor).marks.get(f); return !m || m.once || (m.phase === "end" && m.turns < 2) || m.phase === "start"; })
            .map((f) => ({ targets: [f] })),
        // Next turn's half is discounted: the foe may be down, or off-guard by then from a flank or a debilitation.
        score: (fight, actor, cand, state) => R.markGain(fight, actor, strikes, cand.targets[0], state.attacksMade, state.actionsLeft - 1, { nextWeight: 0.4 }),
        run: (fight, actor, choice) => mark(actor, choice.targets[0], { phase: "end", turns: untilEndOfNext(actor) }),
    };
}

/** Poison Weapon: one more simple poison on the blade (one is applied before each fight). */
function poisonAction(R, strikes) {
    return {
        id: "poison-weapon", kind: "custom", cost: 1, traits: ["manipulate"],
        candidates: (fight, actor) => (mem(actor).poisoned || !foesOf(fight, actor).some((f) => withinReach(actor, f, reachOf(actor))) ? [] : [{ targets: [] }]),
        score: (fight, actor, cand, state) => {
            const t = foesOf(fight, actor).find((f) => withinReach(actor, f, reachOf(actor)));
            if (!t) return 0;
            const m = mem(actor);
            const ev = () => R.strikeScore(fight, actor, strikes[0], t, state.attacksMade, state.actionsLeft - 1);
            const without = ev();
            m.poisoned = true;
            try {
                return 1.5 * Math.max(0, ev() - without);
            } finally {
                m.poisoned = false;
            }
        },
        run: (fight, actor) => { mem(actor).poisoned = true; },
    };
}

/** Preparation: an extra reaction until the next turn. */
function preparationAction(R, strikes) {
    return {
        id: "preparation", kind: "custom", cost: 1, traits: ["flourish"],
        candidates: (fight, actor) => (mem(actor).preparedRound === fight.round ? [] : [{ targets: [] }]),
        score: (fight, actor, cand, state) => {
            let v = 0;
            if (R.has("opportune-backstab") || R.has("nimble-strike")) {
                const near = foesOf(fight, actor).filter((f) => withinReach(actor, f, reachOf(actor)));
                if (near.length) v += 0.5 * Math.max(0, ...near.map((f) => R.strikeScore(fight, actor, strikes[0], f, 0, 3)));
            }
            if (R.has("nimble-dodge")) v += 0.05 * pressureOn(fight, actor);
            return v;
        },
        run: (fight, actor) => {
            mem(actor).preparedRound = fight.round;
            mem(actor).extraReactions = 1;
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Debilitations                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

const DEBIL_EFFECTS = ["rogue-debil-flank", "rogue-debil-precise", "rogue-debil-weakness", "rogue-debil-noreact"];
const DEBIL_FEATURES = new Set(["debilitating-strike", "precise-debilitations", "vicious-debilitations", "heartless-debilitations", "critical-debilitation"]);

function clearDebilitations(owner, target) {
    target.effects = target.effects.filter((e) => !(DEBIL_EFFECTS.includes(e.slug) && e.source === owner.id));
    for (const [slug, c] of [...target.conditions]) if (c.source === owner.id && DEBIL_FEATURES.has(c.feature)) target.conditions.delete(slug);
}

/** The debilitations on offer for this hit, each with a rough worth and how to apply it. */
function debilitationOptions(fight, owner, R, target, crit) {
    const turns = untilEndOfNext(owner);
    const expiry = () => ({ of: owner.id, phase: "end", turns });
    const cond = (slug, value, feature) => ({
        worth: effectValue(fight, owner, target, { type: "condition", slug, value, duration: { turns: 2 } }),
        apply: () => addCondition(target, { slug, value, source: owner.id, expiry: expiry(), feature }),
    });
    const out = { enfeebled: cond("enfeebled", 1, "debilitating-strike") };
    const pHit = 0.6;
    if (R.has("precise-debilitations")) {
        out.precise = {
            worth: pHit * 2 * 7,
            apply: () => addEffect(target, { slug: "rogue-debil-precise", feature: "precise-debilitations", expiry: expiry() }, owner.id),
        };
        const offGuard = modifiersOn(target).some((m) => m.slug === "off-guard");
        out.offGuard = { ...cond("off-guard", 1, "precise-debilitations"), worth: offGuard ? 0 : effectValue(fight, owner, target, { type: "condition", slug: "off-guard", duration: { turns: 2 } }) + pHit * 2 * R.sneakAvg };
    }
    if (R.has("vicious-debilitations")) {
        out.weakness = {
            worth: 5 * 3 * pHit,
            apply: () => addEffect(target, { slug: "rogue-debil-weakness", feature: "vicious-debilitations", expiry: expiry() }, owner.id),
        };
        out.clumsy = cond("clumsy", 1, "vicious-debilitations");
    }
    if (R.has("heartless-debilitations")) out.frightened = cond("frightened", 1, "heartless-debilitations");
    if (R.has("tactical-debilitations")) {
        const reacts = (target.spec.reactions ?? []).includes("reactive-strike");
        out.noReactions = {
            worth: reacts ? 0.5 * threatPerAction(fight, target) : 0,
            apply: () => {
                addEffect(target, { slug: "rogue-debil-noreact", feature: "tactical-debilitations", expiry: expiry() }, owner.id);
                target.reactionUsed = true;
            },
        };
    }
    if (R.has("methodical-debilitations")) {
        // methodical-debilitations.json (10th): the target neither flanks nor helps an ally flank; worth the −2 its side loses on the attacks of those beside a friend of the rogue's.
        const beside = fight.combatants.filter((f) => f.side === target.side && f !== target && isUp(f) && fight.combatants.some((a) => a.side === owner.side && isUp(a) && withinReach(a, f, reachOf(f)) && withinReach(a, target, reachOf(target))));
        out.flanks = {
            worth: beside.length ? 0.1 * 2 * 2 * (threatPerAction(fight, target) + beside.reduce((s, f) => s + threatPerAction(fight, f), 0)) : 0,
            apply: () => addEffect(target, { slug: "rogue-debil-flank", feature: "methodical-debilitations", cannotFlank: true, expiry: expiry() }, owner.id),
        };
    }
    if (R.has("bloody-debilitation")) {
        out.bloody = {
            worth: Math.min(target.hp, 10.5 * 2.5),
            apply: () => {
                target.persistent = target.persistent.filter((p) => !(p.source === owner.id && p.feature === "bloody-debilitation"));
                target.persistent.push({ formula: "3d6", type: "bleed", source: owner.id, feature: "bloody-debilitation" });
            },
        };
    }
    if (crit && R.has("critical-debilitation")) {
        const save = {
            id: "critical-debilitation", kind: "save", dc: "class", save: "fortitude", incapacitation: true, rank: R.level / 2,
            effects: {
                success: [{ type: "condition", slug: "slowed", value: 1, duration: { turns, phase: "end", of: "actor" } }],
                failure: [{ type: "condition", slug: "slowed", value: 2, duration: { turns, phase: "end", of: "actor" } }],
                criticalFailure: [
                    { type: "condition", slug: "slowed", value: 3, duration: { turns, phase: "end", of: "actor" } },
                    { type: "condition", slug: "off-guard", duration: { turns, phase: "end", of: "actor" } },
                ],
            },
        };
        const { p } = saveEV(fight, owner, save, target);
        const v = (n) => effectValue(fight, owner, target, { type: "condition", slug: "slowed", value: n });
        out.critical = { worth: p[2] * v(1) + p[1] * v(2) + p[0] * v(3), apply: () => saveAction(fight, owner, { action: save, targets: [target] }) };
    }
    return out;
}

function debilitate(fight, owner, R, target, crit) {
    clearDebilitations(owner, target);
    const options = Object.values(debilitationOptions(fight, owner, R, target, crit)).sort((a, b) => b.worth - a.worth);
    for (const o of options.slice(0, R.double ? 2 : 1)) if (isUp(target)) o.apply();
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function roguePlugin(R, strikes) {
    const { level, strikingDice } = R;
    const masterStrike = {
        id: "master-strike", kind: "save", dc: "class", save: "fortitude", incapacitation: true, rank: level / 2,
        effects: {
            success: [{ type: "condition", slug: "enfeebled", value: 2, duration: { turns: 2, phase: "end", of: "actor" } }],
            // Paralyzed 4 rounds: no actions (slowed 3) and off-guard, for the target's next four turns.
            failure: [
                { type: "condition", slug: "slowed", value: 3, duration: { turns: 4, phase: "end", of: "target" } },
                { type: "condition", slug: "off-guard", duration: { turns: 4, phase: "end", of: "target" } },
            ],
            criticalFailure: [],
        },
    };
    const meleeStrike = () => strikes.find((s) => !isRanged(s));

    return {
        id: `rogue-${R.racket}`,
        on: {
            encounterStart: ({ fight, owner }) => {
                owner.memory.rogue = { ...freshMemory(), poisoned: R.has("poison-weapon") };
                // Stealth for initiative (tactical-entry.json, 8th; spring-from-the-shadows.json, 12th): the foes that do not notice the rogue are ones it is hidden from; with Tactical Entry a Stride first, which triggers nothing.
                if (R.has("tactical-entry") || R.has("spring-from-the-shadows")) {
                    const m = owner.memory.rogue;
                    m.hidden = new Set();
                    for (const f of foesOf(fight, owner)) {
                        if (rollSkill(fight, owner, { skill: "stealth", base: R.skills.stealth, target: f, dcBase: perceptionDC(f), dcDomains: PERCEPTION_DC }).degree >= 2) m.hidden.add(f);
                    }
                    if (m.hidden.size) addEffect(owner, { slug: "hidden", hidden: true, from: new Set([...m.hidden].map((f) => f.id)) }, owner.id);
                    const nearest = foesOf(fight, owner).filter((f) => m.hidden.has(f)).sort((a, b) => distance(owner, a) - distance(owner, b))[0];
                    if (R.has("tactical-entry") && nearest) moveToward(null, owner, nearest, owner.spec.speed ?? 25, reachOf(owner));
                }
            },
            turnStart: ({ owner, actor }) => {
                const m = mem(owner);
                if (actor !== owner) {
                    m.acted.add(actor);
                    // Tactical Debilitations: no reactions while it holds.
                    if (actor.effects.some((e) => e.slug === "rogue-debil-noreact" && e.source === owner.id)) actor.reactionUsed = true;
                    return;
                }
                m.inTurn = true;
                m.extraReactions = 0;
                tickMarks(owner, "start");
            },
            turnEnd: ({ fight, owner, actor }) => {
                if (actor !== owner) return;
                const m = mem(owner);
                m.inTurn = false;
                m.analyzed = null;
                m.lastSneak = null;
                tickMarks(owner, "end");
                for (const c of fight.combatants) liftMark(owner, c);
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                if (actor === owner) {
                    if (action.id !== "twist-the-knife") mem(owner).lastSneak = null;
                    if (action.kind !== "strike") return;
                    const target = choice.targets?.[0];
                    if (!target) return;
                    choice.action = R.adjust(fight, owner, action, target);
                    mem(owner).striking = choice.action;
                    if (R.markApplies(fight, owner, target, choice.action)) layMark(owner, target);
                    return;
                }
                const targets = choice.targets ?? [];
                // Gang Up: an ally's melee Strike on a foe the rogue also threatens has it off-guard.
                if (R.has("gang-up") && actor.side === owner.side && action.kind === "strike" && !isRanged(action) && isUp(owner)) {
                    const t = targets[0];
                    if (t && withinReach(owner, t, reachOf(owner))) {
                        addEffect(t, { slug: "gang-up", feature: "gang-up", modifiers: [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }] }, owner.id);
                    }
                    return;
                }
                if (actor.side === owner.side || !targets.includes(owner) || !isUp(owner)) return;
                const attack = action.kind === "strike" || (action.kind === "custom" && (action.traits ?? []).includes("attack"));
                // Deny Advantage: no off-guard to a flanking creature of the rogue's level or lower.
                if (attack && action.kind === "strike" && !isRanged(action) && actor.level <= level && flankers(fight, actor, owner).length) {
                    addEffect(owner, { slug: "deny-advantage", feature: "deny-advantage", modifiers: [{ domains: ["ac"], value: 2, type: "untyped" }] }, owner.id);
                }
                // Nimble Dodge (and Nimble Roll on a Reflex save): +2 circumstance against the triggering attack.
                const reflexSave = action.kind === "save" && action.save === "reflex" && R.has("nimble-roll");
                if ((attack || reflexSave) && R.has("nimble-dodge") && R.reactionLeft(owner) && R.useReaction(owner)) {
                    const domains = attack ? ["ac"] : ["reflex"];
                    addEffect(owner, { slug: "nimble-dodge", feature: reflexSave ? "nimble-roll" : "nimble-dodge", modifiers: [{ domains, value: 2, type: "circumstance" }] }, owner.id);
                    mem(owner).dodged = attack ? actor : null;
                }
            },
            actionEnd: ({ fight, owner, actor, choice }) => {
                if (actor === owner) {
                    const target = choice.targets?.[0];
                    if (target && choice.action.kind === "strike") {
                        liftMark(owner, target);
                        R.consumeOnce(owner, target);
                    }
                    return;
                }
                for (const c of fight.combatants) c.effects = c.effects.filter((e) => !(e.slug === "gang-up" && e.source === owner.id));
                owner.effects = owner.effects.filter((e) => !(["deny-advantage", "nimble-dodge"].includes(e.slug) && e.source === owner.id));
                // Nimble Strike: a melee Strike at the dodged attacker, at no multiple attack penalty.
                if (mem(owner).dodged === actor && R.has("nimble-strike") && meleeStrike() && isUp(owner) && isUp(actor) && withinReach(owner, actor, reachOf(owner))) {
                    R.rogueStrike(fight, owner, meleeStrike(), actor, { reaction: true });
                }
                mem(owner).dodged = null;
            },
            beforeDamage: ({ fight, owner, actor, target, hit, crit, physical }) => {
                // Vicious Debilitations: weakness 5 to physical damage while it holds.
                if (physical && target.effects.some((e) => e.slug === "rogue-debil-weakness" && e.source === owner.id)) hit.amount += 5;
                // Defensive Roll: half damage from a physical attack that would drop the rogue, once a fight.
                if (target === owner && physical && R.has("defensive-roll") && !mem(owner).defensiveRoll && hit.amount >= owner.hp + owner.temp) {
                    mem(owner).defensiveRoll = true;
                    const saved = hit.amount - Math.floor(hit.amount / 2);
                    hit.amount -= saved;
                    fight.telemetry.add(owner.seat, "mitigated", saved, "defensive-roll");
                }
                // Pick critical specialization: 2 extra damage per weapon die, off-guard target only.
                if (actor !== owner || !crit || !physical) return;
                const action = mem(owner).striking;
                if (action?.group === "pick" && R.critSpecWith(action) && R.offGuardTo(fight, owner, target, action)) hit.amount += 2 * strikingDice;
            },
            died: ({ fight, owner, actor, target }) => {
                // You're Next: Demoralize another foe after dropping one (free at legendary Intimidation).
                if (actor !== owner || target.side === owner.side || !R.has("youre-next") || !isUp(owner)) return;
                const next = foesOf(fight, owner).filter((f) => distance(owner, f) <= 60 && !mem(owner).demoralized.has(f))
                    .sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a))[0];
                if (!next) return;
                const free = R.skills.intimidationRank >= 4;
                if (!free && !R.useReaction(owner)) return;
                demoralize(fight, owner, R, next, 2, { id: "youre-next" });
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                if (actor === owner) mem(owner).hidden?.delete(target);
                if (actor !== owner) {
                    // Opportune Backstab: an ally's melee hit on a creature in the rogue's reach.
                    if (R.has("opportune-backstab") && meleeStrike() && actor.side === owner.side && degree >= 2 && !isRanged(action) && isUp(target)
                        && isUp(owner) && withinReach(owner, target, reachOf(owner)) && R.reactionLeft(owner)) {
                        R.useReaction(owner);
                        R.rogueStrike(fight, owner, meleeStrike(), target, { reaction: true });
                    }
                    // Sidestep: a missed Strike at the rogue is redirected to a foe beside it.
                    if (R.has("sidestep") && target === owner && actor.side !== owner.side && degree < 2 && degree >= 0 && isUp(owner) && R.reactionLeft(owner)) {
                        const other = foesOf(fight, owner).find((f) => f !== actor && distance(f, owner) <= 5 && distance(actor, f) <= (action.reach ?? action.range ?? 5));
                        if (other) {
                            R.useReaction(owner);
                            strikeAction(fight, actor, { action, targets: [other] }, { attacksMade: Math.max(0, actor.attacksMade - 1), reaction: true });
                        }
                    }
                    return;
                }
                const m = mem(owner);
                if (degree >= 2 && m.poisoned) m.poisoned = false;
                else if (degree === 0 && m.poisoned && !R.has("improved-poison-weapon")) m.poisoned = false;
                if (degree < 2 || target.dead) return;
                const offGuard = R.offGuardTo(fight, owner, target, action);
                const crit = degree === 3;
                const sneak = offGuard && R.sneakEligible(owner, action, target);
                if (sneak && m.analyzed?.target === target) m.analyzed = null;
                if (sneak && !isRanged(action)) m.lastSneak = target;
                if (crit && R.has("brutal-beating") && isUp(target)) addCondition(target, { slug: "frightened", value: 1, source: owner.id, feature: "brutal-beating" });
                if (crit && R.has("unbalancing-blow") && isUp(target)) mark(owner, target, { phase: "end", turns: untilEndOfNext(owner) });
                if (!offGuard) return;
                // Sword critical specialization: off-guard until the start of your next turn.
                if (crit && R.critSpecWith(action) && action.group === "sword" && isUp(target)) {
                    addCondition(target, { slug: "off-guard", source: owner.id, expiry: { of: owner.id, phase: "start", turns: 1 }, feature: "weapon-tricks" });
                }
                // Leave an Opening: a critical melee hit on an off-guard foe draws an ally's Reactive Strike.
                if (crit && R.has("leave-an-opening") && !isRanged(action) && isUp(target)) {
                    const ally = fight.combatants.find((a) => a !== owner && a.side === owner.side && isUp(a) && !a.reactionUsed
                        && (a.spec.reactions ?? []).includes("reactive-strike") && withinReach(a, target, reachOf(a)));
                    const s = ally?.spec.actions.find((x) => x.kind === "strike" && !isRanged(x) && withinReach(ally, target, x.reach ?? 5));
                    if (s) {
                        ally.reactionUsed = true;
                        strikeAction(fight, ally, { action: s, targets: [target] }, { attacksMade: 0, reaction: true });
                    }
                }
                if (R.master && !m.masterStruck.has(target) && isUp(target)) {
                    m.masterStruck.add(target);
                    const [result] = saveAction(fight, owner, { action: masterStrike, targets: [target] });
                    if (result?.degree === 0 && isUp(target)) {
                        dealDamage(fight, { actor: owner, target, byType: new Map([["untyped", target.hp + target.temp]]), feature: "master-strike" });
                    }
                }
                if (R.debilitating && isUp(target)) debilitate(fight, owner, R, target, crit);
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The spec                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "rogue" } = {}) {
    const racket = RACKETS[subclass] ? subclass : meta.defaultSubclass;
    const r = RACKETS[racket];
    const feats = featsAt(racket, level, picks);
    const ranks = classData("rogue").ranks;
    const armor = bestArmor(r.armor, attribute(r.attributes.dex, level));
    const c = chassisFor("rogue", {
        level, key: r.key, attributes: r.attributes,
        armor: { category: armor.category, item: armor.item, dexCap: armor.dexCap },
        weapon: { category: "martial" },
        // Ruffian and avenger: medium armor at the rank of light armor (trained, expert at 13, master at 19).
        overrides: armor.category === "medium" ? { armor: ranks.light } : {},
    });
    const strong = r.key === "str";
    const slot = picks[0] === "polearm" ? strong : ["starknives", "shortbow"].includes(picks[0]) ? !strong : false;
    const arms = slot ? picks[0] : null;
    const sabers = feats.has("sawtooth-grapple") && !strong && !arms;
    const w = WEAPONS[arms === "starknives" ? "starknife" : arms === "shortbow" ? "shortbow" : arms === "polearm" ? (racket === "avenger" ? "glaive" : "longspear") : sabers ? "sawtooth-saber" : r.weapon];
    const strikingDice = Number(weaponStrike(c, { ...w, attribute: r.key }).damage.match(/^(\d+)d/)[1]);
    const sneakDice = at({ 1: 1, 5: 2, 11: 3, 17: 4 }, level);
    const sneak = (type) => [{ formula: `${sneakDice}d6`, type, precision: true, when: "off-guard", sneak: true }];
    const finesseAttr = (weapon) => (r.key === "str" ? "str" : weapon.traits.includes("finesse") ? "dex" : "str");
    const strike = {
        ...weaponStrike(c, { ...w, attribute: w.range ? "dex" : finesseAttr(w), damageAttribute: w.range ? null : r.damageAttribute, extra: sneak(w.type) }),
        group: w.group,
        // blind-fight.json (8th): no flat check to target a concealed creature.
        ...(feats.has("blind-fight") ? { ignoresConcealed: true } : {}),
    };
    const strikes = [strike];
    if (arms === "starknives") {
        // Thrown: Strength to damage, as a thrown weapon's; Strong Arm (2nd) 10 feet farther; Far Throw (6th) −1 an increment. A knife is drawn for each throw, an action more, unless Quick Draw does it or Ricochet Stance brings it back.
        const knife = {
            ...weaponStrike(c, { ...WEAPONS.starknife, id: "starknife-thrown", attribute: "dex", damageAttribute: "str", range: 20 + (feats.has("strong-arm") ? 10 : 0), extra: sneak("piercing") }),
            traits: ["agile", "deadly-d6", "finesse", "thrown-20", "versatile-s", "ranged"], group: "knife", thrown: true, ...(feats.has("far-throw") ? { incrementPenalty: 1 } : {}), ...(feats.has("blind-fight") ? { ignoresConcealed: true } : {}),
        };
        strikes.push({ ...knife, throwAs: "ready" }, { ...knife, id: "starknife-drawn", cost: 2, throwAs: "drawn" });
    }
    const haft = arms === "polearm" && feats.has("haft-striker-stance")
        ? { ...weaponStrike(c, { id: "haft", die: "d4", type: "bludgeoning", traits: ["agile", "finesse"], attribute: "str", damageAttribute: "str", extra: sneak("bludgeoning") }), group: "club", offhand: true, haft: true } : null;
    if (haft) strikes.push(haft);
    const twin = feats.has("twin-feint") && !arms && !w.traits.includes("two-hand");
    if (twin) {
        const o = sabers ? WEAPONS["sawtooth-saber"] : WEAPONS.shortsword;
        strikes.push({
            ...weaponStrike(c, { ...o, id: "shortsword-offhand", attribute: finesseAttr(o), damageAttribute: racket === "thief" ? "dex" : "str", extra: sneak(o.type) }),
            group: o.group, offhand: true,
        });
    }

    const intimidationRank = r.intimidation === "primary" ? primarySkill(level) : r.intimidation === "secondary" ? secondarySkill(level) : (feats.has("youre-next") ? 1 : 0);
    const skills = {
        stealth: skillModifier(c.attr.dex, primarySkill(level), level),
        acrobatics: skillModifier(c.attr.dex, secondarySkill(level), level),
        thievery: skillModifier(c.attr.dex, racket === "thief" ? primarySkill(level) : feats.has("sabotage") ? secondarySkill(level) : 1, level),
        deception: skillModifier(c.attr.cha, racket === "scoundrel" ? primarySkill(level) : feats.has("overextending-feint") ? secondarySkill(level) : 1, level),
        intimidation: skillModifier(c.attr.cha, intimidationRank, level),
        society: skillModifier(c.attr.int, racket === "mastermind" ? primarySkill(level) : 0, level),
        athletics: skillModifier(c.attr.str, r.trip || ["stay-down", "fantastic-leap", "sawtooth-grapple"].some((f) => feats.has(f)) ? secondarySkill(level) : 0, level),
        religion: skillModifier(c.attr.wis, racket === "avenger" ? 1 : 0, level),
    };
    const R = makeRogue({ level, racket, feats, weapon: w, sneakDice, strikingDice, skills: { ...skills, intimidationRank } });

    const thieveryRank = racket === "thief" ? primarySkill(level) : feats.has("sabotage") ? secondarySkill(level) : 1;
    const off = strikes.find((s) => s.offhand && !s.haft);
    const cfg = {
        perception: c.perception, trip: !!r.trip, haft, thieveryRank, thrown: strikes.find((s) => s.thrown) ?? null,
        // Sawtooth Grapple's second saber.
        sabers: sabers ? [strike, off ?? { ...strike, id: "sawtooth-saber-offhand", offhand: true }] : null,
    };
    const actions = [...strikes, ...extraActions(R, strikes, cfg)];
    if (haft && feats.has("twin-feint")) actions.push(twinFeintAction(R, strike, haft));
    if (racket === "scoundrel") actions.push(feintAction(R, strikes));
    if (racket === "mastermind") actions.push(recallKnowledgeAction(R, strikes));
    if (racket === "avenger") actions.push(huntPreyAction(R, strikes));
    if (intimidationRank > 0) actions.push(demoralizeAction(R, strikes));
    if (r.trip) actions.push(tripAction(R, strikes));
    if (twin) actions.push(twinFeintAction(R, strikes[0], strikes[1]));
    if (feats.has("tumble-behind-rogue")) {
        actions.push(openingCheck({ id: "tumble-behind-rogue", skill: "acrobatics", save: "reflex", traits: ["move"], range: (a) => a.spec.speed ?? 25, R, strikes }));
    }
    if (feats.has("sly-disarm")) {
        actions.push(openingCheck({
            id: "sly-disarm", skill: "thievery", save: "reflex", traits: ["attack"], attack: true, range: (a) => reachOf(a), R, strikes,
            onSuccess: {
                // Disarm: −2 to the target's attacks until its turn; a critical success drops the weapon, an action to recover.
                worth: (fight, actor, t, p) => p[3] * effectValue(fight, actor, t, { type: "condition", slug: "slowed", value: 1 }),
                apply: (fight, actor, t, degree) => {
                    addEffect(t, { slug: "sly-disarm", feature: "sly-disarm", modifiers: [{ domains: ["attack"], value: -2, type: "circumstance" }], expiry: { of: t.id, phase: "start", turns: 1 } }, actor.id);
                    if (degree === 3) addCondition(t, { slug: "slowed", value: 1, source: actor.id, expiry: { of: t.id, phase: "end", turns: 1 }, feature: "sly-disarm" });
                },
            },
        }));
    }
    if (feats.has("underhanded-assault")) actions.push(underhandedAction(R, strikes));
    if (feats.has("analyze-weakness") && racket === "mastermind") actions.push(analyzeWeaknessAction(R, strikes));
    if (feats.has("twist-the-knife")) actions.push(twistAction(R));
    // skirmish-strike.json (6th): Step and Strike, or Strike and Step, for one action; read as a Strike at a foe up to 5 feet beyond reach, the Step closing the gap.
    if (feats.has("skirmish-strike")) {
        const base = strikes[0];
        actions.push({
            id: "skirmish-strike", name: "Skirmish Strike", feature: "skirmish-strike", kind: "custom", cost: 1, traits: ["attack", "flourish"],
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= (base.reach ?? 5) + 5).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: base, targets: cand.targets }, state) + 0.3 * threatPerAction(fight, actor),
            run: (fight, actor, choice) => {
                if (!withinReach(actor, choice.targets[0], base.reach ?? 5)) moveToward(fight, actor, choice.targets[0], 5, 5);
                strikeAction(fight, actor, { action: base, targets: choice.targets });
            },
        });
    }
    // Hide (1 action): Stealth against the Perception DC of each foe, with cover or fog between; a success makes the rogue hidden from that foe until it strikes.
    actions.push({
        id: "hide", name: "Hide", kind: "custom", cost: 1, traits: ["secret"], feature: "hide",
        candidates: (fight, actor) => {
            const already = actor.effects.find((e) => e.hidden);
            const seen = foesOf(fight, actor).filter((f) => isUp(f) && !already?.from?.has(f.id) && (coverBetween(actor, f) > 0 || inFog(fight, actor)));
            return seen.length ? [{ targets: seen }] : [];
        },
        score: (fight, actor, cand, state) => 0.2 * cand.targets.length * Math.max(...strikes.map((s) => R.strikeScore(fight, actor, s, cand.targets[0], state.attacksMade, state.actionsLeft - 1, true))),
        run: (fight, actor, choice) => {
            const from = new Set(actor.effects.find((e) => e.hidden)?.from ?? []);
            for (const f of choice.targets) {
                if (rollSkill(fight, actor, { skill: "stealth", base: R.skills.stealth, target: f, dcBase: perceptionDC(f), dcDomains: PERCEPTION_DC }).degree >= 2) from.add(f.id);
            }
            slipAway(fight, actor, R, from);
        },
    });
    // spring-from-the-shadows.json (12th, 1 action): Stride up to the Speed to a creature the rogue is hidden from and Strike it, still hidden until after the Strike.
    if (feats.has("spring-from-the-shadows")) {
        actions.push({
            id: "spring-from-the-shadows", name: "Spring from the Shadows", feature: "spring-from-the-shadows", kind: "custom", cost: 1, traits: ["attack", "move"],
            candidates: (fight, actor) => [...(mem(actor).hidden ?? [])].filter((f) => isUp(f) && distance(actor, f) - reachOf(actor) <= (actor.spec.speed ?? 25)).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => R.strikeScore(fight, actor, strikes[0], cand.targets[0], state.attacksMade, state.actionsLeft - 1, true) + 1,
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                if (!withinReach(actor, t, reachOf(actor))) moveToward(null, actor, t, actor.spec.speed ?? 25, reachOf(actor));
                R.rogueStrike(fight, actor, strikes[0], t, { force: true });
            },
        });
    }
    // head-stomp.json (4th): an unarmed Strike at a prone foe; a hit leaves it Stupefied 1 until the end of its next turn.
    if (feats.has("head-stomp")) {
        const stomp = { ...strikes[0], id: "head-stomp", name: "Head Stomp", feature: "head-stomp", damage: "1d4", type: "bludgeoning", traits: ["unarmed"], reach: 5 };
        actions.push({
            id: "head-stomp", name: "Head Stomp", feature: "head-stomp", kind: "custom", cost: 1, traits: ["attack"],
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => f.conditions.has("prone") && distance(actor, f) <= 5).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: stomp, targets: cand.targets }, state) + 0.4 * threatPerAction(fight, cand.targets[0]),
            run: (fight, actor, choice) => {
                const r = strikeAction(fight, actor, { action: stomp, targets: choice.targets });
                if (r?.degree >= 2 && isUp(choice.targets[0])) addEffect(choice.targets[0], { slug: "stupefied", feature: "head-stomp", modifiers: [{ domains: ["spell-dc", "spell-attack"], value: -1, type: "status" }], expiry: { of: choice.targets[0].id, phase: "end", turns: 1 } }, actor.id);
            },
        });
    }
    // dispelling-slice.json (16th, 2 actions): a Strike at an off-guard creature; a hit that deals sneak attack damage counteracts a spell on it, at half the level and the class DC - 10.
    if (feats.has("dispelling-slice")) {
        const rank = Math.ceil(level / 2);
        const modifier = c.classDC - 10;
        actions.push({
            id: "dispelling-slice", name: "Dispelling Slice", feature: "dispelling-slice", kind: "custom", cost: 2, traits: ["attack"],
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && f.conditions.has("off-guard") && withinReach(actor, f, strikes[0].reach ?? 5) && counteractValue(fight, actor, { modifier, rank, on: f }) > 0).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: strikes[0], targets: cand.targets }, state) + counteractValue(fight, actor, { modifier, rank, on: cand.targets[0] }),
            run: (fight, actor, choice) => {
                const r = strikeAction(fight, actor, { action: strikes[0], targets: choice.targets });
                if (r?.degree >= 2 && isUp(choice.targets[0])) counteractBest(fight, actor, { modifier, rank, on: choice.targets[0] });
            },
        });
    }
    if (feats.has("instant-opening")) actions.push(instantOpeningAction(R, strikes));
    if (feats.has("poison-weapon")) actions.push(poisonAction(R, strikes));
    if (feats.has("preparation")) actions.push(preparationAction(R, strikes));

    const modelled = ["Sneak Attack", "Rogue's Racket", "Debilitating Strike", "Weapon Tricks", "Master Strike", "Double Debilitation", "Deny Advantage"];
    if (R.surprise) modelled.push("Surprise Attack");
    const unmodelledList = [];
    for (const f of feats) {
        if (meta.handles.includes(f)) modelled.push(paizoItem(f)?.name ?? f);
        else if (MARKS[f]?.status === "unmodelled") unmodelledList.push({ item: paizoItem(f)?.name ?? f, what: MARKS[f].reason });
    }

    return {
        id: seat, name: "Rogue", side: "party", level,
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        // powerful-sneak.json (18th): the sneak attack's dice ignore a creature's immunity to precision damage.
        ...(feats.has("powerful-sneak") ? { ignoresPrecisionImmunity: true } : {}),
        ...(feats.has("blind-fight") ? { blindFight: true } : {}),
        skills,
        saveAdjustments: saveAdjustmentsAt("rogue", level),
        actions,
        ...(arms === "shortbow" ? { formation: "back", backDistance: 25 } : {}),
        ...(feats.has("scouts-warning") ? { warnsAllies: 1 } : {}),
        plugins: [roguePlugin(R, strikes), extraPlugin(R, strikes, cfg)],
        policy: {
            // A Strike is scored as it will be rolled: adjusted, with the rogue's own off-guard laid on.
            score: (cand, { fight, actor, state }) => {
                if (cand.action.kind !== "strike") return undefined;
                if (!R.ready(actor, cand.action)) return 0;
                const target = cand.targets[0];
                const a = R.adjust(fight, actor, cand.action, target);
                if (a === cand.action && !R.markApplies(fight, actor, target, a)) return undefined;
                return R.withMark(fight, actor, target, a, () => scoreOf(fight, actor, { ...cand, action: a }, state));
            },
        },
        coverage: { modelled, unmodelled: unmodelledList },
        notes: { racket, armor: armor.name, weapon: w.id, arms: arms ?? undefined, sneakAttack: `${sneakDice}d6`, feats: [...feats], picks: Object.keys(picks).length ? picks : undefined },
    };
}
