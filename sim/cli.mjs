#!/usr/bin/env node
/**
 * npm run sim -- <class> [--subclass id | --family [--subclasses a,b]] [--levels 1,5,10,15,20] [--cells boss-moderate,…]
 *                        [--trials 2000] [--seed 1] [--workers n] [--out path.md] [--json path.json] [--no-band]
 *
 * <class> is a spec module: a name under sim/classes/ ("fighter") or a path to one (a homebrew repo's spec).
 * Writes the Build's report as Markdown — to --out, or to stdout. With --family, every Subclass of the spec runs
 * against one shared baseline and the report is the family's (sim/family.mjs, renderFamily); --json also keeps the
 * raw rows for a later re-render.
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { runBuild } from "./matrix.mjs";
import { coverageShare, runFamily, spreadOf } from "./family.mjs";
import { renderBuild, renderFamily } from "./report.mjs";

const args = process.argv.slice(2);
const flag = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : fallback;
};
const BARE = new Set(["--family", "--no-band"]);
const target = args.find((a, i) => !a.startsWith("--") && (i === 0 || !args[i - 1].startsWith("--") || BARE.has(args[i - 1])));
if (!target) {
    console.error("usage: npm run sim -- <class | path/to/spec.mjs> [--subclass id | --family] [--levels 1,5] [--cells …] [--trials n] [--out file.md]");
    process.exit(2);
}
const here = path.dirname(url.fileURLToPath(import.meta.url));
const file = fs.existsSync(target) ? path.resolve(target) : path.join(here, "classes", `${target}.mjs`);
if (!fs.existsSync(file)) {
    console.error(`No spec module at ${file}`);
    process.exit(2);
}
const seatModule = String(url.pathToFileURL(file));
const mod = await import(seatModule);
const common = {
    seatModule,
    levels: flag("levels")?.split(",").map(Number),
    cells: flag("cells")?.split(","),
    trials: Number(flag("trials", 2000)),
    seed: Number(flag("seed", 1)),
    workers: flag("workers") ? Number(flag("workers")) : undefined,
    onProgress: (done, total, label) => process.stderr.write(`\r  ${done}/${total} ${label}`.padEnd(70)),
};
const started = Date.now();
const bandFile = path.join(here, "data", "band.json");
const band = fs.existsSync(bandFile) && !args.includes("--no-band") ? JSON.parse(fs.readFileSync(bandFile, "utf8")) : null;

let md;
if (args.includes("--family")) {
    const family = await runFamily({ ...common, subclasses: flag("subclasses")?.split(",") });
    process.stderr.write(`\n  done in ${((Date.now() - started) / 1000).toFixed(0)} s\n`);
    const json = flag("json");
    if (json) {
        fs.mkdirSync(path.dirname(path.resolve(json)), { recursive: true });
        const slim = { ...family, rows: family.rows.map(({ entry, baseline, ...r }) => r) };
        fs.writeFileSync(json, `${JSON.stringify(slim)}\n`);
    }
    md = renderFamily({ meta: mod.meta, family, band, spreadOf, coverageShare });
} else {
    const subclass = flag("subclass", mod.meta?.defaultSubclass);
    const rows = await runBuild({ ...common, subclass });
    process.stderr.write(`\n  done in ${((Date.now() - started) / 1000).toFixed(0)} s\n`);
    md = renderBuild({ meta: mod.meta, subclass, rows, band });
}
const out = flag("out");
if (out) {
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(out, md);
    console.error(`  wrote ${out}`);
} else {
    process.stdout.write(md);
}
