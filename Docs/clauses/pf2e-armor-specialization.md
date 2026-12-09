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
| ☐ | 13 |
| ✅ | 2 |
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
| AS-01a | "Reduce the damage from critical hits by either 4 + the value of the armor’s potency rune for medium armor" | when:strike-received · effect:damage-reduced | A critical hit on a wearer of +1 medium chain loses 5; a normal hit loses nothing | nothing — pf2e has no armor specialization |  | ☐ |
| AS-01b | "or 6 + the value of the armor’s potency rune for heavy armor" | when:strike-received · effect:damage-reduced | A critical hit on a wearer of +1 heavy chain loses 7 | nothing |  | ☐ |
| AS-01c | "This can’t reduce the damage to less than the damage rolled for the hit before doubling for a critical hit." | effect:damage-reduced | A critical of 8 (4 before doubling) is reduced to no less than 4 | nothing |  | ☐ |

### AS-02 Composite

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-02a | "You gain resistance to piercing damage equal to 1 + the value of the armor’s potency rune for medium armor" | effect:resistance | Wearing +1 medium composite armor (an Inventor's power suit or subterfuge suit): piercing resistance 2 | module: for the inventor's armor innovation, a rules patch on Medium Armor Expertise adds pf2e `Resistance` piercing `1+@actor.wornArmor.system.runes.potency` for worn medium composite innovation armor (INV-17b) | Cloud, world pf, 15th-level armor inventor in the Power Suit (medium composite): piercing resistance 1 at +0 potency, 3 at +2. Control: the suit taken off, none; the weapon inventor, none. **Ruling:** only the inventor's grant is built — other classes' armor specialization is not yet granted to anyone. | ✅ |
| AS-02b | "or 2 + the value of the armor’s potency rune for heavy armor" | effect:resistance | Wearing +1 heavy composite armor: piercing resistance 3 | nothing |  | ☐ |

### AS-03 Leather

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-03a | "You gain resistance to bludgeoning damage equal to 1 + the value of the armor’s potency rune for medium armor" | effect:resistance | Wearing +1 medium leather armor: bludgeoning resistance 2 | nothing |  | ☐ |
| AS-03b | "or 2 + the value of the armor’s potency rune for heavy armor" | effect:resistance | Wearing +1 heavy leather armor: bludgeoning resistance 3 | nothing |  | ☐ |

### AS-04 Plate

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-04a | "You gain resistance to slashing damage equal to 1 + the value of the armor’s potency rune for medium armor" | effect:resistance | Wearing +1 medium plate armor: slashing resistance 2 | nothing |  | ☐ |
| AS-04b | "or 2 + the value of the armor’s potency rune for heavy armor" | effect:resistance | Wearing +1 heavy plate armor (an Inventor's Heavy Construction power suit): slashing resistance 3 | module: for a heavy plate armor innovation (Heavy Construction), a rules patch on Medium Armor Expertise adds slashing resistance `2+@actor.wornArmor.system.runes.potency` | Cloud, world pf, 15th-level armor inventor with Heavy Construction: slashing resistance 2 at +0, 3 at +1. Control: without the modification (medium composite), piercing 1 instead. | ✅ |

### AS-05 Cloth

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-05a | "there is no armor specialization effect for the cloth armor group" | — | A creature with armor specialization wearing cloth gains nothing from it | nothing — and nothing is owed |  | ☐ |

### AS-06 Skeletal

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-06a | "You gain resistance to precision damage equal to 3 + the value of the armor's potency rune for medium armor" | effect:resistance | Wearing +1 medium skeletal armor: precision resistance 4 | nothing |  | ☐ |
| AS-06b | "or 5 + the value of the armor's potency rune for heavy armor" | effect:resistance | Wearing +1 heavy skeletal armor: precision resistance 6 | nothing |  | ☐ |

### AS-07 Wood

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AS-07a | "If a foe critically hits you with a melee unarmed attack or critically hits you with any melee attack while adjacent to you" | when:strike-received · reach:attacker | A melee critical hit from an adjacent foe, or a melee unarmed critical hit from any distance, triggers it; a ranged critical hit does not | nothing |  | ☐ |
| AS-07b | "it takes piercing damage equal to 3 + the armor's potency rune value for medium armor" | effect:damage · reach:attacker | The attacker takes 4 piercing from +1 medium wood armor | nothing |  | ☐ |
| AS-07c | "or 5 + the armor's potency rune value for heavy armor" | effect:damage · reach:attacker | The attacker takes 6 piercing from +1 heavy wood armor | nothing |  | ☐ |

## Rulings

None: every group's text decides its rows.
