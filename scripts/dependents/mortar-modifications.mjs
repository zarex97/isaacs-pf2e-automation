import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { openSlots } from "./index.mjs";

/**
 * The light mortar's modifications (1.8.0). *Light mortar innovation*: "Choose one initial light mortar modification to
 * apply to your innovation … When choosing a breakthrough innovation, choose from the following breakthrough light mortar
 * modifications. As usual, you can choose an initial light mortar modification instead if you prefer … When choosing a
 * revolutionary innovation … As usual, you can choose an initial or breakthrough light mortar modification instead."
 *
 * pf2e has none of them as items. As the construct's are (`index.mjs`), they are slots on the mortar Dependent, each asked
 * for when it opens — the initial at once, the breakthrough and revolutionary with the class features that open them — and
 * a slot offers its own tier and every lower one, less what is taken. What each does happens at a Launch (`launchShape`),
 * except *Spring-Loaded*, which makes Deploy a free action.
 */
export const MORTAR_MODIFICATIONS = {
    initial: ["contained-shrapnel", "enhanced-shrapnel", "spring-loaded"],
    breakthrough: ["blanching-chamber", "earthbreaker", "narrow-blast"],
    revolutionary: ["enhanced-damage", "impossible-alloy", "precise-blast"],
};
const SLOTS = "mortarSlots";
const SKYMETALS = ["abysium", "adamantine", "djezet", "inubrix", "noqual", "orichalcum", "siccatite"];

/** What a slot may take: its own tier and every lower one, less what is taken. Pure. */
export function mortarOffered(slot, chosen = []) {
    const tiers = ["initial", "breakthrough", "revolutionary"];
    // *Manifold Modifications*' additional slot is an initial one.
    const tier = slot === "manifold" ? "initial" : slot;
    return tiers.slice(0, tiers.indexOf(tier) + 1).flatMap((tier) => MORTAR_MODIFICATIONS[tier]).filter((slug) => !chosen.includes(slug));
}

export const mortarModificationsOf = (mortar) => Object.values(mortar?.getFlag?.(LIB_ID, SLOTS) ?? {});

async function ask(mortar, slot, chosen) {
    const offered = mortarOffered(slot, chosen);
    if (offered.length === 0) return null;
    const options = offered.map((slug) => `<option value="${slug}">${t(`MortarMod.${slug}.Name`)} — ${t(`MortarMod.${slug}.Text`)}</option>`).join("");
    return foundry.applications.api.DialogV2.prompt({
        window: { title: t("MortarMod.Ask", { slot: t(`MortarMod.Slot.${slot}`) }) },
        content: `<p>${t("MortarMod.AskText", { slot: t(`MortarMod.Slot.${slot}`) })}</p><select name="mod">${options}</select>`,
        ok: { label: t("MortarMod.Choose"), callback: (_event, button) => button.form.elements.mod.value },
        rejectClose: false,
    });
}

/** Fill the mortar's open slots, asking for each; Spring-Loaded makes the owner's Deploy free. */
export async function syncMortarSlots(owner, mortar, deployAction) {
    const slots = { ...(mortar.getFlag(LIB_ID, SLOTS) ?? {}) };
    for (const slot of openSlots(owner)) {
        if (slots[slot]) continue;
        const picked = await ask(mortar, slot, Object.values(slots));
        if (!picked) break;
        slots[slot] = picked;
        await mortar.setFlag(LIB_ID, SLOTS, { ...slots });
    }
    // *Spring-Loaded*: "You can deploy your light mortar as a free action."
    if (deployAction) {
        const free = Object.values(slots).includes("spring-loaded");
        const want = free ? { "system.actionType.value": "free", "system.actions.value": null } : { "system.actionType.value": "action", "system.actions.value": 1 };
        if ((deployAction.system.actionType?.value === "free") !== free) await deployAction.update(want);
    }
    return Object.values(slots);
}

/** A cone's facing, from the impact point: straight away from the inventor, or 45° to either side. Pure. */
export function coneFacing(inventor, impact, turn = 0) {
    return Math.atan2(impact.y - inventor.y, impact.x - inventor.x) + (turn * Math.PI) / 4;
}

