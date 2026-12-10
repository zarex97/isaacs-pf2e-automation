import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { Extensions } from "../targeting/extensions.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * A well of upturned gravity (1.8.0). *Gravity Inverter*: "creating a 10-foot-radius, 40-foot-tall cylinder of unstable
 * gravity that lasts for 4 rounds. All creatures and objects in the area when a gravity inverter is activated, who enter
 * the area, or who begin their turn in the area float upward 10 feet, stopping harmlessly if they collide with a solid
 * object or reach the top of the cylinder. While floating, a creature is Off-Guard and can't move unless they Push Off a
 * surface or Fly. Pushing Off is a single action that has the move trait, allowing the creature to move half its Speed in
 * a straight line through the area … At the end of the duration … all creatures floating fall to the ground, taking
 * falling damage as appropriate. Creatures who can fly are immune to this fall damage."
 *
 * `gravityWell: { radius, height, rounds, lift }` on an item with an area: where the area is placed a Region stands for
 * `rounds`; it lifts each creature in it `lift` feet as it is made, as one comes in and as one's turn begins there, never
 * above `height`. A floating creature carries an effect — off-guard — and a granted *Push Off*; any move of its token but
 * a flown one or a Push Off is refused. Out of the well, or when it ends, it falls: a hurting fall, or a harmless one for a
 * creature with a fly Speed.
 */

const KEY = "gravityWell";
const WELL = "gravityWell";
const FLOATING = "floatingIn";
const PUSH = "pushOff";
const COMPASS = { n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0], nw: [-1, -1] };
const isActiveGM = () => game.users.activeGM?.id === game.user.id;

/** The height after a lift, never above the top. Pure. */
export function lifted(elevation, lift, top) {
    return Math.min(Number(top) || 40, (Number(elevation) || 0) + (Number(lift) || 10));
}

/** How far a Push Off goes: half the land Speed, in whole squares. Pure. */
export function pushOffFeet(speed) {
    return Math.floor((Number(speed) || 0) / 2 / 5) * 5;
}

const wells = (scene = canvas.scene) => [...(scene?.regions ?? [])].filter((r) => r.flags?.[LIB_ID]?.[WELL]);
const centreOf = (token) => {
    const size = canvas.grid.size;
    return { x: token._source.x + (token.width * size) / 2, y: token._source.y + (token.height * size) / 2, elevation: 0 };
};
const inside = (region, token) => region.testPoint(centreOf(token));
const floatingEffect = (actor, region) => actor?.itemTypes?.effect?.find((e) => e.flags?.[LIB_ID]?.[FLOATING] === region.uuid) ?? null;
const canFly = (actor) => !!(actor?.system?.movement?.speeds?.fly?.value ?? actor?.attributes?.speed?.otherSpeeds?.find?.((s) => s.type === "fly"));

async function lift(region, token) {
    const spec = region.flags[LIB_ID][WELL];
    const to = lifted(token._source.elevation, spec.lift, spec.height);
    if (to !== token._source.elevation) await token.update({ elevation: to }, { [LIB_ID]: { gravity: true } });
    const actor = token.actor;
    if (!actor || floatingEffect(actor, region)) return;
    const offGuard = game.pf2e?.ConditionManager?.getCondition?.("off-guard");
    const uuid = offGuard?.sourceId ?? offGuard?._stats?.compendiumSource ?? null;
    const [effect] = await actor.createEmbeddedDocuments("Item", [{
        type: "effect", name: t("Gravity.Floating", { name: spec.name }), img: spec.img ?? "icons/svg/upgrade.svg",
        system: { rules: uuid ? [{ key: "GrantItem", uuid, onDeleteActions: { grantee: "restrict" } }] : [], duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, tokenIcon: { show: true } },
        flags: { [LIB_ID]: { [FLOATING]: region.uuid } },
    }]);
    await actor.createEmbeddedDocuments("Item", [{
        type: "action", name: t("Gravity.PushOff"), img: "icons/svg/wingfoot.svg",
        system: { actionType: { value: "action" }, actions: { value: 1 }, traits: { value: ["move"], rarity: "common" }, description: { value: `<p>${t("Gravity.PushOffText")}</p>` } },
        flags: { [LIB_ID]: { [PUSH]: effect?.id ?? null, [FLOATING]: region.uuid } },
    }]);
}

