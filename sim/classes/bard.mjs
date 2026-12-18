/**
 * Bard (Player Core): an occult spontaneous caster whose turn starts with a composition. Cha key, light armour, at
 * the back. Every remaster muse is a Subclass: enigma, maestro (the Default), polymath, warrior, zoophonia.
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`):
 *   - class-features/occult-spellcasting.json, spell-repertoire-bard.json — the full-caster table, a repertoire the size
 *     of the slots; signature-spells.json (3rd) lets one spell per rank be heightened freely, read as the repertoire
 *     table below heightening its combat spells; magnum-opus.json (19th) — one 10th-rank slot for two 10th-rank occult
 *     spells (dragon turret and shadow army, read as one save each as cast);
 *   - class-features/composition-spells.json — Counter Performance (not modelled: it answers auditory and visual
 *     effects, which the benchmark's enemies do not tag) and Courageous Anthem;
 *   - class-features/muses.json, enigma/maestro/polymath/warrior/zoophonia.json — each muse's feat and spell;
 *   - spells/focus/*.json — every composition below; feats/class/bard/** — every feat played below;
 *   - proficiencies (spellcasting expert 7 / master 15 / legendary 19, Performer's Heart 9 and 17) from
 *     sim/data/paizo-classes.json.
 *
 * Muses, as modelled: maestro casts Courageous Anthem through Lingering Composition; warrior carries a shortbow at the
 * back and Martial Performance stretches an anthem when its Strike hits; enigma, polymath and zoophonia take nothing
 * from their muse a fight here reads (Bardic Lore is Recall Knowledge, Versatile Performance skills, their muse
 * spells are summons and Sure Strike), so their Default lines take Multifarious Muse (maestro) at 2nd for Lingering
 * Composition — except zoophonia, whose guides take Bestial Snarling and Songbird's Call.
 *
 * Compositions last a round and are not Sustained (spells/focus/*.json: courageous and rallying anthem, dirge of doom);
 * hymn of healing (4 rounds) and songbird's call (a minute) are, and are Sustained for real (engine/sustain.mjs), as is
 * any sustained spell in the repertoire; Effortless Concentration Sustains the best of them free as each turn begins.
 *
 * Approximations: Call and Response's ally spends its third action (its worst)
 * each round to keep the anthem up; haste's and allegro's extra action may be spent on anything; Ode to Ouroboros,
 * Triple Time and House of Imaginary Walls have no seat in the engine (see the Catalogue's marks).
 *
 * Default lines come from the guides, majority pick; the dissent is noted beside each Slot below.
 *   Tarondor's Remastered Bard guide (Sep 2025): https://docs.google.com/document/d/143wcyCndFig-qSVBu5cIPH7VI0qU_G0hn88SjQ7bt5o/
 *     and its Paizo thread https://paizo.com/threads/rzs6xdwz
 *   RPGBOT bard handbook (pre-remaster names, Dec 2024) https://rpgbot.net/p2/characters/classes/bard/ and remastered
 *     occult spell list (Oct 2026) https://rpgbot.net/p2/characters/remastered-occult-spell-list/
 *   r/Pathfinder2e: warrior bard (Mar 2026) https://www.reddit.com/r/Pathfinder2e/comments/1rrz82g/, maestro
 *     (Jun 2025) https://www.reddit.com/r/Pathfinder2e/comments/1lekvbv/, occult picks (Aug 2025)
 *     https://www.reddit.com/r/Pathfinder2e/comments/1mv5lis/, Tarondor's thread https://www.reddit.com/r/Pathfinder2e/comments/1n6bx5k/
 *   Paizo forums, Rallying Anthem vs Dirge of Doom (Mar 2025): https://paizo.com/threads/rzs62ev7
 *   Gortle's bard guide could not be found (the linked document is deleted); his forum comments only.
 */
import { at, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect } from "../rules/conditions.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS, judge } from "../rules/degree.mjs";
import { dealDamage, heal, saveAction, strike } from "../engine/actions.mjs";
import { strikeEV } from "../engine/ev.mjs";
import { moveToward, pushAway } from "../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, saveOf } from "../engine/state.mjs";
import { effectValue, threatPerAction, pressureOn, scoreOf } from "../policy/greedy.mjs";
import { cantripRank, chassisFor, fullCasterSlots, highestRank, primarySkill, saveAdjustmentsAt, skillModifier } from "./paizo.mjs";
import { skillItem } from "../gear.mjs";
import { EFFORTLESS, ONE_MINUTE, castSpell, forceBarrage, casterPlugin, casterPolicy, coverageOf, lineFor, markAll, quickenAllies, rounds, withShapes } from "./wizard.mjs";
import { paizoItem } from "../catalogue.mjs";
import { extraActions, extraCompositions, extraPlugin } from "./bard/extras.mjs";

/** GM Core's DCs by level (Table 10–5), for Lingering Composition's "standard-difficulty DC of a level". */
const LEVEL_DC = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40];

/**
 * The occult repertoire by slot rank and role — what the guides agree on (Tarondor's must-haves: slow, synesthesia,
 * slow at 6th; soothe the signature heal at every rank; then fear, heroism, haste, vision of death, spirit blast).
 * Spells learned at a rank and signature spells heightened into it (phantasmal calamity, the area blast, from 6th):
 * the first five of each rank are castable there (six with Deep Lore). One table for every muse; a muse's own spell
 * is added to its 1st rank where it reaches a fight.
 */
const OCCULT = {
    1: { control: ["fear", "befuddle"], heal: ["soothe"], blast: ["force-barrage"] },
    2: { blast: ["noise-blast"], heal: ["soothe"], control: ["fear", "befuddle"] },
    3: { control: ["slow", "fear"], buff: ["haste", "heroism"], heal: ["soothe"], blast: ["noise-blast"] },
    4: { control: ["slow", "fear"], blast: ["vision-of-death"], buff: ["haste"], heal: ["soothe"] },
    5: { control: ["synesthesia", "synaptic-pulse", "slow"], heal: ["soothe"], blast: ["vision-of-death"], buff: ["haste"] },
    6: { control: ["slow", "synesthesia"], blast: ["phantasmal-calamity", "spirit-blast"], heal: ["soothe"], buff: ["heroism"] },
    7: { control: ["slow", "synesthesia"], blast: ["visions-of-danger", "phantasmal-calamity"], buff: ["haste"], heal: ["soothe"] },
    8: { control: ["slow", "synesthesia"], blast: ["phantasmal-calamity", "canticle-of-everlasting-grief", "spirit-song"], heal: ["soothe"], buff: ["haste"] },
    9: { control: ["synesthesia", "slow"], blast: ["phantasmal-calamity", "phantasmagoria", "wails-of-the-damned"], heal: ["soothe"], buff: ["heroism"] },
    10: { blast: ["shadow-army", "dragon-turret"] },
};
const PREFER = ["control", "blast"];

