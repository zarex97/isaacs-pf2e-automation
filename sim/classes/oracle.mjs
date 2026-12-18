/**
 * Oracle (Player Core 2): a spontaneous divine caster bound to a mystery and its curse. Cha key, light armour, at the
 * back. Every remaster mystery is a Subclass (eleven).
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`):
 *   - class-features/oracle-spellcasting.json — three 1st-rank slots at 1st, then four a rank (three of a rank gained at
 *     this odd level: iconics/korakai); spell-repertoire-oracle.json; signature-spells.json — read as the divine role
 *     table's heightened copies;
 *   - class-features/oracular-curse.json — cursebound abilities raise the Cursebound condition by 1 after they resolve,
 *     up to 2 (3 at 11th, Major Curse; 4 at 17th, Extreme Curse), and none can be used at the maximum; each Refocus
 *     lowers it by 1;
 *   - class-features/<mystery>.json and curse-of-*.json — each mystery's granted spells, revelation spells (initial;
 *     advanced at Advanced Revelation (6th), greater at Greater Revelation (12th), each a Focus Point, to 3), its free
 *     1st-level cursebound feat and its curse's effects by Cursebound value;
 *   - class-features/oracular-clarity.json — a 10th-rank slot at 19th;
 *   - feats/class/oracle/** for every feat played below; spells/** for every spell;
 *   - proficiencies (spellcasting expert 7, master 15, legendary 19; Mysterious Resolve 7, Greater 17) from
 *     sim/data/paizo-classes.json.
 *
 * The curse, as modelled: the policy uses a cursebound ability only while the Cursebound value stays within what its
 * mystery tolerates (blammit, Teridax: cursebound actions are worth it only with a mild curse — cosmos, time, blight
 * freely; flames and tempest to 2; ancestors and battle to 1). Curses the benchmark can feel: ancestors (clumsy),
 * ashes and tempest (−2 circumstance to the oracle's spell attacks at 2; ashes' weakness to the spellcaster's fire),
 * battle (weakness to spell damage, −1/−2 to saves), bones (−1/−2 Fortitude), flames (persistent fire each turn), life
 * (healing it receives reduced), lore (−Will). Blight's acid and poison, cosmos's enfeeblement and Speed, and time's
 * penalty against reactions are read as nothing (no benchmark creature deals those, and the oracle never Strikes).
 *
 * Approximations: Oracular Warning gives its temporary Hit Points (the initiative bonus is not modelled); Whispers of
 * Weakness lends +2 to the oracle's next attack roll this turn; Waters of Creation's 15-ft emanation is read as reaching
 * the front line; Debilitating Dichotomy's damage to the oracle is taken from its Hit Points with the degree one better.
 * A sustained spell (interstellar void, revival) is Sustained for real (engine/sustain.mjs): interstellar void's cold
 * falls on its target again at each Sustain (wizard.mjs SUSTAINED); revival's raised dead are not modelled, so it is
 * never Sustained.
 *
 * Default lines come from the guides (majority pick; the dissent beside each Slot below):
 *   blammit's "Divine Gift" remaster oracle guide (Sep 2025): https://docs.google.com/document/d/1vmy5baYDhKXjKTkAHu3QLEinagy_8MTB8-cJDy2W9CY/
 *   Paizo forums: blammit's guide thread https://paizo.com/threads/rzs5qsnl, "How is the Remastered Oracle?"
 *     https://paizo.com/threads/rzs5ouga
 *   RPGBOT oracle (pre-remaster, Oct 2023; where still true): https://rpgbot.net/p2/characters/classes/oracle/
 * Mystery tiers (blammit and the Paizo threads): cosmos, flames, time top; tempest high; bones, ashes, blight mid; life,
 * lore low; battle and ancestors bottom (Weapon Trance and the ancestors' clumsy curse).
 */
import { addCondition, addEffect, removeCondition } from "../rules/conditions.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, judge } from "../rules/degree.mjs";
import { dealDamage, heal, saveAction, strike } from "../engine/actions.mjs";
import { saveEV, strikeEV } from "../engine/ev.mjs";
import { alliesOf, distance, foesOf, isSpellFeature, isUp, saveOf } from "../engine/state.mjs";
import { paizoItem } from "../catalogue.mjs";
import { cantripRank, catalogueMarks, chassisFor, classFeatureSlugs, coverageOf, highestRank, primarySkill, saveAdjustmentsAt, skillModifier } from "./paizo.mjs";
import { domains, extraActions, extraGate, extraPlugins } from "./oracle/extras.mjs";
import { ONE_MINUTE, castSpell, casterPlugin, casterPolicy, cond, stupefied, withShapes } from "./wizard.mjs";
import { CANTRIPS, TRADITIONS, castable, repertoireActions, spellAt, spontaneousSlots } from "./casting.mjs";

/* ------------------------------------------------------------------------------------------------ */
/*  Mysteries                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

/**
 * Each mystery (class-features/<mystery>.json): roles in order of preference, its granted spells the engine plays by
 * rank, its cantrip, revelation spells [initial, advanced, greater] (null where nothing reaches a fight), its free
 * cursebound feat, its curse, and how far its curse is worth pushing (`tolerate`).
 */
