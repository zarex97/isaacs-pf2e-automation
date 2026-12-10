import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { placeArea, discardArea } from "../targeting/place.mjs";

/**
 * Mines laid on the board (`mines`, 1.8.0). *Xidao Sea Mine Drop*: "You've rigged your armor innovation with a gizmo that
 * can safely synthesize two sea mines a day. You must be submerged in water to use this action, and the mines only detonate
 * if they're underwater. You off-load a mine onto an unoccupied square within your reach. The mine is primed to explode
 * when a Small or larger creature moves into its square or when you Interact to Activate your gizmo's remote detonation
 * button, which explodes a single mine up to 50 feet away. As a 1-minute activity, you can hide a mine. Creatures can detect
 * a hidden mine as they would any trap or hazard, using your Craft DC as the Stealth DC. If you don't Conceal the mine, its
 * position is obvious. Any creature in a 5-foot emanation around the mine when it detonates takes … damage, with a basic
 * Reflex save against your class DC. The bludgeoning damage of your mines increases by 1d4 at 8th level and every 2 levels
 * thereafter. Any mines that haven't detonated when you make your daily preparations become inert and harmless. Unstable
 * Function … You create up to 3 additional sea mines that you can immediately deploy in different unoccupied spaces up to
 * 30 feet away."
 *
 * `mines: { perDay, minSize, remote, extra, extraRange, submerged, piercing }` on the feat:
 *
 *  - `perDay` mines a day, kept on the feat and refilled at a night's rest; a use with none left is refused unless the
 *    trait choice made it unstable (it spends one if any remain);
 *  - `submerged`: the use asks whether its user is underwater, and is refused if not; its mines are laid underwater;
 *  - one mine on an unoccupied square within reach, and when unstable up to `extra` more within `extraRange` feet, each a
 *    one-square Region whose `mine` behavior detonates it when a creature of `minSize` or larger moves in;
 *  - a detonation: everyone within 5 feet saves basic Reflex against the class DC, `floor(level / 2)`d4 bludgeoning and
 *    1d4 piercing, rolled once; the Region goes;
 *  - granted: *Detonate Sea Mine* (an Interact, any of its mines within `remote` feet) and *Hide Sea Mine* (1 minute: the
 *    Region shown to the GM only, its Stealth DC — the Crafting DC — whispered);
 *  - at a night's rest its mines go.
 */

export const MINE = "mine";
const LEFT = "minesLeft";
const GRANTED = "mineAction";
const SIZES = ["tiny", "sm", "med", "lg", "huge", "grg"];

/** Whether a creature of `size` sets a mine off. Pure. */
export function detonatesFor(size, minSize = "sm") {
    return SIZES.indexOf(size ?? "med") >= SIZES.indexOf(minSize);
}

/** The bludgeoning dice at a level: 1d4 per two levels, rounded down — 3d4 at 6th, 4d4 at 8th. Pure. */
export function mineDice(level) {
    return Math.max(1, Math.floor((Number(level) || 0) / 2));
}

/** Whether a laying may go ahead: unstable always, stable only with a mine left. Pure. */
export function mayLay(left, unstable) {
    return unstable || (Number(left) || 0) > 0;
}

const tokenOf = (actor) => actor?.getActiveTokens?.(true, false).find((t) => t.document?.parent === canvas?.scene) ?? null;
const featOf = (actor) => actor?.items?.find((i) => configOf(i, "mines"));
const minesOf = (actorUuid) => (canvas?.scene?.regions ?? []).filter((r) => r.getFlag(LIB_ID, MINE)?.owner === actorUuid);
const unstableChosen = (item) => item?.actor?.getFlag(LIB_ID, `castChoices.${item.id}`)?.trait === "with";

function occupied(point) {
    const size = canvas.grid.size;
    return canvas.tokens.placeables.some((token) => {
        const { x, y, width, height } = token.document;
        return point.x >= x && point.x < x + width * size && point.y >= y && point.y < y + height * size;
    });
}

