import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { askOwner } from "./would-take-damage.mjs";

/**
 * Calling a soul back (`raisesDead`, 1.9.0). *Raise Dead*: "The creature must have died within the past 3 days. If
 * Pharasma has decided that the creature's time has come (at the GM's discretion), or if the creature doesn't wish to
 * return to life, this spell automatically fails … but the cost isn't consumed in the casting. If the spell is
 * successful, the creature returns to life with 1 Hit Point, no spells prepared or spell slots available, no points in
 * any pools or any other daily resources." Cost: "diamonds worth a total value of the target's level (minimum 1) × 200
 * gp", doubling at each heightened rank.
 *
 * `raisesDead: { withinDays, costPerLevel: { <from rank>: gp } }` on the spell. Before it is cast, the one target must be
 * dead — and dead no longer than `withinDays` of world time, as recorded when it died — and the caster must hold coins
 * worth the cost. The GM is asked whether its time has come, and its owner whether it wishes to return; either refusal
 * fails the spell (it is cast, nothing comes back, nothing is paid — `raise-dead-refused` marks the target for the
 * spell's riders to skip). Agreed, the cost is paid and the creature's daily resources are emptied before it returns.
 */

const DIED = "diedAt";
const REFUSED = "raise-dead-refused";

/** Is the actor dead: the dead mark, an NPC at 0 Hit Points, or a character at its dying maximum. */
export function isDead(actor) {
    if (!actor) return false;
    if (actor.statuses?.has?.("dead")) return true;
    const hp = actor.hitPoints?.value ?? actor.system?.attributes?.hp?.value ?? 1;
    if (actor.type === "character") {
        const dying = actor.system?.attributes?.dying;
        return hp <= 0 && Number(dying?.value) >= Number(dying?.max ?? 4);
    }
    return hp <= 0;
}

/** The cost in gold for a target of this level at this rank: level (minimum 1) × the rank's price per level. Pure. */
export function raiseCost(spec, level, rank) {
    const table = spec?.costPerLevel ?? {};
    const ranks = Object.keys(table).map(Number).filter((r) => r <= rank).sort((a, b) => b - a);
    return Math.max(1, Number(level) || 0) * (ranks.length ? Number(table[ranks[0]]) : 0);
}

/** Copper pieces the actor carries in coins. */
function coppersOf(actor) {
    return Number(actor?.inventory?.coins?.copperValue ?? 0);
}

/** Every daily resource emptied: spell slots and prepared spells, Focus Points, innate uses, frequencies. */
async function emptyResources(actor) {
    const updates = [];
    for (const entry of actor.itemTypes.spellcastingEntry ?? []) {
        const slots = foundry.utils.deepClone(entry.system?.slots ?? {});
        for (const slot of Object.values(slots)) {
            if (!slot) continue;
            slot.value = 0;
            slot.prepared = (slot.prepared ?? []).map(() => ({ id: null, expended: true }));
        }
        updates.push({ _id: entry.id, "system.slots": slots });
    }
    for (const item of actor.items.filter((i) => i.system?.frequency?.max)) updates.push({ _id: item.id, "system.frequency.value": 0 });
    for (const spell of actor.itemTypes.spell.filter((s) => s.system?.location?.uses?.max)) updates.push({ _id: spell.id, "system.location.uses.value": 0 });
    if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
    if (actor.system?.resources?.focus) await actor.update({ "system.resources.focus.value": 0 });
}

async function stage(spell, options) {
    const spec = configOf(spell, "raisesDead");
    if (!spec) return true;
    const caster = spell.actor;
    const target = [...(game.user?.targets ?? [])][0];
    const dead = target?.actor;
    const say = (key, data) => ui.notifications.warn(t(key, { name: dead?.name ?? "", ...data }));
    if (!dead || !isDead(dead)) return say("RaiseDead.NotDead"), false;
    const died = Number(dead.getFlag(LIB_ID, DIED));
    const days = Number(spec.withinDays) || 3;
    if (Number.isFinite(died) && game.time.worldTime - died > days * 86400) return say("RaiseDead.TooLong", { days }), false;
    const rank = Number(options?.rank) || Number(spell.rank) || 1;
    const gp = raiseCost(spec, dead.level, rank);
    if (coppersOf(caster) < gp * 100) return say("RaiseDead.Cost", { gp, caster: caster.name }), false;
    // "If Pharasma has decided that the creature's time has come … or if the creature doesn't wish to return."
    const gm = await foundry.applications.api.DialogV2.confirm({ window: { title: spell.name }, content: `<p>${t("RaiseDead.AskGm", { name: dead.name })}</p>`, rejectClose: false });
    const willing = gm ? await askOwner(dead, { actorName: dead.name, itemName: spell.name, choices: ["return"], labels: { return: t("RaiseDead.Return") }, declineLabel: t("RaiseDead.Stay"), question: t("RaiseDead.AskSoul", { name: dead.name, caster: caster.name }) }) : null;
    if (!gm || willing !== "return") {
        await dead.createEmbeddedDocuments("Item", [{ type: "effect", name: t("RaiseDead.Refused", { name: spell.name }), system: { slug: REFUSED, duration: { value: 1, unit: "rounds", expiry: "turn-start", sustained: false }, rules: [] } }]);
        await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: caster }), content: `<p>${t("RaiseDead.Fails", { name: dead.name, spell: spell.name })}</p>` });
        setTimeout(() => dead.itemTypes.effect.filter((e) => e.slug === REFUSED).forEach((e) => e.delete().catch(() => {})), 15_000);
        return true;
    }
    await caster.inventory.removeCoins({ gp }, { byValue: true });
    await emptyResources(dead);
    await dead.unsetFlag(LIB_ID, DIED);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: caster }), content: `<p>${t("RaiseDead.Paid", { gp, name: dead.name })}</p>` });
    return true;
}

export const RaiseDead = {
    register() {
        // After area targeting (10), so the target is the one confirmed; before the frequency (50).
        CastPipeline.before("a soul called back", 13, stage);
    },
    registerHooks() {
        // When it died, for "within the past 3 days": set as it becomes dead, cleared as it lives again.
        // Dying and the dead mark arrive as a condition item and a status effect, not as an actor update.
        const record = async (actor) => {
            if (!actor || game.users?.activeGM?.id !== game.user?.id) return;
            const recorded = actor.getFlag?.(LIB_ID, DIED);
            if (isDead(actor) && recorded === undefined) await actor.setFlag(LIB_ID, DIED, game.time.worldTime);
            else if (!isDead(actor) && recorded !== undefined && (actor.hitPoints?.value ?? 0) > 0) await actor.unsetFlag(LIB_ID, DIED);
        };
        Hooks.on("updateActor", (actor) => void record(actor));
        for (const hook of ["createItem", "updateItem", "deleteItem"]) Hooks.on(hook, (item) => { if (item.type === "condition") void record(item.parent); });
        for (const hook of ["createActiveEffect", "deleteActiveEffect"]) Hooks.on(hook, (effect) => void record(effect.parent));
    },
};
