#!/usr/bin/env node
/**
 * The index agents read (#352), written from runs that were kept: `sim/data/index/{features,atoms,classes}.jsonl` and `brief.md`.
 *
 *   npm run sim:index -- official=official-ledger.json [layers=…] [our-layers=…] [ours=saint,saint-ledger.json,saint-removal.json …]
 *
 *   buildIndex({ version, rates, prices, band, precedents, official, homebrew, layers }) → { features, atoms, classes, brief }
 *
 * The same data gives the same files: everything is sorted, and nothing is dated but by its Band.
 */
import fs from "node:fs";
import url from "node:url";
import { atomFrom } from "../atoms/atom.mjs";
import { pricesOnFile } from "../atoms/prices.mjs";
import { ratesOnFile } from "../atoms/rates.mjs";
import { ledgerOf, yieldOf } from "../atoms/report.mjs";
import { rangesOf, readLayers } from "../layers.mjs";
import { readRemovals } from "../removal.mjs";
import { cardOf, r2, slugOf, toldValue } from "./card.mjs";

/** What everyone has, whatever its class: no feature of anybody's. */
const SHARED = new Set(["healing potion", "resistances", "flanking", "kiting", "body-block", "temporary Hit Points", "stride", "step", "stand", "escape", "sweep", "Speed"].map(slugOf));
/** Removals that take several features at once. */
const GROUP = /^(all|every|both|its|the Path's) | and its feats|^a favourable Sky$/;
const SHAPES = ["boss", "squad", "swarm"];
const mean = (xs) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);

/** The cards of one Build: its Ledger's features and its Removals, under one name where they are one thing. */
function cardsOf({ version, rates, rows, who, removed = [] }) {
    const ledger = Object.values(ledgerOf(rows, rates))[0] ?? {};
    const byShape = Object.fromEntries(SHAPES.map((s) => [s, Object.values(ledgerOf(rows.filter((r) => r.cell.startsWith(s)), rates))[0] ?? {}]));
    const found = new Map();
    for (const [level, l] of Object.entries(ledger)) for (const f of l.features) {
        const slug = slugOf(f.feature);
        if (SHARED.has(slug) || !(f.earned >= 0.05 || f.uses >= 0.05)) continue;
        const x = found.get(slug) ?? { name: f.feature, ledger: {} };
        x.ledger[level] = { feature: f, atoms: l.atoms.filter((a) => a.feature === f.feature) };
        found.set(slug, x);
    }
    for (const r of removed) {
        const slug = slugOf(r.name);
        found.set(slug, { name: r.name, ledger: {}, ...(found.get(slug) ?? {}), removal: r });
    }
    return [...found].map(([slug, x]) => {
        const nets = Object.entries(x.ledger).filter(([, l]) => l.feature.net);
        const all = Object.keys(ledger).length;
        const shape = (s) => mean(Object.values(byShape[s]).map((l) => l.features.find((f) => slugOf(f.feature) === slug)?.net?.value ?? 0));
        const estimate = rates && nets.length ? {
            vorp: nets.reduce((s, [, l]) => s + l.feature.net.value, 0) / all, margin: nets.reduce((s, [, l]) => s + l.feature.net.error, 0) / all,
            byLevel: Object.fromEntries(nets.map(([lv, l]) => [lv, [l.feature.net.value, l.feature.net.error]])), byShape: Object.fromEntries(SHAPES.map((s) => [s, shape(s)])),
        } : null;
        const level = x.removal?.slot ?? Math.min(...Object.keys(x.ledger).map(Number), 20);
        return cardOf({ version, who, name: x.name, kind: x.removal?.slot ? "feat" : GROUP.test(x.name) ? "group" : "feature", level, ledger: x.ledger, values: { removal: x.removal, ledger: estimate }, instead: x.removal?.instead ?? [] });
    });
}

/** A homebrew class's Removals as the cards take them, by subclass. */
function removedOf(family) {
    const out = {};
    for (const r of readRemovals(family)) {
        const m = /^(.*) \(([\d.]+)\)$/.exec(r.cut);
        (out[r.subclass] ??= []).push({
            name: m && m[1] ? m[1] : r.cut, slot: m ? Number(m[2]) : null, vorp: r.loss, margin: r.margin,
            byLevel: Object.fromEntries(Object.entries(r.byLevel).map(([l, x]) => [l, [x.loss, x.margin]])),
            byShape: Object.fromEntries(SHAPES.map((s) => [s, mean(r.cells.filter((c) => c.cell.startsWith(s)).map((c) => c.loss))])),
            instead: r.instead.map((i) => ({ feature: i.feature, gain: r2(i.gain) })), against: "nothing in its place",
        });
    }
    return out;
}

