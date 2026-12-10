import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { constructStatistics, TIERS } from "./construct-statistics.mjs";
import { meleeItem, npcSystem } from "./npc-data.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";
import { AreaTargeting } from "../targeting/index.mjs";
import { RiderExtensions } from "../riders/extensions.mjs";
import { Mortar, mortarOf } from "./mortar.mjs";
import { MinionUse, syncMinionUses } from "./minion-use.mjs";
import { grantCare } from "./construct-dying.mjs";
import { askConstructChoices, syncModificationItems, ConstructModifications } from "./construct-modifications.mjs";
import { ConstructWall } from "./construct-wall.mjs";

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

/** The construct modifications by tier, and what each needs first (Guns & Gears' construct innovation). */
export const CONSTRUCT_MODIFICATIONS = {
    initial: ["accelerated-mobility", "amphibious", "increased-size", "manual-dexterity", "projectile-launcher", "sensory-array", "wonder-gears"],
    breakthrough: ["advanced-weaponry", "antimagic-construction", "climbing-limbs", "durable-construction", "marvelous-gears", "turret-configuration"],
    revolutionary: ["flight-chassis", "miracle-gears", "resistant-coating", "runic-keystone", "wall-configuration"],
};
const NEEDS = { "marvelous-gears": "wonder-gears", "turret-configuration": "projectile-launcher", "miracle-gears": "marvelous-gears" };

/** The slots an owner's tier opens: initial always, breakthrough and revolutionary with their class features. */
export function openSlots(owner) {
    // *Manifold Modifications*: "Your innovation gains an additional initial modification" — a second initial slot.
    return ["initial", hasSlug(owner, "manifold-modifications") && "manifold", hasSlug(owner, "breakthrough-innovation") && "breakthrough", hasSlug(owner, "revolutionary-innovation") && "revolutionary"].filter(Boolean);
}

/** What a slot may take: its own tier and every lower one, less what is taken and what lacks its prerequisite. */
export function offeredFor(slot, chosen) {
    const tiers = ["initial", "breakthrough", "revolutionary"];
    const tier = slot === "manifold" ? "initial" : slot;
    const pool = tiers.slice(0, tiers.indexOf(tier) + 1).flatMap((each) => CONSTRUCT_MODIFICATIONS[each]);
    return pool.filter((slug) => !chosen.includes(slug) && (!NEEDS[slug] || chosen.includes(NEEDS[slug])));
}

/** Ask the GM for an unfilled slot's modification. */
async function askModification(construct, slot, chosen) {
    // Increased Size given up at the advance is "a different initial modification": not offered back.
    const swapped = construct.getFlag(LIB_ID, DEPENDENT_FLAG)?.increasedSizeSwapped;
    const offered = offeredFor(slot, chosen).filter((slug) => !(swapped && slug === "increased-size"));
    if (offered.length === 0) return null;
    const picked = await foundry.applications.api.DialogV2.wait({
        window: { title: t("Dependents.ModificationTitle", { construct: construct.name }) },
        content: `<p>${t(`Dependents.Slot.${slot}`)}</p>`,
        buttons: offered.map((slug) => ({ action: slug, label: t(`Dependents.Mod.${slug}`) })),
        rejectClose: false,
    });
    return offered.includes(picked) ? picked : null;
}

/** Fill the construct's open modification slots, asking for each. */
async function fillSlots(owner, construct) {
    const slots = { ...(construct.getFlag(LIB_ID, DEPENDENT_FLAG)?.slots ?? {}) };
    for (const slot of openSlots(owner)) {
        if (slots[slot]) continue;
        const picked = await askModification(construct, slot, Object.values(slots));
        if (!picked) break;
        slots[slot] = picked;
        // Kept the moment it is given: a later slot left unanswered must not lose this one.
        await construct.setFlag(LIB_ID, DEPENDENT_FLAG, { ...construct.getFlag(LIB_ID, DEPENDENT_FLAG), slots: { ...slots } });
    }
    return Object.values(slots);
}

const damageLabel = (type) => game.i18n.localize(CONFIG.PF2E?.damageTypes?.[type] ?? type);

async function askType(construct, question, types, current) {
    const options = types.map((type) => `<option value="${type}" ${type === current ? "selected" : ""}>${damageLabel(type)}</option>`).join("");
    return foundry.applications.api.DialogV2.prompt({
        window: { title: construct.name },
        content: `<p>${question}</p><select name="type">${options}</select>`,
        ok: { callback: (_event, button) => button.form.elements.type.value },
        rejectClose: false,
    });
}

