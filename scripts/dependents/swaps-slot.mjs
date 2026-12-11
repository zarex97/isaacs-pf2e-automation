import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { familiarEntryOf, isLiving } from "./familiar.mjs";
import { familiarOf } from "../riders/companion.mjs";
import { encounterOf } from "../lib/encounter-damage.mjs";

/**
 * A prepared spell swapped for another in communion with the familiar (1.9.0). *Rites of Convocation*: "Choose one summon
 * spell … You can spend 10 minutes in communion with your familiar to replace one spell you've prepared in one of your witch
 * spell slots with the spell you chose, heightened to the same rank. The spell you replaced must be of at least the summon
 * spell's minimum spell rank." *Rites of Transfiguration*: "replace one spell of 6th-rank or higher you've prepared … with a
 * cursed metamorphosis spell of the same rank."
 *
 * `swapsSlot: { spell, chooseTrait, minRank, minutes }` on the item; its `grantsAction` is the activity. As the item arrives
 * with `chooseTrait`, the user picks a common spell with that trait on its witch tradition's list, kept on the item. Used,
 * the activity is refused in an encounter or without a living familiar; otherwise the user picks a prepared, unexpended slot
 * of the familiar's entry at a rank of at least `minRank` and the spell's own rank, and the slot holds the spell from then
 * on, heightened to it; the world's clock moves `minutes` on.
 */
export const KEY = "swapsSlot";
const CHOSEN = "swapSpell";
const SWAPPED = "swappedInBy";
const GRANTOR = "grantedActionOf";
const SPELL_PACK = "pf2e.spells-srd";

/** The prepared, unexpended slots a spell may be swapped into: `[{ rank, index, id }]`. Pure over the entry's slots. */
export function swappableSlots(slots, { minRank = 1, spellRank = 1 } = {}) {
    const floor = Math.max(Number(minRank) || 1, Number(spellRank) || 1);
    const found = [];
    for (const [key, slot] of Object.entries(slots ?? {})) {
        const rank = Number(key.slice(4));
        if (!(rank >= floor) || key === "slot0") continue;
        (slot?.prepared ?? []).forEach((entry, index) => {
            if (entry?.id && !entry.expended) found.push({ rank, index, id: entry.id });
        });
    }
    return found;
}

async function spellIndex() {
    return game.packs.get(SPELL_PACK)?.getIndex({ fields: ["system.slug", "system.level.value", "system.traits.value", "system.traits.rarity", "system.traits.traditions"] }) ?? [];
}

async function chooseSpell(item, trait) {
    const tradition = item.actor?.system?.proficiencies?.aliases?.witch ?? familiarEntryOf(item.actor)?.system?.tradition?.value;
    const options = (await spellIndex()).filter((e) => e.system?.traits?.rarity === "common" && (e.system?.traits?.value ?? []).includes(trait)
        && (e.system?.traits?.traditions ?? []).includes(tradition)).sort((a, b) => a.name.localeCompare(b.name));
    if (!options.length) return null;
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: item.name },
        content: `<p>${t("SwapsSlot.Choose", { item: item.name })}</p><select name="spell">${options.map((e) => `<option value="${e.system.slug}">${e.name}</option>`).join("")}</select>`,
        ok: { callback: (_event, button) => button.form.elements.spell.value },
        rejectClose: false,
    });
    return options.some((e) => e.system.slug === picked) ? picked : null;
}

/** The item whose `swapsSlot` the used action is, or null. */
function grantorOf(item) {
    const id = item?.getFlag?.(LIB_ID, GRANTOR);
    const grantor = id ? item.actor?.items?.get(id) : null;
    return configOf(grantor, KEY) ? grantor : null;
}

function refusal(actor) {
    if (encounterOf(actor)) return t("SwapsSlot.Encounter", { actor: actor.name });
    if (!isLiving(familiarOf(actor))) return t("SwapsSlot.NoFamiliar", { actor: actor.name });
    if (!familiarEntryOf(actor)) return t("SwapsSlot.NoFamiliar", { actor: actor.name });
    return null;
}

