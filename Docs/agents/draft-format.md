# Writing a draft

A draft is a feature nobody has built yet, as JSON. `sim/index/draft.mjs` checks it and `sim/index/estimate.mjs` says what it would be
worth. What cannot be played or priced is listed, never guessed.

```json
{
  "name": "Dread Rebuke", "class": "saint", "subclass": "aries", "level": 6, "replaces": "saint:aries:second-cloth-technique",
  "cost": 1, "limit": "other", "delivery": "save", "save": "will", "targets": 1, "duration": 1,
  "outcomes": { "failure": [{ "type": "condition", "slug": "frightened", "value": 1 }], "criticalFailure": [{ "type": "condition", "slug": "frightened", "value": 2 }] }
}
```

| Field | What it takes |
| --- | --- |
| `cost` | 0 to 3 actions, or `"reaction"` (with a `trigger`) |
| `limit` | `"once"` a fight, `"other"` round, every `"round"` |
| `passive`, `stance` | on all the time; a passive costs nothing |
| `trigger` | own hit, own failed roll, ally hit, ally down, enemy enters reach, enemy leaves reach, enemy casts, turn start, turn end |
| `targets`, `area` | a number, or `"10-foot burst"`, `"30-foot emanation"` |
| `duration` | rounds, or `"fight"`; one round when it is left out, except for what wears off by itself (frightened, stunned) |
| `delivery` | `"auto"`, `"strike"` (on a hit), `"save"` (with `save`), `"check"` |
| `effects` | what always happens |
| `outcomes` | what each degree does: `criticalSuccess`, `success`, `failure`, `criticalFailure`. For a save they are the target's |
| `replaces` | the card of the feature that goes |
| `module` | for a homebrew class, the path of its spec |
| `notCovered` | what the draft does that this format cannot say. Write it down: it is repeated with every estimate |

An effect is written as the engine writes it:

- `{ "type": "condition", "slug": "frightened", "value": 1 }`
- `{ "type": "damage", "formula": "4d6" }`, `{ "type": "persistent", "formula": "1d6" }`
- `{ "type": "effect", "self": true, "effect": { "modifiers": [{ "domains": ["attack"], "value": 1, "type": "status" }] } }`: domains `attack`, `damage`, `ac`,
  `saving-throw`, and for its user `spell-dc` or `class-dc`. Without `self` it goes to an ally
- `heal` and `temp` (`formula`), `push`, `speed` and `reach` (`feet`), `resistance` (`amount`, to physical), `actions` (`value`), `reroll`

## Trying it in the engine

`node sim/index/check.mjs draft.json` puts the draft on its real class and plays the same days with and without it, the normal policy
deciding when to use it. It takes a few minutes and has a margin near ±0.9, so it settles only large differences. `--full` says how to play
it in all thirty cells on GitHub, for a margin near ±0.4; only those results are kept and teach the estimate anything.

A draft and a built feat that do the same thing can still differ by about half a point, because the policy may weigh them differently. A copy of
Intimidating Strike scored 0.5 under the original: the draft also weighed the critical hit's frightened 2, and was used a little too often.
Weighed the same way, the two were level (0.1 ±0.1).

## Reading the estimate

`raw + actions + stacking + reaction + displaced = total`. Actions are charged at what they earn **this** class. Never quote the total without its
margin, nor leave out its warnings. An effect on one degree alone is weighed by how often that degree comes against a creature of one's level.
