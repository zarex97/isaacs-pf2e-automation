/**
 * The feat compiler (ADR 0012): a class feat's or feature's rule elements turned into what a Build carries, where
 * they follow a pattern the engine can play. What it cannot read is returned as reasons, so the Catalogue can say
 * the item is Unmodelled (or partly modelled) rather than silently worth nothing.
 *
 *   compileItem(item, ctx) → { status, standing, extra, saveAdjustments, iwr, speed, actions, reasons }
 *   applyCompiled(spec, compiled) → the spec with the compiled parts added
 *
 * `item` is the snapshot's shape (`sim/data/paizo-feats.json`, or a homebrew item read the same way). `ctx` is
 * `{ level, attr: { str, dex, … }, options: Set }`: the Build's level, attribute modifiers, and the roll options its
 * predicates may ask for (`class:fighter`, `feature:…`, `feat:…`).
 *
 * Patterns:
 *   FlatModifier          a standing modifier on AC, saves, attack, damage, Perception, a skill, or Speed
 *   DamageDice            extra dice on Strikes (precision under an off-guard predicate rides the off-guard rule)
 *   AdjustDegreeOfSuccess a save's degree step
 *   Resistance / Weakness / Immunity, BaseSpeed
 *   an activity with a self-effect: a buff action whose effect's rules are compiled the same way
 * Everything else — RollOption, Note, ItemAlteration, ChoiceSet, GrantItem, a predicate on the target or the item —
 * is a reason, and an item with no rules at all is "text only".
 */

/** pf2e selectors → engine domains (sim/rules/modifiers.mjs). */
const SELECTOR = {
    ac: ["ac"],
    "saving-throw": ["saving-throw"], fortitude: ["fortitude"], reflex: ["reflex"], will: ["will"],
    attack: ["attack"], "attack-roll": ["attack"], "strike-attack-roll": ["strike"],
    "melee-attack-roll": ["melee-attack"], "melee-strike-attack-roll": ["melee-attack"],
    "ranged-attack-roll": ["ranged-attack"], "ranged-strike-attack-roll": ["ranged-attack"],
    damage: ["damage"], "strike-damage": ["strike-damage"], "weapon-damage": ["strike-damage"], "unarmed-damage": ["strike-damage"],
    "melee-strike-damage": ["melee-damage"], "melee-damage": ["melee-damage"], "ranged-strike-damage": ["ranged-damage"], "ranged-damage": ["ranged-damage"],
    perception: ["perception"],
    "skill-check": ["skill"], athletics: ["skill:athletics"], acrobatics: ["skill:acrobatics"], intimidation: ["skill:intimidation"],
    deception: ["skill:deception"], diplomacy: ["skill:diplomacy"], medicine: ["skill:medicine"], stealth: ["skill:stealth"],
};
const SPEED = new Set(["speed", "land-speed", "all-speeds"]);
const STRIKE_DAMAGE = new Set(["strike-damage", "weapon-damage", "unarmed-damage", "melee-strike-damage", "ranged-strike-damage", "melee-damage"]);
const INERT_KEYS = new Set(["Note"]);
/** Rules that wire an item up rather than do something: they neither count for nor against it. */
const STRUCTURAL = new Set(["RollOption", "ChoiceSet", "GrantItem", "EphemeralEffect", "ActorTraits", "Sense", "CraftingAbility", "SpecialStatistic"]);

/**
 * Split off the plain `self:effect:<slug>` terms of a predicate: they become a requirement the engine checks as the
 * fight goes (a modifier that holds while its owner carries that effect — a stance, a rage), and the rest is decided.
 */
function splitEffectTerms(predicate) {
    const list = Array.isArray(predicate) ? predicate : predicate ? [predicate] : [];
    const effects = list.filter((p) => typeof p === "string" && p.startsWith("self:effect:")).map((p) => p.slice("self:effect:".length));
    return { effects, rest: list.filter((p) => !(typeof p === "string" && p.startsWith("self:effect:"))) };
}

/** Prefixes a Build knows the whole truth about: an absent option of these is false, not unknown. */
const KNOWN_PREFIXES = ["class:", "feature:", "feat:"];

/**
 * A predicate against the Build's options, three ways: true, false, or null when it asks about something only the
 * fight knows (the target, the item, an effect that comes and goes).
 */
