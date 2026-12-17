/**
 * The Bard's feats beside the first ones written: each read from `packs/pf2e/feats/class/bard/**` and the compositions they teach
 * (`spells/focus/*.json`).
 *
 *   extraCompositions(cfg)      composition cantrips: Song of Strength, Triple Time, House of Imaginary Walls
 *   extraActions(K, cfg, c)     Symphony of the Unfettered Heart, Pied Piping, Musical Summons, and the focus spells they add
 *   extraPlugin(K, cfg)         the reactions
 *
 * `K`: { underMine(fight, owner, ally), sings(fight, owner), endMine(fight, owner), anthem(fight, owner, feature), worth(fight, owner) }:
 * whether an ally is under one of the bard's compositions, whether any runs, how they end, a free Courageous Anthem and what it is worth.
 */
import { addCondition, addEffect, has } from "../../rules/conditions.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../../rules/degree.mjs";
import { DOMAINS } from "../../rules/modifiers.mjs";
import { dealDamage, flankers, strike } from "../../engine/actions.mjs";
import { saveEV } from "../../engine/ev.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp } from "../../engine/state.mjs";
import { effectValue, threatPerAction } from "../../policy/greedy.mjs";
import { rollCheck } from "../paizo.mjs";
import { counteractAilment, liftChance, patientsOf } from "../removal.mjs";
import { summonPlugin, summonSpell, sustainSummon } from "../summons.mjs";
import { addObstacle, bestWall, removeObstacles } from "../walls.mjs";

const TRAITS = ["bard", "cantrip", "composition", "concentrate", "emotion", "mental"];
const WELL_VERSED = ["auditory", "illusion", "linguistic", "sonic", "visual"];
/** GM Core's DCs by level; a very hard one is 5 more. */
const LEVEL_DC = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
const round = { turns: 1, phase: "start" };
const react = (owner) => {
    if (owner.reactionUsed || !isUp(owner)) return false;
    owner.reactionUsed = true;
    return true;
};

export function extraCompositions({ has: took, rank }) {
    const out = [];
    if (took("song-of-strength")) {
        // song-of-strength.json: +1 status to the party's Athletics checks. (Its bonus to DCs against Athletics is not read.)
        out.push({ id: "song-of-strength", name: "Song of Strength", kind: "buff", cost: 1, radius: 60, rank, composition: true, traits: TRAITS, effect: { slug: "song-of-strength", modifiers: [{ domains: ["skill:athletics"], value: 1, type: "status" }], duration: round } });
    }
    if (took("triple-time")) {
        // triple-time.json: +10 feet to everyone's Speed for a round: for who could not otherwise close.
        const late = (fight, owner) => alliesOf(fight, owner).filter((a) => isUp(a) && a.spec.actions.some((x) => x.kind === "strike" && !isRanged(x))).filter((a) => {
            const d = Math.min(...foesOf(fight, a).filter(isUp).map((f) => distance(a, f)));
            const speed = a.spec.speed ?? 25;
            return d > 5 && Math.ceil((d - 5) / speed) > Math.ceil((d - 5) / (speed + 10));
        });
        out.push({
            id: "triple-time", name: "Triple Time", kind: "custom", cost: 1, rank, composition: true, traits: [...TRAITS, "manipulate"], feature: "triple-time",
            candidates: (fight, owner) => (late(fight, owner).length ? [{ targets: alliesOf(fight, owner).filter((a) => isUp(a) && distance(owner, a) <= 60) }] : []),
            score: (fight, owner) => late(fight, owner).reduce((s, a) => s + 0.8 * threatPerAction(fight, a), 0),
            run: (fight, owner, choice) => { for (const a of choice.targets) addEffect(a, { slug: "triple-time", feature: "triple-time", speedBonus: 10, modifiers: [], expiry: { of: owner.id, ...round } }, owner.id); },
        });
    }
    if (took("house-of-imaginary-walls")) {
        // house-of-imaginary-walls.json: a 10-foot wall beside the bard for a round, solid to whoever believes it.
        const wall = (fight, owner) => bestWall(fight, owner, { length: 10, range: 10 });
        out.push({
            id: "house-of-imaginary-walls", name: "House of Imaginary Walls", kind: "custom", cost: 1, rank, composition: true, traits: ["bard", "cantrip", "composition", "illusion", "manipulate", "visual"], feature: "house-of-imaginary-walls",
            candidates: (fight, owner) => (wall(fight, owner) ? [{ targets: [] }] : []),
            // One round of the two a wall is priced over, and a foe may see through it.
            score: (fight, owner) => 0.35 * (wall(fight, owner)?.worth ?? 0),
            run: (fight, owner) => {
                const w = wall(fight, owner);
                if (!w) return;
                addObstacle(fight, { id: "house-of-imaginary-walls", owner: owner.id, kind: "wall", squares: w.squares });
                owner.memory.imagined = fight.round;
            },
        });
    }
    return out;
}

