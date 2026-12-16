/**
 * The Swashbuckler's feats beside the Default's: each read from `packs/pf2e/feats/class/swashbuckler/**`.
 *
 *   extraActions(K, cfg, weapons)   bravado actions and finishers it adds
 *   extraPlugins(K, cfg)            its reactions, and what its marks leave on others
 *
 * `K` carries swashbuckler.mjs's own helpers: `stateOf`, `hasPanache`, `gainPanache`, `losePanache`, `panacheGain`, `bravadoAction`,
 * `finisherAfter`, `variantFor`, `layMark`, `liftMark`.
 */
import { addCondition, addEffect, has } from "../../rules/conditions.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../../rules/degree.mjs";
import { DOMAINS } from "../../rules/modifiers.mjs";
import { checkAction, strike, stride } from "../../engine/actions.mjs";
import { centreOf, moveToward, pushAway, sideOf } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp } from "../../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { fightOrFlight } from "../fear-reactions.mjs";
import { martialPlugin } from "../fighter.mjs";
import { checkOddsOf, rollCheck } from "../paizo.mjs";
import { maneuversOf } from "../weapon-traits.mjs";

const single = (list) => list.map((t) => ({ targets: [t] }));
const near = (fight, c, feet) => foesOf(fight, c).filter((f) => isUp(f) && distance(c, f) <= feet);
const vs = (save) => (t) => 10 + t.spec.saves[save];
/** A creature a size category or more over a Medium swashbuckler. */
const larger = (c) => ["lg", "huge", "grg"].includes(c.spec.bestiary?.size ?? c.spec.size) || sideOf(c) > 1;
const held = (c) => ["grabbed", "immobilized", "restrained"].some((s) => has(c, s));

/** Whether `second` stands directly behind `first`, seen from `from`: one straight line through the three. */
function behind(from, first, second) {
    if (distance(first, second) > 5) return false;
    const [a, b, c] = [centreOf(from), centreOf(first), centreOf(second)];
    const [u, v] = [{ x: b.x - a.x, y: b.y - a.y }, { x: c.x - b.x, y: c.y - b.y }];
    const cos = (u.x * v.x + u.y * v.y) / Math.max(1, Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y));
    return cos > 0.9;
}

