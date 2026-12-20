/**
 * Fighter (Player Core): the Reference party's striker and a Band class. No Subclass; the second axis is the weapon
 * style, a Slot at 5th (Fighter Weapon Mastery's chosen group), each with its own Default line:
 *
 *   greatsword  two-handed greatsword (sword group, d12, versatile P) in full plate     the default, and the Reference
 *   shield      longsword and a sturdy shield (Shield Block from the class)              sword and board
 *   duel        one-handed longsword with a free hand                                     dueling
 *   dual        two shortswords (d6 agile finesse)                                       two-weapon
 *   bow         composite longbow (d8, deadly d10, volley 30, propulsive, 100 feet), Dexterity key, light armor
 *
 * The chassis, Reactive Strike and the proficiency features are the snapshot's (`sim/data/paizo-classes.json`). Battle
 * Hardened and Tempered Reflexes are the feat compiler's save steps. Battlefield Surveyor's +2 to initiative is added
 * to the spec's Perception, which the engine reads only for initiative.
 *
 * This module also holds the **martial kit** the barbarian and champion specs share (the feats carry all three
 * classes' traits): Strike variants, Sudden Charge, Swipe, Whirlwind Strike, stances, a gate for flourish and press,
 * and a plugin for the reactions the engine has no seat for — a late AC bonus that re-judges the attack that hit
 * (Reactive Shield, Cut from the Air, Think Twice, Guardian's Deflection), Shield Warden, Quick Shield Block,
 * Aggressive Block, Tactical Reflexes, Disruptive Stance, ripostes, Disorienting Opening, Desperate Finisher, Savage
 * Critical, Weapon Supremacy and Boundless Reprisals.
 *
 * Default line sources (picks summarised, never quoted; where the guides split, the majority pick for the role, with
 * the dissent noted):
 *   - RPGBOT, Remastered Fighter Feats (Aug 2025), https://rpgbot.net/p2/characters/classes/remastered-fighter/fighter-feats/
 *     and the handbook https://rpgbot.net/p2/characters/classes/remastered-fighter/ — backed Brutish Shove, Slam Down,
 *     Crashing Slam, Tactical Reflexes, Savage Critical, Boundless Reprisals (greatsword); Reactive Shield, Aggressive
 *     Block, Reflexive Shield, Quick Shield Block, Paragon's Guard (shield); Snagging Strike, Combat Grab, Dazing Blow,
 *     Dueling Riposte, Dueling Dance (duel); Double Slice, Agile Grace, Two-Weapon Flurry, Twinned Defense (dual);
 *     Point-Blank Stance, Double Shot, Triple Shot, Debilitating Shot, Mobile Shot Stance, Multishot Stance,
 *     Impossible Volley (bow). Dissents: it rates Vicious Swing orange below d12 and Furious Focus red; the greatsword
 *     line keeps both (the d12 case it allows, and Tarondor's must-have with Vicious Swing).
 *   - Tarondor's Remastered Fighter guide v3.0 (Sep 2024),
 *     https://docs.google.com/document/d/1UT5reCrYeKTkKEKcZgdsaEN9kvGpDXCroqxbRV8Zj-s/pub (thread
 *     https://paizo.com/threads/rzs53069) — its per-style lines are the skeleton here: two-handed (Vicious Swing,
 *     Brutish Shove, Slam Down, Swipe, Furious Focus, Crashing Slam, Tactical Reflexes, Flinging Shove, Whirlwind
 *     Strike, Savage Critical, Boundless Reprisals), sword-and-board, archer and two-weapon. It rates Whirlwind Strike
 *     higher than RPGBOT (orange unless reach); the greatsword line follows Tarondor there.
 *
 * Approximations (what the engine has no seat for): a style feat picked into a Build of another style does nothing
 * (its requirement is unmet); Slam Down's Trip and Dazing Blow's save are rolled as written, at the Strike's multiple
 * attack penalty; Brutish Shove and Positioning Assault push 5 feet (10 on a critical hit, or Flinging Shove's 10/20);
 * Assisting Shot's +1 is a −1 circumstance to the target's AC against everyone until the start of the next turn;
 * Savage Critical turns every natural 19 into a 20 (at legendary proficiency a 19 is a success but for the rarest
 * cases); Weapon Supremacy's quickened action is a plain fourth action (the policy spends it on a Strike); Boundless
 * Reprisals refreshes the reaction at each enemy's turn; Overwhelming Blow's hit is a critical hit's damage added as
 * a second instance.
 */
import { at, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, has, valueOf } from "../rules/conditions.mjs";
import { parseFormula, rollFormula } from "../rules/dice.mjs";
import { CRITICAL_FAILURE, CRITICAL_SUCCESS, FAILURE, STRIKE, SUCCESS, judge } from "../rules/degree.mjs";
import { checkAction, dealDamage, saveAction, strike, stride, offerReactiveStrikes, traitsOf } from "../engine/actions.mjs";
import { distance, foesOf, isRanged, isUp, withinReach } from "../engine/state.mjs";
import { retreat } from "../engine/grid.mjs";
import { extraActions, extraPlugin } from "./fighter/extras.mjs";
import { outsizes } from "./footwork.mjs";
import { ailments } from "./removal.mjs";
import { scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { addDice } from "../extract.mjs";
import { catalogueMarks, chassisFor, primarySkill, saveAdjustmentsAt, secondarySkill, shieldHardness, skillModifier } from "./paizo.mjs";

/* ================================================================================================ */
/*  The martial kit (shared with sim/classes/barbarian.mjs and sim/classes/champion.mjs)             */
/* ================================================================================================ */

/** A martial combatant's state for this fight, on the combatant (specs are shared between trials). */
export function mstate(actor) {
    return (actor.memory.martial ??= freshMartial());
}

function freshMartial() {
    return { flourished: false, myTurn: false, stance: null, lastRoll: null, current: null, extraRS: false, extraBlock: false, extraRiposte: false, triggered: null };
}

/** The faces of a Strike's weapon die ("2d12+4" → 12). */
export function facesOf(action) {
    return parseFormula(action.damage).dice[0]?.faces ?? 6;
}

/** The number of weapon damage dice (the striking rune's count). */
export function diceOf(action) {
    return parseFormula(action.damage).dice[0]?.n ?? 1;
}

/** The flat part of a Strike's damage (attribute, specialization): what Certain Strike deals on a failure. */
export function flatOf(action) {
    return parseFormula(action.damage).flat;
}

/**
 * A Strike variant as a strike-kind action: `{ id, cost, traits, attacksCounted, dice (extra weapon dice), flat,
 * attack, reach, onHit, onCrit, effects, needs(actor, target, state), inStance }`. The base Strike must stay first in
 * a spec's actions so Reactive Strike swings it, not a variant.
 */
export function variant(base, o = {}) {
    let damage = base.damage;
    if (o.dice) damage = addDice(damage, `${o.dice}d${facesOf(base)}`);
    if (o.flat) damage = addDice(damage, String(o.flat));
    return {
        ...base,
        id: o.id, name: o.name ?? o.id, feature: o.feature ?? o.id,
        cost: o.cost ?? 1,
        traits: [...new Set([...(base.traits ?? []), ...(o.traits ?? [])])],
        ...(o.attacksCounted != null ? { attacksCounted: o.attacksCounted } : {}),
        attack: base.attack + (o.attack ?? 0),
        damage,
        ...(o.reach ? { reach: o.reach } : {}),
        ...(o.onHit ? { onHit: o.onHit } : {}),
        ...(o.onCrit ? { onCrit: o.onCrit } : {}),
        ...(o.effects ? { effects: o.effects } : {}),
        ...(o.needs ? { needs: o.needs } : {}),
        ...(o.inStance ? { inStance: o.inStance } : {}),
    };
}

/**
 * A Strike variant run as a custom action, for what a strike-kind action cannot say: `after(fight, actor, target,
 * result)` once the Strike resolves, `extraScore` added to its worth, and the variant's own gate.
 */
export function strikeThen(base, o, after, extraScore = null) {
    const v = variant(base, o);
    return {
        id: o.id, kind: "custom", cost: o.cost ?? 1, traits: [...new Set(["attack", ...v.traits])], feature: o.id,
        attacksCounted: o.attacksCounted ?? 1, needs: o.needs, inStance: o.inStance, strikeVariant: v,
        // A spec's own gates on the Strike it was built from (a barbarian's rage, reach and stature) carry over.
        ...Object.fromEntries(["rage", "stature", "lunge"].filter((k) => v[k] !== undefined).map((k) => [k, v[k]])),
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => (isRanged(v) ? distance(actor, f) <= (v.range ?? 30) * 6 : withinReach(actor, f, v.reach ?? 5)) && (!o.needs || o.needs(actor, f))).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: v, targets: cand.targets }, state) + (extraScore?.(fight, actor, cand.targets[0], state) ?? 0),
        run: (fight, actor, choice) => {
            const target = choice.targets[0];
            const made = actor.attacksMade;
            const result = strike(fight, actor, { action: v, targets: [target] });
            if (o.attacksCounted != null) actor.attacksMade = made + o.attacksCounted;
            after?.(fight, actor, target, result, made);
        },
    };
}

/**
 * Several Strikes as one activity, all at the multiple attack penalty it began with (Double Slice, Swipe, Whirlwind
 * Strike, Double Shot): `plan(fight, actor, state)` → candidate lists of [strikeAction, target] pairs.
 */
