# One use pipeline, with four doors

An ability reaches the table four ways in pf2e — a spell through `SpellcastingEntryPF2e#cast`, an action
through its `toMessage`, a feat through its own `toMessage`, a consumable through `ConsumablePF2e#consume` —
and from 1.8.0 all four run the same **use** pipeline, with the same stages. Before 1.8.0 only the first two
did, so a feat (Megaton Strike, Deep Freeze, Negate Damage) or a gadget could not be aimed, refused or given
a rider that waited for it.

## Why

Whether an ability is stored as an action, a feat or a consumable is a pf2e storage detail, not a rules
difference: an unstable feat and an unstable action are refused by the same lockout, a gadget's burst is
aimed like a spell's. One pipeline means every stage written for one door works at the other three —
requirements, forbids, area targeting, frequency, the flourish ledger — and a new door later (a rune's
activation) is a wrap, not a rewrite.

- **Not a second pipeline for feats.** Two pipelines with overlapping stages would have to be kept in step
  by hand, and a stage registered on one would silently miss the other.
- **Not a gate on the posted card.** A card can be refused, but by then nothing can be aimed or chosen.

## Consequences

- The pipeline keeps its published name, `castPipeline`, and its stages keep their signatures; a stage that
  only makes sense for spells tests what it is given.
- A consumable's deletion waits until the pipeline's `after` stages have run, so a rider resolved against
  the gadget finds it.
- `build/test-automation.mjs`'s list of wraps gains the feat and consumable doors; the old single wrap on
  `consume` (the sickened refusal) becomes a stage.
