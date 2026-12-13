/**
 * The same trials spread over worker threads. A cell's specs carry functions (policies, plugins), which cannot be
 * posted to a worker, so a worker is given a module to import instead: its export, called with `args`, returns
 * `{ party, cell, plugins?, roundCap? }`.
 *
 * Trials are cut into fixed shards, each with its own seed derived from the run's seed and the shard's index, and
 * merged in shard order — so the result depends on the seed and the trial count, never on how many workers ran.
 */
import os from "node:os";
import { Worker } from "node:worker_threads";
import { mergeTrials, summarizeTrials } from "./run.mjs";

export const SHARD = 250;

export function shardSeed(seed, index) {
    return (Math.imul(seed, 100003) + Math.imul(index + 1, 2654435761)) >>> 0;
}

/**
 * @param o.module   URL of the module that builds the cell
 * @param o.export   its export (default "default")
 * @param o.args     passed to that export
 * @param o.trials, o.seed
 * @param o.workers  threads (default: cores − 1)
 */
export async function runCellParallel(o) {
    const trials = o.trials ?? 10000;
    const seed = o.seed ?? 1;
    const shards = [];
    for (let i = 0, left = trials; left > 0; i++, left -= SHARD) shards.push({ index: i, trials: Math.min(SHARD, left), seed: shardSeed(seed, i) });
    const results = new Array(shards.length);
    const threads = Math.max(1, Math.min(o.workers ?? os.cpus().length - 1, shards.length));
    let next = 0;
    let name;
    await Promise.all(Array.from({ length: threads }, () => new Promise((resolve, reject) => {
        const worker = new Worker(new URL("./worker.mjs", import.meta.url), { workerData: { module: String(o.module), exportName: o.export ?? "default", args: o.args } });
        const feed = () => {
            if (next >= shards.length) return worker.postMessage(null);
            worker.postMessage(shards[next++]);
        };
        worker.on("message", (msg) => {
            if (msg.ready) return feed();
            results[msg.index] = msg.raw;
            name = msg.name;
            feed();
        });
        worker.on("error", reject);
        worker.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`sim worker exited with ${code}`))));
    })));
    return summarizeTrials(mergeTrials(results), name);
}
