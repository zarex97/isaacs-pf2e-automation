# Clauses — Witch: archetypes

*The Witch multiclass archetype and the Seneschal Witch class archetype, 16 items, broken into **clauses**. A dedication's familiar and patron follow the class's own rules (`witch-class.md`, `witch-patrons-lessons.md`). Every clause starts ☐.*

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
| ☐ | 20 |
| ✅ | 52 |
| ⚠️ | 0 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 11 |
| **Total** | **83** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| WIA-01 | `witch-dedication` | Witch Dedication (2nd) | pf2e |
| WIA-02 | `basic-witch-spellcasting` | Basic Witch Spellcasting (4th) | pf2e |
| WIA-03 | `basic-witchcraft` | Basic Witchcraft (4th) | pf2e |
| WIA-04 | `advanced-witchcraft` | Advanced Witchcraft (6th) | pf2e |
| WIA-05 | `patrons-breadth` | Patron's Breadth (8th) | pf2e |
| WIA-06 | `expert-witch-spellcasting` | Expert Witch Spellcasting (12th) | pf2e |
| WIA-07 | `master-witch-spellcasting` | Master Witch Spellcasting (18th) | pf2e |
| WIA-08 | `seneschal-witch-dedication` | Seneschal Witch Dedication (2nd) | pf2e |
| WIA-09 | `patrons-glamour` | Patron's Glamour (4th) | pf2e |
| WIA-10 | `seneschal-spell` | Seneschal Spell (4th) | pf2e · trait:spellshape |
| WIA-11 | `multifaceted-will` | Multifaceted Will (6th) | pf2e |
| WIA-12 | `spiritual-secret` | Spiritual Secret (6th) | pf2e · trait:spellshape |
| WIA-13 | `watcher-on-the-wall` | Watcher on the Wall (8th) | pf2e |
| WIA-14 | `patrons-whisper` | Patron's Whisper (10th) | pf2e |
| WIA-15 | `unstable-patronage` | Unstable Patronage (14th) | pf2e |
| WIA-16 | `patron-reborn` | Patron Reborn (20th) | pf2e |

