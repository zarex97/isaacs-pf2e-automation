import { t } from "../i18n.mjs";
import { standardDC } from "../lib/level-dc.mjs";
import { constructOf } from "../dependents/index.mjs";

/**
 * A Repair that happens at once (1.8.0). *Haphazard Repair*: "You Repair your innovation almost immediately."
 *
 * pf2e's own Repair rolls the check and leaves the Hit Points to a button on its card; this rolls the same check —
 * Crafting against the standard DC of the thing's level — and restores them: 5 + 5 per Crafting rank on a success,
 * 10 + 10 per rank on a critical success, and 2d6 damage (less its Hardness) on a critical failure, as Repair says.
 *
 * `repair`: `itemAt` — the path on the user to the id of the item repaired (`flags.pf2e.innovationId`); `dependent: true`
 * repairs the user's construct Dependent instead when that item is not a physical one.
 */
export const DEGREE_KEYS = ["criticalFailure", "failure", "success", "criticalSuccess"];

/** Hit Points restored, or lost, by a Repair's degree. Pure. */
export function repairAmount(degree, rank) {
    const r = Math.max(0, Number(rank) || 0);
    if (degree === "criticalSuccess") return 10 + 10 * r;
    if (degree === "success") return 5 + 5 * r;
    return 0;
}

export async function applyRepair(rider, context) {
    const actor = context.originActor ?? context.actor;
    if (!actor?.skills?.crafting) return;
    const id = rider.apply.itemAt ? foundry.utils.getProperty(actor, rider.apply.itemAt) : null;
    const item = id ? actor.items.get(id) : null;
    const subject = item?.isOfType?.("physical") ? item : rider.apply.dependent ? constructOf(actor) : null;
    if (!subject) {
        context.notes.push(t("Repair.Nothing", { name: context.item?.name ?? "" }));
        return;
    }
    const isItem = subject.documentName === "Item";
    const hp = isItem ? subject.system.hp : subject.system.attributes.hp;
    const dc = standardDC(subject.level);
    const roll = await actor.skills.crafting.roll({
        dc: { value: dc, label: t("Repair.DC", { name: subject.name, level: subject.level }) },
        extraRollOptions: ["action:repair", ...(subject.system?.traits?.value ?? []).map((trait) => `target:trait:${trait}`)],
        traits: ["manipulate"],
        skipDialog: true,
    });
    if (!roll) return;
    const degree = DEGREE_KEYS[roll.degreeOfSuccess] ?? "failure";
    const rank = actor.skills.crafting.rank ?? 0;
    const from = Number(hp?.value) || 0;
    let to = from;
    if (degree === "criticalFailure") {
        const damage = (await new Roll("2d6").evaluate()).total;
        const hardness = isItem ? Number(subject.system.hardness) || 0 : 0;
        to = Math.max(0, from - Math.max(0, damage - hardness));
    } else {
        to = Math.min(Number(hp?.max) || from, from + repairAmount(degree, rank));
    }
    if (to !== from) await subject.update({ [isItem ? "system.hp.value" : "system.attributes.hp.value"]: to });
    const said = degree === "criticalFailure" ? "Repair.Damaged" : degree === "failure" ? "Repair.Failed" : "Repair.Restored";
    context.notes.push(t(said, { name: subject.name, from, to }));
}
