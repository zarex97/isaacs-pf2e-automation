# Clauses — Witch: patrons and lessons

*The sixteen patrons (and the Seneschal's), what a patron theme gives, and the nineteen lessons — 37 items, broken into **clauses**. pf2e sets a patron's skill and tradition and nothing else: the hex cantrip, the spell the familiar learns and the familiar ability arrive by rules patches (`Docs/adr/0007`). Lessons ship no rule elements at all. Every clause starts ☐.*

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
| ☐ | 186 |
| ✅ | 9 |
| ⚠️ | 0 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 6 |
| **Total** | **201** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| WPL-01 | `baba-yaga` | Baba Yaga (1st) | pf2e · aon:patron-themes |
| WPL-02 | `choir-politic` | Choir Politic (1st) | pf2e |
| WPL-03 | `cobyslarni` | Cobyslarni (1st) | pf2e |
| WPL-04 | `devourer-of-decay` | Devourer of Decay (1st) | pf2e |
| WPL-05 | `faiths-flamekeeper` | Faith's Flamekeeper (1st) | pf2e |
| WPL-06 | `mosquito-witch` | Mosquito Witch (1st) | pf2e |
| WPL-07 | `paradox-of-opposites` | Paradox of Opposites (1st) | pf2e |
| WPL-08 | `patron-theme` | Patron Theme (1st) | pf2e · aon:patron-themes |
| WPL-09 | `ripple-in-the-deep` | Ripple in the Deep (1st) | pf2e |
| WPL-10 | `seneschal` | Seneschal (1st) | pf2e |
| WPL-11 | `silence-in-snow` | Silence in Snow (1st) | pf2e |
| WPL-12 | `spinner-of-threads` | Spinner of Threads (1st) | pf2e |
| WPL-13 | `starless-shadow` | Starless Shadow (1st) | pf2e |
| WPL-14 | `the-inscribed-one` | The Inscribed One (1st) | pf2e |
| WPL-15 | `the-resentment` | The Resentment (1st) | pf2e · aon:patron-themes |
| WPL-16 | `the-unseen-broker` | The Unseen Broker (1st) | pf2e |
| WPL-17 | `whisper-of-wings` | Whisper of Wings (1st) | pf2e |
| WPL-18 | `wilding-steward` | Wilding Steward (1st) | pf2e |
| WPL-19 | `lesson-of-calamity` | Lesson of Calamity (2nd) | pf2e |
| WPL-20 | `lesson-of-dreams` | Lesson of Dreams (2nd) | pf2e · aon:lessons |
| WPL-21 | `lesson-of-elements` | Lesson of Elements (2nd) | pf2e · aon:lessons |
| WPL-22 | `lesson-of-life` | Lesson of Life (2nd) | pf2e · aon:lessons |
| WPL-23 | `lesson-of-protection` | Lesson of Protection (2nd) | pf2e · aon:lessons |
| WPL-24 | `lesson-of-vengeance` | Lesson of Vengeance (2nd) | pf2e · aon:lessons |
| WPL-25 | `lesson-of-decay` | Lesson of Decay (6th) | pf2e · aon:lessons |
| WPL-26 | `lesson-of-favors` | Lesson of Favors (6th) | pf2e · aon:lessons |
| WPL-27 | `lesson-of-memory` | Lesson of Memory (6th) | pf2e · aon:lessons |
| WPL-28 | `lesson-of-mischief` | Lesson of Mischief (6th) | pf2e · aon:lessons |
| WPL-29 | `lesson-of-shadow` | Lesson of Shadow (6th) | pf2e · aon:lessons |
| WPL-30 | `lesson-of-snow` | Lesson of Snow (6th) | pf2e · aon:lessons |
| WPL-31 | `lesson-of-the-flock` | Lesson of the Flock (6th) | pf2e · aon:lessons |
| WPL-32 | `lesson-of-the-shark` | Lesson of the Shark (6th) | pf2e · aon:lessons |
| WPL-33 | `lesson-of-vows` | Lesson of Vows (6th) | pf2e · aon:lessons |
| WPL-34 | `lesson-of-bargains` | Lesson of Bargains (10th) | pf2e · aon:lessons |
| WPL-35 | `lesson-of-death` | Lesson of Death (10th) | pf2e · aon:lessons |
| WPL-36 | `lesson-of-renewal` | Lesson of Renewal (10th) | pf2e · aon:lessons |
| WPL-37 | `lesson-of-the-frozen-queen` | Lesson of the Frozen Queen (10th) | pf2e |

### WPL-01 Baba Yaga

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-01a | "Spell List occult" | effect:class-profile | Choosing the patron makes the witch's spellcasting occult: the witch's spellcasting entry, made or kept by the module, has the occult tradition, and the witch's tradition-trait abilities read occult | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `occult`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-01b | "Patron Skill Occultism" | effect:proficiency | Choosing the patron makes the witch trained in Occultism by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.occultism.rank` to 1 |  | ☐ |
| WPL-01c | "You gain the Spirit Object hex cantrip" | effect:feature-granted | Choosing the patron puts the Spirit Object hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Spirit Object. The hex itself: WHX-20 |  | ☐ |
| WPL-01d | "your familiar learns Chilling Spray" | effect:feature-granted · reach:companion | Chilling Spray is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: VS-126 |  | ☐ |
| WPL-01e | "Familiar of Obscuring Snowfall" | effect:companion · reach:companion | The witch's familiar carries Familiar of Obscuring Snowfall by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-037); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-01f | "When you Cast or Sustain a hex, you can cause clinging snow to fall in a 5-foot type:burst centered on a square of your familiar's space" | when:cast · when:sustain · reach:area/burst · area:from-target · area:placed-only | Casting or Sustaining a hex offers the snowfall: a 5-foot burst placed on the familiar's space, catching nobody as it is placed | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-01g | "This snowfall remains until the start of your next turn" | area:lingering · ending:next-turn | The burst stays on the board as a lingering area and is gone at the start of the witch's next turn | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-01h | "enemies that enter these squares during that period are Dazzled until the start of your next turn" | when:on-entering · reach:enemies · effect:condition · ending:next-turn | An enemy moving into the snowfall is dazzled until the start of the witch's next turn; an ally moving in is not | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-01i | "For Baba Yaga’s Familiar of Obscuring Snowfall ability, choose a corner of the familiar’s square for the center of the burst." | reach:area/burst · area:from-target | The burst's centre is offered only at a corner of the familiar's square; any other point is refused | nothing |  | ☐ |

### WPL-02 Choir Politic

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-02a | "Spell List divine" | effect:class-profile | Choosing the patron makes the witch's spellcasting divine: the witch's spellcasting entry, made or kept by the module, has the divine tradition, and the witch's tradition-trait abilities read divine | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `divine`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-02b | "Patron Skill Society" | effect:proficiency | Choosing the patron makes the witch trained in Society by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.society.rank` to 1 |  | ☐ |
| WPL-02c | "You gain the Share Vision hex cantrip" | effect:feature-granted | Choosing the patron puts the Share Vision hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Share Vision. The hex itself: WHX-18 |  | ☐ |
| WPL-02d | "your familiar learns Share Lore" | effect:feature-granted · reach:companion | Share Lore is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: WSP-06 |  | ☐ |
| WPL-02e | "Familiar of Bolstering Aid" | effect:companion · reach:companion | The witch's familiar carries Familiar of Bolstering Aid by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-030); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-02f | "When you Cast or Sustain a hex, and your familiar is adjacent to an ally" | when:cast · when:sustain · economy:requires · reach:allies | Casting or Sustaining a hex offers the aid only while the familiar is adjacent to an ally, and only to such an ally | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-02g | "that ally gains a +2 status bonus to the next non-attack skill check that ally attempts" | effect:bonus · ending:spent | The ally carries a +2 status bonus that applies to its next skill check without the attack trait and is then gone | nothing — text only: the patron's ItemAlteration appends it to every hex's description; pf2e ships `effect-familiar-of-bolstering-aid`, which the patron does not link |  | ☐ |
| WPL-02h | "before the start of your next turn" | ending:next-turn | Unspent, the bonus is gone at the start of the witch's next turn | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |

### WPL-03 Cobyslarni

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-03a | "Spell List occult" | effect:class-profile | Choosing the patron makes the witch's spellcasting occult: the witch's spellcasting entry, made or kept by the module, has the occult tradition, and the witch's tradition-trait abilities read occult | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `occult`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-03b | "Patron Skill Occultism" | effect:proficiency | Choosing the patron makes the witch trained in Occultism by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.occultism.rank` to 1 |  | ☐ |
| WPL-03c | "You gain the Information Overload hex cantrip" | effect:feature-granted | Choosing the patron puts the Information Overload hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Information Overload. The hex itself: WHX-08 |  | ☐ |
| WPL-03d | "your familiar learns Déjà Vu" | effect:feature-granted · reach:companion | Déjà Vu is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: WSP-01 |  | ☐ |
| WPL-03e | "Familiar of Insightful Observation" | effect:companion · reach:companion | The witch's familiar carries Familiar of Insightful Observation by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-034); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-03f | "When you Cast or Sustain a hex, your familiar can attempt a check to Recall Knowledge as a free action" | when:cast · when:sustain · reach:companion · check:skill · economy:action-cost | Casting or Sustaining a hex offers the familiar a Recall Knowledge at no action | nothing — pf2e's ItemAlteration embeds the familiar-abilities item's text in every hex's description |  | ☐ |
| WPL-03g | "with any skill in which you are trained or better, using your bonus" | check:skill-swap | The Recall Knowledge offers only the witch's trained-or-better skills and rolls with the witch's modifier, not the familiar's | nothing |  | ☐ |
| WPL-03h | "and psychically transmit the information to you" | effect:info | The result is whispered to the witch's players | nothing |  | ☐ |

### WPL-04 Devourer of Decay

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-04a | "Spell List primal" | effect:class-profile | Choosing the patron makes the witch's spellcasting primal: the witch's spellcasting entry, made or kept by the module, has the primal tradition, and the witch's tradition-trait abilities read primal | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `primal`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-04b | "Patron Skill Nature" | effect:proficiency | Choosing the patron makes the witch trained in Nature by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.nature.rank` to 1 |  | ☐ |
| WPL-04c | "You gain the Scrounger's Glee hex cantrip" | effect:feature-granted | Choosing the patron puts the Scrounger's Glee hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Scrounger's Glee. The hex itself: WHX-17 |  | ☐ |
| WPL-04d | "your familiar learns Enfeeble" | effect:feature-granted · reach:companion | Enfeeble is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: VS-19 |  | ☐ |
| WPL-04e | "Familiar of Parasitic Might" | effect:companion · reach:companion | The witch's familiar carries Familiar of Parasitic Might by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-041); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-04f | "One creature within 15 feet of your familiar with less than half of its maximum Hit Points" | when:cast · when:sustain · reach:single · reach:filtered · area:from-target | Casting or Sustaining a hex offers one creature within 15 feet of the familiar below half its maximum Hit Points; one farther away or at half or more is refused | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-04g | "becomes Sickened 1 unless it succeeds at a Fortitude saving throw against your spell DC" | check:save · effect:condition | The creature rolls Fortitude against the witch's spell DC; on a failure or critical failure it is sickened 1, on a success nothing | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |

### WPL-05 Faith's Flamekeeper

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-05a | "Spell List divine" | effect:class-profile | Choosing the patron makes the witch's spellcasting divine: the witch's spellcasting entry, made or kept by the module, has the divine tradition, and the witch's tradition-trait abilities read divine | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `divine`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-05b | "Patron Skill Religion" | effect:proficiency | Choosing the patron makes the witch trained in Religion by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.religion.rank` to 1 |  | ☐ |
| WPL-05c | "You gain the Stoke the Heart hex cantrip" | effect:feature-granted | Choosing the patron puts the Stoke the Heart hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Stoke the Heart. The hex itself: WHX-22 |  | ☐ |
| WPL-05d | "your familiar learns Command" | effect:feature-granted · reach:companion | Command is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: VS-105 |  | ☐ |
| WPL-05e | "Familiar of Restored Spirit" | effect:companion · reach:companion | The witch's familiar carries Familiar of Restored Spirit by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-042); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-05f | "When you Cast or Sustain a hex, one willing creature within 15 feet of your familiar" | when:cast · when:sustain · reach:single · area:from-target | Casting or Sustaining a hex offers one willing creature within 15 feet of the familiar; a farther one is refused | nothing — text only: the patron's ItemAlteration appends it to every hex's description and links *Effect: Familiar of Restored Spirit (TempHP)*, dragged by hand |  | ☐ |
| WPL-05g | "gains temporary Hit Points equal to 2 + half your level" | effect:temp-hp · scaling:from-level | The creature gains 2 + half the witch's level temporary Hit Points | nothing — text only: the patron's ItemAlteration appends it to every hex's description; the linked effect, dragged by hand |  | ☐ |
| WPL-05h | "which last until the start of your next turn" | ending:next-turn | Those temporary Hit Points are gone at the start of the witch's next turn | the linked effect's duration, dragged by hand |  | ☐ |

### WPL-06 Mosquito Witch

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-06a | "Spell List primal" | effect:class-profile | Choosing the patron makes the witch's spellcasting primal: the witch's spellcasting entry, made or kept by the module, has the primal tradition, and the witch's tradition-trait abilities read primal | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `primal`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-06b | "Patron Skill Nature" | effect:proficiency | Choosing the patron makes the witch trained in Nature by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.nature.rank` to 1 |  | ☐ |
| WPL-06c | "You gain the Buzzing Bites hex cantrip" | effect:feature-granted | Choosing the patron puts the Buzzing Bites hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Buzzing Bites. The hex itself: WHX-02 |  | ☐ |
| WPL-06d | "your familiar learns Pest Form" | effect:feature-granted · reach:companion | Pest Form is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: WSP-04 |  | ☐ |
| WPL-06e | "Familiar of Swarm's Heart" | effect:companion · reach:companion | The witch's familiar carries Familiar of Swarm's Heart by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-044); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-06f | "your familiar grants Concealment to you or any ally while sharing the same space" | when:cast · when:sustain · effect:concealment · reach:allies · when:while-inside | After a hex is Cast or Sustained, the witch or an ally sharing the familiar's space is concealed, and stops being so on leaving it | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-06g | "Until the start of your next turn" | ending:next-turn | The concealment ends at the start of the witch's next turn | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |

