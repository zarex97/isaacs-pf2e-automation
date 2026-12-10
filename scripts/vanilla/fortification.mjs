import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { testPredicate } from "../lib/roll-options.mjs";
import { DamageBus } from "../lib/damage-bus.mjs";

/**
 * A critical hit turned aside by a flat check (1.8.0). The *fortification* rune: "Each time you're critically hit while
 * wearing the etched armor, attempt a DC 17 flat check. On a success, it becomes a normal hit" (*greater*: DC 14).
 * *Perfect Fortification*: "attempt a DC 13 flat check … this doesn't stack with the fortification rune — use only the
 * better DC." pf2e rolls neither.
 *
 * Before a critical hit's damage lands, the lowest DC among the worn armor's fortification runes and every item's
 * authored `fortification: { dc, predicate }` is rolled once; on a success the damage lands as a hit — the doubled
 * damage halved (a ruling: a critical's extra dice are halved with the rest).
 */
export const RUNE_DCS = { fortification: 17, greaterFortification: 14 };

/** The lowest DC among those offered, or null. Pure. */
export function bestFortificationDC(dcs) {
    const list = (dcs ?? []).map(Number).filter((dc) => Number.isFinite(dc) && dc > 0);
    return list.length ? Math.min(...list) : null;
}

/** pf2e's `{actor|path}` placeholders in a predicate, filled from the actor. */
function resolved(predicate, actor) {
    return JSON.parse(JSON.stringify(predicate ?? []).replace(/\{actor\|([^}]+)\}/g, (_whole, path) => String(foundry.utils.getProperty(actor, path) ?? "")));
}

function dcsFor(actor) {
    const options = new Set(actor.getRollOptions?.() ?? []);
    const armor = actor.wornArmor;
    const runes = (armor?.system?.runes?.property ?? []).map((rune) => RUNE_DCS[rune]).filter(Boolean);
    const authored = (actor.items ?? []).map((item) => configOf(item, "fortification")).filter((spec) => spec && testPredicate(resolved(spec.predicate, actor), options)).map((spec) => spec.dc);
    return [...runes, ...authored];
}

export const Fortification = {
    register() {
        DamageBus.before("a critical hit turned by fortification", 5, (actor, params) => {
            const critical = params?.outcome === "criticalSuccess" || params?.damage?.options?.degreeOfSuccess === 3;
            if (!critical || !actor || typeof params.damage?.alter !== "function") return;
            const dc = bestFortificationDC(dcsFor(actor));
            if (!dc) return;
            // A stage runs synchronously, and `evaluateSync` rolls no real dice: the d20 is drawn as Foundry's own dice draw it.
            const result = Math.max(1, Math.ceil((1 - CONFIG.Dice.randomUniform()) * 20));
            const die = new foundry.dice.terms.Die({ number: 1, faces: 20, results: [{ result, active: true }] });
            die._evaluated = true;
            const roll = Roll.fromTerms([die]);
            const turned = roll.total >= dc;
            roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: t(turned ? "Fortification.Turned" : "Fortification.Held", { actor: actor.name, dc }) });
            if (turned) params.damage = params.damage.alter(0.5, 0);
        });
    },
};
