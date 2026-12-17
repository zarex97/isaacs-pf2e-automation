/**
 * Afflictions (#161): a poison or disease with stages. A failed initial save puts its first stage on the target
 * (its second on a critical failure); at each interval the target saves again — a success one stage down, a critical
 * success two, a failure one up, a critical failure two — and suffers the stage it lands on, until it falls below the
 * first or its maximum duration runs out. A virulent one takes two successes in a row to fall a stage, and a critical
 * success only ever one (Player Core, Afflictions).
 *
 * An affliction is data:
 *
 *   { slug, name, feature, save, dc, maxRounds, virulent?, incapacitation?, traits?, stages: [{ damage?: [{ formula, type, persistent? }],
 *     conditions?: [{ slug, value? }], rounds? }] }
 *
 * `rounds` is the stage's interval (1 by default); a stage that lasts minutes never asks for a save within a fight.
 * Time is counted on the turns of `clock`, the creature whose blow delivered it: "1 round" ends as its turn starts.
 * The conditions a stage imposes go when the stage does. Its damage, and what its conditions cost, are credited to
 * `source`, whoever made it.
 *
 * Nothing here runs, and no die is rolled, in a fight where nobody is afflicted.
 */
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { applyIWR } from "../rules/damage.mjs";
import { CRITICAL_FAILURE, CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../rules/degree.mjs";
import { applyEffects, dealDamage, saveAction } from "./actions.mjs";
import { saveEV } from "./ev.mjs";
import { isUp } from "./state.mjs";

/** Conditions that outlive the stage that gave them, with an ending of their own. */
const LINGERING = new Set(["drained", "frightened", "stunned", "prone"]);

const saveOfAffliction = (a) => ({
    id: a.feature ?? a.slug, feature: a.feature ?? a.slug, kind: "save", dc: a.dc ?? "class", save: a.save ?? "fortitude", basic: false,
    area: { type: "single" }, traits: a.traits ?? ["poison"], ...(a.incapacitation ? { incapacitation: true } : {}),
});

/** `typeFor(target, type)` lets whoever made it change a damage type for this target (a toxicologist's acid). */
const typeOn = (a, target, type) => a.typeFor?.(target, type) ?? type;

const immune = (a, target) => !a.ignoresImmunity && (a.traits ?? ["poison"]).some((t) => (target.spec.iwr?.immunities ?? []).includes(t));

function leaveStage(target, held) {
    for (const [slug, cond] of target.conditions) if (cond.affliction === held && !LINGERING.has(slug)) target.conditions.delete(slug);
}

function enterStage(fight, target, held, stage) {
    leaveStage(target, held);
    const a = held.affliction;
    held.stage = Math.min(stage, a.stages.length);
    const s = a.stages[held.stage - 1];
    held.left = s.rounds ?? 1;
    const feature = a.feature ?? a.slug;
    const byType = new Map();
    for (const d of s.damage ?? []) {
        const type = typeOn(a, target, d.type);
        if (d.persistent) target.persistent.push({ formula: d.formula, type, source: held.source.id, feature });
        else byType.set(type, (byType.get(type) ?? 0) + rollFormula(d.formula, fight.rng));
    }
    if (byType.size) dealDamage(fight, { actor: held.source, target, byType, feature });
    if (!isUp(target)) return;
    for (const c of s.conditions ?? []) {
        const before = target.conditions.get(c.slug);
        applyEffects(fight, held.source, target, [{ type: "condition", slug: c.slug, value: c.value ?? 1 }], feature);
        const now = target.conditions.get(c.slug);
        if (now && now !== before) now.affliction = held;
    }
}

/**
 * Expose `target` to an affliction `source` made. `clock` is the creature whose blow delivered it (the source by
 * default); `dcBonus` moves the first save's DC, `worse` its degree (both by riders on the delivery). Returns the
 * degree of the first save, or null when the target is immune. A second dose of the same poison (Player Core, Multiple
 * Exposures) only ever raises the stage, and never renews the duration.
 */
export function expose(fight, source, target, affliction, { clock = source, dcBonus = 0, worse = 0 } = {}) {
    if (!isUp(target) || immune(affliction, target)) return null;
    const action = saveOfAffliction(affliction);
    if (dcBonus) action.dc = (typeof action.dc === "number" ? action.dc : source.spec.classDC ?? 10) + dcBonus;
    const result = saveAction(fight, source, { action, targets: [target] })[0];
    if (!result) return null;
    const degree = Math.max(CRITICAL_FAILURE, result.degree - worse);
    if (degree >= SUCCESS) return degree;
    const rise = degree === CRITICAL_FAILURE ? 2 : 1;
    target.afflictions ??= [];
    const same = target.afflictions.find((h) => h.affliction.slug === affliction.slug);
    if (same) {
        enterStage(fight, target, same, same.stage + rise);
        return degree;
    }
    const held = { affliction, source, clock: clock.id, stage: 0, left: 1, elapsed: 0, passes: 0 };
    target.afflictions.push(held);
    fight.afflicted = true;
    enterStage(fight, target, held, rise);
    return degree;
}

/** Put an affliction on at `stage` with no save of its own: one just failed the save that gives it (a spell's lasting condition). */
export function afflict(fight, source, target, affliction, stage = 1) {
    if (!isUp(target) || immune(affliction, target)) return;
    target.afflictions = (target.afflictions ?? []).filter((h) => h.affliction.slug !== affliction.slug || (leaveStage(target, h), false));
    const held = { affliction, source, clock: source.id, stage: 0, left: 1, elapsed: 0, passes: 0 };
    target.afflictions.push(held);
    fight.afflicted = true;
    enterStage(fight, target, held, stage);
}

/** End an affliction: its stage's conditions go with it. */
export function endAffliction(target, held) {
    leaveStage(target, held);
    target.afflictions = (target.afflictions ?? []).filter((h) => h !== held);
}

/** A round passes for every affliction counted on `clock`'s turns. */
export function tickAfflictions(fight, clock) {
    if (!fight.afflicted) return;
    for (const target of fight.combatants) {
        for (const held of [...(target.afflictions ?? [])]) {
            if (held.clock !== clock.id) continue;
            if (!isUp(target)) {
                endAffliction(target, held);
                continue;
            }
            held.elapsed += 1;
            if (held.elapsed >= held.affliction.maxRounds) {
                endAffliction(target, held);
                continue;
            }
            if (--held.left > 0) continue;
            const result = saveAction(fight, held.source, { action: saveOfAffliction(held.affliction), targets: [target] })[0];
            if (!result || !isUp(target)) continue;
            const next = held.stage + stageMove(held, result.degree);
            if (next < 1) endAffliction(target, held);
            else enterStage(fight, target, held, next);
        }
    }
}

function stageMove(held, degree) {
    if (degree <= FAILURE) {
        held.passes = 0;
        return degree === CRITICAL_FAILURE ? 2 : 1;
    }
    if (!held.affliction.virulent) return degree === CRITICAL_SUCCESS ? -2 : -1;
    if (degree === CRITICAL_SUCCESS || ++held.passes >= 2) {
        held.passes = 0;
        return -1;
    }
    return 0;
}

/**
 * What exposing `target` is expected to be worth, in hit points, over the next `rounds` rounds: each stage's damage
 * (after its defences) and the worth of its conditions, weighted by the chance of standing on it.
 * `conditionWorth(condition)` prices one round of a condition (the policy's own pricing). `successDamage` is damage a
 * successful first save still takes (Pernicious Poison).
 */
export function afflictionValue(fight, source, target, affliction, { conditionWorth = () => 0, dcBonus = 0, worse = 0, rounds = 3, successDamage = 0, sure = 0 } = {}) {
    if (!isUp(target) || immune(affliction, target)) return 0;
    const action = saveOfAffliction(affliction);
    const p = saveEV(fight, source, action, target).p;
    let first = p;
    if (dcBonus) first = saveEV(fight, source, { ...action, dc: (typeof action.dc === "number" ? action.dc : source.spec.classDC ?? 10) + dcBonus }, target).p;
    for (let i = 0; i < worse; i++) first = [first[0] + first[1], first[2], first[3], 0];
    const n = affliction.stages.length;
    const worth = affliction.stages.map((s) => {
        let v = 0;
        const byType = new Map();
        for (const d of s.damage ?? []) {
            const type = typeOn(affliction, target, d.type);
            if (d.persistent) v += 1.7 * averageOf(d.formula);
            else byType.set(type, (byType.get(type) ?? 0) + averageOf(d.formula));
        }
        v += applyIWR(byType, target.spec.iwr).total;
        for (const c of s.conditions ?? []) v += conditionWorth(c);
        return v;
    });
    let at = new Array(n + 1).fill(0);
    at[1] = first[FAILURE];
    at[Math.min(2, n)] += first[CRITICAL_FAILURE];
    // Put on with no first save (`afflict`): on that stage for certain.
    if (sure) at = at.map((_, i) => (i === Math.min(sure, n) ? 1 : 0));
    let total = sure ? 0 : first[SUCCESS] * successDamage;
    const horizon = Math.min(rounds, affliction.maxRounds);
    for (let r = 0; r < horizon; r++) {
        for (let s = 1; s <= n; s++) total += at[s] * worth[s - 1];
        const next = new Array(n + 1).fill(0);
        for (let s = 1; s <= n; s++) {
            if (!at[s]) continue;
            if ((affliction.stages[s - 1].rounds ?? 1) > 1) {
                next[s] += at[s];
                continue;
            }
            const down = affliction.virulent ? [0.5, 1] : [1, 2];
            next[Math.min(n, s + 2)] += at[s] * p[0];
            next[Math.min(n, s + 1)] += at[s] * p[1];
            if (down[0] === 0.5) {
                next[s] += at[s] * p[2] * 0.5;
                if (s > 1) next[s - 1] += at[s] * p[2] * 0.5;
            } else if (s > 1) next[s - 1] += at[s] * p[2];
            if (s > down[1]) next[s - down[1]] += at[s] * p[3];
        }
        at = next;
    }
    return Math.min(target.hp, total);
}
