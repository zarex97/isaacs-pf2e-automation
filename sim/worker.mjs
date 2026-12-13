/** One Simulator worker: builds its cell once, then runs whatever shards it is sent (sim/parallel.mjs). */
import { parentPort, workerData } from "node:worker_threads";
import { simulateTrials } from "./run.mjs";

const mod = await import(workerData.module);
const setup = await mod[workerData.exportName](workerData.args);
parentPort.on("message", (shard) => {
    if (!shard) return process.exit(0);
    const raw = simulateTrials({ ...setup, trials: shard.trials, seed: shard.seed });
    parentPort.postMessage({ index: shard.index, raw, name: setup.cell?.name });
});
parentPort.postMessage({ ready: true });
