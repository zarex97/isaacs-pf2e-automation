import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { DamageBus } from "../lib/damage-bus.mjs";
import { levelDC } from "../lib/level-dc.mjs";
import * as R from "../conditions/rules.mjs";
import { constructOf } from "./index.mjs";

/**
 * A construct companion at 0 Hit Points (1.8.0). "When your construct reaches 0 Hit Points, it becomes broken and begins
 * sparking and might be destroyed if you don't Repair it. This works the same as the normal dying rules and determines if
 * your construct is destroyed, with the following two changes. First, most effects that end the dying condition don't work
 * to save a construct companion, but a construct can be stabilized using the Administer First Aid action, using the Crafting
 * skill instead of Medicine. Second, instead of gaining and tracking the wounded condition, if your construct becomes broken
 * in this way more than twice within a 10-minute period, it's destroyed." And: "If your companion is destroyed, you can
 * spend 1 day of downtime and attempt a Crafting check with a high DC for your level. On a success, you rebuild your
 * companion."
 *
 * pf2e's construct is an NPC, which pf2e leaves at 0 Hit Points with nothing more. Here:
 *   - knocked to 0 it is broken and dying 1 (2 on a critical), hurt while dying it climbs, as a character's dying does;
 *   - it never gains wounded: its third drop to 0 within 10 minutes destroys it, as does dying at its maximum;
 *   - its recovery check is rolled at the start of its owner's turn (it acts on its owner's turn);
 *   - nothing but this module ends its dying: a recovery check, Hit Points back from Repair, or the owner's Stabilize the
 *     Construct (Administer First Aid with Crafting: DC 5 + its recovery DC; success stabilizes, critical failure +1);
 *   - destroyed, it is marked dead, and its owner's Rebuild the Construct (Crafting against the high DC for the owner's
 *     level) brings it back at full Hit Points.
 */

const STATE = "constructState";
const ACTION = "constructCare";
const TEN_MINUTES = 600;
const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;

/** Drops to 0 within ten minutes of `now`, this one included, and whether that destroys the construct. Pure. */
export function dropsAfter(drops, now) {
    const kept = [...(drops ?? []).filter((time) => now - time < TEN_MINUTES), now];
    return { drops: kept, destroyed: kept.length > 2 };
}

/** The DC to stabilize: Administer First Aid's 5 + the recovery check's DC (10 + dying). Pure. */
export function stabilizeDC(dying) {
    return 15 + Math.max(0, Number(dying) || 0);
}

