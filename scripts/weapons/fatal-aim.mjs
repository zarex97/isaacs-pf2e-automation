import { t } from "../i18n.mjs";

/**
 * *Fatal aim* (1.8.0): "to switch between the two grips, you must do so with an Interact action rather than Releasing or
 * as part of reloading". pf2e offers the switch up as an Interact but the switch down as a free *Release*. In an encounter —
 * where pf2e itself posts the actions taken — a fatal-aim weapon going from two hands to one posts the Interact (one
 * action) that it cost.
 */

/** Whether a grip change is fatal aim's switch down. Pure. */
export function fatalAimSwitchDown(traits, before, after) {
    return (traits ?? []).some((trait) => trait.startsWith("fatal-aim")) && Number(before) === 2 && Number(after) === 1;
}

const before = new Map();

export const FatalAim = {
    registerHooks() {
        Hooks.on("preUpdateItem", (item, changes) => {
            if (item.type === "weapon" && foundry.utils.hasProperty(changes, "system.equipped.handsHeld")) before.set(item.uuid, item.system.equipped?.handsHeld);
        });
        Hooks.on("updateItem", async (item, changes, _options, userId) => {
            if (userId !== game.user.id || !before.has(item.uuid)) return;
            const was = before.get(item.uuid);
            before.delete(item.uuid);
            if (!game.combat?.started || !fatalAimSwitchDown(item.system.traits?.value, was, item.system.equipped?.handsHeld)) return;
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: item.actor }), flavor: t("FatalAim.Flavor"), content: `<p>${t("FatalAim.Text", { weapon: item.name })}</p>` });
        });
    },
};
