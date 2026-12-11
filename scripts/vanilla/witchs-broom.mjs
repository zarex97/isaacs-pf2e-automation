import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { ActorPreparation } from "../lib/actor-preparation.mjs";
import { askOwner } from "./would-take-damage.mjs";

/**
 * A broom anointed to fly (`anointsBroom`, 1.9.0). *Witch's Broom*: "During your daily preparations, you can anoint a single
 * broom, staff, polearm, or similarly shaped object with a flying ointment … Until the next time you make your daily
 * preparations, it gains the magical trait, and you can ride on it while you're holding it with at least 1 hand. It moves at
 * a fly Speed of 20 feet. The broom takes a –10-foot penalty to its Speed if laden with more than 20 Bulk and crashes to the
 * ground if it carries more than 30 Bulk. The broom can't be controlled by anyone but you. If you anoint a weapon or other
 * held item, you can't ride the broom and wield it at the same time. You can Craft your broomstick into a Flying Broomstick
 * as though you had the formula for that item. If you anoint an item that's already a flying broomstick, the broom gains a
 * +10-foot status bonus to its Speed, and you can choose whether it works for anyone or only you."
 *
 * `anointsBroom: { fly, laden, ladenPenalty, crash, broomstick, broomstickBonus, formula }` on the feat. At the night's rest
 * its holder picks a staff, a polearm or a broom she owns; it is marked, given the magical trait it lacked, and the last
 * one loses both. Its holder — or, for a flying broomstick she lets work for anyone, whoever holds it — has *Ride*, which
 * starts and ends an effect: a fly Speed of `fly` (`broomstickBonus` more as a status bonus on a flying broomstick), the
 * ride ended when the broom leaves the rider's hand. Above `laden` Bulk the fly Speed is `ladenPenalty` lower; above
 * `crash`, the ride ends and the rider is put on the ground. A Strike with the ridden weapon is refused. Taking the feat puts
 * the `formula` in the formula book.
 */

const ANOINTED = "anointedBroom";
const RIDE = "broomRide";
const RIDING = "broomRiding";

/** Can this item be anointed: a staff, a polearm, a broom. Pure over the item. */
export function anointable(item, broomstick = "flying-broomstick") {
    if (!item?.isOfType?.("physical")) return false;
    const group = item.system?.group;
    return group === "polearm" || group === "staff" || item.slug === broomstick || /\bbroom|\bstaff\b/i.test(item.name ?? "") || item.system?.baseItem === "staff";
}

/** The fly Speed a ride gives at a carried Bulk, or null when it crashes. Pure. */
export function rideSpeed(spec, bulk, isBroomstick) {
    if (Number(bulk) > (Number(spec?.crash) || 30)) return null;
    let speed = (Number(spec?.fly) || 20) + (isBroomstick ? Number(spec?.broomstickBonus) || 10 : 0);
    if (Number(bulk) > (Number(spec?.laden) || 20)) speed -= Number(spec?.ladenPenalty) || 10;
    return speed;
}

const featOf = (actor) => actor?.items?.find?.((item) => configOf(item, "anointsBroom")) ?? null;
const ridingOf = (actor) => actor?.itemTypes?.effect?.find?.((e) => e.flags?.[LIB_ID]?.[RIDING]) ?? null;
const held = (item) => item?.system?.equipped?.carryType === "held" && Number(item.system?.equipped?.handsHeld) >= 1;

