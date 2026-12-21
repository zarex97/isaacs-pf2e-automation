#!/usr/bin/env node
/**
 * The calculator's trial (#348, step 3): official feats it has never seen, priced from their Atoms (price.mjs) and set beside
 * what their class lost without them (the precedents run, removal.mjs). The average miss is kept with the prices and goes
 * into every price's range.
 *
 *   trialOf(feats, removals, { prices }) → { rows: [{ feat, build, level, timing, predicted, measured, margin, miss }], miss, byTiming }
 *   node sim/atoms/trial.mjs precedents-rows.json        adds `miss` and `trial` to sim/data/prices.json, and rewrites the book
 *
 * - `predicted` is what the class would get (`toClass`); `measured` the loss without the feat, against an empty Slot.
 * - `timing` says who decides when it is used: "fixed" (once, early), "chosen" (the policy each turn), "triggered" (a reaction
 *   the policy takes when it comes) or "passive". A price is read on a fixed schedule, so it runs low where the policy times well.
 * - A size may be given per level (`{ "10": 2.8 }`): a Strike's damage grows, the Atom it is read as does not.
 */
import fs from "node:fs";
import url from "node:url";
import { readRemovals } from "../removal.mjs";
import { priceOf } from "./price.mjs";

const at = (size, level) => (size && typeof size === "object" ? size[level] ?? size[String(level)] : size);
const featureAt = (feature, level) => ({ ...feature, atoms: feature.atoms.map((a) => ({ ...a, ...(a.size !== undefined ? { size: at(a.size, level) } : {}) })) });
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

export function trialOf(feats, removals, { prices }) {
    const rows = [];
    for (const f of feats) {
        const lost = removals.find((r) => r.subclass === f.build && String(r.cut).split(" (")[0] === f.feat);
        if (!lost) throw new Error(`No removal of ${f.feat} in ${f.build}`);
        for (const level of f.levels) {
            const m = lost.byLevel[level];
            if (!m) throw new Error(`${f.feat} in ${f.build} was not measured at ${level}`);
            const p = priceOf(featureAt(f.feature, level), { level, prices });
            rows.push({ feat: f.feat, build: f.build, level, timing: f.timing, predicted: p.toClass, measured: m.loss, margin: m.margin, miss: p.toClass - m.loss, warnings: p.warnings });
        }
    }
    const byTiming = {};
    for (const t of [...new Set(rows.map((r) => r.timing))]) {
        const own = rows.filter((r) => r.timing === t);
        byTiming[t] = { n: own.length, bias: mean(own.map((r) => r.miss)), miss: mean(own.map((r) => Math.abs(r.miss))) };
    }
    return { rows, miss: mean(rows.map((r) => Math.abs(r.miss))), bias: mean(rows.map((r) => r.miss)), byTiming, feats: new Set(feats.map((f) => f.feat)).size };
}

const f1 = (n) => (Math.abs(n) < 0.05 ? "0.0" : n.toFixed(1)).replace("-", "−");
const SAID = { fixed: "used once, early", chosen: "chosen turn by turn", triggered: "a reaction, when it comes", passive: "always on" };

export function renderTrial(trial) {
    const lines = ["## How far off a price is", "",
        `${trial.rows.length} measurements of ${trial.feats} official feats, each priced from its Atoms and set beside what its class lost without it (600 days, against an empty Slot). The calculator misses by **${f1(trial.miss)} VORP** on average, and that miss is in the range of every price it gives. On average it reads ${trial.bias < 0 ? "low" : "high"} by ${f1(Math.abs(trial.bias))}.`, "",
        "| How it is used | Measurements | Average miss | Reads high (+) or low (−) |", "| --- | ---: | ---: | ---: |",
        ...Object.entries(trial.byTiming).map(([t, x]) => `| ${SAID[t] ?? t} | ${x.n} | ${f1(x.miss)} | ${x.bias >= 0 ? "+" : ""}${f1(x.bias)} |`), "",
        "| Feat | Build | Level | Priced | Lost without it | Miss |", "| --- | --- | ---: | ---: | ---: | ---: |",
        ...trial.rows.map((r) => `| ${r.feat} | ${r.build} | ${r.level} | ${f1(r.predicted)} | ${f1(r.measured)} ±${r.margin.toFixed(1)} | ${r.miss >= 0 ? "+" : ""}${f1(r.miss)} |`), ""];
    return lines.join("\n");
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    const here = (p) => new URL(`../data/${p}`, import.meta.url);
    const kept = JSON.parse(fs.readFileSync(here("prices.json"), "utf8"));
    const { feats } = JSON.parse(fs.readFileSync(here("trial-feats.json"), "utf8"));
    const removals = readRemovals(JSON.parse(fs.readFileSync(process.argv[2], "utf8")));
    const trial = trialOf(feats, removals, { prices: kept.prices });
    kept.miss = Math.round(trial.miss * 1000) / 1000;
    kept.trial = { feats: trial.feats, measurements: trial.rows.length, miss: kept.miss, bias: Math.round(trial.bias * 1000) / 1000, byTiming: trial.byTiming };
    fs.writeFileSync(here("prices.json"), `${JSON.stringify(kept)}\n`);
    const book = new URL("../../Docs/sim/price-book.md", import.meta.url);
    const text = fs.readFileSync(book, "utf8").replace(/\n## How far off a price is[\s\S]*?(?=\n## |$)/, "");
    fs.writeFileSync(book, `${text.trimEnd()}\n\n${renderTrial(trial)}`);
    console.log(`trial: ${trial.rows.length} measurements of ${trial.feats} feats, average miss ${trial.miss.toFixed(2)}, bias ${trial.bias.toFixed(2)}`);
    for (const r of trial.rows) console.log(`${r.feat.padEnd(22)} ${r.build.padEnd(26)} ${String(r.level).padStart(2)} priced ${r.predicted.toFixed(1).padStart(5)} lost ${r.measured.toFixed(1).padStart(5)} ±${r.margin.toFixed(1)}${r.warnings.length ? `  ⚠ ${r.warnings.join("; ")}` : ""}`);
}
