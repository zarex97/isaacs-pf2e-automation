import { LIB_ID } from "../id.mjs";

/**
 * Riders an effect runs when it ends, however it ends — expired, removed, or ended by another rider (`effect`'s
 * `onEnd`). *Overdrive*: "After the Overdrive ends … you can't use Overdrive for 1 minute." The active GM runs them
 * once, on the creature that held the effect, with that creature as the origin.
 */
export const OnEnd = {
    registerHooks() {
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