/** One square, placed by the user, within `feet` of `from`, unoccupied and not among `taken`. */
export async function placeSquare(item, from, feet, taken = []) {
    for (let tries = 0; tries < 5; tries++) {
        // A placement after a dialog: the Regions layer may no longer be the active one, and a placement there returns at once.
        if (!canvas.regions.active) canvas.regions.activate();
        const regions = await placeArea({ item, area: { type: "square", value: 5 } }, from);
        if (!regions?.length) return null;
        const shape = regions[0].shapes[0];
        await discardArea(regions);
        // The preview's rectangle hangs from the pointer (its anchor is its corner): the square most of it covers.
        const size = canvas.grid.size;
        const at = { x: Math.floor((shape.x + (shape.width ?? size) / 2 - 1) / size) * size, y: Math.floor((shape.y + (shape.height ?? size) / 2 - 1) / size) * size };
        const centre = { x: at.x + size / 2, y: at.y + size / 2 };
        const distance = canvas.grid.measurePath([from.center, centre]).distance;
        if (distance > feet) { ui.notifications?.warn(t("Mines.TooFar", { feet })); continue; }
        if (occupied(centre) || taken.some((p) => p.x === at.x && p.y === at.y)) { ui.notifications?.warn(t("Mines.Occupied")); continue; }
        return at;
    }
    return null;
}

async function lay(actor, item, at, regionBehaviorType, spec = {}) {
    const size = canvas.grid.size;
    const [region] = await canvas.scene.createEmbeddedDocuments("Region", [{
        name: t("Mines.Name", { item: item.name, actor: actor.name }),
        shapes: [{ type: "rectangle", x: at.x, y: at.y, width: size, height: size, rotation: 0 }],
        color: "#2f6f8f",
        visibility: CONST.REGION_VISIBILITY.ALWAYS,
        behaviors: [{ type: regionBehaviorType, name: t("Mines.Behavior"), system: { role: "mine", events: ["tokenMoveIn"] } }],
        flags: { [LIB_ID]: { [MINE]: {
            owner: actor.uuid, item: item.uuid, name: item.name, underwater: true, hidden: false,
            // A gadget's own numbers (*Explosive Mine*), carried on the mine: the item is used up as it is laid.
            damage: spec.damage ?? null, dc: spec.dc ?? null, radius: spec.radius ?? 5, minSize: spec.minSize ?? "sm",
        } } },
    }]);
    await concealIfRolled(actor, region);
    await offerGM(region);
    return region;
}

/** *Explosive Mine*: "you or an ally can try to use Stealth to Conceal an Object before you Activate the mine" — a Conceal an
 * Object rolled in the last minute by its user hides the mine, its total the DC to spot it. */
async function concealIfRolled(actor, region) {
    const recent = [...game.messages].reverse().find((m) => m.actor === actor && (m.flags?.pf2e?.context?.options ?? []).includes("action:conceal-an-object")
        && (Date.now() - (m.timestamp ?? 0)) < 60_000);
    const dc = recent?.rolls?.[0]?.total;
    if (!Number.isFinite(dc)) return;
    await region.update({ visibility: CONST.REGION_VISIBILITY.GAMEMASTER, [`flags.${LIB_ID}.${MINE}.hidden`]: true });
    await ChatMessage.create({ whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id), content: `<p>${t("Mines.Hidden", { name: region.name, dc })}</p>` });
}

/** "it could happen if a creature intentionally places pressure on the square from a distance": the GM's own trigger. */
async function offerGM(region) {
    await ChatMessage.create({
        whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id),
        content: `<p>${t("Mines.GMControl", { name: region.name })}</p><div class="isaacs-automation-choice"><button type="button" data-action="isaacs-automation-mine-fire">${t("Mines.Fire")}</button></div>`,
        flags: { [LIB_ID]: { mineRegion: region.uuid } },
    });
}

