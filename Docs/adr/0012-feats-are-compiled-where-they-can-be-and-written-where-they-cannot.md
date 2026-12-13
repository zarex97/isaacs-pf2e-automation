# Feats are compiled where they can be and written where they can't; every feat is catalogued

The Simulator measures every remaster Paizo class, every Subclass, and every class feat and class feature (and the
homebrew's classes the same way). About 1,990 class feats exist. Each class's **Catalogue** names every one of
them in its spec as modelled, Inert or Unmodelled. Feats whose rule elements follow a common pattern are turned
into engine effects by a **feat compiler** in `sim/`: a flat or typed bonus, extra damage dice, a degree-of-success
step, a resistance, a self-effect activity. Everything else is a hand-written plugin in the class's spec:
activities, stances, reactions and signature mechanics. Anything neither path covers is listed as Unmodelled.

## Why

- **The patterns repeat; the text doesn't.** Roughly a quarter to a third of class feats carry rule elements in a
  few recurring shapes. Written once and tested once, they are right everywhere, and a pf2e update to them reaches
  the Simulator without anyone touching a spec. 69% of class feats carry no machine-readable rules at all (770 of
  the 984 activities among them), so no compiler reaches them. They are written by hand, class by class.
- **Hand-writing everything** was the most faithful option, but it is the biggest job. The same pattern would be
  copied hundreds of times by different hands and drift apart, and it breaks the rule that numbers come from the
  content.
- **The compiler alone** was cheap and automatic, but it left Coverage around 30%. What it misses are exactly the
  activities that separate one Subclass from another. A verdict resting on that would not be worth reporting.
- **The Catalogue keeps it honest.** Coverage is counted over every feat a class can take, so the hand-written
  share can grow class by class without a gap ever being hidden. An Inert feat (downtime, a skill trick) counts as
  covered, with its reason.

## Consequences

- A compiled pattern is wrong across many feats at once, so every pattern has a closed-form test.
- Each class batch adds an ordering check drawn from the community guides' consensus, and a batch that breaks an
  earlier check doesn't merge.
- Default lines come from written rules plus a cited search of community guides. When a guide's pick loses clearly
  in the Simulator's Swaps, it stays the default and the report flags the disagreement.
- Feats and second axes are measured by Swaps, never by searching whole lines. A whole-line optimizer is #126.
