import { wrap } from "./wrap.mjs";

/**
 * The one wrap on `ActorPF2e#increaseCondition`, and the stages that hang off it — the condition gate (1.8.0).
 *
 * Some abilities act before a condition lands: "If an effect would give you the Blinded condition, the effect must
 * attempt a counteract check…", a reaction triggered when a construct "would become Confused or Controlled". pf2e
 * applies a condition — from the token HUD, the sheet, or this module's riders — through `increaseCondition`, and
 * fires no awaitable hook first. Each such rule is a **stage**: `(actor, { slug, value, origin })`, awaited, truthy
 * to let the condition land, falsy to prevent it (a stage says why itself). A stage that throws is logged and
 * treated as not objecting.
 *
 * Not gated: a condition granted by an effect's own rule element (pf2e creates that item directly) — except a rider's
 * timed condition, which the rider engine asks the gate about before it grants it.
 *
 * The wrap walks to the prototype that declares the method, as the damage bus does: `increaseCondition` is
 * declared once on the shared actor base, and a wrap on one subclass would leave every NPC ungated.
 */

const LOG = "Isaac's PF2e Automation |";

/** On `increaseCondition`'s options: the gate has already been asked for this condition (a rider asks before it grants). */
export const GATED = Symbol("isaacs-pf2e-automation.conditionGated");
const stages = [];

export const ConditionGate = {
    /**
     * @param {string} name
     * @param {number} priority   Ascending.
     * @param {(actor: object, context: { slug: string, value: number | null, origin: object | null }) => unknown} fn
     */
    before(name, priority, fn) {
        if (typeof fn !== "function") throw new Error(`${LOG} condition gate stage "${name}" is not a function.`);
        if (stages.some((stage) => stage.name === name)) {
            throw new Error(`${LOG} the condition gate already has a stage called "${name}".`);
        }
        stages.push({ name, priority, fn });
        stages.sort((a, b) => a.priority - b.priority);
    },

    stages() {
        return stages.map(({ name, priority }) => ({ name, priority }));
    },

    /** Resolves false when some stage prevents the condition. */
    async allows(actor, context) {
        for (const stage of stages) {
            try {
                if (!(await stage.fn(actor, context))) return false;
            } catch (error) {
                console.error(`${LOG} ${stage.name} failed before a condition`, error);
            }
        }
        return true;
    },

    install() {
        wrap(
            "CONFIG.PF2E.Actor.documentClasses.character.prototype.increaseCondition",
            async function (wrapped, conditionSlug, options = {}) {
                const slug = typeof conditionSlug === "string" ? conditionSlug : conditionSlug?.slug;
                if (stages.length > 0 && slug && !options?.[GATED]) {
                    const context = { slug, value: options?.value ?? null, origin: options?.origin ?? null };
                    if (!(await ConditionGate.allows(this, context))) return null;
                }
                return wrapped(conditionSlug, options);
            },
            { feature: "the condition gate", type: "MIXED", strategy: "prototype" },
        );
    },
};
