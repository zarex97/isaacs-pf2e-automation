# The three parties — does the party change the ranking?

The Band measures every class beside one party, the Reference party (ADR 0013). On 2026-12-21 the typical Build of all 33 classes was
also run beside the other two whole parties, to see how much that choice decides.

- **Reference** (`--party full`): fighter, champion, wizard.
- **Martial** (`--party martial`): fighter, champion, barbarian.
- **Caster** (`--party caster`): champion, cleric, wizard.

Same 30 cells and 1000 paired days each (2000 for the homebrew classes beside the Reference party), with the engine of Band v5.

## Result

The order holds broadly and individual classes do not. Rank agreement (Spearman) with the Reference party is 0.89 for each of the other two,
and 0.73 between those two. Against the mean official class, the average move is 1.2 points (Martial) and 1.5 (Caster), and
15 of 33 classes move by more than 2 in at least one. The Reference party sits between the other two: its ranking agrees 0.98 with
the ranking on the average of all three.

- The **Saint** is in the top two in all three.
- The **Stargazer** is 1st, 1st and 12th; it and the **Bard** lose the most beside casters (5.7 and 4.0).
- The **Soulbound** is 5th, 13th and 2nd.
- The **Fighter** gains 3.3 beside casters, where it is the only one. The **Kineticist** and the **Guardian** gain 3.1 and 3.0 beside martials.
- On the average of the three, only the Saint (15.0) is clearly above the best official class (Barbarian, 13.1). The Assimilator (13.3) ties with it.

Why each class moves was not tested.

## Scores and ranks

Mean VORP over the 30 cells, rank of 33 in brackets. † the party already has that class. Homebrew in bold.

| Class | Reference | Martial | Caster | Average |
| --- | ---: | ---: | ---: | ---: |
| **Stargazer** | 14.5 (1) | 14.9 (1) | 8.6 (12) | 12.6 (6) |
| **Saint** | 14.4 (2) | 14.3 (2) | 16.4 (1) | 15.0 (1) |
| Barbarian | 13.4 (3) | 11.7† (6) | 14.3 (5) | 13.1 (3) |
| Commander | 13.2 (4) | 11.2 (7) | 14.0 (6) | 12.8 (5) |
| **Soulbound** | 12.8 (5) | 10.0 (13) | 15.8 (2) | 12.8 (4) |
| **Assimilator** | 12.7 (6) | 12.8 (3) | 14.5 (4) | 13.3 (2) |
| Monk | 12.2 (7) | 12.2 (5) | 13.3 (7) | 12.6 (7) |
| Animist | 11.9 (8) | 10.4 (8) | 11.7 (9) | 11.3 (9) |
| Fighter | 11.8† (9) | 10.2† (10) | 14.9 (3) | 12.3 (8) |
| Bard | 11.0 (10) | 12.3 (4) | 6.8 (20) | 10.1 (11) |
| Summoner | 10.2 (11) | 8.1 (19) | 12.3 (8) | 10.2 (10) |
| Oracle | 9.1 (12) | 10.0 (11) | 7.1 (18) | 8.7 (15) |
| Necromancer | 9.0 (13) | 9.4 (14) | 10.5 (10) | 9.6 (12) |
| Sorcerer | 8.8 (14) | 8.5 (17) | 7.8 (14) | 8.4 (16) |
| Exemplar | 8.7 (15) | 8.4 (18) | 9.2 (11) | 8.8 (14) |
| Cleric | 8.6 (16) | 8.8 (16) | 6.4† (22) | 7.9 (17) |
| Champion | 8.2† (17) | 10.0† (12) | 8.2† (13) | 8.8 (13) |
| Ranger | 7.8 (18) | 7.3 (22) | 7.6 (16) | 7.6 (19) |
| Psychic | 7.7 (19) | 6.6 (23) | 5.6 (24) | 6.6 (21) |
| Rogue | 7.0 (20) | 9.2 (15) | 7.1 (17) | 7.8 (18) |
| Druid | 6.9 (21) | 7.7 (20) | 4.7 (27) | 6.5 (22) |
| Kineticist | 6.9 (22) | 10.3 (9) | 5.0 (25) | 7.4 (20) |
| Runesmith | 6.3 (23) | 5.5 (25) | 6.0 (23) | 5.9 (24) |
| Magus | 5.7 (24) | 4.3 (31) | 7.8 (15) | 5.9 (25) |
| Thaumaturge | 5.4 (25) | 5.5 (26) | 7.0 (19) | 6.0 (23) |
| Swashbuckler | 5.0 (26) | 4.9 (29) | 4.9 (26) | 4.9 (28) |
| Witch | 4.9 (27) | 4.1 (32) | 2.4 (31) | 3.8 (31) |
| Inventor | 4.9 (28) | 5.3 (28) | 6.8 (21) | 5.6 (26) |
| Guardian | 4.3 (29) | 7.5 (21) | 4.0 (29) | 5.3 (27) |
| Investigator | 4.2 (30) | 5.7 (24) | 4.7 (28) | 4.9 (29) |
| Gunslinger | 3.5 (31) | 5.4 (27) | 3.5 (30) | 4.1 (30) |
| Wizard | 3.4† (32) | 4.4 (30) | 2.1† (32) | 3.3 (32) |
| Alchemist | 1.8 (33) | 4.0 (33) | 0.9 (33) | 2.2 (33) |

