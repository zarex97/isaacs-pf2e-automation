import { askOwner } from "../vanilla/would-take-damage.mjs";
import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";
import { testPredicate } from "../lib/roll-options.mjs";
import { familiarOf } from "../riders/companion.mjs";
import { Refocus } from "../economy/refocus.mjs";
import { GrantedSpells, GRANTS_KEY } from "./granted-spells.mjs";
import { RiderExtensions } from "../riders/extensions.mjs";
import { FamiliarSpells } from "./familiar-spells.mjs";

/**
 * The familiar, kept like a Dependent (Docs/adr/0009, 1.9.0).
 *
 * A familiar is pf2e's own `familiar` actor, linked to its master by `system.master.id`. Every familiar with a master is a
 * minion (Archives of Nethys, *Familiars*): its master holds a **Command a Familiar** action, and in an encounter a
 * familiar not Commanded this turn has its checks and its own moves refused. Its abilities are counted: one past the
 * master's daily number (`attributes.familiarAbilities`) is refused, and once the day's picks are made they change only at
 * the next night's rest.
 *
 * An item with the authored key `keepsFamiliar` (*Familiar (Witch)*) asks for more:
 *  - the familiar is made if its master has none, and recorded on the master;
 *  - `holdsSpells`: it holds the master's spells. A prepared entry made for it (`familiarEntry`) is the spells it knows —
 *    a spell put in the entry is learned, and refused while there is no living familiar to learn it; preparing a spell
 *    the familiar does not know is refused. The list is kept on the familiar, and carried to its replacement;
 *  - `replacedAtRest`: after it dies, the next night's rest replaces it with one that knows the same spells;
 *  - `refocusNeedsFamiliar`: its master's Refocus is refused while there is no living familiar;
 *  - an item the master holds that names `familiarAbility` (a patron) puts that ability on the familiar, always, outside
 *    the day's picks.
 *
 * Only the active GM writes.
 */
const LOG = "Isaac's PF2e Automation |";
export const KEEPER_KEY = "keepsFamiliar";
export const ABILITY_KEY = "familiarAbility";
const FAMILIAR_FLAG = "familiar";
const PATRON_FLAG = "patronAbility";
const ENTRY_FLAG = "familiarEntry";
const COMMAND_FLAG = "commandFamiliar";
const PICKS_FLAG = "familiarPicks";
const ABILITY_PACK = "pf2e.familiar-abilities";

const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;

/** The `keepsFamiliar` spec its master's items give, merged, or null. */
export function keeperOf(master) {
    const specs = (master?.items ?? []).map((item) => configOf(item, KEEPER_KEY)).filter(Boolean);
    if (specs.length === 0) return null;
    // A spec marked `overrides` — a dedication's, over the class feature it grants — is merged last, whatever the order the
    // items arrived in (1.9.0).
    const ordered = [...specs.filter((spec) => !spec?.overrides), ...specs.filter((spec) => spec?.overrides)];
    return Object.assign({}, ...ordered.map((spec) => (spec === true ? {} : spec)));
}

/** The master a familiar serves. */
export const masterOf = (familiar) => (familiar?.type === "familiar" ? familiar.master ?? game.actors.get(familiar.system?.master?.id ?? "") ?? null : null);

/** Whether a familiar is alive: it has one, its Hit Points are above 0, and it is not marked dead. */
export function isLiving(familiar) {
    if (!familiar) return false;
    if ((familiar.system?.attributes?.hp?.value ?? 1) <= 0) return false;
    return !familiar.statuses?.has?.("dead") && !familiar.getFlag?.(LIB_ID, FAMILIAR_FLAG)?.dead;
}

/** A familiar ability: an action item on a familiar whose category is `familiar`. */
export const isAbility = (item) => item?.type === "action" && item.system?.category === "familiar";

/** The slugs of the abilities the master's items say are always on (a patron's). */
export function alwaysOn(master) {
    const options = new Set(master?.getRollOptions?.(["all"]) ?? []);
    return (master?.items ?? []).map((item) => configOf(item, ABILITY_KEY)).map((spec) => {
        // `{ slug, predicate }`: a dedication's patron gives no ability (`class:witch`).
        if (spec && typeof spec === "object") return testPredicate(spec.predicate, options) ? spec.slug : null;
        return spec;
    }).filter((slug) => typeof slug === "string");
}

/** pf2e actions the master's items put on the familiar — *Spirit Familiar*'s Shed Spirit (`familiarActions`, 1.9.0). */
export const ACTIONS_KEY = "familiarActions";
const ACTION_PACK = "pf2e.actionspf2e";
export function familiarActions(master) {
    return [...(master?.items ?? [])].flatMap((item) => [configOf(item, ACTIONS_KEY)].flat()).filter((slug) => typeof slug === "string");
}

/** The creature types: an ability whose `ActorTraits` rule adds one changes the familiar's creature trait. */
const CREATURE_TYPES = new Set(["aberration", "animal", "astral", "beast", "celestial", "construct", "dragon", "dream", "elemental", "ethereal", "fey", "fiend", "fungus", "giant", "humanoid", "monitor", "ooze", "petitioner", "plant", "spirit", "time", "undead"]);

/** Whether an ability changes its creature's trait (construct, plant, …). Pure on its rules. */
export function changesCreatureTrait(rules = []) {
    return rules.some((rule) => rule?.key === "ActorTraits" && (rule.add ?? []).some((trait) => CREATURE_TYPES.has(trait)));
}

