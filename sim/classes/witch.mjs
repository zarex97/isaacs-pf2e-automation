/**
 * Witch (Player Core): a prepared caster whose patron fixes its tradition and its hex cantrip. Int key, unarmoured, at
 * the back. Every remaster patron is a Subclass (sixteen; the seneschal is a class archetype, catalogued apart). The
 * lessons are Slots: a lesson slug picked at 2nd (Basic Lesson), 6th (Greater Lesson) or 10th (Major Lesson) takes that
 * feat and that lesson.
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`):
 *   - class-features/witch-spellcasting.json — two 1st-rank slots and five cantrips at 1st, the full-caster table
 *     (fullCasterSlots), prepared from the familiar's spells; class-features/patrons-gift.json — a 10th-rank slot at 19th;
 *   - class-features/hex-spells.json — one hex a turn; the focus pool starts at 1 (the initial hex, Patron's Puppet or
 *     Phase Familiar — familiar tricks, inert here); each lesson's hex and Cackle add a Focus Point, to 3;
 *   - class-features/<patron>.json — each patron's tradition, hex cantrip and the spell its familiar learns;
 *   - class-features/lesson-of-*.json — each lesson's hex; feats/class/witch/** for every feat played below;
 *     actions/shed-spirit.json and patrons-claim.json (the familiar's activities, a Command away); spells/** for spells;
 *   - proficiencies (spellcasting expert 7, master 15, legendary 19; Will of the Pupil 17) from sim/data/paizo-classes.json.
 *
 * The familiar is inert unless a familiar ability matters in combat: Spirit Familiar's Shed Spirit and Patron's Claim
 * are its only blows, each a Command (1 action of the witch); it never takes hits (it stays out of reach).
 *
 * Approximations: Sustaining a hex is not charged, so Cackle is only its Focus Point; a hex whose condition "can't be
 * reduced while the spell is active" (evil eye, scrounger's glee) holds for the fight; sting of the sea's save each turn
 * is read as dazzled for 3 rounds; murmuration is one Will save as it is cast; spirit object's Sustained Strike is a
 * 1-action spell attack each turn; nudge fate's retroactive +1 is +1 status to an ally's next round of attacks; blood
 * ward's creature trait is read as every benchmark creature's; needle of vengeance hurts its target whenever it acts
 * against anyone; Waters, aura and emanation reach the front line.
 *
 * Default lines come from the guides (majority pick; the dissent beside each Slot below):
 *   RPGBOT remastered witch (Dec 2026): https://rpgbot.net/p2/characters/classes/remastered-witch/ (and /witch-patrons/,
 *     /witch-feats/, /focus-spells/)
 *   Mattrellen's remaster witch guide (Mar 2025): https://docs.google.com/document/d/1uI2xK1AUaZgf_FBNYDrc8ygC-LFm2a1HpzfYDt9-LT8
 *   r/Pathfinder2e: best patron https://www.reddit.com/r/Pathfinder2e/comments/1bv0srw/, remaster witch guide
 *     https://www.reddit.com/r/Pathfinder2e/comments/1j7lwz0/, Divine Mysteries patrons https://www.reddit.com/r/Pathfinder2e/comments/1gsu22y/
 *   Archives of Nethys patrons: https://2e.aonprd.com/Patrons.aspx
 * Patron tiers: the Resentment strongest (Reddit, Mattrellen 4★, dissent: "not head and shoulders above"); Spinner of
 * Threads, Faith's Flamekeeper, Paradox of Opposites, Ripple in the Deep next; Starless Shadow disputed (RPGBOT weak,
 * Mattrellen 4★); the Inscribed One and Wilding Steward weakest.
 */
import { addCondition, addEffect } from "../rules/conditions.mjs";
import { heal, saveAction } from "../engine/actions.mjs";
import { saveEV } from "../engine/ev.mjs";
import { alliesOf, distance, foesOf, isUp } from "../engine/state.mjs";
import { pressureOn } from "../policy/greedy.mjs";
import { paizoItem } from "../catalogue.mjs";
import { cantripRank, catalogueMarks, chassisFor, classFeatureSlugs, coverageOf, fullCasterSlots, highestRank, primarySkill, saveAdjustmentsAt, skillModifier } from "./paizo.mjs";
import { ONE_MINUTE, castSpell, casterPlugin, casterPolicy, cond, fill, lineFor, rounds, stupefied, withShapes } from "./wizard.mjs";
import { CANTRIPS, TRADITIONS, castable, oneAlly, spellAt } from "./casting.mjs";

