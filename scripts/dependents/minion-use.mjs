import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { RiderExtensions } from "../riders/extensions.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

/**
 * An owner's action its construct takes instead (1.8.0). *Megavolt*, *Explode*, *Megaton Strike*: "If your innovation is a
 * minion, it can take this action rather than you." An entry's `minionUse: true` puts a copy of the owner's item on the
 * construct Dependent (an `action` — an NPC holds no feats), flagged with the item it copies; the copy is the construct's
 * to use when it has been Commanded this turn and has the actions left, which its use spends. Its DC words answer with the
 * owner's class DC, and an unstable use is heard by the owner's innovation (`riders/sources.mjs`), Lockout and all.
 */
export const FROM_OWNER = "fromOwner";

/** The construct's copies kept in step with the owner's items that allow it. */
export async function syncMinionUses(owner, construct, isInnovation = true) {
    // The action itself, not a class feature that only grants it (pf2e's *Explode* is both a passive feature and an action).
    // Only the innovation takes its owner's actions; a Prototype Companion's construct does not.
    const allowed = isInnovation ? owner.items.filter((item) => configOf(item, "minionUse") === true && item.isOfType?.("action", "feat") && item.system.actionType?.value !== "passive") : [];
    const copies = construct.items.filter((item) => item.getFlag(LIB_ID, FROM_OWNER));
    const stale = copies.filter((copy) => !allowed.some((item) => item.id === copy.getFlag(LIB_ID, FROM_OWNER)));
    if (stale.length) await construct.deleteEmbeddedDocuments("Item", stale.map((copy) => copy.id));
    // `minionCarries`: a passive ability that "applies on its" uses too — *Gigaton Strike* — rides on the construct as an
    // effect carrying the owner's riders, so its own Strikes hear them.
    const carried = isInnovation ? owner.items.filter((item) => configOf(item, "minionCarries") === true) : [];
    const carriers = construct.itemTypes.effect.filter((effect) => effect.getFlag(LIB_ID, "carriesFor"));
    const gone = carriers.filter((effect) => !carried.some((item) => item.id === effect.getFlag(LIB_ID, "carriesFor")));
    if (gone.length) await construct.deleteEmbeddedDocuments("Item", gone.map((effect) => effect.id));
    const toCarry = carried.filter((item) => !carriers.some((effect) => effect.getFlag(LIB_ID, "carriesFor") === item.id));
    if (toCarry.length) {
        await construct.createEmbeddedDocuments("Item", toCarry.map((item) => ({
            type: "effect",
            name: item.name,
            img: item.img,
            system: { duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, rules: [] },
            flags: { [LIB_ID]: { carriesFor: item.id, riders: configOf(item, "riders") ?? [] } },
        })));
    }
    const missing = allowed.filter((item) => !copies.some((copy) => copy.getFlag(LIB_ID, FROM_OWNER) === item.id));
    if (missing.length === 0) return;
    await construct.createEmbeddedDocuments("Item", missing.map((item) => ({
        type: "action",
        name: item.name,
        img: item.img,
        system: {
            slug: item.slug,
            actionType: { value: item.system.actionType?.value === "passive" ? "action" : (item.system.actionType?.value ?? "action") },
            actions: { value: item.system.actions?.value ?? 1 },
            traits: { value: [...(item.system.traits?.value ?? [])].filter((trait) => trait !== "inventor"), rarity: item.system.traits?.rarity ?? "common" },
            description: { value: item.system.description?.value ?? "" },
        },
        flags: { [LIB_ID]: { [FROM_OWNER]: item.id } },
    })));
}

const ownerOf = (actor) => {
    const uuid = actor?.getFlag?.(LIB_ID, "dependent")?.owner;
    return uuid ? fromUuidSync(uuid) : null;
};

