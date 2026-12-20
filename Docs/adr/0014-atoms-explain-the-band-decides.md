# Atoms explain a class; the Band decides about it

The Simulator records what every small effect of a class did: an **Atom** is one rule effect on one creature (frightened 1,
+1 status to attack, 1d6 fire), and the **Ledger** holds how often each was tried, landed, took part in something and
changed it, with the Hit Points it earned. None of it enters a class's score. VORP is still the party's result with the
class against the party's result without it, and the verdict is still its Band position.

Built for #333 (#339).

## Why

- **Effects overlap.** A hit made by a +1 and a flank together belongs to both, frightened is worth more the more attacks
  follow it, and two strong actions compete for the same turn. A sum of Atom values is not what the class is worth, and
  would be wrong by the most for the classes with the most going on.
- **Hit Points are not points of VORP.** A point healed, a point prevented and a point dealt move a fight's length, its
  losses and its safety by different amounts, at every level.
- **The score must not depend on our bookkeeping.** An Atom filed under the wrong name is a wrong explanation. In the
  score it would be a wrong verdict.

## Consequences

- What a feature is worth to its class is measured by taking it away (Removals). Where a Removal and the Ledger disagree, the
  Removal is right, and the Ledger is where to look for the reason.
- A feature's Atoms add up exactly to the credit the pillars already gave it, and the checks hold them to it. The Ledger
  splits credit; it never makes any.
- Keeping a Ledger changes nothing in a fight, so a run may keep one or not and reach the same score.
- An Atom leaves its cost out. Frightened 1 for one action and for two is one Atom; the action is its feature's.
- The Ledger is plain data, as a rewound turn must vanish from it.
