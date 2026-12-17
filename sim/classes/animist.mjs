/**
 * Animist (War of Immortals): a Wisdom-keyed divine caster with two spell pools — its own prepared divine slots and the
 * spontaneous slots of the apparitions it attunes to each day — and a sustained vessel spell from its primary
 * apparition. The animistic practice is the Subclass: liturgist (the Default), medium, seer and shaman. The day's
 * apparitions are Slots: the pair at 1st (primary first), the third at 7th, the fourth at 15th. Animist class feats
 * start at 2nd (`meta.featLevels`). Reviewed against RPGBOT's three Animist guides (#162): their blue and green options.
 *
 * - **Chassis** (snapshot): 8 Hit Points; Fortitude expert 3; Reflex expert 11; Will expert, master 13; light and medium armor
 *   trained, expert 11; spell attack and DC expert 7, master 15, legendary 19.
 * - **Spells per day**: animist slots two of each rank (one of a rank gained at an odd level; a 10th only with True Channel
 *   Spell); apparition slots one of each rank, two of the lower ones as the table grows, a 10th at 19th. Apparition spells are
 *   signature spells.
 * - **Apparitions** (`class-features/<apparition>.json`): seven are attuned by some line or Swap (steward of stone and fire,
 *   lurker in devouring dark, custodian of groves and gardens, echo of lost moments, witness to ancient battles, stalker in
 *   darkened boughs, speaker in sibilance); the six the guide rates orange or red are not. Vessel spells played: earth's bile,
 *   garden of healing, embodiment of battle. A vessel spell is cast or Sustained once a round; a Focus Point casts it, and only a
 *   primary apparition's can be cast (the liturgist's Circle of Spirits makes another primary for one action).
 * - **Spells written by hand** (animist/spells.mjs): protector tree, quandary, frost pillar, petrify, weapon storm, enlarge,
 *   weapon of judgment, moment of renewal, field of life. Gentle Breeze and Garden of Healing heal the party between fights.
 * - **Practices**: liturgist — Circle of Spirits, Dancing Invocation (a Step also Sustains); medium — two primaries from 9th,
 *   and a martial build on the Witness (greatclub, Grudge Strike, Embodiment of Battle's Reactive Strike); seer — a status bonus
 *   to AC and saves against the bestiary's spirits and incorporeal undead, spirit and void resistance from 9th; shaman — the
 *   spirit familiar, which never acts (a familiar cannot Strike).
 *
 * Feats played: Channeler's Stance (+ the spell's rank to energy damage and to vitality healing), Channeled Protection,
 * Spiritual Expansion Spell, Blazing Spirit, Embodiment of the Balance, Cardinal Guardians (14th), Whispers of Warning,
 * Medium's Awareness, Grudge Strike, Spirit's Sacrifice, Apparition Stabilization, Echoing Channel, Cycle of Souls, True
 * Channel Spell.
 *
 * Approximations and gaps:
 * - Vessel spells and the sustained apparition spells are Sustained for real (engine/sustain.mjs, wizard.mjs SUSTAINED).
 * - Channeler's Stance's bonus is added to each creature's damage after its save (pf2e adds it before halving).
 * - Quandary stuns a foe for a turn (half a stun's worth: the party cannot Strike it meanwhile) and is cast only against two or more.
 * - Weapon of Judgment's weapon Strikes once for each hostile action of the judged creature ("peace").
 * - Spirit's Sacrifice does not disperse the apparition; the avatar, forms (Devouring Dark, Darkened Forest), Store Time,
 *   Relinquish Control, Synchronization and the familiar are not played.
 *
 * Sources for the Default lines (summarised, never quoted):
 *   [RB-A]  RPGBOT, Animist Class, Feats and Apparitions guides (https://rpgbot.net/p2/characters/classes/animist/): the colour
 *           ratings; Witness to Ancient Battles "a necessity" for a martial animist; Steward of Stone and Fire the blaster.
 *   [PZ-AA] Paizo forums, "All Things Animist" (https://paizo.com/threads/rzs55aqj&page=3?All-Things-Animist).
 *   [R-LIT] r/Pathfinder2e, "Getting your Steps in, 9th level Liturgist Animist" (https://www.reddit.com/r/Pathfinder2e/comments/1gaw9hd/).
 *   [AoN]   https://2e.aonprd.com/Classes.aspx?ID=64, https://2e.aonprd.com/Apparitions.aspx
 * Ordering check (build/sim-checks/animist.mjs): the build's shape (martial medium, Circle of Spirits cost, Cardinal Guardians at 14th).
 */
import { AREA_CAP, dealDamage, heal, saveAction, sustainSpell } from "../engine/actions.mjs";
import { alliesOf, distance, foesOf, isUp } from "../engine/state.mjs";
import { endSustained } from "../engine/sustain.mjs";
import { bestSustain, pressureOn, scoreOf } from "../policy/greedy.mjs";
import { addEffect, removeCondition } from "../rules/conditions.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { FAILURE, SUCCESS } from "../rules/degree.mjs";
import { weaponStrike } from "../chassis.mjs";
import { bestArmor, cantripRank, catalogueMarks, chassisFor, classFeatureSlugs, coverageOf, highestRank, primarySkill, secondarySkill, saveAdjustmentsAt, skillModifier } from "./paizo.mjs";
import { ONE_MINUTE, castSpell, casterPlugin, casterPolicy, fill, preparedSlots, withShapes } from "./wizard.mjs";
import { EXTRA_SPELLS as FIRST_SPELLS, judgmentPlugin } from "./animist/spells.mjs";
import { battleForms, extraActions, extraGate, extraPlugin, variants } from "./animist/extras.mjs";
import { MORE_SPELLS, MORE_VESSELS, vesselPlugin } from "./animist/vessels.mjs";

const CLS = "animist";
const EXTRA_SPELLS = { ...FIRST_SPELLS, ...MORE_SPELLS };

