import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { isAbilityUse } from "./data.mjs";
import { roundFor } from "./sustain.mjs";

/**
 * One of a creature's abilities made to hurt it (1.9.0). *Unravel Knowledge*: "Choose a single action, activity, or spell you
 * know the target can use … Failure The first time they use the chosen ability each round, they take 3d8 mental damage …
 * 3d4 mental damage instead if you choose a basic action … or a skill action that can be used untrained … Critical Failure As
 * failure, and the target takes a –2 status penalty to any check or DC for the ability the first time they use it each
 * round."
 *
 * A rider effect with `unravel: { dice, basicDice, critical }`: as it is made the caster picks one of the holder's
 * abilities — its Strikes as "Strike", its actions and spells, and the basic and untrained skill actions — kept on it. The
 * holder's first use of that ability each round deals it `dice` mental (`basicDice` for a basic one), grown by the cast's
 * rank; with `critical`, that first use's check takes −2 status.
 */
export const FLAG = "unravel";
export const BASIC = ["strike", "stride", "step", "raise-a-shield", "interact", "seek", "escape", "grapple", "trip", "shove", "disarm",
    "demoralize", "hide", "sneak", "feint", "create-a-diversion", "lie", "balance", "tumble-through", "climb", "swim", "high-jump",
    "long-jump", "force-open", "request", "sense-motive", "recall-knowledge", "take-cover", "aid", "point-out"];

/** The ability a message is a use of: `strike`, an item's slug, or a check's `action:` slug. Pure over what it reads. */
export function abilityOfUse({ type = null, itemSlug = null, options = [], ability = false } = {}) {
    if (type === "attack-roll") return "strike";
    const action = (options ?? []).find((option) => /^action:[a-z-]+$/.test(option));
    if (action) return action.slice(7);
    return ability ? itemSlug : null;
}

/** The dice a use deals at `steps` above the spell's base rank. Pure. */
export function unravelDice(spec, basic, steps) {
    const base = basic ? spec.basicDice ?? "3d4" : spec.dice ?? "3d8";
    const match = /^(\d+)d(\d+)$/.exec(base);
    return match ? `${Number(match[1]) + steps}d${match[2]}` : base;
}

async function pickAbility(caster, holder) {
    const own = [
        ...(holder.system?.actions?.length ? [{ slug: "strike", name: game.i18n.localize("PF2E.WeaponStrikeLabel") }] : []),
        ...holder.items.filter((i) => ["action", "spell"].includes(i.type) && i.slug).map((i) => ({ slug: i.slug, name: i.name })),
    ];
    const basics = BASIC.filter((slug) => !own.some((o) => o.slug === slug)).map((slug) => ({ slug, name: game.pf2e?.actions?.get?.(slug) ? game.i18n.localize(game.pf2e.actions.get(slug).name) : slug }));
    const options = [...own, ...basics];
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: t("Unravel.Title", { target: holder.name }) },
        content: `<p>${t("Unravel.Ask", { target: holder.name })}</p><select name="ability">${options.map((o) => `<option value="${o.slug}">${o.name}</option>`).join("")}</select>`,
        ok: { callback: (_event, button) => button.form.elements.ability.value },
        rejectClose: false,
    });
    return options.find((o) => o.slug === picked) ?? null;
}

const isGM = () => game.users?.activeGM?.id === game.user?.id;
const effectsOn = (actor) => (actor?.itemTypes?.effect ?? []).filter((e) => e.flags?.[LIB_ID]?.[FLAG]?.ability);

export const Unravel = {
    /** Called as the rider effect is created: the ability, chosen now. */
    async choose(effect, caster) {
        const picked = await pickAbility(caster, effect.parent);
        if (!picked) return;
        await effect.setFlag(LIB_ID, FLAG, { ...effect.flags[LIB_ID][FLAG], ability: picked.slug, abilityName: picked.name, basic: BASIC.includes(picked.slug) });
        await effect.update({ name: `${effect.name} (${picked.name})` });
    },
    register() {
        // The critical failure's −2: the first use's check this round.
        CheckPipeline.before("an unravelled ability's first use", 33, (check, context) => {
            const actor = context?.actor ?? context?.origin?.actor;
            const used = abilityOfUse({ type: context?.type, itemSlug: context?.item?.slug ?? null, options: [...(context?.options ?? [])] });
            if (!actor || !used || typeof check?.push !== "function") return;
            const round = roundFor(actor);
            for (const effect of effectsOn(actor)) {
                const spec = effect.flags[LIB_ID][FLAG];
                if (!spec.critical || spec.ability !== used || spec.lastRound === round) continue;
                check.push(new game.pf2e.Modifier({ slug: "unravel-knowledge", label: effect.name, modifier: -2, type: "status" }));
            }
        });
    },
    registerHooks() {
        Hooks.on("createChatMessage", async (message) => {
            if (!isGM()) return;
            const actor = message.actor;
            const effects = effectsOn(actor);
            if (!effects.length) return;
            const context = message.flags?.pf2e?.context ?? {};
            const used = abilityOfUse({ type: context.type ?? null, itemSlug: message.item?.slug ?? null, options: context.options ?? [], ability: isAbilityUse(message) });
            if (!used) return;
            const round = roundFor(actor);
            for (const effect of effects) {
                const spec = effect.flags[LIB_ID][FLAG];
                if (spec.ability !== used || spec.lastRound === round) continue;
                await effect.setFlag(LIB_ID, FLAG, { ...spec, lastRound: round });
                const DamageRoll = CONFIG.Dice.rolls.find((r) => r.name === "DamageRoll");
                const damage = await new DamageRoll(`${unravelDice(spec, spec.basic, Number(spec.steps) || 0)}[mental]`).evaluate();
                await damage.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: t("Unravel.Hurts", { name: effect.name, actor: actor.name }) });
                await actor.applyDamage({ damage, token: actor.getActiveTokens(true, true)[0] });
            }
        });
    },
};
