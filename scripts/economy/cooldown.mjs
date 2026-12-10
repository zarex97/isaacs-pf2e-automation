import { CastPipeline, DOORS } from "../cast-pipeline.mjs";
import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";

/**
 * **Cooldowns** (CONTEXT.md): a use refused while an effect the `cooldown` rider left names it — *Overdrive*'s minute
 * after it ends, its 1d4 rounds after a critical failure. The effect ends on its own clock; this stage only reads it.
 */

/** The running cooldown that refuses this item, or null. Pure enough to test: an actor and an item are all it reads. */
export function cooldownFor(actor, item) {
    const slug = item?.slug;
    if (!actor || !slug) return null;
    return (actor.itemTypes?.effect ?? []).find((effect) => effect.flags?.[LIB_ID]?.cooldown?.refuses?.includes(slug) && !effect.isExpired) ?? null;
}

export const Cooldown = {
    register() {
        CastPipeline.before("a cooldown running", 2, (item) => {
            const running = cooldownFor(item?.actor, item);
            if (!running) return true;
            ui.notifications?.warn(t("Cooldown.Refused", { actor: item.actor.name, name: item.name, effect: running.name }));
            return false;
        }, { doors: DOORS });
    },
};
