import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { reactionSpent, spendReaction } from "../vanilla/would-take-damage.mjs";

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

/** An item used as a reaction: an action or feat of that type, or a spell cast as one. Pure. */
export function isReaction(item) {
    return item?.system?.actionType?.value === "reaction" || item?.system?.time?.value === "reaction";
}

const allies = (a, b) => (typeof a?.isAllyOf === "function" ? a.isAllyOf(b) : a?.alliance && a.alliance === b?.alliance);

/** Offers already made, by turn and item: pf2e's start-of-turn hook can fire more than once for one turn. */
const offered = new Set();

/**
 * Offer the actor's items whose trigger this is, each once per `key`; a taken one is used as from the sheet. Other
 * triggers than the turn's start are named by whoever sees them happen — `mortar-launch` by the light mortar's Launch
 * (*Recoiling Relocation*'s "Trigger You Launch your light mortar").
 */
export async function offer(actor, trigger, key, { target = null } = {}) {
    let taken = 0;
    if (!actor || answererOf(actor)?.id !== game.user.id) return taken;
    for (const item of actor.items.filter((owned) => configOf(owned, "offeredAt") === trigger)) {
        const once = `${key}:${item.uuid}`;
        if (offered.has(once) || !mayOffer(actor, item)) continue;
        // A reaction offered only while the holder has one; taken, it is spent until its next turn.
        if (isReaction(item) && reactionSpent(actor)) continue;
        offered.add(once);
        const take = await foundry.applications.api.DialogV2.confirm({
            window: { title: item.name },
            content: `<p>${t(trigger === "turn-start" ? "OfferedAt.TurnStart" : trigger === "ally-reaction" ? "OfferedAt.AllyReaction" : trigger === "ally-moves-near" ? "OfferedAt.AllyMovesNear" : trigger === "creature-falls" ? "OfferedAt.CreatureFalls" : trigger === "creature-drops" ? "OfferedAt.CreatureDrops" : "OfferedAt.Trigger", { actor: actor.name, item: item.name, ally: target?.name ?? "" })}</p>`,
            rejectClose: false,
        });
        // A spell is cast, through its entry (1.9.0) — *Patron's Puppet*'s "Trigger Your turn begins".
        if (take && isReaction(item)) await spendReaction(actor);
        // Aimed at the creature the trigger names — *Return the Favor*'s triggering ally.
        if (take && target?.object) {
            for (const token of [...game.user.targets]) token.setTarget(false, { releaseOthers: false });
            target.object.setTarget(true, { user: game.user, releaseOthers: true });
        }
        if (take && item.type === "spell") await item.spellcasting?.cast(item, { message: true });
        else if (take) await game.pf2e.rollItemMacro(item.uuid);
        if (take) taken += 1;
    }
    // How many were taken (1.9.0): a trigger that waits on the answer — *Gentle Landing*'s fall.
    return taken;
}

export const OfferedAt = {
    registerCondition(fn) {
        conditions.push(fn);
    },
    registerHooks() {
        // `"ally-reaction"` (1.9.0): in an encounter, an ally's reaction puts an effect on the holder — *Return the Favor*:
        // "Trigger An ally uses a reaction to grant you a beneficial effect during a combat encounter."
        Hooks.on("createItem", async (effect) => {
            const actor = effect.parent;
            if (effect.type !== "effect" || !actor || !game.combat?.started || !game.combat.combatants.some((c) => c.actor === actor)) return;
            const context = effect.system?.context?.origin ?? {};
            const origin = context.actor ? fromUuidSync(context.actor) : null;
            const source = context.item ? fromUuidSync(context.item) : null;
            if (!origin || origin === actor || !isReaction(source) || !allies(origin, actor)) return;
            await offer(actor, "ally-reaction", `${effect.uuid}`, { target: origin.getActiveTokens?.(true, true)?.[0] ?? null });
        });
        Hooks.on("pf2e.startTurn", async (combatant) => {
            const combat = combatant?.parent;
            await offer(combatant?.actor, "turn-start", `${combat?.id}:${combat?.round}:${combat?.turn}`);
        });
    },
};