### WPL-07 Paradox of Opposites

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-07a | "Spell List divine" | effect:class-profile | Choosing the patron makes the witch's spellcasting divine: the witch's spellcasting entry, made or kept by the module, has the divine tradition, and the witch's tradition-trait abilities read divine | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `divine`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-07b | "Patron Skill Religion" | effect:proficiency | Choosing the patron makes the witch trained in Religion by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.religion.rank` to 1 |  | ☐ |
| WPL-07c | "You gain the Trade Death for Life hex cantrip" | effect:feature-granted | Choosing the patron puts the Trade Death for Life hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Trade Death for Life. The hex itself: WHX-24 |  | ☐ |
| WPL-07d | "your familiar learns Sleep" | effect:feature-granted · reach:companion | Sleep is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: VS-16 |  | ☐ |
| WPL-07e | "Familiar of Paired Perplexity" | effect:companion · reach:companion | The witch's familiar carries Familiar of Paired Perplexity by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-040); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-07f | "One creature you choose within 20 feet of it" | when:cast · when:sustain · reach:single · area:from-target | Casting or Sustaining a hex offers one creature within 20 feet of the familiar; a farther one is refused | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-07g | "is Stupefied 1 until the start of your next turn" | effect:condition · ending:next-turn | The creature is stupefied 1 until the start of the witch's next turn | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-07h | "this is a visual effect" | reach:filtered | A creature that cannot see the familiar (blinded, or the familiar invisible to it) is not stupefied | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |

