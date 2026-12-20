/**
 * Exchange rates (#343): what a hit point of each pillar is worth in VORP, at each level and in each fight. The pillars count
 * hit points and a score counts points, and they are not the same thing: a point of damage shortens the fight, a point healed
 * may only keep someone up. The rates are read off Paizo's own Builds, whose pillars and scores are both measured.
 *
 *   fitRates(rows)            rows: [{ level, cell, cls, y, pillars, toughness }] → { [level]: { [cell]: rates } }
 *   toVorp(pillars, rates)    an Atom's or a feature's pillars, in one cell → { value, error }
 *
 * - Each cell is fitted by itself: least squares, no rate under zero, every class weighing the same however many Subclasses it
 *   has, and an intercept, which is the class's chassis and belongs to no pillar. `toVorp` leaves it out.
 * - `toughness` is how much longer than the Replacement a Build stands by its sheet alone (Hit Points over the chance a creature
 *   hits its Armor Class). Without it, a sturdy class's extra score is put down to its damage. It is never read from the damage
 *   it took, which is part of the score it would explain.
 * - `r2` is judged on classes left out of the fit, one at a time, and `error` is a rate's spread over those fits. A rate that
 *   falls to zero in any of them is named in `unreliable`: the cell has too little of that pillar to price it.
 *
 * They are estimates. What a feature is worth to its class is what the class loses without it (Removals).
 */
import fs from "node:fs";
import url from "node:url";

export const PILLARS = { damage: "effectiveDamage", help: "contributed", protection: "mitigated", healing: "effectiveHealing", denial: "denialValue" };
const NAMES = [...Object.keys(PILLARS), "toughness"];

/** A result's seat as the rates read it. */
export const pillarsOf = (seat) => Object.fromEntries(Object.entries(PILLARS).map(([name, p]) => [name, seat?.[p]?.mean ?? 0]));

/** How long a sheet stands against an average creature of its level: its Hit Points over the chance to hit its Armor Class. */
export function standing(hp, ac, level) {
    const attack = 8 + 1.5 * level; // GM Core's high attack bonus, near enough at every level
    return hp / Math.max(0.1, Math.min(0.95, (21 + attack - ac) / 20));
}

const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

/** Weighted least squares with an intercept and no rate under zero, by coordinate descent. */
function nonNegative(X, y, w) {
    const total = w.reduce((s, v) => s + v, 0);
    const n = X[0].length;
    const mx = Array.from({ length: n }, (_, j) => X.reduce((s, r, i) => s + w[i] * r[j], 0) / total);
    const my = y.reduce((s, v, i) => s + w[i] * v, 0) / total;
    const G = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => X.reduce((s, r, i) => s + w[i] * (r[a] - mx[a]) * (r[b] - mx[b]), 0)));
    const g = Array.from({ length: n }, (_, a) => X.reduce((s, r, i) => s + w[i] * (r[a] - mx[a]) * (y[i] - my), 0));
    const rate = new Array(n).fill(0);
    for (let pass = 0; pass < 20000; pass++) {
        let moved = 0;
        for (let a = 0; a < n; a++) {
            if (!(G[a][a] > 1e-12)) continue;
            const next = Math.max(0, (g[a] - dot(G[a], rate) + G[a][a] * rate[a]) / G[a][a]);
            moved = Math.max(moved, Math.abs(next - rate[a]) * Math.sqrt(G[a][a]));
            rate[a] = next;
        }
        if (moved < 1e-10) break;
    }
    return { rate, base: my - dot(mx, rate) };
}

const row = (r) => [...Object.keys(PILLARS).map((p) => r.pillars[p] ?? 0), r.toughness ?? 0];

function fitCell(rows) {
    const size = new Map();
    for (const r of rows) size.set(r.cls, (size.get(r.cls) ?? 0) + 1);
    const weight = (r) => 1 / size.get(r.cls);
    const fit = (list) => nonNegative(list.map(row), list.map((r) => r.y), list.map(weight));
    const all = fit(rows);
    const out = [...size.keys()].map((cls) => ({ cls, ...fit(rows.filter((r) => r.cls !== cls)) }));
    const total = rows.reduce((s, r) => s + weight(r), 0);
    const mean = rows.reduce((s, r) => s + weight(r) * r.y, 0) / total;
    let [missed, spread, miss] = [0, 0, 0];
    for (const r of rows) {
        const f = out.find((o) => o.cls === r.cls);
        const gap = r.y - f.base - dot(f.rate, row(r));
        missed += weight(r) * gap ** 2;
        spread += weight(r) * (r.y - mean) ** 2;
        miss += (weight(r) * Math.abs(gap)) / total;
    }
    // The jackknife's error: how far each rate moves as a class is left out, over the classes.
    const k = out.length;
    const error = all.rate.map((_, j) => {
        const m = out.reduce((s, o) => s + o.rate[j], 0) / k;
        return Math.sqrt(((k - 1) / k) * out.reduce((s, o) => s + (o.rate[j] - m) ** 2, 0));
    });
    return {
        ...Object.fromEntries(NAMES.map((name, j) => [name, all.rate[j]])),
        base: all.base,
        error: Object.fromEntries(NAMES.map((name, j) => [name, error[j]])),
        r2: 1 - missed / spread,
        miss,
        unreliable: NAMES.filter((_, j) => !(Math.min(all.rate[j], ...out.map((o) => o.rate[j])) > 1e-6)),
    };
}

