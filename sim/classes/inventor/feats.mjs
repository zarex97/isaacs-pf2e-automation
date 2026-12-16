/**
 * The Inventor's feats beside Overdrive, Explode and its area bolts: the unstable functions, the reactions, the construct's
 * and the armor's activities. Each names the pf2e file it is read from (`packs/pf2e/feats/class/inventor/`).
 *
 *   featActions(cfg, W)   the actions; `W(actor)` is the innovation in its present form (Dual-Form Weapon)
 *   featPlugin(cfg, W)    the reactions and what rides on a Strike or an Overdrive
 */
import { addEffect, has, modifiersOn, removeCondition } from "../../rules/conditions.mjs";
import { counteracts } from "../../rules/counteract.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../../rules/degree.mjs";
import { rollFormula } from "../../rules/dice.mjs";
import { DOMAINS, stack, touching } from "../../rules/modifiers.mjs";
import { checkAction, dealDamage, heal, saveAction, strike, traitsOf } from "../../engine/actions.mjs";
import { checkOdds, saveEV } from "../../engine/ev.mjs";
import { moveToward } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, isUp } from "../../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { checkOddsOf, rollCheck } from "../paizo.mjs";
import { maneuversOf } from "../weapon-traits.mjs";
import { constructOf, instability, levelDC, stableAfter, stateOf, unstableCheck } from "./core.mjs";

const moreDice = (action, n) => ({ ...action, damage: action.damage.replace(/^(\d+)d(\d+)/, (all, d, f) => `${Number(d) + n}d${f}`) });
const single = (list) => list.map((f) => ({ targets: [f] }));
const reachOf = (w) => (w.range ? w.range : w.reach ?? 5);
const within = (fight, actor, w) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= reachOf(w));

/**
 * megaton-strike.json's unstable function: one more die than the plain one; gigaton-strike.json (8th): on a hit, Fortitude
 * against the class DC or pushed 5 feet on a success, 10 on a failure, 20 on a critical failure. `owner(actor)` is the
 * inventor, for a construct that makes it.
 */
export function unstableMegaton(cfg, W, owner = (fight, actor) => actor) {
    const n = (cfg.level >= 18 ? 3 : cfg.level >= 10 ? 2 : 1) + 1;
    const big = (actor) => ({ ...moreDice(W(actor), n), feature: "megaton-strike" });
    const shove = { id: "gigaton-strike", feature: "gigaton-strike", kind: "save", dc: "class", save: "fortitude", effects: { success: [{ type: "push", feet: 5 }], failure: [{ type: "push", feet: 10 }], criticalFailure: [{ type: "push", feet: 20 }] } };
    return {
        id: "megaton-strike-unstable", name: "Megaton Strike (unstable)", kind: "custom", cost: 2, traits: ["attack", "inventor", "unstable"], feature: "megaton-strike",
        candidates: (fight, actor) => (stateOf(owner(fight, actor)).stable ? single(within(fight, actor, W(actor))) : []),
        score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: big(actor), targets: cand.targets }, state) - instability(cfg) + (cfg.feats.has("gigaton-strike") ? 0.3 * effectValue(fight, actor, cand.targets[0], { type: "push", feet: 10 }) : 0),
        run: (fight, actor, choice) => {
            const r = strike(fight, actor, { action: big(actor), targets: choice.targets });
            const t = choice.targets[0];
            const who = owner(fight, actor);
            if (cfg.feats.has("gigaton-strike") && r?.degree >= SUCCESS && isUp(t)) saveAction(fight, who, { action: shove, targets: [t] });
            unstableCheck(fight, who, cfg);
        },
    };
}

