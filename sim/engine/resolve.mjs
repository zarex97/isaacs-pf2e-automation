/**
 * One d20 against one DC, judged — and then re-judged without each helper, to credit them.
 *
 * Counterfactual credit: the die stays as it fell; what changes is which sources' modifiers are allowed. The
 * outcome's worth is `value(degree, allowed)`, in hit points dealt by the acting side (a Strike's damage, a
 * fireball's share). Each source's credit is its Shapley value over that function, so two helpers who both moved
 * the roll split it fairly, and a helper whose +1 sits under a better +2 of the same type is credited only for
 * the coalitions in which it was the best on offer — half of what it would earn alone, not all of it.
 *
 * Credit is signed from the actor's point of view. A source on the actor's side earns `contributed`; a source on
 * the victim's side (the defender's raised shield, the cleric's bonus to the defender's save) earns `mitigated`,
 * the damage it prevented. The actor's own modifiers are never split: they are its own damage.
 */
import { judge } from "../rules/degree.mjs";
import { stack, touching } from "../rules/modifiers.mjs";
import { modifiersOn } from "../rules/conditions.mjs";
import { modifierAtom } from "../atoms/atom.mjs";
import { mark } from "./state.mjs";

/** Beyond this many helpers on one roll, credit falls back to leave-one-out rather than 2^n coalitions. */
const EXACT_LIMIT = 8;

/**
 * @param fight
 * @param o.actor       the combatant whose action this is (credit is from its side)
 * @param o.roller      who rolls the d20 (the actor, or the target for a save)
 * @param o.rollBase    the roller's standing modifier
 * @param o.rollDomains domains for the roller's situational modifiers
 * @param o.rollExtra   extra modifiers on the roll (MAP, range), with their sources
 * @param o.dcOwner     whose DC it is (may be null)
 * @param o.dcBase      the DC before situational modifiers
 * @param o.dcDomains   domains for the DC owner's situational modifiers
 * @param o.dcExtra     extra DC modifiers (flanking's off-guard, with the flanker as source)
 * @param o.adjustments degree adjustments (incapacitation)
 * @param o.value       (degree, allowed:Set) → hit points the actor's side deals with that outcome
 * @param o.die         a die already rolled, for a re-read; otherwise one is rolled
 */
export function resolveRoll(fight, o) {
    const rollMods = [...touching(modifiersOn(o.roller), o.rollDomains), ...(o.rollExtra ?? [])];
    const dcMods = o.dcOwner ? [...touching(modifiersOn(o.dcOwner), o.dcDomains), ...(o.dcExtra ?? [])] : [...(o.dcExtra ?? [])];
    const extraSources = o.valueSources ?? [];

    // A plugin may rewrite the die before it is judged (a feature that turns a natural 1 into something else). It is
    // told whose DC the roll is against and may ask what degree any face would give with every modifier in (a
    // substituted d20, a 19 that counts as a critical hit).
    const rolled = { die: o.die ?? (fight.rng.d20 ? fight.rng.d20(fight.combatants.indexOf(o.roller)) : fight.rng.die(20)) };
    const fullModifier = o.rollBase + stack(rollMods).total;
    const fullDC = o.dcBase + stack(dcMods).total;
    const degreeAt = (die) => judge(die, fullModifier, fullDC, o.adjustments ?? null);
    fight.emit("rollRolled", { actor: o.actor, roller: o.roller, rolled, kind: o.kind, target: o.dcOwner ?? null, domains: o.rollDomains, traits: o.traits ?? [], degreeAt });

    const own = o.actor.id;
    const sources = new Set();
    for (const m of rollMods) if (m.source != null && m.source !== own) sources.add(m.source);
    for (const m of dcMods) if (m.source != null && m.source !== own) sources.add(m.source);
    for (const s of extraSources) if (s != null && s !== own) sources.add(s);
    const helpers = [...sources];
    const n = helpers.length;
    const bitOf = new Map(helpers.map((h, i) => [h, 1 << i]));

    // Coalitions are bitmasks over the helpers; a modifier with no source, or the actor's own, is always in.
    const tag = (mods) => mods.map((m) => ({ m, bit: m.source == null || m.source === own ? 0 : bitOf.get(m.source) }));
    const rollTagged = tag(rollMods);
    const dcTagged = tag(dcMods);
    const totalFor = (tagged, mask) => stack(tagged.filter((t) => !t.bit || mask & t.bit).map((t) => t.m)).total;
    const degreeFor = (mask) => judge(rolled.die, o.rollBase + totalFor(rollTagged, mask), o.dcBase + totalFor(dcTagged, mask), o.adjustments ?? null);
    const allowedFor = (mask) => ({ has: (id) => id == null || id === own || (bitOf.has(id) && (mask & bitOf.get(id)) !== 0) });

    const full = (1 << n) - 1;
    const degree = degreeFor(full);
    const modifier = fullModifier;
    const dc = fullDC;

    const credits = new Map();
    const shifts = new Map();
    if (n && o.value) {
        const cache = new Float64Array(1 << Math.min(n, EXACT_LIMIT)).fill(NaN);
        const v = (mask) => {
            if (n > EXACT_LIMIT) return o.value(degreeFor(mask), allowedFor(mask));
            if (Number.isNaN(cache[mask])) cache[mask] = o.value(degreeFor(mask), allowedFor(mask));
            return cache[mask];
        };
        const phi = n <= EXACT_LIMIT ? shapleyMasks(n, v) : helpers.map((_, i) => v(full) - v(full & ~(1 << i)));
        helpers.forEach((h, i) => phi[i] && credits.set(h, phi[i]));
    }
    helpers.forEach((h, i) => {
        if (degreeFor(full & ~(1 << i)) !== degree) shifts.set(h, true);
    });

    // The feature each helper's credit is filed under: the first labelled modifier it brought to this roll.
    const features = new Map();
    const first = new Map();
    for (const m of [...rollMods, ...dcMods]) if (m.source != null && m.feature && !features.has(m.source)) { features.set(m.source, m.feature); first.set(m.source, m); }
    for (const [s, f, m] of o.valueFeatures ?? []) if (!features.has(s)) { features.set(s, f); if (m) first.set(s, m); }

    fight.emit("rollJudged", { actor: o.actor, roller: o.roller, die: rolled.die, degree, modifier, dc });
    return { die: rolled.die, degree, modifier, dc, credits, shifts, rollMods, dcMods, features, first };
}

