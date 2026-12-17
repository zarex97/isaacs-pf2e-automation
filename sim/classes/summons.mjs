/**
 * Summon spells (#235): a creature from the bestiary brought in at the spell's rank and kept for a minute by Sustaining it.
 *
 * A summon spell calls a creature of at most the level the summon trait's table gives its rank (Player Core 360); it takes two actions as the
 * casting ends, and two more each time its caster Sustains the spell. It is a minion: no reactions, and it casts no spell of the summon's rank
 * or higher. It ends when the caster stops Sustaining at the end of a turn, falls, or a minute has
 * passed. The creature chosen is the strongest of the traits the spell names that the Roster has (`pool()` in bestiary.mjs).
 *
 *   summonSpell({ id, name, rank, traits, cap })  the casting action: 3 actions, a slot of `rank`; `cap`, a highest level of its own (Fearsome Familiar)
 *   sustainSummon(id)                            the Sustain: 1 action, the summon's two actions
 *   summonPlugin()                               the lapse at a turn's end
 */
import { creatureSpec, pool } from "../bestiary.mjs";
import { foesOf, isUp } from "../engine/state.mjs";
import { planValue, threatPerAction } from "../policy/greedy.mjs";

/** The highest level a summon of `rank` may be (the summon trait's table). */
const SUMMON_LEVEL = [null, -1, 1, 2, 3, 5, 7, 9, 11, 13, 15];
export const summonLevel = (rank) => SUMMON_LEVEL[Math.min(10, Math.max(1, rank))];

/** The creature as a summon: a minion, with no reactions and none of the spells that would end the summoning. */
function asSummon(creature, rank) {
    const { spec } = creatureSpec(creature);
    return { ...spec, reactions: [], actions: spec.actions.filter((a) => !(a.spell && (a.rank ?? 0) >= rank)) };
}

/** The strongest creature the Roster has at or below `cap` carrying one of `traits`. */
function chooseCreature(cap, traits) {
    const { byLevel, levels } = pool();
    for (const level of [...levels].filter((l) => l <= cap).sort((a, b) => b - a)) {
        const fits = (byLevel.get(level) ?? []).filter((c) => traits.some((t) => (c.traits ?? []).includes(t)) && creatureSpec(c).fights);
        if (fits.length) return fits.sort((a, b) => (b.hp ?? 0) - (a.hp ?? 0) || a.id.localeCompare(b.id))[0];
    }
    return null;
}

/**
 * What two actions of a summon are worth: its plan with its Strikes' riders left out. Several levels under its foes, a summon's Grab or
 * Knockdown seldom lands, where the plan would price it as a match for them.
 */
function turnWorth(fight, minion) {
    const { spec } = minion;
    const { memo } = fight;
    minion.spec = { ...spec, actions: spec.actions.map((a) => (a.kind === "strike" ? { ...a, effects: undefined, onHit: undefined, onCrit: undefined } : a)) };
    fight.memo = new Map();
    try {
        return planValue(fight, minion, 2);
    } finally {
        minion.spec = spec;
        fight.memo = memo;
    }
}

const live = (fight, owner) => fight.combatants.filter((c) => c.spec.companionOf === owner.id && c.summonLife != null && isUp(c));

export function summonSpell({ id, name, rank, traits, feature = id, cap = summonLevel(rank) }) {
    const creature = chooseCreature(cap, traits);
    return {
        id, name, kind: "custom", cost: 3, traits: ["concentrate", "manipulate", "summon"], resource: { slot: rank }, rank, spell: true, slug: id.replace(/-\d+$/, ""), feature,
        candidates: (fight, owner) => (creature && !live(fight, owner).length && foesOf(fight, owner).some(isUp) ? [{ targets: [] }] : []),
        // Worth its two actions now, and over about two more rounds what they do beyond the action each Sustain takes from its caster.
        score: (fight, owner) => {
            // Worked out once a turn: it puts the creature on the board to see.
            const held = owner.memory.summonWorth;
            if (held?.fight === fight && held.round === fight.round && held.id === id) return held.v;
            const probe = fight.summon(owner, asSummon(creature, rank));
            const v = turnWorth(fight, probe);
            fight.combatants = fight.combatants.filter((c) => c !== probe);
            fight.byId.delete(probe.id);
            fight.summoned -= 1;
            const worth = v + 2 * Math.max(0, v - threatPerAction(fight, owner));
            owner.memory.summonWorth = { fight, round: fight.round, id, v: worth };
            return worth;
        },
        run: (fight, owner) => {
            const c = fight.summon(owner, asSummon(creature, rank));
            owner.memory.summonSustained = fight.round;
            fight.subTurn(c, 2);
        },
    };
}

/** Sustain: the summoned creature takes two actions. */
export function sustainSummon(id = "sustain-summon") {
    return {
        id, kind: "custom", cost: 1, traits: ["concentrate"], feature: "summon",
        candidates: (fight, owner) => (owner.memory.summonSustained === fight.round ? [] : live(fight, owner).slice(0, 1).map((c) => ({ targets: [], minion: c }))),
        score: (fight, owner, cand) => turnWorth(fight, cand.minion),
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
