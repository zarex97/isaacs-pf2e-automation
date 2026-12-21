/**
 * The Power budget (#349): a class in three layers, each played over the same days, so that what a class is worth can be told apart
 * into where it comes from.
 *
 *   numbers    its own sheet — Hit Points, AC, saves, Perception, Speed, attack and DCs — and its best plain attack, without riders.
 *              No reactions, no code of its own, no slots, no Focus Points
 *   features   its Default Build with every class feat Slot left empty: features, subclass and spell slots stay
 *   whole      its Default Build
 *
 *   layerOf(mod, level, layer, { subclass, seat }) → spec
 *   layerSpec(mods) → { meta, build }        a removal spec (removal.mjs): `fighter:default~base` whole, `~features`, `~numbers`
 *   readLayers(family) → { [class]: { subclass, levels: { [level]: { numbers, features, feats, whole } } } }
 *   renderLayers(layers, official) → string
 *   node sim/layers.mjs official.json [homebrew.json]   writes Docs/sim/power-budget.md, the homebrew set against the official
 *
 * The plain attack is the best of the class's own basics (atoms/basics.mjs): a blast for a kineticist, a vial for an alchemist, the
 * eidolon's Strike for a summoner. A class with none has the plain caster's, at its own DC.
 *
 * The layers describe a class and prove nothing against it: a feature that pays only with a feat looks small, and a class whose
 * attack is unusual compares less well.
 */
import fs from "node:fs";
import url from "node:url";
import { basicsOf } from "./atoms/basics.mjs";
import * as plainCaster from "./classes/plain-caster.mjs";
import { propertyRunes } from "./gear.mjs";
import { BASE, MARGIN, partsOf } from "./removal.mjs";
import { averageOf } from "./rules/dice.mjs";
import { pairedDelta } from "./run.mjs";
import { buildSeat } from "./seat.mjs";
import { CLASS_FEAT_LEVELS } from "./swaps.mjs";

export const LAYERS = ["numbers", "features", "whole"];

/** A Slot that holds a class feat; the others hold a thesis, an epithet, an Augury: the class's own. */
export function featSlots(meta) {
    const levels = new Set(meta?.featLevels ?? CLASS_FEAT_LEVELS);
    return Object.keys(meta?.slots ?? {}).filter((s) => levels.has(Number(s)));
}

const listOf = (damage) => [].concat(damage ?? []).map((d) => (typeof d === "string" ? { formula: d } : d)).filter((d) => !d.persistent);
const average = (a) => listOf(a.damage).reduce((s, d) => s + averageOf(d.formula), 0);

/** Hit points an action, against a creature of its level (GM Core's moderate AC; a save it fails about as often as not). */
function worth(a, level) {
    const each = average(a) / (a.cost ?? 1);
    if (a.kind === "save") return 0.7 * each;
    const hit = Math.max(0.05, Math.min(0.95, (21 + (a.attack ?? 0) - (14.5 + 1.5 * level)) / 20));
    return each * (hit + Math.max(0.05, hit - 0.5));
}

const KEPT = ["id", "name", "kind", "cost", "attack", "damage", "type", "traits", "reach", "range", "volley", "dc", "save", "basic", "area", "affects", "rank", "spell", "cantrip", "spellAttack", "group"];

/** The best plain attack of a Build, with nothing a feature put on it: its dice, its bonus and the runes everyone owns. */
export function plainAttackOf(spec) {
    // A gunslinger's shot says which Strike it comes to, and pays for its Reload.
    const own = (s) => basicsOf(s).map((a) => (typeof a.plainAttack === "object" ? { ...a.plainAttack, kind: "strike", cost: 2 } : a));
    const attacks = (list) => list.filter((a) => (a.kind === "strike" || a.kind === "save") && average(a) > 0);
    let found = attacks([...own(spec), ...(spec.companions ?? []).filter((c) => c.sharesHp).flatMap(own)]);
    // An alchemist's vials take two actions and nothing else: no basic, and still what it has every turn.
    if (!found.length) found = attacks(spec.actions).filter((a) => !a.resource && !a.frequency && !a.recharge && !a.perRound && typeof (a.cost ?? 1) === "number" && (a.cost ?? 1) <= 2);
    // One attack in several forms (a psychic's unleashed, a blade released) is its plainest: the others are a feature's doing.
    const plain = found.filter((a) => !found.some((b) => b !== a && (a.id === b.id ? average(b) < average(a) : a.id.startsWith(`${b.id}-`))));
    const best = plain.sort((a, b) => worth(b, spec.level) - worth(a, spec.level))[0];
    if (!best) return { ...plainCaster.build(spec.level).actions[0], dc: spec.spellDC ? "spell" : "class" };
    const runes = new Set(propertyRunes(spec.level).map((r) => `${r.formula} ${r.type}`));
    const extra = (best.extra ?? []).filter((e) => !e.precision && !e.when && runes.has(`${e.formula} ${e.type}`));
    return { ...Object.fromEntries(KEPT.filter((k) => best[k] !== undefined).map((k) => [k, best[k]])), ...(extra.length ? { extra } : {}) };
}

