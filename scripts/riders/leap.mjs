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

/**
 * A teleport to a space the user picks (1.8.0). *Quartz-Coil Rail Transport*: "you teleport to an unoccupied space you can
 * see within 20 feet … Each creature in a line between your starting point and your destination, including you, takes 2
 * electricity damage." `blink`: `distance` (feet); the destination is placed, and refused if it is farther, occupied or
 * out of sight (a wall that blocks sight between the two); `line: { formula, damageType }` damages every creature whose
 * space the line between the two centres crosses, the user included.
 */

/** Whether a segment comes within `half` of a point: the line's width is a square. Pure. */
export function onLine(a, b, p, half) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const length2 = dx * dx + dy * dy;
    const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2));
    const x = a.x + t * dx, y = a.y + t * dy;
    return Math.hypot(p.x - x, p.y - y) < half;
}

export async function applyBlink(rider, context) {
    const token = context.target?.document ?? context.target ?? context.originToken?.document ?? context.originToken;
    const object = token?.object;
    const scene = token?.parent;
    if (!object || !scene || scene !== canvas.scene) return;
    const feet = Number(rider.apply.distance) || 20;
    const grid = canvas.grid;
    const size = grid.size;
    const here = { x: token._source.x, y: token._source.y };
    const centreOf = (at) => ({ x: at.x + (token.width * size) / 2, y: at.y + (token.height * size) / 2 });
    const item = context.item ?? { name: t("Leap.Title") };

    let landing = null;
    for (let tries = 0; tries < 5 && !landing; tries++) {
        const regions = await placeArea({ item, area: { type: "square", value: 5 * (token.width || 1) } }, object);
        if (!regions?.length) return;
        const shape = regions[0].shapes[0];
        await discardArea(regions);
        const at = grid.getSnappedPoint({ x: shape.x, y: shape.y }, { mode: CONST.GRID_SNAPPING_MODES.TOP_LEFT_CORNER });
        const measured = grid.measurePath([here, at]).distance;
        const occupied = canvas.tokens.placeables.some((other) => other.document !== token && other.document.x === at.x && other.document.y === at.y);
        const blocked = CONFIG.Canvas.polygonBackends.sight.testCollision(centreOf(here), centreOf(at), { type: "sight", mode: "any" });
        const why = measured > feet ? "Blink.TooFar" : occupied ? "Blink.Occupied" : blocked ? "Blink.Unseen" : null;
        if (why === "Blink.TooFar") ui.notifications.warn(t("Blink.TooFar", { name: token.name, feet, measured: Math.round(measured) }));
        else if (why === "Blink.Occupied") ui.notifications.warn(t("Blink.Occupied", { name: token.name }));
        else if (why === "Blink.Unseen") ui.notifications.warn(t("Blink.Unseen", { name: token.name }));
        else landing = at;
    }
    if (!landing) return;

    const from = centreOf(here), to = centreOf(landing);
    const caught = rider.apply.line
        ? canvas.tokens.placeables.filter((other) => other.actor && (other.document === token || onLine(from, to, other.center, size / 2)))
        : [];
    await token.update({ x: landing.x, y: landing.y }, { animate: false, teleport: true });
    context.moves?.push({ tokenUuid: token.uuid, x: here.x, y: here.y });
    context.notes.push(t("Blink.Landed", { name: token.name, feet: Math.round(grid.measurePath([here, landing]).distance) }));
    if (!caught.length) return;
    const DamageRoll = CONFIG.Dice.rolls.find((roll) => roll.name === "DamageRoll");
    const type = rider.apply.line.damageType ?? "electricity";
    const roll = await new DamageRoll(`{${rider.apply.line.formula ?? 2}[${type}]}`).evaluate();
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: context.originActor }), flavor: t("Blink.Line", { item: item.name, names: caught.map((c) => c.name).join(", ") }) });
    for (const other of caught) await other.actor.applyDamage({ damage: roll, token: other.document });
}
