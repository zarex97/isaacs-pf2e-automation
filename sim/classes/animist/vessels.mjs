/**
 * The vessel spells beside the first three (`spells/focus/*.json`), and the apparition spells their apparitions brought with them
 * (`spells/spells/**`), written from the texts (#162).
 *
 *   MORE_VESSELS          name → (K, rank, app, circle) → its actions, through animist.mjs's own `vessel`
 *   MORE_SPELLS           slug → (c, rank, slot) → one action
 *   vesselPlugin(K, cfg)  what the standing ones do: auras, mirrors, the stored reaction, the bad luck an omen or a whisper leaves
 *
 * `K`: { vessel, stateOf }.
 */
import { addEffect, has } from "../../rules/conditions.mjs";
import { CRITICAL_FAILURE, FAILURE, SUCCESS } from "../../rules/degree.mjs";
import { checkAction, dealDamage, saveAction } from "../../engine/actions.mjs";
import { saveEV } from "../../engine/ev.mjs";
import { retreat } from "../../engine/grid.mjs";
import { rollFormula } from "../../rules/dice.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp } from "../../engine/state.mjs";
import { effectValue, pressureOn, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { ONE_MINUTE, cond, stupefied } from "../wizard.mjs";

const near = (fight, c, feet) => foesOf(fight, c).filter((f) => isUp(f) && distance(c, f) <= feet);
const self = (actor) => [{ targets: [actor] }];
const running = (actor, id) => actor.sustaining.some((e) => e.action.feature === id);
const saving = (id, save, rank, o = {}) => ({ id, feature: id, kind: "save", dc: "spell", save, rank, apparition: true, area: { type: "single" }, ...o });

/* ------------------------------------------------------------------------------------------------ */
/*  Vessel spells                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

/** crown-of-prophets.json: Toxic Prophecy at a creature within 15 feet that hurt the animist since its last turn ended. (Its fangs are no better than a club.) */
function crownOfProphets(K, rank, app, circle) {
    const spit = saving("crown-of-prophets", "fortitude", rank, { basic: true, damage: [{ formula: `${rank + 1}d4`, type: "poison" }], traits: ["poison"] });
    const marked = (fight, actor) => near(fight, actor, 15).filter((f) => K.stateOf(actor).hurtBy?.has(f.id));
    return K.vessel("crown-of-prophets", "Crown of Prophets", {
        rank, app, circle, traits: ["morph"],
        candidates: (fight, actor) => marked(fight, actor).map((f) => ({ targets: [f] })),
        worth: (fight, actor, cand, state) => scoreOf(fight, actor, { action: spit, targets: cand.targets }, state),
        pulse: (fight, actor, choice) => saveAction(fight, actor, { action: spit, targets: choice.targets.filter(isUp) }),
    });
}

/** devouring-dark-form.json: tentacles with 10 feet of reach; a Grapple as it is Sustained (and as a Strike, for an animist that fights). */
function devouringDarkForm(K, rank, app, circle) {
    const hold = { turns: 2, phase: "end", of: "actor" };
    const grapple = { id: "devouring-grapple", name: "Grapple (tentacle)", feature: "devouring-dark-form", kind: "check", skill: "athletics", against: "fortitude", cost: 1, reach: 10, traits: ["attack"],
        effects: { criticalSuccess: [{ type: "condition", slug: "restrained", duration: hold }], success: [{ type: "condition", slug: "grabbed", duration: hold }] } };
    return K.vessel("devouring-dark-form", "Devouring Dark Form", {
        rank, app, circle, traits: ["morph"],
        candidates: (fight, actor) => near(fight, actor, 10).filter((f) => !has(f, "grabbed") && !has(f, "restrained")).map((f) => ({ targets: [f] })),
        // Nothing as it is cast but the limbs: the Grapple comes with the Sustain.
        worth: (fight, actor, cand, state) => 0.3 * scoreOf(fight, actor, { action: grapple, targets: cand.targets }, state),
        pulse: (fight, actor, choice) => { if (running(actor, "devouring-dark-form") && isUp(choice.targets[0])) checkAction(fight, actor, { action: grapple, targets: choice.targets }); },
    });
}

/** store-time.json: a bonus reaction for the animist's own reactions, as it is cast and each time it is Sustained. */
function storeTime(K, rank, app, circle) {
    const useful = (actor) => ["blazing-spirit", "whispers-of-warning"].filter((f) => actor.spec.notes?.feats?.includes(f));
    return K.vessel("store-time", "Store Time", {
        rank, app, circle, traits: [],
        candidates: (fight, actor) => (useful(actor).length > 1 && pressureOn(fight, actor) > 0 ? self(actor) : []),
        worth: (fight, actor) => 0.1 * pressureOn(fight, actor),
        pulse: (fight, actor) => { K.stateOf(actor).stored = true; },
    });
}

/** discomfiting-whispers.json: a 5-foot aura: Will at a turn's start, or the first attack roll is the worse of two and a miss hurts. (The plugin.) */
function discomfitingWhispers(K, rank, app, circle) {
    return K.vessel("discomfiting-whispers", "Discomfiting Whispers", {
        rank, app, circle, traits: ["aura", "misfortune", "void"],
        candidates: (fight, actor) => (near(fight, actor, 5).length ? self(actor) : []),
        worth: (fight, actor) => near(fight, actor, 5).reduce((s, f) => s + 0.3 * threatPerAction(fight, f), 0),
        pulse: () => {},
    });
}

/** gift-of-the-anemos.json: a 10-foot aura that trips up who misses badly (the plugin); a Shove by spell attack as it is cast and Sustained. */
function giftOfTheAnemos(K, rank, app, circle) {
    const shove = { id: "anemos-shove", name: "Shove (winds)", feature: "gift-of-the-anemos", kind: "check", skill: "anemos", against: "fortitude", cost: 1, reach: 10, traits: ["attack"],
        effects: { criticalSuccess: [{ type: "push", feet: 10 }], success: [{ type: "push", feet: 5 }], criticalFailure: [{ type: "condition", slug: "prone", self: true }] } };
    return K.vessel("gift-of-the-anemos", "Gift of the Anemos", {
        rank, app, circle, traits: ["air", "aura"],
        candidates: (fight, actor) => near(fight, actor, 10).map((f) => ({ targets: [f] })),
        // A foe pushed off the animist spends an action coming back.
        worth: (fight, actor, cand, state) => scoreOf(fight, actor, { action: shove, targets: cand.targets }, state) + (distance(actor, cand.targets[0]) <= 5 ? 0.4 * threatPerAction(fight, cand.targets[0]) : 0),
        pulse: (fight, actor, choice) => { if (isUp(choice.targets[0])) checkAction(fight, actor, { action: shove, targets: choice.targets }); },
    });
}

/** nymphs-grace.json: a 10-foot aura: Will (incapacitation) as a foe comes in or starts its turn there, or confused for a round. (The plugin.) */
function nymphsGrace(K, rank, app, circle) {
    return K.vessel("nymphs-grace", "Nymph's Grace", {
        rank, app, circle, traits: ["aura", "emotion", "incapacitation", "mental", "visual"],
        candidates: (fight, actor) => (near(fight, actor, 35).length ? self(actor) : []),
        // At each foe's own odds: it seldom takes hold of one above the animist's level (incapacitation).
        worth: (fight, actor) => near(fight, actor, 10).reduce((s, f) => { const { p } = saveEV(fight, actor, { kind: "save", dc: "spell", save: "will", incapacitation: true, rank, traits: ["emotion", "mental", "visual"] }, f); return s + (p[0] + p[1]) * effectValue(fight, actor, f, { type: "condition", slug: "confused", value: 1 }); }, 0) + near(fight, actor, 35).length * 0.1 * pressureOn(fight, actor),
        pulse: () => {},
    });
}

/** river-carving-mountains.json: lesser cover against ranged attacks, 10 feet of Speed, and a Stride as it is cast and Sustained: here, away from whoever presses the animist. */
function riverCarvingMountains(K, rank, app, circle) {
    const shooters = (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && f.spec.actions.some((a) => a.kind === "strike" && isRanged(a)));
    return K.vessel("river-carving-mountains", "River Carving Mountains", {
        rank, app, circle, traits: ["water"],
        candidates: (fight, actor) => (near(fight, actor, 5).length || shooters(fight, actor).length ? self(actor) : []),
        worth: (fight, actor) => 0.05 * pressureOn(fight, actor) * Math.min(1, shooters(fight, actor).length) + near(fight, actor, 5).reduce((s, f) => s + 0.5 * threatPerAction(fight, f), 0),
        pulse: (fight, actor) => {
            const by = near(fight, actor, 5)[0];
            if (by && !["grabbed", "restrained", "immobilized"].some((s) => has(actor, s))) retreat(fight, actor, by, (actor.spec.speed ?? 25) + 10);
        },
    });
}

/** tricksters-mirrors.json: a mirror as it is cast and one more each Sustain, to three; a blow that would land may find one instead, and a near one that breaks it cuts back. (The plugin.) */
function trickstersMirrors(K, rank, app, circle) {
    return K.vessel("tricksters-mirrors", "Trickster's Mirrors", {
        rank, app, circle, traits: ["illusion", "mental", "visual"],
        candidates: (fight, actor) => (pressureOn(fight, actor) > 0 && (K.stateOf(actor).mirrors ?? 0) < 3 ? self(actor) : []),
        worth: (fight, actor) => 0.2 * pressureOn(fight, actor),
        pulse: (fight, actor) => { const m = K.stateOf(actor); m.mirrors = running(actor, "tricksters-mirrors") ? Math.min(3, (m.mirrors ?? 0) + 1) : 1; },
    });
}

export const MORE_VESSELS = {
    "crown-of-prophets": crownOfProphets, "devouring-dark-form": devouringDarkForm, "store-time": storeTime, "discomfiting-whispers": discomfitingWhispers,
    "gift-of-the-anemos": giftOfTheAnemos, "nymphs-grace": nymphsGrace, "river-carving-mountains": riverCarvingMountains, "tricksters-mirrors": trickstersMirrors,
};

/* ------------------------------------------------------------------------------------------------ */
/*  Apparition spells                                                                                */
/* ------------------------------------------------------------------------------------------------ */

const spell = (id, name, rank, slot, o) => ({ id, name, feature: id, slug: id, rank, spell: true, apparition: true, lasting: true, resource: { slot }, kind: "save", cost: 2, range: 30, dc: "spell", save: "will", basic: false, area: { type: "single" }, traits: ["concentrate", "manipulate", "mental"], ...o });
const incapacitating = { incapacitation: true };
const confused = (turns) => cond("confused", 1, turns);
const omen = (left) => ({ type: "effect", effect: { slug: "jinx", jinx: left, modifiers: [], duration: { turns: 1, phase: "start" } } });

export const MORE_SPELLS = {
    // rank-1/ill-omen.json: the first attack roll in the round, or all of them, the worse of two.
    "ill-omen": (c, r, slot) => spell("ill-omen", "Ill Omen", r, slot, { traits: ["concentrate", "curse", "manipulate", "misfortune"], effects: { failure: [omen(1)], criticalFailure: [omen(9)] },
        worth: (fight, actor, cand) => cand.targets.reduce((s, t) => s + 0.25 * threatPerAction(fight, t), 0) }),
    // rank-2/laughing-fit.json, Sustained: slowed 1 (and no reactions); a critical failure loses the turn first.
    "laughing-fit": (c, r, slot) => spell("laughing-fit", "Laughing Fit", r, slot, { sustain: { max: ONE_MINUTE }, effects: { failure: [cond("slowed", 1, ONE_MINUTE)], criticalFailure: [cond("prone"), cond("stunned", 3), cond("slowed", 1, ONE_MINUTE)] } }),
    // rank-2/stupefy.json.
    stupefy: (c, r, slot) => spell("stupefy", "Stupefy", r, slot, { effects: { success: [stupefied(1, 1)], failure: [stupefied(2, ONE_MINUTE)], criticalFailure: [stupefied(3, ONE_MINUTE)] } }),
    // rank-4/bestial-curse.json, touch.
    "bestial-curse": (c, r, slot) => spell("bestial-curse", "Bestial Curse", r, slot, { range: 5, save: "fortitude", traits: ["concentrate", "curse", "manipulate", "polymorph"], effects: { success: [cond("clumsy", 1, 1)], failure: [cond("clumsy", 1, ONE_MINUTE)], criticalFailure: [cond("clumsy", 1, ONE_MINUTE)] } }),
    // rank-4/confusion.json: a save each turn ends it on a failure: read as two turns. From 8th rank, up to ten creatures.
    confusion: (c, r, slot) => spell("confusion", "Confusion", r, slot, { ...(r >= 8 ? { area: { type: "burst", size: 30, maxTargets: 10 } } : {}), effects: { success: [cond("stunned", 1)], failure: [confused(2)], criticalFailure: [confused(ONE_MINUTE)] } }),
    // rank-4/suggestion.json, incapacitation: what it is told to do takes its turn.
    suggestion: (c, r, slot) => spell("suggestion", "Suggestion", r, slot, { ...incapacitating, ...(r >= 8 ? { area: { type: "burst", size: 30, maxTargets: 10 } } : {}), effects: { failure: [cond("stunned", 3)], criticalFailure: [cond("stunned", 3)] } }),
    // rank-6/dominate.json, incapacitation: its turns turned on its own side: read as confused, two turns on a failure.
    dominate: (c, r, slot) => spell("dominate", "Dominate", r, slot, { ...incapacitating, effects: { success: [cond("stunned", 1)], failure: [confused(2)], criticalFailure: [confused(ONE_MINUTE)] } }),
    // rank-6/vibrant-pattern.json, a 10-foot burst within 120 feet, incapacitation.
    "vibrant-pattern": (c, r, slot) => spell("vibrant-pattern", "Vibrant Pattern", r, slot, { ...incapacitating, range: 120, area: { type: "burst", size: 10 }, affects: "all", traits: ["illusion", "incapacitation", "manipulate", "visual"],
        effects: { success: [cond("dazzled", 1, 1)], failure: [cond("blinded", 1, 2)], criticalFailure: [cond("blinded", 1, ONE_MINUTE)] } }),
    // rank-7/vacuum.json, a 15-foot emanation, incapacitation: breath stolen.
    vacuum: (c, r, slot) => spell("vacuum", "Vacuum", r, slot, { ...incapacitating, save: "fortitude", range: 0, area: { type: "emanation", size: 15 }, affects: "all", traits: ["air", "concentrate", "incapacitation", "manipulate"], effects: { failure: [cond("stunned", 1)], criticalFailure: [cond("stunned", 3)] } }),
    // rank-7/warp-mind.json, 120 feet, incapacitation: the first action of its next turn on a success.
    "warp-mind": (c, r, slot) => spell("warp-mind", "Warp Mind", r, slot, { ...incapacitating, range: 120, oncePerTarget: true, effects: { success: [cond("stunned", 1)], failure: [confused(ONE_MINUTE)], criticalFailure: [confused(ONE_MINUTE)] } }),
    // rank-8/uncontrollable-dance.json, touch, incapacitation: off-guard, and one action, two or all of them spent dancing.
    "uncontrollable-dance": (c, r, slot) => spell("uncontrollable-dance", "Uncontrollable Dance", r, slot, { ...incapacitating, range: 5, effects: {
        success: [cond("slowed", 1, 3), cond("off-guard", 1, 3)], failure: [cond("slowed", 2, ONE_MINUTE), cond("off-guard", 1, ONE_MINUTE)], criticalFailure: [cond("slowed", 3, ONE_MINUTE), cond("off-guard", 1, ONE_MINUTE)] } }),
    // rank-7/mask-of-terror.json, 30 feet, a minute: whoever acts against its bearer saves first, or is frightened 2 (the plugin). Five creatures from 8th rank.
    "mask-of-terror": (c, r, slot) => ({
        ...spell("mask-of-terror", "Mask of Terror", r, slot, { traits: ["concentrate", "emotion", "fear", "illusion", "manipulate", "mental", "visual"] }), kind: "custom", save: undefined, area: undefined,
        candidates: (fight, actor) => {
            const open = alliesOf(fight, actor).filter((a) => isUp(a) && distance(actor, a) <= 30 && pressureOn(fight, a) > 0 && !a.effects.some((e) => e.slug === "mask-of-terror")).sort((a, b) => pressureOn(fight, b) - pressureOn(fight, a));
            return open.length ? [{ targets: open.slice(0, r >= 8 ? 5 : 1) }] : [];
        },
        score: (fight, actor, cand) => Math.min(foesOf(fight, actor).filter(isUp).length, 2 * cand.targets.length) * 0.9 * Math.max(0, ...foesOf(fight, actor).filter(isUp).map((f) => effectValue(fight, actor, f, { type: "condition", slug: "frightened", value: 2 }))) * 0.6,
        run: (fight, actor, choice) => { for (const t of choice.targets) addEffect(t, { slug: "mask-of-terror", feature: "mask-of-terror", modifiers: [], expiry: { of: actor.id, phase: "start", turns: ONE_MINUTE } }, actor.id); },
    }),
};

/* ------------------------------------------------------------------------------------------------ */
/*  What stands                                                                                      */
/* ------------------------------------------------------------------------------------------------ */

export function vesselPlugin(K, cfg) {
    const rank = cfg.cantripRank;
    const whisper = saving("discomfiting-whispers", "will", rank, { effects: {} });
    const grace = saving("nymphs-grace", "will", rank, { incapacitation: true, effects: { failure: [confused(1)], criticalFailure: [confused(1)] }, traits: ["emotion", "mental", "visual"] });
    const shards = saving("tricksters-mirrors", "will", rank, { basic: true, damage: [{ formula: `${rank}d4`, type: "mental" }], traits: ["mental"] });
    const gust = saving("gift-of-the-anemos", "reflex", rank, { effects: Object.fromEntries(["failure", "criticalFailure"].map((d) => [d, [{ type: "condition", slug: "off-guard", duration: { turns: 2, phase: "end" } }]])) });
    const terror = saving("mask-of-terror", "will", Math.max(7, rank), { traits: ["emotion", "fear", "mental"], effects: { failure: [cond("frightened", 2)], criticalFailure: [cond("frightened", 2)] } });
    /** Nymph's Grace on a foe in the aura, once a round. */
    const bewilder = (fight, owner, f) => {
        const m = K.stateOf(owner);
        if (!running(owner, "nymphs-grace") || !isUp(f) || f.side === owner.side || distance(owner, f) > 10 || has(f, "confused") || m.graced?.get(f.id) === fight.round) return;
        (m.graced ??= new Map()).set(f.id, fight.round);
        saveAction(fight, owner, { action: grace, targets: [f] });
    };
    const shatter = (fight, owner, by) => {
        const m = K.stateOf(owner);
        m.mirrors -= 1;
        if (by && distance(owner, by) <= 5) m.cut = by;
    };
    return {
        id: "animist-vessels",
        on: {
            encounterStart: ({ owner }) => Object.assign(K.stateOf(owner), { hurtBy: new Set(), stored: false, mirrors: 0, graced: new Map(), cut: null, masked: new Map() }),
            turnStart: ({ fight, owner, actor }) => {
                if (actor === owner || !isUp(actor) || !isUp(owner)) return;
                bewilder(fight, owner, actor);
                if (running(owner, "discomfiting-whispers") && distance(owner, actor) <= 5) {
                    const [r] = saveAction(fight, owner, { action: whisper, targets: [actor] });
                    if (r && r.degree <= FAILURE) addEffect(actor, { slug: "jinx", jinx: 1, spite: `${1 + Math.floor((rank - 1) / 2)}d6`, feature: "discomfiting-whispers", modifiers: [], expiry: { of: actor.id, phase: "end", turns: 1 } }, owner.id);
                }
            },
            moved: ({ fight, owner, actor }) => { if (actor !== owner) bewilder(fight, owner, actor); },
            turnEnd: ({ owner, actor }) => { if (actor === owner) K.stateOf(owner).hurtBy = new Set(); },
            sustainEnded: ({ owner, actor, entry }) => { if (actor === owner && entry.action.feature === "tricksters-mirrors") K.stateOf(owner).mirrors = 0; },
            actionStart: ({ fight, owner, actor, choice, action }) => {
                if (actor.side === owner.side || !isUp(actor)) return;
                // Lesser cover in the river: +1 circumstance to AC against a ranged attack.
                if (running(owner, "river-carving-mountains") && action.kind === "strike" && isRanged(action) && choice?.targets?.[0] === owner) addEffect(owner, { slug: "river-cover", feature: "river-carving-mountains", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }] }, owner.id);
                // Mask of Terror: before a hostile act against its bearer; then none until the end of its next turn.
                const m = K.stateOf(owner);
                if (!(choice?.targets ?? []).some((t) => t?.effects?.some((e) => e.slug === "mask-of-terror" && e.source === owner.id)) || (m.masked.get(actor.id) ?? -9) >= fight.round - 1) return;
                m.masked.set(actor.id, fight.round);
                saveAction(fight, owner, { action: terror, targets: [actor] });
            },
            actionEnd: ({ fight, owner, actor }) => {
                const m = K.stateOf(owner);
                owner.effects = owner.effects.filter((e) => e.slug !== "river-cover");
                // Store Time: the reaction spent is the stored one.
                if (m.stored && owner.reactionUsed) { m.stored = false; owner.reactionUsed = false; }
                if (actor !== owner && m.cut) {
                    const by = m.cut;
                    m.cut = null;
                    if (isUp(by)) saveAction(fight, owner, { action: shards, targets: [by] });
                }
            },
            rollRolled: ({ fight, owner, actor, rolled, kind, target, degreeAt }) => {
                if (kind !== "strike") return;
                const jinx = actor.effects.find((e) => e.slug === "jinx" && e.source === owner.id);
                if (jinx) {
                    rolled.die = Math.min(rolled.die, fight.rng.die(20));
                    if (jinx.spite) K.stateOf(owner).spited = { id: actor.id, formula: jinx.spite };
                    if (--jinx.jinx <= 0) actor.effects = actor.effects.filter((e) => e !== jinx);
                }
                const m = K.stateOf(owner);
                if (target !== owner || actor.side === owner.side || !(m.mirrors > 0)) return;
                const degree = degreeAt(rolled.die);
                if (degree === FAILURE) shatter(fight, owner, actor);
                // One mirror: an even chance; two: a third finds the animist; three: a quarter.
                else if (degree >= SUCCESS && fight.rng.next() * (m.mirrors + 1) >= 1) {
                    shatter(fight, owner, actor);
                    while (rolled.die > 1 && degreeAt(rolled.die) > FAILURE) rolled.die -= 1;
                }
            },
            strike: ({ fight, owner, actor, target, degree }) => {
                const m = K.stateOf(owner);
                if (m.spited?.id === actor.id) {
                    const { formula } = m.spited;
                    m.spited = null;
                    if (degree <= FAILURE && isUp(actor)) dealDamage(fight, { actor: owner, target: actor, byType: new Map([["void", rollFormula(formula, fight.rng)]]), feature: "discomfiting-whispers" });
                }
                if (degree === CRITICAL_FAILURE && target === owner && actor.side !== owner.side && isUp(actor) && running(owner, "gift-of-the-anemos") && distance(owner, actor) <= 10) saveAction(fight, owner, { action: gust, targets: [actor] });
            },
            damage: ({ owner, actor, target }) => { if (target === owner && actor && actor.side !== owner.side) K.stateOf(owner).hurtBy?.add(actor.id); },
        },
    };
}
