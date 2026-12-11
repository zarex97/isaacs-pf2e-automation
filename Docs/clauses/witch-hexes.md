# Clauses — Witch: hexes

*Every hex — the hex cantrips and the focus hexes a patron, a lesson or a feat grants — one spell each, ordered by rank then name, 39 items, broken into **clauses**. One hex a turn is the class tracker's (WIT); a hex already in a vanilla spell tracker cites its VS row. Every clause starts ☐.*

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
| ☐ | 90 |
| ✅ | 129 |
| ⚠️ | 3 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 31 |
| **Total** | **253** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| WHX-01 | `blood-ward` | Blood Ward (1st) | pf2e |
| WHX-02 | `buzzing-bites` | Buzzing Bites (1st) | pf2e |
| WHX-03 | `spell:cackle` | Cackle (1st) | pf2e |
| WHX-04 | `clinging-ice` | Clinging Ice (1st) | pf2e |
| WHX-05 | `discern-secrets` | Discern Secrets (1st) | pf2e |
| WHX-06 | `elemental-betrayal` | Elemental Betrayal (1st) | pf2e |
| WHX-07 | `evil-eye` | Evil Eye (1st) | pf2e |
| WHX-08 | `information-overload` | Information Overload (1st) | pf2e |
| WHX-09 | `life-boost` | Life Boost (1st) | pf2e |
| WHX-10 | `manifest-will` | Manifest Will (1st) | pf2e |
| WHX-11 | `murmuration` | Murmuration (1st) | pf2e |
| WHX-12 | `needle-of-vengeance` | Needle of Vengeance (1st) | pf2e |
| WHX-13 | `nudge-fate` | Nudge Fate (1st) | pf2e |
| WHX-14 | `pact-broker` | Pact Broker (1st) | pf2e |
| WHX-15 | `patrons-puppet` | Patron's Puppet (1st) | pf2e |
| WHX-16 | `phase-familiar` | Phase Familiar (1st) | pf2e |
| WHX-17 | `scroungers-glee` | Scrounger's Glee (1st) | pf2e |
| WHX-18 | `share-vision` | Share Vision (1st) | pf2e |
| WHX-19 | `shroud-of-night` | Shroud of Night (1st) | pf2e |
| WHX-20 | `spirit-object` | Spirit Object (1st) | pf2e |
| WHX-21 | `sting-of-the-sea` | Sting of the Sea (1st) | pf2e |
| WHX-22 | `stoke-the-heart` | Stoke the Heart (1st) | pf2e |
| WHX-23 | `stumbling-curse` | Stumbling Curse (1st) | pf2e |
| WHX-24 | `trade-death-for-life` | Trade Death for Life (1st) | pf2e |
| WHX-25 | `veil-of-dreams` | Veil of Dreams (1st) | pf2e |
| WHX-26 | `wilding-word` | Wilding Word (1st) | pf2e |
| WHX-27 | `blood-in-the-water` | Blood in the Water (3rd) | pf2e |
| WHX-28 | `censure-falsehoods` | Censure Falsehoods (3rd) | pf2e |
| WHX-29 | `deceivers-cloak` | Deceiver's Cloak (3rd) | pf2e |
| WHX-30 | `malicious-shadow` | Malicious Shadow (3rd) | pf2e |
| WHX-31 | `mycological-malady` | Mycological Malady (3rd) | pf2e |
| WHX-32 | `personal-blizzard` | Personal Blizzard (3rd) | pf2e |
| WHX-33 | `return-the-favor` | Return the Favor (3rd) | pf2e |
| WHX-34 | `sheltering-wings` | Sheltering Wings (3rd) | pf2e |
| WHX-35 | `unravel-knowledge` | Unravel Knowledge (3rd) | pf2e |
| WHX-36 | `curse-of-death` | Curse of Death (5th) | pf2e |
| WHX-37 | `glacial-heart` | Glacial Heart (5th) | pf2e |
| WHX-38 | `over-the-coals` | Over the Coals (5th) | pf2e |
| WHX-39 | `restorative-moment` | Restorative Moment (5th) | pf2e |

### WHX-01 Blood Ward

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-01a | "Your patron's aegis descends to shield a target from harm." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; the ward lasts while the witch Sustains it, up to 1 minute, and ends at the first turn it is not Sustained | pf2e: 30 feet, 1 creature, sustained 1 minute; *Spell Effect: Blood Ward* is dragged from the card by hand and lasts its minute either way; nothing ends it unsustained — a `sustainedBy` effect with its granted Sustain (`riders/sustain.mjs`, VS-21) is the precedent; no table entry | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: Blood Ward at ZZ Witch L1 → its ward effect on L1 and *Sustain Blood Ward* on the caster; Focus 3 → 2. | ✅ |
| WHX-01b | "Designate one of the following creature traits: aberration, animal, beast, celestial, construct, dragon, elemental, fey, fiend, fungus, monitor, ooze, plant, or undead." | check:caster-choice | The caster picks one of the fourteen traits as the hex is cast, and the target's ward carries that answer | pf2e's effect asks its `ChoiceSet` (the fourteen traits) of whoever the effect is dropped on, after the cast | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: the trait was asked as it was cast (answered Aberration) and the ward is *Spell Effect: Blood Ward (Aberration)*. Control: L1's AC and saves unchanged against everyone else (13, 3/3/5). | ✅ |
| WHX-01c | "The target gains a +1 status bonus to its saving throws and AC against creatures with that trait." | effect:bonus · reach:filtered | The target's AC and saves are +1 status against a creature with the chosen trait; against one without it, +0 | pf2e's `FlatModifier` +1 status on `ac` and `saving-throw`, predicated `origin:trait:<choice>` | Cloud, world pf, ZZ Witch L1 (hexes at rank 1) cast Blood Ward on herself, choosing undead: pf2e's Spell Effect: Blood Ward (Undead) L1 by itself. A Ghoul Soldier's (undead) Strike at her was rolled against AC 11 before and 12 after (+1); D2's (humanoid) 13 before and 13 after (control). The ghoul's lower baseline is flanking with the dummy, the same both times | ✅ |
| WHX-01d | "Heightened (5th) The status bonus increases to +2." | scaling:from-rank · effect:bonus | Rank 5: +2 | pf2e's value `ternary(gte(@item.level,5),2,1)` | ZZ Witch L9 (hexes at rank 5), the same drive: the Ghoul Soldier's Strike against AC 19 before and 21 after (+2); D2's 21 and 21 (control); the effect at level 5 | ✅ |

### WHX-02 Buzzing Bites

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-02a | "You evoke buzzing and crawling insects to climb onto a foe's body and bite, dealing 1d4 piercing damage and potentially sickening the foe, depending on its Fortitude save." | when:cast · reach:single · check:save · effect:damage · ending:sustained | One creature within 30 feet rolls Fortitude from the card against 1d4 piercing; the hex lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, Fortitude (not basic), 1d4 piercing on the card, sustained 1 minute; pf2e-assistant covers the spell (`data/coverage/pf2e-assistant.json`); no table entry | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: one target, its Fortitude from the card, damage landing by itself, and a *Sustain Buzzing Bites* action on the witch on a hit (`content/vanilla/buzzing-bites.json`). | ✅ |
| WHX-02b | "Once this spell ends, the target becomes temporarily immune for 1 minute." | ending:immunity-after | When the hex ends the target carries a 1-minute immunity, and a new Buzzing Bites at it does nothing | nothing — the immunity marker of VS-83d (guidance) is the precedent | Cloud, world pf, in an encounter (ZZ Witch L9, then the dummy): Buzzing Bites cast round 1 (failure); the round-1 turn end kept it; round 2 the witch's turn ended unsustained → the hex's effect gone and *immune to Buzzing Bites* on the dummy. Recast while immune: 0 damage, nothing new. Control: before the hex ended, the cast had landed (failure, effect on). | ✅ |
| WHX-02c | "Critical Success The target is unaffected." | check:save | Nothing | pf2e's card rolls the save from the target row | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: critical success (20): 0 damage, no condition. | ✅ |
| WHX-02d | "Success The target takes half damage." | check:save · effect:damage | Half the damage lands by itself | pf2e's card's half-damage button, by hand | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: success (16): 6 damage — half. | ✅ |
| WHX-02e | "Failure The target takes full damage." | check:save · effect:damage | The full damage lands by itself | pf2e's card's damage button, by hand | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: failure (6): 14 damage, full. | ✅ |
| WHX-02f | "Critical Failure The target takes double damage and is Sickened 1 by the crawling insects." | check:save · effect:damage · effect:condition | Double damage and sickened 1 | pf2e's card's ×2 button, by hand; the condition by hand | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: critical failure (1): 34 damage (doubled) and sickened 1; the control rows above gave no sickened. | ✅ |
| WHX-02g | "The sickened value can't be reduced below 1 while the spell is active." | effect:condition-floor · ending:sustained | While the hex is Sustained the sickened can't go below 1, whatever lowers it; once the hex ends it can | nothing — `floor` (`riders/condition-floor.mjs`) with `sight: false`, VS-88b (evil-eye), is the precedent | Cloud, world pf, ZZ Witch L9's Buzzing Bites on the dummy, its Fortitude a natural 1 (critical failure): sickened 1 and the Sustained effect. pf2e's decrease → held at 1; the condition deleted → back at 1 ("can't go below 1 while Buzzing Bites lasts"). The effect ended (immunity left in its place): the same decrease took sickened to 0 (control) (`floor` with `sight: false`) | ✅ |
| WHX-02h | "Heightened (+1) The damage increases by 1d4." | scaling:dice-per-rank · effect:damage | Cast at rank 3 (a 5th-level witch): 3d4 | pf2e's interval heightening (+1d4 a rank); a hex cantrip heightens to half level | Cloud, world pf, cast at the dummy, the damage roll's formula read off the card: ZZ Witch L1 (rank 1) 1d4 piercing; ZZ Witch L9 (rank 5) 1d4 + 4d4 = 5d4 — +1d4 a rank (`perStep`). | ✅ |

### WHX-03 Cackle

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-03a | "With a quick burst of laughter, you prolong a magical effect you created." | when:sustain · reach:self | Cackle offers only the sustained spells this witch cast that are still running and not yet Sustained this turn; with none, it is refused with a reason | nothing — pf2e's Cackle is a free-action spell with no rule elements | Cloud, world pf, ZZ Witch Clone (The Resentment, Cackle feat) in an encounter with a training dummy: round 3 with no running sustained spell, Cackle was refused ("has no spell that can be Sustained now"), no card. Control: round 2 with Evil Eye running, it was let through. | ✅ |
| WHX-03b | "You Sustain a spell." | when:sustain · economy:action-cost | Casting Cackle (free action, 1 Focus Point) Sustains the chosen spell as the Sustain action would: it does not lapse at the turn's end, its own Sustain effect (a repeat, a growth) happens, and that spell's Sustain this turn is spent | nothing — the decided sustain-another key does not exist; `riders/sustain.mjs` (`canSustain`, `Sustain.apply`) is what it would run | Cloud, world pf, ZZ Witch Clone (The Resentment, Cackle feat) in an encounter with a training dummy: Evil Eye cast round 1 (the dummy failed: sickened 1, *Sustain Evil Eye* on the witch, castRound 1); round 2 Cackle → "Sustain Evil Eye: Sustained this round.", lastRound 2, Focus 2 → 1 (`riders/sustain-another.mjs`). Control: round 1, the round Evil Eye was cast, nothing was Sustained. | ✅ |

