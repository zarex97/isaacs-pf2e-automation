# Clauses — Inventor: gadgets

*Every gadget pf2e ships — the 84 equipment items carrying the `gadget` trait, pre-remaster ones included —
grouped into 33 families, one item row per family with every tier's slug, plus one row for the general gadget
rules. Where tiers differ only in numbers, the clause quotes the lowest tier's wording and **Must happen** gives
every tier's numbers, lowest first. All 84 are consumables with 1 use and `autoDestroy`, and none carries a rule
element; ten have a pf2e effect item (the five Ablative Armor Platings, Clockwork Goggles, the two Electromuscular
Stimulator effects, Static Muscular Relay, Major Blast Boots) and nothing applies it on use. A gadget reaches the
table through `ConsumablePF2e#consume()`, which posts a bare "Uses X" card and ignores targets, usage (worn or
held) and action cost; under the decided design that use runs the **one use pipeline** (requirements, refusals,
area targeting, choices at use), a use whose usage is not met is refused, and the gadget is deleted only after its
after-stages run. Seven gadgets are `category: other` in pf2e's data (the four Quartz-Coil Rail Transports,
Gravity Inverter, Greater Moritype, Nap Gas Dispenser) and are gadgets all the same. Every clause starts ☐.*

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

**Clause** is a verbatim fragment of one tier's text; the checker asserts it still is one. **Patterns** tags the
clause from the closed list in `Docs/patterns.md`. **Must happen** is what a drive has to see; **Static check**
what makes it happen today. "The use pipeline" below is the decided design: a gadget's Activate runs the same
stages as a spell's cast, and `consume()`'s deletion waits for the after-stages.

## Progress

| Mark | Clauses |
| :-- | --: |
| ☐ | 81 |
| ✅ | 100 |
| ⚠️ | 3 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 4 |
| **Total** | **188** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| GAD-01 | — | Gadgets (the general rules) | aon:gadgets |
| GAD-02 | `ablative-armor-plating-lesser`, `ablative-armor-plating-moderate`, `ablative-armor-plating-greater`, `ablative-armor-plating-major`, `ablative-armor-plating-true` | Ablative Armor Plating | pf2e |
| GAD-03 | `ablative-shield-plating-lesser`, `ablative-shield-plating-moderate`, `ablative-shield-plating-greater`, `ablative-shield-plating-major`, `ablative-shield-plating-true` | Ablative Shield Plating | pf2e |
| GAD-04 | `aetheric-irritant-lesser`, `aetheric-irritant-moderate`, `aetheric-irritant-greater`, `aetheric-irritant-major` | Aetheric Irritant | pf2e |
| GAD-05 | `blast-boots-lesser`, `blast-boots-moderate`, `blast-boots-greater`, `blast-boots-major` | Blast Boots | pf2e |
| GAD-06 | `cauterizing-torch` | Cauterizing Torch | pf2e |
| GAD-07 | `chameleon-suit`, `chameleon-suit-greater`, `chameleon-suit-major` | Chameleon Suit | pf2e |
| GAD-08 | `clockwork-goggles`, `clockwork-goggles-greater`, `clockwork-goggles-major` | Clockwork Goggles | pf2e |
| GAD-09 | `clockwork-spider-bomb` | Clockwork Spider Bomb | pf2e |
| GAD-10 | `cryomister-lesser`, `cryomister-moderate`, `cryomister-greater`, `cryomister-major` | Cryomister | pf2e |
| GAD-11 | `electromuscular-stimulator` | Electromuscular Stimulator | pf2e |
| GAD-12 | `etheric-essence-disruptor-lesser`, `etheric-essence-disruptor-moderate`, `etheric-essence-disruptor-greater`, `etheric-essence-disruptor-major` | Etheric Essence Disruptor | pf2e |
| GAD-13 | `explosive-mine-lesser`, `explosive-mine-moderate`, `explosive-mine-greater`, `explosive-mine-major` | Explosive Mine | pf2e |
| GAD-14 | `flare-beacon-lesser`, `flare-beacon-moderate`, `flare-beacon-greater`, `flare-beacon-major` | Flare Beacon | pf2e |
| GAD-15 | `gadget-skates` | Gadget Skates | pf2e |
| GAD-16 | `galvasphere` | Galvasphere | pf2e |
| GAD-17 | `gecko-pads`, `gecko-pads-greater` | Gecko Pads | pf2e |
| GAD-18 | `gravity-inverter` | Gravity Inverter | pf2e |
| GAD-19 | `impact-foam-chassis-lesser`, `impact-foam-chassis-moderate`, `impact-foam-chassis-greater`, `impact-foam-chassis-major` | Impact Foam Chassis | pf2e |
| GAD-20 | `instant-spy` | Instant Spy | pf2e |
| GAD-21 | `krasovnatype` | Krasovnatype | pf2e |
| GAD-22 | `maelstromic-destabilizer-lesser`, `maelstromic-destabilizer-moderate`, `maelstromic-destabilizer-major` | Maelstromic Destabilizer | pf2e |
| GAD-23 | `material-essence-disruptor-lesser`, `material-essence-disruptor-moderate`, `material-essence-disruptor-greater`, `material-essence-disruptor-major` | Material Essence Disruptor | pf2e |
| GAD-24 | `moritype`, `moritype-greater` | Moritype | pf2e |
| GAD-25 | `nap-gas-dispenser` | Nap Gas Dispenser | pf2e |
| GAD-26 | `periscopic-viewfinder` | Periscopic Viewfinder | pf2e |
| GAD-27 | `portable-seal-lesser`, `portable-seal-moderate`, `portable-seal-major` | Portable Seal | pf2e |
| GAD-28 | `quartz-coil-rail-transport-lesser`, `quartz-coil-rail-transport-moderate`, `quartz-coil-rail-transport-greater`, `quartz-coil-rail-transport-major` | Quartz-Coil Rail Transport | pf2e |
| GAD-29 | `smoke-fan`, `smoke-fan-greater` | Smoke Fan | pf2e |
| GAD-30 | `spring-loaded-net-launcher` | Spring-Loaded Net Launcher | pf2e |
| GAD-31 | `static-muscular-relay` | Static Muscular Relay | pf2e |
| GAD-32 | `tangibility-resonator-lesser`, `tangibility-resonator-moderate`, `tangibility-resonator-major` | Tangibility Resonator | pf2e |
| GAD-33 | `vanishing-shocker-lesser`, `vanishing-shocker-moderate`, `vanishing-shocker-greater`, `vanishing-shocker-major` | Vanishing Shocker | pf2e |
| GAD-34 | `wind-up-cart` | Wind-Up Cart | pf2e |

### GAD-01 Gadgets (the general rules)

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-01a | "Gadgets are consumable technological inventions with innovative uses." | when:cast · economy:charges | Every gadget's Activate runs the use pipeline (requirements, refusals, area targeting, choices at use) and spends its one use; the gadget is deleted only after its after-stages run, so a rider or effect keyed on the use still finds the item | module: the consumable door (`consume` wrapped): before-stages, the card, then after-stages and riders, the deletion held until they have run | Cloud, world pf: each gadget used spent its one use and was gone afterwards, its riders having found it — Clockwork Goggles' effect, Static Muscular Relay's, the Tangibility Resonator's save. Control: a refused use (goggles stowed, plating with no armor, resonator at a wrong target) left the gadget on the sheet and posted nothing. | ✅ |
| GAD-01b | "Gadgets take a variety of forms, some handheld, others worn, and they often take a while to put on or take off." | economy:requires · economy:setup-time | A use whose `usage` is not met is refused: a held gadget must be in hand (one or two hands as its data says), a worn one worn, an affixed one attached to armor or a shield; attaching takes the time its text names | module: `economy/usage.mjs`, a consumable-door stage for the `gadget` trait reading pf2e's `system.usage` (unit-tested for every kind) | Cloud, world pf: Clockwork Goggles (worneyepiece) stowed → "must be worn to be used"; worn → used. Ablative Armor Plating (affixed to armor or clothing) on a fixture in no armor → refused; over explorer's clothing → used. Held gadgets (relay, resonator) in one hand → used. | ✅ |
| GAD-01c | "all gadgets are uncommon or rare" | — | Every gadget carries uncommon or rare | pf2e: `traits.rarity` — 79 uncommon, 5 rare | pf2e data, read in world pf: all 84 gadgets carry `uncommon` or `rare` in `traits.rarity`. | ✅ |
| GAD-01d | "inventors and regions with access to inventors have access to uncommon gadgets" | — | Access to an uncommon item is the GM's call | nothing — a campaign ruling |  | — |
| GAD-01e | "anyone can make a gadget if they have the time, money, skill, and knowledge of how to do so" | — | Activating a gadget asks for no class, feat or proficiency: a non-inventor's use is not refused | nothing needed — nothing gates a consumable by class |  | ☐ |

### GAD-02 Ablative Armor Plating

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-02a | "The process of attaching the plating takes 10 minutes" | economy:setup-time · economy:requires | Using the plating is a 10-minute activity, refused unless the user wears armor or traveler's clothing (its `usage`); out of an encounter only | nothing — `consume()` is instant and reads no usage |  | ☐ |
| GAD-02b | "grants the wearer of the armor 5 temporary Hit Points for 1 minute or until lost" | when:cast · reach:self · effect:temp-hp · ending:duration | The use applies the tier's effect to the armor's wearer: 5 temp HP for 1 minute (lesser), 10 for 10 minutes (moderate), 20 for 1 hour (greater), 30 for 1 hour (major), 40 for 1 hour (true) | module: a self `effect` rider per tier, each pointed at pf2e's own *Effect: Ablative Armor Plating* for that tier (TempHP 5 / 10 / 20 / 30 / 40; 1 minute, 10 minutes, 1 hour ×3) | Cloud, world pf: the lesser plating over explorer's clothing gave 5 temporary Hit Points, its effect lasting 1 minute. Control: with no armor worn it was refused and gave none. | ✅ |
| GAD-02c | "Removing the plating early destroys it." | ending:item-unequipped | Taking off the armor the plating is on ends the effect and its temporary Hit Points | nothing — the effect is not tied to the armor |  | ☐ |

