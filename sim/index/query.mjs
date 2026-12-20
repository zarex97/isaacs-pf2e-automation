#!/usr/bin/env node
/**
 * What an agent may ask the Simulator (#355), by one of two doors that give the same answer: this command, and a local MCP server (mcp.mjs).
 *
 *   npm run sim:query -- headroom '{"class":"saint"}'
 *
 *   headroom   where a class sits by level and fight, what it is made of, its idle reactions and the bonuses it keeps up
 *   search     cards by words, value, level, kind, cost or tags, or the ones most like another (`like`)
 *   estimate   what a draft would be worth, step by step (Docs/agents/draft-format.md)
 *   sweep      the same draft with one thing changed at a time
 *   check      the draft in the engine: a few minutes, and a wide margin
 *
 * Every figure comes with its margin, its source and the Band it belongs to. A bad request says what is wrong with it and what it could
 * have asked. No answer is over 8 KB: a list that would be is cut, and says by how much.
 */
import url from "node:url";
import { nearest, slugOf } from "./card.mjs";
import { calibrate, calibration, checkInEngine, kindOf } from "./check.mjs";
import { estimate, loadIndex, sweep } from "./estimate.mjs";

export const MOST = 8192;
const bytes = (x) => Buffer.byteLength(JSON.stringify(x));
const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
const mean = (xs) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);

class Refusal extends Error {}
const refuse = (why) => { throw new Refusal(why); };

const draftSchema = { type: "object", description: "A draft, as Docs/agents/draft-format.md says: name, class, level, cost, limit, delivery, outcomes or effects" };
export const COMMANDS = {
    headroom: {
        says: "Where a class stands by level and fight beside the official range, what its score is made of, how busy its reaction is, and the bonuses it already keeps up",
        takes: { class: { type: "string" }, subclass: { type: "string" } }, needs: ["class"], run: headroom,
    },
    search: {
        says: "Feature cards: by words, class, origin, kind, tags, level or value, or those most like one card. The best first",
        takes: { text: { type: "string" }, class: { type: "string" }, origin: { type: "string", enum: ["official", "homebrew"] }, kind: { type: "string", enum: ["feat", "feature", "group"] }, tags: { type: "array", items: { type: "string" } }, level: { type: "array", items: { type: "number" }, description: "[lowest, highest]" }, value: { type: "array", items: { type: "number" }, description: "[lowest, highest] VORP" }, cost: { description: "actions a use, or \"reaction\" or \"passive\"" }, like: { type: "string", description: "a card's id" }, limit: { type: "number" } },
        needs: [], run: search,
    },
    estimate: { says: "What a draft would be worth to its class, in steps that add up, with its margin, warnings and nearest measured precedents", takes: { draft: draftSchema }, needs: ["draft"], run: ({ draft }, index) => ({ ...rounded(estimate(draft, index)), past: past(draft) }) },
    sweep: { says: "The same draft with one thing changed at a time: what each change is worth", takes: { draft: draftSchema, axes: { type: "object", description: "{ \"cost\": [1, 2], \"effects.0.value\": [1, 2] }" } }, needs: ["draft", "axes"], run: ({ draft, axes }, index) => ({ margin: r1(estimate(draft, index).margin), source: "estimate", changes: sweep(draft, axes, index).map((c) => ({ ...c, total: r1(c.total), effect: r1(c.effect) })) }) },
    check: { says: "The draft in the engine, on its real class, over the same days with and without it. Takes minutes; its margin is near 0.9", takes: { draft: draftSchema, days: { type: "number" } }, needs: ["draft"], run: async ({ draft, days = 600 }, index) => { const c = await checkInEngine(draft, { index, trials: Math.min(1000, days) }); return { ...c, source: "quick check", gain: r1(c.gain), margin: r1(c.margin), credit: r1(c.credit), estimate: c.estimate && { total: r1(c.estimate.total), margin: r1(c.estimate.margin) } }; } },
};

const rounded = (e) => ({ ...Object.fromEntries(Object.entries(e).map(([k, v]) => [k, typeof v === "number" && k !== "level" && k !== "band" ? r1(v) : v])), position: e.position && Object.fromEntries(Object.entries(e.position).map(([k, v]) => [k, r1(v)])), source: "estimate" });

/** How far estimates of its kind have been from what was measured: told beside a new one, never added to it. */
function past(draft) {
    const c = calibrate(calibration())[kindOf(draft)];
    return c ? { measured: c.n, averageMiss: r1(c.error), bias: c.bias == null ? "too few results to tell" : r1(c.bias) } : "no draft of its kind has been measured yet";
}

