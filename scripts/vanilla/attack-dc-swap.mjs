import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { looksAbleToReact } from "../riders/reactions.mjs";
import { askOwner, reactionSpent, spendReaction } from "./would-take-damage.mjs";

/**
 * A reaction that answers an attack against its holder's AC with another DC (`swapsAttackDc`, 1.8.0).
 *
 * *You Failed to Account For... This!*: "Trigger A creature you can see targets you with an attack against your AC. …
 * the attack roll for the triggering attack targets your Crafting DC instead of your AC. Since you're using your Crafting
 * DC instead of your AC, any penalties to your AC don't apply, but this doesn't remove any conditions or other effects
 * that are causing you such penalties."
 *
 * `swapsAttackDc: { statistic }` on an item its holder owns. Before an attack roll against the holder's AC — a check
 * gate, so before the die — its owner is asked, when the holder can react and sees the attacker. Taken, the attack is
 * judged against that statistic's DC (`crafting`: the Crafting DC), which no AC penalty reaches; the conditions behind
 * those penalties stay, with everything else they do. The reaction is spent and its use posted.
 */

/** Attack against AC? pf2e's Strike and spell attacks name the target's armor class as their DC. */
export function againstAc(dc) {
    const slug = dc?.slug ?? dc?.statistic?.slug;
    return slug === "ac" || slug === "armor";
}

/** Conditions under which the holder cannot see the attacker. */
const UNSEEN = ["invisible", "undetected", "unnoticed", "hidden"];

/** Answers taken at the gate and waiting for their check's stage: target actor uuid → { dc, label }. */
const pending = new Map();

function dcOf(actor, statistic) {
    const stat = actor.getStatistic?.(statistic) ?? actor.skills?.[statistic];
    const value = stat?.dc?.value;
    return Number.isFinite(value) ? { value, label: stat.label ?? statistic } : null;
}

async function gate(_check, context) {
    if (context?.type !== "attack-roll" || !againstAc(context.dc)) return true;
    const target = context.target?.actor;
    const attacker = context.origin?.actor ?? context.actor;
    if (!target || !attacker || target === attacker) return true;
    if (!looksAbleToReact(target) || reactionSpent(target)) return true;
    if (UNSEEN.some((slug) => attacker.hasCondition?.(slug))) return true;
    for (const item of target.items) {
        const spec = configOf(item, "swapsAttackDc");
        if (!spec?.statistic) continue;
        const dc = dcOf(target, spec.statistic);
        if (!dc || dc.value <= 0) continue;
        const answer = await askOwner(target, {
            actorName: target.name,
            itemName: item.name,
            amount: 0,
            choices: ["take"],
            labels: { take: t("AttackDcSwap.Take", { item: item.name, dc: dc.value }) },
            question: t("AttackDcSwap.Question", { actor: target.name, attacker: attacker.name, item: item.name, ac: context.dc.value, dc: dc.value }),
        });
        if (answer !== "take") continue;
        await spendReaction(target);
        pending.set(target.uuid, { ...dc, item: item.name });
        setTimeout(() => void game.pf2e.rollItemMacro(item.uuid), 0);
        break;
    }
    return true;
}

export const AttackDcSwap = {
    register() {
        CheckPipeline.gate("a reaction as an attack is declared", 30, gate);
        CheckPipeline.before("an attack judged against another DC", 38, (_check, context) => {
            const target = context?.target?.actor;
            if (context?.type !== "attack-roll" || !target || !pending.has(target.uuid)) return undefined;
            const swap = pending.get(target.uuid);
            pending.delete(target.uuid);
            const label = t("AttackDcSwap.Label", { item: swap.item, statistic: swap.label });
            return { ...context, dc: { ...context.dc, value: swap.value, label } };
        });
    },
};
