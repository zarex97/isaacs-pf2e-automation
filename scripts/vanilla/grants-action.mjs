import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { testPredicate } from "../lib/roll-options.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { t } from "../i18n.mjs";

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
 *
 * `switchesSuboption: { option, alsoOnModular, initial }`: it starts at the holder's value at the path `initial` (the class's
 * own boost, not the first in pf2e's list); using the action asks which of the granting item's `RollOption` `option`
 * suboptions to take (those whose predicate holds), and that is the only way to change it — the sheet's toggle is
 * refused. *Boost Modulation*: "You can use an Interact action to change the offensive boost currently affecting your
 * weapon". `alsoOnModular`: when the innovation's modular configuration is switched, the holder is offered the same
 * choice for no further action — "If your weapon has the modular trait, you can swap the offensive boost as part of the
 * Interact action you take to use that trait."
 */
const FLAG = "grantedActionOf";
const SWITCHING = "switchingSuboption";

/** The rule index and suboptions an item's `RollOption` offers. */
function suboptionRule(item, option) {
    const index = (item?._source?.system?.rules ?? []).findIndex((rule) => rule.key === "RollOption" && rule.option === option && Array.isArray(rule.suboptions));
    return index < 0 ? null : { index, rule: item._source.system.rules[index] };
}

/** The suboptions open to the holder now. Pure over the rule and a predicate tester. */
export function openSuboptions(rule, test) {
    return (rule?.suboptions ?? []).filter((sub) => test(sub.predicate ?? []));
}

/** Ask for a suboption and write it into the rule — the one sanctioned change (`SWITCHING`). */
export async function switchSuboption(item, option) {
    const found = suboptionRule(item, option);
    if (!found) return false;
    const options = item.actor.getRollOptions();
    const open = openSuboptions(found.rule, (predicate) => testPredicate(predicate, options));
    if (open.length === 0) return false;
    const picked = await foundry.applications.api.DialogV2.wait({
        window: { title: item.name },
        content: `<p>${t("GrantsAction.SwitchQuestion", { name: item.name })}</p>`,
        buttons: open.map((sub) => ({ action: String(sub.value), label: game.i18n.localize(sub.label ?? String(sub.value)), default: sub.value === found.rule.selection })),
        rejectClose: false,
    });
    if (!picked || !open.some((sub) => String(sub.value) === picked)) return false;
    const rules = foundry.utils.deepClone(item._source.system.rules);
    rules[found.index].selection = picked;
    rules[found.index].value = true;
    await item.update({ "system.rules": rules }, { [LIB_ID]: { [SWITCHING]: true } });
    return true;
}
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
            if (spec?.switchesSuboption?.option) {
                await switchSuboption(actor.items.get(sourceId), spec.switchesSuboption.option);
                return;
            }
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
        // `initial`: the suboption it starts at, read off the holder as the item is created.
        Hooks.on("preCreateItem", (item) => {
            const spec = configOf(item, "grantsAction")?.switchesSuboption;
            const actor = item.parent;
            if (!spec?.initial || !actor) return;
            const value = foundry.utils.getProperty(actor, spec.initial);
            const rules = foundry.utils.deepClone(item._source.system?.rules ?? []);
            const rule = rules.find((r) => r.key === "RollOption" && r.option === spec.option && Array.isArray(r.suboptions));
            if (!rule || rule.selection || !rule.suboptions.some((sub) => sub.value === value)) return;
            rule.selection = value;
            item.updateSource({ "system.rules": rules });
        });
        // The sheet's toggle cannot change a suboption the action owns; only the action (or the modular switch) can.
        Hooks.on("preUpdateItem", (item, changes, options) => {
            const spec = configOf(item, "grantsAction")?.switchesSuboption;
            if (!spec?.option || options?.[LIB_ID]?.[SWITCHING] || !foundry.utils.hasProperty(changes, "system.rules")) return true;
            const before = suboptionRule(item, spec.option)?.rule?.selection;
            const after = (changes.system.rules ?? []).find((rule) => rule?.key === "RollOption" && rule.option === spec.option)?.selection;
            if (after === undefined || after === before) return true;
            ui.notifications?.warn(t("GrantsAction.SwitchRefused", { name: item.name, action: game.i18n.localize(configOf(item, "grantsAction").name ?? "") }));
            return false;
        });
        // A modular switch of the innovation offers the suboption too, for no further action.
        Hooks.on("updateItem", async (weapon, changes, _options, userId) => {
            if (userId !== game.user.id || !foundry.utils.hasProperty(changes, "system.traits.toggles.modular")) return;
            const actor = weapon.actor;
            if (!actor || weapon.id !== actor.flags?.pf2e?.innovationId) return;
            for (const item of actor.items) {
                const spec = configOf(item, "grantsAction")?.switchesSuboption;
                if (spec?.alsoOnModular) await switchSuboption(item, spec.option);
            }
        });
        Hooks.on("deleteItem", (item) => {
            if (!item.getFlag?.(LIB_ID, FLAG)) sync(item.parent);
        });
        Hooks.once("ready", async () => {
            for (const actor of game.actors ?? []) await sync(actor);
        });
    },
};
