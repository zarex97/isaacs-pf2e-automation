import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { turnKey } from "../dependents/index.mjs";

/**
 * A corpse made to walk (1.8.0). *Galvasphere*: "inserting it into an adjacent intact Medium or Small humanoid corpse … the
 * corpse animates as a galvaheart zombie for 1 minute. The galvaheart zombie has the statistics of a zombie shambler
 * except that it's a construct instead of an undead, isn't unholy, can't be harmed by vitality energy, and is the same size
 * as the corpse … The zombie is your minion and performs the actions you choose when you Command it. If you don't Command
 * it, it takes no action."
 *
 * `animatesCorpse: { creature, name, sizes, traits, minutes, swapTraits, dropTraits, immuneTo }`: the use needs one targeted
 * corpse — a creature at 0 Hit Points or marked dead — beside the user, of one of `sizes` and with every one of `traits`.
 * A copy of `creature` stands in its space for `minutes`, the corpse's size, its traits swapped and dropped, immune to
 * `immuneTo` (and no longer weak to it), a minion; its user is granted a 1-action Command, and the minion's checks and
 * moves in an encounter are refused unless it was Commanded this turn.
 */

const KEY = "animatesCorpse";
const ANIMATED = "animatedCorpse";
const COMMAND = "commandsAnimated";
const isActiveGM = () => game.users.activeGM?.id === game.user.id;

const dead = (actor) => !!actor && ((actor.hitPoints?.value ?? 1) <= 0 || actor.statuses?.has?.("dead"));

/** Why a corpse will not do, as a lang key, or null. Pure. */
export function corpseRefusal({ targets, dead: isDead, size, traits, distance }, spec) {
    if (targets !== 1) return "Animate.OneCorpse";
    if (!isDead) return "Animate.NotCorpse";
    if (Number(distance) > 5) return "Animate.NotAdjacent";
    if (Array.isArray(spec.sizes) && !spec.sizes.includes(size)) return "Animate.Size";
    if (Array.isArray(spec.traits) && !spec.traits.every((trait) => (traits ?? []).includes(trait))) return "Animate.Traits";
    return null;
}

/** A creature's traits once animated. Pure. */
export function animatedTraits(traits, { swapTraits = {}, dropTraits = [] } = {}) {
    const out = (traits ?? []).map((trait) => swapTraits[trait] ?? trait).filter((trait) => !dropTraits.includes(trait));
    return [...new Set([...out, "minion"])];
}

async function before(item) {
    const spec = configOf(item, KEY);
    if (!spec || !item?.actor) return true;
    const targets = [...game.user.targets];
    const own = item.actor.getActiveTokens?.(true, false)?.[0];
    const corpse = targets[0];
    const key = corpseRefusal({
        targets: targets.length, dead: dead(corpse?.actor), size: corpse?.actor?.size,
        traits: corpse?.actor?.system?.traits?.value, distance: own && corpse ? own.distanceTo(corpse) : Infinity,
    }, spec);
    if (!key) return true;
    ui.notifications?.warn(t(key, { name: item.name }));
    return false;
}

