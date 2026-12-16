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
import { isRanged } from "./state.mjs";

const PHYSICAL = ["bludgeoning", "piercing", "slashing"];
const ENERGY = ["acid", "cold", "electricity", "fire", "sonic"];

export function iwrAgainst(actor, target, action = actor?.acting) {
    const base = target?.spec?.iwr;
    const rules = [...(actor?.spec?.ignoresResistance ?? []), ...(action?.ignoresResistance ?? [])];
    if (!base || !rules.length) return base;
    const resistances = { ...(base.resistances ?? {}) };
    const immunities = new Set(base.immunities ?? []);
    for (const r of rules) {
        if (r.when === "melee-strike" && !(action?.kind === "strike" && !isRanged(action))) continue;
        if (r.when === "spell" && !action?.spell) continue;
        const types = r.types === "all" ? [...new Set([...Object.keys(resistances), ...immunities])] : r.types === "physical" ? PHYSICAL : r.types === "energy" ? ENERGY : r.types;
        for (const t of types) {
            const now = resistances[t] ?? resistances.all;
            if (now != null) resistances[t] = Math.max(0, now - (r.amount ?? Infinity));
            if (r.immunity != null && immunities.has(t)) {
                immunities.delete(t);
                resistances[t] = Math.max(0, r.immunity - (r.amount ?? 0));
            }
        }
    }
    return { ...base, resistances, immunities: [...immunities] };
}
