/**
 * The Guardian's feats beside the Default's: each read from `packs/pf2e/feats/class/guardian/**` (and the shared class feats).
 *
 *   extraActions(K, cfg, main)   what it does on its turn
 *   extraPlugins(K, cfg)         what it answers; they run before the guardian's own, so a critical hit made a hit is Blocked as one
 *   wire(K, cfg)                 the follow-ups the guardian's plugin calls: `cfg.afterIntercept`, `cfg.afterBlock`
 *
 * `K` carries guardian.mjs's own helpers: `stateOf`, `raiseShield`, `shieldWorth`, `guardianReaction`, `isHampering`.
 */
import { addCondition, addEffect, has, removeCondition, valueOf } from "../../rules/conditions.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../../rules/degree.mjs";
import { DOMAINS } from "../../rules/modifiers.mjs";
import { checkAction, strike, stride, traitsOf } from "../../engine/actions.mjs";
import { flanks, pushAway } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, reachOf } from "../../engine/state.mjs";
import { effectValue, pressureOn, scoreOf } from "../../policy/greedy.mjs";
import { martialPlugin } from "../fighter.mjs";
import { rollCheck } from "../paizo.mjs";
import { foeDC } from "../removal.mjs";
import { maneuversOf } from "../weapon-traits.mjs";

const single = (list) => list.map((t) => ({ targets: [t] }));
const shieldUp = (c) => c.effects.some((e) => e.shieldRaised);
const near = (fight, c, feet) => foesOf(fight, c).filter((f) => isUp(f) && distance(c, f) <= feet);

/** A Reposition: the creature moved up to `feet` to a square within the guardian's reach, where an ally flanks it if one does. */
function reposition(fight, owner, target, feet) {
    const from = { ...target.position };
    const taken = new Set(fight.combatants.filter((c) => c !== target && isUp(c)).map((c) => `${c.position.x},${c.position.y}`));
    const allies = alliesOf(fight, owner, false).filter((a) => isUp(a) && reachOf(a) > 0);
    const worth = () => allies.filter((a) => distance(a, target) <= reachOf(a) && flanks(owner, a, target)).length;
    let best = { at: from, n: worth() };
    for (let dx = -feet; dx <= feet; dx += 5) for (let dy = -feet; dy <= feet; dy += 5) {
        const at = { x: from.x + dx, y: from.y + dy };
        if (taken.has(`${at.x},${at.y}`)) continue;
        target.position = at;
        if (distance(owner, target) > 5 || distance(owner, target) < 5) continue;
        const n = worth();
        if (n > best.n) best = { at, n };
    }
    target.position = best.at;
    return best.n;
}

