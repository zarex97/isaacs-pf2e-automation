import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * *Flourish*: "You can use only one action with the flourish trait per round." pf2e counts nothing. A use with the trait
 * is refused when its creature already used one in its own round — which begins at the start of its turn (the
 * tracker's ruling: a flourish reaction off-turn counts against the round it falls in) — and is written down once it
 * reaches the table. Outside an encounter there are no rounds and nothing is refused.
 */
const FLAG = "flourishRound";

/** The round a creature is in: the encounter round its latest turn began in. Pure. */
export function ownRound({ round, turn, ownTurn }) {
    if (!Number.isFinite(ownTurn) || ownTurn < 0) return round;
    return turn >= ownTurn ? round : round - 1;
}

function roundOf(actor) {
    const combat = game.combats?.find((c) => c.started && c.combatants.some((combatant) => combatant.actor === actor));
    if (!combat) return null;
    const ownTurn = combat.turns.findIndex((combatant) => combatant.actor === actor);
    return `${combat.id}:${ownRound({ round: combat.round, turn: combat.turn, ownTurn })}`;
}

const isFlourish = (item) => (item?.system?.traits?.value ?? []).includes("flourish");

export const Flourish = {
    register() {
        CastPipeline.before("one flourish a round", 2, (item) => {
            if (!isFlourish(item)) return true;
            const round = roundOf(item.actor);
            if (!round || item.actor.getFlag(LIB_ID, FLAG) !== round) return true;
            ui.notifications?.warn(t("Flourish.Refused", { actor: item.actor.name, name: item.name }));
            return false;
        }, { doors: ["action", "feat"] });
        CastPipeline.after("one flourish a round", 2, async (cast, item) => {
            if (!isFlourish(item)) return;
            const round = roundOf(item.actor);
            if (round) await item.actor.setFlag(LIB_ID, FLAG, round);
        }, { doors: ["action", "feat"] });
    },
};