/** Each apparition's repertoire (class-features/<slug>.json): its cantrip and its spell of each rank; its vessel spell. */
const APPARITIONS = {
    "steward-of-stone-and-fire": { cantrip: "ignition", spells: { 1: "interposing-earth", 2: "exploding-earth", 3: "fireball", 4: "wall-of-fire", 5: "wall-of-stone", 6: "petrify", 7: "volcanic-eruption", 8: "earthquake", 9: "falling-stars" }, vessel: "earths-bile", lore: ["mountain", "volcano"] },
    "lurker-in-devouring-dark": { cantrip: "caustic-blast", spells: { 1: "grim-tendrils", 2: "acid-grip", 3: "aqueous-orb", 4: "grasp-of-the-deep", 5: "wall-of-ice", 6: "frost-pillar", 7: "hungry-depths", 8: "arctic-rift", 9: "implosion" }, vessel: "devouring-dark-form", lore: ["ocean", "sailing"] },
    "custodian-of-groves-and-gardens": { cantrip: "tangle-vine", spells: { 1: "protector-tree", 2: "gentle-breeze", 3: "safe-passage", 4: "peaceful-bubble", 5: "truespeech", 6: "field-of-life", 7: "lifewood-cage", 8: "moment-of-renewal", 9: "natures-enmity" }, vessel: "garden-of-healing", lore: ["farming", "herbalism"] },
    "echo-of-lost-moments": { cantrip: "figment", spells: { 1: "deja-vu", 2: "dispel-magic", 3: "curse-of-lost-time", 4: "vision-of-death", 5: "illusory-scene", 6: "phantasmal-calamity", 7: "retrocognition", 8: "quandary", 9: "foresight" }, vessel: "store-time", lore: ["fortune-telling"] },
    "witness-to-ancient-battles": { cantrip: "shield", spells: { 1: "sure-strike", 2: "enlarge", 3: "ghostly-weapon", 4: "weapon-storm", 5: "invoke-spirits", 6: "phantasmal-calamity", 7: "true-target", 8: "canticle-of-everlasting-grief", 9: "weapon-of-judgment" }, vessel: "embodiment-of-battle", lore: ["battlegrounds", "heraldry"] },
    "stalker-in-darkened-boughs": { cantrip: "gouging-claw", spells: { 1: "runic-body", 2: "vomit-swarm", 3: "wall-of-thorns", 4: "bestial-curse", 5: "moon-frenzy", 6: "tangling-creepers", 7: "unfettered-pack", 8: "monstrosity-form", 9: "wrathful-storm" }, vessel: "darkened-forest-form", lore: ["forest", "hunting"] },
    "speaker-in-sibilance": { cantrip: "puff-of-poison", spells: { 1: "ill-omen", 2: "stupefy", 3: "hypercognition", 4: "snake-fangs", 5: "slither", 6: "petrify", 7: "mask-of-terror", 8: "unrelenting-observation", 9: "unfathomable-song" }, vessel: "crown-of-prophets", lore: ["fortune-telling", "mountain"] },
    "crafter-in-the-vault": { cantrip: "sigil", spells: { 1: "mending", 2: "knock", 3: "ghostly-weapon", 4: "creation", 5: "impaling-spike", 6: "wall-of-metal", 7: "beheading-buzz-saw", 8: "ferrous-form", 9: "resplendent-mansion" }, vessel: "traveling-workshop" },
    "impostor-in-hidden-places": { cantrip: "telekinetic-hand", spells: { 1: "ill-omen", 2: "invisibility", 3: "veil-of-privacy", 4: "liminal-doorway", 5: "strange-geometry", 6: "mislead", 7: "planar-palace", 8: "disappearance", 9: "phantasmagoria" }, vessel: "discomfiting-whispers" },
    "monarch-of-the-fey-courts": { cantrip: "tangle-vine", spells: { 1: "charm", 2: "create-food", 3: "enthrall", 4: "suggestion", 5: "hallucination", 6: "dominate", 7: "mask-of-terror", 8: "uncontrollable-dance", 9: "unfathomable-song" }, vessel: "nymphs-grace" },
    "reveler-in-lost-glee": { cantrip: "prestidigitation", spells: { 1: "dizzying-colors", 2: "laughing-fit", 3: "hypnotize", 4: "confusion", 5: "illusory-scene", 6: "vibrant-pattern", 7: "warp-mind", 8: "quandary", 9: "wails-of-the-damned" }, vessel: "tricksters-mirrors" },
    "shepherd-of-errant-winds": { cantrip: "slashing-gust", spells: { 1: "tailwind", 2: "propulsive-breeze", 3: "wall-of-wind", 4: "vapor-form", 5: "scouting-eye", 6: "mislead", 7: "vacuum", 8: "punishing-winds", 9: "wrathful-storm" }, vessel: "gift-of-the-anemos" },
    "vanguard-of-roaring-waters": { cantrip: "rousing-splash", spells: { 1: "hydraulic-push", 2: "mist", 3: "crashing-wave", 4: "hydraulic-torrent", 5: "control-water", 6: "personal-ocean", 7: "dancing-fountain", 8: "whirlpool", 9: "wrathful-storm" }, vessel: "river-carving-mountains" },
};
const WITNESS = "witness-to-ancient-battles";

/** The divine line by rank for the animist's own slots: a heal and a blast at each rank (divine list). */
const DIVINE = {
    1: ["heal", "fear"], 2: ["heal", "sudden-blight"], 3: ["heal", "vampiric-feast"], 4: ["divine-wrath", "heal"], 5: ["divine-immolation", "heal"],
    6: ["vampiric-exsanguination", "heal"], 7: ["sunburst", "heal"], 8: ["divine-armageddon", "heal"], 9: ["massacre", "heal"], 10: ["revival"],
};

/**
 * Each practice's Default line: its apparitions, then a feat at every even level (the earlier guide-consensus lines; the only
 * change is Cardinal Guardians, a 14th-level feat, moved from 12th). The guides are advisors here (#162): Whispers of Warning,
 * Medium's Awareness, Spirit's Sacrifice, Grudge Strike and the martial build on the Witness are Slot options, played.
 */
// Re-picked from the Swaps for Band v4 (#207): 10 Apparition's Quickening, over Embodiment of the Balance.
const BLASTER = { 2: "channelers-stance", 4: "spiritual-expansion-spell", 6: "blazing-spirit", 8: "channeled-protection", 10: "apparitions-quickening", 12: "apparition-stabilization", 14: "cardinal-guardians", 16: "spiritual-spellshape-stance", 18: "echoing-channel", 20: "true-channel-spell" };
const LINES = {
    liturgist: { 1: "steward-of-stone-and-fire+lurker-in-devouring-dark", 7: "echo-of-lost-moments", 15: WITNESS, ...BLASTER },
    medium: { 1: "steward-of-stone-and-fire+custodian-of-groves-and-gardens", 7: "lurker-in-devouring-dark", 15: "echo-of-lost-moments", ...BLASTER },
    seer: { 1: "steward-of-stone-and-fire+lurker-in-devouring-dark", 7: "echo-of-lost-moments", 15: WITNESS, ...BLASTER },
    shaman: { 1: "steward-of-stone-and-fire+lurker-in-devouring-dark", 7: "echo-of-lost-moments", 15: WITNESS, ...BLASTER },
};
const PRACTICE_FEATURE = { liturgist: "liturgist", medium: "medium", seer: "seer", shaman: "shaman" };

