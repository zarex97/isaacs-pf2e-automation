# Clauses — Inventor: the archetypes

*The Inventor multiclass archetype (Inventor Dedication and its feats, and the Inventor skill feat it grants) and the
Munitions Master class archetype: its feats, Engineer's Efficiency, and the light mortar itself — its statistics,
deploying, packing and moving it, Aim, Load and Launch, and the class features that reach its Launches. The light
mortar's modifications are in `inventor-modifications.md`, and the class features it adjusts are in
`inventor-class.md`. pf2e ships no mortar at all — no item, no actor, no Aim, Load or Launch, no siege rules — so the
mortar is a **Dependent**: an NPC actor this module creates and keeps in step with the inventor. Every clause starts
☐: nothing here is driven or built yet.*

**Tracker issue:** #110 · **Source:** pf2e 8.4.1's own text (`build/data/pf2e-item-text.json`), and Archives of
Nethys' remastered text where pf2e ships none (`build/data/aon-text.json`).

## How a row is marked

| Mark | Meaning |
| :-- | :-- |
| ☐ | Not yet driven |
| ✅ | Driven live; the clause happened by itself |
| ⚠️ | Driven live; partially happens — the gap is named in **Evidence** |
| ❌ | Driven live; does not happen |
| 🔧 | Was ❌ or ⚠️, a fix has landed, awaiting re-drive |
| — | Nothing to automate (pure roleplaying / GM ruling) |

**Clause** is a verbatim fragment of the item's text; `node build/check-item-trackers.mjs` asserts it still is one.
**Patterns** tags the clause from `Docs/patterns.md` (`—` when it states a fact and makes no move). **Must happen** is
what a drive has to see. **Static check** says what makes it happen today. *How a clause is driven — the rig, the
traps and what a ✅ owes — is `Docs/tools/live-verification.md`.*

## Progress

| Mark | Clauses |
| :-- | --: |
| ☐ | 0 |
| ✅ | 99 |
| ⚠️ | 0 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 1 |
| **Total** | **100** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| INA-01 | `inventor-dedication` | Inventor Dedication | pf2e |
| INA-02 | `inventor` | Inventor (skill feat) | pf2e |
| INA-03 | `basic-breakthrough` | Basic Breakthrough | pf2e |
| INA-04 | `advanced-breakthrough` | Advanced Breakthrough | pf2e |
| INA-05 | `brilliant-crafter` | Brilliant Crafter | pf2e |
| INA-06 | `explosion` | Explosion | pf2e · pf2e:action:explode |
| INA-07 | `basic-modification` | Basic Modification | pf2e |
| INA-08 | `munitions-master-dedication` | Munitions Master Dedication | pf2e · pf2e:light-mortar-innovation |
| INA-09 | `engineers-efficiency` | Engineer's Efficiency | pf2e |
| INA-10 | `wrapped-in-smoke` | Wrapped In Smoke | pf2e |
| INA-11 | `focused-fire` | Focused Fire | pf2e · trait:flourish |
| INA-12 | `siege-celerity` | Siege Celerity | pf2e · trait:unstable |
| INA-13 | `recoiling-relocation` | Recoiling Relocation | pf2e · trait:flourish · trait:unstable |
| INA-14 | `burrowing-shot` | Burrowing Shot | pf2e |
| INA-15 | — | The light mortar: its statistics | pf2e:light-mortar-innovation · aon:light-mortar-innovation · aon:light-mortar · aon:siege-weapons |
| INA-16 | — | The light mortar: deploy, pack and Move Siege Engine | pf2e:light-mortar-innovation · aon:light-mortar-innovation · aon:light-mortar · aon:siege-weapons |
| INA-17 | — | The light mortar: Aim | pf2e:light-mortar-innovation · aon:light-mortar-innovation · aon:light-mortar · aon:siege-weapons |
| INA-18 | — | The light mortar: Load | pf2e:light-mortar-innovation · aon:light-mortar-innovation · aon:light-mortar · aon:siege-weapons |
| INA-19 | — | The light mortar: Launch | pf2e:light-mortar-innovation · aon:light-mortar-innovation · aon:light-mortar · aon:siege-weapons |
| INA-20 | — | The light mortar: Overdrive, Offensive Boost and Explode | pf2e:light-mortar-innovation · aon:light-mortar-innovation · aon:light-mortar · aon:siege-weapons |

