/**
 * A construct companion's statistics, worked out from its owner — the numbers a Dependent's NPC actor is kept at
 * (Docs/adr/0005). Pure: no Foundry, so the rules are tested offline against the text they come from
 * (Archives of Nethys' remastered Guns & Gears, `build/data/aon-text.json`).
 *
 *   - A companion "has the same level you do", and "calculate[s] their modifiers and DCs just as you do": a
 *     proficiency bonus is the rank's bonus plus the level once trained.
 *   - Prototype → advanced → incredible → paragon, each step adding to the one before (the tier feats).
 */

export const TIERS = ["prototype", "advanced", "incredible", "paragon"];
const RANK_BONUS = [0, 2, 4, 6, 8];

/** The proficiency bonus at a rank (0 untrained … 4 legendary) and level. */
export const proficiency = (rank, level) => (rank > 0 ? RANK_BONUS[rank] + level : 0);

const IMMUNITIES = ["bleed", "death-effects", "disease", "doomed", "drained", "fatigued", "healing", "nonlethal-attacks", "paralyzed", "poison", "sickened", "unconscious", "vitality", "void"];

/**
 * @param {object} owner
 * @param {number} owner.level
 * @param {"prototype"|"advanced"|"incredible"|"paragon"} [owner.tier]
 * @param {"sm"|"med"|"lg"} [owner.size]          Small or Medium; Large from advanced on.
 * @param {"slashing"|"piercing"} [owner.secondDamage]  The agile attack's type, chosen when gained.
 */
/** Miracle Gears' skills and the attribute each is based on. */
const MIRACLE_SKILLS = { arcana: "int", crafting: "int", occultism: "int", society: "int", deception: "cha", diplomacy: "cha", intimidation: "cha", performance: "cha" };