export function extraActions(K, cfg) {
    const { has: took, rank, top, slots } = cfg;
    const out = [];
    const focus = [];
    if (took("symphony-of-the-unfettered-heart") && rank >= 5) {
        // symphony-of-the-unfettered-heart.json, a Focus Point, 2 actions, 30 feet: Performance to counteract what holds, slows or stuns an ally.
        const slugs = ["grabbed", "immobilized", "paralyzed", "restrained", "slowed", "stunned"];
        const how = { modifier: cfg.performance, rank };
        out.push({
            id: "symphony-of-the-unfettered-heart", name: "Symphony of the Unfettered Heart", kind: "custom", cost: 2, rank, resource: { focus: 1 }, traits: ["bard", "composition", "concentrate", "focus", "manipulate"], feature: "symphony-of-the-unfettered-heart",
            candidates: (fight, owner) => patientsOf(fight, owner, slugs, 30).map((p) => ({ targets: [p.ally], ailment: p.ailment })),
            score: (fight, owner, cand) => cand.ailment.worth * liftChance(cand.ailment, how),
            run: (fight, owner, choice) => counteractAilment(fight, owner, choice.targets[0], choice.ailment, { ...how, feature: "symphony-of-the-unfettered-heart" }),
        });
        focus.push("symphony-of-the-unfettered-heart");
    }
    if (took("pied-piping")) {
        // pied-piping.json (20th), a Focus Point, 2 actions: an emanation (read as 30 feet), Will, incapacitation: who fails walks to the bard for its whole turn, unless struck first.
        const save = { id: "pied-piping", feature: "pied-piping", kind: "save", dc: "spell", save: "will", incapacitation: true, rank: 10, traits: ["auditory", "incapacitation", "mental", "sonic"], effects: { failure: [{ type: "condition", slug: "stunned", value: 3 }], criticalFailure: [{ type: "condition", slug: "stunned", value: 3 }] } };
        const near = (fight, owner) => foesOf(fight, owner).filter((f) => isUp(f) && distance(owner, f) <= 30 && !f.immuneTo.has("pied-piping"));
        out.push({
            id: "pied-piping", name: "Pied Piping", kind: "custom", cost: 2, rank: 10, resource: { focus: 1 }, traits: ["bard", "composition", "concentrate", "focus", "incapacitation", "mental", "sonic"], feature: "pied-piping",
            candidates: (fight, owner) => (near(fight, owner).length ? [{ targets: near(fight, owner) }] : []),
            // Half a stun: the party must leave the charmed alone.
            score: (fight, owner, cand) => cand.targets.reduce((s, f) => { const { p } = saveEV(fight, owner, save, f); return s + 0.5 * (p[0] + p[1]) * effectValue(fight, owner, f, { type: "condition", slug: "stunned", value: 3 }); }, 0),
            run: (fight, owner, choice) => {
                for (const f of choice.targets) {
                    f.immuneTo.add("pied-piping");
                    const r = rollSave(fight, owner, save, f);
                    if (r <= FAILURE) { addCondition(f, { slug: "stunned", value: 3, source: owner.id, feature: "pied-piping" }); (owner.memory.piped ??= new Set()).add(f.id); }
                }
            },
        });
        focus.push("pied-piping");
    }
    const plugins = [];
    if (took("musical-summons")) {
        // musical-summons.json (14th), 3 actions: Summon Animal, and a one-action composition with it.
        const r = Math.max(1, top - 1);
        if (slots[r] > 0) {
            const summon = summonSpell({ id: `musical-summons-${r}`, name: "Musical Summons", rank: r, traits: ["animal"], feature: "musical-summons" });
            out.push({
                ...summon, musical: true,
                score: (fight, owner) => summon.score(fight, owner) + (K.sings(fight, owner) ? 0 : K.worth(fight, owner)),
                run: (fight, owner) => { if (!K.sings(fight, owner)) K.anthem(fight, owner, "musical-summons"); summon.run(fight, owner); },
            }, sustainSummon());
            plugins.push(summonPlugin());
            if (took("zoophonic-composition")) {
                // zoophonic-composition.json (4th), free: right after a composition, Sustain the summoned animal. It costs nothing and does not keep, so it is taken as it comes.
                const keep = sustainSummon("zoophonic-composition");
                plugins.push({ id: "zoophonic", on: { actionEnd: ({ fight, owner, actor, action }) => {
                    if (actor !== owner || !action.composition || !isUp(owner)) return;
                    const [cand] = keep.candidates(fight, owner);
                    if (!cand) return;
                    keep.run(fight, owner, cand);
                    fight.telemetry.add(owner.seat, "actionsSaved", 1, "zoophonic-composition");
                } } });
            }
        }
    }
    return { actions: out, focus, plugins };
}

