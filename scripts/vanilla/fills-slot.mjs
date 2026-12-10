import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * A feat that must fill one feat slot (1.8.0). *Munitions Master Dedication*: "You must select Munitions Master Dedication
 * as your 2nd-level class feat." pf2e grants it from the light mortar innovation and lets any other feat take its slot.
 * `fillsSlot: "<slot id>"` (pf2e's `system.location`, such as `class-2`) puts the feat in that slot when it arrives, keeps it
 * there, and refuses the slot to every other feat.
 */

/** The slot a feat must fill, or null. */
export function slotOf(item) {
    const slot = item?.type === "feat" ? configOf(item, "fillsSlot") : null;
    return typeof slot === "string" && slot ? slot : null;
}

/**
 * Whether a feat may go to `location` on an actor whose slot fillers are `fillers` (`[{ id, slot }]`). A filler stays in
 * its own slot; no other feat takes a filler's slot. Pure.
 */
export function mayOccupy({ id, location, fillers }) {
    const own = fillers.find((filler) => filler.id === id);
    if (own) return location === own.slot;
    return !location || !fillers.some((filler) => filler.slot === location);
}

function fillersOf(actor) {
    return (actor?.itemTypes?.feat ?? []).map((feat) => ({ id: feat.id, slot: slotOf(feat) })).filter((filler) => filler.slot);
}

export const FillsSlot = {
    registerHooks() {
        Hooks.on("preCreateItem", (item, data) => {
            const actor = item.parent;
            if (!actor?.isOfType?.("character") || item.type !== "feat") return;
            const slot = slotOf(item);
            if (slot) {
                item.updateSource({ "system.location": slot });
                return;
            }
            const location = data?.system?.location ?? item.system.location;
            if (location && !mayOccupy({ id: null, location, fillers: fillersOf(actor) })) {
                ui.notifications?.warn(t("FillsSlot.Refused", { name: item.name }));
                return false;
            }
        });
        // The feat that held the slot before the filler arrived is moved out of it, as pf2e moves a displaced feat.
        Hooks.on("createItem", async (item, _options, userId) => {
            const slot = slotOf(item);
            if (!slot || userId !== game.user.id) return;
            const occupants = item.parent?.itemTypes?.feat?.filter((feat) => feat.id !== item.id && feat.system.location === slot) ?? [];
            if (occupants.length) await item.parent.updateEmbeddedDocuments("Item", occupants.map((feat) => ({ _id: feat.id, "system.location": null })));
        });
        Hooks.on("preUpdateItem", (item, changes) => {
            if (item.type !== "feat" || !foundry.utils.hasProperty(changes, "system.location")) return;
            const actor = item.parent;
            if (!actor?.isOfType?.("character")) return;
            const location = foundry.utils.getProperty(changes, "system.location");
            const fillers = fillersOf(actor);
            if (mayOccupy({ id: item.id, location, fillers })) return;
            const filler = fillers.find((entry) => entry.id === item.id);
            const name = filler ? item.name : actor.items.get(fillers.find((entry) => entry.slot === location)?.id)?.name ?? item.name;
            ui.notifications?.warn(t("FillsSlot.Refused", { name }));
            return false;
        });
    },
};
