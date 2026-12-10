import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { encounterOf } from "../lib/encounter-damage.mjs";
import { Relay } from "../riders/relay.mjs";

/**
 * Things that take minutes to put on, and come off with what they carry (1.8.0).
 *
 * `setupTime: { minutes, on, bareShield, recordsAttacher }` — *Ablative Armor Plating*'s "The process of attaching the
 * plating takes 10 minutes", *Blast Boots*' "Inserting them and aligning them properly takes 1 minute". With `on: "use"`
 * (the default) the use itself is the attaching; with `on: "equip"` putting the item on is, and its Activate is a
 * separate act. Either way it is refused in an encounter its holder is fighting, and the world's clock is moved on by
 * the minutes it took. `bareShield`: the shield it goes on may carry nothing else — *Ablative Shield Plating*'s "you
 * can't attach ablative shield plating to a shield that has any other attached item". `recordsAttacher`: whoever
 * attached it is asked for and kept on the item — *Electromuscular Stimulator*'s "using the Crafting modifier of the
 * creature who attached the stimulator to you", read by a `contest` rider's `rolledBy: "attacher"`.
 *
 * A rider effect with `withItem: "armor" | "shield"` ends when that armor or shield is taken off or goes — "Removing the
 * plating early destroys it." With `shieldTempHp`, the effect is the shield's own temporary Hit Points, spent before the
 * shield's when it is damaged — pf2e has none on a shield.
 */

const KEY = "setupTime";
const ATTACHER = "attachedBy";
const RELAY = "setup-time-advance";

/** The reason a use or a fitting is refused, as a lang key, or null. */
export function setupRefusal(spec, { inEncounter = false, shield = null } = {}) {
    if (!spec) return null;
    if (inEncounter) return "SetupTime.InEncounter";
    if (spec.bareShield && shield && (shield.system?.subitems ?? []).length) return "SetupTime.ShieldNotBare";
    return null;
}

/** How much of a blow to a shield its plating takes: `{ absorbed, left }`. */
export function absorbed(drop, plating) {
    const take = Math.max(0, Math.min(Number(drop) || 0, Number(plating) || 0));
    return { absorbed: take, left: Math.max(0, (Number(plating) || 0) - take) };
}

async function advance(minutes) {
    const seconds = Math.max(0, Number(minutes) || 0) * 60;
    if (!seconds) return;
    if (game.user.isGM) await game.time.advance(seconds);
    else await Relay.request({ action: RELAY, seconds });
}

function refuse(key, item, spec) {
    ui.notifications?.warn(t(key, { name: item.name, actor: item.actor?.name ?? "", minutes: spec.minutes ?? 0 }));
    return false;
}

/** The creatures that could have attached it: the wearer, and any creature beside it. */
function attachers(actor) {
    const token = actor.getActiveTokens?.(true, true)?.[0] ?? null;
    const near = token?.parent?.tokens?.filter((other) => other.actor && other.actor !== actor
        && Math.hypot(other._source.x - token._source.x, other._source.y - token._source.y) <= (token.parent.grid.size * 1.5)) ?? [];
    return [actor, ...near.map((other) => other.actor)].filter((a, i, all) => a.getStatistic?.("crafting") && all.indexOf(a) === i);
}

async function askAttacher(item) {
    const candidates = attachers(item.actor);
    if (candidates.length <= 1) return candidates[0] ?? item.actor;
    const answer = await foundry.applications.api.DialogV2.wait({
        window: { title: item.name },
        content: `<p>${t("SetupTime.WhoAttaches", { name: item.name, actor: item.actor.name })}</p>`,
        buttons: candidates.map((a, i) => ({ action: String(i), label: a.name, default: i === 0 })),
        rejectClose: false,
    });
    return candidates[Number(answer)] ?? item.actor;
}

/** Who attached it, if anyone was recorded: an actor. */
export function attacherOf(item) {
    const uuid = item?.flags?.[LIB_ID]?.[ATTACHER];
    return uuid ? (fromUuidSync(uuid) ?? null) : null;
}

const isWorn = (item, changes) => {
    const carry = foundry.utils.getProperty(changes, "system.equipped.carryType") ?? changes?.["system.equipped.carryType"];
    return carry === undefined ? null : carry === "worn";
};

