import { t } from "../i18n.mjs";
import { DamageBus } from "../lib/damage-bus.mjs";

/**
 * Immunity to healing, kept (1.8.0). A construct companion: "Because the construct isn't a living creature, effects that heal
 * living creatures can't help it recover Hit Points." pf2e gives the construct immunity to healing and vitality, then applies
 * every healing with its immunities skipped (`applyDamageFromMessage` passes `skipIWR` for a negative multiplier), so a Heal
 * restores it all the same.
 *
 * Healing received by a creature pf2e lists as immune to healing is refused. Repair, and anything else that restores an
 * object's or a construct's Hit Points, writes them directly and never comes through here.
 */

/** Whether an amount applied is healing a creature immune to it. Pure. */
export function refusesHealing({ amount, immunities = [] }) {
    return typeof amount === "number" && amount < 0 && immunities.includes("healing");
}

const amountOf = (damage) => (typeof damage === "number" ? damage : typeof damage?.total === "number" && damage.kinds?.has?.("healing") ? -Math.abs(damage.total) : null);

export const HealingImmunity = {
    register() {
        DamageBus.before("no healing for a creature immune to it", 3, (actor, params) => {
            const immunities = (actor?.system?.attributes?.immunities ?? []).map((immunity) => immunity.type);
            if (!refusesHealing({ amount: amountOf(params?.damage), immunities })) return;
            ui.notifications?.info(t("HealingImmunity.Refused", { actor: actor.name }));
            params.damage = 0;
        });
    },
};