/** The two choices made "when you first gain the companion": its size, and its agile attack's damage type. */
async function askFirst(construct, choices) {
    // A size already chosen at the advanced tier stands: only the attack's type is asked.
    const sizeAsked = !!choices.sizeAsked;
    const sizes = ["sm", "med"].map((size) => `<option value="${size}" ${size === (choices.size ?? "med") ? "selected" : ""}>${game.i18n.localize(CONFIG.PF2E.actorSizes?.[size] ?? size)}</option>`).join("");
    const types = ["slashing", "piercing"].map((type) => `<option value="${type}" ${type === (choices.secondDamage ?? "piercing") ? "selected" : ""}>${damageLabel(type)}</option>`).join("");
    return foundry.applications.api.DialogV2.prompt({
        window: { title: t("Dependents.FirstTitle", { name: construct.name }) },
        content: `<p>${t("Dependents.FirstAsk")}</p>${sizeAsked ? "" : `<div class="form-group"><label>${t("Dependents.FirstSize")}</label><select name="size">${sizes}</select></div>`}<div class="form-group"><label>${t("Dependents.FirstDamage")}</label><select name="type">${types}</select></div>`,
        ok: { callback: (_event, button) => ({ ...(sizeAsked ? {} : { size: button.form.elements.size.value }), secondDamage: button.form.elements.type.value }) },
        rejectClose: false,
    });
}

