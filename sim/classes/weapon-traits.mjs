/**
 * Weapon traits that change the Strikes around a Strike, for a spec whose weapon has them: the engine itself reads agile,
 * deadly, fatal and reach. Each from pf2e's own trait texts (`static/lang/en.json`, TraitDescription*).
 *
 *   backswing   after a miss, +1 circumstance to the next attack with the weapon this turn
 *   forceful    the second Strike of a turn deals 1 more a weapon die, the third and later 2 (circumstance)
 *   sweep       +1 circumstance to attack a creature when another was attacked with it this turn (its own Strike action only)
 *   tearing     a hit leaves 1 persistent bleed, 2 from a greater striking rune
 *
 *   weaponTraits()               the plugin; it reads the traits off each Strike's action
 *   maneuversOf(weapon, bonus)   Trip, Shove, Grapple and Disarm as check actions, for the traits the weapon has (`bonus`: its item bonus)
 */
import { traitsOf } from "../engine/actions.mjs";
import { isRanged } from "../engine/state.mjs";
import { SUCCESS } from "../rules/degree.mjs";
import { addEffect } from "../rules/conditions.mjs";

const diceIn = (damage) => Number(String(damage).match(/^(\d+)d/)?.[1] ?? 1);
const drop = (c, ...slugs) => { c.effects = c.effects.filter((e) => !slugs.includes(e.slug)); };

export function weaponTraits() {
    const turn = (owner) => ({ of: owner.id, phase: "end", turns: 1 });
    return {
        id: "weapon-traits",
        on: {
            encounterStart: ({ owner }) => { owner.memory.weaponTraits = { struck: 0, swept: new Set() }; },
            turnStart: ({ owner, actor }) => {
                if (actor !== owner) return;
                owner.memory.weaponTraits = { struck: 0, swept: new Set() };
                drop(owner, "trait-backswing", "trait-forceful", "trait-sweep");
            },
            actionStart: ({ owner, actor, action, choice }) => {
                if (actor !== owner || action.kind !== "strike" || !traitsOf(action).has("sweep")) return;
                const others = [...(owner.memory.weaponTraits?.swept ?? [])].some((id) => id !== choice?.targets?.[0]?.id);
                if (others) addEffect(owner, { slug: "trait-sweep", feature: "sweep", modifiers: [{ domains: ["attack"], value: 1, type: "circumstance" }], expiry: turn(owner) }, owner.id);
            },
            actionEnd: ({ owner, actor }) => { if (actor === owner) drop(owner, "trait-sweep"); },
            strike: ({ owner, actor, target, action, degree }) => {
                if (actor !== owner || action.spell) return;
                const m = (owner.memory.weaponTraits ??= { struck: 0, swept: new Set() });
                const traits = traitsOf(action);
                m.swept.add(target.id);
                m.struck++;
                if (traits.has("backswing")) {
                    drop(owner, "trait-backswing");
                    if (degree < SUCCESS) addEffect(owner, { slug: "trait-backswing", feature: "backswing", modifiers: [{ domains: ["attack"], value: 1, type: "circumstance" }], expiry: turn(owner) }, owner.id);
                }
                if (traits.has("forceful")) {
                    drop(owner, "trait-forceful");
                    addEffect(owner, { slug: "trait-forceful", feature: "forceful", modifiers: [{ domains: ["strike-damage"], value: Math.min(2, m.struck) * diceIn(action.damage), type: "circumstance" }], expiry: turn(owner) }, owner.id);
                }
                if (traits.has("tearing") && degree >= SUCCESS && target.hp > 0 && !target.persistent.some((p) => p.type === "bleed")) {
                    target.persistent.push({ formula: diceIn(action.damage) >= 3 ? "2" : "1", type: "bleed", source: owner.id, feature: "tearing" });
                }
            },
        },
    };
}

/** The maneuvers a weapon's traits allow with it, its item bonus on the check. Success and failure as Player Core prints them. */
export function maneuversOf(weapon, bonus = 0) {
    const has = (t) => (weapon.traits ?? []).includes(t);
    const reach = weapon.reach ?? 5;
    const prone = { type: "condition", slug: "prone" };
    const held = { turns: 2, phase: "end", of: "actor" };
    const loose = (turns) => [{ type: "effect", effect: { slug: "disarmed", modifiers: [{ domains: ["attack"], value: -2, type: "circumstance" }], duration: { turns, phase: "start" } } }];
    const base = { kind: "check", skill: "athletics", cost: 1, reach, traits: ["attack"], bonus };
    const out = [];
    if (has("trip") || has("ranged-trip")) {
        const far = has("ranged-trip") && isRanged(weapon);
        out.push({ ...base, id: "trip", name: "Trip", feature: "trip", against: "reflex", ...(far ? { reach: weapon.range, bonus: bonus - 2 } : {}),
            effects: { criticalSuccess: [prone, { type: "damage", formula: "1d6", damageType: "bludgeoning" }], success: [prone], ...(far ? {} : { criticalFailure: [{ ...prone, self: true }] }) } });
    }
    if (has("shove")) {
        out.push({ ...base, id: "shove", name: "Shove", feature: "shove", against: "fortitude",
            effects: { criticalSuccess: [{ type: "push", feet: 10 }], success: [{ type: "push", feet: 5 }], criticalFailure: [{ ...prone, self: true }] } });
    }
    if (has("grapple")) {
        out.push({ ...base, id: "grapple", name: "Grapple", feature: "grapple", against: "fortitude",
            effects: { criticalSuccess: [{ type: "condition", slug: "restrained", duration: held }], success: [{ type: "condition", slug: "grabbed", duration: held }] } });
    }
    if (has("disarm")) {
        out.push({ ...base, id: "disarm", name: "Disarm", feature: "disarm", against: "reflex",
            effects: { criticalSuccess: [...loose(2), { type: "condition", slug: "slowed", value: 1, duration: { turns: 1, phase: "end" } }], success: loose(1) } });
    }
    return out;
}
