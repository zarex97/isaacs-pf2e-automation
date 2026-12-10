import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";

/**
 * *Runic Keystone* (a revolutionary construct modification, 1.8.0): "allowing it to hold a property rune, even though it
 * isn't a weapon or suit of armor. An armor property rune affects your innovation itself if it would affect the wearer of
 * the armor. A weapon property rune grants whatever properties it would normally grant to a weapon to your innovation's
 * unarmed attacks, following all the requirements as normal (for instance, a vorpal rune would only apply to slashing melee
 * unarmed attacks) … If the rune would affect the physical shape or appearance of the weapon or armor itself, like raiment,
 * the rune has no effect when etched into your construct."
 *
 * The construct's granted *Etch a Property Rune* asks for one of pf2e's property runes (its `usage` names its
 * requirements); the choice is kept on the construct and its effect rides on the construct's modifications effect. pf2e
 * keeps rune effects in code, not on the rune items, so what a rune does is this table's: the energy runes' extra die, a
 * resistance, an item bonus; a rune whose effect is situational is a note on the Strikes it qualifies for; a rune of shape or
 * appearance (raiment) gives nothing. A weapon rune's requirement becomes its rules' predicate over the construct's unarmed
 * attacks — melee, slashing, piercing or slashing, bludgeoning, thrown.
 */

export const RUNE = "runicKeystone";

const ENERGY = { flaming: "fire", frost: "cold", shock: "electricity", corrosive: "acid", thundering: "sonic" };
const APPEARANCE = ["raiment", "glamered", "shadow-hound"];

/** A weapon rune's requirement as a predicate on a Strike, from pf2e's `usage`. Pure. */
export function usagePredicate(usage) {
    const u = String(usage ?? "");
    const out = [];
    if (/melee/.test(u)) out.push("item:melee");
    if (/thrown/.test(u)) out.push("item:ranged", "item:trait:thrown");
    if (/piercing-or-slashing/.test(u)) out.push({ or: ["item:damage:type:piercing", "item:damage:type:slashing"] });
    else if (/slashing/.test(u)) out.push("item:damage:type:slashing");
    else if (/bludgeoning/.test(u)) out.push("item:damage:type:bludgeoning");
    return out;
}

/** The rules a rune gives the construct: `{ slug, usage, kind, choice }` → rule elements. Pure. */
export function runeRules({ slug, usage, kind, choice }, label) {
    const base = String(slug ?? "").replace(/-(greater|major|true|moderate|lesser)$/, "");
    if (APPEARANCE.includes(base)) return [];
    if (kind === "armor") {
        if (base === "energy-resistant" && choice) return [{ key: "Resistance", type: choice, value: /greater/.test(slug) ? 10 : 5, label }];
        if (base === "shadow") return [{ key: "FlatModifier", selector: "stealth", type: "item", value: /major/.test(slug) ? 3 : /greater/.test(slug) ? 2 : 1, label }];
        if (base === "slick") return [{ key: "FlatModifier", selector: "acrobatics", type: "item", value: /major/.test(slug) ? 3 : /greater/.test(slug) ? 2 : 1, label, predicate: [{ or: ["action:escape", "action:squeeze"] }] }];
        return [{ key: "Note", selector: "all", title: label, text: t("RunicKeystone.ArmorNote", { rune: label }) }];
    }
    const predicate = ["item:trait:unarmed", ...usagePredicate(usage)];
    if (ENERGY[base]) return [{ key: "DamageDice", selector: "strike-damage", damageType: ENERGY[base], diceNumber: 1, dieSize: "d6", label, predicate }];
    // Situational (vorpal's decapitation, keen's wider critical): a note on each Strike the rune qualifies for.
    return [{ key: "Note", selector: "strike-damage", title: label, text: t("RunicKeystone.WeaponNote", { rune: label }), predicate }];
}

/** The property runes pf2e offers, from its rune items: weapon and armor, not the fundamental ones. */
export async function propertyRunes() {
    const pack = game.packs.get("pf2e.equipment-srd");
    const index = await pack.getIndex({ fields: ["system.slug", "system.usage.value"] });
    const fundamental = /^(weapon-potency|striking|armor-potency|resilient|reinforcing|mythic)/;
    return index.filter((row) => /^etched-onto-(?!a-shield|clan-dagger)/.test(row.system?.usage?.value ?? "") && !fundamental.test(row.system?.slug ?? ""))
        .map((row) => ({ slug: row.system.slug, name: row.name, usage: row.system.usage.value, kind: /armor/.test(row.system.usage.value) ? "armor" : "weapon" }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

/** Ask for a rune (and an energy type for energy-resistant), and keep it on the construct. */
export async function etch(construct) {
    const runes = await propertyRunes();
    const rows = runes.map((r, i) => `<option value="${i}">${foundry.utils.escapeHTML(r.name)}</option>`).join("");
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: t("RunicKeystone.Title") },
        content: `<p>${t("RunicKeystone.Ask", { name: construct.name })}</p><select name="pick">${rows}</select>`,
        ok: { label: t("RunicKeystone.Etch"), callback: (_e, button) => button.form.elements.pick.value },
        rejectClose: false,
    });
    const rune = picked === null || picked === undefined ? null : runes[Number(picked)];
    if (!rune) return false;
    let choice = null;
    if (/^energy-resistant/.test(rune.slug)) {
        choice = await foundry.applications.api.DialogV2.wait({
            window: { title: rune.name }, content: `<p>${t("RunicKeystone.Energy")}</p>`,
            buttons: ["acid", "cold", "electricity", "fire", "sonic"].map((type) => ({ action: type, label: game.i18n.localize(CONFIG.PF2E.damageTypes?.[type] ?? type) })),
            rejectClose: false,
        });
        if (!choice) return false;
    }
    await construct.setFlag(LIB_ID, RUNE, { ...rune, choice });
    return true;
}
