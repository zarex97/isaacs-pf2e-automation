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
 *
 * `onModular: true` asks as the innovation's modular configuration is switched, and only then: the sheet's own toggle is
 * refused (*Modular Head*: "When you Interact to use the modular trait, you can also choose to give the weapon the
 * nonlethal trait if it doesn't currently have it, or to remove that trait if it's currently nonlethal").
 */
const TOGGLING = "togglingAsked";

/** Set an item's toggleable RollOption the sanctioned way, past the `onModular` guard. */
async function setToggle(item, option, on) {
    const rules = foundry.utils.deepClone(item._source.system.rules ?? []);
    const rule = rules.find((r) => r.key === "RollOption" && r.option === option);
    if (!rule) return;
    rule.value = !!on;
    await item.update({ "system.rules": rules }, { "isaacs-pf2e-automation": { [TOGGLING]: true } });
}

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
        // `onModular`: asked when the innovation's modular configuration is switched.
        Hooks.on("updateItem", async (weapon, changes, _options, userId) => {
            if (userId !== game.user.id || !foundry.utils.hasProperty(changes, "system.traits.toggles.modular")) return;
            const actor = weapon.actor;
            if (!actor || weapon.id !== actor.flags?.pf2e?.innovationId) return;
            for (const item of actor.items) {
                const spec = configOf(item, "asksToggle");
                if (!spec?.onModular) continue;
                const yes = await foundry.applications.api.DialogV2.confirm({
                    window: { title: item.name }, content: `<p>${game.i18n.localize(spec.question ?? "")}</p>`, rejectClose: false,
                });
                await setToggle(item, spec.option, yes);
            }
        });
        // …and the sheet's toggle may not change it.
        Hooks.on("preUpdateItem", (item, changes, options) => {
            const spec = configOf(item, "asksToggle");
            if (!spec?.onModular || options?.["isaacs-pf2e-automation"]?.[TOGGLING] || !foundry.utils.hasProperty(changes, "system.rules")) return true;
            const before = (item._source.system.rules ?? []).find((r) => r.key === "RollOption" && r.option === spec.option)?.value;
            const after = (changes.system.rules ?? []).find((r) => r?.key === "RollOption" && r.option === spec.option)?.value;
            if (after === undefined || !!after === !!before) return true;
            ui.notifications?.warn(t("AsksToggle.OnlyModular", { name: item.name }));
            return false;
        });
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
