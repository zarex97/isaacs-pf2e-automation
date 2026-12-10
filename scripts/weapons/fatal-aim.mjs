import { t } from "../i18n.mjs";

/**
 * *Fatal aim* (1.8.0): "to switch between the two grips, you must do so with an Interact action rather than Releasing or
 * as part of reloading". pf2e offers the switch up as an Interact but the switch down as a free *Release*. In an encounter —
 * where pf2e itself posts the actions taken — a fatal-aim weapon going from two hands to one posts the Interact (one
 * action) that it cost, and pf2e's own free *Release* card for that switch, which follows it, is not posted.
 */

/** Whether a grip change is fatal aim's switch down. Pure. */
export function fatalAimSwitchDown(traits, before, after) {
    return (traits ?? []).some((trait) => trait.startsWith("fatal-aim")) && Number(before) === 2 && Number(after) === 1;
}

const before = new Map();
/** Fatal-aim switches down just announced: actor id → { weapon, at } — pf2e's Release card for it is dropped. */
const announced = new Map();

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
            announced.set(item.actor?.id, { weapon: item.name, at: Date.now() });
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: item.actor }), flavor: t("FatalAim.Flavor"), content: `<p>${t("FatalAim.Text", { weapon: item.name })}</p>` });
        });
        Hooks.on("preCreateChatMessage", (message) => {
            const entry = announced.get(message.speaker?.actor);
            if (!entry || Date.now() - entry.at > 3000) return true;
            const flavor = String(message.flavor ?? "");
            const release = game.i18n.localize("PF2E.Actions.Release.Title");
            if (!flavor.includes(release) || !String(message.content ?? "").includes(entry.weapon)) return true;
            announced.delete(message.speaker.actor);
            return false;
        });
    },
};
