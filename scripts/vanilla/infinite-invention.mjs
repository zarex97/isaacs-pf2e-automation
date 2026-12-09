import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";
import { choicesFor, regrant, selectionOf } from "../lib/regrant.mjs";
import { reconfigureEach } from "../economy/reconfigure.mjs";

/**
 * *Infinite Invention* (1.8.0): "During your daily preparations … you can change to a different innovation (armor,
 * construct, weapon, or other type you have access to) and change your modifications and offensive boost. If you have any
 * feats that had your previous innovation as a prerequisite, you can't use them until you retrain the feats as normal."
 *
 * `changesAtPreparations: true` on an item: at a night's rest (`pf2e.restForTheNight`) its holder is asked whether to
 * change the innovation — the *Innovation* class feature's own choice asked again; the old innovation goes with everything
 * it granted, and the new one asks its own choices as it arrives (a construct or a light mortar comes as its Dependent, the
 * old Dependent goes) — and then each modification and the boost in turn, as *Complete Reconfiguration* does.
 *
 * And, for any character: a feat whose prerequisite names innovations ("armor innovation", "armor, construct, or weapon
 * innovation") is refused at use while the character has none of them.
 */

const KINDS = ["armor", "construct", "weapon", "light mortar"];

/** The innovations a prerequisite names, as feature slugs; empty when it names none. Pure. */
export function innovationsNamed(prerequisite) {
    const text = String(prerequisite ?? "").toLowerCase();
    if (!/\binnovation\b/.test(text)) return [];
    return KINDS.filter((kind) => new RegExp(`\\b${kind}\\b`).test(text)).map((kind) => `${kind.replace(" ", "-")}-innovation`);
}

/** Whether every innovation prerequisite is met by the feature slugs held. Pure. */
export function innovationPrerequisitesMet(prerequisites, held) {
    return (prerequisites ?? []).every((p) => {
        const named = innovationsNamed(p);
        return named.length === 0 || named.some((slug) => held.includes(slug));
    });
}

const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;

async function atPreparations(actor) {
    if (!isActiveGM() || !actor?.items?.some((item) => configOf(item, "changesAtPreparations") === true)) return;
    const innovation = actor.items.find((item) => item.slug === "innovation" && selectionOf(item, "innovation"));
    if (innovation) {
        const current = selectionOf(innovation, "innovation");
        const offered = (await choicesFor(innovation, "innovation")).filter((choice) => choice.value !== current);
        const rows = [`<option value="">${t("InfiniteInvention.Keep")}</option>`, ...offered.map((o, i) => `<option value="${i}">${o.label}</option>`)].join("");
        const answer = await foundry.applications.api.DialogV2.prompt({
            window: { title: t("InfiniteInvention.Title") },
            content: `<p>${t("InfiniteInvention.Ask", { current: fromUuidSync(current)?.name ?? "" })}</p><select name="pick">${rows}</select>`,
            ok: { label: t("InfiniteInvention.Choose"), callback: (_event, button) => button.form.elements.pick.value },
            rejectClose: false,
        });
        const chosen = answer ? offered[Number(answer)] : null;
        if (chosen) await regrant(innovation, "innovation", chosen.value);
    }
    await reconfigureEach(actor);
}

export const InfiniteInvention = {
    register() {
        CastPipeline.before("a feat whose innovation is gone", 3, async (item) => {
            const actor = item?.actor;
            if (!actor?.isOfType?.("character")) return true;
            const prerequisites = (item.system?.prerequisites?.value ?? []).map((p) => p.value);
            const held = actor.items.map((owned) => owned.slug).filter(Boolean);
            if (innovationPrerequisitesMet(prerequisites, held)) return true;
            ui.notifications?.warn(t("InfiniteInvention.Prerequisite", { name: item.name }));
            return false;
        }, { doors: ["action", "feat"] });
    },

    registerHooks() {
        Hooks.on("pf2e.restForTheNight", (actor) => atPreparations(actor));
    },
};
