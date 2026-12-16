/**
 * Resistance ignored by the attacker (#235): Devastator (a barbarian's melee Strikes ignore 10 resistance to physical damage),
 * Overwhelming Energy and Overwhelming Spellstrike (a spell ignores the caster's level of resistance to acid, cold, electricity,
 * fire and sonic), Annihilating Swing (every resistance), Strategic Bypass.
 *
 * A rule is `{ amount, types, when?, immunity? }`:
 *   amount    how much resistance is ignored (Infinity: all of it)
 *   types     "all", "physical", "energy" (acid, cold, electricity, fire, sonic) or a list of damage types
 *   when      "melee-strike" or "spell": the action it applies to (omitted: any)
 *   immunity  treat an immunity to those types as a resistance of this much instead
 *
 * Rules come from the attacker's spec (`ignoresResistance`, always), from the action (`ignoresResistance`, while it is used), and
 * from the action the attacker is performing (`actor.acting`, set by `execute`). A target without them keeps its own table.
 */
import { hasTrait, isRanged } from "./state.mjs";

const PHYSICAL = ["bludgeoning", "piercing", "slashing"];
const ENERGY = ["acid", "cold", "electricity", "fire", "sonic"];

/**
 * The traits and materials the damage of an action carries, which a weakness, resistance or immunity may be keyed to
 * (holy, unholy, cold-iron, silver, adamantine, area-damage…): the action's own traits and `material`, an area, what its
 * actor's effects grant (`damageTags`: Sanctify Armament's holy) and what its spec does (`damageTags`).
 */
export function damageTags(actor, action, target = null) {
    const tags = new Set([...(action?.traits ?? []), ...(actor?.spec?.damageTags ?? [])]);
    if (action?.material) tags.add(action.material);
    if (action?.area) tags.add("area-damage");
    for (const t of action?.damageTags ?? []) tags.add(t);
    for (const e of actor?.effects ?? []) for (const t of e.damageTags ?? []) tags.add(t);
    // A material chosen against this target (Precious Munitions' silver, cold iron or adamantine): `tagsAgainst(target)` on an effect.
    if (target) for (const e of actor?.effects ?? []) for (const t of e.tagsAgainst?.(target, action) ?? []) tags.add(t);
    return tags;
}

export function iwrAgainst(actor, target, action = actor?.acting) {
    const base = target?.spec?.iwr ?? ((target?.effects ?? []).some((e) => e.resistsFrom || e.resistances) ? {} : undefined);
    if (!base) return base;
    const tags = damageTags(actor, action, target);
    const named = new Set(Object.values(base.exceptions ?? {}).flat());
    const keyed = tags.size && [...tags].some((t) => base.weaknesses?.[t] || base.resistances?.[t] || base.immunities?.includes(t) || named.has(t));
    // Resistance the target's effects give against creatures with a trait (Oath of the Defender, Aura of Righteousness): `resistsFrom: [{ traits, amount }]`.
    const guarded = (target.effects ?? []).flatMap((e) => e.resistsFrom ?? []).filter((r) => hasTrait(actor, r.traits));
    // Resistance an effect on the target gives against a damage type or category (Mental Buffer's, while the psyche is unleashed): `resistances: { mental: n }`.
    const given = (target?.effects ?? []).flatMap((e) => Object.entries(e.resistances ?? {}));
    const withGiven = (iwr) => {
        if (!given.length) return iwr;
        const resistances = { ...(iwr.resistances ?? {}) };
        for (const [k, v] of given) resistances[k] = Math.max(resistances[k] ?? 0, v);
        return { ...iwr, resistances };
    };
    const withGuard = (iwr) => {
        iwr = withGiven(iwr);
        if (!guarded.length) return iwr;
        const amount = Math.max(...guarded.map((r) => r.amount));
        return { ...iwr, resistances: { ...(iwr.resistances ?? {}), "all-damage": Math.max(iwr.resistances?.["all-damage"] ?? 0, amount) } };
    };
    const rules = [...(actor?.spec?.ignoresResistance ?? []), ...(action?.ignoresResistance ?? []), ...(actor?.effects ?? []).flatMap((e) => e.ignoresResistance ?? [])]
        .filter((r) => !r.only || r.only === target?.id);
    if (!rules.length) return withGuard(keyed ? { ...base, tags: [...tags] } : base);
    const resistances = { ...(base.resistances ?? {}) };
    const immunities = new Set(base.immunities ?? []);
    for (const r of rules) {
        if (r.when === "melee-strike" && !(action?.kind === "strike" && !isRanged(action))) continue;
        if (r.when === "spell" && !action?.spell) continue;
        const types = r.types === "all" ? [...new Set([...Object.keys(resistances), ...immunities])] : r.types === "physical" ? [...PHYSICAL, "physical"] : r.types === "energy" ? [...ENERGY, "energy"] : r.types;
        for (const t of types) {
            const now = resistances[t] ?? resistances["all-damage"] ?? resistances.all;
            if (now != null) resistances[t] = Math.max(0, now - (r.amount ?? Infinity));
            if (r.immunity != null && immunities.has(t)) {
                immunities.delete(t);
                resistances[t] = Math.max(0, r.immunity - (r.amount ?? 0));
            }
        }
    }
    return withGuard({ ...base, resistances, immunities: [...immunities], ...(keyed ? { tags: [...tags] } : {}) });
}
