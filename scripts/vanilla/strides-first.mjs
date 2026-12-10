import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { constructOf } from "../dependents/index.mjs";

/**
 * A Stride before the rest of the ability (`stridesFirst`, 1.8.0). *Engine of Destruction*: "it Strides once, then makes a
 * Strike against each foe within 30 feet of it". `stridesFirst: "construct"`: before the area is aimed, the user is asked
 * to Stride the construct (its path is the player's to choose) and to continue; the area is then measured from where it
 * stands. Cancelling calls the use off.
 */
async function before(item) {
    if (configOf(item, "stridesFirst") !== "construct" || !item?.actor) return true;
    const construct = constructOf(item.actor);
    if (!construct) return true;
    const answer = await foundry.applications.api.DialogV2.wait({
        window: { title: item.name },
        content: `<p>${t("StridesFirst.Ask", { construct: construct.name, speed: construct.system?.movement?.speeds?.land?.value ?? construct.system?.attributes?.speed?.value ?? "" })}</p>`,
        buttons: [
            { action: "done", label: t("StridesFirst.Done"), default: true },
            { action: "cancel", label: t("StridesFirst.Cancel") },
        ],
        rejectClose: false,
    });
    return answer === "done";
}

export const StridesFirst = {
    register() {
        CastPipeline.before("a Stride before the rest", 9, before, { doors: ["action", "feat"] });
    },
};