/** No longer floating: the effect and Push Off go, and it falls — harmlessly for a flier. */
async function drop(region, token) {
    const actor = token.actor;
    const effect = floatingEffect(actor, region);
    if (!effect) return;
    const actions = actor.itemTypes.action.filter((a) => a.flags?.[LIB_ID]?.[FLOATING] === region.uuid).map((a) => a.id);
    await actor.deleteEmbeddedDocuments("Item", [effect.id, ...actions]);
    if (!(Number(token._source.elevation) > 0)) return;
    const { applyRiderList } = await import("../riders/apply.mjs");
    const flier = canFly(actor);
    const context = { originActor: actor, actor, target: token, eventTarget: token, item: null, message: { id: `gravity-${region.id}-${token.id}-${game.time.worldTime}` }, adjustments: [], notes: [], prompts: [], choices: [], moves: [], created: [] };
    await applyRiderList([{ apply: { type: "fall", feet: 1000, hurts: !flier } }], context);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t(flier ? "Gravity.FallsFlying" : "Gravity.Falls", { actor: actor.name })}</p>${context.notes.map((n) => `<p>${n}</p>`).join("")}` });
}

async function made(config, regions) {
    const spec = configOf(config?.item, KEY);
    if (!spec || !regions?.length || !(game.user.isGM || isActiveGM())) return;
    const shape = regions[0].toObject().shapes[0];
    const size = canvas.grid.size;
    const feet = Number(spec.radius) || 10;
    const r = (feet / (canvas.scene.grid.distance || 5)) * size;
    const cx = shape.x + (shape.type === "rectangle" ? (shape.width ?? 0) / 2 : 0);
    const cy = shape.y + (shape.type === "rectangle" ? (shape.height ?? 0) / 2 : 0);
    const [region] = await canvas.scene.createEmbeddedDocuments("Region", [{
        name: config.item.name,
        shapes: [{ type: "circle", x: cx, y: cy, radius: r }],
        elevation: { bottom: null, top: Number(spec.height) || 40 },
        color: "#6a5acd",
        visibility: CONST.REGION_VISIBILITY.ALWAYS,
        flags: { [LIB_ID]: { [WELL]: { name: config.item.name, img: config.item.img, height: Number(spec.height) || 40, lift: Number(spec.lift) || 10, expiresAt: game.time.worldTime + (Number(spec.rounds) || 4) * 6 } } },
    }]);
    for (const token of canvas.scene.tokens) if (token.actor && inside(region, token)) await lift(region, token);
}

async function askHeading(title, feet) {
    const buttons = Object.keys(COMPASS).map((key) => ({ action: key, label: key.toUpperCase() }));
    const answer = await foundry.applications.api.DialogV2.wait({ window: { title }, content: `<p>${t("Gravity.Which", { feet })}</p>`, buttons, rejectClose: false });
    return COMPASS[answer] ?? null;
}

async function pushOff(_cast, item) {
    const regionUuid = item?.flags?.[LIB_ID]?.[FLOATING];
    if (!regionUuid || !item.flags[LIB_ID][PUSH]) return;
    const actor = item.actor;
    const token = actor?.getActiveTokens?.(true, true)?.[0];
    if (!token) return;
    const speed = Number(actor.system?.movement?.speeds?.land?.value ?? actor.attributes?.speed?.total) || 25;
    const feet = pushOffFeet(speed);
    const heading = await askHeading(item.name, feet);
    if (!heading) return;
    const size = canvas.grid.size;
    const squares = feet / (canvas.scene.grid.distance || 5);
    const to = { x: token._source.x + heading[0] * squares * size, y: token._source.y + heading[1] * squares * size };
    await token.update(to, { animate: false, [LIB_ID]: { pushOff: true } });
}

export const Gravity = {
    register() {
        Extensions.registerAfterAim("a gravity well", 22, made);
        CastPipeline.after("Push Off", 46, pushOff, { doors: ["action"] });
    },
    registerHooks() {
        // Floating: no move but a flown one or a Push Off.
        Hooks.on("preUpdateToken", (token, changes, options) => {
            if (changes.x === undefined && changes.y === undefined) return true;
            if (options?.[LIB_ID]?.pushOff || options?.[LIB_ID]?.gravity) return true;
            const floating = wells(token.parent).some((region) => floatingEffect(token.actor, region));
            if (!floating) return true;
            const flown = token.movementAction === "fly" || Object.values(options?.movement ?? {}).some((m) => (m?.waypoints ?? []).some((w) => w.action === "fly"));
            if (flown) return true;
            ui.notifications?.warn(t("Gravity.CannotMove", { actor: token.name }));
            return false;
        });
        // Coming in lifts; going out drops.
        Hooks.on("updateToken", async (token, changes) => {
            if (!isActiveGM() || (changes.x === undefined && changes.y === undefined) || !token.actor) return;
            for (const region of wells(token.parent)) {
                const isIn = inside(region, token);
                const floating = floatingEffect(token.actor, region);
                if (isIn && !floating) await lift(region, token);
                else if (!isIn && floating) await drop(region, token);
            }
        });
        Hooks.on("pf2e.startTurn", async (combatant) => {
            if (!isActiveGM()) return;
            const token = combatant?.token;
            if (!token?.actor) return;
            for (const region of wells(token.parent)) if (inside(region, token)) await lift(region, token);
        });
        Hooks.on("updateWorldTime", async (now) => {
            if (!isActiveGM()) return;
            for (const region of wells()) {
                if (now < region.flags[LIB_ID][WELL].expiresAt) continue;
                for (const token of canvas.scene.tokens) if (floatingEffect(token.actor, region)) await drop(region, token);
                await region.delete();
                await ChatMessage.create({ content: `<p>${t("Gravity.Fades", { name: region.name })}</p>` });
            }
        });
    },
};
