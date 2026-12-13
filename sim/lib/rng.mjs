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
