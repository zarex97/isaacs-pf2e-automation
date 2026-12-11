# Clauses — Witch: spells granted by name

*The general spells a patron or a lesson names for the familiar to learn that no vanilla spell tracker covers yet, 17 items, broken into **clauses** as the vanilla spell trackers break theirs. Granted spells already tracked keep their VS rows. Every clause starts ☐.*

**Tracker issue:** — · **Source:** pf2e 8.4.1's own text (`build/data/pf2e-item-text.json`), and Archives of Nethys' remastered text where pf2e ships none (`build/data/aon-text.json`).

## How a row is marked

| Mark | Meaning |
| :-- | :-- |
| ☐ | Not yet driven |
| ✅ | Driven live; the clause happened by itself |
| ⚠️ | Driven live; partially happens — the gap is named in **Evidence** |
| ❌ | Driven live; does not happen |
| 🔧 | Was ❌ or ⚠️, a fix has landed, awaiting re-drive |
| — | Nothing to automate (pure roleplaying / GM ruling), or a legacy (pre-remaster) item |

**Clause** is a verbatim fragment of the item's text. **Patterns** tags it from `Docs/patterns.md`. **Must happen** is what a drive has to see, in the module's terms. **Static check** says what makes it happen today.

*How a clause is driven — the rig, the traps and what a ✅ owes — is `Docs/tools/live-verification.md`.*

## Progress

| Mark | Clauses |
| :-- | --: |
| ☐ | 120 |
| ✅ | 50 |
| ⚠️ | 1 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 5 |
| **Total** | **176** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| WSP-01 | `déjà-vu` | Déjà Vu (1st) | pf2e · trait:incapacitation |
| WSP-02 | `gentle-landing` | Gentle Landing (1st) | pf2e |
| WSP-03 | `mystic-armor` | Mystic Armor (1st) | pf2e |
| WSP-04 | `pest-form` | Pest Form (1st) | pf2e |
| WSP-05 | `pummeling-rubble` | Pummeling Rubble (1st) | pf2e |
| WSP-06 | `share-lore` | Share Lore (1st) | pf2e |
| WSP-07 | `summon-plant-or-fungus` | Summon Plant or Fungus (1st) | pf2e · trait:summon |
| WSP-08 | `chilling-darkness` | Chilling Darkness (3rd) | pf2e |
| WSP-09 | `feet-to-fins` | Feet to Fins (3rd) | pf2e |
| WSP-10 | `insect-form` | Insect Form (3rd) | pf2e |
| WSP-11 | `mad-monkeys` | Mad Monkeys (3rd) | pf2e |
| WSP-12 | `mind-of-menace` | Mind of Menace (3rd) | pf2e · trait:contingency |
| WSP-13 | `ring-of-truth` | Ring of Truth (3rd) | pf2e |
| WSP-14 | `wall-of-wind` | Wall of Wind (3rd) | pf2e |
| WSP-15 | `subconscious-suggestion` | Subconscious Suggestion (5th) | pf2e · trait:incapacitation |
| WSP-16 | `field-of-life` | Field of Life (6th) | pf2e |
| WSP-17 | `raise-dead` | Raise Dead (6th) | pf2e |

### WSP-01 Déjà Vu

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-01a | "The target must attempt a Will save" | when:cast · reach:single · check:save | One creature within 100 ft is the target, and it rolls Will from the card's target row against the caster's spell DC; a target out of range is refused | pf2e's save button (`defense.save.statistic: will`, range `100 feet`, target `1 creature`); no entry in `content/vanilla/` or `data/vanilla.json`, so nothing checks the range or the count | Cloud, world pf, ZZ Witch L9 casting from her familiar's prepared entry at a level-8 training dummy (+12 Will), the save from the card's target row with the d20 forced to 20/16/6/1: Déjà Vu at rank 2: one target, Will from the card against DC 24. | ✅ |
| WSP-01b | "If the target fails, whatever actions the target uses on its next turn, it must repeat on its following turn" | check:save · effect:actions-repeated · ending:duration | On a failure or a critical failure the target carries the spell for its 2 rounds: the actions it uses on its next turn are recorded, and its following turn is held to them; a success or critical success leaves nothing | nothing — pf2e's spell has no rule elements and no spell effect; the 2-round duration is text | Cloud, world pf, in an encounter, ZZ Witch L9's Déjà Vu at the dummy: a natural 1 (a failure after incapacitation) put the effect on it (`repeatsTurn`); its next turn was recorded by itself — a Strike at ZZ Witch L1, a move of 0, 1 squares, ZZ Howl — and its following turn held to it | ✅ |
| WSP-01c | "The actions must be repeated in the same order and as close to the same specifics as possible" | effect:actions-repeated | On the following turn each action is checked against the recorded one at the same place in the order; a different action is refused with a reason, and what can't be compared is whispered to the GM | nothing | On the following turn the first act was checked against the first recorded: ZZ Shout instead → refused "must repeat last turn's act first: a Strike at ZZ Witch L1", no card; the Strike at L1 went through, then the next acts in order | ✅ |
| WSP-01d | "For example, if the target makes an attack, it must repeat the attack against the same creature, if possible" | effect:actions-repeated | A recorded Strike or attack is repeated at the same creature; an attack at another creature is refused while the first is still a legal target | nothing | A Strike at ZZ Witch L9 while L1 still stood → refused the same way; the Strike at L1 → rolled | ✅ |
| WSP-01e | "if the target moves, it must move the same distance and direction, if possible, on its next turn" | effect:actions-repeated · effect:gm-note | A recorded move is shown as its distance and direction; a move that differs where the same one was possible is refused or flagged to the GM | nothing | The recorded move was 0, 1 squares; moving 1, 0 instead whispered the GM "was due a move of 0, 1 squares and moved 1, 0 squares instead" to rule on | ✅ |
| WSP-01f | "If the target can't repeat an action, such as Casting a Spell that has been exhausted or needing to target a creature that has died, it can act as it chooses for that action" | effect:actions-repeated | When the recorded action is impossible (the slot or spell spent, its target dead), that action is free and nothing is refused | nothing | Recast; the dummy's recorded Strike was at D2, then D2 dropped to 0 HP: on the following turn its Strike at L1 went through (the recorded act impossible) | ✅ |
| WSP-01g | "but becomes Stupefied 1 until the end of its turn" | effect:condition · ending:next-turn | Acting freely for an impossible action gives stupefied 1, gone at the end of that turn | nothing | That free act left "acting freely" with stupefied 1 on the dummy; at its turn's end stupefied was gone | ✅ |
| WSP-01h | "any creature of more than twice the spell's rank treats the result of their check to prevent being incapacitated by the spell as one degree of success better" | reach:filtered · check:degree-shift | A target above level 2 (twice rank 1) has its Will save raised one degree | pf2e's own incapacitation adjustment on a save against an item with the trait (the spell carries `incapacitation`) | Cloud, world pf, ZZ Witch L9 casting from her familiar's prepared entry at a level-8 training dummy (+12 Will), the save from the card's target row with the d20 forced to 20/16/6/1: Déjà Vu (rank 2, the dummy level 8 > 4): a 6 (18, a failure) came out a success and a 16 a critical success; only the 1 failed. Control: Subconscious Suggestion at rank 5 (8 ≤ 10) on the same 6 stayed a failure. | ✅ |

