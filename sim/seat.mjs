/**
 * The fourth seat's spec: a class spec's own Build, plus the compiled effects of any feat picked at a Slot that the
 * spec's code does not play itself (ADR 0012). A Swap that puts a compiled feat at a Slot is measured this way with
 * no line of the class's spec changed.
 *
 * A spec plays by hand what `meta.handles` names, and every alternative its `meta.slots` lists. With
 * `meta.compileFeatures`, its class features up to the level are compiled too, except the ones it handles.
 */
import { applyCompiled, compileItem } from "./compile.mjs";
import { EFFECTS, entriesFor, paizoItem } from "./catalogue.mjs";

const DEFAULT_ATTR = { str: 4, dex: 3, con: 2, int: 1, wis: 1, cha: 1 };

/** Everything a spec plays by hand: its handles and its slots' alternatives. */
export function handledBy(meta) {
    const out = new Set(meta?.handles ?? []);
    for (const alts of Object.values(meta?.slots ?? {})) for (const a of alts) out.add(a);
    return out;
}

function itemFor(meta, slug) {
    if (meta?.catalogue?.items) return entriesFor(meta).find((e) => e.slug === slug)?.item ?? null;
    return paizoItem(slug);
}

export function buildSeat(mod, level, opts = {}) {
    const spec = mod.build(level, opts);
    const meta = mod.meta ?? {};
    const handled = handledBy(meta);
    const cls = meta.catalogue?.class ?? meta.id;
    const ctx = { level, attr: spec.attributes ?? DEFAULT_ATTR, options: new Set([`class:${cls}`]) };
    const compiled = [];
    for (const [slot, pick] of Object.entries(opts.picks ?? {})) {
        if (!pick || pick === "none" || handled.has(pick) || Number(slot) > level) continue;
        const item = itemFor(meta, pick);
        if (item) compiled.push([item.name, compileItem(item, ctx, EFFECTS)]);
    }
    if (meta.compileFeatures) {
        for (const e of entriesFor(meta)) {
            if (e.kind !== "feature" || (e.level || 1) > level || handled.has(e.slug)) continue;
            compiled.push([e.item.name, compileItem(e.item, ctx, EFFECTS)]);
        }
    }
    return compiled.length ? applyCompiled(spec, compiled) : spec;
}
