# Clauses — pf2e armor specialization

*Generic: the armor specialization effect of each armor group, for any creature that has access to it — not the
Inventor's alone. pf2e has no armor specialization at all, for any class: no rule element, no code. Who gets it is
the class's business, not this tracker's: for the Inventor, Medium Armor Expertise grants it with a medium or heavy
armor innovation (`pf2e:medium-armor-expertise`, in `inventor-class.md`), and no Archives of Nethys page in the
snapshot states the general rule. The effects are quoted from Archives of Nethys' armor group pages, since pf2e ships
no text for them. Every clause starts ☐: nothing here is driven yet.*

**Tracker issue:** #112 · **Source:** pf2e 8.4.1's own text (`build/data/pf2e-item-text.json`), and Archives of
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

**Clause** is a verbatim fragment of the armor group's page; `node build/check-item-trackers.mjs` asserts it still is
one. **Patterns** tags the clause from `Docs/patterns.md`. **Must happen** is what a drive has to see, on a creature
with access to armor specialization wearing armor of that group. **Static check** says what makes it happen today.
*How a clause is driven — the rig, the traps and what a ✅ owes — is `Docs/tools/live-verification.md`.*

## Progress

| Mark | Clauses |
| :-- | --: |
| ☐ | 0 |
| ✅ | 15 |
| ⚠️ | 0 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 0 |
| **Total** | **15** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| AS-01 | — | Chain | aon:armor-chain |
| AS-02 | — | Composite | aon:armor-composite |
| AS-03 | — | Leather | aon:armor-leather |
| AS-04 | — | Plate | aon:armor-plate |
| AS-05 | — | Cloth | aon:armor-cloth |
| AS-06 | — | Skeletal | aon:armor-skeletal |
| AS-07 | — | Wood | aon:armor-wood |

### AS-01 Chain

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-01a | "Reduce the damage from critical hits by either 4 + the value of the armor’s potency rune for medium armor" | when:strike-received · effect:damage-reduced | A critical hit on a wearer of +1 medium chain loses 5; a normal hit loses nothing | pf2e: the `armor-expertise` class feature (fighter, champion, commander) carries the group's `Resistance` `critical-hits` | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP), medium chain mail: critical-hits 4 at +0, 5 at +1; a warhammer critical of 20 → took 16. Control: a 10-point hit → took 10. | ✅ |
| AS-01b | "or 6 + the value of the armor’s potency rune for heavy armor" | when:strike-received · effect:damage-reduced | A critical hit on a wearer of +1 heavy chain loses 7 | pf2e: the `armor-expertise` class feature (fighter, champion, commander) carries the group's `Resistance` | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP), chain mail as heavy: critical-hits 6 at +0 (critical of 20 → took 14), 7 at +1. | ✅ |
| AS-01c | "This can’t reduce the damage to less than the damage rolled for the hit before doubling for a critical hit." | effect:damage-reduced | A critical of 8 (4 before doubling) is reduced to no less than 4 | pf2e: `critical-hits` resistance stops at the damage before doubling | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP): heavy chain +2 (critical-hits 8) against a critical of 6 (3 before doubling) → took 3, not 0. | ✅ |