/**
 * What a familiar ability needs before it can be picked (1.9.0) — `pickRequires: { abilities, masterLevel, masterHas,
 * focusPool, slotRank, familiarTrait, cantrips, crafting }`: other abilities the familiar has (*Construct*'s Tough), the
 * master's level (*Major Resistance*, 8th), an item the master holds (*Extra Vial*'s Versatile Vials), a focus pool
 * (*Familiar Focus*), spell slots of a rank (*Spell Battery*, 4th), the familiar's creature trait as its abilities give it
 * (*Plant Form*: plant; `animal` when none changes it), prepared or repertoire cantrips (*Cantrip Connection*), a Crafting
 * rank (*Versatile Form*). The first unmet need, as a lang key and its data, or null. Pure on what it is given.
 */
export function unmetPick(spec, { familiarSlugs = [], familiarTraits = [], masterLevel = 0, masterSlugs = [], focusMax = 0, highestSlot = 0, hasCantrips = false, crafting = 0, isObject = false, landSpeed = 25 } = {}) {
    if (!spec) return null;
    // An object familiar (1.9.0, *Baba Yaga*): "the familiar need not have the tough pet ability first" (`waivedFor:
    // "object"`); "you can't select … abilities … that require movement until it has a Speed" (`needsSpeed`); "You can
    // select this ability only for object familiars" (`objectOnly`, *Animated*).
    if (spec.waivedFor === "object" && isObject) return null;
    if (spec.objectOnly && !isObject) return { key: "Familiar.ObjectOnly", data: {} };
    if (spec.needsSpeed && !(Number(landSpeed) > 0)) return { key: "Familiar.NeedsSpeed", data: {} };
    for (const slug of [spec.abilities ?? []].flat()) if (!familiarSlugs.includes(slug)) return { key: "Familiar.NeedsAbility", data: { name: slug.replace(/-/g, " ") } };
    if (Number(spec.masterLevel) > masterLevel) return { key: "Familiar.NeedsLevel", data: { level: spec.masterLevel } };
    for (const slug of [spec.masterHas ?? []].flat()) if (!masterSlugs.includes(slug)) return { key: "Familiar.NeedsMaster", data: { name: slug.replace(/-/g, " ") } };
    if (spec.focusPool && !(focusMax > 0)) return { key: "Familiar.NeedsFocus", data: {} };
    if (Number(spec.slotRank) > highestSlot) return { key: "Familiar.NeedsSlots", data: { rank: spec.slotRank } };
    if (spec.familiarTrait && !familiarTraits.includes(spec.familiarTrait)) return { key: "Familiar.NeedsTrait", data: { trait: spec.familiarTrait } };
    if (spec.cantrips && !hasCantrips) return { key: "Familiar.NeedsCantrips", data: {} };
    if (Number(spec.crafting) > crafting) return { key: "Familiar.NeedsCrafting", data: {} };
    return null;
}

/** The facts `unmetPick` reads, from a familiar and its master. */
function pickFacts(familiar, master) {
    const abilities = familiar.items.filter((i) => i.type === "action");
    const traits = abilities.flatMap((i) => (i.system?.rules ?? []).filter((r) => r.key === "ActorTraits").flatMap((r) => r.add ?? []));
    const changed = abilities.some((i) => changesCreatureTrait(i.system?.rules));
    const entries = master.itemTypes?.spellcastingEntry ?? [];
    const slotted = entries.filter((e) => e.isPrepared || e.isSpontaneous);
    const highestSlot = Math.max(0, ...slotted.flatMap((e) => Object.entries(e.system?.slots ?? {}).filter(([k, v]) => k !== "slot0" && v?.max > 0).map(([k]) => Number(k.slice(4)))));
    return {
        familiarSlugs: abilities.map((i) => i.slug),
        familiarTraits: [...traits, ...(changed ? [] : ["animal"])],
        masterLevel: master.level ?? 0,
        masterSlugs: (master.items ?? []).map((i) => i.slug),
        focusMax: master.system?.resources?.focus?.max ?? 0,
        highestSlot,
        // A repertoire holds cantrips without slots for them (1.9.0).
        hasCantrips: slotted.some((e) => e.isSpontaneous || (e.system?.slots?.slot0?.max ?? 0) > 0),
        crafting: master.skills?.crafting?.rank ?? 0,
        isObject: familiar.getFlag(LIB_ID, "objectFamiliar") === true,
        landSpeed: familiar.system?.movement?.speeds?.land?.value ?? 25,
    };
}

/** The rank of *Spell Battery*'s slot: the one chosen, if at least `below` under the highest, else that highest allowed. Pure. */
export function batteryRank(top, below, chosen) {
    const most = top - below;
    const asked = Number(chosen);
    return asked >= 1 && asked <= most ? asked : most;
}

/** Whether one more chosen ability fits the day's number, given what the familiar has. Pure. */
export function fitsCount({ chosen, count }) {
    return chosen < count;
}

/** The day's number of chosen abilities: the master's count, less one slot for each always-on ability it holds. */
export function chosenCount(master, familiar) {
    const total = Number(master?.system?.attributes?.familiarAbilities?.value ?? master?.attributes?.familiarAbilities?.value ?? 0);
    const kept = (familiar?.items ?? []).filter((item) => isAbility(item) && item.getFlag(LIB_ID, PATRON_FLAG)).length;
    return Math.max(0, total - kept);
}

/** The entry that holds the familiar's spells. */
/** The flag on a spell put in the entry by a slot swap (`dependents/swaps-slot.mjs`): prepared, not learned. */
const SWAPPED_IN = "swappedInBy";

