/**
 * The Ledger (#339): what each Atom (atom.mjs) of each feature did in a class's fights. The pillars say how much a seat was
 * worth and to whom it is credited; the Ledger says through which effect, how often it was tried, and how often it mattered.
 *
 *   ledger[seat][feature][atomKey] = {
 *     used, landed, triggered, changed      how far it got: aimed at a creature; put on it, or hit; part of a later roll or
 *                                           turn; and that roll's degree, or that turn, was another because of it
 *     credit: { [pillar]: hit points }      the same hit points the pillars hold, so a feature's Atoms add up to its credit
 *     rounds: [between, 1st, 2nd, 3rd, later]   the same credit by when it was earned
 *   }
 *
 * It is plain data and nothing else. A telemetry is copied when time may be turned back (engine/rewind.mjs), and a class
 * instance would be kept whole instead: what a rewound turn did would stay on the books.
 *
 * Only the seats named in `seats` are kept (the class under test, in a run), or every seat when it is null.
 */
const ROUNDS = 5;

export const newLedger = (seats = null) => ({ seats: seats ? [...seats] : null, books: {} });

const kept = (ledger, seat) => !ledger.seats || ledger.seats.includes(seat);

/** An Atom's line, made if it is new. */
function line(ledger, seat, feature, key) {
    const features = (ledger.books[seat] ??= {});
    const atoms = (features[feature ?? "unnamed"] ??= {});
    return (atoms[key] ??= { used: 0, landed: 0, triggered: 0, changed: 0, credit: {}, rounds: new Array(ROUNDS).fill(0) });
}

const count = (stage) => (ledger, seat, feature, key, n = 1) => {
    if (ledger && kept(ledger, seat)) line(ledger, seat, feature, key)[stage] += n;
};
export const used = count("used");
export const landed = count("landed");
export const triggered = count("triggered");
export const changed = count("changed");

export function credit(ledger, seat, feature, key, pillar, amount, round = 0) {
    if (!ledger || !amount || !kept(ledger, seat)) return;
    const l = line(ledger, seat, feature, key);
    l.credit[pillar] = (l.credit[pillar] ?? 0) + amount;
    l.rounds[Math.min(ROUNDS - 1, Math.max(0, round))] += amount;
}

/** Add one day's books into another's. */
export function addBooks(into, books) {
    for (const [seat, features] of Object.entries(books ?? {})) for (const [feature, atoms] of Object.entries(features)) for (const [key, from] of Object.entries(atoms)) {
        const to = line({ books: into }, seat, feature, key);
        for (const [k, v] of Object.entries(from)) {
            if (typeof v === "number") to[k] = (to[k] ?? 0) + v;
            else if (Array.isArray(v)) v.forEach((x, i) => (to[k][i] += x));
            else for (const [p, x] of Object.entries(v)) (to[k] ??= {})[p] = (to[k][p] ?? 0) + x;
        }
    }
    return into;
}

/** The books a round fought: every figure over the rounds they were kept for. */
export function perRound(books, rounds) {
    const over = (v) => (typeof v === "number" ? v / rounds : Array.isArray(v) ? v.map(over) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, over(x)])));
    return over(books);
}

/** An Atom's whole credit. */
export const creditOf = (l) => Object.values(l.credit).reduce((s, v) => s + v, 0);
