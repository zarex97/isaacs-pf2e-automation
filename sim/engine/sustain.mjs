/**
 * Sustained spells: what a caster keeps running, and when it ends.
 *
 * An action carrying `sustain` starts an entry on its caster when it resolves. pf2e's rule (Player Core, Durations):
 * a spell with a sustained duration lasts until the end of its caster's next turn, and each Sustain (1 action,
 * concentrate, once a round) extends it to the end of the turn after; it never outlasts its maximum duration. So:
 *
 *   - an entry cast in round R lapses at the end of its caster's turn in any later round it was not Sustained in;
 *   - it ends at the start of its caster's turn once `max` rounds have passed since it was cast;
 *   - it ends when its caster dies, and with the fight.
 *
 * What ends with it is what the cast put on the board: every condition and effect the action added with its caster as
 * the source (and, with `endsPersistent`, the persistent damage it started) is stamped to the entry and removed when
 * it ends — unless its slug is in `keeps` (a frightened that falls on its own once the spell stops holding it).
 *
 *   sustain: {
 *     max = 10,            rounds: pf2e's maximum duration (1 minute = 10, 4 rounds = 4, 10 minutes = 100)
 *     optional,            the spell has a fixed duration and a Sustain only does something (bless grows, spirit object
 *                          Strikes): it never lapses unsustained
 *     again,               what a Sustain does again: `true` (the action itself, at no cost) or an action spec; its
 *                          targets are chosen by the policy as the Sustain is (engine/../policy/greedy.mjs)
 *     target,              how `again` chooses: "same" (the cast's targets still up), "fresh" (never one it hit before:
 *                          implosion), "area" (foes where the area was placed), or any target (the default)
 *     onSustain(fight, actor, entry), onEnd(fight, actor, entry)   a spec's own Sustain and ending
 *     value(fight, actor, entry, state)                            hit points a Sustain is worth beyond the generic read
 *     keeps: [slugs], endsPersistent
 *   }
 *
 * A Sustain that costs no action — Cackle, Effortless Concentration — is the same Sustain paid another way: the
 * policy's `sustainCandidates` and actions.mjs's `sustainSpell` serve both.
 */

/** The Sustain action itself: 1 action, concentrate (so no Reactive Strike answers it). */
export const SUSTAIN = { id: "sustain", name: "Sustain", kind: "sustain", cost: 1, traits: ["concentrate"] };

let SERIAL = 0;

/** An action's sustain block with its defaults, or null. */
export function sustainOf(action) {
    const s = action?.sustain;
    if (!s) return null;
    return { max: 10, ...(s === true ? {} : s) };
}

/** Before a sustained action resolves: every condition, effect and persistent damage already on the board. */
export function watch(fight, actor, action) {
    if (!action?.sustain) return null;
    return snapshot(fight);
}

function snapshot(fight) {
    const seen = new Set();
    for (const c of fight.combatants) {
        for (const cond of c.conditions.values()) seen.add(cond);
        for (const e of c.effects) seen.add(e);
        for (const p of c.persistent) seen.add(p);
    }
    return seen;
}

/**
 * Conditions a spell inflicts once rather than holds: a creature knocked prone stays prone, and stunned is spent at its
 * next turn, whatever becomes of the spell afterwards.
 */
const INSTANT = ["prone", "stunned"];

/** What `actor` put on the board since `seen`: the things an entry keeps alive. */
function stampsSince(fight, actor, seen, given = []) {
    const keeps = [...INSTANT, ...given];
    const out = [];
    for (const c of fight.combatants) {
        for (const cond of c.conditions.values()) {
            if (!seen.has(cond) && cond.source === actor.id && !keeps.includes(cond.slug)) out.push({ bearer: c, kind: "condition", ref: cond });
        }
        for (const e of c.effects) if (!seen.has(e) && e.source === actor.id && !keeps.includes(e.slug)) out.push({ bearer: c, kind: "effect", ref: e });
        for (const p of c.persistent) if (!seen.has(p) && p.source === actor.id) out.push({ bearer: c, kind: "persistent", ref: p });
    }
    return out;
}

