import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { askOwner } from "../vanilla/would-take-damage.mjs";

/**
 * `aidsMaster: { skills, recallKnowledge, skilled }` (1.9.0) — *Partner in Crime*, *Second Opinion*: "your familiar gains 1
 * reaction at the start of its turns, which it can use only to Aid you on a … check (it still has to prepare to help you as
 * normal for the Aid reaction). It automatically succeeds at its check to Aid you with those skills, or automatically
 * critically succeeds if you're a master of the skill in question."
 *
 * The familiar's *Prepare to Aid* (a `masterAction` with `preparesAid`) readies it until the end of the next round. A
 * check of its master's in `skills` — or, with `recallKnowledge`, a Recall Knowledge with a skill its *Skilled* picks chose
 * (`skilled`) — is then put to the master's owner; taken, the familiar's reaction for the round is spent and the check
 * takes the Aid's +1 circumstance bonus, +2 when the master is a master of the skill. The familiar rolls nothing.
 */

const PREPARED = "preparedAid";
const REACTED = "aidReaction";

function roundOf(actor) {
    const combat = game.combats?.find((c) => c.started && c.combatants.some((x) => x.actor === actor || x.actor?.id === actor?.system?.master?.id)) ?? null;
    return combat ? { key: combat.id, round: combat.round } : { key: "time", round: Math.floor(game.time.worldTime / 6) };
}

/** Whether a preparation made at `then` still stands at `now`: the same round or the next. Pure. */
export function stillPrepared(then, now) {
    return !!then && then.key === now.key && now.round >= then.round && now.round <= then.round + 1;
}

/** The skill a check is in, from its domains. */
function skillOf(context) {
    const skills = Object.keys(CONFIG.PF2E?.skills ?? {});
    return (context?.domains ?? []).find((d) => skills.includes(d)) ?? null;
}

/** The skills a familiar's Skilled picks chose. */
function skilledSkills(familiar) {
    return familiar.items.filter((i) => i.slug === "skilled").map((i) => i.flags?.pf2e?.rulesSelections?.skill
        ?? (i.system?.rules ?? []).find((r) => r.key === "ChoiceSet")?.selection).filter(Boolean);
}

/** Whether an `aidsMaster` spec covers a check in `skill`. Pure. */
export function covers(spec, { skill, recallKnowledge = false, skilled = [] }) {
    if (!spec || !skill) return false;
    if ((spec.skills ?? []).includes(skill)) return true;
    return !!spec.recallKnowledge && recallKnowledge && (!spec.skilled || skilled.includes(skill));
}

export const FamiliarAid = {
    register() {
        CheckPipeline.gate("a familiar aids its master", 40, async (check, context) => {
            const master = context?.actor;
            if (master?.type !== "character" || typeof check?.push !== "function") return true;
            const skill = skillOf(context);
            if (!skill) return true;
            const options = context.options instanceof Set ? context.options : new Set(context.options ?? []);
            const recallKnowledge = options.has("action:recall-knowledge");
            for (const familiar of game.actors.filter((a) => a.type === "familiar" && a.system?.master?.id === master.id)) {
                const spec = familiar.items.map((i) => configOf(i, "aidsMaster")).find((s) => covers(s, { skill, recallKnowledge, skilled: skilledSkills(familiar) }));
                if (!spec) continue;
                const now = roundOf(familiar);
                if (!stillPrepared(familiar.getFlag(LIB_ID, PREPARED), now)) continue;
                const reacted = familiar.getFlag(LIB_ID, REACTED);
                if (reacted && reacted.key === now.key && reacted.round === now.round) continue;
                if (!((familiar.system.attributes.hp.value ?? 0) > 0)) continue;
                const answer = await askOwner(master, {
                    actorName: master.name, itemName: t("FamiliarAid.Title", { familiar: familiar.name }), amount: 0, choices: ["aid"],
                    labels: { aid: t("FamiliarAid.Take") }, question: t("FamiliarAid.Question", { familiar: familiar.name }),
                });
                if (answer !== "aid") continue;
                await familiar.setFlag(LIB_ID, REACTED, now);
                await familiar.unsetFlag(LIB_ID, PREPARED);
                const critical = (master.skills?.[skill]?.rank ?? 0) >= 3;
                check.push(new game.pf2e.Modifier({ slug: "familiar-aid", label: t(critical ? "FamiliarAid.Critical" : "FamiliarAid.Success", { familiar: familiar.name }), modifier: critical ? 2 : 1, type: "circumstance" }));
                break;
            }
            return true;
        });
    },
    /** Called by the familiar's Prepare to Aid. */
    async prepare(familiar) {
        await familiar.setFlag(LIB_ID, PREPARED, roundOf(familiar));
    },
};