async function anoint(actor) {
    const feat = featOf(actor);
    if (!feat || game.users?.activeGM?.id !== game.user?.id) return;
    const spec = configOf(feat, "anointsBroom");
    const brooms = actor.items.filter((item) => anointable(item, spec.broomstick));
    if (!brooms.length) return;
    const id = await askOwner(actor, { actorName: actor.name, itemName: feat.name, choices: brooms.map((b) => b.id), labels: Object.fromEntries(brooms.map((b) => [b.id, b.name])), declineLabel: t("WitchsBroom.None"), question: t("WitchsBroom.Which") });
    const broom = actor.items.get(id ?? "");
    // The last one goes back to what it was.
    for (const old of game.actors.contents.flatMap((a) => [...a.items]).filter((i) => i.flags?.[LIB_ID]?.[ANOINTED]?.by === actor.uuid && i.id !== broom?.id)) {
        const was = old.flags[LIB_ID][ANOINTED];
        if (was.addedMagic) await old.update({ "system.traits.value": (old.system.traits.value ?? []).filter((x) => x !== "magical") });
        await old.unsetFlag(LIB_ID, ANOINTED);
    }
    for (const ride of game.actors.contents.flatMap((a) => a.itemTypes.action.filter((x) => x.flags?.[LIB_ID]?.[RIDE]?.by === actor.uuid))) await ride.delete();
    if (!broom) return;
    const addedMagic = !(broom.system.traits.value ?? []).includes("magical");
    if (addedMagic) await broom.update({ "system.traits.value": [...(broom.system.traits.value ?? []), "magical"] });
    let anyone = false;
    if (broom.slug === (spec.broomstick ?? "flying-broomstick")) {
        anyone = (await askOwner(actor, { actorName: actor.name, itemName: feat.name, choices: ["anyone"], labels: { anyone: t("WitchsBroom.Anyone") }, declineLabel: t("WitchsBroom.OnlyMe"), question: t("WitchsBroom.Whom", { broom: broom.name }) })) === "anyone";
    }
    await broom.setFlag(LIB_ID, ANOINTED, { by: actor.uuid, addedMagic, anyone, spec });
    await grantRide(actor, broom);
}

async function grantRide(actor, broom) {
    if (actor.itemTypes.action.some((a) => a.flags?.[LIB_ID]?.[RIDE]?.itemId === broom.id)) return;
    const by = broom.flags[LIB_ID][ANOINTED].by;
    await actor.createEmbeddedDocuments("Item", [{
        type: "action", name: t("WitchsBroom.Ride", { broom: broom.name }), img: broom.img,
        system: { actionType: { value: "action" }, actions: { value: 1 }, traits: { value: ["move"], rarity: "common" }, description: { value: `<p>${t("WitchsBroom.RideText", { broom: broom.name })}</p>` } },
        flags: { [LIB_ID]: { [RIDE]: { itemId: broom.id, by } } },
    }]);
}

async function ride(item) {
    const spec = item.flags[LIB_ID][RIDE];
    const actor = item.actor;
    const broom = actor.items.get(spec.itemId);
    const anointed = broom?.flags?.[LIB_ID]?.[ANOINTED];
    const riding = ridingOf(actor);
    if (riding) {
        await riding.delete();
        return void ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("WitchsBroom.Off", { actor: actor.name })}</p>` });
    }
    // "Can't be controlled by anyone but you" — unless a flying broomstick was let work for anyone.
    if (!anointed || (anointed.by !== actor.uuid && !anointed.anyone)) return void ui.notifications.warn(t("WitchsBroom.NotYours"));
    if (!held(broom)) return void ui.notifications.warn(t("WitchsBroom.Hold", { broom: broom.name }));
    const isBroomstick = broom.slug === (anointed.spec?.broomstick ?? "flying-broomstick");
    const speed = rideSpeed(anointed.spec, actor.inventory?.bulk?.value?.value ?? 0, isBroomstick);
    if (speed === null) return void ui.notifications.warn(t("WitchsBroom.TooHeavy", { broom: broom.name }));
    const base = Number(anointed.spec?.fly) || 20;
    await actor.createEmbeddedDocuments("Item", [{
        type: "effect", name: t("WitchsBroom.Riding", { broom: broom.name }), img: broom.img,
        system: { duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, tokenIcon: { show: true },
            rules: [{ key: "BaseSpeed", selector: "fly", value: base }, ...(isBroomstick ? [{ key: "FlatModifier", selector: "fly-speed", type: "status", value: Number(anointed.spec?.broomstickBonus) || 10 }] : [])] },
        flags: { [LIB_ID]: { [RIDING]: { itemId: broom.id } } },
    }]);
}

/** A ride that cannot go on: carried past the crash or the broom out of hand. Ended, and the rider put down. */
async function endRide(actor, reason) {
    const riding = ridingOf(actor);
    if (!riding) return;
    await riding.delete();
    const token = actor.getActiveTokens?.(true, true)?.[0];
    if (token && Number(token.elevation) > 0) await token.update({ elevation: 0 }, { forcedMovement: true });
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t(reason, { actor: actor.name })}</p>` });
}

