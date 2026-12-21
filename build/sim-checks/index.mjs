/**
 * The index agents read (#352): a card says where its figure came from and never passes an estimate off as a measurement, likeness finds
 * features that do the same job, and the same data gives the same files.
 */
import { atom, atomKey } from "../../sim/atoms/atom.mjs";
import { BRIEF_BYTES, briefOf, buildIndex } from "../../sim/index/build.mjs";
import { handle } from "../../sim/index/mcp.mjs";
import { answer } from "../../sim/index/query.mjs";
import { calibrate, checkInEngine, recordable } from "../../sim/index/check.mjs";
import { unplayable, withDraft } from "../../sim/index/play.mjs";
import { checkDraft } from "../../sim/index/draft.mjs";
import { estimate, sweep } from "../../sim/index/estimate.mjs";
import { parseForm } from "../../sim/atoms/probe.mjs";
import { verdictOf } from "../../sim/removal.mjs";
import { nearest, pick, slugOf, valueOf } from "../../sim/index/card.mjs";

const line = (more) => ({ used: 0, landed: 0, triggered: 0, changed: 0, lasted: 0, inside: 0, lent: 0, credit: {}, rounds: [0, 0, 0, 0, 0], waste: {}, ...more });
const fear = (n) => ({ [atomKey(atom({ kind: "condition", slug: "frightened", size: 1, delivery: "will save", aim: 1, duration: 1 }))]: line({ used: 0.5, landed: 0.3, triggered: 1, changed: 0.1 * n, credit: { contributed: 1 + n / 10, mitigated: 1 }, rounds: [0, 1, 1, n / 10, 0] }) });
const blow = (n, type = "slashing") => ({ [atomKey(atom({ kind: "damage", size: "2d8", type, delivery: "strike", aim: 1 }))]: line({ used: 1, landed: 0.6, credit: { effectiveDamage: 8 + n }, rounds: [0, 3, 3, 2 + n, 0] }) });
const balm = (n) => ({ [atomKey(atom({ kind: "healing", size: "3d8", aim: 1 }))]: line({ used: 0.3, landed: 0.3, credit: { effectiveHealing: 4 + n }, rounds: [0, 0, 2, 2 + n, 0] }) });
const FEATURES = { Demoralize: fear(1), "Dread Glare": fear(2), "Battle Cry": fear(3), "Fell Shout": fear(1.5), "Grim Look": fear(2.5), Slash: blow(1), Cleave: blow(2), Gash: blow(3), Salve: balm(1), Balm: balm(2), "healing potion": balm(1) };
const spent = (actions, more = {}) => ({ uses: 0.5, actions, reactions: 0, focus: 0, slots: {}, basic: 1, plain: 0, ...more });

/** A class of one subclass at two levels, in three fights. */
const family = (subclass = "only") => ({
    subclasses: [subclass], levels: [5, 10], cells: ["boss-moderate", "squad-moderate", "swarm-moderate"],
    rows: [5, 10].flatMap((level) => ["boss-moderate", "squad-moderate", "swarm-moderate"].map((cell) => ({
        level, cell, subclass, vorp: { score: 8, tempo: 0.1 },
        test: { trials: 100, kpis: { ttk: { mean: 4 } }, ledger: { seat4: FEATURES }, spent: { seat4: Object.fromEntries(Object.keys(FEATURES).map((f) => [f, spent(0.5)])) }, choices: { seat4: { turns: 100, actions: {} } } },
    }))),
});
const RATE = { damage: 1, help: 1, protection: 1, healing: 1, denial: 1, toughness: 0, error: { damage: 0.1, help: 0.1, protection: 0.1, healing: 0.1, denial: 0.1 } };
const rates = Object.fromEntries([5, 10].map((l) => [l, Object.fromEntries(["boss-moderate", "squad-moderate", "swarm-moderate"].map((c) => [c, RATE]))]));
const precedents = { classes: { knight: { subclass: "only", feats: [
    { id: "battle-cry", slot: 4, vorp: 1.5, margin: 0.4, verdict: "measured", byLevel: { 5: [1.5, 0.5] }, byShape: { boss: 2, squad: 1, swarm: 0.5 }, instead: [], against: "an empty Slot" },
    { id: "grim-look", slot: 6, vorp: 0.2, margin: 0.4, verdict: "too small to measure", byLevel: {}, byShape: {}, instead: [], against: "an empty Slot" },
] } } };
const data = () => ({ version: 5, rates, precedents, official: { ...family("knight"), subclasses: ["knight"] }, homebrew: [{ cls: "ours", family: family() }] });

