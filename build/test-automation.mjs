/**
 * Offline checks for the automation: plain Node against the module's own sources, no Foundry.
 *
 * What can be checked without a world is checked here — the arithmetic, the order stages run in, what a
 * registry refuses, which strings exist, and the module's shape (one wrap per method, no import from
 * outside itself). What needs a world is driven live; see `Docs/tools/live-verification.md`.
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { check, report } from "./lib/check.mjs";

const ROOT = path.resolve(url.fileURLToPath(new URL(".", import.meta.url)), "..");
const SCRIPTS = path.join(ROOT, "scripts");

/* -------------------------------------------------------------------------------------------- */
/*  Stubs                                                                                        */
/* -------------------------------------------------------------------------------------------- */

/** pf2e's Predicate, as far as these tests need it: strings, not/or/and, and numeric comparisons. */
class StubPredicate {
    constructor(statements) {
        this.statements = statements;
    }

    test(options) {
        const set = options instanceof Set ? options : new Set(options);
        return this.statements.every((statement) => evaluate(statement, set));
    }
}

function evaluate(statement, options) {
    if (typeof statement === "string") return options.has(statement);
    if ("not" in statement) return !evaluate(statement.not, options);
    if ("or" in statement) return statement.or.some((s) => evaluate(s, options));
    if ("and" in statement) return statement.and.every((s) => evaluate(s, options));
    const COMPARE = { gt: (a, b) => a > b, gte: (a, b) => a >= b, lt: (a, b) => a < b, lte: (a, b) => a <= b, eq: (a, b) => a === b };
    const op = Object.keys(COMPARE).find((k) => k in statement);
    const [key, value] = statement[op];
    return [...options].some((o) => o.startsWith(`${key}:`) && COMPARE[op](Number(o.slice(key.length + 1)), Number(value)));
}

globalThis.game = { pf2e: { Predicate: StubPredicate } };

const { testPredicate } = await import("../scripts/lib/roll-options.mjs");
const { degreeOf } = await import("../scripts/lib/degree.mjs");
const heightening = await import("../scripts/targeting/heightening.mjs");
const { intervalSeconds } = await import("../scripts/economy/recharge.mjs");
const { mayPost, FrequencyGuard } = await import("../scripts/economy/frequency-guard.mjs");
const { Extensions } = await import("../scripts/targeting/extensions.mjs");
const { CastPipeline, CAST_PRIORITY } = await import("../scripts/cast-pipeline.mjs");
const { DamageBus } = await import("../scripts/lib/damage-bus.mjs");
const { CheckPipeline } = await import("../scripts/lib/check-pipeline.mjs");
const { RerollPipeline } = await import("../scripts/lib/reroll-pipeline.mjs");
const { ActorPreparation } = await import("../scripts/lib/actor-preparation.mjs");
const { DetectionModes } = await import("../scripts/lib/detection-modes.mjs");
const { flagOf, flagScopes, registerFlagScope } = await import("../scripts/lib/flags.mjs");
const { describe, canRotate, feetOf } = await import("../scripts/targeting/config.mjs");
const { buildApi } = await import("../scripts/api.mjs");
const { LIB_ID } = await import("../scripts/id.mjs");

const throws = (fn) => {
    try {
        fn();
        return false;
    } catch {
        return true;
    }
};

/* -------------------------------------------------------------------------------------------- */
/*  Predicates and degrees                                                                        */
/* -------------------------------------------------------------------------------------------- */

check("an empty predicate passes", testPredicate([], new Set()), true);
check("a missing option fails", testPredicate(["a"], new Set(["b"])), false);
check("a present option passes", testPredicate(["a"], new Set(["a"])), true);

const degree = (dieValue, modifier, dc, adjustments = null) => degreeOf({ dieValue, modifier, dc, adjustments }).key;
check("ten under the DC is a critical failure", degree(10, 0, 20), "criticalFailure");
check("nine under the DC is a failure", degree(11, 0, 20), "failure");
check("exactly the DC is a success", degree(10, 10, 20), "success");
check("ten over the DC is a critical success", degree(10, 20, 20), "criticalSuccess");
check("a natural 20 raises a failure to a success", degree(20, -5, 20), "success");
check("a natural 1 lowers a success to a failure", degree(1, 25, 20), "failure");
check("a natural 20 cannot exceed a critical success", degree(20, 20, 20), "criticalSuccess");
check("a natural 1 cannot fall below a critical failure", degree(1, 0, 20), "criticalFailure");
const bump = { all: { label: "test", amount: 1 } };
check("an adjustment raises the degree", degree(10, 10, 20, bump), "criticalSuccess");
check("an adjustment naming another outcome does not apply", degree(10, 10, 20, { failure: { label: "t", amount: 1 } }), "success");
check("a named adjustment jumps straight to its degree", degree(10, 0, 20, { all: { label: "t", amount: "criticalSuccess" } }), "criticalSuccess");

/* -------------------------------------------------------------------------------------------- */
/*  Heightening                                                                                  */
/* -------------------------------------------------------------------------------------------- */

const { stepsFor, applyHeightening, applyThresholds, valueAtLevel, thresholdsCrossed, bonusStepsFrom, effectiveLevel, registerStepProvider } = heightening;

check("a cast at its base rank has taken no steps", stepsFor({ baseRank: 3, castRank: 3 }), 0);
check("each rank above the base is a step", stepsFor({ baseRank: 3, castRank: 6 }), 3);
check("an interval of two counts every second rank", stepsFor({ baseRank: 1, castRank: 6, interval: 2 }), 2);
check("steps are never negative", stepsFor({ baseRank: 5, castRank: 3 }), 0);
check("bonus steps add to the steps the rank earned", stepsFor({ baseRank: 1, castRank: 10, bonusSteps: 2 }), 11);

const grown = applyHeightening({ maxTargets: 1, range: 60, areas: 3, length: 15 }, { maxTargets: 1, range: 10, areas: 1, length: 5 }, { baseRank: 4, castRank: 6 });
check("per-step growth applies to every number the block grows", [grown.maxTargets, grown.range, grown.areas, grown.length, grown.steps], [3, 80, 5, 25, 2]);
check("steps are reported even with no block to apply", applyHeightening({}, undefined, { baseRank: 8, castRank: 10 }).steps, 2);
check("a number the base does not have does not grow", applyHeightening({ maxTargets: 0 }, { maxTargets: 1 }, { baseRank: 1, castRank: 5 }).maxTargets, 0);

const thresholds = applyThresholds({ maxTargets: 1, areas: 1, range: 0, length: 0 }, { at: { 12: { maxTargets: 1 }, 16: { maxTargets: 1 } } }, 16);
check("named-level growth arrives at each threshold reached", thresholds.maxTargets, 3);
check("a value ladder answers the highest threshold reached", [10, 13, 18, 20].map((level) => valueAtLevel({ base: 1, at: { 12: 2, 18: 3 } }, level)), [1, 2, 3, 3]);
check("a counter crosses each threshold once, on the way up", thresholdsCrossed([{ at: 5 }, { at: 8 }], 4, 8).map((t) => t.at), [5, 8]);
check("…and never on the way down", thresholdsCrossed([{ at: 5 }], 6, 4), []);

check("no providers, no bonus steps", bonusStepsFrom(["sky:zenith"]), 0);
registerStepProvider("the test sky", (options) => (options.has("sky:zenith") ? 4 : options.has("sky:ascendant") ? 2 : 0));
registerStepProvider("a test boon", (options) => (options.has("boon") ? 1 : 0));
check("providers' steps add up", [bonusStepsFrom([]), bonusStepsFrom(["sky:ascendant"]), bonusStepsFrom(["sky:zenith", "boon"])], [0, 2, 5]);
check("a provider answering nonsense or less than zero adds nothing", (() => {
    registerStepProvider("a broken provider", () => -3);
    return bonusStepsFrom(["boon"]);
})(), 1);
check("a step is worth two levels at a threshold", effectiveLevel({ level: 12, getRollOptions: () => ["sky:ascendant"] }), 16);
check("a provider's name is taken once", throws(() => registerStepProvider("a test boon", () => 0)), true);

/* -------------------------------------------------------------------------------------------- */
/*  Allowances                                                                                   */
/* -------------------------------------------------------------------------------------------- */

check("an hour is 3600 seconds", intervalSeconds("PT1H"), 3600);
check("ten minutes is 600", intervalSeconds("PT10M"), 600);
check("a day, a round and a week are left to pf2e", [intervalSeconds("day"), intervalSeconds("round"), intervalSeconds("P1W")], [0, 0, 0]);

const f = (value) => ({ value, max: 1, per: "PT10M" });
check(
    "a use card at zero is refused unless pf2e just counted that use; spells and frequency-less items pass",
    [
        mayPost({ type: "feat", slug: "x", frequency: f(1) }),
        mayPost({ type: "feat", slug: "x", frequency: f(0) }),
        mayPost({ type: "feat", slug: "x", frequency: f(0), justCounted: true }),
        mayPost({ type: "spell", slug: "x", frequency: f(0) }),
        mayPost({ type: "action", slug: "x", frequency: null }),
    ],
    [true, false, true, true, true],
);
check("an unregistered slug is not exempt", mayPost({ type: "feat", slug: "rewind", frequency: f(0) }), false);
FrequencyGuard.exempt("rewind");
check("a slug another module counts itself is left alone", mayPost({ type: "feat", slug: "rewind", frequency: f(0) }), true);

/* -------------------------------------------------------------------------------------------- */
/*  Area targeting's registries                                                                  */
/* -------------------------------------------------------------------------------------------- */

{
    const ran = [];
    Extensions.registerPreAim("second", 20, () => ran.push("second"));
    Extensions.registerPreAim("first", 10, () => ran.push("first"));
    check("pre-aim checks run in priority order and pass when nothing refuses", [await Extensions.preAim({}, {}), ran], [true, ["first", "second"]]);
    Extensions.registerPreAim("refuses", 15, () => false);
    ran.length = 0;
    check("a pre-aim check answering false refuses, and stops the ones after it", [await Extensions.preAim({}, {}), ran], [false, ["first"]]);

    check("no aimed handler: the review goes ahead", await Extensions.aimed({}, [], null), undefined);
    Extensions.registerAimed("not mine", 10, () => undefined);
    Extensions.registerAimed("a place, not people", 20, async (config) => (config.place ? true : undefined));
    check("an aimed handler that answers ends the run with its answer", [await Extensions.aimed({ place: true }, [], null), await Extensions.aimed({}, [], null)], [true, undefined]);

    const after = [];
    Extensions.registerAfterAim("b", 20, async () => after.push("b"));
    Extensions.registerAfterAim("a", 10, async () => after.push("a"));
    await Extensions.afterAim({}, [], null);
    check("after-aim steps are awaited in priority order", after, ["a", "b"]);

    check("no resolver: the caster's own token", Extensions.originFor({}, {}), null);
    Extensions.registerOriginResolver("elsewhere", 10, (_actor, item) => (item.elsewhere ? "the other token" : null));
    check("the first resolver to answer decides the origin", [Extensions.originFor({}, { elsewhere: true }), Extensions.originFor({}, {})], ["the other token", null]);

    check("no scope predicate: nothing unauthored is in scope", Extensions.inScope({ type: "spell" }), false);
    Extensions.registerScopePredicate("focus spells", (item) => item.traits?.includes("focus"));
    check("a registered scope predicate claims its items", [Extensions.inScope({ traits: ["focus"] }), Extensions.inScope({ traits: [] })], [true, false]);

    check("no area count: one area", await Extensions.areaCount({}, {}), 0);
    Extensions.registerAreaCount((cast) => (cast.pool === 0 ? false : cast.pool));
    check("the area count can name a number or refuse", [await Extensions.areaCount({ pool: 3 }, {}), await Extensions.areaCount({ pool: 0 }, {})], [3, false]);
    check("there is one area count per world", throws(() => Extensions.registerAreaCount(() => 1)), true);
    check("a registration's name is taken once", throws(() => Extensions.registerPreAim("first", 1, () => true)), true);
    check("a registration must be a function", throws(() => Extensions.registerAfterAim("nothing", 1, null)), true);
}

/* -------------------------------------------------------------------------------------------- */
/*  The pipelines                                                                                */
/* -------------------------------------------------------------------------------------------- */

{
    CastPipeline.registerDefaults();
    CastPipeline.before("a refusal", 30, (spell) => !spell.refuse);
    CastPipeline.before("a price", 60, () => true);
    check(
        "the cast pipeline's own stages sit at their priorities, others between",
        CastPipeline.stages().before.map((s) => `${s.priority} ${s.name}`),
        [`${CAST_PRIORITY.conditions} an ability a condition refuses`, `${CAST_PRIORITY.forbids} what a form forbids`, `${CAST_PRIORITY.requires} what a spell needs`, `${CAST_PRIORITY.sacrifice} a minion sacrificed`, `${CAST_PRIORITY.weaponVariant} a variant from the weapon in hand`, `${CAST_PRIORITY.actionVariant} the actions spent`, `${CAST_PRIORITY.castChoice} a choice made as it is cast`, `${CAST_PRIORITY.aim} area targeting`, "30 a refusal", `${CAST_PRIORITY.castCost} a cost paid as it is cast`, `${CAST_PRIORITY.spellFrequency} spell frequency`, "60 a price"],
    );

    const seen = [];
    CastPipeline.after("second", 20, (cast, spell) => seen.push(["second", cast, spell]));
    CastPipeline.after("first", 10, (cast, spell) => seen.push(["first", cast, spell]));
    await CastPipeline.afterCast("the variant", "the original");
    check("after-cast stages see what was cast and what the caster owns, in order", seen, [
        ["first", "the variant", "the original"],
        ["second", "the variant", "the original"],
    ]);
    check("a stage's name is taken once", throws(() => CastPipeline.before("a price", 70, () => true)), true);
}

{
    // The cast pipeline refuses on anything falsy — a closed dialog answers null, and that must refuse.
    const { CastPipeline: Fresh } = await import(`../scripts/cast-pipeline.mjs?falsy`);
    Fresh.before("answers null", 10, () => null);
    Fresh.before("never reached", 20, () => {
        throw new Error("a refused cast ran a later stage");
    });
    check("a null answer refuses the cast", await Fresh.beforeCast({}, {}), false);
}

{
    // Four doors (1.8.0, Docs/adr/0006): a stage serves the doors it names, spells alone by default.
    const { CastPipeline: Doors, DOOR, doorOfItem } = await import(`../scripts/cast-pipeline.mjs?doors`);
    const ran = [];
    Doors.before("a spell's stage", 10, (item) => ran.push(["spell's", item.type]) > 0);
    Doors.before("every ability's stage", 20, (item) => ran.push(["every", item.type]) > 0, { doors: ["spell", "action", "feat", "consumable"] });
    Doors.before("a feat's refusal", 30, (item) => !item.refuse, { doors: ["feat"] });
    Doors.after("after a consumable", 10, (cast, item) => ran.push(["after", item.type]), { doors: ["consumable"] });
    await Doors.beforeCast({ type: "spell" }, {});
    await Doors.beforeCast({ type: "action" }, {});
    await Doors.afterCast({ type: "consumable" }, { type: "consumable" }, { [DOOR]: "consumable" });
    await Doors.afterCast({ type: "spell" });
    check("a stage registered without doors serves spells alone; one naming doors serves those",
        ran, [["spell's", "spell"], ["every", "spell"], ["every", "action"], ["after", "consumable"]]);
    check("a feat's stage refuses a feat, and only a feat",
        [await Doors.beforeCast({ type: "feat", refuse: true }, {}), await Doors.beforeCast({ type: "action", refuse: true }, {})], [false, true]);
    const options = {};
    await Doors.beforeCast({ type: "consumable" }, options);
    check("the door a use came through is left on its options", [Doors.doorOf(options), Doors.doorOf({})], ["consumable", null]);
    check("an item's type names its door, and anything else is a spell", ["spell", "action", "feat", "consumable", "weapon"].map((type) => doorOfItem({ type })),
        ["spell", "action", "feat", "consumable", "spell"]);
    check("a door that does not exist is refused", throws(() => Doors.before("x", 1, () => true, { doors: ["weapon"] })), true);
    check("stages() says which doors each serves", Doors.stages().before.map((s) => s.doors.join("+")), ["spell", "spell+action+feat+consumable", "feat"]);
}

{
    // The condition gate: awaited, a falsy answer prevents the condition, a throw is no objection.
    const { ConditionGate } = await import("../scripts/lib/condition-gate.mjs");
    const seen = [];
    ConditionGate.before("a crash", 5, () => {
        throw new Error("boom");
    });
    ConditionGate.before("blinded is countered", 10, async (actor, { slug }) => (seen.push(slug), slug !== "blinded"));
    const quiet = console.error;
    console.error = () => {};
    const answers = [await ConditionGate.allows({}, { slug: "frightened" }), await ConditionGate.allows({}, { slug: "blinded" })];
    console.error = quiet;
    check("the condition gate lets a condition through, prevents what a stage refuses, and shrugs off a crash", [answers, seen], [[true, false], ["frightened", "blinded"]]);
}

{
    // The light mortar's statistics: dice, Hardness, saves and Hit Points by level; the Launch DC by range increment.
    const { mortarStatistics, launchDC } = await import("../scripts/dependents/mortar.mjs");
    const at = (level) => mortarStatistics({ level, int: 4, classDC: 20 });
    check("the light mortar's statistics by level", [1, 5, 9, 10, 13, 15, 17].map((level) => [at(level).dice, at(level).hardness, at(level).save, at(level).hp, at(level).brokenThreshold]),
        [[2, 5, 7, 16, 8], [3, 10, 11, 40, 20], [4, 10, 15, 64, 32], [4, 15, 18, 70, 35], [5, 15, 21, 88, 44], [5, 20, 25, 100, 50], [6, 20, 27, 112, 56]]);
    check("a Launch's DC drops 2 per range increment past the first", [launchDC(25, 60), launchDC(25, 120), launchDC(25, 121), launchDC(25, 250)], [25, 25, 23, 21]);
    check("…and by the multiple attack penalty of this turn's earlier attacks", [launchDC(25, 60, 120, 0), launchDC(25, 60, 120, 1), launchDC(25, 60, 120, 2), launchDC(25, 250, 120, 1)], [25, 20, 15, 16]);
}

{
    // Backswing after a miss with the same weapon; sweep after attacking a different target with it.
    const { earnedOptions } = await import("../scripts/economy/attack-ledger.mjs");
    const attacks = [{ item: "w", target: "A", outcome: "failure" }, { item: "x", target: "B", outcome: "success" }];
    check("this turn's attacks earn backswing and sweep", [
        earnedOptions(attacks, { item: "w", target: "A" }),
        earnedOptions(attacks, { item: "w", target: "B" }),
        earnedOptions(attacks, { item: "x", target: "B" }),
        earnedOptions([], { item: "w", target: "A" }),
    ], [["backswing-bonus"], ["backswing-bonus", "sweep-bonus"], [], []]);
}

{
    // A gadget's usage: in hand, in both hands, worn, on a shield held, on armor worn.
    const { unmetUsage } = await import("../scripts/economy/usage.mjs");
    const item = (usage, equipped, actor = {}) => ({ system: { usage: { value: usage }, equipped }, actor });
    check("a consumable's usage is met or not", [
        unmetUsage(item("held-in-one-hand", { carryType: "held", handsHeld: 1 })),
        unmetUsage(item("held-in-one-hand", { carryType: "worn", handsHeld: 0 }))?.key,
        unmetUsage(item("held-in-two-hands", { carryType: "held", handsHeld: 1 }))?.key,
        unmetUsage(item("wornshoes", { carryType: "worn" })),
        unmetUsage(item("worngloves", { carryType: "stowed" }))?.key,
        unmetUsage(item("affixed-to-a-shield", {}, { heldShield: null }))?.key,
        unmetUsage(item("affixed-to-armor-or-travelers-clothing", {}, { wornArmor: {} })),
        unmetUsage(item("", {})),
    ], [null, "Usage.HeldOne", "Usage.HeldTwo", null, "Usage.Worn", "Usage.Shield", null, null]);
}

{
    // Visual Fidelity: the effect counteracts the holder (rank half its level, rounded up) or the condition does not land.
    const { counteractsHolder, holderSide, effectSide } = await import("../scripts/vanilla/condition-counteract.mjs");
    check("an effect counteracts its holder by pf2e's table", [
        counteractsHolder({ outcome: "success", effectRank: 3, holderRank: 4 }),
        counteractsHolder({ outcome: "success", effectRank: 2, holderRank: 4 }),
        counteractsHolder({ outcome: "criticalSuccess", effectRank: 1, holderRank: 4 }),
        counteractsHolder({ outcome: "failure", effectRank: 5, holderRank: 4 }),
        counteractsHolder({ outcome: "failure", effectRank: 4, holderRank: 4 }),
        counteractsHolder({ outcome: "criticalFailure", effectRank: 10, holderRank: 1 }),
    ], [true, false, true, true, false, false]);
    check("the holder's side: class DC, half its level rounded up", holderSide({ level: 7, classDC: { dc: { value: 25 } } }, { dc: "class", rank: "half-level-up" }), { dc: 25, rank: 4 });
    check("the effect's side: a spell's spellcasting and rank; a creature's best DC less 10 and half its level", [
        effectSide({ item: { type: "spell", rank: 3, name: "Blindness", spellcasting: { statistic: { check: { mod: 14 } } } } }),
        effectSide({ actor: { name: "Ogre", level: 5, classDC: null, spellcasting: [{ statistic: { dc: { value: 21 } } }] } }),
        effectSide(null),
    ], [{ modifier: 14, rank: 3, from: "Blindness" }, { modifier: 11, rank: 3, from: "Ogre" }, null]);
}

for (const [label, pipeline, register] of [
    ["the damage bus", DamageBus, (n, p) => DamageBus.after(n, p, () => {})],
    ["the check pipeline", CheckPipeline, (n, p) => CheckPipeline.before(n, p, () => {})],
    ["the reroll pipeline", RerollPipeline, (n, p) => RerollPipeline.before(n, p, () => true)],
    ...await (async () => {
        const { ConditionGate: Gate } = await import("../scripts/lib/condition-gate.mjs?order");
        return [["the condition gate", Gate, (n, p) => Gate.before(n, p, () => true)]];
    })(),
    ["character preparation", ActorPreparation, (n, p) => ActorPreparation.after(n, p, () => {})],
    ["detection modes", DetectionModes, (n, p) => DetectionModes.after(n, p, () => {})],
]) {
    register("late", 30);
    register("early", 10);
    const names = (pipeline.stages().after ?? pipeline.stages()).map((s) => s.name);
    check(`${label} runs its stages in ascending priority`, names, ["early", "late"]);
    check(`${label} takes each stage name once`, throws(() => register("early", 5)), true);
}

{
    const { RerollPipeline: Fresh } = await import(`../scripts/lib/reroll-pipeline.mjs?fresh`);
    Fresh.before("throws", 5, () => {
        throw new Error("a broken stage");
    });
    // The broken stage logs every time it runs; that is the behaviour under test, not noise to read.
    const logged = console.error;
    console.error = () => {};
    try {
        check("a reroll stage that throws does not object", Fresh.allows({}, {}), true);
        Fresh.before("sentenced", 10, (message) => !message.sentenced);
        check("a reroll stage answering falsy refuses", [Fresh.allows({ sentenced: true }), Fresh.allows({})], [false, true]);
    } finally {
        console.error = logged;
    }
}

/* -------------------------------------------------------------------------------------------- */
/*  Flag scopes                                                                                  */
/* -------------------------------------------------------------------------------------------- */

check("this module's own scope is read first", flagScopes(), [LIB_ID]);
registerFlagScope("a-homebrew");
const doc = { flags: { "a-homebrew": { areaTargeting: "theirs" }, [LIB_ID]: { recharge: "ours" } } };
check("a registered scope is read when this module's has nothing", flagOf(doc, "areaTargeting"), "theirs");
check("this module's own value wins over a registered scope", flagOf({ flags: { "a-homebrew": { k: 1 }, [LIB_ID]: { k: 2 } } }, "k"), 2);
check("nothing in any scope is undefined", flagOf(doc, "missing"), undefined);
check("a scope is registered once", (registerFlagScope("a-homebrew"), flagScopes()), [LIB_ID, "a-homebrew"]);

/* -------------------------------------------------------------------------------------------- */
/*  Area config helpers                                                                          */
/* -------------------------------------------------------------------------------------------- */

check("only cones, lines and rectangles turn", ["cone", "line", "cube", "square", "burst", "emanation"].map(canRotate), [true, true, true, true, false, false]);
check("a range in words is its number, or no limit", [feetOf("120 feet"), feetOf("touch"), feetOf(undefined)], [120, 0, 0]);
check(
    "the rule a placement describes is built from translated parts",
    describe({ area: { type: "burst", value: 20 }, affects: "enemies", includesSelf: false, predicate: [], areas: 1, maxTargets: 0, range: 0 }),
    'ISAACS_AUTOMATION.Rule.Area {"size":20,"shape":"burst","who":"ISAACS_AUTOMATION.Rule.Enemies"}',
);

/* -------------------------------------------------------------------------------------------- */
/*  The rider engine, without Foundry                                                            */
/* -------------------------------------------------------------------------------------------- */

const { RiderExtensions, BUILT_IN_APPLY_TYPES, MODULE_APPLY_TYPES } = await import("../scripts/riders/extensions.mjs");
const { collectRiders, riderAt, isAbilityUse, EVENTS } = await import("../scripts/riders/data.mjs");
const { mergedFlag } = await import("../scripts/lib/flags.mjs");
const { canOffer } = await import("../scripts/riders/reactions.mjs");
const { describeActor, describeDamage } = await import("../scripts/lib/roll-options.mjs");

{
    const throws = (fn) => { try { fn(); return false; } catch { return true; } };
    const fighter = { classDC: { slug: "fighter", dc: { value: 27 } }, spellcasting: [{ statistic: { dc: { value: 30 } } }] };
    const wizard = { classDC: null, spellcasting: [{ statistic: { dc: { value: 22 } } }, { statistic: { dc: { value: 25 } } }] };

    check("a rider save with no DC is the origin's class DC", RiderExtensions.resolveDC(undefined, { originActor: fighter }), 27);
    check("…else its best spell DC", RiderExtensions.resolveDC(undefined, { originActor: wizard }), 25);
    check("a numeric DC is itself", RiderExtensions.resolveDC(18, { originActor: fighter }), 18);
    check("a word nothing answers stays unresolved", RiderExtensions.resolveDC("cosmo", { originActor: fighter }), null);
    const web = { type: "spell", spellcasting: { statistic: { dc: { value: 31 } } } };
    check("\"spell\" is the spell's own DC, as no DC is", [RiderExtensions.resolveDC("spell", { originActor: fighter, item: web }), RiderExtensions.resolveDC(undefined, { originActor: fighter, item: web })], [31, 31]);

    RiderExtensions.registerDcResolver("test-late", 20, (dc) => (dc === "cosmo" ? 99 : undefined));
    RiderExtensions.registerDcResolver("test-early", 10, (dc) => (dc === "cosmo" ? 31 : undefined));
    check("a registered DC resolver answers its own word, in priority order", RiderExtensions.resolveDC("cosmo", {}), 31);
    check("a DC resolver's name is taken once", throws(() => RiderExtensions.registerDcResolver("test-early", 0, () => 1)), true);

    check("a counteract with no statistic uses the class DC's", RiderExtensions.defaultStatistic(fighter), "fighter");
    check("…else spellcasting", RiderExtensions.defaultStatistic(wizard), "spellcasting");
    check("spellcasting is the origin's best entry", RiderExtensions.statistic(wizard, "spellcasting")?.dc?.value, 25);

    check("a built-in apply type cannot be registered over", BUILT_IN_APPLY_TYPES.map((type) => throws(() => RiderExtensions.registerApplyType(type, () => {}))).every(Boolean), true);
    RiderExtensions.registerApplyType("test-type", () => "ran");
    check("a registered apply type is found", RiderExtensions.applyType("test-type")?.(), "ran");
    check("an apply type is registered once", throws(() => RiderExtensions.registerApplyType("test-type", () => {})), true);

    const applySource = fs.readFileSync(path.join(ROOT, "scripts", "riders", "apply.mjs"), "utf8");
    const at = applySource.indexOf("async function applyOne(");
    const switched = [...applySource.slice(at, applySource.indexOf("\n}\n", at)).matchAll(/^\s*case "([a-z-]+)":/gm)].map((m) => m[1]);
    check("the built-in list is exactly applyOne's switch", [...BUILT_IN_APPLY_TYPES].sort(), switched.sort());
}

{
    const spell = (id, riders, extra = {}) => ({ id, type: "spell", system: { traits: { value: [] } }, flags: { [LIB_ID]: { riders } }, ...extra });
    const strikeRider = { event: "strike-resolved", apply: { type: "prompt" } };
    const saveRider = { apply: { type: "condition", slug: "frightened" } };
    const cloth = { id: "cloth", type: "equipment", flags: { "a-homebrew": { riders: [strikeRider] } } };
    const fist = { id: "fist", type: "weapon", flags: {} };
    const technique = spell("tech", [strikeRider]);
    const other = spell("other", [saveRider]);
    const actor = { items: [cloth, technique, other], flags: {} };

    const ids = (found) => found.map(({ item, index }) => `${item.id}#${index}`);
    check("a rider with no event is a save-rolled rider", ids(collectRiders({ event: "save-rolled", item: other, actor })), ["other#0"]);
    check("save-rolled reads only the item that forced the save", ids(collectRiders({ event: "save-rolled", item: technique, actor })), []);
    check("a Strike's riders are searched across the sheet, in any registered scope", ids(collectRiders({ event: "strike-resolved", item: fist, actor })), ["cloth#0"]);
    actor.flags[LIB_ID] = { strikeTechnique: { itemId: "tech" } };
    check("an armed spell's Strike rider joins that Strike", ids(collectRiders({ event: "strike-resolved", item: fist, actor })), ["cloth#0", "tech#0"]);
    // pf2e's battle-form Strike carries its effect's id: the effect's own riders are still read.
    const form = { id: "form", type: "effect", flags: { [LIB_ID]: { riders: [strikeRider] } } };
    check("a battle form's Strike, sharing its effect's id, still reads the effect's riders", ids(collectRiders({ event: "strike-resolved", item: { id: "form", type: "weapon", flags: {} }, actor: { items: [form], flags: {} } })), ["form#0"]);

    const nested = spell("nested", [{ apply: { type: "save", riders: [saveRider, { apply: { type: "choice" } }] } }]);
    check("a nested rider is found by its address", riderAt(nested, [0, "riders", 1])?.apply?.type, "choice");
    check("every event the doc lists is one the engine knows", EVENTS.includes("ally-damaged") && EVENTS.includes("aura-tick"), true);

    check("a posted card is a use", isAbilityUse({ rolls: [], flags: { pf2e: { context: { type: "spell-cast" } } } }), true);
    check("a save the rider forced is not another use", isAbilityUse({ rolls: [{}], flags: { pf2e: { context: { type: "saving-throw" } } } }), false);
    check("an unknown context type is not a use", isAbilityUse({ rolls: [], flags: { pf2e: { context: { type: "something-new" } } } }), false);
}

{
    const message = { flags: { "a-homebrew": { ridersApplied: { a: "old", b: "old" } }, [LIB_ID]: { ridersApplied: { b: "new" } } } };
    check("a receipt is read from both namespaces, this module's winning", mergedFlag(message, "ridersApplied"), { a: "old", b: "new" });
    check("no receipt anywhere is undefined", mergedFlag({ flags: {} }, "ridersApplied"), undefined);

    check("a reaction is offered when everything allows it", canOffer({ hasReaction: true, alreadyOffered: false, ownerOnline: true, frequencyLeft: 1 }), true);
    check("…and not to an owner who is offline, or twice, or at zero uses", [
        canOffer({ hasReaction: true, alreadyOffered: false, ownerOnline: false, frequencyLeft: 1 }),
        canOffer({ hasReaction: true, alreadyOffered: true, ownerOnline: true, frequencyLeft: 1 }),
        canOffer({ hasReaction: true, alreadyOffered: false, ownerOnline: true, frequencyLeft: 0 }),
    ], [false, false, false]);

    const target = {
        itemTypes: {
            condition: [{ slug: "frightened", system: { value: { value: 2 } } }],
            effect: [{ slug: "needle", system: { badge: { type: "counter", value: 3 } } }],
        },
        hitPoints: { value: 10, max: 40 },
        items: [],
    };
    const options = describeActor(target);
    check("rider options say a condition, its value and every value it meets", ["rider:target:condition:frightened", "rider:target:condition:frightened:2", "rider:target:condition:frightened:1+", "rider:target:condition:frightened:2+"].every((o) => options.includes(o)), true);
    check("…a counter badge the same way", ["rider:target:effect:needle:3", "rider:target:effect:needle:3+"].every((o) => options.includes(o)) && !options.includes("rider:target:effect:needle:4+"), true);
    check("…and health", [options.includes("rider:target:hp-half-or-less"), options.includes("rider:target:hp-zero")], [true, false]);
    check("damage options say how the blow came: blocked, melee, unarmed, from an adjacent attacker", describeDamage({ types: ["slashing"], total: 3, blocked: true, melee: true, adjacent: true }), ["rider:damage", "rider:damage:type:slashing", "rider:damage:dealt", "rider:damage:blocked", "rider:damage:melee", "rider:damage:adjacent"]);
    check("damage options name the type, that it landed, and the Strike's outcome", describeDamage({ types: ["cold"], total: 5, outcome: "success" }), ["rider:damage", "rider:damage:type:cold", "rider:damage:dealt", "rider:damage:outcome:success"]);
}