/** After a sustained action resolved: its entry, stamped with what it put on the board. */
export function begin(fight, actor, action, choice, seen) {
    const s = sustainOf(action);
    const entry = {
        key: ++SERIAL,
        id: action.id,
        action,
        sustain: s,
        caster: actor.id,
        castRound: fight.round,
        sustainedRound: fight.round,
        sustains: 0,
        centre: { ...(choice.targets?.find((t) => t)?.position ?? actor.position) },
        hit: new Set((choice.targets ?? []).map((t) => t.id)),
        targets: [...(choice.targets ?? [])],
        stamped: stampsSince(fight, actor, seen, s.keeps ?? []).filter((x) => x.kind !== "persistent" || s.endsPersistent),
        data: {},
    };
    (actor.sustaining ??= []).push(entry);
    fight.emit("sustainStarted", { actor, entry });
    return entry;
}

/** Stamp what a Sustain (its `again`, its `onSustain`) added to the entry, so it ends with the spell too. */
export function restamp(fight, actor, entry, seen) {
    const more = stampsSince(fight, actor, seen, entry.sustain.keeps ?? []).filter((x) => x.kind !== "persistent" || entry.sustain.endsPersistent);
    entry.stamped.push(...more);
}

export { snapshot };

/** The entries `actor` may Sustain now: cast before this round, not yet Sustained in it, within their maximum. */
export function sustainable(fight, actor, state = actor) {
    const planned = state?.sustained;
    return (actor.sustaining ?? []).filter((e) => e.castRound < fight.round && e.sustainedRound < fight.round
        && fight.round - e.castRound < e.sustain.max && !planned?.has(e.key));
}

/** Whether a stamped thing is still on its bearer, as it was put there. */
export function live(stamp) {
    const { bearer, kind, ref } = stamp;
    if (bearer.dead) return false;
    if (kind === "condition") return bearer.conditions.get(ref.slug) === ref;
    if (kind === "effect") return bearer.effects.includes(ref);
    return bearer.persistent.includes(ref);
}

/** End one entry: take off what it stamped, run its own ending, and drop it. */
export function endSustained(fight, actor, entry, why = "lapsed") {
    for (const stamp of entry.stamped) {
        if (!live(stamp)) continue;
        const { bearer, kind, ref } = stamp;
        if (kind === "condition") bearer.conditions.delete(ref.slug);
        else if (kind === "effect") bearer.effects = bearer.effects.filter((e) => e !== ref);
        else bearer.persistent = bearer.persistent.filter((p) => p !== ref);
    }
    entry.sustain.onEnd?.(fight, actor, entry);
    actor.sustaining = (actor.sustaining ?? []).filter((e) => e !== entry);
    fight.emit("sustainEnded", { actor, entry, why });
}

/** At the end of `actor`'s turn: every sustained-duration entry it did not cast or Sustain this round ends. */
export function lapse(fight, actor) {
    for (const e of [...(actor.sustaining ?? [])]) {
        if (!e.sustain.optional && e.sustainedRound < fight.round) endSustained(fight, actor, e, "lapsed");
    }
}

/** At the start of `actor`'s turn: every entry past its maximum duration ends. */
export function expire(fight, actor) {
    for (const e of [...(actor.sustaining ?? [])]) {
        if (fight.round - e.castRound >= e.sustain.max) endSustained(fight, actor, e, "expired");
    }
}

/** Everything `actor` was sustaining ends (it died). */
export function dropAll(fight, actor) {
    for (const e of [...(actor.sustaining ?? [])]) endSustained(fight, actor, e, "caster");
}

/** Mark an entry Sustained this round. */
export function markSustained(fight, entry) {
    entry.sustainedRound = fight.round;
    entry.sustains += 1;
}

/**
 * The action a Sustain repeats, or null: the spell itself at no cost (`again: true`), or its own action spec. It shares
 * the spell's id and feature, so what it deals is credited to the spell.
 */
export function againAction(entry) {
    const a = entry.sustain.again;
    if (!a) return null;
    if (entry.againAction) return entry.againAction;
    const base = a === true ? entry.action : typeof a === "function" ? a(entry) : a;
    const { resource, frequency, sustain, shape, shapeCost, quickened, ...rest } = base;
    entry.againAction = { ...rest, id: base.id ?? entry.id, feature: base.feature ?? entry.action.feature ?? entry.id, cost: 1, sustainAgain: true };
    return entry.againAction;
}
