import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { playersOf } from "./message.mjs";

/**
 * Travel faster than feet allow.
 *
 * *Umbral Journey*: "Each hour, you cover roughly as much ground as you normally would in 3 days. The landmarks are
 * vague and symbolic rather than concrete, leaving you within a mile of your intended destination when you Dismiss the
 * spell or its duration ends." `{ type: "journey", days }` whispers the caster the group's pace: pf2e's travel table
 * gives 8 miles a day for each 10 feet of the slowest traveller's Speed, and each hour covers `days` of those. An effect
 * with `endNote` posts its words to its holder's players when it ends, however it ends — dismissed, run out or removed;
 * with `onlyIfExpired`, only when it ran its whole course. One with `whileCondition` ends when its holder loses that
 * condition.
 */

const NOTE = "endNote";

/** Miles a day of travel at a Speed in feet: pf2e's travel table, 8 miles for every 10 feet. */
export function milesPerDay(speed) {
    return Math.floor(((Number(speed) || 0) * 8) / 10);
}

/** A creature's land Speed, wherever this version of pf2e keeps it. */
export function landSpeed(actor) {
    const system = actor?.system ?? {};
    const value = system.movement?.speeds?.land?.value ?? system.attributes?.speed?.total ?? system.attributes?.speed?.value;
    return Number(value) || 0;
}

export async function journeyPace(rider, context) {
    const from = context.originActor;
    if (!from) return;
    const travellers = [from, ...(context.targets ?? []).map((token) => token?.actor ?? token)].filter((actor) => actor?.uuid);
    const speed = Math.min(...[...new Set(travellers)].map(landSpeed).filter((s) => s > 0));
    if (!Number.isFinite(speed)) return;
    const days = Number(rider.apply.days) || 3;
    const hourly = milesPerDay(speed) * days;
    const hours = Number(rider.apply.hours) || 8;
    await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: from }),
        whisper: playersOf(from),
        flavor: context.item?.name ?? t("Journey.Title"),
        content: `<p>${t("Journey.Pace", { speed, hourly, days, total: hourly * hours, hours })}</p>`,
    });
}

/** Has an effect run its whole duration by this world time? */
export function ranOut(effect, now) {
    const d = effect.system?.duration ?? {};
    const seconds = (Number(d.value) || 0) * ({ rounds: 6, minutes: 60, hours: 3600, days: 86400 }[d.unit] ?? 0);
    return seconds > 0 && now >= (Number(effect.system?.start?.value) || 0) + seconds;
}

/** Every effect, on any actor in the world or on this scene, tied by `withEffect` to that actor's effect slug. */
export function tiedTo(effects, actorUuid, slug) {
    return effects.filter((e) => e.flags?.[LIB_ID]?.withEffect?.actorUuid === actorUuid && e.flags[LIB_ID].withEffect.slug === slug);
}

async function endWithEffect(actorUuid, slug) {
    const actors = new Set([...game.actors, ...(canvas?.scene?.tokens ?? []).map((t) => t.actor).filter(Boolean)]);
    for (const actor of actors) {
        const ids = tiedTo(actor.itemTypes?.effect ?? [], actorUuid, slug).map((e) => e.id);
        if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids).catch(() => null);
    }
}

export const Journey = {
    registerHooks() {
        // `whileCondition`: it ends when its holder loses that condition — *Dreaming Potential* ends when the sleeper wakes.
        Hooks.on("deleteItem", async (item) => {
            if (game.users?.activeGM?.id !== game.user?.id || item.type !== "condition" || !item.actor) return;
            const ids = item.actor.itemTypes.effect.filter((e) => e.flags?.[LIB_ID]?.whileCondition === item.slug).map((e) => e.id);
            if (ids.length) await item.actor.deleteEmbeddedDocuments("Item", ids).catch(() => null);
        });
        // `withEffect` (1.8.0): it ends when the creature it names no longer carries an effect of that slug — *Shared
        // Overdrive*'s Overdrive Ally ends with its inventor's Overdrive.
        Hooks.on("deleteItem", async (item) => {
            if (game.users?.activeGM?.id !== game.user?.id || item.type !== "effect" || !item.slug || !item.actor) return;
            if (item.actor.itemTypes.effect.some((e) => e.slug === item.slug)) return;
            await endWithEffect(item.actor.uuid, item.slug);
        });
        Hooks.on("deleteItem", async (item) => {
            if (game.users?.activeGM?.id !== game.user?.id) return;
            const note = item.flags?.[LIB_ID]?.[NOTE];
            if (!note || !item.actor) return;
            // `onlyIfExpired`: only when it ran its course — *Dreaming Potential*'s "if it sleeps the full 8 hours".
            if (item.flags[LIB_ID].onlyIfExpired && !ranOut(item, game.time.worldTime)) return;
            await ChatMessage.create({
                speaker: ChatMessage.getSpeaker({ actor: item.actor }),
                whisper: playersOf(item.actor),
                flavor: item.name,
                content: `<p>${foundry.utils.escapeHTML(game.i18n.localize(note))}</p>`,
            });
        });
    },
};
