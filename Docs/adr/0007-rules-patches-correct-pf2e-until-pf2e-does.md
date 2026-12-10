# Rules patches correct pf2e until pf2e does

pf2e's own content sometimes gets a number wrong — Extensible Weapon adds 5 feet of reach to every attack,
the revolutionary modification list never offers Hyper Boosters, Tamper's penalty reaches land Speed only.
From 1.8.0 a vanilla-table entry may carry a **rules patch**: a correction to the rule elements pf2e ships on
that item, applied whenever the item is prepared. Each patch is reported upstream as well, and dropped once
pf2e ships the fix.

## Why

Automating a class completely cannot wait on pf2e's release schedule, and the two other routes fail:

- **Editing the owned item.** Owned items are copies taken at grant time; an edit reaches one character's
  copy and never the next grant, and it hides the correction inside the actor.
- **Upstream only.** Right in the end, but the rows stay ❌ until then, and the GM has no way to know which of
  pf2e's numbers are wrong today.

A patch lives beside the table entry, so it reaches every copy, old and new, and the **indicator** lists it:
the GM can see exactly what was corrected and switch it off.

## Consequences

- A patch names the pf2e version it was written against. When pf2e updates, the check that the patch still
  applies cleanly fails loudly rather than patching rules that have moved.
- An item's own authored config is never patched — a patch corrects pf2e, not another module.
- Refusals and patches never step aside for another automation module (the coexistence setting): another
  module applying an effect does not correct a wrong number or enforce a limit.
- **A patch that leaves a choice or a grant is written into the copy being created.** pf2e runs a
  `ChoiceSet`'s or a `GrantItem`'s creation step with the rule's source *by position*
  (`itemSource.system.rules[i]`), so a rule that exists only in prepared data has no source and the creation
  throws. When the patched list holds either key, the copy being created is given the patched rules in its
  source and flagged `rulesPatched`, and it is never patched again. This is the one place a patch is written
  to an item: switching the key off afterwards leaves a choice already made where it is (*Advanced
  Breakthrough*, *Basic Modification*, which pf2e ships with no rules at all).
