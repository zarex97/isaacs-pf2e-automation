import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { testPredicate } from "../lib/roll-options.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * An action an item gives its holder (1.8.0). *Momentum Enhancer*: "if it had the reload ability, you can reload once per
 * round as a free action."
 *
 * `grantsAction: { name, text, actionType, actions, traits, frequency, predicate }` — the holder has the action while the
 * predicate holds of it (the innovation reloading, here), with pf2e's own frequency (`{ max: 1, per: "round" }`), which pf2e
 * spends at the sheet's use and this module refuses at zero (`economy/frequency-guard.mjs`).
 *
 * `togglesEffect: { slug, name }`: using the action puts an effect of that slug on its holder, or takes it off — *Segmented
 * Frame*'s "You can Interact to collapse the item down to light Bulk or to return it to your normal form".
 * `togglesEffect.onHostile: true` also puts the effect on when the holder takes a hostile action (an attack or a damage roll
 * against a creature) — *Multisensory Mask*: "If you use a hostile action, the concealment ends until you restore the mask".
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

/** Whether a toggled effect goes on (true) or comes off (false). Pure. */
export function toggledOn(present) {
    return !present;
}

export const GrantsAction = {
    register() {
        CastPipeline.after("an effect a granted action toggles", 60, async (cast, item) => {
            const sourceId = item?.getFlag?.(LIB_ID, FLAG);
            const actor = item?.actor;
            const spec = sourceId ? configOf(actor?.items?.get(sourceId), "grantsAction") : null;
            if (!spec?.togglesEffect?.slug) return;
            const present = actor.itemTypes.effect.filter((effect) => effect.slug === spec.togglesEffect.slug);
            // `bulk`: the innovation weighs this while the effect is on, its own Bulk kept to give back.
            const innovation = spec.togglesEffect.bulk !== undefined ? actor.items.get(actor.flags?.pf2e?.innovationId ?? "") : null;
            if (!toggledOn(present.length > 0)) {
                await actor.deleteEmbeddedDocuments("Item", present.map((effect) => effect.id));
                const kept = innovation?.getFlag(LIB_ID, "bulkBefore");
                if (innovation && kept !== undefined) {
                    await innovation.update({ "system.bulk.value": kept });
                    await innovation.unsetFlag(LIB_ID, "bulkBefore");
                }
                return;
            }
            if (innovation) {
                await innovation.setFlag(LIB_ID, "bulkBefore", innovation._source.system.bulk?.value ?? 0);
                await innovation.update({ "system.bulk.value": spec.togglesEffect.bulk });
            }
            await actor.createEmbeddedDocuments("Item", [{ type: "effect", name: game.i18n.localize(spec.togglesEffect.name ?? spec.name),
                img: item.img, system: { slug: spec.togglesEffect.slug, rules: [], duration: { value: -1, unit: "unlimited", expiry: null, sustained: false } } }]);
        }, { doors: ["action"] });
    },

    registerHooks() {
        Hooks.on("createChatMessage", async (message) => {
            if (!isActiveGM()) return;
            const type = message.flags?.pf2e?.context?.type;
            if (!["attack-roll", "damage-roll", "spell-attack-roll"].includes(type)) return;
            const actor = message.actor;
            for (const item of actor?.items ?? []) {
                const effect = configOf(item, "grantsAction")?.togglesEffect;
                if (!effect?.onHostile || actor.itemTypes.effect.some((e) => e.slug === effect.slug)) continue;
                await actor.createEmbeddedDocuments("Item", [{ type: "effect", name: game.i18n.localize(effect.name ?? ""), img: item.img,
                    system: { slug: effect.slug, rules: [], duration: { value: -1, unit: "unlimited", expiry: null, sustained: false } } }]);
            }
        });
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