export const WitchsBroom = {
    register() {
        CastPipeline.before("a broom ridden", 11, async (item) => {
            if (!item?.flags?.[LIB_ID]?.[RIDE]) return true;
            await ride(item);
            return false;
        }, { doors: ["action"] });
        // "You can't ride the broom and wield it at the same time."
        CheckPipeline.gate("a ridden weapon wielded", 25, (_check, context) => {
            if (context?.type !== "attack-roll") return true;
            const weapon = context.item;
            const riding = ridingOf(weapon?.actor);
            if (!riding || riding.flags[LIB_ID][RIDING].itemId !== weapon.id) return true;
            ui.notifications?.warn(t("WitchsBroom.NoStrike", { broom: weapon.name }));
            return false;
        });
        // Laden: the fly Speed falls; past the crash, the ride ends.
        ActorPreparation.after("a laden broom", 41, (actor) => {
            const riding = ridingOf(actor);
            if (!riding) return;
            const broom = actor.items.get(riding.flags[LIB_ID][RIDING].itemId);
            const spec = broom?.flags?.[LIB_ID]?.[ANOINTED]?.spec;
            const bulk = actor.inventory?.bulk?.value?.value ?? 0;
            if (Number(bulk) > (Number(spec?.crash) || 30)) {
                if (game.users?.activeGM?.id === game.user?.id) setTimeout(() => void endRide(actor, "WitchsBroom.Crash"), 0);
                return;
            }
            const fly = actor.system?.movement?.speeds?.fly ?? actor.system?.attributes?.speed?.otherSpeeds?.find?.((s) => s.type === "fly");
            if (fly && Number(bulk) > (Number(spec?.laden) || 20)) {
                const penalty = Number(spec?.ladenPenalty) || 10;
                fly.value = Math.max(0, Number(fly.value) - penalty);
                if (Number.isFinite(fly.total)) fly.total = Math.max(0, fly.total - penalty);
            }
        });
    },
    registerHooks() {
        Hooks.on("pf2e.restForTheNight", (actor) => void anoint(actor));
        // Out of hand, the ride is over; a broom that works for anyone is ridden by whoever holds it.
        Hooks.on("updateItem", async (item) => {
            if (game.users?.activeGM?.id !== game.user?.id) return;
            const actor = item.parent;
            const riding = ridingOf(actor);
            if (riding && riding.flags[LIB_ID][RIDING].itemId === item.id && !held(item)) await endRide(actor, "WitchsBroom.Dropped");
        });
        Hooks.on("createItem", async (item) => {
            if (game.users?.activeGM?.id !== game.user?.id) return;
            const anointed = item.flags?.[LIB_ID]?.[ANOINTED];
            if (anointed?.anyone && item.parent) await grantRide(item.parent, item);
            if (configOf(item, "anointsBroom") && item.actor?.isOfType?.("character")) {
                const uuid = configOf(item, "anointsBroom")?.formula;
                const formulas = item.actor.system.crafting?.formulas ?? [];
                if (uuid && !formulas.some((f) => f.uuid === uuid)) await item.actor.update({ "system.crafting.formulas": [...formulas, { uuid }] });
            }
        });
    },
};
