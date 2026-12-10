import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { constructOf, ownerOf } from "../dependents/index.mjs";

/**
 * An innovation folded into a compact form and back (`collapses`, 1.8.0).
 *
 * `collapses: "armor"` — *Collapse Armor*: "If you're wearing your innovation when you Collapse your Armor, you remove it
 * instantly, and it compresses into its compact form … If your armor is stowed and carried on your person in its compact
 * form when you take this action, it unfolds back into its armor form onto your body. … In compact form, your armor
 * innovation is easier to carry, with a Bulk 1 lower than the Bulk listed for it, to a minimum of light Bulk." Refused
 * unless the armor is worn, or compact and carried.
 *
 * `collapses: "construct"` — *Collapse Construct*: "Either your construct or you (if you're adjacent to it) can Collapse
 * your Construct to turn it into its compact form or back into its normal form. In compact form, your construct can't act
 * but is easily carried, with a Bulk of 2 if it's Small, 4 if it's Medium, or 8 if it's Large." Folded, the construct's
 * token goes and an item of that Bulk is carried by its owner; unfolded, the item goes and the token stands beside the
 * owner. While folded, every use and every check of the construct's is refused.
 */

const COMPACT = "compact";
const CARRIES = "compactConstruct";

/** A compact armor's Bulk: one lower, at least light (0.1). Pure. */
export function compactBulk(bulk) {
    const value = Number(bulk) || 0;
    return value <= 1 ? 0.1 : value - 1;
}

/** A compact construct's Bulk by size. Pure. */
export function constructBulk(size) {
    return { tiny: 2, sm: 2, med: 4, lg: 8, huge: 8, grg: 8 }[size] ?? 4;
}

const tokenOf = (actor) => actor?.getActiveTokens?.(true, false).find((t) => t.document?.parent === canvas?.scene) ?? null;
const refuse = (key, data) => { ui.notifications?.warn(t(key, data)); return false; };

function armorState(owner) {
    const armor = owner.items.get(owner.flags?.pf2e?.innovationId ?? "");
    return armor?.type === "armor" ? { armor, compact: !!armor.getFlag(LIB_ID, COMPACT) } : null;
}

function constructState(item) {
    const fromConstruct = !!ownerOf(item.actor);
    const owner = fromConstruct ? ownerOf(item.actor) : item.actor;
    const construct = fromConstruct ? item.actor : constructOf(owner);
    return construct ? { owner, construct, fromConstruct, compact: !!construct.getFlag(LIB_ID, COMPACT) } : null;
}

async function before(item) {
    const kind = configOf(item, "collapses");
    if (!kind || !item?.actor) return true;
    if (kind === "armor") {
        const state = armorState(item.actor);
        if (!state) return refuse("Collapses.NoArmor", { name: item.name });
        const carried = state.armor.system.equipped?.carryType !== "dropped";
        if (state.compact ? !carried : !state.armor.isEquipped) return refuse(state.compact ? "Collapses.NotCarried" : "Collapses.NotWorn", { name: item.name, armor: state.armor.name });
        return true;
    }
    if (kind === "construct") {
        const state = constructState(item);
        if (!state) return refuse("Collapses.NoConstruct", { name: item.name });
        if (state.compact) return state.fromConstruct ? refuse("Collapses.CannotAct", { construct: state.construct.name }) : true;
        const own = tokenOf(state.owner);
        const it = tokenOf(state.construct);
        if (!it) return refuse("Collapses.NoToken", { construct: state.construct.name });
        if (!state.fromConstruct && (!own || own.distanceTo(it) > 5)) return refuse("Collapses.NotAdjacent", { name: item.name, construct: state.construct.name });
        return true;
    }
    return true;
}

async function after(_cast, item) {
    const kind = configOf(item, "collapses");
    if (kind === "armor") {
        const { armor, compact } = armorState(item.actor) ?? {};
        if (!armor) return;
        if (!compact) {
            await armor.update({
                "system.equipped.inSlot": false,
                "system.bulk.value": compactBulk(armor._source.system.bulk?.value),
                [`flags.${LIB_ID}.${COMPACT}`]: { bulk: armor._source.system.bulk?.value ?? 0 },
            });
        } else {
            const kept = armor.getFlag(LIB_ID, COMPACT)?.bulk;
            await armor.update({
                "system.equipped.carryType": "worn", "system.equipped.inSlot": true, "system.equipped.handsHeld": 0,
                ...(kept !== undefined ? { "system.bulk.value": kept } : {}),
                [`flags.${LIB_ID}.-=${COMPACT}`]: null,
            });
        }
        return;
    }
    if (kind === "construct") {
        const state = constructState(item);
        if (!state) return;
        const { owner, construct } = state;
        if (!state.compact) {
            for (const token of construct.getActiveTokens(true, true).filter((d) => d.parent === canvas.scene)) await token.delete();
            await owner.createEmbeddedDocuments("Item", [{
                type: "equipment",
                name: t("Collapses.CompactName", { construct: construct.name }),
                img: construct.img,
                system: { bulk: { value: constructBulk(construct.size) }, quantity: 1, equipped: { carryType: "worn" } },
                flags: { [LIB_ID]: { [CARRIES]: construct.id } },
            }]);
            await construct.setFlag(LIB_ID, COMPACT, true);
            return;
        }
        const own = tokenOf(owner);
        if (own) {
            const size = canvas.grid.size;
            const source = (await construct.getTokenDocument({ x: own.document.x + size * own.document.width, y: own.document.y })).toObject();
            await canvas.scene.createEmbeddedDocuments("Token", [source]);
        }
        const carried = owner.items.filter((i) => i.getFlag(LIB_ID, CARRIES) === construct.id).map((i) => i.id);
        if (carried.length) await owner.deleteEmbeddedDocuments("Item", carried);
        await construct.unsetFlag(LIB_ID, COMPACT);
    }
}

export const Collapses = {
    register() {
        CastPipeline.before("an innovation folded or unfolded", 6, before, { doors: ["action", "feat"] });
        CastPipeline.after("the innovation's compact form", 41, after, { doors: ["action", "feat"] });
        // Folded, the construct cannot act: none of its uses, none of its checks.
        CastPipeline.before("a folded construct cannot act", 3, (item) => {
            const actor = item?.actor;
            if (!actor?.getFlag?.(LIB_ID, COMPACT) || !ownerOf(actor)) return true;
            return refuse("Collapses.CannotAct", { construct: actor.name });
        }, { doors: ["spell", "action", "feat", "consumable"] });
        CheckPipeline.gate("a folded construct cannot act", 4, (_check, context) => {
            const actor = context?.actor;
            if (!["attack-roll", "spell-attack-roll", "skill-check"].includes(context?.type)) return true;
            if (!actor?.getFlag?.(LIB_ID, COMPACT) || !ownerOf(actor)) return true;
            return refuse("Collapses.CannotAct", { construct: actor.name });
        });
    },
};
