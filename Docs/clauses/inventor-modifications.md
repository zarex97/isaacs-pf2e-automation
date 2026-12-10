# Clauses — Inventor: modifications

*Every innovation modification, clausified: the weapon and armor modifications pf2e ships as class-feature items, and
the construct and light mortar modifications that live only as text inside other items (the construct, breakthrough,
revolutionary and light mortar innovation features, which the class tracker lists) — at all three tiers, initial,
breakthrough (7th) and revolutionary (15th). Each item is broken into **clauses**: independently-failable statements
quoted verbatim, one row each. Nothing is driven yet: every clause starts ☐.*

**Tracker issue:** #110 · **Source:** pf2e 8.4.1's own text (`build/data/pf2e-item-text.json`), and Archives of
Nethys' remastered text where pf2e ships none (`build/data/aon-text.json`).

Three things hold across the whole tracker and are not repeated on every row:

- **Weapon modifications** grant traits through `ItemAlteration` on `trackedItems.weaponInnovation`, which pf2e
  does. A row that grants a trait proves the trait *arrives* on the innovation's Strike; what the trait then *does*
  is the generic tracker's, `pf2e-weapon-traits.md` (WT-), cited by trait name. pf2e does nothing for hampering,
  tethered, concealable, razing or climbing, and sweep, backswing and forceful need a manual tick.
- **Armor modifications** are predicated on `armor:id:<innovationId>`, so pf2e already reads "while wearing" as the
  innovation being worn. Every "when under the effects of Overdrive" bonus is predicated on
  `self:effect:overdrive-success` / `-critical-success`, so it works only once Effect: Overdrive is on the inventor —
  which the module applies itself from Overdrive's own check (the class tracker).
- **Construct and light mortar modifications** are text only in pf2e. They apply to the **Dependents** — the
  construct companion and the light mortar, NPC actors the module creates and keeps in step with the inventor —
  and pf2e's 7th- and 15th-level choice prompts never offer them.

*How a clause is driven — the rig, the traps and what a ✅ owes — is `Docs/tools/live-verification.md`.*

## How a row is marked

| Mark | Meaning |
| :-- | :-- |
| ☐ | Not yet driven |
| ✅ | Driven live; the clause happened by itself |
| ⚠️ | Driven live; partially happens — the gap is named in **Evidence** |
| ❌ | Driven live; does not happen |
| 🔧 | Was ❌ or ⚠️, a fix has landed, awaiting re-drive |
| — | Nothing to automate (pure roleplaying / GM ruling) |

## Progress

| Mark | Clauses |
| :-- | --: |
| ☐ | 0 |
| ✅ | 172 |
| ⚠️ | 0 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 1 |
| **Total** | **173** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| INM-01 | `advanced-design` | Advanced Design (weapon, initial) | pf2e |
| INM-02 | `blunt-shot` | Blunt Shot (weapon, initial) | pf2e |
| INM-03 | `complex-simplicity` | Complex Simplicity (weapon, initial) | pf2e · aon:weapon-innovation |
| INM-04 | `dynamic-weighting` | Dynamic Weighting (weapon, initial) | pf2e · aon:weapon-innovation |
| INM-05 | `entangling-form` | Entangling Form (weapon, initial) | pf2e · aon:weapon-innovation |
| INM-06 | `hampering-spikes` | Hampering Spikes (weapon, initial) | pf2e · aon:weapon-innovation |
| INM-07 | `hefty-composition` | Hefty Composition (weapon, initial) | pf2e · aon:weapon-innovation |
| INM-08 | `modular-head` | Modular Head (weapon, initial) | pf2e |
| INM-09 | `pacification-tools` | Pacification Tools (weapon, initial) | pf2e · aon:weapon-innovation |
| INM-10 | `razor-prongs` | Razor Prongs (weapon, initial) | pf2e · aon:weapon-innovation |
| INM-11 | `segmented-frame` | Segmented Frame (weapon, initial) | pf2e |
| INM-12 | `advanced-rangefinder` | Advanced Rangefinder (weapon, breakthrough) | pf2e |
| INM-13 | `aerodynamic-construction` | Aerodynamic Construction (weapon, breakthrough) | pf2e |
| INM-14 | `inconspicuous-appearance` | Inconspicuous Appearance (weapon, breakthrough) | pf2e |
| INM-15 | `integrated-gauntlet` | Integrated Gauntlet (weapon, breakthrough) | pf2e · aon:weapon-innovation |
| INM-16 | `manifold-alloy` | Manifold Alloy (weapon, breakthrough) | pf2e |
| INM-17 | `rope-shot` | Rope Shot (weapon, breakthrough) | pf2e |
| INM-18 | `tangle-line` | Tangle Line (weapon, breakthrough) | pf2e |
| INM-19 | `attack-refiner` | Attack Refiner (weapon, revolutionary) | pf2e |
| INM-20 | `deadly-strike` | Deadly Strike (weapon, revolutionary) | pf2e |
| INM-21 | `enhanced-damage` | Enhanced Damage (weapon, revolutionary) | pf2e |
| INM-22 | `extensible-weapon` | Extensible Weapon (weapon, revolutionary) | pf2e |
| INM-23 | `impossible-alloy` | Impossible Alloy (weapon, revolutionary) | pf2e |
| INM-24 | `momentum-enhancer` | Momentum Enhancer (weapon, revolutionary) | pf2e |
| INM-25 | `omnirange-stabilizers` | Omnirange Stabilizers (weapon, revolutionary) | pf2e |
| INM-26 | `rune-capacity` | Rune Capacity (armor and weapon, revolutionary) | pf2e · pf2e:revolutionary-innovation |
| INM-27 | `harmonic-oscillator` | Harmonic Oscillator (armor, initial) | pf2e |
| INM-28 | `metallic-reactance` | Metallic Reactance (armor, initial) | pf2e |
| INM-29 | `muscular-exoskeleton` | Muscular Exoskeleton (armor, initial) | pf2e · aon:armor-innovation |
| INM-30 | `otherworldly-protection` | Otherworldly Protection (armor, initial) | pf2e |
| INM-31 | `phlogistonic-regulator` | Phlogistonic Regulator (armor, initial) | pf2e |
| INM-32 | `speed-boosters` | Speed Boosters (armor, initial) | pf2e |
| INM-33 | `subtle-dampeners` | Subtle Dampeners (armor, initial) | pf2e · aon:armor-innovation |
| INM-34 | `antimagic-plating` | Antimagic Plating (armor, breakthrough) | pf2e |
| INM-35 | `camouflage-pigmentation` | Camouflage Pigmentation (armor, breakthrough) | pf2e · pf2e:breakthrough-innovation |
| INM-36 | `dense-plating` | Dense Plating (armor, breakthrough) | pf2e |
| INM-37 | `enhanced-resistance` | Enhanced Resistance (armor, breakthrough) | pf2e |
| INM-38 | `heavy-construction` | Heavy Construction (armor, breakthrough) | pf2e · aon:armor-innovation |
| INM-39 | `hyper-boosters` | Hyper Boosters (armor, breakthrough) | pf2e |
| INM-40 | `layered-mesh` | Layered Mesh (armor, breakthrough) | pf2e |
| INM-41 | `tensile-absorption` | Tensile Absorption (armor, breakthrough) | pf2e |
| INM-42 | `automated-impediments` | Automated Impediments (armor, revolutionary) | pf2e |
| INM-43 | `energy-barrier` | Energy Barrier (armor, revolutionary) | pf2e |
| INM-44 | `incredible-resistance` | Incredible Resistance (armor, revolutionary) | pf2e |
| INM-45 | `multisensory-mask` | Multisensory Mask (armor, revolutionary) | pf2e |
| INM-46 | `perfect-fortification` | Perfect Fortification (armor, revolutionary) | pf2e · pf2e:revolutionary-innovation |
| INM-47 | `physical-protections` | Physical Protections (armor, revolutionary) | pf2e |
| INM-48 | — | Accelerated Mobility (construct, initial) | pf2e:construct-innovation |
| INM-49 | — | Amphibious Construction (construct, initial) | pf2e:construct-innovation |
| INM-50 | — | Increased Size (construct, initial) | pf2e:construct-innovation |
| INM-51 | — | Manual Dexterity (construct, initial) | pf2e:construct-innovation |
| INM-52 | — | Projectile Launcher (construct, initial) | pf2e:construct-innovation |
| INM-53 | — | Sensory Array (construct, initial) | pf2e:construct-innovation |
| INM-54 | — | Wonder Gears (construct, initial) | pf2e:construct-innovation |
| INM-55 | — | Advanced Weaponry (construct, breakthrough) | pf2e:breakthrough-innovation |
| INM-56 | — | Antimagic Construction (construct, breakthrough) | pf2e:breakthrough-innovation |
| INM-57 | — | Climbing Limbs (construct, breakthrough) | pf2e:breakthrough-innovation |
| INM-58 | — | Durable Construction (construct, breakthrough) | pf2e:breakthrough-innovation |
| INM-59 | — | Marvelous Gears (construct, breakthrough) | pf2e:breakthrough-innovation |
| INM-60 | — | Turret Configuration (construct, breakthrough) | pf2e:breakthrough-innovation |
| INM-61 | — | Flight Chassis (construct, revolutionary) | pf2e:revolutionary-innovation |
| INM-62 | — | Miracle Gears (construct, revolutionary) | pf2e:revolutionary-innovation |
| INM-63 | — | Resistant Coating (construct, revolutionary) | pf2e:revolutionary-innovation |
| INM-64 | — | Runic Keystone (construct, revolutionary) | pf2e:revolutionary-innovation |
| INM-65 | — | Wall Configuration (construct, revolutionary) | pf2e:revolutionary-innovation |
| INM-66 | — | Contained Shrapnel (light mortar, initial) | pf2e:light-mortar-innovation |
| INM-67 | — | Enhanced Shrapnel (light mortar, initial) | pf2e:light-mortar-innovation |
| INM-68 | — | Spring-Loaded (light mortar, initial) | pf2e:light-mortar-innovation |
| INM-69 | — | Blanching Chamber (light mortar, breakthrough) | pf2e:light-mortar-innovation |
| INM-70 | — | Earthbreaker (light mortar, breakthrough) | pf2e:light-mortar-innovation |
| INM-71 | — | Narrow Blast (light mortar, breakthrough) | pf2e:light-mortar-innovation |
| INM-72 | — | Enhanced Damage (light mortar, revolutionary) | pf2e:light-mortar-innovation |
| INM-73 | — | Impossible Alloy (light mortar, revolutionary) | pf2e:light-mortar-innovation |
| INM-74 | — | Precise Blast (light mortar, revolutionary) | pf2e:light-mortar-innovation |

## The clauses

### Weapon modifications — initial

