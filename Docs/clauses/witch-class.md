# Clauses — Witch: the class

*The Witch class item, its class features from 1st to 19th level, the general familiar rules it builds on (Archives of Nethys' *Familiars* pages), the Familiar and Pet feats, and Refocus — 19 items, broken into **clauses**. The witch's familiar is pf2e's own familiar actor, kept like a Dependent (`Docs/adr/0009`); Refocus restores a Focus Point for every class (`Docs/adr/0010`). Every clause starts ☐.*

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
| ☐ | 144 |
| ✅ | 20 |
| ⚠️ | 0 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 14 |
| **Total** | **178** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| WIT-01 | `class:witch` | Witch (the class): key attribute, Hit Points, key terms, initial proficiencies, progression, spells per day | pf2e · aon:witch |
| WIT-02 | `witch-spellcasting` | Witch Spellcasting (1st) | pf2e |
| WIT-03 | `patron` | Patron (1st) | pf2e |
| WIT-04 | `familiar-witch` | Familiar (Witch) (1st) | pf2e · aon:familiars · aon:familiar-abilities-rules · aon:selecting-familiar-abilities |
| WIT-05 | `hex-spells` | Hex Spells (1st) | pf2e · aon:witch |
| WIT-06 | `witch-lessons` | Witch Lessons (1st) | pf2e |
| WIT-07 | `perception-expertise` | Perception Expertise (11th) | pf2e |
| WIT-08 | `reflex-expertise` | Reflex Expertise (9th) | pf2e |
| WIT-09 | `magical-fortitude` | Magical Fortitude (5th) | pf2e |
| WIT-10 | `weapon-expertise` | Weapon Expertise (11th) | pf2e |
| WIT-11 | `expert-spellcaster` | Expert Spellcaster (7th) | pf2e |
| WIT-12 | `defensive-robes` | Defensive Robes (13th) | pf2e |
| WIT-13 | `master-spellcaster` | Master Spellcaster (15th) | pf2e |
| WIT-14 | `will-of-the-pupil` | Will of the Pupil (17th) | pf2e |
| WIT-15 | `legendary-spellcaster` | Legendary Spellcaster (19th) | pf2e |
| WIT-16 | `patrons-gift` | Patron's Gift (19th) | pf2e |
| WIT-17 | `familiar` | Familiar (1st) | pf2e |
| WIT-18 | `pet` | Pet (1st) | pf2e |
| WIT-19 | `refocus` | Refocus | pf2e |

### WIT-01 Witch (the class)

pf2e's own class text is flavour only; the chassis it encodes is quoted from Archives of Nethys.

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-01a | "At 1st level, your class gives you an attribute boost to Intelligence." | effect:class-profile | A new witch's key attribute is Intelligence, its boost applied | pf2e: the class item's `keyAbility: int` |  | ☐ |
| WIT-01b | "Hit Points: 6 plus your Constitution modifier You increase your maximum number of HP by this number at 1st level and every level thereafter." | effect:class-profile · scaling:from-level | Max HP grows by 6 + Con at every level | pf2e: the class item's `hp: 6` |  | ☐ |
| WIT-01c | "Your patron does not take well to being disturbed repeatedly, so you can cast only one spell that has the hex trait each turn;" | economy:one-per-turn | A second hex-trait spell cast in the same turn is refused with a reason (the key-term restatement of WIT-05b) | nothing — pf2e has no per-turn limit; the precedent is `economy/flourish.mjs` (AT-01a), per round and on the action and feat doors only |  | ☐ |
| WIT-01d | "attempts to use a second automatically fail and usually cause your familiar to hiss in displeasure as your patron rejects your call." | effect:disrupt | The refused second hex still costs the actions spent on it and posts that it failed (WIT-05c) | nothing |  | ☐ |
| WIT-01e | "You must use a spellshape action directly before Casting the Spell you want to alter." | when:next-action | A spellshape action arms the next Cast a Spell only | nothing — no witch spellshape is automated; the shape is `when:next-action` (INF-02c, `riders/leap.mjs`) |  | ☐ |
| WIT-01f | "If you use any action (including free actions and reactions) other than Cast a Spell directly after, you waste the benefits of the spellshape action." | when:next-action · ending:spent | Any other action, free action or reaction after the spellshape ends it unused | nothing |  | ☐ |
| WIT-01g | "Any additional effects added by a spellshape action are part of the spell's effect, not of the spellshape action itself." | — | What a spellshape adds travels with the spell's card and riders, not the spellshape's | nothing |  | ☐ |
| WIT-01h | "Trained in Perception" | effect:class-profile | Perception trained at 1st | pf2e: the class item's `perception: 1` |  | ☐ |
| WIT-01i | "Trained in Fortitude Trained in Reflex Expert in Will" | effect:class-profile | Fortitude trained, Reflex trained, Will expert at 1st | pf2e: the class item's `savingThrows` (1, 1, 2) |  | ☐ |
| WIT-01j | "Trained in one skill determined by your patron" | effect:class-profile · effect:proficiency | The patron's skill trained at 1st (WIT-03c) | pf2e: each patron's `ActiveEffectLike` upgrade of its skill to trained |  | ☐ |
| WIT-01k | "Trained in a number of additional skills equal to 3 plus your Intelligence modifier" | effect:class-profile | 3 + Int further skill choices offered | pf2e: the class item's `trainedSkills.additional: 3`, Intelligence added by pf2e's builder |  | ☐ |
| WIT-01l | "Trained in simple weapons Trained in unarmed attacks" | effect:class-profile | Simple and unarmed trained; martial and advanced untrained | pf2e: the class item's `attacks` (simple 1, unarmed 1, martial 0) |  | ☐ |
| WIT-01m | "Untrained in all armor Trained in unarmored defense" | effect:class-profile | Light, medium and heavy armor untrained; unarmored trained | pf2e: the class item's `defenses` |  | ☐ |
| WIT-01n | "Trained in witch class DC" | effect:class-profile · check:class-dc | A witch class DC exists, trained, on Intelligence | pf2e: the class's own class DC, from its key attribute |  | ☐ |
| WIT-01o | "Trained in spell attack modifier Trained in spell DC" | effect:class-profile | Spell attack and spell DC trained at 1st | pf2e: the class item's `spellcasting: 1` |  | ☐ |
| WIT-01p | "You are untrained in anything not listed unless you gain a better proficiency rank in some other way." | — | Nothing else starts trained | pf2e: the class item's zero ranks |  | ☐ |
| WIT-01q | "Your Level Class Features 1 Ancestry and background, attribute boosts, initial proficiencies, patron, familiar, witch spellcasting, hexes 2 Skill feat, witch feat 3 2nd-rank spells, general feat, skill increase 4 Skill feat, witch feat 5 3rd-rank spells, attribute boosts, ancestry feat, magical fortitude, skill increase 6 Familiar ability, skill feat, witch feat 7 4th-rank spells, expert spellcaster, general feat, skill increase 8 Skill feat, witch feat 9 5th-rank spells, ancestry feat, reflex expertise, skill increase 10 Attribute boosts, skill feat, witch feat 11 6th-rank spells, general feat, perception expertise, skill increase, weapon expertise 12 Familiar ability, skill feat, witch feat 13 7th-rank spells, ancestry feat, defensive robes, skill increase, weapon specialization 14 Skill feat, witch feat 15 8th-rank spells, attribute boosts, general feat, master spellcaster, skill increase 16 Skill feat, witch feat 17 9th-rank spells, ancestry feat, skill increase, will of the pupil 18 Familiar ability, skill feat, witch feat 19 General feat, legendary spellcaster, patron’s gift, skill increase 20 Attribute boosts, skill feat, witch feat" | effect:class-profile · scaling:from-level | Each feature arrives on the sheet at its level: Patron, Familiar, Witch Spellcasting and Hexes at 1st, Magical Fortitude 5th, Expert Spellcaster 7th, Reflex Expertise 9th, Perception and Weapon Expertise 11th, Defensive Robes and Weapon Specialization 13th, Master Spellcaster 15th, Will of the Pupil 17th, Legendary Spellcaster and Patron's Gift 19th | pf2e: the class item's `items` grant each feature at its level (Witch Lessons is not among them — a reference feature) |  | ☐ |
| WIT-01r | "Your Level Cantrips 1st 2nd 3rd 4th 5th 6th 7th 8th 9th 10th 1 5 2 2 5 3 3 5 3 2 4 5 3 3 5 5 3 3 2 6 5 3 3 3 7 5 3 3 3 2 8 5 3 3 3 3 9 5 3 3 3 3 2 10 5 3 3 3 3 3 11 5 3 3 3 3 3 2 12 5 3 3 3 3 3 3 13 5 3 3 3 3 3 3 2 14 5 3 3 3 3 3 3 3 15 5 3 3 3 3 3 3 3 2 16 5 3 3 3 3 3 3 3 3 17 5 3 3 3 3 3 3 3 3 2 18 5 3 3 3 3 3 3 3 3 3 19 5 3 3 3 3 3 3 3 3 3 1* 20 5 3 3 3 3 3 3 3 3 3 1*" | effect:spellcasting-entry · scaling:from-level | The witch's prepared entry has 5 cantrips and the table's slots per rank at every level, re-set on a level change (2 1st-rank at 1st; 3 of each rank below the top and 2 of the top on odd levels) | nothing — pf2e's prepared entry and its slot counts are set by hand |  | ☐ |
| WIT-01s | "* The patron conduit class feature gives you a 10th-rank spell slot that works a bit differently from other spell slots." | effect:spellcasting-entry | One 10th-rank slot from 19th (WIT-16) | nothing — see WIT-16 |  | ☐ |
| WIT-01t | "In addition to what you get from your class at 1st level, you have four free boosts to different attribute modifiers." | effect:class-profile | Four free boosts at 1st | pf2e: the character's attribute-boost levels |  | ☐ |
| WIT-01u | "At 5th level and every 5 levels thereafter, you get four free boosts to different attribute modifiers." | effect:class-profile · scaling:from-level | Four boosts at 5, 10, 15, 20 | pf2e: the character's attribute-boost levels |  | ☐ |
| WIT-01v | "If an attribute modifier is already +4 or higher, it takes two boosts to increase it; you get a partial boost, and must boost that attribute again at a later level to increase it by 1." | effect:class-profile | A boost to a +4 attribute is partial; the second one raises it | pf2e: the attribute builder's partial boosts |  | ☐ |
| WIT-01w | "At 2nd level and every 2 levels thereafter, you gain a skill feat ." | effect:class-profile · scaling:from-level | Skill-feat slots at 2, 4 … 20 | pf2e: `skillFeatLevels` |  | ☐ |
| WIT-01x | "You must be trained or better in the corresponding skill to select a skill feat." | economy:requires | A skill feat whose skill is untrained is flagged by pf2e's prerequisite check | pf2e: the feat's prerequisites, shown, not enforced |  | ☐ |
| WIT-01y | "At 2nd level and every 2 levels thereafter, you gain a witch class feat ." | effect:class-profile · scaling:from-level | Class-feat slots at 2, 4 … 20, none at 1st | pf2e: the class item's `classFeatLevels` |  | ☐ |
| WIT-01z | "At 3rd level and every 4 levels thereafter, you gain a general feat ." | effect:class-profile · scaling:from-level | General-feat slots at 3, 7, 11, 15, 19 | pf2e: `generalFeatLevels` |  | ☐ |
| WIT-01aa | "At 3rd level and every 2 levels thereafter, you gain a skill increase." | effect:class-profile · scaling:from-level | Skill increases at 3, 5 … 19 | pf2e: `skillIncreaseLevels` |  | ☐ |
| WIT-01ab | "You can use this increase either to increase your proficiency rank to trained in one skill you're untrained in, or to increase your proficiency rank in one skill in which you're already trained to expert." | effect:class-profile | An increase raises one skill one rank, to expert at most below 7th | pf2e: the skill-increase builder |  | ☐ |
| WIT-01ac | "At 7th level, you can use skill increases to increase your proficiency rank to master in a skill in which you're already an expert, and at 15th level, you can use them to increase your proficiency rank to legendary in a skill in which you're already a master." | effect:class-profile · scaling:from-level | Master from 7th, legendary from 15th | pf2e: the skill-increase builder's rank caps |  | ☐ |
| WIT-01ad | "In addition to the ancestry feat you started with, you gain an ancestry feat at 5th level and every 4 levels thereafter." | effect:class-profile · scaling:from-level | Ancestry-feat slots at 1, 5, 9, 13, 17 | pf2e: `ancestryFeatLevels` |  | ☐ |
| WIT-01ae | "You deal 2 additional damage with weapons and unarmed attacks in which you are an expert. This damage increases to 3 if you're a master and 4 if you're legendary." | effect:class-profile · effect:strike-damage · scaling:from-proficiency | From 13th, +2 damage with simple weapons and unarmed attacks (expert from 11th), +3 at master, +4 at legendary | pf2e: the class grants the shared Weapon Specialization at 13th (tracked as INV-16) |  | ☐ |

### WIT-02 Witch Spellcasting

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-02a | "You are a spellcaster, and you can cast spells of your patron's tradition using the Cast a Spell activity." | effect:spellcasting-entry | The witch's prepared entry casts in the patron's tradition (arcane, divine, occult or primal), its spells carrying that trait | partial: the patron's `ActiveEffectLike` sets `system.proficiencies.aliases.witch` to its tradition; the prepared entry itself is made by hand |  | ☐ |
| WIT-02b | "your incantations might rhyme, your gestures might be as simple as an ominous pointing finger or a complex folk sign, and your familiar might even echo your words or movements slightly as your patron's magic surges." | — | Nothing to automate: how a witch's casting looks is roleplay | nothing |  | — |
| WIT-02c | "At 1st level, you can prepare up to two 1st-rank spells and five cantrips each morning" | effect:spellcasting-entry · when:preparations | At 1st the entry holds two 1st-rank slots and five cantrips, filled at the night's rest | nothing — pf2e's slots are set by hand | Cloud, world pf, ZZ Witch L1: the familiar's prepared entry was made by itself with 2 first-rank slots and 5 cantrips (`slotsAt`); L9 and L19 got their tables' slots. Control: no entry exists before the keeper runs (the class item makes none). | ✅ |
| WIT-02d | "from the spells your familiar knows." | economy:requires · reach:companion | Preparing a spell the familiar does not know into the witch's entry is refused with a reason (ADR-0009) | nothing — pf2e's prepared entry takes any spell dropped on it | Cloud, world pf, ZZ Witch L1: Sure Strike (known) prepared into slot 1; Fear taken off the familiar's known list → preparing it refused ("Your familiar does not know Fear"); learned back → it prepared. | ✅ |
| WIT-02e | "Prepared spells remain available to you until you cast them or until you prepare your spells again." | ending:preparations | A cast spends its slot; the night's rest restores every slot | pf2e: prepared slots expended on cast, restored by Rest for the Night |  | ☐ |
| WIT-02f | "The number of spells you can prepare each day is called your spell slots." | — | Nothing to automate: a definition | nothing |  | — |
| WIT-02g | "As you increase in level as a witch, the number of spells you can prepare each day increases, as does the highest rank of spell you can cast, as shown in the Witch Spells per Day table." | effect:spellcasting-entry · scaling:from-level | The entry's slots follow the Spells per Day table at each level (WIT-01r) | nothing — pf2e's slots are set by hand |  | ☐ |
| WIT-02h | "Some of your spells require you to attempt a spell attack to see how effective they are, or have your enemies roll against your spell DC (typically by attempting a saving throw)." | check:attack · check:save | The witch's spell attacks and saves are rolled against the entry's own statistic | pf2e: the spellcasting entry's statistic |  | ☐ |
| WIT-02i | "Since your key attribute is Intelligence, your spell attack modifier and spell DC use your Intelligence modifier." | effect:spellcasting-entry | The entry's spell attack and DC use Intelligence | pf2e: the entry's attribute (set when the entry is made) |  | ☐ |
| WIT-02j | "When you get spell slots of 2nd-rank and higher, you can fill those slots with stronger versions of lower-rank spells." | scaling:from-rank | A lower-rank spell prepared in a higher slot is cast at the slot's rank | pf2e: prepared heightening |  | ☐ |
| WIT-02k | "This increases the spell's rank, heightening it to match the spell slot. Many spells have specific improvements when they are heightened to certain ranks." | scaling:from-rank | The cast's rank is the slot's, and its heightened entries apply | pf2e: the spell's heightening, read at the cast rank |  | ☐ |
| WIT-02l | "A cantrip is a special type of spell that doesn't use spell slots. You can cast a cantrip at will, any number of times per day." | — | A cantrip casts without spending a slot, any number of times | pf2e: the cantrip trait |  | ☐ |
| WIT-02m | "A cantrip is always automatically heightened to half your level rounded up—this is usually equal to the highest rank of witch spell slot you have." | scaling:from-level | Cantrips cast at rank ⌈level ÷ 2⌉ | pf2e: cantrip auto-heightening |  | ☐ |
| WIT-02n | "For example, as a 1st-level witch, your cantrips are 1st-rank spells, and as a 5th-level witch, your cantrips are 3rd-rank spells." | scaling:from-level | A cantrip is 1st rank at 1st level and 3rd rank at 5th | pf2e: cantrip auto-heightening |  | ☐ |

### WIT-03 Patron

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-03a | "At 1st level, choose your patron," | effect:feature-granted · check:caster-choice | A new witch is asked for her patron at 1st, and the chosen patron item is on the sheet | pf2e: `ChoiceSet` over `item:tag:witch-patron` + `GrantItem` of the choice |  | ☐ |
| WIT-03b | "which determines your spellcasting tradition" | effect:class-profile | The patron's tradition is the witch's: her entry and its spells carry it | pf2e: each patron's `ActiveEffectLike` on `system.proficiencies.aliases.witch` |  | ☐ |
| WIT-03c | "and grants you the skill for that tradition of magic," | effect:proficiency | The patron's skill is trained (Arcana, Religion, Occultism, Nature, or the patron's own) | pf2e: each patron's `ActiveEffectLike` upgrade of its skill |  | ☐ |
| WIT-03d | "your first witch's lesson" | effect:feature-granted | The patron's initial lesson arrives with it: its hex cantrip in the witch's focus entry and its spell known by the familiar (per patron: witch-patrons-lessons) | nothing — no patron grants its hex cantrip or the familiar's spell; to come as rules patches (ADR-0007) |  | ☐ |
| WIT-03e | "and a unique familiar ability." | effect:companion · effect:feature-granted | The familiar carries the patron's familiar ability item, always on and never one of the daily picks (WIT-04d) | nothing — the patron only adds the ability's text to hex descriptions (`ItemAlteration`); the familiar gets no item |  | ☐ |

