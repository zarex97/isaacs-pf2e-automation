import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { turnKey } from "../dependents/index.mjs";

/**
 * Wheels that carry their wearer (1.8.0). *Gadget Skates*: "clockwork gears reveal small wheels that propel you along the
 * ground, moving you up to twice your Speed. During this movement, you must succeed at an Acrobatics check to turn up to
 * 90 degrees, and you can't turn more than once or more than 90 degrees. During the activation and after the activation is
 * complete, you can't Stride, Step, or otherwise move on the ground until the end of your next turn … you can use this
 * movement instead of a Stride to perform a High Jump or Long Jump just after the activation ends, in the direction of
 * your last movement … You can Sustain the Activation of your gadget skates for up to 1 minute … the first time you
 * Sustain the Activation each turn, you gain the effects of the activation again."
 *
 * `skates: { times, turnDc, minutes }`. The use asks a heading and, if wanted, a turn of up to 90° after so many feet, for
 * which Acrobatics is rolled against `turnDc` (a failure goes straight on); the wearer rolls up to `times` its land Speed,
 * stopped by a wall. Then a High Jump or Long Jump is offered at once. It is left *Skating* — a Sustain action for up to
 * `minutes`, the first of each turn skating again, ending at a turn's end with no Sustain — and *Wheels down*, refusing any
 * ground move but the skates' own until the end of its next turn.
 */

const KEY = "skates";
const SKATING = "skating";
const LOCK = "wheelsDown";
const SUSTAIN = "sustainSkates";
const COMPASS = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];
const VECTOR = { n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0], nw: [-1, -1] };
const GROUND_FREE = new Set(["fly", "swim", "burrow", "climb", "blink", "displace"]);

/** May a skater turn from one heading to another: one change of at most 90°. Pure. */
export function turnAllowed(from, to) {
    const a = COMPASS.indexOf(from), b = COMPASS.indexOf(to);
    if (a < 0 || b < 0 || a === b) return false;
    const steps = Math.min((a - b + 8) % 8, (b - a + 8) % 8);
    return steps <= 2;
}

const landSpeed = (actor) => Number(actor?.system?.movement?.speeds?.land?.value ?? actor?.attributes?.speed?.total) || 25;
const skatingOf = (actor) => actor?.itemTypes?.effect?.find((e) => e.flags?.[LIB_ID]?.[SKATING]) ?? null;
const locked = (actor) => (actor?.itemTypes?.effect ?? []).some((e) => e.flags?.[LIB_ID]?.[LOCK]);

async function askRoute(title, feet) {
    const options = COMPASS.map((c) => `<option value="${c}">${t(`PlacedObject.Compass.${c}`)}</option>`).join("");
    return foundry.applications.api.DialogV2.prompt({
        window: { title },
        content: `<p>${t("Skates.Route", { feet })}</p>
            <div class="form-group"><label>${t("Skates.Heading")}</label><select name="h">${options}</select></div>
            <div class="form-group"><label>${t("Skates.Feet")}</label><input type="number" name="f" value="${feet}" min="5" max="${feet}" step="5"></div>
            <div class="form-group"><label>${t("Skates.TurnAfter")}</label><input type="number" name="ta" value="0" min="0" max="${feet}" step="5"></div>
            <div class="form-group"><label>${t("Skates.TurnTo")}</label><select name="th"><option value="">—</option>${options}</select></div>`,
        ok: { callback: (_e, button) => ({
            heading: button.form.elements.h.value, feet: Math.min(feet, Number(button.form.elements.f.value) || feet),
            turnAfter: Number(button.form.elements.ta.value) || 0, turnTo: button.form.elements.th.value || null,
        }) },
        rejectClose: false,
    });
}

/** The feet a step costs: 5, or a diagonal 5 and 10 by turns across the whole move (pf2e). Pure. */
export function stepCost(diagonal, diagonalsSoFar) {
    return diagonal ? (diagonalsSoFar % 2 === 1 ? 10 : 5) : 5;
}

