import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { flagOf } from "../lib/flags.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { MovementCost } from "../lib/movement-cost.mjs";
import { RiderExtensions } from "../riders/extensions.mjs";

/**
 * A wall of wind (`lingering.windWall`, 1.9.0). *Wall of Wind*: "Ammunition from physical ranged attacks … can't pass
 * through the wall. Attacks with bigger ranged weapons, such as javelins, take a −2 circumstance penalty to their attack
 * rolls if their paths pass through the wall. Massive ranged weapons and spell effects that don't create physical
 * objects pass through the wall with no penalty … Gases, including creatures in Vapor Form, can't pass through the wall.
 * A creature that attempts to fly through the wall using a move action must attempt a Fortitude save. Critical Success
 * … move through the wall normally this turn. Success … can move through the wall this turn, but the wall is difficult
 * terrain. Failure The wall stops the movement … Critical Failure As failure, and the creature is pushed 10 feet away."
 *
 * `windWall: { thrownPenalty, gases: [<effect slug>], save }` on a lingering area. An attack roll whose line crosses it:
 * a weapon that takes ammunition is refused, a thrown one takes the penalty, anything else passes. A move into it by a
 * creature carrying one of the `gases` effects is refused; by a flying creature (above the ground), refused once while
 * it rolls `save` against the caster's spell DC — the result held for the round.
 */

const FLAG = "lingering";

const walls = (scene) => (scene?.regions ?? []).filter((region) => flagOf(region, FLAG)?.windWall);

function crosses(region, from, to, elevation = 0) {
    const steps = Math.max(2, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / ((canvas.grid?.size ?? 100) / 4)));
    for (let i = 0; i <= steps; i++) {
        const point = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps, elevation };
        if (region.testPoint(point)) return true;
    }
    return false;
}

/** How a weapon's shot meets the wall: `"blocked"`, `"thrown"` or `"passes"`. Pure over the item. */
export function shotThrough(item) {
    if (!item || item.type !== "weapon") return "passes";
    const traits = item.system?.traits?.value ?? [];
    if (traits.some((trait) => String(trait).startsWith("thrown"))) return "thrown";
    const ranged = item.isRanged ?? Number(item.system?.range) > 0;
    const ammo = item.requiresAmmo ?? (Number(item.system?.expend) > 0);
    return ranged && ammo ? "blocked" : "passes";
}

function attackLine(context) {
    const from = (context.origin?.token ?? context.token)?.object?.center;
    const to = context.target?.token?.object?.center;
    return from && to ? { from, to } : null;
}

function crossedWall(context) {
    const line = attackLine(context);
    return line ? walls(canvas?.scene).find((region) => crosses(region, line.from, line.to)) ?? null : null;
}

const isFlying = (token, destination) => (Number(destination?.elevation ?? token.elevation) || 0) > 0 || token.movementAction === "fly";

/** The card's words for a save's result. */
function said(outcome, data) {
    if (outcome === "criticalSuccess") return t("WindWall.CriticalSuccess", data);
    if (outcome === "success") return t("WindWall.Success", data);
    if (outcome === "criticalFailure") return t("WindWall.CriticalFailure", data);
    return t("WindWall.Failure", data);
}

const roundOf = () => game.combat?.started ? `${game.combat.id}:${game.combat.round}` : "out";

