import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * Formulas an item grants, asked for (1.8.0). *Gadget Specialist*: "You gain the formulas for three common or uncommon
 * gadgets. … If you're a master in Crafting, you … gain three additional common or uncommon gadget formulas. If you're
 * legendary in Crafting, you … gain another additional three … for a total of nine."
 *
 * `grantsFormulas`: `{ pack, traits, rarities, count, byRank: { [rank]: more }, rankOf }` — how many formulas the item
 * owes at the holder's proficiency rank in `rankOf` (default Crafting), from items in `pack` carrying every one of
 * `traits` and of one of `rarities`. Owed formulas are asked for when the item arrives and whenever the rank rises; those
 * chosen go into the formula book and are remembered on the item, so none is asked for twice.
 */
const GRANTED = "formulasGranted";

/** How many formulas a spec owes at a proficiency rank. Pure. */
export function formulasOwed(spec, rank) {
    const more = Object.entries(spec?.byRank ?? {}).filter(([at]) => Number(rank) >= Number(at)).reduce((sum, [, n]) => sum + (Number(n) || 0), 0);
    return (Number(spec?.count) || 0) + more;
}

function rankOf(actor, spec) {
    return Number(actor?.skills?.[spec.rankOf ?? "crafting"]?.rank) || 0;
}

async function ask(item, spec, owed, known) {
    const pack = game.packs.get(spec.pack ?? "pf2e.equipment-srd");
    if (!pack) return [];
    const index = await pack.getIndex({ fields: ["system.traits.value", "system.traits.rarity", "system.level.value"] });
    const offered = index.filter((entry) => (spec.traits ?? []).every((trait) => entry.system?.traits?.value?.includes(trait))
        && (!spec.rarities || spec.rarities.includes(entry.system?.traits?.rarity ?? "common"))
        && !known.has(entry.uuid))
        .sort((a, b) => (a.system?.level?.value ?? 0) - (b.system?.level?.value ?? 0) || a.name.localeCompare(b.name));
    if (!offered.length) return [];
    const rows = offered.map((entry) => `<label style="display:block"><input type="checkbox" name="pick" value="${entry.uuid}"> ${entry.name} (${entry.system?.level?.value ?? 0})</label>`).join("");
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: item.name },
        position: { width: 460, height: 600 },
        content: `<p>${t("FormulaGrant.Ask", { item: item.name, count: owed })}</p><div style="max-height:440px;overflow-y:auto">${rows}</div>`,
        rejectClose: false,
        ok: { label: t("FormulaGrant.Learn"), callback: (event, button) => [...button.form.querySelectorAll("input[name=pick]:checked")].map((input) => input.value) },
    });
    return (picked ?? []).slice(0, owed);
}

/** Ask for whatever `item` still owes its holder, and write it into the formula book. */
export async function grantOwedFormulas(item) {
    const spec = configOf(item, "grantsFormulas");
    const actor = item?.actor;
    if (!spec || !actor?.isOfType?.("character")) return;
    const granted = item.getFlag(LIB_ID, GRANTED) ?? [];
    const owed = formulasOwed(spec, rankOf(actor, spec)) - granted.length;
    if (owed <= 0) return;
    const formulas = actor.system.crafting?.formulas ?? [];
    const known = new Set(formulas.map((formula) => formula.uuid));
    const chosen = await ask(item, spec, owed, known);
    if (!chosen.length) return;
    await actor.update({ "system.crafting.formulas": [...formulas, ...chosen.map((uuid) => ({ uuid }))] });
    await item.setFlag(LIB_ID, GRANTED, [...granted, ...chosen]);
    ui.notifications?.info(t("FormulaGrant.Learned", { actor: actor.name, count: chosen.length, item: item.name }));
}

export const FormulaGrant = {
    registerHooks() {
        Hooks.on("createItem", (item, options, userId) => {
            if (userId === game.user?.id && configOf(item, "grantsFormulas")) grantOwedFormulas(item);
        });
        // A rank that rises owes more: Crafting's rank is the character's own data.
        Hooks.on("updateActor", (actor, changes, options, userId) => {
            if (userId !== game.user?.id || !foundry.utils.hasProperty(changes, "system.skills")) return;
            for (const item of actor.items) if (configOf(item, "grantsFormulas")) grantOwedFormulas(item);
        });
    },
};