const PLAYED = ["channelers-stance", "channeled-protection", "spiritual-expansion-spell", "blazing-spirit", "embodiment-of-the-balance", "cardinal-guardians",
    "apparition-stabilization", "echoing-channel", "true-channel-spell", "circle-of-spirits", "whispers-of-warning", "mediums-awareness", "grudge-strike",
    "spirits-sacrifice", "cycle-of-souls",
    "relinquish-control", "instinctive-maneuvers", "spirit-walk", "apparitions-quickening", "apparitions-reflection", "roaring-heart", "forests-heart", "monstrous-inclinations"];
const FEATURES_PLAYED = ["apparition-attunement", "animistic-practice", "animist-apparition-spellcasting", "liturgist", "medium", "seer", "shaman", "third-apparition",
    "fourth-apparition", "supreme-incarnation", "steward-of-stone-and-fire", "lurker-in-devouring-dark", "custodian-of-groves-and-gardens", "echo-of-lost-moments",
    "witness-to-ancient-battles", "stalker-in-darkened-boughs", "speaker-in-sibilance",
    "crafter-in-the-vault", "impostor-in-hidden-places", "monarch-of-the-fey-courts", "reveler-in-lost-glee", "shepherd-of-errant-winds", "vanguard-of-roaring-waters"];
const NEW = ["crafter-in-the-vault", "impostor-in-hidden-places", "monarch-of-the-fey-courts", "reveler-in-lost-glee", "shepherd-of-errant-winds", "vanguard-of-roaring-waters"];

export const meta = {
    id: CLS,
    catalogue: { class: CLS },
    name: "Animist",
    subclasses: Object.keys(LINES),
    defaultSubclass: "liturgist",
    featLevels: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
    slots: {
        1: ["steward-of-stone-and-fire+lurker-in-devouring-dark", `${WITNESS}+custodian-of-groves-and-gardens`, "steward-of-stone-and-fire+custodian-of-groves-and-gardens", "lurker-in-devouring-dark+steward-of-stone-and-fire",
            "custodian-of-groves-and-gardens+steward-of-stone-and-fire", "steward-of-stone-and-fire+echo-of-lost-moments", `steward-of-stone-and-fire+${WITNESS}`,
            "steward-of-stone-and-fire+stalker-in-darkened-boughs", "steward-of-stone-and-fire+speaker-in-sibilance",
            "stalker-in-darkened-boughs+steward-of-stone-and-fire", "speaker-in-sibilance+steward-of-stone-and-fire", "echo-of-lost-moments+steward-of-stone-and-fire",
            ...NEW.map((a) => `${a}+steward-of-stone-and-fire`)],
        2: ["channelers-stance", "spiritual-expansion-spell", "embodiment-of-the-balance", "relinquish-control"],
        4: ["spiritual-expansion-spell", "channeled-protection"],
        6: ["blazing-spirit", "apparition-stabilization", "mediums-awareness", "grudge-strike", "roaring-heart"],
        7: ["echo-of-lost-moments", "lurker-in-devouring-dark", "custodian-of-groves-and-gardens", WITNESS, "steward-of-stone-and-fire", "stalker-in-darkened-boughs", "speaker-in-sibilance", ...NEW],
        8: ["channeled-protection", "apparitions-reflection", "instinctive-maneuvers", "spirit-walk"],
        10: ["embodiment-of-the-balance", "apparitions-quickening"],
        12: ["apparition-stabilization", "whispers-of-warning"],
        14: ["cardinal-guardians"],
        15: [WITNESS, "echo-of-lost-moments", "custodian-of-groves-and-gardens", "lurker-in-devouring-dark", "stalker-in-darkened-boughs", "speaker-in-sibilance", ...NEW],
        16: ["spiritual-spellshape-stance", "apparition-stabilization", "forests-heart", "monstrous-inclinations"],
        18: ["spirits-sacrifice", "echoing-channel", "cycle-of-souls"],
        20: ["true-channel-spell"],
    },
    handles: [...PLAYED, ...FEATURES_PLAYED],
    partial: {
        liturgist: "Invocation of Praise (17th) is not played",
        medium: "Invocation of Synchronization (17th) is not played",
        seer: "its bonus plays only against the bestiary's spirits and incorporeal undead; apparition sight is not played",
        shaman: "the spirit familiar never acts: a familiar cannot Strike, and its other abilities are utility",
        "lurker-in-devouring-dark": "its vessel spell's battle forms are not worn, only the tentacles; aqueous orb and wall of ice are not played",
        "echo-of-lost-moments": "its utility spells are not played",
        "witness-to-ancient-battles": "sure strike, ghostly weapon and true target are not played",
        "custodian-of-groves-and-gardens": "tangle vine, safe passage, peaceful bubble, truespeech, lifewood cage and nature's enmity are not played",
        "steward-of-stone-and-fire": "its walls and interposing earth are not played",
        "stalker-in-darkened-boughs": "wall of thorns, moon frenzy, tangling creepers and unfettered pack are not played",
        "speaker-in-sibilance": "its vessel spell's fangs, hypercognition and snake fangs are not played",
        "crafter-in-the-vault": "its vessel spell is tools and a workshop: nothing in a fight; two of its spells play",
        "impostor-in-hidden-places": "its illusions and hiding spells are not played",
        "monarch-of-the-fey-courts": "charm, enthrall, hallucination and unfathomable song are not played; dominate is read as confusion",
        "reveler-in-lost-glee": "hypnotize and illusory scene are not played",
        "shepherd-of-errant-winds": "its walls, storms and flight are not played",
        "vanguard-of-roaring-waters": "the river's difficult terrain, control water and wrathful storm are not played",
        "apparitions-quickening": "kept for the day's last fight, since the apparition is gone until morning",
        "relinquish-control": "no Roster ability controls or confuses: taken for the maneuvers of Instinctive Maneuvers",
        "instinctive-maneuvers": "Grapple, Shove and Trip, not Reposition",
        "monstrous-inclinations": "the cave worm's form",
        "spirit-walk": "the first round, read as each ally's first turn",
        "supreme-incarnation": "the avatar is not played; the 10th-rank slot casts the highest apparition spell",
        "spirits-sacrifice": "the apparition it disperses stays attuned",
    },
    marks: catalogueMarks({
        modelled: {
            "chassis: proficiency or a save adjustment, from the snapshot": ["fortitude-expertise", "expert-spellcaster", "perception-expertise", "expert-protections", "simple-weapon-expertise",
                "master-of-mind-and-spirit", "master-spellcaster", "legendary-spellcaster", "weapon-specialization"],
        },
        inert: {
            "the animist never Strikes in the blaster's builds (a back-line caster)": ["apparitions-enhancement"],
            "a familiar never acts in the benchmark's fights": ["spirit-familiar-animist", "enhanced-familiar", "incredible-familiar-animist", "apparition-cloud"],
            "flight and terrain the line cannot use": ["fly-on-shadowed-wings", "wind-seeker", "walk-the-wilds", "jesters-gambol"],
            "its free spellshape only shapes spirit, vitality or void spells, and the line has no spellshape it plays on them": ["spiritual-spellshape-stance"],
            "a spell's range on the grid is never short": ["grasping-spirits-spell"],
            "a spell hidden from creatures that never notice": ["conceal-spell"],
            "the afterlife: nothing in a fight": ["eternal-guide"],
        },
        unmodelled: {
            "no Roster creature Hides, Seeks, or wears another shape": ["apparition-sense", "shadows-within-shadows", "banish-falsehoods-of-flesh"],
        },
    }),
};

