/**
 * Feature cards (#352): what the Simulator measured about one feature, small enough to read and to search. One JSON object a line.
 *
 *   { id, version, name, class, subclass, origin, kind, level, cost, perFight, atoms, value, use, waste, stacking, instead, fingerprint, tags, summary }
 *
 *   value        { source, vorp, margin, verdict, byLevel, byShape, against? }, from the most reliable source there is (SOURCES). Too small to
 *                measure has no figure, only what it is `under`
 *   fingerprint  ten numbers for likeness: the five pillars' shares, its value against bosses and swarms beside its average, how much came
 *                in round 1, how often it landed, how often it changed a result
 *   tags         read off its Atoms and its cost, never off flavour text
 *
 * `nearest(card, cards, n)` measures likeness in each number's own spread over the cards: by angle, most of them are too alike to rank.
 */
import { atomFrom, describe } from "../atoms/atom.mjs";
import { PILLARS } from "../atoms/rates.mjs";
import { SMALLEST, verdictOf } from "../removal.mjs";

/** Where a value may come from, the most reliable first. */
export const SOURCES = ["removal", "swap", "ledger", "price"];
export const pick = (names) => SOURCES.find((s) => names.includes(s)) ?? null;

const SAID = { removal: "measured by taking it away", swap: "measured against what it replaced", ledger: "estimated from what it did", price: "estimated from its effects' prices" };

export const slugOf = (name) => String(name).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const r2 = (n) => (n == null ? null : Math.round(n * 100) / 100);
const sum = (xs) => xs.reduce((s, x) => s + x, 0);

/** The best of `{ removal, swap, ledger, price }`, each `{ vorp, margin, byLevel, byShape }`. */
export function valueOf(given) {
    const source = pick(Object.keys(given).filter((k) => given[k]));
    if (!source) return { source: null, vorp: null, margin: null, verdict: "not measured", byLevel: {}, byShape: {} };
    const g = given[source];
    const verdict = verdictOf(g.vorp, g.margin);
    const measured = verdict === "measured";
    return {
        source, vorp: measured ? r2(g.vorp) : null, ...(measured ? {} : { under: r2(Math.max(SMALLEST, g.margin)) }), margin: r2(g.margin), verdict,
        byLevel: Object.fromEntries(Object.entries(g.byLevel ?? {}).map(([l, v]) => [l, Array.isArray(v) ? v.map(r2) : r2(v)])),
        byShape: Object.fromEntries(Object.entries(g.byShape ?? {}).map(([s, v]) => [s, r2(v)])), ...(g.against ? { against: g.against } : {}),
    };
}

const PILLAR_TAG = { effectiveDamage: "damage", contributed: "help", mitigated: "protection", effectiveHealing: "healing", denialValue: "denial" };

/** Something nobody saw at work: a group of features, or one the Ledger credits under another name. */
const unseen = (card) => !card.atoms.length && !(card.perFight >= 0.05);
/** A reaction taken once in a while by something that works all the time does not make it a reaction. */
const reacts = (card) => card.cost.reactions > 0 && !card.cost.actions && card.perFight >= 0.2;

export function tagsOf(card) {
    const { atoms, cost, credit = {} } = card;
    const out = new Set();
    for (const { key } of atoms) {
        const a = atomFrom(key);
        out.add(a.kind);
        if (a.kind === "condition") out.add(a.slug);
        if (a.kind === "modifier") {
            if (a.type) out.add(a.type);
            for (const d of a.slug.split("+")) out.add(d);
        }
        if ((a.kind === "damage" || a.kind === "persistent") && a.type) out.add(a.type);
        if (a.delivery !== "auto") out.add(a.delivery.replace(" ", "-"));
        if (a.aim === "self") out.add("self");
        else if (typeof a.aim === "string") out.add("area");
    }
    const whole = sum(Object.values(credit));
    for (const [p, v] of Object.entries(credit)) if (whole > 0 && v / whole >= 0.25) out.add(PILLAR_TAG[p] ?? p);
    if (card.kind === "group") out.add("group");
    else if (!unseen(card)) out.add(reacts(card) ? "reaction" : cost.actions > 0 ? "active" : "passive");
    if (cost.focus > 0) out.add("focus");
    if (cost.slots > 0) out.add("slot");
    return [...out].filter(Boolean).sort();
}

export function fingerprintOf(card) {
    const credit = card.credit ?? {};
    const whole = sum(Object.values(credit)) || 1;
    const shape = card.value.byShape ?? {};
    const shapes = Object.values(shape);
    const mean = shapes.length ? sum(shapes) / shapes.length : 0;
    const beside = (s) => (shape[s] == null ? 0 : Math.max(-3, Math.min(3, (shape[s] - mean) / Math.max(SMALLEST, Math.abs(mean)))));
    return [...Object.values(PILLARS).map((p) => (credit[p] ?? 0) / whole), beside("boss"), beside("swarm"), card.use.round1 ?? 0, card.use.landed ?? 0, card.use.changed ?? 0].map(r2);
}

