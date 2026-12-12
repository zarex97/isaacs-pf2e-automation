import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { DamageBus } from "../lib/damage-bus.mjs";

/**
 * A portent read in a fall (`portent`, 1.9.0). *Portents of the Haruspex*: "Trigger A creature within 30 feet is reduced to
 * 0 Hit Points in a way that doesn't destroy their body. … Roll 1d12 to determine the damage type favored by your
 * prediction. [table] The next time before the end of your next turn that you or your allies deals that damage type to an
 * enemy, that enemy has weakness equal to your level against that damage."
 *
 * `portent: { within, table: { <d12 face>: <damage type> } }` on the reaction. A creature dropping to 0 Hit Points offers it
 * to each holder within `within` feet (`offeredAt: "creature-drops"`). Used, a d12 rolls and the card names the type; the
 * holder carries the portent until the end of its next turn; the first damage of that type the holder or an ally deals an
 * enemy takes the holder's level more, on that enemy alone, and the portent is spent.
 */

const FLAG = "portent";

/** The damage type a d12 face names on the table. Pure. */
export function portentType(table, face) {
    return table?.[String(face)] ?? null;
}

const allies = (a, b) => a === b || (typeof a?.isAllyOf === "function" ? a.isAllyOf(b) : a?.alliance && a.alliance === b?.alliance);

async function offerAround(dropped) {
    const token = dropped.getActiveTokens?.(true, false)?.[0];
    if (!token) return;
    const { offer } = await import("../economy/offered-at.mjs");
    for (const holder of game.actors.filter((a) => a.items?.some?.((i) => configOf(i, "offeredAt") === "creature-drops"))) {
        const own = holder.getActiveTokens?.(true, false)?.[0];
        if (!own || own.document.parent !== token.document.parent || holder === dropped) continue;
        const within = Math.max(...holder.items.filter((i) => configOf(i, "offeredAt") === "creature-drops").map((i) => Number(configOf(i, "offeredWithin")) || 30));
        if (own.distanceTo(token) > within) continue;
        await offer(holder, "creature-drops", `drop:${dropped.uuid}:${foundry.utils.randomID()}`, { target: token.document });
    }
}

async function read(_cast, item) {
    const spec = configOf(item, "portent");
    const actor = item?.actor;
    if (!spec || !actor) return;
    const roll = await new Roll("1d12").evaluate();
    const type = portentType(spec.table, roll.total);
    if (!type) return;
    const label = game.i18n.localize(CONFIG.PF2E?.damageTypes?.[type] ?? type);
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: t("Portent.Roll", { name: item.name, type: label }) });
    await actor.itemTypes.effect.filter((e) => e.flags?.[LIB_ID]?.[FLAG]).reduce((p, e) => p.then(() => e.delete()), Promise.resolve());
    await actor.createEmbeddedDocuments("Item", [{
        type: "effect", name: t("Portent.Effect", { name: item.name, type: label }), img: item.img,
        system: { duration: { value: 1, unit: "rounds", expiry: "turn-end", sustained: false }, tokenIcon: { show: true }, rules: [] },
        flags: { [LIB_ID]: { [FLAG]: { type, level: Number(actor.level) || 0 } } },
    }]);
}

export const Portents = {
    register() {
        CastPipeline.after("a portent read", 42, read, { doors: ["action", "feat"] });
        // "That enemy has weakness equal to your level against that damage": the first such blow, then spent.
        DamageBus.before("a portent's favored damage", 20, (target, params) => {
            const attacker = params?.item?.actor;
            const types = (params?.damage?.instances ?? []).map((instance) => instance.type);
            if (!attacker || !types.length || !canvas?.scene) return;
            const holders = new Set([attacker, ...canvas.scene.tokens.map((tk) => tk.actor).filter(Boolean)]);
            for (const holder of holders) {
                const effect = holder.itemTypes?.effect?.find((e) => e.flags?.[LIB_ID]?.[FLAG]);
                const spec = effect?.flags?.[LIB_ID]?.[FLAG];
                if (!spec || !types.includes(spec.type) || !allies(holder, attacker) || allies(holder, target)) continue;
                params.damage = params.damage.alter(1, spec.level);
                void effect.delete().catch(() => {});
                void ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: holder }), content: `<p>${t("Portent.Struck", { target: target.name, value: spec.level, type: spec.type })}</p>` });
                return;
            }
        });
        DamageBus.after("a fall that offers a portent", 92, async (actor, _params, hpBefore) => {
            if (game.users?.activeGM?.id !== game.user?.id) return;
            if (Number(hpBefore?.value ?? hpBefore) > 0 && (actor.hitPoints?.value ?? 1) <= 0) await offerAround(actor);
        });
    },
};
