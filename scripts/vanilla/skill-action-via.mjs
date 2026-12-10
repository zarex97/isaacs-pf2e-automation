import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * A skill action taken with another statistic (`skillActionVia`, 1.8.0). *Just the Thing!*: "You attempt a skill action
 * that takes 1 minute or less to complete, using the same number of actions or amount of time as normal. Instead of the
 * normal skill modifier associated with that skill action, you use your Crafting modifier."
 *
 * `skillActionVia: { statistic, actions }` — `actions` lists the pf2e action slugs the use may become (those of a minute
 * or less, written out). Once the use is posted its holder chooses one, and pf2e's own action rolls with `statistic`.
 */

/** The offered actions pf2e knows, as `[slug, label]`. */
function offered(spec) {
    return (spec.actions ?? [])
        .map((slug) => [slug, game.pf2e.actions.get?.(slug)])
        .filter(([, action]) => action)
        .map(([slug, action]) => [slug, game.i18n.localize(action.name ?? slug)]);
}

async function after(_cast, item) {
    const spec = configOf(item, "skillActionVia");
    const actor = item?.actor;
    if (!spec?.statistic || !actor) return;
    const choices = offered(spec);
    if (!choices.length) return;
    const options = choices.map(([slug, label]) => `<option value="${slug}">${foundry.utils.escapeHTML(label)}</option>`).join("");
    const slug = await foundry.applications.api.DialogV2.prompt({
        window: { title: item.name },
        content: `<p>${t("SkillActionVia.Question", { name: item.name, statistic: actor.getStatistic?.(spec.statistic)?.label ?? spec.statistic })}</p>`
            + `<select name="action" autofocus>${options}</select>`,
        ok: { label: t("SkillActionVia.Roll"), callback: (_event, button) => button.form.elements.action.value },
        rejectClose: false,
    });
    if (!slug) return;
    await game.pf2e.actions.get(slug)?.use({ actors: [actor], statistic: spec.statistic });
}

export const SkillActionVia = {
    register() {
        CastPipeline.after("a skill action with another statistic", 44, after, { doors: ["action", "feat"] });
    },
};
