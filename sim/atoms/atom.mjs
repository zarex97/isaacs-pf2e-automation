/**
 * An Atom (#339): one rule effect on one creature — frightened 1, +1 status to attack, 2d6 fire — with how it is delivered,
 * whom it is aimed at and how long it lasts. A feature is a bundle of them, and the same effect from two classes is one Atom.
 *
 *   { kind, slug, size, type, delivery, aim, duration }
 *
 *   kind      one of KINDS
 *   slug      what it is: the condition, the statistics a modifier touches, the feature itself for what has no finer name
 *   size      how much: a condition's value, a modifier, a dice formula, feet
 *   type      a bonus's kind (status, circumstance, item, untyped), or a damage type
 *   delivery  "auto", "strike", "check", or "save" with the save: "will save"
 *   aim       "self", a number of targets, or an area ("10-foot burst")
 *   duration  rounds, "open" for what stays until something ends it, or null for what happens at once
 *
 * What an Atom cost (actions, a reaction, a slot) is its feature's, not its own, so it is kept with the feature (ledger.mjs):
 * frightened 1 for one action and for two is the same frightened 1.
 *
 * `atomKey` is an Atom as text, the same for equal Atoms, and `describe` is how a reader is told of it. Nothing here is
 * asked for unless a Ledger is kept.
 */
export const KINDS = ["damage", "persistent", "modifier", "condition", "actions", "movement", "temp-hp", "healing", "reroll", "reduction", "other"];

const FIELDS = ["kind", "slug", "size", "type", "delivery", "aim", "duration"];
const DEFAULTS = { slug: "", size: "", type: "", delivery: "auto", aim: 1, duration: null };

export function atom(fields) {
    if (!KINDS.includes(fields.kind)) throw new Error(`No kind of Atom "${fields.kind}"; there are ${KINDS.join(", ")}`);
    const out = {};
    for (const f of FIELDS) out[f] = fields[f] ?? DEFAULTS[f] ?? null;
    return out;
}

/** `condition:frightened:1||will save|1|1`: every field in order, so that equal Atoms are equal text. */
export const atomKey = (a) => [`${a.kind}:${a.slug}:${a.size}`, a.type, a.delivery, a.aim, a.duration ?? ""].join("|");