### GAD-03 Ablative Shield Plating

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-03a | "The process of attaching ablative shield plating takes 10 minutes" | economy:setup-time | Using the plating is a 10-minute activity, out of an encounter | nothing — `consume()` is instant |  | ☐ |
| GAD-03b | "you can't attach ablative shield plating to a shield that has any other attached item, such as a shield boss or shield spikes" | economy:requires · reach:object | The use is refused unless the user has a shield with no shield boss, shield spikes or other attached item; the shield is chosen at use | nothing |  | ☐ |
| GAD-03c | "Applying the plating grants the shield 5 temporary Hit Points that last for 1 minute or until lost." | reach:object · effect:shield-temp-hp · ending:duration | The chosen shield gains temporary Hit Points, spent before its own when it takes damage (a Shield Block): 5 for 1 minute (lesser), 10 for 10 minutes (moderate), 20 / 30 / 40 for 1 hour (greater / major / true) | nothing — no effect item; pf2e has no temporary Hit Points on a shield |  | ☐ |
| GAD-03d | "When the shield is damaged, this additional material crumples, breaks, and falls apart, absorbing some of the energy of the blow." | when:damage-taken · reach:object · effect:shield-temp-hp · ending:spent | Damage to the shield takes the plating's temporary Hit Points first; at 0 they are gone | nothing |  | ☐ |
| GAD-03e | "Removing the plating early destroys it." | ending:item-unequipped | Unequipping the plated shield ends the plating | nothing |  | ☐ |

### GAD-04 Aetheric Irritant

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-04a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with the manipulate trait and is refused unless the irritant is held in one hand | module: `api.usage` (held in one hand); pf2e: the item's own action and manipulate trait | Cloud, world pf, ZZ Inv — Weapon L7 with Aetheric Irritant (Lesser): stowed → "must be held in a hand to be used", nothing placed. Control: held in one hand → used. | ✅ |
| GAD-04b | "you sound the chime and place it on the ground in a square within your reach" | effect:placed-object · area:placed-only · effect:range | The user picks a square within reach; the chime is left there and is the area's centre | module: `content/vanilla/aetheric-irritant-*.json` — a placed (`anchor: free`) lingering emanation, `range: 5` (reach) | Cloud, world pf, ZZ Inv — Weapon L7 with Aetheric Irritant (Lesser), range enforced: a square 25 feet away → "Out of range … reaches 5 feet … Place it anyway?"; No → aimed again; the adjacent square → placed there (base x 2800). **Ruling:** with the world's `enforceRange` off, a farther square is placed, as for every area. | ✅ |
| GAD-04c | "The aetheric irritant affects an area in a 10-foot type:emanation." | reach:area/emanation · area:lingering | A lingering emanation from the chime's square: 10 feet (lesser), 15 (moderate), 20 (greater), 30 (major) | module: `content/vanilla/aetheric-irritant-*.json` — a placed (`anchor: free`) lingering emanation: 10 / 15 / 20 / 30 feet by tier | Cloud, world pf, ZZ Inv — Weapon L7 with Aetheric Irritant (Lesser): a 10-foot emanation from the chime's square (base 2800,1700), lasting. | ✅ |
| GAD-04d | "Creatures with the fey, spirit, or undead traits must attempt a will save when they enter the affected area and at the beginning of every turn they are in the affected area." | reach:filtered · when:on-entering · when:turn-start · check:save | Only a fey, spirit or undead creature rolls Will on entering and at each turn start inside, DC 15 / 18 / 28 / 36 by tier; others roll nothing | module: `content/vanilla/aetheric-irritant-*.json` — a placed (`anchor: free`) lingering emanation — `events: tokenMoveIn, tokenTurnStart`, `targetPredicate` fey, spirit or undead; Will DC 15 / 18 / 28 / 36 | Cloud, world pf, ZZ Inv — Weapon L7 with Aetheric Irritant (Lesser): an undead dummy entering → "Will … (DC 15)"; starting its turn inside → Will again. Control: a dummy with no such trait entered and rolled nothing. | ✅ |
| GAD-04e | "Those who fail the save treat the area as difficult terrain until the beginning of their next turn." | effect:terrain · ending:next-turn | On a failure (or critical failure) the area is difficult terrain for that creature only, until its next turn starts; everyone else moves normally | module: the failure's effect `aetheric-irritant-slowed` and the lingering area's `terrainOnlyWith` (`targeting/enemy-terrain.mjs`) | Cloud, world pf, ZZ Inv — Weapon L7 with Aetheric Irritant (Lesser): through the hum, 50 feet of path cost the undead 50 before its save and 75 after failing (25 feet doubled); the living dummy 50 both times. In an encounter the effect, gained on its turn in round 1, was gone at the start of its turn in round 2. | ✅ |
| GAD-04f | "A creature that critically succeeds at the save is immune to all aetheric irritants for 24 hours." | ending:immunity-after | On a critical success the creature is marked immune for 24 hours of world time and rolls no further save against any aetheric irritant, of any tier or user | module: `content/vanilla/aetheric-irritant-*.json` — a placed (`anchor: free`) lingering emanation — the critical success's 24-hour `aetheric-irritant-immune`, and the `targetPredicate` refusing it | Cloud, world pf, ZZ Inv — Weapon L7 with Aetheric Irritant (Lesser): a natural 20 → critical success → immune effect for 24 hours; entering again rolled nothing. Control: before it, the same entry rolled. | ✅ |
| GAD-04g | "An aetheric irritant continues to hum until it shakes itself to pieces after 10 minutes of being activated or it is moved, whichever comes first." | ending:duration · ending:interact | The area ends after 10 minutes of world time, or when a creature Interacts to pick up or move the chime, whichever is first | module: `content/vanilla/aetheric-irritant-*.json` — a placed (`anchor: free`) lingering emanation — 10 minutes of world time; `dismiss` is the Interact that moves the chime | Cloud, world pf, ZZ Inv — Weapon L7 with Aetheric Irritant (Lesser): the hum was there at 590 s and gone at 610 s; a fresh one ended at once with "Dismiss Aetheric Irritant (Lesser)" ("… dismisses Aetheric Irritant's hum"), the action gone with it. **Ruling:** moving the chime is the Dismiss action. | ✅ |

### GAD-05 Blast Boots

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-05a | "Inserting them and aligning them properly takes 1 minute." | economy:setup-time · economy:requires | Fitting the boots takes 1 minute; the Activate is refused unless they are worn (`wornshoes`) | nothing |  | ☐ |
| GAD-05b | "Activate 1 (manipulate)" | when:cast | The use costs 1 action with the manipulate trait | partial: `consume()` posts the card — no action cost |  | ☐ |
| GAD-05c | "When you Activate the blast boots, you can High Jump or Long Jump, without the need to Stride first." | effect:self-move · effect:actions-made | The use offers High Jump or Long Jump at once, with no Stride required | partial: links to the High Jump and Long Jump actions — nothing performs them |  | ☐ |
| GAD-05d | "When you Activate the moderate blast boots to High Jump, you can increase the vertical distance of your High Jump by up to 30 feet." | effect:self-move · scaling:counts-higher | The High Jump made by the use rises up to 30 more feet (moderate), 50 (greater), 80 (major); lesser adds nothing | nothing |  | ☐ |
| GAD-05e | "When you Activate them to Long Jump, you can increase the horizontal distance of your Long Jump by up to 45 feet." | effect:self-move · scaling:counts-higher | The Long Jump made by the use goes up to 45 more feet (moderate), 75 (greater), 120 (major) | nothing |  | ☐ |
| GAD-05f | "Additionally, for 1 minute, the greater blast boots continue to boost your jumps. Every time you Leap during the duration, you can move 30 feet in any direction, or your normal Leap distance, whichever is further." | effect:self-move · ending:duration | Greater only: for 1 minute each Leap moves the higher of 30 feet in any direction and the normal Leap distance | nothing — no effect item |  | ☐ |
| GAD-05g | "You gain a 30-foot Fly speed for the duration" | effect:speed · ending:duration | Major only: a 30-foot fly Speed for 1 minute | partial: `Effect: Blast Boots (Major)` (BaseSpeed fly 30, 1 minute) exists — nothing applies it |  | ☐ |
| GAD-05h | "any time you Fly, you are Clumsy 1 until the start of your next turn" | when:holder-acts · effect:condition · ending:next-turn | Major only: each Fly action while the effect lasts gives clumsy 1 until the flier's next turn starts | nothing — the effect carries only the Speed |  | ☐ |

### GAD-06 Cauterizing Torch

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-06a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless the torch is held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf: held in one hand, the cauterizing torch was used and spent (the `usage` stage, GAD-01b). | ✅ |
| GAD-06b | "The cauterizing torch is applied to yourself or an adjacent target." | reach:single · effect:range | The use takes one target: the user or an adjacent creature; another is refused | module: `requires.targetWithin: 5` — one target, the user (0 feet) or an adjacent creature | Cloud, world pf: aimed at the adjacent dummy, it was used. Control: the same requirement refuses a target farther off (driven on the Tangibility Resonator, "within 15 feet"). | ✅ |
| GAD-06c | "The target attempts an immediate flat check to end any persistent bleed effect with the lower DC for particularly effective assistance." | check:flat-check · effect:condition-removed | Each persistent bleed on the target rolls its flat check at once at DC 10 (assisted), and is removed on a success | module: a `recover-persistent` rider (new), bleed at DC 10 | Cloud, world pf: the dummy with persistent bleed and persistent fire: a 5 left both; a 12 (≥ 10) ended the bleed. Control: the fire was never rolled for and stayed. | ✅ |

