/**
 * Damage formulas: "2d8+4", "1d6", "3", "2d6+1d4-1". Parsed once into dice and a flat part, then rolled or
 * averaged. A formula may also arrive already parsed ({ dice: [{ n, faces }], flat }).
 */
const TERM = /([+-]?)\s*(\d+)(?:d(\d+))?/g;

const PARSED = new Map();

export function parseFormula(formula) {
    if (formula && typeof formula === "object") return { dice: formula.dice ?? [], flat: formula.flat ?? 0 };
    const key = String(formula ?? "0");
    let parsed = PARSED.get(key);
    if (!parsed) PARSED.set(key, (parsed = parseText(key, formula)));
    return parsed;
}

function parseText(key, formula) {
    const text = key.replace(/\s+/g, "");
    const dice = [];
    let flat = 0;
    let matched = "";
    for (const [whole, sign, count, faces] of text.matchAll(TERM)) {
        matched += whole;
        const s = sign === "-" ? -1 : 1;
        if (faces) dice.push({ n: s * Number(count), faces: Number(faces) });
        else flat += s * Number(count);
    }
    if (matched.replace(/^\+/, "") !== text.replace(/^\+/, "")) throw new Error(`Unreadable damage formula: ${formula}`);
    return { dice, flat };
}

export function averageOf(formula) {
    const { dice, flat } = parseFormula(formula);
    return dice.reduce((sum, d) => sum + (d.n * (d.faces + 1)) / 2, 0) + flat;
}

/** Rolls every die; a negative count subtracts. Never below zero: damage cannot heal. */
export function rollFormula(formula, rng) {
    const { dice, flat } = parseFormula(formula);
    let total = flat;
    for (const d of dice) {
        const sign = Math.sign(d.n);
        for (let i = 0; i < Math.abs(d.n); i++) total += sign * rng.die(d.faces);
    }
    return Math.max(0, total);
}

/** The same formula with every die's faces changed — fatal's crit dice. */
export function withFaces(formula, faces) {
    const { dice, flat } = parseFormula(formula);
    return { dice: dice.map((d) => ({ n: d.n, faces })), flat };
}

/** How many weapon dice a formula has: what deadly and fatal count. */
export function diceCount(formula) {
    return parseFormula(formula).dice.reduce((sum, d) => sum + Math.max(0, d.n), 0);
}