export function groupStrike({ id, cost, traits = [], plan, counted, attack = 0, inStance = null, needs = null }) {
    const adj = (a) => (attack ? { ...a, attack: a.attack + attack } : a);
    return {
        id, kind: "custom", cost, traits: [...new Set(["attack", ...traits])], feature: id, attacksCounted: counted(2), inStance, needs, groups: true,
        candidates: (fight, actor, state) => plan(fight, actor, state).map((pairs) => ({ targets: pairs.map((p) => p[1]), pairs })),
        score: (fight, actor, cand, state) => cand.pairs.reduce((s, [a, t]) => s + scoreOf(fight, actor, { action: adj(a), targets: [t] }, state), 0),
        run: (fight, actor, choice) => {
            const made = actor.attacksMade;
            for (const [a, t] of choice.pairs) if (isUp(actor) && isUp(t)) strike(fight, actor, { action: adj(a), targets: [t] }, { attacksMade: made });
            actor.attacksMade = made + counted(choice.pairs.length);
        },
    };
}

/** Foes in a Strike's reach, best first by that Strike's worth. */
function rankedInReach(fight, actor, s, state) {
    return foesOf(fight, actor).filter((f) => withinReach(actor, f, s.reach ?? 5))
        .map((f) => ({ f, v: scoreOf(fight, actor, { action: s, targets: [f] }, state) }))
        .sort((a, b) => b.v - a.v).map((x) => x.f);
}

/** Sudden Charge (1st, `feats/class/shared-class-feats/level-1/sudden-charge.json`): Stride twice, then a melee Strike. */
export function suddenCharge(pick, { id = "sudden-charge", strides = 2, traits = ["flourish"], provokes = true, cost = 2 } = {}) {
    return {
        id, kind: "custom", cost, traits: [...traits, "attack"], feature: id,
        candidates: (fight, actor) => {
            if (has(actor, "grabbed") || has(actor, "immobilized")) return [];
            const s = pick(actor);
            if (!s) return [];
            const reach = s.reach ?? 5;
            const far = strides * (actor.spec.speed ?? 25) + reach;
            return foesOf(fight, actor).filter((f) => !withinReach(actor, f, reach) && distance(actor, f) <= far).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: pick(actor), targets: cand.targets }, state),
        run: (fight, actor, choice) => {
            const s = pick(actor);
            const target = choice.targets[0];
            const reach = s.reach ?? 5;
            for (let i = 0; i < strides && isUp(actor) && isUp(target) && !withinReach(actor, target, reach); i++) {
                if (provokes) offerReactiveStrikes(fight, actor, "move");
                if (isUp(actor)) stride(fight, actor, target, reach);
            }
            if (isUp(actor) && isUp(target) && withinReach(actor, target, reach)) strike(fight, actor, { action: s, targets: [target] });
        },
    };
}

/** Swipe (4th): one swing against two foes in reach, counting as two attacks; rolled apart here. */
export function swipe(pick) {
    return groupStrike({
        id: "swipe", cost: 2, traits: ["flourish"], counted: () => 2,
        plan: (fight, actor, state) => {
            const s = pick(actor);
            const ranked = s ? rankedInReach(fight, actor, s, state) : [];
            return ranked.length >= 2 ? [[[s, ranked[0]], [s, ranked[1]]]] : [];
        },
    });
}

/** Whirlwind Strike (14th): a melee Strike against every enemy in reach, all at the same penalty. */
export function whirlwind(pick) {
    return groupStrike({
        id: "whirlwind-strike", cost: 3, traits: ["flourish"], counted: (n) => n,
        plan: (fight, actor, state) => {
            const s = pick(actor);
            const all = s ? rankedInReach(fight, actor, s, state) : [];
            return all.length >= 2 ? [all.map((f) => [s, f])] : [];
        },
    });
}

/** A stance: entering it ends any other; `modifiers` hold while it lasts (the fight). */
export function stanceAction({ id, modifiers = [], score, needs = null, cost = 1 }) {
    return {
        id, kind: "custom", cost, traits: ["stance"], feature: id,
        candidates: (fight, actor) => (mstate(actor).stance === id || (needs && !needs(actor)) ? [] : [{ targets: [] }]),
        score: (fight, actor, cand, state) => score(fight, actor, state),
        run: (fight, actor) => enterStance(actor, id, modifiers),
    };
}

export function enterStance(actor, id, modifiers = []) {
    actor.effects = actor.effects.filter((e) => !e.slug?.startsWith("stance:"));
    mstate(actor).stance = id;
    addEffect(actor, { slug: `stance:${id}`, feature: id, modifiers }, actor.id);
}

/** Whether `action` may be taken now: one flourish a turn, a press only after an attack, its own requirement. */
export function martialAllowed(actor, action, target, state = actor) {
    const t = traitsOf(action);
    const m = mstate(actor);
    if (t.has("flourish") && m.flourished) return false;
    if (t.has("press") && (state.attacksMade ?? actor.attacksMade) < 1) return false;
    if (action.needs && target && !action.needs(actor, target, state)) return false;
    if (action.inStance && m.stance !== action.inStance) return false;
    return true;
}

const shieldRaised = (c) => c.effects.some((e) => e.shieldRaised);

/** Hit points a reaction kept off a creature, credited to the reacting seat under its own label. */
function credit(fight, owner, amount, feature) {
    if (amount > 0) fight.telemetry.add(owner.seat, "mitigated", amount, feature);
}

/**
 * The martial plugin. `cfg` switches each reaction or passive on:
 *
 *   acReactions        [{ id, bonus, when(fight, owner, attacker, target, ctx) }]: a circumstance bonus to AC that
 *                      re-judges the attack that just hit (the same die), spending the owner's reaction
 *   shieldWarden, quickShieldBlock, aggressiveBlock, reflexiveShield, paragonsGuard (a stance id kept raised)
 *   tacticalReflexes, disruptiveStance, disorientingOpening, boundlessReprisals, weaponSupremacy, savageCritical
 *   riposte: { parry: effect slug, improved }   a Strike at a creature in reach that critically fails to Strike you
 *   desperateFinisher, fearsomeBrute (multiplier), agileGrace, mobileShot, openingStance / manyStyles: () → [id, mods]
 */
