/**
 * The Ledger (#339): what each Atom (atom.mjs) of each feature did in a class's fights. The pillars say how much a seat was
 * worth and to whom it is credited; the Ledger says through which effect, how often it was tried, and how often it mattered.
 *
 *   ledger[seat][feature][atomKey] = {
 *     used, landed, triggered, changed      how far it got: aimed at a creature; put on it, or hit; part of a later roll or
 *                                           turn; and that roll's degree, or that turn, was another because of it
 *     credit: { [pillar]: hit points }      the same hit points the pillars hold, so a feature's Atoms add up to its credit
 *     rounds: [between, 1st, 2nd, 3rd, later]   the same credit by when it was earned
 *     lasted                                creature-rounds it was on somebody
 *     inside                                hit points of the owner's own damage that came from it (its own bonus, its own reroll), or
 *                                           that a Stride it saved made room for: counted in the totals already, so told apart
 *     lent                                  hit points of its credit that came of another ability's use: a shot fired by Hunted Shot
 *     waste: { overkill, overheal }         hit points past 0, or past the maximum
 *            { unused }                     rounds it had left when its bearer died or the fight ended
 *            { stackedUnder, stackedOver }  hit points it would have earned had a better one of its type not covered it, by whose;
 *                                           and what it covered of others', by whose
 *   }
 *
 * Beside the books, `spent[seat][feature] = { uses, actions, reactions, focus, slots: { [rank]: n }, basic, plain, along }`: what its uses cost,
 * `basic` being what the same actions were worth on the basics (basics.mjs), in hit points of damage (`plain` the part of it spent on the basics themselves), and `along: { [pillar]: hit
 * points }` what the seat's other features earned during them (a Strike's bonuses are credited to whoever gave them).
 *
 * And `choices[seat] = { turns, actions: { [feature]: { offered, chosen } } }`: what its policy had to choose from and took, once
 * a turn each (audit.mjs).
 *
 * It is plain data and nothing else. A telemetry is copied when time may be turned back (engine/rewind.mjs), and a class
 * instance would be kept whole instead: what a rewound turn did would stay on the books.
 *
 * Only the seats named in `seats` are kept (the class under test, in a run), or every seat when it is null.
 */
const ROUNDS = 5;

export const newLedger = (seats = null) => ({ seats: seats ? [...seats] : null, books: {}, spent: {}, choices: {} });

const kept = (ledger, seat) => !ledger.seats || ledger.seats.includes(seat);

/** An Atom's line, made if it is new. */
function line(ledger, seat, feature, key) {
    const features = (ledger.books[seat] ??= {});
    const atoms = (features[feature ?? "unnamed"] ??= {});
    return (atoms[key] ??= { used: 0, landed: 0, triggered: 0, changed: 0, lasted: 0, inside: 0, lent: 0, credit: {}, rounds: new Array(ROUNDS).fill(0), waste: {} });
}

const count = (stage) => (ledger, seat, feature, key, n = 1) => {
    if (ledger && kept(ledger, seat)) line(ledger, seat, feature, key)[stage] += n;
};
export const used = count("used");
export const landed = count("landed");
export const triggered = count("triggered");
export const changed = count("changed");
export const lasted = count("lasted");
export const inside = count("inside");
export const lent = count("lent");

/** What an Atom did for nothing: `why` is a kind of waste, and `other` whose Atom covered it or was covered by it. */
export function waste(ledger, seat, feature, key, why, amount, other = null) {
    if (!ledger || !(amount > 0) || !kept(ledger, seat)) return;
    const w = line(ledger, seat, feature, key).waste;
    if (other == null) w[why] = (w[why] ?? 0) + amount;
    else (w[why] ??= {})[other] = (w[why][other] ?? 0) + amount;
}

export function credit(ledger, seat, feature, key, pillar, amount, round = 0) {
    if (!ledger || !amount || !kept(ledger, seat)) return;
    const l = line(ledger, seat, feature, key);
    l.credit[pillar] = (l.credit[pillar] ?? 0) + amount;
    l.rounds[Math.min(ROUNDS - 1, Math.max(0, round))] += amount;
}

/** A use of a feature, and what it cost. */
export function spend(ledger, seat, feature, { actions = 0, reactions = 0, focus = 0, rank = null, basic = 0, plain = false }) {
    if (!ledger || !kept(ledger, seat)) return;
    const s = ((ledger.spent[seat] ??= {})[feature ?? "unnamed"] ??= { uses: 0, actions: 0, reactions: 0, focus: 0, slots: {}, basic: 0, plain: 0 });
    s.uses += 1;
    s.actions += actions;
    s.reactions += reactions;
    s.focus += focus;
    s.basic += basic;
    if (plain) s.plain += basic;
    if (rank != null) s.slots[rank] = (s.slots[rank] ?? 0) + 1;
}

/** What another of the seat's features earned while `feature` was being used. */
export function along(ledger, seat, feature, pillar, amount) {
    const s = ledger?.spent[seat]?.[feature];
    if (!s) return;
    s.along ??= {};
    s.along[pillar] = (s.along[pillar] ?? 0) + amount;
}

/** A seat's turn begins, or an action is offered to it or taken by it in that turn. */
const choicesOf = (ledger, seat) => (ledger.choices[seat] ??= { turns: 0, actions: {} });
export function turnOf(ledger, seat) {
    if (ledger && kept(ledger, seat)) choicesOf(ledger, seat).turns += 1;
}
export function choice(ledger, seat, feature, what) {
    if (!ledger || !kept(ledger, seat)) return;
    const a = (choicesOf(ledger, seat).actions[feature ?? "unnamed"] ??= { offered: 0, chosen: 0 });
    a[what] += 1;
}

/** Add one day's spending, or its choices, into another's. */
export function addSpent(into, spent) {
    addInto(into, spent ?? {});
    return into;
}

/** Add one day's books into another's. */
export function addBooks(into, books) {
    for (const [seat, features] of Object.entries(books ?? {})) for (const [feature, atoms] of Object.entries(features)) for (const [key, from] of Object.entries(atoms)) {
        const to = line({ books: into }, seat, feature, key);
        addInto(to, from);
    }
    return into;
}

/** Add every number of one entry to its namesake in another, however deep. */
function addInto(to, from) {
    for (const [k, v] of Object.entries(from)) {
        if (typeof v === "number") to[k] = (to[k] ?? 0) + v;
        else addInto((to[k] ??= Array.isArray(v) ? [] : {}), v);
    }
}

/** The books a round fought: every figure over the rounds they were kept for. */
export function perRound(books, rounds) {
    const over = (v) => (typeof v === "number" ? v / rounds : Array.isArray(v) ? v.map(over) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, over(x)])));
    return over(books);
}

/** An Atom's whole credit. */
export const creditOf = (l) => Object.values(l.credit).reduce((s, v) => s + v, 0);
