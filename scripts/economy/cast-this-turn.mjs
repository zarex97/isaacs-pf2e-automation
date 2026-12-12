import { LIB_ID } from "../id.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * What a creature cast this turn (1.9.0) — "if you Cast a Spell with the air or electricity trait this turn" (*Lightning
 * Armillary*, *Lightning Needles*). Each spell cast records its traits on the caster for the turn it was cast in: an
 * encounter's turn, or out of one six seconds of world time.
 */

const FLAG = "castThisTurn";

export function turnOf(actor) {
    const combat = game.combats?.find((c) => c.started && c.combatants.some((x) => x.actor === actor)) ?? game.combat;
    return combat?.started ? `${combat.id}:${combat.round}:${combat.turn}` : `t${Math.floor(game.time.worldTime / 6)}`;
}

/** Whether a record shows one of `traits` cast in `turn`. Pure. */
export function castWith(record, turn, traits) {
    return !!record && record.turn === turn && [traits].flat().some((trait) => (record.traits ?? []).includes(trait));
}

/** Whether the actor cast a spell with one of `traits` this turn. */
export function castTraitThisTurn(actor, traits) {
    return castWith(actor?.getFlag?.(LIB_ID, FLAG), turnOf(actor), traits);
}

/** The familiar's master, or the actor itself. */
export function masterOrSelf(actor) {
    return actor?.type === "familiar" ? game.actors.get(actor.system?.master?.id ?? "") ?? actor : actor;
}

export const CastThisTurn = {
    register() {
        CastPipeline.after("a spell cast this turn", 74, async (cast, item) => {
            const actor = item?.actor;
            if (!actor || item.type !== "spell") return;
            const turn = turnOf(actor);
            const previous = actor.getFlag(LIB_ID, FLAG);
            const traits = [...new Set([...(previous?.turn === turn ? previous.traits ?? [] : []), ...(cast?.system?.traits?.value ?? item.system?.traits?.value ?? [])])];
            await actor.setFlag(LIB_ID, FLAG, { turn, traits });
        }, { doors: ["spell"] });
    },
};
