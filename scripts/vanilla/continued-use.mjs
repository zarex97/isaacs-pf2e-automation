import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * `continuesNextRound: { option }` (1.9.0) — *Vina Song*: "A kinnar can use this ability again on the next round to
 * continue the song … Once the kinnar stops playing, they can't use this ability again for 1 hour."
 *
 * A use made in the round right after the last one continues it: it spends no frequency — the allowance is lent back
 * and spent again, so the refill is stamped from the last round of the song — and its creature carries the roll option
 * `option` for the use's riders to tell a continuation from a fresh start. A round without a use ends it.
 */

const LAST = "continuedRound";

/** The round as a number: an encounter's round, or six seconds of world time. */
function roundOf(actor) {
    const combat = game.combats?.find((c) => c.started && c.combatants.some((x) => x.actor === actor)) ?? null;
    return combat ? { key: combat.id, round: combat.round } : { key: "time", round: Math.floor(game.time.worldTime / 6) };
}

/** Whether a use in `now` continues the one recorded as `last`. Pure. */
export function continues(last, now) {
    return !!last && last.key === now.key && now.round === last.round + 1;
}

export const ContinuedUse = {
    register() {
        CastPipeline.before("a use continued the next round", 2, async (item) => {
            const spec = configOf(item, "continuesNextRound");
            const actor = item?.actor;
            if (!spec?.option || !actor) return true;
            const going = continues(item.getFlag(LIB_ID, LAST), roundOf(actor));
            const path = `flags.pf2e.rollOptions.all.${spec.option}`;
            if (going !== !!foundry.utils.getProperty(actor, path)) await actor.update({ [path]: going });
            const frequency = item.system?.frequency;
            if (going && typeof frequency?.value === "number" && frequency.value <= 0) await item.update({ "system.frequency.value": 1 });
            return true;
        }, { doors: ["action", "feat"] });
        CastPipeline.after("a use continued the next round", 72, async (_cast, item) => {
            if (!configOf(item, "continuesNextRound")?.option || !item.actor) return;
            await item.setFlag(LIB_ID, LAST, roundOf(item.actor));
        }, { doors: ["action", "feat"] });
    },
};