export function martialPlugin(cfg = {}) {
    const meleeStrike = (owner) => owner.spec.actions.find((a) => a.kind === "strike" && !isRanged(a));
    return {
        id: "martial",
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.martial = freshMartial();
                const opening = cfg.openingStance?.(owner);
                if (opening) enterStance(owner, ...opening);
            },
            turnStart: ({ owner, actor }) => {
                const m = mstate(owner);
                if (actor !== owner) {
                    if (cfg.boundlessReprisals && actor.side !== owner.side) owner.reactionUsed = false;
                    return;
                }
                m.flourished = false;
                m.myTurn = true;
                m.extraRS = !!cfg.tacticalReflexes;
                m.extraBlock = !!cfg.quickShieldBlock;
                m.extraRiposte = !!cfg.riposte?.improved;
                m.extraChampion = !!cfg.divineReflexes;
                if (cfg.weaponSupremacy) owner.actionsLeft += 1;
                if (!m.stance && cfg.manyStyles) {
                    const s = cfg.manyStyles(owner);
                    if (s) enterStance(owner, ...s);
                }
                if ((cfg.paragonsGuard && m.stance === cfg.paragonsGuard) || cfg.shieldAlwaysRaised) raise(owner, cfg);
            },
            turnEnd: ({ owner, actor }) => {
                if (actor === owner) mstate(owner).myTurn = false;
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const m = mstate(owner);
                m.current = { actor, action, target: choice?.targets?.[0] ?? null };
                if (actor === owner) {
                    const t = traitsOf(action);
                    if (t.has("flourish")) m.flourished = true;
                    if (action.kind === "custom" && action.id && traitsOf(action).has("stance")) return;
                    // Mobile Shot Stance: ranged Strikes provoke nothing (foes' reactions held for the action).
                    if (cfg.mobileShot && m.stance === cfg.mobileShot && isRanged(action.strikeVariant ?? action)) {
                        m.held = foesOf(fight, owner).filter((f) => !f.reactionUsed);
                        for (const f of m.held) f.reactionUsed = true;
                    }
                    const target = choice?.targets?.[0];
                    const mods = [];
                    // Agile Grace: −3/−6 rather than −4/−8 with agile weapons.
                    if (cfg.agileGrace && traitsOf(action.strikeVariant ?? action).has("agile") && owner.attacksMade >= 1) mods.push({ domains: ["attack"], value: owner.attacksMade >= 2 ? 2 : 1, type: "untyped" });
                    // Fearsome Brute: double (triple at master Intimidation) the target's frightened value to damage.
                    if (cfg.fearsomeBrute && target && valueOf(target, "frightened") > 0) mods.push({ domains: ["strike-damage"], value: cfg.fearsomeBrute * valueOf(target, "frightened"), type: "circumstance" });
                    if (mods.length) addEffect(owner, { slug: "martial-transient", feature: cfg.fearsomeBrute ? "fearsome-brute" : "agile-grace", modifiers: mods }, owner.id);
                    return;
                }
                if (actor.side === owner.side || !isUp(owner)) return;
                // An extra reaction only for Reactive Strike (Tactical Reflexes); concentrate actions too (Disruptive Stance).
                const t = traitsOf(action);
                const triggers = t.has("move") || t.has("manipulate") || (cfg.disruptiveStance && m.stance === cfg.disruptiveStance && t.has("concentrate"));
                const s = meleeStrike(owner);
                if (!triggers || !s || !withinReach(owner, actor, s.reach ?? 5)) return;
                const concentrateOnly = !t.has("move") && !t.has("manipulate");
                if (concentrateOnly && !owner.reactionUsed) {
                    owner.reactionUsed = true;
                    strike(fight, owner, { action: s, targets: [actor] }, { attacksMade: 0, reaction: true });
                } else if (owner.reactionUsed && m.extraRS) {
                    m.extraRS = false;
                    strike(fight, owner, { action: s, targets: [actor] }, { attacksMade: 0, reaction: true });
                }
            },
            actionEnd: ({ fight, owner, actor, action }) => {
                if (actor !== owner) return;
                const m = mstate(owner);
                owner.effects = owner.effects.filter((e) => e.slug !== "martial-transient");
                if (m.held) {
                    for (const f of m.held) f.reactionUsed = false;
                    m.held = null;
                }
                if (action.kind === "raise-shield" && cfg.reflexiveShield) reflexive(owner);
                // Desperate Finisher: after the turn's last action, one more press, giving up reactions until the next turn.
                if (cfg.desperateFinisher && m.myTurn && owner.actionsLeft === 0 && !owner.reactionUsed && isUp(owner)) {
                    let best = null;
                    for (const a of owner.spec.actions) {
                        if (!traitsOf(a).has("press") || (a.cost ?? 1) !== 1) continue;
                        // A press that names its own targets (Quick Reversal's two foes) is asked for them.
                        if (a.groups) {
                            for (const cand of a.candidates(fight, owner, owner)) {
                                const v = a.score(fight, owner, cand, owner);
                                if (v > 0 && (!best || v > best.v)) best = { a, cand, v };
                            }
                            continue;
                        }
                        for (const f of foesOf(fight, owner)) {
                            const sv = a.strikeVariant ?? a;
                            if ((isRanged(sv) ? distance(owner, f) > (sv.range ?? 30) * 6 : !withinReach(owner, f, sv.reach ?? 5))) continue;
                            if (!martialAllowed(owner, a, f)) continue;
                            const v = a.kind === "strike" ? scoreOf(fight, owner, { action: a, targets: [f] }) : a.score(fight, owner, { action: a, targets: [f] }, owner);
                            if (v > 0 && (!best || v > best.v)) best = { a, cand: { action: a, targets: [f] }, v };
                        }
                    }
                    if (best) {
                        owner.reactionUsed = true;
                        if (best.a.kind === "strike") strike(fight, owner, best.cand);
                        else best.a.run(fight, owner, best.cand);
                    }
                }
            },
            rollRolled: ({ owner, actor, roller, rolled, kind }) => {
                // Savage Critical (18th): a natural 19 that would hit is a critical hit, at legendary proficiency.
                if (cfg.savageCritical && actor === owner && roller === owner && kind === "strike" && rolled.die === 19) rolled.die = 20;
            },
            rollJudged: ({ owner, actor, roller, die, degree, modifier, dc }) => {
                if (actor.side !== owner.side && roller === actor) mstate(owner).lastRoll = { actor, die, degree, modifier, dc };
            },
            beforeDamage: ({ fight, owner, actor, target, hit, physical }) => {
                if (!actor || actor.side === owner.side || target.side !== owner.side || !isUp(owner)) return;
                const m = mstate(owner);
                const roll = m.lastRoll?.actor === actor ? m.lastRoll : null;
                m.lastRoll = null;
                const current = m.current?.actor === actor ? m.current.action : null;
                const ranged = current ? isRanged(current) : false;
                // A late AC bonus: re-judge the same die against the higher AC.
                if (roll && roll.degree >= SUCCESS) {
                    for (const r of cfg.acReactions ?? []) {
                        if (owner.reactionUsed) break;
                        if (!r.when(fight, owner, actor, target, { physical, ranged, current })) continue;
                        const now = judge(roll.die, roll.modifier, roll.dc + r.bonus);
                        if (now >= roll.degree) continue;
                        owner.reactionUsed = true;
                        const before = hit.amount;
                        hit.amount = Math.floor((before * STRIKE[now]) / STRIKE[roll.degree]);
                        credit(fight, owner, before - hit.amount, r.id);
                        r.after?.(fight, owner, actor, target);
                        if (hit.amount <= 0) return;
                    }
                }
                if (!physical || !roll) return;
                const hardness = owner.spec.shield?.hardness ?? 0;
                if (!hardness || !shieldRaised(owner)) return;
                if (target === owner) {
                    // Aggressive Block, on the Shield Block the engine is about to make (or the extra one below).
                    const blocking = !owner.reactionUsed && (owner.spec.reactions ?? []).includes("shield-block");
                    if (!blocking && m.extraBlock) {
                        m.extraBlock = false;
                        const blocked = Math.min(hardness, hit.amount);
                        hit.amount -= blocked;
                        credit(fight, owner, blocked, "quick-shield-block");
                    }
                    if ((blocking || m.extraBlock === false) && cfg.aggressiveBlock && (cfg.pushes?.(actor) ?? true) && distance(owner, actor) <= 5) {
                        addCondition(actor, { slug: "off-guard", source: owner.id, expiry: { of: owner.id, phase: "start", turns: 1 }, feature: "aggressive-block" });
                    }
                    return;
                }
                // Shield Warden: block for an adjacent ally.
                if (cfg.shieldWarden && distance(owner, target) <= 5) {
                    const can = !owner.reactionUsed ? "main" : m.extraBlock ? "extra" : null;
                    if (!can) return;
                    if (can === "main") owner.reactionUsed = true;
                    else m.extraBlock = false;
                    const blocked = Math.min(hardness, hit.amount);
                    hit.amount -= blocked;
                    credit(fight, owner, blocked, "shield-warden");
                    cfg.onWarden?.(fight, owner, actor, target, hit);
                }
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                const m = mstate(owner);
                // Disorienting Opening: a Reactive Strike that hits leaves the target off-guard until your next turn.
                if (actor === owner && !m.myTurn && cfg.disorientingOpening && degree >= SUCCESS && isUp(target)) {
                    addCondition(target, { slug: "off-guard", source: owner.id, expiry: { of: owner.id, phase: "start", turns: 1 }, feature: "disorienting-opening" });
                }
                // Dueling Riposte / Twin Riposte: a creature in reach critically fails a Strike against you.
                if (cfg.riposte && actor.side !== owner.side && target === owner && degree === CRITICAL_FAILURE && isUp(owner) && isUp(actor)) {
                    const parrying = owner.effects.some((e) => e.slug === cfg.riposte.parry || e.slug === `stance:${cfg.riposte.stance}`);
                    const s = meleeStrike(owner);
                    if (!s || !withinReach(owner, actor, s.reach ?? 5)) return;
                    if (!parrying && !cfg.riposte.improved) return;
                    if (!owner.reactionUsed) owner.reactionUsed = true;
                    else if (m.extraRiposte) m.extraRiposte = false;
                    else return;
                    strike(fight, owner, { action: { ...s, id: cfg.riposte.id, feature: cfg.riposte.id }, targets: [actor] }, { attacksMade: 0, reaction: true });
                }
            },
        },
    };
}

function raise(owner) {
    addEffect(owner, {
        slug: "raise-shield", shieldRaised: true,
        modifiers: [{ domains: ["ac"], value: owner.spec.shield?.ac ?? 2, type: "circumstance" }],
        expiry: { of: owner.id, phase: "start", turns: 1 },
    }, owner.id);
}

/** Reflexive Shield (6th): a raised shield's bonus to Reflex saves as well. */
function reflexive(owner) {
    addEffect(owner, {
        slug: "reflexive-shield", feature: "reflexive-shield",
        modifiers: [{ domains: ["reflex"], value: owner.spec.shield?.ac ?? 2, type: "circumstance" }],
        expiry: { of: owner.id, phase: "start", turns: 1 },
    }, owner.id);
}

/** A buff on oneself until the start of the next turn: a parry. */
export function parry(id, value) {
    return {
        id, kind: "buff", self: true, cost: 1, feature: id,
        effect: { slug: id, modifiers: [{ domains: ["ac"], value, type: "circumstance" }], duration: { turns: 1, phase: "start" } },
    };
}

/** A Trip (Athletics against Reflex DC): prone; a critical success also deals 1d6 (or the weapon's die). */
export function tripCheck(id, die = "1d6") {
    return {
        id, kind: "check", skill: "athletics", against: "reflex", traits: ["attack"], feature: id,
        effects: {
            criticalSuccess: [{ type: "condition", slug: "prone" }, { type: "damage", formula: die, damageType: "bludgeoning" }],
            success: [{ type: "condition", slug: "prone" }],
            criticalFailure: [{ type: "condition", slug: "prone", self: true }],
        },
    };
}

/* ================================================================================================ */
/*  The fighter                                                                                      */
/* ================================================================================================ */

