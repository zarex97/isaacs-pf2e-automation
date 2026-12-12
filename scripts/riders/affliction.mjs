import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { RiderExtensions } from "./extensions.mjs";

/**
 * An affliction: stages, each with its damage and its conditions, and the save that moves between them.
 *
 * *Spider Sting*: "Failure The target is afflicted with spider venom at stage 1. Critical Failure … at stage 2. …
 * Maximum Duration 4 rounds; Stage 1 1d4 poison damage and Enfeebled 1 (1 round); Stage 2 1d4 poison damage and
 * Enfeebled 2 (1 round)". pf2e's own affliction item is not available outside its development builds, so the
 * affliction is an effect: its badge is the stage, its rules grant the stage's conditions (gone with it), and its
 * flag holds the stages, the DC and the rounds it has run. A stage's damage is rolled and applied as the stage
 * begins; at the end of each of the creature's turns it saves — a critical success two stages down, a success one,
 * a failure one up, a critical failure two — and below stage 1 it ends, as it does when its maximum duration passes.
 * A new stage is a new effect, so the conditions it grants are that stage's and no other's.
 */

const FLAG = "affliction";

/** How far one save moves the stage. */
export const STAGE_STEP = { criticalSuccess: -2, success: -1, failure: 1, criticalFailure: 2 };
const DEGREES = ["criticalFailure", "failure", "success", "criticalSuccess"];

/** The stage after a save: below 1 is cured (0), above the last is the last. */
export function nextStage(stage, outcome, maxStage) {
    const next = stage + (STAGE_STEP[outcome] ?? 0);
    return next < 1 ? 0 : Math.min(next, maxStage);
}

/** The effect that is the affliction at one stage. `state`: `{ name, stages, dc, maxRounds, rounds, img, level, origin }`. */
export function afflictionEffect(state, stage, conditionUuid = (slug) => `Compendium.pf2e.conditionitems.Item.${slug}`) {
    const current = state.stages[stage - 1] ?? { conditions: [] };
    const rules = (current.conditions ?? []).map((c) => ({
        key: "GrantItem",
        uuid: conditionUuid(c.slug),
        allowDuplicate: false,
        ...(c.value ? { alterations: [{ mode: "override", property: "badge-value", value: c.value }] } : {}),
    }));
    return {
        type: "effect",
        name: `${state.name} (${t("Affliction.Stage", { stage })})`,
        img: state.img ?? "icons/svg/poison.svg",
        system: {
            level: { value: state.level ?? 1 },
            badge: { type: "counter", value: stage, max: state.stages.length },
            duration: { value: -1, unit: "unlimited", expiry: null, sustained: false },
            tokenIcon: { show: true },
            traits: { value: [], rarity: "common" },
            rules,
        },
        flags: { [LIB_ID]: { [FLAG]: { ...state, stage } } },
    };
}

