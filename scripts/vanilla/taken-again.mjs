import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * A feat taken again only from a level (1.8.0). *Ubiquitous Gadgets*: "You can select this feat a second time if you are
 * 14th level or higher." pf2e counts `maxTakable` and nothing else. `takenAgainAt: <level>` refuses another copy of the
 * same feat to a character below that level.
 */
export function mayTakeAgain({ copies, level, at }) {
    return copies === 0 || Number(level) >= Number(at);
}

export const TakenAgain = {
    registerHooks() {
        Hooks.on("preCreateItem", (item) => {
            const at = configOf(item, "takenAgainAt");
            const actor = item.parent;
            if (!at || !actor?.isOfType?.("character")) return;
            const copies = actor.items.filter((owned) => owned.slug && owned.slug === item.slug).length;
            if (mayTakeAgain({ copies, level: actor.level, at })) return;
            ui.notifications?.warn(t("TakenAgain.Refused", { name: item.name, level: at }));
            return false;
        });
    },
};
