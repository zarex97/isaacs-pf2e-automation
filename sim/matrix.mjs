/**
 * A Build through the benchmark matrix: every chosen cell at every chosen level, each run twice — with the Build in
 * the fourth seat and with the replacement there — and scored as VORP.
 */
import { runCellCached as runCellParallel } from "./cache.mjs";
import { vorp } from "./run.mjs";
import { benchOf } from "./bench.mjs";
import { BENCHMARK_LEVELS, MATRIX } from "./enemies.mjs";

const SETUP = new URL("./setup.mjs", import.meta.url);
export const REPLACEMENT = String(new URL("./classes/replacement.mjs", import.meta.url));

/**
 * @param o.seatModule  URL (string) of the class spec module under test
 * @param o.subclass, o.picks
 * @param o.levels      default the five Benchmark levels
 * @param o.cells       matrix cell ids, default all six
 * @param o.trials, o.seed, o.workers
 * @param o.onProgress  (done, total, label) → void
 */
export async function runBuild(o) {
    const levels = o.levels ?? BENCHMARK_LEVELS;
    const cells = (o.cells ?? MATRIX.map((m) => m.id)).map((id) => MATRIX.find((m) => m.id === id));
    const rows = [];
    const total = levels.length * cells.length * 2;
    let done = 0;
    for (const level of levels) {
        for (const entry of cells) {
            const common = { trials: o.trials ?? 2000, seed: o.seed ?? 1, workers: o.workers };
            const args = { level, cellId: entry.id, subclass: o.subclass, picks: o.picks, ...benchOf(o) };
            const test = await runCellParallel({ module: SETUP, args: { ...args, seatModule: o.seatModule }, ...common });
            o.onProgress?.(++done, total, `${entry.id} @ ${level} (build)`);
            const baseline = await runCellParallel({ module: SETUP, args: { ...args, seatModule: o.replacement ?? REPLACEMENT, subclass: undefined, picks: undefined }, ...common });
            o.onProgress?.(++done, total, `${entry.id} @ ${level} (replacement)`);
            rows.push({ level, cell: entry.id, entry, test, baseline, vorp: vorp(test, baseline) });
        }
    }
    return rows;
}
