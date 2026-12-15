/**
 * The benchmark's settings that are not the Build under test: which Reference party sits beside it (#158), and which
 * Roster its enemies are drawn from (#153). Each one
 * is part of every cell's arguments, so it is part of the run cache's key, and a Band records the settings it was
 * measured with.
 */
export const ROSTERS = {
    bestiary: "real creatures from Monster Core and the Bestiaries",
    synthetic: "GM Core's synthetic creatures",
};

export const TARGETING = {
    priority: "focus and protection by Priority",
    expected: "the most expected damage, closing on the nearest foe",
};

export const PARTIES = {
    classic: "fighter, champion and cleric",
    "no-healer": "two fighters and a champion who Treats Wounds between fights",
};

/** The no-healer party is the default since its pilot (#158): a tested healer is no longer one cleric among two. */
export const BENCH_DEFAULTS = { party: "no-healer", roster: "bestiary", targeting: "priority" };

/** The settings a runner was given, defaults filled in, refusing a name it does not know. */
export function benchOf(o = {}) {
    const party = o.party ?? BENCH_DEFAULTS.party;
    if (!PARTIES[party]) throw new Error(`Unknown Reference party "${party}": ${Object.keys(PARTIES).join(", ")}`);
    const roster = o.roster ?? BENCH_DEFAULTS.roster;
    if (!ROSTERS[roster]) throw new Error(`Unknown Roster "${roster}": ${Object.keys(ROSTERS).join(", ")}`);
    const targeting = o.targeting ?? BENCH_DEFAULTS.targeting;
    if (!TARGETING[targeting]) throw new Error(`Unknown targeting "${targeting}": ${Object.keys(TARGETING).join(", ")}`);
    return { party, roster, targeting };
}

/** The line a report carries to say what it was measured against. */
export function benchLine(bench) {
    return `Reference party: ${PARTIES[bench.party]} (\`--party ${bench.party}\`). Roster: ${ROSTERS[bench.roster]} (\`--roster ${bench.roster}\`). Targeting: ${TARGETING[bench.targeting]} (\`--targeting ${bench.targeting}\`).`;
}

/** The settings a Band was measured with; a Band from before they existed had the classic party and synthetic enemies. */
export function benchOfBand(band) {
    return { party: "classic", roster: "synthetic", targeting: "expected", ...(band?.bench ?? {}) };
}
