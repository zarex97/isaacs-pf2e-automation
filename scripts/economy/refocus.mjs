import { LIB_ID } from "../id.mjs";
import { key, t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * *Refocus* restores a Focus Point, for every class (Docs/adr/0010).
 *
 * pf2e's Refocus is an action of text: posting it restores nothing. Here its card is the moment. Before the card is
 * created, every registered requirement is asked; one that answers a reason refuses it, the reason shown, and nothing
 * downstream sees it. Once it lands, the active GM restores the points the registered amounts allow — 1 by default,
 * never past the pool's maximum — and fires `isaacs-pf2e-automation.refocused` `(actor, { restored, message })`,
 * which other rules answer (*Hex Focus*, a homebrew's own). A GM who restores points by hand switches the restoration
 * off with the `refocusRestores` setting; the requirements and the hook stay.
 */
const SETTING = "refocusRestores";
export const REFOCUSED_HOOK = `${LIB_ID}.refocused`;

/** name → `(actor) => string | null`, a reason Refocus is refused. Refocus's own two come first. */
const requirements = new Map([
    // "Requirements You have a focus pool."
    ["a focus pool", (actor) => ((actor?.system?.resources?.focus?.max ?? 0) > 0 ? null : t("Refocus.NoPool"))],
    // "You spend 10 minutes": not in an encounter.
    ["ten minutes, out of an encounter", (actor) => (game.combats?.some((c) => c.started && c.combatants.some((combatant) => combatant.actor === actor)) ? t("Refocus.InEncounter") : null)],
]);
/** The minutes a Refocus takes, moved on the world's clock. */
const MINUTES = 10;
/**
 * name → `(actor) => number`, how many points one Refocus restores; the most any answers, at least 1. Built in: an item
 * whose authored `refocusRefills` is true refills the whole pool — *Hex Focus*: "Whenever you Refocus, completely refill
 * your focus pool" (1.9.0).
 */
const amounts = new Map([
    ["an item that refills the pool", (actor) => ((actor?.items ?? []).some((item) => configOf(item, "refocusRefills") === true) ? (actor.system?.resources?.focus?.max ?? 1) : 1)],
]);

/** Whether a message is a Refocus being used: its origin is an item whose slug is `refocus`, and it is no roll. */
export function isRefocus(data) {
    if (data?.flags?.pf2e?.context) return false;
    const uuid = data?.flags?.pf2e?.origin?.uuid;
    if (!uuid) return false;
    const item = fromUuidSync(uuid);
    const slug = item?.slug ?? item?.system?.slug ?? null;
    return slug === "refocus" || (!slug && /^refocus$/i.test(item?.name ?? ""));
}

/** The points a Refocus restores, given the pool and the answers. Pure. */
export function pointsAfter({ value, max }, answers) {
    const amount = Math.max(1, ...answers.filter((n) => Number.isFinite(n)));
    const next = Math.min(max, value + amount);
    return { next, restored: Math.max(0, next - value) };
}

function actorOf(data) {
    const id = data?.speaker?.actor;
    const tokenActor = data?.speaker?.token && data?.speaker?.scene
        ? game.scenes.get(data.speaker.scene)?.tokens.get(data.speaker.token)?.actor : null;
    return tokenActor ?? (id ? game.actors.get(id) : null);
}

/** The first reason a requirement gives, or null. A throw counts as no objection. */
export function refusalFor(actor) {
    for (const [name, fn] of requirements) {
        try {
            const reason = fn(actor);
            if (reason) return reason;
        } catch (error) {
            console.error(`Isaac's PF2e Automation | Refocus requirement "${name}"`, error);
        }
    }
    return null;
}

async function restore(message) {
    const actor = message.actor ?? actorOf(message);
    const focus = actor?.system?.resources?.focus;
    if (!focus || !game.settings.get(LIB_ID, SETTING)) {
        if (actor) Hooks.callAll(REFOCUSED_HOOK, actor, { restored: 0, message });
        return;
    }
    const answers = [...amounts.entries()].map(([name, fn]) => {
        try {
            return Number(fn(actor));
        } catch (error) {
            console.error(`Isaac's PF2e Automation | Refocus amount "${name}"`, error);
            return 1;
        }
    });
    const { next, restored } = pointsAfter({ value: focus.value ?? 0, max: focus.max ?? 0 }, answers);
    if (restored > 0) await actor.update({ "system.resources.focus.value": next });
    await game.time.advance(MINUTES * 60);
    await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<p>${restored > 0 ? t("Refocus.Restored", { actor: actor.name, points: restored }) : t("Refocus.Full", { actor: actor.name })}</p>`,
    });
    Hooks.callAll(REFOCUSED_HOOK, actor, { restored, message });
}

export const Refocus = {
    /** `fn(actor)` → a reason this actor cannot Refocus now, or null. */
    registerRequirement(name, fn) {
        if (requirements.has(name)) throw new Error(`Isaac's PF2e Automation | a Refocus requirement "${name}" is already registered.`);
        requirements.set(name, fn);
    },
    /** `fn(actor)` → the points this actor's Refocus restores; the most any answers wins. */
    registerAmount(name, fn) {
        if (amounts.has(name)) throw new Error(`Isaac's PF2e Automation | a Refocus amount "${name}" is already registered.`);
        amounts.set(name, fn);
    },
    registered() {
        return { requirements: [...requirements.keys()], amounts: [...amounts.keys()] };
    },
    refusalFor,

    registerSettings() {
        game.settings.register(LIB_ID, SETTING, {
            name: key("Settings.RefocusRestores.Name"),
            hint: key("Settings.RefocusRestores.Hint"),
            scope: "world",
            config: true,
            type: Boolean,
            default: true,
        });
    },

    registerHooks() {
        Hooks.on("preCreateChatMessage", (_message, data) => {
            if (!isRefocus(data)) return undefined;
            const actor = actorOf(data);
            const reason = actor ? refusalFor(actor) : null;
            if (!reason) return undefined;
            ui.notifications?.warn(t("Refocus.Refused", { actor: actor.name, reason }));
            return false;
        });
        Hooks.on("createChatMessage", (message) => {
            if (game.users?.activeGM?.id !== game.user?.id || !isRefocus(message)) return;
            restore(message).catch((error) => console.error("Isaac's PF2e Automation | Refocus", error));
        });
    },
};
