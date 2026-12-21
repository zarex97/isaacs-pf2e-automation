/**
 * Resumable runs (ADR 0012, #128): every finished cell — one Build at one level in one encounter, at a trial count
 * and a seed — is kept on disk, keyed by a hash of the engine's files, the Build's spec as built (data and the code
 * of its actions and plugins), and the run's arguments. A rerun skips what is cached; a changed engine or spec
 * changes its own keys and runs again. `SIM_CACHE` moves the folder; `SIM_NO_CACHE=1` turns it off.
 *
 * A Spread run (Docs/simulator.md): with `SIM_SHARD=k/n` a cell missing from the cache is run only by the Shard its
 * key falls in. The command walks every item with a stand-in for each result (`STAND_IN`), so its own output is
 * meaningless, while the Shard's own cells run side by side behind it; `settleShard` waits for them. The Shards' caches, merged, hold each cell once. `SIM_CACHE_ONLY=1` then refuses
 * to run anything, so a report written from the merge is the same as one run on a single machine, or an error.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { runCellParallel } from "./parallel.mjs";
import { PILLARS } from "./engine/state.mjs";
import { buildSeat } from "./seat.mjs";

const SIM = path.dirname(url.fileURLToPath(import.meta.url));
export const CACHE_DIR = process.env.SIM_CACHE ? path.resolve(process.env.SIM_CACHE) : path.join(SIM, ".cache");

/** What runs write and no fight reads: a Band, the rates and prices read off one, and the cards built from them (sim/index/). */
const OUTPUT = /^(band(-v\d+|-detail)?|rates|prices|precedents|trial-feats|blind-feats)\.json$/;

let engineHash = null;
/** The engine's own files: every module and data file under sim/, except the cache and what runs write. */
export function engineVersion() {
    if (engineHash) return engineHash;
    const h = crypto.createHash("sha256");
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
            if (entry.name.startsWith(".") || OUTPUT.test(entry.name)) continue;
            // Nor does a fight read a draft but as its seat's spec, which is in the key itself.
            if ((dir === SIM && entry.name === "index") || entry.name === "drafts") continue;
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

/** `SIM_SHARD` as `{ k, n }`, or null. Read at each call, so a CLI may set it after importing this module. */
export function shardOf(env = process.env.SIM_SHARD) {
    if (!env) return null;
    const m = /^(\d+)\/(\d+)$/.exec(env);
    if (!m || Number(m[2]) < 1 || Number(m[1]) >= Number(m[2])) throw new Error(`SIM_SHARD must read k/n with 0 ≤ k < n, not "${env}"`);
    return { k: Number(m[1]), n: Number(m[2]) };
}

/** The Shard of n a cache key belongs to: every key in exactly one, whatever order the items are met in. */
export function shardOfKey(key, n) {
    return parseInt(key.slice(0, 8), 16) % n;
}

/** What this process did with the cells it was asked for. */
export const cacheStats = { hits: 0, ran: 0, deferred: 0 };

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
            const cached = JSON.parse(fs.readFileSync(file, "utf8"));
            cacheStats.hits++;
            return cached;
        } catch {
            // a half-written file from an interrupted run: run it again
        }
    }
    if (process.env.SIM_CACHE_ONLY === "1") throw new Error(`SIM_CACHE_ONLY: cell ${key} is not in ${CACHE_DIR} — a Shard of the Spread run did not finish`);
    const shard = shardOf();
    if (shard && shardOfKey(key, shard.n) !== shard.k) {
        cacheStats.deferred++;
        return STAND_IN;
    }
    if (shard && running.has(file)) return STAND_IN;
    cacheStats.ran++;
    const result = runCellParallel(opts).then((r) => store(file, r));
    if (!shard) return result;
    // A rejection is for `settleShard` to raise, not for the runtime to die of first.
    result.catch(() => {});
    running.set(file, result);
    return STAND_IN;
}

function store(file, result) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(result));
    fs.renameSync(tmp, file);
    return result;
}

/** A Shard's own cells, on their way, by cache file. */
const running = new Map();

/** Wait until every cell of this Shard is in the cache. */
export async function settleShard() {
    const done = await Promise.allSettled(running.values());
    running.clear();
    const failed = done.find((r) => r.status === "rejected");
    if (failed) throw failed.reason;
}

/** What a Shard's walk is handed for every cell: a result's shape, with nothing in it. */
const ZERO = { n: 0, mean: 0, median: 0, p10: 0, p90: 0, sd: 0 };
const SEAT = Object.freeze(Object.fromEntries(PILLARS.map((p) => [p, ZERO])));
export const STAND_IN = Object.freeze({ cell: "stand-in", trials: 0, kpis: { ttk: { ...ZERO, mean: 1 }, attrition: ZERO, peak: ZERO, left: ZERO, failure: 0, tpk: 0 }, seats: { seat4: SEAT }, features: {} });
