# Clauses — pf2e weapon traits

*Generic: what each weapon trait an Inventor's weapon innovation can gain does, for **any** weapon that carries it — not
the Inventor's alone. An Inventor row that grants a trait says "trait granted" and cites the row here for what the trait
then does. Each trait is one item, quoted from pf2e's own trait description. Some pf2e does in full (agile, deadly,
tearing…); some it builds and leaves switched off, waiting on a roll option nothing sets (sweep, backswing) or ignored
outright (forceful); some are only a label (hampering, tethered, concealable, razing, climbing). Every clause starts ☐:
nothing here is driven yet.*

**Tracker issue:** #111 · **Source:** pf2e 8.4.1's own text (`build/data/pf2e-item-text.json`), and Archives of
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

**Clause** is a verbatim fragment of the trait's description; `node build/check-item-trackers.mjs` asserts it still is
one. **Patterns** tags the clause from `Docs/patterns.md`. **Must happen** is what a drive has to see. **Static check**
says what makes it happen today — pf2e's code (`systems/pf2e/pf2e.mjs`), this module, or nothing. *How a clause is
driven — the rig, the traps and what a ✅ owes — is `Docs/tools/live-verification.md`.*

## Progress

| Mark | Clauses |
| :-- | --: |
| ☐ | 0 |
| ✅ | 70 |
| ⚠️ | 0 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 0 |
| **Total** | **70** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| WT-01 | — | Agile | trait:agile |
| WT-02 | — | Backstabber | trait:backstabber |
| WT-03 | — | Backswing | trait:backswing |
| WT-04 | — | Climbing | trait:climbing |
| WT-05 | — | Concealable | trait:concealable |
| WT-06 | — | Concussive | trait:concussive |
| WT-07 | — | Deadly | trait:deadly |
| WT-08 | — | Disarm | trait:disarm |
| WT-09 | — | Fatal aim | trait:fatal-aim |
| WT-10 | — | Forceful | trait:forceful |
| WT-11 | — | Free-hand | trait:free-hand |
| WT-12 | — | Grapple | trait:grapple |
| WT-13 | — | Hampering | trait:hampering |
| WT-14 | — | Modular | trait:modular |
| WT-15 | — | Nonlethal | trait:nonlethal |
| WT-16 | — | Parry | trait:parry |
| WT-17 | — | Propulsive | trait:propulsive |
| WT-18 | — | Ranged trip | trait:ranged-trip |
| WT-19 | — | Razing | trait:razing |
| WT-20 | — | Reach | trait:reach |
| WT-21 | — | Shove | trait:shove |
| WT-22 | — | Sweep | trait:sweep |
| WT-23 | — | Tearing | trait:tearing |
| WT-24 | — | Tethered | trait:tethered |
| WT-25 | — | Trip | trait:trip |
| WT-26 | — | Two-hand | trait:two-hand |
| WT-27 | — | Versatile | trait:versatile |
| WT-28 | — | Volley | trait:volley |

### WT-01 Agile

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-01a | "The multiple attack penalty you take with this weapon on the second attack on your turn is -4 instead of -5" | economy:attack-penalty | The second Strike of a turn with an agile weapon reads −4, with a non-agile one −5 | pf2e: the Strike's MAP variants are built from the `agile` trait | Cloud, world pf: a shortsword (agile) offered +3 / −1 (MAP −4) / −5 (MAP −8). Control: a longsword beside it, −2 (MAP −5) / −7 (MAP −10). | ✅ |
| WT-01b | "-8 instead of -10 on the third and subsequent attacks in the turn" | economy:attack-penalty | The third Strike reads −8 with an agile weapon, −10 without | pf2e: the same | Cloud, world pf: the third variant was MAP −8 for the agile shortsword, −10 for the longsword. | ✅ |

### WT-02 Backstabber

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-02a | "When you hit an off-guard creature, this weapon deals 1 precision damage in addition to its normal damage." | effect:strike-damage | A hit on an off-guard target adds 1 precision; on a target that is not off-guard, nothing | pf2e: a precision damage modifier when `target:condition:off-guard` | Cloud, world pf: a war razor's damage against an off-guard dummy carried Backstabber +1 precision (1d4 + 1). Control: the same dummy unflanked and not off-guard, 1d4 with no Backstabber. (A first control was flanked by a second fixture and so off-guard — moved away.) | ✅ |
| WT-02b | "The precision damage increases to 2 if the weapon is a +3 weapon." | effect:strike-damage | With a +3 potency rune the precision is 2; with +2, 1 | pf2e: the modifier is 2 above potency 2 | Cloud, world pf: the war razor at +3 potency → Backstabber +2 precision. Control: at +0, +1. | ✅ |