### GAD-07 Chameleon Suit

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-07a | "Activate 2 (manipulate)" | when:cast · economy:requires | The use costs 2 actions with manipulate, refused unless the suit is worn (`worngarment`) | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf, ZZ Inv — Weapon L7: Chameleon Suit stowed and used → "Chameleon Suit must be worn to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-07b | "For 1 minute, you can Hide without needing cover or concealment to do so." | reach:self · effect:hide-anywhere · ending:duration | Hide is not refused for want of cover or concealment for 1 minute (standard), 10 minutes (greater), 1 hour (major) | nothing — no effect item |  | ☐ |
| GAD-07c | "This doesn't allow you to Sneak without ending your movement in cover or concealment" | — | Sneak keeps its own requirement: ending a Sneak in the open still breaks it | nothing needed — the suit must not lift Sneak's rule |  | ☐ |
| GAD-07d | "allowing you to blend in as long as you stay still" | when:self-moves · ending:target-moves | Moving ends the suit's Hide allowance for that Hide: a Stride or Step reveals the wearer as Sneak would | nothing | **Ruling:** "stay still" ends the hidden state on any move action, not the suit — the duration runs on | ☐ |

### GAD-08 Clockwork Goggles

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-08a | "Activate 2 (manipulate)" | when:cast · economy:requires | The use costs 2 actions with manipulate, refused unless the goggles are worn (`worneyepiece`) | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf: stowed goggles were refused "must be worn to be used"; worn, they were used. (The action count is pf2e's card, as for any activation.) | ✅ |
| GAD-08b | "granting you low-light vision for 10 minutes" | reach:self · effect:sense · ending:duration | The wearer gains low-light vision for 10 minutes (standard) | module: a self `effect` rider with pf2e's *Effect: Clockwork Goggles*, its tier ChoiceSet preselected | Cloud, world pf, 1st-level fixture with no senses: standard goggles → low-light vision only, 10 minutes. | ✅ |
| GAD-08c | "granting you low-light vision and darkvision for 10 minutes" | reach:self · effect:sense · ending:duration | Greater: low-light vision and darkvision for 10 minutes | partial: the same shared effect — applied by hand only | Cloud, world pf: greater goggles → low-light vision and darkvision, 10 minutes. Control: the standard tier gave no darkvision. | ✅ |
| GAD-08d | "granting you low-light vision, darkvision, and the effects of See the Unseen for 10 minutes" | reach:self · effect:sense · effect:reveal · ending:duration | Major: low-light vision, darkvision and See the Unseen's effect (invisible creatures seen as concealed) for 10 minutes | partial: the shared effect — applied by hand only | Cloud, world pf: major goggles → Effect: Clockwork Goggles and Spell Effect: See the Unseen granted with it. Control: standard and greater granted no See the Unseen. | ✅ |

### GAD-09 Clockwork Spider Bomb

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-09a | "Activate 1 Interact" | when:cast · economy:requires | The use costs 1 action with the manipulate trait (Interact), refused unless the bomb is held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf, ZZ Inv — Weapon L7: Clockwork Spider Bomb worn on the belt and used → "Clockwork Spider Bomb must be held in a hand to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-09b | "you place it on the ground and the clockwork spider crawls 5 feet in a straight line" | effect:placed-object · effect:object-moved | The bomb is put on the board as an object beside the user, a direction is chosen at use, and it moves 5 feet that way | nothing |  | ☐ |
| GAD-09c | "continuing to advance 5 feet in the same straight line at the end of each of your turns for the next 4 rounds (traveling a total of 25 feet)" | when:turn-end · effect:object-moved · ending:duration | At the end of each of the user's turns for 4 rounds the bomb moves another 5 feet in the same direction, 25 feet in all | nothing |  | ☐ |
| GAD-09d | "If it takes any damage during this time, its bulbous abdomen detonates in a raging flame, dealing 5d6[fire] damage to all creatures in a 5-foot burst (reflex)." | when:damage-taken · reach:area/burst · check:basic-save · effect:damage | Any damage to the bomb detonates it: a 5-foot burst centred on it, 5d6 fire, basic Reflex DC 24 | partial: `@Damage`, `@Check[reflex;dc:24;basic]` and `@Template[burst;distance:5]` buttons — rolled and placed by hand |  | ☐ |
| GAD-09e | "You can also activate it a second time with a single-action command word activation, causing it to explode." | economy:granted-action · reach:area/burst · effect:damage | While the bomb crawls, the user has a 1-action (auditory, concentrate) command that detonates it as GAD-09d | nothing |  | ☐ |
| GAD-09f | "The spider bomb has an AC of 10, 5 Hit Points, and +0 to all saving throws." | effect:placed-object | The placed bomb has AC 10, 5 Hit Points and +0 saves, and can be attacked | nothing |  | ☐ |
| GAD-09g | "After it detonates, the spider bomb is completely destroyed, regardless of the effects of its detonation." | ending:spent | The bomb is removed from the board when it detonates | nothing |  | ☐ |
| GAD-09h | "If it survives to the end of the 4-round duration without being detonated, the spider harmlessly loses its explosive charge and falls apart." | ending:duration | After 4 rounds undetonated the bomb is removed with no damage | nothing |  | ☐ |

### GAD-10 Cryomister

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-10a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless the cryomister is held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf: held in one hand, the moderate cryomister was used and spent (the `usage` stage). | ✅ |
| GAD-10b | "you can either place it in an adjacent square or toss it up to 20 feet away" | reach:area/burst · effect:range | The burst's centre is aimed in an adjacent square or up to 20 feet away; farther is refused | module: `areaTargeting` burst with `range: 20` (area targeting's range check) | Cloud, world pf: the burst's centre was aimed beside the user, within 20 feet, and placed. | ✅ |
| GAD-10c | "The cryomister creates a 5-foot type:burst, making the affected area difficult terrain for 1 minute" | reach:area/burst · area:lingering · effect:terrain · ending:duration | A lingering burst of difficult terrain for 1 minute: 5 feet (lesser), 10 (moderate), 15 (greater), 20 (major) | module: a lingering area, `difficultTerrain`, 1 minute; burst 5 / 10 / 15 / 20 feet by tier | Cloud, world pf: moderate placed a 10-foot burst and left "Cryomister: Ice", a region that modifies movement cost, for 1 minute. | ✅ |
| GAD-10d | "at the GM's discretion, however, this duration might be reduced in unusually hot conditions or increased in unusually cold ones" | — | The GM may change the duration | nothing — the GM's call |  | — |
| GAD-10e | "If an affected square takes fire damage, the difficult terrain is removed." | ending:by-damage-type | Fire damage dealt into the area removes the difficult terrain from the squares it reached | nothing |  | ☐ |
| GAD-10f | "the cryomister's rapidly cooling mist deals (1[splash])[cold] splash damage to creatures in the area on activation" | when:cast · effect:damage | Every creature in the burst takes cold splash damage on activation, no save: 1 (lesser), 3 (moderate), 5 (greater), 8 (major) | module: an `action-used` damage rider, 1 / 3 / 5 / 8 cold by tier, no save | Cloud, world pf: moderate dealt 3 cold to each of the three creatures caught — the dummy, the 1st-level fixture, the construct — with no save. (The user standing in it is now caught too — `includesSelf`.) | ✅ |
| GAD-10g | "Creatures attempting to move through the affected area can attempt a acrobatics to ignore the difficult terrain and move at their normal Speed." | when:on-moving · check:skill | A creature moving in the area may roll Acrobatics, DC 17 / 21 / 30 / 39 by tier; on a success it pays no extra for the terrain | partial: `@Check[acrobatics;dc:17/21/30/39]` button — the result changes no movement cost |  | ☐ |
| GAD-10h | "Throwing the cryomister onto the surface of a liquid creates a floating piece of ice for the same duration" | effect:gm-note · effect:placed-object | Aimed onto liquid, the use leaves a floating ice platform for 1 minute, with the tier's capacity (one or more Medium; one Large or two Medium; one Huge, two Large or four Medium; Gargantuan) whispered to the GM | nothing |  | ☐ |

### GAD-11 Electromuscular Stimulator

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-11a | "The electromuscular stimulator must be carefully attached to you, requiring 1 minute to do so." | economy:setup-time · economy:requires | Attaching takes 1 minute and records who attached it; the Activate is refused unless the stimulator is worn (attached) | nothing |  | ☐ |
| GAD-11b | "Activate 2 (manipulate)" | when:cast | The use costs 2 actions with manipulate | partial: `consume()` posts the card — no action cost | Cloud, world pf: worn, the stimulator was used; its check carried the manipulate trait. | ✅ |
| GAD-11c | "roll a crafting check, using the Crafting modifier of the creature who attached the stimulator to you, with a DC equal to the standard DC for your level" | check:skill · check:skill-swap | The use rolls the attacher's Crafting against the level-based DC for the wearer's level (DC 15 at 1st … DC 40 at 20th) | module: a self `contest`, Crafting against `dc: "level"` | **Ruling:** the attacher is recorded when it is attached; with none recorded, the wearer's own Crafting is used Cloud, world pf, 7th-level wearer: Crafting against DC 23, the standard DC for 7th — 34, 24, 16, 15 rolled the four degrees. **Gap:** it rolls the wearer's own Crafting; who attached it is not recorded, so another attacher's modifier is not used. | ⚠️ |
| GAD-11d | "You gain the Quickened condition for 1 minute and can use the extra action each round only to Stride or Strike." | reach:self · effect:condition · economy:extra-action · ending:duration | Critical success: quickened for 1 minute, the extra action refused for anything but Stride or Strike | partial: `Effect: Electromuscular Stimulator` (ChoiceSet for the degree, 1 minute) exists — nothing applies it, nothing restricts the action | Cloud, world pf: a critical success (34) → quickened for 1 minute, nothing else. **Gap:** the extra action is not restricted to Stride or Strike — pf2e counts no actions (as quickened itself, CND). | ⚠️ |
| GAD-11e | "As critical success, but you also take 3 persistent electricity damage." | effect:condition · effect:persistent | Success: as the critical success, plus 3 persistent electricity damage | partial: the same effect's success choice grants the persistent damage — applied by hand only | Cloud, world pf: a success (24) → quickened for 1 minute and persistent electricity 3. Control: the critical success gave no persistent damage. | ✅ |
| GAD-11f | "You gain the quickened condition for 2 rounds and can use the extra action each round only to Stride or Strike. You take 3 persistent electricity damage." | effect:condition · economy:extra-action · effect:persistent · ending:duration | Failure: quickened for 2 rounds, restricted the same way, and 3 persistent electricity damage | partial: `Effect: Electromuscular Stimulator (Failure)` (2 rounds) exists — applied by hand only | Cloud, world pf: a failure (16) → quickened for 2 rounds and persistent electricity 3. **Gap:** as GAD-11d, the extra action is not restricted. | ⚠️ |
| GAD-11g | "You take 2d6 electricity damage and 3 persistent electricity damage." | effect:damage · effect:persistent | Critical failure: 2d6 electricity and 3 persistent electricity damage, no quickened | partial: `@Damage` button — rolled by hand | Cloud, world pf: a critical failure (15 on a natural 1) → no quickened, persistent electricity 3, and electricity damage applied ("takes 2 damage", into temporary Hit Points 5 → 3). | ✅ |

