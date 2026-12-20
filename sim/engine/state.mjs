/**
 * A combatant in a fight: the spec it was built from, and everything that changes as the fight goes.
 *
 * A spec is plain data (phase 2's class specs and synthetic enemies produce it):
 *
 *   { id, name, side: "party" | "enemy", seat?, level, hp, ac, speed,
 *     saves: { fortitude, reflex, will }, perception, skills: { athletics, … },
 *     classDC?, spellDC?, shield?: { ac, hardness }, reactions?: ["reactive-strike", "shield-block"],
 *     actions: [ …action specs, see engine/actions.mjs ], resources?: { focus, slots: { [rank]: n } },
 *     iwr?: { immunities, resistances, weaknesses }, medicine?: { modifier, dc, bonus }, policy?, plugins? }
 *
 * `seat` is the name results are filed under; it defaults to `id`, and every enemy files under "enemies".
 */
import { has } from "../rules/conditions.mjs";
import { distance as gridDistance, inReach } from "./grid.mjs";
import { atomKey, atomOf, plainAtom } from "../atoms/atom.mjs";
import * as L from "../atoms/ledger.mjs";

/** A position on the grid (engine/grid.mjs); a bare number is feet along the y axis, as the line it replaced read. */
export function asPosition(p) {
    if (p && typeof p === "object") return { x: p.x ?? 0, y: p.y ?? 0 };
    return { x: 0, y: Math.round((p ?? 0) / 5) * 5 };
}

/** Whoever's ability is being resolved: temporary Hit Points gained meanwhile are its gift (`tempFrom`). */
let granter = null;

/** Name the granter, returning the one before it for the caller to put back. */
export function grantedBy(c) {
    const before = granter;
    granter = c;
    return before;
}

export function makeCombatant(spec, position = 0) {
    let temp = 0;
    return {
        spec,
        id: spec.id,
        name: spec.name ?? spec.id,
        side: spec.side,
        seat: spec.seat ?? (spec.side === "enemy" ? "enemies" : spec.id),
        level: spec.level ?? 1,
        maxHp: spec.hp,
        hp: spec.hp,
        // Temporary Hit Points, with who last raised them: what they absorb is damage that one kept off (#209).
        get temp() { return temp; },
        set temp(n) {
            if (n > temp && granter) this.tempFrom = granter.seat;
            temp = n;
        },
        tempFrom: null,
        position: asPosition(position),
        conditions: new Map(),
        effects: [],
        persistent: [],
        actionsLeft: 0,
        attacksMade: 0,
        reactionUsed: false,
        dead: false,
        focus: spec.resources?.focus ?? 0,
        focusMax: spec.resources?.focus ?? 0,
        slots: { ...(spec.resources?.slots ?? {}) },
        used: new Map(),
        dayUsed: new Map(),
        // Rounds left before an action with a `recharge` may be used again, by action id.
        recharging: new Map(),
        immuneTo: new Set(),
        displacedBy: null,
        inside: null,
        // Sustained spells this combatant has running (engine/sustain.mjs): each lasts while it is Sustained.
        sustaining: [],
        memory: {},
    };
}

/** Able to act and to be fought: alive, above 0 Hit Points, awake. */
/** Whether a creature carries any of the traits (a bestiary creature's, or one a spec declares: holy, unholy, undead…). */
export function hasTrait(c, ...traits) {
    const own = c?.spec?.traits;
    return !!own && traits.flat().some((t) => own.includes(t));
}

export function isUp(c) {
    return !c.dead && c.hp > 0 && !has(c, "unconscious");
}

/** Feet between two creatures' spaces (or a creature and a point), as pf2e counts them on a grid (engine/grid.mjs). */
export function distance(a, b) {
    return gridDistance(a, b);
}

/**
 * Whether `b` is within `a`'s melee reach of `feet`. Never `distance(a, b) <= reach`: 10 feet of reach takes in two squares diagonally,
 * which count as 15 feet away (Player Core, Reach).
 */
export function withinReach(a, b, feet) {
    return inReach(a, b, feet);
}

/** A swallowed creature (`inside`: its swallower) reaches nobody but what swallowed it, and nobody reaches it (roster/abilities.mjs). */
export function foesOf(fight, c) {
    if (c.inside) return isUp(c.inside) ? [c.inside] : [];
    return fight.combatants.filter((o) => o.side !== c.side && isUp(o) && !o.inside);
}

export function alliesOf(fight, c, includeSelf = true) {
    return fight.combatants.filter((o) => o.side === c.side && !o.dead && (includeSelf || o !== c));
}

/** A statistic read off the spec; an absent skill is untrained, read as `skillDefault` (0 if unset). */
export function saveOf(c, save) {
    return c.spec.saves?.[save] ?? 0;
}

export function skillOf(c, skill) {
    return c.spec.skills?.[skill] ?? c.spec.skillDefault ?? 0;
}

const REACH = new WeakMap();

