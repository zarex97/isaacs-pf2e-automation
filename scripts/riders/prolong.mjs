import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { RiderExtensions } from "./extensions.mjs";

/**
 * A timed condition prolonged (1.9.0). *Familiar of Ongoing Misery*: "your familiar can curse a creature within 15 feet of
 * it, prolonging one negative condition of your choice affecting the creature by 1 round. This extension can be applied
 * only once to a given case of a condition. This is a curse effect. This prolongs only conditions with a timed duration …
 * and doesn't prevent conditions from being removed by other means."
 *
 * `apply: { type: "prolong", rounds, once, trait }` — the target's timed negative conditions (an effect with a duration that
 * grants one, as this module's timed conditions are made) are offered; the one chosen starts `rounds` rounds later on the
 * world's clock, so it ends that much later whatever its unit; with `once`, a case already prolonged is not offered again;
 * `trait` is added to the effect (the curse it now is). Removing it stays as it was.
 */
const DONE = "prolonged";
const POSITIVE = new Set(["quickened", "invisible", "hidden", "concealed", "undetected", "unnoticed", "observed", "friendly", "helpful", "indifferent"]);
const SECONDS = { rounds: 6, minutes: 60, hours: 3600, days: 86400 };

/** Is this effect a timed negative condition that may be prolonged? Pure over what it reads. */
export function prolongable({ durationValue, unit, grantsCondition, conditionSlug, prolonged }, once = true) {
    if (!grantsCondition || POSITIVE.has(conditionSlug)) return false;
    if (!(Number(durationValue) > 0) || !SECONDS[unit]) return false;
    return !(once && prolonged);
}

function conditionOf(effect) {
    for (const grant of Object.values(effect.flags?.pf2e?.itemGrants ?? {})) {
        const granted = effect.actor?.items?.get(grant.id);
        if (granted?.type === "condition") return granted;
    }
    return null;
}

export const Prolong = {
    register() {
        RiderExtensions.registerApplyType("prolong", async (rider, context) => {
            const actor = context.actor;
            if (!actor) return;
            const once = rider.apply.once !== false;
            // "This is a curse effect": a creature immune to the trait is left alone.
            const trait = rider.apply.trait;
            if (trait && (actor.system?.attributes?.immunities ?? []).some((i) => i.type === trait)) {
                context.notes?.push?.(t("Prolong.Immune", { name: actor.name, trait }));
                return;
            }
            const offered = actor.itemTypes.effect.filter((effect) => {
                const condition = conditionOf(effect);
                return prolongable({ durationValue: effect.system?.duration?.value, unit: effect.system?.duration?.unit, grantsCondition: !!condition, conditionSlug: condition?.slug, prolonged: !!effect.getFlag(LIB_ID, DONE) }, once);
            });
            if (!offered.length) {
                context.notes?.push?.(t("Prolong.None", { name: actor.name }));
                return;
            }
            const id = offered.length === 1 ? offered[0].id : await foundry.applications.api.DialogV2.prompt({
                window: { title: t("Prolong.Title", { name: actor.name }) },
                content: `<select name="effect">${offered.map((e) => `<option value="${e.id}">${conditionOf(e)?.name ?? e.name} (${e.name})</option>`).join("")}</select>`,
                ok: { callback: (_event, button) => button.form.elements.effect.value },
                rejectClose: false,
            });
            const effect = id ? actor.items.get(id) : null;
            if (!effect) return;
            const rounds = Number(rider.apply.rounds) || 1;
            const traits = [...new Set([...(effect._source.system?.traits?.value ?? []), ...(rider.apply.trait ? [rider.apply.trait] : [])])];
            await effect.update({
                "system.start.value": (Number(effect._source.system?.start?.value) || game.time.worldTime) + rounds * 6,
                "system.traits.value": traits,
                [`flags.${LIB_ID}.${DONE}`]: true,
            });
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: context.originActor ?? actor }), content: `<p>${t("Prolong.Done", { condition: conditionOf(effect)?.name ?? effect.name, name: actor.name, rounds })}</p>` });
        });
    },
};
