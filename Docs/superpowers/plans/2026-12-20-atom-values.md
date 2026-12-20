# Atom Values Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task, inline and one task at a time. Do not use sub-agents: the user has ruled them out for this project. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Simulator say what every single effect of a class is worth, so that homebrew and official classes can be balanced effect by effect.

**Architecture:** Five phases, each useful by itself: remove whole features, record what each small effect did (the Ledger), measure what an effect is worth in general (the Price book), split official classes into layers (the Power budget), and give agents cards and tools to design with. Nothing here changes how a fight is played.

**Tech Stack:** Node.js 22 or later, plain ES modules, no dependencies. GitHub Actions for long runs (`.github/workflows/spread-run.yml`). Two repositories: `isaacs-pf2e-automation` (engine, `sim/`) and `isaacsHBPF2e` (homebrew class specs, `sim/`).

**Spec:** The "Agreed decisions" section of this document. It records what the user agreed on 2026-12-20. Background reading: `Docs/simulator.md`, `CONTEXT.md` › The Simulator, ADRs 0011 to 0013.

## Agreed decisions

1. **Exchange rates.** Five rates turn Hit Points into VORP: damage, help to allies, protection, healing and denial. Each has its own value per level and fight type. They are estimates. The measured loss of a removal is the truth.
2. **Healing.** "HP lost" counts damage taken, so healing never lowers it. The score stays as it is for now. A second version, using the deepest HP deficit of each fight, is shown beside it, and the user decides from the numbers.
3. **The Atom.** One rule effect on one creature. Each Atom gets two values: what it did (gross), and how much better that was than spending the same actions on the basics (net). Net is the one to balance with, and it is worked out in VORP.
4. **Combinations.** "Works with others" is split into three: competition for actions, bonuses that don't stack, and real synergy. The first two are measured and synergy is what remains. This is done only for each class's biggest features.
5. **Price book.** Atoms are added one at a time to a plain character, varying duration, targets, delivery and frequency. Action cost is a tax that is subtracted. The plain characters are the current warrior and a new caster.
6. **Parties.** Only Atoms that depend on allies (buffs, healing, flanking) are priced in three parties. The rest use the Reference party.
7. **Precision.** The smallest effect worth measuring is 0.5 VORP. Every value carries a margin of error. Anything smaller reads "too small to measure", never zero.
8. **Power budget.** All 29 official classes are split into basic numbers, class features and feats.
9. **Decision-making.** Measured prices are not fed back into the policy automatically. Abilities used too little or too much are flagged, and the policy changes only with a new Band.
10. **Swinginess.** Bad days and party wipes are reported against the official classes, next to the verdict but not part of it.
11. **Order.** Feature removal and the brief first, then the Ledger, the Price book, the Power budget and the agent tools.
12. **Agents.** The results are also published in a form agents can search and calculate with, to design new feats, features and spells or adjust existing ones. Agents propose; the user decides.

Paizo's range (the Band) stays the verdict.

## What we already know

Quick tests on 2026-12-20 give reference points.

**Exchange rates.** On Band v4, one HP of damage per round is worth 0.94 VORP at level 5 and 0.23 at level 20. One HP of healing is worth 0.13 and 0.00 at the same levels. Ways to fit the rates, each checked on classes left out, with the average miss per cell in VORP points:

| Fit | Explains | Stargazer | Assimilator | Saint | Soulbound |
| --- | ---: | ---: | ---: | ---: | ---: |
| Never negative, with an intercept | 66% | 7.8 | 4.3 | 4.1 | 2.3 |
| The same, without an intercept | 59% | 9.5 | 5.6 | 4.9 | 2.4 |
| With an intercept and toughness from the sheet | 64% | 7.2 | 3.3 | 3.7 | 2.2 |

**Pairing days.** Against two separate runs, one dice stream a day cut the variance of +1 to attack by 2.1 (boss, level 5), 1.5 (squad, 10) and 4.1 (swarm, 15), and of +10 Speed by 1.4, 1.5 and 2.4. A new stream each turn: 3.2, 1.6, 8.5 and 2.1, 1.6, 3.2.

With 600 days per cell, a difference over all 30 cells should have a margin of about ±0.4, and one level alone about ±0.9.

## Global Constraints

- Long runs go through GitHub Actions (`spread-run.yml`). Local runs are for quick checks only.
- One task at a time, inline, without sub-agents. One pull request per task, merged with `gh pr merge <n> --merge` after CI passes, before the next starts. No `--admin`.
- No commit, pull request or trailer credits Claude or Anthropic.
- No class rule changes. This plan measures; balancing comes later and is the user's decision.
- The fights must not change. With every new option off, a run gives the same KPIs, seats and VORP as before. Only new fields may appear.
- Anything the homebrew specs use from the engine must be optional: homebrew CI builds them against automation v1.11.0.
- All randomness goes through `sim/lib/rng.mjs`. `Math.random` is never called.
- Run GitNexus `impact` before editing a symbol. Warn the user on HIGH or CRITICAL; confirm UNKNOWN with a text search.
- Any change under `sim/` invalidates the whole run cache, so merge engine changes before a phase's long run. Generated results (`rates`, `prices`, `precedents`) and `sim/index/` are left out of the engine's hash (`engineVersion`), as `band.json` already is.
- New terms go into `CONTEXT.md` in the task that introduces them, without implementation details.
- Reports for the user are standalone offline HTML files, checked at 390 px wide and sent with SendUserFile.

## Review Focus

The likeliest ways to get a wrong number without an error:

1. **A removed feature gets replaced.** A strong one can then look weak, so the report must show what was used in its place (pinned in Task 2).
2. **Time is rewound.** The Stargazer can undo part of a fight. Atom records from the undone turns must disappear with them (pinned in Task 6).
3. **A companion or summon acts.** Its effects belong to its owner's seat and the owner's feature, not to nobody (pinned in Task 6).
4. **A condition is renewed before it ends.** Its rounds must be counted once, not twice (pinned in Task 7).
5. **Two runs don't match.** Paired runs of different lengths, levels or fights must not be compared (pinned in Task 1).

## How every task runs

1. Write the checks first. Run them and see them fail: `npm run test:sim` for the engine, `npm run check:sim` for homebrew specs.
2. Implement, and run them again.
3. Finish with `npm test`, `detect_changes`, one commit, one pull request, and the merge.

The steps below list only what is particular to each task. `build/test-sim.mjs` picks up new files in `build/sim-checks/` by itself.

---

# Phase 1: what each feature is worth

### Task 1: Paired days with separate dice

An untested draft is on the local branch `claude/sim-paired-days`. It uses one stream per day. Replace that with keyed streams.

**Files:**
- Modify: `sim/lib/rng.mjs`, `sim/run.mjs`, `sim/engine/day.mjs`, `sim/engine/fight.mjs`, `sim/bench.mjs`, `sim/setup.mjs`, `sim/cli.mjs`
- Modify: `Docs/simulator.md`
- Test: `build/test-sim.mjs`