/** How far each number strays over the cards; what never differs tells nothing apart. */
function spreads(cards) {
    return cards[0].fingerprint.map((_, i) => {
        const xs = cards.map((c) => c.fingerprint[i]);
        const m = sum(xs) / xs.length;
        return Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / xs.length);
    });
}

const KEPT = new WeakMap();
export function nearest(card, cards, n = 5) {
    if (!cards.length) return [];
    if (!KEPT.has(cards)) KEPT.set(cards, spreads(cards));
    const by = KEPT.get(cards);
    const far = (c) => Math.sqrt(sum(c.fingerprint.map((x, i) => (by[i] > 1e-9 ? ((x - card.fingerprint[i]) / by[i]) ** 2 : 0))));
    const tags = new Set(card.tags);
    // Between two as near, the one that does more of the same things.
    const shared = (c) => c.tags.filter((t) => tags.has(t)).length / Math.max(1, new Set([...c.tags, ...tags]).size);
    return cards.filter((c) => c.id !== card.id && c.atoms.length).map((c) => ({ c, d: far(c) - shared(c) })).sort((a, b) => a.d - b.d || (a.c.id < b.c.id ? -1 : 1)).slice(0, n).map((x) => x.c);
}

const f1 = (n) => n.toFixed(1);
export function toldValue(v) {
    if (!v.source) return "Not measured";
    const what = v.verdict === "measured" ? `${f1(v.vorp)} ±${f1(v.margin)} VORP` : `Too small to measure (under ${f1(v.under)})`;
    return `${what}, ${SAID[v.source]}${v.against ? `, against ${v.against}` : ""}`;
}

function summaryOf(card) {
    const each = [[card.cost.actions, "action"], [card.cost.reactions, "reaction"], [card.cost.focus, "Focus Point"], [card.cost.slots, "spell slot"]].filter(([n]) => n >= 0.05).map(([n, w]) => `${n % 1 ? f1(n) : n} ${w}${n > 1 ? "s" : ""}`);
    const how = card.kind === "group" ? "Several features together" : unseen(card) ? "Credited to other features" : card.perFight >= 0.05 && (card.cost.actions || !card.cost.reactions || reacts(card)) ? `${each.join(" and ") || "Free"}, ${f1(card.perFight)} times a fight` : "Passive";
    const does = card.atoms.slice(0, 3).map((a) => describe(a.key)).join("; ");
    return `${how}. ${does ? `${does}. ` : ""}${toldValue(card.value)}.`;
}

/**
 * @param o.who      { class, subclass, origin: "official" | "homebrew" }
 * @param o.feature  its rows in the Ledger report, by level: `{ [level]: { feature, atoms, rounds } }` (atoms/report.mjs), or null when no Ledger has it
 * @param o.values   `{ removal, ledger, … }` (valueOf)
 */
export function cardOf({ version, who, name, kind, level, ledger = {}, values, instead = [] }) {
    const levels = Object.values(ledger);
    const n = Math.max(1, levels.length);
    const over = (f) => sum(levels.map(f)) / n;
    const uses = over((l) => l.feature.uses);
    const each = (k) => (uses > 0 ? r2(over((l) => l.feature[k]) / uses) : 0);
    const credit = {};
    for (const l of levels) for (const [p, v] of Object.entries(l.feature.credit)) credit[p] = (credit[p] ?? 0) + v / n;
    const atoms = new Map();
    for (const l of levels) for (const a of l.atoms) {
        const x = atoms.get(a.key) ?? { key: a.key, hp: 0, used: 0, landed: 0, triggered: 0, changed: 0, first: 0, waste: {}, under: {} };
        for (const k of ["hp", "used", "landed", "triggered", "changed", "first"]) x[k] += a[k] / n;
        for (const k of ["waste", "under"]) for (const [w, v] of Object.entries(a[k])) x[k][w] = (x[k][w] ?? 0) + v / n;
        atoms.set(a.key, x);
    }
    const list = [...atoms.values()].sort((a, b) => b.hp - a.hp || (a.key < b.key ? -1 : 1));
    const total = (k) => sum(list.map((a) => a[k]));
    const share = (a, b) => (b > 0.005 ? r2(a / b) : null);
    const small = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v >= 0.05).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, r2(v)]));
    const merged = (k) => list.reduce((s, a) => { for (const [w, v] of Object.entries(a[k])) s[w] = (s[w] ?? 0) + v; return s; }, {});
    const card = {
        id: [who.class, who.subclass, slugOf(name)].filter(Boolean).join(":"), version, name, ...who, kind, level,
        cost: { actions: each("actions"), reactions: each("reactions"), focus: each("focus"), slots: each("slots") }, perFight: r2(uses),
        atoms: list.slice(0, 6).map((a) => ({ key: a.key, hp: r2(a.hp) })), credit: small(credit), value: valueOf(values),
        use: { landed: share(total("landed"), total("used")), changed: share(total("changed"), total("triggered")), round1: share(total("first"), total("hp")) },
        waste: small(merged("waste")), stacking: small(merged("under")), instead,
    };
    card.fingerprint = fingerprintOf(card);
    card.tags = tagsOf(card);
    card.summary = summaryOf(card);
    return card;
}
