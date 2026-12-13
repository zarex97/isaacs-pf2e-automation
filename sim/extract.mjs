/**
 * The extractor: pf2e item JSON (a Paizo pack entry or a homebrew `content/` file — the same format) turned into the
 * Simulator's action specs. It reads what JSON can say — damage, heightening, actions, area, range, defence, traits,
 * frequency, cost — and reports everything else on the item as **unmodelled**, so a verdict says what it rests on.
 *
 *   spellAction(item, { rank, dc, attack }) → { action, unmodelled }
 *
 * A spec adds only what JSON cannot: which spells a character prepares, when its policy uses them.
 */

import { parseFormula } from "./rules/dice.mjs";

/** Rule element keys and fields the extractor understands; anything else on an item is unmodelled. */
export const UNDERSTOOD_RULES = new Set(["FlatModifier", "DamageDice", "AdjustDegreeOfSuccess", "RollTwice"]);

const AREA_TYPES = { burst: "burst", cone: "cone", line: "line", emanation: "emanation", cylinder: "burst", cube: "burst", square: "burst" };

/** Add two formulas, merging dice of the same size: "6d6" + "2d6" is "8d6". */
export function addDice(a, b) {
    const x = parseFormula(a);
    const y = parseFormula(b);
    const dice = new Map();
    for (const d of [...x.dice, ...y.dice]) dice.set(d.faces, (dice.get(d.faces) ?? 0) + d.n);
    const flat = x.flat + y.flat;
    const parts = [...dice].filter(([, n]) => n).map(([faces, n]) => `${n}d${faces}`);
    if (flat) parts.push(String(flat));
    return parts.join("+").replace(/\+-/g, "-") || "0";
}

/** A formula grown by `steps` heightening steps, each adding `per`. */
export function heightened(formula, per, steps) {
    let out = formula;
    for (let i = 0; i < steps; i++) out = addDice(out, per);
    return out;
}

/** Action cost from a pf2e time value: "1", "2", "3", "1 to 3", "reaction", "free". The default is the most. */
export function costFromTime(value, pick = "max") {
    const v = String(value ?? "").trim();
    if (/reaction/i.test(v)) return "reaction";
    if (/free/i.test(v)) return "free";
    const nums = v.match(/\d/g)?.map(Number) ?? [];
    if (!nums.length) return 2;
    return pick === "min" ? Math.min(...nums) : Math.max(...nums);
}

function feetOf(range) {
    const m = String(range ?? "").match(/(\d+)\s*feet/);
    if (m) return Number(m[1]);
    if (/touch/i.test(String(range))) return 5;
    return 30;
}

/**
 * A spell (or focus spell, or cantrip) at a rank, as an action spec. `dc` and `attack` are the caster's spell DC
 * and spell attack. A spell with a save is a `save` action; one with the attack trait is a ranged strike that uses
 * the spell attack; a healing spell is a `heal` action; anything else is returned with its effects unmodelled.
 */
export function spellAction(item, { rank, dc, attack, cost, as = null, bonus = 0 } = {}) {
    const s = item.system;
    const base = s.level?.value ?? 1;
    const castRank = Math.max(base, rank ?? base);
    const traits = s.traits?.value ?? [];
    const unmodelled = [];
    const h = s.heightening;
    const steps = h?.type === "interval" ? Math.floor((castRank - base) / (h.interval ?? 1)) : 0;

    const damage = Object.entries(s.damage ?? {}).map(([key, d]) => ({
        formula: steps && h.damage?.[key] ? heightened(d.formula, h.damage[key], steps) : d.formula,
        type: d.type ?? "untyped",
        healing: (d.kinds ?? []).includes("healing") && !(d.kinds ?? []).includes("damage"),
        persistent: d.category === "persistent",
    }));
    if (h?.type === "fixed") unmodelled.push("fixed heightening");

    const area = s.area ? { type: AREA_TYPES[s.area.type] ?? "burst", size: s.area.value } : null;
    const actionCost = cost ?? costFromTime(s.time?.value);
    const id = item.system.slug ?? item.name;
    const common = {
        id, name: item.name, cost: actionCost, rank: castRank,
        traits: [...traits, "manipulate"].filter((t, i, a) => a.indexOf(t) === i),
        range: feetOf(s.range?.value),
    };

    for (const r of s.rules ?? []) if (!UNDERSTOOD_RULES.has(r.key)) unmodelled.push(`rule ${r.key}`);
    if (s.duration?.value && !damage.length) unmodelled.push(`lasting effect (${s.duration.value})`);

    const save = s.defense?.save;
    const healing = damage.find((d) => d.healing || (s.damage && Object.values(s.damage).some((x) => (x.kinds ?? []).includes("healing"))));
    const hurting = damage.filter((d) => !d.healing);
    let action;
    // A spell that both heals and harms (heal, harm) is cast for its healing unless the spec asks otherwise.
    if (healing && as !== "damage") {
        action = { ...common, kind: "heal", formula: bonus ? addDice(healing.formula, String(bonus)) : healing.formula };
    } else if (save && hurting.length) {
        action = {
            ...common, kind: "save", dc, save: save.statistic, basic: !!save.basic,
            damage: hurting.map(({ formula, type, persistent }) => ({ formula, type, persistent })),
            area: area ?? { type: "single" },
            incapacitation: traits.includes("incapacitation"),
        };
    } else if (traits.includes("attack") && hurting.length) {
        action = {
            ...common, kind: "strike", attack,
            damage: hurting.map(({ formula, type, persistent }) => ({ formula, type, persistent })),
            traits: [...common.traits, "ranged"],
        };
    } else {
        action = null;
        unmodelled.push("no damage, save, attack or healing the extractor can read");
    }
    return { action, unmodelled };
}

/** Rule elements on an item the Simulator does not read, by key. */
export function unmodelledRules(item) {
    return (item.system?.rules ?? []).filter((r) => !UNDERSTOOD_RULES.has(r.key)).map((r) => r.key);
}
