/**
 * Standard gear (#210): what a character of a level is expected to own beyond the fundamental runes the chassis already
 * counts, the same for the Reference party, the class under test and the Replacement. One simple set, no item chosen to
 * suit a class, and nothing before the level GM Core's treasure tables would put it in a character's hands: a permanent
 * item of at most the character's own level, one or two a level below.
 *
 *   weapon     a property rune for each point of potency: astral (8th, 1d6 spirit), flaming (10th, 1d6 fire), frost (16th, 1d6 cold)
 *   armor      energy-resistant: fire 5 (8th) and 10 (12th), cold 10 (12th), electricity 10 (18th)
 *   skills     +1 (3rd), +2 (9th), +3 (17th) item bonus to the skills it raised past trained
 *   caster     a wand and a staff: one more casting a day of the rank under the highest from 6th, of the two under it from
 *              12th, of the three under it from 16th (a wand of rank n is an item of level 2n + 1)
 *   potions    two healing potions a day, the best of its level and the one before it: two actions to draw and drink, or to
 *              give to a friend beside it
 *
 * Not in it: a rune's extra on a critical hit, ghost touch, fortification, talismans, scrolls, consumables that are not
 * healing. `--gear none` is every Band before v4.
 */
export const GEAR = {
    standard: "runes, potions and the rest a character of that level is expected to own",
    none: "fundamental runes only",
};

const from = (steps, level) => steps.reduce((v, [l, x]) => (level >= l ? x : v), 0);

/** The set in force: what `weaponStrike` and `skillModifier` read as a Build is made. A run's setup names it first. */
let worn = "none";
export function wear(gear = "none") {
    if (!GEAR[gear]) throw new Error(`Unknown gear "${gear}": ${Object.keys(GEAR).join(", ")}`);
    const before = worn;
    worn = gear;
    return before;
}

const PROPERTY = [[8, "spirit"], [10, "fire"], [16, "cold"]];

/** The damage a weapon's property runes add to each hit at `level`; `more` runes past the potency's own (Rune Capacity). */
export function propertyRunes(level, more = 0) {
    if (worn === "none") return [];
    const types = PROPERTY.filter(([l]) => level >= l).map(([, type]) => type);
    for (let i = 0; i < more && types.length; i++) types.push(["electricity", "acid"][i] ?? "acid");
    return types.map((type) => ({ formula: "1d6", type }));
}

/** The item bonus to a skill of `rank` at `level`. */
export function skillItem(rank, level) {
    return worn === "none" || rank < 2 ? 0 : from([[3, 1], [9, 2], [17, 3]], level);
}

/** Healing potions by level (equipment/healing-potion-*.json). */
const POTIONS = [[1, "1d8"], [3, "2d8+5"], [6, "3d8+10"], [12, "6d8+20"], [18, "8d8+30"]];

export function potions(level) {
    const have = POTIONS.filter(([l]) => level >= l).slice(-2).reverse();
    return have.map(([l, formula]) => ({
        id: `healing-potion-${l}`, name: "Healing potion", feature: "healing potion", kind: "heal", cost: 2, formula, reach: 5, traits: ["manipulate"],
        // At 1st and 2nd there is one kind, and two of it.
        frequency: { per: "day", max: have.length === 1 ? 2 : 1 },
    }));
}

/** The resistances of the armor's runes. */
function resistances(level) {
    const fire = from([[8, 5], [12, 10]], level);
    return { ...(fire ? { fire } : {}), ...(level >= 12 ? { cold: 10 } : {}), ...(level >= 18 ? { electricity: 10 } : {}) };
}

/** A full caster's slots, a pool by rank: ranks up to about half the level (a magus or a summoner holds only its highest two). */
const fullCaster = (slots, level) => Number.isFinite(slots?.[1]) && Object.keys(slots).filter((r) => slots[r] > 0 && Number(r) >= 1).length >= Math.min(9, Math.ceil(level / 2)) - 1;

/** A Build with the standard set on: its potions, armor runes, wand and staff. The weapon's runes and skill items are in it already. */
export function equip(spec, gear = worn) {
    if (gear === "none") return spec;
    const { level } = spec;
    const out = { ...spec, actions: [...spec.actions, ...potions(level)] };
    const resist = resistances(level);
    if (Object.keys(resist).length) {
        const own = spec.iwr?.resistances ?? {};
        out.iwr = { ...(spec.iwr ?? {}), resistances: { ...own, ...Object.fromEntries(Object.entries(resist).map(([k, v]) => [k, Math.max(v, own[k] ?? 0)])) } };
    }
    const slots = spec.resources?.slots;
    if (level >= 6 && fullCaster(slots, level)) {
        const top = Math.min(10, Math.ceil(level / 2));
        const more = { ...slots };
        for (let i = 1; i <= from([[6, 1], [12, 2], [16, 3]], level); i++) if (more[top - i] != null) more[top - i] += 1;
        out.resources = { ...spec.resources, slots: more };
    }
    return out;
}
