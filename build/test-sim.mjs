/**
 * Offline checks for the Simulator (`sim/`): the rules core against pf2e's numbers, the engine against closed-form
 * expected values, and Counterfactual credit against the difference it claims to measure.
 */
import { check, report } from "./lib/check.mjs";
import { createKeyedRng, createRng } from "../sim/lib/rng.mjs";
import { summarize } from "../sim/lib/stats.mjs";
import { averageOf, parseFormula, rollFormula } from "../sim/rules/dice.mjs";
import { BASIC_SAVE, degreeDistribution, incapacitation, mapPenalty, ONE_BETTER } from "../sim/rules/degree.mjs";
import { stack } from "../sim/rules/modifiers.mjs";
import { addCondition, addEffect, endOfTurnDecrements, modifiersOn, tickExpiries, valueOf } from "../sim/rules/conditions.mjs";
import { applyIWR, averageDamage, readDamage, rollDamage } from "../sim/rules/damage.mjs";
import { shapley } from "../sim/engine/resolve.mjs";
import { makeCombatant, Telemetry } from "../sim/engine/state.mjs";
import { dealDamage, heal, strike, saveAction, checkAction } from "../sim/engine/actions.mjs";
import { strikeEV, saveEV } from "../sim/engine/ev.mjs";
import { Fight } from "../sim/engine/fight.mjs";
import { planValue } from "../sim/policy/greedy.mjs";
import { pairedDelta, runCell, vorp, vorpTaken } from "../sim/run.mjs";
import { renderCell } from "../sim/report.mjs";
import { runCellParallel } from "../sim/parallel.mjs";
import squadSetup, { fighter as squadFighter } from "./fixtures/sim-squad.mjs";

const near = (a, b, tolerance) => Math.abs(a - b) <= tolerance;
const round = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

/* ------------------------------------------------------------------------------------------------ */
/*  Fixtures: level-5-ish numbers, chosen to be easy to check by hand                               */
/* ------------------------------------------------------------------------------------------------ */

const longsword = { id: "longsword", kind: "strike", attack: 15, damage: "2d8+4", type: "slashing", reach: 5 };
const fighter = (over = {}) => ({
    id: "fighter", side: "party", level: 5, hp: 75, ac: 22, speed: 25, perception: 12,
    saves: { fortitude: 14, reflex: 12, will: 10 }, skills: { athletics: 14, intimidation: 10 },
    actions: [longsword], ...over,
});
const dummy = (over = {}) => ({
    id: "dummy", side: "enemy", level: 5, hp: 100000, ac: 22, speed: 25, perception: 10,
    saves: { fortitude: 12, reflex: 12, will: 12 }, actions: [], ...over,
});

function fightOf(party, enemies, seed = 7, extra = {}) {
    return new Fight({ party: party.map((s) => makeCombatant(s)), enemies, rng: createRng(seed), startDistance: 5, ...extra });
}

/* ------------------------------------------------------------------------------------------------ */
/*  Rules core                                                                                      */
/* ------------------------------------------------------------------------------------------------ */

check("formula: dice and flat parts", parseFormula("2d8+1d4-1"), { dice: [{ n: 2, faces: 8 }, { n: 1, faces: 4 }], flat: -1 });
check("formula: average of 2d8+4", averageOf("2d8+4"), 13);
{
    const rng = createRng(3);
    const rolls = Array.from({ length: 2000 }, () => rollFormula("2d6+1", rng));
    check("formula: 2d6+1 stays within 3..13", [Math.min(...rolls), Math.max(...rolls)], [3, 13]);
}
check("degrees: +10 against DC 20", degreeDistribution(10, 20).map((p) => round(p)), [0.05, 0.4, 0.5, 0.05]);
check("degrees: +20 against DC 20 — a natural 1 is only a failure", degreeDistribution(20, 20).map((p) => round(p)), [0, 0.05, 0.4, 0.55]);
check("MAP: 0, −5, −10, still −10", [0, 1, 2, 3].map((n) => mapPenalty(n)), [0, -5, -10, -10]);
check("MAP: agile 0, −4, −8", [0, 1, 2].map((n) => mapPenalty(n, true)), [0, -4, -8]);
check("incapacitation: a 3rd-rank spell against a 10th-level target saves one step better", incapacitation(6, 10, "target"), ONE_BETTER);
check("incapacitation: no protection at or below the effect's level", incapacitation(6, 6, "target"), null);
check("basic save: double, full, half, none", BASIC_SAVE, [2, 1, 0.5, 0]);

const mod = (value, type, source = null) => ({ value, type, source, domains: ["all"] });
check("stacking: the better of two status bonuses", stack([mod(1, "status"), mod(2, "status")]).total, 2);
check("stacking: status and circumstance both count", stack([mod(1, "status"), mod(2, "circumstance")]).total, 3);
check("stacking: the worse of two status penalties", stack([mod(-1, "status"), mod(-2, "status")]).total, -2);
check("stacking: a bonus and a penalty of one type both count", stack([mod(2, "circumstance"), mod(-2, "circumstance")]).total, 0);
check("stacking: untyped penalties add up", stack([mod(-1, "untyped"), mod(-1, "untyped")]).total, -2);

{
    const c = makeCombatant(fighter());
    addCondition(c, { slug: "frightened", value: 2, source: "bard" });
    addCondition(c, { slug: "frightened", value: 1, source: "other" });
    check("condition: a lower value changes nothing", [valueOf(c, "frightened"), c.conditions.get("frightened").source], [2, "bard"]);
    check("condition: frightened is a status penalty to everything, from its source",
        modifiersOn(c).map((m) => [m.value, m.type, m.source]), [[-2, "status", "bard"]]);
    endOfTurnDecrements(c);
    check("condition: frightened falls by one at the end of the turn", valueOf(c, "frightened"), 1);
    addEffect(c, { slug: "raise-shield", modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }], expiry: { of: c.id, phase: "start", turns: 1 } }, c.id);
    tickExpiries(c, c.id, "end");
    check("effect: survives the end of the turn", c.effects.length, 1);
    tickExpiries(c, c.id, "start");
    check("effect: gone at the start of the next", c.effects.length, 0);
}

{
    const fixed = { die: (f) => f };
    const rolled = rollDamage([{ formula: "1d8+4", type: "piercing" }], fixed, ["deadly-d10"]);
    check("damage: a hit is the roll", readDamage(rolled, { multiplier: 1 }).now.get("piercing"), 12);
    check("damage: a crit doubles, then adds deadly", readDamage(rolled, { multiplier: 2, strikeCrit: true }).now.get("piercing"), 34);
    const fatal = rollDamage([{ formula: "1d8+4", type: "slashing" }], fixed, ["fatal-d12"]);
    check("damage: fatal crits roll d12s and add one after doubling", readDamage(fatal, { multiplier: 2, strikeCrit: true }).now.get("slashing"), 2 * (12 + 4) + 12);
    const avg = averageDamage([{ formula: "2d6", type: "fire" }]);
    check("damage: a basic success halves, rounding down", readDamage({ ...avg, normal: [{ type: "fire", value: 7 }] }, { multiplier: 0.5 }).now.get("fire"), 3);
    check("IWR: resistance, then weakness only if damage remains",
        [applyIWR(new Map([["fire", 10]]), { resistances: { fire: 5 } }).total, applyIWR(new Map([["fire", 3]]), { resistances: { fire: 5 }, weaknesses: { fire: 5 } }).total,
         applyIWR(new Map([["cold", 4]]), { weaknesses: { cold: 5 } }).total, applyIWR(new Map([["poison", 9]]), { immunities: ["poison"] }).total],
        [5, 0, 9, 0]);
    // The data keys resistances and weaknesses by category (physical, energy, all-damage) and by a trait or material the damage carries.
    check("IWR: a category resistance and a tagged weakness",
        [applyIWR(new Map([["slashing", 10]]), { resistances: { physical: 5 } }).total, applyIWR(new Map([["fire", 10]]), { resistances: { "all-damage": 3 } }).total,
         applyIWR(new Map([["spirit", 10]]), { weaknesses: { holy: 5 }, tags: ["holy"] }).total, applyIWR(new Map([["spirit", 10]]), { weaknesses: { holy: 5 } }).total,
         applyIWR(new Map([["fire", 10]]), { immunities: ["mental"], tags: ["mental"] }).total],
        [5, 7, 15, 10, 0]);
    check("IWR: a weakness to a trait applies once to a blow of two types",
        applyIWR(new Map([["slashing", 10], ["spirit", 5]]), { weaknesses: { holy: 5 }, tags: ["holy"] }).total, 20);
    check("IWR: a resistance an exception gets past",
        [applyIWR(new Map([["slashing", 10]]), { resistances: { physical: 5 }, exceptions: { physical: ["silver"] }, tags: ["silver"] }).total,
         applyIWR(new Map([["slashing", 10]]), { resistances: { physical: 5 }, exceptions: { physical: ["silver"] } }).total,
         applyIWR(new Map([["bludgeoning", 10]]), { resistances: { physical: 5 }, exceptions: { physical: ["bludgeoning"] } }).total],
        [10, 5, 10]);
}