export function extraActions(K, cfg, { actions }) {
    const f = cfg.feats;
    const sk = cfg.skills;
    const out = [];
    const bravado = (o) => K.bravadoAction({ cfg, ...o });

    if (f.has("disarming-flair")) {
        // disarming-flair.json (1st): Disarm, with the rapier's own trait, is bravado.
        const d = maneuversOf({ traits: ["disarm"], reach: 5 })[0].effects;
        out.push(bravado({ id: "disarm", feature: "disarming-flair", skill: "athletics", base: sk.athletics, dc: vs("reflex"), dcDomains: DOMAINS.saveDC("reflex"), attack: true, effects: [[], [], d.success, d.criticalSuccess] }));
    }
    if (f.has("leading-dance")) {
        // leading-dance.json (4th), 1 action: Performance against Will: both move the same way, 10 feet or 5: here, the foe toward where an ally flanks it.
        const a = bravado({ id: "leading-dance", feature: "leading-dance", skill: "performance", base: sk.performance, dc: vs("will"), dcDomains: DOMAINS.saveDC("will"), traits: ["move"], effects: [[{ type: "condition", slug: "prone", self: true }], [], [], []],
            extraScore: (fight, owner, t, p) => (alliesOf(fight, owner, false).some((x) => isUp(x) && distance(x, t) > 5 && distance(x, t) <= 15) ? (p[2] + p[3]) * effectValue(fight, owner, t, { type: "condition", slug: "off-guard", duration: { turns: 1 } }) : 0) });
        cfg.after["leading-dance"] = (fight, owner, t, degree) => {
            if (degree < SUCCESS || !isUp(t)) return;
            const friend = alliesOf(fight, owner, false).filter((x) => isUp(x) && distance(x, t) > 5).sort((x, y) => distance(x, t) - distance(y, t))[0];
            if (!friend) return;
            const feet = degree === CRITICAL_SUCCESS ? 10 : 5;
            moveToward(null, t, friend, feet, 5);
            if (distance(owner, t) > 5) moveToward(null, owner, t, feet, 5);
        };
        out.push(a);
    }
    if (f.has("the-bigger-they-are")) {
        // the-bigger-they-are.json (12th), 1 action: a Tumble Through a creature larger than the swashbuckler: weakness of half the level to its precision damage: the next attack, or all the turn's on a critical success.
        const a = bravado({ id: "the-bigger-they-are", feature: "the-bigger-they-are", skill: "acrobatics", base: sk.acrobatics, dc: vs("reflex"), dcDomains: DOMAINS.saveDC("reflex"), traits: ["move"], effects: [[{ type: "condition", slug: "prone", self: true }], [], [], []],
            extraScore: (fight, owner, t, p) => 0.6 * Math.floor(cfg.level / 2) * (p[2] + 2 * p[3]) });
        const all = a.candidates;
        a.candidates = (fight, owner, state) => all(fight, owner, state).filter((x) => larger(x.targets[0]) && K.stateOf(owner).bigger?.id !== x.targets[0].id);
        cfg.after["the-bigger-they-are"] = (fight, owner, t, degree) => { if (degree >= SUCCESS) K.stateOf(owner).bigger = { id: t.id, uses: degree === CRITICAL_SUCCESS ? Infinity : 1 }; };
        out.push(a);
    }
    if (f.has("enjoy-the-show")) {
        // enjoy-the-show.json (2nd): Perform at one creature, bravado: −1 circumstance to its attacks on others than the swashbuckler to the end of its next turn, −2 on a critical success; +1 against it on a critical failure.
        const show = (v) => [{ type: "effect", effect: { slug: "enjoy-the-show", show: v, modifiers: [], duration: { turns: 1, phase: "end", of: "target" } } }];
        out.push(bravado({ id: "enjoy-the-show", feature: "enjoy-the-show", skill: "performance", base: sk.performance, dc: vs("will"), dcDomains: DOMAINS.saveDC("will"), traits: ["auditory", "linguistic"], reach: 30, effects: [show(1), [], show(-1), show(-2)],
            extraScore: (fight, owner, t, p) => (p[2] + 2 * p[3]) * 0.07 * 2 * threatPerAction(fight, t) }));
    }
    if (f.has("dastardly-dash")) {
        // dastardly-dash.json (4th), 1 action, flourish: half a Stride, and a Trip or the style's Dirty Trick at one passed.
        const prone = [{ type: "condition", slug: "prone" }];
        const trick = actions.find((a) => a.id === "dirty-trick") ?? actions.find((a) => a.id === "trip") ?? {
            id: "trip", kind: "check", skill: "athletics", against: "reflex", reach: 5, cost: 1, traits: ["attack"], feature: "dastardly-dash",
            effects: { criticalSuccess: [...prone, { type: "damage", formula: "1d6", damageType: "bludgeoning" }], success: prone, criticalFailure: [{ type: "condition", slug: "prone", self: true }] },
        };
        const half = (owner) => Math.floor((owner.spec.speed ?? 25) / 10) * 5;
        const worth = (fight, owner, t, state) => (trick.score ? trick.score(fight, owner, { targets: [t] }, state) : scoreOf(fight, owner, { action: { ...trick, range: 60, reach: 60 }, targets: [t] }, state));
        out.push({
            id: "dastardly-dash", kind: "custom", cost: 1, traits: ["attack", "flourish"], feature: "dastardly-dash",
            candidates: (fight, owner) => (held(owner) || K.stateOf(owner).dashed === fight.round ? [] : single(near(fight, owner, half(owner) + 5).filter((t) => distance(owner, t) > 5 && !has(t, "prone")))),
            score: (fight, owner, cand, state) => worth(fight, owner, cand.targets[0], state) + 0.4 * threatPerAction(fight, owner),
            run: (fight, owner, choice) => {
                K.stateOf(owner).dashed = fight.round;
                const t = choice.targets[0];
                stride(fight, owner, t, 5, half(owner));
                if (!isUp(owner) || !isUp(t) || distance(owner, t) > 5) return;
                if (trick.run) trick.run(fight, owner, { action: trick, targets: [t] });
                else checkAction(fight, owner, { action: trick, targets: [t] });
            },
        });
    }
    if (f.has("one-for-all")) {
        // one-for-all.json (1st), 1 action: an ally within 30 feet made ready for; as it attacks, the Aid reaction with Diplomacy, DC 15, bravado.
        out.push({
            id: "one-for-all", kind: "custom", cost: 1, traits: ["auditory", "concentrate", "emotion", "linguistic", "mental"], feature: "one-for-all",
            candidates: (fight, owner) => (K.stateOf(owner).aid ? [] : single(alliesOf(fight, owner, false).filter((a) => isUp(a) && distance(a, owner) <= 30 && a.spec.actions.some((x) => x.kind === "strike")))),
            score: (fight, owner, cand, state) => {
                const p = checkOddsOf(owner, { base: sk.diplomacy, domains: DOMAINS.skill("diplomacy"), dcBase: 15, extra: cfg.stylish });
                return (p[2] + aidBonus(cfg) * p[3]) * 0.07 * threatPerAction(fight, cand.targets[0]) * 2 + 0.6 * (p[2] + p[3]) * K.panacheGain(fight, owner, cfg, near(fight, owner, 30)[0], state);
            },
            run: (fight, owner, choice) => { K.stateOf(owner).aid = choice.targets[0].id; },
        });
    }

    // Finishers.
    const finisher = (id, o) => ({ id, kind: "custom", cost: 1, traits: ["attack", "finisher"], feature: o.feature ?? id, finisher: true, ...o });
    const close = (owner, ...targets) => { const m = K.stateOf(owner); K.losePanache(owner); m.finished = true; for (const t of targets) m.finisherTargets.add(t); };
    if (f.has("impaling-finisher")) {
        // impaling-finisher.json (4th), 1 action: one thrust at a foe and the one directly behind it: one attack roll, one damage roll, against both. Two attacks for the penalty.
        const pairs = (fight, owner) => near(fight, owner, 5).flatMap((a) => foesOf(fight, owner).filter((b) => b !== a && isUp(b) && behind(owner, a, b)).map((b) => ({ targets: [a, b] })));
        out.push(finisher("impaling-finisher", {
            attacksCounted: 2, candidates: pairs,
            score: (fight, owner, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, owner, { action: { ...K.variantFor(cfg, state.attacksMade, false), reach: 15 }, targets: [t] }, state), 0.5),
            run: (fight, owner, choice) => {
                const m = K.stateOf(owner);
                const made = owner.attacksMade;
                close(owner, ...choice.targets);
                m.oneRoll = { die: null };
                for (const t of choice.targets) {
                    if (!isUp(owner) || !isUp(t)) continue;
                    const r = strike(fight, owner, { action: { ...K.variantFor(cfg, made, false), reach: 15, feature: "impaling-finisher" }, targets: [t] }, { attacksMade: made });
                    K.finisherAfter(fight, owner, cfg, t, r?.degree ?? -1, "impaling-finisher", null);
                }
                m.oneRoll = null;
                owner.attacksMade = made + 2;
            },
        }));
    }
    if (f.has("dual-finisher") && cfg.offFinisher) {
        // dual-finisher.json (8th), 1 action: each of two melee weapons at a different foe, the second −2 unless agile; the penalty after both.
        out.push(finisher("dual-finisher", {
            attacksCounted: 2,
            candidates: (fight, owner) => { const t = near(fight, owner, 5).sort((a, b) => a.hp - b.hp).slice(0, 2); return t.length === 2 ? [{ targets: t }] : []; },
            score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: K.variantFor(cfg, state.attacksMade, false), targets: [cand.targets[0]] }, state) + scoreOf(fight, owner, { action: cfg.offFinisher, targets: [cand.targets[1]] }, state) + 0.5,
            run: (fight, owner, choice) => {
                const made = owner.attacksMade;
                close(owner, ...choice.targets);
                choice.targets.forEach((t, i) => {
                    if (!isUp(owner) || !isUp(t)) return;
                    const r = strike(fight, owner, { action: { ...(i ? cfg.offFinisher : K.variantFor(cfg, made, false)), feature: "dual-finisher" }, targets: [t] }, { attacksMade: made });
                    K.finisherAfter(fight, owner, cfg, t, r?.degree ?? -1, "dual-finisher", null);
                });
                owner.attacksMade = made + 2;
            },
        }));
    }
    if (f.has("flamboyant-leap")) {
        // flamboyant-leap.json (14th), 2 actions: a leap of up to twice the Speed with a one-action finisher in it, through nobody's reach.
        out.push(finisher("flamboyant-leap", {
            cost: 2,
            candidates: (fight, owner) => (held(owner) ? [] : single(near(fight, owner, 2 * (owner.spec.speed ?? 25) + 5).filter((t) => distance(owner, t) > 5))),
            score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: K.variantFor(cfg, state.attacksMade, false), targets: cand.targets }, state) + 0.5,
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                moveToward(null, owner, t, 2 * (owner.spec.speed ?? 25), 5);
                if (distance(owner, t) > 5) return;
                close(owner, t);
                const r = strike(fight, owner, { action: { ...K.variantFor(cfg, owner.attacksMade, false), feature: "flamboyant-leap" }, targets: [t] });
                K.finisherAfter(fight, owner, cfg, t, r?.degree ?? -1, "flamboyant-leap", null);
            },
        }));
    }
    if (f.has("distracting-toss") && cfg.dagger) {
        // distracting-toss.json (8th), 2 actions, flourish: a bravado Feint at 30 feet, then a thrown weapon at the same creature, off-guard to it on a success.
        const feint = (t) => ({ base: sk.deception, domains: DOMAINS.skill("deception"), target: t, dcBase: 10 + (t.spec.perception ?? 0), dcDomains: DOMAINS.saveDC("perception") });
        const toss = { ...cfg.dagger, id: "distracting-toss-strike", feature: "distracting-toss", range: Math.max(10, cfg.dagger.range ?? 10) };
        out.push({
            id: "distracting-toss", kind: "custom", cost: 2, traits: ["attack", "bravado", "flourish"], feature: "distracting-toss", attacksCounted: 1,
            candidates: (fight, owner) => (K.stateOf(owner).dashed === fight.round ? [] : single(near(fight, owner, 30))),
            score: (fight, owner, cand, state) => { const p = checkOddsOf(owner, { ...feint(cand.targets[0]), extra: cfg.stylish }); return scoreOf(fight, owner, { action: toss, targets: cand.targets }, state) * (1 + 0.2 * (p[2] + p[3])) + (p[2] + p[3] + 0.85 * p[1]) * K.panacheGain(fight, owner, cfg, cand.targets[0], state); },
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                K.stateOf(owner).dashed = fight.round;
                const r = rollCheck(fight, owner, { ...feint(t), rollExtra: [{ slug: "stylish-combatant", value: cfg.stylish, type: "circumstance", source: null, domains: [] }] });
                if (r.degree >= SUCCESS) K.gainPanache(fight, owner, cfg);
                else if (r.degree === FAILURE) K.gainPanache(fight, owner, cfg, { temporary: true });
                const laid = r.degree >= SUCCESS && K.layMark(owner, t);
                strike(fight, owner, { action: toss, targets: [t] });
                if (laid) K.liftMark(owner, t);
            },
        });
    }
    return out;
}

