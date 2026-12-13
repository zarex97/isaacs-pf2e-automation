/**
 * Cleric (Player Core), cloistered, healing font: the Reference party's healer. Heal from the font's extra slots
 * and the regular slots, Bless, Divine Lance; Treat Wounds between fights.
 */
import { weaponStrike, at } from "../chassis.mjs";
import { chassisFor, cantripRank, fullCasterSlots, highestRank, primarySkill, saveAdjustmentsAt, skillModifier, spell, treatWounds } from "./paizo.mjs";

export const meta = { id: "cleric", name: "Cleric", subclasses: ["cloistered", "warpriest"], defaultSubclass: "cloistered" };

/** The cloistered doctrine's spellcasting: expert at 7, master at 15, legendary at 19. */
const CLOISTERED_SPELLS = { 1: 1, 7: 2, 15: 3, 19: 4 };

export function build(level, { seat = "cleric" } = {}) {
    const c = chassisFor("cleric", {
        level, key: "wis",
        attributes: { wis: "key", con: "mid", dex: "mid", str: "low", cha: "low", int: "dump" },
        armor: { category: "unarmored", item: 0, dexCap: 99 },
        weapon: { category: "simple" },
        spellAttribute: "wis",
        overrides: { spell: CLOISTERED_SPELLS },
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
    return {
        id: seat, name: "Cleric", side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, spellDC: c.spellDC,
        skills: { medicine: skillModifier(c.attr.wis, medicine, level), religion: skillModifier(c.attr.wis, 1, level) },
        medicine: treatWounds(skillModifier(c.attr.wis, medicine, level), medicine),
        saveAdjustments: saveAdjustmentsAt("cleric", level),
        resources: { slots },
        actions: [weaponStrike(c, { id: "mace", die: "d6", type: "bludgeoning" }), lance, bless, ...heals],
    };
}