## Moves against the mean official class

VORP is measured against a different Replacement run in each party, so raw scores do not compare across parties. This table takes the
mean of the 29 official classes from each score first. The margin is 95%, day-paired within a party.

| Class | Reference | To Martial | To Caster |
| --- | ---: | ---: | ---: |
| Stargazer | +6.8 | +0.2 ±0.3 | −5.7 ±0.3 |
| Saint | +6.8 | −0.4 ±0.3 | +2.1 ±0.3 |
| Barbarian | +5.8 | −2.0 ±0.3 | +1.1 ±0.3 |
| Commander | +5.6 | −2.2 ±0.3 | +1.0 ±0.3 |
| Soulbound | +5.1 | −3.0 ±0.3 | +3.2 ±0.3 |
| Assimilator | +5.0 | −0.1 ±0.3 | +2.0 ±0.3 |
| Monk | +4.6 | −0.3 ±0.3 | +1.3 ±0.3 |
| Animist | +4.2 | −1.7 ±0.3 | +0.1 ±0.3 |
| Fighter | +4.2 | −1.9 ±0.3 | +3.3 ±0.3 |
| Bard | +3.3 | +1.1 ±0.3 | −4.0 ±0.3 |
| Summoner | +2.5 | −2.3 ±0.3 | +2.3 ±0.3 |
| Oracle | +1.4 | +0.7 ±0.3 | −1.8 ±0.3 |
| Necromancer | +1.3 | +0.2 ±0.3 | +1.7 ±0.3 |
| Sorcerer | +1.2 | −0.6 ±0.3 | −0.9 ±0.3 |
| Exemplar | +1.0 | −0.6 ±0.3 | +0.7 ±0.3 |
| Cleric | +1.0 | −0.0 ±0.3 | −2.0 ±0.3 |
| Champion | +0.6 | +1.5 ±0.3 | +0.2 ±0.3 |
| Ranger | +0.2 | −0.8 ±0.3 | −0.1 ±0.3 |
| Psychic | +0.1 | −1.4 ±0.3 | −1.9 ±0.3 |
| Rogue | −0.7 | +1.9 ±0.3 | +0.3 ±0.3 |
| Druid | −0.7 | +0.6 ±0.3 | −2.0 ±0.3 |
| Kineticist | −0.7 | +3.1 ±0.3 | −1.7 ±0.3 |
| Runesmith | −1.3 | −1.1 ±0.3 | −0.1 ±0.3 |
| Magus | −1.9 | −1.7 ±0.3 | +2.2 ±0.3 |
| Thaumaturge | −2.2 | −0.2 ±0.3 | +1.8 ±0.3 |
| Swashbuckler | −2.7 | −0.3 ±0.3 | +0.2 ±0.2 |
| Witch | −2.7 | −1.0 ±0.3 | −2.3 ±0.3 |
| Inventor | −2.8 | +0.1 ±0.3 | +2.1 ±0.3 |
| Guardian | −3.4 | +3.0 ±0.3 | −0.2 ±0.3 |
| Investigator | −3.5 | +1.3 ±0.3 | +0.7 ±0.3 |
| Gunslinger | −4.1 | +1.6 ±0.3 | +0.2 ±0.3 |
| Wizard | −4.2 | +0.7 ±0.3 | −1.1 ±0.3 |
| Alchemist | −5.9 | +2.0 ±0.3 | −0.7 ±0.3 |

## Runs

Spread runs 50919470850 (official, Martial) and 50919603972 (official, Caster); homebrew at `isaacsHBPF2e` e9f7ec7: 50919498240, 50919523285, 50919551102,
50919577146 (Martial), 50919630577, 50919655795, 50919680695, 50919706303 (Caster). The Reference figures are the kept runs of the Band v5 Ledgers;
their first five days came out identical on this engine in all 116 rows checked (four of the 30 cells).
The standard is unchanged: one party for the Band.
