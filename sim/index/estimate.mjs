/**
 * What a draft would be worth to its class (#353), in steps that add up to the total, so a reader sees where each point goes:
 *
 *   raw         its effects' prices (atoms/price.mjs), before any cost
 *   actions     less what those actions earn this class, from its Ledger: in place of the plain character's tax, never beside it
 *   stacking    less the share of rolls that already have a bonus of that type as good
 *   reaction    in full in the rounds the class's reaction is idle, and only what it adds in the others
 *   displaced   less what the feature it replaces is worth
 *
 *   estimate(draft, index) → { …steps, total, margin, position, warnings, precedents }
 *   sweep(draft, axes, index) → [{ change, total, effect }]        one thing changed at a time
 *
 * It is an estimate: prices of effects on plain characters, weighed for a class. `check` in the engine is the measurement.
 */
import fs from "node:fs";
import { pricesOnFile } from "../atoms/prices.mjs";
import { priceOf } from "../atoms/price.mjs";
import { ATOMS } from "../atoms/probe.mjs";
import { checkDraft, featureOf } from "./draft.mjs";

const USES = { once: 1, other: 2, round: 4 };
/** About how many rolls of a kind a party of four makes a round: what a bonus that is already there is a share of. */
const ROLLS = { attack: 6, damage: 4, ac: 4, "saving-throw": 2 };
const sum = (xs) => xs.reduce((s, x) => s + x, 0);