### AS-02 Composite

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-02a | "You gain resistance to piercing damage equal to 1 + the value of the armor’s potency rune for medium armor" | effect:resistance | Wearing +1 medium composite armor (an Inventor's power suit or subterfuge suit): piercing resistance 2 | module: for the inventor's armor innovation, a rules patch on Medium Armor Expertise adds pf2e `Resistance` piercing `1+@actor.wornArmor.system.runes.potency` for worn medium composite innovation armor (INV-17b) | Cloud, world pf, 15th-level armor inventor in the Power Suit (medium composite): piercing resistance 1 at +0 potency, 3 at +2. Control: the suit taken off, none; the weapon inventor, none. **Ruling:** only the inventor's grant is built — other classes' armor specialization is not yet granted to anyone. | ✅ |
| AS-02b | "or 2 + the value of the armor’s potency rune for heavy armor" | effect:resistance | Wearing +1 heavy composite armor: piercing resistance 3 | pf2e: the `armor-expertise` class feature (fighter, champion, commander) carries the group's `Resistance` | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP), splint mail (heavy composite) +1: piercing 3; 10 piercing → took 7. Control: 10 slashing → 10. | ✅ |

### AS-03 Leather

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-03a | "You gain resistance to bludgeoning damage equal to 1 + the value of the armor’s potency rune for medium armor" | effect:resistance | Wearing +1 medium leather armor: bludgeoning resistance 2 | pf2e: the `armor-expertise` class feature (fighter, champion, commander) carries the group's `Resistance` | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP), hide armor (medium leather) +1: bludgeoning 2; 10 bludgeoning → took 8. Control: 10 piercing → 10. | ✅ |
| AS-03b | "or 2 + the value of the armor’s potency rune for heavy armor" | effect:resistance | Wearing +1 heavy leather armor: bludgeoning resistance 3 | pf2e: the `armor-expertise` class feature (fighter, champion, commander) carries the group's `Resistance` | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP), hide armor as heavy +1: bludgeoning 3; 10 bludgeoning → took 7. | ✅ |

### AS-04 Plate

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-04a | "You gain resistance to slashing damage equal to 1 + the value of the armor’s potency rune for medium armor" | effect:resistance | Wearing +1 medium plate armor: slashing resistance 2 | pf2e: the `armor-expertise` class feature (fighter, champion, commander) carries the group's `Resistance` | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP), breastplate (medium plate) +1: slashing 2; 10 slashing → took 8. Control: 10 bludgeoning → 10. | ✅ |
| AS-04b | "or 2 + the value of the armor’s potency rune for heavy armor" | effect:resistance | Wearing +1 heavy plate armor (an Inventor's Heavy Construction power suit): slashing resistance 3 | module: for a heavy plate armor innovation (Heavy Construction), a rules patch on Medium Armor Expertise adds slashing resistance `2+@actor.wornArmor.system.runes.potency` | Cloud, world pf, 15th-level armor inventor with Heavy Construction: slashing resistance 2 at +0, 3 at +1. Control: without the modification (medium composite), piercing 1 instead. | ✅ |

### AS-05 Cloth

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-05a | "there is no armor specialization effect for the cloth armor group" | — | A creature with armor specialization wearing cloth gains nothing from it | pf2e: the `armor-expertise` class feature (fighter, champion, commander) carries the group's `Resistance` — none for cloth | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP), padded armor (light cloth) +1: no resistance; 10 slashing → 10, as 10 piercing. | ✅ |

### AS-06 Skeletal

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-06a | "You gain resistance to precision damage equal to 3 + the value of the armor's potency rune for medium armor" | effect:resistance | Wearing +1 medium skeletal armor: precision resistance 4 | pf2e: the `armor-expertise` class feature (fighter, champion, commander) carries the group's `Resistance` | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP), coral armor (medium skeletal) +1: precision 4; 4 piercing + 6 precision → took 6. Control: 10 plain piercing → 10. | ✅ |
| AS-06b | "or 5 + the value of the armor's potency rune for heavy armor" | effect:resistance | Wearing +1 heavy skeletal armor: precision resistance 6 | pf2e: the `armor-expertise` class feature (fighter, champion, commander) carries the group's `Resistance` | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP), coral armor as heavy +1: precision 6; the same blow → took 4. | ✅ |

### AS-07 Wood

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-07a | "If a foe critically hits you with a melee unarmed attack or critically hits you with any melee attack while adjacent to you" | when:strike-received · reach:attacker | A melee critical hit from an adjacent foe, or a melee unarmed critical hit from any distance, triggers it; a ranged critical hit does not | module: a `damage-received` rider on `armor-expertise` (`content/vanilla/armor-expertise.json`), predicated on `rider:damage:outcome:criticalSuccess`, `rider:damage:melee` and unarmed or adjacent, with the formula `3+{value}` / `5+{value}` of the worn armor's potency | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP), wooden breastplate +1, struck by ZZ Inv — Weapon L7: an adjacent melee critical → the attacker took 4; a melee critical from 10 feet with an unarmed attack → 4. Controls: an adjacent hit (not critical), a 10-foot warhammer critical and an adjacent shortbow critical → nothing. | ✅ |
| AS-07b | "it takes piercing damage equal to 3 + the armor's potency rune value for medium armor" | effect:damage · reach:attacker | The attacker takes 4 piercing from +1 medium wood armor | module: a `damage-received` rider on `armor-expertise` (`content/vanilla/armor-expertise.json`), predicated on `rider:damage:outcome:criticalSuccess`, `rider:damage:melee` and unarmed or adjacent, with the formula `3+{value}` / `5+{value}` of the worn armor's potency | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP): medium wood +1 → 4 piercing (3 + 1); +0 → 3. | ✅ |
| AS-07c | "or 5 + the armor's potency rune value for heavy armor" | effect:damage · reach:attacker | The attacker takes 6 piercing from +1 heavy wood armor | module: a `damage-received` rider on `armor-expertise` (`content/vanilla/armor-expertise.json`), predicated on `rider:damage:outcome:criticalSuccess`, `rider:damage:melee` and unarmed or adjacent, with the formula `3+{value}` / `5+{value}` of the worn armor's potency | Cloud, world pf, ZZ AS Fighter (pf2e's Armor Expertise, 200 HP): wood as heavy +1 → 6 piercing (5 + 1). | ✅ |

## Rulings

None: every group's text decides its rows.