{
    // Two engines would register the same damage stages and both apply every rider.
    const saved = { Hooks: globalThis.Hooks, game: globalThis.game, foundry: globalThis.foundry };
    globalThis.Hooks ??= { once() {}, on() {}, callAll() {} };
    const newer = (a, b) => a.split(".").map(Number).reduce((r, x, i) => r || (x === Number(b.split(".")[i] ?? 0) ? 0 : x > Number(b.split(".")[i] ?? 0) ? 1 : -1), 0) > 0;
    globalThis.foundry = { ...(globalThis.foundry ?? {}), utils: { ...(globalThis.foundry?.utils ?? {}), isNewerVersion: newer } };
    const { homebrewRunsItsOwnEngine } = await import("../scripts/module.mjs");
    const homebrew = (active, minimum) => ({ get: (id) => (id === "isaacs-hb-pf2e" ? { active, relationships: { requires: new Set([{ id: LIB_ID, compatibility: { minimum } }]) } } : undefined) });
    const answers = [[true, "1.0.0"], [true, "1.1.0"], [true, "1.2.0"], [false, "1.0.0"]].map(([active, minimum]) => {
        globalThis.game = { modules: homebrew(active, minimum) };
        return homebrewRunsItsOwnEngine();
    });
    check("the engine stands down only for an active homebrew requiring this module below 1.1.0", answers, [true, false, false, false]);
    Object.assign(globalThis, saved);
}

/* -------------------------------------------------------------------------------------------- */
/*  The vanilla table: where authored config comes from                                          */
/* -------------------------------------------------------------------------------------------- */

const { Vanilla } = await import("../scripts/vanilla/table.mjs");
const { configOf, sourceOf, AUTHORED_KEYS } = await import("../scripts/lib/config-of.mjs");
const { configFor } = await import("../scripts/targeting/config.mjs");

{
    const fear = { riders: [{ apply: { type: "condition", slug: "frightened" } }], areaTargeting: { maxTargets: 1 } };
    Vanilla.setTable({
        aliases: { "magic-missile": "force-barrage" },
        entries: {
            fear,
            "force-barrage": { areaTargeting: { maxTargets: 3 } },
            heal: { areaTargeting: { affects: "allies" }, variants: { threeActions: { areaTargeting: { affects: "all" } } } },
        },
    });
    const spell = (slug, extra = {}) => ({ documentName: "Item", type: "spell", slug, flags: {}, ...extra });

    check("a table entry answers for a vanilla spell", configOf(spell("fear"), "riders"), fear.riders);
    check("…and says it was the table", [sourceOf(spell("fear"), "riders").source, sourceOf(spell("fear"), "riders").module], ["table", LIB_ID]);
    check("an item's own flag wins over the table", configOf(spell("fear", { flags: { [LIB_ID]: { riders: [] } } }), "riders"), []);
    check("…per key: the table still answers the keys the item does not", configOf(spell("fear", { flags: { [LIB_ID]: { riders: [] } } }), "areaTargeting"), { maxTargets: 1 });
    const off = sourceOf(spell("fear", { flags: { "a-homebrew": { riders: false } } }), "riders");
    check("false switches a key off, table and all, and names the scope that said so", [off.value, off.off, off.module], [undefined, true, "a-homebrew"]);
    check("a legacy slug reads its remaster entry", [configOf(spell("magic-missile"), "areaTargeting"), sourceOf(spell("magic-missile"), "areaTargeting").slug], [{ maxTargets: 3 }, "force-barrage"]);
    check("a variant's keys override its spell's", [configOf(spell("heal"), "areaTargeting").affects, configOf(spell("heal", { variantId: "threeActions" }), "areaTargeting").affects], ["allies", "all"]);

    const fromPack = (pack) => spell("fear", { _stats: { compendiumSource: `Compendium.${pack}.spells.Item.abc` } });
    check("a copy from pf2e's own compendium matches", configOf(fromPack("pf2e"), "riders"), fear.riders);
    check("another module's spell sharing the slug does not", configOf(fromPack("some-homebrew"), "riders"), undefined);
    check("state keys never come from the table", AUTHORED_KEYS.includes("ridersApplied") || configOf(spell("fear"), "ridersApplied") !== undefined, false);
    check("only Items are looked up", configOf({ documentName: "ChatMessage", slug: "fear", flags: {} }, "riders"), undefined);

    Vanilla.register("a-bestiary", { fear: { riders: [{ apply: { type: "prompt" } }] }, "own-thing": { riders: [] } });
    check("a registered entry ranks above the table", [configOf(spell("fear"), "riders")[0].apply.type, sourceOf(spell("fear"), "riders").module], ["prompt", "a-bestiary"]);
    check("a registering module's own pack items take its entries", sourceOf(spell("own-thing", { _stats: { compendiumSource: "Compendium.a-bestiary.x.Item.y" } }), "riders").source, "registered");
    Vanilla.register("someone-else", { fear: { riders: [] } });
    check("a slug is registered once; the second module is refused", Vanilla.registered().fear, "a-bestiary");

    Vanilla.setRiderDeferral((slug) => (slug === "fear" ? "pf2e-automations" : null));
    const deferred = sourceOf(spell("fear"), "riders");
    check("a table rider another module covers is deferred, and says to whom", [deferred.value, deferred.deferred], [undefined, "pf2e-automations"]);
    check("…its area is not", configOf(spell("fear"), "areaTargeting"), { maxTargets: 1 });
    check("…and an item's own riders are never deferred", configOf(spell("fear", { flags: { [LIB_ID]: { riders: [1] } } }), "riders"), [1]);
    Vanilla.setRiderDeferral(null);

    // The scope tiers: an authored flag always aims; a table entry is the `registered` tier.
    const saved = { game: globalThis.game, canvas: globalThis.canvas };
    let scope = "registered";
    globalThis.canvas = { ready: true };
    globalThis.game = { ...saved.game, settings: { get: (_m, key) => (key === "areaTargetingScope" ? scope : true) } };
    const burst = (extra) => spell("calm", { actor: { getRollOptions: () => [] }, system: { area: { type: "emanation", value: 30 } }, rank: 4, ...extra });
    Vanilla.setTable({ entries: { calm: { areaTargeting: { affects: "enemies" } } } });
    const tiers = (item) => ["authored", "registered", "all"].map((s) => ((scope = s), configFor(item)?.affects ?? null));
    check("a table area aims under registered and all, not authored-only", tiers(burst()), [null, "enemies", "enemies"]);
    check("an authored flag aims under all three", tiers(burst({ flags: { [LIB_ID]: { areaTargeting: { affects: "allies" } } } })), ["allies", "allies", "allies"]);
    check("areaTargeting: false keeps even 'every spell with an area' off it", tiers(burst({ flags: { [LIB_ID]: { areaTargeting: false } } })), [null, null, null]);
    Object.assign(globalThis, saved);
    Vanilla.setTable({ aliases: {}, entries: {} });
}

{
    // Every authored read goes through configOf: a table can only answer where it is asked.
    const authored = new Set(AUTHORED_KEYS);
    const bypassed = [];
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith(".mjs") ? [path.join(dir, e.name)] : []));
    for (const file of walk(SCRIPTS)) {
        const text = fs.readFileSync(file, "utf8");
        const flagConst = /(?:export )?const FLAG = "([A-Za-z]+)"/.exec(text)?.[1];
        for (const m of text.matchAll(/flagOf\(\s*([\w.]+)\s*,\s*("([A-Za-z]+)"|FLAG)\s*\)/g)) {
            const key = m[3] ?? flagConst;
            if (authored.has(key) && /item|source/i.test(m[1])) bypassed.push(`${path.relative(ROOT, file)}: flagOf(${m[1]}, ${m[2]})`);
        }
    }
    check("no authored key is read off an item with flagOf", bypassed, []);
}

/* -------------------------------------------------------------------------------------------- */
/*  The vanilla table's data: the bundle, and every entry checked against pf2e itself            */
/* -------------------------------------------------------------------------------------------- */

{
    const V = await import("./lib/vanilla.mjs");
    const { EVENTS, OUTCOMES } = await import("../scripts/riders/data.mjs");
    const { AREA_SHAPES, AFFECTS } = await import("../scripts/targeting/config.mjs");
    const index = JSON.parse(fs.readFileSync(V.INDEX, "utf8"));
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, "lang", "en.json"), "utf8"));
    const flat = (obj, prefix = "") => Object.entries(obj).flatMap(([k, v]) => (typeof v === "object" ? flat(v, `${prefix}${k}.`) : [`${prefix}${k}`]));
    const ctx = { index, authoredKeys: AUTHORED_KEYS, events: EVENTS, outcomes: OUTCOMES, applyTypes: [...BUILT_IN_APPLY_TYPES, ...MODULE_APPLY_TYPES], areaShapes: AREA_SHAPES, affects: AFFECTS, i18nKeys: new Set(flat(en)) };

    const built = V.bundle();
    const carriageReturn = new RegExp(String.fromCharCode(13), "g");
    check("data/vanilla.json is what content/vanilla builds (npm run build:vanilla)", fs.readFileSync(V.BUNDLE, "utf8").replace(carriageReturn, ""), V.serialise(built));
    check("the bundle names the pf2e it was checked against", built.pf2e, index.pf2e);
    check("Docs/vanilla.md is what content/vanilla builds (npm run build:vanilla)", fs.readFileSync(V.DOC, "utf8").replace(carriageReturn, ""), V.docs(built, index, en));
    check("every vanilla entry is sound", Object.entries(built.entries).flatMap(([slug, entry]) => V.problemsWith(slug, entry, ctx)), []);
    check("every alias leads to an entry, and shadows no live slug", V.aliasProblems(built.aliases, built.entries, index), []);

    // The checks themselves, on fixtures: a sound entry passes, and each kind of mistake is named.
    const fearUuid = Object.values(index.effects)[0];
    const sound = {
        areaTargeting: { maxTargets: 2 },
        riders: [{ outcomes: ["failure"], apply: { type: "condition", slug: "frightened", value: 2 } },
            { event: "action-used", apply: { type: "effect", uuid: fearUuid } }],
    };
    check("a sound entry has no problems", V.problemsWith("fear", sound, ctx), []);
    const heal = Object.keys(index.spells.heal?.overlays ?? {})[0];
    const wrong = (slug, entry) => V.problemsWith(slug, entry, ctx).length;
    check("a shape choice that is not a shape or none is caught", wrong("grease", { areaTargetingShapes: [{ type: "blob", value: 10 }, { type: "none" }] }), 1);
    check("an anchor that is not self, free or caster is caught", wrong("lightning-bolt", { areaTargeting: { anchor: "hand" } }), 1);
    check("each mistake is caught", {
        slug: wrong("not-a-spell", {}),
        key: wrong("fear", { ridersApplied: {} }),
        variant: wrong("heal", { variants: { nope: { riders: [] } } }),
        variantOk: wrong("heal", { variants: { [heal]: { areaTargeting: { affects: "allies" } } } }),
        condition: wrong("fear", { riders: [{ apply: { type: "condition", slug: "terrified" } }] }),
        effect: wrong("fear", { riders: [{ apply: { type: "effect", uuid: "Compendium.pf2e.spell-effects.Item.xxxxxxxxxxxxxxxx" } }] }),
        event: wrong("fear", { riders: [{ event: "spell-landed", apply: { type: "prompt" } }] }),
        outcome: wrong("fear", { riders: [{ outcomes: ["fail"], apply: { type: "prompt" } }] }),
        type: wrong("fear", { riders: [{ apply: { type: "equip" } }] }),
        save: wrong("fear", { riders: [{ apply: { type: "save", statistic: "perception" } }] }),
        nested: wrong("fear", { riders: [{ apply: { type: "save", statistic: "will", riders: [{ apply: { type: "condition", slug: "terrified" } }] } }] }),
        literal: wrong("fear", { riders: [{ apply: { type: "prompt", text: "Run away." } }] }),
        missingKey: wrong("fear", { riders: [{ apply: { type: "prompt", text: "ISAACS_AUTOMATION.Vanilla.fear.Nope" } }] }),
        shape: wrong("calm", { areaTargeting: { area: { type: "blob", value: 10 } } }),
        affects: wrong("calm", { areaTargeting: { affects: "friends" } }),
    }, { slug: 1, key: 1, variant: 1, variantOk: 0, condition: 1, effect: 1, event: 1, outcome: 1, type: 1, save: 1, nested: 1, literal: 1, missingKey: 1, shape: 1, affects: 1 });
    check("an area held while inside names real conditions and holds something", {
        sound: wrong("mist", { lingering: { inside: { conditions: ["concealed"] } } }),
        condition: wrong("mist", { lingering: { inside: { conditions: ["foggy"] } } }),
        empty: wrong("mist", { lingering: { inside: {} } }),
        rules: wrong("mist", { lingering: { inside: { rules: [{ value: 1 }] } } }),
        listed: wrong("mist", { lingering: [{ inside: { conditions: ["foggy"] } }] }),
        darkness: wrong("darkness", { lingering: { darkness: "yes" } }),
        darknessOk: wrong("darkness", { lingering: { darkness: true } }),
        webSave: wrong("web", { lingering: { save: { statistics: ["athletics", "reflex"], riders: [{ outcomes: ["failure"], apply: { type: "effect", label: "ISAACS_AUTOMATION.Vanilla.web.Slowed", rules: [{ key: "FlatModifier" }] } }] } } }),
        saveStatistic: wrong("web", { lingering: { save: { statistics: ["athletics", "luck"] } } }),
        saveNone: wrong("web", { lingering: { save: { riders: [] } } }),
        saveRider: wrong("web", { lingering: { save: { statistic: "reflex", riders: [{ apply: { type: "condition", slug: "stuck" } }] } } }),
        inlineNoLabel: wrong("web", { riders: [{ apply: { type: "effect", rules: [{ key: "FlatModifier" }] } }] }),
        replaces: wrong("scatter-scree", { lingering: { replacesPrevious: "yes" } }),
        follows: wrong("malediction", { lingering: { followsCaster: "yes" } }),
        sustainNoRadius: wrong("malediction", { lingering: { sustain: { saveNewcomers: true } } }),
        inlineNoKey: wrong("web", { riders: [{ apply: { type: "effect", label: "ISAACS_AUTOMATION.Vanilla.web.Slowed", rules: [{ value: -10 }] } }] }),
    }, { sound: 0, condition: 1, empty: 1, rules: 1, listed: 1, darkness: 1, darknessOk: 0, webSave: 0, saveStatistic: 1, saveNone: 1, saveRider: 1, inlineNoLabel: 1, replaces: 1, follows: 1, sustainNoRadius: 1, inlineNoKey: 1 });
    check("an alias to nothing, or over a live slug, is caught", V.aliasProblems({ "magic-missile": "force-barrage", fear: "calm" }, { calm: {} }, index).length, 2);

    // The words a table entry names by key are read back translated; an item's own text is left alone.
    const savedGame = globalThis.game;
    globalThis.game = { ...savedGame, i18n: { has: (k) => k === "ISAACS_AUTOMATION.Vanilla.slow.Prompt", localize: () => "Run!" } };
    Vanilla.setTable({ entries: { slow: { riders: [{ apply: { type: "prompt", text: "ISAACS_AUTOMATION.Vanilla.slow.Prompt" } }] } } });
    const item = (flags = {}) => ({ documentName: "Item", slug: "slow", flags });
    check("a table entry's key is read as its words", configOf(item(), "riders")[0].apply.text, "Run!");
    check("an item's own text is not touched", configOf(item({ [LIB_ID]: { riders: [{ apply: { type: "prompt", text: "ISAACS_AUTOMATION.Vanilla.slow.Prompt" } }] } }), "riders")[0].apply.text, "ISAACS_AUTOMATION.Vanilla.slow.Prompt");
    Vanilla.setTable({ aliases: {}, entries: {} });
    globalThis.game = savedGame;

    // A newer pf2e installed here than the index was made from: say so, but do not fail CI over it.
    const local = path.join(process.env.FOUNDRY_DATA ?? path.join(process.env.LOCALAPPDATA ?? "", "FoundryVTT", "Data"), "systems", "pf2e", "system.json");
    if (fs.existsSync(local)) {
        const installed = JSON.parse(fs.readFileSync(local, "utf8")).version;
        if (installed !== index.pf2e) console.warn(`pf2e ${installed} is installed; the index is from ${index.pf2e}. Run npm run index:pf2e.`);
    }
}

/* -------------------------------------------------------------------------------------------- */
/*  The vanilla spell tracker holds to pf2e and to the table                                    */
/* -------------------------------------------------------------------------------------------- */

{
    const file = path.join(ROOT, "Docs", "clauses", "vanilla-spells.md");
    const text = fs.readFileSync(file, "utf8");
    const index = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "data", "pf2e-index.json"), "utf8"));
    const MARKS = ["☐", "✅", "⚠️", "❌", "🔧", "—"];
    const { trackerRows } = await import("./lib/patterns.mjs");
    const rows = trackerRows(text).filter((r) => /^VS-\d+$/.test(r.id))
        .map((r) => ({ id: r.id, slug: r.cells.Spell.replace(/`/g, ""), staticCheck: r.cells["Static check"], mark: r.cells.Status }));
    check("the tracker has forty rows, numbered once each", [rows.length, new Set(rows.map((r) => r.id)).size], [40, 40]);
    check("every tracked spell is a real pf2e spell", rows.filter((r) => !index.spells[r.slug]).map((r) => r.slug), []);
    check("no spell is tracked twice", rows.length - new Set(rows.map((r) => r.slug)).size, 0);
    check("every row carries one of the six marks", rows.filter((r) => !MARKS.includes(r.mark)).map((r) => `${r.id} ${r.mark}`), []);
    check("a ✅ row has a table entry behind it, or says why it needs none",
        rows.filter((r) => r.mark === "✅" && !fs.existsSync(path.join(ROOT, "content", "vanilla", `${r.slug}.json`)) && !r.staticCheck).map((r) => r.id), []);
    // VS-02: a spell pf2e already gives an area aims through the scope setting alone — an entry would
    // promote it to the registered tier and quietly change what the default scope means (Q27).
    check("VS-02 Fireball stays out of the table", fs.existsSync(path.join(ROOT, "content", "vanilla", "fireball.json")), false);
    const counted = Object.fromEntries(MARKS.map((mark) => [mark, rows.filter((r) => r.mark === mark).length]));
    const table = Object.fromEntries(MARKS.map((mark) => [mark, Number(new RegExp(`^\\| ${mark}[^|]*\\| (\\d+) \\|`, "m").exec(text)?.[1])]));
    check("the counts table is the rows counted", table, counted);
}

/* -------------------------------------------------------------------------------------------- */
/*  The third tracker: every clause is pf2e's own words                                         */
/* -------------------------------------------------------------------------------------------- */

{
    const { plainText, trackedSlugs } = await import("./lib/spell-text.mjs");
    check("a link reads as its label, a template as its size, a roll as its formula",
        plainText("<p>is @UUID[Compendium.pf2e.conditionitems.Item.Dazzled]{Dazzled} in a @Template[burst|distance:10] for [[/r 1d4 #rounds]]{1d4 rounds}, @Damage[2d6[fire]]</p>"),
        "is Dazzled in a 10-foot burst for 1d4 rounds, 2d6[fire]");
    check("a tracker's spells are read off its spell table", trackedSlugs("| VS-41 | `floating-flame` | 2 |\n| VS-41a | \"x\" |"), ["floating-flame"]);

    const file = path.join(ROOT, "Docs", "clauses", "vanilla-spells-3.md");
    const text = fs.readFileSync(file, "utf8");
    const index = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "data", "pf2e-index.json"), "utf8"));
    const words = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "data", "pf2e-spell-text.json"), "utf8")).spells;
    const MARKS = ["☐", "✅", "⚠️", "❌", "🔧", "—"];
    const spells = Object.fromEntries([...text.matchAll(/^\| (VS-\d+) \| `([a-z0-9-]+)` \|/gm)].map((m) => [m[1], m[2]]));
    const { trackerRows } = await import("./lib/patterns.mjs");
    const clauses = trackerRows(text).filter((r) => /^VS-\d+[a-z]$/.test(r.id)).map((r) => {
        const [, spell, letter] = /^(VS-\d+)([a-z])$/.exec(r.id);
        return { id: r.id, spell, letter, clause: r.cells.Clause.replace(/^"|"$/g, ""), mark: r.cells.Status };
    });
    check("the third tracker lists sixty spells, each once", [Object.keys(spells).length, new Set(Object.values(spells)).size], [60, 60]);
    check("…none of them already tracked in the second", Object.values(spells).filter((slug) => fs.readFileSync(path.join(ROOT, "Docs", "clauses", "vanilla-spells.md"), "utf8").includes(`\`${slug}\``)), []);
    check("…all real pf2e spells", Object.values(spells).filter((slug) => !index.spells[slug]), []);
    check("every clause belongs to a listed spell, and every spell has clauses",
        [clauses.filter((c) => !spells[c.spell]).map((c) => c.id), Object.keys(spells).filter((id) => !clauses.some((c) => c.spell === id))], [[], []]);
    check("clause IDs are numbered once each", clauses.length - new Set(clauses.map((c) => c.id)).size, 0);
    check("every clause carries one of the six marks", clauses.filter((c) => !MARKS.includes(c.mark)).map((c) => `${c.id} ${c.mark}`), []);
    // The point of clausifying: a paraphrase here, or pf2e rewording a spell, fails the build.
    check("every clause is a verbatim fragment of pf2e's own text",
        clauses.filter((c) => !(words[spells[c.spell]] ?? "").includes(c.clause)).map((c) => c.id), []);
    check("a spell with a ✅ clause has a table entry",
        [...new Set(clauses.filter((c) => c.mark === "✅").map((c) => spells[c.spell]))].filter((slug) => !fs.existsSync(path.join(ROOT, "content", "vanilla", `${slug}.json`))), []);
    const counted = Object.fromEntries(MARKS.map((mark) => [mark, clauses.filter((c) => c.mark === mark).length]));
    const table = Object.fromEntries(MARKS.map((mark) => [mark, Number(new RegExp(`^\\| ${mark}[^|]*\\| (\\d+) \\|`, "m").exec(text)?.[1])]));
    check("the third tracker's counts are its clauses counted", [table, Number(/\*\*Total\*\* \| \*\*(\d+)\*\*/.exec(text)?.[1])], [counted, clauses.length]);
}

/* -------------------------------------------------------------------------------------------- */
/*  The match tests: ten spells the precedent lookup matched poorly, ten it matched partly        */
/* -------------------------------------------------------------------------------------------- */

for (const [name, count] of [["vanilla-spells-low.md", 10], ["vanilla-spells-mid.md", 10], ["vanilla-spells-lowest-100.md", 100]]) {
    const file = path.join(ROOT, "Docs", "clauses", name);
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    const index = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "data", "pf2e-index.json"), "utf8"));
    const words = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "data", "pf2e-spell-text.json"), "utf8")).spells;
    const MARKS = ["☐", "✅", "⚠️", "❌", "🔧", "—"];
    const spells = Object.fromEntries([...text.matchAll(/^\| (VS-\d+) \| `([a-z0-9-]+)` \|/gm)].map((m) => [m[1], m[2]]));
    const { trackerRows } = await import("./lib/patterns.mjs");
    const clauses = trackerRows(text).filter((r) => /^VS-\d+[a-z]$/.test(r.id)).map((r) => {
        const [, spell] = /^(VS-\d+)([a-z])$/.exec(r.id);
        return { id: r.id, spell, clause: r.cells.Clause.replace(/^"|"$/g, ""), mark: r.cells.Status };
    });
    check(`${name} lists ${count} real pf2e spells, each once`,
        [Object.keys(spells).length, new Set(Object.values(spells)).size, Object.values(spells).filter((slug) => !index.spells[slug])], [count, count, []]);
    check("…every clause belongs to a listed spell, and every spell has clauses",
        [clauses.filter((c) => !spells[c.spell]).map((c) => c.id), Object.keys(spells).filter((id) => !clauses.some((c) => c.spell === id))], [[], []]);
    check("…every clause carries one of the six marks", clauses.filter((c) => !MARKS.includes(c.mark)).map((c) => `${c.id} ${c.mark}`), []);
    check("…every clause is a verbatim fragment of pf2e's own text",
        clauses.filter((c) => !(words[spells[c.spell]] ?? "").includes(c.clause)).map((c) => c.id), []);
    // A spell is owed its entry once a clause of it has been driven: a clausified spell waits for one.
    const driven = new Set(clauses.filter((c) => !["☐", "—"].includes(c.mark)).map((c) => c.spell));
    check("…every driven spell has a table entry",
        Object.entries(spells).filter(([id, slug]) => driven.has(id) && !fs.existsSync(path.join(ROOT, "content", "vanilla", `${slug}.json`))).map(([, slug]) => slug), []);
}

/* -------------------------------------------------------------------------------------------- */
/*  The pilot's tracker: the eleven spells of 1.2.0, clausified after the fact                   */
/* -------------------------------------------------------------------------------------------- */

{
    const { trackerRows } = await import("./lib/patterns.mjs");
    const text = fs.readFileSync(path.join(ROOT, "Docs", "clauses", "vanilla-spells-pilot.md"), "utf8");
    const words = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "data", "pf2e-spell-text.json"), "utf8")).spells;
    const MARKS = ["☐", "✅", "⚠️", "❌", "🔧", "—"];
    const rows = trackerRows(text);
    const spells = Object.fromEntries(rows.filter((r) => r.cells.Spell).map((r) => [r.id, r.cells.Spell.replace(/`/g, "")]));
    const clauses = rows.filter((r) => /^VS-\d+[a-z]$/.test(r.id)).map((r) => ({ id: r.id, spell: /^(VS-\d+)/.exec(r.id)[1], clause: r.cells.Clause.replace(/^"|"$/g, ""), mark: r.cells.Status }));
    const pilot = ["calm", "command", "daze", "electric-arc", "fear", "force-barrage", "frostbite", "heal", "ice-storm", "slow", "synesthesia"];
    check("the pilot tracker lists the pilot's eleven spells", Object.values(spells).sort(), pilot);
    check("…each with clauses, and each clause of a listed spell",
        [Object.keys(spells).filter((id) => !clauses.some((c) => c.spell === id)), clauses.filter((c) => !spells[c.spell]).map((c) => c.id)], [[], []]);
    check("…numbered once each", clauses.length - new Set(clauses.map((c) => c.id)).size, 0);
    check("…carrying one of the six marks", clauses.filter((c) => !MARKS.includes(c.mark)).map((c) => `${c.id} ${c.mark}`), []);
    check("…in pf2e's own words", clauses.filter((c) => !(words[spells[c.spell]] ?? "").includes(c.clause)).map((c) => c.id), []);
}

/* -------------------------------------------------------------------------------------------- */
/*  Conditions made to do what they say: the arithmetic (scripts/conditions/rules.mjs)           */
/* -------------------------------------------------------------------------------------------- */

{
    const R = await import("../scripts/conditions/rules.mjs");
    check("a turn with nothing regains three actions", R.actionsAtTurnStart({}).regained, 3);
    check("quickened regains four", R.actionsAtTurnStart({ quickened: true }).regained, 4);
    check("slowed 1 regains two", R.actionsAtTurnStart({ slowed: 1 }).regained, 2);
    check("stunned 2 loses two and is spent", [R.actionsAtTurnStart({ stunned: 2 }).regained, R.actionsAtTurnStart({ stunned: 2 }).stunnedLeft], [1, 0]);
    check("stunned 5 loses all three and keeps 2 for the next turn", [R.actionsAtTurnStart({ stunned: 5 }).regained, R.actionsAtTurnStart({ stunned: 5 }).stunnedLeft], [0, 2]);
    check("stunned overrides slowed: slowed takes nothing while stunned", R.actionsAtTurnStart({ stunned: 1, slowed: 2 }).lostToSlowed, 0);
    check("a Speed penalised below 5 stays at 5", R.flooredSpeed({ base: 10, value: 0, penalized: true }), 5);
    check("…but not one set to 0 by no penalty", R.flooredSpeed({ base: 0, value: 0, penalized: false }), 0);
    check("…and not a Speed already above 5", R.flooredSpeed({ base: 25, value: 15, penalized: true }), 15);
    check("knocked out: dying 1, plus wounded", R.dyingAfterDamage({ wounded: 2, knockedOut: true }), 3);
    check("knocked out by a critical: dying 2", R.dyingAfterDamage({ critical: true, knockedOut: true }), 2);
    check("hurt while dying: one more, two on a critical", [R.dyingAfterDamage({ dying: 1 }), R.dyingAfterDamage({ dying: 1, critical: true })], [2, 3]);
    check("damage at 0 that was not a knock-out adds no dying", R.dyingAfterDamage({}), 0);
    check("dying 4 kills, dying 3 does not; doomed lowers the line", [R.diesAt({ dying: 4 }), R.diesAt({ dying: 3 }), R.diesAt({ dying: 2, max: 2 })], [true, false, true]);
    check("deafened asks a DC 5 flat check of an auditory action only",
        [R.flatCheckOwed({ conditions: { deafened: true }, traits: ["auditory"] })?.dc, R.flatCheckOwed({ conditions: { deafened: true }, traits: ["manipulate"] })], [5, null]);
    check("stupefied 2 asks DC 7 before a spell, and the harder check wins",
        R.flatCheckOwed({ conditions: { grabbed: true, stupefied: 2 }, traits: ["manipulate"], spell: true }), { slug: "stupefied", dc: 7 });
    check("paralyzed refuses an action but lets Recall Knowledge through",
        [R.refusedBy({ held: ["paralyzed"], what: ["action"], slug: "stride" }), R.refusedBy({ held: ["paralyzed"], what: ["action"], slug: "recall-knowledge" })], ["paralyzed", null]);
    check("restrained refuses attacks and manipulate, not Escape",
        [R.refusedBy({ held: ["restrained"], what: ["attack"] }), R.refusedBy({ held: ["restrained"], what: ["action", "manipulate"], slug: "escape" })], ["restrained", null]);
    check("immobilized refuses a move action only", [R.refusedBy({ held: ["immobilized"], what: ["action", "move"] }), R.refusedBy({ held: ["immobilized"], what: ["action", "manipulate"] })], ["immobilized", null]);
    check("prone refuses Stride, not Crawl or Stand", ["stride", "crawl", "stand"].map((slug) => R.refusedBy({ held: ["prone"], what: ["action", "move"], slug })), ["prone", null, null]);
    check("confused and fleeing refuse Ready, not Stride", [R.refusedBy({ held: ["fleeing"], what: ["action"], slug: "ready" }), R.refusedBy({ held: ["confused"], what: ["action", "move"], slug: "stride" })], ["fleeing", null]);
    check("a hidden target asks DC 11, a dazzled attacker DC 5, a concealed target is the other gate's",
        [R.attackFlatCheck({ target: { hidden: true } }), R.attackFlatCheck({ attacker: { dazzled: true } }), R.attackFlatCheck({ target: { hidden: true }, concealedAlready: true })], [11, 5, 0]);
    check("a recovery check moves dying by its degree", [0, 1, 2, 3].map(R.recoveryStep), [2, 1, -1, -2]);
    check("a blinded creature pays double on a normal square, not on one already difficult", [R.blindedStepCost(5, 5), R.blindedStepCost(10, 5)], [10, 10]);
}

/* -------------------------------------------------------------------------------------------- */
/*  The condition tracker: every pf2e condition, clausified in its own words                     */
/* -------------------------------------------------------------------------------------------- */

{
    const { trackerRows } = await import("./lib/patterns.mjs");
    const text = fs.readFileSync(path.join(ROOT, "Docs", "clauses", "pf2e-conditions.md"), "utf8");
    const words = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "data", "pf2e-condition-text.json"), "utf8")).conditions;
    const index = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "data", "pf2e-index.json"), "utf8"));
    const MARKS = ["☐", "✅", "⚠️", "❌", "🔧", "—"];
    const rows = trackerRows(text);
    const conditions = Object.fromEntries(rows.filter((r) => r.cells.Condition).map((r) => [r.id, r.cells.Condition.replace(/`/g, "")]));
    const clauses = rows.filter((r) => /^CND-\d+[a-z]$/.test(r.id)).map((r) => ({ id: r.id, condition: r.id.slice(0, -1), clause: r.cells.Clause.replace(/^"|"$/g, ""), mark: r.cells.Status }));
    check("the condition tracker lists every pf2e condition, once", Object.values(conditions).sort(), Object.keys(index.conditions).sort());
    check("…each with clauses, and each clause of a listed condition",
        [Object.keys(conditions).filter((id) => !clauses.some((c) => c.condition === id)), clauses.filter((c) => !conditions[c.condition]).map((c) => c.id)], [[], []]);
    check("…numbered once each", clauses.length - new Set(clauses.map((c) => c.id)).size, 0);
    check("…carrying one of the six marks", clauses.filter((c) => !MARKS.includes(c.mark)).map((c) => `${c.id} ${c.mark}`), []);
    check("…in pf2e's own words", clauses.filter((c) => !(words[conditions[c.condition]] ?? "").includes(c.clause)).map((c) => c.id), []);
}

/* -------------------------------------------------------------------------------------------- */
/*  Cooldowns, the standard DC for a level, and what an effect was answered with                  */
/* -------------------------------------------------------------------------------------------- */

