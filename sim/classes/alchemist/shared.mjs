/** What the Alchemist's modules share: its memory, dice, and what conditions and persistent damage are worth. */
import { effectValue, pressureOn, threatPerAction } from "../../policy/greedy.mjs";
import { has } from "../../rules/conditions.mjs";
import { applyIWR } from "../../rules/damage.mjs";
import { averageOf } from "../../rules/dice.mjs";

/** A die one step larger (Unstable Concoction, Mutant Physique). */
export const stepUp = (formula) => formula.replace(/d(4|6|8|10)\b/g, (m, n) => `d${{ 4: 6, 6: 8, 8: 10, 10: 12 }[n]}`);
/** The most a formula can roll (Greater Field Discovery, Chirurgeon). */
export const maximum = (formula) => averageOf(formula.replace(/(\d+)d(\d+)/g, (m, n, f) => String(n * f)));

/** What the alchemist remembers through a day. */
export function stateOf(actor) {
    return (actor.memory.alchemist ??= {
        fight: 0, lasting: new Set(), fieldTemp: 0, coagulated: new Set(), soothed: new Set(), additiveRound: -1, handRound: -1,
        coats: new Map(), own: null, spec: actor.spec, killed: new Map(), revived: false,
    });
}

export const effectOf = (c, slug) => c.effects.find((e) => e.slug === slug);

/** The policy's price for a condition, and one for those it leaves at nothing. Negative on an ally. */
export function conditionValue(fight, actor, target, e, opts = {}) {
    const turns = e.duration?.turns ?? 1;
    const sign = target.side === actor.side ? -1 : 1;
    if (!opts.held && has(target, e.slug)) return 0;
    if (["confused", "paralyzed", "fleeing", "petrified"].includes(e.slug)) return sign * 2.5 * threatPerAction(fight, target) * turns;
    if (e.slug === "stupefied") return sign * (target.spec.spellDC ? 0.08 * 3 * threatPerAction(fight, target) * (e.value ?? 1) * turns : 0);
    if (e.slug === "drained") return sign * (target.level ?? 1) * (e.value ?? 1);
    if (e.slug === "fatigued") return sign * 0.05 * pressureOn(fight, target) * turns;
    return effectValue(fight, actor, target, e, opts);
}

/** Two rounds' worth of persistent damage, over what the target already suffers of that type (the larger stays). */
export function persistentWorth(target, type, formula) {
    const one = (f) => applyIWR(new Map([[type, averageOf(f)]]), target.spec.iwr).total;
    const held = Math.max(0, ...target.persistent.filter((x) => x.type === type).map((x) => one(x.formula)));
    return Math.min(target.hp, 2 * Math.max(0, one(formula) - held));
}

/** Persistent damage of one type does not stack: keep the larger. */
export function keepLargest(target) {
    const best = new Map();
    for (const x of target.persistent) if (!best.has(x.type) || averageOf(x.formula) > averageOf(best.get(x.type).formula)) best.set(x.type, x);
    target.persistent = [...best.values()];
}

/** A heal's worth: what it restores, more the closer the patient is to falling. */
export function healScore(target, amount) {
    const eff = Math.min(amount, target.maxHp - target.hp);
    if (target.hp <= 0) return eff + 20;
    return eff * (target.hp < 0.35 * target.maxHp ? 1.5 : target.hp < 0.6 * target.maxHp ? 0.6 : 0.2);
}