/** Aid's critical success: +2, +3 at master, +4 at legendary in the skill. */
const aidBonus = (cfg) => Math.max(2, cfg.diplomacyRank ?? 1);

export function extraPlugins(K, cfg) {
    const f = cfg.feats;
    const out = [];
    if (f.has("fight-or-flight")) out.push(fightOrFlight({ melee: cfg.strike }));
    // guardians-deflection-swashbuckler.json (4th), a reaction: an ally in reach is hit: +2 circumstance to its AC, told against the hit; panache to the end of the next turn.
    if (f.has("guardians-deflection-swashbuckler")) {
        out.push(martialPlugin({ acReactions: [{ id: "guardians-deflection-swashbuckler", bonus: 2, when: (fight, owner, attacker, target) => target !== owner && distance(owner, target) <= 5, after: (fight, owner) => K.gainPanache(fight, owner, cfg, { temporary: true }) }] }));
    }
    const drop = (c, slug) => { c.effects = c.effects.filter((e) => e.slug !== slug); };
    out.push({
        id: "swashbuckler-extras",
        on: {
            encounterStart: ({ fight, owner }) => {
                const m = K.stateOf(owner);
                Object.assign(m, { aid: null, bigger: null, oneRoll: null, dashed: -1, rolling: false });
                // after-you.json (2nd): last in initiative, and panache.
                if (f.has("after-you")) K.gainPanache(fight, owner, cfg);
            },
            turnStart: ({ owner, actor }) => { if (actor === owner) Object.assign(K.stateOf(owner), { aid: null, bigger: null }); },
            turnEnd: ({ owner, actor }) => { if (actor === owner) K.stateOf(owner).bigger = null; },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const m = K.stateOf(owner);
                const t = choice?.targets?.[0];
                // Aid: as the ally made ready for attacks.
                if (m.aid === actor.id && action.kind === "strike" && !owner.reactionUsed && isUp(owner) && distance(owner, actor) <= 60) {
                    owner.reactionUsed = true;
                    m.aid = null;
                    const r = rollCheck(fight, owner, { base: cfg.skills.diplomacy, domains: DOMAINS.skill("diplomacy"), dcBase: 15, rollExtra: [{ slug: "stylish-combatant", value: cfg.stylish, type: "circumstance", source: null, domains: [] }] });
                    const v = r.degree === CRITICAL_SUCCESS ? aidBonus(cfg) : r.degree === SUCCESS ? 1 : r.degree === 0 ? -1 : 0;
                    if (v) addEffect(actor, { slug: "one-for-all", feature: "one-for-all", modifiers: [{ domains: ["attack"], value: v, type: "circumstance" }] }, owner.id);
                    if (r.degree >= SUCCESS) K.gainPanache(fight, owner, cfg);
                    else if (r.degree === FAILURE) K.gainPanache(fight, owner, cfg, { temporary: true });
                }
                if (actor.side === owner.side || !isUp(owner)) return;
                // Enjoy the Show: its attacks on anyone else.
                const show = actor.effects.find((e) => e.slug === "enjoy-the-show" && e.source === owner.id);
                if (show && action.kind === "strike" && t && (show.show < 0) !== (t === owner)) addEffect(actor, { slug: "enjoy-the-show-now", feature: "enjoy-the-show", modifiers: [{ domains: ["attack"], value: show.show, type: "circumstance" }] }, owner.id);
                // flashy-roll.json (8th): Flashy Dodge before a Reflex save too; a success is panache, and 10 feet of Stride.
                if (f.has("flashy-roll") && f.has("flashy-dodge") && action.kind === "save" && action.save === "reflex" && choice?.targets?.includes(owner) && !owner.reactionUsed) {
                    owner.reactionUsed = true;
                    m.rolling = true;
                    addEffect(owner, { slug: "flashy-roll", feature: "flashy-roll", modifiers: [{ domains: ["reflex"], value: 2, type: "circumstance" }] }, owner.id);
                }
                // switcheroo.json (10th), a reaction to a ranged attack, with panache and a foe beside it: Athletics against its Fortitude DC: the two change places, and it is the target.
                if (f.has("switcheroo") && action.kind === "strike" && isRanged(action) && t === owner && !owner.reactionUsed && K.hasPanache(owner)) {
                    const shield = near(fight, owner, 5).find((x) => x !== actor);
                    if (!shield) return;
                    owner.reactionUsed = true;
                    const r = rollCheck(fight, owner, { base: cfg.skills.athletics, domains: DOMAINS.skill("athletics"), target: shield, dcBase: vs("fortitude")(shield), dcDomains: DOMAINS.saveDC("fortitude") });
                    if (r.degree < CRITICAL_SUCCESS) K.losePanache(owner);
                    if (r.degree >= SUCCESS) {
                        const at = owner.position;
                        owner.position = shield.position;
                        shield.position = at;
                        choice.targets = [shield];
                    } else if (r.degree === 0) addCondition(owner, { slug: "off-guard", source: actor.id, feature: "switcheroo", expiry: { of: actor.id, phase: "end", turns: 1 } });
                }
            },
            actionEnd: ({ owner, actor }) => {
                drop(actor, "one-for-all");
                drop(actor, "enjoy-the-show-now");
                drop(owner, "flashy-roll");
                K.stateOf(owner).rolling = false;
            },
            // One thrust, one roll (Impaling Finisher).
            rollRolled: ({ owner, actor, kind, rolled }) => {
                const m = K.stateOf(owner);
                if (actor !== owner || kind !== "strike" || !m.oneRoll) return;
                if (m.oneRoll.die === null) m.oneRoll.die = rolled.die;
                else rolled.die = m.oneRoll.die;
            },
            rollJudged: ({ fight, owner, roller, degree }) => {
                const m = K.stateOf(owner);
                if (roller !== owner || !m.rolling || degree < SUCCESS) return;
                m.rolling = false;
                K.gainPanache(fight, owner, cfg, { temporary: true });
                const pest = near(fight, owner, 10)[0];
                if (pest && owner.hp < 0.4 * owner.maxHp) pushAway(fight, owner, pest, 10);
            },
            beforeDamage: ({ owner, actor, target, hit }) => {
                const m = K.stateOf(owner);
                // The Bigger They Are: weakness to the swashbuckler's precision damage, which every Strike of its carries.
                if (actor !== owner || m.bigger?.id !== target.id || !(m.bigger.uses > 0)) return;
                m.bigger.uses -= 1;
                hit.amount += Math.floor(cfg.level / 2);
            },
        },
    });
    return out;
}