{
    const { standardDC } = await import("../scripts/lib/level-dc.mjs");
    check("the standard DC for a level is pf2e's table", [0, 1, 3, 7, 10, 15, 20, 25, 26].map(standardDC), [14, 15, 18, 23, 27, 34, 40, 50, 52]);

    const { cooldownFor } = await import("../scripts/economy/cooldown.mjs");
    const effect = (refuses, expired = false) => ({ name: "Overdrive: cooldown", isExpired: expired, flags: { "isaacs-pf2e-automation": { cooldown: { refuses } } } });
    const actor = (effects) => ({ itemTypes: { effect: effects } });
    check("a running cooldown refuses what it names, and only that",
        [cooldownFor(actor([effect(["overdrive"])]), { slug: "overdrive" })?.name, cooldownFor(actor([effect(["overdrive"])]), { slug: "explode" }), cooldownFor(actor([effect(["overdrive"], true)]), { slug: "overdrive" })],
        ["Overdrive: cooldown", null, null]);

    const { describeActor } = await import("../scripts/lib/roll-options.mjs");
    const holder = { itemTypes: { condition: [], effect: [{ slug: "effect-overdrive", flags: { pf2e: { rulesSelections: { baseDamage: "success" } } }, system: {} }] } };
    check("an effect's answers are options a rider can test", describeActor(holder, "target").filter((o) => o.includes("overdrive")),
        ["rider:target:effect:effect-overdrive", "rider:target:effect:effect-overdrive:baseDamage:success"]);
}

/* -------------------------------------------------------------------------------------------- */
/*  Rules patches: pf2e's own rule elements, corrected (Docs/adr/0007)                            */
/* -------------------------------------------------------------------------------------------- */

{
    const { applyRulesPatch, matches } = await import("../scripts/vanilla/rules-patch.mjs");
    const shipped = [
        { key: "ChoiceSet", flag: "revolutionaryModification", choices: [{ value: "speed-boosters" }] },
        { key: "FlatModifier", selector: "speed", value: -10 },
    ];
    const patch = { pf2e: "8.4.1", rules: [
        { op: "replace", match: { key: "ChoiceSet", flag: "revolutionaryModification" }, rule: { key: "ChoiceSet", flag: "revolutionaryModification", choices: [{ value: "hyper-boosters" }] } },
        { op: "replace", match: { key: "FlatModifier", selector: "speed" }, rule: { key: "FlatModifier", selector: "all-speeds", value: -10 } },
        { op: "add", rule: { key: "Sense", selector: "darkvision" } },
        { op: "remove", match: { key: "RollOption", option: "unstable-state" } },
    ] };
    const { rules, unmatched } = applyRulesPatch(shipped, patch);
    check("a rules patch replaces what it names, adds what it brings, and reports what it could not find",
        [rules.map((r) => r.choices?.[0]?.value ?? r.selector), unmatched], [["hyper-boosters", "all-speeds", "darkvision"], [3]]);
    check("…and leaves the shipped rules as they were", shipped[1].selector, "speed");
    check("a match names a rule by every key it gives", [matches(shipped[0], { key: "ChoiceSet" }), matches(shipped[0], { key: "ChoiceSet", flag: "x" }), matches(shipped[0], null)], [true, false, false]);
}

/* -------------------------------------------------------------------------------------------- */
/*  Dependents: a construct companion's statistics, from its owner (Docs/adr/0005)               */
/* -------------------------------------------------------------------------------------------- */

{
    const { constructStatistics, proficiency } = await import("../scripts/dependents/construct-statistics.mjs");
    const aon = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "data", "aon-text.json"), "utf8")).pages;
    const says = (key, words) => aon[key].text.includes(words);
    check("the rules quoted here are still Archives of Nethys' words", [
        says("prototype-construct-companions", "Str +3, Dex +3, Con +2, Int –4, Wis +1, Cha +0"),
        says("prototype-construct-companions", "10 Hit Points, plus a number of Hit Points equal to 6 plus its Constitution modifier for each level"),
        says("prototype-construct-companions", "Its first unarmed attack deals 1d8 bludgeoning damage"),
        says("prototype-construct-companions", "Speed of 25 feet"),
        says("advanced-construct-companions", "Increase its Strength, Dexterity, Constitution, and Wisdom modifiers by 1"),
        says("incredible-construct-companions", "It deals 2 additional damage with its unarmed attacks"),
        says("paragon-construct-companions", "its additional damage with unarmed attacks from 2 to 4"),
    ], [true, true, true, true, true, true, true]);

    const proto = constructStatistics({ level: 1 });
    check("a 1st-level prototype: 18 Hit Points, AC 16, +6 fist for 1d8+3, Fortitude +5, Perception +4",
        [proto.hp, proto.ac, proto.strikes[0].bonus, proto.strikes[0].damage, proto.strikes[0].damageBonus, proto.saves.fortitude, proto.perception],
        [18, 16, 6, "1d8", 3, 5, 4]);
    check("…its agile attack is finesse, of the chosen type, and its senses and Speed are the rules'",
        [constructStatistics({ level: 1, secondDamage: "slashing" }).strikes[1].type, proto.strikes[1].traits, proto.speed.land, proto.senses.hearing], ["slashing", ["agile", "finesse"], 25, "imprecise"]);
    const boosted = constructStatistics({ level: 9, offensiveBoost: "cold" });
    check("a construct's Strikes carry the offensive boost, a second damage roll", [boosted.strikes.map((st) => st.extra?.[0]), proto.strikes[0].extra ?? null, Object.values((await import("../scripts/dependents/npc-data.mjs")).meleeItem(boosted.strikes[0], "Fist").system.damageRolls)],
        [[{ damage: "1d6", type: "cold" }, { damage: "1d6", type: "cold" }], null, [{ damage: "1d8+3", damageType: "bludgeoning" }, { damage: "1d6", damageType: "cold" }]]);
    const advanced = constructStatistics({ level: 4, tier: "advanced" });
    check("advanced at 4th: +1 to Str, Dex, Con, Wis, two dice, expert saves, trained Stealth",
        [advanced.abilities.str, advanced.strikes[0].damage, advanced.saves.reflex, advanced.skills.stealth], [4, "2d8", 4 + proficiency(2, 4), 4 + proficiency(1, 4)]);
    const incredible = constructStatistics({ level: 8, tier: "incredible" });
    check("incredible at 8th: +2 more, 2 extra damage, magical, expert Athletics",
        [incredible.abilities.str, incredible.strikes[0].damageBonus, incredible.strikes[0].traits, incredible.ranks.athletics], [6, 8, ["magical"], 2]);
    const paragon = constructStatistics({ level: 14, tier: "paragon" });
    check("paragon at 14th: three dice, 4 extra damage, expert unarmed and unarmored, master saves",
        [paragon.strikes[0].damage, paragon.strikes[0].damageBonus, paragon.ranks.unarmed, paragon.ranks.unarmored, paragon.ranks.saves, paragon.hp], ["3d8", 11, 2, 2, 3, 10 + (6 + 6) * 14]);
    check("a companion is Large only from advanced on", [throws(() => constructStatistics({ level: 1, size: "lg" })), constructStatistics({ level: 4, tier: "advanced", size: "lg" }).size], [true, "lg"]);

    // Its modifications, folded in.
    const modified = constructStatistics({ level: 7, tier: "advanced", modifications: ["accelerated-mobility", "amphibious", "climbing-limbs", "durable-construction", "sensory-array", "projectile-launcher", "wonder-gears", "resistant-coating", "flight-chassis"] });
    check("construct modifications fold into its statistics",
        [modified.speed, modified.hp, Object.keys(modified.extraSenses), modified.strikes.map((s) => `${s.slug} ${s.damage} ${s.range?.increment ?? "melee"}`), modified.ranks.stealth, modified.resistances[0]],
        [{ land: 40, swim: 25, climb: 20, fly: 25 }, 10 + (6 + 3) * 7 + 7, ["low-light-vision", "darkvision", "tremorsense"], ["fist 2d8 melee", "spike 2d6 melee", "launcher 2d4 30"], 2, { type: "all-damage", value: 5, exceptions: ["adamantine"] }]);
    check("Increased Size makes even a prototype Large; Miracle Gears adds 2 to Intelligence",
        [constructStatistics({ level: 1, modifications: ["increased-size"] }).size, constructStatistics({ level: 15, tier: "advanced", modifications: ["miracle-gears"] }).abilities.int], ["lg", -2]);
    check("Marvelous Gears: expert, master over an expert, a step more with Revolutionary Innovation",
        [constructStatistics({ level: 7, modifications: ["wonder-gears", "marvelous-gears"] }).ranks.survival, constructStatistics({ level: 7, tier: "advanced", modifications: ["wonder-gears", "marvelous-gears"] }).ranks.survival, constructStatistics({ level: 15, tier: "advanced", modifications: ["wonder-gears", "marvelous-gears"], revolutionary: true }).ranks.survival], [2, 3, 4]);

    // Which modifications a slot offers.
    const { offeredFor } = await import("../scripts/dependents/index.mjs").catch(() => ({}));
    if (offeredFor) {
        check("a breakthrough slot offers its own tier and the initial one, less what is taken and what lacks its prerequisite",
            [offeredFor("breakthrough", ["projectile-launcher"]).includes("turret-configuration"), offeredFor("breakthrough", []).includes("turret-configuration"), offeredFor("breakthrough", []).includes("amphibious"), offeredFor("initial", []).includes("durable-construction")],
            [true, false, true, false]);
    }

    // …written in pf2e's NPC shape.
    const { npcSystem, meleeItem } = await import("../scripts/dependents/npc-data.mjs");
    const system = npcSystem(proto);
    check("a Dependent's NPC fields are pf2e's own", [system["attributes.ac.value"], system["attributes.hp.max"], system["perception.mod"], system.saves.reflex, system.skills.athletics, system.abilities.str, system["traits.value"], system["attributes.immunities"][0]],
        [16, 18, 4, { value: 6, saveDetail: "" }, { base: 6 }, { mod: 3 }, ["construct", "minion"], { type: "bleed" }]);
    const fist = meleeItem(proto.strikes[0], "Fist");
    check("…and a Strike is a melee item", [fist.type, fist.system.bonus.value, fist.system.damageRolls[0], fist.system.traits.value],
        ["melee", 6, { damage: "1d8+3", damageType: "bludgeoning" }, ["unarmed"]]);
}

/* -------------------------------------------------------------------------------------------- */
/*  Item trackers: the Inventor's and the generic ones, every clause in its sources' own words    */
/* -------------------------------------------------------------------------------------------- */

{
    const IT = await import("./lib/item-trackers.mjs");
    const { problems } = IT.checkAll({ requireAll: true });
    check("the item trackers list every Inventor item, quote their sources verbatim, and count their clauses", problems, []);

    // The checker itself, on a tracker small enough to read.
    const texts = { items: { overdrive: { name: "Overdrive", text: "You attempt a Crafting check." } }, traits: { flourish: "You can use only one action with the flourish trait per round." }, aon: { x: { text: "Hit Points 8" } } };
    const tracker = (rows, total = rows.length) => [
        "| ID | Item | Name | Source |", "| :-- | :-- | :-- | :-- |",
        "| AT-01 | `overdrive` | Overdrive | pf2e · trait:flourish |", "| AT-02 | — | X | aon:x |", "",
        "| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |", "| :-- | :-- | :-- | :-- | :-- | :-- | :-- |",
        ...rows, "", "| Mark | Clauses |", "| :-- | --: |",
        `| ☐ | ${rows.filter((r) => r.endsWith("☐ |")).length} |`, "| ✅ | 0 |", "| ⚠️ | 0 |", "| ❌ | 0 |", "| 🔧 | 0 |",
        `| — | ${rows.filter((r) => r.endsWith("— |")).length} |`, `| **Total** | **${total}** |`,
    ].join("\n");
    const good = ["| AT-01a | \"attempt a Crafting check\" | — |  |  |  | ☐ |", "| AT-01b | \"only one action with the flourish trait\" | — |  |  |  | ☐ |", "| AT-02a | \"Hit Points 8\" | — |  |  |  | ☐ |"];
    check("a clean item tracker has no problems", IT.checkTracker("pf2e-action-traits.md", tracker(good), texts).problems, []);
    check("a clause not in its sources is caught",
        IT.checkTracker("pf2e-action-traits.md", tracker([...good.slice(0, 2), "| AT-02a | \"Hit Points 9\" | — |  |  |  | ☐ |"]), texts).problems,
        ["AT-02a is not a verbatim fragment of its sources: \"Hit Points 9\""]);
    check("…and so is a miscounted progress table", IT.checkTracker("pf2e-action-traits.md", tracker(good, 4), texts).problems, ["the progress table totals 4, but there are 3 clauses"]);
    check("…an item with no clauses", IT.checkTracker("pf2e-action-traits.md", tracker(good.slice(0, 2)), texts).problems, ["AT-02 has no clauses"]);
    check("…and a clause of no listed item", IT.checkTracker("pf2e-action-traits.md", tracker([...good, "| AT-03a | \"x\" | — |  |  |  | ☐ |"]), texts).problems,
        ["AT-03a belongs to no listed item"]);
    check("an Inventor item in no tracker is caught, and one listed twice", IT.coverage(["overdrive", "overdrive"], { items: { overdrive: {}, explode: { name: "Explode" } } }),
        ["overdrive is listed 2 times", "explode (Explode) is in no Inventor tracker"]);
}

/* -------------------------------------------------------------------------------------------- */
/*  Patterns: every tag is from the closed list, and every pattern has a precedent that works    */
/* -------------------------------------------------------------------------------------------- */

{
    const P = await import("./lib/patterns.mjs");
    const vocabulary = P.readVocabulary();
    const rows = P.readTrackers();

    check("the trackers' tags and the vocabulary have no problems", P.problems(vocabulary, rows), []);
    check("Docs/patterns.md is the vocabulary as built (npm run build:patterns)", fs.readFileSync(P.DOC, "utf8").replace(/\r/g, "") === P.patternsDoc(vocabulary), true);
    check("every clause table in a tracker has a Patterns column",
        rows.filter((r) => "Clause" in r.cells && !r.tagged).map((r) => `${r.source} ${r.id}`), []);
    check("every facet answers a question and has values",
        Object.entries(vocabulary.facets).filter(([, f]) => !f.question || Object.keys(f.values ?? {}).length === 0).map(([k]) => k), []);
    check("no pattern goes without a precedent once tags are required",
        vocabulary.requireTags ? [...P.allowedTags(vocabulary)].filter(([, { entry }]) => !entry.precedent).map(([tag]) => tag) : [], []);
    check("every pattern names where its code lives, unless it is still proposed",
        [...P.allowedTags(vocabulary)].filter(([, { entry }]) => !entry.proposed && !entry.modules?.length).map(([tag]) => tag), []);

    // The parser reads a table by its header, so a column added or moved does not shift the others.
    const parsed = P.trackerRows([
        "| ID | Clause | Patterns | Status |", "| :-- | :-- | :-- | :-- |",
        "| X-1a | \"one\" | when:cast · effect:damage | ✅ |", "| X-1b | \"two\" |  | ☐ |", "",
        "| ID | Spell | Gist |", "| :-- | :-- | :-- |", "| X-1 | `x` | a thing |",
    ].join("\n"), "t.md");
    check("an escaped pipe stays inside its cell", P.trackerRows(["| ID | Clause | Status |", "| :-- | :-- | :-- |", "| X-9a | \"2d6[fire]\\|options\" | ☐ |"].join("\n")).map((r) => [r.cells.Clause, P.markOf(r)]),
        [["\"2d6[fire]\\|options\"", "☐"]]);
    check("rows are read by header", parsed.map((r) => [r.id, r.tagged, r.tags, P.markOf(r)]),
        [["X-1a", true, ["when:cast", "effect:damage"], "✅"], ["X-1b", true, [], "☐"], ["X-1", false, [], ""]]);

    const vocab = {
        requireTags: false,
        facets: {
            when: { question: "?", values: { cast: { meaning: "m", precedent: "X-1a" } } },
            effect: { question: "?", values: {
                damage: { meaning: "m", precedent: "X-1a" },
                move: { meaning: "m", variants: { push: { meaning: "m", precedent: "X-1c" }, pull: { meaning: "m", precedent: "X-1d" } } },
            } },
        },
    };
    const row = (id, tags, mark = "✅") => ({ id, source: "t.md", cells: { Status: mark }, tagged: true, tags });
    const base = [row("X-1a", ["when:cast", "effect:damage"]), row("X-1c", ["effect:move/push"]), row("X-1d", ["effect:move/pull"])];
    check("a well-tagged set has no problems", P.problems(vocab, base), []);
    check("an unknown tag is refused", P.problems(vocab, [...base, row("X-2", ["effect:heal"])]), ["X-2: effect:heal — \"heal\" is not a value of effect"]);
    check("…and so is an unknown facet", P.problems(vocab, [...base, row("X-2", ["cost:frequency"])]), ["X-2: cost:frequency — there is no facet \"cost\""]);
    check("a value with variants needs one", P.problems(vocab, [...base, row("X-2", ["effect:move"])]), ["X-2: effect:move needs one of its variants (push, pull)"]);
    check("a variant on a value that has none is refused", P.problems(vocab, [...base, row("X-2", ["effect:damage/fire"])]), ["X-2: effect:damage/fire — effect:damage has no variants"]);
    check("an unknown variant is refused", P.problems(vocab, [...base, row("X-2", ["effect:move/drag"])]), ["X-2: effect:move/drag — \"drag\" is not a variant of effect:move"]);
    check("a precedent must carry its pattern", P.problems(vocab, [row("X-1a", ["when:cast"]), ...base.slice(1)]), ["effect:damage's precedent X-1a does not carry it"]);
    check("…must exist", P.problems(vocab, base.slice(0, 2)), ["effect:move/pull's precedent X-1d is not a clause row"]);
    check("…and must work", P.problems(vocab, [...base.slice(0, 2), row("X-1d", ["effect:move/pull"], "⚠️")]), ["effect:move/pull's precedent X-1d is ⚠️, not ✅"]);
    check("an empty cell passes until tags are required", P.problems(vocab, [...base, row("X-2", [])]), []);
    check("…and fails once they are", P.problems({ ...vocab, requireTags: true }, [...base, row("X-2", [])]), ["X-2 (t.md) carries no patterns"]);
    check("…except on a — row, which automates nothing", P.problems({ ...vocab, requireTags: true }, [...base, row("X-2", [], "—")]), []);
    const noMove = P.trackerRows(["| ID | Clause | Patterns | Status |", "| :-- | :-- | :-- | :-- |", "| X-3 | \"nothing happens\" | — | ✅ |"].join("\n"))[0];
    check("a Patterns cell of — is a clause with no move: no tags, and answered", [noMove.noMove, noMove.tags, P.problems({ ...vocab, requireTags: true }, [...base, noMove])], [true, [], []]);
    check("…and never a precedent", P.rank([...base, noMove], ["when:cast"]).hits.some((h) => h.row.id === "X-3"), false);
    // A proposed value names the clause that will become its precedent, at any mark (Docs/adr/0008).
    const planned = { ...vocab, facets: { ...vocab.facets, economy: { question: "?", values: { cooldown: { meaning: "m", precedent: "X-4a", proposed: true } } } } };
    check("a proposed value's precedent may be any mark but ✅", P.problems(planned, [...base, row("X-4a", ["economy:cooldown"], "☐")]), []);
    check("…must still exist and carry it", [P.problems(planned, base), P.problems(planned, [...base, row("X-4a", [], "☐")])],
        [["economy:cooldown's precedent X-4a is not a clause row"], ["economy:cooldown's precedent X-4a does not carry it"]]);
    check("…and is to be promoted once it works", P.problems(planned, [...base, row("X-4a", ["economy:cooldown"])]), ["economy:cooldown is proposed, but its precedent X-4a is ✅: promote it"]);
    check("a proposed value counts half in the lookup",
        P.rank([row("A", ["economy:cooldown"]), row("B", ["when:cast"]), row("C", ["when:cast"])], ["economy:cooldown"], { proposed: P.proposedTags(planned) }).hits[0].score, 0.55);
    check("a tag written twice is caught", P.problems(vocab, [...base, row("X-2", ["when:cast", "when:cast"])]), ["X-2 carries a pattern twice"]);
    check("a pattern naming a missing module is caught",
        P.problems({ ...vocab, facets: { when: { question: "?", values: { cast: { meaning: "m", precedent: "X-1a", modules: ["scripts/nowhere.mjs"] } } } } }, [row("X-1a", ["when:cast"])]),
        ["when:cast names scripts/nowhere.mjs, which does not exist"]);

    // A pattern the homebrew's clauses brought cites its precedent there, and only a check that reads both
    // repos can verify it.
    const borrowed = { requireTags: false, facets: { economy: { question: "?", values: { frequency: { meaning: "m", precedent: "hb:SF-01", modules: ["hb:scripts/x.mjs"] } } } } };
    const hbRow = (tags, mark = "✅") => ({ ...row("SF-01", tags, mark), repo: "hb" });
    check("another repo's precedent is left to that repo when its rows are absent", P.problems(borrowed, [row("X-1a", [])]), []);
    check("…and checked when they are given", P.problems(borrowed, [hbRow(["economy:frequency"], "☐")]), ["economy:frequency's precedent hb:SF-01 is ☐, not ✅"]);
    check("…an id shared with this repo's rows is not confused with it", P.problems(borrowed, [row("SF-01", ["economy:frequency"]), hbRow([])]), ["economy:frequency's precedent hb:SF-01 does not carry it"]);
    check("another repo's module is checked against that repo's root",
        P.problems(borrowed, [hbRow(["economy:frequency"])], { repos: { hb: ROOT } }), ["economy:frequency names hb:scripts/x.mjs, which does not exist"]);
    check("a citation splits into repo and reference", [P.citation("hb:SF-01"), P.citation("VS-45e")], [{ repo: "hb", ref: "SF-01" }, { repo: null, ref: "VS-45e" }]);

    // The lookup: a rare pattern says more than a common one, a sibling variant half as much.
    const pool = [
        row("A", ["when:cast", "effect:move/push"]),
        row("B", ["when:cast", "effect:damage"]),
        row("C", ["when:cast", "effect:damage"], "⚠️"),
        row("D", ["when:cast", "effect:move/pull"]),
        row("E", []),
    ];
    const w = P.weights(pool);
    check("a pattern's weight is ln(tagged / carrying)", [w.total, w.of("when:cast"), Math.round(w.of("effect:move/push") * 1000) / 1000], [4, 0, Math.round(Math.log(4) * 1000) / 1000]);
    const ranked = P.rank(pool, ["effect:move/push", "effect:damage", "effect:heal"]);
    check("the rarer shared pattern ranks first, and a sibling scores half",
        ranked.hits.map((h) => [h.row.id, h.score]), [["A", 1.39], ["B", 0.69], ["D", 0.69], ["C", 0.69]]);
    check("a tie goes to the clause that works, then to more shared", ranked.hits.slice(1).map((h) => h.row.id), ["B", "D", "C"]);
    check("a sibling is named as one", ranked.hits.find((h) => h.row.id === "D").siblings, ["effect:move/pull"]);
    check("an untagged clause is never a hit", ranked.hits.some((h) => h.row.id === "E"), false);
    check("a pattern nothing carries is no precedent", ranked.unmatched, ["effect:heal"]);
    check("the clause asked about is left out", P.rank(pool, ["effect:move/push"], { exclude: "A" }).hits.map((h) => h.row.id), ["D"]);
    check("key phrases suggest patterns, ignoring case",
        P.suggest({ facets: { effect: { question: "?", values: { damage: { meaning: "m", phrases: ["Fire Damage"] }, heal: { meaning: "m", phrases: ["regains"] } } } } }, "takes 2d6 fire damage"),
        [{ tag: "effect:damage", phrases: ["Fire Damage"] }]);
    check("a clause names its spell's entry when its own cell names none",
        P.entriesOf({ id: "VS-45e", source: "s", cells: { "Static check": "`pullFeet`" } }, [{ id: "VS-45", source: "s", cells: { Spell: "`gravity-well`" } }]),
        ["content/vanilla/gravity-well.json"]);
}

/* -------------------------------------------------------------------------------------------- */
/*  Coexistence: a table rider steps aside for a spell another module already automates           */
/* -------------------------------------------------------------------------------------------- */

{
    const { Coexistence, RIDERS_OFF } = await import("../scripts/vanilla/coexistence.mjs");
    const index = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "data", "pf2e-index.json"), "utf8"));
    const assistant = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "coverage", "pf2e-assistant.json"), "utf8"));
    check("PF2e Assistant's shipped list says which version it came from", [assistant.module, typeof assistant.version], ["pf2e-assistant", "string"]);
    check("…and names only real pf2e spells", assistant.slugs.filter((slug) => !index.spells[slug]), []);

    const saved = { game: globalThis.game, fetch: globalThis.fetch };
    let choice = "uncovered";
    const active = new Set(["pf2e-automations", "pf2e-assistant"]);
    globalThis.game = {
        ...saved.game,
        settings: { get: (_m, k) => (k === "vanillaRiders" ? choice : true), register() {} },
        modules: { get: (id) => ({ active: active.has(id) }) },
        packs: { get: (id) => (id === "pf2e.spells-srd" ? { getIndex: async () => [{ _id: "fearId0000000000", name: "Fear", system: { slug: "fear" } }] } : undefined) },
    };
    globalThis.fetch = async (url) => ({
        ok: true,
        json: async () => (url.includes("pf2e-automations")
            ? { groups: [
                { group: "spell", name: "Fear", isActive: true, source: ["Compendium.pf2e.spells-srd.Item.fearId0000000000"] },
                { group: "spell", name: "Slow", isActive: false, source: ["Compendium.pf2e.spells-srd.Item.slowId0000000000"] },
                { group: "spell", name: "Calm Down", isActive: true, source: [], baseRules: [{ predicate: ["origin:item:calm"] }] },
                { group: "feat", name: "Power Attack", isActive: true, source: [] },
            ] }
            : { slugs: ["daze"] }),
    });
    await Coexistence.gather();
    const covering = Coexistence.covered();
    check("PF2e Automations' active spell groups are read by the uuid they name, else their predicates", [covering.fear, covering.calm, covering.slow, covering["power-attack"]], ["pf2e-automations", "pf2e-automations", undefined, undefined]);
    check("PF2e Assistant's list is read from the shipped file", covering.daze, "pf2e-assistant");

    Vanilla.setRiderDeferral((slug) => Coexistence.deferredTo(slug));
    Vanilla.setTable({ entries: { fear: { riders: [{ apply: { type: "prompt" } }], areaTargeting: { maxTargets: 1 } }, synesthesia: { riders: [{ apply: { type: "prompt" } }] } } });
    const spellItem = (slug) => ({ documentName: "Item", slug, flags: {} });
    // `fear` was registered by a test module above; Synesthesia is the table's alone.
    const ridersFor = (slug) => { const s = sourceOf(spellItem(slug), "riders"); return s.deferred ?? (s.value ? "applies" : "none"); };
    check("uncovered (the default): a covered spell's table riders step aside, an uncovered one's apply", [ridersFor("fear"), ridersFor("synesthesia")], ["pf2e-automations", "applies"]);
    choice = "all";
    check("all: every table rider applies", [ridersFor("fear"), ridersFor("synesthesia")], ["applies", "applies"]);
    choice = "off";
    check("off: none do, and the setting is what says so", [ridersFor("fear"), ridersFor("synesthesia")], [RIDERS_OFF, RIDERS_OFF]);
    check("…while the table's areas still answer", configOf(spellItem("fear"), "areaTargeting"), { maxTargets: 1 });
    active.clear();
    choice = "uncovered";
    await Coexistence.gather();
    check("with neither module active, nothing is deferred", ridersFor("fear"), "applies");

    Vanilla.setRiderDeferral(null);
    Vanilla.setTable({ aliases: {}, entries: {} });
    Object.assign(globalThis, saved);
}

/* -------------------------------------------------------------------------------------------- */
/*  "An area or a target": the chosen shape rides on the card (VS-03)                            */
/* -------------------------------------------------------------------------------------------- */

{
    const { CastShape, shapeOptions } = await import("../scripts/targeting/cast-shape.mjs");
    const saved = globalThis.Hooks;
    let hook = null;
    globalThis.Hooks = { on: (name, fn) => { if (name === "preCreateChatMessage") hook = fn; }, once() {}, callAll() {} };
    CastShape.registerHooks();
    const card = (uuid) => { const m = { flags: { pf2e: { origin: { uuid } } }, updateSource(d) { for (const [k, v] of Object.entries(d)) foundry.utils.setProperty(m, k, v); } }; return m; };
    const savedFoundry = globalThis.foundry;
    globalThis.foundry = { ...(savedFoundry ?? {}), utils: { ...(savedFoundry?.utils ?? {}), setProperty: (o, k, v) => { const parts = k.split("."); let n = o; for (const p of parts.slice(0, -1)) n = n[p] ??= {}; n[parts.at(-1)] = v; } } };
    CastShape.expect({ uuid: "Actor.a.Item.grease" }, { type: "none" });
    const other = card("Actor.a.Item.fear");
    hook(other);
    check("another item's card is not stamped", shapeOptions(other), []);
    const greased = card("Actor.a.Item.grease");
    hook(greased);
    check("the chosen shape rides on its own card", shapeOptions(greased), ["rider:cast:shape:none"]);
    const later = card("Actor.a.Item.grease");
    hook(later);
    check("…once: the next card of the same spell is not", shapeOptions(later), []);
    CastShape.expect({ uuid: "Actor.a.Item.grease" }, { type: "square", value: 10 }, Date.now() - 61_000);
    const stale = card("Actor.a.Item.grease");
    hook(stale);
    check("a choice that waited over a minute is dropped", shapeOptions(stale), []);
    check("a save on its own message reads the shape the spell was last cast with", shapeOptions({ flags: {} }, { flags: { [LIB_ID]: { lastCastShape: { type: "square" } } } }), ["rider:cast:shape:square"]);
    check("…and the card's own stamp wins over it", shapeOptions({ flags: { [LIB_ID]: { castShape: { type: "none" } } } }, { flags: { [LIB_ID]: { lastCastShape: { type: "square" } } } }), ["rider:cast:shape:none"]);
    globalThis.Hooks = saved;
    globalThis.foundry = savedFoundry;
}

{
    // Lingering ground and overlap are this module's own after-aim steps — registered here, not only by a
    // homebrew — and a homebrew that already registered them keeps its own.
    const { registerAreaSteps } = await import("../scripts/main.mjs");
    const { Extensions } = await import("../scripts/targeting/extensions.mjs");
    const names = () => Extensions.registered().afterAim.map((s) => `${s.name}@${s.priority}`);
    registerAreaSteps();
    check("the library asks for lingering ground and overlap after aiming", ["lingering areas@20", "overlapping areas@30"].every((n) => names().includes(n)), true);
    let threw = false;
    try { registerAreaSteps(); } catch { threw = true; }
    check("…and steps aside for a step already registered under the same name", threw, false);
}

/* -------------------------------------------------------------------------------------------- */
/*  A spell that moves its caster (VS-05)                                                        */
/* -------------------------------------------------------------------------------------------- */

{
    const { occupants, needsSight } = await import("../scripts/targeting/move-caster.mjs");
    const self = { x: 0, y: 0, w: 100, h: 100, n: "self" };
    const other = { x: 300, y: 300, w: 100, h: 100, n: "other" };
    const large = { x: 500, y: 0, w: 200, h: 200, n: "large" };
    const names = (list) => list.map((t) => t.n);
    check("an empty square is unoccupied", names(occupants({ x: 100, y: 100, width: 100, height: 100 }, [self, other, large], self)), []);
    check("a square on another creature is occupied", names(occupants({ x: 300, y: 300, width: 100, height: 100 }, [self, other, large], self)), ["other"]);
    check("…including a Large creature's far corner", names(occupants({ x: 600, y: 100, width: 100, height: 100 }, [self, other, large], self)), ["large"]);
    check("the caster's own space never counts", names(occupants({ x: 0, y: 0, width: 100, height: 100 }, [self], self)), []);
    const undrawn = { n: "undrawn", x: 0, y: 0, w: 100, h: 100, document: { x: 300, y: 300, width: 1, height: 1, parent: { grid: { size: 100 } } } };
    check("…a token not yet drawn is where its document says", names(occupants({ x: 300, y: 300, width: 100, height: 100 }, [undrawn], null)), ["undrawn"]);
    check("sight is needed below the waiving rank, not from it", [needsSight({ seeBelowRank: 5 }, 4), needsSight({ seeBelowRank: 5 }, 5), needsSight({}, 9)], [true, false, true]);
}

/* -------------------------------------------------------------------------------------------- */
/*  An area held while inside (VS-07)                                                            */
/* -------------------------------------------------------------------------------------------- */

{
    const { insideEffectSource, heldFrom } = await import("../scripts/targeting/inside.mjs");
    const ephemeral = { key: "EphemeralEffect", affects: "target", selectors: ["attack-roll"], uuid: "u" };
    const source = insideEffectSource({ name: "Mist", regionUuid: "Scene.s.Region.r", conditions: ["Compendium.pf2e.conditionitems.Item.c"], rules: [ephemeral] });
    check("a condition held inside is granted in memory, so it goes with the effect", source.system.rules[0], { key: "GrantItem", uuid: "Compendium.pf2e.conditionitems.Item.c", inMemoryOnly: true });
    check("…and the area's own rules follow it", source.system.rules[1], ephemeral);
    check("the effect lasts until it is taken off, and names its Region", [source.system.duration.unit, source.flags[LIB_ID].inside], ["unlimited", "Scene.s.Region.r"]);
    const actor = { itemTypes: { effect: [
        { id: "a", flags: { [LIB_ID]: { inside: "Scene.s.Region.r" } } },
        { id: "b", flags: { [LIB_ID]: { inside: "Scene.s.Region.other" } } },
        { id: "c", flags: {} },
    ] } };
    check("leaving one area takes off only what that area gave", heldFrom(actor, "Scene.s.Region.r").map((e) => e.id), ["a"]);
}

/* -------------------------------------------------------------------------------------------- */
/*  An Escape that removes everything the ability left (VS-10)                                   */
/* -------------------------------------------------------------------------------------------- */

