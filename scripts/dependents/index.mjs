import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { constructStatistics, TIERS } from "./construct-statistics.mjs";
import { meleeItem, npcSystem } from "./npc-data.mjs";

/**
 * Dependents (Docs/adr/0005): the creatures and objects this module creates for an owner and keeps in step with
 * the owner's level and choices. The construct companion first: an inventor with the Construct Innovation gets an
 * NPC actor, linked both ways by flag, whose statistics are rewritten from the inventor every time something that
 * moves them changes — a level, a tier feat. Its position, conditions and Hit Points are its own.
 *
 * Only the active GM writes, once, so two clients never race to create the same Dependent.
 */

const LOG = "Isaac's PF2e Automation |";
/** The flag on a Dependent naming its owner, and on an owner naming its Dependents. */
export const DEPENDENT_FLAG = "dependent";
export const DEPENDENTS_FLAG = "dependents";

/** The feat that sets a construct's tier, best first. */
const TIER_FEATS = { paragon: "paragon-companion", incredible: "incredible-construct-companion", advanced: "advanced-construct-companion" };

const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;
const hasSlug = (actor, slug) => actor?.items?.some((item) => item.slug === slug) ?? false;

/** The construct tier an inventor's feats give. */
export function tierOf(owner) {
    return TIERS.slice(1).reverse().find((tier) => hasSlug(owner, TIER_FEATS[tier])) ?? "prototype";
}

/** The owner's construct, if it has one. */
export function constructOf(owner) {
    const id = owner?.getFlag?.(LIB_ID, DEPENDENTS_FLAG)?.construct;
    const actor = id ? game.actors.get(id) : null;
    return actor?.getFlag(LIB_ID, DEPENDENT_FLAG)?.owner === owner.uuid ? actor : null;
}

/** The owner a Dependent serves. */
export function ownerOf(dependent) {
    const uuid = dependent?.getFlag?.(LIB_ID, DEPENDENT_FLAG)?.owner;
    return uuid ? fromUuidSync(uuid) : null;
}

/** Bring one construct in line with its owner: its statistics and its Strikes. */
async function syncConstruct(owner, construct) {
    const choices = construct.getFlag(LIB_ID, DEPENDENT_FLAG) ?? {};
    const tier = tierOf(owner);
    // A Large size chosen at advanced falls back to Medium if the tier is lost.
    const size = choices.size === "lg" && tier === "prototype" ? "med" : (choices.size ?? "med");
    const stats = constructStatistics({ level: owner.level, tier, size, secondDamage: choices.secondDamage ?? "piercing" });
    const system = npcSystem(stats);
    const hp = construct.system.attributes.hp;
    await construct.update({
        system: { ...foundry.utils.expandObject(system), attributes: { ...foundry.utils.expandObject(system).attributes, hp: { max: stats.hp, value: Math.min(hp?.value ?? stats.hp, stats.hp) } } },
        [`flags.${LIB_ID}.${DEPENDENT_FLAG}.tier`]: tier,
    });

    const names = { fist: t("Dependents.Fist"), spike: t("Dependents.Spike") };
    const wanted = stats.strikes.map((strike) => meleeItem(strike, names[strike.slug] ?? strike.slug));
    const owned = construct.itemTypes.melee.filter((item) => item.getFlag(LIB_ID, "dependentStrike"));
    const updates = [];
    const creates = [];
    for (const source of wanted) {
        const current = owned.find((item) => item.getFlag(LIB_ID, "dependentStrike") === source.system.slug);
        if (current) updates.push({ _id: current.id, system: source.system });
        else creates.push({ ...source, flags: { [LIB_ID]: { dependentStrike: source.system.slug } } });
    }
    if (updates.length) await construct.updateEmbeddedDocuments("Item", updates);
    if (creates.length) await construct.createEmbeddedDocuments("Item", creates);
}

/** Create an owner's construct the first time the owner has the Construct Innovation. */
async function createConstruct(owner) {
    const ownership = { ...owner.ownership };
    const construct = await Actor.create({
        name: t("Dependents.ConstructName", { owner: owner.name }),
        type: "npc",
        img: "icons/environment/settlement/watchtower-cliff.webp",
        ownership,
        prototypeToken: { actorLink: true, disposition: owner.prototypeToken?.disposition ?? 1 },
        flags: { [LIB_ID]: { [DEPENDENT_FLAG]: { owner: owner.uuid, kind: "construct", size: "med", secondDamage: "piercing" } } },
    });
    await owner.setFlag(LIB_ID, DEPENDENTS_FLAG, { ...(owner.getFlag(LIB_ID, DEPENDENTS_FLAG) ?? {}), construct: construct.id });
    return construct;
}

const pending = new Map();

export const Dependents = {
    /** Make sure an owner's Dependents exist and match it. Safe to call often; only the active GM acts. */
    async sync(owner) {
        if (!isActiveGM() || !owner?.isOfType?.("character")) return;
        if (!hasSlug(owner, "construct-innovation")) return;
        try {
            const construct = constructOf(owner) ?? (await createConstruct(owner));
            await syncConstruct(owner, construct);
        } catch (error) {
            console.error(`${LOG} could not bring ${owner.name}'s construct in step`, error);
        }
    },

    /** Coalesce bursts of changes (levelling grants a dozen items) into one sync per owner. */
    schedule(owner) {
        if (!owner?.id || !isActiveGM()) return;
        clearTimeout(pending.get(owner.id));
        pending.set(owner.id, setTimeout(() => {
            pending.delete(owner.id);
            Dependents.sync(owner);
        }, 250));
    },

    registerHooks() {
        Hooks.on("updateActor", (actor, changes) => {
            if (foundry.utils.hasProperty(changes, "system.details.level") || foundry.utils.hasProperty(changes, "name")) Dependents.schedule(actor);
        });
        const onItem = (item) => {
            const slugs = ["construct-innovation", ...Object.values(TIER_FEATS)];
            if (item.parent?.isOfType?.("character") && slugs.includes(item.slug)) Dependents.schedule(item.parent);
        };
        Hooks.on("createItem", onItem);
        Hooks.on("deleteItem", onItem);
        Hooks.once("ready", () => {
            for (const actor of game.actors.filter((a) => a.isOfType("character") && hasSlug(a, "construct-innovation"))) Dependents.schedule(actor);
        });
    },
};