### WHX-04 Clinging Ice

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-04a | "Freezing sleet and heavy snowfall collect on the target's feet and legs, dealing 1d4 cold damage and other effects depending on its Reflex save." | when:cast · reach:single · check:save · effect:damage · ending:sustained | One creature within 30 feet rolls Reflex from the card against 1d4 cold; the hex lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, Reflex (not basic), 1d4 cold, sustained 1 minute; no table entry | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: one target, Reflex from the card, cold damage by itself, *Sustain Clinging Ice* on a failure. | ✅ |
| WHX-04b | "Critical Success The target is unaffected." | check:save | Nothing | pf2e's card rolls the save from the target row | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: critical success: 0 damage, Speed 25. | ✅ |
| WHX-04c | "Success The target takes half damage." | check:save · effect:damage | Half the damage lands by itself | pf2e's card's half-damage button, by hand | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: success: 5 damage, Speed 25 (no penalty). | ✅ |
| WHX-04d | "Failure The target takes full damage, and takes a –5-foot circumstance penalty to its Speeds until the spell ends." | check:save · effect:damage · effect:speed · ending:sustained | Full damage, and −5 feet circumstance to every Speed until the hex ends | pf2e's card's damage button, by hand; pf2e's *Spell Effect: Clinging Ice* (a `ChoiceSet` failure −5 / critical failure −10, `FlatModifier` on `all-speeds`) dragged and answered by hand; nothing ends it unsustained — a `sustainedBy` effect with its granted Sustain (`riders/sustain.mjs`, VS-21) is the precedent | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: failure: 11 damage and Speed 25 → 20, an effect that lasts while Sustained. | ✅ |
| WHX-04e | "Critical Failure The target takes double damage and a –10-foot circumstance penalty to its Speeds until the spell ends." | check:save · effect:damage · effect:speed · ending:sustained | Double damage, and −10 feet circumstance to every Speed until the hex ends | pf2e's card's ×2 button, by hand; the same effect, answered critical failure by hand | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: critical failure: 22 damage and Speed 25 → 15. | ✅ |
| WHX-04f | "Heightened (+1) The damage increases by 1d4." | scaling:dice-per-rank · effect:damage | Rank 3: 3d4 | pf2e's interval heightening | Cloud, world pf, cast at the dummy, the damage roll's formula read off the card: L1 (rank 1) 1d4 cold; L9 (rank 5) 1d4 + 4d4 = 5d4. | ✅ |

### WHX-05 Discern Secrets

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-05a | "Your patron deigns to whisper a few secrets." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; the bonus lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, sustained 1 minute; no table entry | Cloud, world pf, ZZ Witch L9's Discern Secrets: refused at 35 feet, cast at 30 (the single-target sweep, WHX-09a); its effect landed with a Sustain Discern Secrets action on the witch, lasting 1 minute at most | ✅ |
| WHX-05b | "The target can Recall Knowledge, Seek, or Sense Motive as a free action." | economy:granted-action · economy:action-cost | The target is offered one Recall Knowledge, Seek or Sense Motive at no action, once, and pf2e's own action rolls | nothing — `skillActionVia` (`vanilla/skill-action-via.mjs`) is the precedent for offering a pf2e action | Same cast at ZZ Witch L1 and the dummy: each was asked "Which does … use, for free?" — Recall Knowledge, Seek, Sense Motive — and pf2e's own action rolled (L1 Seek, the dummy Sense Motive) (`use-action` with `actions`) | ✅ |
| WHX-05c | "The target gains a +1 status bonus to the statistic used for the roll (a skill or Perception), as long as you Sustain the spell." | effect:bonus · ending:sustained | +1 status to the skill or Perception that free action used, on every check with it, until the hex is not Sustained | pf2e's *Spell Effect: Discern Secrets* (+1 status on `perception` and `skill-check`, predicated on Seek, Recall Knowledge and Sense Motive) — those three actions only, not the statistic; nothing ends it unsustained — a `sustainedBy` effect with its granted Sustain (`riders/sustain.mjs`, VS-21) is the precedent | After it, each effect's +1 status sat on the statistic the action rolled — Perception for both; L1's next Perception check carried "discern secrets +1", her Arcana check none (control) (`use-action.boost`) | ✅ |
| WHX-05d | "The target is temporarily immune to discern secrets for 1 minute." | ending:immunity-after | A 1-minute immunity on the target; casting it again at the target does nothing | nothing | Each target got a 1-minute immunity effect; cast again at L1 → "temporarily immune to Discern Secrets", no second bonus or free action | ✅ |
| WHX-05e | "Heightened (5th) You can target two creatures instead of one." | scaling:targets-per-rank · reach:up-to-n | Rank 5: two targets, each offered its own free action and bonus | pf2e's fixed heightening to `2 creatures`; nothing applied to either | At rank 5 (L9) the one cast took two targets, L1 and the dummy, each asked for its own free action and given its own bonus (`atRank: { 5: { maxTargets: 2 } }`, which had read 1) | ✅ |

### WHX-06 Elemental Betrayal

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-06a | "Your patron uses its superior command of the elements, empowering them to undermine your foe." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, sustained 1 minute; nothing ends it unsustained — a `sustainedBy` effect with its granted Sustain (`riders/sustain.mjs`, VS-21) is the precedent; no table entry | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: Elemental Betrayal at the dummy → its effect and *Sustain Elemental Betrayal*. | ✅ |
| WHX-06b | "When you Cast this Spell, choose air, earth, metal, fire, water, or wood." | check:caster-choice | The caster picks one of the six at the cast | pf2e's *Spell Effect: Elemental Betrayal* asks its `ChoiceSet` of whoever it is dropped on | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: the element was asked at the cast (answered Air): *Spell Effect: Elemental Betrayal (Air)*. | ✅ |
| WHX-06c | "The target gains weakness 2 to that trait." | effect:weakness | Damage with the chosen trait deals 2 more to the target | pf2e's `Weakness` of the chosen type, `ceil(@item.level/2)+1` | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: the dummy gained weakness air; before the cast it had none. | ✅ |
| WHX-06d | "Heightened (+2) Increase the weakness by 1." | scaling:dice-per-rank · effect:weakness | Rank 3: weakness 3; rank 5: 4 | pf2e's formula | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: at rank 5 the weakness is 4 (air 4). | ✅ |

### WHX-07 Evil Eye

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-07a | "Your patron's resentment manifests in a baleful, envious gaze." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; the hex lasts while Sustained, up to 1 minute | VS-88 — `content/vanilla/evil-eye.json`: a Sustained effect (`sustained: true`, 1 minute) | Driven as VS-88a/b (`content/vanilla/evil-eye.json`): the cast at one creature put the Sustained evil eye effect on it, lasting while Sustained up to 1 minute; its sickened held at 1 while it lasted and fell once it ended (control) | ✅ |
| WHX-07b | "The target becomes Sickened 1 if it fails a Will save (or sickened 2 on a critical failure)" | check:save · effect:condition | Sickened 1 or 2 | VS-88a — `content/vanilla/evil-eye.json` | VS-88a | ✅ |
| WHX-07c | "This condition value can't be reduced below 1 while the spell is active and you can see the target" | effect:condition-floor · ending:sustained | Retching or anything else can't take it below 1 while the hex is Sustained and the witch can see the target | VS-88b — `floor` (`riders/condition-floor.mjs`) | VS-88b | ✅ |

### WHX-08 Information Overload

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-08a | "You call on Cobyslarni to open the target's mind to knowledge—too much knowledge." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; the stupefied lasts while the hex is Sustained, up to 1 minute, and goes with it | pf2e: 30 feet, 1 creature, Will, sustained 1 minute; no table entry | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: one target; on a failure stupefied 1 and *Sustain Information Overload* on the witch. | ✅ |
| WHX-08b | "The target's thoughts flood with irrelevant and confusing information, causing it to become Stupefied 1 if it fails a Will save (or Stupefied 2 on a critical failure)." | check:save · effect:condition | Failure: stupefied 1; critical failure: stupefied 2; success: nothing | pf2e's card rolls the save from the target row; the condition by hand, and nothing ends it with the hex | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: critical success and success: nothing; failure stupefied 1; critical failure stupefied 2. | ✅ |

### WHX-09 Life Boost

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-09a | "Life force from your patron floods into the target, ensuring they can continue doing your patron's will for just a little longer." | when:cast · reach:single · ending:duration | Cast at one creature within 30 feet; lasts 4 rounds | pf2e: 30 feet, 1 creature, 4 rounds; no table entry | Cloud, world pf, area targeting on: ZZ Witch L9's Life Boost at ZZ Witch L1 30 feet away → cast, pf2e's Spell Effect: Life Boost with 4 rounds (turn-start expiry); at 35 feet → refused, no card (control). Before `areaTargeting: { maxTargets: 1 }` was given to every single-target hex, the 35-foot cast went through — the same sweep then refused all 31 hexes 5 feet past their range (15, 30, 60 or 120) and cast each at it | ✅ |
| WHX-09b | "The target gains fast healing 2." | effect:fast-healing | At each of its turn starts for 4 rounds the target regains 2 Hit Points by itself | pf2e's *Spell Effect: Life Boost* (`FastHealing` `@item.level * 2`), dragged by hand; `lib/fast-healing.mjs` applies posted fast healing (VS-36) | Cloud, world pf, in an active encounter (caster then target): Life Boost cast at the target → *Spell Effect: Life Boost*; at the target's own turn start it regained Hit Points by itself (ZZ Witch L1 at rank 1: 2); before its turn, none. | ✅ |
| WHX-09c | "Heightened (+1) The fast healing increases by 2." | scaling:dice-per-rank · effect:fast-healing | Rank 3: fast healing 6 | pf2e's formula | Cloud, world pf, in an active encounter (caster then target): cast by ZZ Witch L1 at rank 1 → 2 healed at the target's turn start; by ZZ Witch L9 at rank 5 → 10 (2 + 2 for each of 4 ranks), pf2e's effect at the cast rank. | ✅ |