### WIT-04 Familiar

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-04a | "Your patron has sent you a familiar, a mystical creature that teaches you magic and facilitates your spells." | effect:companion | A witch with no familiar gets one made: pf2e's familiar actor, master the witch, recorded on her (ADR-0009) | nothing — pf2e's feature grants Pet and raises the ability count; the familiar actor is made by hand | Cloud, world pf, the three witches got "ZZ Witch Ln's Familiar", a pf2e familiar actor with the witch as master, and a Command action. Control: the Stargazer's familiar (no `keepsFamiliar`) got no patron ability or entry. | ✅ |
| WIT-04b | "This familiar follows the rules for familiars, though as it's a direct conduit between you and your patron, it's more powerful than typical familiars." | — | The familiar rules below (WIT-04v on) and the Pet's (WIT-18) apply to it | pf2e: the familiar actor |  | ☐ |
| WIT-04c | "Your familiar gains two additional familiar abilities:" | economy:pick-count | The familiar's ability count is 4 at 1st (Pet's 2 + the witch's 2) | pf2e: `ActiveEffectLike` adding `2 + min(3, floor(level / 6))` to `familiarAbilities.value`, over Pet's 2 — shown on the sheet, not enforced |  | ☐ |
| WIT-04d | "one of these is a unique ability based on your patron and is always selected," | effect:companion | The patron's familiar ability is on the familiar from the start and cannot be removed or swapped at the night's rest | nothing — the familiar never receives it (WIT-03e) | Cloud, world pf, each familiar carries its patron's ability by itself — Balanced Luck (Spinner), Stalking Night (Starless), Keen Senses (Wilding) — flagged always on, outside the picks; it came back on the replacement familiar. | ✅ |
| WIT-04e | "and the other is an additional familiar ability that can be selected daily as normal." | economy:pick-count · when:preparations | Besides the patron's, the witch picks 3 abilities at 1st; a pick past that is refused with a reason | nothing — pf2e shows the count and enforces nothing | Cloud, world pf, ZZ Witch L1 (count 4): with the patron's ability on, Darkvision, Fast Movement and Tough were taken; Climber, Speech and Skilled were refused ("already has today's 3 chosen familiar abilities"). | ✅ |
| WIT-04f | "Your familiar gains another extra ability at 6th, 12th, and 18th levels." | economy:pick-count · scaling:from-level | The count rises to 5 at 6th, 6 at 12th, 7 at 18th | pf2e: the same `ActiveEffectLike` (`floor(level / 6)`, capped at 3) |  | ☐ |
| WIT-04g | "Spells: Your familiar is the source and repository of the spells your patron has bestowed upon you," | effect:feature-granted · reach:companion | The familiar holds the witch's known spells, recorded on it and readable from the witch (ADR-0009) | nothing — pf2e has no model of a familiar's spells | Cloud, world pf, the spells in the familiar's entry are recorded on the familiar (`flags…familiar.spells`); a spell put in the entry (Fear) was learned (1 → 2). | ✅ |
| WIT-04h | "and you must commune with your familiar to prepare your spells each day using your witch spellcasting." | economy:requires · when:preparations | At the night's rest the witch's entry is filled only from her familiar's spells; a familiar dead at the rest is replaced first (WIT-04r) | nothing |  | ☐ |
| WIT-04i | "Your familiar starts off knowing 10 cantrips, five 1st-rank spells, and one additional spell determined by your patron's initial lesson." | effect:feature-granted · check:caster-choice | A new familiar is asked for 10 cantrips and five 1st-rank spells, and knows the initial lesson's spell besides | nothing |  | ☐ |
| WIT-04j | "You choose these spells from the common spells of the tradition determined by your patron or from other spells of that tradition you gain access to." | economy:requires | The choice offers the patron tradition's common spells; an uncommon one needs the GM's access | nothing |  | ☐ |
| WIT-04k | "Each time you gain a level, your patron teaches your familiar two new spells of any rank for which you have spell slots, chosen from common spells of your tradition or others you gain access to." | effect:feature-granted · check:caster-choice · scaling:from-level | Each level gained asks for two more spells of a rank the witch has slots for, added to the familiar | nothing |  | ☐ |
| WIT-04l | "Feats can also grant your familiar additional spells." | effect:feature-granted | A feat that teaches the familiar a spell adds it to the familiar's known spells | nothing |  | ☐ |
| WIT-04m | "Learning Spells: Your familiar can learn new spells independently of your patron. It can learn any spell on your tradition's spell list by physically consuming a written version of that spell over the course of 1 hour." | effect:feature-granted · economy:requires · economy:setup-time | An hour-long activity consumes a written spell (a scroll) of the witch's tradition and adds it to the familiar's spells; another tradition's is refused; the world clock moves an hour | nothing |  | ☐ |
| WIT-04n | "This can be a scroll of that spell, or you can prepare a written version using the Learn a Spell exploration activity." | check:skill · effect:feature-granted | A scroll of the spell is consumed; or Learn a Spell's skill check makes the written version | nothing — pf2e's Learn a Spell is text |  | ☐ |
| WIT-04o | "You and your familiar can use the Learn a Spell activity to teach your familiar a spell from another witch's familiar." | check:skill · effect:feature-granted | Learn a Spell, taken from another witch's familiar, adds the spell to this familiar on a success | nothing |  | ☐ |
| WIT-04p | "Both familiars must be present for the entirety of the activity, the spell must be on your spellcasting tradition's spell list, and you must pay the usual cost for that activity, typically in the form of an offering to the other familiar's patron." | economy:requires · effect:gm-note | Refused for a spell off the witch's tradition; the GM is told the offering is owed | nothing |  | ☐ |
| WIT-04q | "You can't prepare spells from another witch's familiar." | economy:requires | A spell only another witch's familiar knows is refused at preparation | nothing |  | ☐ |
| WIT-04r | "Undying: If your familiar dies, your patron replaces it during your next daily preparations." | when:preparations · effect:companion | At the night's rest after the familiar dies, a new familiar is made for the witch, carrying the patron's ability | nothing — H's `makeFamiliar` (isaacsHBPF2e:SF-03a) makes one for a single feat | Cloud, world pf, ZZ Witch L1's familiar at 0 HP; Rest for the Night → a new familiar actor (the old one gone), at full HP (5), same name. Control: Refocus with it dead was refused before the rest. | ✅ |
| WIT-04s | "The new familiar might be a duplicate or reincarnation of your former familiar or a new entity altogether," | — | Nothing to automate: what the new familiar looks like is roleplay | nothing |  | — |
| WIT-04t | "but it knows the same spells your former familiar knew regardless." | effect:companion · effect:feature-granted | The replacement knows every spell the dead familiar knew | nothing | Cloud, world pf, the replacement knew 2 spells, as the dead familiar did, and carried Familiar of Balanced Luck. | ✅ |
| WIT-04u | "Your familiar's death doesn't affect any spells you have already prepared." | — | The familiar dying leaves the witch's prepared and unspent slots untouched | pf2e: nothing reads the familiar for slots |  | ☐ |
| WIT-04v | "You gain the Pet general feat, except that your pet has special abilities." | effect:feature-granted | Pet is on the witch's sheet with the familiar feature | pf2e: `GrantItem` of Pet |  | ☐ |
| WIT-04w | "Some familiars are different, usually described in the ability that granted you a familiar; for example, a druid’s leshy familiar has the plant or fungus trait instead of animal." | — | Nothing to automate: other classes' familiars; a witch's is the patron's | nothing |  | — |
| WIT-04x | "You can replace a familiar or gain a new one as described in the Pet feat." | effect:companion | Replacing the familiar follows Pet's retraining (WIT-18aa) | nothing |  | ☐ |
| WIT-04y | "Modifiers and AC For Perception, Acrobatics, and Stealth, you can have your familiar use your spellcasting attribute modifier + your level instead of 3 + your level if it’s higher." | effect:companion · scaling:from-level | The witch's familiar uses Int + level for Perception, Acrobatics and Stealth when Int is above 3, set by itself when the familiar is made | partial: pf2e reads `system.master.ability` (minimum +3), picked by hand on the familiar's sheet |  | ☐ |
| WIT-04z | "Communication Your familiar can communicate empathically with you as long as it’s within 1 mile of you, sharing emotions." | — | Nothing to automate: empathic communication is roleplay | nothing |  | — |
| WIT-04aa | "It doesn’t understand or speak languages normally, but it can gain speech from a familiar ability." | — | Nothing to automate: speech is the Speech ability's (familiar-abilities tracker) | nothing |  | — |
| WIT-04ab | "Instead of choosing two abilities only when you gain your familiar as you do with a normal pet, you can choose the two abilities each day during your daily preparations." | when:preparations · economy:pick-count | At each night's rest the witch may change the familiar's picks, up to the count; between rests a change is refused | nothing — pf2e's sheet lets any ability be added at any time |  | ☐ |
| WIT-04ac | "You can choose from familiar abilities and master abilities." | economy:pick-count | Master abilities count against the same picks as familiar abilities | pf2e: both live in the familiar-abilities pack and on the familiar |  | ☐ |
| WIT-04ad | "You can choose the pet abilities from the feat as familiar abilities as well." | effect:feature-granted | Pet's ten abilities are offered among the familiar's picks | pf2e: each is a familiar-abilities item |  | ☐ |
| WIT-04ae | "You can’t swap out abilities that are innate to your familiar. For example, you couldn’t choose not to give a raven familiar flying." | — | Nothing to automate: what is innate to the animal is the table's call | nothing |  | — |
| WIT-04af | "A familiar can have no more than one ability that changes its creature trait (such as construct or plant)." | economy:pick-count | A second trait-changing ability on the familiar is refused with a reason | nothing |  | ☐ |
| WIT-04ag | "You can choose a pet ability (from the Pet feat, page 259) as a familiar ability: amphibious, burrower, climber, darkvision, echolocation, fast movement, flier, manual dexterity, scent, or tough (see the sidebar)." | effect:feature-granted | Those ten offered as familiar abilities | pf2e: the ten familiar-abilities items |  | ☐ |
| WIT-04ah | "The following abilities you can choose from the Pet general feat (page 259) are repeated here for convenience." | — | The repeated pet abilities behave as WIT-18q–z | pf2e: the familiar-abilities items' rules |  | ☐ |
| WIT-04ai | "When “companion” is used in a stat block, it refers to animal companions, familiars, and types of companions appearing in other books—such as elemental companions." | reach:companion | A spell or ability targeting "your companion" accepts the witch's familiar | nothing |  | ☐ |
| WIT-04aj | "For example, if the spell says, “ Targets your familiar,” you could cast it only on a familiar, not other kinds of companions." | reach:companion | A "your familiar" spell aimed at an animal companion or anything else is refused | VS-183a `requires: "own-familiar"` (`vanilla/requires.mjs`), for Familiar's Call only |  | ☐ |
| WIT-04ak | "If you Cast a Spell that can benefit only a type of creature you don't have, such as Casting a Spell that can target only a familiar when you don't have a familiar, the spell does nothing." | reach:companion · economy:requires | Cast with no familiar, a familiar-only spell takes no target and does nothing, and the caster is told why | nothing |  | ☐ |
| WIT-04al | "If the spell would affect an ability the creature doesn't have, the spell doesn't give the creature that ability unless the spell says it does. For example, a spell that causes your companion to make a Strike wouldn't let a familiar make a Strike but would give it all other benefits of the spell." | effect:forbid | A companion spell's Strike is skipped for a familiar; its other effects land | nothing |  | ☐ |

