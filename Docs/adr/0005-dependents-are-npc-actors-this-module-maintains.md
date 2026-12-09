# Dependents are NPC actors this module maintains

An inventor's construct companion and its light mortar exist on the board as **Dependents**: NPC actors this
module creates for their owner, links by flag, and keeps in step with the owner's level, tier and
modifications every time the owner is prepared. pf2e ships neither — no construct-companion actor, no
siege weapon, no stat block for either — and about a hundred clauses (Command, "if your innovation is a
minion", Launch, the mortar's AC from the class DC) need one to exist.

## Considered options

- **A third-party companion module** (PF2e Animal Companions). It would be this library's first dependency,
  and it models animal companions, not constructs or objects.
- **pf2e's familiar actor.** Familiars have their own statistics model — the master's level and saves, a
  fixed set of abilities — which is not a companion's or a siege weapon's.
- **A vehicle actor for the mortar.** It has AC, Hardness, HP and Speed, but brings crew and piloting, and
  lacks Reflex. Two models for two Dependents would mean two preparation stages and two origin resolvers.
- **A token with statistics in flags.** Nothing in pf2e could then target it, damage it or roll its save.

One model serves both: an NPC can be targeted, damaged and saved like any creature or object on the board,
and the module owns the numbers on it.

## Consequences

- The owner's preparation writes the Dependent's statistics. A hand edit to a Dependent's statistics is
  overwritten; its position, conditions and Hit Points are its own.
- Its statistics come from the rules text, which pf2e does not ship — Archives of Nethys' remastered text,
  snapshotted beside pf2e's (`build/data/aon-text.json`) so the tracker can be held to it offline.
- Range, line of effect and an area "from your innovation" are measured from the Dependent through an
  origin resolver.
- Command is a granted action that spends the owner's actions and gives the Dependent its own.

## Amendment (built, 1.8.0)

The light mortar is a pf2e **hazard** actor, not an NPC. Driven, an NPC would have needed Hardness, a Broken Threshold and
object immunities written in by hand; a hazard is pf2e's object and has the first two as fields and takes
`object-immunities`, while it shares the NPC's AC, Hit Points and Fortitude and Reflex. It still has no crew and no
piloting, which is what ruled the vehicle out. The construct stays an NPC: it is a creature with Strikes and skills.
