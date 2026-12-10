# The witch's familiar is pf2e's familiar, kept like a Dependent

A witch's familiar is pf2e's own **familiar** actor, linked to its master by `system.master.id`. This module keeps it
the way it keeps a **Dependent** (ADR-0005): it makes one when the witch has none, gives it the familiar ability its
patron names, replaces it at the next daily preparations after it dies, and treats it as the holder of the witch's
spells. About a third of the class says "your familiar…": it learns the spells, the patron acts through it, the witch
Refocuses by communing with it, and its death costs the witch her preparations.

## Considered options

- **An NPC Dependent, as the construct.** ADR-0005 turned pf2e's familiar down for a construct because a familiar's
  statistics — the master's level and saves, a fixed set of abilities — are not a companion's. For a familiar they are
  exactly right, and pf2e already derives them, counts the master's daily abilities, and every familiar ability item
  and other module expects the familiar actor. Rebuilding that on an NPC would be a second, worse familiar.
- **Leave the familiar to the player.** pf2e lets a player make one by hand. Then nothing knows which familiar is the
  witch's, and "if your familiar dies", "spells your familiar knows" and "commune with your familiar" have nothing to
  read.

## Consequences

- The witch's familiar is the familiar actor whose master is the witch; the module makes it if there is none and
  records it on the witch.
- The familiar's known spells are recorded on it. Preparing a spell the familiar does not know into a witch's entry is
  refused; spells the patron and lessons grant are added to it as they arrive.
- After the familiar dies, the next daily preparations replace it with one that knows the same spells and has the same
  patron ability.
- The patron's familiar ability is always on and does not count against the daily ability count, which is enforced:
  adding an ability past it is refused, and the picks may be changed at each night's rest.
- In an encounter the familiar acts only when Commanded. pf2e familiars carry no traits, so the minion rules key on the
  actor type, not the minion trait.
- The homebrew's own familiar code moves onto this later, in its own change.
