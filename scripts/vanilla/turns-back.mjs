import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { RiderExtensions } from "../riders/extensions.mjs";
import { askOwner, reactionSpent, spendReaction } from "./would-take-damage.mjs";
import { looksAbleToReact } from "../riders/reactions.mjs";

/**
 * A reaction that turns an effect back on its source (`turnsBack`, 1.9.0). *Fight with Fear* (from *Mind of Menace*):
 * "Trigger A creature that you can see uses a mental effect against you. Effect The triggering creature must attempt a
 * Will save … Failure The creature is frightened 2, and you gain a +2 status bonus to your saving throw or other defense
 * against the triggering mental effect. Critical Failure The creature is frightened 2, and you're unaffected." And of the
 * spell: "once you use the reaction, the spell ends".
 *
 * `turnsBack: { trait, save, condition: { slug, value }, bonus, endsSource }` on the reaction. Before a spell or an
 * action with `trait` is used, each of its targets that holds such a reaction, sees the user and has its reaction is
 * asked; taken, the reaction is spent and posted, and the user rolls `save` against the holder's spell DC: a failure
 * gives the user `condition` and the holder a `bonus` status bonus to its saves and AC against that item for the round;
 * a critical failure gives the condition and drops the holder from the targets. With `endsSource`, the effect that
 * granted the reaction ends.
 *
 * And the contingency trait: "You can have only one spell with the contingency trait … active at a time … the newer
 * casting supersedes the older." Casting one ends the caster's effects from any other.
 */

function sees(observer, user) {
    const a = observer?.getActiveTokens?.(true, false)?.[0];
    const b = user?.getActiveTokens?.(true, false)?.[0];
    if (!a || !b || a.document.parent !== b.document.parent) return false;
    if (observer.hasCondition?.("blinded") || user.hasCondition?.("invisible")) return false;
    return !CONFIG.Canvas.polygonBackends?.sight?.testCollision?.(a.center, b.center, { type: "sight", mode: "any" });
}

const DEGREES = ["criticalFailure", "failure", "success", "criticalSuccess"];

/** The holder's reaction for this item, or null. Pure over the items. */
export function turnsBackFor(items, traits) {
    return [...(items ?? [])].find((own) => {
        const spec = configOf(own, "turnsBack");
        return spec && traits.includes(spec.trait ?? "mental");
    }) ?? null;
}

async function answer(holder, reaction, item, user) {
    const spec = configOf(reaction, "turnsBack");
    const taken = await askOwner(holder, {
        actorName: holder.name, itemName: reaction.name, choices: ["take"],
        labels: { take: t("TurnsBack.Take", { name: reaction.name }) }, declineLabel: t("TurnsBack.Decline"),
        question: t("TurnsBack.Question", { user: user.name, item: item.name, name: reaction.name }),
    });
    if (taken !== "take") return null;
    await spendReaction(holder);
    await reaction.toMessage?.();
    const dc = RiderExtensions.statistic(holder, "spellcasting")?.dc?.value ?? holder.classDC?.dc?.value ?? 10;
    const roll = await user.saves?.[spec.save ?? "will"]?.roll({ dc: { value: dc }, skipDialog: true, label: t("TurnsBack.Save", { name: reaction.name }), extraRollOptions: ["turns-back"] });
    const degree = DEGREES[roll?.degreeOfSuccess ?? 2];
    const condition = spec.condition ?? { slug: "frightened", value: 2 };
    if (degree === "failure" || degree === "criticalFailure") await user.increaseCondition?.(condition.slug, { value: Number(condition.value) || 1 });
    if (degree === "failure") {
        const bonus = Number(spec.bonus) || 2;
        const label = t("TurnsBack.Bonus", { name: reaction.name, item: item.name });
        await holder.createEmbeddedDocuments("Item", [{
            type: "effect", name: label, img: reaction.img ?? "icons/svg/shield.svg",
            system: { duration: { value: 1, unit: "rounds", expiry: "turn-start", sustained: false }, tokenIcon: { show: true },
                rules: ["saving-throw", "ac"].map((selector) => ({ key: "FlatModifier", selector, type: "status", value: bonus, label, predicate: [`item:slug:${item.slug}`] })) },
        }]);
    }
    if (spec.endsSource) {
        const source = holder.items.get(reaction.flags?.pf2e?.grantedBy?.id ?? "");
        if (source) await source.delete();
    }
    return degree;
}

export const TurnsBack = {
    register() {
        // After area targeting (10), so the targets are those the user confirmed.
        CastPipeline.before("a mental effect turned back", 12, async (item) => {
            const user = item?.actor;
            const traits = item?.system?.traits?.value ?? [];
            if (!user || !traits.length) return true;
            for (const token of [...(game.user?.targets ?? [])]) {
                const holder = token.actor;
                if (!holder || holder === user) continue;
                const reaction = turnsBackFor(holder.items, traits);
                if (!reaction || reactionSpent(holder) || !looksAbleToReact(holder) || !sees(holder, user)) continue;
                const degree = await answer(holder, reaction, item, user);
                // "You're unaffected by the triggering mental effect."
                if (degree === "criticalFailure") token.setTarget(false, { releaseOthers: false });
            }
            return true;
        }, { doors: ["spell", "action", "feat"] });

        // One contingency at a time: a new one ends the caster's effects from any other.
        CastPipeline.before("one contingency at a time", 55, async (spell) => {
            const caster = spell?.actor;
            if (!caster || !(spell.system?.traits?.value ?? []).includes("contingency")) return true;
            const id = (spell.original ?? spell).id;
            const older = caster.itemTypes.effect.filter((effect) => {
                const uuid = effect.system?.context?.origin?.item;
                let origin = null;
                try { origin = uuid ? fromUuidSync(uuid) : null; } catch { origin = null; }
                return origin && origin.id !== id && (origin.system?.traits?.value ?? []).includes("contingency")
                    || (origin && origin.id === id);
            });
            if (older.length) {
                await caster.deleteEmbeddedDocuments("Item", older.map((effect) => effect.id));
                await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: caster }), content: `<p>${t("TurnsBack.Superseded", { actor: caster.name, names: older.map((e) => e.name).join(", ") })}</p>` });
            }
            return true;
        });
    },
};