/* ------------------------------------------------------------------------------------------------ */
/*  Patrons and hexes                                                                                */
/* ------------------------------------------------------------------------------------------------ */

/** Each remaster patron (class-features/<patron>.json): tradition, roles in order of preference, hex cantrip. */
const PATRONS = {
    "the-resentment": { tradition: "occult", prefer: ["control", "blast"], hex: "evil-eye" },
    "spinner-of-threads": { tradition: "occult", prefer: ["control", "blast"], hex: "nudge-fate" },
    "starless-shadow": { tradition: "occult", prefer: ["control", "blast"], hex: "shroud-of-night" },
    "the-unseen-broker": { tradition: "occult", prefer: ["control", "blast"], hex: "pact-broker" },
    "baba-yaga": { tradition: "occult", prefer: ["blast", "control"], hex: "spirit-object" },
    cobyslarni: { tradition: "occult", prefer: ["control", "blast"], hex: "information-overload" },
    "faiths-flamekeeper": { tradition: "divine", prefer: ["heal", "blast"], hex: "stoke-the-heart" },
    "paradox-of-opposites": { tradition: "divine", prefer: ["blast", "heal"], hex: "trade-death-for-life" },
    "choir-politic": { tradition: "divine", prefer: ["heal", "buff"], hex: "share-vision" },
    "silence-in-snow": { tradition: "primal", prefer: ["blast", "control"], hex: "clinging-ice" },
    "ripple-in-the-deep": { tradition: "primal", prefer: ["control", "blast"], hex: "sting-of-the-sea" },
    "mosquito-witch": { tradition: "primal", prefer: ["blast", "control"], hex: "buzzing-bites" },
    "devourer-of-decay": { tradition: "primal", prefer: ["blast", "heal"], hex: "scroungers-glee" },
    "whisper-of-wings": { tradition: "primal", prefer: ["blast", "control"], hex: "murmuration" },
    "wilding-steward": { tradition: "primal", prefer: ["heal", "blast"], hex: "wilding-word" },
    "the-inscribed-one": { tradition: "arcane", prefer: ["blast", "control"], hex: "discern-secrets" },
};

const hexTraits = ["cantrip", "concentrate", "hex", "manipulate", "witch"];

/** A save hex: a 1-action single-target spell, one a turn. */
const saveHex = (id, name, rank, save, effects, extra = {}) => ({
    id, name, kind: "save", cost: 1, rank, range: 30, dc: "spell", save, area: { type: "single" }, traits: hexTraits, spell: true, hex: true, effects, ...extra,
});

/**
 * A hex cantrip as an action at `rank`, from its text (spells/cantrip/*.json), or null where nothing reaches a fight
 * (share vision, discern secrets, wilding word's penalty against attacks on a witch at the back).
 */