const MYSTERIES = {
    ancestors: { prefer: ["blast", "control"], cantrip: null, granted: {}, focus: ["ancestral-touch", null, null], feat: "whispers-of-weakness", curse: "curse-of-ancestral-meddling", tolerate: 1 },
    ashes: { prefer: ["blast", "control"], cantrip: "ignition", granted: { 1: ["breathe-fire"], 6: ["disintegrate"] }, focus: ["ashen-wind", "incendiary-ashes", null], feat: "whispers-of-weakness", curse: "curse-of-creeping-ashes", tolerate: 2 },
    battle: { prefer: ["blast", "heal"], cantrip: null, granted: {}, focus: [null, null, null], feat: "oracular-warning", curse: "curse-of-the-mortal-warrior", tolerate: 1 },
    blight: { prefer: ["blast", "control"], cantrip: "caustic-blast", granted: { 1: ["noxious-vapors"], 5: ["toxic-cloud"] }, focus: ["ulcerous-canker", null, "accelerated-decomposition"], feat: "whispers-of-weakness", curse: "curse-of-inevitable-rot", tolerate: 4 },
    bones: { prefer: ["blast", "heal"], cantrip: "void-warp", granted: { 1: ["grim-tendrils"] }, focus: ["soul-siphon", null, null], feat: "nudge-the-scales", curse: "curse-of-the-living-death", tolerate: 3 },
    cosmos: { prefer: ["control", "blast"], cantrip: null, granted: { 1: ["dizzying-colors"] }, focus: ["spray-of-stars", "interstellar-void", null], feat: "oracular-warning", curse: "curse-of-the-skys-call", tolerate: 4 },
    flames: { prefer: ["blast", "control"], cantrip: "ignition", granted: { 1: ["breathe-fire"], 3: ["fireball"], 4: ["fireball"], 5: ["fireball"] }, focus: [null, "whirling-flames", null], feat: "foretell-harm", curse: "curse-of-engulfing-flames", tolerate: 2 },
    life: { prefer: ["heal", "buff"], cantrip: null, granted: { 1: ["soothe"] }, focus: [null, null, null], feat: "nudge-the-scales", curse: "curse-of-outpouring-life", tolerate: 3 },
    lore: { prefer: ["control", "blast"], cantrip: null, granted: {}, focus: ["brain-drain", null, null], feat: "whispers-of-weakness", curse: "curse-of-torrential-knowledge", tolerate: 2 },
    tempest: { prefer: ["blast", "control"], cantrip: "electric-arc", granted: { 1: ["thunderstrike"], 4: ["hydraulic-torrent"], 6: ["chain-lightning"] }, focus: ["tempest-touch", "thunderburst", null], feat: "foretell-harm", curse: "curse-of-inclement-headwinds", tolerate: 2 },
    time: { prefer: ["control", "blast"], cantrip: null, granted: {}, focus: [null, null, "manifold-lives"], feat: "trance-of-celerity", curse: "curse-of-turbulent-moments", tolerate: 3 },
};

