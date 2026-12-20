/**
 * What each kind of action does. An action spec is data; `kind` picks the executor:
 *
 *   strike   { attack, damage, type, traits, reach | range, extra?: [{ formula, type, precision, when: "off-guard" }],
 *              onHit?: [effects], onCrit?: [effects] }
 *   save     { dc: number | "spell" | "class", save, basic?, damage?, type?, area?: { type, size, maxTargets },
 *              range?, rank?, effects?: { criticalSuccess, success, failure, criticalFailure }, incapacitation? }
 *   check    { skill, against, reach | range, effects: { … }, oncePerTarget? }      Trip, Shove, Demoralize
 *   heal     { formula, range, revive? }
 *   buff     { effect: { slug, modifiers, duration }, radius? | self }
 *   custom   { run(fight, actor, choice) }                                          anything a plugin needs
 *   sustain  the engine's own: Sustain one of the actor's running spells (choice.sustain, engine/sustain.mjs)
 *
 * Every action may carry `cost` (1–3, default 1), `traits` (attack, manipulate, move, …), `resource`
 * ({ focus: 1 } | { slot: rank }), `frequency` ({ per: "encounter" | "day", max }), `recharge` ("1d4": rounds before it may be used again) and `sustain` (a sustained spell:
 * engine/sustain.mjs).
 *
 * Effects are `{ type: "condition", slug, value, duration?, self? }`, `{ type: "persistent", formula, damageType, dc? }`,
 * `{ type: "push", feet }`, `{ type: "affliction", affliction }` (engine/affliction.mjs: it exposes the target, or with `sure: stage` puts it on), `{ type: "effect", effect }`, `{ type: "damage", formula, damageType, multiplier? }` and
 * `{ type: "save", save, dc, basic?, damage?, effects?, area? }` (a further save the target — and, with an area, the
 * foes around it — must make: a rider's save). A duration is `{ turns, phase, of: "actor" | "target" }`. A strike may
 * carry `effects` by degree too, as a save does.
 */
import { BASIC_SAVE, CRITICAL_SUCCESS, DEGREES, STRIKE, SUCCESS, incapacitation, mapPenalty } from "../rules/degree.mjs";
import { DOMAINS, stack, touching } from "../rules/modifiers.mjs";
import { addCondition, addEffect, cannotMove, concealmentDC, has, modifiersOn, removeCondition, senseDC, valueOf } from "../rules/conditions.mjs";
import { applyIWR, instancesOf, readDamage, rollDamage } from "../rules/damage.mjs";
import { iwrAgainst } from "./iwr.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { aimOf, atom as makeAtom, atomKey, atomOf, damageAtoms, deliveryOf, modifierAtom, plainAtom } from "../atoms/atom.mjs";
import { basicsOf, basicWorth } from "../atoms/basics.mjs";
import { spend, waste } from "../atoms/ledger.mjs";
import { alliesOf, distance, featureOf, foesOf, grantedBy, hasTrait, isRanged, isUp, keyOf, mark, reachOf, saveOf, skillOf } from "./state.mjs";
import { cornerAt, centreOf, coverBetween, flanks, inArea, inFog, inReach, lineOfEffect, moveToward, pushAway, retreat } from "./grid.mjs";
import { afflict, expose } from "./affliction.mjs";
import { escape } from "./holds.mjs";
import { fileCredits, resolveRoll } from "./resolve.mjs";
import { begin as beginSustained, markSustained, restamp, snapshot, watch as watchSustained } from "./sustain.mjs";

/* ------------------------------------------------------------------------------------------------ */
/*  Shared setup: the same numbers feed the real roll and the policy's expected value               */
/* ------------------------------------------------------------------------------------------------ */

export function costOf(action) {
    return action.cost ?? 1;
}

export function traitsOf(action) {
    const traits = new Set(action.traits ?? []);
    if (action.kind === "strike") traits.add("attack");
    return traits;
}

/**
 * Who flanks `target` alongside a melee `actor`: allies of the actor who can reach it too and stand so the line
 * between their centres crosses opposite sides or corners of its space (engine/grid.mjs flanks).
 */
export function flankers(fight, actor, target) {
    // `cannotFlank` (Methodical Debilitations): neither flanks nor helps an ally to.
    const barred = (c) => c.effects?.some((e) => e.cannotFlank);
    if (reachOf(actor) === 0 || barred(actor) || !inReach(actor, target, reachOf(actor))) return [];
    return fight.combatants.filter((o) => o !== actor && o.side === actor.side && isUp(o) && !barred(o) && reachOf(o) > 0 && inReach(o, target, reachOf(o))
        && flanks(actor, o, target));
}

/** Range increments past the first cost −2 each; inside its `volley` distance, a Roster creature's longbow −2. */
function rangePenalty(action, dist) {
    if (!isRanged(action) || !action.range) return 0;
    return -(action.incrementPenalty ?? 2) * Math.max(0, Math.ceil(dist / action.range) - 1) - (action.volley && dist <= action.volley ? 2 : 0);
}

/** The flat check a Strike faces: 5 against the concealed (in fog or smoke too), 11 against the hidden; `sharpEyed` (Blood in the Air) and Blind-Fight make it 5. */
function flatAgainst(fight, actor, action, target) {
    const own = concealmentDC(target, actor);
    const dc = Math.max(own, inFog(fight, target) || inFog(fight, actor) ? 5 : 0);
    // `flatEase` (Starlit Eyes): the flat check is that much easier.
    if (dc > 5) return (action.sharpEyed ? 5 : dc) - (action.flatEase ?? 0);
    // `seesConcealed` (Thousand Visions): within that many feet, concealment asks nothing of it.
    if (actor.effects.some((e) => e.seesConcealed && distance(actor, target) <= e.seesConcealed)) return 0;
    return action.ignoresConcealed || (actor.spec.blindFight && own <= 5 && !actor.effects.some((e) => e.hidden && e.from?.has(target.id)) && !target.effects.some((e) => e.hidden)) ? 0 : Math.max(0, dc - (action.flatEase ?? 0));
}