### WHX-10 Manifest Will

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-10a | "You unleash energy from the broken connection to your patron." | when:cast · reach:area/emanation · area:aura/pf2e · ending:sustained | A 10-foot emanation around the witch that moves with her, lasting while Sustained, up to 1 minute | pf2e: emanation 10 feet, sustained 1 minute; *Aura: Manifest Will* dragged from the card by hand; nothing ends it unsustained — a `sustainedBy` effect with its granted Sustain (`riders/sustain.mjs`, VS-21) is the precedent; no table entry |  | ☐ |
| WHX-10b | "You are Concealed from creatures beyond the edge of the emanation but can't use that concealment to Hide." | effect:concealment | A creature outside the emanation finds the witch concealed (its attacks roll the flat check); one inside does not; a Hide that rests on it is refused | nothing — `concealmentNoHide` (`vanilla/hiding.mjs`) is the precedent for the Hide half |  | ☐ |
| WHX-10c | "Any creature that begins its turn in the emanation is affected based on your patron's tradition." | when:turn-start · check:caster-choice | The manifestation is the patron's tradition, read off the witch's spellcasting, never asked | pf2e's aura `RollOption` suboptions, predicated `parent:spellcasting:tradition:*`; pf2e's `Aura` grants on contact, not at a turn start (live-verification §6) |  | ☐ |
| WHX-10d | "A creature that begins its turn in the emanation gains weakness 1 to spell damage for 1 round." | when:turn-start · effect:weakness · ending:duration | Arcane: each creature starting its turn inside has weakness 1 to spell damage for 1 round; one only passing through does not | pf2e's aura grants *Spell Effect: Manifest Will* on contact, its `ChoiceSet` by tradition |  | ☐ |
| WHX-10e | "A living or undead creature that begins its turn in the emanation gains 2 temporary Hit Points for 1 round." | when:turn-start · reach:filtered · effect:temp-hp · ending:duration | Divine: each living or undead creature starting its turn inside gains 2 temporary Hit Points for 1 round; a construct does not | pf2e's aura effect, on contact |  | ☐ |
| WHX-10f | "This effect has the spirit trait." | effect:trait-gained | The divine manifestation's effect carries the spirit trait | pf2e's effect item |  | ☐ |
| WHX-10g | "An allied creature that begins its turn in the emanation has Lesser Cover while inside the emanation, and for 1 round after it leaves." | when:turn-start · reach:allies · effect:cover · ending:leaves-area | Occult: an ally starting its turn inside has lesser cover while inside and for 1 round after leaving; an enemy does not | pf2e's aura effect, on contact |  | ☐ |
| WHX-10h | "A creature that begins its turn in the emanation has a –10-foot status penalty to all its Speeds for 1 round or until it Escapes." | when:turn-start · effect:speed · ending:duration · ending:action-save | Primal: each creature starting its turn inside has −10 feet status to all Speeds for 1 round, ended early by a successful Escape against the witch's spell DC | pf2e's aura effect, on contact; nothing ends it on an Escape |  | ☐ |
| WHX-10i | "This effect has the fungus, plant, and wood traits." | effect:trait-gained | The primal manifestation's effect carries the fungus, plant and wood traits | pf2e's effect item |  | ☐ |
| WHX-10j | "Heightened (+1) An arcane manifestation increases its weakness by 1 and a divine manifestation increases its temporary Hit Points by 2." | scaling:dice-per-rank · effect:weakness · effect:temp-hp | Rank 3: weakness 3 (arcane), 6 temporary Hit Points (divine) | pf2e's aura effect's formulas |  | ☐ |

### WHX-11 Murmuration

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-11a | "The target feels the brush of feathers against its skin and hears screeches in its ears, warning it to keep away from a creature you designate that's within 30 feet of you when you Cast this Spell (which can include yourself)." | when:cast · reach:single · check:caster-choice · ending:sustained | The caster designates a creature within 30 feet of herself (herself allowed) at the cast; the hex lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, Will, sustained 1 minute; no table entry |  | ☐ |
| WHX-11b | "Once per round, if the target moves closer to the designated creature, it must attempt a Will save or take (@item.rank)d4[piercing] or (@item.rank)d4[sonic] damage." | when:self-moves · economy:once-per-round · check:save · effect:damage | The first move each round that ends nearer the designated creature rolls the target's Will save by itself; a move away or level rolls nothing | nothing — pf2e's card offers the save at the cast only |  | ☐ |
| WHX-11c | "Critical Success The target is unaffected." | check:save | Nothing | nothing |  | ☐ |
| WHX-11d | "Success The target takes half damage." | check:save · effect:damage | Half the damage lands by itself | nothing |  | ☐ |
| WHX-11e | "Failure The target takes full damage." | check:save · effect:damage | The full damage lands by itself | nothing |  | ☐ |
| WHX-11f | "Critical Failure The target takes (@item.rank)d4[sonic],(@item.rank)d4[piercing] damage, and if it attempts an attack roll or hostile skill check this round, it takes a –2 status penalty to the roll." | check:save · effect:damage · effect:penalty · ending:duration | Both damages, and −2 status to its next attack roll or hostile skill check this round; a skill check that harms nobody is untouched | pf2e's *Spell Effect: Murmuration* (−2 status on `attack` and `skill-check`, removed after a roll, 1 round) — on any skill check, dragged by hand |  | ☐ |
| WHX-11g | "Heightened (+1) The damage increases by 1d4, or by 2d4 on a critical failure (1d4 of which is sonic and 1d4 of which is piercing)." | scaling:dice-per-rank · effect:damage | Rank 3: 3d4, or 3d4 sonic and 3d4 piercing on a critical failure | pf2e's `@item.rank` formulas |  | ☐ |

### WHX-12 Needle of Vengeance

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-12a | "A long, jagged needle jabs into the target foe's psyche whenever it tries to attack a creature your patron holds in special regard." | when:cast · reach:enemies · reach:single · ending:sustained | Cast at one enemy within 30 feet; lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 enemy, basic Will, 2 mental, sustained 1 minute; no table entry | Cloud, world pf, ZZ Witch Clone's Needle of Vengeance at the dummy: refused at 35 feet, cast at 30 (the single-target sweep); the dummy carried the Sustained needle, a Sustain action on the witch, 1 minute at most | ✅ |
| WHX-12b | "Name yourself or one of your allies." | check:caster-choice | The caster names herself or an ally at the cast | nothing | As it was cast the witch was whispered "Name yourself or an ally", listing herself and her allies on the scene (`pick` with `includesSelf`); ZZ Witch L1 picked carried "named by the needle" | ✅ |
| WHX-12c | "The target takes 2 mental damage any time it uses a hostile action against the named creature, with a basic Will save." | when:holder-acts · check:basic-save · effect:damage | Each hostile action the target aims at the named creature rolls its basic Will save by itself against 2 mental; a hostile action at anyone else rolls nothing | nothing — pf2e's card rolls once, at the cast; a `holder-acted` rider (`riders/sources.mjs`, VS-206d) is the precedent | The dummy's Strike at L1 (the named) → its Will rolled by itself against DC 38, a critical failure, and it took 40 mental; its Strike at the witch, not named → no save, no damage (control) (`vengeance`) | ✅ |
| WHX-12d | "Heightened (+1) Increase the damage by 2." | scaling:dice-per-rank · effect:damage | Rank 3: 6 mental | pf2e's interval heightening | The clone casts at rank 10: 2 + 2 × 9 = 20 mental, doubled on that critical failure to 40 | ✅ |

### WHX-13 Nudge Fate

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-13a | "The barest spin of your patron's spool is enough to alter fate." | when:cast · reach:single · ending:duration | Cast at one creature within 30 feet; it waits up to 1 minute, not Sustained | VS-84 — `content/vanilla/nudge-fate.json`: an `action-used` effect for 1 minute | Driven as VS-84c/d: cast at one creature, the 1-minute nudge effect waited on it, not Sustained, and a second cast moved it (ZZ 0, Leo 1); here ZZ Witch L1's cast at the dummy put it on by itself | ✅ |
| WHX-13b | "When the target fails an attack roll, skill check, or saving throw" | when:check-rolled | Only a failed attack roll, skill check or save is nudged; a Perception check or a flat check is not | VS-84 — `nudge` (`riders/nudge.mjs`), its check stage | ZZ Witch L1's Nudge Fate on the dummy, the d20 fixed: a Perception check 23 against DC 24 stayed a failure and the effect stayed (control); a Will save 23 against DC 24 was nudged to a success and the effect was spent | ✅ |
| WHX-13c | "a +1 status bonus would turn a critical failure into a failure, or failure into a success" | when:check-rolled · check:degree-shift | Only when one more would change the degree | VS-84a — `nudge` (`riders/nudge.mjs`) | VS-84a | ✅ |
| WHX-13d | "you grant the target a +1 status bonus to the check retroactively, changing the outcome appropriately" | when:check-rolled · check:degree-shift · effect:bonus | The roll's outcome is raised after it falls | VS-84b — pf2e's `DegreeOfSuccess` adjustment | VS-84b | ✅ |
| WHX-13e | "The spell then ends" | ending:spent | Once used, gone | VS-84c — a `createChatMessage` hook ends the effect | VS-84c | ✅ |
| WHX-13f | "If you cast nudge fate while a previous casting of this hex is still in effect, the previous effect ends" | ending:replaces-previous | Casting it again ends the old one | VS-84d — `endsPrevious` | VS-84d | ✅ |

### WHX-14 Pact Broker

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-14a | "You offer to broker a pact of peace." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; the pact lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, Will, 2d4 mental, sustained 1 minute; no table entry |  | ☐ |
| WHX-14b | "If the target accepts and doesn't take hostile actions against you and your allies during the hex's duration, you take a –1 status penalty to Deception checks to Lie to them." | reach:self · effect:penalty · effect:gm-note | The target's owner is asked at the cast whether it accepts; accepted and kept, the witch's Deception to Lie to it is −1 status for the hex | nothing |  | ☐ |
| WHX-14c | "If they refuse and take a hostile action against you or an ally during the hex's duration, they must first attempt a Will save." | when:holder-acts · check:save | Refused: its first hostile action at the witch or an ally rolls the Will save before the action resolves | nothing — pf2e's card offers the save at the cast |  | ☐ |
| WHX-14d | "If they accepted the offer and then take a hostile action against you or an ally during the hex's duration, they must first attempt a Will save and treat the result as one category worse." | when:holder-acts · check:save · check:degree-shift | Accepted then broken: the same save, its degree one step worse | nothing |  | ☐ |
| WHX-14e | "Regardless of the outcome, the target is then temporarily immune for 1 minute." | ending:immunity-after | After the save, a 1-minute immunity: a new Pact Broker at it does nothing | nothing |  | ☐ |
| WHX-14f | "Success The target is unaffected." | check:save | Nothing | nothing |  | ☐ |
| WHX-14g | "Failure The target takes 2d4 mental damage and a –1 status penalty to attack and damage rolls against you and your allies for the hex's duration." | check:save · effect:damage · effect:penalty · ending:sustained | 2d4 mental, and −1 status to its attack and damage rolls against the witch and her allies, not against anyone else, until the hex ends | pf2e's *Spell Effect: Pact Broker* (a `ChoiceSet` −1/−2, `FlatModifier` on `attack-roll` and `damage`) — against everyone, dragged by hand |  | ☐ |
| WHX-14h | "Critical Failure As failure, but the penalty is –2." | check:save · effect:damage · effect:penalty | As failure, −2 | pf2e's effect, answered by hand |  | ☐ |
| WHX-14i | "Heightened (+1) The damage increases by 1d4." | scaling:dice-per-rank · effect:damage | Rank 3: 4d4 | pf2e's interval heightening |  | ☐ |