**Interfaces:**
- Produces: the `--paired` option, stored as `paired: true` in a cell's arguments only when asked for.
- Produces: `createKeyedRng(seed, day)` with the usual `next`, `die`, `pick` and `fork`, plus `at(fight, round, slot)`. Each key has two streams: d20s, and everything else. `slot` is the creature's place in the fight's starting list; 0 is for drawing the encounter and initiative.
- Produces: `result.days = { ttk, attrition, peak, left, failed, tpk }`, arrays with one entry per day, only on paired runs. `peak` and `left` are defined in Task 10 and start as empty arrays.
- Produces: `pairedDelta(test, base, rounds) → { delta, se, n }`, where `rounds` is the Replacement's mean rounds.

- [ ] **Step 1: Write the checks**

```js
check("paired days: a Build against itself differs by nothing", [same.delta, same.se], [0, 0]);
check("paired days: the gain is the difference of the two scores", near(gain.delta, vorp(p2, p1).score, 1e-9), true);
check("paired days: an ordinary run keeps no days", "days" in plain, false);
check("paired days: another length or another fight is refused", [throws(() => pairedDelta(short, p1, 3)), throws(() => pairedDelta(other, p1, 3))], [true, true]);
check("paired days: the worker count changes nothing", JSON.stringify(one.days), JSON.stringify(three.days));
check("keyed dice: extra rolls in one turn leave the next turn's alone", nextTurnRolls(extra), nextTurnRolls(none));
check("keyed dice: both runs meet the same monsters", monstersOf(p2), monstersOf(p1));
```

`p1` is the fixture party over 400 paired days, `p2` the same with +1 AC on the fourth seat, `short` has 200 days, and `other` is another cell. `one` and `three` are 600 days over 1 and 3 workers.

- [ ] **Step 2: Implement.** The fight calls `rng.at(…)` at its start and at the start of every creature's turn, if the generator has it. A key is hashed into a seed for `createRng`. An ordinary run keeps its single generator, exactly as today.
- [ ] **Step 3: Prove nothing else moved.** Run `npm run sim -- fighter --levels 5 --cells boss-moderate --trials 500 --no-band` on `main` and on the branch. Expected: identical reports.
- [ ] **Step 4: Measure the gain** on the cells of "What we already know". It must be at least as good as a new stream each turn. Then try keying by who rolls as well as whose turn it is, and keep that only if it cuts variance by 20% more. Settle it now: a later change would break comparisons.
- [ ] **Step 5: Document `--paired`** in `Docs/simulator.md` and the header of `cli.mjs`.

### Task 2: Removal runs

**Files:**
- Create: `sim/removal.mjs`
- Modify: `sim/cli.mjs` (`--removal`), `CONTEXT.md`
- Test: `build/test-sim.mjs`

**Interfaces:**
- Consumes: `pairedDelta`, `runFamily` (`sim/family.mjs`).
- Produces: a removal spec is an ordinary spec whose subclasses are named `<subclass>~<what is gone>`, with `<subclass>~base` first for each subclass.
- Produces: `readRemovals(family) → [{ subclass, cut, loss, margin, byLevel: { [level]: { loss, margin } }, byCell: { [cell]: { loss, margin } }, instead: [{ feature, gain }] }]`, sorted by loss.
- Produces: `verdictOf(loss, margin) → "measured" | "too small to measure"`.

- [ ] **Step 1: Write the checks**, using hand-made family rows:

```js
check("removal: the loss is base minus cut", r.loss, 4);
check("removal: cells weigh the same in the average", r.byLevel[5].loss, 6);
check("removal: the margin is 1.96 standard errors", near(r.margin, 1.96 * se, 1e-9), true);
check("removal: what took its place is named", r.instead[0], { feature: "Strike", gain: 8 });
check("removal: under half a point is not called zero", verdictOf(0.3, 0.4), "too small to measure");
check("removal: a clear loss is measured", verdictOf(3, 0.5), "measured");
check("removal: a run without its base is refused", throws(() => readRemovals(noBase)), true);
```

- [ ] **Step 2: Implement `readRemovals` and `verdictOf`.**
  - Loss is the mean of the cells' paired differences. Its standard error is the square root of the summed squared cell errors, divided by the number of cells.
  - `instead` lists up to three features whose credit per round rose most when the feature went, averaged over the cells.
  - A value is "measured" when its size is at least 0.5 and larger than its margin. Everything else is "too small to measure".
- [ ] **Step 3: Add `--removal` to the command.** It implies `--paired` and `--family`, defaults to 600 trials, and writes a Markdown table: feature, loss, margin, the five levels, and what took its place. `--json` keeps the raw rows.
- [ ] **Step 4: Add the term to `CONTEXT.md`:** "**Removal**: A Build with one thing taken away, measured against the same Build whole. What a feature is worth to its class."

### Task 3: What can be taken from each homebrew class

A draft is on the local homebrew branch `claude/sim-ablation`: 120 versions, all of which build at all five levels.

**Files:**
- Create: `sim/removal/{wrap,saint,soulbound,stargazer,assimilator}.mjs`
- Modify: `sim/{saint,soulbound,stargazer,assimilator}.mjs`, `sim/saint/plugin.mjs`, `sim/assimilator/core.mjs`
- Test: `build/check-sim-spec.mjs`

**Interfaces:**
- Produces: `build(level, { picks: { cut: ["<switch>"] } })` on each homebrew spec. No `cut` means the normal Build.
- Produces: in `wrap.mjs`, `removals(mod, cuts) → { meta, build }`, `feats(line)` and `act(...names)`.

The removals to offer:

| Class | Subclasses | What is taken away |
| --- | --- | --- |
| Saint | Aries | Each feat, the Sky, Star Guard, all Techniques, Stardust Revolution, the crystal Techniques, Arayashiki, the Seventh Sense |
| Saint | Leo, Libra | The Sky, all Techniques, and each one's main attacks |
| Soulbound | Zangetsu | Each feat, any release, Full Release, Rising Pressure, the fear aura, both Flash Steps, Getsuga Tenshō, Sōkotsu, Kidō |
| Soulbound | Antithesis | Any release, Full Release, Licht Regen |
| Stargazer | Broken Thread | Each feat and Augury, Portent, Portent with its feats, Fortune's Thread, Chart the Course, The Last Thing You See, all rewinds, all Auguries, the Path's rerolls, cantrips |
| Assimilator | Purple | Each feat, all Substrates, gems, metals, Amethyst, Cobalt, Instinct clauses, Bonds, Apotheosis, Symbiotic Reflex, the Mass feats, the Depth feats |
| Assimilator | Red | Instinct clauses, all Substrates, Ruby, Perfect Organism |

- [ ] **Step 1: Write the checks**

```js
// for every class and level 1, 5, 10, 15, 20
check(`${id}: the base of its removals is the Build itself`, textOf(base), textOf(normal));
// for every removal
check(`${id} ${cut}: something is really gone at some level`, changesSomewhere(cut), true);
// level 20, one fight of each shape
check(`${id} ${cut}: the fight ends within its 10 rounds`, outcome !== undefined, true);
```

