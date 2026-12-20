/**
 * The basics (#341): what a character can do every turn for nothing but its actions — Stride, Strike, a damaging cantrip.
 * What an ability did is only half of its worth to a Build; the other half is what the same actions would have done without
 * it. So each use is set beside the best turn's part its user could have played with its basics alone, from where it stood.
 *
 *   basicsOf(spec)                    the basic actions of a Build: its plain Strikes and its damaging cantrips
 *   basicWorth(fight, actor, cost)    what `cost` actions of them are worth now, in hit points of damage
 *
 * Both are in hit points, but what an ability did may be healing or protection, and a point healed is not a point dealt. The
 * Ledger therefore keeps the two apart (`spent.basic`); they meet in VORP, through the exchange rates (rates.mjs).
 */
import { planValue } from "../policy/greedy.mjs";

const BASICS = new WeakMap();

/** Traits of an attack that asks for something first: a turn's one flourish, a blow already struck, panache. */
const CONDITIONAL = new Set(["flourish", "press", "finisher", "open"]);

/** Whether an action is always there: no slot, no focus, no limit on its uses, no wait before the next. */
const free = (a) => !a.resource && !a.frequency && !a.recharge && !a.perRound && !a.sustain && !(a.traits ?? []).some((t) => CONDITIONAL.has(t));

const spellLike = (a) => !!a.spell || a.spellAttack || (a.traits ?? []).includes("cantrip") || (a.traits ?? []).includes("spell");

/** Plain Strikes cost one action (or one and its reload); a cantrip up to two. Anything dearer is an ability of its own. */
function isBasic(a) {
    const cost = a.cost ?? 1;
    if (typeof cost !== "number" || !free(a)) return false;
    // A class whose plain attack is code of its own (a gunslinger's shot and Reload) marks it: `plainAttack`, the Strike it comes to,
    // or true for what only serves it. Not `basic`, which is how a save says it is a basic save.
    if (a.plainAttack) return true;
    if (a.kind === "strike") return spellLike(a) ? cost <= 2 : cost === 1 || !!a.reload;
    return a.kind === "save" && spellLike(a) && cost <= 2 && [].concat(a.damage ?? []).length > 0;
}

export function basicsOf(spec) {
    if (!BASICS.has(spec)) BASICS.set(spec, spec.actions.filter(isBasic));
    return BASICS.get(spec);
}

export function basicWorth(fight, actor, cost) {
    if (!(cost > 0)) return 0;
    const allowed = basicsOf(actor.spec);
    return allowed.length ? planValue(fight, actor, cost, actor.attacksMade, { allowed: new Set(allowed) }) : 0;
}
