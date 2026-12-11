import { configOf } from "../lib/config-of.mjs";
import { ItemPreparation } from "../lib/item-preparation.mjs";

/**
 * AC on the unarmored proficiency (`unarmoredProficiency`, 1.9.0). *Mystic Armor*: "While wearing mystic armor, you use
 * your unarmored proficiency to calculate your AC." pf2e reads the proficiency from the worn armor's category, so while
 * an effect with this key is on the wearer its worn armor is prepared as unarmored: the proficiency follows, and the
 * armor's item bonus to AC and the spell's are two of one type, of which pf2e keeps the higher.
 */

/** Whether the actor carries an effect that keeps its AC on the unarmored proficiency. */
export function onUnarmored(actor) {
    return (actor?.itemTypes?.effect ?? []).some((effect) => configOf(effect, "unarmoredProficiency") === true);
}

function prepare(item) {
    if (item.type !== "armor" || !item.isWorn || item.system.category === "unarmored") return;
    if (onUnarmored(item.actor)) item.system.category = "unarmored";
}

export const UnarmoredProficiency = {
    register() {
        ItemPreparation.after("AC on the unarmored proficiency", 20, prepare);
    },
};
