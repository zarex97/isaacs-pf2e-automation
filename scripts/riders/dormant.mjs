import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

/**
 * A dormant creature (1.9.0) — *Lightning Armillary*: "Your familiar remains in lightning ring form, preventing it from being
 * targeted or taking any actions." While an effect flagged `dormant` (a rider's `apply.dormant`) stands on a creature, its
 * checks (not its saves or flat checks), its uses and its own moves are refused, and it cannot be targeted.
 */

/** A dormant creature that may still be targeted — a familiar in plant shape (1.9.0, `dormant: "targetable"`). */
const targetable = (actor) => !!actor?.itemTypes?.effect?.some((e) => e.flags?.[LIB_ID]?.dormant === "targetable");

export const isDormant = (actor) => !!actor?.itemTypes?.effect?.some((e) => e.flags?.[LIB_ID]?.dormant);

export const Dormant = {
    register() {
        CheckPipeline.gate("a dormant creature does nothing", 27, (_check, context) => {
            const actor = context?.actor;
            if (!isDormant(actor) || ["saving-throw", "flat-check", "initiative"].includes(context?.type)) return true;
            ui.notifications?.warn(t("Dormant.Refused", { actor: actor.name }));
            return false;
        });
        CastPipeline.before("a dormant creature does nothing", 1, (item) => {
            if (!isDormant(item?.actor) || item?.flags?.[LIB_ID]?.wakes) return true;
            ui.notifications?.warn(t("Dormant.Refused", { actor: item.actor.name }));
            return false;
        }, { doors: ["spell", "action", "feat", "consumable"] });
    },
    registerHooks() {
        Hooks.on("preMoveToken", (token, _movement, operation) => {
            if (operation?.forcedMovement || operation?.riderMove || !isDormant(token.actor)) return undefined;
            ui.notifications?.warn(t("Dormant.Refused", { actor: token.name }));
            return false;
        });
        Hooks.on("targetToken", (user, token, targeted) => {
            if (!targeted || user !== game.user || !isDormant(token?.actor) || targetable(token?.actor)) return;
            token.setTarget(false, { user, releaseOthers: false });
            ui.notifications?.warn(t("Dormant.Untargetable", { actor: token.name }));
        });
    },
};
