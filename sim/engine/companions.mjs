/**
 * Companions (#128): an animal companion, an eidolon, a construct — an extra combatant on its owner's seat, whose
 * damage, mitigation and denial are its owner's. It acts when its owner spends the action that commands it (pf2e's
 * Command an Animal, an eidolon's Act Together), taking `actions` actions of its own inside the owner's turn.
 *
 *   commandAction({ id, cost, actions, feature, traits }) → an action spec for the owner
 */
import { isUp } from "./state.mjs";
import { planValue } from "../policy/greedy.mjs";

/** The owner's companion in this fight, alive, by the companion spec's id (or the first one). */
export function companionOf(fight, owner, id = null) {
    return fight.combatants.find((c) => c.spec.companionOf === owner.id && (!id || c.spec.id === id || c.id === id)) ?? null;
}

export function commandAction({ id = "command-companion", companion = null, cost = 1, actions = 2, feature = "Command", traits = ["auditory", "concentrate"] } = {}) {
    return {
        id, kind: "custom", cost, traits, feature,
        candidates: (fight, owner) => {
            const c = companionOf(fight, owner, companion);
            if (!c || !isUp(c) || owner.memory.commandedRound === fight.round) return [];
            return [{ targets: [] }];
        },
        // Worth what the companion's own actions would do now.
        score: (fight, owner) => {
            const c = companionOf(fight, owner, companion);
            return c ? planValue(fight, c, actions) : 0;
        },
        run: (fight, owner) => {
            owner.memory.commandedRound = fight.round;
            const c = companionOf(fight, owner, companion);
            if (c) fight.subTurn(c, actions);
        },
    };
}