{
    const additive = (coalition) => coalition.length * 10;
    const phi = shapley(["a", "b"], additive);
    check("Shapley: two equal helpers split evenly", [phi.get("a"), phi.get("b")], [10, 10]);
    const swallowed = (coalition) => (coalition.includes("b") ? 20 : coalition.includes("a") ? 10 : 0);
    const s = shapley(["a", "b"], swallowed);
    check("Shapley: a +1 under a better +2 earns half its solo worth", [s.get("a"), s.get("b")], [5, 15]);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Engine against closed form                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function meanStrikeDamage(fight, actor, target, action, n, attacksMade = 0) {
    let total = 0;
    for (let i = 0; i < n; i++) {
        const before = target.hp;
        strike(fight, actor, { action, targets: [target] }, { attacksMade, reaction: true });
        total += before - target.hp;
        target.hp = target.maxHp;
    }
    return total / n;
}

{
    const fight = fightOf([fighter()], [dummy()], 11);
    const [f, d] = fight.combatants;
    const ev = strikeEV(fight, f, longsword, d, { attacksMade: 0, uncapped: true });
    const sim = meanStrikeDamage(fight, f, d, longsword, 200000);
    check(`closed form: one Strike's simulated mean matches its expected value (${sim.toFixed(3)} vs ${ev.toFixed(3)})`, near(sim, ev, ev * 0.01), true);
    check("closed form: +15 vs AC 22, 2d8+4 — 11.7 expected", round(ev, 2), 11.7);
    const ev3 = strikeEV(fight, f, longsword, d, { attacksMade: 2, uncapped: true });
    const sim3 = meanStrikeDamage(fight, f, d, longsword, 100000, 2);
    check(`closed form: the third Strike at −10 (${sim3.toFixed(3)} vs ${ev3.toFixed(3)})`, near(sim3, ev3, ev3 * 0.02), true);
}

{
    const fireball = { id: "fireball", kind: "save", dc: 22, save: "reflex", basic: true, damage: "6d6", type: "fire", area: { type: "burst", size: 20 }, cost: 2 };
    const fight = fightOf([fighter({ spellDC: 22, actions: [fireball] })], [dummy()], 13);
    const [f, d] = fight.combatants;
    const { ev } = saveEV(fight, f, fireball, d, { uncapped: true });
    let total = 0;
    const n = 100000;
    for (let i = 0; i < n; i++) {
        saveAction(fight, f, { action: fireball, targets: [d] });
        total += d.maxHp - d.hp;
        d.hp = d.maxHp;
    }
    check(`closed form: a basic Reflex save's simulated mean matches (${(total / n).toFixed(3)} vs ${ev.toFixed(3)})`, near(total / n, ev, ev * 0.01), true);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Counterfactual credit                                                                            */
/* ------------------------------------------------------------------------------------------------ */

{
    const fight = fightOf([fighter(), fighter({ id: "bard", actions: [] })], [dummy()], 17);
    const [f, bard, d] = fight.combatants;
    addEffect(f, { slug: "anthem", modifiers: [{ domains: ["attack", "damage"], value: 1, type: "status" }] }, bard.id);
    const withAnthem = strikeEV(fight, f, longsword, d, { attacksMade: 0, uncapped: true });
    f.effects = [];
    const without = strikeEV(fight, f, longsword, d, { attacksMade: 0, uncapped: true });
    addEffect(f, { slug: "anthem", modifiers: [{ domains: ["attack", "damage"], value: 1, type: "status" }] }, bard.id);
    const n = 100000;
    meanStrikeDamage(fight, f, d, longsword, n);
    const credited = fight.telemetry.seat("bard").contributed / n;
    check(`credit: the anthem's contribution matches the expected difference (${credited.toFixed(3)} vs ${(withAnthem - without).toFixed(3)})`,
        near(credited, withAnthem - without, 0.05), true);
    check("credit: the fighter's own damage is not the bard's", fight.telemetry.seat("fighter").contributed, 0);
}

{
    const fight = fightOf([fighter(), fighter({ id: "ally" })], [dummy()], 19);
    const [f, ally, d] = fight.combatants;
    // On the grid: the fighter north of the dummy, the ally south of it — opposite sides.
    d.position = { x: 0, y: 5 };
    f.position = { x: 0, y: 0 };
    ally.position = { x: 0, y: 10 };
    const flanked = strikeEV(fight, f, longsword, d, { attacksMade: 0, uncapped: true });
    ally.position = { x: 100, y: 100 };
    const alone = strikeEV(fight, f, longsword, d, { attacksMade: 0, uncapped: true });
    ally.position = { x: 0, y: 10 };
    check("flanking: a second melee ally makes the target off-guard", flanked > alone, true);
    const n = 100000;
    meanStrikeDamage(fight, f, d, longsword, n);
    check(`flanking: the partner is credited the difference (${(fight.telemetry.seat("ally").contributed / n).toFixed(3)} vs ${(flanked - alone).toFixed(3)})`,
        near(fight.telemetry.seat("ally").contributed / n, flanked - alone, 0.05), true);
}

{
    const sneak = { ...longsword, id: "rapier", extra: [{ formula: "2d6", type: "slashing", when: "off-guard" }] };
    const fight = fightOf([fighter({ id: "rogue", actions: [sneak] }), fighter({ id: "ally" })], [dummy()], 23);
    const [rogue, ally, d] = fight.combatants;
    d.position = { x: 0, y: 5 };
    rogue.position = { x: 0, y: 0 };
    ally.position = { x: 0, y: 10 };
    const flanked = strikeEV(fight, rogue, sneak, d, { attacksMade: 0, uncapped: true });
    ally.position = { x: 100, y: 100 };
    const alone = strikeEV(fight, rogue, sneak, d, { attacksMade: 0, uncapped: true });
    ally.position = { x: 0, y: 10 };
    const n = 100000;
    meanStrikeDamage(fight, rogue, d, sneak, n);
    check(`precision: the flanker is credited the sneak attack it enabled (${(fight.telemetry.seat("ally").contributed / n).toFixed(3)} vs ${(flanked - alone).toFixed(3)})`,
        near(fight.telemetry.seat("ally").contributed / n, flanked - alone, 0.08), true);
}

{
    const fight = fightOf([fighter({ shield: { ac: 2, hardness: 5 }, reactions: ["shield-block"] })], [dummy({ actions: [longsword] })], 29);
    const [f, d] = fight.combatants;
    addEffect(f, { slug: "raise-shield", shieldRaised: true, modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }] }, f.id);
    const n = 50000;
    for (let i = 0; i < n; i++) {
        f.reactionUsed = true;
        strike(fight, d, { action: longsword, targets: [f] }, { attacksMade: 0, reaction: true });
        f.hp = f.maxHp;
        f.conditions.clear();
    }
    const withShield = strikeEV(fight, d, longsword, f, { attacksMade: 0, uncapped: true });
    f.effects = [];
    const bare = strikeEV(fight, d, longsword, f, { attacksMade: 0, uncapped: true });
    check(`mitigation: a raised shield is credited the damage it prevented (${(fight.telemetry.seat("fighter").mitigated / n).toFixed(3)} vs ${(bare - withShield).toFixed(3)})`,
        near(fight.telemetry.seat("fighter").mitigated / n, bare - withShield, 0.05), true);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Shadow turns, dying, persistent damage                                                           */
/* ------------------------------------------------------------------------------------------------ */

{
    const brute = dummy({ id: "brute", hp: 200, actions: [longsword] });
    const fight = fightOf([fighter({ hp: 100000 }), fighter({ id: "caster", hp: 100000, actions: [] })], [brute], 31);
    const [f, caster, b] = fight.combatants;
    const three = planValue(fight, b, 3);
    const two = planValue(fight, b, 2);
    addCondition(b, { slug: "slowed", value: 1, source: caster.id });
    fight.loseActions(b);
    check("shadow turn: slowed 1 leaves two actions", b.actionsLeft, 2);
    check("shadow turn: the slower is credited one action, priced at the third Strike", [fight.telemetry.seat("caster").actionsDenied, round(fight.telemetry.seat("caster").denialValue)], [1, round(three - two)]);
    check("shadow turn: the lost third Strike is worth something", three - two > 0, true);
}

{
    const fight = fightOf([fighter()], [dummy({ actions: [longsword] })], 37);
    const [f, d] = fight.combatants;
    dealDamage(fight, { actor: d, target: f, byType: new Map([["slashing", 80]]) });
    check("dying: 0 Hit Points is unconscious, prone and dying 1", [f.hp, f.conditions.has("unconscious"), f.conditions.has("prone"), valueOf(f, "dying")], [0, true, true, 1]);
    check("dying: overkill is not effective damage", fight.telemetry.seat("enemies").effectiveDamage, 75);
    heal(fight, d, f, 10);
    check("dying: healing wakes them, wounded 1", [f.hp, f.conditions.has("unconscious"), valueOf(f, "dying"), valueOf(f, "wounded")], [10, false, 0, 1]);
    dealDamage(fight, { actor: d, target: f, byType: new Map([["slashing", 50]]), crit: true });
    check("dying: a crit with wounded 1 is dying 3", valueOf(f, "dying"), 3);
}

{
    const fight = fightOf([fighter()], [dummy({ hp: 1000 })], 41);
    const [, d] = fight.combatants;
    d.persistent.push({ formula: "5", type: "fire", source: "fighter" });
    let turns = 0;
    while (d.persistent.length && turns < 1000) { fight.persistentDamage(d); turns++; }
    check("persistent: damage each turn, credited to its source", fight.telemetry.seat("fighter").effectiveDamage, 5 * turns);
    check("persistent: a DC 15 flat check eventually ends it", d.persistent.length, 0);
}

{
    const trip = { id: "trip", kind: "check", skill: "athletics", against: "reflex", reach: 5, traits: ["attack"],
        effects: { success: [{ type: "condition", slug: "prone" }], criticalSuccess: [{ type: "condition", slug: "prone" }], criticalFailure: [{ type: "condition", slug: "prone", self: true }] } };
    const fight = fightOf([fighter({ actions: [longsword, trip] })], [dummy({ actions: [longsword] })], 43);
    const [f, d] = fight.combatants;
    let prone = 0;
    for (let i = 0; i < 2000; i++) {
        f.attacksMade = 0;
        checkAction(fight, f, { action: trip, targets: [d] });
        if (d.conditions.has("prone")) prone++;
        d.conditions.clear();
        f.conditions.clear();
    }
    check(`trip: +14 against Reflex DC 22 succeeds about 65% of the time (${prone / 20}%)`, near(prone / 2000, 0.65, 0.03), true);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Plugins and policy overrides                                                                     */
/* ------------------------------------------------------------------------------------------------ */

{
    // A plugin that turns every natural 1 into a 20 — the shape of a homebrew die-rewriting feature.
    const seen = new Set();
    const lucky = { id: "lucky", on: {
        rollRolled: ({ rolled, roller, owner }) => { if (roller === owner && rolled.die === 1) rolled.die = 20; },
        turnStart: () => seen.add("turnStart"),
        encounterEnd: () => seen.add("encounterEnd"),
    } };
    const fight = fightOf([fighter({ plugins: [lucky] })], [dummy()], 47);
    const [f, d] = fight.combatants;
    let ones = 0;
    fight.emit = ((emit) => (name, payload) => { if (name === "rollJudged" && payload.die === 1) ones++; return emit.call(fight, name, payload); })(fight.emit);
    for (let i = 0; i < 500; i++) strike(fight, f, { action: longsword, targets: [d] }, { attacksMade: 0, reaction: true });
    check("plugin: a rollRolled handler rewrites the die before it is judged", ones, 0);
    const day = fightOf([fighter({ plugins: [lucky] })], [dummy({ hp: 30 })], 53);
    day.run();
    check("plugin: turn and encounter events fire", [...seen].sort(), ["encounterEnd", "turnStart"]);
}

{
    const trip = { id: "trip", kind: "check", skill: "athletics", against: "reflex", reach: 5, traits: ["attack"],
        effects: { success: [{ type: "condition", slug: "prone" }], criticalSuccess: [{ type: "condition", slug: "prone" }] } };
    const tripper = fighter({ actions: [longsword, trip], policy: { score: (cand) => (cand.action.id === "trip" ? 1000 : undefined) } });
    const fight = fightOf([tripper], [dummy({ actions: [longsword] })], 59);
    const [f] = fight.combatants;
    f.actionsLeft = 3;
    check("policy: a spec's score override decides the action", (await import("../sim/policy/greedy.mjs")).choose(fight, f)?.action.id, "trip");
}

/* ------------------------------------------------------------------------------------------------ */
/*  A whole cell                                                                                     */
/* ------------------------------------------------------------------------------------------------ */

const { party, squad } = await squadSetup();

{
    const a = runCell({ party, cell: squad, trials: 200, seed: 5 });
    const b = runCell({ party, cell: squad, trials: 200, seed: 5 });
    check("cell: the same seed gives the same result", JSON.stringify(a.kpis) === JSON.stringify(b.kpis), true);
    check("cell: rounds to clear are sensible", a.kpis.ttk.mean > 1 && a.kpis.ttk.mean < 10, true);
    check("cell: attrition is a share", a.kpis.attrition.mean > 0 && a.kpis.attrition.mean < 1, true);
    check("cell: every seat reports", Object.keys(a.seats).sort(), ["champion", "cleric", "enemies", "fighter", "seat4"]);
    check("cell: the anthem bard contributes", a.seats.seat4.contributed.mean > 0, true);
    check("cell: the champion's shield mitigates", a.seats.champion.mitigated.mean > 0, true);
    const plain = runCell({ party: [...party.slice(0, 3), squadFighter({ id: "seat4", hp: 60 })], cell: squad, trials: 200, seed: 5 });
    const v = vorp(a, plain);
    check("VORP: a finite score", Number.isFinite(v.score), true);
    {
        // Two parties that take the same damage: one is healed in time, so it never gets as deep.
        const of = (peak) => ({ kpis: { ttk: { mean: 4 }, attrition: { mean: 0.6 }, peak: { mean: peak }, failure: 0.2 } });
        check("VORP: healing in time counts, and the score of the first four Bands does not see it", [round(vorp(of(0.3), of(0.6)).score), round(vorpTaken(of(0.3), of(0.6)).score)], [10, 0]);
    }
    check("report: renders the KPIs and every seat", /Rounds to clear/.test(renderCell(a, { vorp: v })) && /\| champion \|/.test(renderCell(a)), true);

    // Paired days (#334): the same Build twice is the same day by day; a better one gains what its score gains.
    const throws = (f) => { try { f(); return false; } catch { return true; } };
    const paired = { ...squad, paired: true };
    const over = (who, cell = paired, trials = 400) => runCell({ party: who, cell, trials, seed: 5 });
    const p1 = over(party);
    const p2 = over([...party.slice(0, 3), { ...party[3], ac: party[3].ac + 1 }]);
    const rounds = p1.kpis.ttk.mean;
    const same = pairedDelta(over(party), p1, rounds);
    const gain = pairedDelta(p2, p1, rounds);
    check("paired days: a Build against itself differs by nothing", [same.delta, same.se, same.n], [0, 0, 400]);
    check("paired days: the gain is the difference of the two scores", near(gain.delta, vorp(p2, p1).score, 1e-9), true);
    check("paired days: an ordinary run keeps no days", "days" in a, false);
    check("paired days: another length, another fight or an ordinary run is refused", [over(party, paired, 200), runCell({ party, cell: { ...paired, name: "other" }, trials: 400, seed: 5 }), a].map((x) => throws(() => pairedDelta(x, p1, rounds))), [true, true, true]);

    // Keyed dice (lib/rng.mjs): a turn's dice are its own, whatever was rolled before it; a turn begun again rolls anew.
    const dice = (rng, n = 5) => Array.from({ length: n }, () => rng.die(20));
    const turns = (spare) => {
        const rng = createKeyedRng(5, 3);
        rng.at(1, 1, 10, 1);
        dice(rng, spare);
        rng.at(1, 1, 11, 1);
        return dice(rng);
    };
    check("keyed dice: extra rolls in one turn leave the next turn's alone", turns(7), turns(0));
    const d = createKeyedRng(5, 3);
    const after = (n) => { d.at(1, 2, 10, 1); for (let x = 0; x < n; x++) d.die(8); return dice(d); };
    check("keyed dice: damage dice leave the d20s alone", after(6), after(0));
    const others = (spare) => { d.at(1, 3, 10, 1); for (let x = 0; x < spare; x++) d.d20(0); return Array.from({ length: 5 }, () => d.d20(1)); };
    check("keyed dice: a creature's extra rolls leave the others' alone", others(6), others(0));
    const monsters = (who) => {
        const met = [];
        runCell({ party: who, cell: { ...paired, make: (rng) => { const all = squad.make(); const n = 1 + Math.floor(rng.next() * 4); met.push(n); return all.slice(0, n); } }, trials: 40, seed: 5 });
        return met;
    };
    check("keyed dice: both runs meet the same monsters", monsters([...party.slice(0, 3), { ...party[3], hp: 200 }]).slice(0, 60), monsters([...party.slice(0, 3), { ...party[3], hp: 190 }]).slice(0, 60));
    const f = new Fight({ party: party.map((x) => makeCombatant(x)), enemies: squad.make(), rng: createKeyedRng(5, 3), startDistance: 30 });
    const begin = () => { f.rekey(1, 10); return dice(f.rng); };
    check("keyed dice: a turn taken again after a rewind rolls anew", JSON.stringify(begin()) === JSON.stringify(begin()), false);
}

{
    // Removals (#335), over hand-made rows: two cells at 5th and one at 10th, two days each.
    const { readRemovals, renderRemovals, verdictOf } = await import("../sim/removal.mjs");
    const row = (level, cell, subclass, peak, features = {}) => ({
        level, cell, subclass, vorp: { tempo: 0.5, score: 10 },
        test: { cell: `${cell} @ ${level}`, trials: 2, kpis: { ttk: { mean: 2 } }, features: { seat4: Object.fromEntries(Object.entries(features).map(([f, credit]) => [f, { credit }])) },
            days: { ttk: [2, 2], peak, failed: [0, 0], tpk: [0, 0] } },
    });
    // 3 points of deficit are one of VORP: a loss of 6 and 6 at 5th, 0 at 10th.
    const rows = [
        row(5, "boss", "x~base", [0.2, 0.2], { Roar: 9, Strike: 2 }), row(5, "boss", "x~roar", [0.38, 0.38], { Strike: 10 }),
        row(5, "squad", "x~base", [0.2, 0.2], { Roar: 9, Strike: 2 }), row(5, "squad", "x~roar", [0.32, 0.44], { Strike: 10 }),
        row(10, "boss", "x~base", [0.2, 0.2], { Strike: 2 }), row(10, "boss", "x~roar", [0.2, 0.2], { Strike: 10 }),
    ];
    const throws = (f) => { try { f(); return false; } catch { return true; } };
    const [r] = readRemovals({ rows });
    check("removal: the loss is base minus cut", round(r.loss), 4);
    check("removal: cells weigh the same in the average", [round(r.byLevel[5].loss), round(r.byLevel[10].loss), round(r.byCell.boss.loss)], [6, 0, 3]);
    // The one uneven cell: 4 and 8 points, a deviation of 2 over two days.
    check("removal: the margin is 1.96 standard errors", near(r.margin, (1.96 * (2 / Math.sqrt(2))) / 3, 1e-9), true);
    check("removal: what took its place is named", [r.instead[0].feature, round(r.instead[0].gain)], ["Strike", 8]);
    check("removal: under half a point is not called zero", [verdictOf(0.3, 0.1), verdictOf(0.9, 1.2)], ["too small to measure", "too small to measure"]);
    check("removal: a clear loss, or a clear gain, is measured", [verdictOf(3, 0.5), verdictOf(-3, 0.5)], ["measured", "measured"]);
    check("removal: a run without its base is refused", throws(() => readRemovals({ rows: rows.filter((x) => x.subclass !== "x~base") })), true);
    const text = renderRemovals({ meta: { name: "X" }, removals: [r], levels: [5, 10], cells: ["boss", "squad"], trials: 2 });
    const idle = readRemovals({ rows: [...rows, ...rows.filter((x) => x.subclass === "x~base").map((x) => ({ ...x, subclass: "x~nothing" }))] });
    check("removal: one that never changed a day is called out", /Not one day was different without: nothing\./.test(renderRemovals({ meta: {}, removals: idle, levels: [5, 10], cells: ["boss", "squad"], trials: 2 })), true);
    check("removal: a level with nothing to lose reads —", /\| roar \| \*\*4\.0\*\* \| ±0\.9 \| 6\.0 \| — \| Strike \+8\.0 \|/.test(text), true);
}

{
    const fixture = new URL("./fixtures/sim-squad.mjs", import.meta.url);
    const one = await runCellParallel({ module: fixture, trials: 600, seed: 3, workers: 1 });
    const three = await runCellParallel({ module: fixture, trials: 600, seed: 3, workers: 3 });
    check("parallel: the result does not depend on the number of workers", JSON.stringify(one) === JSON.stringify(three), true);
    check("parallel: every trial is counted", one.trials, 600);
    const days = async (workers) => (await runCellParallel({ module: fixture, args: { paired: true }, trials: 600, seed: 3, workers })).days;
    check("paired days: the worker count changes nothing", JSON.stringify(await days(1)) === JSON.stringify(await days(3)), true);

    // The speed target (10,000 fights in seconds) is measured on demand, not on every run: SIM_TIMING=1 npm run test:sim
    if (process.env.SIM_TIMING) {
        const started = Date.now();
        await runCellParallel({ module: fixture, args: { fights: 1 }, trials: 10000, seed: 9 });
        console.log(`  timing: 10,000 squad fights over worker threads in ${((Date.now() - started) / 1000).toFixed(1)} s`);
    }
}

/* ------------------------------------------------------------------------------------------------ */
/*  Phase 2a: the Paizo snapshot, the chassis, synthetic enemies, the matrix                         */
/* ------------------------------------------------------------------------------------------------ */

{
    const { classData, saveAdjustmentsAt, spell } = await import("../sim/classes/paizo.mjs");
    const f = classData("fighter").ranks;
    check("snapshot: a fighter's chosen weapon is master at 5 and legendary at 13", f.chosenWeapon, { 5: 3, 13: 4 });
    check("snapshot: Armor Mastery reaches a fighter ({ not: class:barbarian })", f.heavy[17], 3);
    check("snapshot: … and not a barbarian", classData("barbarian").ranks.heavy, { 1: 0 });
    check("snapshot: a champion is legendary in heavy armor at 17", classData("champion").ranks.heavy[17], 4);
    check("snapshot: a barbarian's Juggernaut turns a Fortitude success into a critical success", saveAdjustmentsAt("barbarian", 7).fortitude, { success: "to-critical-success" });
    const fireball = spell("fireball", { rank: 5, dc: 25 });
    check("extractor: fireball at rank 5 is a 10d6 basic Reflex save in a 20-foot burst",
        [fireball.kind, fireball.damage[0].formula, fireball.save, fireball.basic, fireball.area], ["save", "10d6", "reflex", true, { type: "burst", size: 20 }]);
    check("extractor: heal is cast for its healing, with the two-action bonus the spec adds", spell("heal", { rank: 3, cost: 2, bonus: 24 }).formula, "3d8+24");
    const { spellAction } = await import("../sim/extract.mjs");
    const SPELLS = (await import("../sim/data/paizo-spells.json", { with: { type: "json" } })).default.spells;
    const slow = spellAction(SPELLS.slow, { rank: 3, dc: 20 });
    check("extractor: what it cannot read is unmodelled, never valued at zero", [slow.action, slow.unmodelled.length > 0], [null, true]);
}

{
    const fighterSpec = await import("../sim/classes/fighter.mjs");
    const pick = (l) => { const s = fighterSpec.build(l); return [s.hp, s.ac, s.actions[0].attack, s.actions[0].damage]; };
    check("chassis: fighter 1 — 20 HP, AC 19, +9, 1d12+4", pick(1), [20, 19, 9, "1d12+4"]);
    check("chassis: fighter 5 — master greatsword +16, striking", pick(5), [73, 24, 16, "2d12+4"]);
    check("chassis: fighter 20 — legendary +38, major striking, greater specialization", pick(20), [308, 45, 38, "4d12+15"]);
    const pa = fighterSpec.build(5).actions.find((a) => a.id === "power-attack");
    check("Power Attack: two actions, an extra die, two attacks for MAP", [pa.cost, pa.damage, pa.attacksCounted], [2, "3d12+4", 2]);
}

{
    const { enemy, cellFor, MATRIX } = await import("../sim/enemies.mjs");
    const s = enemy("soldier", 5);
    check("enemies: a level-5 soldier is GM Core's high column", [s.hp, s.ac, s.saves.fortitude, s.actions[0].attack, s.actions[0].damage], [94, 22, 15, 15, "2d8+7"]);
    const b = enemy("brute", 5);
    check("enemies: a brute has low AC and extreme damage, and a two-action sweep", [b.ac, b.actions[0].damage, b.actions[1].cost], [19, "2d12+7", 2]);
    const severe = cellFor(MATRIX.find((m) => m.id === "boss-severe"), 5);
    check("matrix: a Severe cell is one fight on a three-fight budget", [severe.fights, severe.budgetFights, severe.make().length], [1, 3, 1]);
    check("matrix: a level-1 swarm is clamped to level −1", cellFor(MATRIX.find((m) => m.id === "swarm-moderate"), 1).clamped, true);
}

{
    const champion = await import("../sim/classes/champion.mjs");
    const fight = fightOf([champion.build(5, { subclass: "redemption" }), fighter({ id: "ally" })], [dummy({ actions: [longsword] })], 61);
    const [c, ally, d] = fight.combatants;
    dealDamage(fight, { actor: d, target: ally, byType: new Map([["slashing", 30]]) });
    check("Glimpse of Redemption: an ally's damage less 2 + level, the attacker enfeebled 2", [ally.maxHp - ally.hp, valueOf(d, "enfeebled"), fight.telemetry.seat("champion").mitigated], [23, 2, 7]);
}

{
    const juggernaut = fightOf([fighter({ saveAdjustments: { fortitude: { success: "to-critical-success" } } })], [dummy()], 67);
    const [f, d] = juggernaut.combatants;
    const poison = { id: "p", kind: "save", dc: 20, save: "fortitude", basic: true, damage: "4d6", type: "poison" };
    const { saveEV: ev } = await import("../sim/engine/ev.mjs");
    const plain = fightOf([fighter()], [dummy()], 67);
    check("save adjustments: Juggernaut takes less from a basic Fortitude save",
        ev(juggernaut, d, poison, f, { uncapped: true }).ev < ev(plain, plain.combatants[1], poison, plain.combatants[0], { uncapped: true }).ev, true);
}

{
    const { runBuild } = await import("../sim/matrix.mjs");
    const rows = await runBuild({ seatModule: String(new URL("../sim/classes/fighter.mjs", import.meta.url)), levels: [5], cells: ["squad-moderate"], trials: 100, workers: 2 });
    check("matrix: a Build's row carries both runs and a finite VORP", [rows.length, rows[0].test.trials, rows[0].baseline.trials, Number.isFinite(rows[0].vorp.score)], [1, 100, 100, true]);
}

{
    // Phase 3: riders read out of an item, feature credit, a class read out of content, the family report.
    const { ridersToEffects, spellAction, extractClass, predicateHolds } = await import("../sim/extract.mjs");
    const stun = [
        { apply: { slug: "stunned", type: "condition", value: 1 }, outcomes: ["failure"] },
        { apply: { slug: "stunned", type: "condition", value: 2 }, outcomes: ["criticalFailure"] },
        { apply: { type: "persistent-damage", formula: "1d4", perStep: "1d4", perStepInterval: 2, damageType: "fire" }, outcomes: ["failure"] },
        { apply: { slug: "prone", type: "condition" }, outcomes: ["criticalFailure"], predicate: ["feature:refined-release"] },
        { apply: { type: "reaction" }, event: "damage-received" },
    ];
    const plain = ridersToEffects(stun, { rank: 5, baseRank: 1 });
    check("riders: a condition on each failing degree", [plain.byDegree.failure[0].slug, plain.byDegree.failure[0].value, plain.byDegree.criticalFailure[0].value], ["stunned", 1, 2]);
    check("riders: persistent damage heightens by its own interval (rank 5 from 1, every 2 ranks)", plain.byDegree.failure[1].formula, "3d4");
    check("riders: a predicate the options do not meet leaves the rider out", plain.byDegree.criticalFailure.length, 1);
    check("riders: a rider on another event is unmodelled", plain.unmodelled, ["rider on damage-received (reaction)"]);
    check("riders: the options a predicate asks for bring it in", ridersToEffects(stun, { rank: 1, options: new Set(["feature:refined-release"]) }).byDegree.criticalFailure.length, 2);
    check("predicates: a negated term", [predicateHolds([{ not: "x" }], new Set()), predicateHolds([{ not: "x" }], new Set(["x"]))], [true, false]);

    const technique = {
        name: "Test Technique", system: { slug: "test-technique", level: { value: 1 }, traits: { value: ["focus"] }, time: { value: "2" }, range: { value: "" },
            area: { type: "emanation", value: 15 }, defense: { save: { basic: true, statistic: "reflex" } },
            damage: { 0: { formula: "2d6", type: "fire", kinds: ["damage"] } }, heightening: { type: "interval", interval: 1, damage: { 0: "1d6" } } },
        flags: { "some-module": { riders: stun.slice(0, 2), areaTargeting: { alternateArea: [{ area: { type: "emanation", value: 20 }, predicate: ["feature:refined-release"] }] } } },
    };
    const sealed = spellAction(technique, { rank: 3, dc: 20 }).action;
    const refined = spellAction(technique, { rank: 3, dc: 20, options: new Set(["feature:refined-release"]) }).action;
    check("extractor: a technique's damage heightens and its riders become effects", [sealed.damage[0].formula, sealed.area.size, sealed.effects.failure[0].slug], ["4d6", 15, "stunned"]);
    check("extractor: an alternate area under its predicate", refined.area.size, 20);
    const binding = { name: "Binding", system: { slug: "binding", level: { value: 1 }, traits: { value: ["focus"] }, time: { value: "1" }, range: { value: "30 feet" },
        defense: { save: { basic: false, statistic: "reflex" } }, damage: {} }, flags: { m: { riders: [{ apply: { slug: "immobilized", type: "condition" }, outcomes: ["failure", "criticalFailure"] }] } } };
    const bound = spellAction(binding, { rank: 1, dc: 20 }).action;
    check("extractor: a save with only riders is a save that imposes them", [bound?.kind, bound?.effects.failure[0].slug, bound?.damage.length], ["save", "immobilized", 0]);

    const cls = { system: { slug: "tester", hp: 10, keyAbility: { value: ["str"] }, attacks: { simple: 1, martial: 1, unarmed: 1, advanced: 0 }, defenses: { light: 1, unarmored: 1 },
        savingThrows: { fortitude: 2, reflex: 2, will: 1 }, perception: 1,
        items: { a: { level: 5, name: "Expertise", uuid: "x.Expertise" }, b: { level: 11, name: "Juggernaut", uuid: "Compendium.pf2e.classfeatures.Item.Juggernaut" } } } };
    const { classFromContent } = await import("../sim/classes/paizo.mjs");
    const data = classFromContent(cls, (entry) => (entry.name === "Expertise" ? { name: "Expertise", system: { subfeatures: { proficiencies: { martial: { rank: 2 }, simple: { rank: 2 } } }, rules: [] } } : null));
    check("content class: a feature's proficiencies and pf2e's Juggernaut from the snapshot", [data.ranks.martial[5], data.ranks.fortitude[11], data.saveAdjustments[0]?.feature], [2, 3, "Juggernaut"]);
    check("content class: extractClass takes the lookup it is given", extractClass("tester", cls, () => null).features.filter((f) => f.missing).length, 2);

    const credit = fightOf([fighter()], [dummy()], 5);
    const [cf, cd] = credit.combatants;
    for (let i = 0; i < 20; i++) strike(credit, cf, { action: longsword, targets: [cd] }, { attacksMade: 0 });
    const ledger = credit.telemetry.features.get(cf.seat);
    check("feature credit: a Strike's damage is filed under its action", Math.round(ledger.get("longsword").effectiveDamage), Math.round(credit.telemetry.seat(cf.seat).effectiveDamage));

    const riderStrike = { ...longsword, id: "rider-strike", attack: 100, effects: { criticalSuccess: [{ type: "save", save: "fortitude", dc: 1000, effects: { criticalFailure: [{ type: "condition", slug: "frightened", value: 1 }] } }] } };
    const rf = fightOf([fighter()], [dummy()], 9);
    strike(rf, rf.combatants[0], { action: riderStrike, targets: [rf.combatants[1]] }, { attacksMade: 0 });
    check("rider save: a critical hit's further save, failed by its DC, lands its condition", rf.combatants[1].conditions.get("frightened")?.feature, "rider-strike");

    const { coverageShare, spreadOf } = await import("../sim/family.mjs");
    check("coverage: whole 1, partly ½, not at all 0", coverageShare({ modelled: ["a", "b"], unmodelled: [{ item: "b" }, { item: "c" }] }), 0.5);
    const row = (subclass, score) => ({ subclass, vorp: { score } });
    check("sibling spread: the gap and its two ends", spreadOf([row("x", 3), row("y", -1), row("z", 1)]), { spread: 4, top: "x", bottom: "y", high: 3, low: -1 });
}

{
    // The grid (#154): flanking is where creatures stand, as pf2e reads it.
    const { flankers } = await import("../sim/engine/actions.mjs");
    const G = await import("../sim/engine/grid.mjs");
    const at = (x, y, size) => ({ spec: { size }, position: { x, y } });
    check("grid: 5 feet to a neighbour, diagonals alternate 5 and 10, a large creature measured from its nearest square",
        [G.distance(at(0, 0), at(5, 0)), G.distance(at(0, 0), at(5, 5)), G.distance(at(0, 0), at(10, 10)), G.distance(at(0, 0), at(15, 15)), G.distance(at(0, 0), at(10, 0, "lg"))],
        [5, 5, 15, 20, 10]);
    check("grid: reach 10 reaches two squares diagonally, reach 5 only one", [G.inReach(at(0, 0), at(10, 10), 10), G.inReach(at(0, 0), at(10, 10), 5), G.inReach(at(0, 0), at(5, 5), 5)], [true, false, true]);
    const foe = at(5, 5);
    check("grid: opposite sides and opposite corners flank; two on one side do not",
        [G.flanks(at(0, 5), at(10, 5), foe), G.flanks(at(5, 0), at(5, 10), foe), G.flanks(at(0, 0), at(10, 10), foe), G.flanks(at(0, 5), at(0, 10), foe), G.flanks(at(0, 0), at(10, 5), foe)],
        [true, true, true, false, false]);
    // A 10-foot burst is the 4-by-4 block of squares around its intersection, its corners cut off.
    check("grid: a 10-foot burst catches the squares around its intersection, not its corners or past them",
        [G.inArea({ type: "burst", point: { x: 0, y: 0 }, size: 10 }, at(0, 0)), G.inArea({ type: "burst", point: { x: 0, y: 0 }, size: 10 }, at(5, 0)), G.inArea({ type: "burst", point: { x: 0, y: 0 }, size: 10 }, at(-10, -5)), G.inArea({ type: "burst", point: { x: 0, y: 0 }, size: 10 }, at(5, 5)), G.inArea({ type: "burst", point: { x: 0, y: 0 }, size: 10 }, at(-10, -10)), G.inArea({ type: "burst", point: { x: 0, y: 0 }, size: 10 }, at(15, 0))],
        [true, true, true, false, false, false]);
    const caster = at(0, 0);
    check("grid: a 15-foot cone reaches ahead of its caster, not behind; a line only along its path",
        [G.inArea({ type: "cone", from: caster, toward: { x: 2.5, y: 50 }, size: 15 }, at(0, 15)), G.inArea({ type: "cone", from: caster, toward: { x: 2.5, y: 50 }, size: 15 }, at(0, -10)),
            G.inArea({ type: "line", from: caster, toward: { x: 2.5, y: 100 }, size: 60 }, at(0, 50)), G.inArea({ type: "line", from: caster, toward: { x: 2.5, y: 100 }, size: 60 }, at(15, 30))],
        [true, false, true, false]);
    const f = fightOf([fighter({ id: "a" }), fighter({ id: "b" })], [dummy()], 11);
    f.round = 3;
    const [a, b, d] = f.combatants;
    d.position = { x: 0, y: 30 };
    a.position = { x: 0, y: 25 };
    b.position = { x: 0, y: 35 };
    check("flanking: two allies on opposite sides of a foe flank it", flankers(f, a, d).length, 1);
    b.position = { x: 5, y: 25 };
    check("flanking: two allies side by side do not", flankers(f, a, d).length, 0);
    b.position = { x: 0, y: 15 };
    G.moveToward(f, b, d, 30, 5);
    check("grid: a Stride toward a foe an ally already holds ends on the far side, flanking", flankers(f, a, d).length, 1);
    b.position = { x: 0, y: 35 };
    check("flanking: the same pair agrees within a round, whichever of them asks", flankers(f, a, d).length, flankers(f, b, d).length);
    // Ten feet of reach takes in two squares diagonally, though they count as 15 feet away (#377).
    {
        const { candidates: options } = await import("../sim/policy/greedy.mjs");
        const long = (spec) => ({ ...spec, actions: spec.actions.map((x) => (x.kind === "strike" && !(x.range > 0) ? { ...x, reach: 10 } : x)) });
        const g = fightOf([long(fighter({ id: "a" })), fighter({ id: "b" })], [dummy()], 11);
        g.round = 3;
        for (const c of g.combatants) c.actionsLeft = 3;
        const [p, q, t] = g.combatants;
        t.position = { x: 0, y: 30 };
        p.position = { x: 10, y: 20 };
        q.position = { x: 60, y: 0 };
        const said = options(g, p);
        check("reach: from two squares diagonally it may Strike, and does not Stride closer", [said.some((x) => x.action.kind === "strike"), said.some((x) => x.approach)], [true, false]);
        p.spec = fighter({ id: "a" });
        const short = options(g, p);
        check("reach: five feet of it may not, and closes", [short.some((x) => x.action.kind === "strike" && !(x.action.range > 0)), short.some((x) => x.approach)], [false, true]);
        p.spec = long(fighter({ id: "a" }));
        p.position = { x: 0, y: 20 };
        q.position = { x: 20, y: 20 };
        G.moveToward(g, q, t, 30, 5);
        check("flanking: an ally who reaches the foe from 10 feet is one to flank with", flankers(g, q, t).length, 1);
    }
}

{
    // Phase 3 support: the day's fights left, Reactive Strike with a Strike the policy allows, a rider save's multiplier.
    const { ridersToEffects } = await import("../sim/extract.mjs");
    const splash = ridersToEffects([{ apply: { type: "save", statistic: "reflex", basic: true, riders: [{ apply: { type: "damage", formula: "4d6", damageType: "spirit", multiplier: 0.5 } }] }, area: { type: "burst", value: 5 }, outcomes: ["success"] }], { rank: 1 });
    check("rider save: the nested damage keeps its multiplier", [splash.byDegree.success[0].damage[0].formula, splash.byDegree.success[0].damageMultiplier], ["4d6", 0.5]);
    check("riders: a predicate it cannot decide is reported, not dropped unseen",
        ridersToEffects([{ apply: { type: "condition", slug: "doomed" }, outcomes: ["failure"], predicate: [{ gte: ["x", 3] }] }], { rank: 1 }).unmodelled.length, 1);
    const { runDay } = await import("../sim/engine/day.mjs");
    const seen = [];
    runDay({ party: [fighter()], encounters: [() => [dummy({ hp: 1 })], () => [dummy({ hp: 1 })], () => [dummy({ hp: 1 })]], rng: createRng(3),
        plugins: [{ on: { encounterStart: ({ fight }) => seen.push(fight.fightsLeft) } }] });
    check("day: each fight knows how many are left, itself included", seen, [3, 2, 1]);
    const sealed = { ...longsword, id: "sealed", attack: 100 };
    const held = { ...longsword, id: "held", attack: 100, damage: "1" };
    const f = fightOf([fighter()], [dummy({ actions: [sealed, held], reactions: ["reactive-strike"], policy: { score: (c) => (c.action.id === "sealed" ? 0 : undefined) } })], 4);
    const { offerReactiveStrikes } = await import("../sim/engine/actions.mjs");
    const before = f.combatants[0].hp;
    offerReactiveStrikes(f, f.combatants[0], "move");
    check("Reactive Strike: made with a Strike the reactor's policy allows", before - f.combatants[0].hp <= 2, true);
}

{
    // Ordering checks against Paizo's own classes: if these fail, the engine has stopped measuring what pf2e does.
    const { runBuild } = await import("../sim/matrix.mjs");
    const seat = (id) => String(new URL(`../sim/classes/${id}.mjs`, import.meta.url));
    const dpr = async (id, cell, subclass) => (await runBuild({ seatModule: seat(id), ...(subclass ? { subclass } : {}), levels: [5], cells: [cell], trials: 200, workers: 4 }))[0].test.seats.seat4.effectiveDamage.mean;
    const [fighterBoss, bardBoss] = [await dpr("fighter", "boss-moderate"), await dpr("bard", "boss-moderate")];
    check(`ordering: single-target, a fighter out-damages a bard (${fighterBoss.toFixed(1)} vs ${bardBoss.toFixed(1)})`, fighterBoss > bardBoss, true);
    const [wizardSwarm, fighterSwarm] = [await dpr("wizard", "swarm-moderate", "battle-magic"), await dpr("fighter", "swarm-moderate")];
    check(`ordering: against a swarm, a blaster wizard out-clears a fighter (${wizardSwarm.toFixed(1)} vs ${fighterSwarm.toFixed(1)})`, wizardSwarm > fighterSwarm, true);
}

{
    // Expansion 1 (#128): the feat compiler, the Catalogue, Swaps' levels, the run cache, companions.
    const { compileItem, applyCompiled, decide, evaluate, playable } = await import("../sim/compile.mjs");
    const ctx = { level: 10, attr: { str: 4, dex: 3 }, options: new Set(["class:fighter"]) };
    check("compiler: a formula over the actor", [evaluate("@actor.level", ctx), evaluate("ternary(gte(@actor.level,17),3,ternary(gte(@actor.level,9),2,1))", ctx), evaluate("@weapon.system.damage.dice", ctx)], [10, 2, null]);
    check("compiler: predicates three ways", [decide(["class:fighter"], ctx.options), decide(["class:rogue"], ctx.options), decide(["target:condition:off-guard"], ctx.options), decide([{ gte: ["self:level", 9] }], ctx.options, 10)], [true, false, null, true]);
    const shield = { name: "Shield Wall", actionType: "passive", rules: [{ key: "FlatModifier", selector: "ac", value: 1, type: "circumstance" }, { key: "Note", selector: "ac", text: "x" }] };
    const sc = compileItem(shield, ctx);
    check("compiler: a flat AC bonus compiles whole; a Note is inert", [sc.status, sc.standing[0].domains, sc.standing[0].value], ["compiled", ["ac"], 1]);
    const stance = compileItem({ name: "Stance Bonus", actionType: "passive", rules: [{ key: "FlatModifier", selector: "strike-damage", value: 2, predicate: ["self:effect:mountain-stance"] }] }, ctx);
    check("compiler: a modifier under a self-effect holds while that effect does", stance.standing[0].requiresEffect, "mountain-stance");
    const dice = compileItem({ name: "Extra Dice", actionType: "passive", rules: [{ key: "DamageDice", selector: "strike-damage", diceNumber: 1, dieSize: "d6", damageType: "fire" }] }, ctx);
    const strikeSpec = { actions: [{ id: "sword", kind: "strike", attack: 10, damage: "1d8", type: "slashing", reach: 5 }] };
    check("compiler: extra Strike dice land on the spec's Strikes", applyCompiled(strikeSpec, [["Extra Dice", dice]]).actions[0].extra, [{ formula: "1d6", type: "fire" }]);
    const juggernaut = compileItem({ name: "J", actionType: "passive", rules: [{ key: "AdjustDegreeOfSuccess", selector: "fortitude", adjustment: { success: "one-degree-better" } }, { key: "Resistance", type: "physical", value: "@actor.level" }] }, ctx);
    check("compiler: a save step and a physical resistance", [juggernaut.saveAdjustments.fortitude.success, juggernaut.iwr.resistances.slashing], ["one-degree-better", 10]);
    check("compiler: an activity with only text is text, and not playable", [compileItem({ name: "A", actionType: "action", actions: 1, rules: [] }, ctx).status, playable(compileItem({ name: "A", actionType: "action", rules: [] }, ctx))], ["text", false]);
    const buff = compileItem({ name: "Brace", actionType: "action", actions: 1, selfEffect: "Effect: Brace", rules: [], frequency: { max: 1, per: "PT10M" } }, ctx, { "Effect: Brace": { rules: [{ key: "FlatModifier", selector: "ac", value: 2, type: "circumstance" }], duration: { unit: "rounds", value: 1 } } });
    check("compiler: a self-effect activity becomes a buff action, once an encounter", [buff.status, buff.actions[0].kind, buff.actions[0].frequency.per, buff.actions[0].effect.modifiers[0].value], ["compiled", "buff", "encounter", 2]);

    // A standing effect is on all fight; one that needs another effect only while it is there.
    const f = fightOf([fighter({ standing: [{ slug: "always", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }] }, { slug: "stance-only", requiresEffect: "stance", modifiers: [{ domains: ["ac"], value: 5, type: "status" }] }] })], [dummy()], 2);
    f.emit = () => {};
    for (const c of f.combatants) for (const s of c.spec.standing ?? []) addEffect(c, { ...s }, c.id);
    const acOf = (c) => stack(modifiersOn(c).filter((m) => m.domains.includes("ac"))).total;
    const before = acOf(f.combatants[0]);
    addEffect(f.combatants[0], { slug: "stance", modifiers: [] }, f.combatants[0].id);
    check("standing: always on, and the stance-bound one only in the stance", [before, acOf(f.combatants[0])], [1, 6]);

    const { catalogue, catalogueCoverage, paizoEntries } = await import("../sim/catalogue.mjs");
    const fighterEntries = paizoEntries("fighter");
    check("catalogue: the fighter's remaster feats and its features", fighterEntries.filter((e) => e.kind === "feat").length > 80 && fighterEntries.some((e) => e.kind === "feature"), true);
    const cat = catalogue({ id: "fighter", catalogue: { class: "fighter" }, marks: { "double-slice": { status: "modelled" } } }, { level: 20 });
    check("catalogue: a hand mark wins, and coverage is between 0 and 1", [cat.find((e) => e.slug === "double-slice").status, catalogueCoverage(cat, 20) > 0 && catalogueCoverage(cat, 20) < 1], ["modelled", true]);
    check("catalogue: coverage over three entries scored 1, ½, 0", catalogueCoverage([{ level: 1, status: "inert" }, { level: 1, status: "partial" }, { level: 1, status: "unmodelled" }], 1), 0.5);

    const { heldAt, levelsFor, slotsOf } = await import("../sim/swaps.mjs");
    const cleric = await import("../sim/classes/cleric.mjs");
    const fourth = (sub) => { const s = slotsOf(cleric.meta, sub, heldAt(cleric, sub)).find((x) => x.slot === 4); return [s.default, s.alternatives.some((a) => a.pick === "divine-infusion"), s.alternatives.some((a) => a.pick === "restorative-strike")]; };
    check("swaps: a Slot's default is what the subclass's Build holds, and the spec's first option is then an alternative", [fourth("cloistered"), fourth("warpriest")],
        [["divine-infusion", false, true], ["restorative-strike", true, false]]);
    check("swaps: a Slot is measured at its first Benchmark level and the next", [levelsFor(1), levelsFor(4), levelsFor(12), levelsFor(20)], [[1, 5], [5, 10], [15, 20], [20]]);

    const { checkLine, parseLines } = await import("../sim/swaps.mjs");
    const refused = (fn) => { try { fn(); return false; } catch { return true; } };
    check("lines: slots and picks, several lines parted by a slash", parseLines("2=a,6=b/-1=c"), [{ 2: "a", 6: "b" }, { "-1": "c" }]);
    const warpriestSlots = slotsOf(cleric.meta, "warpriest", heldAt(cleric, "warpriest"));
    check("lines: a pick the Slot does not offer is refused, as is a pick without a Slot; the default and an alternative are not",
        [{ 4: "maker-of-miracles" }, { 99: "none" }, { 4: "restorative-strike" }, { 4: "divine-infusion" }].map((l) => refused(() => checkLine(warpriestSlots, l))).concat(refused(() => parseLines("a"))), [true, true, false, false, true]);

    const { stable } = await import("../sim/cache.mjs");
    check("cache: a spec's key text is stable across key order and holds its code", [stable({ b: 1, a: [2] }) === stable({ a: [2], b: 1 }), stable({ f: () => 1 }) !== stable({ f: () => 2 })], [true, true]);
    const { referenceParty } = await import("../sim/setup.mjs");
    const { benchOf } = await import("../sim/bench.mjs");
    check("party: the classic Reference party has the cleric, the no-healer one two fighters and a champion",
        [referenceParty(5, "classic").map((c) => c.seat ?? c.id), referenceParty(5, "no-healer").map((c) => c.seat ?? c.id)],
        [["ref-fighter", "ref-champion", "ref-cleric"], ["ref-fighter", "ref-fighter-2", "ref-champion"]]);
    check("party: the no-healer party's champion is its medic; the classic one leaves Treat Wounds to the cleric",
        [referenceParty(5, "no-healer").map((c) => !!c.medicine), referenceParty(5, "classic").map((c) => !!c.medicine)],
        [[false, false, true], [false, false, true]]);
    // The whole-Build party (#208, ADR 0013): each is its class's own Build, not the cut-down line the older parties take.
    const whole = referenceParty(20, "full");
    const ownBuild = async (id, subclass) => (await import(`../sim/classes/${id}.mjs`)).build(20, { seat: `party-${id}`, subclass, ...(id === "champion" ? { medic: true } : {}) });
    const plays = (c) => c.actions.map((a) => a.id).sort().join(",");
    check("party: the whole party is the fighter, the redemption champion who Treats Wounds and the battle magic wizard",
        [whole.map((c) => c.seat ?? c.id), whole.map((c) => !!c.medicine)], [["party-fighter", "party-champion", "party-wizard"], [false, true, false]]);
    check("party: each of the three is its class's own Build at 20th level",
        whole.map(plays), [plays(await ownBuild("fighter", "default")), plays(await ownBuild("champion", "redemption")), plays(await ownBuild("wizard", "battle-magic"))]);
    check("party: the cut-down fighter and champion have fewer actions than the whole ones",
        [plays(referenceParty(20, "no-healer")[0]).length < plays(whole[0]).length, plays(referenceParty(20, "no-healer")[2]).length < plays(whole[1]).length], [true, true]);
    const { bandWarnings, partyNote, partyVersion } = await import("../sim/bench.mjs");
    const full = benchOf({ party: "full" });
    check("party: a report warns when the party's classes have changed since its Band, and only then",
        [bandWarnings({ bench: full, partyVersion: partyVersion("full") }, full).length, bandWarnings({ bench: full, partyVersion: "older" }, full).length, bandWarnings({ bench: benchOf({ party: "no-healer" }) }, full).length, bandWarnings(null, full).length],
        [0, 1, 1, 0]);
    check("party: a class that also sits in the party is marked, in the whole party alone", [!!partyNote("wizard", "full"), partyNote("bard", "full"), partyNote("fighter", "no-healer")], [true, null, null]);
    const { treatWounds, bestTreatWounds } = await import("../sim/classes/paizo.mjs");
    const { rest } = await import("../sim/engine/day.mjs");
    check("rest: a medic drops to a lower DC when the higher one heals less", [bestTreatWounds(16, 3).dc, bestTreatWounds(30, 3).dc], [20, 30]);
    const restWith = (medics) => {
        const party = [...medics.map((medicine) => ({ spec: { medicine }, seat: "m", hp: 50, maxHp: 50, focus: 0, focusMax: 0, conditions: new Map() })), { spec: {}, seat: "hurt", hp: 10, maxHp: 100, focus: 0, focusMax: 0, conditions: new Map() }];
        rest(party, { die: (n) => Math.ceil(n / 2) }, 10, null);
        return party.at(-1).hp;
    };
    check("rest: the medic who heals most treats, not the one with the higher modifier", restWith([treatWounds(25, 1), treatWounds(24, 3)]) > 10 + 30, true);
    {
        const medicine = (rank) => ({ ...treatWounds(99, rank), dc: 15, bonus: 5 });
        const patients = (rank, n, hp) => [{ spec: { medicine: medicine(rank) }, seat: "m", hp: 100, maxHp: 100, focus: 0, focusMax: 3, conditions: new Map() }, ...Array.from({ length: n }, (_, i) => ({ spec: {}, seat: `p${i}`, hp, maxHp: 100, focus: 0, focusMax: 3, conditions: new Map() }))];
        // A treatment here is a critical success, 45 Hit Points; Focus Points take three rounds of ten minutes.
        const times = (rank, n, hp, o) => { const p = patients(rank, n, hp); const log = []; rest(p, { die: () => 10 }, 60, { telemetry: { add: (seat, what, v) => log.push(v) }, emit: (name, x) => log.push(`${x.minutes} min`) }, o); return log.length - 1 + ", " + log.at(-1); };
        check("rest: until healed, a trained medic treats each once, an expert two at a time and again after ten minutes, a master four; it stops when all are well",
            [times(1, 3, 10, { untilHealed: true }), times(2, 3, 40, { untilHealed: true }), times(3, 4, 60, { untilHealed: true })], ["3, 30 min", "6, 30 min", "4, 30 min"]);
        check("rest: the short one treats everyone once, and gives one Focus Point in ten minutes", [(() => { const p = patients(3, 3, 10); rest(p, { die: () => 10 }, 10, null); return [p.filter((c) => c.hp > 10 && c.hp < 100).length, p[0].focus]; })()], [[3, 1]]);
    }
    check("party: an unknown party is refused, and the default is the whole party", [benchOf().party, (() => { try { benchOf({ party: "x" }); return "read"; } catch { return "refused"; } })()], ["full", "refused"]);
    // Band v4's engine rules (#209).
    {
        const { Fight: F4 } = await import("../sim/engine/fight.mjs");
        const { makeCombatant: mk, grantedBy } = await import("../sim/engine/state.mjs");
        const { dealDamage: hurt, applyEffects: applyRider } = await import("../sim/engine/actions.mjs");
        const { choose: pickChoice } = await import("../sim/policy/greedy.mjs");
        const { createRng: rngOf } = await import("../sim/lib/rng.mjs");
        const man = (id, side, o = {}) => mk({ id, side, hp: 100, ac: 20, speed: 25, saves: { fortitude: 10, reflex: 10, will: 10 }, actions: [], ...o }, 0);
        const a = man("a", "party"), giver = man("giver", "party"), foe = man("foe", "enemy");
        const f = new F4({ party: [a, giver], enemies: [foe], rng: rngOf(1) });
        a.persistent = [{ formula: "3", type: "fire", source: "foe" }, { formula: "7", type: "fire", source: "foe" }, { formula: "2", type: "bleed", source: "foe" }];
        f.persistentDamage(a);
        check("persistent damage: of one type only the larger counts; another type adds to it", 100 - a.hp, 9);
        // A persistent damage with its own DC: 21 is one no flat check ends (Hyōten's ice, while it holds), 1 ends at once.
        const burns = man("burns", "enemy", { hp: 1e6 });
        const g0 = new F4({ party: [a], enemies: [burns], rng: rngOf(3) });
        applyRider(g0, a, burns, [{ type: "persistent", formula: "1", damageType: "cold", dc: 21 }, { type: "persistent", formula: "1", damageType: "fire", dc: 1 }], "test");
        for (let i = 0; i < 60; i++) g0.persistentDamage(burns);
        check("persistent: an effect's own DC replaces the 15", burns.persistent.map((p) => p.type), ["cold"]);
        const before = f.telemetry.seat("a").damageTaken;
        const was = grantedBy(giver);
        a.temp = 10;
        grantedBy(was);
        hurt(f, { actor: foe, target: a, byType: new Map([["slashing", 15]]) });
        check("temporary Hit Points: what they absorb is no loss of the party's, and is credited to who gave them",
            [f.telemetry.seat("a").damageTaken - before, f.telemetry.seat("giver").mitigated, a.temp], [5, 10, 0]);
        // Three one-action Strikes' worth against one long choice: the long one must beat the turn it displaces, not one action of it.
        const blast = (cost, worth, id) => ({ id, kind: "custom", cost, traits: [], candidates: (fight, c) => [{ targets: [foe] }], score: () => worth, run: () => {} });
        const turn = (actions) => { const c = man("c", "party", { actions }); c.actionsLeft = 3; const g = new F4({ party: [c], enemies: [foe], rng: rngOf(1) }); return pickChoice(g, c).action.id; };
        check("policy: a long choice is weighed against the turn it displaces, not against one action of it",
            [turn([blast(3, 25, "long"), blast(2, 20, "two"), blast(1, 10, "one")]), turn([blast(3, 35, "long"), blast(2, 20, "two"), blast(1, 10, "one")]), turn([blast(2, 11, "two"), blast(1, 10, "one"), blast(1, 9, "other")])],
            ["two", "long", "one"]);
    }
    // Standard gear (#210).
    {
        const { equip, potions, skillItem, wear } = await import("../sim/gear.mjs");
        const { default: setup } = await import("../sim/setup.mjs");
        const { weaponStrike, chassis } = await import("../sim/chassis.mjs");
        const REPL = String(new URL("../sim/classes/replacement.mjs", import.meta.url));
        const four = async (level, gear) => (await setup({ seatModule: REPL, level, cellId: "squad-moderate", roster: "synthetic", gear })).party;
        const sword = (level) => weaponStrike(chassis({ level, classHp: 8, attributes: {}, prof: { weapon: { 1: 1 } } }), { id: "sword", die: "d8", type: "slashing" }).extra?.length ?? 0;
        const [bare, kit] = [await four(10, "none"), await four(10, "standard")];
        const dice = (p) => p.map((c) => c.actions.find((a) => a.kind === "strike" && !a.spell)?.extra?.filter((e) => e.formula === "1d6" && ["spirit", "fire", "cold"].includes(e.type)).length ?? 0);
        check("gear: at 10th the party and the Replacement have two property runes each, the wizard none; without the set nobody has", [dice(kit), dice(bare)], [[2, 2, 0, 2], [0, 0, 0, 0]]);
        check("gear: everyone has potions, fire resistance from 8th, and the wizard one more 4th-rank casting",
            [kit.every((c) => c.actions.filter((a) => a.id.startsWith("healing-potion")).length === 2), kit.map((c) => c.iwr.resistances.fire), kit[2].resources.slots[4] - bare[2].resources.slots[4], kit[2].resources.slots[5] - bare[2].resources.slots[5]], [true, [5, 5, 5, 5], 1, 0]);
        const was = wear("standard");
        const runes = [sword(7), sword(8), sword(10), sword(16)];
        const skills = [skillItem(1, 10), skillItem(2, 10), skillItem(4, 17)];
        wear("none");
        check("gear: a property rune at 8th, 10th and 16th; an item bonus to skills raised past trained", [runes, skills, sword(20)], [[0, 1, 2, 3], [0, 2, 3], 0]);
        wear(was);
        check("gear: potions are the best two kinds of the level, two actions each", [1, 5, 12, 20].map((l) => potions(l).map((a) => `${a.formula} x${a.frequency.max} ${a.cost}`).join(", ")), ["1d8 x2 2", "2d8+5 x1 2, 1d8 x1 2", "6d8+20 x1 2, 3d8+10 x1 2", "8d8+30 x1 2, 6d8+20 x1 2"]);
        check("gear: a half caster's two highest ranks get no wand and no staff", [equip({ level: 12, actions: [], resources: { slots: { 5: 2, 6: 2 } } }, "standard").resources.slots, equip({ level: 5, actions: [] }, "none").actions.length], [{ 5: 2, 6: 2 }, 0]);
    }
    // The Roster's own rules (#204, #209, #299, #304).
    {
        const { Fight: F5 } = await import("../sim/engine/fight.mjs");
        const { makeCombatant: mk } = await import("../sim/engine/state.mjs");
        const { affordable, execute } = await import("../sim/engine/actions.mjs");
        const { candidates: options } = await import("../sim/policy/greedy.mjs");
        const { addCondition: put } = await import("../sim/rules/conditions.mjs");
        const { escapeOdds, holdOn } = await import("../sim/engine/holds.mjs");
        const { creatureSpec: specOf, dispelAction, limitOf, pool } = await import("../sim/bestiary.mjs");
        const { sideOf } = await import("../sim/engine/grid.mjs");
        const BEASTS = JSON.parse((await import("node:fs")).readFileSync(new URL("../sim/data/bestiary.json", import.meta.url), "utf8")).creatures;
        const beast = (name) => specOf(BEASTS.find((c) => c.name === name)).spec;
        const fixed = (v) => ({ next: () => (v - 1) / 20 + 0.01, die: () => v, pick: (l) => l[0] });
        const hero = (o = {}) => mk({ id: "hero", side: "party", level: 10, hp: 200, ac: 20, speed: 25, saves: { fortitude: 5, reflex: 5, will: 5 }, skills: { athletics: 20 }, actions: [], ...o }, 0);
        const spell = (name, id) => beast(name).actions.find((a) => a.id.startsWith(id));

        check("roster: an innate spell is once a day, unless it is at will or a cantrip",
            [spell("Lerritan", "cataclysm").frequency, BEASTS.flatMap((c) => specOf(c).spec.actions).filter((a) => /at.?will/i.test(a.name ?? "") && a.spell).every((a) => !a.frequency)], [{ per: "day", max: 1 }, true]);
        check("roster: how often an ability may be used is read from its text",
            [limitOf("The dragon can't use Breath Weapon again for 1d4 rounds."), limitOf("Frequency once per hour Effect It roars."), limitOf("Frequency three times per day Effect It shrieks."), limitOf("It roars.")],
            [{ recharge: "1d4" }, { frequency: { per: "encounter", max: 1 } }, { frequency: { per: "encounter", max: 3 } }, {}]);
        {
            const breath = { id: "breath", kind: "custom", cost: 2, traits: [], recharge: "1d4", candidates: () => [], run: () => {} };
            const d = mk({ id: "d", side: "enemy", level: 5, hp: 100, ac: 20, speed: 25, saves: { fortitude: 5, reflex: 5, will: 5 }, actions: [breath] }, 30);
            const f = new F5({ party: [hero()], enemies: [d], rng: fixed(2) });
            d.actionsLeft = 3;
            const ready = [affordable(d, breath)];
            execute(f, d, { action: breath, targets: [] });
            d.actionsLeft = 3;
            ready.push(affordable(d, breath));
            for (let i = 0; i < 2; i++) { f.turn(d); d.actionsLeft = 3; ready.push(affordable(d, breath)); }
            check("roster: an ability with a recharge waits the rounds it rolled (2) and is ready again", ready, [true, false, false, true]);
        }
        check("roster: every level a 20th-level party meets has ten creatures or more to draw from, up to 21st", [16, 17, 18, 19, 20, 21].every((l) => pool().byLevel.get(l).length >= 10), true);
        check("roster: a creature fills its size's space", [sideOf({ spec: beast("Lerritan") }), sideOf({ spec: beast("Kobold Warrior") })], [4, 1]);

        // A Grab: an action after the hit, with a check; the Improved one free; a miss opens nothing.
        {
            const bear = beast("Cave Bear");
            const claw = bear.actions.find((a) => a.opens?.some((o) => o.kind === "grab"));
            const b = mk({ ...bear, id: "bear" }, 5), h = hero({ ac: 5 });
            const f = new F5({ party: [h], enemies: [b], rng: fixed(10) });
            h.position = { x: 0, y: 0 }; b.position = { x: 0, y: 5 };
            b.actionsLeft = 3;
            const offers = () => options(f, b).filter((c) => c.action.id === "grab").length;
            const seen = [offers()];
            execute(f, b, { action: claw, targets: [h] });
            seen.push(offers(), h.conditions.has("grabbed"));
            f.rng = fixed(15);
            execute(f, b, options(f, b).find((c) => c.action.id === "grab"));
            seen.push(h.conditions.has("grabbed") || h.conditions.has("restrained"), offers(), b.attacksMade);
            check("roster: Grab is offered only after a hit, costs its own action and check, and leaves the attack penalty alone", seen, [0, 1, false, true, 0, 1]);
        }
        // Escape: against the holder's Athletics, offered only while held, and it frees.
        {
            const h = hero({ skills: { athletics: 20 } });
            const b = mk({ id: "b", side: "enemy", level: 8, hp: 100, ac: 20, speed: 25, skills: { athletics: 15 }, saves: { fortitude: 5, reflex: 5, will: 5 }, actions: [] }, 5);
            const f = new F5({ party: [h], enemies: [b], rng: fixed(10) });
            h.actionsLeft = 3;
            const offered = () => options(f, h).some((c) => c.action.kind === "escape");
            const seen = [offered()];
            put(h, { slug: "grabbed", source: "b", expiry: null });
            seen.push(offered(), holdOn(f, h).dc, Math.round(100 * escapeOdds(h, holdOn(f, h), 0)));
            execute(f, h, options(f, h).find((c) => c.action.kind === "escape"));
            seen.push(h.conditions.has("grabbed"), h.attacksMade);
            check("escape: offered while held, against the holder's Athletics DC, an attack that frees on a success", seen, [false, true, 25, 80, false, 1]);
        }
        // Dispel Magic: worth casting at a lasting condition a foe's spell put on a friend (#299).
        {
            const slow = { id: "slow-3", slug: "slow", kind: "save", spell: true, rank: 3, dc: "spell", save: "fortitude", traits: [] };
            const w = hero({ id: "w", spellDC: 20, actions: [slow] });
            const dispel = dispelAction({ id: "dispel-magic-5", rank: 5, modifier: 25 });
            const bite = { id: "bite", kind: "strike", attack: 20, damage: "2d8+10", type: "piercing", reach: 5, traits: [] };
            const mage = mk({ id: "mage", side: "enemy", level: 10, hp: 100, ac: 20, speed: 25, saves: { fortitude: 5, reflex: 5, will: 5 }, actions: [dispel] }, 30);
            const ogre = mk({ id: "ogre", side: "enemy", level: 10, hp: 100, ac: 20, speed: 25, saves: { fortitude: 5, reflex: 5, will: 5 }, actions: [bite] }, 5);
            const f = new F5({ party: [w], enemies: [mage, ogre], rng: fixed(15) });
            mage.actionsLeft = 3;
            const before = options(f, mage).filter((c) => c.action === dispel).length;
            put(ogre, { slug: "slowed", value: 1, source: "w", feature: "slow-3", expiry: null });
            const cand = options(f, mage).find((c) => c.action === dispel);
            if (cand) execute(f, mage, cand);
            check("roster: Dispel Magic is cast at a lasting condition a foe's spell put on a friend, and not at nothing", [before, !!cand, ogre.conditions.has("slowed")], [0, true, false]);
        }
        // A burst is set down off the caster's friends when it can be.
        {
            const { choose: pickBest } = await import("../sim/policy/greedy.mjs");
            const ball = { id: "ball", kind: "save", spell: true, cost: 2, dc: 30, save: "reflex", basic: true, damage: "6d6", type: "fire", affects: "all", area: { type: "burst", size: 20 }, range: 100, traits: [] };
            const w = hero({ id: "w", formation: "back", actions: [ball] }), friend = hero({ id: "friend" });
            const foes = [0, 1, 2].map((i) => mk({ id: `o${i}`, side: "enemy", level: 10, hp: 200, ac: 20, speed: 25, saves: { fortitude: 5, reflex: 5, will: 5 }, actions: [] }, 30));
            const f = new F5({ party: [friend, w], enemies: foes, rng: fixed(10) });
            friend.position = { x: 0, y: 25 }; w.position = { x: 0, y: -25 };
            foes.forEach((o, i) => (o.position = { x: 5 * i, y: 30 }));
            w.actionsLeft = 3;
            const choice = pickBest(f, w);
            check("policy: a burst is set down past the foes, clear of the friend in front of them", [choice.action.id, choice.targets.length, choice.targets.includes(friend)], ["ball", 3, false]);
        }
        // "vs. arcane": a spell is of its caster's tradition.
        {
            const { saveSetup: setupOf } = await import("../sim/engine/actions.mjs");
            const t = mk({ id: "t", side: "enemy", saveBonuses: [{ value: 2, type: "status", vs: "arcane" }], saves: { reflex: 5 }, actions: [] });
            const cast = (tradition) => setupOf(null, hero({ tradition, spellDC: 20 }), { kind: "save", spell: true, save: "reflex", dc: "spell", traits: [] }, t).rollExtra.length;
            check("saves: a bonus against arcane spells is had against a wizard's, not a druid's", [cast("arcane"), cast("primal")], [1, 0]);
        }
    }
    // The Roster's afflictions (#205).
    {
        const { afflictionOf, exposedBy } = await import("../sim/roster/afflictions.mjs");
        const { creatureSpec: specOf } = await import("../sim/bestiary.mjs");
        const { Fight: F6 } = await import("../sim/engine/fight.mjs");
        const { makeCombatant: mk } = await import("../sim/engine/state.mjs");
        const { execute } = await import("../sim/engine/actions.mjs");
        const { effectValue: worth } = await import("../sim/policy/greedy.mjs");
        const BEASTS = JSON.parse((await import("node:fs")).readFileSync(new URL("../sim/data/bestiary.json", import.meta.url), "utf8")).creatures;
        const c = BEASTS.find((x) => x.name === "Goliath Spider");
        const a = afflictionOf(c.abilities.find((x) => /Stage 1/.test(x.text)));
        check("affliction: a stat block's poison is read stage by stage", [a.save, a.dc, a.maxRounds, a.incapacitation, a.stages.map((s) => [s.damage[0].formula, s.conditions.map((x) => `${x.slug} ${x.value}`).join(), s.rounds])],
            ["fortitude", 30, 6, true, [["3d6", "slowed 1", 1], ["3d8", "slowed 2", 1], ["3d10", "paralyzed 1", 1]]]);
        check("affliction: one with an onset of a day is nothing in a fight", afflictionOf({ name: "Fever", traits: ["disease"], text: "Saving Throw @Check[fortitude|dc:20] Onset 1 day Stage 1 enfeebled 1 (1 day)" }), null);
        const bite = specOf(c).spec.actions.find((x) => x.onHit?.some((e) => e.type === "affliction"));
        const spider = mk({ ...specOf(c).spec, id: "spider" }, 5);
        const hero = (o = {}) => mk({ id: "hero", side: "party", level: 10, hp: 300, ac: 10, speed: 25, saves: { fortitude: 5, reflex: 5, will: 5 }, actions: [], ...o }, 0);
        const bitten = (o) => {
            const h = hero(o);
            const f = new F6({ party: [h], enemies: [spider], rng: { next: () => 0.5, die: (n) => Math.ceil(n / 2), pick: (l) => l[0] } });
            h.position = { x: 0, y: 0 }; spider.position = { x: 0, y: 5 };
            spider.actionsLeft = 3;
            const v = worth(f, spider, h, bite.onHit.find((e) => e.type === "affliction"));
            execute(f, spider, { action: bite, targets: [h] });
            return [(h.afflictions ?? []).length, h.conditions.has("slowed"), v > 0];
        };
        check("affliction: the Strike that lists it exposes whom it hits; the immune shrug it off, and it is worth nothing there", [bitten({}), bitten({ iwr: { immunities: ["poison"] } })], [[1, true, true], [0, false, false]]);
        const swarm = BEASTS.find((x) => x.name === "Wasp Swarm");
        const sting = specOf(swarm).spec.actions.find((x) => x.id === "swarming-stings");
        check("affliction: a swarm's venom comes with its failed save, on the foes it shares a space with", [sting.effects.failure.map((e) => e.type), sting.area.type, exposedBy("fails its save is exposed to wasp venom", new Map())], [["affliction"], "emanation", null]);
        const all = BEASTS.flatMap((x) => { const s = specOf(x); return x.abilities.filter((y) => /Stage 1/i.test(y.text)).map((y) => s.modelled.includes(y.name)); });
        check("affliction: at least 120 of the Roster's are delivered by what its creatures do", all.filter(Boolean).length >= 120, true);
    }
    // The Roster's abilities and control spells (#209).
    {
        const { outcomesOf, readAbility } = await import("../sim/roster/abilities.mjs");
        const { ROSTER_SPELLS } = await import("../sim/roster/spells.mjs");
        const { creatureSpec: specOf, rollsOf } = await import("../sim/bestiary.mjs");
        const { Fight: F7 } = await import("../sim/engine/fight.mjs");
        const { makeCombatant: mk, foesOf: foes } = await import("../sim/engine/state.mjs");
        const { dealDamage: hurt, execute, saveAction: cast } = await import("../sim/engine/actions.mjs");
        const { candidates: options } = await import("../sim/policy/greedy.mjs");
        const { addCondition: put } = await import("../sim/rules/conditions.mjs");
        const BEASTS = JSON.parse((await import("node:fs")).readFileSync(new URL("../sim/data/bestiary.json", import.meta.url), "utf8")).creatures;
        const named = (name) => BEASTS.find((c) => c.name === name);
        const fixed = (v) => ({ next: () => 0.5, die: (n) => Math.min(n, v), pick: (l) => l[0] });
        const hero = (o = {}) => mk({ id: "hero", side: "party", level: 12, hp: 300, ac: 10, speed: 25, saves: { fortitude: 5, reflex: 5, will: 5 }, actions: [], ...o }, 0);
        const versus = (spec, v = 12, o = {}) => {
            const h = hero(o), friend = hero({ id: "friend" }), b = mk({ ...spec, id: "beast" }, 5);
            const f = new F7({ party: [h, friend], enemies: [b], rng: fixed(v) });
            h.position = { x: 0, y: 0 }; friend.position = { x: 25, y: 0 }; b.position = { x: 0, y: 5 };
            b.actionsLeft = 3; h.actionsLeft = 3;
            return { f, h, friend, b };
        };
        check("roster: a text's outcomes are read degree by degree",
            outcomesOf("must attempt a @Check[will|dc:30] save. Critical Success The creature is unaffected. Success The creature is Frightened 1. Failure The creature is stupefied 1 for 1 minute and Frightened 2. Critical Failure As failure, but Frightened 3."),
            { success: [{ type: "condition", slug: "frightened", value: 1 }], failure: [{ type: "condition", slug: "stupefied", value: 1, duration: { turns: 10, phase: "start" } }, { type: "condition", slug: "frightened", value: 2 }], criticalFailure: [{ type: "condition", slug: "stupefied", value: 1, duration: { turns: 10, phase: "start" } }, { type: "condition", slug: "frightened", value: 3 }] });
        check("roster: so is a save a hit asks for; a text with no condition gives nothing", [outcomesOf("Any creature hit must succeed at a @Check[fortitude|dc:16] save or become Paralyzed."), outcomesOf("The dragon roars.")],
            [{ criticalFailure: [{ type: "condition", slug: "paralyzed", value: 1 }], failure: [{ type: "condition", slug: "paralyzed", value: 1 }] }, null]);
        check("roster: a ghast's paralysis is saved against each round", specOf(named("Ghast")).spec.actions.flatMap((a) => a.onHit ?? []).find((e) => e.type === "save")?.effects.failure.map((e) => [e.type, e.affliction?.stages[0].conditions[0].slug]), [["affliction", "paralyzed"]]);
        {
            // Swallow Whole: only what it holds; inside, the two reach only each other; a blow of the Rupture value lets it out.
            const { f, h, friend, b } = versus(specOf(named("Adamantine Dragon (Adult)")).spec, 19);
            const offer = () => options(f, b).find((c) => c.action.id === "swallow-whole");
            const seen = [!!offer()];
            put(h, { slug: "grabbed", source: "beast" });
            execute(f, b, offer());
            seen.push(h.inside === b, h.hp < 300, foes(f, h).map((x) => x.id).join(), foes(f, b).map((x) => x.id).join());
            hurt(f, { actor: h, target: b, byType: new Map([["slashing", 20]]) });
            seen.push(h.inside === b);
            hurt(f, { actor: h, target: b, byType: new Map([["slashing", 60]]) });
            seen.push(h.inside, h.conditions.has("grabbed"));
            check("roster: Swallow Whole takes what it holds, and lets go at the Rupture value", seen, [false, true, true, "beast", "friend", true, null, false]);
        }
        {
            const troll = specOf(named("Forest Troll")).spec;
            const claw = troll.actions.find((a) => /claw/i.test(a.name));
            const { f, h, b } = versus(troll, 15);
            const offered = () => options(f, b).some((c) => c.action.id === "rend");
            const seen = [offered()];
            for (let i = 0; i < 2; i++) { execute(f, b, { action: claw, targets: [h] }); seen.push(offered()); }
            check("roster: Rend comes after two hits in a row with its claws", seen, [false, false, true]);
        }
        {
            const { f, h, friend, b } = versus(specOf(named("Ankylosaurus")).spec, 5);
            friend.position = { x: 0, y: -10 };
            const c = options(f, b).find((x) => x.action.id === "trample" && x.targets.length === 2);
            if (c) execute(f, b, c);
            check("roster: Trample runs over those in its way", [!!c, h.hp < 300, friend.hp < 300], [true, true, true]);
        }
        {
            const { f, h, b } = versus(specOf(named("Boar")).spec);
            const left = [];
            for (let i = 0; i < 5 && !b.dead; i++) { hurt(f, { actor: h, target: b, byType: new Map([["slashing", 500]]) }); left.push(b.dead ? "dead" : b.hp); b.reactionUsed = false; }
            check("roster: Ferocity holds it at 1 Hit Point until it is wounded 3", left, [1, 1, 1, "dead"]);
        }
        {
            const wolf = specOf(named("Dire Wolf")).spec;
            const { strikeEV: ev } = await import("../sim/engine/ev.mjs");
            const h = hero({ ac: 20 });
            const pack = [0, 1, 2].map((i) => mk({ ...wolf, id: `w${i}` }, 5));
            const f = new F7({ party: [h], enemies: pack, rng: fixed(10) });
            h.position = { x: 0, y: 0 };
            pack.forEach((w, i) => (w.position = [{ x: -10, y: 0 }, { x: 0, y: 5 }, { x: 5, y: -5 }][i]));
            const jaws = wolf.actions.find((a) => a.kind === "strike");
            const together = ev(f, pack[1], jaws, h);
            pack[2].position = { x: 100, y: 100 };
            check("roster: Pack Attack needs two allies beside the target", together > ev(f, pack[1], jaws, h), true);
        }
        {
            // A condition saved against each round: on at once, gone with the first success.
            const { f, h, b } = versus({ level: 12, hp: 100, ac: 20, speed: 25, spellDC: 20, saves: { fortitude: 5, reflex: 5, will: 5 }, actions: [] }, 10);
            const { tickAfflictions: tick } = await import("../sim/engine/affliction.mjs");
            const confusion = { ...ROSTER_SPELLS.confusion(4), spell: true };
            cast(f, b, { action: confusion, targets: [h] });
            const seen = [h.conditions.has("confused")];
            tick(f, b);
            seen.push(h.conditions.has("confused"));
            f.rng = fixed(18);
            tick(f, b);
            seen.push(h.conditions.has("confused"));
            check("roster: a confused creature saves again each round, and is free once it succeeds", seen, [true, true, false]);
        }
        check("roster: an ability nobody reads stays unmodelled", readAbility({ name: "Reawaken!", text: "The creature returns.", actionType: "action", actions: 1, traits: [] }, { id: "x" }, [], rollsOf("")), null);
    }
    // The bestiary Roster (#153).
    const B = await import("../sim/bestiary.mjs");
    const { MATRIX: M, cellFor } = await import("../sim/enemies.mjs");
    const off = [];
    for (const level of [1, 5, 10, 15, 20]) for (const entry of M) for (const enc of B.encountersFor(entry, level)) {
        const xp = B.xpOfEncounter(enc, level);
        if (xp !== (entry.severe ? 120 : 80)) off.push(`${entry.id}@${level}: ${xp}`);
    }
    check("roster: every sampled encounter spends exactly its XP budget (Moderate 80, Severe 120)", off, []);
    const names = (encs) => encs.map((e) => e.map((c) => c.id).join(",")).join(";");
    check("roster: the twenty encounters of a cell are drawn the same every time", names(B.drawEncounters(M[2], 10)) === names(B.drawEncounters(M[2], 10)) && B.encountersFor(M[2], 10).length, 20);
    check("roster: --roster synthetic still builds GM Core's archetypes", cellFor(M[0], 5, { roster: "synthetic" }).make()[0].archetype, "soldier");
    check("roster: a bestiary cell's fights are real creatures", !!cellFor(M[0], 5, { roster: "bestiary" }).make(createRng(1))[0].bestiary, true);
    const base = { id: "x", name: "X", level: 5, hp: 75, ac: 22, perception: 12, saves: { fortitude: 13, reflex: 10, will: 9 }, strikes: [{ name: "Jaws", attack: 15, damage: [{ formula: "2d8+7", type: "piercing" }], traits: [], effects: [] }], casting: [] };
    const e = B.elite(base);
    check("roster: Elite is a level up, +2 to its numbers, +20 Hit Points at 5th", [e.level, e.ac, e.saves.will, e.hp, e.strikes[0].attack, B.elite({ ...base, level: 0 }).level], [6, 24, 11, 95, 17, 2]);
    const rolls = B.rollsOf("breathes in a @Template[cone|distance:30] that deals @Damage[6d6[fire]|options:area-damage] damage (@Check[reflex|dc:24|basic]). It can't use Breath Weapon again for 1d4 rounds.");
    check("roster: a Breath Weapon's inline rolls read as damage, a basic save, an area and a recharge", [rolls.damage[0].formula, rolls.save, rolls.area, rolls.recharge], ["6d6", { save: "reflex", dc: 24, basic: true }, { type: "cone", size: 30 }, "1d4"]);
    const dragon = B.abilityOf({ name: "Frightful Presence", actionType: "passive", text: "90 feet. @Check[will|dc:30|options:area-effect,inflicts:frightened]" }, { id: "d" }, []);
    {
        // Frightful Presence is an aura: one Will save per foe within it, at the creature's first turn, and not again.
        const owner = makeCombatant({ ...dummy({ id: "drake", hp: 50 }), plugins: [dragon.plugin] });
        const near = makeCombatant({ ...dummy({ id: "near", side: "party", saves: { fortitude: 0, reflex: 0, will: -20 } }) }, 10);
        const far = makeCombatant({ ...dummy({ id: "far", side: "party", saves: { fortitude: 0, reflex: 0, will: -20 } }) }, 200);
        const fake = { combatants: [owner, near, far], rng: createRng(1), round: 1, telemetry: { add() {}, seat: () => ({}) }, emit() {}, plugins: [] };
        dragon.plugin.on.turnStart({ fight: fake, actor: owner, owner });
        const first = [near.conditions.get("frightened")?.value ?? 0, far.conditions.get("frightened")?.value ?? 0];
        near.conditions.delete("frightened");
        dragon.plugin.on.turnStart({ fight: fake, actor: owner, owner });
        check("roster: Frightful Presence frightens a foe within its 90 feet who critically fails, once an encounter", [...first, near.conditions.has("frightened")], [4, 0, false]);
    }
    {
        // A real creature plays its kit: a young horned dragon frightens with its presence and casts its spells.
        const data = (await import("../sim/data/bestiary.json", { with: { type: "json" } })).default;
        const spec = B.creatureSpec(data.creatures.find((c) => c.id === "monster-core/horned-dragon-young-spellcaster")).spec;
        const used = new Set();
        const conditions = new Set();
        const watch = { id: "watch", on: { save: ({ action, results }) => { used.add(action.id); for (const r of results) for (const [slug] of r.target?.conditions ?? []) conditions.add(slug); } } };
        const party = [1, 2, 3].map((i) => fighter({ id: `p${i}`, hp: 100000, saves: { fortitude: 5, reflex: 5, will: 0 } }));
        const fight = fightOf(party, [{ ...spec, id: "dragon" }], 3, { plugins: [watch] });
        fight.run();
        const frightened = [...used].includes("frightful-presence");
        check("roster: a young horned dragon uses Frightful Presence and its spells in a fight", [frightened, [...used].some((id) => id !== "frightful-presence")], [true, true]);
    }
    {
        // A spell cast as a reaction is nobody's turn: its cost is the word "reaction", which once compared as affordable and left the caster NaN actions.
        const data = (await import("../sim/data/bestiary.json", { with: { type: "json" } })).default;
        const costs = data.creatures.flatMap((c) => B.creatureSpec(c).spec.actions.map((x) => typeof (x.cost ?? 1)));
        const { affordable } = await import("../sim/engine/actions.mjs");
        check("roster: no creature holds an action whose cost is not a number, and a reaction is never affordable", [costs.filter((x) => x !== "number").length, affordable({ actionsLeft: 3 }, { cost: "reaction" })], [0, false]);
    }
    {
        // Its archers shoot (#290): pf2e keeps a Strike's range in `system.range`, and every one was once imported as melee.
        const data = (await import("../sim/data/bestiary.json", { with: { type: "json" } })).default;
        const strikes = data.creatures.flatMap((c) => B.creatureSpec(c).spec.actions.filter((a) => a.kind === "strike" && !a.spell));
        const of = (creature, strike) => B.creatureSpec(data.creatures.find((c) => c.name === creature)).spec.actions.find((a) => a.name === strike);
        check("roster: more than 150 Strikes are ranged, none of them with a reach", [strikes.filter((a) => a.range > 0).length > 150, strikes.some((a) => a.range && a.reach)], [true, false]);
        check("roster: a javelin flies 30 feet, a crossbow's reload costs an action, a longbow has volley, a longspear reaches 10 feet", [
            of("Aapoph Granitescale", "Javelin").range, of("Hobgoblin Archer", "Crossbow").cost, of("Graveknight", "Frost Composite Longbow").volley, of("Aapoph Granitescale", "Longspear").reach], [30, 2, 30, 10]);
    }
    const { counteracts } = await import("../sim/rules/counteract.mjs");
    check("counteract: a critical success ends up to 3 ranks higher, a success 1, a failure only lower, a critical failure nothing",
        [counteracts(3, 3, 6), counteracts(3, 3, 7), counteracts(2, 3, 4), counteracts(2, 3, 5), counteracts(1, 3, 2), counteracts(1, 3, 3), counteracts(0, 3, 1)],
        [true, false, true, false, true, false, false]);
    const { saveSetup } = await import("../sim/engine/actions.mjs");
    const warded = { spec: { saves: { will: 10 }, saveBonuses: [{ value: 1, type: "status", vs: "magic" }] } };
    check("roster: +1 status to saves vs. magic applies to a spell and not to a Strike's rider", [saveSetup({}, { spec: {}, level: 5 }, { save: "will", spell: true, dc: 20 }, warded).rollExtra.length, saveSetup({}, { spec: {}, level: 5 }, { save: "will", dc: 20 }, warded).rollExtra.length], [1, 0]);
    const { shardOf, shardOfKey } = await import("../sim/cache.mjs");
    const crypto = await import("node:crypto");
    const keys = Array.from({ length: 400 }, (_, i) => crypto.createHash("sha256").update(String(i)).digest("hex").slice(0, 32));
    const sizes = Array(7).fill(0);
    for (const k of keys) sizes[shardOfKey(k, 7)]++;
    check("spread run: every key falls in one Shard of seven, and none is left empty", [sizes.reduce((x, y) => x + y), Math.min(...sizes) > 0], [400, true]);
    check("spread run: SIM_SHARD reads k/n and refuses anything else", [shardOf("3/20"), shardOf(undefined), ["20/20", "x", "1/0"].map((v) => { try { shardOf(v); return "read"; } catch { return "refused"; } })], [{ k: 3, n: 20 }, null, ["refused", "refused", "refused"]]);

    {
        // A Shard walks past every cell with a stand-in and plays its own behind it: three Shards' caches hold each cell once.
        const { spawnSync } = await import("node:child_process");
        const [fs2, os2, path2, url2] = [await import("node:fs"), await import("node:os"), await import("node:path"), await import("node:url")];
        const root = url2.fileURLToPath(new URL("..", import.meta.url));
        const work = fs2.mkdtempSync(path2.join(os2.tmpdir(), "sim-shards-"));
        const run = (args, cache) => spawnSync(process.execPath, ["sim/cli.mjs", "fighter", "--levels", "1", "--cells", "boss-moderate,squad-severe", "--trials", "8", "--no-band", "--workers", "2", ...args], { cwd: root, encoding: "utf8", env: { ...process.env, SIM_CACHE: cache, SIM_SHARD: "", SIM_CACHE_ONLY: "", SIM_NO_CACHE: "" } });
        const merged = path2.join(work, "merged");
        const counts = [0, 1, 2].map((k) => { run(["--shard", `${k}/3`], merged); return fs2.existsSync(merged) ? fs2.readdirSync(merged).filter((x) => x.endsWith(".json")).length : 0; });
        const [whole, split] = [run([], path2.join(work, "whole")), run(["--cache-only"], merged)];
        check("spread run: three Shards play each of the four cells once, and their report is the single run's", [counts[2], split.status, split.stdout === whole.stdout && whole.stdout.length > 500], [4, 0, true]);
    }

    // A companion: commanded, it acts inside its owner's turn; its fall is not a character's.
    const { commandAction } = await import("../sim/engine/companions.mjs");
    const { runDay } = await import("../sim/engine/day.mjs");
    const wolf = { id: "wolf", level: 5, hp: 40, ac: 18, speed: 40, perception: 10, saves: { fortitude: 10, reflex: 10, will: 6 }, actions: [{ id: "jaws", kind: "strike", attack: 30, damage: "10", type: "piercing", reach: 5 }] };
    const owner = fighter({ id: "ranger", actions: [commandAction({ companion: "wolf" })], companions: [wolf] });
    const day = runDay({ party: [owner], encounters: [() => [dummy({ hp: 15 })]], rng: createRng(4), startDistance: 5 });
    check("companion: commanded, its damage is its owner's", day.telemetry.seat("ranger").effectiveDamage > 0, true);
}

