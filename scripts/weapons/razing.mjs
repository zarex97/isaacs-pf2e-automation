import { t } from "../i18n.mjs";
import { ActorPreparation } from "../lib/actor-preparation.mjs";
import { DamageBus } from "../lib/damage-bus.mjs";

/**
 * *Razing* (1.8.0): "Whenever you deal damage to an object (including shields and animated objects), structure, or vehicle
 * with a razing weapon, the object takes an amount of additional damage equal to double the number of weapon damage dice."
 * pf2e prints the trait. A Strike's damage with a razing weapon at a hazard, a vehicle or an object gains twice its weapon
 * damage dice — a deferred `strike-damage` synthetic, resolved against the Strike's target as the damage is rolled. A
 * razing blow Shield Blocked (1.8.0) adds the same to what the shield takes.
 */

/** Blocking shields owed a razing weapon's extra: actor uuid → the extra. */
const shieldExtra = new Map();

const OBJECT = ["target:type:hazard", "target:type:vehicle", "target:trait:object"];

/** The bonus a razing weapon adds against a target with these options. Pure. */
export function razingBonus(traits, dice, options) {
    const all = options instanceof Set ? options : new Set(options ?? []);
    if (!(traits ?? []).includes("razing") || !OBJECT.some((o) => all.has(o))) return 0;
    return 2 * Math.max(0, Number(dice) || 0);
}

export const Razing = {
    register() {
        DamageBus.before("a razing blow on a blocking shield", 40, (actor, params) => {
            const item = params?.item;
            if (!params?.shieldBlockRequest || !actor?.uuid || !(item?.system?.traits?.value ?? []).includes("razing")) return undefined;
            const bonus = 2 * Math.max(0, Number(item.system?.damage?.dice) || 0);
            if (!bonus) return undefined;
            shieldExtra.set(actor.uuid, bonus);
            return () => shieldExtra.delete(actor.uuid);
        });
        Hooks.on("preUpdateItem", (item, changes) => {
            if (item.type !== "shield" || !item.actor) return true;
            const bonus = shieldExtra.get(item.actor.uuid);
            const next = foundry.utils.getProperty(changes, "system.hp.value") ?? changes?.["system.hp.value"];
            if (!bonus || next === undefined || !(Number(next) < (Number(item.system?.hp?.value) || 0))) return true;
            shieldExtra.delete(item.actor.uuid);
            const value = Math.max(0, Number(next) - bonus);
            if (changes?.["system.hp.value"] !== undefined) changes["system.hp.value"] = value;
            else foundry.utils.setProperty(changes, "system.hp.value", value);
            return true;
        });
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