### WPL-08 Patron Theme

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-08a | "Spell List You use this magical tradition and spell list." | effect:class-profile | The witch's spellcasting entry has the patron's tradition and offers that tradition's spell list, by itself (each patron's own row) | partial: each patron's ActiveEffectLike sets `system.proficiencies.aliases.witch`; the entry is made by hand |  | ☐ |
| WPL-08b | "Patron Skill You become trained in the skill associated with your patron's magical tradition." | effect:proficiency | The witch is trained in the patron's skill by itself (each patron's own row) | pf2e ActiveEffectLike upgrade on each patron |  | ☐ |
| WPL-08c | "Initial Lesson This is the first lesson your patron teaches you and is unique to your patron." | effect:feature-granted | The patron's hex cantrip and familiar spell arrive with the patron, by itself (each patron's own row) | nothing — no patron grants either; fix: rules patches (ADR-0007) |  | ☐ |
| WPL-08d | "Familiar Ability One of your familiar's two bonus abilities is always the one listed here" | effect:companion · reach:companion | The familiar carries the patron's ability by itself, always, and it is not counted against the daily familiar-ability count; removing it is refused | nothing — pf2e's familiar-ability count (`familiarAbilities.value`) is not enforced, and no patron grants its ability item |  | ☐ |
| WPL-08e | "The benefit can occur only once per round when you Cast or Sustain a hex" | when:cast · when:sustain · economy:once-per-round | Casting or Sustaining a hex offers the patron's ability; a second hex Cast or Sustained in the same round offers nothing | nothing — text only (the patrons' ItemAlteration on hex descriptions) |  | ☐ |
| WPL-08f | "you can choose whether it occurs before or after the effects of Casting or Sustaining the hex" | check:caster-choice | The offer asks before or after; before resolves the ability ahead of the hex's card, after once the hex has resolved | nothing |  | ☐ |
| WPL-08g | "Some patrons (especially ones like Baba Yaga) send an inanimate object as a familiar to their witch." | effect:companion | A witch can have an object familiar: making the familiar offers an object as its kind | nothing — pf2e's familiar actor has no object kind |  | ☐ |
| WPL-08h | "First, it has a Speed of 0 feet" | effect:speed | An object familiar's land Speed reads 0 feet until it has the animated ability | nothing |  | ☐ |
| WPL-08i | "you can't select pet abilities, familiar abilities, or master abilities for it that require movement until it has a Speed" | economy:requires | Choosing a movement ability for an object familiar with no Speed is refused | nothing — pf2e's familiar sheet refuses no ability |  | ☐ |
| WPL-08j | "You must choose the construct familiar ability for it each day, but the familiar need not have the tough pet ability first." | when:preparations · effect:companion | At each night's rest an object familiar keeps the construct ability, counted in the daily picks, without the tough prerequisite; removing it is refused | nothing. The ability itself: FAM-011 (`construct`) |  | ☐ |
| WPL-08k | "Object familiars are available to all witches." | — | Nothing to automate: an availability statement | nothing |  | — |
| WPL-08l | "It gains a Speed of 25 feet." | effect:speed | With the animated ability the object familiar's land Speed reads 25 feet | the ability itself: FAM-006 (`animated`) |  | ☐ |
| WPL-08m | "You can select this ability only for object familiars." | economy:requires | Choosing animated for a familiar that is not an object is refused | nothing |  | ☐ |

