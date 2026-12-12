import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { familiarEntryOf } from "./familiar.mjs";

/**
 * A familiar learning spells (1.9.0). *Witch*: "Your familiar can learn new spells independently of your patron. It can
 * learn any spell on your tradition's spell list by physically consuming a written version of that spell over the course
 * of 1 hour. This can be a scroll of that spell, or you can prepare a written version using the Learn a Spell exploration
 * activity. You and your familiar can use the Learn a Spell activity to teach your familiar a spell from another witch's
 * familiar. Both familiars must be present for the entirety of the activity, the spell must be on your spellcasting
 * tradition's spell list, and you must pay the usual cost for that activity."
 *
 * `familiarLearns: true` on the item that keeps the familiar: its holder has *Teach your familiar*. From a scroll of the
 * witch's tradition, the scroll is consumed; from another witch's familiar on the scene, the GM is told the offering owed
 * and the tradition's skill is rolled against the spell's DC. Either way the clock moves an hour, and the spell is put in
 * the familiar's entry, which teaches it.
 */
export const KEY = "familiarLearns";
const ACTION = "teachFamiliar";
const SKILL = { arcane: "arcana", divine: "religion", occult: "occultism", primal: "nature" };
const LEVEL_DC = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40];
/** Learn a Spell's cost by rank, in gold pieces (Player Core). */
const COST = { 1: 2, 2: 6, 3: 16, 4: 36, 5: 70, 6: 140, 7: 300, 8: 650, 9: 1500, 10: 7000 };

/** Learn a Spell's DC for a spell of this rank: the level-based DC of level 2 × rank − 1. Pure. */
export function learnDc(rank) {
    const level = Math.max(0, Math.min(20, 2 * (Number(rank) || 1) - 1));
    return LEVEL_DC[level];
}

/** May a spell of these traditions be taught to a familiar of that tradition? Pure. */
export function onList(traditions, tradition) {
    return Array.isArray(traditions) && traditions.includes(tradition);
}

const familiarOf = (master) => game.actors.find((a) => a.type === "familiar" && a.system?.master?.id === master?.id) ?? null;
const living = (actor) => actor && (Number(actor.system?.attributes?.hp?.value) || 0) > 0;
const onScene = (actor) => !!actor?.getActiveTokens?.(true, true)?.length;

async function ensureAction(master) {
    if (!master?.isOwner || ![...master.items].some((item) => configOf(item, KEY))) return;
    if (master.itemTypes.action.some((a) => a.getFlag(LIB_ID, ACTION))) return;
    await master.createEmbeddedDocuments("Item", [{
        type: "action", name: t("FamiliarLearning.Action"), img: "icons/sundries/scrolls/scroll-bound-sealed-brown.webp",
        system: { actionType: { value: "passive" }, actions: { value: null }, traits: { value: ["exploration", "concentrate"], rarity: "common" }, description: { value: `<p>${t("FamiliarLearning.ActionText")}</p>` } },
        flags: { [LIB_ID]: { [ACTION]: true } },
    }]);
}

async function learn(master, entry, source, how) {
    delete source._id;
    source.system.location = { value: entry.id };
    await master.createEmbeddedDocuments("Item", [source]);
    await game.time.advance(3600);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: master }), content: `<p>${t("FamiliarLearning.Learned", { name: source.name, how })}</p>` });
}

async function fromScroll(master, entry, tradition, known) {
    const scrolls = master.itemTypes.consumable.filter((c) => c.system?.spell && !known.has(c.system.spell.system?.slug));
    if (!scrolls.length) return ui.notifications?.warn(t("FamiliarLearning.NoScroll"));
    const options = scrolls.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
    const id = await foundry.applications.api.DialogV2.prompt({
        window: { title: t("FamiliarLearning.Action") }, content: `<select name="scroll">${options}</select>`,
        ok: { callback: (_event, button) => button.form.elements.scroll.value }, rejectClose: false,
    });
    const scroll = id ? master.items.get(id) : null;
    if (!scroll) return;
    const spell = foundry.utils.deepClone(scroll.system.spell);
    if (!onList(spell.system?.traits?.traditions, tradition)) return ui.notifications?.warn(t("FamiliarLearning.OffList", { name: spell.name, tradition }));
    const quantity = Number(scroll.system?.quantity) || 1;
    if (quantity > 1) await scroll.update({ "system.quantity": quantity - 1 });
    else await scroll.delete();
    await learn(master, entry, spell, t("FamiliarLearning.ByScroll", { name: scroll.name }));
}