### GAD-12 Etheric Essence Disruptor

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-12a | "Activate 2 (manipulate)" | when:cast · economy:requires | The use costs 2 actions with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf: held in one hand, the etheric essence disruptor was used and spent (the `usage` stage, GAD-01b). | ✅ |
| GAD-12b | "attempt to counteract an active divine or occult spell within 30 feet" | reach:single · reach:filtered · effect:range | The use targets one active spell effect (on a creature in range, or an area within it) of the divine or occult tradition, within 30 feet (lesser), 40 (moderate), 60 (greater), 90 (major); an arcane or primal spell is refused | module: a `counteract` rider with `spellEffects` and `traditions: [divine, occult]` (new); `requires.targetWithin` by tier | Cloud, world pf: on a dummy carrying Spell Effect: Heroism (divine, occult) and Spell Effect: Ant Haul (arcane, primal), the card offered Heroism only. Control: the material disruptor offered Ant Haul only. | ✅ |
| GAD-12c | "with a +7 counteract modifier and a counteract rank of 2" | check:counteract | A counteract check with a fixed modifier and rank, not the user's: +7 rank 2 (lesser), +13 rank 4 (moderate), +18 rank 6 (greater), +24 rank 8 (major); the effect ends on a counteract | module: `modifier` and `rank` on the rider — a plain d20 + the device's modifier at its own rank, no statistic of the user's (new) | Cloud, world pf: lesser, +7 rank 2 against the spell's DC 15 on a rank-3 Heroism: a 10 (17, success; rank 2 + 1 reaches 3) ended it. Control: a 3 (10, failure) left it. | ✅ |

