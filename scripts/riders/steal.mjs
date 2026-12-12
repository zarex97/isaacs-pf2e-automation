import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { flagOf } from "../lib/flags.mjs";
import { degreeOf } from "../lib/degree.mjs";
import { RiderExtensions } from "./extensions.mjs";

/**
 * Things taken by a spell (apply type `steal`, 1.9.0). *Mad Monkeys*' Flagrant Burglary: "The monkeys try to Steal any one
 * item from one creature in the area. Use your spell DC − 10 as the monkeys' Thievery modifier … the victim knows what
 * item the monkeys were trying to take and whether it was taken. Getting a stolen item from the monkeys — even for the
 * caster — requires Stealing it from them or Disarming them, using your spell DC. When the spell ends, any stolen items
 * fall to the ground in any square of the spell's area you choose."
 *
 * Run as a `self` rider on the cast's lingering area: the creature and the item are asked, the Steal rolls d20 + (the
 * spell DC − 10) against the victim's Perception DC, and a success moves one of the item into the area (`stolen` on its
 * lingering flag). The victim's owners are whispered what was tried and whether it was taken. The card carries a *Take it
 * back* button: a selected creature's Thievery (Steal) or Athletics (Disarm) against the spell DC takes one item back. As
 * the area goes, its caster picks a square of it and what is left lands there as a pile (a loot actor's token).
 */

const FLAG = "lingering";
const CARD = "stolenGoods";

/** The area this cast left on the scene, or null. */
function areaOf(scene, item, caster) {
    const id = (item?.original ?? item)?.uuid;
    return scene?.regions?.find((region) => {
        const payload = flagOf(region, FLAG);
        return payload?.itemUuid === id && payload?.originUuid === caster?.uuid;
    }) ?? null;
}

/** What may be stolen: a physical item of light Bulk or less. Pure over the item. */
export function stealable(item) {
    if (!item?.isOfType?.("physical")) return false;
    const bulk = item.bulk?.value ?? item.system?.bulk?.value ?? 0;
    return Number(bulk) <= 0.1 && !(item.isOfType?.("armor") && item.isWorn);
}

async function choose(title, prompt, options) {
    if (!options.length) return null;
    return foundry.applications.api.DialogV2.prompt({
        window: { title },
        content: `<p>${prompt}</p><select name="pick">${options.map((o) => `<option value="${o.value}">${foundry.utils.escapeHTML(o.label)}</option>`).join("")}</select>`,
        ok: { callback: (_event, button) => button.form.elements.pick.value },
        rejectClose: false,
    });
}

function whisperTo(actor) {
    return game.users.filter((user) => user.isGM || actor?.testUserPermission?.(user, "OWNER")).map((user) => user.id);
}

/** The square centres a shape covers, on its scene's grid. */
function squaresOf(shape, scene) {
    const size = scene.grid.size;
    const box = shape.type === "circle"
        ? { x: shape.x - shape.radius, y: shape.y - shape.radius, w: shape.radius * 2, h: shape.radius * 2 }
        : { x: shape.x, y: shape.y, w: shape.width ?? size, h: shape.height ?? size };
    const out = [];
    for (let x = Math.floor(box.x / size) * size; x < box.x + box.w; x += size) {
        for (let y = Math.floor(box.y / size) * size; y < box.y + box.h; y += size) {
            const centre = { x: x + size / 2, y: y + size / 2 };
            const inside = shape.type === "circle" ? Math.hypot(centre.x - shape.x, centre.y - shape.y) <= shape.radius : true;
            if (inside) out.push({ x, y });
        }
    }
    return out;
}