/** The weapon styles (Fighter Weapon Mastery's group, Slot 5), each `equipment/*.json`'s numbers. */
const STYLES = {
    greatsword: { weapon: { id: "greatsword", die: "d12", type: "slashing", traits: ["versatile-p"] }, hands: 2 },
    shield: { weapon: { id: "longsword", die: "d8", type: "slashing", traits: ["versatile-p"] }, hands: 1, shield: true },
    duel: { weapon: { id: "longsword", die: "d8", type: "slashing", traits: ["versatile-p"] }, hands: 1, freeHand: true },
    dual: { weapon: { id: "shortsword", die: "d6", type: "piercing", traits: ["agile", "finesse", "versatile-s"] }, hands: 1, dual: true },
    // A polearm (`equipment/halberd.json`: d10 piercing, reach 10, versatile slashing) and a thrown one-hander with a hand free and a returning rune, so it is back in hand after each throw (`equipment/javelin.json`: d6 piercing, thrown 30).
    polearm: { weapon: { id: "halberd", die: "d10", type: "piercing", traits: ["reach", "versatile-s"], reach: 10 }, hands: 2 },
    thrown: { weapon: { id: "javelin", die: "d6", type: "piercing", traits: ["thrown-30", "ranged"], range: 30, attribute: "dex", damageAttribute: "str" }, hands: 1, ranged: true, freeHand: true },
    bow: { weapon: { id: "composite-longbow", die: "d8", type: "piercing", traits: ["deadly-d10", "volley-30", "propulsive", "ranged"], range: 100, attribute: "dex" }, hands: 2, ranged: true },
};

/** Each style's Default line, class feat Slot by Slot, with the two Combat Flexibility picks at 9 and 15. */
// Re-picked from the Swaps for Band v4 (#207): the greatsword's 15 Desperate Finisher, over Disorienting Opening.
const LINES = {
    greatsword: { 1: "vicious-swing", 2: "brutish-shove", 4: "slam-down", 6: "furious-focus", 8: "swipe", 9: "intimidating-strike", 10: "crashing-slam", 12: "tactical-reflexes", 14: "whirlwind-strike", 15: "desperate-finisher", 16: "flinging-shove", 18: "savage-critical", 20: "boundless-reprisals" },
    shield: { 1: "reactive-shield", 2: "aggressive-block", 4: "swipe", 6: "reflexive-shield", 8: "quick-shield-block", 9: "intimidating-strike", 10: "tactical-reflexes", 12: "paragons-guard", 14: "shield-warden", 15: "disorienting-opening", 16: "desperate-finisher", 18: "savage-critical", 20: "boundless-reprisals" },
    duel: { 1: "snagging-strike", 2: "combat-grab", 4: "dual-handed-assault", 6: "dazing-blow", 8: "dueling-riposte", 9: "dueling-parry", 10: "tactical-reflexes", 12: "dueling-dance-fighter", 14: "improved-dueling-riposte", 15: "guardians-deflection-fighter", 16: "disorienting-opening", 18: "savage-critical", 20: "boundless-reprisals" },
    dual: { 1: "double-slice", 2: "lunge", 4: "twin-parry", 6: "intimidating-strike", 8: "disorienting-opening", 9: "sudden-charge", 10: "agile-grace", 12: "twin-riposte", 14: "two-weapon-flurry", 15: "improved-twin-riposte-fighter", 16: "twinned-defense-fighter", 18: "savage-critical", 20: "boundless-reprisals" },
    polearm: { 1: "vicious-swing", 2: "intimidating-strike", 4: "haft-striker-stance", 6: "spear-dancer", 8: "swipe", 9: "sudden-charge", 10: "haft-beatdown", 12: "brutal-finish", 14: "whirlwind-strike", 15: "disorienting-opening", 16: "overwhelming-blow", 18: "savage-critical", 20: "boundless-reprisals" },
    thrown: { 2: "rebounding-toss", 8: "blind-fight", 10: "flinging-charge", 14: "desperate-finisher", 18: "savage-critical", 20: "weapon-supremacy" },
    bow: { 1: "point-blank-stance", 2: "assisting-shot", 4: "double-shot", 6: "triple-shot", 8: "incredible-aim", 9: "parting-shot", 10: "debilitating-shot", 12: "mobile-shot-stance", 14: "desperate-finisher", 15: "assisting-shot", 16: "multishot-stance", 18: "impossible-volley", 20: "weapon-supremacy" },
};

/** The Reference party's fighter takes Vicious Swing (Power Attack) and nothing else: the Band rests on it. */
const REFERENCE_LINE = { 1: "vicious-swing" };

/** Which style a feat needs (absent: any melee weapon; "any": any weapon at all). */
const NEEDS = {
    "blind-fight": "any", "double-slice": ["dual"], "twin-parry": ["dual"], "twin-riposte": ["dual"], "agile-grace": ["dual"], "two-weapon-flurry": ["dual"],
    "improved-twin-riposte-fighter": ["dual"], "twinned-defense-fighter": ["dual"], "graceful-poise": ["dual"],
    "point-blank-stance": ["bow"], "assisting-shot": ["bow"], "double-shot": ["bow"], "triple-shot": ["bow"], "incredible-aim": ["bow"],
    "parting-shot": ["bow"], "debilitating-shot": ["bow"], "mobile-shot-stance": ["bow"], "multishot-stance": ["bow"], "impossible-volley": ["bow"],
    "reactive-shield": ["shield"], "aggressive-block": ["shield"], "reflexive-shield": ["shield"], "quick-shield-block": ["shield"],
    "paragons-guard": ["shield"], "shield-warden": ["shield"],
    "snagging-strike": ["duel"], "combat-grab": ["duel"], "dueling-parry": ["duel"], "dual-handed-assault": ["duel"], "dazing-blow": ["duel"],
    "dueling-riposte": ["duel"], "dueling-dance-fighter": ["duel"], "improved-dueling-riposte": ["duel"], "guardians-deflection-fighter": ["duel"],
    "brutish-shove": ["greatsword"], "furious-focus": ["greatsword"], "brutal-finish": ["greatsword"], "positioning-assault": ["greatsword"],
    "spear-dancer": ["polearm"], "haft-striker-stance": ["polearm"], "haft-beatdown": ["polearm"], "sleek-reposition": ["polearm", "dual"],
    "disarming-stance": ["duel"], "disarming-twist": ["duel"], "guiding-finish": ["duel"], "guiding-riposte": ["duel"], "powerful-shove": ["greatsword", "shield"],
    "shielded-stride": ["shield"], "mirror-shield": ["shield"], "improved-reflexive-shield": ["shield"], "incredible-ricochet": ["bow"], "ultimate-flexibility": "any",
    "rebounding-toss": ["thrown"], "flinging-charge": ["thrown"],
    "weapon-supremacy": "any", "desperate-finisher": "any", "savage-critical": "any", "boundless-reprisals": "any", "cut-from-the-air": "any",
    "smash-from-the-air": "any", "opening-stance": "any", "master-of-many-styles": "any",
};

/** The feats a feat is built on: without one of them it does nothing. */
const AFTER = {
    "guiding-riposte": ["dueling-riposte"], "powerful-shove": ["aggressive-block", "brutish-shove"], "improved-reflexive-shield": ["reflexive-shield"],
    "incredible-ricochet": ["incredible-aim"], "lunging-stance": ["lunge"], "overpowering-charge": ["barreling-charge"],
};

/** Ultimate Flexibility's third feat (20th, up to 18th level), for each style one its line does not hold; `picks[19]` names another. */
const THIRD = { greatsword: "overwhelming-blow", shield: "whirlwind-strike", duel: "whirlwind-strike", dual: "graceful-poise", polearm: "certain-strike", thrown: "determination", bow: "determination" };

/** Every feat this spec plays, by the level it can first be taken. */
const PLAYED = {
    1: ["vicious-swing", "sudden-charge", "double-slice", "exacting-strike", "point-blank-stance", "reactive-shield", "snagging-strike", "combat-assessment"],
    2: ["rebounding-toss", "intimidating-strike", "brutish-shove", "combat-grab", "dueling-parry", "lunge", "aggressive-block", "assisting-shot", "blade-brake", "sleek-reposition"],
    4: ["haft-striker-stance", "swipe", "slam-down", "double-shot", "dual-handed-assault", "twin-parry", "parting-shot", "quick-reversal", "barreling-charge", "cheaters-always-prosper", "powerful-shove", "shielded-stride"],
    6: ["spear-dancer", "furious-focus", "dazing-blow", "advantageous-assault", "shatter-defenses", "reflexive-shield", "shield-warden", "triple-shot", "guardians-deflection-fighter", "disarming-stance", "revealing-stab"],
    8: ["quick-shield-block", "dueling-riposte", "incredible-aim", "mobile-shot-stance", "disorienting-opening", "positioning-assault", "blind-fight", "resounding-bravery", "rock-the-boat", "sudden-leap"],
    10: ["haft-beatdown", "flinging-charge", "tactical-reflexes", "disruptive-stance", "agile-grace", "certain-strike", "fearsome-brute", "debilitating-shot", "crashing-slam", "cut-from-the-air", "twin-riposte", "disarming-twist", "mirror-shield", "overpowering-charge"],
    12: ["paragons-guard", "brutal-finish", "dueling-dance-fighter", "improved-dueling-riposte", "dashing-strike", "flinging-shove", "incredible-ricochet", "lunging-stance"],
    14: ["whirlwind-strike", "two-weapon-flurry", "improved-twin-riposte-fighter", "opening-stance", "desperate-finisher", "think-twice", "determination", "guiding-finish", "guiding-riposte"],
    16: ["graceful-poise", "multishot-stance", "overwhelming-blow", "master-of-many-styles", "needle-in-the-gods-eyes", "twinned-defense-fighter", "improved-reflexive-shield"],
    18: ["savage-critical", "impossible-volley", "smash-from-the-air"],
    20: ["boundless-reprisals", "weapon-supremacy", "ultimate-flexibility"],
};