### WHX-15 Patron's Puppet

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-15a | "Trigger Your turn begins." | when:turn-start | As the witch's turn begins, with her familiar alive, she is offered Patron's Puppet (free action, 1 Focus Point) | nothing — pf2e's spell is a free action with no trigger; `offeredAt: "turn-start"` (INF-20b) is the precedent | Cloud, world pf, in an encounter (the dummy first, then ZZ Witch L9): as the witch's turn began she was asked "Patron's Puppet" (`offeredAt: turn-start`, a spell cast through its entry) and taking it cast the hex, Focus 3 → 2. | ✅ |
| WHX-15b | "At your unspoken plea, your patron temporarily assumes control over your familiar." | reach:companion | Only the witch's own familiar; without one it is refused with a reason | nothing — `requires: "own-familiar"` (`vanilla/requires.mjs`) is the precedent | Cloud, world pf, in an encounter (the dummy first, then ZZ Witch L9): with the familiar at 0 HP the same offer, taken, was refused ("no living familiar to Command"), no card, Focus unspent (`commandsFamiliar`). | ✅ |
| WHX-15c | "You Command your familiar, allowing it to take its normal actions this turn." | economy:minion-actions · reach:companion | The familiar counts as Commanded this turn: its checks and moves are no longer refused in the encounter, and the witch has spent none of her actions | nothing — the familiar's Command gate does not exist; `animates-corpse.mjs` (GAD-16e, GAD-16f) is the template | Cloud, world pf, in an encounter (the dummy first, then ZZ Witch L9): cast with the familiar alive, it counted as Commanded this turn: its Stealth check rolled (18) where an uncommanded familiar's is refused in an encounter (WIT-18b); no action of the witch's was spent (a free-action cast). | ✅ |
| WHX-15d | "Your Command does not have the auditory or concentrate traits; your patron simply moves its agent directly." | economy:minion-actions | This Command carries neither trait, so it goes through where an auditory or concentrate action would be refused (deafened, silenced, a concentrate gate) | nothing | Cloud, world pf, in an encounter on ZZ Witch L9's turn, L9 deafened and the d20 forced to 1: her Command a Familiar (auditory, concentrate) rolled the DC 5 flat check, failed it and the familiar stayed uncommanded (control); Patron's Puppet (focus, hex, witch) rolled no check and the familiar was Commanded | ✅ |

### WHX-16 Phase Familiar

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-16a | "Trigger Your familiar would take damage." | when:damage-taken · economy:reaction · reach:companion | Before damage lands on the witch's familiar within 60 feet, the witch is asked whether to cast it; taken, her reaction and a Focus Point are spent first | nothing — `wouldTakeDamage` (`vanilla/would-take-damage.mjs`, INF-52a) asks only for damage to its holder | Cloud, world pf, ZZ Witch L9 (Phase Familiar in her Hexes entry), 10 bludgeoning applied to her familiar: before it landed she was asked "Phase Familiar: take/decline"; taken → Phase Familiar cast after (Focus 3 → 2) and the familiar lost 0 (resistance 5 + 2 a rank above 1, rank 5: 13). Control: declined → it lost 10 and no Focus was spent (`wouldTakeDamage.forFamiliar`). | ✅ |
| WHX-16b | "Against the triggering damage, your familiar gains resistance 5 to all damage and is immune to precision damage." | effect:resistance · ending:spent | The triggering damage is 5 lower and loses its precision part; the next damage is not reduced | pf2e's *Spell Effect: Phase Familiar* (`Resistance` all-damage `2×rank+3`, `Immunity` precision, 1 round) — dragged on by hand, after the damage, and kept for the round | Cloud, world pf, ZZ Witch L9's familiar hit by (30 + 6 precision) bludgeoning, 36: declined, it lost 36 (control); Phase Familiar taken at rank 5, it lost 17 — the 6 precision gone (a one-damage Immunity effect, `wouldTakeDamage.immuneTo`) and 13 more kept off; nothing left on the familiar after (the next hit unreduced, WHX-16c) | ✅ |
| WHX-16c | "Heightened (+1) Increase the resistance by 2." | scaling:dice-per-rank · effect:resistance | Rank 3: resistance 9 | pf2e's formula | Cloud, world pf, ZZ Witch L9's familiar, Phase Familiar taken at rank 5 against 30 bludgeoning: it lost 17 — 13 kept off (5 + 2 for each of the 4 ranks above 1), the next hit unreduced (the reduction is undone after the one blow). Control: declined, 10 of 10 landed. | ✅ |

### WHX-17 Scrounger's Glee

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-17a | "With a cruel laugh and a flash of your canines, you make a target understand that death is coming to claim it and that its demise will serve to strengthen another." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; the hex lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, Will, sustained 1 minute; no table entry | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: one target, Will from the card, *Sustain Scrounger's Glee* on a failure. | ✅ |
| WHX-17b | "The target becomes Frightened 1 if it fails a Will save (or Frightened 2 on a critical failure)." | check:save · effect:condition | Failure: frightened 1; critical failure: frightened 2 | pf2e's card rolls the save from the target row; the condition by hand | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: success: nothing; failure frightened 1; critical failure frightened 2. | ✅ |
| WHX-17c | "This condition can't be reduced below 1 while the spell is active and the target can hear you." | effect:condition-floor · ending:sustained | While Sustained and the target can hear the witch, its frightened doesn't drop below 1 at its turn ends; deafened, it does | nothing — `floor` (`riders/condition-floor.mjs`, VS-88b) holds by sight, not hearing | Cloud, world pf, ZZ Witch L9's Scrounger's Glee on the dummy, its Will a natural 1: frightened 2. pf2e's decrease → 1, again → held at 1. The dummy deafened, the same decrease → 0 (control) (`floor` with `hearing: true`) | ✅ |
| WHX-17d | "You can Dismiss the spell as a reaction when an ally critically succeeds at a Strike against the target, restoring (ceil(@item.level/2))d4[healing] Hit Points to that ally." | when:strike-received · economy:reaction · ending:dismiss · effect:heal | When an ally's Strike critically hits the target, the witch is offered a reaction: taken, the hex ends and that ally regains (half the rank, rounded up)d4 | nothing — `dismiss: true` (`riders/dismiss.mjs`, VS-42d) grants an action, not a reaction | Recast (frightened 2), then ZZ Witch L1's Strike at the dummy a natural 20 (critical): a reaction card was whispered to ZZ Witch L9 (`reaction` with `to: "caster"`, carried on the hex); clicked, L1 regained 10 Hit Points and the hex's effect was gone from the dummy. Before the fix the same card went to the dummy and healed nothing (control of the routing) | ✅ |
| WHX-17e | "Heightened (+2) The number of Hit Points restored when you Dismiss the spell increases by 1d4." | scaling:dice-per-rank · effect:heal | Rank 3: 2d4 | pf2e's `ceil(@item.level/2)` formula in the text | L9's hexes are rank 5, so (ceil(5/2))d4 = 3d4: the dismiss healed 6 and 10 on two drives, both within 3–12 | ✅ |

### WHX-18 Share Vision

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-18a | "Your patron temporarily links your vision with that of another, causing both of you to be able to see through each other's eyes." | when:cast · reach:single · effect:sense · ending:duration | Cast at one willing creature within 30 feet; the link lasts 10 minutes, not Sustained | pf2e: 30 feet, 1 willing creature, 10 minutes; no table entry | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: Share Vision at ZZ Witch L1: the link on both, with no Sustain action (10 minutes, not Sustained). | ✅ |
| WHX-18b | "For the duration of the hex, the two of you share any vision-based senses (such as darkvision or low-light vision)" | effect:sense | Each gets the other's vision senses: a witch without darkvision linked to one with it sees in the dark, and gives them back at the end | nothing — `senses.mjs` grants senses; `senses-link.mjs` (VS-139d) links two creatures | Cloud, world pf, ZZ Witch L9 (no darkvision) cast Share Vision at ZZ Witch L1, given darkvision by a test effect: after the cast L9's senses read darkvision, L1's still darkvision; with the hex's effects gone L9's read none again (`visionLink`: a Sense rule for each of the partner's vision senses) | ✅ |
| WHX-18c | "and gain a +2 status bonus to Perception checks" | effect:bonus | +2 status to Perception on both | pf2e's *Spell Effect: Share Vision* (+2 status Perception, 10 minutes), dragged on each by hand | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: Perception L1 3 → 5 and the witch 11 → 13. | ✅ |
| WHX-18d | "but if either of you are Blinded or Dazzled, you both are." | effect:condition · effect:condition-shared | Blinded or dazzled landing on one puts the same on the other, and it goes when the first one's does | nothing | While linked: L1 blinded → L9 blinded; L1's removed → L9's removed; L9 dazzled → L1 dazzled. With the link ended, L1 blinded left L9 unblinded (control) | ✅ |
| WHX-18e | "If you cast share vision while a previous casting of this hex is still in effect, the previous effect ends." | ending:replaces-previous | A new casting ends the old link | nothing — `endsPrevious` (VS-84d) is the precedent | Cast a second time at L1 while the first stood: one Share Vision effect on each after, not two (`endsPrevious`) | ✅ |

### WHX-19 Shroud of Night

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-19a | "Your patron blankets the target's eyes in darkness." | when:cast · reach:single · check:save · ending:sustained | One creature within 30 feet rolls Will from the card; the hex lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, Will, sustained 1 minute; no table entry | Cloud, world pf, ZZ Witch L9's Shroud of Night: refused at 35 feet, cast at 30 (the single-target sweep); at the dummy, its Will rolled from the card's row — a failure — and the Sustained shroud landed on it | ✅ |
| WHX-19b | "If you cast this hex on a willing ally (for instance, one with light blindness), the ally can choose which result it gets without rolling." | check:caster-choice · reach:allies | Cast on an ally: its owner is asked success or failure, and no save is rolled | nothing | Cast at ZZ Witch L1, an ally: no save was rolled; the caster was whispered "An ally may choose its result without rolling" — Shrouded / Unaffected — and Shrouded put the shroud on L1 | ✅ |
| WHX-19c | "Success The target is unaffected." | check:save | Nothing | pf2e's card rolls the save from the target row | Cast at the dummy, the shroud lands only on a failure or worse (its riders' outcomes); the success branch puts nothing on (the ally's Unaffected button is the same) | ✅ |
| WHX-19d | "Failure The target is shrouded in murky darkness. It treats bright light as dim light" | check:save · effect:darkness | Failure: bright light counts as dim light for the target | nothing | Cloud, world pf, the shrouded dummy carries `self:bright-light-as-dim`, a marker only: neither pf2e nor this module models a creature's light level, so what bright light being dim changes (light blindness, a lantern's bright radius) is the table's. Its consequence for attacks — everything concealed to it — is WHX-19e, driven | ⚠️ |
| WHX-19e | "unless it has greater darkvision, all creatures are Concealed to it" | effect:concealment · reach:filtered | Every creature is concealed to the target, so its attacks and targeted spells roll the flat check; a target with greater darkvision is spared | nothing | The shrouded dummy's Strike at L1 rolled "finds ZZ Witch L1 (DC 5 flat check)" first; before the cast the same Strike rolled none (control); with greater darkvision given to it, none again (`self:all-concealed`, `conditions/index.mjs`) | ✅ |

