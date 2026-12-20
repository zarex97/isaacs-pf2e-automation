#!/usr/bin/env node
/**
 * npm run sim:band -- [--trials 2000] [--levels 1,5,10,15,20] [--cells …] [--workers n] [--no-families] [--v1]
 *                      [--archive v1] [--party full|no-healer|classic] [--roster bestiary|synthetic] [--targeting priority|expected] [--gear standard|none] [--rest healed|short] [--paired] [--shard k/n | --cache-only]
 *
 * Runs every Paizo class spec (Band v5; `--v1` for the original eight and four families) and every class with two
 * Subclasses or more through the matrix, then writes `sim/data/band.json` (what Builds are placed against) and
 * `Docs/sim/band.md` (the readable version), with each Build's bad days and pillars in `sim/data/band-detail.json` and the
 * exchange rates read off them (`sim/data/rates.json`, `Docs/sim/rates.md`). `--paired` gives each day dice of its own. `--archive v1` first keeps the current Band as `band-v1.json` /
 * `band-v1.md`, and the new report says how far each cell moved. Every cell goes through the run cache, so an
 * interrupted run resumes. `--shard k/n` runs one Shard of a Spread run and writes nothing but the cache;
 * `--cache-only` writes the Band from a merged cache and fails on any cell missing from it (sim/cache.mjs).
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { BAND_CLASSES, FAMILIES, computeBand } from "./band.mjs";
import { renderBand, renderBandMove } from "./report.mjs";
import { cacheStats, settleShard } from "./cache.mjs";
import { writeRates } from "./atoms/rates.mjs";

const args = process.argv.slice(2);
const flag = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : fallback;
};
const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");
const json = path.join(root, "sim", "data", "band.json");
const md = path.join(root, "Docs", "sim", "band.md");
if (flag("shard")) process.env.SIM_SHARD = flag("shard");
if (args.includes("--cache-only")) process.env.SIM_CACHE_ONLY = "1";
const sharded = Boolean(process.env.SIM_SHARD);
const archive = flag("archive");
let previous = null;
if (archive && !sharded && fs.existsSync(json)) {
    previous = JSON.parse(fs.readFileSync(json, "utf8"));
    fs.copyFileSync(json, path.join(root, "sim", "data", `band-${archive}.json`));
    if (fs.existsSync(md)) fs.copyFileSync(md, path.join(root, "Docs", "sim", `band-${archive}.md`));
}
const v1 = args.includes("--v1");
const started = Date.now();
const detail = {};
const band = await computeBand({
    trials: Number(flag("trials", 2000)),
    seed: Number(flag("seed", 1)),
    levels: flag("levels")?.split(",").map(Number),
    cells: flag("cells")?.split(","),
    workers: flag("workers") ? Number(flag("workers")) : undefined,
    party: flag("party"),
    roster: flag("roster"),
    targeting: flag("targeting"),
    gear: flag("gear"),
    rest: flag("rest"),
    families: args.includes("--no-families") ? [] : v1 ? FAMILIES : undefined,
    classes: v1 ? BAND_CLASSES : undefined,
    version: v1 ? 1 : 5,
    paired: args.includes("--paired"),
    detail,
    onProgress: (done, total, label) => process.stderr.write(`\r  ${done}/${total} ${label}`.padEnd(80)),
});
process.stderr.write(`\n  done in ${((Date.now() - started) / 60000).toFixed(1)} min\n`);
if (sharded) {
    await settleShard();
    console.error(`  Shard ${process.env.SIM_SHARD}: ran ${cacheStats.ran} cells, ${cacheStats.hits} from the cache, left ${cacheStats.deferred} to other Shards`);
    process.exit(0);
}
fs.writeFileSync(json, `${JSON.stringify(band, null, 1)}\n`);
// Three decimals are finer than any of these figures is known.
if (!v1) fs.writeFileSync(path.join(root, "sim", "data", "band-detail.json"), `${JSON.stringify(detail, (k, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v))}\n`);
fs.mkdirSync(path.dirname(md), { recursive: true });
fs.writeFileSync(md, renderBand(band) + (previous ? `\n${renderBandMove(previous, band, archive)}` : ""));
if (!v1 && !flag("levels") && !flag("cells")) {
    const { r2, miss } = writeRates();
    console.error(`  exchange rates: ${Math.round(100 * r2)}% explained on classes left out, ${miss.toFixed(2)} points missed a cell`);
}
console.error(`  wrote ${path.relative(root, json)} and ${path.relative(root, md)}`);
