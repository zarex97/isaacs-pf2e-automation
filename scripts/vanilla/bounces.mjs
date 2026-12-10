import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { Extensions } from "../targeting/extensions.mjs";
import { placeArea, discardArea } from "../targeting/place.mjs";
import { catchTokens } from "../targeting/catch.mjs";

/**
 * A line that bounces off walls (`bouncesLines`, 1.8.0). *Gigavolt*: "When you use Megavolt, each time your line of
 * electricity hits a solid barrier, such as a wall, it bounces off at an angle of your choice and continues until you have
 * reached the full length of the line. Even if a creature is in the area from multiple bounces, it takes the damage only
 * once."
 *
 * `bouncesLines: { items: [slug] }` on an item its holder owns. Once a line of one of those items is aimed and its targets
 * set, the first wall it meets (Foundry's movement collision) ends that leg; the user aims the rest of the line on from
 * there, pinned at the wall, and so on until the length is spent or no wall is met. Each leg's creatures join the targets —
 * a target set, so a creature in two legs is one target and takes the damage once.
 */

/** The point a distance along a heading. Pure. */
export function along(start, rotation, distance) {
    const r = (rotation * Math.PI) / 180;
    return { x: start.x + Math.cos(r) * distance, y: start.y + Math.sin(r) * distance };
}

/** What is left of a line after a leg of `travelled` pixels, in feet (0 at or under half a square). Pure. */
export function remainingFeet(lengthPx, travelledPx, gridSize, gridDistance) {
    const left = lengthPx - travelledPx;
    return left <= gridSize / 2 ? 0 : Math.round(((left / gridSize) * gridDistance) / 5) * 5;
}

function wallHit(start, end) {
    const backend = CONFIG.Canvas.polygonBackends?.move;
    const hit = backend?.testCollision?.(start, end, { type: "move", mode: "closest" });
    return hit ? { x: hit.x, y: hit.y } : null;
}

async function bounce(config, regions, originToken) {
    if (config?.area?.type !== "line") return;
    const actor = config.item?.actor;
    const slug = config.item?.slug;
    if (!actor || !actor.items.some((i) => (configOf(i, "bouncesLines")?.items ?? []).includes(slug))) return;
    let shape = regions?.[0]?.shapes?.[0];
    if (!shape) return;
    const grid = canvas.grid;
    let start = { x: shape.x, y: shape.y };
    let rotation = shape.rotation;
    let length = shape.length;
    for (let legs = 0; legs < 6; legs++) {
        const hit = wallHit(start, along(start, rotation, length));
        if (!hit) return;
        const travelled = Math.hypot(hit.x - start.x, hit.y - start.y);
        const feet = remainingFeet(length, travelled, grid.size, canvas.scene.grid.distance);
        if (feet <= 0) return;
        // Back off the wall a hair, so the next leg starts on this side of it.
        const back = along(hit, rotation, -2);
        ui.notifications?.info(t("Bounces.Aim", { name: config.item.name, feet }));
        const pivot = { center: back, w: 0, h: 0, document: null };
        const legConfig = { ...config, area: { type: "line", value: feet }, anchor: "caster" };
        const placed = await placeArea(legConfig, pivot);
        if (!placed?.length) return;
        shape = placed[0].shapes[0];
        const { caught } = catchTokens(placed[0], { ...legConfig, requireLineOfEffect: false }, null);
        await discardArea(placed);
        for (const { token, checked } of caught) if (checked) token.setTarget(true, { user: game.user, releaseOthers: false });
        start = { x: shape.x, y: shape.y };
        rotation = shape.rotation;
        length = shape.length;
    }
}

export const Bounces = {
    register() {
        Extensions.registerAfterAim("a line bounced off walls", 35, bounce);
    },
};