export function extraActions(K, cfg, main) {
    const f = cfg.feats;
    const out = [];
    const shove = () => cfg.shoveAction;

    if (f.has("belly-flop")) {
        // belly-flop.json (10th), 1 action: on a prone foe beside the guardian, which drops prone: a fist Strike; a hit pins it (immobilized) until the guardian stands or moves.
        out.push({
            id: "belly-flop", kind: "custom", cost: 1, traits: ["attack", "guardian"], feature: "belly-flop",
            candidates: (fight, owner) => (has(owner, "prone") ? [] : single(near(fight, owner, 5).filter((t) => has(t, "prone") && !has(t, "immobilized")))),
            score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: cfg.fist, targets: cand.targets }, state) + 0.6 * effectValue(fight, owner, cand.targets[0], { type: "condition", slug: "immobilized", duration: { turns: 1 } }) - 0.1 * pressureOn(fight, owner),
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                const r = strike(fight, owner, { action: { ...cfg.fist, feature: "belly-flop" }, targets: [t] });
                addCondition(owner, { slug: "prone" });
                if (!(r?.degree >= SUCCESS) || !isUp(t)) return;
                addCondition(t, { slug: "immobilized", source: owner.id, feature: "belly-flop" });
                K.stateOf(owner).pinned = t.id;
            },
        });
    }
    if (f.has("lock-down")) {
        // lock-down.json (6th), 1 action, in Hampering Stance: a Strike; a hit, and the enemy moves nowhere out of reach to the next turn (read as immobilized).
        out.push({
            id: "lock-down", kind: "custom", cost: 1, traits: ["attack", "guardian"], feature: "lock-down",
            candidates: (fight, owner) => (K.isHampering(owner) ? single(near(fight, owner, main.reach ?? 5).filter((t) => !has(t, "immobilized"))) : []),
            score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: { ...main, onHit: [{ type: "condition", slug: "immobilized", duration: { turns: 1 } }] }, targets: cand.targets }, state),
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                const r = strike(fight, owner, { action: { ...main, feature: "lock-down" }, targets: [t] });
                if (r?.degree >= SUCCESS && isUp(t)) addCondition(t, { slug: "immobilized", source: owner.id, feature: "lock-down", expiry: { of: owner.id, phase: "start", turns: 1 } });
            },
        });
    }
    if (f.has("scattering-charge")) {
        // scattering-charge.json (12th), 3 actions: a Stride, then a Shove at up to three creatures in reach, the penalty after them all.
        const packs = (fight, owner) => near(fight, owner, (owner.spec.speed ?? 25) + 5).map((t) => [t, ...foesOf(fight, owner).filter((x) => x !== t && isUp(x) && distance(x, t) <= 5)].slice(0, 3)).filter((p) => p.length >= 2);
        out.push({
            id: "scattering-charge", kind: "custom", cost: 3, traits: ["attack", "guardian", "move"], feature: "scattering-charge", attacksCounted: 3,
            candidates: (fight, owner) => (has(owner, "immobilized") || has(owner, "grabbed") ? [] : packs(fight, owner).map((targets) => ({ targets }))),
            score: (fight, owner, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, owner, { action: shove(), targets: [t] }, state), 0),
            run: (fight, owner, choice) => {
                stride(fight, owner, choice.targets[0], 5);
                const made = owner.attacksMade;
                let n = 0;
                for (const t of near(fight, owner, 5).slice(0, 3)) {
                    if (!isUp(owner)) break;
                    owner.attacksMade = made;
                    checkAction(fight, owner, { action: { ...shove(), feature: "scattering-charge" }, targets: [t] });
                    n++;
                }
                owner.attacksMade = made + n;
            },
        });
    }
    if (f.has("blanket-defense") && cfg.shield) {
        // blanket-defense.json (14th), 3 actions: the shield raised; to the next turn each ally that ends its turn beside the guardian has its bonus too, and may be Shield Blocked for.
        const beside = (fight, owner) => alliesOf(fight, owner, false).filter((a) => isUp(a) && distance(a, owner) <= 10);
        out.push({
            id: "blanket-defense", kind: "custom", cost: 3, traits: ["guardian"], feature: "blanket-defense",
            candidates: (fight, owner) => (!shieldUp(owner) && beside(fight, owner).length ? [{ targets: [] }] : []),
            score: (fight, owner) => K.shieldWorth(fight, owner, cfg) * (1 + 0.6 * beside(fight, owner).length),
            run: (fight, owner) => { K.raiseShield(owner, cfg); K.stateOf(owner).blanket = true; },
        });
    }
    if (f.has("shielded-attrition") && cfg.shield) {
        // shielded-attrition.json (4th), 1 action: the shield raised and half a Stride; the enemies that could have reacted to it cannot react to the allies' movement to the next turn.
        const wary = (fight, owner) => near(fight, owner, 30).filter((x) => !x.reactionUsed && (x.spec.reactions ?? []).includes("reactive-strike"));
        out.push({
            id: "shielded-attrition", kind: "custom", cost: 1, traits: ["guardian", "move"], feature: "shielded-attrition",
            candidates: (fight, owner) => (!shieldUp(owner) && foesOf(fight, owner).some(isUp) ? [{ targets: [] }] : []),
            score: (fight, owner) => K.shieldWorth(fight, owner, cfg) + (wary(fight, owner).length ? 0.1 * wary(fight, owner).reduce((s, x) => s + Math.max(0, ...x.spec.actions.filter((a) => a.kind === "strike").map((a) => scoreOf(fight, x, { action: a, targets: [owner] }, { attacksMade: 0, actionsLeft: 1 }))), 0) : 0),
            run: (fight, owner) => {
                K.raiseShield(owner, cfg);
                const t = near(fight, owner, 1000).sort((a, b) => distance(owner, a) - distance(owner, b))[0];
                const before = wary(fight, owner).filter((x) => distance(x, owner) <= reachOf(x));
                if (t && distance(owner, t) > (main.reach ?? 5)) stride(fight, owner, t, main.reach ?? 5, Math.floor((owner.spec.speed ?? 25) / 10) * 5);
                K.stateOf(owner).attrited = new Set([...before, ...wary(fight, owner).filter((x) => distance(x, owner) <= reachOf(x))].map((x) => x.id));
            },
        });
    }
    return out;
}

