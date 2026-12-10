import { CastPipeline } from "./cast-pipeline.mjs";
import { ItemPreparation } from "./lib/item-preparation.mjs";
import { buildRidersApi } from "./riders-api.mjs";
import { FrequencyGuard, mayPost } from "./economy/frequency-guard.mjs";
import { Usage, unmetUsage } from "./economy/usage.mjs";
import { Recharge, intervalSeconds } from "./economy/recharge.mjs";
import { SpellFrequency } from "./economy/spell-frequency.mjs";
import { ActorPreparation } from "./lib/actor-preparation.mjs";
import { CheckPipeline } from "./lib/check-pipeline.mjs";
import { DamageBus } from "./lib/damage-bus.mjs";
import { DEGREES, degreeOf } from "./lib/degree.mjs";
import { DetectionModes } from "./lib/detection-modes.mjs";
import { EncounterDamage, OPTION as DAMAGED_THIS_ENCOUNTER, encounterOf } from "./lib/encounter-damage.mjs";
import { flagOf, flagScopes, registerFlagScope } from "./lib/flags.mjs";
import { AUTHORED_KEYS, configOf, sourceOf } from "./lib/config-of.mjs";
import { Coexistence } from "./vanilla/coexistence.mjs";
import { rowsFor } from "./vanilla/describe.mjs";
import { Indicator } from "./vanilla/indicator.mjs";
import { Vanilla } from "./vanilla/table.mjs";
import { RerollPipeline } from "./lib/reroll-pipeline.mjs";
import { ConditionGate } from "./lib/condition-gate.mjs";
import { describeActor, describeDamage, riderOptions, targetingOptions, testPredicate } from "./lib/roll-options.mjs";
import { catchTokens } from "./targeting/catch.mjs";
import { canRotate, configFor, feetOf, originTokenFor } from "./targeting/config.mjs";
import {
    applyHeightening,
    applyThresholds,
    bonusStepsFrom,
    effectiveLevel,
    registerStepProvider,
    stepsFor,
    thresholdsCrossed,
    valueAtLevel,
} from "./targeting/heightening.mjs";
import { AreaTargeting, VARIANT } from "./targeting/index.mjs";
import { aimAngle, discardArea, originOf, placeArea, shapeFromArea } from "./targeting/place.mjs";
import { REAIM } from "./targeting/review.mjs";
import { Refocus, REFOCUSED_HOOK } from "./economy/refocus.mjs";
import { TurnLimit } from "./economy/turn-limit.mjs";

/**
 * Everything the automation offers another module, in one object.
 *
 * This is the contract: once the automation is its own module, this object is what
 * `game.modules.get(<id>).api` holds, and nothing outside it is promised. Grouped by what a caller is
 * doing — registering a stage, aiming an area, reading a roll option — rather than by file, so a file can
 * move without the contract changing.
 */
export function buildApi() {
    return {
        // The single-wrap pipelines. Each takes stages; none of them is wrapped twice.
        castPipeline: CastPipeline,
        damageBus: DamageBus,
        checkPipeline: CheckPipeline,
        actorPreparation: ActorPreparation,
        itemPreparation: ItemPreparation,
        detectionModes: DetectionModes,
        rerollPipeline: RerollPipeline,
        conditionGate: ConditionGate,

        // Area targeting and its registries (`registerPreAim`, `registerAfterAim`, …).
        targeting: AreaTargeting,
        areas: {
            placeArea,
            discardArea,
            originOf,
            shapeFromArea,
            aimAngle,
            catchTokens,
            configFor,
            originTokenFor,
            canRotate,
            feetOf,
            REAIM,
            VARIANT,
        },
        heightening: {
            registerStepProvider,
            bonusStepsFrom,
            effectiveLevel,
            stepsFor,
            applyHeightening,
            applyThresholds,
            thresholdsCrossed,
            valueAtLevel,
        },

        // Allowances pf2e writes down and never enforces or refills.
        recharge: Recharge,
        spellFrequency: SpellFrequency,
        frequencyGuard: FrequencyGuard,
        economy: { intervalSeconds, mayPost },
        usage: { enforceTrait: (trait) => Usage.enforceTrait(trait), traits: () => Usage.traits(), unmetUsage },
        // 1.9.0: Refocus restores a Focus Point, for every class (Docs/adr/0010).
        refocus: {
            registerRequirement: (name, fn) => Refocus.registerRequirement(name, fn),
            registerAmount: (name, fn) => Refocus.registerAmount(name, fn),
            refusalFor: (actor) => Refocus.refusalFor(actor),
            registered: () => Refocus.registered(),
            HOOK: REFOCUSED_HOOK,
        },
        // 1.9.0: one of a trait each turn — a hex.
        turnLimit: { registerTrait: (trait) => TurnLimit.registerTrait(trait), traits: () => TurnLimit.traits() },

        // Roll options, degrees and the encounter's damage mark.
        rollOptions: { testPredicate, targetingOptions, riderOptions, describeActor, describeDamage },
        degree: { DEGREES, degreeOf },
        encounter: { EncounterDamage, encounterOf, DAMAGED_THIS_ENCOUNTER },

        // Which modules' flags carry authored config.
        flags: { registerFlagScope, flagOf, flagScopes },

        // Content nobody authored for this module, by slug: entries other modules register, then this
        // module's own table. `configOf` is what every authored read goes through (Docs/api.md).
        vanilla: {
            register: (moduleId, entries) => Vanilla.register(moduleId, entries),
            registered: () => Vanilla.registered(),
            covered: () => Vanilla.covered(),
            configOf,
            sourceOf,
            AUTHORED_KEYS,
            // Which spells another active automation module covers, and who a table rider is left to.
            covering: () => Coexistence.covered(),
            deferredTo: (slug) => Coexistence.deferredTo(slug),
            // The indicator's panel for an item, and its rows.
            openPanel: (item) => Indicator.open(item),
            describe: (item) => rowsFor(item),
        },

        // The rider engine, the GM relay, lingering ground, overlap and enemies-only terrain.
        ...buildRidersApi(),
    };
}
