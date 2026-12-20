#!/usr/bin/env node
/**
 * A draft tried in the engine (#354), on its real class with the normal policy, over the same days with and without it.
 *
 *   checkInEngine(draft, { index }) → { gain, margin, verdict, conclusive, estimate, agrees }
 *   calibrate(rows) → { [kind]: { n, error, bias } }          how far estimates have been from what was measured
 *   recordable(row)                                          whether a result may teach anything
 *
 *   node sim/index/check.mjs draft.json                      quick: its own level, six fights, 600 days, here, a few minutes
 *   node sim/index/check.mjs draft.json --full               how to play it in all thirty cells, on GitHub
 *   node sim/index/check.mjs --record rows.json [draft …]    keep what a full run measured beside its estimate
 *
 * A quick check has a margin near ±0.9, which settles only a large difference: it is never recorded. The bias of past estimates is shown
 * beside a new one and never added to it in silence, and only once five results speak for it.
 */
import fs from "node:fs";
import url from "node:url";
import { runFamily } from "../family.mjs";
import { BASE, MARGIN, readRemovals, verdictOf } from "../removal.mjs";
import { pairedDelta } from "../run.mjs";
import { checkDraft } from "./draft.mjs";
import { load, WITH } from "./draft-seat.mjs";
import { estimate, loadIndex } from "./estimate.mjs";
import { unplayable } from "./play.mjs";

const SEAT = String(new URL("./draft-seat.mjs", import.meta.url));
const BOOK = new URL("../data/index/calibration.jsonl", import.meta.url);
/** A margin past this settles nothing. */
export const CONCLUSIVE = 1;
/** Results it takes before a bias is worth a word. */
export const ENOUGH = 5;

/** The draft as a run needs it: the Slot its card says it takes the place of. */
export function placed(draft, index) {
    const old = draft.replaces ? index?.features.find((c) => c.id === draft.replaces) : null;
    return { ...draft, ...(old?.kind === "feat" && draft.slot == null ? { slot: old.level } : {}) };
}

export async function checkInEngine(given, { index = null, levels = [given.level], cells, trials = 600, workers, seed = 1, onProgress } = {}) {
    const draft = placed(given, index);
    const problems = [...checkDraft(given), ...unplayable(draft)];
    await load([draft]);
    if (draft.module) process.env.SIM_DRAFT_MODULES = JSON.stringify([draft.module]);
    const name = JSON.stringify(draft);
    const family = await runFamily({ seatModule: SEAT, subclasses: [`${name}~${BASE}`, `${name}~${WITH}`], levels, cells, trials, workers, seed, paired: true, onProgress });
    const each = family.cells.flatMap((cell) => family.levels.map((level) => {
        const [base, test] = [BASE, WITH].map((w) => family.rows.find((r) => r.cell === cell && r.level === level && r.subclass.endsWith(`~${w}`)));
        return pairedDelta(test.test, base.test, base.baseline.kpis.ttk.mean);
    }));
    const gain = each.reduce((s, d) => s + d.delta, 0) / each.length;
    const margin = (MARGIN * Math.sqrt(each.reduce((s, d) => s + d.se ** 2, 0))) / each.length;
    const guess = index ? estimate(given, index) : null;
    const used = family.rows.filter((r) => r.subclass.endsWith(`~${WITH}`)).reduce((s, r) => s + (r.test.features?.seat4?.[draft.name]?.credit ?? 0), 0) / each.length;
    return {
        name: draft.name, levels, cells: family.cells, days: trials, gain, margin, verdict: margin > CONCLUSIVE ? "not conclusive" : verdictOf(gain, margin), conclusive: margin <= CONCLUSIVE, credit: used, problems,
        estimate: guess ? { total: guess.total, margin: guess.margin } : null, agrees: guess ? Math.abs(guess.total - gain) <= Math.hypot(guess.margin, margin) : null,
    };
}

/** Full checks, Removals and Swaps teach; a quick check is too noisy to. */
export const recordable = (row) => ["full", "removal", "swap"].includes(row.source) && Number.isFinite(row.estimate) && Number.isFinite(row.measured) && row.margin <= CONCLUSIVE;

export function calibrate(rows) {
    const by = {};
    for (const r of rows.filter(recordable)) (by[r.kind] ??= []).push(r.measured - r.estimate);
    const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
    return Object.fromEntries(Object.entries(by).map(([kind, d]) => [kind, { n: d.length, error: mean(d.map(Math.abs)), bias: d.length >= ENOUGH ? mean(d) : null }]));
}

export const kindOf = (draft) => (draft.passive || draft.stance ? "passive" : draft.cost === "reaction" ? "reaction" : "active");
export const calibration = () => (fs.existsSync(BOOK) ? fs.readFileSync(BOOK, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);

/** Keep results by name: one measured again takes the old one's place. */
export function record(rows) {
    const kept = new Map([...calibration(), ...rows.filter(recordable)].map((r) => [`${r.name}|${r.source}|${r.band}`, r]));
    fs.mkdirSync(new URL("./", BOOK), { recursive: true });
    fs.writeFileSync(BOOK, [...kept.values()].sort((a, b) => (a.name < b.name ? -1 : 1)).map((r) => `${JSON.stringify(r)}\n`).join(""));
}

const f1 = (n) => n.toFixed(1).replace("-", "−");
export const renderCheck = (c) => [`${c.name}: ${c.gain >= 0 ? "+" : ""}${f1(c.gain)} ±${f1(c.margin)} VORP over ${c.days} days in ${c.cells.length} fights at level ${c.levels.join(", ")} (${c.verdict})`,
    ...(c.estimate ? [`  estimated ${f1(c.estimate.total)} ±${f1(c.estimate.margin)}: ${c.agrees ? "they agree" : "they do not agree"}`] : []), ...(c.credit ? [`  it earned ${f1(c.credit)} Hit Points a round itself`] : ["  it was never used, or is credited to others"]), ...c.problems.map((p) => `  ⚠ ${p}`)].join("\n");

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    const args = process.argv.slice(2);
    const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
    if (args[0] === "--record") {
        const index = loadIndex();
        const drafts = new Map(fs.readdirSync(new URL("../data/drafts/", import.meta.url)).filter((f) => f.endsWith(".json")).map((f) => [f.slice(0, -5), read(new URL(`../data/drafts/${f}`, import.meta.url))]));
        record(readRemovals(read(args[1])).map((r) => ({ name: r.subclass, kind: kindOf(drafts.get(r.subclass)), estimate: estimate(drafts.get(r.subclass), index).total, measured: -r.loss, margin: r.margin, source: "full", band: index.version })));
        console.log(calibrate(calibration()));
    } else {
        const draft = read(args[0]);
        if (args.includes("--full")) console.log(`Put it in sim/data/drafts/ on a branch, then:\n  gh workflow run spread-run.yml --ref <branch> -f tool=sim -f shards=8 -f command="isaacs-pf2e-automation/sim/index/draft-seat.mjs --removal --trials 600 --out report/drafts.md --json report/drafts.json"\nand keep it with:\n  node sim/index/check.mjs --record drafts.json`);
        else console.log(renderCheck(await checkInEngine(draft, { index: loadIndex(), onProgress: (d, t, l) => process.stderr.write(`\r  ${d}/${t}`.padEnd(20)) })));
    }
}
