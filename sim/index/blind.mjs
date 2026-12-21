#!/usr/bin/env node
/**
 * The blind trial (#355, step 3): official feats rebuilt as drafts from their rules text (`sim/data/blind-feats.json`), each estimated
 * with every card of that feat hidden from the index, and set beside what its class lost without it (`sim/data/precedents.json`).
 *
 *   blindTrial(feats, index, precedents) → { rows: [{ feat, build, level, estimate, margin, measured, miss }], miss, bias, within }
 *   node sim/index/blind.mjs        prints the trial; the guide quotes its average miss
 *
 * The measured value is against an empty Slot, as a draft with no `replaces` is: the two say the same thing.
 */
import fs from "node:fs";
import url from "node:url";
import { estimate, loadIndex } from "./estimate.mjs";

const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

export function blindTrial(feats, index, precedents) {
    const rows = [];
    for (const f of feats) {
        const [cls] = f.build.split(":");
        const held = precedents.classes[cls]?.feats.find((x) => x.id === f.feat);
        if (!held) throw new Error(`No precedent for ${f.feat} in ${f.build}`);
        // Blind: no card of this feat, in any class, can inform its estimate.
        const hidden = { ...index, features: index.features.filter((c) => c.id.split(":").at(-1) !== f.feat) };
        for (const level of f.levels) {
            const m = held.byLevel[level];
            if (!m) throw new Error(`${f.feat} in ${f.build} was not measured at ${level}`);
            const e = estimate(f.drafts[level], hidden);
            rows.push({ feat: f.feat, build: f.build, level, estimate: e.total, margin: e.margin, measured: m[0], measuredMargin: m[1], miss: e.total - m[0], warnings: e.warnings });
        }
    }
    return { rows, miss: mean(rows.map((r) => Math.abs(r.miss))), bias: mean(rows.map((r) => r.miss)), within: rows.filter((r) => Math.abs(r.miss) <= r.margin).length };
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    const data = (p) => JSON.parse(fs.readFileSync(new URL(`../data/${p}`, import.meta.url), "utf8"));
    const t = blindTrial(data("blind-feats.json").feats, loadIndex(), data("precedents.json"));
    for (const r of t.rows) console.log(`${r.feat.padEnd(22)} ${r.build.padEnd(26)} ${String(r.level).padStart(2)}  estimated ${r.estimate.toFixed(1).padStart(5)} ±${r.margin.toFixed(1)}  lost ${r.measured.toFixed(1).padStart(5)} ±${r.measuredMargin.toFixed(1)}  miss ${r.miss >= 0 ? "+" : ""}${r.miss.toFixed(1)}`);
    console.log(`\n${t.rows.length} estimates of ${new Set(t.rows.map((r) => r.feat)).size} feats: average miss ${t.miss.toFixed(2)}, bias ${t.bias >= 0 ? "+" : ""}${t.bias.toFixed(2)}, ${t.within} within their own margin`);
}
