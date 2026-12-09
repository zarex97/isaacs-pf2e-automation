import { t } from "../i18n.mjs";
import { ActorPreparation } from "../lib/actor-preparation.mjs";

/**
 * An innovation item's level and Price (1.8.0). *Innovation*: "Your innovation's level is equal to your level … An
 * innovation only works due to your constant maintenance and tinkering, and therefore has no market Price." pf2e grants
 * the weapon or armor as a level-0 item with its ordinary Price. After the character is prepared, the item pf2e names
 * as the innovation (`flags.pf2e.innovationId`) takes its owner's level and a Price of nothing — in prepared data only,
 * so nothing is written and a retrained innovation goes back to what it was.
 */
export function innovationItemOf(actor) {
    const id = actor?.flags?.pf2e?.innovationId;
    return id ? actor.items?.get?.(id) ?? null : null;
}

export const InnovationItem = {
    /**
     * *Advanced Design*: "It must be common or you must have access to it." pf2e's choice offers every rarity; an uncommon or
     * rare weapon chosen as the innovation is whispered to the GM, whose call access is.
     */
    registerHooks() {
        Hooks.on("createItem", async (item, _options, userId) => {
            if (userId !== game.user.id || item.type !== "weapon") return;
            const granter = item.actor?.items?.get(item.flags?.pf2e?.grantedBy?.id ?? "");
            if (granter?.slug !== "weapon-innovation") return;
            const source = item.sourceId ? await fromUuid(item.sourceId) : null;
            const rarity = source?.rarity ?? source?.system?.traits?.rarity ?? "common";
            if (rarity === "common") return;
            await ChatMessage.create({
                speaker: ChatMessage.getSpeaker({ actor: item.actor }),
                content: `<p>${t("InnovationItem.Access", { actor: item.actor.name, name: item.name, rarity: game.i18n.localize(CONFIG.PF2E.rarityTraits?.[rarity] ?? rarity) })}</p>`,
                whisper: ChatMessage.getWhisperRecipients("GM").map((user) => user.id),
            });
        });
    },

    register() {
        ActorPreparation.after("an innovation's level and Price", 50, (actor) => {
            const item = innovationItemOf(actor);
            if (!item?.isOfType?.("weapon", "armor")) return;
            item.system.level.value = actor.level;
            const Coins = game.pf2e?.Coins;
            if (Coins && item.system.price) item.system.price.value = new Coins({});
        });
        // Characters prepared before `setup` never went through the stage: prepare the inventors again once.
        Hooks.once("ready", () => {
            for (const actor of game.actors ?? []) if (innovationItemOf(actor)) actor.reset();
        });
    },
};
