import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { REFOCUSED_HOOK } from "../economy/refocus.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

/**
 * What a familiar ability gives its master (1.9.0). pf2e keeps a familiar ability's rules on the familiar, where they cannot
 * reach the master; these keys carry them across while the familiar holds the ability.
 *
 * - `masterEffect: { uuid }` — the master carries that effect while it is held (*Extra Alchemy*: pf2e's Effect: Extra
 *   Alchemy, one more Advanced Alchemy item).
 * - `masterAction: { name, text, actionType, actions, traits, frequency, adjacent, resource: { slug, amount } }` — the master
 *   has that action while it is held, with pf2e's own frequency; with `adjacent`, using it is refused unless the familiar
 *   stands beside the master; `resource` adds `amount` to that special resource, never past its maximum (*Extra Vial*).
 *
 * - `healsOnRefocus: true` — *Focused Rejuvenation*: "Your familiar regains 1 Hit Point per level whenever you Refocus."
 *   The master's Refocus heals the familiar by the master's level, never past its maximum.
 *
 * - `accompanies: { skill, bonus, masterBonus }` — *Accompanist*: "Whenever you attempt a Performance check, if your familiar
 *   is nearby and can act, it accompanies you … a +1 circumstance bonus, or +2 if you're a master in Performance." The
 *   master's check in `skill` takes the bonus while the familiar stands on the master's scene, alive and able to act.
 *
 * And for a familiar's Speeds: `landSwimTop` on the familiar is the highest land or swim base Speed its other abilities set,
 * at least its own 25 feet, for a rule to read (*Amphibious*: "a land Speed and a swim Speed, each equal to its highest land Speed or swim Speed").
 */

const SOURCE = "familiarSource";
const ACTION = "familiarMasterAction";

const masterOf = (familiar) => (familiar?.type === "familiar" ? game.actors.get(familiar.system?.master?.id ?? "") ?? null : null);

/** The highest land or swim BaseSpeed among a familiar's items, other than `except`. Pure over the items. */
export function landSwimTop(items, except = null) {
    // A familiar starts with a 25-foot land Speed.
    let top = 25;
    for (const item of items) {
        if (except && (item === except || item.id === except.id)) continue;
        for (const rule of item.system?.rules ?? []) {
            if (rule.key !== "BaseSpeed") continue;
            let selector = String(rule.selector ?? "");
            const injected = /^\{item\|flags\.system\.rulesSelections\.(\w+)\}$/.exec(selector);
            if (injected) selector = item.flags?.system?.rulesSelections?.[injected[1]] ?? item.flags?.pf2e?.rulesSelections?.[injected[1]] ?? "";
            if (selector !== "land" && selector !== "swim") continue;
            const value = Number(rule.value);
            if (Number.isFinite(value)) top = Math.max(top, value);
        }
    }
    return top;
}

async function sync(familiar) {
    if (familiar?.type !== "familiar" || game.users?.activeGM?.id !== game.user?.id) return;
    const master = masterOf(familiar);
    // The top land or swim Speed, for Amphibious.
    const top = landSwimTop(familiar.items.filter((i) => !configOf(i, "landSwimFromTop")));
    if (familiar.getFlag(LIB_ID, "landSwimTop") !== top) await familiar.setFlag(LIB_ID, "landSwimTop", top);
    if (!master) return;
    const held = familiar.items.filter((i) => configOf(i, "masterEffect") || configOf(i, "masterAction"));
    // Effects and actions whose ability is gone go with it.
    for (const item of master.items.filter((i) => i.flags?.[LIB_ID]?.[SOURCE])) {
        if (!held.some((h) => h.id === item.flags[LIB_ID][SOURCE])) await item.delete();
    }
    for (const ability of held) {
        const has = master.items.some((i) => i.flags?.[LIB_ID]?.[SOURCE] === ability.id);
        if (has) continue;
        const effect = configOf(ability, "masterEffect");
        if (effect?.uuid) {
            const source = (await fromUuid(effect.uuid))?.toObject();
            if (source) {
                foundry.utils.setProperty(source, `flags.${LIB_ID}.${SOURCE}`, ability.id);
                await master.createEmbeddedDocuments("Item", [source]);
            }
        }
        const action = configOf(ability, "masterAction");
        if (action) {
            await master.createEmbeddedDocuments("Item", [{
                type: "action", name: game.i18n.localize(action.name ?? ability.name), img: ability.img,
                system: { actionType: { value: action.actionType ?? "action" }, actions: { value: action.actionType === "free" ? null : Number(action.actions) || 1 },
                    traits: { value: action.traits ?? [], rarity: "common" }, description: { value: `<p>${game.i18n.localize(action.text ?? "")}</p>` },
                    ...(action.frequency ? { frequency: { max: Number(action.frequency.max) || 1, value: Number(action.frequency.max) || 1, per: action.frequency.per ?? "day" } } : {}) },
                flags: { [LIB_ID]: { [SOURCE]: ability.id, [ACTION]: { abilityId: ability.id, familiarId: familiar.id } } },
            }]);
        }
    }
}

