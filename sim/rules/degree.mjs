/**
 * Degrees of success. The judgement itself is the module's own `scripts/lib/degree.mjs` (pinned against pf2e
 * 8.4), reused rather than re-derived; this file adds what a simulator needs on top: the exact probability of
 * each degree over a d20, MAP, and incapacitation.
 */
import { degreeOf, DEGREES } from "../../scripts/lib/degree.mjs";

export { degreeOf, DEGREES };

export const CRITICAL_FAILURE = 0;
export const FAILURE = 1;
export const SUCCESS = 2;
export const CRITICAL_SUCCESS = 3;

/** Shift every outcome one step: incapacitation's better save, or its worse check. */
export const ONE_BETTER = { all: { amount: 1 } };
export const ONE_WORSE = { all: { amount: -1 } };

/** The degree one d20 face gives, as an index 0–3. */
export function judge(dieValue, modifier, dc, adjustments = null) {
    return degreeOf({ dieValue, modifier, dc, adjustments }).value;
}

const DISTRIBUTIONS = new Map();

/** Probability of each degree, [critFail, fail, success, critSuccess], counted face by face — exact, not sampled. */
export function degreeDistribution(modifier, dc, adjustments = null) {
    const key = `${modifier}|${dc}|${adjustments ? JSON.stringify(adjustments) : ""}`;
    const held = DISTRIBUTIONS.get(key);
    if (held) return held.slice();
    const p = [0, 0, 0, 0];
    for (let die = 1; die <= 20; die++) p[judge(die, modifier, dc, adjustments)] += 0.05;
    DISTRIBUTIONS.set(key, p);
    return p.slice();
}

/**
 * Multiple attack penalty for the nth attack-trait action this turn (0-based): 0, −5, −10; agile 0, −4, −8.
 * Reactions are made outside the attacker's own turn and so always count as the first.
 */
export function mapPenalty(attacksMade, agile = false) {
    if (attacksMade <= 0) return 0;
    const step = agile ? 4 : 5;
    return -step * Math.min(2, attacksMade);
}

/**
 * Incapacitation: an effect whose level is below the target's protects the target. A spell's level is twice its
 * rank. `who` says whose roll it is: the target saving gets one step better, an attacker's check one step worse.
 */
export function incapacitation(effectLevel, targetLevel, who) {
    if (effectLevel == null || targetLevel <= effectLevel) return null;
    return who === "target" ? ONE_BETTER : ONE_WORSE;
}

/** pf2e's basic save, as a multiplier on the rolled damage: crit success none, success half, failure full, crit failure double. */
export const BASIC_SAVE = [2, 1, 0.5, 0];

/** A Strike's: critical hit double, hit full, otherwise nothing. */
export const STRIKE = [0, 0, 1, 2];
