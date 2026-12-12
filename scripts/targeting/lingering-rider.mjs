import { t } from "../i18n.mjs";
import { RiderExtensions } from "../riders/extensions.mjs";
import { Lingering } from "./lingering.mjs";

/**
 * A lingering area a rider leaves (1.9.0). *Familiar of Obscuring Snowfall*: "When you Cast or Sustain a hex, you can cause
 * clinging snow to fall in a 5-foot burst centered on a square of your familiar's space … For Baba Yaga's Familiar of Obscuring
 * Snowfall ability, choose a corner of the familiar's square for the center of the burst."
 *
 * `apply: { type: "lingering", radius, at: "corner", spec }` — a burst of `radius` feet left on the board, centred on the
 * corner of the rider's creature's square its owner picks, with the lingering `spec` (`until: "originTurnStart"`, `riders`,
 * `difficultTerrain`, `affects` …). A familiar's area is its master's, so it ends at the master's turn and sorts friend from
 * foe by the master's side.
 */
const CORNERS = { nw: [0, 0], ne: [1, 0], sw: [0, 1], se: [1, 1] };
const LABELS = { nw: () => t("Move.Direction.nw"), ne: () => t("Move.Direction.ne"), sw: () => t("Move.Direction.sw"), se: () => t("Move.Direction.se") };

/** The centre of a corner of a token's square, in pixels. Pure. */
export function cornerOf({ x, y }, size, corner) {
    const [dx, dy] = CORNERS[corner] ?? CORNERS.nw;
    return { x: x + dx * size, y: y + dy * size };
}

async function askCorner(name) {
    const picked = await foundry.applications.api.DialogV2.wait({
        window: { title: name }, content: `<p>${t("LingeringRider.Corner")}</p>`,
        buttons: Object.keys(CORNERS).map((c) => ({ action: c, label: LABELS[c]() })),
        rejectClose: false,
    });
    return CORNERS[picked] ? picked : null;
}

export const LingeringRider = {
    register() {
        RiderExtensions.registerApplyType("lingering", async (rider, context) => {
            const actor = context.actor ?? context.originActor;
            const token = context.target?.document ?? context.target ?? actor?.getActiveTokens?.(true, true)?.[0];
            const scene = token?.parent ?? canvas.scene;
            if (!token || !scene) return;
            const item = context.item ?? null;
            const owner = actor?.type === "familiar" ? (game.actors.get(actor.system?.master?.id ?? "") ?? actor) : actor;
            const corner = rider.apply.at === "corner" ? await askCorner(item?.name ?? "") : "nw";
            if (!corner) return;
            const size = scene.grid.size;
            const centre = cornerOf({ x: token.x, y: token.y }, size, corner);
            const radius = (Number(rider.apply.radius) || 5) / scene.grid.distance * size;
            const shape = { type: "circle", x: centre.x, y: centre.y, radius };
            const region = { toObject: () => ({ shapes: [shape] }), color: "#bcd4e6" };
            const config = { item: { name: item?.name ?? t("LingeringRider.Name"), uuid: item?.uuid ?? null, slug: item?.slug ?? null, rank: null, actor: owner }, area: { type: "burst" }, steps: 0, affected: [] };
            await Lingering.createOne({ duration: { value: 1, unit: "minutes" }, ...rider.apply.spec }, config, region, token);
        });
    },
};
