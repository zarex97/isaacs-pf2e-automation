import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";
import { placeSquare } from "../vanilla/mines.mjs";
import { roundFor } from "./sustain.mjs";

/**
 * An object brought to life (1.9.0). *Spirit Object*: "you briefly bring a nearby object to life. The object … Strides up to
 * 25 feet to a space you decide within range. Once per round, you can Sustain the spell to command the object further,
 * either prompting it to move again or to Strike … a melee spell attack roll … 2d4 damage … bludgeoning, piercing, or
 * slashing … If you cast spirit object again, any previously affected object reverts back to normal. You can Dismiss the
 * spell. Heightened (+1) Increase the maximum Bulk of the target by 1 and the damage by 2d4."
 *
 * `spiritObject: { stride, range, dice, bulkPerRank }` on the spell: the cast is refused unless its one target is an
 * object (a loot or hazard token) of at most `bulkPerRank` × rank Bulk. Cast, the caster picks the damage type and a square
 * for the object — `stride` feet from it, `range` feet from her — and holds a *Command the object* action, once a round:
 * move it again, or have it Strike an adjacent creature with her spell attack, (`dice` × rank) of the type. A new cast, the
 * action's Dismiss, or the minute's end puts the object back to rest.
 */
const KEY = "spiritObject";
const FLAG = "spiritObjectOf";
const TYPES = ["bludgeoning", "piercing", "slashing"];

const isObject = (token) => ["loot", "hazard", "vehicle"].includes(token?.actor?.type);
const bulkOf = (actor) => Number(actor?.inventory?.bulk?.value?.normal ?? actor?.inventory?.bulk?.value ?? 0) || 0;

/** The heaviest object a rank may bring to life, in Bulk. Pure. */
export const maxBulk = (spec, rank) => (Number(spec?.bulkPerRank) || 1) * Math.max(1, Number(rank) || 1);

function feetBetween(a, b) {
    return canvas.grid.measurePath([a, b]).distance;
}

async function ask(title, buttons) {
    return foundry.applications.api.DialogV2.wait({ window: { title }, content: "", buttons, rejectClose: false });
}

async function moveObject(caster, item, objectToken, spec) {
    const own = caster.getActiveTokens(true, true)[0];
    const at = await placeSquare(item, objectToken.object ?? objectToken, Number(spec.stride) || 25);
    if (!at) return false;
    const size = canvas.grid.size;
    if (own && feetBetween(own.object?.center ?? { x: own.x + size / 2, y: own.y + size / 2 }, { x: at.x + size / 2, y: at.y + size / 2 }) > (Number(spec.range) || 30)) {
        ui.notifications?.warn(t("SpiritObject.TooFar", { feet: Number(spec.range) || 30 }));
        return false;
    }
    await objectToken.update({ x: at.x, y: at.y }, { animate: false, riderMove: true });
    return true;
}

async function strike(caster, item, objectToken, state) {
    const target = [...game.user.targets][0];
    const size = canvas.grid.size;
    const adjacent = target && Math.max(Math.abs(target.document.x - objectToken.x), Math.abs(target.document.y - objectToken.y)) <= size * Math.max(1, objectToken.width);
    if (!target || !adjacent) {
        ui.notifications?.warn(t("SpiritObject.NotAdjacent"));
        return;
    }
    const statistic = item.spellcasting?.statistic ?? caster.spellcasting?.find?.((e) => e.statistic)?.statistic;
    const roll = await statistic?.check?.roll({ label: t("SpiritObject.Strike", { object: objectToken.name }), target: target.actor, dc: { value: target.actor.armorClass?.value ?? 10 }, extraRollOptions: ["melee", "spell-attack"] });
    const degree = roll?.degreeOfSuccess ?? 0;
    if (degree < 2) return;
    const DamageRoll = CONFIG.Dice.rolls.find((r) => r.name === "DamageRoll");
    const dice = `${state.dice * state.rank * (degree === 3 ? 2 : 1)}d4`;
    const damage = await new DamageRoll(`${dice}[${state.type}]`).evaluate();
    await damage.toMessage({ speaker: ChatMessage.getSpeaker({ actor: caster }), flavor: t("SpiritObject.Strike", { object: objectToken.name }) });
    await target.actor.applyDamage({ damage, token: target.document });
}

