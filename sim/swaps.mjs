/**
 * Swaps (ADR 0012): a Build that differs from the Default line at one Slot, measured against it. A screening pass at
 * few trials, at the feat's first Benchmark level and the next, then a confirmation pass at full trials for the best
 * few per Slot. Every cell goes through the run cache, so the default and the replacement are run once.
 *
 *   runSwaps({ seatModule, subclass, trials = 300, confirmTrials = 2000, confirmTop = 3, cells?, seed?, workers?, onProgress? })
 *     → { subclass, slots: [{ slot, default, levels, results: [{ pick, name, screen, confirm? }] }] }
 *
 *   runLines({ seatModule, subclass, lines: [{ slot: pick, … }, …], levels?, cells?, trials = 600, seed?, … })
 *     → { subclass, levels, cells, base: [by level], lines: [{ picks, by: [by level], delta }] }
 *
 * `runLines` measures several Slots changed together: Swaps are measured one at a time, and their gains do not add up.
 *
 * A Slot's alternatives are the ones the spec lists (`meta.slots`), and — for a class with a Catalogue — every class
 * feat of that level or lower the feat compiler can play. An alternative the Simulator cannot play is left out: a
 * Swap to it would change nothing.
 */
import { runCellCached, stable } from "./cache.mjs";
import { vorp } from "./run.mjs";
import { benchOf } from "./bench.mjs";
import { BENCHMARK_LEVELS, MATRIX } from "./enemies.mjs";
import { REPLACEMENT } from "./matrix.mjs";
import { EFFECTS, featsForSlot } from "./catalogue.mjs";
import { compileItem, playable } from "./compile.mjs";
import { buildSeat, handledBy } from "./seat.mjs";

const SETUP = new URL("./setup.mjs", import.meta.url);

/** pf2e's class feat levels: 1st and every even level. */
export const CLASS_FEAT_LEVELS = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];

/** The Benchmark levels a Slot is measured at: the first at or above it, and the next. */
export function levelsFor(slot) {
    const i = BENCHMARK_LEVELS.findIndex((l) => l >= Number(slot));
    return i < 0 ? [] : BENCHMARK_LEVELS.slice(i, i + 2);
}

/**
 * The option a subclass's Default Build really holds at a Slot: the spec's first option is the class's, and a subclass
 * may play another. Picking what it holds already changes nothing in the Build, so the first option that leaves it as it
 * was is the one; null when none does (the subclass holds something the spec does not list).
 */
export function heldAt(mod, subclass) {
    const at = (level, picks) => stable(buildSeat(mod, level, { subclass, picks, seat: "seat4" }));
    const own = new Map();
    return (slot, listed) => {
        const level = levelsFor(slot)[0];
        if (!level) return listed[0] ?? null;
        if (!own.has(level)) own.set(level, at(level, {}));
        return listed.find((a) => at(level, { [slot]: a }) === own.get(level)) ?? null;
    };
}

/**
 * Every Slot and its alternatives, the default first. A class whose feats start later names its `meta.featLevels`.
 * `held` (see `heldAt`) says what the Default Build holds at a Slot; without it, the spec's first option.
 */
export function slotsOf(meta, subclass, held = (slot, listed) => listed[0] ?? null) {
    const handled = handledBy(meta);
    const cls = meta.catalogue?.class ?? meta.id;
    const levels = new Set([...Object.keys(meta.slots ?? {}).map(Number), ...(meta.catalogue ? meta.featLevels ?? CLASS_FEAT_LEVELS : [])]);
    const out = [];
    for (const slot of [...levels].sort((a, b) => a - b)) {
        const listed = meta.slots?.[slot] ?? [];
        const def = listed.length ? held(slot, listed) : null;
        const alts = new Map(listed.filter((a) => a !== def).filter((a) => a !== "none" || def !== "none").map((a) => [a, a]));
        // A spec that names its feat levels keeps its other Slots (a second axis at 1st, 7th, 15th) free of feats.
        const featSlot = !meta.featLevels || meta.featLevels.includes(slot);
        for (const e of meta.catalogue && featSlot ? featsForSlot(meta, slot) : []) {
            if (e.slug === def || alts.has(e.slug)) continue;
            if (handled.has(e.slug)) {
                alts.set(e.slug, e.item.name);
                continue;
            }
            const c = compileItem(e.item, { level: slot, attr: { str: 4, dex: 3, con: 2 }, options: new Set([`class:${cls}`]) }, EFFECTS);
            if (playable(c)) alts.set(e.slug, e.item.name);
        }
        if (alts.size) out.push({ slot, default: def, alternatives: [...alts].map(([pick, name]) => ({ pick, name })) });
    }
    return out;
}

