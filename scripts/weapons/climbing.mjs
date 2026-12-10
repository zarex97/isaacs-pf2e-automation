import { t } from "../i18n.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

/**
 * Climb's hands, and *Climbing* (1.8.0). Climb: "Requirements You have both hands free." pf2e rolls Climb whatever is held.
 * *Climbing*: "The hand wielding the weapon is available to Climb." A Climb is refused unless both hands are free, a hand
 * that holds a climbing weapon counting as free.
 */

/** Hands free for a Climb: pf2e's free hands, plus those holding climbing weapons. Pure. */
export function climbHands(handsFree, held) {
    const climbing = (held ?? []).filter((w) => (w.traits ?? []).includes("climbing")).reduce((sum, w) => sum + (Number(w.hands) || 0), 0);
    return (Number(handsFree) || 0) + climbing;
}

export const Climbing = {
    register() {
        CheckPipeline.gate("Climb needs both hands, a climbing weapon's counting free", 27, (_check, context) => {
            const options = context?.options instanceof Set ? context.options : new Set(context?.options ?? []);
            if (context?.type !== "skill-check" || !options.has("action:climb")) return true;
            const actor = context.actor;
            if (!actor?.isOfType?.("character")) return true;
            const held = actor.itemTypes.weapon.filter((w) => w.system.equipped?.carryType === "held")
                .map((w) => ({ traits: w.system.traits?.value ?? [], hands: w.system.equipped?.handsHeld ?? 0 }));
            if (climbHands(actor.handsFree, held) >= 2) return true;
            ui.notifications?.warn(t("Climbing.Hands", { actor: actor.name }));
            return false;
        });
    },
};