/** Melee reach of a combatant's longest melee Strike, 0 if it has none. */
export function reachOf(c) {
    if (REACH.has(c.spec)) return REACH.get(c.spec);
    const reaches = c.spec.actions.filter((a) => a.kind === "strike" && !isRanged(a) && !a.lunging).map((a) => a.reach ?? 5);
    const reach = reaches.length ? Math.max(...reaches) : 0;
    REACH.set(c.spec, reach);
    return reach;
}

/**
 * A spell, as a spec reading a foe's action asks: a spell action of any Roster (a bestiary creature's `castSpell`), one
 * tagged `spell`, or the synthetic spellcaster's ray and area (#195).
 */
export function isSpellAction(action) {
    return !!action?.spell || (action?.traits ?? []).includes("spell") || /^spell-|^area-blast$|^ray/.test(action?.id ?? "");
}

/** Whether damage filed under `feature` came from one of `source`'s spells. */
export function isSpellFeature(source, feature) {
    if (!feature) return false;
    if (/^spell-|^area-blast$|^ray/.test(feature)) return true;
    return !!source?.spec.actions.some((a) => (a.feature ?? a.id) === feature && isSpellAction(a));
}

export function isRanged(action) {
    return (action.traits ?? []).includes("ranged") || (action.range ?? 0) > 0;
}

/**
 * Per-seat counters for one fight. The pillars are summed here and averaged by the runner.
 */
export const PILLARS = [
    "rawDamage", "effectiveDamage", "contributed", "mitigated", "effectiveHealing", "overheal",
    "revives", "actionsDenied", "denialValue", "degreeShifts", "downs", "deaths", "damageTaken", "actionsSaved",
];

/** The pillars a feature is credited with: what it dealt, helped, prevented, healed and denied. */
export const CREDIT_PILLARS = ["effectiveDamage", "contributed", "mitigated", "effectiveHealing", "denialValue"];

/**
 * Counts filed under the feature that earned them as well as the seat, but not summed into its credit: the actions a
 * free Sustain saved (Cackle, Effortless Concentration), counted in actions as Action denial is.
 */
export const FEATURE_COUNTS = ["actionsSaved"];

/**
 * Per-seat counters for one fight, and the same counters split by the feature that earned them (an action's id, an
 * effect's or condition's `feature`, a plugin's own label) — the report's "top features by Counterfactual credit".
 */
/** The pillars a use can earn for its owner's other features; a blow softened or a wound closed during it is no part of it. */
const DURING = ["effectiveDamage", "contributed", "denialValue"];

export class Telemetry {
    /** @param o.ledger the Ledger to keep (atoms/ledger.mjs), or null: which Atom did what, for a run that asks (`--ledger`) */
    constructor({ ledger = null } = {}) {
        this.seats = new Map();
        this.features = new Map();
        if (ledger) this.ledger = ledger;
        // The round being fought, for when a credit was earned; 0 between fights.
        this.round = 0;
    }

    seat(name) {
        if (!this.seats.has(name)) this.seats.set(name, Object.fromEntries(PILLARS.map((p) => [p, 0])));
        return this.seats.get(name);
    }

    /** `atom` is the credit's Atom, as a key or a list of `{ key, share }`; without one it is filed under the feature's own name. */
    add(name, pillar, amount, feature = null, atom = null) {
        if (!amount) return;
        this.seat(name)[pillar] += amount;
        if (this.ledger && CREDIT_PILLARS.includes(pillar)) {
            this.last = [name, feature];
            // What else the use now being made earned: not what it kept off its own user on the way.
            const other = this.using?.[0] === name && this.using[1] !== feature && DURING.includes(pillar);
            if (other) L.along(this.ledger, name, this.using[1], pillar, amount);
            for (const { key, share } of Array.isArray(atom) && atom.length ? atom : [{ key: typeof atom === "string" ? atom : plainAtom(pillar, feature), share: 1 }]) {
                L.credit(this.ledger, name, feature, key, pillar, amount * share, this.round);
                if (other && pillar === "effectiveDamage" && key.startsWith("damage:")) L.lent(this.ledger, name, feature, key, amount * share);
            }
        }
        if (!feature || !(CREDIT_PILLARS.includes(pillar) || FEATURE_COUNTS.includes(pillar))) return;
        let byFeature = this.features.get(name);
        if (!byFeature) this.features.set(name, (byFeature = new Map()));
        const row = byFeature.get(feature) ?? {};
        row[pillar] = (row[pillar] ?? 0) + amount;
        byFeature.set(feature, row);
    }
}

/** Count how far an Atom got (`used`, `landed`, `triggered`, `changed`), where a Ledger is kept. */
export function mark(fight, c, stage, feature, key, n = 1) {
    const ledger = fight.telemetry?.ledger;
    if (!ledger || !c || !key) return;
    L[stage](ledger, c.seat, feature, key, n);
    if (stage === "used") fight.telemetry.last = [c.seat, feature];
}

/** The key of what an effect of `action` puts on a creature, or null where no Ledger is kept. */
export const keyOf = (fight, effect, action, feature) => (fight.telemetry?.ledger ? atomKey(atomOf(effect, action, feature)) : null);

/** The feature an action is credited to: its own `feature` label, or its id. */
export function featureOf(action) {
    return action?.feature ?? action?.id ?? null;
}