`textOf` is the engine's `stable()` text of the spec, with the `cut` label left out. The last one catches endless loops.

- [ ] **Step 2: Implement.** A switch works in one of three ways: drop actions by feature name, pass `none` to a feat Slot, or turn off one setting the plugin already reads. A switch never edits numbers.
- [ ] **Step 3: Label every version** with `spec.cut`, so the run cache can't mistake two of them for one another.
- [ ] **Step 4: Check both engines.** Run `npm run check:sim` against the sibling checkout, then with `AUTOMATION_PATH` pointing at v1.11.0. Expected: both pass.

### Task 4: The removal run

**Files:**
- Create (homebrew): `Docs/sim/{saint,soulbound,stargazer,assimilator}-removal.md`

**Interfaces:**
- Produces: the JSON rows of each run, kept for Task 11.

- [ ] **Step 1: Quick local check:** one class, level 20, one cell, 40 trials.
- [ ] **Step 2: Start four runs**, one per class:

```sh
gh workflow run spread-run.yml --repo zarex97/isaacs-pf2e-automation --ref main -f tool=sim -f shards=20 \
  -f homebrew-ref=main -f command="isaacsHBPF2e/sim/removal/saint.mjs --removal --trials 600 --out report/saint-removal.md --json report/saint-removal.json"
```

- [ ] **Step 3: Download each report** as soon as it finishes (`gh run download <id> -n report`). Rerun failed shards with `gh run rerun <id> --failed`.
- [ ] **Step 4: Sanity checks.** Each must hold, or be explained before moving on:
  - The base score is within 1 point of the class's published family report.
  - Removing all feats costs more than removing any one of them.
  - Removing "any release" or "all Substrates" is among that class's largest losses.
  - A removal that *gains* 1 point or more is listed as a finding. It is either a bad default or a policy mistake.
- [ ] **Step 5: Put feats in context.** Removing a feat compares it with an empty Slot, which flatters it. Beside each feat's loss, show its lead over the next best option from the class's Swaps report, where one was measured.
- [ ] **Step 6: Measure the overlaps.** For each class, take the five largest removals that can be combined, and run the ten pairs at 600 days. Add them as `a+b` versions in `sim/removal/`. The overlap of a pair is the two single losses added, less the loss with both gone.
- [ ] **Step 7: Commit the four reports and merge.**

### Task 5: The brief on the four homebrew classes

**Files:**
- Create: `C:\Users\isaac\Downloads\homebrew-brief-<date>.html`, and the same text as Markdown

**Interfaces:**
- Consumes: the four removal reports, the family reports, and `sim/data/band.json`.

- [ ] **Step 1: Find each class's closest official classes in two ways.**
  - *By numbers:* the distance between the five pillars, each divided by its spread over the official classes, plus the distance between the score shapes over levels and fights.
  - *By play:* the official class whose main mechanic does the same job, argued from the text of both.
  - Where the two differ, name both and say why.
- [ ] **Step 2: Write each class's section in this order:** the verdict in two sentences; what earns its points, ranked by removal loss with margins; at which levels; which features overlap; its strongest subclass against the typical one; its closest sibling and what that class pays for the same power; what to look at first when balancing.
- [ ] **Step 3: Check every number** against the reports. A feature "too small to measure" is never described as useless.
- [ ] **Step 4: Check the length** (1,000 to 1,500 words per class), send it, and go on to Phase 2.

---

# Phase 2: the Ledger

### Task 6: Atoms, and the Ledger that records them

**Files:**
- Create: `sim/atoms/atom.mjs`, `sim/atoms/ledger.mjs`, `build/sim-checks/atoms.mjs`
- Modify: `sim/engine/state.mjs` (Telemetry), `sim/engine/actions.mjs`, `sim/engine/resolve.mjs`, `sim/engine/fight.mjs`, `sim/rules/conditions.mjs`, `sim/run.mjs`, `sim/cli.mjs` (`--ledger`)
- Modify: `CONTEXT.md`; create `Docs/adr/0014-atoms-explain-the-band-decides.md`

**Interfaces:**
- Produces: `KINDS = ["damage", "persistent", "modifier", "condition", "actions", "movement", "temp-hp", "healing", "reroll", "reduction", "other"]`.
- Produces: an Atom is `{ kind, slug, size, type, delivery, targets, duration, cost, resource, limit }`. `delivery` is `auto`, `strike`, `save`, `check` or `reaction`. `targets` is the number aimed at. `duration` is in rounds, or `fight`.
- Produces: `atomOf(effect, action) → Atom`, `atomKey(atom) → string` (stable, readable, the same for equal Atoms), and `describe(atom) → string`, such as "frightened 1, Will save, 1 target, 1 round".
- Produces: the Ledger, a plain nested object (no class instance: the rewind code would keep an instance whole instead of restoring it), and functions that change it: `used(ledger, seat, feature, key)`, `landed(…)`, `triggered(…)`, `changed(…)`, `credit(ledger, seat, feature, key, pillar, amount, round)` and `waste(ledger, seat, feature, key, why, amount, other)`. `why` is `overkill`, `overheal`, `unused`, `stackedUnder` or `stackedOver`. Later tasks write these as `Ledger.used` and so on.
- Produces: `telemetry.ledger`, present only with `--ledger`, and `result.ledger[seat][feature][key]`, per round fought.

- [ ] **Step 1: Write the checks**

```js
check("atom: equal effects from two classes share a key", atomKey(bardFear), atomKey(saintFear));
check("atom: a bigger condition is another Atom", atomKey(fear1) === atomKey(fear2), false);
check("atom: it reads as a sentence", describe(fear1), "frightened 1, Will save, 1 target, 1 round");
check("ledger: a feature's Atoms add up to its credit", near(sumOfAtoms, featureCredit, 1e-6), true);
check("ledger: a seat's Atoms add up to its pillars", near(sumOfSeat, pillars, 1e-6), true);
check("ledger: off, the result has none", "ledger" in plain, false);
check("ledger: on, the fights are the same", withLedger.kpis, plain.kpis);
check("ledger: a rewound turn leaves nothing behind", afterRewind, beforeTurn);
check("ledger: a companion's Atoms are its owner's", Object.keys(companionLedger), ["seat4"]);
```

The two sums run over a fixture fight and over one real class from each family: fighter, bard, champion, summoner, kineticist.

- [ ] **Step 2: Implement `atom.mjs`.** An effect that matches no kind becomes `other`, with its feature's name as the slug, so nothing disappears silently.
- [ ] **Step 3: Implement `ledger.mjs`** and keep the object in `Telemetry`.
- [ ] **Step 4: Pass the Atom along.** Every place that now records a `feature` with an amount also passes the Atom's key: effects, conditions and persistent damage store it next to `feature`, and `Telemetry.add` takes it as an optional last argument.
- [ ] **Step 5: Count the four stages.**
  - *Used:* the action was taken, once per target.
  - *Landed:* the effect was put on a creature, or the roll succeeded.
  - *Triggered:* it took part in a later roll or turn.
  - *Changed:* that roll's degree, or that turn's plan, was different because of it.
