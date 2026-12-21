#!/usr/bin/env node
/**
 * The Price book (#347): what one effect is worth in VORP, read off the probe runs (probe.mjs, passes.mjs) and kept in
 * `sim/data/prices.json`, with `Docs/sim/price-book.md` for a reader.
 *
 *   readPrices([{ family, party }])    runs' rows → { [who]: { [form]: { form, [party]: price } } }
 *       price = { value, margin, verdict, byLevel: { [level]: [value, margin] }, at: { [level]: { [cell]: [value, margin] } } }
 *   factorsOf(prices, who)             each sweep as factors on its Atom's anchor: { [atom]: { value, changes: { [change]: { … } } } }
 *   cornersOf(prices, factors, who)    two changes at once, beside the two factors multiplied
 *   witnessCheck(factors)              sickened 1 and temporary HP beside their kinds' typical Atoms: do the six speak for the rest?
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
import { readRemovals, SMALLEST } from "../removal.mjs";
import { ANCHOR, changed, CHANGES, cornersOf, DOUBTS, factor, factorsOf, witnessCheck } from "./price-core.mjs";
import { ATOMS, nameOf, parseForm } from "./probe.mjs";

export { cornersOf, factor, factorsOf, witnessCheck };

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
        lines.push(...table([...head("Effect"), "Twice as large"], own.map((e) => [`${e.form.atom}${ATOMS[e.form.atom].on === "always" ? " †" : ""}${DOUBTS[e.form.atom] ? " ‡" : ""}`, told(e.full), ...perLevel(e.full), told(forms[nameOf({ ...e.form, size: 2 })]?.full)])));
        const doubted = own.filter((e) => DOUBTS[e.form.atom]);
        if (doubted.length) lines.push("‡ Not to be quoted:", "", ...doubted.map((e) => `- **${e.form.atom}**: ${DOUBTS[e.form.atom]}.`), "");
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
    const checked = witnessCheck(factors);
    if (checked.length) {
        lines.push("### Do the six speak for the rest?", "", "Each of the last two beside the typical Atom of its kind, change by change. They are apart when they differ by more than both margins together plus a quarter of the typical factor.", "");
        for (const witness of [...new Set(checked.map((x) => x.witness))]) {
            const own = checked.filter((x) => x.witness === witness), off = own.filter((x) => x.apart), type = own[0].type;
            const closest = own.reduce((m, x) => (x.gap / x.allowed > m.gap / m.allowed ? x : m));
            lines.push(off.length
                ? `- **${witness}** against ${type}: apart on ${off.map((x) => `${say(x.change)} (×${f2(x.witnessFactor)} against ×${f2(x.typeFactor)})`).join(", ")}. Its kind's other Atoms should be swept too.`
                : `- **${witness}** against ${type}: together on all ${own.length} changes. The closest is ${say(closest.change)}: ×${f2(closest.witnessFactor)} against ×${f2(closest.typeFactor)}, ${f2(closest.gap)} apart where ${f2(closest.allowed)} is allowed.`);
        }
        lines.push("", checked.some((x) => x.apart) ? "So the six don't yet speak for every kind." : "So the six speak for both kinds, and their factors may be used for the other Atoms of those kinds.", "");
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
