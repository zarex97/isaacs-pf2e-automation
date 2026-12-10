import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { Familiar } from "./familiar.mjs";

/**
 * A pet released, retrained or made aquatic (1.9.0). *Pet*: "You can gain a new pet by retraining this feat, releasing any
 * previous pet you have. If you later gain a familiar or other companion that uses the Pet feat, you can immediately retrain
 * this feat." "You can choose to instead have an aquatic pet, which breathes in water instead of air and has the aquatic
 * trait, no land Speed, and a swim Speed of 25 feet." *Witch*: "You can replace a familiar … as described in the Pet feat."
 *
 * - `releasesFamiliar: true` — its holder has *Release your familiar*: the familiar's link to its master is cut, and a new
 *   one is made in its place (a witch's spells stay in her entry, so the new one knows them).
 * - A Pet taken by hand (not granted) is offered for retraining as soon as another item that keeps a familiar arrives.
 * - `asksAquatic: true` — as the item arrives, its holder is asked whether the pet is aquatic; the answer puts an effect on the
 *   familiar, and on any that replaces it: a 25-foot swim Speed, no land Speed, `self:trait:aquatic`.
 */
const ACTION = "releaseFamiliar";
const AQUATIC = "aquaticPet";
const AQUATIC_EFFECT = "aquaticPetEffect";

const isActiveGM = () => game.users.activeGM?.id === game.user.id;
const holds = (actor, key) => [...(actor?.items ?? [])].some((item) => configOf(item, key));

/** The rules that make a familiar aquatic. Pure. */
export function aquaticRules() {
    return [
        { key: "BaseSpeed", selector: "swim", value: 25 },
        { key: "ActiveEffectLike", mode: "override", path: "system.movement.speeds.land.value", value: 0, phase: "afterDerived" },
        { key: "RollOption", domain: "all", option: "self:trait:aquatic" },
    ];
}

async function ensureAction(master) {
    if (!master?.isOwner || !holds(master, "releasesFamiliar")) return;
    if (master.itemTypes.action.some((a) => a.getFlag(LIB_ID, ACTION))) return;
    await master.createEmbeddedDocuments("Item", [{
        type: "action", name: t("FamiliarRelease.Action"), img: "icons/magic/control/silhouette-hold-change-blue.webp",
        system: { actionType: { value: "passive" }, actions: { value: null }, traits: { value: ["downtime"], rarity: "common" }, description: { value: `<p>${t("FamiliarRelease.ActionText")}</p>` } },
        flags: { [LIB_ID]: { [ACTION]: true } },
    }]);
}

async function release(master) {
    const familiar = Familiar.familiarOf(master);
    if (!familiar) return ui.notifications?.warn(t("FamiliarRelease.None", { actor: master.name }));
    const yes = await foundry.applications.api.DialogV2.confirm({
        window: { title: t("FamiliarRelease.Action") }, content: `<p>${t("FamiliarRelease.Confirm", { familiar: familiar.name })}</p>`, rejectClose: false,
    });
    if (!yes) return;
    await familiar.update({ "system.master.id": null, name: t("FamiliarRelease.Released", { name: familiar.name }), [`flags.${LIB_ID}.-=familiar`]: null });
    await Familiar.sync(master);
    const next = Familiar.familiarOf(master);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: master }), content: `<p>${t("FamiliarRelease.Done", { actor: master.name, old: familiar.name, next: next?.name ?? "—" })}</p>` });
}

/** The aquatic effect on the master's familiar, in step with the master's answer. */
async function applyAquatic(master) {
    const familiar = Familiar.familiarOf(master);
    if (!familiar || !isActiveGM()) return;
    const want = master.getFlag(LIB_ID, AQUATIC) === true;
    const have = familiar.itemTypes.effect.filter((e) => e.getFlag(LIB_ID, AQUATIC_EFFECT));
    if (want && !have.length) {
        await familiar.createEmbeddedDocuments("Item", [{
            type: "effect", name: t("FamiliarRelease.Aquatic"), img: "icons/creatures/fish/fish-marlin-swim-blue.webp",
            system: { rules: aquaticRules(), duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, tokenIcon: { show: false } },
            flags: { [LIB_ID]: { [AQUATIC_EFFECT]: true } },
        }]);
    } else if (!want && have.length) {
        await familiar.deleteEmbeddedDocuments("Item", have.map((e) => e.id));
    }
}

export const FamiliarRelease = {
    register() {
        CastPipeline.after("a familiar released", 79, async (_cast, item) => {
            if (item?.getFlag?.(LIB_ID, ACTION) && item.actor) await release(item.actor);
        }, { doors: ["action"] });
    },
    registerHooks() {
        Hooks.on("createItem", async (item, _options, userId) => {
            if (userId !== game.user.id) return;
            const actor = item.parent;
            if (!actor?.isOfType?.("character")) return;
            if (configOf(item, "releasesFamiliar")) await ensureAction(actor).catch(() => null);
            if (configOf(item, "asksAquatic") && actor.getFlag(LIB_ID, AQUATIC) === undefined) {
                const yes = await foundry.applications.api.DialogV2.confirm({
                    window: { title: item.name }, content: `<p>${t("FamiliarRelease.AskAquatic")}</p>`, rejectClose: false,
                });
                await actor.setFlag(LIB_ID, AQUATIC, !!yes);
                setTimeout(() => applyAquatic(actor).catch(() => null), 1500);
            }
            // "If you later gain a familiar or other companion that uses the Pet feat, you can immediately retrain this feat."
            if (configOf(item, "keepsFamiliar") && !configOf(item, "asksAquatic")) {
                const taken = actor.items.find((i) => i.id !== item.id && configOf(i, "asksAquatic") && !i.flags?.pf2e?.grantedBy);
                if (!taken) return;
                const yes = await foundry.applications.api.DialogV2.confirm({
                    window: { title: taken.name }, content: `<p>${t("FamiliarRelease.AskRetrain", { name: taken.name, item: item.name })}</p>`, rejectClose: false,
                });
                if (yes) {
                    await taken.delete();
                    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("FamiliarRelease.Retrained", { actor: actor.name, name: taken.name })}</p>` });
                }
            }
        });
        // A familiar made for a master who chose an aquatic pet is made aquatic too.
        Hooks.on("createActor", (actor) => {
            if (actor.type !== "familiar") return;
            setTimeout(() => {
                const master = game.actors.get(actor.system?.master?.id ?? "");
                if (master) applyAquatic(master).catch(() => null);
            }, 1500);
        });
        Hooks.on("pf2e.restForTheNight", (actor) => { ensureAction(actor).catch(() => null); });
        Hooks.once("ready", () => {
            if (!isActiveGM()) return;
            for (const actor of game.actors.filter((a) => a.type === "character")) ensureAction(actor).catch(() => null);
        });
    },
};
