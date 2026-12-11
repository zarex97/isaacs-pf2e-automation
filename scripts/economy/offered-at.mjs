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

/**
 * Whether an item could be used now, asked before it is offered (1.9.0): an offer that the use would refuse is not made.
 * `(actor, item)` → false to withhold it; a throw counts as no objection. *Effortless Concentration* with no spell to
 * Sustain offers nothing.
 */
const conditions = [];

/** Every registered condition's answer for this item. */
export function mayOffer(actor, item) {
    return conditions.every((fn) => {
        try { return fn(actor, item) !== false; } catch { return true; }
    });
}

/** Offers already made, by turn and item: pf2e's start-of-turn hook can fire more than once for one turn. */
const offered = new Set();

/**
 * Offer the actor's items whose trigger this is, each once per `key`; a taken one is used as from the sheet. Other
 * triggers than the turn's start are named by whoever sees them happen — `mortar-launch` by the light mortar's Launch
 * (*Recoiling Relocation*'s "Trigger You Launch your light mortar").
 */
export async function offer(actor, trigger, key) {
    if (!actor || answererOf(actor)?.id !== game.user.id) return;
    for (const item of actor.items.filter((owned) => configOf(owned, "offeredAt") === trigger)) {
        const once = `${key}:${item.uuid}`;
        if (offered.has(once) || !mayOffer(actor, item)) continue;
        offered.add(once);
        const take = await foundry.applications.api.DialogV2.confirm({
            window: { title: item.name },
            content: `<p>${t(trigger === "turn-start" ? "OfferedAt.TurnStart" : "OfferedAt.Trigger", { actor: actor.name, item: item.name })}</p>`,
            rejectClose: false,
        });
        // A spell is cast, through its entry (1.9.0) — *Patron's Puppet*'s "Trigger Your turn begins".
        if (take && item.type === "spell") await item.spellcasting?.cast(item, { message: true });
        else if (take) await game.pf2e.rollItemMacro(item.uuid);
    }
}

export const OfferedAt = {
    registerCondition(fn) {
        conditions.push(fn);
    },
    registerHooks() {
        Hooks.on("pf2e.startTurn", async (combatant) => {
            const combat = combatant?.parent;
            await offer(combatant?.actor, "turn-start", `${combat?.id}:${combat?.round}:${combat?.turn}`);
        });
    },
};