/** Where a class stands: its score by level and fight, its layers, what its reaction does, and the bonuses it keeps up. */
function classCard({ version, who, rows, layers, rates }) {
    const levels = [...new Set(rows.map((r) => r.level))].sort((a, b) => a - b);
    const score = Object.fromEntries(levels.map((l) => [l, Object.fromEntries(rows.filter((r) => r.level === l).map((r) => [r.cell, r2(r.vorp.score)]))]));
    const perRound = (f) => mean(rows.map((r) => Object.values(r.test.spent?.seat4 ?? {}).reduce((s, x) => s + f(x), 0)));
    // What one action a fight is worth to it, on its basics, by level: what a new ability's actions are taken from.
    const action = {};
    for (const l of rates ? levels : []) action[l] = r2(mean(rows.filter((r) => r.level === l && rates[l]?.[r.cell]).map((r) => {
        const s = Object.values(r.test.spent?.seat4 ?? {});
        const [basic, actions] = [s.reduce((x, y) => x + y.basic, 0), s.reduce((x, y) => x + y.actions, 0)];
        return actions > 0 ? (basic * yieldOf(r.test.ledger.seat4 ?? {}, r.test.spent.seat4) * rates[l][r.cell].damage) / actions / r.test.kpis.ttk.mean : 0;
    })));
    const bonuses = new Map();
    for (const r of rows) for (const atoms of Object.values(r.test.ledger?.seat4 ?? {})) for (const [key, l] of Object.entries(atoms)) {
        const a = atomFrom(key);
        if (a.kind !== "modifier" || !(l.triggered > 0)) continue;
        const id = `${a.slug}|${a.type}|${a.size}`;
        bonuses.set(id, (bonuses.get(id) ?? 0) + l.triggered / rows.length);
    }
    return {
        id: [who.class, who.subclass].filter(Boolean).join(":"), version, ...who, mean: r2(mean(rows.map((r) => r.vorp.score))), score, layers: layers ?? null,
        action, reactions: r2(perRound((x) => x.reactions)), bonuses: [...bonuses].map(([id, n]) => { const [to, type, size] = id.split("|"); return { to, type, size: Number(size), rolls: r2(n) }; }).filter((b) => b.rolls >= 0.05).sort((a, b) => b.rolls - a.rolls || (a.to < b.to ? -1 : 1)).slice(0, 12),
    };
}

const slim = (levels) => levels && Object.fromEntries(Object.entries(levels).map(([l, x]) => [l, Object.fromEntries(Object.entries(x).map(([k, v]) => [k, [r2(v.value), r2(v.margin ?? null)]]))]));

export function buildIndex({ version, rates = null, prices = null, band = null, precedents = null, official = null, homebrew = [], layers = {} }) {
    const features = [];
    const classes = [];
    const rowsBy = (family, sub) => family.rows.filter((r) => r.subclass === sub);
    for (const cls of official?.subclasses ?? []) {
        const own = precedents?.classes?.[cls];
        const who = { class: cls, subclass: own?.subclass ?? null, origin: "official" };
        const rows = rowsBy(official, cls);
        features.push(...cardsOf({ version, rates, rows, who, removed: (own?.feats ?? []).map((f) => ({ ...f, name: f.id })) }));
        classes.push(classCard({ version, who, rows, layers: slim(layers.official?.[cls]?.levels), rates }));
    }
    for (const { cls, family, removal } of homebrew) {
        const removed = removal ? removedOf(removal) : {};
        for (const sub of family.subclasses) {
            const who = { class: cls, subclass: sub, origin: "homebrew" };
            const rows = rowsBy(family, sub);
            features.push(...cardsOf({ version, rates, rows, who, removed: removed[sub] }));
            classes.push(classCard({ version, who, rows, layers: layers.homebrew?.[cls]?.subclass === sub ? slim(layers.homebrew[cls].levels) : null, rates }));
        }
    }
    const atoms = Object.entries(prices?.prices ?? {}).flatMap(([on, forms]) => Object.entries(forms).map(([name, e]) => {
        const p = e.full;
        return p && { id: `${on}:${name}`, version, on, name, form: e.form, vorp: p.verdict === "measured" ? r2(p.value) : null, margin: r2(p.margin), verdict: p.verdict, byLevel: p.byLevel, ...(e.martial || e.caster ? { parties: Object.fromEntries(["martial", "caster"].filter((x) => e[x]).map((x) => [x, [r2(e[x].value), r2(e[x].margin)]])) } : {}) };
    }).filter(Boolean));
    const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const lines = (list) => list.sort(byId).map((x) => JSON.stringify(x)).join("\n") + (list.length ? "\n" : "");
    return { features: lines(features), atoms: lines(atoms), classes: lines(classes), brief: briefOf({ version, band, atoms, layers, features }) };
}

export const BRIEF_BYTES = 6144;