function headroom({ class: cls, subclass }, index) {
    const own = index.classes.filter((c) => c.class === cls);
    if (!own.length) refuse(`No class "${cls}". There are ${[...new Set(index.classes.map((c) => c.class))].sort().join(", ")}`);
    const c = subclass ? own.find((x) => x.subclass === subclass) : own.find((x) => x.layers) ?? own[0];
    if (!c) refuse(`The ${cls} has no subclass "${subclass}". There are ${own.map((x) => x.subclass).join(", ")}`);
    const official = index.classes.filter((x) => x.origin === "official" && x.layers);
    const levels = Object.entries(c.score).map(([level, cells]) => {
        const names = Object.keys(cells).filter((x) => index.band.cells[level]?.[x]);
        const range = (k) => mean(names.map((x) => index.band.cells[level][x][k]));
        const now = mean(names.map((x) => cells[x]));
        return {
            level: Number(level), now: r1(now), official: { low: r1(range("min")), median: r1(range("median")), high: r1(range("max")) }, roomToHighest: r1(range("max") - now),
            over: names.filter((x) => cells[x] > index.band.cells[level][x].max), under: names.filter((x) => cells[x] < index.band.cells[level][x].min),
            ...(c.layers?.[level] ? { layers: Object.fromEntries(["numbers", "features", "feats"].map((s) => { const v = official.map((x) => x.layers[level]?.[s]?.[0]).filter(Number.isFinite).sort((a, b) => a - b); return [s, { own: r1(c.layers[level][s][0]), margin: r1(c.layers[level][s][1]), official: v.length ? [r1(v[0]), r1(v.at(-1))] : null }]; })) } : {}),
        };
    });
    return { id: c.id, origin: c.origin, source: "Band runs", margin: 0.5, mean: r1(c.mean), levels, reactionUsed: `${Math.round(100 * Math.min(1, c.reactions))}% of rounds`, anActionIsWorth: c.action, bonusesAlreadyThere: c.bonuses, ...(own.length > 1 ? { otherSubclasses: own.filter((x) => x !== c).map((x) => `${x.subclass} ${r1(x.mean)}`) } : {}) };
}

const brief = (c) => ({ id: c.id, level: c.level, kind: c.kind, vorp: c.value.vorp, margin: c.value.margin, source: c.value.source, ...(c.value.vorp == null ? { verdict: c.value.verdict, under: c.value.under } : {}), ...(c.value.against ? { against: c.value.against } : {}), summary: c.summary });

function search(q, index) {
    let list = index.features;
    const known = new Set(list.flatMap((c) => c.tags));
    for (const t of q.tags ?? []) if (!known.has(t)) refuse(`No card has the tag "${t}". There are ${[...known].sort().join(", ")}`);
    if (q.class && !list.some((c) => c.class === q.class)) refuse(`No class "${q.class}". There are ${[...new Set(list.map((c) => c.class))].sort().join(", ")}`);
    const between = (x, range, what) => { if (!Array.isArray(range) || range.length !== 2) refuse(`${what} takes two numbers: [lowest, highest]`); return x != null && x >= range[0] && x <= range[1]; };
    if (q.class) list = list.filter((c) => c.class === q.class);
    if (q.origin) list = list.filter((c) => c.origin === q.origin);
    if (q.kind) list = list.filter((c) => c.kind === q.kind);
    if (q.tags) list = list.filter((c) => q.tags.every((t) => c.tags.includes(t)));
    if (q.level) list = list.filter((c) => between(c.level, q.level, "level"));
    if (q.value) list = list.filter((c) => between(c.value.vorp, q.value, "value"));
    if (q.cost != null) list = list.filter((c) => (typeof q.cost === "number" ? Math.round(c.cost.actions) === q.cost : c.tags.includes(q.cost)));
    if (q.text) { const words = slugOf(q.text).split("-"); list = list.filter((c) => { const all = `${c.id} ${slugOf(c.summary)} ${c.tags.join(" ")}`; return words.every((w) => all.includes(w)); }); }
    if (q.like) {
        const it = index.features.find((c) => c.id === q.like);
        if (!it) refuse(`No card "${q.like}". Search by text to find its id`);
        // Likeness is measured in the whole index's spread, then narrowed to what was asked for.
        const among = new Set(list);
        list = nearest(it, index.features, index.features.length).filter((c) => among.has(c));
    } else list = [...list].sort((a, b) => (b.value.vorp ?? -Infinity) - (a.value.vorp ?? -Infinity) || (a.id < b.id ? -1 : 1));
    return { found: list.length, cards: list.slice(0, Math.min(30, q.limit ?? 10)).map(brief) };
}

/** An answer within 8 KB: the longest list gives up its last until it fits. */
function fit(answer) {
    const out = structuredClone(answer);
    while (bytes(out) > MOST - 60) {
        const lists = Object.entries(out).filter(([, v]) => Array.isArray(v) && v.length > 1).sort((a, b) => bytes(b[1]) - bytes(a[1]));
        if (!lists.length) return { band: out.band, error: "The answer is over 8 KB: ask for less" };
        lists[0][1].pop();
        out.cut = (out.cut ?? 0) + 1;
    }
    return out;
}

/** One question, one answer, for both doors. Never throws at a question that is wrong. */
export async function answer(command, args = {}, index = null) {
    const c = COMMANDS[command];
    const version = index?.version ?? null;
    try {
        if (!c) refuse(`No command "${command}". There are ${Object.keys(COMMANDS).join(", ")}`);
        if (!args || typeof args !== "object" || Array.isArray(args)) refuse(`${command} takes an object: ${Object.keys(c.takes).join(", ")}`);
        for (const k of Object.keys(args)) if (!(k in c.takes)) refuse(`${command} takes no "${k}", only ${Object.keys(c.takes).join(", ")}`);
        for (const k of c.needs) if (args[k] == null) refuse(`${command} needs "${k}"`);
        const from = index ?? loadIndex();
        return fit({ band: from.version, ...(await c.run(args, from)) });
    } catch (err) {
        return { band: version, error: err.message };
    }
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    const [command, json] = process.argv.slice(2);
    let args = {};
    try { args = json ? JSON.parse(json) : {}; } catch (err) { console.log(JSON.stringify({ error: `That is not JSON: ${err.message}` })); process.exit(2); }
    const out = await answer(command, args);
    console.log(JSON.stringify(out, null, 1));
    if (out.error) process.exitCode = 2;
}
