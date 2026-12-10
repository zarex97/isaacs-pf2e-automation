/**
 * The standard DC for a level — pf2e's "DCs by Level" table (Player Core), which pf2e's own `calculateDC` reads and
 * the module cannot import. *Overdrive*: "Attempt a Crafting check that has a standard DC for your level."
 */
const TABLE = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];

/** The standard DC for `level` (−1 and below read as 0, past 25 the table's last step of 2 per level continues). */
export function standardDC(level) {
    const n = Math.max(0, Math.trunc(Number(level) || 0));
    return n < TABLE.length ? TABLE[n] : TABLE[TABLE.length - 1] + 2 * (n - (TABLE.length - 1));
}

const RARITY = { common: 0, uncommon: 2, rare: 5, unique: 10 };
const DIFFICULTY = { "incredibly-easy": -10, "very-easy": -5, easy: -2, normal: 0, hard: 2, "very-hard": 5, "incredibly-hard": 10 };

/** The standard DC for `level`, adjusted as pf2e adjusts it: by rarity (uncommon +2, rare +5, unique +10) and difficulty. */
export function levelDC(level, { rarity = "common", difficulty = "normal" } = {}) {
    return standardDC(level) + (RARITY[rarity] ?? 0) + (DIFFICULTY[difficulty] ?? 0);
}
