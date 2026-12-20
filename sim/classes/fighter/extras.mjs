/**
 * The Fighter's feats beside the lines': each read from `packs/pf2e/feats/class/fighter/**` (and the shared class feats).
 *
 *   extraActions(cfg)   what it does on its turn
 *   extraPlugin(cfg)    what it answers
 *
 * `cfg`: { has, level, main, bow, style, athletics, rangedAttack, strength }.
 */
import { concealmentDC } from "../../rules/conditions.mjs";
import { CRITICAL_FAILURE, CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../../rules/degree.mjs";
import { applyEffects, strike } from "../../engine/actions.mjs";
import { moveToward } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, isUp, withinReach } from "../../engine/state.mjs";
import { effectValue, threatPerAction } from "../../policy/greedy.mjs";
import { mstate, stanceAction, strikeThen, variant } from "../fighter.mjs";
import { barrelingCharge, disarmable, outsizes, reposition, repositionWorth, suddenLeap } from "../footwork.mjs";
import { maneuversOf } from "../weapon-traits.mjs";

const shieldUp = (c) => c.effects.some((e) => e.shieldRaised);
const offGuard = { type: "condition", slug: "off-guard", duration: { turns: 1, phase: "end" } };

export function extraActions({ has, main, bow, melee, athletics, strength }) {
    const out = [];
    const reach = main.reach ?? 5;
    if (has("barreling-charge")) out.push(barrelingCharge(melee, { athletics, trample: has("overpowering-charge") ? Math.max(1, strength) : 0 }));
    if (has("sudden-leap")) out.push(suddenLeap(melee, { athletics }));
    if (has("sleek-reposition")) {
        // sleek-reposition.json (2nd), press, a finesse weapon or a polearm: a hit Repositions a creature of the fighter's size, a miss leaves it off-guard this turn.
        out.push(strikeThen(main, { id: "sleek-reposition", traits: ["press"], effects: { failure: [offGuard] } }, (fight, owner, t, r) => {
            if (r?.degree >= SUCCESS && isUp(t) && !outsizes(t)) reposition(fight, owner, t, r.degree === CRITICAL_SUCCESS ? 10 : 5, reach);
        }, (fight, owner, t) => (outsizes(t) ? 0 : 0.5 * repositionWorth(fight, owner, t))));
    }
    if (has("guiding-finish")) {
        // guiding-finish.json (14th), press, a one-hander and a free hand: a hit Repositions up to 10 feet, a miss 5.
        out.push(strikeThen(main, { id: "guiding-finish", traits: ["press"] }, (fight, owner, t, r) => {
            if (r && r.degree >= FAILURE && isUp(t)) reposition(fight, owner, t, r.degree >= SUCCESS ? 10 : 5, reach);
        }, (fight, owner, t) => 0.8 * repositionWorth(fight, owner, t)));
    }
    const disarm = maneuversOf({ traits: ["disarm"], reach })[0];
    if (has("disarming-stance")) {
        // disarming-stance.json (6th): +1 circumstance to Disarm, at creatures up to two sizes larger; the free hand Disarms without it.
        const armed = (sizes) => (owner, t) => disarmable(t) && outsizes(t) <= sizes;
        out.push(stanceAction({ id: "disarming-stance", score: (fight, owner) => (mstate(owner).stance || !foesOf(fight, owner).some((f) => isUp(f) && disarmable(f)) ? 0 : 0.3 * Math.max(1, threatPerAction(fight, owner))) }));
        out.push({ ...disarm, needs: (owner, t) => mstate(owner).stance !== "disarming-stance" && armed(1)(owner, t) });
        out.push({ ...disarm, id: "disarm-stance", feature: "disarming-stance", bonus: 1, inStance: "disarming-stance", needs: armed(2) });
    }
    if (has("disarming-twist")) {
        // disarming-twist.json (10th), press: a hit Disarms as well, a critical hit as a critical success; a miss leaves it off-guard this turn.
        out.push(strikeThen(main, { id: "disarming-twist", traits: ["press"], effects: { failure: [offGuard] } }, (fight, owner, t, r) => {
            if (r?.degree >= SUCCESS && isUp(t) && disarmable(t)) applyEffects(fight, owner, t, disarm.effects[r.degree === CRITICAL_SUCCESS ? "criticalSuccess" : "success"], "disarming-twist");
        }, (fight, owner, t) => (disarmable(t) ? 0.5 * effectValue(fight, owner, t, disarm.effects.success[0]) : 0)));
    }
    if (has("cheaters-always-prosper")) {
        // cheaters-always-prosper.json (4th) with Dirty Trick (the skill feat it needs): Thievery against Reflex with the weapon's hands full: clumsy 1; a critical failure costs the weapon or is a failure.
        const clumsy = { type: "condition", slug: "clumsy", value: 1 };
        out.push({ id: "dirty-trick", name: "Dirty Trick", feature: "cheaters-always-prosper", kind: "check", cost: 1, skill: "thievery", against: "reflex", reach: 5, traits: ["attack", "manipulate"],
            effects: { criticalSuccess: [clumsy], success: [{ ...clumsy, duration: { turns: 1, phase: "start" } }] } });
    }
    if (has("revealing-stab")) {
        // revealing-stab.json (6th), 2 actions, piercing: no flat check against a concealed creature, DC 5 against a hidden one. (The weapon is kept, not left in the wound.)
        out.push({ ...variant(main, { id: "revealing-stab", cost: 2, needs: (owner, t) => concealmentDC(t, owner) > 0 }), type: "piercing", sharpEyed: true, ignoresConcealed: true });
    }
    if (has("incredible-ricochet")) {
        // incredible-ricochet.json (12th), press, concentrate: at a creature attacked this turn, no concealment and no cover.
        const far = bow.needs ?? (() => true);
        out.push({ ...variant(bow, { id: "incredible-ricochet", traits: ["press", "concentrate"], needs: (owner, t) => !!owner.memory.attacked?.has(t.id) && far(owner, t) }), ignoresConcealed: true, ignoresCover: true });
    }
    if (has("lunging-stance")) {
        // lunging-stance.json (12th): the Reactive Strike reaches 5 feet further. Only off the fighter's turn: on it, that is Lunge.
        out.push(stanceAction({ id: "lunging-stance", score: (fight, owner) => (mstate(owner).stance ? 0 : 0.6 * Math.max(1, threatPerAction(fight, owner))) }));
        out.push({ ...variant(main, { id: "lunging-reaction", feature: "lunging-stance", reach: reach + 5, inStance: "lunging-stance", needs: (owner) => !mstate(owner).myTurn }), lunging: true, reacts: true });
    }
    if (has("shielded-stride")) {
        // shielded-stride.json (4th): with the shield raised, half the Speed and nothing answers it.
        out.push({
            id: "shielded-stride", name: "Shielded Stride", kind: "custom", cost: 1, traits: [], feature: "shielded-stride",
            candidates: (fight, owner) => {
                if (!shieldUp(owner) || owner.conditions.has("grabbed") || owner.conditions.has("immobilized") || owner.conditions.has("restrained")) return [];
                const next = foesOf(fight, owner).filter((f) => isUp(f) && !withinReach(owner, f, reach) && distance(owner, f) <= reach + 10);
                return next.length && !foesOf(fight, owner).some((f) => isUp(f) && withinReach(owner, f, reach)) ? next.map((f) => ({ targets: [f] })) : [];
            },
            score: (fight, owner) => 0.8 * Math.max(1, threatPerAction(fight, owner)) + 0.1,
            run: (fight, owner, choice) => moveToward(fight, owner, choice.targets[0], 10, reach),
        });
    }
    return out;
}