function hpChange(changes) {
    const flat = changes?.["system.hp.value"];
    if (flat !== undefined) return { value: Number(flat), set: (v) => { changes["system.hp.value"] = v; } };
    const nested = foundry.utils.getProperty(changes, "system.hp.value");
    if (nested === undefined) return null;
    return { value: Number(nested), set: (v) => foundry.utils.setProperty(changes, "system.hp.value", v) };
}

const tiedEffects = (item) => (item.actor?.itemTypes?.effect ?? []).filter((e) => e.flags?.[LIB_ID]?.withItem === item.uuid);

function stillOn(item) {
    if (item.type === "shield") return item.system?.equipped?.carryType === "held";
    return item.isEquipped ?? item.system?.equipped?.inSlot ?? true;
}

export const SetupTime = {
    register() {
        CastPipeline.before("what takes minutes to attach", 6, (item) => {
            const spec = configOf(item, KEY);
            if (!spec || spec.on === "equip" || !item?.actor) return true;
            const key = setupRefusal(spec, { inEncounter: !!encounterOf(item.actor), shield: item.actor.heldShield });
            if (key) return refuse(key, item, spec);
            return advance(spec.minutes).then(() => true);
        }, { doors: ["consumable", "action", "feat"] });

        Relay.register(RELAY, async ({ seconds }) => {
            if (Number(seconds) > 0) await game.time.advance(Number(seconds));
        });

        // `on: "equip"`: putting it on is the attaching — refused in an encounter, the clock moved on, the attacher kept.
        Hooks.on("preUpdateItem", (item, changes) => {
            const spec = configOf(item, KEY);
            if (spec?.on !== "equip" || !item.actor || isWorn(item, changes) !== true || item.system?.equipped?.carryType === "worn") return true;
            const key = setupRefusal(spec, { inEncounter: !!encounterOf(item.actor) });
            return key ? refuse(key, item, spec) : true;
        });
        Hooks.on("updateItem", async (item, changes, _options, userId) => {
            if (userId !== game.user.id) return;
            const spec = configOf(item, KEY);
            if (spec?.on !== "equip" || !item.actor) return;
            const worn = isWorn(item, changes);
            if (worn === true) {
                await advance(spec.minutes);
                if (spec.recordsAttacher) {
                    const who = await askAttacher(item);
                    await item.setFlag(LIB_ID, ATTACHER, who.uuid);
                }
            } else if (worn === false && item.flags?.[LIB_ID]?.[ATTACHER]) {
                await item.unsetFlag(LIB_ID, ATTACHER);
            }
        });

        // `withItem`: off with the armor or shield it was put on.
        const endTied = async (item) => {
            if (!["armor", "shield"].includes(item.type) || !item.actor?.isOwner || game.user !== (game.users.activeGM ?? game.user)) return;
            if (item.actor.items.has(item.id) && stillOn(item)) return;
            const ids = tiedEffects(item).map((e) => e.id);
            if (ids.length) await item.actor.deleteEmbeddedDocuments("Item", ids).catch(() => null);
        };
        Hooks.on("updateItem", (item) => endTied(item));
        Hooks.on("deleteItem", (item) => endTied(item));

        // `shieldTempHp`: the plating takes a blow to the shield before the shield does.
        Hooks.on("preUpdateItem", (item, changes) => {
            if (item.type !== "shield" || !item.actor) return true;
            const hp = hpChange(changes);
            const before = Number(item.system?.hp?.value) || 0;
            if (!hp || !(hp.value < before)) return true;
            const plating = tiedEffects(item).find((e) => Number(e.flags[LIB_ID]?.shieldTempHp) > 0);
            if (!plating) return true;
            const { absorbed: took, left } = absorbed(before - hp.value, plating.flags[LIB_ID].shieldTempHp);
            if (!took) return true;
            hp.set(hp.value + took);
            const done = left > 0 ? plating.update({ [`flags.${LIB_ID}.shieldTempHp`]: left }) : plating.delete();
            done.then(() => ChatMessage.create({
                speaker: ChatMessage.getSpeaker({ actor: item.actor }),
                content: `<p>${t("SetupTime.PlatingAbsorbed", { shield: item.name, amount: took, left })}</p>`,
            })).catch(() => null);
            return true;
        });
    },
};
