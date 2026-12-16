/**
 * Moving on a battlefield full of bodies, and moving the bodies: what several martial classes share.
 *
 *   reposition(fight, owner, target, feet, reach)   a Reposition's move: up to `feet`, staying in reach, where an ally flanks it if one does
 *   repositionWorth(fight, owner, target)           what that flank is worth
 *   barrelingCharge(pick, o)                        `feats/class/shared-class-feats/**`/barreling-charge.json, and Overpowering Charge with `o.trample`
 *   suddenLeap(pick)                                sudden-leap.json: a Long Jump over whoever is in the way, and a Strike
 *   disarmable(target)                              whether it fights with something it holds
 *   outsizes(target)                                how many size categories over Medium it is
 */
import { addCondition, has } from "../rules/conditions.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../rules/degree.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { dealDamage, offerReactiveStrikes, strike, stride, traitsOf } from "../engine/actions.mjs";
import { flanks } from "../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, reachOf } from "../engine/state.mjs";
import { effectValue, scoreOf } from "../policy/greedy.mjs";
import { rollCheck } from "./paizo.mjs";

const held = (c) => ["grabbed", "immobilized", "restrained"].some((s) => has(c, s));
const flankers = (fight, owner, target) => alliesOf(fight, owner, false).filter((a) => isUp(a) && reachOf(a) > 0 && distance(a, target) <= reachOf(a) && flanks(owner, a, target)).length;

/** How many size categories over Medium (below it: 0). */
export const outsizes = (c) => Math.max(0, ["med", "lg", "huge", "grg"].indexOf(c.spec.bestiary?.size ?? c.spec.size ?? "med"));

/** A creature whose Strikes are not all natural ones holds something to be knocked loose. */
export const disarmable = (c) => c.spec.actions.some((a) => a.kind === "strike" && !a.spell && !traitsOf(a).has("unarmed"));

export function reposition(fight, owner, target, feet, reach = 5) {
    const from = { ...target.position };
    const taken = new Set(fight.combatants.filter((c) => c !== target && isUp(c)).map((c) => `${c.position.x},${c.position.y}`));
    let best = { at: from, n: flankers(fight, owner, target) };
    for (let dx = -feet; dx <= feet; dx += 5) for (let dy = -feet; dy <= feet; dy += 5) {
        const at = { x: from.x + dx, y: from.y + dy };
        if (taken.has(`${at.x},${at.y}`)) continue;
        target.position = at;
        if (distance(owner, target) > reach || distance(owner, target) < 5) continue;
        const n = flankers(fight, owner, target);
        if (n > best.n) best = { at, n };
    }
    target.position = best.at;
    return best.n;
}

export function repositionWorth(fight, owner, target) {
    if (has(target, "off-guard") || flankers(fight, owner, target) || !alliesOf(fight, owner, false).some((a) => isUp(a) && reachOf(a) > 0 && distance(a, target) <= reachOf(a) + 5)) return 0;
    return 0.6 * effectValue(fight, owner, target, { type: "condition", slug: "off-guard", duration: { turns: 1 } });
}

/** Foes a move could reach and a Strike follow: out of reach now, within `feet` of it. */
const reachable = (fight, actor, s, feet) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) > (s.reach ?? 5) && distance(actor, f) <= feet + (s.reach ?? 5));

/** Run a move with the bodies in its way answered by `through(foe)` instead of Tumble Through. */
function crossing(fight, through, move) {
    fight.tumble = (c, foe) => through(foe);
    try { move(); } finally { delete fight.tumble; }
}

/** A Stride through the foes in the way, each on Athletics against its Fortitude DC, then a Strike. */
export function barrelingCharge(pick, { athletics, trample = 0, gates = null } = {}) {
    return {
        id: "barreling-charge", name: "Barreling Charge", kind: "custom", cost: 2, traits: ["attack", "flourish", "move"], feature: "barreling-charge",
        candidates: (fight, actor) => {
            const s = pick(actor);
            return !s || held(actor) || (gates && !gates(actor)) ? [] : reachable(fight, actor, s, actor.spec.speed ?? 25).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: pick(actor), targets: cand.targets }, state),
        run: (fight, actor, choice) => {
            const s = pick(actor);
            const t = choice.targets[0];
            offerReactiveStrikes(fight, actor, "move");
            if (!isUp(actor)) return;
            crossing(fight, (foe) => {
                const r = rollCheck(fight, actor, { base: athletics, domains: DOMAINS.skill("athletics"), target: foe, dcBase: 10 + foe.spec.saves.fortitude, dcDomains: DOMAINS.saveDC("fortitude") });
                // overpowering-charge.json (10th): whoever is run over takes the Strength modifier, double and off-guard on a critical success.
                if (trample && r.degree >= SUCCESS) {
                    const crit = r.degree === CRITICAL_SUCCESS;
                    dealDamage(fight, { actor, target: foe, byType: new Map([["bludgeoning", trample * (crit ? 2 : 1)]]), physical: true, feature: "overpowering-charge" });
                    if (crit && isUp(foe)) addCondition(foe, { slug: "off-guard", source: actor.id, expiry: { of: actor.id, phase: "end", turns: 2 }, feature: "overpowering-charge" });
                }
                return r.degree >= SUCCESS;
            }, () => stride(fight, actor, t, s.reach ?? 5));
            if (isUp(actor) && isUp(t) && distance(actor, t) <= (s.reach ?? 5)) strike(fight, actor, { action: { ...s, feature: "barreling-charge" }, targets: [t] });
        },
    };
}

/** A Long Jump as far as the Athletics check says, to twice the Speed, over whoever stands there, and a Strike. */
export function suddenLeap(pick, { athletics, gates = null } = {}) {
    const far = (actor) => Math.min(2 * (actor.spec.speed ?? 25), 5 * Math.floor((athletics + 10) / 5));
    return {
        id: "sudden-leap", name: "Sudden Leap", kind: "custom", cost: 2, traits: ["attack", "move"], feature: "sudden-leap",
        candidates: (fight, actor) => {
            const s = pick(actor);
            return !s || held(actor) || (gates && !gates(actor)) ? [] : reachable(fight, actor, s, far(actor)).map((f) => ({ targets: [f] }));
        },
        // A short roll falls short of the far ones.
        score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: pick(actor), targets: cand.targets }, state) * Math.min(1, Math.max(0.1, (athletics + 20 - (distance(actor, cand.targets[0]) - (pick(actor).reach ?? 5))) / 20)),
        run: (fight, actor, choice) => {
            const s = pick(actor);
            const t = choice.targets[0];
            offerReactiveStrikes(fight, actor, "move");
            if (!isUp(actor)) return;
            const feet = Math.max(10, Math.min(2 * (actor.spec.speed ?? 25), 5 * Math.floor((fight.rng.die(20) + athletics) / 5)));
            crossing(fight, () => true, () => stride(fight, actor, t, s.reach ?? 5, feet));
            if (isUp(actor) && isUp(t) && distance(actor, t) <= (s.reach ?? 5)) strike(fight, actor, { action: { ...s, feature: "sudden-leap" }, targets: [t] });
        },
    };
}
