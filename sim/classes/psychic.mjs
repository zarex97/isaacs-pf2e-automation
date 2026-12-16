/**
 * Psychic (Dark Archive, remastered): a spontaneous occult caster with few slots, psi cantrips it amps with Focus Points,
 * and Unleash Psyche. Unarmoured, at the back. The conscious mind is the Subclass (six); the subconscious mind is Slot 0
 * (four: it sets the key attribute and the psyche action).
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`):
 *   - journals/classes.json, Psychic Spells per Day — one 1st-rank slot at 1st, two a rank, one of a rank gained at this
 *     odd level; class-features/infinite-mind.json — a 10th-rank slot at 19th (Mind over Matter, 20th, a second);
 *   - class-features/psi-cantrips-and-amps.json — a focus pool of 2 (3 from Clarity of Focus, 5th) spent only on amps,
 *     a free action before a psi cantrip; class-features/conscious-mind.json and the-*.json — each mind's granted spells,
 *     two standard psi cantrips with their passive benefit and amp, and its unique psi cantrips (surface at 1st, deeper
 *     at 6th, deepest at 10th);
 *   - actions/class/psychic/unleash-psyche.json — a free action as a turn begins, after a turn that cast a spell: for 2
 *     rounds a psychic spell's initial damage gains a status bonus of twice its rank and psyche actions open; after, 2
 *     rounds stupefied and no new Unleash; the psyche actions (calculate-threats, fade-into-daydreams, restore-the-mind,
 *     recall-the-teachings);
 *   - feats/class/psychic/** for every feat played below; spells/** for every spell;
 *   - proficiencies (spellcasting expert 7, master 15, legendary 19; Walls of Will 11, Fortress of Will 17) from
 *     sim/data/paizo-classes.json. A psychic has no 1st-level class feat: a pick at Slot 1 is not taken.
 *
 * Sustained spells (the oscillating wave's ice storm, the distant grasp's implosion) are Sustained for real
 * (engine/sustain.mjs, wizard.mjs SUSTAINED); ice storm's cold on those ending a turn under it is read as once a round
 * for its occupants, as it is Sustained.
 *
 * Approximations: stupefied lowers only the psychic's spell DC (the engine's stupefied); the oscillating wave's
 * Conservation of Energy alternation is not enforced; an amped frostbite's temporary Hit Points are half its average
 * damage; forbidden thought's lock is read as its save at casting; telekinetic rend's two 5-ft bursts and redistribute
 * potential's two areas are one burst a size up. The psi cantrips that shield, guide, move or answer are in
 * psychic/cantrips.mjs, the reactions and substitute amps in psychic/feats.mjs.
 *
 * Default lines come from the guides (majority pick; the dissent beside each Slot below):
 *   Blammit's remaster psychic guide (Jul 2025, before the Dark Archive remaster): https://docs.google.com/document/d/1SxKFE9zrOklbsZ1RL9KZPOx5mIm09iusFYCv8kCipTQ
 *   RPGBOT psychic, conscious and subconscious minds (Oct 2026): https://rpgbot.net/p2/characters/classes/psychic/
 *   Archives of Nethys, conscious and subconscious minds: https://2e.aonprd.com/ConsciousMinds.aspx, https://2e.aonprd.com/SubconsciousMinds.aspx
 *   r/Pathfinder2e: best damage mind https://www.reddit.com/r/Pathfinder2e/comments/1hgla0r/, Dark Archive Remastered
 *     changes https://www.reddit.com/r/Pathfinder2e/comments/1qgpug1/, imaginary weapon https://www.reddit.com/r/Pathfinder2e/comments/1qh714f/
 *   Know Direction, Dark Archive Remastered (Feb 2026): https://knowdirectionpodcast.com/2026/02/investing-in-dark-archive-remastered/
 * Mind tiers: the oscillating wave the blaster (RPGBOT, Reddit), the distant grasp close behind (AAABattery03); the
 * silent whisper a debuffer; the tangible dream and infinite eye support; the unbound step weakest in a fight (RPGBOT).
 */
import { addEffect } from "../rules/conditions.mjs";
import { dealDamage, heal } from "../engine/actions.mjs";
import { alliesOf, distance, foesOf, isUp } from "../engine/state.mjs";
import { EXTRA_SPELLS } from "./animist/spells.mjs";
import { cantripPlugin, handCantrips } from "./psychic/cantrips.mjs";
import { featActions, featPlugins, substituteAmps } from "./psychic/feats.mjs";
import { pressureOn, threatPerAction } from "../policy/greedy.mjs";
import { cantripRank, catalogueMarks, chassisFor, classFeatureSlugs, coverageOf, highestRank, primarySkill, saveAdjustmentsAt, skillModifier } from "./paizo.mjs";
import { ONE_MINUTE, casterPlugin, casterPolicy, cond, rounds, stupefied, withShapes } from "./wizard.mjs";
import { CANTRIPS, TRADITIONS, castable, spellAt, spontaneousSlots } from "./casting.mjs";

