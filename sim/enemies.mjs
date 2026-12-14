/**
 * Synthetic enemies, built straight from GM Core's creature-building tables (`sim/data/gm-core-creatures.json`), and
 * the benchmark matrix they fill.
 *
 * Four archetypes, each a column choice per statistic, after GM Core's own roadmaps:
 *
 *   brute        low AC and Reflex, high HP and Fortitude, moderate attack, extreme damage; Brutal Sweep (2 actions)
 *   soldier      high AC, HP, Fortitude, attack and damage; Power Attack (2 actions)
 *   skirmisher   high AC and Reflex, moderate HP, high attack with an agile weapon, Speed 35
 *   spellcaster  low AC and HP, high Will and spell DC; a ranged spell attack and a limited-use area (2 actions)
 *
 * The signature two-action activities matter: losing one action to slowed or stunned locks a creature out of them,
 * which is what gives action denial its pf2e price. Gimmicks (regeneration, auras, immunities) are left out on
 * purpose, so a class is measured against the numbers rather than against one monster's trick.
 */
import TABLES from "./data/gm-core-creatures.json" with { type: "json" };
import { parseFormula } from "./rules/dice.mjs";
import { strike as strikeAction } from "./engine/actions.mjs";
import { strikeEV } from "./engine/ev.mjs";
import { distance } from "./engine/state.mjs";
import { bestiaryCell } from "./bestiary.mjs";

const ROADMAPS = {
    brute: { perception: "low", ac: "low", fortitude: "high", reflex: "low", will: "low", hp: "high", attack: "moderate", damage: "extreme", speed: 25 },
    soldier: { perception: "moderate", ac: "high", fortitude: "high", reflex: "moderate", will: "low", hp: "high", attack: "high", damage: "high", speed: 25 },
    skirmisher: { perception: "high", ac: "high", fortitude: "low", reflex: "high", will: "moderate", hp: "moderate", attack: "high", damage: "moderate", speed: 35 },
    spellcaster: { perception: "moderate", ac: "low", fortitude: "low", reflex: "moderate", will: "high", hp: "low", attack: "low", damage: "low", speed: 25 },
};

export const ARCHETYPES = Object.keys(ROADMAPS);

/** The row for a level, clamped to the tables' −1 to 24. */
export function row(level) {
    return TABLES.levels[String(Math.max(-1, Math.min(24, level)))];
}

/** One more weapon die than the formula has: a two-action power attack's extra die. */
function plusDie(formula) {
    const { dice, flat } = parseFormula(formula);
    const [first, ...rest] = dice;
    return { dice: [{ n: first.n + 1, faces: first.faces }, ...rest], flat };
}

export function enemy(archetype, level, id = `${archetype}-${level}`) {
    const map = ROADMAPS[archetype];
    if (!map) throw new Error(`Unknown archetype: ${archetype}`);
    const r = row(level);
    const strike = {
        id: "strike", kind: "strike", attack: r.attack[map.attack], damage: r.damage[map.damage],
        type: archetype === "skirmisher" ? "piercing" : "slashing", reach: 5,
        traits: archetype === "skirmisher" ? ["agile"] : [],
    };
    const actions = [strike];
    if (archetype === "brute") {
        actions.push({
            id: "brutal-sweep", kind: "custom", cost: 2, traits: ["attack"],
            /** One attack roll per engaged foe, up to two, counting as one attack for MAP. */
            candidates: (fight, actor) => {
                const engaged = fight.combatants.filter((o) => o.side !== actor.side && o.hp > 0 && !o.dead && distance(o, actor) <= 5);
                return engaged.length >= 2 ? [{ targets: engaged.slice(0, 2) }] : [];
            },
            score: (fight, actor, cand, state) => cand.targets.reduce((sum, t) => sum + strikeEV(fight, actor, strike, t, { attacksMade: state.attacksMade }), 0),
            run: (fight, actor, choice) => {
                for (const t of choice.targets) strikeAction(fight, actor, { action: strike, targets: [t] }, { attacksMade: actor.attacksMade, reaction: true });
                actor.attacksMade += 1;
            },
        });
    }
    if (archetype === "soldier") {
        actions.push({ ...strike, id: "power-attack", cost: 2, damage: plusDie(r.damage[map.damage]) });
    }
    if (archetype === "spellcaster") {
        actions.push({ id: "spell-ray", kind: "strike", attack: r.spellAttack.high, damage: r.area.unlimited, type: "fire", range: 60, traits: ["ranged", "manipulate"] });
        actions.push({
            id: "area-blast", kind: "save", cost: 2, dc: r.spellDC.high, save: "reflex", basic: true, damage: r.area.limited, type: "fire",
            area: { type: "burst", size: 10 }, range: 60, traits: ["manipulate"], frequency: { per: "encounter", max: 1 },
        });
    }
    return {
        id, name: `${archetype} ${level}`, side: "enemy", level, archetype,
        formation: archetype === "spellcaster" ? "back" : "front",
        hp: r.hp[map.hp], ac: r.ac[map.ac], speed: map.speed, perception: r.perception[map.perception],
        saves: { fortitude: r.saves[map.fortitude], reflex: r.saves[map.reflex], will: r.saves[map.will] },
        spellDC: r.spellDC.high, classDC: r.spellDC.moderate,
        reactions: archetype === "soldier" ? ["reactive-strike"] : [],
        actions,
    };
}