function hexCantrip(slug, c, rank) {
    const read = (extra = {}) => ({ ...castSpell(slug, c, { rank }), hex: true, cost: 1, ...extra });
    switch (slug) {
        // evil-eye.json: Will; sickened 1 / 2, not reduced while sustained (read as held).
        case "evil-eye": return saveHex("evil-eye", "Evil Eye", rank, "will", { failure: [cond("sickened", 1)], criticalFailure: [cond("sickened", 2)] });
        // information-overload.json: Will; stupefied 1 / 2 for its minute (read as 3 rounds).
        case "information-overload": return saveHex("information-overload", "Information Overload", rank, "will", { failure: [stupefied(1, 3)], criticalFailure: [stupefied(2, 3)] });
        // scroungers-glee.json: Will; frightened 1 / 2, not below 1 while active (the witch's plugin holds it).
        case "scroungers-glee": {
            const glee = { type: "effect", effect: { slug: "scroungers-glee", glee: true, modifiers: [] } };
            return saveHex("scroungers-glee", "Scrounger's Glee", rank, "will", { failure: [cond("frightened", 1), glee], criticalFailure: [cond("frightened", 2), glee] });
        }
        // shroud-of-night.json: Will; on a failure all creatures are concealed to it (read as dazzled) for the minute.
        case "shroud-of-night": return saveHex("shroud-of-night", "Shroud of Night", rank, "will", { failure: [cond("dazzled", 1, ONE_MINUTE)], criticalFailure: [cond("dazzled", 1, ONE_MINUTE)] });
        // sting-of-the-sea.json: Fortitude each turn; dazzled (blinded on a critical failure) until the end of its turn.
        case "sting-of-the-sea": return saveHex("sting-of-the-sea", "Sting of the Sea", rank, "fortitude", { failure: [cond("dazzled", 1, 3)], criticalFailure: [cond("blinded", 1, 1), cond("dazzled", 1, 3)] });
        // buzzing-bites.json: 1d4 piercing a rank, Fortitude; success halves; sickened 1 held on a critical failure.
        case "buzzing-bites": return read({ basic: true, effects: { criticalFailure: [cond("sickened", 1)] } });
        // trade-death-for-life.json: 1d4 void a rank, basic Fortitude (the ally's fast healing is not modelled).
        case "trade-death-for-life": return read({ basic: true });
        // clinging-ice.json: 1d4 cold a rank, Reflex; success halves (the Speed penalty is not modelled).
        case "clinging-ice": return read({ basic: true });
        // pact-broker.json: Will as the target acts against the party; 2d4 mental (+ a rank) on a failure.
        case "pact-broker": return read({ basic: false });
        // murmuration.json: rank d4 piercing, Will, as the target closes on the party (read as one save on casting).
        case "murmuration": return saveHex("murmuration", "Murmuration", rank, "will", {}, { basic: true, damage: [{ formula: `${rank}d4`, type: "piercing" }] });
        // stoke-the-heart.json: an ally gains +2 status to damage (+1 per 2 ranks) for the minute.
        case "stoke-the-heart":
            return { ...oneAlly({ id: "stoke-the-heart", name: "Stoke the Heart", cost: 1, rank, traits: hexTraits,
                effect: { slug: "stoke-the-heart", modifiers: [{ domains: ["damage"], value: 2 + Math.floor((rank - 1) / 2), type: "status" }], duration: rounds(ONE_MINUTE) } }), hex: true };
        // nudge-fate.json: +1 status retroactively to an ally's failing roll (read as +1 status to its attacks for a round).
        case "nudge-fate":
            return { ...oneAlly({ id: "nudge-fate", name: "Nudge Fate", cost: 1, rank, traits: hexTraits,
                effect: { slug: "nudge-fate", modifiers: [{ domains: ["attack"], value: 1, type: "status" }], duration: rounds(1) } }), hex: true };
        // spirit-object.json: an object Strikes an adjacent creature with a melee spell attack, 2d4 (read as a rank's d4s).
        case "spirit-object":
            return { id: "spirit-object", name: "Spirit Object", kind: "strike", cost: 1, rank, attack: c.spellAttack, damage: `${Math.max(2, rank)}d4`, type: "bludgeoning",
                range: 30, traits: [...hexTraits, "ranged"], spell: true, hex: true };
        default: return null;
    }
}

/** Lessons (class-features/lesson-of-*.json): their tier and hex. */
const LESSONS = {
    "lesson-of-dreams": { tier: "basic", hex: "veil-of-dreams" },
    "lesson-of-elements": { tier: "basic", hex: "elemental-betrayal" },
    "lesson-of-life": { tier: "basic", hex: "life-boost" },
    "lesson-of-protection": { tier: "basic", hex: "blood-ward" },
    "lesson-of-vengeance": { tier: "basic", hex: "needle-of-vengeance" },
    "lesson-of-decay": { tier: "greater", hex: "mycological-malady" },
    "lesson-of-favors": { tier: "greater", hex: "return-the-favor" },
    "lesson-of-memory": { tier: "greater", hex: "unravel-knowledge" },
    "lesson-of-mischief": { tier: "greater", hex: "deceivers-cloak" },
    "lesson-of-shadow": { tier: "greater", hex: "malicious-shadow" },
    "lesson-of-snow": { tier: "greater", hex: "personal-blizzard" },
    "lesson-of-the-flock": { tier: "greater", hex: "sheltering-wings" },
    "lesson-of-the-shark": { tier: "greater", hex: "blood-in-the-water" },
    "lesson-of-vows": { tier: "greater", hex: "censure-falsehoods" },
    "lesson-of-bargains": { tier: "major", hex: "over-the-coals" },
    "lesson-of-death": { tier: "major", hex: "curse-of-death" },
    "lesson-of-renewal": { tier: "major", hex: "restorative-moment" },
};
const LESSON_FEAT = { basic: "basic-lesson", greater: "greater-lesson", major: "major-lesson" };
const TIERS = { 2: ["basic"], 6: ["basic", "greater"], 10: ["basic", "greater", "major"] };