### WPL-09 Ripple in the Deep

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-09a | "Spell List primal" | effect:class-profile | Choosing the patron makes the witch's spellcasting primal: the witch's spellcasting entry, made or kept by the module, has the primal tradition, and the witch's tradition-trait abilities read primal | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `primal`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-09b | "Patron Skill Nature" | effect:proficiency | Choosing the patron makes the witch trained in Nature by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.nature.rank` to 1 |  | ☐ |
| WPL-09c | "You gain the Sting of the Sea hex cantrip" | effect:feature-granted | Choosing the patron puts the Sting of the Sea hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Sting of the Sea. The hex itself: WHX-21 |  | ☐ |
| WPL-09d | "your familiar learns Dizzying Colors or Grease" | effect:feature-granted · reach:companion | Dizzying Colors or Grease, asked once when the patron arrives, is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: VS-15, VS-03 |  | ☐ |
| WPL-09e | "Familiar of Overwhelming Tides" | effect:companion · reach:companion | The witch's familiar carries Familiar of Overwhelming Tides by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-039); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-09f | "One creature within 10 feet of your familiar" | when:cast · when:sustain · reach:single · area:from-target | Casting or Sustaining a hex offers one creature within 10 feet of the familiar; a farther one is refused | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-09g | "is pushed 5 feet away from your familiar" | effect:forced-move/push | The creature's token is pushed 5 feet directly away from the familiar, stopping at a wall | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |

### WPL-10 Seneschal

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-10a | "You must select Seneschal Witch Dedication as your 2nd-level class feat." | effect:feature-granted · scaling:from-level | At 2nd level Seneschal Witch Dedication is put in the 2nd-level class feat slot by itself, and no other feat can take that slot | partial: pf2e GrantItem of Seneschal Witch Dedication at level ≥ 2 (flag `seneschalWitchDedication`), outside the feat slot, which stays open; the module's `fillsSlot` key (Munitions Master Dedication) is not authored for it |  | ☐ |
| WPL-10b | "Prerequisites: You must be a witch who has lost contact with your patron." | — | Nothing to automate: a story prerequisite, a GM ruling | nothing |  | — |
| WPL-10c | "Instead of your patron's lesson" | effect:feature-granted | With Seneschal, the patron's hex cantrip and familiar spell are not granted (its tradition, skill and familiar ability still are) | nothing — pf2e's ItemAlteration only adds an addendum to the patron's description; once the patron rules patches grant its lesson, they must be predicated off for a Seneschal |  | ☐ |
| WPL-10d | "you gain the Manifest Will hex cantrip" | effect:feature-granted | Seneschal puts the Manifest Will hex cantrip among the witch's focus spells by itself | nothing — no GrantItem; fix: a rules patch (ADR-0007). The hex itself: WHX-10 |  | ☐ |
| WPL-10e | "your familiar learns one common 1st-rank spell of your choice from your spell list" | effect:feature-granted · reach:companion · check:caster-choice | Taking Seneschal asks for a common 1st-rank spell of the witch's tradition, refusing others, and records it among the spells the familiar knows | nothing |  | ☐ |