### WHX-20 Spirit Object

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-20a | "Using a sliver of Baba Yaga's power, you briefly bring a nearby object to life." | when:cast · reach:object · ending:duration | Cast at one unattended object of 1 Bulk or less within 30 feet; it lasts 1 minute | pf2e: 30 feet, `1 unattended object up to 1 bulk`, 1 minute, against AC; nothing on the board; no table entry |  | ☐ |
| WHX-20b | "The object gains a means of locomotion if it does not already have one, such as sprouting chicken legs, and Strides up to 25 feet to a space you decide within range." | effect:object-moved | The caster picks a space up to 25 feet from the object and within 30 feet of her, and the object moves there | nothing — `effect:object-moved` (VS-168a) is the precedent |  | ☐ |
| WHX-20c | "Once per round, you can Sustain the spell to command the object further, either prompting it to move again or to Strike." | when:sustain · economy:once-per-round · economy:granted-action | A granted Sustain, once a round, asks move or Strike | nothing — `Sustain.grantForSpell` (`riders/sustain.mjs`) is the precedent |  | ☐ |
| WHX-20d | "If prompted to move, the object Strides up to 25 feet again to a space within 30 feet of you." | when:sustain · area:moved-on-sustain · effect:object-moved | Move: the object goes up to 25 feet, to a space within 30 feet of the witch; a farther space is refused | nothing |  | ☐ |
| WHX-20e | "If prompted to Strike, the object attacks one creature of your choice adjacent to its space." | when:sustain · reach:single | Strike: only a creature adjacent to the object may be chosen | nothing |  | ☐ |
| WHX-20f | "Make a melee spell attack roll against the creature." | check:attack | The witch's melee spell attack rolls against its AC | nothing — pf2e's card rolls the attack only at the cast |  | ☐ |
| WHX-20g | "On a success, the creature takes 2d4 damage." | effect:damage | A hit deals 2d4 | nothing |  | ☐ |
| WHX-20h | "The damage is either bludgeoning, piercing, or slashing damage, as appropriate for the object." | check:caster-choice · effect:damage-type | The type is chosen once, for the object | nothing |  | ☐ |
| WHX-20i | "The object doesn't do anything if it doesn't receive further commands from you." | — | The object neither moves nor Strikes on a round the witch doesn't Sustain | nothing |  | ☐ |
| WHX-20j | "If you cast spirit object again, any previously affected object reverts back to normal." | ending:replaces-previous | A new casting ends the old one | nothing — `endsPrevious` (VS-84d) is the precedent |  | ☐ |
| WHX-20k | "You can Dismiss the spell." | ending:dismiss | A granted Dismiss ends it | nothing — `dismiss: true` (`riders/dismiss.mjs`, VS-42d) |  | ☐ |
| WHX-20l | "Heightened (+1) Increase the maximum Bulk of the target by 1 and the damage by 2d4." | scaling:dice-per-rank · effect:damage · reach:filtered | Rank 3: an object up to 3 Bulk, 6d4 | pf2e: nothing heightens the target or the damage |  | ☐ |

### WHX-21 Sting of the Sea

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-21a | "A long tentacle like that belonging to an octopus, anemone, or man-of-war, dripping with briny water, appears from a glowing blue portal to wrap around the target's face, blocking its vision." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; the hex lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, Fortitude, sustained 1 minute; no table entry | Cloud, world pf, ZZ Witch L9's Sting of the Sea: refused at 35 feet, cast at 30 (the single-target sweep); the dummy carried the Sustained tentacle, Sustained by the witch each round through three rounds, 1 minute at most | ✅ |
| WHX-21b | "For the duration of the spell, the target must attempt a Fortitude save at the beginning of its turn." | when:turn-start · check:save | At each of the target's turn starts while the hex lasts, its Fortitude save rolls by itself against the witch's DC | nothing — pf2e's card offers the save once | Cloud, world pf, in an encounter: ZZ Witch L9 cast Sting of the Sea at the training dummy (*Sting of the Sea* on it): at the dummy's turn start its Fortitude rolled by itself against the witch's DC (forced 1 → 15); before its turn, no save and no condition. | ✅ |
| WHX-21c | "The portal follows the target around, and the tentacle can't be targeted or harmed." | — | Nothing to automate: the tentacle is never on the board | nothing |  | — |
| WHX-21d | "Critical Success The target is unaffected." | check:save | Nothing | nothing | In an encounter, the dummy's Fortitude at its turn start with the d20 forced to 20: a critical success → no condition and no effect beyond the tentacle | ✅ |
| WHX-21e | "Success The target takes a –2 penalty to Perception checks involving vision until the end of its turn." | check:save · effect:penalty · ending:next-turn | −2 to its visual Perception checks until the end of that turn | pf2e's *Spell Effect: Sting of the Sea* (−2 circumstance Perception predicated `visual`, to turn end), dragged by hand | Next round, forced to 15 (a success): pf2e's Spell Effect: Sting of the Sea on the dummy; its visual Perception check carried "Sting of the Sea −2", a plain Perception check nothing (control); gone at the end of that turn | ✅ |
| WHX-21f | "Failure The target is Dazzled until the end of its turn." | check:save · effect:condition · ending:next-turn | Dazzled until the end of that turn | nothing | Third round, forced to 5 (a failure): the dummy dazzled until the end of that turn — dazzled during it, none once it ended | ✅ |
| WHX-21g | "Critical Failure The target is Blinded until the end of its turn." | check:save · effect:condition · ending:next-turn | Blinded until the end of that turn | nothing | Cloud, world pf, in an encounter: ZZ Witch L9 cast Sting of the Sea at the training dummy (*Sting of the Sea* on it): that critical failure → blinded; at the end of the dummy's turn the blindness was gone (the witch's turn came with no condition left). | ✅ |

### WHX-22 Stoke the Heart

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-22a | "Your patron fills a creature with fervor, empowering their blows." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, sustained 1 minute; nothing ends it unsustained — a `sustainedBy` effect with its granted Sustain (`riders/sustain.mjs`, VS-21) is the precedent; no table entry | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: Stoke the Heart at ZZ Witch L1: its effect and *Sustain Stoke the Heart*. | ✅ |
| WHX-22b | "The target gains a +2 status bonus to damage rolls." | effect:bonus | +2 status to its damage rolls | pf2e's *Spell Effect: Stoke the Heart* (`FlatModifier` `damage`, `ceil(1+(@item.level / 2))`), dragged by hand | Cloud, world pf, the witch casting on herself, then a Strike's damage formula read off the card: Stoke the Heart (ZZ Witch L1, rank 1) → her unarmed Strike's damage 1d4 + 2 bludgeoning; with the effect removed, 1d4. | ✅ |
| WHX-22c | "Heightened (+2) The status bonus to damage increases by 1." | scaling:dice-per-rank · effect:bonus | Rank 3: +3; rank 5: +4 | pf2e's formula | Cloud, world pf, the witch casting on herself, then a Strike's damage formula read off the card: ZZ Witch L9 at rank 5 → 1d6 + 4 slashing (Eldritch Nails); removed, 1d6 — +2, +1 every two ranks. | ✅ |

### WHX-23 Stumbling Curse

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-23a | "With a twist of a finger, you send a creature careening on a haphazard trajectory." | when:cast · reach:single | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-23b | "The target must attempt a Reflex save." | check:save | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-23c | "Critical Success The target is unaffected." | check:save | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-23d | "Success The target takes a -2 status penalty to Athletics and Acrobatics checks." | check:save · effect:penalty | Nothing to automate: legacy (pre-remaster) item, not automated | pf2e's *Spell Effect: Stumbling Curse* (−2 status Acrobatics and Athletics) — legacy item |  | — |
| WHX-23e | "Failure As success, and each time the target Strides, it uses the first 5 feet of movement of the Stride to move 5 feet in a random direction (this is forced movement)." | check:save · effect:forced-move/push · check:random-table | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-23f | "This has no effect on a creature with only 5 feet of movement." | reach:filtered | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-23g | "Critical Failure As failure, except you control the direction of the target's first 5 feet of movement of the Stride." | check:save · effect:forced-move/push | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |

### WHX-24 Trade Death for Life

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-24a | "Your patron steals life from one of your enemies to grant it to another." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, basic Fortitude, 1d4 void, sustained 1 minute; no table entry | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: Trade Death for Life at a creature: *Sustain Trade Death for Life* on the witch. | ✅ |
| WHX-24b | "The target takes 1d4 void damage (basic Fortitude save)." | check:basic-save · effect:damage | The target's basic Fortitude save against 1d4 void, damage landed by itself | pf2e's card rolls the save from the target row; damage by hand | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: the target's basic Fortitude from the card (a failure) → 22 void damage landed by itself (5d4 at rank 5). | ✅ |
| WHX-24c | "If the target takes damage, a willing creature within the hex's range gains fast healing 1 for as long as you Sustain the hex." | check:caster-choice · effect:fast-healing · ending:sustained | If any damage landed, the witch picks a willing creature within 30 feet, which gains fast healing 1 until the hex is not Sustained; if none landed, nobody | pf2e's *Spell Effect: Trade Death for Life* (`FastHealing` equal to the rank), dragged by hand; nothing ends it unsustained — a `sustainedBy` effect with its granted Sustain (`riders/sustain.mjs`, VS-21) is the precedent | Cloud, world pf, in an encounter, ZZ Witch L9's Trade Death for Life at the dummy: its Fortitude a failure → 10 void lost and a card whispered to the witch, "Which willing creature gains the fast healing?", listing the creatures within 30 feet that she can count on, herself included (`pick` with `includesSelf`); ZZ Witch L1 picked got pf2e's Spell Effect: Trade Death for Life, level 5. A critical success: nothing lost and no card (control). Round 3 ended without a Sustain → the effect gone from L1 (`withEffect` the witch's Sustained one) | ✅ |
| WHX-24d | "The target takes damage only once from this spell, whether or not you Sustain it." | economy:once-per-target | Sustaining deals the target no further damage | pf2e's card rolls once; nothing repeats it — holds by omission | Round 2, Sustained: the dummy lost 0 more; the fast-healing effect stayed on L1 | ✅ |
| WHX-24e | "Heightened (+1) The damage increases by 1d4 and the fast healing increases by 1." | scaling:dice-per-rank · effect:damage · effect:fast-healing | Rank 3: 3d4 void, fast healing 3 | pf2e's interval heightening and the effect's `@item.level` | At rank 5 the damage was 5d4 (10 rolled) and the effect level 5, its FastHealing `@item.level` → fast healing 5: rank 3 would be 3d4 and 3 | ✅ |

