import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * What a construct companion cannot do (1.8.0). "Construct companions can't use abilities that require greater
 * Intelligence, such as Coerce or Decipher Writing, even if trained in the appropriate skill, unless they have an ability
 * that allows it." And: "the only item bonuses they can benefit from are to Speed."
 *
 * A construct's check for one of those actions is refused — unless its modifications include *Miracle Gears*, which raises
 * its Intelligence for exactly this. Every other check it rolls loses its item bonuses (Speed is not a check, so an item
 * bonus to it stands).
 */

/** The actions that need more Intelligence than a construct has. */
export const NEEDS_INTELLIGENCE = ["coerce", "decipher-writing"];

const isConstruct = (actor) => actor?.flags?.[LIB_ID]?.dependent?.kind === "construct";
const modificationsOf = (actor) => Object.values(actor?.flags?.[LIB_ID]?.dependent?.slots ?? {});

/** Whether a construct may roll a check with these options. Pure. */
export function constructMayRoll(options, modifications = []) {
    if (modifications.includes("miracle-gears")) return true;
    const all = [...(options ?? [])];
    return !NEEDS_INTELLIGENCE.some((slug) => all.includes(`action:${slug}`));
}

const SIZES = ["tiny", "sm", "med", "lg", "huge", "grg"];

/** *Construct companion*: "You or an ally can ride your construct companion as long as your construct companion is at least
 * one size larger than the rider." Pure. */
export function mayRide(riderSize, mountSize) {
    return SIZES.indexOf(mountSize) > SIZES.indexOf(riderSize);
}

export const ConstructLimits = {
    register() {
        // pf2e's Mount, used with a construct targeted.
        CastPipeline.before("a construct is ridden only by something smaller", 3, async (item) => {
            if (item?.slug !== "mount") return true;
            const rider = item.actor;
            const mount = [...(game.user?.targets ?? [])][0]?.actor;
            if (!isConstruct(mount) || !rider) return true;
            const riderSize = rider.system?.traits?.size?.value ?? "med";
            const mountSize = mount.system?.traits?.size?.value ?? "med";
            if (mayRide(riderSize, mountSize)) return true;
            ui.notifications?.warn(t("ConstructLimits.TooSmall", { name: mount.name, rider: rider.name }));
            return false;
        }, { doors: ["action"] });
        CheckPipeline.gate("a construct cannot use what needs greater Intelligence", 20, (check, context) => {
            const actor = context?.actor ?? check?.actor;
            if (!isConstruct(actor)) return true;
            if (constructMayRoll(context?.options, modificationsOf(actor))) return true;
            ui.notifications?.warn(t("ConstructLimits.Intelligence", { name: actor.name }));
            return false;
        });
        CheckPipeline.before("a construct takes no item bonus", 30, (check, context) => {
            const actor = context?.actor ?? check?.actor;
            if (!isConstruct(actor) || typeof check?.delete !== "function") return;
            for (const modifier of (check.modifiers ?? []).filter((m) => m.type === "item" && m.modifier > 0)) check.delete(modifier);
        });
    },
};
