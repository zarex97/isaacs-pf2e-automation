import { t } from "../i18n.mjs";
import { RiderExtensions } from "./extensions.mjs";

/**
 * Two apply types a familiar's riders use (1.9.0).
 *
 * - `use-action`: `{ action }` — the rider's creature uses that pf2e action now (*Familiar of Keen Senses*: "it can
 *   immediately Point Out as a free action"). The action's card is posted for it. `actions: [...]` asks which (*Discern
 *   Secrets*: "Recall Knowledge, Seek, or Sense Motive as a free action"); `boost: { effect, value }` then sets that effect's
 *   bonus on the statistic the action rolled.
 * - `master-recall`: *Familiar of Insightful Observation*: "your familiar can attempt a check to Recall Knowledge as a free
 *   action with any skill in which you are trained or better, using your bonus, and psychically transmit the information to
 *   you." The master picks one of their trained skills; the check is rolled with it, secretly, as Recall Knowledge, and the
 *   master's players are told it was made.
 */
const masterOf = (actor) => (actor?.type === "familiar" ? game.actors.get(actor.system?.master?.id ?? "") ?? null : null);

/** The statistic a check was rolled with, from its domains: `perception`, or a skill's slug. Pure. */
export function statisticOfDomains(domains, skills) {
    const list = domains ?? [];
    if (list.includes("perception")) return "perception";
    return list.find((domain) => skills.includes(domain)) ?? null;
}

async function pickAction(actor, slugs) {
    const known = slugs.filter((slug) => game.pf2e?.actions?.get?.(slug));
    if (known.length <= 1) return known[0] ?? null;
    return foundry.applications.api.DialogV2.wait({
        window: { title: actor?.name ?? "" },
        content: `<p>${t("UseAction.Pick", { actor: actor?.name ?? "" })}</p>`,
        buttons: known.map((slug) => ({ action: slug, label: game.i18n.localize(game.pf2e.actions.get(slug).name) })),
        rejectClose: false,
    });
}

async function boostStatistic(actor, boost, messages) {
    const check = messages.find((m) => m.actor === actor && m.flags?.pf2e?.context?.domains);
    const statistic = statisticOfDomains(check?.flags?.pf2e?.context?.domains, Object.keys(CONFIG.PF2E?.skills ?? {}));
    const effect = actor.itemTypes.effect.find((e) => e.slug === boost.effect);
    if (!statistic || !effect) return;
    const selector = statistic === "perception" ? "perception" : statistic;
    await effect.update({ "system.rules": [{ key: "FlatModifier", selector, type: "status", value: Number(boost.value) || 1, slug: boost.effect }] });
}

export const UseAction = {
    register() {
        RiderExtensions.registerApplyType("use-action", async (rider, context) => {
            const actor = context.actor ?? context.originActor;
            const slug = rider.apply.actions?.length ? await pickAction(actor, rider.apply.actions) : rider.apply.action;
            const action = slug ? game.pf2e?.actions?.get?.(slug) : null;
            if (!actor || !action) return;
            const before = game.messages.size;
            await action.use({ actors: [actor] });
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("UseAction.Free", { actor: actor.name, action: game.i18n.localize(action.name) })}</p>` });
            // `boost: { effect }` — the effect of that slug on the creature now favours the statistic the action rolled:
            // *Discern Secrets*' "a +1 status bonus to the statistic used for the roll (a skill or Perception)".
            if (rider.apply.boost?.effect) await boostStatistic(actor, rider.apply.boost, game.messages.contents.slice(before));
        });
        RiderExtensions.registerApplyType("master-recall", async (_rider, context) => {
            const familiar = context.actor ?? context.originActor;
            const master = masterOf(familiar);
            if (!master) return;
            const trained = Object.entries(master.skills ?? {}).filter(([, s]) => (s.rank ?? 0) >= 1);
            if (!trained.length) return;
            const options = trained.map(([slug, s]) => `<option value="${slug}">${s.label} (${s.mod >= 0 ? "+" : ""}${s.mod})</option>`).join("");
            const slug = await foundry.applications.api.DialogV2.prompt({
                window: { title: t("UseAction.RecallTitle", { familiar: familiar.name }) },
                content: `<p>${t("UseAction.RecallAsk")}</p><select name="skill">${options}</select>`,
                ok: { callback: (_event, button) => button.form.elements.skill.value },
                rejectClose: false,
            });
            const skill = slug ? master.skills[slug] : null;
            if (!skill) return;
            await skill.roll({ extraRollOptions: ["action:recall-knowledge", "secret"], traits: ["secret", "concentrate"], rollMode: "blindroll", label: t("UseAction.RecallLabel", { familiar: familiar.name }), skipDialog: true });
            const players = game.users.filter((u) => !u.isGM && master.testUserPermission(u, "OWNER")).map((u) => u.id);
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiar }), whisper: [...players, ...game.users.filter((u) => u.isGM).map((u) => u.id)], content: `<p>${t("UseAction.RecallTold", { familiar: familiar.name, master: master.name, skill: skill.label })}</p>` });
        });
    },
};
