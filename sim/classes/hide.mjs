/**
 * Hide with nothing to hide behind, for the features that allow it (Shooter's Camouflage, Camouflage Pigmentation): one Stealth
 * check a foe, against its Perception DC; those it beats lose sight of the actor (DC 11 flat check, off-guard to its attacks)
 * until it attacks or they find it.
 */
import { addEffect } from "../rules/conditions.mjs";
import { SUCCESS } from "../rules/degree.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { distance, foesOf, isUp } from "../engine/state.mjs";
import { threatPerAction } from "../policy/greedy.mjs";
import { checkOddsOf, rollCheck } from "./paizo.mjs";

export function hideAnywhere({ id, stealth }) {
    const unseen = (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && !actor.effects.some((e) => e.hidden && e.from?.has(f.id)));
    const check = (f) => ({ base: stealth, domains: DOMAINS.skill("stealth"), dcBase: 10 + (f.spec.perception ?? 0) });
    return {
        id, name: "Hide", kind: "custom", cost: 1, traits: ["secret"], feature: id,
        candidates: (fight, actor) => (unseen(fight, actor).length ? [{ targets: unseen(fight, actor) }] : []),
        score: (fight, actor, cand) => {
            const odds = (f) => { const p = checkOddsOf(actor, check(f)); return p[2] + p[3]; };
            return cand.targets.reduce((s, f) => s + odds(f) * 0.2 * threatPerAction(fight, f) * (distance(actor, f) <= 60 ? 1 : 0.5), 0) + 0.1 * threatPerAction(fight, actor);
        },
        run: (fight, actor, choice) => {
            const from = new Set(actor.effects.find((e) => e.hidden && e.from)?.from ?? []);
            for (const f of choice.targets) if (rollCheck(fight, actor, check(f)).degree >= SUCCESS) from.add(f.id);
            actor.effects = actor.effects.filter((e) => !e.hidden);
            if (from.size) addEffect(actor, { slug: "hidden", hidden: true, from, feature: id }, actor.id);
        },
    };
}
