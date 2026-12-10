import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * A choice that offers to carry over to another item when it is made again (`carriesChoice`, 1.8.0). *Variable Core*: "If
 * you have the offensive boost class feature and retrain Variable Core to a different damage type, you can also switch to
 * a different offensive boost that deals the same damage type if you wish."
 *
 * `carriesChoice: { flag, to: { slug, flag } }`. When the item's own `ChoiceSet` of `flag` is answered again with a new
 * value (a retrain changes the rule's `selection`), and its holder has an item of slug `to.slug` whose `ChoiceSet` of
 * `to.flag` offers that value and answers something else, the holder is asked whether to switch it too.
 */

/** The selection a rule list gives a ChoiceSet flag. Pure. */
export function selectionIn(rules, flag) {
    return (rules ?? []).find((rule) => rule?.key === "ChoiceSet" && rule.flag === flag)?.selection ?? null;
}

/** Whether a ChoiceSet with fixed choices offers a value. Pure. */
export function offers(rule, value) {
    return Array.isArray(rule?.choices) && rule.choices.some((choice) => choice.value === value);
}

/** Selections before an update, by item uuid, so the update hook can tell a change. */
const before = new Map();

async function carry(item, value, spec, userId) {
    if (userId !== game.user.id) return;
    const actor = item.actor;
    const other = actor?.items.find((i) => i.slug === spec.to?.slug);
    if (!other) return;
    const rules = foundry.utils.deepClone(other._source.system.rules ?? []);
    const rule = rules.find((r) => r.key === "ChoiceSet" && r.flag === spec.to.flag);
    if (!rule || !offers(rule, value) || rule.selection === value) return;
    const yes = await foundry.applications.api.DialogV2.confirm({
        window: { title: item.name },
        content: `<p>${t("CarriesChoice.Question", { name: item.name, other: other.name, value })}</p>`,
        rejectClose: false,
    });
    if (!yes) return;
    rule.selection = value;
    await other.update({ "system.rules": rules });
}

export const CarriesChoice = {
    registerHooks() {
        Hooks.on("preUpdateItem", (item, changes) => {
            const spec = configOf(item, "carriesChoice");
            if (spec?.flag && foundry.utils.hasProperty(changes, "system.rules")) before.set(item.uuid, selectionIn(item._source.system.rules, spec.flag));
        });
        Hooks.on("updateItem", (item, changes, _options, userId) => {
            const spec = configOf(item, "carriesChoice");
            if (!spec?.flag || !before.has(item.uuid)) return;
            const was = before.get(item.uuid);
            before.delete(item.uuid);
            const now = selectionIn(item._source.system.rules, spec.flag);
            if (now && now !== was) void carry(item, now, spec, userId);
        });
    },
};
