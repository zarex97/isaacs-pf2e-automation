/**
 * Damage: rolled once, read at any degree.
 *
 * Counterfactual credit asks "what would this blow have done had the bard not been singing?" — the same dice, a
 * different degree, different modifiers. So the dice are rolled into a `RolledDamage` first, and `readDamage`
 * turns it into hit points for any degree and any modifier total without rolling again.
 *
 * An instance is `{ formula, type, precision?, persistent? }`. A Strike's crit doubles the dice and modifiers;
 * deadly and fatal's extra die is added after doubling, as pf2e prints it.
 */
import { averageOf, diceCount, parseFormula, rollFormula, withFaces } from "./dice.mjs";

/** Traits like "deadly-d10" or "fatal-d12" → faces, or null. */
export function traitFaces(traits, name) {
    const t = (traits ?? []).find((x) => x.startsWith(`${name}-d`));
    return t ? Number(t.slice(name.length + 2)) : null;
}

/** Deadly adds one die, two at three weapon dice, three at four (greater and major striking). */
function deadlyDice(weaponDice) {
    if (weaponDice >= 4) return 3;
    if (weaponDice >= 3) return 2;
    return 1;
}

/** Normalise a spec's damage (a formula string with a type, or a list of instances) into instances. */
export function instancesOf(damage, type = "untyped") {
    if (damage == null) return [];
    if (Array.isArray(damage)) return damage.map((d) => (typeof d === "string" ? { formula: d, type } : d));
    if (typeof damage === "string") return [{ formula: damage, type }];
    return [damage];
}

/**
 * Roll every die a degree could need. `crit` holds the dice a critical hit uses instead (fatal changes them), and
 * `afterDouble` what a crit adds after doubling.
 */
export function rollDamage(instances, rng, traits = []) {
    const fatal = traitFaces(traits, "fatal");
    const deadly = traitFaces(traits, "deadly");
    const normal = [];
    const crit = [];
    const afterDouble = [];
    instances.forEach((inst, i) => {
        const value = rollFormula(inst.formula, rng);
        normal.push({ type: inst.type, value, persistent: !!inst.persistent });
        // Only the first instance is the weapon's own dice; deadly and fatal ride on it.
        if (i === 0 && fatal && !inst.precision) {
            const { flat } = parseFormula(inst.formula);
            const dice = withFaces(inst.formula, fatal);
            const rolled = rollFormula({ dice: dice.dice, flat: 0 }, rng) + flat;
            crit.push({ type: inst.type, value: Math.max(0, rolled), persistent: false });
            afterDouble.push({ type: inst.type, value: rng.die(fatal) });
        } else {
            crit.push(normal[normal.length - 1]);
        }
        if (i === 0 && deadly && !inst.precision) {
            let extra = 0;
            for (let k = 0; k < deadlyDice(diceCount(inst.formula)); k++) extra += rng.die(deadly);
            afterDouble.push({ type: inst.type, value: extra });
        }
    });
    return { normal, crit, afterDouble };
}

/** The same shape filled with averages, for expected values. */
export function averageDamage(instances, traits = []) {
    const fatal = traitFaces(traits, "fatal");
    const deadly = traitFaces(traits, "deadly");
    const normal = instances.map((inst) => ({ type: inst.type, value: averageOf(inst.formula), persistent: !!inst.persistent }));
    const crit = normal.map((n, i) => {
        if (i !== 0 || !fatal || instances[0].precision) return n;
        return { ...n, value: averageOf(withFaces(instances[0].formula, fatal)) };
    });
    const afterDouble = [];
    if (instances.length && !instances[0].precision) {
        if (fatal) afterDouble.push({ type: instances[0].type, value: (fatal + 1) / 2 });
        if (deadly) afterDouble.push({ type: instances[0].type, value: (deadlyDice(diceCount(instances[0].formula)) * (deadly + 1)) / 2 });
    }
    return { normal, crit, afterDouble };
}

/**
 * Hit points per damage type at a degree. `multiplier` is the degree's (STRIKE or BASIC_SAVE); `bonus` the stacked
 * damage modifier, added to the first instance. Persistent instances are returned apart: they are applied as a
 * condition, not now. A Strike's crit doubles; a basic save multiplies the rolled total.
 */
export function readDamage(rolled, { multiplier, bonus = 0, strikeCrit = false }) {
    const now = new Map();
    const persistent = [];
    if (multiplier <= 0) return { now, persistent };
    const source = strikeCrit ? rolled.crit : rolled.normal;
    source.forEach((inst, i) => {
        let value = inst.value + (i === 0 ? bonus : 0);
        value = Math.max(0, value);
        value = strikeCrit ? value * 2 : Math.floor(value * multiplier);
        if (inst.persistent) persistent.push({ type: inst.type, value: strikeCrit ? value : inst.value });
        else now.set(inst.type, (now.get(inst.type) ?? 0) + value);
    });
    if (strikeCrit) for (const extra of rolled.afterDouble) now.set(extra.type, (now.get(extra.type) ?? 0) + extra.value);
    return { now, persistent };
}

const PHYSICAL = new Set(["bludgeoning", "piercing", "slashing"]);
const TYPES = new Set(["bludgeoning", "piercing", "slashing", "acid", "cold", "electricity", "fire", "sonic", "force", "vitality", "void", "spirit", "mental", "poison", "bleed"]);
const ENERGY = new Set(["acid", "cold", "electricity", "fire", "sonic", "force", "vitality", "void"]);

/**
 * Immunities, then resistances, then weaknesses, per type. Returns the total and how much each defence changed it,
 * so mitigation can be credited.
 */
export function applyIWR(byType, iwr = {}) {
    const immune = new Set(iwr.immunities ?? []);
    const resist = iwr.resistances ?? {};
    const weak = iwr.weaknesses ?? {};
    // A weakness or resistance in pf2e's data is keyed by a damage type, a category (physical, energy, all-damage) or a trait or
    // material the damage carries (holy, unholy, cold-iron, silver, area-damage…): `iwr.tags`, put there by engine/iwr.mjs, are the latter.
    const tags = iwr.tags ?? [];
    // A trait that is also a damage type (a fire spell's) is read off the damage itself, not off the trait.
    const keys = tags.filter((t) => !TYPES.has(t));
    const tagWeak = keys.reduce((m, t) => Math.max(m, weak[t] ?? 0), 0);
    const tagResist = keys.reduce((m, t) => Math.max(m, resist[t] ?? 0), 0);
    let leastOwn = Infinity;
    let total = 0;
    let resisted = 0;
    for (const [type, raw] of byType) {
        if (raw <= 0) continue;
        if (immune.has(type) || tags.some((t) => immune.has(t))) {
            resisted += raw;
            continue;
        }
        // "physical 5 (except silver)": a resistance the damage's type, trait or material gets past does not apply.
        const past = (key) => iwr.exceptions?.[key]?.some((x) => x === type || tags.includes(x));
        const held = (key) => (past(key) ? 0 : resist[key] ?? 0);
        const r = Math.max(held(type), PHYSICAL.has(type) ? held("physical") : 0, ENERGY.has(type) ? held("energy") : 0, held("all-damage"), held("all"), tagResist);
        let v = Math.max(0, raw - r);
        resisted += raw - v;
        if (v > 0) {
            v += weak[type] ?? 0;
            leastOwn = Math.min(leastOwn, weak[type] ?? 0);
        }
        total += v;
    }
    // A weakness to a trait or a material applies once to the whole blow, over the type's own only where it is higher.
    if (leastOwn < Infinity) total += Math.max(0, tagWeak - leastOwn);
    return { total, resisted };
}
