import { t } from "../i18n.mjs";

/**
 * An attack roll with a weapon category's proficiency, for something that is no weapon (1.8.0). An unattached *Net*: "you
 * can attempt a ranged attack roll using your simple weapon proficiency" — and the *Spring-Loaded Net Launcher* fires one.
 * `contest`'s `statistic: "weapon:<category>:<ranged|melee>"` rolls the attribute (Dexterity for ranged, Strength for melee)
 * plus the actor's proficiency in that category through pf2e's own `Check.roll`, as an attack.
 */

/** The proficiency bonus for a rank at a level: untrained 0, else the level plus twice the rank. Pure. */
export function proficiencyBonus(rank, level) {
    const r = Math.max(0, Number(rank) || 0);
    return r === 0 ? 0 : (Number(level) || 0) + 2 * r;
}

export function weaponStatistic(actor, spec) {
    const [, category = "simple", reach = "ranged"] = String(spec).split(":");
    const attribute = reach === "ranged" ? "dex" : "str";
    const rank = actor?.system?.proficiencies?.attacks?.[category]?.rank ?? 0;
    const { Modifier, CheckModifier, Check } = game.pf2e;
    const label = t("WeaponStatistic.Label", { category });
    return {
        roll: async ({ dc, item, traits = ["attack"], extraRollOptions = [], label: title } = {}) => {
            const modifiers = [
                new Modifier({ slug: attribute, label: CONFIG.PF2E?.abilities?.[attribute] ?? attribute, modifier: Number(actor.system?.abilities?.[attribute]?.mod) || 0, type: "ability" }),
                new Modifier({ slug: "proficiency", label: CONFIG.PF2E?.proficiencyLevels?.[rank] ?? String(rank), modifier: proficiencyBonus(rank, actor.level), type: "proficiency" }),
            ];
            const options = new Set([...actor.getRollOptions(["attack-roll", `${reach}-attack-roll`]), ...extraRollOptions, `${reach}`, "attack"]);
            return Check.roll(new CheckModifier(title ?? label, { modifiers }), {
                actor, type: "attack-roll", item, dc, traits, options, domains: ["attack-roll", `${reach}-attack-roll`], skipDialog: true,
            });
        },
    };
}
