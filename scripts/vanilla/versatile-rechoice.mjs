import { t } from "../i18n.mjs";

/**
 * A versatile trait for a damage type the weapon already deals, chosen again (1.8.0). *Weapon innovation*: "Some
 * modifications grant your weapon the versatile trait for a damage type it already deals. In that case, if you select that
 * modification, you can instead choose to give the weapon the versatile trait for a different damage type: bludgeoning,
 * piercing, or slashing." pf2e adds the trait as written (*Hefty Composition*'s versatile B on a warhammer), and a versatile
 * for the type a weapon already deals does nothing.
 *
 * When an item arrives whose `ItemAlteration` adds `versatile-b|p|s` to one of its holder's weapons that already deals that
 * type, its user is asked which of the other two to give instead, and the answer is written into that item's rule.
 */
const TYPES = { b: "bludgeoning", p: "piercing", s: "slashing" };

/** Whether a versatile trait duplicates the weapon's own damage type. Pure. */
export function duplicatesType(trait, damageType) {
    const match = /^versatile-([bps])$/.exec(String(trait ?? ""));
    return !!match && TYPES[match[1]] === damageType;
}

/** The versatile traits that would not duplicate it. Pure. */
export function otherVersatiles(damageType) {
    return Object.entries(TYPES).filter(([, type]) => type !== damageType).map(([letter]) => `versatile-${letter}`);
}

function weaponOf(actor, itemId) {
    const match = /^\{actor\|(.+)\}$/.exec(String(itemId ?? ""));
    const id = match ? foundry.utils.getProperty(actor, match[1]) : itemId;
    return id ? actor.items.get(id) : null;
}

export const VersatileRechoice = {
    registerHooks() {
        Hooks.on("createItem", async (item, _options, userId) => {
            const actor = item.actor;
            if (userId !== game.user.id || !actor) return;
            const rules = foundry.utils.deepClone(item._source.system?.rules ?? []);
            let changed = false;
            for (const rule of rules) {
                if (rule.key !== "ItemAlteration" || rule.property !== "traits" || !/^versatile-[bps]$/.test(String(rule.value))) continue;
                const weapon = weaponOf(actor, rule.itemId);
                const damageType = weapon?.system?.damage?.damageType;
                if (!weapon || !duplicatesType(rule.value, damageType)) continue;
                const options = otherVersatiles(damageType).map((trait) => `<option value="${trait}">${game.i18n.localize(CONFIG.PF2E.weaponTraits?.[trait] ?? trait)}</option>`).join("");
                const chosen = await foundry.applications.api.DialogV2.prompt({
                    window: { title: item.name },
                    content: `<p>${t("VersatileRechoice.Ask", { name: item.name, weapon: weapon.name, type: damageType })}</p><select name="pick">${options}</select>`,
                    ok: { label: t("VersatileRechoice.Choose"), callback: (_event, button) => button.form.elements.pick.value },
                    rejectClose: false,
                });
                if (chosen) {
                    rule.value = chosen;
                    changed = true;
                }
            }
            if (changed) await item.update({ "system.rules": rules });
        });
    },
};
