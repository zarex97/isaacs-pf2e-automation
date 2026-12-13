/**
 * Many adventuring days, summarised: the Simulator's entry point.
 *
 *   runCell({ party, cell, trials, seed }) → { kpis, seats }
 *   vorp(test, baseline)                 → { tempo, attrition, safety, score }
 *
 * A cell is one benchmark encounter repeated through a day: `{ name, fights, make(rng) → enemy specs,
 * startDistance?, severe? }`. The three KPIs are per day: rounds to clear (mean over its fights, a timeout counting
 * as the cap), party hit points lost (effective damage taken over the party's maximum, mean over fights), and
 * failure (a character went down at any point). Seats report their pillars per round fought.
 */
import { createRng } from "./lib/rng.mjs";
import { rate, summarize } from "./lib/stats.mjs";
import { runDay } from "./engine/day.mjs";
import { PILLARS } from "./engine/state.mjs";

export function runCell(o) {
    return summarizeTrials(simulateTrials(o), o.cell?.name);
}

/** The raw per-day samples, before summarising: what a worker sends back, and what shards merge from. */
export function simulateTrials({ party, cell, trials = 10000, seed = 1, plugins = [], roundCap = 10 }) {
    const rng = createRng(seed);
    const raw = { trials: 0, ttk: [], attrition: [], failed: [], tpk: [], seats: {} };
    const partyMax = party.reduce((s, c) => s + c.hp, 0);
    for (let t = 0; t < trials; t++) {
        const day = runDay({
            party,
            encounters: Array.from({ length: cell.fights ?? 3 }, () => cell.make),
            rng,
            plugins,
            roundCap,
            startDistance: cell.startDistance,
            severe: cell.severe,
            budgetFights: cell.budgetFights,
            restMinutes: cell.restMinutes,
        });
        const fights = day.fights;
        const rounds = fights.reduce((s, f) => s + f.rounds, 0);
        raw.trials += 1;
        raw.ttk.push(rounds / fights.length);
        let taken = 0;
        for (const c of party) taken += day.telemetry.seat(c.seat ?? c.id).damageTaken;
        raw.attrition.push(taken / partyMax / fights.length);
        raw.failed.push(fights.some((f) => f.downs > 0));
        raw.tpk.push(fights.some((f) => f.outcome === "tpk"));
        for (const [seat, pillars] of day.telemetry.seats) {
            raw.seats[seat] ??= Object.fromEntries(PILLARS.map((p) => [p, []]));
            for (const p of PILLARS) raw.seats[seat][p].push(pillars[p] / Math.max(1, rounds));
        }
    }
    return raw;
}

/** Concatenate shards' raw samples, in shard order. */
export function mergeTrials(shards) {
    const out = { trials: 0, ttk: [], attrition: [], failed: [], tpk: [], seats: {} };
    for (const r of shards) {
        out.trials += r.trials;
        for (const k of ["ttk", "attrition", "failed", "tpk"]) out[k].push(...r[k]);
        for (const [seat, pillars] of Object.entries(r.seats)) {
            out.seats[seat] ??= Object.fromEntries(PILLARS.map((p) => [p, []]));
            for (const p of PILLARS) out.seats[seat][p].push(...pillars[p]);
        }
    }
    return out;
}

export function summarizeTrials(raw, name) {
    const seats = {};
    for (const [seat, runs] of Object.entries(raw.seats)) seats[seat] = Object.fromEntries(PILLARS.map((p) => [p, summarize(runs[p])]));
    return {
        cell: name,
        trials: raw.trials,
        kpis: { ttk: summarize(raw.ttk), attrition: summarize(raw.attrition), failure: rate(raw.failed), tpk: rate(raw.tpk) },
        seats,
    };
}

/**
 * Value over replacement: the same cell run with the class under test in the fourth seat and with the neutral
 * replacement there. Each KPI's improvement is a share (rounds saved over the baseline's rounds; party hit points
 * kept; days that ended with nobody down), and the score is their mean, in points out of 100.
 */
export function vorp(test, baseline) {
    const tempo = (baseline.kpis.ttk.mean - test.kpis.ttk.mean) / baseline.kpis.ttk.mean;
    const attrition = baseline.kpis.attrition.mean - test.kpis.attrition.mean;
    const safety = baseline.kpis.failure - test.kpis.failure;
    return { tempo, attrition, safety, score: (100 * (tempo + attrition + safety)) / 3 };
}

/** Where a score sits against the Band — the spread Paizo's classes reach in the same cell. */
export function bandPosition(score, band) {
    if (score > band.max) return "above";
    if (score < band.min) return "below";
    return "inside";
}
