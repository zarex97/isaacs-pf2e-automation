/**
 * A player character's numbers at a level: proficiency, attributes, runes and Hit Points, the way pf2e's
 * character sheet works them out. A class spec supplies its proficiency progression and gear; this turns them into
 * the standing numbers a combatant spec carries (attack, AC, saves, DCs, Hit Points).
 *
 * Proficiency progressions are `{ level: rank }` maps (rank 1 trained … 4 legendary), read as "this rank from this
 * level on". Attributes follow tiers rather than a hand-picked array, so every class is built to the same standard:
 *
 *   key    +4 at 1, +5 at 10, +6 at 17 (apex item), +7 at 20
 *   high   +3 at 1, +4 at 5, +5 at 15
 *   mid    +2 at 1, +3 at 5, +4 at 10, +5 at 20
 *   low    +1 at 1, +2 at 5, +3 at 10, +4 at 15
 *   dump   +0
 *
 * Runes follow the standard wealth curve: weapon potency +1/+2/+3 at 2/10/16, striking/greater/major at 4/12/19;
 * armor potency +1/+2/+3 at 5/11/18; resilient +1/+2/+3 at 8/14/20.
 */
import { propertyRunes } from "./gear.mjs";

const TIERS = {
    key: [[1, 4], [10, 5], [17, 6], [20, 7]],
    high: [[1, 3], [5, 4], [15, 5]],
    mid: [[1, 2], [5, 3], [10, 4], [20, 5]],
    low: [[1, 1], [5, 2], [10, 3], [15, 4]],
    dump: [[1, 0]],
};

/** The value a `{ level: value }` (or `[[level, value]]`) progression has at `level`. */
export function at(progression, level, fallback = 0) {
    const steps = Array.isArray(progression) ? progression : Object.entries(progression ?? {}).map(([l, v]) => [Number(l), v]);
    let value = fallback;
    for (const [from, v] of steps.sort((a, b) => a[0] - b[0])) if (level >= from) value = v;
    return value;
}

export function attribute(tier, level) {
    return at(TIERS[tier] ?? TIERS.dump, level);
}

/** Proficiency bonus: level + 2 × rank when trained or better, 0 untrained. */
export function proficiency(rank, level) {
    return rank > 0 ? level + 2 * rank : 0;
}

export const runes = {
    potency: (level) => at([[2, 1], [10, 2], [16, 3]], level),
    strikingDice: (level) => at([[1, 1], [4, 2], [12, 3], [19, 4]], level),
    armorPotency: (level) => at([[5, 1], [11, 2], [18, 3]], level),
    resilient: (level) => at([[8, 1], [14, 2], [20, 3]], level),
};

/**
 * @param o.level
 * @param o.classHp, o.ancestryHp (default 8)
 * @param o.attributes  { str, dex, con, int, wis, cha } → tier name
 * @param o.prof        { weapon, armor, perception, fortitude, reflex, will, classDC, spell } → progressions
 * @param o.armor       { item, dexCap }   (unarmored is { item: 0, dexCap: 99 })
 * @param o.spellAttribute  which attribute casts, for spell DC and attack
 * @param o.specialization  { level: "spec" | "greater" } — weapon specialization's extra damage
 */
export function chassis(o) {
    const { level } = o;
    const attr = Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].map((a) => [a, attribute(o.attributes?.[a] ?? "dump", level)]));
    const rank = (what) => at(o.prof?.[what], level);
    const prof = (what) => proficiency(rank(what), level);
    const armor = o.armor ?? { item: 0, dexCap: 99 };
    const resilient = runes.resilient(level);
    const spellAttr = attr[o.spellAttribute ?? "wis"];
    return {
        level,
        attr,
        hp: (o.ancestryHp ?? 8) + (o.classHp + attr.con) * level,
        ac: 10 + armor.item + Math.min(attr.dex, armor.dexCap) + prof("armor") + runes.armorPotency(level),
        perception: attr.wis + prof("perception"),
        saves: {
            fortitude: attr.con + prof("fortitude") + resilient,
            reflex: attr.dex + prof("reflex") + resilient,
            will: attr.wis + prof("will") + resilient,
        },
        classDC: 10 + attr[o.key ?? "str"] + prof("classDC"),
        spellDC: 10 + spellAttr + prof("spell"),
        spellAttack: spellAttr + prof("spell"),
        weaponRank: rank("weapon"),
        weaponProf: prof("weapon"),
        specialization: at(o.specialization, level, null),
    };
}

/**
 * A Strike off a chassis and a weapon `{ id, die, type, traits, reach | range, attribute: "str" | "dex", damageAttribute }`.
 * Ranged weapons add no Strength unless `damageAttribute` says so (thrown, propulsive halves are the spec's call).
 */
export function weaponStrike(c, weapon) {
    const attackAttr = c.attr[weapon.attribute ?? "str"];
    const damageAttr = weapon.damageAttribute === null ? 0 : c.attr[weapon.damageAttribute ?? (weapon.range ? "none" : "str")] ?? 0;
    const spec = { spec: [0, 0, 2, 3, 4][c.weaponRank], greater: [0, 0, 4, 6, 8][c.weaponRank] }[c.specialization] ?? 0;
    const flat = damageAttr + spec + (weapon.bonusDamage ?? 0);
    // Property runes come with the standard gear (gear.mjs, #210).
    const runed = propertyRunes(c.level, weapon.moreRunes ?? 0);
    return {
        id: weapon.id,
        kind: "strike",
        name: weapon.name ?? weapon.id,
        attack: attackAttr + c.weaponProf + runes.potency(c.level) + (weapon.itemBonus ?? 0),
        damage: `${runes.strikingDice(c.level)}${weapon.die}${flat ? (flat > 0 ? `+${flat}` : flat) : ""}`,
        type: weapon.type,
        traits: weapon.traits ?? [],
        ...(weapon.range ? { range: weapon.range } : { reach: weapon.reach ?? 5 }),
        ...(runed.length || weapon.extra ? { extra: [...(weapon.extra ?? []), ...runed] } : {}),
    };
}