const FACTORIAL = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880];

function popcount(x) {
    let c = 0;
    for (; x; x &= x - 1) c++;
    return c;
}

/** Exact Shapley values for players 0..n−1, given the worth of each coalition bitmask. */
function shapleyMasks(n, v) {
    const phi = new Array(n).fill(0);
    const full = (1 << n) - 1;
    for (let mask = 0; mask < full; mask++) {
        const size = popcount(mask);
        const weight = (FACTORIAL[size] * FACTORIAL[n - size - 1]) / FACTORIAL[n];
        const base = v(mask);
        for (let i = 0; i < n; i++) {
            const bit = 1 << i;
            if (!(mask & bit)) phi[i] += weight * (v(mask | bit) - base);
        }
    }
    return phi;
}

/** Shapley values by name, for a worth function over arrays of members (the tests use this form). */
export function shapley(players, worth) {
    const phi = shapleyMasks(players.length, (mask) => worth(players.filter((_, i) => mask & (1 << i))));
    return new Map(players.map((p, i) => [p, phi[i]]));
}

/** File a roll's credits under the right pillar for each source's seat. */
export function fileCredits(fight, actor, result) {
    const kept = !!fight.telemetry.ledger;
    const atomOfSource = (source) => { const m = kept && result.first?.get(source); return m ? modifierAtom(m) : null; };
    for (const [source, value] of result.credits) {
        const c = fight.byId.get(source);
        if (!c) continue;
        const feature = result.features?.get(source) ?? null;
        if (c.side === actor.side) fight.telemetry.add(c.seat, "contributed", value, feature, atomOfSource(source));
        else fight.telemetry.add(c.seat, "mitigated", -value, feature, atomOfSource(source));
    }
    for (const source of result.shifts.keys()) {
        const c = fight.byId.get(source);
        if (c) fight.telemetry.add(c.seat, "degreeShifts", 1);
    }
    if (!kept) return;
    // Every modifier that was on the roll took part in it; the ones whose helper turned it, changed it.
    for (const m of [...result.rollMods, ...result.dcMods]) {
        const c = m.source != null && m.feature ? fight.byId.get(m.source) : null;
        if (!c) continue;
        const key = modifierAtom(m);
        mark(fight, c, "triggered", m.feature, key);
        if (result.shifts.has(m.source) && result.first.get(m.source) === m) mark(fight, c, "changed", m.feature, key);
    }
}
