#!/usr/bin/env node
/**
 * The Ledger for a reader (#344): what every feature of a Build earned, through which of its effects, what its uses cost, and
 * what is left once the cost is taken off, in points of VORP.
 *
 *   netOf({ credit, along, lent, basic }, rates)     a feature's books in one cell → { gross, value, error }
 *   ledgerOf(rows, rates)                       a family's rows → { [subclass]: { [level]: { features, atoms, choices, … } } }
 *   compareWithRemovals(ledger, removals)       how the estimates rank the features against what the Build really loses
 *   renderLedger({ meta, family, rates })       the report
 *
 *   node sim/atoms/report.mjs rows.json --out ledger.md [--removals removal.json]     written again from the rows a run kept
 *
 * - **Gross** is the feature's own credit in VORP, through each cell's exchange rates (rates.mjs).
 * - **Net** is everything its uses earned, less what the same actions were worth on the basics. Everything: a Strike's bonuses
 *   are credited to the features that gave them, and the Strike is charged for its whole action, so what its owner's other
 *   features earned during the use (`along`) counts here, and a shot fired by another ability (`lent`) counts there. A passive
 *   costs nothing, and its net is its gross. Nets therefore overlap, as losses do, and must not be added up.
 * - What the basics were worth is planned as the policy plans, with no thought for overkill. It is held to what the plain Strikes
 *   and cantrips of the same fights really earned (`yieldOf`), so that a plain Strike nets nothing.
 * - A use that earns nothing itself (a move, a stance, a release) has no net: what it makes possible is credited elsewhere, and
 *   only taking it away can tell what it was worth.
 * - These are estimates. Where a Removal disagrees, the Removal is right.
 */
import fs from "node:fs";
import url from "node:url";
import { overused, PLAIN, rarelyUsed } from "./audit.mjs";
import { describe } from "./atom.mjs";
import { creditOf } from "./ledger.mjs";
import { PILLARS, ratesOnFile, toVorp } from "./rates.mjs";

const SEAT = "seat4";
const DAMAGE = PILLARS.damage;

export function netOf({ credit = {}, along = {}, lent = 0, basic = 0 }, rates) {
    const whole = { ...credit };
    for (const [p, n] of Object.entries(along)) whole[p] = (whole[p] ?? 0) + n;
    whole[DAMAGE] = (whole[DAMAGE] ?? 0) - lent - basic;
    return { gross: toVorp(credit, rates).value, ...toVorp(whole, rates) };
}

const sum = (xs) => xs.reduce((s, x) => s + x, 0);
const mean = (xs) => (xs.length ? sum(xs) / xs.length : 0);
const addTo = (to, from, by = 1) => {
    for (const [k, v] of Object.entries(from ?? {})) to[k] = (to[k] ?? 0) + v * by;
    return to;
};

/** A feature's whole credit in one cell: its Atoms' together. */
const creditsOf = (atoms) => Object.values(atoms ?? {}).reduce((s, l) => addTo(s, l.credit), {});

/** What an ability's own uses lent to others: a passive is there to be lent, and lends nothing away. */
const lentBy = (atoms, spent) => (spent?.actions > 0 ? sum(Object.values(atoms ?? {}).map((l) => l.lent ?? 0)) : 0);

/** What a hit point planned on the basics really came to in one cell, read off the uses that were basics; 1 where there were hardly any. */
export function yieldOf(books, spent) {
    let [planned, earned] = [0, 0];
    for (const [name, s] of Object.entries(spent)) {
        if (!(s.plain > 0.95 * s.basic)) continue;
        planned += s.basic;
        earned += sum(Object.values(creditsOf(books[name]))) + sum(Object.values(s.along ?? {})) - lentBy(books[name], s);
    }
    return planned > 0.5 ? Math.min(1.5, Math.max(0.5, earned / planned)) : 1;
}

/**
 * Each subclass at each level, every fight weighing the same. Uses are counted a fight, hit points a round, and VORP is worked out
 * in each cell with its own rates before the cells are put together. An error is the cells' mean and not smaller: the rates of
 * two cells are read off the same classes, and are wrong together.
 */