{
    const { Escape } = await import("../scripts/riders/escape.mjs");
    const from = (id, source, type = "effect") => ({ id, type, flags: { [LIB_ID]: { rider: { source } } } });
    const deleted = [];
    const items = [from("penalty", "Spell.flora"), from("held", "Spell.flora"), from("other", "Spell.web"), { id: "own", type: "effect", flags: {} }];
    const actor = { items: Object.assign(items, { has: () => false, get: () => null }), deleteEmbeddedDocuments: async (_, ids) => deleted.push(...ids) };
    await Escape.release(actor, { id: "escape" }, { all: true, source: "Spell.flora", conditions: [] });
    check("an Escape from \"these effects\" takes off all that ability left, and nothing else", deleted, ["penalty", "held"]);
}

/* -------------------------------------------------------------------------------------------- */
/*  An effect that carries its own save, which shortens it (VS-18)                               */
/* -------------------------------------------------------------------------------------------- */

{
    const { carried, shortened } = await import("../scripts/riders/apply.mjs");
    const { pointsAlong } = await import("../scripts/riders/apply.mjs");
    const { slugOfName } = await import("../scripts/riders/apply.mjs");
    const { counteracts } = await import("../scripts/riders/tether.mjs");
    check("a counteract reaches by its degree", [counteracts("criticalSuccess", 4, 7), counteracts("criticalSuccess", 4, 8), counteracts("success", 4, 5), counteracts("failure", 4, 3), counteracts("failure", 4, 4), counteracts("criticalFailure", 4, 1)], [true, false, true, true, false, false]);
    check("a typed spell name is its slug", [slugOfName("Frozen Lungs"), slugOfName(" Familiar's Call "), slugOfName("")], ["frozen-lungs", "familiars-call", ""]);
    const { usedOptions } = await import("../scripts/riders/data.mjs");
    check("what a holder used, for its riders", usedOptions({ type: "spell", traits: ["concentrate", "auditory"] }), ["rider:used:spell", "rider:used:trait:concentrate", "rider:used:trait:auditory"]);
    check("an action used, by its slug", usedOptions({ type: "action", traits: ["manipulate"], slug: "interact" }), ["rider:used:action", "rider:used:trait:manipulate", "rider:used:slug:interact"]);
    const { letsGo } = await import("../scripts/riders/held-fast.mjs");
    check("Metal Merged: what lets go of a weapon", [letsGo({ system: { equipped: { carryType: "dropped" } } }), letsGo({ "system.equipped.carryType": "worn" }), letsGo({ system: { equipped: { handsHeld: 0 } } }), letsGo({ system: { equipped: { carryType: "held", handsHeld: 2 } } }), letsGo({ name: "x" })], [true, true, true, false, false]);
    const { flanks } = await import("../scripts/riders/flanks-with.mjs");
    const both = { attackerFeet: 5, partnerFeet: 5, partnerIsTarget: false, offGuard: false };
    check("Pack Attack: both adjacent, and not off-guard already", [flanks(both), flanks({ ...both, partnerFeet: 10 }), flanks({ ...both, offGuard: true }), flanks({ ...both, partnerIsTarget: true })], [true, false, false, false]);
    const { swappedDc, moves } = await import("../scripts/riders/dc-swap.mjs");
    check("Bracing Tendrils: a spell must counteract it, a creature must succeed", [moves({ spell: true, outcome: "success", rank: 3, anchorRank: 3 }), moves({ spell: true, outcome: "failure", rank: 3, anchorRank: 3 }), moves({ spell: false, outcome: "success" }), moves({ spell: false, outcome: "failure" })], [true, false, true, false]);
    const swap = { actions: ["shove", "reposition"], dc: 13 };
    check("Bracing Tendrils: the higher DC, for the actions it answers", [swappedDc(10, swap, new Set(["action:shove"])), swappedDc(15, swap, new Set(["action:shove"])), swappedDc(10, swap, new Set(["action:trip"]))], [13, null, null]);
    const { nearestOpen, capacityOf } = await import("../scripts/targeting/pocket.mjs");
    check("Liminal Doorway: the nearest open square, and one creature a square", [nearestOpen({ x: 0, y: 0 }, 100, [{ x: 0, y: 0 }, { x: 100, y: 0 }]), capacityOf(20, 5), capacityOf(10, 5)], [{ x: -100, y: 0 }, 16, 4]);
    const { fadesAfter, faded } = await import("../scripts/riders/trail.mjs");
    check("Glowing Trail: how long a mark lasts by rank", [1, 3, 5, 7, 9].map(fadesAfter), [600, 86400, 7 * 86400, 30 * 86400, 365 * 86400]);
    check("…and which have faded", faded([{ flags: { [LIB_ID]: { trail: { expiresAt: 10 } } } }, { flags: { [LIB_ID]: { trail: { expiresAt: 30 } } } }, { flags: {} }], 20).length, 1);
    const { mayTry } = await import("../scripts/targeting/disbelief.mjs");
    check("Phantom Crowd: one try at disbelief each", [mayTry({ disbelief: { dc: 13 }, tried: [] }, "A"), mayTry({ disbelief: { dc: 13 }, tried: ["A"] }, "A"), mayTry({ tried: [] }, "A")], [true, false, false]);
    const { besideSquares, familiarOf } = await import("../scripts/riders/companion.mjs");
    check("Familiar's Call: the squares beside the caster, nearest first", besideSquares({ x: 0, y: 0 }, 100).slice(0, 2), [{ x: 100, y: 0 }, { x: -100, y: 0 }]);
    check("…and the caster's own familiar", familiarOf({ id: "c" }, [{ type: "familiar", name: "x", system: { master: { id: "d" } } }, { type: "familiar", name: "y", system: { master: { id: "c" } } }])?.name, "y");
    const { logged, route, lengthOf } = await import("../scripts/riders/travel.mjs");
    check("Fate's Travels: the log keeps the last hour", logged([{ x: 0, y: 0, t: 0 }, { x: 1, y: 0, t: 3000 }], { x: 2, y: 0, t: 4000 }, 4000).map((p) => p.x), [1, 2]);
    check("…a route is the log's window and where it ended", route([{ x: 0, y: 0, t: 0 }, { x: 100, y: 0, t: 950 }], { x: 100, y: 100 }, 1000, 600).map((p) => `${p.x},${p.y}`), ["100,0", "100,100"]);
    check("…and its length in feet", lengthOf([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }], 20), 10);
    const { sortedIds } = await import("../scripts/riders/handiwork.mjs");
    const things = [{ id: "a", name: "Rope", type: "equipment" }, { id: "b", name: "Chalk", type: "consumable" }, { id: "c", name: "Axe", type: "weapon" }];
    check("Quick Sort: by name, or by kind and look, the first so many", [sortedIds(things, "notation"), sortedIds(things, "look"), sortedIds(things, "notation", 2)], [["c", "b", "a"], ["b", "a", "c"], ["b", "a"]]);
    const { landing } = await import("../scripts/riders/fall-off.mjs");
    check("Shape Stone: off the stone, out along the line from its centre", landing({ x: 100, y: 0 }, 100, { x: 100, y: 100 }, 100, 100), { x: 200, y: -100 });
    const { skillGain } = await import("../scripts/vanilla/save-modifier.mjs");
    check("…the save gains what the skill is better by", [skillGain(3, 11), skillGain(5, 2)], [8, 0]);
    const { needsOthers } = await import("../scripts/riders/forbids.mjs");
    check("Caster's Imposition: what takes others to cast", [needsOthers({ system: { ritual: { secondary: { casters: 2 } } } }), needsOthers({ system: { ritual: { secondary: { casters: 0 } } } }), needsOthers({ system: {}, spellcasting: { name: "Hag Coven" } }), needsOthers({ system: {}, spellcasting: { name: "Arcane" } })], [true, false, true, false]);
    const { poisonsOf, poisonReport, victualsCap, spoiled } = await import("../scripts/riders/poison.mjs");
    const spider = { type: "npc", items: [{ type: "melee", name: "Fangs", system: { traits: { value: [] }, damageRolls: { a: { damageType: "piercing" } } } }, { type: "action", name: "Spider Venom", system: { traits: { value: ["poison", "injury"] } } }, { type: "melee", name: "Stinger", system: { traits: { value: [] }, damageRolls: { a: { damageType: "poison" } } } }] };
    const pile = { type: "loot", items: [{ type: "consumable", name: "Stew", system: { traits: { value: [] } } }, { type: "consumable", name: "Arsenic", system: { traits: { value: ["poison", "ingested"] }, level: { value: 1 } } }] };
    check("Detect Poison: a creature's venom and poison attacks, an object's poisons", [poisonsOf(spider).map((p) => p.name), poisonsOf(pile).map((p) => p.name), poisonsOf({ type: "character", items: [{ type: "consumable", name: "Vial", system: { traits: { value: ["poison"] } } }] })], [["Spider Venom", "Stinger"], ["Arsenic"], []]);
    check("…yes or no at 1st rank, how many and which at 2nd", [poisonReport("S", poisonsOf(spider), 1) === poisonReport("S", poisonsOf(spider), 1), poisonReport("S", poisonsOf(spider), 2).includes("Spider Venom (injury)"), poisonReport("S", poisonsOf(spider), 1).includes("Venom")], [true, true, false]);
    check("Enhance Victuals: a gallon or 5 pounds, one more or 5 more a rank", [victualsCap(2), victualsCap(3)], [{ gallons: 1, pounds: 5 }, { gallons: 2, pounds: 10 }]);
    check("…and back to normal once the hour is up", spoiled([{ flags: { "isaacs-pf2e-automation": { victuals: { until: 100 } } } }, { flags: {} }], 100).length, 1);
    const { compass, excluded, connectionsOf } = await import("../scripts/riders/influence.mjs");
    check("Web of Influence: a compass point, y growing south", [compass({ x: 0, y: 0 }, { x: 10, y: 0 }), compass({ x: 0, y: 0 }, { x: 0, y: -10 }), compass({ x: 0, y: 0 }, { x: -10, y: 10 })], ["east", "north", "southwest"]);
    check("…names left out, without case", [...excluded(" Ann, bob ;Cy")], ["ann", "bob", "cy"]);
    const fx = (actor, item, sustained = false) => ({ system: { context: { origin: { actor, item } }, duration: { sustained } }, flags: {} });
    const victim = { uuid: "V", id: "v", type: "npc", itemTypes: { effect: [fx("C1", "s1", true), fx("C2", "s2")] } };
    const others = [victim, { uuid: "O", id: "o", itemTypes: { effect: [fx("C2", "s2")] } }, { uuid: "N", id: "n", itemTypes: { effect: [fx("C2", "s3")] } }, { uuid: "F", id: "f", type: "familiar", system: { master: { id: "v" } }, itemTypes: { effect: [] } }];
    check("…its sustainer, the others its spell reached, its familiar — not the caster of an unsustained one", connectionsOf(victim, others).sort(), ["C1", "F", "O"]);
    const { recallSkills, triggeredByRecall } = await import("../scripts/riders/recall.mjs");
    check("Hypercognition: the Recall Knowledge skills and the Lores", recallSkills({ arcana: { label: "Arcana" }, athletics: {}, "sailing-lore": { lore: true, label: "Sailing" } }).map((s) => s.slug), ["arcana", "sailing-lore"]);
    check("…a note that answers a Recall Knowledge is dropped", [triggeredByRecall({ predicate: ["action:recall-knowledge"] }), triggeredByRecall({ predicate: ["action:seek"] })], [true, false]);
    const { milesPerDay } = await import("../scripts/riders/journey.mjs");
    check("Umbral Journey: pf2e's travel table, 8 miles a day per 10 feet", [milesPerDay(25), milesPerDay(30), milesPerDay(40)], [20, 24, 32]);
    const { enhancedSenseRules } = await import("../scripts/riders/senses.mjs");
    check("Enhance Senses: low-light vision, imprecise senses doubled", enhancedSenseRules([{ type: "scent", acuity: "imprecise", range: 30 }, { type: "darkvision", acuity: "precise", range: Infinity }]), [{ key: "Sense", selector: "low-light-vision" }, { key: "Sense", selector: "scent", acuity: "imprecise", range: 60 }]);
    check("…darkvision for one that had low-light vision", enhancedSenseRules([{ type: "low-light-vision", acuity: "precise", range: Infinity }])[0].selector, "darkvision");
    const { fits } = await import("../scripts/riders/swap.mjs");
    const board = { x: 0, y: 0, width: 1000, height: 1000 };
    check("King's Castle: a footprint fits where nobody else stands, on the board", [fits({ x: 100, y: 100, w: 100, h: 100 }, [], board), fits({ x: 100, y: 100, w: 200, h: 200 }, [{ x: 200, y: 200, w: 100, h: 100 }], board), fits({ x: 950, y: 0, w: 100, h: 100 }, [], board)], [true, false, false]);
    const { heldBy } = await import("../scripts/riders/liberate.mjs");
    check("Liberating Command: grabbed, immobilized or restrained", [heldBy(["grabbed", "prone"]), heldBy(["prone"])], [["grabbed"], []]);
    const { isWorn } = await import("../scripts/riders/handiwork.mjs");
    check("Restyle: only clothing worn", [isWorn({ system: { equipped: { carryType: "worn", inSlot: true } } }), isWorn({ system: { equipped: { carryType: "worn" } } }), isWorn({ system: { equipped: { carryType: "held" } } })], [true, true, false]);
    const { sizeWeight } = await import("../scripts/targeting/pocket.mjs");
    check("Rope Trick: Large two, Huge four, Gargantuan the lot", ["med", "lg", "huge", "grg", "sm"].map(sizeWeight), [1, 2, 4, 8, 1]);
    const { reachAt, milesBetween } = await import("../scripts/riders/pathway.mjs");
    const pathMiles = { 5: 5, 6: 50, 8: 500, 9: "planet" };
    check("Fire's Pathway: 5 miles, 50 at 6th, 500 at 8th, the planet at 9th", [5, 6, 7, 8, 9].map((r) => reachAt(pathMiles, r)), [5, 50, 50, 500, "planet"]);
    check("…miles between scenes that say where they are", [milesBetween({ x: 0, y: 0 }, { x: 3, y: 4 }), milesBetween(null, { x: 1, y: 1 })], [5, null]);
    const { throwable, along } = await import("../scripts/riders/perspective.mjs");
    check("Shift Perspective: a held item of light Bulk or less", [throwable([{ system: { equipped: { carryType: "held", handsHeld: 1 }, bulk: { value: 1 } } }, { name: "x", system: { equipped: { carryType: "held", handsHeld: 1 }, bulk: { value: 0.1 } } }])?.name, throwable([{ system: { equipped: { carryType: "worn" }, bulk: { value: 0 } } }])], ["x", null]);
    check("Instant Parade: 100 feet east, or north", [along({ x: 0, y: 0 }, "east", 100, 20), along({ x: 0, y: 0 }, "north", 100, 20)], [{ x: 2000, y: 0 }, { x: 0, y: -2000 }]);
    const { skillFor, asDisguised } = await import("../scripts/riders/disguise.mjs");
    check("Disguise Magic: the tradition's skill; hidden, or lesser", [skillFor("divine"), skillFor("primal"), asDisguised({ name: "Wand", level: 5 }, { mode: "hide" }), asDisguised({ name: "Wand", level: 5 }, { mode: "lower", as: "Torch", level: 1 })], ["religion", "nature", null, { name: "Torch", level: 1, illusion: false }]);
    const { strays } = await import("../scripts/riders/leash.mjs");
    check("Reflected Beauty: more than 30 feet ends it", [strays(30, 30), strays(35, 30)], [false, true]);
    const { roughly } = await import("../scripts/riders/handiwork.mjs");
    check("Approximate: rounded to the largest digit", [180, 1449, 7, 95].map(roughly), [200, 1000, 7, 100]);
    const { ranOut } = await import("../scripts/riders/journey.mjs");
    check("Dreaming Potential: the full 8 hours, or not", [ranOut({ system: { start: { value: 0 }, duration: { value: 8, unit: "hours" } } }, 28800), ranOut({ system: { start: { value: 0 }, duration: { value: 8, unit: "hours" } } }, 100)], [true, false]);
    const { pointOf, bearing, placesWithin } = await import("../scripts/riders/wayfinding.mjs");
    check("Know the Way: a compass point from a bearing, north up the map", [pointOf(bearing({ x: 0, y: 0 }, { x: 0, y: -10 })), pointOf(bearing({ x: 0, y: 0 }, { x: 10, y: 0 })), pointOf(bearing({ x: 0, y: 0 }, { x: 10, y: 0 }, 90))], ["north", "east", "north"]);
    check("…places within the window, newest first, one per name", placesWithin([{ t: 0, label: "a" }, { t: 90000, label: "b" }, { t: 95000, label: "a" }], 100000, 1).map((p) => p.t), [95000, 90000]);
    const { ritualSkills } = await import("../scripts/riders/obstruction.mjs");
    check("Ritual Obstruction: the skills a primary check names", ritualSkills("Arcana or Occultism (expert)"), ["arcana", "occultism"]);
    const { mustSave } = await import("../scripts/targeting/repels.mjs");
    const circleCaster = { flags: { "isaacs-pf2e-automation": { castChoices: { s: { alignment: "unholy" } } } } };
    check("Circle of Protection: only a summoned creature of the alignment saves", [mustSave({ traits: ["summoned"], castTrait: "alignment" }, { system: { traits: { value: ["summoned", "unholy"] } } }, circleCaster, { id: "s" }), mustSave({ traits: ["summoned"], castTrait: "alignment" }, { system: { traits: { value: ["unholy"] } } }, circleCaster, { id: "s" }), mustSave({ statistic: "will" }, { system: { traits: { value: [] } } }, null, null)], [true, false, true]);
    const { squaresToward } = await import("../scripts/riders/swap.mjs");
    check("Friendfetch: the squares between, toward the caster", squaresToward({ x: 0, y: 0 }, { x: 400, y: 0 }, 100), [{ x: 100, y: 0 }, { x: 200, y: 0 }, { x: 300, y: 0 }]);
    const { handFree } = await import("../scripts/riders/cradle.mjs");
    check("Cradle Aloft: a hand free", [handFree([{ system: { equipped: { carryType: "held", handsHeld: 2 } } }]), handFree([{ system: { equipped: { carryType: "held", handsHeld: 1 } } }])], [false, true]);
    const { bulkOf } = await import("../scripts/riders/chest.mjs");
    check("Secret Chest: a container with what is in it", bulkOf({ id: "c", system: { bulk: { value: 1 } } }, [{ system: { containerId: "c", bulk: { value: 0.1 }, quantity: 10 } }, { system: { containerId: "x", bulk: { value: 5 } } }]), 2);
    const { fakeDc } = await import("../scripts/riders/duplicate.mjs");
    check("Blood Duplicate: 10, the attribute, the Crafting proficiency", fakeDc(3, 5), 18);
    const { hostileKind } = await import("../scripts/riders/hostility.mjs");
    check("Bind Undead: an attack, damage, or a spell with a save is hostile", [hostileKind("attack-roll", null), hostileKind(null, { system: { defense: { save: { statistic: "will" } }, traits: { value: [] } } }), hostileKind(null, { system: { traits: { value: [] } } })], [true, true, false]);
    const { within } = await import("../scripts/riders/cabin.mjs");
    check("Cozy Cabin: inside the cabin's square, or out", [within({ x: 150, y: 150 }, { x: 100, y: 100, width: 400, height: 400 }), within({ x: 50, y: 150 }, { x: 100, y: 100, width: 400, height: 400 })], [true, false]);
    const { fishFor } = await import("../scripts/riders/fish.mjs");
    check("Fishing Spot: the d8's fish", [fishFor(1), fishFor(8)], ["musical-trout", "scholar-salmon"]);
    const { cashes } = await import("../scripts/riders/glimpse.mjs");
    const glimpseAlly = { isAllyOf: () => true }, glimpseFoe = { isAllyOf: () => false }, glimpseMe = {};
    check("Glimpse Weakness: the caster or an ally cashes it", [cashes(glimpseMe, glimpseMe), cashes(glimpseAlly, glimpseMe), cashes(glimpseFoe, glimpseMe)], [true, true, false]);
    const { allfoodBulk } = await import("../scripts/riders/poison.mjs");
    check("Allfood: 1 Bulk, doubled each rank", [2, 3, 4, 10].map(allfoodBulk), [1, 2, 4, 256]);
    const { climbable } = await import("../scripts/riders/airwalk.mjs");
    check("Air Walk: no steeper than 45 degrees", [climbable(5, 5), climbable(10, 5), climbable(-5, 5)], [true, false, true]);
    const { topicOf } = await import("../scripts/riders/augury.mjs");
    check("Augury: the same question, however typed", topicOf("Should we  open the Door?"), topicOf("should we open the door"));
    const { endsAt } = await import("../scripts/riders/curse.mjs");
    check("Claim Curse: when a curse ends", [endsAt({ system: { start: { value: 100 }, duration: { value: 1, unit: "minutes" } } }), endsAt({ system: { duration: { unit: "unlimited" } } })], [160, Infinity]);
    const { cutTo } = await import("../scripts/riders/message.mjs");
    check("Sending: 25 words at most", [cutTo("a b  c d", 2), cutTo(" one two ", 25), cutTo("", 25)], ["a b", "one two", ""]);
    const { lent } = await import("../scripts/riders/senses-link.mjs");
    check("Animal Vision: its players observe, and nobody loses a higher level", lent({ default: 0, p1: 3 }, ["p1", "p2"], 2), { default: 0, p1: 3, p2: 2 });
    const { castingTool, stopsScrying } = await import("../scripts/riders/blind-eye.mjs");
    check("Blind Eye: what a spell is cast with", [castingTool({ type: "equipment", name: "Spell Component Pouch", system: { traits: { value: [] } } }), castingTool({ type: "action", name: "Refocus", system: { traits: { value: [] } } }), castingTool({ type: "equipment", name: "Focus", system: { traits: { value: ["magical"] } } })], [true, false, false]);
    check("…and which scrying items it stops", [stopsScrying({ level: 7, system: { traits: { value: ["scrying"] } } }, 5), stopsScrying({ level: 10, system: { traits: { value: ["scrying"] } } }, 5), stopsScrying({ level: 1, system: { traits: { value: [] } } }, 5)], [true, false, false]);
    const { due, delaySeconds } = await import("../scripts/riders/reminder.mjs");
    const reminderAt = (at) => ({ flags: { [LIB_ID]: { reminder: { at } } } });
    check("Timely Reminder: due once the clock reaches it", due([reminderAt(100), reminderAt(200), {}], 150).length, 1);
    check("…a delay of at least a minute and at most a year", [delaySeconds({ minutes: 10 }), delaySeconds({}), delaySeconds({ days: 400 })], [600, 60, 365 * 24 * 3600]);
    check("a line's points, both ends included", pointsAlong({ x: 0, y: 0 }, { x: 100, y: 0 }, 50), [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }]);
    check("…and one step when the ends meet", pointsAlong({ x: 5, y: 5 }, { x: 5, y: 5 }, 25).length, 2);
    const { drawnBy } = await import("../scripts/riders/draws.mjs");
    const near = { feet: 15, targetFeet: 10, attackerFeet: 30 };
    check("Magnetize: what an attack falls under", [
        drawnBy({ ...near, ranged: true }),
        drawnBy({ ...near, ranged: true, targetFeet: 20 }),
        drawnBy({ ...near, ranged: true, targetIsHolder: true }),
        drawnBy({ ...near, melee: true, attackerFeet: 5 }),
        drawnBy({ ...near, melee: true }),
        drawnBy({ ...near, melee: true, attackerFeet: 5, attackerIsHolder: true }),
    ], ["redirect", null, null, "penalty", null, null]);
    const { saveModifiersFor } = await import("../scripts/vanilla/save-modifier.mjs");
    const kinds = { value: -1, type: "circumstance", predicate: [{ or: ["self:trait:animal", "self:trait:plant"] }] };
    check("Wilding Word: the −1 for an animal or a plant, and no other", [saveModifiersFor(kinds, ["self:trait:animal"]).length, saveModifiersFor(kinds, new Set(["self:trait:plant"])).length, saveModifiersFor(kinds, ["self:trait:humanoid"]).length, saveModifiersFor(undefined, []).length], [1, 1, 0, 0]);
    const riders = carried([{ event: "turn-end", self: true, apply: { type: "save", statistic: "will", riders: [{ apply: { type: "shorten", rounds: 1 } }] } }], 34);
    check("a carried save takes the caster's DC with it", riders[0].apply.dc, 34);
    check("…and keeps a DC it already names", carried([{ apply: { type: "save", dc: 20 } }], 34)[0].apply.dc, 20);
    const { climbed, endsWithGone, growByStep, isHostileUse, castItemOf, decoyOdds, transferred } = await import("../scripts/riders/apply.mjs");
    const { isSpellEffect } = await import("../scripts/riders/apply.mjs");
    check("a spell's effect: from a spell, or pf2e's own Spell Effect", [isSpellEffect({ type: "effect", slug: "x" }, "spell"), isSpellEffect({ type: "effect", slug: "spell-effect-heroism" }), isSpellEffect({ type: "effect", slug: "effect-rage" }, "action"), isSpellEffect({ type: "condition", slug: "frightened" }, "spell")], [true, true, false, false]);
    const { deterVerdict, afterDeterSave, isAttack, turnKey } = await import("../scripts/riders/deters.mjs");
    check("a ward asks a new save each turn, and remembers this one", [deterVerdict(undefined, "c:1:0"), deterVerdict({ key: "c:1:0", allowed: true }, "c:1:0"), deterVerdict({ key: "c:1:0", allowed: false }, "c:1:0"), deterVerdict({ key: "c:1:0", allowed: true }, "c:1:1"), deterVerdict({ until: "spell" }, "c:2:0"), deterVerdict({ key: null, allowed: true }, null)], ["save", "allow", "refuse", "save", "refuse", "save"]);
    check("what a save against a ward earns", ["criticalSuccess", "success", "failure", "criticalFailure"].map((o) => afterDeterSave(o, "k")), [{ memo: null, allowed: true, ends: true }, { memo: { key: "k", allowed: true }, allowed: true, ends: false }, { memo: { key: "k", allowed: false }, allowed: false, ends: false }, { memo: { until: "spell" }, allowed: false, ends: false }]);
    check("an attack is an attack roll or the attack trait", [isAttack({ type: "attack-roll" }), isAttack({ type: "skill-check", traits: ["attack"] }), isAttack({ type: "saving-throw", traits: [] }), isAttack({ type: "attack-roll", isReroll: true })], [true, true, false, false]);
    check("a turn is a combat's round and turn", [turnKey({ started: true, id: "c", round: 2, turn: 1 }), turnKey({ started: false }), turnKey(null)], ["c:2:1", null, null]);
    const { tempHpFrom } = await import("../scripts/riders/apply.mjs");
    check("half the damage taken, rounded down", [tempHpFrom(21, 0.5), tempHpFrom(0, 0.5), tempHpFrom(7)], [10, 0, 7]);
    const { isSameItem } = await import("../scripts/riders/data.mjs");
    const owner = {}; const feast = { id: "vf", actor: owner }; const fist = { id: "fist", actor: owner };
    check("an own-item rider reads only its own item's blows", [isSameItem(feast, feast), isSameItem(feast, { id: "vf", actor: owner }), isSameItem(feast, fist), isSameItem(feast, { id: "x", original: feast, actor: owner })], [true, true, false, true]);
    const { healingWithheldBy } = await import("../scripts/lib/fast-healing.mjs");
    const linkEffect = { name: "spirit link", flags: { [LIB_ID]: { noTurnHealing: true } } };
    check("a link takes away the caster's fast healing", [healingWithheldBy({ items: [{ flags: {} }, linkEffect] })?.name, healingWithheldBy({ items: [{ flags: {} }] })], ["spirit link", null]);
    check("a link moves its amount, or only what the ally is missing", [transferred(6, 100, 200), transferred(6, 197, 200), transferred(6, 200, 200)], [6, 3, 0]);
    check("the images' odds are the spell's own table — 1 in 4, 1 in 3, 1 in 2", [decoyOdds(3), decoyOdds(2), decoyOdds(1), decoyOdds(0)], [{ dice: "1d4", you: 1 }, { dice: "1d6", you: 2 }, { dice: "1d6", you: 3 }, null]);
    const actor = {}, sheet = { id: "inv", actor, rank: 2 }, cast = { id: "inv", actor, rank: 4 }, other = { id: "bolt", actor, rank: 3 };
    check("a rider reads the spell as cast — the card's heightened copy — when the card names the same spell", [castItemOf({ item: sheet, messageItem: cast }).rank, castItemOf({ item: sheet, messageItem: other }).rank, castItemOf({ item: sheet }).rank, castItemOf({ messageItem: cast }).rank], [4, 2, 2, 4]);
    const me = { id: "me" }, foe = { isEnemyOf: () => true }, friend = { isEnemyOf: () => false };
    check("an attack, a damage roll, or an action aimed at an enemy is hostile; a heal for a friend, or a Stride, is not", [
        isHostileUse({ type: "attack-roll", actor: me }), isHostileUse({ type: "damage-roll", actor: me }),
        isHostileUse({ type: null, fromItem: true, targets: [foe], actor: me }), isHostileUse({ type: null, fromItem: true, targets: [friend], actor: me }),
        isHostileUse({ type: null, fromItem: false, targets: [foe], actor: me }),
    ], [true, true, true, false, false]);
    check("dice and a flat part both grow by the step", [growByStep("1d10+4", "1d10+4", 2), growByStep("1d10+4", "1d10+4", 0), growByStep("2d6", "1d6", 3), growByStep("1d8+1", "1d6+1", 2)], ["3d10+12", "1d10+4", "5d6", "1d8+1"]);
    const { durationSeconds, FOR_GOOD } = await import("../scripts/riders/banish.mjs");
    check("a banishment for good is a finite forever, which survives the JSON register", [durationSeconds({ unit: "unlimited" }), JSON.parse(JSON.stringify({ at: durationSeconds({ unit: "unlimited" }) })).at, durationSeconds({ value: 1, unit: "minutes" })], [FOR_GOOD, FOR_GOOD, 60]);
    check("persistent damage that ends with sickened ends when sickened goes, not with anything else", [endsWithGone(["sickened"], "sickened"), endsWithGone(["sickened"], "frightened"), endsWithGone(undefined, "sickened")], [true, false, false]);
    check("a climbing condition moves by its step, never past its top or below nothing", [climbed(1, 1, 3), climbed(2, 2, 3), climbed(1, -1, 3), climbed(0, -1, 3)], [2, 3, 0, 0]);
    check("a success takes a round off; the last round, or a critical success, ends it", [shortened({ value: 4 }, 1), shortened({ value: 1 }, 1), shortened({ value: 4 }, "all")], [3, null, null]);
}

/* -------------------------------------------------------------------------------------------- */
/*  Until the target's next turn begins (VS-17)                                                  */
/* -------------------------------------------------------------------------------------------- */

{
    const { forTargetsTurn } = await import("../scripts/riders/apply.mjs");
    const { combatOf } = await import("../scripts/lib/combat.mjs");
    const leo = { id: "leo" };
    const old = { id: "old", started: true, active: false, combatants: [{ actorId: "leo" }] };
    const fight = { id: "fight", started: true, active: true, combatants: [{ actorId: "leo" }] };
    check("a creature's encounter is the active one it is in, not the first or the viewed", [combatOf(leo, [old, fight], old)?.id, combatOf(leo, [old], null)?.id, combatOf(leo, [{ ...fight, started: false }], null)], ["fight", "old", null]);
    const combat = { started: true, turn: 1, turns: [{ id: "a" }, { id: "caster" }, { id: "b" }] };
    check("a target yet to act this round loses it at this round's turn", forTargetsTurn({ value: 1 }, combat, { id: "b", initiative: 5 }), { value: 0, initiative: 5 });
    check("…one that has acted, at next round's", forTargetsTurn({ value: 1 }, combat, { id: "a", initiative: 20 }), { value: 1, initiative: 20 });
    check("…and out of combat it is a round", forTargetsTurn({ value: 1 }, null, null), { value: 1, initiative: null });
    check("…and an explicit 0 (the end of this turn) stays 0", forTargetsTurn({ value: 0, expiry: "turn-end" }, combat, { id: "a", initiative: 20 }), { value: 0, initiative: 20 });
}

/* -------------------------------------------------------------------------------------------- */
/*  Sustaining a spell that grows (VS-13)                                                        */
/* -------------------------------------------------------------------------------------------- */

{
    const { canSustain, sustainActionSource, roundFor } = await import("../scripts/riders/sustain.mjs");
    const caster = { id: "aries" };
    const other = { started: true, round: 27, combatants: [{ actorId: "ghoul" }] };
    const own = { started: true, round: 2, combatants: [{ actorId: "aries" }] };
    check("a Sustain is judged by the caster's own encounter, not whichever the GM is viewing", [roundFor(caster, [other, own]), roundFor(caster, [other]), roundFor(caster, [{ ...own, started: false }])], [2, null, null]);
    check("Sustained once per round, not in the round it was cast", [
        canSustain({ castRound: 3, lastRound: null }, 3),
        canSustain({ castRound: 3, lastRound: null }, 4),
        canSustain({ castRound: 3, lastRound: 4 }, 4),
        canSustain({ castRound: 3, lastRound: 4 }, 5),
    ], [false, true, false, true]);
    const { lapses } = await import("../scripts/riders/sustain.mjs");
    check("a sustained spell ends at a turn's end it was not Sustained in — never in its casting round or out of combat", [
        lapses({ castRound: 2, lastRound: null }, 2), lapses({ castRound: 2, lastRound: null }, 3), lapses({ castRound: 2, lastRound: 3 }, 3), lapses({ castRound: 2, lastRound: 3 }, 4), lapses({ castRound: null, lastRound: null }, null),
    ], [false, true, false, true, false]);
    check("…and freely out of combat, or when cast out of it", [canSustain({ castRound: 3, lastRound: 3 }, null), canSustain({ castRound: null, lastRound: null }, 1)], [true, true]);
    const action = sustainActionSource({ item: { name: "Bless" }, effectId: "e1", step: 1, castRound: 2 });
    check("the granted action is one concentrate action that fires its own rider", [action.system.actions.value, action.system.traits.value, action.flags[LIB_ID].riders[0].apply.type, action.flags[LIB_ID].sustain.effectId], [1, ["concentrate"], "sustain", "e1"]);
}