### WIT-05 Hex Spells

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-05a | "A hex is a spell shaped by your patron and sent to you through your familiar, rather than an ability you use directly." | — | Nothing to automate: a definition; the familiar need not be present to cast one (WIT-05r) | nothing |  | — |
| WIT-05b | "you can use only one hex each turn," | economy:one-per-turn | A second hex in the same turn is refused with a reason, its Focus Point unspent; a reaction hex counts on the turn it is cast; Hex Master's holder is exempt | nothing — the precedent is `economy/flourish.mjs` (AT-01a), on the spell door instead | Cloud, world pf, ZZ Witch L1 in an encounter: Nudge Fate cast, a second Nudge Fate the same turn refused (no card); the next round it cast. Control: out of an encounter two casts in a row both posted (`economy/turn-limit.mjs`). | ✅ |
| WIT-05c | "and any attempts to use a second hex on that turn fail and the actions are lost." | effect:disrupt | The second hex fails: refused with a reason before it reaches the table (the ruling: refused, not posted as a failure), no Focus Point spent | nothing — the cast pipeline refuses before anything is spent | Cloud, world pf, the refused second hex posted nothing and spent nothing (0 messages); the first had posted 1. | ✅ |
| WIT-05d | "Hex spells are a type of focus spell. It costs 1 Focus Point to cast a focus spell," | economy:resource-cost | Casting a non-cantrip hex spends 1 Focus Point; at 0 it is refused | pf2e: the focus entry spends a point on cast |  | ☐ |
| WIT-05e | "and you start with a focus pool of 1 Focus Point." | effect:resource-max | A 1st-level witch's focus pool max is 1 | pf2e: max derived from her focus spells |  | ☐ |
| WIT-05f | "You refill your focus pool during your daily preparations," | when:preparations · effect:resource-regained | The night's rest refills the pool | pf2e: Rest for the Night refills Focus Points |  | ☐ |
| WIT-05g | "and you can regain 1 Focus Point by spending 10 minutes using the Refocus activity to commune with your familiar." | effect:resource-regained · economy:requires · reach:companion | The witch's Refocus restores 1 Focus Point by itself, and is refused with a reason when she has no living familiar (ADR-0010) | nothing — pf2e's Refocus is text (WIT-19) | Cloud, world pf, ZZ Witch L1, focus 0/1: Refocus → 1/1 and the clock 10 minutes on. Control: with the familiar at 0 HP, Refocus refused, no card, focus 0. | ✅ |
| WIT-05h | "Focus spells are automatically heightened to half your level rounded up, much like cantrips." | scaling:from-level | Hexes cast at rank ⌈level ÷ 2⌉ | pf2e: focus auto-heightening |  | ☐ |
| WIT-05i | "Focus spells don't require spell slots, and you can't cast them using spell slots." | effect:forbid | Hexes are cast from the focus entry; a hex put in a prepared slot is refused | pf2e: focus entries have no slots |  | ☐ |
| WIT-05j | "Certain feats give you more focus spells." | effect:feature-granted | A feat's hex lands in the focus entry | pf2e: the feat's `GrantItem`, where it has one |  | ☐ |
| WIT-05k | "The maximum Focus Points your focus pool can hold is equal to the number of focus spells you have, but it can never be more than 3 points." | effect:resource-max | Max = number of non-cantrip focus spells, at most 3 | pf2e: max derived, clamped to `focus.cap` |  | ☐ |
| WIT-05l | "You learn your choice of the Patron's Puppet hex or Phase Familiar hex, which let you command your familiar or defend it from harm, respectively." | effect:feature-granted · check:caster-choice | At 1st the witch is asked Patron's Puppet or Phase Familiar, and the chosen hex is in her focus entry | nothing — the Hexes feature has no rules | Cloud, world pf, each witch was asked Patron's Puppet or Phase Familiar as the Hexes feature arrived; Patron's Puppet answered → in the Hexes focus entry, focus max 1. | ✅ |
| WIT-05m | "You learn most other hexes from witch lessons." | — | Lessons' hexes: WIT-06 | nothing |  | ☐ |
| WIT-05n | "Hex cantrips are special hexes that don't cost Focus Points, so you can cast them as often as you like," | — | A hex cantrip casts without a Focus Point, any number of times | pf2e: the cantrip trait |  | ☐ |
| WIT-05o | "though you can still use only one hex each turn." | economy:one-per-turn | A hex cantrip and a hex in one turn: the second is refused | nothing | Cloud, world pf, the second hex refused was a hex cantrip (Nudge Fate), with no Focus Point at stake. | ✅ |
| WIT-05p | "Hex cantrips are in addition to the cantrips you choose with witch spellcasting and aren't counted toward your prepared cantrips." | effect:feature-granted | The hex cantrip sits in the focus entry, not among the five prepared cantrips | pf2e: focus entry |  | ☐ |
| WIT-05q | "You gain a hex cantrip determined by your choice of patron." | effect:feature-granted | The patron's hex cantrip arrives in the focus entry with the patron (per patron: witch-patrons-lessons) | nothing — to come as a rules patch on each patron (ADR-0007) | Cloud, world pf, Nudge Fate (Spinner of Threads), Shroud of Night (Starless Shadow) and Wilding Word (Wilding Steward) arrived in the Hexes focus entry by themselves. | ✅ |
| WIT-05r | "You don't need to have your familiar present to cast hex spells." | — | A hex casts with the familiar absent or dead | nothing |  | ☐ |
| WIT-05s | "However, some hex spells are useless if your familiar is dead or not present, and you do need your familiar to Refocus as a witch." | economy:requires · reach:companion | With no living familiar the witch's Refocus is refused (WIT-05g); a familiar-only hex does nothing (WIT-04ak) | nothing | Cloud, world pf, with the familiar at 0 HP the witch's Refocus was refused ("no living familiar to commune with"); alive, it restored a point. | ✅ |

