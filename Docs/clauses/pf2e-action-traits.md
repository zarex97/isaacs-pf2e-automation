# Clauses — pf2e action traits

*Generic: what an action trait limits, for every action that carries it, across every item — not one class's alone.
Today it holds the flourish trait, which pf2e prints as a label and nothing enforces, in pf2e or in this module. An
item tracker whose action is a flourish (Munitions Master's Focused Fire and Recoiling Relocation, among others) cites
the row here. Every clause starts ☐: nothing here is driven yet.*

**Tracker issue:** #TBD · **Source:** pf2e 8.4.1's own text (`build/data/pf2e-item-text.json`), and Archives of
Nethys' remastered text where pf2e ships none (`build/data/aon-text.json`).

## How a row is marked

| Mark | Meaning |
| :-- | :-- |
| ☐ | Not yet driven |
| ✅ | Driven live; the clause happened by itself |
| ⚠️ | Driven live; partially happens — the gap is named in **Evidence** |
| ❌ | Driven live; does not happen |
| 🔧 | Was ❌ or ⚠️, a fix has landed, awaiting re-drive |
| — | Nothing to automate (pure roleplaying / GM ruling) |

**Clause** is a verbatim fragment of the trait's description; `node build/check-item-trackers.mjs` asserts it still is
one. **Patterns** tags the clause from `Docs/patterns.md`. **Must happen** is what a drive has to see. **Static check**
says what makes it happen today. *How a clause is driven — the rig, the traps and what a ✅ owes — is
`Docs/tools/live-verification.md`.*

## Progress

| Mark | Clauses |
| :-- | --: |
| ☐ | 1 |
| ✅ | 0 |
| ⚠️ | 0 |
| ❌ | 0 |
| 🔧 | 0 |
| — | 0 |
| **Total** | **1** |

## The items

| ID | Item | Name | Source |
| :-- | :-- | :-- | :-- |
| AT-01 | — | The flourish trait | trait:flourish |

### AT-01 The flourish trait

| ID | Clause | Patterns | Must happen | Static check | Evidence | Status |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| AT-01a | "You can use only one action with the flourish trait per round." | economy:flourish | A second flourish use in the same round is refused at use — across items (a flourish feat after a flourish action, or a spell, or a Strike from a flourish ability) — and the first flourish of the next round is allowed | nothing — pf2e only labels the trait (`CONFIG.PF2E.actionTraits.flourish`); no module stage counts it | **Ruling:** the round is the creature's own: it resets at the start of its turn, so a flourish reaction off-turn counts against the round it falls in | ☐ |

## Rulings

- **AT-01a** — "Per round" counts from the start of the creature's turn to the start of its next, so a flourish used
  as a reaction on another creature's turn counts against the round it falls in. Listed here for the owner to
  overrule.