### GAD-13 Explosive Mine

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-13a | "Activate 2 (manipulate)" | when:cast · economy:requires | The use costs 2 actions with manipulate, refused unless the mine is held in two hands | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf, ZZ Inv — Weapon L7: Explosive Mine (Lesser) worn on the belt; and held in one hand → the two-hand refusal and used → "Explosive Mine (Lesser) must be held in both hands to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-13b | "you place it on the ground in a square within your reach, priming it to explode when a creature steps on that square" | effect:placed-object · area:placed-only · area:lingering · effect:range | The user picks a square within reach; the mine is left there as a lingering trigger square that catches nobody at the use | nothing | Cloud, world pf, ZZ Inv — Weapon L7 using Explosive Mine (Lesser) held in both hands (the consumable door, `mines`): the placement asked for a square, the one beside it took a one-square mine Region at (2800,1700), nobody caught at the use; the stack went 2 → 1. Control: a square beyond reach is refused and placed again (the same placement as Xidao Sea Mine Drop's, INF-25d). | ✅ |
| GAD-13c | "you or an ally can try to use Stealth to Conceal an Object before you Activate the mine" | check:skill · check:secret | A Conceal an Object (Stealth) roll before the use hides the mine; its result is kept secret and set as the DC to spot it | partial: link to Conceal an Object — nothing ties it to the mine | Cloud, world pf: Weapon L7 rolled Conceal an Object (total 7), then used the second mine → the mine Region shown to the GM only and the GM whispered "Stealth DC 7 to find it" — the roll's total. Control: the first mine, with no Conceal an Object before it, stayed visible and whispered no DC. | ✅ |
| GAD-13d | "If you don't Conceal the mine, its position is obvious at a glance." | — | An unconcealed mine is visible to everyone | nothing needed — a placed Region is visible by default | Cloud, world pf: the unconcealed mine was a Region visible to everyone (visibility 2). Control: the concealed one was visibility 1, the GM's alone. | ✅ |
| GAD-13e | "Typically, this occurs when a Small or larger creature moves onto the square" | when:on-entering · reach:filtered | A Small or larger creature entering the square triggers the mine; a Tiny one does not | nothing | Cloud, world pf: ZZ Victim (Medium) stepping onto the mine → "detonates — 4 creature(s) within 5 feet". Control: a Tiny creature moving onto a mine sets nothing off (the same `minSize: sm` check, driven on Xidao Sea Mine Drop's, INF-25e). | ✅ |
| GAD-13f | "though it could happen if a creature intentionally places pressure on the square from a distance to safely trigger the mine" | effect:gm-note | Triggering from a distance is the GM's call: a GM control fires the mine | nothing | Cloud, world pf: each laid mine whispered the GM "If a creature presses on it from a distance, fire it here" with a button; pressed → the hidden mine detonated (3 creatures within 5 feet). Control: until pressed, it stood untouched. | ✅ |
| GAD-13g | "Once triggered, the mine explodes, dealing 2d6[fire]" | effect:damage · ending:spent | Triggered, the mine deals fire damage once and is gone: 2d6 (lesser), 6d6 (moderate), 12d6 (greater), 18d6 (major) | partial: `@Damage` button — rolled by hand | Cloud, world pf: the mine rolled 2d6 fire once for everyone it reached ("Explosive Mine (Lesser) — fire, rolled once"), the inventor beside it took 5 on a success, and the Region was gone. Control: before it went off nothing was rolled. | ✅ |
| GAD-13h | "damage to any creatures in a 5-foot type:emanation with a reflex save." | reach:area/emanation · check:basic-save | The damage reaches every creature in an emanation from the mine's square — 5 feet (lesser, moderate, greater), 10 (major) — with a basic Reflex save, DC 15 / 20 / 29 / 38 | partial: `@Check[reflex;dc:15/20/29/38;basic]` and `@Template` buttons — by hand | Cloud, world pf: the creatures within 5 feet of the mine's square each rolled a Reflex save against DC 15 — the lesser grade's — basic (success: half). The moderate, greater and major entries carry 6d6 / 12d6 / 18d6, DC 20 / 29 / 38 and 10 feet for the major. Control: ZZ Victim, standing 2 squares off until it stepped on, was not among those caught by the remote-fired mine. | ✅ |

### GAD-14 Flare Beacon

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-14a | "Activate 2 (manipulate)" | when:cast · economy:requires | The use costs 2 actions with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf, ZZ Inv — Weapon L7: Flare Beacon (Lesser) worn on the belt and used → "Flare Beacon (Lesser) must be held in a hand to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-14b | "you can either place it on the ground in a space within your reach or toss it up to 60 feet straight up" | effect:placed-object · effect:range · effect:elevation/lift | The user chooses a space within reach on the ground, or up to 60 feet straight up from the user's space; the beacon stands there at that elevation | nothing |  | ☐ |
| GAD-14c | "casting bright light in a 20-foot radius and dim light in the next 20 feet for 1 minute" | effect:light · ending:duration | A light source on the beacon for 1 minute: bright/dim 20/20 feet (lesser), 60/60 (moderate), 100/100 (greater), 180/180 (major) | nothing |  | ☐ |
| GAD-14d | "A flare beacon in the air falls at a rate of 10 feet per round." | area:drifts · effect:elevation/fall | A tossed beacon's elevation drops 10 feet each round until it lands; its light and area move with it | nothing |  | ☐ |
| GAD-14e | "Creatures adjacent to a flare beacon must succeed at a fortitude save or be Dazzled until they are no longer adjacent to it." | reach:area/emanation · check:save · effect:condition · ending:leaves-area | Lesser: creatures adjacent to the beacon roll Fortitude DC 15; a failure dazzles them until they are no longer adjacent | partial: `@Check[fortitude;dc:15]` button — no area, no condition |  | ☐ |
| GAD-14f | "Creatures within a 10-foot radius of the beacon must succeed at a fortitude save or be Dazzled until they are no longer within 10 feet of it." | reach:area/emanation · area:lingering · check:save · effect:condition · ending:leaves-area · economy:once-per-target | Creatures within 10 feet (moderate), 20 (greater), 30 (major) roll Fortitude DC 20 / 27 / 35 when the beacon lights and when they first come within it; a failure dazzles them until they leave the radius | partial: `@Check[fortitude;dc:…;inflicts:dazzled]` and `@Template[emanation]` buttons — by hand | **Ruling:** the save is owed once per creature per beacon, at the lighting or on first entering | ☐ |
| GAD-14g | "Additionally, on a critical failure, they are also Blinded for 1 round." | effect:condition · ending:duration | Greater and major: a critical failure also blinds for 1 round | partial: `inflicts:blinded` on the check — nothing applies it |  | ☐ |

### GAD-15 Gadget Skates

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-15a | "Activate 1 (manipulate, move)" | when:cast · economy:requires | The use costs 1 action with manipulate and move, refused unless the skates are worn (`wornshoes`) | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf, ZZ Inv — Weapon L7: Gadget Skates stowed and used → "Gadget Skates must be worn to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-15b | "clockwork gears reveal small wheels that propel you along the ground, moving you up to twice your Speed" | effect:self-move | The use moves the user along the ground up to twice its land Speed | nothing |  | ☐ |
| GAD-15c | "During this movement, you must succeed at a acrobatics check to turn up to 90 degrees, and you can't turn more than once or more than 90 degrees." | check:skill · effect:self-move | One turn of at most 90° is allowed per move, only after an Acrobatics success against DC 20 | partial: `@Check[acrobatics;dc:20]` button — nothing limits the path |  | ☐ |
| GAD-15d | "During the activation and after the activation is complete, you can't Stride, Step, or otherwise move on the ground until the end of your next turn." | effect:forbid · ending:next-turn | Stride, Step and other ground moves are refused until the end of the user's next turn (and while the activation is sustained) | nothing |  | ☐ |
| GAD-15e | "you can use this movement instead of a Stride to perform a High Jump or Long Jump just after the activation ends, in the direction of your last movement using the gadget skates" | effect:actions-made · effect:self-move | Right after the skate movement the user may High Jump or Long Jump in the same direction with no Stride first | partial: links to High Jump and Long Jump — nothing performs them |  | ☐ |
| GAD-15f | "You can Sustain the Activation of your gadget skates for up to 1 minute." | when:sustain · ending:sustained · ending:duration | The activation can be Sustained for up to 1 minute; it ends when not Sustained | nothing |  | ☐ |
| GAD-15g | "the first time you Sustain the Activation each turn, you gain the effects of the activation again" | when:sustain · economy:once-per-round · effect:self-move | From the next turn, the first Sustain each turn moves the user up to twice its Speed in the last direction, with GAD-15c and GAD-15d again | nothing |  | ☐ |

### GAD-16 Galvasphere

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-16a | "Activate 2 (manipulate)" | when:cast · economy:requires | The use costs 2 actions with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf, ZZ Inv — Weapon L7: Galvasphere worn on the belt and used → "Galvasphere must be held in a hand to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-16b | "inserting it into an adjacent intact Medium or Small humanoid corpse" | reach:object · reach:filtered · economy:requires | The use is refused without an adjacent intact Medium or Small humanoid corpse (a dead token or a corpse the GM names) | nothing |  | ☐ |
| GAD-16c | "the corpse animates as a galvaheart zombie for 1 minute" | effect:summon · ending:duration | A galvaheart zombie appears in the corpse's space for 1 minute, then is removed | nothing |  | ☐ |
| GAD-16d | "The galvaheart zombie has the statistics of a zombie shambler except that it's a construct instead of an undead, isn't unholy, can't be harmed by vitality energy, and is the same size as the corpse (Medium or Small)." | effect:summon · effect:resistance · effect:size | The zombie is a zombie shambler with the construct trait in place of undead, no unholy trait, immunity to vitality damage, and the corpse's size | nothing |  | ☐ |
| GAD-16e | "The zombie is your minion and performs the actions you choose when you Command it." | reach:minion · economy:minion-actions | The zombie has the minion trait; it acts only when the user Commands it | nothing |  | ☐ |
| GAD-16f | "If you don't Command it, it takes no action" | economy:minion-actions | An uncommanded turn gives the zombie no actions | nothing |  | ☐ |

### GAD-17 Gecko Pads

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-17a | "Activate 2 (manipulate)" | when:cast · economy:requires | The use costs 2 actions with manipulate, refused unless the pads are worn (`worngloves`) | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf: worn gecko pads were used and spent. Control (the same `usage` stage): a worn gadget not worn is refused, as the goggles were. | ✅ |
| GAD-17b | "The pads give you a climb Speed equal to your Speed as long as your hands are free." | reach:self · effect:speed | A climb Speed equal to the land Speed, only while both hands hold nothing | module: an inline effect, `BaseSpeed` climb = the land Speed, predicated on `hands-free:2` | Cloud, world pf: with the warhammer in one hand, no climb Speed; with both hands free, climb 25 = land 25. | ✅ |
| GAD-17c | "The climb Speed lasts for 10 minutes." | ending:duration | 10 minutes (standard), 1 hour (greater) | nothing | Cloud, world pf: the standard pads' effect lasted 10 minutes; the greater entry carries 1 hour. | ✅ |

### GAD-18 Gravity Inverter

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-18a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check; `category: other` | Cloud, world pf, ZZ Inv — Weapon L7: Gravity Inverter worn on the belt and used → "Gravity Inverter must be held in a hand to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-18b | "you can either place it in an adjacent space or toss it up to 30 feet away" | effect:range | The area's centre is aimed adjacent or up to 30 feet away | nothing |  | ☐ |
| GAD-18c | "creating a 10-foot-radius, 40-foot-tall cylinder of unstable gravity that lasts for 4 rounds" | reach:area/cylinder · area:lingering · ending:duration | A lingering cylinder, 10-foot radius and 40 feet tall, for 4 rounds | partial: `@Template[cylinder;distance:10]` button — placed by hand, no height, nothing lingers |  | ☐ |
| GAD-18d | "All creatures and objects in the area when a gravity inverter is activated, who enter the area, or who begin their turn in the area float upward 10 feet, stopping harmlessly if they collide with a solid object or reach the top of the cylinder." | when:cast · when:on-entering · when:turn-start · effect:elevation/lift | At activation, on entering and at each turn start inside, a creature rises 10 feet, capped at the cylinder's 40-foot top | nothing |  | ☐ |
| GAD-18e | "While floating, a creature is Off-Guard and can't move unless they Push Off a surface or Fly." | effect:condition · effect:forbid · ending:leaves-area | A floating creature is off-guard, and every move action but Push Off and Fly is refused | nothing |  | ☐ |
| GAD-18f | "Pushing Off is a single action that has the move trait, allowing the creature to move half its Speed in a straight line through the area" | economy:granted-action · effect:self-move | A floating creature has a 1-action Push Off (move) that moves it half its Speed in a straight line | nothing |  | ☐ |
| GAD-18g | "At the end of the duration, this gravity well fades—all creatures floating fall to the ground, taking falling damage as appropriate." | effect:elevation/fall · effect:damage | When the 4 rounds end, every floating creature drops to the ground and takes falling damage for the height | nothing |  | ☐ |
| GAD-18h | "Creatures who can fly are immune to this fall damage." | reach:filtered · effect:resistance | A creature with a fly Speed takes no falling damage from GAD-18g | nothing |  | ☐ |

### GAD-19 Impact Foam Chassis

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-19a | "While you're wearing an impact foam chassis wrapped around your body, it Activates automatically whenever you fall at least 10 feet" | when:falls · economy:requires | A worn chassis (`worngarment`) is used by itself, at no action, when its wearer falls 10 feet or more; an unworn one does nothing | nothing — no fall event reaches a consumable |  | ☐ |
| GAD-19b | "The impact foam decreases the falling damage by up to the listed amount, taking damage equal to the amount of falling damage the foam reduced." | effect:damage-reduced | The fall's damage is cut by up to 20 (lesser), 50 (moderate), 100 (greater), 200 (major); the foam takes the amount it cut | nothing |  | ☐ |
| GAD-19c | "If this is enough to destroy the foam, it disperses immediately." | ending:zero-hp | Foam brought to 0 Hit Points by the fall leaves nothing behind | nothing |  | ☐ |
| GAD-19d | "if the foam has any Hit Points remaining, it remains surrounding you for up to 1 minute" | ending:duration · effect:hold/hazard | Foam with Hit Points left surrounds the wearer for up to 1 minute, with 20 / 40 / 100 / 200 Hit Points by tier, less what the fall took | nothing | **Ruling:** the major tier's text says "A greater impact foam chassis prevents up to 200"; read as the major's own numbers | ☐ |
| GAD-19e | "While you're surrounded in foam, you are Immobilized and have standard cover against other creatures, and other creatures have standard cover against you." | effect:condition · effect:cover | Immobilized, and standard cover both ways, while the foam stands | partial: link to Immobilized — nothing applies it |  | ☐ |
| GAD-19f | "The foam has an Escape DC of 15; a creature can also remove it by spending three Interact actions." | effect:hold/hazard · ending:interact | The wearer may Escape against DC 15; three Interact actions by any creature also remove it | partial: link to Escape — no DC is set |  | ☐ |
| GAD-19g | "You or others can also attack the foam (the foam has an AC of 12), which disperses if reduced to 0 Hit Points." | effect:hold/hazard · ending:zero-hp | The foam can be attacked at AC 12 and ends at 0 Hit Points | nothing |  | ☐ |

### GAD-20 Instant Spy

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-20a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf, ZZ Inv — Weapon L7: Instant Spy worn on the belt and used → "Instant Spy must be held in a hand to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-20b | "Once you have activated the instant spy, it surreptitiously begins recording all the sounds around it for an hour." | effect:gm-note · ending:duration | The GM is whispered where and when the recording started, and when its hour ends | nothing |  | ☐ |
| GAD-20c | "The GM determines exactly what the instant spy can hear and record" | — | The GM decides what was recorded | nothing — the GM's call |  | — |
| GAD-20d | "When the recording is complete, once within the next 24 hours, you or another creature can use an Interact action to play back the stored audio in its entirety, after which the gem crumbles to dust." | economy:granted-action · ending:spent | Once the hour is done, one Interact plays the recording back (a GM note); then the spy is gone | nothing |  | ☐ |
| GAD-20e | "If no one plays the recorded sounds back within 1 day, the gem crumbles into dust anyway." | ending:duration | The playback is refused once 24 hours have passed | nothing |  | ☐ |

### GAD-21 Krasovnatype

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-21a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless held in two hands | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf, ZZ Inv — Weapon L7: Krasovnatype worn on the belt; and held in one hand → the two-hand refusal and used → "Krasovnatype must be held in both hands to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-21b | "When you touch the front of the glass or hold it near a living creature within your reach, an image of that creature's aura is imprinted on the glass." | reach:single · reach:filtered · effect:range | The use takes one living creature within reach; a non-living one is refused | nothing | Cloud, world pf, ZZ Inv — Weapon L7 with Krasovnatype (`content/vanilla/krasovnatype.json`, `requires` one target within 5 feet, not a construct or undead): the adjacent living copy of ZZ Conditions Fixture → used and bound; the construct companion → "can't target a creature that is construct, undead", the gadget kept. | ✅ |
| GAD-21c | "Once a krasovnatype has an image on it, you can't use the glass plate on another creature." | — | The plate is bound to that one creature | nothing needed — the plate is spent by the use | Cloud, world pf: the use left "Krasovnatype plate bound to its creature" on the user, carrying pf2e's TokenMark on that one creature's token (`marksTarget`). | ✅ |
| GAD-21d | "If you are trained in Occultism, you can look at the image and learn if the associated creature has innate, prepared, or spontaneous spellcasting, along with the tradition of that casting and the highest rank of spells they can cast." | effect:info · economy:requires | A user trained in Occultism is whispered the target's spellcasting entries — their kind, tradition and highest rank; an untrained user learns nothing | nothing | Cloud, world pf: trained in Occultism, the user was whispered "what ZZ Moritype Target can cast: ZZ Innate — innate, occult, highest rank 5" (`tell-spellcasting`). Control: untrained, nothing (as for Moritype). | ✅ |
| GAD-21e | "Referencing the image grants a +1 item bonus to any Recall Knowledge check regarding the creature." | effect:bonus | +1 item bonus to the user's Recall Knowledge checks about that creature | nothing | Cloud, world pf: pf2e's Recall Knowledge (Occultism) with the bound creature targeted carried "Krasovnatype plate bound to its creature +1" (item); with another creature targeted, nothing; before the use, nothing. pf2e's Recall Knowledge names no target, so a check stage (`lib/target-marks.mjs`) adds the roller's marks on the one creature targeted. | ✅ |

### GAD-22 Maelstromic Destabilizer

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-22a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf: held in one hand, the destabilizer was used and spent. | ✅ |
| GAD-22b | "For the next minute, the creature holding the gadget gains resistance 2 to spirit damage" | reach:self · effect:resistance · ending:duration | The holder gains spirit resistance 2 (lesser), 5 (moderate), 10 (major) for 1 minute | module: a self written-out effect, Resistance spirit 2 / 5 / 10 by tier, 1 minute | **Ruling:** the holder is the creature that activated it, fixed at activation, since the use deletes the item Cloud, world pf: moderate → the holder's resistances read [] before and spirit 5 after, for 1 minute. | ✅ |
| GAD-22c | "while all creatures not immune to spirit damage in a 10-foot type:emanation gains weakness 2 to spirit damage" | reach:area/emanation · area:aura/region · reach:filtered · when:while-inside · effect:weakness · ending:leaves-area | For the minute, every other creature not immune to spirit damage inside a 10-foot emanation that moves with the holder has spirit weakness 2 / 5 / 10, gained on entering and lost on leaving; the holder never has it | partial: `@Template[type:emanation;distance:10]` button — no weakness | **Ruling:** the holder is outside its own weakness ("weakening those same bonds to every other nearby creature"), and the weakness follows the moving emanation | ☐ |

### GAD-23 Material Essence Disruptor

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-23a | "Activate 2 (manipulate)" | when:cast · economy:requires | The use costs 2 actions with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf: held in one hand, the material essence disruptor was used and spent. | ✅ |
| GAD-23b | "Attempt to counteract an active arcane or primal spell within 30 feet" | reach:single · reach:filtered · effect:range | The use targets one active arcane or primal spell effect within 30 feet (lesser), 40 (moderate), 60 (greater), 90 (major); a divine or occult spell is refused | module: as GAD-12b with `traditions: [arcane, primal]` | Cloud, world pf: the card offered Spell Effect: Ant Haul and not Heroism, beside it on the same creature. | ✅ |
| GAD-23c | "with a +7 counteract modifier and a counteract rank of 2" | check:counteract | A counteract check at +7 rank 2 (lesser), +13 rank 4 (moderate), +18 rank 6 (greater), +24 rank 8 (major); the effect ends on a counteract | nothing | Cloud, world pf: +7 rank 2 rolled 17 against DC 15 (success) and ended the rank-3 Ant Haul. Control: GAD-12c's failure left its effect. | ✅ |

### GAD-24 Moritype

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-24a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check; the greater is `category: other` | Cloud, world pf, ZZ Inv — Weapon L7: Moritype worn on the belt and used → "Moritype must be held in a hand to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-24b | "The moritype creates an image in the same way as a krasovnatype" | reach:single · effect:info | As GAD-21b and GAD-21d: one creature within reach, and its spellcasting told to a user trained in Occultism | nothing | Cloud, world pf, ZZ Inv — Weapon L7 with Moritype (`content/vanilla/moritype*.json`: `requires` one target within 5 feet, not a construct or undead; a `tell-spellcasting` rider predicated on Occultism trained): at a target 10 feet away → "needs one creature within 5 feet targeted", kept; at the construct companion → "can't target a creature that is construct, undead", kept. Trained in Occultism, the user was whispered "ZZ Innate — innate, occult, highest rank 5". Control: untrained, nothing whispered. | ✅ |
| GAD-24c | "If used on a living creature, that creature must attempt a will save." | reach:filtered · check:save | A living target rolls Will, DC 27 (standard) or 35 (greater) | partial: `@Check[will;dc:27/35]` button — rolled by hand | Cloud, world pf: an adjacent copy of ZZ Conditions Fixture rolled "Will … (DC 27)" on each use. | ✅ |
| GAD-24d | "The creature is unaffected." | check:save | Critical success: nothing | nothing needed | Cloud, world pf: given +20 Will, a natural 20 → critical success → no effect, nothing refused. | ✅ |
| GAD-24e | "If the creature has any innate, prepared, or spontaneous spells, they're unable to Cast a Spell of their highest-ranked slot for 1 round." | effect:forbid · ending:duration | Success: for 1 round the target's casts of its highest spell rank are refused | nothing | Cloud, world pf: success → "Moritype: its highest spell rank" forbidding rank 5; casting its rank-5 Breath of Life → "can't use Breath of Life: … forbids it"; ranks 3 and 4 allowed through the same stage. | ✅ |
| GAD-24f | "Cantrips and focus spells are unaffected." | effect:forbid | Cantrips and focus spells are never refused by this effect | nothing | Cloud, world pf: under each of the three effects, a cantrip passed the cast stage (`forbidsRanks` never refuses a cantrip or a focus spell). | ✅ |
| GAD-24g | "As success, except they can't cast the 2 highest ranks they have available." | effect:forbid · ending:duration | Failure: its two highest ranks are refused for 1 round | nothing | Cloud, world pf: failure → ranks 5 and 4 refused, 3 allowed. | ✅ |
| GAD-24h | "As success, except they can't cast any spells other than cantrips and focus spells." | effect:forbid · ending:duration | Critical failure: every spell but cantrips and focus spells is refused for 1 round | nothing | Cloud, world pf: critical failure → every rank refused (3, 4 and 5 all), the cantrip allowed. | ✅ |

### GAD-25 Nap Gas Dispenser

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-25a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check; `category: other` | Cloud, world pf: held in one hand, the dispenser was used and spent. | ✅ |
| GAD-25b | "you can either place it in an adjacent space or toss it up to 30 feet away" | effect:range | The burst's centre is aimed adjacent or up to 30 feet away | module: `areaTargeting` burst, `range: 30` | Cloud, world pf: the burst's centre was aimed 25 feet off and placed. Control: area targeting's range check refuses farther (the setting's own, driven for spells). | ✅ |
| GAD-25c | "the metallic canister instantly disperses knockout gas in a 15-foot type:burst" | reach:area/burst | A 15-foot burst catches the creatures in it at the use | partial: `@Template[type:burst;distance:15]` button — placed by hand | Cloud, world pf: a 15-foot burst caught six creatures — D2, D3, D4 and three party fixtures — and listed a dead one as not targeted. | ✅ |
| GAD-25d | "Creatures in the area must attempt a fortitude save" | check:save | Each creature caught rolls Fortitude DC 23 from the card | module: a Fortitude `save` at DC 23 for each creature caught | Cloud, world pf: each caught creature rolled Fortitude against DC 23 on its own — and, after the consumable fix, every one of them: the item, deleted after the first, is rebuilt from the copy its card carries. | ✅ |
| GAD-25e | "This is a poison and incapacitation effect." | effect:trait-gained | The save carries the poison and incapacitation traits: immunity to poison stops it, and incapacitation's degree step applies to a creature above twice the item level | module: the save's `traits: [poison, incapacitation]` (new) — a creature immune to one is not asked, the rest reach pf2e's check | Cloud, world pf: D2 given immunity to poison rolled nothing ("immune to poison and does not save"). **Ruling:** pf2e steps the degree for a creature of higher level than a non-spell effect (Player Core) — the level-8 dummies against the level-7 gadget had a critical failure become a failure and a failure become a success, as the message's adjustment says. Control: D2 without the immunity rolled. | ✅ |
| GAD-25f | "The creature takes a –2 status penalty to Perception checks and is Slowed 1 for 1 round." | effect:penalty · effect:condition · ending:duration | Success: −2 status to Perception and slowed 1, for 1 round | nothing | Cloud, world pf: D4's success (stepped up from a failure) → Nap Gas: Groggy (−2 status to Perception) and slowed 1, each 1 round. | ✅ |
| GAD-25g | "The creature is slowed 1 for 1 minute." | effect:condition · ending:duration | Failure: slowed 1 for 1 minute | nothing | Cloud, world pf: D3's failure (stepped up from a critical failure) → slowed 1 for 1 minute. | ✅ |
| GAD-25h | "At the end of their next turn, they fall Prone and fall Unconscious for 1 minute." | when:turn-end · effect:condition · ending:duration | Failure: at the end of the creature's next turn it becomes prone and unconscious for 1 minute | module: a Falling Asleep effect carrying `turn-end` riders (prone; unconscious for 1 minute; then it ends itself) | Cloud, world pf, in combat: D3 stayed awake through its own turn and at the end of it fell prone and unconscious (1 minute), the Falling Asleep effect gone. Control: D4, which succeeded, never got it. | ✅ |
| GAD-25i | "A creature can Interact to shake the creature awake as normal, but this doesn't shorten the duration of the slowed condition." | ending:interact | One Interact by an adjacent creature ends the unconsciousness; slowed keeps its own duration | nothing |  | ☐ |
| GAD-25j | "As failure, but the creature is slowed 1 for 1 hour and it takes three Interact actions to wake them." | effect:condition · ending:duration · ending:interact | Critical failure: slowed 1 for 1 hour, prone and unconscious at its next turn end, and three Interacts to wake it | nothing |  | ☐ |

