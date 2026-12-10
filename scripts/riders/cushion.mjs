import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { flagOf } from "../lib/flags.mjs";
import { Encasement, FLAG as ENCASED } from "./encasement.mjs";

/**
 * A fall caught by something worn (1.8.0). *Impact Foam Chassis*: "it Activates automatically whenever you fall at least 10
 * feet … decreases the falling damage by up to the listed amount, taking damage equal to the amount of falling damage the
 * foam reduced. If this is enough to destroy the foam, it disperses immediately … if the foam has any Hit Points remaining,
 * it remains surrounding you for up to 1 minute … Immobilized and have standard cover … Escape DC of 15; a creature can also
 * remove it by spending three Interact actions … the foam has an AC of 12".
 *
 * `cushionsFall: { reduces, hp, ac, escapeDc, minutes, interacts }` on a worn item. A fall of 10 feet or more that hurts
 * (`fall` with `hurts`) uses it up at no action: the damage is cut by up to `reduces`, the foam taking what it cut from its
 * `hp`; with Hit Points left it encases the wearer (`encasement`: immobilized, the Escape) for `minutes`, gives standard cover
 * both ways, and can be pulled away with `interacts` Interacts.
 */

/** What a fall leaves: `{ damage, took, foamLeft }`. Pure. */
export function cushioned(damage, { reduces = 0, hp = 0 } = {}) {
    const took = Math.max(0, Math.min(Number(damage) || 0, Number(reduces) || 0, Number(hp) || 0));
    return { damage: Math.max(0, (Number(damage) || 0) - took), took, foamLeft: Math.max(0, (Number(hp) || 0) - took) };
}

const COVER = "cushionCover";

/** The damage a fall does to this creature after anything worn cushions it. */
export async function cushionFall(actor, token, feet, damage) {
    if ((Number(feet) || 0) < 10) return damage;
    const item = actor?.items?.find((i) => i.system?.equipped?.carryType === "worn" && configOf(i, "cushionsFall"));
    if (!item) return damage;
    const spec = configOf(item, "cushionsFall");
    const result = cushioned(damage, spec);
    const name = item.name;
    const img = item.img;
    if ((item.system?.quantity ?? 1) > 1) await item.update({ "system.quantity": item.system.quantity - 1 });
    else await item.delete();
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t(result.foamLeft > 0 ? "Cushion.Caught" : "Cushion.Dispersed", { name, actor: actor.name, took: result.took, left: result.foamLeft })}</p>` });
    if (result.foamLeft <= 0) return result.damage;
    const context = { actor, target: token, originActor: actor, item: { name, img, uuid: null }, created: [], notes: [] };
    await Encasement.apply({ apply: { type: "encasement", name, img, ac: Number(spec.ac) || 12, hp: result.foamLeft, hardness: 0, conditions: ["immobilized"], escapeDc: Number(spec.escapeDc) || 15 } }, context);
    const hazard = game.actors.find((a) => flagOf(a, ENCASED)?.targetUuid === actor.uuid && flagOf(a, ENCASED)?.name === name);
    const seconds = (Number(spec.minutes) || 1) * 60;
    await actor.createEmbeddedDocuments("Item", [{
        type: "effect", name: t("Cushion.Effect", { name }), img,
        system: {
            duration: { value: Number(spec.minutes) || 1, unit: "minutes", expiry: "turn-end", sustained: false },
            start: { value: game.time.worldTime },
            tokenIcon: { show: true },
            // Standard cover both ways: +2 circumstance to its AC, and its attacks against others as though they had it.
            rules: [
                { key: "FlatModifier", selector: "ac", type: "circumstance", value: 2, label: t("Cushion.Cover") },
                { key: "FlatModifier", selector: "attack-roll", type: "circumstance", value: -2, label: t("Cushion.Cover") },
            ],
        },
        flags: { [LIB_ID]: { [COVER]: hazard?.uuid ?? null, expiresAt: game.time.worldTime + seconds,
            wakeBy: { need: Number(spec.interacts) || 3, done: 0, card: "Cushion.Card", button: "Cushion.Pull", progress: "Cushion.Pulling", awake: "Cushion.Pulled" } } },
    }]);
    return result.damage;
}

export const Cushion = {
    registerHooks() {
        // The foam's effect gone — pulled away, or its minute out — and the foam goes; the foam gone, and the effect goes.
        Hooks.on("deleteItem", async (item) => {
            const uuid = item.flags?.[LIB_ID]?.[COVER];
            if (!uuid || game.users.activeGM?.id !== game.user.id) return;
            const hazard = await fromUuid(uuid);
            if (hazard) await Encasement.destroy(hazard);
        });
        Hooks.on("deleteActor", async (actor) => {
            if (game.users.activeGM?.id !== game.user.id || !flagOf(actor, ENCASED)) return;
            const target = await fromUuid(flagOf(actor, ENCASED).targetUuid ?? "");
            const own = (target?.actor ?? target)?.itemTypes?.effect?.filter((e) => e.flags?.[LIB_ID]?.[COVER] === actor.uuid).map((e) => e.id) ?? [];
            if (own.length) await (target.actor ?? target).deleteEmbeddedDocuments("Item", own);
        });
        Hooks.on("updateWorldTime", async (now) => {
            if (game.users.activeGM?.id !== game.user.id) return;
            for (const actor of game.actors) {
                const done = actor.itemTypes.effect.filter((e) => e.flags?.[LIB_ID]?.[COVER] !== undefined && now >= (e.flags[LIB_ID].expiresAt ?? Infinity));
                for (const effect of done) await effect.delete();
            }
        });
    },
};