### INA-01 Inventor Dedication

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-01a | "You become trained in Crafting" | effect:proficiency | Taking the feat raises Crafting to trained (and never lowers a higher rank) | pf2e: `ActiveEffectLike` upgrade `system.skills.crafting.rank` 1 | Cloud, world pf, a 7th-level Fighter built by pf2e's class: Crafting untrained before Inventor Dedication, trained after. | ✅ |
| INA-01b | "and inventor class DC" | effect:proficiency · check:class-dc | An inventor class DC appears on the sheet, trained, keyed on Intelligence | pf2e: `subfeatures.proficiencies.inventor` (rank 1, `int`) | Cloud, world pf: the dedication added an inventor class DC, trained, on Intelligence (DC 19) beside the fighter's. Control: before it, only the fighter's. | ✅ |
| INA-01c | "You gain the Inventor skill feat, even if you don't meet the skill feat's requirements." | effect:feature-granted | The Inventor skill feat (INA-02) is on the sheet though the character is not expert in Crafting | pf2e: `GrantItem` of the Inventor feat — a grant skips prerequisites | Cloud, world pf: the Inventor skill feat was on the sheet after the dedication, the Fighter not expert in Crafting. | ✅ |
| INA-01d | "Choose an innovation. You gain that innovation" | effect:feature-granted · effect:item-granted | A choice of armor, construct or weapon innovation (never the light mortar, a class archetype's); the armor or weapon arrives as the innovation item; a construct arrives as a Dependent the module creates | partial: pf2e `ChoiceSet` on `item:tag:inventor-innovation` not `item:tag:class-archetype`, then `GrantItem` — the construct innovation grants no creature (no Dependent) | pf2e data, read in world pf: the dedication's ChoiceSet filters `item:tag:inventor-innovation` and not `item:tag:class-archetype`, so the light mortar is never offered; the weapon innovation chosen was granted and recorded as the innovation (`innovationId`). | ✅ |
| INA-01e | "though you don't gain any other abilities that modify or use that innovation, such as modifications or Explode" | — | The archetype's innovation gets no initial modification and no Explode action, no Overdrive, no Offensive Boost | pf2e: every modification `ChoiceSet` on the innovations is predicated `class:inventor`, so none opens; pf2e also adds the Explode damage-type flag and the unstable Notes to this feat (harmless without Explode) | Cloud, world pf: the dedicant got no Explode action and was asked for no modification. Control: a class inventor at 1st gets both (INV-07a, INV-22f). | ✅ |

### INA-02 Inventor (skill feat)

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-02a | "You can spend downtime to invent a common formula that you don't know." | economy:granted-action | An Invent downtime activity is offered on the sheet for a common formula the character lacks | nothing — the feat has no rules | Table key `invents` on the `inventor` feat (an entry `type: feat`, since the class shares the slug). After a reload, all 8 characters holding the feat had an Invent downtime action and none of the 85 others did. On a clone of ZZ Inv — Weapon L7: an uncommon formula (Day Goggles) refused "not common"; an already-known common one (Artisan's Toolkit (Sterling), after inventing it) refused "You already know". Control: Artisan's Toolkit, common and unknown, was accepted | ✅ |
| INA-02b | "you spend half the Price of the formula up front, attempt a Crafting check" | check:skill | Starting Invent takes half the formula's Price from the coins and rolls Crafting against the formula's DC | nothing | Artisan's Toolkit (Sterling), 50 gp, level 3: 25 gp left the coins (100 → 75) and Crafting was rolled against DC 18 (pf2e's level-3 DC), die 5, total 19, success. Control: each refusal took no coins (100 gp throughout) | ✅ |
| INA-02c | "on a success either finish the formula by paying the difference or work for longer to decrease the Price" | check:skill · check:caster-choice | On a success the inventor chooses: pay the rest now, or keep working to lower it — as Craft does | nothing | On the success the inventor was asked: pay the remaining 25 gp, or keep working at 2 gp 5 sp a day (Income Earned at 7th level, master). Kept working; a later use worked 2 days (25 → 20 gp left), and the next paid the rest (75 → 55 gp). **Ruling:** a failure keeps the materials and a critical failure loses a tenth, as Craft: on a 1st-level clone, Puzzle Box (Challenging) (Hollow), die 1, total 5 — 1 gp of the 10 gp lost, and the retry paid only that 1 gp (20 → 19), then failed and kept the materials | ✅ |
| INA-02d | "Once it's complete, you add the new formula you invented to your formula book." | effect:feature-granted | The formula is added to the actor's known formulas when Invent finishes | nothing | Paying the rest added Artisan's Toolkit (Sterling) to `system.crafting.formulas` (9 → 10) and cleared the work in progress. Control: while still working, the formula count was unchanged | ✅ |
| INA-02e | "The GM might allow you to invent uncommon or rare formulas, typically with an increased DC." | effect:gm-note | — (the GM's call) | nothing |  | — |
| INA-02f | "You need the Alchemical Crafting feat to invent alchemical formulas" | economy:requires | Invent refuses an alchemical formula without Alchemical Crafting | nothing | Skunk Bomb (Lesser), alchemical, refused "needs the Alchemical Crafting feat" with no coins taken. Control: the same clone with Alchemical Crafting added started it (2 gp paid, rolled, succeeded) | ✅ |
| INA-02g | "the Magical Crafting feat to invent magical formulas" | economy:requires | Invent refuses a magical formula without Magical Crafting | nothing | Feather Step Stone, magical, refused "needs the Magical Crafting feat" with no coins taken. Control: Artisan's Toolkit, with no magical trait, went through | ✅ |

### INA-03 Basic Breakthrough

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-03a | "You gain a 1st- or 2nd-level inventor feat of your choice." | effect:feature-granted | A choice of inventor class feats of level 2 or lower opens, and the one chosen is granted | pf2e: `ChoiceSet` (class feats, `item:trait:inventor`, level ≤ 2) + `GrantItem` — the chosen feat's own prerequisites (an innovation type) are not checked | Cloud, world pf, 7th-level dedicant: Basic Breakthrough opened a choice of 13 inventor feats, every one 1st or 2nd level (Built-In Tools … Wukong Extension), and granted the one chosen. Control: no 4th-level feat was offered. | ✅ |

### INA-04 Advanced Breakthrough

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-04a | "You gain one inventor feat." | effect:feature-granted | A choice of inventor class feats opens and the one chosen is granted | nothing — the feat has no rules in pf2e | A rules patch adds a ChoiceSet and a GrantItem. On an 8th-level dedicant clone the choice opened with 18 inventor feats and granted Explosive Leap (`grantedBy` the feat). Control: before the patch was written into the created copy, the same add threw at pf2e's `ruleSource.flag` and granted nothing | ✅ |
| INA-04b | "For the purpose of meeting its prerequisites, your inventor level is equal to half your character level." | scaling:from-level | The choice offers inventor feats up to half the character's level only (an 8th-level character: 4th-level feats) | nothing | Filter `{lte: [item:level, self:half-level]}` on the new `self:half-level:<n>` option. At 8th level the highest offered was 4th (18 offered); control at 6th level: highest 2nd, 12 offered — pf2e has no 3rd-level class feats | ✅ |
| INA-04c | "You can select this feat more than once." | — | The feat can be taken again at a later archetype slot | nothing — `maxTakable` unset | pf2e ships `maxTakable: null`, which its own `prepareBaseData` makes Infinity; a second copy was created on the same clone. Control: Basic Breakthrough ships `maxTakable: 1` | ✅ |
| INA-04d | "Each time you select it, you gain another inventor feat." | effect:feature-granted | Each copy opens its own choice and grants its own feat | nothing | The second copy opened its own choice: 17 offered, without Explosive Leap (already taken), and granted Haphazard Repair under the second copy's id. Control: the first copy's own grant was unchanged | ✅ |

### INA-05 Brilliant Crafter

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-05a | "You become an expert in Crafting." | effect:proficiency | Crafting reads expert from the feat | pf2e: `ActiveEffectLike` upgrade on `system.skills.crafting.rank` (2 below 7th) | Cloud, world pf: Brilliant Crafter took the dedicant's Crafting from trained to — at 7th — master (INA-05b), past expert. | ✅ |
| INA-05b | "At 7th level you become a master in Crafting" | effect:proficiency · scaling:from-level | At 7th level Crafting reads master; at 6th, expert | pf2e: the same rule's `ternary` on `@actor.level` | Cloud, world pf: at 7th the dedicant's Crafting reads master (rank 3). Control: trained before the feat. | ✅ |
| INA-05c | "at 15th level, you become legendary in Crafting" | effect:proficiency · scaling:from-level | At 15th level Crafting reads legendary — and the unstable flat check drops to DC 13 | pf2e: the same rule (4 at 15th) | Cloud, world pf: copies of ZZ Inv — Dedicant L7 (a Fighter with Inventor Dedication) with Brilliant Crafter — at 14th Crafting master, at 15th legendary. The same unstable action with the die at 14: at 14th "Unstable check — failure against DC 15", at 15th "success against DC 13". | ✅ |
| INA-05d | "you become an expert in your inventor class DC" | effect:proficiency · check:class-dc · scaling:from-level | At 15th level the inventor class DC reads expert; at 14th, trained | pf2e: `ActiveEffectLike` upgrade `classDCs.inventor.rank` 2, predicated level ≥ 15 | Cloud, world pf: the same copies — inventor class DC trained at 14th, expert at 15th. | ✅ |

### INA-06 Explosion

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-06a | "You gain the Explode action." | effect:feature-granted | The Explode action is on the sheet, and runs as the class's Explode does (`inventor-class.md`) | pf2e: `GrantItem` of the Explode action | Cloud, world pf: Explosion put the Explode action on the dedicant, and its use ran the class's Explode (area, confirm-targets review). | ✅ |
| INA-06b | "all creatures in a 5-foot emanation around you" | reach:area/emanation | An archetype character's Explode is always a 5-foot emanation, around the inventor or around the construct Dependent | partial: pf2e's action posts a 5-foot area — nothing aims it, nothing catches | Cloud, world pf: the dedicant's Explode built a 5-foot emanation around it. | ✅ |
| INA-06c | "If you have the breakthrough innovation class feature, you can choose either a 5-foot or 10-foot emanation" | area:shape-choice | An archetype character, who has no Breakthrough Innovation, is never offered the 10- or 15-foot emanation | nothing — pf2e offers no size choice to anyone | Cloud, world pf: the dedicant (no Breakthrough Innovation) was asked no shape — straight to the 5-foot emanation. Control: a class inventor at 7th is asked 5 or 10 (INV-07g). | ✅ |

### INA-07 Basic Modification

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-07a | "You gain a basic modification of your choice for your innovation." | effect:feature-granted | Taking the feat opens a choice of the innovation's initial modifications and grants the one chosen, with its rules | nothing — the feat has no rules, and the innovation's own modification choices are predicated `class:inventor`, so they never open for an archetype character | A rules patch adds pf2e's own initial-modification ChoiceSets, predicated on the innovation type instead of `class:inventor`. Weapon dedicant: chose Razor Prongs, granted, and the Strike gained tearing and trip. Armor (subterfuge suit) dedicant: chose Speed Boosters, granted. Control: the unpatched copy on the fixture had `basicModification: null` and granted nothing | ✅ |
| INA-07b | "Your innovation must meet any requirements for the modification you choose, as normal." | economy:requires | The choice filters by the innovation: a melee-only modification is absent for a ranged weapon, a power-suit one for a subterfuge suit | nothing | Spirit-weapon (martial, one-handed, melee) innovation: 9 offered, without Blunt Shot (ranged only) or Complex Simplicity (simple only). Subterfuge suit: 6 offered, with Subtle Dampeners and without Muscular Exoskeleton (power suit only) | ✅ |

### INA-08 Munitions Master Dedication

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-08a | "You gain the Engineer's Efficiency action." | effect:feature-granted | Engineer's Efficiency (INA-09) is on the sheet | pf2e: `GrantItem` of the action | Cloud, world pf: a copy of ZZ Inv — Weapon L7 had no Engineer's Efficiency; taking Munitions Master Dedication granted the action. | ✅ |
| INA-08b | "You must select Munitions Master Dedication as your 2nd-level class feat." | economy:requires | A light-mortar inventor's 2nd-level class feat slot holds Munitions Master Dedication, and no other feat can take that slot | partial: pf2e's Light Mortar Innovation grants the dedication at level ≥ 2 by `GrantItem` — outside the feat slot, which stays free for another feat | Table key `fillsSlot: "class-2"` (`vanilla/fills-slot.mjs`). A clone of ZZ Inv — Mortar L7 through pf2e's own `insertFeat`, as the sheet's drop does: Focused Fire into class-2 refused (the dedication stayed, Focused Fire unslotted); into class-4 allowed; with the dedication removed and Focused Fire in class-2, pf2e's GrantItem granting the dedication again put it in class-2 and moved Focused Fire out. Control: the same `insertFeat` before the key existed put Focused Fire in class-2 and the dedication out of it | ✅ |

### INA-09 Engineer's Efficiency

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-09a | "Frequency once per turn" | economy:frequency | A second use in the inventor's turn is refused; it is available again on the next turn | partial: pf2e's data says `max 1, per: round` where the text says per turn; pf2e counts it only from the sheet's use button and never refuses | Cloud, world pf, ZZ Inv — Mortar L7 with Engineer's Efficiency (`mortarEfficiency`), in an encounter: used once (Aim and Load), a second use the same turn → "once per turn", nothing asked; on the next turn it was available again. | ✅ |
| INA-09b | "Requirements You are adjacent to your light mortar" | economy:requires | The use is refused unless the inventor's token is adjacent to the deployed mortar Dependent | nothing | Cloud, world pf: with the inventor stepped 10 feet from the mortar → "you must be adjacent to the mortar", nothing done. Control: adjacent, it went ahead. | ✅ |
| INA-09c | "You Aim your light mortar and then either Load or Launch it." | effect:actions-made | One action runs Aim (INA-17), then asks Load or Launch and runs that (INA-18, INA-19), with all their refusals | nothing — pf2e has no Aim, Load or Launch | Cloud, world pf: one use Aimed at the targeted dummy (2800,1800), then asked "Load or Launch?" — Load left the mortar Loaded; next turn Launch fired it (the Launch card, the mortar unloaded). The Aim's, Load's and Launch's own refusals run as for the actions themselves. | ✅ |

### INA-10 Wrapped In Smoke

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-10a | "You create a cloud of smoke in a 5-foot type:emanation centered on your innovation" | reach:area/emanation · area:lingering · area:from-target | A 5-foot emanation Region is laid around the light mortar Dependent's token, not the inventor's | nothing — the feat has no rules | Cloud, world pf, ZZ Inv — Mortar L7 with Wrapped In Smoke (`fromDependent` + a lingering 5-foot emanation, `content/vanilla/wrapped-in-smoke.json`): the Region's base was the deployed mortar's square (2200,1700), radius 5 feet — not the inventor's. | ✅ |
| INA-10b | "which lasts for 1 minute" | ending:duration | The Region expires after 10 rounds of world time | nothing | Cloud, world pf: the smoke was there 55 s of world time later and gone at 65 s. | ✅ |
| INA-10c | "All creatures and objects within the smoke become Concealed" | effect:concealment · when:while-inside | A token inside the cloud is concealed while it stays there, and loses it on leaving | nothing | Cloud, world pf: the inventor and a dummy inside were concealed, a dummy 25 feet off was not; the dummy stepping out lost it. **Ruling:** the mortar, a hazard actor, carries no conditions — its concealment is the table's. | ✅ |
| INA-10d | "those outside the smoke become concealed to those within" | effect:concealment · when:while-inside | A creature inside treats one outside as concealed (a DC 5 flat check on its attacks); one outside is not concealed to another outside | nothing | Cloud, world pf: the inventor inside shot a dummy outside — the attack carried `target:condition:concealed` and its flat check. Control: the inventor stepped out of the smoke and shot again — no concealment, no flat check. | ✅ |

### INA-11 Focused Fire

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-11a | "You Launch your light mortar, targeting a single square." | effect:actions-made · reach:area/square | Using the feat runs a Launch (INA-19, with its requirements) whose area is one 5-foot square | nothing | Cloud, world pf, ZZ Inv — Mortar L7 with Focused Fire (`launchesMortar: { area: square, extraDice: 1 }`): the feat ran a Launch — Loaded, Aimed and adjacent as a Launch needs; before the feat door was opened to the mortar's stages it did nothing. | ✅ |
| INA-11b | "The blast is limited to the targeted square" | reach:area/square | Only a creature or object in that square is caught | nothing | Cloud, world pf: Aimed at a dummy, a second dummy in the next square down (inside a 10-foot burst) took nothing; only the aimed dummy saved and took damage. Control: a plain Launch at the same Aim caught both. | ✅ |
| INA-11c | "but deals one additional die of damage" | effect:damage | The Launch's damage has one more d6 than the mortar's (3d6 at 1st level) | nothing | Cloud, world pf: Focused Fire rolled `4d6 bludgeoning`. Control: a plain Launch, `3d6`. | ✅ |
| INA-11d | "You can use only one action with the flourish trait per round." | economy:flourish | Focused Fire is refused after another flourish this round, and refuses the next (AT-01a) | nothing — flourish is enforced nowhere | Cloud, world pf, in an encounter: after Recoiling Relocation (flourish) that round, Focused Fire → "has already used a flourish action this round: Focused Fire is refused", no card. Control: the next round it fired (`economy/flourish.mjs`). | ✅ |

### INA-12 Siege Celerity

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-12a | "Trigger Your turn begins." | when:turn-start | The free action is offered at the start of the inventor's turn, and not otherwise | nothing | Cloud, world pf, ZZ Inv — Mortar L7 with Siege Celerity (`offeredAt: turn-start`, `economy/offered-at.mjs`), in an encounter: as its turn began → "ZZ Inv — Mortar L7's turn begins: use Siege Celerity?", once (pf2e's start-of-turn hook fires twice; the offer is made once per turn). Declined → nothing. It is offered at no other moment. | ✅ |
| INA-12b | "You are Quickened for this turn." | effect:condition · economy:extra-action · ending:duration | The inventor is quickened until the end of this turn | nothing | Cloud, world pf: taken → quickened, the effect "Siege Celerity: Quickened this turn …"; at the end of that turn it was gone. | ✅ |
| INA-12c | "You can use the extra action to Load or Launch your light mortar." | economy:extra-action | The extra action can be spent only on Load or Launch | nothing | Cloud, world pf: the quickened effect names what the extra action is for — "Loads or Launches the light mortar". **Ruling:** pf2e counts no actions; which action the extra one buys is the table's, told on the effect. | ✅ |
| INA-12d | "This doesn't allow you bypass the normal limit of one Launch per round." | economy:once-per-round | A second Launch this round is still refused (INA-19e) | nothing | Cloud, world pf: the Launch's once-per-round refusal (INA-19e) stands whatever actions remain — a second Launch in a round is refused "can't be Launched more than once per round". | ✅ |
| INA-12e | "After an unstable action is used on an innovation, using another one is dangerous." | check:flat-check | The unstable flat check is rolled by itself after the use, though it rolls nothing; a failure puts the mortar in Lockout, and a locked mortar refuses the use | nothing — pf2e's unstable Note sits on `strike-attack-roll`, and this ability rolls nothing, so the check is never prompted | Cloud, world pf: after the use, "Unstable check — success against DC 15" by itself; with a 3 it failed and Lockout followed, and the next turn's offer, taken, was refused "Innovation: Unstable lockout forbids it". | ✅ |

### INA-13 Recoiling Relocation

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-13a | "Trigger You Launch your light mortar." | when:holder-acts | The free action is offered when the inventor Launches, and not otherwise | nothing | Cloud, world pf, ZZ Inv — Mortar L7 with Recoiling Relocation (`offeredAt: mortar-launch`): a Launch → "Recoiling Relocation's trigger: use it now?"; it was offered at no other use (Aim, Load). | ✅ |
| INA-13b | "Requirements You are adjacent to your light mortar." | economy:requires | Refused unless the inventor's token is adjacent to the mortar's | nothing | Cloud, world pf: the trigger is a Launch, which is itself refused unless the inventor is adjacent (INA-19b); the move also refuses when the two are not adjacent (`mortarRecoil`). | ✅ |
| INA-13c | "You and your light mortar move up to the light mortar's Speed in the direction of your choice." | effect:self-move · effect:object-moved | Both tokens move up to 20 feet in the one direction chosen | nothing | Cloud, world pf: taken, it asked "Which way?" with 5 to 20 feet; 20 feet south moved the inventor 2300,1700 → 2300,2100 and the mortar 2200,1700 → 2200,2100. **Ruling:** the Aim stays where it was (2800,1800) — only Move Siege Engine carries it. | ✅ |
| INA-13d | "You must end this movement adjacent to your innovation." | effect:self-move | A destination that leaves the inventor not adjacent to the mortar is refused | nothing | Cloud, world pf: both moved by the same steps and ended side by side, adjacent; no destination that parts them can be chosen. | ✅ |
| INA-13e | "You can use only one action with the flourish trait per round." | economy:flourish | Refused after another flourish this round, and refuses the next (AT-01a) | nothing — flourish is enforced nowhere | Cloud, world pf: after Focused Fire (flourish) Launched, the recoil it triggered → "has already used a flourish action this round: Recoiling Relocation is refused"; and Focused Fire after a recoil the same round was refused likewise. | ✅ |
| INA-13f | "After an unstable action is used on an innovation, using another one is dangerous." | check:flat-check | The unstable flat check is rolled by itself after the move; a failure puts the mortar in Lockout | nothing — it rolls nothing, so pf2e's Note never prompts the check | Cloud, world pf: after the move, "Unstable check — failure against DC 15" by itself, and Lockout. | ✅ |

### INA-14 Burrowing Shot

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-14a | "You Launch your light mortar" | effect:actions-made | Using the feat runs a Launch (INA-19), with its requirements | nothing | Cloud, world pf, Burrowing Shot (`launchesMortar: { creatureDamage: 0.5, objectDamage: 2 }`): the feat ran a Launch at the Aim, a basic Reflex DC 22 burst. | ✅ |
| INA-14b | "dealing half the normal amount of damage to creatures in the area of the blast" | effect:damage · check:basic-save | Each creature caught takes half the Launch's rolled damage, then its basic Reflex save applies to that | nothing | Cloud, world pf: the Launch rolled 12; creatures that critically failed took 12 (half, doubled), those that succeeded 3. Control: a plain Launch of 12 — 24 and 6. | ✅ |
| INA-14c | "double damage to objects and structures" | effect:damage · reach:object | Objects and structures in the burst take double the rolled damage | nothing | Cloud, world pf: a hazard crate in the burst took 24, with no save. Control: the plain Launch, 12. | ✅ |

### INA-15 The light mortar: its statistics

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-15a | "Your innovation is a mounted siege weapon called a light mortar that weighs 2 Bulk." | effect:placed-object · effect:item-granted | The inventor holds a light mortar item of 2 Bulk, and the module creates its Dependent actor | module: `dependents/mortar.mjs` (new) — a light-mortar inventor is given a 2-Bulk Light Mortar item and a hazard actor Dependent, kept in step with it | Cloud, world pf, a 7th-level inventor built with pf2e's Light Mortar Innovation: after its sync it carried Light Mortar (Bulk 2) and owned the hazard "ZZ Inv — Mortar L7's Light Mortar". Control: pf2e alone gave it neither. | ✅ |
| INA-15b | "Your light mortar begins as a 1st-level siege weapon with the statistics shown below." | effect:placed-object | The Dependent is a level-1 object with the statistics below | nothing | Cloud, world pf: the Dependent is a hazard (pf2e's object) at the inventor's level, 7, with the statistics of INA-15e–h. | ✅ |
| INA-15c | "Uncommon Medium Mounted" | effect:placed-object | The Dependent's token is Medium, one 5-foot square | nothing | Cloud, world pf: deployed, its token was 1 × 1, one 5-foot square. | ✅ |
| INA-15d | "It deals an additional die of damage at 5th level and every 4 levels thereafter." | scaling:from-level · effect:damage | Launch deals 2d6 at 1st, 3d6 at 5th, 4d6 at 9th, 5d6 at 13th, 6d6 at 17th | module: `mortarStatistics` dice 2 + ⌊(level − 1) / 4⌋, unit-tested at 1st, 5th, 9th, 13th, 17th (2–6 dice) | Cloud, world pf, 7th level: the Launch rolled 3d6. | ✅ |
| INA-15e | "Its AC is equal to your inventor class DC" | effect:placed-object · check:class-dc | The Dependent's AC tracks the inventor's class DC | nothing | Cloud, world pf: the mortar's AC read 22, the inventor's class DC 22. | ✅ |
| INA-15f | "it has Hardness 5" | effect:placed-object · effect:hardness | Hardness 5 below 5th level | nothing | Unit-tested: Hardness 5 at 1st. Cloud, world pf at 7th: 10 (INA-15j). | ✅ |
| INA-15g | "It has trained proficiency in Reflex and Fortitude saves, using your Intelligence modifier to calculate these bonuses." | effect:placed-object · effect:proficiency | Fortitude and Reflex = trained + the inventor's level + the inventor's Int; no Will | nothing | Cloud, world pf, 7th level, Intelligence +1: Fortitude and Reflex +10 — trained (7 + 2) + 1. | ✅ |
| INA-15h | "It has 10 Hit Points, plus a number of Hit Points equal to 2 plus your Intelligence modifier for each level you have." | effect:placed-object · scaling:from-level | Max HP = 10 + (2 + Int) × level, recomputed on a level-up | nothing | Cloud, world pf: Hit Points 31 = 10 + (2 + 1) × 7. | ✅ |
| INA-15i | "Its Broken Threshold is equal to half its total Hit Points (rounded down)." | effect:placed-object | BT = floor(max HP / 2); at or below it the mortar is broken | nothing | Cloud, world pf: copies of ZZ Inv — Mortar L7 created at 9th, 10th, 14th and 15th, their mortars synced (`Mortar.sync`): Hit Points 37 / 40 / 52 / 55, Broken Threshold 18 / 20 / 26 / 27 — half, rounded down. The L7 fixture: 31, 15. | ✅ |
| INA-15j | "At 5th level, your light mortar's Hardness increases to 10." | effect:hardness · scaling:from-level | Hardness 10 from 5th level | nothing | Cloud, world pf: Hardness 10 at 7th. Unit-tested: 5 at 1st, 10 at 5th. | ✅ |
| INA-15k | "At 10th level it increases to 15" | effect:hardness · scaling:from-level | Hardness 15 from 10th level | nothing | Cloud, world pf: the mortar's Hardness 10 at 9th, 15 at 10th and 14th. Control: 10 at 7th. | ✅ |
| INA-15l | "its proficiency rank in Reflex and Fortitude saves increases to expert" | effect:proficiency · scaling:from-level | Expert Fortitude and Reflex from 10th level | nothing | Cloud, world pf (Int +1): Fortitude and Reflex +12 at 9th (trained: 9 + 2 + 1), +15 at 10th (expert: 10 + 4 + 1). | ✅ |
| INA-15m | "At 15th level, its Hardness increases to 20" | effect:hardness · scaling:from-level | Hardness 20 from 15th level | nothing | Cloud, world pf: Hardness 15 at 14th, 20 at 15th. | ✅ |
| INA-15n | "its proficiency rank in Reflex and Fortitude saves increases to master" | effect:proficiency · scaling:from-level | Master Fortitude and Reflex from 15th level | nothing | Cloud, world pf: saves +19 at 14th (expert), +22 at 15th (master: 15 + 6 + 1). | ✅ |
| INA-15o | "Speed 20 feet (pulled or pushed)" | effect:speed | The Dependent has a 20-foot Speed it cannot use on its own; it moves only when moved (INA-16, INA-13) | nothing | Cloud, world pf: the mortar is a hazard actor with no actions of its own; it moves only with Move Siege Engine, whose distance is capped at 20 feet — an inventor with Speed 25 was offered 5, 10, 15 or 20 (INA-16f). | ✅ |
| INA-15p | "Your innovation fires small cannonballs called carry shot." | economy:requires | A Load needs one carry shot in the inventor's inventory and spends it | nothing | **Ruling:** each Load spends one carry shot; a Load with none is refused Cloud, world pf: Load with no carry shot was refused "you have no carry shot"; with 10, Load spent one (10 → 9). | ✅ |
| INA-15q | "A group of 10 carry shot, which weighs 1 Bulk, can be purchased for 5 sp from most shops that sell ammunition." | — | A carry shot ammunition item exists to buy: 10 for 5 sp, 1 Bulk | nothing — pf2e has no carry shot | **Ruling:** one shot is Light and 5 cp, because pf2e counts Bulk per group only for light items (its own backpack catapult stones, 1 Bulk priced per 10, weigh 10 Bulk a stack). Cloud, world pf: syncing ZZ Inv — Mortar L7 put a `Carry Shot` ammunition item (uncommon, stack of 10) in the world; given to the inventor, the 10 added 1 Bulk (2 → 3) and are worth 5 sp; a Load spent one (9 left, 4 sp 5 cp, 2 Bulk 9 L). Control: the same 1-Bulk-per-10 shape pf2e uses for catapult stones read 10 Bulk for the stack | ✅ |

### INA-16 The light mortar: deploy, pack and Move Siege Engine

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-16a | "Your light mortar requires an Interact action to deploy it before you can Aim, Load, or Launch it" | economy:granted-action · economy:requires | A Deploy granted action (1 action, Interact) places the mortar token in an adjacent square; Aim, Load and Launch are refused while it is packed | module: a granted Deploy (1 action, manipulate) that asks the adjacent square; Aim, Load and Launch refused while packed | Cloud, world pf: Aim before Deploy was refused "packed — Deploy it first"; Deploy (west) put the mortar's token in the adjacent square; a second Deploy was refused. | ✅ |
| INA-16b | "It can be packed back up for easy transport as a 2-action activity with the manipulate trait" | economy:granted-action | A Pack granted action (2 actions, manipulate) removes the token and returns the item to the inventor | nothing | **Ruling:** packing clears the mortar's Aim and its Load Cloud, world pf: Pack (2 actions) removed the mortar's token and its Aim marker; the state read packed. | ✅ |
| INA-16c | "either worn as a backpack or carried in one hand while packed" | effect:item-granted | Packed, the item can be worn or held in one hand, and in no other way | nothing | The packed light mortar is `usage: wornbackpack` (a copy granted earlier is migrated on sync), and a `preUpdateItem` guard keeps it worn, held in one hand or dropped. ZZ Inv — Mortar L7 through `changeCarryType`, as the sheet does: held in two hands refused (stayed worn), held in one hand allowed, stowed refused (stayed held 1), worn allowed. Control: an ordinary 2-Bulk equipment item on the same inventor went to held in two hands | ✅ |
| INA-16d | "Because of the light mortar's smaller size, the Move Siege Engine activity takes only 1 action when it is deployed." | economy:granted-action · economy:action-cost | A Move Siege Engine granted action costs 1 action while the mortar is deployed, and is refused while packed | nothing | Cloud, world pf: Move Siege Engine is a 1-action granted action; packed, it was refused "the light mortar is packed — Deploy it first". Control: deployed, it moved (INA-16e). | ✅ |
| INA-16e | "You and the crew Stride, moving the mounted siege weapon with you." | effect:self-move · effect:object-moved | The inventor Strides and the mortar token moves with it, staying adjacent | nothing | Cloud, world pf: Move Siege Engine 10 feet north moved the inventor (2300,1700 → 2300,1500) and the mortar (2200,1700 → 2200,1500) together, staying adjacent. | ✅ |
| INA-16f | "The maximum distance equals the slowest crew member's Speed, or the maximum Speed listed in the siege weapon's Move Siege Weapon entry, whichever is lower." | effect:self-move | The move is capped at the lower of the inventor's Speed and 20 feet | module: the distance offered is capped at the lower of the inventor's land Speed and 20 feet | Cloud, world pf: the inventor (Speed 25) was offered 5, 10, 15 or 20 feet — no more. | ✅ |
| INA-16g | "The siege weapon's aim moves the same distance and direction the siege weapon moved." | area:placed-only | The Aim marker moves by the same offset as the mortar | nothing | Cloud, world pf: the Aim moved by the same 10 feet north (2200,2200 → 2200,2000). | ✅ |

### INA-17 The light mortar: Aim

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-17a | "Aim [one-action] unlimited" | economy:granted-action · area:placed-only | An Aim granted action (1 action) places the Aim marker anywhere, however far it was before | nothing — pf2e has no Aim | Cloud, world pf: Aim (1 action) took the corner nearest the targeted creature, with no range limit asked. | ✅ |
| INA-17b | "minimum distance 10 feet" | economy:requires | An Aim point nearer than 10 feet to the mortar is refused | nothing | Cloud, world pf: an Aim at the inventor beside the mortar was refused "at least 10 feet from the mortar". Control: an Aim at D3, 22 feet off, was taken. | ✅ |
| INA-17c | "Burst : Aimed at one grid corner (that will be the center of the burst)" | reach:area/burst · area:placed-only | The Aim marker snaps to a grid corner | nothing | Cloud, world pf: the Aim at D3 (centre 2150,2150) snapped to the grid corner 2200,2200. | ✅ |
| INA-17d | "The aim remains where it was, and the weapon needs to be Aimed again only if the crew wishes to change the aim." | area:placed-only | After a Launch the Aim marker stays, and the next Launch uses it without a new Aim | nothing | Cloud, world pf: after the Launch the Aim was still 2200,2200. | ✅ |
| INA-17e | "It doesn't matter in what order the siege weapon is Aimed and Loaded" | — | Load then Aim and Aim then Load both leave the mortar ready to Launch | nothing | Cloud, world pf: Load then Aim, and the Launch went ahead; the first drive was Aim then Load, and it did too. | ✅ |

### INA-18 The light mortar: Load

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-18a | "Load [one-action] ( manipulate ) 1 time" | economy:granted-action | A Load granted action (1 action, manipulate) makes the mortar Loaded in one use | nothing — pf2e has no Load | Cloud, world pf: one Load made the mortar Loaded. | ✅ |
| INA-18b | "Once the weapon is Loaded, trying to Load it further has no effect." | economy:requires | A Load of a Loaded mortar is refused, and spends no carry shot | nothing | Cloud, world pf: a second Load was refused "already Loaded", spending no carry shot (9 stayed 9). | ✅ |
| INA-18c | "After the weapon has been Launched, it must be Loaded fully to be Launched again." | economy:requires | A Launch empties the mortar; the next Launch is refused until a Load | nothing | Cloud, world pf: after the Launch the mortar read not Loaded. | ✅ |

### INA-19 The light mortar: Launch

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-19a | "Requirements The siege weapon is Loaded" | economy:requires | Launch is refused unless the mortar is Loaded | nothing — pf2e has no Launch | Cloud, world pf: with the mortar not Loaded, Launch was refused "isn't Loaded". Control: Loaded, it Launched. | ✅ |
| INA-19b | "A member of the crew adjacent to the siege weapon's release can use the Launch action" | economy:requires | Launch is refused unless the inventor is adjacent to the mortar | nothing | Cloud, world pf: with the inventor stepped 10 feet off, Launch was refused "you must be adjacent to the mortar". Control: adjacent, it Launched. | ✅ |
| INA-19c | "2d6 bludgeoning, 10-foot burst" | reach:area/burst · effect:damage | A Launch (1 action) places a 10-foot burst centred on the Aim corner and rolls the mortar's bludgeoning damage once | nothing | Cloud, world pf: Launch (1 action) rolled 3d6 bludgeoning once (6) and caught every creature in a 10-foot burst at the Aim. | ✅ |
| INA-19d | "Burst Centered on the grid corner the weapon is Aimed at" | reach:area/burst | The burst is centred on the Aim marker, with no aiming at the Launch | nothing | Cloud, world pf: the burst was centred on the Aim corner, nothing asked at the Launch. | ✅ |
| INA-19e | "a single siege weapon can never be Launched more than once per round" | economy:once-per-round | A second Launch in the same round is refused, whatever Loaded it | nothing | Cloud, world pf: Loaded again in the same round, a second Launch was refused "can't be Launched more than once per round". | ✅ |
| INA-19f | "Each creature, unattended object, and structure the siege weapon is Aimed at or that is in the area takes the amount of damage listed in the Launch action" | effect:damage-rolled-once · reach:object | Every creature, unattended object and structure caught takes the one damage roll, allies included | nothing | Cloud, world pf: D2, D3, D4 and party fixtures in the burst all rolled — friend or foe. | ✅ |
| INA-19g | "DC 15 basic Reflex" | check:basic-save | Each creature caught rolls a basic Reflex save from the card: half, full, double | nothing | Cloud, world pf: each rolled Reflex; the critical failures took double (12 of 6). | ✅ |
| INA-19h | "When you Launch your light mortar, the Reflex save is equal to your class DC." | check:class-dc | The save's DC is the inventor's class DC, not 15 | nothing | Cloud, world pf: the saves were against DC 22, the inventor's class DC, not 15. | ✅ |
| INA-19i | "range increment 120 feet" | effect:range | The Aim point's distance from the mortar sets the range increments | nothing | Cloud, world pf, ZZ Inv — Mortar L7 (class DC 22), in an encounter: an Aim 28 feet from the mortar → "basic Reflex DC 22 (28 feet)"; an Aim 128 feet away → "DC 20 (128 feet)" — one increment of 120 past the first. | ✅ |
| INA-19j | "The weapon's range increment penalty applies to the Launch DC, as does your multiple attack penalty." | economy:attack-penalty | The DC drops 2 per range increment past the first, and by the inventor's multiple attack penalty | nothing | Cloud, world pf: at the 128-foot Aim (DC 20), after one unarmed Strike this turn → DC 15; after two → DC 10 (`launchDC` reads the attack ledger). Control: a round with no Strike first, DC 20. Each Launch is written down as an attack in turn. | ✅ |
| INA-19k | "Though a siege weapon doesn't require an attack roll, the Launch action still has the attack trait and therefore counts toward your multiple attack penalty." | economy:attack-penalty | After a Launch, the inventor's next Strike carries the multiple attack penalty | nothing | A Launch is written to the attack ledger as an attack made without a roll, and an attack roll later that turn is raised to the step every attack this turn earns. ZZ Inv — Mortar L7 in a combat: a Strike (no MAP), a Launch (DC 17 — its own MAP applied), then a Strike at the first variant — rolled with `Multiple attack penalty` −8, the third attack's step for the agile fist. Control: the same Strike in the next round carried no MAP, and the Strike before the Launch carried none | ✅ |

### INA-20 The light mortar: Overdrive, Offensive Boost and Explode

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INA-20a | "The additional damage you deal from Overdrive applies to Launches made with your light mortar, as if they were Strikes." | effect:strike-damage | In Overdrive, a Launch's damage adds Overdrive's extra damage (half Int, Int on a critical, by the inventor's degree) | nothing — pf2e's Overdrive is a modifier on Strike damage, and a Launch is no Strike | Cloud, world pf: Overdrive critically succeeded (Int +1, Expert and Master Overdrive) → the next Launch rolled `3d6 + 3 bludgeoning`. Control: the Launch before it, `3d6 bludgeoning`. | ✅ |
| INA-20b | "The offensive boost you choose applies to Launches made with your light mortar, as if they were Strikes." | effect:strike-damage · scaling:from-level | From 9th level, a Launch's damage adds the boost's 1d6 of its type | nothing — pf2e's boost reaches Strikes only | Cloud, world pf: with Offensive Boost chosen as fire → the Launch rolled `3d6 bludgeoning + 1d6 fire`. Control: without it, no fire. | ✅ |
| INA-20c | "When you use this ability, the emanation is centered on your innovation" | reach:area/emanation · area:from-target | A light-mortar inventor's Explode is measured from the mortar Dependent's token | module: Explode's origin resolver measures from the deployed mortar | Cloud, world pf: with the mortar deployed, Explode's review named the mortar as its origin ("you") and caught what stood beside it. Control: the class inventors' Explode centres on the inventor. | ✅ |
| INA-20d | "you can choose to exclude the square you are in from the emanation" | area:excluded-squares | At the use, the inventor may leave its own square out of the emanation, and is not caught | nothing | Cloud, world pf, ZZ Inv — Mortar L7 beside its deployed mortar: Explode (a 5-foot emanation from the mortar) caught the inventor and then asked "Leave the square ZZ Inv — Mortar L7 is in out of the emanation?"; yes → the inventor untargeted, no Reflex save, no blast damage (the 3 it took was its own unstable check's critical failure). Control: no → the inventor stayed caught and rolled Reflex against DC 22 for the 42-fire blast (a critical success). | ✅ |

## Rulings

- **INA-04b** — "Half your character level" is rounded down, pf2e's default when a rule names no rounding. Listed here
  for the owner to overrule.
- **INA-07a** — "A basic modification" is read as an initial modification for the innovation's type: the remaster
  calls them initial; the feat predates the word. Listed here for the owner to overrule.
- **INA-09a** — The text says once per turn and pf2e's data says once per round. Enforced per the inventor's turn,
  reset at its turn start; for one turn a round the two agree, so pf2e's data is left alone. Listed here for the owner
  to overrule.
- **INA-10a** — The smoke stays where it was made; the text centres it on the innovation at creation and says nothing
  of moving with it. Listed here for the owner to overrule.
- **INA-11a** — Focused Fire's single square is the square the mortar is Aimed at, and the save stays the Launch's
  basic Reflex against class DC. Listed here for the owner to overrule.
- **INA-13c** — "In the direction of your choice" is one straight line, and "through the air" means ground terrain
  does not slow the move. Listed here for the owner to overrule.
- **INA-14b** — Half damage to creatures halves the roll first; the basic save then applies to the halved damage.
  Listed here for the owner to overrule.
- **INA-15p** — Each Load spends one carry shot from the inventor's inventory, and a Load with none is refused; the
  text names the ammunition but not when it is spent. Listed here for the owner to overrule.
- **INA-16b** — Packing the mortar clears its Aim and its Load. Listed here for the owner to overrule.
- **INA-19i** — A Launch's maximum range is six range increments, as for any ranged attack. Listed here for the
  owner to overrule.
- **INA-20a** — Overdrive's extra damage is added once to a Launch's area damage roll, before each creature's save.
  Listed here for the owner to overrule.
