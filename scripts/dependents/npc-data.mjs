/**
 * A Dependent's statistics, written in pf2e's NPC shape (Docs/adr/0005): the `system` fields an NPC actor holds,
 * and its Strikes as `melee` items. Pure, so the shape is tested offline; `dependents/index.mjs` writes it.
 *
 * The shape is pf2e 8's, as its own bestiaries store it: abilities as `mod`, `attributes.ac.value`,
 * `attributes.hp.max`, `perception.mod` with `senses`, `saves.<save>.value`, `skills.<skill>.base`, immunities as
 * `{ type }`, a Strike's `bonus.value` and `damageRolls`.
 */

/** pf2e's NPC sizes, keyed as the statistics write them. */
const SIZES = { tiny: "tiny", sm: "sm", med: "med", lg: "lg", huge: "huge", grg: "grg" };

/** The NPC `system` fields a Dependent's statistics set. Hit Points are left to the caller: current HP is the actor's. */
export function npcSystem(stats) {
    const saves = Object.fromEntries(Object.entries(stats.saves).map(([save, value]) => [save, { value, saveDetail: "" }]));
    const others = Object.entries(stats.speed).filter(([type]) => type !== "land").map(([type, value]) => ({ type, value }));
    return {
        abilities: Object.fromEntries(Object.entries(stats.abilities).map(([ability, mod]) => [ability, { mod }])),
        "attributes.ac.value": stats.ac,
        "attributes.hp.max": stats.hp,
        "attributes.immunities": stats.immunities.map((type) => ({ type })),
        "attributes.resistances": (stats.resistances ?? []).map((r) => ({ type: r.type, value: r.value, exceptions: r.exceptions ?? [], doubleVs: [] })),
        "attributes.speed.value": stats.speed.land,
        "attributes.speed.otherSpeeds": others,
        "details.level.value": stats.level,
        "perception.mod": stats.perception,
        // Tremorsense is imprecise unless said otherwise (*Sensory Array*: "tremorsense (imprecise) 30 feet").
        "perception.senses": Object.entries(stats.extraSenses ?? {}).map(([type, range]) => (range ? { type, range, ...(type === "tremorsense" ? { acuity: "imprecise" } : {}) } : { type })),
        saves,
        skills: Object.fromEntries(Object.entries(stats.skills).map(([skill, base]) => [skill, { base }])),
        "traits.size.value": SIZES[stats.size] ?? "med",
        ...(stats.languages?.length ? { "details.languages.value": [...stats.languages] } : {}),
        "traits.value": [...stats.traits],
    };
}

/** A Strike as a pf2e `melee` item's source. `name` is what the sheet shows. */
export function meleeItem(strike, name) {
    const sign = strike.damageBonus >= 0 ? "+" : "-";
    const damage = strike.damageBonus ? `${strike.damage}${sign}${Math.abs(strike.damageBonus)}` : strike.damage;
    return {
        name,
        type: "melee",
        system: {
            slug: strike.slug,
            bonus: { value: strike.bonus },
            damageRolls: Object.fromEntries([{ damage, damageType: strike.type }, ...(strike.extra ?? []).map((part) => ({ damage: part.damage, damageType: part.type, ...(part.category ? { category: part.category } : {}) }))].map((roll, i) => [i, roll])),
            traits: { value: ["unarmed", ...strike.traits], rarity: "common" },
            range: strike.range ?? null,
            ...(strike.range ? { attack: { value: "" } } : {}),
        },
    };
}
