/**
 * The extractor: pf2e item JSON (a Paizo pack entry or a homebrew `content/` file — the same format) turned into the
 * Simulator's action specs. It reads what JSON can say — damage, heightening, actions, area, range, defence, traits,
 * frequency, cost — and reports everything else on the item as **unmodelled**, so a verdict says what it rests on.
 *
 *   spellAction(item, { rank, dc, attack, options }) → { action, unmodelled }
 *   ridersToEffects(riders, { rank, baseRank, options }) → { byDegree, unmodelled }
 *   extractClass(slug, classItem, lookup) → { hp, keyAttributes, ranks, saveAdjustments, features }
 *
 * Riders are the automation's own authored riders (`Docs/riders.md`), in any flag scope: a condition, persistent
 * damage, extra damage, a further save or a push on a degree of the roll become the action's `effects`; every other
 * rider is unmodelled. `options` are the roll options a predicate may ask for (`feature:refined-release`): a rider
 * or an alternate area whose predicate they do not satisfy is left out.
 *
 * A spec adds only what JSON cannot: which spells a character prepares, when its policy uses them.
 */

import { parseFormula } from "./rules/dice.mjs";

/** Rule element keys and fields the extractor understands; anything else on an item is unmodelled. */
export const UNDERSTOOD_RULES = new Set(["FlatModifier", "DamageDice", "AdjustDegreeOfSuccess", "RollTwice"]);

const AREA_TYPES = { burst: "burst", cone: "cone", line: "line", emanation: "emanation", cylinder: "burst", cube: "burst", square: "burst" };

/** Add two formulas, merging dice of the same size: "6d6" + "2d6" is "8d6". */
export function addDice(a, b) {
    const x = parseFormula(a);
    const y = parseFormula(b);
    const dice = new Map();
    for (const d of [...x.dice, ...y.dice]) dice.set(d.faces, (dice.get(d.faces) ?? 0) + d.n);
    const flat = x.flat + y.flat;
    const parts = [...dice].filter(([, n]) => n).map(([faces, n]) => `${n}d${faces}`);
    if (flat) parts.push(String(flat));
    return parts.join("+").replace(/\+-/g, "-") || "0";
}

/** A formula grown by `steps` heightening steps, each adding `per`. */
export function heightened(formula, per, steps) {
    let out = formula;
    for (let i = 0; i < steps; i++) out = addDice(out, per);
    return out;
}

/** Action cost from a pf2e time value: "1", "2", "3", "1 to 3", "reaction", "free". The default is the most. */
export function costFromTime(value, pick = "max") {
    const v = String(value ?? "").trim();
    if (/reaction/i.test(v)) return "reaction";
    if (/free/i.test(v)) return "free";
    const nums = v.match(/\d/g)?.map(Number) ?? [];
    if (!nums.length) return 2;
    return pick === "min" ? Math.min(...nums) : Math.max(...nums);
}

function feetOf(range) {
    const m = String(range ?? "").match(/(\d+)\s*feet/);
    if (m) return Number(m[1]);
    if (/touch/i.test(String(range))) return 5;
    return 30;
}

/**
 * A spell (or focus spell, or cantrip) at a rank, as an action spec. `dc` and `attack` are the caster's spell DC
 * and spell attack. A spell with a save is a `save` action; one with the attack trait is a ranged strike that uses
 * the spell attack; a healing spell is a `heal` action; anything else is returned with its effects unmodelled.
 */