export default async function ({ check }) {
    check("card: a measured value is never replaced by an estimate", [pick(["price", "removal"]), pick(["price", "ledger"]), pick([])], ["removal", "ledger", null]);
    const small = valueOf({ removal: { vorp: 0.2, margin: 0.7 }, ledger: { vorp: 4, margin: 0.1 } });
    check("card: too small to measure is said, with no number passed off as exact", [small.verdict, small.vorp, small.under, small.source], ["too small to measure", null, 0.7, "removal"]);

    const index = buildIndex(data());
    const cards = index.features.trim().split("\n").map((l) => JSON.parse(l));
    const card = (id) => cards.find((c) => c.id === id);
    check("card: same data, same files", JSON.stringify(buildIndex(data())), JSON.stringify(index));
    check("card: a feat and its Ledger line are one card, under the measured value", [cards.filter((c) => c.class === "knight" && slugOf(c.name) === "battle-cry").length, card("knight:only:battle-cry").value.source, card("knight:only:battle-cry").value.vorp, card("knight:only:battle-cry").kind, card("knight:only:battle-cry").level], [1, "removal", 1.5, "feat", 4]);
    check("card: what was not taken away is an estimate, and says so", [card("ours:only:battle-cry").value.source, card("ours:only:battle-cry").summary.includes("estimated")], ["ledger", true]);
    check("card: the summary of a small one gives no figure but what it is under", [card("knight:only:grim-look").summary.includes("Too small to measure (under 0.5)"), card("knight:only:grim-look").summary.includes("0.2")], [true, false]);
    check("card: what everyone owns is nobody's feature", cards.some((c) => c.name === "healing potion"), false);
    check("card: its tags come of its effects", ["frightened", "will-save", "help", "active"].filter((t) => !card("ours:only:demoralize").tags.includes(t)), []);
    check("card: its cost is a use's, not a round's", [card("ours:only:slash").cost.actions, card("ours:only:slash").perFight], [1, 2]);

    const near = nearest(card("ours:only:demoralize"), cards, 5);
    check("nearest: a fear ability finds others, and never itself", [near.length, near.every((c) => c.tags.includes("frightened")), near.some((c) => c.id === "ours:only:demoralize")], [5, true, false]);
    check("nearest: a healer finds a healer", nearest(card("ours:only:salve"), cards, 1)[0].tags.includes("healing"), true);

    const lots = Array.from({ length: 400 }, (_, i) => ({ ...card("knight:only:battle-cry"), name: `a feat with a long name indeed ${i}` }));
    const band = { cells: Object.fromEntries([1, 5, 10, 15, 20].map((l) => [l, Object.fromEntries(["boss-moderate", "boss-severe", "squad-moderate", "squad-severe", "swarm-moderate", "swarm-severe"].map((c) => [c, { min: -10, max: 14, median: 3 }]))])) };
    const brief = briefOf({ version: 5, band, features: lots });
    check("brief: fits in 6 KB, with its tables and its Band", [Buffer.byteLength(brief) <= BRIEF_BYTES, brief.includes("Band v5"), brief.includes("| 20 |"), brief.includes("What it does not see")], [true, true, true, true]);
    /* Drafts, on a made-up book: 5th level, the same at 15th. */
    {
        const book = (entries) => Object.fromEntries(Object.entries(entries).map(([name, v]) => [name, { form: parseForm(name), full: { value: v, margin: 0.1, verdict: verdictOf(v, 0.1), byLevel: { 5: [v, 0.1], 15: [v, 0.1] }, at: {} } }]));
        const prices = { warrior: book({
            "frightened 1;every=round": 4, "frightened 1": 1, "frightened 1;every=other": 2.4, "frightened 1;via=save;every=round": 2, "frightened 1;targets=2;every=round": 6, "frightened 2": 2, "frightened 2;every=round": 7,
            "ally +1 attack": 1, "ally +1 attack;every=round": 3, "2d6 damage": 1, "2d6 damage;every=round": 3, prone: 2, "+1 AC": 1.5,
        }) };
        const made = (cls, more = {}) => ({ id: `${cls}:only`, version: 5, class: cls, subclass: "only", score: { 5: { "boss-moderate": 8 } }, action: { 5: 0.5 }, reactions: 0, bonuses: [], ...more });
        const world = { version: 5, miss: 1, prices, features: cards, band: { cells: { 5: { "boss-moderate": { min: -5, max: 10, median: 3 } } } }, classes: [
            made("knight"), made("bard", { bonuses: [{ to: "attack+skill", type: "status", size: 1, rolls: 4 }] }), made("busy", { reactions: 0.8 }),
        ] };
        const boost = { type: "effect", effect: { modifiers: [{ domains: ["attack"], value: 1, type: "status" }] } };
        const scare = (value) => ({ type: "condition", slug: "frightened", value });
        const draft = (more) => ({ name: "a draft", class: "knight", level: 5, cost: 1, limit: "once", effects: [scare(1)], ...more });
        const est = (more, index = world) => estimate(draft(more), index);

        check("draft: what the engine can't play is listed, not guessed", checkDraft(draft({ trigger: "ally speaks" })), ["trigger not playable: ally speaks"]);
        check("draft: nor is what has no price", [checkDraft(draft({ effects: [{ type: "condition", slug: "doomed" }] })), est({ effects: [{ type: "condition", slug: "doomed" }] }).complete], [["not priced: doomed: no price"], false]);
        check("draft: what its writer left out is said again with it", est({ notCovered: ["it also glows"] }).warnings.includes("not covered: it also glows"), true);
        check("draft: a good one has nothing against it", checkDraft(draft({})), []);
        const e = est({ limit: "other", replaces: "knight:only:battle-cry" });
        check("estimate: the steps add up to the total", Math.abs(e.raw + e.actions + e.stacking + e.reaction + e.displaced - e.total) < 1e-9, true);
        check("estimate: its actions are charged what they earn its class, every use", [e.raw, e.actions, e.displaced], [2.4, -1, -1.5]);
        const beside = est({ class: "bard", effects: [boost] });
        const alone = est({ effects: [boost] });
        check("estimate: a second +1 status to attack beside a bard's is discounted", [beside.stacking < 0 && beside.warnings.length > 0, alone.stacking], [true, 0]);
        const react = { cost: "reaction", trigger: "own hit" };
        check("estimate: a reaction on a class that never uses its own keeps its value, and on a busy one does not", [est(react).reaction, est({ ...react, class: "busy" }).reaction < 0], [0, true]);
        check("estimate: the margin is at least the calculator's own error", e.margin >= world.miss, true);
        const throws = (fn) => { try { fn(); return false; } catch { return true; } };
        check("estimate: numbers from another Band are refused", throws(() => est({}, { ...world, version: 6 })), true);
        check("estimate: an effect of one degree is weighed by how often it comes", (({ raw }) => Math.round(raw * 1000) / 1000)(est({ effects: undefined, limit: "round", delivery: "save", save: "will", outcomes: { failure: [scare(1)], criticalFailure: [scare(1)] } })), 2);
        check("estimate: its own bonus counts for the rounds it is on", est({ effects: [{ type: "effect", self: true, effect: { modifiers: [{ domains: ["ac"], value: 1, type: "status" }] } }], duration: 2 }).raw, 0.75);
        check("estimate: it stands beside what was measured, and says where its class would be", [e.precedents.every((p) => p.vorp === null || typeof p.vorp === "number"), e.precedents.length > 0, e.position.now, e.position.high], [true, true, 8, 10]);
        check("estimate: a class it does not know is said", est({ class: "jester" }).warnings.some((w) => w.includes('no class "jester"')), true);
        check("estimate: frightened 2 is frightened 1 a round later, unless it says how long it lasts", [est({ cost: 0, effects: [scare(2)] }).raw, est({ cost: 0, effects: [scare(2)], duration: 1 }).raw], [3, 2]);
        const tuned = sweep(draft({}), { "effects.0.value": [1, 2], limit: ["round"], cost: [2] }, world);
        check("sweep: weaker never costs more, one thing at a time", [tuned[0].total <= tuned[1].total, tuned[0].effect, tuned[2].change, tuned[3].effect], [true, 0, 'limit = "round"', -0.5]);
    }
    /* The two doors. */
    {
        const book = (entries) => Object.fromEntries(Object.entries(entries).map(([name, v]) => [name, { form: parseForm(name), full: { value: v, margin: 0.1, verdict: verdictOf(v, 0.1), byLevel: { 5: [v, 0.1] }, at: {} } }]));
        const world = { version: 5, miss: 1, prices: { warrior: book({ "frightened 1": 1 }) }, features: cards, band, classes: index.classes.trim().split("\n").map((l) => JSON.parse(l)) };
        const draft = { name: "a draft", class: "knight", level: 5, cost: 1, effects: [{ type: "condition", slug: "frightened", value: 1 }] };
        const asked = [["headroom", { class: "ours" }], ["search", { tags: ["frightened"], limit: 3 }], ["search", { like: "ours:only:demoralize" }], ["estimate", { draft }], ["sweep", { draft, axes: { cost: [1, 2] } }], ["search", { tags: ["no-such"] }], ["dance", {}]];
        const differ = [];
        const heavy = [];
        for (const [name, args] of asked) {
            const one = await answer(name, args, world);
            const { result } = await handle({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, world);
            if (result.content[0].text !== JSON.stringify(one, null, 1) || result.isError !== !!one.error) differ.push(name);
            if (Buffer.byteLength(JSON.stringify(one)) > 8192 || (!one.error && one.band !== 5)) heavy.push(name);
        }
        check("query: both doors give the same answer, each with its Band", [differ, heavy], [[], []]);
        const said = async (name, args) => (await answer(name, args, world)).error;
        check("query: a bad request explains itself", [(await said("dance", {})).includes("headroom, search"), await said("headroom", {}), (await said("search", { colour: "red" })).includes('takes no "colour"'), (await said("search", { tags: ["no-such"] })).includes("frightened"), (await said("headroom", { class: "jester" })).includes("knight")], [true, 'headroom needs "class"', true, true, true]);
        const many = { ...world, features: Array.from({ length: 300 }, (_, i) => ({ ...card("knight:only:battle-cry"), id: `x:${i}`, summary: "a long summary ".repeat(40) })) };
        const big = await answer("search", { limit: 30 }, many);
        check("query: no answer is over 8 KB, and a cut one says so", [Buffer.byteLength(JSON.stringify(big)) <= 8192, big.cut > 0, big.found], [true, true, 300]);
        const found = await answer("search", { tags: ["frightened"], origin: "official" }, world);
        check("query: every figure has its margin and its source", found.cards.every((c) => c.margin != null && c.source), true);
        check("query: what is too small has no figure", found.cards.find((c) => c.id === "knight:only:grim-look").vorp, null);
        const tools = (await handle({ jsonrpc: "2.0", id: 2, method: "tools/list" })).result.tools;
        check("mcp: it introduces itself, lists its five tools, and lets a notification pass", [(await handle({ id: 1, method: "initialize" })).result.serverInfo.name, tools.map((t) => t.name), await handle({ method: "notifications/initialized" })], ["simulator", ["headroom", "search", "estimate", "sweep", "check"], null]);
    }

    /* Drafts in the engine. */
    {
        const scare = (value) => ({ type: "condition", slug: "frightened", value });
        const copy = { name: "a copy", class: "barbarian", subclass: "decay", level: 5, slot: 2, cost: 2, limit: "round", delivery: "strike", outcomes: { success: [scare(1)], criticalSuccess: [scare(2)] } };
        const two = { cells: ["boss-moderate", "squad-moderate"], workers: 2 };
        const same = await checkInEngine(copy, { ...two, trials: 250 });
        check("check: a copy of an official feat is worth what the feat is", [Math.abs(same.gain) <= same.margin + 0.5, same.credit > 0, same.problems], [true, true, []]);
        const blessing = { name: "a blessing", class: "fighter", level: 5, cost: 0, limit: "round", effects: [scare(2)] };
        const free = await checkInEngine(blessing, { ...two, trials: 60 });
        check("check: something good and free is a gain", free.gain > 2, true);
        check("check: a margin past 1 settles nothing", [free.margin > 1, free.verdict, free.conclusive], [true, "not conclusive", false]);
        // Every kind of draft plays a day to its end, and is used.
        const heals = { type: "heal", formula: "4d8" }, boost = { type: "effect", effect: { modifiers: [{ domains: ["attack"], value: 2, type: "status" }] } }, burn = { type: "damage", formula: "3d6" };
        const kinds = [
            { cost: 2, delivery: "save", save: "reflex", area: "10-foot burst", effects: [{ type: "damage", formula: "8d6" }] }, { cost: 1, area: "30-foot emanation", effects: [boost] }, { cost: 1, effects: [heals] }, { cost: 1, delivery: "check", save: "will", outcomes: { success: [scare(2)], criticalSuccess: [scare(3)] } },
            ...["own hit", "own failed roll", "ally hit", "enemy enters reach", "turn start", "turn end"].map((trigger) => ({ cost: "reaction", trigger, effects: [burn] })),
        ].map((d, i) => ({ name: `kind ${i}`, class: "fighter", level: 10, limit: "round", ...d }));
        const idle = [];
        for (const d of kinds) if (!((await checkInEngine(d, { ...two, trials: 12 })).credit > 0)) idle.push(d.trigger ?? d.name);
        check("check: every kind of draft is played", idle, []);
        const standing = withDraft({ level: 5, actions: [], speed: 25, hp: 50 }, { name: "swift", level: 5, passive: true, effects: [{ type: "speed", feet: 10 }, { type: "effect", self: true, effect: { modifiers: [{ domains: ["ac"], value: 1, type: "status" }] } }] });
        check("check: a passive is on the sheet, its bonus of its own type", [standing.speed, standing.standing[0].modifiers[0].type, standing.actions.length], [35, "status", 0]);
        check("check: what the engine plays only for good is said", unplayable({ cost: 1, effects: [{ type: "speed", feet: 10 }] }).length, 1);

        const row = (n, more = {}) => ({ name: `f${n}`, kind: "active", estimate: 1, measured: 2, margin: 0.4, source: "full", ...more });
        check("calibrate: a bias is told only from five results up", [calibrate([1, 2, 3, 4].map((n) => row(n))).active, calibrate([1, 2, 3, 4, 5].map((n) => row(n))).active], [{ n: 4, error: 1, bias: null }, { n: 5, error: 1, bias: 1 }]);
        check("calibrate: quick checks and wide margins teach nothing", [row(1, { source: "quick" }), row(2, { margin: 1.4 }), row(3), row(4, { source: "removal" })].map(recordable), [false, false, true, true]);
    }
    check("index: a class says where it stands", JSON.parse(index.classes.split("\n").find((l) => l.includes('"ours"'))).mean, 8);
    {
        // The blind trial (#355): a feat's own cards are out of the index it is estimated with, so its measurement can't leak in.
        const { blindTrial } = await import("../../sim/index/blind.mjs");
        const { loadIndex } = await import("../../sim/index/estimate.mjs");
        const { readFileSync } = await import("node:fs");
        const read = (f) => JSON.parse(readFileSync(new URL(`../../sim/data/${f}`, import.meta.url), "utf8"));
        const feats = read("blind-feats.json").feats, t = blindTrial(feats, loadIndex(), read("precedents.json"));
        check("blind: every feat is estimated at each level it was measured, and the miss is their mean distance", [t.rows.length, Math.abs(t.miss - t.rows.reduce((s, r) => s + Math.abs(r.miss), 0) / t.rows.length) < 1e-9], [feats.reduce((s, f) => s + f.levels.length, 0), true]);
    }
}