### GAD-26 Periscopic Viewfinder

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-26a | "Activate 1 Interact" | when:cast · economy:requires | The use costs 1 action (Interact, manipulate), refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf, ZZ Inv — Weapon L7: Periscopic Viewfinder worn on the belt and used → "Periscopic Viewfinder must be held in a hand to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-26b | "This reveals the area around you up to 30 feet in a burst of light, including objects and areas that aren't in your line of sight." | reach:area/emanation · reach:unseen · effect:info | The user is shown the 30 feet around it, past walls: the GM is whispered to describe it, and the hidden tokens within 30 feet are listed to the GM | nothing |  | ☐ |
| GAD-26c | "This doesn't grant you any additional information that couldn't otherwise be gathered by your senses." | — | Nothing beyond what the user's senses could tell | nothing — the GM's call |  | — |

### GAD-27 Portable Seal

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-27a | "Activate 2 (manipulate)" | when:cast · economy:requires | The use costs 2 actions with manipulate, refused unless held in two hands | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf, ZZ Inv — Weapon L7: Portable Seal (Lesser) worn on the belt; and held in one hand → the two-hand refusal and used → "Portable Seal (Lesser) must be held in both hands to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-27b | "The design covers a 5-foot type:burst when unfolded" | reach:area/burst · area:placed-only · area:lingering | A lingering 5-foot burst, catching nobody at the use | partial: `@Template[type:burst;distance:5]` button — placed by hand, nothing lingers | **Ruling:** the text gives no duration or range; the seal is placed within reach and lasts until the encounter ends (or 1 minute outside one) | ☐ |
| GAD-27c | "must be unfolded into an area free of major obstructions such as rocks or hostile creatures" | area:clear-space | A placement over a hostile creature or a wall is refused and the user aims again | nothing |  | ☐ |
| GAD-27d | "When a creature with the summoned trait attempts to enter the seal's area or make a melee Strike against a creature in that area, the summoned creature must attempt a will save." | when:on-entering · when:attack-declared · reach:filtered · check:save | Only a summoned creature, as it tries to move in or to make a melee Strike at a creature inside, rolls Will — DC 20 (lesser), 28 (moderate), 36 (major) — before the action resolves | partial: `@Check[will;dc:20/28/36]` button — by hand |  | ☐ |
| GAD-27e | "The action occurs normally, and the creature is immune to the effects of this portable seal this round." | economy:once-per-round | Success: the action goes ahead, and that seal asks this creature nothing more this round | nothing |  | ☐ |
| GAD-27f | "The movement or Strike is disrupted, but the creature is immune to further effects of the portable seal this round." | effect:disrupt · economy:once-per-round | Failure: the move or Strike is disrupted (it fails, the action is spent), and the creature is immune for the round | nothing |  | ☐ |
| GAD-27g | "The movement or Strike is disrupted." | effect:disrupt | Critical failure: disrupted, with no immunity | nothing |  | ☐ |