/* ------------------------------------------------------------------------------------------------ */
/*  Slots                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/** Animist slots: two of each rank, one of a rank gained at this odd level. */
function animistSlots(level, feats) {
    const top = Math.min(9, highestRank(level));
    const out = {};
    for (let r = 1; r <= top; r++) out[r] = r === top && level % 2 === 1 ? 1 : 2;
    if (feats.has("true-channel-spell") && level >= 20) out[10] = 1;
    return out;
}

/** Apparition slots (keys `p1`…`p10`): one per rank, two of the lower ranks as the table grows; a 10th at 19th. */
function apparitionSlots(level) {
    const top = Math.min(9, highestRank(level));
    const twoUpTo = level >= 19 ? 8 : level >= 17 ? 7 : level >= 15 ? 6 : level >= 13 ? 5 : level >= 11 ? 4 : level >= 10 ? 3 : 0;
    const out = {};
    for (let r = 1; r <= top; r++) out[`p${r}`] = r <= twoUpTo ? 2 : 1;
    if (level >= 19) out.p10 = 1;
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Vessel spells                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

const ENERGY = new Set(["acid", "cold", "electricity", "fire", "force", "sonic", "vitality", "void"]);

function stateOf(actor) {
    return (actor.memory.animist ??= { primaries: [...(actor.spec.notes?.primaries ?? [])] });
}

/**
 * A vessel spell: cast for a Focus Point (one action), then Sustained (one action) once a round — the engine's Sustain
 * (engine/sustain.mjs), which ends it at a turn it is not Sustained in; cast again, it costs another point. Its pulse
 * happens as it is cast and at each Sustain, aimed anew. Valued as it is cast: now and, while Sustained, about once more.
 *
 * Only a primary apparition's vessel spell can be cast. A liturgist's Circle of Spirits (feats/class/animist/level-1/
 * circle-of-spirits.json: 1 action, once a round) makes another attuned apparition primary — and ends the old one's vessel
 * spell — so a liturgist can also cast the others' for one action more (`circle: true`).
 */
function vessel(id, name, { rank, app, pulse, candidates, worth, traits, circle = false }) {
    const running = (actor) => actor.sustaining.some((e) => e.action.feature === id);
    const again = {
        id, name: `Sustain ${name}`, feature: id, app, kind: "custom", rank, vessel: true, apparition: true, traits: ["concentrate"],
        candidates: (fight, actor) => candidates(fight, actor),
        score: (fight, actor, cand, state) => worth(fight, actor, cand, state),
        run: (fight, actor, choice) => pulse(fight, actor, choice),
    };
    const make = (suffix, extra, allowed, onCast) => ({
        id: `${id}${suffix}`, name: extra ? `Circle of Spirits, ${name}` : name, feature: id, app, kind: "custom", cost: 1 + extra, rank, spell: true, vessel: true, apparition: true,
        resource: { focus: 1 }, traits: ["animist", "focus", ...traits],
        candidates: (fight, actor) => (running(actor) || !allowed(actor) ? [] : candidates(fight, actor)),
        score: (fight, actor, cand, state) => 2 * worth(fight, actor, cand, state),
        run: (fight, actor, choice) => {
            onCast?.(fight, actor);
            pulse(fight, actor, choice);
        },
        sustain: { max: ONE_MINUTE, again },
    });
    const out = [make("", 0, (actor) => stateOf(actor).primaries.includes(app), null)];
    if (circle) {
        out.push(make("-circle", 1, (actor) => !stateOf(actor).primaries.includes(app), (fight, actor) => {
            stateOf(actor).primaries = [app];
            for (const e of [...actor.sustaining]) if (e.action.vessel && e.action.feature !== id) endSustained(fight, actor, e, "switched");
        }));
    }
    return out;
}

/** spells/focus/animist/earths-bile.json. */
function earthsBile(rank, app, circle) {
    const n = 1 + Math.floor((rank - 1) / 2);
    const action = {
        id: "earths-bile", feature: "earths-bile", kind: "save", dc: "spell", save: "reflex", basic: true, rank, apparition: true,
        damage: [{ formula: `${n}d4`, type: "fire" }, { formula: `${n}d4`, type: "bludgeoning" }, { formula: String(Math.ceil(rank / 2)), type: "fire", persistent: true }],
        area: { type: "burst", size: 10 },
    };
    const targetsAt = (fight, actor, centre) => foesOf(fight, actor).filter((f) => distance(f, centre) <= 10)
        .sort((a, b) => distance(a, centre) - distance(b, centre)).slice(0, AREA_CAP.burst(10));
    return vessel("earths-bile", "Earth's Bile", {
        rank, app, circle, traits: ["earth", "fire", "manipulate"],
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 30).map((f) => ({ targets: targetsAt(fight, actor, f) })),
        worth: (fight, actor, cand, state) => scoreOf(fight, actor, { action, targets: cand.targets }, state),
        pulse: (fight, actor, choice) => {
            const centre = choice.targets.find(isUp) ?? foesOf(fight, actor).find((f) => distance(actor, f) <= 30);
            if (centre) saveAction(fight, actor, { action, targets: targetsAt(fight, actor, centre) });
        },
    });
}

/** spells/focus/animist/garden-of-healing.json: everyone within 10 ft heals (rank)d4 as it is cast and Sustained. */
function gardenOfHealing(rank, app, circle) {
    const formula = `${rank}d4`;
    const near = (fight, actor) => alliesOf(fight, actor).filter((a) => !a.dead && !a.spec.companionOf && distance(actor, a) <= 10);
    return vessel("garden-of-healing", "Garden of Healing", {
        rank, app, circle, traits: ["aura", "healing", "mental"],
        candidates: (fight, actor) => (near(fight, actor).some((a) => a.hp < a.maxHp) ? [{ targets: [actor] }] : []),
        worth: (fight, actor) => near(fight, actor).reduce((s, a) => s + 0.6 * Math.min(a.maxHp - a.hp, averageOf(formula)), 0),
        pulse: (fight, actor) => {
            for (const a of near(fight, actor)) heal(fight, actor, a, rollFormula(formula, fight.rng), "garden-of-healing");
        },
    });
}

