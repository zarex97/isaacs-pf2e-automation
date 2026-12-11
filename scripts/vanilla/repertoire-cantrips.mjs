import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

const SPELL_PACK = "pf2e.spells-srd";
const BY = "repertoireCantripBy";

/**
 * Cantrips added to a spontaneous repertoire (1.9.0). *Cantrip Expansion*: "Spontaneous Add two additional cantrips from
 * your spell list to your repertoire." pf2e's feat has no rule elements. `repertoireCantrips: n` — as the item arrives on a
 * character with a spontaneous entry, the user picks `n` common cantrips of that entry's tradition it does not already
 * hold, put in the entry and flagged with the item; they go when it goes. A prepared caster's half is `extraCantrips`.
 */
export function cantripChoices(index, tradition, held = []) {
    const have = new Set(held);
    return (index ?? []).filter((e) => e.system?.traits?.rarity === "common"
        && (e.system?.traits?.traditions ?? []).includes(tradition)
        && (e.system?.traits?.value ?? []).includes("cantrip") && !(e.system?.traits?.value ?? []).includes("focus")
        && !have.has(e.system?.slug)).sort((a, b) => a.name.localeCompare(b.name));
}

async function ask(item, entry, count, options) {
    const select = (i) => `<p><select name="c${i}">${options.map((e) => `<option value="${e._id}">${e.name}</option>`).join("")}</select></p>`;
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: item.name },
        content: `<p>${t("RepertoireCantrips.Ask", { count, entry: entry.name })}</p>${Array.from({ length: count }, (_, i) => select(i)).join("")}`,
        ok: { callback: (_event, button) => Array.from({ length: count }, (_, i) => button.form.elements[`c${i}`].value) },
        rejectClose: false,
    });
    return [...new Set(picked ?? [])].filter((id) => options.some((e) => e._id === id));
}

export const RepertoireCantrips = {
    registerHooks() {
        Hooks.on("createItem", async (item, _options, userId) => {
            if (userId !== game.user.id) return;
            const count = Number(configOf(item, "repertoireCantrips")) || 0;
            const actor = item.parent;
            if (!count || !actor?.isOfType?.("character")) return;
            const pack = game.packs.get(SPELL_PACK);
            const index = await pack?.getIndex({ fields: ["system.slug", "system.traits.value", "system.traits.rarity", "system.traits.traditions"] });
            for (const entry of actor.itemTypes.spellcastingEntry.filter((e) => e.system?.prepared?.value === "spontaneous")) {
                const held = actor.itemTypes.spell.filter((s) => s.system?.location?.value === entry.id).map((s) => s.slug);
                const options = cantripChoices(index, entry.system?.tradition?.value, held);
                if (!options.length) continue;
                const ids = await ask(item, entry, count, options);
                if (ids.length < count) ui.notifications?.warn(t("RepertoireCantrips.Fewer", { count, picked: ids.length }));
                const sources = [];
                for (const id of ids.slice(0, count)) {
                    const source = (await pack.getDocument(id)).toObject();
                    delete source._id;
                    source._stats = { ...(source._stats ?? {}), compendiumSource: `Compendium.${SPELL_PACK}.Item.${id}` };
                    source.system.location = { value: entry.id };
                    source.flags = foundry.utils.mergeObject(source.flags ?? {}, { [LIB_ID]: { [BY]: item.id } });
                    sources.push(source);
                }
                if (sources.length) await actor.createEmbeddedDocuments("Item", sources);
            }
        });
        Hooks.on("deleteItem", async (item, _options, userId) => {
            if (userId !== game.user.id || !configOf(item, "repertoireCantrips")) return;
            const actor = item.parent;
            const ids = actor?.itemTypes?.spell?.filter((s) => s.getFlag(LIB_ID, BY) === item.id).map((s) => s.id) ?? [];
            if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
        });
    },
};