export function featActions(cfg, W) {
    const out = [];
    const took = (s) => cfg.feats.has(s);
    const { level } = cfg;
    if (took("explosive-leap")) {
        // explosive-leap.json (1st, 1 action, unstable): a jump of up to 30 feet over whatever lies between.
        out.push({
            id: "explosive-leap", kind: "custom", cost: 1, traits: ["fire", "inventor", "move", "unstable"], feature: "explosive-leap",
            candidates: (fight, actor) => {
                const near = foesOf(fight, actor).filter(isUp).sort((a, b) => distance(actor, a) - distance(actor, b))[0];
                if (!near || !stateOf(actor).stable || has(actor, "grabbed") || has(actor, "immobilized") || has(actor, "restrained")) return [];
                const d = distance(actor, near) - reachOf(W(actor));
                return d > (actor.spec.speed ?? 25) && d <= 30 ? [{ targets: [near] }] : [];
            },
            score: (fight, actor, cand, state) => (state.actionsLeft >= 2 ? 0.8 * scoreOf(fight, actor, { action: W(actor), targets: cand.targets }, state) : 0.1) - instability(cfg) / 2,
            run: (fight, actor, choice) => {
                moveToward(fight, actor, choice.targets[0], 30, Math.min(5, reachOf(W(actor))));
                unstableCheck(fight, actor, cfg);
            },
        });
    }
    if (took("haphazard-repair")) {
        // haphazard-repair.json (1st, 1 action, unstable): Repair the construct beside you: 5 Hit Points and 5 more a Crafting rank, 10 and 10 on a critical success.
        const back = [0, 0, 5 + 5 * cfg.craftRank, 10 + 10 * cfg.craftRank];
        out.push({
            id: "haphazard-repair", kind: "custom", cost: 1, traits: ["inventor", "unstable", "manipulate"], feature: "haphazard-repair",
            candidates: (fight, actor) => { const c = constructOf(fight, actor); return c && isUp(c) && stateOf(actor).stable && c.hp < c.maxHp && distance(actor, c) <= 5 ? [{ targets: [c] }] : []; },
            score: (fight, actor, cand) => {
                const p = checkOddsOf(actor, { base: cfg.crafting, domains: DOMAINS.skill("crafting"), dcBase: levelDC(level) });
                return 0.6 * Math.min(cand.targets[0].maxHp - cand.targets[0].hp, p[2] * back[2] + p[3] * back[3]) - instability(cfg);
            },
            run: (fight, actor, choice) => {
                const r = rollCheck(fight, actor, { base: cfg.crafting, domains: DOMAINS.skill("crafting"), dcBase: levelDC(level) });
                if (back[r.degree]) heal(fight, actor, choice.targets[0], back[r.degree], "haphazard-repair");
                else if (r.degree === 0) dealDamage(fight, { actor: null, target: choice.targets[0], byType: new Map([["untyped", rollFormula("2d6", fight.rng)]]) });
                unstableCheck(fight, actor, cfg);
            },
        });
    }
    if (took("oil-fire") && cfg.innovation === "armor") {
        // oil-fire.json (2nd, 1 action, unstable, the armor's gauntlets): a grabbed foe, Reflex against the class DC, burns; a success ends the grab. The Grapple it needs comes with it.
        const oil = { id: "oil-fire", kind: "save", dc: "class", save: "reflex", feature: "oil-fire", effects: {
            criticalSuccess: [{ type: "remove", slug: "grabbed" }, { type: "remove", slug: "restrained" }], success: [{ type: "remove", slug: "grabbed" }, { type: "remove", slug: "restrained" }, { type: "persistent", formula: "1", damageType: "fire" }],
            failure: [{ type: "persistent", formula: String(Math.floor(level / 2)), damageType: "fire" }], criticalFailure: [{ type: "persistent", formula: String(level), damageType: "fire" }] } };
        out.push(...maneuversOf({ traits: ["grapple"] }));
        out.push({
            id: "oil-fire", kind: "custom", cost: 1, traits: ["fire", "inventor", "manipulate", "unstable"], feature: "oil-fire",
            candidates: (fight, actor) => (stateOf(actor).stable ? single(foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 5 && ["grabbed", "restrained"].some((s) => f.conditions.get(s)?.source === actor.id))) : []),
            score: (fight, actor, cand) => {
                const { p } = saveEV(fight, actor, oil, cand.targets[0]);
                const burn = (n) => effectValue(fight, actor, cand.targets[0], { type: "persistent", formula: String(n), damageType: "fire" });
                return p[1] * burn(Math.floor(level / 2)) + p[0] * burn(level) - instability(cfg);
            },
            run: (fight, actor, choice) => {
                saveAction(fight, actor, { action: oil, targets: choice.targets });
                unstableCheck(fight, actor, cfg);
            },
        });
    }
    if (took("duo-dragon-kick") && cfg.construct) {
        // duo-dragon-kick.json (4th, 2 actions): the construct beside you is Commanded; both Leap the same way and make an unarmed Strike. Unstable: 10 feet farther.
        const fist = cfg.fist;
        const leap = 15;
        out.push({
            id: "duo-dragon-kick", kind: "custom", cost: 2, traits: ["attack", "inventor"], feature: "duo-dragon-kick",
            candidates: (fight, actor) => {
                const c = constructOf(fight, actor);
                if (!c || !isUp(c) || distance(actor, c) > 5 || actor.memory.commandedRound === fight.round) return [];
                const far = leap + 5 + (stateOf(actor).stable ? 10 : 0);
                return single(foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= far && distance(c, f) <= far));
            },
            score: (fight, actor, cand, state) => {
                const c = constructOf(fight, actor);
                const t = cand.targets[0];
                const unstable = Math.max(distance(actor, t), distance(c, t)) > leap + 5;
                return scoreOf(fight, actor, { action: fist, targets: [t] }, state) + scoreOf(fight, c, { action: c.spec.actions[0], targets: [t] }, { ...state, attacksMade: 0 }) - (unstable ? instability(cfg) : 0);
            },
            run: (fight, actor, choice) => {
                const c = constructOf(fight, actor);
                const t = choice.targets[0];
                const unstable = Math.max(distance(actor, t), distance(c, t)) > leap + 5;
                actor.memory.commandedRound = fight.round;
                for (const [who, what] of [[actor, fist], [c, c.spec.actions[0]]]) {
                    if (!isUp(t) || !isUp(who)) continue;
                    if (distance(who, t) > 5) moveToward(fight, who, t, leap + (unstable ? 10 : 0), 5);
                    if (distance(who, t) <= 5 && isUp(who)) strike(fight, who, { action: { ...what, feature: "duo-dragon-kick" }, targets: [t] }, who === c ? { attacksMade: 0 } : {});
                }
                if (unstable) unstableCheck(fight, actor, cfg);
            },
        });
    }
    if (took("helpful-tinkering") && level >= 9) {
        // helpful-tinkering.json (10th, 1 action, once every 10 minutes): Crafting against a high DC for the level; an ally in reach has the offensive boost on its Strikes for a minute.
        const dc = levelDC(level) + 2;
        out.push({
            id: "helpful-tinkering", kind: "custom", cost: 1, traits: ["inventor", "manipulate"], feature: "helpful-tinkering",
            candidates: (fight, actor) => (stateOf(actor).tinkered ? [] : alliesOf(fight, actor, false).filter((a) => isUp(a) && !a.spec.companionOf && distance(actor, a) <= 5 && a.spec.actions.some((x) => x.kind === "strike" && !x.spell)).map((a) => ({ targets: [a] }))),
            score: (fight, actor, cand) => {
                const p = checkOddsOf(actor, { base: cfg.crafting, domains: DOMAINS.skill("crafting"), dcBase: dc });
                return (p[2] + p[3]) * 3.5 * 0.6 * 5 - p[0] * 3.5;
            },
            run: (fight, actor, choice) => {
                stateOf(actor).tinkered = true;
                const r = rollCheck(fight, actor, { base: cfg.crafting, domains: DOMAINS.skill("crafting"), dcBase: dc });
                if (r.degree >= SUCCESS) addEffect(choice.targets[0], { slug: "helpful-tinkering", feature: "helpful-tinkering", extraDamage: [{ damage: "1d6", type: cfg.boost.type }] }, actor.id);
                else if (r.degree === 0) dealDamage(fight, { actor: null, target: choice.targets[0], byType: new Map([[cfg.boost.type, rollFormula("1d6", fight.rng)]]) });
            },
        });
    }
    if (took("explosive-maneuver") && cfg.innovation === "weapon") {
        // explosive-maneuver.json (14th, 1 action): right after a hit with the innovation, a maneuver its traits allow at that Strike's multiple attack penalty.
        const moves = (actor) => maneuversOf(W(actor), cfg.itemBonus).filter((m) => m.id !== "disarm");
        const worth = (fight, actor, m, t, made) => {
            const p = checkOdds(fight, actor, m, t, { attacksMade: made });
            return ["criticalFailure", "failure", "success", "criticalSuccess"].reduce((s, d, i) => s + p[i] * (m.effects[d] ?? []).reduce((v, e) => v + (e.self ? 0 : effectValue(fight, actor, t, e)), 0), 0);
        };
        out.push({
            id: "explosive-maneuver", kind: "custom", cost: 1, traits: ["attack", "inventor"], feature: "explosive-maneuver",
            candidates: (fight, actor) => { const h = stateOf(actor).hit; return h && isUp(h.target) && distance(actor, h.target) <= reachOf(W(actor)) && moves(actor).length ? [{ targets: [h.target] }] : []; },
            score: (fight, actor, cand) => { const h = stateOf(actor).hit; return h ? Math.max(...moves(actor).map((m) => worth(fight, actor, m, cand.targets[0], h.made))) : 0; },
            run: (fight, actor, choice) => {
                const h = stateOf(actor).hit;
                const t = choice.targets[0];
                const best = moves(actor).sort((a, b) => worth(fight, actor, b, t, h.made) - worth(fight, actor, a, t, h.made))[0];
                const now = actor.attacksMade;
                actor.attacksMade = h.made;
                checkAction(fight, actor, { action: { ...best, feature: "explosive-maneuver" }, targets: [t] });
                actor.attacksMade = now + 1;
            },
        });
    }
    if (took("boost-modulation") && cfg.innovation === "weapon") {
        // boost-modulation.json (12th): two more boosts, the one in force changed with an Interact.
        out.push({
            id: "boost-modulation", kind: "custom", cost: 1, traits: ["inventor", "manipulate"], feature: "boost-modulation",
            candidates: (fight, actor) => within(fight, actor, W(actor)).slice(0, 1).flatMap((f) => ["fire", "cold", "electricity"].filter((t) => t !== cfg.boost.type).map((t) => ({ targets: [f], boost: t }))),
            score: (fight, actor, cand, state) => {
                const at = (type) => { const was = cfg.boost.type; cfg.boost.type = type; const v = scoreOf(fight, actor, { action: W(actor), targets: cand.targets }, state); cfg.boost.type = was; return v; };
                return (at(cand.boost) - at(cfg.boost.type)) * (state.actionsLeft >= 2 ? 3 : 2) - 0.5 * at(cfg.boost.type);
            },
            run: (fight, actor, choice) => { cfg.boost.type = choice.boost; },
        });
    }
    if (took("dual-form-weapon") && cfg.forms > 1) {
        // dual-form-weapon.json (4th): the second configuration, two Interacts away.
        out.push({
            id: "dual-form-weapon", kind: "custom", cost: 2, traits: ["inventor", "manipulate"], feature: "dual-form-weapon",
            candidates: (fight, actor) => within(fight, actor, { reach: 10 }).slice(0, 1).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => {
                const m = stateOf(actor);
                const at = (form) => { const was = m.form; m.form = form; const v = scoreOf(fight, actor, { action: W(actor), targets: cand.targets }, state); m.form = was; return v; };
                return 3 * (at(1 - m.form) - at(m.form)) - 2 * at(m.form);
            },
            run: (fight, actor) => { stateOf(actor).form = 1 - stateOf(actor).form; },
        });
    }
    return out;
}

