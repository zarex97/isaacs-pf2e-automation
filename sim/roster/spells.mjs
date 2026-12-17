/**
 * The control spells the Roster's casters hold (#209), written from their texts where the classes' own spell reading
 * (`castSpell`) finds no damage and no effect in the data. Each is `(rank) → action`, against the caster's spell DC.
 *
 * A condition its victim saves against again each round is an affliction of one stage (engine/affliction.mjs), put on
 * without a second first save (`sure`). Approximations are said beside each; a spell read as losing a turn to an order
 * (Suggestion, Command, Calm) is written as fleeing or stunned, the engine's own lost turns.
 */
import { bestWall } from "../classes/walls.mjs";
import { forceBarrage } from "../classes/wizard.mjs";
import { addEffect, has } from "../rules/conditions.mjs";
import { addObstacle } from "../engine/grid.mjs";
import { foesOf, isUp } from "../engine/state.mjs";
import { pressureOn } from "../policy/greedy.mjs";

const rounds = (turns, of) => ({ turns, phase: "start", ...(of ? { of } : {}) });
const cond = (slug, value = 1, turns = null, of) => ({ type: "condition", slug, value, ...(turns ? { duration: rounds(turns, of) } : {}) });
const MINUTE = 10;

/** A condition with a new save at each of the caster's turns; success ends it. */
const savedOff = (slug, conditions, { save = "will", maxRounds = MINUTE, stages = null, stage = 1 } = {}) => ({
    type: "affliction", sure: stage, affliction: { slug, name: slug, feature: slug, save, dc: "spell", maxRounds, traits: ["magical"], stages: stages ?? [{ conditions, rounds: 1 }] },
});

const CAST = ["concentrate", "manipulate"];
const mental = (...more) => [...CAST, "mental", ...more];
const control = (slug, name, { save = "will", range = 30, traits = CAST, area = { type: "single" }, incapacitation = false, effects, ...rest }) => (rank) => ({
    id: slug, name, kind: "save", cost: 2, rank, range, dc: "spell", save, basic: false, traits,
    area: typeof area === "function" ? area(rank) : area, ...(incapacitation ? { incapacitation: true } : {}), effects: typeof effects === "function" ? effects(rank) : effects, ...rest,
});
/** One target, or up to ten within 30 feet from a rank on. */
const tenFrom = (from) => (rank) => (rank >= from ? { type: "burst", size: 30, maxTargets: 10 } : { type: "single" });

/** A wall nobody passes, set where it costs the foes most (walls.mjs). It stands for the fight. */
const wall = (slug, name, length) => (rank) => ({
    id: slug, name, kind: "custom", cost: 3, rank, traits: CAST,
    candidates: (fight, actor) => { const w = (fight.obstacles ?? []).some((o) => o.owner === actor.id) ? null : bestWall(fight, actor, { length, range: 120 }); return w ? [{ targets: [], wall: w }] : []; },
    score: (fight, actor, cand) => cand.wall.worth,
    run: (fight, actor, choice) => { addObstacle(fight, { id: slug, owner: actor.id, kind: "wall", squares: choice.wall.squares }); },
});