async function rest(caster) {
    const ids = caster.items.filter((i) => i.getFlag(LIB_ID, FLAG)).map((i) => i.id);
    if (ids.length) await caster.deleteEmbeddedDocuments("Item", ids);
}

export const SpiritObject = {
    register() {
        CastPipeline.before("an object to bring to life", 16, (spell) => {
            const spec = configOf(spell, KEY);
            if (!spec) return true;
            const targets = [...game.user.targets];
            const bulk = maxBulk(spec, spell.rank);
            if (targets.length !== 1 || !isObject(targets[0]) || bulkOf(targets[0].actor) > bulk) {
                ui.notifications?.warn(t("SpiritObject.NotAnObject", { name: spell.name, bulk }));
                return false;
            }
            return true;
        });
        CastPipeline.after("an object brought to life", 63, async (_cast, spell) => {
            const spec = configOf(spell, KEY);
            const caster = spell?.actor;
            const objectToken = [...game.user.targets][0]?.document;
            if (!spec || !caster || !objectToken) return;
            await rest(caster);
            const type = await ask(t("SpiritObject.Type"), TYPES.map((value) => ({ action: value, label: game.i18n.localize(CONFIG.PF2E?.damageTypes?.[value] ?? value) }))) ?? "bludgeoning";
            await moveObject(caster, spell, objectToken, spec);
            const state = { tokenUuid: objectToken.uuid, type, rank: Number(spell.rank) || 1, dice: Number(spec.dice) || 2, spellUuid: spell.uuid, lastRound: roundFor(caster) };
            await caster.createEmbeddedDocuments("Item", [
                { type: "action", name: t("SpiritObject.Command", { object: objectToken.name }), img: spell.img, system: { actionType: { value: "action" }, actions: { value: 1 }, traits: { value: ["concentrate"] }, description: { value: `<p>${t("SpiritObject.CommandText")}</p>` } }, flags: { [LIB_ID]: { [FLAG]: { ...state, role: "command" } } } },
                { type: "action", name: t("SpiritObject.Dismiss", { object: objectToken.name }), img: spell.img, system: { actionType: { value: "action" }, actions: { value: 1 }, traits: { value: ["concentrate"] } }, flags: { [LIB_ID]: { [FLAG]: { ...state, role: "dismiss" } } } },
                { type: "effect", name: t("SpiritObject.Effect", { object: objectToken.name }), img: spell.img, system: { duration: { value: 1, unit: "minutes", expiry: "turn-start", sustained: false }, rules: [] }, flags: { [LIB_ID]: { [FLAG]: { ...state, role: "effect" } } } },
            ]);
        });
        CastPipeline.after("an object commanded", 63, async (_cast, item) => {
            const state = item?.getFlag?.(LIB_ID, FLAG);
            const caster = item?.actor;
            if (!state || !caster || state.role === "effect") return;
            if (state.role === "dismiss") return rest(caster);
            const objectToken = fromUuidSync(state.tokenUuid);
            const spell = fromUuidSync(state.spellUuid);
            const round = roundFor(caster);
            if (round !== null && state.lastRound === round) {
                ui.notifications?.warn(t("SpiritObject.OncePerRound"));
                return;
            }
            await item.setFlag(LIB_ID, FLAG, { ...state, lastRound: round });
            const choice = await ask(t("SpiritObject.Command", { object: objectToken?.name ?? "" }), [{ action: "move", label: t("SpiritObject.Move") }, { action: "strike", label: t("SpiritObject.Strike", { object: objectToken?.name ?? "" }) }]);
            if (choice === "move") await moveObject(caster, spell ?? item, objectToken, configOf(spell, KEY) ?? {});
            else if (choice === "strike") await strike(caster, spell ?? item, objectToken, state);
        }, { doors: ["action"] });
    },
    registerHooks() {
        // The minute's end, or the effect taken off: the actions go with it.
        Hooks.on("deleteItem", async (item) => {
            if (item.type !== "effect" || item.getFlag?.(LIB_ID, FLAG)?.role !== "effect" || game.users.activeGM?.id !== game.user.id) return;
            await rest(item.parent);
        });
    },
};