/* ------------------------------------------------------------------------------------------------ */
/*  Minds                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/**
 * Each conscious mind (class-features/the-*.json): roles in order of preference and the granted spells the engine plays
 * (a granted spell heightened into later ranks where a guide keeps it as a signature spell).
 */
const MINDS = {
    "the-oscillating-wave": { prefer: ["blast", "control"], granted: { 1: ["breathe-fire"], 3: ["fireball"], 4: ["ice-storm", "fireball"], 5: ["howling-blizzard"], 6: ["frozen-fog"], 7: ["volcanic-eruption"], 8: ["arctic-rift"], 9: ["falling-stars"] } },
    "the-distant-grasp": { prefer: ["blast", "control"], granted: { 7: ["telekinetic-bombardment"], 9: ["implosion"] } },
    "the-silent-whisper": { prefer: ["control", "blast"], granted: { 3: ["heroism"], 5: ["synaptic-pulse"], 7: ["visions-of-danger"] } },
    "the-tangible-dream": { prefer: ["control", "blast"], granted: { 1: ["dizzying-colors"] }, hand: { 8: "confusing-colors" } },
    "the-infinite-eye": { prefer: ["buff", "control"], granted: {}, hand: { 7: "true-target" } },
    "the-unbound-step": { prefer: ["blast", "control"], granted: {}, hand: { 8: "quandary" } },
};

/** Granted spells the spell data cannot cast, at `rank` from the slot of it. */
const HAND_SPELLS = {
    quandary: (c, rank) => EXTRA_SPELLS.quandary(c, rank, rank),
    // spells/rank-8/confusing-colors.json: a 20-foot burst within 120 feet; Will or confused for 1d4 rounds (read as 2), stunned on a critical failure.
    "confusing-colors": (c, rank) => ({ id: `confusing-colors-${rank}`, name: "Confusing Colors", kind: "save", cost: 2, rank, range: 120, dc: "spell", save: "will", area: { type: "burst", size: 20 }, traits: ["concentrate", "illusion", "incapacitation", "manipulate", "visual"], spell: true, resource: { slot: rank }, incapacitation: true,
        effects: { failure: [cond("confused", 1, 2)], criticalFailure: [cond("stunned", 3)] }, worth: (fight, actor, cand) => 0.8 * cand.targets.reduce((s, t) => s + (t.side === actor.side ? -1 : 1) * 2 * threatPerAction(fight, t), 0) }),
    // spells/rank-7/true-target.json, 1 action, 60 feet: each ally's first attack on the creature before the next turn is rolled twice.
    "true-target": (c, rank) => ({ id: `true-target-${rank}`, name: "True Target", kind: "custom", cost: 1, rank, range: 60, traits: ["concentrate", "fortune", "prediction"], spell: true, resource: { slot: rank }, feature: "true-target",
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 60).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand) => 0.35 * alliesOf(fight, actor, false).filter((a) => isUp(a) && distance(a, cand.targets[0]) <= 35).reduce((s, a) => s + threatPerAction(fight, a), 0),
        run: (fight, actor, choice) => { for (const a of alliesOf(fight, actor).filter(isUp)) addEffect(a, { slug: "true-target", feature: "true-target", sure: choice.targets[0].id, expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id); } }),
};

/** Subconscious minds (class-features/<mind>.json): key attribute and psyche action. */
const SUBCONSCIOUS = {
    "emotional-acceptance": { key: "cha", psyche: "restore-the-mind", feat: "emotional-surge" },
    "precise-discipline": { key: "int", psyche: "calculate-threats", feat: "impose-order-psychic" },
    "wandering-reverie": { key: "cha", psyche: "fade-into-daydreams", feat: "dream-guise" },
    "gathered-lore": { key: "int", psyche: "recall-the-teachings", feat: "scour-the-library" },
};

const psiTraits = ["cantrip", "concentrate", "manipulate", "psi", "psychic"];
const amped = (a, extra) => ({ ...a, ...extra, id: `${a.id}-amp`, name: `${a.name} [Amp]`, resource: { focus: 1 }, amp: true });

/**
 * The psi cantrips a mind casts at `rank` (`level` for the deeper and deepest), each with its amped variant, from
 * spells/cantrip/*.json and the mind's feature text.
 */
