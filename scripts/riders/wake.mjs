import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { Relay } from "./relay.mjs";

/**
 * A sleeper shaken awake (1.8.0). *Nap Gas Dispenser*: "A creature can Interact to shake the creature awake as normal, but
 * this doesn't shorten the duration of the slowed condition … it takes three Interact actions to wake them." A timed
 * condition or written-out effect with `wakeBy: N` posts a card as it lands: a creature beside the sleeper spends an
 * Interact with its button, and the Nth ends that effect — and only it. `card`, `button`, `progress` and `awake` (lang keys under
 * this module's) reword it for another hold — *Impact Foam Chassis*'s "three Interact actions" to pull the foam away.
 */

const FLAG = "wakeBy";
const BUTTON = "isaacs-automation-wake";
const RELAY = "wake-shake";

/** One more shake: `{ done, awake }`. Pure. */
export function shaken(record) {
    const need = Math.max(1, Number(record?.need) || 1);
    const done = (Number(record?.done) || 0) + 1;
    return { need, done, awake: done >= need };
}

async function shake({ effectUuid, wakerUuid }) {
    const effect = await fromUuid(effectUuid);
    const waker = wakerUuid ? await fromUuid(wakerUuid) : null;
    if (!effect?.actor) return;
    const sleeper = effect.actor;
    const next = shaken(effect.flags?.[LIB_ID]?.[FLAG]);
    if (next.awake) {
        await effect.delete();
        const record = effect.flags?.[LIB_ID]?.[FLAG] ?? {};
        await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: waker?.actor ?? waker }), content: `<p>${t(record.awake ?? "Wake.Awake", { sleeper: sleeper.name, waker: waker?.name ?? "" })}</p>` });
        return;
    }
    await effect.setFlag(LIB_ID, FLAG, { ...(effect.flags?.[LIB_ID]?.[FLAG] ?? {}), need: next.need, done: next.done });
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: waker?.actor ?? waker }), content: `<p>${t(effect.flags?.[LIB_ID]?.[FLAG]?.progress ?? "Wake.Shaken", { sleeper: sleeper.name, done: next.done, need: next.need })}</p>` });
}

export const Wake = {
    registerHooks() {
        Relay.register(RELAY, (payload) => shake(payload));
        Hooks.on("createItem", async (item, _options, userId) => {
            if (userId !== game.user.id || item.type !== "effect" || !item.flags?.[LIB_ID]?.[FLAG] || !item.actor) return;
            const record = item.flags[LIB_ID][FLAG];
            await ChatMessage.create({
                speaker: ChatMessage.getSpeaker({ actor: item.actor }),
                flags: { [LIB_ID]: { wakeEffect: item.uuid } },
                content: `<p>${t(record.card ?? "Wake.Card", { sleeper: item.actor.name, need: record.need })}</p><div class="isaacs-automation-choice"><button type="button" data-action="${BUTTON}">${t(record.button ?? "Wake.Shake")}</button></div>`,
            });
        });
        Hooks.on("renderChatMessageHTML", (message, html) => {
            const uuid = message.flags?.[LIB_ID]?.wakeEffect;
            const button = html.querySelector?.(`[data-action="${BUTTON}"]`);
            if (!uuid || !button) return;
            button.addEventListener("click", async () => {
                const effect = fromUuidSync(uuid);
                if (!effect) return ui.notifications?.info(t("Wake.Gone"));
                const sleeperToken = effect.actor?.getActiveTokens?.(true, false)?.[0];
                const waker = canvas.tokens.controlled.find((tok) => tok.actor !== effect.actor) ?? game.user.character?.getActiveTokens?.(true, false)?.[0];
                // From the documents: a placeable still animating stands where it was.
                const centre = (tok) => ({ x: tok.document._source.x + (tok.document.width * canvas.grid.size) / 2, y: tok.document._source.y + (tok.document.height * canvas.grid.size) / 2 });
                if (!waker || !sleeperToken || canvas.grid.measurePath([centre(waker), centre(sleeperToken)]).distance > 5) {
                    return ui.notifications?.warn(t("Wake.NotBeside", { sleeper: effect.actor?.name ?? "" }));
                }
                await Relay.request({ action: RELAY, effectUuid: uuid, wakerUuid: waker.document.uuid });
            });
        });
    },
};