### GAD-28 Quartz-Coil Rail Transport

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-28a | "Activate 2 (manipulate)" | when:cast · economy:requires | The use costs 2 actions with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check; `category: other` | Cloud, world pf, ZZ Inv — Weapon L7: Quartz-Coil Rail Transport (Lesser) worn on the belt and used → "Quartz-Coil Rail Transport (Lesser) must be held in a hand to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-28b | "You instantly transport yourself and any items you're wearing and holding from your current space to an unoccupied space up to 20 feet away that you can see." | reach:self · effect:teleport · effect:range | The user teleports to an unoccupied space it can see up to 20 feet (lesser), 40 (moderate), 60 (greater), 80 (major) away; an occupied, unseen or farther space is refused | nothing | Cloud, world pf, ZZ Inv — Weapon L7 with Quartz-Coil Rail Transport (Lesser) (`blink`, `content/vanilla/quartz-coil-rail-transport-*.json`): a space 30 feet away → "can teleport 20 feet; that space is 30 feet away. Aim again."; a dummy's square → "can't teleport into an occupied space"; a free square behind a wall → "can't see that space"; a free square 10 feet away in sight → teleported there, unanimated. | ✅ |
| GAD-28c | "If this would bring another creature with you—even if you're carrying it in an extradimensional container—the teleportation fails." | economy:requires · effect:tether | A user carrying another creature (in hand, worn, or in an extradimensional container) stays put | nothing |  | ☐ |
| GAD-28d | "You and all creatures in a line between your original location and your destination take 2[electricity]" | reach:area/line · effect:damage | A line from the start space to the destination catches the user and every creature in it, each taking electricity damage with no save: 2 (lesser), 4 (moderate), 6 (greater), 8 (major) | partial: `@Damage[2/4/6/8[electricity]]` button — applied by hand | Cloud, world pf: the line from the start to the destination caught the user and the dummy standing on it — 2 electricity each, no save; a dummy 10 feet off the line took nothing. On a diagonal path the dummy it crossed took 2 and the one it passed did not. | ✅ |

### GAD-29 Smoke Fan

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-29a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf: held in one hand, the smoke fan was used and spent. | ✅ |
| GAD-29b | "The smoke fills a 5-foot radius." | reach:area/emanation · area:lingering | A lingering cloud of 5-foot radius (standard) or 20-foot (greater), around the user's space where it stood at the use | module: a lingering emanation around the user's space, 5 feet (standard) or 20 (greater) | **Ruling:** the text names no point; the cloud is centred on the user and stays where it was placed, it does not follow Cloud, world pf: "Smoke Fan: Smoke", a 5-foot emanation, formed around the user's space. | ✅ |
| GAD-29c | "Creatures within the smoke's area are Concealed, and all other creatures are concealed to them." | when:while-inside · effect:concealment · ending:leaves-area | A creature inside is concealed to those outside, and those outside are concealed to it, for as long as it is inside | module: the lingering `inside` concealment and the outside-attack effect *Mist* uses | Cloud, world pf: the user, the dummy and the construct inside each got the smoke's concealing effect. Control: the 1st-level fixture outside got none. | ✅ |
| GAD-29d | "The smoke lasts for 1 minute or until dissipated by a strong wind." | ending:duration · ending:dismiss | The cloud ends after 1 minute; the GM may end it early for a strong wind | nothing | Cloud, world pf: the cloud's lingering duration is 1 minute; the GM ends it early by deleting it, as any area. | ✅ |