/** A lesson's hex as an action at the focus rank, or null where nothing reaches a fight here. */
function lessonHex(slug, c, rank) {
    const focus = { resource: { focus: 1 }, hex: true, spell: true };
    switch (slug) {
        // veil-of-dreams.json: Will; −1 status to Perception, attack rolls and Will for the minute on a success or worse
        // (a failure adds a flat check on concentrate actions, not modelled).
        case "veil-of-dreams": {
            const veil = { type: "effect", effect: { slug: "veil-of-dreams", modifiers: [{ domains: ["attack", "will", "perception"], value: -1, type: "status" }], duration: rounds(ONE_MINUTE) } };
            return { ...saveHex("veil-of-dreams", "Veil of Dreams", rank, "will", { success: [veil], failure: [veil], criticalFailure: [veil] }), ...focus,
                worth: (fight, actor, cand) => 0.05 * cand.targets.reduce((s, t) => s + 3 * pressureOn(fight, t) / 2, 0) * 0.8 };
        }
        // elemental-betrayal.json: weakness 2 (+1 per 2 ranks) to the chosen element for the minute — read off the witch's
        // own damage (the caster plugin's weakness), a fire for its spells.
        case "elemental-betrayal": {
            const v = 2 + Math.floor((rank - 1) / 2);
            return { id: "elemental-betrayal", name: "Elemental Betrayal", kind: "custom", cost: 1, rank, range: 30, traits: ["concentrate", "focus", "hex", "manipulate", "witch"], ...focus,
                candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 30 && !f.effects.some((e) => e.slug === "elemental-betrayal")).map((f) => ({ targets: [f] })),
                score: (fight, actor) => 2 * v,
                run: (fight, actor, choice) => addEffect(choice.targets[0], { slug: "elemental-betrayal", feature: "elemental-betrayal", weakness: v, modifiers: [], expiry: { of: actor.id, phase: "start", turns: ONE_MINUTE } }, actor.id) };
        }
        // life-boost.json: an ally gains fast healing 2 a rank for 4 rounds (the witch's plugin heals it at its turn start).
        case "life-boost":
            return { ...oneAlly({ id: "life-boost", name: "Life Boost", cost: 1, rank, traits: ["focus", "healing", "hex", "manipulate", "witch"], resource: { focus: 1 },
                effect: { slug: "life-boost", fastHealing: 2 * rank, modifiers: [], duration: rounds(4) },
                worth: (fight, actor, t) => Math.min(t.maxHp - t.hp + 2 * rank * 2, 2 * rank * 3) * (t.hp < 0.6 * t.maxHp ? 1 : 0.3) }), hex: true };
        // blood-ward.json: an ally gains +1 status (+2 at 5th) to saves and AC against one creature trait for the minute.
        case "blood-ward": {
            const v = rank >= 5 ? 2 : 1;
            return { ...oneAlly({ id: "blood-ward", name: "Blood Ward", cost: 1, rank, traits: ["focus", "hex", "manipulate", "witch"], resource: { focus: 1 },
                effect: { slug: "blood-ward", modifiers: [{ domains: ["ac"], value: v, type: "status" }, { domains: ["saving-throw"], value: v, type: "status" }], duration: rounds(ONE_MINUTE) } }), hex: true };
        }
        // needle-of-vengeance.json: 2 mental a rank, basic Will, each time the target acts against the party (the plugin).
        case "needle-of-vengeance":
            return { id: "needle-of-vengeance", name: "Needle of Vengeance", kind: "custom", cost: 1, rank, range: 30, traits: ["focus", "hex", "manipulate", "mental", "witch"], ...focus,
                candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 30 && !f.effects.some((e) => e.slug === "needle-of-vengeance")).map((f) => ({ targets: [f] })),
                score: (fight, actor, cand) => 0.5 * 2 * rank * 3 * Math.min(2, cand.targets[0].spec.actions.length),
                run: (fight, actor, choice) => addEffect(choice.targets[0], { slug: "needle-of-vengeance", feature: "needle-of-vengeance", needle: 2 * rank, modifiers: [], expiry: { of: actor.id, phase: "start", turns: ONE_MINUTE } }, actor.id) };
        // malicious-shadow.json: 2 actions, a melee spell attack (2d10 + a rank's die, the extractor's read) at cast.
        case "malicious-shadow": return { ...castSpell("malicious-shadow", c, { rank, focus: true }), ...focus };
        // personal-blizzard.json: 1 action, Fortitude; 1d6 cold on a success, and 1d6 persistent cold on a failure.
        case "personal-blizzard":
            return saveHex("personal-blizzard", "Personal Blizzard", rank, "fortitude", {}, { ...focus, basic: true, damage: [{ formula: "1d6", type: "cold" }, { formula: `${Math.max(1, Math.floor(rank / 2))}d6`, type: "cold", persistent: true }] });
        default: return null;
    }
}

