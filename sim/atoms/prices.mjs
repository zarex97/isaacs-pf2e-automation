#!/usr/bin/env node
/**
 * The Price book (#347): what one effect is worth in VORP, read off the probe runs (probe.mjs, passes.mjs) and kept in
 * `sim/data/prices.json`, with `Docs/sim/price-book.md` for a reader.
 *
 *   readPrices([{ family, party }])    runs' rows → { [who]: { [form]: { form, [party]: price } } }
 *       price = { value, margin, verdict, byLevel: { [level]: [value, margin] }, at: { [level]: { [cell]: [value, margin] } } }
 *   factorsOf(prices, who)             each sweep as factors on its Atom's anchor: { [atom]: { value, changes: { [change]: { … } } } }
 *   cornersOf(prices, factors, who)    two changes at once, beside the two factors multiplied
 *   renderPrices(prices)               the book
 *
 *   node sim/atoms/prices.mjs base.json sweeps.json … [martial=allies.json] [caster=…]      writes both files
 *
 * - A price is what the character gained: a loss with its sign turned (removal.mjs), over the same days with and without the Atom.
 * - A factor is a price over the anchor's (passes.mjs). Its margin carries both, so a factor of a price near nothing says so by its width.
 * - Where a form was played in two runs, the later file's price stands.
 */
import fs from "node:fs";
import url from "node:url";
import { readRemovals, SMALLEST, verdictOf } from "../removal.mjs";
import { ANCHOR, SIX, WITNESSES } from "./passes.mjs";
import { ATOMS, nameOf, parseForm } from "./probe.mjs";

const REFERENCE = parseForm("nothing");
const CHANGES = ["duration", "targets", "via", "every"];

const round = (n) => Math.round(n * 1000) / 1000;

export function readPrices(runs) {
    const out = {};
    for (const { family, party = "full" } of runs) {
        // A run's days: the fewer, the wider the margin, so they are told with the price.
        const days = family.rows[0]?.test.trials ?? 0;
        for (const r of readRemovals(family)) {
            const entry = ((out[r.subclass] ??= {})[r.cut] ??= { form: parseForm(r.cut) });
            const at = {};
            for (const c of r.cells) (at[c.level] ??= {})[c.cell] = [round(-c.loss), round(c.margin)];
            entry[party] = {
                value: round(-r.loss), margin: round(r.margin), verdict: r.verdict, days,
                byLevel: Object.fromEntries(Object.entries(r.byLevel).map(([l, x]) => [l, [round(-x.loss), round(x.margin)]])), at,
            };
        }
    }
    return out;
}

/** a ÷ b with a margin: both relative margins together; null where b cannot be told from nothing. */
export function factor(a, b) {
    if (verdictOf(b.value, b.margin) !== "measured") return null;
    const value = a.value / b.value;
    return { value, margin: Math.sqrt(a.margin ** 2 + (value * b.margin) ** 2) / Math.abs(b.value) };
}

const anchorOf = (atom) => nameOf({ ...parseForm(atom), ...ANCHOR });
/** What a form changes from its Atom's anchor: `[["targets", 2]]`. One use that lasts longer is one change (passes.mjs). */
const changed = (form) => CHANGES.filter((k) => form[k] !== (ANCHOR[k] ?? REFERENCE[k]) && !(k === "every" && form.every === "once" && form.duration !== 1)).map((k) => [k, form[k]]);

export function factorsOf(prices, who = "warrior", party = "full") {
    const out = {};
    for (const atom of [...SIX, ...WITNESSES]) {
        const own = prices[who]?.[anchorOf(atom)]?.[party];
        if (!own) continue;
        const changes = {};
        for (const entry of Object.values(prices[who])) {
            const c = entry.form.atom === atom && entry[party] ? changed(entry.form) : [];
            if (c.length !== 1 || entry.form.size !== 1 || entry.form.cost !== 0) continue;
            changes[c[0].join("=")] = { price: entry[party], factor: factor(entry[party], own) };
        }
        out[atom] = { price: own, changes };
    }
    return out;
}

