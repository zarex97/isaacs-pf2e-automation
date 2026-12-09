import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { Lingering } from "../targeting/lingering.mjs";

/**
 * Difficult terrain around a creature while it wears its innovation (1.8.0). *Automated Impediments*: "While wearing your
 * armor, all spaces adjacent to you are difficult terrain for your enemies." pf2e's item has no rules.
 *
 * `wornTerrain: { feet }`: while the holder wears its armor innovation and has a token on the scene, an enemies-only
 * difficult-terrain area (`targeting/enemy-terrain.mjs`, through a lingering area that follows its caster) reaches `feet`
 * beyond the token's own space; taking the armor off, or losing the item, removes it.
 */
const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;
const FLAG = "lingering";

/** A circle radius, in pixels, that takes in every square `feet` beyond a token's own space and none further. Pure. */
export function aroundRadius(widthSquares, feet, gridSize, gridDistance) {
    return (widthSquares * gridSize) / 2 + (feet / gridDistance) * gridSize;
}

const regionsOf = (scene, item) => (scene?.regions ?? []).filter((region) => region.flags?.[LIB_ID]?.[FLAG]?.itemUuid === item.uuid);

async function sync(actor) {
    if (!isActiveGM() || !actor?.isOfType?.("character") || !canvas.scene) return;
    for (const item of actor.items) {
        const spec = configOf(item, "wornTerrain");
        if (!spec) continue;
        const armor = actor.items.get(actor.flags?.pf2e?.innovationId ?? "");
        const token = actor.getActiveTokens(true, true)[0];
        const worn = !!armor?.isOfType?.("armor") && armor.isEquipped && !!token;
        const existing = regionsOf(canvas.scene, item);
        if (!worn) {
            if (existing.length) await canvas.scene.deleteEmbeddedDocuments("Region", existing.map((r) => r.id));
            continue;
        }
        if (existing.length) continue;
        const grid = canvas.scene.grid;
        const centre = token.object?.center ?? { x: token.x + (token.width * grid.size) / 2, y: token.y + (token.height * grid.size) / 2 };
        const shapes = [{ type: "circle", x: centre.x, y: centre.y, radius: aroundRadius(token.width, Number(spec.feet) || 5, grid.size, grid.distance || 5) }];
        await Lingering.createOne(
            { name: item.name, difficultTerrain: 2, affects: "enemies", followsCaster: true, duration: { value: 3650, unit: "days" } },
            { item, steps: 0, affected: [] },
            { shapes, color: "#a0522d", toObject: () => ({ shapes }) },
            token,
        );
    }
}

export const WornTerrain = {
    registerHooks() {
        Hooks.on("updateItem", (item, changes) => {
            if (foundry.utils.hasProperty(changes, "system.equipped")) sync(item.parent);
        });
        Hooks.on("createItem", (item) => sync(item.parent));
        Hooks.on("deleteItem", async (item) => {
            if (!configOf(item, "wornTerrain") || !isActiveGM()) return;
            const gone = regionsOf(canvas.scene, item);
            if (gone.length) await canvas.scene.deleteEmbeddedDocuments("Region", gone.map((r) => r.id));
        });
        Hooks.on("canvasReady", async () => {
            for (const actor of game.actors ?? []) await sync(actor);
        });
    },
};
