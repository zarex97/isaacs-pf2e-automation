import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { counteracts } from "../riders/tether.mjs";
import { askOwner, reactionSpent, spendReaction } from "../vanilla/would-take-damage.mjs";
import { looksAbleToReact } from "../riders/reactions.mjs";
import { isSubtleCast } from "./subtle.mjs";
import { resistsDisruption } from "./steady.mjs";

/**
 * Counterspell (1.9.0). *Counterspell (prepared)*: "Trigger A creature Casts a Spell that you have prepared. When a foe Casts a
 * Spell and you can see its manifestations, you can use your magic to disrupt it. You expend a prepared spell to counter the
 * triggering creature's casting of that same spell. You lose your spell slot as if you had cast the triggering spell. You
 * then attempt to counteract the triggering spell."
 *
 * `counterspell: "prepared"` on the feat: before any spell is cast, each holder on the scene who is the caster's enemy, sees
 * it, and has the same spell prepared in an unexpended slot is offered the reaction (a subtle cast offers nothing). Taken,
 * the reaction is spent, that slot is expended, and the holder's spellcasting rolls against the caster's spell DC at the
 * slot's rank against the cast's: counteracted, the cast is refused — disrupted, its slot spent all the same.
 */
export const KEY = "counterspell";

/** The prepared slot, unexpended, holding a spell of this slug: `{ entry, key, index, rank }` or null. */
export function preparedSlot(entries, spellOf, slug) {
    for (const entry of entries) {
        for (const [key, slot] of Object.entries(entry.slots ?? {})) {
            const index = (slot?.prepared ?? []).findIndex((p) => p?.id && !p.expended && spellOf(p.id)?.slug === slug);
            if (index >= 0) return { entry: entry.id, key, index, rank: Number(key.slice(4)) || 0 };
        }
    }
    return null;
}

const holds = (actor) => [...(actor?.items ?? [])].some((item) => configOf(item, KEY));

function sees(observer, caster) {
    const a = observer?.getActiveTokens?.(true, false)?.[0];
    const b = caster?.getActiveTokens?.(true, false)?.[0];
    if (!a || !b || a.document.parent !== b.document.parent) return false;
    if (observer.hasCondition?.("blinded") || caster.hasCondition?.("invisible")) return false;
    return !CONFIG.Canvas.polygonBackends?.sight?.testCollision?.(a.center, b.center, { type: "sight", mode: "any" });
}

async function offer(holder, spell, caster, rank) {
    const entries = holder.itemTypes.spellcastingEntry.filter((e) => e.system?.prepared?.value === "prepared")
        .map((e) => ({ id: e.id, slots: e.system?.slots ?? {} }));
    const slot = preparedSlot(entries, (id) => holder.items.get(id), spell.slug);
    if (!slot) return null;
    const answer = await askOwner(holder, {
        actorName: holder.name, itemName: t("Counterspell.Name"), choices: ["take"],
        labels: { take: t("Counterspell.Take", { spell: spell.name }) }, declineLabel: t("Counterspell.Decline"),
        question: t("Counterspell.Question", { caster: caster.name, spell: spell.name }),
    });
    if (answer !== "take") return null;
    await spendReaction(holder);
    const entry = holder.items.get(slot.entry);
    const prepared = foundry.utils.deepClone(entry.system.slots[slot.key].prepared);
    prepared[slot.index] = { ...prepared[slot.index], expended: true };
    await entry.update({ [`system.slots.${slot.key}.prepared`]: prepared });
    const dc = spell.spellcasting?.statistic?.dc?.value ?? 10;
    const roll = await entry.statistic?.roll?.({ dc: { value: dc }, label: t("Counterspell.Check", { spell: spell.name }), extraRollOptions: ["action:counteract", "counterspell"], skipDialog: true });
    const degree = ["criticalFailure", "failure", "success", "criticalSuccess"][roll?.degreeOfSuccess ?? roll?.options?.degreeOfSuccess ?? 0];
    const countered = counteracts(degree, slot.rank, rank);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: holder }), content: `<p>${t(countered ? "Counterspell.Countered" : "Counterspell.Failed", { holder: holder.name, caster: caster.name, spell: spell.name })}</p>` });
    return countered;
}

export const Counterspell = {
    register() {
        CastPipeline.before("a foe's Counterspell", 3, async (spell, options) => {
            const caster = spell?.actor;
            if (!caster || spell.type !== "spell" || isSubtleCast(spell.system?.traits?.value)) return true;
            const rank = Number(options?.rank) || Number(spell.rank) || 1;
            const scene = caster.getActiveTokens?.(true, false)?.[0]?.document?.parent;
            const holders = [...new Set((scene?.tokens ?? []).map((token) => token.actor).filter((a) => a && a !== caster && holds(a)))];
            for (const holder of holders) {
                if (!holder.isEnemyOf?.(caster) || !sees(holder, caster) || !looksAbleToReact(holder) || reactionSpent(holder)) continue;
                const countered = await offer(holder, spell, caster, rank);
                if (countered) return !!(await resistsDisruption(caster, spell));
            }
            return true;
        });
    },
};