function psiCantrips(mind, c, rank, level) {
    const out = [];
    const base = (slug, extra = {}) => ({ ...spellAt(slug, c, { rank }), psi: true, ...extra });
    switch (mind) {
        case "the-oscillating-wave": {
            // Ignition, 60 ft; amp: (rank)d10 fire (+ splash, not modelled).
            const ign = base("ignition", { range: 60 });
            out.push(ign, amped(ign, { damage: [{ formula: `${rank}d10`, type: "fire" }] }));
            // Frostbite, 120 ft; amp: (2 × rank + 1)d4 cold, temporary Hit Points of half the damage (read as its average).
            const fb = base("frostbite", { range: 120 });
            out.push(fb, amped(fb, { damage: [{ formula: `${2 * rank + 1}d4`, type: "cold" }], tempHp: Math.floor((2 * rank + 1) * 2.5 / 2) }));
            // Redistribute potential (deepest, 10th): two 5-ft squares within 60 ft (read as a 10-ft burst), 4d4 (+1d4 a rank),
            // basic Fortitude, clumsy or enfeebled 1 for a round on a failure; amp: two 10-ft bursts (read as 15 ft), 6d6 (+2d6 a rank).
            if (level >= 10) {
                const rp = { id: "redistribute-potential", name: "Redistribute Potential", kind: "save", cost: 2, rank, range: 60, dc: "spell", save: "fortitude", basic: true,
                    area: { type: "burst", size: 10 }, damage: [{ formula: `${2 + rank}d4`, type: "cold" }], traits: psiTraits, spell: true, cantrip: true, psi: true,
                    effects: { failure: [cond("clumsy", 1, 1)], criticalFailure: [cond("clumsy", 1, 1)] } };
                out.push(rp, amped(rp, { area: { type: "burst", size: 15 }, damage: [{ formula: `${6 + 2 * (rank - 4)}d6`, type: "fire" }], effects: { failure: [cond("clumsy", 1, ONE_MINUTE)], criticalFailure: [cond("clumsy", 1, ONE_MINUTE)] } }));
            }
            break;
        }
        case "the-distant-grasp": {
            // Telekinetic projectile, 60 ft; amp: 2d6 a rank above 1st instead of 1d6, pushed 5 / 10 ft.
            const tp = base("telekinetic-projectile", { range: 60 });
            out.push(tp, amped(tp, { damage: [{ formula: `${2 + 2 * (rank - 1)}d6`, type: "bludgeoning" }], onHit: [{ type: "push", feet: 5 }], onCrit: [{ type: "push", feet: 5 }] }));
            // Telekinetic rend (surface): two 5-ft bursts within 60 ft (read as a 10-ft burst), 1d6 (+1d6 per 2 ranks), basic
            // Fortitude; amp: that many d6 bludgeoning and slashing each, stunned 1 on a critical failure.
            const dice = 1 + Math.floor((rank - 1) / 2);
            const tr = { id: "telekinetic-rend", name: "Telekinetic Rend", kind: "save", cost: 2, rank, range: 60, dc: "spell", save: "fortitude", basic: true,
                area: { type: "burst", size: 10 }, damage: [{ formula: `${dice}d6`, type: "bludgeoning" }], traits: psiTraits, spell: true, cantrip: true, psi: true };
            out.push(tr, amped(tr, { damage: [{ formula: `${dice}d6`, type: "bludgeoning" }, { formula: `${dice}d6`, type: "slashing" }], effects: { criticalFailure: [cond("stunned", 1)] } }));
            break;
        }
        case "the-silent-whisper": {
            // Daze, 120 ft; amp: 1d10 (+2d10 per 2 ranks), weakness 1 to mental (+1 per 2 ranks) and −1 status to Will until
            // the end of its next turn on a failure, stunned 1 on a critical failure.
            const d = base("daze", { range: 120 });
            const weak = 1 + Math.floor((rank - 1) / 2);
            const crack = { type: "effect", effect: { slug: "cracked-mind", weakness: weak, modifiers: [{ domains: ["will"], value: -1, type: "status" }], duration: rounds(2) } };
            out.push(d, amped(d, { damage: [{ formula: `${1 + 2 * Math.floor((rank - 1) / 2)}d10`, type: "mental" }], effects: { failure: [crack], criticalFailure: [crack, cond("stunned", 1)] } }));
            // Forbidden thought (surface): 2d6 (+1d6 a rank) mental, basic Will, as the locked action is tried (read as cast);
            // amp: stunned 1 on a failure.
            const ft = { id: "forbidden-thought", name: "Forbidden Thought", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "will", basic: true,
                area: { type: "single" }, damage: [{ formula: `${1 + rank}d6`, type: "mental" }], traits: [...psiTraits, "mental"], spell: true, cantrip: true, psi: true };
            out.push(ft, amped(ft, { effects: { failure: [cond("stunned", 1)], criticalFailure: [cond("stunned", 1)] } }));
            // Shatter mind (deeper, 6th): a 15-ft cone, 3d4 (+1d4 a rank above 3rd) mental, basic Will; amp: a 30-ft cone, d10s,
            // stupefied 1 / 2 until the next turn.
            if (level >= 6) {
                const n = 3 + Math.max(0, rank - 3);
                const sm = { id: "shatter-mind", name: "Shatter Mind", kind: "save", cost: 2, rank, dc: "spell", save: "will", basic: true,
                    area: { type: "cone", size: 15 }, damage: [{ formula: `${n}d4`, type: "mental" }], traits: [...psiTraits, "mental"], spell: true, cantrip: true, psi: true };
                out.push(sm, amped(sm, { area: { type: "cone", size: 30 }, damage: [{ formula: `${n}d10`, type: "mental" }], effects: { failure: [stupefied(1, 1)], criticalFailure: [stupefied(2, 1)] } }));
            }
            break;
        }
        case "the-unbound-step": {
            // Phase bolt (surface), 60 ft, 3d4 (+1d4 a rank) piercing; amp: 2d4 a rank above 1st, and the target off-guard.
            const pb = base("phase-bolt");
            out.push(pb, amped(pb, { damage: [{ formula: `${3 + 2 * (rank - 1)}d4`, type: "piercing" }], offGuard: true }));
            break;
        }
        default:
            break;
    }
    out.push(...handCantrips(mind, c, rank, level, amped));
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The Catalogue                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The Default line, Slot by Slot (Blammit, RPGBOT). Slot 0 is the subconscious mind. Majority pick; dissent:
 *   0  emotional acceptance (Emotional Surge for attack-roll minds) — precise discipline (save minds), wandering reverie.
 *   1  none: a psychic has no 1st-level class feat (Natural Ambition is an ancestry's).
 *   2  psi burst (Blammit 3–4★, RPGBOT) — mental balm.   4 no good class feat: violent unleash — an archetype (Blammit).
 *   6  parallel breakthrough (4★, both).   8 brain drain (RPGBOT) — mental static (Blammit 3★).
 *  10  the subconscious mind's feat (emotional surge, impose order, dream guise, scour the library).
 *  12  amp focus (new; Know Direction).   14 conscious spell specialization — shatter space.
 *  16  wandering thoughts (4★).   18 twin psyche (moved from 20th) — all in your head.   20 mind over matter (4★).
 */
const LINE = {
    0: "emotional-acceptance", 2: "psi-burst", 4: "violent-unleash", 6: "parallel-breakthrough", 8: "brain-drain", 10: "subconscious-feat",
    12: "amp-focus", 14: "conscious-spell-specialization", 16: "wandering-thoughts", 18: "twin-psyche", 20: "mind-over-matter",
};

/** Slugs this spec's code plays. */
const PLAYED = [
    "psychic-spellcasting", "spell-repertoire-psychic", "spell-repertoire", "signature-spells", "psi-cantrips-and-amps", "unleash-psyche",
    "subconscious-mind", "conscious-mind", "clarity-of-focus", "precognitive-reflexes", "expert-spellcaster", "fortitude-expertise",
    "extrasensory-perception", "walls-of-will", "personal-barrier", "master-spellcaster", "fortress-of-will", "infinite-mind", "legendary-spellcaster",
    ...Object.keys(MINDS), ...Object.keys(SUBCONSCIOUS),
    "psi-burst", "violent-unleash", "parallel-breakthrough", "steady-spellcasting", "brain-drain", "emotional-surge", "impose-order-psychic",
    "amp-focus", "psi-catastrophe", "conscious-spell-specialization", "twin-psyche", "cranial-detonation", "mind-over-matter", "unlimited-potential",
    "strain-mind", "autonomic-psychic-action", "mental-buffer", "mental-static",
    "mental-balm", "warp-space", "counter-thought", "cantrip-expansion", "astral-tether", "thoughtform-summoning", "inertial-barrier", "dark-personas-presence", "scour-the-library",
    "foreseen-failure", "no", "wandering-thoughts", "target-of-psychic-ire", "all-in-your-head", "become-thought",
];

const CHASSIS = "a proficiency step, from the snapshot's chassis";

export const meta = {
    id: "psychic",
    catalogue: { class: "psychic" }, name: "Psychic",
    subclasses: Object.keys(MINDS), defaultSubclass: "the-unbound-step",
    slots: {
        0: ["emotional-acceptance", "precise-discipline", "wandering-reverie", "gathered-lore"],
        2: ["psi-burst", "mental-buffer", "mental-balm", "warp-space", "counter-thought", "cantrip-expansion"],
        4: ["violent-unleash", "astral-tether", "thoughtform-summoning"],
        6: ["parallel-breakthrough", "steady-spellcasting", "strain-mind", "inertial-barrier"],
        8: ["brain-drain", "mental-static", "dark-personas-presence"],
        10: ["subconscious-feat"],
        12: ["amp-focus", "psi-catastrophe", "foreseen-failure", "no"],
        14: ["conscious-spell-specialization"],
        16: ["wandering-thoughts", "target-of-psychic-ire"],
        18: ["twin-psyche", "cranial-detonation", "all-in-your-head"],
        20: ["mind-over-matter", "unlimited-potential", "autonomic-psychic-action", "become-thought"],
    },
    handles: PLAYED,
    partial: {
        "the-tangible-dream": "figment's amp only (the flank); hologram cage's amp only, read as standing until the next turn; containment, etheric shards and scintillating safeguard are not cast",
        "the-infinite-eye": "detect magic's amp only; foresee the path's amp reaches one ally",
        "the-unbound-step": "distortion lens and tesseract tunnel are not played; warp step is cast to get away from a foe; ghostly shift's amp is read on a foe beside where a move ends",
        "the-distant-grasp": "telekinetic hand's amp is not Sustained; vector screen's counterattack and dancing blade's guard and push are not played",
        "the-oscillating-wave": "Conservation of Energy's alternation is not enforced; entropic wheel's amp is not played",
        "the-silent-whisper": "message's amp grants a Strike, never a Stride; contagious idea plants only the terrifying thought",
        "gathered-lore": "Recall the Teachings' Aid is not modelled", "unleash-psyche": "stupefied's flat check to cast is not modelled",
        "astral-tether": "for the temporary Hit Points of frostbite's amp and Inertial Barrier's resistance",
        "thoughtform-summoning": "it brings Summon Entity or Summon Undead into the repertoire; the weakness to force and mental damage is not played",
        "no": "with the psyche unleashed already, it answers with Psi Burst only",
        "impose-order-psychic": "on the engine's own save and attack spells, not those written by hand",
        "target-of-psychic-ire": "on cantrips that deal damage",
        "warp-space": "30 feet more range, and no cover",
        },
    marks: catalogueMarks({
        modelled: {
            [CHASSIS]: ["weapon-expertise", "psychic-weapon-expertise", "psychic-weapon-specialization"],
        },
        inert: {
            "exploration, senses or utility: nothing in a fight": ["ancestral-mind", "sixth-sense", "thoughtsense", "remove-presence", "whispering-steps", "homing-beacon", "signature-spell-expansion-psychic", "dream-guise", "constant-levitation"],
            "no check it helps is rolled (Deception, Diplomacy, Intimidation)": ["psychic-rapport"],
            "a weapon feat for a caster who never Strikes": ["psi-strikes"],
        },
        unmodelled: {
            "no spell in the repertoire controls its target": ["deep-roots"],
        },
    }),
};

/** The feats a Build holds at `level`, and its subconscious mind. */
function featsFor(level, picks) {
    const feats = new Set();
    const sub = SUBCONSCIOUS[picks[0]] ? picks[0] : LINE[0];
    for (const [slot, def] of Object.entries(LINE)) {
        const n = Number(slot);
        if (n === 0 || n > level) continue;
        let pick = picks[slot] ?? def;
        if (pick === "subconscious-feat") pick = SUBCONSCIOUS[sub].feat;
        if (pick && pick !== "none") feats.add(pick);
    }
    return { feats, sub };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Unleash Psyche                                                                                   */
/* ------------------------------------------------------------------------------------------------ */

/** Whether the psychic's psyche is unleashed now. */
const unleashed = (fight, owner) => (owner.memory.unleashedUntil ?? -1) >= fight.round;

function psychicPlugin({ feats, level }) {
    const span = feats.has("twin-psyche") ? 4 : 2;
    return {
        id: "psychic-psyche",
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.castRound = null;
                owner.memory.unleashedUntil = -1;
                owner.memory.cooldownUntil = -1;
                owner.memory.unleashRound = null;
            },
            // mental-buffer.json: resistance to mental damage of half the level, the whole level while the psyche is unleashed.
            // mental-static.json (8th, reaction): a critical success on a Will save against a creature's mental effect stings it for the level in mental damage.
            actionStart: ({ actor, action, choice, owner }) => {
                if (actor.side !== owner.side) owner.memory.enemyTargets = { action, targets: (choice?.targets ?? []).slice() };
            },
            save: ({ fight, actor, action, results, owner }) => {
                if (!feats.has("mental-static") || actor.side === owner.side || owner.reactionUsed || !isUp(owner) || !(action.traits ?? []).includes("mental")) return;
                const targets = owner.memory.enemyTargets?.targets ?? [];
                (results ?? []).forEach((r, i) => {
                    if (targets[i] !== owner || r.degree !== 3 || owner.reactionUsed || !isUp(actor)) return;
                    owner.reactionUsed = true;
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["mental", level]]), feature: "mental-static" });
                });
            },
            turnStart: ({ fight, actor, owner }) => {
                owner.effects = owner.effects.filter((e) => e.slug !== "mental-buffer-unleashed");
                if (feats.has("mental-buffer") && unleashed(fight, owner)) addEffect(owner, { slug: "mental-buffer-unleashed", feature: "mental-buffer", resistances: { mental: level } }, owner.id);
                if (actor !== owner) return;
                // The psyche subsides as its last round ends: stupefied 1 and no Unleash for 2 rounds.
                if (owner.memory.unleashedUntil === fight.round - 1) {
                    owner.memory.cooldownUntil = fight.round + 1;
                    addEffect(owner, { slug: "psyche-strain", modifiers: [{ domains: ["spell-dc"], value: -1, type: "status" }], expiry: { of: owner.id, phase: "start", turns: 2 } }, owner.id);
                }
                // actions/class/psychic/unleash-psyche.json: a free action as the turn begins, after a turn that cast a spell.
                if (owner.memory.castRound === fight.round - 1 && fight.round > owner.memory.cooldownUntil && !unleashed(fight, owner)) {
                    owner.memory.unleashedUntil = fight.round + span - 1;
                    owner.memory.unleashRound = fight.round;
                    if (feats.has("autonomic-psychic-action")) owner.actionsLeft += 1;
                }
            },
            actionEnd: ({ fight, actor, action, choice, owner }) => {
                if (actor !== owner) return;
                if (action.spell) owner.memory.castRound = fight.round;
                if (action.tempHp) {
                    const t = owner.memory.psi?.tether && fight.byId.get(owner.memory.psi.tether);
                    const who = t && isUp(t) && distance(owner, t) <= 60 ? t : owner;
                    who.temp = Math.max(who.temp, action.tempHp);
                }
                if (action.subsides) owner.memory.unleashedUntil = fight.round - 1;
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "psychic" } = {}) {
    const mind = MINDS[subclass];
    if (!mind) throw new Error(`Unknown conscious mind "${subclass}"; one of ${meta.subclasses.join(", ")}`);
    const { feats, sub } = featsFor(level, picks);
    const has = (f) => feats.has(f);
    const key = SUBCONSCIOUS[sub].key;
    const c = chassisFor("psychic", {
        level, key,
        attributes: { [key]: "key", dex: "mid", con: "mid", wis: "low", [key === "cha" ? "int" : "cha"]: "low", str: "dump" },
        armor: { category: "unarmored", item: 0, dexCap: 99 },
        weapon: { category: "simple" },
        spellAttribute: key,
    });
    const top = Math.min(9, highestRank(level));
    const slots = spontaneousSlots(level, { per: 2, first: 1 });
    const cr = cantripRank(level);

    // The repertoire: the occult table with the mind's granted spells first, as many as the rank has slots, plus one.
    const granted = {};
    for (const [r, list] of Object.entries(mind.granted)) granted[r] = list;
    const repertoire = [];
    for (let r = 1; r <= top; r++) {
        const line = [...new Set([...(granted[r] ?? []), ...lineOf(mind.prefer, r)])].slice(0, (slots[r] ?? 1) + 2);
        for (const s of line) repertoire.push(...castable(s, c, r));
    }
    // Conscious Spell Specialization (14th): a slot of each of ranks 1–4 (and 5 at 18th) for the mind's granted spells.
    if (has("conscious-spell-specialization")) {
        const grantedSlugs = [...new Set(Object.values(mind.granted).flat())];
        for (const r of [1, 2, 3, 4, ...(level >= 18 ? [5] : [])]) {
            const s = grantedSlugs.find((x) => Number(Object.keys(mind.granted).find((k) => mind.granted[k].includes(x))) <= r);
            if (!s) continue;
            slots[90 + r] = 1;
            repertoire.push(...castable(s, c, r).map((a) => ({ ...a, id: `${a.id}-css`, resource: { slot: 90 + r } })));
        }
    }
    for (const [r, slug] of Object.entries(mind.hand ?? {})) for (let k = Number(r); k <= top; k++) repertoire.push(HAND_SPELLS[slug](c, k));
    if (level >= 19) {
        slots[10] = 1 + (has("mind-over-matter") ? 1 : 0);
        repertoire.push(...castable("shadow-army", c, 10));
    }

    // Psi cantrips (and Parallel Breakthrough's from another mind), and the occult cantrips.
    const psi = psiCantrips(subclass, c, cr, level);
    if (has("parallel-breakthrough")) {
        const other = subclass === "the-silent-whisper" ? "the-distant-grasp" : "the-silent-whisper";
        psi.push(...psiCantrips(other, c, cr, 1).filter((a) => a.id.startsWith(other === "the-silent-whisper" ? "forbidden-thought" : "telekinetic-rend")));
    }
    const inMind = [...psi];
    psi.push(...substituteAmps(inMind, { feats, modifier: c.spellAttack, rank: cr }));
    // cantrip-expansion.json (2nd): two more, for the damage the first three lack.
    const occult = [...CANTRIPS.occult, ...(has("cantrip-expansion") ? ["void-warp", "phase-bolt"] : [])].filter((s) => !psi.some((a) => a.slug === s)).map((s) => spellAt(s, c, { rank: cr }));
    const occultism = skillModifier(c.attr.int, primarySkill(level), level);
    let actions = [...occult, ...psi, ...repertoire, ...featActions({ feats, level, occultism, slots, top })];

    // Unleashed variants of every damaging psychic spell: +2 × rank status to its initial damage (once per creature).
    const unleashedOf = (a) => {
        if (!a.spell || !Array.isArray(a.damage) || !a.damage.length || a.kind === "heal" || a.kind === "custom") return null;
        const r = a.rank ?? cr;
        const i = a.damage.findIndex((d) => !d.persistent);
        if (i < 0) return null;
        return { ...a, damage: a.damage.map((d, k) => (k === i ? { ...d, formula: `${d.formula}+${2 * r}` } : d)), unleashedOnly: true, name: `${a.name ?? a.id} [Unleashed]` };
    };
    actions = [...actions, ...actions.map(unleashedOf).filter(Boolean)];

    // Psyche actions (only while unleashed).
    const psyche = SUBCONSCIOUS[sub].psyche;
    if (psyche === "calculate-threats") {
        actions.push({ id: "calculate-threats", name: "Calculate Threats", kind: "buff", self: true, cost: 1, psycheAction: true, traits: ["concentrate", "psyche", "psychic"],
            effect: { slug: "calculate-threats", modifiers: [{ domains: ["ac", "reflex"], value: 2, type: "circumstance" }], duration: rounds(1) } });
    } else if (psyche === "fade-into-daydreams") {
        actions.push({ id: "fade-into-daydreams", name: "Fade into Daydreams", kind: "custom", cost: 1, psycheAction: true, traits: ["concentrate", "illusion", "psyche", "psychic"],
            candidates: (fight, actor) => (actor.effects.some((e) => e.slug === "fade-into-daydreams") ? [] : [{ targets: [actor] }]),
            score: (fight, actor) => 0.2 * pressureOn(fight, actor),
            run: (fight, actor) => addEffect(actor, { slug: "fade-into-daydreams", concealed: true, modifiers: [], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id) });
    } else if (psyche === "restore-the-mind") {
        actions.push({ id: "restore-the-mind", name: "Restore the Mind", kind: "custom", cost: 1, psycheAction: true, traits: ["concentrate", "healing", "psyche", "psychic"],
            candidates: (fight, actor) => alliesOf(fight, actor).filter((a) => !a.dead && a !== actor && a.hp < a.maxHp && distance(actor, a) <= 30 && !a.immuneTo.has(`restore:${actor.id}`)).map((a) => ({ targets: [a] })),
            score: (fight, actor, cand) => Math.min(2 + 2 * level, cand.targets[0].maxHp - cand.targets[0].hp) * (cand.targets[0].hp < 0.5 * cand.targets[0].maxHp ? 1 : 0.4),
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                t.immuneTo.add(`restore:${actor.id}`);
                heal(fight, actor, t, 2 + 2 * level, "restore-the-mind");
            } });
    }
    // feats/class/psychic/level-2/psi-burst.json: 1 action, once a round, 30 ft, ceil(level / 2)d4 bludgeoning, basic Reflex.
    if (has("psi-burst")) {
        actions.push({ id: "psi-burst", name: "Psi Burst", kind: "save", cost: 1, range: 30, dc: "spell", save: "reflex", basic: true, area: { type: "single" },
            damage: [{ formula: `${Math.ceil(level / 2)}d4`, type: "bludgeoning" }], traits: ["concentrate", "occult", "psyche", "psychic"], psycheAction: true, oncePerRound: true });
    }
    // feats/class/psychic/level-4/violent-unleash.json: 1 action right after Unleash Psyche; ceil(level / 2)d6 force in a
    // 20-ft emanation, basic Reflex (the back-line psychic catches what has reached it).
    if (has("violent-unleash")) {
        actions.push({ id: "violent-unleash", name: "Violent Unleash", kind: "save", cost: 1, dc: "spell", save: "reflex", basic: true, area: { type: "emanation", size: 20 },
            damage: [{ formula: `${Math.ceil(level / 2)}d6`, type: "force" }], traits: ["occult", "psychic"], afterUnleash: true });
    }
    // feats/class/psychic/level-12/psi-catastrophe.json: 2 actions, (level)d6 bludgeoning in a 20-ft emanation, basic Reflex;
    // the psyche subsides.
    if (has("psi-catastrophe")) {
        actions.push({ id: "psi-catastrophe", name: "Psi Catastrophe", kind: "save", cost: 2, dc: "spell", save: "reflex", basic: true, area: { type: "emanation", size: 20 },
            damage: [{ formula: `${level}d6`, type: "bludgeoning" }], traits: ["occult", "psyche", "psychic"], psycheAction: true, subsides: true });
    }
    // feats/class/psychic/level-8/brain-drain.json: 2 actions, 30 ft, Will; stupefied 1 for a minute and a Focus Point back on
    // a failure; once until the next Refocus (read as once an encounter).
    if (has("brain-drain")) {
        actions.push({ id: "brain-drain", name: "Brain Drain", kind: "save", cost: 2, range: 30, dc: "spell", save: "will", area: { type: "single" }, frequency: { per: "encounter", max: 1 },
            traits: ["concentrate", "mental", "psychic"], effects: { failure: [stupefied(1, ONE_MINUTE)], criticalFailure: [stupefied(1, ONE_MINUTE)] }, focusBack: true,
            worth: (fight, actor) => 0.5 * threatPerAction(fight, actor) });
    }
    // Emotional Surge (EA, 10th): 1 action, +2 status to attack rolls until the next turn — before a spell attack.
    if (has("emotional-surge")) {
        actions.push({ id: "emotional-surge", name: "Emotional Surge", kind: "custom", cost: 1, psycheAction: true, traits: ["concentrate", "emotion", "psychic"],
            candidates: (fight, actor, state) => ((state.actionsLeft ?? actor.actionsLeft) >= 3 && !actor.effects.some((e) => e.slug === "emotional-surge") && actor.spec.actions.some((a) => a.kind === "strike" && a.spell) ? [{ targets: [actor] }] : []),
            score: (fight, actor) => 0.1 * 2 * 2 * threatPerAction(fight, actor),
            run: (fight, actor) => addEffect(actor, { slug: "emotional-surge", modifiers: [{ domains: ["attack"], value: 2, type: "status" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id) });
    }
    // Unlimited Potential (20th): once a minute, a spell of 5th rank or lower with no duration costs no slot.
    if (has("unlimited-potential")) {
        for (const a of repertoire) {
            if (a.lasting || !a.resource?.slot || a.rank > 5 || a.resource.slot > 10) continue;
            actions.push({ ...a, id: "unlimited-potential", name: `${a.name ?? a.id} [Unlimited Potential]`, resource: undefined, frequency: { per: "encounter", max: 1 }, cost: (a.cost ?? 2) + 1 });
        }
    }
    actions = withShapes(actions, feats, { top });

    // Unleashed variants only while unleashed (and the plain ones not, where a variant exists); psyche actions only while
    // unleashed; Violent Unleash only in the turn the psyche was unleashed; Psi Burst once a round.
    const hasVariant = new Set(actions.filter((a) => a.unleashedOnly).map((a) => a.name.replace(" [Unleashed]", "")));
    const gate = (cand, { fight, actor, state }) => {
        const a = cand.action;
        // Imaginary Weapon is the one touch cantrip: its mind comes up to a foe only to use it this very turn.
        if (a.kind === "stride" && subclass === "the-tangible-dream") {
            const near = Math.min(...foesOf(fight, actor).filter(isUp).map((f) => distance(actor, f)));
            if (near <= 60 && !((state?.actionsLeft ?? actor.actionsLeft) >= 3 && near > 5 && near <= 30)) return 0;
        }
        const on = unleashed(fight, actor);
        if (a.unleashedOnly && !on) return 0;
        if (!a.unleashedOnly && on && hasVariant.has(a.name ?? a.id)) return 0;
        if (a.psycheAction && !on) return 0;
        if (a.afterUnleash && actor.memory.unleashRound !== fight.round) return 0;
        if (a.oncePerRound && actor.memory.burstRound === fight.round) return 0;
        // Foreseen Failure's second spell is a different one.
        if (actor.memory.seen?.round === fight.round && actor.memory.seen.id === a.id) return 0;
        return undefined;
    };
    const extraPlugin = {
        id: "psychic-extras",
        on: {
            // True Target: the first attack on the creature seen is rolled twice.
            rollRolled: ({ fight, roller, target, kind, rolled, owner }) => {
                const e = kind === "strike" && roller.effects.find((x) => x.sure && x.source === owner.id && x.sure === target?.id);
                if (!e) return;
                roller.effects = roller.effects.filter((x) => x !== e);
                rolled.die = Math.max(rolled.die, fight.rng.die(20));
            },
            actionEnd: ({ fight, actor, action, choice, owner }) => {
                if (actor !== owner) return;
                if (action.oncePerRound) owner.memory.burstRound = fight.round;
                if (action.focusBack && choice.targets.some((t) => t.effects.some((e) => e.slug === "stupefied" && e.source === owner.id))) owner.focus = Math.min(owner.focusMax, owner.focus + 1);
            },
        },
    };

    // An amped phase bolt makes its target off-guard against it: the attack is read 2 higher.
    actions = actions.map((a) => (a.offGuard && a.kind === "strike" ? { ...a, attack: a.attack + 2 } : a));
    // Strain Mind: one amp a day with no Focus Point, for 4 × rank Hit Points (read as one more Focus Point, its HP paid).
    const focus = Math.min(3, 2 + (level >= 5 ? 1 : 0)) + (has("strain-mind") ? 1 : 0);

    const slugs = [...classFeatureSlugs("psychic", level), subclass, sub, ...feats];
    const coverage = coverageOf(meta, slugs);
    return {
        id: seat, name: "Psychic", side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, spellDC: c.spellDC, classDC: c.classDC, attributes: c.attr,
        skills: { occultism },
        saveAdjustments: saveAdjustmentsAt("psychic", level),
        // Mental Buffer; Become Thought (20th): resistance 10 to physical damage, weakness 5 to mental.
        ...(has("mental-buffer") || has("become-thought") ? { iwr: {
            resistances: { ...(has("mental-buffer") ? { mental: Math.max(1, Math.floor(level / 2)) } : {}), ...(has("become-thought") ? { physical: 10 } : {}) },
            ...(has("become-thought") ? { weaknesses: { mental: 5 } } : {}),
        } } : {}),
        resources: { slots, focus },
        actions,
        policy: casterPolicy(gate),
        plugins: [casterPlugin({ feats, refill: has("amp-focus"), label: "psychic" }), psychicPlugin({ feats, level }), cantripPlugin({ mind: subclass, rank: cr, level, attack: c.spellAttack }), ...featPlugins({ feats, level, modifier: c.spellAttack, rank: cr }), extraPlugin],
        coverage,
        notes: { conscious: subclass, subconscious: sub, feats: [...feats] },
    };
}

/** The occult role table's line for a rank, in the mind's order of preference. */
function lineOf(prefer, r) {
    const row = TRADITIONS.occult[r] ?? {};
    const order = [row[prefer[0]]?.[0], row[prefer[1]]?.[0], row[prefer[0]]?.[1], row.buff?.[0], row.heal?.[0], row[prefer[1]]?.[1]];
    return [...new Set(order.filter(Boolean))];
}

