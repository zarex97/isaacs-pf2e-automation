import { LIB_ID } from "../id.mjs";

/**
 * Riders an effect runs when it ends, however it ends — expired, removed, or ended by another rider (`effect`'s
 * `onEnd`). *Overdrive*: "After the Overdrive ends … you can't use Overdrive for 1 minute." The active GM runs them
 * once, on the creature that held the effect, with that creature as the origin.
 */
export const OnEnd = {
    registerHooks() {
        // Whatever goes with it on the same creature (1.9.0): a persistent damage made with `withEffect`.
        Hooks.on("deleteItem", async (item) => {
            if (item?.type !== "effect" || !item.slug || !item.parent || game.users.activeGM?.id !== game.user.id) return;
            const ids = item.parent.items.filter((other) => other.flags?.[LIB_ID]?.endsWithEffect === item.slug).map((other) => other.id);
            if (ids.length) await item.parent.deleteEmbeddedDocuments("Item", ids);
        });
        Hooks.on("deleteItem", async (item) => {
            const riders = item?.flags?.[LIB_ID]?.onEnd;
            if (!Array.isArray(riders) || riders.length === 0 || item.type !== "effect") return;
            if (!game.user.isGM || game.users.activeGM?.id !== game.user.id) return;
            const actor = item.parent;
            if (!actor) return;
            const { applyRiderList, postNotes } = await import("./apply.mjs");
            const context = { actor, originActor: actor, originToken: null, item, target: null, eventTarget: null,
                adjustments: [], notes: [], prompts: [], choices: [], moves: [] };
            await applyRiderList(riders.map((rider) => ({ ...rider, self: true })), context);
            if (context.notes.length) await postNotes({ notes: context.notes, item, originActor: actor, actor, outcome: null });
        });
    },
};
