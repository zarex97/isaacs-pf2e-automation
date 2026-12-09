# Clauses — Inventor: the class

*The Inventor's chassis, clausified: the class itself and its progression, its core features, Overdrive, Explode,
the unstable trait, the innovation frameworks (what an innovation is, choosing one, the initial modification, the
breakthrough and revolutionary choices), and the construct companion's own rules — the numbers its **Dependent**
is built from. The modifications themselves are `inventor-modifications.md` (INM-), the light mortar's siege rules
`inventor-archetypes.md` (INA-). pf2e has no Inventor code at runtime: what it does is rule elements, Notes and
inline buttons. Nothing is driven or built yet, so every clause starts ☐.*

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

**Clause** is a verbatim fragment of the item's text (or the trait's, or the Archives of Nethys page's); the
checker asserts it still is one. **Patterns** tags the clause from `Docs/patterns.md` (`—` when it states a fact
and makes no move). **Must happen** is what a drive has to see. **Static check** says what makes it happen today.

*How a clause is driven — the rig, the traps and what a ✅ owes — is `Docs/tools/live-verification.md`.*

## Progress

| Mark | Clauses |
| :-- | --: |
| ☐ | 43 |
| ✅ | 122 |
| ⚠️ | 3 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 5 |
| **Total** | **173** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| INV-01 | `class:inventor` | Inventor (the class): key attribute, Hit Points, initial proficiencies | aon:inventor |
| INV-02 | — | The class's progression (feat levels, features from shared items) | aon:inventor |
| INV-03 | `innovation` | Innovation | pf2e |
| INV-04 | `peerless-inventor` | Peerless Inventor | pf2e |
| INV-05 | `overdrive`, `action:overdrive` | Overdrive (the feature and the action) | pf2e |
| INV-06 | `expert-overdrive`, `master-overdrive`, `legendary-overdrive` | Expert, Master and Legendary Overdrive | pf2e |
| INV-07 | `explode`, `action:explode` | Explode (the feature and the action) | pf2e |
| INV-08 | `reconfigure`, `complete-reconfiguration` | Reconfigure, Complete Reconfiguration | pf2e |
| INV-09 | `offensive-boost` | Offensive Boost | pf2e |
| INV-10 | `churning-mind` | Churning Mind (Resolve) | pf2e |
| INV-11 | `anvils-hardness` | Anvil's Hardness (Juggernaut) | pf2e |
| INV-12 | `inventive-expertise`, `inventive-mastery` | Inventive Expertise, Inventive Mastery | pf2e |
| INV-13 | `infinite-invention` | Infinite Invention | pf2e |
| INV-14 | `shield-block` | Shield Block | pf2e |
| INV-15 | `inventor-weapon-expertise`, `inventor-weapon-mastery` | Inventor Weapon Expertise, Inventor Weapon Mastery | pf2e |
| INV-16 | `weapon-specialization`, `greater-weapon-specialization` | Weapon Specialization, Greater Weapon Specialization | pf2e |
| INV-17 | `medium-armor-expertise`, `medium-armor-mastery` | Medium Armor Expertise, Medium Armor Mastery | pf2e · aon:inventor |
| INV-18 | `breakthrough-innovation` | Breakthrough Innovation (the choice) | pf2e |
| INV-19 | `revolutionary-innovation` | Revolutionary Innovation (the choice) | pf2e |
| INV-20 | `armor-innovation` | Armor Innovation (the framework) | pf2e · aon:armor-innovation |
| INV-21 | `construct-innovation` | Construct Innovation (the framework) | pf2e |
| INV-22 | `weapon-innovation` | Weapon Innovation (the framework) | pf2e |
| INV-23 | `light-mortar-innovation` | Light Mortar Innovation (the framework and the innovation choices) | pf2e |
| INV-24 | — | The unstable trait | trait:unstable · aon:unstable |
| INV-25 | — | Construct companions: the minion, Command, rebuilding | aon:construct-companions |
| INV-26 | — | Prototype construct companion: the base statistics | aon:prototype-construct-companions |
| INV-27 | — | Advanced construct companion | aon:advanced-construct-companions |
| INV-28 | — | Incredible construct companion | aon:incredible-construct-companions |
| INV-29 | — | Paragon construct companion | aon:paragon-construct-companions |

## The clauses

### INV-01 Inventor (the class)

pf2e's own class text is flavour only; the chassis it encodes is quoted from Archives of Nethys.

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-01a | "At 1st level, your class gives you an ability boost to Intelligence." | effect:class-profile | A new inventor's key attribute is Intelligence, its boost applied | pf2e: the class item's `keyAbility: int` | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): key attribute Intelligence, its boost applied (Int +1 with no other boost). | ✅ |
| INV-01b | "Hit Points: 8 plus your Constitution modifier" | effect:class-profile · scaling:from-level | Max HP grows by 8 + Con at every level | pf2e: the class item's `hp: 8` | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): Hit Points 16 at 1st (human 8 + 8 + Con 0) and 64 at 7th (8 + 8×7). The two levels are each other's control. | ✅ |
| INV-01c | "Trained in Perception" | effect:class-profile | Perception trained at 1st | pf2e: the class item's `perception: 1` | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): Perception trained at 1st and 7th. | ✅ |
| INV-01d | "Expert in Fortitude Trained in Reflex Expert in Will" | effect:class-profile | Fortitude expert, Reflex trained, Will expert at 1st | pf2e: the class item's `savingThrows` (2, 1, 2) | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): Fortitude expert, Reflex trained, Will expert at 1st; at 7th Reflex expert (Reflex Expertise) — control for the level gate. | ✅ |
| INV-01e | "Trained in Crafting Trained in a number of additional skills equal to 3 plus your Intelligence modifier" | effect:class-profile | Crafting trained, and 3 + Int further skill choices offered | pf2e: the class item's `trainedSkills` (crafting, additional 3) | pf2e data, read in world pf: the class trains Crafting and offers 3 additional skills (`trainedSkills: {value: [crafting], additional: 3}`), with Intelligence added by pf2e's builder; every fixture built from it is trained in Crafting at 1st. | ✅ |
| INV-01f | "Trained in simple weapons Trained in martial weapons Trained in unarmed attacks" | effect:class-profile | Simple, martial and unarmed trained; advanced untrained | pf2e: the class item's `attacks` | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): simple, martial and unarmed trained at 1st, advanced untrained; expert at 7th (Weapon Expertise at 5th). | ✅ |
| INV-01g | "Trained in light armor Trained in medium armor Trained in unarmored defense" | effect:class-profile | Light, medium and unarmored trained; heavy untrained | pf2e: the class item's `defenses` | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): light, medium and unarmored trained, heavy untrained, at 1st and 7th. | ✅ |
| INV-01h | "Trained in inventor class DC" | effect:class-profile · check:class-dc | An inventor class DC exists, trained, on Intelligence | pf2e: the class's own class DC, from its key attribute | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): an `inventor` class DC on Intelligence, trained: 14 at 1st (10 + 1 + 2 + 1), 20 at 7th. | ✅ |
| INV-01i | "You are untrained in anything not listed unless you gain a better proficiency rank in some other way." | — | Nothing else starts trained | pf2e: the class item's zero ranks | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): no skill but Crafting trained (a human with no background). | ✅ |

### INV-02 The class's progression

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-02a | "At 1st level and every even-numbered level, you gain an inventor class feat ." | effect:class-profile · scaling:from-level | Class-feat slots at 1, 2, 4 … 20 | pf2e: the class item's `classFeatLevels` | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): class-feat slots at 1, 2, 4, 6 at 7th; at 1 alone at 1st. | ✅ |
| INV-02b | "At 2nd level and every 2 levels thereafter, you gain a skill feat." | effect:class-profile · scaling:from-level | Skill-feat slots at 2, 4 … 20 | pf2e: `skillFeatLevels` | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): skill-feat slots at 2, 4, 6 at 7th; none at 1st. | ✅ |
| INV-02c | "At 3rd level and every 4 levels thereafter, you gain a general feat." | effect:class-profile · scaling:from-level | General-feat slots at 3, 7, 11, 15, 19 | pf2e: `generalFeatLevels` | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): general-feat slots at 3 and 7 at 7th. | ✅ |
| INV-02d | "At 3rd level and every 2 levels thereafter, you gain a skill increase." | effect:class-profile · scaling:from-level | Skill increases at 3, 5 … 19 | pf2e: `skillIncreaseLevels` | pf2e data, read in world pf: the class's `skillIncreaseLevels` are 3, 5, 7, 9, 11, 13, 15, 17, 19. | ✅ |
| INV-02e | "you gain an ancestry feat at 5th level and every 4 levels thereafter" | effect:class-profile · scaling:from-level | Ancestry-feat slots at 1, 5, 9, 13, 17 | pf2e: `ancestryFeatLevels` | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): ancestry-feat slots at 1 and 5 at 7th. | ✅ |
| INV-02f | "At 5th level and every 5 levels thereafter, you get four free boosts to different attribute modifiers." | effect:class-profile · scaling:from-level | Four boosts at 5, 10, 15, 20 | pf2e: the character's attribute-boost levels | Cloud, world pf: ZZ Inv — Weapon L15's build allows 4 boosts at 1st, 5th, 10th and 15th and none yet at 20th. Control: Weapon L1 allows them at 1st only. | ✅ |
| INV-02g | "Your proficiency rank for Reflex saves increases to expert." | effect:class-profile · scaling:from-level | Reflex expert from 7th (Reflex Expertise) | partial: the class grants pf2e's shared Reflex Expertise at 7th; the item carries no rule — the rank is raised by hand on the sheet | Cloud, world pf: Reflex trained at 1st, expert at 7th and 15th. | ✅ |
| INV-02h | "Your proficiency rank for Perception increases to expert." | effect:class-profile · scaling:from-level | Perception expert from 13th (Alertness) | partial: the class grants pf2e's shared Perception Expertise at 13th; the item carries no rule — the rank is raised by hand | Cloud, world pf: Perception trained at 1st and 7th, expert at 15th (Alertness at 13th). | ✅ |
| INV-02i | "if you are deprived of your gear for some reason, you might lose access to many feats and features, subject to GM discretion" | effect:gm-note | The GM decides what a stripped inventor keeps | nothing — a GM ruling |  | — |