/** The Atom a key was made from. */
export function atomFrom(key) {
    const [what, type, delivery, aim, duration] = key.split("|");
    const [kind, ...rest] = what.split(":");
    const num = (x) => (x !== "" && Number.isFinite(Number(x)) ? Number(x) : x);
    return { kind, slug: rest.slice(0, -1).join(":"), size: num(rest.at(-1)), type, delivery, aim: num(aim), duration: duration === "" ? null : num(duration) };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Reading one off the engine's data                                                                */
/* ------------------------------------------------------------------------------------------------ */

/** How an action reaches its target. */
export function deliveryOf(action) {
    if (!action) return "auto";
    if (action.kind === "strike") return "strike";
    if (action.kind === "save") return `${action.save} save`;
    if (action.kind === "check") return "check";
    return "auto";
}

/** Whom an action is aimed at: itself, so many, or an area. */
export function aimOf(action) {
    if (!action) return 1;
    const a = action.area;
    if (a && a.type !== "single") return `${a.size ?? "?"}-foot ${a.type}${a.maxTargets ? `, ${a.maxTargets} at most` : ""}`;
    if (action.kind === "buff") return action.self ? "self" : `allies within ${action.radius ?? 30} feet`;
    return 1;
}

/** Rounds a condition is put on for: its own value's, for frightened, which falls by one a round; with none said, it stays. */
const roundsOf = (slug, value, duration) => duration?.turns ?? (slug === "frightened" ? value : slug === "stunned" ? 1 : "open");

/** The statistics a modifier touches, in the engine's own words, the widest first. */
const touched = (domains) => [...(domains ?? [])].sort().join("+") || "nothing";

/** What an action's effect puts on a creature. A kind with no finer name is `other`, under its feature's: nothing is left out in silence. */
export function atomOf(effect, action = null, feature = null) {
    const how = { delivery: effect.atomVia ?? deliveryOf(action), aim: effect.self ? "self" : aimOf(action) };
    switch (effect.type) {
        case "condition": return atom({ ...how, kind: "condition", slug: effect.slug, size: effect.value ?? 1, duration: roundsOf(effect.slug, effect.value ?? 1, effect.duration) });
        case "persistent": return atom({ ...how, kind: "persistent", size: effect.formula, type: effect.damageType ?? "untyped" });
        case "push": return atom({ ...how, kind: "movement", slug: "push", size: effect.feet ?? 5 });
        case "damage": return atom({ ...how, kind: "damage", size: effect.formula, type: effect.damageType ?? "untyped" });
        case "affliction": return atom({ ...how, kind: "other", slug: effect.affliction?.slug ?? feature ?? "affliction" });
        default: return atom({ ...how, kind: "other", slug: feature ?? effect.effect?.slug ?? effect.slug ?? effect.type ?? "effect" });
    }
}

/** A condition already on a creature, however it got there. */
export const conditionAtom = (c) => c.atom ?? atomKey(atom({ kind: "condition", slug: c.slug, size: c.value ?? 1, duration: roundsOf(c.slug, c.value ?? 1, c.lasts ? { turns: c.lasts } : null) }));

/** One modifier of an effect a creature carries (`of`, where the engine says), or one the roll brought itself (a flank). */
export function modifierAtom(m) {
    const e = m.of;
    if (e?.conditionOf) return conditionAtom(e.conditionOf);
    return atomKey(atom({
        kind: "modifier", slug: touched(m.domains), size: m.value, type: m.type ?? "untyped", delivery: e?.atomVia?.delivery ?? "auto", aim: e?.atomVia?.aim ?? 1,
        duration: e ? e.atomVia?.duration ?? e.lasts ?? "open" : null,
    }));
}

/** An action's own damage, an Atom for each type it deals: its weapon's dice apart from a rune's or a rider's. */
export function damageAtoms(action, byType) {
    const how = { delivery: deliveryOf(action), aim: aimOf(action) };
    const said = new Map();
    const list = [].concat(action?.damage ?? [], action?.extra ?? []);
    for (const d of list) {
        const [formula, type] = typeof d === "string" ? [d, action.type ?? "untyped"] : [d.formula, d.type];
        if (d.persistent) continue;
        said.set(type, said.has(type) ? `${said.get(type)}+${formula}` : formula);
    }
    const total = [...byType.values()].reduce((s, v) => s + Math.max(0, v), 0);
    return [...byType].filter(([, v]) => v > 0).map(([type, v]) => ({ key: atomKey(atom({ ...how, kind: "damage", size: said.get(type) ?? "", type })), share: v / total }));
}

/** What a credit with no Atom of its own is filed as: its kind read off the pillar, its name the feature's. */
const BY_PILLAR = { effectiveDamage: "damage", contributed: "other", mitigated: "reduction", effectiveHealing: "healing", denialValue: "actions" };
const BY_NAME = { "temporary Hit Points": "temp-hp", kiting: "movement", "body-block": "movement" };
export const plainAtom = (pillar, feature) => atomKey(atom({ kind: BY_NAME[feature] ?? BY_PILLAR[pillar] ?? "other", slug: feature ?? "unnamed" }));

/* ------------------------------------------------------------------------------------------------ */
/*  Telling a reader                                                                                 */
/* ------------------------------------------------------------------------------------------------ */

const signed = (n) => (Number(n) > 0 ? `+${n}` : `${n}`.replace("-", "−"));

function what(a) {
    switch (a.kind) {
        case "condition": return ["off-guard", "prone", "grabbed", "restrained", "immobilized", "paralyzed", "petrified", "fleeing", "confused", "blinded", "dazzled", "deafened", "fascinated", "fatigued", "unconscious", "quickened"].includes(a.slug) ? a.slug : `${a.slug} ${a.size}`;
        case "modifier": return `${signed(a.size)}${a.type && a.type !== "untyped" ? ` ${a.type}` : ""} to ${a.slug.split("+").join(", ")}`;
        case "damage": return `${a.size ? `${a.size} ` : ""}${a.type ? `${a.type} ` : ""}damage${a.slug ? ` (${a.slug})` : ""}`;
        case "persistent": return `${a.size} persistent ${a.type}`;
        case "movement": return a.slug === "push" ? `pushed ${a.size} feet` : a.slug;
        case "healing": return `${a.size ? `${a.size} ` : ""}healing${a.slug ? ` (${a.slug})` : ""}`;
        case "temp-hp": return "temporary Hit Points";
        case "actions": return `actions lost (${a.slug})`;
        case "reduction": return `damage kept off (${a.slug})`;
        case "reroll": return `a die changed (${a.slug})`;
        default: return a.slug;
    }
}

/** "frightened 1, Will save, 1 target, 1 round". */
export function describe(a) {
    const it = typeof a === "string" ? atomFrom(a) : a;
    const out = [what(it)];
    if (it.delivery !== "auto") out.push(it.delivery.charAt(0).toUpperCase() + it.delivery.slice(1));
    out.push(typeof it.aim === "number" ? `${it.aim} target${it.aim === 1 ? "" : "s"}` : it.aim);
    if (it.duration === "open") out.push("until it ends");
    else if (it.duration != null) out.push(`${it.duration} round${it.duration === 1 ? "" : "s"}`);
    return out.join(", ");
}