export function extraPlugin({ has, main, rangedAttack }) {
    const reach = main.reach ?? 5;
    return {
        id: "fighter-extras",
        on: {
            encounterStart: ({ owner }) => { owner.memory.attacked = new Set(); owner.memory.braced = null; },
            turnStart: ({ owner, actor }) => { if (actor === owner) owner.memory.attacked = new Set(); },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                if (actor === owner) {
                    owner.memory.attacked?.add(target.id);
                    // guiding-riposte.json (14th): a Dueling Riposte that hits Repositions up to 10 feet.
                    if (has("guiding-riposte") && action.id === "dueling-riposte" && degree >= SUCCESS && isUp(target)) reposition(fight, owner, target, 10, reach);
                    return;
                }
                // mirror-shield.json (10th), a reaction with the shield raised: a spell attack that critically fails goes back at its caster, on the fighter's ranged attack.
                if (!has("mirror-shield") || target !== owner || actor.side === owner.side || !action.spell || degree !== CRITICAL_FAILURE || owner.reactionUsed || !shieldUp(owner) || !isUp(owner) || !isUp(actor)) return;
                owner.reactionUsed = true;
                strike(fight, owner, { action: { ...action, id: "mirror-shield", feature: "mirror-shield", attack: rangedAttack, range: Math.max(500, action.range ?? 0) }, targets: [actor] }, { attacksMade: 0, reaction: true });
            },
            actionStart: ({ owner }) => { owner.memory.braced = null; },
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                // reflexive-shield.json (6th): the shield Blocks what a Reflex save lets through; improved (16th), for the allies beside the fighter caught after it as well.
                if (!has("reflexive-shield") || !actor || actor.side === owner.side || target.side !== owner.side || actor.acting?.save !== "reflex") return;
                const hardness = owner.spec.shield?.hardness ?? 0;
                const block = () => {
                    const less = Math.min(hardness, hit.amount);
                    hit.amount -= less;
                    if (less) fight.telemetry.add(owner.seat, "mitigated", less, target === owner ? "reflexive-shield" : "improved-reflexive-shield");
                };
                if (target === owner) {
                    if (owner.reactionUsed || !shieldUp(owner) || !isUp(owner)) return;
                    owner.reactionUsed = true;
                    owner.memory.braced = actor.acting;
                    block();
                } else if (has("improved-reflexive-shield") && owner.memory.braced === actor.acting && distance(owner, target) <= 5 && alliesOf(fight, owner, false).includes(target)) block();
            },
        },
    };
}