export function strikeSetup(fight, actor, action, target, { attacksMade = actor.attacksMade } = {}) {
    const ranged = isRanged(action);
    const traits = traitsOf(action);
    const map = mapPenalty(attacksMade, traits.has("agile"));
    const rollExtra = [];
    if (map) rollExtra.push({ slug: "map", value: map, type: "untyped", source: null, domains: [] });
    const rp = rangePenalty(action, distance(actor, target));
    if (rp) rollExtra.push({ slug: "range", value: rp, type: "untyped", source: null, domains: [] });
    const dcExtra = [];
    if (!ranged) {
        for (const f of flankers(fight, actor, target)) {
            dcExtra.push({ slug: "off-guard", value: -2, type: "circumstance", source: f.id, domains: ["ac"], feature: "flanking" });
        }
    }
    // A creature that cannot see the attacker (hidden from it) is off-guard to the attack.
    if (actor.effects.some((e) => e.hidden && e.from?.has(target.id))) dcExtra.push({ slug: "off-guard", value: -2, type: "circumstance", source: null, domains: ["ac"], feature: "hidden" });
    // Dice that ride a Strike only against some creatures (Sanctify Armament's spirit against the opposed trait, a Bane's):
    // `extraDamage: [{ traits?, if?(fight, actor, target), damage, type }]` on the action or on an effect its actor carries; no `traits` means any target.
    const rides = [...(action.extraDamage ?? []), ...actor.effects.flatMap((e) => e.extraDamage ?? [])].filter((e) => (!e.traits || hasTrait(target, e.traits)) && (!e.only || e.only === target.id) && (!e.if || e.if(fight, actor, target)));
    // What stands between: a ranged Strike or a spell attack across cover is harder to land (+2 to AC).
    if ((ranged || action.spell) && !action.ignoresCover) {
        // `coverEase`, on the action or on an effect its actor carries: cover counts for that much less (Blut Arterie: one step).
        const cover = Math.max(0, coverBetween(actor, target) - Math.max(action.coverEase ?? 0, ...actor.effects.map((e) => e.coverEase ?? 0)));
        if (cover) dcExtra.push({ slug: "cover", value: cover, type: "circumstance", source: null, domains: ["ac"] });
    }
    // A choice of damage types (Versatile Blasts' second one): whichever does most to this target, the first on a tie.
    let type = action.type ?? "untyped";
    if (action.alt?.length) {
        const worth = (ty) => applyIWR(new Map([[ty, 10]]), iwrAgainst(actor, target, { ...action, type: ty })).total;
        for (const ty of action.alt) if (worth(ty) > worth(type)) type = ty;
    }
    let instances = [...instancesOf(action.damage, type), ...(action.extra ?? []), ...rides.flatMap((e) => instancesOf(e.damage, e.type))];
    // A creature immune to precision damage takes none of a sneak attack's or a hunter's extra dice (Powerful Sneak ignores the immunity).
    if (target.spec.iwr?.immunities?.includes("precision") && !actor.spec.ignoresPrecisionImmunity) instances = instances.filter((i) => !i.precision);
    // A type a spec may swap for another (Energized Spark's spirit damage as fire or cold): `typeSwap: { spirit: ["fire"] }`, whichever does most to this target.
    if (actor.spec.typeSwap && instances.some((i) => actor.spec.typeSwap[i.type])) {
        const worth = (ty) => applyIWR(new Map([[ty, 10]]), iwrAgainst(actor, target, { ...action, type: ty })).total;
        instances = instances.map((i) => {
            const alt = actor.spec.typeSwap[i.type];
            if (!alt) return i;
            let best = i.type;
            for (const ty of alt) if (worth(ty) > worth(best)) best = ty;
            return best === i.type ? i : { ...i, type: best };
        });
    }
    return {
        roller: actor,
        rollBase: action.attack,
        rollDomains: ["attack", ranged ? "ranged-attack" : "melee-attack", ...(action.spell ? ["spell-attack"] : []), "strike", "check", "all"],
        rollExtra,
        dcOwner: target,
        dcBase: target.spec.ac,
        dcDomains: DOMAINS.ac,
        dcExtra,
        instances,
        traits: [...traits],
        damageDomains: ["damage", ranged ? "ranged-damage" : "melee-damage", "strike-damage"],
        // `ignoresConcealed` (Uncanny Bombs): the flat check against a concealed target succeeds by itself; a hidden one's does not.
        flatDC: Math.max(flatAgainst(fight, actor, action, target), senseDC(actor)),
    };
}

/** Whether the target counts as off-guard to this attack, given only the allowed sources' modifiers. */
export function offGuardFrom(dcMods, allowed) {
    return dcMods.some((m) => m.slug === "off-guard" && allowed.holds(m));
}

/** The instances a coalition gets: precision riders only against an off-guard target. */
export function instancesFor(setup, offGuard) {
    return setup.instances.map((inst) => (inst.when === "off-guard" && !offGuard ? { ...inst, formula: "0" } : inst));
}

export function saveDCOf(actor, action) {
    if (typeof action.dc === "number") return action.dc;
    if (action.dc === "class") return actor.spec.classDC ?? 10;
    return actor.spec.spellDC ?? actor.spec.classDC ?? 10;
}

const MAGIC = new Set(["magical", "arcane", "divine", "occult", "primal", "impulse", "hex", "spell"]);

/**
 * A creature's own bonus to saves against some things (`saveBonuses: [{ value, type, vs }]`): `vs: "magic"` against a
 * spell or anything magical, else against an action with that trait (+2 status vs. mental).
 */
function saveBonusesAgainst(target, action, actor = null) {
    const list = [...(target.spec.saveBonuses ?? []), ...(target.effects ?? []).flatMap((e) => e.saveBonuses ?? [])];
    if (!list.length) return [];
    // A spell is of the tradition it is cast in: its own (a Roster creature's entry) or its caster's (a class's).
    const tradition = action.tradition ?? (action.spell ? actor?.spec.tradition : null);
    const traits = new Set([...(action.traits ?? []), ...(tradition ? [tradition] : [])]);
    const magic = !!action.spell || [...traits].some((t) => MAGIC.has(t));
    return list.filter((b) => (b.vs === "magic" ? magic : traits.has(b.vs)))
        // `piercesMagicBonus` (Irresistible Magic): a status bonus to saves against magic, that much lower against its spells.
        .map((b) => (b.vs === "magic" && b.type === "status" && b.value > 0 && action.spell && actor?.spec.piercesMagicBonus ? { ...b, value: Math.max(0, b.value - actor.spec.piercesMagicBonus) } : b))
        .map((b) => ({ slug: `saves-vs-${b.vs}`, value: b.value, type: b.type, source: null, domains: [] }));
}