/**
 * spells/focus/animist/embodiment-of-battle.json: martial weapons as simple, +1 status to attack and damage rolls with weapons
 * and unarmed attacks (+2 from 4th rank, +3 from 7th), Reactive Strike, and −2 status to spell attacks and DCs, while it is
 * Sustained. `plugin` keeps the reaction in step with it.
 */
function embodimentOfBattle(rank, app, circle) {
    const b = rank >= 7 ? 3 : rank >= 4 ? 2 : 1;
    const effect = {
        slug: "embodiment-of-battle", feature: "embodiment-of-battle",
        modifiers: [{ domains: ["attack"], value: b, type: "status" }, { domains: ["damage"], value: b, type: "status" }, { domains: ["spell-attack"], value: -2, type: "status" }, { domains: ["spell-dc"], value: -2, type: "status" }],
    };
    // Only a build with a weapon or unarmed Strike has anything to gain from it; a caster that casts alone only loses 2 from its spells.
    const up = (fight, actor) => (actor.spec.actions.some((x) => x.kind === "strike" && !x.spell) && foesOf(fight, actor).some((f) => isUp(f)) ? [{ targets: [actor] }] : []);
    return vessel("embodiment-of-battle", "Embodiment of Battle", {
        rank, app, circle, traits: ["morph"], candidates: up,
        worth: (fight, actor, cand, state) => scoreOf(fight, actor, { action: { kind: "buff", effect: { ...effect, duration: { turns: 3 } } }, targets: [actor] }, state),
        pulse: (fight, actor) => {
            if (!actor.effects.some((e) => e.slug === "embodiment-of-battle")) addEffect(actor, { ...effect }, actor.id);
        },
    });
}

/** Each apparition's vessel spell the Simulator plays, by its name. */
const K = { vessel, stateOf, spiritual };
const VESSELS = { "earths-bile": earthsBile, "garden-of-healing": gardenOfHealing, "embodiment-of-battle": embodimentOfBattle,
    ...Object.fromEntries(Object.entries(MORE_VESSELS).map(([name, make]) => [name, (rank, app, circle) => make(K, rank, app, circle)])) };

/* ------------------------------------------------------------------------------------------------ */
/*  Spells                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

/** A spell action, or null when the extractor cannot read it (a wall, a utility spell). */
function trySpell(slug, c, opts) {
    try {
        return castSpell(slug, c, opts);
    } catch {
        return null;
    }
}

/** spiritual-expansion-spell.json: a burst of 10 ft or more +5; a cone or line of 15 ft or less +5, a longer one +10. */
function expanded(a) {
    const area = a.area;
    if (a.kind !== "save" || !area || area.type === "single" || a.lasting) return null;
    let size = area.size;
    if (area.type === "burst" && size >= 10) size += 5;
    else if (["cone", "line"].includes(area.type)) size += size <= 15 ? 5 : 10;
    else return null;
    const grown = { ...area, size, maxTargets: undefined };
    const before = AREA_CAP[area.type]?.(area.size) ?? 0;
    const after = AREA_CAP[area.type]?.(size) ?? 0;
    if (after <= before) return null;
    return { ...a, cost: (a.cost ?? 2) + 1, area: grown, name: `${a.name ?? a.id} [Spiritual Expansion]`, shape: "spiritual-expansion-spell", traits: [...(a.traits ?? []), "concentrate", "spellshape"] };
}

