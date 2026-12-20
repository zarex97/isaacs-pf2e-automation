/**
 * The audit (#342): abilities a Build has on offer and hardly ever takes, and ones it takes often for less than its basics
 * would have done. Either is a weak ability or a policy that misreads it, and only a person can say which: the audit points,
 * and the policy is never changed by it.
 *
 *   choices = { turns, actions: { [feature]: { offered, chosen } } }     counted by the policy as a turn is chosen (greedy.mjs)
 *
 *   rarelyUsed(choices)        offered on a fifth of its owner's turns or more, and taken on fewer than one in twenty of those
 *   overused(choices, net)     taken on a fifth of its owner's turns or more, for a net value under zero by more than its error
 *
 * An offer counts once a turn, however many targets or actions it is read for. A choice the spec rules out scores exactly 0
 * and is no offer; one the policy thinks badly of scores under 0, and is.
 */
export const OFTEN = 0.2;
export const RARELY = 0.05;

/** What every creature does to fight at all: not choices to audit. */
export const PLAIN = new Set(["stride", "stand", "step", "escape"]);

const rows = (choices) => Object.entries(choices?.actions ?? {}).filter(([action]) => !PLAIN.has(action)).map(([action, c]) => ({ action, offered: c.offered, chosen: c.chosen }));

export function rarelyUsed(choices) {
    const turns = Math.max(1, choices?.turns ?? 0);
    return rows(choices).filter((r) => r.offered / turns >= OFTEN && r.chosen / r.offered < RARELY).sort((a, b) => b.offered - a.offered);
}

/** `net[feature]` is `{ value, error }`, in VORP; a feature without one is left alone. */
export function overused(choices, net) {
    const turns = Math.max(1, choices?.turns ?? 0);
    return rows(choices).filter((r) => r.chosen / turns >= OFTEN && net[r.action] && net[r.action].value + net[r.action].error < 0).sort((a, b) => net[a.action].value - net[b.action].value);
}
