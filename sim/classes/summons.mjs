/**
 * Summon spells (#235): a creature from the bestiary brought in at the spell's rank and kept for a minute by Sustaining it.
 *
 * A summon spell of rank r calls a creature of level 2r − 1 or lower (the summon spells of the packs); it appears with no action and acts, two
 * actions, each time its caster Sustains the spell. It ends when the caster stops Sustaining at the end of a turn, falls, or a minute has
 * passed. The creature chosen is the strongest of the traits the spell names that the Roster has (`pool()` in bestiary.mjs).
 *
 *   summonSpell({ id, name, rank, traits })     the casting action: 3 actions, a slot of `rank`
 *   sustainSummon(id)                            the Sustain: 1 action, the summon's two actions
 *   summonPlugin()                               the lapse at a turn's end
 */
import { creatureSpec, pool } from "../bestiary.mjs";
import { foesOf, isUp } from "../engine/state.mjs";
import { planValue } from "../policy/greedy.mjs";

/** The level a summon of `rank` may be. */
export const summonLevel = (rank) => 2 * rank - 1;

/** The strongest creature the Roster has at or below `cap` carrying one of `traits`. */
function chooseCreature(cap, traits) {
    const { byLevel, levels } = pool();
    for (const level of [...levels].filter((l) => l <= cap).sort((a, b) => b - a)) {
        const fits = (byLevel.get(level) ?? []).filter((c) => traits.some((t) => (c.traits ?? []).includes(t)) && creatureSpec(c).fights);
        if (fits.length) return fits.sort((a, b) => (b.hp ?? 0) - (a.hp ?? 0) || a.id.localeCompare(b.id))[0];
    }
    return null;
}

const live = (fight, owner) => fight.combatants.filter((c) => c.spec.companionOf === owner.id && c.summonLife != null && isUp(c));

export function summonSpell({ id, name, rank, traits, feature = id }) {
    const creature = chooseCreature(summonLevel(rank), traits);
    return {
        id, name, kind: "custom", cost: 3, traits: ["concentrate", "manipulate", "summon"], resource: { slot: rank }, rank, spell: true, slug: id.replace(/-\d+$/, ""), feature,
        candidates: (fight, owner) => (creature && !live(fight, owner).length && foesOf(fight, owner).some(isUp) ? [{ targets: [] }] : []),
        // Worth what the creature does in the rounds it is Sustained for: its two actions a round, about three rounds.
        score: (fight, owner) => {
            const spec = creatureSpec(creature).spec;
            const probe = fight.summon(owner, spec);
            const v = 3 * planValue(fight, probe, 2);
            fight.combatants = fight.combatants.filter((c) => c !== probe);
            fight.byId.delete(probe.id);
            fight.summoned -= 1;
            return 0.7 * v;
        },
        run: (fight, owner) => {
            fight.summon(owner, creatureSpec(creature).spec);
            owner.memory.summonSustained = fight.round;
        },
    };
}

/** Sustain: the summoned creature takes two actions. */
export function sustainSummon(id = "sustain-summon") {
    return {
        id, kind: "custom", cost: 1, traits: ["concentrate"], feature: "summon",
        candidates: (fight, owner) => (owner.memory.summonSustained === fight.round ? [] : live(fight, owner).slice(0, 1).map((c) => ({ targets: [], minion: c }))),
        score: (fight, owner, cand) => planValue(fight, cand.minion, 2),
        run: (fight, owner, choice) => {
            owner.memory.summonSustained = fight.round;
            fight.subTurn(choice.minion, 2);
        },
    };
}

/** A summon not Sustained by the end of its caster's turn, or past its minute, goes. */
export function summonPlugin() {
    return {
        id: "summons",
        on: {
            turnEnd: ({ fight, actor, owner }) => {
                if (actor !== owner) return;
                for (const c of live(fight, owner)) {
                    const lapsed = c.summonedRound < fight.round && owner.memory.summonSustained !== fight.round;
                    if (lapsed || fight.round - c.summonedRound >= c.summonLife) c.dead = true;
                }
            },
        },
    };
}