### WSP-02 Gentle Landing

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-02a | "Trigger a creature within range is falling" | when:falls · reach:single · economy:reaction | When a creature within 60 ft starts to fall, the caster's owner is offered the reaction, aimed at that creature; one out of range is not offered | nothing — pf2e has no fall event; the module's falls are its own (`scripts/riders/fall.mjs` for Earthbind, `cushionsFall` in `scripts/riders/cushion.mjs`, GAD-19a) | Cloud, world pf: D2 dropped from 100 ft beside ZZ Witch Clone (15 ft across) — the witch's owner was asked "D2 is falling near ZZ Witch Clone. Use Gentle Landing?" and, taken, the spell was cast at D2 though it was 100 ft up (the drop passes within range); control: the same fall 75 ft across (out of range) offered nothing (`offeredAt: "creature-falls"`, `scripts/riders/fall.mjs`) | ✅ |
| WSP-02b | "The target's fall slows to 60 feet per round" | effect:elevation/fall · ending:duration | While the spell lasts (1 minute) the target's token descends at most 60 ft each round | nothing | Taken: the fall stopped at 60 ft ("falls 60 feet, safely; still 40 feet up"), elevation 40; at D2's next turn start it went on and landed (elevation 0) (`slowsFall: 60`) | ✅ |
| WSP-02c | "the portion of the fall during the spell's duration doesn't count when calculating falling damage" | effect:damage-reduced | Falling damage counts only the distance fallen before the spell or after its minute | nothing | Cloud, world pf: the slowed drop counted nothing (D2 at 400/400 after 100 ft, control 350/400). Gap: a fall still going when the minute ends (over 600 ft) is not continued with damage for the distance after it; the creature stays where the effect expired | ⚠️ |
| WSP-02d | "If the target reaches the ground while the spell is in effect, it takes no damage from the fall" | effect:damage-reduced | Landing inside the minute deals no falling damage | nothing | Taken: D2 landed inside the minute at 400/400 HP, not prone; control: the same 100-ft fall declined → 50 bludgeoning (350/400) and prone | ✅ |
| WSP-02e | "The spell ends as soon as the target lands" | ending:spent | The effect is removed the moment the target's elevation reaches the ground | nothing | On landing at the turn start the Gentle Landing effect was gone from D2 at once (effects listed: none) | ✅ |

### WSP-03 Mystic Armor

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-03a | "You ward yourself with shimmering magical energy, gaining a +1 item bonus to AC" | when:cast · reach:self · effect:bonus · ending:preparations | The cast puts *Spell Effect: Mystic Armor* on the caster by itself: +1 item bonus to AC, until the caster's next daily preparations | pf2e's *Spell Effect: Mystic Armor*: FlatModifier item `ac`, +1; dragged from the card, not applied by the cast; its duration is 1 day, not "until your next daily preparations" | Cloud, world pf, ZZ Witch L9 (AC 21, land 25, Medium) casting from her familiar's prepared entry at the base rank, on herself: Mystic Armor → *Spell Effect: Mystic Armor* by itself, AC 21 → 22. | ✅ |
| WSP-03b | "and a maximum Dexterity modifier of +5" | effect:armor-profile | AC's Dexterity cap is +5 while it lasts | pf2e's DexterityModifierCap 5 on the effect | Cloud, world pf, ZZ Witch Clone (level 19, unarmored expert, AC 33) casting Mystic Armor from her familiar's prepared entry: with Dex set to +7, the AC's Dexterity counted +5 under the spell (cap 5 from *Spell Effect: Mystic Armor*), +7 once it was removed (control) | ✅ |
| WSP-03c | "While wearing mystic armor , you use your unarmored proficiency to calculate your AC" | effect:armor-profile | AC is built on the caster's unarmored proficiency; worn armor's own item bonus does not stack with the spell's | nothing in the effect — pf2e uses unarmored proficiency only when no armor is worn, and keeps the higher of two item bonuses | Cloud, world pf, ZZ Witch Clone (level 19, unarmored expert, AC 33) casting Mystic Armor from her familiar's prepared entry, then in full plate (heavy: untrained): AC proficiency +23 (unarmored, expert) and one item bonus, the plate's +6 (the spell's +3 dropped) → AC 39; control: the same plate without the spell → proficiency +0, AC 16 (`unarmoredProficiency`, `scripts/vanilla/unarmored-proficiency.mjs`) | ✅ |
| WSP-03d | "Heightened (4th) You gain a +1 item bonus to saving throws" | scaling:from-rank · effect:bonus | Rank 4: +1 item bonus to all saves, AC still +1 | pf2e's FlatModifier `saving-throw`, predicated `parent:level` ≥ 4 | Cloud, world pf, ZZ Witch Clone (level 19, unarmored expert, AC 33) casting Mystic Armor from her familiar's prepared entry at rank 4: AC +1 item (34), +1 item to Fortitude, Reflex and Will; control: rank 1 → AC +1 and no save bonus | ✅ |
| WSP-03e | "Heightened (6th) The item bonus to AC increases to +2, and you gain a +1 item bonus to saving throws" | scaling:from-rank · effect:bonus | Rank 6: AC +2, saves +1 | pf2e's ternaries on `@item.level` (AC +2 from 6, saves +1 below 8) | Cloud, world pf, ZZ Witch Clone (level 19, unarmored expert, AC 33) casting Mystic Armor from her familiar's prepared entry at rank 6: AC +2 item (35), saves +1 item each | ✅ |
| WSP-03f | "Heightened (8th) The item bonus to AC increases to +2, and you gain a +2 item bonus to saving throws" | scaling:from-rank · effect:bonus | Rank 8: AC +2, saves +2 | pf2e's ternaries on `@item.level` | Cloud, world pf, ZZ Witch Clone (level 19, unarmored expert, AC 33) casting Mystic Armor from her familiar's prepared entry at rank 8: AC +2 (35), saves +2 item each | ✅ |
| WSP-03g | "Heightened (10th) The item bonus to AC increases to +3, and you gain a +3 item bonus to saving throws" | scaling:from-rank · effect:bonus | Rank 10: AC +3, saves +3 | pf2e's ternaries on `@item.level` | Cloud, world pf, ZZ Witch Clone (level 19, unarmored expert, AC 33) casting Mystic Armor from her familiar's prepared entry at rank 10: AC +3 (36), saves +3 item each | ✅ |

