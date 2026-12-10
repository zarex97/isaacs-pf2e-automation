import { lazy } from "../lib/lazy.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { t } from "../i18n.mjs";

/**
 * A trait chosen at use, and a Strike armed by a use (both since 1.8.0).
 *
 * `traitChoice` — `{ trait, prompt, with, without }`: the use asks whether to add a trait for a bigger effect. *Megaton
 * Strike*'s Unstable Function: "Add the unstable trait to Megaton Strike. If you do, you deal another extra die of
 * weapon damage." It is not offered when the creature is forbidden that trait (a **Lockout**) or a `traitRequires` for it
 * is unmet — "If you're unable to use unstable actions, you can still use the action normally, but you can't use the
 * unstable function." The trait chosen is stamped on the use's card, so a rider hearing the use reads it like the
 * item's own (`rider:used:trait:<trait>`).
 *
 * `armsStrike` — `{ rules, rulesWithTrait }`: the use arms its creature's next Strike with pf2e rule elements, landed as
 * an effect that the next Strike's damage roll — or its miss, or the end of the turn — takes off. *Megaton Strike*:
 * "You make a Strike, dealing an extra die of weapon damage." `riders` rides on the armed effect, heard by that Strike alone (*Silk Bracelet*). `toConstruct: true` arms the user's construct Dependent instead,
 * when it has one — "Construct Your minion innovation Strikes".
 */

const forbidsModule = lazy(() => import("../riders/forbids.mjs"));
const traitRequiresModule = lazy(() => import("./trait-requires.mjs"));
const dependentsModule = lazy(() => import("../dependents/index.mjs"));

export const ADDED_TRAITS = "addedTraits";
const ARMED = "armedStrike";

/** Uses whose trait was chosen, waiting for their card: item uuid → traits. */
const pending = new Map();

export async function forbiddenTrait(actor, trait) {
    const { forbiddenBy } = await forbidsModule();
    if (forbiddenBy?.(actor, trait)) return true;
    const { unmetRequirement } = await traitRequiresModule();
    return !!unmetRequirement(actor, { system: { traits: { value: [trait] } } });
}

/** Answers given before the use reached the pipeline — a reaction asked while the damage waited: item uuid → choice. */
const preAnswered = new Map();

/** Answer the next trait choice for this item now, so its use card does not ask again (*Negate Damage*). */
export function preAnswer(item, chosen) {
    if (item?.uuid) preAnswered.set(item.uuid, chosen === "with" ? "with" : "without");
}

/** The trait choice: ask, or — if the trait is closed to the creature — proceed without it. */
export async function chooseTrait(item) {
    const spec = configOf(item, "traitChoice");
    if (!spec?.trait) return true;
    const key = `castChoices.${item.id}`;
    if (preAnswered.has(item.uuid)) {
        const chosen = preAnswered.get(item.uuid);
        preAnswered.delete(item.uuid);
        await item.actor.setFlag(LIB_ID, key, { trait: chosen });
        if (chosen === "with" && !spec.afterStrike) pending.set(item.uuid, [spec.trait]);
        return true;
    }
    if (await forbiddenTrait(item.actor, spec.trait)) {
        await item.actor.setFlag(LIB_ID, key, { trait: "without" });
        return true;
    }
    const chosen = await foundry.applications.api.DialogV2.wait({
        window: { title: item.name },
        content: `<p>${game.i18n.localize(spec.prompt ?? "")}</p>`,
        buttons: [
            { action: "without", label: game.i18n.localize(spec.without ?? "") || t("ArmsStrike.Without") },
            { action: "with", label: game.i18n.localize(spec.with ?? "") || t("ArmsStrike.With", { trait: spec.trait }) },
        ],
        rejectClose: false,
    });
    if (!chosen) return false;
    await item.actor.setFlag(LIB_ID, key, { trait: chosen });
    // `afterStrike` (1.8.0): the trait is the armed Strike's, not the use's — *Megaton Strike*'s unstable check "after the
    // Strike" — so the use's card does not carry it; the armed effect says `armed:trait:<trait>` instead.
    if (chosen === "with" && !spec.afterStrike) pending.set(item.uuid, [spec.trait]);
    return true;
}

/** Whether this use chose its trait. */
const chose = (item) => item?.actor?.getFlag(LIB_ID, `castChoices.${item.id}`)?.trait === "with";

