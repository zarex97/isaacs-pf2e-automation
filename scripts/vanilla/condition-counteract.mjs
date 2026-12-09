import { ConditionGate } from "../lib/condition-gate.mjs";
import { configOf } from "../lib/config-of.mjs";
import { degreeOf } from "../lib/degree.mjs";
import { standardDC } from "../lib/level-dc.mjs";
import { t } from "../i18n.mjs";

/**
 * A condition that has to counteract its holder first. *Visual Fidelity*: "If an effect would give you the Blinded
 * condition, the effect must attempt a counteract check against your class DC, with your counteract rank equaling half
 * your level, rounded up. On a failed counteract check, you aren't blinded".
 *
 * `conditionCounteract`: `{ conditions, dc, rank }` on an item its holder carries — `dc: "class"` or a number, `rank:
 * "half-level-up"` or a number. A condition-gate stage (1.8.0): the effect rolls a d20 plus its counteract modifier,
 * and the condition lands only if that counteracts the holder. What the effect counteracts with comes from where it came
 * from — a spell's spellcasting and rank, a creature's best DC and half its level — and is asked of the user when the
 * gate is told nothing (a condition set from the token HUD).
 */

/** How far above its own rank a counteract reaches, by degree: pf2e's counteract table. */
const REACH = { criticalSuccess: 3, success: 1, failure: -1, criticalFailure: -Infinity };

/** Whether an effect of `effectRank` that rolled `outcome` counteracts a holder of `holderRank`. */
export function counteractsHolder({ outcome, effectRank, holderRank }) {
    const reach = REACH[outcome] ?? -Infinity;
    return Number(holderRank) <= Number(effectRank) + reach;
}

/** The holder's side: the DC and the rank, from a spec. */
export function holderSide(actor, spec) {
    const dc = spec?.dc === "class" ? Number(actor?.classDC?.dc?.value) || null : Number(spec?.dc) || null;
    const level = Number(actor?.level) || 0;
    const rank = spec?.rank === "half-level-up" ? Math.max(1, Math.ceil(level / 2)) : Number(spec?.rank) || null;
    return { dc, rank };
}

/**
 * The effect's side: its counteract modifier and rank, from what gave the condition. A spell counteracts with its
 * caster's spellcasting and its own rank; anything else a creature does, with that creature's best DC less 10 (its class
 * DC, a spell DC, or else the standard DC for its level) and half its level, rounded up. Null when nothing is known.
 */
export function effectSide(origin) {
    const item = origin?.item ?? null;
    const actor = origin?.actor ?? item?.actor ?? null;
    if (item?.type === "spell") {
        const modifier = Number(item.spellcasting?.statistic?.check?.mod);
        const rank = Number(item.rank) || 1;
        if (Number.isFinite(modifier)) return { modifier, rank, from: item.name };
    }
    if (!actor) return null;
    const level = Number(actor.level) || 0;
    const dcs = [Number(actor.classDC?.dc?.value), ...[...(actor.spellcasting?.contents ?? actor.spellcasting ?? [])].map((entry) => Number(entry?.statistic?.dc?.value))]
        .filter((dc) => Number.isFinite(dc) && dc > 0);
    const best = dcs.length ? Math.max(...dcs) : standardDC(level);
    return { modifier: best - 10, rank: Math.max(1, Math.ceil(level / 2)), from: item?.name ?? actor.name };
}

/** Asked of the user when the gate knows nothing of the effect. A closed dialog lets the condition land unasked. */
async function askEffectSide(actor, slug) {
    const data = await foundry.applications.api.DialogV2.input({
        window: { title: t("ConditionCounteract.Title", { slug }) },
        content: `<p>${t("ConditionCounteract.Ask", { actor: actor.name, slug })}</p>`
            + `<div class="form-group"><label>${t("ConditionCounteract.Modifier")}</label><input type="number" name="modifier" value="0"></div>`
            + `<div class="form-group"><label>${t("ConditionCounteract.Rank")}</label><input type="number" name="rank" value="1" min="0"></div>`,
        rejectClose: false,
    });
    if (!data) return null;
    return { modifier: Number(data.modifier) || 0, rank: Number(data.rank) || 0, from: t("ConditionCounteract.Unknown") };
}

/** The stage: falsy when the effect fails to counteract the holder. */
export async function conditionCounteract(actor, { slug, origin }) {
    for (const item of actor?.items ?? []) {
        const spec = configOf(item, "conditionCounteract");
        if (!spec || !(spec.conditions ?? []).includes(slug)) continue;
        const holder = holderSide(actor, spec);
        if (!holder.dc || !holder.rank) continue;
        const effect = effectSide(origin) ?? (await askEffectSide(actor, slug));
        if (!effect) return true;
        const roll = await new Roll(`1d20 + ${effect.modifier}`).evaluate();
        const dieValue = roll.dice[0]?.total ?? null;
        const degree = degreeOf({ dieValue, total: roll.total, dc: holder.dc }).key;
        const lands = counteractsHolder({ outcome: degree, effectRank: effect.rank, holderRank: holder.rank });
        await roll.toMessage({
            speaker: ChatMessage.getSpeaker({ actor }),
            flavor: t(lands ? "ConditionCounteract.Lands" : "ConditionCounteract.Fails", {
                item: item.name, from: effect.from, slug, dc: holder.dc, rank: effect.rank, holderRank: holder.rank,
                outcome: t(`ConditionCounteract.Degree.${degree}`),
            }),
        });
        if (!lands) return false;
    }
    return true;
}

export const ConditionCounteract = {
    register() {
        ConditionGate.before("a condition that must counteract its holder", 50, conditionCounteract);
    },
};