/* ------------------------------------------------------------------------------------------------ */
/*  The Catalogue                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The Default line, Slot by Slot (RPGBOT and Mattrellen). Majority pick; dissent:
 *   1  cackle — reach spell (Mattrellen 3★), widen spell (RPGBOT for blasters).
 *   2  lesson of dreams (Basic Lesson; Mattrellen 4★) — elements (RPGBOT for blasters), vengeance (occult).
 *   4  no consensus: portents of the haruspex (Mattrellen 3★) — an archetype dedication (RPGBOT).
 *   6  ceremonial knife (Mattrellen 5★) — a Basic Spellcasting dedication (RPGBOT), a greater lesson.
 *   8  spirit familiar (Mattrellen 4★, RPGBOT good) — stitched familiar.
 *  10  lesson of death (Major Lesson; Mattrellen 5★, RPGBOT's "only good one").  12 coven spell (both).
 *  14  patron's presence (RPGBOT) — reflect spell.  16 effortless concentration — siphon power (Mattrellen 4★).
 *  18  split hex (Mattrellen 4★, RPGBOT strong) — patron's claim.  20 patron's truth — hex master (both 4★).
 */
const LINE = {
    1: "cackle", 2: "lesson-of-dreams", 4: "portents-of-the-haruspex", 6: "ceremonial-knife", 8: "spirit-familiar-witch",
    10: "lesson-of-death", 12: "coven-spell", 14: "patrons-presence", 16: "effortless-concentration", 18: "split-hex", 20: "patrons-truth",
};

/** Slugs this spec's code plays. */
const PLAYED = [
    "witch-spellcasting", "familiar-witch", "hex-spells", "patron", "patron-theme", "witch-lessons", "patrons-gift",
    "magical-fortitude", "expert-spellcaster", "reflex-expertise", "perception-expertise", "defensive-robes", "master-spellcaster", "will-of-the-pupil", "legendary-spellcaster",
    ...Object.keys(PATRONS),
    "lesson-of-dreams", "lesson-of-elements", "lesson-of-life", "lesson-of-protection", "lesson-of-vengeance", "lesson-of-shadow", "lesson-of-snow",
    "basic-lesson", "greater-lesson", "major-lesson",
    "reach-spell", "widen-spell", "cackle", "steady-spellcasting", "ceremonial-knife", "spirit-familiar-witch", "quickened-casting",
    "hex-focus", "siphon-power", "patrons-claim", "split-hex", "hex-master", "patrons-truth",
];

const CHASSIS = "a proficiency step, from the snapshot's chassis";

/** Slot alternatives: a lesson at the lesson levels, the played feats elsewhere. */
function slotTable() {
    const lessonsAt = (lvl) => Object.entries(LESSONS).filter(([, l]) => TIERS[lvl].includes(l.tier)).map(([s]) => s);
    return {
        1: ["cackle", "reach-spell", "widen-spell"],
        2: ["lesson-of-dreams", ...lessonsAt(2).filter((s) => s !== "lesson-of-dreams")],
        4: ["portents-of-the-haruspex"],
        6: ["ceremonial-knife", "steady-spellcasting", ...lessonsAt(6)],
        8: ["spirit-familiar-witch"],
        10: ["lesson-of-death", "quickened-casting", ...lessonsAt(10).filter((s) => s !== "lesson-of-death")],
        12: ["coven-spell", "hex-focus"],
        14: ["patrons-presence"],
        16: ["effortless-concentration", "siphon-power"],
        18: ["split-hex", "patrons-claim"],
        20: ["patrons-truth", "hex-master"],
    };
}