async function fromFamiliar(master, entry, tradition, known) {
    const mine = familiarOf(master);
    const offers = [];
    for (const other of game.actors.filter((a) => a.type === "familiar" && a !== mine && onScene(a))) {
        const owner = game.actors.get(other.system?.master?.id ?? "");
        const theirs = familiarEntryOf(owner);
        if (!theirs) continue;
        for (const spell of owner.itemTypes.spell.filter((s) => s.system?.location?.value === theirs.id && !known.has(s.slug))) offers.push({ spell, from: other });
    }
    if (!offers.length) return ui.notifications?.warn(t("FamiliarLearning.NoneToLearn"));
    const options = offers.map((o, i) => `<option value="${i}">${o.spell.name} (${o.spell.rank}) — ${o.from.name}</option>`).join("");
    const pick = await foundry.applications.api.DialogV2.prompt({
        window: { title: t("FamiliarLearning.Action") }, content: `<select name="spell">${options}</select>`,
        ok: { callback: (_event, button) => Number(button.form.elements.spell.value) }, rejectClose: false,
    });
    const offer = Number.isInteger(pick) ? offers[pick] : null;
    if (!offer) return;
    const { spell, from } = offer;
    if (!onList(spell.system?.traits?.traditions, tradition)) return ui.notifications?.warn(t("FamiliarLearning.OffList", { name: spell.name, tradition }));
    const rank = Number(spell.system?.level?.value) || 1;
    await ChatMessage.create({ whisper: game.users.filter((u) => u.isGM).map((u) => u.id), content: `<p>${t("FamiliarLearning.Cost", { actor: master.name, name: spell.name, gp: COST[rank] ?? COST[10] })}</p>` });
    const skill = master.skills?.[SKILL[tradition] ?? "arcana"];
    const roll = await skill?.roll({ dc: { value: learnDc(rank) }, label: t("FamiliarLearning.Check", { name: spell.name }), extraRollOptions: ["action:learn-a-spell"], skipDialog: true });
    const degree = roll?.degreeOfSuccess ?? roll?.options?.degreeOfSuccess ?? 0;
    if (degree < 2) {
        await game.time.advance(3600);
        return ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: master }), content: `<p>${t("FamiliarLearning.Failed", { name: spell.name })}</p>` });
    }
    await learn(master, entry, spell.toObject(), t("FamiliarLearning.ByFamiliar", { name: from.name }));
}

async function teach(master) {
    const familiar = familiarOf(master);
    const entry = familiarEntryOf(master);
    if (!living(familiar) || !entry) return ui.notifications?.warn(t("FamiliarLearning.NoFamiliar", { actor: master.name }));
    const tradition = entry.system?.tradition?.value ?? "arcane";
    const known = new Set(master.itemTypes.spell.filter((s) => s.system?.location?.value === entry.id).map((s) => s.slug));
    const how = await foundry.applications.api.DialogV2.wait({
        window: { title: t("FamiliarLearning.Action") }, content: `<p>${t("FamiliarLearning.How")}</p>`,
        buttons: [{ action: "scroll", label: t("FamiliarLearning.FromScroll") }, { action: "familiar", label: t("FamiliarLearning.FromFamiliar") }],
        rejectClose: false,
    });
    if (how === "scroll") return fromScroll(master, entry, tradition, known);
    if (how === "familiar") {
        if (!onScene(familiar)) return ui.notifications?.warn(t("FamiliarLearning.BothPresent"));
        return fromFamiliar(master, entry, tradition, known);
    }
}

export const FamiliarLearning = {
    register() {
        CastPipeline.after("a familiar taught a spell", 78, async (_cast, item) => {
            if (item?.getFlag?.(LIB_ID, ACTION) && item.actor) await teach(item.actor);
        }, { doors: ["action"] });
    },
    registerHooks() {
        Hooks.on("createItem", (item, _options, userId) => {
            if (userId === game.user.id && configOf(item, KEY)) ensureAction(item.parent).catch(() => null);
        });
        Hooks.on("pf2e.restForTheNight", (actor) => { ensureAction(actor).catch(() => null); });
        Hooks.once("ready", () => {
            if (game.users.activeGM?.id !== game.user.id) return;
            for (const actor of game.actors.filter((a) => a.type === "character")) ensureAction(actor).catch(() => null);
        });
    },
};
