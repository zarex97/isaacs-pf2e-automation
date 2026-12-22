# The Simulator

*An offline Monte Carlo combat engine that measures a class against Paizo's own classes. It is not part of the
module: `sim/` never reaches `module.zip`. The vocabulary is `CONTEXT.md` › The Simulator, and the reasons are in
`Docs/adr/0011-the-simulator-engine-lives-here-and-classes-plug-in.md`.*

## Running it

```sh
npm run sim -- fighter                       # a class through the whole matrix → Markdown on stdout
npm run sim -- fighter --levels 5 --cells boss-moderate,squad-moderate --trials 2000 --out report.md
npm run sim -- ../isaacsHBPF2e/sim/soulbound.mjs --subclass senbonzakura   # a spec from another repo
npm run sim -- rogue --family --out report.md   # every Subclass against one baseline: the family report
npm run sim -- fighter --swaps [--subclass x]   # every Slot's alternatives against the Default line (300-trial screen, 2000 confirm)
SIM_CACHE=dir / SIM_NO_CACHE=1                   # where finished cells are kept (default sim/.cache), or no cache
npm run sim -- fighter --lines 14=desperate-finisher,16=multishot-stance/14=desperate-finisher   # whole lines, several Slots changed at once (Swaps' gains do not add up)
npm run sim -- ../isaacsHBPF2e/sim/removal/saint.mjs --removal --out report.md   # what a class loses without each of its features
npm run sim -- rogue --family --paired --json rows.json   # every day keeps its result and has dice of its own: two Builds compared day by day
npm run sim -- fighter --swaps --shard 3/20     # one Shard of a Spread run: its own cells into the cache, no report
npm run sim -- fighter --swaps --cache-only     # the report from a merged cache; fails on any cell missing from it
npm run sim:extract                          # re-read the Paizo snapshot from ../pf2e-14-dev (or PF2E_PATH)
npm run sim:band                             # Paizo's Band and sibling tolerance → sim/data/band.json, Docs/sim/band.md
npm run test:sim                             # the Simulator's checks
SIM_TIMING=1 npm run test:sim                # …plus 10,000 fights over worker threads, timed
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
and functions cannot be posted to a worker. Trial blocks have fixed seeds, so the result depends on the seed and
the trial count, not on how many workers ran.

### Paired days

Two runs that differ in one small thing are mostly noise apart: each rolls its own days. With `--paired`, day 7 of one run
is day 7 of the other.

- The dice are keyed (`createKeyedRng`, `sim/lib/rng.mjs`): every fight, every creature's turn and every rest starts a
  sequence of its own, with d20s apart from damage dice. Both runs meet the same monsters, and an extra roll in one turn
  leaves the next turn's dice as they were.
- A turn taken again after a rewind (`sim/engine/rewind.mjs`) gets other dice, or undoing it would change nothing.
- `result.days` keeps each day's rounds, Hit Points lost, and whether someone went down or the party was wiped out.
- `pairedDelta(test, base, rounds)` (`sim/run.mjs`) gives the difference in VORP and its standard error. It refuses two
  runs of different fights or lengths.
- Within a turn each creature rolls its attacks, checks and saves from a sequence of its own, so one that rolls more leaves the
  others' alone.
- How much it helps depends on the change. Measured on the fighter over six cells, two paired runs have this many times less
  variance than two ordinary ones: +1 to Reflex 16 to 89, +1 AC 4 to 74, +1 to attack 4 to 14, +10 Speed 3 to 5.

An ordinary run keeps one sequence for a whole trial block, as before, and gives the same numbers as before. A paired run's
dice are not an ordinary run's: compare paired runs with paired runs.

### A Spread run

A long command — a homebrew class's Swaps, a new Band — runs as many Shards at once on GitHub's runners, through
`.github/workflows/spread-run.yml` (free on a public repository; twenty runners of four cores at a time):

```sh
gh workflow run spread-run.yml -f command="isaacsHBPF2e/sim/saint.mjs --swaps --out report/saint-swaps.md"
gh workflow run spread-run.yml -f tool=band -f command="--archive v3" -f shards=20
gh run download <run id> -n report             # then commit the report as usual
```

- Each cell belongs to the one Shard its cache key falls in, so no two Shards run the same cell, and a cell shared
  by many items (a baseline) runs once.
- A Shard walks the whole command, takes a stand-in for every result, plays its own cells side by side, and uploads its
  cache entries. The report job merges them and writes the report with `--cache-only`, so it is the same report a
  single machine would write, or an error naming a cell that is missing.
- Swaps take two rounds: the screen (`--no-confirm`) first, because which picks are confirmed depends on it.
- A Shard stops itself at five and a half hours, before GitHub's six, and uploads what it finished; re-running the
  failed jobs resumes it.
- **Cells are kept between runs.** Every Shard starts from the store of cells earlier runs saved on the same engine
  (Actions' cache, `sim-cells-<engine>-<run>`), and plays only what is missing. The report job adds this run's cells and
  saves the store again. So changing one homebrew feature and launching its class's whole family plays only the cells
  whose Build changed. Changing any file of `sim/` changes the engine's version and starts a new store, because every
  fight may differ. Data the fights never read (`band*.json`, `rates`, `prices`, `precedents`, `trial-feats`,
  `blind-feats`) is left out of that version.
- GitHub drops a store unused for 7 days and keeps 10 GB in all. `C:\Users\isaac\sim-cache` is the lasting local copy:
  `fetch-caches.sh` there gathers every run's cells, and `SIM_CACHE` pointed at its `cells/` lets a local run skip them.
- The cache key includes the engine's files as checked out, so a runner's cache and a Windows checkout's never
  share entries.

## The benchmark

- **Enemies** come from one of two Rosters (`--roster`, named in every report and Band):
  - **bestiary**, the default since #153 (`sim/bestiary.mjs`): real creatures of Monster Core, Monster Core 2 and the three
    Bestiaries (`sim/data/bestiary.json`, 1,153 creatures, written by `npm run sim:extract-bestiary` from
    `../pf2e-14-dev`; a creature in Monster Core and a Bestiary keeps the Monster Core version): the common ones, and
    from 16th level the uncommon and rare ones too.
    - An encounter spends exactly GM Core's XP budget for four (Moderate 80, Severe 120) in the matrix's shapes: a
      boss 2 levels up (Severe 3); a squad of three to six creatures from 2 levels down to the party's; a swarm of
      eight 4 levels down (Severe 3). A level with fewer than ten common creatures takes in its uncommon
      ones, then its rare ones, then those a level down with the Elite adjustment; a boss above every creature is the
      highest there is, the rest of its budget spent on a squad.
    - Each cell keeps twenty encounters per party level, drawn from a seed of its own; a fight picks one with the
      fight's random source, so a run repeats exactly.
    - A creature plays its Strikes, its reactions, its spells through the classes' own `castSpell`, and its control
      spells from `sim/roster/spells.mjs` (Paralyze, Confusion, Suggestion, walls…). An innate spell is once a day
      unless it says at will. Grab, Knockdown and Push cost an action and an Athletics check, the Improved ones only the
      check (`sim/roster/maneuvers.mjs`); whoever is held may Escape.
    - Abilities are read from their names and texts: `sim/bestiary.mjs` for those that roll damage against a save (a
      Breath Weapon, with its recharge), and `sim/roster/abilities.mjs` for the glossary's (Swallow Whole, Rend,
      Trample, Ferocity, Shield Block…), auras, riders on a hit, and any save whose outcomes the text spells out.
    - Its poisons, diseases and curses with stages are read from their text (`sim/roster/afflictions.mjs`, #205) and
      come with the Strike or the save that delivers them. One whose first effect is a day away is Inert.
    - Senses, constant spells and whatever changes nothing in a fight are Inert. The rest is unmodelled, and every report
      built on this Roster says what share of its creatures' abilities it played (about seven in ten) and which are most
      often left out. No creature Hides, as the open board gives it nothing to hide behind; invisibility of 4th rank
      and up is played.
  - **synthetic**: GM Core's creature-building tables (`sim/data/gm-core-creatures.json`, read from Archives of
    Nethys), in four archetypes after GM Core's roadmaps:
    - the brute, with a two-action Brutal Sweep;
    - the soldier, with Power Attack and Reactive Strike;
    - the skirmisher, with an agile weapon and Speed 35;
    - the spellcaster, with a ray and a limited-use area blast, standing at the back.

    There are no gimmicks, so a class meets the numbers rather than one monster's trick.
- **The matrix** is a single boss, a squad and a swarm, each at Moderate (80 XP) and Severe (120 XP), at levels 1,
  5, 10, 15 and 20.
  - A Moderate cell is a day of three such fights with a rest between them: ten minutes a round of treatment until
    nobody is hurt, an hour at most (`--rest healed`, since Band v4). From expert the medic has Ward Medic and Continual
    Recovery, as any table's does, and everyone Refocuses once per ten minutes. `--rest short` is the rest before it:
    ten minutes, one Treat Wounds each. With it a 10th-level party wiped on nine Moderate days in ten (#204).
  - A Severe cell is one fight, the day's climax, with spell slots rationed as though two more were to come. Three
    Severe fights in a row ended in a TPK on 99% of days, and a cell every class loses cannot tell them apart.
  - A creature that would fall below level −1 (a swarm at party level 1–3) is clamped to −1, and the report says so.
  - The Severe swarm is eight creatures 3 levels down, not twelve 4 down: both are 120 XP, but twelve bodies'
    actions, against areas capped by `AREA_CAP`, put the whole Band below the replacement from 10th level on.
- **The Reference party** (`--party full`, the default since Band v4, ADR 0013) is three of Paizo's classes, each on
  its whole Default line and played as it would be under test: the two-handed fighter, the redemption champion, who
  raises Medicine second and Treats Wounds between fights, and the battle magic wizard. It follows those classes'
  current specs, so a Band keeps a hash of their files and a report warns when they have changed since. A report on one
  of the three says the party already has one.
- **Two more whole parties** price what depends on allies: `--party martial` (fighter, champion, barbarian) and `--party caster`
  (champion, cleric, wizard). The champion is the one who Treats Wounds in each. No Band is measured with them;
  [`sim/parties.md`](sim/parties.md) has the typical Build of every class in all three.
- **The plain caster** (`sim/classes/plain-caster.mjs`) is the Replacement's counterpart at the back: no features, slots or
  reactions, one cantrip. Effects that need a spell DC are priced on it. It is in no Band.
- **Older parties** stay, to reproduce older Bands. Their characters are cut down to one class feat a level.
  `--party no-healer` (Band v3) is two fighters and the champion. `--party classic` (Bands v1 and v2) has the cleric
  (cloistered, healing font, Bless, Divine Lance) in the second fighter's place: beside it a tested healer's healing
  was mostly overheal, and the cleric went from −8.5 VORP, last of 29, to +1.0 without it.
- **Standard gear** (`--gear standard`, `sim/gear.mjs`, since Band v4, #210): the party, the class under test and the
  Replacement all own the same set by level, on top of fundamental runes. A property rune for each point of weapon
  potency (1d6 each from 8th, 10th and 16th), energy-resistant armor runes, an item bonus to skills past trained, two
  healing potions a day, and for a full caster a wand and a staff, read as one more casting a day of the ranks under its
  highest. Nothing in it is chosen to suit a class. `--gear none` is fundamental runes only, as before.
- **The replacement** sits in the fourth seat for the baseline: a martial with no class features.
- **The Band** (`sim/band.mjs`, `npm run sim:band`) is computed from Paizo's 29 classes, each in the fourth seat with
  its default Build. For each cell and level the Band is their VORP from min to max. Band v5 is the current one: the
  full party, the bestiary Roster, Priority targeting, standard gear and a healed rest, with healing counted (ADR 0015)
  and 10-foot reach measured as the grid counts it (#377). `Docs/sim/band-v4-to-v5.md` compares it with v4, each change
  alone; `Docs/sim/band-v3-to-v4.md` compares v4 with v3, and `Docs/sim/band-v3-settings.md` compares v3 with v2 and with the
  other combinations of party and targeting. `band-v1` to `band-v4` are kept beside it.
- **Sibling tolerance** is the widest spread inside one Paizo class's subclasses, over every class with two or more.
  A homebrew class's subclasses may
  sit no further apart than that. Both live in `sim/data/band.json`. `npm run sim -- <class>` prints each cell's Band
  position beside its VORP.
- **Paizo specs** live in `sim/classes/`, one module per class, with every number commented to its pf2e pack file. Each
  header lists what the spec approximates.
- **Chassis** (`sim/chassis.mjs`): attributes by tier, proficiency, runes on the standard wealth curve, and Hit Points.
  Proficiency progressions come from the Paizo snapshot (`sim/data/paizo-classes.json`). `build/sim-extract-paizo.mjs`
  reads them from the pf2e packs: features' `subfeatures.proficiencies`, rank-raising `ActiveEffectLike`s (predicates
  evaluated per class), `MartialProficiency`, and save `AdjustDegreeOfSuccess`es.
- **The extractor** (`sim/extract.mjs`) turns pf2e item JSON into action specs: damage, heightening, cost, area,
  range, save, attack, healing. It serves Paizo's packs and a homebrew's `content/` alike. Whatever it cannot read is
  returned as unmodelled. Lasting effects (slow, bless, an anthem) are written by hand in the spec.

## The pieces

| File | What it is |
| --- | --- |
| `sim/rules/` | pf2e as pure functions: degrees (reusing `scripts/lib/degree.mjs`), MAP, incapacitation, stacking, conditions, damage with deadly, fatal and IWR |
| `sim/engine/state.mjs` | A combatant: the spec it was built from and its changing state. **The spec format is documented here** |
| `sim/engine/actions.mjs` | What each action kind does: strike, save, check, heal, buff, custom. **The action format is documented here** |
| `sim/engine/resolve.mjs` | One d20 against one DC, then Counterfactual credit over the helpers |
| `sim/engine/ev.mjs` | Exact expected values over the d20, from the same setup the real roll uses |
| `sim/engine/fight.mjs` | Initiative, turns, action loss and Shadow turns, dying, persistent damage. **The plugin events are listed here** |
| `sim/atoms/atom.mjs`, `ledger.mjs` | What an Atom is and how it reads; what each one did. **The Ledger's format is documented there** |
| `sim/atoms/probe.mjs`, `probe-seat.mjs` | One effect put on a plain character, and the spec that plays them |
| `sim/removal-official.mjs`, `official-seat.mjs` | Every official feat taken away; the official Builds as one family |
| `sim/index/card.mjs`, `build.mjs` | Feature cards, and the index agents read |
| `sim/index/draft.mjs`, `estimate.mjs` | A feature not built yet, and what it would be worth |
| `sim/index/query.mjs`, `mcp.mjs` | The five questions an agent may ask, by a command or over MCP |
| `sim/index/play.mjs`, `draft-seat.mjs`, `check.mjs` | A draft on its real class, the spec that plays it, and what it really gains |
| `sim/layers.mjs`, `layer-seat.mjs` | A class as numbers, features and feats: the Power budget |
| `sim/atoms/passes.mjs`, `prices.mjs`, `price.mjs`, `price-core.mjs`, `price-page.mjs` | What the Price book plays, the book, the calculator, its arithmetic, and the page |
| `sim/atoms/basics.mjs`, `audit.mjs`, `rates.mjs` | What the same actions were worth on the basics; abilities used too little or too much; Hit Points into VORP |
| `sim/engine/sustain.mjs` | Sustained spells: what each keeps on the board, when it lapses, ends or expires. **The `sustain` block is documented here** |
| `sim/engine/affliction.mjs` | Poisons and diseases with stages: exposure, saves, the worth of a dose. **The affliction format is documented here**; only the Alchemist's poisons use it so far (#205) |
| `sim/engine/day.mjs` | Fights in a row, slot rationing, Refocus and Treat Wounds between them |
| `sim/policy/greedy.mjs` | The default policy: score every legal action in hit-point equivalents, take the best |
| `sim/run.mjs`, `sim/parallel.mjs`, `sim/report.mjs` | Many days summarised, the same over worker threads, Markdown |

## What is measured, and how

- **KPIs**, per day: rounds to clear (mean over its fights, a timeout counting as the cap), the party's deepest deficit
  (the largest share of its hit points missing at any moment, mean over fights), and whether anyone went down. Each is
  reported as mean, median, 10th percentile and standard deviation. All the damage taken, before healing, is told beside them.
- **VORP**: the same cell with the class in the fourth seat and with the replacement there. The score is the mean of
  three improvements, in points out of 100: rounds saved as a share of the baseline's rounds, a shallower deepest
  deficit, and days that ended with nobody down. Healing in a fight counts, as it keeps the deficit down; after the last
  blow it earns nothing. Bands v1 to v4 counted all the damage taken instead ([ADR 0015](adr/0015-healing-counts-in-the-score.md)), so
  their scores are not to be set beside later ones, least of all a healer's.
- **Pillars**, per seat, per round fought:
  - Effective DPR stops at the hit points a target had; Raw DPR does not.
  - Contributed is Counterfactual credit earned on allies' rolls.
  - Mitigated is credit earned on enemies' rolls against the party, plus Shield Block, resistances and immunities.
  - Effective healing excludes overheal; revives are counted apart.
  - Action denial is counted in actions, priced by Shadow turn: the greedy plan with the actions, less the plan
    without.
- **Conditions** (#155): every pf2e condition that touches a fight is modelled (`sim/rules/conditions.mjs`).
  - On rolls: frightened, sickened, clumsy, enfeebled, stupefied (and its DC 5 + value flat check to cast a
    spell), drained (also Hit Points and maximum Hit Points, level × value), fatigued, fascinated, deafened, blinded,
    off-guard, prone, grabbed, restrained, paralyzed, confused.
  - On turns: stunned and slowed take actions; paralyzed and petrified the whole turn; fleeing spends it running
    from the nearest foe; confused spends it at random, Striking whoever stands nearest, friend or foe. Quickened
    gives a fourth action. Fascinated rules out concentrate actions, restrained attacks, moves and manipulates.
  - **Credited by what each measurably changes.** A condition's price is read by putting it on for a moment and
    taking it off: the Shadow turn its bearer loses (the plan with it, less the plan without) and the damage its
    foes are expected to deal it more. So a stronger condition earns more, with no price table.
    - Rolls it flips (an attack that misses because of sickened) credit its source, as before.
    - A turn it takes (paralyzed, fleeing, confused, a lost spell) and a plan it rules out (grabbed, immobilized,
      restrained, fascinated) are action denial, priced by Shadow turn.
    - A helper who flips the roll that lands one — a bonus to a save DC, a penalty to the save — is credited its
      price, and so is one whose bonus to an ally's save keeps it off: **Condition averted**, under Mitigated.
    - Taking a condition off an ally before it ends (`effects: remove`) is Condition averted too, at what it would
      still have cost.
- **Sustained spells** (`sim/engine/sustain.mjs`, #157): a spell with a sustained duration lasts until the end of its
  caster's next turn and is extended by the Sustain action (1 action, concentrate, once a round), to its pf2e maximum
  duration. Whatever its cast put on the board (conditions, effects, persistent damage it names) ends with it. The policy
  offers a Sustain for every running spell and weighs it against everything else by a round more of what it holds
  (`effectValue`, the buff scoring) and what a Sustain does again (implosion's new target, a cloud's damage). A spell
  with a fixed duration whose Sustain only does something (bless grows, spirit object Strikes) never lapses. A free
  Sustain — Cackle (a free action, a Focus Point, the turn's hex), Effortless Concentration (as each turn begins) — is
  the same Sustain paid another way, and is credited in the family report with the actions it saved (`actionsSaved`,
  counted per feature, outside the credit).
- **Feature credit**: every pillar a seat earns is also filed under the feature that earned it — an action's id
  (or its `feature` label), the `feature` an effect or condition carries from the action that applied it, a
  plugin's own label, `flanking`, `shield-block`, `resistances`. A roll's Counterfactual credit to a helper is filed
  under the first labelled modifier that helper brought to it. The family report's "top features" read this.
- **Counterfactual credit** re-judges the same roll without each helper. Damage is rolled once and read at any degree, so the
  credit is the exact marginal damage. When several helpers moved one roll, Shapley values split it: what is shared is what
  the roll gained, never more. Precision damage follows off-guard, so a flanker is credited the sneak attack it enabled.
  - A helper is one feature of one creature (#340): a bard's anthem and the same bard's fear each have their share.
  - Whoever changed the die is a helper too: a reroll, a misfortune, a Portent. Without it the roll falls on the die before
    it. The fight sees whose plugin changed the die; a plugin that wants its feature's name on it adds
    `{ source, feature, die }` to `rolled.changes`, or sets `rolled.by`.

## A homebrew class

A class spec is a JS module exporting `meta` (`{ id, name, subclasses, defaultSubclass, slots? }`) and
`build(level, { subclass, picks, seat })` → a combatant spec. A homebrew spec lives beside its content
(homebrew ADR 0008) and builds itself from it:

- `classFromContent(classItem, findFeature)` (`sim/classes/paizo.mjs`) reads the class's chassis out of its own
  class item and features, the way the Paizo snapshot is read; pf2e's own features it grants (Juggernaut, Evasion)
  come from the snapshot's `coreFeatures`. `chassisOf(data, …)` and `saveAdjustmentsOf(data, level)` take it from there.
- `spellAction(item, { rank, dc, attack, options })` (`sim/extract.mjs`) reads a technique or spell, its heightening,
  and its authored **riders**: a condition, persistent damage, extra damage, a further save or a push on a degree of
  the roll become the action's `effects` (a strike's too). Riders on other events, and every other apply type, are
  returned as unmodelled. `options` are the roll options a rider's or an alternate area's predicate asks for.
- `build(…).coverage` is `{ modelled: [item names], unmodelled: [{ item, what }] }`. The family report turns it into a
  Coverage share per Subclass and level (whole 1, partly ½, not at all 0) and lists every unmodelled item.

`npm run sim -- <spec> --family` runs every Subclass in each cell against one replacement baseline
(`sim/family.mjs`) and writes the family report: Band position per Subclass, the sibling spread against the
tolerance (wider is flagged, naming the two ends), Coverage, the five pillars, the top features by credit and the
unmodelled list. `--json` keeps the raw rows.

## Every class, every feat (ADR 0012)

- **The Catalogue** (`sim/catalogue.mjs`): a spec's `meta.catalogue` (`{ class }` for a Paizo class, `{ items }` for a
  homebrew one) lists every class feat and feature it can take. `meta.marks` gives hand verdicts (modelled, inert,
  unmodelled, with a reason), and `meta.handles` names what the spec's code plays. Everything else is judged by the
  feat compiler. The family report shows the counts and the Catalogue coverage per level. The Paizo feats, features
  and their effects are snapshotted in `sim/data/paizo-feats.json` by `npm run sim:extract`.
- **The feat compiler** (`sim/compile.mjs`): FlatModifier (AC, saves, attack, damage, Perception, skills, Speed),
  DamageDice on Strikes, AdjustDegreeOfSuccess on saves, Resistance, Weakness and Immunity, BaseSpeed, and an activity
  with a self-effect (a buff action). A predicate is decided against the Build's options (`class:`, `feature:`,
  `feat:`, level). A plain `self:effect:<slug>` term becomes a modifier that holds while its owner carries that effect
  (`requiresEffect`: a stance, a rage). Notes and structural rules (RollOption, ChoiceSet, GrantItem) count neither
  way. An item with no other rules is "text only". Over the remaster class feats it compiles 16 whole and part of
  284; about 1,230 are text only. Those are what each class's hand plugins are for.
- **Standing effects**: a spec's `standing` is put on at every encounter's start (compiled feats and features).
- **Slots and Swaps** (`sim/swaps.mjs`, `sim/seat.mjs`):
  - A Slot is a class feat level (1st and every even level), or a spec's own `meta.slots`.
  - A Swap changes one Slot. Its alternatives are the spec's listed ones and every class feat of that level or lower
    that compiles into something a fight can feel.
  - The default it is measured against is what the subclass's own Build holds at that Slot (`heldAt`), not the spec's
    first option, which is then one more alternative.
  - A feat the spec's code doesn't play is compiled onto the Build (`buildSeat`).
  - Each Swap is screened at the Slot's first Benchmark level and the next, then the best three are confirmed at
    full trials.
- **The run cache** (`sim/cache.mjs`):
  - Every finished cell is kept, keyed by the engine's files, the Build's spec as built (data and code), and the
    run's arguments.
  - A rerun skips what is done, so an interrupted run resumes, and a changed engine or spec runs again.
  - The workers are one pool reused across cells (`sim/parallel.mjs`).
- **Companions** (`sim/engine/companions.mjs`):
  - A spec's `companions` are extra combatants on its seat. Their damage, mitigation and denial are the owner's.
  - A companion acts when its owner's `commandAction` spends its action, taking two actions inside the owner's turn
    (unless `independent`).
  - Its going down is not a character down; its Hit Points count in the party's pool.
- **What a spec can put on the board** (#235; each is a field an action, an effect or a spec may carry):
  - **Damage by trait and material**: `damageTags` (on a spec, an action or an effect; `tagsAgainst(target, action)` on an effect,
    a material chosen per target) and an action's `traits`, `material` and `area` are what a weakness, resistance or immunity may be
    keyed to (holy, cold-iron, silver, area-damage…). `applyIWR` reads categories too (physical, energy, all-damage) and the bestiary's
    exceptions ("physical 5 except silver"). An effect may carry `resistances`, `resistsFrom: [{ traits, amount }]` against creatures
    with a trait, and `ignoresResistance` (`only` one target). `extraDamage: [{ traits?, only?, damage, type }]` rides a Strike
    against a trait; a spec's `typeSwap` and an action's `alt` choose the damage type that does most to the target.
  - **Obstacles** (`engine/grid.mjs`): `addObstacle(fight, { id, owner, kind, squares })`: a `wall` is walked round and shot not through, `difficult`
    ground and `fog` cost extra to cross, `cover` gives +2 AC across it. `classes/walls.mjs` finds where a wall, mounds or fog are worth most.
  - **Condition removal** (`classes/removal.mjs`): a counteract against the condition a foe put on an ally. `counteractBest` (`bestiary.mjs`)
    does the same against a foe's spell.
  - **Counterspell** (`classes/counterspell.mjs`) and **summons** (`Fight.summon`, `classes/summons.mjs`).
  - **Hooks** a plugin can use: `forcedMove` (lower or stop a push), `actionCountered`, `rollRolled` with the save's `traits`, and
    `choice.countered` on an `actionStart`.
- **Per-class checks**: each class batch adds its ordering checks as `build/sim-checks/<class>.mjs`, which
  `build/test-sim.mjs` runs.

## The Ledger

`--ledger` keeps what every Atom of the class under test did (`sim/atoms/`, ADR 0014), in the rows `--json` writes:
`row.test.ledger.seat4[feature][atom]`, each figure a round fought.

| Field | What it counts |
| --- | --- |
| `used` | Times it was aimed at a creature by an action |
| `landed` | Times it was put on one, or hit |
| `triggered` | Rolls it was part of, and turns it weighed on |
| `changed` | Of those, the ones that came out otherwise because of it |
| `credit` | Hit Points by pillar: the ones the pillars hold, split |
| `rounds` | The same credit by when it was earned: between fights, 1st, 2nd, 3rd round, later |
| `lasted` | Creature-rounds it was on somebody. Renewed early, a round still counts once |
| `inside` | Hit Points of its owner's own damage that its own bonus or reroll made, or that a Stride saved by Speed or reach made room for. The totals hold them already, so they are told apart and added to nothing |
| `waste.overkill`, `overheal` | Hit Points past 0, and past the maximum |
| `waste.unused` | Rounds it had left when its bearer died or the fight ended |
| `waste.stackedUnder`, `stackedOver` | Hit Points it would have earned had a better bonus of its type not covered it, by whose; and what it covered of others', by whose |

Beside it, `row.test.spent.seat4[feature]` says what a feature's uses cost, a round fought: `uses`, `actions`, `reactions`,
`focus`, `slots` by rank, and `basic`.

- **`basic`** is what the same actions were worth on the basics (`sim/atoms/basics.mjs`): the best part of a turn its user
  could have played with Strides, plain Strikes and damaging cantrips alone, from where it stood and with the attacks it
  had made. It is in Hit Points of damage. A point healed is not a point dealt, so nothing is subtracted here.
- A plain Strike costs one action, or one and its reload, and asks for nothing first. A class whose plain attack is code of
  its own marks it `plainAttack`.
- `along` is what the character's other features earned during those uses, and an Atom's `lent` is what it earned inside another
  ability's use. A Strike's bonuses are credited to the features that gave them, and an arrow of Hunted Shot's to the bow.
- Reactions, focus points and slots are counted and not priced. A reaction taken in a class's code goes by the feature it
  was credited to, or by its plugin's name when it was credited with nothing.

`row.test.choices.seat4` counts the seat's `turns` and, for each action, how many of them it was `offered` and `chosen` on.
Two lists come of it (`sim/atoms/audit.mjs`): abilities offered on a fifth of the turns and taken on fewer than one in twenty of
those, and abilities taken on a fifth of the turns for less than the basics are worth. Either is a weak ability or one the
policy misreads. The audit points; nothing changes the policy by itself.

### Probes

`sim/atoms/probe.mjs` puts one effect on a plain character: the Replacement, or the plain caster. What it adds is its price. It is
used on a fixed schedule whatever the policy thinks of it, so a bad deal can score below zero.

- A bare name is the reference form: used once a fight, on the first turn it can be, on one target, for one round, automatically and
  for free. `frightened 1;targets=2;via=save;cost=2` says what differs: `size`, `targets`, `duration`, `via`, `every` and `cost`.
- A round runs from the start of its user's turn to the next. Nothing is renewed while it lasts, and nothing is spent with nobody
  in range. Bonuses to the character's own numbers are on all fight.
- `sim/atoms/probe-seat.mjs` plays them like a class's removals: `npm run sim -- sim/atoms/probe-seat.mjs --removal --subclasses
  "warrior~base,warrior~off-guard"`. A price is a loss with its sign turned.

### The Price book

`--probes <pass>` plays a whole pass of probes (`sim/atoms/passes.mjs`): `base`, `double`, `tax`, `sweeps`, `corners` and `allies`. The
rows each keeps with `--json` become the Price book: `node sim/atoms/prices.mjs base.json sweeps.json … martial=allies.json` writes
`sim/data/prices.json` and `Docs/sim/price-book.md`.

- The sweeps change one thing at a time from their Atom used every round, and give it as a factor. Used once a fight, most effects
  are too small to tell one factor from another. Duration is the exception: it is measured on a single use, since what is put on
  again every round gains nothing by lasting longer.
- A factor is given only where the price it is of can be told from nothing.
- Two Atoms outside the six, sickened 1 and temporary HP, are swept the same way and set beside frightened 1 and healing
  (`witnessCheck`). Where one is further from its kind than both margins plus a quarter, that kind's other Atoms need sweeps of
  their own. On Band v5 both agree.
- The prices on file (2026-12-21) were played on automation 54942c8, 600 days for the base pass, 1,000 for the tax and 1,500 for
  the sweeps.

### Pricing a feature

`npm run sim:price -- feature.json --level 10` says what a feature would be worth (`sim/atoms/price.mjs`). It is written as `{ name, cost,
limit, passive, atoms: [{ atom, size, targets, duration, via }] }`, its Atoms by the Price book's names.

- A form that was measured gives its own price. Any other is its Atom's price times a factor for each thing that differs, its
  kind's factors where it was not swept itself.
- The action tax is taken off for every use. It is never a factor: an effect worth 1 for actions worth 3.5 is worth −2.5.
- A reaction is charged nothing, with a warning: it costs what the class's other reactions would have done, which the
  calculator can't know. The fighter's measured reaction is its Reactive Strike, so charging that priced every reaction
  against itself.
- What was never measured, or lies outside it, is said in a warning.
- **How far off it is.** `node sim/atoms/trial.mjs precedents-rows.json` prices the official feats in `sim/data/trial-feats.json`
  (20 feats in their classes, 12 different feats, each at two levels: 40 measurements, written as Atoms) and sets each beside
  what its class lost without it. The
  average miss goes into `prices.json` (`miss`, `trial`), into every price's range, and into the book's last section. On
  Band v5 it is 1.2 VORP. Reactions read about 0.6 high, and features used once early about 0.3 low. A Strike's size is the
  trial's own reading of the rules (its average damage over 2d6's 7), so the miss includes that reading.
- `node sim/atoms/price-page.mjs out.html` writes the book as one offline page, where a feature is put together from menus. It carries the same
  arithmetic (`price-core.mjs`) whole, so the two cannot disagree.

### Official precedents

`npm run sim -- sim/removal-official.mjs --removal` takes every class feat of every official class away, one at a time, at the first two
levels it is held at, and `node sim/removal-official.mjs rows.json` keeps the figures in `sim/data/precedents.json`. They are against
**an empty Slot**, which flatters a feat: something else would take its place. `sim/official-seat.mjs` is the same 29 Builds as one family,
for their Ledgers.

On file (2026-12-21, Band v5): `sim/data/precedents.json` and `Docs/sim/precedents.md` cover 315 feats of 29 classes at 600 days.
`Docs/sim/official-ledger.md` is the 29 Default Builds' Ledger at 1,000 days. Its rows (85 MB) are too large to keep, and are read
from the run's report when the index is built.

### Feature cards

`npm run sim:index` writes what agents read instead of raw runs (`sim/index/`, into `sim/data/index/`): a card for every feature that was
measured, the prices, the classes, and a brief of 6 KB at most.

- A card's value comes from the most reliable source there is, and says which: a Removal, then a Swap, then the Ledger's estimate, then a
  price. What is too small to measure has no figure, only what it is under.
- Summaries and tags are read off the effects, never off flavour text.
- Likeness is the distance between ten numbers, each in its own spread over the cards: what a feature's points come from, whom it is good
  against, when, and how often it lands.
- The same data gives the same files. Numbers of one Band are never mixed with another's exchange rates.

The index on file (Band v5, 2026-12-21) holds 2,107 cards, 182 prices and 69 class rows. It was built from the official Ledger,
the precedents, the layers, and the four homebrew classes' Ledgers and Removals:

```sh
npm run sim:index -- official=official-ledger.json layers=layers-official.json our-layers=layers-homebrew.json \
  ours=saint,saint-ledger.json,saint-removal.json ours=soulbound,… ours=stargazer,… ours=assimilator,…
