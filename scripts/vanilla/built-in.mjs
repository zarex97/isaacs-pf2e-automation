import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * Items built into the innovation, weighing nothing (`builtIn`, 1.8.0). *Built-In Tools*: "When you take this feat, choose
 * up to two sets of tools you own, such as thieves' tools or healer's tools, that weigh a total of 2 Bulk or less. These
 * tools become part of your innovation. The innovation's Bulk doesn't increase from this addition."
 *
 * `builtIn: { count, maxBulk, match }`: when the item arrives its holder is asked for up to `count` owned items whose
 * slug matches `match` (pf2e marks no tools as such), totalling `maxBulk` or less; more, or heavier, records nothing.
 * Those chosen carry no Bulk while built in (their own kept on them), and get it back when the item goes.
 */

const FLAG = "builtIn";

/** Whether a choice fits: at most `count` items, their Bulk at most `maxBulk`. Pure. */
export function fits(bulks, spec) {
    const total = bulks.reduce((sum, bulk) => sum + (Number(bulk) || 0), 0);
    return bulks.length <= (Number(spec?.count) || 0) && total <= (Number(spec?.maxBulk) || 0) + 1e-9;
}

async function choose(item, userId) {
    const spec = configOf(item, "builtIn");
    const actor = item.actor;
    if (!spec || !actor || userId !== game.user.id) return;
    const pattern = new RegExp(spec.match ?? "toolkit|tools");
    const tools = actor.itemTypes.equipment.filter((i) => pattern.test(i.slug ?? "") && !i.getFlag(LIB_ID, FLAG));
    if (!tools.length) return;
    const rows = tools.map((tool) => `<label style="display:block"><input type="checkbox" name="pick" value="${tool.id}"> ${foundry.utils.escapeHTML(tool.name)} (${tool._source.system.bulk?.value ?? 0})</label>`).join("");
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: item.name },
        content: `<p>${t("BuiltIn.Ask", { name: item.name, count: spec.count, bulk: spec.maxBulk })}</p>${rows}`,
        ok: { label: t("BuiltIn.Choose"), callback: (_event, button) => [...button.form.querySelectorAll("input[name=pick]:checked")].map((input) => input.value) },
        rejectClose: false,
    });
    if (!picked?.length) return;
    const chosen = picked.map((id) => actor.items.get(id)).filter(Boolean);
    if (!fits(chosen.map((tool) => tool._source.system.bulk?.value), spec)) {
        ui.notifications?.warn(t("BuiltIn.TooMuch", { name: item.name, count: spec.count, bulk: spec.maxBulk }));
        return;
    }
    await actor.updateEmbeddedDocuments("Item", chosen.map((tool) => ({
        _id: tool.id, "system.bulk.value": 0, [`flags.${LIB_ID}.${FLAG}`]: { bulk: tool._source.system.bulk?.value ?? 0, by: item.id },
    })));
    await item.setFlag(LIB_ID, FLAG, chosen.map((tool) => tool.id));
}

async function release(item, userId) {
    const actor = item.actor;
    if (!actor || userId !== game.user.id || !configOf(item, "builtIn")) return;
    const tools = actor.items.filter((tool) => tool.getFlag(LIB_ID, FLAG)?.by === item.id);
    if (!tools.length) return;
    await actor.updateEmbeddedDocuments("Item", tools.map((tool) => ({
        _id: tool.id, "system.bulk.value": tool.getFlag(LIB_ID, FLAG).bulk, [`flags.${LIB_ID}.-=${FLAG}`]: null,
    })));
}

export const BuiltIn = {
    registerHooks() {
        Hooks.on("createItem", (item, _options, userId) => void choose(item, userId));
        Hooks.on("deleteItem", (item, _options, userId) => void release(item, userId));
    },
};