export function decide(predicate, options, level = 0) {
    const term = (p) => {
        if (typeof p === "string") {
            if (options.has(p)) return true;
            return KNOWN_PREFIXES.some((k) => p.startsWith(k)) ? false : null;
        }
        if (p?.not !== undefined) {
            const v = term(p.not);
            return v === null ? null : !v;
        }
        if (Array.isArray(p?.or)) {
            const vs = p.or.map(term);
            return vs.includes(true) ? true : vs.includes(null) ? null : false;
        }
        if (Array.isArray(p?.and)) return all(p.and);
        if (Array.isArray(p?.nor)) {
            const vs = p.nor.map(term);
            return vs.includes(true) ? false : vs.includes(null) ? null : true;
        }
        if (p?.gte || p?.lte || p?.gt || p?.lt) {
            const [op] = Object.keys(p);
            const [a, b] = p[op];
            const val = (x) => (x === "self:level" ? level : Number(x));
            const [x, y] = [val(a), val(b)];
            if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
            return op === "gte" ? x >= y : op === "lte" ? x <= y : op === "gt" ? x > y : x < y;
        }
        return null;
    };
    const all = (list) => {
        const vs = list.map(term);
        return vs.includes(false) ? false : vs.includes(null) ? null : true;
    };
    return all(Array.isArray(predicate) ? predicate : predicate ? [predicate] : []);
}

/**
 * A rule's value: a number, or one of pf2e's small formulas over the actor — `@actor.level`, an attribute modifier,
 * `ternary`, `gte`/`lte`, `max`/`min`, `floor`/`ceil`. Anything referring to an item, a weapon or a spell is null.
 */
export function evaluate(value, ctx) {
    if (typeof value === "number") return value;
    if (value == null || typeof value === "object") return null;
    let expr = String(value).trim();
    if (/@(weapon|item|spell|blast|target|parent)/.test(expr) || /flags\./.test(expr)) return null;
    expr = expr
        .replace(/@actor\.level/g, String(ctx.level))
        .replace(/@actor\.(?:abilities|system\.abilities)\.(\w+)\.mod/g, (m, a) => String(ctx.attr?.[a] ?? 0));
    if (/@/.test(expr)) return null;
    if (!/^[\d\s+\-*/().,a-z]*$/i.test(expr)) return null;
    const fns = {
        ternary: (c, a, b) => (c ? a : b), gte: (a, b) => a >= b, lte: (a, b) => a <= b, gt: (a, b) => a > b, lt: (a, b) => a < b,
        max: Math.max, min: Math.min, floor: Math.floor, ceil: Math.ceil, abs: Math.abs, eq: (a, b) => a === b,
    };
    if (/[a-z]+/i.test(expr.replace(/\b(ternary|gte|lte|gt|lt|max|min|floor|ceil|abs|eq)\b/g, ""))) return null;
    try {
        const v = Function(...Object.keys(fns), `"use strict"; return (${expr});`)(...Object.values(fns));
        return Number.isFinite(v) ? v : null;
    } catch {
        return null;
    }
}

/** Frequency → the engine's: a minute, ten minutes or an hour is once an encounter; a day is once a day. */
function frequencyOf(f) {
    if (!f?.per) return null;
    const per = String(f.per);
    if (/P1D|day/i.test(per)) return { per: "day", max: f.max ?? 1 };
    if (/round|turn/i.test(per)) return null;
    return { per: "encounter", max: f.max ?? 1 };
}

const physical = ["bludgeoning", "piercing", "slashing"];