```

### Drafts

A feature nobody has built yet is written as a draft (`Docs/agents/draft-format.md`) and estimated in steps that add up: its effects' prices,
less what its actions earn its class, the rolls that already have such a bonus, the rounds its reaction is busy, and the feature it
replaces (`sim/index/draft.mjs`, `estimate.mjs`). `sweep` changes one thing at a time. What has no price is listed, and the three
nearest measured features stand beside every estimate.

`sim/index/check.mjs` then tries a draft in the engine, on its real class with the normal policy (`play.mjs`), over the same days with and
without it. What full runs measure is kept beside its estimate in `sim/data/index/calibration.jsonl`, and how far estimates have been is
shown with new ones, never added to them in silence.

### Asking it

`npm run sim:query -- <command> <json>` and a local MCP server (`sim/index/mcp.mjs`) answer the same five questions: `headroom`, `search`,
`estimate`, `sweep` and `check`. Agents start from `Docs/agents/designing-with-the-simulator.md`.

### The Power budget

`npm run sim -- sim/layer-seat.mjs --layers` plays every official class in three layers over the same days (`sim/layers.mjs`): its
**numbers** alone with one plain attack, its **class features** with every feat Slot empty, and its **whole** Default Build. The steps
say how much of a class is its sheet, its features and its feats, and where a homebrew class's steps fall among the official ones.

They describe a class and prove nothing against it: a feature that pays only with a feat looks small, and a class whose attack is
unusual compares less well.

`node sim/layers.mjs official.json homebrew.json` writes `Docs/sim/power-budget.md` from the two runs' rows (`--json`). It
starts with the mean of each step over the levels, with how many official classes are above each homebrew class in each one,
then gives a table per level. The one on file (2026-12-21) is Band v5's, at 1,000 days a fight.

### The Ledger report

`npm run sim -- <class> --family --ledger --paired` writes it (`sim/atoms/report.mjs`), and `node sim/atoms/report.mjs rows.json
--out ledger.md` writes it again from the rows a run kept (`--removals removal.json` sets the two side by side).

- **Gross** is a feature's own credit in VORP, through the exchange rates of each fight.
- **Net** is all its uses earned, its owner's other bonuses included, less what the same actions would have earned on the basics.
  The basics are held to what the plain Strikes of the same fights really earned, so a plain Strike nets nothing. A passive costs
  nothing: its net is its gross. Nets overlap, as losses do, and are not to be added up.
- A use that earns nothing itself (a move, a stance, a release) has no net. What it makes possible is credited elsewhere, and only a
  Removal can tell what it was worth.

- An Atom is read off the engine's own data (`atomOf`, `modifierAtom`, `damageAtoms`): a condition and its value, a modifier
  and its kind, a Strike's dice apart from its runes'. `describe(key)` says it in words.
- Credit a plugin records itself (a champion's reaction) has no finer Atom: it is filed under its feature's name.
- A feature's Atoms add up to its credit. Nothing is added to it, and the fights are the same with it on or off.
- A saved Stride is read against 25 feet of Speed and 5 of reach. A spec may name where more comes from (`speedFrom`,
  `reachFrom`).
- It costs about 9% of a run's time.

## Beside the score

None of these changes VORP or a Band position.

- **The score without healing** (`vorpTaken`, `scoreTaken` in `band-detail.json`): VORP as Bands v1 to v4 had it, with all the
  damage the party took in place of its deepest deficit. Beside VORP, it says how much of a class is its healing.
  `kpis.left` is the share still missing as the later fights of a day begin.
- **Bad days** (`badDays`, paired runs): `p10`, a day only one in ten is worse than, by its rounds and deepest deficit; and
  `worst`, the mean score of the worst tenth of days. `p10` leaves out whether someone went down: that is all or nothing and a
  third of a score, so 9% of such days and 11% would read as two different classes.
  A paired family's report gives both beside the official Builds' range, with how often someone went down and the party was wiped out.
- **Exchange rates** (`sim/atoms/rates.mjs`, `Docs/sim/rates.md`): what a Hit Point a round of each pillar is worth in VORP, at
  each level and in each fight. They are fitted on Paizo's own Builds, every class weighing the same, with an intercept and
  each Build's toughness from its sheet. A rate that falls to nothing when one class is left out is marked unreliable. They
  turn an Atom's Hit Points into points of VORP, as an estimate: a Removal is the truth.
- A Band writes each Build's share of all this to `sim/data/band-detail.json`, and the rates to `sim/data/rates.json`.
  What runs write is left out of the run cache's engine hash (`OUTPUT`, `sim/cache.mjs`).

## Removals

What a feature is worth to its class is measured by taking it away (`sim/removal.mjs`). A removal spec is an ordinary class
spec whose Subclasses are named `<subclass>~<what is gone>`, with the whole Build as `<subclass>~base`; `--removal` plays
every version over the same paired days, 600 a cell by default, and writes what each one loses.

- The loss is the base's VORP less the version's, averaged over the cells, with the margin that holds the true value nineteen
  times in twenty. Under half a point, or under its margin, it reads "too small to measure": unknown, not zero.
- **Instead** names the features whose credit rose once the thing was gone. A strong ability with a good second best loses little.
- Losses do not add up. Two features that compete for the same actions each look cheap, as the other takes its place.
- A negative loss is a finding: a default that hurts its Build, or something the policy plays badly.

## Known simplifications

Each one is a choice made to keep the engine fast and the results explainable. Any of them can be lifted when a
class turns out to depend on it.

- **Positions are on pf2e's grid** (`sim/engine/grid.mjs`, #154): `{ x, y }` in feet on 5-foot squares, a creature
  filling a space of its size (Large 2×2, Huge 3×3, Gargantuan 4×4).
  - Each side starts in a row facing the other, a square between creatures; a spec with `formation: "back"`
    (casters) starts 25 feet behind its side's front, so foes must get past it first.
  - Distance is pf2e's: square by square, every second diagonal 10 feet, from the nearest squares of two spaces.
    Reach 10 also reaches two squares diagonally.
  - A Stride ends on a free square within reach of its target, and takes one opposite an ally already there — a
    flank — before a nearer one.
  - Flanking is the rulebook's: the line between two allies' centres crosses opposite sides or corners of the
    foe's space, both reaching it.
  - Areas are their shapes: a burst from the grid intersection nearest its target, an emanation around its
    creator, a cone (a quarter circle) or a 5-foot line from its caster toward a target. Cones, lines and bursts
    are aimed at each foe in turn, so a caster can choose a placement.
  - **Friendly fire.** An area catches whom its `affects` says: a spell reads it from its text at extraction
    (`"enemies"` for "each enemy" or "creatures of your choice", `"allies"` for a spell that only helps, else
    `"all"`, pf2e's default — 401 of the 451 area spells). An ally caught counts against the cast, weighed 1.5 times
    a foe, so a caster spares its own unless the trade is worth it. A spec's hand-written class feature still catches
    enemies only unless it says otherwise; going through them is left for later.
  - **Targeting by Priority** (#159, `--targeting priority`, the default; `expected` is the targeting before it).
    A creature's Priority is what its next turn is expected to contribute — its best plan's worth in hit points
    (damage, healing, buffs, debuffs, denial), read once a round — over how hard it is to drop: Hit Points left over
    the chance its foes' attacks hit its AC. Among the targets of one action a creature picks by score weighed by
    Priority (×0.75 to ×1.5 against its side's average), so focus chooses whom, never which action. Enemies close on
    the Priority they can reach soonest; a party member closes on the foe nearest the ally it most wants kept up; a
    healer mends the more valuable of two wounded allies first.
  - **Bodies block** (#199). A Stride follows a real path: never through a foe's square (an ally's may be crossed,
    not ended on), pf2e's diagonals counted. With nobody on the straight line it walks straight; otherwise an A*
    search goes round. Too long a way round, it Tumbles Through the foe in the way (Acrobatics against its Reflex DC;
    the crossing costs double). A foe stopped short of a square a straight line would have reached loses about an
    action of its offence, credited under Mitigated (`body-block`) to the bodies in its way. A party member closing
    on a foe prefers a square between it and the ally it most wants kept up (its highest Priority within 30 feet of
    that foe): the line. Fights run as fast as before it. The per-class ordering checks keep `expected` targeting, as they test a
    class's own mechanics. Planning every creature's turn once a round costs about twice the time per fight.
  - **Damage avoided by position** (#156). A combatant that fights from range (`formation: "back"`, or no melee
    reach), standing in a melee foe's reach, may Step 5 feet out of it — no Reactive Strike — weighed at about an
    action of each foe it leaves. A creature that moves of its own accord out of a foe's reach marks that foe kited;
    the Stride the foe then spends to close again is priced as its Shadow turn and credited to the mover under
    Mitigated (feature `kiting`), as a Shove's is. Areas a creature is not in because of where it stands are not
    credited: nobody chose to stand there.
  - A homebrew spec reaches the grid through its door (`sim/engine.mjs` there), which falls back to the line on an
    automation from before #154.
- **Persistent damage from a Strike's crit** is the rolled value, fixed, rather than re-rolled each tick. Persistent
  damage from a save lands on a failure, doubled on a critical failure.
- **A non-basic save** deals full damage on a failure, double on a critical failure and none on a success. Spells whose
  text halves on a success are marked `basic` in their spec.
- **Shields** have Hardness but no Hit Points, and never break. Shield Block answers physical damage from Strikes.
- **Reactive Strike** answers move, manipulate and ranged actions that start within reach. A crit disrupts a
  manipulate action.
- **Grabbed** ends with its duration; there is no Escape action yet.
- **The policy is greedy**, deciding one action at a time. Its heuristic values steer play only and never decide
  credit. Threat and pressure are recomputed once per turn.
- **A sustained spell's cast is valued over two rounds** (now, and while it may be Sustained, about once more); each
  Sustain is then weighed on its own. An area that hurts whoever ends a turn in it (conjured clockwork, ice storm,
  voracious gestalt) is read as one save a round for its occupants, as it is Sustained.
- **Spell slots** are rationed per fight: the slots left of each rank divided by the fights left in the day's budget,
  rounded up, plus one in a Severe fight.
- **Rests** are 10 minutes. Every wounded character gets one Treat Wounds from the medic expected to heal most, and everyone Refocuses
  once.
- **Enemies play to win.** The greedy policy focus-fires whatever it is most likely to drop, so the absolute down
  rates run higher than at most tables. VORP and the Band are relative, so this weighs on every class alike.
- **Not modelled yet:** Hero Points, Recall Knowledge, hidden or undetected creatures from Stealth, summons, and the
  bestiary's poisons and diseases (#205).

## Performance

About 1.7 s of CPU per 1,000 squad fights on one thread, after per-turn memoisation and cached degree tables.
`runCellParallel` spreads shards over the cores. On a 12-core machine shared with other load, 10,000 fights took
16–20 s of wall time. Run `SIM_TIMING=1 npm run test:sim` on an idle machine to measure it again.
