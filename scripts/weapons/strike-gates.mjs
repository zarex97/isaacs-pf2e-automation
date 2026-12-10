import { t } from "../i18n.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

/**
 * What a Strike needs that pf2e lets through (1.8.0).
 *
 * - *Reach*: "can be used to attack creatures up to 10 feet away instead of only adjacent creatures" — a melee Strike at a
 *   creature beyond the attacker's reach with that weapon (pf2e's own `getReach`) is refused.
 * - *Free-hand*: "You can't attack with a free-hand weapon if you're wielding anything in that hand or otherwise using that
 *   hand" — refused when no hand is free, since pf2e's count leaves free-hand weapons out.
 * - *Fatal aim*: "you can fire it with a single hand as long as the other hand isn't holding a weapon, shield, or anything
 *   else" — held in one hand, refused when the other hand is full.
 */

/** Why a Strike is refused, or null. Pure over plain data. */
export function strikeRefusal({ melee, feet, reach, traits, handsHeld, handsFree }) {
    if (melee && Number.isFinite(feet) && Number.isFinite(reach) && feet > reach) return "reach";
    const list = traits ?? [];
    if (list.includes("free-hand") && Number(handsFree) < 1) return "free-hand";
    if (list.some((trait) => trait.startsWith("fatal-aim")) && Number(handsHeld) === 1 && Number(handsFree) < 1) return "fatal-aim";
    return null;
}

const placeable = (token) => token?.object ?? token ?? null;

/** The reach an armed Strike gives the weapon innovation, or NaN. */
export function armedReach(actor, item) {
    if (!item?.id || item.id !== actor?.flags?.pf2e?.innovationId) return NaN;
    const options = actor.getRollOptions?.() ?? [];
    const feet = options.map((option) => /^armed:reach:(\d+)$/.exec(option)?.[1]).filter(Boolean).map(Number);
    return feet.length ? Math.max(...feet) : NaN;
}

export const StrikeGates = {
    register() {
        CheckPipeline.gate("a Strike within reach, with the hand it needs", 22, (check, context) => {
            if (context?.type !== "attack-roll") return true;
            const item = context.item;
            const actor = context.actor ?? check?.actor;
            if (!actor || !["weapon", "melee"].includes(item?.type)) return true;
            const own = placeable(context.token ?? context.origin?.token ?? actor.getActiveTokens?.(true, false)?.[0]);
            const target = placeable(context.target?.token);
            // A volley's Strikes go where its ability sent them (`rider:volley`, `riders/apply.mjs`).
            const options = context.options instanceof Set ? context.options : new Set(context.options ?? []);
            const melee = !!item.isMelee && !options.has("rider:volley");
            const feet = own && target ? own.distanceTo(target) : NaN;
            const ownReach = melee && typeof actor.getReach === "function" ? Number(actor.getReach({ action: "attack", weapon: item })) : NaN;
            // An armed Strike's own reach (1.8.0), `armed:reach:<feet>` on the armed effect, for the innovation's Strike —
            // *Wukong Extension*: "your reach for that Strike is 30 feet".
            const armed = armedReach(actor, item);
            const reach = Number.isFinite(armed) && armed > (Number.isFinite(ownReach) ? ownReach : 0) ? armed : ownReach;
            const why = strikeRefusal({
                melee, feet, reach,
                traits: item.system?.traits?.value ?? [],
                handsHeld: item.system?.equipped?.handsHeld,
                handsFree: actor.isOfType?.("character") ? actor.handsFree : Infinity,
            });
            if (!why) return true;
            const data = { actor: actor.name, item: item.name, target: target?.name ?? "", feet, reach };
            const said = { reach: () => t("StrikeGates.Reach", data), "free-hand": () => t("StrikeGates.FreeHand", data), "fatal-aim": () => t("StrikeGates.FatalAim", data) };
            ui.notifications?.warn(said[why]());
            return false;
        });
    },

    registerHooks() {
        // *Free-hand*: "Each of your hands can have only one free-hand weapon on it" — a third is not equipped.
        Hooks.on("preUpdateItem", (item, changes) => {
            if (item.type !== "weapon" || !item.system.traits.value.includes("free-hand")) return;
            const carry = foundry.utils.getProperty(changes, "system.equipped.carryType");
            if (!carry || !["held", "worn"].includes(carry) || item.isEquipped) return;
            const others = (item.actor?.itemTypes?.weapon ?? []).filter((weapon) => weapon !== item && weapon.isEquipped && weapon.system.traits.value.includes("free-hand"));
            if (others.length < 2) return;
            ui.notifications?.warn(t("StrikeGates.FreeHandCount", { item: item.name }));
            return false;
        });
    },
};
