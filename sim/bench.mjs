/**
 * The benchmark's settings that are not the Build under test: which Reference party sits beside it (#158). Each one
 * is part of every cell's arguments, so it is part of the run cache's key, and a Band records the settings it was
 * measured with.
 */
export const PARTIES = {
    classic: "fighter, champion and cleric",
    "no-healer": "two fighters and a champion",
};

/** The no-healer party is the default since its pilot (#158): a tested healer is no longer one cleric among two. */
export const BENCH_DEFAULTS = { party: "no-healer" };

/** The settings a runner was given, defaults filled in, refusing a name it does not know. */
export function benchOf(o = {}) {
    const party = o.party ?? BENCH_DEFAULTS.party;
    if (!PARTIES[party]) throw new Error(`Unknown Reference party "${party}": ${Object.keys(PARTIES).join(", ")}`);
    return { party };
}

/** The line a report carries to say what it was measured against. */
export function benchLine(bench) {
    return `Reference party: ${PARTIES[bench.party]} (\`--party ${bench.party}\`).`;
}

/** The settings a Band was measured with; a Band from before they existed had the classic party. */
export function benchOfBand(band) {
    return { party: "classic", ...(band?.bench ?? {}) };
}
