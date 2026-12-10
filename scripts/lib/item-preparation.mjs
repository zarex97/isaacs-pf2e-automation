import { wrap } from "./wrap.mjs";

/**
 * The one wrap on a weapon's and an armor's `prepareBaseData`, and the stages that hang off it (1.8.0).
 *
 * pf2e trims a weapon's or an armor's property runes to its potency rune's count inside `prepareBaseData`
 * (`getPropertyRuneSlots`, a free function nobody can reach), before the actor builds its Strikes and its AC from them.
 * *Rune Capacity*'s "one more property rune than a normal item of its kind" can only be honoured between the two: a stage
 * here runs right after pf2e's own base preparation of the item, synchronously, in ascending priority, and may correct
 * what it derived. Stages are isolated: one that throws is logged by name and the rest run.
 */

const LOG = "Isaac's PF2e Automation |";
const stages = [];

export const ItemPreparation = {
    /**
     * @param {string} name
     * @param {number} priority  Ascending.
     * @param {(item: object) => void} fn  Runs synchronously, inside data preparation.
     */
    after(name, priority, fn) {
        if (typeof fn !== "function") throw new Error(`${LOG} item preparation stage "${name}" is not a function.`);
        if (stages.some((stage) => stage.name === name)) throw new Error(`${LOG} item preparation already has a stage called "${name}".`);
        stages.push({ name, priority, fn });
        stages.sort((a, b) => a.priority - b.priority);
    },

    stages() {
        return stages.map(({ name, priority }) => ({ name, priority }));
    },

    install() {
        for (const type of ["weapon", "armor"]) {
            wrap(
                `CONFIG.PF2E.Item.documentClasses.${type}.prototype.prepareBaseData`,
                function (wrapped, ...args) {
                    const result = wrapped(...args);
                    for (const stage of stages) {
                        try {
                            stage.fn(this);
                        } catch (error) {
                            console.error(`${LOG} ${stage.name} failed while preparing ${this?.name}`, error);
                        }
                    }
                    return result;
                },
                { feature: `${type} preparation` },
            );
        }
    },
};