### WIA-01 Witch Dedication

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-01a | "You cast spells like a witch." | effect:spellcasting-entry | Taking the feat puts a prepared witch spellcasting entry for the archetype on the sheet, made once and never duplicated | nothing — pf2e creates no spellcasting entry for a dedication; the player makes one by hand | Cloud, world pf, a fresh level-8 character with no class (ZZ Witch Dedicant) taking Witch Dedication (patron: Spinner of Threads): one prepared entry made by itself, *Familiar's Spells (Occult)*; later syncs kept the same one (2 more feats, no second entry). | ✅ |
| WIA-01b | "Choose a Patron" | effect:feature-granted | A choice of the remastered patrons opens, never Seneschal (a class archetype), and the one chosen is granted | pf2e: `ChoiceSet` on `item:tag:witch-patron` and not `item:tag:class-archetype`, then `GrantItem` of the selection | Cloud, world pf, a fresh 6th-level character with no class (ZZ Witch Dedicant2) taking Witch Dedication: asked for a patron among the 16 (Baba Yaga … Wilding Steward), Seneschal not offered; the one chosen (Spinner of Threads) on the sheet. | ✅ |
| WIA-01c | "you gain a familiar" | effect:companion | A pf2e familiar actor linked to the dedicant (`system.master.id`) is made if missing, and kept as the class's familiar is: replaced at the night's rest after it dies, keeping its spells | partial: pf2e `GrantItem` of Familiar (Witch), which grants the Pet feat — no familiar actor is made, linked or replaced | Cloud, world pf, a fresh level-8 character with no class (ZZ Witch Dedicant) taking Witch Dedication (patron: Spinner of Threads): "ZZ Witch Dedicant's Familiar" made by itself, a pf2e familiar with the dedicant as master (`keepsFamiliar` through Familiar (Witch)). | ✅ |
| WIA-01d | "with two common cantrips of your choice from your chosen patron's tradition" | effect:feature-granted | As the familiar is made, the dedicant picks two common cantrips of the patron's tradition, and the familiar knows them; an uncommon cantrip or one of another tradition is not offered | nothing | Cloud, world pf, a fresh 6th-level character with no class (ZZ Witch Dedicant2) taking Witch Dedication: as the familiar was made, asked for 2 cantrips (36 common occult offered); the familiar knew those 2, nothing more (`keepsFamiliar.learns: { cantrips: 2 }`, merged over Familiar (Witch)'s by `overrides`). Before the fix the dedicant was asked a witch's 10 and 5. | ✅ |
| WIA-01e | "but aside from the tradition, you don't gain any other effects the patron would usually grant" | — | The dedicant gets the patron's tradition and nothing else from it: no hex cantrip, no familiar-learned spell, no patron familiar ability on the familiar — including from the patrons' rules patches | pf2e: the patron's hex-description `ItemAlteration` is predicated `class:witch`; the rules patches that add the patron's hex, spell and familiar ability must be predicated `class:witch` too | Cloud, world pf, a fresh level-8 character with no class (ZZ Witch Dedicant) taking Witch Dedication (patron: Spinner of Threads): tradition occult (`aliases.witch`), and no hex cantrip, no focus entry, no spell and no patron ability on the familiar (the patron's grants predicated `class:witch`). Control: the full witches got all three from the same patron (WPL-12c/d/e). | ✅ |
| WIA-01f | "Your familiar gains the normal number of abilities for a familiar instead of those a witch familiar normally gets." | effect:companion | The dedicant's familiar takes 2 familiar abilities a day, whatever the level; a third pick is refused | pf2e: the Pet feat's `ActiveEffectLike` upgrade `familiarAbilities` 2; Familiar (Witch)'s `2 + min(3, floor(level / 6))` is predicated `class:witch` — the count is shown, never enforced | Cloud, world pf, a fresh level-8 character with no class (ZZ Witch Dedicant) taking Witch Dedication (patron: Spinner of Threads): `familiarAbilities` 2 at 8th (the witch's extras are `class:witch`); the count gate reads it. | ✅ |
| WIA-01g | "You gain the Cast a Spell activity." | effect:feature-granted | Spells in the archetype entry are cast through the entry, so they reach the cast pipeline (area targeting, frequency, the one-hex limit) | nothing — the entry WIA-01a needs does not exist | The kept entry is a pf2e prepared spellcasting entry, so a cast from it goes through `spellcasting.cast` and the cast pipeline. Cloud, world pf, ZZ Witch Dedicant2: Approximate prepared in "Familiar's Spells (Occult)" (Int) and cast from the entry reached a probe stage registered on `castPipeline` at priority 1, which saw the spell with the entry's id and refused it — nothing was posted. Control: the same spell posted by `toMessage` (no Cast a Spell) never reached the stage, and posted its card | ✅ |
| WIA-01h | "You can prepare one cantrip each day from your familiar." | effect:spellcasting-entry · economy:requires · when:preparations | The archetype entry has one cantrip slot; preparing a cantrip the familiar does not know is refused, and so is a second cantrip | nothing | Cloud, world pf, a fresh level-8 character with no class (ZZ Witch Dedicant) taking Witch Dedication (patron: Spinner of Threads): the archetype entry has one cantrip slot and no ranked slots (`keepsFamiliar.slots: "archetype"`); the familiar's preparation gate applies to it as to every kept entry. | ✅ |
| WIA-01i | "You're trained in the spell attack modifier and spell DC statistics." | effect:proficiency | The archetype entry's spell attack and spell DC read trained (level + 2 + Intelligence) on a character with no other spellcasting | nothing — the feat raises no spellcasting proficiency | Cloud, world pf, a fresh 6th-level character with no class (ZZ Witch Dedicant2) taking Witch Dedication: the archetype entry trained: DC 18 at 6th (10 + 6 + 2, Int +0); no other spellcasting. | ✅ |
| WIA-01j | "Your key spellcasting attribute for witch archetype spells is Intelligence" | effect:spellcasting-entry | The archetype entry's attribute is Intelligence | nothing | Cloud, world pf, a fresh level-8 character with no class (ZZ Witch Dedicant) taking Witch Dedication (patron: Spinner of Threads): the entry's attribute is Intelligence. | ✅ |
| WIA-01k | "and they are witch spells of your patron's tradition" | effect:spellcasting-entry | The archetype entry's tradition is the patron's (`system.proficiencies.aliases.witch`), and its spells count as witch spells (Witch's Charge, Spiritual Secret, Basic Witchcraft's feats see them) | partial: the patron item sets `proficiencies.aliases.witch` to its tradition — no entry reads it | Cloud, world pf, a fresh level-8 character with no class (ZZ Witch Dedicant) taking Witch Dedication (patron: Spinner of Threads): the entry's tradition is occult, the patron's. | ✅ |
| WIA-01l | "You become trained in the skill associated with the patron's tradition" | effect:proficiency | The patron's skill reads trained, never lowering a higher rank | pf2e: the patron item's `ActiveEffectLike` upgrade on its skill rank, 1 | Cloud, world pf, a fresh 6th-level character with no class (ZZ Witch Dedicant2) taking Witch Dedication: Occultism trained (the patron's skill), from untrained. | ✅ |
| WIA-01m | "if you were already trained in it, you instead become trained in a skill of your choice." | effect:proficiency | A dedicant already trained in the patron's skill is asked for another untrained skill, which becomes trained | nothing — pf2e's upgrade is a no-op on a trained skill, and nothing asks | New key `ifTrainedChoose: { skill: "granted" }` on `witch-dedication`: the ranks are taken before the item arrives; the patron it granted trains Occultism (its `ActiveEffectLike` upgrade); with Occultism trained before, the user picks among the untrained skills and an upgrade to trained is written onto the dedication. Cloud, world pf, ZZ Witch Dedicant2 with Occultism trained: taking Witch Dedication (Spinner of Threads) asked "You were already trained in Occultism" with the 15 untrained skills (Occultism not among them); Crafting chosen went 0 → 1. Control: the same with Occultism untrained asked nothing, Occultism 0 → 1 from the patron, Crafting stayed 0; removing the dedication took Crafting back to 0 | ✅ |

### WIA-02 Basic Witch Spellcasting

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-02a | "You gain the Basic Spellcasting Feat benefits." | effect:spellcasting-entry · scaling:from-level | The archetype entry gains one 1st-rank slot at 4th level, one 2nd-rank at 6th and one 3rd-rank at 8th, and none earlier | nothing — the feat has no rules, and pf2e adds no slots | Cloud, world pf, a fresh level-8 character with no class (ZZ Witch Dedicant) taking Witch Dedication (patron: Spinner of Threads): Basic Witch Spellcasting taken at 8th → one slot each of ranks 1, 2 and 3 (`spellcastingBenefit: basic`); before it, the cantrip alone. | ✅ |
| WIA-02b | "Each time you gain a spell slot of a new rank from the witch archetype" | scaling:from-level | The familiar is offered new spells each time the archetype entry gains a slot of a rank it had none of, and at no other level | nothing | `keepsFamiliar.learns.perNewRank` — each rank the kept entry has a slot of, not yet asked, is asked once; the ranks asked are kept on the familiar (`ranksAsked`). Cloud, world pf, ZZ Witch Dedicant2 (L6, Witch Dedication, cantrips asked): taking Basic Witch Spellcasting gave slot1 and slot2 and asked rank 1 (77 occult spells offered) and rank 2 (98); level 8 gave slot3 and asked rank 3 (76); `ranksAsked` [1,2,3]. Control: the dedication alone, with no ranked slot, asked only its cantrips; setting level 8 a second time asked nothing more | ✅ |
| WIA-02c | "add two common spells of that rank to your familiar." | effect:feature-granted | The dedicant picks two common spells of that rank, of the patron's tradition, and the familiar knows them | nothing | `perNewRank: 2` on `witch-dedication`; the ask offers common spells of the entry's tradition at that rank only, and the picks go into the kept entry and onto the familiar. Same drive: two picks per rank, the familiar's `spells` went to 8 (2 cantrips + 2 each of ranks 1–3); the asks for ranks 1, 2 and 3 offered 77, 98 and 76 occult spells, none of another rank. Control: before Basic Witch Spellcasting the familiar knew only its 2 cantrips | ✅ |

### WIA-03 Basic Witchcraft

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-03a | "You gain a 1st- or 2nd-level witch feat of your choice." | effect:feature-granted | A choice of witch class feats of level 2 or lower opens, and the one chosen is granted | pf2e: `ChoiceSet` (class feats, `item:trait:witch`, level ≤ 2) + `GrantItem` | Cloud, world pf, a fresh 6th-level character with no class (ZZ Witch Dedicant2) taking Witch Dedication: Basic Witchcraft opened a choice of witch class feats of 2nd level or lower (Basic Lesson, Cackle, Cantrip Expansion, …) and granted the one chosen (Basic Lesson). | ✅ |
| WIA-03b | "You can select three familiar abilities for your familiar each day, instead of two." | effect:companion · when:preparations | The dedicant's familiar takes 3 familiar abilities a day; a fourth pick is refused | partial: pf2e `ActiveEffectLike` upgrade `familiarAbilities` 3 — shown, never enforced | Cloud, world pf, a fresh 6th-level character with no class (ZZ Witch Dedicant2) taking Witch Dedication: `familiarAbilities` 2 after the dedication, 3 after Basic Witchcraft; the count gate reads it. | ✅ |

### WIA-04 Advanced Witchcraft

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-04a | "You gain one witch feat." | effect:feature-granted | A choice of witch class feats opens and the one chosen is granted | nothing — the feat has no rules in pf2e; INA-04a's rules patch (a `ChoiceSet` + `GrantItem`) is the precedent | A rules patch adds a ChoiceSet of witch class feats and a GrantItem of the answer. Cloud, world pf, ZZ Witch Dedicant2 at 8th level: adding Advanced Witchcraft opened the choice (18 witch feats) and granted Basic Lesson (`grantedBy` the feat), whose own lesson choice then opened. Control: pf2e's feat alone has no rules — before the patch nothing opened (WIA-04a's precedent INA-04a, same mechanism) | ✅ |
| WIA-04b | "For the purpose of meeting its prerequisites, your witch level is equal to half your character level." | scaling:from-level | The choice offers witch feats up to half the character's level only (an 8th-level character: 4th-level feats) | nothing — `self:half-level:<n>` (INA-04b) is the filter to use | Filter `{lte: [item:level, self:half-level]}`. At 8th level 18 feats were offered — exactly the witch class feats of level 4 or lower in the compendium; control at 6th level: 13 offered, the count of level 3 or lower (pf2e has no 3rd-level witch feats, so the same as level 2) | ✅ |
| WIA-04c | "You can select this feat more than once." | — | The feat can be taken again at a later archetype slot | pf2e: `maxTakable` null, which pf2e makes Infinity | pf2e's `maxTakable` lets the feat be added again. Same drive: a second copy added at 8th level stood beside the first (2 copies), each with its own grant | ✅ |
| WIA-04d | "Each time you select it, you gain another witch feat." | effect:feature-granted | Each copy opens its own choice, without the feats already taken, and grants its own feat | nothing | Each copy carries its own ChoiceSet flag and GrantItem. Same drive: the second copy's choice offered 17 — the 18 less Basic Lesson, already taken — and granted Cackle; the first copy's Basic Lesson stayed granted by the first. Control: the first copy at the same level offered 18 | ✅ |

### WIA-05 Patron's Breadth

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-05a | "You can cast more spells each day." | — | Nothing to automate: it summarises WIA-05b | nothing |  | — |
| WIA-05b | "Increase the spell slots you gain from witch archetype feats by 1 for each spell rank other than your two highest spell ranks." | effect:spellcasting-entry · scaling:from-level | Every rank of the archetype entry below its two highest has two slots, and the two highest keep one; a new rank moves the extra slot down with it | nothing — the feat has no rules | Cloud, world pf, a fresh level-8 character with no class (ZZ Witch Dedicant) taking Witch Dedication (patron: Spinner of Threads): Patron's Breadth taken with ranks 1–3 → rank 1 has 2 slots, ranks 2 and 3 (the two highest) keep 1 (`spellcastingBreadth`). | ✅ |

### WIA-06 Expert Witch Spellcasting

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-06a | "You gain the Expert Spellcasting Feat benefits." | effect:spellcasting-entry · effect:proficiency · scaling:from-level | The archetype entry's spell attack and DC read expert, and it gains one 4th-rank slot at 12th level, 5th-rank at 14th and 6th-rank at 16th | nothing — the feat has no rules | Cloud, world pf, ZZ Witch Dedicant (Witch Dedication, Basic, Patron's Breadth): Expert Witch Spellcasting → spellcasting and the archetype entry expert (rank 1 → 2, the module's rules patch); at 16th the entry has ranks 4, 5 and 6 (Breadth doubling all but the two highest: 4 has 2, 5 and 6 have 1). Control: at 8th, none above 3rd. | ✅ |

### WIA-07 Master Witch Spellcasting

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-07a | "You gain the Master Spellcasting Feat benefits." | effect:spellcasting-entry · effect:proficiency · scaling:from-level | The archetype entry's spell attack and DC read master, and it gains one 7th-rank slot at 18th level and 8th-rank at 20th | nothing — the feat has no rules | Cloud, world pf, ZZ Witch Dedicant (Witch Dedication, Basic, Patron's Breadth): Master Witch Spellcasting → rank 3 (master); at 20th ranks 7 and 8 appear (1 each, the two highest); back at 8th they go. | ✅ |

### WIA-08 Seneschal Witch Dedication

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-08a | "You gain the Witch's Charge feat" | effect:feature-granted | Witch's Charge is on the sheet, and works as the class feat does | pf2e: `GrantItem` of Witch's Charge (the dedication itself granted by the Seneschal class feature at level ≥ 2) | pf2e's Seneschal class feature grants the dedication at 2nd level, which grants Witch's Charge; the module's `designatesCharge` makes it work. Cloud, world pf, ZZ Seneschal (a clone of ZZ Witch L9 given pf2e's Seneschal feature): `seneschal-witch-dedication` granted by `seneschal`, `witchs-charge` granted by the dedication; Rest for the Night asked "ZZ Seneschal's charge" and kept the answer, as the class feat does. Control: the same character before the feature had no dedication | ✅ |
| WIA-08b | "but can't choose your familiar or another creature with the minion trait as a charge" | economy:requires · reach:filtered | Designating a charge at the night's rest never offers the seneschal's familiar or a minion, and naming one is refused | nothing — and a pf2e familiar has no traits, so it is recognised by its actor type | `designatesCharge.excludes: ["familiar", "minion"]` on `seneschal-witch-dedication` (a familiar known by its actor type; a minion by its trait); an answer outside the offered list is dropped. Same drive: the seneschal's charge ask offered 94 creatures, no familiar (its own among them) and neither ZZ Minion (an NPC with the minion trait) nor the construct companion. Control: ZZ Witch L9 (Witch's Charge, no exclusion) was offered 99, the three familiars, the construct and ZZ Minion, and could keep ZZ Minion | ✅ |
| WIA-08c | "When you cast or Sustain manifest will" | when:cast · when:sustain | The choice is offered on the cast of Manifest Will and on each of its Sustains, and on no other spell | nothing | `centersOnCharge: { spell: "manifest-will", within: 30, effect: <Aura: Manifest Will> }`, a cast-pipeline after-stage on the spell door and on the sustain action's door. Cloud, world pf, ZZ Seneschal with ZZ Witch L9 as charge 10 feet away: the cast of Manifest Will asked "where it stands" (Yourself, ZZ Witch L9), and each of two Sustains (pf2e's granted Sustain Manifest Will) asked again. Control: the seneschal's Patron's Puppet cast with the charge just as near asked nothing | ✅ |
| WIA-08d | "as long as your charge is within 30 feet" | economy:requires | The choice is offered only while the charge's token is within 30 feet of the seneschal's | nothing | The ask offers only charges whose token is within `within` feet, and none is asked with no charge in reach. Same drive: with the charge 10 feet away the ask offered her; moved to 40 feet, the cast asked nothing and the aura stayed on the seneschal | ✅ |
| WIA-08e | "you can choose to center the spell's emanation on your charge instead of yourself." | area:from-target · area:aura/pf2e · check:caster-choice | Taken, the 10-foot Manifest Will aura is centred on the charge's token and moves with it; the seneschal's concealment and the turn-start effects read from there | nothing — pf2e's *Aura: Manifest Will* always goes on the caster | Taken, the aura effect (pf2e's *Aura: Manifest Will*, carrying the `Aura` rule) is moved onto the charge, kept tied by `withEffect` to the seneschal's spell. Same drive: centred on ZZ Witch L9, the effect and the `manifest-will` aura (`actor.auras`) were hers and no longer the seneschal's; a Sustain choosing Yourself moved it back (aura on the seneschal, off the charge), another moved it to her again; ending the seneschal's Manifest Will removed it from the charge. Control: cast with the charge out of reach, the aura was the seneschal's | ✅ |