### WHX-25 Veil of Dreams

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-25a | "Your patron draws the target into a drowsy state, causing daydreams and sluggishness." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, Will, sustained 1 minute; nothing ends it unsustained — a `sustainedBy` effect with its granted Sustain (`riders/sustain.mjs`, VS-21) is the precedent; no table entry | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: one target, lasting while Sustained (*Sustain Veil of Dreams*). | ✅ |
| WHX-25b | "The target must attempt a Will save." | check:save | The target saves from the card | pf2e's card rolls the save from the target row | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: Will from the card. | ✅ |
| WHX-25c | "Critical Success The target is unaffected." | check:save | Nothing | pf2e's card rolls the save from the target row | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: critical success: Perception and Will unchanged (12/12). | ✅ |
| WHX-25d | "Success The target takes a -1 status penalty to Perception, attack rolls, and Will saves." | check:save · effect:penalty | −1 status to Perception, attack rolls and Will saves | pf2e's *Spell Effect: Veil of Dreams* (−1 status on `attack`, `perception`, `will`), dragged by hand | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: success, failure, critical failure: Perception 12 → 11 and Will 12 → 11. | ✅ |
| WHX-25e | "This penalty increases to -2 for Will saves against sleep effects." | effect:penalty | −2 on a Will save against a sleep effect | pf2e's `AdjustModifier` to −2 predicated `item:trait:sleep` | Cloud, world pf, ZZ Witch L9's Veil of Dreams on the dummy, its Will a success (veil on): its Will save against Sleep carried "veil of dreams −2"; against Fear the same dummy's carried −1 (control) | ✅ |
| WHX-25f | "Failure As success, and any time the target uses a concentrate action, it must succeed at a flat or the action is disrupted." | when:holder-acts · check:flat-check · effect:disrupt | Failure: each concentrate action the target uses rolls a flat check first (pf2e's text drops the DC); a failure disrupts it and its actions are lost | nothing | Same, the save a failure: the dummy's concentrate action (ZZ Focus) rolled a DC 5 flat check first — a 1 failed it and no card was posted, a 20 let it post; its manipulate action owed no check; on a success the same concentrate action posted with no check (control) (`flatCheck` on the rider's effect, `conditions/rules.mjs`) | ✅ |

### WHX-26 Wilding Word

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-26a | "Your patron's majesty—or their displeasure—comes in a growl from your throat, making other creatures reluctant to harm you." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; its effects last while the hex is Sustained, up to 1 minute | VS-117 — `content/vanilla/wilding-word.json`: its effects last a flat 1 minute, not Sustained | Cloud, world pf, in an encounter, ZZ Witch L19's Wilding Word at the dummy (a failure): her source effect and the target's effect, with a Sustain action; Sustained in round 2, both still stood at round 3's start; round 3 ended without a Sustain → both gone (the source now `sustained`, the target's ending `withEffect` it) | ✅ |
| WHX-26b | "The target must attempt a Will save; if the creature is an animal, fungus, or plant, it takes a –1 circumstance penalty to its save" | when:cast · reach:single · reach:filtered · check:save · effect:penalty | The save; −1 for an animal, fungus or plant | VS-117a — `wilding-word.json` `saveModifier` | VS-117a | ✅ |
| WHX-26c | "Critical Success The target is unaffected" | check:save | Nothing | VS-117b | VS-117b | ✅ |
| WHX-26d | "Success When the target attempts an attack roll or skill check that would harm you, it takes a -2 status penalty to its roll" | check:save · effect:penalty · ending:duration | −2 status to its attacks on the caster | VS-117c | VS-117c | ✅ |
| WHX-26e | "Failure As success, but the target also becomes Sickened 1 each time it damages you" | when:damage-dealt · effect:condition | Each time it damages the caster, sickened 1 | VS-117d | VS-117d | ✅ |
| WHX-26f | "Critical Failure As failure, but the sickened value is 2" | check:save · effect:condition | As failure, sickened 2 | VS-117e | VS-117e | ✅ |

### WHX-27 Blood in the Water

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-27a | "Requirements The target is taking persistent bleed damage or your last action dealt slashing damage to the target." | economy:requires · economy:last-action | The cast is refused with a reason unless the target has persistent bleed or the witch's previous action dealt it slashing damage | nothing — `requires` (cast stage 5) and `followsStrike` (`last-action`) are the precedents | Cloud, world pf, in an encounter, ZZ Witch L9 at the dummy: with neither reason the cast was refused ("needs a target taking persistent bleed damage, or one your last Strike hit for slashing damage"), no card (control); after an Eldritch Nails (slashing) Strike hit it, the cast went through; with the dummy taking persistent bleed, it went through too (`requires: { targetBleeds, orLastHit: "slashing" }`) | ✅ |
| WHX-27b | "You summon the spirits of aquatic predators to appear as a spectral swarm around the target." | when:cast · reach:single · reach:filtered · ending:sustained | Cast at one creature that can bleed within 30 feet; lasts while Sustained, up to 1 minute | pf2e: 30 feet, `1 creature that can bleed`, basic Reflex, 2d6 spirit, sustained 1 minute; no table entry | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: Blood in the Water at the dummy: its effect and *Sustain Blood in the Water*. | ✅ |
| WHX-27c | "When you Cast or Sustain this Spell, the target takes 2d6 spirit damage (basic Reflex save)." | when:cast · when:sustain · check:basic-save · effect:damage · effect:recast | The cast and each Sustain roll 2d6 spirit against the target's basic Reflex save | pf2e's card at the cast only; `Sustain.apply` with `repeat` (VS-53e) is the precedent | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: the cast rolled spirit damage against the dummy's basic Reflex: 20 damage landed by itself. | ✅ |
| WHX-27d | "If the target takes any damage from the spell, it treats all water as difficult terrain for 1 round as the predators try to drag them down." | effect:terrain · ending:duration | Damaged: for 1 round, water costs the target as difficult terrain; undamaged, not | nothing | Cloud, world pf: a damaged target gets "dragged down: water is difficult terrain" for 1 round with `self:water-difficult-terrain`, a marker only — the board has no water to read, so what a square of water costs it is the table's | ⚠️ |
| WHX-27e | "The spectral predators don't take up space, grant flanking, or have any other attributes a creature would." | — | Nothing to automate: nothing is put on the board | nothing |  | — |
| WHX-27f | "If you deal slashing damage to the target while the spell is active, you automatically Sustain this Spell." | when:damage-dealt · when:sustain | Slashing damage the witch deals the target counts as that turn's Sustain: the spirit damage repeats and the hex does not lapse, at no action | nothing | Round 2, the witch's Eldritch Nails hit the dummy and its slashing damage was rolled: the hex was Sustained by itself — "Sustain Blood in the Water: Sustained", its spell card posted again for the spirit damage, the Sustain's last round now 2 — with no action spent (`sustainedByDamage`) | ✅ |
| WHX-27g | "If you cast blood in the water while a previous casting of this hex is still in effect, the previous effect ends." | ending:replaces-previous | A new casting ends the old one | nothing — `endsPrevious` (VS-84d) is the precedent | The second cast, on the bleeding dummy, while the first stood: one Blood in the Water effect after, not two (`endsPrevious`) | ✅ |
| WHX-27h | "Heightened (+2) The damage dealt increases by 2d6." | scaling:dice-per-rank · effect:damage | Rank 5: 4d6 | pf2e's interval heightening | Cloud, world pf, cast at the dummy, the damage roll's formula read off the card: L1 (rank 1) 2d6 spirit; L9 (rank 5) 2d6 + 2d6 = 4d6 — +2d6 every two ranks. | ✅ |

### WHX-28 Censure Falsehoods

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-28a | "You call on your patron to reprimand a creature that has attempted a Deception or Stealth check against you or an ally within the past month." | economy:requires · effect:gm-note | The cast asks whether the target attempted such a check in the past month; a no refuses it | nothing | Cloud, world pf, ZZ Witch L9's Censure Falsehoods at the dummy: the cast asked "Has … attempted a Deception or Stealth check against you or an ally within the past month, and are you aware that it did?"; answered no → refused, no card (control); yes → cast (`asksFirst`, now on the spell door too) | ✅ |
| WHX-28b | "You must be aware they did so." | economy:requires | Asked with the requirement: unaware, refused | nothing | The same question asks for awareness: "and are you aware that it did?" — a no, unaware, refused the cast as above | ✅ |
| WHX-28c | "The target attempts a Fortitude saving throw." | when:cast · reach:single · check:save | One creature within 30 feet rolls Fortitude from the card | pf2e: 30 feet, 1 creature, Fortitude, no duration; no table entry | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: Fortitude from the card. | ✅ |
| WHX-28d | "The spell lasts as long as the target remains sickened by it." | ending:with-condition | The hex ends when the sickened it gave is gone, with no Sustain | nothing | After a failure (sickened 2 and the hex's effect), the dummy's sickened deleted → the hex's effect gone with it, no Sustain anywhere (`whileCondition`); its auditory action then rolled no flat check (control) | ✅ |
| WHX-28e | "Critical Success A few animals fall from their lips, but they're otherwise unaffected." | check:save | Nothing | pf2e's card rolls the save from the target row | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: critical success: no condition. | ✅ |
| WHX-28f | "Success The target is Sickened 1." | check:save · effect:condition | Sickened 1 | the condition by hand | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: success: sickened 1. | ✅ |
| WHX-28g | "Failure The target is Sickened 2 and if they perform an action that has the auditory trait or attempt to Cast a Spell, they must succeed at a flat, or the action is disrupted as they choke on an animal." | check:save · effect:condition · when:holder-acts · check:flat-check · effect:disrupt | Sickened 2; while the hex lasts, each auditory action or Cast a Spell rolls a flat check first, and a failure disrupts it | nothing | Failure: sickened 2; the dummy's auditory action rolled the DC 5 flat check first — a 1 failed it and no card was posted, a 20 posted it (`flatCheck` with `spells: true`, which also reaches its Cast a Spell) | ✅ |
| WHX-28h | "Critical Failure As failure, and if the target attempts a Deception or Stealth check, their sickened value increases by 1 (to a maximum of Sickened 4)." | when:check-rolled · effect:condition-climbs | As failure, and each Deception or Stealth check it attempts raises its sickened by 1, to 4 | nothing | Critical failure: sickened 2; its Lie (Deception) → sickened 3; Demoralize (Intimidation) → still 3 (control); Hide (Stealth) → 4; Hide again → still 4, the maximum (`holder-acts` with `rider:used:statistic:*`, `climb` to 4) | ✅ |

### WHX-29 Deceiver's Cloak

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-29a | "Your patron drapes a cloak of illusion about you, making you appear as another creature of the same body shape with roughly similar height and weight as yourself." | when:cast · reach:self · ending:duration | The witch is disguised for 1 hour | pf2e: no range or target, 1 hour; nothing applied | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: Deceiver's Cloak: the witch disguised (*Spell Effect: Illusory Disguise*), no Sustain. | ✅ |
| WHX-29b | "This has the effects of a 3rd-rank Illusory Disguise." | effect:bonus | The witch gets *Illusory Disguise*'s effect at rank 3: +4 status to Deception to Impersonate, using her level as proficiency | pf2e's *Spell Effect: Illusory Disguise* exists but this spell does not link it | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: pf2e's *Illusory Disguise* effect on the witch at the cast. | ✅ |
| WHX-29c | "Heightened (6th) You can appear as any creature of the same size, even with a completely different body shape." | scaling:from-rank | Nothing to automate: the look is the table's | nothing |  | — |

### WHX-30 Malicious Shadow

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-30a | "Your patron warps the target's shadow into a deadly form, such as strangling hands, a dangerous weapon, harrying runes, or the like." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, 2d10 untyped, sustained 1 minute; no table entry | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: Malicious Shadow at the dummy: its effect and *Sustain Malicious Shadow*. | ✅ |
| WHX-30b | "The shadow moves along with the target, always remaining within reach." | — | Nothing to automate: the shadow is never on the board | nothing |  | — |
| WHX-30c | "When you Cast the Spell, and each time you Sustain it, the shadow Strikes the target." | when:cast · when:sustain · check:attack · effect:recast | The cast and each Sustain roll the shadow's Strike at the target | pf2e's card at the cast only; `Sustain.apply` with `repeat` (VS-53e) is the precedent |  | ☐ |
| WHX-30d | "The shadow's Strikes are melee spell attacks that deal 2d10 damage." | check:attack · effect:damage | The witch's melee spell attack against the target's AC; a hit 2d10, a critical hit double | pf2e's spell attack and 2d10 on the card |  | ☐ |
| WHX-30e | "You choose the type of damage (bludgeoning, piercing, or slashing) when you Cast the Spell." | check:caster-choice · effect:damage-type | The type is asked at the cast and kept for every Strike | pf2e's damage is untyped |  | ☐ |
| WHX-30f | "The shadow uses and contributes to your multiple attack penalty." | economy:attack-penalty | Each shadow Strike takes the witch's current multiple attack penalty and counts as one of her attacks | pf2e's spell attack counts toward the penalty at the cast only |  | ☐ |
| WHX-30g | "The shadow doesn't take up space, grant flanking, or have any other attributes a creature would." | — | Nothing to automate: nothing is put on the board | nothing |  | — |
| WHX-30h | "The shadow can't make any attacks other than its Strike." | — | Nothing to automate: the shadow has no other attack to refuse | nothing |  | — |
| WHX-30i | "The shadow vanishes if the target ceases to cast a shadow (usually if it moves into complete darkness or light)." | effect:gm-note | A GM note: the table ends the hex when the target has no shadow | nothing |  | ☐ |
| WHX-30j | "If another effect is controlling the target's shadow when you cast malicious shadow , you can attempt to counteract that effect to temporarily take control of the shadow for malicious shadow 's duration." | check:counteract | Against an effect controlling the shadow, a counteract check; a success suppresses it for the hex's duration | nothing — `resolveCounteract` (`api.riderApply`) is the precedent |  | ☐ |
| WHX-30k | "Heightened (+2) The Strike damage increases by 1d10." | scaling:dice-per-rank · effect:damage | Rank 5: 3d10 | pf2e's interval heightening |  | ☐ |

### WHX-31 Mycological Malady

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-31a | "You infect your target with fungal spores to hasten the cycle of decay." | when:cast · reach:single · ending:sustained | Cast at one creature in reach (touch); lasts while Sustained, up to 1 minute | pf2e: touch, 1 creature, Fortitude, sustained 1 minute; no table entry | Cloud, world pf: cast at an adjacent Ghoul it landed, with its Sustained effect and a Sustain action, 1 minute at most. Touch range is not enforced — the module measures a touch spell as unlimited (`feetOf`), as for WIF-04b — so a target out of reach is not refused | ⚠️ |
| WHX-31b | "The target must attempt a Fortitude saving throw." | check:save | The target saves from the card | pf2e's card rolls the save from the target row | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: Fortitude from the card. | ✅ |
| WHX-31c | "Undead that aren't incorporeal, such as skeletons and zombies, don't have their normal immunity to this disease, as the spores can still colonize their remaining flesh and bone." | effect:ignore-resistance · reach:filtered | A corporeal undead's disease immunity doesn't stop it; an incorporeal undead stays immune | nothing — pf2e's immunity would refuse the affliction | Cloud, world pf, ZZ Witch L9's Mycological Malady at a Ghoul Soldier (undead, not incorporeal, immune to disease): a critical failure → Voidcap Spores at stage 2, enfeebled 2 and slowed 1 — its immunity did not stop it (`bypassImmunity: { traits: [undead], not: [incorporeal] }`); ZZ Minion (a construct, immune to disease) → "ZZ Minion is immune to Voidcap Spores", no spores (control). An incorporeal undead is held immune by the same rule (`npm test`) | ✅ |
| WHX-31d | "This might also apply to other non-living creatures made of organic material at the GM's discretion." | effect:gm-note | A GM note on a non-living target: the table decides | nothing | At ZZ Minion (not living, not undead) the cast posted "Left to the table: The target isn't living: whether its organic matter lets the spores take hold is the GM's call"; at the Ghoul (undead, automated) no such note | ✅ |
| WHX-31e | "Critical Success The target is unaffected." | check:save | Nothing | nothing | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: critical success: nothing. | ✅ |
| WHX-31f | "Success The target sprouts mushrooms and is Enfeebled 2 for 1 round." | check:save · effect:condition · ending:duration | Enfeebled 2 for 1 round | nothing | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: success: enfeebled 2 (an effect of 1 round). | ✅ |
| WHX-31g | "Failure The target is afflicted with voidcap spores at stage 1." | check:save · effect:affliction | Voidcap spores at stage 1 | nothing — the `affliction` apply type (`riders/affliction.mjs`, VS-59d) is the precedent | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: failure: *Voidcap Spores (stage 1)*, enfeebled 2. | ✅ |
| WHX-31h | "Critical Failure The target is afflicted with voidcap spores at stage 2." | check:save · effect:affliction | Voidcap spores at stage 2 | nothing | Cloud, world pf, ZZ Witch L9 (DC 24) at a training dummy (+13/+12 saves), the save rolled from the card's target row with the d20 forced to 20/16/6/1: critical failure: *Voidcap Spores (stage 2)*, enfeebled 2 and slowed 1. | ✅ |
| WHX-31i | "Voidcap Spores (disease) This disease ends when the spell ends;" | effect:affliction · ending:sustained | The disease ends with the hex | nothing | The Ghoul's Sustained hex effect deleted → its Voidcap Spores gone with it, enfeebled and slowed lifted (`withEffect`) | ✅ |
| WHX-31j | "Stage 1 enfeebled 2 (1 round)" | effect:affliction · effect:condition | Stage 1: enfeebled 2; a save at each of its turn ends moves the stage | nothing | Cloud, world pf, ZZ Witch L9 in an active encounter with the dummy: a failed save at the cast → *Voidcap Spores (stage 1)*, enfeebled 2; at the dummy's turn end its save rolled by itself (forced 1, a critical failure) and the stage moved 1 → 3. | ✅ |
| WHX-31k | "Stage 2 enfeebled 2 and Slowed 1 (1 round)" | effect:affliction · effect:condition | Stage 2: enfeebled 2, slowed 1 | nothing | Cloud, world pf, ZZ Witch L9 in an active encounter with the dummy: a critical failure at the cast → stage 2: enfeebled 2 and slowed 1 (the degree drive). | ✅ |
| WHX-31l | "Stage 3 enfeebled 2, slowed 1, and Stupefied 2 (1 round)" | effect:affliction · effect:condition | Stage 3: enfeebled 2, slowed 1, stupefied 2 | nothing | Cloud, world pf, ZZ Witch L9 in an active encounter with the dummy: stage 3 after the turn-end critical failure: enfeebled 2, slowed 1 and stupefied 2. | ✅ |

### WHX-32 Personal Blizzard

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-32a | "Your patron's breath becomes blizzard of obscuring, scouring ice that follows your target." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, Fortitude, 1d6 cold and 1d6 persistent cold, sustained 1 minute; no table entry |  | ☐ |
| WHX-32b | "The target attempts a Fortitude save." | check:save | The target saves from the card | pf2e's card rolls the save from the target row |  | ☐ |
| WHX-32c | "Critical Success The target is unaffected." | check:save | Nothing | pf2e's card rolls the save from the target row |  | ☐ |
| WHX-32d | "Success The target takes 1d6[cold] damage, and the spell ends." | check:save · effect:damage | 1d6 cold, and the hex ends at once | pf2e's card's damage button, by hand |  | ☐ |
| WHX-32e | "Failure The target takes 1d6[cold] damage and 1d6[persistent,cold] damage." | check:save · effect:damage · effect:persistent | 1d6 cold and 1d6 persistent cold | pf2e's card's damage button, by hand |  | ☐ |
| WHX-32f | "The persistent damage automatically ends when the spell ends." | effect:persistent · ending:sustained | The persistent cold goes when the hex does | nothing |  | ☐ |
| WHX-32g | "It is Concealed to other creatures, and other creatures are concealed to it." | effect:concealment | The target is concealed to everyone and everyone to it, while the hex lasts | nothing |  | ☐ |
| WHX-32h | "Critical Failure As failure, but both the cold damage and the persistent cold damage increase to 2d6." | check:save · effect:damage · effect:persistent | 2d6 cold and 2d6 persistent cold | nothing — pf2e's card has one formula |  | ☐ |
| WHX-32i | "Heightened (+1) The cold damage and persistent cold damage increase by 1 (2 on a critical failure)." | scaling:dice-per-rank · effect:damage · effect:persistent | Rank 4: 1d6+1 and 1d6+1 persistent (2d6+2 each on a critical failure) | pf2e's interval heightening (+1 each) |  | ☐ |

### WHX-33 Return the Favor

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-33a | "Trigger An ally uses a reaction to grant you a beneficial effect during a combat encounter." | economy:reaction · reach:allies | In an encounter, when an ally's reaction puts a beneficial effect on the witch, she is offered Return the Favor at that ally | nothing | Cloud, world pf, in an encounter (ZZ Witch L9, ZZ Witch L1 her ally, the dummy an enemy): an effect landing on L9 from L1's reaction (ZZ Brace) offered Return the Favor (`offeredAt: "ally-reaction"`); from L1's one-action ZZ Cheer → no offer; from the dummy's reaction → no offer (controls). Taken, it was cast at L1 and L9's reaction marked spent, so no second offer that round | ✅ |
| WHX-33b | "The triggering ally gains 12 temporary Hit Points for 1 minute." | effect:temp-hp · ending:duration | That ally, within 30 feet, gains 12 temporary Hit Points for 1 minute | pf2e's *Spell Effect: Return the Favor* (`TempHP` `4*@item.level`, 1 minute), dragged by hand | Same drive: L1 got pf2e's Spell Effect: Return the Favor and 20 temporary Hit Points from 0 — 12, plus 4 for each of the 2 ranks above 3rd that L9's hexes are cast at (WHX-33c); 1 minute | ✅ |
| WHX-33c | "Heightened (+1) The temporary Hit Points increase by 4." | scaling:dice-per-rank · effect:temp-hp | Rank 4: 16 | pf2e's formula | Cloud, world pf: Return the Favor cast by ZZ Witch L9 at rank 5 → 20 temporary Hit Points (12 at its own 3rd rank, +4 for each of two ranks above; pf2e's effect at the cast rank, `atCastRank`). | ✅ |

### WHX-34 Sheltering Wings

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-34a | "Trigger An ally moves through a square within 15 feet of you or uses an action that has the move trait." | economy:reaction · reach:allies · when:holder-acts | When an ally moves through a square within 15 feet of the witch, or uses a move action, she is offered Sheltering Wings | nothing |  | ☐ |
| WHX-34b | "You cause immense wings to sprout from your familiar." | reach:companion | Only with the witch's own familiar on the board | nothing |  | ☐ |
| WHX-34c | "Your familiar Flies up to 30 feet, though it must move toward the triggering ally." | effect:self-move · reach:companion | The familiar's token flies up to 30 feet, nearer the ally; a farther or away destination is refused | nothing |  | ☐ |
| WHX-34d | "If your familiar ends this movement adjacent to the triggering ally, it lands on their back; until the beginning of your next turn, the familiar automatically is carried by the ally, and its wings provide them cover." | when:mounted · effect:cover · ending:next-turn | Adjacent at the end: until the witch's next turn begins, the familiar's token moves with the ally and the ally has cover | nothing |  | ☐ |
| WHX-34e | "When the spell ends, the familiar hops off your ally into an adjacent square." | effect:self-move | As it ends the familiar's token is set in a square adjacent to the ally | nothing |  | ☐ |

### WHX-35 Unravel Knowledge

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-35a | "Your patron reaches into the target's mind, plucking out their past training like pulling a thread from a cloth." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, Will, sustained 1 minute; no table entry |  | ☐ |
| WHX-35b | "Choose a single action, activity, or spell you know the target can use, such as from seeing it previously or identifying the creature's capabilities with a Recall Knowledge check." | check:caster-choice | The caster picks one of the target's actions, activities or spells at the cast | nothing |  | ☐ |
| WHX-35c | "You could select, for example, the Strike action, the Disarm action, a dragon's breath, or the Haste spell if you were aware the target could use them." | — | Nothing to automate: examples | nothing |  | — |
| WHX-35d | "The target attempts a Will save." | check:save | The target saves from the card | pf2e's card rolls the save from the target row |  | ☐ |
| WHX-35e | "Success The target is unaffected." | check:save | Nothing | pf2e's card rolls the save from the target row |  | ☐ |
| WHX-35f | "Failure The target's memories of their ability grow foggy. The first time they use the chosen ability each round, they take 3d8 mental damage." | check:save · when:holder-acts · economy:once-per-round · effect:damage | The first use of the chosen ability each round deals the target 3d8 mental; a second use that round does not | nothing |  | ☐ |
| WHX-35g | "This ability is less effective if you choose an ability almost anyone can use; the target takes 3d4 mental damage instead if you choose a basic action (such as Strike, Stride, or Raise a Shield) or a skill action that can be used untrained (such as Demoralize or Hide)." | reach:filtered · effect:damage | A basic action or an untrained skill action deals 3d4 instead | nothing |  | ☐ |
| WHX-35h | "Critical Failure As failure, and the target takes a –2 status penalty to any check or DC for the ability the first time they use it each round." | check:save · effect:penalty · economy:once-per-round | As failure, and −2 status to the check or DC of that first use each round | pf2e's *Spell Effect: Unravel Knowledge* (a toggled −2 status on `all`), dragged and toggled by hand |  | ☐ |
| WHX-35i | "Heightened (+1) The damage increases by 1d8, or by 1d4 for a basic action or untrained skill action." | scaling:dice-per-rank · effect:damage | Rank 4: 4d8, or 4d4 | nothing |  | ☐ |

### WHX-36 Curse of Death

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-36a | "Your patron wraps a hand around your target's heart." | when:cast · reach:single · ending:sustained | Cast at one creature within 30 feet; lasts while Sustained, up to 1 minute | pf2e: 30 feet, 1 creature, Fortitude, sustained 1 minute; no table entry |  | ☐ |
| WHX-36b | "The target must attempt a Fortitude saving throw." | check:save | The target saves from the card | pf2e's card rolls the save from the target row |  | ☐ |
| WHX-36c | "Regardless of the result, the target is temporarily immune to all curses of death for 1 day." | ending:immunity-after | Any result leaves a 1-day immunity: a new Curse of Death at it, from anyone, does nothing | nothing |  | ☐ |
| WHX-36d | "Critical Success The target is unaffected." | check:save | Nothing | nothing |  | ☐ |
| WHX-36e | "Success The target is afflicted with the curse of death at stage 1, and the stage of the curse can't increase beyond stage 1." | check:save · effect:affliction | Stage 1, which a failed save can't raise | nothing — the `affliction` apply type (VS-59) has no stage cap |  | ☐ |
| WHX-36f | "Failure The target is afflicted with the curse of death at stage 1." | check:save · effect:affliction | Stage 1 | nothing |  | ☐ |
| WHX-36g | "Critical Failure The target is afflicted with the curse of death at stage 2" | check:save · effect:affliction | Stage 2 | nothing |  | ☐ |
| WHX-36h | "Curse of Death (curse, death, void) This curse ends when the spell ends" | effect:affliction · ending:sustained | The curse ends with the hex | nothing |  | ☐ |
| WHX-36i | "Stage 1 (max(4,(@item.rank)-1))d6[void] damage and Fatigued (1 round)" | effect:affliction · effect:damage · effect:condition | Stage 1: 4d6 void (rank 5) and fatigued; a save at each of its turn ends moves the stage | nothing |  | ☐ |
| WHX-36j | "Stage 2 (max(8,@item.rank+3))d6[void] damage and fatigued (1 round)" | effect:affliction · effect:damage · effect:condition | Stage 2: 8d6 void and fatigued | nothing |  | ☐ |
| WHX-36k | "Stage 3 (max(12,@item.rank+7))d6[void] damage and fatigued (1 round)" | effect:affliction · effect:damage · effect:condition | Stage 3: 12d6 void and fatigued | nothing |  | ☐ |
| WHX-36l | "Stage 4 death" | effect:affliction · effect:death | Stage 4: the target dies | nothing |  | ☐ |
| WHX-36m | "Heightened (+1) Increase the void damage taken on a success and during the first three stages of the curse by 1d6." | scaling:dice-per-rank · effect:damage | Rank 6: 5d6, 9d6, 13d6 | pf2e's `@item.rank` formulas in the stages |  | ☐ |

### WHX-37 Glacial Heart

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-37a | "Ice and bone-deep cold assail the target, freezing it from the inside out." | when:cast · reach:single | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37b | "The frosty assault deals 10d6 cold damage, subject to the target's Fortitude save." | check:save · effect:damage | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37c | "After the effects are resolved, the target is temporarily immune for 1 day." | ending:immunity-after | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37d | "Critical Success The target is unaffected." | check:save | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37e | "Success The target takes half damage and is slowed 1 for 1 round. The spell ends." | check:save · effect:damage · effect:condition | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37f | "Failure The target takes full damage, is Slowed 1, and must attempt a Fortitude save at the end of each of its turns; this ongoing save has the incapacitation trait." | check:save · effect:condition · when:turn-end · check:second-save | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37g | "On a failed save, the slowed condition increases by 1 (or 2 on a critical failure), to a maximum of slowed 4. On a success, the slowed condition decreases by 1." | effect:condition-climbs | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37h | "If at any point the slowed condition is reduced to 0, the spell ends." | ending:with-condition | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37i | "Once a creature's actions are reduced to 0 by this slowed condition, the creature is completely encased in ice." | effect:hold/hazard | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37j | "It continues making saves against glacial heart, possibly allowing it to reduce its slowed condition enough that it can act." | check:save | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37k | "This ice has Hardness 4 and 8 Hit Points, and its DC to Force Open is your spell DC." | effect:hold/hazard | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37l | "Breaking the ice frees the creature and ends the spell." | ending:zero-hp | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37m | "If someone other than the target breaks the ice from outside, the target is Stunned 1 and takes any damage dealt by the breaking effect in excess of the ice's Hit Points." | effect:condition · effect:damage | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37n | "Critical Failure As failure, but the target takes double damage and is initially Slowed 2." | check:save · effect:damage · effect:condition | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |
| WHX-37o | "Heightened (+1) Increase the cold damage by 2d6." | scaling:dice-per-rank | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — legacy item |  | — |

### WHX-38 Over the Coals

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-38a | "You accuse the target of breaking its word to you and invoke the wrath of your patron to claim what's due, demanding the target pay you in currency, fulfill an order, or stand down." | when:cast · reach:single · effect:gm-note | Cast at one creature within 120 feet; the demand is asked at the cast and whispered to the GM | pf2e: 120 feet, 1 creature, Will, duration "varies"; no table entry |  | ☐ |
| WHX-38b | "The demand can't be obviously self-destructive, or the spell fails." | effect:gm-note | Nothing to automate: whether a demand is self-destructive is the GM's ruling | nothing |  | — |
| WHX-38c | "If the target resists, you take your payment from its life force." | — | Nothing to automate: a summary of the degrees below | nothing |  | — |
| WHX-38d | "The target must attempt a Will save." | check:save | The target saves from the card | pf2e's card rolls the save from the target row |  | ☐ |
| WHX-38e | "Regardless of the result of its save, the target is temporarily immune for 1 day." | ending:immunity-after | Any result leaves a 1-day immunity: a new Over the Coals at it does nothing | nothing |  | ☐ |
| WHX-38f | "Critical Success The target is unaffected and is immune to your pact broker cantrips for 1 day." | check:save · ending:immunity-after | Nothing, and for 1 day this witch's Pact Broker at it does nothing | nothing |  | ☐ |
| WHX-38g | "Success If the target doesn't comply with your request by the end of its next turn, it takes 3d8[persistent,void] damage." | check:save · when:turn-end · effect:persistent · effect:gm-note | At the end of the target's next turn the GM is asked whether it complied; no → 3d8 persistent void | nothing |  | ☐ |
| WHX-38h | "If it later complies, the spell automatically ends." | effect:gm-note | A control on the hex lets the GM mark it complied, which ends the hex and its persistent damage | nothing |  | ☐ |
| WHX-38i | "Failure As success, but if the target doesn't comply, it is Drained 1 and takes 6d8[persistent,void] damage." | check:save · effect:condition · effect:persistent | Not complied: drained 1 and 6d8 persistent void | nothing |  | ☐ |
| WHX-38j | "Critical Failure As success, but if the target doesn't comply, it is Drained 2 and Doomed 1, and takes 6d8[persistent,void] damage." | check:save · effect:condition · effect:persistent | Not complied: drained 2, doomed 1 and 6d8 persistent void | nothing |  | ☐ |
| WHX-38k | "Even if the target completes your commands later, the spell doesn't end until all the conditions end." | ending:with-condition | On a failure or worse, complying later doesn't end the hex; it ends when the drained, doomed and persistent damage have all gone | nothing |  | ☐ |
| WHX-38l | "Heightened (9th) You can target up to two creatures." | scaling:targets-per-rank · reach:up-to-n | Rank 9: up to two targets, each with its own demand and save | pf2e: no heightening on the spell |  | ☐ |

### WHX-39 Restorative Moment

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WHX-39a | "Your patron weaves the threads of time around the target, giving them some of the benefits of a day's passage." | when:cast · reach:single | Cast at one creature within 30 feet | pf2e: 30 feet, 1 creature, no duration; no table entry | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: Restorative Moment at ZZ Witch L1: cast and landed (Focus 3 → 2). | ✅ |
| WHX-39b | "The target decreases the values of any Doomed and Drained conditions it has by 1" | effect:condition-removed | The target's doomed and drained each drop by 1 | nothing | Cloud, world pf, ZZ Witch L9's Restorative Moment at ZZ Witch L1 (doomed 2, drained 2): doomed 1, drained 1 after | ✅ |
| WHX-39c | "and can immediately attempt one saving throw against each affliction it has with a stage length of 1 day or less." | check:save · effect:cleanse | Each affliction it has with a stage of 1 day or less rolls one save at once, moving its stage as that affliction's own save would | nothing — `Affliction.recover` (`riders/affliction.mjs`, VS-59f) is the precedent | Same cast, L1 carrying two of this module's afflictions at stage 2: ZZ Pox (stages a round long) rolled its Fortitude at once — a critical success, "recovers from ZZ Pox"; ZZ Rot (stages a week long) was not rolled and stayed at stage 2 (control) (`affliction-saves`) | ✅ |
| WHX-39d | "The target is then temporarily immune for 1 day." | ending:immunity-after | A 1-day immunity: a new Restorative Moment on it does nothing | nothing | Cloud, world pf, ZZ Witch L9 (rank-5 hexes), out of an encounter: the target carries *immune to Restorative Moment* after; before the cast it had none. | ✅ |