export const familiarEntryOf = (master) => master?.itemTypes?.spellcastingEntry?.find((entry) => entry.getFlag(LIB_ID, ENTRY_FLAG)) ?? null;

/** The spells the familiar knows, by source id. */
export function knownSpells(familiar) {
    return familiar?.getFlag?.(LIB_ID, FAMILIAR_FLAG)?.spells ?? [];
}

const sourceIdOf = (item) => item?._stats?.compendiumSource ?? item?.flags?.core?.sourceId ?? item?.sourceId ?? item?.uuid ?? null;

/**
 * The slots a multiclass archetype's spellcasting gives (Player Core's Basic, Expert and Master Spellcasting Feat benefits):
 * one cantrip; with `basic`, a 1st-rank slot at 4th level, 2nd at 6th, 3rd at 8th; `expert`, 4th at 12th, 5th at 14th,
 * 6th at 16th; `master`, 7th at 18th, 8th at 20th; `breadth` one more of every rank but the two highest. Pure.
 */
export function archetypeSlotsAt(level, { basic = false, expert = false, master = false, breadth = false } = {}) {
    const slots = { 0: 1 };
    const ranks = [[basic, [[1, 4], [2, 6], [3, 8]]], [expert, [[4, 12], [5, 14], [6, 16]]], [master, [[7, 18], [8, 20]]]];
    for (const [held, steps] of ranks) if (held) for (const [rank, at] of steps) if (level >= at) slots[rank] = 1;
    if (breadth) {
        const top = Object.keys(slots).map(Number).filter((r) => r > 0).sort((a, b) => b - a).slice(0, 2);
        for (const rank of Object.keys(slots).map(Number)) if (rank > 0 && !top.includes(rank)) slots[rank] += 1;
    }
    return slots;
}

/** The spell slots a full prepared caster has at a level: `{ 0: cantrips, 1: n, … }` (Player Core's table). Pure. */
export function slotsAt(level) {
    const slots = { 0: 5 };
    const top = Math.min(9, Math.ceil(level / 2));
    for (let rank = 1; rank <= top; rank++) {
        const reachedAt = rank * 2 - 1;
        slots[rank] = level > reachedAt ? 3 : 2;
    }
    if (level >= 19) slots[10] = 1;
    return slots;
}

async function abilitySource(slug, packId = ABILITY_PACK) {
    const pack = game.packs.get(packId);
    const index = await pack?.getIndex({ fields: ["system.slug"] });
    const entry = index?.find((e) => e.system?.slug === slug);
    if (!entry) return null;
    const source = (await pack.getDocument(entry._id)).toObject();
    delete source._id;
    source._stats = { ...(source._stats ?? {}), compendiumSource: `Compendium.${packId}.Item.${entry._id}` };
    return source;
}

async function createFamiliar(master, previous = null) {
    const familiar = await Actor.create({
        name: previous?.name ?? t("Familiar.Name", { actor: master.name }),
        type: "familiar",
        img: previous?.img ?? "icons/creatures/mammals/cat-hunched-glowing-red.webp",
        system: { master: { id: master.id, ability: keeperOf(master)?.attribute ?? null } },
        ownership: foundry.utils.deepClone(master.ownership),
        prototypeToken: { actorLink: true, disposition: master.prototypeToken?.disposition ?? 1, name: previous?.name ?? t("Familiar.Name", { actor: master.name }) },
        flags: { [LIB_ID]: { [FAMILIAR_FLAG]: { owner: master.uuid, spells: knownSpells(previous) } } },
    }, { renderSheet: false });
    await master.setFlag(LIB_ID, "dependents", { ...(master.getFlag(LIB_ID, "dependents") ?? {}), familiar: familiar.id });
    return familiar;
}

/** The always-on abilities put on the familiar, and any it no longer holds taken off. */
async function syncAlwaysOn(master, familiar) {
    const abilities = alwaysOn(master);
    const actions = familiarActions(master);
    const wanted = [...abilities, ...actions];
    const held = familiar.items.filter((item) => item.getFlag(LIB_ID, PATRON_FLAG));
    const stale = held.filter((item) => !wanted.includes(item.slug)).map((item) => item.id);
    if (stale.length) await familiar.deleteEmbeddedDocuments("Item", stale, { [LIB_ID]: { keeper: true } });
    const missing = [];
    for (const slug of wanted.filter((s) => !held.some((item) => item.slug === s))) {
        const source = await abilitySource(slug, abilities.includes(slug) ? ABILITY_PACK : ACTION_PACK);
        if (!source) continue;
        source.flags = foundry.utils.mergeObject(source.flags ?? {}, { [LIB_ID]: { [PATRON_FLAG]: true } });
        missing.push(source);
    }
    if (missing.length) await familiar.createEmbeddedDocuments("Item", missing, { [LIB_ID]: { keeper: true } });
}