/** Bring one construct in line with its owner: its statistics and its Strikes. */
async function syncConstruct(owner, construct) {
    let choices = construct.getFlag(LIB_ID, DEPENDENT_FLAG) ?? {};
    const tier = tierOf(owner);
    // *Advanced construct companion*: "You can change your companion's Size, if you want, to either Small, Medium, or Large."
    // Asked once, when it first reaches the advanced tier.
    if (tier !== "prototype" && !choices.sizeAsked) {
        const sizes = ["sm", "med", "lg"].map((s) => `<option value="${s}" ${s === (choices.size ?? "med") ? "selected" : ""}>${game.i18n.localize(CONFIG.PF2E.actorSizes?.[s] ?? s)}</option>`).join("");
        const picked = await foundry.applications.api.DialogV2.prompt({
            window: { title: t("Dependents.SizeTitle", { name: construct.name }) },
            content: `<p>${t("Dependents.SizeAsk")}</p><select name="size">${sizes}</select>`,
            ok: { label: t("Dependents.SizeChoose"), callback: (_event, button) => button.form.elements.size.value },
            rejectClose: false,
        });
        await construct.setFlag(LIB_ID, DEPENDENT_FLAG, { ...choices, size: picked ?? choices.size ?? "med", sizeAsked: true });
        choices = construct.getFlag(LIB_ID, DEPENDENT_FLAG) ?? {};
    }
    // "Your construct companion is either Small or Medium, chosen by you when you first gain the companion" and "Its other
    // unarmed attack deals 1d6 slashing or piercing damage (choose when you first gain the companion)" — asked once (1.8.0).
    if (!choices.firstAsked) {
        const answer = await askFirst(construct, choices);
        await construct.setFlag(LIB_ID, DEPENDENT_FLAG, { ...choices, ...(answer ?? {}), firstAsked: true });
        choices = construct.getFlag(LIB_ID, DEPENDENT_FLAG) ?? {};
    }
    // A Large size chosen at advanced falls back to Medium if the tier is lost.
    const size = choices.size === "lg" && tier === "prototype" ? "med" : (choices.size ?? "med");
    // Modifications are the innovation's: a Prototype Companion's construct has none and is asked for none.
    let modifications = hasSlug(owner, "construct-innovation") ? await fillSlots(owner, construct) : [];
    // What its modifications leave to the inventor (`construct-modifications.mjs`); Increased Size swapped at the advance
    // empties its slot, which is filled again.
    const askStrikes = [{ slug: "fist", ranged: false, traits: [], label: t("Dependents.Fist") }, { slug: "spike", ranged: false, traits: ["agile", "finesse"], label: t("Dependents.Spike") },
        ...(modifications.includes("projectile-launcher") ? [{ slug: "launcher", ranged: true, traits: ["propulsive"], label: t("Dependents.Launcher") }] : [])];
    choices = await askConstructChoices(owner, construct, modifications, tier, askStrikes);
    if (hasSlug(owner, "construct-innovation") && Object.values(choices.slots ?? {}).length < modifications.length) modifications = await fillSlots(owner, construct);
    // Projectile Launcher: "1d4 bludgeoning or piercing damage (you choose when you pick this modification)" (1.8.0).
    if (modifications.includes("projectile-launcher") && !choices.launcherAsked) {
        const type = await askType(construct, t("Dependents.LauncherAsk"), ["bludgeoning", "piercing"], choices.launcherDamage ?? "bludgeoning");
        await construct.setFlag(LIB_ID, DEPENDENT_FLAG, { ...choices, launcherDamage: type ?? choices.launcherDamage ?? "bludgeoning", launcherAsked: true });
        choices = construct.getFlag(LIB_ID, DEPENDENT_FLAG) ?? {};
    }
    const stats = constructStatistics({ level: owner.level, tier, size, secondDamage: choices.secondDamage ?? "piercing", modifications,
        launcherDamage: choices.launcherDamage ?? "bludgeoning", revolutionary: hasSlug(owner, "revolutionary-innovation"),
        // The type pf2e's Offensive Boost feature records on its owner (its ChoiceSet's answer).
        // The boosts are the innovation's: a Prototype Companion's construct is a companion, not the innovation.
        offensiveBoost: hasSlug(owner, "construct-innovation") && hasSlug(owner, "offensive-boost") ? (owner.flags?.system?.inventor?.offensiveBoost ?? null) : null,
        persistentBoost: hasSlug(owner, "construct-innovation") && hasSlug(owner, "persistent-boost"),
        miracleSkills: choices.miracle?.skills ?? [], language: choices.miracle?.language ?? null, weaponry: choices.weaponry ?? null, turret: !!choices.turret });
    const system = npcSystem(stats);
    const hp = construct.system.attributes.hp;
    // A skill it no longer has is taken away: an update merges, and a Wonder Gears swapped out left its skills behind.
    const gone = Object.keys(construct._source.system?.skills ?? {}).filter((skill) => !(skill in (system.skills ?? {})));
    await construct.update({
        system: { ...foundry.utils.expandObject(system), attributes: { ...foundry.utils.expandObject(system).attributes, hp: { max: stats.hp, value: Math.min(hp?.value ?? stats.hp, stats.hp) } } },
        ...Object.fromEntries(gone.map((skill) => [`system.skills.-=${skill}`, null])),
        [`flags.${LIB_ID}.${DEPENDENT_FLAG}.tier`]: tier,
    });

    const names = { fist: t("Dependents.Fist"), spike: t("Dependents.Spike"), launcher: t("Dependents.Launcher") };
    const wanted = stats.strikes.map((strike) => meleeItem(strike, names[strike.slug] ?? strike.slug));
    const owned = construct.itemTypes.melee.filter((item) => item.getFlag(LIB_ID, "dependentStrike"));
    const updates = [];
    const creates = [];
    for (const source of wanted) {
        const current = owned.find((item) => item.getFlag(LIB_ID, "dependentStrike") === source.system.slug);
        // A damage roll it no longer has goes, as a skill does: an update merges.
        const stale = Object.keys(current?._source.system?.damageRolls ?? {}).filter((key) => !(key in source.system.damageRolls));
        if (current) updates.push({ _id: current.id, system: source.system, ...Object.fromEntries(stale.map((key) => [`system.damageRolls.-=${key}`, null])) });
        else creates.push({ ...source, flags: { [LIB_ID]: { dependentStrike: source.system.slug } } });
    }
    if (updates.length) await construct.updateEmbeddedDocuments("Item", updates);
    if (creates.length) await construct.createEmbeddedDocuments("Item", creates);
    // The owner's actions it may take instead (`minion-use.mjs`).
    await syncMinionUses(owner, construct, hasSlug(owner, "construct-innovation"));
    // Its modifications' effect and its own Transform.
    await syncModificationItems(construct, modifications);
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

/** The flag on an owner's granted Command a Construct action, holding how many actions it costs. */
export const COMMAND_FLAG = "command";

/** This turn, as a key: the encounter's round and turn, or — out of combat — the six-second round of world time. */
export function turnKey() {
    const combat = game.combat;
    return combat?.started ? `${combat.id}:${combat.round}:${combat.turn}` : `t${Math.floor(game.time.worldTime / 6)}`;
}

/** Whether the construct was Commanded this turn — what a minion's unstable action needs (INV-24h). */
export function isCommanded(construct) {
    return construct?.getFlag(LIB_ID, "commanded")?.turn === turnKey();
}

/** Grant the owner Command a Construct, for 1 action and for 2 (the construct innovation's "spend 2 actions"). */
async function grantCommand(owner) {
    const have = owner.itemTypes.action.filter((item) => item.getFlag(LIB_ID, COMMAND_FLAG));
    const wanted = [1, 2].filter((cost) => !have.some((item) => item.getFlag(LIB_ID, COMMAND_FLAG) === cost));
    if (wanted.length === 0) return;
    await owner.createEmbeddedDocuments("Item", wanted.map((cost) => ({
        type: "action",
        name: t(cost === 1 ? "Dependents.Command" : "Dependents.CommandTwo"),
        img: "icons/environment/settlement/watchtower-cliff.webp",
        system: {
            actionType: { value: "action" },
            actions: { value: cost },
            description: { value: `<p>${t(cost === 1 ? "Dependents.CommandText" : "Dependents.CommandTwoText")}</p>` },
            traits: { value: ["auditory", "concentrate"], rarity: "common" },
        },
        flags: { [LIB_ID]: { [COMMAND_FLAG]: cost } },
    })));
}

export const REPAIR_FLAG = "repairConstruct";

/**
 * Repair for the construct (1.8.0): "Restoring Hit Points to it requires using the Repair action". pf2e's Repair takes an
 * item and nothing else, so the owner is given a Repair of its own for the construct — Crafting against the standard DC of
 * the construct's level, with Repair's own outcomes (the `repair` rider, as *Haphazard Repair* uses), a repair toolkit in
 * hand as Repair needs.
 */
async function grantRepair(owner) {
    if (owner.itemTypes.action.some((item) => item.getFlag(LIB_ID, REPAIR_FLAG))) return;
    await owner.createEmbeddedDocuments("Item", [{
        type: "action",
        name: t("Dependents.Repair"),
        img: "icons/tools/hand/hammer-and-nail.webp",
        system: {
            actionType: { value: "passive" },
            actions: { value: null },
            description: { value: `<p>${t("Dependents.RepairText")}</p>` },
            traits: { value: ["exploration", "manipulate"], rarity: "common" },
        },
        flags: { [LIB_ID]: {
            [REPAIR_FLAG]: true,
            requires: { carries: ["repair-toolkit", "repair-toolkit-superb"] },
            riders: [{ event: "action-used", self: true, apply: { type: "repair", dependent: true } }],
        } },
    }]);
}

/** The owner's Overdrive, mirrored onto its construct: "your construct gains the same Overdrive benefits you do". */
async function mirrorOverdrive(effect, change) {
    const owner = effect?.parent;
    if (!owner || effect.slug !== "effect-overdrive" || !isActiveGM()) return;
    const construct = constructOf(owner);
    if (!construct) return;
    const mirror = construct.itemTypes.effect.find((e) => e.getFlag(LIB_ID, "mirrorOf") === effect.id);
    if (change === "delete") {
        if (mirror) await mirror.delete();
        return;
    }
    const source = effect.toObject();
    delete source._id;
    source.flags = foundry.utils.mergeObject(source.flags ?? {}, { [LIB_ID]: { mirrorOf: effect.id, onEnd: null } });
    if (mirror) await mirror.update({ "system.rules": source.system.rules, "system.start": source.system.start });
    else await construct.createEmbeddedDocuments("Item", [source]);
}

const pending = new Map();
/** One sync per owner at a time: a second request waits for the first, then runs once more. */
const running = new Map();

export const Dependents = {
    /** Make sure an owner's Dependents exist and match it. Safe to call often; only the active GM acts. */
    async sync(owner) {
        if (!isActiveGM() || !owner?.isOfType?.("character")) return;
        // The light mortar is the other Dependent an inventor may have (`mortar.mjs`).
        if (hasSlug(owner, "light-mortar-innovation")) {
            try { await Mortar.sync(owner); } catch (error) { console.error(`${LOG} could not bring ${owner.name}'s light mortar in step`, error); }
        }
        // *Infinite Invention*: "you can change to a different innovation … the old innovation goes" — a mortar or a construct
        // whose innovation the owner no longer has is deleted.
        const strayMortar = !hasSlug(owner, "light-mortar-innovation") ? mortarOf(owner) : null;
        const dropDependent = async (dependent) => {
            for (const token of dependent.getActiveTokens?.(true, true) ?? []) await token.delete();
            await dependent.delete();
        };
        if (strayMortar) await dropDependent(strayMortar);
        // *Prototype Companion*: "You gain a prototype construct companion" — a weapon or armor inventor's own construct.
        if (!hasSlug(owner, "construct-innovation") && !hasSlug(owner, "prototype-companion")) {
            const stray = constructOf(owner);
            if (stray) {
                await dropDependent(stray);
                await owner.unsetFlag(LIB_ID, DEPENDENTS_FLAG);
            }
            return;
        }
        const before = running.get(owner.id);
        if (before) {
            if (before.again) return before.promise;
            before.again = true;
            await before.promise;
        }
        const entry = { again: false, promise: null };
        entry.promise = Dependents.syncNow(owner).finally(() => { if (running.get(owner.id) === entry) running.delete(owner.id); });
        running.set(owner.id, entry);
        return entry.promise;
    },

    async syncNow(owner) {
        try {
            const construct = constructOf(owner) ?? (await createConstruct(owner));
            await syncConstruct(owner, construct);
            await grantCommand(owner);
            await grantRepair(owner);
            await grantCare(owner);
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

    constructOf,
    isCommanded,

    /** The use pipeline's after stage: a Command marks the construct Commanded this turn, with its actions. */
    register() {
        CastPipeline.after("a construct Commanded", 70, async (cast, item) => {
            const cost = item?.getFlag?.(LIB_ID, COMMAND_FLAG);
            if (!cost) return;
            const construct = constructOf(item.actor);
            if (!construct) return;
            const actions = cost === 2 ? 3 : 2;
            await construct.setFlag(LIB_ID, "commanded", { turn: turnKey(), actions });
            ui.notifications?.info(t("Dependents.Commanded", { construct: construct.name, actions }));
        }, { doors: ["action"] });
        MinionUse.register(turnKey);
        ConstructModifications.register(async (construct) => {
            const owner = ownerOf(construct);
            if (owner) await Dependents.sync(owner);
        });
        // "Around your innovation (if your innovation is a minion)" — an area an entry measures from the construct.
        AreaTargeting.registerOriginResolver("an area from the construct that is the innovation", 35, (actor, item) => {
            if (!configOf(item, "fromDependent")) return null;
            if (actor?.flags?.pf2e?.innovationId) return null;
            const construct = constructOf(actor);
            // …or the deployed light mortar: "the emanation is centered on your innovation".
            return construct?.getActiveTokens?.(true, false)?.[0] ?? mortarOf(actor)?.getActiveTokens?.(true, false)?.[0] ?? null;
        });
        // `strikes.apply.strike: "innovation"` — the weapon innovation's Strike, by pf2e's own `innovationId`. *Devastating
        // Weaponry*: "Make a Strike with your weapon innovation against each foe within 30 feet of you."
        RiderExtensions.registerStrikeSelector("innovation", (actor) => {
            const id = actor?.flags?.pf2e?.innovationId;
            return (id && actor.system?.actions?.find((action) => action.item?.id === id)) || null;
        });
    },

    registerHooks() {
        ConstructModifications.registerHooks();
        ConstructWall.register();
        ConstructWall.registerHooks();
        Hooks.on("createItem", (item) => mirrorOverdrive(item, "create"));
        Hooks.on("updateItem", (item) => mirrorOverdrive(item, "update"));
        Hooks.on("deleteItem", (item) => mirrorOverdrive(item, "delete"));
        Hooks.on("updateActor", (actor, changes) => {
            if (foundry.utils.hasProperty(changes, "system.details.level") || foundry.utils.hasProperty(changes, "name")) Dependents.schedule(actor);
        });
        const onItem = (item) => {
            // The class features that open a modification slot, the construct's and the light mortar's.
            const slugs = ["construct-innovation", "prototype-companion", "light-mortar-innovation", "offensive-boost", "persistent-boost", "breakthrough-innovation", "revolutionary-innovation", ...Object.values(TIER_FEATS)];
            // An action the construct may take instead, or a passive it carries, comes and goes with the owner's item.
            const shared = configOf(item, "minionUse") === true || configOf(item, "minionCarries") === true;
            if (item.parent?.isOfType?.("character") && (slugs.includes(item.slug) || shared)) Dependents.schedule(item.parent);
        };
        Hooks.on("createItem", onItem);
        Hooks.on("deleteItem", onItem);
        Hooks.once("ready", () => {
            for (const actor of game.actors.filter((a) => a.isOfType("character") && (hasSlug(a, "construct-innovation") || hasSlug(a, "prototype-companion") || hasSlug(a, "light-mortar-innovation")))) Dependents.schedule(actor);
        });
    },
};
