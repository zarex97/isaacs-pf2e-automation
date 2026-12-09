import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { testPredicate } from "../lib/roll-options.mjs";

/**
 * An action an item gives its holder (1.8.0). *Momentum Enhancer*: "if it had the reload ability, you can reload once per
 * round as a free action."
 *
 * `grantsAction: { name, text, actionType, actions, traits, frequency, predicate }` — the holder has the action while the
 * predicate holds of it (the innovation reloading, here), with pf2e's own frequency (`{ max: 1, per: "round" }`), which pf2e
 * spends at the sheet's use and this module refuses at zero (`economy/frequency-guard.mjs`).
 */
const FLAG = "grantedActionOf";
const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;

async function sync(actor) {
    if (!isActiveGM() || !actor?.isOfType?.("character")) return;
    const options = actor.getRollOptions();
    for (const item of actor.items) {
        const spec = configOf(item, "grantsAction");
        if (!spec) continue;
        const holds = testPredicate(spec.predicate ?? [], options);
        const granted = actor.itemTypes.action.find((action) => action.getFlag(LIB_ID, FLAG) === item.id);
        if (holds && !granted) {
            await actor.createEmbeddedDocuments("Item", [{
                type: "action",
                name: game.i18n.localize(spec.name),
                img: item.img,
                system: {
                    actionType: { value: spec.actionType ?? "action" },
                    actions: { value: spec.actionType === "free" || spec.actionType === "reaction" ? null : (spec.actions ?? 1) },
                    traits: { value: spec.traits ?? [], rarity: "common" },
                    description: { value: `<p>${game.i18n.localize(spec.text ?? "")}</p>` },
                    ...(spec.frequency ? { frequency: { ...spec.frequency, value: spec.frequency.max } } : {}),
                },
                flags: { [LIB_ID]: { [FLAG]: item.id } },
            }]);
        } else if (!holds && granted) {
            await granted.delete();
        }
    }
    for (const orphan of actor.itemTypes.action.filter((a) => a.getFlag(LIB_ID, FLAG) && !actor.items.get(a.getFlag(LIB_ID, FLAG)))) await orphan.delete();
}

export const GrantsAction = {
    registerHooks() {
        Hooks.on("createItem", (item) => {
            if (!item.getFlag?.(LIB_ID, FLAG)) sync(item.parent);
        });
        Hooks.on("deleteItem", (item) => {
            if (!item.getFlag?.(LIB_ID, FLAG)) sync(item.parent);
        });
        Hooks.once("ready", async () => {
            for (const actor of game.actors ?? []) await sync(actor);
        });
    },
};