### WIT-06 Witch Lessons

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-06a | "A witch's knowledge from their patron comes in the form of lessons, which you can learn by selecting feats like Basic Lesson." | effect:feature-granted · check:caster-choice | Basic, Greater and Major Lesson ask for a lesson and grant it | pf2e: each Lesson feat's `ChoiceSet` over `item:tag:witch-lesson` + `GrantItem` |  | ☐ |
| WIT-06b | "Each lesson grants you a hex" | effect:feature-granted | The chosen lesson's hex lands in the witch's focus entry | nothing — no lesson grants its hex; to come as rules patches (ADR-0007) |  | ☐ |
| WIT-06c | "and teaches your familiar a new spell, adding it to the spells you can prepare using your witch spellcasting." | effect:feature-granted · reach:companion | The lesson's spell is added to the familiar's known spells and can be prepared | nothing |  | ☐ |
| WIT-06d | "You gain this spell even if it's not on your tradition's spell list." | effect:feature-granted | A lesson spell off the witch's tradition is still added and preparable, not refused by the tradition check | nothing |  | ☐ |
| WIT-06e | "You can select from these lessons when a feat or another effect grants you a basic lesson." | economy:requires | Basic Lesson offers the basic lessons only | pf2e: the ChoiceSet's level filter (≤ 2) |  | ☐ |
| WIT-06f | "Lesson of Dreams You gain the Veil of Dreams hex, and your familiar learns Sleep." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06g | "Lesson of the Elements You gain the Elemental Betrayal hex. Your familiar learns your choice of Breathe Fire, Air Bubble, Hydraulic Push, or Pummeling Rubble." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06h | "Lesson of Life You gain the Life Boost hex, and your familiar learns Spirit Link." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06i | "Lesson of Protection You gain the Blood Ward hex; your familiar learns Mystic Armor." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06j | "Lesson of Vengeance You gain the Needle of Vengeance hex, and your familiar learns Phantom Pain." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06k | "Uncommon Lesson of Calamity: You gain the Stumbling Curse hex, and your familiar learns Ill Omen." | effect:feature-granted | Nothing to automate: legacy (pre-remaster) item, not automated | nothing |  | — |
| WIT-06l | "You can select from these lessons when a feat or other effect grants you a greater lesson." | economy:requires | Greater Lesson offers lessons up to greater | pf2e: the ChoiceSet's level filter (≤ 6) |  | ☐ |
| WIT-06m | "Lesson of Mischief You gain the Deceiver's Cloak hex, and your familiar learns Mad Monkeys." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06n | "Lesson of Shadow You gain the Malicious Shadow hex, and your familiar learns Chilling Darkness." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06o | "Lesson of Snow You gain the Personal Blizzard hex, and your familiar learns Wall of Wind." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06p | "Lesson of Favors You gain the Return the Favor hex, and your familiar learns Mind of Menace." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06q | "You gain the Mycological Malady hex, and your familiar learns Insect Form." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06r | "You gain the Sheltering Wings hex, and your familiar learns Levitate." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06s | "You gain the Blood in the Water hex, and your familiar learns Feet to Fins." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06t | "You can select from these lessons when a feat or other effect grants you a major lesson." | economy:requires | Major Lesson offers lessons up to major | pf2e: the ChoiceSet's level filter (≤ 10) |  | ☐ |
| WIT-06u | "Lesson of Bargains You gain the Over the Coals hex, and your familiar learns Subconscious Suggestion." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06v | "Lesson of Death You gain the Curse of Death hex, and your familiar learns Raise Dead." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06w | "Lesson of Renewal You gain the Restorative Moment hex, and your familiar learns Field of Life." | effect:feature-granted | As that lesson's own row in witch-patrons-lessons: the hex in the focus entry and the spell known by the familiar | nothing — the lesson feature has no rules |  | ☐ |
| WIT-06x | "Rare Lesson of Frozen Queen You gain the Glacial Heart hex and your familiar learns Wall of Ice." | effect:feature-granted | Nothing to automate: legacy (pre-remaster) item, not automated | nothing |  | — |

