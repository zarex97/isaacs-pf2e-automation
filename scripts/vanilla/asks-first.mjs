import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * A condition only the table knows, put to the user before the use (1.8.0). *Quartz-Coil Rail Transport*: "If this would
 * bring another creature with you — even if you're carrying it in an extradimensional container — the teleportation
 * fails." pf2e records no creature carried. `asksFirst: { question, refuseOn, refusal, whisperOnYes }` asks `question` (a
 * lang key, given `{ actor, name }`); the answer `refuseOn` (`"yes"` by default; `"never"` for none) refuses the use with
 * `refusal`, and closing the question refuses it too. `whisperOnYes` tells the GM something on a yes — *Cryomister*'s
 * "Throwing the cryomister onto the surface of a liquid creates a floating piece of ice".
 */

/** Whether an answer goes ahead. Pure. */
export function goesAhead(answer, refuseOn = "yes") {
    if (answer !== true && answer !== false) return false;
    return (answer ? "yes" : "no") !== refuseOn;
}

function words(key, data) {
    return game.i18n.has(key) ? game.i18n.format(key, data) : String(key).replace(/\{(\w+)\}/g, (whole, k) => (data[k] ?? whole));
}

async function before(item) {
    const spec = configOf(item, "asksFirst");
    if (!spec?.question || !item?.actor) return true;
    const data = { actor: item.actor.name, name: item.name };
    const answer = await foundry.applications.api.DialogV2.confirm({ window: { title: item.name }, content: `<p>${words(spec.question, data)}</p>`, rejectClose: false });
    if (goesAhead(answer, spec.refuseOn ?? "yes")) {
        if (answer === true && spec.whisperOnYes) {
            await ChatMessage.create({ whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id), content: `<p>${words(spec.whisperOnYes, data)}</p>` });
        }
        return true;
    }
    ui.notifications?.warn(spec.refusal ? words(spec.refusal, data) : t("AsksFirst.Refused", data));
    return false;
}

export const AsksFirst = {
    register() {
        CastPipeline.before("a condition only the table knows", 7, before, { doors: ["consumable", "action", "feat", "spell"] });
    },
};