export const ROSTER_SPELLS = {
    paralyze: control("paralyze", "Paralyze", { traits: mental("incapacitation"), incapacitation: true, area: tenFrom(7), effects: {
        success: [cond("stunned", 1)], failure: [cond("paralyzed", 1, 1)], criticalFailure: [savedOff("paralyze", [{ slug: "paralyzed" }], { maxRounds: 4 })] } }),
    confusion: control("confusion", "Confusion", { traits: mental("emotion"), area: tenFrom(8), effects: {
        success: [cond("stunned", 1)], failure: [savedOff("confusion", [{ slug: "confused" }])], criticalFailure: [cond("confused", 1, MINUTE)] } }),
    // A success loses the first action to confusion: stunned 1.
    "warp-mind": control("warp-mind", "Warp Mind", { traits: mental("emotion", "incapacitation"), range: 120, incapacitation: true, effects: {
        success: [cond("stunned", 1)], failure: [cond("confused", 1, MINUTE)], criticalFailure: [cond("confused", 1)] } }),
    // "Leave this place": what a creature in a fight suggests. One turn gone, as the order is soon against the target's interest.
    suggestion: control("suggestion", "Suggestion", { traits: mental("incapacitation", "linguistic"), incapacitation: true, area: tenFrom(8), effects: {
        failure: [cond("fleeing", 1, 1)], criticalFailure: [cond("fleeing", 1, 2)] } }),
    command: control("command", "Command", { traits: mental("auditory", "linguistic"), area: tenFrom(5), effects: {
        failure: [cond("stunned", 1)], criticalFailure: [cond("fleeing", 1, 1)] } }),
    // Asleep until something wakes it: read as a lost turn, prone from 4th rank.
    sleep: control("sleep", "Sleep", { traits: mental("incapacitation", "sleep"), incapacitation: true, area: { type: "burst", size: 5 }, affects: "all", effects: (rank) => ({
        failure: [cond("paralyzed", 1, 1), ...(rank >= 4 ? [cond("prone")] : [])], criticalFailure: [cond("paralyzed", 1, 2), ...(rank >= 4 ? [cond("prone")] : [])] }) }),
    // Its first degree costs reactions only.
    "laughing-fit": control("laughing-fit", "Laughing Fit", { traits: mental("emotion"), sustain: { max: MINUTE }, effects: {
        failure: [cond("slowed", 1)], criticalFailure: [cond("prone"), cond("stunned", 3), cond("slowed", 1)] } }),
    blindness: control("blindness", "Blindness", { save: "fortitude", traits: [...CAST, "incapacitation"], incapacitation: true, effects: {
        success: [cond("blinded", 1, 1, "target")], failure: [cond("blinded", 1, MINUTE)], criticalFailure: [cond("blinded")] } }),
    // Hostility toward the target ends a failure: a turn gone.
    calm: control("calm", "Calm", { traits: mental("emotion", "incapacitation"), range: 120, incapacitation: true, area: { type: "burst", size: 10 }, affects: "all", effects: {
        success: [{ type: "effect", effect: { slug: "calm", modifiers: [{ domains: ["attack"], value: -1, type: "status" }], duration: rounds(1) } }], failure: [cond("stunned", 3)], criticalFailure: [cond("stunned", 3)] } }),
    enfeeble: control("enfeeble", "Enfeeble", { save: "fortitude", effects: { success: [cond("enfeebled", 1, 1)], failure: [cond("enfeebled", 2, MINUTE)], criticalFailure: [cond("enfeebled", 3, MINUTE)] } }),
    stupefy: control("stupefy", "Stupefy", { traits: mental(), effects: { success: [cond("stupefied", 1, 1)], failure: [cond("stupefied", 2, MINUTE)], criticalFailure: [cond("stupefied", 3, MINUTE)] } }),
    "revealing-light": control("revealing-light", "Revealing Light", { save: "reflex", range: 120, area: { type: "burst", size: 10 }, affects: "all", effects: {
        success: [cond("dazzled", 1, 2)], failure: [cond("dazzled", 1, MINUTE)], criticalFailure: [cond("dazzled")] } }),
    // The fall as it is cast; the ground is not kept greased.
    grease: control("grease", "Grease", { save: "reflex", area: { type: "burst", size: 5, maxTargets: 4 }, affects: "all", effects: { failure: [cond("prone")], criticalFailure: [cond("prone")] } }),
    // Cast once, not grown by Sustaining.
    bane: control("bane", "Bane", { traits: mental("aura"), range: undefined, area: { type: "emanation", size: 10 }, affects: "enemies", effects: (() => {
        const doubt = [{ type: "effect", effect: { slug: "bane", modifiers: [{ domains: ["attack"], value: -1, type: "status" }], duration: rounds(MINUTE) } }];
        return { failure: doubt, criticalFailure: doubt };
    })() }),
    // An animal's body with its own mind: no turn until a Will save takes it back.
    "cursed-metamorphosis": control("cursed-metamorphosis", "Cursed Metamorphosis", { save: "fortitude", traits: [...CAST, "curse", "incapacitation", "polymorph"], incapacitation: true, effects: {
        success: [cond("sickened", 1)], failure: [savedOff("cursed-metamorphosis", [{ slug: "paralyzed" }])], criticalFailure: [cond("petrified")] } }),
    // Controlled: it fights whoever is near, its friends as well, until a save.
    dominate: control("dominate", "Dominate", { traits: mental("incapacitation"), incapacitation: true, effects: {
        success: [cond("stunned", 1)], failure: [savedOff("dominate", [{ slug: "confused" }])], criticalFailure: [cond("confused", 1, MINUTE)] } }),
    petrify: control("petrify", "Petrify", { save: "fortitude", range: 120, traits: [...CAST, "earth"], effects: (() => {
        const stone = (stage) => savedOff("petrify", null, { save: "fortitude", stage, stages: [{ conditions: [{ slug: "slowed", value: 1 }] }, { conditions: [{ slug: "slowed", value: 2 }] }, { conditions: [{ slug: "petrified" }], rounds: 1000 }] });
        return { success: [cond("slowed", 1, 1)], failure: [stone(1)], criticalFailure: [stone(2)] };
    })() }),
    // The cloud's first breath; who stays in it is not read.
    "stinking-cloud": control("stinking-cloud", "Stinking Cloud", { save: "fortitude", range: 120, traits: [...CAST, "poison"], area: { type: "burst", size: 20 }, affects: "all", effects: {
        success: [cond("sickened", 1)], failure: [cond("sickened", 1), cond("slowed", 1, 2)], criticalFailure: [cond("sickened", 2), cond("slowed", 1, 2)] } }),
    // Tribute is an action a turn.
    "overwhelming-presence": control("overwhelming-presence", "Overwhelming Presence", { traits: mental("auditory", "incapacitation", "visual"), range: undefined, incapacitation: true, area: { type: "emanation", size: 40 }, affects: "enemies", effects: {
        success: [cond("slowed", 1, 2)], failure: [cond("slowed", 1, 6)], criticalFailure: [cond("slowed", 2, MINUTE)] } }),
    hypnotize: control("hypnotize", "Hypnotize", { range: 120, traits: ["illusion", "manipulate", "visual"], area: { type: "burst", size: 10 }, affects: "all", effects: {
        criticalSuccess: [cond("dazzled", 1, 1)], success: [cond("dazzled", 1, 1)], failure: [cond("dazzled", 1, 1), cond("fascinated", 1, 1)], criticalFailure: [cond("dazzled", 1, 1), cond("fascinated", 1, 1)] } }),
    "vibrant-pattern": control("vibrant-pattern", "Vibrant Pattern", { range: 120, traits: ["illusion", "incapacitation", "manipulate", "visual"], incapacitation: true, area: { type: "burst", size: 10 }, affects: "all", effects: {
        criticalSuccess: [cond("dazzled", 1, 1)], success: [cond("dazzled", 1, 1)], failure: [savedOff("vibrant-pattern", [{ slug: "blinded" }])], criticalFailure: [cond("blinded", 1, MINUTE)] } }),
    // Rolling twice and keeping the worse is about −5 on one roll: −2 over a round's attacks, −5 when it is all of them.
    "ill-omen": control("ill-omen", "Ill Omen", { traits: [...CAST, "curse", "misfortune"], effects: (() => {
        const luck = (value) => [{ type: "effect", effect: { slug: "ill-omen", modifiers: [{ domains: ["attack", "skill"], value, type: "untyped" }], duration: rounds(1) } }];
        return { failure: luck(-2), criticalFailure: luck(-5) };
    })() }),
    "never-mind": control("never-mind", "Never Mind", { traits: mental("curse", "incapacitation"), incapacitation: true, effects: {
        success: [cond("stupefied", 2, 1)], failure: [cond("stupefied", 4)], criticalFailure: [cond("stupefied", 4)] } }),
    "mariners-curse": control("mariners-curse", "Mariner's Curse", { range: 5, traits: [...CAST, "curse"], effects: { success: [cond("sickened", 1)], failure: [cond("sickened", 1)], criticalFailure: [cond("sickened", 2)] } }),
    "wall-of-force": wall("wall-of-force", "Wall of Force", 50),
    "wall-of-stone": wall("wall-of-stone", "Wall of Stone", 60),
    "wall-of-ice": wall("wall-of-ice", "Wall of Ice", 60),
    // From 4th rank it outlasts what its bearer does (spells/rank-2/invisibility.json); below, the first blow ends it, and it is Inert.
    invisibility: (rank) => (rank < 4 ? null : {
        id: "invisibility", name: "Invisibility", kind: "custom", cost: 2, rank, traits: [...CAST, "illusion"],
        candidates: (fight, actor) => (actor.effects.some((e) => e.hidden) || !foesOf(fight, actor).some(isUp) ? [] : [{ targets: [actor] }]),
        // Half of what is aimed at it misses, over about two rounds.
        score: (fight, actor) => pressureOn(fight, actor) * 0.9,
        run: (fight, actor) => addEffect(actor, { slug: "invisible", feature: "invisibility", hidden: true, holdsAfterStrike: true, from: new Set(foesOf(fight, actor).filter((f) => !has(f, "blinded")).map((f) => f.id)), modifiers: [], expiry: { of: actor.id, phase: "start", turns: MINUTE } }, actor.id),
    }),
};

