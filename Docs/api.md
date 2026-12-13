# The API

`game.modules.get("isaacs-pf2e-automation").api` — published at `init`, and announced with the
`isaacs-pf2e-automation.init` hook (`(api) => …`). Register on it in your module's `setup`: every module's
`init` has run by then, and the wraps the stages hang off are installed during this module's `setup`, which
reads its stages when it runs, not when it installs.

This file is the contract. Anything not listed here may change in any release; anything listed changes
shape only in a major version. A change starts here, then in `scripts/api.mjs`.

| Since | Meaning |
| --- | --- |
| 1.0.0 | Everything below unless marked otherwise |
| 1.1.0 | The rider engine, areas left behind, the `counteracted` hook — marked where they appear |
| 1.2.0 | The vanilla table and `api.vanilla` — marked where they appear |
| 1.3.0 | `checkPipeline.gate` — marked where it appears |
| 1.4.0 | The `requires` key and its cast stage — marked where they appear |
| 1.8.0 | The use pipeline's four doors, rules patches, the condition gate — marked where they appear |
| 1.9.0 | Refocus, one of a trait a turn, the familiar kept like a Dependent, granted spells — marked where they appear |
| 1.10.0 | No API change: the release carries the Simulator (`sim/`, outside the module zip) the homebrew's specs run on |
| 1.11.0 | No API change: the Simulator's Catalogue, feat compiler, Swaps and every Paizo class spec |

## Pipelines

One wrap per pf2e method, owned by this module. Other modules add **stages**. Every pipeline sorts its
stages by ascending `priority` (leave gaps), refuses a second stage with the same `name`, and has
`stages()` → `[{ name, priority }]` in run order (`{ before, after }` for those with both).

