/**
 * The default policy: a greedy utility scorer. At every action it lists what the combatant could legally do, scores
 * each candidate in hit-point equivalents, and takes the best. No fixed rotation — a controller trips the boss that
 * is still standing, a healer heals the ally about to drop, a striker finishes the wounded.
 *
 * Scores are a steering heuristic only. What a class is *credited* with is measured by the engine (the dice,
 * Counterfactual credit, Shadow turns), never by these numbers. A spec may override any candidate's score with
 * `policy.score(candidate, ctx)` → number (or undefined to keep the default), and `ctx.helpers` exposes the
 * functions below so a class policy builds on them rather than starting again.
 */
import { averageOf } from "../rules/dice.mjs";
import { applyIWR } from "../rules/damage.mjs";
import { FORBIDS, NO_TURN, cannotMove, has } from "../rules/conditions.mjs";
import { DEGREES } from "../rules/degree.mjs";
import { affordable, areaTargets, costOf, traitsOf } from "../engine/actions.mjs";
import { checkOdds, healAverage, saveEV, strikeEV, strikeOutlook } from "../engine/ev.mjs";
import { alliesOf, distance, featureOf, foesOf, isRanged, isUp, reachOf, withinReach } from "../engine/state.mjs";
import { choice as countChoice } from "../atoms/ledger.mjs";
import { SUSTAIN, againAction, live, sustainable } from "../engine/sustain.mjs";
import { afflictionValue } from "../engine/affliction.mjs";
import { escapeOdds, holdOn } from "../engine/holds.mjs";
import { centreOf, cornerAt, lineOfEffect, pushAway } from "../engine/grid.mjs";

export const BASICS = {
    stride: { id: "stride", kind: "stride", cost: 1, traits: ["move"] },
    stand: { id: "stand", kind: "stand", cost: 1, traits: ["move"] },
    raiseShield: { id: "raise-shield", kind: "raise-shield", cost: 1 },
    step: { id: "step", kind: "step", cost: 1, traits: ["move"] },
    escape: { id: "escape", kind: "escape", cost: 1, traits: ["attack"] },
};

/**
 * Step back (#156): a combatant that fights from range, in a melee foe's reach, may Step 5 feet out of it — no
 * Reactive Strike — so the foe must spend an action closing again. Worth that action of the foe's, for each foe it
 * leaves; the policy weighs it against shooting from where it stands.
 */
function stepBack(fight, actor, state) {
    if (state.actionsLeft < 1 || cannotMove(actor)) return null;
    const ranged = actor.spec.formation === "back" || reachOf(actor) === 0;
    if (!ranged) return null;
    const threats = foesOf(fight, actor).filter((f) => isUp(f) && reachOf(f) > 0 && withinReach(actor, f, reachOf(f)));
    if (!threats.length) return null;
    const near = threats.sort((a, b) => distance(actor, a) - distance(actor, b))[0];
    const from = actor.position;
    retreatProbe(fight, actor, near);
    const left = threats.filter((f) => !withinReach(actor, f, reachOf(f)));
    actor.position = from;
    if (!left.length) return null;
    return { action: BASICS.step, targets: [], away: near, leaves: left };
}

