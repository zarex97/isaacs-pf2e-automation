import { LIB_ID } from "../id.mjs";
import { RUNE, runeRules, etch } from "./runic-keystone.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * Construct modifications that ask something, carry rules, or change what the construct may do (1.8.0).
 *
 * - *Miracle Gears*: "it learns a language of your choice from among the languages you know … your construct becomes
 *   legendary in two Intelligence- or Charisma-based skills of your choice" — both asked once.
 * - *Advanced Weaponry*: "Choose one of your construct's unarmed attacks to gain your choice of one initial weapon
 *   modification … The unarmed attack must meet any requirements for the chosen traits" — asked once; the modifications
 *   offered are pf2e's own initial weapon modifications whose predicates the attack meets, and the attack gains the traits
 *   each grants.
 * - *Increased Size*: "If … your construct innovation becomes an advanced construct companion … you can immediately change
 *   increased size to a different initial modification" — asked once, at the advance.
 * - *Antimagic Construction*: "+2 circumstance bonus to all saving throws and AC against spells" — an effect on the
 *   construct.
 * - *Turret Configuration*: a Transform action on the construct, turret or mobile; a turret is immobilized and its launcher
 *   rolls 1d6 at a 60-foot increment.
 * - *Manual Dexterity*: without it, the construct's manipulate actions are refused (but the ones its own modifications
 *   grant); with it or without, a weapon or held item without the companion trait cannot be given to it.
 */

export const INT_CHA_SKILLS = { arcana: "int", crafting: "int", occultism: "int", society: "int", deception: "cha", diplomacy: "cha", intimidation: "cha", performance: "cha" };
const FLAG = "dependent";
const ACTION = "constructAction";

/** The traits an initial weapon modification gives, from its unconditional `ItemAlteration`s. Pure. */
export function traitsGranted(rules) {
    return [...new Set((rules ?? []).filter((r) => r.key === "ItemAlteration" && r.property === "traits" && !r.predicate?.length
        && typeof r.value === "string" && !r.value.startsWith("{")).map((r) => r.value))];
}

/** The roll options pf2e's initial-modification predicates read, for one of the construct's unarmed attacks. Pure. */
export function attackOptions({ ranged = false, traits = [] }) {
    return [`weapon-innovation:${ranged ? "ranged" : "melee"}`, "weapon-innovation:usage:hands:1", "weapon-innovation:category:unarmed",
        ...traits.map((trait) => `weapon-innovation:trait:${trait}`)];
}

/** The initial weapon modifications an attack qualifies for: `[{ slug, name, traits }]`, from pf2e's weapon innovation. */
export async function weaponryOptions(attack) {
    const pack = game.packs.get("pf2e.classfeatures");
    const index = await pack.getIndex({ fields: ["system.slug"] });
    const entry = index.find((row) => row.system.slug === "weapon-innovation");
    const feature = entry ? await pack.getDocument(entry._id) : null;
    const choiceSet = feature?.system.rules.find((rule) => rule.key === "ChoiceSet" && rule.flag === "initialModification");
    const options = attackOptions(attack);
    const offered = [];
    for (const choice of choiceSet?.choices ?? []) {
        if (!new game.pf2e.Predicate(choice.predicate ?? []).test(options)) continue;
        const mod = await fromUuid(choice.value);
        if (!mod || mod.system.slug === "advanced-design") continue;
        offered.push({ slug: mod.system.slug, name: mod.name, traits: traitsGranted(mod.system.rules) });
    }
    return offered;
}

async function select(title, text, options) {
    const rows = options.map((o, i) => `<option value="${i}">${o.label}</option>`).join("");
    const answer = await foundry.applications.api.DialogV2.prompt({
        window: { title },
        content: `<p>${text}</p><select name="pick">${rows}</select>`,
        ok: { label: t("ConstructMod.Choose"), callback: (_event, button) => button.form.elements.pick.value },
        rejectClose: false,
    });
    return answer === null || answer === undefined ? null : options[Number(answer)] ?? null;
}

/**
 * Ask what the construct's modifications leave to the inventor, once each; the answers are kept on the construct.
 * Returns the construct's choices as they now stand. `strikes` are the construct's attacks: `[{ slug, ranged, traits, label }]`.
 */