/** Roll along a heading within `feet`, stopping at a wall; the last square reached. `state.diagonals` carries the count. */
async function roll(token, from, heading, feet, state) {
    const size = canvas.grid.size;
    const [dx, dy] = VECTOR[heading];
    const diagonal = dx !== 0 && dy !== 0;
    let at = from;
    let used = 0;
    for (;;) {
        const cost = stepCost(diagonal, state.diagonals);
        if (used + cost > feet) break;
        const next = { x: at.x + dx * size, y: at.y + dy * size };
        const a = { x: at.x + size / 2, y: at.y + size / 2 }, b = { x: next.x + size / 2, y: next.y + size / 2 };
        if (CONFIG.Canvas.polygonBackends.move.testCollision(a, b, { type: "move", mode: "any" })) break;
        at = next;
        used += cost;
        if (diagonal) state.diagonals += 1;
    }
    state.used += used;
    return at;
}

/** The skates' movement, once: route, the turn's check, the roll, the jump offered. */
async function skate(actor, spec, title) {
    const token = actor.getActiveTokens?.(true, true)?.[0];
    if (!token) return;
    const feet = landSpeed(actor) * (Number(spec.times) || 2);
    const route = await askRoute(title, feet);
    if (!route?.heading) return;
    let heading = route.heading;
    let first = route.feet;
    let second = 0;
    let turnTo = null;
    if (route.turnTo && route.turnAfter > 0 && route.turnAfter < route.feet) {
        if (!turnAllowed(route.heading, route.turnTo)) {
            ui.notifications?.warn(t("Skates.TooSharp"));
        } else {
            const check = await actor.skills?.acrobatics?.roll({ dc: { value: Number(spec.turnDc) || 20 }, skipDialog: true, label: t("Skates.Turn") });
            if ((check?.degreeOfSuccess ?? 0) >= 2) { first = route.turnAfter; second = route.feet - route.turnAfter; turnTo = route.turnTo; }
            else await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("Skates.NoTurn", { actor: actor.name })}</p>` });
        }
    }
    const start = { x: token._source.x, y: token._source.y };
    const state = { diagonals: 0, used: 0 };
    const mid = await roll(token, start, heading, first, state);
    let end = mid;
    if (turnTo && second > 0 && (mid.x !== start.x || mid.y !== start.y || first === 0)) { end = await roll(token, mid, turnTo, route.feet - state.used, state); heading = turnTo; }
    const path = [mid, end].filter((p, i, all) => i === 0 || p.x !== all[i - 1].x || p.y !== all[i - 1].y);
    for (const point of path) await token.update(point, { animate: false, [LIB_ID]: { skates: true } });
    const moved = state.used;
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("Skates.Rolled", { actor: actor.name, feet: moved })}</p>` });
    const effect = skatingOf(actor);
    if (effect) await effect.setFlag(LIB_ID, `${SKATING}.heading`, heading);
    await lockGround(actor, title);
    // "just after the activation ends": a High Jump or Long Jump, no Stride first.
    const jump = await foundry.applications.api.DialogV2.confirm({ window: { title }, content: `<p>${t("Skates.Jump", { actor: actor.name, heading: t(`PlacedObject.Compass.${heading}`) })}</p>`, rejectClose: false });
    if (!jump) return;
    const { applyJump } = await import("../riders/leap.mjs");
    const { applyRiderList } = await import("../riders/apply.mjs");
    const context = { originActor: actor, actor, target: token, originToken: token, item: { name: title }, notes: [], created: [], moves: [], message: { id: `skates-${token.id}-${game.time.worldTime}` }, adjustments: [], prompts: [], choices: [] };
    await applyJump({ apply: { type: "jump" } }, context, applyRiderList);
    if (context.notes.length) await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: context.notes.map((n) => `<p>${n}</p>`).join("") });
}

async function lockGround(actor, title) {
    const old = actor.itemTypes.effect.filter((e) => e.flags?.[LIB_ID]?.[LOCK]).map((e) => e.id);
    if (old.length) await actor.deleteEmbeddedDocuments("Item", old);
    await actor.createEmbeddedDocuments("Item", [{
        type: "effect", name: t("Skates.Locked", { name: title }), img: "icons/svg/net.svg",
        system: { duration: { value: 1, unit: "rounds", expiry: "turn-end", sustained: false }, start: { value: game.time.worldTime }, tokenIcon: { show: true }, rules: [] },
        flags: { [LIB_ID]: { [LOCK]: true } },
    }]);
}

