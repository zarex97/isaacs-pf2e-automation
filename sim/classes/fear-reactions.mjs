/**
 * Fight or Flight (6th, gunslinger and swashbuckler, reaction, `feats/fight-or-flight.json`): as its holder gains the
 * frightened condition from a creature, a melee Strike at that creature if it is in reach, else a Stride away from it.
 *
 *   fightOrFlight({ melee })   `melee`: the action it Strikes with, or null for a holder with no melee weapon
 */
import { strike } from "../engine/actions.mjs";
import { retreat } from "../engine/grid.mjs";
import { distance, isUp, withinReach } from "../engine/state.mjs";
import { cannotMove } from "../rules/conditions.mjs";

export function fightOrFlight({ melee = null } = {}) {
    return {
        id: "fight-or-flight",
        on: {
            effectApplied: ({ fight, owner, actor, target, effect }) => {
                if (target !== owner || !actor || actor.side === owner.side || effect.type !== "condition" || effect.slug !== "frightened") return;
                if (owner.reactionUsed || !isUp(owner) || !isUp(actor)) return;
                if (melee && withinReach(owner, actor, melee.reach ?? 5)) {
                    owner.reactionUsed = true;
                    strike(fight, owner, { action: { ...melee, feature: "fight-or-flight" }, targets: [actor] }, { attacksMade: 0, reaction: true });
                } else if (!cannotMove(owner) && distance(owner, actor) <= 30) {
                    owner.reactionUsed = true;
                    retreat(fight, owner, actor, owner.spec.speed ?? 25);
                }
            },
        },
    };
}