export async function askConstructChoices(owner, construct, mods, tier, strikes) {
    let choices = construct.getFlag(LIB_ID, FLAG) ?? {};
    const save = async (patch) => {
        await construct.setFlag(LIB_ID, FLAG, { ...choices, ...patch });
        choices = construct.getFlag(LIB_ID, FLAG) ?? {};
    };
    if (mods.includes("miracle-gears") && !choices.miracle) {
        const languages = (owner.system.details?.languages?.value ?? []).map((value) => ({ value, label: game.i18n.localize(CONFIG.PF2E.languages?.[value] ?? value) }));
        const language = languages.length ? await select(construct.name, t("ConstructMod.Language"), languages) : null;
        const skills = Object.keys(INT_CHA_SKILLS).map((value) => ({ value, label: game.i18n.localize(CONFIG.PF2E.skills?.[value]?.label ?? value) }));
        const first = await select(construct.name, t("ConstructMod.Skill", { n: 1 }), skills);
        const second = first ? await select(construct.name, t("ConstructMod.Skill", { n: 2 }), skills.filter((s) => s.value !== first.value)) : null;
        if (first && second) await save({ miracle: { language: language?.value ?? null, skills: [first.value, second.value] } });
    }
    if (mods.includes("advanced-weaponry") && !choices.weaponry) {
        const attack = await select(construct.name, t("ConstructMod.Attack"), strikes.map((s) => ({ ...s, label: s.label })));
        if (attack) {
            const offered = (await weaponryOptions(attack)).map((o) => ({ ...o, label: o.name }));
            const mod = await select(construct.name, t("ConstructMod.WeaponMod", { attack: attack.label }), offered);
            if (mod) await save({ weaponry: { strike: attack.slug, slug: mod.slug, traits: mod.traits } });
        }
    }
    if (mods.includes("increased-size") && tier !== "prototype" && !choices.increasedSizeAsked) {
        const swap = await foundry.applications.api.DialogV2.confirm({
            window: { title: construct.name },
            content: `<p>${t("ConstructMod.IncreasedSize")}</p>`,
            rejectClose: false,
        });
        const slots = { ...(choices.slots ?? {}) };
        if (swap) for (const [slot, slug] of Object.entries(slots)) if (slug === "increased-size") delete slots[slot];
        await construct.update({ [`flags.${LIB_ID}.${FLAG}.slots`]: null });
        await save({ slots, increasedSizeAsked: true, increasedSizeSwapped: !!swap });
    }
    return choices;
}

/** The rules an effect on the construct carries for its modifications. Pure. */
export function modificationRules(mods) {
    const rules = [];
    if (mods.includes("antimagic-construction")) {
        rules.push({ key: "FlatModifier", selector: "saving-throw", type: "circumstance", value: 2, predicate: ["item:type:spell"], label: t("ConstructMod.Antimagic") });
        rules.push({ key: "FlatModifier", selector: "ac", type: "circumstance", value: 2, predicate: ["item:type:spell"], label: t("ConstructMod.Antimagic") });
    }
    return rules;
}

/** Keep the construct's modification effect and its own actions in step with its modifications. */
export async function syncModificationItems(construct, mods) {
    // *Runic Keystone*: the rune it holds rides on the same effect (`runic-keystone.mjs`).
    const rune = mods.includes("runic-keystone") ? construct.getFlag(LIB_ID, RUNE) : null;
    const rules = [...modificationRules(mods), ...(rune ? runeRules(rune, rune.name) : [])];
    const effect = construct.itemTypes.effect.find((e) => e.getFlag(LIB_ID, "constructMods"));
    if (rules.length && !effect) {
        await construct.createEmbeddedDocuments("Item", [{ type: "effect", name: t("ConstructMod.EffectName"), img: "icons/magic/defensive/shield-barrier-blue.webp",
            system: { rules, duration: { value: -1, unit: "unlimited", expiry: null, sustained: false } }, flags: { [LIB_ID]: { constructMods: true } } }]);
    } else if (rules.length && effect && JSON.stringify(effect._source.system.rules) !== JSON.stringify(rules)) {
        await effect.update({ "system.rules": rules });
    } else if (!rules.length && effect) {
        await effect.delete();
    }
    const transform = construct.itemTypes.action.find((a) => a.getFlag(LIB_ID, ACTION) === "turret");
    if (mods.includes("turret-configuration") && !transform) {
        await construct.createEmbeddedDocuments("Item", [{ type: "action", name: t("ConstructMod.Transform"), img: "icons/weapons/guns/gun-pistol-flintlock-metal.webp",
            system: { actionType: { value: "action" }, actions: { value: 1 }, traits: { value: ["manipulate"], rarity: "common" }, description: { value: `<p>${t("ConstructMod.TransformText")}</p>` } },
            flags: { [LIB_ID]: { [ACTION]: "turret" } } }]);
    } else if (!mods.includes("turret-configuration") && transform) {
        await transform.delete();
    }
    const etchAction = construct.itemTypes.action.find((a) => a.getFlag(LIB_ID, ACTION) === "rune");
    if (mods.includes("runic-keystone") && !etchAction) {
        await construct.createEmbeddedDocuments("Item", [{ type: "action", name: t("RunicKeystone.Title"), img: "icons/magic/symbols/runes-star-pentagon-blue.webp",
            system: { actionType: { value: "passive" }, actions: { value: null }, traits: { value: ["downtime"], rarity: "common" }, description: { value: `<p>${t("RunicKeystone.Text")}</p>` } },
            flags: { [LIB_ID]: { [ACTION]: "rune" } } }]);
    } else if (!mods.includes("runic-keystone") && etchAction) {
        await etchAction.delete();
    }
    // *Wall Configuration*: "a 2-action activity that has the manipulate trait" (`construct-wall.mjs`).
    const wall = construct.itemTypes.action.find((a) => a.getFlag(LIB_ID, ACTION) === "wall");
    if (mods.includes("wall-configuration") && !wall) {
        await construct.createEmbeddedDocuments("Item", [{ type: "action", name: t("ConstructWall.Action"), img: "icons/environment/settlement/wall.webp",
            system: { actionType: { value: "action" }, actions: { value: 2 }, traits: { value: ["manipulate"], rarity: "common" }, description: { value: `<p>${t("ConstructWall.ActionText")}</p>` } },
            flags: { [LIB_ID]: { [ACTION]: "wall" } } }]);
    } else if (!mods.includes("wall-configuration") && wall) {
        await wall.delete();
    }
}