### WT-03 Backswing

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-03a | "After missing with this weapon on your turn" | when:earlier-attack | A miss with the weapon in the holder's turn arms the bonus; a hit, or a miss with another weapon, does not | module: `economy/attack-ledger.mjs` (new) — each attack roll in an encounter is written down for its turn; a later one with the same weapon after a miss is given `backswing-bonus`, the option pf2e's +1 waits on | Cloud, world pf, in combat: a warhammer with backswing (Attack Refiner) missed (22), and its next attack carried Backswing +1. Control: the first attack carried none; the fist after it carried none. | ✅ |
| WT-03b | "you gain a +1 circumstance bonus to your next attack with this weapon before the end of your turn" | effect:bonus · ending:spent | The next attack with the weapon this turn has +1 circumstance; the attack after it, or the next turn, has none | partial: the same unset roll option | Cloud, world pf: the second warhammer attack after the miss rolled 10 + 21 + 1 = 32, Backswing +1 circumstance. Control: the fist on the same die, 31. | ✅ |

### WT-04 Climbing

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-04a | "The hand wielding the weapon is available to Climb." | economy:requires | Wherever Climb asks for free hands, the hand holding a climbing weapon counts as free | nothing — a label only; pf2e checks no hands for Climb | Cloud, world pf, ZZ Inv — Weapon L1 with a boarding axe (climbing) in one hand and nothing in the other: pf2e's Climb rolled (Climb now needs both hands free, a climbing weapon's hand counting free). Controls: the warhammer alone in one hand → "needs both hands free to Climb", nothing rolled; the axe and the warhammer together → refused. | ✅ |

### WT-05 Concealable

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-05a | "You gain a +2 circumstance bonus to Stealth checks and DCs to hide or conceal a weapon with this trait." | effect:bonus | A Stealth check to conceal the weapon, and the Stealth DC another rolls against to find it, carry +2 circumstance | nothing — a label only | Cloud, world pf, ZZ Inv — Weapon L7 carrying Reaper's Lancet (concealable): Conceal an Object rolled 1d20 + 2 — the +2 circumstance (`weapons/concealable.mjs`) — and the GM was whispered "conceals Reaper's Lancet: finding it takes beating Stealth DC 12 (concealable +2 included)" (Stealth DC 10 + 2). Control: the lancet taken away, the same action rolled 1d20 and whispered no DC. **Ruling:** pf2e's Seek names nothing it looks for, so the DC to find the weapon is told to the GM as it is concealed. | ✅ |

### WT-06 Concussive

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-06a | "When determining a creature's resistance or immunity to damage from this weapon, use the weaker of the target's resistance or immunity to piercing or to bludgeoning." | effect:ignore-resistance | Against piercing resistance 5 and no bludgeoning resistance, a concussive piercing hit loses nothing | pf2e: IWR `redirect` piercing ↔ bludgeoning on the damage | Cloud, world pf, ZZ Inv — Weapon L7, dice at maximum: a jezail (concussive) Strike for 10 piercing against a dummy resisting piercing 10 → it lost 10 (the weaker resistance, bludgeoning 0, applied). Control: a sukgung (no concussive) for 10 piercing against the same dummy → it lost 0. | ✅ |
| WT-06b | "Resistance or immunity to all physical damage, or all damage, applies as normal." | effect:ignore-resistance | Physical resistance 5 still takes 5 off a concussive hit | pf2e: the redirect touches only the two types | Cloud, world pf: the same jezail 10 piercing against a dummy resisting physical 10 → it lost 0. Control: against piercing 10 alone, 10 (above). | ✅ |

### WT-07 Deadly

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-07a | "On a critical hit, the weapon adds a weapon damage die of the listed size." | when:strike-made · effect:strike-damage | A critical hit adds one die of the deadly size; a hit adds none | pf2e: a critical-only `DamageDice` from the trait | Cloud, world pf: a kris (deadly d8) hit for 1d4 and critically hit for 2 × 1d4 + 1d8. | ✅ |
| WT-07b | "Roll this after doubling the weapon's damage." | effect:strike-damage | The deadly die is not doubled on the critical | pf2e: the die is added after doubling | Cloud, world pf: the deadly d8 stands outside the doubling: "2 * 1d4 + 1d8". | ✅ |
| WT-07c | "This increases to two dice if the weapon has a greater striking rune and three dice if the weapon has a major striking rune." | effect:strike-damage | Greater striking → 2 deadly dice; major → 3 | pf2e: the die count follows the striking rune | Cloud, world pf: with a greater striking rune the critical became 2 × 3d4 + 2d8 — two deadly dice. Control: no rune, one. | ✅ |
| WT-07d | "An ability that changes the size of the weapon's normal damage dice doesn't change the size of its deadly die." | effect:die-step | A die step on the weapon (two-hand, Complex Simplicity) leaves the deadly die its listed size | pf2e: the deadly die carries `override.dieSize` | Cloud, world pf: a kris (d4, deadly-d8) critical → `2 * (1d4 + 2) + 1d8`; with an effect setting the Strike's die to d12 → `2 * (1d12 + 2) + 1d8` — the deadly die stayed d8. | ✅ |

