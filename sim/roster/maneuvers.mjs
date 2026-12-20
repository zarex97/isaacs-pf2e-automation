/**
 * Grab, Knockdown and Push as a Roster creature makes them (Monster Core's glossary, #209): a Strike that lists one
 * opens it, and the creature then spends an action on an Athletics check — Grapple against the target's Fortitude DC,
 * Trip against its Reflex DC, Shove against its Fortitude DC — that neither takes nor adds to the multiple attack
 * penalty. The Improved ones are free. What a creature holds it may keep holding for an action, with no check.
 *
 * A grab ends when the creature that made it moves, or when its target Escapes (engine/holds.mjs).
 */
import { applyEffects, checkSetup } from "../engine/actions.mjs";
import { fileCredits, resolveRoll } from "../engine/resolve.mjs";
import { distance, foesOf, isUp, withinReach } from "../engine/state.mjs";
import { checkOdds } from "../engine/ev.mjs";
import { effectValue } from "../policy/greedy.mjs";
import { has, removeCondition } from "../rules/conditions.mjs";
import { DEGREES, SUCCESS } from "../rules/degree.mjs";

/** Until the end of the creature's next turn. */
const NEXT_TURN = { phase: "end", turns: 2 };

/** The maneuver each Strike effect opens; `feet` is what a Push lists ("Push 10 feet"). */
function maneuver(kind, feet) {
    if (kind === "grab") {
        return { id: "grab", name: "Grab", skill: "athletics", against: "fortitude", effects: {
            success: [{ type: "condition", slug: "grabbed", duration: NEXT_TURN }], criticalSuccess: [{ type: "condition", slug: "restrained", duration: NEXT_TURN }] } };
    }
    if (kind === "knockdown") {
        return { id: "knockdown", name: "Knockdown", skill: "athletics", against: "reflex", effects: {
            success: [{ type: "condition", slug: "prone" }], criticalSuccess: [{ type: "condition", slug: "prone" }, { type: "damage", formula: "1d6", damageType: "bludgeoning" }], criticalFailure: [{ type: "condition", slug: "prone", self: true }] } };
    }
    return { id: "push", name: "Push", skill: "athletics", against: "fortitude", effects: {
        success: [{ type: "push", feet }], criticalSuccess: [{ type: "push", feet: Math.max(10, feet) }], criticalFailure: [{ type: "condition", slug: "prone", self: true }] } };
}

/** `[{ kind, free }]`: what a Strike's attack effects open. */
export function followUps(effects) {
    const out = [];
    for (const e of effects) {
        const m = /^(improved-)?(grab|knockdown|push)$/.exec(e);
        if (m) out.push({ kind: m[2], free: !!m[1] });
    }
    return out;
}

/** Already done to it: nothing a second one adds. */
const done = (kind, t) => (kind === "grab" ? has(t, "grabbed") || has(t, "restrained") : kind === "knockdown" ? has(t, "prone") : false);

/** Roll one maneuver: an Athletics check outside the multiple attack penalty. */
function attempt(fight, actor, target, move) {
    if (!isUp(target) || !isUp(actor)) return;
    const worth = (d) => (move.effects[DEGREES[d]] ?? []).reduce((s, e) => s + effectValue(fight, actor, target, e), 0);
    const setup = checkSetup(fight, actor, move, target, { attacksMade: 0 });
    const result = resolveRoll(fight, { ...setup, actor, kind: "check", value: worth });
    fileCredits(fight, actor, result);
    applyEffects(fight, actor, target, move.effects[DEGREES[result.degree]], move.id);
    fight.emit("check", { actor, target, action: move, degree: result.degree });
}

const heldBy = (fight, actor) => foesOf(fight, actor).filter((f) => ["grabbed", "restrained"].some((s) => f.conditions.get(s)?.source === actor.id));

/**
 * The actions and the plugin for a creature whose Strikes open maneuvers. `pushFeet` is the distance its Push names.
 * The plugin remembers the Strike that just hit; any other action forgets it.
 */
export function maneuverKit(strikes, { pushFeet = 5 } = {}) {
    const kinds = [...new Set(strikes.flatMap((s) => (s.opens ?? []).map((o) => o.kind)))];
    if (!kinds.length) return { actions: [], plugins: [], names: [] };
    const moves = new Map(kinds.map((k) => [k, maneuver(k, pushFeet)]));
    const actions = [...moves].map(([kind, move]) => ({
        id: move.id, name: move.name, feature: move.id, kind: "custom", cost: 1, traits: [],
        candidates: (fight, actor) => {
            const f = actor.memory.opened;
            return f && f.fight === fight && f.kinds.includes(kind) && isUp(f.target) && !done(kind, f.target) ? [{ targets: [f.target] }] : [];
        },
        score: (fight, actor, cand) => {
            const p = checkOdds(fight, actor, move, cand.targets[0], { attacksMade: 0 });
            return p.reduce((s, pd, d) => s + pd * (move.effects[DEGREES[d]] ?? []).reduce((v, e) => v + effectValue(fight, actor, cand.targets[0], e), 0), 0);
        },
        run: (fight, actor, choice) => attempt(fight, actor, choice.targets[0], move),
    }));
    if (moves.has("grab")) {
        actions.push({
            id: "keep-hold", name: "Grab (hold)", feature: "grab", kind: "custom", cost: 1, traits: [],
            // Only a hold about to run out at the end of this turn.
            candidates: (fight, actor) => heldBy(fight, actor).filter((f) => ["grabbed", "restrained"].some((s) => f.conditions.get(s)?.source === actor.id && f.conditions.get(s).expiry?.turns === 1)).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand) => effectValue(fight, actor, cand.targets[0], { type: "condition", slug: "grabbed", duration: { turns: 1 } }, { held: true }),
            run: (fight, actor, choice) => {
                for (const s of ["grabbed", "restrained"]) {
                    const held = choice.targets[0].conditions.get(s);
                    if (held?.source === actor.id && held.expiry) held.expiry.turns = 2;
                }
            },
        });
    }
    const plugin = { id: "maneuvers", on: {
        strike: ({ fight, owner, actor, target, action, degree }) => {
            if (actor !== owner || !action.opens || degree < SUCCESS || !isUp(target)) return;
            for (const o of action.opens) if (o.free && !done(o.kind, target)) attempt(fight, owner, target, moves.get(o.kind));
            owner.memory.opened = { fight, target, kinds: action.opens.filter((o) => !o.free).map((o) => o.kind) };
        },
        actionStart: ({ owner, actor }) => { if (actor === owner) owner.memory.opening = owner.memory.opened; },
        // Its last action was not that Strike any more: the opening is gone, unless this very action made it.
        actionEnd: ({ owner, actor }) => { if (actor === owner && owner.memory.opened === owner.memory.opening) owner.memory.opened = null; },
        turnEnd: ({ owner, actor }) => { if (actor === owner) owner.memory.opened = null; },
        moved: ({ fight, owner, actor }) => {
            if (actor !== owner) return;
            for (const f of heldBy(fight, owner)) if (!withinReach(owner, f, Math.max(5, ...strikes.map((s) => s.reach ?? 5)))) for (const s of ["grabbed", "restrained"]) if (f.conditions.get(s)?.source === owner.id) removeCondition(f, s);
        },
    } };
    return { actions, plugins: [plugin], names: actions.map((a) => a.name) };
}
