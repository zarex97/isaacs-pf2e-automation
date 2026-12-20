/**
 * The Band: the spread of VORP that Paizo's own classes reach in each cell at each Benchmark level, and the spread
 * between the subclasses of one Paizo class — the widest of which is how far a homebrew class's siblings may sit apart.
 *
 * Computed once (`npm run sim:band`) and kept in `sim/data/band.json`, so a homebrew Build is placed against it
 * without re-running eight classes. Every class runs in the fourth seat beside the Reference party; all share one
 * replacement baseline per cell, so their scores differ only by the class.
 */
import { runCellCached as runCellParallel } from "./cache.mjs";
import { pillarsOf, standing } from "./atoms/rates.mjs";
import { badDays, vorp, vorpTaken } from "./run.mjs";
import { benchOf, partyVersion } from "./bench.mjs";
import { BENCHMARK_LEVELS, MATRIX } from "./enemies.mjs";
import { REPLACEMENT } from "./matrix.mjs";
import fs from "node:fs";

const SETUP = new URL("./setup.mjs", import.meta.url);
const classUrl = (id) => String(new URL(`./classes/${id}.mjs`, import.meta.url));

/** Band v1's eight classes (kept to recompute it; Band v2 is every Paizo class with a spec). */
export const BAND_CLASSES = ["fighter", "barbarian", "rogue", "ranger", "monk", "bard", "wizard", "druid"];

/** Band v2 (#135): every Paizo class spec in sim/classes — all but the shared helpers, the replacement and the plain caster. */
export function bandClasses() {
    const dir = new URL("./classes/", import.meta.url);
    // A class spec exports `build`; the shared helpers (paizo, casting), the replacement and the plain caster are not classes.
    return fs.readdirSync(dir)
        .filter((f) => f.endsWith(".mjs") && !["paizo.mjs", "replacement.mjs", "plain-caster.mjs", "casting.mjs"].includes(f))
        .filter((f) => /export\s+function\s+build\b/.test(fs.readFileSync(new URL(f, dir), "utf8")))
        .map((f) => f.replace(/\.mjs$/, "")).sort();
}

/** Band v2's subclass families: every class spec with two Subclasses or more. */
export async function familyClasses(classes = bandClasses()) {
    const out = [];
    for (const id of classes) if (((await import(classUrl(id))).meta?.subclasses ?? []).length >= 2) out.push(id);
    return out;
}

/** The Paizo subclass families whose spreads set the sibling tolerance. */
export const FAMILIES = ["barbarian", "kineticist", "rogue", "cleric"];

function median(values) {
    const s = [...values].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * @param o.levels, o.cells, o.trials, o.seed, o.workers, o.party
 * @param o.classes   default BAND_CLASSES
 * @param o.families  default FAMILIES (pass [] to skip the sibling spreads)
 * @param o.onProgress (done, total, label)
 * @param o.detail    an object to fill with what the Band itself leaves out: each Build's other score, bad days and pillars
 */
export async function computeBand(o = {}) {
    const levels = o.levels ?? BENCHMARK_LEVELS;
    const cells = o.cells ?? MATRIX.map((m) => m.id);
    const classes = o.classes ?? bandClasses();
    const familyIds = o.families ?? (await familyClasses(classes));
    const common = { trials: o.trials ?? 2000, seed: o.seed ?? 1, workers: o.workers };
    const bench = benchOf(o);

    const families = {};
    for (const id of familyIds) families[id] = (await import(classUrl(id))).meta.subclasses;
    const familyRuns = Object.values(families).reduce((s, subs) => s + subs.length, 0);
    const total = levels.length * cells.length * (1 + classes.length + familyRuns);
    let done = 0;
    const tick = (label) => o.onProgress?.(++done, total, label);

    const out = { version: o.version ?? 5, generated: new Date().toISOString().slice(0, 10), trials: common.trials, seed: common.seed, bench, partyVersion: partyVersion(bench.party), classes, levels, cells: {}, families: {}, tolerance: {} };
    // What each Build did beside its score (`sim/data/band-detail.json`): the exchange rates are read off it (atoms/rates.mjs).
    const detail = o.detail ?? {};
    Object.assign(detail, { version: out.version, generated: out.generated, trials: out.trials, seed: out.seed, bench, baseline: {}, builds: [] });
    const sheets = new Map();
    const keep = async (cls, sub, level, cellId, test, baseline) => {
        let b = detail.builds.find((x) => x.cls === cls && x.sub === sub);
        if (!b) detail.builds.push((b = { cls, sub, toughness: {}, at: {} }));
        if (b.toughness[level] == null) {
            if (!sheets.has(cls)) sheets.set(cls, await import(classUrl(cls)));
            if (!sheets.has(level)) sheets.set(level, (await import(REPLACEMENT)).build(level, {}));
            const [own, floor] = [sheets.get(cls).build(level, { subclass: sub ?? undefined, seat: "seat4" }), sheets.get(level)];
            b.toughness[level] = standing(own.hp, own.ac, level) / standing(floor.hp, floor.ac, level) - 1;
        }
        (b.at[level] ??= {})[cellId] = { score: vorp(test, baseline).score, scoreTaken: vorpTaken(test, baseline).score, ...(badDays(test, baseline) ?? {}), down: test.kpis.failure, tpk: test.kpis.tpk, left: test.kpis.left.mean, pillars: pillarsOf(test.seats.seat4) };
    };
    for (const level of levels) {
        out.cells[level] = {};
        detail.baseline[level] = {};
        out.tolerance[level] = {};
        for (const cellId of cells) {
            const run = (seatModule, subclass) => runCellParallel({ module: SETUP, args: { level, cellId, seatModule, subclass, ...bench }, ...common });
            const baseline = await run(REPLACEMENT);
            tick(`${cellId} @ ${level} replacement`);
            detail.baseline[level][cellId] = { rounds: baseline.kpis.ttk.mean, lost: baseline.kpis.attrition.mean, peak: baseline.kpis.peak.mean, down: baseline.kpis.failure, tpk: baseline.kpis.tpk, left: baseline.kpis.left.mean, pillars: pillarsOf(baseline.seats.seat4) };
            const members = {};
            for (const id of classes) {
                const test = await run(classUrl(id));
                members[id] = vorp(test, baseline).score;
                await keep(id, null, level, cellId, test, baseline);
                tick(`${cellId} @ ${level} ${id}`);
            }
            const scores = Object.values(members);
            out.cells[level][cellId] = { members, min: Math.min(...scores), max: Math.max(...scores), median: median(scores) };

            let widest = 0;
            for (const [family, subclasses] of Object.entries(families)) {
                const subs = {};
                for (const sub of subclasses) {
                    const test = await run(classUrl(family), sub);
                    subs[sub] = vorp(test, baseline).score;
                    await keep(family, sub, level, cellId, test, baseline);
                    tick(`${cellId} @ ${level} ${family}/${sub}`);
                }
                const v = Object.values(subs);
                const spread = Math.max(...v) - Math.min(...v);
                ((out.families[family] ??= {})[level] ??= {})[cellId] = { members: subs, spread };
                widest = Math.max(widest, spread);
            }
            out.tolerance[level][cellId] = widest;
        }
    }
    return out;
}

/** Where a score sits against a cell's Band: above, inside or below. */
export function positionIn(band, score) {
    if (!band) return null;
    if (score > band.max) return "above";
    if (score < band.min) return "below";
    return "inside";
}