export function layerOf(mod, level, layer, { subclass = mod.meta?.defaultSubclass, seat = "seat4" } = {}) {
    if (!LAYERS.includes(layer)) throw new Error(`No layer "${layer}"; there are ${LAYERS.join(", ")}`);
    if (layer === "whole") return buildSeat(mod, level, { subclass, seat });
    const spec = buildSeat(mod, level, { subclass, seat, picks: Object.fromEntries(featSlots(mod.meta).map((s) => [s, "none"])) });
    if (layer === "features") return spec;
    const attack = plainAttackOf(spec);
    const back = attack.range > 10 && spec.formation === "back";
    return {
        id: spec.id, name: spec.name, side: spec.side, level, hp: spec.hp, ac: spec.ac, speed: spec.speed, perception: spec.perception, saves: spec.saves,
        ...(spec.classDC ? { classDC: spec.classDC } : {}), ...(spec.spellDC ? { spellDC: spec.spellDC } : {}),
        ...(back ? { formation: "back", ...(spec.backDistance ? { backDistance: spec.backDistance } : {}) } : {}),
        actions: [attack],
    };
}

/** Classes as one removal spec, each on its default subclass: the two layers below the whole are what is "taken away". */
export function layerSpec(mods) {
    const by = new Map(mods.map((m) => [m.meta.id, m]));
    const subclasses = mods.flatMap((m) => { const name = `${m.meta.id}:${m.meta.defaultSubclass ?? "default"}`; return [`${name}~${BASE}`, `${name}~features`, `${name}~numbers`]; });
    return {
        meta: { id: "layers", name: "Classes in three layers", subclasses, defaultSubclass: subclasses[0], slots: {}, handles: [] },
        build(level, { subclass = subclasses[0], seat } = {}) {
            const { subclass: who, cut } = partsOf(subclass);
            const at = who.indexOf(":");
            const mod = by.get(who.slice(0, at));
            if (!mod) throw new Error(`No class "${who.slice(0, at)}" among ${[...by.keys()].join(", ")}`);
            // The label keeps two layers apart in the run cache.
            return { ...layerOf(mod, level, cut === BASE ? "whole" : cut, { subclass: who.slice(at + 1), seat }), layer: subclass };
        },
    };
}

const mean = (xs) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);

/** Each step as VORP with its margin: the numbers against the Replacement, then what features and feats add, day against day. */
export function readLayers(family) {
    const at = new Map(family.rows.map((r) => [`${r.subclass}|${r.level}|${r.cell}`, r]));
    const out = {};
    for (const name of new Set(family.rows.map((r) => partsOf(r.subclass).subclass))) {
        const [id, subclass] = [name.slice(0, name.indexOf(":")), name.slice(name.indexOf(":") + 1)];
        const levels = {};
        for (const level of new Set(family.rows.map((r) => r.level))) {
            const row = (layer, cell) => at.get(`${name}~${layer}|${level}|${cell}`);
            const cells = family.cells.filter((c) => ["numbers", "features", BASE].every((l) => row(l, c)));
            if (!cells.length) continue;
            const score = (layer) => mean(cells.map((c) => row(layer, c).vorp.score));
            const step = (above, below) => {
                const each = cells.map((c) => pairedDelta(row(above, c).test, row(below, c).test, row(BASE, c).test.kpis.ttk.mean / (1 - row(BASE, c).vorp.tempo)));
                return { value: mean(each.map((d) => d.delta)), margin: (MARGIN * Math.sqrt(each.reduce((s, d) => s + d.se ** 2, 0))) / each.length };
            };
            levels[level] = { numbers: { value: score("numbers") }, features: step("features", "numbers"), feats: step(BASE, "features"), whole: { value: score(BASE) } };
        }
        out[id] = { subclass, levels };
    }
    return out;
}

const f1 = (n) => (Math.abs(n) < 0.05 ? "0.0" : n.toFixed(1)).replace("-", "−");
const STEPS = ["numbers", "features", "feats", "whole"];
const SAID = { numbers: "Numbers", features: "Class features", feats: "Feats", whole: "Whole" };

