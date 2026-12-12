import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { isAbilityUse } from "./data.mjs";

/**
 * A pact offered and kept or broken (1.9.0). *Pact Broker*: "If the target accepts and doesn't take hostile actions against
 * you and your allies during the hex's duration, you take a –1 status penalty to Deception checks to Lie to them. If they
 * refuse and take a hostile action against you or an ally during the hex's duration, they must first attempt a Will save. If
 * they accepted the offer and then take a hostile action … treat the result as one category worse. Regardless of the
 * outcome, the target is then temporarily immune for 1 minute. Failure The target takes 2d4 mental damage and a –1 status
 * penalty to attack and damage rolls against you and your allies for the hex's duration. Critical Failure … the penalty is –2."
 *
 * A rider effect with `pact: { accepted, dice, perStep, immunity }` keeps the caster's DC and rank. Its holder's first
 * attack at one of its enemies (the caster's side) rolls the save first, and a hostile spell or action aimed at one rolls it
 * after; the failure's damage, the penalty on the effect itself — `target:enemy` attack and damage rolls — and a 1-minute
 * `immunity` effect follow. While it is accepted and unbroken, the caster's Lie to the holder takes −1.
 */
export const FLAG = "pact";
const DEGREES = ["criticalFailure", "failure", "success", "criticalSuccess"];

/** The degree a save counts as: one step worse when the pact was accepted. Pure. */
export function pactDegree(degree, accepted) {
    const index = DEGREES.indexOf(degree);
    return accepted && index > 0 ? DEGREES[index - 1] : degree;
}

const pactsOf = (actor) => (actor?.itemTypes?.effect ?? []).filter((e) => e.flags?.[LIB_ID]?.[FLAG] && !e.flags[LIB_ID][FLAG].resolved);
const isGM = () => game.users?.activeGM?.id === game.user?.id;

async function resolve(actor, effect) {
    const spec = effect.flags[LIB_ID][FLAG];
    await effect.setFlag(LIB_ID, FLAG, { ...spec, resolved: true });
    const roll = await actor.getStatistic?.("will")?.roll({ dc: { value: spec.dc }, skipDialog: true, label: effect.name });
    const degree = pactDegree(DEGREES[roll?.degreeOfSuccess ?? -1], spec.accepted);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("Pact.Result", { actor: actor.name, degree: game.i18n.localize(`PF2E.Check.Result.Degree.Check.${degree}`) })}</p>` });
    if (degree === "failure" || degree === "criticalFailure") {
        const dice = /^(\d+)d(\d+)$/.exec(spec.dice ?? "2d4");
        const formula = dice ? `${Number(dice[1]) + (Number(spec.steps) || 0)}d${dice[2]}` : spec.dice;
        const DamageRoll = CONFIG.Dice.rolls.find((r) => r.name === "DamageRoll");
        const damage = await new DamageRoll(`${formula}[mental]`).evaluate();
        await damage.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: effect.name });
        await actor.applyDamage({ damage, token: actor.getActiveTokens(true, true)[0] });
        const value = degree === "criticalFailure" ? -2 : -1;
        await effect.update({ "system.rules": [...(effect._source.system.rules ?? []),
            { key: "FlatModifier", selector: ["attack-roll", "damage"], type: "status", value, slug: "pact-broker", predicate: ["target:enemy"] }] });
    }
    await actor.createEmbeddedDocuments("Item", [{
        type: "effect", name: t("Pact.Immune"), img: effect.img,
        system: { slug: spec.immunity ?? "pact-broker-immunity", duration: { value: 1, unit: "minutes", expiry: "turn-start", sustained: false }, rules: [] },
    }]);
}

export const Pact = {
    register() {
        // The holder's first attack at the caster's side rolls the save first.
        CheckPipeline.gate("a pact broken by an attack", 29, async (_check, context) => {
            if (!isGM() || context?.type !== "attack-roll") return true;
            const actor = context.actor ?? context.origin?.actor;
            const options = context.options instanceof Set ? [...context.options] : context.options ?? [];
            if (!actor || !options.includes("target:enemy")) return true;
            for (const effect of pactsOf(actor)) await resolve(actor, effect);
            return true;
        });
        // The caster's Lie to a creature keeping the pact.
        CheckPipeline.before("a Lie to a creature keeping the pact", 34, (check, context) => {
            const options = context?.options instanceof Set ? [...context.options] : context?.options ?? [];
            if (!options.includes("action:lie") || typeof check?.push !== "function") return;
            const caster = context.actor;
            const target = context.target?.actor ?? [...game.user.targets][0]?.actor;
            const kept = pactsOf(target).some((e) => e.flags[LIB_ID][FLAG].accepted && e.flags[LIB_ID][FLAG].casterUuid === caster?.uuid);
            if (kept) check.push(new game.pf2e.Modifier({ slug: "pact-broker", label: t("Pact.Lie"), modifier: -1, type: "status" }));
        });
    },
    registerHooks() {
        // A hostile spell or action aimed at the caster's side rolls it after.
        Hooks.on("createChatMessage", async (message) => {
            if (!isGM() || !isAbilityUse(message)) return;
            const actor = message.actor;
            const pacts = pactsOf(actor);
            if (!pacts.length || (message.item?.system?.traits?.value ?? []).includes("healing")) return;
            const target = message.target?.actor ?? null;
            if (!target || target === actor || !actor.isEnemyOf?.(target)) return;
            for (const effect of pacts) await resolve(actor, effect);
        });
    },
};
