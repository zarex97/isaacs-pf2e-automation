/**
 * Helpers every class spec uses: a chassis built from the Paizo snapshot (`sim/data/paizo-classes.json`), spells
 * from the spell snapshot, slot tables, and the standard skill and shield progressions.
 *
 * A class spec module exports:
 *
 *   meta   { id, name, subclasses: [ids], defaultSubclass, slots?: { [level]: [alternative ids] } }
 *   build(level, { subclass, picks }) → a combatant spec (see sim/engine/state.mjs)
 *
 * `picks` names the alternative chosen at a slot; anything not picked takes the Default line.
 */
import { skillItem } from "../gear.mjs";
import CLASSES from "../data/paizo-classes.json" with { type: "json" };
import SPELLS from "../data/paizo-spells.json" with { type: "json" };
import { at, chassis } from "../chassis.mjs";
import { extractClass, spellAction } from "../extract.mjs";
import { treatWoundsValue } from "../engine/day.mjs";
import { fileCredits, resolveRoll } from "../engine/resolve.mjs";
import { modifiersOn } from "../rules/conditions.mjs";
import { degreeDistribution } from "../rules/degree.mjs";
import { stack, touching } from "../rules/modifiers.mjs";
// A cycle (catalogue.mjs reads classData from here); both sides only call each other at run time.
import { paizoEntries, paizoItem } from "../catalogue.mjs";

export function classData(slug) {
    const data = CLASSES.classes[slug];
    if (!data) throw new Error(`No class "${slug}" in the Paizo snapshot; run npm run sim:extract`);
    return data;
}

/** The level a class feature whose name matches arrives at, or null. */
export function featureLevel(slug, pattern) {
    return classData(slug).features.find((f) => pattern.test(f.name))?.level ?? null;
}

/**
 * A chassis from the snapshot. `weapon.category` is the weapon's proficiency category; `weapon.chosen` reads a
 * fighter-style chosen group's rank as well. `overrides` replaces any progression the snapshot lacks (a subclass's
 * spellcasting, read from its own features).
 */
export function chassisFor(slug, opts) {
    return chassisOf(classData(slug), opts);
}

/** pf2e's own class feature by name, from the snapshot (only what a chassis reads), or null. */
export function coreFeature(name) {
    return CLASSES.coreFeatures?.[name] ?? null;
}

/**
 * A homebrew class's data in the snapshot's shape, read from its `content/`: `findFeature(entry)` returns the
 * class's own feature item for a `system.items` entry; pf2e's own features (Juggernaut, Evasion) come from the snapshot.
 */
export function classFromContent(classItem, findFeature) {
    const slug = classItem.system.slug;
    return extractClass(slug, classItem, (entry) => findFeature(entry) ?? (entry.uuid?.startsWith("Compendium.pf2e.") ? coreFeature(entry.name) ?? { name: entry.name, system: { rules: [] } } : null));
}

/** A chassis from class data in the snapshot's shape (a Paizo class, or one from `classFromContent`). */
export function chassisOf(data, { level, key, attributes, armor, weapon = { category: "martial" }, spellAttribute, overrides = {} }) {
    const r = data.ranks;
    const weaponRank = Object.fromEntries(Array.from({ length: 20 }, (_, i) => i + 1).map((l) => [l, Math.max(at(r[weapon.category], l), weapon.chosen ? at(r.chosenWeapon, l) : 0)]));
    const levelOf = (pattern) => data.features.find((f) => pattern.test(f.name))?.level ?? null;
    const spec = levelOf(/^Weapon Specialization/);
    const greater = levelOf(/^Greater Weapon Specialization/);
    const specialization = {};
    if (spec) specialization[spec] = "spec";
    if (greater) specialization[greater] = "greater";
    return chassis({
        level, key, classHp: data.hp, attributes, armor: armor ?? { item: 0, dexCap: 99 }, spellAttribute,
        specialization,
        prof: {
            weapon: weaponRank,
            armor: r[armor?.category ?? "unarmored"],
            perception: r.perception, fortitude: r.fortitude, reflex: r.reflex, will: r.will,
            classDC: r.classDC, spell: r.spellcasting,
            ...overrides,
        },
    });
}

/** The save adjustments a class has by `level`, in a spec's `saveAdjustments` shape. */
export function saveAdjustmentsAt(slug, level, chosenSave = null) {
    return saveAdjustmentsOf(classData(slug), level, chosenSave);
}

export function saveAdjustmentsOf(data, level, chosenSave = null) {
    const out = {};
    for (const a of data.saveAdjustments) {
        if (a.level > level) continue;
        const save = a.save === "chosen" ? chosenSave : a.save;
        if (!save) continue;
        out[save] = { ...(out[save] ?? {}), ...a.adjustment };
    }
    return out;
}

/** A spell from the snapshot as an action spec (see sim/extract.mjs). */
export function spell(slug, opts) {
    const item = SPELLS.spells[slug];
    if (!item) throw new Error(`No spell "${slug}" in the snapshot; add it to build/sim-extract-paizo.mjs`);
    return spellAction(item, opts).action;
}

export const highestRank = (level) => Math.min(10, Math.ceil(level / 2));
export const cantripRank = highestRank;

/** A full caster's slots: three of each rank, two of a rank gained at this odd level. Rank 10 is one slot. */
export function fullCasterSlots(level) {
    const top = Math.min(9, highestRank(level));
    const slots = {};
    for (let r = 1; r <= top; r++) slots[r] = r === top && level % 2 === 1 ? 2 : 3;
    if (level >= 19) slots[10] = 1;
    return slots;
}

