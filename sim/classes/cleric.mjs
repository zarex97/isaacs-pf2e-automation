/**
 * Cleric (Player Core), healing font. Two doctrines, both read from pf2e's doctrine features
 * (`class-features/<n>-doctrine-<doctrine>.json`):
 *
 *   cloistered  the Reference party's healer: unarmored at the back, spellcasting expert 7 / master 15 / legendary 19,
 *               Fortitude expert at 3 (second doctrine), simple weapons expert at 11 (fourth).
 *   warpriest   a front-line caster: light and medium armor, Shield Block and Deadly Simplicity (first doctrine),
 *               Fortitude expert at 1 and master at 15 with its success-to-critical (fifth), martial weapons trained at
 *               3 and expert with simple and martial at 7 (third), spellcasting expert at 11 (fourth) and master at 19
 *               (final).
 *
 * Both: Heal from the font's extra slots and the regular slots, Bless, Divine Lance; Treat Wounds between fights.
 */
import { weaponStrike, at } from "../chassis.mjs";
import { chassisFor, cantripRank, fullCasterSlots, highestRank, primarySkill, saveAdjustmentsAt, shieldHardness, skillModifier, spell, treatWounds } from "./paizo.mjs";

export const meta = { id: "cleric", catalogue: { class: "cleric" }, name: "Cleric", subclasses: ["cloistered", "warpriest"], defaultSubclass: "cloistered" };

/** The doctrines' proficiency increases, on top of the class's own (sim/data/paizo-classes.json). */
const DOCTRINE = {
    cloistered: { spell: { 1: 1, 7: 2, 15: 3, 19: 4 }, fortitude: { 1: 1, 3: 2 }, weapon: { 1: 1, 11: 2 } },
    warpriest: {
        spell: { 1: 1, 11: 2, 19: 3 }, fortitude: { 1: 2, 15: 3 }, weapon: { 1: 1, 7: 2 },
        armor: { 1: 1, 13: 2 }, // the class's own Divine Defense raises armor at 13 (classes/cleric.json)
    },
};

export function build(level, { subclass = meta.defaultSubclass, seat = "cleric" } = {}) {
    const doctrine = DOCTRINE[subclass] ? subclass : meta.defaultSubclass;
    const warpriest = doctrine === "warpriest";
    const d = DOCTRINE[doctrine];
    const c = chassisFor("cleric", {
        level, key: "wis",
        attributes: warpriest
            ? { wis: "key", str: "high", con: "mid", dex: "low", cha: "low", int: "dump" }
            : { wis: "key", con: "mid", dex: "mid", str: "low", cha: "low", int: "dump" },
        armor: warpriest ? { category: "medium", item: 4, dexCap: 1 } : { category: "unarmored", item: 0, dexCap: 99 },
        weapon: { category: "simple" },
        spellAttribute: "wis",
        overrides: { spell: d.spell, fortitude: d.fortitude, weapon: d.weapon, ...(d.armor ? { armor: d.armor } : {}) },
    });
    const top = highestRank(level);
    const slots = fullCasterSlots(level);
    // Divine Font: extra slots of the highest rank, only for heal.
    slots[top] = (slots[top] ?? 0) + at({ 1: 4, 5: 5, 15: 6 }, level);
    const heals = [];
    for (let r = 1; r <= top; r++) heals.push({ ...spell("heal", { rank: r, cost: 2, bonus: 8 * r }), id: `heal-${r}`, resource: { slot: r } });
    const lance = spell("divine-lance", { rank: cantripRank(level), attack: c.spellAttack });
    const bless = {
        id: "bless", kind: "buff", cost: 2, radius: 15, resource: { slot: 1 }, traits: ["manipulate"],
        effect: { slug: "bless", modifiers: [{ domains: ["attack"], value: 1, type: "status" }], duration: { turns: 10, phase: "end" } },
    };
    const medicine = primarySkill(level);
    const saveAdjustments = saveAdjustmentsAt("cleric", level);
    // fifth-doctrine-warpriest.json: a Fortitude success becomes a critical success.
    if (warpriest && level >= 15) saveAdjustments.fortitude = { ...(saveAdjustments.fortitude ?? {}), success: "to-critical-success" };
    // Deadly Simplicity (first-doctrine-warpriest.json): a simple favored weapon's die steps up — a mace's d6 to d8.
    const weapon = weaponStrike(c, { id: "mace", die: warpriest ? "d8" : "d6", type: "bludgeoning" });
    return {
        id: seat, name: "Cleric", side: "party", level, subclass: doctrine,
        formation: warpriest ? "front" : "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, spellDC: c.spellDC,
        skills: { medicine: skillModifier(c.attr.wis, medicine, level), religion: skillModifier(c.attr.wis, 1, level) },
        medicine: treatWounds(skillModifier(c.attr.wis, medicine, level), medicine),
        ...(warpriest ? { shield: { ac: 2, hardness: shieldHardness(level) }, reactions: ["shield-block"] } : {}),
        saveAdjustments,
        resources: { slots },
        actions: [weapon, lance, bless, ...heals],
    };
}