### WIT-07 Perception Expertise

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-07a | "You remain alert to threats around you. Your proficiency rank for Perception increases to expert." | effect:class-profile · scaling:from-level | Perception trained until 10th, expert from 11th | partial: the shared item's `subfeatures.proficiencies.perception` rank 2, granted by the class at 11th |  | ☐ |

### WIT-08 Reflex Expertise

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-08a | "You've developed a knack for dodging danger. Your proficiency rank for Reflex saves increases to expert." | effect:class-profile · scaling:from-level | Reflex trained until 8th, expert from 9th | partial: the shared item's `subfeatures.proficiencies.reflex` rank 2, granted by the class at 9th |  | ☐ |

### WIT-09 Magical Fortitude

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-09a | "Witch Your patron's power boosts your physical resiliency. Your proficiency rank for Fortitude saves increases to expert." | effect:class-profile · scaling:from-level | Fortitude trained until 4th, expert from 5th | pf2e: `subfeatures.proficiencies.fortitude` rank 2, granted by the class at 5th; the witch's text by `ItemAlteration` |  | ☐ |

### WIT-10 Weapon Expertise

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-10a | "Witch, Wizard Through sheer experience, you've improved your technique with your weapons. Your proficiency ranks for simple weapons and unarmed attacks increase to expert." | effect:class-profile · scaling:from-level | Simple weapons and unarmed attacks expert from 11th; martial stays untrained | pf2e: `subfeatures.proficiencies` simple and unarmed rank 2 (the martial upgrade predicated on other classes), granted at 11th |  | ☐ |