### WSP-04 Pest Form

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-04a | "You transform into the battle form of a Tiny animal, such as a cat, insect, lizard, or rat" | when:cast · reach:self · effect:form · effect:size · ending:duration | The cast puts the battle form on the caster by itself: Tiny, for 10 minutes | pf2e's *Spell Effect: Pest Form*: BattleForm, size `tiny`, 10 minutes; dragged from the card, not applied by the cast | Cloud, world pf, ZZ Witch L9 (AC 21, land 25, Medium) casting from her familiar's prepared entry at the base rank, on herself: Pest Form → *Spell Effect: Pest Form* by itself, size Medium → Tiny. | ✅ |
| WSP-04b | "You can decide the specific type of animal (such as a rat or praying mantis), but this has no effect on the form's Size or statistics" | — | Nothing to automate: the animal's kind is description only | — |  | — |
| WSP-04c | "While in this form, you gain the animal trait" | effect:form · effect:trait-gained | The caster has the animal trait while the form lasts | pf2e's BattleForm `traits: [animal]` | Cloud, world pf, ZZ Witch L9 (Medium, human humanoid, land 25) casting Pest Form from her familiar's prepared entry at rank 1: traits human, humanoid → human, humanoid, animal while it lasted; after it ended, no animal | ✅ |
| WSP-04d | "you can't make Strikes" | effect:form · effect:forbid | Every Strike is refused while the form lasts | not certain — the BattleForm names no strikes, and whether pf2e then strips the caster's own is to be read live; `forbids: [attack]` (`scripts/riders/forbids.mjs`) refuses attacks for a form | Cloud, world pf, ZZ Witch L9 (Medium, human humanoid, land 25) casting Pest Form from her familiar's prepared entry: Strikes Eldritch Nails and Unarmed Attack before → none listed in the form (pf2e's battle form strips them) | ✅ |
| WSP-04e | "You can Dismiss the spell" | ending:dismiss | The caster holds a Dismiss action that ends the form | nothing — pf2e lets the owner delete the effect; `scripts/riders/dismiss.mjs` grants a Dismiss only for an area | Cloud, world pf, ZZ Witch L9 (Medium, human humanoid, land 25) casting Pest Form from her familiar's prepared entry: *Dismiss Pest Form* was granted by the cast; used, the effect went (size Tiny → Medium) and the action with it; before the cast, no such action | ✅ |
| WSP-04f | "AC = 15 + your level" | effect:form | AC 15 + level, unless the caster's own is higher | pf2e's BattleForm `armorClass.modifier: 15 + @actor.level` | Cloud, world pf, ZZ Witch L9 (AC 21, land 25, Medium) casting from her familiar's prepared entry at the base rank, on herself: Pest Form → AC 24 (15 + 9). | ✅ |
| WSP-04g | "Ignore your armor's check penalty and Speed reduction" | effect:form · effect:speed | Worn armor's check penalty and Speed penalty are gone while the form lasts | pf2e's BattleForm `ignoreCheckPenalty`, `ignoreSpeedReduction` | Cloud, world pf, ZZ Witch L9 (Medium, human humanoid, land 25) casting Pest Form from her familiar's prepared entry in full plate: land Speed 15 → 20 in the form, Thievery −3 (armor check penalty) → 0 | ✅ |
| WSP-04h | "Speed 20 feet" | effect:form · effect:speed | Land Speed 20 | pf2e's BattleForm `speeds.land: 20` | Cloud, world pf, ZZ Witch L9 (AC 21, land 25, Medium) casting from her familiar's prepared entry at the base rank, on herself: Pest Form → land Speed 25 → 20. | ✅ |
| WSP-04i | "Weakness 5 to physical damage" | effect:form · effect:weakness | Weakness 5 to physical | pf2e's BattleForm `weaknesses: physical 5` | Cloud, world pf, ZZ Witch L9 (AC 21, land 25, Medium) casting from her familiar's prepared entry at the base rank, on herself: Pest Form → weakness physical 5; before it, none. | ✅ |
| WSP-04j | "If you take physical damage in this form, you take 5 additional damage" | effect:weakness | A physical hit deals 5 more than it would; a fire hit does not | pf2e's weakness, applied by `applyDamage` | Cloud, world pf, ZZ Witch L9 (Medium, human humanoid, land 25) casting Pest Form from her familiar's prepared entry at rank 1: 10 bludgeoning took 15 Hit Points, 10 fire took 10 (control) | ✅ |
| WSP-04k | "Low-light vision and imprecise scent 30 feet" | effect:form · effect:sense | Low-light vision and imprecise scent 30 ft | pf2e's BattleForm senses — keyed `low-light-vision`, where Insect Form's is `lowLightVision`: one of the two spellings may be ignored | Cloud, world pf, ZZ Witch L9 (Medium, human humanoid, land 25) casting Pest Form from her familiar's prepared entry: senses none → low-light vision and scent (imprecise, 30 ft) | ✅ |
| WSP-04l | "Acrobatics and Stealth modifiers of +10, unless your own modifier is higher" | effect:form | Acrobatics and Stealth +10, or the caster's own if higher | pf2e's BattleForm `skills.acrobatics`/`stealth: 10` | Cloud, world pf, ZZ Witch L9 (Medium, human humanoid, land 25) casting Pest Form from her familiar's prepared entry: Acrobatics 0 → +10, Stealth 0 → +10 | ✅ |
| WSP-04m | "Athletics modifier -4" | effect:form · effect:penalty | Athletics −4, whatever the caster's own | pf2e's BattleForm `athletics: -4`, `ownIfHigher: false` | Cloud, world pf, ZZ Witch L9 (Medium, human humanoid, land 25) casting Pest Form from her familiar's prepared entry: Athletics 0 → −4 (and −4 also in full plate, where her own was −3) | ✅ |
| WSP-04n | "Heightened (4th) You can turn into a flying creature, such as a bird, which grants you a fly Speed of 20 feet" | scaling:from-rank · effect:speed | Rank 4: a fly Speed of 20; rank 3, none | pf2e's BattleForm bracket from 4: `speeds.fly: 20` | Cloud, world pf, ZZ Witch L9 (Medium, human humanoid, land 25) casting Pest Form from her familiar's prepared entry at rank 4: fly Speed 20 (land 20); at rank 1, no fly Speed (control) | ✅ |

### WSP-05 Pummeling Rubble

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-05a | "The rubble deals 2d4 bludgeoning damage to each creature in the area" | when:cast · reach:area/cone · effect:damage | A 15-ft cone aimed from the caster catches the creatures in it; the card's 2d4 bludgeoning reaches each | pf2e's area `cone 15` and damage `2d4` bludgeoning; no entry, so the module aims it only under the `all` scope setting | Cloud, world pf, ZZ Witch L9 casting Pummeling Rubble at rank 1 from her prepared entry, the cone aimed from her space toward the training dummy (`build/aim.mjs`): a 15-foot cone caught the dummy and five others; the damage rolled once (5) and reached each. | ✅ |
| WSP-05b | "Each creature must attempt a Reflex save" | check:save | Each caught creature rolls Reflex from the card's target row | pf2e's `defense.save.statistic: reflex`, `basic: false` | Cloud, world pf, ZZ Witch L9 casting Pummeling Rubble at rank 1 from her prepared entry, the cone aimed from her space toward the training dummy (`build/aim.mjs`): each caught creature rolled its Reflex by itself (30, 26, 16, 19, 16, 13). | ✅ |
| WSP-05c | "Critical Success The creature is unaffected" | check:save | Nothing | nothing — the save is not basic, so pf2e's card offers no degree-by-degree damage | Cloud, world pf, ZZ Witch L9 casting Pummeling Rubble at rank 2 from her familiar's prepared entry, the cone aimed north from her space (`build/aim.mjs`), every die forced to its top: ZZ Witch L1 (Reflex +3, a temporary untyped +5) rolled a natural 20, 28 vs DC 24 → critical success: 0 damage of the 16, not moved; control: the same cast without the +5 → 23, a success → 8 damage | ✅ |
| WSP-05d | "Success The creature takes half damage" | check:save · effect:damage | Half the damage | nothing — the card's half button is the table's | Cloud, world pf, ZZ Witch L9 casting Pummeling Rubble at rank 1 from her prepared entry, the cone aimed from her space toward the training dummy (`build/aim.mjs`): the dummy succeeded (30) → 2 damage, half of 5, and was not pushed. | ✅ |
| WSP-05e | "Failure The creature takes full damage and is pushed 5 feet away from you" | check:save · effect:damage · effect:forced-move/push | Full damage and a push 5 ft straight away from the caster | nothing | Cloud, world pf, ZZ Witch L9 casting Pummeling Rubble at rank 1 from her prepared entry, the cone aimed from her space toward the training dummy (`build/aim.mjs`): ZZ Inv — Weapon L7, Weapon L1 and the piercing-resistant fixture failed → 5 damage each and pushed 5 feet away from the caster; the dummy, succeeding, stayed at (2600, 1700). A first aim also showed a critical failure pushed 10 feet ("pushed 7 feet — something stopped the 10-foot push"). | ✅ |
| WSP-05f | "Critical Failure The creature takes double damage and is pushed 10 feet away from you" | check:save · effect:damage · effect:forced-move/push | Double damage and a push 10 ft away from the caster | nothing | Cloud, world pf, ZZ Witch L9 casting Pummeling Rubble at rank 2 from her familiar's prepared entry, the cone aimed north from her space (`build/aim.mjs`), every die forced to 1: D2 critically failed → the 4 rolled doubled to 8, and "D2 is pushed 10 feet"; control: a failure at the same DC → 16 (full) and pushed 5 feet | ✅ |
| WSP-05g | "Heightened (+1) Increase the damage by 2d4" | scaling:dice-per-rank · effect:damage | Rank 2 deals 4d4 | pf2e's heightening, interval 1, `2d4` | Cloud, world pf, ZZ Witch L9 casting Pummeling Rubble at rank 2 from her familiar's prepared entry, the cone aimed north from her space (`build/aim.mjs`): the damage rolled 4d4 — all 1s → 4, all 4s → 16 (rank 1, 2d4, earlier: 5) | ✅ |

### WSP-06 Share Lore

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-06a | "You share your knowledge with the touched creatures" | when:cast · reach:up-to-n | Up to three creatures within touch are the targets; a fourth, or one out of reach, is refused | nothing — pf2e's target text `up to 3 creatures`, range `touch`; nothing counts or measures |  | ☐ |
| WSP-06b | "Choose one Lore skill in which you're trained" | check:caster-choice | The cast asks for one of the caster's Lores at trained or better, and offers no other | nothing |  | ☐ |
| WSP-06c | "The targets become trained in that Lore skill for the duration of the spell" | effect:proficiency · ending:duration | Each target has that Lore at trained (or its own rank if higher) for 10 minutes | nothing — no spell effect in pf2e's pack |  | ☐ |
| WSP-06d | "Heightened (3rd) The duration of the spell is 1 hour, and you can target up to five creatures" | scaling:from-rank · scaling:targets-per-rank · ending:duration | Rank 3: up to five targets, for 1 hour | pf2e's fixed heightening sets the target text to `up to 5 creatures` at 3; the duration is not heightened |  | ☐ |
| WSP-06e | "Heightened (5th) The duration of the spell is 8 hours" | scaling:from-rank · ending:duration | Rank 5: 8 hours | nothing |  | ☐ |
| WSP-06f | "you can target up to five creatures, and you can share up to two Lore skills in which you're trained" | scaling:from-rank · scaling:targets-per-rank · check:caster-choice · effect:proficiency | Rank 5: up to five targets, and the cast asks for up to two Lores | nothing |  | ☐ |

### WSP-07 Summon Plant or Fungus

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-07a | "You summon a creature that has the plant or fungus trait and whose level is -1 to fight for you" | when:cast · reach:minion · effect:summon · ending:sustained | The cast offers plants and fungi of level −1 and places the chosen one within 30 ft, a minion of the caster, for as long as it is Sustained, up to 1 minute | no entry; `scripts/targeting/summon.mjs` does exactly this for VS-93a (`summon-animal`) given `areaTargeting.summon: { traits: [plant, fungus] }` |  | ☐ |
| WSP-07b | "Heightened As listed in the summon trait" | scaling:level-cap · effect:summon | The level allowed grows with the rank: 1 at 2nd, 2 at 3rd, 3 at 4th, 5 at 5th … | `SUMMON_LEVELS` in `scripts/targeting/summon.mjs` (VS-93b, the same clause on Summon Animal) |  | ☐ |
| WSP-07c | "Unless noted otherwise, the creature must be common" | reach:filtered | Only common creatures are offered | `summon.mjs` offers common creatures only (VS-93a) |  | ☐ |
| WSP-07d | "it gains the summoned trait" | effect:trait-gained | The summoned creature carries the summoned trait | `summon.mjs` (VS-93a) |  | ☐ |
| WSP-07e | "it must appear in an unoccupied space in range large enough to contain it" | area:clear-space | A square that is occupied, out of the 30-ft range or too small for the creature is refused | `summon.mjs`: the square is refused when occupied (VS-93a) |  | ☐ |
| WSP-07f | "The highest level of creature the spell can summon depends on the rank of the spell, as listed below" | scaling:level-cap | No creature above the rank's level is offered | `SUMMON_LEVELS` (VS-93b) |  | ☐ |
| WSP-07g | "The spell can still summon a creature of a lower level if you so choose" | reach:filtered | Creatures below the rank's level are offered too | `summon.mjs` (VS-93b: levels −1 and 1 offered at rank 2) |  | ☐ |

### WSP-08 Chilling Darkness

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-08a | "Make a ranged spell attack" | when:cast · reach:single · check:attack | One creature within 120 ft; the card rolls a ranged spell attack against its AC | pf2e's attack-trait spell, its card's attack roll; range `120 feet` is not checked |  | ☐ |
| WSP-08b | "The ray deals 5d6 cold damage" | effect:damage | 5d6 cold on a hit | pf2e's damage `5d6` cold |  | ☐ |
| WSP-08c | "If the target has the holy trait, you deal an extra 5d6 spirit damage" | reach:filtered · effect:damage | A holy target takes 5d6 spirit as well; an unholy one does not | pf2e's DamageDice spirit, `(@spell.level*2)-1` d6, predicated `target:trait:holy` |  | ☐ |
| WSP-08d | "Critical Success The target takes double damage" | check:attack · effect:damage | A critical hit doubles both | nothing — pf2e rolls every attack spell's damage as a success; the card's ×2 apply button is the table's |  | ☐ |
| WSP-08e | "Success The target takes full damage" | check:attack · effect:damage | A hit deals the damage once; a miss nothing | pf2e's damage roll from the card |  | ☐ |
| WSP-08f | "If the ray passes through an area of magical light or targets a creature affected by magical light, chilling darkness attempts to counteract the light" | check:counteract · effect:darkness | A light effect on the target, and each magical light area the ray crosses, gets a counteract check at the spell's rank | nothing |  | ☐ |
| WSP-08g | "If you need to determine whether the ray passes through an area of light, draw a line between yourself and the spell's target" | check:counteract · effect:darkness | The line from the caster's token to the target's decides which light areas are crossed | nothing |  | ☐ |
| WSP-08h | "Heightened (+1) The cold damage increases by 2d6, and the spirit damage against holy creatures increases by 2d6" | scaling:dice-per-rank · effect:damage | Rank 4: 7d6 cold, and 7d6 spirit against a holy target | pf2e's heightening, interval 1, `2d6`; the spirit dice by `@spell.level` |  | ☐ |

### WSP-09 Feet to Fins

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-09a | "The target gains a swim Speed equal to its normal land Speed" | when:cast · reach:single · effect:speed · ending:duration | One willing creature within touch gets a swim Speed equal to its land Speed, for 10 minutes | nothing — no spell effect in pf2e's pack; target `1 willing creature`, range `touch` | Cloud, world pf, ZZ Witch L9 (land 25, no swim) casting Feet to Fins on herself from her prepared entry: swim 25 = her land Speed, by itself (`content/vanilla/feet-to-fins.json`). Control: before, no swim Speed. | ✅ |
| WSP-09b | "but its land Speed becomes 5 feet" | effect:speed | Land Speed 5 while it lasts; the swim Speed reads the land Speed from before the cut | nothing | Cloud, world pf, ZZ Witch L9 (land 25, no swim) casting Feet to Fins on herself from her prepared entry: land 25 → 5 while it lasts; the swim Speed read the uncut 25. | ✅ |
| WSP-09c | "Heightened (6th) The spell lasts until your next daily preparations" | scaling:from-rank · ending:preparations | From rank 6 it lasts until the caster's next daily preparations | nothing |  | ☐ |

### WSP-10 Insect Form

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-10a | "You envision a simple bug and transform into a Medium animal battle form" | when:cast · reach:self · effect:form · effect:size · ending:duration | The cast puts the battle form on the caster by itself: Medium, for 1 minute | pf2e's *Spell Effect: Insect Form*: BattleForm, size `med` at rank 3, 1 minute; dragged from the card, not applied by the cast | Cloud, world pf, ZZ Witch L9 (AC 21, land 25, Medium) casting from her familiar's prepared entry at the base rank, on herself: Insect Form at rank 3 → the battle form by itself (*Spell Effect: Insect Form (Ant)*). | ✅ |
| WSP-10b | "When you Cast this Spell, choose a listed battle form" | when:cast · check:caster-choice · effect:form | The cast asks for ant, beetle, centipede, mantis, scorpion or spider | pf2e's ChoiceSet of six (`insect-form:<form>`), asked as the effect arrives; VS-72a's `choice` (`content/vanilla/animal-form.json`) is the precedent | Cloud, world pf, ZZ Witch L9 (AC 21, land 25, Medium) casting from her familiar's prepared entry at the base rank, on herself: Insect Form asked for a form as it was cast (answered Ant). | ✅ |
| WSP-10c | "You can decide the specific type of animal (such as a ladybug or scarab for beetle), but this has no effect on the form's Size or statistics" | — | Nothing to automate: the insect's kind is description only | — |  | — |
| WSP-10d | "While in this form, you gain the animal trait" | effect:form · effect:trait-gained | The animal trait | pf2e's BattleForm `traits: [animal]` |  | ☐ |
| WSP-10e | "You can Dismiss this spell" | ending:dismiss | The caster holds a Dismiss action that ends the form | nothing — pf2e lets the owner delete the effect |  | ☐ |
| WSP-10f | "AC = 18 + your level" | effect:form | AC 18 + level, unless the caster's own is higher | pf2e's BattleForm `armorClass.modifier: 18 + @actor.level` | Cloud, world pf, ZZ Witch L9 (AC 21, land 25, Medium) casting from her familiar's prepared entry at the base rank, on herself: Insect Form → AC 27 (18 + 9). | ✅ |
| WSP-10g | "Ignore your armor's check penalty and Speed reduction" | effect:form · effect:speed | Worn armor's check and Speed penalties are gone | pf2e's BattleForm defaults — the rule does not set `ignoreCheckPenalty`/`ignoreSpeedReduction` as Pest Form's does |  | ☐ |
| WSP-10h | "10 temporary Hit Points" | effect:form · effect:temp-hp | 10 temporary Hit Points | pf2e's BattleForm `tempHP: 10` | Cloud, world pf, ZZ Witch L9 (AC 21, land 25, Medium) casting from her familiar's prepared entry at the base rank, on herself: Insect Form at rank 3 → 10 temporary Hit Points. | ✅ |
| WSP-10i | "Low-light vision" | effect:form · effect:sense | Low-light vision | pf2e's BattleForm `senses.lowLightVision` |  | ☐ |
| WSP-10j | "One or more attacks specific to the battle form you choose, which are the only attacks you can Strike with" | effect:form · effect:strikes-granted | The form's attacks replace every other Strike | pf2e's BattleForm `strikes` |  | ☐ |
| WSP-10k | "You're trained with them" | effect:strikes-granted | The form's attacks count as trained | pf2e's BattleForm sets the modifier outright |  | ☐ |
| WSP-10l | "Your attack modifier is +13, and your damage bonus is +2" | effect:form · effect:strikes-granted | +13 to hit and +2 damage | pf2e's BattleForm bracket from 3 |  | ☐ |
| WSP-10m | "These attacks are Strength based (for the purpose of the Enfeebled condition)" | effect:strikes-granted | Enfeebled lowers the form's attack and damage | pf2e's BattleForm `ability: str` |  | ☐ |
| WSP-10n | "If your unarmed attack modifier is higher, you can use it instead" | effect:strikes-granted | The caster's own unarmed modifier is used when higher | pf2e's BattleForm (VS-72h, the same on Animal Form) |  | ☐ |
| WSP-10o | "Athletics modifier of +13, unless your own is higher" | effect:form | Athletics +13, or the caster's own | pf2e's BattleForm `skills.athletics: 13` |  | ☐ |
| WSP-10p | "Ant Speed 30 feet, climb Speed 30 feet; Melee 1 mandibles, Damage 2d6 bludgeoning" | effect:form · effect:speed · effect:strikes-granted | Ant: Speed 30, climb 30, mandibles 2d6 bludgeoning | pf2e's BattleForm predicated `insect-form:ant` | Cloud, world pf, ZZ Witch L9 (AC 21, land 25, Medium) casting from her familiar's prepared entry at the base rank, on herself: Insect Form (Ant) → land 30 and climb 30. | ✅ |
| WSP-10q | "Beetle Speed 25 feet; Melee 1 mandibles, Damage 2d10 bludgeoning" | effect:form · effect:speed · effect:strikes-granted | Beetle: Speed 25, mandibles 2d10 bludgeoning | pf2e's BattleForm predicated `insect-form:beetle` |  | ☐ |
| WSP-10r | "Centipede Speed 25 feet, climb Speed 25 feet; darkvision; Melee 1 mandibles, Damage 1d8 piercing plus 1d4 persistent poison" | effect:form · effect:speed · effect:sense · effect:strikes-granted · effect:persistent | Centipede: Speed 25, climb 25, darkvision, mandibles 1d8 piercing and 1d4 persistent poison | pf2e's BattleForm predicated `insect-form:centipede`; DamageDice persistent poison |  | ☐ |
| WSP-10s | "Mantis Speed 40 feet; imprecise scent 30 feet; Melee 1 foreleg, Damage 2d8 piercing" | effect:form · effect:speed · effect:sense · effect:strikes-granted | Mantis: Speed 40, imprecise scent 30, foreleg 2d8 piercing | pf2e's BattleForm predicated `insect-form:mantis` |  | ☐ |
| WSP-10t | "Scorpion Speed 40 feet; darkvision, imprecise tremorsense 60 feet; Melee 1 stinger, Damage 1d8 piercing plus 1d4 persistent poison; Melee 1 pincer (agile), Damage 1d6 bludgeoning" | effect:form · effect:speed · effect:sense · effect:strikes-granted · effect:persistent | Scorpion: Speed 40, darkvision, imprecise tremorsense 60, stinger 1d8 piercing and 1d4 persistent poison, an agile pincer 1d6 bludgeoning | pf2e's BattleForm predicated `insect-form:scorpion`; DamageDice persistent poison |  | ☐ |
| WSP-10u | "Spider Speed 25 feet, climb Speed 25 feet; darkvision; Melee 1 fangs, Damage 1d6 piercing plus 1d4 persistent poison" | effect:form · effect:speed · effect:sense · effect:strikes-granted · effect:persistent | Spider: Speed 25, climb 25, darkvision, fangs 1d6 piercing and 1d4 persistent poison | pf2e's BattleForm predicated `insect-form:spider`; DamageDice persistent poison |  | ☐ |
| WSP-10v | "Ranged 1 web (range increment 20 feet), Damage Immobilizes the target for 1 round or until it Escapes" | effect:strikes-granted · effect:hold/condition · ending:duration | A web Strike, range increment 20; a hit immobilizes the target for 1 round, ended early by an Escape | pf2e's web strike deals no damage and carries only a Note; nothing immobilizes |  | ☐ |
| WSP-10w | "Heightened (4th) Your battle form is Large, and your attacks have 10-foot reach" | scaling:from-rank · effect:form · effect:size | Rank 4: Large, 10-ft reach | pf2e's BattleForm bracket from 4: `lg`, `reach-10` |  | ☐ |
| WSP-10x | "You instead gain 15 temporary HP, attack modifier +16, damage bonus +6, and Athletics +16" | scaling:from-rank · effect:form · effect:temp-hp | Rank 4: 15 temporary HP, +16 to hit, +6 damage, Athletics +16 | pf2e's BattleForm bracket from 4 |  | ☐ |
| WSP-10y | "Heightened (5th) Your battle form is Huge, and your attacks have 15-foot reach" | scaling:from-rank · effect:form · effect:size | Rank 5: Huge, 15-ft reach | pf2e's BattleForm bracket from 5: `huge`, `reach-15` |  | ☐ |
| WSP-10z | "You instead gain 20 temporary HP, attack modifier +18, damage bonus +2 and double damage dice (including persistent damage), and Athletics +20" | scaling:from-rank · effect:form · effect:temp-hp · effect:persistent | Rank 5: 20 temporary HP, +18 to hit, +2 damage, every damage die doubled (2d4 persistent poison), Athletics +20 | pf2e's BattleForm bracket from 5 (`dice` doubled per form); persistent `ternary(gte(@item.level, 5), 2, 1)` d4 |  | ☐ |

### WSP-11 Mad Monkeys

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-11a | "Magical monkey spirits fill the area as they pile and climb on top of one another" | when:cast · reach:area/burst · area:lingering · ending:sustained | A 5-ft burst placed within 30 ft stays on the board as an area for as long as it is Sustained, up to 1 minute | nothing — pf2e's area `burst 5`, duration sustained 1 minute; no entry |  | ☐ |
| WSP-11b | "Because the monkeys are magical spirits, they can't be attacked or hurt" | — | The monkeys are an area, not a creature: nothing can target or damage them | nothing needed — a Region has no AC or Hit Points |  | ☐ |
| WSP-11c | "Casting Calm or a similar effect over the monkeys makes them docile, causing them to cease making mischief for the duration of mad monkeys" | when:spell-received · effect:suppress | A *calm* whose area covers the monkeys stops their mischief for the rest of the spell: no further saves or Steals | nothing |  | ☐ |
| WSP-11d | "Choose the kind of mischief your monkeys make when you Cast the Spell" | check:caster-choice | The cast asks Flagrant Burglary, Raucous Din or Tumultuous Gymnastics, and the area keeps the answer | nothing |  | ☐ |
| WSP-11e | "They produce the effect listed for that mischief when you Cast the Spell and the first time each round when you Sustain the Spell" | when:cast · when:sustain · economy:once-per-round | The mischief fires at the cast and at the first Sustain each round; a second Sustain in the round fires nothing | nothing — the module's `lingering.sustain` repeats an area's effect on Sustain (VS-41) |  | ☐ |
| WSP-11f | "The first time each round when you Sustain the Spell, you can move the area of the monkeys by 5 feet" | when:sustain · area:moved-on-sustain · economy:once-per-round | The first Sustain each round may move the burst 5 ft, and no farther | nothing — VS-41b's `chooseFlight` moves a lingering square on Sustain (`scripts/targeting/lingering.mjs`) |  | ☐ |
| WSP-11g | "Flagrant Burglary The monkeys try to Steal any one item from one creature in the area" | check:caster-choice · check:skill · effect:disarm | Burglary asks which creature in the area and which of its items, then rolls the Steal | nothing |  | ☐ |
| WSP-11h | "Use your spell DC - 10 as the monkeys' Thievery modifier" | check:skill | The Steal rolls d20 + (the caster's spell DC − 10) against the victim's Perception DC; on a success the item leaves the victim | nothing |  | ☐ |
| WSP-11i | "Their attempt relies more on distraction than subtlety, so the victim knows what item the monkeys were trying to take and whether it was taken" | effect:info | The victim's owner is told the item and whether it was taken | nothing |  | ☐ |
| WSP-11j | "Getting a stolen item from the monkeys-even for the caster-requires Stealing it from them or Disarming them, using your spell DC" | check:maneuver · effect:disarm | The stolen items are held by the spell; a Steal or Disarm against the caster's spell DC takes one back, and nothing else does | nothing |  | ☐ |
| WSP-11k | "When the spell ends, any stolen items fall to the ground in any square of the spell's area you choose" | check:caster-choice · effect:object-moved | As the spell ends the caster picks a square of the area, and the stolen items are dropped there | nothing |  | ☐ |
| WSP-11l | "Raucous Din The monkeys screech loudly, potentially deafening creatures in the spell's area" | check:caster-choice | Choosing Din makes the cast and each round's first Sustain ask the Fortitude save below | nothing |  | ☐ |
| WSP-11m | "Each creature in the spell's area must attempt a Fortitude save" | reach:area/burst · check:save | Each creature in the area rolls Fortitude against the caster's spell DC | nothing |  | ☐ |
| WSP-11n | "Critical Success The creature is unaffected and is temporarily immune for 10 minutes" | check:save · ending:immunity-after | Nothing, and the creature is skipped by the Din for 10 minutes | nothing |  | ☐ |
| WSP-11o | "Success The creature is unaffected" | check:save | Nothing | nothing |  | ☐ |
| WSP-11p | "Failure The creature is Deafened for 1 round" | check:save · effect:condition · ending:duration | Deafened for 1 round | nothing |  | ☐ |
| WSP-11q | "Critical Failure The creature is Deafened for 1 minute" | check:save · effect:condition · ending:duration | Deafened for 1 minute | nothing |  | ☐ |
| WSP-11r | "Tumultuous Gymnastics The monkeys jump and climb all over creatures in the spell's area, interfering with complex movements" | check:caster-choice | Choosing Gymnastics makes the cast and each round's first Sustain ask the Reflex save below | nothing |  | ☐ |
| WSP-11s | "Each creature in the spell's area must attempt a Reflex save" | reach:area/burst · check:save | Each creature in the area rolls Reflex against the caster's spell DC | nothing |  | ☐ |
| WSP-11t | "Critical Success The creature is unaffected and is temporarily immune for 10 minutes" | check:save · ending:immunity-after | Nothing, and the creature is skipped by the Gymnastics for 10 minutes | nothing |  | ☐ |
| WSP-11u | "Success The creature is unaffected" | check:save | Nothing | nothing |  | ☐ |
| WSP-11v | "Failure For 1 round, the creature must succeed at a flat whenever it attempts a manipulate action" | check:save · check:flat-check · ending:duration | For 1 round each manipulate action the creature attempts rolls a flat check first (pf2e's text drops the DC; confirm it against the book) | nothing |  | ☐ |
| WSP-11w | "If it fails this check, the creature loses that action" | check:flat-check · effect:disrupt | A failed flat check refuses the manipulate action and its actions are spent | nothing |  | ☐ |
| WSP-11x | "Critical Failure As failure, but the monkeys cling to the creature tenaciously, and the effect lasts until the spell ends, even if the creature leaves the spell's area" | check:save · check:flat-check · ending:with-area | The flat check holds until the spell ends, wherever the creature goes | nothing |  | ☐ |

### WSP-12 Mind of Menace

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-12a | "When the spell is complete, you gain the Fight with Fear reaction" | when:cast · reach:self · effect:feature-granted · economy:reaction · ending:duration | The 10-minute cast puts the effect on the caster by itself, with the Fight with Fear reaction, for 24 hours | pf2e's *Spell Effect: Mind of Menace*: GrantItem of *Fight with Fear* (`actionspf2e` `hi56uHG1aAb84Zzu`), 24 hours; dragged from the card, not applied by the cast |  | ☐ |
| WSP-12b | "This spell wards against those who attempt to subvert your mind and turns mental magic back on them" | when:spell-received · economy:reaction · check:save | Fight with Fear is offered when a mental effect is aimed at the caster, and its source then attempts the Will save the spell names (`defense: will`), with the reaction's own degrees | nothing — the reaction posts its text; pf2e 8.4.1's text index holds no copy of it to quote |  | ☐ |
| WSP-12c | "once you use the reaction, the spell ends" | ending:spent | Using Fight with Fear removes the effect and the reaction with it | nothing — pf2e leaves the effect and the reaction after a use |  | ☐ |
| WSP-12d | "You can have only one spell with the contingency trait, or one contingency spell, active at a time" | ending:replaces-previous | A caster never carries two contingency effects at once | nothing |  | ☐ |
| WSP-12e | "If you cast another spell with the contingency trait or contingency, the newer casting supersedes the older" | ending:replaces-previous | Casting a second contingency spell removes the first one's effect and its reaction | nothing |  | ☐ |

### WSP-13 Ring of Truth

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-13a | "You designate an area in which lies are revealed" | when:cast · reach:area/burst · area:lingering · ending:duration | A 20-ft burst placed within 30 ft stays on the board as an area for 10 minutes | nothing — pf2e's area `burst 20`, range `30 feet`; no entry |  | ☐ |
| WSP-13b | "Creatures in the area also take a –2 status penalty to Deception checks" | when:while-inside · effect:penalty · ending:leaves-area | A creature inside takes −2 status to Deception, gone when it leaves | nothing |  | ☐ |
| WSP-13c | "Each time a creature in the area speaks a true statement, the soft ring of a bell sounds in the area" | effect:gm-note | The GM is whispered, for each creature in the area, how its bell behaves (its saved result), to ring as it speaks | nothing |  | ☐ |
| WSP-13d | "Creatures are aware of the magic; therefore, they can avoid answering questions to which they would normally respond with a lie, or they can be evasive as long as they remain within the boundaries of the truth" | — | Nothing to automate: what a creature chooses to say is roleplay | — |  | — |
| WSP-13e | "If a creature is in the area when the spell is cast or later enters the area, that creature attempts a Will save" | when:cast · when:on-entering · check:save | Every creature in the area at the cast, and each that enters later, rolls Will against the caster's spell DC | nothing |  | ☐ |
| WSP-13f | "It uses the results of this initial save if it leaves and reenters the area" | check:result-kept | Leaving and coming back asks no new save; the first result stands | nothing — VS-46c's `repelled` keeps a result per creature, per casting |  | ☐ |
| WSP-13g | "Critical Success The target is so convincing that the bell rings even if they lie" | check:save · effect:gm-note | The GM is told this creature's bell rings even on a lie | nothing |  | ☐ |
| WSP-13h | "Success If the target lies and succeeds at their Deception check against all targets, the bell still rings" | check:save · effect:gm-note | The GM is told this creature's bell rings on a lie its Deception carries against everyone | nothing |  | ☐ |
| WSP-13i | "Failure The bell accurately sees through their deception and will never ring if they lie" | check:save · effect:gm-note | The GM is told this creature's bell never rings on a lie | nothing |  | ☐ |

### WSP-14 Wall of Wind

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-14a | "The wall of swirling winds is 5 feet thick, 60 feet long, and 30 feet high" | when:cast · area:placed-only · area:lingering · area:wall · ending:duration | A wall of squares up to 60 ft long, 30 ft high, placed within 120 ft, stands for 1 minute | no entry; VS-48a (`wall-of-thorns`) lays a 5-ft-thick wall of squares (`lingering.barrier`, kind `squares`) |  | ☐ |
| WSP-14b | "The wall stands vertically, but you can shape its path" | area:wall | The path may bend | nothing — VS-48's wall is a straight line; VS-47b's border wall bends |  | ☐ |
| WSP-14c | "Though the wall of wind distorts the air, it does not hamper sight" | area:wall | The wall blocks no sight and grants no concealment | nothing |  | ☐ |
| WSP-14d | "Ammunition from physical ranged attacks-such as arrows, bolts, sling bullets, and other objects of similar size-can't pass through the wall" | area:wall · effect:blocks-passage | A ranged Strike with ammunition whose line crosses the wall is refused with a reason | nothing — VS-48c's check-pipeline stage `cover from a wall of squares` (`crossesAny`) already tells an attack across a wall |  | ☐ |
| WSP-14e | "Attacks with bigger ranged weapons, such as javelins, take a -2 circumstance penalty to their attack rolls if their paths pass through the wall" | area:wall · effect:penalty | A thrown-weapon Strike across the wall takes −2 circumstance | nothing — `crossesAny`, as WSP-14d |  | ☐ |
| WSP-14f | "Massive ranged weapons and spell effects that don't create physical objects pass through the wall with no penalty" | area:wall | A spell attack or a massive weapon across the wall takes no penalty | nothing |  | ☐ |
| WSP-14g | "The wall is difficult terrain to creatures attempting to move overland through it" | area:wall · effect:terrain | Its squares cost double to walk | nothing — VS-48d's `difficultTerrain: 2` on each section's Region |  | ☐ |
| WSP-14h | "Gases, including creatures in Vapor Form, can't pass through the wall" | reach:filtered · effect:blocks-passage | A creature in Vapor Form moving into the wall is stopped at its edge | nothing |  | ☐ |
| WSP-14i | "A creature that attempts to fly through the wall using a move action must attempt a Fortitude save" | when:on-moving · reach:filtered · check:save | A flying creature's move into the wall rolls Fortitude against the caster's spell DC before it goes on | nothing |  | ☐ |
| WSP-14j | "Critical Success The creature can move through the wall normally this turn" | check:save | It flies through freely for the rest of the turn | nothing |  | ☐ |
| WSP-14k | "Success The flying creature can move through the wall this turn, but the wall is difficult terrain" | check:save · effect:terrain | It flies through, the wall's squares costing double | nothing |  | ☐ |
| WSP-14l | "Failure The wall stops the movement of the flying creature, and any remaining movement from its current action is wasted" | check:save · effect:blocks-passage | Its move ends at the wall's edge and the rest of the action is lost | nothing |  | ☐ |
| WSP-14m | "Critical Failure As failure, and the creature is pushed 10 feet away from the wall" | check:save · effect:blocks-passage · effect:forced-move/push | Stopped, then pushed 10 ft away from the wall | nothing |  | ☐ |

### WSP-15 Subconscious Suggestion

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-15a | "You implant a subconscious suggestion deep within the target's mind for them to follow when a trigger you specify occurs. You suggest a course of action to the target" | when:cast · reach:single · effect:gm-note | One creature within 30 ft is the target; the cast asks the caster for the trigger and the course of action, and the GM is whispered both | nothing — pf2e's target `1 creature`, range `30 feet`; no entry |  | ☐ |
| WSP-15b | "Your directive must be phrased in such a way as to seem like a logical course of action to the target, and it can't be self-destructive or obviously against the target's self-interest" | — | Nothing to automate: whether a directive is logical is the GM's ruling | — |  | — |
| WSP-15c | "The target must attempt a Will save" | check:save | The target rolls Will from the card's target row against the caster's spell DC | pf2e's `defense.save.statistic: will` | Cloud, world pf, ZZ Witch L9 casting from her familiar's prepared entry at a level-8 training dummy (+12 Will), the save from the card's target row with the d20 forced to 20/16/6/1: Subconscious Suggestion at rank 5: Will from the card against DC 24. | ✅ |
| WSP-15d | "Critical Success The target is unaffected and knows you tried to control it" | check:save · effect:info | Nothing lands, and the target's owner is told it was a spell | nothing | Cloud, world pf, ZZ Witch L9 casting from her familiar's prepared entry at a level-8 training dummy (+12 Will), the save from the card's target row with the d20 forced to 20/16/6/1: critical success: nothing on the target, and a note posted that it knows it was a spell. | ✅ |
| WSP-15e | "Success The target is unaffected and thinks you were talking to them normally, not casting a spell on them" | check:save | Nothing lands, and the target's owner is told nothing of a spell | nothing | Cloud, world pf, ZZ Witch L9 casting from her familiar's prepared entry at a level-8 training dummy (+12 Will), the save from the card's target row with the d20 forced to 20/16/6/1: success: nothing on the target and no note. | ✅ |
| WSP-15f | "Failure The suggestion remains in the target's subconscious until the next time you prepare" | check:save · ending:preparations | The target carries the suggestion (trigger and course visible to the GM) until the caster's next daily preparations | nothing |  | ☐ |
| WSP-15g | "If the trigger occurs before then, the target immediately follows your suggestion" | effect:gm-note | The GM can mark the trigger as come, which starts the suggestion (WSP-15h) | nothing |  | ☐ |
| WSP-15h | "The effect has a duration of 1 minute, or until the target has completed a finite suggestion or the suggestion becomes self-destructive or has other obvious negative effects" | ending:duration | Once triggered, the suggestion lasts 1 minute, and the GM can end it early | nothing |  | ☐ |
| WSP-15i | "Critical Failure As failure, but the duration is 1 hour" | check:save · ending:duration | As a failure, but once triggered it lasts 1 hour | nothing |  | ☐ |
| WSP-15j | "Heightened (9th) You can target up to 10 creatures" | scaling:from-rank · scaling:targets-per-rank · reach:up-to-n | Rank 9: up to ten targets, each saving on its own; an eleventh is refused | pf2e's fixed heightening sets the target text `up to 10 creatures` at 9; nothing counts |  | ☐ |
| WSP-15k | "any creature of more than twice the spell's rank treats the result of their check to prevent being incapacitated by the spell as one degree of success better" | reach:filtered · check:degree-shift | A target above level 10 (twice rank 5) has its Will save raised one degree | pf2e's own incapacitation adjustment (the spell carries `incapacitation`) | Cloud, world pf, ZZ Witch L9 casting from her familiar's prepared entry at a level-8 training dummy (+12 Will), the save from the card's target row with the d20 forced to 20/16/6/1: rank 5, the dummy level 8 (≤ 10): a 6 stayed a failure, not raised. Control: Déjà Vu at rank 2 raised the same 6. | ✅ |

### WSP-16 Field of Life

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-16a | "A field of life energy fills the area, exuding warmth and rejuvenating those within" | when:cast · reach:area/burst · area:placed-only · area:lingering · ending:sustained | A 20-ft burst placed within 30 ft stays on the board while it is Sustained, up to 1 minute; nobody is healed or hurt at the cast | nothing — pf2e's area `burst 20`, duration sustained 1 minute; no entry |  | ☐ |
| WSP-16b | "Each living creature that starts its turn in the area regains 1d8 Hit Points" | when:turn-start · reach:filtered · effect:heal | A living creature starting its turn inside regains 1d8; a construct does not | nothing — pf2e's card rolls the `1d8` vitality once; VS-10's `lingering.events: tokenTurnStart` is the precedent |  | ☐ |
| WSP-16c | "and any undead creature that starts its turn in the area takes 1d8 vitality damage" | when:turn-start · reach:filtered · effect:damage | An undead starting its turn inside takes 1d8 vitality | nothing |  | ☐ |
| WSP-16d | "Heightened (8th) The healing and damage increase to 1d10" | scaling:from-rank · effect:heal · effect:damage | Rank 8: 1d10 each way | pf2e's fixed heightening, 8: `1d10` |  | ☐ |
| WSP-16e | "Heightened (9th) The healing and damage increase to 1d12" | scaling:from-rank · effect:heal · effect:damage | Rank 9: 1d12 each way | pf2e's fixed heightening, 9: `1d12` |  | ☐ |

### WSP-17 Raise Dead

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WSP-17a | "You attempt to call forth the dead creature's soul, requiring the creature's body to be present and relatively intact" | when:cast · reach:filtered · economy:requires | The 10-minute cast targets one dead creature within 10 ft, its body on the board, of level 13 or lower; a living or higher-level one is refused | nothing — pf2e's target text `1 dead creature of 13th level or lower`, range `10 feet` |  | ☐ |
| WSP-17b | "The creature must have died within the past 3 days" | economy:requires · reach:filtered | A creature dead longer than 3 days of world time is refused | nothing — nothing records when a creature died |  | ☐ |
| WSP-17c | "If Pharasma has decided that the creature's time has come (at the GM's discretion), or if the creature doesn't wish to return to life, this spell automatically fails" | effect:gm-note | The GM, and the dead creature's owner, are asked before it resolves; either refusing fails the spell | nothing |  | ☐ |
| WSP-17d | "but the cost isn't consumed in the casting" | economy:material-cost | Gemstones worth the target's level (minimum 1) × 200 gp are needed to cast, and spent only when it succeeds | nothing — pf2e's `cost` is text |  | ☐ |
| WSP-17e | "If the spell is successful, the creature returns to life with 1 Hit Point" | effect:revive | The creature is no longer dead: the dead mark and dying are gone, and it has 1 Hit Point | nothing |  | ☐ |
| WSP-17f | "no spells prepared or spell slots available, no points in any pools or any other daily resources" | effect:revive | Its spell slots, prepared spells, Focus Points and other daily resources are all empty until its next daily preparations | nothing |  | ☐ |
| WSP-17g | "and still with any long-term debilitations of the old body" | effect:revive | Afflictions and long-term conditions it died with are kept | nothing |  | ☐ |
| WSP-17h | "The time spent in the Boneyard leaves the target temporarily debilitated, making it Clumsy 2, Drained 2, and Enfeebled 2 for 1 week" | effect:condition · ending:duration | Clumsy 2, drained 2 and enfeebled 2, for 1 week of world time | nothing |  | ☐ |
| WSP-17i | "these conditions can't be removed or reduced by any means until the week has passed" | effect:condition-floor | The three conditions can't be lowered or removed before the week ends | nothing — the condition floor (`scripts/riders/condition-floor.mjs`, VS-115d) holds a condition at a value |  | ☐ |
| WSP-17j | "The creature is also permanently changed by its time in the afterlife, such as a slight personality shift, a streak of white in the hair, or a strange new birthmark" | — | Nothing to automate: the change is roleplay | — |  | — |
| WSP-17k | "Heightened (7th) The maximum level of the target increases to 15" | scaling:from-rank · scaling:level-cap | Rank 7: level 15 or lower | nothing |  | ☐ |
| WSP-17l | "The cost increases to the target's level (minimum 1) × 400 gp" | scaling:from-rank · economy:material-cost | Rank 7: level × 400 gp | nothing |  | ☐ |
| WSP-17m | "Heightened (8th) The maximum level of the target increases to 17" | scaling:from-rank · scaling:level-cap | Rank 8: level 17 or lower | nothing |  | ☐ |
| WSP-17n | "The cost increases to the target's level (minimum 1) × 800 gp" | scaling:from-rank · economy:material-cost | Rank 8: level × 800 gp | nothing |  | ☐ |
| WSP-17o | "Heightened (9th) The maximum level of the target increases to 19" | scaling:from-rank · scaling:level-cap | Rank 9: level 19 or lower | nothing |  | ☐ |
| WSP-17p | "The cost increases to the target's level (minimum 1) × 1,600 gp" | scaling:from-rank · economy:material-cost | Rank 9: level × 1,600 gp | nothing |  | ☐ |
| WSP-17q | "Heightened (10th) The maximum level of the target increases to 21" | scaling:from-rank · scaling:level-cap | Rank 10: level 21 or lower | nothing |  | ☐ |
| WSP-17r | "The cost increases to the target's level (minimum 1) × 3,200 gp" | scaling:from-rank · economy:material-cost | Rank 10: level × 3,200 gp | nothing |  | ☐ |
