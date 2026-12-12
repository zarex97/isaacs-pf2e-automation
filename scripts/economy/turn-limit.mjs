import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * One of a trait each turn (1.9.0). *Hex Spells*: "you can use only one hex each turn, and any attempts to use a second
 * hex on that turn fail and the actions are lost." pf2e counts nothing. A spell or an action with a limited trait is
 * refused when its creature already used one this turn — whoever's turn it is: a hex cast as a reaction on another's
 * turn counts against that turn — and is written down once it reaches the table. Outside an encounter there are no
 * turns, and nothing is refused. The precedent is `economy/flourish.mjs`, keyed per round.
 *
 * An item whose authored `liftsTurnLimit` names the trait (*Hex Master*: "You are no longer limited to casting only a
 * single hex each turn") lifts the limit for its holder.
 */
const FLAG = "turnLimit";
const PRIORITY = 3;
const DOORS = ["spell", "action", "feat"];

/** The traits limited to one a turn. */
const limited = new Set(["hex"]);

/** The turn now, for a creature in a started encounter: `combat:round:turn`. Null outside one. Pure on its input. */
export function turnKey(combat) {
    if (!combat?.started) return null;
    return `${combat.id}:${combat.round}:${combat.turn}`;
}

function combatOf(actor) {
    return game.combats?.find((c) => c.started && c.combatants.some((combatant) => combatant.actor === actor)) ?? null;
}

/** The limited traits this item carries. */
export function limitedTraits(item, traits = limited) {
    return (item?.system?.traits?.value ?? []).filter((trait) => traits.has(trait));
}

/** Whether a holder's own items lift the limit on a trait. */
function lifted(actor, trait) {
    return (actor?.items ?? []).some((item) => {
        const lifts = configOf(item, "liftsTurnLimit");
        return lifts === true || lifts === trait || (Array.isArray(lifts) && lifts.includes(trait));
    });
}

/** Whether a use is refused, given what was written down this turn. Pure. */
export function refusedTrait({ traits, used, turn, lifts = () => false }) {
    if (!turn) return null;
    return traits.find((trait) => used?.[trait] === turn && !lifts(trait)) ?? null;
}

export const TurnLimit = {
    /** Limit another trait to one a turn. */
    registerTrait(trait) {
        if (typeof trait !== "string" || !trait) throw new Error("Isaac's PF2e Automation | a limited trait must be a string.");
        limited.add(trait);
    },
    traits: () => [...limited],

    register() {
        CastPipeline.before("one of a trait a turn", PRIORITY, (item) => {
            const actor = item?.actor;
            const traits = limitedTraits(item);
            if (!actor || traits.length === 0) return true;
            const trait = refusedTrait({ traits, used: actor.getFlag(LIB_ID, FLAG), turn: turnKey(combatOf(actor)), lifts: (each) => lifted(actor, each) });
            if (!trait) return true;
            ui.notifications?.warn(t("TurnLimit.Refused", { actor: actor.name, name: item.name, trait: game.i18n.localize(CONFIG.PF2E?.spellTraits?.[trait] ?? CONFIG.PF2E?.actionTraits?.[trait] ?? trait) }));
            return false;
        }, { doors: DOORS });
        CastPipeline.after("one of a trait a turn", PRIORITY, async (cast, item) => {
            const actor = item?.actor;
            const traits = limitedTraits(cast ?? item);
            const turn = turnKey(combatOf(actor));
            if (!actor || traits.length === 0 || !turn) return;
            await actor.setFlag(LIB_ID, FLAG, { ...(actor.getFlag(LIB_ID, FLAG) ?? {}), ...Object.fromEntries(traits.map((trait) => [trait, turn])) });
        }, { doors: DOORS });
    },
};
