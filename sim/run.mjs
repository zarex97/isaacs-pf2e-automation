/**
 * Many adventuring days, summarised: the Simulator's entry point.
 *
 *   runCell({ party, cell, trials, seed }) → { kpis, seats }
 *   vorp(test, baseline)                 → { tempo, depth, safety, score }
 *
 * A cell is one benchmark encounter repeated through a day: `{ name, fights, make(rng) → enemy specs,
 * startDistance?, severe? }`. The three KPIs are per day: rounds to clear (mean over its fights, a timeout counting
 * as the cap), the party's deepest Hit Point deficit (the largest share missing at any moment, mean over fights), and
 * failure (a character went down at any point). All the damage it took is kept beside them. Seats report their pillars per round fought.
 */
import { createKeyedRng, createRng } from "./lib/rng.mjs";
import { rate, summarize } from "./lib/stats.mjs";
import { addBooks, addSpent, perRound } from "./atoms/ledger.mjs";
import { runDay } from "./engine/day.mjs";
import { CREDIT_PILLARS, FEATURE_COUNTS, PILLARS } from "./engine/state.mjs";

/** Add one telemetry's per-feature counters into a plain `{ seat: { feature: { pillar: sum } } }`. */
function addFeatures(into, features) {
    for (const [seat, byFeature] of features) {
        const s = (into[seat] ??= {});
        for (const [feature, row] of byFeature instanceof Map ? byFeature : Object.entries(byFeature)) {
            const r = (s[feature] ??= {});
            for (const [p, v] of Object.entries(row)) r[p] = (r[p] ?? 0) + v;
        }
    }
}

export function runCell(o) {
    return summarizeTrials(simulateTrials(o), o.cell?.name);
}

/** The raw per-day samples, before summarising: what a worker sends back, and what trial blocks merge from. */
export function simulateTrials({ party, cell, trials = 10000, seed = 1, plugins = [], roundCap = 10 }) {
    const shared = createRng(seed);
    const paired = !!cell.paired;
    const raw = { trials: 0, ...(paired ? { paired } : {}), ttk: [], attrition: [], peak: [], left: [], failed: [], tpk: [], seats: {}, rounds: 0, features: {} };
    const partyMax = party.reduce((s, c) => s + c.hp + (c.companions ?? []).reduce((t, x) => t + (x.sharesHp ? 0 : x.hp), 0), 0);
    for (let t = 0; t < trials; t++) {
        // Paired days: each has dice of its own, so two runs that differ in one thing meet the same encounters, day by day.
        const rng = paired ? createKeyedRng(seed, t) : shared;
        const day = runDay({
            party,
            encounters: Array.from({ length: cell.fights ?? 3 }, () => cell.make),
            rng,
            plugins,
            roundCap,
            startDistance: cell.startDistance,
            targeting: cell.targeting,
            severe: cell.severe,
            budgetFights: cell.budgetFights,
            restMinutes: cell.restMinutes,
            untilHealed: cell.untilHealed,
            ledger: cell.ledger,
        });
        const fights = day.fights;
        const rounds = fights.reduce((s, f) => s + f.rounds, 0);
        raw.trials += 1;
        raw.ttk.push(rounds / fights.length);
        let taken = 0;
        for (const c of party) taken += day.telemetry.seat(c.seat ?? c.id).damageTaken;
        raw.attrition.push(taken / partyMax / fights.length);
        // How deep each fight cut, and what was still missing as the later ones began.
        raw.peak.push(fights.reduce((s, f) => s + f.peak, 0) / fights.length);
        raw.left.push(fights.length > 1 ? fights.slice(1).reduce((s, f) => s + f.left, 0) / (fights.length - 1) : 0);
        raw.failed.push(fights.some((f) => f.downs > 0));
        raw.tpk.push(fights.some((f) => f.outcome === "tpk"));
        raw.rounds += rounds;
        addFeatures(raw.features, day.telemetry.features);
        if (day.telemetry.ledger) {
            addBooks((raw.ledger ??= {}), day.telemetry.ledger.books);
            addSpent((raw.spent ??= {}), day.telemetry.ledger.spent);
            addSpent((raw.choices ??= {}), day.telemetry.ledger.choices);
        }
        for (const [seat, pillars] of day.telemetry.seats) {
            raw.seats[seat] ??= Object.fromEntries(PILLARS.map((p) => [p, []]));
            for (const p of PILLARS) raw.seats[seat][p].push(pillars[p] / Math.max(1, rounds));
        }
    }
    return raw;
}

