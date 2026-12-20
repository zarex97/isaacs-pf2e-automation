/**
 * A draft on a real class (#354): its spec with the feature in it, played by the normal policy, which uses it when it looks worth more
 * than anything else it could do.
 *
 *   withDraft(spec, draft) → spec
 *   unplayable(draft) → reasons[]        what the engine is not told, beside what checkDraft lists
 *
 * - What costs actions, or nothing and no trigger, is an action: weighed by its degrees' odds and what each lays on. One that makes a
 *   Strike is its user's own Strikes with the draft on them.
 * - A reaction, or a free thing with a trigger, answers its moment by itself, as any reaction here does.
 * - A passive or a stance is on from the first roll.
 * - What a save or a check always does (`effects`) it does on a failed save, damage being a basic save's, or on a successful check.
 */
import { applyEffects, areaTargets, checkAction, heal, saveAction, strike } from "../engine/actions.mjs";
import { checkOdds, saveEV, strikeOutlook } from "../engine/ev.mjs";
import { inReach } from "../engine/grid.mjs";
import { distance, foesOf, isSpellAction, isUp, reachOf } from "../engine/state.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { DEGREES as NAMES, FAILURE, SUCCESS } from "../rules/degree.mjs";
import { ATOMS } from "../atoms/probe.mjs";
import { buffValue, effectValue, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { atomsOfEffect } from "./draft.mjs";

const FOE = new Set(["condition", "damage", "persistent", "push"]);
const TIMED = new Set([...FOE, "heal", "temp", "effect", "actions", "reroll"]);
const GAP = { once: Infinity, other: 2, round: 1 };
const average = (e) => averageOf(String(e.formula ?? e.amount ?? 0));
const always = (draft) => draft.passive || draft.stance;

export function unplayable(draft) {
    const list = [...(draft.effects ?? []), ...Object.values(draft.outcomes ?? {}).flat()];
    const out = [];
    for (const e of list) {
        if (!always(draft) && !TIMED.has(e.type)) out.push(`${e.type} for a while: the engine plays it only when it is always on`);
        if (always(draft) && !draft.trigger && TIMED.has(e.type) && e.type !== "reroll" && !(e.type === "effect" && e.self)) out.push(`${e.type} from something always on: it needs a trigger`);
    }
    return [...new Set(out)];
}

/** What one effect is worth on `t` to its user's side, as the policy weighs its like. */
function worthOf(fight, actor, t, e, draft) {
    switch (e.type) {
        case "damage": return Math.min(t.hp + t.temp, average(e));
        // As it weighs the riders of every other action (greedy.mjs), so that a draft is chosen neither more nor less than a feat that does the same.
        case "condition": case "persistent": case "push": return effectValue(fight, actor, t, { ...e, self: false, duration: e.duration ?? { turns: Math.min(3, turnsOf(draft)) } });
        case "heal": return t.hp < t.maxHp ? scoreOf(fight, actor, { action: { kind: "heal", formula: String(e.formula) }, targets: [t] }) : 0;
        case "temp": return 0.5 * Math.max(0, average(e) - t.temp);
        case "effect": return buffValue(fight, actor, { effect: { ...e.effect, duration: { turns: turnsOf(draft) } } }, [t]);
        case "actions": return (e.value ?? 1) * threatPerAction(fight, actor);
        default: return 0;
    }
}

const turnsOf = (draft) => (draft.duration === "fight" ? 99 : draft.duration ?? 1);

/** What wears off by itself keeps to its own time, unless the draft says how long. */
const wears = (e, draft) => draft.duration == null && ["frightened", "stunned"].includes(e.slug);

function land(fight, actor, t, e, draft, action) {
    const duration = { turns: turnsOf(draft), phase: "start", of: "actor" };
    if (e.type === "heal") heal(fight, actor, t, rollFormula(String(e.formula), fight.rng), draft.name);
    else if (e.type === "temp") t.temp = Math.max(t.temp, Math.floor(rollFormula(String(e.formula ?? e.amount), fight.rng)));
    else if (e.type === "actions") t.actionsLeft += e.value ?? 1;
    else if (e.type === "effect") applyEffects(fight, actor, t, [{ type: "effect", effect: { slug: `draft:${draft.name}`, ...e.effect, duration } }], draft.name, action);
    else if (e.type !== "reroll") applyEffects(fight, actor, t, [e.type === "condition" && !wears(e, draft) ? { ...e, self: false, duration: e.duration ?? duration } : { ...e, self: false }], draft.name, action);
}

/** Its area as the engine's: `"15-foot cone"`. */
function areaOf(draft) {
    const m = /^(\d+)-foot (burst|emanation|cone|line)$/.exec(draft.area ?? (typeof draft.targets === "string" ? draft.targets : ""));
    return m ? { type: m[2], size: Number(m[1]) } : null;
}

export function withDraft(spec, draft) {
    const effects = draft.effects ?? [];
    const label = { draft: JSON.stringify(draft) };
    let out = { ...spec, ...label, skills: { ...(spec.skills ?? {}), draft: (spec.classDC ?? spec.spellDC ?? 10) - 10 } };
    if (always(draft) && !draft.trigger) {
        for (const e of effects) {
            // Its own bonuses keep their type, so that they stack, or do not, as they would in play.
            if (e.type === "effect" && e.self) out = { ...out, standing: [...(out.standing ?? []), { slug: `draft:${draft.name}`, feature: draft.name, ...e.effect }] };
            else if (e.type !== "reroll") for (const a of [].concat(atomsOfEffect(e, { level: spec.level }))) if (ATOMS[a.atom]?.put) out = ATOMS[a.atom].put(out, a.size);
        }
        if (!effects.some((e) => e.type === "reroll")) return out;
    }

    const state = (c) => ((c.memory.drafts ??= {})[draft.name] ??= { next: 1 });
    const ready = (fight, c) => fight.round >= state(c).next;
    const spend = (fight, c) => { state(c).next = fight.round + (GAP[draft.limit ?? (always(draft) ? "round" : "once")] ?? Infinity); };
    const area = areaOf(draft);
    const range = draft.range ?? 30;
    const many = typeof draft.targets === "number" ? draft.targets : 1;
    const by = (degree) => draft.outcomes?.[NAMES[degree]] ?? [];
    const delivery = draft.delivery ?? "auto";
    const damage = effects.filter((e) => e.type === "damage");
    const roll = {
        id: `draft:${draft.name}`, feature: draft.name, traits: draft.traits ?? [], range, ...(area ? { area } : {}),
        ...(delivery === "save" ? { kind: "save", dc: spec.spellDC && (draft.traits ?? []).some((t) => ["spell", "cantrip"].includes(t)) ? "spell" : "class", save: draft.save, basic: true, ...(damage.length ? { damage: damage.map((e) => ({ formula: e.formula, type: e.damageType ?? "untyped" })) } : {}) } : {}),
        ...(delivery === "check" ? { kind: "check", skill: "draft", against: draft.save ?? "will" } : {}),
    };
    /** What lands on a foe at a degree: the outcome written for it, and what always happens where it lands at all. */
    const onFoe = (degree) => {
        const lands = delivery === "save" ? degree <= FAILURE : degree >= SUCCESS;
        const plain = effects.filter((e) => !e.self && FOE.has(e.type) && !(delivery === "save" && e.type === "damage"));
        return [...(delivery === "auto" || lands ? plain : []), ...by(degree).filter((e) => !e.self && FOE.has(e.type))];
    };
    const kind = (want) => (e) => (e.self ? "self" : FOE.has(e.type) ? "foe" : "ally") === want;
    const all = [...effects, ...Object.values(draft.outcomes ?? {}).flat()];
    const hits = all.some(kind("foe")) || delivery === "strike";
    const helps = effects.filter(kind("ally"));
    const own = effects.filter(kind("self"));

    const alliesFor = (fight, actor) => {
        const near = fight.combatants.filter((c) => c.side === actor.side && !c.dead && (helps.some((e) => e.type === "heal") || isUp(c)) && distance(actor, c) <= (area ? area.size : range));
        if (area) return near;
        return near.filter((c) => c !== actor || helps.every((e) => ["heal", "temp"].includes(e.type))).map((t) => ({ t, w: helps.reduce((s, e) => s + worthOf(fight, actor, t, e, draft), 0) })).filter((x) => x.w > 0).sort((a, b) => b.w - a.w).slice(0, many).map((x) => x.t);
    };
    const helpWorth = (fight, actor, allies) => helps.reduce((s, e) => s + allies.reduce((x, t) => x + worthOf(fight, actor, t, e, draft), 0), 0) + own.reduce((s, e) => s + worthOf(fight, actor, actor, e, draft), 0);
    const listWorth = (fight, actor, t, list) => list.reduce((s, e) => s + worthOf(fight, actor, t, e, draft), 0);
    /** A Strike it makes is the best plain one its user has. */
    const strikes = spec.actions.filter((a) => a.kind === "strike" && (a.cost ?? 1) === 1 && !a.resource && !a.frequency && !a.spell);
    const foeWorth = (fight, actor, t, made, blow) => {
        if (delivery === "auto") return listWorth(fight, actor, t, onFoe(SUCCESS));
        const extra = delivery === "save" ? saveEV(fight, actor, roll, t) : delivery === "strike" ? strikeOutlook(fight, actor, blow, t, { attacksMade: made }) : { p: checkOdds(fight, actor, roll, t) };
        const base = delivery === "strike" ? scoreOf(fight, actor, { action: blow, targets: [t] }, { ...actor, attacksMade: made }) : extra.ev ?? 0;
        return base + extra.p.reduce((s, p, d) => s + p * listWorth(fight, actor, t, onFoe(d)), 0);
    };
    /** Everything it does, to these. */
    const use = (fight, actor, { foes = [], allies = [], blow = null, reaction = false }) => {
        spend(fight, actor);
        if (delivery === "auto") for (const t of foes) for (const e of onFoe(SUCCESS)) land(fight, actor, t, e, draft, roll);
        else if (delivery === "save" && foes.length) {
            const up = foes.filter(isUp);
            saveAction(fight, actor, { action: roll, targets: up }).forEach((r, i) => { for (const e of onFoe(r.degree)) if (!up[i].dead) land(fight, actor, up[i], e, draft, roll); });
        } else for (const t of foes) {
            const r = delivery === "strike" ? strike(fight, actor, { action: { ...blow, feature: draft.name }, targets: [t] }, reaction ? { attacksMade: 0, reaction: true } : {}) : checkAction(fight, actor, { action: roll, targets: [t] });
            if (r && r.degree >= 0 && !t.dead) for (const e of onFoe(r.degree)) land(fight, actor, t, e, draft, roll);
        }
        for (const t of allies) for (const e of helps) land(fight, actor, t, e, draft, roll);
        for (const e of own) land(fight, actor, actor, e, draft, roll);
    };

    const plugin = { id: `draft:${draft.name}`, on: { encounterStart: ({ owner }) => { if (owner.memory.drafts) delete owner.memory.drafts[draft.name]; } } };
    if (all.some((e) => e.type === "reroll")) {
        plugin.on.rollRolled = ({ fight, owner, roller, rolled, kind: what, degreeAt }) => {
            if (what !== "strike" || roller !== owner || !ready(fight, owner) || degreeAt(rolled.die) > FAILURE || (draft.cost === "reaction" && owner.reactionUsed)) return;
            spend(fight, owner);
            if (draft.cost === "reaction") owner.reactionUsed = true;
            rolled.by = draft.name;
            rolled.die = fight.rng.die(20);
        };
        return { ...out, plugins: [...(out.plugins ?? []), plugin] };
    }
    if (draft.trigger || draft.cost === "reaction") {
        /** Its moment has come: `foe` is who brought it about, `ally` whom it befell. */
        const answer = (fight, owner, { foe = null, ally = null } = {}) => {
            if (!isUp(owner) || !ready(fight, owner) || (draft.cost === "reaction" && owner.reactionUsed)) return;
            const near = foesOf(fight, owner).filter((f) => isUp(f) && distance(owner, f) <= range);
            const aim = foe && isUp(foe) ? foe : near.sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a))[0];
            const foes = !hits || !aim ? [] : area ? areaTargets(fight, owner, { area }, aim) : [aim, ...near.filter((f) => f !== aim)].slice(0, many);
            const blow = delivery === "strike" && foes[0] ? strikes.find((a) => inReach(owner, foes[0], a.reach ?? 5) || (a.range && distance(owner, foes[0]) <= a.range)) : null;
            if ((hits && !foes.length) || (delivery === "strike" && !blow)) return;
            const allies = helps.length ? (ally && !area && distance(owner, ally) <= range ? [ally] : alliesFor(fight, owner)) : [];
            if (helps.length && !allies.length && !hits && !own.length) return;
            if (foes.reduce((s, t) => s + foeWorth(fight, owner, t, 0, blow), 0) + helpWorth(fight, owner, allies) <= 0) return;
            if (draft.cost === "reaction") owner.reactionUsed = true;
            use(fight, owner, { foes: delivery === "strike" ? foes.slice(0, 1) : foes, allies, blow, reaction: true });
        };
        const at = (o, c, from) => inReach(o, from ? { spec: c.spec, position: from } : c, Math.max(5, reachOf(o)));
        Object.assign(plugin.on, {
            "own hit": { strike: ({ fight, owner, actor, target, degree }) => { if (actor === owner && degree >= SUCCESS) answer(fight, owner, { foe: target }); } },
            "own failed roll": { strike: ({ fight, owner, actor, target, degree }) => { if (actor === owner && degree < SUCCESS) answer(fight, owner, { foe: target }); } },
            "ally hit": { strike: ({ fight, owner, actor, target, degree }) => { if (target !== owner && target.side === owner.side && actor.side !== owner.side && degree >= SUCCESS) answer(fight, owner, { foe: actor, ally: target }); } },
            "ally down": { downed: ({ fight, owner, actor, target }) => { if (target !== owner && target.side === owner.side) answer(fight, owner, { foe: actor?.side !== owner.side ? actor : null, ally: target }); } },
            "enemy enters reach": { moved: ({ fight, owner, actor, from }) => { if (actor.side !== owner.side && at(owner, actor) && !at(owner, actor, from)) answer(fight, owner, { foe: actor }); } },
            "enemy leaves reach": { moved: ({ fight, owner, actor, from }) => { if (actor.side !== owner.side && !at(owner, actor) && at(owner, actor, from)) answer(fight, owner, { foe: actor }); } },
            "enemy casts": { actionStart: ({ fight, owner, actor, action }) => { if (actor.side !== owner.side && isSpellAction(action)) answer(fight, owner, { foe: actor }); } },
            "turn start": { turnStart: ({ fight, owner, actor }) => { if (actor === owner) answer(fight, owner); } },
            "turn end": { turnEnd: ({ fight, owner, actor }) => { if (actor === owner) answer(fight, owner); } },
        }[draft.trigger ?? "own hit"]);
        return { ...out, plugins: [...(out.plugins ?? []), plugin] };
    }

    if (delivery === "strike") {
        // Its Strike is each of its user's own with the draft on it, so that the penalty, a Rage it needs and the turn's plan read it as any other.
        const timed = (e) => (e.type === "condition" && !wears(e, draft) ? { ...e, duration: e.duration ?? { turns: turnsOf(draft), phase: "start", of: "actor" } } : e);
        const each = strikes.map((blow) => ({
            ...blow, id: `draft:${draft.name}:${blow.id}`, name: draft.name, feature: draft.name, cost: draft.cost ?? 1, traits: [...(blow.traits ?? []), ...(draft.traits ?? [])], draft: draft.name,
            effects: Object.fromEntries(NAMES.map((name, d) => [name, [...[].concat(blow.effects?.[name] ?? []), ...onFoe(d).map(timed)]])),
        }));
        const policy = spec.policy;
        const before = policy?.score;
        Object.assign(plugin.on, {
            actionStart: ({ fight, owner, actor, action }) => { if (actor === owner && action.draft === draft.name) spend(fight, owner); },
            strike: ({ fight, owner, actor, action, degree }) => {
                if (actor !== owner || action.draft !== draft.name || degree < SUCCESS) return;
                for (const t of helps.length ? alliesFor(fight, owner) : []) for (const e of helps) land(fight, owner, t, e, draft, action);
                for (const e of own) land(fight, owner, owner, e, draft, action);
            },
        });
        const score = (cand, ctx) => {
            const own = before?.(cand, ctx);
            if (cand.action.draft !== draft.name) return own;
            if (!ready(ctx.fight, ctx.actor)) return 0;
            const base = Number.isFinite(own) ? own : ctx.base;
            // A Strike its class rules out (a form not held, no Rage) is ruled out with the draft on it too.
            if (!base) return 0;
            const { p } = strikeOutlook(ctx.fight, ctx.actor, cand.action, cand.targets[0], { attacksMade: ctx.state?.attacksMade ?? ctx.actor.attacksMade });
            return base + p.reduce((s, x, d) => s + x * listWorth(ctx.fight, ctx.actor, cand.targets[0], onFoe(d)), 0) + (p[2] + p[3]) * helpWorth(ctx.fight, ctx.actor, helps.length ? alliesFor(ctx.fight, ctx.actor) : []);
        };
        return { ...out, actions: [...out.actions, ...each], plugins: [...(out.plugins ?? []), plugin], policy: { ...(policy ?? {}), score } };
    }

    const action = {
        id: `draft:${draft.name}`, name: draft.name, feature: draft.name, kind: "custom", cost: draft.cost ?? 0, traits: draft.traits ?? [],
        candidates: (fight, actor) => {
            if (!ready(fight, actor)) return [];
            const allies = helps.length ? alliesFor(fight, actor) : [];
            if (!hits) return allies.length || own.length ? [{ targets: allies.length ? allies : [actor], allies }] : [];
            const near = foesOf(fight, actor).filter(isUp);
            if (area?.type === "emanation") { const foes = areaTargets(fight, actor, { area }, null); return foes.length ? [{ targets: foes, allies }] : []; }
            const within = near.filter((f) => distance(actor, f) <= (area && area.type !== "burst" ? area.size : range));
            return within.map((f) => ({ targets: area ? areaTargets(fight, actor, { area }, f) : [f, ...within.filter((x) => x !== f)].slice(0, many), allies })).filter((c) => c.targets.length);
        },
        score: (fight, actor, cand, st) => (hits ? cand.targets.reduce((s, t) => s + foeWorth(fight, actor, t, st?.attacksMade ?? actor.attacksMade), 0) : 0) + helpWorth(fight, actor, cand.allies ?? []),
        run: (fight, actor, choice) => use(fight, actor, { foes: hits ? choice.targets : [], allies: choice.allies ?? [] }),
    };
    return { ...out, actions: [...out.actions, action], plugins: [...(out.plugins ?? []), plugin] };
}
