import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";

/**
 * *Hampering* (1.8.0): "After you hit with the weapon, you can use an Interact action to give the target a –10-foot
 * circumstance penalty to all Speeds. The penalty ends after the target takes a move action, at the start of your next
 * turn, if you attack with the weapon, or if you move out of reach of the target." pf2e prints the trait.
 *
 * A hit with a hampering weapon whispers its attacker's owners a card with a button — the Interact. Spent, the target gets
 * an effect: −10 circumstance to all Speeds, remembering the attacker and the weapon. It ends when the target's token
 * moves, at the start of the attacker's turn, when the attacker makes another attack roll with that weapon, or when the
 * attacker moves beyond the weapon's reach from the target.
 */

const SLUG = "hampered";
const BUTTON = "isaacs-automation-hamper";

/** Whether a hampering effect ends, given what just happened. Pure. */
export function hamperEnds({ targetMoved = false, attackerTurnStart = false, attackedWithWeapon = false, distance = 0, reach = 5 } = {}) {
    return targetMoved || attackerTurnStart || attackedWithWeapon || distance > reach;
}

const tokenOf = (actor) => actor?.getActiveTokens?.(true, false).find((tk) => tk.document?.parent === canvas?.scene) ?? null;
const isGM = () => game.users?.activeGM?.id === game.user?.id;
const hamperedBy = (attackerUuid) => {
    const out = [];
    for (const token of canvas?.tokens?.placeables ?? []) {
        for (const effect of token.actor?.itemTypes?.effect ?? []) {
            if (effect.slug === SLUG && effect.flags?.[LIB_ID]?.hamper?.attacker === attackerUuid) out.push({ token, effect });
        }
    }
    return out;
};

async function offer(message) {
    const context = message.flags?.pf2e?.context;
    if (context?.type !== "attack-roll" || !["success", "criticalSuccess"].includes(context.outcome)) return;
    const weapon = message.item;
    if (!weapon?.system?.traits?.value?.includes?.("hampering") || !context.target?.token) return;
    const attacker = message.actor;
    const owners = game.users.filter((u) => attacker?.testUserPermission(u, "OWNER")).map((u) => u.id);
    await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: attacker }), whisper: owners,
        content: `<p>${t("Hampering.Offer", { weapon: weapon.name })}</p><div class="isaacs-automation-choice"><button type="button" data-action="${BUTTON}">${t("Hampering.Button")}</button></div>`,
        flags: { [LIB_ID]: { hamper: { attacker: attacker.uuid, weapon: weapon.id, target: context.target.token } } },
    });
}

async function hamper(data, message) {
    const target = await fromUuid(data.target);
    const attacker = await fromUuid(data.attacker);
    if (!target?.actor || !attacker) return;
    const weapon = attacker.items.get(data.weapon);
    await target.actor.createEmbeddedDocuments("Item", [{
        type: "effect", name: t("Hampering.Effect", { weapon: weapon?.name ?? "" }), img: weapon?.img ?? "icons/svg/net.svg",
        system: { slug: SLUG, rules: [{ key: "FlatModifier", selector: "all-speeds", type: "circumstance", value: -10, label: t("Hampering.Label") }], duration: { value: -1, unit: "unlimited", expiry: null, sustained: false } },
        flags: { [LIB_ID]: { hamper: { attacker: data.attacker, weapon: data.weapon, reach: Number(attacker.getReach?.({ action: "attack", weapon })) || 5 } } },
    }]);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: attacker }), content: `<p>${t("Hampering.Done", { target: target.name, weapon: weapon?.name ?? "" })}</p>` });
    await message?.update({ [`flags.${LIB_ID}.hamper.spent`]: true });
}

export const Hampering = {
    registerHooks() {
        Hooks.on("createChatMessage", (message, _options, userId) => { if (userId === game.user.id) void offer(message); });
        Hooks.on("renderChatMessageHTML", (message, html) => {
            const data = message.flags?.[LIB_ID]?.hamper;
            const button = html.querySelector?.(`[data-action="${BUTTON}"]`);
            if (!data || !button) return;
            if (data.spent) { button.disabled = true; return; }
            button.addEventListener("click", async () => { button.disabled = true; await hamper(data, message); });
        });
        // What ends it.
        Hooks.on("updateToken", async (token, changes) => {
            if (!isGM() || (changes.x === undefined && changes.y === undefined)) return;
            // The target moved: its own penalty ends.
            const mine = (token.actor?.itemTypes?.effect ?? []).filter((e) => e.slug === SLUG).map((e) => e.id);
            if (mine.length) await token.actor.deleteEmbeddedDocuments("Item", mine);
            // The attacker moved out of reach of a target it hampered.
            // From the documents: the placeable is still where it was, animating, as this hook runs.
            const size = canvas.grid.size;
            const centre = (doc) => ({ x: doc._source.x + (doc.width * size) / 2, y: doc._source.y + (doc.height * size) / 2 });
            for (const { token: target, effect } of hamperedBy(token.actor?.uuid)) {
                const reach = Number(effect.flags[LIB_ID].hamper.reach) || 5;
                const distance = canvas.grid.measurePath([centre(token), centre(target.document)]).distance;
                if (hamperEnds({ distance, reach })) await effect.delete();
            }
        });
        Hooks.on("pf2e.startTurn", async (combatant) => {
            if (!isGM()) return;
            for (const { effect } of hamperedBy(combatant?.actor?.uuid)) await effect.delete();
        });
        Hooks.on("createChatMessage", async (message) => {
            if (!isGM() || message.flags?.pf2e?.context?.type !== "attack-roll") return;
            const attacker = message.actor;
            for (const { effect } of hamperedBy(attacker?.uuid)) {
                if (effect.flags[LIB_ID].hamper.weapon === message.item?.id) await effect.delete();
            }
        });
    },
};