/** One rule, compiled into `out`, or a reason why not. */
function compileRule(r, ctx, out, { asEffect = false } = {}) {
    if (INERT_KEYS.has(r.key) || STRUCTURAL.has(r.key)) return;
    const { effects: needs, rest } = splitEffectTerms(r.predicate);
    if (needs.length > 1) return out.reasons.push(`${r.key} under two effects at once`);
    const verdict = decide(rest, ctx.options, ctx.level);
    if (verdict === false) return; // a rule for another class, feature or level: it simply does not apply
    if (verdict === null) return out.reasons.push(`${r.key} under a predicate the fight decides (${summarize(r.predicate)})`);
    switch (r.key) {
        case "FlatModifier": {
            const selectors = [].concat(r.selector ?? []);
            const value = evaluate(r.value, ctx);
            if (value == null) return out.reasons.push(`FlatModifier with a value the compiler cannot read (${String(r.value).slice(0, 40)})`);
            if (selectors.every((s) => SPEED.has(s))) {
                if (asEffect || needs.length) return out.reasons.push("a Speed change that comes and goes");
                out.speed += value;
                return;
            }
            const domains = selectors.flatMap((s) => SELECTOR[s] ?? []);
            if (!domains.length || domains.length < selectors.length) return out.reasons.push(`FlatModifier on ${selectors.join(", ")}`);
            out.standing.push({ domains, value, type: r.type ?? "untyped", ...(needs.length ? { requiresEffect: needs[0] } : {}) });
            return;
        }
        case "DamageDice": {
            const selectors = [].concat(r.selector ?? []);
            if (!selectors.every((s) => STRIKE_DAMAGE.has(s))) return out.reasons.push(`DamageDice on ${selectors.join(", ")}`);
            const n = evaluate(r.diceNumber ?? 1, ctx);
            const die = r.dieSize ?? "d6";
            if (!n || !/^d\d+$/.test(die)) return out.reasons.push("DamageDice with dice the compiler cannot read");
            const melee = selectors.every((s) => s.startsWith("melee"));
            const ranged = selectors.every((s) => s.startsWith("ranged"));
            if (needs.length) return out.reasons.push(`DamageDice while ${needs[0]} lasts`);
            out.extra.push({
                formula: `${n}${die}`, type: r.damageType ?? "untyped", ...(r.category === "precision" ? { precision: true } : {}),
                ...(r.category === "persistent" ? { persistent: true } : {}), ...(melee ? { melee: true } : ranged ? { ranged: true } : {}),
            });
            return;
        }
        case "AdjustDegreeOfSuccess": {
            if (needs.length) return out.reasons.push(`AdjustDegreeOfSuccess while ${needs[0]} lasts`);
            const saves = r.selector === "saving-throw" ? ["fortitude", "reflex", "will"] : ["fortitude", "reflex", "will"].includes(r.selector) ? [r.selector] : null;
            if (!saves) return out.reasons.push(`AdjustDegreeOfSuccess on ${r.selector}`);
            for (const s of saves) out.saveAdjustments[s] = { ...(out.saveAdjustments[s] ?? {}), ...r.adjustment };
            return;
        }
        case "Resistance": case "Weakness": case "Immunity": {
            if (needs.length) return out.reasons.push(`${r.key} while ${needs[0]} lasts`);
            const types = [].concat(r.type ?? []).flatMap((t) => (t === "physical" ? physical : [t]));
            if (r.key === "Immunity") {
                out.iwr.immunities.push(...types);
                return;
            }
            const value = evaluate(r.value, ctx);
            if (value == null) return out.reasons.push(`${r.key} with a value the compiler cannot read`);
            const into = r.key === "Resistance" ? out.iwr.resistances : out.iwr.weaknesses;
            for (const t of types) into[t] = Math.max(into[t] ?? 0, value);
            return;
        }
        case "BaseSpeed": {
            if (r.selector === "land" || r.selector === "land-speed") {
                const v = evaluate(r.value, ctx);
                if (v != null) out.baseSpeed = Math.max(out.baseSpeed ?? 0, v);
            }
            return; // a fly, swim or climb Speed changes nothing on the benchmark's line
        }
        default:
            if (INERT_KEYS.has(r.key)) return;
            out.reasons.push(r.key);
    }
}

function summarize(predicate) {
    return JSON.stringify(predicate ?? []).slice(0, 60);
}

/**
 * Compile one item. `effects` is the snapshot's effects by name, for an activity's self-effect.
 * status: "compiled" (everything on it was read), "partial" (some was), "text" (no rules at all), "none".
 */