### WIT-11 Expert Spellcaster

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-11a | "Witch You've learned to better control the power your patron has granted you. Your proficiency ranks for spell attack modifier and spell DC increase to expert." | effect:class-profile · scaling:from-level | Spell attack and spell DC expert from 7th | pf2e: `subfeatures.proficiencies.spellcasting` rank 2, granted at 7th |  | ☐ |

### WIT-12 Defensive Robes

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-12a | "The flow of magic around you increases your ability to avoid attacks. Your proficiency rank in unarmored defense increases to expert." | effect:class-profile · scaling:from-level | Unarmored defense expert from 13th | pf2e: `subfeatures.proficiencies.unarmored` rank 2, granted at 13th |  | ☐ |

### WIT-13 Master Spellcaster

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-13a | "Witch You've achieved mastery over your patron's magic. Your proficiency ranks for spell attack modifier and spell DC increase to master." | effect:class-profile · scaling:from-level | Spell attack and spell DC master from 15th | pf2e: `subfeatures.proficiencies.spellcasting` rank 3, granted at 15th |  | ☐ |

### WIT-14 Will of the Pupil

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-14a | "Your proficiency rank for Will saves increases to master." | effect:class-profile · scaling:from-level | Will master from 17th | pf2e: `subfeatures.proficiencies.will` rank 3 |  | ☐ |
| WIT-14b | "When you roll a success on a Will save, you get a critical success instead." | check:degree-shift | A Will save that succeeds is a critical success | pf2e: `AdjustDegreeOfSuccess` on `will`, success one degree better |  | ☐ |