### GAD-30 Spring-Loaded Net Launcher

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-30a | "Activate 1 Interact" | when:cast · economy:requires | The use costs 1 action (Interact, manipulate), refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf, ZZ Inv — Weapon L7: Spring-Loaded Net Launcher worn on the belt and used → "Spring-Loaded Net Launcher must be held in a hand to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-30b | "it fires an unattached net requiring only a single hand, and at a greater distance" | economy:requires | One free hand is enough to fire it | nothing | Cloud, world pf, ZZ Inv — Weapon L7: the launcher held in one hand, the other hand free, fired (its usage, `held-in-one-hand`); stowed it was refused (GAD-30a). | ✅ |
| GAD-30c | "you make a ranged attack roll against a Medium or smaller creature, but you can target a creature up to 60 feet away, instead of only 20 feet away" | check:attack · reach:single · reach:filtered · effect:range | The use rolls a ranged attack against one Medium or smaller target up to 60 feet away; a Large target or a farther one is refused | nothing | Cloud, world pf (`content/vanilla/spring-loaded-net-launcher.json`: `contest` with `statistic: weapon:simple:ranged` against AC; `requires` one target within 60 feet no larger than Medium): at a Medium dummy 30 feet away → "Net launcher DC 10 … Dexterity +0, Expert +11", a ranged attack with simple weapon proficiency. Controls: at 65 feet → "needs one creature within 60 feet targeted"; the dummy made Large → "needs one target no larger than Medium"; neither rolled. | ✅ |
| GAD-30d | "The net trap otherwise functions as an unattached Net." | effect:condition · effect:hold/condition | On a hit the target suffers what an unattached Net does (its conditions and its Escape, as pf2e's Net item says) | partial: link to the Net item — nothing applies it | Cloud, world pf: a hit → "Netted (Escape DC 16)", off-guard, land Speed 25 → 15, and an "Escape Spring-Loaded Net Launcher" action; using it (a 20) removed the net, the off-guard and the penalty. A critical hit → also immobilized. A natural 1 (a miss) → nothing. | ✅ |

### GAD-31 Static Muscular Relay

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-31a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf: held in one hand, the relay was used and spent. | ✅ |
| GAD-31b | "you gain a +2 circumstance bonus to Reflex saves and AC for 1 minute" | reach:self · effect:bonus · ending:duration | +2 circumstance to AC and Reflex for 1 minute | module: pf2e's *Effect: Static Muscular Relay* | Cloud, world pf: AC 19 → 21 and Reflex +11 → +13 for 1 minute. | ✅ |
| GAD-31c | "or until you are hit by an attack or fail a Reflex saving throw, whichever happens first" | when:strike-received · when:save-made · ending:spent | The effect ends at the first attack that hits the holder, or the first failed (or critically failed) Reflex save | module: the effect carries a `strike-received` rider (hit) and a `save-made` rider (failure on `rider:save:reflex`, a new option read from the save's domains), each expiring it | Cloud, world pf: a missed Strike left it; the next Strike that hit ended it. A fresh one survived a successful Reflex save and a failed Fortitude save, and ended at a failed Reflex save. | ✅ |

### GAD-32 Tangibility Resonator

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-32a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless held in one hand | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf: held in one hand, the resonator was used and spent. | ✅ |
| GAD-32b | "When activated, one incorporeal creature within 15 feet must attempt a fortitude saving throw." | reach:single · reach:filtered · effect:range · check:save | The use targets one incorporeal creature within 15 feet (another is refused), which rolls Fortitude DC 19 (lesser), 27 (moderate), 35 (major) | module: `requires` `targetTraits: [incorporeal]` and `targetWithin: 15` (a trait requirement now goes on to the others); a Fortitude `save` at the tier's DC | Cloud, world pf: the dummy rolled Fortitude against DC 19. Controls: a target that was not incorporeal was refused; an incorporeal one 60 feet away was refused "within 15 feet"; neither spent the gadget. | ✅ |
| GAD-32c | "The target is unaffected." | check:save | Success: nothing | nothing needed | Cloud, world pf: a success (19) and a critical success (29) against DC 19 left the dummy free. | ✅ |
| GAD-32d | "The target is Immobilized for 1 round." | effect:condition · ending:duration | Failure: immobilized for 1 round | partial: link to Immobilized — nothing applies it | Cloud, world pf: a failure (17) → Tangibility Resonator (Lesser): Immobilized, 1 round. | ✅ |
| GAD-32e | "The target is immobilized and Off-Guard for 1 round." | effect:condition · ending:duration | Critical failure: immobilized and off-guard for 1 round | partial: links — nothing applies them | Cloud, world pf: a critical failure (15 on a natural 1) → immobilized and off-guard, each 1 round. | ✅ |

### GAD-33 Vanishing Shocker

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-33a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless held in one hand | module: `api.usage` (a gadget held in one hand); pf2e: the item's own action cost and traits | Cloud, world pf, ZZ Inv — Weapon L7 with Vanishing Shocker (Lesser): stowed → "must be held in a hand to be used", no field, the gadget kept. Control: held in one hand → used and consumed. | ✅ |
| GAD-33b | "the cube floats above your head, creating a field of invisible electricity in a 10-foot type:emanation that lasts for 1 round" | reach:area/emanation · area:aura/region · ending:duration | A 10-foot emanation around the user, moving with it, for 1 round (every tier) | module: `content/vanilla/vanishing-shocker-*.json` — a lingering emanation that follows its user (`followsCaster`), 1 round | Cloud, world pf, ZZ Inv — Weapon L7 with Vanishing Shocker (Lesser): a 10-foot emanation ("Vanishing Shocker's field") around the user; the user moved 30 feet and the field's base moved from x 2700 to 2100 with it; in an encounter it was there at the dummy's turn and gone at the next round. | ✅ |
| GAD-33c | "You and creatures within the emanation are Concealed." | when:while-inside · effect:concealment · ending:leaves-area | The user and every creature inside are concealed while inside | module: `content/vanilla/vanishing-shocker-*.json` — a lingering emanation that follows its user (`followsCaster`) — `inside: concealed` | Cloud, world pf, ZZ Inv — Weapon L7 with Vanishing Shocker (Lesser): the user concealed inside; the dummy concealed after entering and not once the field had moved off it. Control: the dummy before entering, not concealed. | ✅ |
| GAD-33d | "Creatures that enter or start their turn within the area must attempt a reflex save." | when:on-entering · when:turn-start · check:save | A creature entering or starting its turn inside rolls Reflex, DC 22 (lesser), 27 (moderate), 33 (greater), 38 (major) | module: `content/vanilla/vanishing-shocker-*.json` — a lingering emanation that follows its user (`followsCaster`) — `events: tokenMoveIn, tokenTurnStart`, Reflex DC 22 / 27 / 33 / 38 | Cloud, world pf, ZZ Inv — Weapon L7 with Vanishing Shocker (Lesser): entering → "Reflex … (DC 22)"; starting its turn inside → another Reflex save. Control: a creature outside rolled nothing; on a natural 20 at entry, no condition. | ✅ |
| GAD-33e | "The target is Off-Guard for 1 round." | effect:condition · ending:duration | Failure: off-guard for 1 round | module: `content/vanilla/vanishing-shocker-*.json` — a lingering emanation that follows its user (`followsCaster`) | Cloud, world pf, ZZ Inv — Weapon L7 with Vanishing Shocker (Lesser): a 15 (failure by 7) → off-guard only. | ✅ |
| GAD-33f | "The target is Clumsy 1 and off-guard for 1 round." | effect:condition · ending:duration | Critical failure: clumsy 1 and off-guard for 1 round | module: `content/vanilla/vanishing-shocker-*.json` — a lingering emanation that follows its user (`followsCaster`) | Cloud, world pf, ZZ Inv — Weapon L7 with Vanishing Shocker (Lesser): a 1 (critical failure) → off-guard and clumsy 1, both for 1 round. | ✅ |

### GAD-34 Wind-Up Cart

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| GAD-34a | "Activate 1 (manipulate)" | when:cast · economy:requires | The use costs 1 action with manipulate, refused unless held in two hands | partial: `consume()` posts the card — no action cost, no usage check | Cloud, world pf, ZZ Inv — Weapon L7: Wind-Up Cart worn on the belt; and held in one hand → the two-hand refusal and used → "Wind-Up Cart must be held in both hands to be used", no card, the gadget kept. Control: carried as its usage says, the same gate (`api.usage.unmetUsage`) answered nothing. **Ruling:** the action count is the table's, as for every pf2e use; the module refuses only what the gadget's usage forbids. | ✅ |
| GAD-34b | "It can be loaded with up to 4 Bulk of items." | effect:placed-object | The cart carries up to 4 Bulk; more is refused | nothing |  | ☐ |
| GAD-34c | "while riding the cart, a creature gains two actions at the start of each of its turns, instead of three" | when:turn-start · when:mounted · effect:condition | A creature riding the cart has one action fewer each turn it starts riding | nothing |  | ☐ |
| GAD-34d | "Once activated, the cart moves forward at a speed of 30 feet per round on your turn for up to 1 minute." | effect:placed-object · effect:object-moved · ending:duration | The cart is placed beside the user facing a chosen direction and moves 30 feet forward on each of the user's turns for 1 minute, carrying its rider and load | nothing |  | ☐ |
| GAD-34e | "If it strikes an obstruction, it attempts to continue its movement, pushing with an Athletics bonus of +5, once per round." | check:skill · economy:once-per-round | Blocked, the cart rolls Athletics at +5 once per round to push on (against the obstruction's DC, the GM's call) | nothing |  | ☐ |
| GAD-34f | "The wind-up cart has AC 15, Hardness 2, 24 Hit Points, and a Break Threshold of 12." | effect:placed-object · effect:hardness | The placed cart has AC 15, Hardness 2, 24 Hit Points and Broken Threshold 12 | nothing |  | ☐ |
| GAD-34g | "After its 1-minute duration completes, the cart collapses back into scrap." | ending:duration | After 1 minute the cart is removed | nothing |  | ☐ |

## Rulings

- **GAD-04f** — The Aetheric Irritant's "immune to all aetheric irritants" is shared across every tier and every
  user's irritant: one immunity marker keyed to the family, for 24 hours of world time. Listed here for the owner
  to overrule.
- **GAD-07d** — Chameleon Suit's "as long as you stay still": a move ends that Hide (as Sneak's own rules would), not
  the suit's duration. Listed here for the owner to overrule.
- **GAD-11c** — Electromuscular Stimulator: the attacher is recorded at the 1-minute attachment; with none recorded,
  the wearer's own Crafting rolls. The DC is the level-based DC for the wearer's level, which pf2e's
  `dc:@self.level` gets wrong. Listed here for the owner to overrule.
- **GAD-14f** — Flare Beacon (moderate and up): the Fortitude save is owed once per creature per beacon — at the
  lighting for those within the radius, or when a creature first comes within it. Listed here for the owner to
  overrule.
- **GAD-19d** — The major Impact Foam Chassis's text names "A greater impact foam chassis"; read it as the major's
  own numbers (200 falling damage, 200 Hit Points). Listed here for the owner to overrule.
- **GAD-22b, GAD-22c** — Maelstromic Destabilizer: "the creature holding the gadget" is the creature that activated
  it, fixed at activation (the use deletes the item, so nobody holds it afterwards). The holder takes the resistance
  and never the weakness ("every other nearby creature"); the weakness is held by creatures inside a 10-foot
  emanation that moves with the holder, gained on entering and lost on leaving. Listed here for the owner to
  overrule.
- **GAD-27b** — Portable Seal: the text gives no range and no duration; it is placed within reach and lasts until
  the encounter ends, or 1 minute outside one. Listed here for the owner to overrule.
- **GAD-29b** — Smoke Fan: the text names no point; the cloud is centred on the user's space at the use and stays
  there — it does not follow the user. Listed here for the owner to overrule.
- **GAD-33d** — Vanishing Shocker: the user is not saved against its own field (it is concealed, as the text says
  "You and creatures within"), and the field moves with the user for its round. Listed here for the owner to
  overrule.