export const MinionUse = {
    ownerOf,

    register(turnKey) {
        // *Unstable*: "If you have a minion innovation, some unstable actions are taken by the minion instead of you. In these
        // cases, only the minion can take that action." The inventor's own use is refused while its construct is the innovation.
        CastPipeline.before("an unstable action only the minion takes", 2, async (item) => {
            const actor = item?.actor;
            if (!actor?.isOfType?.("character") || item.getFlag?.(LIB_ID, FROM_OWNER) || configOf(item, "minionUse") !== true) return true;
            if (!(item.system?.traits?.value ?? []).includes("unstable")) return true;
            if (!actor.items.some((owned) => owned.slug === "construct-innovation")) return true;
            if (!actor.getFlag?.(LIB_ID, "dependents")?.construct) return true;
            ui.notifications?.warn(t("MinionUse.OnlyMinion", { name: item.name }));
            return false;
        }, { doors: ["action", "feat"] });
        CastPipeline.before("a construct taking its owner's action", 2, async (item) => {
            if (!item?.getFlag?.(LIB_ID, FROM_OWNER)) return true;
            const construct = item.actor;
            const owner = ownerOf(construct);
            const commanded = construct.getFlag(LIB_ID, "commanded");
            const cost = Number(item.system.actions?.value) || 1;
            if (!commanded || commanded.turn !== turnKey() || (Number(commanded.actions) || 0) < cost) {
                ui.notifications?.warn(t("MinionUse.NotCommanded", { construct: construct.name, name: item.name, cost }));
                return false;
            }
            // The innovation's Lockout is the owner's: an unstable use by the construct is refused while it stands.
            if ((item.system.traits?.value ?? []).includes("unstable") && owner?.getRollOptions?.().includes("self:unstable-lockout")) {
                ui.notifications?.warn(t("MinionUse.LockedOut", { construct: construct.name, name: item.name }));
                return false;
            }
            return true;
        }, { doors: ["action", "feat"] });
        // The actions are spent once the use has gone ahead — a later refusal (a target it may not take) costs nothing.
        CastPipeline.after("a construct's Commanded actions spent", 5, async (cast, item) => {
            if (!item?.getFlag?.(LIB_ID, FROM_OWNER)) return;
            const construct = item.actor;
            const commanded = construct?.getFlag(LIB_ID, "commanded");
            if (!commanded) return;
            const cost = Number(item.system.actions?.value) || 1;
            await construct.setFlag(LIB_ID, "commanded", { ...commanded, actions: Math.max(0, commanded.actions - cost) });
        }, { doors: ["action", "feat"] });
        // Its own Strikes too: "your construct companion gains 2 actions during this turn" — un-Commanded, it acts not at
        // all, and each Strike spends one of the actions a Command gave.
        CheckPipeline.gate("a construct Strikes only when Commanded", 5, async (check, context) => {
            if (context?.type !== "attack-roll") return true;
            const construct = context.actor ?? check?.actor;
            if (construct?.getFlag?.(LIB_ID, "dependent")?.kind !== "construct") return true;
            const commanded = construct.getFlag(LIB_ID, "commanded");
            if (!commanded || commanded.turn !== turnKey() || (Number(commanded.actions) || 0) < 1) {
                // *Advanced Construct Companion*: "even if you don't use the Command a Construct action, your construct
                // companion can still use 1 action on your turn that round to Stride or Strike" — once, from the advanced tier.
                const tier = construct.getFlag(LIB_ID, "dependent")?.tier;
                const own = construct.getFlag(LIB_ID, "unCommanded");
                if (tier && tier !== "prototype" && (!commanded || commanded.turn !== turnKey()) && own?.turn !== turnKey()) {
                    await construct.setFlag(LIB_ID, "unCommanded", { turn: turnKey() });
                    return true;
                }
                ui.notifications?.warn(t("MinionUse.NotCommanded", { construct: construct.name, name: t("MinionUse.Strike"), cost: 1 }));
                return false;
            }
            await construct.setFlag(LIB_ID, "commanded", { ...commanded, actions: commanded.actions - 1 });
            return true;
        });
        // A DC word on a construct's use is its owner's: "against your class DC".
        // Ahead of a class's own resolver, which may answer `null` for a creature with no class and so end the search.
        RiderExtensions.registerDcResolver("a Dependent's owner's class DC", 5, (dc, context) => {
            if (dc !== "class") return undefined;
            const owner = ownerOf(context?.originActor);
            return owner?.classDC?.dc?.value ?? undefined;
        });
    },
};