/**
 * The benchmark matrix: three topologies at Moderate (80 XP) and Severe (120 XP) for a party of four. Levels are
 * relative to the party's; a creature below −1 is clamped to −1, so at party level 1–3 a swarm is a little stronger
 * than its XP says — the report notes it.
 */
export const MATRIX = [
    { id: "boss-moderate", topology: "single boss", difficulty: "moderate", roster: [["soldier", 2]] },
    { id: "boss-severe", topology: "single boss", difficulty: "severe", severe: true, roster: [["soldier", 3]] },
    { id: "squad-moderate", topology: "squad", difficulty: "moderate", roster: [["brute", -2], ["soldier", -2], ["skirmisher", -2], ["spellcaster", -2]] },
    { id: "squad-severe", topology: "squad", difficulty: "severe", severe: true, roster: [["brute", -2], ["soldier", -2], ["skirmisher", -2], ["spellcaster", -2], ["brute", -2], ["skirmisher", -2]] },
    { id: "swarm-moderate", topology: "swarm", difficulty: "moderate", roster: Array.from({ length: 8 }, (_, i) => [i % 2 ? "skirmisher" : "brute", -4]) },
    // Severe's 120 XP as eight creatures 3 levels down rather than twelve 4 down: twelve bodies' action economy, with
    // areas capped by AREA_CAP, put the whole Band below the replacement from 10th level on.
    { id: "swarm-severe", topology: "swarm", difficulty: "severe", severe: true, roster: Array.from({ length: 8 }, (_, i) => [i % 2 ? "skirmisher" : "brute", -3]) },
];

export const BENCHMARK_LEVELS = [1, 5, 10, 15, 20];

/**
 * A matrix entry at a party level, as a cell `runCell` takes. A Moderate cell is a day of three such fights; a
 * Severe cell is one fight — the day's climax — with spell slots rationed as though two more were to come. Three
 * Severe fights back to back end in a TPK nearly every day, and a cell every class loses cannot tell them apart.
 */
export function cellFor(entry, partyLevel, { fights = entry.severe ? 1 : 3, startDistance = 30, roster = "synthetic" } = {}) {
    if (roster === "bestiary") return bestiaryCell(entry, partyLevel, { fights, startDistance });
    const specs = entry.roster.map(([archetype, offset], i) => enemy(archetype, partyLevel + offset, `${archetype}${i}`));
    const clamped = entry.roster.some(([, offset]) => partyLevel + offset < -1);
    return {
        name: `${entry.id} @ ${partyLevel}`,
        fights,
        startDistance,
        severe: !!entry.severe,
        budgetFights: 3,
        clamped,
        make: () => specs.map((s) => ({ ...s })),
    };
}
