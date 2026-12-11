import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { isAbilityUse } from "./data.mjs";

/**
 * Harm turned back on its doer (1.9.0). *Needle of Vengeance*: "Name yourself or one of your allies. The target takes 2
 * mental damage any time it uses a hostile action against the named creature, with a basic Will save." A rider effect
 * with `vengeance: { mark, perRank, statistic, damageType }` keeps the caster's DC and rank: whenever its holder attacks,
 * or aims a spell or action that is not healing, at a creature carrying the caster's `mark` effect, the holder rolls a
 * basic save against `perRank` × rank damage, by itself.
 */
export const FLAG = "vengeance";
const DEGREES = ["criticalFailure", "failure", "success", "criticalSuccess"];

/** A basic save's damage by degree. Pure. */
export function basicDamage(amount, degree) {
    return { criticalFailure: amount * 2, failure: amount, success: Math.floor(amount / 2), criticalSuccess: 0 }[degree] ?? 0;
}

/** Is this message a hostile act by its actor at its target? Pure over what it reads. */
export function isHostile({ type = null, ability = false, traits = [] } = {}) {
    if (["attack-roll", "spell-attack-roll"].includes(type)) return true;
    return ability && !traits.includes("healing");
}

const isGM = () => game.users?.activeGM?.id === game.user?.id;

export const Vengeance = {
    registerHooks() {
        Hooks.on("createChatMessage", async (message) => {
            if (!isGM()) return;
            const actor = message.actor;
            const effects = (actor?.itemTypes?.effect ?? []).filter((e) => e.flags?.[LIB_ID]?.[FLAG]);
            if (!effects.length) return;
            const context = message.flags?.pf2e?.context ?? {};
            const target = message.target?.actor ?? (context.target?.actor ? fromUuidSync(context.target.actor) : null)
                ?? [...game.user.targets][0]?.actor ?? null;
            if (!target || target === actor) return;
            const hostile = isHostile({ type: context.type ?? null, ability: isAbilityUse(message), traits: message.item?.system?.traits?.value ?? [] });
            if (!hostile) return;
            for (const effect of effects) {
                const spec = effect.flags[LIB_ID][FLAG];
                const named = target.itemTypes?.effect?.some((e) => e.slug === spec.mark && (!spec.casterUuid || e.flags?.[LIB_ID]?.markedBy === spec.casterUuid || e.origin?.uuid === spec.casterUuid));
                if (!named) continue;
                const statistic = actor.getStatistic?.(spec.statistic ?? "will");
                const roll = await statistic?.roll({ dc: { value: spec.dc }, skipDialog: true, label: effect.name, extraRollOptions: ["damaging-effect"] });
                const degree = DEGREES[roll?.degreeOfSuccess ?? -1];
                const amount = basicDamage((Number(spec.perRank) || 2) * (Number(spec.rank) || 1), degree);
                if (amount <= 0) continue;
                const DamageRoll = CONFIG.Dice.rolls.find((r) => r.name === "DamageRoll");
                const damage = await new DamageRoll(`${amount}[${spec.damageType ?? "mental"}]`).evaluate();
                await damage.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: t("Vengeance.Flavor", { name: effect.name, actor: actor.name, target: target.name }) });
                await actor.applyDamage({ damage, token: actor.getActiveTokens(true, true)[0] });
            }
        });
    },
};