- [ ] **Step 6: Write ADR 0014.** The decision: Atoms explain, the Band decides. Rejected: adding Atom values into a score, because effects overlap.
- [ ] **Step 7: Add "Atom" and "Ledger" to `CONTEXT.md`.**
- [ ] **Step 8: Compare speed.** A squad cell at level 10, 500 days, with and without `--ledger`. If it is more than 1.5 times slower, record only the tested seat.

### Task 7: Rerolls, stacking, waste and movement

**Files:**
- Modify: `sim/engine/resolve.mjs`, `sim/engine/actions.mjs`, `sim/engine/fight.mjs`
- Modify (homebrew): `sim/stargazer/core.mjs`, `sim/engine.mjs`
- Test: `build/sim-checks/atoms.mjs`, homebrew `build/check-sim-spec.mjs`

**Interfaces:**
- Consumes: `Ledger.waste`, `Ledger.credit`.
- Produces: a plugin that changes a die on `rollRolled` adds `{ source, feature, atom, die }` to `rolled.changes`, in order. The engine does the crediting.
- Produces: `creditsRerolls = true`, exported by `sim/engine/resolve.mjs`. Homebrew reads it through its own `sim/engine.mjs` as an optional door.
- Produces: waste `stackedUnder` (this Atom was covered by another) and `stackedOver` (it covered someone else's), each naming the other Atom.
- Produces: `Ledger.inside(…)`: the part of a character's own damage that came from its own bonus or reroll. It is shown, but never added to the totals, since the damage already counts there.

- [ ] **Step 1: Write the checks**

```js
// a miss on 7; the reroll gives 11; a bard's +1 makes it a hit for 20
check("reroll: shared with the bonus that made it hit", [credit.stargazer, credit.bard], [10, 10]);
check("credit: never more than the roll gained", near(sumOfCredit, worthWithAll - worthWithNone, 1e-9), true);
check("reroll: alone, it earns the whole change", credit2.stargazer, 13);
check("own bonus: shown inside, not added", [own.inside > 0, totalsWith(own) === totalsWithout(own)], [true, true]);
check("stacking: both sides are told", [bard.stackedUnder, saint.stackedOver], [{ saintAtom: 13 }, { bardAtom: 13 }]);
check("stacking: a roll neither could change wastes nothing", quiet.stackedUnder, {});
check("waste: damage past 0 Hit Points", w.overkill, 7);              // 12 damage on a creature with 5 left
check("waste: healing past the maximum", w.overheal, 4);
check("waste: rounds left on a creature that died", w.unused, 2);     // 3 rounds given, dead after 1
check("a condition renewed in its second round counts its rounds once", lasted, 3);
check("movement: a shoved foe's extra Stride is credited to the shove", near(m.denialValue, shadow, 1e-9), true);
check("movement: permanent Speed that saves a Stride is credited", monk.movement > 0, true);
check("movement: Speed that saves nothing earns nothing", adjacent.movement, 0);
check("persistent damage: every tick goes to the Atom that set it", ticks, 3);
```

- [ ] **Step 2: Put rerolls in the Shapley split.** Each entry of `rolled.changes` is one more participant, beside the helpers. A combination's die is the last change it contains, or the original die. The total shared is the worth with everyone less the worth with no one.
- [ ] **Step 3: Implement stacking waste.** When the stacking rules leave a modifier out, judge the roll without the winner, with and without the loser. The difference is recorded on both.
- [ ] **Step 4: Stop the double count.** The Stargazer's own `rewrite` credits an estimate. When the engine reports `creditsRerolls`, it fills `rolled.changes` instead. On v1.11.0 it keeps its estimate.
- [ ] **Step 5: Implement saved movement.** Compare the Strides needed with the creature's real Speed and reach against 25 feet and 5 feet. Credit each Stride saved at the shadow price of one action. A spec may name the source with `speedFrom` or `reachFrom`; otherwise it goes under "Speed" or "reach". Like `inside`, it is shown but not added to the totals, because the damage it made possible already counts.
- [ ] **Step 6: Prove the fights are unchanged** for the fighter, the bard and the Stargazer: same KPIs and VORP, only the credit differs.
- [ ] **Step 7: Run both repositories' tests.** Merge the engine first.

### Task 8: What the same actions were worth

**Files:**
- Create: `sim/atoms/basics.mjs`
- Modify: `sim/engine/actions.mjs` (at the start of an action), `sim/atoms/ledger.mjs`
- Test: `build/sim-checks/atoms.mjs`

**Interfaces:**
- Produces: `planValue(fight, actor, actions, attacksMade, { allowed })`, the existing function with an optional list of allowed actions.
- Produces: `basicsOf(spec) → action[]` and `basicWorth(fight, actor, cost) → number`, in HP of damage.
- Produces: `Ledger.spent(seat, feature, { actions, reactions, focus, slots, basic })`.

The basics of a character are Stride, its Strikes that use no resource and have no limit, and its damaging cantrips under the same conditions.

- [ ] **Step 1: Write the checks**

```js
check("basics: a wizard's are its cantrips and Stride", kindsOf(basicsOf(wizard)), ["cantrip", "stride"]);
check("basics: a focus spell is not basic", basicsOf(monk).some((a) => a.resource), false);
check("basics: out of reach, two actions are a Stride and a Strike", near(basicWorth(far, fighter, 2), closeAndStrike, 1e-9), true);
check("basics: a second attack is compared with a second attack", near(basicSecond, strikeEVatMinus5, 1e-9), true);
check("basics: a free action costs nothing", spentFree.basic, 0);
```

- [ ] **Step 2: Implement.** The worth is read when the action starts, at the creature's current attack count and position.
- [ ] **Step 3: Don't subtract here.** A hit point healed is not a hit point dealt, so the Ledger keeps the gross by pillar and `basic` apart. Net value is worked out in VORP in Task 11.
- [ ] **Step 4: Keep limited resources separate.** Reactions, focus points and spell slots are counted, not priced. Reports give value per use of each.

### Task 9: Abilities used too little or too much

**Files:**
- Modify: `sim/policy/greedy.mjs` (`choose`), `sim/atoms/ledger.mjs`
- Test: `build/sim-checks/atoms.mjs`

**Interfaces:**
- Produces: `Ledger.offered(seat, action)`, `Ledger.chosen(seat, action)`, `rarelyUsed(ledger)` and `overused(ledger, net)`, both returning `[{ action, offered, chosen }]`.

- [ ] **Step 1: Write the checks**

```js
check("audit: offered on half the turns and never taken is flagged", rarelyUsed(a).map((x) => x.action), ["war-cry"]);
check("audit: seldom offered is not flagged", rarelyUsed(b), []);
check("audit: taken often and worth less than the basics is flagged", overused(c, net).map((x) => x.action), ["flourish"]);
check("audit: pricing a turn is not an offer", offersDuringPricing, 0);
```

- [ ] **Step 2: Implement.**
  - *Too little:* offered on at least 20% of its owner's turns, chosen on fewer than 5% of those.
  - *Too much:* chosen on at least 20% of its owner's turns, with a net value below zero by more than its margin.
  - An offer counts once per turn. Plans that are only being priced don't count (`isPricing()`).

### Task 10: A Band that keeps more, and the exchange rates

This comes before the Ledger report, which needs the rates.

**Files:**
- Modify: `sim/run.mjs`, `sim/engine/day.mjs`, `sim/engine/state.mjs`, `sim/band.mjs`, `sim/band-cli.mjs`, `sim/report.mjs`
- Create: `sim/atoms/rates.mjs`, `sim/data/rates.json` (generated)
- Test: `build/test-sim.mjs`, `build/sim-checks/atoms.mjs`

**Interfaces:**
- Produces: the KPI `peak`: the largest share of the party's maximum HP missing at any moment of a fight, averaged over the day's fights. Also `left`: the share still missing when the next fight starts, reported apart.
- Produces: `vorpPeak(test, baseline)`, the score with `peak` in place of HP lost.
- Produces: `badDays(result, baseline) → { p10, worst }`. `p10` is the 10th percentile of each day's tempo and HP lost, without the "someone down" part. `worst` is the mean full score of the worst 10% of days.
- Produces: in `band.json`, per class and cell, `{ score, scorePeak, p10, worst, down, tpk, pillars }` beside today's `members`, which stays as it is.
- Produces: `fitRates(rows) → { [level]: { [cell]: { damage, help, protection, healing, denial, toughness, r2, unreliable: [] } } }` and `toVorp(pillars, rates) → { value, error }`.

Why `peak`: simply taking healing off the damage would reward a party that heals just before the last monster falls. Why `p10` leaves out "someone down": it is all or nothing and worth 33 points, so a class dropping someone on 11% of days would look far worse than one at 9%.

- [ ] **Step 1: Write the checks**

```js
check("peak: 60 taken in two halves with 30 healed between is 30 of 100", k.peak, 0.3);
check("peak: healing after the last blow changes nothing", k2.peak, k3.peak);
check("peak: a party wiped out is 1", wiped.peak, 1);
check("bad days: 9% and 11% of days with someone down are close", Math.abs(nine.p10 - eleven.p10) < 3, true);
check("rates: made-up data gives its own rates back", rounded(fitRates(fake)[5].boss), { damage: 1, help: 2, protection: 0.5, healing: 0, denial: 1.5, toughness: 0 });
check("rates: never negative", Math.min(...allRates) >= 0, true);
check("rates: a class counts once, however many subclasses", fitRates(withCopies), fitRates(without));
check("rates: a pillar nobody uses is marked unreliable", fit.unreliable, ["denial"]);
check("rates: an Atom that did nothing is worth nothing", toVorp(zeroPillars, rates).value, 0);
```

- [ ] **Step 2: Fit the rates** with non-negative least squares and an intercept, each build weighted by one over its class's number of subclasses. `toughness` is the Build's HP, divided by the chance a typical creature hits its AC, against the Replacement's. It comes from the sheet, never from damage taken. `toVorp` leaves the intercept out. A rate is unreliable when its range, refitting with one class left out at a time, includes 0.
- [ ] **Step 3: Report the fit honestly.** `r2` is always for classes left out. Compare with the table above. Below 60%, stop and look for the cause.
- [ ] **Step 4: Merge, then run the Band and archive v4:** `-f tool=band -f shards=60 -f command="--archive v4 --paired --trials 1000"`. The fights follow the same rules with new dice, so scores move by noise. Publish it as Band v5 and say so in `Docs/simulator.md`.
- [ ] **Step 5: Check v5 against v4.** No class average should move by more than 1 point. If one does, find out why before publishing.
- [ ] **Step 6: Write the healing comparison:** all 29 classes ranked by both scores, with the biggest movers. **Send it to the user and ask which score to keep.** Continue meanwhile, since every later run records both.

### Task 11: The Ledger report, checked against the removals

**Files:**
- Create: `sim/atoms/report.mjs`
- Modify: `sim/cli.mjs`, `Docs/simulator.md`
- Create (homebrew): `Docs/sim/{saint,soulbound,stargazer,assimilator}-ledger.md`

**Interfaces:**
- Consumes: `result.ledger`, `toVorp`, the removal rows of Task 4.
- Produces: `netOf(entry, rates) → { value, error }`: the gross pillars in VORP, less `basic` at the damage rate.
- Produces: `renderLedger({ meta, family, rates }) → string`.
- Produces: `compareWithRemovals(ledger, removals) → { agreement, misses: [{ feature, net, loss }] }`, where `agreement` is Spearman's rank correlation.

- [ ] **Step 1: Write the checks:** a plain Strike's net is within 0.5 of zero; healing 10 HP and dealing 10 HP give different values at level 5; rows are sorted by net value; `compareWithRemovals` gives 1 for the same order and −1 for the reverse.
- [ ] **Step 2: Implement `renderLedger`.** One table per subclass and level: feature, Atom, uses per fight, landed %, changed %, gross by pillar, net in VORP with its error, waste, and the share earned in round 1. Then who covers whose bonuses, and the abilities used too little or too much.
- [ ] **Step 3: Run the four homebrew families** with `--ledger --paired` on GitHub Actions, 2,000 days. Task 17 reuses this run.
- [ ] **Step 4: Compare with the removals.** Report the agreement per class. For each of the five largest disagreements, write one sentence that explains it, or open a ticket if it is an error. The removal is right when they differ.
- [ ] **Step 5: Split the overlaps** of Task 4 that are larger than their margin:
  - *Bonuses that don't stack:* from the Ledger, converted with the rates.
  - *Competition:* give the class one extra action a turn (or reaction, or focus point, whichever the two share) that only feature B may use. Measure what that adds with A present, and again with A removed. The difference is what A was costing B. 
  - *Synergy:* what is left. If it is smaller than the margin, say so.
- [ ] **Step 6: Commit the reports, send the user a short summary**, and go on to Phase 3.

---

# Phase 3: the Price book

### Task 12: The plain caster, and two more parties

**Files:**
- Create: `sim/classes/plain-caster.mjs`
- Modify: `sim/setup.mjs`, `sim/bench.mjs`
- Test: `build/sim-checks/atoms.mjs`

**Interfaces:**
- Produces: `sim/classes/plain-caster.mjs` with the usual `meta` and `build(level, { seat })`.
- Produces: parties `martial` (fighter, champion, barbarian) and `caster` (champion, cleric, wizard), each on whole default lines. The champion treats wounds in both.

The plain caster's numbers: 6 class HP, light armor (item +2, dexterity limit +3), wisdom key, dexterity high, constitution mid. Spell proficiency is expert at 7th and master at 15th, with no legendary rank, just as the plain warrior lags behind real warriors. Saves and Perception are the Replacement's. It has one attack: two actions, 30 feet, one target, basic Reflex save, (spell rank + 1)d4 damage. It stands at the back.

- [ ] **Step 1: Write the checks:** its numbers at levels 1, 5 and 20 against values worked out by hand from `sim/chassis.mjs`; that it has no feats, slots or reactions; that each new party has three different classes and one medic.
- [ ] **Step 2: Implement, run `npm test`.**
- [ ] **Step 3: Measure it** against the Replacement in all 30 cells, 1,000 days. Record the score in its header.

### Task 13: Putting one Atom on a plain character

**Files:**
- Create: `sim/atoms/probe.mjs`
- Test: `build/sim-checks/atoms.mjs`

**Interfaces:**
- Consumes: the Atom of Task 6.
- Produces: `withAtom(spec, { atom, delivery, targets, duration, cost, limit }) → spec`, and `PROBES`, the list below.
- Produces: a spec module `sim/atoms/probe-seat.mjs` whose subclasses are the probes, so it runs through `--removal` like a class. `warrior~base` and `caster~base` are the plain characters.

The first set of probes, sized so that each could plausibly be a feature:

| Kind | Atoms |
| --- | --- |
| Damage | +1 per Strike; 1d6 on a Strike; 2d6 to one target; 1d6 persistent |
| Own rolls | +1 attack; +1 damage; +1 AC; +1 to all saves; +1 to its DC |
| Allies' rolls | +1 attack; +1 damage; +1 AC; +1 to all saves |
| Conditions | Frightened 1 and 2; off-guard; sickened 1; clumsy 1; enfeebled 1; stupefied 1; slowed 1; stunned 1; prone; grabbed; dazzled |
| Protection | Resistance equal to half its level; temporary HP equal to its level; healing of 2 × its level |
| Movement | +10 Speed; push 10 feet; +5 reach |
| Dice | One reroll of its own failed attack; one extra action for a Strike |

- [ ] **Step 1: Write the checks**

```js
check("probe: nothing added is the plain warrior", textOf(withAtom(plain, null)), textOf(plain));
check("probe: an automatic one-round Atom is on from its first turn", hasCondition(foe, "frightened"), true);
check("probe: two targets are two creatures", hitCount, 2);
check("probe: a two-action Atom leaves one action", actor.actionsLeft, 1);
check("probe: once a fight is once a fight", usesInAFight, 1);
check("probe: with nobody in range it is not spent", usesWithNobody, 0);
```

- [ ] **Step 2: Implement.** A probe uses its Atom on a fixed schedule, whatever the policy thinks of it, so that a bad deal can score below zero. The schedules are: once, in round 1; every other round; every round. A longer effect is never renewed while it lasts. Targets are chosen by the usual rules.
- [ ] **Step 3: Run every probe for one day per shape** at levels 1 and 20, to catch crashes.

### Task 14: Measuring prices

**Files:**
- Modify: `sim/cli.mjs` (`--probes base|tax|sweeps|corners`)
- Create: `sim/data/prices.json` (generated), `Docs/sim/price-book.md`

**Interfaces:**
- Consumes: `probe-seat.mjs`, `readRemovals`, `toVorp`.
- Produces: `prices.json`: per Atom, level and cell, `{ value, margin, party }`, plus the sweeps and the action tax.

- [ ] **Step 1: Base pass.** Every Atom on its reference form: **used once, in round 1**, on one target (or the character itself), for one round, automatic and free. Passive bonuses are on all fight. Atoms that need a DC run on both plain characters. 600 days, all 30 cells.
- [ ] **Step 2: Sort the results.** Atoms with at least 0.5 VORP and more than their margin go on. The others are doubled in size and tried once more.
- [ ] **Step 3: The action tax.** Make a character spend 1, 2 or 3 actions, or its reaction, on nothing, once in round 1. Measure it on four characters: both plain ones, the default fighter and the default wizard. 1,000 days.
- [ ] **Step 4: Sweeps on six typical Atoms only:** damage, −1 to an enemy's attacks (frightened 1), −2 to its AC (off-guard), an action lost (slowed 1), +1 to allies' attacks, and healing. 1,500 days, one thing changed at a time from the reference form:
  - Duration, where it applies: 1, 2 and 3 rounds, and the whole fight.
  - Targets: 1, 2, a 10-foot burst, a 30-foot emanation.
  - Delivery, for hostile ones: automatic, on a Strike hit, basic save, skill check.
  - Frequency: once, every other round, every round.
- [ ] **Step 5: Check that the six speak for the rest.** Run two other Atoms (sickened 1 and temporary HP) through the same sweeps. If their factors differ from their type's by more than the margin plus 25%, sweep that type's other Atoms too.
- [ ] **Step 6: Corners.** For the six, change two things at once (longest with widest, and most frequent with least reliable). These show whether the factors may be multiplied.
- [ ] **Step 7: Parties.** Repeat the base pass of the Atoms that depend on allies in the `martial` and `caster` parties. Record the range.

### Task 15: The price calculator

**Files:**
- Create: `sim/atoms/prices.mjs`
- Modify: `sim/atoms/report.mjs`, `package.json` (`"sim:price": "node sim/atoms/prices.mjs"`), `Docs/simulator.md`, `CONTEXT.md`
- Test: `build/sim-checks/atoms.mjs`

**Interfaces:**
- Produces: `price(feature, { level, cells? }) → { perFight, toClass, low, high, parts: [{ atom, value }], tax, warnings: [] }`. A feature is `{ name, cost, limit, passive, atoms: [...] }` as JSON.
- Produces: `npm run sim:price -- feature.json --level 10`.

The formula: add up the feature's Atoms, each worth its base value × duration × targets × delivery × frequency. Then **subtract** the action tax for every use. Cost is never a factor: an Atom worth 1 that costs actions worth 3.5 is worth −2.5, and one worth 10 is worth 6.5.

`perFight` is that result and may be negative. `toClass` is never below zero for an ability the player may choose not to use. Factors come from the sweeps. Values between two measured points are interpolated, levels too.

- [ ] **Step 1: Write the checks**

```js
check("price: a measured Atom gets its measured value back", near(p.perFight, measured, 1e-6), true);
check("price: cost is taken off, not multiplied", [weak.perFight, strong.perFight], [-2.5, 6.5]);
check("price: a bad deal nobody must use costs the class nothing", weak.toClass, 0);
check("price: once and every round come from their own measurements", [once.perFight, each.perFight], [measuredOnce, measuredEach]);
check("price: more targets never cost less than one", p2.perFight >= p1.perFight, true);
check("price: an Atom never measured is refused by name", unknown.warnings, ["confused: not measured"]);
check("price: outside what was measured is marked", wide.warnings, ["60-foot emanation: widest measured is 30"]);
check("price: the range contains the value", p.low <= p.perFight && p.perFight <= p.high, true);
```

- [ ] **Step 2: Implement.**
- [ ] **Step 3: Test it on features it has never seen.** Take 20 official feats whose effect is one or two Atoms and whose Swap has been confirmed. Predict each one's value and compare with the measured gain. A Swap measures a feat against the one it replaces, so compare differences between two feats of the same Slot.
- [ ] **Step 4: Publish the error.** Every price shows the average miss from Step 3. Split it by fixed schedule against real use: if prices run low for abilities the policy times well, say by how much. If the corners miss by more than the margin plus 25%, the calculator calls the combination uncertain.
- [ ] **Step 5: Write `Docs/sim/price-book.md`:** one table per kind of Atom by level, the factors, the action tax, and the range over parties.
- [ ] **Step 6: Compare with the homebrew guides,** which price features in points. List the largest disagreements. This is the glossary's *Mispricing*.
- [ ] **Step 7: Add "Price book", "Probe" and "Action tax" to `CONTEXT.md`.**
- [ ] **Step 8: Send the user the Price book as an offline HTML page** where a feature can be put together from menus and priced on a phone.

---

# Phase 4: the Power budget

### Task 16: Three layers of every class

**Files:**
- Create: `sim/layers.mjs`, `Docs/sim/power-budget.md`
- Modify: `sim/cli.mjs` (`--layers`), `sim/atoms/report.mjs`, `CONTEXT.md`
- Test: `build/test-sim.mjs`

**Interfaces:**
- Produces: `layerOf(mod, level, layer, opts) → spec`, where `layer` is `"numbers"`, `"features"` or `"whole"`.

The layers:
- **Numbers:** the class's own HP, AC, saves, Perception, Speed and proficiencies, with one basic attack: the best of its own basics (Task 8), without riders. That is an elemental blast for a kineticist, a bomb for an alchemist, the eidolon's Strike for a summoner. A class with none gets the plain caster's attack at its own DC. No reactions, plugins, slots or focus points.
- **Features:** the Build with `none` in every class feat Slot. Class features, the subclass and spell slots stay.
- **Whole:** the default Build.

All 29 official classes already build with `none` in every Slot. Slots that are not feats, such as a wizard's thesis, keep their default.

- [ ] **Step 1: Write the checks**

```js
// every official and homebrew class, at levels 1, 5, 10, 15, 20
check(`${id}: whole is the default Build`, textOf(layerOf(mod, l, "whole")), textOf(buildSeat(mod, l)));
check(`${id}: the numbers layer has one attack and no plugins`, [attacks, plugins], [1, 0]);
check(`${id}: the numbers layer keeps HP and AC`, [n.hp, n.ac], [w.hp, w.ac]);
check(`${id}: a second axis is not a feat`, thesisOf(f), thesisOf(w));
```

If a feat adds HP or AC, the third check compares with the features layer instead. Name those classes in the test.

- [ ] **Step 2: Implement.**
- [ ] **Step 3: Run the two new layers** for the 29 official and 4 homebrew classes: about 2,000 cells, 1,000 paired days each. The whole layer comes from Band v5.
- [ ] **Step 4: Write the report.** For each class and level: the three layers as steps, with margins. Then the official range of each layer, and where each homebrew class sits in it.
- [ ] **Step 5: State its limits in the report.** A feature that only pays off with a feat looks small here, and classes with unusual attacks compare less well. The layers describe a class; they don't prove which one is at fault.
- [ ] **Step 6: Add "Power budget" to `CONTEXT.md`.**

### Task 17: Swinginess, and the report that brings it together

**Files:**
- Modify: `sim/report.mjs`, `Docs/simulator.md`
- Create: `C:\Users\isaac\Downloads\simulator-report-<date>.html`

**Interfaces:**
- Consumes: `badDays`, the Band's extra figures, the runs of Task 11, the Price book and the Power budget.

- [ ] **Step 1: Add bad days to the family report:** `p10`, the worst 10% of days, and how often someone drops or the party is wiped out, each with the official range beside it. The Band position is computed exactly as before.
- [ ] **Step 2: Check** that a class with the same average but more spread gets a lower `p10` and the same Band position.
- [ ] **Step 3: Reuse the runs of Task 11.** Run a family again only if its spec changed since.
- [ ] **Step 4: Extend the offline HTML report** with four new tabs: *What it's made of* (the Ledger for any class and level), *Without it* (the removals), *Prices* and *Power budget*. Keep the ten existing tabs.
- [ ] **Step 5: Check every tab** at 390 px, and with no network. Save it as a new file beside the older ones and send it.
- [ ] **Step 6: List what the results suggest changing** in the homebrew classes. Changing them is a separate decision.

---

# Phase 5: helping agents design

Raw results are too large for an agent to read, and agents slip when they do the arithmetic themselves. So they get short cards to search and tools that calculate. Tests on 2026-12-20 set the shape:

- **Plain text files, no database.** 4,000 cards load in 2 ms.
- **Similarity by results works.** For 192 features that don't mainly deal damage, 95% of the five nearest do the same job. Cosine scored most of them above 0.99, too close to rank, so use scaled distance.
- **Quick checks have a floor.** One level, six fights and 600 days took 3.4 minutes on this computer, for a margin near ±0.9. A 15-second check would be off by 2 to 3 points, so none is offered.

### Task 18: Measured precedents from official classes

No official feat has a saved measurement yet.

**Files:**
- Create: `sim/removal-official.mjs`, `sim/data/precedents.json` (generated)
- Test: `build/test-sim.mjs`

**Interfaces:**
- Consumes: `readRemovals`, the Slot list of `sim/swaps.mjs`.
- Produces: `officialRemovals(classId) → { meta, build }`: the default Build without each class feat, one at a time.

- [ ] **Step 1: Write the checks:** every official class offers one removal per filled feat Slot; a Slot that isn't a feat is never offered; each removal changes the Build.
- [ ] **Step 2: Run it** on GitHub Actions, 600 days, each feat at the first two benchmark levels where it is held. Also run the 29 default Builds with `--ledger`, 1,000 days. Keep both as data.
- [ ] **Step 3: Label the values** "against an empty Slot".

### Task 19: Feature cards

**Files:**
- Create: `sim/index/build.mjs`, `sim/index/card.mjs`, `sim/data/index/{features,atoms,classes}.jsonl`, `sim/data/index/brief.md` (all generated)
- Modify: `package.json` (`sim:index`)
- Test: `build/sim-checks/index.mjs`

**Interfaces:**
- Produces: a card, one JSON object per line: `{ id, version, name, class, subclass, origin, kind, level, cost, limit, atoms, value: { source, vorp, margin, verdict, byLevel, byShape }, use: { perFight, landed, changed, round1 }, waste, stacking, instead, fingerprint, tags, summary }`.
- Produces: `value.source`: `removal`, `swap`, `ledger` or `price`, from most to least reliable.
- Produces: `fingerprintOf(card) → number[10]`: the five pillar shares, boss and swarm value against the average, round 1 share, landed, changed. `nearest(card, cards, n)` uses the distance with each number divided by its spread.

- [ ] **Step 1: Write the checks**

```js
check("card: a measured value is never replaced by an estimate", pick(["price", "removal"]), "removal");
check("card: too small to measure is said, with no number passed off as exact", small.value.verdict, "too small to measure");
check("card: same data, same files", build(a), build(a));
check("nearest: a fear ability finds another", nearest(demoralize, cards, 5).some((c) => c.tags.includes("frightened")), true);
check("brief: fits in 6 KB", bytes(brief) <= 6144, true);
```

- [ ] **Step 2: Implement.** Summaries and tags are built from the Atoms, never from flavour text.
- [ ] **Step 3: Write the brief:** the Band by level and fight, the Power budget ranges, what the Reference party already keeps active, the 25 highest Atom prices with the action tax at level 10, the Simulator's blind spots, and the Band version.

### Task 20: Drafts, and what they would be worth

**Files:**
- Create: `sim/index/draft.mjs`, `sim/index/estimate.mjs`, `Docs/agents/draft-format.md`
- Test: `build/sim-checks/index.mjs`

**Interfaces:**
- Consumes: `price`, `toVorp`, cards, Ledgers.
- Produces: a draft: `{ name, class, subclass, level, replaces, cost, limit, traits, passive, trigger, range, area, targets, duration, sustain, stance, outcomes: { criticalSuccess, success, failure, criticalFailure }, effects, notCovered: [] }`. Effects use the engine's action format.
- Produces: `TRIGGERS`, a closed list: own hit, own failed roll, ally hit, ally down, enemy enters reach, enemy leaves reach, enemy casts, turn start, turn end.
- Produces: `checkDraft(draft) → problems[]`, `estimate(draft) → { raw, actions, stacking, reaction, displaced, total, margin, position, warnings, precedents }` and `sweep(draft, axes) → [{ change, effect }]`.

The estimate, in order:

1. **Raw:** the Price book's value before action cost.
2. **Actions:** less what those actions earn *this class*, from its Ledger. This replaces the plain character's tax; it is not added to it.
3. **Stacking:** less the share of rolls where the class or party already has an equal or better bonus of that type.
4. **Reaction:** full value in rounds when the reaction is idle, and only the improvement in the others. Competition for actions is charged in step 2 alone, so nothing is paid twice.
5. **Displaced:** less what the replaced feature is worth.

- [ ] **Step 1: Write the checks**

```js
check("draft: what the engine can't play is listed, not guessed", checkDraft(odd), ["trigger not playable: ally speaks"]);
check("estimate: the steps add up to the total", near(sum(e.steps), e.total, 1e-9), true);
check("estimate: a second +1 status to attack beside a bard's is discounted", beside.stacking < 0 && beside.warnings.length > 0, true);
check("estimate: a reaction on a class that never uses its own keeps its value", idle.reaction, 0);
check("estimate: the margin is at least the calculator's own error", e.margin >= calculatorError, true);
check("estimate: numbers from another Band are refused", throws(() => estimate(draft, oldIndex)), true);
check("sweep: weaker never costs more", frightened1 <= frightened2, true);
```

- [ ] **Step 2: Implement.** With each estimate, return the three nearest measured cards. If all three sit on the same side and further away than the margin, warn that the precedents disagree.

### Task 21: Checking a draft, and learning from the misses

**Files:**
- Create: `sim/index/check.mjs`, `sim/data/index/calibration.jsonl`
- Test: `build/sim-checks/index.mjs`

**Interfaces:**
- Consumes: `withAtom` (Task 13), `pairedDelta`.
- Produces: `checkInEngine(draft, { full }) → { delta, margin, estimate, agrees }`. It puts the draft on the real class and uses the normal policy.
- Produces: `calibrate(rows) → { [kind]: { bias, error, n } }`.

- [ ] **Step 1: Write the checks:** a draft copying an official feat lands within the margin of that feat; a result whose margin is above 1 is marked "not conclusive"; a bias is reported only from five rows up.
- [ ] **Step 2: Implement both sizes.** *Quick:* the draft's level, six fights, 600 days, locally, a few minutes, margin near ±0.9. *Full:* all 30 cells through GitHub Actions, margin near ±0.4.
- [ ] **Step 3: Record only full checks, Removals and Swaps** in `calibration.jsonl`. Quick ones are too noisy to teach anything. The bias is shown next to an estimate, not silently added.

### Task 22: The tools, the guide, and a trial

**Files:**
- Create: `sim/index/query.mjs`, `sim/index/mcp.mjs`, `Docs/agents/designing-with-the-simulator.md`
- Modify: `package.json` (`sim:query`), `CLAUDE.md` in both repositories (one line pointing to the guide)

**Interfaces:**
- Produces: five commands, as `npm run sim:query -- <command> <json>` and as tools of a local MCP server with no dependencies: `headroom` (where a class sits by level and fight, its layers, its idle reactions, its active bonuses), `search` (by level, value, kind, cost, text or likeness), `estimate`, `sweep` and `check`.

- [ ] **Step 1: Write the checks:** both doors give the same answer; a bad request explains itself; no answer exceeds 8 KB; every value carries its margin, source and Band version.
- [ ] **Step 2: Write the guide.** The loop: find the headroom, read precedents, draft, estimate, tune one thing at a time, check in the engine, then propose. Its rules: never do the arithmetic by hand; never quote a value without its margin; list what the Simulator can't see; never change a class without the user's approval.
- [ ] **Step 3: Try it blind.** Hide ten measured official feats from the index, rebuild them as drafts from their rules text, and estimate them. Publish the average miss in the guide. Above 1.5 points, the guide must say that the tools rank ideas but don't price them.
- [ ] **Step 4: Use it for real.** Produce two proposals for the user: one adjustment to the feature that stands out most in the homebrew classes, and one new feat where a class is weak. Each has its estimate, full check and precedents.
- [ ] **Step 5: Add "Feature card" and "Draft" to `CONTEXT.md`,** and close the ticket.

---

## Runs on GitHub

Compared with the last Band (6,690 cells at 1,000 days, a little under five hours with 60 shards).

| Run | Task | Cells | Days per cell | Share of a Band |
| --- | --- | ---: | ---: | ---: |
| Removals and their pairs | 4 | 4,900 | 600 | 44% |
| Band v5 | 10 | 6,690 | 1,000 | 100% |
| Homebrew families with Ledger | 11 | 1,230 | 2,000 | 37% |
| Competition tests | 11 | at most 1,000 | 600 | 9% |
| Prices, all passes | 14 | about 4,600 | 600 to 1,500 | 75% |
| Layers | 16 | about 2,000 | 1,000 | 30% |
| Official feats and Ledgers | 18 | about 4,700 | 600 to 1,000 | 47% |
| Full checks of drafts | 22 | 120 | 600 | 1% |

About 3.4 Bands in all.

## Decisions the user will be asked for

1. **After Task 10:** whether healing should count in the score. Numbers for both will be ready.
2. **After Task 22:** whether to accept the two proposals, and what else to change in the homebrew classes.

Everything else can run without stopping.
