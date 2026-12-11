import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { inflictPersistent } from "../riders/apply.mjs";
import { isCommanded, turnKey } from "./familiar.mjs";

/**
 * What a familiar carries for its master (1.9.0). pf2e lets a familiar hold no gear, so an item it carries stays its
 * master's — off the master's person (`dropped`) and marked `heldByFamiliar` — until it is handed on or comes back.
 *
 * - `swallowsBomb` — *Alchemical Gut*: "Your familiar can act as a Bomb Coagulant Alembic by swallowing the bomb to be
 *   affected, which takes two Interact actions from it and one from you. Your familiar regurgitates the concentrated item 1
 *   minute later. If your familiar tries to distill a bomb that's level is higher than your own –1, it instead takes damage
 *   as though it were successfully struck with the bomb." The bomb goes in; a minute of world time later it comes back with
 *   no splash and that much more persistent damage. Too strong a bomb is spent on the familiar instead.
 * - `deliversItem` — *Item Delivery*: "If your familiar is adjacent to you, you can Command it to deliver an item … your
 *   familiar Interacts to take an item you're holding of light Bulk or less, then takes one move action, then finally
 *   Interacts to pass off the item to another willing creature. It can instead administer the item to the creature if it can
 *   do so with 1 action … If your familiar doesn't reach the target this turn, it holds the item until commanded otherwise."
 *   The master's Command takes a held item of light Bulk or less; the familiar's *Hand over* gives it to a creature within 5
 *   feet — or, for a consumable used with one action, uses it on that creature.
 */

const HELD = "heldByFamiliar";
const masterOf = (familiar) => game.actors.get(familiar?.system?.master?.id ?? "") ?? null;
const familiarOf = (master) => game.actors.find((a) => a.type === "familiar" && a.system?.master?.id === master?.id) ?? null;

/** A bomb distilled: no splash, its splash added to its persistent damage (made of its type if it had none). Pure. */
export function distilled(damage, splash) {
    const extra = Number(splash) || 0;
    const persistent = damage?.persistent;
    return {
        ...damage,
        persistent: persistent ? { ...persistent, number: (Number(persistent.number) || 0) + extra } : { faces: null, number: extra, type: damage?.damageType ?? "fire" },
    };
}

function bombs(actor) {
    return (actor?.itemTypes?.weapon ?? []).filter((w) => w.system?.group === "bomb" && Number(w.system?.splashDamage?.value) > 0 && w.system?.equipped?.carryType !== "dropped");
}

async function pick(title, question, items) {
    if (items.length === 1) return items[0];
    const id = await foundry.applications.api.DialogV2.wait({ window: { title }, content: `<p>${question}</p>`, buttons: items.map((i) => ({ action: i.id, label: i.name })), rejectClose: false });
    return items.find((i) => i.id === id) ?? null;
}

const pending = new Map();

async function regurgitate(master, bombId) {
    const bomb = master?.items?.get(bombId);
    if (!bomb || !bomb.getFlag(LIB_ID, HELD)) return;
    const splash = Number(bomb.system?.splashDamage?.value) || 0;
    await bomb.update({
        "system.damage": distilled(bomb.system.damage, splash), "system.splashDamage.value": 0,
        "system.traits.value": (bomb.system.traits.value ?? []).filter((trait) => trait !== "splash"),
        "system.equipped.carryType": "worn", [`flags.${LIB_ID}.-=${HELD}`]: null,
    });
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiarOf(master) ?? master }), content: `<p>${t("FamiliarCarries.Regurgitated", { item: bomb.name, actor: master.name })}</p>` });
}