#### INM-01 Advanced Design

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-01a | "Your weapon innovation uses the statistics of a level 0 advanced weapon of your choice." | effect:weapon-profile | The weapon-innovation choice offers level-0 advanced weapons; the granted weapon carries that weapon's statistics, and no other initial modification is granted beside it | pf2e: the weapon-innovation ChoiceSet admits `item:category:advanced`; the initial-modification GrantItem is predicated off for an advanced weapon | Cloud, world pf: a fresh inventor's weapon-innovation choice offered level-0 weapons of every category (274); choosing the advanced Gnome Flickmace granted it as the innovation, with Advanced Design the only initial modification offered, and the inventor trained in it (INV-22a). Control: with the martial Longsword, nine initial modifications were offered | ✅ |
| INM-01b | "It must be common or you must have access to it." | effect:weapon-profile · effect:gm-note | Only common advanced weapons are offered unless the GM has granted access; an uncommon or rare pick is whispered to the GM | nothing — pf2e's filter never tests rarity | `vanilla/innovation-item.mjs`: an uncommon or rare weapon granted as the innovation is whispered to the GM, whose call access is. Cloud, world pf: the uncommon Gnome Flickmace — one whisper ("needs the GM's access"). Control: the common Longsword — none. **Ruling:** pf2e has no access to test, so the choice is not filtered; the GM is told | ✅ |
| INM-01c | "You treat this as a martial weapon for the purposes of proficiency." | effect:proficiency | The innovation's attack uses the inventor's martial proficiency, not advanced | pf2e: `MartialProficiency` sameAs martial on the tracked weapon | Cloud, world pf, a copy of ZZ Inv — Weapon L7 with an advanced innovation (the weapon-innovation choice's `category:advanced` option): Expert 11 to hit. With pf2e's Advanced Design as shipped it read Untrained 0 — its own unslugged MartialProficiency beside the weapon innovation's; a rules patch (`content/vanilla/advanced-design.json`) removes it, and with the patch the same copy reads Expert 11. | ✅ |

#### INM-02 Blunt Shot

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-02a | "Ranged Only" | effect:feature-granted | Offered only for a ranged innovation | pf2e: each choice's own predicate on the innovation's options | Cloud, world pf: pf2e's initial-modification ChoiceSet, its predicates evaluated against the 1st-level warhammer inventor's own `weapon-innovation:*` options, offered advanced-design, dynamic-weighting, entangling-form, hampering-spikes, hefty-composition, modular-head, pacification-tools, razor-prongs, segmented-frame. Control: the same options as a ranged weapon offered advanced-design, blunt-shot, modular-head, segmented-frame. Blunt Shot was absent for the melee warhammer and offered as ranged. | ✅ |
| INM-02b | "Your innovation gains the concussive and ranged trip traits." | effect:trait-gained | Trait granted: the innovation's Strike carries concussive and ranged trip; what they do is WT (concussive, ranged trip) | pf2e: `ItemAlteration` traits +concussive, +ranged-trip | Cloud, world pf, ZZ Inv — Weapon L15 (Warhammer innovation; its own modifications removed), the modification added alone and read off the innovation Strike: concussive and ranged-trip on the Strike. Control: the bare Strike carried only shove, a d8 and MAP −5/−10. | ✅ |

#### INM-03 Complex Simplicity

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-03a | "Complex Simplicity (Simple Weapon Only)" | effect:feature-granted | Offered only for a simple innovation | pf2e: each choice's own predicate on the innovation's options | Cloud, world pf: pf2e's initial-modification ChoiceSet, its predicates evaluated against the 1st-level warhammer inventor's own `weapon-innovation:*` options, offered advanced-design, dynamic-weighting, entangling-form, hampering-spikes, hefty-composition, modular-head, pacification-tools, razor-prongs, segmented-frame. Control: the same options as a ranged weapon offered advanced-design, blunt-shot, modular-head, segmented-frame. Complex Simplicity was absent for the martial warhammer (it asks `weapon-innovation:category:simple`). | ✅ |
| INM-03b | "Increase your innovation's weapon damage die by one step (d4 to d6, d6 to d8, d8 to d10, d10 to d12)." | effect:die-step | The innovation's Strike rolls one die size larger | pf2e: `ItemAlteration` damage-dice-faces upgrade (latched, so nothing else can step it again) | Cloud, world pf, ZZ Inv — Weapon L15 (Warhammer innovation; its own modifications removed), the modification added alone and read off the innovation Strike: the damage die went d8 → d10. Control: the bare Strike carried only shove, a d8 and MAP −5/−10. | ✅ |
| INM-03c | "it gains two of the following traits of your choice: versatile B, versatile P, versatile S, or razing." | effect:trait-gained | Two different traits chosen at build arrive on the Strike; razing's behaviour is WT (razing) | pf2e: two `ChoiceSet`s + `ItemAlteration`; razing does nothing in pf2e | Cloud, world pf, ZZ Inv — Weapon L15 (Warhammer innovation; its own modifications removed), the modification added alone and read off the innovation Strike: the two traits chosen (razing, versatile P) on the Strike. Control: the bare Strike carried only shove, a d8 and MAP −5/−10. | ✅ |

#### INM-04 Dynamic Weighting

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-04a | "Dynamic Weighting (One-handed Melee Weapon Only; Can't Have the Agile, Attached, or Free-hand Trait)" | effect:feature-granted | Offered only for a one-handed melee innovation without agile, attached or free-hand | pf2e: each choice's own predicate on the innovation's options | Cloud, world pf: pf2e's initial-modification ChoiceSet, its predicates evaluated against the 1st-level warhammer inventor's own `weapon-innovation:*` options, offered advanced-design, dynamic-weighting, entangling-form, hampering-spikes, hefty-composition, modular-head, pacification-tools, razor-prongs, segmented-frame. Control: the same options as a ranged weapon offered advanced-design, blunt-shot, modular-head, segmented-frame. Dynamic Weighting was offered for the one-handed melee warhammer (no agile, attached or free-hand) and absent as ranged. | ✅ |
| INM-04b | "Your innovation gains the two-hand trait, with a damage die one size higher than the weapon's normal weapon damage die size" | effect:trait-gained · effect:die-step | A longsword innovation carries two-hand d10, and wielded in two hands rolls d10; WT (two-hand) | pf2e: `ItemAlteration` two-hand-d6…d12 keyed on the base die faces | Cloud, world pf, a copy of ZZ Inv — Weapon L7 (Warhammer, d8) with only Dynamic Weighting: traits versatile-b and two-hand-d10; one hand `1d8 + 2`, two hands `1d10 + 2`. Control: without it, neither trait. | ✅ |
| INM-04c | "Your innovation also gains the versatile B trait." | effect:trait-gained | Versatile B on the Strike | pf2e: `ItemAlteration` (written twice; harmless) | Cloud, world pf, ZZ Inv — Weapon L15 (Warhammer innovation; its own modifications removed), the modification added alone and read off the innovation Strike: versatile B on the Strike (with two-hand-d10). Control: the bare Strike carried only shove, a d8 and MAP −5/−10. | ✅ |
| INM-04d | "If it was a thrown weapon, it gains the tethered trait." | effect:trait-gained | A thrown innovation carries tethered; what tethered does is WT (tethered) | nothing — pf2e bug: no rule for the thrown → tethered clause — a rules patch; tethered itself does nothing in pf2e | A rules patch on Dynamic Weighting adds tethered to a thrown innovation. Cloud, world pf: a fresh inventor with a Spear (thrown 20) and Dynamic Weighting — the Spear carried versatile B, two-hand d8 and tethered. Control: a Longsword with Dynamic Weighting — no tethered | ✅ |

#### INM-05 Entangling Form

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-05a | "Entangling Form (Melee Only)" | effect:feature-granted | Offered only for a melee innovation | pf2e: each choice's own predicate on the innovation's options | Cloud, world pf: pf2e's initial-modification ChoiceSet, its predicates evaluated against the 1st-level warhammer inventor's own `weapon-innovation:*` options, offered advanced-design, dynamic-weighting, entangling-form, hampering-spikes, hefty-composition, modular-head, pacification-tools, razor-prongs, segmented-frame. Control: the same options as a ranged weapon offered advanced-design, blunt-shot, modular-head, segmented-frame. Entangling Form offered for melee, absent as ranged. | ✅ |
| INM-05b | "Your innovation gains the disarm, grapple, and trip traits." | effect:trait-gained | Trait granted: disarm, grapple and trip on the Strike, the maneuvers using the innovation's item bonus; WT (disarm, grapple, trip) | pf2e: `ItemAlteration` ×3 | Cloud, world pf, ZZ Inv — Weapon L15 (Warhammer innovation; its own modifications removed), the modification added alone and read off the innovation Strike: disarm, grapple and trip on the Strike. Control: the bare Strike carried only shove, a d8 and MAP −5/−10. | ✅ |

#### INM-06 Hampering Spikes

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-06a | "Hampering Spikes (Melee Only)" | effect:feature-granted | Offered only for a melee innovation | pf2e: each choice's own predicate on the innovation's options | Cloud, world pf: pf2e's initial-modification ChoiceSet, its predicates evaluated against the 1st-level warhammer inventor's own `weapon-innovation:*` options, offered advanced-design, dynamic-weighting, entangling-form, hampering-spikes, hefty-composition, modular-head, pacification-tools, razor-prongs, segmented-frame. Control: the same options as a ranged weapon offered advanced-design, blunt-shot, modular-head, segmented-frame. Hampering Spikes offered for melee, absent as ranged. | ✅ |
| INM-06b | "Your innovation gains the hampering, trip, and versatile P traits." | effect:trait-gained | Trait granted: hampering, trip and versatile P on the Strike; what hampering does is WT (hampering) | pf2e: `ItemAlteration` ×3; hampering does nothing in pf2e | Cloud, world pf, ZZ Inv — Weapon L15 (Warhammer innovation; its own modifications removed), the modification added alone and read off the innovation Strike: hampering, trip and versatile P on the Strike. Control: the bare Strike carried only shove, a d8 and MAP −5/−10. | ✅ |

#### INM-07 Hefty Composition

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-07a | "Hefty Composition (Melee Only)" | effect:feature-granted | Offered only for a melee innovation | pf2e: each choice's own predicate on the innovation's options | Cloud, world pf: pf2e's initial-modification ChoiceSet, its predicates evaluated against the 1st-level warhammer inventor's own `weapon-innovation:*` options, offered advanced-design, dynamic-weighting, entangling-form, hampering-spikes, hefty-composition, modular-head, pacification-tools, razor-prongs, segmented-frame. Control: the same options as a ranged weapon offered advanced-design, blunt-shot, modular-head, segmented-frame. Hefty Composition offered for melee, absent as ranged. | ✅ |
| INM-07b | "Your innovation gains the shove, razing, and versatile B traits." | effect:trait-gained | Trait granted: shove, razing and versatile B on the Strike; WT (shove, razing) | pf2e: `ItemAlteration` ×3; razing does nothing in pf2e | Cloud, world pf, ZZ Inv — Weapon L15 (Warhammer innovation; its own modifications removed), the modification added alone and read off the innovation Strike: shove, razing and versatile B on the Strike. Control: the bare Strike carried only shove, a d8 and MAP −5/−10. | ✅ |

#### INM-08 Modular Head

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-08a | "Your innovation gains the modular trait for bludgeoning, piercing, and slashing." | effect:trait-gained · economy:granted-action | Trait granted; switching the damage type is a granted Interact that costs 1 action; WT (modular) | pf2e: the modification adds modular; pf2e's Modular auxiliary action switches the type | Cloud, world pf, 15th-level warhammer inventor: with Modular Head the warhammer carried modular and its Strike gained a Modular action. Control: without it, neither (shove only; Change Grip, Sheathe, Drop). | ✅ |
| INM-08b | "When you Interact to use the modular trait, you can also choose to give the weapon the nonlethal trait if it doesn't currently have it, or to remove that trait if it's currently nonlethal." | effect:trait-gained · economy:granted-action | The same Interact offers nonlethal on / off; nonlethal changes only through it | partial: a free sheet toggle `nonlethal-modular-head` — no Interact, no action spent | Cloud, world pf, a clone of ZZ Inv — Weapon L15 with Modular Head: switching the warhammer's modular configuration to piercing asked "make the weapon nonlethal (yes) or lethal (no)?" → yes: the warhammer gained nonlethal; switching to slashing → no: it lost it (`asksToggle.onModular`). Control: pf2e's own sheet toggle was refused ("change it as you switch the weapon's modular configuration") and the trait stayed. | ✅ |

#### INM-09 Pacification Tools

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-09a | "Pacification Tools (Melee Only)" | effect:feature-granted | Offered only for a melee innovation | pf2e: each choice's own predicate on the innovation's options | Cloud, world pf: pf2e's initial-modification ChoiceSet, its predicates evaluated against the 1st-level warhammer inventor's own `weapon-innovation:*` options, offered advanced-design, dynamic-weighting, entangling-form, hampering-spikes, hefty-composition, modular-head, pacification-tools, razor-prongs, segmented-frame. Control: the same options as a ranged weapon offered advanced-design, blunt-shot, modular-head, segmented-frame. Pacification Tools offered for melee, absent as ranged. | ✅ |
| INM-09b | "Your innovation gains the disarm, hampering, and nonlethal traits." | effect:trait-gained | Trait granted: disarm and hampering always, nonlethal as chosen; WT (disarm, hampering) | pf2e: `ItemAlteration` +disarm, +hampering, +nonlethal behind a toggle; hampering does nothing in pf2e | Cloud, world pf: with Pacification Tools the warhammer gained disarm and hampering; nonlethal was not added — it is the wielder's choice (INM-09c). Control: without it, shove alone. | ✅ |
| INM-09c | "You can choose whether to apply the nonlethal trait on each attack with your innovation." | check:caster-choice | Each Strike with the innovation asks lethal or nonlethal at use | partial: one sticky sheet toggle `nonlethal-pacification-tools`, never asked | `asksToggle` with `onAttack: "innovation"` on Pacification Tools: before every attack roll with the innovation the user is asked, and pf2e's own `nonlethal-pacification-tools` toggle is set. Cloud, world pf, a fresh inventor holding a Longsword with Pacification Tools: first Strike answered nonlethal — the Longsword carried nonlethal and its damage roll `item:trait:nonlethal` (which `conditions/nonlethal.mjs` reads); second Strike answered lethal — neither. Control: the toggle answers per attack, the second undoing the first. **Note:** pf2e's toggle needs the innovation equipped | ✅ |

#### INM-10 Razor Prongs

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-10a | "Razor Prongs (Melee Only)" | effect:feature-granted | Offered only for a melee innovation | pf2e: each choice's own predicate on the innovation's options | Cloud, world pf: pf2e's initial-modification ChoiceSet, its predicates evaluated against the 1st-level warhammer inventor's own `weapon-innovation:*` options, offered advanced-design, dynamic-weighting, entangling-form, hampering-spikes, hefty-composition, modular-head, pacification-tools, razor-prongs, segmented-frame. Control: the same options as a ranged weapon offered advanced-design, blunt-shot, modular-head, segmented-frame. Razor Prongs offered for melee, absent as ranged. | ✅ |
| INM-10b | "Your innovation gains the tearing, trip, and versatile S traits." | effect:trait-gained | Trait granted: tearing, trip and versatile S on the Strike; WT (tearing) | pf2e: `ItemAlteration` ×3 | Cloud, world pf, ZZ Inv — Weapon L15 (Warhammer innovation; its own modifications removed), the modification added alone and read off the innovation Strike: tearing, trip and versatile S on the Strike, the damage reading + 1 bleed. Control: the bare Strike carried only shove, a d8 and MAP −5/−10. | ✅ |

#### INM-11 Segmented Frame

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-11a | "It gains the modular trait for bludgeoning, piercing, and slashing." | effect:trait-gained · economy:granted-action | Trait granted; switching costs a granted 1-action Interact; WT (modular) | partial: `ItemAlteration` +modular — switched for free | Cloud, world pf: with Segmented Frame the warhammer carried modular and gained the Modular action. Control: without it, neither. | ✅ |
| INM-11b | "You can Interact to collapse the item down to light Bulk or to return it to your normal form." | economy:granted-action · effect:item-changed | A granted 1-action Interact collapses or restores the innovation; collapsed, its Bulk reads L | partial: a free toggle `innovation-collapsed`; the Bulk never changes | Segmented Frame gives a granted Collapse or Extend (1 action, manipulate; `grantsAction` with `togglesEffect`); a rules patch makes pf2e's `innovation-collapsed` follow that effect instead of a free sheet tick. Cloud, world pf, a fresh Longsword inventor with Segmented Frame: Bulk 1; the action used — Bulk L; used again — Bulk 1. Control: before the action, 1 | ✅ |
| INM-11c | "When it's collapsed to light Bulk, it has the concealable trait, which grants you a +2 circumstance bonus to Stealth checks and DCs to hide or conceal the weapon." | effect:trait-gained · effect:bonus | Collapsed, the weapon carries concealable and the +2 applies to hiding it; WT (concealable) | partial: `ItemAlteration` +concealable when toggled; the +2 is nowhere | Collapsed, the innovation carried concealable (pf2e's own alteration, now following the effect), and a Conceal an Object check took Concealable +2 circumstance (`weapons/concealable.mjs`). Control: before collapsing and after extending, no concealable and no +2 | ✅ |

### Weapon modifications — breakthrough

#### INM-12 Advanced Rangefinder

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-12a | "Ranged Only" | effect:feature-granted | Offered at 7th and 15th only for a ranged, non-thrown innovation | pf2e: breakthrough and revolutionary ChoiceSet predicates | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Advanced Rangefinder offered to the Longbow and Piercing Wind (ranged); not to the Javelin (thrown) or the melee weapons. | ✅ |
| INM-12b | "Your innovation gains the backstabber trait" | effect:trait-gained | Trait granted; WT (backstabber) | pf2e: `ItemAlteration` +backstabber | Cloud, world pf, the same copy with its innovation given a 30-foot range: Advanced Rangefinder added backstabber. Control: without it, no backstabber. | ✅ |
| INM-12c | "increases its range increment by 20 feet." | effect:range | The Strike's range increment reads 20 feet more | pf2e: `ItemAlteration` range-increment +20 | Cloud, world pf: the 30-foot increment read 50 with Advanced Rangefinder. Control: 30 without it. | ✅ |

#### INM-13 Aerodynamic Construction

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-13a | "Melee Only" | effect:feature-granted | Offered only for a melee innovation | pf2e: ChoiceSet predicate `weapon-innovation:melee` | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Aerodynamic Construction offered to the Longsword and Bastard Sword (melee); not to the Longbow, Javelin or Piercing Wind. | ✅ |
| INM-13b | "Your innovation gains the sweep trait and the versatile S trait." | effect:trait-gained | Trait granted; sweep's bonus applies by itself on a second target; WT (sweep) | partial: `ItemAlteration` +sweep, +versatile-s — sweep needs a manual tick | Cloud, world pf: with Aerodynamic Construction the warhammer carried sweep and versatile S, and in combat its attack at a second target carried Sweep +1 by itself (the attack ledger, WT-22a). Control: its attacks at the first target, none. | ✅ |

#### INM-14 Inconspicuous Appearance

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-14a | "Melee Only" | effect:feature-granted | Offered only for a melee innovation | pf2e: ChoiceSet predicate `weapon-innovation:melee` | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Inconspicuous Appearance offered to the Longsword and Bastard Sword, at 7th and at 15th; not to the ranged weapons. | ✅ |
| INM-14b | "It gains the backstabber and versatile P traits." | effect:trait-gained | Trait granted; WT (backstabber) | pf2e: `ItemAlteration` ×2 | Cloud, world pf, ZZ Inv — Weapon L15 (Warhammer innovation; its own modifications removed), the modification added alone and read off the innovation Strike: backstabber and versatile P on the Strike. Control: the bare Strike carried only shove, a d8 and MAP −5/−10. | ✅ |
| INM-14c | "If the weapon has light Bulk, it also gains the concealable trait." | effect:trait-gained | A light-Bulk innovation carries concealable, a heavier one does not; WT (concealable) | pf2e: `ItemAlteration` predicated `item:bulk:light`; concealable does nothing in pf2e | Cloud, world pf: with Inconspicuous Appearance the innovation at 1 Bulk carried no concealable; at light Bulk it did. | ✅ |

#### INM-15 Integrated Gauntlet

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-15a | "Integrated Gauntlet (One-Handed Weapon Only; Can't Have the Two-Hand Trait or the Fatal Aim Trait)" | effect:feature-granted | Offered only for a one-handed innovation with neither two-hand nor fatal aim | partial: pf2e bug: the choice tests `weapon-innovation:trait:two-handed`, a trait that does not exist (pf2e's is `two-hand-dN`), and never fatal aim — a rules patch | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Integrated Gauntlet offered to the Longsword and the Javelin (one-handed); not to the Bastard Sword (two-hand) or Piercing Wind (fatal aim). A breakthrough and a revolutionary rules patch test `two-hand` and `fatal-aim`. Control: pf2e's own predicate passed both the Bastard Sword and Piercing Wind | ✅ |
| INM-15b | "Your innovation gains the free-hand trait." | effect:trait-gained | Trait granted; the hand stays free for tinkering; WT (free-hand) | pf2e: `ItemAlteration` +free-hand | Cloud, world pf: with Integrated Gauntlet the warhammer carried free-hand. Control: without it, not. | ✅ |
| INM-15c | "This cannot be used with weapons that have the two-hand or fatal aim traits." | effect:feature-granted | A two-hand (as Dynamic Weighting grants) or fatal-aim innovation is never offered it | partial: same bug as INM-15a — a rules patch | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): the Bastard Sword (two-hand d12) and Piercing Wind (fatal aim d10) were never offered Integrated Gauntlet, at 7th or 15th. Control: pf2e's unpatched predicate passed both | ✅ |

#### INM-16 Manifold Alloy

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-16a | "Your weapon innovation is cold iron and silver." | effect:strike-property | The innovation's Strikes carry both materials | pf2e: `AdjustStrike` materials cold iron and silver on the innovation's Strike | Cloud, world pf: the warhammer's damage roll carried `item:material:cold-iron` and `item:material:silver` with Manifold Alloy, neither without. | ✅ |
| INM-16b | "This means you deal more damage to a variety of supernatural creatures, such as demons, devils, and fey." | effect:strike-property | A cold-iron weakness and a silver weakness both trigger on a hit | pf2e: IWR reads the Strike's materials | Cloud, world pf, a copy of Weapon L7, dice at their lowest: with Manifold Alloy a 3-damage Strike took 8 from a dummy weak to cold iron 5 and 8 from one weak to silver 5. Control: without it, 3 and 3. | ✅ |

#### INM-17 Rope Shot

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-17a | "Ranged Only" | effect:feature-granted | Offered only for a ranged innovation, thrown ranged weapons included | partial: pf2e's choices exclude every thrown weapon, though the text grants tethered when thrown — a rules patch | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Rope Shot offered to the Longbow, Piercing Wind and the Javelin (thrown ranged included, by the patches); not to the melee weapons. Control: pf2e's own predicate refused the Javelin | ✅ |
| INM-17b | "Your weapon innovation gains the climbing and ranged trip traits" | effect:trait-gained | Trait granted; WT (climbing, ranged trip) | pf2e: `ItemAlteration` ×2; climbing does nothing in pf2e | Cloud, world pf: Rope Shot on the ranged innovation added climbing and ranged-trip. Control: without it, neither. | ✅ |
| INM-17c | "as well as the tethered trait if it is thrown" | effect:trait-gained | A thrown innovation carries tethered; WT (tethered) | pf2e: `ItemAlteration` predicated `item:trait:thrown` (unreachable through pf2e's choice, INM-17a); tethered does nothing in pf2e | Cloud, world pf: Rope Shot on a non-thrown innovation added no tethered; given thrown-20, it added tethered. | ✅ |

#### INM-18 Tangle Line

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-18a | "Thrown Only" | effect:feature-granted | Offered at 7th and at 15th to a thrown innovation that lacks it | partial: breakthrough predicate right; pf2e bug: the revolutionary list offers it only to an inventor who already has it (`feature:tangle-line`, inverted) — a rules patch | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Tangle Line offered to the Javelin at 7th and at 15th; to no other weapon (the revolutionary patch of INV-19b) | ✅ |
| INM-18b | "Your innovation gains the parry, ranged trip and tethered traits." | effect:trait-gained | Trait granted; WT (parry, ranged trip, tethered) | pf2e: `ItemAlteration` ×3; tethered does nothing in pf2e | Cloud, world pf: Tangle Line added parry, ranged-trip and tethered. Control: without it, none. | ✅ |

### Weapon modifications — revolutionary

#### INM-19 Attack Refiner

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-19a | "Your innovation gains the backswing and forceful traits." | effect:trait-gained | Trait granted; backswing after a miss and forceful on the second and later hits apply by themselves; WT (backswing, forceful) | partial: `ItemAlteration` ×2 — both need a manual tick | Cloud, world pf, ZZ Inv — Weapon L7 given Attack Refiner (the warhammer then carried backswing and forceful), in an encounter: a first Strike missed (+11); the second rolled +7 — backswing +1 with the −5 — and hit for 1d8 + 3, forceful +1 (one die); the third rolled +2 — backswing +1 with the −10 — and hit for 1d8 + 4, forceful +2 (double), each by itself (the attack ledger, WT-03 and WT-10). Control: the first Strike, with no miss and no attack before it, carried neither. | ✅ |

#### INM-20 Deadly Strike

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-20a | "Your innovation gains the deadly d8 trait." | effect:trait-gained | A non-deadly innovation's critical hits add a d8 | pf2e: `ChoiceSet` + `ItemAlteration` deadly-d8 | Cloud, world pf, ZZ Inv — Weapon L15 (Warhammer innovation; its own modifications removed), the modification added alone and read off the innovation Strike: deadly d8 on the Strike. Control: the bare Strike carried only shove, a d8 and MAP −5/−10. | ✅ |
| INM-20b | "If your innovation was already deadly, increase the die by up to two die sizes (d6 to d10, d8 to d12), to a maximum of deadly d12." | effect:die-step · effect:trait-gained | A deadly d6 innovation rolls deadly d10 on a critical hit, d8 rolls d12, never above d12 | partial: the larger deadly trait is added beside the base one, not in its place — prove which die pf2e rolls | pf2e's own: Deadly Strike replaces a deadly trait with the one two sizes larger. Cloud, world pf: a fresh inventor with a Rapier (deadly d8) — its critical hit rolled 2 × 1d6 + 1d8; with Deadly Strike added, the trait read deadly d12 (no deadly d8 beside it) and the critical rolled 2 × 1d6 + 1d12. Control: the first critical, before Deadly Strike | ✅ |

#### INM-21 Enhanced Damage

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-21a | "Increase your innovation's weapon damage die by one step (d4 to d6, d6 to d8, d8 to d10, d10 to d12)." | effect:die-step | The Strike rolls one die size larger | pf2e: `ItemAlteration` damage-dice-faces upgrade | Cloud, world pf, ZZ Inv — Weapon L15 (Warhammer innovation; its own modifications removed), the modification added alone and read off the innovation Strike: the damage die went d8 → d10. Control: the bare Strike carried only shove, a d8 and MAP −5/−10. | ✅ |
| INM-21b | "As normal, you can't increase your die by more than one size, so this modification isn't cumulative with complex simplicity." | effect:die-step | With Complex Simplicity too, the die is still only one step up | pf2e: the upgrade latches (`damageFacesUpgraded`), so a second step is a no-op | Cloud, world pf, a copy of ZZ Inv — Weapon L7 (Warhammer d8): Enhanced Damage → `1d10 + 2`; with Complex Simplicity as well → still `1d10 + 2` (pf2e's damage-faces upgrade latches). | ✅ |

#### INM-22 Extensible Weapon

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-22a | "Melee only" | effect:feature-granted | Offered only for a melee innovation | pf2e: revolutionary ChoiceSet predicate | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Extensible Weapon offered at 15th to the Longsword and Bastard Sword; not to the ranged weapons | ✅ |
| INM-22b | "Your innovation gains the reach trait." | effect:trait-gained · effect:range | The innovation's Strike reaches 10 feet; the inventor's other attacks and reactions keep their own reach | module: a rules patch (`content/vanilla/extensible-weapon.json`) removes pf2e's +5 to the actor's base reach; pf2e's ItemAlteration grants the reach trait | Cloud, world pf, ZZ Inv — Weapon L15: with Extensible Weapon the actor's base reach reads 5 and the innovation carries reach. Control: the patch switched off on the item (the GM's switch), the base reach reads 10 — every attack lengthened, pf2e's bug. | ✅ |
| INM-22c | "If the weapon already had the reach trait, it increases your reach by an additional 10 feet, instead of the usual additional 5 feet." | effect:range | A reach innovation's Strike reaches 15 feet (Medium wielder) | nothing — pf2e has no case for an innovation that already had reach | Cloud, world pf, copies of Weapon L7: a plain innovation with Extensible Weapon reaches 10; one whose chosen weapon had reach reaches 15 (trait reach-15); unarmed attacks stay at 5 either way. pf2e as shipped gave the reach weapon 10 — its +5 to base reach never applied, and would have reached every attack — so a rules patch (`content/vanilla/extensible-weapon.json`) drops it and gives reach-15 in place of reach to a weapon that had it. | ✅ |

#### INM-23 Impossible Alloy

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-23a | "Your innovation is treated as all seven skymetals (abysium, adamantine, djezet, inubrix, noqual, orichalcum, and siccatite)." | effect:strike-property | A weakness to any one of the seven triggers on a hit | module: a rules patch (`content/vanilla/impossible-alloy.json`) adds seven `AdjustStrike` materials, the shape pf2e's own Manifold Alloy uses | Cloud, world pf, ZZ Inv — Weapon L15 given Impossible Alloy (7 strike adjustments): a Training Dummy weak 10 to adamantine took 27 from a 17-damage Strike (17 + 10), applied from the card. Control: the same Strike before the alloy, 17 rolled and 17 taken; Weapon L7 without it, 8 and 8. | ✅ |
| INM-23b | "though you don't apply any of the other special effects for weapons made of those skymetals." | effect:strike-property | Only the damage interactions apply; no material's other property (adamantine against Hardness, noqual against magic) does | nothing | pf2e's Impossible Alloy adds the skymetals to the Strike's damage only (`AdjustStrike` materials): the innovation's own material stays none, so no material's other properties follow. Cloud, world pf: a fresh Longsword inventor with Impossible Alloy — material none, its damage instance carrying abysium, adamantine, djezet, inubrix, noqual, orichalcum and siccatite. Control: a longsword actually made of adamantine reads material adamantine | ✅ |

#### INM-24 Momentum Enhancer

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-24a | "Your innovation gains the agile trait" | effect:trait-gained | The innovation's multiple attack penalty is −4/−8 | pf2e: `ItemAlteration` +agile | Cloud, world pf, ZZ Inv — Weapon L15 (Warhammer innovation; its own modifications removed), the modification added alone and read off the innovation Strike: agile on the Strike; its variants read MAP −4 and −8. Control: the bare Strike carried only shove, a d8 and MAP −5/−10. | ✅ |
| INM-24b | "if it had the reload ability, you can reload once per round as a free action." | economy:action-cost · economy:once-per-round · economy:granted-action | A reload innovation gets a granted free-action reload, refused a second time in the round | nothing | Table key `grantsAction` on Momentum Enhancer (`vanilla/grants-action.mjs`): a reloading innovation's inventor has Reload (Momentum Enhancer), a free action with pf2e's frequency 1 per round. Cloud, world pf: a fresh inventor with a Crossbow (reload 1) given Momentum Enhancer — the action granted; used through its item macro once (posted, uses 1 → 0), then refused ("no uses left (1 per round)"), nothing more posted. Control: a Longsword inventor (reload –) given Momentum Enhancer — no action | ✅ |

#### INM-25 Omnirange Stabilizers

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-25a | "Ranged only" | effect:feature-granted | Offered only for a ranged innovation | pf2e: revolutionary ChoiceSet predicate | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Omnirange Stabilizers offered at 15th to the Longbow, Javelin and Piercing Wind; not to the melee weapons | ✅ |
| INM-25b | "If your innovation had the volley trait, remove the volley trait." | effect:trait-gained | A volley innovation loses its volley penalty and gets no range increase | partial: pf2e bug: the check tests `item:trait:volley`, but the trait is `volley-30` and kin, so it never matches — a rules patch | Cloud, world pf: a 100-foot innovation with volley 30 and Omnirange Stabilizers lost the volley trait and kept 100 feet. | ✅ |
| INM-25c | "Otherwise, increase your innovation's range increment by 50 feet or an amount equal to the weapon's base range increment, whichever is more" | effect:range | A 60-foot innovation reads 120 feet, a 30-foot one 80 feet | partial: pf2e bug: always +50, and also on a volley weapon — a rules patch | Cloud, world pf: with Omnirange Stabilizers a 30-foot increment read 80, 50 read 100, 60 read 120, 100 read 200, 300 read 600. pf2e as shipped added 50 to every increment (60 → 110); a rules patch (`content/vanilla/omnirange-stabilizers.json`) doubles an increment above 50 (applied first) and adds 50 otherwise. | ✅ |

#### INM-26 Rune Capacity

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-26a | "Your innovation can have one more property rune than a normal item of its kind (to a maximum of four property runes with a +3 potency armor)." | effect:item-granted | The armor innovation accepts potency + 1 property runes, at most four | nothing — no rules, and pf2e counts slots in `getPropertyRuneSlots`, a free function with no method to wrap: a new interception point | Cloud, world pf, a clone of ZZ Inv — Armor L15 (a +1 Power Suit with slick and shadow): with Rune Capacity the suit kept both — "+1 Slick Shadow Power Suit" (the new `itemPreparation` stage gives back what pf2e's trim to the potency took, `extraPropertyRune`). Control: without it, pf2e kept slick alone. | ✅ |
| INM-26b | "Your innovation can have one more property rune than a normal item of its kind (to a maximum of four property runes with a +3 potency weapon)." | effect:item-granted | The weapon innovation accepts potency + 1 property runes, at most four, and each etched rune works | nothing — same as INM-26a | Cloud, world pf, a clone of ZZ Inv — Weapon L15 (+1 Flaming Warhammer) with Rune Capacity: "Etch an Extra Property Rune" added Frost, and both worked — the Strike went (1d8 + 6) bludgeoning + 2d6 fire → … + 1d6 cold; a third etching → "has no room for another property rune"; at +3, five runes were cut to four. Control: Rune Capacity removed → pf2e's three at +3, and the action gone. | ✅ |

### Armor modifications — initial

#### INM-27 Harmonic Oscillator

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-27a | "You gain resistance equal to 3 + half your level to force and sonic damage." | effect:resistance · scaling:from-level | Wearing the innovation at 7th: force and sonic resistance 6; not worn, none | pf2e: `Resistance` predicated `armor:id` | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: force and sonic resistance 10 worn (3 + ⌊15/2⌋, the row's 6 at 7th). Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |
| INM-27b | "When under the effects of Overdrive, the resistance increases by 2." | effect:resistance | In Overdrive (success or critical success): 8 at 7th; after a failed Overdrive: 6 | pf2e: a second `Resistance` on `self:effect:overdrive-success` / `-critical-success` — works once Effect: Overdrive is on | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: 12 with a success Overdrive on (+2). Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |

#### INM-28 Metallic Reactance

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-28a | "You gain resistance equal to 3 + half your level to acid and electricity damage." | effect:resistance · scaling:from-level | Wearing the innovation at 7th: acid and electricity resistance 6 | pf2e: `Resistance` predicated `armor:id` | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: acid and electricity resistance 10 worn. Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |
| INM-28b | "When under the effects of Overdrive, the resistance increases by 2." | effect:resistance | In Overdrive: 8 at 7th | pf2e: second `Resistance` on the Overdrive options — works once Effect: Overdrive is on | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: 12 in Overdrive. Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |

#### INM-29 Muscular Exoskeleton

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-29a | "Muscular Exoskeleton (Power Suit Only)" | effect:feature-granted | Offered only with a power suit | pf2e: choice tag and predicate `armor-innovation:power-suit` (pf2e's own text omits the restriction) | Cloud, world pf: the initial-modification ChoiceSet asked for a power suit offers Muscular Exoskeleton; for a subterfuge suit it does not. | ✅ |
| INM-29b | "When under the effects of Overdrive, you gain a +1 circumstance bonus to Athletics checks" | effect:bonus | In Overdrive, wearing the suit: +1 circumstance to Athletics; out of it, nothing | pf2e: a circumstance `FlatModifier` on Athletics, predicated on the worn power-suit innovation and Overdrive (success or critical success) | Cloud, world pf, 15th-level armor inventor: Athletics carried Muscular Exoskeleton in Overdrive with the suit worn. Controls: out of Overdrive, none; in Overdrive with the suit off, none. | ✅ |
| INM-29c | "if you're a master in Crafting, this increases to a +2 circumstance bonus." | effect:bonus · scaling:from-proficiency | Master in Crafting: +2 | pf2e: `AdjustModifier` upgrade at Crafting rank 3 | Cloud, world pf: at legendary Crafting the bonus was +2 — Athletics −2 (the suit's check penalty) → 0 in Overdrive. | ✅ |

#### INM-30 Otherworldly Protection

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-30a | "You gain resistance equal to 3 + half your level to void damage, or to vitality damage if you have void healing (such as if you're a dhampir)." | effect:resistance · scaling:from-level | Void resistance 3 + half level; with void healing, vitality instead | pf2e: `Resistance` on `self:negative-healing` / not | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: void resistance 10 worn (3 + 7). Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |
| INM-30b | "You gain the same amount of resistance to spirit damage." | effect:resistance | Spirit resistance of the same amount | pf2e: `Resistance` spirit | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: spirit resistance 10 worn. Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |
| INM-30c | "If you are sanctified (such as by also being a champion or cleric dedicated to a deity who allows or enforces sanctification) this resistance applies to unholy damage (if you are sanctified holy) or holy damage (if you are sanctified unholy)" | effect:resistance | Sanctified holy: resistance to unholy damage; sanctified unholy: to holy | pf2e: `Resistance` on `sanctification:holy` / `:unholy` | Cloud, world pf, a copy of ZZ Inv — Armor L15 with Otherworldly Protection: void 10 and spirit 10; with `sanctification:holy` also unholy 10. Control: unsanctified, no unholy resistance. | ✅ |
| INM-30d | "regardless of what other traits the damage has" | effect:resistance | Fire damage with the unholy trait is still reduced for a holy inventor | pf2e: holy/unholy resistance keyed on the trait — prove it | Cloud, world pf: the sanctified copy took 10 of 20 fire damage carrying the unholy trait, and all 20 of plain fire. | ✅ |

#### INM-31 Phlogistonic Regulator

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-31a | "You gain resistance equal to half your level to cold and fire damage." | effect:resistance · scaling:from-level | Wearing the innovation at 7th: cold and fire resistance 3 | pf2e: `Resistance` predicated `armor:id` | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: cold and fire resistance 7 worn (⌊15/2⌋). Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |
| INM-31b | "When under the effects of Overdrive, the resistance increases by 2." | effect:resistance | In Overdrive: 5 at 7th | pf2e: second `Resistance` on the Overdrive options — works once Effect: Overdrive is on | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: 9 in Overdrive. Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |

#### INM-32 Speed Boosters

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-32a | "You gain a +5-foot status bonus to your Speed" | effect:speed | Wearing the innovation: land Speed +5 status | pf2e: `FlatModifier` land-speed predicated `armor:id` | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: land Speed 20 → 25 worn (+5 status over the suit's −5). Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |
| INM-32b | "which increases to a +10-foot status bonus when under the effects of Overdrive." | effect:speed | In Overdrive: +10 | pf2e: `AdjustModifier` upgrade on the Overdrive options — works once Effect: Overdrive is on | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: 30 in Overdrive (+10). Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |

#### INM-33 Subtle Dampeners

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-33a | "Subtle Dampeners (Subterfuge Suit Only)" | effect:feature-granted | Offered only with a subterfuge suit | pf2e: choice tag and predicate `armor-innovation:subterfuge-suit` (pf2e's own text omits the restriction) | Cloud, world pf: the same ChoiceSet offers Subtle Dampeners for a subterfuge suit and not for a power suit. | ✅ |
| INM-33b | "When under the effects of Overdrive, you gain a +1 circumstance bonus to Stealth checks." | effect:bonus | In Overdrive, wearing the suit: +1 circumstance to Stealth | pf2e: `FlatModifier` on the Overdrive options — works once Effect: Overdrive is on | Cloud, world pf, a copy of Armor L15 as a subterfuge suit with Subtle Dampeners, Crafting expert: in Overdrive, Stealth +1 circumstance. Control: out of Overdrive, none. | ✅ |
| INM-33c | "If you're a master in Crafting, this increases to a +2 circumstance bonus." | effect:bonus · scaling:from-proficiency | Master in Crafting: +2 | pf2e: `AdjustModifier` upgrade at Crafting rank 3 | Cloud, world pf: the same copy at legendary Crafting, in Overdrive → +2. pf2e's AdjustModifier upgrade never applied (the +1 stayed); a rules patch (`content/vanilla/subtle-dampeners.json`) replaces it with a second circumstance modifier of +2 at master, slugged apart so pf2e keeps both and uses the higher. | ✅ |

### Armor modifications — breakthrough

#### INM-34 Antimagic Plating

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-34a | "While wearing the armor, you gain a +1 circumstance bonus to all saving throws against spells and to AC against spells." | effect:bonus | Against a spell: +1 circumstance to the save and to AC; against a non-spell: nothing | pf2e: a circumstance `FlatModifier` on AC and saves, predicated on the worn innovation and `item:type:spell` | Cloud, world pf: a Reflex save against a spell carried Antimagic Plating +1; the same save against something else carried none. | ✅ |
| INM-34b | "Against spells that target the armor directly, you instead gain a +4 circumstance bonus to all saving throws and to AC." | effect:bonus · reach:object | A spell aimed at the worn armor (heat metal) meets +4 instead of +1 | nothing | Cloud, world pf, a clone of ZZ Inv — Armor L15 with Antimagic Plating: a Reflex save against heat metal carried "Antimagic Plating (a spell aimed at the armor) +4" and pf2e's +1 switched off (circumstance bonuses do not stack; `armorSpellBonus`, heat metal listed by the ruling). Control: the same save against fireball carried only the +1. | ✅ |

#### INM-35 Camouflage Pigmentation

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-35a | "Camouflage Pigmentation (Subterfuge Suit Only)" | effect:feature-granted | Offered only with a subterfuge suit | pf2e: breakthrough predicate `armor-innovation:subterfuge-suit` (the item's own text omits the restriction) | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Camouflage Pigmentation offered to the Subterfuge Suit; not to the Power Suit | ✅ |
| INM-35b | "While wearing your armor, you can Hide even without cover or concealment" | effect:hide-anywhere | Hide is not refused for want of cover or concealment while the suit is worn | nothing — no rules | Cloud, world pf, a clone of Armor L15 with Camouflage Pigmentation, no cover and not concealed: pf2e's Hide rolled with no question (`hidesAnywhere`; Hide and Sneak now ask a creature with neither cover nor concealment whether it has any). Control: Camouflage Pigmentation removed → "Does ZZ Hide clone have cover or concealment …?" → no → refused, nothing rolled. | ✅ |
| INM-35c | "as long as you stay still" | effect:hide-anywhere · when:self-moves | After a move action this turn, Hide without cover is refused again | nothing | Cloud, world pf: after the clone's token moved this turn, Hide asked "has moved this turn. Does it have cover or concealment …?" → no → refused. Control: before it moved, Hide rolled unasked (INM-35b). | ✅ |

#### INM-36 Dense Plating

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-36a | "While wearing your armor, you gain resistance to slashing damage equal to half your level." | effect:resistance · scaling:from-level | Worn at 8th: slashing resistance 4 | pf2e: `Resistance` predicated `armor:id` | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: slashing resistance 7 worn (⌊15/2⌋; the row's 4 at 8th). Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |

#### INM-37 Enhanced Resistance

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-37a | "The resistance from your initial armor modification adds your full level, instead of half your level" | effect:resistance · scaling:from-level | At 8th: Harmonic Oscillator and Metallic Reactance 11 (13 in Overdrive), Phlogistonic Regulator 8 (10), Otherworldly Protection 11 | module: a rules patch (`content/vanilla/enhanced-resistance.json`) restores the 3 + to Harmonic Oscillator and Metallic Reactance | Cloud, world pf, ZZ Inv — Armor L15 (worn): Harmonic Oscillator force and sonic 18, Metallic Reactance acid and electricity 18 (3 + 15) with the patch, 15 without it (pf2e's dropped 3). Given Phlogistonic Regulator and Otherworldly Protection: Enhanced Resistance on the Regulator → cold and fire 7 → 15 (half level → full); on Otherworldly Protection → spirit and void 10 → 18 (3 + half → 3 + full). Control: each without Enhanced Resistance, 7 and 10. | ✅ |
| INM-37b | "(for instance, phlogistonic regulator's resistance would increase to your level)" | effect:resistance | Phlogistonic Regulator at 8th: 8, 10 in Overdrive | pf2e: `Resistance` level and level + 2 | Cloud, world pf, a copy of Armor L15 (15th): Phlogistonic Regulator cold and fire 7; with Enhanced Resistance on it, 15, and 17 in Overdrive. | ✅ |
| INM-37c | "If you have more than one initial modification that gives resistance, choose which one this applies to." | effect:feature-granted | The choice is asked and only the chosen one grows | pf2e: `ChoiceSet` among the four the inventor has | Cloud, world pf: beside Metallic Reactance, Enhanced Resistance chosen for Phlogistonic Regulator raised cold and fire 7 → 15 and left acid and electricity at 10. The choice is pf2e's ChoiceSet among the inventor's resistance modifications (given here as its answer). | ✅ |

#### INM-38 Heavy Construction

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-38a | "Power Suit only" | effect:feature-granted | Offered only with a power suit | pf2e: breakthrough predicate `armor-innovation:power-suit` | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Heavy Construction offered to the Power Suit at 7th and 15th; not to the Subterfuge Suit | ✅ |
| INM-38b | "Your innovation becomes heavy armor" | effect:armor-profile | The suit's category reads heavy; heavy-armor rules (and armor specialization, AS-) follow | pf2e: an `ItemAlteration` to category heavy | Cloud, world pf, 15th-level armor inventor: with Heavy Construction the Power Suit read heavy, and the heavy specialization followed (INM-38f). Control: without it, medium. | ✅ |
| INM-38c | "your proficiency in your innovation armor (but no other heavy armor) advances to be equal to your proficiency in medium armor." | effect:proficiency | The suit's AC uses the medium-armor rank; another heavy armor is still untrained | pf2e: a `MartialProficiency` for the innovation, the same as medium | Cloud, world pf: AC stayed 34 with the suit heavy though heavy armor is untrained (rank 0) — the suit used the medium rank (expert). | ✅ |
| INM-38d | "If your Strength modifier is at least +3, you remove the Speed penalty entirely instead of reducing it to –5 feet." | effect:armor-profile · effect:speed | Str +3: no Speed penalty; Str +2: −10 feet | module: pf2e's Speed-penalty alteration never fires (it reads Strength before there is one) — a rules patch replaces it with −5 to all Speeds below Strength +3 | Cloud, world pf: Strength +0 → land 15 (−10) and fly 15; Strength +3 → land 25, no penalty. Control: without the modification, land 20 (the medium suit's −5). | ✅ |
| INM-38e | "The armor's adjusted statistics are: AC Bonus +5; Dex Cap +1; Check Penalty –2; Speed Penalty –10 feet; Strength +3; Bulk 3" | effect:armor-profile | The sheet reads AC +5, Dex cap +1, check −2, Strength 3, Bulk 3 | pf2e: AC, Dex cap and check penalty are already the power suit's; `ItemAlteration` Strength 3, Bulk 3 | Cloud, world pf: with Heavy Construction the suit read AC +5, Dex cap +1, check −2, Strength 3, Bulk 3 (Bulk 2 without). | ✅ |
| INM-38f | "Group plate" | effect:armor-profile | The suit's group reads plate | module: a rules patch adds an `ItemAlteration` group plate (pf2e left it composite) | **Ruling:** the remastered text (Archives of Nethys) says group plate; it is followed over pf2e's composite, which only matters for armor specialization (AS-) Cloud, world pf: the suit's group read plate with the modification, composite without; its specialization became plate's — slashing 2, not piercing. | ✅ |
| INM-38g | "Armor Traits bulwark, entrench melee and ranged" | effect:armor-profile · effect:trait-gained | The suit carries bulwark, entrench melee and entrench ranged, and each does what it says | pf2e: `ItemAlteration` traits ×3 — prove bulwark's Reflex bonus and both entrench traits | Cloud, world pf, ZZ Inv — Armor L15 given Heavy Construction: the suit read heavy with bulwark, entrench-melee and entrench-ranged, and the wearer was granted Entrench (melee) and Entrench (ranged) (`weapons/entrench.mjs`; pf2e has no such action), gone when the suit came off and back when it went on. A Reflex save against a damaging effect rolled +22 — bulwark +3 in place of Dex 0 (pf2e's own); any other Reflex +19. The Training Dummy's attacks were against AC 34 (Fist) and 34 (sling); after Entrench (melee) 35 and 34; after Entrench (ranged) too, 35 and 35 — each +1 circumstance until the start of the next turn. Control: without Heavy Construction the same damaging-effect Reflex was +19 and no Entrench was granted. | ✅ |

#### INM-39 Hyper Boosters

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-39a | "You gain a +10-foot status bonus to your Speed, which increases to a +20-foot status bonus when you're in Overdrive." | effect:speed | Worn: land Speed +10 status, +20 in Overdrive, not stacking with Speed Boosters | pf2e: a status `FlatModifier` on the land Speed with the worn innovation, adjusted to 20 in Overdrive and 30 at legendary Crafting (the remaster text) | Cloud, world pf, 15th (legendary Crafting): land 30 worn (20 + 10), 50 in Overdrive (+30), and Speed Boosters' +5 status not added on top. Control: the suit off, 25 — neither. | ✅ |
| INM-39b | "If you're legendary in Crafting, it instead increases to a +30-foot status bonus when you're in Overdrive." | effect:speed · scaling:from-proficiency | Legendary in Crafting, in Overdrive: +30 | pf2e: `AdjustModifier` upgrade at Crafting rank 4 | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: legendary Crafting, Overdrive on: land Speed 50 (20 + 30); worn without Overdrive, 30 (+10). Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |
| INM-39c | "You must have the speed boosters modification to select this modification." | effect:feature-granted | Offered at 7th and at 15th only with Speed Boosters | partial: breakthrough predicate right; pf2e bug: the revolutionary list offers Speed Boosters' item in its place, so Hyper Boosters is never offered at 15th — a rules patch | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Hyper Boosters offered to the Power Suit that has Speed Boosters, at 7th and at 15th; not to the Subterfuge Suit without it | ✅ |

#### INM-40 Layered Mesh

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-40a | "While wearing your armor, you gain resistance to piercing damage equal to half your level." | effect:resistance · scaling:from-level | Worn at 8th: piercing resistance 4 | pf2e: `Resistance` predicated `armor:id` | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: piercing resistance 7 worn. Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |

#### INM-41 Tensile Absorption

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-41a | "While wearing your armor, you gain resistance to bludgeoning damage equal to half your level." | effect:resistance · scaling:from-level | Worn at 8th: bludgeoning resistance 4 | pf2e: `Resistance` predicated `armor:id` | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: bludgeoning resistance 7 worn. Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |

### Armor modifications — revolutionary

#### INM-42 Automated Impediments

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-42a | "While wearing your armor, all spaces adjacent to you are difficult terrain for your enemies." | effect:terrain · area:aura/region · reach:enemies | A Region of enemy terrain follows the inventor while the suit is worn: an enemy stepping beside it pays double, an ally does not; unequipped, it goes | nothing — pf2e bug: the item has no rules — a rules patch; `api.enemyTerrain` is the precedent | Table key `wornTerrain` on Automated Impediments (`vanilla/worn-terrain.mjs`): while the armor innovation is worn, an enemies-only difficult-terrain area covering the adjacent squares follows the wearer (a lingering area with `followsCaster`, `enemy-terrain.mjs`). Cloud, world pf, ZZ Inv — Armor L15 on a token, suit worn, Automated Impediments added: two squares into the square beside it cost the Ghoul Soldier (opposition) 15 and ZZ Inv — Weapon L7 (party) 10; the suit taken off — the area gone, 10 and 10; worn again — back; the item removed — gone. Control: before the item, 10 and 10. Following the wearer as it moves is `followsCaster`'s own (not re-driven here) | ✅ |

#### INM-43 Energy Barrier

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-43a | "While wearing your armor, you gain resistance to all energy damage (acid, cold, electricity, fire, force, sonic, vitality, and void damage) equal to 2 + half your level." | effect:resistance · scaling:from-level | Worn at 15th: resistance 9 to each of the eight | pf2e: `Resistance` ×8 predicated `armor:id` | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: resistance 9 (2 + 7) to acid, cold, electricity, fire, force, void, vitality and sonic, worn. Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |
| INM-43b | "You must have the harmonic oscillator, metallic reactance, or phlogistonic regulator modification to select this modification." | effect:feature-granted | Offered only with one of the three | pf2e: revolutionary ChoiceSet predicate | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Energy Barrier offered at 15th to the Subterfuge Suit with Harmonic Oscillator; not to the Power Suit with Speed Boosters | ✅ |

#### INM-44 Incredible Resistance

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-44a | "Choose one of the following breakthrough modifications your innovation has: dense plating, layered mesh, or tensile absorption." | effect:feature-granted | The choice is asked among those the inventor has, and only the chosen one grows | partial: pf2e asks nothing and raises every one the inventor has | A rules patch adds a choice among the three breakthrough modifications the inventor has, and each Resistance grows only for the one chosen (a copy never asked keeps pf2e's behaviour). Cloud, world pf, a clone of ZZ Inv — Armor L15 (15th) with Dense Plating and Layered Mesh: asked between those two (no Tensile Absorption), Layered Mesh chosen — piercing 7 → 15, slashing stayed 7. Control: the same with the patch switched off — no question, both raised to 15 | ✅ |
| INM-44b | "Increase the resistance you gain from that modification to be equal to your level, instead of half your level." | effect:resistance · scaling:from-level | At 15th: 15 instead of 7 | pf2e: `Resistance` level on `feature:<slug>` | Cloud, world pf: Dense Plating slashing 7 on the 15th-level copy; with Incredible Resistance, 15. | ✅ |

#### INM-45 Multisensory Mask

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-45a | "Subterfuge Suit only" | effect:feature-granted | Offered only with a subterfuge suit | pf2e: revolutionary predicate `armor-innovation:subterfuge-suit` | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Multisensory Mask offered at 15th to the Subterfuge Suit; not to the Power Suit | ✅ |
| INM-45b | "While wearing the armor, you gain concealment against all creatures, even if they are using a nonvisual precise sense, such as a bat's echolocation." | effect:concealment | While worn and the mask is up, the inventor is concealed to every observer, echolocation included | partial: a hand toggle `multisensory-mask` grants Concealed — nothing raises it by itself | A rules patch makes pf2e's `multisensory-mask` option hold while the suit is worn and no Mask down effect is on, instead of a hand toggle; pf2e's own grant then gives Concealed. Cloud, world pf, a fresh Subterfuge Suit inventor with Multisensory Mask: worn — concealed, untouched. Control: unworn — not concealed. **Note:** pf2e's Concealed condition is the same against every observer, echolocation included | ✅ |
| INM-45c | "you can't use this concealment to Hide or Sneak." | effect:concealment | This concealment never lets the inventor Hide or Sneak | nothing | Cloud, world pf, a clone of Armor L15 with Multisensory Mask: concealed by the mask (pf2e's in-memory grant), Hide and Sneak each still asked for cover or concealment and were refused on a no (`concealmentNoHide`). Control: concealed by a plain Concealed condition instead, Hide rolled unasked. | ✅ |
| INM-45d | "If you use a hostile action, the concealment ends" | ending:hostile-action | The first hostile action drops the mask's concealment | nothing — the toggle stays on | A hostile action by the wearer (an attack or a damage roll) puts Mask down on (`grantsAction`'s `onHostile`). Cloud, world pf: the same inventor Struck — Mask down, Concealed gone. Control: before the Strike, concealed | ✅ |
| INM-45e | "until you restore the mask as a single action, which has the manipulate trait." | economy:granted-action | A granted 1-action manipulate restores it; until then it stays down | nothing | A granted Restore the Mask (1 action, manipulate) takes Mask down off. Cloud, world pf: used after the Strike — concealed again. Control: until then it stayed down | ✅ |

#### INM-46 Perfect Fortification

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-46a | "Power Suit only" | effect:feature-granted | Offered only with a power suit | pf2e: revolutionary predicate `armor-innovation:power-suit` | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Perfect Fortification offered at 15th to the Power Suit; not to the Subterfuge Suit | ✅ |
| INM-46b | "Each time you're critically hit while wearing the armor, attempt a DC 13 flat check." | when:strike-received · check:flat-check | Each critical hit against the wearer rolls a DC 13 flat check by itself | nothing — and pf2e's item text drops the "DC 13" ("attempt a flat."); quoted from the revolutionary innovation's text | Cloud, world pf, a copy of ZZ Inv — Armor L15 (power suit worn) with Perfect Fortification (`fortification: { dc: 13 }`, `vanilla/fortification.mjs` — a damage-bus stage): a critical hit of 20 → "fortification (DC 13)" rolled by itself. Controls: an ordinary hit of 20 rolled nothing; without the modification, a critical rolled nothing. | ✅ |
| INM-46c | "On a success, it becomes a normal hit." | check:degree-shift | On a success the damage is rolled as a hit, not doubled | nothing | Cloud, world pf: a 15 → "the critical hit becomes a hit", 20 → 10 taken; a 5 → "the critical hit stands", 20 taken. **Ruling:** "rolled as a hit" is the doubled damage halved, a critical's extra dice with it. | ✅ |
| INM-46d | "This isn't cumulative with fortification runes or other abilities that reduce critical hits with a flat check." | check:flat-check | With a fortification rune too, one flat check is rolled | nothing | Cloud, world pf: with a +1 fortification rune on the suit as well, one check, at DC 13 (a 14 turned it). The rune alone: DC 17 — a 14 failed, a 17 turned it. pf2e rolls the rune's check nowhere; this stage now rolls it too. | ✅ |
| INM-46e | "Additionally, you gain resistance 2 + half your level against precision damage." | effect:resistance · scaling:from-level | Worn at 15th: precision resistance 9 | pf2e: `Resistance` precision predicated `armor:id` | Cloud, world pf, ZZ Inv — Armor L15 (power suit; its own modifications removed), the modification added alone: precision resistance 9 (2 + 7) worn. Control: the suit unworn, the resistance gone (Speed back to the unarmoured 25). | ✅ |

#### INM-47 Physical Protections

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-47a | "While wearing your armor, you gain resistance to all physical damage (bludgeoning, piercing, and slashing damage, as well as persistent bleed damage) equal to half your level." | effect:resistance · scaling:from-level | Worn at 15th: resistance 7 to bludgeoning, piercing, slashing and persistent bleed | pf2e: `Resistance` physical floor(level / 2) with the worn innovation | Cloud, world pf, 15th: physical 7 worn. Control: the suit off, none. | ✅ |
| INM-47b | "You must have the dense plating, layered mesh, or tensile absorption breakthrough modification to select this modification." | effect:feature-granted | Offered only with one of the three | pf2e: revolutionary ChoiceSet predicate | Cloud, world pf, fresh inventors given pf2e's class, then Breakthrough and Revolutionary Innovation, each prompt's list recorded (Longsword, Longbow, Javelin, Bastard Sword, Piercing Wind; Power Suit with Speed Boosters then Dense Plating; Subterfuge Suit with Harmonic Oscillator then Camouflage Pigmentation): Physical Protections offered at 15th to the Power Suit that took Dense Plating; not to the Subterfuge Suit that took Camouflage Pigmentation | ✅ |

### Construct modifications — initial

#### INM-48 Accelerated Mobility

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-48a | "Your innovation's Speed increases to 40 feet." | effect:speed · reach:companion | The construct Dependent's land Speed reads 40 | nothing — text only; pf2e has no construct companion | Cloud, world pf, the 7th-level construct inventor's Dependent with Accelerated Mobility: land Speed 40. Control: with Projectile Launcher in the slot instead, 25. | ✅ |

#### INM-49 Amphibious Construction

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-49a | "Your innovation gains a swim Speed of 25 feet." | effect:speed · reach:companion | The construct Dependent has swim 25 | nothing — text only | Cloud, world pf: with Amphibious Construction, swim 25. Control: without it, no swim Speed. | ✅ |

#### INM-50 Increased Size

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-50a | "Your construct is Large." | effect:size · reach:companion | The construct Dependent and its token are Large | nothing — text only | Cloud, world pf: with Increased Size, the Dependent read size `lg` and its token became 2 × 2. Control: without it, `med` and 1 × 1. | ✅ |
| INM-50b | "If you have this modification and your construct innovation becomes an advanced construct companion or otherwise gains the ability to become Large, you can immediately change increased size to a different initial construct modification." | effect:feature-granted · scaling:from-level | When the Dependent becomes advanced, the inventor is offered another initial construct modification in its place | nothing — text only | `dependents/construct-modifications.mjs`: when a construct holding Increased Size reaches the advanced tier, the inventor is asked once whether to change it; yes empties its slot, which is asked again without Increased Size. Cloud, world pf, a clone of ZZ Inv — Construct L15 whose construct took Increased Size: asked, yes — the initial slot asked again offering six (no Increased Size), Amphibious kept. Control: on the first clone, before the re-ask excluded it, the same question answered yes offered Increased Size back | ✅ |

#### INM-51 Manual Dexterity

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-51a | "It can perform manipulate actions with up to two of its limbs." | effect:feature-granted · reach:companion | The Dependent's manipulate actions are not refused | nothing — text only | Without Manual Dexterity the construct's manipulate actions are refused, but the ones its own modifications grant (Transform). Cloud, world pf: a manipulate action on a clone's construct — refused ("takes no manipulate actions"), nothing posted. Control: the same construct given Manual Dexterity — posted | ✅ |
| INM-51b | "As normal for a companion, it still can't wield weapons or held items that don't have the companion trait, and it can't activate items." | effect:forbid · reach:companion | Equipping a non-companion weapon or activating an item on the Dependent is refused | nothing | An item without the companion trait cannot be given to the construct (weapons, shields, equipment, consumables). Cloud, world pf: a longsword given to a clone's construct — refused ("lacks the companion trait"), not created. Control: unit-tested — the same weapon with the companion trait is allowed, and an effect is never refused | ✅ |

#### INM-52 Projectile Launcher

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-52a | "Your innovation gains a ranged unarmed attack that deals 1d4 bludgeoning or piercing damage (you choose when you pick this modification)." | effect:strikes-granted · reach:companion | The Dependent has a ranged Strike, 1d4 of the type chosen at the pick | module: Dependents ask each open construct modification slot and fold the answer into the construct's statistics (`dependents/index.mjs`, `construct-statistics.mjs`) | Cloud, world pf: a construct with Projectile Launcher was asked once "its ranged attack deals bludgeoning or piercing damage": Construct L7's answered piercing → Projectile Launcher deals piercing (bludgeoning before), range increment 30; ZZ Door Test's answered piercing likewise; Construct L15's answered bludgeoning and kept it. Reloaded, nothing asked again. | ✅ |
| INM-52b | "The attack has the propulsive trait and a range increment of 30 feet." | effect:weapon-profile | The Strike carries propulsive (half Strength to damage) and range increment 30 | module: Dependents ask each open construct modification slot and fold the answer into the construct's statistics (`dependents/index.mjs`, `construct-statistics.mjs`) | Cloud, world pf, ZZ Inv — Construct L7: its construct Dependent asked for each open slot (initial; breakthrough, the inventor having Breakthrough Innovation) and folded the answers into its statistics: the launcher carries propulsive (damage 1d4 + 1, half of Str +3) and range increment 30. Control: before the slot was answered, the construct had no ranged Strike. | ✅ |

#### INM-53 Sensory Array

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-53a | "Additional sensory devices give your innovation low-light vision and darkvision, as well as imprecise tremorsense out to a range of 30 feet." | effect:sense · reach:companion | The Dependent's senses read low-light vision, darkvision and tremorsense (imprecise) 30, and its token sees by them | nothing — text only | Cloud, world pf: with Sensory Array, senses low-light vision, darkvision and tremorsense 30 (imprecise). Control: without it, none. | ✅ |

#### INM-54 Wonder Gears

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-54a | "Your innovation becomes trained in Intimidation, Stealth, and Survival." | effect:proficiency · reach:companion | The Dependent is trained in the three | nothing — text only | Cloud, world pf, prototype tier at 7th: with Wonder Gears, Intimidation +9, Stealth +12, Survival +10 (trained). Control: without it, untrained (+0, +3, +1) — once the sync was made to take away skills it no longer grants; it had been leaving the last ones behind. | ✅ |

### Construct modifications — breakthrough

#### INM-55 Advanced Weaponry

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-55a | "Choose one of your construct's unarmed attacks to gain your choice of one initial weapon modification, chosen from the list on page 18 or from other initial weapon modifications to which you have access." | effect:feature-granted · effect:trait-gained · reach:companion | At 7th the inventor picks one Dependent attack and one initial weapon modification; its traits arrive on that attack | nothing — pf2e's breakthrough prompt never offers construct modifications | Advanced Weaponry asks which unarmed attack, then which initial weapon modification; the attack gains the traits it grants. Cloud, world pf: a clone's construct — the Fist with Razor Prongs: the Fist carried tearing, trip and versatile S. Control: the Spike, not chosen, kept agile and finesse only | ✅ |
| INM-55b | "The unarmed attack must meet any requirements for the chosen traits (such as being a melee attack for entangling form), and since it's an unarmed attack, it can never meet certain requirements, such as being a simple weapon for complex simplicity." | effect:feature-granted | Only modifications the attack qualifies for are offered: Complex Simplicity never; Entangling Form only for a melee attack | nothing | The modifications offered are pf2e's own initial weapon modifications whose predicates the attack meets: the Fist eight (Dynamic Weighting among them), the agile Spike seven (no Dynamic Weighting), the launcher three (Blunt Shot, Modular Head, Segmented Frame — no melee one). Complex Simplicity (simple weapons) never, Advanced Design never | ✅ |

#### INM-56 Antimagic Construction

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-56a | "Your construct innovation gains a +2 circumstance bonus to all saving throws and AC against spells." | effect:bonus · reach:companion | The Dependent's saves and AC against a spell read +2 circumstance | nothing — text only | Antimagic Construction puts an effect on the construct: +2 circumstance to saves and to AC with `item:type:spell`. Cloud, world pf: a clone's construct rolled Reflex against a spell with Antimagic Construction +2; its AC against a spell (pf2e's contextual clone) 35. Control: the plain Reflex roll had no such modifier, and its AC was 33 | ✅ |

#### INM-57 Climbing Limbs

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-57a | "Your innovation gains a climb Speed equal to half its land Speed." | effect:speed · reach:companion | The Dependent's climb Speed is half its land Speed, following it when that changes | nothing — text only | Cloud, world pf: with Climbing Limbs and Accelerated Mobility, climb 20 — half of land 40, following it. Control: no Climbing Limbs, no climb Speed. | ✅ |

#### INM-58 Durable Construction

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-58a | "Increase its maximum HP by your level." | effect:hp-max · scaling:from-level · reach:companion | The Dependent's maximum HP rises by the inventor's level, and again as it levels | module: Dependents ask each open construct modification slot and fold the answer into the construct's statistics (`dependents/index.mjs`, `construct-statistics.mjs`) | Cloud, world pf, ZZ Inv — Construct L7: its construct Dependent asked for each open slot (initial; breakthrough, the inventor having Breakthrough Innovation) and folded the answers into its statistics: Durable Construction raised maximum HP 66 → 73 (+7, the inventor's level). | ✅ |

#### INM-59 Marvelous Gears

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-59a | "Your innovation gains expert proficiency in Intimidation, Stealth, and Survival." | effect:proficiency · reach:companion | The Dependent is expert in the three | nothing — text only | Cloud, world pf: with Wonder Gears and Marvelous Gears, Intimidation +11, Stealth +14, Survival +12 (expert). Control: Wonder Gears alone, trained (+9, +12, +10). | ✅ |
| INM-59b | "For any of these skills in which it was already an expert (because of being an advanced construct companion, for example), it gains master proficiency instead." | effect:proficiency | A skill already at expert reads master | nothing | `constructStatistics`: Marvelous Gears raises a skill already expert one step. Cloud, world pf, a clone of ZZ Inv — Construct L15 (incredible) with Wonder Gears and Marvelous Gears: Intimidation, Stealth and Survival, expert from Wonder Gears at the advanced tier, read master — and legendary with Revolutionary Innovation's further step (INM-59d): Intimidation +23 at 15th. Control: without Marvelous Gears they read expert (INV-27f) | ✅ |
| INM-59c | "If you have the revolutionary innovation class feature, these proficiencies improve to master, or legendary if your construct innovation was already an expert." | effect:proficiency · scaling:from-level | At 15th: master, or legendary where it was already expert | nothing | Cloud, world pf, 15th-level construct inventor (revolutionary), incredible companion with Wonder Gears (already expert from the advance) and Marvelous Gears: Intimidation +23, Stealth +29, Survival +27 — legendary (+23 at 15th). Control: neither gear, trained (+17, +23, +21). | ✅ |
| INM-59d | "You must have the wonder gears modification to select this modification." | effect:feature-granted | Offered only with Wonder Gears | module: Dependents ask each open construct modification slot and fold the answer into the construct's statistics (`dependents/index.mjs`, `construct-statistics.mjs`) | Cloud, world pf, ZZ Inv — Construct L7: its construct Dependent asked for each open slot (initial; breakthrough, the inventor having Breakthrough Innovation) and folded the answers into its statistics: Marvelous Gears was not offered in the breakthrough slot without Wonder Gears (11 offered of the 12 free). | ✅ |

#### INM-60 Turret Configuration

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-60a | "Your construct companion can transform as a single action, which has the manipulate trait, turning into a turret in its space (or transforming back from a turret into its normal configuration)." | economy:granted-action · reach:companion | The Dependent has a granted 1-action manipulate toggle, turret / mobile | nothing — text only | Turret Configuration gives the construct a Transform action (1 action, manipulate). Cloud, world pf: a clone's construct with Projectile Launcher and Turret Configuration — Transform toggled turret and back | ✅ |
| INM-60b | "While it's a turret, your innovation is Immobilized" | effect:condition | As a turret the Dependent is immobilized; transformed back, it is not | nothing | As a turret the construct was immobilized; transformed back, immobilized was removed. Control: before the first Transform, not immobilized | ✅ |
| INM-60c | "but the damage die from its projectile launcher increases to 1d6 and the range increment increases to 60 feet." | effect:die-step · effect:range | As a turret the launcher rolls 1d6 at range increment 60 | nothing | As a turret the launcher rolled 2d6 + 5 at a 60-foot increment; transformed back, 2d4 + 5 at 30 feet. Control: before the Transform, 2d4 + 5 at 30 | ✅ |
| INM-60d | "You must have the projectile launcher modification to select this modification." | effect:feature-granted | Offered only with Projectile Launcher | module: Dependents ask each open construct modification slot and fold the answer into the construct's statistics (`dependents/index.mjs`, `construct-statistics.mjs`) | Cloud, world pf, ZZ Inv — Construct L7: its construct Dependent asked for each open slot (initial; breakthrough, the inventor having Breakthrough Innovation) and folded the answers into its statistics: Turret Configuration was offered in the breakthrough slot because Projectile Launcher was held. | ✅ |

### Construct modifications — revolutionary

#### INM-61 Flight Chassis

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-61a | "Your innovation gains a fly Speed of 25 feet." | effect:speed · reach:companion | The Dependent has fly 25 | nothing — text only; pf2e's revolutionary prompt never offers construct modifications | Cloud, world pf: the 15th-level construct inventor’s Dependent with Flight Chassis in its revolutionary slot reads fly 25. Control: the 7th-level construct, without it, has no fly Speed. | ✅ |

#### INM-62 Miracle Gears

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-62a | "Its Intelligence modifier increases by 2" | effect:attribute · reach:companion | The Dependent's Intelligence modifier reads 2 higher, and its Intelligence-based statistics follow | nothing — text only | Cloud, world pf: with Miracle Gears in the revolutionary slot, Intelligence −4 → −2. Control: Durable Construction there instead, −4. | ✅ |
| INM-62b | "it learns a language of your choice from among the languages you know." | effect:language | One of the inventor's languages, chosen, on the Dependent | nothing | Miracle Gears asks a language from the inventor's own once; the construct learns it. Cloud, world pf: the clone's inventor knew Common — asked, Common — the construct's languages read Common. Control: unit-tested — without Miracle Gears the construct's statistics carry no language | ✅ |
| INM-62c | "Your construct gains the ability to use actions that require greater Intelligence, like Coerce and Decipher Writing." | effect:feature-granted | Coerce and Decipher Writing are not refused on the Dependent | nothing | With Miracle Gears the construct's Coerce is not refused (`construct-limits.mjs`): Cloud, world pf — Coerce rolled for the clone's construct. Control: without it, refused (INV-26e) | ✅ |
| INM-62d | "Finally, your construct becomes legendary in two Intelligence- or Charisma-based skills of your choice." | effect:proficiency | Two chosen Int or Cha skills read legendary on the Dependent | nothing | Miracle Gears asks two Intelligence or Charisma skills; the construct is legendary in them. Cloud, world pf: Arcana and Diplomacy chosen — Arcana +21 (15 + 8 legendary, Intelligence −2), Diplomacy +23. Control: Crafting, not chosen, 0 | ✅ |
| INM-62e | "You must have the marvelous gears modification to select this modification." | effect:feature-granted | Offered only with Marvelous Gears | nothing | The construct's revolutionary slot offers Miracle Gears only after Marvelous Gears (`offeredFor`'s prerequisites). Cloud, world pf: the clone with Marvelous Gears was offered Miracle Gears at the revolutionary slot. Control: the clone with Turret Configuration instead was not | ✅ |

#### INM-63 Resistant Coating

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-63a | "It gains resistance 5 to all damage (except adamantine)." | effect:resistance · reach:companion | The Dependent resists 5 of all damage, but not from an adamantine weapon | nothing — text only | Cloud, world pf: with Resistant Coating, the Dependent's resistances read all-damage 5 except adamantine. Control: without it, none. | ✅ |

#### INM-64 Runic Keystone

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-64a | "allowing it to hold a property rune, even though it isn't a weapon or suit of armor." | effect:item-granted · reach:companion | One property rune can be etched on the Dependent | nothing — text only | Cloud, world pf, a clone of ZZ Inv — Construct L15 whose construct took Runic Keystone: the construct got "Etch a Property Rune" (downtime), which offered pf2e's property runes (its rune items, the fundamental ones left out) and kept one on the construct; a second etching replaced the first. Control: before any etching the construct had no rune rules. | ✅ |
| INM-64b | "An armor property rune affects your innovation itself if it would affect the wearer of the armor." | effect:weapon-runes · reach:companion | An armor rune's wearer effect lands on the Dependent | nothing | Cloud, world pf: Energy-Resistant (cold) etched → the construct read resistance 5 to cold. Control: before it, and after raiment replaced it, 0. | ✅ |
| INM-64c | "A weapon property rune grants whatever properties it would normally grant to a weapon to your innovation's unarmed attacks, following all the requirements as normal (for instance, a vorpal rune would only apply to slashing melee unarmed attacks)" | effect:weapon-runes | A weapon rune reaches each of the Dependent's unarmed attacks that meets its requirements, and no other | nothing | Cloud, world pf: Flaming etched → the construct's Fist (2d8 + 8) bludgeoning + … gained + 1d6 fire. Vorpal (`etched-onto-slashing-melee-weapon`) → its note on the Fist's damage roll only when the Fist dealt slashing; the bludgeoning Fist's roll had none. Control: before etching, no 1d6 fire. | ✅ |
| INM-64d | "if the rune affects only ranged attacks, it has no effect unless your innovation has a built-in ranged attack (from the projectile launcher initial modification, for example)." | effect:weapon-runes | A ranged-only rune does nothing without Projectile Launcher, and reaches the launcher with it | nothing | Nothing to automate: pf2e's property runes limited to ranged attacks are thrown-only (`etched-onto-thrown-weapon`: returning, swarming), which a built-in launcher — not thrown — never qualifies for; with or without Projectile Launcher such a rune does nothing, which is what its requirement already says (`usagePredicate`: ranged and thrown). | — |
| INM-64e | "If the rune would affect the physical shape or appearance of the weapon or armor itself, like raiment , the rune has no effect when etched into your construct." | — | A shape or appearance rune (raiment) grants nothing on the Dependent | nothing | Cloud, world pf: Raiment etched → nothing: no rule on the construct, its Fist back to its own damage. Control: Flaming before it gave 1d6 fire. | ✅ |

#### INM-65 Wall Configuration

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-65a | "It can unfold as a 2-action activity that has the manipulate trait, changing from its usual form into a thin, straight wall of metal and gears up to 10 feet tall and 30 feet long." | economy:granted-action · area:wall · reach:companion | The Dependent has a granted 2-action manipulate activity that lays a straight wall up to 30 feet long and 10 tall | nothing — text only | Cloud, world pf, a clone of ZZ Inv — Construct L15 whose construct took Wall Configuration: the construct got "Wall Configuration" (2 actions, manipulate); Commanded, it used it, a 30-foot line was aimed, and a Foundry wall was laid along it — (1100,1150) to (1700,1150) — blocking movement. Control: used again, it folded back and the wall was gone. | ✅ |
| INM-65b | "The wall must extend through your innovation's original space." | area:wall | A wall placement that misses the Dependent's space is refused | nothing | Cloud, world pf: a line aimed 2 squares north of the construct → "wall must pass through its own space. Place it again", nothing laid; the next, through its square, was laid. | ✅ |
| INM-65c | "While your construct is a wall, it can't take any actions except to use the same activity to transform back" | effect:forbid | As a wall every other action of the Dependent is refused | nothing | Cloud, world pf: as a wall, the construct's Strike → "is a wall: it can only fold back" (not rolled) and its Explode the same; Wall Configuration itself went through and folded it back. Control: folded, nothing refused it. | ✅ |
| INM-65d | "it can't defend itself easily, making it Off-Guard and giving it an additional –2 status penalty to its AC." | effect:condition · effect:penalty | As a wall: off-guard and a further −2 status to AC (−4 in all) | nothing | Cloud, world pf: as a wall the construct was off-guard and its AC went 33 → 29 (off-guard −2 and "Wall Configuration (a wall)" −2 status); folded back → 33, not off-guard. | ✅ |
| INM-65e | "The wall blocks line of sight and effect unless your innovation has half its maximum HP or fewer" | effect:barrier | The wall blocks sight and line of effect while the Dependent is above half HP | nothing | Cloud, world pf: at full Hit Points (175) the wall blocked sight and light (20/20). Control: at half (87) it no longer did (0/0). | ✅ |
| INM-65f | "at which point holes in the wall allow creatures to see through and attack with cover, and Tiny creatures to slip through." | effect:cover · reach:filtered | At half HP or fewer, sight passes with cover and Tiny creatures may move through | nothing | Cloud, world pf, ZZ Inv — Construct L15's construct given Wall Configuration and unfolded across x 3400: whole, a Medium creature's move across it stopped at the wall. Brought to half its Hit Points, the wall stopped blocking sight, light and movement and posted that it is holed; the Medium creature's next move across → "cannot pass the holed wall: only a Tiny creature slips through", refused; a Tiny one crossed. A sling shot through the hole was against DC 12 for a target of AC 10 (+2 standard cover); the same shot at a target of AC 10 not behind the wall, DC 10 (`dependents/construct-wall.mjs`). | ✅ |

### Light mortar modifications — initial

#### INM-66 Contained Shrapnel

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-66a | "Your innovation gains the nonlethal trait." | effect:trait-gained · reach:object | The light mortar Dependent's Launch can be nonlethal | nothing — text only; pf2e has no light mortar | Contained Shrapnel in the mortar's slot: each Launch asks lethal or nonlethal; nonlethal damage carries `nonlethal` (`conditions/nonlethal.mjs`). Cloud, world pf, fixed dice: ZZ Inv — Weapon L7 at 1 Hit Point, caught nonlethally — 0 Hit Points, unconscious, dying 0. Control: the same Launch lethal — dying 1 | ✅ |
| INM-66b | "You can choose whether to apply the nonlethal trait on each Launch." | check:caster-choice | Each Launch asks lethal or nonlethal at use | nothing | The choice is asked at every Launch (the Launch's own question). A construct, immune to nonlethal attacks, took nothing from the nonlethal Launch (73 → 73) and 4 from the lethal one (73 → 69) | ✅ |

#### INM-67 Enhanced Shrapnel

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-67a | "Your innovation gains the versatile P and versatile S traits." | effect:trait-gained · reach:object | The light mortar carries versatile P and versatile S | nothing — text only | Enhanced Shrapnel in the slot: the Launch can deal piercing or slashing as well as bludgeoning. Cloud, world pf: a fixture given resistance 5 to piercing took 13 from a piercing Launch. Control: 18 from bludgeoning and from slashing | ✅ |
| INM-67b | "You can choose whether to apply one of these traits on each Launch with your innovation." | check:caster-choice · effect:damage-type | Each Launch asks bludgeoning, piercing or slashing, and the damage takes that type | nothing | Each Launch asks bludgeoning, piercing or slashing, and the damage roll takes that type (`3d6 piercing`, `3d6 slashing`). Control: with no Enhanced Shrapnel, no question and `3d6 bludgeoning` | ✅ |

#### INM-68 Spring-Loaded

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-68a | "You can deploy your light mortar as a free action." | economy:action-cost · reach:object | Deploying the mortar costs no action instead of an Interact | nothing — text only | Spring-Loaded in the initial slot made the owner's Deploy a free action (`actionType: free`). Control: without it, 1 action | ✅ |

### Light mortar modifications — breakthrough

#### INM-69 Blanching Chamber

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-69a | "Your ammunition counts as cold iron and silver." | effect:strike-property · reach:object | A Launch's damage triggers cold-iron and silver weaknesses | nothing — text only | Blanching Chamber: the Launch's damage carries cold iron and silver. Cloud, world pf: a fixture with weakness 5 to silver took 23 (18 + 5). Control: 18 from the same Launch without it | ✅ |

#### INM-70 Earthbreaker

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-70a | "Each time you Launch, you can choose to alter the ammunition to direct the brunt of the explosion downward, dealing half damage" | check:caster-choice · effect:damage | Each Launch offers the choice; chosen, every creature caught takes half damage | nothing — text only | Earthbreaker: each Launch asks full blast or brunt downward; downward, every creature caught took half (Weapon L7 4, construct 2, fixtures 8). Control: full blast, 9, 4 and 18 | ✅ |
| INM-70b | "but creating difficult terrain in the blast area." | effect:terrain · area:lingering · ending:permanent | The blast area stays behind as difficult terrain | nothing | Downward, a Region of difficult terrain (movement cost ×2 for walking, flying, swimming, burrowing and crawling) was left in the blast — an ellipse of 10 feet at the Aim point. Control: the full blast left none. **Ruling** as noted: it stays until removed | ✅ |

#### INM-71 Narrow Blast

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-71a | "Each time you Launch you can choose to have the explosion form a 20-foot type:cone instead of a 10-foot type:burst." | area:shape-choice · reach:area/cone · reach:area/burst | Each Launch offers a 10-foot burst or a 20-foot cone | nothing — text only | Narrow Blast: each Launch asks the 10-foot burst or a 20-foot cone. Cloud, world pf: the burst caught the four fixtures around the Aim; the cone straight away from the inventor caught none of them | ✅ |
| INM-71b | "This cone must originate at the point of impact and can be directed either directly away from you or 45 degrees to either side of that." | reach:area/cone | The cone's apex is the impact point, and only three facings are accepted: straight away from the inventor, or 45° to either side | nothing | The cone's apex is the impact point and only three facings are offered — straight away, 45° left, 45° right (`coneFacing`, unit-tested). Cone 45° right caught only the Ghoul Soldier, 17.5 feet south-east of the impact. Control: the cone straight away caught nobody | ✅ |

### Light mortar modifications — revolutionary

#### INM-72 Enhanced Damage (light mortar)

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-72a | "Enhanced Damage As the revolutionary weapon modification of the same name." | effect:die-step · reach:object | The Launch's damage dice are one size larger, not cumulative with any other step | nothing — text only | Enhanced Damage: the Launch rolled 3d8 instead of 3d6 (12 against 9 with the same dice). Control: without it, 3d6 | ✅ |

#### INM-73 Impossible Alloy (light mortar)

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-73a | "As the revolutionary weapon modification of the same name, except that the alloy is embedded in your ammunition on launch." | effect:strike-property · reach:object | A Launch triggers a weakness to any of the seven skymetals, as INM-23 | nothing — text only | Impossible Alloy: the Launch's damage carries the seven skymetals. Cloud, world pf: a fixture with weakness 7 to orichalcum took 25 (18 + 7). Control: 18 without it | ✅ |

#### INM-74 Precise Blast

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INM-74a | "When you Launch, you can select a number of squares up to your Intelligence modifier to exclude from the blast area." | area:excluded-squares · scaling:from-level | At each Launch, up to Int-modifier squares are picked inside the blast and nobody standing in them is caught | nothing — text only | Precise Blast: the Launch asks which caught creatures' squares to exclude, up to the Intelligence modifier (+1 here). Excluding ZZ WT Physical-Resistant (1 square), it took nothing while the other three were hit as usual. Control: the burst without it hit all four | ✅ |

## Rulings

- **INM-01b** — access to an uncommon advanced weapon is the GM's call: common weapons are offered, others the GM
  adds, never refused outright.
- **INM-17a** — a ranged thrown weapon (a javelin) qualifies for Rope Shot, so its "if it is thrown" clause can be
  met; pf2e's choice list, which excludes every thrown weapon, is patched.
- **INM-22c** — Extensible Weapon on a weapon that already had reach makes the reach trait's +5 a +10: 15 feet for a
  Medium wielder, not 20.
- **INM-23b** — Impossible Alloy's "deal more damage" covers weaknesses and resistance exceptions
  ("except adamantine"); every other property of the seven skymetals is left off.
- **INM-34b** — "spells that target the armor directly" are spells that target an object or item, aimed at the worn
  innovation; the module keeps a registered list of them (heat metal first).
- **INM-35c** — Camouflage Pigmentation's "as long as you stay still" means no move action since the start of the
  inventor's turn.
- **INM-38f** — Heavy Construction's group is plate, as the remastered text on Archives of Nethys says, not pf2e's
  composite; it matters only to armor specialization.
- **INM-45d** — a hostile action that drops the Multisensory Mask is read as invisibility reads it: an attack, a
  harmful area, or a use that targets an enemy.
- **INM-46b** — Perfect Fortification answers any attack roll's critical success, Strikes and spell attacks alike.
- **INM-46d** — with a fortification rune as well, one flat check is rolled, at the lowest DC among them.
- **INM-70b** — Earthbreaker's difficult terrain has no duration in the text; it stays as a lingering area until the
  GM removes it.

Listed here for the owner to overrule.
