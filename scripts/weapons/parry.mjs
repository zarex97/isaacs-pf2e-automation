import { t } from "../i18n.mjs";

/**
 * *Parry* (1.8.0): "While wielding this weapon, if your proficiency with it is trained or better, you can spend a single
 * action to position your weapon defensively". pf2e's Parry auxiliary action puts its effect (slug `effect-parry`) on with no
 * proficiency asked. The effect is refused unless a parry weapon its holder wields is one it is trained in — a Strike with
 * a proficiency bonus.
 */

/** Whether any wielded parry weapon is one its holder is trained in. Pure over plain `{ traits, equipped, proficiency }`. */
export function mayParry(strikes) {
    return (strikes ?? []).some((s) => s.equipped && (s.traits ?? []).includes("parry") && s.proficiency > 0);
}

export const Parry = {
    registerHooks() {
        Hooks.on("preCreateItem", (item) => {
            const actor = item.parent;
            if (item.type !== "effect" || item._source?.system?.slug !== "effect-parry" || !actor?.isOfType?.("character")) return true;
            const strikes = (actor.system.actions ?? []).filter((s) => s.type === "strike").map((s) => ({
                equipped: !!s.item?.isEquipped,
                traits: s.item?.system?.traits?.value ?? [],
                proficiency: (s.modifiers ?? []).find((m) => m.slug === "proficiency")?.modifier ?? 0,
            }));
            if (mayParry(strikes)) return true;
            ui.notifications?.warn(t("Parry.Untrained", { actor: actor.name }));
            return false;
        });
    },
};