/** A mine goes off: everyone within 5 feet saves; the mine is gone. */
export async function detonate(region) {
    const payload = region?.getFlag(LIB_ID, MINE);
    if (!payload) return;
    const owner = await fromUuid(payload.owner);
    const item = payload.item ? await fromUuid(payload.item) : null;
    if (!payload.underwater) {
        await ChatMessage.create({ content: `<p>${t("Mines.Dry", { name: region.name })}</p>` });
        return;
    }
    const shape = region.shapes[0];
    const centre = { x: shape.x + shape.width / 2, y: shape.y + shape.height / 2 };
    const radius = Number(payload.radius) || 5;
    const caught = canvas.tokens.placeables.filter((token) => token.actor && canvas.grid.measurePath([centre, token.center]).distance <= radius);
    await region.delete();
    const { applyRiderList, postNotes } = await import("../riders/apply.mjs");
    const message = { id: `mine-${region.id}` };
    const parts = Array.isArray(payload.damage) ? payload.damage : [{ formula: `${mineDice(owner?.level)}d4`, type: "bludgeoning" }, { formula: "1d4", type: "piercing" }];
    const rider = { apply: { type: "area-damage", save: "reflex", dc: payload.dc ?? "class", parts } };
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: owner }), content: `<p>${t("Mines.Detonates", { name: region.name, count: caught.length, feet: radius })}</p>` });
    for (const token of caught) {
        const context = { originActor: owner, actor: token.actor, target: token.document, eventTarget: token.document, item, message, adjustments: [], notes: [], prompts: [], choices: [], moves: [] };
        await applyRiderList([rider], context);
        if (context.notes.length) await postNotes({ notes: context.notes, item, originActor: owner, actor: token.actor, outcome: null });
    }
}

/** A creature moved onto a mine: Small or larger sets it off. Run by the lingering behavior's `mine` role. */
export async function entered(region, tokenDocument) {
    const payload = region?.getFlag(LIB_ID, MINE);
    const owner = payload ? await fromUuid(payload.owner) : null;
    const spec = configOf(featOf(owner), "mines") ?? {};
    if (!payload || !detonatesFor(tokenDocument?.actor?.size, payload.minSize ?? spec.minSize ?? "sm")) return;
    await detonate(region);
}

async function before(item) {
    const spec = configOf(item, "mines");
    if (!spec || !item?.actor) return true;
    if (spec.submerged) {
        const under = await foundry.applications.api.DialogV2.confirm({ window: { title: item.name }, content: `<p>${t("Mines.Submerged", { actor: item.actor.name })}</p>`, rejectClose: false });
        if (!under) { ui.notifications?.warn(t("Mines.NotSubmerged", { name: item.name })); return false; }
    }
    if (spec.perDay === undefined) return true;
    const left = item.getFlag(LIB_ID, LEFT) ?? spec.perDay ?? 0;
    if (!mayLay(left, unstableChosen(item))) { ui.notifications?.warn(t("Mines.NoneLeft", { name: item.name })); return false; }
    return true;
}

async function after(_cast, item) {
    const spec = configOf(item, "mines");
    const actor = item?.actor;
    const from = tokenOf(actor);
    if (!spec || !actor || !from) return;
    const { BEHAVIOR_TYPE } = await import("../targeting/lingering.mjs");
    const taken = [];
    const reach = Number(actor.getReach?.({ action: "interact" })) || 5;
    const first = await placeSquare(item, from, reach, taken);
    if (first) { taken.push(first); await lay(actor, item, first, BEHAVIOR_TYPE, spec); }
    if (unstableChosen(item)) {
        for (let n = 0; n < (Number(spec.extra) || 0); n++) {
            const more = await foundry.applications.api.DialogV2.confirm({ window: { title: item.name }, content: `<p>${t("Mines.Another", { n: n + 1, max: spec.extra })}</p>`, rejectClose: false });
            if (!more) break;
            const at = await placeSquare(item, from, Number(spec.extraRange) || 30, taken);
            if (!at) break;
            taken.push(at);
            await lay(actor, item, at, BEHAVIOR_TYPE, spec);
        }
    }
    if (spec.perDay === undefined) return;
    const left = item.getFlag(LIB_ID, LEFT) ?? spec.perDay ?? 0;
    if (left > 0) await item.setFlag(LIB_ID, LEFT, left - 1);
}

async function pickMine(title, mines) {
    const rows = mines.map((m, i) => `<option value="${i}">${foundry.utils.escapeHTML(m.name)} (${m.shapes[0].x}, ${m.shapes[0].y})</option>`).join("");
    const answer = await foundry.applications.api.DialogV2.prompt({
        window: { title }, content: `<select name="pick">${rows}</select>`,
        ok: { label: t("Mines.Choose"), callback: (_e, button) => button.form.elements.pick.value }, rejectClose: false,
    });
    return answer === null || answer === undefined ? null : mines[Number(answer)] ?? null;
}

