/**
 * One d20 against one DC, judged — and then re-judged without each helper, to credit them.
 *
 * Counterfactual credit: the die stays as it fell; what changes is which helpers had a hand in the roll. The outcome's
 * worth is `value(degree, allowed)`, in hit points dealt by the acting side (a Strike's damage, a fireball's share). Each
 * helper's credit is its Shapley value over that function, so two who both moved the roll split it fairly, and one whose +1
 * sits under a better +2 of the same type is credited only for the coalitions in which it was the best on offer.
 *
 * A helper is one feature of one creature (#340): a bard's anthem and the same bard's fear are two, each with its share. So
 * is whoever changed the die (a reroll, a misfortune, a Portent): without it the roll falls on the die before it. A plugin
 * need say nothing for that, as the fight sees whose code changed the die (`Fight.emit`); to be credited by name it adds
 * `{ source, feature, die }` to `rolled.changes` as it changes it.
 *
 * Credit is signed from the actor's point of view. A helper on the actor's side earns `contributed`; one on the victim's
 * side (the defender's raised shield, the cleric's bonus to the defender's save) earns `mitigated`, the damage it prevented.
 * The actor's own modifiers and rerolls are never split: they are its own damage. The Ledger is told what they came to
 * (`inside`), beside the totals.
 */
import { judge } from "../rules/degree.mjs";
import { stack, touching } from "../rules/modifiers.mjs";
import { modifiersOn } from "../rules/conditions.mjs";
import { atom, atomKey, modifierAtom } from "../atoms/atom.mjs";
import { inside, waste } from "../atoms/ledger.mjs";
import { mark } from "./state.mjs";