export const WindWall = {
    register() {
        CheckPipeline.gate("ammunition stopped by a wall of wind", 24, (_check, context) => {
            if (context?.type !== "attack-roll" || shotThrough(context.item) !== "blocked") return true;
            const wall = crossedWall(context);
            if (!wall) return true;
            ui.notifications?.warn(t("WindWall.Blocked", { weapon: context.item.name, wall: flagOf(wall, FLAG)?.name ?? wall.name }));
            return false;
        });
        CheckPipeline.before("a thrown weapon through a wall of wind", 31, (_check, context) => {
            if (context?.type !== "attack-roll" || !context.dc?.value || shotThrough(context.item) !== "thrown") return;
            const wall = crossedWall(context);
            if (!wall) return;
            const penalty = Number(flagOf(wall, FLAG).windWall.thrownPenalty) || 2;
            const label = flagOf(wall, FLAG)?.name ?? wall.name;
            return { ...context, dc: { ...context.dc, value: context.dc.value + penalty, ...(context.dc.label ? { label: `${context.dc.label} (−${penalty} ${label})` } : {}) } };
        });
        // A success flies through at double cost.
        MovementCost.after("a wall of wind flown through", 52, (token, { to, distance }, cost) => {
            const scene = token.document?.parent ?? canvas.scene;
            if (!scene || !Number.isFinite(cost)) return;
            for (const region of walls(scene)) {
                const kept = flagOf(region, FLAG)?.windPassed?.[token.document?.id];
                if (kept?.round !== roundOf() || kept.outcome !== "success") continue;
                const b = canvas.grid.getCenterPoint(to);
                if (region.testPoint({ ...b, elevation: token.document?.elevation ?? 0 })) return Math.max(cost, distance * 2);
            }
        });
    },

    registerHooks() {
        Hooks.on("preMoveToken", (token, movement, operation) => {
            if (operation?.forcedMovement) return;
            const scene = token.parent;
            const grid = scene?.grid?.size ?? 100;
            const centre = (p) => ({ x: (p?.x ?? token.x) + (token.width * grid) / 2, y: (p?.y ?? token.y) + (token.height * grid) / 2 });
            const from = centre(movement.origin ?? token);
            const to = centre(movement.destination ?? token);
            const elevation = Number(movement.destination?.elevation ?? token.elevation) || 0;
            for (const region of walls(scene)) {
                const spec = flagOf(region, FLAG).windWall;
                if (region.testPoint({ ...from, elevation }) || !crosses(region, from, to, elevation)) continue;
                const name = flagOf(region, FLAG)?.name ?? region.name;
                if ((spec.gases ?? []).some((slug) => token.actor?.itemTypes?.effect?.some((e) => e.slug === slug))) {
                    ui.notifications.warn(t("WindWall.Gas", { name: token.name, wall: name }));
                    return false;
                }
                if (!isFlying(token, movement.destination)) continue;
                const kept = flagOf(region, FLAG)?.windPassed?.[token.id];
                if (kept?.round === roundOf()) {
                    if (kept.outcome === "failure" || kept.outcome === "criticalFailure") {
                        ui.notifications.warn(t("WindWall.Stopped", { name: token.name, wall: name }));
                        return false;
                    }
                    continue;
                }
                ui.notifications.warn(t("WindWall.SaveFirst", { name: token.name, wall: name }));
                if (game.users?.activeGM?.id === game.user?.id) void WindWall.save(region, token, from, to);
                return false;
            }
        });
    },

    /** The Fortitude save of a creature flying into the wall, its result held for the round. Active GM only. */
    async save(region, token, from, to) {
        const payload = flagOf(region, FLAG);
        const caster = payload?.originUuid ? fromUuidSync(payload.originUuid) : null;
        const item = payload?.itemUuid ? fromUuidSync(payload.itemUuid) : null;
        const dc = item?.spellcasting?.statistic?.dc?.value ?? RiderExtensions.statistic(caster, "spellcasting")?.dc?.value ?? 10;
        const roll = await token.actor?.saves?.[payload.windWall.save ?? "fortitude"]?.roll({ dc: { value: dc }, skipDialog: true, item, label: payload.name ?? region.name });
        const outcome = ["criticalFailure", "failure", "success", "criticalSuccess"][roll?.degreeOfSuccess ?? 1];
        await region.setFlag(LIB_ID, `${FLAG}.windPassed.${token.id}`, { round: roundOf(), outcome });
        await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token }), content: `<p>${said(outcome, { name: token.name, wall: payload.name ?? region.name })}</p>` });
        // "Pushed 10 feet away from the wall": back along the way it came.
        if (outcome === "criticalFailure") {
            const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
            const push = (10 / (canvas.scene.grid.distance || 5)) * canvas.scene.grid.size;
            const snap = (v) => Math.round(v / canvas.scene.grid.size) * canvas.scene.grid.size;
            await token.update({ x: snap(token.x - ((to.x - from.x) / length) * push), y: snap(token.y - ((to.y - from.y) / length) * push) }, { forcedMovement: true });
        }
    },
};