### WPL-11 Silence in Snow

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-11a | "Spell List primal" | effect:class-profile | Choosing the patron makes the witch's spellcasting primal: the witch's spellcasting entry, made or kept by the module, has the primal tradition, and the witch's tradition-trait abilities read primal | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `primal`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-11b | "Patron Skill Nature" | effect:proficiency | Choosing the patron makes the witch trained in Nature by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.nature.rank` to 1 |  | ☐ |
| WPL-11c | "You learn the Clinging Ice hex cantrip" | effect:feature-granted | Choosing the patron puts the Clinging Ice hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Clinging Ice. The hex itself: WHX-04 |  | ☐ |
| WPL-11d | "your familiar learns Gust of Wind" | effect:feature-granted · reach:companion | Gust of Wind is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: VS-12 |  | ☐ |
| WPL-11e | "Familiar of Freezing Rime" | effect:companion · reach:companion | The witch's familiar carries Familiar of Freezing Rime by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-033); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-11f | "When you Cast or Sustain a hex, you can cause ice to form in a 5-foot burst centered on a square of your familiar's space" | when:cast · when:sustain · reach:area/burst · area:from-target · area:placed-only | Casting or Sustaining a hex offers the ice: a 5-foot burst placed on the familiar's space, catching nobody | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-11g | "Those squares are difficult terrain until the start of your next turn." | effect:terrain · area:lingering · ending:next-turn | The burst's squares are difficult terrain for everyone and are gone at the start of the witch's next turn | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |

### WPL-12 Spinner of Threads

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-12a | "Spell List occult" | effect:class-profile | Choosing the patron makes the witch's spellcasting occult: the witch's spellcasting entry, made or kept by the module, has the occult tradition, and the witch's tradition-trait abilities read occult | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `occult`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-12b | "Patron Skill Occultism" | effect:proficiency | Choosing the patron makes the witch trained in Occultism by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.occultism.rank` to 1 |  | ☐ |
| WPL-12c | "You gain the Nudge Fate hex cantrip" | effect:feature-granted | Choosing the patron puts the Nudge Fate hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Nudge Fate. The hex itself: WHX-13 / VS-84 | Cloud, world pf, a witch made with Spinner of Threads: Nudge Fate in the Hexes focus entry by itself (`grantsSpells`). Control: a GrantItem of a spell leaves it in no entry (driven), which is why the module places it. | ✅ |
| WPL-12d | "your familiar learns Sure Strike" | effect:feature-granted · reach:companion | Sure Strike is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: VS-29 | Cloud, world pf, Sure Strike in the familiar's entry and on its known list by itself; kept by the replacement familiar (ZZ Witch L1). | ✅ |
| WPL-12e | "Familiar of Balanced Luck" | effect:companion · reach:companion | The witch's familiar carries Familiar of Balanced Luck by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-029); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar | Cloud, world pf, Familiar of Balanced Luck on the familiar by itself, always on, outside the picks (count 4 → 3 picks). | ✅ |
| WPL-12f | "When you Cast or Sustain a hex, one creature within 15 feet of your familiar" | when:cast · when:sustain · reach:single · area:from-target | Casting or Sustaining a hex offers one creature within 15 feet of the familiar; a farther one is refused | nothing — text only: the patron's ItemAlteration appends it to every hex's description and links *Effect: Familiar of Balanced Luck*, dragged by hand |  | ☐ |
| WPL-12g | "gets your choice of either a +1 status bonus to its AC or a –1 status penalty to its AC" | check:caster-choice · effect:bonus · effect:penalty | The witch is asked bonus or penalty; the creature's AC reads 1 higher or 1 lower (status) | the linked effect's own ChoiceSet, dragged by hand |  | ☐ |
| WPL-12h | "until the start of your next turn" | ending:next-turn | The AC change ends at the start of the witch's next turn | the linked effect's duration, dragged by hand |  | ☐ |

### WPL-13 Starless Shadow

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-13a | "Spell List occult" | effect:class-profile | Choosing the patron makes the witch's spellcasting occult: the witch's spellcasting entry, made or kept by the module, has the occult tradition, and the witch's tradition-trait abilities read occult | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `occult`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-13b | "Patron Skill Occultism" | effect:proficiency | Choosing the patron makes the witch trained in Occultism by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.occultism.rank` to 1 |  | ☐ |
| WPL-13c | "You gain the Shroud of Night hex cantrip" | effect:feature-granted | Choosing the patron puts the Shroud of Night hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Shroud of Night. The hex itself: WHX-19 | Cloud, world pf, a witch made with Starless Shadow: Shroud of Night in the Hexes focus entry by itself (`grantsSpells`). Control: a GrantItem of a spell leaves it in no entry (driven), which is why the module places it. | ✅ |
| WPL-13d | "your familiar learns Fear" | effect:feature-granted · reach:companion | Fear is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: VS-102 | Cloud, world pf, Fear in the familiar's entry and on its known list by itself; kept by the replacement familiar (ZZ Witch L1). | ✅ |
| WPL-13e | "Familiar of Stalking Night" | effect:companion · reach:companion | The witch's familiar carries Familiar of Stalking Night by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-043); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar | Cloud, world pf, Familiar of Stalking Night on the familiar by itself, always on, outside the picks (count 4 → 3 picks). | ✅ |
| WPL-13f | "When you Cast or Sustain a hex, and your familiar is adjacent to an enemy to which it's Concealed, Hidden, or undetected" | when:cast · when:sustain · economy:requires · reach:enemies | Casting or Sustaining a hex offers only an enemy adjacent to the familiar to which the familiar is concealed, hidden or undetected; any other is refused | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-13g | "the enemy becomes Frightened 1" | effect:condition | The enemy is frightened 1 | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |

### WPL-14 The Inscribed One

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-14a | "Spell List arcane" | effect:class-profile | Choosing the patron makes the witch's spellcasting arcane: the witch's spellcasting entry, made or kept by the module, has the arcane tradition, and the witch's tradition-trait abilities read arcane | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `arcane`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-14b | "Patron Skill Arcana" | effect:proficiency | Choosing the patron makes the witch trained in Arcana by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.arcana.rank` to 1 |  | ☐ |
| WPL-14c | "You gain the Discern Secrets hex" | effect:feature-granted | Choosing the patron puts the Discern Secrets hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Discern Secrets. The hex itself: WHX-05 |  | ☐ |
| WPL-14d | "your familiar learns Runic Weapon" | effect:feature-granted · reach:companion | Runic Weapon is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: VS-85 |  | ☐ |
| WPL-14e | "Familiar of Flowing Script" | effect:companion · reach:companion | The witch's familiar carries Familiar of Flowing Script by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-032); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-14f | "your familiar can provide flanking for you and your allies as though it were able to attack and had a reach of 5 feet" | when:cast · when:sustain · effect:flanking | After a hex is Cast or Sustained, an enemy adjacent to the familiar and to the witch or an ally on its opposite side is off-guard to them as flanked | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-14g | "Until the start of your next turn" | ending:next-turn | The familiar stops counting as a flanker at the start of the witch's next turn | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-14h | "this is a visual effect" | reach:filtered | An enemy that cannot see the familiar is not flanked by it | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |

### WPL-15 The Resentment

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-15a | "Spell List occult" | effect:class-profile | Choosing the patron makes the witch's spellcasting occult: the witch's spellcasting entry, made or kept by the module, has the occult tradition, and the witch's tradition-trait abilities read occult | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `occult`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-15b | "Patron Skill Occultism" | effect:proficiency | Choosing the patron makes the witch trained in Occultism by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.occultism.rank` to 1 |  | ☐ |
| WPL-15c | "You gain the Evil Eye hex cantrip" | effect:feature-granted | Choosing the patron puts the Evil Eye hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Evil Eye. The hex itself: WHX-07 / VS-88 |  | ☐ |
| WPL-15d | "your familiar learns Enfeeble" | effect:feature-granted · reach:companion | Enfeeble is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: VS-19 |  | ☐ |
| WPL-15e | "Familiar of Ongoing Misery" | effect:companion · reach:companion | The witch's familiar carries Familiar of Ongoing Misery by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-038); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-15f | "When you Cast or Sustain a hex, your familiar can curse a creature within 15 feet of it" | when:cast · when:sustain · reach:single · area:from-target | Casting or Sustaining a hex offers one creature within 15 feet of the familiar; a farther one is refused | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-15g | "prolonging the duration of any negative conditions affecting it by 1 round" | effect:duration-extended | **Ruling needed** (pf2e says every negative condition, Archives of Nethys one of the witch's choice): the timed negative conditions on the creature each have 1 round more remaining | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-15h | "prolonging one negative condition of your choice affecting the creature by 1 round" | check:caster-choice · effect:duration-extended | The witch is asked which of the creature's timed negative conditions to prolong; that one has 1 round more remaining, the others are unchanged | nothing — text only: the patron's ItemAlteration appends it to every hex's description (pf2e's own text says "any negative conditions") |  | ☐ |
| WPL-15i | "This extension can be applied only once to a given case of a condition." | economy:once-per-target | A condition already prolonged once is not offered again; a fresh case of the same condition is | nothing |  | ☐ |
| WPL-15j | "This is a curse effect." | effect:trait-gained | The prolonging carries the curse trait, so what reads curse effects (Claim Curse, a curse immunity) sees it | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-15k | "This prolongs only conditions with a timed duration (such as "1 round" or "until the end of your next turn")" | reach:filtered | A condition with no timed duration (one ending on a save or by an action) is not offered and is unchanged | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-15l | "and doesn't prevent conditions from being removed by other means" | — | A prolonged condition can still be removed or reduced as usual (a save, a cure, its own decrease) | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |

### WPL-16 The Unseen Broker

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-16a | "Spell List occult" | effect:class-profile | Choosing the patron makes the witch's spellcasting occult: the witch's spellcasting entry, made or kept by the module, has the occult tradition, and the witch's tradition-trait abilities read occult | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `occult`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-16b | "Patron Skill Occultism" | effect:proficiency | Choosing the patron makes the witch trained in Occultism by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.occultism.rank` to 1 |  | ☐ |
| WPL-16c | "You gain the Pact Broker hex cantrip" | effect:feature-granted | Choosing the patron puts the Pact Broker hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Pact Broker. The hex itself: WHX-14 |  | ☐ |
| WPL-16d | "your familiar learns Command" | effect:feature-granted · reach:companion | Command is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: VS-105 |  | ☐ |
| WPL-16e | "Familiar of Enticing Negotiation" | effect:companion · reach:companion | The witch's familiar carries Familiar of Enticing Negotiation by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-031); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-16f | "When you Cast or Sustain a hex and your familiar is within 10 feet of an enemy" | when:cast · when:sustain · economy:requires · reach:enemies · area:from-target | Casting or Sustaining a hex offers only an enemy within 10 feet of the familiar | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-16g | "the enemy becomes Off-Guard until the start of your next turn" | effect:condition · ending:next-turn | The enemy is off-guard until the start of the witch's next turn | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-16h | "Your familiar can only distract a single enemy per round in this way." | economy:once-per-round | A second enemy in the same round is refused | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |

### WPL-17 Whisper of Wings

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-17a | "Spell List primal" | effect:class-profile | Choosing the patron makes the witch's spellcasting primal: the witch's spellcasting entry, made or kept by the module, has the primal tradition, and the witch's tradition-trait abilities read primal | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `primal`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-17b | "Patron Skill Nature" | effect:proficiency | Choosing the patron makes the witch trained in Nature by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.nature.rank` to 1 |  | ☐ |
| WPL-17c | "You gain the Murmuration hex cantrip" | effect:feature-granted | Choosing the patron puts the Murmuration hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Murmuration. The hex itself: WHX-11 |  | ☐ |
| WPL-17d | "your familiar learns Gentle Landing" | effect:feature-granted · reach:companion | Gentle Landing is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: WSP-02 |  | ☐ |
| WPL-17e | "Familiar of Nimble Flight" | effect:companion · reach:companion | The witch's familiar carries Familiar of Nimble Flight by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-036); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar |  | ☐ |
| WPL-17f | "When you Cast or Sustain a hex, your familiar can Fly up to 15 feet" | when:cast · when:sustain · reach:companion · effect:self-move | Casting or Sustaining a hex offers the familiar a Fly of up to 15 feet, a farther point refused, even without a fly Speed | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |
| WPL-17g | "this movement doesn't trigger reactions" | effect:self-move | The move offers no reaction triggered by movement to anyone | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |

### WPL-18 Wilding Steward

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-18a | "Spell List primal" | effect:class-profile | Choosing the patron makes the witch's spellcasting primal: the witch's spellcasting entry, made or kept by the module, has the primal tradition, and the witch's tradition-trait abilities read primal | partial: pf2e ActiveEffectLike overrides `system.proficiencies.aliases.witch` to `primal`; the witch's spellcasting entry is made by hand and nothing sets its tradition |  | ☐ |
| WPL-18b | "Patron Skill Nature" | effect:proficiency | Choosing the patron makes the witch trained in Nature by itself; a rank already higher is kept | pf2e ActiveEffectLike upgrade `system.skills.nature.rank` to 1 |  | ☐ |
| WPL-18c | "You gain the Wilding Word hex cantrip" | effect:feature-granted | Choosing the patron puts the Wilding Word hex cantrip among the witch's focus spells by itself, and taking the patron away takes it away | nothing — the patron grants no spell (pf2e's description names it only); fix: a rules patch (ADR-0007) on the patron adding a GrantItem of Wilding Word. The hex itself: WHX-26 / VS-117 | Cloud, world pf, a witch made with Wilding Steward: Wilding Word in the Hexes focus entry by itself (`grantsSpells`). Control: a GrantItem of a spell leaves it in no entry (driven), which is why the module places it. | ✅ |
| WPL-18d | "your familiar learns your choice of Summon Animal or Summon Plant or Fungus" | effect:feature-granted · reach:companion | Summon Animal or Summon Plant or Fungus, asked once when the patron arrives, is recorded among the spells the witch's familiar knows, by itself, kept by a replacement familiar, and the witch can prepare it | nothing — pf2e has no model of the familiar's known spells; fix: a rules patch (ADR-0007) on the patron adding the spell to the familiar's record (ADR-0009). The spell itself: VS-93, WSP-07 | Cloud, world pf, Summon Animal in the familiar's entry and on its known list by itself; kept by the replacement familiar (ZZ Witch L1). | ✅ |
| WPL-18e | "Familiar of Keen Senses" | effect:companion · reach:companion | The witch's familiar carries Familiar of Keen Senses by itself, always on, outside the daily familiar-ability count, and a replacement familiar carries it too | nothing — no GrantItem of the familiar-abilities item (FAM-035); pf2e's ItemAlteration only appends its text to every hex's description; fix: a rules patch (ADR-0007) on the patron granting it to the familiar | Cloud, world pf, Familiar of Keen Senses on the familiar by itself, always on, outside the picks (count 4 → 3 picks). | ✅ |
| WPL-18f | "When you Cast or Sustain a hex, your familiar gains your choice of an imprecise scent, tremorsense, or wavesense, with a range of 60 feet" | when:cast · when:sustain · reach:companion · check:caster-choice · effect:sense | Casting or Sustaining a hex asks scent, tremorsense or wavesense; the familiar has it, imprecise, 60 feet | nothing — text only: the patron's ItemAlteration appends it to every hex's description and links *Effect: Familiar of Keen Senses*, dragged by hand |  | ☐ |
| WPL-18g | "until the start of your next turn" | ending:next-turn | The sense is gone at the start of the witch's next turn | the linked effect's duration, dragged by hand |  | ☐ |
| WPL-18h | "it can immediately Point Out as a free action" | reach:companion · economy:action-cost | The familiar is offered Point Out at no action at once | nothing — text only: the patron's ItemAlteration appends it to every hex's description |  | ☐ |

### WPL-19 Lesson of Calamity

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-19a | "You gain the Stumbling Curse hex" | effect:feature-granted | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — the lesson has no rule elements |  | — |
| WPL-19b | "your familiar learns Ill Omen" | effect:feature-granted · reach:companion | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — the lesson has no rule elements |  | — |

