/**
 * Resumable runs (ADR 0012, #128): every finished cell — one Build at one level in one encounter, at a trial count
 * and a seed — is kept on disk, keyed by a hash of the engine's files, the Build's spec as built (data and the code
 * of its actions and plugins), and the run's arguments. A rerun skips what is cached; a changed engine or spec
 * changes its own keys and runs again. `SIM_CACHE` moves the folder; `SIM_NO_CACHE=1` turns it off.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { runCellParallel } from "./parallel.mjs";
import { buildSeat } from "./seat.mjs";

const SIM = path.dirname(url.fileURLToPath(import.meta.url));
export const CACHE_DIR = process.env.SIM_CACHE ? path.resolve(process.env.SIM_CACHE) : path.join(SIM, ".cache");

let engineHash = null;
/** The engine's own files: every module and data file under sim/, except the cache and the Band (an output). */
export function engineVersion() {
    if (engineHash) return engineHash;
    const h = crypto.createHash("sha256");
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
            if (entry.name.startsWith(".") || /^band(-v\d+)?\.json$/.test(entry.name)) continue;
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (/\.(mjs|json)$/.test(entry.name)) h.update(entry.name).update(fs.readFileSync(full));
        }
    };
    walk(SIM);
    return (engineHash = h.digest("hex").slice(0, 16));
}

/** A stable text of a spec: keys sorted, functions by their source, Sets and Maps as arrays. */
export function stable(value, seen = new WeakSet()) {
    if (typeof value === "function") return JSON.stringify(`fn:${value.toString()}`);
    if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
    if (seen.has(value)) return '"[cycle]"';
    seen.add(value);
    if (value instanceof Set || value instanceof Map) return stable([...value], seen);
    if (Array.isArray(value)) return `[${value.map((v) => stable(v, seen)).join(",")}]`;
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stable(value[k], seen)}`).join(",")}}`;
}

const specHashes = new Map();
async function seatHash(args) {
    const k = JSON.stringify([args.seatModule, args.level, args.subclass, args.picks]);
    if (specHashes.has(k)) return specHashes.get(k);
    const mod = await import(args.seatModule);
    const spec = buildSeat(mod, args.level, { subclass: args.subclass, picks: args.picks ?? {}, seat: "seat4" });
    const h = crypto.createHash("sha256").update(stable(spec)).digest("hex").slice(0, 16);
    specHashes.set(k, h);
    return h;
}

/** `runCellParallel`, through the cache. */
export async function runCellCached(opts) {
    if (process.env.SIM_NO_CACHE === "1") return runCellParallel(opts);
    const { args, trials, seed } = opts;
    const key = crypto.createHash("sha256")
        .update(stable({ engine: engineVersion(), seat: await seatHash(args), args: { ...args, seatModule: undefined }, module: String(opts.module), trials, seed }))
        .digest("hex").slice(0, 32);
    const file = path.join(CACHE_DIR, `${key}.json`);
    if (fs.existsSync(file)) {
        try {
            return JSON.parse(fs.readFileSync(file, "utf8"));
        } catch {
            // a half-written file from an interrupted run: run it again
        }
    }
    const result = await runCellParallel(opts);
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(result));
    fs.renameSync(tmp, file);
    return result;
}