/* -------------------------------------------------------------------------------------------- */
/*  Fast healing and regeneration, applied (VS-36)                                               */
/* -------------------------------------------------------------------------------------------- */

{
    const { receivedLines, isTurnHealing, deactivates } = await import("../scripts/lib/fast-healing.mjs");
    check("acid or fire switches Regenerate's regeneration off; cold does not", [deactivates(["fire"], [{ deactivatedBy: ["acid", "fire"] }]), deactivates(["cold"], [{ deactivatedBy: ["acid", "fire"] }]), deactivates(["fire"], [{}])], [true, false, false]);
    const en = { "PF2E.Encounter.Broadcast.FastHealing.fast-healing.ReceivedMessage": "Received fast healing", "PF2E.Encounter.Broadcast.FastHealing.regeneration.ReceivedMessage": "Received regeneration" };
    const lines = receivedLines((k) => en[k] ?? k);
    check("pf2e's turn-start healing is known by its own words, in the current language", [isTurnHealing("<div>Received regeneration</div><div>Deactivated by acid or fire</div>", lines), isTurnHealing("Received fast healing", lines), isTurnHealing("Fortitude Saving Throw", lines), receivedLines((k) => k).length], [true, true, false, 0]);
}

/* -------------------------------------------------------------------------------------------- */
/*  A shield that ends when it blocks (VS-35)                                                    */
/* -------------------------------------------------------------------------------------------- */

{
    const { blockingEffect } = await import("../scripts/riders/shield-block.mjs");
    const spellShield = { id: "sh", flags: { [LIB_ID]: { endsOnBlock: { immunity: "x" } } } };
    const actor = { attributes: { shield: { itemId: "sh" } }, items: { get: (id) => (id === "sh" ? spellShield : null) } };
    check("a block with the spell's shield ends the spell; damage without a block, or another shield, does not", [blockingEffect(actor, { shieldBlockRequest: true }), blockingEffect(actor, {}), blockingEffect({ attributes: { shield: { itemId: "wood" } }, items: { get: () => ({ flags: {} }) } }, { shieldBlockRequest: true })], [spellShield, null, null]);
}

/* -------------------------------------------------------------------------------------------- */
/*  A push that walls stop (VS-12)                                                               */
/* -------------------------------------------------------------------------------------------- */

{
    const { stopShortOfWalls, compassVector, preselected } = await import("../scripts/riders/apply.mjs");
    const omen = [{ key: "ChoiceSet", flag: "illOmen", choices: [] }, { key: "RollTwice", keep: "lower" }];
    check("a ChoiceSet answered from the choice made as the spell was cast", preselected([{ key: "ChoiceSet", flag: "damageType" }], { damageType: "$cast" }, "failure", { damageType: "fire" })[0].selection, "fire");
    const { withCast, choiceValue } = await import("../scripts/riders/apply.mjs");
    const enlarge = { key: "ChoiceSet", choices: [{ value: { damage: 4, reach: 15, size: "huge" } }, { value: { damage: 2, reach: 10, size: "large" } }] };
    check("an answer names an object-valued choice by one of its values; a plain one is itself", [choiceValue(enlarge, "large"), choiceValue({ choices: [{ value: "fire" }] }, "fire"), choiceValue(enlarge, "tiny")], [{ damage: 2, reach: 10, size: "large" }, "fire", "tiny"]);
    check("riders an effect carries are bound to the cast: its choice, and a level that grows by rank",
        withCast([{ predicate: ["rider:damage:type:$cast:damageType"], apply: { type: "death", maxLevel: 7, maxLevelPerStep: 4 } }], { damageType: "cold" }, 1),
        [{ predicate: ["rider:damage:type:cold"], apply: { type: "death", maxLevel: 11 } }]);
    check("…and a formula that grows by its perStep — Fire Shield's 2d6, 3d6 at rank 6", withCast([{ apply: { type: "damage", formula: "2d6", perStep: "1d6" } }], {}, 1), [{ apply: { type: "damage", formula: "3d6" } }]);
    check("a weapon ChoiceSet answered with the one held weapon — and left to pf2e without one", [preselected([{ key: "ChoiceSet", flag: "weapon" }], { weapon: "$held" }, null, {}, { held: "abc" })[0].selection, preselected([{ key: "ChoiceSet", flag: "weapon" }], { weapon: "$held" }, null, {})[0].selection], ["abc", undefined]);
    check("…or one named only by its roll option", preselected([{ key: "ChoiceSet", rollOption: "tangle-vine" }], { "tangle-vine": "$outcome" }, "success")[0].selection, "success");
    check("a pf2e ChoiceSet is answered from the save, leaving other rules alone", [preselected(omen, { illOmen: "$outcome" }, "criticalFailure")[0].selection, preselected(omen, { illOmen: "$outcome" }, "criticalFailure")[1], preselected(omen, { other: "x" }, "failure")[0].selection], ["critical-failure", omen[1], undefined]);
    check("a chosen compass point is a direction on the grid, y downwards", [compassVector("n"), compassVector("se"), compassVector("up")], [{ x: 0, y: -1 }, { x: 1, y: 1 }, null]);
    const size = { w: 100, h: 100 };
    const wallAtX = (x) => (from, to) => (to.x > x && from.x < x ? { x, y: from.y } : null);
    check("a push with nothing in the way goes the whole distance", stopShortOfWalls({ x: 0, y: 0 }, { x: 600, y: 0 }, size, 100, () => null), { x: 600, y: 0 });
    check("…and stops half a square short of the first wall, measured from the token's centre", stopShortOfWalls({ x: 0, y: 0 }, { x: 600, y: 0 }, size, 100, wallAtX(400)), { x: 300, y: 0 });
    check("…which may be no distance at all", stopShortOfWalls({ x: 0, y: 0 }, { x: 600, y: 0 }, size, 100, wallAtX(90)), { x: 0, y: 0 });
}

/* -------------------------------------------------------------------------------------------- */
/*  A check the creature chooses (VS-09)                                                         */
/* -------------------------------------------------------------------------------------------- */

{
    const { bestStatistic } = await import("../scripts/riders/apply.mjs");
    const climber = { getStatistic: (slug) => ({ athletics: { mod: 18 }, reflex: { mod: 12 } })[slug] };
    const dancer = { getStatistic: (slug) => ({ athletics: { mod: 4 }, reflex: { mod: 15 } })[slug] };
    check("a creature that may choose rolls its better statistic", [bestStatistic(climber, ["athletics", "reflex"]), bestStatistic(dancer, ["athletics", "reflex"])], ["athletics", "reflex"]);
    check("…and one it lacks falls to the first named", bestStatistic({}, ["athletics", "reflex"]), "athletics");
}

/* -------------------------------------------------------------------------------------------- */
/*  Darkness that outshines light up to its rank (VS-08)                                         */
/* -------------------------------------------------------------------------------------------- */

