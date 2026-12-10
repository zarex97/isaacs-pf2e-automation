# Clauses — Inventor: class feats

*The Inventor's 54 class feats, 1st to 20th level, one item each, ordered by level then name — broken into
**clauses**: independently-failable statements quoted from each feat's own text (the tier statistics the four
construct companion feats grant are the class tracker's, INV-26 to INV-29). Every feat here is a pf2e **feat** item, so until the one use pipeline
reaches feats none of them is intercepted: no requirement refuses, no area is aimed, no choice is made at use.
Every clause starts ☐.*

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

**Clause** is a verbatim fragment of the item's text. **Patterns** tags it from `Docs/patterns.md`. **Must happen**
is what a drive has to see, in the module's terms (Use, Unstable use, Lockout, Retune, Cooldown, Dependent, Rules
patch). **Static check** says what makes it happen today.

Three things recur and are written once here:

- **Unstable Function** — pf2e adds the unstable trait through one shared sheet toggle, the roll option
  `unstable-state`: flipping it for one feat flips it for every feat, and it is never reset. Here it is a choice
  made **at use** (stable / unstable), for that use only.
- **The unstable check** — pf2e prompts the flat check only by a Note on inline damage, inline healing and Strike
  attack rolls; an ability that rolls none of those never prompts it, and nothing applies the Lockout. Here the
  check (DC 15, 13 if legendary in Crafting) rolls by itself after the use's effects, after the Strike resolves
  for a Strike; failure puts the innovation in Lockout; a critical failure also deals its damage.
- **"If your innovation is a minion"** — pf2e has no construct companion. Every such clause is nothing until the
  construct Dependent exists and can be Commanded.

*How a clause is driven — the rig, the traps and what a ✅ owes — is `Docs/tools/live-verification.md`.*

## Progress

| Mark | Clauses |
| :-- | --: |
| ☐ | 47 |
| ✅ | 177 |
| ⚠️ | 7 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 12 |
| **Total** | **243** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| INF-01 | `built-in-tools` | Built-In Tools (1st) | pf2e |
| INF-02 | `explosive-leap` | Explosive Leap (1st) | pf2e · trait:unstable |
| INF-03 | `haphazard-repair` | Haphazard Repair (1st) | pf2e · trait:unstable |
| INF-04 | `no-no-i-created-you` | No! No! I Created You! (1st) | pf2e |
| INF-05 | `prototype-companion` | Prototype Companion (1st) | pf2e |
| INF-06 | `tamper` | Tamper (1st) | pf2e |
| INF-07 | `variable-core` | Variable Core (1st) | pf2e |
| INF-08 | `collapse-armor` | Collapse Armor (2nd) | pf2e |
| INF-09 | `collapse-construct` | Collapse Construct (2nd) | pf2e |
| INF-10 | `oil-fire` | Oil Fire (2nd) | pf2e · trait:unstable |
| INF-11 | `reverse-engineer` | Reverse Engineer (2nd) | pf2e |
| INF-12 | `searing-restoration` | Searing Restoration (2nd) | pf2e · trait:unstable |
| INF-13 | `wukong-extension` | Wukong Extension (2nd) | pf2e · trait:unstable |
| INF-14 | `advanced-construct-companion` | Advanced Construct Companion (4th) | pf2e |
| INF-15 | `diving-armor` | Diving Armor (4th) | pf2e |
| INF-16 | `dual-form-weapon` | Dual-Form Weapon (4th) | pf2e |
| INF-17 | `duo-dragon-kick` | Duo Dragon Kick (4th) | pf2e |
| INF-18 | `gadget-specialist` | Gadget Specialist (4th) | pf2e |
| INF-19 | `megaton-strike` | Megaton Strike (4th) | pf2e |
| INF-20 | `clockwork-celerity` | Clockwork Celerity (6th) | pf2e · trait:unstable |
| INF-21 | `construct-shell` | Construct Shell (6th) | pf2e |
| INF-22 | `megavolt` | Megavolt (6th) | pf2e |
| INF-23 | `silk-bracelet` | Silk Bracelet (6th) | pf2e |
| INF-24 | `visual-fidelity` | Visual Fidelity (6th) | pf2e |
| INF-25 | `xidao-sea-mine-drop` | Xidao Sea Mine Drop (6th) | pf2e |
| INF-26 | `gigaton-strike` | Gigaton Strike (8th) | pf2e |
| INF-27 | `guardian-lion-roar` | Guardian Lion Roar (8th) | pf2e |
| INF-28 | `incredible-construct-companion` | Incredible Construct Companion (8th) | pf2e |
| INF-29 | `manifold-modifications` | Manifold Modifications (8th) | pf2e |
| INF-30 | `overdrive-ally` | Overdrive Ally (8th) | pf2e |
| INF-31 | `ubiquitous-gadgets` | Ubiquitous Gadgets (8th) | pf2e |
| INF-32 | `distracting-explosion` | Distracting Explosion (10th) | pf2e |
| INF-33 | `electrify-armor` | Electrify Armor (10th) | pf2e |
| INF-34 | `geobukseon-retaliation` | Geobukseon Retaliation (10th) | pf2e · trait:unstable |
| INF-35 | `helpful-tinkering` | Helpful Tinkering (10th) | pf2e |
| INF-36 | `lock-on` | Lock On (10th) | pf2e |
| INF-37 | `boost-modulation` | Boost Modulation (12th) | pf2e |
| INF-38 | `celestial-cacophony` | Celestial Cacophony (12th) | pf2e |
| INF-39 | `contingency-gadgets` | Contingency Gadgets (12th) | pf2e |
| INF-40 | `deep-freeze` | Deep Freeze (12th) | pf2e |
| INF-41 | `gigavolt` | Gigavolt (12th) | pf2e |
| INF-42 | `shared-overdrive` | Shared Overdrive (12th) | pf2e |
| INF-43 | `explosive-maneuver` | Explosive Maneuver (14th) | pf2e |
| INF-44 | `paragon-companion` | Paragon Companion (14th) | pf2e |
| INF-45 | `soaring-armor` | Soaring Armor (14th) | pf2e |
| INF-46 | `unstable-redundancies` | Unstable Redundancies (14th) | pf2e |
| INF-47 | `just-the-thing` | Just the Thing! (16th) | pf2e |
| INF-48 | `persistent-boost` | Persistent Boost (16th) | pf2e |
| INF-49 | `you-failed-to-account-for-this` | You Failed to Account For... This! (16th) | pf2e |
| INF-50 | `devastating-weaponry` | Devastating Weaponry (18th) | pf2e |
| INF-51 | `engine-of-destruction` | Engine of Destruction (18th) | pf2e |
| INF-52 | `negate-damage` | Negate Damage (18th) | pf2e |
| INF-53 | `full-automation` | Full Automation (20th) | pf2e |
| INF-54 | `ubiquitous-overdrive` | Ubiquitous Overdrive (20th) | pf2e |

### INF-01 Built-In Tools

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-01a | "choose up to two sets of tools you own, such as thieves' tools or healer's tools, that weigh a total of 2 Bulk or less" | effect:item-changed | Taking the feat asks for up to two owned tool items totalling 2 Bulk or less and records them on the innovation; a third, or more Bulk, is refused | nothing — the feat has no rule elements |  | ☐ |
| INF-01b | "These tools become part of your innovation. The innovation's Bulk doesn't increase from this addition." | effect:item-changed | The recorded tools add no Bulk to the inventor's encumbrance; removing them from the innovation counts them again | nothing |  | ☐ |
| INF-01c | "As long as you are wielding, wearing, or adjacent to your innovation, you have the same quick access to these tools as the tools you are wearing" | — | Nothing to automate: pf2e tracks no draw cost for worn tools | nothing |  | — |
| INF-01d | "they don't count against the usual limit of tools you can wear" | — | Nothing to automate: pf2e enforces no limit on worn tools | nothing |  | — |

