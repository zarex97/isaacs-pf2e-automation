/**
 * The same trials spread over worker threads. A cell's specs carry functions (policies, plugins), which cannot be
 * posted to a worker, so a worker is given a module to import instead: its export, called with `args`, returns
 * `{ party, cell, plugins?, roundCap? }`.
 *
 * Trials are cut into fixed trial blocks, each with its own seed derived from the run's seed and the block's index, and
 * merged in block order — so the result depends on the seed and the trial count, never on how many workers ran.
 *
 * The workers are a pool kept for the life of the process and reused cell after cell, so a run of many small cells
 * (a Swap screen) pays for starting threads once. Idle threads are stopped after a short wait, so a script ends
 * once its last cell is done.
 */
import os from "node:os";
import { Worker } from "node:worker_threads";
import { mergeTrials, summarizeTrials } from "./run.mjs";

export const BLOCK = 250;

export function blockSeed(seed, index) {
    return (Math.imul(seed, 100003) + Math.imul(index + 1, 2654435761)) >>> 0;
}

const pool = [];
const idle = [];
const waiting = [];
const pending = new Map();
let nextId = 0;

function spawn() {
    const worker = new Worker(new URL("./worker.mjs", import.meta.url));
    worker.on("message", (msg) => {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        release(worker);
        if (!p) return;
        if (msg.error) p.reject(new Error(msg.error));
        else p.resolve(msg);
    });
    worker.on("error", (err) => {
        for (const [id, p] of pending) if (p.worker === worker) { pending.delete(id); p.reject(err); }
    });
    pool.push(worker);
    return worker;
}

let idleTimer = null;
function release(worker) {
    const next = waiting.shift();
    if (next) return next(worker);
    idle.push(worker);
    if (idle.length === pool.length && !pending.size) {
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
            if (idle.length === pool.length && !pending.size) closePool();
        }, 1500);
        idleTimer.unref();
    }
}

function acquire(limit) {
    clearTimeout(idleTimer);
    if (idle.length) return Promise.resolve(idle.pop());
    if (pool.length < limit) return Promise.resolve(spawn());
    return new Promise((resolve) => waiting.push(resolve));
}

async function runBlock(job, block, limit) {
    const worker = await acquire(limit);
    const id = nextId++;
    return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject, worker });
        worker.postMessage({ id, job, block });
    });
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
    const blocks = [];
    for (let i = 0, left = trials; left > 0; i++, left -= BLOCK) blocks.push({ index: i, trials: Math.min(BLOCK, left), seed: blockSeed(seed, i) });
    // A Shard's own thread only hands out work: every core may play.
    const limit = Math.max(1, o.workers ?? os.cpus().length - (process.env.SIM_SHARD ? 0 : 1));
    const job = { module: String(o.module), exportName: o.export ?? "default", args: o.args, key: JSON.stringify([String(o.module), o.export ?? "default", o.args]) };
    const done = await Promise.all(blocks.map((s) => runBlock(job, s, limit)));
    return summarizeTrials(mergeTrials(done.map((d) => d.raw)), done[0]?.name);
}

/** Stop the pool's threads (tests and scripts that want to exit at once). */
export async function closePool() {
    await Promise.all(pool.splice(0).map((w) => w.terminate()));
    idle.length = 0;
}