{
    // Every condition modelled and credited (#155).
    const { conditionPrice } = await import("../sim/policy/greedy.mjs");
    const { applyEffects, saveAction } = await import("../sim/engine/actions.mjs");
    const make = (seed = 5) => {
        const f = fightOf([fighter({ id: "hero" }), fighter({ id: "aide" })], [dummy({ id: "brute", hp: 200, actions: [longsword] })], seed);
        f.memo = new Map();
        f.round = 1;
        const [hero, aide, brute] = f.combatants;
        hero.position = { x: 0, y: 0 };
        aide.position = { x: 5, y: 0 };
        brute.position = { x: 0, y: 5 };
        return { f, hero, aide, brute };
    };
    {
        const { f, hero, brute } = make();
        check("conditions: frightened 2 costs a striker something, and a stronger condition costs more",
            [conditionPrice(f, brute, "frightened", 2) > 0, conditionPrice(f, brute, "paralyzed") > conditionPrice(f, brute, "frightened", 1), conditionPrice(f, hero, "frightened", 2) > 0], [true, true, true]);
    }
    {
        const { f, hero, brute } = make();
        brute.conditions.set("paralyzed", { slug: "paralyzed", value: 1, source: hero.id, expiry: null });
        const before = f.telemetry.seat("hero").denialValue;
        const hp = hero.hp;
        f.turn(brute);
        check("conditions: a paralyzed creature loses its turn, credited to whoever paralyzed it", [hero.hp, f.telemetry.seat("hero").denialValue > before], [hp, true]);
    }
    {
        const { f, hero, brute } = make();
        brute.conditions.set("fleeing", { slug: "fleeing", value: 1, source: hero.id, expiry: null });
        const was = Math.abs(brute.position.y - hero.position.y);
        f.turn(brute);
        check("conditions: a fleeing creature spends its turn running away", Math.abs(brute.position.y - hero.position.y) > was, true);
    }
    {
        const { f, hero, brute } = make();
        brute.conditions.set("fascinated", { slug: "fascinated", value: 1, source: hero.id, expiry: null });
        const { candidates } = await import("../sim/policy/greedy.mjs");
        brute.spec = { ...brute.spec, actions: [longsword, { id: "chant", kind: "custom", cost: 1, traits: ["concentrate"], candidates: () => [{ targets: [] }], score: () => 50, run: () => {} }] };
        brute.actionsLeft = 3;
        check("conditions: fascinated rules out concentrate actions", candidates(f, brute).some((c) => c.action.id === "chant"), false);
    }
    {
        const { f, hero } = make();
        applyEffects(f, hero, hero, [{ type: "condition", slug: "drained", value: 2 }]);
        check("conditions: drained 2 at 5th takes 10 Hit Points and 10 maximum", [hero.maxHp, hero.hp], [fighter().hp - 10, fighter().hp - 10]);
    }
    {
        // Condition averted: an ally's bonus to the hero's Will save, when it turns a failure into a success, is credited.
        const { f, hero, aide, brute } = make(9);
        let credited = 0;
        const scare = { id: "scare", kind: "save", save: "will", dc: 22, basic: false, damage: [], area: { type: "single" }, effects: { failure: [{ type: "condition", slug: "frightened", value: 2 }], criticalFailure: [{ type: "condition", slug: "frightened", value: 3 }] } };
        for (let i = 0; i < 200; i++) {
            hero.conditions.delete("frightened");
            hero.effects = [];
            addEffect(hero, { slug: "courage", modifiers: [{ domains: ["will"], value: 2, type: "status" }] }, aide.id);
            f.memo = new Map();
            saveAction(f, brute, { action: scare, targets: [hero] });
        }
        credited = f.telemetry.seat("aide").mitigated;
        check("conditions: a save bonus that keeps frightened off an ally is credited as Condition averted", credited > 0, true);
    }
    {
        const { f, hero, aide } = make();
        hero.conditions.set("frightened", { slug: "frightened", value: 2, source: "brute", expiry: null });
        applyEffects(f, aide, hero, [{ type: "remove", slug: "frightened" }], "clear-mind");
        check("conditions: taking frightened off an ally is credited to who took it off", [hero.conditions.has("frightened"), f.telemetry.seat("aide").mitigated > 0], [false, true]);
    }
    {
        const { f, hero, brute } = make(3);
        brute.conditions.set("stupefied", { slug: "stupefied", value: 4, source: hero.id, expiry: null });
        let lost = 0;
        for (let i = 0; i < 400; i++) if (f.stupefiedFails(brute, { spell: true, cost: 2 })) lost++;
        check(`conditions: stupefied 4 loses a spell on a failed DC 9 flat check, about 40% (${(lost / 4).toFixed(0)}%)`, lost > 120 && lost < 200, true);
    }
}

