/**
 * The Rogue's feats beyond Sneak Attack's own: reactions, the thrown and hafted weapons' stances, hiding in plain sight.
 * Each is read from `packs/pf2e/feats/class/rogue/level-N/<slug>.json`.
 *
 *   extraActions(R, strikes, cfg)   their actions
 *   extraPlugin(R, strikes, cfg)    their reactions
 *   slipAway(fight, owner, R, from) what a Stealth success does, Hidden Paragon with it
 *
 * `R` is the rogue's own closure (rogue.mjs makeRogue) with its helpers: `mem`, `rollSkill`, `odds`.
 */
import { addCondition, addEffect, concealmentDC, has as carries, modifiersOn, removeCondition, valueOf } from "../../rules/conditions.mjs";
import { DOMAINS, stack, touching } from "../../rules/modifiers.mjs";
import { rollFormula } from "../../rules/dice.mjs";
import { applyEffects, heal, saveAction } from "../../engine/actions.mjs";
import { saveEV } from "../../engine/ev.mjs";
import { coverBetween, inFog, moveToward, retreat } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, reachOf, withinReach } from "../../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { levelDC } from "../inventor/core.mjs";

const PERCEPTION_DC = ["perception", "dc", "all"];
const perceptionDC = (t) => 10 + (t.spec.perception ?? 0);
const single = (list) => list.map((t) => ({ targets: [t] }));
const free = (c) => !["grabbed", "immobilized", "restrained", "paralyzed"].some((s) => carries(c, s));
const mapAt = (n) => (n === 0 ? 0 : n === 1 ? -5 : -10);
const mapExtra = (n) => (mapAt(n) ? [{ slug: "map", value: mapAt(n), type: "untyped", source: null, domains: [] }] : []);
const against = (t, save) => ({ target: t, dcBase: 10 + t.spec.saves[save], dcDomains: DOMAINS.saveDC(save) });

/** The rogue out of sight of `from`; Hidden Paragon (20th, reaction, once an hour): of everybody, and it is invisible for the fight, whatever it does. */
export function slipAway(fight, owner, R, from) {
    if (owner.effects.some((e) => e.slug === "hidden-paragon")) return;
    owner.effects = owner.effects.filter((e) => !e.hidden);
    if (!from.size) return;
    const all = foesOf(fight, owner).filter(isUp).every((f) => from.has(f.id));
    if (all && R.has("hidden-paragon") && !owner.dayUsed.get("hidden-paragon") && R.reactionLeft(owner)) {
        R.useReaction(owner);
        owner.dayUsed.set("hidden-paragon", 1);
        addEffect(owner, { slug: "hidden-paragon", hidden: true, holdsAfterStrike: true, from: new Set(fight.combatants.filter((c) => c.side !== owner.side).map((c) => c.id)), feature: "hidden-paragon" }, owner.id);
    } else addEffect(owner, { slug: "hidden", hidden: true, from, feature: "hide" }, owner.id);
}

/** Who a Sneak slips past: Stealth against each Perception DC; Sneak Adept (10th) turns a failure into a success. */
function sneakPast(fight, owner, R) {
    const from = new Set();
    for (const f of foesOf(fight, owner)) {
        if (!isUp(f)) continue;
        const r = R.rollSkill(fight, owner, { skill: "stealth", base: R.skills.stealth, target: f, dcBase: perceptionDC(f), dcDomains: PERCEPTION_DC });
        if (r.degree >= (R.has("sneak-adept") ? 1 : 2)) from.add(f.id);
    }
    return from;
}

