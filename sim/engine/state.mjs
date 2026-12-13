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

export function makeCombatant(spec, position = 0) {
    return {
        spec,
        id: spec.id,
        name: spec.name ?? spec.id,
        side: spec.side,
        seat: spec.seat ?? (spec.side === "enemy" ? "enemies" : spec.id),
        level: spec.level ?? 1,
        maxHp: spec.hp,
        hp: spec.hp,
        temp: 0,
        position,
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
        immuneTo: new Set(),
        displacedBy: null,
        memory: {},
    };
}

/** Able to act and to be fought: alive, above 0 Hit Points, awake. */
export function isUp(c) {
    return !c.dead && c.hp > 0 && !has(c, "unconscious");
}

export function distance(a, b) {
    return Math.abs(a.position - b.position);
}

export function foesOf(fight, c) {
    return fight.combatants.filter((o) => o.side !== c.side && isUp(o));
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
    const reaches = c.spec.actions.filter((a) => a.kind === "strike" && !isRanged(a)).map((a) => a.reach ?? 5);
    const reach = reaches.length ? Math.max(...reaches) : 0;
    REACH.set(c.spec, reach);
    return reach;
}

export function isRanged(action) {
    return (action.traits ?? []).includes("ranged") || (action.range ?? 0) > 0;
}

/**
 * Per-seat counters for one fight. The pillars are summed here and averaged by the runner.
 */
export const PILLARS = [
    "rawDamage", "effectiveDamage", "contributed", "mitigated", "effectiveHealing", "overheal",
    "revives", "actionsDenied", "denialValue", "degreeShifts", "downs", "deaths", "damageTaken",
];

export class Telemetry {
    constructor() {
        this.seats = new Map();
    }

    seat(name) {
        if (!this.seats.has(name)) this.seats.set(name, Object.fromEntries(PILLARS.map((p) => [p, 0])));
        return this.seats.get(name);
    }

    add(name, pillar, amount) {
        if (!amount) return;
        this.seat(name)[pillar] += amount;
    }
}
