# The Simulator

*An offline Monte Carlo combat engine that measures a class against Paizo's own classes. It is not part of the
module: `sim/` never reaches `module.zip`. The vocabulary is `CONTEXT.md` › The Simulator, and the reasons are in
`Docs/adr/0011-the-simulator-engine-lives-here-and-classes-plug-in.md`.*

## Running it

```sh
npm run test:sim                 # the rules core, closed-form checks, credit, a whole cell
SIM_TIMING=1 npm run test:sim    # …plus 10,000 fights over worker threads, timed
```

```js
import { runCell, vorp } from "./sim/run.mjs";
import { runCellParallel } from "./sim/parallel.mjs";

const test = runCell({ party, cell, trials: 2000, seed: 1 });              // one thread
const fast = await runCellParallel({ module: new URL("./my-cell.mjs", import.meta.url), trials: 10000 });
const score = vorp(test, baseline);                                          // the class against the replacement
```

A **cell** is one benchmark encounter repeated through an adventuring day:
`{ name, fights: 3, make(rng) → enemy specs, startDistance: 30, severe?, restMinutes? }`. For worker threads the
cell comes from a module whose export returns `{ party, cell, plugins?, roundCap? }`, because specs carry functions
and functions cannot be posted to a worker. Shards have fixed seeds, so the result depends on the seed and the
trial count, not on how many workers ran.

## The pieces

| File | What it is |
| --- | --- |
| `sim/rules/` | pf2e as pure functions: degrees (reusing `scripts/lib/degree.mjs`), MAP, incapacitation, stacking, conditions, damage with deadly, fatal and IWR |
| `sim/engine/state.mjs` | A combatant: the spec it was built from and its changing state. **The spec format is documented here** |
| `sim/engine/actions.mjs` | What each action kind does: strike, save, check, heal, buff, custom. **The action format is documented here** |
| `sim/engine/resolve.mjs` | One d20 against one DC, then Counterfactual credit over the helpers |
| `sim/engine/ev.mjs` | Exact expected values over the d20, from the same setup the real roll uses |
| `sim/engine/fight.mjs` | Initiative, turns, action loss and Shadow turns, dying, persistent damage. **The plugin events are listed here** |
| `sim/engine/day.mjs` | Fights in a row, slot rationing, Refocus and Treat Wounds between them |
| `sim/policy/greedy.mjs` | The default policy: score every legal action in hit-point equivalents, take the best |
| `sim/run.mjs`, `sim/parallel.mjs`, `sim/report.mjs` | Many days summarised, the same over worker threads, Markdown |

## What is measured, and how

- **KPIs**, per day: rounds to clear (mean over its fights, a timeout counting as the cap), party hit points lost
  (effective damage taken over the party's maximum, mean over fights), and whether anyone went down. Each is
  reported as mean, median, 10th percentile and standard deviation.
- **VORP**: the same cell with the class in the fourth seat and with the replacement there. The score is the mean of
  three improvements, in points out of 100: rounds saved as a share of the baseline's rounds, party hit points kept,
  and days that ended with nobody down.
- **Pillars**, per seat, per round fought:
  - Effective DPR stops at the hit points a target had; Raw DPR does not.
  - Contributed is Counterfactual credit earned on allies' rolls.
  - Mitigated is credit earned on enemies' rolls against the party, plus Shield Block, resistances and immunities.
  - Effective healing excludes overheal; revives are counted apart.
  - Action denial is counted in actions, priced by Shadow turn: the greedy plan with the actions, less the plan
    without.
- **Counterfactual credit** re-judges the same die without each helper's modifiers. Damage is rolled once and read at
  any degree, so the credit is the exact marginal damage. When several helpers moved one roll, Shapley values split
  it. Precision damage follows off-guard, so a flanker is credited the sneak attack it enabled.

## Known simplifications

Each one is a choice made to keep the engine fast and the results explainable. Any of them can be lifted when a
class turns out to depend on it.

- **Positions are one number.**
  - Distance is the gap between two positions.
  - Flanking means two melee foes are engaged with the target, with no geometry.
  - An area catches every foe within its size of its centre (the caster, for emanations, cones and lines).
  - Areas never catch allies.
- **Persistent damage from a Strike's crit** is the rolled value, fixed, rather than re-rolled each tick.
- **Shields** have Hardness but no Hit Points, and never break. Shield Block answers physical damage from Strikes.
- **Reactive Strike** answers move, manipulate and ranged actions that start within reach. A crit disrupts a
  manipulate action.
- **Grabbed** ends with its duration; there is no Escape action yet.
- **The policy is greedy**, deciding one action at a time. Its heuristic values steer play only and never decide
  credit. Threat and pressure are recomputed once per turn.
- **Spell slots** are rationed per fight: the slots left of each rank divided by the fights left, rounded up, plus one
  in a Severe fight.
- **Not modelled yet:** Hero Points, Recall Knowledge, hidden or undetected creatures from Stealth, and summons.

## Performance

About 1.7 s of CPU per 1,000 squad fights on one thread, after per-turn memoisation and cached degree tables.
`runCellParallel` spreads shards over the cores. On a 12-core machine shared with other load, 10,000 fights took
16–20 s of wall time. Run `SIM_TIMING=1 npm run test:sim` on an idle machine to measure it again.
