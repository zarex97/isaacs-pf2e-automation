import { CastPipeline } from "../cast-pipeline.mjs";
import { t } from "../i18n.mjs";

/**
 * What a consumable's `usage` asks before it is used (1.8.0). pf2e stores how an item is carried to be used —
 * `held-in-one-hand`, `wornshoes`, `affixed-to-a-shield` — and `ConsumablePF2e#consume` never reads it. A gadget:
 * "Gadgets take a variety of forms, some handheld, others worn, and they often take a while to put on or take off."
 *
 * Enforced on the consumable door for items carrying a trait named here — `gadget` built in — and not on every
 * consumable: a potion drunk straight from the pack is a table's habit this module does not overturn unasked.
 */

const traits = new Set(["gadget"]);

/** The reason a use's `usage` is unmet, as a lang key and its data, or null when it is met or says nothing. */
export function unmetUsage(item) {
    const usage = String(item?.system?.usage?.value ?? "");
    const equipped = item?.system?.equipped ?? {};
    const actor = item?.actor;
    if (!usage || !actor) return null;
    if (usage.startsWith("held-in-")) {
        const hands = usage === "held-in-two-hands" ? 2 : 1;
        return equipped.carryType === "held" && (Number(equipped.handsHeld) || 0) >= hands ? null : { key: hands === 2 ? "Usage.HeldTwo" : "Usage.HeldOne" };
    }
    if (usage.startsWith("worn")) return equipped.carryType === "worn" ? null : { key: "Usage.Worn" };
    if (usage === "affixed-to-a-shield") return actor.heldShield ? null : { key: "Usage.Shield" };
    if (usage === "affixed-to-armor-or-travelers-clothing" || usage === "affixed-to-armor") return actor.wornArmor ? null : { key: "Usage.Armor" };
    return null;
}

export const Usage = {
    /** Enforce `usage` on consumables with this trait too. */
    enforceTrait(trait) {
        if (typeof trait === "string" && trait) traits.add(trait);
    },

    traits() {
        return [...traits];
    },

    register() {
        CastPipeline.before("what a consumable's usage needs", 5, (item) => {
            if (!(item?.system?.traits?.value ?? []).some((trait) => traits.has(trait))) return true;
            const unmet = unmetUsage(item);
            if (!unmet) return true;
            ui.notifications?.warn(t(unmet.key, { name: item.name, actor: item.actor?.name ?? "" }));
            return false;
        }, { doors: ["consumable"] });
    },
};
