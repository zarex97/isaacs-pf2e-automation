import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { roundFor } from "./sustain.mjs";

/**
 * Hurt for drawing nearer (1.9.0). *Murmuration*: "warning it to keep away from a creature you designate that's within 30
 * feet of you … Once per round, if the target moves closer to the designated creature, it must attempt a Will save or take
 * (@item.rank)d4 piercing or sonic damage. Critical Success unaffected. Success half damage. Failure full damage. Critical
 * Failure (@item.rank)d4 sonic and (@item.rank)d4 piercing, and if it attempts an attack roll or hostile skill check this
 * round, it takes a –2 status penalty to the roll."
 *
 * A rider effect with `approach: { mark, die, damageType, critTypes, critPenalty }` keeps the caster's DC and rank; the
 * caster's `mark` effect (set with `markedBy`) names the designated creature. The holder's first move each round that ends
 * nearer that creature rolls its Will by itself: rank × `die` of `damageType`, halved on a success; on a critical failure
 * one roll of each `critTypes` and −`critPenalty` status to its attack rolls and hostile skill checks until its next turn.
 */
export const FLAG = "approach";
const DEGREES = ["criticalFailure", "failure", "success", "criticalSuccess"];

/** The damage parts a degree deals. Pure. */
export function approachDamage(spec, rank, degree) {
    const dice = `${Math.max(1, Number(rank) || 1)}${spec.die ?? "d4"}`;
    if (degree === "criticalFailure") return (spec.critTypes ?? ["sonic", "piercing"]).map((type) => `(${dice})[${type}]`);
    if (degree === "failure") return [`(${dice})[${spec.damageType ?? "piercing"}]`];
    if (degree === "success") return [`(floor((${dice})/2))[${spec.damageType ?? "piercing"}]`];
    return [];
}

const isGM = () => game.users?.activeGM?.id === game.user?.id;
const startOf = new Map();
const centre = (doc, x = doc._source.x, y = doc._source.y) => ({ x: x + (doc.width * canvas.grid.size) / 2, y: y + (doc.height * canvas.grid.size) / 2 });

function markedFor(spec) {
    for (const token of canvas.tokens?.placeables ?? []) {
        const marked = token.actor?.itemTypes?.effect?.some((e) => e.slug === spec.mark && e.flags?.[LIB_ID]?.markedBy === spec.casterUuid);
        if (marked) return token.document;
    }
    return null;
}

async function resolve(actor, effect, spec) {
    const roll = await actor.getStatistic?.("will")?.roll({ dc: { value: spec.dc }, skipDialog: true, label: effect.name });
    const degree = DEGREES[roll?.degreeOfSuccess ?? -1];
    const parts = approachDamage(spec, spec.rank, degree);
    if (parts.length) {
        const DamageRoll = CONFIG.Dice.rolls.find((r) => r.name === "DamageRoll");
        const damage = await new DamageRoll(`{${parts.join(",")}}`).evaluate();
        await damage.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: t("Approach.Flavor", { name: effect.name, actor: actor.name }) });
        await actor.applyDamage({ damage, token: actor.getActiveTokens(true, true)[0] });
    }
    if (degree === "criticalFailure" && spec.critPenalty) {
        const value = -Math.abs(Number(spec.critPenalty));
        await actor.createEmbeddedDocuments("Item", [{
            type: "effect", name: t("Approach.Shaken", { name: effect.name }), img: effect.img,
            system: { slug: `${effect.slug}-shaken`, duration: { value: 1, unit: "rounds", expiry: "turn-start", sustained: false }, rules: [
                { key: "FlatModifier", selector: "attack-roll", type: "status", value, slug: effect.slug },
                { key: "FlatModifier", selector: "skill-check", type: "status", value, slug: effect.slug, predicate: ["target:enemy"] },
            ] },
        }]);
    }
}

export const Approach = {
    registerHooks() {
        Hooks.on("preUpdateToken", (token, changes) => {
            if ("x" in changes || "y" in changes) startOf.set(token.uuid, { x: token._source.x, y: token._source.y });
        });
        Hooks.on("updateToken", async (token, changes) => {
            if (!("x" in changes || "y" in changes)) return;
            const before = startOf.get(token.uuid);
            startOf.delete(token.uuid);
            if (!isGM() || !before) return;
            const actor = token.actor;
            for (const effect of (actor?.itemTypes?.effect ?? []).filter((e) => e.flags?.[LIB_ID]?.[FLAG])) {
                const spec = effect.flags[LIB_ID][FLAG];
                const round = roundFor(actor);
                if (round !== null && spec.lastRound === round) continue;
                const marked = markedFor(spec);
                if (!marked || marked.uuid === token.uuid) continue;
                const there = centre(marked);
                const from = centre(token, before.x, before.y), to = centre(token);
                if (Math.hypot(to.x - there.x, to.y - there.y) >= Math.hypot(from.x - there.x, from.y - there.y)) continue;
                await effect.setFlag(LIB_ID, FLAG, { ...spec, lastRound: round });
                await resolve(actor, effect, spec);
            }
        });
    },
};