async function after(_cast, item) {
    const spec = configOf(item, KEY);
    const actor = item?.actor;
    if (!spec || !actor) return;
    const name = item.name;
    await actor.deleteEmbeddedDocuments("Item", actor.items.filter((i) => i.flags?.[LIB_ID]?.[SKATING] || i.flags?.[LIB_ID]?.[SUSTAIN]).map((i) => i.id));
    await actor.createEmbeddedDocuments("Item", [
        {
            type: "effect", name: t("Skates.Skating", { name }), img: item.img,
            system: { duration: { value: Number(spec.minutes) || 1, unit: "minutes", expiry: "turn-end", sustained: false }, start: { value: game.time.worldTime }, tokenIcon: { show: true }, rules: [] },
            flags: { [LIB_ID]: { [SKATING]: { spec, name, armed: false, sustainedSince: false, moved: turnKey() } } },
        },
        {
            type: "action", name: t("Skates.Sustain", { name }), img: item.img,
            system: { actionType: { value: "action" }, actions: { value: 1 }, traits: { value: ["concentrate"], rarity: "common" }, description: { value: `<p>${t("Skates.SustainText")}</p>` } },
            flags: { [LIB_ID]: { [SUSTAIN]: true } },
        },
    ]);
    await skate(actor, spec, name);
}

async function sustained(_cast, item) {
    if (!item?.flags?.[LIB_ID]?.[SUSTAIN]) return;
    const actor = item.actor;
    const effect = skatingOf(actor);
    if (!effect) return;
    const record = effect.flags[LIB_ID][SKATING];
    const now = turnKey();
    await effect.setFlag(LIB_ID, `${SKATING}.sustainedSince`, true);
    // The first Sustain each turn, and not the turn it was activated: the activation again.
    if (record.moved === now) return;
    await effect.setFlag(LIB_ID, `${SKATING}.moved`, now);
    await skate(actor, record.spec, record.name);
}

async function end(actor) {
    const ids = actor.items.filter((i) => i.flags?.[LIB_ID]?.[SKATING] || i.flags?.[LIB_ID]?.[SUSTAIN]).map((i) => i.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
}

export const Skates = {
    register() {
        CastPipeline.after("wheels that carry their wearer", 46, after, { doors: ["consumable"] });
        CastPipeline.after("skates Sustained", 46, sustained, { doors: ["action"] });
    },
    registerHooks() {
        Hooks.on("preMoveToken", (token, movement, operation) => {
            if (operation?.forcedMovement || operation?.[LIB_ID]?.skates || !locked(token.actor)) return;
            const actions = (movement?.passed?.waypoints ?? movement?.pending?.waypoints ?? []).map((w) => w.action).filter(Boolean);
            if (actions.length && actions.every((a) => GROUND_FREE.has(a))) return;
            ui.notifications?.warn(t("Skates.NoGround", { actor: token.name }));
            return false;
        });
        // A turn that went by with no Sustain, after the one it began in, ends the activation — seen as the next turn begins.
        Hooks.on("pf2e.startTurn", async (combatant) => {
            if (game.users.activeGM?.id !== game.user.id) return;
            const actor = combatant?.actor;
            const effect = skatingOf(actor);
            if (!effect) return;
            const record = effect.flags[LIB_ID][SKATING];
            if (record.armed && !record.sustainedSince) {
                await end(actor);
                await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("Skates.Ends", { actor: actor.name, name: record.name })}</p>` });
                return;
            }
            await effect.update({ [`flags.${LIB_ID}.${SKATING}.armed`]: true, [`flags.${LIB_ID}.${SKATING}.sustainedSince`]: false });
        });
        Hooks.on("deleteItem", async (item) => {
            if (item.type !== "effect" || !item.flags?.[LIB_ID]?.[SKATING] || !item.actor || game.users.activeGM?.id !== game.user.id) return;
            const ids = item.actor.itemTypes.action.filter((a) => a.flags?.[LIB_ID]?.[SUSTAIN]).map((a) => a.id);
            if (ids.length) await item.actor.deleteEmbeddedDocuments("Item", ids);
        });
    },
};
