import { configOf } from "../lib/config-of.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { t } from "../i18n.mjs";

/**
 * A larger bonus against spells aimed at the armor (`armorSpellBonus`, 1.8.0). *Antimagic Plating*: "Against spells that
 * target the armor directly, you instead gain a +4 circumstance bonus to all saving throws and to AC." By the ruling, a
 * spell "targets the armor directly" when it targets an object or item and the worn innovation is that target, and the
 * spells that do are listed (`spells`, *heat metal* first). `armorSpellBonus: { spells, value }` on an item its holder
 * owns: a save against one of them, the armor innovation worn, takes a `value` circumstance bonus — which outranks pf2e's
 * own +1 against spells, circumstance bonuses not stacking.
 */

/** Whether a save is against a listed spell aimed at the armor. Pure. */
export function aimedAtArmor(spellSlug, spells, armorWorn) {
    return !!armorWorn && (spells ?? []).includes(spellSlug);
}

export const ArmorSpellBonus = {
    register() {
        CheckPipeline.before("a bonus against spells aimed at the armor", 33, (check, context) => {
            if (context?.type !== "saving-throw" || typeof check?.push !== "function") return;
            const actor = context.actor;
            const spell = context.origin?.item ?? context.item;
            if (!actor || spell?.type !== "spell") return;
            const holder = actor.items.find((i) => configOf(i, "armorSpellBonus"));
            const spec = holder ? configOf(holder, "armorSpellBonus") : null;
            const worn = actor.getRollOptions().includes("armor:granter:armor-innovation");
            if (!spec || !aimedAtArmor(spell.slug, spec.spells, worn)) return;
            check.push(new game.pf2e.Modifier({ slug: "armor-spell-bonus", label: t("ArmorSpellBonus.Label", { name: holder.name }), modifier: Number(spec.value) || 4, type: "circumstance" }));
        });
    },
};
