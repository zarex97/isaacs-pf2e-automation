/**
 * A class family through the benchmark matrix: every Subclass of one spec in the fourth seat, each cell sharing one
 * replacement baseline, so siblings differ only by the subclass. What a homebrew class's report is built from — its
 * Band position per Subclass, the spread between them, Coverage, the pillars and the features that earned them.
 *
 *   runFamily({ seatModule, subclasses?, levels?, cells?, trials?, seed?, workers?, onProgress? }) → { rows, coverage }
 *
 * `coverage[subclass][level]` is what the spec's `build(level, { subclass }).coverage` says it modelled and left out:
 * `{ modelled: [names], unmodelled: [{ item, what }] }` (empty when a spec does not report it).
 */
import { runCellCached as runCellParallel } from "./cache.mjs";
import { vorp } from "./run.mjs";
import { benchOf } from "./bench.mjs";
import { BENCHMARK_LEVELS, MATRIX } from "./enemies.mjs";
import { REPLACEMENT } from "./matrix.mjs";

const SETUP = new URL("./setup.mjs", import.meta.url);

export async function runFamily(o) {
    const mod = await import(o.seatModule);
    const subclasses = o.subclasses ?? mod.meta?.subclasses ?? [mod.meta?.defaultSubclass];
    const levels = o.levels ?? BENCHMARK_LEVELS;
    const cells = (o.cells ?? MATRIX.map((m) => m.id)).map((id) => MATRIX.find((m) => m.id === id));
    const common = { trials: o.trials ?? 2000, seed: o.seed ?? 1, workers: o.workers };
    // A spec may say at which levels each of its versions is worth playing (`meta.levels`, removal-official.mjs); all of them otherwise.
    const plays = (sub, level) => !mod.meta?.levels?.[sub] || mod.meta.levels[sub].includes(level);
    const total = cells.length * levels.reduce((s, l) => s + 1 + subclasses.filter((sub) => plays(sub, l)).length, 0);
    let done = 0;

    const coverage = {};
    for (const sub of subclasses) {
        coverage[sub] = {};
        for (const level of levels) coverage[sub][level] = mod.build(level, { subclass: sub, seat: "seat4" }).coverage ?? { modelled: [], unmodelled: [] };
    }

    const rows = [];
    for (const level of levels) {
        for (const entry of cells) {
            const run = (seatModule, subclass) => runCellParallel({ module: SETUP, args: { level, cellId: entry.id, seatModule, subclass, picks: o.picks, ...benchOf(o) }, ...common });
            const baseline = await run(o.replacement ?? REPLACEMENT);
            o.onProgress?.(++done, total, `${entry.id} @ ${level} replacement`);
            for (const subclass of subclasses) {
                if (!plays(subclass, level)) continue;
                const test = await run(o.seatModule, subclass);
                o.onProgress?.(++done, total, `${entry.id} @ ${level} ${subclass}`);
                rows.push({ level, cell: entry.id, entry, subclass, test, baseline, vorp: vorp(test, baseline) });
            }
        }
    }
    return { subclasses, levels, cells: cells.map((c) => c.id), rows, coverage };
}

/** A cell's sibling spread, and the two subclasses at its ends. */
export function spreadOf(rows) {
    const sorted = [...rows].sort((a, b) => b.vorp.score - a.vorp.score);
    const top = sorted[0];
    const bottom = sorted.at(-1);
    return { spread: top.vorp.score - bottom.vorp.score, top: top.subclass, bottom: bottom.subclass, high: top.vorp.score, low: bottom.vorp.score };
}

/**
 * The share of a Build its verdict rests on, over every item it names: an item modelled whole counts 1, one modelled
 * with some of it left out ½, one not modelled at all 0.
 */
export function coverageShare(c) {
    const partial = new Set((c?.unmodelled ?? []).map((u) => u.item));
    const modelled = new Set(c?.modelled ?? []);
    const items = new Set([...modelled, ...partial]);
    if (!items.size) return null;
    let sum = 0;
    for (const item of items) sum += modelled.has(item) ? (partial.has(item) ? 0.5 : 1) : 0;
    return sum / items.size;
}
