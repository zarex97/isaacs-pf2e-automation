import { LIB_ID } from "../id.mjs";

/**
 * A temporary item's effects end with it (1.9.0). *Cauldron*: "Any items you create this way become inert bottles of liquid
 * the next time you make your daily preparations, and any remaining effects of the temporary items end." pf2e deletes the
 * day's temporary items at Rest for the Night, but an effect a potion already put on someone keeps its own duration.
 *
 * A temporary item made on a character (pf2e's daily crafting) is stamped with its maker; an effect whose origin item is
 * so stamped carries the maker on; and at the maker's next Rest for the Night every such effect, on any actor, ends.
 */

const MAKER = "temporaryMaker";

/** The maker an item or its effect carries, or null. Pure. */
export function makerOf(document) {
    return document?.flags?.[LIB_ID]?.[MAKER] ?? null;
}

function originItem(effect) {
    const uuid = effect.system?.context?.origin?.item ?? effect.flags?.pf2e?.origin?.uuid ?? null;
    try {
        return uuid ? fromUuidSync(uuid) : null;
    } catch {
        return null;
    }
}

export const TemporaryEffects = {
    registerHooks() {
        Hooks.on("preCreateItem", (item) => {
            const actor = item.parent;
            if (!actor || actor.type !== "character" || item.system?.temporary !== true || makerOf(item)) return;
            item.updateSource({ [`flags.${LIB_ID}.${MAKER}`]: actor.uuid });
        });
        Hooks.on("preCreateItem", (effect) => {
            if (effect.type !== "effect" || makerOf(effect)) return;
            const maker = makerOf(originItem(effect));
            if (maker) effect.updateSource({ [`flags.${LIB_ID}.${MAKER}`]: maker });
        });
        Hooks.on("pf2e.restForTheNight", async (actor) => {
            if (game.users?.activeGM?.id !== game.user?.id) return;
            const holders = [...game.actors, ...game.scenes.contents.flatMap((scene) => scene.tokens.filter((token) => !token.actorLink && token.actor).map((token) => token.actor))];
            for (const holder of holders) {
                const ids = (holder.itemTypes?.effect ?? []).filter((effect) => makerOf(effect) === actor.uuid).map((effect) => effect.id);
                if (ids.length) await holder.deleteEmbeddedDocuments("Item", ids).catch(() => {});
            }
        });
    },
};