/** Where every official class's steps fall at a level: the range a homebrew class's are set against. */
export function rangesOf(layers, level) {
    return Object.fromEntries(STEPS.map((s) => {
        const all = Object.values(layers).map((c) => c.levels[level]?.[s]?.value).filter(Number.isFinite).sort((a, b) => a - b);
        return [s, all.length ? { min: all[0], median: all.length % 2 ? all[(all.length - 1) / 2] : (all[all.length / 2 - 1] + all[all.length / 2]) / 2, max: all.at(-1) } : null];
    }));
}

export function renderLayers(layers, official = layers, { trials = null } = {}) {
    const levels = [...new Set(Object.values(layers).flatMap((c) => Object.keys(c.levels)))].map(Number).sort((a, b) => a - b);
    const lines = ["# The Power budget", "",
        `Each class in three layers${trials ? `, ${trials} days a fight` : ""}: its numbers alone, with one plain attack; then its class features; then its feats. Every figure is VORP averaged`,
        "over the fights. The steps add up to the whole. ▲ and ▼ are outside every official class's.", "",
        "They describe a class and prove nothing against it. A feature that pays only with a feat looks small here, and a class whose attack is",
        "unusual compares less well.", ""];
    // Across the levels: each step's mean, and where a class that isn't official stands among the official ones.
    const across = Object.fromEntries(Object.entries(layers).filter(([, c]) => levels.every((l) => c.levels[l])).map(([id, c]) => [id, Object.fromEntries(STEPS.map((s) => [s, mean(levels.map((l) => c.levels[l][s].value))]))]));
    const theirs = Object.keys(across).filter((id) => official[id]);
    if (theirs.length && Object.keys(across).some((id) => !official[id])) {
        const rank = (s, v) => theirs.filter((id) => across[id][s] > v).length;
        const range = (s) => { const all = theirs.map((id) => across[id][s]).sort((a, b) => a - b); return `${f1(all[0])} to ${f1(all.at(-1))}`; };
        lines.push(`## Across the ${levels.length} levels`, "", `The mean of each step over levels ${levels.join(", ")}. Beside each class that isn't official, how many of the ${theirs.length} official classes are above it in that step.`, "",
            `| Class | ${STEPS.map((s) => SAID[s]).join(" | ")} |`, "| --- | ---: | ---: | ---: | ---: |",
            `| **Official range** | ${STEPS.map(range).join(" | ")} |`,
            ...Object.entries(across).filter(([id]) => !official[id]).sort((a, b) => b[1].whole - a[1].whole).map(([id, x]) => `| ${id} (homebrew) | ${STEPS.map((s) => `${f1(x[s])} (${rank(s, x[s])} above)`).join(" | ")} |`), "");
    }
    for (const level of levels) {
        const ranges = rangesOf(official, level);
        if (!ranges.whole) continue;
        const mark = (id, s, v) => (official[id] ? "" : v > ranges[s].max ? " ▲" : v < ranges[s].min ? " ▼" : "");
        lines.push(`## Level ${level}`, "", `| Class | ${STEPS.map((s) => SAID[s]).join(" | ")} |`, "| --- | ---: | ---: | ---: | ---: |");
        lines.push(`| **Official: lowest, median, highest** | ${STEPS.map((s) => `${f1(ranges[s].min)}, ${f1(ranges[s].median)}, ${f1(ranges[s].max)}`).join(" | ")} |`);
        const rows = Object.entries(layers).filter(([, c]) => c.levels[level]).sort((a, b) => b[1].levels[level].whole.value - a[1].levels[level].whole.value);
        for (const [id, c] of rows) lines.push(`| ${id}${official[id] ? "" : " (homebrew)"} | ${STEPS.map((s) => { const x = c.levels[level][s]; return `${f1(x.value)}${x.margin ? ` ±${x.margin.toFixed(1)}` : ""}${mark(id, s, x.value)}`; }).join(" | ")} |`);
        lines.push("");
    }
    return lines.join("\n");
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    const [official, ...ours] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
    const mine = readLayers(official);
    const all = Object.assign({}, mine, ...ours.map(readLayers));
    fs.writeFileSync(new URL("../Docs/sim/power-budget.md", import.meta.url), `${renderLayers(all, mine, { trials: official.rows[0].test.trials })}\n`);
    console.log(`power budget: ${Object.keys(mine).length} official classes, ${Object.keys(all).length - Object.keys(mine).length} more`);
}