{
    // Damage avoided by position (#156): a Step out of a foe's reach, and the Stride it then spends, credited.
    const { candidates } = await import("../sim/policy/greedy.mjs");
    const archer = (over = {}) => fighter({ id: "archer", formation: "back", actions: [{ id: "bow", kind: "strike", attack: 15, damage: "1d8+2", type: "piercing", range: 100, traits: ["ranged"] }], ...over });
    const setUp = (foeReach = 5) => {
        const f = fightOf([archer()], [dummy({ id: "ogre", hp: 200, speed: 25, actions: [{ ...longsword, reach: foeReach }] })], 4);
        f.memo = new Map();
        f.round = 1;
        const [a, o] = f.combatants;
        a.position = { x: 0, y: 0 };
        o.position = { x: 0, y: 5 };
        a.actionsLeft = 3;
        o.actionsLeft = 3;
        return { f, a, o };
    };
    {
        const { f, a } = setUp(5);
        const front = setUp(5);
        front.a.spec = { ...front.a.spec, formation: "front", actions: [longsword] };
        check("avoided: an archer in a foe's reach is offered a Step back; a front-liner, or one a reach-10 foe still holds, is not",
            [candidates(f, a).some((c) => c.action.kind === "step"), candidates(front.f, front.a).some((c) => c.action.kind === "step"), candidates(setUp(10).f, setUp(10).a).some((c) => c.action.kind === "step")],
            [true, false, false]);
    }
    {
        const { f, a, o } = setUp(5);
        const { execute } = await import("../sim/engine/actions.mjs");
        const step = candidates(f, a).find((c) => c.action.kind === "step");
        execute(f, a, step);
        const kited = o.kitedBy;
        const before = f.telemetry.seat("archer").mitigated;
        f.turn(o);
        check("avoided: a foe left behind by a Step is kited, and the Stride it spends to close is credited to the archer",
            [kited, f.telemetry.seat("archer").mitigated > before], ["archer", true]);
    }
}

