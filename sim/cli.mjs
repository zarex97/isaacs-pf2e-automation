#!/usr/bin/env node
/**
 * npm run sim -- <class> [--subclass id | --family [--subclasses a,b] | --removal | --swaps [--subclass id] | --lines 2=a,6=b/1=c [--subclass id]] [--levels 1,5,10,15,20] [--cells boss-moderate,…]
 *                        [--trials 2000] [--seed 1] [--workers n] [--out path.md] [--json path.json] [--no-band]
 *                        [--party full|no-healer|classic] [--roster bestiary|synthetic] [--targeting priority|expected] [--gear standard|none] [--rest healed|short] [--shard k/n | --cache-only]
 *
 * <class> is a spec module: a name under sim/classes/ ("fighter") or a path to one (a homebrew repo's spec).
 * Writes the Build's report as Markdown — to --out, or to stdout. With --family, every Subclass of the spec runs
 * against one shared baseline and the report is the family's (sim/family.mjs, renderFamily); --json also keeps the
 * raw rows for a later re-render.
 *
 * `--lines` measures whole lines, several Slots changed at once (sim/swaps.mjs, runLines): picks parted by commas, lines by a slash.
 *
 * `--paired` gives each simulated day a seed of its own and keeps every day's result (`--json`), so two Builds can be compared
 * day by day (run.mjs, pairedDelta): a small difference shows through the noise the two share.
 *
 * `--ledger` keeps what each Atom of the class under test did (sim/atoms/): in the rows `--json` writes, and with `--family`
 * as the report (atoms/report.mjs), in place of the family's own.
 *
 * `--removal` runs a removal spec (sim/removal.mjs): a Build without each of its features, over paired days, and what each loses.
 *
 * `--layers` plays classes in three layers (sim/layers.mjs): `<class>` is then sim/layer-seat.mjs.
 *
 * `--probes base|double|tax|sweeps|corners|allies` plays a pass of the Price book (sim/atoms/passes.mjs): `<class>` is then
 * sim/atoms/probe-seat.mjs, with `--removal`. `node sim/atoms/prices.mjs` reads the prices off the rows `--json` kept.
 *
 * `--shard k/n` runs one Shard of a Spread run: only its own cells, into the cache, and no report. `--cache-only`
 * writes the report from a merged cache and fails on any cell missing from it (sim/cache.mjs).
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { runBuild } from "./matrix.mjs";
import { coverageShare, runFamily, spreadOf } from "./family.mjs";
import { renderBuild, renderCatalogue, renderFamily, renderLines, renderSwaps } from "./report.mjs";
import { readRemovals, renderRemovals } from "./removal.mjs";
import { readLayers, renderLayers } from "./layers.mjs";
import { pass } from "./atoms/passes.mjs";
import { ratesOnFile } from "./atoms/rates.mjs";
import { renderLedger } from "./atoms/report.mjs";
import { parseLines, runLines, runSwaps } from "./swaps.mjs";
import { catalogue, catalogueCounts, catalogueCoverage } from "./catalogue.mjs";
import { BENCHMARK_LEVELS } from "./enemies.mjs";
import { cacheStats, settleShard } from "./cache.mjs";
import { bandWarnings, benchLine, benchOf, partyNote } from "./bench.mjs";
import { rosterLine } from "./bestiary.mjs";
import { MATRIX } from "./enemies.mjs";

const args = process.argv.slice(2);
const flag = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : fallback;
};
const BARE = new Set(["--family", "--no-band", "--swaps", "--no-confirm", "--cache-only", "--paired", "--removal", "--ledger", "--layers"]);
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
if (flag("shard")) process.env.SIM_SHARD = flag("shard");
if (args.includes("--cache-only")) process.env.SIM_CACHE_ONLY = "1";
/** A Shard's results are its cache entries; what it would report is made of stand-ins (cache.mjs). */
const sharded = Boolean(process.env.SIM_SHARD);
const seatModule = String(url.pathToFileURL(file));
const mod = await import(seatModule);
const common = {
    seatModule,
    levels: flag("levels")?.split(",").map(Number),
    cells: flag("cells")?.split(","),
    trials: Number(flag("trials", 2000)),
    seed: Number(flag("seed", 1)),
    workers: flag("workers") ? Number(flag("workers")) : undefined,
    party: flag("party"),
    roster: flag("roster"),
    targeting: flag("targeting"),
    gear: flag("gear"),
    rest: flag("rest"),
    paired: ["--paired", "--removal", "--layers"].some((x) => args.includes(x)),
    ledger: args.includes("--ledger"),
    onProgress: (done, total, label) => process.stderr.write(`\r  ${done}/${total} ${label}`.padEnd(70)),
};
const started = Date.now();
const bandFile = path.join(here, "data", "band.json");
const band = fs.existsSync(bandFile) && !args.includes("--no-band") ? JSON.parse(fs.readFileSync(bandFile, "utf8")) : null;

