import { configOf } from "../lib/config-of.mjs";
import { DamageBus } from "../lib/damage-bus.mjs";

/**
 * `avoidsDamageOnSave: true` (1.9.0) — *Damage Avoidance*: "Choose one type of save. Your familiar takes no damage when it
 * rolls a success on that type of save; this doesn't prevent effects other than damage."
 *
 * The save chosen is the item's own `ChoiceSet` answer (`save`). Damage reaches a creature by many roads after its save —
 * a rider's basic save, a card's apply button — and none carries the outcome, so the creature's last save is remembered as
 * it is posted: a success of the chosen type empties the next damage it takes, once, within a short while. Only the
 * damage: what else the save brings still lands.
 */

const WINDOW_MS = 60_000;
const lastSave = new Map();

/** The chosen save of an ability, or null. */
function chosenSave(actor) {
    for (const item of actor?.items ?? []) {
        if (configOf(item, "avoidsDamageOnSave") !== true) continue;
        const rule = (item.system?.rules ?? []).find((r) => r.key === "ChoiceSet");
        const answer = rule?.selection ?? item.flags?.pf2e?.rulesSelections?.[rule?.flag ?? "save"];
        if (answer) return answer;
    }
    return null;
}

/** Whether a remembered save spares the damage. Pure. */
export function spares(record, chosen, now) {
    return !!record && !!chosen && record.statistic === chosen && ["success", "criticalSuccess"].includes(record.outcome)
        && now - record.at <= WINDOW_MS;
}

export const DamageAvoidance = {
    register() {
        DamageBus.before("a success that avoids damage", 24, (actor, params) => {
            const record = lastSave.get(actor?.id);
            if (!spares(record, chosenSave(actor), Date.now())) return;
            lastSave.delete(actor.id);
            params.damage = typeof params.damage === "number" ? 0 : params.damage.alter(0, 0);
        });
    },
    registerHooks() {
        Hooks.on("createChatMessage", (message) => {
            const context = message.flags?.pf2e?.context;
            const actor = message.actor;
            if (context?.type !== "saving-throw" || !actor || !chosenSave(actor)) return;
            const statistic = ["fortitude", "reflex", "will"].find((s) => (context.domains ?? []).includes(s));
            if (statistic) lastSave.set(actor.id, { statistic, outcome: context.outcome, at: Date.now() });
        });
        // Damage taken spends the memory, whether or not it was spared.
        Hooks.on("updateActor", (actor, changed) => {
            if (changed?.system?.attributes?.hp !== undefined && lastSave.has(actor.id) && Date.now() - lastSave.get(actor.id).at > 2000) lastSave.delete(actor.id);
        });
    },
};
