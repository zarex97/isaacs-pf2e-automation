import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { testPredicate } from "../lib/roll-options.mjs";

/**
 * Spells an item grants, put where they are cast from (1.9.0).
 *
 * pf2e's own GrantItem of a spell leaves it with no spellcasting entry — it is on the actor and on no sheet (driven:
 * `location.value` null). So `grantsSpells` is the module's: `{ focus, familiar, chooseFocus, chooseFamiliar, predicate }`.
 *  - `focus`: slugs put in the holder's focus entry for the tradition its `entryOf` key names (made if missing) — a
 *    patron's hex cantrip, a lesson's hex;
 *  - `familiar`: slugs put in the entry the familiar's spells live in (`dependents/familiar.mjs`), so the familiar learns
 *    them — a patron's or a lesson's spell;
 *  - `chooseFamiliarRank: { rank }`: any common spell of that rank of the holder's tradition, asked once and remembered —
 *    *Seneschal*'s "your familiar learns one common 1st-rank spell of your choice from your spell list";
 *  - `chooseFocus` / `chooseFamiliar`: one of these, asked once and remembered — *Hexes*' Patron's Puppet or Phase
 *    Familiar, *Lesson of Elements*' spell;
 *  - `innate`: slugs put in an innate entry of the same tradition — a non-cantrip once a day, as pf2e counts innate uses;
 *    `innateHeighten: "cantrip"` keeps them at the rank of the holder's cantrips (*Patron's Glamour*, *Patron's Whisper*);
 *  - `predicate`: tested against the holder's roll options — a dedication's patron gives no hex (`class:witch`).
 * A spell granted is flagged with the item that granted it, and goes when that item goes.
 */
export const GRANTS_KEY = "grantsSpells";
const GRANTED_FLAG = "grantedSpellBy";
const CHOICES_FLAG = "grantedSpellChoices";
const FOCUS_FLAG = "grantedFocusEntry";
const INNATE_FLAG = "grantedInnateEntry";
const SPELL_PACK = "pf2e.spells-srd";

let index = null;
async function spellSource(slug) {
    const pack = game.packs.get(SPELL_PACK);
    index ??= await pack?.getIndex({ fields: ["system.slug"] });
    const entry = index?.find((e) => e.system?.slug === slug);
    if (!entry) return null;
    const source = (await pack.getDocument(entry._id)).toObject();
    delete source._id;
    source._stats = { ...(source._stats ?? {}), compendiumSource: `Compendium.${SPELL_PACK}.Item.${entry._id}` };
    return source;
}

/** The slugs an item grants, its choices answered from `answers`. Pure. */
export function slugsFor(spec, answers = {}) {
    const focus = [...(spec?.focus ?? [])];
    const familiar = [...(spec?.familiar ?? [])];
    if (spec?.chooseFocus?.length && spec.chooseFocus.includes(answers.focus)) focus.push(answers.focus);
    if (spec?.chooseFamiliar?.length && spec.chooseFamiliar.includes(answers.familiar)) familiar.push(answers.familiar);
    if (spec?.chooseFamiliarRank && answers.familiarRank) familiar.push(answers.familiarRank);
    return { focus, familiar, innate: [...(spec?.innate ?? [])] };
}

/** The rank an innate spell is cast at: the holder's cantrip rank for `innateHeighten: "cantrip"`, else its own. Pure. */
export function innateRank(spec, level, baseRank) {
    return spec?.innateHeighten === "cantrip" ? Math.max(baseRank, Math.ceil(Number(level) / 2)) : baseRank;
}

/** One common spell of that rank and tradition, its slug, asked by name. */
async function askOpen(item, rank, tradition) {
    const pack = game.packs.get(SPELL_PACK);
    const all = await pack?.getIndex({ fields: ["system.slug", "system.level.value", "system.traits.value", "system.traits.rarity", "system.traits.traditions", "system.ritual"] }) ?? [];
    const options = all.filter((e) => e.system?.traits?.rarity === "common" && (e.system?.traits?.traditions ?? []).includes(tradition)
        && e.system?.level?.value === rank && !(e.system?.traits?.value ?? []).some((trait) => ["cantrip", "focus"].includes(trait)) && !e.system?.ritual)
        .sort((a, b) => a.name.localeCompare(b.name));
    if (!options.length) return null;
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: item.name },
        content: `<p>${t("GrantedSpells.ChooseOpen", { actor: item.actor?.name ?? "", item: item.name, rank })}</p><select name="spell">${options.map((e) => `<option value="${e.system.slug}">${e.name}</option>`).join("")}</select>`,
        ok: { callback: (_event, button) => button.form.elements.spell.value },
        rejectClose: false,
    });
    return options.some((e) => e.system.slug === picked) ? picked : null;
}

async function ask(item, slugs) {
    const names = await Promise.all(slugs.map(async (slug) => (await spellSource(slug))?.name ?? slug));
    const picked = await foundry.applications.api.DialogV2.wait({
        window: { title: item.name },
        content: `<p>${t("GrantedSpells.Choose", { actor: item.actor?.name ?? "", item: item.name })}</p>`,
        buttons: slugs.map((slug, i) => ({ action: slug, label: names[i] })),
        rejectClose: false,
    });
    return slugs.includes(picked) ? picked : null;
}