export const meta = {
    id: "witch",
    catalogue: { class: "witch" }, name: "Witch",
    subclasses: Object.keys(PATRONS), defaultSubclass: "the-resentment",
    slots: slotTable(),
    handles: PLAYED,
    partial: {
        cackle: "the free Sustain (Sustaining is not charged here); only its Focus Point is played",
        "familiar-witch": "a familiar's abilities act only through Spirit Familiar and Patron's Claim",
        "choir-politic": "share vision (Perception)", "the-inscribed-one": "discern secrets (Recall Knowledge)", "wilding-steward": "wilding word (attacks on a witch at the back)",
        "ripple-in-the-deep": "its familiar's push", "spinner-of-threads": "nudge fate read as +1 to an ally's next round of attacks",
        "lesson-of-protection": "blood ward's creature trait read as every benchmark creature's",
    },
    marks: catalogueMarks({
        modelled: {
            [CHASSIS]: ["weapon-expertise", "weapon-specialization"],
        },
        inert: {
            "a familiar's abilities never act in the benchmark's fights": ["enhanced-familiar", "incredible-familiar", "familiars-language", "stitched-familiar"],
            "the combat cantrips are already prepared; more cantrips known change no fight": ["cantrip-expansion"],
            "exploration, crafting or downtime: nothing in a fight": ["cauldron", "double-double", "witchs-bottle", "witchs-broom", "witchs-hut", "murksight", "witchs-charge", "witchs-communion", "rites-of-transfiguration", "lesson-of-memory", "lesson-of-renewal"],
            "hiding a spell: no benchmark creature notices": ["conceal-spell", "lesson-of-mischief"],
            "no sustained spell on the Default lines to keep up (Sustaining is not charged)": ["effortless-concentration"],
            "the benchmark has no swarms": ["scatter-swarm"],
            "an unarmed attack for a caster who never Strikes": ["witchs-armaments", "wild-witchs-armaments", "sympathetic-strike"],
        },
        unmodelled: {
            "summons are not modelled": ["rites-of-convocation"],
            "Counterspell is not modelled": ["counterspell-prepared", "reflect-spell"],
            "a reaction on a creature dropping (Portents of the Haruspex) is not written": ["portents-of-the-haruspex"],
            "a reaction lending an ally's spell a bonus or a spellshape is not written": ["coven-spell"],
            "Patron's Presence's aura against foes' magic is not written": ["patrons-presence"],
            "the lesson's hex is not written": ["lesson-of-decay", "lesson-of-favors", "lesson-of-the-flock", "lesson-of-the-shark", "lesson-of-vows", "lesson-of-bargains"],
            "the curse of death's stages are not written": ["lesson-of-death"],
            "out of scope: a legacy (pre-remaster) lesson": ["lesson-of-calamity", "lesson-of-the-frozen-queen"],
            "a class archetype (the seneschal witch): a different Build, not a patron": ["seneschal"],
        },
    }),
};

