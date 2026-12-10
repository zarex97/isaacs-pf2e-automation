import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

/**
 * What a Disarm reaches, and what its critical success does (1.8.0). pf2e rolls Disarm and leaves the item where it was.
 *
 * - *Free-hand*: "A free-hand weapon can't be Disarmed." A held free-hand weapon is never offered, and a Disarm against a
 *   creature holding nothing else is refused.
 * - A critical success — "You knock the item out of the target's grasp" — asks the disarmer which held item; it falls
 *   (pf2e's `dropped`). *Disarm*: "On a critical success, you still need a free hand if you want to take the item": taking
 *   it instead moves it to the disarmer, held, and is refused without a free hand.
 */

/** The items a Disarm may reach: held, and not free-hand weapons. Pure over plain `{ held, traits }`. */
export function disarmable(items) {
    return (items ?? []).filter((item) => item.held && !(item.traits ?? []).includes("free-hand"));
}

const heldOf = (actor) => (actor?.items ?? []).filter((i) => i.system?.equipped?.carryType === "held")
    .map((i) => ({ item: i, held: true, traits: i.system?.traits?.value ?? [] }));

async function criticalSuccess(message) {
    const context = message.flags?.pf2e?.context;
    const options = context?.options ?? [];
    if (context?.type !== "skill-check" || !options.includes("action:disarm") || context.outcome !== "criticalSuccess") return;
    const target = context.target?.token ? await fromUuid(context.target.token) : null;
    const disarmer = message.actor;
    const reachable = disarmable(heldOf(target?.actor));
    if (!target?.actor || !disarmer || !reachable.length) return;
    const rows = reachable.map(({ item }, i) => `<option value="${i}">${foundry.utils.escapeHTML(item.name)}</option>`).join("");
    const answer = await foundry.applications.api.DialogV2.wait({
        window: { title: t("Disarm.Title") },
        content: `<p>${t("Disarm.Which", { target: target.name })}</p><select name="pick">${rows}</select>`,
        buttons: [
            { action: "knock", label: t("Disarm.Knock"), default: true, callback: (_e, b) => ["knock", b.form.elements.pick.value] },
            { action: "take", label: t("Disarm.Take"), callback: (_e, b) => ["take", b.form.elements.pick.value] },
        ],
        rejectClose: false,
    });
    if (!Array.isArray(answer)) return;
    const [how, index] = answer;
    const item = reachable[Number(index)]?.item;
    if (!item) return;
    if (how === "take" && !(disarmer.handsFree > 0)) {
        ui.notifications?.warn(t("Disarm.NoHand", { actor: disarmer.name }));
        await item.update({ "system.equipped.carryType": "dropped", "system.equipped.handsHeld": 0 });
        await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: disarmer }), content: `<p>${t("Disarm.Dropped", { item: item.name, target: target.name })}</p>` });
        return;
    }
    if (how === "take") {
        const source = item.toObject();
        delete source._id;
        source.system.equipped = { carryType: "held", handsHeld: 1, inSlot: false };
        await disarmer.createEmbeddedDocuments("Item", [source]);
        await item.delete();
        await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: disarmer }), content: `<p>${t("Disarm.Taken", { item: item.name, target: target.name, actor: disarmer.name })}</p>` });
        return;
    }
    await item.update({ "system.equipped.carryType": "dropped", "system.equipped.handsHeld": 0 });
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: disarmer }), content: `<p>${t("Disarm.Dropped", { item: item.name, target: target.name })}</p>` });
}

export const DisarmOutcome = {
    register() {
        CheckPipeline.gate("a free-hand weapon cannot be Disarmed", 26, async (_check, context) => {
            const options = context?.options instanceof Set ? context.options : new Set(context?.options ?? []);
            if (context?.type !== "skill-check" || !options.has("action:disarm")) return true;
            const target = context.target?.actor ?? (context.target?.token ? (await fromUuid(context.target.token?.uuid ?? context.target.token))?.actor : null);
            const held = heldOf(target);
            if (!target || !held.length || disarmable(held).length) return true;
            ui.notifications?.warn(t("Disarm.FreeHandOnly", { target: target.name }));
            return false;
        });
    },
    registerHooks() {
        Hooks.on("createChatMessage", (message, _options, userId) => { if (userId === game.user.id) void criticalSuccess(message); });
    },
};
