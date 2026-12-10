import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

const BEFORE = "ranksBefore";
const SKILL_PATH = /^system\.skills\.([a-z-]+)\.rank$/;

/**
 * "You become trained in X; if you were already trained in it, you instead become trained in a skill of your choice"
 * (1.9.0). pf2e's upgrade to trained is a no-op on a trained skill, and nothing asks. `ifTrainedChoose: { skill }` —
 * `skill` a skill's slug, or `"granted"`: the skill an item this one granted trains (*Witch Dedication*: the patron's).
 * The ranks are taken before the item arrives; when that skill was trained already, the user picks an untrained skill,
 * and an upgrade to trained is written onto the item, so it goes with it.
 */
export function trainedSkillOf(rules) {
    for (const rule of rules ?? []) {
        if (rule?.key !== "ActiveEffectLike" || Number(rule.value) < 1) continue;
        const match = SKILL_PATH.exec(String(rule.path ?? ""));
        if (match) return match[1];
    }
    return null;
}

export function needsChoice({ before, skill }) {
    return Boolean(skill) && Number(before?.[skill] ?? 0) >= 1;
}

async function ask(actor, skill) {
    const untrained = Object.entries(actor.skills ?? {}).filter(([slug, stat]) => !stat.lore && (stat.rank ?? 0) < 1 && slug !== skill);
    if (untrained.length === 0) return null;
    const options = untrained.map(([slug, stat]) => `<option value="${slug}">${stat.label}</option>`).join("");
    const label = actor.skills?.[skill]?.label ?? skill;
    return foundry.applications.api.DialogV2.prompt({
        window: { title: t("IfTrainedChoose.Title", { actor: actor.name }) },
        content: `<p>${t("IfTrainedChoose.Ask", { skill: label })}</p><select name="skill">${options}</select>`,
        ok: { callback: (_event, button) => button.form.elements.skill.value },
        rejectClose: false,
    });
}

export const IfTrainedChoose = {
    registerHooks() {
        Hooks.on("preCreateItem", (item) => {
            const actor = item.parent;
            if (!configOf(item, "ifTrainedChoose") || !actor?.isOfType?.("character")) return;
            const before = Object.fromEntries(Object.entries(actor.skills ?? {}).map(([slug, stat]) => [slug, stat.rank ?? 0]));
            item.updateSource({ [`flags.${LIB_ID}.${BEFORE}`]: before });
        });
        Hooks.on("createItem", async (item, _options, userId) => {
            if (userId !== game.user.id) return;
            const spec = configOf(item, "ifTrainedChoose");
            const actor = item.parent;
            if (!spec || !actor?.isOfType?.("character")) return;
            const before = item.getFlag(LIB_ID, BEFORE);
            let skill = spec.skill;
            if (skill === "granted") {
                const granted = actor.items.filter((owned) => owned.flags?.pf2e?.grantedBy?.id === item.id);
                skill = granted.map((owned) => trainedSkillOf(owned._source.system?.rules)).find(Boolean) ?? null;
            }
            if (!needsChoice({ before, skill })) return;
            const pick = await ask(actor, skill);
            if (!pick) return;
            const rules = [...(item._source.system?.rules ?? []),
                { key: "ActiveEffectLike", mode: "upgrade", path: `system.skills.${pick}.rank`, value: 1 }];
            await item.update({ "system.rules": rules, [`flags.${LIB_ID}.ifTrainedChose`]: pick });
        });
    },
};