| Key | Wraps | Register | A stage is |
| --- | --- | --- | --- |
| `castPipeline` | `SpellcastingEntryPF2e#cast`, an action's `toMessage`; *(1.8.0)* an action's or feat's use from the sheet or a macro, a consumable's `consume` | `before(name, priority, fn, { doors })` · `after(name, priority, fn, { doors })` | `before(item, options)` → **truthy** to continue; anything falsy refuses (a closed dialog's `null` refuses). `options` reaches the system, so a stage may leave something on it. `after(cast, item)` once the use reached the table: `cast` is what was posted (a chosen variant), `item` what the user owns. A throw stops the use. *(1.8.0)* `doors` — which uses a stage runs on: `"spell"`, `"action"`, `"feat"`, `"consumable"`; default `["spell"]`, so a stage registered before 1.8.0 still sees spells only. `doorOf(options)` says which door a use came through |
| `damageBus` | `ActorPF2e#applyDamage` | `interrupt(name, priority, fn)` *(1.8.0)* · `before(name, priority, fn)` · `after(name, priority, fn)` | `interrupt(actor, params)` is **awaited** before the `before` stages — it may ask a person, "you would take damage" — and may return an undo, awaited too. `before(actor, params)` → may return an **undo**, called in a `finally`. `after(actor, params, hpBefore)`. Isolated: a throw is logged and the rest run |
| `checkPipeline` | `game.pf2e.Check.roll` | `before(name, priority, fn)` · `gate(name, priority, fn)` *(1.3.0)* | `before(check, context)` → a new context, or mutate the one given. Isolated. `gate(check, context)`, awaited before every stage → falsy refuses the roll (it returns `null`, as a closed dialog does); a throw counts as no objection. `gates()` lists them |
| `rerollPipeline` | `game.pf2e.Check.rerollFromMessage` | `before(name, priority, fn)` | `(message, options)` → truthy to allow; falsy refuses (say why yourself). A throw counts as no objection |
| `actorPreparation` | character `prepareDerivedData` | `after(name, priority, fn)` | `(actor)`, synchronous, after the system's own preparation. Isolated |
| `itemPreparation` *(1.8.0)* | a weapon's and an armor's `prepareBaseData` | `after(name, priority, fn)` | `(item)`, synchronous, right after the system's own base preparation of the item — before the actor builds its Strikes and AC from it. Isolated |
| `detectionModes` | `TokenDocument#_prepareDetectionModes` | `after(name, priority, fn)` | `(tokenDocument)`, synchronous; edit `detectionModes` in place. Isolated |

One pipeline, four doors (*1.8.0*, `Docs/adr/0006`): a spell cast, an action posted, an action or feat **used** (the
sheet's use button or an item macro — gated before pf2e spends its frequency), a consumable **consumed** (deleted
only after the `after` stages have run, so a rider resolved against it finds it; its last use's card carries a copy
of it, so a rider the GM resolves later — one per target — still does).

The cast pipeline's own stages: **what a form forbids** at `4` *(1.4.0)*, **what a spell needs** at `5` *(1.4.0)*, **a minion sacrificed** at `6` *(1.4.0)*, **a variant from the weapon in hand** at `7` *(1.4.0)*, **the actions spent** at `8` *(1.4.0)*, **a choice made as it is cast** at `9` *(1.4.0)*, **area targeting** at `10`, **spell frequency** at `50`
(`api.castPipeline` exports them as `CAST_PRIORITY` in the source; the numbers are the contract).

Characters prepared before `setup` — every one in the world, at load — have not been through
`actorPreparation` yet. A stage that must be true from the first frame re-prepares the actors it cares
about at `ready` (`actor.reset()`).

## Area targeting — `api.targeting`

`run(spell, options)` → `true` to cast, `false` when the caster backed out. Called by the cast pipeline;
call it yourself only for an ability that reaches the table some other way.

Registries, all awaited in ascending priority:

| Method | `fn` | Answers |
| --- | --- | --- |
| `registerPreAim(name, priority, fn)` | `(spell, options)` | `false` refuses the cast before anything is asked or aimed |
| `registerAimed(name, priority, fn)` | `(config, regions, originToken)` | a boolean ends the run with that answer (a placement about a place, not people); `undefined` carries on to the review |
| `registerAfterAim(name, priority, fn)` | `(config, regions, originToken)` | — runs after targets are set, while the placed Regions still exist |
| `registerOriginResolver(name, priority, fn)` | `(actor, item)` | a token to measure range and line of effect from, or `null`; first answer wins |
| `registerRangeExemption(name, priority, fn)` *(1.9.0)* | `(item, targetToken)` | `true` lets that target through the range check (an authored `rangeExempt: "ever-charge"` is built in: a creature that was ever the caster's charge) |
| `registerScopePredicate(name, fn)` | `(item)` | `true` puts an unauthored item in scope under the `registered` setting |
| `registerAreaCount(fn)` | `(cast, options)` | how many areas this cast places, or `false` to refuse. One per world |
| `registered()` | — | everything registered, for the console |

`api.areas`: `placeArea(config, originToken)`, `discardArea(regions)`, `originOf(region)`,
`shapeFromArea(area, originToken, point)`, `aimAngle(from, to)`, `catchTokens(region, config, originToken)`,
`configFor(item, override)`, `originTokenFor(actor, item)`, `canRotate(type)`, `feetOf(range)`, `REAIM`,
`VARIANT` (the symbol a chosen shape's spell travels on, on `options`).

### Authored config

An item opts in with `flags[<scope>].areaTargeting` — `{ area, affects, includesSelf, includesNeutral,
requireLineOfEffect, predicate, anchor, maxTargets, range, areas, length, heightening, alternateArea }` —
(*1.9.0* `summon: { traits, anyTraits }` — a square to summon a common creature into, with every one of `traits` and one of `anyTraits`, at most the rank's level), and may offer a shape choice with `flags[<scope>].areaTargetingShapes` (each `{ type, value, label, predicate, overlay, areas }`; *1.8.0* a shape's own `maxTargets` and `range` win over the item's — one target within 60 feet, or all in a cone). `<scope>` is this module's id or any
id registered with `api.flags.registerFlagScope`, so a module keeps authoring under its own namespace.

### Heightening — `api.heightening`

`registerStepProvider(name, fn)` — `(rollOptions: Set) => steps` for growth a cast rank cannot express
("heighten as though you were 4 levels higher"); answers add up. Also `bonusStepsFrom(options)`,
`effectiveLevel(actor)`, `stepsFor`, `applyHeightening`, `applyThresholds`, `thresholdsCrossed`, `valueAtLevel`.

An authored `heightening` block grows `maxTargets`, `range`, `areas` and `length` per step (`interval` ranks
each), at named character levels (`at: { level: gains }`), and — since 1.2.0 — at named cast ranks
(`atRank: { rank: gains }`, pf2e's own "Heightened (3rd) You can target up to five creatures").

## Allowances

- `api.spellFrequency` — a spell's `system.frequency` is spent on cast and refused at zero.
- `api.frequencyGuard` — a feat's or action's use card at zero uses is refused unless pf2e just counted
  that use. `exempt(slug)`: leave a slug alone whose uses another module counts itself.
- `api.recharge` — ISO-interval frequencies (`PT10M`, `PT1H`, …) refill as world time passes.
  `refillPeriod(per)` refills every item whose `flags[<scope>].recharge.per` is `per` — call it when a
  period of your own turns over.
- `api.economy`: `intervalSeconds(per)`, `mayPost({ type, slug, frequency, justCounted })`.
- `api.usage` *(1.8.0)* — a consumable's `system.usage` (held in one or two hands, worn, affixed to a shield or to
  armor) is met before it is used, for consumables with the `gadget` trait. `enforceTrait(trait)` adds another trait;
  `unmetUsage(item)` → `{ key }` or null; `traits()`.

- `api.refocus` *(1.9.0)* — pf2e's Refocus restores a Focus Point, for every class (`Docs/adr/0010`): 1 point, never past the
  pool's maximum, the world's clock 10 minutes on; refused with no focus pool or in an encounter. `registerRequirement(name,
  fn)` — `(actor)` → a reason it is refused, or null (a witch: a living familiar); `registerAmount(name, fn)` — `(actor)` →
  points restored, the most any answers; `refusalFor(actor)`; `registered()`; `HOOK`, the hook fired after,
  `(actor, { restored, message })`. The world setting `refocusRestores` switches the restoration off, not the requirements.
- `steadyCasting: { dc }` *(1.9.0)* — before this module's reactions disrupt its holder's spell (Counterspell, Distracting
  Explosion), a flat check rolls; a success lets the cast go ahead (*Steady Spellcasting*).
- `choiceExcludesHeld: { tag, flag }` *(1.9.0)* — as the feat is created its ChoiceSet leaves out what the actor already holds
  with that tag (*Major Lesson*). `takenAgainAt` may be a list: the level each further copy needs, none past it.
- `requires: { targetBleeds, orLastHit }` *(1.9.0)* — the cast is refused unless the target takes persistent bleed damage, or the caster's
  last act was a hit on it with a weapon dealing `orLastHit` (*Blood in the Water*).
- `requires: { strikeTagged }` *(1.9.0)* — the use is refused without a Strike whose item carries the tag (*Sympathetic Strike*).
- `consecutiveHit: { slug, option }` *(1.9.0)* — an attack with that weapon right after a hit with it on the same creature switches
  the holder's toggle `option` on; any other attack or use switches it off (*Wild Witch's Armaments*' nails).
- `counterspell: "prepared"` *(1.9.0)* — before a spell is cast, an enemy who sees the caster and holds the same spell prepared
  and unexpended is offered the reaction; taken, the slot is expended and its spellcasting rolls against the cast's DC; a
  counteract refuses the cast. A subtle cast offers nothing.
- A subtle cast *(1.9.0)* — a spell's card carrying the subtle trait is whispered to the caster's owners and the GMs.
- Skills *(1.9.0)* — with the world setting `skillRules` (on by default), a feat taken by hand whose prerequisite reads "<rank> in
  <skill>" (or several, joined by "or") is refused while unmet, and a character's source skill rank rises one step at a time,
  to expert at most before 7th level and master before 15th.
  A module that restored the point itself stops doing so on this version.
- `self:all-concealed` *(1.9.0)* — a creature carrying this roll option (an effect's `RollOption`) rolls the concealed flat check before
  every attack, unless it has greater darkvision (*Shroud of Night*).
- `api.turnLimit` *(1.9.0)* — one use of a limited trait each turn, in an encounter: a second is refused (`hex` built in).
  `registerTrait(trait)`, `traits()`. The authored key `liftsTurnLimit: "<trait>"` lifts it for the holder (*Hex Master*).

### The familiar — since 1.9.0

Every familiar with a master is a minion: the master holds **Command a Familiar**, and in an encounter an uncommanded
familiar's checks and moves are refused (keyed on the actor type: a familiar carries no traits). A familiar ability past
the master's daily count is refused, and once the day's picks are made they change at the next night's rest
(`Docs/adr/0009`). Authored keys:

- `keepsFamiliar: { holdsSpells, attribute, replacedAtRest, refocusNeedsFamiliar }` — the familiar is made if its master
  has none; with `holdsSpells: "<class>"` a prepared entry in the tradition of `proficiencies.aliases[<class>]` is its
  spells — a spell put there is learned, and refused with no living familiar; preparing a spell it does not know is
  refused — kept on the familiar and carried to its replacement; `replacedAtRest` replaces a dead familiar at the night's
  rest; `refocusNeedsFamiliar` adds a Refocus requirement (*Familiar (Witch)*); `learns: { cantrips, first, perLevel }` asks
  the master, as the entry is made, for that many cantrips and 1st-rank spells, then `perLevel` at each level gained, of
  ranks it has slots for — common spells of its tradition — and puts them in the entry.
- `flanksFor: { reach, visual }` — on an effect (a rider's `config`): its holder flanks for its allies, its master too, though it
  cannot attack — opposite sides as pf2e measures them, within `reach`; with `visual`, not against a blinded enemy or while
  invisible (*Familiar of Flowing Script*).
- `objectFamiliar: true` — asked as it arrives; an object familiar has land Speed 0 until it has *animated*, is given *construct*
  at each rest (its Tough waived), and is refused movement abilities at Speed 0; *animated* is refused for any other
  (`pickRequires`: `waivedFor: "object"`, `needsSpeed`, `objectOnly`).
- `releasesFamiliar: true` — its holder has *Release your familiar* (the old one's link cut, a new one made); a Pet taken by hand is
  offered for retraining when another item keeping a familiar arrives (*Pet*). `asksAquatic: true` — asked as it arrives;
  an aquatic familiar, and any replacing it, has a 25-foot swim Speed, no land Speed and `self:trait:aquatic`.
- `familiarLearns: true` — the familiar's keeper has *Teach your familiar*: a scroll of its tradition consumed, or Learn a Spell from
  another witch's familiar present (the offering told to the GM, the tradition's skill against the spell's DC); an hour passes
  and the spell is put in the familiar's entry; a spell off the tradition is refused.
- `familiarAbility: "<familiar-abilities slug>"` or `{ slug, predicate }` — the holder's familiar always has it, outside the
  day's picks (a patron; `class:witch`, so a dedicant's familiar does not).
- `familiarActions: [<actionspf2e slug>]` — pf2e actions put on the holder's familiar and kept on a replacement (*Spirit
  Familiar*'s Shed Spirit, *Patron's Presence*).
- `keepsFamiliar.slots: "archetype"` — the kept entry has a multiclass archetype's slots: one cantrip, then by the
  `spellcastingBenefit` (`"basic"`, `"expert"`, `"master"`) its holder's feats carry, one more of every rank but the two
  highest with `spellcastingBreadth`. `extraCantrips: n` adds cantrip slots to the kept entry (*Cantrip Expansion*); `extraSlotBelow: n` one slot `n` ranks below its
  highest, never at 10th (*Spell Battery*); `extraSlots: { <rank>: n }` more slots of a rank it already has (*Patron's Truth*).
- `refocusRefills: true` — Refocus refills the whole pool (*Hex Focus*). `sustainsAnother: { trait, allWithTrait, allIfHolds }`
  — the use Sustains one of the holder's running spells, or every one with the trait (*Cackle*, *Hex Master*).
- `spellshape: { range, touch, widen }` — the item, used or posted, arms its creature's next use only: a Cast a Spell takes
  the shape (an authored range `range` feet longer, a touch spell reaching `touch`, a burst of 10 feet or more 5 feet wider, a
  cone or line of 15 feet or less 5 longer and a longer one 10), anything else wastes it, the turn's end clears it (*Reach
  Spell*, *Widen Spell*); *1.9.0* `rankLess: n` casts the shaped spell `n` ranks below the highest its caster can cast, `extraTargets: n` lets it take `n` more targets, and `requiresSpell` may ask `{ trait, singleTarget, harmful }` (*Split Hex*); `toggle: true` switches pf2e's own spellshape toggle on while armed and through the shaped spell's
  damage, off at the next use or the turn's end, and `requiresSpell: { damaging, tradition: "witch" }` refuses another spell
  (*Spiritual Secret*); `actionsLess: n` casts the spell `n` actions cheaper, never under one, and with `requiresSpell:
  { belowHighest }` only a class cantrip or a spell that many ranks below its entry's highest slot — another is cast at full
  cost, the use wasted (*Quickened Casting*); `requiresCharge` (feet) refuses the use with no charge that near, `origin: "charge"` measures the shaped
  spell from that charge, and `incantation: { option }` asks the charge's owner to spend its reaction, setting `option` on
  the caster for the cast (*Seneschal Spell*'s subtle trait).
- `pickRequires: { abilities, masterLevel, masterHas, focusPool, slotRank, familiarTrait, cantrips, crafting }` — on a familiar
  ability: picking it is refused, with the reason, until the familiar has those abilities, its master that level or item, a
  focus pool, slots of that rank, cantrips or that Crafting rank, and the familiar that creature trait.
- `offeredAt: "creature-falls"` with `offeredWithin` (feet) — a creature starting a fall that passes that near offers the
  item aimed at it, out of no range for the drop; an effect's `slowsFall` (a rider's `apply`) then holds the fall to that many
  feet a round, harmless on landing, and ends there (*Gentle Landing*).
- `offeredAt: "ally-moves-near"` with `offeredWithin` (feet) — an ally moving through a square that near offers the item aimed at it; the
  rider apply type `familiar-flies-to` (`{ feet }`) flies the caster's familiar toward it and, ending adjacent, has it carried, the ally
  in standard cover, until the caster's next turn (*Sheltering Wings*).
- `wouldTakeDamage.forFamiliar: true` (with `reduce`, `reducePerRank`, `immuneTo`) — damage about to land on the holder's familiar is put
  to its master; taken, the master's reaction is spent, the damage lowered, immune to `immuneTo` for that damage alone, and the
  item used after (*Phase Familiar*).
  `commandsFamiliar: true` — the use Commands the holder's familiar (*Patron's Puppet*); `offeredAt` also casts a spell, and
  is not offered when the use would be refused (`sustainsAnother` with nothing to Sustain — *Effortless Concentration*).
- A vanilla entry may carry `byType: { <item type>: { …keys } }` for a slug two items share (*Patron's Presence*, feat and
  action).
- `ifTrainedChoose: { skill }` — "you become trained in it; if you were already trained, a skill of your choice": `skill` a slug, or
  `"granted"`, the skill an item this one granted trains; when it was trained before the item arrived, the user picks an
  untrained skill and an upgrade to trained is written onto the item (*Witch Dedication*).
- `repertoireCantrips: n` — as the item arrives, the user picks `n` common cantrips of each spontaneous entry's tradition it does
  not hold, put in that repertoire and gone with the item (*Cantrip Expansion*'s spontaneous half; `extraCantrips` the prepared). *(1.9.0)* On a familiar ability, the master's repertoire, and the answer is remembered: picked again on a later day, the same cantrips come back unasked (*Cantrip Connection*).
- Temporary items *(1.9.0)* — an effect put on by one of a character's temporary items (pf2e's daily crafting) ends at that
  character's next Rest for the Night, wherever it is (*Cauldron*). `grantsFormulas` takes `anyTraits`, a `maxLevel` for its
  base formulas, and `byLevel: { from, every, count }`, one more formula of at most that level as each is reached.
- On a familiar ability *(1.9.0)*: `masterEffect: { uuid }` keeps that effect on the master while held (*Extra Alchemy*);
  `masterAction: { name, text, actions, traits, frequency, adjacent, resource: { slug, amount } }` gives the master an action, refused
  unless the familiar is adjacent with `adjacent`, adding to a special resource (*Extra Vial*) — with `on: "familiar"` the familiar's own action, `inSpace` refused unless it
  shares its master's space, `riders` carried on the granted action (*Recall Familiar*'s `fetch-familiar`, `maxFeet` 5280 and the teleport
  refusals), `healsMaster: { die }` (*Restorative Familiar*), `restoresInnate: { from }` (*Innate Surge*); *(1.9.0)* a list grants several actions, each with `minutes` (the clock moved on, never in an encounter),
  `brews: { lasts, infusions }` (a pot that stands `lasts` minutes) and `serves: n` (its n-th infusion, in order, once — *Pot of Tea*), and `requires`; `handsTools: { maxBulk }` — a toolkit of the master's of `maxBulk` or less given to the familiar (off the master's person) or taken
  back, one at a time, which a `requires.carries` counts while the familiar stands within 5 feet (*Toolbearer*); `toggleForm: { image, ask, label, rules, duration, dormant }` — the familiar's shape change, on and off, its token image
  asked once and kept with `ask` (*Master's Form*, *Plant Form*); `absorbs` — the familiar's token taken off the board as a mark on its master,
  and put back (*Absorb Familiar*); `instillsPoison` and `appliesPoison` — one of the master's injury poisons spent into the familiar, then put on an adjacent ally's
  weapons until that ally's next hit, which posts it against the creature hit (*Poison Reservoir*); `keys` — authored keys the granted action carries (*Alchemical Gut*'s `swallowsBomb`: a bomb fed to the familiar comes back a
  minute later distilled, or spent on it when above its master's level − 1; *Item Delivery*'s `deliversItem` and `handsOver`: a held item of
  light Bulk taken by a Command and handed to, or an elixir administered to, a creature within 5 feet); `reopensPicks` — the day's picks open for one swap (*Versatile Form*); `valet: { maxBulk }` — a retrieval spending one of a Commanded
  familiar's held actions: a worn item of `maxBulk` or less, never one in a container, into a free hand (*Valet*); `landSwimFromTop` — the familiar's
  `flags.<module>.landSwimTop` is the highest land or swim base Speed its other abilities set (25 at least), for its own rules to read
  (*Amphibious*); `stillInvisible` (*Elemental Familiar (Air)*), `warmsAround: { radius }` (*Fire*), `resistsMetal` (*Metal*),
  `lightHeals` (*Wood*).
- *(1.9.0)* `healsOnRefocus` — its master's Refocus heals the familiar by the master's level (*Focused Rejuvenation*);
  `actsUncommanded` — in an encounter an uncommanded familiar still makes one check or move a round (*Independent*);
  `wouldTakeDamage: { forFamiliar, takesAll, ifDropping }` on the familiar's ability — a blow that would drop it is put to its master,
  who may spend a reaction to take the whole of it while the familiar's Hit Points do not move (*Lifelink*).
- `accompanies: { skill, bonus, masterBonus }` *(1.9.0)* — on a familiar ability: its master's check in `skill` takes a circumstance `bonus`
  (`masterBonus` at master proficiency) while the familiar is on the master's scene and able to act (*Accompanist*).
- `choiceExcludesOwn: { flag }` *(1.9.0)* — as a copy is created, its listed `ChoiceSet` leaves out what its other copies chose (*Skilled*).
- `revivesAtRest` *(1.9.0)* — on a familiar ability: dead at its master's night's rest, the master is asked whether to bring it back,
  abilities and all (*Mass-Produced*). `asksMasterLanguage` — as it arrives, one of the master's languages is picked and the familiar
  speaks it (*Speech*).
- `ignoresDifficultTerrain` *(1.9.0)* — on any item: this module's difficult terrain (a lingering area's, an enemies-only one) costs its
  holder nothing extra (*Levitator*). Every lingering terrain is now the module's region behavior, which reads it.
- `burstsOnDeath: { below, plantBonusPerRank, radius }` *(1.9.0)* — on a familiar ability: as the familiar drops to 0 Hit Points, a 3-action
  Heal `below` ranks under its master's highest slot heals the living within `radius` feet, plants by `plantBonusPerRank` × rank more, and
  harms the undead there on a basic Fortitude save (*Verdant Burst*).
- `deliversTouch` *(1.9.0)* — on a familiar ability: a touch spell cast with the familiar in its master's space may be delivered by it —
  a target within its land Speed and touch passes the range check, its token moves beside the target and its actions are spent (*Spell Delivery*).
- `familiarCasts: { below }` *(1.9.0)* — on a familiar ability: as it arrives, one of the master's spells prepared today or in a repertoire,
  `below` ranks under its highest slot, is put in an innate entry of the master's tradition, attribute and proficiency, once a day, measured
  from the familiar's token (*Spellcasting*).
- `familiarAura: { radius, label, rules }` *(1.9.0)* — on a familiar ability: creatures within `radius` of the familiar carry an effect of
  `rules` (*Purify Air*).
- `needsMasterCast: { traits }` *(1.9.0)* — a familiar's action is refused unless its master cast a spell with one of `traits` this turn
  (*Lightning Needles*).
- `inscribesSeal` *(1.9.0)* — on a familiar ability: at its master's night's rest an element is asked (air, earth, fire, metal, water, wood),
  and `sacrificedForSpell` answers spells of that element's trait too (*Seal-Bearer*).
- `sacrificedForSpell: { trait, perRank }` *(1.9.0)* — on a familiar ability: casting a damaging spell with `trait` and no duration asks
  the master's owner; taken, the familiar dies before anything is rolled and that spell's damage takes `perRank` × rank status (*Kindling*).
- `aidsMaster: { skills, recallKnowledge, skilled }` *(1.9.0)* — on a familiar ability, with a `masterAction` carrying `preparesAid`: prepared,
  the familiar's one reaction a round Aids its master's check in `skills` (or a Recall Knowledge with a skill its Skilled chose),
  asked of the master's owner, +1 circumstance, +2 at master proficiency (*Partner in Crime*, *Second Opinion*).
- `avoidsDamageOnSave: true` *(1.9.0)* — the item's `ChoiceSet` names a save; its holder's success on that save empties the next damage
  it takes, within a minute, and nothing else (*Damage Avoidance*).
- `continuesNextRound: { option }` *(1.9.0)* — a use made the round right after the last continues it: no frequency spent (the refill
  stamped from the last round), and its creature carries the roll option `option` for its riders (*Vina Song*).
- `animatesHut: { hp, hardness, guardFeet, speed, size, rank }` — *Animate a hut* (a day; not in an encounter) makes an NPC hut on the
  scene with its witch's AC, saves and Perception, `hp` Hit Points, `hardness` off each blow, construct armor, and no attacks or
  skill checks; a new one ends the last. *Command your hut* (1 action, auditory, concentrate) gives Guard, Hide, Leap, Lock or
  Move, in force a round later, kept by the hut whatever becomes of its witch (*Witch's Hut*).
- `anointsBroom: { fly, laden, ladenPenalty, crash, broomstick, broomstickBonus, formula }` — at the night's rest a staff, polearm
  or broom its holder owns is anointed (the magical trait added, the last one's taken back); *Ride* starts and ends a fly Speed of
  `fly` (`broomstickBonus` status more on a flying broomstick, which may be let work for anyone) while it is held, `ladenPenalty`
  less above `laden` Bulk, the ride ended and the rider put down above `crash`; a Strike with the ridden weapon is refused; the
  `formula` is added to the formula book (*Witch's Broom*).
- `reflectsSpell: true` — after a successful `counterspell`, a spell with a target or an area is offered back: taken, its card is posted
  at its own rank with its caster the only target and no area, the caster saving from it (*Reflect Spell*).
- `covenSpell: { within }` — on a reaction: before an ally's spell is aimed, each holder within `within` feet with a reaction is asked:
  a status bonus to that spell's damage equal to its rank (for a damaging spell with no duration), or one of its own `spellshape`
  items that fits the spell and has a use left (when the ally's spell takes no shape already); taken, the reaction is spent
  (*Coven Spell*).
- `bottlesHex: { minutes, cackle }` — its holder has *Brew a witch's bottle* (refused in an encounter or with no Focus Point): a hex
  that targets a creature, and Cackle for a sustained one, are put in a potion for 1 or 2 Focus Points and `minutes`; drunk, the
  hex is cast at the drinker by its brewer at no cost, Sustained once the round after when it carries the Cackle; the points are off
  the brewer's focus pool's maximum while it stands; at the brewer's next rest it goes; while carried, *Render a witch's bottle
  inert* ends it (*Witch's Bottle*).
- `ceremonialKnife: { rank, from, every }` — at the night's rest, with a living familiar, a knife-group weapon is made a wand of one
  of the familiar's spells, at a rank up to `rank` (one more at `from` and every `every` levels); its maker's *Activate* casts it
  once a day with no slot, a second use offers the overcharge (DC 10 flat, a failure breaks it; a broken one is destroyed), and a
  new knife ends the last (*Ceremonial Knife*).
- `portent: { within, table }` with `offeredAt: "creature-drops"` — a creature dropping to 0 Hit Points within `offeredWithin` feet
  offers the reaction; used, a d12 picks the type on `table`, and the first damage of that type the holder or an ally deals an
  enemy before the end of the holder's next turn takes the holder's level more (*Portents of the Haruspex*).
- `scatterSwarm: { types }` — refused unless a swarm shares a square with the user's familiar; one of `types` is asked, the use's
  card gains it as a trait, and the swarm takes damage of that type equal to its weakness to area damage (*Scatter Swarm*).
- `familiarLanguage: { suspendDays }` — as it arrives the GM is told whose kin the holder can speak with; a familiar replaced by
  another creature puts a `suspendDays`-day effect on the holder, and the GM is told (*Familiar's Language*).
- `raisesDead: { withinDays, costPerLevel: { <from rank>: gp } }` — the cast's one target must be dead, no longer than `withinDays`
  of world time (recorded as it died); the caster must hold the level × gp cost in coins; the GM and the dead creature's owner are
  asked, and either refusal fails the spell, nothing paid (`target:effect:raise-dead-refused` for its riders); agreed, the cost
  is paid and its daily resources emptied before it returns (*Raise Dead*).
- `turnsBack: { trait, save, condition, bonus, endsSource }` — on a reaction: before a spell or action with `trait` is used on its
  holder, who sees the user and has its reaction, the holder's owner is asked; taken, the user rolls `save` against the holder's
  spell DC — a failure gives the user `condition` and the holder a `bonus` status bonus to saves and AC against that item for
  the round, a critical failure the condition and the holder dropped from the targets; `endsSource` ends the effect that granted
  the reaction (*Fight with Fear*). A spell with the contingency trait ends its caster's effects from any other as it is cast.
- `unarmoredProficiency: true` — on an effect: while it is on its holder, AC uses the unarmored proficiency even in worn armor, and
  the armor's item bonus and the effect's do not add (*Spell Effect: Mystic Armor*).
- `siphonsPower: { below }` — refused once its holder has acted this turn (in an encounter, its own turn only); used, the user
  picks a spell an item granted into the familiar's entry and a rank from its own to `below` under that entry's highest slot,
  and it is cast at once, spending no slot (*Siphon Power*).
- `swapsSlot: { spell, chooseTrait, minRank, minutes }` — with its `grantsAction` as the activity: refused in an encounter or with no
  living familiar; used, a prepared, unexpended slot of the familiar's entry of at least `minRank` and the spell's own rank holds
  `spell` — or the one picked as the item arrived, a common spell with `chooseTrait` on the witch tradition's list — from then on,
  the clock `minutes` on (*Rites of Convocation*, *Rites of Transfiguration*).
- `spiritObject: { stride, range, dice, bulkPerRank }` — refused unless its one target is an object of at most `bulkPerRank` × rank
  Bulk; cast, the type is asked and the object placed `stride` feet away within `range` of the caster, who holds a once-a-round
  *Command* — move it again, or Strike an adjacent creature with her spell attack for (`dice` × rank)d4 — and a *Dismiss*; a new
  cast puts the old one to rest (*Spirit Object*).
- `designatesCharge: { count, excludes }` — at the night's rest the owner names `count` creatures (`"int"`: the Intelligence
  modifier) as charges, kept on the holder, with *Sense your Charge* granted; `excludes` (`"familiar"`, `"minion"`) are never
  offered (*Witch's Charge*, *Witch's Communion*, *Seneschal Witch Dedication*).
- `asksSuboption: { spell, effect, option }` — on the cast of that spell and each Sustain, the caster is asked which of the
  `option` toggle's suboptions holds on its effect (compendium source `effect`), wherever the effect stands (*Multifaceted Will*).
- `chargesByPatron: { flag }` — an allied character in the holder's sight, on its scene, carrying the patron its `ChoiceSet`
  `flag` chose counts as its charge, on top of those named (*Patron Reborn*); `impartsRitual: { slug }` — an action to give
  that ritual, which the holder knows, to one of its charges.
- `fooledDetection: { note }` — on an effect (a rider's `config`): a `detection` spell of lower rank than the effect's level, cast
  with its holder targeted, whispers the GM `note` (*Patron's Glamour*).
- `lendsSpell: { below }` — after the charges are named at the night's rest, the owner picks a spell its familiar knows, of
  rank no higher than its highest − `below`, and a charge, who holds it as a once-a-day innate spell until the next rest
  (*Unstable Patronage*).
- `centersOnCharge: { spell, within, effect }` — on the cast of that spell and each Sustain, with a charge within `within`
  feet, the caster is asked where the emanation stands, and its aura effect (`effect`, a compendium UUID) is moved there,
  still ending with the spell (*Seneschal Witch Dedication*'s Manifest Will).
- `grantsSpells: { focus, familiar, innate, innateHeighten, chooseFocus, chooseFamiliar, predicate }` — spells put where they
  are cast from: a focus entry, the familiar's entry, or an innate entry of the same tradition (a non-cantrip once a day;
  `innateHeighten: "cantrip"` at the holder's cantrip rank — *Patron's Glamour*); `chooseFamiliarRank: { rank }` any common spell of that rank of the tradition, asked once (*Seneschal*); `flags: { <slug>: { …keys } }` written onto the
  granted copy (Glamour's `requires: { targetsSelf: true }`, a target other than the caster refused); a choice asked once and remembered; gone with the item. pf2e's own GrantItem of a
  spell leaves it in no entry, so this is the module's.

## Smaller pieces

- `api.rollOptions`: `testPredicate(predicate, options)`, `targetingOptions(origin, target, item)`,
  `riderOptions({ originActor, targetActor, item, extra })`, `describeActor(actor, prefix)`, `describeDamage(…)`.
- `api.degree`: `DEGREES`, `degreeOf({ dieValue, modifier, total, dc, adjustments })`.
- `api.encounter`: `encounterOf(actor)`, `DAMAGED_THIS_ENCOUNTER` (the roll option the damage bus sets on a
  creature that lost Hit Points this encounter), `EncounterDamage`.
- `api.flags`: `registerFlagScope(moduleId)`, `flagOf(document, key)`, `flagScopes()`.

## Riders — since 1.1.0

The authoring reference is [`riders.md`](riders.md): events, apply types, the `rider:*` options.

- `api.riders` — the engine's own settings and hooks, which this module installs itself; nothing to call.
- `api.relay` — the GM relay riders run through. `register(action, fn)` adds a handler of your own (an
  action already taken is kept); `request(payload)` runs `payload.action` on the active GM's client, at once
  if that is you, and warns the caster once per cast when no GM is online.
- `api.riderPriority` — `{ bypass, riders }`, where the engine's `damageBus` stages sit. Place a stage of
  your own relative to these.

### `api.riderExtensions`

Ordered registries run in ascending priority; a name is taken once and a second throws.

| Method | `fn` | Answers |
| --- | --- | --- |
| `registerApplyType(type, fn)` | `(rider, context)` | a rider `apply.type` of your own; the built-in types cannot be replaced |
| `registerStrikeSelector(name, fn)` | `(actor, { exact })` | the strike action `strikes.apply.strike: "<name>"` means, or `null` |
| `registerOriginValue(name, match, fn)` | `(context, match)` | a value an expression asks the origin for; `match` is an exact string or a RegExp; `undefined` passes |
| `registerDcResolver(name, priority, fn)` | `(dc, context)` | the number `dc: "<word>"` means; `undefined` passes. Unanswered and absent: class DC, else best spell DC |
| `registerStatisticResolver(name, priority, fn)` | `(actor, slug)` | a statistic by slug; `undefined` passes. Then `spellcasting`, `getStatistic`, `classDCs` |
| `registerDefaultStatistic(name, priority, fn)` | `(actor)` | the slug a `counteract` with no `statistic` uses; `undefined` passes. Then class DC, then `spellcasting` |
| `registerCounteractRankBonus(name, priority, fn)` | `(actor, item)` | ranks added to a counteract; answers add up |
| `registerAfterCounteract(name, priority, fn)` | `({ actor, effect, item, outcome, counteracted, suppressible, suppressed })` | awaited after the counteract resolves |
| `registerSuppressor(fn)` | `(effect, { actor, outcome, item })` | `{ suppressed, until }` — suppresses rather than ends a suppressible effect; `until` is the phrase the card prints. One per world |
| `registerSuppressibleTrait(trait)` | — | effects with this trait are suppressed, not ended (`stance`, `polymorph` built in) |
| `registerSaveModifier(name, priority, fn)` | `({ statistic, context })` | `{ statistic?, modifiers? }` for a save the engine rolls; a later step sees the statistic an earlier one chose |
| `registerDurationModifier(name, priority, fn)` | `(duration, rider, context)` | a rider effect's duration, adjusted |
| `registerTeleportRefusal(name, priority, fn)` | `(token, context)` | a reason the token refuses forced movement, or `null` |
| `registerEffectFollowUp(name, priority, fn)` | `(rider, context, created)` | awaited after a rider's effect is created |
| `registerAreaAnchors(name, fn)` | `(actor)` | `{ [anchor]: { x, y } }` an area rider's `area.anchor` may name |
| `registered()` | — | everything registered, for the console |

### Pieces to reuse

- `api.riderApply`: `inflictPersistent`, `resolveCounteract`, `runSave`, `basicLadder`, `growByStep`,
  `conditionUuidOf`.
- `api.riderData`: `isAbilityUse(message)` — a message is an item being used, not a roll the item caused.
- `api.reactions`: `canOffer({ hasReaction, alreadyOffered, ownerOnline, frequencyLeft })`.
- `api.bypass`: `shadowTarget(actor, { reduction, hardness, immunities, types })` → an undo;
  `registerRollBypass()`; `FLAG`, `MEMORY`. Damage flagged `bypass` ignores what it names.
- `api.banish`, `api.encasement`, `api.escape` — what the `banish`, `encasement` and `escape` apply types
  run on. `banish.records()`, `banish.isBanished(tokenUuid)`.
- `api.strikeTechnique` — a spell with a `strike-resolved` rider and no `attack` trait arms the caster's
  next Strike when cast, and only that Strike fires its riders. `isOne(item)`, `isArmed(actor, item)`.
- `api.sharedAllowance` — effects flagged `sharedAllowance` are one bonus with many holders: the first
  holder's roll takes back every other copy aimed at the same creature.

### Areas left behind — since 1.1.0

- `api.lingering` — an item's `flags[<scope>].lingering` (one spec or a list, each with an optional
  `predicate` and `duration`) — since 1.8.0 `terrainOnlyWith: <effect slug>` makes its difficult terrain only for a creature carrying that effect, `terrainExceptWith` for everyone but such a creature (*Cryomister*'s Acrobatics success) and `clearedBy: "fire"` cuts out the squares fire damage reaches — an area of a fire item placed over it, a creature in it taking fire damage leaves a Region of behavior type `api.lingeringData.BEHAVIOR_TYPE` behind the
  cast, expiring with world time. `specsFor(item)`.
- `api.overlap` — `flags[<scope>].overlap` on an item with several placements: a creature caught by more
  than one gets the item's penalty to the save, as an effect.
- `api.enemyTerrain` — `isaacs-pf2e-automation.enemyMovementCost`, difficult terrain that slows only the
  origin's opponents. `registerOriginFlag(key)` names another Region flag (with an `originUuid`) that says
  whose terrain it is.

## Vanilla content — since 1.2.0

Content nobody authored for this module, by slug: pf2e's own spells first. The config is the same an item's
flags carry; where it comes from, for each **authored key** (`AUTHORED_KEYS`: `areaTargeting`,
`areaTargetingShapes`, `riders`, `lingering`, `overlap`, `bypass`, `counterThresholds`, and since 1.4.0 `requires`, `variantFromWeapon`, `actionVariants`, `targetsPerAction`, `sameAttackPenalty`, `castChoice` — whose `fields` ask for words or numbers; *1.9.0* a field's `options: "own-lores"` lists the caster's trained Lores, `optional` adds a blank, `fromRank` asks it only from that rank (*Share Lore*) — `sacrifice`, `circumstanceAcLess` and `saveModifier`; since 1.8.0 `rulesPatch` and `conditionCounteract` — *Visual Fidelity*'s "the effect must attempt a counteract check against your class DC", a condition-gate stage; with `roller: "holder"` the holder rolls a `statistic` against the effect as a reaction spent from its frequency, and `guards: "dependent"` makes it answer for the holder's construct — *No! No! I Created You!*), `castCost`, `saveOrSkill`, `traitRequires`, `fromDependent`, `traitChoice` (*1.8.0* `afterStrike`: with `armsStrike`, the chosen trait is the armed Strike's — `armed:trait:<trait>` on it — not the use card's), `armsStrike` (*1.8.0* a `RollOption` `armed:reach:<feet>` among its rules gives the weapon innovation's armed Strike that reach — *Wukong Extension*; and `toConstruct`, and `riders` the armed Strike sets off), `minionUse` and `minionCarries` (an owner's action its construct takes instead, a passive it carries), `waivesCheck` (a `flat-check` rider's `waivable` kind, passed once without a roll — *Unstable Redundancies*) and `grantsFormulas` (formulas asked for when the item arrives and as a rank rises — *Gadget Specialist*) and `takenAgainAt` (another copy of a feat refused below a level — *Ubiquitous Gadgets*) and `fortification` (`{ dc, predicate }`: a flat check that turns a critical hit into a hit, the best of it and the worn armor's fortification runes rolled once — *Perfect Fortification*) and `launchesMortar` (`{ area, extraDice, creatureDamage, objectDamage }`: the feat runs a light mortar Launch, shaped — *Focused Fire*, *Burrowing Shot*) and `mortarEfficiency` (an Aim, then a Load or a Launch, once per turn — *Engineer's Efficiency*) and `offeredAt` (a free action offered to its holder's owner as its trigger comes: `"turn-start"` — *Clockwork Celerity*, *Siege Celerity* — or `"mortar-launch"`; *1.9.0* `"ally-reaction"`: in an encounter, an ally's reaction puts an effect on the holder, and the use is aimed at that ally — *Return the Favor*) and `mortarRecoil` (*Recoiling Relocation*) and `fillsSlot` (`"class-2"`: the feat is put in that feat slot as it arrives, kept there, and no other feat can take the slot — *Munitions Master Dedication*) and `invents` (`true`: its holder gets an Invent downtime action — half the Price, a Crafting check against the formula's DC, then pay the rest or keep working, as Craft; a formula added to the book when finished — *Inventor*) and `companionKind` (`"construct"` or `"animal"`: a construct companion and any other companion are never held together — Construct Innovation, Prototype Companion, Animal Companion and the feats that give one) and `asksToggle` (`{ option, onEffect, question }`: when an effect with the slug `onEffect` arrives on the holder, the user is asked `question` and the item's toggle is set — *Weapon innovation*'s Overdrive fire damage; or `onAttack: "innovation"`, before every attack roll with the innovation — *Pacification Tools*; or `onModular: true`, as the innovation's modular configuration is switched and only then — *Modular Head*) and `reconfigures` (`"one"` or `"all"`: a Reconfigure downtime action that, on a Crafting success, asks again one choice pf2e made — through `lib/regrant.mjs` — a construct's or a light mortar's modification slot, the offensive boost or a modification feat; `"all"`, each in turn — *Reconfigure*, *Complete Reconfiguration*) and `changesAtPreparations` (`true`: at a night's rest the holder may change the innovation — the old one going with all it granted, its Dependent too — then each modification and the boost — *Infinite Invention*; a feat whose prerequisite names innovations the character lacks is refused at use) and `preparesEffect` (`{ uuid, flag, choose: "melee-weapon", predicate }`: at a night's rest the holder picks one of its melee weapons and gets the effect with that `ChoiceSet` answered — an armor inventor's *Offensive Boost*) and `grantsAction` (`{ name, text, actionType, actions, traits, frequency, predicate }`: the holder has the action while the predicate holds, with pf2e's own frequency — *Momentum Enhancer*'s free reload once per round; `switchesSuboption: { option, alsoOnModular, initial }`: starting at the holder's value at `initial`, using it is the only way to change the item's `RollOption` suboption, and a modular switch of the innovation offers it too — *Boost Modulation*) and `wornTerrain` (`{ feet }`: while the armor innovation is worn, an enemies-only difficult-terrain area follows the wearer — *Automated Impediments*) and `wouldTakeDamage` (`{ reduce, reduceWith, selfEffect, inUse }`: "Trigger: You would take damage" — its holder's owner is asked before the damage lands; taken, the item's self-effect goes on first, the damage is `reduce` lower (`reduceWith` when its `traitChoice` was answered "with"), and its use is posted after; not offered while `inUse`'s item is not worn or held, or a trait it carries is locked out — *Negate Damage*, *Geobukseon Retaliation*) and `swapsAttackDc` (`{ statistic }`: before an attack roll against its holder's AC the owner is asked, and taken, the attack is judged against that statistic's DC, which no AC penalty reaches — *You Failed to Account For... This!*) and `followsStrike` (`{ weapon: "innovation", maneuvers }`: refused unless its holder's last act was a hit with the weapon; a maneuver the weapon has a trait for is chosen and rolled at that Strike's target with its multiple attack penalty, then counted as an attack — *Explosive Maneuver*) and `skillActionVia` (`{ statistic, actions }`: once used, its holder picks one of the listed pf2e actions and it rolls with that statistic — *Just the Thing!*) and `sharesEffect` (`{ effect, allies, within, when, substitutions }`: up to `allies` allies chosen at a night's rest; when the effect with that slug lands on the holder with its ChoiceSet answers among `when`, those within `within` feet are offered, and each chosen gets a copy, `substitutions` written over it, ending with the holder's — *Ubiquitous Overdrive*) and `skillSwap` (`{ actions, from, to }`: a check of one of those actions rolled with `from` asks whether to roll `to` instead, and pf2e's own action is rolled again with it — *Reverse Engineer*) and `preparesWeapon` (`{ flag, choose: "melee-weapon", predicate }`: at a night's rest the holder names one melee weapon, recorded at `flags.isaacs-pf2e-automation.preparedWeapon.<flag>` for a rule to inject — *Megaton Strike*'s armor) and `carriesChoice` (`{ flag, to: { slug, flag } }`: when its own `ChoiceSet` is answered again, its holder is offered the same answer on the other item's — *Variable Core*'s retrain and the offensive boost) and `contingency` (`{ ability, count, legendary }`: at a night's rest up to `count` of that CraftingAbility's slots — `legendary` at legendary Crafting — are left undeclared as temporary placeholders, the declared formulas trimmed to fit; using one asks which formula it was and puts that item in hand — *Contingency Gadgets*) and `collapses` (`"armor"`: the worn armor innovation goes compact — unequipped, Bulk 1 lower, at least light — and back on with the next use; `"construct"`: the construct's token goes and an item of 2, 4 or 8 Bulk by its size is carried, and back; folded, it cannot act — *Collapse Armor*, *Collapse Construct*) and `builtIn` (`{ count, maxBulk, match }`: as it arrives its holder picks up to `count` owned items whose slug matches, `maxBulk` or less in all, which then carry no Bulk until it goes — *Built-In Tools*) and `stridesFirst` (`"construct"`: before the area is aimed the user Strides the construct and continues — *Engine of Destruction*) and `leavesMountArea` (`true`: riding — pf2e's Mount, aimed at a creature, now puts *Effect: Mounted* on the rider and `self:mounted:construct` when it is a construct — an emanation from its mount asks whether to leave the rider out — *Construct Shell*) and `distracts` (`{ trait }`: a use with that trait by a non-ally within its holder's reach — or its construct innovation's — is put to the holder's owner before it resolves; taken, the offensive-boosted Strike rolls at no multiple attack penalty, and an unstable hit refuses the use as disrupted — *Distracting Explosion*) and `dualForm` (`true`: taking it asks for a second, level-0 common weapon and a second answer to each modification choice; its granted Interact, used twice, strands the weapon innovation and then swaps its base statistics and modifications, its Bulk the greater of the two — *Dual-Form Weapon*) and `duoKick` (`{ unstableExtra }`: refused unless the construct is adjacent; the use is the turn's Command, both make an unarmed Strike at the start or end of a Leap they make together, and two hits on one creature land as one roll merged by type — *Duo Dragon Kick*) and `mines` (`{ perDay, minSize, remote, extra, extraRange, submerged }`: mines laid on unoccupied squares — one within reach, and `extra` more within `extraRange` when unstable — that a creature of `minSize` or larger sets off moving in, or the granted Interact within `remote` feet; a 5-foot basic Reflex burst; hidden by a granted 1-minute activity; `perDay` a day, cleared at a night's rest — *Xidao Sea Mine Drop*) and `bouncesLines` (`{ items }`: a line of one of those items stops at the first wall and the rest of its length is aimed on from there, each leg's creatures joining the targets once — *Gigavolt*) and `extraPropertyRune` (`{ max }`: the innovation keeps its potency + 1 property runes, at most `max`, and its holder gets *Etch an Extra Property Rune* for the slot pf2e's sheet does not show — *Rune Capacity*) and `hidesAnywhere` (`{ still, while, actions }`: `while: "armor-innovation"` asks for it worn, `actions: ["hide"]` lifts Hide alone, and hidden that way a creature that moves with nothing to hide behind is seen — *Chameleon Suit*; Hide and Sneak — which now ask a creature with no cover or concealment whether it has any, and refuse on a no — go ahead unasked while it holds and, with `still`, the creature has not moved this turn — *Camouflage Pigmentation*; *1.9.0* `playsDead`: unasked about cover only before creatures it has not yet hid from this way, and only once the user says it would not seem out of place — *Play Dead*) and `concealmentNoHide` (`true`: the concealment the item grants does not count for Hide or Sneak — *Multisensory Mask*) and `armorSpellBonus` (`{ spells, value }`: a save against a listed spell aimed at the armor, the armor innovation worn, takes a `value` circumstance bonus — *Antimagic Plating*) and `locksOn` (`true`: one targeted enemy is designated; a Command as the very next use gives the construct a circumstance bonus to attacks against it until the end of the turn — *Lock On*) and `setupTime` (`{ minutes, on, bareShield, recordsAttacher }`: attaching takes that long and is refused in an encounter, the world's clock moved on by it — at the use, or with `on: "equip"` as it is put on; `bareShield`, onto a shield with nothing else attached; `recordsAttacher`, who attached it is asked and a `contest` rider's `rolledBy: "attacher"` rolls with them — *Ablative Armor Plating*, *Blast Boots*, *Electromuscular Stimulator*) and `placesObject` (`{ stats, range, toss, heading, moves, lasts, light, falls, detonates, pushes, riderTurn, aura, capacity }` — `stats.actorType: "vehicle"` makes it pf2e's vehicle, which holds a load of `capacity` Bulk at most: the gadget is set down as a hazard object with those statistics — in reach, or tossed up — and may move along a heading as it is set down and at each of its user's turn ends, carrying its riders, light the area, fall by the round, go when its time is up, and detonate in a burst on any damage or a granted command; an `aura` asks a save once of each creature that comes within it and leaves a condition on it while it stays — *Clockwork Spider Bomb*, *Wind-Up Cart*, *Flare Beacon*; *1.9.0* a feat or an action places it too, `replaces` removes its user's earlier one, and `sight` lets its user switch to its senses and back — *Watcher on the Wall*) and `asksFirst` (`{ question, refuseOn, refusal, whisperOnYes }`: a condition only the table knows, put to the user before the use and refused on that answer — *Quartz-Coil Rail Transport*'s "if this would bring another creature with you" — or, with `whisperOnYes`, told to the GM — *Cryomister* thrown onto a liquid) and `records` (`{ hours, playbackHours }`: the GM told where a recording started; a *Play back* Interact granted, refused until it is done and gone after — *Instant Spy*) and `revealsAround` (`{ feet }`: the GM whispered every creature within that its user cannot see — *Periscopic Viewfinder*) and `cushionsFall` (`{ reduces, hp, ac, escapeDc, minutes, interacts }`: worn, it catches a hurting fall of 10 feet or more at no action, taking up to `reduces` of the damage from its `hp`; with Hit Points left it holds its wearer — immobilized, standard cover both ways, an Escape, `interacts` Interacts to pull it away, attackable at `ac` — for `minutes` — *Impact Foam Chassis*) and `gravityWell` (`{ radius, height, rounds, lift }`: where its area is placed a cylinder stands for `rounds`, lifting each creature in it `lift` feet as it is made, as one comes in and at each turn start there, never above `height`; floating, a creature is off-guard, may move only by a granted *Push Off* (half its Speed in a straight line) or flying, and falls on leaving or when it ends — harmlessly with a fly Speed — *Gravity Inverter*) and `seals` (`{ dc, traits, minutes }`: a placed area stays through its encounter, or `minutes` outside one; a creature with one of `traits` stepping in, or making a melee Strike at a creature inside, rolls Will first — a success passes and a failure is disrupted, both immune for the round; a critical failure is disrupted — *Portable Seal*; its `areaTargeting.clearSpace` aims again over a hostile creature or a wall) and `animatesCorpse` (`{ creature, name, sizes, traits, minutes, swapTraits, dropTraits, immuneTo }`: a targeted corpse beside the user, of those sizes and traits, rises in its space as a copy of `creature` — the corpse's size, its traits swapped and dropped, immune to `immuneTo`, a minion — for `minutes`; its user is granted a Command, and uncommanded in an encounter it neither rolls nor moves — *Galvasphere*) and `skates` (`{ times, turnDc, minutes }`: the wearer rolls up to `times` its Speed along a heading, with one turn of 90° or less on an Acrobatics success against `turnDc`, stopped by walls, and is offered a High or Long Jump at once; its ground moves are refused until the end of its next turn, and a Sustain, the first each turn skating again, keeps it going up to `minutes` — *Gadget Skates*), in order:

1. the item's own flags, in any flag scope — `false` switches that key off, table and all;
2. an entry another module registered for the item's slug;
3. this module's table (`data/vanilla.json`), by slug or by a legacy slug's alias.

Asked per key: an entry that says nothing about a key leaves the next source's answer standing. An entry may
name the item `type` it is for *(1.8.0)* (`inventor` is a class and a skill feat), and may
carry `variants: { [overlayId]: { …keys } }` for a cast variant (pf2e's `item.variantId`). Items from another
module's compendium never take an entry, except a registering module's own items taking its own entries.

An area from 2 or 3 aims at the `registered` tier of the scope setting, not as authored. A rider from 2 or 3
is dropped when the spell is already covered by another active automation module (see the coexistence setting).

- `api.vanilla.register(moduleId, { [slug]: entry })` — register in your `setup`. A slug is taken once; a
  second module's claim is refused with a console warning.
- `api.vanilla.configOf(document, key)` → the value; `api.vanilla.sourceOf(document, key)` →
  `{ value, source: "flags" | "registered" | "table" | null, module, off, deferred, slug }`.
- `api.vanilla.registered()` → `{ [slug]: moduleId }`; `api.vanilla.covered()` → this module's slugs;
  `api.vanilla.AUTHORED_KEYS`.
- `api.vanilla.covering()` → `{ [slug]: moduleId }`, the spells another active automation module covers
  (PF2e Automations, read live from its `rules/config.json`; PF2e Assistant, from the list this module ships);
  `api.vanilla.deferredTo(slug)` → that module's id, `"setting:off"` when the setting has table riders off,
  or null when a table rider for that spell applies.
- `api.vanilla.describe(item)` → the indicator's rows, `[{ key, label, lines, source, applies, switchable }]`;
  `api.vanilla.openPanel(item)` opens the panel. Every item this module automates, from any source, carries
  a mark on its sheet header and its chat card that opens it. The GM's switches only touch what this module
  owns — a table or registered key (switching it off writes `false` under this module's id) or such a
  `false` (switching it back on removes it) — never an item's own authored config.

Since 1.2.0, a save rider with no `dc` on a spell is against that spell's own spellcasting DC; a substitution
may ask for `origin.item.rank`, the rank the ability was cast at (a pf2e spell effect's `@item.level`); and a
lingering area's flat `damage.formula` grows by a flat `perStep`.

### Rules patches — since 1.8.0

A table or registered entry may carry `rulesPatch`: corrections to the rule elements pf2e itself ships on that item,
applied whenever the item is prepared (`Docs/adr/0007`). `{ pf2e: "<version written against>", rules: [ … ] }`, each
`{ op: "replace" | "remove" | "add", match: { key, … }, rule }` — `match` names the shipped rule by its keys. A patch
whose `match` finds nothing is reported on the indicator, not applied to some other rule. An item's own flags never
take a patch, and a GM can switch one off like any table key. A patch that leaves a `ChoiceSet` or a `GrantItem` on the item is written into
the copy being created (pf2e reads their source by position as the item is created), flagged `rulesPatched`, and not
patched again.

`self:half-level:<n>` *(1.8.0)* — half a character's level, rounded down, as a roll option, for an archetype's advanced
feat ("your inventor level is equal to half your character level"): `{ "lte": ["item:level", "self:half-level"] }`.

## The condition gate — since 1.8.0

`api.conditionGate` — `before(name, priority, fn)`, `(actor, { slug, value, origin })` awaited before a condition
lands on a creature through pf2e's `increaseCondition` (the token HUD, the sheet, this module's riders); falsy
prevents it (say why yourself). For "If an effect would give you the Blinded condition…". A throw counts as no
objection. A condition granted by an effect's own rule element is not gated — except a rider's timed condition, which the rider engine puts to the gate before it grants it (with `origin: { actor, item }`). `stages()` lists them.

## Hooks this module fires

| Hook | Args | When |
| --- | --- | --- |
| `isaacs-pf2e-automation.init` | `(api)` | at `init`, once the API is published |
| `isaacs-pf2e-automation.counteracted` | `(actor, { effect, counteracted, outcome })` | since 1.1.0 — a rider's counteract resolved |

## Settings

`areaTargeting` (world), `areaTargetingScope` (world: `authored` · `registered` · `all`), `enforceRange`
(world), `areaTargetingReview` (client).

Since 1.2.0: `vanillaRiders` (world: `off` · `uncovered` (default) · `all`) — whether a table or registered
entry's riders apply, and whether they step aside for a spell another active module automates.

Since 1.1.0: `riders` (world, boolean), `automateDeath` (world: `npcs` · `all` · `off`), `banishments`
(world, hidden — the creatures folded away and when they return).

## Legacy reads — since 1.1.0, removed in 2.0.0

The engine moved here from `isaacs-hb-pf2e`. Until 2.0.0 it also understands what that module wrote:

- card buttons posted under the old `isaacs-hb-rider-*`, `isaacs-hb-counteract` and `isaacs-hb-reaction`
  actions still work;
- once that module registers its flag scope (`api.flags.registerFlagScope("isaacs-hb-pf2e")`), receipts on
  messages and the ledgers on actors (`ridersApplied`, `poolSpent`, round gates) are merged across both
  namespaces, and an armed Strike is cleared from both — so a cast made just before the upgrade still
  resolves just after it.

New content is written under this module's id only.

While `isaacs-hb-pf2e` is active and still requires this module below 1.1.0, it runs its own copy of the
engine, and this module's rider engine does not start (the GM is told once). Everything else runs.