export function spellAction(item, { rank, dc, attack, cost, as = null, bonus = 0, options = new Set() } = {}) {
    const s = item.system;
    const base = s.level?.value ?? 1;
    const castRank = Math.max(base, rank ?? base);
    const traits = s.traits?.value ?? [];
    const unmodelled = [];
    const h = s.heightening;
    const steps = h?.type === "interval" ? Math.floor((castRank - base) / (h.interval ?? 1)) : 0;

    const damage = Object.entries(s.damage ?? {}).map(([key, d]) => ({
        formula: steps && h.damage?.[key] ? heightened(d.formula, h.damage[key], steps) : d.formula,
        type: d.type ?? "untyped",
        healing: (d.kinds ?? []).includes("healing") && !(d.kinds ?? []).includes("damage"),
        persistent: d.category === "persistent",
    }));
    if (h?.type === "fixed") unmodelled.push("fixed heightening");

    let area = s.area ? { type: AREA_TYPES[s.area.type] ?? "burst", size: s.area.value } : null;
    // An authored alternate area whose predicate the options meet (Refined Release's wider emanation).
    for (const alt of flagsOf(item, "areaTargeting")?.alternateArea ?? []) {
        if (alt.area && predicateHolds(alt.predicate, options)) area = { type: AREA_TYPES[alt.area.type] ?? "burst", size: alt.area.value };
    }
    if (area && h?.type === "interval" && h.area && steps) area = { ...area, size: area.size + h.area * steps };
    // Whom the area catches (the grid's friendly fire): the spell's own text, read at extraction, or an authored
    // `areaTargeting.affects` on homebrew content; pf2e's default is every creature in it.
    const authored = flagsOf(item, "areaTargeting")?.affects;
    const affects = area ? s.affects ?? (authored === "enemies" || authored === "allies" ? authored : authored ? "all" : "all") : undefined;
    const riders = ridersToEffects(flagsOf(item, "riders") ?? [], { steps: Math.max(0, castRank - base), options });
    unmodelled.push(...riders.unmodelled);
    for (const key of ["lingering", "bypass", "overlap", "chargeSpend"]) if (flagsOf(item, key)) unmodelled.push(key);
    const effects = Object.keys(riders.byDegree).length ? { effects: riders.byDegree } : {};
    const actionCost = cost ?? costFromTime(s.time?.value);
    const id = item.system.slug ?? item.name;
    const common = {
        id, name: item.name, cost: actionCost, rank: castRank,
        traits: [...traits, "manipulate"].filter((t, i, a) => a.indexOf(t) === i),
        range: feetOf(s.range?.value),
    };

    for (const r of s.rules ?? []) if (!UNDERSTOOD_RULES.has(r.key)) unmodelled.push(`rule ${r.key}`);
    if (s.duration?.value && !damage.length) unmodelled.push(`lasting effect (${s.duration.value})`);

    const save = s.defense?.save;
    const healing = damage.find((d) => d.healing || (s.damage && Object.values(s.damage).some((x) => (x.kinds ?? []).includes("healing"))));
    const hurting = damage.filter((d) => !d.healing);
    let action;
    // A spell that both heals and harms (heal, harm) is cast for its healing unless the spec asks otherwise.
    if (healing && as !== "damage") {
        action = { ...common, kind: "heal", formula: bonus ? addDice(healing.formula, String(bonus)) : healing.formula };
    } else if (save && hurting.length) {
        action = {
            ...common, kind: "save", dc, save: save.statistic, basic: !!save.basic,
            damage: hurting.map(({ formula, type, persistent }) => ({ formula, type, persistent })),
            area: area ?? { type: "single" },
            ...(affects ? { affects } : {}),
            incapacitation: traits.includes("incapacitation"),
            ...effects,
        };
    } else if (save && Object.keys(riders.byDegree).length) {
        // A save that only imposes conditions (a binding, a hypnosis): its riders are the whole of it.
        action = {
            ...common, kind: "save", dc, save: save.statistic, basic: false, damage: [],
            area: area ?? { type: "single" },
            ...(affects ? { affects } : {}),
            incapacitation: traits.includes("incapacitation"),
            ...effects,
        };
    } else if (traits.includes("attack") && hurting.length) {
        action = {
            ...common, kind: "strike", attack,
            damage: hurting.map(({ formula, type, persistent }) => ({ formula, type, persistent })),
            traits: [...common.traits, "ranged"],
            ...effects,
        };
    } else {
        action = null;
        unmodelled.push("no damage, save, attack or healing the extractor can read");
    }
    return { action, unmodelled };
}

/** Rider apply types the extractor turns into effects; the rest are a spec's or unmodelled. */
export const UNDERSTOOD_RIDERS = new Set(["condition", "persistent-damage", "damage", "save", "teleport"]);

const DEGREE_NAMES = ["criticalFailure", "failure", "success", "criticalSuccess"];

/** Whether `options` satisfy a predicate: plain strings must all be present; anything richer is not decided, so false. */
export function predicateHolds(predicate, options = new Set()) {
    const list = Array.isArray(predicate) ? predicate : predicate ? [predicate] : [];
    return list.every((p) => (typeof p === "string" ? options.has(p) : p?.not !== undefined && typeof p.not === "string" ? !options.has(p.not) : false));
}

function riderDuration(d) {
    if (!d || d.unit !== "rounds") return null; // minutes, hours: the rest of the encounter
    return { turns: d.value ?? 1, phase: d.expiry === "turn-start" ? "start" : "end" };
}