export const FamiliarCarries = {
    register() {
        CastPipeline.before("what a familiar carries", 4, (item) => {
            const master = item?.actor;
            if (configOf(item, "swallowsBomb")) {
                if (!bombs(master).length) return void ui.notifications.warn(t("FamiliarCarries.NoBomb", { actor: master?.name ?? "" })) ?? false;
                // "Two Interact actions from it": in an encounter, a Command holding both.
                const familiar = familiarOf(master);
                const inEncounter = game.combats?.some((c) => c.started && c.combatants.some((x) => x.actor === master));
                if (inEncounter && !(isCommanded(familiar) && Number(familiar.getFlag(LIB_ID, "commanded")?.actions) >= 2)) return void ui.notifications.warn(t("FamiliarCarries.NeedsCommand", { familiar: familiar?.name ?? "" })) ?? false;
            }
            if (configOf(item, "deliversItem")) {
                const familiar = familiarOf(master);
                const a = master?.getActiveTokens?.(true, false)?.[0];
                const b = familiar?.getActiveTokens?.(true, false)?.[0];
                if (!(a && b && a.document.parent === b.document.parent && a.distanceTo(b) <= 5)) return void ui.notifications.warn(t("FamiliarMaster.NotAdjacent", { familiar: familiar?.name ?? "" })) ?? false;
                if (!handable(master).length) return void ui.notifications.warn(t("FamiliarCarries.NothingHeld", { actor: master.name })) ?? false;
            }
            if (configOf(item, "handsOver")) {
                const owner = masterOf(master);
                if (!owner?.items?.some((i) => i.getFlag(LIB_ID, HELD)?.delivering)) return void ui.notifications.warn(t("FamiliarCarries.NothingCarried", { familiar: master.name })) ?? false;
            }
            return true;
        }, { doors: ["action"] });
        CastPipeline.after("what a familiar carries", 37, async (_cast, item) => {
            const actor = item?.actor;
            if (configOf(item, "swallowsBomb")) {
                const familiar = familiarOf(actor);
                const bomb = await pick(item.name, t("FamiliarCarries.WhichBomb", { familiar: familiar?.name ?? "" }), bombs(actor));
                if (!bomb || !familiar) return;
                if (bomb.level > (Number(actor.level) || 0) - 1) {
                    // "It instead takes damage as though it were successfully struck with the bomb."
                    const formula = `${bomb.system.damage.dice}${bomb.system.damage.die}`;
                    const roll = await new (CONFIG.Dice.rolls.find((r) => r.name === "DamageRoll"))(`${formula}[${bomb.system.damage.damageType}]`).evaluate();
                    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: familiar }), flavor: t("FamiliarCarries.TooStrong", { item: bomb.name, familiar: familiar.name }) });
                    await familiar.applyDamage({ damage: roll, token: familiar.getActiveTokens?.(true, true)?.[0] ?? null });
                    const persistent = bomb.system.damage.persistent;
                    if (persistent?.number) await inflictPersistent(familiar, { formula: persistent.faces ? `${persistent.number}d${persistent.faces}` : String(persistent.number), damageType: persistent.type ?? bomb.system.damage.damageType });
                    const quantity = Number(bomb.system.quantity) || 1;
                    return void (quantity > 1 ? bomb.update({ "system.quantity": quantity - 1 }) : bomb.delete());
                }
                if (isCommanded(familiar)) await familiar.setFlag(LIB_ID, "commanded", { ...familiar.getFlag(LIB_ID, "commanded"), actions: 0 });
                await bomb.update({ "system.equipped.carryType": "dropped", [`flags.${LIB_ID}.${HELD}`]: { familiarId: familiar.id, swallowedAt: game.time.worldTime } });
                pending.set(bomb.uuid, { master: actor, bombId: bomb.id, at: game.time.worldTime + 60 });
                await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiar }), content: `<p>${t("FamiliarCarries.Swallowed", { familiar: familiar.name, item: bomb.name })}</p>` });
                return;
            }
            if (configOf(item, "deliversItem")) {
                const familiar = familiarOf(actor);
                const thing = await pick(item.name, t("FamiliarCarries.WhichItem", { familiar: familiar?.name ?? "" }), handable(actor));
                if (!thing || !familiar) return;
                await thing.update({ "system.equipped.carryType": "dropped", [`flags.${LIB_ID}.${HELD}`]: { familiarId: familiar.id, delivering: true } });
                // "Instead of its normal 2 actions": the Command's actions go to the delivery.
                await familiar.setFlag(LIB_ID, "commanded", { turn: turnKey(familiar), actions: 0 });
                await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiar }), content: `<p>${t("FamiliarCarries.Taken", { familiar: familiar.name, item: thing.name })}</p>` });
                return;
            }
            if (configOf(item, "handsOver")) {
                const master = masterOf(actor);
                const thing = master?.items?.find((i) => i.getFlag(LIB_ID, HELD)?.delivering);
                const target = [...game.user.targets][0]?.actor;
                if (!thing || !target) return;
                const source = thing.toObject();
                delete source._id;
                source.system.quantity = 1;
                source.system.equipped = { carryType: "held", handsHeld: 1 };
                delete source.flags?.[LIB_ID]?.[HELD];
                const quantity = Number(thing.system.quantity) || 1;
                if (quantity > 1) await thing.update({ "system.quantity": quantity - 1, "system.equipped.carryType": "worn", [`flags.${LIB_ID}.-=${HELD}`]: null });
                else await thing.delete();
                const [given] = await target.createEmbeddedDocuments("Item", [source]);
                // "It can instead administer the item … if it can do so with 1 action": an elixir is drunk there and then.
                const administered = given?.type === "consumable" && (given.system?.traits?.value ?? []).includes("elixir");
                if (administered) await given.consume();
                await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t(administered ? "FamiliarCarries.Administered" : "FamiliarCarries.Delivered", { familiar: actor.name, item: thing.name, actor: target.name })}</p>` });
            }
        }, { doors: ["action"] });
    },
    registerHooks() {
        Hooks.on("updateWorldTime", async () => {
            if (game.users?.activeGM?.id !== game.user?.id) return;
            for (const [uuid, job] of pending) {
                if (game.time.worldTime < job.at) continue;
                pending.delete(uuid);
                await regurgitate(job.master, job.bombId);
            }
            // After a reload: whatever was swallowed a minute ago or more.
            for (const master of game.actors.filter((a) => a.type === "character")) {
                for (const bomb of master.items.filter((i) => Number(i.getFlag(LIB_ID, HELD)?.swallowedAt) <= game.time.worldTime - 60)) {
                    if (!pending.has(bomb.uuid)) await regurgitate(master, bomb.id);
                }
            }
        });
    },
};

/** What a master can hand to its familiar: held, light Bulk or less. */
function handable(actor) {
    return (actor?.items ?? []).filter((i) => i.isOfType?.("physical") && i.system?.equipped?.carryType === "held" && Number(i.system?.bulk?.value ?? 0) <= 0.1);
}
