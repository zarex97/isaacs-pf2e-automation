import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * An object familiar (1.9.0). *Witch*: "Some patrons (especially ones like Baba Yaga) send an inanimate object as a familiar
 * to their witch. First, it has a Speed of 0 feet, and you can't select pet abilities, familiar abilities, or master
 * abilities for it that require movement until it has a Speed. You must choose the construct familiar ability for it each
 * day, but the familiar need not have the tough pet ability first." *Animated*: "It gains a Speed of 25 feet. You can
 * select this ability only for object familiars."
 *
 * `objectFamiliar: true` on the item that keeps the familiar: as it arrives its holder is asked whether the familiar is an
 * object; the answer is kept on the master and marks the familiar (and any that replaces it). An object familiar carries
 * an effect overriding its land Speed to 0 unless it has *animated*, and at each night's rest it is given *construct* if it
 * lacks it, counted among the day's picks. The pick gates (`unmetPick`) read the mark: Tough waived for Construct,
 * movement abilities refused at Speed 0, Animated refused for anything else.
 */
const MASTER_FLAG = "objectFamiliarAnswer";
const FAMILIAR_FLAG = "objectFamiliar";
const EFFECT_FLAG = "objectFamiliarEffect";
const ABILITY_PACK = "pf2e.familiar-abilities";

const isActiveGM = () => game.users.activeGM?.id === game.user.id;
const familiarOf = (master) => game.actors.find((a) => a.type === "familiar" && a.system?.master?.id === master?.id) ?? null;

/** The rules that hold an object familiar's land Speed at 0 until it is animated. Pure. */
export function objectRules() {
    return [
        { key: "ActiveEffectLike", mode: "override", path: "system.movement.speeds.land.value", value: 0, phase: "afterDerived", predicate: [{ not: "self:ability:animated" }] },
        { key: "RollOption", domain: "all", option: "self:object-familiar" },
    ];
}

async function mark(master) {
    const familiar = familiarOf(master);
    if (!familiar || !isActiveGM()) return;
    const want = master.getFlag(LIB_ID, MASTER_FLAG) === true;
    if ((familiar.getFlag(LIB_ID, FAMILIAR_FLAG) === true) !== want) await familiar.setFlag(LIB_ID, FAMILIAR_FLAG, want);
    const have = familiar.itemTypes.effect.filter((e) => e.getFlag(LIB_ID, EFFECT_FLAG));
    if (want && !have.length) {
        await familiar.createEmbeddedDocuments("Item", [{
            type: "effect", name: t("ObjectFamiliar.Effect"), img: "icons/containers/boxes/crate-wooden-brown.webp",
            system: { rules: objectRules(), duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, tokenIcon: { show: false } },
            flags: { [LIB_ID]: { [EFFECT_FLAG]: true } },
        }]);
    } else if (!want && have.length) {
        await familiar.deleteEmbeddedDocuments("Item", have.map((e) => e.id));
    }
}

async function giveConstruct(master) {
    const familiar = familiarOf(master);
    if (!familiar || familiar.getFlag(LIB_ID, FAMILIAR_FLAG) !== true || familiar.items.some((i) => i.slug === "construct")) return;
    const pack = game.packs.get(ABILITY_PACK);
    const index = await pack?.getIndex({ fields: ["system.slug"] });
    const entry = index?.find((e) => e.system?.slug === "construct");
    if (!entry) return;
    await familiar.createEmbeddedDocuments("Item", [(await pack.getDocument(entry._id)).toObject()]);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: master }), content: `<p>${t("ObjectFamiliar.Construct", { familiar: familiar.name })}</p>` });
}

export const ObjectFamiliar = {
    registerHooks() {
        Hooks.on("createItem", async (item, _options, userId) => {
            if (userId !== game.user.id || !configOf(item, "objectFamiliar")) return;
            const actor = item.parent;
            if (!actor?.isOfType?.("character") || actor.getFlag(LIB_ID, MASTER_FLAG) !== undefined) return;
            const yes = await foundry.applications.api.DialogV2.confirm({ window: { title: item.name }, content: `<p>${t("ObjectFamiliar.Ask")}</p>`, rejectClose: false });
            await actor.setFlag(LIB_ID, MASTER_FLAG, !!yes);
            setTimeout(() => mark(actor).catch(() => null), 1500);
        });
        Hooks.on("createActor", (actor) => {
            if (actor.type !== "familiar") return;
            setTimeout(() => {
                const master = game.actors.get(actor.system?.master?.id ?? "");
                if (master?.getFlag(LIB_ID, MASTER_FLAG) !== undefined) mark(master).catch(() => null);
            }, 1500);
        });
        // …and it is not given up: an object familiar's Construct cannot be removed.
        Hooks.on("preDeleteItem", (item, options) => {
            const familiar = item.parent;
            if (familiar?.type !== "familiar" || item.slug !== "construct" || familiar.getFlag(LIB_ID, FAMILIAR_FLAG) !== true || options?.[LIB_ID]?.keeper) return undefined;
            ui.notifications?.warn(t("ObjectFamiliar.KeepsConstruct", { familiar: familiar.name }));
            return false;
        });
        // "You must choose the construct familiar ability for it each day": given at the rest, once the day's picks open.
        Hooks.on("pf2e.restForTheNight", (actor) => {
            if (!isActiveGM() || actor.getFlag(LIB_ID, MASTER_FLAG) !== true) return;
            setTimeout(() => mark(actor).then(() => giveConstruct(actor)).catch(() => null), 2500);
        });
    },
};
