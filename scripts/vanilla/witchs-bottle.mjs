import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { ActorPreparation } from "../lib/actor-preparation.mjs";
import { Relay } from "../riders/relay.mjs";
import { askOwner } from "./would-take-damage.mjs";
import { AreaTargeting } from "../targeting/index.mjs";

/**
 * A hex in a bottle (`bottlesHex`, 1.9.0). *Witch's Bottle*: "You spend 10 minutes and 1 Focus Point brewing a special
 * potion containing the power of one of your hexes that targets a creature. A creature that consumes this potion is
 * targeted by the hex. If the hex has a sustained duration and you have Cackle, you can cast cackle into the bottle just
 * before you seal it. If you do, the hex's duration is extended as if you had cast cackle the round after the hex was cast
 * … Any potion you create this way loses its power the next time you make your daily preparations. While the potion is
 * in your possession, you can render it inert using a single action that has the concentrate trait. You can't regain the
 * Focus Point you spent to create the potion (or the Focus Point you spent to cast cackle) until the potion is consumed
 * or loses its magic."
 *
 * `bottlesHex: { minutes, cackle }` on the feat. Its holder is given *Brew a witch's bottle*: refused in an encounter or
 * with no Focus Point; it asks which hex that targets a creature, and — for a sustained hex, with the `cackle` spell
 * known and a second point — whether to add it; the points are spent, the clock moves `minutes` on, and a potion carrying
 * the hex goes into the holder's inventory. Drunk, the hex is cast at the drinker with the brewer as caster, spending no
 * Focus Point, Sustained once the round after when it carries the cackle. While a bottle stands anywhere its points are
 * off the brewer's focus pool's maximum; at the brewer's next rest every bottle goes; while the brewer carries one it has
 * *Render a witch's bottle inert*.
 */

const BOTTLE = "witchBottle";
/** Drinkers a bottle is pouring into: wherever they stand, the hex reaches them. */
const pouring = new Set();
/** Brewers whose bottled hex carried Cackle, until its Sustain action is made. */
const cackled = new Map();
const BREW = "bottleBrew";
const INERT = "bottleInert";

const featOf = (actor) => actor?.items?.find?.((item) => configOf(item, "bottlesHex")) ?? null;
const everyone = () => [...game.actors, ...game.scenes.contents.flatMap((scene) => scene.tokens.filter((tk) => !tk.actorLink && tk.actor).map((tk) => tk.actor))];

/** The bottles a brewer has standing, anywhere. */
export function bottlesOf(brewerUuid, actors = everyone()) {
    return actors.flatMap((actor) => [...(actor.items ?? [])].filter((item) => item.flags?.[LIB_ID]?.[BOTTLE]?.casterUuid === brewerUuid));
}

/** The Focus Points the standing bottles hold back. Pure over the bottles. */
export function lockedPoints(bottles) {
    return bottles.reduce((sum, item) => sum + (Number(item.flags?.[LIB_ID]?.[BOTTLE]?.points) || 1), 0);
}

async function sync(actor) {
    if (!actor?.isOfType?.("character") || game.users?.activeGM?.id !== game.user?.id) return;
    const feat = featOf(actor);
    const brew = actor.itemTypes.action.find((a) => a.getFlag(LIB_ID, BREW));
    const inert = actor.itemTypes.action.find((a) => a.getFlag(LIB_ID, INERT));
    const carries = actor.items.some((item) => item.getFlag?.(LIB_ID, BOTTLE));
    const make = (key, name, actions, traits, text) => ({ type: "action", name: t(name), img: feat?.img ?? "icons/consumables/potions/bottle-round-corked-green.webp",
        system: { actionType: { value: actions ? "action" : "passive" }, actions: { value: actions }, traits: { value: traits, rarity: "common" }, description: { value: `<p>${t(text)}</p>` } },
        flags: { [LIB_ID]: { [key]: true } } });
    if (feat && !brew) await actor.createEmbeddedDocuments("Item", [make(BREW, "WitchsBottle.Brew", null, ["concentrate", "exploration"], "WitchsBottle.BrewText")]);
    if (!feat && brew) await brew.delete();
    if (feat && carries && !inert) await actor.createEmbeddedDocuments("Item", [make(INERT, "WitchsBottle.Inert", 1, ["concentrate"], "WitchsBottle.InertText")]);
    if ((!feat || !carries) && inert) await inert.delete();
}