export function featPlugin(cfg, W) {
    const took = (s) => cfg.feats.has(s);
    const physical = { bludgeoning: 2, piercing: 2, slashing: 2 };
    return {
        id: "inventor-feats",
        on: {
            encounterStart: ({ fight, owner }) => {
                if (cfg.boost) cfg.boost.type = "fire";
                // The form carried into the fight: whichever hits these foes harder.
                if (took("dual-form-weapon") && cfg.forms > 1) {
                    const m = stateOf(owner);
                    const worth = (form) => { m.form = form; return foesOf(fight, owner).reduce((s, f) => s + scoreOf(fight, owner, { action: W(owner), targets: [f] }, owner), 0); };
                    const [a, b] = [worth(0), worth(1)];
                    m.form = b > a ? 1 : 0;
                }
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const m = stateOf(owner);
                if (actor === owner) {
                    if (action.id !== "explosive-maneuver") m.hit = null;
                    return;
                }
                if (actor.side === owner.side || !isUp(owner) || owner.reactionUsed || choice?.countered) return;
                const traits = traitsOf(action);
                // distracting-explosion.json (10th, reaction): a Strike at whoever concentrates in reach, outside the penalty; unstable, a hit disrupts the action. The construct makes it when it is the innovation.
                if (took("distracting-explosion") && traits.has("concentrate")) {
                    const who = cfg.innovation === "construct" ? constructOf(fight, owner) : owner;
                    const w = who === owner ? W(owner) : who?.spec.actions[0];
                    if (who && isUp(who) && w && !w.range && distance(who, actor) <= (w.reach ?? 5)) {
                        owner.reactionUsed = true;
                        const r = strike(fight, who, { action: { ...w, feature: "distracting-explosion" }, targets: [actor] }, { attacksMade: 0, reaction: true });
                        if (m.stable) {
                            if (r?.degree >= SUCCESS && choice) choice.countered = true;
                            unstableCheck(fight, owner, cfg);
                        }
                        return;
                    }
                }
                // you-failed-to-account-for-this.json (16th, reaction): the attack is made against the Crafting DC in place of AC, whatever lowers AC.
                if (took("you-failed-to-account-for-this") && choice?.targets?.includes(owner) && (action.kind === "strike" || traits.has("attack"))) {
                    const ac = owner.spec.ac + stack(touching(modifiersOn(owner), DOMAINS.ac)).total;
                    const gain = 10 + cfg.crafting - ac;
                    if (gain <= 0) return;
                    owner.reactionUsed = true;
                    addEffect(owner, { slug: "you-failed-to-account-for-this", feature: "you-failed-to-account-for-this", modifiers: [{ domains: ["ac"], value: gain, type: "untyped" }] }, owner.id);
                }
            },
            actionEnd: ({ fight, owner, actor }) => {
                if (actor === owner) return;
                owner.effects = owner.effects.filter((e) => e.slug !== "you-failed-to-account-for-this");
                // The shell's chains, once the blow that opened it has landed.
                if (owner.memory.shellOpened && isUp(owner)) {
                    owner.memory.shellOpened = false;
                    const chains = { id: "geobukseon-retaliation", feature: "geobukseon-retaliation", kind: "save", dc: "class", save: "reflex", basic: true, damage: "3d4", type: "piercing", effects: { failure: [{ type: "persistent", formula: "2", damageType: "fire" }], criticalFailure: [{ type: "persistent", formula: "4", damageType: "fire" }] } };
                    saveAction(fight, owner, { action: chains, targets: fight.combatants.filter((x) => x !== owner && isUp(x) && distance(owner, x) <= 5) });
                }
            },
            strike: ({ owner, actor, target, action, degree }) => {
                if (actor === owner && !action.spell) stateOf(owner).hit = degree >= SUCCESS ? { target, made: Math.max(0, owner.attacksMade - (action.attacksCounted ?? 1)) } : null;
            },
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                // geobukseon-retaliation.json (10th, reaction, unstable, armor): +4 circumstance to AC and resistance 2 to physical damage to the end of the next turn, and chains: 3d4 piercing, 2 persistent fire, basic Reflex, to all within 5 feet.
                const m = stateOf(owner);
                if (!took("geobukseon-retaliation") || cfg.innovation !== "armor" || target !== owner || !actor || actor.side === owner.side || owner.reactionUsed || !m.stable || hit.amount < cfg.level / 2) return;
                if (distance(actor, owner) > 5) return;
                owner.reactionUsed = true;
                addEffect(owner, { slug: "geobukseon-retaliation", feature: "geobukseon-retaliation", resistances: physical, modifiers: [{ domains: ["ac"], value: 4, type: "circumstance" }], expiry: { of: owner.id, phase: "end", turns: 1 } }, owner.id);
                const p = Math.min(hit.amount, 2);
                hit.amount -= p;
                owner.memory.shellOpened = true;
                unstableCheck(fight, owner, cfg);
            },
            effectApplied: ({ fight, owner, actor, target, effect }) => {
                const m = stateOf(owner);
                // no-no-i-created-you.json (1st, reaction, once a minute): Crafting to counteract what confuses or controls the construct, at half the level rounded up.
                if (took("no-no-i-created-you") && target === constructOf(fight, owner) && ["confused", "controlled"].includes(effect.slug) && !owner.reactionUsed && !m.rescued && actor) {
                    owner.reactionUsed = true;
                    m.rescued = true;
                    const dc = actor.spec.spellDC ?? actor.spec.classDC ?? levelDC(actor.level ?? cfg.level);
                    const r = rollCheck(fight, owner, { base: cfg.crafting, domains: DOMAINS.skill("crafting"), dcBase: dc });
                    if (counteracts(r.degree, Math.ceil(cfg.level / 2), Math.ceil((actor.level ?? cfg.level) / 2))) removeCondition(target, effect.slug);
                }
                // visual-fidelity.json (6th): what would blind its holder must first counteract the devices, against the class DC.
                if (took("visual-fidelity") && target === owner && effect.slug === "blinded" && actor) {
                    const mod = (actor.spec.spellDC ?? actor.spec.classDC ?? levelDC(actor.level ?? cfg.level)) - 10;
                    const r = rollCheck(fight, actor, { base: mod, domains: [], dcBase: cfg.classDC });
                    if (!counteracts(r.degree, Math.ceil((actor.level ?? cfg.level) / 2), Math.ceil(cfg.level / 2))) removeCondition(owner, "blinded");
                }
            },
        },
    };
}