/** The follow-ups of an Intercept and of a Shield Block. */
export function wire(K, cfg) {
    const f = cfg.feats;
    const disarm = { ...maneuversOf({ traits: ["disarm"], reach: 5 }, cfg.armorPotency)[0], id: "disarming-intercept", feature: "disarming-intercept", traits: [] };
    cfg.afterIntercept = (fight, owner, attacker, ally, action) => {
        // get-behind-me.json (10th): the ally moved up to 10 feet, away from the attack and within reach.
        if (f.has("get-behind-me") && isUp(ally)) {
            const was = { ...ally.position };
            pushAway(fight, ally, attacker, 10);
            if (distance(ally, owner) > 5) { ally.position = { ...was }; pushAway(fight, ally, attacker, 5); }
            if (distance(ally, owner) > 5) ally.position = was;
        }
        // disarming-intercept.json (6th), free: a Disarm at the weapon caught, the armor's potency its item bonus.
        if (f.has("disarming-intercept") && action?.kind === "strike" && !isRanged(action) && !traitsOf(action).has("unarmed") && isUp(attacker) && distance(owner, attacker) <= 5) checkAction(fight, owner, { action: disarm, targets: [attacker] });
    };
    cfg.afterBlock = (fight, owner, attacker) => {
        // repositioning-block.json (8th), free: a Reposition of the creature whose attack was Blocked.
        if (!f.has("repositioning-block") || !isUp(attacker) || distance(owner, attacker) > 5) return;
        const item = cfg.level >= 16 ? 3 : cfg.level >= 10 ? 2 : cfg.level >= 4 ? 1 : 0;
        const r = rollCheck(fight, owner, { base: cfg.athletics + item, domains: DOMAINS.skill("athletics"), target: attacker, dcBase: 10 + attacker.spec.saves.fortitude, dcDomains: DOMAINS.saveDC("fortitude") });
        const wide = f.has("right-where-you-want-them") ? 5 : 0;
        if (r.degree >= SUCCESS) reposition(fight, owner, attacker, (r.degree === CRITICAL_SUCCESS ? 10 : 5) + wide);
    };
}

