import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";

/**
 * Lore lent for a while (apply type `share-lore`, 1.9.0). *Share Lore*: "Choose one Lore skill in which you're trained.
 * The targets become trained in that Lore skill for the duration of the spell." The cast's `castChoice` fields with
 * `options: "own-lores"` ask for the caster's trained Lores; each target gets an effect for the rank's duration
 * (`durations: { <from rank>: { value, unit } }`) and, while it lasts, each chosen Lore at trained — a Lore it lacks is
 * made, one it holds untrained is raised — put back as it was when the effect goes.
 */

const FLAG = "sharedLore";

/** A caster's Lores at trained or better, by name. Pure over the actor. */
export function trainedLores(actor) {
    return (actor?.itemTypes?.lore ?? []).filter((lore) => Number(lore.system?.proficient?.value) >= 1).map((lore) => lore.name);
}

/** The duration for a cast rank: the entry of the highest rank at or below it. Pure. */
export function durationAt(durations, rank) {
    const ranks = Object.keys(durations ?? {}).map(Number).filter((r) => r <= rank).sort((a, b) => b - a);
    return ranks.length ? durations[ranks[0]] : null;
}

export const ShareLore = {
    /** `(rider, context, chosen, rank)` — `chosen` the cast's choices, `rank` its rank. */
    async apply(rider, context, chosen, rank) {
        const actor = context.actor;
        if (!actor || actor.type !== "character") return;
        const names = (rider.apply.fields ?? ["lore", "lore2"]).map((key) => chosen[key]).filter(Boolean);
        const lores = [...new Set(names)];
        if (!lores.length) return;
        const duration = durationAt(rider.apply.durations, rank) ?? { value: 10, unit: "minutes" };
        const item = context.item;
        const [effect] = await actor.createEmbeddedDocuments("Item", [{
            type: "effect",
            name: t("ShareLore.Effect", { name: item?.name ?? "", lores: lores.join(", ") }),
            img: item?.img ?? "icons/svg/book.svg",
            system: { duration: { value: Number(duration.value) || 10, unit: duration.unit ?? "minutes", expiry: "turn-start", sustained: false }, tokenIcon: { show: true }, rules: [] },
            flags: { [LIB_ID]: { [FLAG]: { restore: [] } } },
        }]);
        if (!effect) return;
        const restore = [];
        for (const name of lores) {
            const own = actor.itemTypes.lore.find((lore) => lore.name.toLowerCase() === name.toLowerCase());
            if (!own) {
                const [made] = await actor.createEmbeddedDocuments("Item", [{ type: "lore", name, system: { proficient: { value: 1 } }, flags: { [LIB_ID]: { [FLAG]: { by: effect.id } } } }]);
                if (made) restore.push({ id: made.id, made: true });
            } else if (Number(own.system.proficient?.value) < 1) {
                restore.push({ id: own.id, rank: Number(own.system.proficient?.value) || 0 });
                await own.update({ "system.proficient.value": 1 });
            }
        }
        await effect.setFlag(LIB_ID, FLAG, { restore });
        context.created?.push(effect.id);
        context.notes.push(t("ShareLore.Note", { actor: actor.name, lores: lores.join(", ") }));
    },

    registerHooks() {
        // The effect gone — ended, expired or removed — takes the lent Lores back.
        Hooks.on("deleteItem", async (effect) => {
            const spec = effect.flags?.[LIB_ID]?.[FLAG];
            const actor = effect.parent;
            if (!spec?.restore || !actor || game.users.activeGM?.id !== game.user.id) return;
            for (const entry of spec.restore) {
                const lore = actor.items.get(entry.id);
                if (!lore) continue;
                if (entry.made) await lore.delete();
                else await lore.update({ "system.proficient.value": entry.rank });
            }
        });
    },
};