### WIT-15 Legendary Spellcaster

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-15a | "Witch You've perfected your command of the magic your patron provides. Your proficiency ranks for spell attack modifier and spell DC increase to legendary." | effect:class-profile · scaling:from-level | Spell attack and spell DC legendary from 19th | pf2e: `subfeatures.proficiencies.spellcasting` rank 4, granted at 19th |  | ☐ |

### WIT-16 Patron's Gift

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-16a | "You gain a single 10th-rank spell slot and can prepare a spell in that slot using witch spellcasting." | effect:spellcasting-entry · scaling:from-level | From 19th the witch's entry has one 10th-rank slot, filled from the familiar's spells | nothing — the feature has no rules; pf2e's slots are set by hand |  | ☐ |
| WIT-16b | "Unlike with other spell slots, you can't use 10th-rank slots with abilities that give you more spell slots or that let you cast spells without expending spell slots." | effect:forbid | An ability that adds a slot or casts without spending one is refused for the 10th-rank slot | nothing |  | ☐ |
| WIT-16c | "You don't gain more 10th-rank spells as you level up, but you can take the Patron's Truth feat to gain a second slot." | effect:class-profile | One 10th-rank slot at 20th too; two with Patron's Truth | nothing |  | ☐ |

### WIT-17 Familiar

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-17a | "You gain a familiar." | effect:companion · effect:feature-granted | The feat's holder has a familiar made for it, master the holder (as WIT-04a, for any class) | partial: pf2e's `GrantItem` of Pet; the familiar actor is made by hand |  | ☐ |