/** A skill's rank for a character who raises it first: trained 1, expert 3, master 7, legendary 15. */
export function primarySkill(level) {
    return at({ 1: 1, 3: 2, 7: 3, 15: 4 }, level);
}

/** A skill raised second: trained 1, expert 5, master 9, legendary 17. */
export function secondarySkill(level) {
    return at({ 1: 1, 5: 2, 9: 3, 17: 4 }, level);
}

/** Skill modifier: attribute, proficiency and, with the standard gear on, the item bonus of a skill raised past trained. */
export function skillModifier(attr, rank, level) {
    return attr + (rank > 0 ? level + 2 * rank : 0) + skillItem(rank, level);
}

/** Treat Wounds at the medic's rank: DC and bonus healing. */
export function treatWounds(modifier, rank) {
    const [dc, bonus] = [[15, 0], [15, 0], [20, 10], [30, 30], [40, 50]][rank] ?? [15, 0];
    return { modifier, dc, bonus, rank };
}

/** Treat Wounds at whichever DC the medic's rank allows heals most: a medic may attempt a lower one. */
export function bestTreatWounds(modifier, rank) {
    return { ...Array.from({ length: rank }, (_, i) => treatWounds(modifier, i + 1)).sort((a, b) => treatWoundsValue(b) - treatWoundsValue(a))[0], rank };
}

/** A sturdy shield's Hardness by level (steel shield first): what a shield-bearer buys as they go. */
export function shieldHardness(level) {
    return at({ 1: 5, 4: 8, 7: 10, 10: 13, 13: 15, 16: 17, 19: 20 }, level);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Checks a spec rolls itself, and armor (shared by the expansion's class specs)                    */
/* ------------------------------------------------------------------------------------------------ */

/** The DC domains of a creature's Perception DC (a Feint, a Hide), read the way the engine reads every DC. */
export const PERCEPTION_DC = ["perception", "dc", "all"];

/**
 * A check a spec rolls itself — a Feint, a Tumble Through, a Recall Knowledge, a counteract — against `target`'s DC
 * (or a fixed DC with no owner), one d20 credited the way the engine's own checks are. Returns the resolved roll.
 */
export function rollCheck(fight, actor, { base, domains, target = null, dcBase, dcDomains = [], rollExtra = [], dcExtra = [], adjustments = null, kind = "check" }) {
    const result = resolveRoll(fight, {
        actor, kind, roller: actor, rollBase: base, rollDomains: domains, rollExtra,
        dcOwner: target, dcBase, dcDomains, dcExtra, adjustments,
    });
    fileCredits(fight, actor, result);
    return result;
}

/** The degree odds of such a check, read with the same modifiers the roll will see. */
export function checkOddsOf(actor, { base, domains, target = null, dcBase, dcDomains = [], extra = 0, adjustments = null }) {
    const modifier = base + extra + stack(touching(modifiersOn(actor), domains)).total;
    const dc = dcBase + (target ? stack(touching(modifiersOn(target), dcDomains)).total : 0);
    return degreeDistribution(modifier, dc, adjustments);
}

/** The armor of `options` ({ item, dexCap }) that gives the most AC at this Dexterity; ties go to the first. */
export function bestArmor(options, dex) {
    return options.reduce((b, o) => (o.item + Math.min(dex, o.dexCap) > b.item + Math.min(dex, b.dexCap) ? o : b));
}

const slugOfName = (name) => name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The Catalogue slugs of the class features a Paizo class has by `level` (its class item's, not a subclass's). */
export function classFeatureSlugs(cls, level) {
    const entries = paizoEntries(cls).filter((e) => e.kind === "feature");
    const out = [];
    for (const f of classData(cls).features) {
        if (f.level > level) continue;
        const e = entries.find((x) => x.item.name === f.name) ?? entries.find((x) => x.slug === slugOfName(f.name));
        if (e && !out.includes(e.slug)) out.push(e.slug);
    }
    return out;
}

/**
 * A Build's `coverage` ({ modelled, unmodelled }) read off its spec's Catalogue verdicts: every slug it carries is
 * modelled when the spec handles it (partly, with `meta.partial[slug]` saying what is left out), modelled when marked
 * Inert (nothing in a fight to play) or modelled, and unmodelled with the mark's reason otherwise.
 */
export function coverageOf(meta, slugs) {
    const handles = new Set(meta.handles ?? []);
    const name = (slug) => paizoItem(slug)?.name ?? slug;
    const out = { modelled: [], unmodelled: [] };
    for (const slug of new Set(slugs)) {
        const mark = meta.marks?.[slug];
        if (handles.has(slug) || mark?.status === "modelled" || mark?.status === "inert") {
            out.modelled.push(name(slug));
            if (meta.partial?.[slug]) out.unmodelled.push({ item: name(slug), what: meta.partial[slug] });
        } else {
            out.unmodelled.push({ item: name(slug), what: mark?.reason ?? "not looked at" });
        }
    }
    return out;
}

/**
 * A spec's Catalogue verdicts (`meta.marks`, ADR 0012) from a compact table:
 *
 *   catalogueMarks({ modelled: { [reason]: [slugs] }, inert: { [reason]: [slugs] }, unmodelled: { [reason]: [slugs] } })
 *
 * A slug named twice keeps its first verdict, so a table can list the general case after the particular one.
 */
export function catalogueMarks(table) {
    const out = {};
    for (const status of ["modelled", "inert", "unmodelled"]) {
        for (const [reason, slugs] of Object.entries(table[status] ?? {})) {
            for (const slug of slugs) out[slug] ??= { status, ...(reason && reason !== "-" ? { reason } : {}) };
        }
    }
    return out;
}