function apparitionSpells(c, level, attuned, feats, ctx) {
    const top = Math.min(9, highestRank(level));
    const out = [];
    const repertoire = new Map();
    for (const app of attuned) {
        for (const [rank, slug] of Object.entries(APPARITIONS[app].spells)) {
            if (Number(rank) > top) continue;
            if (!repertoire.has(slug)) repertoire.set(slug, { base: Number(rank), app });
        }
    }
    // embodiment-of-the-balance.json: heal and harm in the apparition repertoire.
    if (feats.has("embodiment-of-the-balance")) repertoire.set("heal", { base: 1, app: attuned[0] });
    const slots = apparitionSlots(level);
    for (const [key] of Object.entries(slots)) {
        const r = Number(key.slice(1));
        for (const [slug, { base, app }] of repertoire) {
            if (base > Math.min(r, 9)) continue;
            // Signature spells: cast heightened to the slot's rank. Below the top two ranks only the slot's own spells, to keep
            // the list short (a lower spell heightened is what the policy would pick anyway at the top).
            if (r < top - 1 && base !== r && slug !== "heal") continue;
            const own = EXTRA_SPELLS[slug];
            const a = own ? own(c, r, key, ctx) : trySpell(slug, c, { rank: r, slot: key, ...(slug === "heal" ? { cost: 2, bonus: 8 * r } : {}) });
            if (a && !(own && a.kind === "custom" && !a.candidates)) out.push({ ...a, id: `app-${slug}-${r}`, apparition: true, app });
        }
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

/** Whether a creature is one the seer's invocations guard against: spirits, haunts and incorporeal undead. */
function spiritual(c) {
    const t = c.spec.traits ?? [];
    return t.includes("spirit") || t.includes("haunt") || (t.includes("undead") && t.includes("incorporeal"));
}

function animistPlugin(cfg) {
    const has = (s) => cfg.feats.has(s);
    const seerBonus = cfg.level >= 17 ? 3 : cfg.level >= 9 ? 2 : 1;
    return {
        id: "animist",
        on: {
            encounterStart: ({ owner }) => {
                const m = stateOf(owner);
                m.blazing = false;
                m.whispered = false;
                m.primaries = [...cfg.primaries];
                m.cardinalLive = null;
            },
            actionStart: ({ fight, actor, action, choice, owner }) => {
                // seer: invocations of sight and protection against the abilities of spirits, haunts and incorporeal undead.
                if (cfg.practice === "seer" && actor !== owner && actor.side !== owner.side && spiritual(actor)) {
                    addEffect(owner, { slug: "seer-ward", feature: "seer", modifiers: [{ domains: ["ac"], value: seerBonus, type: "status" }, { domains: ["saving-throw"], value: seerBonus, type: "status" }] }, owner.id);
                }
                if (actor !== owner) return;
                const m = stateOf(owner);
                m.targets = (choice?.targets ?? []).filter(isUp);
                // A Sustain of an apparition or vessel spell is that spell's damage again (Channeler's Stance reads it).
                const spell = action.kind === "sustain" ? choice.sustain?.action : action;
                m.casting = spell?.apparition ? spell.rank ?? cfg.cantripRank : null;
                m.lastFromSlot = !!action.resource?.slot;
                // cardinal-guardians.json: against a creature marked by one apparition's spell, the spells of the others
                // attack at +2 and are saved against at −2.
                if (has("cardinal-guardians") && spell?.apparition && spell.app) {
                    const marked = foesOf(fight, owner).filter((f) => f.effects.some((e) => e.slug === "cardinal-mark" && e.source === owner.id && e.app !== spell.app));
                    if (marked.length) {
                        m.cardinalLive = marked;
                        for (const f of marked) addEffect(f, { slug: "cardinal-live", feature: "cardinal-guardians", modifiers: [{ domains: ["saving-throw"], value: -2, type: "status" }] }, owner.id);
                        addEffect(owner, { slug: "cardinal-attack", feature: "cardinal-guardians", modifiers: [{ domains: ["spell-attack"], value: 2, type: "status" }] }, owner.id);
                    }
                }
            },
            actionEnd: ({ fight, actor, action, choice, owner }) => {
                owner.effects = owner.effects.filter((e) => e.slug !== "seer-ward");
                if (actor !== owner) return;
                const m = stateOf(owner);
                m.casting = null;
                if (m.cardinalLive) {
                    for (const f of m.cardinalLive) f.effects = f.effects.filter((e) => e.slug !== "cardinal-live");
                    owner.effects = owner.effects.filter((e) => e.slug !== "cardinal-attack");
                    m.cardinalLive = null;
                }
                // channelers-stance.json: a vitality or void healing spell cast in the stance heals each target (rank) more.
                if (action.kind === "heal" && owner.effects.some((e) => e.slug === "channelers-stance") && /^(heal|harm)$/.test(action.slug ?? "")) {
                    for (const t of choice?.targets ?? []) if (t && !t.dead) heal(fight, owner, t, action.rank, "channelers-stance");
                }
                // liturgist.json, Dancing Invocation (9th): a Step also Sustains an apparition spell or vessel spell.
                if (cfg.dancing && action.kind === "step") {
                    const best = bestSustain(fight, owner, (e) => !!e.action.apparition);
                    if (best) {
                        sustainSpell(fight, owner, best.sustain, { again: best.again, feature: "dancing-invocation" });
                        fight.telemetry.add(owner.seat, "actionsSaved", 1, "dancing-invocation");
                    }
                }
            },
            // whispers-of-warning.json (reaction, once per 10 minutes): an attack that would hit, not critically, rolls again and the lower die stands.
            rollRolled: ({ fight, actor, rolled, kind, target, degreeAt, owner }) => {
                if (!has("whispers-of-warning") || kind !== "strike" || target !== owner || actor.side === owner.side) return;
                const m = stateOf(owner);
                if (m.whispered || owner.reactionUsed || degreeAt(rolled.die) !== SUCCESS) return;
                m.whispered = true;
                owner.reactionUsed = true;
                rolled.die = Math.min(rolled.die, fight.rng.die(20));
            },
            beforeDamage: ({ fight, actor, target, hit, byType, physical, owner }) => {
                const m = stateOf(owner);
                // channelers-stance.json: + the spell's rank to an apparition or vessel spell's energy damage.
                if (actor === owner && target.side !== owner.side && m.casting && owner.effects.some((e) => e.slug === "channelers-stance") && byType && [...byType.keys()].some((k) => ENERGY.has(k))) {
                    hit.amount += m.casting;
                }
                // blazing-spirit.json (reaction, once per 10 minutes): resistance of the level against a melee blow, and
                // (1/2/3)d6 fire with as much persistent fire to the attacker.
                if (has("blazing-spirit") && cfg.blazingLore && target === owner && actor && actor.side !== owner.side && physical && !m.blazing && !owner.reactionUsed && distance(owner, actor) <= 10) {
                    m.blazing = true;
                    owner.reactionUsed = true;
                    const prevented = Math.min(hit.amount, cfg.level);
                    hit.amount -= prevented;
                    fight.telemetry.add(owner.seat, "mitigated", prevented, "blazing-spirit");
                    const n = cfg.level >= 18 ? 3 : cfg.level >= 12 ? 2 : 1;
                    fight.pendingBlaze = { owner, actor, n };
                }
                // seer.json, Invocation of Protection (9th): spirit and void resistance of half the level.
                if (cfg.practice === "seer" && cfg.level >= 9 && target === owner && byType) {
                    const spirit = (byType.get("spirit") ?? 0) + (byType.get("void") ?? 0);
                    if (spirit > 0) {
                        const prevented = Math.min(hit.amount, spirit, Math.floor(cfg.level / 2));
                        hit.amount -= prevented;
                        fight.telemetry.add(owner.seat, "mitigated", prevented, "seer");
                    }
                }
            },
            damage: ({ fight, owner }) => {
                const b = fight.pendingBlaze;
                if (!b || b.owner !== owner) return;
                fight.pendingBlaze = null;
                if (!isUp(b.actor)) return;
                b.actor.persistent.push({ formula: String(b.n), type: "fire", source: owner.id, feature: "blazing-spirit" });
                dealDamage(fight, { actor: owner, target: b.actor, byType: new Map([["fire", rollFormula(`${b.n}d6`, fight.rng)]]), feature: "blazing-spirit" });
            },
            // cardinal-guardians.json: a creature that fails a save against an apparition spell, or is hit by its spell attack, is marked.
            save: ({ fight, actor, action, results, owner }) => {
                if (!has("cardinal-guardians") || actor !== owner || !action.apparition) return;
                const targets = stateOf(owner).targets ?? [];
                (results ?? []).forEach((r, i) => {
                    const t = targets[i];
                    if (r.degree > FAILURE || !t || !isUp(t)) return;
                    markFor(owner, t, action.app);
                });
            },
            strike: ({ actor, target, action, degree, owner }) => {
                if (!has("cardinal-guardians") || actor !== owner || !action.apparition || degree < SUCCESS || !target || !isUp(target)) return;
                markFor(owner, target, action.app);
            },
            // embodiment-of-battle.json: Reactive Strike while it is Sustained.
            sustainStarted: ({ actor, entry, owner }) => {
                if (actor === owner && entry.action.feature === "embodiment-of-battle" && !owner.spec.reactions.includes("reactive-strike")) owner.spec.reactions.push("reactive-strike");
            },
            sustainEnded: ({ actor, entry, owner }) => {
                if (actor === owner && entry.action.feature === "embodiment-of-battle") owner.spec.reactions = owner.spec.reactions.filter((r) => r !== "reactive-strike");
            },
            // spirits-sacrifice.json (free action, once a day): when it would die, an apparition disperses itself and it lives, at twice its level in Hit Points, Wounded 1.
            died: ({ fight, target, owner }) => {
                if (target !== owner || !has("spirits-sacrifice") || owner.dayUsed.get("spirits-sacrifice")) return;
                owner.dayUsed.set("spirits-sacrifice", 1);
                owner.dead = false;
                owner.conditions.delete("dying");
                owner.conditions.set("wounded", { slug: "wounded", value: 1, source: null, expiry: null });
                owner.hp = Math.min(owner.maxHp, 2 * cfg.level);
                removeCondition(owner, "unconscious");
                fight.telemetry.add(owner.seat, "deaths", -1);
                fight.telemetry.add(owner.seat, "revives", 1, "spirits-sacrifice");
            },
            // Between fights (a rest of ten minutes, Refocus included): the Custodian's Garden of Healing, cast for a minute as
            // its primary, heals the party (rank)d4 a round for ten rounds, and the Focus Point comes back with the Refocus; a
            // Gentle Breeze from a rank-2 slot heals ten Hit Points in the ten minutes.
            rest: ({ fight, party, owner }) => {
                if (owner.dead) return;
                if (cfg.garden && owner.focus >= 1) {
                    for (const a of party) if (a.hp < a.maxHp) heal(fight, owner, a, rollFormula(`${10 * cfg.cantripRank}d4`, fight.rng), "garden-of-healing");
                }
                if (cfg.breeze) {
                    const key = Object.keys(owner.slots).filter((k) => /^p([2-9])$/.test(k) && owner.slots[k] > 0).sort()[0];
                    if (key && party.some((a) => a.maxHp - a.hp >= 10)) {
                        owner.slots[key] -= 1;
                        const amount = 10 * (1 + Math.floor((Number(key.slice(1)) - 2) / 2));
                        for (const a of party) if (a.hp < a.maxHp) heal(fight, owner, a, amount, "gentle-breeze");
                    }
                }
            },
        },
    };
}

/** A creature one apparition's spell has marked (cardinal-guardians.json): until the end of the animist's next turn. */
function markFor(owner, target, app) {
    addEffect(target, { slug: "cardinal-mark", feature: "cardinal-guardians", app, modifiers: [], expiry: { of: owner.id, phase: "end", turns: 2 } }, owner.id);
}

/* ------------------------------------------------------------------------------------------------ */
/*  The build                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

const ARMOR = [
    { name: "explorer's clothing", category: "unarmored", item: 0, dexCap: 5 },
    { name: "studded leather armor", category: "light", item: 2, dexCap: 3 },
    { name: "hide armor", category: "medium", item: 3, dexCap: 2 },
    { name: "breastplate", category: "medium", item: 4, dexCap: 1 },
];

function lineFor(level, practice, picks) {
    const feats = new Set();
    const line = LINES[practice];
    const pick = (slot) => picks[slot] ?? line[slot];
    const pair = String(pick(1)).split("+").filter((a) => APPARITIONS[a]);
    const attuned = pair.length === 2 ? pair : line[1].split("+");
    if (level >= 7 && APPARITIONS[pick(7)] && !attuned.includes(pick(7))) attuned.push(pick(7));
    if (level >= 15 && APPARITIONS[pick(15)] && !attuned.includes(pick(15))) attuned.push(pick(15));
    for (const [slot, def] of Object.entries(line)) {
        const n = Number(slot);
        if (n === 1 || n === 7 || n === 15 || n > level) continue;
        const f = picks[slot] ?? def;
        if (f && f !== "none") feats.add(f);
    }
    if (practice === "liturgist") feats.add("circle-of-spirits");
    return { feats, attuned };
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "animist" } = {}) {
    const practice = LINES[subclass] ? subclass : meta.defaultSubclass;
    const { feats, attuned } = lineFor(level, practice, picks);
    // A martial animist (the Witness to Ancient Battles as its primary apparition) puts Strength beside Constitution and
    // fights in melee; the others cast from behind the line.
    const melee = attuned[0] === WITNESS;
    const attributes = melee ? { wis: "key", con: "mid", str: "mid", dex: "low", int: "low", cha: "dump" } : { wis: "key", con: "mid", dex: "mid", str: "low", int: "low", cha: "dump" };
    const probe = chassisFor(CLS, { level, key: "wis", attributes });
    const armor = bestArmor(ARMOR, probe.attr.dex);
    const c = chassisFor(CLS, { level, key: "wis", attributes, spellAttribute: "wis", armor: { category: armor.category, item: armor.item, dexCap: armor.dexCap }, weapon: { category: "simple" } });
    const cr = cantripRank(level);
    const top = Math.min(9, highestRank(level));

    // The primary apparition: the first attuned; a medium has two from 9th (Dual Invocation).
    const primaries = practice === "medium" && level >= 9 ? attuned.slice(0, 2) : attuned.slice(0, 1);
    const custodian = attuned.includes("custodian-of-groves-and-gardens");
    const cfg = {
        level, practice, feats, cantripRank: cr, primaries, melee,
        blazingLore: attuned.some((a) => a === "steward-of-stone-and-fire" || a === WITNESS),
        dancing: practice === "liturgist" && level >= 9,
        garden: custodian && (primaries.includes("custodian-of-groves-and-gardens") || practice === "liturgist"),
        breeze: custodian, attuned, top, slots: apparitionSlots(level),
    };

    // The animist's own prepared divine slots.
    const own = animistSlots(level, feats);
    const plan = [];
    for (let r = 1; r <= top; r++) plan.push({ rank: r, spells: fill(DIVINE[r], own[r]) });
    if (own[10]) plan.push({ rank: 10, spells: ["revival"] });
    let prepared = preparedSlots(c, plan);
    // echoing-channel.json (18th): a 2-action heal also heals a second ally with a 1-action heal of the same rank.
    if (feats.has("echoing-channel") && level >= 18) prepared = prepared.map((a) => (a.slug === "heal" ? { ...a, formula: `${a.formula}+${a.rank}d8`, cost: 3, name: "Heal [Echoing Channel]" } : a));

    // The weapon a martial animist swings: a simple two-handed club, its proficiency a simple weapon's (Embodiment of Battle
    // lets it use martial ones as simple; none is better here).
    const club = melee ? weaponStrike(c, { id: "greatclub", name: "Greatclub", die: "d10", type: "bludgeoning", traits: ["backswing", "shove"] }) : null;
    const apparitions = apparitionSpells(c, level, attuned, feats, { die: melee ? "d10" : "d8", type: "bludgeoning" });
    const cantrips = [
        trySpell("divine-lance", c, { rank: cr }), trySpell("void-warp", c, { rank: cr }),
        ...attuned.map((a) => trySpell(APPARITIONS[a].cantrip, c, { rank: cr })).filter(Boolean).map((a, i) => ({ ...a, apparition: true, app: attuned[i] })),
    ].filter(Boolean);

    // Vessel spells: a primary's cast as it is; a liturgist's Circle of Spirits reaches every other attuned apparition's.
    const vessels = [];
    for (const app of attuned) {
        const make = VESSELS[APPARITIONS[app].vessel];
        if (make) vessels.push(...make(cr, app, practice === "liturgist"));
    }
    const focus = Math.min(3, practice === "liturgist" ? attuned.length : 1 + (level >= 7 ? 1 : 0) + (level >= 15 ? 1 : 0));

    const spells = [...cantrips, ...prepared, ...apparitions];
    const shaped = withShapes(spells, feats, { top });
    if (feats.has("spiritual-expansion-spell")) for (const a of spells) { const e = expanded(a); if (e) shaped.push(e); }
    const forms = battleForms(cfg, c, practice === "liturgist");
    const actions = [...shaped, ...vessels, ...variants(cfg, spells, apparitions), ...extraActions(K, cfg, c), ...forms.flatMap((f) => f.actions)];
    if (club) {
        actions.push(club);
        // grudge-strike.json (6th, 2 actions): a Strike at +2 that deals 2d6 void more (vitality to the undead).
        if (feats.has("grudge-strike")) {
            actions.push({ ...club, id: "grudge-strike", name: "Grudge Strike", feature: "grudge-strike", cost: 2, attack: club.attack + 2, extra: [...(club.extra ?? []), { formula: "2d6", type: "void" }] });
        }
    }
    // channelers-stance.json: a stance (one action) for the encounter.
    if (feats.has("channelers-stance")) {
        actions.push({
            id: "channelers-stance", name: "Channeler's Stance", kind: "custom", cost: 1, traits: ["animist", "stance"],
            candidates: (fight, actor) => (actor.effects.some((e) => e.slug === "channelers-stance") ? [] : [{ targets: [actor] }]),
            // Worth the rank on every creature an apparition or vessel spell reaches for the rest of the fight (two pulses a round, about three rounds).
            score: (fight, actor) => cr * Math.min(3, foesOf(fight, actor).length) * 4 * (fight.round <= 2 ? 1 : 0.5),
            run: (fight, actor) => addEffect(actor, { slug: "channelers-stance", feature: "channelers-stance", modifiers: [] }, actor.id),
        });
    }
    // channeled-protection.json: in the stance, after a spell from a slot, +1 status AC and Reflex (+2 from a 7th-rank
    // spell) to the animist and adjacent allies until its next turn.
    if (feats.has("channeled-protection")) {
        actions.push({
            id: "channeled-protection", name: "Channeled Protection", kind: "custom", cost: 1, traits: ["animist"],
            candidates: (fight, actor) => (actor.effects.some((e) => e.slug === "channelers-stance") && stateOf(actor).lastFromSlot ? [{ targets: alliesOf(fight, actor).filter((a) => isUp(a) && distance(actor, a) <= 5) }] : []),
            score: (fight, actor, cand) => cand.targets.reduce((s, t) => s + 0.05 * pressureOn(fight, t), 0),
            run: (fight, actor, choice) => {
                const v = top >= 7 ? 2 : 1;
                for (const t of choice.targets) addEffect(t, { slug: "channeled-protection", feature: "channeled-protection", modifiers: [{ domains: ["ac", "reflex"], value: v, type: "status" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
            },
        });
    }

    const more = extraGate(K, cfg, forms);
    const STANDS = ["crown-of-prophets", "store-time", "discomfiting-whispers", "gift-of-the-anemos", "nymphs-grace", "river-carving-mountains", "tricksters-mirrors"];
    const stands = attuned.some((a) => STANDS.includes(APPARITIONS[a].vessel) || a === "impostor-in-hidden-places" || a === "monarch-of-the-fey-courts");
    const watches = ["relinquish-control", "spirit-walk", "apparitions-quickening", "apparitions-reflection"].some((f) => feats.has(f)) || forms.length > 0;
    const slots = { ...own, ...apparitionSlots(level) };
    const casterFeats = new Set(feats);
    if (feats.has("apparition-stabilization")) casterFeats.add("steady-spellcasting");     // its flat check, DC 15 (13 / 10 later)
    const practiceFeature = PRACTICE_FEATURE[practice];
    const coverage = coverageOf(meta, [...classFeatureSlugs(CLS, level), practiceFeature, ...attuned, ...feats]);
    // mediums-awareness.json: +2 status to Perception for Seek and initiative (+3 at 12th, +4 at 20th).
    const awareness = feats.has("mediums-awareness") ? (level >= 20 ? 4 : level >= 12 ? 3 : 2) : 0;
    return {
        id: seat, name: `Animist (${practice})`, side: "party", level, formation: melee ? "front" : "back", backDistance: 10,
        hp: c.hp, ac: c.ac, speed: c.attr.str >= 2 || armor.category !== "medium" ? 25 : 20, perception: c.perception + awareness, saves: c.saves,
        tradition: "divine", spellDC: c.spellDC, classDC: c.classDC,
        skills: { religion: skillModifier(c.attr.wis, primarySkill(level), level), medicine: skillModifier(c.attr.wis, 1, level),
            athletics: skillModifier(c.attr.str, feats.has("roaring-heart") || feats.has("instinctive-maneuvers") ? secondarySkill(level) : 1, level), anemos: c.spellAttack },
        saveAdjustments: saveAdjustmentsAt(CLS, level),
        resources: { slots, focus },
        reactions: [],
        actions,
        policy: casterPolicy((cand, ctx) => more(cand, ctx)),
        plugins: [animistPlugin(cfg), casterPlugin({ feats: casterFeats, label: "animist" }), ...(stands ? [vesselPlugin(K, cfg)] : []), ...(watches ? [extraPlugin(K, cfg)] : []), ...forms.flatMap((f) => f.plugins), ...(attuned.includes(WITNESS) && level >= 17 ? [judgmentPlugin()] : [])],
        ...(feats.has("cycle-of-souls") && practice === "liturgist" ? { freeSustain: { feature: "cycle-of-souls", spellsOnly: false } } : {}),
        coverage,
        notes: { practice, attuned, primaries, armor: armor.name, feats: [...feats] },
    };
}