{
    const { darknessSource, firstForMovement, followed } = await import("../scripts/targeting/lingering.mjs");
    const emanation = { type: "emanation", radius: 200, base: { type: "token", x: 3700, y: 1500, width: 1, height: 1 } };
    check("an emanation follows its caster by its base square", followed(emanation, { x: 3550, y: 1550 }, { x: 3500, y: 1500 }).base, { ...emanation.base, x: 3500, y: 1500 });
    const { sweptPath, overlaps, alreadyBurned, drifted, reachOf } = await import("../scripts/targeting/lingering.mjs");
    check("a vine reaches 15 ft beyond the creepers' edge", [reachOf({ x: 900, y: 0, width: 1, height: 1 }, { x: 0, y: 50, radius: 600 }, 100), reachOf({ x: 300, y: 0, width: 1, height: 1 }, { x: 0, y: 50, radius: 600 }, 100)], [300, 0]);
    const { tooClose } = await import("../scripts/targeting/index.mjs");
    const { withinOfAny } = await import("../scripts/targeting/zones.mjs");
    const { pullSteps, pullFeet } = await import("../scripts/riders/pull.mjs");
    const { snappedRun, borderSections, squareSections, crossesInterior, sectionHp, crossesAny } = await import("../scripts/targeting/barrier.mjs");
    check("an attack across a wall of squares crosses it; one beside it doesn't", [crossesAny({ x: 150, y: 50 }, { x: 150, y: 350 }, [{ x: 100, y: 100 }, { x: 200, y: 100 }], 100), crossesAny({ x: 50, y: 50 }, { x: 50, y: 350 }, [{ x: 100, y: 100 }, { x: 200, y: 100 }], 100)], [true, false]);
    const run = snappedRun({ x: 1010, y: 990 }, 2, 30, 100, 5, 90);
    check("a run of borders starts on a grid point and goes along a grid line", [run.a, run.b, run.steps], [{ x: 1000, y: 1000 }, { x: 1600, y: 1000 }, 6]);
    check("…cut into 10-ft sections", borderSections(run, 2, 100).map((s) => [s.a.x, s.b.x]), [[1000, 1200], [1200, 1400], [1400, 1600]]);
    const diag = snappedRun({ x: 1000, y: 1000 }, 44, 20, 100, 5, 45);
    check("a run of squares may go diagonally, a square a step", squareSections(diag, 2, 100), [[{ x: 1000, y: 1000 }, { x: 1100, y: 1100 }], [{ x: 1200, y: 1200 }, { x: 1300, y: 1300 }]]);
    check("a wall along a creature's edge doesn't pass through it; one across its middle does", [crossesInterior({ a: { x: 0, y: 100 }, b: { x: 300, y: 100 } }, { x: 100, y: 100, w: 100, h: 100 }), crossesInterior({ a: { x: 0, y: 200 }, b: { x: 300, y: 200 } }, { x: 100, y: 100, w: 200, h: 200 })], [false, true]);
    check("a section's Hit Points grow every two ranks", [sectionHp({ hp: 50, hpPerStep: 15, hpPerStepInterval: 2 }, 0), sectionHp({ hp: 50, hpPerStep: 15, hpPerStepInterval: 2 }, 1), sectionHp({ hp: 50, hpPerStep: 15, hpPerStepInterval: 2 }, 2)], [50, 50, 65]);
    const { movesCloser, barsApproach, centreAt } = await import("../scripts/targeting/repels.mjs");
    check("closing in is a move that ends nearer the caster; sideways and away are not", [movesCloser({ x: 500, y: 0 }, { x: 400, y: 0 }, { x: 0, y: 0 }), movesCloser({ x: 500, y: 0 }, { x: 500, y: 100 }, { x: 0, y: 0 }), movesCloser({ x: 400, y: 0 }, { x: 500, y: 0 }, { x: 0, y: 0 })], [true, false, false]);
    check("a failure or worse bars it; a success or better does not", ["criticalFailure", "failure", "success", "criticalSuccess", undefined].map(barsApproach), [true, true, false, false, false]);
    check("a token's centre at a position", centreAt({ x: 100, y: 200 }, { width: 2, height: 1 }, 100), { x: 200, y: 250 });
    const one = { w: 100, h: 100 };
    check("a pull walks square by square at the centre and never past it", [pullSteps({ x: 0, y: 0 }, one, { x: 550, y: 50 }, 3, 100), pullSteps({ x: 0, y: 0 }, one, { x: 250, y: 50 }, 6, 100), pullSteps({ x: 0, y: 0 }, one, { x: 350, y: 350 }, 6, 100)],
        [[{ x: 100, y: 0 }, { x: 200, y: 0 }, { x: 300, y: 0 }], [{ x: 100, y: 0 }, { x: 200, y: 0 }], [{ x: 100, y: 100 }, { x: 200, y: 200 }, { x: 300, y: 300 }]]);
    check("how far each degree pulls", ["criticalSuccess", "success", "failure", "criticalFailure"].map((o) => pullFeet({ success: 5, failure: 15, criticalFailure: 30 }, o)), [0, 5, 15, 30]);
    const tok = (id, x, y) => ({ id, center: { x, y } });
    check("the centre zone: creatures within 10 ft of any star's centre", withinOfAny([tok("a", 100, 0), tok("b", 250, 0), tok("c", 1000, 1050)], [{ x: 0, y: 0 }, { x: 1000, y: 1000 }], 10, 100, 5), ["a", "c"]);
    const { areaParts, typedTotals, keptInstances, worseDegree } = await import("../scripts/riders/apply.mjs");
    const { bakeCast } = await import("../scripts/riders/origin-action.mjs");
    const { conditionsAt } = await import("../scripts/riders/apply.mjs");
    const { counteractKinds, isAffliction } = await import("../scripts/riders/cleanse.mjs");
    const { fallTo, elevationAfter } = await import("../scripts/riders/fall.mjs");
    check("Levitate: 5 feet up, then 10 up or down a Sustain, never below the ground", [elevationAfter(0, { set: 5 }), elevationAfter(5, { by: 10 }), elevationAfter(5, { by: -10 })], [5, 15, 0]);
    check("a safe fall of up to 120 feet stops at the ground", [fallTo(60, 120), fallTo(200, 120), fallTo(0, 120)], [0, 80, 0]);
    // Explosive Leap: 30 feet in any direction, measured as pf2e measures a flight (every second diagonal 10 feet).
    const { weaponReach, pickWeapon } = await import("../scripts/weapons/maneuver-weapon.mjs");
    check("a maneuver weapon reaches as its trait says, else as its wielder", [weaponReach(["reach"], 5), weaponReach(["reach-15"], 5), weaponReach(["trip"], 5)], [10, 15, 5]);
    check("a maneuver uses the held weapon with the trait and the best potency",
        [pickWeapon([{ traits: ["grapple"], potency: 1, id: "a" }, { traits: ["grapple"], potency: 2, id: "b" }, { traits: ["trip"], potency: 3, id: "c" }], "grapple")?.id, pickWeapon([{ traits: ["ranged-trip"], potency: 0, id: "d" }], "trip")?.id, pickWeapon([{ traits: ["shove"], potency: 0 }], "grapple")],
        ["b", "d", null]);
    const { strikeRefusal } = await import("../scripts/weapons/strike-gates.mjs");
    check("a Strike is refused beyond reach, a free-hand weapon with no hand free, fatal aim one-handed with the other hand full",
        [strikeRefusal({ melee: true, feet: 10, reach: 5 }), strikeRefusal({ melee: true, feet: 10, reach: 10 }), strikeRefusal({ melee: false, feet: 60, reach: NaN }),
         strikeRefusal({ melee: true, feet: 5, reach: 5, traits: ["free-hand"], handsFree: 0 }), strikeRefusal({ melee: false, feet: 30, traits: ["fatal-aim-d12"], handsHeld: 1, handsFree: 0 }),
         strikeRefusal({ melee: false, feet: 30, traits: ["fatal-aim-d12"], handsHeld: 2, handsFree: 0 })],
        ["reach", null, null, "free-hand", "fatal-aim", null]);
    const { spellcastingSummary } = await import("../scripts/riders/tell-spellcasting.mjs");
    check("a creature's spellcasting summed up per entry", spellcastingSummary([{ name: "Occult Innate", kind: "innate", tradition: "occult", ranks: [1, 4, 2] }, { name: "Cantrips", ranks: [] }]).map((e) => e.highest), [4, 0]);
    const { onLine } = await import("../scripts/riders/leap.mjs");
    check("a creature is on the line between two points when its centre is within half a square", [onLine({ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 200, y: 40 }, 50), onLine({ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 200, y: 80 }, 50), onLine({ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 500, y: 0 }, 50)], [true, false, false]);
    const { proficiencyBonus } = await import("../scripts/riders/weapon-statistic.mjs");
    check("weapon proficiency without a weapon: untrained 0, else level plus twice the rank", [proficiencyBonus(0, 7), proficiencyBonus(1, 7), proficiencyBonus(2, 7)], [0, 9, 11]);
    const { bestFortificationDC } = await import("../scripts/vanilla/fortification.mjs");
    check("fortification: the better DC of rune and Perfect Fortification, rolled once", [bestFortificationDC([17, 13]), bestFortificationDC([14]), bestFortificationDC([])], [13, 14, null]);
    const { ownRound } = await import("../scripts/economy/flourish.mjs");
    check("a creature's round begins at its own turn", [ownRound({ round: 3, turn: 2, ownTurn: 1 }), ownRound({ round: 3, turn: 0, ownTurn: 1 }), ownRound({ round: 3, turn: 1, ownTurn: 1 })], [3, 2, 3]);
    const { refusedTrait, turnKey: hexTurn } = await import("../scripts/economy/turn-limit.mjs");
    check("one hex a turn: a second refused, the next turn and a lifted limit allowed, nothing outside an encounter", [
        refusedTrait({ traits: ["hex"], used: { hex: "c:1:0" }, turn: "c:1:0" }),
        refusedTrait({ traits: ["hex"], used: { hex: "c:1:0" }, turn: "c:2:0" }),
        refusedTrait({ traits: ["hex"], used: { hex: "c:1:0" }, turn: "c:1:0", lifts: () => true }),
        refusedTrait({ traits: ["hex"], used: { hex: "c:1:0" }, turn: null }),
        hexTurn({ started: false }), hexTurn({ started: true, id: "c", round: 2, turn: 1 }),
    ], ["hex", null, null, null, null, "c:2:1"]);
    const { pointsAfter } = await import("../scripts/economy/refocus.mjs");
    check("Refocus restores 1 point, more where an answer says so, never past the max", [pointsAfter({ value: 0, max: 1 }, []), pointsAfter({ value: 1, max: 3 }, [3]), pointsAfter({ value: 2, max: 2 }, [])], [{ next: 1, restored: 1 }, { next: 3, restored: 2 }, { next: 2, restored: 0 }]);
    const { slotsAt, fitsCount } = await import("../scripts/dependents/familiar.mjs");
    check("a full prepared caster's slots: 2 then 3 a rank, the 10th rank at 19th", [slotsAt(1), slotsAt(2), slotsAt(3), slotsAt(19)[10], slotsAt(19)[9], slotsAt(20)[9]], [{ 0: 5, 1: 2 }, { 0: 5, 1: 3 }, { 0: 5, 1: 3, 2: 2 }, 1, 3, 3]);
    const { archetypeSlotsAt } = await import("../scripts/dependents/familiar.mjs");
    check("an archetype's slots: a cantrip, then the spellcasting benefits by level, breadth on all but the two highest", [archetypeSlotsAt(2), archetypeSlotsAt(8, { basic: true }), archetypeSlotsAt(16, { basic: true, expert: true, breadth: true }), archetypeSlotsAt(20, { basic: true, expert: true, master: true })[8]], [{ 0: 1 }, { 0: 1, 1: 1, 2: 1, 3: 1 }, { 0: 1, 1: 2, 2: 2, 3: 2, 4: 2, 5: 1, 6: 1 }, 1]);
    const { shapeConfig } = await import("../scripts/economy/spellshape.mjs");
    check("Reach Spell: 30 feet more, a touch spell 30 feet; Widen Spell: bursts of 10+ and short lines longer", [shapeConfig({ range: 30 }, { range: 30, touch: 30 }).range, shapeConfig({ range: 0 }, { range: 30, touch: 30 }).range, shapeConfig({ area: { type: "burst", value: 10 } }, { widen: true }).area.value, shapeConfig({ area: { type: "burst", value: 5 } }, { widen: true }).area.value, shapeConfig({ area: { type: "cone", value: 15 } }, { widen: true }).area.value, shapeConfig({ area: { type: "line", value: 60 } }, { widen: true }).area.value], [60, 30, 15, 5, 20, 70]);
    const { unmetPick } = await import("../scripts/dependents/familiar.mjs");
    check("a familiar ability's prerequisite: another ability, a level, a trait, slots", [unmetPick({ abilities: ["tough"] }, { familiarSlugs: [] })?.key, unmetPick({ abilities: ["tough"] }, { familiarSlugs: ["tough"] }), unmetPick({ masterLevel: 8 }, { masterLevel: 7 })?.key, unmetPick({ familiarTrait: "plant" }, { familiarTraits: ["animal"] })?.key, unmetPick({ slotRank: 4 }, { highestSlot: 5 })], ["Familiar.NeedsAbility", null, "Familiar.NeedsLevel", "Familiar.NeedsTrait", null]);
    const { asksFor } = await import("../scripts/dependents/familiar-spells.mjs");
    const learns = { cantrips: 10, first: 5, perLevel: 2 };
    check("a witch's familiar learns 10 cantrips and five 1st-rank spells, then 2 a level", [asksFor({ askedAt: null, level: 1, learns }), asksFor({ askedAt: null, level: 3, learns }).at(-1), asksFor({ askedAt: 3, level: 4, learns }), asksFor({ askedAt: 4, level: 4, learns })], [[{ count: 10, ranks: [0] }, { count: 5, ranks: [1] }], { count: 4, ranks: "slots" }, [{ count: 2, ranks: "slots" }], []]);
    const { bearing } = await import("../scripts/dependents/charge.mjs");
    check("a charge's bearing: feet and a compass direction", [bearing({ x: 0, y: 0 }, { x: 600, y: 0 }), bearing({ x: 0, y: 0 }, { x: 0, y: -200 })], [{ feet: 30, direction: "east" }, { feet: 10, direction: "north" }]);
    check("a familiar ability past the day's picks is refused", [fitsCount({ chosen: 2, count: 3 }), fitsCount({ chosen: 3, count: 3 })], [true, false]);
    const { slugsFor } = await import("../scripts/dependents/granted-spells.mjs");
    check("granted spells: fixed ones and an answered choice", [slugsFor({ focus: ["nudge-fate"], familiar: ["sure-strike"] }), slugsFor({ chooseFocus: ["a", "b"] }, { focus: "b" }), slugsFor({ chooseFamiliar: ["a"] }, { familiar: "z" })], [{ focus: ["nudge-fate"], familiar: ["sure-strike"], innate: [] }, { focus: ["b"], familiar: [], innate: [] }, { focus: [], familiar: [], innate: [] }]);
    const { marksOn } = await import("../scripts/lib/target-marks.mjs");
    check("a TokenMark names its one token", [marksOn([{ key: "TokenMark", slug: "krasovnatype", uuid: "T.a" }, { key: "FlatModifier" }], "T.a"), marksOn([{ key: "TokenMark", slug: "krasovnatype", uuid: "T.a" }], "T.b")], [["target:mark:krasovnatype"], []]);
    const { forbiddenRanks } = await import("../scripts/riders/forbids.mjs");
    check("Moritype: the highest rank, the two highest, or every rank", [forbiddenRanks([1, 3, 3, 5], 1), forbiddenRanks([1, 3, 5], 2), forbiddenRanks([], 1), forbiddenRanks([2], "all").length], [[5], [5, 3], [], 10]);
    const { forcefulBonus } = await import("../scripts/economy/attack-ledger.mjs");
    const { mapAt, requiredStep } = await import("../scripts/economy/attack-ledger.mjs");
    check("an attack without a roll raises the next one's multiple attack penalty",
        [requiredStep([{ unrolled: false }]), requiredStep([{ unrolled: true }]), requiredStep([{}, { unrolled: true }, {}]), mapAt(1), mapAt(2, { agile: true }), mapAt(1, { penalties: [-3] })],
        [null, 1, 2, -5, -8, -3]);
    check("forceful: nothing on the first attack, the dice on the second, double after", [forcefulBonus(1, 2), forcefulBonus(2, 2), forcefulBonus(3, 2), forcefulBonus(4, 1)], [0, 2, 4, 2]);
    const { mayTakeAgain } = await import("../scripts/vanilla/taken-again.mjs");
    check("Ubiquitous Gadgets: the first copy at any level, a second only from 14th",
        [mayTakeAgain({ copies: 0, level: 8, at: 14 }), mayTakeAgain({ copies: 1, level: 13, at: 14 }), mayTakeAgain({ copies: 1, level: 14, at: 14 })], [true, false, true]);
    const { innateRank, slugsFor: grantedSlugs } = await import("../scripts/dependents/granted-spells.mjs");
    check("Patron's Glamour: an innate spell at the cantrip rank, never below its own",
        [innateRank({ innateHeighten: "cantrip" }, 9, 1), innateRank({ innateHeighten: "cantrip" }, 1, 1), innateRank({}, 9, 1)], [5, 1, 1]);
    check("innate slugs are granted as listed", grantedSlugs({ innate: ["message"] }).innate, ["message"]);
    const { fitsShape } = await import("../scripts/economy/spellshape.mjs");
    check("Spiritual Secret shapes only a damaging spell of the witch's tradition",
        [fitsShape({ damaging: true, tradition: "witch" }, { damaging: true, tradition: "occult", witchTradition: "occult" }),
         fitsShape({ damaging: true, tradition: "witch" }, { damaging: false, tradition: "occult", witchTradition: "occult" }),
         fitsShape({ damaging: true, tradition: "witch" }, { damaging: true, tradition: "arcane", witchTradition: "occult" }),
         fitsShape(undefined, {})], [true, false, false, true]);
    const { cantripChoices } = await import("../scripts/vanilla/repertoire-cantrips.mjs");
    check("Cantrip Expansion: common cantrips of the entry's tradition not already held",
        cantripChoices([
            { _id: "a", name: "Daze", system: { slug: "daze", traits: { rarity: "common", traditions: ["occult"], value: ["cantrip"] } } },
            { _id: "b", name: "Shield", system: { slug: "shield", traits: { rarity: "common", traditions: ["occult"], value: ["cantrip"] } } },
            { _id: "c", name: "Ignition", system: { slug: "ignition", traits: { rarity: "common", traditions: ["primal"], value: ["cantrip"] } } },
            { _id: "d", name: "Fear", system: { slug: "fear", traits: { rarity: "common", traditions: ["occult"], value: [] } } },
            { _id: "e", name: "Evil Eye", system: { slug: "evil-eye", traits: { rarity: "common", traditions: ["occult"], value: ["cantrip", "focus"] } } },
        ], "occult", ["shield"]).map((e) => e._id), ["a"]);
    const { highestSlot, siphonRanks } = await import("../scripts/vanilla/siphon-power.mjs");
    check("Siphon Power: a spell from its own rank to one under the highest slot",
        [highestSlot({ slot0: { max: 5 }, slot1: { max: 3 }, slot9: { max: 2 }, slot10: { max: 0 } }), siphonRanks(3, 5), siphonRanks(5, 5), siphonRanks(1, 2)],
        [9, [3, 4], [], [1]]);
    const { swappableSlots } = await import("../scripts/dependents/swaps-slot.mjs");
    check("Rites: a prepared, unexpended slot no lower than the floor",
        swappableSlots({ slot0: { prepared: [{ id: "c" }] }, slot2: { prepared: [{ id: "a", expended: false }] }, slot6: { prepared: [{ id: "b" }, { id: "x", expended: true }, { id: null }] } }, { minRank: 6, spellRank: 4 }),
        [{ rank: 6, index: 0, id: "b" }]);
    const R9 = await import("../scripts/conditions/rules.mjs");
    check("Veil of Dreams: an effect's own flat check before a concentrate action, none before another",
        [R9.flatCheckOwed({ traits: ["concentrate"], effects: [{ slug: "veil", traits: ["concentrate"], dc: 5 }] }), R9.flatCheckOwed({ traits: ["manipulate"], effects: [{ slug: "veil", traits: ["concentrate"], dc: 5 }] })],
        [{ slug: "veil", dc: 5 }, null]);
    const { stageSeconds } = await import("../scripts/riders/affliction.mjs");
    check("Restorative Moment: a stage of a day or less, not a week", [stageSeconds({ value: 1, unit: "days" }) <= 86400, stageSeconds({ value: 1, unit: "weeks" }) <= 86400, stageSeconds({ value: 6, unit: "rounds" })], [true, false, 36]);
    const { isReaction } = await import("../scripts/economy/offered-at.mjs");
    check("Return the Favor: a reaction action, a reaction spell, not an action", [isReaction({ system: { actionType: { value: "reaction" } } }), isReaction({ system: { time: { value: "reaction" } } }), isReaction({ system: { actionType: { value: "action" } } })], [true, true, false]);
    const { statisticOfDomains } = await import("../scripts/riders/use-action.mjs");
    check("Discern Secrets: the statistic a check rolled", [statisticOfDomains(["perception", "check"], ["arcana"]), statisticOfDomains(["arcana", "int-based", "skill-check"], ["arcana", "occultism"]), statisticOfDomains(["check"], ["arcana"])], ["perception", "arcana", null]);
    const { sensesToShare } = await import("../scripts/riders/vision-link.mjs");
    check("Share Vision: the partner's vision senses the holder lacks", sensesToShare(["darkvision", "scent", "low-light-vision"], ["low-light-vision"]), ["darkvision"]);
    const V9 = await import("../scripts/riders/vengeance.mjs");
    check("Needle of Vengeance: a basic save, and what counts as hostile", [V9.basicDamage(10, "criticalFailure"), V9.basicDamage(10, "success"), V9.basicDamage(10, "criticalSuccess"), V9.isHostile({ type: "attack-roll" }), V9.isHostile({ ability: true, traits: ["healing"] }), V9.isHostile({ ability: true })], [20, 5, 0, true, false, true]);
    const { dealsType } = await import("../scripts/riders/sustain-on-damage.mjs");
    check("Blood in the Water: a slashing damage roll", [dealsType(["item:damage:type:slashing"], "slashing"), dealsType(["item:damage:type:piercing"], "slashing")], [true, false]);
    const { immuneByTraits } = await import("../scripts/riders/affliction.mjs");
    const bypass = { traits: ["undead"], not: ["incorporeal"] };
    check("Mycological Malady: a corporeal undead's disease immunity is bypassed, an incorporeal's and a construct's are not",
        [immuneByTraits({ immunities: ["disease"], creatureTraits: ["undead"], afflictionTraits: ["disease"], bypass }),
         immuneByTraits({ immunities: ["disease"], creatureTraits: ["undead", "incorporeal"], afflictionTraits: ["disease"], bypass }),
         immuneByTraits({ immunities: ["disease"], creatureTraits: ["construct"], afflictionTraits: ["disease"], bypass }),
         immuneByTraits({ immunities: [], creatureTraits: ["humanoid"], afflictionTraits: ["disease"], bypass })], [false, true, true, false]);
    const W9 = await import("../scripts/dependents/familiar-wings.mjs");
    check("Sheltering Wings: a pass within reach, and a flight that stops beside the ally or short of it",
        [W9.segmentDistance({ x: 0, y: 0 }, { x: -5, y: 2 }, { x: 5, y: 2 }), W9.flyToward({ x: 0, y: 0 }, { x: 4, y: 0 }, 6), W9.flyToward({ x: 0, y: 0 }, { x: 10, y: 0 }, 6)],
        [2, { x: 3, y: 0, adjacent: true }, { x: 6, y: 0, adjacent: false }]);
    {
        const { growByStep } = await import("../scripts/riders/apply.mjs");
        check("Personal Blizzard: dice growing by a flat amount", [growByStep("1d6", "1", 2), growByStep("2d6", 2, 2), growByStep("1d6+1", 1, 1), growByStep("1d6", "1", 0)], ["1d6+2", "2d6+4", "1d6+2", "1d6"]);
    }
    const U9 = await import("../scripts/riders/unravel.mjs");
    check("Unravel Knowledge: which ability a use is, and its dice", [U9.abilityOfUse({ type: "attack-roll" }), U9.abilityOfUse({ type: "skill-check", options: ["action:demoralize", "x"] }), U9.abilityOfUse({ itemSlug: "fireball", ability: true }), U9.unravelDice({}, false, 2), U9.unravelDice({}, true, 1)], ["strike", "demoralize", "fireball", "5d8", "4d4"]);
    const { pactDegree } = await import("../scripts/riders/pact.mjs");
    check("Pact Broker: one step worse when accepted", [pactDegree("success", true), pactDegree("success", false), pactDegree("criticalFailure", true)], ["failure", "success", "criticalFailure"]);
    const { approachDamage } = await import("../scripts/riders/approach.mjs");
    const spec9 = { die: "d4", damageType: "piercing", critTypes: ["sonic", "piercing"] };
    check("Murmuration: damage by degree at rank 3", [approachDamage(spec9, 3, "criticalSuccess"), approachDamage(spec9, 3, "failure"), approachDamage(spec9, 3, "criticalFailure").length], [[], ["(3d4)[piercing]"], 2]);
    const { ridersFor } = await import("../scripts/riders/start-aura.mjs");
    check("Manifest Will: the tradition's riders, the rank written in", ridersFor({ options: { arcane: [{ apply: { rules: [{ value: "{rank}" }, { value: "{rank2}" }] } }] } }, "arcane", 3)[0].apply.rules.map((r) => r.value), [3, 6]);
    const { repeats } = await import("../scripts/riders/deja-vu.mjs");
    check("Déjà Vu: the same act, the same target", [repeats({ kind: "strike", target: "A" }, { kind: "strike", target: "A" }), repeats({ kind: "strike", target: "A" }, { kind: "strike", target: "B" }), repeats({ kind: "spell", slug: "fear" }, { kind: "action", slug: "fear" }), repeats(undefined, { kind: "move" })], [true, false, false, true]);
    const { lessActions } = await import("../scripts/economy/spellshape.mjs");
    check("Quickened Casting: a cantrip or a spell 2 ranks below the highest slot, from a class entry",
        [fitsShape({ belowHighest: 2 }, { rank: 3, highest: 5 }), fitsShape({ belowHighest: 2 }, { rank: 4, highest: 5 }),
         fitsShape({ belowHighest: 2 }, { cantrip: true, rank: 5, highest: 5 }), fitsShape({ belowHighest: 2 }, { cantrip: true, classSpell: false })],
        [true, false, true, false]);
    check("Quickened Casting: one action fewer, never under one, a variable cost left",
        [lessActions("2", 1), lessActions("3", 1), lessActions("1", 1), lessActions("1 to 3", 1), lessActions("reaction", 1)], ["1", "2", "1", "1 to 3", "reaction"]);
    const { offeredSuboptions } = await import("../scripts/vanilla/asks-suboption.mjs");
    check("the suboptions offered are pf2e's prepared ones", offeredSuboptions({ suboptions: [{ value: "arcane", label: "A", selected: true }, { value: "occult", label: "O" }] }).map((s) => s.value), ["arcane", "occult"]);
    const { highestRank } = await import("../scripts/dependents/charge.mjs");
    check("Unstable Patronage: the highest rank a caster casts", [highestRank([1, 2, 5], 9), highestRank([], 9)], [5, 5]);
    const { fooled } = await import("../scripts/vanilla/fooled-detection.mjs");
    check("a detection spell below the disguise's rank is fooled", [fooled(4, 5), fooled(5, 5), fooled(6, 5)], [true, false, false]);
    const { learnDc, onList } = await import("../scripts/dependents/familiar-learning.mjs");
    check("Learn a Spell's DC by rank", [learnDc(1), learnDc(3), learnDc(9)], [15, 20, 36]);
    check("a familiar learns only its tradition's spells", [onList(["arcane", "occult"], "occult"), onList(["primal"], "occult")], [true, false]);
    const { skillRequirement, rankCap, rankChangeAllowed } = await import("../scripts/economy/skill-rules.mjs");
    const SK = ["arcana", "nature", "occultism", "religion", "athletics"];
    check("a skill feat's prerequisite, read", [skillRequirement("trained in Athletics", SK), skillRequirement("Master in Arcana, Nature, Occultism or Religion", SK)?.skills, skillRequirement("expert in Religion or Undead Lore", SK), skillRequirement("Dandy Dedication", SK)], [{ rank: 1, skills: ["athletics"] }, ["arcana", "nature", "occultism", "religion"], null, null]);
    check("skill ranks: one step, capped by level", [rankCap(6), rankCap(7), rankCap(15), rankChangeAllowed(1, 2, 3), rankChangeAllowed(2, 3, 6), rankChangeAllowed(0, 2, 9), rankChangeAllowed(3, 1, 9)], [2, 3, 4, true, false, false, true]);
    const { unmetPick: up } = await import("../scripts/dependents/familiar.mjs");
    check("an object familiar: tough waived, movement needs a Speed, animated only for objects",
        [up({ abilities: ["tough"], waivedFor: "object" }, { isObject: true }), up({ abilities: ["tough"], waivedFor: "object" }, { isObject: false })?.key, up({ needsSpeed: true }, { landSpeed: 0 })?.key, up({ needsSpeed: true }, { landSpeed: 25 }), up({ objectOnly: true }, { isObject: false })?.key],
        [null, "Familiar.NeedsAbility", "Familiar.NeedsSpeed", null, "Familiar.ObjectOnly"]);
    const { helpsFlank } = await import("../scripts/riders/flanks-with.mjs");
    check("Flowing Script: opposite, within 5 feet, seen", [helpsFlank({ helperFeet: 5, reach: 5, opposite: true, visual: true }), helpsFlank({ helperFeet: 5, reach: 5, opposite: false }), helpsFlank({ helperFeet: 5, reach: 5, opposite: true, visual: true, blinded: true }), helpsFlank({ helperFeet: 10, reach: 5, opposite: true })], [true, false, false, false]);
    const { prolongable } = await import("../scripts/riders/prolong.mjs");
    check("Ongoing Misery: timed negative conditions, once a case", [prolongable({ durationValue: 1, unit: "rounds", grantsCondition: true, conditionSlug: "frightened" }), prolongable({ durationValue: -1, unit: "unlimited", grantsCondition: true, conditionSlug: "frightened" }), prolongable({ durationValue: 1, unit: "rounds", grantsCondition: true, conditionSlug: "frightened", prolonged: true }), prolongable({ durationValue: 1, unit: "rounds", grantsCondition: true, conditionSlug: "quickened" })], [true, false, false, false]);
    const { preparedSlot } = await import("../scripts/economy/counterspell.mjs");
    const spells = { a: { slug: "fear" }, b: { slug: "sleep" } };
    check("Counterspell: the same spell, prepared and unexpended", [preparedSlot([{ id: "e", slots: { slot1: { prepared: [{ id: "a", expended: true }, { id: "b" }] } } }], (id) => spells[id], "sleep")?.index, preparedSlot([{ id: "e", slots: { slot1: { prepared: [{ id: "a", expended: true }] } } }], (id) => spells[id], "fear")], [1, null]);
    const { follows } = await import("../scripts/riders/consecutive-hit.mjs");
    check("two nails hits in a row on one creature", [follows({ slug: "n", target: "A", hit: true }, { slug: "n", target: "A" }), follows({ slug: "n", target: "A", hit: false }, { slug: "n", target: "A" }), follows({ slug: "n", target: "A", hit: true }, { slug: "n", target: "B" }), follows({ slug: "t", target: "A", hit: true }, { slug: "n", target: "A" })], [true, false, false, false]);
    const { heldExclusion } = await import("../scripts/vanilla/rules-patch.mjs");
    check("a lesson already held is left out of the choice", heldExclusion(["item:tag:witch-lesson"], ["lesson-of-snow"]), ["item:tag:witch-lesson", { nor: ["item:slug:lesson-of-snow"] }]);
    check("Major Lesson: a second copy from 14th, a third from 18th, no fourth", [mayTakeAgain({ copies: 1, level: 13, at: [14, 18] }), mayTakeAgain({ copies: 1, level: 14, at: [14, 18] }), mayTakeAgain({ copies: 2, level: 17, at: [14, 18] }), mayTakeAgain({ copies: 3, level: 20, at: [14, 18] })], [false, true, false, false]);
    const { everCharge } = await import("../scripts/dependents/charge.mjs");
    check("Patron's Whisper: a creature ever a charge, not one never named", [everCharge(["A", "B"], "B"), everCharge(["A"], "C"), everCharge(undefined, "A")], [true, false, false]);
    const { centres } = await import("../scripts/dependents/charge-aura.mjs");
    check("an emanation may stand on a charge within 30 feet, not farther or off the scene",
        centres({ charges: [{ uuid: "a", feet: 30 }, { uuid: "b", feet: 35 }, { uuid: "c", feet: null }], within: 30 }).map((c) => c.uuid), ["a"]);
    const { mayBeCharge } = await import("../scripts/dependents/charge.mjs");
    check("a seneschal's charge is never its familiar or a minion; a witch's may be",
        [mayBeCharge({ type: "familiar" }, new Set(["familiar", "minion"])), mayBeCharge({ type: "npc", traits: ["minion"] }, new Set(["familiar", "minion"])), mayBeCharge({ type: "character" }, new Set(["familiar", "minion"])), mayBeCharge({ type: "familiar" }, new Set())], [false, false, true, true]);
    const { trainedSkillOf, needsChoice } = await import("../scripts/vanilla/if-trained-choose.mjs");
    check("the skill a patron trains is read off its upgrade",
        [trainedSkillOf([{ key: "ActiveEffectLike", mode: "upgrade", path: "system.skills.occultism.rank", value: 1 }]), trainedSkillOf([{ key: "FlatModifier" }])], ["occultism", null]);
    check("another skill is asked only when the skill was trained before",
        [needsChoice({ before: { occultism: 1 }, skill: "occultism" }), needsChoice({ before: { occultism: 0 }, skill: "occultism" }), needsChoice({ before: {}, skill: null })], [true, false, false]);
    const { bakesAtCreation } = await import("../scripts/vanilla/rules-patch.mjs");
    const { applyRulesPatch } = await import("../scripts/vanilla/rules-patch.mjs");
    check("a replaced ChoiceSet keeps the answer already given",
        applyRulesPatch([{ key: "ChoiceSet", flag: "f", selection: "x" }], { rules: [{ op: "replace", match: { key: "ChoiceSet", flag: "f" }, rule: { key: "ChoiceSet", flag: "f", choices: [] } }] }).rules[0].selection, "x");
    check("a patch leaving a choice or a grant is written into the created copy", [bakesAtCreation([{ key: "ChoiceSet" }]), bakesAtCreation([{ key: "FlatModifier" }]), bakesAtCreation([])], [true, false, false]);
    const { mortarCarryAllowed } = await import("../scripts/dependents/mortar.mjs");
    check("a packed light mortar: worn, held in one hand, or dropped",
        [{ carryType: "worn" }, { carryType: "worn", containerId: "bag" }, { carryType: "held", handsHeld: 1 }, { carryType: "held", handsHeld: 2 }, { carryType: "stowed" }, { carryType: "dropped" }].map(mortarCarryAllowed),
        [true, false, true, false, false, true]);
    const { inventDC, incomePerDay, inventRefusal, afterDays } = await import("../scripts/economy/invent.mjs");
    check("Invent: the DC by level and rarity, a day's income, the refusals, the days worked",
        [inventDC(3), inventDC(3, "uncommon"), incomePerDay(7, 1), incomePerDay(7, 3), incomePerDay(16, 4),
            inventRefusal({ rarity: "uncommon" }), inventRefusal({ known: true }), inventRefusal({ alchemical: true }), inventRefusal({ alchemical: true, feats: ["alchemical-crafting"] }), inventRefusal({ magical: true }),
            afterDays(500, 2, 200), afterDays(500, 3, 200)],
        [18, 20, 200, 250, 4000, "Invent.NotCommon", "Invent.Known", "Invent.NeedsAlchemical", null, "Invent.NeedsMagical", 100, 0]);
    const { dropsAfter, stabilizeDC } = await import("../scripts/dependents/construct-dying.mjs");
    check("a construct's third drop in 10 minutes destroys it; stabilizing is DC 15 + dying",
        [dropsAfter([], 100).destroyed, dropsAfter([100, 400], 650).destroyed, dropsAfter([0, 100], 700).destroyed, dropsAfter([0, 100], 700).drops.length, stabilizeDC(2)],
        [false, true, false, 1, 17]);
    const { mayGainCompanion } = await import("../scripts/vanilla/companion-kind.mjs");
    check("a construct companion, or an animal companion, never both", [mayGainCompanion("animal", ["construct"]), mayGainCompanion("construct", ["animal"]), mayGainCompanion("construct", ["construct"]), mayGainCompanion("construct", []), mayGainCompanion("animal", ["animal"])], [false, false, false, true, true]);
    const { mortarOffered, inCone, coneFacing } = await import("../scripts/dependents/mortar-modifications.mjs");
    const facing = coneFacing({ x: 0, y: 0 }, { x: 100, y: 0 });
    check("the light mortar's slots and Narrow Blast's cone",
        [mortarOffered("initial").length, mortarOffered("breakthrough", ["spring-loaded"]).length, mortarOffered("revolutionary", ["spring-loaded", "earthbreaker"]).includes("contained-shrapnel"),
            inCone({ x: 150, y: 0 }, { x: 100, y: 0 }, facing, 80), inCone({ x: 150, y: 45 }, { x: 100, y: 0 }, facing, 80), inCone({ x: 150, y: 60 }, { x: 100, y: 0 }, facing, 80), inCone({ x: 50, y: 0 }, { x: 100, y: 0 }, facing, 80),
            Math.round(coneFacing({ x: 0, y: 0 }, { x: 100, y: 0 }, 1) * 180 / Math.PI)],
        [3, 5, true, true, true, false, false, 45]);
    const { innovationsNamed, innovationPrerequisitesMet } = await import("../scripts/vanilla/infinite-invention.mjs");
    check("a feat's innovation prerequisite", [innovationsNamed("armor, construct, or weapon innovation"), innovationsNamed("light mortar innovation"), innovationsNamed("expert overdrive"),
        innovationPrerequisitesMet(["armor innovation"], ["weapon-innovation"]), innovationPrerequisitesMet(["expert overdrive", "weapon innovation"], ["weapon-innovation"])],
        [["armor-innovation", "construct-innovation", "weapon-innovation"], ["light-mortar-innovation"], [], false, true]);
    const { duplicatesType, otherVersatiles } = await import("../scripts/vanilla/versatile-rechoice.mjs");
    check("a versatile trait for the type a weapon already deals", [duplicatesType("versatile-b", "bludgeoning"), duplicatesType("versatile-s", "bludgeoning"), otherVersatiles("bludgeoning")], [true, false, ["versatile-p", "versatile-s"]]);
    const { preparedChoices } = await import("../scripts/vanilla/prepares-effect.mjs");
    check("daily preparations offer melee weapons, not a fist or a bow", preparedChoices([{ id: "a", isMelee: true, category: "martial" }, { id: "b", isMelee: false, category: "martial" }, { id: "c", isMelee: true, category: "unarmed" }], "melee-weapon").map((w) => w.id), ["a"]);
    const { reconfigureMode } = await import("../scripts/economy/reconfigure.mjs");
    const { modificationKind } = await import("../scripts/economy/reconfigure.mjs");
    check("the innovation kind a modification was made for", [modificationKind(["melee", "weapon-innovation-modification"]), modificationKind(["armor-innovation-modification", "power-suit-modification"]), modificationKind([])], ["weapon-innovation", "armor-innovation", null]);
    const { withSelection } = await import("../scripts/lib/regrant.mjs");
    check("Reconfigure's mode, and a choice answered again", [reconfigureMode(["one"]), reconfigureMode(["one", "all"]), reconfigureMode([]), withSelection([{ key: "ChoiceSet", flag: "f", selection: "a" }, { key: "GrantItem" }], "f", "b")[0].selection],
        ["one", "all", null, "b"]);
    const { isNonlethal } = await import("../scripts/conditions/nonlethal.mjs");
    check("nonlethal damage, unless made lethal", [isNonlethal(["item:trait:nonlethal"]), isNonlethal(new Set(["nonlethal"])), isNonlethal(["item:trait:nonlethal", "lethal"]), isNonlethal([])], [true, true, false, false]);
    const { constructMayRoll } = await import("../scripts/dependents/construct-limits.mjs");
    const { aroundRadius } = await import("../scripts/vanilla/worn-terrain.mjs");
    check("the adjacent squares, and none further", [aroundRadius(1, 5, 100, 5), aroundRadius(2, 5, 100, 5)], [150, 200]);
    const { concealableBonus } = await import("../scripts/weapons/concealable.mjs");
    check("concealable: +2 to Conceal an Object", [concealableBonus(["action:conceal-an-object"], [["concealable"]]), concealableBonus(["action:hide"], [["concealable"]]), concealableBonus(["action:conceal-an-object"], [["agile"]])], [2, 0, 0]);
    const { offeredFor: offered2 } = await import("../scripts/dependents/index.mjs");
    check("Manifold Modifications' slot offers the initial tier, less what is taken", [offered2("manifold", ["wonder-gears"]).includes("wonder-gears"), offered2("manifold", []).includes("advanced-weaponry"), offered2("manifold", []).length], [false, false, 7]);
    const { lockOnBonus } = await import("../scripts/dependents/lock-on.mjs");
    check("Lock On's bonus", [lockOnBonus(1, 3), lockOnBonus(2, 3), lockOnBonus(2, 4)], [2, 3, 4]);
    const { mayRide } = await import("../scripts/dependents/construct-limits.mjs");
    const CM = await import("../scripts/dependents/construct-modifications.mjs");
    check("construct modifications: traits granted, the attack's options, the rules, the limbs",
        [CM.traitsGranted([{ key: "ItemAlteration", property: "traits", value: "trip" }, { key: "ItemAlteration", property: "traits", value: "two-hand-d8", predicate: ["x"] }, { key: "ItemAlteration", property: "traits", value: "{item|x}" }]),
            CM.attackOptions({ ranged: true, traits: ["propulsive"] }).includes("weapon-innovation:ranged"),
            CM.modificationRules(["antimagic-construction"]).length, CM.modificationRules([]).length,
            CM.constructMayAct({ traits: ["manipulate"] }), CM.constructMayAct({ traits: ["manipulate"], mods: ["manual-dexterity"] }), CM.constructMayAct({ traits: ["manipulate"], granted: true }),
            CM.constructMayHold({ type: "weapon", traits: [] }), CM.constructMayHold({ type: "weapon", traits: ["companion"] }), CM.constructMayHold({ type: "effect" })],
        [["trip"], true, 2, 0, false, true, true, false, true, true]);
    const { constructStatistics: cs2 } = await import("../scripts/dependents/construct-statistics.mjs");
    const turret = cs2({ level: 15, tier: "advanced", modifications: ["projectile-launcher", "turret-configuration", "marvelous-gears", "wonder-gears", "miracle-gears", "advanced-weaponry"], turret: true, miracleSkills: ["arcana", "diplomacy"], language: "draconic", weaponry: { strike: "fist", traits: ["trip"] } });
    check("turret, Miracle Gears and Advanced Weaponry in the construct's statistics",
        [turret.strikes.find((s) => s.slug === "launcher").damage, turret.strikes.find((s) => s.slug === "launcher").range.increment, "arcana" in turret.skills, "diplomacy" in turret.skills, turret.languages, turret.strikes.find((s) => s.slug === "fist").traits.includes("trip")],
        ["2d6", 60, true, true, ["draconic"], true]);
    check("a construct is ridden only by something smaller", [mayRide("med", "med"), mayRide("med", "lg"), mayRide("sm", "med")], [false, true, true]);
    check("a construct may not Coerce, unless it has Miracle Gears", [constructMayRoll(["action:coerce"]), constructMayRoll(["action:demoralize"]), constructMayRoll(["action:coerce"], ["miracle-gears"])], [false, true, true]);
    const { refusesHealing } = await import("../scripts/vanilla/healing-immunity.mjs");
    check("healing refused only to a creature immune to it", [refusesHealing({ amount: -20, immunities: ["healing"] }), refusesHealing({ amount: -20, immunities: [] }), refusesHealing({ amount: 20, immunities: ["healing"] })], [true, false, false]);
    const { isForeign } = await import("../scripts/vanilla/foreign-innovation.mjs");
    const { specializationOf } = await import("../scripts/vanilla/foreign-innovation.mjs");
    check("weapon specialization as pf2e adds it", [specializationOf({ rank: 1, specialization: true }), specializationOf({ rank: 2, specialization: true }), specializationOf({ rank: 3, specialization: true, greater: true }), specializationOf({ rank: 4 })], [0, 2, 6, 0]);
    check("an innovation is foreign only to someone other than its inventor", [isForeign("Actor.a", "Actor.a"), isForeign("Actor.a", "Actor.b"), isForeign(undefined, "Actor.b")], [false, true, false]);
    const { mayOccupy } = await import("../scripts/vanilla/fills-slot.mjs");
    const fillers = [{ id: "mmd", slot: "class-2" }];
    check("a slot filler stays, and its slot is refused to any other feat",
        [mayOccupy({ id: "mmd", location: "class-2", fillers }), mayOccupy({ id: "mmd", location: null, fillers }), mayOccupy({ id: "ff", location: "class-2", fillers }), mayOccupy({ id: "ff", location: "class-4", fillers }), mayOccupy({ id: "ff", location: null, fillers })],
        [true, false, false, true, true]);
    const { halfLevelOption } = await import("../scripts/lib/half-level.mjs");
    check("half the level, rounded down", [halfLevelOption(8), halfLevelOption(7), halfLevelOption(1)], ["self:half-level:4", "self:half-level:3", "self:half-level:0"]);
    const { formulasOwed } = await import("../scripts/vanilla/formula-grant.mjs");
    const gadgets = { count: 3, byRank: { 3: 3, 4: 3 } };
    check("Gadget Specialist owes 3 formulas, 6 at master, 9 at legendary", [formulasOwed(gadgets, 2), formulasOwed(gadgets, 3), formulasOwed(gadgets, 4)], [3, 6, 9]);
    const { repairAmount } = await import("../scripts/riders/repair.mjs");
    check("Haphazard Repair restores as Repair does: 5 + 5 per rank, 10 + 10 on a critical success, nothing otherwise",
        [repairAmount("success", 2), repairAmount("criticalSuccess", 2), repairAmount("failure", 4), repairAmount("criticalFailure", 1)], [15, 30, 0, 0]);
    const { highestWithin } = await import("../scripts/riders/leap.mjs");
    const flight = (a, b) => { const d = [Math.abs(b.x - a.x) / 20, Math.abs(b.y - a.y) / 20, Math.abs((b.elevation ?? 0) - (a.elevation ?? 0)) / 5].sort((p, q) => q - p);
        return 5 * (d[0] + Math.floor(d[1] / 2) + Math.floor(d[2] / 2)); };
    check("Explosive Leap: straight up 30, 15 up after 20 across, nothing 35 away",
        [highestWithin(flight, { x: 0, y: 0 }, { x: 0, y: 0 }, 30), highestWithin(flight, { x: 0, y: 0 }, { x: 80, y: 0 }, 30), highestWithin(flight, { x: 0, y: 0 }, { x: 140, y: 0 }, 30)],
        [30, 20, null]);
    check("Cleanse Affliction counteracts nothing at 2, a disease or poison at 3, a curse too at 4", [counteractKinds(2), counteractKinds(3), counteractKinds(4)], [[], ["disease", "poison"], ["disease", "poison", "curse"]]);
    check("an affliction is this module's, or an effect with the curse, disease or poison trait", [isAffliction({ type: "effect", flags: { [LIB_ID]: { affliction: {} } }, system: { traits: { value: [] } } }), isAffliction({ type: "effect", flags: {}, system: { traits: { value: ["curse"] } } }), isAffliction({ type: "effect", flags: {}, system: { traits: { value: ["fire"] } } })], [true, true, false]);
    const { resumedStart } = await import("../scripts/riders/set-aside.mjs");
    check("an effect set aside for 12 seconds comes back with its start 12 seconds later — its clock stopped", resumedStart(100, 200, 212), 112);
    const sound = { conditions: ["blinded", "sickened"], conditionsAtRank: { 4: ["drained", "slowed"], 6: ["petrified"], 8: ["stunned"] } };
    check("Sound Body's list grows by rank, each heightening as the 4th plus its own", [conditionsAt(sound, 2), conditionsAt(sound, 4), conditionsAt(sound, 6), conditionsAt(sound, 8)],
        [["blinded", "sickened"], ["blinded", "sickened", "drained", "slowed"], ["blinded", "sickened", "drained", "slowed", "petrified"], ["blinded", "sickened", "drained", "slowed", "petrified", "stunned"]]);
    const { nextStage } = await import("../scripts/riders/affliction.mjs");
    const { tallyState } = await import("../scripts/riders/aftermath.mjs");
    const { wouldDie, leavesNothing } = await import("../scripts/riders/sources.mjs");
    const pc = (dying) => ({ type: "character", attributes: { dying: { max: 4 } }, getCondition: () => (dying ? { value: dying } : null) });
    const npc = (hp) => ({ type: "npc", hitPoints: { value: hp } });
    check("a creature would die: a character at its dying maximum, anything else brought to 0", [wouldDie(pc(4), 0), wouldDie(pc(3), 0), wouldDie(npc(0), 12), wouldDie(npc(0), 0), wouldDie(npc(5), 12)], [true, false, true, false, false]);
    check("a death effect, or Disintegrate, leaves nothing to save", [leavesNothing({ system: { traits: { value: ["death"] } } }), leavesNothing({ slug: "disintegrate", system: { traits: { value: [] } } }), leavesNothing({ slug: "fireball", system: { traits: { value: ["fire"] } } })], [true, true, false]);
    check("a cast's tally is read once nobody is left to answer, and knows whether anybody died",
        [tallyState({ awaiting: new Set(["a"]), died: new Set() }), tallyState({ awaiting: new Set(), died: new Set() }), tallyState({ awaiting: new Set(), died: new Set(["b"]) })],
        [{ done: false, died: false }, { done: true, died: false }, { done: true, died: true }]);
    check("a save moves an affliction's stage: two down, one down, one up, two up, cured below 1, capped at the last",
        [nextStage(2, "criticalSuccess", 2), nextStage(2, "success", 2), nextStage(1, "failure", 2), nextStage(1, "criticalFailure", 3), nextStage(2, "criticalFailure", 2)],
        [0, 1, 2, 3, 2]);
    check("an action granted from a cast keeps the cast's rank and DC",
        bakeCast([{ apply: { type: "area-damage", parts: [{ formula: "7d6", perStep: "1d6", type: "acid" }] } }], { steps: 2, dc: 31 }),
        [{ apply: { type: "area-damage", parts: [{ formula: "9d6", type: "acid" }], dc: 31 } }]);
    check("a critical hit worsens the save one degree, never past a critical failure", ["criticalSuccess", "success", "failure", "criticalFailure"].map(worseDegree), ["success", "failure", "criticalFailure", "criticalFailure"]);
    check("a miss keeps only the damage types it still deals",
        [keptInstances([{ type: "slashing", _formula: "1d4[slashing]" }, { type: "electricity", _formula: "1d4[electricity]" }], ["electricity"]), keptInstances([{ type: "slashing", _formula: "1d4[slashing]" }], ["electricity"])],
        ["{1d4[electricity]}", null]);
    const { dieAsHeld, heldWeapons, weaponDamageTypes } = await import("../scripts/riders/weapon.mjs");
    const { actionChoices } = await import("../scripts/vanilla/requires.mjs");
    check("a ray per action: never fewer actions than creatures targeted, never more than three",
        [actionChoices(["1", "2", "3"], 0, true), actionChoices(["1", "2", "3"], 2, true), actionChoices(["1", "2", "3"], 4, true), actionChoices(["3", "1"], 2, false)],
        [[1, 2, 3], [2, 3], [], [1, 3]]);
    check("a versatile weapon deals its own type or the one its trait adds", [weaponDamageTypes({ system: { damage: { damageType: "slashing" }, traits: { value: ["versatile-p"] } } }), weaponDamageTypes({ system: { damage: { damageType: "bludgeoning" }, traits: { value: [] } } })], [["slashing", "piercing"], ["bludgeoning"]]);
    const sword = { system: { damage: { die: "d8" }, traits: { value: ["two-hand-d12"] }, equipped: { carryType: "held", handsHeld: 1 } } };
    check("a two-hand weapon uses its two-hand die only when held in both hands", [dieAsHeld(sword), dieAsHeld({ ...sword, system: { ...sword.system, equipped: { carryType: "held", handsHeld: 2 } } })], ["d8", "d12"]);
    check("only weapons in hand are held", heldWeapons({ itemTypes: { weapon: [sword, { system: { equipped: { carryType: "worn", handsHeld: 0 } } }] } }).length, 1);
    const parts = [{ total: 30, type: "bludgeoning", zone: "centre" }, { total: 48, type: "fire", zone: null }];
    check("a part with a zone reaches only that zone; a part without reaches everyone", [areaParts(parts, { centre: ["a"] }, "a").length, areaParts(parts, { centre: ["a"] }, "b").map((p) => p.type), areaParts(parts, undefined, "a").map((p) => p.type)], [2, ["fire"], ["fire"]]);
    check("several typed totals are one roll of several instances", [typedTotals(parts), typedTotals([parts[1]])], ["{30[bludgeoning],48[fire]}", "48[fire]"]);
    check("areas kept apart: two 20-ft clouds 40 ft apart pass, 35 ft apart don't", [tooClose([{ x: 0, y: 0 }, { x: 800, y: 0 }], 40, 100, 5), tooClose([{ x: 0, y: 0 }, { x: 700, y: 0 }], 40, 100, 5), tooClose([{ x: 0, y: 0 }], 40, 100, 5)], [false, true, false]);
    const { lapses: lapsesTurn } = await import("../scripts/riders/sustain.mjs");
    check("a sustained area lapses on a later turn left unsustained, not in its casting round", [lapsesTurn({ castRound: 1, lastRound: null }, 1), lapsesTurn({ castRound: 1, lastRound: null }, 2), lapsesTurn({ castRound: 1, lastRound: 2 }, 2)], [false, true, false]);
    check("a drifting cloud moves its step away from its caster, onto a grid intersection", [drifted({ x: 1000, y: 500 }, { x: 500, y: 500 }, 200, 100), drifted({ x: 1000, y: 1000 }, { x: 500, y: 500 }, 200, 100), drifted({ x: 500, y: 500 }, { x: 500, y: 500 }, 200, 100)],
        [{ x: 1200, y: 500 }, { x: 1100, y: 1100 }, { x: 500, y: 500 }]);
    check("a flight visits every square on its way, both ends included", [sweptPath({ x: 0, y: 0 }, { x: 200, y: 0 }, 100), sweptPath({ x: 0, y: 0 }, { x: 100, y: 100 }, 100), sweptPath({ x: 5, y: 5 }, { x: 5, y: 5 }, 100)],
        [[{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 }], [{ x: 0, y: 0 }, { x: 100, y: 100 }], [{ x: 5, y: 5 }]]);
    check("a creature shares the flame's space when their squares overlap, not when they touch", [overlaps({ x: 100, y: 0, w: 100, h: 100 }, { x: 100, y: 0 }, 100), overlaps({ x: 200, y: 0, w: 100, h: 100 }, { x: 100, y: 0 }, 100), overlaps({ x: 0, y: 0, w: 200, h: 200 }, { x: 100, y: 100 }, 100)], [true, false, true]);
    check("once per round: burned this round is skipped; out of combat nobody is", [alreadyBurned({ a: 3 }, "a", 3), alreadyBurned({ a: 2 }, "a", 3), alreadyBurned({ a: 3 }, "a", null)], [true, false, false]);
    check("…a circle by its centre, and anything else stays put", [followed({ type: "circle", x: 0, y: 0, radius: 50 }, { x: 10, y: 20 }, { x: 0, y: 0 }), followed({ type: "rectangle", x: 0, y: 0, width: 1 }, { x: 10, y: 20 }, { x: 0, y: 0 })], [{ type: "circle", x: 10, y: 20, radius: 50 }, { type: "rectangle", x: 0, y: 0, width: 1 }]);
    const moved = (id, chain = []) => ({ data: { token: { id: "t" }, movement: { id, chain } } });
    check("one move action is one check, however many events it makes", [firstForMovement("R", moved("m1"), 0), firstForMovement("R", moved("m1"), 1), firstForMovement("R", moved("m2", ["m1"]), 2)], [true, false, false]);
    check("…a new move, another area, or a turn starting each count again", [firstForMovement("R", moved("m3"), 3), firstForMovement("R2", moved("m1"), 4), firstForMovement("R", { data: { token: { id: "t" } } }, 5)], [true, true, true]);
    check("…and a move is forgotten after a minute", firstForMovement("R", moved("m1"), 120_000), true);
    const burst = darknessSource({ x: 3000, y: 1600, width: 800, height: 800 }, 2, 100, 5);
    check("a 20-ft burst of darkness is a 20-ft darkness source at its centre", [burst.x, burst.y, burst.config.negative, burst.config.bright, burst.config.dim], [3400, 2000, true, 20, 20]);
    check("its priority is the cast rank, so light of that rank or lower is put out", [burst.config.priority, darknessSource({ x: 0, y: 0, width: 100, height: 100 }, 5, 100, 5).config.priority], [2, 5]);
    check("a darkness with no rank still puts out ordinary light", darknessSource({ x: 0, y: 0, width: 100, height: 100 }, undefined, 100, 5).config.priority, 0);
}

/* -------------------------------------------------------------------------------------------- */
/*  Targets that form a chain (VS-04)                                                            */
/* -------------------------------------------------------------------------------------------- */

{
    const { chainOrder } = await import("../scripts/targeting/chain.mjs");
    const at = (name, x) => ({ name, x });
    const d = (a, b) => Math.abs(a.x - b.x);
    const names = (order) => order?.map((p) => p.name) ?? null;
    check("picked out of order, the chain is found", names(chainOrder([at("c", 60), at("a", 0), at("b", 30)], d, 30)), ["c", "b", "a"]);
    check("a gap wider than the link breaks it", chainOrder([at("a", 0), at("b", 30), at("c", 65)], d, 30), null);
    check("it starts where the caster can reach", names(chainOrder([at("a", 0), at("b", 30), at("c", 60)], d, 30, (p) => p.x >= 60)), ["c", "b", "a"]);
    check("…and a chain whose only start is out of reach is no chain", chainOrder([at("a", 0), at("b", 30), at("c", 60)], d, 30, (p) => p.x === 30), null);
    check("one target is a chain of one, if it can be reached", [names(chainOrder([at("a", 0)], d, 30)), chainOrder([at("a", 0)], d, 30, () => false)], [["a"], null]);
    check("a branch the path cannot walk is no chain", chainOrder([at("hub", 0), at("l", -30), at("r", 30), at("far", -65)], d, 30), null);
}

/* -------------------------------------------------------------------------------------------- */
/*  A line or cone from the caster (VS-01)                                                       */
/* -------------------------------------------------------------------------------------------- */

{
    const { fromCaster, pinnedToCaster } = await import("../scripts/targeting/place.mjs");
    const token = { center: { x: 1000, y: 1000 }, w: 100, h: 100 };
    const round = (p) => ({ x: Math.round(p.x), y: Math.round(p.y), rotation: Math.round(p.rotation) });
    check("aimed east, it starts on the east edge of the caster's square", round(fromCaster(token, { x: 2000, y: 1000 })), { x: 1050, y: 1000, rotation: 0 });
    check("aimed north, the north edge", round(fromCaster(token, { x: 1000, y: 0 })), { x: 1000, y: 950, rotation: 270 });
    check("aimed on the diagonal, the corner", round(fromCaster(token, { x: 2000, y: 2000 })), { x: 1050, y: 1050, rotation: 45 });
    const large = { center: { x: 1000, y: 1000 }, w: 200, h: 200 };
    check("a Large caster's edge is a square further out", round(fromCaster(large, { x: 0, y: 1000 })), { x: 900, y: 1000, rotation: 180 });
    check("a snapped direction is honoured: due west, from the west edge", round(fromCaster(token, { x: 0, y: 1040 }, 180)), { x: 950, y: 1000, rotation: 180 });
    check("only lines and cones are pinned to the caster", ["line", "cone", "burst", "emanation"].map((type) => pinnedToCaster({ anchor: "caster", area: { type } })), [true, true, false, false]);
    check("…and only when the anchor says so", pinnedToCaster({ anchor: "free", area: { type: "line" } }), false);
}

