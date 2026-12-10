import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline, DOOR, doorOfItem } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * Spellshape (1.9.0). Player Core: "If the next action you use is not Casting a Spell, the spellshape action is wasted."
 * pf2e makes a spellshape a sheet toggle that stays on and changes nothing measured. Here using an item with the
 * authored `spellshape` arms the very next use of its creature: a Cast a Spell carries the shape on its `options`
 * (`SPELLSHAPE`), where the stages that measure read it; any other use wastes it, told why; the turn's end clears it.
 *
 * `spellshape: { range, touch, widen }` — *Reach Spell*: `range` feet more, a touch spell reaching `touch` feet;
 * *Widen Spell*: `widen: true`, a burst of 10 feet or more 5 feet wider, a cone or line of 15 feet or less 5 feet
 * longer and a longer one 10 feet longer.
 */
export const SPELLSHAPE = Symbol.for(`${LIB_ID}.spellshape`);
const FLAG = "armedSpellshape";

/** A shape's effect on an area and a range, as targeting reads them. Pure. */
export function shapeConfig(config, spec) {
    if (!config || !spec) return config;
    const next = { ...config };
    if (spec.range && Number(next.range) > 0) next.range = Number(next.range) + Number(spec.range);
    else if (spec.touch && !(Number(next.range) > 0)) next.range = Number(spec.touch);
    if (spec.widen && next.area) {
        const area = { ...next.area };
        const size = Number(area.value) || 0;
        if (area.type === "burst" && size >= 10) area.value = size + 5;
        if (["cone", "line"].includes(area.type)) area.value = size + (size <= 15 ? 5 : 10);
        next.area = area;
    }
    return next;
}

export const Spellshape = {
    register() {
        // Arming: the spellshape's own use.
        CastPipeline.after("a spellshape armed", 72, async (_cast, item) => {
            const spec = configOf(item, "spellshape");
            if (!spec || !item.actor) return;
            await item.actor.setFlag(LIB_ID, FLAG, { uuid: item.uuid, name: item.name, spec });
        }, { doors: ["action", "feat"] });
        // The next use: a spell carries it; anything else wastes it.
        CastPipeline.before("the armed spellshape", 1, async (item, options) => {
            const actor = item?.actor;
            const armed = actor?.getFlag(LIB_ID, FLAG);
            if (!armed || item.uuid === armed.uuid) return true;
            if ((options?.[DOOR] ?? doorOfItem(item)) === "spell") {
                if (options) options[SPELLSHAPE] = { ...(options[SPELLSHAPE] ?? {}), ...armed.spec };
            } else {
                ui.notifications?.info(t("Spellshape.Wasted", { actor: actor.name, name: armed.name }));
            }
            await actor.unsetFlag(LIB_ID, FLAG);
            return true;
        }, { doors: ["spell", "action", "feat", "consumable"] });
    },
    registerHooks() {
        // Its card posted from the sheet's chat button is a use too: a feat's sheet row has no use button of its own.
        Hooks.on("createChatMessage", (message, _options, userId) => {
            if (userId !== game.user.id || message.flags?.pf2e?.context) return;
            const item = message.item;
            const spec = item ? configOf(item, "spellshape") : null;
            if (!spec || !item.actor?.isOwner) return;
            item.actor.setFlag(LIB_ID, FLAG, { uuid: item.uuid, name: item.name, spec });
        });
        Hooks.on("pf2e.endTurn", (combatant) => {
            const actor = combatant?.actor;
            if (game.users.activeGM?.id === game.user.id && actor?.getFlag(LIB_ID, FLAG)) actor.unsetFlag(LIB_ID, FLAG);
        });
    },
};