/** Cantrips: needle darts and telekinetic projectile (both guides' top damage cantrips), and daze. */
const CANTRIPS = ["needle-darts", "telekinetic-projectile", "daze"];

/** Each muse's class feature, its 1st-level feat (granted) and its spell. */
const MUSES = {
    enigma: { feature: "enigma", feat: "bardic-lore", spell: null },          // Sure Strike: a fortune on the bard's own attack
    maestro: { feature: "maestro", feat: "lingering-composition", spell: "soothe" },
    polymath: { feature: "polymath", feat: "versatile-performance", spell: null }, // phantasmal minion: a summon
    warrior: { feature: "warrior", feat: "martial-performance", spell: "fear" },
    zoophonia: { feature: "zoophonia", feat: "zoophonic-communication", spell: null }, // summon animal: a summon
};

/**
 * The Default line per muse. Majority pick (Tarondor's stars, RPGBOT, Reddit); dissent:
 *   1  hymn of healing — reach spell (both 2★); the muse feat comes free.
 *   2  maestro: uplifting overture (4★, a skill tool); others: multifarious muse (maestro) for Lingering Composition;
 *      zoophonia: bestial snarling. Song of strength and cantrip expansion 2★.
 *   4  rallying anthem — warrior: courageous advance; in tune, triple time 2★.
 *   6  dirge of doom (all but unanimous) — harmonize 3★.
 *   8  fortissimo composition — warrior: reflexive courage (melee); zoophonia: songbird's call; call and response 1★.
 *  10  quickened casting — warrior: courageous assault; Tarondor's maestro takes Ode to Ouroboros.
 *  12  inspirational focus — warrior: shared assault; Tarondor's maestro takes Harmonize here.
 *  14  allegro — soothing ballad, earworm (a Slot option, played); vigorous anthem 2★. Reviewed against RPGBOT (#164): every blue and green option is played or marked; Earworm joins the line, and the zoophonia line drops Eternal Composition (it needs the maestro muse).
 *  16  effortless concentration — courageous onslaught (warrior); enigma: studious capacity.
 *  18  eternal composition (4★, all builds) — discordant voice.
 *  20  perfect encore — symphony of the muse (Tarondor's maestro), fatal aria.
 */
// Re-picked from the Swaps for Band v4 (#207): 6 Harmonize and 20 Symphony of the Muse, over Dirge of Doom and Perfect Encore.
const COMMON = { 1: "hymn-of-healing", 2: "multifarious-muse", 4: "rallying-anthem", 6: "harmonize", 8: "fortissimo-composition", 10: "quickened-casting", 12: "inspirational-focus", 14: "allegro", 16: "effortless-concentration", 18: "eternal-composition", 20: "symphony-of-the-muse" };
const LINES = {
    maestro: { ...COMMON, 2: "uplifting-overture" },
    warrior: { ...COMMON, 4: "courageous-advance", 8: "reflexive-courage", 10: "courageous-assault", 12: "shared-assault", 16: "courageous-onslaught" },
    enigma: { ...COMMON, 16: "studious-capacity" },
    polymath: { ...COMMON },
    // Harmonize (and so Symphony of the Muse) and Eternal Composition need the maestro muse, which a zoophonia bard has not taken (no Multifarious Muse).
    zoophonia: { ...COMMON, 2: "bestial-snarling", 6: "dirge-of-doom", 8: "songbirds-call", 18: "discordant-voice", 20: "fatal-aria" },
};

/** Everything this spec's code plays. */
const PLAYED = [
    "composition-spells", "muses", "occult-spellcasting", "spell-repertoire-bard", "spell-repertoire", "signature-spells",
    "expert-spellcaster", "master-spellcaster", "legendary-spellcaster", "reflex-expertise", "fortitude-expertise",
    "perception-mastery", "light-armor-expertise", "magnum-opus", "weapon-specialization",
    "enigma", "maestro", "polymath", "warrior", "zoophonia",
    "lingering-composition", "hymn-of-healing", "martial-performance", "reach-spell", "multifarious-muse", "bestial-snarling",
    "rallying-anthem", "courageous-advance", "defensive-coordination", "dirge-of-doom", "harmonize", "steady-spellcasting",
    "fortissimo-composition", "call-and-response", "songbirds-call", "courageous-assault", "quickened-casting",
    "inspirational-focus", "shared-assault", "allegro", "soothing-ballad", "vigorous-anthem", "courageous-onslaught",
    "studious-capacity", "earworm", "deep-lore", "discordant-voice", "eternal-composition", "fatal-aria", "perfect-encore",
    "symphony-of-the-muse", "effortless-concentration", "well-versed",
    "song-of-strength", "emotional-push", "triple-time", "educate-allies", "accompany", "reflexive-courage", "house-of-imaginary-walls", "ode-to-ouroboros", "symphony-of-the-unfettered-heart",
    "reverberate", "musical-summons", "triumphant-inspiration", "resounding-finale", "all-in-my-head", "pied-piping", "zoophonic-composition",
];
/** The feats a feat is built on (a muse's, by the muse): without it, it does nothing. */
const AFTER = { "educate-allies": "well-versed" };
const MUSE_ONLY = { "song-of-strength": "warrior", "reflexive-courage": "warrior", "triumphant-inspiration": "warrior", "musical-summons": "zoophonia", "zoophonic-composition": "zoophonia", "resounding-finale": "maestro" };

const INERT = (reason, slugs) => markAll("inert", reason, slugs);