export function saveSetup(fight, actor, action, target) {
    const dcKind = action.dc === "class" ? "classDC" : "spellDC";
    return {
        roller: target,
        rollBase: saveOf(target, action.save),
        rollDomains: DOMAINS.save(action.save),
        rollExtra: saveBonusesAgainst(target, action, actor),
        dcOwner: actor,
        dcBase: saveDCOf(actor, action),
        dcDomains: DOMAINS[dcKind],
        dcExtra: [],
        adjustments: saveAdjustments(target, action.save, action.incapacitation ? incapacitation((action.rank ?? Math.ceil(actor.level / 2)) * 2, target.level, "target") : null),
    };
}

/**
 * pf2e's adjustment words → degree.mjs's amounts. A spec carries `saveAdjustments: { fortitude: { success:
 * "to-critical-success" } }`; incapacitation's blanket step, if any, comes after the save's own.
 */
const AMOUNT = {
    "one-degree-better": 1, "one-degree-worse": -1, "two-degrees-better": 2, "two-degrees-worse": -2,
    "to-critical-success": "criticalSuccess", "to-success": "success", "to-failure": "failure", "to-critical-failure": "criticalFailure",
};

export function saveAdjustments(target, save, extra) {
    const own = target.spec.saveAdjustments?.[save];
    if (!own && !extra) return null;
    const out = {};
    for (const [outcome, word] of Object.entries(own ?? {})) out[outcome] = { amount: AMOUNT[word] ?? 0 };
    if (extra) Object.assign(out, extra);
    return out;
}

export function checkSetup(fight, actor, action, target, { attacksMade = actor.attacksMade } = {}) {
    const traits = traitsOf(action);
    const rollExtra = [];
    if (traits.has("attack")) {
        const map = mapPenalty(attacksMade, traits.has("agile"));
        if (map) rollExtra.push({ slug: "map", value: map, type: "untyped", source: null, domains: [] });
    }
    return {
        roller: actor,
        rollBase: skillOf(actor, action.skill),
        rollDomains: DOMAINS.skill(action.skill),
        rollExtra,
        dcOwner: target,
        dcBase: 10 + saveOf(target, action.against),
        dcDomains: DOMAINS.saveDC(action.against),
        dcExtra: [],
        adjustments: action.incapacitation ? incapacitation(actor.level, target.level, "actor") : null,
    };
}

/**
 * How many foes a template of a shape and size plausibly catches. The engine's own areas are read off the grid now
 * (#154) and no longer capped; a few specs still cap counts of their own by this table, as they were written before.
 */
export const AREA_CAP = {
    line: (size, wide) => (wide ? 3 : 2),
    cone: (size) => (size <= 15 ? 3 : size <= 30 ? 4 : 6),
    burst: (size) => (size <= 5 ? 2 : size <= 10 ? 3 : size <= 15 ? 4 : size <= 20 ? 5 : 6),
    emanation: (size) => (size <= 5 ? 2 : size <= 10 ? 3 : size <= 15 ? 4 : size <= 20 ? 5 : 6),
};

/**
 * Who an area catches, on the grid (engine/grid.mjs inArea): a burst at the grid intersection nearest `centre` (a
 * creature, or a point; the nearest foe by default), an emanation around the actor, a cone or a line from the actor
 * toward `centre` (the nearest foe by default). Nearest the origin first; `area.maxTargets` caps it.
 *
 * Whom it catches is `action.affects`: `"all"` (pf2e's default — an area catches every creature in it, allies too),
 * `"enemies"` or `"allies"`. A spell reads it from its text (`sim/data/paizo-spells.json`); an action a spec wrote
 * by hand catches enemies unless it says so, as each was written before the grid could tell.
 */
