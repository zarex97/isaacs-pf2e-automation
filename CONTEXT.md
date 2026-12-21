# Isaac's PF2e Automation

Automation for the Pathfinder Second Edition system on Foundry VTT: aiming areas, a single wrapper per
intercepted method with stages hanging off it, and the allowances pf2e writes down but does not enforce.
Other modules — the homebrew this was extracted from first — build on it through its API.

## Language

### Area targeting

**Area**:
The shape an ability affects — burst, cone, cube, cylinder, emanation, line, ring or square — and its size.
Either the system's own `system.area`, or authored in the item's flags (a **synthetic area**, for "creatures
within 30 feet").

**Placement**:
One area put on the board as a Scene Region, aimed, and confirmed. An ability may make several.

**Origin**:
The token a cast is measured from — range, line of effect, where a self-anchored area sits. The caster's own
token unless a registered **origin resolver** names another.

**Catch**:
Who a placement contains, each judged by the ability's rule: caught (targetable) or rejected with a reason.
Never "hit" — nothing has been rolled yet.

**Review**:
The dialog after a placement that lists who was caught and who was rejected, and lets the caster confirm,
re-aim or call it off.

**Authored**:
Written for area targeting — the item carries `areaTargeting` config in a **flag scope**. An authored item
always aims; the scope setting governs everything else.

**Scope predicate**:
A registered rule that puts an unauthored item in scope under the `registered` setting.
_Avoid_: "Technique" — that is one homebrew's word for its own focus spells.

**Flag scope**:
A module id whose flags this module reads authored config from — its own first, then each registered one.

### Pipelines

**Pipeline**:
The one wrapper on an intercepted method, plus its ordered stages.
_Avoid_: "hook" for a stage — a Foundry hook cannot be awaited, ordered, or made to refuse.

**Stage**:
One registered step on a pipeline, with a name and a priority. Lower priority runs first.

**Use**:
An ability reaching the table — a spell cast, an action or feat used, a consumable activated. One pipeline
serves all four; a spell's **cast** is its use.
_Avoid_: "activation" for a consumable's use, "cast" for anything but a spell.

**Cooldown**:
A span of time after an ability ends or goes wrong during which its use is refused — Overdrive's minute,
its 1d4 rounds.
_Avoid_: "frequency" — an **Allowance** counts uses; a cooldown counts time.

**Refuse**:
What a `before` stage does to stop the cast, the reroll or the use. A refusal says why itself.

**Step provider**:
A registered source of heightening steps the cast rank cannot express.

### Allowances

**Allowance**:
An item's frequency — uses per interval. pf2e counts some and refills some; this module enforces and refills
the rest.

**Period**:
A named interval another module turns over itself (a homebrew's "Zenith day"); `refillPeriod` refills it.

### Riders

**Rider**:
What an item does to a creature *besides* damage, authored in its `riders` flag: an **event**, the
outcomes it fires on, a predicate, and what it applies.

**Event**:
What a rider keys off — a save rolled, a Strike resolved, damage applied, a turn starting or ending, an
aura ticking. Each names whose items are read.

**Apply type**:
What a rider does — `condition`, `save`, `counteract`, `prompt`… A built-in one, or one a module registered.

**Origin** (of a rider):
The creature whose item the rider is on; it is the origin of the DC, the area and anything `self`.

**Snapshot**:
The world as it was before a pass applied anything. Riders are chosen against it, so an escalation ladder
advances one step per hit; a `live` rider is chosen against the world as the pass leaves it.

**Receipt**:
What a pass applied, kept on the message, so a reroll can take back exactly that and nothing else.

**Relay**:
The socket path from whoever saw the event to the active GM, who is the only one who may write to every
sheet. No GM online: the caster is told, once per cast.

**Extension**:
A registration on `api.riderExtensions` that answers a question the engine asks — a DC, a statistic, a
duration — on behalf of content the engine knows nothing about.
_Avoid_: "branch" — the engine has none for any one class.

**Lingering area**:
A Region a cast leaves behind, expiring with world time.

**Enemy terrain**:
Difficult terrain that only slows the origin's opponents.

### Vanilla content

**Vanilla table**:
Config for content nobody authored for this module, by slug, in the shape item flags carry — this module's
own (`data/vanilla.json`), plus entries other modules **register**.

**Authored key**:
A flag key content is written with (`areaTargeting`, `riders`, …), which a table entry may supply. Every
other flag is state the module wrote itself.
_Avoid_: "flag" for a table entry's key — it is not on the item.

**Deferred**:
A table rider left to another active module that already covers the spell.

**Rules patch**:
A correction to the rule elements pf2e itself ships on an item, applied whenever the item is prepared and
listed on the **Indicator**. Temporary by intent: it is dropped once pf2e ships the fix.
_Avoid_: "override" — the item's own authored config is never patched.

**Indicator**:
The mark on an automated item's sheet and chat card, and the panel it opens: what is automated, from
where, what was deferred, and the GM's per-key switches.

### Inventor

**Innovation**:
The one item or creature that is an inventor's invention — a suit of armor, a weapon, a construct, a light
mortar. Its identity matters: "while wearing your innovation" means that suit, not any armor.

**Dependent**:
A creature or object this module creates for an owner and keeps in step with the owner's level and choices:
a construct companion (an NPC actor), a light mortar (a hazard actor — pf2e's object, with Hardness and a Broken
Threshold — deployed, Aimed, Loaded and Launched through actions granted to its owner).
_Avoid_: "minion" (a trait; the mortar has none), "companion" alone (the mortar is not one).

**Unstable use**:
A use of an ability with the unstable trait, whether the trait is its own or chosen at use for a bigger
effect (**stable** / **unstable**). A flat check follows it.

**Lockout**:
An innovation's state after a failed unstable check: every unstable use of it is refused until a **Retune**.
It belongs to the innovation, not to the inventor.

**Retune**:
The 10-minute activity that ends a **Lockout**.

### Witch

**Patron**:
The otherworldly being a witch serves. It sets the witch's tradition and patron skill, and names the hex
cantrip, the spell the familiar first learns and the familiar ability it grants.

**Hex**:
A focus spell or cantrip with the hex trait. A witch casts at most one hex a turn; a second is refused.

**Lesson**:
What a patron teaches at 2nd, 6th and 10th level: a hex, and a spell the familiar learns.

**Familiar**:
pf2e's own familiar actor, linked to its master. For a witch it is kept like a **Dependent** — made if
missing, given its patron's ability, replaced after it dies — and it holds the spells the witch prepares.
_Avoid_: "pet", "companion" (an animal companion is another thing).

### Patterns

**Clause**:
A verbatim fragment of a rule's text that can fail on its own — `VS-43e` is one. The unit a tracker drives
and a pattern is tagged on. A spell, feat or condition is the union of its clauses.

**Pattern**:
One reusable mechanical move a clause makes — "pulled toward a centre", "a save on entering", "a ray per
action". Written `facet:value`, or `facet:value/variant` where two variants are done by different code
(`effect:forced-move/pull`, `effect:forced-move/push`), from a closed list.
_Avoid_: "shape" — an **Area**'s shape is burst, cone, line and the rest, and nothing else.

**Facet**:
One axis patterns sort on — when it fires, who it reaches, what it does, how it ends, how it scales. Every
pattern sits on exactly one facet.

**Precedent**:
An implemented clause sharing patterns with the one being written: the first place to look before writing
anything new.

### The Simulator

**Simulator**:
The offline Monte Carlo combat engine that measures how strong a class is against Paizo's own classes,
crediting every roll to whoever changed its outcome.
_Avoid_: "balance system" — Libra's Balance and The Balance are homebrew names already.

**Band**:
The spread of VORP that Paizo's own classes reach at one level in one encounter: the range a class may sit in
and be called on par.

**Band position**:
Where a class sits against the Band — above, inside or below. The Simulator's verdict.
_Avoid_: "balanced" / "unbalanced" as a verdict; say which side of the Band.

**VORP**:
Value over replacement: what a party gains in clear speed, how far from defeat it stays and fights survived when the class
under test fills the fourth seat instead of a neutral one. Healing in time counts.

**Effective DPR**:
Damage per round counting only the hit points a target actually had left. Overkill is not damage.
_Avoid_: DPR unqualified when overkill matters; say Raw DPR for the uncapped figure.

**Counterfactual credit**:
The outcome change a modifier caused on one roll — the same roll re-judged without it — given to whoever
supplied the modifier, and split between providers when several did.

**Shadow turn**:
The turn an enemy would have taken with the actions it was denied, used to price that denial.

**Build**:
A class, its subclass, and the choice taken at each slot, at one benchmark level. The thing the Simulator
measures; comparing subclasses or feats is comparing Builds that differ in one choice.

**Slot**:
A choice on a Build other than its Subclass, with a default and alternatives: a class feat level, or a class's
second axis (a wizard's thesis, a cleric's deity, a sorcerer's tradition).

**Swap**:
A Build that differs from the Default line at one Slot only. Feats and second axes are measured by Swaps,
never by searching whole lines.

**Atom**:
One rule effect on one creature, with how it is delivered, whom it is aimed at and how long it lasts: frightened 1 on a
Will save, +1 status to attack for a round. A feature is a bundle of Atoms, and the same effect from two classes is one.
Its cost is not part of it.
_Avoid_: effect alone, which in pf2e is an item on a sheet.

**Ledger**:
What each Atom of a Build did in its fights: how often it was used, landed, took part in a roll or a turn and changed it,
and the credit it earned. It explains a score and never enters one.

**Probe**:
A plain character with one Atom put on it, used on a fixed schedule whatever the policy thinks of it, and measured against the same
character without it over the same days.
_Avoid_: test, which is a check on the code.

**Price book**:
What each Atom is worth by level, measured by Probes, with what changing its targets, duration, delivery or frequency does to it.

**Action tax**:
What a character loses by spending an action, a reaction or a whole turn on nothing. It is taken off a feature's price, never
multiplied into it.

**Feature card**:
What the Simulator measured about one feature, short enough to read: its value with its source and margin, its effects, how often it was used
and landed, and what it resembles.

**Draft**:
A feature nobody has built yet, written as data, to be estimated, varied and tried. What cannot be played or priced is listed with it.

**Power budget**:
What a class is worth in three steps: its numbers alone, its class features, its feats. Set beside the official classes' steps.

**Removal**:
A Build with one thing taken away, measured against the same Build whole over the same days. What a feature is worth to
its class.
_Avoid_: Swap, which puts something else in its place; ablation.

**Subclass**:
The choice that splits a class into siblings — a Saint's Cloth, a Soulbound's Spirit, a Stargazer's Path, an
Assimilator's Instinct, a Barbarian's instinct. Siblings are each placed against the Band, and their spread is
held to the widest Paizo spread. A class that chooses two such things has one Subclass, its main axis; the other
is a Slot.

**Default line**:
The feats a subclass's Build takes when nothing else is being compared — what a competent player picks.

**Reference party**:
The three fixed Paizo characters who sit beside the class under test in every simulated fight: three different
classes, none a healer, each a whole Build on its class's Default line, played as it would be under test.
_Avoid_: control group — Control is the negative case of a drive in the homebrew's language; synthetic — that is the
Replacement.

**Replacement**:
The neutral character with no class features who takes the class under test's seat for the baseline: the floor a class
must beat. Not a class, and never in the Reference party.

**Plain caster**:
The Replacement's counterpart who casts: no class features, one cantrip, standing at the back. Single effects are put on one of the
two to be priced. Not a class, and never in a Band.

**Benchmark level**:
One of the five levels a Build is measured at: 1, 5, 10, 15 and 20.
_Avoid_: snapshot — a Snapshot is a rider's frozen origin.

**Action denial**:
Actions an enemy loses to a condition or forced movement, priced by its Shadow turn.
_Avoid_: control, for the same reason as Reference party.

**Condition averted**:
A condition kept off an ally — resisted, avoided or removed — priced by its own Shadow turn: what it would have
taken from that ally. The mirror of Action denial, credited to whoever kept it off.

**Priority**:
How much a side wants a creature gone, or kept up: what its next turn is expected to contribute — damage, healing,
help and hindrance alike — over how hard it is to drop. Enemies focus the highest Priority they can reach; allies
protect their own.
_Avoid_: threat — Threat per action is the policy's own measure of what one action is worth.

**Roster**:
The kind of enemies a benchmark encounter is built from: the synthetic creatures of GM Core's tables, or a fixed
sample of real bestiary creatures. A Band names the Roster and the Reference party it was measured against.

**Mispricing**:
A feature whose value in the Simulator disagrees with the points price its class guide gives it. The value is what the
class loses without it (a removal), set against the class's going rate of VORP per point; credit was used before removals
existed.

**Catalogue**:
Every class feat and class feature a class can take, each named in its spec and marked modelled, Inert or
Unmodelled. Coverage is counted over the Catalogue.

**Inert**:
An item that changes nothing in the benchmark's fights — a downtime feat, a skill trick, an immunity no
benchmark creature tests. Counted as covered, with its reason.
_Avoid_: unmodelled, for these: an Inert item was looked at and has nothing to play.

**Unmodelled**:
Anything that matters in a fight but the Simulator does not play yet — a rule element or rider it cannot read,
an activity no one has written. Listed in the report, never silently valued at zero.

**Coverage**:
The share of a Build the Simulator modelled. Every Band position is stated with its coverage.

**Shard**:
One of n slices of a run's work items, each item in exactly one slice. The Simulator's results do not depend
on how a run is sharded: n slices merged give the same report as one run.
_Avoid_: batch, chunk — a Shard is defined by the run's item order, not by size.

**Spread run**:
A Simulator command run as many Shards on separate machines at once, their results merged into one report.
_Avoid_: distributed run, cloud run — where the Shards execute is not part of the term.