export const meta = {
    id: "bard",
    catalogue: { class: "bard" }, name: "Bard",
    subclasses: Object.keys(MUSES), defaultSubclass: "enigma",
    slots: {
        1: ["hymn-of-healing", "reach-spell", "well-versed"],
        2: ["uplifting-overture", "multifarious-muse", "bestial-snarling", "cantrip-expansion", "song-of-strength", "emotional-push"],
        4: ["rallying-anthem", "courageous-advance", "triple-time", "zoophonic-composition"],
        6: ["dirge-of-doom", "harmonize", "defensive-coordination", "steady-spellcasting", "educate-allies"],
        8: ["fortissimo-composition", "reflexive-courage", "songbirds-call", "call-and-response", "accompany"],
        10: ["quickened-casting", "courageous-assault", "house-of-imaginary-walls", "ode-to-ouroboros", "symphony-of-the-unfettered-heart"],
        12: ["inspirational-focus", "shared-assault", "reverberate"],
        14: ["earworm", "allegro", "soothing-ballad", "vigorous-anthem", "musical-summons", "triumphant-inspiration"],
        16: ["effortless-concentration", "courageous-onslaught", "studious-capacity", "resounding-finale"],
        18: ["eternal-composition", "discordant-voice", "deep-lore", "all-in-my-head"],
        20: ["perfect-encore", "symphony-of-the-muse", "fatal-aria", "pied-piping"],
    },
    handles: PLAYED,
    partial: {
        "song-of-strength": "the bonus to Athletics checks, not to the DCs against them",
        "reflexive-courage": "a Strike with a rapier; a critical hit does not disrupt the action",
        "triumphant-inspiration": "the warrior then fights in front, with a rapier",
        "house-of-imaginary-walls": "believed for its round, and priced for the foes that would not",
        "symphony-of-the-unfettered-heart": "one ally",
        "musical-summons": "Summon Animal a rank under the highest, with Courageous Anthem",
        "zoophonic-composition": "with the animal Musical Summons calls; no other is ever there",
        "pied-piping": "30 feet; who fails loses a turn, or less if the party strikes it; nobody is turned into a minion",
        "all-in-my-head": "a blow that would fell the bard leaves it out cold and not dying",
        accompany: "with a Focus Point to spare, or a slot a rank above the ally's",
    },
    marks: {
        ...INERT("a skill or exploration benefit: nothing in a fight", ["versatile-performance", "zoophonic-communication", "uplifting-overture", "song-of-marching", "ritual-researcher", "ears-of-the-forest", "eclectic-skill", "annotate-composition", "earworm", "esoteric-polymath", "eclectic-polymath", "impossible-polymath", "versatile-signature"]),
        ...INERT("its effect hides or reshapes a performance; a 60-ft emanation already reaches the whole party on the grid", ["melodious-spell", "directed-audience", "in-tune", "unusual-composition"]),
        ...INERT("needs an animal companion, or a foe that counteracts or disrupts the bard's spells (#299)", ["chorus-companion", "pack-performance"]),
        ...INERT("the repertoire table already heightens every combat spell it knows", ["ultimate-polymath"]),
        ...INERT("more cantrips known change no fight: three combat cantrips are already known", ["cantrip-expansion"]),
        ...INERT("a critical specialization for a bard who never Strikes in melee", ["bard-weapon-expertise"]),
        ...INERT("information only: a Recall Knowledge tells the party what the policy already reads straight from the creature, and no Build here is gated on a weakness it would reveal", ["bardic-lore", "loremasters-etude", "combat-reading", "assured-knowledge", "know-it-all", "enigmas-knowledge", "true-hypercognition"]),
        ...INERT("a sense for spirits and the unseen: the engine has no hidden or undetected creature for it to find", ["soulsight-bard"]),
    },
};

/** The feats a Build holds at `level`: its muse's feat, the Default line with any picks at their Slots. */
function featsFor(level, muse, picks) {
    const feats = new Set([MUSES[muse].feat]);
    for (const [slot, def] of Object.entries(LINES[muse])) {
        if (Number(slot) > level) continue;
        const pick = picks[slot] ?? def;
        if (pick && pick !== "none") feats.add(pick);
    }
    // Multifarious Muse (maestro): a 1st-level maestro feat (Lingering Composition) and the maestro's feats open.
    if (feats.has("multifarious-muse")) feats.add("lingering-composition");
    for (const [f, needs] of Object.entries(AFTER)) if (feats.has(f) && !feats.has(needs)) feats.delete(f);
    for (const [f, its] of Object.entries(MUSE_ONLY)) if (feats.has(f) && muse !== its && !(its === "maestro" && feats.has("multifarious-muse"))) feats.delete(f);
    // Fortissimo Composition needs the maestro muse; without it the Slot is empty.
    if (feats.has("fortissimo-composition") && muse !== "maestro" && !feats.has("multifarious-muse")) feats.delete("fortissimo-composition");
    return feats;
}

/** The feats of bard/extras.mjs that answer something, or must be taken down. */
const WATCHES = ["emotional-push", "educate-allies", "accompany", "reflexive-courage", "house-of-imaginary-walls", "ode-to-ouroboros", "reverberate", "triumphant-inspiration", "resounding-finale", "all-in-my-head", "pied-piping"];

/** Composition effects a bard leaves on allies; casting a composition ends the others (Composition Spells). */
const COMPOSITION_EFFECTS = new Set(["courageous-anthem", "rallying-anthem", "song-of-strength", "triple-time"]);

const COURAGEOUS = (value, turns) => ({
    slug: "courageous-anthem",
    modifiers: [
        { domains: ["attack"], value, type: "status" },
        { domains: ["damage"], value, type: "status" },
    ],
    duration: rounds(turns),
});

const RALLYING = (turns) => ({
    slug: "rallying-anthem", modifiers: [{ domains: ["ac"], value: 1, type: "status" }, { domains: ["saving-throw"], value: 1, type: "status" }], duration: rounds(turns),
});

const COMPOSITION_TRAITS = ["bard", "cantrip", "composition", "concentrate", "emotion", "mental"];