/** The entry that holds the familiar's spells: made if missing, its slots following the master's level. */
async function syncEntry(master, keeper) {
    if (!keeper.holdsSpells) return null;
    const tradition = master.system?.proficiencies?.aliases?.[keeper.holdsSpells] ?? keeper.tradition ?? "arcane";
    let entry = familiarEntryOf(master);
    // A dedication's entry (`slots: "archetype"`) follows the archetype's spellcasting feats, by their authored benefit.
    const benefits = new Set((master.items ?? []).map((item) => configOf(item, "spellcastingBenefit")).filter(Boolean));
    const slots = keeper.slots === "archetype"
        ? archetypeSlotsAt(master.level ?? 1, { basic: benefits.has("basic"), expert: benefits.has("expert"), master: benefits.has("master"), breadth: (master.items ?? []).some((item) => configOf(item, "spellcastingBreadth") === true) })
        : slotsAt(master.level ?? 1);
    // *Cantrip Expansion*: "Your prepared spellcasting has two additional cantrip slots" — `extraCantrips` (1.9.0). A master
    // ability on the familiar counts as the master's own: *Cantrip Connection*'s cantrip, *Spell Battery*'s slot.
    const familiar = familiarOf(master);
    const holders = [...(master.items ?? []), ...(familiar?.items ?? [])];
    slots[0] += holders.reduce((sum, item) => sum + (Number(configOf(item, "extraCantrips")) || 0), 0);
    // *Spell Battery*: "one additional spell slot at least 3 ranks lower than your highest-rank spell slot" —
    // `extraSlotBelow: 3`, put at that rank (1.9.0).
    const top = Math.max(0, ...Object.keys(slots).map(Number).filter((rank) => rank > 0 && slots[rank] > 0));
    for (const holder of holders.filter((item) => Number(configOf(item, "extraSlotBelow")) > 0)) {
        // "At least 3 ranks lower": the rank asked as the ability arrived, when it is still that low (1.9.0); else the highest allowed.
        const rank = batteryRank(top, Number(configOf(holder, "extraSlotBelow")), holder.getFlag?.(LIB_ID, "batteryRank"));
        // "You can't use 10th-rank slots with abilities that give you more spell slots" (Player Core).
        if (rank >= 1 && rank < 10) slots[rank] = (slots[rank] ?? 0) + 1;
    }
    // *Patron's Truth*: "You gain a second 10th-rank spell slot" — `extraSlots: { <rank>: n }`, added only to a rank the
    // entry already has (1.9.0).
    for (const extra of holders.map((item) => configOf(item, "extraSlots")).filter((e) => e && typeof e === "object")) {
        for (const [rank, n] of Object.entries(extra)) if ((slots[rank] ?? 0) > 0) slots[rank] += Number(n) || 0;
    }
    const slotData = Object.fromEntries(Array.from({ length: 12 }, (_, rank) => {
        const max = slots[rank] ?? 0;
        const prepared = entry?.system?.slots?.[`slot${rank}`]?.prepared ?? [];
        return [`slot${rank}`, { max, value: max, prepared: [...prepared.slice(0, max), ...Array.from({ length: Math.max(0, max - prepared.length) }, () => ({ id: null, expended: false }))] }];
    }));
    if (!entry) {
        [entry] = await master.createEmbeddedDocuments("Item", [{
            type: "spellcastingEntry",
            name: t("Familiar.Entry", { tradition: game.i18n.localize(CONFIG.PF2E?.magicTraditions?.[tradition] ?? tradition) }),
            system: { prepared: { value: "prepared" }, tradition: { value: tradition }, ability: { value: keeper.attribute ?? "int" }, proficiency: { value: 1 }, slots: slotData },
            flags: { [LIB_ID]: { [ENTRY_FLAG]: true } },
        }]);
        return entry;
    }
    const changed = Object.entries(slotData).some(([key, data]) => entry.system.slots?.[key]?.max !== data.max) || entry.system.tradition?.value !== tradition;
    if (changed) await entry.update({ "system.slots": slotData, "system.tradition.value": tradition }, { [LIB_ID]: { keeper: true } });
    // Its proficiency is the character's spellcasting one: a class slug would read the class DC's rank, which a witch never raises.
    if (entry.system.proficiency?.slug) await entry.update({ "system.proficiency.slug": null }, { [LIB_ID]: { keeper: true } });
    return entry;
}

/** Every spell in the entry is known by the familiar: what was there before the keeper came is learned once. */
async function syncKnown(familiar, entry) {
    if (!entry || !familiar) return;
    const known = new Set(knownSpells(familiar));
    const inEntry = entry.spells?.contents ?? entry.actor.itemTypes.spell.filter((spell) => spell.system?.location?.value === entry.id);
    // A spell swapped into a slot by communion (*Rites of Convocation*) is cast from the entry, never learned.
    const learned = inEntry.filter((spell) => !spell.getFlag?.(LIB_ID, SWAPPED_IN)).map(sourceIdOf).filter((id) => id && !known.has(id));
    if (learned.length === 0) return;
    await familiar.setFlag(LIB_ID, FAMILIAR_FLAG, { ...(familiar.getFlag(LIB_ID, FAMILIAR_FLAG) ?? {}), spells: [...known, ...learned] });
}

async function grantCommand(master) {
    if (master.itemTypes.action.some((item) => item.getFlag(LIB_ID, COMMAND_FLAG))) return;
    await master.createEmbeddedDocuments("Item", [{
        type: "action",
        name: t("Familiar.Command"),
        img: "icons/creatures/birds/raptor-owl-flying-moon.webp",
        system: {
            actionType: { value: "action" },
            actions: { value: 1 },
            description: { value: `<p>${t("Familiar.CommandText")}</p>` },
            traits: { value: ["auditory", "concentrate"], rarity: "common" },
        },
        flags: { [LIB_ID]: { [COMMAND_FLAG]: true } },
    }]);
}

/**
 * This turn, as a key: the round and turn of the encounter the familiar or its master is in — not `game.combat`, which is
 * whichever encounter the GM is looking at — or out of combat a six-second round of world time.
 */
