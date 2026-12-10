import { LIB_ID } from "../id.mjs";
import { key, t } from "../i18n.mjs";

/**
 * Skills as Player Core builds them (1.9.0). pf2e shows a feat's prerequisites and lets a skill rank be set to anything.
 * "You must be trained or better in the corresponding skill to select a skill feat." "You can use this increase either to
 * increase your proficiency rank to trained in one skill you're untrained in, or … to expert. At 7th level, you can use skill
 * increases to increase your proficiency rank to master … and at 15th level … to legendary."
 *
 * With the world setting `skillRules` on:
 * - a feat taken by hand whose prerequisite reads "<rank> in <skill>" (or "… in A, B, or C") is refused while no named skill
 *   is at that rank; a feat another item grants is not asked;
 * - a character's own skill rank rises one step at a time and never past the cap for its level (expert below 7th, master
 *   below 15th, then legendary). Ranks a rule element grants are not the source and are not touched.
 */
const SETTING = "skillRules";
const RANKS = { trained: 1, expert: 2, master: 3, legendary: 4 };

/** A prerequisite's skill requirement, or null when it names something else (a Lore, a feat, a choice). Pure. */
export function skillRequirement(text, skills = Object.keys(globalThis.CONFIG?.PF2E?.skills ?? {})) {
    const match = /^(trained|expert|master|legendary) in (.+)$/i.exec(String(text ?? "").trim());
    if (!match) return null;
    const names = match[2].split(/,\s*(?:or\s+)?|\s+or\s+/i).map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (!names.length || names.some((n) => !skills.includes(n))) return null;
    return { rank: RANKS[match[1].toLowerCase()], skills: names };
}

/** The highest rank a skill increase can reach at this level. Pure. */
export function rankCap(level) {
    return level >= 15 ? 4 : level >= 7 ? 3 : 2;
}

/** Is this change of a source skill rank allowed? One step up at a time, never past the cap; any step down. Pure. */
export function rankChangeAllowed(from, to, level) {
    if (to <= from) return true;
    return to - from === 1 && to <= rankCap(level);
}

const on = () => { try { return game.settings.get(LIB_ID, SETTING); } catch { return true; } };

export const SkillRules = {
    registerSettings() {
        game.settings.register(LIB_ID, SETTING, {
            name: key("Settings.SkillRules.Name"),
            hint: key("Settings.SkillRules.Hint"),
            scope: "world",
            config: true,
            type: Boolean,
            default: true,
        });
    },
    registerHooks() {
        Hooks.on("preCreateItem", (item, data) => {
            const actor = item.parent;
            if (!on() || item.type !== "feat" || !actor?.isOfType?.("character") || data?.flags?.pf2e?.grantedBy || item.flags?.pf2e?.grantedBy) return true;
            for (const pre of item.system?.prerequisites?.value ?? []) {
                const need = skillRequirement(pre?.value);
                if (!need) continue;
                if (need.skills.some((slug) => (actor.skills?.[slug]?.rank ?? 0) >= need.rank)) continue;
                ui.notifications?.warn(t("SkillRules.Prerequisite", { name: item.name, prerequisite: pre.value }));
                return false;
            }
            return true;
        });
        Hooks.on("preUpdateActor", (actor, changes) => {
            if (!on() || !actor?.isOfType?.("character")) return true;
            const skills = foundry.utils.getProperty(changes, "system.skills");
            if (!skills || typeof skills !== "object") return true;
            const level = Number(foundry.utils.getProperty(changes, "system.details.level.value")) || actor.level || 1;
            for (const [slug, data] of Object.entries(skills)) {
                if (data?.rank === undefined) continue;
                const from = Number(actor._source.system?.skills?.[slug]?.rank) || 0;
                const to = Number(data.rank) || 0;
                if (rankChangeAllowed(from, to, level)) continue;
                ui.notifications?.warn(t("SkillRules.Rank", { skill: actor.skills?.[slug]?.label ?? slug, cap: rankCap(level), level }));
                return false;
            }
            return true;
        });
    },
};