/** Mine, on any combatant: the composition effects still running (harmonized ones apart when `harmonized` is false). */
function runningCompositions(fight, actor, { harmonized = null } = {}) {
    return fight.combatants.some((c) => c.effects.some((e) => e.source === actor.id && COMPOSITION_EFFECTS.has(e.slug) && (harmonized === null || !!e.harmonized === harmonized)));
}

/** Of `allies`, the one with the best melee Strike it could make now as a reaction (after a Stride of `stride` ft). */
function bestReactionStrike(fight, actor, allies, stride = 0) {
    let best = null;
    for (const ally of allies) {
        if (ally.side !== actor.side || ally === actor || !isUp(ally) || ally.reactionUsed) continue;
        for (const a of ally.spec.actions) {
            if (a.kind !== "strike" || isRanged(a)) continue;
            for (const f of foesOf(fight, ally)) {
                if (distance(ally, f) > (a.reach ?? 5) + stride) continue;
                const ev = strikeEV(fight, ally, a, f, { attacksMade: 0 });
                if (!best || ev > best.ev) best = { ally, action: a, target: f, ev };
            }
        }
    }
    return best;
}

/** Stride `ally` toward `target` until in reach. */
function strideTo(ally, target, reach) {
    moveToward(null, ally, target, ally.spec.speed ?? 25, reach);
}

/**
 * The bard's compositions as a plugin: Lingering's and Fortissimo's Performance checks, the Courageous spellshapes'
 * reactions, Dirge of Doom's hold on fear, Rallying Anthem's resistance, Martial Performance, Hymn of Healing's fast
 * healing, Call and Response, Songbird's Call, Discordant Voice, Eternal Composition.
 */
