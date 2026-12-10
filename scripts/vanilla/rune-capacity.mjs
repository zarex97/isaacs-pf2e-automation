import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { ItemPreparation } from "../lib/item-preparation.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * One more property rune than an item of its kind (`extraPropertyRune`, 1.8.0). *Rune Capacity*: "Your innovation can
 * have one more property rune than a normal item of its kind (to a maximum of four property runes with a +3 potency
 * weapon)."
 *
 * `extraPropertyRune: { max }` on an item its holder owns. The innovation keeps up to its potency + 1 property runes, at
 * most `max` (an `itemPreparation` stage restores what pf2e's own trim took), and its holder gets *Etch an Extra Property
 * Rune*, which adds one of pf2e's property runes for that kind of item when the innovation has room for it — pf2e's sheet
 * offers only as many slots as the potency rune allows.
 */

const ACTION = "extraRuneAction";

/** How many property runes the innovation may hold: potency + 1, at most `max`. Pure. */
export function runeSlots(potency, max = 4) {
    return Math.min((Number(potency) || 0) + 1, Number(max) || 4);
}

/** pf2e's rune key for a rune item's slug: `flaming-greater` → `greaterFlaming`, `ghost-touch` → `ghostTouch`. Pure. */
export function runeKey(slug) {
    const parts = String(slug ?? "").split("-");
    const grade = ["greater", "major", "true"].includes(parts.at(-1)) ? parts.pop() : null;
    const camel = parts.map((p, i) => (i === 0 ? p : p[0].toUpperCase() + p.slice(1))).join("");
    return grade ? grade + camel[0].toUpperCase() + camel.slice(1) : camel;
}

const holderSpec = (actor) => {
    const item = actor?.items?.find?.((i) => configOf(i, "extraPropertyRune"));
    return item ? configOf(item, "extraPropertyRune") : null;
};

function restore(item) {
    const actor = item.actor;
    // pf2e writes `innovationId` from a rule element as the actor is prepared — after this — so the innovation is known
    // here by what granted it: the weapon or armor innovation feature.
    const granter = actor?.items?.get(item.flags?.pf2e?.grantedBy?.id ?? "");
    if (!actor || !/^(weapon|armor)-innovation$/.test(granter?.slug ?? "")) return;
    const spec = holderSpec(actor);
    if (!spec) return;
    const source = item._source.system.runes?.property ?? [];
    const slots = runeSlots(item.system.runes?.potency, spec.max);
    if (source.length > item.system.runes.property.length) item.system.runes.property = source.slice(0, slots);
}

async function etch(_cast, action) {
    if (action?.getFlag?.(LIB_ID, ACTION) !== true) return;
    const actor = action.actor;
    const innovation = actor?.items?.get(actor.flags?.pf2e?.innovationId ?? "");
    const spec = holderSpec(actor);
    if (!innovation || !spec) return;
    const have = innovation._source.system.runes?.property ?? [];
    if (have.length >= runeSlots(innovation.system.runes?.potency, spec.max)) {
        ui.notifications?.warn(t("RuneCapacity.Full", { name: innovation.name }));
        return;
    }
    const pack = game.packs.get("pf2e.equipment-srd");
    const index = await pack.getIndex({ fields: ["system.slug", "system.usage.value"] });
    const kind = innovation.type === "armor" ? /armor/ : /weapon/;
    const fundamental = /^(weapon-potency|striking|armor-potency|resilient|reinforcing|mythic)/;
    const runes = index.filter((r) => /^etched-onto/.test(r.system?.usage?.value ?? "") && kind.test(r.system.usage.value) && !fundamental.test(r.system.slug)).sort((a, b) => a.name.localeCompare(b.name));
    const rows = runes.map((r, i) => `<option value="${i}">${foundry.utils.escapeHTML(r.name)}</option>`).join("");
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: action.name }, content: `<p>${t("RuneCapacity.Ask", { name: innovation.name })}</p><select name="pick">${rows}</select>`,
        ok: { label: t("RuneCapacity.Etch"), callback: (_e, button) => button.form.elements.pick.value }, rejectClose: false,
    });
    const rune = picked === null || picked === undefined ? null : runes[Number(picked)];
    if (rune) await innovation.update({ "system.runes.property": [...have, runeKey(rune.system.slug)] });
}

async function sync(actor) {
    if (!actor?.isOfType?.("character") || game.users?.activeGM?.id !== game.user?.id) return;
    const has = !!holderSpec(actor);
    const action = actor.itemTypes.action.find((a) => a.getFlag(LIB_ID, ACTION));
    if (has && !action) {
        await actor.createEmbeddedDocuments("Item", [{ type: "action", name: t("RuneCapacity.Title"), img: "icons/magic/symbols/runes-star-pentagon-blue.webp",
            system: { actionType: { value: "passive" }, actions: { value: null }, traits: { value: ["downtime"], rarity: "common" }, description: { value: `<p>${t("RuneCapacity.Text")}</p>` } },
            flags: { [LIB_ID]: { [ACTION]: true } } }]);
    } else if (!has && action) await action.delete();
}

export const RuneCapacity = {
    register() {
        ItemPreparation.after("an innovation's extra property rune", 10, restore);
        CastPipeline.after("an extra property rune etched", 62, etch, { doors: ["action"] });
    },
    registerHooks() {
        Hooks.on("createItem", (item) => { if (!item.getFlag?.(LIB_ID, ACTION)) void sync(item.parent); });
        Hooks.on("deleteItem", (item) => { if (!item.getFlag?.(LIB_ID, ACTION)) void sync(item.parent); });
        Hooks.once("ready", async () => { for (const actor of game.actors ?? []) await sync(actor); });
    },
};