/** What the Band keeps of each official Build beside its score, for a paired family's bad days. */
function bandDetail() {
    const file = path.join(here, "data", "band-detail.json");
    return band && common.paired && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
}

/** The Catalogue's summary for a spec: its default Subclass's Build at 20th names what its code played. */
function catalogueSection(levels) {
    const built = mod.build(20, { subclass: mod.meta?.defaultSubclass, seat: "seat4" });
    const entries = catalogue(mod.meta, { level: 20, modelled: built.coverage?.modelled ?? [] });
    if (!entries.length) return "";
    const coverage = Object.fromEntries(levels.map((l) => [l, catalogueCoverage(entries, l)]));
    return renderCatalogue({ counts: catalogueCounts(entries), coverage, levels });
}

let md;
if (args.includes("--swaps")) {
    const swaps = await runSwaps({ ...common, subclass: flag("subclass", mod.meta?.defaultSubclass), trials: Number(flag("trials", 300)), confirmTrials: Number(flag("confirm-trials", 2000)), confirm: !args.includes("--no-confirm") });
    process.stderr.write(`\n  done in ${((Date.now() - started) / 1000).toFixed(0)} s\n`);
    if (!sharded) md = renderSwaps({ meta: mod.meta, swaps });
} else if (flag("lines")) {
    const result = await runLines({ ...common, subclass: flag("subclass", mod.meta?.defaultSubclass), lines: parseLines(flag("lines")), trials: Number(flag("trials", 600)) });
    process.stderr.write(`\n  done in ${((Date.now() - started) / 1000).toFixed(0)} s\n`);
    if (!sharded) md = renderLines({ meta: mod.meta, result });
} else if (args.includes("--family") || args.includes("--removal") || args.includes("--layers")) {
    const removal = args.includes("--removal") || args.includes("--layers");
    const family = await runFamily({ ...common, trials: Number(flag("trials", removal ? 600 : 2000)), subclasses: flag("probes") ? pass(flag("probes")) : flag("subclasses")?.split(",") });
    process.stderr.write(`\n  done in ${((Date.now() - started) / 1000).toFixed(0)} s\n`);
    const json = flag("json");
    if (json && !sharded) {
        fs.mkdirSync(path.dirname(path.resolve(json)), { recursive: true });
        const slim = { name: mod.meta?.name, ...family, rows: family.rows.map(({ entry, baseline, ...r }) => r) };
        fs.writeFileSync(json, `${JSON.stringify(slim)}\n`);
    }
    if (!sharded && args.includes("--layers")) md = renderLayers(readLayers(family), undefined, { trials: family.rows[0].test.trials });
    else if (!sharded && removal) md = renderRemovals({ meta: mod.meta, removals: readRemovals(family), levels: family.levels, cells: family.cells, trials: family.rows[0].test.trials });
    else if (!sharded && args.includes("--ledger")) md = renderLedger({ meta: mod.meta, family, rates: ratesOnFile()?.rates, version: ratesOnFile()?.version });
    else if (!sharded) md = renderFamily({ meta: mod.meta, family, band, detail: bandDetail(), spreadOf, coverageShare }) + "\n" + catalogueSection(family.levels);
} else {
    const subclass = flag("subclass", mod.meta?.defaultSubclass);
    const rows = await runBuild({ ...common, subclass });
    process.stderr.write(`\n  done in ${((Date.now() - started) / 1000).toFixed(0)} s\n`);
    if (!sharded) md = renderBuild({ meta: mod.meta, subclass, rows, band });
}
const bench = benchOf(common);
if (md != null) {
    md += `\n_${benchLine(bench)}_\n`;
    const also = partyNote(mod.meta?.id, bench.party);
    if (also) md += `\n_${also}_\n`;
    if (bench.roster === "bestiary") {
        const entries = common.cells ? MATRIX.filter((m) => common.cells.includes(m.id)) : MATRIX;
        md += `\n_${rosterLine(entries, common.levels ?? BENCHMARK_LEVELS)}_\n`;
    }
    for (const note of bandWarnings(band, bench)) {
        md += `\n> ⚠ ${note}\n`;
        console.error(`  ⚠ ${note}`);
    }
}
const out = flag("out");
if (sharded) {
    await settleShard();
    console.error(`  Shard ${process.env.SIM_SHARD}: ran ${cacheStats.ran} cells, ${cacheStats.hits} from the cache, left ${cacheStats.deferred} to other Shards`);
} else if (out) {
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(out, md);
    console.error(`  wrote ${out}`);
} else {
    process.stdout.write(md);
}
