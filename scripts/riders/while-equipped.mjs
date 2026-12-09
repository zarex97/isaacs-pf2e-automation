import { LIB_ID } from "../id.mjs";

/**
 * An effect that lasts only while an item is worn or wielded (1.8.0). *Electrify Armor*: "The effect ends if you cease
 * wearing your armor innovation." A rider's `whileEquipped` names the item — `"innovation"` for the one pf2e records as
 * the holder's (`flags.pf2e.innovationId`), or an item id — and the effect carries it as `flags[LIB_ID].whileEquipped`;
 * the active GM ends the effect when that item is no longer equipped, or is gone.
 */
export const WHILE_EQUIPPED = "whileEquipped";

/** The item id a `whileEquipped` names, on this holder. */
export function equippedTarget(actor, spec) {
    if (spec === "innovation") return actor?.flags?.pf2e?.innovationId ?? null;
    return typeof spec === "string" && spec ? spec : null;
}

async function sweep(actor) {
    if (!actor || game.users?.activeGM?.id !== game.user?.id) return;
    const ending = actor.itemTypes?.effect?.filter((effect) => {
        const id = effect.flags?.[LIB_ID]?.[WHILE_EQUIPPED];
        if (!id) return false;
        const item = actor.items.get(id);
        return !item || !item.isEquipped;
    }) ?? [];
    if (ending.length) await actor.deleteEmbeddedDocuments("Item", ending.map((effect) => effect.id));
}

export const WhileEquipped = {
    registerHooks() {
        Hooks.on("updateItem", (item) => sweep(item?.parent));
        Hooks.on("deleteItem", (item) => sweep(item?.parent));
    },
};