/** Concatenate trial blocks' raw samples, in block order. */
export function mergeTrials(blocks) {
    const out = { trials: 0, ...(blocks.some((r) => r.paired) ? { paired: true } : {}), ttk: [], attrition: [], peak: [], left: [], failed: [], tpk: [], seats: {}, rounds: 0, features: {} };
    for (const r of blocks) {
        out.trials += r.trials;
        out.rounds += r.rounds ?? 0;
        addFeatures(out.features, Object.entries(r.features ?? {}));
        if (r.ledger) addBooks((out.ledger ??= {}), r.ledger);
        if (r.spent) addSpent((out.spent ??= {}), r.spent);
        if (r.choices) addSpent((out.choices ??= {}), r.choices);
        for (const k of ["ttk", "attrition", "peak", "left", "failed", "tpk"]) out[k].push(...r[k]);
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
    // Per-feature credit, per round fought over every day (a feature's total over the cell's total rounds).
    const features = {};
    const rounds = Math.max(1, raw.rounds ?? 0);
    for (const [seat, byFeature] of Object.entries(raw.features ?? {})) {
        features[seat] = {};
        for (const [feature, row] of Object.entries(byFeature)) {
            const perRound = Object.fromEntries(CREDIT_PILLARS.map((p) => [p, (row[p] ?? 0) / rounds]));
            // Counts (actions a free Sustain saved) ride along, per round, outside the credit.
            const counts = Object.fromEntries(FEATURE_COUNTS.filter((p) => row[p]).map((p) => [p, row[p] / rounds]));
            features[seat][feature] = { ...perRound, ...counts, credit: CREDIT_PILLARS.reduce((s, p) => s + perRound[p], 0) };
        }
    }
    return {
        cell: name,
        trials: raw.trials,
        kpis: { ttk: summarize(raw.ttk), attrition: summarize(raw.attrition), peak: summarize(raw.peak), left: summarize(raw.left), failure: rate(raw.failed), tpk: rate(raw.tpk) },
        seats,
        features,
        ...(raw.ledger ? { ledger: perRound(raw.ledger, rounds), spent: perRound(raw.spent, rounds), choices: raw.choices } : {}),
        ...(raw.paired ? { days: { ttk: raw.ttk, attrition: raw.attrition, peak: raw.peak, left: raw.left, failed: raw.failed.map(Number), tpk: raw.tpk.map(Number) } } : {}),
    };
}

/**
 * Value over replacement: the same cell run with the class under test in the fourth seat and with the neutral
 * replacement there. Each KPI's improvement is a share (rounds saved over the baseline's rounds; how much shallower the
 * party's deepest Hit Point deficit; days that ended with nobody down), and the score is their mean, in points out of 100.
 * Healing in a fight counts, as it keeps the deficit down; healing after the last blow earns nothing (Docs/adr/0015).
 */
export function vorp(test, baseline) {
    const tempo = (baseline.kpis.ttk.mean - test.kpis.ttk.mean) / baseline.kpis.ttk.mean;
    const depth = baseline.kpis.peak.mean - test.kpis.peak.mean;
    const safety = baseline.kpis.failure - test.kpis.failure;
    return { tempo, depth, safety, score: (100 * (tempo + depth + safety)) / 3 };
}

/** The score Bands v1 to v4 used: all the damage the party took in place of its deepest deficit, so that healing never counts. Kept to compare with them. */
export function vorpTaken(test, baseline) {
    const { tempo, safety } = vorp(test, baseline);
    const attrition = baseline.kpis.attrition.mean - test.kpis.attrition.mean;
    return { tempo, attrition, safety, score: (100 * (tempo + attrition + safety)) / 3 };
}

/**
 * A Build's bad days, from a paired run: `p10`, a day only one in ten is worse than, by how long its fights took and what they
 * cost; and `worst`, the mean score of the worst tenth of days. Someone going down is all or nothing and a third of a score, so
 * `p10` leaves it out: with it, 9% of such days and 11% would read as two different classes.
 */
export function badDays(result, baseline) {
    const d = result.days;
    if (!d?.ttk.length) return null;
    const [rounds, lost, down] = [baseline.kpis.ttk.mean, baseline.kpis.peak.mean, baseline.kpis.failure];
    const ran = d.ttk.map((t, i) => (rounds - t) / rounds + lost - d.peak[i]);
    const whole = ran.map((x, i) => (100 * (x + down - d.failed[i])) / 3).sort((a, b) => a - b);
    const tenth = whole.slice(0, Math.max(1, Math.round(whole.length / 10)));
    return { p10: summarize(ran.map((x) => (100 * x) / 2)).p10, worst: tenth.reduce((s, x) => s + x, 0) / tenth.length };
}

/**
 * Two paired runs of one cell, day against day: how far `test` is from `base` in VORP points, and the standard error of
 * that difference. `rounds` is the Replacement's mean rounds, which tempo is a share of.
 */
export function pairedDelta(test, base, rounds) {
    const a = test.days;
    const b = base.days;
    if (!a || !b) throw new Error("pairedDelta needs two paired runs (--paired)");
    if (test.cell !== base.cell || a.ttk.length !== b.ttk.length) throw new Error(`pairedDelta: ${test.cell} over ${a.ttk.length} days is not ${base.cell} over ${b.ttk.length}`);
    const d = summarize(a.ttk.map((t, i) => (100 * ((b.ttk[i] - t) / rounds + b.peak[i] - a.peak[i] + b.failed[i] - a.failed[i])) / 3));
    return { delta: d.mean, se: d.sd / Math.sqrt(d.n), n: d.n };
}

/** Where a score sits against the Band — the spread Paizo's classes reach in the same cell. */
export function bandPosition(score, band) {
    if (score > band.max) return "above";
    if (score < band.min) return "below";
    return "inside";
}