export const Steal = {
    register() {
        RiderExtensions.registerApplyType("steal", (rider, context) => Steal.attempt(rider, context));
    },

    async attempt(_rider, context) {
        const caster = context.originActor;
        const item = context.item;
        const scene = canvas?.scene;
        const region = areaOf(scene, item, caster);
        if (!region) return;
        const inside = scene.tokens.filter((token) => token.actor && token.object && region.testPoint({ ...token.object.center, elevation: token.elevation ?? 0 })
            && token.actor.items.some(stealable));
        const name = flagOf(region, FLAG)?.name ?? item?.name ?? "";
        const victimId = await choose(name, t("Steal.Whom"), inside.map((token) => ({ value: token.id, label: token.name })));
        const victim = victimId ? scene.tokens.get(victimId) : null;
        if (!victim) return;
        const goodsId = await choose(name, t("Steal.What", { name: victim.name }), victim.actor.items.filter(stealable).map((i) => ({ value: i.id, label: i.name })));
        const goods = goodsId ? victim.actor.items.get(goodsId) : null;
        if (!goods) return;
        const spellDc = item?.spellcasting?.statistic?.dc?.value ?? RiderExtensions.statistic(caster, "spellcasting")?.dc?.value ?? 10;
        const dc = victim.actor.perception?.dc?.value ?? victim.actor.system?.perception?.dc ?? 10;
        const roll = await new Roll(`1d20 + ${spellDc - 10}`).evaluate();
        const degree = degreeOf({ dieValue: roll.dice[0]?.total ?? 10, total: roll.total, dc });
        const taken = degree.value >= 2;
        await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: caster }), flavor: t("Steal.Roll", { name, item: goods.name, victim: victim.name, dc }) });
        if (taken) {
            const one = { ...goods.toObject(), _id: undefined };
            foundry.utils.setProperty(one, "system.quantity", 1);
            if ((goods.quantity ?? 1) > 1) await goods.update({ "system.quantity": goods.quantity - 1 });
            else await goods.delete();
            const stolen = [...(flagOf(region, FLAG)?.stolen ?? []), one];
            await region.setFlag(LIB_ID, `${FLAG}.stolen`, stolen);
            await ChatMessage.create({
                speaker: ChatMessage.getSpeaker({ actor: caster }),
                content: `<p>${t("Steal.Taken", { name, item: goods.name, victim: victim.name })}</p><button type="button" data-action="isaacs-automation-steal-back">${t("Steal.Back")}</button>`,
                flags: { [LIB_ID]: { [CARD]: { regionUuid: region.uuid, dc: spellDc } } },
            });
        }
        // "The victim knows what item the monkeys were trying to take and whether it was taken."
        await ChatMessage.create({
            speaker: ChatMessage.getSpeaker({ actor: caster }),
            whisper: whisperTo(victim.actor),
            content: `<p>${t(taken ? "Steal.VictimTaken" : "Steal.VictimKept", { name, item: goods.name, victim: victim.name })}</p>`,
        });
    },

    registerHooks() {
        // A selected creature tries to take something back: Steal (Thievery) or Disarm (Athletics) against the spell DC.
        Hooks.on("renderChatMessageHTML", (message, html) => {
            const spec = flagOf(message, CARD);
            const button = spec?.regionUuid && html?.querySelector?.('[data-action="isaacs-automation-steal-back"]');
            if (!button || button.dataset.bound) return;
            button.dataset.bound = "1";
            button.addEventListener("click", async () => {
                const region = fromUuidSync(spec.regionUuid);
                const stolen = flagOf(region, FLAG)?.stolen ?? [];
                const token = canvas.tokens?.controlled?.[0];
                if (!region || !stolen.length) return ui.notifications.warn(t("Steal.Nothing"));
                if (!token?.actor) return ui.notifications.warn(t("Steal.Select"));
                const index = Number(await choose(region.name, t("Steal.Which"), stolen.map((s, i) => ({ value: String(i), label: s.name })))) ;
                if (!Number.isInteger(index) || !stolen[index]) return;
                const how = await foundry.applications.api.DialogV2.wait({
                    window: { title: region.name },
                    content: `<p>${t("Steal.How")}</p>`,
                    buttons: [{ action: "thievery", label: t("Steal.Steal") }, { action: "athletics", label: t("Steal.Disarm") }],
                    rejectClose: false,
                });
                if (!how) return;
                const roll = await token.actor.skills?.[how]?.roll({ dc: { value: spec.dc }, skipDialog: true, label: t("Steal.TakeBack", { item: stolen[index].name }) });
                if ((roll?.degreeOfSuccess ?? 0) < 2) return;
                await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: token.document }), content: `<p>${t("Steal.Retaken", { name: token.name, item: stolen[index].name })}</p>`, flags: { [LIB_ID]: { stolenBack: { regionUuid: spec.regionUuid, index, toUuid: token.actor.uuid } } } });
            });
        });
        // Settled by the active GM: the item goes to the one who took it.
        Hooks.on("createChatMessage", async (message) => {
            if (game.users?.activeGM?.id !== game.user?.id) return;
            const spec = flagOf(message, "stolenBack");
            const region = spec ? fromUuidSync(spec.regionUuid) : null;
            const to = spec ? fromUuidSync(spec.toUuid) : null;
            const stolen = [...(flagOf(region, FLAG)?.stolen ?? [])];
            if (!region || !to || !stolen[spec.index]) return;
            const [back] = stolen.splice(spec.index, 1);
            await region.setFlag(LIB_ID, `${FLAG}.stolen`, stolen);
            await to.createEmbeddedDocuments("Item", [back]);
        });
        // The spell over: what is left falls in a square of the area its caster picks.
        Hooks.on("preDeleteRegion", (region) => {
            const stolen = flagOf(region, FLAG)?.stolen ?? [];
            if (!stolen.length || game.users?.activeGM?.id !== game.user?.id) return;
            const payload = flagOf(region, FLAG);
            const shape = region.toObject().shapes[0];
            void Steal.drop(region.parent, shape, stolen, payload);
        });
    },

    async drop(scene, shape, stolen, payload) {
        const squares = squaresOf(shape, scene);
        if (!squares.length) return;
        const origin = payload?.originTokenUuid ? fromUuidSync(payload.originTokenUuid) : null;
        const here = origin ? { x: origin.x, y: origin.y } : squares[0];
        const label = (sq) => t("Steal.Square", { dx: (sq.x - here.x) / scene.grid.size, dy: (sq.y - here.y) / scene.grid.size });
        const picked = squares.length === 1 ? 0 : Number(await choose(payload?.name ?? "", t("Steal.Where"), squares.map((sq, i) => ({ value: String(i), label: label(sq) }))));
        const at = squares[Number.isInteger(picked) ? picked : 0] ?? squares[0];
        const [pile] = await Actor.createDocuments([{ type: "loot", name: t("Steal.Pile", { name: payload?.name ?? "" }), img: "icons/containers/bags/sack-simple-leather-brown.webp" }]);
        if (!pile) return;
        await pile.createEmbeddedDocuments("Item", stolen);
        const token = await pile.getTokenDocument({ x: at.x, y: at.y });
        await scene.createEmbeddedDocuments("Token", [token.toObject()]);
    },
};