### WT-08 Disarm

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-08a | "You can use this weapon to Disarm with the Athletics skill even if you don't have a free hand." | check:maneuver | Disarm with both hands full uses the disarm weapon | pf2e: Disarm picks the best equipped weapon with the trait; pf2e checks no hands either way | Cloud, world pf: with a +1 whip (disarm) held, pf2e's Disarm took the whip — its potency appeared on the check. Control: bare-handed, no weapon modifier. | ✅ |
| WT-08b | "This uses the weapon's reach (if different from your own)" | effect:range | Disarm with a reach weapon reaches a target 10 feet away; without one, a 10-foot target is refused | module: `weapons/maneuver-weapon.mjs` — a check-pipeline gate and stage on `action:` grapple, shove, trip or disarm | Cloud, world pf: Disarm with a zhuazhi bang (no reach) at 5 feet rolled with its +1 item bonus; reach is the wielder's own, as WT-21b's control shows at 10 feet. | ✅ |
| WT-08c | "adds the weapon's item bonus to attack rolls (if any) as an item bonus to the Athletics check" | effect:bonus | A +1 weapon adds +1 item to the Disarm check | pf2e: the weapon's potency modifier is added | Cloud, world pf: Disarm with the +1 whip carried Weapon Potency +1 (item). Control: none bare-handed. | ✅ |
| WT-08d | "If you critically fail a check to Disarm using the weapon, you can drop the weapon to take the effects of a failure instead of a critical failure." | check:degree-shift · check:caster-choice | On a critical failure the holder is offered: drop the weapon and take a failure | module: `weapons/maneuver-weapon.mjs` — a check-pipeline gate and stage on `action:` grapple, shove, trip or disarm | Cloud, world pf: Disarm with the zhuazhi bang at die 1 → the drop was offered; taken, the weapon dropped and the outcome read failure. | ✅ |
| WT-08e | "On a critical success, you still need a free hand if you want to take the item." | economy:requires | Taking the item on a critical success is refused without a free hand | nothing | Cloud, world pf, ZZ Inv — Weapon L7 (warhammer, disarm) critically succeeding at pf2e's Disarm against ZZ Training Dummy (a longsword held): asked which item and whether it falls or is taken; with the warhammer in both hands (no free hand) "Take it" → "has no free hand to take it: it falls instead", the longsword dropped; with the warhammer in one hand (a free hand) → "takes Longsword", now held by Weapon L7 and gone from the dummy. Control: the no-hand case. | ✅ |

### WT-09 Fatal aim

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-09a | "you can fire it with a single hand as long as the other hand isn't holding a weapon, shield, or anything else you would need to move and position" | economy:requires | A one-handed shot is refused while the other hand holds a weapon or shield | module: a check-pipeline gate on attack rolls (`weapons/strike-gates.mjs`) — held in one hand with no hand free, refused | Cloud, world pf: a sukgung (fatal-aim-d12) in one hand with a shortsword in the other → "fires in one hand only while the other hand holds nothing", no roll. Control: the shortsword put away → rolled; in two hands → rolled. Driven through `Check.roll` with the sukgung's own Strike statistic: pf2e's reload plumbing refused the sheet's Strike for want of loaded bolts before the gate was reached. | ✅ |
| WT-09b | "When you wield the weapon in two hands, it gains the fatal trait with the listed damage die." | effect:trait-gained | Held in two hands the weapon has fatal of the listed die; in one, it has none | pf2e: `adjustWeapon` adds `fatal-dX` at two hands held | Cloud, world pf: a sukgung (d8, fatal-aim-d12) critical held in one hand → `2 * (1d8 + 2)`; in two → `2 * (1d12 + 2) + 1d12`, traits `fatal-aim-d12, fatal-d12`. | ✅ |
| WT-09c | "to switch between the two grips, you must do so with an Interact action rather than Releasing or as part of reloading" | economy:granted-action | Changing grip is a granted Interact (1 action), counted as one | partial: pf2e's grip auxiliary action switches the hands — the Interact is not charged | Cloud, world pf, ZZ Inv — Weapon L1 in an encounter with Piercing Wind (fatal-aim-d10) in both hands: pf2e's own Change Grip (1H) left one card, "Interact (1 action) — Change Grip (1H)" — the free Release card pf2e would have posted with it is dropped (`weapons/fatal-aim.mjs`). Switching up is pf2e's own "Interact 1 (Change Grip (2H))". Control: a bastard sword (two-hand, not fatal aim) switching down the same way posted only pf2e's "Release F (Change Grip (1H))". | ✅ |