### WPL-20 Lesson of Dreams

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-20a | "You gain the Veil of Dreams hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Veil of Dreams hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Veil of Dreams. The hex itself: WHX-25 |  | ☐ |
| WPL-20b | "your familiar learns Sleep" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: VS-16 |  | ☐ |
| WPL-20c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-21 Lesson of Elements

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-21a | "You gain the Elemental Betrayal hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Elemental Betrayal hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Elemental Betrayal. The hex itself: WHX-06 |  | ☐ |
| WPL-21b | "Your familiar learns your choice of Breathe Fire, Air Bubble, Hydraulic Push, or Pummeling Rubble" | effect:feature-granted · reach:companion · check:caster-choice | Taking the lesson asks which of the four spells; the chosen one is recorded among the spells the familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: VS-196, VS-177, VS-26, WSP-05 |  | ☐ |
| WPL-21c | "Your familiar learns your choice of breathe fire , gust of wind , hydraulic push , or pummeling rubble" | effect:feature-granted · check:caster-choice | **Ruling needed**: Archives of Nethys offers Gust of Wind where pf2e offers Air Bubble; the choice offers the list the ruling names | nothing |  | ☐ |
| WPL-21d | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-22 Lesson of Life

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-22a | "You gain the Life Boost hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Life Boost hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Life Boost. The hex itself: WHX-09 |  | ☐ |
| WPL-22b | "your familiar learns Spirit Link" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: VS-37 |  | ☐ |
| WPL-22c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-23 Lesson of Protection

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-23a | "You gain the Blood Ward hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Blood Ward hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Blood Ward. The hex itself: WHX-01 |  | ☐ |
| WPL-23b | "your familiar learns Mystic Armor" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: WSP-03 |  | ☐ |
| WPL-23c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-24 Lesson of Vengeance

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-24a | "You gain the Needle of Vengeance hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Needle of Vengeance hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Needle of Vengeance. The hex itself: WHX-12 |  | ☐ |
| WPL-24b | "your familiar learns Phantom Pain" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: VS-22 |  | ☐ |
| WPL-24c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-25 Lesson of Decay

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-25a | "You gain the Mycological Malady hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Mycological Malady hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Mycological Malady. The hex itself: WHX-31 |  | ☐ |
| WPL-25b | "your familiar learns Insect Form" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: WSP-10 |  | ☐ |
| WPL-25c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-26 Lesson of Favors

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-26a | "You gain the Return the Favor hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Return the Favor hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Return the Favor. The hex itself: WHX-33 |  | ☐ |
| WPL-26b | "your familiar learns Mind of Menace" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: WSP-12 |  | ☐ |
| WPL-26c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-27 Lesson of Memory

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-27a | "You gain the Unravel Knowledge hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Unravel Knowledge hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Unravel Knowledge. The hex itself: WHX-35 |  | ☐ |
| WPL-27b | "your familiar learns Hypercognition" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: VS-154 |  | ☐ |
| WPL-27c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-28 Lesson of Mischief

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-28a | "You gain the Deceiver's Cloak hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Deceiver's Cloak hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Deceiver's Cloak. The hex itself: WHX-29 |  | ☐ |
| WPL-28b | "your familiar learns Mad Monkeys" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: WSP-11 |  | ☐ |
| WPL-28c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-29 Lesson of Shadow

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-29a | "You gain the Malicious Shadow hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Malicious Shadow hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Malicious Shadow. The hex itself: WHX-30 |  | ☐ |
| WPL-29b | "your familiar learns Chilling Darkness" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: WSP-08 |  | ☐ |
| WPL-29c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-30 Lesson of Snow

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-30a | "You gain the Personal Blizzard hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Personal Blizzard hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Personal Blizzard. The hex itself: WHX-32 |  | ☐ |
| WPL-30b | "your familiar learns Wall of Wind" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: WSP-14 |  | ☐ |
| WPL-30c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-31 Lesson of the Flock

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-31a | "You gain the Sheltering Wings hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Sheltering Wings hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Sheltering Wings. The hex itself: WHX-34 |  | ☐ |
| WPL-31b | "your familiar learns Levitate" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: VS-75 |  | ☐ |
| WPL-31c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-32 Lesson of the Shark

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-32a | "You gain the Blood in the Water hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Blood in the Water hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Blood in the Water. The hex itself: WHX-27 |  | ☐ |
| WPL-32b | "your familiar learns Feet to Fins" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: WSP-09 |  | ☐ |
| WPL-32c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-33 Lesson of Vows

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-33a | "You gain the Censure Falsehoods hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Censure Falsehoods hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Censure Falsehoods. The hex itself: WHX-28 |  | ☐ |
| WPL-33b | "your familiar learns Ring of Truth" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: WSP-13 |  | ☐ |
| WPL-33c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-34 Lesson of Bargains

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-34a | "You gain the Over the Coals hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Over the Coals hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Over the Coals. The hex itself: WHX-38 |  | ☐ |
| WPL-34b | "your familiar learns Subconscious Suggestion" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: WSP-15 |  | ☐ |
| WPL-34c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-35 Lesson of Death

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-35a | "You gain the Curse of Death hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Curse of Death hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Curse of Death. The hex itself: WHX-36 |  | ☐ |
| WPL-35b | "your familiar learns Raise Dead" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: WSP-17 |  | ☐ |
| WPL-35c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-36 Lesson of Renewal

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-36a | "You gain the Restorative Moment hex" | effect:feature-granted | Taking the lesson (through Basic, Greater or Major Lesson) puts the Restorative Moment hex among the witch's focus spells by itself, raising the Focus Point pool by 1 up to 3 | nothing — the lesson has no rule elements; fix: a rules patch (ADR-0007) adding a GrantItem of Restorative Moment. The hex itself: WHX-39 |  | ☐ |
| WPL-36b | "your familiar learns Field of Life" | effect:feature-granted · reach:companion | The spell is recorded among the spells the witch's familiar knows by itself, kept by a replacement familiar | nothing — the lesson has no rule elements and pf2e has no model of the familiar's known spells; fix: a rules patch adding it to the familiar's record (ADR-0009). The spell itself: WSP-16 |  | ☐ |
| WPL-36c | "You gain this spell even if it's not on your tradition's spell list." | economy:requires | The witch can prepare the lesson's familiar spell even when it is not on the patron's tradition list; preparation refuses no such spell | nothing — pf2e does not check a prepared spell's tradition, so nothing refuses it today; the module's familiar-spell check must let it through |  | ☐ |

### WPL-37 Lesson of the Frozen Queen

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| WPL-37a | "You gain the Glacial Heart hex" | effect:feature-granted | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — the lesson has no rule elements |  | — |
| WPL-37b | "your familiar learns Wall of Ice" | effect:feature-granted · reach:companion | Nothing to automate: legacy (pre-remaster) item, not automated | nothing — the lesson has no rule elements |  | — |