async function spellInEntry(actor, entry, slug, grantor) {
    const owned = actor.itemTypes.spell.find((s) => s.slug === slug && s.system?.location?.value === entry.id);
    if (owned) return owned;
    const index = await spellIndex();
    const found = index.find((e) => e.system?.slug === slug);
    if (!found) return null;
    const source = (await game.packs.get(SPELL_PACK).getDocument(found._id)).toObject();
    delete source._id;
    source._stats = { ...(source._stats ?? {}), compendiumSource: `Compendium.${SPELL_PACK}.Item.${found._id}` };
    source.system.location = { value: entry.id };
    source.flags = foundry.utils.mergeObject(source.flags ?? {}, { [LIB_ID]: { [SWAPPED]: grantor.id } });
    const [made] = await actor.createEmbeddedDocuments("Item", [source]);
    return made;
}

async function swap(actor, grantor) {
    const spec = configOf(grantor, KEY);
    const slug = spec.spell ?? grantor.getFlag(LIB_ID, CHOSEN);
    const entry = familiarEntryOf(actor);
    if (!slug || !entry) return;
    const base = (await spellIndex()).find((e) => e.system?.slug === slug);
    const name = base?.name ?? slug;
    const slots = swappableSlots(entry.system?.slots, { minRank: spec.minRank, spellRank: base?.system?.level?.value ?? 1 });
    if (!slots.length) {
        ui.notifications?.warn(t("SwapsSlot.NoSlot", { actor: actor.name, spell: name }));
        return;
    }
    const label = ({ rank, id }) => `${actor.items.get(id)?.name ?? "?"} (${t("SwapsSlot.Rank", { rank })})`;
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: grantor.name },
        content: `<p>${t("SwapsSlot.Which", { spell: name })}</p><select name="slot">${slots.map((s, i) => `<option value="${i}">${label(s)}</option>`).join("")}</select>`,
        ok: { callback: (_event, button) => button.form.elements.slot.value },
        rejectClose: false,
    });
    const slot = slots[Number(picked)];
    if (picked === null || picked === undefined || !slot) return;
    const spell = await spellInEntry(actor, entry, slug, grantor);
    if (!spell) return;
    const key = `slot${slot.rank}`;
    const prepared = foundry.utils.deepClone(entry.system.slots[key].prepared);
    prepared[slot.index] = { id: spell.id, expended: false };
    await entry.update({ [`system.slots.${key}.prepared`]: prepared });
    if (entry.system.slots[key].prepared?.[slot.index]?.id !== spell.id) return;
    const seconds = (Number(spec.minutes) || 0) * 60;
    if (seconds && game.user.isGM) await game.time.advance(seconds);
    ui.notifications?.info(t("SwapsSlot.Done", { actor: actor.name, spell: spell.name, rank: slot.rank }));
}

export const SwapsSlot = {
    register() {
        CastPipeline.before("a slot swapped in communion with the familiar", 15, (item) => {
            if (!grantorOf(item)) return true;
            const why = refusal(item.actor);
            if (!why) return true;
            ui.notifications?.warn(why);
            return false;
        }, { doors: ["action"] });
        CastPipeline.after("a slot swapped", 62, async (_cast, item) => {
            const grantor = grantorOf(item);
            if (grantor && item.actor?.isOwner) await swap(item.actor, grantor);
        }, { doors: ["action"] });
    },
    registerHooks() {
        Hooks.on("createItem", async (item, _options, userId) => {
            if (userId !== game.user.id) return;
            const spec = configOf(item, KEY);
            if (!spec?.chooseTrait || item.getFlag(LIB_ID, CHOSEN) || !item.actor?.isOfType?.("character")) return;
            const slug = await chooseSpell(item, spec.chooseTrait);
            if (slug) await item.setFlag(LIB_ID, CHOSEN, slug);
        });
        Hooks.on("deleteItem", async (item, _options, userId) => {
            if (userId !== game.user.id || !configOf(item, KEY)) return;
            const ids = item.actor?.itemTypes?.spell?.filter((s) => s.getFlag(LIB_ID, SWAPPED) === item.id).map((s) => s.id) ?? [];
            if (ids.length) await item.actor.deleteEmbeddedDocuments("Item", ids);
        });
    },
};
