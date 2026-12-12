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
