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
import { distance, foesOf, hasTrait, isRanged, isUp } from "../engine/state.mjs";
import { moveToward as gridMove } from "../engine/grid.mjs";
import { planValue, pressureOn, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { paizoItem } from "../catalogue.mjs";
import { chassisFor, classData, featureLevel, primarySkill, saveAdjustmentsAt, secondarySkill, skillModifier } from "./paizo.mjs";

/* ------------------------------------------------------------------------------------------------ */
/*  The Default lines, the Slots, the Catalogue                                                     */
/* ------------------------------------------------------------------------------------------------ */

const ARCHER = { 1: "hunted-shot", 2: "hunters-aim", 4: "far-shot", 6: "skirmish-strike", 8: "deadly-aim", 10: "penetrating-shot", 12: "distracting-shot", 14: "sense-the-unseen", 16: "greater-distracting-shot", 18: "impossible-volley", 20: "legendary-shot" };

const LINES = {
    flurry: ARCHER,
    precision: { 1: "animal-companion-ranger", 2: "hunters-aim", 4: "companions-cry", 6: "mature-animal-companion-ranger", 8: "wardens-boon", 10: "incredible-companion-ranger", 12: "double-prey", 14: "shared-prey", 16: "specialized-companion-ranger", 18: "masterful-companion", 20: "triple-threat" },
    outwit: { 1: "twin-takedown", 2: "favored-terrain", 4: "twin-parry", 6: "skirmish-strike", 8: "blind-fight", 10: "twin-riposte", 12: "double-prey", 14: "sense-the-unseen", 16: "improved-twin-riposte-ranger", 18: "impossible-flurry", 20: "ultimate-skirmisher" },
    vindicator: { ...ARCHER, 2: "vindicator-dedication" },
};

/** Class feats this spec plays, by the Slot they first fit. */
const PLAYED = {
    1: ["hunted-shot", "twin-takedown", "animal-companion-ranger", "monster-hunter", "initiate-warden"],
    2: ["hunters-aim"],
    4: ["companions-cry", "disrupt-prey", "twin-parry", "favored-prey"],
    6: ["mature-animal-companion-ranger"],
    8: ["deadly-aim"],
    10: ["incredible-companion-ranger", "penetrating-shot", "twin-riposte", "master-monster-hunter"],
    12: ["distracting-shot", "double-prey", "second-sting", "side-by-side-ranger"],
    14: [],
    16: ["greater-distracting-shot", "improved-twin-riposte-ranger", "specialized-companion-ranger", "legendary-monster-hunter"],
    18: ["impossible-flurry", "impossible-volley", "masterful-companion"],
    20: ["triple-threat"],
};

const FEATURES = [
    "hunt-prey", "hunters-edge", "flurry", "precision", "outwit", "vindicator", "warden-spells",
    "masterful-hunter", "masterful-hunter-flurry", "masterful-hunter-precision", "masterful-hunter-outwit", "swift-prey",
    "ranger-weapon-expertise", "weapon-specialization", "greater-weapon-specialization", "will-expertise", "perception-mastery",
    "perception-legend", "ranger-expertise", "medium-armor-expertise", "martial-weapon-mastery", "medium-armor-mastery",
];

const inert = (reason) => ({ status: "inert", reason });
const unmodelled = (reason) => ({ status: "unmodelled", reason });

const MARKS = {
    "crossbow-ace": inert("crossbows; no ranger line carries one"),
    "animal-empathy-ranger": inert("talking to animals; nothing in a fight"),
    "favored-terrain": inert("difficult terrain; no benchmark battlefield has it"),
    "monster-warden": unmodelled("+2 AC or save after Monster Hunter's bonus; not written"),
    "quick-draw": inert("drawing a weapon; every line starts armed"),
    "advanced-warden": unmodelled("the advanced warden spells (Animal Feature, Enlarge Companion, Hunter's Luck, Soothing Mist); not written"),
    "far-shot": inert("range increments; the benchmark's distances sit in the first increment"),
    "natural-conduit": unmodelled("a spell's origin moved to an animal; positioning, not written"),
    "wolf-in-sheeps-clothing": inert("a disguise; nothing in a fight"),
    "haft-striker-stance": unmodelled("a two-handed hammer, spear or polearm's haft; no ranger line wields one"),
    "running-reload": inert("reloading; no ranger line carries a reload weapon"),
    "scouts-warning": unmodelled("+1 to allies' initiative; initiative bonuses are not modelled"),
    "additional-recollection": inert("information only: a second Recall Knowledge tells the party what the policy already reads from the creature"),
    "animal-strength": unmodelled("needs the Animal Feature warden spell"),
    "masterful-warden": unmodelled("the master warden spells; not written"),
    "nature-prowler": unmodelled("needs to start hidden; stealth in combat is not modelled"),
    "snap-shot": inert("a Strike reaction with a bow; no archer line takes a Strike reaction"),
    "swift-tracker": inert("tracking; an exploration activity"),
    "intensified-element-stance": unmodelled("elemental medicine against certain creatures; not written"),
    "hazard-finder": inert("hazards; no benchmark encounter has one"),
    "terrain-master": inert("favored terrain; no benchmark battlefield has difficult terrain"),
    "wardens-boon": unmodelled("lends Hunt Prey and the edge to an ally for a turn; not written"),
    "blind-fight": unmodelled("not played: «concealed and hidden attackers; no benchmark creature conceals itself» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)"),
    "cant-you-see": inert("Point Out and Seek; stealth in combat is not modelled"),
    "eerie-environs": unmodelled("Demoralize while hidden; stealth in combat is not modelled"),
    "eerie-traces": inert("an exploration activity"),
    camouflage: inert("Hide without cover; stealth in combat is not modelled"),
    "peerless-warden": unmodelled("the peerless warden spells; not written"),
    "wardens-step": inert("an exploration activity"),
    "eerie-proclamation": unmodelled("a cursed square; terrain is not modelled"),
    "haft-beatdown": unmodelled("needs Haft Striker Stance"),
    "obscured-emergence": unmodelled("concealment after leaving hiding; stealth in combat is not modelled"),
    "wardens-focus": unmodelled("Refocus restores every point; the rest model restores one"),
    "shared-prey": unmodelled("lends Hunt Prey and the edge to an ally; not written"),
    "stealthy-companion": inert("the companion Hides without cover; stealth in combat is not modelled"),
    "wardens-guidance": unmodelled("not played: «allies' Seek; no benchmark creature hides» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)"),
    "sense-the-unseen": unmodelled("not played: «undetected creatures; none in the benchmark» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)"),
    "wardens-reload": inert("reloading; no ranger line carries a reload weapon"),
    "manifold-edge": unmodelled("a second edge chosen per Hunt Prey; not written"),
    "perfect-shot": inert("needs a reload weapon; no ranger line carries one"),
    "shadow-hunter": unmodelled("concealed in natural terrain; terrain is not modelled"),
    "legendary-shot": inert("range increments; the benchmark's distances sit in the first increment"),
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
    defaultSubclass: "flurry",
    slots: Object.fromEntries(Object.entries(PLAYED).map(([l, list]) => {
        const def = LINES.flurry[l];
        return [l, [def, ...list.filter((s) => s !== def)]];
    })),
    handles: [...FEATURES, ...Object.values(PLAYED).flat()],
    marks: MARKS,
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
    return { prey: [], hits: 0, flourished: false, acted: 0, planning: false, fresh: false, rangedHits: 0, monster: new Map(), mark: null, gravity: false, gravityUsed: false, parry: false, ripostes: 0, compHits: 0 };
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
    const outwitAC = level >= 17 && armorRank >= 3 ? 2 : 1;
    const flurry = edge === "flurry";
    const precision = edge === "precision";
    const outwit = edge === "outwit";
    const companionFeat = has("animal-companion-ranger");

    /** The Strike as it is rolled against `target`: volley, the edge against the prey, the mark, Gravity Weapon. */
    const adjusted = (actor, action, target, attacksMade, hits = huntOf(actor).hits) => {
        const h = huntOf(actor);
        const traits = action.traits ?? [];
        let attack = action.attack;
        let extra = action.extra;
        if (traits.includes("volley-30") && distance(actor, target) <= 30) attack -= 2;
        if (isPrey(actor, target)) {
            if (flurry) attack += flurryOffset(level, weaponRank, traits, attacksMade);
            if (precision) {
                const n = precisionDice(level, hits);
                if (n) extra = [...(extra ?? []), { formula: `${n}d8`, type: action.type, precision: true }];
            }
        }
        if (h.mark?.target === target) extra = [...(extra ?? []), { formula: String(markBonus), type: action.type }];
        return attack === action.attack && extra === action.extra ? action : { ...action, attack, extra };
    };

    /** The companion's Strike against the prey: the ranger's edge, shared (Masterful Companion adds the 17th-level part). */
    const companionAdjusted = (owner, comp, action, target) => {
        if (!isPrey(owner, target)) return action;
        const h = huntOf(owner);
        let attack = action.attack;
        let extra = action.extra;
        if (flurry) attack += flurryOffset(level, has("masterful-companion") ? 3 : 0, action.traits ?? [], comp.attacksMade);
        if (precision) {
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
                if (outwit && isPrey(owner, actor)) {
                    outwitOn(owner, owner);
                    const comp = companionFeat && companionOf(fight, owner);
                    if (comp) outwitOn(comp, owner);
                }
            },
            turnEnd: ({ fight, owner, actor }) => {
                if (outwit && isPrey(owner, actor)) {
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
                    const melee = owner.spec.actions.find((a) => a.kind === "strike" && !isRanged(a));
                    if (melee && (traits.includes("move") || traits.includes("manipulate")) && distance(owner, actor) <= (melee.reach ?? 5)) {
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
                        const melee = owner.spec.actions.find((a) => a.kind === "strike" && !isRanged(a));
                        const ok = h.parry || has("improved-twin-riposte-ranger");
                        if (melee && ok && distance(owner, actor) <= (melee.reach ?? 5) && (h.ripostes > 0 || !owner.reactionUsed)) {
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
        addEffect(actor, { slug: "monster-hunter", feature: "monster-hunter", modifiers: [{ domains: ["attack"], value: told.bonus, type: "circumstance" }] }, owner.id);
    }

    return { adjusted, companionAdjusted, plugin, monsterBonus };
}

/** Whether a Strike with `action` can reach `target` now (the policy's own test). */
function inReach(actor, action, target) {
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
function flourishAction(id, weapon, hunter) {
    const allowed = flourishGate();
    return {
        id, kind: "custom", cost: 1, traits: ["flourish", "attack"], attacksCounted: 2,
        candidates: (fight, actor, state) => huntOf(actor).prey.filter((p) => isUp(p) && allowed(actor, state) && inReach(actor, weapon, p)).map((p) => ({ targets: [p] })),
        score: (fight, actor, cand, state) => {
            const prey = cand.targets[0];
            const h = huntOf(actor);
            const m = state.attacksMade;
            const first = hunter.adjusted(actor, weapon, prey, m, h.hits);
            const look = strikeOutlook(fight, actor, first, prey, { attacksMade: m });
            const hit = look.p[2] + look.p[3];
            const s = (action, am) => scoreOf(fight, actor, { action, targets: [prey] }, { attacksMade: am, actionsLeft: state.actionsLeft });
            return s(first, m)
                + hit * s(hunter.adjusted(actor, weapon, prey, m + 1, h.hits + 1), m + 1)
                + (1 - hit) * s(hunter.adjusted(actor, weapon, prey, m + 1, h.hits), m + 1);
        },
        run: (fight, actor, choice) => {
            const h = huntOf(actor);
            h.flourished = true;
            const prey = choice.targets[0];
            for (let i = 0; i < 2; i++) {
                if (!isUp(actor) || !isUp(prey)) break;
                strikeAction(fight, actor, { action: hunter.adjusted(actor, weapon, prey, actor.attacksMade), targets: [prey] });
            }
        },
    };
}

/** A single Strike at the prey with its own rider: Hunter's Aim (+2), Deadly Aim (−2, + damage, flourish), Second Sting. */
function preyStrikeAction({ id, cost, traits, weapon, hunter, attack = 0, damage = 0, flourish = false, press = false, onFailure = null }) {
    const allowed = flourish ? flourishGate() : () => true;
    const shape = (actor, prey, am) => {
        const a = hunter.adjusted(actor, weapon, prey, am);
        return { ...a, attack: a.attack + attack, damage: damage ? `${a.damage}+${damage}` : a.damage };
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
function huntPreyAction(weapon, { swift, hasSwift, count, monster, nature }) {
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
    const lineId = feats.has("twin-takedown") || feats.has("twin-parry") && !feats.has("hunted-shot") && !feats.has("animal-companion-ranger") ? "twin" : "bow";
    const line = WEAPON_LINES[lineId];
    const attributes = edge === "vindicator" ? { ...line.attributes, wis: "mid" } : line.attributes;
    const ranks = classData("ranger").ranks;
    const armor = bestArmor(attribute(attributes.dex, level));
    const wardens = (edge === "vindicator" ? 1 : 0) + (feats.has("initiate-warden") ? 1 : 0);
    const c = chassisFor("ranger", {
        level, key: line.key, attributes, spellAttribute: "wis",
        armor: { category: armor.category, item: armor.item, dexCap: armor.dexCap },
        weapon: { category: "martial" },
        overrides: wardens ? { spell: { ...ranks.spellcasting, 1: 1 } } : {},
    });
    const weapon = { ...weaponStrike(c, line.weapon), group: line.weapon.group };
    const markBonus = 2 + Math.floor((Math.ceil(level / 2) - 1) / 2);
    const hunter = makeHunter({ level, edge, weaponRank: c.weaponRank, armorRank: at(ranks[armor.category], level), feats, markBonus });
    const swift = level >= (featureLevel("ranger", /^Swift Prey/) ?? 19);
    const preyCount = feats.has("triple-threat") ? 3 : feats.has("double-prey") ? 2 : 1;
    const nature = skillModifier(c.attr.wis, secondarySkill(level), level);
    const monster = feats.has("monster-hunter") ? { master: feats.has("master-monster-hunter"), bonus: feats.has("legendary-monster-hunter") ? 2 : 1 } : null;
    const dice = runes.strikingDice(level);

    const actions = [weapon, huntPreyAction(weapon, { swift: false, hasSwift: swift, count: preyCount, monster, nature })];
    if (swift) actions.push(huntPreyAction(weapon, { swift: true, hasSwift: true, count: preyCount, monster, nature }));
    // skirmish-strike.json (6th): Step and Strike, or Strike and Step, for one action; the Step closes a 5-foot gap for a melee weapon and is a free kite for a ranged one.
    if (feats.has("skirmish-strike")) {
        actions.push({
            id: "skirmish-strike", name: "Skirmish Strike", feature: "skirmish-strike", kind: "custom", cost: 1, traits: ["attack", "flourish"],
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= (isRanged(weapon) ? (weapon.range ?? 30) : (weapon.reach ?? 5) + 5)).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: weapon, targets: cand.targets }, state) + 0.3 * threatPerAction(fight, actor),
            run: (fight, actor, choice) => {
                if (!isRanged(weapon) && distance(actor, choice.targets[0]) > (weapon.reach ?? 5)) gridMove(fight, actor, choice.targets[0], 5, 5);
                strikeAction(fight, actor, { action: weapon, targets: choice.targets });
            },
        });
    }
    if (feats.has("hunted-shot") && lineId === "bow") actions.push(flourishAction("hunted-shot", weapon, hunter));
    if (feats.has("twin-takedown") && lineId === "twin") actions.push(flourishAction("twin-takedown", weapon, hunter));
    const ranged = lineId === "bow";
    if (ranged && feats.has("hunters-aim")) actions.push(preyStrikeAction({ id: "hunters-aim", cost: 2, traits: ["concentrate"], weapon, hunter, attack: 2 }));
    if (ranged && feats.has("deadly-aim")) actions.push(preyStrikeAction({ id: "deadly-aim", cost: 1, traits: ["flourish"], weapon, hunter, attack: -2, damage: at({ 8: 4, 11: 6, 15: 8 }, level), flourish: true }));
    if (!ranged && feats.has("second-sting")) {
        const flat = Number(weapon.damage.match(/[+-]\d+$/)?.[0] ?? 0);
        if (flat > 0) actions.push(preyStrikeAction({ id: "second-sting", cost: 1, traits: ["press"], weapon, hunter, press: true, onFailure: flat }));
    }
    if (!ranged && feats.has("twin-parry")) actions.push(twinParryAction());
    if (!ranged && feats.has("impossible-flurry")) {
        actions.push(multiStrikeAction({
            id: "impossible-flurry", cost: 3, traits: ["flourish"], weapon, hunter, flourish: true,
            plan: (fight, actor, t) => [[t, 1, 0], [t, 1, 0], [t, 2, 0], [t, 2, 0], [t, 2, 0], [t, 2, 0]],
        }));
    }
    if (ranged && feats.has("impossible-volley")) {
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
        ...(wardens ? { spellDC: c.spellDC, resources: { focus: Math.min(3, wardens) } } : {}),
        skills: {
            survival: skillModifier(c.attr.wis, primarySkill(level), level),
            nature,
            stealth: skillModifier(c.attr.dex, secondarySkill(level), level),
            athletics: skillModifier(c.attr.str, 1, level),
        },
        saveAdjustments: saveAdjustmentsAt("ranger", level),
        actions,
        companions,
        plugins: [hunter.plugin],
        policy: {
            // A Strike is scored as it will be rolled: volley, and the edge against the prey.
            score: (cand, { fight, actor, state, helpers }) => {
                if (cand.action.kind !== "strike") return undefined;
                const action = hunter.adjusted(actor, cand.action, cand.targets[0], state.attacksMade);
                if (action === cand.action) return undefined;
                return helpers.scoreOf(fight, actor, { ...cand, action }, state);
            },
        },
        coverage: { modelled, unmodelled: unmodelledList },
        notes: { edge, line: lineId, armor: armor.name, weapon: line.weapon.id, feats: [...feats], companion: companions[0]?.notes.stage },
    };
}