### WT-10 Forceful

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-10a | "When you attack with it more than once on your turn, the second attack gains a circumstance bonus to damage equal to the number of weapon damage dice" | when:earlier-attack · effect:strike-damage | The second attack this turn with the weapon adds its dice count as circumstance damage; the first adds nothing | module: a deferred `strike-damage` synthetic counting this turn's attack rolls with the weapon (`economy/attack-ledger.mjs`); pf2e's own two stay ignored | Cloud, world pf, in an encounter: a talwar (forceful, 1 die) — the first attack's damage `1d10 + 2`, the second's `1d10 + 3` (Forceful +1). With a striking rune the second read `2d10 + 4` (+2). Control: after two attacks with a scimitar, the talwar's damage carried no Forceful. | ✅ |
| WT-10b | "each subsequent attack gains a circumstance bonus to damage equal to double the number of weapon damage dice" | when:earlier-attack · effect:strike-damage | The third and later attacks add double | module: a deferred `strike-damage` synthetic counting this turn's attack rolls with the weapon (`economy/attack-ledger.mjs`); pf2e's own two stay ignored | Cloud, world pf: the third attack `1d10 + 4` (+2); with striking `2d10 + 6` (+4). Control: the first attack's damage, nothing. | ✅ |

### WT-11 Free-hand

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-11a | "This weapon doesn't take up your hand" | economy:requires | Wielding the weapon leaves the hand free for other items and manipulate actions | module: a check-pipeline gate on attack rolls (`weapons/strike-gates.mjs`); pf2e's hand count skips free-hand weapons | Cloud, world pf: a held gauntlet (free-hand) left both hands free in pf2e's count — its Strike rolled with nothing else held. Control: with the warhammer in both hands, handsFree read 0 and the gauntlet was refused (WT-11c). | ✅ |
| WT-11b | "A free-hand weapon can't be Disarmed." | effect:held-fast | A Disarm against the weapon is refused | nothing | Cloud, world pf: the dummy holding only a gauntlet (free-hand) → the Disarm refused ("holds only free-hand weapons, which can't be Disarmed"), nothing rolled; holding the gauntlet and a longsword, the critical success offered the longsword alone. Control: the longsword, not free-hand, was offered and taken. | ✅ |
| WT-11c | "You can't attack with a free-hand weapon if you're wielding anything in that hand or otherwise using that hand." | economy:requires | A Strike with it is refused while the hand holds something | module: a check-pipeline gate on attack rolls (`weapons/strike-gates.mjs`) — a free-hand weapon with no hand free, refused | Cloud, world pf: the gauntlet with the warhammer held in both hands → "has no hand free to attack with Gauntlet", no roll. Control: the warhammer put away → the gauntlet's Strike rolled. | ✅ |
| WT-11d | "Each of your hands can have only one free-hand weapon on it." | economy:requires | Equipping a second free-hand weapon on the same hand is refused | module: `preUpdateItem` refuses a third equipped free-hand weapon (`weapons/strike-gates.mjs`) | Cloud, world pf: two gauntlets held, a third equipped → "Each hand can have only one free-hand weapon on it: Gauntlet stays off", it stayed unequipped. Control: with one of the two put away, the third equipped. | ✅ |