/** A revelation spell as an action at the focus rank, from its text (spells/focus/*.json), or null. */
function revelation(slug, c, rank) {
    const read = (extra = {}) => ({ ...castSpell(slug, c, { rank, focus: true }), revelation: true, ...extra });
    switch (slug) {
        // 2d4 mental (+1d4 a rank), Will; frightened 1 on a failure, 2 on a critical failure (touch).
        case "ancestral-touch": return read({ basic: true, effects: { failure: [cond("frightened", 1)], criticalFailure: [cond("frightened", 2)] } });
        // A 10-ft area within 120 ft, Fortitude; sickened 1 / 2.
        case "ashen-wind":
            return { id: "ashen-wind", name: "Ashen Wind", kind: "save", cost: 2, rank, range: 120, dc: "spell", save: "fortitude", area: { type: "burst", size: 10 },
                traits: ["concentrate", "focus", "manipulate", "oracle"], spell: true, resource: { focus: 1 }, revelation: true,
                effects: { failure: [cond("sickened", 1)], criticalFailure: [cond("sickened", 2)] } };
        // A 20-ft burst, 4d6 slashing (+ a rank), Fortitude; success halves (its weakness to fire is not modelled).
        case "incendiary-ashes": return read({ basic: true });
        // 1d4 void + 1d4 poison (+1d4 each per 2 ranks) and persistent bleed, Fortitude.
        case "ulcerous-canker": {
            const a = read({ basic: true });
            return { ...a, damage: [...a.damage, { formula: String(2 * Math.ceil(rank / 2) - 1), type: "bleed", persistent: true }] };
        }
        // 9d6 void (+1d6 a rank), Fortitude; clumsy 1 and enfeebled 1 for 1 round on a failure, 1 minute on a critical failure.
        case "accelerated-decomposition": {
            const hit = (turns) => [cond("clumsy", 1, turns), cond("enfeebled", 1, turns)];
            return read({ basic: true, effects: { success: [cond("clumsy", 1, 1)], failure: hit(1), criticalFailure: hit(ONE_MINUTE) } });
        }
        // 1 action, 1d4 void (+1d4 a rank), Fortitude; drained on a failure (not in the engine), temporary HP not modelled.
        case "soul-siphon": return read({ basic: true });
        // A 15-ft cone, 2d4 fire (+1d4 a rank), Reflex; dazzled 1 / 3 rounds / 1 minute.
        case "spray-of-stars": return read({ basic: true, effects: { success: [cond("dazzled", 1, 1)], failure: [cond("dazzled", 1, 3)], criticalFailure: [cond("dazzled", 1, ONE_MINUTE)] } });
        // 3d6 cold (+1d6 a rank), basic Fortitude, again on its target at the first Sustain each round (wizard.mjs
        // SUSTAINED); fatigued while it lasts (not modelled).
        case "interstellar-void": return read({ basic: true });
        // A 5-ft burst within 30 ft (a second at 5th, read as a 10-ft burst), 5d6 fire (+3d6 per 2 ranks), basic Reflex.
        case "whirling-flames": return read({ basic: true, range: 30, area: { type: "burst", size: rank >= 5 ? 10 : 5 } });
        // 1d8 mental a rank, basic Will (the Focus Point back on a failure is not modelled).
        case "brain-drain": return read({ basic: true });
        // Touch, 1d4 bludgeoning + 1d4 cold a rank, Fortitude; a Speed penalty (not modelled).
        case "tempest-touch": return read({ basic: true });
        // A 25-ft burst within 100 ft (+5 ft per 2 ranks), 2d6 bludgeoning + 2d6 sonic (+2d6 each per 2 ranks), Fortitude.
        case "thunderburst": return read({ basic: true, range: 100 });
        // 6d6 mental, Will; stupefied 1 for a round on a success, stupefied 2 for a minute on a failure; then immune a day.
        case "manifold-lives": return read({ basic: true, effects: { success: [stupefied(1, 1)], failure: [stupefied(2, ONE_MINUTE)], criticalFailure: [stupefied(2, ONE_MINUTE)] } });
        default: return null;
    }
}

/* ------------------------------------------------------------------------------------------------ */
/*  The Catalogue                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The Default line, Slot by Slot (blammit's ratings and the Paizo threads). Majority pick; dissent:
 *   1  reach spell (3) — widen spell (2).
 *   2  domain acumen (a focus spell; domains are not chosen here) — meddling futures, divine aegis.
 *   4  knowledge of shapes (4) — thousand visions (1).
 *   6  advanced revelation (cosmos 5; flames, tempest, time 4) — gifted power (flames and tempest 4).
 *   8  debilitating dichotomy (4).  10 on borrowed time (4) — quickened casting, waters of creation, the dead walk.
 *  12  greater revelation — domain fluency (tempest).  14 mysterious repertoire (4) — revelation's focus.
 *  16  diverse mystery — conduit of void and vitality.  18 divine effusion (4).  20 oracular providence (4) — mystery conduit.
 */
// Re-picked from the Swaps for Band v4 (#207): 10 Quickened Casting, over On Borrowed Time.
const LINE = {
    1: "reach-spell", 2: "domain-acumen", 4: "knowledge-of-shapes", 6: "advanced-revelation", 8: "debilitating-dichotomy",
    10: "quickened-casting", 12: "greater-revelation", 14: "mysterious-repertoire", 16: "diverse-mystery", 18: "divine-effusion", 20: "oracular-providence",
};
/** On Borrowed Time is the time mystery's alone. */
const lineFor = (mystery) => (mystery === "time" ? { ...LINE, 10: "on-borrowed-time" } : LINE);

const MYSTERY_FEATS = ["foretell-harm", "nudge-the-scales", "oracular-warning", "whispers-of-weakness"];

/** Slugs this spec's code plays. */
const PLAYED = [
    "oracle-spellcasting", "spell-repertoire-oracle", "spell-repertoire", "signature-spells", "mystery", "oracular-curse", "revelation-spells",
    "mysterious-resolve", "greater-mysterious-resolve", "expert-spellcaster", "master-spellcaster", "legendary-spellcaster", "magical-fortitude",
    "oracular-senses", "premonition-reflexes", "light-armor-expertise", "major-curse", "extreme-curse", "oracular-clarity",
    ...Object.keys(MYSTERIES), ...Object.values(MYSTERIES).map((m) => m.curse),
    ...MYSTERY_FEATS, "reach-spell", "widen-spell", "knowledge-of-shapes", "advanced-revelation", "gifted-power", "steady-spellcasting",
    "debilitating-dichotomy", "on-borrowed-time", "the-dead-walk", "waters-of-creation", "quickened-casting", "greater-revelation",
    "revelations-focus", "forestall-curse", "conduit-of-void-and-vitality", "divine-effusion", "mystery-conduit", "oracular-providence",
    "domain-acumen", "domain-fluency", "mysterious-repertoire", "diverse-mystery", "divine-aegis", "meddling-futures", "thousand-visions", "surging-might",
    "trial-by-skyfire", "epiphany-at-the-crossroads", "portentous-spell", "blaze-of-revelation", "paradoxical-mystery",
];
/** A feat only with another, or only for some mysteries. */
const NEEDS = {
    "knowledge-of-shapes": (f) => f.has("reach-spell") || f.has("widen-spell"),
    "domain-fluency": (f) => f.has("domain-acumen"),
    "diverse-mystery": (f) => f.has("advanced-revelation"),
    "paradoxical-mystery": (f) => f.has("greater-revelation"),
    "trial-by-skyfire": (f, mystery) => ["cosmos", "flames"].includes(mystery),
};