/** ubiquitous-overdrive.json (20th): up to six allies within 30 feet share the Overdrive, without what its ranks add. */
export function shareOverdrive(fight, actor, cfg, degree) {
    if (!cfg.feats.has("ubiquitous-overdrive")) return;
    const value = degree === CRITICAL_SUCCESS ? cfg.int : degree === SUCCESS ? Math.floor(cfg.int / 2) : 0;
    const friends = alliesOf(fight, actor, false).filter((a) => isUp(a) && !a.spec.companionOf && distance(actor, a) <= 30).slice(0, 6);
    for (const a of friends) {
        a.effects = a.effects.filter((e) => e.slug !== "ubiquitous-overdrive");
        if (value) addEffect(a, { slug: "ubiquitous-overdrive", feature: "ubiquitous-overdrive", modifiers: [{ domains: ["strike-damage"], value, type: "untyped" }] }, actor.id);
    }
}

/** multisensory-mask.json (15th, subterfuge suit): concealed until a hostile action, the mask restored with an action. */
export function maskParts() {
    const don = (c) => addEffect(c, { slug: "multisensory-mask", feature: "multisensory-mask", concealed: true }, c.id);
    const worn = (c) => c.effects.some((e) => e.slug === "multisensory-mask");
    return {
        action: {
            id: "multisensory-mask", kind: "custom", cost: 1, traits: ["inventor", "manipulate"], feature: "multisensory-mask",
            candidates: (fight, actor) => (worn(actor) ? [] : [{ targets: [] }]),
            // Worth it only as the turn's last action: the next attack takes it off again.
            score: (fight, actor, cand, state) => (state.actionsLeft === 1 ? 0.2 * foesOf(fight, actor).filter((f) => distance(actor, f) <= 30).reduce((s, f) => s + threatPerAction(fight, f), 0) : 0),
            run: (fight, actor) => don(actor),
        },
        plugin: {
            id: "multisensory-mask",
            on: {
                encounterStart: ({ owner }) => don(owner),
                actionEnd: ({ owner, actor, action }) => {
                    if (actor === owner && (action.kind === "strike" || action.kind === "save" || action.kind === "check" || traitsOf(action).has("attack") || action.id === "explode")) owner.effects = owner.effects.filter((e) => e.slug !== "multisensory-mask");
                },
            },
        },
    };
}
export { moreDice, stableAfter };
