/**
 * Ranger (Player Core): a Band class. Hunt Prey, the four remaster hunter's edges, the archer, two-weapon and
 * animal-companion lines, and the combat class feats a ranger takes, each played when it is picked at its Slot.
 *
 * ## Default lines and where they come from
 *
 * The edges are the four remaster ones (`class-features/{flurry,precision,outwit,vindicator}.json`, all
 * `remaster: true`; the vindicator is a class archetype that forces its edge and Vindicator Dedication at 2nd). Feats
 * are the community's consensus picks, summarised (never copied) from:
 *
 *   - RPGBOT, "Ranger Handbook: PF2 Class Guide" — https://rpgbot.net/p2/characters/classes/ranger/
 *     Flurry the go-to edge; Precision for builds that attack less often (crossbows, two-handers, many companion
 *     builds); Outwit for the skill ranger. Archer: Hunted Shot, Deadly Aim, Distracting Shot and its greater form,
 *     Impossible Volley. Two weapons: Twin Takedown, Disrupt Prey, Skirmish Strike, Twin Riposte, Double Prey,
 *     Improved Twin Riposte, Impossible Flurry. Companion: Animal Companion, Companion's Cry, Mature, Incredible and
 *     Specialized Companion, Double Prey, Shared Prey, Masterful Companion; Triple Threat at 20 for every line.
 *   - Tarondor's Guide to the (Remastered) Ranger, Paizo forums — https://paizo.com/threads/rzs8f7c2
 *   - Vindicator: Paizo forums "Vindicator Seems to Work Against Itself" — https://paizo.com/threads/rzs5x2qg (the
 *     mark is a resource-bound spell attack that costs three actions when it misses); dissent in the 2025 errata
 *     thread (vindicators have better spell accuracy than most, and the mark is a debuff, not a damage spell).
 *
 * Majority picks, with the dissent noted (a pick whose prerequisite the line lacks is replaced):
 *
 *   flurry      the archer: Hunted Shot · Hunter's Aim · Far Shot · Skirmish Strike · Deadly Aim · Penetrating Shot ·
 *               Distracting Shot · Sense the Unseen · Greater Distracting Shot · Impossible Volley · Legendary Shot.
 *               RPGBOT names no standout at 2nd or 4th; its Triple Threat needs Shared Prey the line lacks.
 *   precision   the companion ranger with a longbow and a bear: Animal Companion · Hunter's Aim · Companion's Cry ·
 *               Mature Animal Companion · Warden's Boon (Shared Prey's prerequisite) · Incredible Companion (savage) ·
 *               Double Prey · Shared Prey · Specialized Companion · Masterful Companion · Triple Threat.
 *   outwit      two shortswords: Twin Takedown · Favored Terrain · Twin Parry · Skirmish Strike · Blind-Fight · Twin
 *               Riposte · Double Prey · Sense the Unseen · Improved Twin Riposte · Impossible Flurry · Ultimate
 *               Skirmisher. Dissent: RPGBOT's Disrupt Prey at 4 (a Slot alternative; Twin Riposte needs Twin Parry).
 *   vindicator  an Erastil vindicator (`deities/core-gods/erastil.json`: longbow) on the archer's line, Vindicator
 *               Dedication at 2nd, Vindicator's Mark from the edge.
 *
 * ## Numbers, from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) and the Paizo snapshot
 *
 *   actions/class/ranger/hunt-prey.json   1 action, concentrate: one creature is your prey until you name another.
 *   class-features/flurry.json            MAP against the prey −3/−6 (agile −2/−4) instead of −5/−10 (−4/−8).
 *   class-features/precision.json         the first hit on the prey in a round deals 1d8 precision; 2d8 at 11, 3d8 at 19.
 *   class-features/outwit.json            +1 circumstance AC against the prey's attacks (the skill bonuses don't fight).
 *   class-features/vindicator.json        +1 status to spell attacks against the prey (+2 at 17), and the
 *                                         Vindicator's Mark warden spell (spells/focus/vindicators-mark.json: 2 actions,
 *                                         spell attack, 2d4 spirit, +2 damage from your weapons against the mark for a
 *                                         minute, Dismiss after a weapon hit for (⌈rank/2⌉+1)d6 spirit; +2d4, +1, +1d6
 *                                         per two ranks).
 *   class-features/masterful-hunter-*.json (17) flurry −2/−4 (agile −1/−2) with a master weapon; precision's second
 *                                         hit 1d8 (19: 2d8, and a third hit 1d8); outwit +2 AC with master armor (19).
 *   class-features/swift-prey.json        (19) Hunt Prey as a free action if it is the turn's first action.
 *   class-features/ranger-weapon-expertise.json (5) critical specialization against the prey (the sword group's
 *                                         off-guard is played; the bow's pinning needs a surface and is not).
 *   feats/class/ranger/level-N/*.json     every feat named in `PLAYED` below, numbers as printed.
 *   spells/focus/gravity-weapon.json      (Initiate Warden) first weapon Strike each round: +2 status damage per die.
 *
 * Animal companion (Player Core's rules, read from the pf2e-animal-companions module's packs, as pf2e's own carry no
 * companion chassis): level equal to the ranger's; trained in unarmed attacks, unarmored defense, saves and
 * Perception; Hit Points = type's + (6 + Constitution) per level; no item bonus but to AC and Speed. The bear: Str +3,
 * Dex +2, Con +2, Wis +1, 8 Hit Points, jaws 1d8 piercing, claw 1d6 slashing (agile), Speed 35. Mature: +1 Str, Dex,
 * Con, Wis; Perception and saves expert; two damage dice; it may Strike or Stride once on the ranger's turn when not
 * Commanded. Savage (Incredible Companion): +2 Str, +1 Dex, Con, Wis; +3 damage. Specialized: unarmed attacks expert,
 * saves and Perception master, +1 Dex, three dice, +6 damage. The companion shares Hunt Prey and the hunter's edge.
 * No barding is assumed.
 *
 * Proficiencies (expert weapons at 5, master at 13), save adjustments and weapon specialization come from the Paizo
 * snapshot through `chassisFor`.
 *
 * The edge's effects are applied without engine support: an attack against the prey is rolled with an adjusted copy
 * of the Strike (flurry's MAP as an offsetting untyped bonus — MAP is untyped — and precision's dice as an extra
 * precision instance), swapped in at `actionStart`; outwit's AC is an effect for the length of the prey's turn.
 */