export function areaTargets(fight, actor, action, centre) {
    const area = action.area;
    const foes = foesOf(fight, actor);
    if (!area || area.type === "single") return centre ? [centre] : [];
    const nearest = () => foes.filter(isUp).sort((a, b) => distance(actor, a) - distance(actor, b))[0];
    const aim = centre ?? nearest();
    let shape;
    if (area.type === "emanation") shape = { type: "emanation", from: actor, size: area.size };
    else if (area.type === "cone" || area.type === "line") {
        if (!aim) return [];
        shape = { type: area.type, from: actor, toward: aim.spec ? centreOf(aim) : aim, size: area.size };
    } else {
        if (!aim) return [];
        shape = { type: "burst", point: aim.spec ? cornerAt(aim) : aim, size: area.size };
    }
    const affects = action.affects ?? area.affects ?? "enemies";
    const pool = affects === "all" ? fight.combatants : affects === "allies" ? alliesOf(fight, actor) : foes;
    const caught = pool.filter((c) => isUp(c) && (!c.inside || c.inside === actor) && (shape.type !== "emanation" || c !== actor) && inArea(shape, c) && lineOfEffect(actor, c));
    const origin = shape.point ?? actor;
    caught.sort((a, b) => distance(origin, a) - distance(origin, b));
    return area.maxTargets ? caught.slice(0, area.maxTargets) : caught;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Applying outcomes                                                                               */
/* ------------------------------------------------------------------------------------------------ */

function durationFor(d, actor, target) {
    if (!d) return null;
    return { of: d.of === "target" ? target.id : actor.id, phase: d.phase ?? "end", turns: d.turns ?? 1 };
}

/**
 * `feature` labels what the effects are credited to (an action's id, by default the effect's own `feature`), and `action` is what
 * delivers them, for their Atoms: the one its actor is performing, if none is named.
 */
export function applyEffects(fight, actor, target, effects = [], feature = null, action = actor?.acting ?? null) {
    for (const e of effects ?? []) {
        const who = e.self ? actor : target;
        if (!who || who.dead) continue;
        const label = e.feature ?? feature;
        const key = keyOf(fight, e, action, label);
        if (e.type === "condition") {
            const before = who.conditions.get(e.slug)?.value ?? 0;
            const landed = addCondition(who, { slug: e.slug, value: e.value ?? 1, source: actor.id, expiry: durationFor(e.duration, actor, who), feature: label, atom: key });
            if (landed) mark(fight, actor, "landed", label, key);
            // Drained: Hit Points and maximum Hit Points fall by level × the rise in its value.
            if (landed && e.slug === "drained") {
                const loss = Math.max(0, (who.level ?? 1) * ((e.value ?? 1) - before));
                who.maxHp = Math.max(1, who.maxHp - loss);
                who.hp = Math.min(who.hp, who.maxHp);
            }
        } else if (e.type === "persistent") {
            who.persistent.push({ formula: e.formula, type: e.damageType ?? "untyped", source: actor.id, feature: label, ...(key ? { atom: key } : {}), ...(e.dc ? { dc: e.dc } : {}) });
            mark(fight, actor, "landed", label, key);
        } else if (e.type === "affliction") {
            if (e.sure) afflict(fight, actor, who, e.affliction, e.sure);
            else expose(fight, actor, who, e.affliction);
        } else if (e.type === "push") {
            // A reaction may lower or stop a forced movement (Blade Brake): it edits `move.feet` or sets `move.cancelled`.
            const move = { feet: e.feet ?? 5, cancelled: false };
            fight.emit("forcedMove", { actor, target: who, move });
            if (move.cancelled || move.feet <= 0) continue;
            pushAway(fight, who, actor, move.feet);
            who.displacedBy = actor.id;
            who.displacedFeature = label;
            who.displacedAtom = key;
            mark(fight, actor, "landed", label, key);
        } else if (e.type === "effect") {
            addEffect(who, { feature: label, ...e.effect, expiry: durationFor(e.effect.duration, actor, who), ...viaOf(fight, action, e.effect, e.self) }, actor.id);
            landedMods(fight, actor, e.effect.feature ?? label, who);
        } else if (e.type === "remove") {
            // Taking a condition off an ally before it ends is Condition averted, credited to who took it off (#155).
            const held = who.conditions.get(e.slug);
            if (held) fight.creditRemoval?.(actor, who, held, label);
            removeCondition(who, e.slug);
        } else if (e.type === "damage") {
            const amount = Math.floor(rollFormula(e.formula, fight.rng) * (e.multiplier ?? 1));
            dealDamage(fight, { actor, target: who, byType: new Map([[e.damageType ?? "untyped", amount]]), feature: label, atom: key });
        } else if (e.type === "save") {
            const area = e.area ?? { type: "single" };
            const targets = e.area ? areaTargets(fight, actor, { area }, who) : [who];
            const action = { kind: "save", id: e.id ?? `${label ?? "rider"}-save`, feature: label, dc: e.dc ?? "class", save: e.save, basic: e.basic, damage: e.damage, type: e.damageType, damageMultiplier: e.damageMultiplier, effects: e.effects, area };
            saveAction(fight, actor, { action, targets });
        }
        fight.emit("effectApplied", { actor, target: who, effect: e });
    }
}

/**
 * Hit points off `target`. `byType` is damage before immunities, resistances and weaknesses. Credits the actor's
 * seat with raw and effective damage (effective stops at the hit points the target had), the target's with what
 * it took, and its Shield Block with what that prevented. Returns the hit points actually lost.
 */
export function dealDamage(fight, { actor, target, byType, crit = false, physical = false, feature = null, action = null, atom = null }) {
    if (!target || target.dead) return 0;
    const { total, resisted } = applyIWR(byType, iwrAgainst(actor, target, action ?? actor?.acting));
    if (resisted) fight.telemetry.add(target.seat, "mitigated", resisted, "resistances");
    // A reaction that reduces damage (a champion's) lowers hit.amount here, before Shield Block and hit points.
    const hit = { amount: total };
    if (hit.amount > 0) fight.emit("beforeDamage", { actor, target, hit, byType, crit, physical, feature });
    let amount = Math.max(0, hit.amount);
    if (amount > 0 && physical) amount -= shieldBlock(fight, target, amount, actor);
    if (amount <= 0) return 0;
    const before = target.hp + target.temp;
    const fromTemp = Math.min(target.temp, amount);
    target.temp -= fromTemp;
    const lost = Math.min(target.hp, amount - fromTemp);
    target.hp -= lost;
    // The deepest the party's Hit Points fell in this fight (`peak`): read as they fall, whatever is healed later.
    if (lost && target.side === "party" && fight.missing) fight.peak = Math.max(fight.peak, fight.missing());
    const effective = Math.min(before, amount);
    if (actor) {
        fight.telemetry.add(actor.seat, "rawDamage", amount);
        const atoms = fight.telemetry.ledger ? (atom ? [{ key: atom, share: 1 }] : damageAtoms(action, byType)) : null;
        fight.telemetry.add(actor.seat, "effectiveDamage", effective, feature, atoms);
        if (atoms && amount > effective) for (const { key, share } of atoms) waste(fight.telemetry.ledger, actor.seat, feature, key, "overkill", (amount - effective) * share);
    }
    // Temporary Hit Points are not the party's own: what they absorb is no loss, but damage their giver kept off (#209).
    fight.telemetry.add(target.seat, "damageTaken", effective - fromTemp);
    fight.telemetry.add(target.tempFrom ?? target.seat, "mitigated", fromTemp, "temporary Hit Points");
    fight.emit("damage", { actor, target, amount, effective, crit, feature, byType });
    if (target.hp <= 0) knockOut(fight, target, crit, actor);
    else if (valueOf(target, "dying") > 0) worsenDying(fight, target, crit ? 2 : 1, actor);
    return effective;
}

/** The Atom of an action's own persistent damage, for what it leaves on its target. */
function persistentAtom(fight, action, { type }) {
    if (!fight.telemetry?.ledger) return null;
    const said = [].concat(action.damage ?? [], action.extra ?? []).find((d) => d?.persistent && d.type === type);
    return { atom: atomKey(atomOf({ type: "persistent", formula: said?.formula ?? "", damageType: type }, action)) };
}

/** How an action's effect came to its bearer, kept on it for the Atoms of its modifiers (atoms/atom.mjs); nothing where no Ledger is kept. */
function viaOf(fight, action, effect, self = false) {
    if (!fight.telemetry?.ledger) return null;
    return { atomVia: { delivery: deliveryOf(action), aim: self ? "self" : aimOf(action), duration: effect.duration?.turns ?? "open" } };
}

/** Count an effect's modifiers as landed on `who`, each an Atom of its own; a buff's were aimed at it too (`used`). */
function landedMods(fight, actor, feature, who, used = false) {
    if (!fight.telemetry?.ledger) return;
    const e = who.effects.at(-1);
    for (const m of e?.modifiers ?? []) {
        const key = modifierAtom({ type: "untyped", ...m, of: e });
        if (used) mark(fight, actor, "used", feature, key);
        mark(fight, actor, "landed", feature, key);
    }
}

/** Count an action's Atoms as aimed at `targets` creatures: its damage, and whatever any of its outcomes may put on one. */
function countUsed(fight, actor, action, targets = 1) {
    if (!fight.telemetry?.ledger || !targets) return;
    const feature = featureOf(action);
    const seen = new Set();
    const damage = new Map([].concat(action.damage ?? [], action.extra ?? []).filter((d) => typeof d === "string" || !d.persistent).map((d) => [typeof d === "string" ? action.type ?? "untyped" : d.type, 1]));
    for (const { key } of damageAtoms(action, damage)) if (!seen.has(key)) { seen.add(key); mark(fight, actor, "used", feature, key, targets); }
    for (const e of [...(action.onHit ?? []), ...(action.onCrit ?? []), ...Object.values(action.effects ?? {}).flat()]) {
        if (!e || e.type === "effect" || e.type === "save" || e.type === "remove") continue;
        const key = keyOf(fight, e, action, e.feature ?? feature);
        if (!seen.has(key)) { seen.add(key); mark(fight, actor, "used", e.feature ?? feature, key, targets); }
    }
}

/** A raised shield blocks physical damage up to its Hardness, once per round, as a reaction. */
function shieldBlock(fight, target, amount, actor = null) {
    const shield = target.spec.shield;
    if (!shield || target.reactionUsed || !(target.spec.reactions ?? []).includes("shield-block")) return 0;
    if (!target.effects.some((e) => e.shieldRaised)) return 0;
    target.reactionUsed = true;
    const blocked = Math.min(shield.hardness ?? 0, amount);
    fight.telemetry.add(target.seat, "mitigated", blocked, "shield-block");
    fight.emit("shieldBlocked", { actor, target, blocked });
    return blocked;
}

/** 0 Hit Points: an enemy dies; a character falls unconscious and dying (1 + wounded, one more on a crit). */
export function knockOut(fight, target, crit, actor) {
    target.hp = 0;
    // Ferocity: it stays up at 1 Hit Point for its reaction, wounded 1 more, until it is wounded 3.
    if (target.spec.ferocity && !target.reactionUsed && valueOf(target, "wounded") < 3) {
        target.reactionUsed = true;
        target.hp = 1;
        addCondition(target, { slug: "wounded", value: valueOf(target, "wounded") + 1 });
        return;
    }
    if (target.side === "enemy" || target.spec.diesAtZero) {
        target.dead = true;
        fight.emit("died", { target, actor });
        return;
    }
    if (!has(target, "unconscious")) {
        // A companion going down is not a character going down: it does not count against the day.
        if (!target.spec.companionOf) {
            fight.telemetry.add(target.seat, "downs", 1);
            fight.downs += 1;
        }
    }
    addCondition(target, { slug: "unconscious" });
    addCondition(target, { slug: "prone" });
    const dying = Math.max(valueOf(target, "dying"), 1 + valueOf(target, "wounded") + (crit ? 1 : 0));
    target.conditions.set("dying", { slug: "dying", value: dying, source: actor?.id ?? null, expiry: null });
    checkDeath(fight, target);
    fight.emit("downed", { target, actor });
}

export function worsenDying(fight, target, by, actor) {
    const d = target.conditions.get("dying");
    if (!d) return;
    d.value += by;
    checkDeath(fight, target, actor);
}

function checkDeath(fight, target) {
    if (valueOf(target, "dying") >= 4 - valueOf(target, "doomed")) {
        target.dead = true;
        fight.telemetry.add(target.seat, "deaths", 1);
        fight.emit("died", { target });
    }
}

/** Healing: effective is what the target was missing; healing a dying creature brings it back. */
export function heal(fight, actor, target, amount, feature = null, atom = null) {
    if (!target || target.dead || amount <= 0) return 0;
    const missing = target.maxHp - target.hp;
    const effective = Math.min(missing, amount);
    fight.telemetry.add(actor.seat, "effectiveHealing", effective, feature, atom);
    fight.telemetry.add(actor.seat, "overheal", amount - effective);
    if (fight.telemetry.ledger) waste(fight.telemetry.ledger, actor.seat, feature, atom ?? plainAtom("effectiveHealing", feature), "overheal", amount - effective);
    const wasDown = target.hp <= 0;
    target.hp += effective;
    if (wasDown && target.hp > 0) {
        fight.telemetry.add(actor.seat, "revives", 1);
        if (target.conditions.has("dying")) {
            target.conditions.delete("dying");
            addCondition(target, { slug: "wounded", value: valueOf(target, "wounded") + 1 });
        }
        removeCondition(target, "unconscious");
    }
    fight.emit("healed", { actor, target, amount, effective });
    return effective;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Reactions                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

/**
 * Offer Reactive Strike to every foe of `mover` that has it, is up, has its reaction, and has `mover` in reach.
 * `trigger` is "move", "manipulate" or "ranged". Returns true when a critical hit disrupted a manipulate action.
 */
export function offerReactiveStrikes(fight, mover, trigger, { reachFrom = mover.position } = {}) {
    let disrupted = false;
    // Movement or shots no one may react to (Disruptive Blur): an effect's `unanswered` names the triggers it silences.
    if (mover.effects?.some((e) => e.unanswered?.includes(trigger))) return false;
    for (const foe of fight.combatants) {
        if (foe.side === mover.side || !isUp(foe) || foe.reactionUsed) continue;
        // `strikesMoving` (Foresee the Path): an effect that lends the reaction against one creature as it moves.
        if (!(foe.spec.reactions ?? []).includes("reactive-strike") && !(trigger === "move" && foe.effects.some((e) => e.strikesMoving === mover.id))) continue;
        // `lunging`: an arm longer for an action of its own turn (Lunge), no part of the reaction unless it `reacts` (Lunging Stance).
        // The Strikes it could make now: a spec's policy that rules one out (a form not held) rules out its reaction too.
        const usable = (a) => foe.spec.policy?.score?.({ action: a, targets: [mover] }, { fight, actor: foe, state: foe }) !== 0;
        const melee = foe.spec.actions.filter((a) => a.kind === "strike" && !isRanged(a) && (!a.lunging || a.reacts) && usable(a));
        const from = { spec: mover.spec, position: reachFrom };
        const best = melee.find((a) => inReach(foe, from, a.reach ?? 5));
        if (!best || !isUp(mover)) continue;
        foe.reactionUsed = true;
        if (fight.telemetry.ledger) spend(fight.telemetry.ledger, foe.seat, "Reactive Strike", { reactions: 1 });
        // Another reaction may stop this one (Reactive Interference) by setting `reaction.cancelled`.
        const reaction = { slug: "reactive-strike", trigger, cancelled: false };
        fight.emit("reacting", { actor: foe, target: mover, reaction });
        if (reaction.cancelled || !isUp(foe) || !isUp(mover)) continue;
        const blow = () => strike(fight, foe, { action: best, targets: [mover] }, { attacksMade: 0, reaction: true });
        const result = fight.telemetry.ledger ? during(fight, foe.seat, "Reactive Strike", blow) : blow();
        if (result?.degree === CRITICAL_SUCCESS && trigger === "manipulate") disrupted = true;
    }
    return disrupted;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Executors                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

export function strike(fight, actor, choice, { attacksMade = actor.attacksMade, reaction = false } = {}) {
    const { action } = choice;
    const target = choice.targets[0];
    if (!target || !isUp(target)) return null;
    if (!reaction && isRanged(action) && offerReactiveStrikes(fight, actor, "ranged")) return null;
    if (!isUp(actor)) return null;
    const setup = strikeSetup(fight, actor, action, target, { attacksMade });
    countUsed(fight, actor, action);
    if (setup.flatDC && fight.rng.die(20) < setup.flatDC) return { degree: -1 };

    // The weapon's dice and the off-guard-only dice (sneak attack) are rolled apart, so a coalition that loses
    // the flanker can be read without the precision dice and with every other die exactly as it fell.
    const main = setup.instances.filter((i) => i.when !== "off-guard");
    const precision = setup.instances.filter((i) => i.when === "off-guard");
    const rolledMain = rollDamage(main, fight.rng, setup.traits);
    const rolledPrecision = precision.length ? rollDamage(precision, fight.rng, []) : null;
    const dmgMods = touching(modifiersOn(actor), setup.damageDomains);
    // The target's off-guard, as the roll will have it: read there, so that a coalition without the flanker knows it.
    const dcMods = [...touching(modifiersOn(target), setup.dcDomains), ...setup.dcExtra];
    const hpBefore = target.hp + target.temp;
    const physical = main.some((i) => ["bludgeoning", "piercing", "slashing"].includes(i.type));

    const read = (degree, allowed) => {
        const bonus = stack(dmgMods.filter((m) => allowed.holds(m))).total;
        const opts = { multiplier: STRIKE[degree], strikeCrit: degree === CRITICAL_SUCCESS };
        const out = readDamage(rolledMain, { ...opts, bonus });
        if (rolledPrecision && offGuardFrom(dcMods, allowed)) {
            const extra = readDamage(rolledPrecision, opts);
            for (const [type, v] of extra.now) out.now.set(type, (out.now.get(type) ?? 0) + v);
            out.persistent.push(...extra.persistent);
        }
        return out;
    };
    const riders = effectsByDegree(fight, actor, target, (d) => (d === CRITICAL_SUCCESS ? [...(action.onHit ?? []), ...(action.onCrit ?? [])] : d === SUCCESS ? action.onHit : null));
    const result = resolveRoll(fight, {
        ...setup,
        actor,
        kind: "strike",
        valueMods: dmgMods,
        value: (degree, allowed) => Math.min(hpBefore, applyIWR(read(degree, allowed).now, iwrAgainst(actor, target, action)).total) + riders(degree),
    });
    fileCredits(fight, actor, result);
    if (!reaction && traitsOf(action).has("attack")) actor.attacksMade += action.attacksCounted ?? 1;

    const everyone = { holds: () => true };
    const { now, persistent } = read(result.degree, everyone);
    const feature = featureOf(action);
    if (result.degree >= SUCCESS) {
        if (fight.telemetry.ledger) for (const { key } of damageAtoms(action, now)) mark(fight, actor, "landed", feature, key);
        dealDamage(fight, { actor, target, byType: now, crit: result.degree === CRITICAL_SUCCESS, physical, feature, action });
        for (const p of persistent) target.persistent.push({ formula: String(p.value), type: p.type, source: actor.id, feature, ...persistentAtom(fight, action, p) });
        applyEffects(fight, actor, target, action.onHit, feature, action);
        if (result.degree === CRITICAL_SUCCESS) applyEffects(fight, actor, target, action.onCrit, feature, action);
    }
    applyEffects(fight, actor, target, action.effects?.[DEGREES[result.degree]], feature, action);
    for (const e of actor.effects) if (e.hidden && e.from?.has(target.id) && !e.holdsAfterStrike) e.from.delete(target.id);
    actor.effects = actor.effects.filter((e) => !(e.hidden && e.from && e.from.size === 0));
    fight.emit("strike", { actor, target, action, degree: result.degree });
    return result;
}

export function saveAction(fight, actor, choice) {
    const { action } = choice;
    const instances = instancesOf(action.damage, action.type ?? "untyped");
    const rolled = instances.length ? rollDamage(instances, fight.rng, []) : null;
    const results = [];
    const feature = featureOf(action);
    for (const target of choice.targets) {
        if (!isUp(target)) continue;
        // Temporarily immune to it once it has saved (a Roster creature's display, a gaze).
        if (action.oncePerTarget) {
            const key = `${action.id}:${actor.id}`;
            if (target.immuneTo.has(key)) continue;
            target.immuneTo.add(key);
        }
        countUsed(fight, actor, action);
        const setup = saveSetup(fight, actor, action, target);
        const hpBefore = target.hp + target.temp;
        const value = (degree) => {
            if (!rolled) return 0;
            const mult = (action.basic === false ? (degree <= 1 ? (degree === 0 ? 2 : 1) : 0) : BASIC_SAVE[degree]) * (action.damageMultiplier ?? 1);
            return Math.min(hpBefore, applyIWR(readDamage(rolled, { multiplier: mult }).now, iwrAgainst(actor, target, action)).total);
        };
        const worth = effectsByDegree(fight, actor, target, (d) => action.effects?.[DEGREES[d]]);
        const result = resolveRoll(fight, { ...setup, actor, kind: "save", traits: action.traits ?? [], value: (degree, allowed) => value(degree, allowed) + worth(degree) });
        fileCredits(fight, actor, result);
        if (rolled) {
            const mult = (action.basic === false ? (result.degree <= 1 ? (result.degree === 0 ? 2 : 1) : 0) : BASIC_SAVE[result.degree]) * (action.damageMultiplier ?? 1);
            const { now } = readDamage(rolled, { multiplier: mult });
            if (fight.telemetry.ledger) for (const { key } of damageAtoms(action, now)) mark(fight, actor, "landed", feature, key);
            dealDamage(fight, { actor, target, byType: now, crit: result.degree === 0, feature, action });
            // Persistent instances land on a failure, doubled on a critical failure.
            if (result.degree <= 1) {
                for (const inst of instances.filter((i) => i.persistent)) {
                    const formula = result.degree === 0 ? `${inst.formula}+${inst.formula}` : inst.formula;
                    target.persistent.push({ formula, type: inst.type, source: actor.id, feature, ...persistentAtom(fight, action, inst) });
                }
            }
        }
        applyEffects(fight, actor, target, action.effects?.[DEGREES[result.degree]], feature, action);
        results.push(result);
    }
    fight.emit("save", { actor, action, results });
    return results;
}

export function checkAction(fight, actor, choice) {
    const { action } = choice;
    const target = choice.targets[0];
    if (!target || !isUp(target)) return null;
    countUsed(fight, actor, action);
    const setup = checkSetup(fight, actor, action, target);
    const worth = effectsByDegree(fight, actor, target, (d) => action.effects?.[DEGREES[d]]);
    const result = resolveRoll(fight, { ...setup, actor, kind: "check", value: (degree) => worth(degree) });
    fileCredits(fight, actor, result);
    if (traitsOf(action).has("attack")) actor.attacksMade += 1;
    if (action.oncePerTarget) target.immuneTo.add(`${action.id}:${actor.id}`);
    applyEffects(fight, actor, target, action.effects?.[DEGREES[result.degree]], featureOf(action), action);
    fight.emit("check", { actor, target, action, degree: result.degree });
    return result;
}

export function healAction(fight, actor, choice) {
    const amount = rollFormula(choice.action.formula, fight.rng);
    const { action } = choice;
    const key = fight.telemetry.ledger ? atomKey(makeAtom({ kind: "healing", size: action.formula, aim: aimOf(action) })) : null;
    for (const t of choice.targets) {
        mark(fight, actor, "used", featureOf(action), key);
        if (heal(fight, actor, t, amount, featureOf(action), key) > 0) mark(fight, actor, "landed", featureOf(action), key);
    }
}

export function buffAction(fight, actor, choice) {
    const { effect } = choice.action;
    for (const t of choice.targets) {
        addEffect(t, { feature: featureOf(choice.action), ...effect, expiry: durationFor(effect.duration, actor, t), ...viaOf(fight, choice.action, effect) }, actor.id);
        landedMods(fight, actor, effect.feature ?? featureOf(choice.action), t, true);
    }
}

/** A creature's Speed now: its spec's, and the best `speedBonus` an effect gives it (Triple Time). */
export const speedOf = (c) => (c.spec.speed ?? 25) + Math.max(0, ...c.effects.map((e) => e.speedBonus ?? 0));

/** Move up to Speed toward (or away from) a point, stopping at `stopAt` feet from it. */
/**
 * Stride toward `toward` — a creature, a creature's `position`, or a point — stopping within `stopAt` of it on a
 * free square, flanking if it can (engine/grid.mjs moveToward). `feet` defaults to the actor's Speed.
 */
export function stride(fight, actor, toward, stopAt, feet = speedOf(actor)) {
    if (cannotMove(actor)) return 0;
    const target = toward?.spec ? toward : fight.combatants.find((c) => c.position === toward) ?? toward;
    return moveToward(fight, actor, target, feet, stopAt);
}

/**
 * What a roll's effects at each degree are worth to the actor's side (#155): the conditions it lands priced by
 * what they cost, so a helper who flips the roll — a bonus that lands a frightened, a save bonus that keeps one off
 * an ally (Condition averted) — is credited for it. Read once per degree, on demand.
 */
function effectsByDegree(fight, actor, target, byDegree) {
    const memo = new Map();
    return (degree) => {
        if (!fight.effectsWorth) return 0;
        if (!memo.has(degree)) memo.set(degree, fight.effectsWorth(actor, target, byDegree(degree)));
        return memo.get(degree);
    };
}

/** What a use of an action costs, and what its actions were worth on the basics. A commanded companion's are paid for by the command. */
function countSpent(fight, actor, action) {
    const { ledger } = fight.telemetry;
    if (actor.spec.companionOf && !actor.spec.independent) return;
    if (ledger.seats && !ledger.seats.includes(actor.seat)) return;
    const actions = costOf(action);
    const r = action.resource;
    spend(ledger, actor.seat, featureOf(action), { actions, focus: r?.focus ?? 0, rank: r?.slot ?? null, basic: basicWorth(fight, actor, actions), plain: basicsOf(actor.spec).includes(action) });
}

/** Run something as one use of a feature, so that all it earned is known to be that use's (`spent.along`). */
function during(fight, seat, feature, run) {
    const t = fight.telemetry;
    const outer = t.using;
    t.using = [seat, feature];
    try {
        return run();
    } finally {
        t.using = outer;
    }
}

/** Run one chosen action, paying its cost and resource. */
export function execute(fight, actor, choice) {
    if (!fight.telemetry.ledger) return carryOut(fight, actor, choice);
    countSpent(fight, actor, choice.action);
    // A companion's actions are part of whatever its owner is doing.
    if (actor.spec.companionOf && !actor.spec.independent) return carryOut(fight, actor, choice);
    return during(fight, actor.seat, featureOf(choice.action), () => carryOut(fight, actor, choice));
}

function carryOut(fight, actor, choice) {
    const { action } = choice;
    actor.actionsLeft -= costOf(action);
    payResource(actor, action);
    // "It can't use this again for 1d4 rounds": counted down as its turns start (fight.mjs).
    if (action.recharge) actor.recharging.set(action.id, rollFormula(String(action.recharge), fight.rng));
    const traits = traitsOf(action);
    fight.emit("actionStart", { actor, action, choice });
    // A reaction (Counterspell) may have ended the spell as it began: `choice.countered`.
    if (choice.countered) {
        fight.emit("actionCountered", { actor, action, choice });
        return;
    }
    if (traits.has("manipulate") && offerReactiveStrikes(fight, actor, "manipulate")) {
        // A plugin may keep the action going (Steady Spellcasting's flat check) by clearing `disruption.disrupted`.
        const disruption = { disrupted: true };
        fight.emit("disrupting", { actor, action, choice, disruption });
        if (disruption.disrupted) {
            fight.emit("actionDisrupted", { actor, action });
            return;
        }
    }
    if (fight.stupefiedFails?.(actor, action) || fight.grabbedFails?.(actor, action, traits)) return;
    // A Step is a move action that triggers nothing; every other move action can be punished as it starts.
    if (traits.has("move") && action.kind !== "step") offerReactiveStrikes(fight, actor, "move");
    if (!isUp(actor)) return;
    // A sustained spell: what it puts on the board is watched, so it can end with the spell (engine/sustain.mjs).
    const seen = watchSustained(fight, actor, action);
    actor.acting = action;
    const granter = grantedBy(actor);
    perform(fight, actor, choice);
    grantedBy(granter);
    actor.acting = null;
    if (seen) beginSustained(fight, actor, action, choice, seen);
    fight.emit("actionEnd", { actor, action, choice });
}

/** What an action does, once it is paid for and under way: the executor its kind names. */
export function perform(fight, actor, choice) {
    const { action } = choice;
    switch (action.kind) {
        case "strike": strike(fight, actor, choice); break;
        case "save": saveAction(fight, actor, choice); break;
        case "check": checkAction(fight, actor, choice); break;
        case "heal": healAction(fight, actor, choice); break;
        case "buff": buffAction(fight, actor, choice); break;
        case "escape": escape(fight, actor); break;
        case "stride": stride(fight, actor, choice.point, choice.stopAt ?? 0); break;
        case "step": {
            if (choice.away) {
                retreat(fight, actor, choice.away, 5);
                break;
            }
            const to = choice.point?.spec ? choice.point : fight.combatants.find((c) => c.position === choice.point) ?? choice.point;
            moveToward(fight, actor, to, 5, to?.spec ? 5 : 0);
            break;
        }
        case "stand": removeCondition(actor, "prone"); break;
        case "raise-shield":
            addEffect(actor, {
                slug: "raise-shield",
                shieldRaised: true,
                modifiers: [{ domains: ["ac"], value: actor.spec.shield.ac ?? 2, type: "circumstance" }],
                expiry: { of: actor.id, phase: "start", turns: 1 },
            }, actor.id);
            break;
        case "custom": action.run(fight, actor, choice); break;
        case "sustain": sustainSpell(fight, actor, choice.sustain, { again: choice.again }); break;
        default: throw new Error(`Unknown action kind: ${action.kind}`);
    }
}

/**
 * Sustain one running spell (`entry`, engine/sustain.mjs): it lasts to the end of the caster's next turn, and what it
 * does again (`again`, chosen by the policy: a new target, the area's occupants) and its own `onSustain` happen now.
 * Whatever they put on the board ends with the spell too. The Sustain action pays for this through `execute`; Cackle
 * and Effortless Concentration call it directly, and `feature` names them.
 */
export function sustainSpell(fight, actor, entry, { again = null, feature = null } = {}) {
    if (!entry || !(actor.sustaining ?? []).includes(entry)) return;
    markSustained(fight, entry);
    const seen = snapshot(fight);
    if (again && (!again.targets?.length || again.targets.some((t) => t && isUp(t)))) {
        perform(fight, actor, again);
        for (const t of again.targets ?? []) if (t) entry.hit.add(t.id);
    }
    entry.sustain.onSustain?.(fight, actor, entry);
    restamp(fight, actor, entry, seen);
    fight.emit("sustained", { actor, entry, feature });
}

function payResource(actor, action) {
    const r = action.resource;
    if (r?.focus) actor.focus -= r.focus;
    if (r?.slot) actor.slots[r.slot] -= 1;
    const f = action.frequency;
    if (f) {
        const key = action.id;
        const map = f.per === "day" ? actor.dayUsed : actor.used;
        map.set(key, (map.get(key) ?? 0) + 1);
    }
}

/** Whether an action can be paid for now. */
export function affordable(actor, action) {
    // A reaction or a free action ("reaction", "free": a spell's own time) is never a turn's choice: whoever has it answers its trigger with a plugin.
    if (typeof costOf(action) !== "number" || costOf(action) > actor.actionsLeft) return false;
    const r = action.resource;
    if (r?.focus && actor.focus < r.focus) return false;
    if (r?.slot && !(actor.slots[r.slot] > 0)) return false;
    if (action.recharge && (actor.recharging?.get(action.id) ?? 0) > 0) return false;
    const f = action.frequency;
    if (f) {
        const map = f.per === "day" ? actor.dayUsed : actor.used;
        if ((map.get(action.id) ?? 0) >= (f.max ?? 1)) return false;
    }
    return true;
}

export { alliesOf, foesOf };
