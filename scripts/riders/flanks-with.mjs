import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * Two creatures who flank together wherever they stand.
 *
 * *Pack Attack*: "You and the other target flank any enemy to which you are both adjacent, whether or not you are on
 * opposite sides of the enemy's space." Each creature the cast reached carries an effect with `flanksWith`, the uuids
 * of the others (`apply.mjs`). An attack by one at a creature it and one of them stand adjacent to finds it off-guard —
 * a DC 2 lower, the way every off-guard correction here is made — unless it is off-guard already, pf2e's own flanking
 * included.
 */

const FLAG = "flanksWith";

/** The creatures this one flanks with, by actor uuid. */
export function partnersOf(actor) {
    return (actor?.itemTypes?.effect ?? []).flatMap((e) => e.flags?.[LIB_ID]?.[FLAG] ?? []);
}

/** Do the two flank it: both adjacent, the partner not the target, and it not off-guard already? */
export function flanks({ attackerFeet, partnerFeet, partnerIsTarget, offGuard }) {
    return !partnerIsTarget && !offGuard && attackerFeet <= 5 && partnerFeet <= 5;
}

const placeable = (token) => token?.object ?? token ?? null;

/**
 * A creature that flanks for its allies though it cannot attack (1.9.0). *Familiar of Flowing Script*: "your familiar can
 * provide flanking for you and your allies as though it were able to attack and had a reach of 5 feet … this is a visual
 * effect." pf2e lets only a creature that can attack flank. An effect carrying `flanksFor: { reach, visual }` (in its
 * `config`) makes its holder a flanker: an attack by one of its allies — its master too — at an enemy within `reach` of it,
 * the two on opposite sides of that enemy as pf2e measures them, finds the enemy off-guard (DC 2 lower); with `visual`, not
 * if the enemy is blinded or the holder invisible.
 */
export function helpsFlank({ helperFeet, reach, opposite, blinded, invisible, visual, offGuard }) {
    if (offGuard || !opposite || helperFeet > (Number(reach) || 5)) return false;
    return !(visual && (blinded || invisible));
}

const flankerSpec = (actor) => (actor?.itemTypes?.effect ?? []).map((e) => configOf(e, "flanksFor")).find(Boolean) ?? null;

export const FlanksWith = {
    register() {
        CheckPipeline.before("a creature that flanks for its allies", 38, (_check, context) => {
            if (context?.type !== "attack-roll" || typeof context.dc?.value !== "number") return;
            const attacker = placeable(context.origin?.token ?? context.token);
            const target = placeable(context.target?.token);
            if (!attacker || !target || attacker.actor?.isAllyOf?.(target.actor)) return;
            const options = context.options instanceof Set ? context.options : new Set(context.options ?? []);
            const offGuard = options.has("target:condition:off-guard") || !!target.actor?.hasCondition?.("off-guard");
            const helper = (canvas?.tokens?.placeables ?? []).find((token) => {
                if (token === attacker || token === target || !token.actor) return false;
                const spec = flankerSpec(token.actor);
                if (!spec) return false;
                const ours = token.actor.isAllyOf?.(attacker.actor) || token.actor.system?.master?.id === attacker.actor?.id;
                if (!ours || token.actor.isAllyOf?.(target.actor)) return false;
                const opposite = typeof attacker.onOppositeSides === "function" ? attacker.onOppositeSides(attacker, token, target) : false;
                return helpsFlank({ helperFeet: token.distanceTo(target), reach: spec.reach, opposite, blinded: !!target.actor?.hasCondition?.("blinded"), invisible: !!token.actor?.hasCondition?.("invisible"), visual: spec.visual === true, offGuard });
            });
            if (!helper) return;
            const label = t("FlanksWith.OffGuard", { name: target.name, partner: helper.name });
            return { ...context, dc: { ...context.dc, value: context.dc.value - 2, ...(context.dc.label ? { label: `${context.dc.label} (–2 ${label})` } : {}) } };
        });
        CheckPipeline.before("a pair that flanks wherever it stands", 37, (_check, context) => {
            if (context?.type !== "attack-roll" || typeof context.dc?.value !== "number") return;
            const attacker = placeable(context.origin?.token ?? context.token);
            const target = placeable(context.target?.token);
            const uuids = partnersOf(attacker?.actor);
            // "Any enemy": never a creature on the attacker's own side.
            if (!attacker || !target || uuids.length === 0 || attacker.actor?.isAllyOf?.(target.actor)) return;
            const options = context.options instanceof Set ? context.options : new Set(context.options ?? []);
            const offGuard = options.has("target:condition:off-guard") || !!target.actor?.hasCondition?.("off-guard");
            const partner = (canvas?.tokens?.placeables ?? []).find((token) => uuids.includes(token.actor?.uuid) && flanks({
                attackerFeet: attacker.distanceTo(target),
                partnerFeet: token.distanceTo(target),
                partnerIsTarget: token.actor === target.actor,
                offGuard,
            }));
            if (!partner) return;
            const label = t("FlanksWith.OffGuard", { name: target.name, partner: partner.name });
            return { ...context, dc: { ...context.dc, value: context.dc.value - 2, ...(context.dc.label ? { label: `${context.dc.label} (–2 ${label})` } : {}) } };
        });
    },
};
