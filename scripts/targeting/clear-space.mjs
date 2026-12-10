/**
 * An area that must go down somewhere clear (1.8.0). *Portable Seal*: "must be unfolded into an area free of major
 * obstructions such as rocks or hostile creatures." `areaTargeting.clearSpace: true` aims again when the placed area holds
 * a creature hostile to the user, or a wall that blocks movement runs through it.
 */

/** The shortest distance from a point to a segment. Pure. */
export function toSegment(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = dx * dx + dy * dy;
    const u = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
    return Math.hypot(p.x - (a.x + u * dx), p.y - (a.y + u * dy));
}

/** Why a placement is not clear — `"hostile"`, `"wall"` — or null. */
export function obstruction(regions, originActor) {
    for (const region of regions ?? []) {
        const doc = region.document ?? region;
        const shapes = (doc.toObject?.().shapes ?? doc.shapes ?? []).filter((s) => !s.hole);
        for (const token of canvas.tokens.placeables) {
            if (!token.actor || !originActor || !token.actor.isEnemyOf?.(originActor)) continue;
            if (doc.testPoint?.({ x: token.center.x, y: token.center.y, elevation: token.document.elevation ?? 0 })) return "hostile";
        }
        for (const shape of shapes) {
            const centre = shape.type === "circle" ? { x: shape.x, y: shape.y } : { x: shape.x + (shape.width ?? 0) / 2, y: shape.y + (shape.height ?? 0) / 2 };
            const radius = shape.type === "circle" ? shape.radius : Math.hypot(shape.width ?? 0, shape.height ?? 0) / 2;
            for (const wall of canvas.walls?.placeables ?? []) {
                if (!wall.document.move) continue;
                const [ax, ay, bx, by] = wall.document.c;
                if (toSegment(centre, { x: ax, y: ay }, { x: bx, y: by }) < radius) return "wall";
            }
        }
    }
    return null;
}
