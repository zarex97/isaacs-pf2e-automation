/**
 * Counteracting (Player Core, Counteracting): a counteract check against the effect's DC, then the degree decides
 * how high a rank it can end — a critical success up to three ranks above the counteracter's own, a success one
 * above, a failure only a lower one, a critical failure nothing.
 */
import { CRITICAL_SUCCESS, SUCCESS, FAILURE, degreeDistribution, judge } from "./degree.mjs";

/** Whether a counteract of `rank` at `degree` ends an effect of `targetRank`. */
export function counteracts(degree, rank, targetRank) {
    if (degree === CRITICAL_SUCCESS) return targetRank <= rank + 3;
    if (degree === SUCCESS) return targetRank <= rank + 1;
    if (degree === FAILURE) return targetRank < rank;
    return false;
}

/** The chance a counteract check of `modifier` against `dc` ends an effect of `targetRank`. */
export function counteractChance(modifier, dc, rank, targetRank) {
    const p = degreeDistribution(modifier, dc);
    return p.reduce((sum, chance, degree) => sum + (counteracts(degree, rank, targetRank) ? chance : 0), 0);
}

/** Roll it: `{ degree, success }`. */
export function rollCounteract(rng, { modifier, dc, rank, targetRank }) {
    const degree = judge(rng.die(20), modifier, dc);
    return { degree, success: counteracts(degree, rank, targetRank) };
}