export function extraPlugins(K, cfg) {
    const f = cfg.feats;
    const out = [];
    // reactive-shield.json (1st), a reaction: the shield raised as a melee Strike hits, its AC told against that Strike.
    if (f.has("reactive-shield") && cfg.shield) {
        out.push(martialPlugin({ acReactions: [{ id: "reactive-shield", bonus: cfg.shieldAC, when: (fight, owner, attacker, target, x) => target === owner && !x.ranged && !shieldUp(owner), after: (fight, owner) => K.raiseShield(owner, cfg) }] }));
    }
    const drop = (c, ...slugs) => { c.effects = c.effects.filter((e) => !slugs.includes(e.slug)); };
    const unpin = (fight, owner) => {
        const m = K.stateOf(owner);
        const t = m.pinned && fight.byId.get(m.pinned);
        m.pinned = null;
        if (t?.conditions.get("immobilized")?.feature === "belly-flop") removeCondition(t, "immobilized");
    };
    out.push({
        id: "guardian-extras",
        on: {
            turnStart: ({ fight, owner, actor }) => {
                const m = K.stateOf(owner);
                if (actor === owner) {
                    m.blanket = false;
                    m.attrited = null;
                    // never.json (16th): confused, a new save at +4 before it turns on an ally: passed, the turn is its own.
                    const c = f.has("never") && owner.conditions.get("confused");
                    if (c) {
                        const source = fight.byId.get(c.source);
                        const r = rollCheck(fight, owner, { base: owner.spec.saves.will, domains: DOMAINS.save("will"), dcBase: foeDC(source), rollExtra: [{ slug: "never", value: 4, type: "circumstance", source: owner.id, domains: [] }] });
                        if (r.degree >= SUCCESS) removeCondition(owner, "confused");
                    }
                } else if (actor.side !== owner.side) {
                    // not-so-fast.json (4th), a reaction in Hampering Stance: a melee Strike at a creature leaving a square within reach.
                    drop(owner, "not-so-fast");
                    if (f.has("not-so-fast") && K.isHampering(owner) && isUp(owner)) addEffect(owner, { slug: "not-so-fast", feature: "not-so-fast", strikesMoving: actor.id, modifiers: [] }, owner.id);
                }
            },
            turnEnd: ({ owner, actor }) => {
                const m = K.stateOf(owner);
                if (actor !== owner && actor.side === owner.side && m.blanket && shieldUp(owner) && isUp(owner) && isUp(actor) && distance(actor, owner) <= 5) {
                    addEffect(actor, { slug: "blanket-defense", feature: "blanket-defense", modifiers: [{ domains: ["ac"], value: cfg.shieldAC, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                }
                if (actor.side !== owner.side) m.lashed = null;
            },
            reacting: ({ owner, actor, target, reaction }) => {
                const m = K.stateOf(owner);
                if (actor === owner && reaction.trigger === "move" && f.has("not-so-fast") && K.isHampering(owner)) m.lashed = target.id;
                // Shielded Attrition: no reaction at an ally that moves; it keeps it.
                if (target !== owner && target.side === owner.side && reaction.trigger === "move" && m.attrited?.has(actor.id)) {
                    reaction.cancelled = true;
                    actor.reactionUsed = false;
                }
            },
            strike: ({ owner, actor, target, degree }) => {
                const m = K.stateOf(owner);
                if (actor !== owner || m.lashed !== target.id) return;
                m.lashed = null;
                // A critical hit stops the movement it answered.
                if (degree === CRITICAL_SUCCESS && isUp(target)) addCondition(target, { slug: "immobilized", source: owner.id, feature: "not-so-fast", expiry: { of: target.id, phase: "end", turns: 1 } });
            },
            // perfect-protection.json (18th): a critical hit is a hit on a DC 14 flat check.
            rollRolled: ({ fight, owner, actor, target, kind, rolled, degreeAt }) => {
                if (!f.has("perfect-protection") || target !== owner || kind !== "strike" || actor.side === owner.side || degreeAt(rolled.die) !== CRITICAL_SUCCESS || fight.rng.die(20) < 14) return;
                for (let die = rolled.die; die > 0; die--) if (degreeAt(die) === SUCCESS) { rolled.die = die; return; }
            },
            actionStart: ({ owner, actor, action, choice }) => {
                if (actor.side === owner.side) return;
                K.stateOf(owner).foeAction = action;
                if (!choice?.targets?.includes(owner)) return;
                const traits = traitsOf(action);
                const mods = [];
                // sure-footed.json (10th): no penalty to AC from clumsy.
                if (f.has("sure-footed") && valueOf(owner, "clumsy")) mods.push({ domains: ["ac"], value: valueOf(owner, "clumsy"), type: "untyped" });
                // shield-your-eyes.json (2nd): the shield raised, +2 circumstance to all defenses against light and visual effects.
                if (f.has("shield-your-eyes") && shieldUp(owner) && (traits.has("visual") || traits.has("light"))) mods.push({ domains: ["saving-throw"], value: 2, type: "circumstance" });
                if (mods.length) addEffect(owner, { slug: "guardian-transient", feature: mods.some((m) => m.domains.includes("ac")) ? "sure-footed" : "shield-your-eyes", modifiers: mods }, owner.id);
            },
            actionEnd: ({ fight, owner, actor, action }) => {
                if (actor === owner) {
                    const m = K.stateOf(owner);
                    if (m.pinned && action.id !== "belly-flop" && (!has(owner, "prone") || traitsOf(action).has("move"))) unpin(fight, owner);
                    return;
                }
                drop(owner, "guardian-transient");
                if (actor.side !== owner.side) Object.assign(K.stateOf(owner), { foeAction: null, reflexBlocked: null });
            },
            downed: ({ fight, owner, target }) => { if (target === owner) unpin(fight, owner); },
            beforeDamage: ({ fight, owner, actor, target, hit, physical }) => {
                if (!actor || actor.side === owner.side || !isUp(owner) || hit.amount <= 0) return;
                const m = K.stateOf(owner);
                if (target === owner || target.side !== owner.side || !cfg.shield || !shieldUp(owner) || distance(owner, target) > 5) return;
                // improved-reflexive-shield.json (16th): the Block made against a Reflex save's damage covers the allies beside the guardian too.
                if (f.has("improved-reflexive-shield") && m.foeAction && m.reflexBlocked === m.foeAction) {
                    const spared = Math.min(cfg.hardness, hit.amount);
                    hit.amount -= spared;
                    fight.telemetry.add(owner.seat, "mitigated", spared, "improved-reflexive-shield");
                    return;
                }
                // Blanket Defense: a Shield Block for an ally beside the guardian.
                if (m.blanket && physical && K.guardianReaction(owner)) {
                    const spared = Math.min(cfg.hardness, hit.amount);
                    hit.amount -= spared;
                    fight.telemetry.add(owner.seat, "mitigated", spared, "blanket-defense");
                }
            },
        },
    });
    return out;
}