### WIT-18 Pet

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-18a | "You have a pet—a Tiny animal of a type you choose, such as a cat, bird, or rodent." | effect:companion · effect:size | The holder has a Tiny pet made, a familiar actor with the holder as master | nothing — the feat only raises `familiarAbilities` to 2 |  | ☐ |
| WIT-18b | "It has the minion trait, meaning it gains 2 actions during your turn if you use the Command an Animal action to command it;" | economy:minion-actions · economy:granted-action | The master has a Command for it; a 1-action Command gives the pet (or familiar) 2 actions this turn, and in an encounter an uncommanded one's checks and moves are refused (familiars carry no traits: keyed on the actor type) | nothing — the precedents are GAD-16e/f (`vanilla/animates-corpse.mjs`) and INV-25c | Cloud, world pf, ZZ Witch L1 in an encounter: the familiar's Stealth check refused and its move refused uncommanded; Command a Familiar → its check rolled (5). Control: out of an encounter it rolled (6) uncommanded. | ✅ |
| WIT-18c | "this replaces the usual effects of Command an Animal, and you don't need to attempt a Nature check." | economy:minion-actions | Commanding the pet rolls no Nature check | nothing |  | ☐ |
| WIT-18d | "A pet can't take attack actions except to Escape or Force Open." | effect:forbid | The pet's or familiar's attack-trait actions are refused, except Escape and Force Open | nothing |  | ☐ |
| WIT-18e | "Level Your pet's level is equal to yours." | effect:companion · scaling:from-level | The familiar's level is its master's | pf2e: the familiar actor's level follows its master |  | ☐ |
| WIT-18f | "Modifiers and AC Your pet's save modifiers and AC are equal to yours before applying circumstance or status bonuses or penalties." | effect:companion | The familiar's saves and AC equal the master's, without circumstance and status modifiers | pf2e: the familiar actor's AC and saves from the master's, `status` and `circumstance` dropped |  | ☐ |
| WIT-18g | "It uses 3 + your level as its modifier for Perception, Acrobatics, and Stealth, and just your level as its modifier for other skill checks." | effect:companion · scaling:from-level | Perception, Acrobatics and Stealth = level + 3; other skills = level | pf2e: the familiar actor's skills (level, plus the master attribute or 3) |  | ☐ |
| WIT-18h | "It doesn't have or use its own attribute modifiers and can never benefit from item bonuses." | effect:companion | An item bonus on the familiar does not count | pf2e: the familiar actor suppresses `bonus:type:item` |  | ☐ |
| WIT-18i | "Hit Points Your pet has 5 Hit Points per level." | effect:hp-max · scaling:from-level | Max HP = 5 × level | pf2e: the familiar actor's `baseMax: level × 5` |  | ☐ |
| WIT-18j | "Senses Your pet has low-light vision and can gain additional senses from pet abilities." | effect:sense | The familiar has low-light vision | to check: pf2e's familiar actor's own senses |  | ☐ |
| WIT-18k | "Speed Your pet has a Speed of 25 feet." | effect:speed | Land Speed 25 feet | pf2e: the familiar actor's default Speed |  | ☐ |
| WIT-18l | "You can choose to instead have an aquatic pet, which breathes in water instead of air and has the aquatic trait, no land Speed, and a swim Speed of 25 feet." | check:caster-choice · effect:speed · effect:trait-gained | An aquatic pet has a 25-foot swim Speed and no land Speed, and reads as aquatic (`self:trait:aquatic`) | nothing |  | ☐ |
| WIT-18m | "Pet Abilities When you gain your pet, choose two of the following abilities." | economy:pick-count | Two abilities at the pet's creation; a third refused | pf2e: Pet's `ActiveEffectLike` upgrade of `familiarAbilities` to 2 — shown, not enforced |  | ☐ |
| WIT-18n | "If your pet is an animal that naturally has one of these abilities (for instance, an owl has a fly Speed), you must select that ability." | effect:gm-note | Nothing to automate: what the animal naturally has is the table's call | nothing |  | — |
| WIT-18o | "Your pet can't be an animal that naturally has more pet abilities than the maximum." | effect:gm-note | Nothing to automate: the table's call | nothing |  | — |
| WIT-18p | "In some cases, the GM might add some familiar abilities to the pet abilities you can choose." | effect:gm-note | Nothing to automate: a GM ruling | nothing |  | — |
| WIT-18q | "Amphibious It gains the amphibious trait, allowing it to breathe in both air and water, and has both a land Speed and a swim Speed, each equal to its highest land Speed or swim Speed." | effect:speed · effect:trait-gained · effect:breathing | Land and swim Speed each equal its highest; it reads as amphibious | pf2e: the Amphibious item's `BaseSpeed` land and swim 25, and the trait |  | ☐ |
| WIT-18r | "Burrower It gains a burrow Speed of 5 feet, allowing it to dig Tiny holes." | effect:speed | Burrow Speed 5 feet | pf2e: `BaseSpeed` burrow 5 |  | ☐ |
| WIT-18s | "Climber It gains a climb Speed of 25 feet." | effect:speed | Climb Speed 25 feet | pf2e: `BaseSpeed` climb 25 |  | ☐ |
| WIT-18t | "Darkvision It gains darkvision." | effect:sense | Darkvision | pf2e: `Sense` darkvision |  | ☐ |
| WIT-18u | "Echolocation Your pet can use hearing as a precise sense within 20 feet." | effect:sense | Precise hearing (echolocation) within 20 feet | pf2e: `Sense` echolocation, precise, 20 |  | ☐ |
| WIT-18v | "Fast Movement Increase one of the pet's Speeds from 25 feet to 40 feet." | effect:speed · check:caster-choice | One chosen 25-foot Speed becomes 40 | pf2e: the Fast Movement item's `ChoiceSet` of Speeds |  | ☐ |
| WIT-18w | "Flier It gains a fly Speed of 25 feet." | effect:speed | Fly Speed 25 feet | pf2e: `BaseSpeed` fly 25 |  | ☐ |
| WIT-18x | "Manual Dexterity It can use up to two of its limbs as if they were hands to perform manipulate actions." | effect:forbid | Without it, the familiar's manipulate actions are refused; with it they are allowed | nothing — the item has no rules |  | ☐ |
| WIT-18y | "Scent Your pet can use scent as an imprecise sense within 30 feet" | effect:sense | Imprecise scent within 30 feet | pf2e: `Sense` scent, imprecise, 30 |  | ☐ |
| WIT-18z | "Tough Your pet's max HP increase by 2 per level." | effect:hp-max · scaling:from-level | Max HP + 2 × level | pf2e: `FlatModifier` hp `2 * @actor.level` |  | ☐ |
| WIT-18aa | "Special You can gain a new pet by retraining this feat, releasing any previous pet you have." | effect:companion | Retraining Pet releases the old pet's link and makes a new one | nothing |  | ☐ |
| WIT-18ab | "If you later gain a familiar or other companion that uses the Pet feat, you can immediately retrain this feat." | effect:feature-granted | A character who took Pet and later gains a familiar is offered the retrain at once | nothing |  | ☐ |

### WIT-19 Refocus

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WIT-19a | "Requirements You have a focus pool." | economy:requires | Refocus is refused with a reason for a creature whose focus pool max is 0 | nothing — pf2e's Refocus has no rules | Cloud, world pf, a fresh character with no focus pool: Refocus refused, no card. Control: ZZ Witch L1 (pool 1) restored. | ✅ |
| WIT-19b | "You spend 10 minutes performing deeds to restore your magical connection." | economy:setup-time | Refocus takes 10 minutes: refused in an encounter, the world clock moved on by 10 minutes | nothing — the shape is `setupTime` (INV-08a, GAD rows) | Cloud, world pf, Refocus moved the world clock 10 minutes; in an encounter it was refused ("an encounter is under way"), no card. | ✅ |
| WIT-19c | "This restores 1 Focus Point to your focus pool." | effect:resource-regained | Using Refocus restores 1 Focus Point by itself, for every class, never above the pool's max (ADR-0010) | nothing — pf2e's Refocus is text; the module's only Refocus hook ends cursebound (CND-07d, `conditions/index.mjs`); H restores a point for the Stargazer alone (isaacsHBPF2e:SG-23c) | Cloud, world pf, a non-witch character with a focus spell (max 1) Refocused 0 → 1; the witch 0 → 1; never above max. | ✅ |
| WIT-19d | "The deeds you need to perform are specified in the class or ability that gives you your focus spells." | economy:requires | A class's own requirement refuses Refocus with a reason: a witch with no living familiar is refused (ADR-0010) | nothing | Cloud, world pf, the witch's requirement (a living familiar, from `keepsFamiliar.refocusNeedsFamiliar`) refused her Refocus with the familiar at 0 HP; the non-witch had no such requirement. | ✅ |
| WIT-19e | "These deeds can usually overlap with other tasks that relate to the source of your focus spells. For instance, a cleric with focus spells from a holy deity can usually Refocus while tending the wounds of their allies." | effect:gm-note | Nothing to automate: which tasks overlap with Refocus is the table's call | nothing |  | — |