async function after(_cast, item) {
    const spec = configOf(item, KEY);
    const owner = item?.actor;
    const corpse = [...game.user.targets][0];
    if (!spec || !owner || !corpse) return;
    const base = await fromUuid(spec.creature);
    if (!base) return;
    const source = base.toObject();
    delete source._id;
    source.name = spec.name ? game.i18n.localize(spec.name) : source.name;
    source.system.traits.value = animatedTraits(source.system.traits.value, spec);
    source.system.traits.size = { value: corpse.actor.size };
    const immune = [spec.immuneTo].flat().filter(Boolean);
    source.system.attributes.immunities = [...(source.system.attributes.immunities ?? []), ...immune.map((type) => ({ type }))];
    source.system.attributes.weaknesses = (source.system.attributes.weaknesses ?? []).filter((w) => !immune.includes(w.type));
    source.ownership = { ...owner.ownership };
    source.prototypeToken = { ...(source.prototypeToken ?? {}), name: source.name, actorLink: true, disposition: owner.prototypeToken?.disposition ?? 1 };
    source.flags = { ...(source.flags ?? {}), [LIB_ID]: { [ANIMATED]: { owner: owner.uuid, expiresAt: game.time.worldTime + (Number(spec.minutes) || 1) * 60 } } };
    const zombie = await Actor.create(source, { renderSheet: false });
    const tokenSource = (await zombie.getTokenDocument({ x: corpse.document.x, y: corpse.document.y })).toObject();
    await canvas.scene.createEmbeddedDocuments("Token", [tokenSource]);
    await owner.createEmbeddedDocuments("Item", [{
        type: "action", name: t("Animate.Command", { name: zombie.name }), img: item.img,
        system: { actionType: { value: "action" }, actions: { value: 1 }, traits: { value: ["auditory", "concentrate"], rarity: "common" }, description: { value: `<p>${t("Animate.CommandText", { name: zombie.name })}</p>` } },
        flags: { [LIB_ID]: { [COMMAND]: zombie.id } },
    }]);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: owner }), content: `<p>${t("Animate.Rises", { name: zombie.name, corpse: corpse.name, minutes: spec.minutes ?? 1 })}</p>` });
}

const commanded = (actor) => actor?.getFlag?.(LIB_ID, "commanded")?.turn === turnKey();
const animated = (actor) => actor?.getFlag?.(LIB_ID, ANIMATED);
const inEncounter = () => !!game.combat?.started;

async function remove(actor) {
    const record = animated(actor);
    const owner = record ? await fromUuid(record.owner) : null;
    const command = owner?.itemTypes?.action?.filter((a) => a.getFlag(LIB_ID, COMMAND) === actor.id).map((a) => a.id) ?? [];
    if (command.length) await owner.deleteEmbeddedDocuments("Item", command);
    for (const token of actor.getActiveTokens(true, true)) await token.delete().catch(() => null);
    await ChatMessage.create({ content: `<p>${t("Animate.Ends", { name: actor.name })}</p>` });
    await actor.delete();
}

export const AnimatesCorpse = {
    register() {
        CastPipeline.before("a corpse beside the user", 11, before, { doors: ["consumable"] });
        CastPipeline.after("a corpse made to walk", 46, after, { doors: ["consumable"] });
        CastPipeline.after("an animated corpse Commanded", 46, async (_cast, item) => {
            const id = item?.getFlag?.(LIB_ID, COMMAND);
            const zombie = id ? game.actors.get(id) : null;
            if (!zombie) return;
            await zombie.setFlag(LIB_ID, "commanded", { turn: turnKey(), actions: 2 });
            ui.notifications?.info(t("Animate.Commanded", { name: zombie.name }));
        }, { doors: ["action"] });
        // Uncommanded, it takes no action: its checks are refused in an encounter.
        CheckPipeline.gate("an uncommanded minion does nothing", 27, (_check, context) => {
            const actor = context?.actor;
            if (!animated(actor) || !inEncounter() || commanded(actor)) return true;
            if (context?.type === "saving-throw" || context?.type === "flat-check") return true;
            ui.notifications?.warn(t("Animate.NotCommanded", { name: actor.name }));
            return false;
        });
    },
    registerHooks() {
        Hooks.on("preMoveToken", (token, _movement, operation) => {
            if (operation?.forcedMovement || !animated(token.actor) || !inEncounter() || commanded(token.actor)) return;
            ui.notifications?.warn(t("Animate.NotCommanded", { name: token.name }));
            return false;
        });
        Hooks.on("updateWorldTime", async (now) => {
            if (!isActiveGM()) return;
            for (const actor of game.actors.filter((a) => animated(a) && now >= animated(a).expiresAt)) await remove(actor);
        });
    },
};
