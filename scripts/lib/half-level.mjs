import { ActorPreparation } from "./actor-preparation.mjs";

/**
 * Half a character's level, as a roll option (1.8.0): `self:half-level:<n>`, rounded down.
 *
 * An archetype's advanced feat says "for the purpose of meeting its prerequisites, your <class> level is equal to half
 * your character level" (*Advanced Breakthrough*). pf2e sets `self:level:<n>` and nothing halved, so a `ChoiceSet`
 * filter could not ask for it. `{ "lte": ["item:level", "self:half-level"] }` now can.
 */
export const HALF_LEVEL = "self:half-level";

export function halfLevelOption(level) {
    return `${HALF_LEVEL}:${Math.floor(Math.max(0, Number(level) || 0) / 2)}`;
}

function setOn(actor) {
    const all = actor?.rollOptions?.all;
    if (!all) return;
    for (const key of Object.keys(all)) if (key.startsWith(`${HALF_LEVEL}:`)) delete all[key];
    all[halfLevelOption(actor.level)] = true;
}

export const HalfLevel = {
    register() {
        ActorPreparation.after("half the character's level, as a roll option", 30, setOn);
        // Characters prepared before `setup` never went through the stage; the option is cheap to set by hand.
        Hooks.once("ready", () => {
            for (const actor of game.actors ?? []) if (actor.isOfType?.("character")) setOn(actor);
        });
    },
};
