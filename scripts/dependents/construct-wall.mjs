import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { placeArea, discardArea } from "../targeting/place.mjs";

/**
 * *Wall Configuration* (a revolutionary construct modification, 1.8.0): "It can unfold as a 2-action activity that has the
 * manipulate trait, changing from its usual form into a thin, straight wall of metal and gears up to 10 feet tall and 30
 * feet long. The wall must extend through your innovation's original space. While your construct is a wall, it can't take
 * any actions except to use the same activity to transform back, and it can't defend itself easily, making it Off-Guard and
 * giving it an additional –2 status penalty to its AC. The wall blocks line of sight and effect unless your innovation has
 * half its maximum HP or fewer, at which point holes in the wall allow creatures to see through and attack with cover, and
 * Tiny creatures to slip through."
 *
 * The construct's granted activity (`WALL` action, from `syncModificationItems`). Unfolding asks for a straight line up to
 * 30 feet and refuses one that misses the construct's space; Foundry walls are laid along it, blocking movement, sight and
 * light, and the construct gets an effect: off-guard and −2 status to AC. Every other action and check of its own is
 * refused while it is a wall. At half its Hit Points or fewer the walls stop blocking sight and light, and the table is told
 * that Tiny creatures slip through and attacks through it have cover. The same activity folds it back.
 */

export const WALL = "wall";
const STATE = "wallForm";

/** Whether a segment passes through a rectangle (the construct's space). Pure. */
export function segmentCrossesRect(a, b, rect) {
    const inside = (p) => p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
    if (inside(a) || inside(b)) return true;
    const edges = [[rect.x, rect.y, rect.x + rect.w, rect.y], [rect.x + rect.w, rect.y, rect.x + rect.w, rect.y + rect.h], [rect.x, rect.y + rect.h, rect.x + rect.w, rect.y + rect.h], [rect.x, rect.y, rect.x, rect.y + rect.h]];
    const cross = (x1, y1, x2, y2, x3, y3, x4, y4) => {
        const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
        if (Math.abs(d) < 1e-9) return false;
        const u = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d;
        const v = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / d;
        return u >= 0 && u <= 1 && v >= 0 && v <= 1;
    };
    return edges.some(([x3, y3, x4, y4]) => cross(a.x, a.y, b.x, b.y, x3, y3, x4, y4));
}

/** Whether the wall is holed: half its Hit Points or fewer. Pure. */
export function holed(hp, max) {
    return Number(max) > 0 && Number(hp) <= Number(max) / 2;
}

const tokenOf = (actor) => actor?.getActiveTokens?.(true, false).find((t) => t.document?.parent === canvas?.scene) ?? null;
const stateOf = (actor) => actor?.getFlag?.(LIB_ID, STATE) ?? null;

async function setSight(construct, open) {
    const state = stateOf(construct);
    const ids = (state?.walls ?? []).filter((id) => canvas.scene.walls.get(id));
    const sense = open ? CONST.WALL_SENSE_TYPES.NONE : CONST.WALL_SENSE_TYPES.NORMAL;
    if (ids.length) await canvas.scene.updateEmbeddedDocuments("Wall", ids.map((_id) => ({ _id, sight: sense, light: sense })));
    await construct.setFlag(LIB_ID, STATE, { ...state, holed: open });
    if (open) await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: construct }), content: `<p>${t("ConstructWall.Holed", { name: construct.name })}</p>` });
}

async function unfold(construct, item) {
    const own = tokenOf(construct);
    if (!own) return false;
    for (let tries = 0; tries < 5; tries++) {
        const regions = await placeArea({ item, area: { type: "line", value: 30 } }, own);
        if (!regions?.length) return false;
        const shape = regions[0].shapes[0];
        await discardArea(regions);
        const r = (shape.rotation * Math.PI) / 180;
        const a = { x: shape.x, y: shape.y };
        const b = { x: shape.x + Math.cos(r) * shape.length, y: shape.y + Math.sin(r) * shape.length };
        const doc = own.document;
        const size = canvas.grid.size;
        if (!segmentCrossesRect(a, b, { x: doc.x, y: doc.y, w: doc.width * size, h: doc.height * size })) {
            ui.notifications?.warn(t("ConstructWall.Through", { name: construct.name }));
            continue;
        }
        const normal = CONST.WALL_SENSE_TYPES.NORMAL;
        const [wall] = await canvas.scene.createEmbeddedDocuments("Wall", [{ c: [a.x, a.y, b.x, b.y], move: CONST.WALL_MOVEMENT_TYPES.NORMAL, sight: normal, light: normal, sound: CONST.WALL_SENSE_TYPES.NONE }]);
        const [effect] = await construct.createEmbeddedDocuments("Item", [{
            type: "effect", name: t("ConstructWall.Effect"), img: "icons/environment/settlement/wall.webp",
            system: { rules: [{ key: "FlatModifier", selector: "ac", type: "status", value: -2, label: t("ConstructWall.Effect") }, { key: "GrantItem", uuid: "Compendium.pf2e.conditionitems.Item.AJh5ex99aV6VTggg", inMemoryOnly: true }], duration: { value: -1, unit: "unlimited", expiry: null, sustained: false } },
        }]);
        await construct.setFlag(LIB_ID, STATE, { walls: [wall.id], effect: effect.id, holed: false });
        if (holed(construct.system.attributes.hp.value, construct.system.attributes.hp.max)) await setSight(construct, true);
        return true;
    }
    return false;
}

async function fold(construct) {
    const state = stateOf(construct);
    const ids = (state?.walls ?? []).filter((id) => canvas.scene.walls.get(id));
    if (ids.length) await canvas.scene.deleteEmbeddedDocuments("Wall", ids);
    if (state?.effect && construct.items.get(state.effect)) await construct.deleteEmbeddedDocuments("Item", [state.effect]);
    await construct.unsetFlag(LIB_ID, STATE);
}

export const ConstructWall = {
    register() {
        // "it can't take any actions except to use the same activity to transform back".
        CastPipeline.before("a construct that is a wall cannot act", 2, (item) => {
            const actor = item?.actor;
            if (!stateOf(actor) || item?.getFlag?.("isaacs-pf2e-automation", "constructAction") === WALL) return true;
            ui.notifications?.warn(t("ConstructWall.CannotAct", { name: actor.name }));
            return false;
        }, { doors: ["spell", "action", "feat", "consumable"] });
        CheckPipeline.gate("a construct that is a wall cannot attack", 4, (_check, context) => {
            if (!stateOf(context?.actor) || !["attack-roll", "skill-check"].includes(context?.type)) return true;
            ui.notifications?.warn(t("ConstructWall.CannotAct", { name: context.actor.name }));
            return false;
        });
        CastPipeline.after("a construct unfolded into a wall, or back", 61, async (_cast, item) => {
            if (item?.getFlag?.("isaacs-pf2e-automation", "constructAction") !== WALL) return;
            const construct = item.actor;
            if (stateOf(construct)) await fold(construct);
            else await unfold(construct, item);
        }, { doors: ["action"] });
    },

    registerHooks() {
        Hooks.on("updateActor", async (actor, changes) => {
            if (game.users?.activeGM?.id !== game.user?.id || !foundry.utils.hasProperty(changes, "system.attributes.hp")) return;
            const state = stateOf(actor);
            if (!state) return;
            const open = holed(actor.system.attributes.hp.value, actor.system.attributes.hp.max);
            if (open !== !!state.holed) await setSight(actor, open);
        });
    },
};