{
    // Targeting and protection by Priority (#159).
    const { priorityOf, choose } = await import("../sim/policy/greedy.mjs");
    const strong = (id, over = {}) => fighter({ id, actions: [{ ...longsword, damage: "4d8+10" }], ...over });
    // The glass cannon is harder to hit than the tank but drops in a few blows: expected damage picks the tank, Priority the glass.
    const f = fightOf([strong("glass", { hp: 40, ac: 20 }), strong("tank", { hp: 400, ac: 16 })], [dummy({ id: "ogre", hp: 300, actions: [longsword] })], 6);
    f.round = 1;
    f.memo = new Map();
    const [glass, tank, ogre] = f.combatants;
    glass.position = { x: 0, y: 0 };
    tank.position = { x: 10, y: 0 };
    ogre.position = { x: 5, y: 5 };
    check("priority: of two that would deal alike, the one that drops easier ranks first", priorityOf(f, glass) > priorityOf(f, tank), true);
    ogre.actionsLeft = 3;
    f.memo = new Map();
    check("priority: a foe with both in reach strikes the one with the higher Priority", choose(f, ogre)?.targets[0]?.id, "glass");
    f.targeting = "expected";
    f.memo = new Map();
    check("priority: with expected targeting it strikes the one it hits more (the lower AC), as before", choose(f, ogre)?.targets[0]?.id, "tank");
}
{
    const { choose } = await import("../sim/policy/greedy.mjs");
    const healer = fighter({ id: "healer", actions: [{ id: "mend", kind: "heal", cost: 1, formula: "30", range: 30 }] });
    const f = fightOf([healer, fighter({ id: "striker", hp: 100, actions: [{ ...longsword, damage: "6d8+10" }] }), fighter({ id: "plodder", hp: 100, actions: [{ ...longsword, damage: "1d4" }] })], [dummy({ id: "ogre", actions: [longsword] })], 2);
    f.round = 1;
    f.memo = new Map();
    const [h, striker, plodder] = f.combatants;
    striker.hp = 60;
    plodder.hp = 60;
    h.actionsLeft = 3;
    check("priority: of two allies wounded alike, the healer mends the one that contributes more", choose(f, h)?.targets[0]?.id, "striker");
}

