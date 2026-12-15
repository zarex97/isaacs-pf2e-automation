# Band v3: the settings compared

Band v3 was measured under four combinations of its two settings before one was chosen, so a move since v2 can be
read as the engine's, the party's or the targeting's. 2000 trials per cell, seed 1, every class in the fourth seat.

| | Engine | Reference party | Targeting | Roster |
| --- | --- | --- | --- | --- |
| v2 | before #152 | classic | expected | synthetic |
| A | after #152 | classic | expected | bestiary |
| B | after #152 | classic | priority | bestiary |
| C | after #152 | no-healer | expected | bestiary |
| **D** | after #152 | no-healer | priority | bestiary |

**D is Band v3** (`sim/data/band.json`). In the classic party (A, B) a cloistered cleric's Moderate cells from 10th
level were measured again after #202, which changed who Treats Wounds there.

## Mean VORP and rank

Over all 30 cells. *Party* is the mean move from classic to no-healer, *Targeting* the mean move from expected to
priority, and *Both* what the two add together beyond their sum.

| Class | v2 | A | B | C | D | Party | Targeting | Both |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| barbarian | +12.3 (#2) | +10.3 (#2) | +10.7 (#1) | +6.7 (#3) | +7.9 (#1) | -3.2 | +0.8 | +0.8 |
| summoner | +12.7 (#1) | +9.8 (#3) | +9.3 (#2) | +7.1 (#2) | +7.5 (#2) | -2.2 | -0.1 | +1.0 |
| fighter | +10.9 (#4) | +9.2 (#4) | +8.6 (#3) | +6.4 (#4) | +6.5 (#3) | -2.5 | -0.2 | +0.6 |
| animist | +7.9 (#8) | +1.1 (#23) | +3.8 (#12) | +2.6 (#17) | +5.9 (#4) | +1.8 | +3.0 | +0.6 |
| bard | +2.9 (#19) | +3.4 (#18) | +1.6 (#22) | +2.6 (#16) | +5.6 (#5) | +1.6 | +0.6 | +4.7 |
| rogue | +10.9 (#5) | +6.9 (#5) | +6.4 (#4) | +5.7 (#5) | +5.4 (#6) | -1.1 | -0.4 | +0.2 |
| sorcerer | +11.5 (#3) | +11.4 (#1) | +5.6 (#6) | +8.0 (#1) | +4.9 (#7) | -2.0 | -4.5 | +2.8 |
| necromancer | +0.8 (#23) | -1.4 (#27) | +3.4 (#16) | -3.6 (#29) | +4.4 (#8) | -0.6 | +6.4 | +3.2 |
| exemplar | +7.5 (#9) | +6.2 (#7) | +5.9 (#5) | +4.2 (#7) | +4.3 (#9) | -1.8 | -0.1 | +0.3 |
| monk | +4.2 (#16) | +5.2 (#11) | +4.7 (#7) | +2.9 (#13) | +4.2 (#10) | -1.4 | +0.4 | +1.8 |
| champion | +8.1 (#7) | +5.8 (#8) | +4.2 (#10) | +4.0 (#8) | +4.0 (#11) | -1.0 | -0.8 | +1.7 |
| commander | +5.5 (#13) | +3.8 (#15) | +3.7 (#14) | +3.9 (#9) | +4.0 (#12) | +0.2 | -0.1 | +0.2 |
| gunslinger | +1.3 (#21) | +4.8 (#13) | +4.1 (#11) | +2.3 (#18) | +3.2 (#13) | -1.7 | +0.1 | +1.7 |
| kineticist | +6.5 (#11) | +5.5 (#10) | +4.5 (#9) | +2.1 (#19) | +3.2 (#14) | -2.3 | +0.0 | +2.1 |
| psychic | +6.3 (#12) | +5.5 (#9) | +2.7 (#19) | +3.5 (#10) | +3.2 (#15) | -0.8 | -1.6 | +2.5 |
| wizard | +6.9 (#10) | +6.6 (#6) | +3.0 (#17) | +4.2 (#6) | +3.2 (#16) | -1.1 | -2.3 | +2.6 |
| magus | +9.0 (#6) | +5.1 (#12) | +4.5 (#8) | +2.9 (#12) | +3.1 (#17) | -1.8 | -0.2 | +0.7 |
| runesmith | +5.1 (#15) | +3.6 (#17) | +2.8 (#18) | +2.8 (#14) | +3.1 (#18) | -0.3 | -0.2 | +1.1 |
| swashbuckler | +3.9 (#17) | +4.4 (#14) | +3.4 (#15) | +3.3 (#11) | +2.7 (#19) | -0.9 | -0.8 | +0.3 |
| thaumaturge | +5.3 (#14) | +3.8 (#16) | +3.7 (#13) | +2.6 (#15) | +2.5 (#20) | -1.1 | -0.1 | -0.1 |
| druid | -1.5 (#25) | +0.5 (#24) | -0.2 (#25) | +0.1 (#22) | +1.6 (#21) | +0.7 | +0.4 | +2.2 |
| guardian | +1.6 (#20) | +3.3 (#19) | +1.7 (#21) | +1.3 (#20) | +1.5 (#22) | -1.1 | -0.7 | +1.8 |
| cleric | -8.5 (#29) | -5.3 (#29) | -5.4 (#29) | -0.3 (#23) | +1.0 (#23) | +5.7 | +0.6 | +1.4 |
| inventor | +3.7 (#18) | +2.6 (#20) | +2.1 (#20) | +0.8 (#21) | +0.8 (#24) | -1.5 | -0.2 | +0.4 |
| alchemist | +1.1 (#22) | +2.2 (#21) | +0.7 (#23) | -0.4 (#24) | +0.3 (#25) | -1.5 | -0.4 | +2.1 |
| oracle | -0.8 (#24) | -0.3 (#25) | -2.6 (#27) | -2.0 (#26) | -0.9 (#26) | -0.0 | -0.6 | +3.5 |
| witch | -3.4 (#28) | -2.4 (#28) | -3.7 (#28) | -2.9 (#27) | -1.7 (#27) | +0.8 | -0.0 | +2.6 |
| ranger | -1.6 (#26) | +1.5 (#22) | +0.1 (#24) | -1.8 (#25) | -2.1 (#28) | -2.8 | -0.9 | +1.2 |
| investigator | -3.4 (#27) | -1.0 (#26) | -1.9 (#26) | -3.4 (#28) | -3.3 (#29) | -1.9 | -0.4 | +1.0 |

## Rank correlation (Spearman)

| | v2 | A | B | C | D |
| --- | ---: | ---: | ---: | ---: | ---: |
| v2 | 1.00 | 0.89 | 0.89 | 0.90 | 0.78 |
| A | 0.89 | 1.00 | 0.86 | 0.93 | 0.68 |
| B | 0.89 | 0.86 | 1.00 | 0.81 | 0.82 |
| C | 0.90 | 0.93 | 0.81 | 1.00 | 0.72 |
| D | 0.78 | 0.68 | 0.82 | 0.72 | 1.00 |

## Band width

Mean over the six cells of the best class's VORP minus the worst's.

| Level | v2 | A | B | C | D |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 21.4 | 15.8 | 16.8 | 16.2 | 14.7 |
| 5 | 29.2 | 20.1 | 18.4 | 18.4 | 17.3 |
| 10 | 34.5 | 26.6 | 26.1 | 19.4 | 20.8 |
| 15 | 34.8 | 33.9 | 28.3 | 24.1 | 21.1 |
| 20 | 38.0 | 30.5 | 24.7 | 25.5 | 20.1 |

## Days that end in a wipe

Over every class and subclass. A Moderate cell is a day of three fights, a Severe cell one fight.

| Level | Cell | v2 | A | B | C | D |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | boss-moderate | 74% | 24% | 25% | 28% | 26% |
| 1 | squad-moderate | 0% | 0% | 0% | 0% | 0% |
| 1 | swarm-moderate | 40% | 0% | 0% | 0% | 0% |
| 1 | boss-severe | 69% | 16% | 16% | 16% | 15% |
| 1 | squad-severe | 0% | 0% | 0% | 0% | 0% |
| 1 | swarm-severe | 3% | 0% | 0% | 0% | 0% |
| 1 | **mean** | **31%** | **7%** | **7%** | **7%** | **7%** |
| 5 | boss-moderate | 44% | 20% | 21% | 21% | 21% |
| 5 | squad-moderate | 1% | 0% | 0% | 0% | 0% |
| 5 | swarm-moderate | 0% | 0% | 0% | 0% | 0% |
| 5 | boss-severe | 28% | 15% | 15% | 16% | 16% |
| 5 | squad-severe | 1% | 0% | 0% | 1% | 0% |
| 5 | swarm-severe | 0% | 0% | 0% | 0% | 0% |
| 5 | **mean** | **12%** | **6%** | **6%** | **6%** | **6%** |
| 10 | boss-moderate | 71% | 19% | 17% | 30% | 25% |
| 10 | squad-moderate | 54% | 37% | 41% | 61% | 54% |
| 10 | swarm-moderate | 80% | 38% | 53% | 82% | 78% |
| 10 | boss-severe | 13% | 5% | 5% | 6% | 5% |
| 10 | squad-severe | 52% | 33% | 42% | 39% | 38% |
| 10 | swarm-severe | 49% | 30% | 42% | 35% | 39% |
| 10 | **mean** | **53%** | **27%** | **33%** | **42%** | **40%** |
| 15 | boss-moderate | 34% | 31% | 30% | 21% | 20% |
| 15 | squad-moderate | 43% | 52% | 58% | 72% | 70% |
| 15 | swarm-moderate | 80% | 72% | 83% | 97% | 97% |
| 15 | boss-severe | 4% | 24% | 26% | 18% | 20% |
| 15 | squad-severe | 38% | 51% | 58% | 53% | 55% |
| 15 | swarm-severe | 62% | 49% | 68% | 56% | 66% |
| 15 | **mean** | **44%** | **46%** | **54%** | **53%** | **55%** |
| 20 | boss-moderate | 24% | 85% | 87% | 90% | 92% |
| 20 | squad-moderate | 37% | 80% | 81% | 76% | 76% |
| 20 | swarm-moderate | 85% | 96% | 99% | 99% | 100% |
| 20 | boss-severe | 0% | 69% | 70% | 71% | 73% |
| 20 | squad-severe | 24% | 77% | 79% | 67% | 67% |
| 20 | swarm-severe | 34% | 61% | 69% | 59% | 65% |
| 20 | **mean** | **34%** | **78%** | **81%** | **77%** | **79%** |

## What to keep in mind

- At 20th level the engine after #152 wipes the party on 77-81% of days under every setting, against 34% in v2. The
  cause is not known yet, so VORP at 20th is the least reliable part of this Band.
- Priority targeting moves a few classes far more than the rest (the necromancer up, the sorcerer down). Whether that
  is the class or the way the policy plays it is still to be checked.
