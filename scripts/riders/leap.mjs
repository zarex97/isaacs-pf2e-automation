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
    // `needsSurface` (1.9.0) — *Jet*: "The Leap must begin and end on a solid surface capable of supporting the familiar."
    if (rider.apply.needsSurface && here.elevation > 0) {
        context.notes.push(t("Leap.FromAir", { name: token.name }));
        return;
    }

    // `horizontal` and `vertical` (a jump): the landing's distance along the ground and its height are capped apart.
    const split = rider.apply.horizontal !== undefined;
    const across = Number(rider.apply.horizontal) || 0;
    const up = Number(rider.apply.vertical) || 0;
    let landing = null;
    for (let tries = 0; tries < 5 && !landing; tries++) {
        const regions = await placeArea({ item, area: { type: "square", value: 5 * (token.width || 1) } }, object);
        if (!regions?.length) return;
        const shape = regions[0].shapes[0];
        await discardArea(regions);
        const at = grid.getSnappedPoint({ x: shape.x, y: shape.y }, { mode: CONST.GRID_SNAPPING_MODES.TOP_LEFT_CORNER });
        const flat = measure({ ...here, elevation: 0 }, { ...at, elevation: 0 });
        const max = split ? (flat <= across ? up : null) : highestWithin(measure, here, at, feet);
        if (max === null) {
            ui.notifications.warn(t("Leap.TooFar", { name: token.name, feet: split ? across : feet, measured: Math.round(flat) }));
            continue;
        }
        landing = { ...at, max };
    }
    if (!landing) return;

    const answer = landing.max > 0 ? await askLanding(token.name, landing.max) : { height: 0, surface: true };
    if (!answer) return;
    const elevation = Math.min(answer.height, landing.max);
    if (rider.apply.needsSurface && elevation > 0 && !answer.surface) {
        context.notes.push(t("Leap.NoSurface", { name: token.name }));
        return;
    }
    await token.update({ x: landing.x, y: landing.y, elevation }, { animate: false, riderMove: true });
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
 * How far a High Jump or a Long Jump carries, by its degree — pf2e's own: a High Jump (DC 30) goes 8 feet up and 10
 * across on a critical success, 5 and 5 on a success; a Long Jump (DC 15) goes the check's result rounded down to 5
 * feet, no farther than the jumper's Speed. Either is a Leap on a failure; a critical failure is no jump and prone (High
 * Jump) or a Leap and prone (Long Jump). `extra` is what a device adds to a High Jump's height or a Long Jump's
 * length — *Blast Boots*. Pure.
 */
export function jumpReach(kind, outcome, { total = 0, speed = 25, extra = 0 } = {}) {
    const leap = { horizontal: speed >= 30 ? 15 : 10, vertical: 0, prone: false, none: false };
    const high = kind === "high";
    if (outcome === "criticalFailure") return high ? { horizontal: 0, vertical: 0, prone: true, none: true } : { ...leap, prone: true };
    if (outcome === "failure") return leap;
    if (high) return { horizontal: outcome === "criticalSuccess" ? 10 : 5, vertical: (outcome === "criticalSuccess" ? 8 : 5) + (Number(extra) || 0), prone: false, none: false };
    return { horizontal: Math.min(Math.floor((Number(total) || 0) / 5) * 5, speed) + (Number(extra) || 0), vertical: 0, prone: false, none: false };
}

/**
 * A High Jump or a Long Jump made at once, with no Stride first (1.8.0) — *Blast Boots*: "When you Activate the blast
 * boots, you can High Jump or Long Jump, without the need to Stride first." `jump`: `highExtra` and `longExtra` are the
 * feet the device adds. The jumper picks which, rolls Athletics against pf2e's DC, and lands as a `leap` within what the
 * result allows.
 */
export async function applyJump(rider, context, applyRiderList) {
    const actor = context.actor ?? context.originActor;
    const token = context.target?.document ?? context.target ?? context.originToken?.document ?? context.originToken;
    if (!actor || !token) return;
    const kind = await foundry.applications.api.DialogV2.wait({
        window: { title: context.item?.name ?? t("Leap.Title") },
        content: `<p>${t("Leap.Which", { name: actor.name })}</p>`,
        buttons: [{ action: "high", label: t("Leap.High"), default: true }, { action: "long", label: t("Leap.Long") }],
        rejectClose: false,
    });
    if (kind !== "high" && kind !== "long") return;
    const roll = await actor.skills?.athletics?.roll({
        dc: { value: kind === "high" ? 30 : 15 }, skipDialog: true, traits: ["move"],
        extraRollOptions: [`action:${kind}-jump`], label: t(kind === "high" ? "Leap.High" : "Leap.Long"),
    });
    const outcome = ["criticalFailure", "failure", "success", "criticalSuccess"][roll?.degreeOfSuccess ?? -1];
    if (!outcome) return;
    const speed = Number(actor.system?.movement?.speeds?.land?.value ?? actor.attributes?.speed?.total) || 25;
    const extra = kind === "high" ? rider.apply.highExtra : rider.apply.longExtra;
    const reach = jumpReach(kind, outcome, { total: roll.total, speed, extra });
    if (!reach.none) await applyLeap({ ...rider, apply: { type: "leap", horizontal: reach.horizontal, vertical: reach.vertical } }, context, applyRiderList);
    if (reach.prone && !actor.hasCondition?.("prone")) await actor.increaseCondition?.("prone");
    context.notes.push(t("Leap.Jumped", { name: actor.name, kind: t(kind === "high" ? "Leap.High" : "Leap.Long"), across: reach.horizontal, up: reach.vertical }));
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
