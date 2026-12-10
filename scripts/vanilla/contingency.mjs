import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * Daily items left undeclared until they are needed (`contingency`, 1.8.0). *Contingency Gadgets*: "you can choose to leave
 * one of them as a contingency gadget … rather than declaring which gadget you're making. You can pull the contingency
 * gadget out using an Interact action, at which point you must choose which gadget you had prepared as a contingency. If
 * you're legendary in Crafting, you can leave two contingency gadgets during your daily preparations, instead of just one."
 *
 * `contingency: { ability, count, legendary }` on an item its holder owns; `ability` is a pf2e CraftingAbility slug.
 *
 *  - At a night's rest the holder chooses how many of that ability's slots to leave undeclared — up to `count`, or
 *    `legendary` with legendary Crafting. The declared formulas are trimmed to fit, and as many temporary *Contingency
 *    Gadget* items are made.
 *  - While those wait, preparing more than the rest of the slots is refused.
 *  - Using one (an Interact) asks which of the ability's formulas it was, and that item, temporary, is put in hand.
 */

const SLOTS = "contingencySlots";
const PLACEHOLDER = "contingencyFor";

/** How many slots may be left: `count`, or `legendary` at legendary Crafting. Pure. */
export function contingencyMax(spec, craftingRank) {
    return craftingRank >= 4 ? Number(spec?.legendary ?? spec?.count ?? 1) : Number(spec?.count ?? 1);
}

/** A prepared list trimmed so its quantities fit `slots`, from the end. Pure. */
export function fitPrepared(prepared, slots) {
    const out = [];
    let used = 0;
    for (const entry of prepared ?? []) {
        const room = Math.max(0, slots - used);
        const quantity = Math.min(Number(entry.quantity) || 1, room);
        if (quantity > 0) out.push({ ...entry, quantity });
        used += quantity;
    }
    return out;
}

const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;

/** The item carrying the CraftingAbility rule, and that rule's index. */
function abilityRule(actor, slug) {
    for (const item of actor.items) {
        const index = (item._source.system?.rules ?? []).findIndex((rule) => rule.key === "CraftingAbility" && rule.slug === slug);
        if (index >= 0) return { item, index };
    }
    return null;
}

const waiting = (actor, slug) => actor.items.filter((i) => i.getFlag(LIB_ID, PLACEHOLDER) === slug).length;

async function prepare(actor) {
    if (!isActiveGM() || !actor?.isOfType?.("character")) return;
    for (const item of actor.items) {
        const spec = configOf(item, "contingency");
        if (!spec?.ability) continue;
        const ability = actor.crafting?.abilities?.get?.(spec.ability);
        const holder = abilityRule(actor, spec.ability);
        if (!ability || !holder) continue;
        const max = Math.min(contingencyMax(spec, actor.skills?.crafting?.rank ?? 0), ability.maxSlots);
        const buttons = Array.from({ length: max + 1 }, (_, n) => ({ action: String(n), label: String(n), default: n === 0 }));
        const answer = await foundry.applications.api.DialogV2.wait({
            window: { title: item.name },
            content: `<p>${t("Contingency.Ask", { name: item.name, max })}</p>`,
            buttons,
            rejectClose: false,
        });
        const n = Math.max(0, Math.min(max, Number(answer) || 0));
        await actor.update({ [`flags.${LIB_ID}.${SLOTS}.${spec.ability}`]: n });
        if (n === 0) continue;
        const rules = foundry.utils.deepClone(holder.item._source.system.rules);
        rules[holder.index].prepared = fitPrepared(rules[holder.index].prepared, ability.maxSlots - n);
        await holder.item.update({ "system.rules": rules }, { [LIB_ID]: { contingency: true } });
        await actor.createEmbeddedDocuments("Item", Array.from({ length: n }, () => ({
            type: "consumable",
            name: t("Contingency.Name", { ability: ability.label }),
            img: item.img,
            system: {
                category: "other", quantity: 1, temporary: true, level: { value: 0 },
                uses: { value: 1, max: 1, autoDestroy: true },
                description: { value: `<p>${t("Contingency.Text", { ability: ability.label })}</p>` },
                traits: { value: ["manipulate"], rarity: "common", otherTags: [] },
            },
            flags: { [LIB_ID]: { [PLACEHOLDER]: spec.ability } },
        })));
    }
}

async function pullOut(_cast, item) {
    const slug = item?.getFlag?.(LIB_ID, PLACEHOLDER);
    const actor = item?.actor;
    if (!slug || !actor) return;
    const ability = actor.crafting?.abilities?.get?.(slug);
    const formulas = (await ability?.getValidFormulas?.()) ?? [];
    if (!formulas.length) return;
    const options = formulas.map((f) => `<option value="${f.uuid}">${foundry.utils.escapeHTML(f.item?.name ?? f.uuid)}</option>`).join("");
    const uuid = await foundry.applications.api.DialogV2.prompt({
        window: { title: item.name },
        content: `<p>${t("Contingency.Which")}</p><select name="pick">${options}</select>`,
        ok: { label: t("Contingency.Pull"), callback: (_event, button) => button.form.elements.pick.value },
        rejectClose: false,
    });
    const source = uuid ? (await fromUuid(uuid))?.toObject() : null;
    if (!source) return;
    source.system.temporary = true;
    source.system.quantity = 1;
    source.system.equipped = { carryType: "held", handsHeld: 1 };
    source._stats = { ...(source._stats ?? {}), compendiumSource: uuid };
    await actor.createEmbeddedDocuments("Item", [source]);
}

export const Contingency = {
    register() {
        CastPipeline.after("a contingency pulled out", 46, pullOut, { doors: ["consumable"] });
    },

    registerHooks() {
        Hooks.on("pf2e.restForTheNight", (actor) => prepare(actor));
        // While contingencies wait, the ability's other slots are all there is to declare.
        Hooks.on("preUpdateItem", (item, changes, options) => {
            const actor = item.actor;
            if (!actor || options?.[LIB_ID]?.contingency || !foundry.utils.hasProperty(changes, "system.rules")) return true;
            const rule = (changes.system.rules ?? []).find((r) => r?.key === "CraftingAbility");
            const left = rule ? waiting(actor, rule.slug) : 0;
            if (!left) return true;
            const ability = actor.crafting?.abilities?.get?.(rule.slug);
            const total = (rule.prepared ?? []).reduce((sum, entry) => sum + (Number(entry.quantity) || 1), 0);
            if (!ability || total <= ability.maxSlots - left) return true;
            ui.notifications?.warn(t("Contingency.Full", { ability: ability.label, count: left }));
            return false;
        });
    },
};
