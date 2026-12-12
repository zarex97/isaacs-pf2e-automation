import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * A feat taken again only from a level (1.8.0). *Ubiquitous Gadgets*: "You can select this feat a second time if you are
 * 14th level or higher." pf2e counts `maxTakable` and nothing else. `takenAgainAt: <level>` refuses another copy of the
 * same feat to a character below that level.
 */
export function mayTakeAgain({ copies, level, at }) {
    if (copies === 0) return true;
    // A list (1.9.0): the level each further copy needs — *Major Lesson*'s 14th and 18th; past the list, none.
    if (Array.isArray(at)) return copies <= at.length && Number(level) >= Number(at[copies - 1]);
    return Number(level) >= Number(at);
}

/** Ids of feats refused this session, whose grants go with them. */
const refused = new Set();

export const TakenAgain = {
    registerHooks() {
        // What a refused feat would have granted, in the same batch, is refused with it: pf2e's GrantItem adds the granted
        // item to the creation, and it would stand alone (1.9.0).
        Hooks.on("preCreateItem", (item) => {
            const by = item.flags?.pf2e?.grantedBy?.id;
            if (by && refused.has(by)) return false;
            return true;
        });
        Hooks.on("preCreateItem", (item) => {
            const at = configOf(item, "takenAgainAt");
            const actor = item.parent;
            if (!at || !actor?.isOfType?.("character")) return;
            const copies = actor.items.filter((owned) => owned.slug && owned.slug === item.slug).length;
            if (mayTakeAgain({ copies, level: actor.level, at })) return;
            const next = Array.isArray(at) ? at[copies - 1] : at;
            ui.notifications?.warn(next === undefined ? t("TakenAgain.NoMore", { name: item.name }) : t("TakenAgain.Refused", { name: item.name, level: next }));
            if (item._source?._id || item.id) refused.add(item._source?._id ?? item.id);
            return false;
        });
    },
};
