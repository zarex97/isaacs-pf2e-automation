import { LIB_ID } from "../id.mjs";
import { Extensions } from "./extensions.mjs";
import { DamageBus } from "../lib/damage-bus.mjs";
import { FLAG } from "./lingering.mjs";

/**
 * A lingering area that a damage type clears, square by square (1.8.0). *Cryomister*: "If an affected square takes fire
 * damage, the difficult terrain is removed." A lingering spec with `clearedBy: "fire"` loses the squares an area of an item
 * dealing fire damage is placed over, and the squares of a creature standing in it when fire damage lands on it — as holes
 * cut in the Region, so the rest of it stays.
 */

/** Whether an item deals this damage type. Pure. */
export function dealsType(item, type) {
    if (!item) return false;
    if ((item.system?.traits?.value ?? []).includes(type)) return true;
    const damage = item.system?.damage ?? {};
    return Object.values(typeof damage === "object" ? damage : {}).some((d) => d?.type === type || d?.damageType === type);
}

const clearing = (type) => (canvas.scene?.regions ?? []).filter((r) => r.flags?.[LIB_ID]?.[FLAG]?.clearedBy === type);

async function cut(region, shapes) {
    if (!shapes.length) return;
    const holes = shapes.map((shape) => ({ ...shape, hole: true }));
    await region.update({ shapes: [...region.toObject().shapes, ...holes] });
}

export const Melts = {
    register() {
        Extensions.registerAfterAim("an area that clears squares of ice", 25, async (config, regions) => {
            if (game.users.activeGM?.id !== game.user.id && !game.user.isGM) return;
            const item = config?.item;
            for (const type of ["fire"]) {
                if (!dealsType(item, type)) continue;
                const shapes = regions.flatMap((r) => r.toObject().shapes.filter((s) => !s.hole));
                for (const region of clearing(type)) if (region.flags[LIB_ID][FLAG].itemUuid !== item?.uuid) await cut(region, shapes);
            }
        });
        DamageBus.after("ice cleared under a creature", 70, async (actor, params) => {
            if (game.users.activeGM?.id !== game.user.id) return;
            const types = new Set((params?.damage?.instances ?? []).map((i) => i.type));
            const token = params?.token?.document ?? params?.token ?? actor.getActiveTokens?.(true, true)?.[0];
            if (!token) return;
            const size = canvas.grid.size;
            for (const type of types) {
                for (const region of clearing(type)) {
                    const centre = { x: token._source.x + (token.width * size) / 2, y: token._source.y + (token.height * size) / 2, elevation: token._source.elevation ?? 0 };
                    if (!region.testPoint(centre)) continue;
                    await cut(region, [{ type: "rectangle", x: token._source.x, y: token._source.y, width: token.width * size, height: token.height * size, rotation: 0 }]);
                }
            }
        });
    },
};