/** The feats and lessons a Build holds at `level`. */
function featsFor(level, picks) {
    const feats = new Set();
    const lessons = [];
    for (const [slot, def] of Object.entries(LINE)) {
        const n = Number(slot);
        if (n > level) continue;
        const pick = picks[slot] ?? def;
        if (!pick || pick === "none") continue;
        if (LESSONS[pick]) {
            // A lesson pick at a lesson level is that level's lesson feat and the lesson.
            const tier = TIERS[n] ? (TIERS[n].includes(LESSONS[pick].tier) ? n : null) : null;
            if (!tier) continue;
            feats.add(LESSON_FEAT[n === 2 ? "basic" : n === 6 ? "greater" : "major"]);
            feats.add(pick);
            lessons.push(pick);
        } else feats.add(pick);
    }
    return { feats, lessons };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The witch's plugin                                                                               */
/* ------------------------------------------------------------------------------------------------ */

function witchPlugin({ feats }) {
    return {
        id: "witch-hexes",
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.hexRound = null;
            },
            actionStart: ({ fight, actor, action, owner }) => {
                if (actor === owner && action.hex) owner.memory.hexRound = fight.round;
                // Needle of Vengeance: a hostile action by its target, a basic Will save for 2 mental a rank.
                if (actor.side !== owner.side && isUp(actor) && ["strike", "save", "custom"].includes(action.kind)) {
                    const n = actor.effects.find((e) => e.slug === "needle-of-vengeance" && e.source === owner.id);
                    if (n) saveAction(fight, owner, { action: { id: "needle-of-vengeance", kind: "save", dc: "spell", save: "will", basic: true, damage: [{ formula: String(n.needle), type: "mental" }], area: { type: "single" } }, targets: [actor] });
                }
            },
            turnStart: ({ fight, actor, owner }) => {
                // Life Boost's fast healing.
                const lb = actor.effects.find((e) => e.fastHealing && e.source === owner.id);
                if (lb && actor.hp > 0) heal(fight, owner, actor, lb.fastHealing, "life-boost");
            },
            turnEnd: ({ actor, owner }) => {
                // A hex condition that can't fall while the hex lasts (scrounger's glee): held at its floor.
                if (actor.side === owner.side || !isUp(actor)) return;
                if (actor.effects.some((e) => e.glee && e.source === owner.id) && !actor.conditions.has("frightened")) addCondition(actor, { slug: "frightened", value: 1, source: owner.id, feature: "scroungers-glee" });
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "witch" } = {}) {
    const patron = PATRONS[subclass];
    if (!patron) throw new Error(`Unknown patron "${subclass}"; one of ${meta.subclasses.join(", ")}`);
    const { feats, lessons } = featsFor(level, picks);
    const has = (f) => feats.has(f);
    const c = chassisFor("witch", {
        level, key: "int",
        attributes: { int: "key", dex: "mid", con: "mid", wis: "low", cha: "low", str: "dump" },
        armor: { category: "unarmored", item: 0, dexCap: 99 },
        weapon: { category: "simple" },
        spellAttribute: "int",
    });
    const top = Math.min(9, highestRank(level));
    const regular = fullCasterSlots(level);
    const slots = {};
    const table = TRADITIONS[patron.tradition];
    const plan = [];
    // Ceremonial Knife (6th): a wand of a familiar's spell, 1st rank (+1 rank at 8th and every 2 levels), once a day —
    // read as one more slot of that rank. Siphon Power (16th): one familiar spell a day at least a rank below the highest.
    const extra = {};
    if (has("ceremonial-knife")) { const r = Math.min(top - 1, 1 + Math.max(0, Math.floor((level - 6) / 2))); if (r >= 1) extra[r] = (extra[r] ?? 0) + 1; }
    if (has("siphon-power") && top >= 2) extra[top - 1] = (extra[top - 1] ?? 0) + 1;
    for (let r = 1; r <= top; r++) {
        const n = regular[r] + (extra[r] ?? 0);
        slots[r] = n;
        plan.push({ rank: r, spells: fill(lineFor(table, patron.prefer, r), n) });
    }
    const actions = [];
    const cr = cantripRank(level);
    for (const { rank, spells } of plan) {
        const copies = new Map();
        for (const s of spells) copies.set(s, (copies.get(s) ?? 0) + 1);
        for (const [s, k] of copies) actions.push(...castable(s, c, rank).map((a) => ({ ...a, frequency: { per: "day", max: k } })));
    }
    if (regular[10]) {
        slots[10] = 1 + (has("patrons-truth") ? 1 : 0);
        const ten = table[10]?.blast?.[0] ?? table[10]?.heal?.[0];
        if (ten) actions.push(...castable(ten, c, 10).map((a) => ({ ...a, frequency: { per: "day", max: slots[10] } })));
    }

    // Cantrips: the patron's hex cantrip and the tradition's damage cantrips.
    const hex = hexCantrip(patron.hex, c, cr);
    actions.push(...CANTRIPS[patron.tradition].map((s) => spellAt(s, c, { rank: cr })));
    if (hex) actions.push(hex);
    // Lesson hexes, each a Focus Point; the pool is the initial hex's, Cackle's and the lessons', to 3.
    for (const l of lessons) {
        const h = lessonHex(LESSONS[l].hex, c, cr);
        if (h) actions.push(h);
    }
    const pool = Math.min(3, 1 + (has("cackle") ? 1 : 0) + lessons.length);

    // actions/shed-spirit.json (Spirit Familiar, 8th): a Command; the familiar flies at an enemy for (6 + 2 per 2 levels
    // past 8th)d6 spirit, basic Will, and heals an ally half the damage. Once per 10 minutes (an encounter).
    if (has("spirit-familiar-witch")) {
        const dice = 6 + Math.max(0, Math.ceil((level - 8) / 2) * 2);
        const blow = { id: "shed-spirit", kind: "save", dc: "spell", save: "will", basic: true, damage: [{ formula: `${dice}d6`, type: "spirit" }], area: { type: "single" }, range: 40 };
        actions.push({
            id: "shed-spirit", name: "Shed Spirit", kind: "custom", cost: 1, frequency: { per: "encounter", max: 1 }, traits: ["concentrate", "manipulate"],
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 40).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand) => 1.4 * saveEV(fight, actor, blow, cand.targets[0]).ev,
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const before = t.hp;
                saveAction(fight, actor, { action: blow, targets: [t] });
                const dealt = Math.max(0, before - t.hp);
                const ally = alliesOf(fight, actor).filter((a) => !a.dead && a.hp < a.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
                if (ally && dealt) heal(fight, actor, ally, Math.floor(dealt / 2), "shed-spirit");
            },
        });
    }
    // actions/patrons-claim.json (18th): a Command; 10d10 spirit, basic Fortitude; a Focus Point back on a failure. Once an hour.
    if (has("patrons-claim")) {
        const blow = { id: "patrons-claim", kind: "save", dc: "spell", save: "fortitude", basic: true, damage: [{ formula: "10d10", type: "spirit" }], area: { type: "single" }, range: 30 };
        actions.push({
            id: "patrons-claim", name: "Patron's Claim", kind: "custom", cost: 1, frequency: { per: "day", max: 1 }, traits: ["concentrate", "manipulate"],
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 30).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand) => saveEV(fight, actor, blow, cand.targets[0]).ev,
            run: (fight, actor, choice) => {
                const [r] = saveAction(fight, actor, { action: blow, targets: choice.targets });
                if (r && r.degree <= 1) actor.focus = Math.min(actor.focusMax, actor.focus + 1);
            },
        });
    }
    // Split Hex (18th): a harmful single-target hex takes a second target, at 2 ranks lower (read as the same rank).
    let all = actions;
    if (has("split-hex")) {
        for (const a of actions.filter((x) => x.hex && x.kind === "save" && x.area?.type === "single")) {
            all.push({ ...a, name: `${a.name} [Split Hex]`, cost: (a.cost ?? 1) + 1, shapeCost: 1, shape: "split-hex", area: { type: "burst", size: 30, maxTargets: 2 } });
        }
    }
    all = withShapes(all, feats, { top });

    // One hex a turn (Hex Master lifts it).
    const gate = (cand, { fight, actor }) => {
        const a = cand.action;
        if (a.hex && !has("hex-master") && actor.memory.hexRound === fight.round) return 0;
        if (a.shape === "split-hex") return undefined;
        return undefined;
    };

    const slugs = [...classFeatureSlugs("witch", level), subclass, ...feats];
    const coverage = coverageOf(meta, slugs);
    if (!hex) coverage.unmodelled.push({ item: paizoItem(patron.hex)?.name ?? patron.hex, what: "nothing in the hex reaches the benchmark's fights" });
    return {
        id: seat, name: "Witch", side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, spellDC: c.spellDC, classDC: c.classDC, attributes: c.attr,
        skills: { occultism: skillModifier(c.attr.int, primarySkill(level), level) },
        saveAdjustments: saveAdjustmentsAt("witch", level),
        resources: { slots, focus: pool },
        actions: all,
        policy: casterPolicy(gate),
        plugins: [casterPlugin({ feats, refill: has("hex-focus"), label: "witch" }), witchPlugin({ feats })],
        coverage,
        notes: { patron: subclass, tradition: patron.tradition, lessons, feats: [...feats] },
    };
}

