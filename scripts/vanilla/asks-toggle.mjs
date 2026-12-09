import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

/**
 * A toggle asked for as the moment comes (1.8.0). *Weapon innovation*: "If you use the Overdrive action, you can choose to
 * change the additional damage from Overdrive to fire damage." pf2e writes the choice as a toggle on the sheet, which the
 * player must remember to tick.
 *
 * `asksToggle: { option, onEffect, question }` on an item: when an effect with the slug `onEffect` arrives on its
 * holder, the user who caused it is asked `question` (an i18n key), and the answer switches the item's toggleable roll
 * option `option` in `domain` on or off.
 *
 * `onAttack: "innovation"` asks instead before every attack roll with the holder's innovation (*Pacification Tools*: "You
 * can choose whether to apply the nonlethal trait on each attack with your innovation").
 */

export async function askToggle(item, spec) {
    const actor = item.actor;
    const yes = await foundry.applications.api.DialogV2.confirm({
        window: { title: item.name },
        content: `<p>${game.i18n.localize(spec.question ?? "")}</p>`,
        rejectClose: false,
    });
    // The domain is the rule's own as pf2e prepared it (a `RollOption` with a `selector` still toggles in `all`).
    const rule = (item.rules ?? []).find((r) => r.option === spec.option);
    await actor.toggleRollOption(rule?.domain ?? spec.domain ?? "all", spec.option, item.id, !!yes);
    return !!yes;
}

export const AsksToggle = {
    register() {
        CheckPipeline.gate("a toggle asked before an attack", 15, async (check, context) => {
            if (context?.type !== "attack-roll") return true;
            const actor = context.actor ?? check?.actor;
            const weapon = context.item;
            if (!actor || !weapon || weapon.id !== actor.flags?.pf2e?.innovationId) return true;
            for (const item of actor.items) {
                const spec = configOf(item, "asksToggle");
                if (spec?.onAttack === "innovation") await askToggle(item, spec);
            }
            return true;
        });
    },

    registerHooks() {
        Hooks.on("createItem", (effect, _options, userId) => {
            if (userId !== game.user.id || effect.type !== "effect" || !effect.slug) return;
            const actor = effect.actor;
            if (!actor) return;
            for (const item of actor.items) {
                const spec = configOf(item, "asksToggle");
                if (spec?.onEffect === effect.slug) askToggle(item, spec);
            }
        });
    },
};
