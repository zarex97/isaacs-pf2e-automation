/**
 * The replacement: the neutral fourth seat VORP is measured against. A martial with no class features — expert
 * weapons at 5 and master at 13, medium armor, middling saves — swinging a longsword. Not a Paizo class: the
 * floor a class must beat to be worth a seat, with the Band (Paizo's own classes) saying how far above it is on par.
 */
import { weaponStrike, chassis } from "../chassis.mjs";

export const meta = { id: "replacement", name: "Replacement", subclasses: ["default"], defaultSubclass: "default" };

export function build(level, { seat = "seat4" } = {}) {
    const c = chassis({
        level, key: "str", classHp: 8,
        attributes: { str: "key", dex: "mid", con: "mid", wis: "low", int: "dump", cha: "dump" },
        armor: { item: 4, dexCap: 1 },
        prof: {
            weapon: { 1: 1, 5: 2, 13: 3 }, armor: { 1: 1, 11: 2, 19: 3 }, perception: { 1: 1, 7: 2 },
            fortitude: { 1: 1, 9: 2 }, reflex: { 1: 1, 9: 2 }, will: { 1: 1, 9: 2 }, classDC: { 1: 1 },
        },
        specialization: { 7: "spec" },
    });
    return {
        id: seat, name: "Replacement", side: "party", level,
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        actions: [weaponStrike(c, { id: "longsword", die: "d8", type: "slashing" })],
    };
}