/** `--lines "2=animal-companion-ranger,6=snap-shot/1=twin-takedown"`: each line's picks by Slot, lines parted by a slash. */
export function parseLines(text) {
    return String(text ?? "").split("/").map((l) => l.trim()).filter(Boolean).map((l) => Object.fromEntries(l.split(",").map((p) => {
        const [slot, pick, more] = p.split("=").map((x) => x.trim());
        if (!pick || more != null || !Number.isFinite(Number(slot || NaN))) throw new Error(`"${p}" is not <slot>=<pick>`);
        return [slot, pick];
    })));
}

/** Throws on a pick the Slot does not offer: the Build would ignore it, and the line would measure as no change. */
export function checkLine(slots, picks) {
    for (const [slot, pick] of Object.entries(picks)) {
        const s = slots.find((x) => x.slot === Number(slot));
        if (!s) throw new Error(`no Slot ${slot}`);
        if (pick !== s.default && !s.alternatives.some((a) => a.pick === pick)) throw new Error(`Slot ${slot} does not offer ${pick}`);
    }
}

export async function runLines(o) {
    const mod = await import(o.seatModule);
    const subclass = o.subclass ?? mod.meta?.defaultSubclass;
    const cells = o.cells ?? MATRIX.map((m) => m.id);
    const levels = o.levels ?? BENCHMARK_LEVELS;
    const slots = slotsOf(mod.meta ?? {}, subclass, heldAt(mod, subclass));
    for (const picks of o.lines) checkLine(slots, picks);
    const common = { trials: o.trials ?? 600, seed: o.seed ?? 1, workers: o.workers };
    let done = 0;
    const by = async (picks) => {
        const out = [];
        for (const level of levels) {
            let sum = 0;
            for (const cellId of cells) {
                const args = { level, cellId, subclass, picks, ...benchOf(o) };
                const test = await runCellCached({ module: SETUP, args: { ...args, seatModule: o.seatModule }, ...common });
                const base = await runCellCached({ module: SETUP, args: { ...args, seatModule: o.replacement ?? REPLACEMENT, subclass: undefined, picks: undefined }, ...common });
                sum += vorp(test, base).score;
                o.onProgress?.(++done, levels.length * cells.length * (o.lines.length + 1), `${cellId} @ ${level}`);
            }
            out.push(sum / cells.length);
        }
        return out;
    };
    const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
    const base = await by({});
    const lines = [];
    for (const picks of o.lines) {
        const own = await by(picks);
        lines.push({ picks, by: own, delta: mean(own) - mean(base) });
    }
    return { subclass, levels, cells, base, lines };
}

export async function runSwaps(o) {
    const mod = await import(o.seatModule);
    const subclass = o.subclass ?? mod.meta?.defaultSubclass;
    const cells = o.cells ?? MATRIX.map((m) => m.id);
    const slots = slotsOf(mod.meta ?? {}, subclass, heldAt(mod, subclass));
    const measure = async (level, picks, trials) => {
        const common = { trials, seed: o.seed ?? 1, workers: o.workers };
        let sum = 0;
        for (const cellId of cells) {
            const args = { level, cellId, subclass, picks, ...benchOf(o) };
            const test = await runCellCached({ module: SETUP, args: { ...args, seatModule: o.seatModule }, ...common });
            const base = await runCellCached({ module: SETUP, args: { ...args, seatModule: o.replacement ?? REPLACEMENT, subclass: undefined, picks: undefined }, ...common });
            sum += vorp(test, base).score;
        }
        return sum / cells.length;
    };
    const total = slots.reduce((s, x) => s + levelsFor(x.slot).length * (1 + x.alternatives.length), 0);
    let done = 0;
    const out = [];
    for (const s of slots) {
        const levels = levelsFor(s.slot);
        const results = [];
        const defaults = {};
        for (const level of levels) {
            defaults[level] = await measure(level, {}, o.trials ?? 300);
            o.onProgress?.(++done, total, `slot ${s.slot} default @ ${level}`);
        }
        for (const alt of s.alternatives) {
            let delta = 0;
            for (const level of levels) {
                delta += (await measure(level, { [s.slot]: alt.pick }, o.trials ?? 300)) - defaults[level];
                o.onProgress?.(++done, total, `slot ${s.slot} ${alt.pick} @ ${level}`);
            }
            results.push({ ...alt, screen: delta / levels.length });
        }
        results.sort((a, b) => b.screen - a.screen);
        if (o.confirm !== false) {
            for (const r of results.slice(0, o.confirmTop ?? 3)) {
                let delta = 0;
                for (const level of levels) delta += (await measure(level, { [s.slot]: r.pick }, o.confirmTrials ?? 2000)) - (await measure(level, {}, o.confirmTrials ?? 2000));
                r.confirm = delta / levels.length;
            }
        }
        out.push({ slot: s.slot, default: s.default, levels, results });
    }
    return { subclass, cells, slots: out };
}