const UNABLE = ["unconscious", "paralyzed", "petrified", "stunned", "dying"];

/** The circumstance bonus a familiar's accompaniment gives, or 0. Pure. */
export function accompaniment(spec, { rank = 0, able = false } = {}) {
    if (!spec || !able) return 0;
    return rank >= 3 ? Number(spec.masterBonus ?? 2) : Number(spec.bonus ?? 1);
}

export const FamiliarMaster = {
    register() {
        CheckPipeline.before("a familiar accompanies its master", 38, (check, context) => {
            const master = context?.actor;
            if (master?.type !== "character" || typeof check?.push !== "function") return;
            for (const familiar of game.actors.filter((a) => a.type === "familiar" && a.system?.master?.id === master.id)) {
                const spec = familiar.items.map((i) => configOf(i, "accompanies")).find(Boolean);
                if (!spec?.skill || !(context.domains ?? []).includes(spec.skill)) continue;
                const mine = master.getActiveTokens?.(true, true)?.[0];
                const its = familiar.getActiveTokens?.(true, true)?.[0];
                const able = !!mine && !!its && mine.parent === its.parent && (familiar.system.attributes.hp.value ?? 0) > 0
                    && !familiar.itemTypes.condition.some((c) => UNABLE.includes(c.slug));
                const bonus = accompaniment(spec, { rank: master.skills?.[spec.skill]?.rank ?? 0, able });
                if (bonus) check.push(new game.pf2e.Modifier({ slug: "familiar-accompanies", label: t("FamiliarMaster.Accompanies", { familiar: familiar.name }), modifier: bonus, type: "circumstance" }));
            }
        });
        CastPipeline.before("a familiar's gift to its master, refused when apart", 4, (item) => {
            const spec = item?.flags?.[LIB_ID]?.[ACTION];
            if (!spec) return true;
            const familiar = game.actors.get(spec.familiarId);
            const action = configOf(familiar?.items?.get(spec.abilityId), "masterAction");
            if (!action?.adjacent) return true;
            const a = item.actor?.getActiveTokens?.(true, false)?.[0];
            const b = familiar?.getActiveTokens?.(true, false)?.[0];
            if (a && b && a.document.parent === b.document.parent && a.distanceTo(b) <= 5) return true;
            ui.notifications.warn(t("FamiliarMaster.NotAdjacent", { familiar: familiar?.name ?? "" }));
            return false;
        }, { doors: ["action"] });
        CastPipeline.after("a familiar's gift to its master", 43, async (_cast, item) => {
            const spec = item?.flags?.[LIB_ID]?.[ACTION];
            if (!spec) return;
            const familiar = game.actors.get(spec.familiarId);
            const resource = configOf(familiar?.items?.get(spec.abilityId), "masterAction")?.resource;
            const actor = item.actor;
            if (!resource?.slug || typeof actor?.updateResource !== "function") return;
            const now = actor.getResource?.(resource.slug);
            if (!now) return void ui.notifications.warn(t("FamiliarMaster.NoResource", { actor: actor.name }));
            const next = Math.min(Number(now.max) || Infinity, (Number(now.value) || 0) + (Number(resource.amount) || 1));
            await actor.updateResource(resource.slug, next);
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("FamiliarMaster.Gained", { actor: actor.name, value: next, max: now.max ?? "" })}</p>` });
        }, { doors: ["action"] });
    },
    registerHooks() {
        // Called on the client that Refocused, which owns the master and, as a rule, its familiar.
        Hooks.on(REFOCUSED_HOOK, async (master) => {
            for (const familiar of game.actors.filter((a) => a.type === "familiar" && a.system?.master?.id === master?.id)) {
                if (!familiar.isOwner || !familiar.items.some((i) => configOf(i, "healsOnRefocus") === true)) continue;
                const hp = familiar.system.attributes.hp;
                if (!(hp.value > 0)) continue;
                const next = Math.min(Number(hp.max) || 0, (Number(hp.value) || 0) + (Number(master.level) || 1));
                if (next <= hp.value) continue;
                await familiar.update({ "system.attributes.hp.value": next });
                await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiar }), content: `<p>${t("FamiliarMaster.Rejuvenated", { familiar: familiar.name, value: next - hp.value })}</p>` });
            }
        });
        for (const hook of ["createItem", "updateItem", "deleteItem"]) Hooks.on(hook, (item) => { if (item.parent?.type === "familiar") void sync(item.parent); });
        Hooks.on("createActor", (actor) => void sync(actor));
        Hooks.once("ready", () => { for (const actor of game.actors.filter((a) => a.type === "familiar")) void sync(actor); });
    },
};
