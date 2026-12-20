/**
 * A seeded random source, so a run can be repeated exactly: the same seed gives the same fights.
 *
 * mulberry32 — small, fast, and good enough for dice. Every random draw in the Simulator goes through one of
 * these; `Math.random` is never called, or a failing trial could not be replayed.
 */
export function createRng(seed = 1) {
    let state = seed >>> 0;
    const next = () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
        next,
        /** One die of `faces` sides, 1 to `faces`. */
        die: (faces) => 1 + Math.floor(next() * faces),
        /** One element of a non-empty array. */
        pick: (list) => list[Math.floor(next() * list.length)],
        /** A fresh generator derived from this one, for a trial that must not disturb its parent's sequence. */
        fork: () => createRng(Math.floor(next() * 4294967296)),
    };
}

/** Numbers folded into one seed: any of them changed, and nothing of the sequence is left. */
function mix(...xs) {
    let h = 2166136261;
    for (const x of xs) {
        h = Math.imul(h ^ (x | 0), 16777619);
        h = Math.imul(h ^ (h >>> 15), 2246822519);
        h ^= h >>> 13;
    }
    return h >>> 0;
}

/**
 * The dice of one day of a paired run (`--paired`): the same generator, started again at every key — a fight, a round, a
 * creature's turn (engine/fight.mjs) — with d20s apart from every other die. So a roll more in one turn leaves the next
 * turn's dice as they were, and two runs that differ in one thing stay side by side for longer.
 *
 *   at(...key)   begin the sequence that belongs to this moment
 */
export function createKeyedRng(seed, day) {
    const base = mix(seed, day);
    let d20 = createRng(mix(base, 1));
    let other = createRng(mix(base, 2));
    let moment = [];
    let own = new Map();
    return {
        next: () => other.next(),
        die: (faces) => (faces === 20 ? d20 : other).die(faces),
        pick: (list) => other.pick(list),
        fork: () => other.fork(),
        /** A d20 from `slot`'s own sequence at this moment: one creature's extra roll leaves the others' alone. */
        d20(slot) {
            if (!own.has(slot)) own.set(slot, createRng(mix(base, 3, slot, ...moment)));
            return own.get(slot).die(20);
        },
        at(...key) {
            moment = key;
            own = new Map();
            d20 = createRng(mix(base, 1, ...key));
            other = createRng(mix(base, 2, ...key));
        },
    };
}
