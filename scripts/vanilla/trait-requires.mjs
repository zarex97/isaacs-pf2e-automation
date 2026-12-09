import { CastPipeline } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";
import { t } from "../i18n.mjs";

/**
 * What an ability of some trait needs of its holder, said on an item the holder owns (`traitRequires`, since 1.8.0).
 * *The unstable trait*: "To take an unstable action, you must be using your innovation (for example, wearing an
 * armor innovation or wielding a weapon innovation)." The inventor's `innovation` feature carries
 * `{ trait: "unstable", itemInUse: "flags.pf2e.innovationId" }`: an unstable use is refused unless the item whose id
 * sits at that path on the holder is worn or held. A holder with no such item — a construct innovation — is not
 * refused here; its own requirement is the construct's (Command).
 */

/** The first requirement a use fails, as `{ spec, item }`, or null. Reads only the actor and its items. */
export function unmetRequirement(actor, used) {
    const traits = used?.system?.traits?.value ?? [];
    for (const owned of actor?.items ?? []) {
        const specs = configOf(owned, "traitRequires");
        for (const spec of Array.isArray(specs) ? specs : []) {
            if (!traits.includes(spec.trait) || !spec.itemInUse) continue;
            const id = foundry.utils.getProperty(actor, spec.itemInUse);
            if (!id) continue;
            const item = actor.items.get(id);
            if (!item?.isEquipped) return { spec, item };
        }
    }
    return null;
}

export const TraitRequires = {
    register() {
        CastPipeline.before("what a trait needs of its holder", 5, (item) => {
            const unmet = item?.actor ? unmetRequirement(item.actor, item) : null;
            if (!unmet) return true;
            ui.notifications?.warn(t("TraitRequires.NotInUse", { actor: item.actor.name, name: item.name, item: unmet.item?.name ?? "" }));
            return false;
        }, { doors: ["action", "feat"] });
    },
};