### INV-03 Innovation

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-03a | "Choose one of the below innovations." | effect:feature-granted · check:caster-choice | One innovation chosen at 1st (armor, construct, weapon, or the light mortar); the chosen item or **Dependent** is the inventor's **Innovation**, known by identity, not by kind | partial: pf2e ChoiceSet (`item:tag:inventor-innovation`) + GrantItem; `flags.system.innovationId` points at the granted copy (null for a construct, never set for the mortar) — replacing the item silently breaks every "your innovation" predicate |  | ☐ |
| INV-03b | "Your innovation's level is equal to your level." | effect:item-granted · scaling:from-level | The innovation's level follows the inventor's: the weapon or armor item's level, and the construct's or mortar's actor level, re-set on every level change | module: `vanilla/innovation-item.mjs`, an actor-preparation stage setting the innovation item's level to its owner's (prepared data only; inventors re-prepared at `ready`); the construct Dependent's actor level is its owner's (INV-21) | **Ruling:** an item innovation's own level is set to the inventor's (what reads item level sees it); a Dependent's actor level is the inventor's Cloud, world pf: the warhammer innovations read level 1 at 1st and 7 at 7th, the Power Suit 15 at 15th, each item's stored level still pf2e's 0. Control: the stored source — what pf2e alone gives — is 0 at every level. | ✅ |
| INV-03c | "If your innovation is destroyed, you can spend 1 day of downtime and attempt a Crafting check with a high DC for your level; on a success, you rebuild it." | effect:repair · check:skill | A destroyed innovation offers a Rebuild: Crafting against the high level-based DC; success restores the same innovation (its modifications and runes kept) | nothing |  | ☐ |
| INV-03d | "An innovation only works due to your constant maintenance and tinkering, and therefore has no market Price." | effect:item-granted | The innovation's Price is 0; it cannot be sold for value | nothing — the granted weapon keeps its base Price | Cloud, world pf: each innovation's prepared Price reads 0 gp; the warhammer's stored Price is still pf2e's 1 gp (the control). | ✅ |

### INV-04 Peerless Inventor

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-04a | "You gain the Inventor skill feat, even if you don't meet its prerequisites." | effect:feature-granted | The Inventor skill feat is on the sheet at 1st, without its expert-Crafting prerequisite | pf2e: GrantItem of the Inventor feat | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): the Inventor skill feat on the sheet at 1st, with Crafting only trained. | ✅ |

### INV-05 Overdrive

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-05a | "When it's necessary, you can throw them into Overdrive." | effect:feature-granted | The Overdrive action is on the sheet at 1st | pf2e: GrantItem of the Overdrive action | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): the Overdrive action on the sheet at 1st. | ✅ |
| INV-05b | "Frequency once per round" | economy:once-per-round · economy:frequency | A second Overdrive in the same round is refused at use | pf2e: the Overdrive action's `frequency` 1 per round, spent by its use; module: the frequency guard refuses at 0 | Cloud, world pf, in combat: the first Overdrive posted and left 0 uses; a second in the same round was refused "Overdrive: no uses left (1 per round)" and posted nothing. Control: in round 2 the use was back (1) and Overdrive posted again. | ✅ |
| INV-05c | "Attempt a crafting check that has a standard DC for your level." | check:skill | The use rolls Crafting against the standard DC for the inventor's level by itself, and its degree decides the rest | module: `content/vanilla/overdrive.json` — a `contest` rider, Crafting against `dc: "level"` (`lib/level-dc.mjs`), rolled at use | Cloud, world pf, 2026-12-09: 10th-level fixture, Crafting +15, d20 fixed per use — each use rolled Crafting by itself against DC 27 (pf2e's standard DC for 10th): 15→30 success, 20→35 critical success, 5→20 failure, 1→16 critical failure. Control: before the table entry was loaded, the same use posted its card and rolled nothing. | ✅ |
| INV-05d | "Effect: Overdrive" | effect:strike-damage | The degree's effect lands on the inventor by itself, its degree preselected | module: the contest's nested `effect` riders, pf2e's Effect: Overdrive with `preselect: { baseDamage: "$outcome" }` | Cloud, world pf: each degree landed pf2e's own Effect: Overdrive answered by itself (baseDamage success / critical-success / failure), origin the inventor. Control: no effect before the use. | ✅ |
| INV-05e | "Your Strikes deal additional damage equal to your Intelligence modifier for 1 minute." | effect:strike-damage · ending:duration | Critical success: every Strike +Int damage for 1 minute | pf2e: Effect: Overdrive's FlatModifier on `strike-damage`, landed by the module's rider | Cloud, world pf, Int +4, 10th level: a dagger's damage read 1d4+6 under a critical-success Overdrive (4 + the +2 at 10th). Control: 1d4 with none. | ✅ |
| INV-05f | "After the Overdrive ends, your gizmos become unusable as they cool down or reset, and you can't use Overdrive for 1 minute." | economy:cooldown | When a success or critical-success Overdrive ends, a 1-minute **Cooldown** starts; Overdrive's use is refused, saying why, until it runs out | module: the effect's `onEnd` rider (`riders/on-end.mjs`) leaves a `cooldown` (`economy/cooldown.mjs`) refusing `overdrive` for 1 minute | Cloud, world pf: a critical Overdrive ended by a critical failure left an Overdrive cooldown of 1 minute; using Overdrive was refused with "can't use Overdrive yet" and no card. Control: the cooldowns cleared, the same use posted its card and rolled. | ✅ |
| INV-05g | "As critical success, except the additional damage is equal to half your Intelligence modifier." | effect:strike-damage · ending:duration | Success: every Strike +½ Int (rounded down) for 1 minute, then the same Cooldown | pf2e: Effect: Overdrive (success → floor(Int/2)), landed by the module's rider | Cloud, world pf, Int +4, 10th level: a rider-made success Overdrive gave the dagger 1d4+4 (2 + 2). Control: 1d4 with none. | ✅ |
| INV-05h | "Your Strikes deal 1 additional fire damage for 1 minute." | effect:strike-damage · ending:duration | Failure: +1 fire on Strikes for 1 minute; the inventor is **not** "in Overdrive" (nothing keyed on Overdrive turns on), and no Cooldown follows | pf2e: Effect: Overdrive's failure choice, landed by the module's rider | Cloud, world pf: a failure from cold landed the failure effect, the dagger read 1d4 + 1 fire, and the inventor's options held overdrive-failure, not overdrive-success or -critical-success, so nothing keyed on Overdrive turned on. No cooldown followed it. | ✅ |
| INV-05i | "You take fire damage equal to half your level (rounded up)" | effect:damage · effect:backlash | Critical failure: ⌈level/2⌉ fire applied to the inventor by itself (the explode type under Variable Core) | module: a `damage` rider, `origin.half-level-up` fire (`damageTypeFrom` the explode type) | Cloud, world pf, 10th level: a critical failure took the inventor from 100 to 95 Hit Points (⌈10/2⌉ = 5 fire). Control: the failure and success uses beside it dealt nothing. | ✅ |
| INV-05j | "you can't use Overdrive again for 1d4 rounds as your gizmos reset" | economy:cooldown | Critical failure: 1d4 rounds rolled; Overdrive's use refused until they pass | module: a `cooldown` rider, `rounds: "1d4"` | **Ruling:** a critical failure that ends a running Overdrive starts both Cooldowns; the use is refused while either runs Cloud, world pf: the critical failure rolled 1d4 (1 round) and left a cooldown refusing Overdrive; the use was refused with a warning and no card. Control: cleared, the use went through. | ✅ |
| INV-05k | "When under the effects of Overdrive, you can still use the Overdrive action." | — | A use while in Overdrive is not refused (once per round still holds) | module: no stage refuses a use while in Overdrive | Cloud, world pf: three re-uses while in Overdrive (critical success, failure, critical failure) each posted and rolled. | ✅ |
| INV-05l | "You can't extend your Overdrive's duration this way" | ending:duration | A re-use's success or critical success leaves the running Overdrive's expiry unchanged | module: the in-Overdrive rider is `upgrade`, never a new effect | Cloud, world pf: a critical success while in a success Overdrive kept the same effect (id unchanged) — no second copy, no fresh minute. World time did not pass in the drive, so the start is shown unchanged by the code path rather than by the clock. | ✅ |
| INV-05m | "but you can turn an overdrive into a critical overdrive if you critically succeed" | effect:strike-damage | A critical success while in a success Overdrive upgrades it to critical in place, keeping its expiry | module: `effect` with `upgrade: true`, re-answering the standing effect's ChoiceSet | **Ruling:** a success or critical success while under a *failure* effect (not in Overdrive) starts a fresh Overdrive, replacing the +1 fire Cloud, world pf: success → critical success on the same effect id, the dagger's bonus moving from +4 to +6. Control: a success while under the failure effect started a fresh Overdrive instead (new id) — Ruling INV-05m. | ✅ |
| INV-05n | "A failure has no effect on your current Overdrive" | — | A failed re-use changes nothing: no +1 fire effect, no new duration | module: no rider is chosen for a failure while in Overdrive | Cloud, world pf: a failure (d20 5 → 20) while in a critical Overdrive left the same effect at critical-success and no +1 fire effect. Control: a failure from cold did land the failure effect. | ✅ |
| INV-05o | "and you end your Overdrive on a critical failure" | effect:backlash · effect:condition-removed | A critically failed re-use ends the running Overdrive, deals its fire damage and starts the Cooldowns | module: `expire` by slug, `damage` and `cooldown` riders on a critical failure | Cloud, world pf: a critical failure while in a critical Overdrive removed it, dealt its 5 fire and left both cooldowns (1d4 rounds and, the effect ending, 1 minute). | ✅ |