/** Rules with each `{actor|path}` written out from the actor, `"none"` for a path that holds nothing. Pure but for the read. */
export function resolveActorInjections(rules, actor) {
    const text = JSON.stringify(rules ?? []).replace(/\{actor\|([^}]+)\}/g, (_whole, path) => {
        const value = String(path).split(".").reduce((at, key) => (at === undefined || at === null ? undefined : at[key]), actor ?? {});
        return value === undefined || value === null || value === "" ? "none" : String(value);
    });
    return JSON.parse(text);
}

/** Arm the next Strike with the entry's rules. */
export async function arm(item) {
    const spec = configOf(item, "armsStrike");
    if (!spec || !item?.actor) return;
    const rules = [...(spec.rules ?? []), ...(chose(item) ? spec.rulesWithTrait ?? [] : [])];
    // A slug a rider can be predicated on, from its own creature's options (`self:effect:<slug>`) — *Gigaton Strike*:
    // "When you succeed at your Strike while using an unstable Megaton Strike". With the trait, it says so.
    const trait = configOf(item, "traitChoice")?.trait;
    const slug = `armed-${item.slug ?? game.pf2e?.system?.sluggify?.(item.name) ?? item.id}${chose(item) && trait ? `-${trait}` : ""}`;
    // `toConstruct`: the inventor's construct makes the Strike — *Megaton Strike*'s "Construct Your minion innovation
    // Strikes" — so its next Strike is the one armed, when the user has a construct Dependent.
    const { constructOf } = spec.toConstruct ? await dependentsModule() : {};
    const holder = (spec.toConstruct && constructOf?.(item.actor)) || item.actor;
    await disarm(holder);
    // `{actor|<path>}` resolved here, "none" where the path holds nothing: pf2e drops a whole rule whose injection
    // finds nothing — an armor inventor's prepared weapon, absent on a weapon inventor, cost Megaton Strike its die.
    const choice = configOf(item, "traitChoice");
    const marked = choice?.afterStrike && chose(item) && trait ? [...rules, { key: "RollOption", option: `armed:trait:${trait}` }] : rules;
    const resolved = resolveActorInjections(marked, holder);
    await holder.createEmbeddedDocuments("Item", [{
        type: "effect",
        name: t("ArmsStrike.Name", { name: item.name }),
        img: item.img,
        system: { slug, rules: resolved, duration: { value: 1, unit: "rounds", expiry: "turn-end", sustained: false }, tokenIcon: { show: true } },
        // `riders` (1.8.0): what the armed Strike sets off — *Silk Bracelet*'s "If it hits, the target … must attempt a
        // Fortitude save" — carried by the effect, so only that Strike hears them.
        flags: { [LIB_ID]: { [ARMED]: { itemId: item.id }, ...(Array.isArray(spec.riders) ? { riders: foundry.utils.deepClone(spec.riders) } : {}) } },
    }]);
}

export async function disarm(actor) {
    const armed = actor?.itemTypes?.effect?.filter((e) => e.getFlag(LIB_ID, ARMED)) ?? [];
    if (armed.length) await actor.deleteEmbeddedDocuments("Item", armed.map((e) => e.id));
}

export const ArmsStrike = {
    register() {
        CastPipeline.before("a trait chosen at use", 9, (item) => chooseTrait(item), { doors: ["action", "feat"] });
        CastPipeline.after("a Strike armed", 40, (cast, item) => arm(item), { doors: ["action", "feat"] });
    },

    registerHooks() {
        // The chosen trait, stamped on the use's own card.
        Hooks.on("preCreateChatMessage", (message) => {
            const uuid = message.flags?.pf2e?.origin?.uuid ?? (message.flags?.pf2e?.context?.type === "self-effect" && message.actor ? message.actor.items.get(message.flags.pf2e.context.item)?.uuid : null);
            const traits = uuid ? pending.get(uuid) : null;
            if (!traits) return;
            pending.delete(uuid);
            message.updateSource({ [`flags.${LIB_ID}.${ADDED_TRAITS}`]: traits });
        });
        // The armed Strike is spent by its damage roll, or by its miss.
        Hooks.on("createChatMessage", async (message) => {
            if (game.user.id !== message.author?.id) return;
            const context = message.flags?.pf2e?.context;
            const actor = message.actor;
            if (!actor || !context) return;
            const missed = context.type === "attack-roll" && ["failure", "criticalFailure"].includes(context.outcome);
            if (context.type === "damage-roll" || missed) await disarm(actor);
        });
        Hooks.on("pf2e.endTurn", async (combatant) => {
            if (game.user.isGM) await disarm(combatant?.actor);
        });
    },
};