const CLASS_FEAT_LEVELS = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
const ALL_PLAYED = Object.values(PLAYED).flat();
const playableAt = (slot) => Object.entries(PLAYED).filter(([l]) => Number(l) <= slot).flatMap(([, s]) => s);

/** Slots: each class feat level (Greatsword line's pick first), the weapon style at 5, Combat Flexibility at 9 and 15. */
function slotTable() {
    const out = {};
    for (const l of CLASS_FEAT_LEVELS) out[l] = [LINES.greatsword[l], ...playableAt(l).filter((s) => s !== LINES.greatsword[l]), "none"];
    out[5] = ["greatsword", "shield", "duel", "dual", "bow", "polearm", "thrown"];
    out[9] = [LINES.greatsword[9], ...playableAt(8).filter((s) => s !== LINES.greatsword[9]), "none"];
    out[15] = [LINES.greatsword[15], ...playableAt(14).filter((s) => s !== LINES.greatsword[15]), "none"];
    return out;
}

/* Catalogue verdicts for what the spec does not play as a feat (ADR 0012). */
const CHASSIS = "a proficiency or save step, from the snapshot's chassis";
const MARKS = catalogueMarks({
    modelled: {
        "Reactive Strike, the class's own reaction": ["reactive-strike"],
        "Shield Block, with the shield style": ["shield-block"],
        [CHASSIS]: ["bravery", "fighter-weapon-mastery", "weapon-specialization", "armor-expertise", "fighter-expertise", "weapon-legend", "greater-weapon-specialization", "armor-mastery", "versatile-legend"],
        "+2 to initiative on the spec's Perception (read only for initiative); master Perception from the snapshot": ["battlefield-surveyor"],
        "an extra 8th-level-or-lower feat at Slot 9": ["combat-flexibility"],
        "an extra 14th-level-or-lower feat at Slot 15": ["improved-flexibility"],
        "a Strike; its Recall Knowledge is inert (the benchmark has no knowledge checks)": ["combat-assessment"],
    },
    inert: {
        "flight, falling and jumping height change nothing: the grid has no height": ["felling-strike", "cannonball-fall", "halyard-strike"],
        "the Builds use martial weapons; advanced ones add nothing a martial one would not": ["advanced-weapon-training"],
        "swapping weapons mid-fight: each Build keeps one style": ["lightning-swap"],
        "the thrown Build's javelin has a returning rune, and it pierces: the stance returns only bludgeoning and slashing throws": ["ricochet-stance-fighter"],
    },
    unmodelled: {
        "the Warrior of Legend class archetype": ["warrior-of-legend"],
    },
});

export const meta = {
    id: "fighter",
    catalogue: { class: "fighter" },
    name: "Fighter",
    subclasses: ["default"],
    defaultSubclass: "default",
    slots: slotTable(),
    handles: ALL_PLAYED,
    marks: MARKS,
    partial: {
        "ultimate-flexibility": "one third feat by style, not chosen each day",
        "powerful-shove": "the larger creatures it moves; no object ever stops one",
        "disarming-twist": "without Disarming Stance's +1",
        "revealing-stab": "the weapon is kept, not left in the wound for the allies",
        "improved-reflexive-shield": "an ally caught before the fighter in the same area has already taken its damage",
        "barreling-charge": "only the foe in the straight way is run through",
        "mirror-shield": "the spell attack alone, as the caster's own Strike reads it",
    },
    styles: Object.keys(STYLES),
    lines: LINES,
};