/** What an agent should know before it looks anything up, in 6 KB at most. */
export function briefOf({ version, band, atoms = [], layers = {}, features = [] }) {
    const f1 = (n) => (n == null ? "—" : n.toFixed(1));
    const out = [`# The Simulator in brief (Band v${version})`, "",
        "Figures are VORP: points out of 100 over a character with no class features, in the same seat. Every one has a margin; under 0.5, or under its margin, it is too small to measure, not zero.", ""];
    if (band) {
        const levels = Object.keys(band.cells), cells = Object.keys(band.cells[levels[0]]);
        out.push("## Official classes, lowest to highest (median)", "", `| Level | ${cells.join(" | ")} |`, `| --- | ${cells.map(() => "---").join(" | ")} |`,
            ...levels.map((l) => `| ${l} | ${cells.map((c) => { const b = band.cells[l][c]; return `${f1(b.min)} to ${f1(b.max)} (${f1(b.median)})`; }).join(" | ")} |`), "");
    }
    if (layers.official) {
        const levels = [...new Set(Object.values(layers.official).flatMap((c) => Object.keys(c.levels)))].map(Number).sort((a, b) => a - b);
        out.push("## What official classes are made of, median (range)", "", "| Level | Numbers | Class features | Feats |", "| --- | --- | --- | --- |",
            ...levels.map((l) => { const r = rangesOf(layers.official, l); return `| ${l} | ${["numbers", "features", "feats"].map((s) => (r[s] ? `${f1(r[s].median)} (${f1(r[s].min)} to ${f1(r[s].max)})` : "—")).join(" | ")} |`; }), "");
    }
    const at10 = (a) => a.byLevel?.[10] ?? Object.values(a.byLevel ?? {})[0];
    const plain = atoms.filter((a) => a.on === "warrior" && a.vorp != null && a.form.atom !== "nothing" && a.name === a.form.atom);
    if (plain.length) out.push("## Effects at level 10: once a fight, one target, one round, free", "", plain.sort((a, b) => at10(b)[0] - at10(a)[0]).slice(0, 25).map((a) => `${a.name} ${f1(at10(a)[0])}`).join("; ") + ".", "");
    const tax = atoms.filter((a) => a.form.atom === "nothing" && a.on === "fighter");
    if (tax.length) out.push(`An action spent on nothing in round 1 costs a fighter, at level 10: ${tax.map((a) => `${a.form.cost === "reaction" ? "its reaction" : `${a.form.cost} action${a.form.cost > 1 ? "s" : ""}`} ${f1(-at10(a)[0])}`).join("; ")}.`, "");
    const best = features.filter((c) => c.origin === "official" && c.kind === "feat" && c.value.verdict === "measured").sort((a, b) => b.value.vorp - a.value.vorp).slice(0, 8);
    if (best.length) out.push("## The dearest official feats", "", ...best.map((c) => `- ${c.name} (${c.class} ${c.level}): ${toldValue(c.value)}`), "");
    out.push("## What it does not see", "", "Exploration, social play, secrets and Recall Knowledge; flying and most terrain; days of more than three fights. Creatures play 72% of their abilities. The party is always a fighter, a champion and a wizard unless a figure says otherwise.", "");
    let text = out.join("\n");
    // The last bullets go first when it runs over: the tables are what nothing else says.
    while (Buffer.byteLength(text) > BRIEF_BYTES && /\n- .*\n/.test(text)) text = text.replace(/\n- [^\n]*(?=\n(?!- ))/, "");
    return text;
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
    const data = (p) => new URL(`../data/${p}`, import.meta.url);
    const args = process.argv.slice(2).map((a) => [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)]);
    const one = (k) => args.find(([x]) => x === k)?.[1];
    const band = read(data("band.json"));
    const rates = ratesOnFile();
    if (rates && rates.version !== band.version) throw new Error(`The exchange rates are Band v${rates.version}'s and the Band on file is v${band.version}`);
    const homebrew = args.filter(([k]) => k === "ours").map(([, v]) => { const [cls, ledger, removal] = v.split(","); return { cls, family: read(ledger), removal: removal ? read(removal) : null }; });
    const index = buildIndex({
        version: band.version, rates: rates?.rates, prices: pricesOnFile(), band, precedents: fs.existsSync(data("precedents.json")) ? read(data("precedents.json")) : null, official: one("official") ? read(one("official")) : null, homebrew,
        layers: { ...(one("layers") ? { official: readLayers(read(one("layers"))) } : {}), ...(one("our-layers") ? { homebrew: readLayers(read(one("our-layers"))) } : {}) },
    });
    fs.mkdirSync(data("index/"), { recursive: true });
    for (const k of ["features", "atoms", "classes"]) fs.writeFileSync(data(`index/${k}.jsonl`), index[k]);
    fs.writeFileSync(data("index/brief.md"), index.brief);
    console.log(`index: ${index.features.split("\n").length - 1} features, ${index.atoms.split("\n").length - 1} prices, ${index.classes.split("\n").length - 1} classes`);
}
