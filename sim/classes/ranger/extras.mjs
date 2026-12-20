/**
 * The Ranger's feats beside the hunt itself: warden spells, the crossbow's reloads, the haft, hiding, and what it shares
 * with its allies. Read from `packs/pf2e/feats/class/ranger/**` and `spells/focus/**`.
 *
 *   extraActions(H, cfg)   their actions
 *   extraPlugin(H, cfg)    what answers or rides on something
 *   maximised(action)      an action whose damage dice all come up highest (Perfect Shot)
 *
 * `H` is the hunter's closure (ranger.mjs makeHunter) with `huntOf`, `isPrey` and `adjusted`; `cfg` the Build.
 */
import { addCondition, addEffect, concealmentDC, has as carries } from "../../rules/conditions.mjs";
import { DOMAINS } from "../../rules/modifiers.mjs";
import { parseFormula, rollFormula } from "../../rules/dice.mjs";
import { instancesOf } from "../../rules/damage.mjs";
import { areaTargets, heal, saveAction, strike as strikeAction, stride } from "../../engine/actions.mjs";
import { saveEV } from "../../engine/ev.mjs";
import { retreat } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, reachOf, withinReach } from "../../engine/state.mjs";
import { effectValue, pressureOn, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { companionOf } from "../../engine/companions.mjs";
import { hideAnywhere } from "../hide.mjs";
import { checkOddsOf, rollCheck } from "../paizo.mjs";

const single = (list) => list.map((t) => ({ targets: [t] }));
const PERCEPTION_DC = ["perception", "dc", "all"];
const most = (formula) => { const { dice, flat } = parseFormula(formula); return String(dice.reduce((s, d) => s + d.n * d.faces, 0) + flat); };
export const maximised = (a) => ({ ...a, damage: instancesOf(a.damage, a.type).map((i) => ({ ...i, formula: most(i.formula) })), extra: (a.extra ?? []).map((i) => ({ ...i, formula: most(i.formula) })) });

/** What lending the hunt and its edge to `ally` is worth over about two of its actions a round. */
function edgeWorth(fight, ally, cfg) {
    const t = threatPerAction(fight, ally);
    if (cfg.edge === "precision") return 4.5 * cfg.precisionDice * 0.8;
    if (cfg.edge === "flurry") return 0.12 * 2 * t;
    if (cfg.edge === "outwit") return 0.03 * pressureOn(fight, ally);
    return 0.05 * t;
}
const strikers = (fight, actor) => alliesOf(fight, actor, false).filter((a) => isUp(a) && !a.spec.companionOf && a.spec.actions.some((x) => x.kind === "strike" && !x.spell));
/** The ally the hunt is best lent to. */
export const bestPartner = (fight, actor, cfg) => strikers(fight, actor).sort((a, b) => edgeWorth(fight, b, cfg) - edgeWorth(fight, a, cfg))[0] ?? null;

export function extraActions(H, cfg) {
    const out = [];
    const { feats, weapon, rank } = cfg;
    const took = (s) => feats.has(s);
    const focus = { resource: { focus: 1 }, warden: true };
    const prey = (actor) => H.huntOf(actor).prey.filter(isUp);

    if (weapon.reload) {
        // equipment/arbalest.json: reload 1, an Interact.
        const reload = (o) => ({
            kind: "custom", cost: 1, traits: ["manipulate"],
            candidates: (fight, actor) => (H.huntOf(actor).loaded ? [] : [{ targets: [] }]),
            score: (fight, actor) => threatPerAction(fight, actor),
            run: (fight, actor) => { Object.assign(H.huntOf(actor), { loaded: true, reloadRound: fight.round }); },
            ...o,
        });
        const plain = reload({ id: "reload", feature: "reload" });
        out.push(plain);
        if (took("crossbow-ace")) {
            // crossbow-ace.json (1st, 1 action): Create a Diversion, then reload: those it fools lose sight of the ranger to the end of the turn, off-guard to its next shot.
            const dc = (f) => ({ base: cfg.skills.deception, domains: DOMAINS.skill("deception"), target: f, dcBase: 10 + (f.spec.perception ?? 0), dcDomains: PERCEPTION_DC });
            out.push(reload({
                id: "crossbow-ace", feature: "crossbow-ace", traits: ["manipulate", "mental"],
                score: (fight, actor, cand, state) => {
                    const t = prey(actor)[0] ?? foesOf(fight, actor).find(isUp);
                    if (!t) return plain.score(fight, actor);
                    const p = checkOddsOf(actor, dc(t));
                    return plain.score(fight, actor) + 0.01 + (state.actionsLeft >= 2 ? (p[2] + p[3]) * 0.2 * threatPerAction(fight, actor) : 0);
                },
                run: (fight, actor) => {
                    plain.run(fight, actor);
                    const from = new Set(foesOf(fight, actor).filter((f) => isUp(f) && !f.immuneTo.has(`diversion:${actor.id}`) && rollCheck(fight, actor, dc(f)).degree >= 2).map((f) => f.id));
                    // Each foe is harder to fool again: read as once.
                    for (const id of from) fight.byId.get(id)?.immuneTo.add(`diversion:${actor.id}`);
                    if (from.size) addEffect(actor, { slug: "hidden", hidden: true, from, feature: "crossbow-ace", expiry: { of: actor.id, phase: "end", turns: 1 } }, actor.id);
                },
            }));
        }
        if (took("running-reload")) {
            // running-reload.json (4th, 1 action): a Stride, then the reload; taken to get clear of a foe, or into range.
            out.push(reload({
                id: "running-reload", feature: "running-reload", traits: ["manipulate", "move"],
                score: (fight, actor) => plain.score(fight, actor) + 0.3 * foesOf(fight, actor).filter((f) => isUp(f) && reachOf(f) > 0 && withinReach(actor, f, reachOf(f))).reduce((s, f) => s + threatPerAction(fight, f), 0),
                run: (fight, actor) => {
                    const near = foesOf(fight, actor).filter(isUp).sort((a, b) => distance(actor, a) - distance(actor, b))[0];
                    const held = ["grabbed", "immobilized", "restrained"].some((s) => carries(actor, s));
                    if (near && !held) {
                        if (withinReach(actor, near, Math.max(5, reachOf(near)))) retreat(fight, actor, near, actor.spec.speed ?? 25);
                        else if (distance(actor, near) > weapon.range) stride(fight, actor, near, weapon.range - 5);
                    }
                    plain.run(fight, actor);
                },
            }));
        }
        if (took("perfect-shot")) {
            // perfect-shot.json (18th, 3 actions): loaded, and not since the last turn: a Strike at the prey whose damage dice are all at their highest; then the turn ends.
            const shot = (actor, t, made) => maximised(H.adjusted(actor, weapon, t, made));
            out.push({
                id: "perfect-shot", kind: "custom", cost: 3, traits: ["attack"], feature: "perfect-shot",
                candidates: (fight, actor) => { const h = H.huntOf(actor); return h.loaded && h.reloadRound < fight.round ? single(prey(actor).filter((p) => distance(actor, p) <= weapon.range * 6)) : []; },
                score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: shot(actor, cand.targets[0], state.attacksMade), targets: cand.targets }, state),
                run: (fight, actor, choice) => {
                    strikeAction(fight, actor, { action: { ...shot(actor, choice.targets[0], actor.attacksMade), feature: "perfect-shot" }, targets: choice.targets });
                    actor.actionsLeft = 0;
                },
            });
        }
    }
    if (took("wardens-boon")) {
        // wardens-boon.json (8th, 1 action): the hunt and its edge to an ally, to the end of its next turn.
        out.push({
            id: "wardens-boon", kind: "custom", cost: 1, traits: ["auditory"], feature: "wardens-boon",
            candidates: (fight, actor) => { const a = prey(actor).length && bestPartner(fight, actor, cfg); return a && !H.huntOf(actor).lent.has(a.id) ? [{ targets: [a] }] : []; },
            // Half: the ally strikes the prey about every other time.
            score: (fight, actor, cand) => 0.5 * edgeWorth(fight, cand.targets[0], cfg),
            run: (fight, actor, choice) => { H.huntOf(actor).lent.set(choice.targets[0].id, { turns: 1, hits: 0 }); },
        });
    }
    if (took("camouflage")) out.push(hideAnywhere({ id: "camouflage", stealth: cfg.skills.stealth }));
    if (cfg.haft) {
        // haft-striker-stance.json (4th, 1 action): the haft Strikes too, 1d4 bludgeoning, agile, finesse, and stands for a second weapon.
        out.push({
            id: "haft-striker-stance", kind: "custom", cost: 1, traits: ["stance"], feature: "haft-striker-stance",
            candidates: (fight, actor) => (H.huntOf(actor).haft ? [] : [{ targets: [] }]),
            score: (fight, actor) => 0.35 * threatPerAction(fight, actor),
            run: (fight, actor) => { H.huntOf(actor).haft = true; },
        });
        if (took("haft-beatdown")) {
            // haft-beatdown.json (10th, 3 actions, once a minute): weapon and haft at the penalty as it stands, then both again at the next.
            const blows = [[weapon, 0], [cfg.haft, 0], [weapon, 2], [cfg.haft, 2]];
            const near = (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 5);
            out.push({
                id: "haft-beatdown", kind: "custom", cost: 3, traits: ["attack"], feature: "haft-beatdown", frequency: { per: "encounter", max: 1 }, attacksCounted: 4,
                candidates: (fight, actor) => (H.huntOf(actor).haft ? single(near(fight, actor)) : []),
                score: (fight, actor, cand, state) => blows.reduce((s, [w, n]) => s + scoreOf(fight, actor, { action: H.adjusted(actor, w, cand.targets[0], state.attacksMade + n), targets: cand.targets }, { ...state, attacksMade: state.attacksMade + n }), 0),
                run: (fight, actor, choice) => {
                    const made = actor.attacksMade;
                    for (const [w, n] of blows) {
                        const t = isUp(choice.targets[0]) ? choice.targets[0] : near(fight, actor)[0];
                        if (!t || !isUp(actor)) break;
                        strikeAction(fight, actor, { action: H.adjusted(actor, w, t, made + n), targets: [t] }, { attacksMade: made + n });
                    }
                    actor.attacksMade = made + 4;
                },
            });
        }
    }
    if (took("advanced-warden") && !took("animal-strength")) {
        // spells/focus/soothing-mist.json, 2 actions, 30 feet: (rank)d8 Hit Points and an end to one persistent damage. natural-conduit.json (4th): cast from the animal companion for an action more.
        const reach = (fight, actor, a) => distance(actor, a) <= 30;
        const viaAnimal = (fight, actor, a) => { const c = took("natural-conduit") && companionOf(fight, actor); return !!c && isUp(c) && distance(c, a) <= 30 && distance(actor, c) <= 60; };
        const mist = (id, cost, can) => ({
            id, kind: "custom", cost, traits: ["concentrate", "focus", "healing", "manipulate"], ...focus, spell: true, rank, feature: cost > 2 ? "natural-conduit" : "soothing-mist",
            candidates: (fight, actor) => single(alliesOf(fight, actor).filter((a) => !a.dead && !a.spec.companionOf && a.hp < a.maxHp && can(fight, actor, a))),
            score: (fight, actor, cand) => {
                const a = cand.targets[0];
                const back = Math.min(4.5 * rank, a.maxHp - a.hp);
                return (a.hp <= 0 ? back + 2 * threatPerAction(fight, a) : back * (a.hp < 0.35 * a.maxHp ? 1.3 : 0.4)) + (a.persistent.length ? 4 : 0);
            },
            run: (fight, actor, choice) => {
                heal(fight, actor, choice.targets[0], rollFormula(`${rank}d8`, fight.rng), "soothing-mist");
                choice.targets[0].persistent.splice(0, 1);
            },
        });
        out.push(mist("soothing-mist", 2, reach));
        if (took("natural-conduit")) out.push(mist("soothing-mist-conduit", 3, (fight, actor, a) => !reach(fight, actor, a) && viaAnimal(fight, actor, a)));
    }
    if (took("advanced-warden") && took("animal-strength")) {
        // spells/focus/animal-feature.json, 1 action: claws, 1d6 slashing, agile, finesse, for a minute; animal-strength.json (6th): with the runes of the weapon carried, and 1d6 persistent bleed on a critical hit.
        out.push({
            id: "animal-feature", kind: "custom", cost: 1, traits: ["concentrate", "focus", "manipulate", "morph"], ...focus, spell: true, rank, feature: "animal-strength",
            candidates: (fight, actor) => (H.huntOf(actor).claws || !foesOf(fight, actor).some((f) => isUp(f) && distance(actor, f) <= 5) ? [] : [{ targets: [] }]),
            score: (fight, actor) => (isRanged(weapon) ? 0.5 : 0.2) * threatPerAction(fight, actor),
            run: (fight, actor) => { H.huntOf(actor).claws = true; },
        });
        // Not the spec's own Strike: a melee one would make the engine close with an archer.
        out.push({
            id: "animal-claws", kind: "custom", cost: 1, traits: ["attack"], feature: "animal-strength",
            candidates: (fight, actor) => (H.huntOf(actor).claws ? single(foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 5)) : []),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: H.adjusted(actor, cfg.claws, cand.targets[0], state.attacksMade), targets: cand.targets }, state),
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const r = strikeAction(fight, actor, { action: H.adjusted(actor, cfg.claws, t, actor.attacksMade), targets: [t] });
                if (r?.degree === 3 && isUp(t)) t.persistent.push({ formula: "1d6", type: "bleed", source: actor.id, feature: "animal-strength" });
            },
        });
    }
    if (took("masterful-warden")) {
        // spells/focus/rangers-bramble.json, 2 actions, 100 feet, a 5-foot burst with Entangling Flora's effects: Reflex, or 10 feet slower; immobilized and (rank − 1)d4 persistent bleed on a critical failure.
        const bramble = { id: "rangers-bramble", feature: "rangers-bramble", kind: "save", cost: 2, rank, range: 100, dc: "spell", save: "reflex", area: { type: "burst", size: 5 }, spell: true, traits: ["concentrate", "focus", "manipulate", "plant"],
            effects: { criticalFailure: [{ type: "condition", slug: "immobilized", duration: { turns: 1, phase: "start" } }, { type: "persistent", formula: `${Math.max(1, rank - 1)}d4`, damageType: "bleed" }] } };
        out.push({
            ...bramble, kind: "custom", ...focus,
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 100).map((f) => ({ targets: areaTargets(fight, actor, bramble, f) })).filter((c) => c.targets.length),
            score: (fight, actor, cand) => cand.targets.reduce((s, t) => { const { p } = saveEV(fight, actor, bramble, t); return s + p[0] * (effectValue(fight, actor, t, { type: "persistent", formula: `${Math.max(1, rank - 1)}d4` }) + effectValue(fight, actor, t, { type: "condition", slug: "immobilized" })) + p[1] * 0.15 * threatPerAction(fight, t); }, 0),
            run: (fight, actor, choice) => saveAction(fight, actor, { action: bramble, targets: choice.targets.filter(isUp) }),
        });
    }
    if (took("peerless-warden")) {
        // spells/focus/hunters-vision.json, 1 action, 30 feet: the prey seen plainly by the ranger, whatever conceals it.
        out.push({
            id: "hunters-vision", kind: "custom", cost: 1, traits: ["concentrate", "focus"], ...focus, spell: true, rank, feature: "hunters-vision",
            candidates: (fight, actor) => single(prey(actor).filter((p) => distance(actor, p) <= 30 && concealmentDC(p, actor) > 0 && !H.huntOf(actor).seen.has(p.id))),
            score: (fight, actor) => 0.4 * threatPerAction(fight, actor),
            run: (fight, actor, choice) => { H.huntOf(actor).seen.add(choice.targets[0].id); },
        });
    }
    if (took("eerie-proclamation")) {
        // eerie-proclamation.json (10th, 2 actions, once an hour): a 10-foot square cursed: the next creature in it, Will against the class DC, is clumsy, enfeebled, stupefied or dazzled for 2 rounds (by a d4), worse on a critical failure. Read on a foe that stands in it.
        const row = (crit) => [["clumsy", crit ? 2 : 1], ["enfeebled", crit ? 2 : 1], ["stupefied", crit ? 2 : 1], [crit ? "blinded" : "dazzled", 1]];
        const curse = { id: "eerie-proclamation", feature: "eerie-proclamation", kind: "save", dc: "class", save: "will", effects: {} };
        out.push({
            id: "eerie-proclamation", kind: "custom", cost: 2, traits: ["auditory", "concentrate", "curse", "manipulate"], feature: "eerie-proclamation", frequency: { per: "encounter", max: 1 },
            candidates: (fight, actor) => single(foesOf(fight, actor).filter(isUp).sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a)).slice(0, 1)),
            score: (fight, actor, cand) => { const { p } = saveEV(fight, actor, curse, cand.targets[0]); return p[1] * effectValue(fight, actor, cand.targets[0], { type: "condition", slug: "clumsy", value: 1, duration: { turns: 2 } }) + p[0] * effectValue(fight, actor, cand.targets[0], { type: "condition", slug: "clumsy", value: 2, duration: { turns: 4 } }); },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const [r] = saveAction(fight, actor, { action: curse, targets: [t] });
                if (!r || r.degree > 1 || !isUp(t)) return;
                const [slug, value] = row(r.degree === 0)[fight.rng.die(4) - 1];
                addCondition(t, { slug, value, source: actor.id, feature: "eerie-proclamation", expiry: { of: actor.id, phase: "start", turns: slug === "blinded" ? 1 : r.degree === 0 ? 10 : 2 } });
            },
        });
    }
    return out;
}