/** A rider's own heightening: `perStep` added every `perStepInterval` ranks above the item's. */
function riderFormula(apply, steps) {
    const every = apply.perStepInterval ?? 1;
    return apply.perStep ? heightened(apply.formula, apply.perStep, Math.floor(steps / every)) : apply.formula;
}

function flagsOf(item, key) {
    for (const scope of Object.values(item.flags ?? {})) if (scope?.[key] !== undefined) return scope[key];
    return undefined;
}

/** One rider as an engine effect, or the reason it is unmodelled. */
function riderEffect(r, steps, options) {
    const a = r.apply ?? {};
    const self = r.self ? { self: true } : {};
    switch (a.type) {
        case "condition":
            return { effect: { type: "condition", slug: a.slug, value: a.value ?? 1, duration: riderDuration(r.duration), ...self }, note: a.escapeDc ? `${a.slug}: the Escape is not modelled` : null };
        case "persistent-damage":
            return { effect: { type: "persistent", formula: riderFormula(a, steps), damageType: a.damageType ?? "untyped", ...self } };
        case "damage":
            if (!a.formula) return { why: "damage that is not a formula" };
            return { effect: { type: "damage", formula: riderFormula(a, steps), damageType: a.damageType ?? "untyped", multiplier: a.multiplier ?? 1, ...self } };
        case "teleport":
            if (a.direction !== "away") return { why: `teleport ${a.direction ?? ""}`.trim() };
            return { effect: { type: "push", feet: a.distance ?? 5, ...self } };
        case "save": {
            const nested = ridersToEffects(a.riders ?? [], { steps, options, nestedSave: true });
            const area = r.area?.type ? { type: r.area.type === "emanation" ? "emanation" : "burst", size: r.area.value } : null;
            return {
                effect: {
                    type: "save", save: a.statistic, dc: a.dc === "reiatsu" || a.dc === "class" || a.dc == null ? "class" : a.dc, basic: !!a.basic,
                    ...(nested.damage.length ? { damage: nested.damage.map(({ multiplier, ...d }) => d) } : {}),
                    ...(nested.damage[0]?.multiplier ? { damageMultiplier: nested.damage[0].multiplier } : {}),
                    effects: nested.byDegree, ...(area ? { area } : {}),
                },
                notes: nested.unmodelled,
            };
        }
        default:
            return { why: `rider ${a.type ?? "(no type)"}` };
    }
}

/**
 * Riders as effects by degree. A rider with no `outcomes` inside a save (`nestedSave`) that deals damage is the
 * save's own damage; anywhere else it is unmodelled, since it fires on something other than the roll's degree.
 */
export function ridersToEffects(riders = [], { rank, baseRank = rank, steps, options = new Set(), nestedSave = false } = {}) {
    const n = steps ?? Math.max(0, (rank ?? 0) - (baseRank ?? 0));
    const byDegree = {};
    const damage = [];
    const unmodelled = [];
    for (const r of riders) {
        if (r.predicate && !predicateHolds(r.predicate, options)) {
            // A predicate richer than plain terms cannot be decided here: say so rather than drop the rider unseen.
            const list = Array.isArray(r.predicate) ? r.predicate : [r.predicate];
            if (list.some((p) => typeof p !== "string" && !(p?.not !== undefined && typeof p.not === "string"))) unmodelled.push(`rider ${r.apply?.type ?? "?"} under a predicate it cannot decide`);
            continue;
        }
        if (r.event && r.event !== "strike-resolved") {
            unmodelled.push(`rider on ${r.event} (${r.apply?.type ?? "?"})`);
            continue;
        }
        const out = riderEffect(r, n, options);
        if (!out.effect) {
            unmodelled.push(out.why);
            continue;
        }
        if (out.note) unmodelled.push(out.note);
        if (out.notes?.length) unmodelled.push(...out.notes);
        if (!r.outcomes?.length) {
            if (nestedSave && out.effect.type === "damage") damage.push({ formula: out.effect.formula, type: out.effect.damageType, ...(out.effect.multiplier !== 1 ? { multiplier: out.effect.multiplier } : {}) });
            else unmodelled.push(`rider ${r.apply?.type} on every outcome`);
            continue;
        }
        for (const o of r.outcomes) if (DEGREE_NAMES.includes(o)) (byDegree[o] ??= []).push(out.effect);
    }
    return { byDegree, damage, unmodelled };
}

/** Rule elements on an item the Simulator does not read, by key. */
export function unmodelledRules(item) {
    return (item.system?.rules ?? []).filter((r) => !UNDERSTOOD_RULES.has(r.key)).map((r) => r.key);
}