### WT-12 Grapple

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-12a | "You can use this weapon to Grapple with the Athletics skill even if you don't have a free hand." | check:maneuver | Grapple with both hands full uses the grapple weapon | module: `weapons/maneuver-weapon.mjs` — a check-pipeline gate and stage on `action:` grapple, shove, trip or disarm (a free hand or a held weapon with the trait) | Cloud, world pf: a bastard sword held in both hands (no grapple) → "needs a free hand, or a held weapon with the grapple trait", no roll. A gill hook (grapple) in both hands, no hand free → Grapple rolled. Control: both hands empty → rolled, with no weapon. | ✅ |
| WT-12b | "This uses the weapon's reach (if different from your own)" | effect:range | Grapple with a reach weapon reaches 10 feet; without one, a 10-foot target is refused | module: `weapons/maneuver-weapon.mjs` — a check-pipeline gate and stage on `action:` grapple, shove, trip or disarm (the reach of the weapon used) | Cloud, world pf: with the gill hook (reach) a target 10 feet away was Grappled; 15 feet → "is 15 feet away; … reaches 10". Control: empty-handed, 10 feet → "reaches 5", no roll. | ✅ |
| WT-12c | "adds the weapon's item bonus to attack rolls as an item bonus to the Athletics check" | effect:bonus | A +1 weapon adds +1 item to the Grapple check | module: `weapons/maneuver-weapon.mjs` — a check-pipeline gate and stage on `action:` grapple, shove, trip or disarm (the weapon's potency as an item bonus) — pf2e 8 adds nothing | Cloud, world pf: with a +1 gill hook the Grapple's modifiers read Strength 0, Untrained 0, Gill Hook +1 (item). Control: empty-handed, no item bonus. | ✅ |
| WT-12d | "If you critically fail a check to Grapple using the weapon, you can drop the weapon to take the effects of a failure instead of a critical failure." | check:degree-shift · check:caster-choice | On a critical failure the holder is offered: drop the weapon and take a failure | module: `weapons/maneuver-weapon.mjs` — a check-pipeline gate and stage on `action:` grapple, shove, trip or disarm (a critical failure offers the drop) | Cloud, world pf: die 1 with the gill hook → "Drop Gill Hook to take the effects of a failure instead?"; Yes → the hook dropped and the card's outcome became failure. Control: the same critical failure empty-handed asked nothing and stayed a critical failure. | ✅ |

### WT-13 Hampering

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-13a | "After you hit with the weapon, you can use an Interact action to give the target a –10-foot circumstance penalty to all Speeds." | when:strike-made · economy:granted-action · effect:speed · effect:penalty | A hit offers a granted Interact (1 action); spent, the target's Speeds read −10 circumstance | nothing — a label only | Cloud, world pf, ZZ Inv — Weapon L7's warhammer (hampering) hitting ZZ Training Dummy: its owner was whispered "Interact to hamper the target" with a button; pressed → the dummy's land Speed 25 → 15 ("Hampered": −10 circumstance to all Speeds). Control: a critical miss offered nothing. | ✅ |
| WT-13b | "The penalty ends after the target takes a move action" | ending:target-moves | The penalty is gone once the target has Strode or Stepped | nothing | Cloud, world pf: hampered (15), the dummy's token moved a square → its Speed back to 25, the effect gone. Control: until it moved it stayed 15. | ✅ |
| WT-13c | "at the start of your next turn" | ending:next-turn | The penalty is gone at the start of the attacker's next turn | nothing | Cloud, world pf: hampered (15), Weapon L7's turn began (`pf2e.startTurn`) → 25. Control: before it, 15. | ✅ |
| WT-13d | "if you attack with the weapon" | when:strike-made | The attacker's next attack with the weapon ends the penalty | nothing | Cloud, world pf: hampered (15), Weapon L7's next Strike with the warhammer → 25 (and that hit offered the Interact again). Control: before it, 15. | ✅ |
| WT-13e | "if you move out of reach of the target" | ending:out-of-range | The penalty ends when the attacker stands beyond the weapon's reach from the target | nothing | Cloud, world pf: hampered (15), Weapon L7 moved 2 squares off — beyond its 5-foot reach of the dummy → 25. Control: standing within reach it stayed 15. | ✅ |

### WT-14 Modular

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-14a | "The weapon has multiple configurations that you can switch between using an Interact action." | economy:granted-action | Switching is a granted Interact (1 action), counted as one | partial: pf2e's modular auxiliary action switches the configuration — the Interact is not charged | Cloud, world pf, ZZ Inv — Weapon L1 in an encounter with a hand cannon (modular): pf2e's Modular auxiliary action switched the configuration and posted "Interact 1 (Modular)" — one Interact, in the encounter's log. Control: the same Strike's Drop posted a free Release (0 actions). | ✅ |
| WT-14b | "switching between configurations of a modular weapon allows it to deal different types of damage" | effect:damage-type | After a switch the Strike deals the chosen type | pf2e: the `modular` toggle sets the damage type | Cloud, world pf: a hand cannon (modular) dealt `1d6 + 2 bludgeoning`; its Modular action set to slashing → `1d6 + 2 slashing`. | ✅ |

### WT-15 Nonlethal

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-15a | "Attacks with this weapon are nonlethal, and are used to knock creatures unconscious instead of kill them." | effect:damage | A target brought to 0 HP by the weapon is unconscious, not dying | partial: pf2e carries the `nonlethal` trait onto the damage — its 0-HP handling is to be proven | `conditions/nonlethal.mjs`: damage whose roll options carry `item:trait:nonlethal` or `nonlethal` that brings a creature to 0 Hit Points leaves it unconscious, not dying; a creature immune to nonlethal attacks takes none of it. Cloud, world pf: ZZ Inv — Weapon L7 at 1 Hit Point, nonlethal damage — unconscious, dying 0. Control: the same damage lethal — dying 1 | ✅ |
| WT-15b | "You can use a nonlethal weapon to make a lethal attack with a -2 circumstance penalty." | check:caster-choice · effect:penalty | The holder can choose a lethal attack; it takes −2 circumstance and its damage is not nonlethal | nothing | Cloud, world pf, ZZ Inv — Weapon L7 with a whip (nonlethal) Striking a ZZ Victim at 1 Hit Point: asked "Make a lethal attack (−2 circumstance)?" → yes: the attack carried "Lethal attack with a nonlethal weapon −2", its damage roll the `lethal` option, and the victim at 0 was dead (an NPC, `automateDeath: npcs`); the effect went with the damage roll. Control: answered no → no −2, no `lethal`, and the victim knocked out unconscious, not dead. | ✅ |

### WT-16 Parry

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-16a | "While wielding this weapon, if your proficiency with it is trained or better, you can spend a single action to position your weapon defensively" | economy:granted-action · economy:requires | A Parry granted action (1 action) on the wielded weapon, refused when untrained in it | partial: pf2e's Parry auxiliary action on the equipped weapon — the trained requirement is not checked | Cloud, world pf, ZZ Inv — Weapon L7 wielding a main-gauche (martial, trained: proficiency +11): pf2e's Parry put Effect: Parry on. Control: wielding a hook sword (advanced, untrained: +0), pf2e still offered Parry and the effect was refused — "is not trained in a parry weapon it wields: no Parry". | ✅ |
| WT-16b | "gaining a +1 circumstance bonus to AC until the start of your next turn" | effect:bonus · ending:next-turn | AC +1 circumstance, gone at the holder's next turn start | pf2e: the Parry effect | Cloud, world pf: a main-gauche's Parry → AC 19 → 20, "Effect: Parry", 1 round to the start of the turn. Control: before it, 19. | ✅ |

### WT-17 Propulsive

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-17a | "You add half your Strength modifier (if positive) to damage rolls with a propulsive ranged weapon." | effect:strike-damage | Str +3 adds +1 to the damage | pf2e: half the Strength modifier, rounded down | Cloud, world pf: a sling (propulsive) with Strength +3 dealt 1d6 + 1 (half, rounded down). Control: at Strength 0, 1d6. | ✅ |
| WT-17b | "If you have a negative Strength modifier, you add your full Strength modifier instead." | effect:strike-damage | Str −1 adds −1 | pf2e: the full negative modifier | Cloud, world pf: the same sling with Strength −2 dealt 1d6 − 2, the full modifier. | ✅ |

### WT-18 Ranged trip

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-18a | "This weapon can be used to Trip with the Athletics skill at a distance up to the weapon's first range increment." | check:maneuver · effect:range | Trip with the weapon reaches a target within its first range increment; beyond it, it is refused | module: `weapons/maneuver-weapon.mjs` — a check-pipeline gate and stage on `action:` grapple, shove, trip or disarm (`ranged-trip`: the first range increment) | Cloud, world pf: a bola (range 20) Tripped a target 20 feet away, with its +1 item bonus. Control: 25 feet → "is 25 feet away; … reaches 20", no roll. | ✅ |
| WT-18b | "The skill check takes a -2 circumstance penalty." | effect:penalty | The Trip check reads −2 circumstance | pf2e: a `ranged-trip` −2 circumstance modifier | Cloud, world pf: Trip with a bola carried Ranged Trip −2 (circumstance). Control: Trip with a fauchard carried none. | ✅ |
| WT-18c | "You can add the weapon's item bonus to attack rolls as a bonus to the check." | effect:bonus | A +1 weapon adds +1 to the check | pf2e: the potency modifier is added | Cloud, world pf: Trip with a +1 bola carried Weapon Potency +1 (item). | ✅ |
| WT-18d | "a ranged trip doesn't deal any damage when used to Trip" | — | No damage is rolled for the Trip | pf2e: Trip rolls no damage | Cloud, world pf: Trip with the bola posted its check and no damage roll. | ✅ |

### WT-19 Razing

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-19a | "Whenever you deal damage to an object (including shields and animated objects), structure, or vehicle with a razing weapon, the object takes an amount of additional damage equal to double the number of weapon damage dice." | effect:strike-damage · reach:object | A hit on an object, an animated object, a shield (Shield Block included) or a vehicle adds 2 × the weapon's dice; a creature gets nothing extra | nothing — a label only | Cloud, world pf, ZZ Inv — Weapon L7 with a zhuazhi bang (razing, 1 die): at a Burning Building hazard "Razing +2" (1d6 + 4); at a vehicle (ZZ Wagon) +2 (1d6 + 4 piercing); a 10-damage razing blow Shield Blocked by Weapon L1's steel shield (Hardness 5) → the shield 20 → 13, 2 more than the 5 a warhammer's same blow left (20 → 15) (`weapons/razing.mjs`). Control: at ZZ Training Dummy, a creature, none (1d6 + 2). **Ruling:** an animated object counts when it carries pf2e's object trait; pf2e's own animated objects (Animated Armor, Statue, Broom) carry only construct and mindless, so the GM marks them. | ✅ |

### WT-20 Reach

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-20a | "Weapons with this trait are long and can be used to attack creatures up to 10 feet away instead of only adjacent creatures." | effect:range | A Strike with the weapon reaches 10 feet; a target 15 feet away is refused | module: a check-pipeline gate on attack rolls (`weapons/strike-gates.mjs`) — a melee Strike beyond pf2e's `getReach` for the weapon, refused | Cloud, world pf: the warhammer (no reach) at a target 10 feet away → "is 10 feet away; … reaches 5 with Warhammer", no roll; at 5 feet it rolled. A fauchard (reach) rolled at 10 feet and was refused at 15 ("reaches 10"). | ✅ |
| WT-20b | "For creatures that already have reach with the limb or limbs that wield the weapon, the weapon increases their reach by 5 feet." | effect:range | A Large creature's reach 10 becomes 15 with the weapon | pf2e: reach + 5 for a `reach` weapon | Cloud, world pf: a fauchard (reach) gave reach 10 for a creature of base reach 5. Control: a shortsword, 5. | ✅ |

### WT-21 Shove

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-21a | "You can use this weapon to Shove with the Athletics skill even if you don't have a free hand." | check:maneuver | Shove with both hands full uses the shove weapon | pf2e: Shove picks the best equipped weapon with the trait | Cloud, world pf: with a +1 mace (shove) held, pf2e's Shove took the mace. Control: bare-handed, no weapon modifier. | ✅ |
| WT-21b | "This uses the weapon's reach (if different from your own)" | effect:range | Shove with a reach weapon reaches 10 feet; without one, a 10-foot target is refused | module: `weapons/maneuver-weapon.mjs` — a check-pipeline gate and stage on `action:` grapple, shove, trip or disarm | Cloud, world pf: Shove with a +1 mace at 5 feet → rolled with Mace +1. Control: 10 feet → "reaches 5", no roll. | ✅ |
| WT-21c | "adds the weapon's item bonus to attack rolls as an item bonus to the Athletics check" | effect:bonus | A +1 weapon adds +1 item to the Shove check | pf2e: the potency modifier is added | Cloud, world pf: Shove with the +1 mace carried Weapon Potency +1 (item). | ✅ |
| WT-21d | "If you critically fail a check to Shove using the weapon, you can drop the weapon to take the effects of a failure instead of a critical failure." | check:degree-shift · check:caster-choice | On a critical failure the holder is offered: drop the weapon and take a failure | module: `weapons/maneuver-weapon.mjs` — a check-pipeline gate and stage on `action:` grapple, shove, trip or disarm | Cloud, world pf: Shove with the mace at die 1 → drop offered; taken → dropped, outcome failure. | ✅ |

### WT-22 Sweep

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-22a | "you gain a +1 circumstance bonus to your attack roll if you already attempted to attack a different target this turn using this weapon" | when:earlier-attack · effect:bonus | An attack on a second target this turn with the weapon has +1 circumstance; a second attack on the same target has none | module: the attack ledger gives `sweep-bonus` to a weapon's attack after it attacked a different target this turn | Cloud, world pf, in combat: the sweep warhammer, having attacked the dummy, attacked the construct with Sweep +1. Control: its attacks at the dummy carried no sweep; the fist none. (Backswing was earned too and not added — circumstance bonuses do not stack.) | ✅ |

### WT-23 Tearing

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-23a | "When you hit a creature with this weapon, it deals an additional 1 persistent bleed damage." | when:strike-made · effect:persistent | A hit adds 1 persistent bleed | pf2e: a persistent bleed damage modifier from the trait | Cloud, world pf: a macuahuitl (tearing) dealt 1d8 slashing + 1 persistent bleed (an instance marked persistent). | ✅ |
| WT-23b | "This increases to 2 persistent bleed damage if the weapon has a greater striking rune." | effect:persistent | With greater striking the bleed is 2 | pf2e: 2 above one striking die | Cloud, world pf: with a greater striking rune, 3d8 + 2 persistent bleed. Control: no rune, 1. | ✅ |

### WT-24 Tethered

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-24a | "If you have a free hand (including if you've just thrown a two-handed tethered weapon and have a hand holding nothing but the weapon's tether)" | economy:requires | The pull-back is refused without a free hand | nothing — a label only | Cloud, world pf, ZZ Inv — Weapon L1 with an aklys (tethered) dropped and the warhammer in both hands: "Pull Back a Tethered Weapon" → "has no free hand to pull it back", the aklys still dropped. Control: the warhammer in one hand → pulled back (WT-24b). | ✅ |
| WT-24b | "you can use an Interact action to pull the weapon back into your grasp after you have thrown it as a ranged attack or after it has been disarmed (unless it's being held by another creature)" | economy:granted-action | After a throw or a Disarm, a granted Interact (1 action) puts the weapon back in hand; refused while another creature holds it | nothing | Cloud, world pf: carrying the aklys gave Weapon L1 "Pull Back a Tethered Weapon" (1 action, manipulate); with a hand free it put the dropped aklys back in hand (dropped → held). Control: once the dummy held the aklys (taken by another creature), Weapon L1 had no tethered weapon of its own left and the action was gone — nothing to pull back. | ✅ |

### WT-25 Trip

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-25a | "You can use this weapon to Trip with the Athletics skill even if you don't have a free hand." | check:maneuver | Trip with both hands full uses the trip weapon | pf2e: Trip picks the best equipped weapon with the trait | Cloud, world pf: with a +1 fauchard (trip) held in two hands, pf2e's Trip took the fauchard. | ✅ |
| WT-25b | "This uses the weapon's reach (if different from your own)" | effect:range | Trip with a reach weapon reaches 10 feet; without one, a 10-foot target is refused | module: `weapons/maneuver-weapon.mjs` — a check-pipeline gate and stage on `action:` grapple, shove, trip or disarm | Cloud, world pf: Trip with a fauchard (reach) at 10 feet → rolled with Fauchard +1. Control: the mace (no reach) at 10 feet refused. | ✅ |
| WT-25c | "adds the weapon's item bonus to attack rolls as an item bonus to the Athletics check" | effect:bonus | A +1 weapon adds +1 item to the Trip check | pf2e: the potency modifier is added | Cloud, world pf: Trip with the +1 fauchard carried Weapon Potency +1 (item). Control: bare-handed Shove, none. | ✅ |
| WT-25d | "If you critically fail a check to Trip using the weapon, you can drop the weapon to take the effects of a failure instead of a critical failure." | check:degree-shift · check:caster-choice | On a critical failure the holder is offered: drop the weapon and take a failure (not fall prone) | module: `weapons/maneuver-weapon.mjs` — a check-pipeline gate and stage on `action:` grapple, shove, trip or disarm | Cloud, world pf: Trip with the fauchard at die 1 → drop offered; taken → dropped, outcome failure. | ✅ |

### WT-26 Two-hand

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-26a | "This weapon can be wielded with two hands. Doing so changes its weapon damage die to the indicated value." | effect:weapon-profile | Held in two hands the damage die is the trait's; in one, the base die | pf2e: the grip toggle sets the die from `two-hand-dX` | Cloud, world pf: a bastard sword (d8, two-hand-d12) in one hand `1d8 + 2`, in two `1d12 + 2`. | ✅ |
| WT-26b | "This change applies to all the weapon's damage dice, such as those from striking runes." | effect:weapon-profile | With striking, both dice are the two-hand size | pf2e: the die is the weapon's, which striking dice share | Cloud, world pf: with a striking rune, two hands `2d12 + 2`, one hand `2d8 + 2` — the rune's die follows the grip. | ✅ |

### WT-27 Versatile

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-27a | "A versatile weapon can be used to deal a different type of damage than that listed in the Damage entry." | effect:damage-type | A Strike can deal the versatile type | pf2e: the `versatile` toggle on the Strike | Cloud, world pf: a shortsword (versatile-s) `1d6 + 2 piercing`; toggled → `1d6 + 2 slashing`. | ✅ |
| WT-27b | "You choose the damage type each time you make an attack." | check:caster-choice · effect:damage-type | The type is chosen per attack, and one attack's choice does not bind the next | pf2e: the toggle, set on the sheet before each Strike | Cloud, world pf: the toggle is set on the Strike before it is rolled, per attack; the next roll read slashing, the default piercing before it. | ✅ |

### WT-28 Volley

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WT-28a | "Your attacks against targets that are at a distance within the range listed take a -2 penalty." | effect:penalty | An attack on a target within the volley distance reads −2; beyond it, nothing | pf2e: a −2 modifier predicated on `target:distance` within the listed range | Cloud, world pf: a longbow (volley 30) attack at a target 20 feet away carried "Volley 30 ft. −2"; at 40 feet it did not. | ✅ |

## Rulings

None: every trait's text decides its rows.
