/**
 * What every official class loses without each of its class feats (#351): the measured precedents a new feat is held against. A removal
 * spec (removal.mjs) over all of them, `fighter:default~vicious-swing (1)`, each feat at the first two Benchmark levels it is held at.
 *
 *   npm run sim -- sim/removal-official.mjs --removal --trials 600 --out report/precedents.md --json report/precedents-rows.json
 *   node sim/removal-official.mjs report/precedents-rows.json        writes sim/data/precedents.json
 *
 *   officialRemovals(mods) → { meta, build }
 *   precedentsOf(family) → { [class]: { subclass, feats: [{ id, slot, vorp, margin, verdict, byLevel, byShape, instead, against }] } }
 *
 * A feat is measured **against an empty Slot**, which flatters it: something else would take its place. Every figure says so.
 */
import fs from "node:fs";
import url from "node:url";
import { bandClasses } from "./band.mjs";
import { stable } from "./cache.mjs";
import { featSlots } from "./layers.mjs";
import { BASE, partsOf, readRemovals } from "./removal.mjs";
import { buildSeat } from "./seat.mjs";
import { heldAt, levelsFor } from "./swaps.mjs";

export const AGAINST = "an empty Slot";

const slug = (name) => String(name).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const named = (spec) => [...(spec.coverage?.modelled ?? []), ...(spec.coverage?.unmodelled ?? []).map((u) => u.item)];

/** The feats a class's Default Build holds, with the levels where taking each away changes it: `[{ slot, id, levels }]`. */
export function featsOf(mod, subclass = mod.meta.defaultSubclass) {
    const held = heldAt(mod, subclass);
    const build = (level, picks) => buildSeat(mod, level, { subclass, seat: "seat4", picks });
    const out = [];
    for (const slot of featSlots(mod.meta).sort((a, b) => a - b)) {
        const levels = levelsFor(slot).filter((l) => stable(build(l, {})) !== stable(build(l, { [slot]: "none" })));
        if (!levels.length) continue;
        // A line may hold a feat its Slot does not list: its name is then what the Build no longer says it plays.
        let id = held(slot, mod.meta.slots[slot]);
        if (!id || id === "none") {
            const without = new Set(named(build(levels[0], { [slot]: "none" })));
            id = slug(named(build(levels[0], {})).filter((n) => !without.has(n))[0] ?? "");
        }
        out.push({ slot, id: id || "unnamed", levels });
    }
    return out;
}

export function officialRemovals(mods) {
    const by = new Map(mods.map((m) => [m.meta.id, m]));
    const gone = new Map();
    const levels = {};
    for (const m of mods) {
        const who = `${m.meta.id}:${m.meta.defaultSubclass ?? "default"}`;
        const feats = featsOf(m);
        gone.set(`${who}~${BASE}`, {});
        levels[`${who}~${BASE}`] = [...new Set(feats.flatMap((f) => f.levels))];
        for (const f of feats) {
            const name = `${who}~${f.id} (${f.slot})`;
            gone.set(name, { [f.slot]: "none" });
            levels[name] = f.levels;
        }
    }
    const subclasses = [...gone.keys()];
    return {
        // `levels`: where each version is played, so a run is not five times as long as it need be (family.mjs).
        meta: { id: "official-removals", name: "Official feats, each taken away", subclasses, defaultSubclass: subclasses[0], slots: {}, handles: [], levels },
        build(level, { subclass = subclasses[0], seat } = {}) {
            const picks = gone.get(subclass);
            if (!picks) throw new Error(`Nothing called "${subclass}" to take away`);
            const { subclass: who, cut } = partsOf(subclass);
            const at = who.indexOf(":");
            // The label keeps two versions apart in the run cache.
            return { ...buildSeat(by.get(who.slice(0, at)), level, { subclass: who.slice(at + 1), seat, picks }), cut };
        },
    };
}

const r2 = (n) => Math.round(n * 100) / 100;
const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;

export function precedentsOf(family) {
    const out = {};
    for (const r of readRemovals(family)) {
        const at = r.subclass.indexOf(":");
        const [, id, slot] = /^(.*) \(([\d.]+)\)$/.exec(r.cut);
        // Bosses, squads and swarms apart: what a feat is good for.
        const shapes = [...new Set(r.cells.map((c) => c.cell.split("-")[0]))];
        (out[r.subclass.slice(0, at)] ??= { subclass: r.subclass.slice(at + 1), feats: [] }).feats.push({
            id, slot: Number(slot), vorp: r2(r.loss), margin: r2(r.margin), verdict: r.verdict, against: AGAINST,
            byLevel: Object.fromEntries(Object.entries(r.byLevel).map(([l, x]) => [l, [r2(x.loss), r2(x.margin)]])),
            byShape: Object.fromEntries(shapes.map((s) => [s, r2(mean(r.cells.filter((c) => c.cell.startsWith(s)).map((c) => c.loss)))])),
            instead: r.instead.map((i) => ({ feature: i.feature, gain: r2(i.gain) })),
        });
    }
    for (const c of Object.values(out)) c.feats.sort((a, b) => a.slot - b.slot);
    return out;
}

const mods = [];
for (const id of bandClasses()) mods.push(await import(`./classes/${id}.mjs`));
export const { meta, build } = officialRemovals(mods);

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    const family = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
    const classes = precedentsOf(family);
    fs.writeFileSync(new URL("./data/precedents.json", import.meta.url), `${JSON.stringify({ generated: new Date().toISOString().slice(0, 10), days: family.rows[0].test.trials, against: AGAINST, classes }, null, 1)}\n`);
    console.log(`precedents: ${Object.values(classes).reduce((s, c) => s + c.feats.length, 0)} feats of ${Object.keys(classes).length} classes`);
}