/* -------------------------------------------------------------------------------------------- */
/*  What the pilot needed from the engine                                                        */
/* -------------------------------------------------------------------------------------------- */

{
    const { applyHeightening } = await import("../scripts/targeting/heightening.mjs");
    const fearAt = (castRank) => applyHeightening({ maxTargets: 1 }, { atRank: { 3: { maxTargets: 4 } } }, { baseRank: 1, castRank }).maxTargets;
    check("Heightened (3rd): Fear targets one creature, then five from rank 3 on", [fearAt(1), fearAt(2), fearAt(3), fearAt(9)], [1, 1, 5, 5]);
    const barrage = (castRank) => applyHeightening({ maxTargets: 3 }, { interval: 2, maxTargets: 3 }, { baseRank: 1, castRank }).maxTargets;
    check("Heightened (+2): Force Barrage's shards grow every other rank", [barrage(1), barrage(2), barrage(3), barrage(5)], [3, 3, 6, 9]);

    const { scaledDamage } = await import("../scripts/targeting/lingering.mjs");
    const storm = { formula: "2", type: "cold", perStep: "1" };
    check("Ice Storm's flat tick grows by a flat 1 per step", [0, 1, 3].map((steps) => scaledDamage(storm, steps).formula), ["2", "3", "5"]);
    check("…and dice still grow as dice", scaledDamage({ formula: "1d6", perStep: "1d6" }, 2).formula, "3d6");

    const wizard = { classDC: { slug: "wizard", dc: { value: 20 } }, spellcasting: [{ statistic: { dc: { value: 24 } } }] };
    const fearSpell = { type: "spell", spellcasting: { statistic: { dc: { value: 23 } } } };
    check("a save with no DC on a spell is against that spell's own DC", RiderExtensions.resolveDC(undefined, { originActor: wizard, item: fearSpell }), 23);
    check("…and on anything else, the class DC as before", RiderExtensions.resolveDC(undefined, { originActor: wizard, item: { type: "feat" } }), 20);
}

{
    // A receipt is what the engine itself created (#6): every place a rider pass creates an item on a
    // creature has to say so, or a reroll will not take it back — and diffing the sheet instead takes back
    // other modules' items too. `inflictPersistent` and `Escape.grant` return what they made; their
    // callers record it.
    const unrecorded = [];
    for (const file of ["apply.mjs", "encasement.mjs"]) {
        const lines = fs.readFileSync(path.join(SCRIPTS, "riders", file), "utf8").split(/\r?\n/);
        lines.forEach((line, i) => {
            // `createEmbeddedDocuments(` with any type on the same line or the next — a call wrapped over lines
            // put "Item" one line down and slipped past a narrower pattern.
            const call = /createEmbeddedDocuments\(/.test(line) && /"Item"/.test(`${line}${lines[i + 1] ?? ""}`);
            if (!call && !/\.increaseCondition\(/.test(line)) return;
            const near = lines.slice(Math.max(0, i - 2), i + 5).join("\n");
            if (!/record\(|context\.created|return created|async function increaseRecorded/.test(near)) unrecorded.push(`${file}:${i + 1}`);
        });
    }
    check("every item a rider pass creates is recorded on its receipt", unrecorded, []);
}

{
    // pf2e's own reroll deletes the save's message and posts another; the first roll's receipt crosses over (#8).
    const { RerollCarry, signatureOf } = await import("../scripts/riders/reroll-carry.mjs");
    const save = (extra = {}, receipts = undefined) => ({
        speaker: { token: "tok1", actor: "act1" },
        flags: {
            pf2e: { context: { type: "saving-throw", origin: { actor: "Actor.caster", item: "Item.fear" }, dc: { value: 34 }, domains: ["will"], outcome: "failure", ...extra } },
            ...(receipts ? { [LIB_ID]: { ridersApplied: receipts } } : {}),
        },
    });
    const receipt = { outcome: "failure", itemIds: ["frightened2"] };
    RerollCarry.clear();
    RerollCarry.keep(save({}, { "save-rolled:a:b:c": receipt }), 1000);

    check("a reroll is the same save: everything pf2e copies but the result", signatureOf(save({ isReroll: true, outcome: "success", options: ["check:reroll"] })), signatureOf(save()));
    check("a fresh save of the same kind takes nothing — only a reroll inherits", RerollCarry.take(save({ outcome: "success" }), "save-rolled:a:b:c", 2000), null);
    check("a save against another DC takes nothing", RerollCarry.take(save({ isReroll: true, dc: { value: 30 } }), "save-rolled:a:b:c", 2000), null);
    check("the reroll takes its first roll's receipt", RerollCarry.take(save({ isReroll: true, outcome: "success" }), "save-rolled:a:b:c", 2000), receipt);
    check("…once: the same receipt cannot be undone twice", RerollCarry.take(save({ isReroll: true }), "save-rolled:a:b:c", 3000), null);
    RerollCarry.keep(save({}, { "save-rolled:a:b:c": receipt }), 10_000);
    check("a receipt waits a minute and no longer", RerollCarry.take(save({ isReroll: true }), "save-rolled:a:b:c", 10_000 + 61_000), null);
    RerollCarry.keep(save({ type: "attack-roll" }, { k: receipt }), 0);
    check("only saves are kept", RerollCarry.take(save({ isReroll: true, type: "attack-roll" }), "k", 1), null);
    RerollCarry.clear();
}

/* -------------------------------------------------------------------------------------------- */
/*  The indicator: what is automated, from where, and what the GM may switch                     */
/* -------------------------------------------------------------------------------------------- */

{
    const { rowsFor, isAutomated, describeRiders } = await import("../scripts/vanilla/describe.mjs");
    {
        // Every key an item may author has a row on the panel: one without a summary threw on render.
        const { AUTHORED_KEYS } = await import("../scripts/lib/config-of.mjs");
        const describeText = fs.readFileSync(path.join(ROOT, "scripts", "vanilla", "describe.mjs"), "utf8");
        const summaries = /const SUMMARIES = \{([\s\S]*?)\n\};/.exec(describeText.replaceAll("\r\n", "\n"))?.[1] ?? "";
        const en = JSON.parse(fs.readFileSync(path.join(ROOT, "lang", "en.json"), "utf8"));
        check("every authored key has a summary and a label on the panel",
            AUTHORED_KEYS.filter((key) => !new RegExp(`^\\s+${key}:`, "m").test(summaries) || !en.ISAACS_AUTOMATION.Indicator.Key[key]), []);
    }
    const { RIDERS_OFF } = await import("../scripts/vanilla/coexistence.mjs");
    Vanilla.setTable({ entries: { slow: { areaTargeting: { maxTargets: 1 }, riders: [{ outcomes: ["failure"], apply: { type: "condition", slug: "slowed", value: 1 } }] } } });
    const spellItem = (slug, flags = {}) => ({ documentName: "Item", slug, flags, system: {} });
    const byKey = (item) => Object.fromEntries(rowsFor(item).map((row) => [row.key, row]));

    check("an item with nothing automated has no mark", isAutomated(spellItem("magic-weapon")), false);
    const slow = byKey(spellItem("slow"));
    check("a table spell shows its area and riders, each from the table", [Object.keys(slow), slow.riders.source], [["areaTargeting", "riders"], "ISAACS_AUTOMATION.Indicator.Source.Table"]);
    check("…and the GM may switch both", [slow.areaTargeting.switchable, slow.riders.switchable], [true, true]);
    check("a rider is described by what it does and when", describeRiders([{ outcomes: ["failure", "criticalFailure"], apply: { type: "condition", slug: "slowed", value: 1 } }]),
        ['ISAACS_AUTOMATION.Indicator.RiderOn {"what":"slowed 1","on":"ISAACS_AUTOMATION.Outcome.failure / ISAACS_AUTOMATION.Outcome.criticalFailure"}']);

    const off = byKey(spellItem("slow", { [LIB_ID]: { riders: false } }));
    check("a key this module switched off shows as off, and can be switched back", [off.riders.applies, off.riders.switchable, off.riders.lines], [false, true, []]);
    const authored = byKey(spellItem("slow", { "a-homebrew": { riders: [{ apply: { type: "prompt" } }] } }));
    check("an item's own authored config is shown but never switchable", [authored.riders.source, authored.riders.switchable], ['ISAACS_AUTOMATION.Indicator.Source.Flags {"module":"a-homebrew"}', false]);
    const theirsOff = byKey(spellItem("slow", { "a-homebrew": { riders: false } }));
    check("…nor is another module's false", theirsOff.riders.switchable, false);

    Vanilla.setRiderDeferral(() => "pf2e-automations");
    const deferred = byKey(spellItem("slow"));
    check("a deferred rider says to whom, and is the setting's to decide", [deferred.riders.source, deferred.riders.applies, deferred.riders.switchable], ['ISAACS_AUTOMATION.Indicator.Source.Deferred {"module":"pf2e-automations"}', false, false]);
    Vanilla.setRiderDeferral(() => RIDERS_OFF);
    check("riders off by the setting say so", byKey(spellItem("slow")).riders.source, "ISAACS_AUTOMATION.Indicator.Source.SettingOff");
    Vanilla.setRiderDeferral(null);
    Vanilla.setTable({ aliases: {}, entries: {} });
}

/* -------------------------------------------------------------------------------------------- */
/*  The contract                                                                                 */
/* -------------------------------------------------------------------------------------------- */

{
    const api = buildApi();
    check("the API names every pipeline", ["castPipeline", "damageBus", "checkPipeline", "actorPreparation", "detectionModes", "rerollPipeline", "conditionGate"].every((k) => api[k]?.stages), true);
    check("the API offers the targeting registries", ["registerPreAim", "registerAimed", "registerAfterAim", "registerOriginResolver", "registerScopePredicate", "registerAreaCount"].every((k) => typeof api.targeting[k] === "function"), true);
    check("the API offers flag scopes, step providers and exemptions", [typeof api.flags.registerFlagScope, typeof api.heightening.registerStepProvider, typeof api.frequencyGuard.exempt], ["function", "function", "function"]);

    // Every `api.<key>` Docs/api.md names is on the object, so the contract cannot promise what is not there.
    const doc = fs.readFileSync(path.join(ROOT, "Docs", "api.md"), "utf8");
    const named = new Set([...doc.matchAll(/`api\.([a-zA-Z]+)/g)].map((m) => m[1]));
    check("every api key Docs/api.md names exists", [...named].filter((k) => !(k in api)).sort(), []);
    check("every registry Docs/api.md lists on riderExtensions exists", [...doc.matchAll(/^\| `(register[A-Za-z]*)\(/gm)].map((m) => m[1]).filter((k) => !(k in api.riderExtensions) && !(k in api.targeting)).sort(), []);
}

/* -------------------------------------------------------------------------------------------- */
/*  The module's shape                                                                           */
/* -------------------------------------------------------------------------------------------- */

const mjsUnder = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? mjsUnder(path.join(dir, e.name)) : e.name.endsWith(".mjs") ? [path.join(dir, e.name)] : []));
const sources = mjsUnder(SCRIPTS).map((file) => ({ file, rel: path.relative(ROOT, file).split(path.sep).join("/"), text: fs.readFileSync(file, "utf8") }));

/**
 * One wrap per method. libWrapper refuses two wrappers on the same method from one package, and the throw
 * once took every feature registered after it down with it. Every wrap goes through `wrap()` with the
 * target as a literal, so they can be counted.
 */
{
    const claims = sources.flatMap(({ rel, text }) => [...text.matchAll(/\bwrap\(\s*["']([^"']+)["']/g)].map((m) => [m[1], rel]));
    const targets = claims.map(([target]) => target);
    check("no method is wrapped twice", targets.filter((t, i) => targets.indexOf(t) !== i), []);
    check("every wrap the module owns is there", [...targets].sort(), [
        "CONFIG.PF2E.Actor.documentClasses.character.prototype.applyDamage",
        "CONFIG.PF2E.Actor.documentClasses.character.prototype.increaseCondition",
        "CONFIG.PF2E.Actor.documentClasses.character.prototype.prepareDerivedData",
        "CONFIG.PF2E.Item.documentClasses.action.prototype.toMessage",
        "CONFIG.PF2E.Item.documentClasses.consumable.prototype.consume",
        "CONFIG.PF2E.Item.documentClasses.feat.prototype.prepareRuleElements",
        "CONFIG.PF2E.Item.documentClasses.spellcastingEntry.prototype.cast",
        "CONFIG.Token.documentClass.prototype._prepareDetectionModes",
        "CONFIG.Token.objectClass.prototype._getMovementCostFunction",
        "game.pf2e.Check.rerollFromMessage",
        "game.pf2e.Check.roll",
        "game.pf2e.rollItemMacro",
    ]);
}

/**
 * Where a `"prototype"` wrap actually lands.
 *
 * The strategy exists for one reason — `ActorPF2e#applyDamage` is declared on the shared base and
 * inherited by every actor type, so a wrapper defined on the one subclass the path names leaves NPCs
 * untouched — and for most of this code's life it did precisely that. The walk stopped at the **first**
 * prototype that owned the method, and pf2e's `CharacterPF2e` declares its own `applyDamage`, so the patch
 * went on the character class alone. **No damage rider in the module had ever fired against an NPC**,
 * which is almost everything an area is aimed at.
 *
 * Nothing here needs Foundry: the bug is a prototype-chain walk, and a three-class chain reproduces it
 * exactly. The second check is the other half — a subclass override must still run, reaching the patched
 * method through `super`.
 */
class WrapBase {
    hit() {
        return "base";
    }
}
class WrapSub extends WrapBase {
    hit() {
        return `sub(${super.hit()})`;
    }
}
class WrapSibling extends WrapBase {}

globalThis.__wrapProbe = { classes: { sub: WrapSub, sibling: WrapSibling } };
const { wrap: wrapMethod } = await import("../scripts/lib/wrap.mjs");
wrapMethod("__wrapProbe.classes.sub.prototype.hit", function (wrapped, ...args) {
    return `wrapped:${wrapped(...args)}`;
}, { feature: "the prototype-walk test", strategy: "prototype" });

check("a prototype wrap lands on the class that declares the method", new WrapSibling().hit(), "wrapped:base");
check("a subclass override still runs, reaching the wrap through super", new WrapSub().hit(), "sub(wrapped:base)");

{
    const escapes = [];
    for (const { file, rel, text } of sources) {
        for (const m of text.matchAll(/(?:from|import\()\s*["']([^"']+\.mjs)(?:\?[^"']*)?["']/g)) {
            const target = path.resolve(path.dirname(file), m[1]);
            if (!target.startsWith(SCRIPTS + path.sep)) escapes.push(`${rel} → ${m[1]}`);
        }
    }
    check("the module imports nothing from outside its own scripts", escapes, []);
}

/** Every key the code and the template ask for exists in the English file, and none of it is unused. */
{
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, "lang", "en.json"), "utf8"));
    const flatten = (obj, prefix = "") => Object.entries(obj).flatMap(([k, v]) => (typeof v === "object" ? flatten(v, `${prefix}${k}.`) : [`${prefix}${k}`]));
    const defined = new Set(flatten(en));
    // A quoted key under any of the file's own top-level groups (`"Aim.Failed"`, `"Banish.Returns"`).
    const groups = Object.keys(en.ISAACS_AUTOMATION).join("|");
    const groupKey = new RegExp(`["'\`]((?:${groups})\\.[A-Z][A-Za-z]*(?:\\.[A-Za-z]+)*)["'\`]`, "g");
    const used = new Set();
    for (const { text } of sources) {
        // Any quoted key, wherever it is chosen — a ternary picks between two, a map names three.
        for (const m of text.matchAll(groupKey)) used.add(`ISAACS_AUTOMATION.${m[1]}`);
        // A key spelled from a value: every key under that prefix is one the value can name.
        for (const [spelled, prefix] of [["Frequency.Per.${per}", "Frequency.Per."], ["Outcome.${outcome}", "Outcome."], ["Indicator.Key.${key}", "Indicator.Key."], ["Dependents.Mod.${slug}", "Dependents.Mod."], ["Dependents.Slot.${slot}", "Dependents.Slot."], ["ConditionCounteract.Degree.${degree}", "ConditionCounteract.Degree."], ["Mortar.Action.${kind}", "Mortar.Action."], ["Mortar.Text.${kind}", "Mortar.Text."], ["MortarMod.${slug}.Name", "MortarMod."], ["MortarMod.Slot.${slot}", "MortarMod.Slot."], ["Reconfigure.${kind}", "Reconfigure."]]) {
            if (text.includes(spelled)) for (const k of defined) if (k.startsWith(`ISAACS_AUTOMATION.${prefix}`)) used.add(k);
        }
    }
    for (const m of fs.readFileSync(path.join(ROOT, "templates", "area-targets.hbs"), "utf8").matchAll(/localize "([^"]+)"/g)) used.add(m[1]);
    // The vanilla table names its words by full key.
    const vanillaDir = path.join(ROOT, "content", "vanilla");
    for (const file of fs.existsSync(vanillaDir) ? fs.readdirSync(vanillaDir) : []) {
        for (const m of fs.readFileSync(path.join(vanillaDir, file), "utf8").matchAll(/"(ISAACS_AUTOMATION\.Vanilla\.[^"]+)"/g)) used.add(m[1]);
    }
    check("every string the module shows is in lang/en.json", [...used].filter((k) => !defined.has(k)).sort(), []);
    check("lang/en.json carries no string nothing shows", [...defined].filter((k) => !used.has(k)).sort(), []);
}

{
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "module.json"), "utf8"));
    check("the manifest's id is the one the code uses", manifest.id, LIB_ID);
    check("the manifest's files exist", [...manifest.esmodules, ...manifest.styles, ...manifest.languages.map((l) => l.path)].filter((p) => !fs.existsSync(path.join(ROOT, p))), []);
}

/**
 * Docs/riders.md is a third copy of two lists the source already holds: the apply-type switch and EVENTS.
 * The homebrew's README drifted to seven of twenty-one types before a check like this caught it.
 */
{
    const doc = fs.readFileSync(path.join(ROOT, "Docs", "riders.md"), "utf8");
    const documentedIn = (heading, nextHeading) => {
        const start = doc.indexOf(heading);
        const names = new Set();
        for (const line of doc.slice(start, doc.indexOf(nextHeading, start)).split("\n")) {
            if (!line.startsWith("|")) continue;
            for (const [, name] of (line.split("|")[1] ?? "").matchAll(/`([a-z-]+)`/g)) names.add(name);
        }
        names.delete("type");
        names.delete("event");
        return names;
    };
    const applySource = fs.readFileSync(path.join(ROOT, "scripts", "riders", "apply.mjs"), "utf8");
    const dataSource = fs.readFileSync(path.join(ROOT, "scripts", "riders", "data.mjs"), "utf8");
    // Anchored to applyOne's switch: other switches in the file have lowercase-hyphen cases of their own.
    const at = applySource.indexOf("async function applyOne(");
    const body = applySource.slice(at, applySource.indexOf("\n}\n", at));
    const dispatched = new Set([...body.matchAll(/^\s*case "([a-z-]+)":/gm)].map((m) => m[1]));
    const eventsBlock = dataSource.slice(dataSource.indexOf("export const EVENTS"));
    const events = new Set([...eventsBlock.slice(0, eventsBlock.indexOf("]")).matchAll(/"([a-z-]+)"/g)].map((m) => m[1]));
    const types = documentedIn("### What a rider can do", "### Areas");
    const documentedEvents = documentedIn("### Events", "### What a rider can do");
    const missing = (a, b) => [...a].filter((x) => !b.has(x)).sort();
    check("Docs/riders.md documents every apply type the dispatcher handles", missing(dispatched, types), []);
    check("Docs/riders.md invents no apply type", missing(types, dispatched), []);
    check("Docs/riders.md documents every event", missing(events, documentedEvents), []);
    check("Docs/riders.md invents no event", missing(documentedEvents, events), []);
}

{
    const { shieldHp, shieldRules, shieldDamage, blowHas } = await import("../scripts/riders/spell-shield.mjs");
    const fire = { raise: true, hp: 40, hpPerStep: 10, immune: ["fire"], halvedAgainst: ["water"] };
    check("a spell shield's Hit Points grow by step: Fire Shield 40, 50 at rank 6", [shieldHp(fire, 0), shieldHp(fire, 1)], [40, 50]);
    const rules = shieldRules(fire, 40);
    check("a raisable spell shield is lowered until pf2e's Raise a Shield effect is on", [rules[0].path, rules[0].value, rules[0].predicate], ["system.attributes.shield.raised", false, [{ not: "self:effect:raise-a-shield" }]]);
    check("…and carries its own Hit Points", rules.slice(1).map((r) => [r.path, r.value]), [["system.attributes.shield.hp.max", 40], ["system.attributes.shield.hp.value", 40]]);
    check("a blocked blow costs the shield what got past its Hardness", shieldDamage({ landed: 8, instances: [{ type: "slashing", total: 18 }], immune: ["fire"] }), 8);
    check("…none of it fire, when it is immune to fire", [shieldDamage({ landed: 8, instances: [{ type: "fire", total: 18 }], immune: ["fire"] }), shieldDamage({ landed: 12, instances: [{ type: "fire", total: 15 }, { type: "slashing", total: 7 }], immune: ["fire"] })], [0, 7]);
    check("a blow has a trait from its item or its roll options", [blowHas({ item: { system: { traits: { value: ["water"] } } } }, ["water"]), blowHas({ rollOptions: new Set(["origin:item:trait:water"]) }, ["water"]), blowHas({ rollOptions: new Set(["item:trait:fire"]) }, ["water"])], [true, true, false]);
}

{
    const { splitDamage, splittable } = await import("../scripts/riders/share-damage.mjs");
    check("shared damage: the target's altered part, the caster the remainder", [splitDamage(15, 7), splitDamage(15, 8), splitDamage(4, 9)], [{ own: 7, rest: 8 }, { own: 8, rest: 7 }, { own: 4, rest: 0 }]);
    const roll = { total: 12, alter: () => null };
    check("only a rolled blow is split — not a final number, healing, or one past IWR", [splittable({ damage: roll }), splittable({ damage: 12 }), splittable({ damage: { total: -5, alter: () => null } }), splittable({ damage: roll, final: true }), splittable({ damage: roll, skipIWR: true })], [true, false, false, false, false]);
}

{
    const { interposed, isStrikeHit } = await import("../scripts/targeting/barrier.mjs");
    check("a tree takes the blow first, up to its Hit Points; the rest goes on", [interposed(7, 10), interposed(15, 10), interposed(4, 0)], [{ taken: 7, left: 0 }, { taken: 10, left: 5 }, { taken: 0, left: 4 }]);
    const strike = { isOfType: (...types) => types.includes("weapon") };
    const roll = { total: 9, alter: () => null };
    check("only a Strike that hit is caught", [isStrikeHit({ item: strike, outcome: "success", damage: roll }), isStrikeHit({ item: strike, outcome: "failure", damage: roll }), isStrikeHit({ item: { isOfType: () => false }, outcome: "success", damage: roll }), isStrikeHit({ item: strike, outcome: "criticalSuccess", damage: 9 })], [true, false, false, false]);
}

{
    const { statusBonusCounts, NUDGE_PREDICATE } = await import("../scripts/riders/nudge.mjs");
    check("a retroactive +1 status bonus counts unless an enabled status bonus is already there", [statusBonusCounts([{ type: "item", modifier: 2, enabled: true }]), statusBonusCounts([{ type: "status", modifier: 1, enabled: true }]), statusBonusCounts([{ type: "status", modifier: 1, enabled: false }]), statusBonusCounts([{ type: "status", modifier: -1, enabled: true }])], [true, false, true, true]);
    check("a nudge applies one point short of success, or of failure — not where a natural 20 or 1 undoes it", NUDGE_PREDICATE, [{ or: [{ and: ["check:total:delta:-1", { not: "check:total:natural:20" }] }, { and: ["check:total:delta:-10", { not: "check:total:natural:1" }] }] }]);
}

{
    const { mostActions } = await import("../scripts/vanilla/requires.mjs");
    check("a spell's most actions, from its casting time", [mostActions({ system: { time: { value: "1 to 3" } } }), mostActions({ system: { time: { value: "2" } } }), mostActions({ system: { time: { value: "reaction" } } })], [3, 2, null]);
}

{
    const { excepted } = await import("../scripts/riders/forbids.mjs");
    const frenzy = { flags: { "isaacs-pf2e-automation": { forbids: ["concentrate"], forbidsExcept: { traits: ["rage"], slugs: ["seek"] } } } };
    check("a form's exceptions: a rage action, Seek — not another concentrate action", [excepted(frenzy, { system: { traits: { value: ["concentrate", "rage"] } } }), excepted(frenzy, { slug: "seek", system: { traits: { value: ["concentrate"] } } }), excepted(frenzy, { slug: "recall-knowledge", system: { traits: { value: ["concentrate"] } } })], [true, true, false]);
    const { bakeCast } = await import("../scripts/riders/origin-action.mjs");
    check("a granted action's save with no DC takes the spell's", bakeCast([{ apply: { type: "save", statistic: "will", dc: "spell" } }, { apply: { type: "save", dc: 30 } }], { dc: 25 }).map((r) => r.apply.dc), [25, 30]);
}

{
    const { canSee, clamped } = await import("../scripts/riders/condition-floor.mjs");
    const has = (...slugs) => ({ hasCondition: (s) => slugs.includes(s) });
    check("a caster sees the creature unless blinded, or it is invisible, undetected or unnoticed", [canSee(has(), has()), canSee(has("blinded"), has()), canSee(has(), has("invisible")), canSee(null, has())], [true, false, false, false]);
    check("a lowered condition is held at its floor", [clamped(0, 1), clamped(1, 1), clamped(2, 1)], [1, 1, 2]);
}

{
    const { freesFrom, holdOption, magicalRank } = await import("../scripts/riders/unfettered.mjs");
    check("an unfettered Escape: any grab, and a magical hold no higher than the spell", [freesFrom(["action:escape"], 4), freesFrom(["action:escape", "escape:magical-rank:4"], 4), freesFrom(["action:escape", "escape:magical-rank:5"], 4), freesFrom(["action:stride"], 4)], [true, true, false, false]);
    check("a hold's Escape names its rank when a spell or something magical holds", [holdOption({ type: "spell", rank: 3, system: { traits: { value: [] } } }), holdOption({ type: "action", system: { traits: { value: ["magical"] }, level: { value: 9 } } }), holdOption({ type: "action", system: { traits: { value: [] } } }), magicalRank(["escape:magical-rank:7"])], ["escape:magical-rank:3", "escape:magical-rank:5", null, 7]);
}

{
    const { counteracts, tethers } = await import("../scripts/riders/tether.mjs");
    check("a tether's counteract: rank +1 on a success, +3 on a critical, −1 on a failure", [counteracts("success", 4, 5), counteracts("success", 4, 6), counteracts("criticalSuccess", 4, 7), counteracts("failure", 4, 3), counteracts("criticalFailure", 4, 1)], [true, false, true, true, false]);
    check("a tether answers teleportation and banishment, not a push", [tethers({ system: { traits: { value: ["teleportation"] } } }, "teleport"), tethers({ system: { traits: { value: ["air"] } } }, "teleport"), tethers(null, "banish")], [true, false, true]);
}

{
    const { forbidsOf } = await import("../scripts/riders/forbids.mjs");
    const L = "isaacs-pf2e-automation";
    const radiating = { sourceId: "pf2e.silence", flags: { [L]: { forbids: ["cast", "auditory"], forbidsExcept: { traits: ["subtle"] } } } };
    const origin = { itemTypes: { effect: [radiating] } };
    const copy = { sourceId: "pf2e.silence", flags: { pf2e: { aura: { origin: "Actor.x", slug: "s" } } } };
    check("an aura's copy forbids what the effect radiating it forbids", [forbidsOf(copy, () => origin)?.forbids, forbidsOf({ sourceId: "other", flags: { pf2e: { aura: { origin: "Actor.x" } } } }, () => origin), forbidsOf(radiating).except], [["cast", "auditory"], null, { traits: ["subtle"] }]);
}

{
    const { summonLevel, eligible } = await import("../scripts/targeting/summon.mjs");
    check("the summon trait's levels by rank", [1, 2, 3, 4, 5, 6, 10].map(summonLevel), [-1, 1, 2, 3, 5, 7, 15]);
    const wolf = { type: "npc", system: { details: { level: { value: 1 } }, traits: { value: ["animal"], rarity: "common" } } };
    check("a summonable creature: an NPC, common, with the traits, at most the level", [eligible(wolf, { traits: ["animal"], maxLevel: 1 }), eligible(wolf, { traits: ["animal"], maxLevel: -1 }), eligible(wolf, { traits: ["fey"], maxLevel: 5 }), eligible({ ...wolf, system: { ...wolf.system, traits: { value: ["animal"], rarity: "uncommon" } } }, { traits: ["animal"], maxLevel: 5 }), eligible({ ...wolf, type: "hazard" }, { traits: [], maxLevel: 5 })], [true, false, false, false, false]);
    check("a summonable creature with one of several traits", [eligible({ ...wolf, system: { ...wolf.system, traits: { value: ["fungus"], rarity: "common" } } }, { anyTraits: ["plant", "fungus"], maxLevel: 5 }), eligible(wolf, { anyTraits: ["plant", "fungus"], maxLevel: 5 })], [true, false]);
}

{
    const { elementFor, retyped } = await import("../scripts/vanilla/sacrifice.mjs");
    check("a cold or water minion makes it cold; another, nothing", [elementFor(["animal", "water"], { cold: "cold", water: "cold" }), elementFor(["animal"], { cold: "cold", water: "cold" })], ["cold", null]);
    const src = { system: { damage: { 0: { formula: "6d6", type: "fire" } }, traits: { value: ["concentrate", "fire", "manipulate"] } } };
    const out = retyped(src, "fire", "cold");
    check("…its fire damage and trait made cold", [out.system.damage[0].type, out.system.traits.value], ["cold", ["concentrate", "cold", "manipulate"]]);
}

{
    const { endingWith } = await import("../scripts/riders/preparations.mjs");
    const L = "isaacs-pf2e-automation";
    const fx = [{ id: 1, flags: { [L]: { untilPreparations: "Actor.a" } } }, { id: 2, flags: { [L]: { untilPreparations: "Actor.b" } } }, { id: 3, flags: {} }];
    check("a caster's rest ends only that caster's until-preparations effects", endingWith(fx, "Actor.a").map((e) => e.id), [1]);
}

{
    const { concealment, revealedSees } = await import("../scripts/riders/reveal.mjs");
    const L = "isaacs-pf2e-automation";
    const actor = (conds, revealed = true) => ({ itemTypes: { effect: revealed ? [{ flags: { [L]: { reveals: true } } }] : [] }, hasCondition: (...c) => c.some((x) => conds.includes(x)) });
    check("the revealed mode sees a revealed creature, and an invisible one through undetected — not one hidden by other means", [revealedSees(actor([])), revealedSees(actor(["invisible", "undetected"])), revealedSees(actor(["undetected"])), revealedSees(actor([], false))], [true, true, false, false]);
    const c = (o) => concealment({ revealed: false, invisible: false, concealed: false, seesInvisibility: false, ...o });
    check("concealment: concealed; invisible to one who sees invisibility; revealed — only its invisibility", [c({ concealed: true }), c({ invisible: true }), c({ invisible: true, seesInvisibility: true }), c({ revealed: true, concealed: true }), c({ revealed: true, invisible: true })], [true, false, true, false, true]);
}

