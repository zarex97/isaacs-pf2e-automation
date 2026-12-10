import { t } from "../i18n.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

/**
 * *Concealable* (1.8.0): "You gain a +2 circumstance bonus to Stealth checks and DCs to hide or conceal a weapon with this
 * trait." pf2e prints the trait and adds nothing.
 *
 * A Conceal an Object check (`action:conceal-an-object`) by a creature carrying a concealable weapon takes +2 circumstance.
 * **Ruling:** the check is taken to be about that weapon — pf2e does not say which object is being concealed. The DC half
 * (1.8.0): pf2e's Seek names nothing it looks for, so as the weapon is concealed the GM is whispered the Stealth DC another
 * creature must beat to find it, +2 circumstance included.
 */
export function concealableBonus(options, weapons) {
    const all = options instanceof Set ? options : new Set(options ?? []);
    return all.has("action:conceal-an-object") && (weapons ?? []).some((traits) => traits.includes("concealable")) ? 2 : 0;
}

export const Concealable = {
    register() {
        CheckPipeline.before("a concealable weapon is easier to conceal", 33, (check, context) => {
            const actor = context?.actor ?? check?.actor;
            const weapons = (actor?.itemTypes?.weapon ?? []).filter((w) => !w.isStowed).map((w) => w.system.traits?.value ?? []);
            const bonus = concealableBonus(context?.options, weapons);
            if (!bonus || typeof check?.push !== "function") return;
            check.push(new game.pf2e.Modifier({ slug: "concealable", label: t("Concealable.Label"), modifier: bonus, type: "circumstance" }));
        });
    },
    registerHooks() {
        Hooks.on("createChatMessage", async (message, _options, userId) => {
            if (userId !== game.user.id) return;
            const context = message.flags?.pf2e?.context;
            const actor = message.actor;
            if (context?.type !== "skill-check" || !actor) return;
            const weapons = (actor.itemTypes?.weapon ?? []).filter((w) => !w.isStowed && (w.system.traits?.value ?? []).includes("concealable"));
            if (!concealableBonus(context.options, weapons.map((w) => w.system.traits?.value ?? []))) return;
            const dc = (Number(actor.skills?.stealth?.dc?.value) || 10) + 2;
            await ChatMessage.create({
                whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id),
                content: `<p>${t("Concealable.FindDc", { actor: actor.name, weapons: weapons.map((w) => w.name).join(", "), dc })}</p>`,
            });
        });
    },
};
