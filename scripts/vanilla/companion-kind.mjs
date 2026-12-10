import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * One construct companion, and not an animal companion beside it (1.8.0). *Construct companion*: "You can have only one
 * construct companion at a time, and you can have either a construct companion or an animal companion, but not both."
 *
 * `companionKind: "construct" | "animal"` names the companion an item gives. An item giving a construct is refused to a
 * creature that already has a companion from another item; an item giving any companion is refused to a creature that
 * already has a construct.
 */

/** Whether an item giving `kind` may join items already giving `held`. Pure. */
export function mayGainCompanion(kind, held = []) {
    if (!kind) return true;
    if (held.includes("construct")) return false;
    return kind !== "construct" || held.length === 0;
}

export const CompanionKind = {
    registerHooks() {
        Hooks.on("preCreateItem", (item) => {
            const actor = item.parent;
            const kind = configOf(item, "companionKind");
            if (!kind || !actor?.isOfType?.("character")) return;
            const held = actor.items.filter((owned) => owned.id !== item.id).map((owned) => configOf(owned, "companionKind")).filter(Boolean);
            if (mayGainCompanion(kind, held)) return;
            ui.notifications?.warn(t("CompanionKind.Refused", { name: item.name }));
            return false;
        });
    },
};
