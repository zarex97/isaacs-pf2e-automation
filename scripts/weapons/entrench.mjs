import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * The entrench armor traits (1.8.0). pf2e: "You can position yourself in the armor or reposition its articulated pieces to
 * better protect against some attacks. If you're trained in this armor, while wearing it you can spend a single action to
 * gain a +1 circumstance bonus to AC against a certain type of attack until the start of your next turn." pf2e carries the
 * traits and no action. A creature wearing armor with `entrench-melee` or `entrench-ranged`, and trained in it, is granted
 * *Entrench* for each; using it gives +1 circumstance to AC against that kind of attack until its next turn starts. The
 * action goes when the armor comes off.
 */

const ACTION = "entrench";
const KINDS = ["melee", "ranged"];
const words = (kind) => (kind === "melee"
    ? { name: t("Entrench.NameMelee"), text: t("Entrench.TextMelee"), effect: t("Entrench.EffectMelee") }
    : { name: t("Entrench.NameRanged"), text: t("Entrench.TextRanged"), effect: t("Entrench.EffectRanged") });

/** The kinds a worn armor lets its wearer entrench against. Pure. */
export function entrenchKinds(traits, trained) {
    if (!trained) return [];
    return KINDS.filter((kind) => (traits ?? []).includes(`entrench-${kind}`));
}

function trainedIn(actor) {
    const proficiency = actor?.armorClass?.modifiers?.find?.((m) => m.type === "proficiency");
    return Number(proficiency?.modifier) > 0;
}

async function sync(actor) {
    if (!actor?.isOwner || actor.type !== "character") return;
    const armor = actor.wornArmor;
    const wanted = armor ? entrenchKinds([...(armor.system?.traits?.value ?? []), ...(armor.traits ? [...armor.traits] : [])], trainedIn(actor)) : [];
    const held = actor.itemTypes.action.filter((a) => a.flags?.[LIB_ID]?.[ACTION]);
    const stale = held.filter((a) => !wanted.includes(a.flags[LIB_ID][ACTION])).map((a) => a.id);
    if (stale.length) await actor.deleteEmbeddedDocuments("Item", stale);
    const missing = wanted.filter((kind) => !held.some((a) => a.flags[LIB_ID][ACTION] === kind));
    if (!missing.length) return;
    await actor.createEmbeddedDocuments("Item", missing.map((kind) => ({
        type: "action", name: words(kind).name, img: "icons/svg/shield.svg",
        system: { actionType: { value: "action" }, actions: { value: 1 }, traits: { value: [], rarity: "common" }, description: { value: `<p>${words(kind).text}</p>` } },
        flags: { [LIB_ID]: { [ACTION]: kind } },
    })));
}

const pending = new Map();
function later(actor) {
    if (!actor) return;
    clearTimeout(pending.get(actor.id));
    pending.set(actor.id, setTimeout(() => { pending.delete(actor.id); void sync(actor); }, 300));
}

export const Entrench = {
    register() {
        CastPipeline.after("entrenched in armor", 46, async (_cast, item) => {
            const kind = item?.flags?.[LIB_ID]?.[ACTION];
            if (!kind || !item.actor) return;
            const actor = item.actor;
            const old = actor.itemTypes.effect.filter((e) => e.flags?.[LIB_ID]?.entrenched === kind).map((e) => e.id);
            if (old.length) await actor.deleteEmbeddedDocuments("Item", old);
            await actor.createEmbeddedDocuments("Item", [{
                type: "effect", name: words(kind).effect, img: "icons/svg/shield.svg",
                system: {
                    duration: { value: 1, unit: "rounds", expiry: "turn-start", sustained: false }, start: { value: game.time.worldTime }, tokenIcon: { show: true },
                    rules: [{ key: "FlatModifier", selector: "ac", type: "circumstance", value: 1, predicate: [`item:${kind}`], label: words(kind).effect }],
                },
                flags: { [LIB_ID]: { entrenched: kind } },
            }]);
        }, { doors: ["action"] });
    },
    registerHooks() {
        const onItem = (item) => { if (item.type === "armor" || item.flags?.[LIB_ID]?.[ACTION] === undefined && item.type === "feat") later(item.actor); };
        Hooks.on("createItem", onItem);
        Hooks.on("updateItem", onItem);
        Hooks.on("deleteItem", onItem);
        Hooks.once("ready", () => { for (const actor of game.actors.filter((a) => a.type === "character")) later(actor); });
    },
};