/** The one focus (or innate) entry this module keeps for granted spells, its tradition following the holder's. */
async function keptEntry(actor, tradition, kind = "focus") {
    const flag = kind === "innate" ? INNATE_FLAG : FOCUS_FLAG;
    const found = actor.itemTypes.spellcastingEntry.find((e) => e.getFlag(LIB_ID, flag));
    const label = game.i18n.localize(CONFIG.PF2E?.magicTraditions?.[tradition] ?? tradition);
    const name = t(kind === "innate" ? "GrantedSpells.InnateEntry" : "GrantedSpells.FocusEntry", { tradition: label });
    if (found) {
        if (found.system?.tradition?.value !== tradition) await found.update({ "system.tradition.value": tradition, name, [`flags.${LIB_ID}.${flag}`]: tradition });
        return found;
    }
    const [made] = await actor.createEmbeddedDocuments("Item", [{
        type: "spellcastingEntry",
        name,
        system: { prepared: { value: kind }, tradition: { value: tradition }, ability: { value: kind === "innate" ? "cha" : "int" }, proficiency: { value: 1 } },
        flags: { [LIB_ID]: { [flag]: tradition } },
    }]);
    return made;
}
const focusEntry = (actor, tradition) => keptEntry(actor, tradition, "focus");

export const GrantedSpells = {
    /**
     * Put an actor's granted spells in place and take away those whose item is gone. `familiarEntry` is the entry the
     * familiar's spells live in, or null; `tradition` the focus entry's.
     */
    async sync(actor, { familiarEntry = null, tradition = null } = {}) {
        if (!actor?.isOfType?.("character")) return;
        const options = new Set(actor.getRollOptions?.(["all"]) ?? []);
        const wanted = [];
        for (const item of actor.items) {
            const spec = configOf(item, GRANTS_KEY);
            if (!spec || !testPredicate(spec.predicate, options)) continue;
            const answers = { ...(actor.getFlag(LIB_ID, CHOICES_FLAG)?.[item.id] ?? {}) };
            let asked = false;
            for (const [kind, list] of [["focus", spec.chooseFocus], ["familiar", spec.chooseFamiliar]]) {
                if (!list?.length || answers[kind]) continue;
                const picked = await ask(item, list);
                if (picked) { answers[kind] = picked; asked = true; }
            }
            if (spec.chooseFamiliarRank && !answers.familiarRank && familiarEntry) {
                const picked = await askOpen(item, Number(spec.chooseFamiliarRank.rank) || 1, familiarEntry.system?.tradition?.value ?? tradition ?? "arcane");
                if (picked) { answers.familiarRank = picked; asked = true; }
            }
            if (asked) await actor.setFlag(LIB_ID, CHOICES_FLAG, { ...(actor.getFlag(LIB_ID, CHOICES_FLAG) ?? {}), [item.id]: answers });
            const { focus, familiar, innate } = slugsFor(spec, answers);
            for (const slug of focus) wanted.push({ item, slug, kind: "focus" });
            for (const slug of familiar) wanted.push({ item, slug, kind: "familiar" });
            for (const slug of innate) wanted.push({ item, slug, kind: "innate", spec });
        }
        const granted = actor.itemTypes.spell.filter((s) => s.getFlag(LIB_ID, GRANTED_FLAG));
        const key = (by, slug) => `${by}|${slug}`;
        const want = new Set(wanted.map((w) => key(w.item.id, w.slug)));
        const stale = granted.filter((s) => !want.has(key(s.getFlag(LIB_ID, GRANTED_FLAG), s.slug))).map((s) => s.id);
        if (stale.length) await actor.deleteEmbeddedDocuments("Item", stale);
        const sources = [];
        const heighten = [];
        for (const w of wanted) {
            const owned = granted.find((s) => s.slug === w.slug && s.getFlag(LIB_ID, GRANTED_FLAG) === w.item.id);
            if (owned) {
                if (w.kind === "innate" && !owned.isCantrip) {
                    const rank = innateRank(w.spec, actor.level, owned._source.system.level.value);
                    if ((owned._source.system.location?.heightenedLevel ?? null) !== rank) heighten.push({ _id: owned.id, "system.location.heightenedLevel": rank });
                }
                continue;
            }
            const entry = w.kind === "focus" ? await focusEntry(actor, tradition ?? "arcane")
                : w.kind === "innate" ? await keptEntry(actor, tradition ?? "arcane", "innate") : familiarEntry;
            if (!entry) continue;
            // Already in the entry by hand: kept, not doubled.
            if (actor.itemTypes.spell.some((s) => s.slug === w.slug && s.system?.location?.value === entry.id)) continue;
            const source = await spellSource(w.slug);
            if (!source) continue;
            source.system.location = { value: entry.id };
            if (w.kind === "innate" && !(source.system.traits?.value ?? []).includes("cantrip")) {
                // An innate spell, unless it says otherwise, is cast once a day; pf2e refills the use at the night's rest.
                source.system.location.uses = { value: 1, max: 1 };
                source.system.location.heightenedLevel = innateRank(w.spec, actor.level, source.system.level.value);
            }
            // `flags: { <slug>: { …authored keys } }` — written onto the granted copy, which reads them before any table entry.
            const own = configOf(w.item, GRANTS_KEY)?.flags?.[w.slug] ?? {};
            source.flags = foundry.utils.mergeObject(source.flags ?? {}, { [LIB_ID]: { ...own, [GRANTED_FLAG]: w.item.id } });
            sources.push(source);
        }
        if (heighten.length) await actor.updateEmbeddedDocuments("Item", heighten);
        if (sources.length) await actor.createEmbeddedDocuments("Item", sources, { [LIB_ID]: { keeper: true } });
    },
};
