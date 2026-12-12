import { LIB_ID } from "../id.mjs";
import { Sustain } from "./sustain.mjs";

/**
 * Damage that Sustains a spell (1.9.0). *Blood in the Water*: "If you deal slashing damage to the target while the spell is
 * active, you automatically Sustain this Spell." A rider effect with `sustainedByDamage: { type }` names the damage type:
 * a damage roll by the effect's caster, against its holder, carrying that type uses the caster's Sustain action for the
 * spell at no action — its repeat and all, and counted as that round's Sustain.
 */
export const FLAG = "sustainedByDamage";

/** Does a damage roll's context carry the type? Pure over its roll options. */
export function dealsType(options, type) {
    return (options ?? []).some((option) => option === `item:damage:type:${type}` || option === `damage:type:${type}`);
}

const isGM = () => game.users?.activeGM?.id === game.user?.id;

export const SustainOnDamage = {
    registerHooks() {
        Hooks.on("createChatMessage", async (message) => {
            const context = message.flags?.pf2e?.context;
            if (!isGM() || context?.type !== "damage-roll") return;
            const caster = message.actor;
            const holder = context.target?.actor ? fromUuidSync(context.target.actor) : null;
            if (!caster || !holder) return;
            for (const effect of holder.itemTypes?.effect ?? []) {
                const spec = effect.flags?.[LIB_ID]?.[FLAG];
                if (!spec?.type || !dealsType(context.options, spec.type)) continue;
                const origin = effect.origin ?? (effect.system?.context?.origin?.actor ? fromUuidSync(effect.system.context.origin.actor) : null);
                if (origin && origin !== caster && origin.id !== caster.id) continue;
                const action = caster.items.find((item) => {
                    const sustain = item.flags?.[LIB_ID]?.sustain;
                    return sustain?.spellUuid && fromUuidSync(sustain.spellUuid)?.slug === effect.slug;
                });
                if (action) await Sustain.apply({ apply: { type: "sustain" } }, { item: action, actor: caster, notes: [] });
            }
        });
    },
};
