/**
 * A subtle cast (1.9.0). *Conceal Spell*: the spell "gains the subtle trait, hiding the shining runes, sparks of magic, and
 * other manifestations that would usually give away your spellcasting". Player Core: a subtle spell's "manifestations are
 * not observable". pf2e posts the card for everyone. Here a spell's card that carries the subtle trait is whispered to the
 * caster's owners and the GMs, so no other player sees a spell was cast; anything that answers a seen cast (a Counterspell
 * offer) reads the same trait.
 */
export function isSubtleCast(traits) {
    return Array.isArray(traits) && traits.includes("subtle");
}

export const Subtle = {
    registerHooks() {
        Hooks.on("preCreateChatMessage", (message) => {
            if (message.flags?.pf2e?.origin?.type !== "spell" || message.whisper?.length) return;
            const item = message.item;
            if (!isSubtleCast(item?.system?.traits?.value)) return;
            const actor = item.actor;
            const owners = game.users.filter((u) => u.isGM || actor?.testUserPermission?.(u, "OWNER")).map((u) => u.id);
            message.updateSource({ whisper: owners });
        });
    },
};
