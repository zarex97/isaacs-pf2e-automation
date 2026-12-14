/**
 * One Simulator worker in the pool (sim/parallel.mjs): it runs whatever trial block it is sent, building each job's cell
 * once and keeping it while further blocks of that job arrive.
 */
import { parentPort } from "node:worker_threads";
import { simulateTrials } from "./run.mjs";

const setups = new Map();
async function setupFor(job) {
    if (!setups.has(job.key)) {
        const mod = await import(job.module);
        setups.set(job.key, await mod[job.exportName](job.args));
        // A pool lives across many cells: keep only the last few cells' setups.
        if (setups.size > 4) setups.delete(setups.keys().next().value);
    }
    return setups.get(job.key);
}
parentPort.on("message", async (msg) => {
    if (!msg) return process.exit(0);
    try {
        const setup = await setupFor(msg.job);
        const raw = simulateTrials({ ...setup, trials: msg.block.trials, seed: msg.block.seed });
        parentPort.postMessage({ id: msg.id, raw, name: setup.cell?.name });
    } catch (err) {
        parentPort.postMessage({ id: msg.id, error: String(err?.stack ?? err) });
    }
});