/**
 * A class item's chassis: Hit Points, key attributes, starting ranks and every rank increase its features grant, by
 * level. `lookup(entry)` finds the feature item for one of the class's `system.items` entries (by uuid or name), or
 * null. Used on pf2e's packs (build/sim-extract-paizo.mjs) and on a homebrew class's `content/` alike; a homebrew
 * class that grants pf2e's own features (Juggernaut, Evasion) finds them in the snapshot's `coreFeatures`.
 */
/**
 * Does a predicate allow this class? Only class:… terms can be decided here; every other term is unknown, and an
 * unknown never rules a rule out (`{ not: "class:barbarian" }` allows a fighter; `["class:champion"]` does not).
 */
export function predicateAllows(predicate, slug) {
    const judge = (st) => {
        if (typeof st === "string") return st.startsWith("class:") ? st === `class:${slug}` : null;
        if (st?.not !== undefined) {
            const v = judge(st.not);
            return v === null ? null : !v;
        }
        if (Array.isArray(st?.or)) {
            const vs = st.or.map(judge);
            return vs.includes(true) ? true : vs.includes(null) ? null : false;
        }
        if (Array.isArray(st?.and)) return all(st.and);
        return null;
    };
    const all = (list) => {
        const vs = list.map(judge);
        return vs.includes(false) ? false : vs.includes(null) ? null : true;
    };
    return all(Array.isArray(predicate) ? predicate : predicate ? [predicate] : []) !== false;
}

const SAVES = new Set(["fortitude", "reflex", "will"]);
const ARMOR = new Set(["unarmored", "light", "medium", "heavy"]);
const WEAPONS = new Set(["simple", "martial", "advanced", "unarmed"]);

export function extractClass(slug, cls, lookup) {
    const s = cls.system;
    const ranks = {};
    const set = (key, level, rank) => {
        ranks[key] ??= {};
        ranks[key][level] = Math.max(ranks[key][level] ?? 0, rank);
    };
    for (const [k, v] of Object.entries(s.attacks)) if (WEAPONS.has(k)) set(k, 1, v);
    for (const [k, v] of Object.entries(s.defenses)) if (ARMOR.has(k)) set(k, 1, v);
    for (const [k, v] of Object.entries(s.savingThrows)) set(k, 1, v);
    set("perception", 1, s.perception);
    set("classDC", 1, 1);
    if (s.spellcasting) set("spellcasting", 1, s.spellcasting);

    const adjustments = [];
    const list = [];
    for (const item of Object.values(s.items).sort((a, b) => a.level - b.level)) {
        const feature = lookup(item);
        if (!feature) {
            list.push({ level: item.level, name: item.name, missing: true });
            continue;
        }
        const level = item.level;
        for (const [k, v] of Object.entries(feature.system.subfeatures?.proficiencies ?? {})) {
            const key = k === slug ? "classDC" : k;
            set(key, level, v.rank);
        }
        const keys = [];
        for (const r of feature.system.rules ?? []) {
            keys.push(r.key);
            if (!predicateAllows(r.predicate, slug)) continue;
            if (r.key === "ActiveEffectLike" && /\.rank$/.test(r.path ?? "") && Number.isFinite(Number(r.value))) {
                const m = r.path.match(/(?:attacks|defenses)\.(\w+)\.rank$|saves\.(\w+)\.rank$|(spellcasting|perception)\.rank$/);
                const key = m?.[1] ?? m?.[2] ?? m?.[3];
                if (key && !key.includes("{")) set(key, level, Number(r.value));
                else if (key === undefined && r.path.includes("pathToPerfection")) set("pathToPerfection", level, Number(r.value));
            }
            if (r.key === "MartialProficiency" && Number.isFinite(Number(r.value))) set("chosenWeapon", level, Number(r.value));
            if (r.key === "AdjustDegreeOfSuccess" && (SAVES.has(r.selector) || String(r.selector).includes("pathToPerfection"))) {
                adjustments.push({ level, save: SAVES.has(r.selector) ? r.selector : "chosen", adjustment: r.adjustment, feature: feature.name });
            }
        }
        list.push({ level, name: feature.name, slug: feature.system.slug ?? null, rules: [...new Set(keys)] });
    }
    return {
        hp: s.hp,
        keyAttributes: s.keyAbility.value,
        ranks,
        saveAdjustments: adjustments,
        features: list,
    };
}