function compositions({ level, performance, feats, cha }) {
    const rallyResist = Math.floor(cantripRank(level) / 2);
    const symphony = feats.has("symphony-of-the-muse");
    return {
        id: "bard-compositions",
        on: {
            encounterStart: ({ fight, owner }) => {
                Object.assign(owner.memory, { dirge: false, compositions: 0, harmonized: false, call: null, extended: false, castRound: 0 });
                // feats/class/bard/level-18/eternal-composition.json: the anthem is up before the bard's first turn.
                // feats/class/bard/level-14/earworm.json: a composition cantrip made ready between fights and activated free (Performance against the highest Will DC): the anthem is up for the first round.
                const earworm = feats.has("earworm") && !feats.has("eternal-composition") && fight.rng.die(20) + performance >= 10 + Math.max(...alliesOf(fight, owner).map((a) => a.spec.saves?.will ?? 0));
                if (earworm) {
                    for (const a of alliesOf(fight, owner)) addEffect(a, { feature: "earworm", ...COURAGEOUS(1, 1), expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                }
                if (feats.has("eternal-composition")) {
                    for (const a of alliesOf(fight, owner)) addEffect(a, { feature: "eternal-composition", ...COURAGEOUS(1, 1), expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                }
            },
            turnStart: ({ fight, actor, owner }) => {
                if (actor === owner) Object.assign(owner.memory, { dirge: false, compositions: 0, harmonized: false, free: feats.has("eternal-composition") });
                // spells/focus/hymn-of-healing.json: fast healing at the start of the target's turn.
                for (const e of actor.effects) if (e.fastHealing && e.source === owner.id && isUp(actor)) heal(fight, owner, actor, e.fastHealing, "hymn-of-healing");
                // Call and Response: the responder spends an action to keep the anthem going one more round.
                const call = owner.memory.call;
                if (call && actor.id === call && actor !== owner && isUp(actor) && actor.effects.some((e) => e.slug === "courageous-anthem" && e.source === owner.id)) {
                    actor.actionsLeft -= 1;
                    for (const c of fight.combatants) for (const e of c.effects) if (e.slug === "courageous-anthem" && e.source === owner.id && e.expiry) e.expiry.turns += 1;
                }
            },
            actionStart: ({ fight, actor, action, owner }) => {
                if (actor !== owner || !action.composition) return;
                owner.memory.compositions += 1;
                if (action.eternal) owner.memory.free = false;
                if (action.harmonized) owner.memory.harmonized = true;
                owner.memory.castRound = fight.round;
                owner.memory.extended = false;
                if (symphony) return;
                // A new composition ends the others (a harmonized one ends only the harmonized; a plain one leaves them).
                if (!action.harmonized) owner.memory.dirge = false;
                const keep = action.effect?.slug;
                for (const c of fight.combatants) {
                    c.effects = c.effects.filter((e) => !(e.source === owner.id && COMPOSITION_EFFECTS.has(e.slug) && e.slug !== keep && !!e.harmonized === !!action.harmonized));
                }
                if (!action.call) owner.memory.call = null;
            },
            actionEnd: ({ fight, actor, action, choice, owner }) => {
                if (actor !== owner) return;
                const mine = (t, slug = "courageous-anthem") => t.effects.find((e) => e.slug === slug && e.source === owner.id);
                const slug = action.effect?.slug;
                if (action.harmonized) for (const t of choice.targets ?? []) if (mine(t, slug)) mine(t, slug).harmonized = true;
                if (action.lingering) {
                    // spells/focus/lingering-composition.json: Performance vs the standard DC of the targets' level;
                    // 4 rounds / 3 rounds / 1 round and the Focus Point back.
                    const degree = judge(fight.rng.die(20), performance, LEVEL_DC[Math.min(20, level)]);
                    const turns = degree === CRITICAL_SUCCESS ? 4 : degree === SUCCESS ? 3 : 1;
                    for (const t of choice.targets) if (mine(t, slug)?.expiry) mine(t, slug).expiry.turns = turns;
                    if (degree <= FAILURE) owner.focus += 1;
                }
                if (action.fortissimo) {
                    // spells/focus/fortissimo-composition.json: Performance vs the highest Will DC among the targets;
                    // +3 / +2 / +1 and the Focus Point back.
                    const dc = Math.max(...foesOf(fight, owner).map((t) => 10 + saveOf(t, "will")), 10);
                    const degree = judge(fight.rng.die(20), performance, dc);
                    const value = degree === CRITICAL_SUCCESS ? 3 : degree === SUCCESS ? 2 : 1;
                    for (const t of choice.targets) {
                        const e = mine(t, slug);
                        if (e) e.modifiers = e.modifiers.map((m) => ({ ...m, value: m.value > 0 ? value : m.value }));
                    }
                    if (degree <= FAILURE) owner.focus += 1;
                }
                if (action.advance) {
                    // courageous-advance.json: one ally Strides as a reaction, toward the nearest foe it cannot reach.
                    const ally = choice.targets.filter((a) => a !== owner && isUp(a) && !a.reactionUsed && a.spec.actions.some((x) => x.kind === "strike" && !isRanged(x)))
                        .find((a) => foesOf(fight, a).every((f) => distance(a, f) > 5));
                    const f = ally && foesOf(fight, ally).reduce((x, y) => (distance(ally, x) <= distance(ally, y) ? x : y));
                    if (ally && f) {
                        ally.reactionUsed = true;
                        strideTo(ally, f, 5);
                    }
                }
                if (action.assault || action.onslaught) {
                    // courageous-assault.json / courageous-onslaught.json: one ally Strikes in melee with its reaction
                    // (Onslaught: Strides first). Shared Assault: its critical hit lets a second ally Strike.
                    const best = bestReactionStrike(fight, owner, choice.targets, action.onslaught ? 25 : 0);
                    if (best) {
                        best.ally.reactionUsed = true;
                        if (action.onslaught) strideTo(best.ally, best.target, best.action.reach ?? 5);
                        const r = strike(fight, best.ally, { action: best.action, targets: [best.target] }, { attacksMade: 0, reaction: true });
                        if (r?.degree === CRITICAL_SUCCESS && feats.has("shared-assault")) {
                            const next = bestReactionStrike(fight, owner, choice.targets.filter((a) => a !== best.ally));
                            if (next) {
                                next.ally.reactionUsed = true;
                                strike(fight, next.ally, { action: next.action, targets: [next.target] }, { attacksMade: 0, reaction: true });
                            }
                        }
                    }
                }
                if (action.vigorous) {
                    // vigorous-anthem.json: the bard and every affected ally gain 3 + Cha temporary Hit Points for a minute.
                    for (const t of choice.targets) t.temp = Math.max(t.temp, 3 + cha);
                }
                if (action.coordination) {
                    // defensive-coordination.json: one ally with a shield Raises it as a reaction.
                    const ally = choice.targets.find((a) => a !== owner && a.spec.shield && !a.reactionUsed && !a.effects.some((e) => e.shieldRaised));
                    if (ally) {
                        ally.reactionUsed = true;
                        addEffect(ally, { slug: "raise-shield", shieldRaised: true, feature: "defensive-coordination", modifiers: [{ domains: ["ac"], value: ally.spec.shield.ac ?? 2, type: "circumstance" }], expiry: { of: ally.id, phase: "start", turns: 1 } }, ally.id);
                    }
                }
                if (action.call) {
                    // call-and-response.json: the ally best placed to answer keeps the anthem up.
                    const responder = choice.targets.filter((a) => a !== owner && isUp(a)).sort((a, b) => threatPerAction(fight, a) - threatPerAction(fight, b))[0];
                    owner.memory.call = responder?.id ?? null;
                }
            },
            strike: ({ fight, actor, target, action, degree, owner }) => {
                if (degree < SUCCESS) return;
                // feats/class/bard/level-1/martial-performance.json: the bard's damaging Strike stretches its running
                // anthem by a round, once per casting.
                if (actor === owner && feats.has("martial-performance") && !owner.memory.extended) {
                    let any = false;
                    for (const c of fight.combatants) for (const e of c.effects) if (e.source === owner.id && COMPOSITION_EFFECTS.has(e.slug) && e.expiry) { e.expiry.turns += 1; any = true; }
                    if (any) owner.memory.extended = true;
                }
                // feats/class/bard/level-18/discordant-voice.json: an ally under the anthem deals 1d6 sonic more with a Strike.
                if (feats.has("discordant-voice") && actor.side === owner.side && !action.spell && actor.effects.some((e) => e.slug === "courageous-anthem" && e.source === owner.id) && isUp(target)) {
                    const n = degree === CRITICAL_SUCCESS ? "2d6" : "1d6";
                    dealDamage(fight, { actor: owner, target, byType: new Map([["sonic", rollFormula(n, fight.rng)]]), feature: "discordant-voice" });
                }
            },
            // Dirge of Doom: an enemy in the area cannot reduce its frightened value below 1 while the dirge lasts.
            // Songbird's Call: a foe ending its turn within 15 ft of the bard is pecked, basic Reflex.
            turnEnd: ({ fight, actor, owner }) => {
                if (actor.side === owner.side || !isUp(actor)) return;
                if (owner.memory.dirge && distance(owner, actor) <= 30) addCondition(actor, { slug: "frightened", value: 1, source: owner.id, feature: "dirge-of-doom" });
                if (owner.sustaining?.some((e) => e.id === "songbirds-call") && distance(owner, actor) <= 15) {
                    const rank = cantripRank(level);
                    saveAction(fight, owner, { action: { id: "songbirds-call", kind: "save", dc: "spell", save: "reflex", basic: true, damage: [{ formula: `${1 + Math.floor((rank - 4) / 2)}d6`, type: "piercing" }], area: { type: "single" } }, targets: [actor] });
                }
            },
            // Rallying Anthem: resistance to physical damage equal to half the spell's rank.
            beforeDamage: ({ fight, target, hit, physical, owner }) => {
                if (!physical || !rallyResist || !target.effects.some((e) => e.slug === "rallying-anthem" && e.source === owner.id)) return;
                const prevented = Math.min(hit.amount, rallyResist);
                hit.amount -= prevented;
                fight.telemetry.add(owner.seat, "mitigated", prevented, "rallying-anthem");
            },
        },
    };
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "bard" } = {}) {
    if (!MUSES[subclass]) throw new Error(`Unknown muse "${subclass}"; one of ${meta.subclasses.join(", ")}`);
    const feats = featsFor(level, subclass, picks);
    // Studded leather (equipment/studded-leather-armor.json): +2 AC, Dex cap +3.
    const c = chassisFor("bard", {
        level, key: "cha",
        attributes: { cha: "key", dex: "mid", con: "mid", wis: "low", int: "low", str: "dump" },
        armor: { category: "light", item: 2, dexCap: 3 },
        weapon: { category: "simple" },
        spellAttribute: "cha",
    });
    // Performance: trained, raised first; an instrument's item bonus on the wealth curve (+1 at 3rd, +2 at 9th, +3 at 17th), whatever the gear.
    const performance = skillModifier(c.attr.cha, primarySkill(level), level) - skillItem(primarySkill(level), level) + at({ 3: 1, 9: 2, 17: 3 }, level);
    const top = Math.min(9, highestRank(level));
    const slots = fullCasterSlots(level);
    // Magnum Opus (19th): one 10th-rank slot; Perfect Encore (20th) a second.
    if (slots[10]) slots[10] += feats.has("perfect-encore") ? 1 : 0;
    // Studious Capacity (16th): one more spell a day of any rank below the highest, read as a slot one rank down.
    if (feats.has("studious-capacity") && top >= 2) slots[top - 1] += 1;
    const cr = cantripRank(level);
    const has = (f) => feats.has(f);
    const maestroAccess = subclass === "maestro" || has("multifarious-muse");

    const anthem = { id: "courageous-anthem", name: "Courageous Anthem", kind: "buff", cost: 1, radius: 60, rank: cr, composition: true, traits: COMPOSITION_TRAITS, effect: COURAGEOUS(1, 1) };
    const rallying = { id: "rallying-anthem", name: "Rallying Anthem", kind: "buff", cost: 1, radius: 60, rank: cr, composition: true, traits: COMPOSITION_TRAITS, effect: RALLYING(1) };
    // spells/focus/dirge-of-doom.json: 1 action, enemies in a 30-ft emanation are frightened 1 for the round.
    const frightened = { type: "condition", slug: "frightened", value: 1 };
    const dirge = {
        id: "dirge-of-doom", name: "Dirge of Doom", kind: "custom", cost: 1, rank: cr, composition: true, traits: [...COMPOSITION_TRAITS, "fear"],
        candidates: (fight, actor) => {
            const caught = foesOf(fight, actor).filter((f) => distance(actor, f) <= 30);
            return caught.length ? [{ targets: caught }] : [];
        },
        score: (fight, actor, cand) => cand.targets.reduce((s, f) => s + effectValue(fight, actor, f, frightened), 0),
        run: (fight, actor, choice) => {
            actor.memory.dirge = true;
            for (const f of choice.targets) if (isUp(f)) addCondition(f, { slug: "frightened", value: 1, source: actor.id, feature: "dirge-of-doom" });
        },
    };
    const comps = [anthem];
    if (has("rallying-anthem")) comps.push(rallying);
    if (has("dirge-of-doom")) comps.push(dirge);
    comps.push(...extraCompositions({ has, rank: cr }));
    // A warrior who takes Triumphant Inspiration fights in front, with a rapier (equipment/rapier.json: d6 piercing, deadly d8, finesse); Reflexive Courage swings one where the bard stands.
    const melee = subclass === "warrior" && has("triumphant-inspiration");
    const rapier = subclass === "warrior" && (melee || has("reflexive-courage")) ? weaponStrike(c, { id: "rapier", name: "Rapier", die: "d6", type: "piercing", traits: ["deadly-d8", "finesse"], attribute: "dex" }) : null;
    const K = {
        underMine: (fight, owner, a) => a.effects.some((e) => e.source === owner.id && COMPOSITION_EFFECTS.has(e.slug)),
        sings: (fight, owner) => runningCompositions(fight, owner),
        endMine: (fight, owner) => { for (const a of fight.combatants) a.effects = a.effects.filter((e) => !(e.source === owner.id && COMPOSITION_EFFECTS.has(e.slug))); },
        anthem: (fight, owner, feature) => { for (const a of alliesOf(fight, owner)) if (isUp(a) && distance(owner, a) <= 60) addEffect(a, { feature, ...COURAGEOUS(1, 1), expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id); },
        worth: (fight, owner) => scoreOf(fight, owner, { action: anthem, targets: alliesOf(fight, owner).filter(isUp) }),
    };
    const extra = { has, rank: cr, top, slots, level, performance, rapier };
    const later = extraActions(K, extra);
    // spells/focus/allegro.json (14th): one ally quickened for 1 round.
    if (has("allegro")) comps.push(quickenAllies({ id: "allegro", name: "Allegro", cost: 1, rank: cr, turns: 1, traits: [...COMPOSITION_TRAITS], extra: { composition: true } }));

    const actions = [...comps, ...later.actions, ...(melee ? [rapier] : [])];
    const focusSpells = [...later.focus, ...(has("ode-to-ouroboros") ? ["ode-to-ouroboros"] : [])];
    // Lingering Composition (maestro's, or Multifarious Muse's): the anthem (and Rallying Anthem) for 1 action and a point.
    if (has("lingering-composition")) {
        for (const base of [anthem, ...(has("rallying-anthem") ? [rallying] : [])]) {
            actions.push({ ...base, id: `lingering-${base.id}`, name: `Lingering ${base.name}`, resource: { focus: 1 }, lingering: true, effect: { ...base.effect, duration: rounds(3) } });
        }
        focusSpells.push("lingering-composition");
    }
    if (has("fortissimo-composition") && maestroAccess) {
        for (const base of [anthem, ...(has("rallying-anthem") ? [] : [])]) actions.push({ ...base, id: `fortissimo-${base.id}`, name: `Fortissimo ${base.name}`, resource: { focus: 1 }, fortissimo: true, effect: COURAGEOUS(2, 1) });
        focusSpells.push("fortissimo-composition");
    }
    // The Courageous spellshapes (1 action + the anthem): Advance, Assault, Onslaught, Vigorous; Call and Response.
    if (has("courageous-advance")) actions.push({ ...anthem, id: "courageous-advance", name: "Courageous Advance + Anthem", cost: 2, advance: true });
    if (has("courageous-assault")) actions.push({ ...anthem, id: "courageous-assault", name: "Courageous Assault + Anthem", cost: 2, assault: true });
    if (has("courageous-onslaught")) actions.push({ ...anthem, id: "courageous-onslaught", name: "Courageous Onslaught + Anthem", cost: 2, onslaught: true });
    if (has("vigorous-anthem")) actions.push({ ...anthem, id: "vigorous-anthem", name: "Vigorous Anthem", cost: 2, vigorous: true });
    if (has("call-and-response")) actions.push({ ...anthem, id: "call-and-response", name: "Call and Response + Anthem", cost: 2, call: true });
    if (has("defensive-coordination") && has("rallying-anthem")) actions.push({ ...rallying, id: "defensive-coordination", name: "Defensive Coordination + Rallying Anthem", cost: 2, coordination: true });
    // Harmonize (6th): a harmonized composition leaves the other running and allows another this turn.
    if (has("harmonize")) for (const base of comps.filter((x) => x.id !== "allegro")) actions.push({ ...base, id: `harmonized-${base.id}`, name: `Harmonized ${base.name ?? base.id}`, cost: 2, harmonized: true });
    // Eternal Composition (18th): permanently quickened, the extra action only for a 1-action composition cantrip.
    if (has("eternal-composition")) {
        for (const base of actions.filter((x) => x.composition && x.cost === 1 && !x.harmonized)) actions.push({ ...base, cost: 0, eternal: true, name: `${base.name ?? base.id} (Eternal)` });
    }

    // spells/focus/hymn-of-healing.json: 2 actions, fast healing 2 per rank while Sustained, to 4 rounds; as many
    // temporary Hit Points (for a round) as it is cast and the first time it is Sustained each round.
    if (has("hymn-of-healing")) {
        const v = 2 * cr;
        const temp = (t) => { if (isUp(t)) t.temp = Math.max(t.temp, v); };
        actions.push({
            id: "hymn-of-healing", name: "Hymn of Healing", kind: "custom", cost: 2, rank: cr, range: 30, composition: false, resource: { focus: 1 },
            traits: ["bard", "composition", "concentrate", "focus", "healing", "vitality"],
            candidates: (fight, actor) => alliesOf(fight, actor).filter((a) => isUp(a) && a.hp < a.maxHp * 0.7 && !a.effects.some((e) => e.fastHealing)).map((a) => ({ targets: [a] })),
            score: (fight, actor, cand) => 0.6 * Math.min(cand.targets[0].maxHp - cand.targets[0].hp, 2 * v) + 0.3 * Math.min(v, pressureOn(fight, cand.targets[0])),
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                temp(t);
                addEffect(t, { slug: "hymn-of-healing", fastHealing: v, feature: "hymn-of-healing", expiry: { of: actor.id, phase: "start", turns: 4 } }, actor.id);
            },
            // The round more of fast healing is read by the engine; the temporary Hit Points it adds, here.
            sustain: { max: 4, onSustain: (fight, actor, entry) => entry.targets.forEach(temp),
                value: (fight, actor, entry) => entry.targets.filter(isUp).reduce((s, t) => s + 0.3 * Math.min(Math.max(0, v - t.temp), pressureOn(fight, t)), 0) },
        });
        focusSpells.push("hymn-of-healing");
    }
    // spells/focus/soothing-ballad.json (14th): 2 actions, (rank)d8 to each target (read as every hurt ally within 30 ft).
    if (has("soothing-ballad") && cr >= 7) {
        const formula = `${cr}d8`;
        actions.push({
            id: "soothing-ballad", name: "Soothing Ballad", kind: "custom", cost: 2, rank: cr, resource: { focus: 1 },
            traits: ["bard", "composition", "concentrate", "emotion", "focus", "healing", "manipulate", "mental"],
            candidates: (fight, actor) => {
                const hurt = alliesOf(fight, actor).filter((a) => !a.dead && a.hp < a.maxHp && distance(actor, a) <= 60);
                return hurt.length >= 2 ? [{ targets: hurt }] : [];
            },
            score: (fight, actor, cand) => cand.targets.reduce((s, t) => s + 0.6 * Math.min(t.maxHp - t.hp, 4.5 * cr) + (t.hp <= 0 ? 2 * threatPerAction(fight, t) : 0), 0),
            run: (fight, actor, choice) => {
                const amount = rollFormula(formula, fight.rng);
                for (const t of choice.targets) heal(fight, actor, t, amount, "soothing-ballad");
            },
        });
        focusSpells.push("soothing-ballad");
    }
    // spells/focus/songbirds-call.json (8th): a 15-ft aura around the bard while Sustained (to a minute), everything in
    // it concealed, foes ending their turns in it pecked (the plugin). Read as concealment for the bard.
    if (has("songbirds-call") && cr >= 4) {
        const pecks = (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 15).length * 0.5 * averageOf(`${1 + Math.floor((cr - 4) / 2)}d6`);
        actions.push({
            id: "songbirds-call", name: "Songbird's Call", kind: "custom", cost: 2, rank: cr, resource: { focus: 1 }, songbirds: true,
            traits: ["aura", "bard", "composition", "concentrate", "focus"],
            candidates: (fight, actor) => (actor.sustaining.some((e) => e.id === "songbirds-call") ? [] : [{ targets: [actor] }]),
            score: (fight, actor) => 0.2 * pressureOn(fight, actor) * 2 + foesOf(fight, actor).filter((f) => distance(actor, f) <= 20).length * 4,
            run: (fight, actor) => addEffect(actor, { slug: "songbirds-call", concealed: true, feature: "songbirds-call", expiry: { of: actor.id, phase: "start", turns: ONE_MINUTE } }, actor.id),
            // The concealment it holds is read by the engine; the pecks of a round more, here.
            sustain: { max: ONE_MINUTE, value: (fight, actor) => pecks(fight, actor) },
        });
        focusSpells.push("songbirds-call");
    }
    // spells/focus/fatal-aria.json (20th): 1 action; a creature of 16th level or lower dies, of 17th dies at 50 HP or
    // fewer (an enemy at 0 HP is dead here), of 18th or higher takes 50 damage. Once a minute per target.
    if (has("fatal-aria")) {
        actions.push({
            id: "fatal-aria", name: "Fatal Aria", kind: "custom", cost: 1, rank: 10, resource: { focus: 1 }, frequency: { per: "encounter", max: 1 },
            traits: ["bard", "composition", "concentrate", "death", "emotion", "focus", "mental"],
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 30).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand) => {
                const t = cand.targets[0];
                return t.level <= 16 || (t.level === 17 && t.hp <= 50) ? t.hp + t.temp + threatPerAction(fight, t) : Math.min(50, t.hp + t.temp);
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const amount = t.level <= 16 || t.level === 17 ? t.hp + t.temp : 50;
                dealDamage(fight, { actor, target: t, byType: new Map([["untyped", amount]]), feature: "fatal-aria" });
            },
        });
        focusSpells.push("fatal-aria");
    }
    // feats/class/bard/level-2/bestial-snarling.json: Performance against the Will DC of each adjacent enemy; frightened 1.
    if (has("bestial-snarling")) {
        actions.push({
            id: "bestial-snarling", name: "Bestial Snarling", kind: "check", skill: "performance", against: "will", reach: 5, oncePerTarget: true,
            traits: ["auditory", "emotion", "fear", "mental"],
            effects: { criticalSuccess: [{ type: "condition", slug: "frightened", value: 1 }], success: [{ type: "condition", slug: "frightened", value: 1 }] },
        });
    }
    // The warrior's shortbow (equipment/shortbow.json: d6, deadly d10, 60 ft), for Martial Performance. Bards are trained in
    // the shortbow by name; its rank follows simple weapons.
    if (subclass === "warrior") {
        actions.push(weaponStrike(c, { id: "shortbow", die: "d6", type: "piercing", range: 60, attribute: "dex", traits: ["deadly-d10"] }));
    }

    // The repertoire: the first five of each rank's line (six with Deep Lore), the muse's spell at 1st.
    const spells = [...CANTRIPS.map((s) => castSpell(s, c, { rank: cr }))];
    for (let r = 1; r <= top; r++) {
        const line = lineFor(OCCULT, PREFER, r).slice(0, has("deep-lore") ? 6 : 5);
        if (r === 1 && MUSES[subclass].spell && !line.includes(MUSES[subclass].spell)) line.push(MUSES[subclass].spell);
        for (const slug of line) spells.push(...(slug === "force-barrage" ? forceBarrage(r, { slot: r }) : [castSpell(slug, c, { rank: r, slot: r })]));
    }
    if (slots[10]) for (const slug of OCCULT[10].blast) spells.push(castSpell(slug, c, { rank: 10, slot: 10 }));
    actions.push(...withShapes(spells, feats, { top }));

    // One composition a turn (a harmonized one allows a second), none while a lingering one runs (it would end it), and
    // Eternal Composition's free one only once a turn. Symphony of the Muse lifts every limit.
    const symphony = has("symphony-of-the-muse");
    const gate = (cand, { fight, actor, base, helpers }) => {
        const a = cand.action;
        if (!a.composition) {
            // Martial Performance: the warrior's Strike is worth a round more of its running anthem too.
            if (a.id === "shortbow" && has("martial-performance") && !actor.memory.extended && runningCompositions(fight, actor)) {
                const allies = alliesOf(fight, actor).filter((x) => x.effects.some((e) => e.slug === "courageous-anthem" && e.source === actor.id));
                const hit = 0.6;
                return base + hit * helpers.scoreOf(fight, actor, { action: anthem, targets: allies }) / 1;
            }
            return undefined;
        }
        if (a.eternal && !actor.memory.free) return 0;
        if (!symphony) {
            const n = actor.memory.compositions ?? 0;
            if (n >= 2 || (n === 1 && !actor.memory.harmonized && !a.harmonized)) return 0;
            if (!a.harmonized && runningCompositions(fight, actor, { harmonized: false })) return 0;
            if (a.harmonized && n === 0 && runningCompositions(fight, actor, { harmonized: true })) return 0;
        }
        let s = base + (a.eternal ? 0.5 : 0);
        if (a.assault || a.onslaught) s += bestReactionStrike(fight, actor, cand.targets, a.onslaught ? 25 : 0)?.ev ?? 0;
        if (a.advance) s += cand.targets.some((x) => x !== actor && x.spec.actions.some((y) => y.kind === "strike" && !isRanged(y)) && foesOf(fight, x).every((f) => distance(x, f) > 5)) ? 0.8 * threatPerAction(fight, cand.targets[0]) : 0;
        if (a.vigorous) s += 0.5 * cand.targets.length * (3 + c.attr.cha);
        if (a.coordination) s += 0.2 * Math.max(0, ...cand.targets.filter((x) => x.spec.shield).map((x) => pressureOn(fight, x)));
        if (a.call) s += base * 0.8;
        return s;
    };

    const coverage = coverageOf(feats, { handles: new Set(PLAYED), marks: meta.marks });
    const focus = Math.min(3, 1 + focusSpells.length);
    return {
        id: seat, name: "Bard", side: "party", level, formation: melee ? "front" : "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, tradition: "occult", spellDC: c.spellDC, classDC: c.classDC,
        skills: { performance, occultism: skillModifier(c.attr.int, primarySkill(level), level) },
        saveAdjustments: saveAdjustmentsAt("bard", level),
        // well-versed.json (1st): +1 circumstance to saves against auditory, illusion, linguistic, sonic and visual effects.
        ...(feats.has("well-versed") ? { saveBonuses: ["auditory", "illusion", "linguistic", "sonic", "visual"].map((vs) => ({ value: 1, type: "circumstance", vs })) } : {}),
        // Counter Performance and each focus spell a feat teaches add a Focus Point, to 3.
        resources: { slots, focus },
        actions,
        ...(has("effortless-concentration") ? { freeSustain: EFFORTLESS } : {}),
        policy: casterPolicy(gate),
        plugins: [
            compositions({ level, performance, feats, cha: c.attr.cha }),
            casterPlugin({ feats, refill: has("inspirational-focus"), label: "bard" }),
            ...(WATCHES.some(has) ? [extraPlugin(K, extra)] : []), ...later.plugins,
        ],
        coverage: { ...coverage, modelled: [...coverage.modelled, paizoItem(MUSES[subclass].feature)?.name ?? subclass] },
        notes: { muse: subclass, feats: [...feats] },
    };
}