/** Whether the construct may take an action: manipulate needs Manual Dexterity, unless its own modification grants it. Pure. */
export function constructMayAct({ traits = [], granted = false, mods = [] }) {
    return granted || !traits.includes("manipulate") || mods.includes("manual-dexterity");
}

/** Whether the construct may be given an item: a weapon or held item only with the companion trait. Pure. */
export function constructMayHold({ type, traits = [] }) {
    if (!["weapon", "shield", "equipment", "consumable"].includes(type)) return true;
    return traits.includes("companion");
}

const isConstruct = (actor) => actor?.flags?.[LIB_ID]?.dependent?.kind === "construct";
const modsOf = (actor) => Object.values(actor?.flags?.[LIB_ID]?.dependent?.slots ?? {});

export const ConstructModifications = {
    register(resync) {
        CastPipeline.before("what a construct's limbs allow", 1, async (item) => {
            const actor = item?.actor;
            if (!isConstruct(actor)) return true;
            // Its own modifications' actions, and its owner's that it may take instead (`minion-use.mjs`), are given to it.
            const granted = !!item.getFlag?.(LIB_ID, ACTION) || !!item.getFlag?.(LIB_ID, "fromOwner");
            if (constructMayAct({ traits: item.system?.traits?.value ?? [], granted, mods: modsOf(actor) })) return true;
            ui.notifications?.warn(t("ConstructMod.NoHands", { name: actor.name, action: item.name }));
            return false;
        }, { doors: ["action", "feat"] });
        // *Runic Keystone*: the rune it holds, etched.
        CastPipeline.after("a rune etched into a construct", 59, async (cast, item) => {
            if (item?.getFlag?.(LIB_ID, ACTION) !== "rune") return;
            if (await etch(item.actor)) await resync?.(item.actor);
        }, { doors: ["action"] });
        // *Turret Configuration*: "transform as a single action … into a turret … or back into its normal form".
        CastPipeline.after("a construct transformed", 60, async (cast, item) => {
            if (item?.getFlag?.(LIB_ID, ACTION) !== "turret") return;
            const construct = item.actor;
            const turret = !construct.getFlag(LIB_ID, FLAG)?.turret;
            await construct.setFlag(LIB_ID, FLAG, { ...construct.getFlag(LIB_ID, FLAG), turret });
            if (turret && !construct.getCondition?.("immobilized")) await construct.increaseCondition("immobilized");
            if (!turret && construct.getCondition?.("immobilized")) await construct.decreaseCondition("immobilized", { forceRemove: true });
            await resync?.(construct);
        }, { doors: ["action"] });
    },

    registerHooks() {
        Hooks.on("preCreateItem", (item) => {
            if (!isConstruct(item.parent) || item.getFlag?.(LIB_ID, ACTION)) return;
            if (constructMayHold({ type: item.type, traits: item.system?.traits?.value ?? [] })) return;
            ui.notifications?.warn(t("ConstructMod.NoCompanionTrait", { name: item.name }));
            return false;
        });
    },
};
