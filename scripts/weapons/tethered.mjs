import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * *Tethered* (1.8.0): "This weapon is attached to a length of rope or chain that allows you to retrieve it after it has
 * left your hand. If you have a free hand (including if you've just thrown a two-handed tethered weapon and have a hand
 * holding nothing but the weapon's tether), you can use an Interact action to pull the weapon back into your grasp after
 * you have thrown it as a ranged attack or after it has been disarmed (unless it's being held by another creature)."
 *
 * A creature carrying a tethered weapon has *Pull Back a Tethered Weapon* (1 action, manipulate): it offers its own
 * tethered weapons not in hand, and puts the one chosen back in hand — refused without a free hand. A weapon another
 * creature now holds is no longer the creature's own, and is not offered.
 */

const ACTION = "tetherAction";

/** The tethered weapons to pull back: the creature's own, not in hand. Pure over plain `{ traits, carryType }`. */
export function retrievable(weapons) {
    return (weapons ?? []).filter((w) => (w.traits ?? []).includes("tethered") && w.carryType !== "held");
}

async function pull(_cast, item) {
    if (item?.getFlag?.(LIB_ID, ACTION) !== true) return;
    const actor = item.actor;
    const options = actor.itemTypes.weapon.filter((w) => retrievable([{ traits: w.system.traits.value, carryType: w.system.equipped.carryType }]).length);
    if (!options.length) { ui.notifications?.warn(t("Tethered.Nothing", { actor: actor.name })); return; }
    if (!(actor.handsFree > 0)) { ui.notifications?.warn(t("Tethered.NoHand", { actor: actor.name })); return; }
    const rows = options.map((w, i) => `<option value="${i}">${foundry.utils.escapeHTML(w.name)}</option>`).join("");
    const picked = options.length === 1 ? "0" : await foundry.applications.api.DialogV2.prompt({
        window: { title: item.name }, content: `<select name="pick">${rows}</select>`,
        ok: { label: t("Tethered.Pull"), callback: (_e, b) => b.form.elements.pick.value }, rejectClose: false,
    });
    const weapon = options[Number(picked)];
    if (!weapon) return;
    const hands = weapon.system.usage?.value === "held-in-two-hands" ? Math.min(2, actor.handsFree) : 1;
    await weapon.update({ "system.equipped.carryType": "held", "system.equipped.handsHeld": hands });
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("Tethered.Pulled", { actor: actor.name, weapon: weapon.name })}</p>` });
}

async function sync(actor) {
    if (!actor?.isOfType?.("creature") || game.users?.activeGM?.id !== game.user?.id) return;
    const has = actor.itemTypes.weapon.some((w) => w.system.traits?.value?.includes("tethered"));
    const action = actor.itemTypes.action.find((a) => a.getFlag(LIB_ID, ACTION));
    if (has && !action) {
        await actor.createEmbeddedDocuments("Item", [{ type: "action", name: t("Tethered.Name"), img: "icons/sundries/survival/rope-wrapped-brown.webp",
            system: { actionType: { value: "action" }, actions: { value: 1 }, traits: { value: ["manipulate"], rarity: "common" }, description: { value: `<p>${t("Tethered.Text")}</p>` } },
            flags: { [LIB_ID]: { [ACTION]: true } } }]);
    } else if (!has && action) await action.delete();
}

export const Tethered = {
    register() {
        CastPipeline.after("a tethered weapon pulled back", 63, pull, { doors: ["action"] });
    },
    registerHooks() {
        Hooks.on("createItem", (item) => { if (item.type === "weapon") void sync(item.parent); });
        Hooks.on("deleteItem", (item) => { if (item.type === "weapon") void sync(item.parent); });
        Hooks.once("ready", async () => { for (const actor of game.actors ?? []) await sync(actor); });
    },
};
