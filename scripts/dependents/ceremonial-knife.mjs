import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { askOwner } from "../vanilla/would-take-damage.mjs";
import { familiarOf } from "../riders/companion.mjs";
import { familiarEntryOf } from "./familiar.mjs";

/**
 * A knife made a wand (`ceremonialKnife`, 1.9.0). *Ceremonial Knife*: "During your daily preparations, you and your
 * familiar can perform a short ritual over a weapon in the knife group … This causes the knife to function as a magic
 * wand, containing any one 1st-rank spell your familiar knows. You, and only you, can Activate the knife to Cast the
 * Spell within it, as normal for a wand. You can attempt to overcharge the knife … You can have only one ceremonial knife
 * at a time. At 8th level, and every 2 levels thereafter, the maximum rank of spell your ceremonial knife can hold
 * increases by 1."
 *
 * `ceremonialKnife: { rank, from, every }` on the feat. At the night's rest, with a living familiar, the holder's owner picks
 * a knife-group weapon, then a spell the familiar's entry holds and the rank it is held at, at most `rank` plus one for each
 * `every` levels from `from`. The knife is marked (a previous one unmarked) and the holder given *Activate <knife>*: once
 * a day it casts the spell at that rank, spending no slot; a second use that day offers the overcharge — a DC 10 flat
 * check, a failure breaking the knife — and overcharging a broken knife destroys it.
 */

const FLAG = "ceremonialKnife";
const ACTION = "ceremonialKnifeAction";

/** The highest rank the knife may hold at a level. Pure. */
export function knifeRank(spec, level) {
    const base = Number(spec?.rank) || 1;
    const from = Number(spec?.from) || 8;
    const every = Number(spec?.every) || 2;
    return Number(level) < from ? base : base + 1 + Math.floor((Number(level) - from) / every);
}

const dayOf = () => Math.floor(game.time.worldTime / 86400);

async function prepare(actor) {
    const feat = actor?.items?.find?.((item) => configOf(item, "ceremonialKnife"));
    if (!feat || game.users?.activeGM?.id !== game.user?.id) return;
    const familiar = familiarOf(actor);
    if (!familiar || (familiar.hitPoints?.value ?? 0) <= 0) return;
    const knives = actor.itemTypes.weapon.filter((w) => w.system?.group === "knife");
    if (!knives.length) return;
    const knifeId = await askOwner(actor, { actorName: actor.name, itemName: feat.name, choices: knives.map((k) => k.id), labels: Object.fromEntries(knives.map((k) => [k.id, k.name])), declineLabel: t("CeremonialKnife.Skip"), question: t("CeremonialKnife.Which") });
    const knife = knives.find((k) => k.id === knifeId);
    if (!knife) return;
    const max = knifeRank(configOf(feat, "ceremonialKnife"), actor.level);
    const entry = familiarEntryOf(actor);
    const spells = actor.itemTypes.spell.filter((s) => s.system?.location?.value === entry?.id && !s.isCantrip && Number(s.baseRank ?? s.rank) <= max);
    const offers = spells.flatMap((s) => Array.from({ length: max - Number(s.baseRank ?? s.rank) + 1 }, (_, i) => ({ key: `${s.id}:${Number(s.baseRank ?? s.rank) + i}`, label: `${s.name} (${Number(s.baseRank ?? s.rank) + i})` })));
    if (!offers.length) return;
    const picked = await askOwner(actor, { actorName: actor.name, itemName: feat.name, choices: offers.map((o) => o.key), labels: Object.fromEntries(offers.map((o) => [o.key, o.label])), declineLabel: t("CeremonialKnife.Skip"), question: t("CeremonialKnife.Spell", { knife: knife.name, rank: max }) });
    const [spellId, rank] = String(picked ?? "").split(":");
    const spell = actor.items.get(spellId);
    if (!spell) return;
    // "Only one ceremonial knife at a time": the last one's wand ends.
    for (const old of actor.itemTypes.weapon.filter((w) => w.getFlag(LIB_ID, FLAG) && w.id !== knife.id)) await old.unsetFlag(LIB_ID, FLAG);
    for (const old of actor.itemTypes.action.filter((a) => a.getFlag(LIB_ID, ACTION))) await old.delete();
    await knife.setFlag(LIB_ID, FLAG, { spellId: spell.id, rank: Number(rank), ownerUuid: actor.uuid, usedDay: null });
    await actor.createEmbeddedDocuments("Item", [{
        type: "action", name: t("CeremonialKnife.Activate", { knife: knife.name }), img: knife.img,
        system: { actionType: { value: "action" }, actions: { value: 2 }, traits: { value: ["manipulate"], rarity: "common" }, description: { value: `<p>${t("CeremonialKnife.Text", { knife: knife.name, spell: spell.name, rank })}</p>` } },
        flags: { [LIB_ID]: { [ACTION]: { knifeId: knife.id } } },
    }]);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("CeremonialKnife.Made", { knife: knife.name, spell: spell.name, rank })}</p>` });
}

async function activate(item) {
    const spec = item?.getFlag?.(LIB_ID, ACTION);
    if (!spec) return true;
    const actor = item.actor;
    const knife = actor.items.get(spec.knifeId);
    const held = knife?.getFlag(LIB_ID, FLAG);
    // "You, and only you": the knife on someone else's sheet, or no longer marked, casts nothing.
    if (!knife || !held || held.ownerUuid !== actor.uuid) {
        ui.notifications.warn(t("CeremonialKnife.NotYours"));
        return false;
    }
    const spell = actor.items.get(held.spellId);
    const entry = spell?.spellcasting;
    if (!spell || !entry) return false;
    const broken = knife.getFlag(LIB_ID, "broken") === true;
    if (held.usedDay === dayOf() || broken) {
        const overcharge = await foundry.applications.api.DialogV2.confirm({ window: { title: knife.name }, content: `<p>${t(broken ? "CeremonialKnife.OverchargeBroken" : "CeremonialKnife.Overcharge", { knife: knife.name })}</p>`, rejectClose: false });
        if (!overcharge) return false;
        if (broken) {
            await entry.cast(spell, { consume: false, rank: held.rank, message: true });
            await knife.delete();
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("CeremonialKnife.Destroyed", { knife: knife.name })}</p>` });
            return false;
        }
        await entry.cast(spell, { consume: false, rank: held.rank, message: true });
        const roll = await new Roll("1d20").evaluate();
        const failed = roll.total < 10;
        await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: t("CeremonialKnife.Flat", { knife: knife.name, result: t(failed ? "CeremonialKnife.Breaks" : "CeremonialKnife.Holds") }) });
        if (failed) await knife.setFlag(LIB_ID, "broken", true);
        return false;
    }
    await entry.cast(spell, { consume: false, rank: held.rank, message: true });
    await knife.setFlag(LIB_ID, FLAG, { ...held, usedDay: dayOf() });
    return false;
}

export const CeremonialKnife = {
    register() {
        // The activation casts by itself and posts nothing of its own.
        CastPipeline.before("a ceremonial knife activated", 11, activate, { doors: ["action"] });
    },
    registerHooks() {
        Hooks.on("pf2e.restForTheNight", (actor) => void prepare(actor));
    },
};