### INV-06 Expert, Master and Legendary Overdrive

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-06a | "You become an expert in Crafting" | effect:proficiency · scaling:from-level | Crafting expert at 3rd | pf2e: ActiveEffectLike upgrade `system.skills.crafting.rank` → 2 | Cloud, world pf: Crafting trained at 1st, master at 7th (expert from 3rd, then master at 7th), legendary at 15th. | ✅ |
| INV-06b | "on a successful use of Overdrive, you increase the additional damage by 1" | effect:strike-damage | A success or critical success adds +1 more, with the feature on the sheet | module: Overdrive's effect riders bake `origin.highest-feature:expert-overdrive\|master-overdrive\|legendary-overdrive` into pf2e's modifier (a substitution with a `template`), so the increase follows the features held (Ruling INV-06b), not pf2e's level ternary | **Ruling:** the increase is keyed to the feature held, as the text grants it Cloud, world pf: with Expert Overdrive alone (Master taken off the 7th-level fixture), a success added 1 (1d8 + 2 → 1d8 + 3, Intelligence 1 halved to 0). Control: pf2e's own rule, keyed to level, gave the same fixture +2. | ✅ |
| INV-06c | "You become a master in Crafting" | effect:proficiency · scaling:from-level | Crafting master at 7th | pf2e: ActiveEffectLike upgrade → 3 | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): Crafting master at 7th; trained at 1st. | ✅ |
| INV-06d | "on a successful Overdrive, you increase the additional damage by a total of 2, replacing the increase from expert overdrive" | effect:strike-damage | +2 in all, not +3 | partial: level-keyed (≥ 7 → 2) | Cloud, world pf, 7th with Expert and Master Overdrive: a success added 2 (1d8 + 2 → 1d8 + 4), the effect's modifier reading `overdriveBaseDamage+2` — not 3. Control: Expert alone, +1. | ✅ |
| INV-06e | "You become legendary in Crafting" | effect:proficiency · scaling:from-level | Crafting legendary at 15th | pf2e: ActiveEffectLike upgrade → 4 | Cloud, world pf: Crafting legendary (rank 4) at 15th. Control: master at 7th. | ✅ |
| INV-06f | "on a successful Overdrive, you increase the additional damage by a total of 3, replacing the increase from master overdrive" | effect:strike-damage | +3 in all | partial: level-keyed (≥ 15 → 3) | Cloud, world pf, 15th with Legendary Overdrive: a success added 3 ((1d8 + 6) → (1d8 + 9)), `overdriveBaseDamage+3`. Control: at 7th with Master, +2. | ✅ |