export function extraPlugin(H, cfg) {
    const { feats, weapon } = cfg;
    const took = (s) => feats.has(s);
    const hiding = (c) => c.effects.some((e) => e.hidden);
    return {
        id: "ranger-extras",
        on: {
            encounterStart: ({ owner }) => {
                // shadow-hunter.json (18th): in natural terrain (every battlefield is read as such), concealed from all but the prey.
                if (took("shadow-hunter")) addEffect(owner, { slug: "shadow-hunter", feature: "shadow-hunter", concealed: true, except: (observer) => H.isPrey(owner, observer) }, owner.id);
            },
            turnStart: ({ owner, actor }) => {
                const h = H.huntOf(owner);
                const mine = h.lent.get(actor.id);
                if (mine) mine.hits = 0;
                if (actor !== owner || !took("nature-prowler")) return;
                // nature-prowler.json (6th): the prey that does not see the ranger as its turn begins is off-guard to it until the turn ends.
                for (const p of h.prey) if (isUp(p) && owner.effects.some((e) => e.hidden && (!e.from || e.from.has(p.id)))) addCondition(p, { slug: "off-guard", source: owner.id, feature: "nature-prowler", expiry: { of: owner.id, phase: "end", turns: 1 } });
            },
            turnEnd: ({ owner, actor }) => {
                const h = H.huntOf(owner);
                const l = h.lent.get(actor.id);
                if (l && l.turns != null && --l.turns <= 0) h.lent.delete(actor.id);
            },
            actionStart: ({ owner, actor, action, choice }) => {
                const h = H.huntOf(owner);
                if (actor === owner) {
                    h.wasHidden = hiding(owner);
                    return;
                }
                if (actor.side === owner.side) {
                    // Warden's Boon and Shared Prey: an ally's Strike at the prey with the hunter's edge.
                    if (action.kind === "strike" && h.lent.has(actor.id)) choice.action = H.lentAdjusted(owner, actor, choice.action ?? action, choice.targets?.[0]);
                    return;
                }
                // monster-warden.json (2nd): who had Monster Hunter's bonus has +2 circumstance to AC or a save, the next time the prey comes for it.
                if (took("monster-warden")) for (const t of choice?.targets ?? []) {
                    const key = `${t.id}:${actor.id}`;
                    if (!h.warded.has(key)) continue;
                    h.warded.delete(key);
                    addEffect(t, { slug: "monster-warden", feature: "monster-warden", modifiers: [{ domains: [action.kind === "save" ? "saving-throw" : "ac"], value: 2, type: "circumstance" }] }, owner.id);
                }
            },
            actionEnd: ({ fight, owner, actor, action }) => {
                for (const c of fight.combatants) if (c.effects.some((e) => e.slug === "monster-warden" && e.source === owner.id)) c.effects = c.effects.filter((e) => !(e.slug === "monster-warden" && e.source === owner.id));
                if (actor !== owner) return;
                const h = H.huntOf(owner);
                // obscured-emergence.json (12th): out of hiding by its own act, the ranger is concealed to its next turn.
                if (took("obscured-emergence") && h.wasHidden && !hiding(owner)) addEffect(owner, { slug: "obscured-emergence", feature: "obscured-emergence", concealed: true, expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                // wardens-reload.json (16th, free, once a round): a reload right after a warden spell.
                if (took("wardens-reload") && weapon.reload && action.warden && !h.loaded && h.wardenReload !== fight.round) Object.assign(h, { loaded: true, reloadRound: fight.round, wardenReload: fight.round });
            },
            strike: ({ owner, actor, target, action, degree }) => {
                const h = H.huntOf(owner);
                if (actor === owner && weapon.reload && action.group === weapon.group && isRanged(action)) h.loaded = false;
                const l = h.lent.get(actor.id);
                if (l && degree >= 2 && H.isPrey(owner, target)) l.hits += 1;
            },
            rest: ({ owner }) => {
                // wardens-focus.json (12th): Refocus fills the pool.
                if (took("wardens-focus") && !owner.dead) owner.focus = owner.focusMax;
            },
        },
    };
}