import { at, attribute, proficiency, runes, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect } from "../rules/conditions.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { AREA_CAP, dealDamage, strike as strikeAction } from "../engine/actions.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { commandAction, companionOf } from "../engine/companions.mjs";
import { fileCredits, resolveRoll } from "../engine/resolve.mjs";
import { distance, foesOf, hasTrait, isRanged, isUp, withinReach } from "../engine/state.mjs";
import { moveToward as gridMove, retreat } from "../engine/grid.mjs";
import { planValue, pressureOn, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { paizoItem } from "../catalogue.mjs";
import { chassisFor, classData, featureLevel, primarySkill, saveAdjustmentsAt, secondarySkill, skillModifier } from "./paizo.mjs";
import { bestPartner, extraActions, extraPlugin } from "./ranger/extras.mjs";

/* ------------------------------------------------------------------------------------------------ */
/*  The Default lines, the Slots, the Catalogue                                                     */
/* ------------------------------------------------------------------------------------------------ */

const ARCHER = { 1: "hunted-shot", 2: "hunters-aim", 4: "far-shot", 6: "skirmish-strike", 8: "deadly-aim", 10: "penetrating-shot", 12: "distracting-shot", 14: "sense-the-unseen", 16: "greater-distracting-shot", 18: "impossible-volley", 20: "legendary-shot" };

// Re-picked from the Swaps for Band v4 (#207): flurry's 2, 6 and 10 the animal companion, over Hunter's Aim, Skirmish Strike and Penetrating Shot.
const LINES = {
    flurry: { ...ARCHER, 2: "animal-companion-ranger", 6: "mature-animal-companion-ranger", 10: "incredible-companion-ranger" },
    precision: { 1: "animal-companion-ranger", 2: "hunters-aim", 4: "companions-cry", 6: "mature-animal-companion-ranger", 8: "wardens-boon", 10: "incredible-companion-ranger", 12: "double-prey", 14: "shared-prey", 16: "specialized-companion-ranger", 18: "masterful-companion", 20: "triple-threat" },
    outwit: { 1: "twin-takedown", 2: "favored-terrain", 4: "twin-parry", 6: "skirmish-strike", 8: "blind-fight", 10: "twin-riposte", 12: "double-prey", 14: "sense-the-unseen", 16: "improved-twin-riposte-ranger", 18: "impossible-flurry", 20: "ultimate-skirmisher" },
    vindicator: { ...ARCHER, 2: "vindicator-dedication" },
};

/** Class feats this spec plays, by the Slot they first fit. */
const PLAYED = {
    1: ["hunted-shot", "twin-takedown", "animal-companion-ranger", "monster-hunter", "initiate-warden", "crossbow-ace"],
    2: ["hunters-aim", "monster-warden"],
    4: ["companions-cry", "disrupt-prey", "twin-parry", "favored-prey", "far-shot", "advanced-warden", "natural-conduit", "haft-striker-stance", "running-reload", "scouts-warning"],
    6: ["mature-animal-companion-ranger", "skirmish-strike", "animal-strength", "masterful-warden", "nature-prowler", "snap-shot"],
    8: ["deadly-aim", "wardens-boon", "blind-fight"],
    10: ["incredible-companion-ranger", "penetrating-shot", "twin-riposte", "master-monster-hunter", "camouflage", "peerless-warden", "eerie-proclamation", "haft-beatdown"],
    12: ["distracting-shot", "double-prey", "second-sting", "side-by-side-ranger", "obscured-emergence", "wardens-focus"],
    14: ["shared-prey"],
    16: ["greater-distracting-shot", "improved-twin-riposte-ranger", "specialized-companion-ranger", "legendary-monster-hunter", "wardens-reload"],
    18: ["impossible-flurry", "impossible-volley", "masterful-companion", "manifold-edge", "perfect-shot", "shadow-hunter"],
    20: ["triple-threat", "legendary-shot"],
};

const FEATURES = [
    "hunt-prey", "hunters-edge", "flurry", "precision", "outwit", "vindicator", "warden-spells",
    "masterful-hunter", "masterful-hunter-flurry", "masterful-hunter-precision", "masterful-hunter-outwit", "swift-prey",
    "ranger-weapon-expertise", "weapon-specialization", "greater-weapon-specialization", "will-expertise", "perception-mastery",
    "perception-legend", "ranger-expertise", "medium-armor-expertise", "martial-weapon-mastery", "medium-armor-mastery",
];

const WEAPON_SLOT = ["line-weapon", "crossbow", "polearm"];

const inert = (reason) => ({ status: "inert", reason });
const unmodelled = (reason) => ({ status: "unmodelled", reason });

const MARKS = {
    "animal-empathy-ranger": inert("talking to animals; nothing in a fight"),
    "favored-terrain": inert("difficult terrain; no benchmark battlefield has it"),
    "quick-draw": inert("drawing a weapon; every line starts armed"),
    "wolf-in-sheeps-clothing": inert("a disguise; nothing in a fight"),
    "additional-recollection": inert("information only: a second Recall Knowledge tells the party what the policy already reads from the creature"),
    "swift-tracker": inert("tracking; an exploration activity"),
    "intensified-element-stance": unmodelled("needs elemental medicine, which nobody in the party prepares"),
    "hazard-finder": inert("hazards; no benchmark encounter has one"),
    "terrain-master": inert("favored terrain; no benchmark battlefield has difficult terrain"),
    "cant-you-see": unmodelled("no creature Seeks or Points Out yet (#209)"),
    "eerie-environs": unmodelled("no ranger line Demoralizes"),
    "eerie-traces": inert("an exploration activity"),
    "wardens-step": inert("an exploration activity"),
    "stealthy-companion": unmodelled("the companion never Hides: it Strikes with every action"),
    "wardens-guidance": unmodelled("no creature hides until the Roster uses Stealth (#209)"),
    "sense-the-unseen": unmodelled("no creature hides until the Roster uses Stealth (#209)"),
    "to-the-ends-of-the-earth": inert("tracking; nothing in a fight"),
    "ultimate-skirmisher": inert("difficult and hazardous terrain; no benchmark battlefield has it"),
    "trackless-journey": inert("covering tracks; an exploration benefit"),
    "natures-edge": inert("off-guard in difficult terrain; no benchmark battlefield has it"),
    "unimpeded-journey": inert("difficult terrain; no benchmark battlefield has it"),
    "second-skin": inert("resting in armor; the proficiency it repeats is Medium Armor Mastery's"),
};

export const meta = {
    id: "ranger",
    catalogue: { class: "ranger" },
    name: "Ranger",
    subclasses: ["flurry", "precision", "outwit", "vindicator"],
    defaultSubclass: "precision",
    // Slot 0 is the weapon: the line's own (a longbow, or two shortswords with a feat for them), an arbalest, or a halberd.
    slots: { 0: WEAPON_SLOT, ...Object.fromEntries(Object.entries(PLAYED).map(([l, list]) => {
        const def = LINES.flurry[l];
        return [l, [def, ...list.filter((s) => s !== def)]];
    })) },
    handles: [...FEATURES, ...Object.values(PLAYED).flat()],
    marks: MARKS,
    partial: {
        "initiate-warden": "Gravity Weapon, of its three spells",
        "advanced-warden": "Soothing Mist, or Animal Feature's claws with Animal Strength",
        "masterful-warden": "Ranger's Bramble; its slower footing on a failure is not played",
        "peerless-warden": "Hunter's Vision",
        "crossbow-ace": "Create a Diversion, once a foe; never Take Cover",
        "natural-conduit": "for Soothing Mist, through the animal companion",
        "shadow-hunter": "every battlefield is read as natural terrain",
        camouflage: "Hide only; every battlefield is read as natural terrain",
        "eerie-proclamation": "on a foe that already stands in the square; the GM's accident is left out",
        "manifold-edge": "changed only for an edge that plans better on the prey at hand",
        "shared-prey": "with the ally its edge does most for",
        "scouts-warning": "+1, without the Scout exploration activity",
        "haft-striker-stance": "with a halberd; Twin Takedown can use the haft as its second weapon",
    },
};

/* ------------------------------------------------------------------------------------------------ */
/*  Builds                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

/** Armor a ranger can wear (trained in light and medium), from equipment/*.json. */
const ARMOR = [
    { name: "explorer's clothing", category: "unarmored", item: 0, dexCap: 5 },
    { name: "leather armor", category: "light", item: 1, dexCap: 4 },
    { name: "studded leather armor", category: "light", item: 2, dexCap: 3 },
    { name: "hide armor", category: "medium", item: 3, dexCap: 2 },
    { name: "breastplate", category: "medium", item: 4, dexCap: 1 },
];

function bestArmor(dex) {
    return ARMOR.reduce((b, o) => (o.item + Math.min(dex, o.dexCap) > b.item + Math.min(dex, b.dexCap) ? o : b));
}

const WEAPON_LINES = {
    bow: {
        key: "dex",
        attributes: { dex: "key", con: "mid", wis: "low", str: "low", int: "dump", cha: "dump" },
        // equipment/longbow.json: 1d8 piercing, deadly d10, volley 30 ft, range 100; bow group.
        weapon: { id: "longbow", die: "d8", type: "piercing", traits: ["deadly-d10", "volley-30"], range: 100, attribute: "dex", group: "bow" },
        formation: { formation: "back", backDistance: 35 },
    },
    twin: {
        key: "str",
        attributes: { str: "key", dex: "low", con: "mid", wis: "low", int: "dump", cha: "dump" },
        // equipment/shortsword.json: 1d6 piercing, agile, finesse, versatile S; sword group. One in each hand.
        weapon: { id: "shortsword", die: "d6", type: "piercing", traits: ["agile", "finesse", "versatile-s"], attribute: "str", group: "sword" },
        formation: {},
    },
};

Object.assign(WEAPON_LINES, {
    crossbow: {
        ...WEAPON_LINES.bow,
        // equipment/arbalest.json: martial, 1d10 piercing, backstabber, range 110, reload 1; crossbow group.
        weapon: { id: "arbalest", die: "d10", type: "piercing", traits: ["backstabber"], range: 110, attribute: "dex", group: "crossbow", reload: 1 },
    },
    polearm: {
        ...WEAPON_LINES.twin,
        // equipment/halberd.json: martial, 1d10 piercing, reach, versatile S; polearm group.
        weapon: { id: "halberd", die: "d10", type: "piercing", traits: ["reach", "versatile-s"], reach: 10, attribute: "str", group: "polearm" },
    },
});

function featsAt(edge, level, picks) {
    const out = new Set();
    for (const [slot, def] of Object.entries(LINES[edge])) {
        if (Number(slot) > level) continue;
        const pick = picks[slot] ?? def;
        if (pick && pick !== "none") out.add(pick);
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The bear companion                                                                              */
/* ------------------------------------------------------------------------------------------------ */

/** A bear animal companion at the ranger's level, advanced by the feats taken. */
function bearCompanion(level, feats, ownerId) {
    const mature = feats.has("mature-animal-companion-ranger");
    const savage = mature && feats.has("incredible-companion-ranger");
    const special = savage && feats.has("specialized-companion-ranger");
    const a = { str: 3, dex: 2, con: 2, wis: 1 };
    if (mature) for (const k of ["str", "dex", "con", "wis"]) a[k] += 1;
    if (savage) {
        a.str += 2;
        a.dex += 1; a.con += 1; a.wis += 1;
    }
    if (special) a.dex += 1;
    const attackRank = special ? 2 : 1;
    const saveRank = special ? 3 : mature ? 2 : 1;
    const dice = special ? 3 : mature ? 2 : 1;
    const extra = special ? 6 : savage ? 3 : 0;
    const attack = a.str + proficiency(attackRank, level);
    const flat = a.str + extra;
    const save = (attr) => attr + proficiency(saveRank, level);
    return {
        id: `${ownerId}-bear`, name: "Bear (animal companion)", level,
        hp: 8 + (6 + a.con) * level, ac: 10 + a.dex + proficiency(1, level), speed: 35,
        perception: save(a.wis), saves: { fortitude: save(a.con), reflex: save(a.dex), will: save(a.wis) },
        skills: { athletics: a.str + proficiency(savage ? 2 : 1, level) },
        actions: [
            { id: "bear-jaws", name: "Jaws", kind: "strike", attack, damage: `${dice}d8+${flat}`, type: "piercing", traits: ["unarmed"], reach: 5 },
            { id: "bear-claw", name: "Claw", kind: "strike", attack, damage: `${dice}d6+${flat}`, type: "slashing", traits: ["unarmed", "agile"], reach: 5 },
        ],
        notes: { stage: special ? "specialized" : savage ? "savage" : mature ? "mature" : "young" },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Hunt Prey and the edge                                                                          */
/* ------------------------------------------------------------------------------------------------ */

function huntOf(actor) {
    return (actor.memory.hunt ??= freshHunt());
}

function freshHunt() {
    return { prey: [], hits: 0, flourished: false, acted: 0, planning: false, fresh: false, rangedHits: 0, monster: new Map(), mark: null, gravity: false, gravityUsed: false, parry: false, ripostes: 0, compHits: 0,
        loaded: true, reloadRound: -1, wardenReload: -1, lent: new Map(), warded: new Set(), seen: new Set(), haft: false, claws: false, wasHidden: false, edge: null };
}

const isPrey = (owner, t) => !!t && huntOf(owner).prey.includes(t);

/** Precision dice on the prey's nth hit this round (0-based); `masterful` adds the 17th-level hits. */
function precisionDice(level, hits, masterful = true) {
    if (hits === 0) return at({ 1: 1, 11: 2, 19: 3 }, level);
    if (!masterful) return 0;
    if (hits === 1) return level >= 19 ? 2 : level >= 17 ? 1 : 0;
    if (hits === 2) return level >= 19 ? 1 : 0;
    return 0;
}

/** The untyped bonus that turns the standard MAP into flurry's against the prey. */
function flurryOffset(level, weaponRank, traits, attacksMade) {
    const n = Math.min(2, attacksMade);
    if (n <= 0) return 0;
    const agile = traits.includes("agile");
    const standard = (agile ? 4 : 5) * n;
    const masterful = level >= 17 && weaponRank >= 3;
    const step = masterful ? (agile ? 1 : 2) : (agile ? 2 : 3);
    return standard - step * n;
}

function makeHunter({ level, edge, weaponRank, armorRank, feats, markBonus }) {
    const has = (s) => feats.has(s);
    // manifold-edge.json (18th): another edge for this prey, without Masterful Hunter's part of it.
    const edgeOf = (owner) => huntOf(owner).edge ?? edge;
    const outwitAC = level >= 17 && armorRank >= 3 ? 2 : 1;
    const precision = edge === "precision";
    const companionFeat = has("animal-companion-ranger");

    /** The Strike as it is rolled against `target`: volley, the edge against the prey, the mark, Gravity Weapon. */
    const adjusted = (actor, action, target, attacksMade, hits = huntOf(actor).hits) => {
        const h = huntOf(actor);
        const traits = action.traits ?? [];
        let attack = action.attack;
        let extra = action.extra;
        if (traits.includes("volley-30") && distance(actor, target) <= 30) attack -= 2;
        const now = edgeOf(actor);
        let more = null;
        if (isPrey(actor, target)) {
            if (now === "flurry") attack += flurryOffset(level, now === edge ? weaponRank : 0, traits, attacksMade);
            // legendary-shot.json (20th): no range penalty on the prey within five increments; hunters-vision.json: no concealment.
            if (isRanged(action) && has("legendary-shot") && weaponRank >= 3) more = { incrementPenalty: 0 };
            if (h.seen.has(target.id)) more = { ...more, ignoresConcealed: true };
            if (now === "precision") {
                const n = precisionDice(level, hits, now === edge);
                if (n) extra = [...(extra ?? []), { formula: `${n}d8`, type: action.type, precision: true }];
            }
        }
        if (h.mark?.target === target) extra = [...(extra ?? []), { formula: String(markBonus), type: action.type }];
        return attack === action.attack && extra === action.extra && !more ? action : { ...action, attack, extra, ...more };
    };

    /** An ally's Strike at the prey with the hunt lent to it (Warden's Boon, Shared Prey): the edge as it is at 1st level. */
    const lentAdjusted = (owner, ally, action, target) => {
        const l = huntOf(owner).lent.get(ally.id);
        if (!l || !isPrey(owner, target) || action.spell) return action;
        const now = edgeOf(owner);
        if (now === "flurry") { const n = flurryOffset(level, 0, action.traits ?? [], ally.attacksMade); return n ? { ...action, attack: action.attack + n } : action; }
        if (now === "precision" && l.hits === 0) return { ...action, extra: [...(action.extra ?? []), { formula: `${precisionDice(level, 0, false)}d8`, type: Array.isArray(action.damage) ? action.damage[0].type : action.type, precision: true }] };
        return action;
    };

    /** The companion's Strike against the prey: the ranger's edge, shared (Masterful Companion adds the 17th-level part). */
    const companionAdjusted = (owner, comp, action, target) => {
        if (!isPrey(owner, target)) return action;
        const h = huntOf(owner);
        let attack = action.attack;
        let extra = action.extra;
        if (edgeOf(owner) === "flurry") attack += flurryOffset(level, has("masterful-companion") ? 3 : 0, action.traits ?? [], comp.attacksMade);
        if (edgeOf(owner) === "precision") {
            const n = precisionDice(level, h.compHits, has("masterful-companion"));
            if (n) extra = [...(extra ?? []), { formula: `${n}d8`, type: action.type, precision: true }];
        }
        return attack === action.attack && extra === action.extra ? action : { ...action, attack, extra };
    };

    const outwitOn = (c, owner) => addEffect(c, { slug: "outwit", feature: "outwit", modifiers: [{ domains: ["ac"], value: outwitAC, type: "circumstance" }] }, owner.id);

    const plugin = {
        id: `hunters-edge-${edge}`,
        on: {
            encounterStart: ({ fight, owner }) => {
                owner.memory.hunt = freshHunt();
                // favored-prey.json (4th): rolling initiative with an animal, beast, dragon, plant or fungus in sight, the ranger Hunts Prey on it for free: its strongest.
                if (has("favored-prey") && isUp(owner)) {
                    const prey = foesOf(fight, owner).filter((f) => isUp(f) && hasTrait(f, "animal", "beast", "dragon", "plant", "fungus")).sort((a, b) => b.level - a.level || b.hp - a.hp)[0];
                    if (prey) Object.assign(owner.memory.hunt, { prey: [prey], hits: 0 });
                }
            },
            turnStart: ({ fight, owner, actor }) => {
                const h = huntOf(owner);
                if (actor === owner) {
                    Object.assign(h, { hits: 0, flourished: false, acted: 0, rangedHits: 0, gravityUsed: false, compHits: 0, parry: false });
                    h.ripostes = has("improved-twin-riposte-ranger") ? 1 : 0;
                    owner.effects = owner.effects.filter((e) => e.slug !== "twin-parry");
                }
                if (edgeOf(owner) === "outwit" && isPrey(owner, actor)) {
                    for (const id of h.lent.keys()) { const a = fight.byId.get(id); if (a && isUp(a)) outwitOn(a, owner); }
                    outwitOn(owner, owner);
                    const comp = companionFeat && companionOf(fight, owner);
                    if (comp) outwitOn(comp, owner);
                }
            },
            turnEnd: ({ fight, owner, actor }) => {
                if (edgeOf(owner) === "outwit" && isPrey(owner, actor)) {
                    for (const c of fight.combatants) c.effects = c.effects.filter((e) => !(e.slug === "outwit" && e.source === owner.id));
                }
                // Mature companion: one Strike or Stride on the ranger's turn when it was not Commanded.
                if (actor === owner && has("mature-animal-companion-ranger") && owner.memory.commandedRound !== fight.round) {
                    const comp = companionOf(fight, owner);
                    if (comp && isUp(comp)) fight.subTurn(comp, 1);
                }
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const t = choice.targets?.[0];
                if (actor === owner) {
                    const h = huntOf(owner);
                    h.acted += 1;
                    if (h.mark && action.id !== "dismiss-vindicators-mark") h.mark.dismissable = false;
                    if (action.kind === "strike") choice.action = adjusted(owner, action, t, owner.attacksMade);
                    if (t && (action.kind === "strike" || (action.traits ?? []).includes("attack"))) monsterBonus(owner, owner, t);
                    sideBySide(fight, owner, owner, choice.action, t);
                    return;
                }
                if (actor.spec.companionOf === owner.id && action.kind === "strike") {
                    choice.action = companionAdjusted(owner, actor, action, t);
                    monsterBonus(owner, actor, t);
                    sideBySide(fight, owner, actor, choice.action, t);
                    return;
                }
                // Monster Hunter: the first attack against the prey by anyone told of its weakness.
                if (actor.side === owner.side && action.kind === "strike") monsterBonus(owner, actor, t);
                // Disrupt Prey: a Strike when the prey moves or manipulates within reach.
                if (has("disrupt-prey") && isPrey(owner, actor) && !owner.reactionUsed && isUp(owner)) {
                    const traits = action.traits ?? [];
                    const melee = closeStrike(owner, actor);
                    if (melee && (traits.includes("move") || traits.includes("manipulate")) && distance(owner, actor) <= (isRanged(melee) ? 5 : melee.reach ?? 5)) {
                        owner.reactionUsed = true;
                        strikeAction(fight, owner, { action: adjusted(owner, melee, actor, 0), targets: [actor] }, { attacksMade: 0, reaction: true });
                    }
                }
            },
            actionEnd: ({ fight, owner }) => {
                for (const c of fight.combatants) c.effects = c.effects.filter((e) => !(e.source === owner.id && (e.slug === "side-by-side" || e.slug === "monster-hunter")));
            },
            beforeDamage: ({ owner, actor, hit, physical }) => {
                // Gravity Weapon: the first weapon Strike each round, +2 status per weapon die.
                const h = huntOf(owner);
                if (actor !== owner || !h.gravity || h.gravityUsed || !physical) return;
                h.gravityUsed = true;
                hit.amount += 2 * h.gravityDice;
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                const h = huntOf(owner);
                if (actor.spec.companionOf === owner.id) {
                    if (isPrey(owner, target) && degree >= 2) h.compHits += 1;
                    return;
                }
                if (actor !== owner) {
                    // Twin Riposte: a critical miss against the parrying ranger.
                    if (has("twin-riposte") && target === owner && actor.side !== owner.side && degree === 0 && isUp(owner) && isUp(actor)) {
                        const melee = closeStrike(owner, actor);
                        const ok = h.parry || has("improved-twin-riposte-ranger");
                        if (melee && ok && distance(owner, actor) <= (isRanged(melee) ? 5 : melee.reach ?? 5) && (h.ripostes > 0 || !owner.reactionUsed)) {
                            if (h.ripostes > 0) h.ripostes -= 1;
                            else owner.reactionUsed = true;
                            strikeAction(fight, owner, { action: adjusted(owner, melee, actor, 0), targets: [actor] }, { attacksMade: 0, reaction: true });
                        }
                    }
                    return;
                }
                if (h.mark?.target === target && degree >= 2 && action.id !== "vindicators-mark-ray") h.mark.dismissable = true;
                if (!isPrey(owner, target) || degree < 2) return;
                h.hits += 1;
                // Ranger Weapon Expertise: the sword group's critical specialization against the prey.
                if (degree === 3 && level >= 5 && action.group === "sword" && isUp(target)) {
                    addCondition(target, { slug: "off-guard", source: owner.id, expiry: { of: owner.id, phase: "start", turns: 1 }, feature: "ranger-weapon-expertise" });
                }
                if (isRanged(action)) {
                    h.rangedHits += 1;
                    const twice = degree === 3 || h.rangedHits >= 2;
                    if (has("greater-distracting-shot") && isUp(target)) {
                        addCondition(target, { slug: "off-guard", source: owner.id, expiry: { of: owner.id, phase: twice ? "end" : "start", turns: 1 }, feature: "greater-distracting-shot" });
                    } else if (has("distracting-shot") && twice && isUp(target)) {
                        addCondition(target, { slug: "off-guard", source: owner.id, expiry: { of: owner.id, phase: "start", turns: 1 }, feature: "distracting-shot" });
                    }
                }
            },
        },
    };

    /** The Strike a reaction makes: a melee one; with Snap Shot (6th) the ranged weapon, at an adjacent creature. */
    function closeStrike(owner, t) {
        const strikes = owner.spec.actions.filter((a) => a.kind === "strike" && !a.haft);
        return strikes.find((a) => !isRanged(a)) ?? (has("snap-shot") && distance(owner, t) <= 5 && huntOf(owner).loaded ? strikes[0] : undefined);
    }

    /** Side by Side: the ranger and its companion, both beside one foe, flank it. */
    function sideBySide(fight, owner, striker, action, t) {
        if (!has("side-by-side-ranger") || !t || action.kind !== "strike" || isRanged(action)) return;
        const comp = companionOf(fight, owner);
        if (!comp || !isUp(comp) || !isUp(owner)) return;
        const other = striker === owner ? comp : owner;
        if (distance(striker, t) <= 5 && distance(other, t) <= 5) {
            addEffect(t, { slug: "side-by-side", feature: "side-by-side-ranger", modifiers: [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }] }, owner.id);
        }
    }

    function monsterBonus(owner, actor, t) {
        const h = huntOf(owner);
        const told = h.monster.get(t);
        if (!told || told.used.has(actor.id)) return;
        told.used.add(actor.id);
        if (has("monster-warden")) h.warded.add(`${actor.id}:${t.id}`);
        addEffect(actor, { slug: "monster-hunter", feature: "monster-hunter", modifiers: [{ domains: ["attack"], value: told.bonus, type: "circumstance" }] }, owner.id);
    }

    return { adjusted, lentAdjusted, companionAdjusted, plugin, monsterBonus, huntOf, isPrey, edge, edges: has("manifold-edge") ? ["flurry", "precision", "outwit"] : null };
}

/** Whether a Strike with `action` can reach `target` now (the policy's own test). */
function inReach(actor, action, target) {
    if ((action.reload && !huntOf(actor).loaded) || (action.haft && !huntOf(actor).haft)) return false;
    const d = distance(actor, target);
    return isRanged(action) ? d <= (action.range ?? 30) * 6 : d <= (action.reach ?? 5);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Actions                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

/** A flourish leads the turn; while planning it is offered only before the plan has attacked. */
function flourishGate() {
    const planStart = new WeakMap();
    return (actor, state) => {
        const h = huntOf(actor);
        if (state === actor) return !h.flourished;
        if (!planStart.has(state)) planStart.set(state, state.attacksMade);
        return state.attacksMade === planStart.get(state) && (h.fresh || !h.flourished);
    };
}

/** Hunted Shot or Twin Takedown: two Strikes at the prey for one action, once a turn (flourish). */
function flourishAction(id, weapon, hunter, second = weapon) {
    const allowed = flourishGate();
    return {
        id, kind: "custom", cost: 1, traits: ["flourish", "attack"], attacksCounted: 2,
        candidates: (fight, actor, state) => huntOf(actor).prey.filter((p) => isUp(p) && allowed(actor, state) && inReach(actor, weapon, p) && inReach(actor, second, p)).map((p) => ({ targets: [p] })),
        score: (fight, actor, cand, state) => {
            const prey = cand.targets[0];
            const h = huntOf(actor);
            const m = state.attacksMade;
            const first = hunter.adjusted(actor, weapon, prey, m, h.hits);
            const look = strikeOutlook(fight, actor, first, prey, { attacksMade: m });
            const hit = look.p[2] + look.p[3];
            const s = (action, am) => scoreOf(fight, actor, { action, targets: [prey] }, { attacksMade: am, actionsLeft: state.actionsLeft });
            return s(first, m)
                + hit * s(hunter.adjusted(actor, second, prey, m + 1, h.hits + 1), m + 1)
                + (1 - hit) * s(hunter.adjusted(actor, second, prey, m + 1, h.hits), m + 1);
        },
        run: (fight, actor, choice) => {
            const h = huntOf(actor);
            h.flourished = true;
            const prey = choice.targets[0];
            for (let i = 0; i < 2; i++) {
                if (!isUp(actor) || !isUp(prey)) break;
                strikeAction(fight, actor, { action: hunter.adjusted(actor, i ? second : weapon, prey, actor.attacksMade), targets: [prey] });
            }
        },
    };
}

/** A single Strike at the prey with its own rider: Hunter's Aim (+2), Deadly Aim (−2, + damage, flourish), Second Sting. */
function preyStrikeAction({ id, cost, traits, weapon, hunter, attack = 0, damage = 0, flourish = false, press = false, onFailure = null, keen = null }) {
    const allowed = flourish ? flourishGate() : () => true;
    const shape = (actor, prey, am) => {
        const a = hunter.adjusted(actor, weapon, prey, am);
        return { ...a, ...keen, attack: a.attack + attack, damage: damage ? `${a.damage}+${damage}` : a.damage };
    };
    return {
        id, kind: "custom", cost, traits: [...traits, "attack"],
        candidates: (fight, actor, state) => {
            if (press && state.attacksMade === 0) return [];
            if (!allowed(actor, state)) return [];
            return huntOf(actor).prey.filter((p) => isUp(p) && inReach(actor, weapon, p)).map((p) => ({ targets: [p] }));
        },
        score: (fight, actor, cand, state) => {
            const prey = cand.targets[0];
            const a = shape(actor, prey, state.attacksMade);
            let v = scoreOf(fight, actor, { action: a, targets: [prey] }, state);
            if (onFailure) v += strikeOutlook(fight, actor, a, prey, { attacksMade: state.attacksMade }).p[1] * Math.min(prey.hp, onFailure);
            return v;
        },
        run: (fight, actor, choice) => {
            const prey = choice.targets[0];
            if (flourish) huntOf(actor).flourished = true;
            const r = strikeAction(fight, actor, { action: shape(actor, prey, actor.attacksMade), targets: [prey] });
            if (onFailure && r?.degree === 1 && isUp(prey)) dealDamage(fight, { actor, target: prey, byType: new Map([[weapon.type, onFailure]]), feature: id });
        },
    };
}

/** Several Strikes in one activity: Impossible Flurry, Impossible Volley, Penetrating Shot. */
function multiStrikeAction({ id, cost, traits, weapon, hunter, plan, flourish = false }) {
    const allowed = flourish ? flourishGate() : () => true;
    return {
        id, kind: "custom", cost, traits: [...traits, "attack"], attacksCounted: 2,
        candidates: (fight, actor, state) => {
            if (!allowed(actor, state)) return [];
            return foesOf(fight, actor).filter((f) => inReach(actor, weapon, f)).map((f) => ({ targets: [f] })).filter((c) => plan(fight, actor, c.targets[0], state.attacksMade).length);
        },
        score: (fight, actor, cand, state) => plan(fight, actor, cand.targets[0], state.attacksMade)
            .reduce((s, [t, am, bonus]) => s + scoreOf(fight, actor, { action: { ...hunter.adjusted(actor, weapon, t, am), attack: hunter.adjusted(actor, weapon, t, am).attack + bonus }, targets: [t] }, { attacksMade: am, actionsLeft: state.actionsLeft }), 0),
        run: (fight, actor, choice) => {
            if (flourish) huntOf(actor).flourished = true;
            const steps = plan(fight, actor, choice.targets[0], actor.attacksMade);
            const after = actor.attacksMade + 2;
            for (const [t, am, bonus] of steps) {
                if (!isUp(actor) || !isUp(t)) continue;
                const a = hunter.adjusted(actor, weapon, t, am);
                strikeAction(fight, actor, { action: { ...a, attack: a.attack + bonus }, targets: [t] }, { attacksMade: am });
            }
            actor.attacksMade = Math.max(actor.attacksMade, after);
        },
    };
}

/**
 * Hunt Prey, offered when the ranger has fewer living prey than it may hold, on the foes its Strike would do most to.
 * Scored as the greedy plan with that prey (the actions left after this one, plus most of next turn's gain) against
 * the plan without it, so it is taken exactly when naming the prey pays for its action. Monster Hunter's Recall
 * Knowledge rides along.
 */
function huntPreyAction(weapon, { swift, hasSwift, count, monster, nature, hunter, share }) {
    /** Manifold Edge: the edge that plans best on the prey just named. */
    const pickEdge = (fight, actor) => {
        const h = huntOf(actor);
        if (!hunter.edges) return;
        const left = actor.actionsLeft;
        h.planning = h.fresh = true;
        const worth = (e) => { h.edge = e === hunter.edge ? null : e; return planValue(fight, actor, 3, 0); };
        const best = hunter.edges.map((e) => [e, worth(e) * (e === hunter.edge ? 1.02 : 1)]).sort((a, b) => b[1] - a[1])[0][0];
        Object.assign(h, { edge: best === hunter.edge ? null : best, planning: false, fresh: false });
        actor.actionsLeft = left;
    };
    const pickFor = (fight, actor) => {
        const h = huntOf(actor);
        const keep = h.prey.filter(isUp);
        const foes = foesOf(fight, actor).filter((f) => !keep.includes(f));
        const reachable = foes.filter((f) => inReach(actor, weapon, f));
        const pool = reachable.length ? reachable : foes;
        const ranked = pool.map((f) => [f, reachable.length ? scoreOf(fight, actor, { action: weapon, targets: [f] }, actor) : -distance(actor, f)]).sort((a, b) => b[1] - a[1]);
        return [...keep, ...ranked.slice(0, count - keep.length).map(([f]) => f)];
    };
    return {
        id: swift ? "hunt-prey-swift" : "hunt-prey", kind: "custom", cost: swift ? 0 : 1, traits: ["concentrate"],
        candidates: (fight, actor, state) => {
            const h = huntOf(actor);
            if (h.planning || state !== actor) return [];
            if (h.prey.filter(isUp).length >= Math.min(count, foesOf(fight, actor).length) && h.prey.some(isUp)) return [];
            const first = h.acted === 0 && actor.actionsLeft === 3;
            if (swift ? !first : hasSwift && first) return [];
            const targets = pickFor(fight, actor);
            return targets.length ? [{ targets }] : [];
        },
        score: (fight, actor, cand, state) => {
            const h = huntOf(actor);
            const saved = { prey: h.prey, hits: h.hits };
            const n = state.actionsLeft;
            const m = state.attacksMade;
            const left = n - (swift ? 0 : 1);
            h.planning = true;
            try {
                const bestNow = planValue(fight, actor, 1, m);
                const without = planValue(fight, actor, n, m);
                h.fresh = true;
                const nextWithout = planValue(fight, actor, 3, 0);
                Object.assign(h, { prey: cand.targets, hits: 0 });
                const nextWith = planValue(fight, actor, 3, 0);
                h.fresh = false;
                const withPrey = left > 0 ? planValue(fight, actor, left, m) : 0;
                return bestNow + withPrey - without + 0.8 * Math.max(0, nextWith - nextWithout) + 0.1;
            } finally {
                Object.assign(h, saved, { planning: false, fresh: false });
            }
        },
        run: (fight, actor, choice) => {
            const h = huntOf(actor);
            Object.assign(h, { prey: choice.targets, hits: 0 });
            pickEdge(fight, actor);
            // shared-prey.json (14th): one prey named, and an ally hunts it too, with the edge, until the next.
            if (share) {
                h.lent.clear();
                const a = choice.targets.length === 1 && share(fight, actor);
                if (a) h.lent.set(a.id, { turns: null, hits: 0 });
            }
            // Monster Hunter: Recall Knowledge on the prey as part of the action; a critical success (a success too
            // with Master Monster Hunter) gives the ranger and its allies +1 (+2 legendary) to their next attack on it.
            if (!monster) return;
            for (const t of choice.targets.slice(0, 1)) {
                if (h.monster.has(t)) continue;
                const r = resolveRoll(fight, {
                    actor, kind: "check", roller: actor, rollBase: nature, rollDomains: DOMAINS.skill("nature"), rollExtra: [],
                    dcOwner: null, dcBase: levelDC(t.level), dcDomains: [], dcExtra: [],
                });
                fileCredits(fight, actor, r);
                if (r.degree === 3 || (r.degree === 2 && monster.master)) h.monster.set(t, { bonus: monster.bonus, used: new Set() });
            }
        },
    };
}

/** src/module/dc.ts `dcByLevel`. */
const DC_BY_LEVEL = [13, 14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
const levelDC = (level) => DC_BY_LEVEL[Math.max(-1, Math.min(25, level)) + 1];

/** Twin Parry: +1 circumstance AC until the start of the next turn. */
function twinParryAction() {
    return {
        id: "twin-parry", kind: "custom", cost: 1, traits: [],
        candidates: (fight, actor) => (huntOf(actor).parry || !foesOf(fight, actor).some((f) => distance(actor, f) <= 10) ? [] : [{ targets: [] }]),
        score: (fight, actor) => 0.08 * pressureOn(fight, actor),
        run: (fight, actor) => {
            huntOf(actor).parry = true;
            addEffect(actor, { slug: "twin-parry", feature: "twin-parry", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }] }, actor.id);
        },
    };
}

/** Gravity Weapon (Initiate Warden): a focus spell, the first weapon Strike each round +2 per die for a minute. */
function gravityWeaponAction(dice) {
    return {
        id: "gravity-weapon", kind: "custom", cost: 1, traits: ["focus"], resource: { focus: 1 },
        candidates: (fight, actor) => (huntOf(actor).gravity ? [] : [{ targets: [] }]),
        score: (fight, actor) => (foesOf(fight, actor).length ? 2 * dice * Math.min(4, 1 + foesOf(fight, actor).reduce((s, f) => s + f.hp, 0) / 60) * 0.6 : 0),
        run: (fight, actor) => {
            const h = huntOf(actor);
            h.gravity = true;
            h.gravityDice = dice;
        },
    };
}

/** Vindicator's Mark: a spell attack on the prey; a hit adds damage to the ranger's weapons for the fight; Dismiss for spirit damage after a weapon hit. */
function vindicatorsMarkActions({ level, spellAttack, edgeBonus, markBonus }) {
    const rank = Math.ceil(level / 2);
    const steps = Math.floor((rank - 1) / 2);
    const initial = `${2 + 2 * steps}d4`;
    const dismiss = `${Math.ceil(rank / 2) + 1 + steps}d6`;
    const ray = { id: "vindicators-mark-ray", kind: "strike", attack: spellAttack + edgeBonus, damage: initial, type: "spirit", traits: ["attack", "focus", "manipulate"], range: 60 };
    const mark = {
        id: "vindicators-mark", kind: "custom", cost: 2, traits: ["attack", "focus", "manipulate"], resource: { focus: 1 },
        candidates: (fight, actor) => {
            const h = huntOf(actor);
            if (h.mark && isUp(h.mark.target)) return [];
            return h.prey.filter((p) => isUp(p) && distance(actor, p) <= 60).map((p) => ({ targets: [p] }));
        },
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const look = strikeOutlook(fight, actor, ray, t, { attacksMade: state.attacksMade });
            const hit = look.p[2] + look.p[3];
            const strikesLeft = Math.min(8, Math.ceil(t.hp / 15));
            return scoreOf(fight, actor, { action: ray, targets: [t] }, state) + hit * (markBonus * strikesLeft * 0.6 + 0.5 * 3.5 * (Math.ceil(rank / 2) + 1 + steps));
        },
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            const r = strikeAction(fight, actor, { action: ray, targets: [t] });
            if (r?.degree >= 2 && isUp(t)) huntOf(actor).mark = { target: t, dismissable: false };
        },
    };
    const dismissAction = {
        id: "dismiss-vindicators-mark", kind: "custom", cost: 1, traits: ["concentrate"],
        candidates: (fight, actor) => {
            const m = huntOf(actor).mark;
            return m?.dismissable && isUp(m.target) ? [{ targets: [m.target] }] : [];
        },
        score: (fight, actor, cand) => Math.min(cand.targets[0].hp, 3.5 * (Math.ceil(rank / 2) + 1 + steps)) - (cand.targets[0].hp > 40 ? markBonus * 2 : 0),
        run: (fight, actor, choice) => {
            huntOf(actor).mark = null;
            dealDamage(fight, { actor, target: choice.targets[0], byType: new Map([["spirit", rollDice(dismiss, fight.rng)]]), feature: "vindicators-mark" });
        },
    };
    return [mark, dismissAction];
}

const rollDice = (formula, rng) => {
    const [n, d] = formula.split("d").map(Number);
    let t = 0;
    for (let i = 0; i < n; i++) t += rng.die(d);
    return t;
};

/* ------------------------------------------------------------------------------------------------ */
/*  The spec                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "ranger" } = {}) {
    const edge = meta.subclasses.includes(subclass) ? subclass : meta.defaultSubclass;
    const feats = featsAt(edge, level, picks);
    const lineId = ["crossbow", "polearm"].includes(picks[0]) ? picks[0] : feats.has("twin-takedown") || feats.has("twin-parry") && !feats.has("hunted-shot") && !feats.has("animal-companion-ranger") ? "twin" : "bow";
    const line = WEAPON_LINES[lineId];
    const attributes = edge === "vindicator" ? { ...line.attributes, wis: "mid" } : line.attributes;
    const ranks = classData("ranger").ranks;
    const armor = bestArmor(attribute(attributes.dex, level));
    const wardens = (edge === "vindicator" ? 1 : 0) + ["initiate-warden", "advanced-warden", "masterful-warden", "peerless-warden"].filter((f) => feats.has(f)).length;
    const c = chassisFor("ranger", {
        level, key: line.key, attributes, spellAttribute: "wis",
        armor: { category: armor.category, item: armor.item, dexCap: armor.dexCap },
        weapon: { category: "martial" },
        overrides: wardens ? { spell: { ...ranks.spellcasting, 1: 1 } } : {},
    });
    const backstab = line.weapon.traits.includes("backstabber") ? [{ formula: level >= 16 ? "2" : "1", type: line.weapon.type, precision: true, when: "off-guard" }] : null;
    const weapon = { ...weaponStrike(c, { ...line.weapon, ...(backstab ? { extra: backstab } : {}) }), group: line.weapon.group, ...(line.weapon.reload ? { reload: line.weapon.reload } : {}) };
    // far-shot.json (4th): twice the range increment.
    if (weapon.range && feats.has("far-shot")) weapon.range *= 2;
    const haft = lineId === "polearm" && feats.has("haft-striker-stance")
        ? { ...weaponStrike(c, { id: "haft", die: "d4", type: "bludgeoning", traits: ["agile", "finesse"], attribute: "str" }), group: "club", haft: true } : null;
    const markBonus = 2 + Math.floor((Math.ceil(level / 2) - 1) / 2);
    const hunter = makeHunter({ level, edge, weaponRank: c.weaponRank, armorRank: at(ranks[armor.category], level), feats, markBonus });
    const swift = level >= (featureLevel("ranger", /^Swift Prey/) ?? 19);
    const preyCount = feats.has("triple-threat") ? 3 : feats.has("double-prey") ? 2 : 1;
    const nature = skillModifier(c.attr.wis, secondarySkill(level), level);
    const monster = feats.has("monster-hunter") ? { master: feats.has("master-monster-hunter"), bonus: feats.has("legendary-monster-hunter") ? 2 : 1 } : null;
    const dice = runes.strikingDice(level);

    const skills = {
        survival: skillModifier(c.attr.wis, primarySkill(level), level),
        nature,
        stealth: skillModifier(c.attr.dex, feats.has("camouflage") ? primarySkill(level) : secondarySkill(level), level),
        athletics: skillModifier(c.attr.str, 1, level),
        deception: skillModifier(c.attr.cha, feats.has("crossbow-ace") ? secondarySkill(level) : 0, level),
    };
    const rank = Math.ceil(level / 2);
    const claw = weaponStrike(c, { id: "animal-claws", die: "d6", type: "slashing", traits: ["agile", "finesse", "unarmed"], attribute: line.key === "dex" ? "dex" : "str", damageAttribute: "str" });
    const cfg = { feats, weapon, rank, edge, level, skills, haft, precisionDice: precisionDice(level, 0, false), claws: { ...claw, group: "brawling" } };
    const share = feats.has("shared-prey") ? (fight, actor) => bestPartner(fight, actor, cfg) : null;
    const hunt = { count: preyCount, monster, nature, hunter, share };
    const actions = [weapon, ...(haft ? [haft] : []), huntPreyAction(weapon, { swift: false, hasSwift: swift, ...hunt }), ...extraActions(hunter, cfg)];
    if (swift) actions.push(huntPreyAction(weapon, { swift: true, hasSwift: true, ...hunt }));
    // skirmish-strike.json (6th): Step and Strike, or Strike and Step, for one action; the Step closes a 5-foot gap for a melee weapon and is a free kite for a ranged one.
    if (feats.has("skirmish-strike")) {
        const allowed = flourishGate();
        actions.push({
            id: "skirmish-strike", name: "Skirmish Strike", feature: "skirmish-strike", kind: "custom", cost: 1, traits: ["attack", "flourish"],
            candidates: (fight, actor, state) => (!allowed(actor, state) || (weapon.reload && !huntOf(actor).loaded) ? [] : foesOf(fight, actor).filter((f) => distance(actor, f) <= (isRanged(weapon) ? (weapon.range ?? 30) : (weapon.reach ?? 5) + 5)).map((f) => ({ targets: [f] }))),
            // The Step is worth something when it closes a melee weapon's gap, or opens one from a foe beside an archer.
            score: (fight, actor, cand, state) => {
                const t = cand.targets[0];
                const beside = isRanged(weapon) ? foesOf(fight, actor).some((f) => isUp(f) && distance(actor, f) <= 5) : !withinReach(actor, t, weapon.reach ?? 5);
                return scoreOf(fight, actor, { action: hunter.adjusted(actor, weapon, t, state.attacksMade), targets: [t] }, state) + (beside ? 0.3 * threatPerAction(fight, actor) : 0.01);
            },
            run: (fight, actor, choice) => {
                huntOf(actor).flourished = true;
                const t = choice.targets[0];
                if (!isRanged(weapon) && !withinReach(actor, t, weapon.reach ?? 5)) gridMove(fight, actor, t, 5, 5);
                strikeAction(fight, actor, { action: hunter.adjusted(actor, weapon, t, actor.attacksMade), targets: choice.targets });
                const near = isRanged(weapon) && foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 5)[0];
                if (near && isUp(actor)) retreat(null, actor, near, 5);
            },
        });
    }
    if (feats.has("hunted-shot") && lineId === "bow") actions.push(flourishAction("hunted-shot", weapon, hunter));
    if (feats.has("twin-takedown") && (lineId === "twin" || haft)) actions.push(flourishAction("twin-takedown", weapon, hunter, haft ?? weapon));
    const ranged = isRanged(weapon);
    const volleys = lineId === "bow";
    if (ranged && feats.has("hunters-aim")) actions.push(preyStrikeAction({ id: "hunters-aim", cost: 2, traits: ["concentrate"], weapon, hunter, attack: 2, keen: { ignoresConcealed: true, ignoresCover: true } }));
    if (ranged && feats.has("deadly-aim")) actions.push(preyStrikeAction({ id: "deadly-aim", cost: 1, traits: ["flourish"], weapon, hunter, attack: -2, damage: at({ 8: 4, 11: 6, 15: 8 }, level), flourish: true }));
    if (!ranged && feats.has("second-sting")) {
        const flat = Number(weapon.damage.match(/[+-]\d+$/)?.[0] ?? 0);
        if (flat > 0) actions.push(preyStrikeAction({ id: "second-sting", cost: 1, traits: ["press"], weapon, hunter, press: true, onFailure: flat }));
    }
    if (lineId === "twin" && feats.has("twin-parry")) actions.push(twinParryAction());
    if (lineId === "twin" && feats.has("impossible-flurry")) {
        actions.push(multiStrikeAction({
            id: "impossible-flurry", cost: 3, traits: ["flourish"], weapon, hunter, flourish: true,
            plan: (fight, actor, t) => [[t, 1, 0], [t, 1, 0], [t, 2, 0], [t, 2, 0], [t, 2, 0], [t, 2, 0]],
        }));
    }
    if (volleys && feats.has("impossible-volley")) {
        actions.push(multiStrikeAction({
            id: "impossible-volley", cost: 3, traits: ["flourish"], weapon, hunter, flourish: true,
            plan: (fight, actor, t, am) => {
                const caught = foesOf(fight, actor).filter((f) => distance(f, t) <= 10).sort((a, b) => distance(a, t) - distance(b, t)).slice(0, AREA_CAP.burst(10));
                return caught.length >= 2 ? caught.map((f) => [f, am, -2]) : [];
            },
        }));
    }
    if (ranged && feats.has("penetrating-shot")) {
        actions.push(multiStrikeAction({
            id: "penetrating-shot", cost: 2, traits: [], weapon, hunter,
            plan: (fight, actor, t, am) => {
                if (!isPrey(actor, t)) return [];
                const other = foesOf(fight, actor).find((f) => f !== t && distance(actor, f) <= distance(actor, t));
                return other ? [[other, am, 0], [t, am, 0]] : [];
            },
        }));
    }
    if (feats.has("initiate-warden")) actions.push(gravityWeaponAction(dice));
    if (edge === "vindicator") actions.push(...vindicatorsMarkActions({ level, spellAttack: c.spellAttack, edgeBonus: level >= 17 ? 2 : 1, markBonus }));

    const companions = [];
    if (feats.has("animal-companion-ranger")) {
        companions.push(bearCompanion(level, feats, seat));
        actions.push(commandAction({ id: "command-animal", feature: "animal-companion-ranger" }));
        if (feats.has("companions-cry")) actions.push(commandAction({ id: "companions-cry", cost: 2, actions: 3, feature: "companions-cry" }));
    }

    const modelled = ["Hunt Prey", "Hunter's Edge", { flurry: "Flurry", precision: "Precision", outwit: "Outwit", vindicator: "Vindicator" }[edge], "Ranger Weapon Expertise"];
    if (level >= 17) modelled.push("Masterful Hunter");
    if (swift) modelled.push("Swift Prey");
    const unmodelledList = [];
    for (const f of feats) {
        if (meta.handles.includes(f)) modelled.push(paizoItem(f)?.name ?? f);
        else if (MARKS[f]?.status === "unmodelled") unmodelledList.push({ item: paizoItem(f)?.name ?? f, what: MARKS[f].reason });
    }

    return {
        id: seat, name: "Ranger", side: "party", level, ...line.formation,
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        ...(wardens ? { tradition: "primal", spellDC: c.spellDC, resources: { focus: Math.min(3, wardens) } } : {}),
        skills,
        ...(feats.has("blind-fight") ? { blindFight: true } : {}),
        ...(feats.has("scouts-warning") ? { warnsAllies: 1 } : {}),
        saveAdjustments: saveAdjustmentsAt("ranger", level),
        actions,
        companions,
        plugins: [hunter.plugin, extraPlugin(hunter, cfg)],
        policy: {
            // A Strike is scored as it will be rolled: volley, and the edge against the prey.
            score: (cand, { fight, actor, state, helpers }) => {
                if (cand.action.kind !== "strike") return undefined;
                // An empty crossbow, or a haft out of its stance.
                if (!inReach(actor, cand.action, cand.targets[0]) && (cand.action.reload || cand.action.haft)) return 0;
                const action = hunter.adjusted(actor, cand.action, cand.targets[0], state.attacksMade);
                if (action === cand.action) return undefined;
                return helpers.scoreOf(fight, actor, { ...cand, action }, state);
            },
        },
        coverage: { modelled, unmodelled: unmodelledList },
        notes: { edge, line: lineId, armor: armor.name, weapon: line.weapon.id, feats: [...feats], companion: companions[0]?.notes.stage },
    };
}