const CHASSIS = "a proficiency step, from the snapshot's chassis";

export const meta = {
    id: "oracle",
    catalogue: { class: "oracle" }, name: "Oracle",
    subclasses: Object.keys(MYSTERIES), defaultSubclass: "ancestors",
    slots: {
        1: ["reach-spell", "widen-spell"],
        2: ["domain-acumen", "divine-aegis", "meddling-futures"],
        4: ["knowledge-of-shapes", "thousand-visions"],
        6: ["advanced-revelation", "gifted-power", "steady-spellcasting"],
        8: ["debilitating-dichotomy", "surging-might"],
        10: ["on-borrowed-time", "quickened-casting", "waters-of-creation", "the-dead-walk", "trial-by-skyfire"],
        12: ["greater-revelation", "domain-fluency", "epiphany-at-the-crossroads"],
        14: ["mysterious-repertoire", "revelations-focus", "forestall-curse"],
        16: ["diverse-mystery", "conduit-of-void-and-vitality", "portentous-spell"],
        18: ["divine-effusion", "blaze-of-revelation"],
        20: ["oracular-providence", "mystery-conduit", "paradoxical-mystery"],
    },
    handles: PLAYED,
    partial: {
        "oracular-warning": "its +2 status to initiative (initiative reads Perception only)",
        ancestors: "ancestral defense and ancestral form", ashes: "ash form; incendiary ashes' weakness to fire", battle: "weapon trance, battlefield persistence and revel in retribution",
        blight: "purging toxins", bones: "armor of bones and claim undead; soul siphon's drained and temporary HP", cosmos: "moonlight bridge; interstellar void's fatigue",
        flames: "incendiary aura and flaming fusillade", life: "life link, delay affliction and life-giving form", lore: "access lore and dread secret",
        tempest: "tempest form", time: "temporal distortion and time skip",
        "domain-acumen": "one domain a mystery: death, fire, destruction, decay, moon, healing, magic, lightning or fate (domains.mjs)",
        "domain-fluency": "Fallow Field, decay's advanced spell, has no healing to halt and is not played",
        "mysterious-repertoire": "Chain Lightning",
        "diverse-mystery": "Whirling Flames (Thunderburst for the flames mystery), with the flames curse's first stage",
        "paradoxical-mystery": "Moonbeam each day (Fire Ray for cosmos)",
        "blaze-of-revelation": "kept for the day's last fight, so its Fortitude save is never reached",
        "epiphany-at-the-crossroads": "asked as the turn before the oracle's ends",
        "meddling-futures": "the Warrior, the Adept and the Wanderer help nothing a back-line caster does",
        "portentous-spell": "the penalty to reactions that answer the spell is not played",
        "thousand-visions": "used when every foe is within 30 feet, as it blurs what is farther",
        "curse-of-inevitable-rot": "the penalty to Treating the oracle is not played",
        "waters-of-creation": "its 15-ft emanation is read as reaching the front line",
    },
    marks: catalogueMarks({
        modelled: {
            [CHASSIS]: ["weapon-expertise", "weapon-specialization"],
        },
        inert: {
            "the combat cantrips are already in the repertoire; more cantrips known change no fight": ["cantrip-expansion"],
            "exploration, downtime or Recall Knowledge: nothing in a fight": ["glean-lore", "read-disaster", "spiritual-sense", "magic-sense", "sacral-lord", "sacral-monarch", "roll-the-bones-of-fate"],
            "a Speed or terrain benefit: the line has no terrain, and Speed only shortens the approach": ["trance-of-celerity", "water-walker", "lighter-than-air"],
            "a weapon feat for a caster who never Strikes": ["bespell-strikes"],
            "Divine Access adds a deity's spells, none above the divine table's": ["divine-access"],
        },
    }),
};

