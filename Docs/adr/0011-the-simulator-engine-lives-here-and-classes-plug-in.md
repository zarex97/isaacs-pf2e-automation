# The Simulator's engine lives here; each class brings a spec and a plugin

The Simulator — an offline Monte Carlo combat engine that places a class's Builds against the Band Paizo's own
classes reach — lives in this repo under `sim/`, outside the module zip. Its rules core, Reference party,
synthetic enemies and the extractor that reads Paizo's classes out of the pf2e packs are all here. Each
homebrew class is a **spec** (a JS module: data for the items, the default line and each slot's alternatives;
small scoring functions for its action policy) plus a **plugin** on the engine's events for any mechanic no
Paizo class has, and both live in the homebrew repo beside the content they describe.

## Why

- **Generic, so here.** Degrees of success, MAP, conditions, the Reference party and the Band know nothing
  homebrew — the same reason the rider engine moved here (homebrew ADR 0006). The engine imports this repo's
  pure modules (`scripts/lib/degree.mjs`, the predicate tests) instead of re-deriving them.
- **Not a third repo.** A third repo would need its own pinned copy of those modules and its own CI checkout of
  both modules; the homebrew's CI already checks this repo out at its tag, so the specs reach the engine the
  way the tests already do.
- **Numbers from the content, policy by hand.** A hand-written spec drifts from the item the moment a die
  changes; a spec compiled from the packs would mean re-implementing pf2e's rule elements and every rider. The
  extractor reads damage, heightening, actions, frequency, pool cost, traits and a fixed subset of rule
  elements and rider apply types; the spec adds only what JSON cannot say. The build fails when a spec names an
  item that does not exist or overrides a number that has drifted.
- **The engine never learns a homebrew name.** A release ladder, Mass or the Sky's Ascendant arrive as
  plugins, the shape this repo's pipelines already give stages.

## Consequences

- Anything the extractor does not understand is **unmodelled**: the report lists it, and every Band position
  carries the share of the class it rests on.
- Paizo's classes are extracted from `../pf2e-14-dev` and committed as a snapshot, so CI and cloud sessions need
  no pf2e source, and a pf2e upgrade is a reviewed diff of that snapshot.
