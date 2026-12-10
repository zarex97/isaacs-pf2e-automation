import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";
import { constructOf, turnKey, COMMAND_FLAG } from "./index.mjs";

/**
 * *Lock On* (1.8.0): "When you Lock On, designate an enemy you can see. If your next action is to Command your construct,
 * the construct gains a +2 circumstance bonus to attack rolls against the designated enemy until the end of the turn. If
 * you use 2 actions for the Command, the bonus is instead a +3 circumstance bonus, or a +4 circumstance bonus if you're
 * legendary in Crafting."
 *
 * `locksOn: true`: the use needs one targeted enemy and records it. The inventor's very next use, if it is Command a
 * Construct, gives the construct an effect marking that enemy (a `TokenMark`) with the circumstance bonus to attacks
 * against it; any other use in between lets it go. The effect ends with the inventor's turn.
 */
const STATE = "lockOn";
const SLUG = "lock-on";

/** The bonus a Command carries. Pure. */
export function lockOnBonus(commandActions, craftingRank) {
    if (commandActions >= 2) return craftingRank >= 4 ? 4 : 3;
    return 2;
}

export const LockOn = {
    register() {
        CastPipeline.before("Lock On needs one enemy targeted", 3, async (item) => {
            if (configOf(item, "locksOn") !== true) return true;
            const targets = [...(game.user?.targets ?? [])];
            const enemy = targets.length === 1 && targets[0].actor && item.actor?.isEnemyOf?.(targets[0].actor);
            if (enemy) return true;
            ui.notifications?.warn(t("LockOn.NeedsEnemy"));
            return false;
        }, { doors: ["action", "feat"] });
        CastPipeline.after("Lock On, and the next use", 65, async (cast, item) => {
            const actor = item?.actor;
            if (!actor?.isOfType?.("character")) return;
            if (configOf(item, "locksOn") === true) {
                const target = [...(game.user?.targets ?? [])][0];
                await actor.setFlag(LIB_ID, STATE, { token: target?.document?.uuid ?? null, turn: turnKey() });
                return;
            }
            const pending = actor.getFlag(LIB_ID, STATE);
            if (!pending) return;
            await actor.unsetFlag(LIB_ID, STATE);
            const command = item.getFlag?.(LIB_ID, COMMAND_FLAG);
            const construct = constructOf(actor);
            if (!command || !construct || pending.turn !== turnKey() || !pending.token) return;
            const bonus = lockOnBonus(Number(command), actor.skills?.crafting?.rank ?? 0);
            const old = construct.itemTypes.effect.filter((e) => e.slug === SLUG);
            if (old.length) await construct.deleteEmbeddedDocuments("Item", old.map((e) => e.id));
            await construct.createEmbeddedDocuments("Item", [{
                type: "effect", name: t("LockOn.Effect", { bonus }), img: item.img,
                system: { slug: SLUG, duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, rules: [
                    { key: "TokenMark", slug: SLUG, uuid: pending.token },
                    { key: "FlatModifier", selector: "attack-roll", type: "circumstance", value: bonus, predicate: [`target:mark:${SLUG}`], label: t("LockOn.Label") },
                ] },
                flags: { [LIB_ID]: { lockOnOf: actor.uuid } },
            }]);
        }, { doors: ["spell", "action", "feat", "consumable"] });
    },

    registerHooks() {
        // "Until the end of the turn": the inventor's.
        Hooks.on("pf2e.endTurn", async (combatant) => {
            const actor = combatant?.actor;
            const construct = actor?.isOfType?.("character") ? constructOf(actor) : null;
            const effects = construct?.itemTypes?.effect?.filter((e) => e.slug === SLUG) ?? [];
            if (effects.length && game.user.isGM) await construct.deleteEmbeddedDocuments("Item", effects.map((e) => e.id));
        });
    },
};
