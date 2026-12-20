/**
 * Time rewound (the homebrew Stargazer's Unmake the Moment and Rewrite the Ending): the fight put back as it stood when a
 * creature's turn began, or when initiative was rolled, and played on from there.
 *
 *   snapshot(fight, at)   everything that can change in a fight, copied
 *   restore(fight, snap)  put it back; the snapshot is spent
 *
 * Only a fight with a combatant whose spec has `rewinds: { any?, fight? }` keeps any (`Fight.run`): its own turns' starts,
 * everyone's with `any`, the encounter's with `fight`. A plugin asks for one with `fight.rewind({ of, ago, start, after })`,
 * and the loop takes it at the next safe point, never in the middle of an action.
 *
 * What is copied is state, not rules: combatants keep being the same objects, and an action, a spec, an obstacle or a
 * function is kept as it is. Dice are not part of it: the round is played again, not replayed. The telemetry goes back with
 * everything else, since what was dealt, healed and prevented in the lost time did not happen.
 */

/** Kept as they are: rules, the combatants themselves, and whatever is not plain data. */
function keptWhole(o) {
    if (o.spec && o.conditions instanceof Map) return true;
    if (typeof o.kind === "string" && o.id != null) return true;
    if (o.actions && o.saves) return true;
    if (o instanceof Map || o instanceof Set || Array.isArray(o)) return false;
    const proto = Object.getPrototypeOf(o);
    if (proto !== Object.prototype && proto !== null) return true;
    return Object.values(Object.getOwnPropertyDescriptors(o)).some((d) => d.get);
}

/** A deep copy that keeps shared things shared (an effect a plugin's memory also points at stays one effect). */
function copy(v, seen) {
    if (v === null || typeof v !== "object" || keptWhole(v)) return v;
    const had = seen.get(v);
    if (had) return had;
    let out;
    if (Array.isArray(v)) {
        seen.set(v, (out = []));
        for (const x of v) out.push(copy(x, seen));
    } else if (v instanceof Map) {
        seen.set(v, (out = new Map()));
        for (const [k, x] of v) out.set(copy(k, seen), copy(x, seen));
    } else if (v instanceof Set) {
        seen.set(v, (out = new Set()));
        for (const x of v) out.add(copy(x, seen));
    } else {
        seen.set(v, (out = {}));
        for (const k of Object.keys(v)) out[k] = copy(v[k], seen);
    }
    return out;
}

/** A fight's own fields that are not its state: the dice, the rules, the bookkeeping of the rewind itself, and the steers. */
const NOT_STATE = new Set(["rng", "telemetry", "plugins", "log", "allowance", "history", "asked", "order", "memo", "steers", "steersFor", "roundCap", "targeting", "begun"]);

const fields = (o, seen, skip = null) => Object.fromEntries(Object.keys(o).filter((k) => !skip?.has(k)).map((k) => [k, copy(o[k], seen)]));

let taken = 0;

export function snapshot(fight, { of = null, round = fight.round } = {}) {
    const seen = new Map();
    return {
        n: ++taken, of, round,
        fight: fields(fight, seen, NOT_STATE),
        combatants: fight.combatants.map((c) => [c, fields(c, seen)]),
        telemetry: fields(fight.telemetry, seen),
    };
}

export function restore(fight, snap) {
    for (const k of Object.keys(fight)) if (!NOT_STATE.has(k) && !(k in snap.fight)) delete fight[k];
    Object.assign(fight, snap.fight);
    for (const [c, was] of snap.combatants) {
        for (const k of Object.keys(c)) if (!(k in was)) delete c[k];
        // `temp` is an accessor that names who gave them: the name goes back after the number.
        const { tempFrom, ...rest } = was;
        Object.assign(c, rest, { tempFrom });
    }
    Object.assign(fight.telemetry, snap.telemetry);
    fight.memo = new Map();
    fight.steers = new Map();
    fight.steersFor = null;
}
