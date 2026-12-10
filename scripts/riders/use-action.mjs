import { t } from "../i18n.mjs";
import { RiderExtensions } from "./extensions.mjs";

/**
 * Two apply types a familiar's riders use (1.9.0).
 *
 * - `use-action`: `{ action }` — the rider's creature uses that pf2e action now (*Familiar of Keen Senses*: "it can
 *   immediately Point Out as a free action"). The action's card is posted for it.
 * - `master-recall`: *Familiar of Insightful Observation*: "your familiar can attempt a check to Recall Knowledge as a free
 *   action with any skill in which you are trained or better, using your bonus, and psychically transmit the information to
 *   you." The master picks one of their trained skills; the check is rolled with it, secretly, as Recall Knowledge, and the
 *   master's players are told it was made.
 */
const masterOf = (actor) => (actor?.type === "familiar" ? game.actors.get(actor.system?.master?.id ?? "") ?? null : null);

export const UseAction = {
    register() {
        RiderExtensions.registerApplyType("use-action", async (rider, context) => {
            const actor = context.actor ?? context.originActor;
            const action = game.pf2e?.actions?.get?.(rider.apply.action);
            if (!actor || !action) return;
            await action.use({ actors: [actor] });
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("UseAction.Free", { actor: actor.name, action: game.i18n.localize(action.name) })}</p>` });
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
