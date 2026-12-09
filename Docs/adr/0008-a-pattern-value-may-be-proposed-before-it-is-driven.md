# A pattern value may be proposed before it is driven

Amends `0004-patterns-are-tagged-on-clauses-from-a-closed-list.md`. A new value may enter the vocabulary as
**proposed**: it names the clause that will become its precedent, rows may carry it, and it is promoted —
the `proposed` mark removed, its modules named — when that clause goes ✅.

## Why

ADR-0004 lets a value in only with a ✅ clause to cite. That holds while trackers are written after the code,
as the spell trackers were. The Inventor's trackers are written first, and about twenty of their moves are
new ground — a cooldown, a ten-minute retune that ends a lockout, a reaction offered before an attack is
rolled. The two strict readings both fail:

- **Tag with the nearest existing value.** That is the false precedent ADR-0004 exists to prevent: a
  lookup would send the next author to code that does something else.
- **Leave the cell empty.** It breaks the "every row is tagged" check, and hides exactly the clauses that
  are new ground.

## Consequences

- A proposed value's precedent must exist and carry it, at any mark. It need not name a module yet.
- `npm test` fails on a proposed value whose precedent is ✅: it is time to promote it.
- The lookup counts a proposed value at half weight, so a driven precedent outranks a planned one.
- `Docs/patterns.md` marks proposed values as such.
