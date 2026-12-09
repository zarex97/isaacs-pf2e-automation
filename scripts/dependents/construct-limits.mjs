import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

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

export const ConstructLimits = {
    register() {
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