const isConstruct = (actor) => actor?.flags?.[LIB_ID]?.dependent?.kind === "construct";
const stateOf = (actor) => actor?.getFlag?.(LIB_ID, STATE) ?? {};
const dyingOf = (actor) => Number(actor?.getCondition?.("dying")?.value ?? 0) || 0;
const say = (actor, key, data = {}) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t(key, { name: actor.name, ...data })}</p>` });
const isCritical = (params) =>
    params?.outcome === "criticalSuccess" || (params?.rollOptions ?? []).some?.((o) => o === "check:outcome:critical-failure" || o === "check:outcome:critical-success");

/** This module's own writes to a construct's dying, which the guard lets through. */
const writing = new Set();

async function setDying(actor, value) {
    writing.add(actor.uuid);
    try {
        const current = actor.getCondition("dying");
        if (value <= 0) {
            if (current) await actor.decreaseCondition("dying", { forceRemove: true });
            return;
        }
        if (!current) await actor.increaseCondition("dying", { value });
        const now = actor.getCondition("dying");
        if (now && now.value !== value) await now.update({ "system.value.value": value });
    } finally {
        writing.delete(actor.uuid);
    }
}

async function destroy(actor, why) {
    await setDying(actor, 0);
    await actor.setFlag(LIB_ID, STATE, { ...stateOf(actor), destroyed: true });
    await actor.toggleStatusEffect?.("dead", { overlay: true, active: true });
    await say(actor, why);
}

async function afterDamage(actor, params, before) {
    if (!isConstruct(actor) || !isActiveGM() || stateOf(actor).destroyed) return;
    const after = actor.hitPoints?.value ?? 0;
    const dealt = typeof params?.damage === "number" ? params.damage : Number(params?.damage?.total ?? 0);
    if (dealt <= 0 || after > 0) return;
    const dying = dyingOf(actor);
    const knockedOut = before > 0;
    if (knockedOut) {
        const { drops, destroyed } = dropsAfter(stateOf(actor).drops, game.time.worldTime);
        await actor.setFlag(LIB_ID, STATE, { ...stateOf(actor), broken: true, drops });
        if (destroyed) return destroy(actor, "ConstructDying.ThirdDrop");
    }
    const next = R.dyingAfterDamage({ dying, wounded: 0, critical: isCritical(params), knockedOut });
    if (next <= dying) return;
    if (R.diesAt({ dying: next, max: actor.system.attributes?.dying?.max ?? 4 })) return destroy(actor, "ConstructDying.Destroyed");
    await setDying(actor, next);
    await say(actor, knockedOut ? "ConstructDying.Broken" : "ConstructDying.Worse", { dying: next });
}

/** The recovery check, at the start of the owner's turn. */
async function recover(construct) {
    const dying = dyingOf(construct);
    if (!dying || stateOf(construct).destroyed) return;
    const roll = await new Roll("1d20").evaluate();
    const dc = 10 + dying;
    const die = roll.dice[0]?.total ?? roll.total;
    let degree = roll.total >= dc + 10 ? 3 : roll.total >= dc ? 2 : roll.total <= dc - 10 ? 0 : 1;
    if (die === 20) degree = Math.min(3, degree + 1);
    if (die === 1) degree = Math.max(0, degree - 1);
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: construct }), flavor: t("ConstructDying.Recovery", { name: construct.name, dc }) });
    const next = dying + R.recoveryStep(degree);
    if (R.diesAt({ dying: next, max: construct.system.attributes?.dying?.max ?? 4 })) return destroy(construct, "ConstructDying.Destroyed");
    await setDying(construct, Math.max(0, next));
    if (next <= 0) await say(construct, "ConstructDying.Stable");
}

async function stabilize(owner) {
    const construct = constructOf(owner);
    const dying = dyingOf(construct);
    if (!construct || !dying || stateOf(construct).destroyed) {
        ui.notifications?.warn(t("ConstructDying.NotDying"));
        return false;
    }
    const roll = await owner.skills?.crafting?.roll({
        dc: { value: stabilizeDC(dying) },
        extraRollOptions: ["action:administer-first-aid", "action:administer-first-aid:stabilize"],
        traits: ["manipulate"],
        title: t("ConstructDying.StabilizeRoll", { name: construct.name }),
        skipDialog: true,
    });
    if (typeof roll?.degreeOfSuccess !== "number") return false;
    if (roll.degreeOfSuccess >= 2) {
        await setDying(construct, 0);
        await say(construct, "ConstructDying.Stable");
    } else if (roll.degreeOfSuccess === 0) {
        const next = dying + 1;
        if (R.diesAt({ dying: next, max: construct.system.attributes?.dying?.max ?? 4 })) await destroy(construct, "ConstructDying.Destroyed");
        else await setDying(construct, next);
    }
    return true;
}

async function rebuild(owner) {
    const construct = constructOf(owner);
    if (!construct || !stateOf(construct).destroyed) {
        ui.notifications?.warn(t("ConstructDying.NotDestroyed"));
        return false;
    }
    const roll = await owner.skills?.crafting?.roll({
        dc: { value: levelDC(owner.level, { difficulty: "hard" }) },
        extraRollOptions: ["action:rebuild-construct"],
        traits: ["downtime"],
        title: t("ConstructDying.RebuildRoll", { name: construct.name }),
        skipDialog: true,
    });
    if (typeof roll?.degreeOfSuccess !== "number") return false;
    if (roll.degreeOfSuccess < 2) {
        await say(construct, "ConstructDying.RebuildFailed");
        return true;
    }
    await restoreConstruct(construct);
    await say(construct, "ConstructDying.Rebuilt");
    return true;
}

/** The construct whole again: full Hit Points, no dying, not broken, not destroyed. */
export async function restoreConstruct(construct) {
    await setDying(construct, 0);
    if (construct.statuses?.has?.("dead")) await construct.toggleStatusEffect?.("dead", { overlay: true, active: false });
    await construct.update({ "system.attributes.hp.value": construct.system.attributes.hp.max });
    await construct.setFlag(LIB_ID, STATE, { destroyed: false, broken: false, drops: [] });
}

/** Whether the construct is broken (at 0 Hit Points since it last dropped) or destroyed. */
export function needsFixing(construct) {
    const state = stateOf(construct);
    return !!state.destroyed || !!state.broken || (construct?.hitPoints?.value ?? 1) <= 0;
}

const ACTIONS = {
    stabilize: { name: "ConstructDying.Stabilize", text: "ConstructDying.StabilizeText", actions: 2, type: "action", traits: ["manipulate"], img: "icons/tools/hand/wrench-iron-grey.webp" },
    rebuild: { name: "ConstructDying.Rebuild", text: "ConstructDying.RebuildText", actions: null, type: "passive", traits: ["downtime", "manipulate"], img: "icons/tools/smithing/anvil.webp" },
};

/** The owner's Stabilize the Construct and Rebuild the Construct. */
export async function grantCare(owner) {
    const have = new Set(owner.itemTypes.action.map((item) => item.getFlag(LIB_ID, ACTION)).filter(Boolean));
    const missing = Object.entries(ACTIONS).filter(([kind]) => !have.has(kind));
    if (missing.length === 0) return;
    await owner.createEmbeddedDocuments("Item", missing.map(([kind, spec]) => ({
        type: "action",
        name: t(spec.name),
        img: spec.img,
        system: { actionType: { value: spec.type }, actions: { value: spec.actions }, traits: { value: spec.traits, rarity: "common" },
            description: { value: `<p>${t(spec.text)}</p>` } },
        flags: { [LIB_ID]: { [ACTION]: kind } },
    })));
}

export const ConstructDying = {
    register() {
        DamageBus.after("a construct at 0 Hit Points is broken and dying", 59, afterDamage);
        CastPipeline.before("a construct stabilized or rebuilt", 3, async (item) => {
            const kind = item?.getFlag?.(LIB_ID, ACTION);
            if (!kind) return true;
            return kind === "stabilize" ? stabilize(item.actor) : rebuild(item.actor);
        }, { doors: ["action"] });
    },

    registerHooks() {
        // Hit Points back — from Repair — end its dying and its breaking, as they end a character's dying.
        Hooks.on("updateActor", async (actor, changes) => {
            if (!isConstruct(actor) || !isActiveGM() || !foundry.utils.hasProperty(changes, "system.attributes.hp.value")) return;
            if ((actor.hitPoints?.value ?? 0) <= 0 || stateOf(actor).destroyed) return;
            if (dyingOf(actor)) await setDying(actor, 0);
            if (stateOf(actor).broken) await actor.setFlag(LIB_ID, STATE, { ...stateOf(actor), broken: false });
        });
        // "Most effects that end the dying condition don't work": only this module's own writes lower it.
        const guard = (item, lowering) => {
            if (item.slug !== "dying" || !isConstruct(item.actor) || writing.has(item.actor.uuid) || !lowering) return;
            ui.notifications?.warn(t("ConstructDying.Guarded", { name: item.actor.name }));
            return false;
        };
        Hooks.on("preDeleteItem", (item) => guard(item, true));
        // "Instead of gaining and tracking the wounded condition": pf2e gives wounded whenever dying ends; not to a construct.
        Hooks.on("preCreateItem", (item) => {
            if (item.slug === "wounded" && item.type === "condition" && isConstruct(item.parent)) return false;
        });
        Hooks.on("preUpdateItem", (item, changes) => {
            const value = foundry.utils.getProperty(changes, "system.value.value");
            return guard(item, typeof value === "number" && value < (item.value ?? 0));
        });
        // It acts on its owner's turn, so its recovery check comes at the start of the owner's.
        Hooks.on("pf2e.startTurn", (combatant) => {
            const actor = combatant?.actor;
            if (!isActiveGM() || !actor?.isOfType?.("character")) return;
            const construct = constructOf(actor);
            if (construct) recover(construct);
        });
    },
};