/** The index on file, refused whole when its parts are of different Bands. */
export function loadIndex() {
    const at = (p) => new URL(`../data/${p}`, import.meta.url);
    if (!fs.existsSync(at("index/features.jsonl"))) throw new Error("There is no index yet: npm run sim:index writes it");
    const lines = (p) => fs.readFileSync(at(p), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
    const band = JSON.parse(fs.readFileSync(at("band.json"), "utf8"));
    const kept = pricesOnFile();
    return { band, version: band.version, features: lines("index/features.jsonl"), classes: lines("index/classes.jsonl"), prices: kept?.prices ?? {}, miss: kept?.miss ?? 0 };
}

function sameBand(index) {
    const odd = [...index.classes, ...index.features].find((c) => c.version !== index.version);
    if (odd) throw new Error(`The index is of Band v${odd.version} and the Band on file is v${index.version}: run npm run sim:index again`);
}

/** Measured features that do the most of the same things, at about the same level. */
export function precedentsFor(draft, feature, index, n = 3) {
    const wanted = new Set(feature.atoms.flatMap((a) => {
        const on = ATOMS[a.atom].on;
        const kind = a.atom.includes("damage") && on === "foe" ? ["damage"] : a.atom === "healing" ? ["healing"] : a.atom === "temporary HP" ? ["temp-hp"] : a.modifier ? ["modifier", a.modifier.to, a.modifier.type] : [];
        return [...kind, ...(ATOMS[a.atom].effect?.(1).type === "condition" ? ["condition", a.atom.replace(/ \d+$/, "")] : [])];
    }));
    wanted.add(draft.passive ? "passive" : draft.cost === "reaction" ? "reaction" : "active");
    if (draft.delivery === "save") wanted.add(`${draft.save}-save`);
    if (typeof (draft.area ?? draft.targets) === "string") wanted.add("area");
    const alike = (c) => c.tags.filter((t) => wanted.has(t)).length / new Set([...c.tags, ...wanted]).size - Math.abs(c.level - draft.level) / 40;
    return index.features.filter((c) => ["removal", "swap"].includes(c.value.source) && c.atoms.length && c.id !== draft.replaces).map((c) => ({ c, s: alike(c) })).sort((a, b) => b.s - a.s || (a.c.id < b.c.id ? -1 : 1)).slice(0, n).map((x) => x.c);
}

/** A level's figure in a class card, from the Benchmark level nearest to it. */
const nearestLevel = (by, level) => by?.[Object.keys(by).map(Number).sort((a, b) => Math.abs(a - level) - Math.abs(b - level))[0]];

export function estimate(draft, index) {
    sameBand(index);
    const problems = checkDraft(draft);
    const { feature, unpriced } = featureOf(draft);
    const cls = index.classes.find((c) => c.class === draft.class && (!draft.subclass || c.subclass === draft.subclass));
    const warnings = [...problems];
    if (!cls) warnings.push(`no class "${draft.class}${draft.subclass ? `, ${draft.subclass}` : ""}" in the index: its actions, reactions and bonuses are unknown`);

    // Each effect by itself, for free: the weight of its degree, and of the rounds it is on, is its own.
    let [raw, square, stacking] = [0, (index.miss ?? 0) ** 2, 0];
    for (const a of feature.atoms) {
        const { modifier, weight, ...atom } = a;
        const p = priceOf({ name: draft.name, cost: 0, limit: feature.limit, passive: feature.passive, atoms: [atom] }, { level: draft.level, prices: index.prices });
        for (const w of p.warnings) warnings.push(w);
        const value = p.perFight * weight;
        raw += value;
        square += (((p.high - p.low) / 2) * weight) ** 2;
        const there = modifier && modifier.type !== "untyped" ? cls?.bonuses.filter((b) => b.to.split("+").includes(modifier.to) && b.type === modifier.type && b.size >= modifier.size) : null;
        if (there?.length) {
            const share = Math.min(1, sum(there.map((b) => b.rolls)) / (ROLLS[modifier.to] ?? 4));
            stacking -= share * Math.max(0, value);
            warnings.push(`its ${modifier.type} bonus to ${modifier.to} is already there on about ${Math.round(100 * share)}% of those rolls`);
        }
    }
    const uses = feature.passive ? 0 : USES[feature.limit];
    let actions = 0;
    if (typeof feature.cost === "number" && feature.cost > 0 && uses) {
        const each = nearestLevel(cls?.action, draft.level);
        if (each) actions = -each * feature.cost * uses;
        else warnings.push("what this class's actions earn is not known: they are charged nothing");
    }
    let reaction = 0;
    if (feature.cost === "reaction" && cls) {
        const busy = Math.min(1, cls.reactions ?? 0);
        // What its own reactions are worth: a round can hold one or the other.
        const own = index.features.filter((c) => c.class === cls.class && c.subclass === cls.subclass && c.tags.includes("reaction")).map((c) => c.value.vorp ?? 0);
        reaction = busy < 0.02 ? 0 : -busy * Math.min(Math.max(0, raw + stacking), own.length ? Math.max(...own) : Infinity);
        if (busy >= 0.5) warnings.push(`this class already spends its reaction in ${Math.round(100 * busy)}% of rounds`);
    }
    let displaced = 0;
    if (draft.replaces) {
        const old = index.features.find((c) => c.id === draft.replaces);
        if (!old) warnings.push(`"${draft.replaces}" is not in the index: what it gives up is unknown`);
        else if (old.value.vorp == null) warnings.push(`${old.name} is too small to measure: taken as nothing`);
        else { displaced = -old.value.vorp; square += (old.value.margin ?? 0) ** 2; }
    }
    const total = raw + actions + stacking + reaction + displaced;
    const margin = Math.sqrt(square);
    const precedents = precedentsFor(draft, feature, index);
    const gaps = precedents.map((c) => (c.value.vorp ?? 0) - (total - displaced));
    if (gaps.length === 3 && (gaps.every((g) => g > margin) || gaps.every((g) => g < -margin))) warnings.push(`its three nearest precedents are all ${gaps[0] > 0 ? "dearer" : "cheaper"}: ${precedents.map((c) => `${c.name} ${(c.value.vorp ?? 0).toFixed(1)}`).join(", ")}`);
    return {
        name: draft.name, level: draft.level, band: index.version, raw, actions, stacking, reaction, displaced, total, margin, position: positionOf(cls, draft.level, total, index.band), complete: !unpriced.length && !problems.length,
        warnings: [...new Set(warnings)], precedents: precedents.map((c) => ({ id: c.id, name: c.name, level: c.level, vorp: c.value.vorp, margin: c.value.margin, verdict: c.value.verdict })),
    };
}

/** Where the class stands at that level with it and without, beside the official range over the same fights. */
function positionOf(cls, level, total, band) {
    const cells = nearestLevel(cls?.score, level);
    const ranges = nearestLevel(band?.cells, level);
    if (!cells || !ranges) return null;
    const names = Object.keys(cells).filter((c) => ranges[c]);
    const mean = (f) => sum(names.map(f)) / names.length;
    const now = mean((c) => cells[c]);
    return { now, then: now + total, low: mean((c) => ranges[c].min), median: mean((c) => ranges[c].median), high: mean((c) => ranges[c].max) };
}

const put = (draft, path, value) => {
    const out = structuredClone(draft);
    const keys = path.split(".");
    let at = out;
    for (const k of keys.slice(0, -1)) at = at[k] ??= {};
    at[keys.at(-1)] = value;
    return out;
};

/** `axes` is `{ [path]: [values] }`: `{ "cost": [1, 2], "effects.0.value": [1, 2] }`. Each alone, against the draft as it is. */
export function sweep(draft, axes, index) {
    const base = estimate(draft, index).total;
    return Object.entries(axes).flatMap(([path, values]) => values.map((v) => {
        const total = estimate(put(draft, path, v), index).total;
        return { change: `${path} = ${JSON.stringify(v)}`, total, effect: total - base };
    }));
}