/** Spells with more than one action to offer: force barrage's one, two or three. */
export const SEVERAL = { "force-barrage": (rank, opts) => forceBarrage(rank, opts) };

/** Spells that change nothing in a fight here, whatever their text rolls: a hostile act ends them, or they work on another day, place or plane. */
export const IDLE_SPELLS = new Set([
    "banishment", "bind-soul", "charm", "cleanse-affliction", "comprehend-language", "control-water", "detect-alignment", "dimensional-anchor", "earthbind", "enthrall", "entangling-flora",
    "gaseous-form", "hallucination", "hallucinatory-terrain", "magic-aura", "maze", "meld-into-stone", "mind-probe", "mind-reading", "nightmare", "nondetection", "outcasts-curse", "paranoia", "pass-without-trace",
    "planar-tether", "plane-shift", "raise-dead", "remove-curse", "remove-disease", "restoration", "rewrite-memory", "ring-of-truth", "scrying", "shape-stone", "spellwrack", "stabilize",
    "stone-tell", "subconscious-suggestion", "talking-corpse", "tree-shape", "truespeech", "unseen-servant", "wind-walk", "zone-of-truth", "regenerate", "prying-eye", "discern-location", "know-direction", "passwall", "continual-flame", "glyph-of-warding",
]);

/** More of the Bestiaries' old names. */
export const OLD_NAMES = {
    "baleful-polymorph": "cursed-metamorphosis", "feeblemind": "never-mind", "entangle": "entangling-flora", "flesh-to-stone": "petrify", "hypnotic-pattern": "hypnotize",
    "calm-emotions": "calm", "cloudkill": "toxic-cloud", "finger-of-death": "execute", "power-word-kill": "execute", "vampiric-touch": "vampiric-feast", "wail-of-the-banshee": "wails-of-the-damned",
    "meteor-swarm": "falling-stars", "cone-of-cold": "howling-blizzard", "horrid-wilting": "desiccate", "phantasmal-killer": "vision-of-death", "weird": "phantasmagoria", "crushing-despair": "wave-of-despair",
    "web": "entangling-flora", "speak-with-dead": "talking-corpse", "discern-lies": "ring-of-truth", "modify-memory": "rewrite-memory", "dimensional-lock": "dimensional-anchor", "hideous-laughter": "laughing-fit", "stoneskin": "mountain-resilience",
};