{
    const { pendingAmount, restoredTemp } = await import("../scripts/vanilla/would-take-damage.mjs");
    check("damage about to land: a number, a roll's total, nothing for healing", [pendingAmount({ damage: 12 }), pendingAmount({ damage: { total: 30 } }), pendingAmount({ damage: -5 }), pendingAmount({})], [12, 30, 0, 0]);
    // Negate Damage lends 15 temporary Hit Points: 10 damage on 4 temp leaves 9 (4 + 15 − 10) → back to 4; 30 leaves 0 → 0, as 30 − 15 = 15 eats the 4.
    check("a reduction lent as temporary Hit Points gives back only what it did not absorb", [restoredTemp(4, 9), restoredTemp(4, 0), restoredTemp(0, 5), restoredTemp(4, 2)], [4, 0, 0, 2]);
    const { againstAc } = await import("../scripts/vanilla/attack-dc-swap.mjs");
    check("an attack against AC, by the DC's slug or its statistic's", [againstAc({ slug: "ac" }), againstAc({ statistic: { slug: "ac" } }), againstAc({ slug: "reflex" }), againstAc(null)], [true, true, false, false]);
    const { actOf, isHitWith } = await import("../scripts/economy/attack-ledger.mjs");
    check("a message as an act: an attack roll is a Strike, a use or an action's check an action, a damage roll nothing", [actOf({ type: "attack-roll", itemId: "w", outcome: "success", map: -5 })?.kind, actOf({ isUse: true })?.kind, actOf({ type: "skill-check", options: ["action:trip"] })?.kind, actOf({ type: "damage-roll" })], ["strike", "action", "action", null]);
    check("a hit with the weapon: success or better, with that weapon", [isHitWith({ kind: "strike", item: "w", outcome: "criticalSuccess" }, "w"), isHitWith({ kind: "strike", item: "w", outcome: "failure" }, "w"), isHitWith({ kind: "strike", item: "x", outcome: "success" }, "w"), isHitWith({ kind: "action", item: "w" }, "w")], [true, false, false, false]);
    const { maneuversFor } = await import("../scripts/vanilla/follows-strike.mjs");
    check("the maneuvers a weapon has a trait for", maneuversFor(["trip", "versatile-p", "grapple"], ["grapple", "shove", "trip"]), ["grapple", "trip"]);
    const { tiedTo } = await import("../scripts/riders/journey.mjs");
    const L = "isaacs-pf2e-automation";
    const fx = (actorUuid, slug) => ({ flags: { [L]: { withEffect: { actorUuid, slug } } } });
    check("an effect tied to another creature's effect: only that creature's, only that slug", tiedTo([fx("A", "effect-overdrive"), fx("B", "effect-overdrive"), fx("A", "other"), {}], "A", "effect-overdrive").length, 1);
    const { answersMeet } = await import("../scripts/vanilla/shares-effect.mjs");
    const when = { baseDamage: ["success", "critical-success"] };
    check("an effect's answers meet `when`: success and critical success, not failure", [answersMeet({ baseDamage: "success" }, when), answersMeet({ baseDamage: "critical-success" }, when), answersMeet({ baseDamage: "failure" }, when), answersMeet({}, when)], [true, true, false, false]);
    const { openSuboptions } = await import("../scripts/vanilla/grants-action.mjs");
    const rule = { suboptions: [{ value: "cold", predicate: ["offensive-boost:cold"] }, { value: "fire", predicate: ["offensive-boost:fire"] }, { value: "acid", predicate: ["offensive-boost:acid"] }] };
    const have = new Set(["offensive-boost:cold", "offensive-boost:fire"]);
    check("the suboptions open: those the holder's options allow", openSuboptions(rule, (p) => p.every((o) => have.has(o))).map((s) => s.value), ["cold", "fire"]);
    const { swappable } = await import("../scripts/vanilla/skill-swap.mjs");
    const swapSpec = { actions: ["disable-device", "pick-a-lock"], from: "thievery", to: "crafting" };
    check("a swappable check: the listed action rolled with the skill it replaces", [swappable(new Set(["action:pick-a-lock"]), ["thievery", "skill-check"], swapSpec), swappable(new Set(["action:pick-a-lock"]), ["crafting"], swapSpec), swappable(new Set(["action:steal"]), ["thievery"], swapSpec)], ["pick-a-lock", null, null]);
    const { selectionIn, offers } = await import("../scripts/vanilla/carries-choice.mjs");
    check("a ChoiceSet's answer, and whether it offers a value", [selectionIn([{ key: "ChoiceSet", flag: "variableCore", selection: "cold" }], "variableCore"), selectionIn([], "x"), offers({ choices: [{ value: "cold" }] }, "cold"), offers({ choices: [{ value: "fire" }] }, "cold")], ["cold", null, true, false]);
    const { contingencyMax, fitPrepared } = await import("../scripts/vanilla/contingency.mjs");
    check("contingencies: one, two at legendary Crafting", [contingencyMax({ count: 1, legendary: 2 }, 3), contingencyMax({ count: 1, legendary: 2 }, 4)], [1, 2]);
    check("declared formulas trimmed from the end to fit", fitPrepared([{ uuid: "a", quantity: 1 }, { uuid: "b", quantity: 2 }, { uuid: "c", quantity: 1 }], 2).map((e) => `${e.uuid}${e.quantity}`), ["a1", "b1"]);
    const { compactBulk, constructBulk } = await import("../scripts/vanilla/collapses.mjs");
    check("compact Bulk: one lower, at least light; a construct's by size", [compactBulk(3), compactBulk(1), compactBulk(0.1), constructBulk("sm"), constructBulk("med"), constructBulk("lg")], [2, 0.1, 0.1, 2, 4, 8]);
    const { fits } = await import("../scripts/vanilla/built-in.mjs");
    const toolSpec = { count: 2, maxBulk: 2 };
    check("built-in tools: two, 2 Bulk or less", [fits([1, 1], toolSpec), fits([1, 0.1], toolSpec), fits([2, 1], toolSpec), fits([0.1, 0.1, 0.1], toolSpec)], [true, true, false, false]);
    const { ridesOn } = await import("../scripts/vanilla/mounted.mjs");
    check("an effect says which mount its holder rides", [ridesOn({ slug: "effect-mounted", flags: { [L]: { mountedOn: "M" } } }, "M"), ridesOn({ slug: "effect-mounted", flags: { [L]: { mountedOn: "N" } } }, "M"), ridesOn({ slug: "other" }, "M")], [true, false, false]);
    const { profileOf, profileUpdate, runeFits, profileDamageTypes } = await import("../scripts/vanilla/dual-form.mjs");
    check("a rune fits a configuration by its usage; versatile types count", [runeFits("etched-onto-piercing-or-slashing-melee-weapon", { melee: true, damageTypes: ["bludgeoning"] }), runeFits("etched-onto-piercing-or-slashing-melee-weapon", { melee: true, damageTypes: profileDamageTypes({ damage: { damageType: "bludgeoning" }, traits: ["versatile-p"] }) }), runeFits("etched-onto-a-weapon", {}), runeFits("etched-onto-thrown-weapon", { traits: ["thrown-20"] })], [false, true, true, true]);
    const prof = profileOf({ baseItem: "whip", category: "martial", group: "flail", damage: { die: "d4", damageType: "slashing" }, traits: { value: ["reach"] }, reload: { value: null }, usage: { value: "held-in-one-hand" }, bulk: { value: 1 } }, "Whip", "w.png");
    check("a configuration's Bulk is the greater of the two", [profileUpdate(prof, 2)["system.bulk.value"], profileUpdate(prof, 0.1)["system.bulk.value"], profileUpdate(prof, 0)["system.damage.die"]], [2, 1, "d4"]);
    const { mergedFormula, leapFeet } = await import("../scripts/vanilla/duo-kick.mjs");
    check("two Strikes' damage merged by type into one roll, persistent damage carried as written", mergedFormula([{ type: "bludgeoning", total: 7 }, { type: "fire", total: 3 }, { type: "bludgeoning", total: 9 }, { type: "cold", total: 0, persistent: true, head: "1d6[persistent,cold]" }]), "{16[bludgeoning],3[fire],1d6[persistent,cold]}");
    check("pf2e's Leap: 10 feet, 15 at Speed 30, and an unstable 10 more", [leapFeet(25), leapFeet(30), leapFeet(25, 10)], [10, 15, 20]);
    const { detonatesFor, mineDice, mayLay } = await import("../scripts/vanilla/mines.mjs");
    check("a mine: Small or larger sets it off; 1d4 per two levels; stable needs one left, unstable not", [detonatesFor("tiny"), detonatesFor("sm"), detonatesFor("lg"), mineDice(6), mineDice(7), mineDice(8), mayLay(0, false), mayLay(0, true), mayLay(1, false)], [false, true, true, 3, 3, 4, false, true, true]);
    const { playbackState } = await import("../scripts/vanilla/information.mjs");
    check("a recording: early, ready, then crumbled", [playbackState(10, { readyAt: 20, expiresAt: 30 }), playbackState(20, { readyAt: 20, expiresAt: 30 }), playbackState(31, { readyAt: 20, expiresAt: 30 })], ["early", "ready", "late"]);
    const { entrenchKinds } = await import("../scripts/weapons/entrench.mjs");
    check("entrench: each kind the armor names, only when trained", [entrenchKinds(["bulwark", "entrench-melee", "entrench-ranged"], true), entrenchKinds(["entrench-ranged"], true), entrenchKinds(["entrench-melee"], false)], [["melee", "ranged"], ["ranged"], []]);
    const { resolveActorInjections } = await import("../scripts/vanilla/arms-strike.mjs");
    check("an armed Strike's injections written out, none where nothing is held", resolveActorInjections([{ predicate: ["item:id:{actor|flags.system.innovationId}", "item:id:{actor|flags.x.missing}"] }], { flags: { system: { innovationId: "abc" } } }), [{ predicate: ["item:id:abc", "item:id:none"] }]);
    const { turnAllowed } = await import("../scripts/vanilla/skates.mjs");
    const { stepCost } = await import("../scripts/vanilla/skates.mjs");
    check("a diagonal step costs 5, then 10, by turns", [stepCost(false, 3), stepCost(true, 0), stepCost(true, 1), stepCost(true, 2)], [5, 5, 10, 5]);
    check("a skater turns once, 90 degrees at most", [turnAllowed("n", "e"), turnAllowed("n", "ne"), turnAllowed("n", "se"), turnAllowed("n", "n"), turnAllowed("nw", "ne")], [true, true, false, false, true]);
    const { corpseRefusal, animatedTraits } = await import("../scripts/vanilla/animates-corpse.mjs");
    const gspec = { sizes: ["med", "sm"], traits: ["humanoid"] };
    check("a corpse beside you, Medium or Small, humanoid; the zombie a construct minion", [corpseRefusal({ targets: 1, dead: true, size: "med", traits: ["humanoid"], distance: 5 }, gspec), corpseRefusal({ targets: 1, dead: false, size: "med", traits: ["humanoid"], distance: 5 }, gspec), corpseRefusal({ targets: 1, dead: true, size: "lg", traits: ["humanoid"], distance: 5 }, gspec), corpseRefusal({ targets: 1, dead: true, size: "med", traits: ["humanoid"], distance: 10 }, gspec), animatedTraits(["mindless", "undead", "unholy", "zombie"], { swapTraits: { undead: "construct" }, dropTraits: ["unholy"] })], [null, "Animate.NotCorpse", "Animate.Size", "Animate.NotAdjacent", ["mindless", "construct", "zombie", "minion"]]);
    const { sealOutcome } = await import("../scripts/vanilla/seal.mjs");
    const { toSegment } = await import("../scripts/targeting/clear-space.mjs");
    check("a seal: success passes, failure stops and grants the round, critical failure only stops; a wall's distance", [sealOutcome("success"), sealOutcome("failure"), sealOutcome("criticalFailure"), toSegment({ x: 0, y: 0 }, { x: -10, y: 5 }, { x: 10, y: 5 })], [{ passes: true, immune: true }, { passes: false, immune: true }, { passes: false, immune: false }, 5]);
    const { lifted, pushOffFeet } = await import("../scripts/vanilla/gravity.mjs");
    check("a well lifts 10 feet to its top; Push Off is half the Speed", [lifted(0, 10, 40), lifted(35, 10, 40), pushOffFeet(25), pushOffFeet(30)], [10, 40, 10, 15]);
    const { cushioned } = await import("../scripts/riders/cushion.mjs");
    check("a fall cushioned: the foam takes up to what it reduces and what it has", [cushioned(15, { reduces: 20, hp: 20 }), cushioned(30, { reduces: 20, hp: 20 }), cushioned(30, { reduces: 50, hp: 40 })], [{ damage: 0, took: 15, foamLeft: 5 }, { damage: 10, took: 20, foamLeft: 0 }, { damage: 0, took: 30, foamLeft: 10 }]);
    const { dealsType } = await import("../scripts/targeting/melts.mjs");
    check("an item deals fire: by its damage or its trait", [dealsType({ system: { damage: { a: { type: "fire" } } } }, "fire"), dealsType({ system: { traits: { value: ["fire"] } } }, "fire"), dealsType({ system: { damage: { a: { type: "cold" } } } }, "fire")], [true, true, false]);
    const { takesIt } = await import("../scripts/riders/emanates.mjs");
    const { overlap } = await import("../scripts/riders/emanates.mjs");
    check("sharing a space: overlapping squares, not adjacent ones", [overlap({ x: 0, y: 0, w: 100, h: 100 }, { x: 0, y: 0, w: 100, h: 100 }), overlap({ x: 0, y: 0, w: 100, h: 100 }, { x: 100, y: 0, w: 100, h: 100 })], [true, false]);
    check("an emanation passes over its holder and the immune", [takesIt({ isHolder: true }, "spirit"), takesIt({ immunities: ["spirit"] }, "spirit"), takesIt({ immunities: ["fire"] }, "spirit")], [false, false, true]);
    const { goesAhead } = await import("../scripts/vanilla/asks-first.mjs");
    check("asked first: refused on its answer, and on no answer", [goesAhead(true, "yes"), goesAhead(false, "yes"), goesAhead(true, "no"), goesAhead(null)], [false, true, true, false]);
    const { shaken } = await import("../scripts/riders/wake.mjs");
    check("a sleeper wakes at the Interacts it needs", [shaken({ need: 1, done: 0 }).awake, shaken({ need: 3, done: 0 }), shaken({ need: 3, done: 2 }).awake], [true, { need: 3, done: 1, awake: false }, true]);
    const { stepped, heightAfter } = await import("../scripts/vanilla/placed-object.mjs");
    const { loadAfter } = await import("../scripts/vanilla/placed-object.mjs");
    check("a load in Bulk, Light a tenth", [loadAfter([{ bulk: 1, quantity: 2 }, { bulk: 0.1, quantity: 3 }], { bulk: 1 }), loadAfter([], { bulk: 0.1, quantity: 5 })], [3.3, 0.5]);
    check("a placed object moves along its heading and falls by the round", [stepped({ x: 0, y: 0 }, "e", 5, 100), stepped({ x: 0, y: 0 }, "nw", 30, 100), heightAfter(60, 10, 2.5), heightAfter(15, 10, 3)], [{ x: 100, y: 0 }, { x: -600, y: -600 }, 40, 0]);
    const { jumpReach } = await import("../scripts/riders/leap.mjs");
    check("a High or Long Jump by its degree, a device's feet added", [jumpReach("high", "success", { extra: 30 }), jumpReach("long", "success", { total: 27, speed: 25, extra: 45 }), jumpReach("long", "criticalSuccess", { total: 40, speed: 30 }), jumpReach("high", "failure", { speed: 30 }), jumpReach("high", "criticalFailure").none, jumpReach("long", "criticalFailure").prone], [{ horizontal: 5, vertical: 35, prone: false, none: false }, { horizontal: 70, vertical: 0, prone: false, none: false }, { horizontal: 30, vertical: 0, prone: false, none: false }, { horizontal: 15, vertical: 0, prone: false, none: false }, true, true]);
    const { setupRefusal, absorbed } = await import("../scripts/economy/setup-time.mjs");
    check("attaching: refused in an encounter, and onto a shield that carries something", [setupRefusal({ minutes: 10 }, { inEncounter: true }), setupRefusal({ minutes: 10, bareShield: true }, { shield: { system: { subitems: [{}] } } }), setupRefusal({ minutes: 10, bareShield: true }, { shield: { system: { subitems: [] } } }), setupRefusal(null, { inEncounter: true })], ["SetupTime.InEncounter", "SetupTime.ShieldNotBare", null, null]);
    check("a shield's plating takes the blow first, as far as it lasts", [absorbed(3, 5), absorbed(8, 5), absorbed(0, 5)], [{ absorbed: 3, left: 2 }, { absorbed: 5, left: 0 }, { absorbed: 0, left: 5 }]);
    const { along, remainingFeet } = await import("../scripts/vanilla/bounces.mjs");
    const pt = along({ x: 0, y: 0 }, 90, 100);
    check("a point along a heading; what a line has left after a leg", [Math.round(pt.x), Math.round(pt.y), remainingFeet(1200, 400, 100, 5), remainingFeet(1200, 1160, 100, 5)], [0, 100, 40, 0]);
    const { segmentCrossesRect, holed } = await import("../scripts/dependents/construct-wall.mjs");
    const { crosses } = await import("../scripts/dependents/construct-wall.mjs");
    check("a line through a wall segment, or past it", [crosses({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: -5 }, { x: 5, y: 5 }), crosses({ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 5, y: -5 }, { x: 5, y: 5 })], [true, false]);
    const space = { x: 100, y: 100, w: 100, h: 100 };
    check("a wall through the construct's space, and holed at half its Hit Points", [segmentCrossesRect({ x: 0, y: 150 }, { x: 300, y: 150 }, space), segmentCrossesRect({ x: 0, y: 50 }, { x: 300, y: 50 }, space), segmentCrossesRect({ x: 150, y: 150 }, { x: 150, y: 400 }, space), holed(50, 100), holed(51, 100)], [true, false, true, true, false]);
    const { usagePredicate, runeRules } = await import("../scripts/dependents/runic-keystone.mjs");
    check("a rune's requirement as a predicate", [usagePredicate("etched-onto-slashing-melee-weapon"), usagePredicate("etched-onto-a-weapon")], [["item:melee", "item:damage:type:slashing"], []]);
    check("a rune's rules: an energy die, a resistance, raiment nothing", [runeRules({ slug: "flaming", kind: "weapon", usage: "etched-onto-a-weapon" }, "F")[0].damageType, runeRules({ slug: "energy-resistant", kind: "armor", choice: "cold" }, "E")[0].value, runeRules({ slug: "raiment", kind: "armor" }, "R").length], ["fire", 5, 0]);
    const { runeSlots, runeKey } = await import("../scripts/vanilla/rune-capacity.mjs");
    check("rune slots: potency + 1, at most four; pf2e's rune keys", [runeSlots(1), runeSlots(3), runeKey("flaming"), runeKey("ghost-touch"), runeKey("flaming-greater"), runeKey("energy-resistant-major")], [2, 4, "flaming", "ghostTouch", "greaterFlaming", "majorEnergyResistant"]);
    const { mayHideUnasked, specApplies } = await import("../scripts/vanilla/hiding.mjs");
    check("hides anywhere: Hide alone when it says so, with the armor innovation when it says so", [specApplies({ actions: ["hide"] }, "hide", []), specApplies({ actions: ["hide"] }, "sneak", []), specApplies({ while: "armor-innovation" }, "sneak", []), specApplies({ while: "armor-innovation" }, "sneak", ["armor:granter:armor-innovation"]), specApplies(null, "hide", [])], [true, false, false, true, false]);
    check("Hide unasked: with cover or concealment, or worn and still", [mayHideUnasked({ coverOrConcealment: true }), mayHideUnasked({ anywhere: true, still: true, moved: false }), mayHideUnasked({ anywhere: true, still: true, moved: true }), mayHideUnasked({})], [true, true, false, false]);
    const { aimedAtArmor } = await import("../scripts/vanilla/armor-spell-bonus.mjs");
    check("a spell aimed at the armor: listed, and the armor worn", [aimedAtArmor("heat-metal", ["heat-metal"], true), aimedAtArmor("fireball", ["heat-metal"], true), aimedAtArmor("heat-metal", ["heat-metal"], false)], [true, false, false]);
    const { hamperEnds } = await import("../scripts/weapons/hampering.mjs");
    check("hampering ends: the target moves, the attacker's turn, its next attack, out of reach", [hamperEnds({ targetMoved: true }), hamperEnds({ attackerTurnStart: true }), hamperEnds({ attackedWithWeapon: true }), hamperEnds({ distance: 10, reach: 5 }), hamperEnds({ distance: 5, reach: 5 })], [true, true, true, true, false]);
    const { disarmable } = await import("../scripts/weapons/disarm-outcome.mjs");
    check("what a Disarm reaches: held items, not free-hand weapons", disarmable([{ held: true, traits: ["free-hand"] }, { held: true, traits: [] }, { held: false, traits: [] }]).length, 1);
    const { retrievable } = await import("../scripts/weapons/tethered.mjs");
    check("tethered weapons to pull back: tethered, not in hand", retrievable([{ traits: ["tethered"], carryType: "dropped" }, { traits: ["tethered"], carryType: "held" }, { traits: [], carryType: "dropped" }]).length, 1);
    const { mayParry } = await import("../scripts/weapons/parry.mjs");
    check("Parry: a wielded parry weapon the holder is trained in", [mayParry([{ equipped: true, traits: ["parry"], proficiency: 9 }]), mayParry([{ equipped: true, traits: ["parry"], proficiency: 0 }]), mayParry([{ equipped: false, traits: ["parry"], proficiency: 9 }])], [true, false, false]);
    const { asksLethal } = await import("../scripts/weapons/lethal-choice.mjs");
    check("a nonlethal weapon asks about a lethal attack", [asksLethal(["nonlethal", "finesse"]), asksLethal(["finesse"])], [true, false]);
    const { razingBonus } = await import("../scripts/weapons/razing.mjs");
    check("razing: twice the dice against an object, nothing against a creature", [razingBonus(["razing"], 2, ["target:type:hazard"]), razingBonus(["razing"], 2, ["target:type:npc"]), razingBonus([], 2, ["target:type:hazard"])], [4, 0, 0]);
    const { climbHands } = await import("../scripts/weapons/climbing.mjs");
    check("hands for a Climb: free ones, and those holding a climbing weapon", [climbHands(0, [{ traits: ["climbing"], hands: 1 }, { traits: [], hands: 1 }]), climbHands(1, [{ traits: ["climbing"], hands: 1 }]), climbHands(0, [{ traits: [], hands: 2 }])], [1, 2, 0]);
    const { fatalAimSwitchDown } = await import("../scripts/weapons/fatal-aim.mjs");
    check("fatal aim's switch down is an Interact", [fatalAimSwitchDown(["fatal-aim-d10"], 2, 1), fatalAimSwitchDown(["two-hand-d12"], 2, 1), fatalAimSwitchDown(["fatal-aim-d10"], 1, 2)], [true, false, false]);
    check("the damage bus has an awaited interrupt stage", Array.isArray(DamageBus.stages().interrupt), true);
}

{
    const { orbRadii } = await import("../scripts/targeting/light-orb.mjs");
    const spec = { bright: 20, dim: 40, atRank: { 4: { bright: 60, dim: 120 } } };
    check("an orb's light by rank: 20/40, and 60/120 from 4th", [orbRadii(spec, 1), orbRadii(spec, 3), orbRadii(spec, 4), orbRadii(spec, 9)], [{ bright: 20, dim: 40 }, { bright: 20, dim: 40 }, { bright: 60, dim: 120 }, { bright: 60, dim: 120 }]);
}

{
    const { chargeDice } = await import("../scripts/riders/apply.mjs");
    const beacon = { dice: { 4: "d10", 3: "d8", 2: "d6", 1: "d4" } };
    check("a beacon's dice by the charges left, one per rank", [chargeDice(beacon, 4, 4), chargeDice(beacon, 3, 4), chargeDice(beacon, 1, 6), chargeDice(beacon, 0, 4)], ["4d10", "4d8", "6d4", null]);
}

{
    const { detected } = await import("../scripts/riders/detect-magic.mjs");
    const found = [{ level: 3, illusion: false, friendly: true }, { level: 2, illusion: true }, { level: 5, illusion: true }, { level: 1 }];
    check("detect magic: an illusion only below the spell's rank, known magic left out when chosen", [detected(found, { rank: 3 }).length, detected(found, { rank: 6 }).length, detected(found, { rank: 3, ignore: (m) => m.friendly }).length], [3, 4, 2]);
}

{
    // *Raise Dead*: the cost doubles from rank 7, and the level cap rises two each rank (1.9.0).
    const { raiseCost } = await import("../scripts/vanilla/raise-dead.mjs");
    const vanilla = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "vanilla", "raise-dead.json"), "utf8"));
    const spec = vanilla.raisesDead;
    check("raise dead: level × 200 gp at 6th, doubling each rank to 3,200 at 10th; level 0 counts as 1",
        [6, 7, 8, 9, 10].map((rank) => raiseCost(spec, 5, rank)).concat(raiseCost(spec, 0, 6)), [1000, 2000, 4000, 8000, 16000, 200]);
    const allowed = (rank, level) => testPredicate(vanilla.areaTargeting.predicate, new Set([`item:rank:${rank}`, `target:level:${level}`]));
    check("raise dead: the highest level each rank reaches — 13, 15, 17, 19, 21 — and not one above",
        [6, 7, 8, 9, 10].flatMap((rank, i) => [allowed(rank, 13 + 2 * i), allowed(rank, 14 + 2 * i)]), [true, false, true, false, true, false, true, false, true, false]);
}

{
    const { knifeRank } = await import("../scripts/dependents/ceremonial-knife.mjs");
    check("ceremonial knife: 1st rank to 7th level, 2nd at 8th, 3rd at 10th, 7th at 18th", [1, 7, 8, 9, 10, 18].map((level) => knifeRank({ rank: 1, from: 8, every: 2 }, level)), [1, 1, 2, 2, 3, 7]);
}

{
    const { fitsShape, shapeConfig } = await import("../scripts/economy/spellshape.mjs");
    const split = { trait: "hex", singleTarget: true, harmful: true };
    check("split hex: a harmful single-target hex fits; an area hex, a harmless one or a non-hex does not; a second target",
        [fitsShape(split, { traits: ["hex"], singleTarget: true, harmful: true }), fitsShape(split, { traits: ["hex"], singleTarget: false, harmful: true }),
         fitsShape(split, { traits: ["hex"], singleTarget: true, harmful: false }), fitsShape(split, { traits: [], singleTarget: true, harmful: true }),
         shapeConfig({ maxTargets: 1 }, { extraTargets: 1 }).maxTargets], [true, false, false, false, 2]);
    const { landSwimTop } = await import("../scripts/dependents/familiar-master.mjs");
    const speed = (selector, value) => ({ system: { rules: [{ key: "BaseSpeed", selector, value }] } });
    check("amphibious: the highest land or swim base Speed, 25 at least; fly and a chosen selector read right",
        [landSwimTop([]), landSwimTop([speed("land", 40)]), landSwimTop([speed("fly", 60)]), landSwimTop([speed("swim", 30), speed("land", 20)]),
         landSwimTop([{ flags: { pf2e: { rulesSelections: { speed: "swim" } } }, system: { rules: [{ key: "BaseSpeed", selector: "{item|flags.system.rulesSelections.speed}", value: 45 }] } }])],
        [25, 40, 25, 30, 45]);
    const { continues } = await import("../scripts/vanilla/continued-use.mjs");
    check("vina song: the round right after continues; the same round, two later, another encounter or nothing before do not",
        [continues({ key: "c", round: 3 }, { key: "c", round: 4 }), continues({ key: "c", round: 3 }, { key: "c", round: 3 }),
         continues({ key: "c", round: 3 }, { key: "c", round: 5 }), continues({ key: "c", round: 3 }, { key: "d", round: 4 }), continues(null, { key: "c", round: 1 })],
        [true, false, false, false, false]);
    const { spares } = await import("../scripts/dependents/damage-avoidance.mjs");
    check("damage avoidance: a success or critical success on the chosen save, within a minute; not a failure, another save or later",
        [spares({ statistic: "reflex", outcome: "success", at: 0 }, "reflex", 1000), spares({ statistic: "reflex", outcome: "criticalSuccess", at: 0 }, "reflex", 1000),
         spares({ statistic: "reflex", outcome: "failure", at: 0 }, "reflex", 1000), spares({ statistic: "will", outcome: "success", at: 0 }, "reflex", 1000),
         spares({ statistic: "reflex", outcome: "success", at: 0 }, "reflex", 120000), spares(null, "reflex", 0)],
        [true, true, false, false, false, false]);
    const { accompaniment } = await import("../scripts/dependents/familiar-master.mjs");
    const { takenAnswers } = await import("../scripts/vanilla/rules-patch.mjs");
    check("accompanist: +1 trained, +2 at master, nothing when the familiar cannot act; skilled: the other copies' answers",
        [accompaniment({ bonus: 1, masterBonus: 2 }, { rank: 1, able: true }), accompaniment({ bonus: 1, masterBonus: 2 }, { rank: 3, able: true }),
         accompaniment({ bonus: 1, masterBonus: 2 }, { rank: 4, able: false }),
         takenAnswers([{ flags: { pf2e: { rulesSelections: { skill: "arcana" } } } }, { system: { rules: [{ key: "ChoiceSet", flag: "skill", selection: "nature" }] } }, {}], "skill")],
        [1, 2, 0, ["arcana", "nature"]]);
    const { restorationDice, shareSpace } = await import("../scripts/dependents/familiar-master.mjs");
    check("restorative familiar: half the level in d8s, at least one; a tiny familiar in its master's square shares it, beside it does not",
        [restorationDice(1), restorationDice(9), restorationDice(19), shareSpace({ x: 100, y: 100, width: 1, height: 1 }, { x: 100, y: 100, width: 0.5, height: 0.5 }, 100),
         shareSpace({ x: 100, y: 100, width: 1, height: 1 }, { x: 200, y: 100, width: 0.5, height: 0.5 }, 100)],
        ["1d8", "4d8", "9d8", true, false]);
    const { stillPrepared, covers } = await import("../scripts/dependents/familiar-aid.mjs");
    check("familiar aid: prepared this round or the next; partner in crime covers deception, second opinion a skilled recall knowledge only",
        [stillPrepared({ key: "c", round: 2 }, { key: "c", round: 3 }), stillPrepared({ key: "c", round: 2 }, { key: "c", round: 4 }), stillPrepared(null, { key: "c", round: 1 }),
         covers({ skills: ["deception", "thievery"] }, { skill: "deception" }), covers({ skills: ["deception", "thievery"] }, { skill: "arcana", recallKnowledge: true }),
         covers({ recallKnowledge: true, skilled: true }, { skill: "arcana", recallKnowledge: true, skilled: ["arcana"] }),
         covers({ recallKnowledge: true, skilled: true }, { skill: "nature", recallKnowledge: true, skilled: ["arcana"] }),
         covers({ recallKnowledge: true, skilled: true }, { skill: "arcana", recallKnowledge: false, skilled: ["arcana"] })],
        [true, false, false, true, false, true, false, false]);
    const { kindles } = await import("../scripts/dependents/kindling.mjs");
    check("kindling: a damaging fire spell with no duration; not one with a duration, without fire or without damage",
        [kindles({ traits: ["fire"], damaging: true, duration: "" }), kindles({ traits: ["fire"], damaging: true, duration: "1 minute" }),
         kindles({ traits: ["cold"], damaging: true, duration: "" }), kindles({ traits: ["fire"], damaging: false, duration: "" })],
        [true, false, false, false]);
    const { castWith } = await import("../scripts/economy/cast-this-turn.mjs");
    const { preselected } = await import("../scripts/riders/apply.mjs");
    const armillary = [{ key: "ChoiceSet", flag: "dieSize", choices: [{ value: "d6" }, { value: "d8" }] }];
    const ask = { dieSize: { ifCastThisTurn: ["air", "electricity"], then: "d8", else: "d6" } };
    check("cast this turn: an air spell this turn counts, last turn's or a fire one does not; armillary's die follows it",
        [castWith({ turn: "c:1:0", traits: ["air"] }, "c:1:0", ["air", "electricity"]), castWith({ turn: "c:1:0", traits: ["air"] }, "c:2:0", ["air"]),
         castWith({ turn: "c:1:0", traits: ["fire"] }, "c:1:0", ["air", "electricity"]),
         preselected(armillary, ask, null, {}, { castThisTurn: () => true })[0].selection, preselected(armillary, ask, null, {}, { castThisTurn: () => false })[0].selection],
        [true, false, false, "d8", "d6"]);
    const { potRefusal } = await import("../scripts/dependents/familiar-master.mjs");
    check("pot of tea: no pot, cold after an hour, out of order, or the infusion that is next",
        [potRefusal(null, 1, 0), potRefusal({ at: 0, next: 1, lasts: 60 }, 1, 3601), potRefusal({ at: 0, next: 1, lasts: 60 }, 2, 60), potRefusal({ at: 0, next: 2, lasts: 60 }, 2, 60)],
        ["NoPot", "PotCold", "OutOfOrder", null]);
    const { highestSlot } = await import("../scripts/dependents/familiar-spellcasting.mjs");
    check("familiar spellcasting: the highest slot of any prepared or spontaneous entry, cantrips aside",
        [highestSlot([{ system: { slots: { slot0: { max: 5 }, slot1: { max: 3 }, slot9: { max: 2 } } } }, { system: { slots: { slot10: { max: 1 } } } }]), highestSlot([])], [10, 0]);
    const { deliveryReach } = await import("../scripts/dependents/familiar-delivery.mjs");
    check("spell delivery: a Stride and a touch", [deliveryReach(25), deliveryReach(40)], [30, 45]);
    const { valetMay } = await import("../scripts/dependents/familiar-master.mjs");
    check("valet: a worn light item; not a stowed one, a held one or one heavier than light",
        [valetMay({ system: { equipped: { carryType: "worn" }, bulk: { value: 0.1 } } }), valetMay({ system: { equipped: { carryType: "worn" }, bulk: { value: 0.1 }, containerId: "x" } }),
         valetMay({ system: { equipped: { carryType: "held" }, bulk: { value: 0 } } }), valetMay({ system: { equipped: { carryType: "worn" }, bulk: { value: 1 } } })],
        [true, false, false, false]);
    const { burstRank } = await import("../scripts/dependents/familiar-elements.mjs");
    check("verdant burst: one rank below the highest slot, at least 1", [burstRank([1, 2, 3, 4, 5, 10]), burstRank([1]), burstRank([])], [9, 1, 1]);
    const { distilled } = await import("../scripts/dependents/familiar-carries.mjs");
    check("alchemical gut: splash added to persistent damage, or made persistent of the bomb's type",
        [distilled({ damageType: "fire", persistent: { faces: null, number: 1, type: "fire" } }, 1).persistent.number, distilled({ damageType: "acid", persistent: null }, 2).persistent],
        [2, { faces: null, number: 2, type: "acid" }]);
    const { batteryRank } = await import("../scripts/dependents/familiar.mjs");
    check("spell battery: the rank asked when low enough, else 3 under the highest", [batteryRank(5, 3, 1), batteryRank(5, 3, 2), batteryRank(5, 3, 3), batteryRank(5, 3, null)], [1, 2, 2, 2]);
}

report("Automation tests");