async function brew(actor) {
    const feat = featOf(actor);
    const spec = configOf(feat, "bottlesHex") ?? {};
    if (game.combat?.started && game.combat.combatants.some((c) => c.actor === actor)) return void ui.notifications.warn(t("WitchsBottle.Encounter"));
    const focus = Number(actor.system?.resources?.focus?.value) || 0;
    if (focus < 1) return void ui.notifications.warn(t("WitchsBottle.NoFocus", { actor: actor.name }));
    const hexes = actor.itemTypes.spell.filter((s) => s.system?.traits?.value?.includes("hex") && /creature/i.test(s.system?.target?.value ?? ""));
    if (!hexes.length) return void ui.notifications.warn(t("WitchsBottle.NoHex"));
    const id = await askOwner(actor, { actorName: actor.name, itemName: feat.name, choices: hexes.map((h) => h.id), labels: Object.fromEntries(hexes.map((h) => [h.id, h.name])), declineLabel: t("WitchsBottle.Cancel"), question: t("WitchsBottle.Which") });
    const hex = actor.items.get(id ?? "");
    if (!hex) return;
    const cackleKnown = actor.itemTypes.spell.some((s) => s.slug === (spec.cackle ?? "cackle"));
    let cackle = false;
    if (hex.system?.duration?.sustained && cackleKnown && focus >= 2) {
        cackle = (await askOwner(actor, { actorName: actor.name, itemName: feat.name, choices: ["cackle"], labels: { cackle: t("WitchsBottle.AddCackle") }, declineLabel: t("WitchsBottle.NoCackle"), question: t("WitchsBottle.Cackle", { hex: hex.name }) })) === "cackle";
    }
    const points = cackle ? 2 : 1;
    await actor.update({ "system.resources.focus.value": focus - points });
    await game.time.advance((Number(spec.minutes) || 10) * 60);
    const rank = Math.max(1, Math.ceil((Number(actor.level) || 1) / 2));
    await actor.createEmbeddedDocuments("Item", [{
        type: "consumable", name: t("WitchsBottle.Name", { hex: hex.name }), img: "icons/consumables/potions/bottle-round-corked-green.webp",
        system: { category: "potion", traits: { value: ["consumable", "magical", "potion"], rarity: "common" }, uses: { value: 1, max: 1, autoDestroy: true }, quantity: 1, level: { value: Number(actor.level) || 1 },
            description: { value: `<p>${t("WitchsBottle.Text", { hex: hex.name, caster: actor.name })}</p>` } },
        flags: { [LIB_ID]: { [BOTTLE]: { casterUuid: actor.uuid, spellId: hex.id, rank, cackle, points } } },
    }]);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("WitchsBottle.Brewed", { actor: actor.name, hex: hex.name, points })}</p>` });
}

/** The hex at the drinker. Active GM: it is the brewer's spell. */
async function pour({ casterUuid, spellId, rank, cackle, drinkerTokenUuid }) {
    const caster = await fromUuid(casterUuid);
    const hex = caster?.items?.get(spellId);
    const drinker = drinkerTokenUuid ? await fromUuid(drinkerTokenUuid) : null;
    if (!hex?.spellcasting || !drinker?.object) return;
    for (const token of [...game.user.targets]) token.setTarget(false, { releaseOthers: false });
    drinker.object.setTarget(true, { user: game.user, releaseOthers: true });
    pouring.add(drinker.uuid);
    try {
        await hex.spellcasting.cast(hex, { consume: false, rank, message: true });
    } finally {
        pouring.delete(drinker.uuid);
    }
    // "As if you had cast cackle the round after the hex was cast": its Sustain — made when the hex lands, often after the
    // drinker's save — counts for the next round.
    if (cackle) cackled.set(caster.uuid, { name: t("Sustain.Name", { name: hex.name }), until: Date.now() + 10 * 60_000 });
}

/** A Sustain action for a bottled hex with Cackle in it: marked Sustained for the round after its casting. */
async function cackleSustain(item) {
    const actor = item?.parent;
    const pending = actor ? cackled.get(actor.uuid) : null;
    const spec = item?.flags?.[LIB_ID]?.sustain;
    if (!pending || !spec || item.name !== pending.name || Date.now() > pending.until) return;
    cackled.delete(actor.uuid);
    if (spec.castRound === null || spec.castRound === undefined) return;
    await item.setFlag(LIB_ID, "sustain", { ...spec, lastRound: spec.castRound + 1 });
}

export const WitchsBottle = {
    register() {
        CastPipeline.before("a witch's bottle brewed", 11, async (item) => {
            if (!item?.getFlag?.(LIB_ID, BREW)) return true;
            await brew(item.actor);
            return false;
        }, { doors: ["action"] });
        CastPipeline.before("a witch's bottle made inert", 11, async (item) => {
            if (!item?.getFlag?.(LIB_ID, INERT)) return true;
            const actor = item.actor;
            const bottles = actor.items.filter((i) => i.getFlag?.(LIB_ID, BOTTLE));
            if (!bottles.length) return void ui.notifications.warn(t("WitchsBottle.NoneCarried")), false;
            const id = bottles.length === 1 ? bottles[0].id : await askOwner(actor, { actorName: actor.name, itemName: item.name, choices: bottles.map((b) => b.id), labels: Object.fromEntries(bottles.map((b) => [b.id, b.name])), declineLabel: t("WitchsBottle.Cancel"), question: t("WitchsBottle.WhichInert") });
            const bottle = actor.items.get(id ?? "");
            if (bottle) await bottle.delete();
            return true;
        }, { doors: ["action"] });
        // Drunk: the hex is the drinker's.
        CastPipeline.after("a witch's bottle drunk", 40, async (_cast, item) => {
            const spec = item?.flags?.[LIB_ID]?.[BOTTLE];
            if (!spec) return;
            const token = item.actor?.getActiveTokens?.(true, false)?.[0];
            await Relay.request({ action: "bottlePour", ...spec, drinkerTokenUuid: token?.document?.uuid ?? null });
        }, { doors: ["consumable"] });
        // The points in a standing bottle are not the brewer's to regain.
        ActorPreparation.after("focus held in a witch's bottle", 40, (actor) => {
            if (!actor?.isOfType?.("character") || !featOf(actor)) return;
            const focus = actor.system?.resources?.focus;
            if (!focus) return;
            const locked = lockedPoints(bottlesOf(actor.uuid));
            if (!locked) return;
            focus.max = Math.max(0, (Number(focus.max) || 0) - locked);
            focus.value = Math.min(Number(focus.value) || 0, focus.max);
        });
        Relay.register("bottlePour", (payload) => pour(payload));
        AreaTargeting.registerRangeExemption("a hex from a bottle", 50, (_item, token) => pouring.has(token?.document?.uuid ?? token?.uuid));
    },
    registerHooks() {
        const resync = (item) => { const actor = item?.parent; if (actor && (configOf(item, "bottlesHex") || item.getFlag?.(LIB_ID, BOTTLE))) void sync(actor); };
        Hooks.on("createItem", (item) => { resync(item); if (game.users?.activeGM?.id === game.user?.id) void cackleSustain(item); });
        Hooks.on("deleteItem", (item) => {
            resync(item);
            // A bottle gone frees its points: the brewer's pool is prepared again.
            const brewer = item.flags?.[LIB_ID]?.[BOTTLE]?.casterUuid;
            if (brewer) fromUuid(brewer).then((a) => a?.reset?.()).catch(() => {});
        });
        Hooks.once("ready", () => { for (const actor of game.actors) void sync(actor); });
        // "Loses its power the next time you make your daily preparations."
        Hooks.on("pf2e.restForTheNight", async (actor) => {
            if (game.users?.activeGM?.id !== game.user?.id || !featOf(actor)) return;
            for (const bottle of bottlesOf(actor.uuid)) await bottle.delete().catch(() => {});
        });
    },
};
