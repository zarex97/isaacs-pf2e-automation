# Healing counts in the score

VORP's middle third used to be the damage the party took, as a share of its Hit Points. Healing never lowered it. It is now the
party's deepest deficit: the largest share of its Hit Points missing at any moment of a fight. Decided by the user for #333 (#343).

## Why

- **Healing was worth nothing.** A cleric who undid half the damage of a fight scored no more than one who did not. It stood 22nd
  of 29 classes; with the deficit it stands 12th. The classes that do not heal moved by less than a point.
- **Healing is not simply damage taken back.** Taking it off the damage would pay a party for healing just before the last foe
  falls. The deepest deficit only moves when the healing came in time.

## Consequences

- Bands v1 to v4 hold the old score. A class is not compared with them across the change; `vorpTaken` gives the old score from any run.
- Both are worked out from the same days, so nothing had to be played again.
- A heal that was not needed, or came after the worst moment, earns nothing, however large.
- The exchange rate of healing is fitted on the new score, and is higher for it.