export function turnKey(familiar = null) {
    const master = familiar ? masterOf(familiar) : null;
    const combat = game.combats?.find((c) => c.started && c.combatants.some((x) => x.actor && (x.actor === familiar || x.actor === master)))
        ?? game.combat;
    return combat?.started ? `${combat.id}:${combat.round}:${combat.turn}` : `t${Math.floor(game.time.worldTime / 6)}`;
}
export const isCommanded = (familiar) => familiar?.getFlag?.(LIB_ID, "commanded")?.turn === turnKey(familiar);
const inEncounterOf = (actor) => !!game.combats?.some((c) => c.started && c.combatants.some((combatant) => combatant.actor === actor || combatant.actor === masterOf(actor)));

const running = new Map();

/**
 * `actsUncommanded: true` on a familiar ability (1.9.0) — *Independent*: "In an encounter, if you don't Command your
 * familiar, it still gains 1 action each round." The first check or move an uncommanded familiar makes in a round goes
 * ahead; the next is refused. A Command still gives it its two.
 */
const independentSpent = new Map();
export function independentAction(familiar) {
    if (!familiar?.items?.some((i) => configOf(i, "actsUncommanded") === true)) return false;
    const round = turnKey(familiar).split(":").slice(0, 2).join(":");
    if (familiar.getFlag(LIB_ID, "independentAction") === round || independentSpent.get(familiar.id) === round) return false;
    independentSpent.set(familiar.id, round);
    if (game.users?.activeGM?.id === game.user?.id || familiar.isOwner) void familiar.setFlag(LIB_ID, "independentAction", round);
    ui.notifications?.info(t("Familiar.Independent", { familiar: familiar.name }));
    return true;
}

