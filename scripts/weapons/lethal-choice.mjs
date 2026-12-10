import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

/**
 * *Nonlethal* (1.8.0): "You can use a nonlethal weapon to make a lethal attack with a –2 circumstance penalty." An attack
 * roll with a weapon that has the nonlethal trait asks its user; a lethal attack takes −2 circumstance, and its damage
 * carries the `lethal` roll option — which `conditions/nonlethal.mjs` reads as lethal — through an effect that goes once
 * that weapon's damage is rolled.
 */

const LETHAL = "lethal-attack";
const pending = new Map();

/** Whether a weapon asks: it has the nonlethal trait. Pure. */
export function asksLethal(traits) {
    return (traits ?? []).includes("nonlethal");
}

export const LethalChoice = {
    register() {
        CheckPipeline.gate("a lethal attack with a nonlethal weapon", 16, async (_check, context) => {
            if (context?.type !== "attack-roll" || !asksLethal(context.item?.system?.traits?.value)) return true;
            const actor = context.actor;
            const lethal = await foundry.applications.api.DialogV2.confirm({
                window: { title: context.item.name }, content: `<p>${t("Lethal.Ask", { weapon: context.item.name })}</p>`, rejectClose: false,
            });
            if (!lethal || !actor) return true;
            pending.set(actor.uuid, context.item.id);
            await actor.createEmbeddedDocuments("Item", [{ type: "effect", name: t("Lethal.Effect"), img: "icons/svg/skull.svg",
                system: { slug: LETHAL, rules: [{ key: "RollOption", domain: "all", option: "lethal" }], duration: { value: -1, unit: "unlimited", expiry: null, sustained: false } },
                flags: { [LIB_ID]: { lethalWeapon: context.item.id } } }]);
            return true;
        });
        CheckPipeline.before("the lethal attack's penalty", 34, (check, context) => {
            if (context?.type !== "attack-roll" || typeof check?.push !== "function") return;
            const actor = context.actor;
            if (!actor || pending.get(actor.uuid) !== context.item?.id) return;
            pending.delete(actor.uuid);
            check.push(new game.pf2e.Modifier({ slug: "lethal-attack", label: t("Lethal.Label"), modifier: -2, type: "circumstance" }));
        });
    },
    registerHooks() {
        Hooks.on("createChatMessage", async (message, _options, userId) => {
            if (userId !== game.user.id) return;
            const type = message.flags?.pf2e?.context?.type;
            const outcome = message.flags?.pf2e?.context?.outcome;
            const missed = type === "attack-roll" && ["failure", "criticalFailure"].includes(outcome);
            if (type !== "damage-roll" && !missed) return;
            const actor = message.actor;
            const done = (actor?.itemTypes?.effect ?? []).filter((e) => e.slug === LETHAL && (!message.item || e.flags?.[LIB_ID]?.lethalWeapon === message.item.id)).map((e) => e.id);
            if (done.length) await actor.deleteEmbeddedDocuments("Item", done);
        });
    },
};