export const Affliction = {
    /** Afflict the rider's creature — or, already afflicted by it, take it further by the stage this exposure gives. */
    async apply(rider, context, { dc, item }) {
        const actor = context.actor;
        const spec = rider.apply;
        if (!actor || !dc) return null;
        // Immune to its kind (1.9.0) — a disease against a creature immune to diseases — unless `bypassImmunity` reaches it:
        // *Mycological Malady*'s "Undead that aren't incorporeal … don't have their normal immunity to this disease".
        if (immuneTo(actor, spec)) {
            context.notes.push(t("Affliction.Immune", { actor: actor.name, name: game.i18n.localize(spec.name ?? "") }));
            return null;
        }
        const stage = Math.max(1, Number(spec.stage) || 1);
        const name = game.i18n.localize(spec.name ?? "");
        const existing = afflictionsOn(actor).find((e) => stateOf(e).name === name);
        if (existing) {
            const state = stateOf(existing);
            const next = Math.min(state.stage + stage, state.stages.length);
            context.notes.push(t("Affliction.Again", { actor: actor.name, name, stage: next }));
            return toStage(existing, next);
        }
        // `@item.rank` in a stage's damage is the cast's rank (1.9.0) — *Curse of Death*'s "(max(4,(@item.rank)-1))d6".
        const rank = Number(item?.rank) || 1;
        const stages = (spec.stages ?? []).map((st) => ({ ...st, damage: (st.damage ?? []).map((d) => ({ ...d, formula: String(d.formula ?? "").replaceAll("@item.rank", String(rank)) })) }));
        const state = {
            // How far it can climb (1.9.0) — *Curse of Death*'s success: "the stage of the curse can't increase beyond stage 1".
            ...(Number(spec.maxStage) > 0 ? { maxStage: Number(spec.maxStage) } : {}),
            // The effect it ends with, on the same creature (1.9.0) — "This disease ends when the spell ends".
            ...(spec.withEffect?.slug ? { withEffect: spec.withEffect.slug } : {}),
            name,
            stages,
            save: spec.save ?? "fortitude",
            dc,
            maxRounds: Number(spec.maxRounds) || null,
            rounds: 0,
            img: item?.img ?? null,
            level: Number(spec.level) || item?.level || 1,
            origin: context.originActor?.uuid ?? null,
            // What kind of affliction — a poison, a disease, a curse — for whatever eases it (`cleanse.mjs`).
            traits: spec.traits ?? [],
        };
        return begin(actor, state, stage);
    },

    /**
     * One stage down, once per case — *Cleanse Affliction*'s "If it has advanced past stage one, reduce the stage by
     * one. This reduction can be applied only once to a given case". The case remembers (`cleansed`). The effect
     * that is the new stage, or the one there was.
     */
    async ease(effect) {
        const state = stateOf(effect);
        if (!state || state.cleansed || state.stage <= 1) return effect;
        await effect.update({ [`flags.${LIB_ID}.${FLAG}.cleansed`]: true });
        return toStage(effect, state.stage - 1);
    },

    /** The end of the creature's turn: a save against each affliction it carries. Active GM only. */
    async recover(actor) {
        for (const effect of afflictionsOn(actor)) await recoverOne(actor, effect);
    },

    /**
     * `affliction-saves` (1.9.0): a save at once against each affliction the target carries whose stage lasts a day or less,
     * moving its stage as its own save would — *Restorative Moment*: "can immediately attempt one saving throw against each
     * affliction it has with a stage length of 1 day or less". This module's afflictions, whose stages last a round unless
     * their `stageLength` says otherwise (pf2e's own affliction items are not enabled in its release builds).
     */
    async savesNow(rider, context) {
        const actor = context.actor;
        if (!actor) return;
        const limit = Number(rider.apply.maxStageSeconds) || 86400;
        for (const effect of afflictionsOn(actor)) {
            if (stageSeconds(stateOf(effect).stageLength ?? { value: 1, unit: "rounds" }) > limit) continue;
            await recoverOne(actor, effect, { advanceRounds: false });
        }
    },

    register() {
        RiderExtensions.registerApplyType("affliction-saves", (rider, context) => Affliction.savesNow(rider, context));
    },
    registerHooks() {
        Hooks.on("deleteItem", async (item) => {
            if (game.users.activeGM?.id !== game.user.id || item.type !== "effect" || !item.slug || !item.actor) return;
            const ids = afflictionsOn(item.actor).filter((e) => stateOf(e).withEffect === item.slug).map((e) => e.id);
            if (ids.length) await item.actor.deleteEmbeddedDocuments("Item", ids);
        });
        Hooks.on("pf2e.endTurn", (combatant) => {
            if (game.users.activeGM?.id === game.user.id) Affliction.recover(combatant?.actor);
        });
    },
};

function afflictionsOn(actor) {
    return actor?.itemTypes?.effect?.filter((e) => e.flags?.[LIB_ID]?.[FLAG]) ?? [];
}

function stateOf(effect) {
    return effect.flags[LIB_ID][FLAG];
}

/** The affliction at a stage, and that stage's damage. */
async function begin(actor, state, stage) {
    const [created] = await actor.createEmbeddedDocuments("Item", [afflictionEffect(state, stage, conditionUuid)]);
    await stageDamage(actor, state, stage);
    return created ?? null;
}

/** Another stage — or the same one again, which is its damage again. */
async function toStage(effect, stage, rounds = stateOf(effect).rounds) {
    const actor = effect.actor;
    const state = { ...stateOf(effect), rounds };
    if (stage === state.stage) {
        await effect.update({ [`flags.${LIB_ID}.${FLAG}.rounds`]: rounds });
        await stageDamage(actor, state, stage);
        return effect;
    }
    await effect.delete();
    return begin(actor, state, stage);
}