/** Where a Step back would put `actor`, without telling the fight it moved. */
function retreatProbe(fight, actor, from) {
    pushAway(fight, actor, from, 5);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Threat estimates                                                                                 */
/* ------------------------------------------------------------------------------------------------ */

/** The most a combatant's single action is expected to deal, against the average of its foes, ignoring MAP. */
/**
 * Threat and pressure are memoised for a round, or until someone falls: they steer, and a steer a few turns stale costs
 * far less than recomputing every foe's every Strike per candidate.
 */
function memo(fight, key, compute) {
    const m = (fight.memo ??= new Map());
    if (!m.has(key)) {
        const v = compute();
        m.set(key, v);
        // Threat and pressure last the round (fight.mjs `turn`); Priority reads Hit Points and does not.
        if (m.keep && (key.startsWith("t:") || key.startsWith("p:"))) m.keep.set(key, v);
    }
    return m.get(key);
}

export function threatPerAction(fight, c) {
    return memo(fight, `t:${c.id}`, () => threatOf(fight, c));
}

function threatOf(fight, c) {
    const foes = foesOf(fight, c);
    if (!foes.length) return 0;
    let best = 0;
    for (const a of c.spec.actions) {
        if (typeof costOf(a) !== "number") continue;
        let v = 0;
        if (a.kind === "strike") v = foes.reduce((s, f) => s + strikeEV(fight, c, a, f, { attacksMade: 0, uncapped: true }), 0) / foes.length / (a.reload ? costOf(a) : 1);
        else if (a.kind === "save" && a.damage) {
            const n = Math.min(foes.length, a.area?.maxTargets ?? (a.area && a.area.type !== "single" ? Math.ceil(foes.length / 2) : 1));
            v = (n * foes.reduce((s, f) => s + saveEV(fight, c, a, f, { uncapped: true }).ev, 0)) / foes.length / costOf(a);
        }
        best = Math.max(best, v);
    }
    return best;
}

/** What `target`'s foes are expected to deal it in a round: the value of lowering its defences. */
export function pressureOn(fight, target) {
    return memo(fight, `p:${target.id}`, () => pressureOf(fight, target));
}

function pressureOf(fight, target) {
    let total = 0;
    for (const f of foesOf(fight, target)) {
        const strikes = f.spec.actions.filter((a) => a.kind === "strike");
        if (!strikes.length) continue;
        total += 2 * Math.max(...strikes.map((a) => strikeEV(fight, f, a, target, { attacksMade: 0, uncapped: true })));
    }
    return total;
}

/** What exposing `who` to an affliction is worth: nothing much to a creature that already has it. */
function afflictionWorth(fight, actor, who, { affliction, sure = 0 }) {
    if (who.afflictions?.some((h) => h.affliction.slug === affliction.slug)) return 0;
    return afflictionValue(fight, actor, who, affliction, { conditionWorth: (c) => effectValue(fight, actor, who, { type: "condition", ...c, duration: { turns: 1 } }), sure });
}

/** A round of `effect`'s persistent damage past what its bearer already takes of that type (the larger stays), its immunities and the rest read. */
function persistentGain(bearer, effect) {
    const type = effect.damageType ?? "untyped";
    const round = (formula) => applyIWR(new Map([[type, averageOf(formula)]]), bearer.spec.iwr).total;
    const held = bearer.persistent.filter((p) => p.type === type).reduce((m, p) => Math.max(m, round(p.formula)), 0);
    return Math.max(0, round(effect.formula) - held);
}

/**
 * Hit-point worth of putting `effect` on `target` (negative for a self-inflicted one). Heuristics, tuned to steer:
 * an action denied is worth the target's threat per action, a −1 to its numbers about a twentieth of what moves.
 * `held` values a condition the target already carries — what keeping it there is worth (a Sustain).
 */
export function effectValue(fight, actor, target, effect, { held = false } = {}) {
    if (!target) return 0;
    const sign = effect.self || target.side === actor.side ? -1 : 1;
    const who = effect.self ? actor : target;
    const threat = threatPerAction(fight, who);
    const pressure = pressureOn(fight, who);
    const v = effect.value ?? 1;
    const turns = effect.duration?.turns ?? 1;
    if (effect.type === "persistent") return sign * Math.min(who.hp, persistentGain(who, effect) * 3.3);
    if (effect.type === "push") return sign * 0.5 * threat;
    if (effect.type === "affliction") return sign * afflictionWorth(fight, actor, who, effect);
    if (effect.type === "save") {
        // A rider's own save: its damage and what each degree lays on.
        const { ev, p } = saveEV(fight, actor, { kind: "save", dc: effect.dc ?? "class", save: effect.save, basic: effect.basic, damage: effect.damage, type: effect.damageType, effects: effect.effects }, who);
        return sign * ev + p.reduce((s, pd, deg) => s + pd * (effect.effects?.[DEGREES[deg]] ?? []).reduce((x, e) => x + effectValue(fight, actor, target, e), 0), 0);
    }
    if (effect.type === "effect") return 0;
    if (effect.type !== "condition" || (!held && has(who, effect.slug))) return 0;
    switch (effect.slug) {
        case "prone": return sign * (threat + 0.1 * pressure);
        case "off-guard": return sign * 0.1 * pressure * turns;
        case "frightened": return sign * ((v * (v + 1)) / 2) * 0.05 * (pressure + 3 * threat);
        case "sickened": return sign * v * 0.05 * (pressure + 3 * threat) * turns;
        case "clumsy": case "enfeebled": return sign * v * 0.04 * (pressure + 3 * threat) * turns;
        case "slowed": return sign * v * threat * turns;
        case "stunned": return sign * v * threat;
        case "grabbed": case "immobilized": case "restrained": return sign * (0.1 * pressure + 0.5 * threat) * turns;
        case "paralyzed": case "petrified": case "fleeing": case "confused": return sign * 2.5 * threat * Math.min(3, turns);
        case "stupefied": return sign * (who.spec.spellDC ? 0.08 * 3 * threat * v * Math.min(3, turns) : 0);
        case "fascinated": return sign * 0.2 * threat * turns;
        case "dazzled": return sign * 0.2 * 3 * threat * turns;
        case "blinded": return sign * 0.45 * 3 * threat * turns;
        default: return 0;
    }
}

function effectsValue(fight, actor, target, effects = []) {
    return effects.reduce((s, e) => s + effectValue(fight, actor, target, e), 0);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Candidates                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function inReach(actor, action, target) {
    const d = distance(actor, target);
    if (action.kind === "strike") return (isRanged(action) ? d <= (action.range ?? 30) * 6 && lineOfEffect(actor, target) : withinReach(actor, target, action.reach ?? 5));
    if (action.range === "touch") return d <= 5;
    if (action.reach) return withinReach(actor, target, action.reach);
    return d <= (action.range ?? 30) && lineOfEffect(actor, target);
}

/** Everything `actor` could do now, as `{ action, targets, point?, stopAt? }`. */
export function candidates(fight, actor, state = actor) {
    const out = [];
    const foes = foesOf(fight, actor);
    const allies = alliesOf(fight, actor).filter((a) => !a.dead);
    // Fascinated rules out concentrate actions, restrained attacks, moves and manipulates (#155).
    const forbidden = Object.entries(FORBIDS).filter(([slug]) => has(actor, slug)).map(([, rule]) => rule);
    const can = (a) => affordable({ ...actor, actionsLeft: state.actionsLeft }, a) && fight.allows(actor, a) && !forbidden.some((rule) => rule(traitsOf(a)));
    for (const action of actor.spec.actions) {
        if (state.allowed ? !state.allowed.has(action) : false) continue;
        if (!can(action)) continue;
        actionCandidates(fight, actor, action, state, out, foes, allies);
    }
    // A turn read with some of its actions only (atoms/basics.mjs): those, and closing in to use them.
    if (state.allowed) {
        const close = approachFor(fight, actor);
        if (close) out.push(close);
        return out;
    }
    if (has(actor, "prone") && state.actionsLeft >= 1) out.push({ action: BASICS.stand, targets: [] });
    if (actor.spec.shield && !actor.effects.some((e) => e.shieldRaised)) out.push({ action: BASICS.raiseShield, targets: [] });
    if (state.actionsLeft >= 1 && actor.sustaining?.length) out.push(...sustainCandidates(fight, actor, state));
    const hold = state.actionsLeft >= 1 ? holdOn(fight, actor) : null;
    if (hold) out.push({ action: BASICS.escape, targets: [], hold });
    const back = stepBack(fight, actor, state);
    if (back) out.push(back);
    const approach = approachFor(fight, actor);
    if (approach) out.push(approach);
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  What a condition costs (#155)                                                                    */
/* ------------------------------------------------------------------------------------------------ */

/** Actions a condition takes at the start of its bearer's turn. */
function actionsTaken(slug, value) {
    if (slug === "stunned" || slug === "slowed") return Math.min(3, value);
    return NO_TURN.has(slug) ? 3 : 0;
}

/**
 * What one round of a condition costs its bearer's side, measured: the plan its turn loses (its Shadow turn) and the
 * damage its foes are expected to deal it more (pressure). Read with the condition put on for a moment and taken off
 * again, so it costs whatever the condition does here — a stronger one more, one this creature shrugs off nothing.
 */
export function conditionPrice(fight, target, slug, value = 1) {
    if (!target || !isUp(target)) return 0;
    const held = target.conditions.get(slug);
    if (held && held.value >= value) return 0;
    const keep = fight.memo;
    try {
        fight.memo = new Map();
        const offence0 = planValue(fight, target, 3);
        const pressure0 = pressureOn(fight, target);
        target.conditions.set(slug, { slug, value, source: null, expiry: null });
        fight.memo = new Map();
        const offence1 = planValue(fight, target, Math.max(0, 3 - actionsTaken(slug, value)));
        const pressure1 = pressureOn(fight, target);
        return Math.max(0, offence0 - offence1) + Math.max(0, pressure1 - pressure0);
    } finally {
        if (held) target.conditions.set(slug, held);
        else target.conditions.delete(slug);
        fight.memo = keep;
    }
}

/** How many rounds a condition is priced over: its duration, frightened's value, a stun's one turn; else two. */
function roundsOf(e) {
    if (e.slug === "stunned") return 1;
    if (e.slug === "frightened") return Math.min(3, e.value ?? 1);
    return Math.min(3, e.duration?.turns ?? 2);
}

/**
 * What `effects` landing on `target` are worth to `actor`'s side, in hit points: each condition's price over its
 * rounds, persistent damage at about two rounds' worth. Positive on a foe, negative on an ally (friendly fire).
 */
export function effectsWorth(fight, actor, target, effects = []) {
    let total = 0;
    for (const e of effects ?? []) {
        const bearer = e.self ? actor : target;
        if (!bearer) continue;
        const sign = bearer.side === actor.side ? -1 : 1;
        if (e.type === "condition") total += sign * conditionPrice(fight, bearer, e.slug, e.value ?? 1) * roundsOf(e);
        else if (e.type === "affliction") total += sign * afflictionWorth(fight, actor, bearer, e);
        else if (e.type === "persistent") total += sign * Math.min(bearer.hp, 1.7 * persistentGain(bearer, e));
    }
    return total;
}

/** Points a burst aimed at `foe` could be set down on instead, straight away from the friends it would catch: half its radius off, and nearly all of it. */
function setBack(foe, friends, size) {
    const at = cornerAt(foe);
    const mid = friends.map(centreOf).reduce((m, p) => ({ x: m.x + p.x / friends.length, y: m.y + p.y / friends.length }), { x: 0, y: 0 });
    const dx = at.x - mid.x, dy = at.y - mid.y;
    const len = Math.hypot(dx, dy) || 1;
    const snap = (v) => Math.round(v / 5) * 5;
    return [0.5, 0.9].map((k) => ({ x: snap(at.x + (dx / len) * size * k), y: snap(at.y + (dy / len) * size * k) }));
}

/** The candidates one action offers now, pushed onto `out`. */
function actionCandidates(fight, actor, action, state, out, foes = foesOf(fight, actor), allies = alliesOf(fight, actor).filter((a) => !a.dead)) {
        switch (action.kind) {
            case "strike":
                for (const f of foes) if (inReach(actor, action, f)) out.push({ action, targets: [f] });
                break;
            case "save":
                if (!action.area || action.area.type === "single") {
                    for (const f of foes) if (inReach(actor, action, f)) out.push({ action, targets: [f] });
                } else if (action.area.type === "emanation") {
                    const caught = areaTargets(fight, actor, action, null);
                    if (caught.some((c) => c.side !== actor.side)) out.push({ action, targets: caught });
                } else if (action.area.type === "cone" || action.area.type === "line") {
                    // Aimed at each foe in turn, so the caster can choose a facing that spares its allies.
                    for (const f of foes) {
                        if (distance(actor, f) > action.area.size) continue;
                        const caught = areaTargets(fight, actor, action, f);
                        if (caught.some((c) => c.side !== actor.side)) out.push({ action, targets: caught, centre: f });
                    }
                } else {
                    for (const f of foes) {
                        if (!inReach(actor, action, f)) continue;
                        const caught = areaTargets(fight, actor, action, f);
                        if (caught.some((c) => c.side !== actor.side)) out.push({ action, targets: caught, centre: f });
                        // A burst that would catch friends may be set down further off them, its edge still on this foe (#204).
                        const friends = caught.filter((c) => c.side === actor.side);
                        if (friends.length) for (const point of setBack(f, friends, action.area.size)) {
                            if (distance(actor, point) > (action.range ?? 30)) continue;
                            const spared = areaTargets(fight, actor, action, point);
                            if (spared.some((c) => c.side !== actor.side) && spared.filter((c) => c.side === actor.side).length < friends.length) out.push({ action, targets: spared, centre: point });
                        }
                    }
                }
                break;
            case "check":
                for (const f of foes) {
                    if (action.oncePerTarget && f.immuneTo.has(`${action.id}:${actor.id}`)) continue;
                    if (inReach(actor, action, f)) out.push({ action, targets: [f] });
                }
                break;
            case "heal":
                for (const a of allies) if (a.hp < a.maxHp && inReach(actor, action, a)) out.push({ action, targets: [a] });
                break;
            case "buff": {
                const targets = action.self ? [actor] : allies.filter((a) => isUp(a) && distance(actor, a) <= (action.radius ?? 30));
                const fresh = targets.filter((t) => !t.effects.some((e) => e.slug === action.effect.slug));
                if (fresh.length) out.push({ action, targets: fresh });
                break;
            }
            case "custom":
                for (const c of action.candidates?.(fight, actor, state) ?? []) out.push({ action, ...c });
                break;
        }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Sustaining                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

/**
 * A Sustain for each spell `actor` may Sustain now (engine/sustain.mjs), with what it would do again chosen as the
 * policy chooses anything: the best-scoring target for the spell's `again` among those its `target` rule allows.
 * Cackle and Effortless Concentration take these same candidates and pay for them another way. `filter` narrows the
 * entries (a free Sustain of class spells only).
 */
export function sustainCandidates(fight, actor, state = actor, filter = null) {
    const out = [];
    for (const entry of sustainable(fight, actor, state)) {
        if (filter && !filter(entry)) continue;
        const again = againChoice(fight, actor, entry, state);
        if (entry.sustain.again && !again && !entry.stamped.some(live) && !entry.sustain.value) continue;
        out.push({ action: SUSTAIN, targets: again?.targets ?? [], sustain: entry, again });
    }
    return out;
}

/** The best target for what a Sustain repeats, or null when it has none in reach. */
function againChoice(fight, actor, entry, state) {
    const action = againAction(entry);
    if (!action) return null;
    const mode = entry.sustain.target;
    let list = [];
    if (mode === "same") {
        const targets = entry.targets.filter((t) => isUp(t));
        if (targets.length) list = [{ action, targets }];
    } else if (mode === "area") {
        const size = action.area?.size ?? 0;
        const targets = action.area && action.area.type !== "single" ? areaTargets(fight, actor, action, entry.centre)
            : foesOf(fight, actor).filter((f) => distance(f, entry.centre) <= size);
        if (targets.length) list = [{ action, targets }];
    } else {
        list = actionCandidates(fight, actor, action, { ...state, actionsLeft: 3 }, []);
        if (mode === "fresh") list = list.filter((c) => c.targets.every((t) => !entry.hit.has(t.id)));
    }
    let best = null;
    for (const cand of list) {
        const s = scoreOf(fight, actor, cand, state);
        if (!best || s > best.s) best = { cand, s };
    }
    return best ? best.cand : null;
}

/**
 * What one more round of a sustained spell is worth, in hit points: what it would do again, the round more of every
 * condition and effect it holds on the board (`effectValue` and the buff scoring, over one round), and its spec's own
 * `value`. A spell with a fixed duration (`optional`) holds nothing a Sustain decides.
 *
 * A spell let lapse is cast again at full cost, so a Sustain is worth at least the actions that recast would take
 * beyond its one — but never more than what the spell still holds over the rounds it has left, so a spell doing
 * little is not kept up for its price alone.
 */
export function sustainValue(fight, actor, cand, state = actor) {
    const entry = cand.sustain;
    let total = cand.again ? scoreOf(fight, actor, cand.again, state) : 0;

    if (!entry.sustain.optional) total += heldValue(fight, actor, entry);
    total += entry.sustain.value?.(fight, actor, entry, state) ?? 0;
    const extra = costOf(entry.action) - 1;
    if (!entry.sustain.optional && extra > 0 && total > 0) {
        const left = Math.min(3, entry.sustain.max - (fight.round - entry.castRound));
        total = Math.max(total, Math.min(extra * threatPerAction(fight, actor), total * left));
    }
    return total;
}

/** A round more of what an entry holds on the board. */
export function heldValue(fight, actor, entry) {
    let total = 0;
    for (const stamp of entry.stamped) {
        if (!live(stamp)) continue;
        const { bearer, kind, ref } = stamp;
        if (!isUp(bearer)) continue;
        const friend = bearer.side === actor.side;
        if (kind === "condition") {
            total += effectValue(fight, actor, bearer, { type: "condition", slug: ref.slug, value: ref.value, duration: { turns: 1 } }, { held: true });
        } else if (kind === "effect") {
            if (ref.modifiers?.length) {
                const v = buffValue(fight, actor, { effect: { ...ref, duration: { turns: 1 } } }, [bearer]);
                total += friend ? v : -v;
            }
            if (ref.weakness && !friend) total += 1.5 * ref.weakness;
            if ((ref.concealed || ref.hidden) && friend) total += 0.2 * pressureOn(fight, bearer);
            if (ref.fastHealing && friend) total += 0.6 * Math.min(bearer.maxHp - bearer.hp, ref.fastHealing);
        } else if (kind === "persistent" && !friend) {
            total += Math.min(bearer.hp, averageOf(ref.formula) * 0.85);
        }
    }
    return total;
}

/** What a spell its caster holds is worth a round to it, whether or not it has been Sustained yet this round (what ending it would take away). */
export function sustainedWorth(fight, caster, entry) {
    return sustainValue(fight, caster, { sustain: entry, again: againChoice(fight, caster, entry, { actionsLeft: 3, attacksMade: 0 }) }, { actionsLeft: 3, attacksMade: 0 });
}

/** The Sustain the policy values most among those `filter` allows, or null when none is worth anything. */
export function bestSustain(fight, actor, filter = null) {
    let best = null;
    for (const cand of sustainCandidates(fight, actor, actor, filter)) {
        const s = sustainValue(fight, actor, cand);
        if (s > 0 && (!best || s > best.s)) best = { cand, s };
    }
    return best?.cand ?? null;
}

/** Stride toward the nearest foe when nothing it wants to do can reach one; ranged combatants close to range. */
/* ------------------------------------------------------------------------------------------------ */
/*  Priority (#159)                                                                                  */
/* ------------------------------------------------------------------------------------------------ */

/** Above 0 while a plan is being priced: closing then takes the nearest foe, not the one Priority would pick. */
let pricing = 0;
/** Whether a plan is being priced: nothing under it may ask for Priority, which is itself read from a plan. */
export const isPricing = () => pricing > 0;

/** The best Strike attack bonus a creature has, or a level-appropriate guess. */
function bestAttack(c) {
    const strikes = c.spec.actions.filter((a) => a.kind === "strike" && Number.isFinite(a.attack));
    return strikes.length ? Math.max(...strikes.map((a) => a.attack)) : (c.level ?? 1) + 10;
}

/**
 * Priority: how much a side wants a creature gone, or kept up — what its next turn is expected to contribute (its best
 * plan's worth: damage, healing, buffs, debuffs and denial, all in hit points) over how hard it is to drop (its Hit
 * Points left, divided by how often its foes' attacks hit its AC). A cleric about to heal 30 counts as a fighter about
 * to deal 30; of two that contribute alike, the one that drops easier comes first.
 */
export function priorityOf(fight, c) {
    return memo(fight, `pr:${c.id}`, () => {
        if (!isUp(c)) return 0;
        // Its next turn's worth, read every other round (a plan is costly); how easily it drops, read live.
        fight.contribution ??= new Map();
        const key = `${Math.ceil(fight.round / 2)}:${c.id}`;
        if (!fight.contribution.has(key)) fight.contribution.set(key, Math.max(0, planValue(fight, c, 3)));
        const dpr = fight.contribution.get(key);
        const foes = foesOf(fight, c).filter(isUp);
        const attack = foes.length ? foes.reduce((s, f) => s + bestAttack(f), 0) / foes.length : (c.level ?? 1) + 10;
        const hit = Math.max(0.05, Math.min(0.95, (21 + attack - (c.spec.ac ?? 10)) / 20));
        return dpr / Math.max(1, (c.hp + c.temp) / hit);
    });
}

/** A target's Priority against the mean of its side's: 0 for the average, up to 1 above, down to −0.5 below. */
function relativePriority(fight, t) {
    const pool = (t.side === "party" ? fight.party() : fight.enemies?.() ?? fight.combatants.filter((c) => c.side === t.side)).filter(isUp);
    const mean = pool.reduce((s, c) => s + priorityOf(fight, c), 0) / Math.max(1, pool.length);
    if (!mean) return 0;
    return Math.max(-0.5, Math.min(1, priorityOf(fight, t) / mean - 1));
}

/**
 * Focus (#159): an attack on a single foe is weighed up by its Priority, so a side spends its blows on what it most
 * wants gone; a heal on an ally likewise, so the most valuable ally is kept up first. Only for choosing — a Shadow
 * turn's price (planValue) stays in hit points.
 */
function focus(fight, actor, cand) {
    if (fight.targeting === "expected") return 1;
    const t = cand.targets?.length === 1 ? cand.targets[0] : null;
    if (!t || t === actor) return 1;
    const kind = cand.action.kind;
    const hostile = t.side !== actor.side && (kind === "strike" || kind === "check" || (kind === "save" && (!cand.action.area || cand.action.area.type === "single")));
    const helpful = t.side === actor.side && kind === "heal";
    if (!hostile && !helpful) return 1;
    return 1 + 0.5 * relativePriority(fight, t);
}

/** Where a creature closes: an enemy on the Priority it can reach soonest; a party member on the foe nearest the ally it most wants kept up. */
function approachTarget(fight, actor, foes) {
    if (pricing || fight.targeting === "expected") return foes.reduce((a, b) => (distance(actor, a) <= distance(actor, b) ? a : b));
    const speed = Math.max(5, actor.spec.speed ?? 25);
    if (actor.side === "enemy") {
        return foes.reduce((best, f) => {
            const v = (priorityOf(fight, f) + 1e-6) / (1 + distance(actor, f) / (2 * speed));
            return !best || v > best.v ? { f, v } : best;
        }, null).f;
    }
    const allies = alliesOf(fight, actor).filter((a) => a !== actor && isUp(a));
    const ward = allies.sort((a, b) => priorityOf(fight, b) - priorityOf(fight, a))[0];
    const nearest = foes.reduce((a, b) => (distance(actor, a) <= distance(actor, b) ? a : b));
    if (!ward) return nearest;
    const threat = foes.reduce((a, b) => (distance(ward, a) <= distance(ward, b) ? a : b));
    // Protect the ward when its threat is within two Strides; else the nearest foe.
    return distance(actor, threat) <= 2 * speed ? threat : nearest;
}

function approachFor(fight, actor) {
    if (cannotMove(actor)) return null;
    const foes = foesOf(fight, actor).filter(isUp);
    if (!foes.length) return null;
    const nearest = approachTarget(fight, actor, foes);
    const melee = actor.spec.actions.filter((a) => a.kind === "strike" && !isRanged(a));
    const reach = reachOf(actor);
    if (melee.length && !withinReach(actor, nearest, reach)) {
        return { action: BASICS.stride, targets: [nearest], point: nearest.position, stopAt: reach, approach: true };
    }
    const offence = actor.spec.actions.filter((a) => ["strike", "save", "check"].includes(a.kind));
    // What surrounds its user reaches only as far as it goes (a swarm's bites, a stomp).
    const reaches = (a) => (a.area?.type === "emanation" ? distance(actor, nearest) <= a.area.size : inReach(actor, a, nearest));
    if (!melee.length && offence.length && offence.every((a) => !reaches(a))) {
        const range = Math.max(...offence.map((a) => (a.area?.type === "emanation" ? a.area.size + 5 : (a.range ?? 30))));
        return { action: BASICS.stride, targets: [nearest], point: nearest.position, stopAt: Math.max(5, range - 5), approach: true };
    }
    return null;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Scoring                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

export function scoreOf(fight, actor, cand, state = actor) {
    const { action, targets } = cand;
    const target = targets[0];
    switch (action.kind) {
        case "strike": {
            const { p, damage } = strikeOutlook(fight, actor, action, target, { attacksMade: state.attacksMade });
            const cap = target.hp + target.temp;
            const ev = p.reduce((s, pd, deg) => s + pd * Math.min(cap, damage[deg]), 0);
            const kill = p.reduce((s, pd, deg) => s + (damage[deg] >= cap ? pd : 0), 0);
            const hit = p[2] + p[3];
            // Threat is only worth computing when this blow might drop the target or carries a rider.
            const finish = kill > 0 ? kill * threatPerAction(fight, target) : 0;
            const rider = action.onHit ? hit * effectsValue(fight, actor, target, action.onHit) : 0;
            return ev + finish + rider;
        }
        case "save": {
            let total = 0;
            for (const t of targets) {
                if (action.oncePerTarget && t.immuneTo.has(`${action.id}:${actor.id}`)) continue;
                const { ev, p } = saveEV(fight, actor, action, t);
                // Friendly fire (#154): damage to an ally caught in the area counts against the cast, weighted above a
                // foe's so a caster spares its own unless the trade is clearly worth it. A character's companions have a
                // day of fights to survive, a creature's only this one (#204).
                total += t.side === actor.side ? -(actor.side === "party" ? 3 : 1.5) * ev : ev;
                p.forEach((pd, deg) => (total += pd * effectsValue(fight, actor, t, action.effects?.[DEGREES[deg]])));
            }
            return total;
        }
        case "check": {
            const p = checkOdds(fight, actor, action, target, { attacksMade: state.attacksMade });
            return p.reduce((s, pd, deg) => s + pd * effectsValue(fight, actor, target, action.effects?.[DEGREES[deg]]), 0);
        }
        case "heal": {
            const amount = healAverage(action);
            const eff = Math.min(amount, target.maxHp - target.hp);
            if (target.hp <= 0) return eff + 2 * threatPerAction(fight, target) * 2;
            return eff * (target.hp < 0.35 * target.maxHp ? 1.5 : 0.4);
        }
        case "buff": return buffValue(fight, actor, action, targets);
        case "raise-shield": return shieldValue(fight, actor);
        case "stand": return state.actionsLeft >= 2 ? 1e6 : 0.1;
        case "stride": return cand.approach ? 0.8 * Math.max(1, threatPerAction(fight, actor)) : 0;
        // A Step back: about an action of each foe it leaves, which must close again (or find another target).
        case "step": return cand.leaves ? 0.6 * cand.leaves.reduce((sum, f) => sum + threatPerAction(fight, f), 0) : 0;
        case "escape": return escapeOdds(actor, cand.hold, state.attacksMade) * holdCost(fight, actor, cand.hold);
        case "custom": return action.score?.(fight, actor, cand, state) ?? 0;
        case "sustain": return sustainValue(fight, actor, cand, state);
        default: return 0;
    }
}

/**
 * What a hold costs the creature it is on until it gets loose: restrained, all its attacks; held from afar, the foe it
 * cannot close on; at the back with a foe on it, the Step away; and, grabbed, being off-guard and one manipulate action in five.
 */
function holdCost(fight, actor, { slug }) {
    const threat = threatPerAction(fight, actor);
    const reach = reachOf(actor);
    const foes = foesOf(fight, actor).filter(isUp);
    const stuck = reach > 0 && foes.length && !foes.some((f) => withinReach(actor, f, reach));
    const cornered = actor.spec.formation === "back" && foes.some((f) => reachOf(f) > 0 && withinReach(actor, f, reachOf(f)));
    return (slug === "restrained" ? 1.6 : stuck ? 1.6 : cornered ? 0.5 : 0) * threat
        + (slug === "immobilized" ? 0 : 0.1 * pressureOn(fight, actor))
        + (slug === "grabbed" && actor.spec.actions.some((a) => traitsOf(a).has("manipulate")) ? 0.2 * threat : 0);
}

/** A buff's worth: each target's extra damage (attack and damage modifiers) or damage avoided (AC), over its duration. */
export function buffValue(fight, actor, action, targets) {
    const mods = action.effect.modifiers ?? [];
    const sum = (domain) => mods.filter((m) => m.domains.includes(domain) || m.domains.includes("all")).reduce((s, m) => s + m.value, 0);
    const attack = sum("attack");
    const damage = sum("damage");
    const ac = sum("ac");
    // A sustained buff is valued as it is cast: now and, while it may be Sustained, about once more.
    const turns = Math.min(action.effect.duration?.turns ?? 3, action.sustain ? 2 : 3);
    let total = 0;
    for (const t of targets) {
        const foes = foesOf(fight, t);
        if (!foes.length) continue;
        const strikes = t.spec.actions.filter((a) => a.kind === "strike");
        if ((attack || damage) && strikes.length) {
            const f = foes[0];
            const best = strikes.reduce((b, a) => (strikeEV(fight, t, a, f, { attacksMade: 0 }) > strikeEV(fight, t, b, f, { attacksMade: 0 }) ? a : b));
            total += 2 * turns * (strikeEV(fight, t, best, f, { attacksMade: 0, extraRoll: attack, extraDamage: damage }) - strikeEV(fight, t, best, f, { attacksMade: 0 }));
        }
        if (ac) {
            const share = 1 / Math.max(1, alliesOf(fight, t).filter(isUp).length);
            for (const f of foes) {
                for (const a of f.spec.actions.filter((x) => x.kind === "strike")) {
                    total += 2 * turns * share * (strikeEV(fight, f, a, t, { attacksMade: 0 }) - strikeEV(fight, f, a, t, { attacksMade: 0, extraAC: ac })) / f.spec.actions.length;
                }
            }
        }
    }
    return total;
}

/** A raised shield's worth until the start of the next turn: hits turned to misses, and a Shield Block. */
function shieldValue(fight, actor) {
    const share = 1 / Math.max(1, alliesOf(fight, actor).filter(isUp).length);
    const shield = actor.spec.shield;
    let total = 0;
    for (const f of foesOf(fight, actor)) {
        const strikes = f.spec.actions.filter((a) => a.kind === "strike");
        if (!strikes.length) continue;
        const a = strikes[0];
        const before = strikeOutlook(fight, f, a, actor, { attacksMade: 0 });
        const after = strikeEV(fight, f, a, actor, { attacksMade: 0, extraAC: shield.ac ?? 2 });
        const hit = before.p[2] + before.p[3];
        const blocked = (actor.spec.reactions ?? []).includes("shield-block") ? hit * (shield.hardness ?? 0) : 0;
        const ev = before.p.reduce((s, pd, deg) => s + pd * before.damage[deg], 0);
        total += 2 * share * (ev - after) + share * blocked;
    }
    return total;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Choosing                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

const HELPERS = { threatPerAction, pressureOn, effectValue, scoreOf, strikeEV, saveEV, checkOdds };

function scored(fight, actor, state) {
    const policy = actor.spec.policy;
    return candidates(fight, actor, state).map((cand) => {
        let s = scoreOf(fight, actor, cand, state);
        if (policy?.score) {
            const o = policy.score(cand, { fight, actor, state, base: s, helpers: HELPERS });
            if (Number.isFinite(o)) s = o;
        }
        return { cand, s };
    });
}

/** What an attack that is not a plain Strike keeps of its worth as the second and the third of a turn. */
const MAP_KEEPS = { normal: [1, 0.55, 0.25], agile: [1, 0.65, 0.4] };

const NONE = new Set();

/** What an option is worth after `attacks` more attacks: a Strike reads its own odds at that penalty, anything else the usual share. */
function afterAttacks(fight, actor, x, made, attacks) {
    if (!x.attack || !attacks || made >= 2) return x.s;
    x.later ??= [];
    const n = Math.min(2, made + attacks);
    if (x.later[n] == null) {
        const { action, targets } = x.cand ?? {};
        if (action?.kind === "strike") {
            const now = strikeEV(fight, actor, action, targets[0], { attacksMade: made });
            x.later[n] = now > 0 ? (x.s * strikeEV(fight, actor, action, targets[0], { attacksMade: n })) / now : 0;
        } else {
            const keeps = x.traits.has("agile") ? MAP_KEEPS.agile : MAP_KEEPS.normal;
            x.later[n] = (x.s * keeps[n]) / keeps[made];
        }
    }
    return x.later[n];
}

/**
 * Choices a turn makes once: a second raised shield, the same buff again or another free action of the same kind adds
 * nothing. A Stride may repeat: a creature out of reach is priced by it alone, each one standing for an action of the
 * offence it closes to make.
 */
const ONCE = new Set(["buff", "raise-shield", "step", "check", "stand", "sustain", "escape"]);

/**
 * The choice that begins the best turn (#209): each is worth its own score and what the actions it leaves over could
 * still do, so a three-action spell must beat a two-action one and a Strike, not the spell alone. The rest of the turn
 * is filled from the same scores, read once: later attacks at what the multiple attack penalty leaves them, one
 * flourish a turn, and what a turn does once counted once. Between turns worth the same, the bigger part goes first.
 *
 * Closing in deals nothing itself: it is worth the action it saves next turn (about a third attack) and the attacks it
 * brings into reach now, when it gets there.
 *
 * Returns `{ x, total }`: the choice, and what the whole turn it begins is worth.
 */
function bestStart(fight, actor, list, state) {
    const options = list.filter((x) => x.s > 0).map((x) => {
        const traits = traitsOf(x.cand.action);
        return { ...x, cost: costOf(x.cand.action), traits, attack: traits.has("attack"), counted: x.cand.action.attacksCounted ?? 1, flourish: traits.has("flourish"), key: x.cand.sustain?.key ?? x.cand.action, once: ONCE.has(x.cand.action.kind) || costOf(x.cand.action) === 0 };
    });
    if (!options.length) return null;
    const left = state.actionsLeft;
    const made = state.attacksMade ?? 0;
    // Only the best few can fill what is left: of each length, three attacks and four others.
    const pool = [];
    for (const cost of [1, 2]) {
        const same = options.filter((x) => x.cost === cost).sort((a, b) => b.s - a.s);
        pool.push(...same.filter((x) => x.attack).slice(0, 3), ...same.filter((x) => !x.attack).slice(0, 4));
    }
    const fill = (actions, taken, attacks, flourished, closed = null) => {
        let best = 0;
        for (const x of closed ? [...pool, closed] : pool) {
            if (closed && x.cand?.approach) continue;
            if (x.cost > actions || (flourished && x.flourish) || (x.once && taken.some((t) => t.key === x.key))) continue;
            const own = x.cand?.approach ? 0.5 * x.s : afterAttacks(fight, actor, x, made, attacks);
            const v = own + (actions > x.cost ? fill(actions - x.cost, [...taken, x], attacks + (x.attack ? x.counted : 0), flourished || x.flourish, closed) : 0);
            if (v > best) best = v;
        }
        return best;
    };
    let best = null;
    for (const x of options) {
        let closed = null;
        if (x.cand.approach && distance(actor, x.cand.targets[0]) - (actor.spec.speed ?? 25) <= x.cand.stopAt) closed = { s: threatPerAction(fight, actor), cost: 1, traits: NONE, attack: true, counted: 1, key: "closed" };
        const total = (x.cand.approach ? 0.5 * x.s : x.s) + (left > x.cost ? fill(left - x.cost, [x], x.attack ? x.counted : 0, x.flourish, closed) : 0);
        if (!best || total > best.total + 1e-9 || (total > best.total - 1e-9 && x.s > best.x.s)) best = { x, total };
    }
    return best;
}

/**
 * The best candidate worth taking, or null to end the turn. Focus (#159) chooses the target, not the action: within
 * each action its candidates are ranked by score weighed by Priority, and the actions then compete on their own
 * scores, each with what it leaves the turn to do (`bestStart`) — so a blast is aimed at the foe the side most wants
 * gone without ever outranking a better area.
 */
export function choose(fight, actor) {
    const list = scored(fight, actor, actor);
    const audited = !!fight.telemetry?.ledger;
    if (audited) for (const x of list) if (x.s !== 0) toldOnce(fight, actor, x.cand.action, "offered");
    const byAction = new Map();
    for (const x of list) {
        if (!(x.s > 0)) continue;
        const key = x.cand.action;
        const w = x.s * focus(fight, actor, x.cand);
        const held = byAction.get(key);
        if (!held || w > held.w) byAction.set(key, { ...x, w });
    }
    const best = bestStart(fight, actor, [...byAction.values()], actor)?.x.cand ?? null;
    if (audited && best) toldOnce(fight, actor, best.action, "chosen");
    return best;
}

/** Tell the Ledger an action was offered or chosen, once a turn (`fight.told`, emptied as each turn begins). */
function toldOnce(fight, actor, action, what) {
    const feature = featureOf(action);
    const key = `${what}|${actor.id}|${feature}`;
    if ((fight.told ??= new Set()).has(key)) return;
    fight.told.add(key);
    countChoice(fight.telemetry.ledger, actor.seat, feature, what);
}

/**
 * What a turn with `actions` actions is worth to this combatant, planned without rolling: the best turn its choices now
 * make up (`bestStart`), scored once. The difference between two plans is a Shadow turn's price. `allowed`, a Set of actions,
 * reads it with those and a Stride alone.
 */
export function planValue(fight, actor, actions, attacksMade = 0, { allowed = null } = {}) {
    if (actions <= 0) return 0;
    // Pricing a plan never asks for Priority (closing takes the nearest foe), so the two never call each other round.
    pricing++;
    try {
        const state = { actionsLeft: actions, attacksMade, sustained: new Set(), ...(allowed ? { allowed } : {}) };
        const byAction = new Map();
        for (const x of scored(fight, actor, state)) {
            const { action, sustain } = x.cand;
            if (action.kind === "stand" || !(x.s > 0)) continue;
            const key = sustain?.key ?? action;
            const held = byAction.get(key);
            if (!held || x.s > held.s) byAction.set(key, x);
        }
        return bestStart(fight, actor, [...byAction.values()], state)?.total ?? 0;
    } finally {
        pricing--;
    }
}