/** A Will save rolled for an effect the engine's table does not hold: its degree. */
function rollSave(fight, owner, action, f) {
    const r = rollCheck(fight, f, { base: f.spec.saves[action.save], domains: [action.save, "saving-throw", "check", "all"], target: owner, dcBase: owner.spec.spellDC, dcDomains: ["spell-dc", "all"], kind: "save" });
    // Incapacitation: a creature above twice the spell's rank does one better.
    return f.level > 2 * action.rank ? Math.min(CRITICAL_SUCCESS, r.degree + 1) : r.degree;
}

export function extraPlugin(K, cfg) {
    const { has: took, level, rank, performance, rapier } = cfg;
    const perform = (fight, owner, dcBase, target = null) => rollCheck(fight, owner, { base: performance, domains: DOMAINS.skill("performance"), target, dcBase }).degree;
    return {
        id: "bard-extras",
        on: {
            encounterStart: ({ owner }) => { Object.assign(owner.memory, { imagined: null, pushed: null, figment: false, piped: new Set(), gives: null }); },
            turnStart: ({ fight, owner, actor }) => {
                if (actor === owner && owner.memory.imagined != null) { owner.memory.imagined = null; removeObstacles(fight, owner.id, "house-of-imaginary-walls"); }
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const m = owner.memory;
                if (actor === owner) {
                    // emotional-push.json: off-guard to the bard's next attack.
                    const t = choice?.targets?.[0];
                    if (m.pushed && t && m.pushed.id === t.id && fight.round <= m.pushed.until && (action.kind === "strike" || (action.traits ?? []).includes("attack"))) {
                        if (!has(t, "off-guard") && !flankers(fight, owner, t).length) addEffect(owner, { slug: "emotional-push", feature: "emotional-push", modifiers: [{ domains: ["attack"], value: 2, type: "circumstance" }] }, owner.id);
                        m.pushed = null;
                    }
                    return;
                }
                const traits = action.traits ?? [];
                if (actor.side === owner.side) {
                    // accompany.json (8th), a reaction: Performance against a very hard DC: the ally's spell costs the ally nothing: a Focus Point, or a slot a rank higher, of the bard's instead.
                    if (!took("accompany") || actor.spec.companionOf || distance(owner, actor) > 30 || owner.reactionUsed) return;
                    const pays = action.resource?.focus ? (owner.focus > 1 ? "focus" : null) : action.resource?.slot ? Object.keys(owner.slots).map(Number).filter((r) => r > action.resource.slot && r <= 9 && owner.slots[r] > 0).sort((a, b) => a - b)[0] : null;
                    if (!pays || !react(owner)) return;
                    if (pays === "focus") owner.focus -= 1;
                    else owner.slots[pays] -= 1;
                    if (perform(fight, owner, LEVEL_DC[Math.min(25, actor.level)] + 5) >= SUCCESS) m.gives = { to: actor, slot: action.resource.slot ?? null };
                    return;
                }
                // educate-allies.json (6th), a reaction: an ally under a composition is about to meet an effect seen or heard: Well-Versed's +1 for them all, +2 for the bard, to the next turn.
                if (took("educate-allies") && traits.some((x) => WELL_VERSED.includes(x)) && (choice?.targets ?? []).some((a) => a && a !== owner && a.side === owner.side && K.underMine(fight, owner, a)) && react(owner)) {
                    for (const a of alliesOf(fight, owner)) if (a === owner || K.underMine(fight, owner, a)) addEffect(a, { slug: "educate-allies", feature: "educate-allies", modifiers: [], saveBonuses: WELL_VERSED.map((vs) => ({ value: a === owner ? 2 : 1, type: "circumstance", vs })), expiry: { of: owner.id, ...round } }, owner.id);
                }
                // reflexive-courage.json (8th), a reaction under the anthem: a Strike at a foe in reach that moves, manipulates, speaks or shoots.
                if (took("reflexive-courage") && rapier && distance(owner, actor) <= 5 && (traits.includes("move") || traits.includes("manipulate") || traits.includes("auditory") || (action.kind === "strike" && isRanged(action))) && owner.effects.some((e) => e.slug === "courageous-anthem") && react(owner)) {
                    strike(fight, owner, { action: { ...rapier, id: "reflexive-courage", feature: "reflexive-courage" }, targets: [actor] }, { attacksMade: 0, reaction: true });
                }
            },
            actionEnd: ({ owner, actor }) => {
                owner.effects = owner.effects.filter((e) => e.slug !== "emotional-push");
                const g = owner.memory.gives;
                if (!g || actor !== g.to) return;
                owner.memory.gives = null;
                if (g.slot) actor.slots[g.slot] = (actor.slots[g.slot] ?? 0) + 1;
                else actor.focus = Math.min(actor.focusMax, actor.focus + 1);
            },
            save: ({ fight, owner, action, results }) => {
                // emotional-push.json (2nd), a reaction: a foe fails against an emotion: off-guard to the bard's next attack before the end of its next turn.
                if (!took("emotional-push") || !(action.traits ?? []).includes("emotion") || owner.memory.pushed) return;
                const i = (results ?? []).findIndex((r) => r.degree <= FAILURE);
                const foe = i >= 0 ? (owner.memory.saving ?? [])[i] : null;
                if (foe && foe.side !== owner.side && isUp(foe) && react(owner)) owner.memory.pushed = { id: foe.id, until: fight.round + 1 };
            },
            rollRolled: ({ owner, actor, roller, kind }) => {
                // Who is saving, in order, for the save event above.
                if (kind === "save" && actor === owner) { const m = owner.memory; if (m.savingFor !== owner.acting) { m.savingFor = owner.acting; m.saving = []; } m.saving.push(roller); }
            },
            strike: ({ fight, owner, actor, action, degree }) => {
                // triumphant-inspiration.json (14th), free: a melee critical hit, and a one-action composition cantrip with it.
                if (took("triumphant-inspiration") && actor === owner && !isRanged(action) && !action.spell && degree === CRITICAL_SUCCESS && !K.sings(fight, owner)) K.anthem(fight, owner, "triumphant-inspiration");
            },
            beforeDamage: ({ fight, owner, actor, target, hit, byType }) => {
                if (!isUp(owner)) return;
                if (actor && owner.memory.piped?.has(target.id) && actor.side === owner.side) {
                    // Pied Piping ends on whoever is struck.
                    owner.memory.piped.delete(target.id);
                    if (target.conditions.get("stunned")?.feature === "pied-piping") target.conditions.delete("stunned");
                }
                if (!actor || actor.side === owner.side || target.side !== owner.side) return;
                const sonic = Math.min(hit.amount, byType?.get?.("sonic") ?? 0);
                const spare = (amount, label) => { hit.amount -= amount; fight.telemetry.add(owner.seat, "mitigated", amount, label); };
                // reverberate.json (12th), a reaction: Performance against the source's Will (or its spell DC): twice the level of the sound, or four times it, thrown back.
                if (took("reverberate") && target === owner && sonic >= 8 && react(owner)) {
                    const dc = Math.min(10 + actor.spec.saves.will, actor.acting?.spell ? actor.spec.spellDC ?? 99 : 99);
                    const d = perform(fight, owner, dc, actor);
                    const back = d >= SUCCESS ? Math.min(sonic, (d === CRITICAL_SUCCESS ? 4 : 2) * level) : 0;
                    if (back) { spare(back, "reverberate"); dealDamage(fight, { actor: owner, target: actor, byType: new Map([["sonic", back]]), feature: "reverberate" }); }
                } else if (took("resounding-finale") && sonic >= rank && K.underMine(fight, owner, target)) {
                    // resounding-finale.json (16th), a reaction: the composition ends, and whoever was under it resists that sound by twice its rank.
                    if (owner.memory.finale !== actor.acting) { if (!react(owner)) return; owner.memory.finale = actor.acting; owner.memory.finaleFor = new Set(alliesOf(fight, owner).filter((a) => K.underMine(fight, owner, a)).map((a) => a.id)); }
                    spare(Math.min(sonic, 2 * rank), "resounding-finale");
                }
                // all-in-my-head.json (18th), a reaction: the blow that would fell the bard is only in the mind: nonlethal, so it leaves the bard out, not dying.
                if (took("all-in-my-head") && target === owner && hit.amount >= owner.hp + owner.temp && react(owner)) owner.memory.figment = true;
            },
            downed: ({ owner, target }) => {
                if (target !== owner || !owner.memory.figment) return;
                owner.memory.figment = false;
                owner.conditions.delete("dying");
            },
            died: ({ fight, owner, target }) => {
                // ode-to-ouroboros.json (10th), a reaction and a Focus Point, 60 feet: an ally about to die stays one short of it.
                if (!took("ode-to-ouroboros") || !target || target === owner || target.side !== owner.side || target.spec.companionOf || !has(target, "dying") || !(owner.focus > 0) || distance(owner, target) > 60 || !react(owner)) return;
                owner.focus -= 1;
                target.dead = false;
                target.conditions.get("dying").value = Math.max(1, target.conditions.get("dying").value - 1);
                fight.telemetry.add(target.seat, "deaths", -1);
                fight.telemetry.add(owner.seat, "revives", 1, "ode-to-ouroboros");
            },
            turnEnd: ({ fight, owner, actor }) => {
                if (owner.memory.finaleFor && actor !== owner) { owner.memory.finaleFor = null; K.endMine(fight, owner); }
            },
        },
    };
}