export function build(level, { picks = {}, seat = "fighter" } = {}) {
    const reference = String(seat).startsWith("ref-");
    const style = STYLES[picks[5]] ? picks[5] : "greatsword";
    const st = STYLES[style];
    const line = reference ? REFERENCE_LINE : LINES[style];
    // A Slot's pick: what `picks` names (Power Attack's legacy name kept), else the line's; "none" takes nothing.
    const chosen = new Set();
    for (const l of [...CLASS_FEAT_LEVELS, 9, 15]) {
        if (l > level) continue;
        const pick = (picks[l] === "power-attack" ? "vicious-swing" : picks[l]) ?? line[l];
        if (pick && pick !== "none") chosen.add(pick);
    }
    if (chosen.has("ultimate-flexibility")) chosen.add(picks[19] ?? THIRD[style]);
    const has = (slug) => chosen.has(slug) && (!AFTER[slug] || AFTER[slug].some((s) => chosen.has(s))) && (NEEDS[slug] === "any" || (NEEDS[slug] ? NEEDS[slug].includes(style) : !st.ranged));

    const c = chassisFor("fighter", {
        level, key: st.ranged ? "dex" : "str",
        attributes: st.ranged
            ? { dex: "key", str: "low", con: "mid", wis: "low", int: "dump", cha: "dump" }
            : { str: "key", dex: "low", con: "mid", wis: "low", int: "dump", cha: "dump" },
        // Full plate (`equipment/full-plate.json`: +6, Dexterity cap +0); the archer wears leather (+1, cap +4).
        armor: st.ranged ? { category: "light", item: 1, dexCap: 4 } : { category: "heavy", item: 6, dexCap: 0 },
        weapon: { category: "martial", chosen: true },
    });
    // Propulsive (`equipment/composite-longbow.json`): half the Strength modifier to damage.
    const main = weaponStrike(c, { ...st.weapon, ...(st.ranged && !st.weapon.damageAttribute ? { bonusDamage: Math.floor(c.attr.str / 2) } : {}) });
    const actions = [main];
    const off = st.dual ? { ...main, id: "shortsword-off" } : null;
    const melee = (actor) => (st.ranged ? null : main);
    const twoHanded = st.hands === 2 && !st.ranged;
    const dice = diceOf(main);
    const cfg = { acReactions: [] };
    const plugins = [];
    const intimidation = skillModifier(c.attr.cha, has("intimidating-strike") || has("fearsome-brute") ? secondarySkill(level) : 1, level);
    const athletics = skillModifier(c.attr.str, primarySkill(level), level);

    // Bow: the volley trait's −2 within 30 feet (`equipment/longbow.json`), lifted by Point-Blank Stance.
    if (st.ranged && style === "bow") {
        actions[0] = { ...main, needs: (actor, target) => !target || distance(actor, target) > 30 || mstate(actor).stance === "point-blank-stance" };
        actions.push({ ...main, id: "volley-close", attack: main.attack - 2, needs: (actor, target) => !target || distance(actor, target) <= 30 });
    }
    const bow = actions[0];

    /* -------- 1st -------- */
    if (has("vicious-swing")) {
        // Vicious Swing (`feats/class/fighter/level-1/vicious-swing.json`, Power Attack): one extra weapon die (two at
        // 10th, three at 18th), counting as two attacks — one with Furious Focus and a two-handed weapon (6th).
        const extra = at({ 1: 1, 10: 2, 18: 3 }, level);
        // Its action keeps the legacy id `power-attack` (build/test-sim.mjs reads it); credit is filed as vicious-swing.
        actions.push(variant(main, { id: "power-attack", feature: "vicious-swing", cost: 2, traits: ["flourish"], dice: extra, attacksCounted: has("furious-focus") && twoHanded ? 1 : 2 }));
    }
    if (has("sudden-charge")) actions.push(suddenCharge(melee));
    if (has("double-slice")) {
        // Double Slice: one Strike with each weapon, both at the current penalty.
        actions.push(groupStrike({
            id: "double-slice", cost: 2, counted: () => 2,
            plan: (fight, actor, state) => {
                const ranked = rankedInReach(fight, actor, main, state);
                return ranked.length ? [[[main, ranked[0]], [off, ranked[0]]]] : [];
            },
        }));
    }
    const haft = { ...main, id: "haft", name: "Haft", damage: main.damage.replace(/^(\d+)d\d+/, "$1d4"), type: "bludgeoning", traits: ["agile", "finesse"], reach: 5, feature: "haft-striker-stance" };
    // haft-striker-stance.json (4th, stance): the haft is a second weapon, 1d4 agile; haft-beatdown.json (10th, 3 actions, once a minute): Strike, haft, Strike, haft.
    if (has("haft-striker-stance")) {
        actions.push(stanceAction({ id: "haft-striker-stance", score: (fight, actor) => 1.2 * Math.max(1, threatPerAction(fight, actor)) * 0.3 }));
        actions.push({ ...variant(haft, { id: "haft-strike", feature: "haft-striker-stance", inStance: "haft-striker-stance" }), reach: 5 });
        if (has("haft-beatdown")) {
            actions.push({
                id: "haft-beatdown", kind: "custom", cost: 3, traits: ["attack"], feature: "haft-beatdown", attacksCounted: 4, inStance: "haft-striker-stance", frequency: { per: "encounter", max: 1 },
                candidates: (fight, actor, state) => rankedInReach(fight, actor, haft, state).slice(0, 1).map((f) => ({ targets: [f] })),
                // Weapon and haft at the penalty it begins with, then both again two attacks later.
                score: (fight, actor, cand, state) => [0, 2].reduce((s, n) => s + [main, haft].reduce((x, a) => x + scoreOf(fight, actor, { action: a, targets: cand.targets }, { ...state, attacksMade: (state.attacksMade ?? 0) + n }), 0), 0),
                run: (fight, actor, choice) => {
                    const made = actor.attacksMade;
                    for (const n of [0, 2]) for (const a of [main, haft]) if (isUp(actor) && isUp(choice.targets[0])) strike(fight, actor, { action: { ...a, feature: "haft-beatdown" }, targets: choice.targets }, { attacksMade: made + n });
                    actor.attacksMade = made + 4;
                },
            });
        }
    }
    // spear-dancer.json (6th, 1 action): a Strike with a Step before or after; the Step out of a melee foe's reach keeps the reach-10 weapon on it.
    if (has("spear-dancer")) {
        actions.push(strikeThen(main, { id: "spear-dancer" }, (fight, actor, target) => {
            if (isUp(target) && distance(actor, target) <= 5) retreat(fight, actor, target, 5);
        }));
    }
    // rebounding-toss.json (2nd, 2 actions, flourish): a thrown Strike; on a hit another, at the same penalty, at a foe within 10 feet of the first.
    if (has("rebounding-toss")) {
        const beside = (fight, actor, t) => foesOf(fight, actor).filter((f) => f !== t && isUp(f) && distance(f, t) <= 10)[0];
        actions.push({
            id: "rebounding-toss", kind: "custom", cost: 2, traits: ["attack", "flourish"], feature: "rebounding-toss", attacksCounted: 2,
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= main.range && beside(fight, actor, f)).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: main, targets: cand.targets }, state) + 0.6 * scoreOf(fight, actor, { action: main, targets: [beside(fight, actor, cand.targets[0])] }, state),
            run: (fight, actor, choice) => {
                const made = actor.attacksMade;
                const next = beside(fight, actor, choice.targets[0]);
                const r = strike(fight, actor, { action: { ...main, feature: "rebounding-toss" }, targets: choice.targets }, { attacksMade: made });
                if (r?.degree >= SUCCESS && next && isUp(actor) && isUp(next)) strike(fight, actor, { action: { ...main, feature: "rebounding-toss" }, targets: [next] }, { attacksMade: made });
                actor.attacksMade = made + (r?.degree >= SUCCESS ? 2 : 1);
            },
        });
    }
    // flinging-charge.json (10th, 2 actions, flourish): two Strides and a thrown Strike on the way: here, to bring a foe into the javelin's range (its off-guard serves a melee attack this Build does not make).
    if (has("flinging-charge")) {
        actions.push({
            id: "flinging-charge", kind: "custom", cost: 2, traits: ["attack", "flourish", "move"], feature: "flinging-charge",
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) > main.range && distance(actor, f) <= main.range + 2 * (actor.spec.speed ?? 25)).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: { ...main, range: 1000 }, targets: cand.targets }, state),
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                for (let i = 0; i < 2 && isUp(actor) && distance(actor, t) > main.range; i++) stride(fight, actor, t, main.range);
                if (isUp(actor) && isUp(t)) strike(fight, actor, { action: { ...main, feature: "flinging-charge" }, targets: [t] });
            },
        });
    }
    if (has("exacting-strike")) {
        // Exacting Strike: a press Strike whose failure does not count toward the multiple attack penalty.
        actions.push(strikeThen(main, { id: "exacting-strike", traits: ["press"] }, (fight, actor, target, result, made) => {
            if (result?.degree === FAILURE) actor.attacksMade = made;
        }));
    }
    if (has("point-blank-stance")) {
        actions.push(stanceAction({ id: "point-blank-stance", score: (fight, actor) => 2 * Math.max(1, threatPerAction(fight, actor)) * 0.3 }));
    }
    if (has("reactive-shield")) {
        // Reactive Shield: Raise a Shield as the melee hit lands, its +2 judged against that attack.
        cfg.acReactions.push({ id: "reactive-shield", bonus: 2, when: (fight, owner, attacker, target, x) => target === owner && !x.ranged && !shieldRaised(owner), after: (fight, owner) => raise(owner) });
    }
    if (has("snagging-strike")) {
        actions.push(variant(main, { id: "snagging-strike", onHit: [{ type: "condition", slug: "off-guard", duration: { turns: 1, phase: "start" } }] }));
    }
    if (has("combat-assessment")) actions.push(variant(main, { id: "combat-assessment" }));

    /* -------- 2nd -------- */
    if (has("intimidating-strike")) {
        actions.push(variant(main, { id: "intimidating-strike", cost: 2, traits: ["emotion", "fear", "mental"], onHit: [{ type: "condition", slug: "frightened", value: 1 }], onCrit: [{ type: "condition", slug: "frightened", value: 2 }] }));
    }
    // A Shove that comes with a Strike moves a creature of the fighter's size, two sizes larger with Powerful Shove (4th).
    const pushes = (t) => outsizes(t) <= (has("powerful-shove") ? 2 : 0);
    const shoveFeet = has("flinging-shove") ? [10, 20] : [5, 10];
    if (has("brutish-shove")) {
        // Brutish Shove: off-guard until the end of this turn and a Shove (a critical hit's Shove goes twice as far).
        const og = { type: "condition", slug: "off-guard", duration: { turns: 1, phase: "end" } };
        // A creature too large for it is only put off guard by a miss.
        actions.push(variant(main, { id: "brutish-shove", traits: ["press"], needs: (actor, target) => !target || pushes(target), onHit: [og, { type: "push", feet: shoveFeet[0] }], onCrit: [{ type: "push", feet: shoveFeet[1] - shoveFeet[0] }], effects: { failure: [og] } }));
        actions.push(variant(main, { id: "brutish-shove-large", feature: "brutish-shove", traits: ["press"], needs: (actor, target) => !!target && !pushes(target), effects: { failure: [og] } }));
    }
    if (has("combat-grab")) {
        actions.push(variant(main, { id: "combat-grab", traits: ["press"], onHit: [{ type: "condition", slug: "grabbed", duration: { turns: 2, phase: "end" } }] }));
    }
    if (has("dueling-parry")) actions.push(parry("dueling-parry", 2));
    if (has("lunge")) actions.push({ ...variant(main, { id: "lunge", reach: (main.reach ?? 5) + 5 }), lunging: true });
    if (has("aggressive-block")) {
        cfg.aggressiveBlock = true;
        cfg.pushes = pushes;
    }
    if (has("assisting-shot")) {
        const help = (v) => ({ type: "effect", effect: { slug: "assisting-shot", modifiers: [{ domains: ["ac"], value: -v, type: "circumstance" }], duration: { turns: 1, phase: "start" } } });
        actions.push(variant(bow, { id: "assisting-shot", traits: ["press"], onHit: [help(1)], onCrit: [help(2)] }));
    }

    /* -------- 4th -------- */
    if (has("swipe")) actions.push(swipe(melee));
    if (has("slam-down")) {
        // Slam Down: a Strike, then (on a hit that deals damage) a Trip; both at the penalty the activity began with.
        // Crashing Slam (10th) makes the Trip a critical success, with the weapon's die for its damage when two-handed.
        const trip = tripCheck("slam-down", twoHanded && has("crashing-slam") ? `1d${facesOf(main)}` : "1d6");
        const tripValue = (fight, actor, target, state) => {
            const p = scoreOf(fight, actor, { action: main, targets: [target] }, state);
            return p > 0 ? 0.5 * Math.max(1, threatPerAction(fight, target)) : 0;
        };
        actions.push(strikeThen(main, { id: "slam-down", cost: 2, traits: ["flourish"], attacksCounted: 2 }, (fight, actor, target, result, made) => {
            if (!result || result.degree < SUCCESS || !isUp(target)) return;
            if (has("crashing-slam")) {
                fight.emit("check", { actor, target, action: trip, degree: CRITICAL_SUCCESS });
                for (const e of trip.effects.criticalSuccess) applyOne(fight, actor, target, e, "crashing-slam");
                return;
            }
            actor.attacksMade = made;
            checkAction(fight, actor, { action: trip, targets: [target] });
            actor.attacksMade = made + 2;
        }, tripValue));
    }
    if (has("double-shot")) {
        // Double Shot: two Strikes at −2 against two targets (Triple Shot: the same target, or three at −4; Multishot
        // Stance −1 and −2), all at the penalty the activity began with.
        const pen = (n, actor) => (mstate(actor).stance === "multishot-stance" ? (n === 3 ? -2 : -1) : (n === 3 ? -4 : -2));
        const plan = (n) => (fight, actor, state) => {
            const foes = foesOf(fight, actor).filter((f) => distance(actor, f) <= 600)
                .map((f) => ({ f, v: scoreOf(fight, actor, { action: bowFor(actor, f), targets: [f] }, state) })).sort((a, b) => b.v - a.v).map((x) => x.f);
            if (!foes.length) return [];
            const pick = has("triple-shot") ? Array.from({ length: n }, (_, i) => foes[i] ?? foes[0]) : foes.slice(0, n);
            if (pick.length < n) return [];
            return [pick.map((f) => [{ ...bowFor(actor, f), attack: bowFor(actor, f).attack + pen(n, actor) }, f])];
        };
        const bowFor = (actor, f) => (distance(actor, f) <= 30 && mstate(actor).stance !== "point-blank-stance" ? actions.find((a) => a.id === "volley-close") : bow);
        actions.push(groupStrike({ id: "double-shot", cost: 2, traits: ["flourish"], counted: () => 2, plan: plan(2) }));
        if (has("triple-shot")) actions.push(groupStrike({ id: "triple-shot", cost: 3, traits: ["flourish"], counted: () => 3, plan: plan(3) }));
    }
    if (has("dual-handed-assault")) {
        // Dual-Handed Assault: a longsword gripped in two hands for one Strike, its die one step larger (d8 → d10).
        actions.push({ ...variant(main, { id: "dual-handed-assault", traits: ["flourish"] }), damage: main.damage.replace(/d8/, "d10") });
    }
    if (has("twin-parry")) actions.push(parry("twin-parry", 1));
    if (has("parting-shot")) {
        // Parting Shot: Step, then a Strike the target is off-guard to (taken as +2 to the roll).
        actions.push(variant(bow, { id: "parting-shot", cost: 2, attack: 2 }));
    }
    if (has("quick-reversal")) {
        // Quick Reversal: flanked by two foes, Strike each; the second at the first one's penalty and not counted.
        actions.push(groupStrike({
            id: "quick-reversal", cost: 1, traits: ["flourish", "press"], counted: () => 1,
            plan: (fight, actor, state) => {
                const ranked = rankedInReach(fight, actor, main, state);
                return ranked.length >= 2 ? [[[main, ranked[0]], [main, ranked[1]]]] : [];
            },
        }));
    }

    /* -------- 6th -------- */
    if (has("dazing-blow")) {
        // Dazing Blow: a press Strike at a creature you have grabbed; on a hit its Fortitude against your class DC
        // (incapacitation): stunned 1, 2 or 3.
        const daze = {
            id: "dazing-blow-save", feature: "dazing-blow", kind: "save", dc: "class", save: "fortitude", incapacitation: true, rank: Math.ceil(level / 2),
            effects: { success: [{ type: "condition", slug: "stunned", value: 1 }], failure: [{ type: "condition", slug: "stunned", value: 2 }], criticalFailure: [{ type: "condition", slug: "stunned", value: 3 }] },
        };
        const grabbedByMe = (actor, t) => t.conditions.get("grabbed")?.source === actor.id;
        actions.push(strikeThen(main, { id: "dazing-blow", traits: ["press"], needs: grabbedByMe }, (fight, actor, target, result) => {
            if (result?.degree >= SUCCESS && isUp(target)) saveAction(fight, actor, { action: daze, targets: [target] });
        }, (fight, actor, target) => 1.2 * Math.max(1, threatPerAction(fight, target))));
    }
    if (has("advantageous-assault")) {
        const n = diceOf(main) + (twoHanded ? 2 : 0);
        const down = (actor, t) => has2(t, "grabbed") || has2(t, "prone") || has2(t, "restrained");
        actions.push(variant(main, { id: "advantageous-assault", traits: ["press"], flat: n, needs: down, effects: { failure: [{ type: "damage", formula: String(n), damageType: main.type }] } }));
    }
    if (has("shatter-defenses")) {
        // Shatter Defenses: against a frightened creature; a hit leaves it off-guard while its fear lasts.
        actions.push(strikeThen(main, { id: "shatter-defenses", traits: ["press"], needs: (actor, t) => valueOf(t, "frightened") > 0 }, (fight, actor, target, result) => {
            if (result?.degree >= SUCCESS && isUp(target)) addCondition(target, { slug: "off-guard", source: actor.id, expiry: { of: target.id, phase: "end", turns: Math.max(1, valueOf(target, "frightened")) }, feature: "shatter-defenses" });
        }));
    }
    if (has("reflexive-shield")) cfg.reflexiveShield = true;
    if (has("shield-warden")) cfg.shieldWarden = true;
    if (has("guardians-deflection-fighter")) {
        cfg.acReactions.push({ id: "guardians-deflection-fighter", bonus: 2, when: (fight, owner, attacker, target) => target !== owner && withinReach(owner, target, main.reach ?? 5) });
    }

    /* -------- 8th -------- */
    if (has("quick-shield-block")) cfg.quickShieldBlock = true;
    if (has("dueling-riposte") || has("improved-dueling-riposte")) cfg.riposte = { id: "dueling-riposte", parry: "dueling-parry", stance: "dueling-dance-fighter", improved: has("improved-dueling-riposte") };
    if (has("incredible-aim")) actions.push(variant(bow, { id: "incredible-aim", cost: 2, traits: ["concentrate"], attack: 2 }));
    if (has("mobile-shot-stance")) {
        cfg.mobileShot = "mobile-shot-stance";
        actions.push(stanceAction({ id: "mobile-shot-stance", score: (fight, actor) => (foesOf(fight, actor).some((f) => distance(actor, f) <= 5) ? 1.5 * Math.max(1, threatPerAction(fight, actor)) : 0.2) }));
    }
    if (has("disorienting-opening")) cfg.disorientingOpening = true;
    if (has("positioning-assault")) actions.push(variant(main, { id: "positioning-assault", cost: 2, traits: ["flourish"], onHit: [{ type: "push", feet: 5 }] }));

    /* -------- 10th -------- */
    if (has("tactical-reflexes")) cfg.tacticalReflexes = true;
    if (has("disruptive-stance")) {
        cfg.disruptiveStance = "disruptive-stance";
        actions.push(stanceAction({ id: "disruptive-stance", score: (fight, actor) => (mstate(actor).stance ? 0 : 0.6 * Math.max(1, threatPerAction(fight, actor))) }));
    }
    if (has("agile-grace")) cfg.agileGrace = true;
    if (has("certain-strike")) {
        actions.push(variant(main, { id: "certain-strike", traits: ["press"], effects: { failure: [{ type: "damage", formula: String(Math.max(1, flatOf(main))), damageType: main.type }] } }));
    }
    if (has("fearsome-brute")) cfg.fearsomeBrute = level >= 9 && has("intimidating-strike") ? 3 : 2;
    if (has("debilitating-shot")) {
        actions.push(variant(bow, { id: "debilitating-shot", cost: 2, traits: ["flourish"], onHit: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 1, phase: "end", of: "target" } }] }));
    }
    if (has("cut-from-the-air")) {
        cfg.acReactions.push({ id: "cut-from-the-air", bonus: 4, when: (fight, owner, attacker, target, x) => target === owner && x.ranged && (x.physical || has("smash-from-the-air")) });
    }
    if (has("twin-riposte") || has("improved-twin-riposte-fighter")) cfg.riposte = { id: "twin-riposte", parry: "twin-parry", stance: "twinned-defense-fighter", improved: has("improved-twin-riposte-fighter") };

    /* -------- 12th -------- */
    if (has("paragons-guard")) {
        cfg.paragonsGuard = "paragons-guard";
        actions.push(stanceAction({ id: "paragons-guard", score: (fight, actor) => (mstate(actor).stance ? 0 : 1.5 * Math.max(1, threatPerAction(fight, actor))) }));
    }
    if (has("brutal-finish")) {
        // Brutal Finish: one more weapon die (two at 18th) and a failure's one die (two), then the turn ends.
        const n = level >= 18 ? 2 : 1;
        const v = variant(main, { id: "brutal-finish", traits: ["press"], dice: n, effects: { failure: [{ type: "damage", formula: `${n}d${facesOf(main)}`, damageType: main.type }] } });
        actions.push({ ...strikeThen(v, { id: "brutal-finish", traits: ["press"] }, (fight, actor) => { actor.actionsLeft = 0; }) , strikeVariant: v });
    }
    if (has("dueling-dance-fighter")) {
        actions.push(stanceAction({ id: "dueling-dance-fighter", modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }], score: (fight, actor) => (mstate(actor).stance ? 0 : 2 * Math.max(1, threatPerAction(fight, actor))) }));
    }
    if (has("dashing-strike")) actions.push(suddenCharge(melee, { id: "dashing-strike", strides: 1, traits: ["press"], cost: 1 }));

    /* -------- 14th -------- */
    if (has("whirlwind-strike")) actions.push(whirlwind(melee));
    if (has("two-weapon-flurry")) {
        actions.push(groupStrike({
            id: "two-weapon-flurry", cost: 1, traits: ["flourish", "press"], counted: () => 2,
            plan: (fight, actor, state) => {
                const ranked = rankedInReach(fight, actor, main, state);
                return ranked.length ? [[[main, ranked[0]], [off, ranked[0]]]] : [];
            },
        }));
    }
    if (has("opening-stance") || has("master-of-many-styles")) {
        const best = () => {
            const ids = ["paragons-guard", "dueling-dance-fighter", "twinned-defense-fighter", "multishot-stance", "point-blank-stance", "graceful-poise", "disruptive-stance", "mobile-shot-stance"];
            const id = ids.find((s) => has(s));
            if (!id) return null;
            return [id, id === "dueling-dance-fighter" ? [{ domains: ["ac"], value: 2, type: "circumstance" }] : id === "twinned-defense-fighter" ? [{ domains: ["ac"], value: 1, type: "circumstance" }] : []];
        };
        if (has("opening-stance")) cfg.openingStance = best;
        if (has("master-of-many-styles")) cfg.manyStyles = best;
    }
    if (has("desperate-finisher")) cfg.desperateFinisher = true;
    if (has("think-twice")) {
        cfg.acReactions.push({ id: "think-twice", bonus: 4, when: (fight, owner, attacker, target) => target === owner && valueOf(attacker, "frightened") > 0 });
    }

    /* -------- 16th -------- */
    if (has("graceful-poise")) {
        // Graceful Poise: in the stance, Double Slice with the agile off-hand counts as one attack.
        actions.push(stanceAction({ id: "graceful-poise", score: (fight, actor) => (mstate(actor).stance ? 0 : 1.2 * Math.max(1, threatPerAction(fight, actor))) }));
    }
    if (has("multishot-stance")) {
        actions.push(stanceAction({ id: "multishot-stance", score: (fight, actor) => (mstate(actor).stance === "multishot-stance" ? 0 : 1.2 * Math.max(1, threatPerAction(fight, actor))) }));
    }
    if (has("overwhelming-blow")) {
        // Overwhelming Blow: a hit is a critical hit (its second instance here); a critical hit gains deadly d12;
        // three attacks for the penalty; stunned 1 and off-guard until the next turn either way.
        const deadly = `${at({ 1: 1, 12: 2, 19: 3 }, level)}d12`;
        const v = variant(main, { id: "overwhelming-blow", cost: 3, attacksCounted: 3, effects: { success: [{ type: "damage", formula: main.damage, damageType: main.type }] }, onCrit: [{ type: "damage", formula: deadly, damageType: main.type }] });
        actions.push(strikeThen(v, { id: "overwhelming-blow", cost: 3, attacksCounted: 3 }, (fight, actor) => {
            addCondition(actor, { slug: "stunned", value: 1, source: actor.id });
            addCondition(actor, { slug: "off-guard", source: actor.id, expiry: { of: actor.id, phase: "start", turns: 1 } });
        }, (fight, actor) => -1.5 * Math.max(1, threatPerAction(fight, actor))));
    }
    if (has("needle-in-the-gods-eyes")) {
        actions.push(groupStrike({
            id: "needle-in-the-gods-eyes", cost: 2, counted: () => 2,
            plan: (fight, actor, state) => {
                const ranked = rankedInReach(fight, actor, main, state);
                return ranked.length ? [[[main, ranked[0]], [main, ranked[1] ?? ranked[0]]]] : [];
            },
        }));
    }
    if (has("twinned-defense-fighter")) {
        actions.push(stanceAction({ id: "twinned-defense-fighter", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], score: (fight, actor) => (mstate(actor).stance ? 0 : 1.2 * Math.max(1, threatPerAction(fight, actor))) }));
    }

    /* -------- 18th / 20th -------- */
    if (has("savage-critical")) cfg.savageCritical = true;
    if (has("impossible-volley")) {
        // Impossible Volley: a −2 Strike at every foe in a 10-foot burst at or beyond the volley range (30 feet).
        actions.push(groupStrike({
            id: "impossible-volley", cost: 3, traits: ["flourish"], counted: (n) => n, attack: -2,
            plan: (fight, actor) => {
                const far = foesOf(fight, actor).filter((f) => distance(actor, f) >= 30);
                if (far.length < 2) return [];
                const centre = far[0];
                return [far.filter((f) => distance(f, centre) <= 10).slice(0, 4).map((f) => [bow, f])];
            },
        }));
    }
    if (has("boundless-reprisals")) cfg.boundlessReprisals = true;
    if (has("weapon-supremacy")) cfg.weaponSupremacy = true;

    // The fighter's ranged proficiency is the weapon's it did not choose.
    const extra = { has, level, main, bow, melee, athletics, strength: c.attr.str, rangedAttack: c.attr.dex + level + (level >= 19 ? 8 : level >= 13 ? 6 : 4) };
    actions.push(...extraActions(extra));
    plugins.push(martialPlugin(cfg));
    if (["sleek-reposition", "incredible-ricochet", "guiding-riposte", "mirror-shield", "reflexive-shield"].some(has)) plugins.push(extraPlugin(extra));
    // resounding-bravery.json (8th): a critical success on a Will save against a foe's ability gives +1 status to saves and half the level in temporary Hit Points (doubled against fear);
    // blade-brake.json (2nd, reaction): a forced move of 20 feet or more is 5, a shorter one nothing; rock-the-boat.json (8th, reaction): knocked prone by a creature in reach, Athletics against its Reflex DC drops it too.
    if (has("resounding-bravery") || has("blade-brake") || has("rock-the-boat")) {
        plugins.push({
            id: "fighter-nerve",
            on: {
                actionStart: ({ actor, action, choice, owner }) => {
                    if (actor.side !== owner.side) owner.memory.enemyTargets = { action, targets: (choice?.targets ?? []).slice() };
                },
                save: ({ actor, action, results, owner }) => {
                    if (!has("resounding-bravery") || actor.side === owner.side || !isUp(owner)) return;
                    const targets = owner.memory.enemyTargets?.targets ?? [];
                    (results ?? []).forEach((r, i) => {
                        if (targets[i] !== owner || r.degree !== 3 || action.save !== "will") return;
                        const fear = (action.traits ?? []).includes("fear");
                        owner.temp = Math.max(owner.temp, Math.floor(level / 2) * (fear ? 2 : 1));
                        addEffect(owner, { slug: "resounding-bravery", feature: "resounding-bravery", modifiers: [{ domains: ["saving-throw"], value: fear ? 2 : 1, type: "status" }] }, owner.id);
                    });
                },
                forcedMove: ({ owner, target, move }) => {
                    if (!has("blade-brake") || target !== owner || owner.reactionUsed || !isUp(owner)) return;
                    owner.reactionUsed = true;
                    if (move.feet >= 20) move.feet = 5;
                    else move.cancelled = true;
                },
                effectApplied: ({ fight, owner, actor, target, effect }) => {
                    if (!has("rock-the-boat") || target !== owner || actor.side === owner.side || effect.type !== "condition" || effect.slug !== "prone" || owner.reactionUsed || !isUp(owner) || !isUp(actor) || distance(owner, actor) > 5) return;
                    owner.reactionUsed = true;
                    checkAction(fight, owner, { action: { id: "rock-the-boat", kind: "check", skill: "athletics", against: "reflex", feature: "rock-the-boat", effects: { success: [{ type: "condition", slug: "prone" }], criticalSuccess: [{ type: "condition", slug: "prone" }] } }, targets: [actor] });
                },
            },
        });
    }
    // determination.json (14th, 1 action, once a day): a condition on the fighter ends.
    if (has("determination")) {
        actions.push({
            id: "determination", kind: "custom", cost: 1, traits: ["concentrate", "fighter"], feature: "determination",
            candidates: (fight, actor) => {
                if (actor.dayUsed.get("determination")) return [];
                const worst = ailments(fight, actor, actor, [...actor.conditions.keys()])[0];
                return worst && worst.worth > 3 ? [{ targets: [actor], ailment: worst }] : [];
            },
            score: (fight, actor, cand) => cand.ailment.worth,
            run: (fight, actor, choice) => {
                actor.dayUsed.set("determination", 1);
                fight.creditRemoval(actor, actor, choice.ailment.cond, "determination");
                actor.conditions.delete(choice.ailment.cond.slug);
            },
        });
    }
    if (has("graceful-poise")) {
        // Double Slice under Graceful Poise counts as one attack: read the stance as the activity runs.
        const ds = actions.find((a) => a.id === "double-slice");
        if (ds) {
            const run = ds.run;
            ds.run = (fight, actor, choice) => {
                const made = actor.attacksMade;
                run(fight, actor, choice);
                if (mstate(actor).stance === "graceful-poise") actor.attacksMade = made + 1;
            };
        }
    }

    return {
        id: seat, name: "Fighter", side: "party", level, style,
        ...(st.ranged ? { formation: "back" } : {}),
        hp: c.hp, ac: c.ac, speed: 25,
        // Battlefield Surveyor (7th): +2 circumstance to initiative.
        perception: c.perception + (level >= 7 ? 2 : 0),
        saves: c.saves, classDC: c.classDC,
        ...(has("blind-fight") ? { blindFight: true } : {}),
        skills: { athletics, intimidation, ...(has("cheaters-always-prosper") ? { thievery: skillModifier(c.attr.dex, has("intimidating-strike") ? 1 : secondarySkill(level), level) } : {}) },
        ...(st.shield ? { shield: { ac: 2, hardness: shieldHardness(level) } } : {}),
        reactions: st.ranged ? [] : ["reactive-strike", ...(st.shield ? ["shield-block"] : [])],
        saveAdjustments: saveAdjustmentsAt("fighter", level),
        actions,
        plugins,
        policy: { score: (cand, { actor, state }) => (martialAllowed(actor, cand.action, cand.targets?.[0], state) ? undefined : 0) },
        coverage: { modelled: ["Reactive Strike", ...[...chosen].filter((s) => ALL_PLAYED.includes(s))], unmodelled: [] },
    };
}

const has2 = (c, slug) => c.conditions.has(slug);

/** One effect from a check's table, applied without a roll (Crashing Slam's automatic critical Trip). */
function applyOne(fight, actor, target, e, feature) {
    if (e.type === "condition") addCondition(target, { slug: e.slug, value: e.value ?? 1, source: actor.id, feature });
    else if (e.type === "damage") dealDamage(fight, { actor, target, byType: new Map([[e.damageType, rollFormula(e.formula, fight.rng)]]), feature });
}