export function ledgerOf(rows, rates) {
    const out = {};
    for (const subclass of new Set(rows.map((r) => r.subclass))) for (const level of new Set(rows.map((r) => r.level))) {
        const cells = rows.filter((r) => r.subclass === subclass && r.level === level && r.test.ledger);
        if (!cells.length) continue;
        const features = new Map();
        const atoms = new Map();
        const choices = { turns: 0, actions: {} };
        const n = cells.length;
        let basics = 0;
        for (const { cell, test } of cells) {
            const books = test.ledger[SEAT] ?? {};
            const spent = test.spent?.[SEAT] ?? {};
            const fight = test.kpis.ttk.mean;
            const at = rates?.[level]?.[cell] ?? null;
            const yielded = yieldOf(books, spent);
            basics += yielded / n;
            for (const name of new Set([...Object.keys(books), ...Object.keys(spent)])) {
                const f = features.get(name) ?? { feature: name, uses: 0, actions: 0, reactions: 0, focus: 0, slots: 0, basic: 0, earned: 0, credit: {}, along: {}, gross: 0, value: 0, error: 0 };
                features.set(name, f);
                const credit = creditsOf(books[name]);
                const s = spent[name] ?? {};
                const [lent, basic] = [lentBy(books[name], s), (s.basic ?? 0) * yielded];
                for (const k of ["uses", "actions", "reactions", "focus"]) f[k] += ((s[k] ?? 0) * fight) / n;
                f.slots += (sum(Object.values(s.slots ?? {})) * fight) / n;
                f.basic += basic / n;
                addTo(f.credit, credit, 1 / n);
                addTo(f.along, s.along, 1 / n);
                f.earned += (sum(Object.values(credit)) + sum(Object.values(s.along ?? {})) - lent) / n;
                if (at) {
                    const x = netOf({ credit, along: s.along, lent, basic }, at);
                    for (const k of ["gross", "value", "error"]) f[k] += x[k] / n;
                }
                for (const [key, l] of Object.entries(books[name] ?? {})) {
                    const id = `${name}\n${key}`;
                    const a = atoms.get(id) ?? { feature: name, key, used: 0, landed: 0, triggered: 0, changed: 0, hp: 0, first: 0, gross: 0, waste: {}, under: {}, over: {} };
                    atoms.set(id, a);
                    for (const k of ["used", "landed", "triggered", "changed"]) a[k] += (l[k] * fight) / n;
                    a.hp += creditOf(l) / n;
                    a.first += l.rounds[1] / n;
                    if (at) a.gross += toVorp(l.credit, at).value / n;
                    const { stackedUnder, stackedOver, ...plain } = l.waste;
                    addTo(a.waste, plain, 1 / n);
                    addTo(a.under, stackedUnder, 1 / n);
                    addTo(a.over, stackedOver, 1 / n);
                }
            }
            choices.turns += test.choices?.[SEAT]?.turns ?? 0;
            for (const [name, c] of Object.entries(test.choices?.[SEAT]?.actions ?? {})) addTo((choices.actions[name] ??= { offered: 0, chosen: 0 }), c);
        }
        // A use that earned nothing has no net, and a Stride, a Step or a stand has none whatever happened on the way.
        const list = [...features.values()].map((f) => ({ ...f, net: f.earned > 0.005 && !PLAIN.has(f.feature) ? { value: f.value, error: f.error } : null }));
        (out[subclass] ??= {})[level] = {
            fights: cells.map((r) => r.cell), days: cells[0].test.trials, score: mean(cells.map((r) => r.vorp.score)), choices, yield: basics,
            features: list.sort((a, b) => (b.net?.value ?? -Infinity) - (a.net?.value ?? -Infinity)), atoms: [...atoms.values()].sort((a, b) => b.gross - a.gross || b.hp - a.hp),
        };
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Beside the Removals                                                                              */
/* ------------------------------------------------------------------------------------------------ */

/** A name as both sides spell it: "twin-fates (8)" and "Twin Fates" are one feature. */
const plainName = (name) => String(name).normalize("NFD").replace(/\p{M}/gu, "").replace(/\s*\([^)]*\)\s*$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Each value's place among the others, ties sharing theirs. */
function ranks(xs) {
    const sorted = [...xs].sort((a, b) => a - b);
    return xs.map((x) => (sorted.indexOf(x) + sorted.lastIndexOf(x)) / 2);
}

/** Spearman's rank correlation: 1 for the same order, −1 for the reverse, null under three pairs. */
export function rankAgreement(xs, ys) {
    if (xs.length < 3) return null;
    const [a, b] = [ranks(xs), ranks(ys)];
    const [ma, mb] = [mean(a), mean(b)];
    const cov = sum(a.map((x, i) => (x - ma) * (b[i] - mb)));
    const spread = Math.sqrt(sum(a.map((x) => (x - ma) ** 2)) * sum(b.map((y) => (y - mb) ** 2)));
    return spread > 0 ? cov / spread : null;
}

/**
 * `ledger` is one subclass's levels (ledgerOf), `removals` its rows (readRemovals). A cut is matched to the feature of its name, or
 * to those it says it takes (`credits`, the starts of their names). `misses` is every pair, the widest apart first.
 */
export function compareWithRemovals(ledger, removals, credits = {}) {
    const levels = Object.values(ledger);
    const net = new Map();
    for (const l of levels) for (const f of l.features) if (f.net) net.set(f.feature, (net.get(f.feature) ?? 0) + f.net.value / levels.length);
    const pairs = [];
    const unmatched = [];
    for (const r of removals) {
        const starts = credits[r.cut];
        const own = [...net].filter(([name]) => (starts ? starts.some((s) => name.startsWith(s)) : plainName(name) === plainName(r.cut)));
        if (own.length) pairs.push({ feature: r.cut, net: sum(own.map(([, v]) => v)), loss: r.loss, margin: r.margin });
        else unmatched.push(r.cut);
    }
    return { agreement: rankAgreement(pairs.map((p) => p.net), pairs.map((p) => p.loss)), pairs: pairs.length, misses: pairs.sort((a, b) => Math.abs(b.net - b.loss) - Math.abs(a.net - a.loss)), unmatched };
}

/* ------------------------------------------------------------------------------------------------ */
/*  For a reader                                                                                     */
/* ------------------------------------------------------------------------------------------------ */

const f1 = (n) => (Math.abs(n) < 0.05 ? "0.0" : n.toFixed(1));
const f2 = (n) => (Math.abs(n) < 0.005 ? "0" : n.toFixed(2));
const share = (a, b) => (b > 0.005 ? `${Math.round((100 * a) / b)}%` : "—");
const cell = (text) => String(text).replaceAll("|", "\\|");
const SHORT = Object.fromEntries(Object.entries(PILLARS).map(([name, p]) => [p, name]));

/** Where a feature's hit points went, the largest first. */
const byPillar = (credit) => Object.entries(credit).filter(([, v]) => v >= 0.05).sort((a, b) => b[1] - a[1]).map(([p, v]) => `${f1(v)} ${SHORT[p] ?? p}`).join(", ") || "—";

function costOf(f) {
    const parts = [[f.actions, "action"], [f.reactions, "reaction"], [f.focus, "Focus Point"], [f.slots, "spell slot"]].filter(([n]) => n > 0.005).map(([n, w]) => `${f2(n / f.uses)} ${w}${n / f.uses > 1.005 ? "s" : ""}`);
    return f.uses > 0.005 ? parts.join(", ") || "free" : "passive";
}

const WASTE = { overkill: "overkill", overheal: "overheal", unused: "rounds unused" };
const wasted = (a) => [...Object.entries(a.waste).map(([k, v]) => [WASTE[k] ?? k, v]), ["covered", sum(Object.values(a.under))]].filter(([, v]) => v >= 0.05).map(([k, v]) => `${f1(v)} ${k}`).join(", ") || "—";

export function renderLedger({ meta, family, rates, version = null, most = 25 }) {
    const ledger = ledgerOf(family.rows, rates);
    const lines = [
        `# ${meta?.name ?? meta?.id ?? "Class"} — the Ledger`,
        "",
        `What each feature earned, and through which effect, over ${family.rows[0]?.test.trials ?? 0} days in each of ${family.cells.length} fights. Hit Points are a round, uses are a fight,`,
        `and VORP is an estimate${version ? `, through the exchange rates of Band v${version}` : ""}: what a feature is really worth is what the class loses without it.`,
        "",
        "- **Gross**: the Hit Points credited to the feature itself, in VORP.",
        "- **Net**: all that its uses earned, bonuses from other features included, less what the same actions would have earned with plain",
        "  Strikes, Strides and cantrips. A Strike made by another ability counts there. Nets overlap, so they don't add up to the score.",
        "- **—** under Net: it earns nothing by itself. What it makes possible is credited to other features.",
        "",
    ];
    if (!rates) lines.push("⚠ There are no exchange rates yet (`sim/data/rates.json`), so there is no VORP here.", "");
    for (const [subclass, levels] of Object.entries(ledger)) for (const [level, l] of Object.entries(levels)) {
        lines.push(`## ${subclass}, level ${level}: ${f1(l.score)} VORP`, "", "| Feature | Uses | Each costs | Earned | Basics | Gross | Net |", "| --- | ---: | --- | --- | ---: | ---: | ---: |");
        const shown = l.features.filter((f) => f.earned >= 0.05 || f.uses >= 0.05);
        for (const f of shown) lines.push(`| ${cell(f.feature)} | ${f.uses > 0.005 ? f2(f.uses) : "—"} | ${costOf(f)} | ${byPillar(f.credit)} | ${f.basic >= 0.05 ? f1(f.basic) : "—"} | ${f1(f.gross)} | ${f.net ? `${f1(f.net.value)} ±${f1(f.net.error)}` : "—"} |`);
        lines.push("", "| Feature | Effect | Tried | Landed | Changed a result | Hit Points | VORP | In round 1 | Wasted |", "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |");
        const top = l.atoms.filter((a) => a.hp >= 0.05).slice(0, most);
        for (const a of top) lines.push(`| ${cell(a.feature)} | ${cell(describe(a.key))} | ${a.used > 0.005 ? f2(a.used) : "—"} | ${share(a.landed, a.used)} | ${a.triggered > 0.005 ? share(a.changed, a.triggered) : "—"} | ${f1(a.hp)} | ${f1(a.gross)} | ${share(a.first, a.hp)} | ${wasted(a)} |`);
        const left = l.atoms.filter((a) => a.hp >= 0.05).length - top.length;
        if (left > 0) lines.push("", `${left} smaller effects are left out.`);
        lines.push("");
        const covered = l.atoms.flatMap((a) => Object.entries(a.under).map(([by, hp]) => ({ feature: a.feature, by, hp }))).filter((x) => x.hp >= 0.05).sort((a, b) => b.hp - a.hp);
        if (covered.length) lines.push(`Bonuses that don't stack: ${covered.slice(0, 8).map((x) => `${x.feature} loses ${f1(x.hp)} Hit Points a round under ${x.by}`).join("; ")}.`, "");
        const few = rarelyUsed(l.choices);
        if (few.length) lines.push(`Hardly ever chosen: ${few.map((r) => `${r.action} (${r.chosen} of ${r.offered} turns)`).join(", ")}.`, "");
        const much = rates ? overused(l.choices, Object.fromEntries(l.features.filter((f) => f.net).map((f) => [f.feature, f.net]))) : [];
        if (much.length) lines.push(`Chosen often, for less than the basics earn: ${much.map((r) => r.action).join(", ")}.`, "");
    }
    return lines.join("\n");
}

/** The comparison for a reader: the agreement, and the features the two disagree on most. */
export function renderComparison(subclass, c, most = 8) {
    const lines = [`## ${subclass}: the Ledger beside the Removals`, "",
        `${c.pairs} of ${c.pairs + c.unmatched.length} removals have a feature of their own in the Ledger. ${c.agreement == null ? "Too few to compare." : `The two put them in the same order to ${c.agreement.toFixed(2)} (1 is the same order, 0 no relation).`}`, ""];
    if (c.pairs) lines.push("| Feature | Net, estimated | Really loses | Apart |", "| --- | ---: | ---: | ---: |", ...c.misses.slice(0, most).map((m) => `| ${cell(m.feature)} | ${f1(m.net)} | ${f1(m.loss)} ±${f1(m.margin)} | ${f1(m.net - m.loss)} |`), "");
    return lines.join("\n");
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    const args = process.argv.slice(2);
    const flag = (name) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : null);
    const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
    const family = read(args[0]);
    const kept = ratesOnFile();
    let md = renderLedger({ meta: { name: flag("name") ?? family.name }, family, rates: kept?.rates, version: kept?.version });
    if (flag("removals")) {
        const { readRemovals } = await import("../removal.mjs");
        const credits = flag("spec") ? (await import(url.pathToFileURL(flag("spec")).href)).meta.without : {};
        const removals = readRemovals(read(flag("removals")));
        for (const [subclass, levels] of Object.entries(ledgerOf(family.rows, kept?.rates))) {
            const own = removals.filter((r) => r.subclass === subclass);
            const named = Object.fromEntries(Object.entries(credits?.[subclass] ?? {}).filter(([, g]) => g.credits).map(([cut, g]) => [cut, g.credits]));
            if (own.length) md += `\n${renderComparison(subclass, compareWithRemovals(levels, own, named))}`;
        }
    }
    if (flag("out")) fs.writeFileSync(flag("out"), md);
    else process.stdout.write(md);
}
