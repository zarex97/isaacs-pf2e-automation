import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * Invent (1.8.0), the *Inventor* skill feat: "You can spend downtime to invent a common formula that you don't know. This
 * works just like the Craft activity: you spend half the Price of the formula up front, attempt a Crafting check, and on a
 * success either finish the formula by paying the difference or work for longer to decrease the Price. Once it's complete,
 * you add the new formula you invented to your formula book. You need the Alchemical Crafting feat to invent alchemical
 * formulas and the Magical Crafting feat to invent magical formulas."
 *
 * `invents: true` on an item gives its holder an Invent downtime action. Using it asks for a formula, refuses one that is
 * not common, already known, or alchemical or magical without the feat it needs; takes half the Price, rolls Crafting
 * against the formula's DC (by level and rarity, as pf2e's `calculateDC`), and on a success asks: pay the rest now, or keep
 * working — each further day lowers what is left by the Income Earned at the character's level (one higher on a critical
 * success) and Crafting rank, as Craft does. A failure keeps the materials for another attempt; a critical failure loses a
 * tenth of them (Craft's own outcomes). The work in progress is kept on the actor until it is finished or abandoned.
 */

const ACTION = "inventAction";
const STATE = "invention";

const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;

/** pf2e's DC by level (`calculateDC`), 0th to 25th. */
const DC_BY_LEVEL = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
const RARITY_ADJUSTMENT = { common: 0, uncommon: 2, rare: 5, unique: 10 };

/** The DC to invent a formula of this level and rarity. Pure. */
export function inventDC(level, rarity = "common") {
    const base = DC_BY_LEVEL[Math.max(0, Math.min(25, Number(level) || 0))];
    return base + (RARITY_ADJUSTMENT[rarity] ?? 0);
}

/** pf2e's Income Earned on a success, in copper, by task level: trained, expert, master, legendary (a missing rank repeats the last). */
const INCOME = {
    0: [5], 1: [20], 2: [30], 3: [50], 4: [70, 80], 5: [90, 100], 6: [150, 200], 7: [200, 250], 8: [250, 300], 9: [300, 400],
    10: [400, 500, 600], 11: [500, 600, 800], 12: [600, 800, 1000], 13: [700, 1000, 1500], 14: [800, 1500, 2000],
    15: [1000, 2000, 2800], 16: [1300, 2500, 3600, 4000], 17: [1500, 3000, 4500, 5500], 18: [2000, 4500, 7000, 9000],
    19: [3000, 6000, 10000, 13000], 20: [4000, 7500, 15000, 20000], 21: [5000, 9000, 17500, 30000],
};

/** Copper a further day of work saves, at a task level and a Crafting rank (1 trained … 4 legendary). Pure. */
export function incomePerDay(level, rank) {
    const row = INCOME[Math.max(0, Math.min(21, Number(level) || 0))];
    if (!row || !(rank >= 1)) return 0;
    return row[Math.min(rank, row.length) - 1];
}

/** Why a formula cannot be invented, or null. Pure. */
export function inventRefusal({ rarity = "common", known = false, alchemical = false, magical = false, feats = [] }) {
    if (rarity !== "common") return "Invent.NotCommon";
    if (known) return "Invent.Known";
    if (alchemical && !feats.includes("alchemical-crafting")) return "Invent.NeedsAlchemical";
    if (magical && !feats.includes("magical-crafting")) return "Invent.NeedsMagical";
    return null;
}

/** What is left to pay after `days` more days of work, never below zero. Pure. */
export function afterDays(remaining, days, perDay) {
    return Math.max(0, remaining - Math.max(0, Math.floor(days)) * perDay);
}

const MAGICAL = new Set(["magical", "arcane", "divine", "occult", "primal"]);
const copper = (item) => Math.round(item?.price?.value?.copperValue ?? 0);
const coins = (cp) => new game.pf2e.Coins({ cp });
const show = (cp) => coins(cp).toString();

function knownFormula(actor, item) {
    const uuids = new Set((actor.system.crafting?.formulas ?? []).map((formula) => formula.uuid));
    return uuids.has(item.uuid) || (!!item.sourceId && uuids.has(item.sourceId));
}

async function say(actor, key, data = {}) {
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t(key, data)}</p>` });
}

async function pay(actor, cp) {
    if (cp <= 0) return true;
    const paid = await actor.inventory.removeCoins(coins(cp));
    if (!paid) ui.notifications?.warn(t("Invent.CannotPay", { price: show(cp) }));
    return !!paid;
}

async function finish(actor, state) {
    const formulas = actor.system.crafting?.formulas ?? [];
    if (!formulas.some((formula) => formula.uuid === state.uuid)) {
        await actor.update({ "system.crafting.formulas": [...formulas, { uuid: state.uuid }] });
    }
    await actor.unsetFlag(LIB_ID, STATE);
    await say(actor, "Invent.Finished", { name: state.name });
}

async function resolveFormula(text) {
    const value = String(text ?? "").trim();
    if (!value) return null;
    if (/^(Compendium|Item)\./.test(value)) return fromUuid(value);
    const pack = game.packs.get("pf2e.equipment-srd");
    const index = await pack?.getIndex();
    const entry = index?.find((row) => row.name.toLowerCase() === value.toLowerCase());
    return entry ? pack.getDocument(entry._id) : game.items.find((item) => item.name.toLowerCase() === value.toLowerCase()) ?? null;
}

/** The Crafting check against the formula's DC: the degree, 0 critical failure … 3 critical success, or null. */
async function rollCrafting(actor, item) {
    const roll = await actor.skills?.crafting?.roll({
        dc: { value: inventDC(item.level, item.rarity) },
        extraRollOptions: ["action:invent"],
        traits: ["downtime"],
        title: t("Invent.Roll", { name: item.name }),
    });
    return typeof roll?.degreeOfSuccess === "number" ? roll.degreeOfSuccess : null;
}

/** After the roll: the outcomes Craft has. */
async function settle(actor, item, state, degree) {
    const price = copper(item);
    const rest = price - state.paid;
    if (degree >= 2) {
        const perDay = incomePerDay(actor.level + (degree === 3 ? 1 : 0), actor.skills?.crafting?.rank ?? 0);
        const choice = await foundry.applications.api.DialogV2.wait({
            window: { title: t("Invent.Title") },
            content: `<p>${t("Invent.SuccessAsk", { name: item.name, rest: show(rest), perDay: show(perDay) })}</p>`,
            buttons: [{ action: "pay", label: t("Invent.PayRest", { rest: show(rest) }) }, { action: "work", label: t("Invent.KeepWorking") }],
            rejectClose: false,
        });
        const next = { ...state, stage: "working", remaining: rest, perDay };
        if (choice === "pay" && (await pay(actor, rest))) return finish(actor, next);
        await actor.setFlag(LIB_ID, STATE, next);
        return say(actor, "Invent.Working", { name: item.name, rest: show(rest), perDay: show(perDay) });
    }
    const lost = degree === 0 ? Math.ceil(state.paid / 10) : 0;
    await actor.setFlag(LIB_ID, STATE, { ...state, stage: "materials", paid: state.paid - lost });
    return say(actor, degree === 0 ? "Invent.CriticalFailure" : "Invent.Failure", { name: item.name, lost: show(lost) });
}

/** A work in progress: pay the rest, work more days, or abandon it. */
async function carryOn(actor, state) {
    const item = await fromUuid(state.uuid);
    if (state.stage === "materials") {
        // The materials are kept: a retry pays only what a critical failure lost.
        const half = Math.ceil(copper(item) / 2);
        if (!(await pay(actor, half - state.paid))) return false;
        const next = { ...state, paid: half };
        const degree = await rollCrafting(actor, item);
        if (degree === null) return false;
        await settle(actor, item, next, degree);
        return true;
    }
    const days = await foundry.applications.api.DialogV2.wait({
        window: { title: t("Invent.Title") },
        content: `<p>${t("Invent.ContinueAsk", { name: state.name, rest: show(state.remaining), perDay: show(state.perDay) })}</p>
            <input type="number" name="days" value="1" min="1" step="1">`,
        buttons: [
            { action: "pay", label: t("Invent.PayRest", { rest: show(state.remaining) }), callback: () => "pay" },
            { action: "work", label: t("Invent.WorkDays"), callback: (_event, button) => Number(button.form.elements.days.value) || 0 },
            { action: "abandon", label: t("Invent.Abandon"), callback: () => "abandon" },
        ],
        rejectClose: false,
    });
    if (days === "abandon") {
        await actor.unsetFlag(LIB_ID, STATE);
        await say(actor, "Invent.Abandoned", { name: state.name });
        return true;
    }
    if (days === "pay") {
        if (!(await pay(actor, state.remaining))) return false;
        await finish(actor, state);
        return true;
    }
    if (typeof days !== "number" || days < 1) return false;
    const remaining = afterDays(state.remaining, days, state.perDay);
    if (remaining <= 0) {
        await finish(actor, { ...state, remaining: 0 });
        return true;
    }
    await actor.setFlag(LIB_ID, STATE, { ...state, remaining });
    await say(actor, "Invent.Worked", { name: state.name, days, rest: show(remaining) });
    return true;
}

/** Start: ask for the formula, refuse what cannot be invented, pay half, roll. */
async function start(actor) {
    const text = await foundry.applications.api.DialogV2.prompt({
        window: { title: t("Invent.Title") },
        content: `<p>${t("Invent.Ask")}</p><input type="text" name="formula" autofocus>`,
        ok: { label: t("Invent.Start"), callback: (_event, button) => button.form.elements.formula.value },
        rejectClose: false,
    });
    const item = await resolveFormula(text);
    if (!item?.isOfType?.("physical")) {
        if (text) ui.notifications?.warn(t("Invent.NotFound", { name: text }));
        return false;
    }
    const traits = item.system.traits?.value ?? [];
    const refusal = inventRefusal({
        rarity: item.rarity ?? item.system.traits?.rarity ?? "common",
        known: knownFormula(actor, item),
        alchemical: traits.includes("alchemical"),
        magical: traits.some((trait) => MAGICAL.has(trait)),
        feats: actor.itemTypes.feat.map((feat) => feat.slug),
    });
    if (refusal) {
        ui.notifications?.warn(t(refusal, { name: item.name }));
        return false;
    }
    const half = Math.ceil(copper(item) / 2);
    if (!(await pay(actor, half))) return false;
    const state = { uuid: item.uuid, name: item.name, paid: half };
    await say(actor, "Invent.Started", { name: item.name, half: show(half), dc: inventDC(item.level, item.rarity) });
    const degree = await rollCrafting(actor, item);
    if (degree === null) {
        await actor.setFlag(LIB_ID, STATE, { ...state, stage: "materials" });
        return true;
    }
    await settle(actor, item, state, degree);
    return true;
}

/** Give or take back the Invent action as an `invents` item comes and goes. */
async function sync(actor) {
    if (!actor?.isOfType?.("character") || !isActiveGM()) return;
    const holds = actor.items.some((item) => item.type !== "action" && configOf(item, "invents") === true);
    const granted = actor.itemTypes.action.filter((item) => item.getFlag(LIB_ID, ACTION));
    if (holds && granted.length === 0) {
        await actor.createEmbeddedDocuments("Item", [{
            type: "action",
            name: t("Invent.Title"),
            img: "icons/tools/scribal/ink-quill-pink.webp",
            system: { actionType: { value: "passive" }, actions: { value: null }, traits: { value: ["downtime", "manipulate"], rarity: "common" },
                description: { value: `<p>${t("Invent.Text")}</p>` } },
            flags: { [LIB_ID]: { [ACTION]: true } },
        }]);
    } else if (!holds && granted.length) {
        await actor.deleteEmbeddedDocuments("Item", granted.map((item) => item.id));
    }
}

export const Invent = {
    register() {
        CastPipeline.before("Invent", 3, async (item) => {
            if (!item?.getFlag?.(LIB_ID, ACTION)) return true;
            const actor = item.actor;
            const state = actor?.getFlag(LIB_ID, STATE);
            await (state ? carryOn(actor, state) : start(actor));
            // The flow posts its own lines; the plain action card would say nothing more.
            return false;
        }, { doors: ["action"] });
    },

    registerHooks() {
        Hooks.on("createActor", (actor) => sync(actor));
        Hooks.on("createItem", (item) => sync(item.parent));
        Hooks.on("deleteItem", (item) => {
            if (!item.getFlag?.(LIB_ID, ACTION)) sync(item.parent);
        });
        Hooks.once("ready", async () => {
            for (const actor of game.actors ?? []) await sync(actor);
        });
    },
};
