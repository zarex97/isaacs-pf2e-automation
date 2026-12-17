/**
 * What a Roster creature's abilities do, read from their names and texts (#209): Monster Core's glossary abilities, and
 * any save whose outcomes the text spells out degree by degree. `sim/bestiary.mjs` asks `readAbility` for each ability
 * it does not read itself, and gets `{ action?, plugin?, plugins?, strikes?(strike), spec? }` or null.
 *
 * Left out, and so unmodelled: what depends on terrain, water, sight lines or another creature's special state.
 */
import { applyEffects, checkSetup, dealDamage, saveAction, strike as strikeRun } from "../engine/actions.mjs";
import { resolveRoll } from "../engine/resolve.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, reachOf } from "../engine/state.mjs";
import { checkOdds, strikeEV } from "../engine/ev.mjs";
import { inArea, inReach, moveToward } from "../engine/grid.mjs";
import { effectValue, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { cannotMove } from "../rules/conditions.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../rules/degree.mjs";

const slugOf = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The text with its links read as their names, its rolls left as they are. */
export const plain = (text = "") => text
    .replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g, (_, name, label) => label ?? name)
    .replace(/\[\[\/[^\]]*\]\](?:\{([^}]*)\})?/g, (_, label) => label ?? "")
    .replace(/@Localize\[[^\]]*\]/g, "");

/* ------------------------------------------------------------------------------------------------ */
/*  Outcomes by degree                                                                               */
/* ------------------------------------------------------------------------------------------------ */

const LASTING = ["blinded", "clumsy", "confused", "dazzled", "deafened", "enfeebled", "fascinated", "fatigued", "fleeing", "immobilized", "off-guard", "paralyzed", "petrified", "restrained", "slowed", "stupefied"];
const PLAIN = ["frightened", "sickened", "stunned", "drained", "doomed", "prone", "grabbed"];

