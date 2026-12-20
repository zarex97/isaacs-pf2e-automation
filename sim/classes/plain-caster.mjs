/**
 * The plain caster (#345): the Replacement's counterpart at the back, for effects a warrior could not show the worth of — one
 * that needs a spell DC, or a place out of reach. No class features, feats, slots or reactions, and one thing to do: a cantrip.
 * It lags behind Paizo's casters as the Replacement lags behind its warriors: expert spells at 7th, master at 15th, never
 * legendary. It scores −6.6 against the Replacement over the 30 cells (1,000 days each): a lone cantrip is worth less than a sword. Not a Paizo class, and never in a Band: single effects are put on it and on the Replacement to be priced (atoms/).
 */
import { chassis } from "../chassis.mjs";

export const meta = { id: "plain-caster", name: "Plain caster", subclasses: ["default"], defaultSubclass: "default" };

export function build(level, { seat = "seat4" } = {}) {
    const c = chassis({
        level, key: "wis", spellAttribute: "wis", classHp: 6,
        attributes: { wis: "key", dex: "high", con: "mid", int: "low", str: "dump", cha: "dump" },
        armor: { item: 2, dexCap: 3 },
        prof: {
            spell: { 1: 1, 7: 2, 15: 3 }, armor: { 1: 1, 13: 2 }, perception: { 1: 1, 7: 2 },
            fortitude: { 1: 1, 9: 2 }, reflex: { 1: 1, 9: 2 }, will: { 1: 1, 9: 2 }, classDC: { 1: 1 },
        },
    });
    const rank = Math.ceil(level / 2);
    return {
        id: seat, name: "Plain caster", side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC, spellDC: c.spellDC, spellAttack: c.spellAttack,
        // electric-arc.json's damage, (rank + 1)d4, on one creature and not two: the plainest attack a spell DC can make.
        actions: [{ id: "bolt", name: "Bolt", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "reflex", basic: true, damage: [{ formula: `${rank + 1}d4`, type: "electricity" }], traits: ["cantrip", "concentrate", "manipulate", "electricity"], spell: true, cantrip: true }],
    };
}
