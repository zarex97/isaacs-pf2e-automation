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

Not tried yet: ten official feats are to be hidden, rebuilt as drafts from their rules text and estimated. Until that average miss is written
here, use estimates to rank ideas and not to price them.