{
    // Bodies block (#199): paths around foes, Tumble Through, credit for the body in the way, a party line.
    const G = await import("../sim/engine/grid.mjs");
    const wall = (n) => Array.from({ length: n }, (_, i) => dummy({ id: `w${i}`, hp: 100 }));
    const scene = (n, mover = {}) => {
        const f = fightOf([fighter({ id: "runner", speed: 25, ...mover })], [...wall(n), dummy({ id: "goal", hp: 100 })], 8);
        f.round = 1;
        f.memo = new Map();
        const runner = f.byId.get("runner");
        runner.position = { x: 0, y: 0 };
        // The runner is the enemy side's foe here: the wall stands across its way to the goal.
        wall(n).forEach((_, i) => { f.byId.get(`w${i}`).position = { x: (i - Math.floor(n / 2)) * 5, y: 10 }; });
        f.byId.get("goal").position = { x: 0, y: 25 };
        return { f, runner, goal: f.byId.get("goal") };
    };
    {
        const { f, runner, goal } = scene(3);
        const foeSquares = new Set([0, 1, 2].map((i) => `${(i - 1) * 5},10`));
        G.moveToward(f, runner, goal, 40, 5);
        check("bodies: a Stride goes round a line of foes rather than through it, and still arrives",
            [foeSquares.has(`${runner.position.x},${runner.position.y}`), G.inReach(runner, goal, 5)], [false, true]);
    }
    {
        const { f, runner, goal } = scene(3);
        const before = f.telemetry.seat("enemies").mitigated;
        G.moveToward(f, runner, goal, 20, 5);
        check("bodies: a foe stopped short of a target it would have reached straight credits the bodies in the way",
            [G.inReach(runner, goal, 5), f.telemetry.seat("enemies").mitigated > before], [false, true]);
    }
    {
        // Obstacles (#235): a wall is walked round, shot not through, and gives what stands behind it cover; difficult ground costs more.
        const { f, runner, goal } = scene(0);
        const wall = Array.from({ length: 7 }, (_, i) => ({ x: (i - 3) * 5, y: 10 }));
        const direct = G.pathFeet(f, runner, goal);
        const way = G.pathFeet(f, runner, goal, { route: true });
        const aside = { id: "aside", owner: "x", kind: "wall", squares: [{ x: 200, y: 200 }] };
        G.addObstacle(f, aside);
        // #207: a wall worth is priced from each foe's way round, walked again only where a wall touches it.
        check("obstacles: a way's route has its length, and a wall off it leaves the way as it was",
            [way.feet, way.squares.has(`${runner.position.x},${runner.position.y}`), way.squares.has("200,200"), G.pathFeet(f, runner, goal)], [direct, true, false, direct]);
        check("obstacles: a search held within fewer feet than the way finds none", G.pathFeet(f, runner, goal, { within: direct - 5 }), Infinity);
        G.removeObstacles(f, "x", "aside");
        const before = [G.lineOfEffect(runner, goal), G.coverBetween(runner, goal)];
        G.addObstacle(f, { id: "wall", owner: "x", kind: "wall", squares: wall });
        const round = G.pathFeet(f, runner, goal);
        check("obstacles: a wall cuts the line of effect, gives cover and lengthens the way round",
            [before, [G.lineOfEffect(runner, goal), G.coverBetween(runner, goal)], round > direct], [[true, 0], [false, 2], true]);
        {
            const { strikeSetup: setupOf } = await import("../sim/engine/actions.mjs");
            const bolt = { id: "bolt", kind: "strike", attack: 10, damage: "1d8", type: "piercing", range: 60 };
            const coverOn = (action) => setupOf(f, runner, action, goal).dcExtra.find((m) => m.slug === "cover")?.value ?? 0;
            check("cover: +2 against a shot, one step less with coverEase on the action", [coverOn(bolt), coverOn({ ...bolt, coverEase: 1 }), coverOn({ ...bolt, coverEase: 2 })], [2, 1, 0]);
        }
        G.moveToward(f, runner, goal, 60, 5);
        check("obstacles: a Stride goes round a wall and still arrives", [wall.some((s) => s.x === runner.position.x && s.y === runner.position.y), G.inReach(runner, goal, 5)], [false, true]);
        G.removeObstacles(f, "x", "wall");
        G.addObstacle(f, { id: "mud", owner: "x", kind: "difficult", squares: Array.from({ length: 25 }, (_, i) => ({ x: (i % 5) * 5 - 10, y: 5 + Math.floor(i / 5) * 5 })) });
        runner.position = { x: 0, y: 0 };
        check("obstacles: difficult ground costs 5 feet more a square", G.pathFeet(f, runner, goal) > direct, true);
    }
    {
        const { f, runner, goal } = scene(11, { skills: { acrobatics: 60 } });
        let tumbled = 0;
        const keep = f.tumble.bind(f);
        f.tumble = (c, foe) => (tumbled++, keep(c, foe));
        G.moveToward(f, runner, goal, 40, 5);
        check("bodies: too long a way round, it Tumbles Through the foe in the way", [tumbled, G.inReach(runner, goal, 5)], [1, true]);
    }
    {
        // A party line: a fighter closing on an ogre that threatens the party's cleric takes the square between them.
        const { priorityOf } = await import("../sim/policy/greedy.mjs");
        const f = fightOf([fighter({ id: "guard" }), fighter({ id: "sage", hp: 30, ac: 14, actions: [{ ...longsword, damage: "6d8+10" }] })], [dummy({ id: "ogre", hp: 300, actions: [longsword] })], 3);
        f.round = 1;
        f.memo = new Map();
        const [guard, sage, ogre] = f.combatants;
        sage.position = { x: 0, y: 0 };
        ogre.position = { x: 0, y: 15 };
        guard.position = { x: 25, y: 15 };
        G.moveToward(f, guard, ogre, 30, 5);
        check(`bodies: a party member closing on a foe takes the square between it and its most valuable ally (${JSON.stringify(guard.position)})`,
            guard.position.y < ogre.position.y && Math.abs(guard.position.x) <= 5, true);
    }
}