/** Says that the engine credits a changed die itself (`rolled.changes`), so a spec need not estimate it. */
export const creditsRerolls = true;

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
 * @param o.value       (degree, allowed) → hit points the actor's side deals with that outcome; `allowed.holds(modifier)` says
 *                      whether a modifier counts in the reading asked for
 * @param o.valueMods   modifiers that move the worth and not the roll (a Strike's damage), whose helpers share in it
 * @param o.die         a die already rolled, for a re-read; otherwise one is rolled
 */
export function resolveRoll(fight, o) {
    const rollMods = [...touching(modifiersOn(o.roller), o.rollDomains), ...(o.rollExtra ?? [])];
    const dcMods = o.dcOwner ? [...touching(modifiersOn(o.dcOwner), o.dcDomains), ...(o.dcExtra ?? [])] : [...(o.dcExtra ?? [])];
    const valueMods = o.valueMods ?? [];

    // A plugin may rewrite the die before it is judged (a feature that turns a natural 1 into something else). It is
    // told whose DC the roll is against and may ask what degree any face would give with every modifier in (a
    // substituted d20, a 19 that counts as a critical hit).
    const fell = o.die ?? (fight.rng.d20 ? fight.rng.d20(fight.combatants.indexOf(o.roller)) : fight.rng.die(20));
    const rolled = { die: fell };
    const fullModifier = o.rollBase + stack(rollMods).total;
    const fullDC = o.dcBase + stack(dcMods).total;
    const degreeAt = (die) => judge(die, fullModifier, fullDC, o.adjustments ?? null);
    fight.emit("rollRolled", { actor: o.actor, roller: o.roller, rolled, kind: o.kind, target: o.dcOwner ?? null, domains: o.rollDomains, traits: o.traits ?? [], degreeAt });
    const changes = rolled.changes ?? [];

    // The helpers: each a feature of a creature other than the actor, with its bit in a coalition's mask. What has no
    // source, or is the actor's own, is in every coalition (bit 0).
    const own = o.actor.id;
    const helpers = [];
    const index = new Map();
    const bitOf = (source, label, by) => {
        if (source == null || source === own) return 0;
        const key = `${source}\n${label ?? ""}`;
        if (!index.has(key)) {
            index.set(key, helpers.length);
            helpers.push({ source, feature: label ?? null, by });
        }
        return 1 << index.get(key);
    };
    const tag = (mods) => mods.map((m) => ({ m, bit: bitOf(m.source, m.feature ?? m.slug, m) }));
    const rollTagged = tag(rollMods);
    const dcTagged = tag(dcMods);
    const valueBits = new Map(valueMods.map((m) => [m, bitOf(m.source, m.feature ?? m.slug, m)]));
    for (const { m, bit } of [...rollTagged, ...dcTagged]) valueBits.set(m, bit);
    const dice = changes.map((c) => ({ ...c, bit: bitOf(c.source, c.feature, c) }));
    const n = helpers.length;
    const full = n >= 31 ? -1 : (1 << n) - 1;

    const sum = (tagged, mask, but) => stack(tagged.filter((t) => (!t.bit || mask & t.bit) && !but?.has(t.m)).map((t) => t.m)).total;
    const dieFor = (mask, but) => {
        let die = fell;
        for (const c of dice) if ((!c.bit || mask & c.bit) && !but?.has(c)) die = c.die;
        return die;
    };
    const degreeFor = (mask, but = null) => judge(dieFor(mask, but), o.rollBase + sum(rollTagged, mask, but), o.dcBase + sum(dcTagged, mask, but), o.adjustments ?? null);
    // A caller may ask about its own copy of a modifier (a Strike reads its target's off-guard itself): the same source and name is the same one.
    const bitFor = (m) => {
        if (valueBits.has(m)) return valueBits.get(m);
        if (m.source == null || m.source === own) return 0;
        const i = index.get(`${m.source}\n${m.feature ?? m.slug ?? ""}`);
        return i == null ? 0 : 1 << i;
    };
    const left = (but, m) => but.has(m) || [...but].some((x) => x.slug === m.slug && x.source === m.source && x.value === m.value);
    const allowedFor = (mask, but = null) => ({ holds: (m) => { const bit = bitFor(m); return (!bit || (mask & bit) !== 0) && !(but && left(but, m)); } });
    const worth = (mask, but = null) => o.value(degreeFor(mask, but), allowedFor(mask, but));

    const degree = judge(rolled.die, fullModifier, fullDC, o.adjustments ?? null);
    if (n && o.value) {
        const cache = new Float64Array(1 << Math.min(n, EXACT_LIMIT)).fill(NaN);
        const v = (mask) => {
            if (n > EXACT_LIMIT) return worth(mask);
            if (Number.isNaN(cache[mask])) cache[mask] = worth(mask);
            return cache[mask];
        };
        const phi = n <= EXACT_LIMIT ? shapleyMasks(n, v) : helpers.map((_, i) => v(full) - v(full & ~(1 << i)));
        helpers.forEach((h, i) => (h.value = phi[i]));
    }
    helpers.forEach((h, i) => (h.turned = degreeFor(full & ~(1 << i)) !== degree));

    fight.emit("rollJudged", { actor: o.actor, roller: o.roller, die: rolled.die, degree, modifier: fullModifier, dc: fullDC });
    const result = { die: rolled.die, degree, modifier: fullModifier, dc: fullDC, helpers, rollMods, dcMods };
    if (fight.telemetry?.ledger && o.value) keepAside(fight, o, { rollTagged, dcTagged, dice, valueMods, full, worth });
    return result;
}

/** The Atom a helper's credit is filed under: its modifier's, or the changed die's. */
const atomOfHelper = (h) => (h.by?.die != null ? dieAtom(h.feature) : h.by ? modifierAtom(h.by) : null);
const dieAtom = (feature) => atomKey(atom({ kind: "reroll", slug: feature ?? "a die changed" }));

/**
 * What the Ledger is told beside the credit: how much of the actor's own worth came from each of its own features (`inside`),
 * and what a modifier would have earned had a better one of its type not been there (`stackedUnder`, `stackedOver`).
 */
function keepAside(fight, o, { rollTagged, dcTagged, dice, valueMods, full, worth }) {
    const { ledger } = fight.telemetry;
    const who = (id) => fight.byId.get(id);
    let whole = null;
    const now = () => (whole ??= worth(full));
    const mine = new Map();
    for (const m of [...rollTagged.map((t) => t.m), ...dcTagged.map((t) => t.m), ...valueMods, ...dice]) if (m.source === o.actor.id && m.feature) mine.set(m.feature, [...(mine.get(m.feature) ?? []), m]);
    for (const [feature, list] of mine) {
        const gain = now() - worth(full, new Set(list));
        if (gain) inside(ledger, o.actor.seat, feature, list[0].die != null ? dieAtom(feature) : modifierAtom(list[0]), gain);
    }
    for (const mods of [rollTagged.map((t) => t.m), dcTagged.map((t) => t.m), valueMods]) {
        const { applied } = stack(mods);
        if (applied.length === mods.length) continue;
        for (const loser of mods) {
            if (!loser.value || loser.source == null || applied.includes(loser)) continue;
            const winner = applied.find((w) => (w.type ?? "untyped") === (loser.type ?? "untyped") && Math.sign(w.value) === Math.sign(loser.value));
            const [l, w] = [who(loser.source), winner?.source != null ? who(winner.source) : null];
            if (!winner || !l) continue;
            const lost = (worth(full, new Set([winner])) - worth(full, new Set([winner, loser]))) * (l.side === o.actor.side ? 1 : -1);
            if (!(lost > 0)) continue;
            const name = (c, m) => `${c?.seat ?? "nobody"}: ${m.feature ?? m.slug}`;
            waste(ledger, l.seat, loser.feature ?? loser.slug, modifierAtom(loser), "stackedUnder", lost, name(w, winner));
            if (w) waste(ledger, w.seat, winner.feature ?? winner.slug, modifierAtom(winner), "stackedOver", lost, name(l, loser));
        }
    }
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

/** File a roll's credits under the right pillar for each helper's seat, and tell the Ledger who took part and who turned it. */
export function fileCredits(fight, actor, result) {
    const kept = !!fight.telemetry.ledger;
    const turned = new Set();
    for (const h of result.helpers) {
        const c = fight.byId.get(h.source);
        if (!c) continue;
        const key = kept ? atomOfHelper(h) : null;
        if (h.value) fight.telemetry.add(c.seat, c.side === actor.side ? "contributed" : "mitigated", c.side === actor.side ? h.value : -h.value, h.feature, key);
        if (h.turned) turned.add(c);
        if (h.turned) mark(fight, c, "changed", h.feature, key);
        if (h.by?.die != null) mark(fight, c, "triggered", h.feature, key);
    }
    for (const c of turned) fight.telemetry.add(c.seat, "degreeShifts", 1);
    if (!kept) return;
    for (const m of [...result.rollMods, ...result.dcMods]) {
        const c = m.source != null && (m.feature ?? m.slug) ? fight.byId.get(m.source) : null;
        if (c) mark(fight, c, "triggered", m.feature ?? m.slug, modifierAtom(m));
    }
}
