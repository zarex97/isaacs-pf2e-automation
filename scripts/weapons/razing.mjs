import { t } from "../i18n.mjs";
import { ActorPreparation } from "../lib/actor-preparation.mjs";

/**
 * *Razing* (1.8.0): "Whenever you deal damage to an object (including shields and animated objects), structure, or vehicle
 * with a razing weapon, the object takes an amount of additional damage equal to double the number of weapon damage dice."
 * pf2e prints the trait. A Strike's damage with a razing weapon at a hazard, a vehicle or an object gains twice its weapon
 * damage dice — a deferred `strike-damage` synthetic, resolved against the Strike's target as the damage is rolled.
 */

const OBJECT = ["target:type:hazard", "target:type:vehicle", "target:trait:object"];

/** The bonus a razing weapon adds against a target with these options. Pure. */
export function razingBonus(traits, dice, options) {
    const all = options instanceof Set ? options : new Set(options ?? []);
    if (!(traits ?? []).includes("razing") || !OBJECT.some((o) => all.has(o))) return 0;
    return 2 * Math.max(0, Number(dice) || 0);
}

export const Razing = {
    register() {
        ActorPreparation.after("a razing weapon against objects", 46, (actor) => {
            const list = (actor.synthetics.modifiers["strike-damage"] ??= []);
            list.push((options) => {
                const weapon = options?.resolvables?.weapon;
                const bonus = razingBonus(weapon?.system?.traits?.value, weapon?.system?.damage?.dice, options?.test);
                if (!bonus) return null;
                return new game.pf2e.Modifier({ slug: "razing", label: t("Razing.Label"), modifier: bonus, type: "untyped" });
            });
        });
    },
};
