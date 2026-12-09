import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * A free action whose trigger is the start of its holder's turn, offered then (1.8.0). *Clockwork Celerity*, *Siege
 * Celerity*: "Trigger Your turn begins." pf2e lists the action and nothing reminds anyone. `offeredAt: "turn-start"` asks
 * the creature's owner — a player online who owns it, else the GM — as its turn starts; taken, it is used as from the
 * sheet, so every refusal of a use stands (an unstable action in Lockout) and its riders follow.
 */

/** The user who answers for an actor: an active non-GM owner, else the active GM. */
export function answererOf(actor) {
    const players = game.users.filter((user) => user.active && !user.isGM && actor.testUserPermission(user, "OWNER"));
    return players[0] ?? game.users.activeGM ?? null;
}

/** Offers already made, by turn and item: pf2e's start-of-turn hook can fire more than once for one turn. */
const offered = new Set();

export const OfferedAt = {
    registerHooks() {
        Hooks.on("pf2e.startTurn", async (combatant) => {
            const actor = combatant?.actor;
            if (!actor || answererOf(actor)?.id !== game.user.id) return;
            const combat = combatant.parent;
            for (const item of actor.items.filter((owned) => configOf(owned, "offeredAt") === "turn-start")) {
                const key = `${combat?.id}:${combat?.round}:${combat?.turn}:${item.uuid}`;
                if (offered.has(key)) continue;
                offered.add(key);
                const take = await foundry.applications.api.DialogV2.confirm({
                    window: { title: item.name },
                    content: `<p>${t("OfferedAt.TurnStart", { actor: actor.name, item: item.name })}</p>`,
                    rejectClose: false,
                });
                if (take) await game.pf2e.rollItemMacro(item.uuid);
            }
        });
    },
};
