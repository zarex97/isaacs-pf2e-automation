/**
 * The Catalogue (ADR 0012): every class feat and class feature a class can take, each marked modelled, Inert or
 * Unmodelled, and the Coverage counted over it.
 *
 * A spec says where its class's items come from and how it played them:
 *
 *   meta.catalogue = { class: "fighter" }                 a Paizo class: its remaster feats and features, from the snapshot
 *   meta.catalogue = { items: () => [snapshot-shaped] }    a homebrew class: its own content, read the same way
 *   meta.marks     = { [slug]: { status: "modelled" | "inert" | "unmodelled", reason } }   hand verdicts
 *   meta.handles   = [slug, …]                            items its own code plays (never compiled on top)
 *
 * An item is, in order: what the spec marks it; modelled when the Build's own coverage names it; else what the feat
 * compiler makes of it (compiled, partial, or Unmodelled with its reasons).
 */
import FEATS from "./data/paizo-feats.json" with { type: "json" };
import { classData } from "./classes/paizo.mjs";
import { compileItem } from "./compile.mjs";

/**
 * A pf2e item (a pack entry, or a homebrew `content/` file) in the snapshot's shape: what the compiler and the
 * Catalogue read. A homebrew spec's `meta.catalogue.items` maps its content through this.
 */
export function slimItem(j) {
    const sy = j.system ?? {};
    const strip = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
    return {
        name: j.name, type: j.type, slug: sy.slug ?? null, level: sy.level?.value ?? 0, category: sy.category ?? null,
        traits: sy.traits?.value ?? [], otherTags: sy.traits?.otherTags ?? [], rarity: sy.traits?.rarity ?? "common",
        actionType: sy.actionType?.value ?? "passive", actions: sy.actions?.value ?? null, frequency: sy.frequency ?? null,
        prerequisites: (sy.prerequisites?.value ?? []).map((p) => p.value), selfEffect: sy.selfEffect?.name ?? null,
        remaster: true, rules: sy.rules ?? [], text: strip(sy.description?.value),
    };
}

/** The snapshot's item for a slug, feat or feature. */
export function paizoItem(slug) {
    return FEATS.feats[slug] ?? FEATS.features[slug] ?? null;
}

export const EFFECTS = FEATS.effects;

const slugOf = (name) => name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** A Paizo class's catalogue entries: its remaster class feats, and the class features its class item grants. */
export function paizoEntries(cls) {
    const out = [];
    for (const [slug, f] of Object.entries(FEATS.feats)) {
        if (f.remaster && f.traits.includes(cls)) out.push({ slug, kind: "feat", level: f.level, item: f });
    }
    const featureBySlug = new Map(Object.entries(FEATS.features));
    const featureByName = new Map(Object.entries(FEATS.features).map(([s, f]) => [f.name, [s, f]]));
    const seen = new Set();
    for (const feat of classData(cls).features) {
        const hit = featureByName.get(feat.name) ?? (featureBySlug.has(slugOf(feat.name)) ? [slugOf(feat.name), featureBySlug.get(slugOf(feat.name))] : null);
        if (!hit || seen.has(hit[0])) continue;
        seen.add(hit[0]);
        out.push({ slug: hit[0], kind: "feature", level: feat.level, item: hit[1] });
    }
    // Subclass options (a muse, an instinct, a school) are class features carrying the class's trait. Legacy ones
    // (`remaster: false`, a bloodline or an order the remaster dropped) are out of scope, not covered: left out.
    for (const [slug, f] of Object.entries(FEATS.features)) {
        if (seen.has(slug) || !f.traits.includes(cls) || f.remaster === false) continue;
        seen.add(slug);
        out.push({ slug, kind: "feature", level: f.level || 1, item: f });
    }
    return out;
}

/** The entries a spec's Catalogue holds. */
export function entriesFor(meta) {
    const c = meta?.catalogue;
    if (!c) return [];
    if (c.items) return c.items();
    if (c.class) return paizoEntries(c.class);
    return [];
}

/**
 * Every entry with its verdict, for a Build at `level`. `modelled` is the Build's own coverage.modelled (item
 * names its code played).
 */
export function catalogue(meta, { level = 20, modelled = [], attr = { str: 4, dex: 3, con: 2, int: 1, wis: 1, cha: 1 } } = {}) {
    const marks = meta?.marks ?? {};
    const played = new Set(modelled);
    const handles = new Set(meta?.handles ?? []);
    const cls = meta?.catalogue?.class ?? meta?.id;
    const options = new Set([`class:${cls}`]);
    return entriesFor(meta).map((e) => {
        const mark = marks[e.slug];
        if (mark) return { ...e, status: mark.status === "inert" && OUTSIDE.test(mark.reason ?? "") ? "outside" : mark.status, reasons: mark.reason ? [mark.reason] : [] };
        if (played.has(e.item.name) || handles.has(e.slug)) return { ...e, status: "modelled", reasons: [] };
        const c = compileItem(e.item, { level: Math.max(level, e.level || 1), attr, options }, EFFECTS);
        const status = c.status === "compiled" ? "compiled" : c.status === "partial" ? "partial" : "unmodelled";
        return { ...e, status, reasons: c.reasons };
    });
}

const SCORE = { modelled: 1, compiled: 1, inert: 1, partial: 0.5, unmodelled: 0 };

/**
 * An Inert reason that says the feature is not for a fight: skills, exploration, downtime, crafting, travel, retraining.
 * Such items stay in the Catalogue as `outside` and leave the Coverage's denominator (#235): Coverage counts what can be
 * used in combat.
 */
const OUTSIDE = /outside combat|exploration|downtime|skill|social|crafting|travel|retrain|between days|between fights|conversation|lore\b|recall knowledge, a lore|afterlife/i;

/** Coverage over a Catalogue at a level: every entry the class could have by then, scored 1, ½ or 0. */
export function catalogueCoverage(entries, level) {
    const at = entries.filter((e) => (e.level || 1) <= level && e.status !== "outside");
    if (!at.length) return null;
    return at.reduce((s, e) => s + (SCORE[e.status] ?? 0), 0) / at.length;
}

/** Counts by status, for the report. */
export function catalogueCounts(entries, level = 20) {
    const out = { modelled: 0, compiled: 0, inert: 0, partial: 0, unmodelled: 0, outside: 0 };
    for (const e of entries) if ((e.level || 1) <= level) out[e.status] = (out[e.status] ?? 0) + 1;
    return out;
}

/** The remaster class feats a Slot at `level` could take (for Swaps): every class feat of that level or lower. */
export function featsForSlot(meta, level) {
    return entriesFor(meta).filter((e) => e.kind === "feat" && (e.level || 1) <= level);
}