{
    // Time rewound (engine/rewind.mjs): the board, the round, the telemetry and a plugin's memory go back; the dice do not.
    const { Fight: Fr } = await import("../sim/engine/fight.mjs");
    const { makeCombatant: mk } = await import("../sim/engine/state.mjs");
    const { createRng: rngOf } = await import("../sim/lib/rng.mjs");
    const { dealDamage: hurt } = await import("../sim/engine/actions.mjs");
    const jab = { id: "jab", kind: "strike", attack: 12, damage: "1d8+4", type: "slashing", reach: 5, traits: [] };
    const man = (id, side, o = {}) => mk({ id, side, hp: 60, ac: 18, speed: 25, perception: 0, saves: { fortitude: 8, reflex: 8, will: 8 }, actions: [jab], ...o }, 0);
    const seen = [];
    const seerSpec = (ask, rewinds) => ({ perception: 100, rewinds, plugins: [{ id: "seer", on: { turnStart: ask, rewound: ({ fight, owner }) => seen.push([fight.round, owner.memory.mark ?? null]) } }] });
    {
        let used = false;
        const was = {};
        const seer = man("seer", "party", seerSpec(({ fight, owner, actor }) => {
            if (actor !== owner || used) return;
            if (fight.round === 2) {
                Object.assign(was, { hp: fight.combatants.map((c) => c.hp), dealt: fight.telemetry.seat("seer").effectiveDamage, at: JSON.stringify(fight.combatants.map((c) => c.position)) });
                owner.memory.mark = "second";
            }
            if (fight.round !== 3) return;
            used = true;
            owner.memory.mark = "third";
            hurt(fight, { actor: foe, target: owner, byType: new Map([["slashing", 5]]) });
            fight.rewind({ of: owner.id, ago: 1, after: () => Object.assign(was, { back: fight.combatants.map((c) => c.hp), then: fight.telemetry.seat("seer").effectiveDamage, there: JSON.stringify(fight.combatants.map((c) => c.position)) }) });
        }, {}));
        const foe = man("foe", "enemy", { hp: 400 });
        const f = new Fr({ party: [seer, man("ally", "party")], enemies: [foe], rng: rngOf(5), roundCap: 4 });
        const r = f.run();
        check("rewind: the board, the telemetry and the round are as they were when that turn began", [was.back, was.then, was.there, seen[0]], [was.hp, was.dealt, was.at, [2, null]]);
        check("rewind: the fight plays on from that turn to its own end", [r.outcome, r.rounds], ["timeout", 4]);
    }
    {
        // The whole encounter: a fallen ally stands again, and initiative is rolled anew with what an effect adds to it.
        let used = false;
        seen.length = 0;
        const seer = man("seer", "party", { ...seerSpec(() => {}, { fight: true }), perception: -50 });
        const ally = man("ally", "party", { hp: 1 });
        seer.spec.plugins[0].on.died = ({ fight, owner, target }) => {
            if (used || target !== ally) return;
            used = fight.rewind({ start: true, after: () => { ally.hp = ally.maxHp = 1000; owner.effects.push({ slug: "warned", initiative: 500, modifiers: [] }); } });
        };
        ally.spec.diesAtZero = true;
        const order = [];
        const f = new Fr({ party: [seer, ally], enemies: [man("foe", "enemy", { perception: 60 })], rng: rngOf(2), roundCap: 3, plugins: [{ id: "order", on: { turnStart: ({ actor, fight }) => order.push(`${fight.round}${actor.id}`) } }] });
        f.run();
        check("rewind: the encounter starts over with the fallen on their feet", [used, ally.dead, seen[0]?.[0], order.filter((x) => x === "1seer").length], [true, false, 0, 1]);
        check("initiative: an effect's bonus counts in the roll", order.at(-3), "3seer");
    }
}