/** Whether a point is inside a cone of `length` (pixels) and 90° from `apex` facing `angle`. Pure. */
export function inCone(point, apex, angle, length) {
    const dx = point.x - apex.x;
    const dy = point.y - apex.y;
    const distance = Math.hypot(dx, dy);
    if (distance > length) return false;
    if (distance === 0) return true;
    const off = Math.abs(((Math.atan2(dy, dx) - angle + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
    return off <= Math.PI / 4 + 1e-9;
}

/**
 * The choices a Launch asks of the modifications the mortar has, at once: lethal or not (*Contained Shrapnel*), the damage
 * type (*Enhanced Shrapnel*), the brunt downward (*Earthbreaker*), a cone and its facing (*Narrow Blast*). And what the
 * others always do: cold iron and silver (*Blanching Chamber*), a die one size larger (*Enhanced Damage*), the skymetals
 * (*Impossible Alloy*). `null` when the user closed the question — the Launch does not happen.
 */
export async function launchShape(mortar) {
    const mods = mortarModificationsOf(mortar);
    const has = (slug) => mods.includes(slug);
    const fields = [];
    if (has("contained-shrapnel")) fields.push(`<label>${t("MortarMod.contained-shrapnel.Name")} <select name="nonlethal"><option value="no">${t("MortarMod.Lethal")}</option><option value="yes">${t("MortarMod.Nonlethal")}</option></select></label>`);
    if (has("enhanced-shrapnel")) fields.push(`<label>${t("MortarMod.enhanced-shrapnel.Name")} <select name="type"><option value="bludgeoning">${t("MortarMod.Bludgeoning")}</option><option value="piercing">${t("MortarMod.Piercing")}</option><option value="slashing">${t("MortarMod.Slashing")}</option></select></label>`);
    if (has("earthbreaker")) fields.push(`<label>${t("MortarMod.earthbreaker.Name")} <select name="down"><option value="no">${t("MortarMod.Normal")}</option><option value="yes">${t("MortarMod.Downward")}</option></select></label>`);
    if (has("narrow-blast")) fields.push(`<label>${t("MortarMod.narrow-blast.Name")} <select name="cone"><option value="burst">${t("MortarMod.Burst")}</option><option value="0">${t("MortarMod.ConeAway")}</option><option value="-1">${t("MortarMod.ConeLeft")}</option><option value="1">${t("MortarMod.ConeRight")}</option></select></label>`);
    let answer = {};
    if (fields.length) {
        answer = await foundry.applications.api.DialogV2.prompt({
            window: { title: t("MortarMod.LaunchTitle") },
            content: `<div class="form-group-stacked">${fields.map((field) => `<p>${field}</p>`).join("")}</div>`,
            ok: { label: t("Mortar.Launch"), callback: (_event, button) => Object.fromEntries(new FormData(button.form).entries()) },
            rejectClose: false,
        });
        if (!answer) return null;
    }
    const materials = [...(has("blanching-chamber") ? ["cold-iron", "silver"] : []), ...(has("impossible-alloy") ? SKYMETALS : [])];
    return {
        nonlethal: answer.nonlethal === "yes",
        damageType: answer.type ?? "bludgeoning",
        die: has("enhanced-damage") ? 8 : 6,
        materials,
        downward: answer.down === "yes",
        cone: answer.cone && answer.cone !== "burst" ? Number(answer.cone) : null,
        precise: has("precise-blast"),
    };
}

/** *Precise Blast*: up to Intelligence-modifier squares excluded — whoever stands wholly in them is not caught. */
export async function excludeSquares(tokens, limit) {
    if (!(limit > 0) || tokens.length === 0) return tokens;
    const rows = tokens.map((token, i) => `<label><input type="checkbox" name="t${i}"> ${token.name} (${token.document.width * token.document.height})</label>`).join("<br>");
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: t("MortarMod.precise-blast.Name") },
        content: `<p>${t("MortarMod.PreciseAsk", { limit })}</p>${rows}`,
        ok: { label: t("MortarMod.Exclude"), callback: (_event, button) => tokens.map((_token, i) => !!button.form.elements[`t${i}`]?.checked) },
        rejectClose: false,
    });
    if (!picked) return tokens;
    let used = 0;
    const kept = [];
    tokens.forEach((token, i) => {
        const squares = token.document.width * token.document.height;
        if (picked[i] && used + squares <= limit) used += squares;
        else kept.push(token);
    });
    return kept;
}

/** *Earthbreaker*: "creating difficult terrain in the blast area" — a Region of difficult terrain, kept until removed. */
export async function leaveRubble(center, radiusPixels, name) {
    const model = CONFIG.RegionBehavior.dataModels.modifyMovementCost;
    const actions = Object.keys(model?.schema?.fields?.difficulties?.fields ?? {});
    if (actions.length === 0) return null;
    const [region] = await canvas.scene.createEmbeddedDocuments("Region", [{
        name,
        shapes: [{ type: "ellipse", x: center.x, y: center.y, radiusX: radiusPixels, radiusY: radiusPixels, rotation: 0 }],
        color: "#8b5a2b",
        visibility: CONST.REGION_VISIBILITY.ALWAYS,
        behaviors: [{ type: "modifyMovementCost", name, system: { difficulties: Object.fromEntries(actions.map((action) => [action, 2])) } }],
        flags: { [LIB_ID]: { earthbreaker: true } },
    }]);
    return region;
}