/** How long a piece of text says its condition lasts: turns, or null for the rest of the fight. */
function turnsOf(text) {
    const m = /for (?:1d4|(\d+)|one) rounds?/i.exec(text);
    if (m) return /1d4/.test(m[0]) ? 2 : Number(m[1] ?? 1);
    if (/until the (?:end|start|beginning) of (?:its|their|the [\w' -]+?) next turn/i.test(text)) return 1;
    if (/for (?:1|one) minute/i.test(text)) return 10;
    return null;
}

/** The conditions a sentence imposes, with their durations. */
export function conditionsIn(text) {
    const out = [];
    const low = plain(text).toLowerCase().replace(/stupefed/g, "stupefied");
    const turns = turnsOf(low);
    for (const slug of [...LASTING, ...PLAIN]) {
        const m = new RegExp(`(no longer|isn't|not|recovers? from(?: being)?|if (?:it's|it is|already)) ${slug}|\\b${slug}\\b(?: (\\d))?`).exec(low);
        if (!m || m[1]) continue;
        out.push({ type: "condition", slug, value: Number(m[2] ?? 1), ...(LASTING.includes(slug) && turns ? { duration: { turns, phase: "start" } } : {}) });
    }
    return out;
}

const DEGREE_KEY = { "Critical Success": "criticalSuccess", Success: "success", Failure: "failure", "Critical Failure": "criticalFailure" };

/** Conditions worth a save of their own every round, when the text gives one. */
const SAVED_OFF = new Set(["blinded", "confused", "fleeing", "paralyzed", "petrified", "fascinated", "stupefied", "slowed"]);

/** "It can attempt a new save at the end of each of its turns": its lasting conditions become an affliction of one stage that a success ends. */
function savedEachRound(effects, text, { save, dc, id }) {
    if (!/new (?:@Check\[[^\]]*\] ?)?(?:\w+ )?sav(?:e|ing throw)[^.]*(?:end|start) of each|(?:end|start) of each of (?:its|their) turns?[^.]*(?:new |attempt )/i.test(text)) return effects;
    const held = effects.filter((e) => SAVED_OFF.has(e.slug));
    if (!held.length) return effects;
    const rest = effects.filter((e) => !held.includes(e));
    const longest = Math.max(...held.map((e) => e.duration?.turns ?? 10));
    return [...rest, { type: "affliction", sure: 1, affliction: { slug: id, name: id, feature: id, save, dc, maxRounds: longest, traits: ["roster"], stages: [{ conditions: held.map(({ slug, value }) => ({ slug, value })), rounds: 1 }] } }];
}

/**
 * `{ failure: [effects], … }` from "Success … Failure … Critical Failure …", or from "must succeed at a save or become X".
 * Null when it names none. `check` ({ save, dc, id }) lets a condition the text has saved against each round be one.
 */
export function outcomesOf(raw, check = null) {
    const out = readOutcomes(raw);
    if (out && check?.save) for (const k of Object.keys(out)) out[k] = savedEachRound(out[k], plain(raw), check);
    return out;
}

function readOutcomes(raw) {
    const text = plain(raw);
    const parts = text.split(/\b(Critical Success|Critical Failure|Success|Failure)\b(?= (?:The|As|It|If|They|A|An|Each|For|Whenever)\b)/);
    const out = {};
    if (parts.length >= 3) {
        for (let i = 1; i < parts.length; i += 2) {
            const key = DEGREE_KEY[parts[i]];
            const said = parts[i + 1];
            const like = /^ As (success|failure)/i.exec(said)?.[1].toLowerCase();
            const own = conditionsIn(said);
            const base = like ? (out[like] ?? []).filter((e) => !own.some((x) => x.slug === e.slug)) : [];
            const all = [...base, ...own];
            if (all.length) out[key] = all;
        }
    } else {
        const m = /(?:must (?:succeed|attempt|make)|unless (?:it|they) succeeds?)[^.]*@Check\[[^\]]*\][^.]*?\b(?:or|be|become)\b([^.]*)\./i.exec(text) ?? /(?:is|becomes?) ([^.]*?) unless (?:it|they) succeeds?/i.exec(text);
        const effects = m ? conditionsIn(m[1]) : [];
        if (effects.length) out.failure = out.criticalFailure = effects;
    }
    return Object.keys(out).length ? out : null;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Swallowed creatures                                                                              */
/* ------------------------------------------------------------------------------------------------ */

const SIZES = ["tiny", "sm", "med", "lg", "huge", "grg"];
const WORD = { tiny: 0, small: 1, medium: 2, large: 3, huge: 4, gargantuan: 5 };
const sizeOf = (c) => Math.max(0, SIZES.indexOf(c.spec.size ?? "med"));

/** Let `c` out: alive, where it was. */
function release(c) {
    const by = c.inside;
    c.inside = null;
    for (const s of ["grabbed", "slowed", "restrained"]) if (c.conditions.get(s)?.source === by?.id) c.conditions.delete(s);
}

/**
 * Swallow Whole (the glossary): an Athletics check against the Reflex DC of a creature it has grabbed. Inside, it is
 * grabbed and slowed 1, takes the listed damage now and as each of its turns ends, and reaches nothing but its swallower
 * (engine/state.mjs `foesOf`). It is out when it Escapes, when one blow of its own deals the Rupture value, or when the
 * swallower dies. One creature at a time.
 */
function swallowWhole(a, c) {
    const text = plain(a.text);
    const dmg = /@Damage\[\(?([0-9d+\- ]+)\)?\[([a-z]+)/.exec(text);
    const rupture = Number(/Rupture (\d+)/i.exec(text)?.[1] ?? Infinity);
    if (!dmg) return null;
    const most = WORD[/(tiny|small|medium|large|huge|gargantuan)/i.exec(text)?.[1]?.toLowerCase()] ?? 2;
    const [formula, type] = [dmg[1].replace(/\s+/g, ""), dmg[2]];
    const check = { id: "swallow-whole", skill: "athletics", against: "reflex", traits: [] };
    const held = (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && !f.inside && sizeOf(f) <= most && ["grabbed", "restrained"].some((s) => f.conditions.get(s)?.source === actor.id));
    const digest = (fight, owner, t) => dealDamage(fight, { actor: owner, target: t, byType: new Map([[type, rollFormula(formula, fight.rng)]]), feature: "swallow-whole" });
    return {
        action: {
            id: "swallow-whole", name: "Swallow Whole", kind: "custom", cost: 1, traits: ["attack"],
            candidates: (fight, actor) => (fight.combatants.some((x) => x.inside === actor) ? [] : held(fight, actor).map((t) => ({ targets: [t] }))),
            score: (fight, actor, cand, state) => {
                const t = cand.targets[0];
                const p = checkOdds(fight, actor, check, t, { attacksMade: state.attacksMade });
                return (p[2] + p[3]) * (2.5 * averageOf(formula) + 2 * effectValue(fight, actor, t, { type: "condition", slug: "slowed", value: 1 }));
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const r = resolveRoll(fight, { ...checkSetup(fight, actor, { ...check, traits: ["attack"] }, t), actor, kind: "check", value: () => 0 });
                actor.attacksMade += 1;
                if (r.degree < SUCCESS || !isUp(t)) return;
                t.inside = actor;
                applyEffects(fight, actor, t, [{ type: "condition", slug: "grabbed" }, { type: "condition", slug: "slowed", value: 1 }], "swallow-whole");
                digest(fight, actor, t);
            },
        },
        plugin: { id: `swallow-whole-${c.id}`, on: {
            turnEnd: ({ fight, actor, owner }) => { if (actor.inside === owner && isUp(owner) && !actor.dead) digest(fight, owner, actor); },
            damage: ({ actor, target, owner, amount }) => { if (target === owner && actor?.inside === owner && amount >= rupture) release(actor); },
            escape: ({ actor, owner, degree }) => { if (actor.inside === owner && degree >= SUCCESS) release(actor); },
            died: ({ fight, target, owner }) => { if (target === owner) for (const x of fight.combatants) if (x.inside === owner) release(x); },
            encounterEnd: ({ fight, owner }) => { for (const x of fight.combatants) if (x.inside === owner) release(x); },
        } },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The glossary's others                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/** Rend: its Strike's damage again, after two hits in a row with it on the same enemy. */
function rend(a, strikes) {
    const named = /([A-Za-z]+)/.exec(plain(a.text))?.[1]?.toLowerCase();
    const s = strikes.find((x) => named && x.name.toLowerCase().includes(named)) ?? null;
    if (!s) return null;
    return {
        action: {
            id: "rend", name: "Rend", kind: "custom", cost: 1, traits: [],
            candidates: (fight, actor) => (actor.memory.rend?.n >= 2 && actor.memory.rend.round === fight.round && isUp(actor.memory.rend.target) ? [{ targets: [actor.memory.rend.target] }] : []),
            score: (fight, actor, cand) => Math.min(cand.targets[0].hp, averageOf(s.damage)),
            run: (fight, actor, choice) => {
                actor.memory.rend = null;
                dealDamage(fight, { actor, target: choice.targets[0], byType: new Map([[s.type, rollFormula(s.damage, fight.rng)]]), physical: true, feature: "rend" });
            },
        },
        plugin: { id: "rend", on: { strike: ({ fight, actor, owner, target, action, degree }) => {
            if (actor !== owner) return;
            const m = owner.memory.rend;
            if (action.name !== s.name || degree < SUCCESS) owner.memory.rend = null;
            else owner.memory.rend = { n: m && m.target === target && m.round === fight.round ? m.n + 1 : 1, target, round: fight.round };
        } } },
    };
}

/** Foes standing on the way to a point within `feet`, the creature's own width across. */
function onTheWay(fight, actor, to, feet) {
    const line = { type: "line", from: actor, toward: { x: to.position.x + 2.5, y: to.position.y + 2.5 }, size: feet };
    return foesOf(fight, actor).filter((f) => isUp(f) && (f === to || inArea(line, f)));
}

/** Trample (3 actions: the listed Strike's damage, basic Reflex) and Engulf (its own damage; a failure is grabbed and slowed 1): up to twice its Speed, through those in the way. */
function runOver(a, c, strikes, rolls) {
    const text = plain(a.text);
    const engulf = /^engulf/i.test(a.name);
    const most = WORD[/(tiny|small|medium|large|huge|gargantuan)/i.exec(text)?.[1]?.toLowerCase()] ?? Math.max(1, SIZES.indexOf(c.size));
    if (!rolls.save) return null;
    const named = strikes.find((s) => text.toLowerCase().includes(s.name.toLowerCase())) ?? strikes.find((s) => !isRanged(s));
    const damage = engulf ? rolls.damage[0]?.formula : named?.damage;
    const type = engulf ? rolls.damage[0]?.type : named?.type;
    if (!damage) return null;
    const stuck = [{ type: "condition", slug: "grabbed", duration: { phase: "end", turns: 2 } }, { type: "condition", slug: "slowed", value: 1, duration: { phase: "end", turns: 2 } }];
    const save = { id: slugOf(a.name), name: a.name, feature: slugOf(a.name), kind: "save", save: rolls.save.save, dc: rolls.save.dc, basic: true, damage, type, ...(engulf ? { effects: { failure: stuck, criticalFailure: stuck } } : {}) };
    const feet = 2 * (c.speed || 25);
    return { action: {
        id: slugOf(a.name), name: a.name, kind: "custom", cost: a.actions ?? (engulf ? 2 : 3), traits: ["move"],
        candidates: (fight, actor) => {
            if (cannotMove(actor)) return [];
            return foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= feet && sizeOf(f) <= most).map((f) => ({ targets: onTheWay(fight, actor, f, feet).filter((x) => sizeOf(x) <= most), to: f }));
        },
        score: (fight, actor, cand) => cand.targets.reduce((s, t) => s + scoreOf(fight, actor, { action: save, targets: [t] }, { attacksMade: 0, actionsLeft: 3 }), 0),
        run: (fight, actor, choice) => {
            moveToward(fight, actor, choice.to, feet, 5);
            saveAction(fight, actor, { action: save, targets: choice.targets });
        },
    } };
}

/** A Stride and a Strike at its end, for one action (Pounce, and two-action charges with a bonus to the damage unread). */
function leapAt(a, c, strikes) {
    const text = plain(a.text).toLowerCase();
    const s = strikes.find((x) => !isRanged(x) && text.includes(`${x.name.toLowerCase()} strike`)) ?? strikes.find((x) => !isRanged(x));
    if (!s) return null;
    const feet = (c.speed || 25) * (/strides? twice|up to (?:double|twice) its speed/.test(text) ? 2 : 1);
    return { action: {
        id: slugOf(a.name), name: a.name, kind: "custom", cost: a.actions, traits: ["attack", "move"],
        // For a foe it cannot reach from where it stands.
        candidates: (fight, actor) => (cannotMove(actor) ? [] : foesOf(fight, actor).filter((f) => isUp(f) && !inReach(actor, f, s.reach ?? 5) && distance(actor, f) <= feet + (s.reach ?? 5)).map((f) => ({ targets: [f] }))),
        score: (fight, actor, cand, state) => strikeEV(fight, actor, s, cand.targets[0], { attacksMade: state.attacksMade }) + 0.4 * threatPerAction(fight, actor),
        run: (fight, actor, choice) => {
            moveToward(fight, actor, choice.targets[0], feet, s.reach ?? 5);
            if (inReach(actor, choice.targets[0], s.reach ?? 5)) strikeRun(fight, actor, { action: s, targets: [choice.targets[0]] });
            else actor.attacksMade += 1;
        },
    } };
}

/** A tail at whoever moves within its reach, at −2: a hit stops the move (Twisting Tail). */
function twistingTail(c, strikes) {
    const tail = strikes.find((s) => /tail/i.test(s.name)) ?? null;
    if (!tail) return null;
    const swat = { ...tail, id: "twisting-tail", feature: "twisting-tail", attack: tail.attack - 2 };
    return { plugin: { id: `twisting-tail-${c.id}`, on: { actionStart: ({ fight, actor, owner, action, choice }) => {
        if (actor.side === owner.side || owner.reactionUsed || !isUp(owner) || !isUp(actor) || action.kind === "step" || !(action.traits ?? []).includes("move") || choice.countered) return;
        if (!inReach(owner, actor, tail.reach ?? 5)) return;
        owner.reactionUsed = true;
        const r = strikeRun(fight, owner, { action: swat, targets: [actor] }, { attacksMade: 0, reaction: true });
        if ((r?.degree ?? 0) >= SUCCESS) choice.countered = true;
    } } } };
}

/** A shot or blow at it that beats its AC by 1 or 2 misses instead: +2 for a reaction (Wing Deflection, and its kin by name). */
function deflect(c) {
    return { plugin: { id: `deflect-${c.id}`, on: { rollRolled: ({ owner, actor, rolled, kind, target, degreeAt }) => {
        if (kind !== "strike" || target !== owner || actor.side === owner.side || owner.reactionUsed || !isUp(owner)) return;
        if (rolled.die <= 2 || degreeAt(rolled.die) <= degreeAt(rolled.die - 2) || degreeAt(rolled.die) < SUCCESS) return;
        owner.reactionUsed = true;
        rolled.die -= 2;
    } } } };
}

/** Retributive Strike: an ally hurt within 15 feet takes 2 + level less, and whoever hurt it, in reach, is Struck. */
function retributive(c, strikes) {
    return { plugin: { id: `retributive-${c.id}`, on: { beforeDamage: ({ fight, owner, actor, target, hit }) => {
        if (!actor || actor.side === owner.side || target.side !== owner.side || target === owner || owner.reactionUsed || !isUp(owner) || distance(owner, target) > 15 || distance(owner, actor) > 15) return;
        owner.reactionUsed = true;
        const kept = Math.min(hit.amount, 2 + owner.level);
        hit.amount -= kept;
        fight.telemetry.add(owner.seat, "mitigated", kept, "retributive-strike");
        const s = strikes.find((x) => !isRanged(x) && inReach(owner, actor, x.reach ?? 5));
        if (s && isUp(actor)) strikeRun(fight, owner, { action: s, targets: [actor] }, { attacksMade: 0, reaction: true });
    } } } };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Auras and riders                                                                                 */
/* ------------------------------------------------------------------------------------------------ */

/**
 * An aura that asks a save ("30 feet. A creature that … must succeed at a Fortitude save or …"): each foe rolls as its
 * turn starts inside it. One who succeeds is immune for the fight when the text says so, as it does for most.
 */
function saveAura(a, c, rolls, outcomes) {
    const radius = Number(/^\s*(\d+) feet/.exec(plain(a.text))?.[1] ?? 0);
    if (!radius || !rolls.save || (!outcomes && !rolls.damage.length)) return null;
    const id = slugOf(a.name);
    const save = {
        id, name: a.name, feature: id, kind: "save", save: rolls.save.save, dc: rolls.save.dc, basic: !!rolls.damage.length, traits: ["aura", ...a.traits],
        ...(rolls.damage.length ? { damage: rolls.damage[0].formula, type: rolls.damage[0].type } : {}), ...(outcomes ? { effects: outcomes } : {}),
        ...(a.traits.includes("incapacitation") ? { incapacitation: true } : {}),
    };
    const once = /immune/i.test(a.text) || /^stench/i.test(a.name);
    return { plugin: { id: `${id}-${c.id}`, on: { turnStart: ({ fight, actor, owner }) => {
        if (actor.side === owner.side || !isUp(owner) || !isUp(actor) || distance(owner, actor) > radius || actor.immuneTo.has(`aura:${id}`)) return;
        const [r] = saveAction(fight, owner, { action: save, targets: [actor] });
        if (once && (r?.degree ?? 0) >= SUCCESS) actor.immuneTo.add(`aura:${id}`);
    } } } };
}

/** Stench, as the glossary prints it: sickened 1, and slowed 1 as well on a critical failure. */
const STENCH = { failure: [{ type: "condition", slug: "sickened", value: 1 }], criticalFailure: [{ type: "condition", slug: "sickened", value: 1 }, { type: "condition", slug: "slowed", value: 1, duration: { turns: 10, phase: "start" } }] };

/** A save a Strike's hit asks for ("a creature hit must succeed at a DC 24 Fortitude save or become paralyzed"), as the Strike's own rider. */
export function riderOf(a, rolls) {
    if (!rolls.save) return null;
    const effects = outcomesOf(a.text, { ...rolls.save, id: slugOf(a.name) });
    if (!effects) return null;
    return { type: "save", id: slugOf(a.name), save: rolls.save.save, dc: rolls.save.dc, basic: rolls.damage.length > 0, ...(rolls.damage.length ? { damage: rolls.damage[0].formula, damageType: rolls.damage[0].type } : {}), effects };
}

/* ------------------------------------------------------------------------------------------------ */

/**
 * What the engine makes of one ability the bestiary reader does not know, or null. `rolls` is its text's inline rolls
 * (`rollsOf`), `strikes` the creature's Strikes as actions.
 */
export function readAbility(a, c, strikes, rolls) {
    const name = a.name.trim();
    if (/^swallow whole/i.test(name)) return swallowWhole(a, c);
    if (/^rend$/i.test(name)) return rend(a, strikes);
    if (/^(trample|engulf)\b/i.test(name)) return runOver(a, c, strikes, rolls);
    if (/^twisting tail/i.test(name)) return twistingTail(c, strikes);
    if (/^(wing deflection|tail deflection|deflecting)/i.test(name)) return deflect(c);
    if (/^retributive strike/i.test(name)) return retributive(c, strikes);
    if (/^ferocity/i.test(name)) return { spec: { ferocity: true } };
    if (/^shield block/i.test(name)) return c.shield ? { spec: { shield: { ac: c.shield.ac, hardness: c.shield.hardness } }, reaction: "shield-block" } : null;
    if (/^draconic momentum/i.test(name) || /recharges? (?:its|their) [\w' -]+ whenever (?:it|they) scores? a critical hit/i.test(a.text)) {
        return { plugin: { id: "momentum", on: { strike: ({ actor, owner, degree }) => { if (actor === owner && degree === CRITICAL_SUCCESS) owner.recharging.clear(); } } } };
    }
    const pack = /^pack attack/i.test(name) && /(\d+d\d+) (?:extra|additional)? ?(?:damage)?/i.exec(plain(a.text));
    if (pack) {
        return { strikes: (s) => ({ ...s, extraDamage: [...(s.extraDamage ?? []), { damage: pack[1], type: s.type, if: (fight, actor, target) => alliesOf(fight, actor).filter((x) => x !== actor && isUp(x) && inReach(x, target, reachOf(x))).length >= 2 }] }) };
    }
    if (a.actionType === "action" && a.actions && /\bstrides?\b/i.test(a.text) && /\bstrike\b/i.test(a.text) && /^(pounce|.*\bcharge|.*\bpounce|gallop and|rush|.*\brush)/i.test(name) && !rolls.save) return leapAt(a, c, strikes);
    const outcomes = /^stench/i.test(name) ? STENCH : outcomesOf(a.text, rolls.save && { ...rolls.save, id: slugOf(name) });
    if (a.actionType === "passive" && /^\s*\d+ feet/.test(plain(a.text))) return saveAura(a, c, rolls, outcomes);
    // An activity that asks a save and says what each degree does.
    if (a.actionType === "action" && a.actions && rolls.save && outcomes) {
        const id = slugOf(name);
        const near = Number(/within (?:a )?(\d+)[- ]f/i.exec(plain(a.text).replace(/@Template\[[^\]]*\](\{[^}]*\})?/g, ""))?.[1] ?? 30);
        const many = /each (?:\w+[- ]){0,4}creatures?|all (?:\w+ ){0,3}creatures/i.test(a.text);
        const immune = /temporarily immune|immune (?:to|for)/i.test(a.text);
        return { action: {
            id, name, kind: "save", cost: a.actions, save: rolls.save.save, dc: rolls.save.dc, basic: false, traits: a.traits, effects: outcomes, oncePerTarget: immune,
            ...(a.traits.includes("incapacitation") ? { incapacitation: true } : {}),
            ...(rolls.area ? { area: rolls.area, ...(rolls.area.type === "burst" ? { range: 60 } : {}) } : many ? { area: { type: "emanation", size: near } } : { range: near }),
            ...(rolls.recharge ? { recharge: rolls.recharge } : {}), ...(rolls.frequency ? { frequency: rolls.frequency } : {}),
        } };
    }
    return null;
}