export const Familiar = {
    keeperOf,
    familiarOf,
    isLiving,
    knownSpells,
    slotsAt,

    /** Bring a master's familiar in step: made if kept and missing, its always-on abilities, its entry, its Command. */
    async sync(master) {
        if (!isActiveGM() || !master?.isOfType?.("character")) return;
        // One sync per master at a time: a request while one runs waits for it, then runs once more.
        const before = running.get(master.id);
        if (before) {
            if (before.again) return before.promise;
            before.again = true;
            await before.promise;
        }
        const job = { again: false, promise: null };
        job.promise = (async () => {
            const keeper = keeperOf(master);
            let familiar = familiarOf(master);
            if (!familiar && keeper) familiar = await createFamiliar(master);
            if (!familiar) return;
            if (familiar.getFlag(LIB_ID, FAMILIAR_FLAG)?.owner !== master.uuid) {
                await familiar.setFlag(LIB_ID, FAMILIAR_FLAG, { ...(familiar.getFlag(LIB_ID, FAMILIAR_FLAG) ?? {}), owner: master.uuid });
            }
            await grantCommand(master);
            if (!keeper) return syncAlwaysOn(master, familiar);
            // "use your spellcasting attribute modifier + your level … if it's higher": pf2e's own master attribute.
            if (keeper.attribute && familiar.system?.master?.ability !== keeper.attribute) await familiar.update({ "system.master.ability": keeper.attribute });
            await syncAlwaysOn(master, familiar);
            const entry = await syncEntry(master, keeper);
            await GrantedSpells.sync(master, { familiarEntry: entry, tradition: master.system?.proficiencies?.aliases?.[keeper.holdsSpells] ?? keeper.tradition ?? null });
            await syncKnown(familiar, entry);
            await FamiliarSpells.learn(master, familiar, entry, keeper.learns);
        })().catch((error) => console.error(`${LOG} could not bring ${master.name}'s familiar in step`, error)).finally(() => { if (running.get(master.id) === job) running.delete(master.id); });
        running.set(master.id, job);
        return job.promise;
    },

    /** The night's rest: a dead kept familiar is replaced, knowing the same spells; the day's picks open again. */
    async rest(master) {
        if (!isActiveGM() || !master?.isOfType?.("character")) return;
        const keeper = keeperOf(master);
        let familiar = familiarOf(master);
        if (familiar && keeper?.replacedAtRest && !isLiving(familiar)) {
            const previous = familiar;
            for (const token of previous.getActiveTokens?.(true, true) ?? []) await token.delete().catch(() => null);
            familiar = await createFamiliar(master, previous);
            await previous.delete();
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: master }), content: `<p>${t("Familiar.Replaced", { actor: master.name, familiar: familiar.name })}</p>` });
        } else if (familiar && !isLiving(familiar) && familiar.items.some((i) => configOf(i, "revivesAtRest") === true)) {
            // `revivesAtRest` (1.9.0) — *Mass-Produced*: "If your shikigami dies, you can rebind its spirit to another paper doll
            // during your next daily preparations." Asked; yes brings the same familiar back, abilities and all.
            const answer = await askOwner(master, {
                actorName: master.name, itemName: familiar.name, amount: 0, choices: ["revive"],
                labels: { revive: t("Familiar.Revive") }, question: t("Familiar.ReviveQuestion", { familiar: familiar.name }),
            });
            if (answer === "revive") {
                await familiar.update({ "system.attributes.hp.value": familiar.system.attributes.hp.max });
                const dead = familiar.itemTypes.condition.filter((c) => ["dying", "unconscious", "wounded"].includes(c.slug)).map((c) => c.id);
                if (dead.length) await familiar.deleteEmbeddedDocuments("Item", dead);
                for (const token of familiar.getActiveTokens?.(true, false) ?? []) {
                    if (token.document.hasStatusEffect?.("dead")) await familiar.toggleStatusEffect?.("dead", { active: false, overlay: true });
                }
                await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: master }), content: `<p>${t("Familiar.Revived", { actor: master.name, familiar: familiar.name })}</p>` });
            }
        }
        if (familiar) await familiar.setFlag(LIB_ID, PICKS_FLAG, { open: true, at: game.time.worldTime });
        await Familiar.sync(master);
    },

    register() {
        // Command a Familiar: the familiar may act this turn.
        CastPipeline.after("a familiar Commanded", 71, async (_cast, item) => {
            if (!item?.getFlag?.(LIB_ID, COMMAND_FLAG)) return;
            const familiar = familiarOf(item.actor);
            if (!familiar) return;
            await familiar.setFlag(LIB_ID, "commanded", { turn: turnKey(familiar), actions: 2 });
            ui.notifications?.info(t("Familiar.Commanded", { familiar: familiar.name }));
        }, { doors: ["action"] });
        // `commandsFamiliar: true` — the use is a Command of the holder's familiar (*Patron's Puppet*: "You Command your
        // familiar … Your Command does not have the auditory or concentrate traits"), on every door (1.9.0).
        CastPipeline.after("a use that Commands the familiar", 71, async (_cast, item) => {
            if (configOf(item, "commandsFamiliar") !== true) return;
            const familiar = familiarOf(item.actor);
            if (!isLiving(familiar)) return;
            await familiar.setFlag(LIB_ID, "commanded", { turn: turnKey(familiar), actions: 2 });
            ui.notifications?.info(t("Familiar.Commanded", { familiar: familiar.name }));
        }, { doors: ["spell", "action", "feat"] });
        CastPipeline.before("a Command needs a familiar", 12, (item) => {
            if (configOf(item, "commandsFamiliar") === true) {
                if (isLiving(familiarOf(item.actor))) return true;
                ui.notifications?.warn(t("Familiar.NoneToCommand", { actor: item.actor?.name ?? "" }));
                return false;
            }
            if (!item?.getFlag?.(LIB_ID, COMMAND_FLAG)) return true;
            const familiar = familiarOf(item.actor);
            if (isLiving(familiar)) return true;
            ui.notifications?.warn(t("Familiar.NoneToCommand", { actor: item.actor?.name ?? "" }));
            return false;
        }, { doors: ["action", "spell", "feat"] });
        // Uncommanded, it takes no action in an encounter: its checks are refused (not its saves, nor a flat check).
        CheckPipeline.gate("an uncommanded familiar does nothing", 28, (_check, context) => {
            const actor = context?.actor;
            if (actor?.type !== "familiar" || !masterOf(actor) || !inEncounterOf(actor) || isCommanded(actor)) return true;
            if (["saving-throw", "flat-check", "initiative"].includes(context?.type)) return true;
            if (independentAction(actor)) return true;
            ui.notifications?.warn(t("Familiar.NotCommanded", { familiar: actor.name }));
            return false;
        });
        // "A pet can't take attack actions except to Escape or Force Open"; manipulate actions need Manual Dexterity.
        CheckPipeline.gate("what a familiar cannot do", 29, (_check, context) => {
            const actor = context?.actor;
            if (actor?.type !== "familiar" || !masterOf(actor)) return true;
            const options = context?.options instanceof Set ? context.options : new Set(context?.options ?? []);
            const traits = (context?.traits ?? []).map((trait) => trait?.name ?? trait);
            const has = (trait) => traits.includes(trait) || options.has(`item:trait:${trait}`) || options.has(`action:trait:${trait}`);
            const exempt = ["action:escape", "action:force-open"].some((option) => options.has(option));
            if ((has("attack") || context?.type === "attack-roll") && !exempt) {
                ui.notifications?.warn(t("Familiar.NoAttacks", { familiar: actor.name }));
                return false;
            }
            if (has("manipulate") && !actor.items.some((item) => item.slug === "manual-dexterity")) {
                ui.notifications?.warn(t("Familiar.NoHands", { familiar: actor.name }));
                return false;
            }
            return true;
        });
        // A familiar has no DC of its own: its abilities' saves are against its master's — "the higher of your class DC or
        // spell DC" unless the ability names one (`"spell"`, `"class"`).
        RiderExtensions.registerDcResolver("a familiar's master's DC", 4, (dc, context) => {
            const familiar = context?.originActor;
            if (familiar?.type !== "familiar") return undefined;
            const master = masterOf(familiar);
            if (!master) return undefined;
            const classDC = master.classDC?.dc?.value ?? null;
            const spellDC = Math.max(0, ...master.itemTypes.spellcastingEntry.map((entry) => entry.statistic?.dc?.value ?? 0)) || null;
            if (dc === "class") return classDC;
            if (dc === "spell") return spellDC;
            if (dc === undefined || dc === null || dc === "higher") return Math.max(classDC ?? 0, spellDC ?? 0) || null;
            return undefined;
        });
        // A familiar's action with a frequency — *Patron's Claim* "once per hour" — is spent when the familiar uses it and
        // refused at zero: pf2e spends a frequency only from a character sheet's use button, and a familiar's has none.
        // `economy/recharge.mjs` refills it as world time passes.
        // Before it is aimed (area targeting is 10): a refused use places no area.
        CastPipeline.before("a familiar's frequency", 3, (item) => {
            const frequency = item?.system?.frequency;
            if (item?.actor?.type !== "familiar" || typeof frequency?.value !== "number") return true;
            if (frequency.value > 0) return true;
            ui.notifications?.warn(t("Familiar.NoUses", { familiar: item.actor.name, name: item.name }));
            return false;
        }, { doors: ["action", "feat"] });
        CastPipeline.after("a familiar's frequency", 14, async (_cast, item) => {
            const frequency = item?.system?.frequency;
            if (item?.actor?.type !== "familiar" || typeof frequency?.value !== "number" || frequency.value <= 0) return;
            await item.update({ "system.frequency.value": frequency.value - 1 });
        }, { doors: ["action", "feat"] });
        // A witch's Refocus is a commune with the familiar.
        Refocus.registerRequirement("a living familiar to commune with", (actor) => {
            const keeper = keeperOf(actor);
            if (!keeper?.refocusNeedsFamiliar) return null;
            return isLiving(familiarOf(actor)) ? null : t("Familiar.NoneToCommune");
        });
    },

    registerHooks() {
        Hooks.on("preMoveToken", (token, _movement, operation) => {
            const actor = token.actor;
            // A move a rider makes for it (1.9.0) — *Familiar of Nimble Flight*'s Fly, its master's hex at work — is no action of its own.
            if (operation?.forcedMovement || operation?.riderMove || actor?.type !== "familiar" || !masterOf(actor) || !inEncounterOf(actor) || isCommanded(actor)) return;
            if (independentAction(actor)) return;
            ui.notifications?.warn(t("Familiar.NotCommanded", { familiar: token.name }));
            return false;
        });
        // The day's count: an ability past it is refused; a pick changed outside a night's rest is refused.
        Hooks.on("preCreateItem", (item, _data, options) => {
            const familiar = item.parent;
            if (familiar?.type !== "familiar" || !isAbility(item) || options?.[LIB_ID]?.keeper) return undefined;
            const master = masterOf(familiar);
            if (!master) return undefined;
            // What the ability needs before it can be picked.
            const unmet = unmetPick(configOf(item, "pickRequires"), pickFacts(familiar, master));
            if (unmet) {
                ui.notifications?.warn(t("Familiar.PickRefused", { name: item.name, reason: t(unmet.key, unmet.data) }));
                return false;
            }
            // "A familiar can have no more than one ability that changes its creature trait."
            if (changesCreatureTrait(item.system?.rules) && familiar.items.some((i) => isAbility(i) && changesCreatureTrait(i.system?.rules))) {
                ui.notifications?.warn(t("Familiar.OneTraitChange", { familiar: familiar.name }));
                return false;
            }
            const chosen = familiar.items.filter((i) => isAbility(i) && !i.getFlag(LIB_ID, PATRON_FLAG)).length;
            const count = chosenCount(master, familiar);
            if (fitsCount({ chosen, count })) return undefined;
            ui.notifications?.warn(t("Familiar.TooMany", { familiar: familiar.name, count }));
            return false;
        });
        Hooks.on("preDeleteItem", (item, options) => {
            const familiar = item.parent;
            if (familiar?.type !== "familiar" || !isAbility(item) || options?.[LIB_ID]?.keeper) return undefined;
            if (item.getFlag(LIB_ID, PATRON_FLAG)) {
                ui.notifications?.warn(t("Familiar.AlwaysOn", { name: item.name }));
                return false;
            }
            if (!masterOf(familiar) || familiar.getFlag(LIB_ID, PICKS_FLAG)?.open !== false) return undefined;
            ui.notifications?.warn(t("Familiar.PicksMade", { familiar: familiar.name }));
            return false;
        });
        // A pick made closes the day's picks once the count is full.
        Hooks.on("createItem", (item) => {
            const familiar = item.parent;
            if (!isActiveGM() || familiar?.type !== "familiar" || !isAbility(item)) return;
            const master = masterOf(familiar);
            const chosen = familiar.items.filter((i) => isAbility(i) && !i.getFlag(LIB_ID, PATRON_FLAG)).length;
            if (master && chosen >= chosenCount(master, familiar)) familiar.setFlag(LIB_ID, PICKS_FLAG, { open: false, at: game.time.worldTime });
        });
        // A spell put in the familiar's entry is learned; with no living familiar there is nobody to learn it.
        Hooks.on("preCreateItem", (item, data, options) => {
            if (item.type !== "spell" || options?.[LIB_ID]?.keeper) return undefined;
            const master = item.parent;
            const entry = master?.items?.get?.(data?.system?.location?.value ?? "");
            if (!entry?.getFlag?.(LIB_ID, ENTRY_FLAG)) return undefined;
            // "Focus spells don't require spell slots, and you can't cast them using spell slots": a hex or a focus spell
            // is not put in the prepared entry (1.9.0).
            const traits = item.system?.traits?.value ?? [];
            if (traits.includes("focus") || traits.includes("hex")) {
                ui.notifications?.warn(t("Familiar.NoFocusInSlots", { name: item.name }));
                return false;
            }
            if (isLiving(familiarOf(master))) return undefined;
            ui.notifications?.warn(t("Familiar.NoneToLearn", { actor: master.name, name: item.name }));
            return false;
        });
        Hooks.on("createItem", (item) => {
            if (!isActiveGM() || item.type !== "spell") return;
            const master = item.parent;
            const entry = familiarEntryOf(master);
            if (!entry || item.system?.location?.value !== entry.id) return;
            const familiar = familiarOf(master);
            if (familiar) syncKnown(familiar, entry).catch((error) => console.error(`${LOG} a familiar learning a spell`, error));
        });
        // Preparing a spell the familiar does not know is refused.
        Hooks.on("preUpdateItem", (entry, change) => {
            if (entry.type !== "spellcastingEntry" || !entry.getFlag(LIB_ID, ENTRY_FLAG)) return undefined;
            const slots = change?.system?.slots;
            if (!slots) return undefined;
            const master = entry.actor;
            const known = new Set(knownSpells(familiarOf(master)));
            for (const [key, slot] of Object.entries(slots)) {
                for (const prepared of slot?.prepared ?? []) {
                    if (!prepared?.id) continue;
                    if ((entry.system.slots?.[key]?.prepared ?? []).some((p) => p?.id === prepared.id)) continue;
                    const spell = master.items.get(prepared.id);
                    // A spell that is not the master's own — another witch's familiar's — is not one this familiar knows.
                    if (!spell) {
                        ui.notifications?.warn(t("Familiar.NotTheirs"));
                        return false;
                    }
                    if (known.has(sourceIdOf(spell)) || spell.getFlag(LIB_ID, SWAPPED_IN)) continue;
                    ui.notifications?.warn(t("Familiar.Unknown", { name: spell.name }));
                    return false;
                }
            }
            return undefined;
        });
        Hooks.on("pf2e.restForTheNight", (actor) => void Familiar.rest(actor));
        // An effect whose origin is a familiar — *Familiar of Balanced Luck*'s "until the start of your next turn" — is
        // expired by pf2e on the master's turn and never removed: pf2e removes it at its origin's turn, and a familiar has
        // none. The master's turn start and end take them away (1.9.0).
        const sweep = async (combatant, when) => {
            const master = combatant?.actor;
            if (!isActiveGM() || !master?.isOfType?.("character")) return;
            const origins = new Set(game.actors.filter((a) => a.type === "familiar" && a.system?.master?.id === master.id).map((a) => a.uuid));
            if (origins.size === 0) return;
            for (const token of combatant.parent?.scene?.tokens ?? canvas.scene?.tokens ?? []) {
                const actor = token.actor;
                // pf2e counts the rounds down but expires a turn-start effect only at its origin's turn, which never comes.
                const due = (e) => e.isExpired || (e.system?.duration?.expiry === when && (e.remainingDuration?.remaining ?? 1) <= 0);
                const ids = (actor?.itemTypes?.effect ?? []).filter((e) => origins.has(e.system?.context?.origin?.actor) && due(e)).map((e) => e.id);
                if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
            }
        };
        Hooks.on("pf2e.startTurn", (combatant) => void sweep(combatant, "turn-start"));
        Hooks.on("pf2e.endTurn", (combatant) => void sweep(combatant, "turn-end"));
        const schedule = (actor) => {
            if (actor?.isOfType?.("character") && (keeperOf(actor) || familiarOf(actor))) Familiar.sync(actor);
        };
        // A familiar's master ability that changes the kept entry: the master is brought in step.
        const onFamiliarItem = (item) => {
            if (item.parent?.type === "familiar" && (configOf(item, "extraCantrips") || configOf(item, "extraSlotBelow"))) schedule(masterOf(item.parent));
        };
        Hooks.on("createItem", onFamiliarItem);
        Hooks.on("deleteItem", onFamiliarItem);
        Hooks.on("updateItem", (item, changes) => { if (foundry.utils.hasProperty(changes, `flags.${LIB_ID}.batteryRank`)) onFamiliarItem(item); });
        // *Spell Battery* (1.9.0): its creator picks the slot's rank, from 1st to 3 below the master's highest.
        Hooks.on("createItem", async (item, _options, userId) => {
            const below = Number(configOf(item, "extraSlotBelow"));
            if (userId !== game.user.id || item.parent?.type !== "familiar" || !(below > 0)) return;
            const entry = familiarEntryOf(masterOf(item.parent));
            const top = Math.max(0, ...Object.entries(entry?.system?.slots ?? {}).filter(([k, v]) => k !== "slot0" && v?.max > 0).map(([k]) => Number(k.slice(4))));
            const most = Math.min(9, top - below);
            if (most <= 1) return;
            const rank = await foundry.applications.api.DialogV2.wait({
                window: { title: item.name }, content: `<p>${t("Familiar.BatteryRank", { most })}</p>`,
                buttons: Array.from({ length: most }, (_, i) => ({ action: String(most - i), label: String(most - i) })), rejectClose: false,
            });
            if (Number(rank) >= 1) await item.setFlag(LIB_ID, "batteryRank", Number(rank));
        });
        Hooks.on("createItem", (item) => {
            if (configOf(item, KEEPER_KEY) || configOf(item, ABILITY_KEY) || configOf(item, ACTIONS_KEY) || configOf(item, GRANTS_KEY) || configOf(item, "extraCantrips") || configOf(item, "extraSlots") || configOf(item, "spellcastingBenefit") || configOf(item, "spellcastingBreadth")) schedule(item.parent);
        });
        Hooks.on("deleteItem", (item) => {
            if (configOf(item, ABILITY_KEY) || configOf(item, ACTIONS_KEY) || configOf(item, GRANTS_KEY) || configOf(item, "extraCantrips") || configOf(item, "extraSlots") || configOf(item, "spellcastingBenefit") || configOf(item, "spellcastingBreadth")) schedule(item.parent);
        });
        Hooks.on("updateActor", (actor, changes) => {
            if (foundry.utils.hasProperty(changes, "system.details.level")) schedule(actor);
            // A familiar given a master is that master's: the Command arrives.
            if (actor.type === "familiar" && foundry.utils.hasProperty(changes, "system.master.id")) schedule(masterOf(actor));
        });
        Hooks.on("createActor", (actor) => {
            if (actor.type === "familiar") schedule(masterOf(actor));
        });
        Hooks.once("ready", () => {
            if (!isActiveGM()) return;
            for (const actor of game.actors.filter((a) => a.isOfType("character"))) schedule(actor);
        });
    },
};