/** The feats a Build holds at `level`: the Default line with any picks at their Slots, and its mystery's free feat. */
function featsFor(level, mystery, picks) {
    const feats = new Set([MYSTERIES[mystery].feat]);
    for (const [slot, def] of Object.entries(lineFor(mystery))) {
        if (Number(slot) > level) continue;
        const pick = picks[slot] ?? def;
        if (pick && pick !== "none") feats.add(pick);
    }
    for (const f of [...feats]) if (NEEDS[f] && !NEEDS[f](feats, mystery)) feats.delete(f);
    return feats;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The curse                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

/** Cursebound value, its maximum at a level, and whether the policy will spend another step. */
const cursebound = (owner) => owner.memory.cursebound ?? 0;
const curseMax = (level) => (level >= 17 ? 4 : level >= 11 ? 3 : 2);

function oraclePlugin({ mystery, level, feats, c }) {
    const m = MYSTERIES[mystery];
    const max = curseMax(level);
    /** The curse's standing effect on the oracle at its current value (see the header). */
    const applyCurse = (owner) => {
        const v = cursebound(owner);
        owner.effects = owner.effects.filter((e) => e.slug !== "oracular-curse");
        removeCondition(owner, "clumsy");
        if (mystery === "cosmos") removeCondition(owner, "enfeebled");
        if (mystery === "blight") owner.spec.iwr = undefined;
        if (!v) return;
        const mods = [];
        // curse-of-inevitable-rot.json: weakness 2 to acid and poison, twice the level from cursebound 3. curse-of-the-skys-call.json: enfeebled.
        if (mystery === "blight") owner.spec.iwr = { immunities: [], resistances: {}, weaknesses: { acid: v >= 3 ? 2 * level : 2, poison: v >= 3 ? 2 * level : 2 } };
        if (mystery === "cosmos") addCondition(owner, { slug: "enfeebled", value: v, source: owner.id, feature: "oracular-curse" });
        if (mystery === "ancestors") addCondition(owner, { slug: "clumsy", value: v, source: owner.id, feature: "oracular-curse" });
        if ((mystery === "ashes" || mystery === "tempest") && v >= 2) mods.push({ domains: ["ranged-attack"], value: -2, type: "circumstance" });
        if (mystery === "battle" && v >= 2) mods.push({ domains: ["saving-throw"], value: v >= 4 ? -2 : -1, type: "status" });
        if (mystery === "bones" && v >= 2) mods.push({ domains: ["fortitude"], value: v >= 4 ? -2 : -1, type: "status" });
        if (mystery === "lore") mods.push({ domains: ["will", "perception"], value: -v, type: "status" });
        addEffect(owner, { slug: "oracular-curse", feature: "oracular-curse", modifiers: mods }, owner.id);
    };
    const raise = (owner) => {
        if (owner.memory.forestall) {
            owner.memory.forestall = false;
            return;
        }
        owner.memory.cursebound = Math.min(max, cursebound(owner) + 1);
        applyCurse(owner);
    };
    /** Weakness the curse gives to the benchmark spellcaster's fire (ashes) or to any spell (battle). */
    const weakness = (owner) => {
        const v = cursebound(owner);
        if (!v) return 0;
        if (mystery === "ashes" || mystery === "battle") return v >= 3 ? (mystery === "ashes" ? 5 + level : level) : 2;
        return 0;
    };
    return {
        id: "oracle-curse",
        on: {
            encounterStart: ({ fight, owner }) => {
                owner.memory.foretold = new Set();
                applyCurse(owner);
                // feats/class/oracle/level-1/oracular-warning.json: allies within 20 ft (read as the party) gain temporary Hit
                // Points of half the level; +2 status to initiative (not modelled). Cursebound.
                if (feats.has("oracular-warning") && cursebound(owner) < Math.min(max, m.tolerate)) {
                    for (const a of alliesOf(fight, owner)) if (isUp(a)) a.temp = Math.max(a.temp, Math.floor(level / 2));
                    raise(owner);
                }
            },
            actionEnd: ({ fight, actor, action, choice, owner }) => {
                if (actor !== owner) return;
                if (action.cursebound) raise(owner);
                // feats/class/oracle/level-1/foretell-harm.json: a free action once a round after a damaging non-cantrip
                // spell; at the target's next turn start it takes 2 × the spell's rank. Cursebound.
                if (feats.has("foretell-harm") && action.spell && action.resource?.slot && (action.damage?.length ?? 0) > 0
                    && owner.memory.foretellRound !== fight.round && cursebound(owner) < Math.min(max, m.tolerate)) {
                    const t = (choice.targets ?? []).filter((x) => isUp(x) && x.side !== owner.side && !owner.memory.foretold.has(x.id)).sort((a, b) => b.hp - a.hp)[0];
                    if (t) {
                        owner.memory.foretellRound = fight.round;
                        owner.memory.foretold.add(t.id);
                        addEffect(t, { slug: "foretell-harm", feature: "foretell-harm", foretell: 2 * action.rank, damageType: action.damage[0].type, modifiers: [] }, owner.id);
                        raise(owner);
                    }
                }
            },
            turnStart: ({ fight, actor, owner }) => {
                const f = actor.effects.find((e) => e.slug === "foretell-harm" && e.source === owner.id);
                if (f && isUp(actor)) {
                    actor.effects = actor.effects.filter((e) => e !== f);
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([[f.damageType ?? "untyped", f.foretell]]), feature: "foretell-harm" });
                }
            },
            turnEnd: ({ fight, actor, owner }) => {
                // curse-of-engulfing-flames.json: persistent fire equal to the Cursebound value at the end of each turn.
                if (actor === owner && mystery === "flames" && cursebound(owner) && isUp(owner)) {
                    dealDamage(fight, { actor: null, target: owner, byType: new Map([["fire", cursebound(owner)]]), feature: "oracular-curse" });
                }
            },
            beforeDamage: ({ actor, target, hit, feature, owner }) => {
                if (target !== owner) return;
                const w = weakness(owner);
                if (w && isSpellFeature(actor, feature)) hit.amount += w;
            },
            healed: ({ target, effective, owner }) => {
                // curse-of-outpouring-life.json: magical healing to the oracle is reduced by level × Cursebound.
                if (target !== owner || mystery !== "life" || !cursebound(owner)) return;
                owner.hp = Math.max(1, owner.hp - Math.min(effective, Math.max(1, level) * cursebound(owner)));
            },
            rest: ({ owner }) => {
                // Refocus lowers the Cursebound value by 1.
                owner.memory.cursebound = Math.max(0, cursebound(owner) - 1);
                if (feats.has("forestall-curse")) owner.memory.forestall = false;
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "oracle" } = {}) {
    const m = MYSTERIES[subclass];
    if (!m) throw new Error(`Unknown mystery "${subclass}"; one of ${meta.subclasses.join(", ")}`);
    const feats = featsFor(level, subclass, picks);
    const has = (f) => feats.has(f);
    // Studded leather (equipment/studded-leather-armor.json): +2 AC, Dexterity cap +3.
    const c = chassisFor("oracle", {
        level, key: "cha",
        attributes: { cha: "key", dex: "mid", con: "mid", wis: "low", int: "low", str: "dump" },
        armor: { category: "light", item: 2, dexCap: 3 },
        weapon: { category: "simple" },
        spellAttribute: "cha",
    });
    const top = Math.min(9, highestRank(level));
    const slots = spontaneousSlots(level);
    if (has("divine-effusion")) for (const r of [top, top - 1]) if (slots[r]) slots[r] += 1;
    const cr = cantripRank(level);
    const max = curseMax(level);
    // Blaze of Revelation asks for cursebound 4: the curse is pushed as far as it goes.
    const tolerate = has("blaze-of-revelation") ? max : Math.min(max, m.tolerate);

    const spells = [
        ...[...new Set([...(m.cantrip ? [m.cantrip] : []), ...CANTRIPS.divine])].slice(0, 3).map((s) => spellAt(s, c, { rank: cr })),
        ...repertoireActions(c, TRADITIONS.divine, m.prefer, { top, size: (r) => (slots[r] ?? 3) + 1, granted: m.granted }),
    ];
    if (level >= 19) {
        slots[10] = 1 + (has("oracular-providence") ? 1 : 0);
        spells.push(...castable("revival", c, 10), ...castable("divine-armageddon", c, 10));
    }
    // Gifted Power: a slot of the highest rank for one of the mystery's granted spells, heightened.
    const grantedTop = [...new Set(Object.values(m.granted).flat())].filter((s) => s !== "soothe" || subclass === "life");
    if (has("gifted-power") && grantedTop.length) {
        slots[97] = 1;
        for (const s of grantedTop) spells.push(...castable(s, c, top).map((a) => ({ ...a, id: `${a.id}-gifted`, resource: { slot: 97 } })));
    }

    // Revelation spells: initial, advanced (6th feat), greater (12th feat).
    const [initial, advanced, greater] = m.focus;
    const learned = [initial, has("advanced-revelation") ? advanced : undefined, has("greater-revelation") ? greater : undefined].filter((s) => s !== undefined);
    const focusActions = learned.filter(Boolean).map((s) => revelation(s, c, cr)).filter(Boolean);
    const pool = Math.min(3, 1 + (has("advanced-revelation") ? 1 : 0) + (has("greater-revelation") ? 1 : 0) + (has("domain-acumen") ? 1 : 0) + (has("domain-fluency") ? 1 : 0) + (has("paradoxical-mystery") ? 1 : 0));

    const cfg = { mystery: subclass, level, feats, c, top, rank: cr, key: c.attr.cha };
    const kit = { cursebound, revelation };
    const sacred = domains(cfg);
    let actions = [...spells, ...focusActions, ...sacred.actions];
    actions.push(...extraActions(kit, cfg, actions));
    const cb = { cursebound: true };

    // feats/class/oracle/level-1/whispers-of-weakness.json: 1 action within 60 ft; +2 status to the oracle's next attack
    // roll against it this turn. Cursebound. Worth it only before a spell attack.
    if (has("whispers-of-weakness")) {
        actions.push({
            id: "whispers-of-weakness", name: "Whispers of Weakness", kind: "custom", cost: 1, traits: ["cursebound", "concentrate", "divination", "oracle"], ...cb,
            candidates: (fight, actor, state) => {
                if ((state.actionsLeft ?? actor.actionsLeft) < 3) return [];
                const atk = actor.spec.actions.filter((a) => a.kind === "strike" && a.spell && (!a.resource?.slot || actor.slots[a.resource.slot] > 0));
                const foes = foesOf(fight, actor).filter((f) => distance(actor, f) <= 60 && !f.immuneTo.has(`whispers:${actor.id}`));
                return atk.length && foes.length ? [{ targets: [foes[0]], atk }] : [];
            },
            score: (fight, actor, cand) => 0.1 * 2 * Math.max(...cand.atk.map((a) => strikeEV(fight, actor, a, cand.targets[0], { attacksMade: 0 }))),
            run: (fight, actor, choice) => {
                choice.targets[0].immuneTo.add(`whispers:${actor.id}`);
                addEffect(actor, { slug: "whispers-of-weakness", feature: "whispers-of-weakness", modifiers: [{ domains: ["attack"], value: 2, type: "status" }], expiry: { of: actor.id, phase: "end", turns: 1 } }, actor.id);
            },
        });
    }
    // feats/class/oracle/level-1/nudge-the-scales.json: 1 action, 2 × (level + 1) Hit Points to a creature within 30 ft. Cursebound.
    if (has("nudge-the-scales")) {
        actions.push({ id: "nudge-the-scales", name: "Nudge the Scales", kind: "heal", cost: 1, range: 30, formula: String(2 * (level + 1)), traits: ["cursebound", "healing", "oracle", "vitality"], ...cb });
    }
    // feats/class/oracle/level-8/debilitating-dichotomy.json: 2 actions, 30 ft; the target and the oracle each take
    // 3 × floor((level − 2) / 2)d6 mental, basic Will against the oracle's DC (the oracle a degree better); stunned 1 on
    // the target's critical failure.
    if (has("debilitating-dichotomy")) {
        const dice = 3 * Math.floor((level - 2) / 2);
        const blast = { id: "debilitating-dichotomy", name: "Debilitating Dichotomy", kind: "save", cost: 2, range: 30, dc: "spell", save: "will", basic: true,
            damage: [{ formula: `${dice}d6`, type: "mental" }], area: { type: "single" }, traits: ["concentrate", "mental", "oracle"], effects: { criticalFailure: [cond("stunned", 1)] } };
        actions.push({
            ...blast, kind: "custom",
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 30).map((f) => ({ targets: [f] })),
            // Its worth to the target, less what the oracle expects to lose (its save a degree better: mostly a quarter).
            score: (fight, actor, cand) => saveEV(fight, actor, blast, cand.targets[0]).ev - 0.25 * 3.5 * dice,
            run: (fight, actor, choice) => {
                saveAction(fight, actor, { action: blast, targets: choice.targets });
                const degree = Math.min(CRITICAL_SUCCESS, judge(fight.rng.die(20), saveOf(actor, "will"), c.spellDC) + 1);
                const own = Math.floor(rollFormula(`${dice}d6`, fight.rng) * [2, 1, 0.5, 0][degree]);
                const lost = Math.min(actor.hp, own);
                actor.hp -= lost;
                fight.telemetry.add(actor.seat, "damageTaken", lost);
            },
        });
    }
    // feats/class/oracle/level-10/on-borrowed-time.json: 2 actions, 30 ft; 3d6 persistent mental (4d6 at cursebound 2, 5d6
    // at 3), basic Will. The extra round it gives the target's other durations is not modelled. Cursebound.
    if (has("on-borrowed-time")) {
        actions.push({
            id: "on-borrowed-time", name: "On Borrowed Time", kind: "save", cost: 2, range: 30, dc: "spell", save: "will", basic: true,
            damage: [{ formula: "3d6", type: "mental", persistent: true }], area: { type: "single" }, traits: ["concentrate", "cursebound", "mental", "oracle"], ...cb,
        });
    }
    // feats/class/oracle/level-10/the-dead-walk.json: 2 actions; two warriors (three at cursebound 2, four at 3) Strike an
    // adjacent enemy with the spell attack for 4d6 spirit each. Cursebound.
    if (has("the-dead-walk")) {
        const warrior = { id: "the-dead-walk", kind: "strike", attack: c.spellAttack, damage: "4d6", type: "spirit", reach: 500, traits: ["oracle"] };
        actions.push({
            id: "the-dead-walk", name: "The Dead Walk", kind: "custom", cost: 2, traits: ["concentrate", "cursebound", "manipulate", "oracle"], ...cb,
            candidates: (fight, actor) => (foesOf(fight, actor).length ? [{ targets: [foesOf(fight, actor).sort((a, b) => b.hp - a.hp)[0]] }] : []),
            score: (fight, actor, cand) => (2 + Math.min(2, cursebound(actor))) * strikeEV(fight, actor, warrior, cand.targets[0], { attacksMade: 0 }),
            run: (fight, actor, choice) => {
                const n = 2 + Math.min(2, cursebound(actor));
                for (let i = 0; i < n; i++) {
                    const t = choice.targets.find(isUp) ?? foesOf(fight, actor)[0];
                    if (t) strike(fight, actor, { action: warrior, targets: [t] }, { attacksMade: 0, reaction: true });
                }
            },
        });
    }
    // feats/class/oracle/level-10/waters-of-creation.json: 2 actions, a 15-ft emanation (read as the front line); floor(level
    // / 2)d6 healing (+1d6 per 2 levels from 12th; d8s at cursebound 3). Cursebound.
    if (has("waters-of-creation")) {
        const dice = Math.floor(level / 2) + Math.max(0, Math.floor((level - 10) / 2));
        actions.push({
            id: "waters-of-creation", name: "Waters of Creation", kind: "custom", cost: 2, traits: ["cursebound", "healing", "oracle", "vitality", "water"], ...cb,
            candidates: (fight, actor) => {
                const hurt = alliesOf(fight, actor).filter((a) => !a.dead && a.hp < a.maxHp);
                return hurt.length ? [{ targets: hurt }] : [];
            },
            score: (fight, actor, cand) => cand.targets.reduce((s, t) => s + Math.min(t.maxHp - t.hp, 3.5 * dice) * (t.hp < 0.35 * t.maxHp ? 1.2 : 0.4), 0),
            run: (fight, actor, choice) => {
                const amount = rollFormula(`${dice}${cursebound(actor) >= 3 ? "d8" : "d6"}`, fight.rng);
                for (const t of choice.targets) heal(fight, actor, t, amount, "waters-of-creation");
            },
        });
    }
    // feats/class/oracle/level-16/conduit-of-void-and-vitality.json: a 3-action heal from a slot (a 30-ft emanation, read as
    // the front line: (rank)d8 to each), one healed creature regaining 1d8 × Cursebound more. Cursebound.
    if (has("conduit-of-void-and-vitality")) {
        for (const r of Object.keys(slots).map(Number).filter((x) => x <= top)) {
            actions.push({
                id: `heal-${r}`, name: `Heal ${r} [Conduit]`, kind: "custom", cost: 3, rank: r, spell: true, resource: { slot: r }, traits: ["cursebound", "healing", "manipulate", "vitality"], ...cb,
                candidates: (fight, actor) => {
                    const hurt = alliesOf(fight, actor).filter((a) => !a.dead && a.hp < a.maxHp);
                    return hurt.length >= 2 ? [{ targets: hurt }] : [];
                },
                score: (fight, actor, cand) => cand.targets.reduce((s, t) => s + Math.min(t.maxHp - t.hp, 4.5 * r) * (t.hp < 0.35 * t.maxHp ? 1.2 : 0.4), 0),
                run: (fight, actor, choice) => {
                    const amount = rollFormula(`${r}d8`, fight.rng);
                    const worst = choice.targets.reduce((a, b) => (a.hp / a.maxHp <= b.hp / b.maxHp ? a : b));
                    for (const t of choice.targets) heal(fight, actor, t, amount + (t === worst ? rollFormula(`${Math.max(1, cursebound(actor))}d8`, fight.rng) : 0), "conduit-of-void-and-vitality");
                },
            });
        }
    }
    // Mystery Conduit (20th): a spell of 5th rank or lower with no duration casts with no slot. Cursebound.
    if (has("mystery-conduit")) {
        for (const a of spells) {
            if (!a.spell || a.lasting || !a.resource?.slot || a.rank > 5 || a.resource.slot > 10) continue;
            actions.push({ ...a, id: `${a.id}-conduit`, name: `${a.name ?? a.id} [Mystery Conduit]`, resource: undefined, ...cb });
        }
    }
    // Knowledge of Shapes: Reach Spell or Widen Spell as a free action, each use cursebound.
    actions = withShapes(actions, feats, { top, mastery: has("knowledge-of-shapes") }).map((a) => (a.shape && has("knowledge-of-shapes") ? { ...a, ...cb } : a));

    // Cursebound abilities only while the curse stays within what its mystery tolerates; Forestall Curse once a day.
    const more = extraGate(kit, cfg);
    const gate = (cand, ctx) => {
        if (cand.action.cursebound && cursebound(ctx.actor) >= tolerate) return 0;
        return more(cand, ctx);
    };
    if (has("forestall-curse")) {
        actions.push({
            id: "forestall-curse", name: "Forestall Curse", kind: "custom", cost: 1, frequency: { per: "day", max: 1 }, traits: ["concentrate", "oracle"],
            candidates: (fight, actor) => (cursebound(actor) >= tolerate - 1 && !actor.memory.forestall ? [{ targets: [actor] }] : []),
            score: () => 0.5,
            run: (fight, actor) => { actor.memory.forestall = true; },
        });
    }

    const slugs = [...classFeatureSlugs("oracle", level), subclass, m.curse, ...feats];
    const coverage = coverageOf(meta, slugs);
    return {
        id: seat, name: "Oracle", side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, tradition: "divine", spellDC: c.spellDC, classDC: c.classDC, attributes: c.attr,
        skills: { religion: skillModifier(c.attr.wis, primarySkill(level), level) },
        saveAdjustments: saveAdjustmentsAt("oracle", level),
        resources: { slots, focus: pool },
        actions,
        policy: casterPolicy(gate),
        plugins: [
            casterPlugin({ feats, refill: has("revelations-focus"), label: "oracle" }),
            oraclePlugin({ mystery: subclass, level, feats, c }),
            ...sacred.plugins,
            ...extraPlugins(kit, cfg),
        ],
        coverage,
        notes: { mystery: subclass, feats: [...feats] },
    };
}
