import { CastPipeline, DOOR, doorOfItem } from "./cast-pipeline.mjs";
import { wrap } from "./lib/wrap.mjs";

/**
 * The use door of the use pipeline (Docs/adr/0006): an action or a feat **used** — the sheet's use button, or
 * an item macro — is asked before pf2e's `createUseActionMessage` runs, because that function spends the
 * item's frequency first and, for an item with a self-effect, never calls `toMessage` at all. The function is
 * module-private in pf2e, so there is nothing to wrap: the sheet's click is caught in the capture phase, asked,
 * and — if the stages let it through — replayed past this listener to pf2e's own handler.
 *
 * The `after` stages for a feat run when its card lands: pf2e posts it on its own, after the replay.
 */

/**
 * Clicks replayed after the stages let them through. The event is marked, not the button: a sheet re-rendered
 * carries a listener on its window and another on its form, and both must let the same replayed click pass.
 */
const replayed = new WeakSet();

/** Feats let through and not yet posted: item uuid → when, so a card that never comes is forgotten. */
const awaitingCard = new Map();
const CARD_WAIT_MS = 30_000;

/** An item the sheet's use button names — an action or a feat, not one of pf2e's system actions. */
function usedItem(sheet, button) {
    if (button.closest("[data-action-slug]")) return null;
    const id = button.closest("[data-item-id]")?.dataset.itemId;
    const item = id ? sheet.actor?.items.get(id) : null;
    return item?.isOfType?.("action", "feat") ? item : null;
}

/** Ask the pipeline; on a yes, remember a feat until its card lands. */
async function ask(item) {
    const allowed = await CastPipeline.useAllowed(item);
    if (allowed && doorOfItem(item) === "feat") awaitingCard.set(item.uuid, Date.now());
    return allowed;
}

function attach(sheet, root) {
    if (!(root instanceof HTMLElement) || root.dataset.isaacsUseDoor) return;
    root.dataset.isaacsUseDoor = "1";
    root.addEventListener("click", (event) => {
        const button = event.target instanceof Element ? event.target.closest('[data-action="use-action"]') : null;
        if (!button || !root.contains(button) || replayed.has(event)) return;
        const item = usedItem(sheet, button);
        if (!item) return;
        event.stopImmediatePropagation();
        event.preventDefault();
        ask(item).then((allowed) => {
            if (!allowed || !button.isConnected) return;
            const replay = new MouseEvent("click", { bubbles: true, cancelable: true, view: window });
            replayed.add(replay);
            button.dispatchEvent(replay);
        });
    }, { capture: true });
}

/** The feat's own card: its origin, or the self-effect card pf2e builds by hand. */
function cardItem(message) {
    const pf2e = message.flags?.pf2e ?? {};
    const uuid = pf2e.origin?.uuid ?? (pf2e.context?.type === "self-effect" && message.actor ? message.actor.items.get(pf2e.context.item)?.uuid : null);
    return uuid ?? null;
}

export const UseDoor = {
    registerHooks() {
        Hooks.on("renderActorSheet", (sheet, html) => attach(sheet, html?.[0] ?? html));
        Hooks.on("createChatMessage", async (message) => {
            const uuid = cardItem(message);
            const since = uuid ? awaitingCard.get(uuid) : null;
            for (const [key, when] of awaitingCard) if (Date.now() - when > CARD_WAIT_MS) awaitingCard.delete(key);
            if (!since || message.author?.id !== game.user.id) return;
            awaitingCard.delete(uuid);
            const item = await fromUuid(uuid);
            if (item) await CastPipeline.afterCast(item, item, { [DOOR]: "feat" });
        });
    },

    /** An item macro (`game.pf2e.rollItemMacro`) uses an action or a feat the same way the sheet does. */
    install() {
        wrap(
            "game.pf2e.rollItemMacro",
            async function (wrapped, itemId, event = null, ...rest) {
                const speaker = ChatMessage.getSpeaker();
                const item = typeof itemId === "string" && itemId.includes(".")
                    ? await fromUuid(itemId)
                    : (canvas.tokens?.get(speaker.token ?? "")?.actor ?? game.actors.get(speaker.actor ?? ""))?.items?.get(itemId);
                if (item?.isOfType?.("action", "feat") && !(await ask(item))) return null;
                return wrapped(itemId, event, ...rest);
            },
            { feature: "an item macro reaching the table", type: "MIXED" },
        );
    },
};