async function granted(_cast, item) {
    const kind = item?.getFlag?.(LIB_ID, GRANTED);
    const actor = item?.actor;
    if (!kind || !actor) return;
    const spec = configOf(featOf(actor), "mines") ?? {};
    const from = tokenOf(actor);
    const near = (feet) => minesOf(actor.uuid).filter((m) => from && canvas.grid.measurePath([from.center, { x: m.shapes[0].x + m.shapes[0].width / 2, y: m.shapes[0].y + m.shapes[0].height / 2 }]).distance <= feet);
    if (kind === "detonate") {
        const mines = near(Number(spec.remote) || 50);
        if (!mines.length) { ui.notifications?.warn(t("Mines.NoneNear", { feet: spec.remote ?? 50 })); return; }
        const mine = await pickMine(item.name, mines);
        if (mine) await detonate(mine);
        return;
    }
    if (kind === "hide") {
        const mines = minesOf(actor.uuid).filter((m) => !m.getFlag(LIB_ID, MINE)?.hidden);
        if (!mines.length) return;
        const mine = await pickMine(item.name, mines);
        if (!mine) return;
        await mine.update({ visibility: CONST.REGION_VISIBILITY.GAMEMASTER, [`flags.${LIB_ID}.${MINE}.hidden`]: true });
        const dc = actor.skills?.crafting?.dc?.value;
        await ChatMessage.create({ whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id), content: `<p>${t("Mines.Hidden", { name: mine.name, dc })}</p>` });
    }
}

async function grant(feat, userId) {
    if (!configOf(feat, "mines") || configOf(feat, "mines").perDay === undefined || userId !== game.user.id || !feat.actor) return;
    const actor = feat.actor;
    if (actor.itemTypes.action.some((a) => a.getFlag(LIB_ID, GRANTED))) return;
    const make = (kind, name, text, actionType, actions, traits) => ({
        type: "action", name: t(name), img: feat.img,
        system: { actionType: { value: actionType }, actions: { value: actions }, traits: { value: traits, rarity: "common" }, description: { value: `<p>${t(text)}</p>` } },
        flags: { [LIB_ID]: { [GRANTED]: kind } },
    });
    await actor.createEmbeddedDocuments("Item", [
        make("detonate", "Mines.DetonateName", "Mines.DetonateText", "action", 1, ["manipulate"]),
        make("hide", "Mines.HideName", "Mines.HideText", "passive", null, ["exploration", "manipulate"]),
    ]);
}

async function rest(actor) {
    if (game.users?.activeGM?.id !== game.user?.id) return;
    const feat = featOf(actor);
    if (!feat) return;
    const spec = configOf(feat, "mines");
    for (const mine of minesOf(actor.uuid)) await mine.delete();
    await feat.setFlag(LIB_ID, LEFT, Number(spec.perDay) || 0);
}

export const Mines = {
    register() {
        CastPipeline.before("a mine needs water and a mine left", 12, before, { doors: ["action", "feat", "consumable"] });
        CastPipeline.after("mines laid", 47, after, { doors: ["action", "feat", "consumable"] });
        CastPipeline.after("a mine detonated or hidden", 48, granted, { doors: ["action"] });
    },

    registerHooks() {
        Hooks.on("createItem", (item, _options, userId) => void grant(item, userId));
        Hooks.on("deleteItem", async (item, _options, userId) => {
            if (userId !== game.user.id || !configOf(item, "mines") || !item.actor) return;
            const ids = item.actor.itemTypes.action.filter((a) => a.getFlag(LIB_ID, GRANTED)).map((a) => a.id);
            if (ids.length) await item.actor.deleteEmbeddedDocuments("Item", ids);
        });
        Hooks.on("pf2e.restForTheNight", (actor) => void rest(actor));
        Hooks.on("renderChatMessageHTML", (message, html) => {
            const uuid = message.flags?.[LIB_ID]?.mineRegion;
            const button = html.querySelector?.('[data-action="isaacs-automation-mine-fire"]');
            if (!uuid || !button) return;
            button.addEventListener("click", async () => {
                button.disabled = true;
                const region = await fromUuid(uuid);
                if (region) await detonate(region);
            });
        });
    },
};