export function compileItem(item, ctx, effects = {}) {
    const out = { standing: [], extra: [], saveAdjustments: {}, iwr: { resistances: {}, weaknesses: {}, immunities: [] }, speed: 0, actions: [], reasons: [] };
    const rules = item.rules ?? [];
    const activity = ["action", "reaction", "free"].includes(item.actionType);
    if (activity) {
        const effect = item.selfEffect ? effects[item.selfEffect] : null;
        if (!effect) {
            out.reasons.push(rules.length ? "an activity whose effect is in its text" : "text only");
            return { ...out, status: rules.length ? "partial" : "text" };
        }
        const inner = { standing: [], extra: [], saveAdjustments: {}, iwr: out.iwr, speed: 0, actions: [], reasons: [] };
        for (const r of effect.rules) compileRule(r, ctx, inner, { asEffect: true });
        out.reasons.push(...inner.reasons);
        if (inner.standing.length && item.actionType === "action") {
            const rounds = effect.duration?.unit === "rounds" ? effect.duration.value : null;
            out.actions.push({
                id: item.slug ?? item.name, name: item.name, feature: item.name, kind: "buff", self: true, cost: item.actions ?? 1,
                traits: item.traits, ...(frequencyOf(item.frequency) ? { frequency: frequencyOf(item.frequency) } : {}),
                effect: { slug: item.slug ?? item.name, modifiers: inner.standing, ...(rounds ? { duration: { turns: rounds, phase: "start" } } : {}) },
            });
        } else if (inner.standing.length) {
            out.reasons.push(`a ${item.actionType} whose trigger the compiler cannot play`);
        }
        const read = out.actions.length > 0;
        return { ...out, status: read ? (out.reasons.length ? "partial" : "compiled") : "partial" };
    }
    if (!rules.some((r) => !INERT_KEYS.has(r.key) && !STRUCTURAL.has(r.key))) return { ...out, reasons: ["text only"], status: "text" };
    for (const r of rules) compileRule(r, ctx, out);
    const any = out.standing.length || out.extra.length || Object.keys(out.saveAdjustments).length || out.speed || out.baseSpeed
        || Object.keys(out.iwr.resistances).length || Object.keys(out.iwr.weaknesses).length || out.iwr.immunities.length;
    const status = !out.reasons.length ? "compiled" : any ? "partial" : "none";
    return { ...out, status };
}

/** Whether a compiled item adds anything a fight can feel. */
export function playable(c) {
    return !!(c && (c.standing.length || c.extra.length || Object.keys(c.saveAdjustments).length || c.speed || c.baseSpeed || c.actions.length
        || Object.keys(c.iwr.resistances).length || Object.keys(c.iwr.weaknesses).length || c.iwr.immunities.length));
}

/**
 * The spec with compiled items added: standing modifiers as an effect present all fight (`spec.standing`, which the
 * engine puts on at each encounter's start), extra Strike dice on its Strikes, save steps, IWR and Speed.
 */
export function applyCompiled(spec, compiled) {
    const out = { ...spec, actions: [...spec.actions] };
    for (const [name, c] of compiled) {
        // One standing effect per requirement: always on, or on while the owner carries a given effect.
        const groups = new Map();
        for (const m of c.standing) {
            const key = m.requiresEffect ?? "";
            if (!groups.has(key)) groups.set(key, []);
            const { requiresEffect, ...mod } = m;
            groups.get(key).push(mod);
        }
        for (const [needs, modifiers] of groups) {
            out.standing = [...(out.standing ?? []), { slug: `compiled:${name}${needs ? `:${needs}` : ""}`, feature: name, modifiers, ...(needs ? { requiresEffect: needs } : {}) }];
        }
        if (c.extra.length) {
            out.actions = out.actions.map((a) => {
                if (a.kind !== "strike" || a.spellAttack) return a;
                const ranged = (a.traits ?? []).includes("ranged") || (a.range ?? 0) > 0;
                const adds = c.extra.filter((e) => !(e.melee && ranged) && !(e.ranged && !ranged)).map((e) => ({
                    formula: e.formula, type: e.type === "untyped" ? a.type : e.type, ...(e.precision ? { precision: true } : {}),
                }));
                return adds.length ? { ...a, extra: [...(a.extra ?? []), ...adds] } : a;
            });
        }
        for (const [save, adj] of Object.entries(c.saveAdjustments)) {
            out.saveAdjustments = { ...(out.saveAdjustments ?? {}), [save]: { ...(out.saveAdjustments?.[save] ?? {}), ...adj } };
        }
        const r = c.iwr;
        if (Object.keys(r.resistances).length || Object.keys(r.weaknesses).length || r.immunities.length) {
            const iwr = { resistances: { ...(out.iwr?.resistances ?? {}) }, weaknesses: { ...(out.iwr?.weaknesses ?? {}) }, immunities: [...(out.iwr?.immunities ?? [])] };
            for (const [t, v] of Object.entries(r.resistances)) iwr.resistances[t] = Math.max(iwr.resistances[t] ?? 0, v);
            Object.assign(iwr.weaknesses, r.weaknesses);
            iwr.immunities.push(...r.immunities);
            out.iwr = iwr;
        }
        if (c.speed) out.speed = (out.speed ?? 25) + c.speed;
        if (c.baseSpeed) out.speed = Math.max(out.speed ?? 25, c.baseSpeed);
        if (c.actions.length) out.actions.push(...c.actions);
    }
    return out;
}
