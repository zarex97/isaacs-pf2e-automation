#!/usr/bin/env node
/**
 * npm run sim:band -- [--trials 2000] [--levels 1,5,10,15,20] [--cells …] [--workers n] [--no-families]
 *
 * Runs Paizo's eight Band classes and the four subclass families through the matrix, then writes
 * `sim/data/band.json` (what Builds are placed against) and `Docs/sim/band.md` (the readable version).
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { computeBand } from "./band.mjs";
import { renderBand } from "./report.mjs";

const args = process.argv.slice(2);
const flag = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : fallback;
};
const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");
const started = Date.now();
const band = await computeBand({
    trials: Number(flag("trials", 2000)),
    seed: Number(flag("seed", 1)),
    levels: flag("levels")?.split(",").map(Number),
    cells: flag("cells")?.split(","),
    workers: flag("workers") ? Number(flag("workers")) : undefined,
    families: args.includes("--no-families") ? [] : undefined,
    onProgress: (done, total, label) => process.stderr.write(`\r  ${done}/${total} ${label}`.padEnd(80)),
});
process.stderr.write(`\n  done in ${((Date.now() - started) / 60000).toFixed(1)} min\n`);
const json = path.join(root, "sim", "data", "band.json");
fs.writeFileSync(json, `${JSON.stringify(band, null, 1)}\n`);
const md = path.join(root, "Docs", "sim", "band.md");
fs.mkdirSync(path.dirname(md), { recursive: true });
fs.writeFileSync(md, renderBand(band));
console.error(`  wrote ${path.relative(root, json)} and ${path.relative(root, md)}`);