export function extraActions(R, strikes, cfg) {
    const out = [];
    const { level } = R;
    const main = strikes[0];
    const near = (fight, actor, feet = reachOf(actor)) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= feet);
    const best = (fight, actor, t, state, spent, force) => Math.max(0, ...strikes.map((s) => R.strikeScore(fight, actor, s, t, state.attacksMade, state.actionsLeft - spent, force)));
    const roll = (fight, actor, skill, o) => R.rollSkill(fight, actor, { skill, base: R.skills[skill], ...o });
    const chance = (actor, skill, t, save, n = 0) => R.odds(actor, skill, R.skills[skill], t, 10 + t.spec.saves[save], DOMAINS.saveDC(save), mapAt(n));

    if (R.has("overextending-feint")) {
        // overextending-feint.json (1st): a Feint whose success costs the foe 2 on its next attack against the rogue, or on all of them to the end of its next turn on a critical success.
        out.push({
            id: "overextending-feint", kind: "custom", cost: 1, traits: ["mental"], feature: "overextending-feint",
            candidates: (fight, actor) => single(near(fight, actor).filter((f) => !R.mem(actor).overextended?.has(f.id))),
            score: (fight, actor, cand) => {
                const t = cand.targets[0];
                const p = R.odds(actor, "deception", R.skills.deception, t, perceptionDC(t), PERCEPTION_DC);
                return 0.1 * threatPerAction(fight, t) * (p[2] + 2.5 * p[3]);
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const r = roll(fight, actor, "deception", { target: t, dcBase: perceptionDC(t), dcDomains: PERCEPTION_DC, action: choice.action });
                if (r.degree >= 2) (R.mem(actor).overextended ??= new Map()).set(t.id, r.degree === 3 ? 9 : 1);
                else if (r.degree === 0) addCondition(actor, { slug: "off-guard", source: t.id, expiry: { of: actor.id, phase: "end", turns: 2 } });
            },
        });
    }
    if (R.has("predictable")) {
        // predictable.json (4th): Perception against a hard DC of the foe's level: +1 circumstance (+2 on a critical success) to AC and saves against it to the next turn, −1 on a critical failure.
        out.push({
            id: "predictable", kind: "custom", cost: 1, traits: ["concentrate"], feature: "predictable",
            candidates: (fight, actor) => (R.mem(actor).predicted ? [] : single(near(fight, actor, 30).sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a)).slice(0, 1))),
            score: (fight, actor, cand) => 0.12 * threatPerAction(fight, cand.targets[0]),
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const r = R.rollSkill(fight, actor, { skill: "perception", base: cfg.perception, target: null, dcBase: levelDC(t.level) + 2, dcDomains: [], action: choice.action });
                const v = [-1, 0, 1, 2][r.degree];
                if (v) R.mem(actor).predicted = { id: t.id, v };
            },
        });
    }
    if (R.has("watch-your-back") && R.skills.intimidationRank > 0) {
        // watch-your-back.json (6th): Intimidation against the Will DC: −2 status to Will against fear for a minute (the rogue's own Demoralize reads it).
        out.push({
            id: "watch-your-back", kind: "custom", cost: 1, traits: ["auditory", "emotion", "mental"], feature: "watch-your-back",
            candidates: (fight, actor) => single(near(fight, actor, 30).filter((f) => !R.mem(actor).watched.has(f) && !R.mem(actor).demoralized.has(f))),
            score: (fight, actor, cand) => 0.1 * effectValue(fight, actor, cand.targets[0], { type: "condition", slug: "frightened", value: 2 }),
            run: (fight, actor, choice) => {
                if (roll(fight, actor, "intimidation", { ...against(choice.targets[0], "will"), action: choice.action }).degree >= 2) R.mem(actor).watched.add(choice.targets[0]);
            },
        });
    }
    if (R.has("shove-down") && cfg.trip) {
        // shove-down.json (6th, free): a Shove that succeeds is followed by a Trip.
        out.push({
            id: "shove-down", kind: "custom", cost: 1, traits: ["attack"], feature: "shove-down", attacksCounted: 2,
            candidates: (fight, actor) => single(near(fight, actor).filter((f) => !f.conditions.has("prone"))),
            score: (fight, actor, cand, state) => {
                const t = cand.targets[0];
                const [p, q] = [chance(actor, "athletics", t, "fortitude", state.attacksMade), chance(actor, "athletics", t, "reflex", state.attacksMade + 1)];
                return (p[2] + p[3]) * (effectValue(fight, actor, t, { type: "push", feet: 5 }) + (q[2] + q[3]) * effectValue(fight, actor, t, { type: "condition", slug: "prone" }));
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const r = roll(fight, actor, "athletics", { ...against(t, "fortitude"), rollExtra: mapExtra(actor.attacksMade), action: choice.action });
                actor.attacksMade += 1;
                if (r.degree === 0) addCondition(actor, { slug: "prone" });
                if (r.degree < 2) return;
                applyEffects(fight, actor, t, [{ type: "push", feet: r.degree === 3 ? 10 : 5 }], "shove-down");
                if (!isUp(t)) return;
                const q = roll(fight, actor, "athletics", { ...against(t, "reflex"), rollExtra: mapExtra(actor.attacksMade), action: choice.action });
                actor.attacksMade += 1;
                if (q.degree >= 2) addCondition(t, { slug: "prone", source: actor.id, feature: "shove-down" });
            },
        });
    }
    if (R.has("sabotage")) {
        // sabotage.json (4th): Thievery against the Reflex DC, at a bow or crossbow in reach: twice the proficiency bonus in damage, four times on a critical success. A wooden one breaks at 10 past its Hardness of 5 (Player Core, thin wood), and shoots no more.
        const shoots = (f) => f.spec.actions.find((a) => a.kind === "strike" && !a.spell && isRanged(a) && /bow|arbalest/i.test(a.name ?? ""));
        const harm = 2 * (cfg.thieveryRank * 2 + level);
        out.push({
            id: "sabotage", kind: "custom", cost: 1, traits: ["manipulate"], feature: "sabotage",
            candidates: (fight, actor) => single(near(fight, actor, 5).filter(shoots)),
            score: (fight, actor, cand) => { const p = chance(actor, "thievery", cand.targets[0], "reflex"); return (harm >= 15 ? p[2] + p[3] : p[3]) * 0.4 * threatPerAction(fight, cand.targets[0]); },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const r = roll(fight, actor, "thievery", { ...against(t, "reflex"), action: choice.action });
                const bow = shoots(t);
                if (bow && (r.degree === 3 ? 2 * harm : r.degree === 2 ? harm : 0) >= 15) t.spec = { ...t.spec, actions: t.spec.actions.filter((a) => a !== bow) };
            },
        });
    }
    if (R.has("sawtooth-grapple") && cfg.sabers) {
        // sawtooth-grapple.json (8th, 2 actions): a Strike with each weapon, and a Grapple after sneak attack damage, at no penalty when both hit.
        const [a, b] = cfg.sabers;
        out.push({
            id: "sawtooth-grapple", kind: "custom", cost: 2, traits: ["attack"], feature: "sawtooth-grapple", attacksCounted: 3,
            candidates: (fight, actor) => single(near(fight, actor)),
            score: (fight, actor, cand, state) => {
                const t = cand.targets[0];
                return R.strikeScore(fight, actor, a, t, state.attacksMade, state.actionsLeft) + R.strikeScore(fight, actor, b, t, state.attacksMade + 1, state.actionsLeft) + 0.25 * effectValue(fight, actor, t, { type: "condition", slug: "grabbed" });
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const open = R.offGuardTo(fight, actor, t, a);
                const landed = [a, b].map((w) => (isUp(t) ? R.rogueStrike(fight, actor, w, t) : null)).filter((r) => r?.degree >= 2).length;
                if (!open || !landed || !isUp(t)) return;
                const r = roll(fight, actor, "athletics", { ...against(t, "fortitude"), rollExtra: landed === 2 ? [] : mapExtra(actor.attacksMade), action: choice.action });
                actor.attacksMade += 1;
                if (r.degree >= 2) addCondition(t, { slug: r.degree === 3 ? "restrained" : "grabbed", source: actor.id, feature: "sawtooth-grapple", expiry: { of: actor.id, phase: "end", turns: 2 } });
            },
        });
    }
    if (cfg.thrown && R.has("ricochet-stance-rogue")) {
        // ricochet-stance-rogue.json (8th): a thrown weapon within its range increment comes back to the hand.
        out.push({
            id: "ricochet-stance-rogue", kind: "custom", cost: 1, traits: ["stance"], feature: "ricochet-stance-rogue",
            candidates: (fight, actor) => (R.mem(actor).ricochet ? [] : [{ targets: [] }]),
            score: (fight, actor) => 0.5 * threatPerAction(fight, actor),
            run: (fight, actor) => { R.mem(actor).ricochet = true; },
        });
    }
    if (cfg.thrown && R.has("bullseye")) {
        // bullseye.json (8th): the next throw this turn at +1 circumstance, past concealment and cover.
        out.push({
            id: "bullseye", kind: "custom", cost: 1, traits: ["concentrate"], feature: "bullseye",
            candidates: (fight, actor, state) => (R.mem(actor).bullseye || state.actionsLeft < 2 ? [] : single(near(fight, actor, cfg.thrown.range).filter((f) => distance(actor, f) > 5))),
            score: (fight, actor, cand, state) => {
                const t = cand.targets[0];
                const hard = concealmentDC(t, actor) > 0 || inFog(fight, t) || coverBetween(actor, t) > 0;
                return (hard ? 0.35 : 0.08) * Math.max(...strikes.filter((s) => s.thrown).map((s) => R.strikeScore(fight, actor, s, t, state.attacksMade, state.actionsLeft - 1)));
            },
            run: (fight, actor) => { R.mem(actor).bullseye = true; },
        });
    }
    if (cfg.haft) {
        // haft-striker-stance.json (4th): the haft Strikes too, 1d4 bludgeoning, agile, finesse, and stands for a second weapon.
        out.push({
            id: "haft-striker-stance", kind: "custom", cost: 1, traits: ["stance"], feature: "haft-striker-stance",
            candidates: (fight, actor) => (R.mem(actor).haft ? [] : [{ targets: [] }]),
            score: (fight, actor) => 0.35 * threatPerAction(fight, actor),
            run: (fight, actor) => { R.mem(actor).haft = true; },
        });
    }
    if (cfg.haft && R.has("haft-beatdown")) {
        // haft-beatdown.json (10th, 3 actions, once a minute): weapon and haft at the penalty as it stands, then both again at the next.
        const blows = [[main, 0], [cfg.haft, 0], [main, 2], [cfg.haft, 2]];
        out.push({
            id: "haft-beatdown", kind: "custom", cost: 3, traits: ["attack"], feature: "haft-beatdown", frequency: { per: "encounter", max: 1 }, attacksCounted: 4,
            candidates: (fight, actor) => (R.mem(actor).haft ? single(near(fight, actor, 5)) : []),
            score: (fight, actor, cand, state) => blows.reduce((s, [w, n]) => s + R.strikeScore(fight, actor, w, cand.targets[0], state.attacksMade + n, 3), 0),
            run: (fight, actor, choice) => {
                const made = actor.attacksMade;
                for (const [w, n] of blows) {
                    const t = isUp(choice.targets[0]) ? choice.targets[0] : near(fight, actor, 5)[0];
                    if (!t || !isUp(actor)) break;
                    actor.attacksMade = made + n;
                    R.rogueStrike(fight, actor, w, t);
                }
                actor.attacksMade = made + 4;
            },
        });
    }
    if (R.has("fantastic-leap") && !isRanged(main)) {
        // fantastic-leap.json (12th, 2 actions): a Long Jump (Athletics, DC 15; a failure is a 10-foot Leap) over what lies between, and a Strike where it lands.
        out.push({
            id: "fantastic-leap", kind: "custom", cost: 2, traits: ["attack", "move"], feature: "fantastic-leap",
            candidates: (fight, actor) => (free(actor) ? single(near(fight, actor, (actor.spec.speed ?? 25) + reachOf(actor)).filter((f) => !withinReach(actor, f, reachOf(actor)))) : []),
            score: (fight, actor, cand, state) => 0.85 * R.withMark(fight, actor, cand.targets[0], main, () => scoreOf(fight, actor, { action: R.adjust(fight, actor, main, cand.targets[0]), targets: cand.targets }, state)),
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const r = roll(fight, actor, "athletics", { target: null, dcBase: 15, dcDomains: [], action: choice.action });
                moveToward(fight, actor, t, r.degree >= 2 ? actor.spec.speed ?? 25 : 10, reachOf(actor));
                if (withinReach(actor, t, reachOf(actor))) R.rogueStrike(fight, actor, main, t);
            },
        });
    }
    const bow = strikes.find(isRanged);
    if (R.has("felling-shot") && bow) {
        // felling-shot.json (12th, 2 actions): a ranged Strike at an off-guard creature in the air; hit, Reflex against the class DC or it falls.
        const down = [{ type: "condition", slug: "prone" }];
        const fall = { id: "felling-shot", feature: "felling-shot", kind: "save", dc: "class", save: "reflex", effects: { failure: down, criticalFailure: down } };
        out.push({
            id: "felling-shot", kind: "custom", cost: 2, traits: ["attack"], feature: "felling-shot",
            candidates: (fight, actor) => single(near(fight, actor, bow.range).filter((f) => f.spec.flies && !f.conditions.has("prone") && R.offGuardTo(fight, actor, f, bow))),
            score: (fight, actor, cand, state) => {
                const t = cand.targets[0];
                const { p } = saveEV(fight, actor, fall, t);
                return R.strikeScore(fight, actor, bow, t, state.attacksMade, state.actionsLeft) + 0.6 * (p[0] + p[1]) * effectValue(fight, actor, t, { type: "condition", slug: "prone" });
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                if (R.rogueStrike(fight, actor, bow, t)?.degree >= 2 && isUp(t)) saveAction(fight, actor, { action: fall, targets: [t] });
            },
        });
    }
    if (R.has("perfect-distraction")) {
        // perfect-distraction.json (16th, once every 10 minutes): a decoy left behind and a Sneak: undetected by those it slips past.
        out.push({
            id: "perfect-distraction", kind: "custom", cost: 1, traits: ["move", "secret"], feature: "perfect-distraction",
            candidates: (fight, actor) => (R.mem(actor).decoy === false || actor.effects.some((e) => e.hidden) ? [] : [{ targets: [] }]),
            score: (fight, actor, cand, state) => {
                const foes = foesOf(fight, actor).filter(isUp);
                const t = [...foes].sort((a, b) => distance(actor, a) - distance(actor, b))[0];
                const unseen = foes.filter((f) => distance(actor, f) <= 30).reduce((s, f) => s + 0.25 * threatPerAction(fight, f), 0);
                const opening = t && state.actionsLeft >= 2 ? 0.8 * Math.max(0, best(fight, actor, t, state, 1, true) - best(fight, actor, t, state, 1, false)) : 0;
                return unseen + opening + (R.has("hidden-paragon") ? threatPerAction(fight, actor) : 0);
            },
            run: (fight, actor) => {
                R.mem(actor).decoy = false;
                slipAway(fight, actor, R, sneakPast(fight, actor, R));
            },
        });
    }
    return out;
}