export function cornersOf(prices, factors, who = "warrior", party = "full") {
    const out = [];
    for (const [name, entry] of Object.entries(prices[who] ?? {})) {
        const c = changed(entry.form);
        const of = factors[entry.form.atom];
        if (c.length !== 2 || entry.form.size !== 1 || entry.form.cost !== 0 || !of || !entry[party]) continue;
        const [a, b] = c.map((x) => of.changes[x.join("=")]?.factor);
        const both = factor(entry[party], of.price);
        if (a && b && both) out.push({ name, both, product: { value: a.value * b.value, margin: Math.hypot(a.margin * b.value, b.margin * a.value) } });
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */

const f1 = (n) => (Math.abs(n) < 0.05 ? "0.0" : n.toFixed(1)).replace("-", "−");
const f2 = (n) => n.toFixed(2).replace("-", "−");
const told = (p) => (p ? (p.verdict === "measured" ? `**${f1(p.value)}** ±${p.margin.toFixed(1)}` : `too small (${f1(p.value)} ±${p.margin.toFixed(1)})`) : "—");
const factored = (x) => (x ? `×${f2(x.value)} ±${x.margin.toFixed(2)}` : "—");
const table = (head, rows) => [`| ${head.join(" | ")} |`, `| ${head.map((_, i) => (i ? "---:" : "---")).join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`), ""];
const WHO = { warrior: "the plain warrior", caster: "the plain caster", fighter: "the fighter", wizard: "the wizard" };
const SAID = { duration: (v) => (v === "fight" ? "one use, the whole fight" : `one use, ${v} rounds`), targets: (v) => (typeof v === "number" ? `${v} targets` : v === "burst" ? "a 10-foot burst" : "a 30-foot emanation"), via: (v) => ({ strike: "on a Strike that hits", save: "a saving throw", check: "a skill check" })[v], every: (v) => (v === "once" ? "one use, 1 round" : "every other round") };
const say = (change) => { const [k, v] = change.split("="); return SAID[k](Number.isFinite(Number(v)) ? Number(v) : v); };

export function renderPrices(prices) {
    const levels = [...new Set(Object.values(prices).flatMap((forms) => Object.values(forms).flatMap((e) => Object.values(e).flatMap((p) => Object.keys(p?.byLevel ?? {})))))].sort((a, b) => a - b);
    const lines = ["# The Price book", "",
        "What one effect is worth, in VORP, on a character with no class features at all, averaged over every fight and level measured.",
        `The margin holds the true value nineteen times in twenty. Under ${SMALLEST}, or under its own margin, it is too small to measure: not zero, unknown.`, ""];
    const perLevel = (p) => levels.map((l) => (p?.byLevel[l] ? f1(p.byLevel[l][0]) : "—"));
    const head = (first) => [first, "VORP", ...levels.map((l) => `Level ${l}`)];
    const plain = (f, size) => f.atom !== "nothing" && nameOf({ ...f, size: 1 }) === f.atom && f.size === size;
    for (const [who, forms] of Object.entries(prices)) {
        const own = Object.values(forms).filter((e) => plain(e.form, 1) && e.full).sort((a, b) => b.full.value - a.full.value);
        if (!own.length) continue;
        lines.push(`## One effect on ${WHO[who]}`, "", "Used once a fight, on one target, for one round, automatically and for nothing. Those marked † are on all the time.", "");
        lines.push(...table([...head("Effect"), "Twice as large"], own.map((e) => [`${e.form.atom}${ATOMS[e.form.atom].on === "always" ? " †" : ""}`, told(e.full), ...perLevel(e.full), told(forms[nameOf({ ...e.form, size: 2 })]?.full)])));
    }
    const tax = Object.entries(prices).flatMap(([who, forms]) => Object.values(forms).filter((e) => e.form.atom === "nothing" && e.full && (e.full.value || e.full.margin)).map((e) => ({ who, cost: e.form.cost, p: e.full })).sort((a, b) => String(a.cost).localeCompare(String(b.cost))));
    if (tax.length) lines.push("## What an action costs", "", "Spent on nothing in the first round of each fight.", "", ...table(head("Who spends what"), tax.map((t) => [`${WHO[t.who]}: ${t.cost === "reaction" ? "its reaction" : `${t.cost} action${t.cost > 1 ? "s" : ""}`}`, told(t.p), ...perLevel(t.p)])));
    const factors = factorsOf(prices);
    if (Object.values(factors).some((x) => Object.keys(x.changes).length)) {
        const all = [...new Set(Object.values(factors).flatMap((x) => Object.keys(x.changes)))].sort((a, b) => CHANGES.indexOf(a.split("=")[0]) - CHANGES.indexOf(b.split("=")[0]));
        const atoms = Object.keys(factors);
        lines.push("## What changing one thing does", "", "Against the same effect used every round on one target for one round, automatically. The last two are there to see whether the first six speak for the rest.", "");
        lines.push(...table(["Change", ...atoms], [["as it is", ...atoms.map((a) => told(factors[a].price))], ...all.map((c) => [say(c), ...atoms.map((a) => factored(factors[a].changes[c]?.factor))])]));
    }
    const corners = cornersOf(prices, factors);
    if (corners.length) lines.push("## Two changes at once", "", "Whether the factors may be multiplied.", "", ...table(["Form", "Measured", "The two multiplied"], corners.map((c) => [c.name, factored(c.both), factored(c.product)])));
    const parties = Object.values(prices.warrior ?? {}).filter((e) => e.martial || e.caster);
    if (parties.length) lines.push("## In other parties", "", "Used every round.", "", ...table(["Effect", "Reference party", "Martial party", "Caster party"], parties.map((e) => [e.form.atom, told(e.full), told(e.martial), told(e.caster)])));
    return lines.join("\n");
}

const HERE = (p) => new URL(`../data/${p}`, import.meta.url);
let KEPT = null;
/** The prices on file; null before the first run of them. */
export function pricesOnFile() {
    if (KEPT === null) KEPT = fs.existsSync(HERE("prices.json")) ? JSON.parse(fs.readFileSync(HERE("prices.json"), "utf8")) : false;
    return KEPT || null;
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    const runs = process.argv.slice(2).map((arg) => {
        const [, party, file] = /^(?:(martial|caster|full)=)?(.+)$/.exec(arg);
        return { party: party ?? "full", family: JSON.parse(fs.readFileSync(file, "utf8")) };
    });
    const prices = readPrices(runs);
    fs.writeFileSync(HERE("prices.json"), `${JSON.stringify({ generated: new Date().toISOString().slice(0, 10), prices })}\n`);
    fs.writeFileSync(new URL("../../Docs/sim/price-book.md", import.meta.url), `${renderPrices(prices)}\n`);
    console.log(`prices: ${Object.values(prices).reduce((s, x) => s + Object.keys(x).length, 0)} forms`);
}