### INV-07 Explode

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-07a | "all at least know how to make their innovation Explode" | effect:feature-granted | The Explode action is on the sheet at 1st | pf2e: GrantItem of the Explode action | Cloud, world pf: fixtures built by pf2e's own Inventor class at 1st and 7th each held the Explode action. | ✅ |
| INV-07b | "using special unstable actions" | check:flat-check | Explode is an **Unstable use**: the unstable lifecycle (INV-24) runs after its effects | module: Explode carries the unstable trait, so the innovation's unstable check (INV-24) follows it | Cloud, world pf: each Explode was followed by its own "Unstable check" (7th: 14, a failure → lockout; 1st: 2, a critical failure). Control: Overdrive beside it rolled none. | ✅ |
| INV-07c | "The explosion deals max(2, @actor.level)d6[@actor.flags.system.inventor.explode]" | effect:damage | max(2, level)d6 of the explode type (fire, or Variable Core's) on the card | module: an `area-damage` rider (`content/vanilla/explode.json`), `(max(2, @origin.level))d6` of the explode type (`typeFrom`) | Cloud, world pf: 7th level rolled 7d6 fire once (25); 1st level rolled 2d6 (7). | ✅ |
| INV-07d | "damage with a reflex to all creatures in a 5-foot emanation around you (if you're wearing or holding the innovation)" | reach:area/emanation · check:basic-save | A 5-ft emanation from the inventor catches every creature in it, each with a basic Reflex save from the card | module: `areaTargeting` 5-foot emanation, `affects: all`, the save basic Reflex against `dc: "class"` | **Ruling:** the save is a basic Reflex against the inventor class DC Cloud, world pf: a 5-foot emanation around the 1st-level inventor caught the adjacent dummy and left out the inventor itself and the other inventor 10 feet away; the dummy saved against class DC 14 (critical success, no damage). At 7th, DC 20, a success took half: 12 of 25 (the dummy 36 → 24). | ✅ |
| INV-07e | "or around your innovation (if your innovation is a minion)" | reach:area/emanation · area:from-target | With a construct innovation the emanation is measured from the construct **Dependent** (an origin resolver), not the inventor | module: `fromDependent` on Explode — an origin resolver measures the area from the construct when the innovation is one | Cloud, world pf, ZZ Inv — Construct L7 and its construct Dependent: the inventor 40 feet from a dummy, its construct 5 feet from it: Explode's 5-foot emanation was centred on the construct and caught the dummy (24 → 0) and the two fixtures beside it. Control: every item inventor's Explode centred on the inventor. | ✅ |
| INV-07f | "At 3rd level, and every level thereafter, increase your explosion's damage by 1d6." | scaling:from-level | 2d6 at 1st–2nd, 3d6 at 3rd, +1d6 a level | pf2e: `max(2, @actor.level)d6` | Cloud, world pf: 2d6 at 1st, 7d6 at 7th. | ✅ |
| INV-07g | "If you have the breakthrough innovation class feature, you can choose either a 5-foot or 10-foot emanation for the area when you use Explode" | area:shape-choice | From 7th, the use asks 5 or 10 feet | module: `areaTargetingShapes` — 10 feet predicated on `feature:breakthrough-innovation` | Cloud, world pf: the 7th-level inventor (Breakthrough Innovation) was asked "5-foot or 10-foot emanation" and the 10-foot area caught the dummy. Control: the 1st-level inventor was asked nothing and got 5 feet. | ✅ |
| INV-07h | "if you have the revolutionary innovation class feature, you can choose a 5-foot, 10-foot, or 15-foot emanation" | area:shape-choice | From 15th, the use asks 5, 10 or 15 feet | nothing | Cloud, world pf: the 15th-level inventor (revolutionary) was offered 5-, 10- and 15-foot emanations for Explode. Control: at 7th (breakthrough) 5 or 10; at 1st nothing was asked (INV-07g). | ✅ |

### INV-08 Reconfigure, Complete Reconfiguration

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-08a | "You can attempt to change the modifications on your innovation by spending 1 day of downtime tinkering with it and attempting a Crafting check, with a high DC for your level." | check:skill · economy:setup-time | A Reconfigure downtime activity rolls Crafting against the high level-based DC | nothing |  | ☐ |
| INV-08b | "On a success, you can change one modification you've chosen for your innovation to a different modification of the same kind (initial, breakthrough, or revolutionary)." | effect:feature-granted | Success reopens one modification's choice, offering only that kind (the answer lives in the rule) | nothing |  | ☐ |
| INV-08c | "If you have any modification feats, on a successful check you can choose to instead retrain a modification feat to a different modification feat." | effect:feature-granted | Success may instead swap one modification feat | nothing |  | ☐ |
| INV-08d | "The new feat has to meet the standard restrictions for retraining." | effect:gm-note | The GM applies retraining's restrictions | nothing — a GM ruling |  | — |
| INV-08e | "you can swap any number of modifications, swap your offensive boost, or retrain any number of modification feats, rather than one" | effect:feature-granted · scaling:from-level | From 13th, a successful Reconfigure reopens every modification, the offensive boost and the modification feats | nothing |  | ☐ |
| INV-08f | "You still must swap a modification only with one of the same type (initial, breakthrough, or revolutionary)." | effect:feature-granted | Each reopened choice offers its own kind only | nothing |  | ☐ |

### INV-09 Offensive Boost

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-09a | "Your improvements make any Strikes that rely on your innovation deal an additional 1d6 damage, with a type determined by the boost you choose." | effect:strike-damage · effect:damage-type | +1d6 of the chosen type on Strikes that rely on the innovation, and on no other | pf2e: Offensive Boost's `DamageDice` of the chosen type; the construct's from this module (INV-09d) | Cloud, world pf, 15th: the weapon inventor's warhammer innovation dealt (1d8 + 6) bludgeoning + 1d6 fire (its chosen boost). Control: its fist, 1d4 + 6 with no boost. | ✅ |
| INV-09b | "If your innovation is armor, the boost applies to your melee unarmed Strikes" | effect:strike-damage · economy:requires | Armor: melee unarmed Strikes only, and only while wearing the innovation | module: a rules patch on Offensive Boost (`content/vanilla/offensive-boost.json`) adds `armor:id:{innovation}` to pf2e's armor branch | **Ruling:** only while the armor innovation is worn ("Strikes that rely on your innovation") Cloud, world pf, 15th-level armor inventor: wearing the Power Suit, the fist dealt (1d4 + 6) + 1d6 fire; with the suit taken off, 1d4 + 6; worn again, the fire was back. Control: with the patch taken out of the table, the fist kept its 1d6 fire with the suit off — pf2e's rule never asked. | ✅ |
| INV-09c | "and to your melee Strikes with one weapon you choose during daily preparations" | when:preparations · reach:weapon · effect:strike-damage | Armor: at daily preparations one melee weapon is chosen and gets the boost for the day | partial: Effect: Offensive Boost's weapon ChoiceSet, dragged by hand; melee not checked, not re-asked at preparations |  | ☐ |
| INV-09d | "if your innovation is a construct, the boost applies to your construct companion's Strikes" | reach:companion · effect:strike-damage | Construct: the construct Dependent's Strikes get the boost, the inventor's do not | module: the construct Dependent's Strikes carry a 1d6 roll of the owner's `flags.system.inventor.offensiveBoost` (pf2e's rule has no construct path) | Cloud, world pf: the 15th-level construct's fist, spike and launcher each dealt + 1d6 cold (its owner's Chill); the owner's own fist, 1d4 + 6 with none. Control: the 7th-level construct, whose owner has no Offensive Boost yet, carried none. | ✅ |
| INV-09e | "and if your innovation is a weapon, the boost applies to your Strikes with your innovation" | effect:strike-damage | Weapon: Strikes with the innovation weapon only | pf2e: predicate `item:id:{innovationId}` (the granted copy) | Cloud, world pf: the weapon inventor's boost went on the warhammer innovation only; its fist carried none. | ✅ |
| INV-09f | "You can spend downtime to switch to a different boost in the same way as switching your modification." | effect:feature-granted | Reconfigure (INV-08) offers the boost as a swap | nothing |  | ☐ |
| INV-09g | "Choose one of the following boosts, with the damage type in parentheses." | effect:feature-granted · effect:damage-type | Seven boosts offered at 9th: cold, fire, electricity, bludgeoning, slashing, piercing, acid | pf2e: ChoiceSet `offensiveBoostDamage` | Cloud, world pf: Weapon L15's Offensive Boost ChoiceSet offers cold, fire, electricity, bludgeoning, slashing, piercing and acid — seven — with fire chosen. | ✅ |

### INV-10 Churning Mind (Resolve)

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-10a | "Your proficiency rank for Will saves increases to master." | effect:class-profile · scaling:from-level | Will master at 11th | nothing — the feature carries no rank rule; raised by hand | Cloud, world pf: Will master at 15th. Control: expert at 7th. | ✅ |
| INV-10b | "When you roll a success on a Will save, you get a critical success instead." | check:degree-shift | A Will success becomes a critical success | pf2e: AdjustDegreeOfSuccess on `will` | Cloud, world pf, 15th: a Will save that succeeded by 0 (31 vs DC 31) read critical success, pf2e's adjustment noted (unadjusted: success). Controls: a Fortitude success at 15th stayed a success; a Will success at 7th (no Churning Mind) stayed a success. | ✅ |

### INV-11 Anvil's Hardness (Juggernaut)

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-11a | "Your proficiency rank for Fortitude saves increases to master." | effect:class-profile · scaling:from-level | Fortitude master at 17th | nothing — the feature carries no rank rule; raised by hand | Cloud, world pf: a copy of ZZ Inv — Armor L15 created at 17th read Fortitude expert (2); given pf2e's Anvil's Hardness (the 17th-level feature), master (3). | ✅ |
| INV-11b | "When you roll a success on a Fortitude save, you get a critical success instead." | check:degree-shift | A Fortitude success becomes a critical success | pf2e: AdjustDegreeOfSuccess on `fortitude` | Cloud, world pf: a copy of Weapon L15 at 17th with pf2e's Anvil's Hardness, Fortitude against a DC of its modifier + 10: a 12 (success) → critical success; a 9 (failure) stayed a failure. Control: Weapon L15 without it, the same 12 → success. | ✅ |

### INV-12 Inventive Expertise, Inventive Mastery

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-12a | "Your proficiency rank for your inventor class DC increases to expert." | effect:class-profile · scaling:from-level | Inventor class DC expert at 9th (7th with the light mortar, INV-23e) | nothing — no rule; raised by hand (the light mortar's own rule does it for that innovation) | Cloud, world pf: inventor class DC expert at 15th. Control: trained at 7th. | ✅ |
| INV-12b | "Your proficiency rank for your inventor class DC increases to master." | effect:class-profile · scaling:from-level | Inventor class DC master at 17th (15th with the light mortar, INV-23g) | nothing — no rule | Cloud, world pf: the same copy, inventor class DC expert (2); with pf2e's Inventive Mastery (17th), master (3). | ✅ |

### INV-13 Infinite Invention

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-13a | "During your daily preparations, you automatically fix your innovation if it's destroyed or broken" | when:preparations · effect:repair | At daily preparations a broken or destroyed innovation is restored to full | nothing |  | ☐ |
| INV-13b | "and you can change to a different innovation (armor, construct, weapon, or other type you have access to)" | when:preparations · effect:feature-granted | Daily preparations offer the innovation choice again; the old innovation (item or Dependent) goes, the new one comes | nothing |  | ☐ |
| INV-13c | "and change your modifications and offensive boost" | when:preparations · effect:feature-granted | Daily preparations reopen every modification and the offensive boost | nothing |  | ☐ |
| INV-13d | "If you have any feats that had your previous innovation as a prerequisite, you can't use them until you retrain the feats as normal." | economy:requires | A feat whose prerequisite names the previous innovation is refused at use | nothing | **Ruling:** "can't use" refuses the feat's uses and suppresses its passive rules until retrained | ☐ |
| INV-13e | "However, it takes you only 1 day of downtime to retrain such a feat into a feat that has your new innovation as a prerequisite, instead of 1 week." | effect:gm-note | Retraining time is the GM's | nothing — downtime bookkeeping |  | — |

### INV-14 Shield Block

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-14a | "You gain the Shield Block general feat, a reaction that lets you reduce damage with your shield." | effect:feature-granted | Shield Block on the sheet at 1st | pf2e: GrantItem of Shield Block | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): Shield Block on the sheet at 1st. | ✅ |

### INV-15 Inventor Weapon Expertise, Inventor Weapon Mastery

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-15a | "Your proficiency ranks for simple and martial weapons and unarmed attacks increase to expert." | effect:class-profile · scaling:from-level | Simple, martial and unarmed expert at 5th | nothing — no rank rule; raised by hand | Cloud, world pf: simple, martial and unarmed trained at 1st, expert at 7th. | ✅ |
| INV-15b | "If you have a Weapon Innovation, you gain access to the critical specialization effect with your innovation." | effect:strike-property | A critical hit with the innovation weapon applies its group's critical specialization | pf2e: CriticalSpecialization predicated `feature:weapon-innovation` and `item:id:{innovationId}` (the granted copy) | Cloud, world pf: Weapon L7's innovation critical carried `critical-specialization` and pf2e's Critical Specialization note. Control: Weapon L1, neither. | ✅ |
| INV-15c | "Your proficiency ranks for simple and martial weapons and unarmed attacks increase to master." | effect:class-profile · scaling:from-level | Simple, martial and unarmed master at 13th | nothing — no rank rule | Cloud, world pf: simple, martial and unarmed master at 15th. | ✅ |

### INV-16 Weapon Specialization, Greater Weapon Specialization

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-16a | "You deal an additional 2 damage with weapons and unarmed attacks in which you are an expert." | effect:class-profile · scaling:from-proficiency | +2 damage at expert from 7th | pf2e: FlatModifier `weapon-specialization` 2 on rank ≥ 2 | Cloud, world pf, fixtures built by pf2e's own Inventor class (ZZ Inv — Weapon L1, L7): the innovation Warhammer's damage reads 1d8 + 2 at 7th (expert, Str +0) and 1d8 at 1st. | ✅ |
| INV-16b | "This damage increases to 3 if you're a master, and 4 if you're legendary." | effect:class-profile · scaling:from-proficiency | +3 master, +4 legendary | pf2e: AdjustModifier upgrades | Cloud, world pf: Weapon L7 (expert) Weapon Specialization +2; Weapon L15 (master) +6 — master's 3, doubled by Greater Weapon Specialization at 15th. | ✅ |
| INV-16c | "Your damage from weapon specialization increases to 4 with weapons and unarmed attacks in which you're an expert, 6 if you're a master, and 8 if you're legendary." | effect:class-profile · scaling:from-proficiency | From 15th the bonus doubles: 4, 6, 8 | pf2e: AdjustModifier multiply 2 | Cloud, world pf, Strength 0 throughout: the warhammer innovation dealt 1d8 + 2 at 7th (expert, weapon specialization) and 1d8 + 6 at 15th (master, greater weapon specialization). | ✅ |

### INV-17 Medium Armor Expertise, Medium Armor Mastery

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-17a | "Your proficiency ranks for light armor, medium armor, and unarmored defense increase to expert." | effect:class-profile · scaling:from-level | Light, medium, unarmored expert at 11th | nothing — pf2e's shared item has no rule; raised by hand | Cloud, world pf: light, medium and unarmored expert at 15th. Control: trained at 7th. | ✅ |
| INV-17b | "If you have a medium or heavy armor innovation, you gain access to the critical specialization effect with your armor innovation." | effect:resistance | While wearing a medium or heavy armor innovation, its group's armor specialization applies (composite; `pf2e-armor-specialization.md`, AS-) | module: a rules patch on Medium Armor Expertise (`content/vanilla/medium-armor-expertise.json`): composite specialization — piercing resistance 1 + potency (medium), 2 + potency (heavy) — while the armor innovation is worn; pf2e has no armor specialization | **Ruling:** "critical specialization effect" with armor is read as the armor specialization effect Cloud, world pf, 15th: wearing the Power Suit, piercing 1; with a +2 potency rune, 3. Control: the suit off, none; the 15th-level weapon inventor, none. | ✅ |
| INV-17c | "Your proficiency ranks for light and medium armor, as well as for unarmored defense, increase to master." | effect:class-profile · scaling:from-level | Light, medium, unarmored master at 19th | nothing — no rule; raised by hand | Cloud, world pf: a copy at 19th, light, medium and unarmored defense expert (2); with pf2e's Medium Armor Mastery, master (3) all three. Control: at 17th without it, still expert. | ✅ |
| INV-17d | "Medium Armor Mastery Level 19" | effect:class-profile · scaling:from-level | Medium Armor Mastery arrives at 19th, not 17th | partial: the class grants it at 19th (right); the shared feature item's own level is 17 — the inventor's grant level is the one to trust | Cloud, world pf: pf2e's Inventor class lists Medium Armor Mastery at 19th (beside Infinite Invention), and Anvil's Hardness and Inventive Mastery at 17th. | ✅ |

### INV-18 Breakthrough Innovation

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-18a | "Choose a breakthrough modification of your innovation's type to apply to your innovation." | effect:feature-granted | At 7th, a choice of the innovation's type's breakthrough modifications — armor, weapon, construct or light mortar | partial: pf2e ChoiceSet + GrantItem lists armor and weapon modifications only; a construct (or mortar) inventor is offered nothing — the construct modifications are description text |  | ☐ |
| INV-18b | "You can choose an initial modification of your innovation's type instead if you prefer." | effect:feature-granted | Initial modifications of the same type, not already taken, are offered too | partial: pf2e lists the armor and weapon initials, gated on not already having them |  | ☐ |

### INV-19 Revolutionary Innovation

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-19a | "Choose a revolutionary modification to apply to your innovation." | effect:feature-granted | At 15th, a choice of the innovation's type's revolutionary modifications | partial: pf2e ChoiceSet + GrantItem for armor and weapon; nothing for a construct or mortar |  | ☐ |
| INV-19b | "You can also choose an initial or breakthrough modification of the same type instead, if you prefer." | effect:feature-granted | Initial and breakthrough modifications of the type, not already taken, are offered — Hyper Boosters and Tangle Line among them when their requirements are met | partial: pf2e bug: the Hyper Boosters choice carries Speed Boosters' UUID, so Hyper Boosters is never offered; pf2e bug: Tangle Line's predicate requires `feature:tangle-line` instead of its absence, so it is offered only to an inventor who has it — a rules patch for both |  | ☐ |

### INV-20 Armor Innovation

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-20a | "Your innovation is a cutting-edge suit of medium armor with a variety of attached gizmos and devices." | effect:item-granted | The chosen suit is granted and is the inventor's **Innovation** ("while wearing your innovation" means that suit) | partial: pf2e ChoiceSet (power suit / subterfuge suit) + GrantItem; `innovationId` set to the granted copy |  | ☐ |
| INV-20b | "Power suit +5 +1 -2 -5 feet 3 2 composite" | effect:item-granted · effect:armor-profile | Power suit: AC +5, Dex cap +1, check −2, Speed −5 ft, Str 3, Bulk 2, composite | pf2e: the power suit item is right (its journal table's +4/+1 is stale) | pf2e data, read in world pf: the Power Suit is medium composite armor, AC +5, Dex cap +1, check −2, Speed −5 feet, Strength 3, Bulk 2 — the 15th-level armor inventor's innovation reads the same. | ✅ |
| INV-20c | "Subterfuge suit +2 +4 -1 — 0 1 composite" | effect:item-granted · effect:armor-profile | Subterfuge suit: AC +2, Dex cap +4, check −1, no Speed penalty, Str 0, Bulk 1, composite | pf2e: the subterfuge suit item is right (its journal table's +1/+4 is stale) | pf2e data, read in world pf: the Subterfuge Suit is medium composite armor, AC +2, Dex cap +4, check −1, no Speed penalty, Strength 0, Bulk 1. | ✅ |
| INV-20d | "Your innovation armor can have fundamental and property runes added to it in the same way as ordinary armor." | effect:item-granted | Runes etch onto the innovation as onto any armor | pf2e: it is an ordinary armor item | Cloud, world pf: a +1 potency rune on the invested Power Suit took AC 34 → 35, and back at +0. Control: uninvested, the rune gave nothing — pf2e's investment rule for magic armor, as for any armor. | ✅ |
| INV-20e | "Because of the unique features of your innovation, everyone except you is untrained in it, even if they would normally be trained (or better) in medium armor." | effect:proficiency | Any other creature wearing the suit is untrained in it | nothing | The inventor's innovation is marked with its inventor (`vanilla/foreign-innovation.mjs`). ZZ Inv — Armor L15's Power Suit, copied to a clone of the fighter dedicant (trained in medium armor) and worn: AC 15 = proficiency 0 + the suit's 5. Control: a breastplate worn by the same clone gave AC 23 with proficiency +9; the inventor in its own suit, AC 34 with proficiency +19 | ✅ |
| INV-20f | "Choose one initial armor modification to apply to your innovation, either from the following or from other initial armor modifications to which you have access." | effect:feature-granted | One initial armor modification chosen at 1st, suit-only ones offered only for their suit | pf2e: ChoiceSet `initialModification` (filtered by suit tags) + GrantItem | Cloud, world pf: pf2e's initial-modification ChoiceSet on Armor L15, asked under each suit: the power suit is offered Muscular Exoskeleton and not Subtle Dampeners, the subterfuge suit Subtle Dampeners and not Muscular Exoskeleton; the other five both. One chosen and granted (Armor L15's). | ✅ |

### INV-21 Construct Innovation

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-21a | "Your innovation is a mechanical creature, such as a clockwork construct made of cogs and gears." | effect:companion | Choosing it creates the construct companion as a **Dependent** NPC actor, kept in step with the inventor (level, tier, modifications) | module: Dependents (`scripts/dependents/`, Docs/adr/0005) — the statistics from `construct-statistics.mjs`, written in pf2e's NPC shape | Cloud, world pf: ZZ Inv — Construct L7, built by pf2e's Inventor class choosing Construct Innovation — the module created its construct by itself, an NPC Dependent linked both ways: "ZZ Inv — Construct L7's Construct", level 7, the minion and construct traits. Control: the weapon and armor fixtures got none. | ✅ |
| INV-21b | "It's a prototype construct companion, and you can adjust most of its base statistics by taking feats at higher levels, such as Advanced Companion." | effect:companion · scaling:counts-higher | The construct starts at the prototype tier (INV-26); a feat that advances it moves the Dependent up a tier (INV-27 to INV-29) | nothing |  | ☐ |
| INV-21c | "If you use the Overdrive action, your construct gains the same Overdrive benefits you do" | reach:companion · effect:strike-damage | The degree's Overdrive effect also lands on the construct, with the same duration, Cooldown and re-use rules | module: the owner's Overdrive effect is mirrored onto the construct as it lands, changes and ends (`dependents/index.mjs`) | Cloud, world pf, ZZ Inv — Construct L7 and its construct Dependent: a critical-success Overdrive on the inventor appeared on the construct, whose Fist read 1d8 + 6 (Str 3 + the inventor's Int 1 + 2 at 7th); when a critical failure ended the inventor's, the construct's ended too. Control: before the Overdrive, Fist 1d8 + 3. | ✅ |
| INV-21d | "and it also takes the same amount of fire damage on a critical failure" | reach:companion · effect:damage · effect:backlash | A critical failure deals the same fire damage to the construct as to the inventor | module: a `damage` rider with `toDependent: "construct"` beside the inventor's own, in Overdrive's critical failure | Cloud, world pf, ZZ Inv — Construct L7 and its construct Dependent: a critical failure took the inventor 56 → 52 and the construct 58 → 54 (⌈7/2⌉ = 4 fire each), the construct off the board. Control: a success beside it dealt neither anything. | ✅ |
| INV-21e | "You can spend 2 actions to Command instead of 1 when commanding your construct companion; your construct companion can then use an additional action (normally 3 actions, rather than 2)." | economy:minion-actions · economy:granted-action | Command a Construct is a granted 1- or 2-action use; the construct then has 2 or 3 actions that turn | module: Command a Construct (2 actions) | Cloud, world pf, ZZ Inv — Construct L7 and its construct Dependent: the 2-action Command marked the construct with 3 actions this turn; the 1-action Command, 2. | ✅ |
| INV-21f | "Choose one initial construct modification to apply to your innovation, either from the following or from other initial construct modifications to which you have access." | effect:feature-granted | One initial construct modification chosen at 1st and applied to the Dependent | module: Dependents ask each open construct modification slot and fold the answer into the construct's statistics (`dependents/index.mjs`, `construct-statistics.mjs`) | Cloud, world pf, ZZ Inv — Construct L7: its construct Dependent asked for each open slot (initial; breakthrough, the inventor having Breakthrough Innovation) and folded the answers into its statistics: the initial slot offered the seven initial construct modifications; Projectile Launcher was kept. | ✅ |

### INV-22 Weapon Innovation

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-22a | "It begins with the same statistics as a level 0 simple or martial weapon of your choice." | effect:item-granted · effect:weapon-profile | A level-0 simple or martial weapon is chosen and granted as the **Innovation** (advanced only through Advanced Design) | partial: pf2e ChoiceSet (level 0, simple/martial/advanced) + GrantItem, rarity set unique; `innovationId` points at the granted copy |  | ☐ |
| INV-22b | "The chosen weapon must be common or you must otherwise have access to it." | effect:gm-note | The GM rules on access | nothing — access is the table's |  | — |
| INV-22c | "An innovation weapon can have fundamental and property runes added to it in the same way as an ordinary weapon." | effect:item-granted | Runes etch onto the innovation as onto any weapon | pf2e: it is an ordinary weapon item | Cloud, world pf: a +1 potency rune on the warhammer innovation took its Strike +3 → +4, and back at +0. | ✅ |
| INV-22d | "Because of the unique features of your innovation, everyone except you is untrained in it, even if they would normally be trained (or better) in simple or martial weapons." | effect:proficiency | Any other creature Striking with it is untrained | nothing | ZZ Inv — Weapon L7's Warhammer copied to a clone of the fighter dedicant: its Strike rolled with no proficiency modifier, and its damage lost the fighter's weapon specialization (1d8, the +2 cancelled — pf2e reads the wielder's own rank for that). Control: pf2e's warhammer in the same clone's hand rolled proficiency +11 and 1d8+2; the inventor striking with its own, proficiency +11 and 1d8+2 | ✅ |
| INV-22e | "If you use the Overdrive action, you can choose to change the additional damage from Overdrive to fire damage." | check:caster-choice · effect:damage-type | Overdrive's use asks whether its extra damage is fire | partial: a toggleable roll option `overdrive-fire-damage` on the sheet | **Ruling:** asked at each Overdrive use and held for that Overdrive | ☐ |
| INV-22f | "Choose one initial weapon modification to apply to your innovation, either from the following or from other initial weapon modifications to which you have access." | effect:feature-granted | One initial weapon modification chosen at 1st, only those the weapon qualifies for | pf2e: ChoiceSet `initialModification` (filtered by the weapon's roll options) + GrantItem (none for an advanced weapon, which is Advanced Design) |  | ☐ |
| INV-22g | "In that case, if you select that modification, you can instead choose to give the weapon the versatile trait for a different damage type: bludgeoning, piercing, or slashing." | check:caster-choice · effect:trait-gained | A versatile trait duplicating a damage type the weapon already deals is re-chosen as B, P or S (trait granted; behaviour WT-) | nothing |  | ☐ |

### INV-23 Light Mortar Innovation

The framework and the innovation choices only. The mortar's statistics, deploy, Aim, Load and Launch, the
Dedication's 2nd-level slot (INA-08b) and Overdrive, Offensive Boost and Explode for the mortar (INA-20) are
`inventor-archetypes.md`; its modifications `inventor-modifications.md` (INM-).

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-23a | "Instead of choosing an innovation from the options listed in the inventor class, you have the light mortar innovation" | effect:item-granted | Choosing it creates the light mortar **Dependent** in place of another innovation | module: a light-mortar inventor gets the mortar Dependent (INA-15) | Cloud, world pf: an inventor built with Light Mortar Innovation got the Light Mortar hazard actor and its six actions, no weapon, armor or construct. | ✅ |
| INV-23b | "Choose one initial light mortar modification to apply to your innovation" | effect:feature-granted | One initial mortar modification chosen at 1st | nothing |  | ☐ |
| INV-23c | "When choosing a breakthrough innovation, choose from the following breakthrough light mortar modifications." | effect:feature-granted | At 7th, the breakthrough choice offers the mortar's | nothing — pf2e's ChoiceSet offers armor and weapon only |  | ☐ |
| INV-23d | "As usual, you can choose an initial light mortar modification instead if you prefer." | effect:feature-granted | Initial mortar modifications offered too | nothing |  | ☐ |
| INV-23e | "You gain this class feature at 7th level instead of 9th." | effect:class-profile · scaling:from-level | Inventive Expertise at 7th | pf2e: the Light Mortar Innovation raises the inventor class DC to expert at 7th | Cloud, world pf: the 7th-level mortar inventor had an expert inventor class DC (22). Control: the 7th-level weapon inventor, trained. | ✅ |
| INV-23f | "When choosing a revolutionary innovation, choose from the following revolutionary light mortar modifications." | effect:feature-granted | At 15th, the revolutionary choice offers the mortar's | nothing |  | ☐ |
| INV-23g | "You gain this class feature at 15th level instead of 17th." | effect:class-profile · scaling:from-level | Inventive Mastery at 15th | pf2e: the same ActiveEffectLike (≥ 15 → master) | Cloud, world pf: a copy of ZZ Inv — Mortar L7 created at 15th → inventor class DC master (3); at 14th → expert (2). pf2e's rule on Light Mortar Innovation. | ✅ |
| INV-23h | "As usual, you can choose an initial or breakthrough light mortar modification instead if you prefer." | effect:feature-granted | Initial and breakthrough mortar modifications offered too | nothing |  | ☐ |

### INV-24 The unstable trait

pf2e's trait text is a one-line summary; the clauses quote the remastered rule from Archives of Nethys.

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-24a | "When you take an unstable action, attempt a DC 15 flat check immediately after applying its effects." | check:flat-check · when:cast | After every **Unstable use**'s effects (after the Strike resolves, for a Strike) the flat check is rolled by itself | module: a `holder-acts` rider on the `innovation` feature (`content/vanilla/innovation.json`, and `inventor-dedication.json`) — a `flat-check` on any use with the unstable trait | **Ruling:** one check per use, after the last Strike of a use that makes several Cloud, world pf: Explode (unstable) used → "Unstable check" rolled by itself against DC 15 (d20 fixed: 10 failure, 3 critical failure, 18 success). Control: Overdrive, not unstable, rolled no check. Note: holder-acts fires as the use is posted; the check therefore lands beside the use's own riders, not strictly after them. | ✅ |
| INV-24b | "This DC is 13 if you’re legendary in Crafting." | check:flat-check · scaling:from-proficiency | DC 13 at legendary Crafting | module: two predicated checks, DC 15 and, on `skill:crafting:rank:4`, DC 13 | Cloud, world pf: the same d20 14 passed DC 13 with Crafting legendary (no lockout) and failed DC 15 at rank 0 (lockout). | ✅ |
| INV-24c | "On a failure, the innovation malfunctions in a spectacular (though harmless) fashion, such as a belch of smoke or shower of sparks, and it becomes incapable of being used for further unstable actions." | effect:forbid · effect:backlash | Failure puts the innovation in **Lockout**: every unstable use of it is refused, saying why | module: the failure lands an inline **Lockout** effect that `forbids` the unstable trait (the forms stage, VS-76c's mechanism) | Cloud, world pf: after a failed check, Explode was refused — "Innovation: Unstable lockout forbids it" — with no card. Control: Overdrive, not unstable, still posted during the lockout. The lockout sits on the inventor; one innovation per inventor makes that the innovation's until Infinite Invention's swap is automated. | ✅ |
| INV-24d | "On a critical failure, you also take an amount of fire damage equal to half your level." | effect:damage · effect:backlash | Critical failure: Lockout and ⌊level/2⌋ fire (the explode type) applied by itself | module: `onCriticalFailure` (flat-check, since 1.8.0) — the Lockout and a `damage` rider, `origin.half-level` of the explode type | Cloud, world pf, 10th level: d20 3 against DC 15 (a critical failure) left the lockout and took the inventor from 100 to 95 (⌊10/2⌋ = 5 fire). Control: d20 10, a plain failure, dealt nothing. | ✅ |
| INV-24e | "You can spend 10 minutes retuning your innovation and making adjustments to return it to functionality, at which point you can use unstable actions with that innovation again." | ending:activity | A 10-minute **Retune** ends the Lockout (and resets Unstable Redundancies) | module: the Lockout carries one charge and grants **Retune** (`originAction`); spending it ends the Lockout | Cloud, world pf: the lockout granted "Retune the innovation (10 minutes)"; using it removed the lockout, and Explode then posted again. The 10 minutes are the table's to pass; nothing advances world time. | ✅ |
| INV-24f | "To take an unstable action, you must be using your innovation (for example, wearing an armor innovation or wielding a weapon innovation)." | economy:requires | An unstable use is refused unless the armor innovation is worn or the weapon innovation wielded | module: `traitRequires` on the `innovation` feature — an unstable use needs the item at `flags.pf2e.innovationId` worn or held (`vanilla/trait-requires.mjs`) | Cloud, world pf: with the weapon innovation (a dagger) stowed, Explode was refused — "Dagger must be worn or wielded". Control: held, the same use posted. | ✅ |
| INV-24g | "If you have a minion innovation, some unstable actions are taken by the minion instead of you." | reach:companion | Those unstable actions are used by the construct Dependent, not the inventor | nothing |  | ☐ |
| INV-24h | "In these cases, only the minion can take that action, and the minion needs to have been Commanded that turn to take the action." | economy:requires · economy:minion-actions | The construct's unstable use is refused unless it was Commanded this turn | module: `dependents/minion-use.mjs` (new) — a construct's copy of its owner's action is refused unless Commanded this turn with the actions left; an unstable use is heard by the owner's innovation | Cloud, world pf, 7th-level construct inventor: the construct's Explode un-Commanded was refused "only when Commanded this turn"; Commanded, it went ahead and the owner's "Unstable check" rolled after it. With the owner locked out, it was refused "the innovation is locked out". | ✅ |
| INV-24i | "If you critically fail the flat check, the minion takes the damage instead of you." | reach:companion · effect:damage | A construct's critical failure damages the construct, not the inventor | nothing |  | ☐ |
| INV-24j | "Some actions have an Unstable Function entry, which you can use to add the unstable trait for a bigger benefit." | check:caster-choice · effect:trait-gained | The use asks stable or unstable; unstable adds the trait, the bigger effect and the flat check | module: `traitChoice` asks at use and stamps the chosen trait on the use's card (`vanilla/arms-strike.mjs`) | Cloud, world pf, ZZ Inv — Weapon L7 with Megaton Strike, used through an item macro: the use asked whether to add the unstable trait; with it, the unstable check followed (the trait read off the card); without it, none. | ✅ |
| INV-24k | "If you’re unable to use unstable actions, you can still use the action normally, but you can’t use the unstable function." | economy:requires | In Lockout, or not using the innovation, the action is offered stable only | module: `traitChoice` is not offered while the trait is forbidden or its `traitRequires` unmet | Cloud, world pf, ZZ Inv — Weapon L7 with Megaton Strike, used through an item macro: in a Lockout no question was asked and the use armed its stable die (2d8 + 2). Control: unlocked, it was asked. | ✅ |

### INV-25 Construct companions

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-25a | "Your construct companion has the minion trait, and you gain the Command a Construct action." | effect:companion · economy:granted-action | The Dependent carries the minion trait; the inventor has Command a Construct | module: Dependents grant the owner Command a Construct (`dependents/index.mjs`); the Dependent carries minion | Cloud, world pf, ZZ Inv — Construct L7 and its construct Dependent: the construct carries the minion trait, and the inventor holds Command a Construct (1 action) and Command a Construct (2 actions). Control: the weapon and armor fixtures hold neither. | ✅ |
| INV-25b | "auditory , concentrate" | — | Command a Construct's use carries the auditory and concentrate traits | module: the granted action's traits | Cloud, world pf, ZZ Inv — Construct L7 and its construct Dependent: both Command actions carry auditory and concentrate. | ✅ |
| INV-25c | "Your construct companion gains 2 actions during this turn." | economy:minion-actions | A 1-action Command gives the construct 2 actions this turn; un-Commanded it acts not at all | module: a 1-action Command gives the construct 2 actions this turn (a 2-action Command, 3); its Strikes (a check-pipeline gate) and its owner's actions spend them | Cloud, world pf: un-Commanded, the construct's Strike was refused; after a 1-action Command it Struck twice and the third was refused; a 2-action Explode spent both of a 1-action Command's actions. | ✅ |
| INV-25d | "If your companion is destroyed, you can spend 1 day of downtime and attempt a Crafting check with a high DC for your level." | check:skill · effect:repair | A destroyed construct offers a Rebuild: Crafting against the high level-based DC | nothing |  | ☐ |
| INV-25e | "On a success, you rebuild your companion." | effect:repair | Success restores the same Dependent at full Hit Points | nothing |  | ☐ |
| INV-25f | "You can have only one construct companion at a time, and you can have either a construct companion or an animal companion , but not both." | economy:requires | A second construct, or an animal companion beside it, is refused | nothing |  | ☐ |
| INV-25g | "You or an ally can ride your construct companion as long as your construct companion is at least one size larger than the rider." | when:mounted · economy:requires | Mounting is refused unless the construct is a size larger than the rider | nothing |  | ☐ |

### INV-26 Prototype construct companion

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-26a | "A companion has the same level you do." | effect:companion · scaling:from-level | The Dependent's level follows the inventor's | module: Dependents (`scripts/dependents/`, Docs/adr/0005) — the statistics from `construct-statistics.mjs`, written in pf2e's NPC shape | Cloud, world pf: ZZ Inv — Construct L7, built by pf2e's Inventor class choosing Construct Innovation — the module created its construct by itself, an NPC Dependent linked both ways: level 7 with its 7th-level inventor (and level 10 with a 10th-level owner earlier the same day). | ✅ |
| INV-26b | "Construct companions calculate their modifiers and DCs just as you do, with one difference: the only item bonuses they can benefit from are to Speed." | effect:companion · effect:bonus | The construct's statistics use the character formulas; item bonuses apply to its Speed only | nothing |  | ☐ |
| INV-26c | "A construct companion has the construct trait. It's not a living creature, nor is it undead ." | effect:companion | The Dependent has the construct trait, is neither living nor undead | module: Dependents (`scripts/dependents/`, Docs/adr/0005) — the statistics from `construct-statistics.mjs`, written in pf2e's NPC shape | Cloud, world pf: ZZ Inv — Construct L7, built by pf2e's Inventor class choosing Construct Innovation — the module created its construct by itself, an NPC Dependent linked both ways: the construct trait on the Dependent. | ✅ |
| INV-26d | "Your construct companion is trained in its unarmed attacks, unarmored defense, all saving throws, Perception, Acrobatics , and Athletics ." | effect:proficiency | Those ranks trained on the prototype | module: Dependents (`scripts/dependents/`, Docs/adr/0005) — the statistics from `construct-statistics.mjs`, written in pf2e's NPC shape | Cloud, world pf: ZZ Inv — Construct L7, built by pf2e's Inventor class choosing Construct Innovation — the module created its construct by itself, an NPC Dependent linked both ways: every number below is trained + level 7: attacks +12, AC 22, saves 11/12/10, Perception 10, Athletics and Acrobatics trained. | ✅ |
| INV-26e | "Construct companions can't use abilities that require greater Intelligence, such as Coerce or Decipher Writing , even if trained in the appropriate skill, unless they have an ability that allows it." | effect:forbid | Coerce, Decipher Writing and the like refused for the construct (lifted by Miracle Gears) | nothing |  | ☐ |
| INV-26f | "Your construct companion is either Small or Medium, chosen by you when you first gain the companion." | effect:size · check:caster-choice | Small or Medium asked at creation | module: Dependents (`scripts/dependents/`, Docs/adr/0005) — the statistics from `construct-statistics.mjs`, written in pf2e's NPC shape | Cloud, world pf: ZZ Inv — Construct L7, built by pf2e's Inventor class choosing Construct Innovation — the module created its construct by itself, an NPC Dependent linked both ways: Medium. The gap: the size is never asked; it defaults to Medium. | ⚠️ |
| INV-26g | "Its first unarmed attack deals 1d8 bludgeoning damage." | effect:strikes-granted | A melee unarmed Strike, 1d8 bludgeoning | module: Dependents (`scripts/dependents/`, Docs/adr/0005) — the statistics from `construct-statistics.mjs`, written in pf2e's NPC shape | Cloud, world pf: ZZ Inv — Construct L7, built by pf2e's Inventor class choosing Construct Innovation — the module created its construct by itself, an NPC Dependent linked both ways: Fist +12 for 1d8+3 bludgeoning, a melee unarmed Strike. | ✅ |
| INV-26h | "Its other unarmed attack deals 1d6 slashing or piercing damage (choose when you first gain the companion) and has the agile and finesse traits." | effect:strikes-granted · check:caster-choice | A second melee unarmed Strike, 1d6 slashing or piercing (asked at creation), agile and finesse | module: Dependents (`scripts/dependents/`, Docs/adr/0005) — the statistics from `construct-statistics.mjs`, written in pf2e's NPC shape | Cloud, world pf: ZZ Inv — Construct L7, built by pf2e's Inventor class choosing Construct Innovation — the module created its construct by itself, an NPC Dependent linked both ways: Spike +12 for 1d6+3 piercing, agile and finesse. The gap: slashing or piercing is never asked; it defaults to piercing. | ⚠️ |
| INV-26i | "A construct companion begins with base ability modifiers of Str +3, Dex +3, Con +2, Int –4, Wis +1, Cha +0." | effect:companion · effect:attribute | Those six modifiers on the prototype | module: Dependents (`scripts/dependents/`, Docs/adr/0005) — the statistics from `construct-statistics.mjs`, written in pf2e's NPC shape | Cloud, world pf: ZZ Inv — Construct L7, built by pf2e's Inventor class choosing Construct Innovation — the module created its construct by itself, an NPC Dependent linked both ways: Str +3, Dex +3, Con +2, Int −4, Wis +1, Cha +0. | ✅ |
| INV-26j | "Your construct companion has 10 Hit Points, plus a number of Hit Points equal to 6 plus its Constitution modifier for each level you have." | effect:hp-max · scaling:from-level | Max HP = 10 + (6 + Con) × inventor level, re-set on level-up | module: Dependents (`scripts/dependents/`, Docs/adr/0005) — the statistics from `construct-statistics.mjs`, written in pf2e's NPC shape | Cloud, world pf: ZZ Inv — Construct L7, built by pf2e's Inventor class choosing Construct Innovation — the module created its construct by itself, an NPC Dependent linked both ways: 66 Hit Points (10 + (6 + 2) × 7). | ✅ |
| INV-26k | "When your construct reaches 0 Hit Points, it becomes broken and begins sparking and might be destroyed if you don't Repair it." | effect:condition · effect:repair | At 0 HP the construct is broken and dying, not destroyed outright | nothing |  | ☐ |
| INV-26l | "This works the same as the normal dying rules and determines if your construct is destroyed, with the following two changes." | effect:condition-climbs · effect:death | The construct's dying climbs and its recovery checks run as a character's; dying 4 destroys it | nothing |  | ☐ |
| INV-26m | "First, most effects that end the dying condition don't work to save a construct companion" | effect:heal-blocked | Healing and effects that end dying do not stabilize the construct | nothing |  | ☐ |
| INV-26n | "but a construct can be stabilized using the Administer First Aid action, using the Crafting skill instead of Medicine ." | effect:stabilize · check:skill-swap | Administer First Aid on the construct rolls Crafting and stabilizes it | nothing |  | ☐ |
| INV-26o | "Second, instead of gaining and tracking the wounded condition, if your construct becomes broken in this way more than twice within a 10-minute period, it's destroyed, and you'll need to reconstruct it by spending a day of downtime." | effect:death · effect:condition-climbs | No wounded; a third drop to 0 within 10 minutes destroys the construct | nothing |  | ☐ |
| INV-26p | "Because it’s a construct, your construct companion is immune to bleed, death effects, disease , doomed , drained , fatigued , healing , nonlethal attacks, paralyzed, poison , sickened , unconscious , vitality , and void ." | effect:resistance | Those immunities on the Dependent | module: Dependents (`scripts/dependents/`, Docs/adr/0005) — the statistics from `construct-statistics.mjs`, written in pf2e's NPC shape | Cloud, world pf: ZZ Inv — Construct L7, built by pf2e's Inventor class choosing Construct Innovation — the module created its construct by itself, an NPC Dependent linked both ways: all fourteen immunities the text lists. The gap: pf2e adds spirit, which the text does not list. | ⚠️ |
| INV-26q | "It does not need to eat or breathe." | effect:breathing | The construct is never short of air | nothing | Nothing to automate: pf2e tracks neither food nor air. The construct Dependent carries the `construct` trait, which is what a GM ruling on suffocation reads. | — |
| INV-26r | "Because the construct isn’t a living creature, effects that heal living creatures can’t help it recover Hit Points." | effect:heal-blocked | Healing aimed at living creatures restores nothing to it | nothing | pf2e gives the construct immunity to healing and vitality, then applies every healing with its immunities skipped; a damage-bus stage (`vanilla/healing-immunity.mjs`) refuses healing received by a creature immune to it. Cloud, world pf: the 20 Hit Points a heal button passes left ZZ Inv — Construct L7's construct at 40. Control: the same 20 healed its living inventor 34 → 54, and 5 damage to the construct still landed (40 → 35); before the stage, the construct healed 40 → 60 | ✅ |
| INV-26s | "Restoring Hit Points to it requires using the Repair action or other means that can restore Hit Points to objects and nonliving creatures." | effect:repair | Repair restores the construct's Hit Points | nothing | The construct's owner is given Repair the Construct (`dependents/index.mjs`), the `repair` rider Haphazard Repair uses, needing a repair toolkit as Repair does. Cloud, world pf: Crafting (master) 29 against DC 23 (the construct's level), success, restored 5 + 5 × 3 = 20 (40 → 60) — through the healing refusal above. Control: with the toolkit removed it was refused "needs the right tools" and the Hit Points stayed 60 | ✅ |
| INV-26t | "Your construct companion has precise vision, imprecise hearing, and vague touch senses, but no sense of smell or taste." | effect:sense | Those senses on the Dependent, and no others | module: Dependents (`scripts/dependents/`, Docs/adr/0005) — the statistics from `construct-statistics.mjs`, written in pf2e's NPC shape | Cloud, world pf: ZZ Inv — Construct L7, built by pf2e's Inventor class choosing Construct Innovation — the module created its construct by itself, an NPC Dependent linked both ways: no special senses: pf2e's default precise vision, imprecise hearing and vague touch, which is what the rule describes. | ✅ |
| INV-26u | "Your construct companion has a Speed of 25 feet." | effect:speed | Land Speed 25 feet | module: Dependents (`scripts/dependents/`, Docs/adr/0005) — the statistics from `construct-statistics.mjs`, written in pf2e's NPC shape | Cloud, world pf: ZZ Inv — Construct L7, built by pf2e's Inventor class choosing Construct Innovation — the module created its construct by itself, an NPC Dependent linked both ways: land Speed 25. | ✅ |

### INV-27 Advanced construct companion

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-27a | "To advance a prototype construct companion to an advanced construct companion (usually a result of one of your class feat choices), make the following adjustments." | effect:companion · scaling:counts-higher | The feat that grants it moves the Dependent to the advanced tier | module: `tierOf` reads pf2e's Advanced Construct Companion, Incredible Construct Companion and Paragon Companion feats; the Dependent is re-derived on the next sync | Cloud, world pf, a 15th-level construct inventor built by pf2e's class: adding Advanced Construct Companion moved the Dependent from prototype to advanced. Control: removing it moved it back. | ✅ |
| INV-27b | "Increase its Strength, Dexterity, Constitution, and Wisdom modifiers by 1." | effect:attribute | Str, Dex, Con, Wis each +1 | nothing | Cloud, world pf, 15th: Str/Dex/Con/Wis 3/3/2/1 → 4/4/3/2 at advanced; Int stayed −4. | ✅ |
| INV-27c | "Increase its unarmed attack damage from one die to two dice (for instance, 1d8 to 2d8)." | effect:weapon-profile | Both unarmed attacks roll two dice | nothing | Cloud, world pf: fist 1d8 → 2d8, spike 1d6 → 2d6 (the launcher 1d4 → 2d4 with them). | ✅ |
| INV-27d | "Increase its proficiency rank for Perception and all saving throws to expert." | effect:proficiency | Perception and saves expert | nothing | Cloud, world pf, 15th: Perception 18 → 21 and Fortitude 19 → 22 — expert (+19) where it was trained (+17), with the ability +1. | ✅ |
| INV-27e | "Increase its proficiency ranks in Intimidation , Stealth , and Survival to trained." | effect:proficiency | Those three skills trained | nothing | Cloud, world pf: Intimidation +0 → +17, Stealth +3 → +21, Survival +1 → +19 — trained at 15th. | ✅ |
| INV-27f | "If the construct is your innovation and it was already trained in those skills from a modification, increase its proficiency rank in those skills to expert." | effect:proficiency | With Wonder Gears, expert instead | nothing |  | ☐ |
| INV-27g | "You can change your companion's Size, if you want, to either Small, Medium, or Large." | effect:size · check:caster-choice | The advance asks Small, Medium or Large | nothing |  | ☐ |

### INV-28 Incredible construct companion

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-28a | "Increase its Strength, Dexterity, Constitution and Wisdom modifiers by 2." | effect:attribute | Str, Dex, Con, Wis each +2 | nothing | Cloud, world pf: Str/Dex/Con/Wis 4/4/3/2 → 6/6/5/4 at incredible. | ✅ |
| INV-28b | "It deals 2 additional damage with its unarmed attacks." | effect:strike-damage | +2 damage on its unarmed Strikes | nothing | Cloud, world pf: fist 2d8 + 4 → 2d8 + 8 — Strength +2 and 2 more. | ✅ |
| INV-28c | "Its attacks become magical , allowing it to bypass resistances to non-magical attacks." | effect:strike-property | Its Strikes count as magical against resistance | nothing | Cloud, world pf: the fist, spike and launcher gained the magical trait at incredible. Control: advanced, none. | ✅ |
| INV-28d | "Increase its proficiency ranks in Athletics and Acrobatics to expert." | effect:proficiency | Athletics and Acrobatics expert | nothing | Cloud, world pf, 15th: Athletics and Acrobatics 21 → 25 — expert (+19) with Strength/Dexterity 6. | ✅ |

### INV-29 Paragon construct companion

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INV-29a | "Increase its Strength, Dexterity, Constitution, and Wisdom modifiers by 1." | effect:attribute | Str, Dex, Con, Wis each +1 more | nothing | Cloud, world pf: Str/Dex/Con/Wis 6/6/5/4 → 7/7/6/5 at paragon. | ✅ |
| INV-29b | "Increase its proficiency rank for unarmed attacks and unarmored defense to expert." | effect:proficiency | Unarmed attacks and unarmored defense expert | nothing | Cloud, world pf, 15th: attack 23 → 26 (expert unarmed, +19, with Str 7) and AC 33 → 36 (expert unarmored, with Dex 7). | ✅ |
| INV-29c | "Increase its proficiency ranks for Athletics , Acrobatics , saving throws, and Perception to master." | effect:proficiency | Those master | nothing | Cloud, world pf, 15th: Perception 23 → 26, Fortitude 24 → 27, Athletics and Acrobatics 25 → 28 — master (+21). | ✅ |
| INV-29d | "Increase its unarmed attack damage from two dice to three dice" | effect:weapon-profile | Both unarmed attacks roll three dice | nothing | Cloud, world pf: fist 2d8 → 3d8, spike 2d6 → 3d6. | ✅ |
| INV-29e | "and its additional damage with unarmed attacks from 2 to 4" | effect:strike-damage | +4 damage on its unarmed Strikes, replacing +2 | nothing | Cloud, world pf: fist 3d8 + 11 — Strength 7 and 4, replacing the 2 (incredible's 2d8 + 8 was Strength 6 and 2). | ✅ |

## Rulings

- **INV-01, INV-02** — pf2e's class item text is flavour only, so `class:inventor` quotes the chassis it encodes
  from Archives of Nethys; the level-by-level progression and the features pf2e grants from shared items are a
  separate `—` entry on the same page.
- **INV-03b** — "Your innovation's level is equal to your level": an item innovation's own level is set to the
  inventor's; a Dependent's actor level is the inventor's.
- **INV-05j** — a critical failure that ends a running Overdrive starts both Cooldowns (the minute after an
  Overdrive ends, and the 1d4 rounds); the use is refused while either runs.
- **INV-05m** — a success or critical success while under a failure's +1 fire (which is not "in Overdrive")
  starts a fresh Overdrive, replacing it.
- **INV-06b** — the +1/+2/+3 is keyed to the Overdrive feature held, not to the inventor's level as pf2e keys it.
- **INV-07d** — Explode's save is a basic Reflex save against the inventor class DC.
- **INV-09b** — the armor innovation's offensive boost applies only while the armor innovation is worn.
- **INV-13d** — "can't use" a feat that needed the previous innovation refuses its uses and suppresses its
  passive rules until it is retrained.
- **INV-17b** — the "critical specialization effect with your armor innovation" is read as the armor
  specialization effect.
- **INV-22e** — the weapon innovation's fire Overdrive is asked at each Overdrive use and held for that Overdrive.
- **INV-23** — the light mortar here is its framework, its innovation choices and its class-DC timing; its
  statistics, deploy, Aim, Load and Launch, the Dedication slot and Overdrive/Offensive Boost/Explode for the
  mortar are already `inventor-archetypes.md` (INA-08b, INA-15 to INA-20), its modifications
  `inventor-modifications.md`.
- **INV-24a** — the unstable flat check is one per use, rolled after the last Strike of a use that makes several.

Listed here for the owner to overrule.