### INF-02 Explosive Leap

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-02a | "After an unstable action is used on an innovation, using another one is dangerous." | check:flat-check · effect:backlash | An unstable use: refused in Lockout or without the innovation worn or wielded; the flat check rolls by itself after the leap — failure → Lockout, critical failure → fire damage equal to the inventor's level (Variable Core's type) | module: the innovation's unstable check is now a `holder-acted` rider — heard after the use's own riders, so it rolls once the leap has landed (`riders/sources.mjs`) | Cloud, world pf, ZZ Door Test (level 10): the leap was placed and landed, *then* "Unstable check — success" rolled (before the change it rolled while the placement still stood). With the die at 3: "critical failure", Lockout and 5 fire damage (half its level, the unstable trait's); the next Explosive Leap was refused — "Innovation: Unstable lockout forbids it". Control: on a success, no Lockout and no damage. | ✅ |
| INF-02b | "You jump up to 30 feet in any direction without touching the ground." | effect:self-move · effect:elevation/lift | The use moves the inventor's token to a chosen point up to 30 feet away, elevation included, refusing a farther one, without entering the squares between | module: `leap` (`riders/leap.mjs`, `content/vanilla/explosive-leap.json`) — a landing square placed, a height asked, measured in three dimensions as the grid measures a flight | Cloud, world pf: from (1400,1500) the square 20 feet east offered "up to 20 feet above the ground" and landed at (1800,1500) at 15 feet, unanimated; 10 feet west offered up to 25. Control: a square 35 feet east → "can leap 30 feet; that square is 35 feet away. Aim again.", nothing moved. | ✅ |
| INF-02c | "You must land on a space of solid ground, or else you fall after using your next action." | when:next-action · effect:elevation/fall | A landing above the ground → the inventor falls to it after its next action | module: landed in the air with no surface, `leap` grants **Aloft**, carrying a `holder-acted` fall that hurts (`fall`'s `hurts`: half the distance as bludgeoning, prone) | Cloud, world pf: landed 15 feet up, Aloft; the leap itself did not drop it. Its next action (Overdrive) → elevation 0, 7 bludgeoning (100 → 93), prone, Aloft gone. Control: landed 10 feet up with "There is solid ground" ticked → no Aloft. | ✅ |
| INF-02d | "you still fall at the end of your turn, even if you don't use any further actions that turn" | when:turn-end · effect:elevation/fall | Still aloft at the end of its turn → it falls then | module: Aloft's `turn-end` fall, the same rider | Cloud, world pf, in an encounter: landed 20 feet up and took no action; ending the turn → elevation 0, 10 bludgeoning (100 → 90), prone, Aloft gone. Control: the surface landing above stayed up with nothing to end. | ✅ |
| INF-02e | "If your innovation is a minion, it can take this action rather than you" | reach:minion · economy:minion-actions | The construct Dependent's sheet offers the use, spending one of its Commanded actions; it leaps; the flat check is the innovation's and a critical failure damages the construct | module: `minionUse: true` on the entry — the construct's copy; adding or removing such an item on the owner now re-syncs the construct (`dependents/index.mjs`) | Cloud, world pf, ZZ Inv — Construct L7: removing the owner's feat took the construct's copy away, adding it back gave it back. The copy un-Commanded → "only when Commanded this turn with 1 action(s) left", no placement; Commanded with 2 → it leapt to (2800,1800) at 10 feet with Aloft, its Commanded actions 2 → 1, and the owner's "Unstable check" rolled after. | ✅ |

### INF-03 Haphazard Repair

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-03a | "After an unstable action is used on an innovation, using another one is dangerous." | check:flat-check · effect:backlash | An unstable use: refused in Lockout; the flat check rolls by itself after the Repair — failure → Lockout, critical failure → its damage | module: the innovation's `holder-acted` unstable check hears the feat's unstable trait | Cloud, world pf, ZZ Inv — Weapon L7: every Haphazard Repair was followed, after its Crafting check, by its own "Unstable check". Control: refused uses (no kit, innovation dropped) rolled nothing. | ✅ |
| INF-03b | "You Repair your innovation almost immediately." | effect:repair · economy:action-cost | One action: a Crafting check to Repair the innovation (the item, or the construct Dependent), its Hit Points restored by degree, in place of Repair's 10 minutes | module: `repair` (`riders/repair.mjs`, `content/vanilla/haphazard-repair.json`) — Crafting against the standard DC of the thing's level; restored or damaged at once | Cloud, world pf: the Warhammer innovation (level 7, DC 23, Crafting master) at 25/60 → success 45 (+5+5×3), critical success 60 (+40, capped); at 15 → failure 15 ("the repair fails"), critical failure 8 (2d6 = 12, less Hardness 5). The construct form: ZZ Inv — Construct L7's construct at 10/73 → success 30. One action, no 10 minutes. | ✅ |
| INF-03c | "You don't have to place the innovation on a flat surface, but you do need to be adjacent to it (including holding or wearing it), as well as having a repair kit as normal." | economy:requires | Refused unless the innovation is held, worn or adjacent, and the inventor carries a repair kit | module: `requires: { innovationAdjacent, carries: [repair-toolkit, …] }` (`vanilla/requires.mjs`) | Cloud, world pf: with no repair toolkit → "needs the right tools on you", no card; the Warhammer dropped → "needs your innovation adjacent to you, or held or worn", no card; the construct 35 feet away → the same refusal. Control: kit carried and the Warhammer held, or the construct adjacent → the repair went ahead. **Ruling:** an innovation carried on the inventor's person counts as adjacent; only a dropped one does not. | ✅ |

### INF-04 No! No! I Created You!

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-04a | "Frequency once per minute" | economy:frequency | Once per minute: spent when taken from the condition gate as well as from the sheet, refused at zero, refilled by world time | module: the reaction is spent from the feat's own `frequency` when taken at the gate, and not offered at zero; `api.recharge` refills it by world time | Cloud, world pf, ZZ Inv — Construct L7: taken at the gate, 1 → 0; the next confusion, at 0, was not offered and landed. World time +30 s → still 0, +61 s → 1. Control: declined, 1 stayed 1. | ✅ |
| INF-04b | "Trigger Your construct companion would become Confused or Controlled." | when:condition-received · economy:reaction | Before confused or controlled lands on the construct Dependent, the inventor is offered the reaction (the condition gate); declining lets it land | module: `conditionCounteract` with `guards: "dependent"` and `roller: "holder"` (`vanilla/condition-counteract.mjs`, `content/vanilla/no-no-i-created-you.json`) — a condition-gate stage, for `confused` and `controlled` | Cloud, world pf: confused put on the construct from its sheet → "Use No! No! I Created You! to counteract the effect that would make … confused?" before it landed; declining let it land. Control: the inventor's own confusion was not offered, and landed. | ✅ |
| INF-04c | "Attempt to counteract the effect that confused or controlled your construct companion, using your Crafting modifier for the counteract check and half your level rounded up for the counteract rank." | check:counteract | A counteract check with the inventor's Crafting modifier at rank ⌈level/2⌉ against the source; success → the condition never lands; failure → it lands | module: the holder rolls its Crafting modifier against the effect's DC (its counteract modifier + 10) at rank ⌈level/2⌉; an effect with no origin (the HUD) is asked | Cloud, world pf: Crafting +14 at rank 4 (level 7), die 15 against an effect of +10 (DC 20), rank 2 → "success … is not confused", no condition. Control: the same roll against a rank-6 effect → "success … becomes confused" (a success reaches one rank above), and it landed. | ✅ |

### INF-05 Prototype Companion

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-05a | "You gain a prototype construct companion." | effect:companion · effect:summon | Taking the feat creates the construct Dependent (an NPC actor the module keeps in step with the inventor) at prototype tier, with the base statistics of INV-26, and grants Command a Construct (INV-25) | module: an owner with Prototype Companion gets a construct Dependent as a construct inventor does — prototype tier, Command — but not the innovation's modifications, boosts or actions | **Ruling:** a companion that is not the innovation is the same Dependent as the construct innovation's, minus the modifications Cloud, world pf: the 7th-level weapon inventor took Prototype Companion and got "ZZ Inv — Weapon L7's Construct" (prototype) and the two Command a Construct actions; it was asked for no modification and given none of its owner's actions. Control: without the feat, no construct. | ✅ |

### INF-06 Tamper

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-06a | "using a free hand" | economy:requires | Refused without a free hand | module: `requires.freeHand` (`vanilla/requires.mjs`) reads pf2e's `handsFree`, on every door | Cloud, world pf: with its warhammer held in two hands (handsFree 0) Tamper was refused "Tamper needs a free hand." — nothing posted, nothing rolled. Control: the same use with the hammer in one hand posted and rolled. | ✅ |
| INF-06b | "Choose either a weapon held by an enemy in your reach or a suit of armor worn by an enemy in your reach." | reach:single · reach:enemies · check:caster-choice | One enemy in reach targeted, refused beyond reach; weapon (one it holds) or armor chosen at use | module: `requires.targetEnemyInReach` (pf2e's manipulate reach) and a `castChoice` weapon/armor asked at use; the weapon effect's ChoiceSet preselected with the enemy's held weapon (`$held`) | Cloud, world pf: D1 60 feet away was refused "needs one enemy within your reach (5 feet)"; the adjacent dummy was asked "weapon or armor". Choosing weapon on an enemy holding a shortsword chose that shortsword with no prompt. | ✅ |
| INF-06c | "Attempt a crafting check against the enemy's Reflex DC." | check:skill | Crafting rolls at use against the target's Reflex DC and its degree is applied | module: a `contest` rider, Crafting `against: reflex`, traits manipulate | Cloud, world pf: Crafting +14 against the dummy's Reflex DC 24: 34 critical success, 26 success, 19 failure, 15 (natural 1) critical failure — each applied its own degree (rows d–h). Control: the failure left no effect. | ✅ |
| INF-06d | "If you tampered with a weapon, the enemy takes a -2 circumstance penalty to attack rolls and damage rolls with that weapon." | effect:penalty · reach:weapon | −2 circumstance to attack and damage with the chosen weapon only, applied by itself | partial: Effect: Weapon Tampered With (both degrees) — dragged by hand, the weapon chosen again on the target's sheet | Cloud, world pf: an opposition character's shortsword Strike went +0 → −2 and its damage 1d6 → 1d6 − 2 piercing. Control: its unarmed attack stayed +0. | ✅ |
| INF-06e | "If you tampered with armor, the armor hampers the enemy's movement, making the enemy Off-Guard and inflicting a –10-foot penalty to its Speeds." | effect:condition · effect:speed | Off-guard and −10 feet to every Speed, applied by itself | partial: Effect: Armor Tampered With grants off-guard — dragged by hand; pf2e bug: its −10 is on `speed` (land only), the text says all Speeds — a rules patch | Cloud, world pf: armor on a critical success left the dummy off-guard and its land Speed 25 → 15 feet. | ✅ |
| INF-06f | "The effect lasts until the enemy Interacts to remove it, regardless of which one you used." | ending:interact | A critical success's effect lasts until the target Interacts to remove it; that Interact ends it | module: the effect carries a `holder-acts` rider on `rider:used:slug:interact` that expires it; pf2e's critical-success effects are unlimited | Cloud, world pf: the armor effect stood through the dummy's Seek and ended at its Interact — off-guard gone, Speed back to 25. Control: Seek, an action that is not Interact, left it standing. | ✅ |
| INF-06g | "As critical success, but the effect ends at the start of your next turn, even if the enemy doesn't Interact to end it." | ending:next-turn · ending:interact | A success's effect ends at the start of the inventor's next turn, or sooner by the Interact | partial: the success effects last 1 round to turn start — dragged by hand | Cloud, world pf, in combat: the weapon effect from a success (26) stood through the dummy's turn and was gone at the start of the inventor's turn in round 2. Control: the critical-success effect is unlimited and stood until Interact (row f). | ✅ |
| INF-06h | "You take fire damage equal to your level." | effect:damage | A critical failure deals fire damage equal to the inventor's level to the inventor | nothing | Cloud, world pf: a natural 1 (15, a critical failure) cost the 7th-level inventor 7 Hit Points of fire (53 → 46) and put no effect on the dummy. Control: the failure (19) cost nothing. | ✅ |

### INF-07 Variable Core

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-07a | "When you choose this feat, select acid, cold, or electricity." | check:caster-choice | A choice of acid, cold or electricity when the feat is taken | pf2e: Variable Core's ChoiceSet writes `flags.system.inventor.explode` | Cloud, world pf: taking Variable Core asked acid, cold or electricity; acid set the 7th-level inventor's explosion type from fire to acid. | ✅ |
| INF-07b | "When using the Explode action, or any time your innovation explodes on a critical failure and damages you, change the damage type from fire damage to the type you chose." | effect:damage-type | Explode, and every unstable critical failure's damage, deal the chosen type instead of fire | module: Explode's area damage and the unstable critical failure's damage read the type from `flags.system.inventor.explode` (`typeFrom`, `damageTypeFrom`) | Cloud, world pf, after choosing acid: Explode rolled 7d6 acid, and the unstable check's critical failure dealt 3 acid to the inventor. Control: before the feat, both were fire (INV-07, INV-24). | ✅ |
| INF-07c | "If you have the offensive boost class feature and retrain Variable Core to a different damage type, you can also switch to a different offensive boost that deals the same damage type if you wish." | check:caster-choice | Changing the Variable Core choice reopens the offensive boost choice, offering the boost of the new type | nothing | Cloud, world pf, ZZ Inv — Weapon L15 (Ignition): taking Variable Core (acid) asked nothing and the boost stayed fire; retraining it to cold (its ChoiceSet answered again) asked "Switch Offensive Boost to cold as well?" → yes: explosion cold, boost cold, the innovation Strike 1d6 cold (`carriesChoice`). Control: retrained to electricity and declined → the explosion electricity, the boost still cold. | ✅ |

### INF-08 Collapse Armor

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-08a | "You are wearing your armor innovation, or holding it in both hands in its compact form" | economy:requires | Refused unless the armor innovation is worn, or compact and held in both hands (or stowed, see INF-08c) | nothing | **Ruling:** the requirement says "holding it in both hands", the body says "stowed and carried"; both are allowed | ☐ |
| INF-08b | "If you're wearing your innovation when you Collapse your Armor, you remove it instantly, and it compresses into its compact form" | economy:action-cost · effect:item-changed | One action: the worn armor innovation is unequipped and marked compact | nothing — removing armor is pf2e's free sheet toggle |  | ☐ |
| INF-08c | "If your armor is stowed and carried on your person in its compact form when you take this action, it unfolds back into its armor form onto your body." | effect:item-changed | One action: the compact armor is worn again and no longer compact | nothing |  | ☐ |
| INF-08d | "In compact form, your armor innovation is easier to carry, with a Bulk 1 lower than the Bulk listed for it, to a minimum of light Bulk" | effect:item-changed | While compact, the armor's carried Bulk is its listed Bulk − 1, at least light | nothing |  | ☐ |

### INF-09 Collapse Construct

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-09a | "Either your construct or you (if you're adjacent to it) can Collapse your Construct to turn it into its compact form or back into its normal form." | effect:companion-stowed · economy:granted-action · economy:requires | A granted action on the inventor (refused unless adjacent) and on the construct Dependent folds it into an item or unfolds it back onto the board | nothing — pf2e has no construct companion |  | ☐ |
| INF-09b | "In compact form, your construct can't act but is easily carried, with a Bulk of 2 if it's Small, 4 if it's Medium, or 8 if it's Large." | effect:companion-stowed | While compact the Dependent cannot act and is an item of 2, 4 or 8 Bulk by its size | nothing |  | ☐ |
| INF-09c | "The compact form has wheels, so you can easily drag it behind you at half your Speed" | — | Nothing to automate: pf2e has no drag movement to set a Speed on | nothing |  | — |

### INF-10 Oil Fire

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-10a | "After an unstable action is used on an innovation, using another one is dangerous." | check:flat-check · effect:backlash | An unstable use: refused in Lockout or without the armor innovation worn; the flat check rolls by itself after the save's effects — failure → Lockout, critical failure → its damage | partial: pf2e's unstable Note on the inline persistent damage roll links the check — rolled by hand, no Lockout | Cloud, world pf: each use was followed by its own unstable check (15 vs DC 15 passed, no Lockout; a lower roll in the first run locked the innovation out). The feat carries pf2e's unstable trait, so the innovation's refusals apply as for every unstable action (INV-24). | ✅ |
| INF-10b | "You have a foe Grabbed." | economy:requires | Refused unless the target is grabbed by the inventor | module: `requires.targetCondition: grabbed` and `targetWithin: 5` | Cloud, world pf: at a dummy that was not grabbed, refused "needs a target that is grabbed", nothing posted. Control: grabbed, it went ahead. | ✅ |
| INF-10c | "The opponent must attempt a reflex save against your class DC." | check:save · check:class-dc · reach:single | The grabbed foe rolls Reflex against the class DC from the card, and its degree is applied by itself | module: a Reflex `save` against `dc: "class"` | Cloud, world pf: the grabbed dummy rolled Reflex against class DC 20 — 30, 22, 16 and 15 — each degree applied by itself. | ✅ |
| INF-10d | "Critical Success The grab ends." | effect:condition-removed | Critical success: the target's grabbed by the inventor ends | nothing | Cloud, world pf: a critical success (30) ended the grab, with no persistent fire. | ✅ |
| INF-10e | "Success The grab ends, and the target takes 1[persistent,fire] damage." | effect:condition-removed · effect:persistent | Success: the grab ends and 1 persistent fire lands | partial: an inline persistent damage link, applied by hand | Cloud, world pf: a success (22) ended the grab and left 1 persistent fire. | ✅ |
| INF-10f | "Failure The target takes (floor(@actor.level/2))[persistent,fire] damage equal to half your level." | effect:persistent · scaling:from-level | Failure: ⌊level/2⌋ persistent fire, the grab kept | partial: an inline link, applied by hand | **Ruling:** on a failure or critical failure the grab continues; the text ends it only on a success or better Cloud, world pf, 7th level: a failure (16) kept the grab and left 3 persistent fire (⌊7/2⌋). | ✅ |
| INF-10g | "Critical Failure The target takes (@actor.level)[persistent,fire] damage equal to your level." | effect:persistent · scaling:from-level | Critical failure: persistent fire equal to the inventor's level, the grab kept | partial: an inline link, applied by hand | Cloud, world pf: a critical failure (15 on a natural 1) kept the grab and left 7 persistent fire. | ✅ |

### INF-11 Reverse Engineer

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-11a | "If you are using the Critical Crafting alternate rules and you get a critical success on your Crafting check to reverse engineer an item, you can reassemble the original item with one of the critical success crafting benefits (as determined by your GM)." | — | Nothing to automate: an alternate rule and the GM's call | nothing |  | — |
| INF-11b | "you can use Crafting instead of Thievery to disable-device skill=crafting or pick-a-lock skill=crafting" | check:skill-swap | Disable a Device and Pick a Lock offer Crafting in place of Thievery wherever they are rolled; no bonus is added | partial: inline action links in the feat's description roll Crafting; the sheet's own actions do not offer it. pf2e bug: a +2 circumstance FlatModifier on `crafting` (`action:reverse-engineer`) the text never grants — a rules patch removes it | Cloud, world pf, ZZ Inv — Weapon L15 with Reverse Engineer: pf2e's own Pick a Lock asked "roll Crafting instead of Thievery?" (a check gate, `skillSwap`); yes → the Thievery roll withdrawn and "Pick a Lock (Crafting Check)" rolled, Intelligence +1, Legendary +23, nothing added; the owned copy carries no rules (the unearned +2 patched away). Control: answered no → "Pick a Lock (Thievery Check)", +0. | ✅ |

### INF-12 Searing Restoration

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-12a | "After an unstable action is used on an innovation, using another one is dangerous." | check:flat-check · effect:backlash | An unstable use: refused in Lockout; the flat check rolls by itself after the healing — failure → Lockout, critical failure → its damage | partial: pf2e's unstable Note on the inline healing roll links the check — rolled by hand, no Lockout | Cloud, world pf: the use was followed by "Unstable check — success against DC 15". The feat carries pf2e's unstable trait (INV-24's refusals and Lockout). | ✅ |
| INF-12b | "You or a living creature adjacent to you regains max(1,ceil(@actor.level/2))d10[healing] Hit Points." | effect:heal · reach:single · reach:filtered | One target, the inventor or an adjacent living creature (a construct refused), healed by the roll by itself | module: `requires` `targetWithin: 5` and `targetNotTraits: [construct, undead]`; a `heal` rider, `(max(1, ceil(@origin.level / 2)))d10` (the healer's level, new) | Cloud, world pf: on itself the inventor regained 20 (20 → 40 HP). Control: the adjacent construct was refused "can't target a creature that is construct, undead" and nothing was posted. | ✅ |
| INF-12c | "the creature you heal can attempt an immediate flat check to recover from a single source of persistent bleed damage, with the DC reduction from appropriate assistance" | check:flat-check · effect:condition-removed | A healed creature with persistent bleed rolls its flat check at once at the assisted DC; a success ends one bleed | module: `recover-persistent` bleed at DC 10 with `limit: 1` | Cloud, world pf: with two persistent bleeds, one rolled its flat check (12 vs DC 10) and ended; the other was not rolled for and stayed. | ✅ |
| INF-12d | "At 3rd level, and every 2 levels thereafter, increase the healing by 1d10." | scaling:from-level | 1d10 at 2nd, 2d10 at 3rd, 3d10 at 5th… | pf2e: the inline formula `max(1,ceil(level/2))d10` | Cloud, world pf: at 7th the healing rolled 4d10 (ceil(7/2)); the formula gives 1d10 at 1st–2nd, 2d10 at 3rd. | ✅ |
| INF-12e | "If your innovation is a minion, it can take this action rather than you" | reach:minion · economy:minion-actions | The construct Dependent's sheet offers the use, spending one of its Commanded actions, measured from its space | module: `minionUse` on the table entry — the construct gets a copy of its owner's Searing Restoration | Cloud, world pf: Commanded with 3 actions, the construct used Searing Restoration on the adjacent weapon inventor (10 → 30 HP), spending 1 (3 → 2). | ✅ |
| INF-12f | "because it's not a living creature, it can't use the ability on itself" | reach:filtered | The construct's use refuses itself as the target | nothing | Cloud, world pf: the construct's Searing Restoration aimed at itself was refused "can't target a creature that is construct", and spent none of its actions (3 stayed 3). Control: aimed at the adjacent ally, it healed. | ✅ |

### INF-13 Wukong Extension

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-13a | "Access Tian Xia origin or worshipper of Sun Wukong" | — | Nothing to automate: access, a build-time fact | nothing |  | — |
| INF-13b | "After an unstable action is used on an innovation, using another one is dangerous." | check:flat-check · effect:backlash | An unstable use: refused in Lockout or without the weapon innovation wielded; the flat check rolls by itself after the Strike resolves | module: nothing of its own — the feat carries pf2e's unstable trait, so the innovation's `traitRequires`, the Lockout and the unstable check (INV-24) apply | Cloud, world pf, 7th-level weapon inventor: a use posted its card and then "Unstable check — critical failure against DC 15" (3), the Lockout and 3 damage; the next use was refused "Innovation: Unstable lockout forbids it". With the warhammer innovation worn and not wielded it was refused "Warhammer must be worn or wielded". Control: an 18 passed the check and left no Lockout. | ✅ |
| INF-13c | "Make a melee Strike with your weapon innovation; your reach for that Strike is 30 feet." | effect:strikes-made · effect:range | The use arms the next melee Strike with the weapon innovation with 30-foot reach, for that Strike only | nothing | Cloud, world pf: nothing is armed. pf2e reads a Strike's reach from the weapon's own `reach-<n>` trait (`getReach`), and `reach-30` is an NPC attack trait: an `AdjustStrike` adding it to the innovation was refused and `getReach` stayed 5 (control: the same probe on the fist, 5). **Gap:** no 30-foot reach reaches flanking or anything that reads reach; neither pf2e nor this module refuses a Strike out of reach, so the Strike itself is not stopped. | ⚠️ |

### INF-14 Advanced Construct Companion

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-14a | "It becomes an advanced construct companion." | effect:companion | Taking the feat moves the construct Dependent to advanced tier, with INV-27's adjustments | nothing — pf2e has no construct companion | Cloud, world pf, 15th-level construct inventor: taking Advanced Construct Companion moved the Dependent prototype → advanced with INV-27's adjustments (Str/Dex/Con/Wis +1, two dice, expert Perception and saves). | ✅ |
| INF-14b | "During an encounter, even if you don't use the Command a Construct action, your construct companion can still use 1 action on your turn that round to Stride or Strike." | economy:minion-actions · economy:granted-action | Uncommanded in an encounter, the Dependent has 1 action on the inventor's turn, for Stride or Strike only | module: the construct's Strike gate lets an advanced-or-better construct make one un-Commanded Strike a turn | Cloud, world pf: the incredible construct, never Commanded this turn, made one Strike; a second was refused. Control: a prototype construct's un-Commanded Strike was refused (INV-25c). | ✅ |

### INF-15 Diving Armor

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-15a | "While wearing your armor innovation, you can breathe underwater" | effect:breathing | Wearing the armor innovation, the inventor breathes underwater; not wearing it, not | nothing | Cloud, world pf: the swim Speed comes and goes with the worn innovation (INF-15b). **Gap:** pf2e has no breathing to grant — nothing marks the inventor able to breathe underwater. | ⚠️ |
| INF-15b | "gain a swim Speed equal to your land Speed" | effect:speed | A swim Speed equal to land while the armor innovation is worn | pf2e: a `BaseSpeed` swim = land, predicated on `armor:id:{innovation}` | Cloud, world pf, 15th-level armor inventor: wearing the Power Suit, land 20 and swim 20. Control: the suit taken off, land 25 and no swim Speed. | ✅ |

### INF-16 Dual-Form Weapon

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-16a | "When you select this feat, choose a level 0 weapon. It must be either a common weapon or another to which you have access." | check:caster-choice · effect:weapon-profile | A choice of a level-0 weapon base, recorded as the innovation's second configuration | nothing |  | ☐ |
| INF-16b | "Select a new set of weapon modifications for this new configuration." | effect:feature-granted | A separate set of modifications chosen for the second configuration, active only in it | nothing |  | ☐ |
| INF-16c | "You can spend two Interact actions to switch your weapon innovation between the two configurations." | economy:granted-action · effect:weapon-profile | Two granted Interact actions switch the weapon's statistics and modifications to the other configuration | nothing |  | ☐ |
| INF-16d | "if you've provided the first and not the second, the weapon is non-functional as it is stranded between states" | effect:forbid | After one Interact and before the second, Strikes with the innovation are refused | nothing |  | ☐ |
| INF-16e | "Your weapon's Bulk is always the greater Bulk of the two configurations" | effect:item-changed | The innovation's Bulk is the greater of the two in either configuration | nothing |  | ☐ |
| INF-16f | "Any runes on your weapon innovation affect the second weapon configuration as long as it would normally qualify for them." | effect:weapon-runes | The runes carry across the switch, dropping any the second weapon cannot take | nothing |  | ☐ |

### INF-17 Duo Dragon Kick

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-17a | "Your construct innovation is adjacent to you." | economy:requires | Refused unless the construct Dependent is adjacent | nothing — pf2e has no construct companion |  | ☐ |
| INF-17b | "You Command your construct companion to fight alongside you, after which you both Leap in the same direction" | economy:minion-actions · effect:self-move | The use counts as the turn's Command, then moves both tokens the same Leap in one chosen direction | nothing |  | ☐ |
| INF-17c | "making an unarmed Strike at the start or end of the Leap; this uses your companion's actions for the turn" | effect:strikes-made | Each arms one unarmed Strike, at the start or end of the Leap; the Dependent has no actions left this turn | nothing |  | ☐ |
| INF-17d | "If the Strikes both hit the same creature, combine their damage for the purposes of resistances and weaknesses." | effect:damage-combined | Both hitting one target → their damage applied as one instance against its resistances and weaknesses | nothing |  | ☐ |
| INF-17e | "Add the unstable trait to Duo Dragon Kick." | check:caster-choice · check:flat-check | Stable or unstable chosen at use, for this use only; unstable is refused in Lockout, and the flat check follows the Strikes — failure → Lockout, critical failure → its damage, to the construct | partial: pf2e's shared, sticky toggle `unstable-state` adds the trait; the check is only the Note's link |  | ☐ |
| INF-17f | "Increase the distance of your Leaps by 10 feet if horizontal or 5 feet if vertical." | effect:self-move | Unstable: both Leaps +10 feet horizontal or +5 vertical | nothing |  | ☐ |

### INF-18 Gadget Specialist

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-18a | "You gain the formulas for three common or uncommon gadgets." | effect:feature-granted · check:caster-choice | Taking the feat asks for three common or uncommon gadget formulas and adds them to the formula book | module: `grantsFormulas` (`vanilla/formula-grant.mjs`, `content/vanilla/gadget-specialist.json`) — asked when the feat arrives, written to the formula book, remembered on the feat | Cloud, world pf, ZZ Inv — Weapon L7 (master Crafting): taking the feat asked "choose 6 formula(s)" (3, and the master's 3) from 79 gadgets — the 5 rare ones left out; 7 ticked, 6 learned and remembered. Below master the same spec owes 3 (`formulasOwed`, unit-tested). Control: before the feat the formula book was empty and nothing was asked. | ✅ |
| INF-18b | "Each day during your daily preparations, you can create two temporary gadgets from your formula book." | when:preparations · effect:item-granted | Two gadget slots at daily preparations, filled from known gadget formulas | pf2e: CraftingAbility `gadget-specialist`, daily | Cloud, world pf: three formulas prepared into Gadget Specialist (a fourth refused — "allowed slots are full"), `performDailyCrafting` made all three. | ✅ |
| INF-18c | "Gadgets prepared in this way don't cost you any resources to Craft and don't have any sale value." | economy:cost-waived | The day's gadgets cost nothing and sell for nothing | pf2e: daily crafting is free and its items temporary | Cloud, world pf: crafted with 0 coins on hand, coins still 0; each gadget temporary with a price of 0 and an asset value of 0. | ✅ |
| INF-18d | "They are temporary items and fall apart the next time you make your daily preparations if you haven't already used them." | ending:preparations | Unused gadgets are removed at the next preparations | pf2e: daily crafting's temporary items expire at the next preparations | Cloud, world pf: Rest for the Night removed all three gadgets; the repair toolkit (not temporary) stayed; the next daily crafting made them again. | ✅ |
| INF-18e | "If you're a master in Crafting, you can create three gadgets per day, and you gain three additional common or uncommon gadget formulas." | scaling:from-proficiency | Master: three slots, and three more formulas asked for | pf2e: `max(2, rank)`; module: `grantsFormulas`' `byRank: { 3: 3 }` | Cloud, world pf: at master the slots read 3 and the first ask was for 6 formulas (3 + 3). | ✅ |
| INF-18f | "If you're legendary in Crafting, you can create four gadgets per day, and you gain another additional three common or uncommon gadget formulas, for a total of nine." | scaling:from-proficiency | Legendary: four slots, and three more formulas (nine) | pf2e: `max(2, rank)`; module: `grantsFormulas`' `byRank: { 4: 3 }`, asked when the rank rises | Cloud, world pf: Crafting raised to legendary → slots 4 and "choose 3 formula(s)", nine in the book. Control: back to master → slots 3, nothing asked, the nine kept. | ✅ |

### INF-19 Megaton Strike

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-19a | "You make a Strike, dealing an extra die of weapon damage." | effect:strikes-made · effect:weapon-dice | The 2-action use arms the next Strike with one extra weapon damage die, for that Strike only | module: `armsStrike` and `traitChoice` (`vanilla/arms-strike.mjs`, `content/vanilla/megaton-strike.json`); a rules patch removes pf2e's six toggle-driven rules | Cloud, world pf, ZZ Inv — Weapon L7 with Megaton Strike, used through an item macro: the use armed the next Strike — the innovation Warhammer read 2d8 + 2 — and its damage roll spent it: the following Strike read 1d8 + 2. Control: before the use, 1d8 + 2. | ✅ |
| INF-19b | "If you're at least 10th level, increase this to two extra dice, and if you're at least 18th level, increase it to three extra dice." | scaling:from-level | 1 die, 2 at 10th, 3 at 18th | module: `armsStrike` and `traitChoice` (`vanilla/arms-strike.mjs`, `content/vanilla/megaton-strike.json`); a rules patch removes pf2e's six toggle-driven rules | Cloud, world pf: one extra die at 7th (1d8 → 2d8); two at 15th, the 10th-level step (the warhammer innovation 1d8 → 3d8). The gap: three at 18th is not yet driven. | ⚠️ |
| INF-19c | "Armor You Strike with a melee unarmed attack or a melee weapon." | economy:requires | An armor inventor's armed Strike must be a melee unarmed attack or melee weapon | partial: pf2e's predicate takes any `item:melee` for an armor innovation | Cloud, world pf, ZZ Inv — Armor L15 with a longsword, a dagger and a shortbow held: armed by Megaton Strike (stable), its fist went 1d4 → 3d4 and the prepared longsword 1d8 → 3d8 (two extra dice at 15th). Control: the shortbow, a ranged weapon, stayed 1d6 + 6. | ✅ |
| INF-19d | "To use a melee weapon for this, you must have prepared it in advance with special contraptions when you make your daily preparations." | when:preparations · economy:requires | A choice at daily preparations names the melee weapon; any other weapon is refused | nothing | Cloud, world pf, Armor L15: its night's rest asked "which melee weapon have you prepared?" offering the longsword and the dagger (no shortbow, no fist) — the longsword recorded (`preparesWeapon`); armed, the longsword got the dice. Control: the unprepared dagger stayed 1d4 + 6 armed; unarmed attacks needed nothing prepared. | ✅ |
| INF-19e | "Construct Your minion innovation Strikes." | reach:minion · economy:minion-actions | A construct inventor's use arms the construct Dependent's next Strike | module: `armsStrike.toConstruct` (new) — the construct inventor's use arms its construct's next Strike | Cloud, world pf: the construct inventor used Megaton Strike; the construct's fist went 1d8 + 3 → 2d8 + 3 and the inventor carried no armed effect. | ✅ |
| INF-19f | "Weapon You Strike with your weapon innovation." | economy:requires | A weapon inventor's armed Strike must be with the weapon innovation | pf2e: the dice predicated on `item:id:<innovationId>` | Cloud, world pf, 15th-level weapon inventor: armed, the warhammer innovation went (1d8 + 6) → (3d8 + 6) bludgeoning. Control: its fist stayed 1d4 + 6 armed and unarmed. | ✅ |
| INF-19g | "Add the unstable trait to Megaton Strike." | check:caster-choice · check:flat-check | Stable or unstable chosen at use, for this use only; unstable is refused in Lockout, and the flat check follows the Strike — failure → Lockout, critical failure → its damage | module: `armsStrike` and `traitChoice` (`vanilla/arms-strike.mjs`, `content/vanilla/megaton-strike.json`); a rules patch removes pf2e's six toggle-driven rules | Cloud, world pf, ZZ Inv — Weapon L7 with Megaton Strike, used through an item macro: asked at use, Stable or Unstable; unstable lands the unstable check, and in a Lockout the choice is not offered (the use goes ahead stable). The gap: the check fires with the use, where the row asks for it after the Strike. | ⚠️ |
| INF-19h | "The Strike deals another extra damage die, for a total of two extra dice at 4th level, three at 10th level, and four at 18th level." | effect:weapon-dice · scaling:from-level | Unstable: one more extra die on the armed Strike only | module: `armsStrike` and `traitChoice` (`vanilla/arms-strike.mjs`, `content/vanilla/megaton-strike.json`); a rules patch removes pf2e's six toggle-driven rules | Cloud, world pf, ZZ Inv — Weapon L7 with Megaton Strike, used through an item macro: Unstable chosen: the armed Strike read 3d8 + 2 (two extra dice). Control: Stable, 2d8 + 2. | ✅ |
| INF-19i | "If your innovation is a minion, it can take this action rather than you" | reach:minion · economy:minion-actions | The construct Dependent's sheet offers the use, spending two of its Commanded actions | nothing | Cloud, world pf: Commanded (3 actions), the construct used its own copy of Megaton Strike, spending 2 (3 → 1), and its next Strike was armed (fist 1d8 → 2d8). The armed rule for a construct is its own — the innovation's id cannot be injected on a creature without one. | ✅ |

### INF-20 Clockwork Celerity

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-20a | "After an unstable action is used on an innovation, using another one is dangerous." | check:flat-check · effect:backlash | An unstable use: refused in Lockout; the flat check rolls by itself right after the use | nothing — the feat rolls nothing, so pf2e's unstable Note never fires | Cloud, world pf: Clockwork Celerity is unstable — taken, the unstable check followed it by itself; in Lockout it is refused, as Siege Celerity was (INA-12e). While unconscious it was refused "can't use Clockwork Celerity while unconscious". | ✅ |
| INF-20b | "Trigger Your turn begins." | when:turn-start | At the start of the inventor's turn the free action is offered | nothing | Cloud, world pf, in an encounter: as ZZ Inv — Weapon L7's turn began, "use Clockwork Celerity?" was offered (`offeredAt: turn-start`), once. | ✅ |
| INF-20c | "You are Quickened for this turn." | effect:condition · economy:extra-action | Quickened applied, removed at the end of this turn | nothing | Cloud, world pf: taken → quickened with its effect; the effect carries its own end at the turn's end (Siege Celerity's, driven alike, was gone then). | ✅ |
| INF-20d | "Armor You can use the extra action to Step, Stride, or use another movement action granted by your innovation (such as Swim if you have the Diving Armor feat)." | economy:extra-action | Armor: the condition names Step, Stride or an innovation's movement | nothing | Cloud, world pf: an armor inventor (a copy of Armor L15) → "the extra action Steps, Strides or uses a movement action the innovation grants". | ✅ |
| INF-20e | "Construct You can use the extra action to Command your construct innovation (or to provide 1 of the actions if you spend 2 actions to Command your construct)." | economy:extra-action · economy:minion-actions | Construct: the condition names Command | nothing | Cloud, world pf: ZZ Inv — Construct L7 → "the extra action Commands the construct (or is one of a 2-action Command's)". | ✅ |
| INF-20f | "Weapon You can use the extra action to Strike with your innovation or Reload your innovation." | economy:extra-action | Weapon: the condition names Strike or Reload with the innovation | nothing | Cloud, world pf: Weapon L7 → "the extra action Strikes with or Reloads the innovation". | ✅ |

### INF-21 Construct Shell

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-21a | "You have lesser cover from all attacks when mounted on your construct innovation, not just from attacks where the construct would be in the way." | when:mounted · effect:cover | Riding the construct Dependent, the inventor has lesser cover against every attack; dismounted, none | nothing — pf2e has no construct companion |  | ☐ |
| INF-21b | "if your construct uses an emanation while you're riding on it, such as Explode, you can choose not to be affected by the emanation" | when:mounted · check:caster-choice | An emanation from the ridden construct offers to leave its rider out of the catch | nothing |  | ☐ |

### INF-22 Megavolt

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-22a | "Creatures in a 20-foot line from your innovation take" | reach:area/line · area:from-target | A 20-foot line aimed from the innovation — the inventor's space for armor or weapon, the construct Dependent's for a construct — and everyone caught targeted | module: `areaTargeting` line from the user's space; `fromDependent` measures it from the construct when the innovation is one (the mechanism driven for Explode, INV-07) | **Ruling:** an innovation one wears or wields is where the inventor stands Cloud, world pf: a 20-foot line aimed west from the 7th-level weapon inventor's edge caught the 1st-level inventor and the dummy and not the inventor itself; a 120-foot line from the 15th-level inventor caught the three creatures along it, each targeted. Control: the dummy at 0 Hit Points was listed "already dead" and not targeted. | ✅ |
| INF-22b | "(max(3,floor(@actor.level/2)))d4[electricity]\|options:area-damage damage, with a reflex against your class DC" | effect:damage · check:basic-save · check:class-dc | Each caught creature saves from the card, basic Reflex against the class DC, and takes the damage by degree | module: an `area-damage` rider, `(max(3, floor(@origin.level / 2)))d4` electricity, basic Reflex against `dc: "class"` | Cloud, world pf: at 7th, 3d4 electricity rolled once (10), the 1st-level inventor's Reflex against class DC 20 critically failed → 20. At 15th the DC was 30. Control: a success took half (the dummy, 28 vs DC 20 → 11 of 23). | ✅ |
| INF-22c | "The electricity damage increases by 1d4 at 8th level and every 2 levels thereafter." | scaling:from-level | 3d4 at 6th, 4d4 at 8th, 5d4 at 10th… | pf2e: the inline formula `max(3, floor(level/2))d4` | Cloud, world pf: 3 dice at 7th (3d4, unstable 3d12) and 7 dice at 15th (7d12) — floor(level / 2), never below 3. | ✅ |
| INF-22d | "Add the unstable trait to Megavolt." | check:caster-choice · check:flat-check | Stable or unstable chosen at use, for this use only; unstable refused in Lockout; the flat check after the damage | module: `traitChoice` unstable — not offered in a Lockout or when the innovation is not in use; the card carries the trait, so the innovation's unstable check follows | Cloud, world pf: the 7th-level inventor was asked Stable or Unstable; unstable was followed by its own "Unstable check" (7 vs DC 15, a failure → Lockout). Controls: locked out, the next use asked nothing and aimed a 20-foot line; the 15th-level inventor with its warhammer innovation only worn was asked nothing either, and was asked once it held it. | ✅ |
| INF-22e | "The area increases to a 60-foot line and the damage increases from d4s to d12s." | reach:area/line · effect:die-step | Unstable: a 60-foot line, d12s | partial: DamageAlteration upgrades the inline dice to d12 on the sticky toggle; the area is nothing | Cloud, world pf: unstable at 7th aimed a 60- or 90-foot line and rolled 3d12 (23); stable aimed 20 feet and rolled 3d4. | ✅ |
| INF-22f | "If you have the breakthrough innovation class feature, you can choose a 60-foot or 90-foot line for the area when you use an unstable Megavolt" | area:shape-choice | With breakthrough, an unstable use offers 60 or 90 feet | module: `areaTargetingShapes` predicated on `cast:trait:with` and the innovation features; a shape predicate now sees what was chosen at use | Cloud, world pf: the 7th-level inventor (breakthrough) was offered 60-foot or 90-foot line; 90 placed an 1800-pixel (90-foot) line. Control: stable offered nothing and placed 20 feet. | ✅ |
| INF-22g | "if you also have the revolutionary innovation class feature, you can choose a 60-foot, 90-foot, or 120-foot line" | area:shape-choice | With revolutionary, 60, 90 or 120 feet | nothing | Cloud, world pf: the 15th-level inventor (revolutionary) was offered 60, 90 or 120 feet; 120 placed a 2400-pixel (120-foot) line. Control: at 7th, 120 was not offered. | ✅ |
| INF-22h | "If your innovation is a minion, it can take this action rather than you" | reach:minion · economy:minion-actions | The construct Dependent's sheet offers the use, spending two of its Commanded actions, the line from its space | nothing — pf2e has no construct companion | `minionUse` on Megavolt (`dependents/minion-use.mjs`): the construct Dependent carries its own copy. Cloud, world pf, a clone of ZZ Inv — Construct L7 given Megavolt: the construct's copy un-Commanded was refused ("only when Commanded this turn with 2 action(s) left"); after Command (2 actions) it posted and spent two of the construct's three actions (3 → 1); its area is measured from the construct (`fromDependent`). Control: with one action left, the next 2-action use was refused | ✅ |

### INF-23 Silk Bracelet

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-23a | "Access Tian Xia origin" | — | Nothing to automate: access, a build-time fact | nothing |  | — |
| INF-23b | "Make a melee Strike." | effect:strikes-made | The use arms the next melee Strike with the bracelet's follow-up | nothing | Cloud, world pf, ZZ Inv — Weapon L7 with Silk Bracelet (`content/vanilla/silk-bracelet.json`: `armsStrike` whose `riders` ride on the armed effect): the use armed the next Strike ("Silk Bracelet: your next Strike"). Control: without the use, a hit set off no save. | ✅ |
| INF-23c | "If it hits, the target takes damage from the Strike as normal and must attempt a fortitude save against your class DC with the following effects." | check:attack-then-save · check:class-dc | A hit (or critical hit) gives the target a Fortitude save against the class DC, its degree applied by itself; a miss, none | nothing | Cloud, world pf: the armed warhammer's hit on an adjacent dummy → "Fortitude … (DC 20)" against the inventor's class DC, its degree applied by itself. Control: a miss (a natural 1) → no save. | ✅ |
| INF-23d | "Critical Success The target is unaffected." | check:save | Nothing applied | nothing | Cloud, world pf: a critical success on the save → no effect, no condition, Speed 25. | ✅ |
| INF-23e | "Success The silk imposes a –10 foot status penalty to all the target's Speeds for 1 round." | effect:speed · ending:duration | −10 status to all Speeds for 1 round | partial: Effect: Silk Bracelet (−10 status `all-speeds`, 1 round) — dragged by hand | Cloud, world pf: a success (the dummy given +10 Fortitude) → pf2e's Effect: Silk Bracelet, land Speed 25 → 15, no poison. | ✅ |
| INF-23f | "Failure As success, and the target takes an additional (floor(@actor.level/6))d4[persistent,poison] damage." | effect:persistent | Failure: the Speed penalty and the persistent poison | partial: an inline link, applied by hand | Cloud, world pf: a failure → Effect: Silk Bracelet (Speed 15) and persistent 1d4 poison at 7th. | ✅ |
| INF-23g | "The poison damage increases to 2d4 at 12th level and 3d4 at 18th level." | scaling:from-level | 1d4, 2d4 at 12th, 3d4 at 18th | pf2e: the inline formula `floor(level/6)d4` | Cloud, world pf: Silk Bracelet enriched on copies of ZZ Inv — Weapon L15 at 11th, 12th, 17th and 18th → persistent poison 1d4, 2d4, 2d4, 3d4. | ✅ |
| INF-23h | "Critical Failure As failure, and the target is Immobilized until the end of their next turn." | effect:condition · ending:next-turn | Critical failure: all of failure, and immobilized until the end of the target's next turn | nothing | Cloud, world pf: a critical failure → the Speed penalty, the persistent poison, and immobilized until the end of the target's next turn. | ✅ |
| INF-23i | "If your innovation is a minion, it can take this action rather than you" | reach:minion · economy:minion-actions | The construct Dependent's sheet offers the use, arming its own next Strike | nothing — pf2e has no construct companion | `minionUse` on Silk Bracelet: the construct's copy, used after a Command, put "Silk Bracelet: your next Strike" on the construct itself and nothing on the inventor. Control: un-Commanded, refused | ✅ |

### INF-24 Visual Fidelity

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-24a | "You gain darkvision and low-light vision" | effect:sense | The inventor has darkvision and low-light vision | module: a rules patch (`content/vanilla/visual-fidelity.json`) adds Sense darkvision and low-light-vision — pf2e ships the feat with no rules | Cloud, world pf: the 7th-level inventor's senses read [] before the feat and darkvision, low-light vision, see-invisibility after it. Control: the same fixture without the feat had none. | ✅ |
| INF-24b | "you can see Invisible creatures and objects as translucent shapes, though these shapes are indistinct enough to be Concealed to you" | effect:reveal | An invisible creature is perceived by the inventor and concealed to it, not undetected | module: the rules patch adds pf2e's see-invisibility sense | Cloud, world pf: see-invisibility is among the senses, so pf2e treats an invisible creature as seen. **Gap:** pf2e's sense makes it plainly visible, not Concealed — nothing yet applies the DC 5 flat check the text asks for. | ⚠️ |
| INF-24c | "If an effect would give you the Blinded condition, the effect must attempt a counteract check against your class DC, with your counteract rank equaling half your level, rounded up." | when:condition-received · check:counteract · check:class-dc | Before blinded lands on the inventor (the condition gate), the source rolls a counteract check against the class DC at rank ⌈level/2⌉ | module: `conditionCounteract` (`vanilla/condition-counteract.mjs`), a condition-gate stage: the effect rolls d20 + its counteract modifier against the holder's class DC, at half the holder's level rounded up; the rider engine asks the gate for timed conditions too | **Ruling:** the source's counteract modifier is its own DC − 10 (a spell's spell DC, an ability's DC), its rank its spell rank or half its creature's level rounded up Cloud, world pf: a rank-3 Blindness (+10) against the 7th-level inventor (class DC 20, rank 4) rolled its counteract each time the save let blinded through — "counteracts against DC 20, rank 4". Blinded set by hand asked the user for the modifier and rank. Control: with the feat removed, the same failed save blinded the inventor with no counteract. | ✅ |
| INF-24d | "On a failed counteract check, you aren't blinded" | when:condition-received | A failed counteract → blinded never lands; a success → it lands | nothing | Cloud, world pf: counteract 15 (a failure) → not blinded, on both the timed (failed save) and untimed (natural-1 save) routes; counteract 22 (a success, rank 3 + 1 reaches 4) → Blindness: Blinded landed. By hand: +0 rank 1 (critical failure) → not blinded; +10 rank 4 (success) → blinded. | ✅ |

### INF-25 Xidao Sea Mine Drop

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-25a | "Access Tian Xia origin" | — | Nothing to automate: access, a build-time fact | nothing |  | — |
| INF-25b | "You've rigged your armor innovation with a gizmo that can safely synthesize two sea mines a day" | economy:frequency · economy:charges | Two mines a day, each stable use spending one; a stable use at zero is refused; refilled at preparations | nothing — the feat carries no frequency |  | ☐ |
| INF-25c | "You must be submerged in water to use this action, and the mines only detonate if they're underwater." | economy:requires | Refused unless the inventor is submerged; a mine out of water does not detonate | nothing | **Ruling:** nothing in Foundry says "underwater", so the use asks, and a mine Region is marked underwater when laid | ☐ |
| INF-25d | "You off-load a mine onto an unoccupied square within your reach." | effect:placed-object · area:lingering · area:clear-space | A mine Region placed on one unoccupied square within reach; an occupied or farther square refused | nothing |  | ☐ |
| INF-25e | "The mine is primed to explode when a Small or larger creature moves into its square" | when:on-entering · reach:filtered | A Small or larger creature entering the square detonates it; a Tiny one does not | nothing |  | ☐ |
| INF-25f | "or when you Interact to Activate your gizmo's remote detonation button, which explodes a single mine up to 50 feet away" | economy:granted-action | A granted Interact detonates one chosen mine within 50 feet | nothing |  | ☐ |
| INF-25g | "As a 1-minute activity, you can hide a mine." | economy:setup-time | A 1-minute activity hides a mine Region from players | nothing |  | ☐ |
| INF-25h | "Creatures can detect a hidden mine as they would any trap or hazard, using your Craft DC as the Stealth DC." | effect:gm-note | A hidden mine's Stealth DC (the inventor's Crafting DC) is whispered to the GM | nothing |  | ☐ |
| INF-25i | "If you don't Conceal the mine, its position is obvious." | area:lingering | An unhidden mine Region is visible to everyone | nothing |  | ☐ |
| INF-25j | "Any creature in a 5-foot type:emanation around the mine when it detonates takes ceil(@actor.level/2)d4[bludgeoning],1d4[piercing]\|options:area-damage damage, with a reflex against your class DC." | reach:area/emanation · effect:damage · check:basic-save · check:class-dc | Detonation catches everyone within 5 feet of the mine; each saves basic Reflex against the class DC from the card | partial: inline damage and save links — nothing detonates |  | ☐ |
| INF-25k | "The bludgeoning damage of your mines increases by 1d4 at 8th level and every 2 levels thereafter." | scaling:from-level | 3d4 at 6th, 4d4 at 8th, 5d4 at 10th… | partial: pf2e bug: the inline `ceil(level/2)` gains each die at the odd level before (4d4 at 7th) — the module's roll uses `floor(level/2)` |  | ☐ |
| INF-25l | "Any mines that haven't detonated when you make your daily preparations become inert and harmless." | ending:preparations | The inventor's mine Regions are removed at preparations | nothing |  | ☐ |
| INF-25m | "Add the unstable trait to Xidao Sea Mine Drop." | check:caster-choice · check:flat-check | Stable or unstable chosen at use, for this use only; unstable refused in Lockout; the flat check after the mines are laid | partial: pf2e's shared, sticky toggle `unstable-state`; the check never fires — the use rolls nothing | **Ruling:** an unstable use is allowed with no daily mine left ("exceeding the daily limit"), and spends one if any remain | ☐ |
| INF-25n | "You create up to 3 additional sea mines that you can immediately deploy in different unoccupied spaces up to 30 feet away." | area:several · area:clear-space | Unstable: up to three more mine Regions, each on a different unoccupied square within 30 feet | nothing |  | ☐ |

### INF-26 Gigaton Strike

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-26a | "When you succeed at your Strike while using an unstable Megaton Strike, your target must attempt a fortitude save against your class DC." | when:strike-made · check:save · check:class-dc | A hit from an unstable Megaton Strike's armed Strike gives the target a Fortitude save against the class DC; a stable one, or a miss, none | module: a `strike-resolved` rider on success or critical success, predicated on `self:effect:armed-megaton-strike-unstable` (the armed effect is slugged by `armsStrike`, with the trait when chosen), a Fortitude `save` against `dc: "class"` | **Ruling:** "succeed" includes a critical hit Cloud, world pf, 15th-level weapon inventor: an unstable Megaton Strike's hit (26) and critical hits (36) each made the dummy roll Fortitude against class DC 30. Controls: a stable Megaton Strike's critical hit forced no save; an unstable one that missed (22 vs AC 20 on a natural 1) forced none. | ✅ |
| INF-26b | "Critical Success The creature is unaffected." | check:save | Nothing applied | nothing | Cloud, world pf: a critical success (34 vs DC 30) left the dummy where it stood. | ✅ |
| INF-26c | "Success The creature is pushed back 5 feet." | effect:forced-move/push | Pushed 5 feet directly away | module: `teleport` 5/10/20 feet away, stopping at walls — the push Hydraulic Push uses | Cloud, world pf: a success (30 vs DC 30) pushed the dummy 5 feet directly away, (2600, 1500) → (2700, 1500). | ✅ |
| INF-26d | "Failure The creature is pushed back 10 feet." | effect:forced-move/push | Pushed 10 feet | nothing | Cloud, world pf: a failure (24) pushed it 10 feet, (2600, 1500) → (2800, 1500). Control: pushed diagonally, it stopped after one square and said so ("something stopped the 10-foot push"). | ✅ |
| INF-26e | "Critical Failure The creature is pushed back 20 feet." | effect:forced-move/push | Pushed 20 feet | nothing | Cloud, world pf: a critical failure (16) pushed it 20 feet, (2600, 1500) → (3000, 1500). | ✅ |
| INF-26f | "If your innovation is a minion, this benefit applies on its unstable Megaton Strikes." | reach:minion | The construct Dependent's unstable Megaton Strike pushes the same way | module: `minionCarries` on Gigaton Strike — the construct carries an effect with its owner's Gigaton riders, so its own Strikes hear them | Cloud, world pf, 7th-level construct inventor with Gigaton Strike: the construct's unstable Megaton Strike, then its fist's hit, made the dummy roll Fortitude; the failure pushed it 10 feet (1700 → 1500). Control: a stable Megaton Strike's hit forced no save and the dummy stayed. | ✅ |

### INF-27 Guardian Lion Roar

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-27a | "All creatures in a 20-foot type:line from your innovation" | reach:area/line · area:from-target | A 20-foot line aimed from the innovation (the Dependent's space for a construct), everyone caught targeted | nothing — a feat's use card bypasses area targeting | Cloud, world pf, ZZ Inv — Weapon L7 with Guardian Lion Roar (`content/vanilla/guardian-lion-roar.json`): stable → a 20-foot line from the inventor's space, aimed east, "Caught in the area 2" — the dummy 10 feet away and the creature beside it; the dummy 35 feet away was not caught. | ✅ |
| INF-27b | "take (max(2,(floor(@actor.level/2)-2)))d8[sonic]\|options:area-damage damage with a fortitude against your class DC" | effect:damage · check:basic-save · check:class-dc | Each caught creature saves basic Fortitude against the class DC from the card | partial: inline damage and save links, applied by hand | Cloud, world pf: "Guardian Lion Roar — sonic, rolled once for everyone it reaches" (2d8 at 7th), each caught creature "Fortitude … DC 20" against the class DC, basic: failure 10, critical failure double. | ✅ |
| INF-27c | "Creatures that fail this save become Off-Guard for 1 round." | effect:condition · ending:duration | A failure or critical failure → off-guard for 1 round | nothing | Cloud, world pf: the dummy that failed → off-guard for 1 round. Control: the unstable run's succeeding dummy is the only success made off-guard (27g); a stable success is not (the rider's predicate). | ✅ |
| INF-27d | "The damage from this effect increases by 1d8 at 10th level and every 2 levels thereafter." | scaling:from-level | 2d8 at 8th, 3d8 at 10th… | pf2e: the inline formula | Cloud, world pf: Guardian Lion Roar enriched at 9th, 10th and 12th → 2d8, 3d8, 4d8 sonic. | ✅ |
| INF-27e | "Add the unstable trait to Guardian Lion Roar." | check:caster-choice · check:flat-check | Stable or unstable chosen at use, for this use only; unstable refused in Lockout; the flat check after the damage | partial: pf2e's shared, sticky toggle `unstable-state`, which it withholds from a construct innovation although the construct may take the action | Cloud, world pf: the use asked "Use the unstable function?" (`traitChoice`); unstable → after the saves and damage, "Unstable check — failure against DC 15" and Lockout. In Lockout the next use asked nothing and aimed the stable 20-foot line. | ✅ |
| INF-27f | "The range of your roar increases to a 60-foot type:line." | reach:area/line | Unstable: a 60-foot line | nothing | Cloud, world pf: unstable → a 60-foot line (1200 px), catching the dummy 35 feet away too. | ✅ |
| INF-27g | "Creatures that succeed (but not critically succeed) at their save also become off-guard for 1 round." | effect:condition | Unstable: a success also → off-guard 1 round; a critical success never | nothing | Cloud, world pf: unstable, the far dummy given +10 Fortitude succeeded (by 2) and was made off-guard all the same; the failing ones too. Control: stable, the same buffed dummy 15 feet down the line succeeded and was not off-guard (`area-damage`'s nested riders now test their predicate — before the fix it was, wrongly). | ✅ |
| INF-27h | "On a critical failure when attempting the flat check for this unstable action, you take sonic damage equal to your level instead of fire damage." | check:flat-check · effect:damage-type | This use's unstable critical failure deals sonic damage equal to level, not fire | pf2e bug: the unstable critical-failure Note deals fire whatever the item — a rules patch for this item | Cloud, world pf: unstable with every die a 1 → "Unstable check — critical failure" → the inventor took "7 sonic" (its level). Control: Explode's critical failure on the same inventor → 3 acid (half level, its Variable Core type). The innovation's critical-failure damage riders are now predicated on `rider:used:slug:guardian-lion-roar`, a flat check's branch reading the pass's option snapshot. | ✅ |
| INF-27i | "If your innovation is a minion, it can take this action rather than you" | reach:minion · economy:minion-actions | The construct Dependent's sheet offers the use, its line from its own space | nothing — pf2e has no construct companion | `minionUse` on Guardian Lion Roar: the construct's copy, used after a Command, posted as the construct's own use, so its area is measured from the construct's own space. Control: un-Commanded, refused (as Megavolt's) | ✅ |

### INF-28 Incredible Construct Companion

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-28a | "Your construct companion becomes an incredible construct companion." | effect:companion | Taking the feat moves the construct Dependent to incredible tier, with INV-28's adjustments | nothing — pf2e has no construct companion | Cloud, world pf: taking Incredible Construct Companion moved the Dependent advanced → incredible with INV-28's adjustments (+2 abilities, +2 damage, magical, expert Athletics and Acrobatics). | ✅ |

### INF-29 Manifold Modifications

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-29a | "Your innovation gains an additional initial modification from the list for innovations of its type." | effect:feature-granted | A choice of one more initial modification of the innovation's type — armor, weapon or construct — granted and applied | partial: ChoiceSet + GrantItem for armor and weapon modifications; pf2e bug: no construct choices — a rules patch adds them, the choice reaching the Dependent | Armor and weapon: pf2e's own choice, which a rules patch now asks of those innovations only; the construct and the light mortar: an additional initial slot their Dependent asks (`manifold`, offering the initial tier less what is taken). Cloud, world pf: a fresh Longsword inventor with Hampering Spikes given Manifold Modifications — offered seven (no Hampering Spikes), Pacification Tools granted beside it; an armor inventor — pf2e's five armor modifications; a clone of ZZ Inv — Construct L7 — no pf2e prompt, and its construct asked its additional initial modification from six (Accelerated Mobility kept). Control: the construct inventor with the patch switched off — pf2e's prompt opened with no choices at all | ✅ |

### INF-30 Overdrive Ally

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-30a | "You are currently in overdrive." | economy:requires | Refused unless the inventor is in Overdrive (a success or critical success; never after a failure) | module: `requires.casterPredicate` (new) on `self:effect:overdrive-success` or `-critical-success` | Cloud, world pf: out of Overdrive, refused ("its requirement isn't met") and nothing posted. Control: after a critical Overdrive, it went ahead. | ✅ |
| INF-30b | "Choose an ally within 30 feet." | reach:single · reach:allies | One ally within 30 feet targeted; an enemy or a farther ally refused | module: `requires.targetAlly` (new) and `targetWithin: 30` | Cloud, world pf: the dummy (an enemy) targeted → refused "needs an ally targeted"; the 1st-level fixture 10 feet away → used. (The range half is `targetWithin`, driven on the Tangibility Resonator.) | ✅ |
| INF-30c | "Until the end of their next turn, that ally's Strikes deal additional damage equal to half your Intelligence modifier, or your full Intelligence modifier if you were in critical overdrive." | effect:strike-damage · ending:next-turn | The ally's Strikes deal +½ Int (+Int in critical Overdrive) until the end of its next turn, applied by itself | pf2e's *Effect: Overdrive Ally*, its value baked from the inventor's `flags.system.inventor.overdriveAlly.damage` (`origin.path:`, new), timed to the ally's next turn end | Cloud, world pf: after a critical Overdrive (Intelligence 1), the ally's Strike went 1d4 → 1d4 + 1, the effect lasting 1 round to the end of its turn. (A first try read +0: timing the effect on the ally's turn had dropped its origin; the value is now written in.) | ✅ |
| INF-30d | "The ally doesn't gain the increased damage from expert, master, or legendary overdrive." | effect:strike-damage | Only the Intelligence amount, whatever the inventor's Crafting | pf2e: only Intelligence is read | Cloud, world pf: the 7th-level inventor (Expert and Master Overdrive) gave the ally +1, its Intelligence alone — not the +2 its own Overdrive adds. | ✅ |

### INF-31 Ubiquitous Gadgets

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-31a | "Increase the number of temporary gadgets you can create each day by 2." | effect:resource-max | Two more Gadget Specialist slots at preparations | pf2e: ActiveEffectLike +2 on `gadgetSpecialist.maxSlots` | Cloud, world pf: Weapon L7's slots 3 → 5 with Ubiquitous Gadgets. Control: without it, 3. | ✅ |
| INF-31b | "You can select this feat a second time if you are 14th level or higher." | — | A second copy is allowed from 14th, and adds two more slots | module: `takenAgainAt: 14` (`vanilla/taken-again.mjs`) | Cloud, world pf: a second copy for the level-7 inventor → "can be taken a second time only at 14th level or higher", one copy, 5 slots. Control: Weapon L15 (legendary) took both → 4 + 2 + 2 = 8 slots. | ✅ |

### INF-32 Distracting Explosion

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-32a | "Trigger A creature within your reach uses a concentrate action." | when:holder-acts · economy:reaction | When another creature in reach uses an action with the concentrate trait, the inventor is offered the reaction | nothing — new ground: a trigger on another creature's action | **Ruling:** tagged `when:holder-acts`, the nearest value; another creature's action is new ground the closed list has no value for | ☐ |
| INF-32b | "Make a melee Strike against the triggering creature with a weapon or unarmed attack that is benefiting from your offensive boost." | effect:strikes-made · economy:requires | One melee Strike at the triggering creature, refused unless with an attack the offensive boost applies to | nothing |  | ☐ |
| INF-32c | "This Strike doesn't count toward your multiple attack penalty, and your multiple attack penalty doesn't apply to this Strike." | economy:attack-penalty | The Strike rolls at no MAP and adds none | nothing |  | ☐ |
| INF-32d | "Add the unstable trait to Distracting Explosion." | check:caster-choice · check:flat-check | Stable or unstable chosen when the reaction is taken; unstable refused in Lockout; the flat check after the Strike resolves | partial: pf2e's shared, sticky toggle `unstable-state`; the check is the Note's link on the attack roll |  | ☐ |
| INF-32e | "If the attack hits, you disrupt the triggering concentrate action." | effect:disrupt | Unstable and a hit: the triggering action is disrupted | nothing |  | ☐ |
| INF-32f | "If your innovation is a minion, it can take this reaction instead of you, even though minions can't normally take reactions or act when it's not their turn." | reach:minion · economy:reaction | The construct Dependent may take the reaction, striking from its own reach | nothing — pf2e has no construct companion |  | ☐ |
| INF-32g | "It uses your reaction for the turn to do so." | economy:reaction | The construct's use spends the inventor's reaction | nothing |  | ☐ |

### INF-33 Electrify Armor

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-33a | "You are wearing your armor innovation." | economy:requires | Refused unless the armor innovation is worn | module: `requires.innovationWorn` (new) — the armor pf2e records as the innovation, equipped | Cloud, world pf, 15th-level armor inventor: with the Power Suit taken off, refused "needs your armor innovation worn" and nothing posted. Control: worn, it went ahead. | ✅ |
| INF-33b | "For 1 round, any creature that touches you, or that hits you with a melee unarmed attack or a non-reach melee weapon attack, takes 1d4[electricity]\|overrideTraits damage." | when:strike-received · reach:attacker · effect:damage · ending:duration | For 1 round, a melee unarmed or non-reach melee weapon hit on the inventor deals the electricity damage to the attacker by itself; a reach or ranged hit does not | module: a self effect carrying `strike-received` riders on a hit by a melee unarmed attack or a melee weapon without reach, damaging the attacker | **Ruling:** "touches you" is a hit as above, or a Grapple, Shove, Trip or Disarm attempted against the inventor Cloud, world pf: the dummy's fist missed — nothing; it hit — the dummy took 8 (2d4 electricity, revolutionary). Control: the miss. **Ruling:** "any creature that touches you" is the table's — only attacks are automated. | ✅ |
| INF-33c | "The effect ends if you cease wearing your armor innovation." | ending:item-unequipped | Taking the armor innovation off ends it | module: `whileEquipped: "innovation"` on the effect (`riders/while-equipped.mjs`, new) — the active GM ends it when that item stops being equipped | Cloud, world pf: taking the Power Suit off ended Electrify Armor at once. Control: worn, the effect stood through the dummy's two Strikes. | ✅ |
| INF-33d | "If you have the revolutionary innovation class feature, the damage increases to 2d4." | scaling:from-level | 2d4 with revolutionary innovation | pf2e: DamageAlteration +1 die on the inline damage | Cloud, world pf: at 15th (revolutionary) the retaliation rolled 2d4. **Gap:** no armor fixture below 15th, so the 1d4 without revolutionary innovation is not yet driven. | ⚠️ |
| INF-33e | "Add the unstable trait to Electrify Armor." | check:caster-choice · check:flat-check | Stable or unstable chosen at use, for this use only; unstable refused in Lockout; the flat check right after the use | module: `traitChoice` unstable at use | Cloud, world pf: asked Stable or Unstable; the stable use was followed by no unstable check, the unstable one by "Unstable check — success against DC 13". | ✅ |
| INF-33f | "The effects last for 1 minute instead of 1 round, and the damage dice increase from d4s to d12s." | ending:duration · effect:die-step | Unstable: 1 minute, d12s | partial: DamageAlteration upgrades to d12 on the sticky toggle; no duration exists to lengthen | Cloud, world pf: unstable lasted 1 minute and the dummy's hit cost it 24 (2d12 electricity). Control: stable, 1 round and 2d4. | ✅ |

### INF-34 Geobukseon Retaliation

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-34a | "Access Tian Xia origin" | — | Nothing to automate: access, a build-time fact | nothing |  | — |
| INF-34b | "Trigger You would take damage." | when:damage-taken · economy:reaction | The damage bus's before stage offers the reaction before the damage lands, so its AC bonus and resistance count against the triggering damage | nothing — the reaction can only be used after the damage | Cloud, world pf, Armor L15: 30 slashing asked "Use Geobukseon Retaliation?" before it landed; taken, the effect was on before the damage and its resistance 2 counted — 28 lost. Control: declined → 30 lost and no effect. | ✅ |
| INF-34c | "After an unstable action is used on an innovation, using another one is dangerous." | check:flat-check · effect:backlash | An unstable use: refused in Lockout or without the armor innovation worn; the flat check after the emanation's damage | partial: pf2e's unstable Note on the inline damage roll links the check — rolled by hand, no Lockout | Cloud, world pf, Armor L15: taken, the use posted after the damage with its unstable trait and the Unstable check rolled after the emanation; a critical failure gave Unstable lockout. Controls: in lockout the next 30 slashing offered nothing (30 lost); the backlash damage of that critical failure, which once drew a second offer, no longer does (a trait the item carries is checked for a lockout). Without the armor worn: the same `inUse` refusal as INF-52b's control. | ✅ |
| INF-34d | "giving you a +4 circumstance bonus to AC and resistance 2 to bludgeoning, piercing, and slashing damage until the end of your next turn" | effect:bonus · effect:resistance · ending:next-turn | +4 circumstance AC and resistance 2 physical, applied by itself, until the end of the inventor's next turn | partial: selfEffect Effect: Geobukseon Retaliation (+4 AC, physical 2, 1 round to turn end) — from the card, after the triggering damage has landed | Cloud, world pf, Armor L15: taken → Effect: Geobukseon Retaliation (pf2e's own, until the end of the next turn) on before the damage: AC 34 → 38, and 30 slashing → 28. Control: declined → AC 34, 30 lost. | ✅ |
| INF-34e | "dealing 3d4[piercing],2[persistent,fire]\|options:area-damage damage (reflex save against your class DC) to all creatures in a 5-foot type:emanation" | reach:area/emanation · effect:damage · effect:persistent · check:basic-save · check:class-dc | A 5-foot emanation around the inventor catches everyone; each saves Reflex against the class DC from the card | partial: inline damage and save links, applied by hand | Cloud, world pf: the posted use aimed a 5-foot emanation from the inventor ("Target and cast"), caught the two adjacent creatures, rolled 3d4 piercing once, each saving Reflex against DC 30 (class DC), basic: quincy failure → 3 and persistent 2 fire; the Ghoul Soldier critical failure → 6 (twice 3) and persistent 4 fire; an earlier roll, critical failure → 16 (twice 8). Control: declined → nobody around was touched. | ✅ |

### INF-35 Helpful Tinkering

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-35a | "Frequency once per 10 minutes" | economy:frequency | Once per 10 minutes, refused at zero, refilled by world time | pf2e: `frequency` 1 per `PT10M`, counted on the use button; this module refuses at zero and refills | Cloud, world pf, ZZ Inv — Weapon L15 through an item macro: the first use posted and spent the frequency (1 → 0); the second → "Helpful Tinkering: no uses left (1 per 10 minutes)", no card; 595 s of world time later still 0, 605 s → 1. | ✅ |
| INF-35b | "Choose an ally in your reach and one of their weapons." | reach:single · reach:allies · reach:weapon | One ally in reach targeted, one of its weapons chosen at use | nothing | Cloud, world pf, a ZZ Inv — Weapon L15 token beside Weapon L1: targeting L1 (5 ft), the use went through and pf2e's own prompt asked for one of L1's weapons (its Warhammer chosen, `helpfulTinkeringWeapon`). Control: targeting ZZ Ally 55 ft away → "needs one creature within 5 feet targeted" (`targetWithin: "reach"`), no card. | ✅ |
| INF-35c | "Attempt a crafting check against a high DC for your level." | check:skill | Crafting against the high DC for the inventor's level, rolled at use, degree applied | nothing | Cloud, world pf: the use rolled "Helpful Tinkering DC 36" — Crafting (+24) against level 15's DC 34 + 2 (`dcAdjustment`) — and its degree chose the riders: a success gave the effect, a critical failure (a natural 1) the damage. | ✅ |
| INF-35d | "Success For 1 minute, the chosen ally's Strikes with the chosen weapon gain the same offensive boost your innovation has." | effect:strike-damage · ending:duration | For 1 minute the chosen weapon's Strikes deal the innovation's current offensive boost, its type and dice | partial: Effect: Helpful Tinkering — 1d6 of the boost's type on a weapon chosen again on the ally's sheet, dragged by hand | Cloud, world pf: on a success Weapon L1 got Effect: Helpful Tinkering (Warhammer), 1 minute, and that Strike's damage read 1d8 bludgeoning + 1d6 fire — Weapon L15's boost (Ignition) in its type. Control: Weapon L1's Warhammer without it: 1d8 bludgeoning. | ✅ |
| INF-35e | "Critical Failure Your ally takes damage of the type and amount that your offensive boost normally deals on a successful Strike." | effect:damage | The ally takes the boost's damage | nothing | Cloud, world pf: a critical failure rolled "1d6 fire" at Weapon L1 and applied it (1 lost), with no effect given. Control: the success gave the effect and no damage. (Fire is both Weapon L15's boost and the fallback type, so the type's source is pf2e's `flags.system.inventor.offensiveBoost`, read as for the Unstable backlash.) | ✅ |

### INF-36 Lock On

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-36a | "When you Lock On, designate an enemy you can see." | reach:single · reach:enemies | One seen enemy targeted and marked | partial: Effect: Lock On carries a TokenMark — dragged by hand | Table key `locksOn` on Lock On (`dependents/lock-on.mjs`): the use needs exactly one targeted enemy and records it. Cloud, world pf, ZZ Inv — Construct L7 given Lock On, the Ghoul Soldier targeted: used through its item macro — the Ghoul recorded. Control: with nothing targeted, refused ("target one enemy you can see"), nothing posted or recorded | ✅ |
| INF-36b | "If your next action is to Command your construct, the construct gains a +2 circumstance bonus to attack rolls against the designated enemy until the end of the turn." | when:next-action · effect:bonus · ending:duration | The bonus reaches the construct Dependent's attacks on the marked enemy only if the inventor's next action is Command, and ends with the turn | partial: Effect: Lock On's FlatModifier on `target:mark:lock-on` — no next-action check, and it lasts to the next turn's start | If the very next use is Command a Construct, the construct gets an effect marking that enemy (TokenMark) with +2 circumstance to attack rolls against it, ending with the inventor's turn. Cloud, world pf: Lock On then Command — the construct's Projectile Launcher Strike at the Ghoul carried Lock On +2, at another creature nothing; in a combat the effect was gone once the inventor's turn ended. Control: Lock On, then Overdrive, then Command — no effect | ✅ |
| INF-36c | "If you use 2 actions for the Command, the bonus is instead a +3 circumstance bonus, or a +4 circumstance bonus if you're legendary in Crafting." | scaling:from-proficiency · economy:minion-actions | A 2-action Command → +3, or +4 at legendary Crafting | partial: the effect's ChoiceSet, picked by hand | Lock On then a 2-action Command — Lock On (+3); +4 at legendary Crafting (unit-tested). Control: a 1-action Command — +2 | ✅ |

### INF-37 Boost Modulation

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-37a | "Choose two additional offensive boosts." | check:caster-choice | Two more offensive boosts chosen when the feat is taken | pf2e: two ChoiceSets excluding the class's boost | Cloud, world pf: Boost Modulation taken on a copy of Weapon L15 (offensive boost fire) — pf2e's first prompt offered the six other boosts, not fire; after Chill, the second offered five, neither fire nor cold; Jolt chosen. The copy's options read offensive-boost:fire, :cold and :electricity. | ✅ |
| INF-37b | "You can use an Interact action to change the offensive boost currently affecting your weapon, choosing between the one you chose for the class feature and the two you chose for this modification." | economy:granted-action · effect:damage-type | A granted Interact switches the active boost among the three | partial: a sheet suboption on the roll option `boost-modulation` — free, instant, no action spent | Cloud, world pf, ZZ Inv — Weapon L15 (Ignition) taking Boost Modulation (Chill, Jolt): the feat came in still on fire (`initial`), and granted "Modulate Boost" (1 action, manipulate); used, it asked "Chill / Ignition / Jolt" → Chill, and the innovation's Strike read 1d6 cold instead of 1d6 fire. Control: pf2e's own sheet toggle to Jolt was refused ("change it with the Modulate Boost action") and the boost stayed cold. | ✅ |
| INF-37c | "If your weapon has the modular trait, you can swap the offensive boost as part of the Interact action you take to use that trait." | economy:action-cost | With a modular weapon, the modular switch's Interact may also switch the boost, for no further action | nothing | Cloud, world pf, Weapon L15 with the modular trait put on its innovation: switching the modular configuration to piercing asked the same question at once, with no action of its own → Jolt, Strike 1d6 electricity. Control: the sheet toggle with no modular switch was refused (INF-37b). | ✅ |

### INF-38 Celestial Cacophony

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-38a | "Access Tian Xia origin" | — | Nothing to automate: access, a build-time fact | nothing |  | — |
| INF-38b | "All creatures in a 15-foot type:cone extending from your innovation" | reach:area/cone | A 15-foot cone aimed from the inventor, everyone caught targeted | nothing — a feat's use card bypasses area targeting | Cloud, world pf, ZZ Inv — Weapon L7 with Celestial Cacophony (`content/vanilla/celestial-cacophony.json`): stable → a 15-foot cone from the inventor's space (radius 300 px), aimed east: the dummy 10 feet away caught, the one 25 feet away not. | ✅ |
| INF-38c | "take (max(3,(floor(@actor.level / 2) - 3)))d4[fire],(max(3,(floor(@actor.level / 2) - 3)))d4[sonic]\|options:area-damage damage with a fortitude save against your class DC" | effect:damage · check:basic-save · check:class-dc | Each caught creature saves basic Fortitude against the class DC from the card | partial: inline damage and save links, applied by hand | Cloud, world pf: "3d4 fire" and "3d4 sonic" rolled once (7th level), each caught creature saving Fortitude against the class DC (DC 20), basic. | ✅ |
| INF-38d | "both the fire and sonic damage increase by 1d4 at 14th level and every 2 levels thereafter" | scaling:from-level | 3d4 + 3d4 at 12th, 4d4 + 4d4 at 14th… | pf2e: the inline formula | Cloud, world pf: Celestial Cacophony enriched at 13th, 14th and 16th → 3d4, 4d4, 5d4 each of fire and sonic. | ✅ |
| INF-38e | "The area affected by the cone becomes difficult terrain until the start of your next turn." | area:lingering · effect:terrain · ending:next-turn | The cone stays as a difficult-terrain Region until the start of the inventor's next turn | nothing | Cloud, world pf, in an encounter: the cone stayed as a difficult-terrain Region — a 40-foot path through it cost 55, the same path beside it 40; it stood through the other creature's turn and was gone at the start of the inventor's next. | ✅ |
| INF-38f | "Creatures moving through this area must succeed at a reflex save against your class DC or take 2d4[persistent,fire] damage." | when:on-moving · check:save · effect:persistent | Each move in the Region → a Reflex save against the class DC; a failure → 2d4 persistent fire | nothing | Cloud, world pf: a creature moving into the cone → "Reflex … (DC 20)"; a failure → persistent 2d4 fire. Control: a creature outside rolled nothing. | ✅ |
| INF-38g | "Add the unstable trait to Celestial Cacophony." | check:caster-choice · check:flat-check | Stable or unstable chosen at use, for this use only; unstable refused in Lockout or without the weapon innovation wielded; the flat check after the damage | partial: pf2e's shared, sticky toggle `unstable-state`; the check is the Note's link on the inline damage | Cloud, world pf: the use asked "Use the unstable function?"; unstable → "Unstable check — failure against DC 15" after the damage. | ✅ |
| INF-38h | "The area increases to a 30-foot type:cone, and all damage dice increase from d4s to d8s." | reach:area/cone · effect:die-step | Unstable: a 30-foot cone, d8s — the terrain's persistent 2d4 too | partial: DamageAlteration upgrades the inline dice to d8 on the sticky toggle; the area is nothing | Cloud, world pf: unstable → a 30-foot cone (radius 600 px) catching the dummy 25 feet away, and "3d8 fire", "3d8 sonic". Control: stable, 3d4 each and only the near dummy. | ✅ |

### INF-39 Contingency Gadgets

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-39a | "you can choose to leave one of them as a contingency gadget that you keep ready for just this situation, rather than declaring which gadget you're making" | effect:deferred-item · when:preparations | One of the day's gadget slots may be left undeclared at preparations | nothing | Cloud, world pf, ZZ Inv — Weapon L7 (master Crafting, Gadget Specialist 3 slots, 3 declared) with Contingency Gadgets: its night's rest asked "how many of today's slots do you leave as contingencies (up to 1)?" → 1: the declared gadgets trimmed to 2 and a temporary "Contingency Gadget (Gadget Specialist)" made (`contingency`); declaring a third then was refused ("1 slot(s) are left as contingencies"). Control: answered 0 → all 3 declared kept, no placeholder. | ✅ |
| INF-39b | "You can pull the contingency gadget out using an Interact action, at which point you must choose which gadget you had prepared as a contingency." | economy:granted-action · check:caster-choice | A granted Interact turns the contingency into a chosen known gadget, in hand | nothing | Cloud, world pf, Weapon L7: using the placeholder asked "Which did you prepare?" among the ability's 9 known gadget formulas; Ablative Armor Plating (Lesser) chosen → that gadget, temporary, held, and the placeholder used up. Control: with no placeholder there was nothing to pull out. | ✅ |
| INF-39c | "If you're legendary in Crafting, you can leave two contingency gadgets during your daily preparations, instead of just one." | scaling:from-proficiency | Legendary in Crafting: two | nothing | Cloud, world pf, ZZ Inv — Weapon L15 (legendary Crafting): the rest asked "up to 2", offering 0, 1 and 2; 2 → two temporary placeholders. Control: Weapon L7, master, was offered up to 1. | ✅ |

### INF-40 Deep Freeze

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-40a | "Target one creature within 60 feet." | reach:single | One target within 60 feet; a farther one refused | nothing | Cloud, world pf, `enforceRange` on: the construct's use at ZZ Victim 45 ft away went through with no question; at a fixture 160 ft away it asked "beyond 60 ft. Cast anyway?", and No posted no card and spent none of its 2 Commanded actions. With `fromDependent`, the owner's own use measures from the construct as well (85 ft from the owner, no question). | ✅ |
| INF-40b | "That creature takes cold damage equal to your level, with effects depending on its reflex save." | effect:damage · check:save · check:class-dc · scaling:from-level | The target saves Reflex from the card; cold damage equal to the level by degree | partial: inline damage and save links, applied by hand | Cloud, world pf: Weapon L7 (level 7) on ZZ WT Physical-Resistant, Reflex against DC 20 (the class DC) rolled from the card; failure → 7 cold. Control: the same use at critical failure → 14, so the number follows the degree and the level. | ✅ |
| INF-40c | "Critical Success The target is unaffected." | check:save | Nothing applied | nothing | Cloud, world pf: a critical success applied neither damage nor an effect, while the same use at success applied half and the −5 effect; in the 10-creature cone the critical successes lost nothing. | ✅ |
| INF-40d | "Success The target takes half damage and takes a –5-foot status penalty to its Speeds for 1 round." | effect:speed · ending:duration | Half damage, −5 status to all Speeds for 1 round, applied by itself | partial: Effect: Deep Freeze, dragged by hand; pf2e bug: its penalty is circumstance, the text says status — a rules patch | Cloud, world pf: success → half the level in cold and Deep Freeze −5 status to all Speeds for 1 round, applied by itself. Control: failure on the same fixture gave the −10 effect and full damage. | ✅ |
| INF-40e | "Failure The target takes full damage and takes a –10-foot status penalty to its Speeds for 1 round." | effect:speed · ending:duration | Full damage, −10 status to all Speeds for 1 round | partial: as INF-40d | Cloud, world pf: failure → 7 (the full level) and −10 status to all Speeds for 1 round (ZZ Victim, 7 at failure from the construct). Control: success halved it and gave −5. | ✅ |
| INF-40f | "Critical Failure The target takes double damage, is Slowed 1 for 1 round, and takes a –15-foot status penalty to its Speeds for 1 round." | effect:condition · effect:speed | Double damage, slowed 1 and −15 status to all Speeds, for 1 round | partial: as INF-40d; slowed only through the effect's ChoiceSet | Cloud, world pf: critical failure → 14 (double), slowed 1 and −15 status to all Speeds for 1 round. Control: failure gave no slowed and −10. | ✅ |
| INF-40g | "Add the unstable trait to Deep Freeze." | check:caster-choice · check:flat-check | Stable or unstable chosen at use, for this use only; unstable refused in Lockout; the flat check after the damage | partial: pf2e's shared, sticky toggle `unstable-state`; the check is the Note's link on the inline damage | Cloud, world pf, Weapon L7: every use asks "Stable: one target / Unstable: a cone", stored for that use only (`castChoices`, `addedTraits: [unstable]` on the card). Unstable → the Unstable check rolled after the damage ("failure against DC 15" → Unstable lockout; a critical failure did 3 to the inventor). Controls: with Unstable lockout on, no question and a stable use; with the innovation dropped, no question and a stable use (an unstable action needs the innovation in use). | ✅ |
| INF-40h | "The ability affects all creatures within a 60-foot cone instead of a single target, and it deals cold damage equal to double your level instead of equal to your level." | reach:area/cone · effect:damage | Unstable: a 60-foot cone aimed from the innovation, damage twice the level | nothing | Cloud, world pf, Weapon L7 unstable: a 60-foot cone pinned at the caster, aimed south-east, caught ten creatures, each saving on its own — D1 critical failure 28 (2 × 2 × 7), ZZ Victim failure 14, the critical successes nothing. Hand-targeted unstable at failure 14 against stable's 7 on the same fixture. Control: before a shape could carry its own `maxTargets`, the cone kept the single-target cap and caught one creature (D4). | ✅ |
| INF-40i | "If you have the revolutionary innovation class feature, you can choose a 60-foot cone or a 90-foot cone when you use an unstable Deep Freeze." | area:shape-choice | With revolutionary, 60 or 90 feet | nothing | Cloud, world pf: Weapon L15 (revolutionary innovation), unstable → "60-foot cone / 90-foot cone" offered. Control: Weapon L7, no revolutionary → one 60-foot cone, no question. | ✅ |
| INF-40j | "If your innovation is a minion, it can take this action rather than you" | reach:minion · economy:minion-actions | The construct Dependent's sheet offers the use, range and cone from its space | nothing — pf2e has no construct companion | Cloud, world pf, ZZ Inv — Construct L7: adding the owner's feat gave the construct a copy; Commanded with 2, the construct used it (speaker the construct), stable, ZZ Victim 45 ft away failed → 7, Commanded actions 2 → 0. Removing the owner's feat removed the copy. Control: at a target 160 ft from the construct, refused at the range question with actions still 2. | ✅ |

### INF-41 Gigavolt

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-41a | "When you use Megavolt, each time your line of electricity hits a solid barrier, such as a wall, it bounces off at an angle of your choice and continues until you have reached the full length of the line." | area:bounced | Megavolt's line, reaching a wall, is aimed on at a chosen angle for the length it has left | nothing |  | ☐ |
| INF-41b | "Even if a creature is in the area from multiple bounces, it takes the damage only once." | economy:once-per-target | A creature in two legs is targeted once | nothing |  | ☐ |

### INF-42 Shared Overdrive

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-42a | "The first time you use Overdrive Ally during a given Overdrive, the effect lasts for the remainder of the duration of your Overdrive, instead of just until the end of the target's next turn." | ending:with-condition | The first Overdrive Ally of each Overdrive ends when that Overdrive ends | partial: Effect: Overdrive Ally (Shared Overdrive), dragged by hand; pf2e bug: it lasts a fixed minute — a rules patch ties it to the Overdrive | Cloud, world pf, ZZ Inv — Weapon L7 with Shared Overdrive, critical Overdrive (1 minute): the first Overdrive Ally on Weapon L1 gave Effect: Overdrive Ally with no duration of its own, tied to the Overdrive (`withEffect`), and marked the Overdrive's first use on the inventor; the Overdrive deleted → that Overdrive Ally and the mark ended at once. Control: without Shared Overdrive the first Overdrive Ally lasted 1 round and nothing ended with the Overdrive. | ✅ |
| INF-42b | "Any further uses of Overdrive Ally during the same Overdrive have their normal duration, per Overdrive Ally." | ending:next-turn | Later uses in the same Overdrive get Overdrive Ally's own duration | nothing — which effect is dragged is the player's choice | Cloud, world pf, the same Overdrive: the second Overdrive Ally gave the normal effect, 1 round (until the end of the target's next turn), which outlived the Overdrive's end. Control: the first use in that Overdrive was the tied one; the mark is what tells them apart, and it ends with the Overdrive so the next Overdrive's first use is tied again. | ✅ |

### INF-43 Explosive Maneuver

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-43a | "Your last action was a successful Strike against a foe using your weapon innovation." | economy:last-action | Refused unless the inventor's previous action was a Strike with the weapon innovation that hit | nothing | Cloud, world pf, ZZ Inv — Weapon L7: used cold → refused "last action was not a Strike with Warhammer that hit" (`followsStrike`, the attack ledger's new last act). After a Warhammer Strike that hit the dummy, it went through. Controls: after a Strike that critically failed, refused again; the hit's own card is what lets it through. | ✅ |
| INF-43b | "When you use Explosive Maneuver, choose Grapple, Shove, or Trip." | check:caster-choice · check:maneuver | Grapple, Shove or Trip chosen at use | nothing | Cloud, world pf: Weapon L7's prepared Warhammer (grapple, shove, trip among its traits) asked "which maneuver? Grapple / Shove / Trip"; Shove and Trip were each rolled as chosen. | ✅ |
| INF-43c | "Your weapon innovation must have a weapon trait that matches the action you chose" | economy:requires | A maneuver the weapon has no trait for is refused | nothing | Cloud, world pf: Weapon L1's Warhammer (shove, trip — no grapple) was offered "Shove / Trip" only. Control: Weapon L7's, with grapple, offered all three. | ✅ |
| INF-43d | "You take the chosen action against the same foe as your previous successful Strike, using the same multiple attack penalty as your previous successful Strike." | check:maneuver · economy:attack-penalty · reach:single | The maneuver rolls against the Strike's target at that Strike's MAP | nothing | Cloud, world pf, Weapon L7: a hit, then a second hit at −5, then Explosive Maneuver → Shove rolled at the same dummy (the second Strike's target) with "Multiple attack penalty (the Strike's)" −5. Control: after a first hit at 0, the Trip rolled at 0. | ✅ |
| INF-43e | "You still increase your multiple attack penalty after the Grapple, Shove, or Trip, as normal." | economy:attack-penalty | The maneuver still adds to MAP | nothing | Cloud, world pf, Weapon L7 in an encounter: a hit, the Trip, then a Strike rolled as the first attack was raised to −10 (the maneuver counted as the second attack). Control: the next round, a hit and then a Strike rolled as the first attack stayed at 0. | ✅ |

### INF-44 Paragon Companion

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-44a | "Your construct companion becomes a paragon construct companion." | effect:companion | Taking the feat moves the construct Dependent to paragon tier, with INV-29's adjustments | nothing — pf2e has no construct companion | Cloud, world pf: taking Paragon Companion moved the Dependent incredible → paragon with INV-29's adjustments (three dice, +4 damage, expert attacks and defense, master saves). | ✅ |

### INF-45 Soaring Armor

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-45a | "While wearing your innovation, you gain a fly Speed equal to your land Speed." | effect:speed | A fly Speed equal to land while the armor innovation is worn; none when it is not | pf2e: a `BaseSpeed` fly = land, predicated on the worn innovation | Cloud, world pf: worn, fly 20 = land 20. Control: taken off, no fly Speed. | ✅ |

### INF-46 Unstable Redundancies

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-46a | "Trigger You would attempt the flat check for an unstable action, but you haven't rolled the flat check yet." | when:check-rolled · economy:reaction | Before the automatic unstable check rolls, the inventor is offered the free action while it is set up | module: `flat-check`'s `waivable: "unstable"` on the innovation's unstable check; the feat authors `waivesCheck: { check: "unstable" }` (`content/vanilla/unstable-redundancies.json`) | Cloud, world pf: ZZ Door Test with the feat used Explode → after the targets were confirmed, "Use Unstable Redundancies to succeed at the Unstable check without rolling?" was asked before any check rolled. Control: the next Explode, with the redundancies spent, asked nothing and rolled. | ✅ |
| INF-46b | "You automatically succeed at the triggering flat check." | check:flat-check · check:degree-shift | Taken: the check succeeds without a roll; no Lockout | module: taken, the `flat-check` runs its `onSuccess` branch without a roll and posts "the Unstable check succeeds without a roll" | Cloud, world pf: answered Yes → no Unstable check roll on the chat (the only roll was Explode's damage), no Lockout. Control: the next Explode rolled a 5 → "Unstable check — critical failure", Lockout and 5 fire damage. | ✅ |
| INF-46c | "You can't rely on your Unstable Redundancies again until you spend 10 minutes setting them back up." | economy:charges · ending:activity | Spent once; refused until a 10-minute setup | module: the feat's `waiverSpent` flag; its own use (the sheet's use button), out of an encounter, is the setup (`riders/waivers.mjs`) | Cloud, world pf: spent, the next Explode was not offered it (above). Using the feat out of an encounter → "Unstable Redundancies is set up again", flag cleared. Control: the same use inside a started encounter → "setting it up takes 10 minutes — not during an encounter", still spent. **Ruling:** the 10 minutes are the table's to pass, as Retune's. | ✅ |
| INF-46d | "If you spend 10 minutes retuning your innovation so you can use unstable actions again, you can set up your Unstable Redundancies during the same time." | ending:activity | A Retune also sets it up again | module: the end of the `unstable-lockout` effect (Retune) clears `waiverSpent` (`riders/waivers.mjs`) | Cloud, world pf: spent and locked out, "Retune the innovation (10 minutes)" ended the Lockout and set the redundancies up again (flag false, notice posted). Control: before the Retune the flag read spent. | ✅ |

### INF-47 Just the Thing!

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-47a | "Frequency once per hour" | economy:frequency | Once per hour, refused at zero, refilled by world time | pf2e: `frequency` 1 per `PT1H`, counted on the use button; this module refuses at zero and refills | Cloud, world pf, the same way: first use spent (1 → 0); the second → "Just the Thing!: no uses left (1 per hour)", no card; 3595 s later 0, 3605 s → 1. | ✅ |
| INF-47b | "You attempt a skill action that takes 1 minute or less to complete, using the same number of actions or amount of time as normal." | check:skill · check:caster-choice | The use asks for a skill action and rolls it | nothing | Cloud, world pf, ZZ Inv — Weapon L15: used from its macro, the feat's card posted (frequency 1 → 0) and asked "which skill action, rolled with Crafting?" with the 31 skill actions of a minute or less (`skillActionVia`); Demoralize chosen → pf2e's Demoralize rolled at once. Control: a use refused at zero frequency asks nothing (INF-47a). | ✅ |
| INF-47c | "Instead of the normal skill modifier associated with that skill action, you use your Crafting modifier." | check:skill-swap | That skill action rolls with Crafting | nothing | Cloud, world pf, Weapon L15: that Demoralize rolled as "Crafting Check" — Intelligence +1, Legendary +23, die 12 → 36. Control: a plain Demoralize from the same inventor rolled Intimidation, +0 (die 15 → 15). | ✅ |
| INF-47d | "describe a device you pull out and use to accomplish the skill" | — | Nothing to automate: roleplay | nothing |  | — |

### INF-48 Persistent Boost

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-48a | "When you or your construct innovation damage a foe with offensive boost, that foe also takes 1d8 persistent damage of the same damage type as the offensive boost damage." | when:damage-dealt · effect:persistent | Every boosted Strike that damages adds 1d8 persistent of the boost's type — the construct Dependent's too | pf2e's rule for weapon and armor, its armor branch patched to the worn innovation (`content/vanilla/persistent-boost.json`); module: the construct Dependent's Strikes carry 1d8 persistent of the boost type | Cloud, world pf: the armor inventor's fist dealt + 1d6 fire + 1d8 persistent fire wearing the suit, neither with it off. The 15th-level construct's fist, launcher and spike each gained + 1d8 persistent cold when its owner took the feat. Control: before the feat, the construct's fist was + 1d6 cold alone. | ✅ |

### INF-49 You Failed to Account For... This!

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-49a | "Trigger A creature you can see targets you with an attack against your AC." | when:attack-declared · economy:reaction | Before an attack against the inventor's AC is rolled, the inventor is offered the reaction (the attack-declared gate) | nothing — no gate before an attack roll | Cloud, world pf, ZZ Inv — Weapon L15 beside the Ghoul Soldier: the Ghoul's Strike asked "Ghoul Soldier attacks ZZ Inv — Weapon L15 (AC 29). Use You Failed to Account For... This!, so the attack targets DC 34 instead?" before the die was rolled (a check gate, `swapsAttackDc`). Control: with the Ghoul hidden, no question (the inventor cannot see it). | ✅ |
| INF-49b | "the attack roll for the triggering attack targets your Crafting DC instead of your AC" | check:dc-swap | Taken: that attack's degree is judged against the Crafting DC | nothing | Cloud, world pf: taken, the attack card read "Crafting DC (You Failed to Account For... This!)" 34 — Weapon L15's Crafting DC — and a 19 was a critical failure; the feat's card posted after. Control: declined, the next Strike faced AC 29 and a 29 hit. | ✅ |
| INF-49c | "Since you're using your Crafting DC instead of your AC, any penalties to your AC don't apply" | check:dc-swap | AC penalties (off-guard's −2…) do not lower that DC | nothing | Cloud, world pf: Weapon L15 off-guard → AC 27 (29 − 2); taken, the attack still faced DC 34, so the −2 never reached it. Control: the same off-guard target declining would face 27 (pf2e's own AC). | ✅ |
| INF-49d | "this doesn't remove any conditions or other effects that are causing you such penalties" | — | The conditions stay, and their other effects (precision damage against off-guard) still apply | nothing | Cloud, world pf: after the off-guard Strike was judged against DC 34, Weapon L15 was still off-guard (the swap touches the DC only); nothing removes a condition. | ✅ |
| INF-49e | "Describe a device you're attempting to use to protect yourself from the foe's attack" | — | Nothing to automate: roleplay | nothing |  | — |

### INF-50 Devastating Weaponry

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-50a | "Make a Strike with your weapon innovation against each foe within 30 feet of you." | effect:strikes-made · reach:enemies · reach:area/emanation | The use catches every foe within 30 feet and arms one Strike with the weapon innovation per foe | module: `areaTargeting` 30-foot emanation of enemies; a `strikes` rider with `strike: "innovation"` (a strike selector on pf2e's `innovationId`), one Strike per creature confirmed | Cloud, world pf, 7th-level weapon inventor: the emanation caught three foes (the dummy, the construct NPC, a Ghoul Soldier) and listed D4 as "already dead"; three warhammer Strikes followed, one at each, a hit following through to damage. Control: party creatures within 30 feet were not caught. | ✅ |
| INF-50b | "Don't increase your multiple attack penalty until after making all the attacks." | economy:attack-penalty | Every Strike of the volley rolls at the MAP the volley began with; MAP rises after the last | nothing | Cloud, world pf: all three Strikes rolled at +11, none at a multiple attack penalty. **Gap:** the volley always starts at no penalty — pf2e keeps no count of attacks made this turn, so a volley made after another attack does not begin at that penalty, and nothing raises it afterwards. | ⚠️ |
| INF-50c | "If your innovation is a melee weapon and any of the attacks are outside your reach, you Release the weapon before the Strikes, and it returns to your grasp after all of them." | effect:range | A melee innovation's volley Strikes foes beyond reach; the weapon ends back in hand | nothing | Cloud, world pf: the Ghoul Soldier 20 feet away, beyond the warhammer's 5-foot reach, was struck in the volley, and the warhammer was still held in one hand afterwards. | ✅ |
| INF-50d | "If your hands are full when the weapon returns, it falls to the ground in your space." | — | Nothing to automate: the GM's call on what is in hand | nothing |  | — |
| INF-50e | "if your weapon innovation requires one or more actions to reload between Strikes, you can't use it to make multiple attacks with Devastating Weaponry" | economy:requires | A weapon with reload 1 or more arms only one Strike | module: `reloadLimits` on the `strikes` rider: a weapon whose reload is 1 or more makes one Strike | Cloud, world pf: with the warhammer's reload set to 1 the same three-foe emanation made one Strike (at the dummy). Control: reload unset, three Strikes. | ✅ |

### INF-51 Engine of Destruction

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-51a | "You Command your innovation." | economy:minion-actions | The use counts as the turn's Command of the construct Dependent | nothing — pf2e has no construct companion |  | ☐ |
| INF-51b | "Instead of its normal actions, it Strides once, then makes a Strike against each foe within 30 feet of it with a +2 circumstance bonus to its attack rolls." | effect:self-move · effect:strikes-made · reach:enemies · effect:bonus | The Dependent Strides, then one Strike is armed per foe within 30 feet of it, each at +2 circumstance; no other actions this turn | partial: Effect: Engine of Destruction, dragged by hand; pf2e bug: its +2 covers every attack until the next turn — the volley's Strikes only — a rules patch |  | ☐ |
| INF-51c | "The multiple attack penalty doesn't increase until after the construct makes all the attacks." | economy:attack-penalty | MAP held for the volley, rising after the last | nothing |  | ☐ |

### INF-52 Negate Damage

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-52a | "Trigger You would take damage." | when:damage-taken · economy:reaction | The damage bus's before stage offers the reaction before the damage lands | nothing — the reaction can only be used after the damage | Cloud, world pf, ZZ Inv — Armor L15 (Power Suit worn): `applyDamage` of 30 asked "about to take 30 damage. Use Negate Damage?" before anything landed — the damage bus's new awaited `interrupt` stage (`wouldTakeDamage`). Control: with the Power Suit taken off, no question, 30 lost. | ✅ |
| INF-52b | "Your armor innovation activates various devices you prepared ahead of time, and you use one of them to reduce the damage you would take by 15." | effect:damage-reduced · economy:requires | Taken: that damage is 15 less; refused unless the armor innovation is worn | nothing | Cloud, world pf, Armor L15: stable, 30 damage → 15 lost (128 → 113); with 4 temporary Hit Points, 10 damage → none lost and the 4 kept, 25 → 6 lost and the temp gone (the 15 lent as temporary Hit Points, the rest given back). Controls: declined, 30 → 30 lost; the Power Suit off → not offered, 30 lost. | ✅ |
| INF-52c | "Add the unstable trait to Negate Damage and reduce the damage you would take by 50." | check:caster-choice · check:flat-check · effect:damage-reduced | Stable or unstable chosen when taken; unstable reduces by 50, refused in Lockout, the flat check after | partial: pf2e's shared, sticky toggle `unstable-state` adds the trait; nothing reduces or checks | Cloud, world pf, Armor L15: "Stable: reduce by 15 / Unstable: reduce by 50" asked as the reaction is taken; pf2e's sticky `unstable-state` toggle and its trait alteration patched away (the owned copy's rules empty). Unstable, 60 damage → 10 lost, the posted card `addedTraits: [unstable]`, "Unstable check — success against DC 13" (legendary Crafting) after it. Control: in Unstable lockout only "Stable: reduce by 15" was offered. | ✅ |

### INF-53 Full Automation

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-53a | "You're permanently Quickened." | effect:condition · economy:extra-action · ending:permanent | The inventor is always quickened | pf2e: GrantItem quickened, in memory | Cloud, world pf: a copy of Weapon L15 was not quickened; with Full Automation it was. | ✅ |
| INF-53b | "Armor Your armor responds to the most subtle stimuli to move you in the right direction as long as you are wearing it." | economy:requires | Armor: the extra action only while the armor innovation is worn | nothing | Cloud, world pf, ZZ Inv — Armor L15 given Full Automation: quickened with the Power Suit worn; taken off → not quickened; worn again → quickened (a rules patch predicates pf2e's GrantItem on `armor:granter:armor-innovation` for an armor inventor). Control: Construct L7 and Weapon L7, wearing no armor innovation, were quickened. | ✅ |
| INF-53c | "You can use the extra action to Stride, Step, or use a form of movement provided by your innovation (such as Fly or Swim)." | economy:extra-action | Armor: the condition names Stride, Step or an innovation's movement | partial: an ItemAlteration writes the limit into quickened's description; nothing enforces it | Cloud, world pf, Armor L15: the quickened condition's description (pf2e's ItemAlteration, as rendered) reads "extra action to Stride, Step, or use a form of movement provided by your innovation (such as Fly or Swim)." Control: Weapon L7's names a Strike instead — the text follows the innovation. | ✅ |
| INF-53d | "You can use the extra action to Command your construct innovation (or to provide 1 of the actions if you choose to spend 2 actions to Command your construct)." | economy:extra-action · economy:minion-actions | Construct: the condition names Command | partial: as INF-53c | Cloud, world pf, ZZ Inv — Construct L7: the quickened condition reads "extra action to Command your construct innovation (or to provide 1 of the actions if you choose to spend 2 actions to Command your construct)." Control: Armor L15's names movement. | ✅ |
| INF-53e | "You can use the extra action to Strike with your innovation." | economy:extra-action | Weapon: the condition names a Strike with the innovation | partial: as INF-53c | Cloud, world pf, Weapon L7: the quickened condition reads "extra action to Strike with your innovation." Control: Construct L7's names Command. (The row once asked for "only while it is held", which the clause does not say; corrected to the clause.) | ✅ |

### INF-54 Ubiquitous Overdrive

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| INF-54a | "During your daily preparations, select up to six willing allies." | when:preparations · check:caster-choice · reach:allies | Up to six allies chosen at preparations and recorded | nothing | Cloud, world pf, ZZ Inv — Weapon L7 with Ubiquitous Overdrive: its night's rest (`pf2e.restForTheNight`) asked "choose up to 6 willing allies" from its allies on the scene; Weapon L1 and ZZ Ally chosen → both recorded on the feat (`sharesEffect`). Control: an Overdrive offered only from that record — nobody else on the scene was offered. | ✅ |
| INF-54b | "Whenever you Overdrive, you grant the benefits of your overdrive to any of these allies you choose who are within 30 feet of you." | reach:up-to-n · reach:allies | A successful Overdrive offers the recorded allies within 30 feet; those chosen get its benefits, ending with it | nothing | Cloud, world pf: a critical Overdrive asked "share Effect: Overdrive (Critical Success) with which of them?" offering Weapon L1 (10 ft) and not ZZ Ally (55 ft); L1 chosen got the effect (critical success, its origin Weapon L7), and deleting Weapon L7's Overdrive took L1's away. Control: a failed Overdrive offered nothing. | ✅ |
| INF-54c | "The allies don't gain the increased damage from expert, master, or legendary overdrive." | effect:strike-damage | The allies' damage is the base Overdrive's only | nothing | Cloud, world pf: with the critical Overdrive, Weapon L7's innovation Strike went 1d8+2 → 1d8+5 (Int +1 and master's +2); Weapon L1's 1d8 → 1d8+1, the base alone — the copy's expert/master/legendary step written out (`substitutions`). | ✅ |

## Rulings

- **INF-02c** — "solid ground" is elevation 0 unless the inventor confirms a surface at the landing point; Foundry knows
  no surfaces.
- **INF-04c** — a successful counteract prevents confused or controlled rather than ending it afterwards: the trigger
  is "would become".
- **INF-05a** — a construct companion that is not the innovation is the same Dependent as the construct innovation's,
  minus the modifications. Its tier statistics are the class tracker's (INV-26 to INV-29), not repeated here.
- **INF-08a** — the requirement says "holding it in both hands", the body says "stowed and carried"; both are allowed.
- **INF-10f** — on a failure or critical failure the grab continues; the text ends it only on a success or better.
- **INF-19d** — one melee weapon is prepared, chosen at daily preparations; unarmed attacks need none.
- **INF-20c** — the quickened extra action's limit is carried in the condition's description (as pf2e does for Full
  Automation), since no stage counts actions.
- **INF-22a** — an innovation one wears or wields is where the inventor stands; "from your innovation" is the
  Dependent's space only for a construct. Applies alike to Guardian Lion Roar, Celestial Cacophony and Deep Freeze.
- **INF-24c** — the blinding source's counteract modifier is its own DC − 10, its rank its spell rank or half its
  creature's level rounded up.
- **INF-25c** — nothing in Foundry says "underwater": the use asks, and a mine Region is marked underwater when laid.
- **INF-25m** — an unstable Xidao Sea Mine Drop is allowed with no daily mine left ("exceeding the daily limit"),
  and spends one if any remain.
- **INF-26a** — "succeed at your Strike" includes a critical hit.
- **INF-32a** — Distracting Explosion's trigger, another creature's concentrate action, is new ground; tagged
  `when:holder-acts`, the nearest value on the closed list.
- **INF-33b** — "touches you" is a melee unarmed or non-reach melee weapon hit, or a Grapple, Shove, Trip or Disarm
  attempted against the inventor.
- **INF-34e** — Geobukseon Retaliation's save is basic: the text gives no degrees.
- **INF-35c** — Helpful Tinkering's critical success is a success: the text gives none.
- **INF-38h** — "all damage dice" includes the terrain's persistent fire, 2d8 when unstable.
- **INF-40b** — Deep Freeze's save is against the class DC, as every other inventor save.
- **INF-52b** — Negate Damage is refused unless the armor innovation is worn: the devices are in it.
- **INF-54b** — Ubiquitous Overdrive's benefits are the degree's own and end when the inventor's Overdrive ends.

Listed here for the owner to overrule.
