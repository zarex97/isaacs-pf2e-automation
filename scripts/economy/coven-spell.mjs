import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { askOwner, reactionSpent, spendReaction } from "../vanilla/would-take-damage.mjs";
import { looksAbleToReact } from "../riders/reactions.mjs";
import { SPELLSHAPE, armedShape, fitsShape, spellFacts } from "./spellshape.mjs";

/**
 * A spell linked to the witch's magic (`covenSpell`, 1.9.0). *Coven Spell*: "Trigger An ally within 30 feet Casts a Spell.
 * … linking your magic to empower their spell in one of two ways. If their spell deals damage and doesn't have a duration,
 * you grant that spell a status bonus to damage equal to its rank. If their spell doesn't have a spellshape effect applied
 * to it, apply the effects of any one spellshape feat you know to the spell. The spellshape feat must be one that can be
 * applied to the triggering spell, and you must be able to use it."
 *
 * `covenSpell: { within }` on the reaction. Before an ally's spell resolves — after its own spellshape, before it is
 * aimed — each holder within `within` feet with a reaction is asked: the damage bonus (offered for a damaging spell with
 * no duration) or one of the holder's spellshape items (offered when the ally's spell takes no shape already, the shape
 * fits it and has a use left). Taken, the reaction is spent and posted; the bonus is an effect on the ally for that spell,
 * the shape is the ally's spell's, its use spent.
 */

const allies = (a, b) => a !== b && (typeof a?.isAllyOf === "function" ? a.isAllyOf(b) : a?.alliance && a.alliance === b?.alliance);

async function stage(spell, options) {
    const caster = spell?.actor;
    const own = caster?.getActiveTokens?.(true, false)?.[0];
    if (!own || spell.type !== "spell") return true;
    const shaped = !!options?.[SPELLSHAPE] || !!armedShape(caster);
    const rank = Number(options?.rank) || Number(spell.rank) || 1;
    const damaging = Object.keys(spell.system?.damage ?? {}).length > 0;
    const lasting = !!String(spell.system?.duration?.value ?? "").trim();
    for (const token of own.document.parent.tokens) {
        const holder = token.actor;
        const feat = holder?.items?.find?.((item) => configOf(item, "covenSpell"));
        if (!feat || !allies(holder, caster) || reactionSpent(holder) || !looksAbleToReact(holder)) continue;
        if (!token.object || own.distanceTo(token.object) > (Number(configOf(feat, "covenSpell")?.within) || 30)) continue;
        const shapes = shaped ? [] : holder.items.filter((item) => {
            const spec = configOf(item, "spellshape");
            if (!spec) return false;
            const frequency = item.system?.frequency;
            if (frequency?.max && !(Number(frequency.value) > 0)) return false;
            return fitsShape(spec.requiresSpell, spellFacts(caster, spell, options));
        });
        const choices = [...(damaging && !lasting ? ["damage"] : []), ...shapes.map((s) => s.id)];
        if (!choices.length) continue;
        const labels = { damage: t("CovenSpell.Damage", { rank }), ...Object.fromEntries(shapes.map((s) => [s.id, s.name])) };
        const answer = await askOwner(holder, { actorName: holder.name, itemName: feat.name, choices, labels, declineLabel: t("CovenSpell.Decline"), question: t("CovenSpell.Question", { ally: caster.name, spell: spell.name }) });
        if (!answer || !choices.includes(answer)) continue;
        await spendReaction(holder);
        await feat.toMessage?.();
        if (answer === "damage") {
            await caster.createEmbeddedDocuments("Item", [{
                type: "effect", name: t("CovenSpell.Effect", { name: feat.name, spell: spell.name }), img: feat.img,
                system: { duration: { value: 1, unit: "rounds", expiry: "turn-end", sustained: false }, tokenIcon: { show: true },
                    rules: [{ key: "FlatModifier", selector: "spell-damage", type: "status", value: rank, label: feat.name, predicate: [`item:id:${(spell.original ?? spell).id}`] }] },
            }]);
        } else {
            const shape = holder.items.get(answer);
            if (options) options[SPELLSHAPE] = { ...(options[SPELLSHAPE] ?? {}), ...configOf(shape, "spellshape") };
            if (shape?.system?.frequency?.max) await shape.update({ "system.frequency.value": Math.max(0, Number(shape.system.frequency.value) - 1) });
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: holder }), content: `<p>${t("CovenSpell.Shaped", { holder: holder.name, shape: shape?.name ?? "", spell: spell.name })}</p>` });
        }
        return true;
    }
    return true;
}

export const CovenSpell = {
    register() {
        CastPipeline.before("an ally's spell linked to a witch's", 2, stage);
    },
};