export function constructStatistics({ level, tier = "prototype", size = "med", secondDamage = "piercing", modifications = [], launcherDamage = "bludgeoning", revolutionary = false, offensiveBoost = null, persistentBoost = false,
    miracleSkills = [], language = null, weaponry = null, turret = false }) {
    const step = TIERS.indexOf(tier);
    if (step < 0) throw new Error(`"${tier}" is not a construct companion tier (${TIERS.join(", ")})`);
    const has = (slug) => modifications.includes(slug);
    // "Your construct is Large" — Increased Size makes it Large at any tier; otherwise only an advanced companion may be.
    if (size === "lg" && step < 1 && !has("increased-size")) throw new Error("a construct companion can be Large only from advanced on");
    if (has("increased-size")) size = "lg";
    const at = (from) => step >= TIERS.indexOf(from);

    // Str +3, Dex +3, Con +2, Int –4, Wis +1, Cha +0; +1, +2, +1 to the four physical-and-Wisdom at each tier.
    const boost = (at("advanced") ? 1 : 0) + (at("incredible") ? 2 : 0) + (at("paragon") ? 1 : 0);
    // Miracle Gears: "Its Intelligence modifier increases by 2".
    const abilities = { str: 3 + boost, dex: 3 + boost, con: 2 + boost, int: -4 + (has("miracle-gears") ? 2 : 0), wis: 1 + boost, cha: 0 };

    const ranks = {
        unarmed: at("paragon") ? 2 : 1,
        unarmored: at("paragon") ? 2 : 1,
        saves: at("paragon") ? 3 : at("advanced") ? 2 : 1,
        perception: at("paragon") ? 3 : at("advanced") ? 2 : 1,
        acrobatics: at("paragon") ? 3 : at("incredible") ? 2 : 1,
        athletics: at("paragon") ? 3 : at("incredible") ? 2 : 1,
        intimidation: at("advanced") ? 1 : 0,
        stealth: at("advanced") ? 1 : 0,
        survival: at("advanced") ? 1 : 0,
    };
    // Wonder Gears trains Intimidation, Stealth and Survival; an advanced companion that has it is expert in them
    // ("If the construct is your innovation and it was already trained in those skills from a modification, increase
    // its proficiency rank in those skills to expert"). Marvelous Gears raises each a step from there, and again with
    // Revolutionary Innovation.
    for (const skill of ["intimidation", "stealth", "survival"]) {
        if (has("wonder-gears")) ranks[skill] = at("advanced") ? 2 : 1;
        if (has("marvelous-gears")) ranks[skill] = Math.max(2, ranks[skill] + 1) + (revolutionary ? 1 : 0);
        ranks[skill] = Math.min(ranks[skill], 4);
    }
    const p = (rank) => proficiency(rank, level);

    const dice = at("paragon") ? 3 : at("advanced") ? 2 : 1;
    const extra = at("paragon") ? 4 : at("incredible") ? 2 : 0;
    const attack = (ability) => abilities[ability] + p(ranks.unarmed);
    const traits = at("incredible") ? ["magical"] : [];
    const strikes = [
        { slug: "fist", damage: `${dice}d8`, type: "bludgeoning", bonus: attack("str"), damageBonus: abilities.str + extra, traits: [...traits] },
        // Agile and finesse: the better of Strength and Dexterity to hit.
        { slug: "spike", damage: `${dice}d6`, type: secondDamage, bonus: Math.max(attack("str"), attack("dex")), damageBonus: abilities.str + extra, traits: ["agile", "finesse", ...traits] },
    ];

    // Projectile Launcher: "a ranged unarmed attack that deals 1d4 bludgeoning or piercing damage … propulsive … range
    // increment of 30 feet" — propulsive adds half Strength, rounded down, when it is positive.
    // *Turret Configuration*: as a turret, "the damage die from its projectile launcher increases to 1d6 and the range
    // increment increases to 60 feet".
    const asTurret = turret && has("turret-configuration");
    if (has("projectile-launcher")) {
        strikes.push({ slug: "launcher", damage: `${dice}d${asTurret ? 6 : 4}`, type: launcherDamage, bonus: attack("dex"), damageBonus: Math.max(0, Math.floor(abilities.str / 2)) + extra, traits: ["propulsive", ...traits], range: { increment: asTurret ? 60 : 30 } });
    }
    // *Advanced Weaponry*: the chosen attack gains the chosen initial weapon modification's traits.
    if (weaponry && has("advanced-weaponry")) {
        const strike = strikes.find((s) => s.slug === weaponry.strike);
        if (strike) strike.traits = [...new Set([...strike.traits, ...(weaponry.traits ?? [])])];
    }
    // Offensive Boost: "if your innovation is a construct, the boost applies to your construct companion's Strikes" — an
    // additional 1d6 of the type the inventor chose, on every Strike the construct has.
    // *Persistent Boost*: "When you or your construct innovation damage a foe with offensive boost, that foe also takes 1d8
    // persistent damage of the same damage type".
    if (offensiveBoost) for (const strike of strikes) strike.extra = [{ damage: "1d6", type: offensiveBoost }, ...(persistentBoost ? [{ damage: "1d8", type: offensiveBoost, category: "persistent" }] : [])];
    const speed = { land: has("accelerated-mobility") ? 40 : 25 };
    if (has("amphibious")) speed.swim = 25;
    if (has("climbing-limbs")) speed.climb = Math.floor(speed.land / 2);
    if (has("flight-chassis")) speed.fly = 25;
    const extraSenses = has("sensory-array") ? { "low-light-vision": null, darkvision: null, tremorsense: 30 } : {};
    const resistances = has("resistant-coating") ? [{ type: "all-damage", value: 5, exceptions: ["adamantine"] }] : [];

    return {
        level,
        tier,
        size,
        modifications: [...modifications],
        extraSenses,
        resistances,
        traits: ["construct", "minion"],
        abilities,
        ranks,
        // Durable Construction: "Increase its maximum HP by your level."
        hp: 10 + (6 + abilities.con) * level + (has("durable-construction") ? level : 0),
        ac: 10 + abilities.dex + p(ranks.unarmored),
        perception: abilities.wis + p(ranks.perception),
        saves: { fortitude: abilities.con + p(ranks.saves), reflex: abilities.dex + p(ranks.saves), will: abilities.wis + p(ranks.saves) },
        skills: Object.fromEntries([
            ...[["acrobatics", "dex"], ["athletics", "str"], ["intimidation", "cha"], ["stealth", "dex"], ["survival", "wis"]]
                .filter(([skill]) => ranks[skill] > 0)
                .map(([skill, ability]) => [skill, abilities[ability] + p(ranks[skill])]),
            // *Miracle Gears*: "your construct becomes legendary in two Intelligence- or Charisma-based skills of your choice".
            ...(has("miracle-gears") ? miracleSkills : []).map((skill) => [skill, abilities[MIRACLE_SKILLS[skill] ?? "int"] + p(4)]),
        ]),
        languages: has("miracle-gears") && language ? [language] : [],
        strikes,
        speed,
        senses: { vision: "precise", hearing: "imprecise", touch: "vague" },
        immunities: [...IMMUNITIES],
    };
}
