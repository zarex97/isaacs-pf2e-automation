import { t } from "../i18n.mjs";
import { placeArea, discardArea } from "../targeting/place.mjs";

/**
 * A jump through the air to a point the holder picks (1.8.0). *Explosive Leap*: "You jump up to 30 feet in any direction
 * without touching the ground. You must land on a space of solid ground, or else you fall after using your next action.
 * … you still fall at the end of your turn, even if you don't use any further actions that turn."
 *
 * `leap`: `distance` (feet, measured in three dimensions as the grid measures a flight). The holder places its landing
 * square, then says how high it lands and whether there is a surface there; a landing farther than `distance` is aimed
 * again. Landed in the air, the holder gets `aloft` (an effect written out, with riders of its own) — by default one
 * that drops it, as a fall that hurts, after its next action or at the end of its turn, whichever comes first.
 */

/** The highest landing, in feet and in steps of the grid, still within `feet` of `from`. */
export function highestWithin(measure, from, to, feet, step = 5) {
    let best = null;
    for (let up = 0; up <= feet; up += step) {
        if (measure(from, { ...to, elevation: up }) <= feet) best = up;
        else if (best !== null) break;
    }
    return best;
}

async function askLanding(name, max) {
    const content = `<p>${t("Leap.Ask", { name, max })}</p>
        <div class="form-group"><label>${t("Leap.Height")}</label><input type="number" name="height" value="0" min="0" max="${max}" step="5"></div>
        <div class="form-group"><label><input type="checkbox" name="surface"> ${t("Leap.Surface")}</label></div>`;
    return foundry.applications.api.DialogV2.prompt({
        window: { title: name },
        content,
        rejectClose: false,
        ok: { label: t("Leap.Land"), callback: (event, button) => ({
            height: Math.max(0, Number(button.form.elements.height.value) || 0),
            surface: button.form.elements.surface.checked,
        }) },
    });
}

export async function applyLeap(rider, context, applyRiderList) {
    const token = context.target?.document ?? context.target ?? context.originToken?.document ?? context.originToken;
    const object = token?.object;
    const scene = token?.parent;
    if (!object || !scene || scene !== canvas.scene) return;
    const feet = Number(rider.apply.distance) || 30;
    const grid = canvas.grid;
    const measure = (a, b) => grid.measurePath([a, b]).distance;
    const here = { x: token._source.x, y: token._source.y, elevation: Number(token._source.elevation) || 0 };
    const item = context.item ?? { name: t("Leap.Title") };

    let landing = null;
    for (let tries = 0; tries < 5 && !landing; tries++) {
        const regions = await placeArea({ item, area: { type: "square", value: 5 * (token.width || 1) } }, object);
        if (!regions?.length) return;
        const shape = regions[0].shapes[0];
        await discardArea(regions);
        const at = grid.getSnappedPoint({ x: shape.x, y: shape.y }, { mode: CONST.GRID_SNAPPING_MODES.TOP_LEFT_CORNER });
        const max = highestWithin(measure, here, at, feet);
        if (max === null) {
            ui.notifications.warn(t("Leap.TooFar", { name: token.name, feet, measured: Math.round(measure(here, { ...at, elevation: 0 })) }));
            continue;
        }
        landing = { ...at, max };
    }
    if (!landing) return;

    const answer = await askLanding(token.name, landing.max);
    if (!answer) return;
    const elevation = Math.min(answer.height, landing.max);
    await token.update({ x: landing.x, y: landing.y, elevation }, { animate: false });
    context.moves?.push({ tokenUuid: token.uuid, x: here.x, y: here.y });
    context.notes.push(t("Leap.Landed", { name: token.name, feet: Math.round(measure(here, { x: landing.x, y: landing.y, elevation })), elevation }));

    if (elevation <= 0 || answer.surface) return;
    // After its *next* action, so not this one: the leap's own use is still being heard when the effect lands.
    const notThis = context.item?.slug ? [{ not: `rider:used:slug:${context.item.slug}` }] : [];
    const aloft = rider.apply.aloft ?? [{
        apply: {
            type: "effect", slug: "leap-aloft", label: t("Leap.Aloft"), rules: [],
            carries: [["holder-acted", notThis], ["turn-end", []]].flatMap(([event, predicate]) => [
                { event, self: true, predicate, apply: { type: "fall", feet: 1000, hurts: true } },
                { event, self: true, predicate, apply: { type: "expire", slug: "leap-aloft" } },
            ]),
        },
        duration: { value: 1, unit: "rounds" },
    }];
    await applyRiderList(aloft, context);
}