export function extraPlugin(R, strikes, cfg) {
    const { level } = R;
    const melee = strikes.find((s) => !isRanged(s));
    /** A foe's action aimed at the rogue, met with what the rogue has read in it: Overextending Feint, Predictable!. */
    const guard = (owner, actor, action) => {
        const m = R.mem(owner);
        const over = m.overextended?.get(actor.id);
        const read = m.predicted?.id === actor.id ? m.predicted.v : 0;
        const attack = action.kind === "strike" || (action.traits ?? []).includes("attack");
        const modifiers = [];
        if (over && attack) {
            modifiers.push({ domains: ["ac"], value: 2, type: "untyped" });
            if (over === 1) m.overextended.delete(actor.id);
        }
        if (read) modifiers.push({ domains: [attack ? "ac" : "saving-throw"], value: read, type: "circumstance" });
        if (modifiers.length) addEffect(owner, { slug: "rogue-read", feature: over ? "overextending-feint" : "predictable", modifiers }, owner.id);
    };
    /** Where a flank on `foe` opens for the rogue: the square across it from an ally, if it stands free and in reach of a Stride. */
    const across = (fight, owner, foe) => {
        for (const a of alliesOf(fight, owner, false)) {
            if (!isUp(a) || !withinReach(a, foe, reachOf(a))) continue;
            const to = { x: 2 * foe.position.x - a.position.x, y: 2 * foe.position.y - a.position.y };
            if (Math.max(Math.abs(to.x - foe.position.x), Math.abs(to.y - foe.position.y)) > 5) continue;
            if (!fight.combatants.some((x) => isUp(x) && x !== owner && Math.abs(x.position.x - to.x) < 5 && Math.abs(x.position.y - to.y) < 5)) return to;
        }
        return null;
    };
    return {
        id: "rogue-extras",
        on: {
            encounterStart: ({ owner }) => { owner.memory.advised ??= new Set(); },
            turnStart: ({ owner, actor }) => { if (actor === owner) R.mem(owner).predicted = null; },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const m = R.mem(owner);
                if (actor === owner) {
                    // mobility.json (2nd): a Stride of half the Speed or less draws no reactions.
                    const to = action.id === "stride" && R.has("mobility") ? choice?.targets?.[0] : null;
                    if (to && distance(owner, to) - reachOf(owner) <= (owner.spec.speed ?? 25) / 2) addEffect(owner, { slug: "mobility", feature: "mobility", unanswered: ["move"] }, owner.id);
                    return;
                }
                if (actor.side === owner.side || !isUp(owner)) return;
                // stay-down.json (14th, reaction): a prone foe in reach Stands: Athletics against its Fortitude DC, and it stays down.
                if (R.has("stay-down") && action.id === "stand" && withinReach(owner, actor, reachOf(owner)) && R.reactionLeft(owner)) {
                    R.useReaction(owner);
                    if (R.rollSkill(fight, owner, { skill: "athletics", base: R.skills.athletics, ...against(actor, "fortitude") }).degree >= 2) choice.countered = true;
                    return;
                }
                if (!choice?.targets?.includes(owner)) return;
                guard(owner, actor, action);
                // reactive-distraction.json (20th, reaction): the decoy takes the blow, when the rogue's Sneak ends with cover or concealment.
                if (R.has("reactive-distraction") && m.decoy !== false && choice.targets.length === 1 && R.reactionLeft(owner) && (coverBetween(actor, owner) > 0 || inFog(fight, owner) || owner.effects.some((e) => e.concealed))) {
                    R.useReaction(owner);
                    m.decoy = false;
                    choice.countered = true;
                    slipAway(fight, owner, R, sneakPast(fight, owner, R));
                }
            },
            actionEnd: ({ owner }) => { owner.effects = owner.effects.filter((e) => !(["rogue-read", "mobility"].includes(e.slug) && e.source === owner.id)); },
            rollRolled: ({ fight, owner, roller, rolled, kind, degreeAt }) => {
                // inspired-stratagem.json (8th, reaction, once a day for each of five allies): an attack or a skill check rolled twice, the better kept. Read on one that has failed.
                if (!R.has("inspired-stratagem") || roller === owner || roller.side !== owner.side || roller.spec.companionOf || !["strike", "check"].includes(kind) || !isUp(owner) || degreeAt(rolled.die) > 1) return;
                const done = (owner.memory.advised ??= new Set());
                if (done.has(roller.id) || done.size >= 5 || !R.reactionLeft(owner)) return;
                R.useReaction(owner);
                done.add(roller.id);
                rolled.die = Math.max(rolled.die, fight.rng.die(20));
            },
            reacting: ({ fight, owner, actor, reaction }) => {
                // reactive-interference.json (12th, reaction): an adjacent foe's reaction is stopped: at once at the rogue's level or lower, else on a hit against its AC.
                if (!R.has("reactive-interference") || actor.side === owner.side || reaction.cancelled || !isUp(owner) || distance(owner, actor) > 5 || !R.reactionLeft(owner)) return;
                R.useReaction(owner);
                const ac = actor.spec.ac + stack(touching(modifiersOn(actor), DOMAINS.ac)).total;
                reaction.cancelled = actor.level <= level || strikes[0].attack + fight.rng.die(20) >= ac;
            },
            moved: ({ fight, owner, actor, from }) => {
                if (actor.side === owner.side || !isUp(owner) || !isUp(actor) || !free(owner) || !melee) return;
                const was = Math.max(Math.abs(from.x - owner.position.x), Math.abs(from.y - owner.position.y));
                const now = distance(owner, actor);
                const speed = owner.spec.speed ?? 25;
                // reactive-pursuit.json (4th, reaction): a foe that leaves the rogue's side is followed.
                if (R.has("reactive-pursuit") && was <= 5 && now > 5 && now <= speed + 5 && R.reactionLeft(owner)) {
                    R.useReaction(owner);
                    moveToward(null, owner, actor, speed, 5);
                } else if (R.has("swift-elusion") && was > 5 && now <= 5 && R.reactionLeft(owner) && !R.offGuardTo(fight, owner, actor, melee)) {
                    // swift-elusion.json (16th, reaction): a foe that comes beside the rogue: Acrobatics against its Reflex DC, and the rogue is across it from an ally.
                    const to = across(fight, owner, actor);
                    if (!to) return;
                    R.useReaction(owner);
                    if (R.rollSkill(fight, owner, { skill: "acrobatics", base: R.skills.acrobatics, ...against(actor, "reflex") }).degree >= 2) owner.position = to;
                }
            },
            strike: ({ owner, actor, target, action, degree }) => {
                if (actor !== owner) return;
                const m = R.mem(owner);
                if (isRanged(action)) m.bullseye = false;
                // clever-gambit.json (2nd, reaction): a critical hit on a creature identified lets the rogue Stride clear of it; taken as its turn ends, so the foe must come after it.
                if (R.has("clever-gambit") && degree === 3 && m.identified.has(target) && isUp(target) && m.inTurn && owner.actionsLeft <= 0 && free(owner) && distance(owner, target) <= 5 && R.reactionLeft(owner)) {
                    R.useReaction(owner);
                    retreat(null, owner, target, owner.spec.speed ?? 25);
                }
            },
            turnEnd: ({ fight, owner, actor }) => {
                // cognitive-loophole.json (16th, reaction): as the turn ends, one mental effect on the rogue is set aside until the end of its next turn; read as ended.
                if (actor !== owner || !R.has("cognitive-loophole") || !isUp(owner) || !R.reactionLeft(owner)) return;
                const slug = ["confused", "fleeing", "controlled", "stupefied", "frightened"].find((s) => { const x = owner.conditions.get(s); return x && fight.byId.get(x.source)?.side !== owner.side && (s !== "frightened" || x.value >= 2); });
                if (!slug) return;
                R.useReaction(owner);
                removeCondition(owner, slug);
            },
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                // sanguine-evasion.json (18th, reaction): not wounded, and brought to 0: a red mist at 1 Hit Point that drifts off; an action to take its form back, and wounded 1.
                if (!R.has("sanguine-evasion") || target !== owner || !actor || actor.side === owner.side || !isUp(owner) || hit.amount < owner.hp + owner.temp || valueOf(owner, "wounded") > 0 || !R.reactionLeft(owner)) return;
                R.useReaction(owner);
                const saved = hit.amount - (owner.hp + owner.temp - 1);
                hit.amount -= saved;
                fight.telemetry.add(owner.seat, "mitigated", saved, "sanguine-evasion");
                addCondition(owner, { slug: "wounded", value: 1 });
                addCondition(owner, { slug: "stunned", value: 1, source: owner.id });
                retreat(null, owner, actor, owner.spec.speed ?? 25);
            },
            damage: ({ fight, owner, target }) => {
                // tricksters-ace.json (18th, reaction, once a day): the trigger written is falling under a third of its Hit Points; the spell, a 4th-rank Heal.
                if (!R.has("tricksters-ace") || target !== owner || !isUp(owner) || owner.hp > owner.maxHp / 3 || owner.dayUsed.get("tricksters-ace") || !R.reactionLeft(owner)) return;
                R.useReaction(owner);
                owner.dayUsed.set("tricksters-ace", 1);
                heal(fight, owner, owner, rollFormula("4d8+32", fight.rng), "tricksters-ace");
            },
        },
    };
}

const DAZED = [{ type: "condition", slug: "stupefied", value: 1, duration: { turns: 2, phase: "end", of: "actor" } }];
/** twin-distraction.json (4th): both of Twin Feint's Strikes landing, Will against the class DC or stupefied 1 to the end of the rogue's next turn. */
export const TWIN_DISTRACTION = { id: "twin-distraction", feature: "twin-distraction", kind: "save", dc: "class", save: "will", effects: { failure: DAZED, criticalFailure: DAZED } };