{
    // Afflictions (#161): a poison's stages, its clock, virulence, its longest life, a second dose, immunity, its worth.
    const { afflictionValue, expose, tickAfflictions } = await import("../sim/engine/affliction.mjs");
    const venom = (over = {}) => ({
        slug: "venom", name: "Venom", feature: "venom", save: "fortitude", dc: 20, maxRounds: 6,
        stages: [{ damage: [{ formula: "5", type: "poison" }] }, { damage: [{ formula: "10", type: "poison" }], conditions: [{ slug: "enfeebled", value: 1 }] }], ...over,
    });
    /** A fight whose d20s fall as listed: the target saves at +0 against DC 20, so 20 crits, 19 fails and 5 fails critically. */
    const bench = (dice, over = {}) => {
        const f = fightOf([fighter()], [dummy({ hp: 1000, saves: { fortitude: 0, reflex: 0, will: 0 }, ...over })]);
        f.round = 1;
        f.memo = new Map();
        const list = [...dice];
        f.rng = { die: () => list.shift() ?? 11, next: () => 0.5 };
        return { f, maker: f.combatants[0], target: f.combatants[1] };
    };
    const lost = (t) => 1000 - t.hp;
    {
        const { f, maker, target } = bench([15, 15]);
        expose(f, maker, target, venom());
        const first = [lost(target), target.afflictions[0].stage];
        tickAfflictions(f, target);
        const idle = lost(target);
        tickAfflictions(f, maker);
        check("affliction: a failed save starts it; each round on its maker's turn another failure raises the stage", [first, idle, lost(target), valueOf(target, "enfeebled")], [[5, 1], 5, 15, 1]);
        check("affliction: its damage is credited to whoever made it", f.telemetry.seat("fighter").effectiveDamage, 15);
    }
    {
        const { f, maker, target } = bench([5, 20]);
        expose(f, maker, target, venom());
        const worst = [target.afflictions[0].stage, valueOf(target, "enfeebled")];
        f.rng = { die: () => 20, next: () => 0.5 };
        target.spec = { ...target.spec, saves: { fortitude: 0, reflex: 0, will: 0 } };
        tickAfflictions(f, maker);
        check("affliction: a critical failure starts at stage 2; once it ends its condition goes with it", [worst, target.afflictions.length, valueOf(target, "enfeebled")], [[2, 1], 0, 0]);
    }
    {
        const { f, maker, target } = bench([5, 15, 15], { saves: { fortitude: 6, reflex: 0, will: 0 } });
        f.rng = { die: (() => { const d = [2, 15, 15]; return () => d.shift() ?? 11; })(), next: () => 0.5 };
        expose(f, maker, target, venom({ virulent: true }));
        tickAfflictions(f, maker);
        const once = target.afflictions[0].stage;
        tickAfflictions(f, maker);
        check("affliction: a virulent one falls a stage only after two successes in a row", [once, target.afflictions[0].stage], [2, 1]);
    }
    {
        const { f, maker, target } = bench(Array(9).fill(15));
        expose(f, maker, target, venom({ maxRounds: 2 }));
        tickAfflictions(f, maker);
        tickAfflictions(f, maker);
        check("affliction: it ends at its maximum duration", [target.afflictions.length, lost(target)], [0, 15]);
    }
    {
        const { f, maker, target } = bench([15, 15]);
        expose(f, maker, target, venom());
        expose(f, maker, target, venom());
        check("affliction: a second dose raises the stage of the first", [target.afflictions.length, target.afflictions[0].stage], [1, 2]);
    }
    {
        const { f, maker, target } = bench([15], { iwr: { immunities: ["poison"] } });
        check("affliction: a creature immune to poison is not exposed", [expose(f, maker, target, venom()), lost(target), afflictionValue(f, maker, target, venom())], [null, 0, 0]);
        check("affliction: a toxicologist's reaches it as acid", [expose(f, maker, target, venom({ ignoresImmunity: true, typeFor: () => "acid" })), lost(target)], [1, 5]);
    }
    {
        // Worth, by hand: +0 against DC 20 — 50% critical failure (stage 2), 45% failure (stage 1), one round: 0.5 × 10 + 0.45 × 5.
        const { f, maker, target } = bench([]);
        check("affliction: its worth over one round is the stages' damage by their odds", round(afflictionValue(f, maker, target, venom(), { rounds: 1 }), 2), 7.25);
    }
}

{
    // The Alchemist against its guide (#161).
    const A = await import("../sim/classes/alchemist.mjs");
    const B = await import("../sim/classes/alchemist/bombs.mjs");
    const { stateOf, keepLargest } = await import("../sim/classes/alchemist/shared.mjs");
    const { toxicType } = await import("../sim/classes/alchemist/poisons.mjs");
    const { paizoItem } = await import("../sim/catalogue.mjs");

    // Every Default line can be taken: no feat before the one it needs.
    const broken = [];
    for (const subclass of A.meta.subclasses) {
        const since = new Map();
        for (let level = 1; level <= 20; level++) for (const f of A.build(level, { subclass }).notes.feats) if (!since.has(f)) since.set(f, level);
        if (since.size !== 11) broken.push(`${subclass}: ${since.size} feats`);
        for (const [f, level] of since) for (const need of paizoItem(f)?.prerequisites ?? []) {
            const slug = need.toLowerCase().replace(/\s+/g, "-").replace(/^efficient-alchemy$/, "efficient-alchemy-alchemist");
            if (slug !== "advanced-alchemy" && !(since.get(slug) < level)) broken.push(`${subclass}: ${f} at ${level} needs ${need}`);
        }
    }
    check("alchemist: every Default line takes eleven feats, each after what it needs", broken, []);
    check("alchemist: a pick whose prerequisite is missing is dropped", [...A.build(12, { picks: { 2: "smoke-bomb" } }).notes.feats].includes("uncanny-bombs"), false);

    const duel = (level, subclass, foe = {}, picks = {}) => {
        const f = fightOf([A.build(level, { subclass, picks })], [dummy({ hp: 5000, level, ...foe })], 11, { startDistance: 15 });
        f.round = 1;
        f.memo = new Map();
        const alchemist = f.combatants[0];
        f.emit("encounterStart", {});
        return { f, alchemist, foe: f.combatants[1] };
    };
    const packed = (x, group) => x.alchemist.spec.actions.filter((a) => a.group === group).map((a) => a.type);
    check("alchemist: a bomber's vials follow the foe's defences",
        [packed(duel(5, "bomber", { iwr: { weaknesses: { cold: 10 } } }), "vial")[0], packed(duel(5, "bomber", { iwr: { immunities: ["acid", "cold", "electricity"] } }), "vial")[0]], ["cold", "fire"]);
    check("alchemist: a ghost charge is packed only against void healing", [
        duel(5, "bomber").alchemist.spec.actions.some((a) => a.id === "aa-ghost-charge"),
        duel(5, "bomber", { iwr: { immunities: ["void", "poison", "mental"], weaknesses: { vitality: 10 } } }).alchemist.spec.actions.some((a) => a.id === "aa-ghost-charge")], [false, true]);
    {
        const { f, alchemist, foe } = duel(8, "bomber");
        const cfg = { level: 8, field: "bomber", feats: new Set(["debilitating-bomb", "sticky-bomb"]), int: 4 };
        const fire = stateOf(alchemist).spec.actions.find((a) => a.id === "qa-alchemists-fire");
        check("alchemist: against a foe that deals nothing Sticky Bomb outbids Debilitating Bomb", B.bestAdditive(f, alchemist, cfg, fire, foe).slug, "sticky-bomb");
        stateOf(alchemist).additiveRound = f.round;
        check("alchemist: one additive a round", B.bestAdditive(f, alchemist, cfg, fire, foe), null);
    }
    {
        const target = { persistent: [{ type: "fire", formula: "2" }, { type: "acid", formula: "2d6" }, { type: "fire", formula: "4" }] };
        keepLargest(target);
        check("alchemist: persistent damage of one type keeps the larger", target.persistent.map((x) => x.formula), ["4", "2d6"]);
    }
    {
        const foe = { spec: { iwr: { resistances: { fire: 5 }, weaknesses: { "splash-damage": 3 } } } };
        check("alchemist: splash meets a resistance by itself, and is met with the bomb's damage on a hit; splash weakness counts", [B.splashAlone(foe, "fire", 4), B.splashAlone(foe, "acid", 4), B.splashWithHit(foe, "fire", 4)], [0, 7, 7]);
    }
    check("toxicologist: a vial hurts a poison-immune creature with acid, and another with poison", [toxicType({ spec: { iwr: { immunities: ["poison"] } } }, "poison"), toxicType({ spec: {} }, "poison")], ["acid", "poison"]);
    {
        const f = fightOf([A.build(10, { subclass: "toxicologist" }), fighter()], [dummy({ hp: 5000, level: 10 })], 5);
        f.emit("encounterStart", {});
        const m = stateOf(f.combatants[0]);
        check("toxicologist: before the fight its poisons are on the fighter's blade and its own bolt", [m.coats.has("fighter"), !!m.own?.poison], [true, true]);
        const blade = fighter().actions[0];
        f.memo = new Map();
        f.emit("strike", { actor: f.combatants[1], target: f.combatants[2], action: blade, degree: 1 });
        const kept = m.coats.has("fighter");
        f.emit("strike", { actor: f.combatants[1], target: f.combatants[2], action: blade, degree: 2 });
        check("toxicologist: a miss keeps the poison, a hit spends it", [kept, m.coats.has("fighter")], [true, false]);
    }
    {
        const { alchemist } = duel(13, "mutagenist");
        check("mutagenist: from 13th both mutagens run from the first fight", alchemist.effects.filter((e) => e.slug.endsWith("-mutagen")).map((e) => e.slug).sort(), ["bestial-mutagen", "juggernaut-mutagen"]);
    }
    {
        // Miracle Worker: an ally dead this round stands up at 1 Hit Point, wounded.
        const f = fightOf([A.build(18, { subclass: "chirurgeon" }), fighter()], [dummy({ hp: 5000, level: 18 })], 5);
        f.emit("encounterStart", {});
        f.round = 1;
        f.memo = new Map();
        const [alchemist, ally] = f.combatants;
        ally.position = { x: alchemist.position.x + 5, y: alchemist.position.y };
        ally.hp = 0;
        ally.dead = true;
        f.emit("died", { target: ally });
        const action = alchemist.spec.actions.find((a) => a.id === "miracle-worker");
        const cand = action.candidates(f, alchemist)[0];
        action.run(f, alchemist, cand);
        check("alchemist: Miracle Worker brings back the newly dead at 1 Hit Point, wounded", [ally.dead, ally.hp, valueOf(ally, "wounded")], [false, 1, 1]);
    }
}

{
    // Per-class checks: every module in build/sim-checks (each batch adds its own).
    const fsx = await import("node:fs");
    const { runBuild } = await import("../sim/matrix.mjs");
    const seat = (id) => String(new URL(`../sim/classes/${id}.mjs`, import.meta.url));
    const dir = new URL("./sim-checks/", import.meta.url);
    for (const file of fsx.readdirSync(dir).filter((f) => f.endsWith(".mjs")).sort()) {
        const mod = await import(new URL(file, dir));
        // The orderings were written against the classic party, the synthetic Roster and expected-damage targeting; they test a class's own
        // mechanics, so they keep both.
        await mod.default({ check, runBuild: (o) => runBuild({ party: "classic", roster: "synthetic", targeting: "expected", gear: "none", rest: "short", ...o }), seat, near });
    }
}

{
    // A spare action (atoms, Task 11): more actions at the end of a turn, for the actions `only` accepts and nothing else.
    const lost = (spare) => {
        const fight = fightOf([fighter(spare ? { spare } : {})], [dummy()], 23);
        const [f, d] = fight.combatants;
        for (let i = 0; i < 300; i++) fight.turn(f);
        return { hp: 100000 - d.hp, left: f.actionsLeft, allowed: f.allowed };
    };
    const none = lost(null), longsword = lost({ actions: 1, only: (a) => a.id === "longsword" }), nothing = lost({ actions: 1, only: () => false });
    check("spare action: a spare Strike adds damage", longsword.hp > none.hp, true);
    check("spare action: a spare no action may use changes nothing", nothing.hp, none.hp);
    check("spare action: the turn ends with no actions and no restriction left", [longsword.left, longsword.allowed], [0, undefined]);
}

report("Simulator tests");
