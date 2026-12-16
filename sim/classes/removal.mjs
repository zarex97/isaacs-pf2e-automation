/**
 * Taking conditions off the party (#235): a counteract against the condition some foe put on an ally — Mercy, Restorative
 * Channel and the spells it casts (Clear Mind, Sound Body, Sure Footing), Fortunate Relief's second roll.
 *
 * A condition is counteracted at the DC and rank of whatever caused it: a spell its caster's spell DC and the spell's rank;
 * an ability its creature's spell DC or, with none, the level + 14 of a moderate monster ability; its rank, half its level up.
 * The condition ends if the counteract check beats that DC by enough for the rank (`rules/counteract.mjs`), and is credited
 * to whoever lifted it as the damage and denial it would still have cost (`fight.creditRemoval`).
 */
import { alliesOf, distance, isUp } from "../engine/state.mjs";
import { removeCondition } from "../rules/conditions.mjs";
import { counteractChance, rollCounteract } from "../rules/counteract.mjs";
import { conditionValue } from "./alchemist/shared.mjs";

export const foeDC = (source) => source?.spec?.spellDC ?? source?.spec?.classDC ?? 14 + (source?.level ?? 1);
const foeRank = (source) => Math.max(1, Math.ceil((source?.level ?? 1) / 2));

/** The conditions of `slugs` a foe put on `ally`, dearest first: `{ cond, source, dc, rank, worth }`. */
export function ailments(fight, actor, ally, slugs) {
    const wanted = new Set(slugs);
    return [...ally.conditions.values()]
        .filter((x) => wanted.has(x.slug) && fight.byId.get(x.source)?.side !== actor.side && fight.byId.get(x.source))
        .map((cond) => {
            const source = fight.byId.get(cond.source);
            return { cond, source, dc: foeDC(source), rank: foeRank(source), worth: -conditionValue(fight, actor, ally, { type: "condition", slug: cond.slug, value: cond.value, duration: { turns: 2 } }, { held: true }) };
        })
        .filter((x) => x.worth > 0)
        .sort((a, b) => b.worth - a.worth);
}

/** Allies within `reach` of `actor` (itself included) that carry a condition of `slugs`: `{ ally, ailment }` for each, dearest ailment first. */
export function patientsOf(fight, actor, slugs, reach) {
    return alliesOf(fight, actor)
        .filter((a) => isUp(a) && !a.spec.companionOf && distance(actor, a) <= reach)
        .map((ally) => ({ ally, ailment: ailments(fight, actor, ally, slugs)[0] }))
        .filter((p) => p.ailment);
}

/** The chance a counteract of `modifier` at `rank` lifts `ailment`; `fortune` rolls twice and keeps the higher. */
export function liftChance(ailment, { modifier, rank, fortune = false }) {
    const p = counteractChance(modifier, ailment.dc, rank, ailment.rank);
    return fortune ? 1 - (1 - p) * (1 - p) : p;
}

/** Roll the counteract; on success the condition ends. Returns whether it did. */
export function counteractAilment(fight, actor, ally, ailment, { modifier, rank, fortune = false, feature = null }) {
    let r = rollCounteract(fight.rng, { modifier, dc: ailment.dc, rank, targetRank: ailment.rank });
    if (!r.success && fortune) r = rollCounteract(fight.rng, { modifier, dc: ailment.dc, rank, targetRank: ailment.rank });
    fight.emit("counteract", { actor, target: { kind: "condition", bearer: ally, slug: ailment.cond.slug }, ...r });
    if (!r.success) return false;
    fight.creditRemoval(actor, ally, ailment.cond, feature);
    removeCondition(ally, ailment.cond.slug);
    return true;
}