export function fitRates(rows) {
    const out = {};
    for (const r of rows) ((out[r.level] ??= {})[r.cell] ??= []).push(r);
    for (const level of Object.keys(out)) for (const cell of Object.keys(out[level])) out[level][cell] = fitCell(out[level][cell]);
    return out;
}

/** Pillars in one cell, in VORP. `pillars` may name them either way (`damage` or `effectiveDamage`); what is missing is 0. */
export function toVorp(pillars, rates) {
    let [value, square] = [0, 0];
    for (const [name, p] of Object.entries(PILLARS)) {
        const x = pillars[name] ?? pillars[p] ?? 0;
        value += x * rates[name];
        square += (x * rates.error[name]) ** 2;
    }
    return { value, error: Math.sqrt(square) };
}

/** The rows a Band's details give: every Subclass of a class that has them, else the class. */
export function rowsOf(detail) {
    const out = [];
    for (const b of detail.builds) {
        if (!b.sub && detail.builds.some((x) => x.cls === b.cls && x.sub)) continue;
        for (const [level, cells] of Object.entries(b.at)) for (const [cell, x] of Object.entries(cells)) out.push({ level: Number(level), cell, cls: b.cls, y: x.score, pillars: x.pillars, toughness: b.toughness[level] });
    }
    return out;
}

/** The rates for a reader. */
export function renderRates(rates, { version, trials }) {
    const f = (n) => (n < 0.005 ? "0" : n.toFixed(2));
    const lines = ["# Exchange rates", "", `What one Hit Point a round of each pillar is worth in VORP, read off every official Build of Band v${version} (${trials} days a cell).`,
        "Estimates: what a feature is worth to its class is measured by taking it away. A rate in brackets is not to be relied on, as it falls to nothing when one class is left out.",
        "*Explains* and *misses by* are judged on classes left out of the fit.", ""];
    for (const [level, cells] of Object.entries(rates)) {
        lines.push(`## Level ${level}`, "", "| Fight | Damage | Help | Protection | Healing | Denial | Toughness | Explains | Misses by |", "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
        for (const [cell, r] of Object.entries(cells)) lines.push(`| ${cell} | ${NAMES.map((n) => (r.unreliable.includes(n) ? `(${f(r[n])})` : f(r[n]))).join(" | ")} | ${Math.round(100 * r.r2)}% | ${r.miss.toFixed(1)} |`);
        lines.push("");
    }
    lines.push("Toughness is a point for each time over the Replacement a Build stands by its sheet alone.", "");
    return lines.join("\n");
}

const HERE = (p) => new URL(`../data/${p}`, import.meta.url);
let KEPT = null;
/** The rates on file, with the Band version they were read from; null before the first Band that keeps its details. */
export function ratesOnFile() {
    if (KEPT === null) KEPT = fs.existsSync(HERE("rates.json")) ? JSON.parse(fs.readFileSync(HERE("rates.json"), "utf8")) : false;
    return KEPT || null;
}

/** Read them again from the Band's details: `node sim/atoms/rates.mjs`, and after every Band. */
export function writeRates() {
    const detail = JSON.parse(fs.readFileSync(HERE("band-detail.json"), "utf8"));
    const kept = { version: detail.version, generated: detail.generated, trials: detail.trials, rates: fitRates(rowsOf(detail)) };
    fs.writeFileSync(HERE("rates.json"), `${JSON.stringify(kept, null, 1)}\n`);
    fs.writeFileSync(new URL("../../Docs/sim/rates.md", import.meta.url), renderRates(kept.rates, kept));
    const all = Object.values(kept.rates).flatMap((c) => Object.values(c));
    return { r2: all.reduce((s, r) => s + r.r2, 0) / all.length, miss: all.reduce((s, r) => s + r.miss, 0) / all.length };
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    const { r2, miss } = writeRates();
    console.log(`rates: ${Math.round(100 * r2)}% explained on classes left out, ${miss.toFixed(2)} points missed a cell`);
}