### WIA-09 Patron's Glamour

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-09a | "you can temporarily disguise yourself as your missing patron" | — | Nothing to automate: it summarises WIA-09b–d | nothing |  | — |
| WIA-09b | "You gain Illusory Disguise as an innate spell of your patron's tradition" | effect:feature-granted | An innate entry of the former patron's tradition holds Illusory Disguise, cast through the entry | nothing — the feat has no rules | `grantsSpells.innate: ["illusory-disguise"]` on `patrons-glamour`: an innate entry of the holder's witch tradition, made if missing, holds it (once a day, pf2e's innate `uses`). Cloud, world pf, ZZ Seneschal (patron Starless Shadow): taking Patron's Glamour made "Granted Innate Spells (Occult)" with Illusory Disguise, uses 1/1; cast through the entry it reached a cast-pipeline probe stage from that entry. Control: before the feat, no innate entry | ✅ |
| WIA-09c | "automatically heightened to the rank of your witch cantrips" | scaling:from-level | The innate Illusory Disguise is cast at half the character's level rounded up, and rises with it | nothing | `innateHeighten: "cantrip"`: the granted copy's `heightenedLevel` is the holder's cantrip rank, rewritten at every sync. Same drive: at 9th the spell read rank 5 (base 1); raised to 11th, rank 6, and the cast went out at rank 6; back to 9th, rank 5. Control: Message, granted without `innateHeighten`, keeps pf2e's own cantrip heightening | ✅ |
| WIA-09d | "but you can use it only to disguise yourself as the humanoid representation of your patron" | reach:self | The spell targets the caster only; what the patron looks like is the table's | nothing | `grantsSpells.flags` writes `requires: { targetsSelf: true }` onto the granted copy, and the requires stage refuses a target other than the caster. Same drive: Illusory Disguise with ZZ Witch L9 targeted was refused ("Illusory Disguise can target only you."), nothing posted and the day's use kept; targeting the seneschal it was cast and the use spent (1 → 0). pf2e's remastered spell itself says "1 willing creature" at 30 feet, so without the flag any target passed | ✅ |
| WIA-09e | "Detection spells of lower rank than this illusory disguise give your patron's information rather than your own." | effect:gm-note | When a detection spell of lower rank than the disguise targets the disguised seneschal, the GM is whispered that it reads the patron's information | nothing |  | ☐ |

### WIA-10 Seneschal Spell

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-10a | "Frequency once per hour" | economy:frequency | A second use within an hour is refused; it refills after an hour of world time | partial: pf2e `frequency` 1 per `PT1H`, but the spellshape is a `RollOption` toggle on the spellcasting tab, so no use card spends it, and `economy/frequency-guard.mjs` never sees it | pf2e's frequency (1 per PT1H), spent by the sheet's use button and guarded by the frequency guard; the recharge refills it. Cloud, world pf, ZZ Seneschal with Seneschal Spell: the use posted, frequency 1 → 0; a second use was refused ("Seneschal Spell: no uses left (1 per hour)"); an hour of world time on, the use posted again | ✅ |
| WIA-10b | "You can channel even complex spells through your connection to your charge." | — | Nothing to automate: it summarises WIA-10c–g | nothing |  | — |
| WIA-10c | "If your next action is to Cast a Spell" | when:next-action | The spellshape applies to the very next cast and is spent by it | partial: pf2e `RollOption` toggle `spellshape:seneschal-spell`, left on until switched off by hand | `spellshape: { toggle: true, … }` on `seneschal-spell`: the use arms the next use only, and pf2e's toggle (`spellshape:seneschal-spell`) is on while armed. Same drive: armed, the next Cast a Spell (Fear) took the shape and spent it (`spentBy`); the use after it switched the toggle off. Control: Fear cast with nothing armed took no shape | ✅ |
| WIA-10d | "and your charge is within 30 feet" | economy:requires | The use is refused unless the charge's token is within 30 feet | nothing | `spellshape.requiresCharge: 30`, a before stage on the use: refused with no charge within 30 feet. Same drive: with ZZ Witch L9 (the charge) 25 feet off the use posted; moved 50 feet off, it was refused ("Seneschal Spell needs your charge within 30 feet.") and nothing armed | ✅ |
| WIA-10e | "you can have the spell originate from your charge instead" | area:from-target | The spell's range, line of effect and area are measured from the charge's token, not the seneschal's | nothing — an origin resolver (`registerOriginResolver`, `fromDependent`) is the precedent | `spellshape.origin: "charge"`: an origin resolver gives area targeting the nearest charge within reach as the shaped spell's origin, for range, line of effect and area. Same drive, the seneschal 45 feet from the dummy and the charge 20 feet from it: unshaped, Fear on the dummy was stopped by the range check ("beyond 30 ft. Cast anyway?"); shaped, it was cast with no range question | ✅ |
| WIA-10f | "That creature can use their reaction to roughly complete the spell's incantation" | economy:reaction | The charge's owner is offered the reaction on the cast, and taking it spends the charge's reaction | nothing — pf2e adds only a description note to the spell | `spellshape.incantation`: on the shaped cast the nearest charge's owner is asked; taken, the charge's reaction is spent (`reactionSpent`, in an encounter). Same drive: the shaped cast asked "Spend ZZ Witch L9's reaction to roughly complete its incantation"; in an encounter, taken, the charge's reaction was marked spent, and a second shaped cast in the same encounter did not ask again | ✅ |
| WIA-10g | "which gives the spell the subtle trait for you (but not for them)" | effect:trait-gained | With the reaction taken, the cast carries the subtle trait; without it, it does not | nothing | Taken, the option `seneschal-spell:incantation` is set on the caster for the cast and lifted after it; a rules patch on Seneschal Spell adds `subtle` to spells while it and the toggle hold. Same drive: the shaped cast with the reaction taken posted a card with the Subtle trait tag; the same shaped cast declined posted none (its card mentions "subtle" only in the feat's description). Control: unshaped Fear, no Subtle | ✅ |
| WIA-10h | "as the manifestation appears solely around your charge" | — | Nothing to automate: the reason for WIA-10g | nothing |  | — |
| WIA-10i | "If you use any action (including free actions and reactions) other than casting a spell directly after, you waste the benefits of the spellshape action." | when:next-action | Any other action first clears the spellshape, its hourly use spent | nothing — pf2e's toggle stays on | The shared spellshape stage: any other use first wastes it and switches the toggle off. Same drive: armed, then Sense your Charge → "Seneschal Spell is wasted", flag gone, toggle off | ✅ |
| WIA-10j | "The benefit is also lost if your turn ends before you cast the spell." | ending:next-turn | At the end of the seneschal's turn an unspent spellshape is cleared | nothing | The turn's end clears an unspent shape and its toggle. Same drive, in an encounter: armed on the seneschal's turn (flag and toggle on); `nextTurn` → both off | ✅ |

### WIA-11 Multifaceted Will

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-11a | "When you cast or Sustain Manifest Will" | when:cast · when:sustain | The tradition is asked on the cast of Manifest Will and again on each Sustain | partial: pf2e's aura `RollOption` is a toggle on the spellcasting tab, set by hand at any time |  | ☐ |
| WIA-11b | "you can choose any tradition's manifestation" | check:caster-choice | All four traditions are offered, whatever the seneschal's own tradition; the chosen one drives the aura's turn-start effect | pf2e: `ItemAlteration` tags Manifest Will `multifaceted-will`, which opens every suboption of the aura's tradition toggle |  | ☐ |
| WIA-11c | "While the spell is active, you and allies in its area" | area:aura/pf2e · reach:allies · when:while-inside | The seneschal and each ally inside the emanation carry the effect, and lose it on leaving or when the spell ends | pf2e: the aura's `effects` grant *Effect: Multifaceted Will* to allies (the aura's owner included) |  | ☐ |
| WIA-11d | "gain a +1 status bonus to saves against spells with that tradition trait." | effect:bonus | A save against a spell of the chosen tradition gets +1 status; a save against another tradition's spell does not | partial: pf2e `FlatModifier` +1 status on `saving-throw`, predicated `spellcasting:tradition:<chosen>` — whether a save against a spell carries that option is for the drive |  | ☐ |

### WIA-12 Spiritual Secret

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-12a | "Frequency once per hour" | economy:frequency | A second use within an hour is refused; it refills after an hour of world time | partial: pf2e `frequency` 1 per `PT1H`, but the spellshape is a toggle that no use card spends | pf2e's frequency (1 per PT1H) is spent by the sheet's use button; the frequency guard refuses at 0, and the module's recharge refills it. Cloud, world pf, ZZ Seneschal with Spiritual Secret: the sheet's use posted the card, frequency 1 → 0; a second use was refused ("no uses left (1 per hour)"); one hour of world time on, frequency 1, and the next use posted | ✅ |
| WIA-12b | "If your next action is to cast a witch cantrip or witch spell that deals damage" | when:next-action · economy:requires | The spellshape reaches only the very next cast, and only a witch spell or cantrip that deals damage; on another spell it is refused | partial: pf2e `RollOption` toggle `spellshape:spiritual-secret`, left on by hand and unfiltered | `spellshape: { toggle: true, requiresSpell: { damaging: true, tradition: "witch" } }`: the next cast must be a damaging spell of the witch tradition, else refused with the shape kept. Same drive: armed, Fear (occult, no damage) was refused ("shapes only the spells it names: not Fear"), the shape still armed; Chilling Darkness (occult, cold) was cast and took it. Control: armed and followed by another action (Sense your Charge), the shape was wasted instead | ✅ |
| WIA-12c | "it deals spirit damage instead of its normal type" | effect:damage-type | The spell's damage rolls as spirit | pf2e: `DamageAlteration` override `damage-type` spirit on `spell-damage` while toggled | Arming switches pf2e's merged spellshape toggle on with Spiritual Secret's suboption (`spellshape:spiritual-secret`), so its `DamageAlteration` reaches the damage rolled from the card. Same drive: the shaped Chilling Darkness rolled spirit damage from its card. Control: the same spell cast unshaped rolled cold | ✅ |
| WIA-12d | "It also loses any traits related to its damage, such as the fire or mental trait" | effect:trait-gained | The cast no longer carries its damage-type trait (fire, cold, mental …) | nothing — pf2e only adds traits | The module's rules patch removes the damage-type trait while `spellshape:spiritual-secret` holds. Same drive: the shaped cast's card carried no `cold` trait. Control: unshaped, the card carried `cold` | ✅ |
| WIA-12e | "and gains the sanctified and spirit traits instead" | effect:trait-gained | The cast carries the sanctified and spirit traits | pf2e: two `ItemAlteration` adding `sanctified` and `spirit` while toggled | pf2e's two `ItemAlteration`s, live because the toggle is on. Same drive: the shaped cast's traits were attack, concentrate, darkness, manipulate, unholy, sanctified, spirit. Control: unshaped, neither sanctified nor spirit | ✅ |
| WIA-12f | "If you use any action (including free actions and reactions) other than casting a spell directly after, you waste the benefits of the spellshape action." | when:next-action | Any other action first clears the spellshape, its hourly use spent | nothing — pf2e's toggle stays on | Any other use first wastes it, and the toggle goes off; the spell that took it keeps the toggle on through its damage, and the use after it switches it off. Same drive: armed, then Sense your Charge → "Spiritual Secret is wasted", flag gone, toggle off; after the shaped cast and its damage, Sense your Charge switched the toggle off | ✅ |
| WIA-12g | "The benefit is also lost if your turn ends before you cast the spell." | ending:next-turn | At the end of the seneschal's turn an unspent spellshape is cleared | nothing | The turn's end (`pf2e.endTurn`) clears an unspent shape and its toggle. Same drive, in an encounter: armed on the seneschal's turn (flag and toggle on); `nextTurn` → both off. Control: before the turn ended both were still on | ✅ |

### WIA-13 Watcher on the Wall

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-13a | "You claim a patron's symbol that you can etch onto any surface." | — | Nothing to automate: it introduces WIA-13b | nothing |  | — |
| WIA-13b | "Etch a symbol onto an adjacent surface" | area:lingering · area:placed-only · economy:requires | The use places the symbol as a marker on a square adjacent to the seneschal; a square farther off is refused | nothing — the feat has no rules |  | ☐ |
| WIA-13c | "you can see and hear what you could from the symbol's location" | effect:sense | The seneschal's vision can be switched to the symbol's location and back | nothing — `sharesSenses` (`riders/senses-link.mjs`, VS-139d) is the precedent |  | ☐ |
| WIA-13d | "as long as you are on the same plane" | — | Nothing to automate: which plane a scene stands on is the GM's | nothing |  | — |
| WIA-13e | "This effect lasts until you place another symbol" | ending:replaces-previous | Etching a second symbol removes the first | nothing |  | ☐ |
| WIA-13f | "or the surface is destroyed." | ending:dismiss | The GM can end the symbol when its surface is destroyed | nothing |  | ☐ |

### WIA-14 Patron's Whisper

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-14a | "You gain the ability to speak to your charge over great distances." | — | Nothing to automate: it summarises WIA-14b–c | nothing |  | — |
| WIA-14b | "You gain Message as an innate cantrip of your former patron's tradition." | effect:feature-granted | An innate entry of the former patron's tradition holds Message, cast through the entry | nothing — the feat has no rules | `grantsSpells.innate: ["message"]` on `patrons-whisper`: put in the same innate entry, of the holder's tradition. Same drive: Message in "Granted Innate Spells (Occult)", cast through the entry twice in a row, both posted — a cantrip is at will. Control: before the feat, no Message in any innate entry | ✅ |
| WIA-14c | "You can send a message to a creature regardless of range if they have ever been your charge." | effect:range · reach:unseen | Message's range is not enforced against a creature the seneschal has ever designated as a charge (a kept ledger); any other target keeps Message's range | nothing |  | ☐ |
| WIA-14d | "If you Lie as part of the message, the target receives a –2 circumstance penalty to their Perception DC" | effect:penalty · when:next-action | A Lie made with the message is checked against the target's Perception DC 2 lower | nothing |  | ☐ |
| WIA-14e | "and to Sense Motive checks to reveal the lie." | effect:penalty | The target's Sense Motive against that lie takes −2 circumstance | nothing |  | ☐ |

### WIA-15 Unstable Patronage

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-15a | "You can act as a magical patron for your charges." | — | Nothing to automate: it summarises WIA-15b–e | nothing |  | — |
| WIA-15b | "When you finish your daily preparations, choose a spell your familiar knows" | when:preparations · check:caster-choice | At the night's rest the seneschal is asked for one spell, offered only from those the familiar knows | nothing — the feat has no rules |  | ☐ |
| WIA-15c | "and one of your charges" | check:caster-choice | The seneschal picks one of the creatures that are its charges today | nothing |  | ☐ |
| WIA-15d | "Once before your next daily preparations, that creature can Cast the Spell as an innate spell" | effect:feature-granted · economy:frequency · ending:preparations | The charge gets the spell as a once-a-day innate spell; a second cast is refused, and it is gone at the seneschal's next daily preparations | nothing |  | ☐ |
| WIA-15e | "this spell can be of no higher a rank than the highest rank of spells you can cast –2" | economy:requires · scaling:from-level | A spell above the seneschal's highest rank − 2 is not offered | nothing |  | ☐ |

### WIA-16 Patron Reborn

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIA-16a | "You gain darkvision" | effect:sense | The seneschal has darkvision | nothing — the feat has no rules | Cloud, world pf, ZZ Witch Dedicant (Witch Dedication, Basic, Patron's Breadth): Patron Reborn → darkvision among the senses (rules patch); before, none. | ✅ |
| WIA-16b | "constant Truesight" | effect:sense | Truesight is always active on the seneschal, as pf2e's effect, without a cast | nothing | Cloud, world pf, ZZ Witch Dedicant (Witch Dedication, Basic, Patron's Breadth): Patron Reborn → truesight 60 among the senses, always, no cast. | ✅ |
| WIA-16c | "and the ability to see into all other transitive planes that overlap the one you are in" | — | Nothing to automate: planes are the GM's | nothing |  | — |
| WIA-16d | "You can be a patron for other witches." | — | Nothing to automate: it summarises WIA-16e–g | nothing |  | — |
| WIA-16e | "Choose a single type of patron you represent, such as The Resentment or Starless Shadow." | check:caster-choice | Taking the feat asks which patron the seneschal represents, from the patrons, and records it | nothing |  | ☐ |
| WIA-16f | "An allied witch you can observe who has that patron counts as and gains the benefits of your Witch's Charge feat" | reach:allies · reach:filtered | Each ally the seneschal can see whose patron is that one counts as its charge for every Witch's Charge benefit; an ally with another patron does not | nothing |  | ☐ |
| WIA-16g | "even if you did not select them as your charge during your daily preparations" | reach:filtered | Such a witch is a charge on top of the one designated at the night's rest, without being designated | nothing |  | ☐ |
| WIA-16h | "You learn the Wish ritual" | effect:feature-granted | The Wish ritual is on the sheet | nothing | Cloud, world pf, ZZ Witch Dedicant (Witch Dedication, Basic, Patron's Breadth): Patron Reborn → the Wish ritual on the sheet. | ✅ |
| WIA-16i | "and can impart that knowledge to your charges" | effect:feature-granted | The seneschal can give the Wish ritual to one of its charges, and it appears on that charge's sheet | nothing |  | ☐ |
| WIA-16j | "Once per month, when one of your charges performs the wish ritual, you can roll the skill check in their place." | — | Nothing to automate: pf2e runs no ritual, so its checks are rolled by hand at the table | nothing |  | — |
