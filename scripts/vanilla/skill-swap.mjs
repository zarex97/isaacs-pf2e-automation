import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

/**
 * A skill its holder may roll in place of another for certain actions (`skillSwap`, 1.8.0). *Reverse Engineer*: "you can
 * use Crafting instead of Thievery to Disable a Device or Pick a Lock." pf2e puts the choice only in the feat's own inline
 * links; the sheet's actions roll Thievery.
 *
 * `skillSwap: { actions, from, to }` on an item its holder owns. A check of one of those actions rolled with `from` is
 * met by a question; answered yes, that roll is withdrawn and pf2e's own action is rolled again with `to`, nothing else
 * changed — no bonus is added.
 */

/** The action a check is of, among those listed, when it is rolled with `from`. Pure. */
export function swappable(options, domains, spec) {
    if (!spec?.from || !(domains ?? []).includes(spec.from)) return null;
    return (spec.actions ?? []).find((slug) => options.has(`action:${slug}`)) ?? null;
}

/** Actors whose next check of an action is already the swapped one: actor uuid → action slug. */
const reissued = new Map();

async function gate(_check, context) {
    if (context?.type !== "skill-check") return true;
    const actor = context.actor;
    if (!actor) return true;
    const options = context.options instanceof Set ? context.options : new Set(context.options ?? []);
    for (const item of actor.items) {
        const spec = configOf(item, "skillSwap");
        const slug = swappable(options, context.domains, spec);
        if (!slug) continue;
        if (reissued.get(actor.uuid) === slug) return true;
        const label = (key) => actor.getStatistic?.(key)?.label ?? key;
        const swap = await foundry.applications.api.DialogV2.confirm({
            window: { title: item.name },
            content: `<p>${t("SkillSwap.Question", { name: item.name, from: label(spec.from), to: label(spec.to) })}</p>`,
            rejectClose: false,
        });
        if (!swap) return true;
        reissued.set(actor.uuid, slug);
        try {
            await game.pf2e.actions.get(slug)?.use({ actors: [actor], statistic: spec.to });
        } finally {
            reissued.delete(actor.uuid);
        }
        return false;
    }
    return true;
}

export const SkillSwap = {
    register() {
        CheckPipeline.gate("a skill rolled in place of another", 25, gate);
    },
};
