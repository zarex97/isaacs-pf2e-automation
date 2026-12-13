/**
 * Fighter (Player Core): a two-handed greatsword fighter, the Reference party's striker and a Band class.
 * Chassis from the Paizo snapshot; the Default line takes Power Attack. Reactive Strike is the class's own.
 */
import { at } from "../chassis.mjs";
import { weaponStrike } from "../chassis.mjs";
import { chassisFor, primarySkill, saveAdjustmentsAt, skillModifier } from "./paizo.mjs";
import { addDice } from "../extract.mjs";

export const meta = { id: "fighter", name: "Fighter", subclasses: ["default"], defaultSubclass: "default", slots: { 1: ["power-attack", "sudden-charge"] } };

export function build(level, { picks = {}, seat = "fighter" } = {}) {
    const c = chassisFor("fighter", {
        level, key: "str",
        attributes: { str: "key", dex: "low", con: "mid", wis: "low", int: "dump", cha: "dump" },
        armor: { category: "heavy", item: 6, dexCap: 0 },
        weapon: { category: "martial", chosen: true },
    });
    const strike = weaponStrike(c, { id: "greatsword", die: "d12", type: "slashing" });
    const actions = [strike];
    const first = picks[1] ?? "power-attack";
    if (first === "power-attack") {
        // Power Attack: one Strike for two actions with extra weapon dice; it counts as two attacks for MAP.
        const extra = `${at({ 1: 1, 10: 2, 18: 3 }, level)}d12`;
        actions.push({ ...strike, id: "power-attack", cost: 2, attacksCounted: 2, damage: addDice(strike.damage, extra) });
    }
    if (first === "sudden-charge") {
        actions.push({ ...strike, id: "sudden-charge", cost: 2, closes: 50 });
    }
    return {
        id: seat, name: "Fighter", side: "party", level,
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        skills: { athletics: skillModifier(c.attr.str, primarySkill(level), level), intimidation: skillModifier(c.attr.cha, 1, level) },
        reactions: ["reactive-strike"],
        saveAdjustments: saveAdjustmentsAt("fighter", level),
        actions,
    };
}