function conditionUuid(slug) {
    return game.pf2e?.ConditionManager?.getCondition?.(slug)?.sourceId ?? `Compendium.pf2e.conditionitems.Item.${slug}`;
}

async function stageDamage(actor, state, stage) {
    // A stage that kills — *Curse of Death*'s "Stage 4 death" (1.9.0), as the `death` apply type does it.
    if (state.stages[stage - 1]?.death && actor) {
        const { applyRiderList, postNotes } = await import("./apply.mjs");
        const context = { actor, originActor: actor, originToken: null, item: null, target: actor.getActiveTokens?.(true, true)?.[0] ?? null, eventTarget: null, adjustments: [], notes: [], prompts: [], choices: [], moves: [] };
        await applyRiderList([{ self: true, apply: { type: "death" } }], context);
        if (context.notes.length) await postNotes({ notes: context.notes, item: null, originActor: actor, actor, outcome: null });
    }
    const parts = (state.stages[stage - 1]?.damage ?? []).map((d) => `(${d.formula})[${d.type ?? "untyped"}]`);
    const DamageRoll = CONFIG.Dice.rolls.find((cls) => cls.name === "DamageRoll");
    if (parts.length === 0 || !DamageRoll || !actor) return;
    const roll = await new DamageRoll(parts.length === 1 ? parts[0] : `{${parts.join(",")}}`).evaluate();
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `${state.name} — ${t("Affliction.Stage", { stage })}` });
    await actor.applyDamage({ damage: roll, token: actor.getActiveTokens?.(true, true)?.[0] ?? null });
}

/** One save against one of this module's afflictions, its stage moved; `advanceRounds` counts a turn's end toward its limit. */
async function recoverOne(actor, effect, { advanceRounds = true } = {}) {
    const state = stateOf(effect);
    const rounds = (Number(state.rounds) || 0) + (advanceRounds ? 1 : 0);
    const statistic = actor.getStatistic?.(state.save);
    const roll = statistic ? await statistic.roll({ dc: { value: state.dc }, skipDialog: true, label: state.name, extraRollOptions: ["affliction", "poison"] }) : null;
    const outcome = DEGREES[roll?.degreeOfSuccess ?? -1];
    const stage = outcome ? nextStage(state.stage, outcome, Math.min(state.stages.length, Number(state.maxStage) || Infinity)) : state.stage;
    if (stage === 0 || (state.maxRounds && rounds >= state.maxRounds)) {
        await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t(stage === 0 ? "Affliction.Cured" : "Affliction.Expired", { actor: actor.name, name: state.name })}</p>` });
        await effect.delete();
        return;
    }
    await toStage(effect, stage, rounds);
}

/** A pf2e duration `{ value, unit }` in seconds; an unknown unit counts as longer than any limit. Pure. */
export function stageSeconds(duration) {
    const per = { rounds: 6, round: 6, minutes: 60, minute: 60, hours: 3600, hour: 3600, days: 86400, day: 86400, weeks: 604800, week: 604800 };
    const value = Number(duration?.value);
    return per[duration?.unit] && Number.isFinite(value) ? value * per[duration.unit] : Infinity;
}

/**
 * Whether a creature is immune to an affliction by its traits — a disease, a poison. `bypassImmunity: { traits, not }`: a
 * creature with one of `traits` and none of `not` is not. Pure over what it reads.
 */
export function immuneByTraits({ immunities = [], creatureTraits = [], afflictionTraits = [], bypass = null }) {
    if (!afflictionTraits.some((trait) => immunities.includes(trait))) return false;
    if (!bypass) return true;
    const reached = (bypass.traits ?? []).some((trait) => creatureTraits.includes(trait)) && !(bypass.not ?? []).some((trait) => creatureTraits.includes(trait));
    return !reached;
}

function immuneTo(actor, spec) {
    return immuneByTraits({
        immunities: (actor.system?.attributes?.immunities ?? []).map((i) => i.type),
        creatureTraits: [...(actor.traits ?? actor.system?.traits?.value ?? [])],
        afflictionTraits: spec.traits ?? [],
        bypass: spec.bypassImmunity ?? null,
    });
}
