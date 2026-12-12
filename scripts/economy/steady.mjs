import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * A cast that holds through a disruption (1.9.0). *Steady Spellcasting*: "If a reaction would disrupt your spellcasting
 * action, attempt a DC 15 flat check. If you succeed, your action isn't disrupted." `steadyCasting: { dc }` on an item: before
 * one of this module's reactions disrupts a spell its holder is casting (Counterspell, Distracting Explosion), the flat check
 * rolls by itself; a success lets the cast go ahead.
 */
export function steadyDc(actor) {
    for (const item of actor?.items ?? []) {
        const spec = configOf(item, "steadyCasting");
        if (spec) return Number(spec.dc) || 15;
    }
    return null;
}

/** Roll the holder's flat check, when it has one: true when the cast is not disrupted. */
export async function resistsDisruption(actor, spell) {
    const dc = spell?.type === "spell" ? steadyDc(actor) : null;
    if (!dc) return false;
    const roll = await new Roll("1d20").evaluate();
    const held = roll.total >= dc;
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: t(held ? "Steady.Held" : "Steady.Lost", { actor: actor.name, spell: spell.name, dc }) });
    return held;
}
