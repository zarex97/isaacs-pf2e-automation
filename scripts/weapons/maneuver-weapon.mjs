import { t } from "../i18n.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

/**
 * An Athletics maneuver made with a weapon (1.8.0). The grapple, shove, trip and disarm traits: "You can use this weapon to
 * Grapple with the Athletics skill even if you don't have a free hand. This uses the weapon's reach (if different from your
 * own) and adds the weapon's item bonus to attack rolls as an item bonus to the Athletics check. If you critically fail a
 * check to Grapple using the weapon, you can drop the weapon to take the effects of a failure instead of a critical
 * failure." *Ranged trip*: "can be used to Trip … at a distance up to the weapon's first range increment."
 *
 * pf2e 8 rolls the maneuver with neither the weapon nor a free hand asked for. Here: the maneuver needs a free hand or a
 * held weapon with the trait; made with the weapon (the one with the best item bonus), it reaches as the weapon does and
 * takes its potency as an item bonus; and its critical failure offers the drop.
 */
export const MANEUVERS = { grapple: "grapple", shove: "shove", trip: "trip", disarm: "disarm" };
export const USED = "maneuver-weapon";

/** The feet a held weapon reaches with: its `reach-N`, ten for `reach` at Medium, else the creature's own. Pure. */
export function weaponReach(traits, ownReach) {
    const own = Number(ownReach) || 5;
    const sized = (traits ?? []).map((trait) => /^reach-(\d+)$/.exec(trait)).find(Boolean);
    if (sized) return Number(sized[1]);
    return (traits ?? []).includes("reach") ? own + 5 : own;
}

/** Which weapon a maneuver uses, of those held: the best item bonus among those with the trait. Pure over plain data. */
export function pickWeapon(weapons, trait) {
    return weapons.filter((weapon) => weapon.traits.includes(trait) || (trait === "trip" && weapon.traits.includes("ranged-trip")))
        .sort((a, b) => (b.potency ?? 0) - (a.potency ?? 0))[0] ?? null;
}

const held = (actor) => (actor?.itemTypes?.weapon ?? []).filter((weapon) => weapon.isEquipped && (weapon.system.equipped?.handsHeld > 0 || weapon.system.traits.value.includes("free-hand")))
    .map((weapon) => ({ weapon, traits: weapon.system.traits.value, potency: Number(weapon.system.runes?.potency) || 0 }));

function maneuverOf(context) {
    const options = context?.options instanceof Set ? context.options : new Set(context?.options ?? []);
    return Object.keys(MANEUVERS).find((slug) => options.has(`action:${slug}`)) ?? null;
}

const placeable = (token) => token?.object ?? token ?? null;

export const ManeuverWeapon = {
    register() {
        CheckPipeline.gate("a maneuver needs a hand or a weapon, within reach", 20, (check, context) => {
            const slug = maneuverOf(context);
            const actor = context?.actor ?? check?.actor;
            if (!slug || !actor?.isOfType?.("creature")) return true;
            const chosen = pickWeapon(held(actor), MANEUVERS[slug]);
            const free = Number(actor.handsFree);
            if (!chosen && Number.isFinite(free) && free < 1 && actor.isOfType("character")) {
                ui.notifications?.warn(t("ManeuverWeapon.NoHand", { actor: actor.name, trait: MANEUVERS[slug] }));
                return false;
            }
            const own = placeable(context.token ?? actor.getActiveTokens?.(true, false)?.[0]);
            const target = placeable(context.target?.token);
            if (!own || !target) return true;
            const ownReach = Number(actor.system?.attributes?.reach?.manipulate ?? actor.system?.attributes?.reach?.base) || 5;
            const ranged = chosen && slug === "trip" && chosen.traits.includes("ranged-trip") ? Number(chosen.weapon.system.range) || 0 : 0;
            const reach = Math.max(chosen ? weaponReach(chosen.traits, ownReach) : ownReach, ranged, ownReach);
            const feet = own.distanceTo(target);
            if (feet > reach) {
                ui.notifications?.warn(t("ManeuverWeapon.OutOfReach", { actor: actor.name, target: target.name, feet, reach }));
                return false;
            }
            return true;
        });
        CheckPipeline.before("a maneuver made with a weapon", 21, (check, context) => {
            const slug = maneuverOf(context);
            const actor = context?.actor ?? check?.actor;
            if (!slug || typeof check?.push !== "function") return;
            const chosen = pickWeapon(held(actor), MANEUVERS[slug]);
            if (!chosen) return;
            const options = context.options instanceof Set ? context.options : null;
            const mark = `${USED}:${chosen.weapon.id}`;
            if (options) options.add(mark); else if (Array.isArray(context.options)) context.options.push(mark);
            const Modifier = game.pf2e?.Modifier;
            if (chosen.potency > 0 && Modifier) {
                check.push(new Modifier({ slug: `${chosen.weapon.slug ?? "weapon"}-potency`, label: chosen.weapon.name, modifier: chosen.potency, type: "item" }));
            }
        });
    },

    registerHooks() {
        // "You can drop the weapon to take the effects of a failure instead of a critical failure."
        Hooks.on("createChatMessage", async (message, options, userId) => {
            if (userId !== game.user?.id) return;
            const context = message.flags?.pf2e?.context;
            if (context?.outcome !== "criticalFailure") return;
            const mark = (context.options ?? []).find((option) => option.startsWith(`${USED}:`));
            if (!mark || !maneuverOf(context)) return;
            const weapon = message.actor?.items?.get(mark.slice(USED.length + 1));
            if (!weapon) return;
            const drop = await foundry.applications.api.DialogV2.confirm({
                window: { title: weapon.name },
                content: `<p>${t("ManeuverWeapon.Drop", { weapon: weapon.name })}</p>`,
                rejectClose: false,
            });
            if (!drop) return;
            await weapon.update({ "system.equipped.carryType": "dropped", "system.equipped.handsHeld": 0 });
            await message.update({ "flags.pf2e.context.outcome": "failure" });
            await ChatMessage.create({ speaker: message.speaker, content: `<p>${t("ManeuverWeapon.Dropped", { actor: message.actor.name, weapon: weapon.name })}</p>` });
        });
    },
};
