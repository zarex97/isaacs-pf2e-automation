import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { levelDC } from "../lib/level-dc.mjs";
import { innovationItemOf } from "./innovation-item.mjs";
import { constructOf } from "../dependents/index.mjs";
import { mortarOf } from "../dependents/mortar.mjs";
import { needsFixing, restoreConstruct } from "../dependents/construct-dying.mjs";

/**
 * An innovation destroyed, and fixed (1.8.0). *Innovation*: "If your innovation is destroyed, you can spend 1 day of
 * downtime and attempt a Crafting check with a high DC for your level; on a success, you rebuild your innovation." *Daily
 * preparations*: "During your daily preparations, you automatically fix your innovation if it's destroyed or broken."
 *
 * An inventor whose innovation is an item (armor or weapon) is given Rebuild the Innovation: refused unless the item is
 * destroyed (pf2e's own `isDestroyed`, 0 Hit Points), then Crafting against the high DC for the inventor's level; on a
 * success the same item — its modifications and runes untouched — is back at full Hit Points. At a night's rest
 * (`pf2e.restForTheNight`, pf2e's daily preparations), a broken or destroyed innovation is fixed: the item at full Hit
 * Points, the construct whole again, the light mortar at full Hit Points.
 */

const ACTION = "rebuildInnovation";
const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;
const say = (actor, key, data = {}) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t(key, data)}</p>` });

async function grant(actor) {
    if (!isActiveGM() || !actor?.isOfType?.("character")) return;
    const item = innovationItemOf(actor);
    const granted = actor.itemTypes.action.filter((action) => action.getFlag(LIB_ID, ACTION));
    if (item?.isOfType?.("weapon", "armor") && granted.length === 0) {
        await actor.createEmbeddedDocuments("Item", [{
            type: "action",
            name: t("InnovationRebuild.Title"),
            img: "icons/tools/smithing/anvil.webp",
            system: { actionType: { value: "passive" }, actions: { value: null }, traits: { value: ["downtime", "manipulate"], rarity: "common" },
                description: { value: `<p>${t("InnovationRebuild.Text")}</p>` } },
            flags: { [LIB_ID]: { [ACTION]: true } },
        }]);
    }
}

async function rebuild(actor) {
    const item = innovationItemOf(actor);
    if (!item?.isDestroyed) {
        ui.notifications?.warn(t("InnovationRebuild.NotDestroyed", { name: item?.name ?? "" }));
        return false;
    }
    const roll = await actor.skills?.crafting?.roll({
        dc: { value: levelDC(actor.level, { difficulty: "hard" }) },
        extraRollOptions: ["action:rebuild-innovation"],
        traits: ["downtime"],
        title: t("InnovationRebuild.Roll", { name: item.name }),
        skipDialog: true,
    });
    if (typeof roll?.degreeOfSuccess !== "number") return false;
    if (roll.degreeOfSuccess < 2) {
        await say(actor, "InnovationRebuild.Failed", { name: item.name });
        return true;
    }
    await item.update({ "system.hp.value": item.system.hp.max });
    await say(actor, "InnovationRebuild.Rebuilt", { name: item.name });
    return true;
}

/** Daily preparations: whatever the innovation is, broken or destroyed, it is fixed. */
async function fix(actor) {
    if (!isActiveGM() || !actor?.isOfType?.("character")) return;
    const fixed = [];
    const item = innovationItemOf(actor);
    if (item?.isOfType?.("weapon", "armor") && (item.isBroken || item.isDestroyed)) {
        await item.update({ "system.hp.value": item.system.hp.max });
        fixed.push(item.name);
    }
    const construct = constructOf(actor);
    if (construct && needsFixing(construct)) {
        await restoreConstruct(construct);
        fixed.push(construct.name);
    }
    const mortar = mortarOf(actor);
    const hp = mortar?.system?.attributes?.hp;
    if (hp && hp.value < hp.max && hp.value <= Math.floor(hp.max / 2)) {
        await mortar.update({ "system.attributes.hp.value": hp.max });
        fixed.push(mortar.name);
    }
    if (fixed.length) await say(actor, "InnovationRebuild.Fixed", { names: fixed.join(", ") });
}

export const InnovationRebuild = {
    register() {
        CastPipeline.before("an innovation rebuilt", 3, async (item) => {
            if (!item?.getFlag?.(LIB_ID, ACTION)) return true;
            await rebuild(item.actor);
            return false;
        }, { doors: ["action"] });
    },

    registerHooks() {
        Hooks.on("pf2e.restForTheNight", (actor) => fix(actor));
        Hooks.on("createItem", (item) => grant(item.parent));
        Hooks.once("ready", async () => {
            for (const actor of game.actors ?? []) await grant(actor);
        });
    },
};
