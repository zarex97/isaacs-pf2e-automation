# Designing with the Simulator

For an agent asked to make a new feat, feature or spell, or to adjust one. The Simulator has played every official class and the homebrew
ones; this is how to use what it measured without reading raw runs or doing sums by hand.

Read [`sim/data/index/brief.md`](../../sim/data/index/brief.md) first. Then ask, by either door:

```sh
npm run sim:query -- headroom '{"class":"saint"}'
claude mcp add simulator -- node sim/index/mcp.mjs      # the same five tools, over MCP
```

## The loop

1. **Find the headroom.** `headroom` says where the class sits at each level and in each kind of fight beside the official range, what its
   score is made of, how busy its reaction is, and which bonuses are already there. Decide what the change is *for*: a level, a kind of
   fight, a thing the class cannot do.
2. **Read precedents.** `search` by level, tags and value, then `like` the one that comes nearest. An official feat measured by taking it
   away is worth more than any estimate.
3. **Draft it** as data: [`draft-format.md`](draft-format.md). Write what the format cannot say in `notCovered`.
4. **Estimate.** Read the steps, not only the total. A large `actions` step says it costs too much for this class, a large `stacking` step that
   the bonus is already there, a large `reaction` step that the reaction is taken.
5. **Tune one thing at a time** with `sweep`.
6. **Check it in the engine.** `check` takes a few minutes and settles only large differences. Before proposing anything, play it in full on GitHub
   (`node sim/index/check.mjs draft.json --full` says how).
7. **Propose.** The rules text, the estimate, the full check, the three precedents, and what the Simulator could not see.

## The rules

- **Never do the arithmetic by hand.** Ask the tools.
- **Never quote a value without its margin**, nor one Band's figure beside another's. "Too small to measure" is not zero.
- **Say what the Simulator cannot see**: exploration, social play, secrets, flying, and whatever is in `notCovered`. A feat that is all of that
  is not worth nothing; it is worth something this cannot tell.
- **A measured loss beats an estimate**, and an estimate beats a guess. The source is in every answer.
- **An empty Slot flatters a feat.** Values from a Removal are against nothing in its place. Look at what else the Slot offers.
- **Never change a class without the user's approval.** Agents propose; the user decides.

## How far to trust an estimate

**The tools rank ideas roughly; they don't price them.** In the blind trial (Band v5, `node sim/index/blind.mjs`), ten official feats were
hidden from the index, rebuilt as drafts from their rules text (`sim/data/blind-feats.json`), estimated, and set beside what their classes
lost without them. The 20 estimates missed by **2.1 VORP** on average (bias −0.1). Only 8 fell within their own margin, and they put the
feats in the measured order to 0.43 (1 is the same order).

How far off depends on how the feature is used:

| Kind | Estimates | Average miss | Reads |
| --- | ---: | ---: | --- |
| A reaction | 6 | 0.8 | about right (+0.4) |
| Always on | 2 | 0.9 | a little low (−0.9) |
| Once a fight | 8 | 3.0 | high (+1.2): a "once a fight" that needs a trigger is used less than once |
| Every round | 4 | 3.1 | low (−3.1): its actions are charged every round, and the policy uses it only when it pays |

So:

- Trust a reaction's or a passive's estimate to about a point.
- Treat an every-round ability's estimate as a floor.
- Treat a conditional once-a-fight ability's estimate as a ceiling.
- For anything you will propose, **check it in the engine** (`node sim/index/check.mjs draft.json`, then `--full`). The check measures; the
  estimate only says where to look.
