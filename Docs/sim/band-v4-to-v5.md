# Band v5 beside Band v4

Both Bands put each of Paizo's 29 classes in the fourth seat at levels 1, 5, 10, 15 and 20, 1000 trials a cell, seed 1,
with the same party, Roster, targeting, gear and rest. Between them two things changed, and each was measured alone:

- **Ten-foot reach** (#377, #378). A creature with 10-foot reach two squares away diagonally neither Struck nor closed in,
  because the policy compared distances where the grid counts reach (two squares diagonally is 15 feet and still in
  reach). Allies are now flank partners at their own reach too. The Builds with 10-foot reach are the commander's and
  the magus's (and the exemplar's from 15th), and they gained; everyone else lost about a third of a point, because the
  Reference party's fighter and champion gained from it as well and the Replacement is measured beside them.
- **Healing counts** (#379, ADR 0015). The depth of a day is now the party's deepest Hit Point deficit in a fight rather
  than all the damage it took, so healing in time is worth something. The old score is kept as `scoreTaken`.

*v5 before the reach fix* is the same Band run on the engine before #378; *without healing* is v5's `scoreTaken`.
*Reach fix* is the second column's move to the third, *healing* the third's to v5. Mean VORP over all 30 cells.

| Class | v4 | v5 before the reach fix | v5 without healing | v5 | Reach fix | Healing | Move |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| barbarian | +14.5 (#1) | +14.6 | +14.2 | +13.4 (#1) | -0.37 | -0.76 | -1.10 |
| commander | +13.4 (#2) | +13.5 | +13.9 | +13.2 (#2) | +0.36 | -0.68 | -0.21 |
| monk | +12.8 (#4) | +12.7 | +12.6 | +12.2 (#3) | -0.08 | -0.42 | -0.59 |
| animist | +11.4 (#6) | +11.2 | +11.0 | +11.9 (#4) | -0.18 | +0.85 | +0.44 |
| fighter | +12.9 (#3) | +13.0 | +12.6 | +11.8 (#5) | -0.43 | -0.73 | -1.07 |
| bard | +11.8 (#5) | +11.5 | +11.0 | +11.0 (#6) | -0.43 | -0.04 | -0.83 |
| summoner | +11.1 (#7) | +10.8 | +10.6 | +10.2 (#7) | -0.25 | -0.36 | -0.92 |
| oracle | +8.5 (#12) | +8.6 | +8.4 | +9.1 (#8) | -0.18 | +0.72 | +0.57 |
| necromancer | +9.6 (#8) | +9.5 | +9.6 | +9.0 (#9) | +0.05 | -0.55 | -0.58 |
| sorcerer | +8.5 (#13) | +8.2 | +7.9 | +8.8 (#10) | -0.24 | +0.91 | +0.35 |
| exemplar | +9.4 (#9) | +9.5 | +9.2 | +8.7 (#11) | -0.35 | -0.50 | -0.71 |
| cleric | +5.7 (#22) | +5.4 | +5.0 | +8.6 (#12) | -0.49 | +3.65 | +2.90 |
| champion | +8.8 (#11) | +8.8 | +8.2 | +8.2 (#13) | -0.59 | +0.08 | -0.60 |
| ranger | +9.1 (#10) | +8.9 | +8.5 | +7.8 (#14) | -0.42 | -0.67 | -1.22 |
| psychic | +7.5 (#16) | +7.6 | +7.2 | +7.7 (#15) | -0.43 | +0.54 | +0.25 |
| rogue | +7.5 (#15) | +7.7 | +7.6 | +7.0 (#16) | -0.18 | -0.54 | -0.51 |
| druid | +6.0 (#19) | +6.1 | +5.5 | +6.9 (#17) | -0.61 | +1.46 | +0.91 |
| kineticist | +8.2 (#14) | +8.3 | +7.7 | +6.9 (#18) | -0.61 | -0.76 | -1.33 |
| runesmith | +6.9 (#17) | +6.6 | +6.5 | +6.3 (#19) | -0.17 | -0.13 | -0.58 |
| magus | +5.0 (#25) | +5.0 | +6.3 | +5.7 (#20) | +1.30 | -0.54 | +0.72 |
| thaumaturge | +5.9 (#20) | +5.9 | +5.5 | +5.4 (#21) | -0.43 | -0.04 | -0.52 |
| swashbuckler | +5.7 (#21) | +5.6 | +5.3 | +5.0 (#22) | -0.30 | -0.36 | -0.76 |
| witch | +3.8 (#28) | +3.6 | +3.3 | +4.9 (#23) | -0.33 | +1.63 | +1.13 |
| inventor | +6.2 (#18) | +6.0 | +5.5 | +4.9 (#24) | -0.45 | -0.67 | -1.30 |
| guardian | +5.3 (#23) | +5.2 | +4.9 | +4.3 (#25) | -0.35 | -0.58 | -0.95 |
| investigator | +5.1 (#24) | +4.9 | +4.6 | +4.2 (#26) | -0.31 | -0.37 | -0.89 |
| gunslinger | +4.3 (#26) | +4.5 | +4.1 | +3.5 (#27) | -0.36 | -0.57 | -0.82 |
| wizard | +4.0 (#27) | +4.4 | +4.0 | +3.4 (#28) | -0.39 | -0.60 | -0.57 |
| alchemist | +2.4 (#29) | +2.6 | +2.1 | +1.8 (#29) | -0.46 | -0.33 | -0.64 |


The mean moves from 7.99 to 7.66: −0.05 with v5's other changes, −0.27 from the reach fix and nothing from healing,
which only reorders the classes. The healers move most: the cleric from 22nd to 12th, the witch from 28th to 23rd,
the druid, sorcerer, animist and oracle a few places up. The classes that hit hardest and heal nothing (barbarian,
fighter, kineticist, ranger, inventor) lose most of a point each, but the barbarian, commander and alchemist keep their
places. Exchange rates on classes left out explain 61% of a cell on average (62% before the fix) and miss by 2.37 points.
