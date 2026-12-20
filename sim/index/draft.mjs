/**
 * A draft (#353): a feature nobody has built yet, written as data, so that it can be priced, varied and tried. The format is in
 * Docs/agents/draft-format.md.
 *
 *   checkDraft(draft) → problems[]          what is wrong with it, or cannot be played or priced: listed, never guessed
 *   featureOf(draft) → { feature, weights, unpriced }       the draft as the calculator reads it (atoms/price.mjs)
 */
import { averageOf } from "../rules/dice.mjs";
import { ATOMS } from "../atoms/probe.mjs";

/** When a reaction or a free action may happen: what the engine can tell. */
export const TRIGGERS = ["own hit", "own failed roll", "ally hit", "ally down", "enemy enters reach", "enemy leaves reach", "enemy casts", "turn start", "turn end"];
export const DEGREES = ["criticalSuccess", "success", "failure", "criticalFailure"];
const DELIVERIES = ["auto", "strike", "save", "check"];
const LIMITS = ["once", "other", "round"];
const FIELDS = new Set(["name", "class", "subclass", "level", "replaces", "cost", "limit", "traits", "passive", "trigger", "range", "area", "targets", "duration", "sustain", "stance", "delivery", "save", "outcomes", "effects", "notCovered", "slot", "module"]);

/** Degrees against a creature of one's level, about as likely to fail as not: what weighs an effect that only one degree has. */
const ODDS = { best: 0.15, good: 0.35 };
const TOLD = { save: { failure: ODDS.good, criticalFailure: ODDS.best, success: ODDS.good, criticalSuccess: ODDS.best }, check: { success: ODDS.good, criticalSuccess: ODDS.best, failure: ODDS.good, criticalFailure: ODDS.best } };
TOLD.strike = TOLD.check;
/** What a form "on a save" or "on a check" was measured landing on: half the time. */
const LANDS = ODDS.best + ODDS.good;

const avg = (formula) => averageOf(String(formula));
const DOMAIN = { attack: "attack", damage: "damage", ac: "AC", "saving-throw": "saves" };

/** One of the engine's effects as the Price book's Atoms: `[{ atom, size, on? }]`, or the reason there is none. */
export function atomsOfEffect(e, { level, self = !!e.self }) {
    switch (e.type) {
        case "condition": {
            const v = e.value ?? 1;
            const name = [`${e.slug} ${v}`, e.slug].find((n) => ATOMS[n]);
            if (name) return [{ atom: name, size: 1 }];
            return ATOMS[`${e.slug} 1`] ? [{ atom: `${e.slug} 1`, size: v }] : `${e.slug}: no price`;
        }
        case "damage": return [{ atom: "2d6 damage", size: avg(e.formula) / 7 }];
        case "persistent": return [{ atom: "1d6 persistent", size: avg(e.formula) / 3.5 }];
        case "heal": return [{ atom: "healing", size: avg(e.formula) / (2 * level) }];
        case "temp": return [{ atom: "temporary HP", size: avg(e.formula ?? e.amount) / level }];
        case "push": return [{ atom: "push 10 feet", size: (e.feet ?? 5) / 10 }];
        case "speed": return [{ atom: "+10 Speed", size: (e.feet ?? 5) / 10 }];
        case "reach": return [{ atom: "+5 reach", size: (e.feet ?? 5) / 5 }];
        case "resistance": return [{ atom: "resist half level", size: e.amount / Math.max(1, Math.floor(level / 2)) }];
        case "reroll": return [{ atom: "reroll an attack", size: 1 }];
        case "actions": return [{ atom: "an extra action", size: e.value ?? 1 }];
        case "effect": {
            const out = [];
            for (const m of e.effect?.modifiers ?? []) for (const d of m.domains ?? []) {
                const name = self ? (["spell-dc", "class-dc"].includes(d) ? "+1 DC" : `+1 ${DOMAIN[d]}`) : `ally +1 ${DOMAIN[d]}`;
                if (!ATOMS[name] || m.value < 0) return `${m.value > 0 ? "+" : ""}${m.value} to ${d}: no price`;
                out.push({ atom: name, size: m.value, modifier: { to: d, type: m.type ?? "untyped", size: m.value } });
            }
            return out.length ? out : "an effect with no modifiers";
        }
        default: return `${e.type ?? "an effect with no type"}: no price`;
    }
}

const effectsOf = (draft) => [...(draft.effects ?? []).map((e) => ({ e, degree: null })), ...Object.entries(draft.outcomes ?? {}).flatMap(([degree, list]) => (list ?? []).map((e) => ({ e, degree })))];

export function checkDraft(draft) {
    const out = [];
    for (const k of Object.keys(draft)) if (!FIELDS.has(k)) out.push(`"${k}" is not part of a draft`);
    if (!draft.name) out.push("it has no name");
    if (!(draft.level >= 1 && draft.level <= 20)) out.push("its level is not between 1 and 20");
    if (draft.cost != null && draft.cost !== "reaction" && ![0, 1, 2, 3].includes(draft.cost)) out.push(`cost "${draft.cost}": 0 to 3 actions, or "reaction"`);
    if (draft.limit && !LIMITS.includes(draft.limit)) out.push(`limit "${draft.limit}": ${LIMITS.join(", ")}`);
    if (draft.trigger && !TRIGGERS.includes(draft.trigger)) out.push(`trigger not playable: ${draft.trigger}`);
    if (draft.cost === "reaction" && !draft.trigger) out.push("a reaction needs a trigger");
    if (draft.passive && draft.cost) out.push("a passive costs nothing");
    if (draft.delivery && !DELIVERIES.includes(draft.delivery)) out.push(`delivery "${draft.delivery}": ${DELIVERIES.join(", ")}`);
    if (draft.delivery === "save" && !["fortitude", "reflex", "will"].includes(draft.save)) out.push("a save needs its name: fortitude, reflex or will");
    for (const k of Object.keys(draft.outcomes ?? {})) if (!DEGREES.includes(k)) out.push(`outcome "${k}": ${DEGREES.join(", ")}`);
    if (Object.values(draft.outcomes ?? {}).some((l) => l?.length) && !["strike", "save", "check"].includes(draft.delivery)) out.push("outcomes need a Strike, a save or a check to come of");
    if (draft.sustain) out.push("sustaining it is not priced: each round's action is charged only once");
    if (!effectsOf(draft).length) out.push("it does nothing");
    for (const { e } of effectsOf(draft)) {
        let a;
        try { a = atomsOfEffect(e, { level: draft.level ?? 1 }); } catch (err) { a = `${e.type}: ${err.message}`; }
        if (typeof a === "string") out.push(`not priced: ${a}`);
    }
    return [...new Set([...out, ...(draft.notCovered ?? []).map((x) => `not covered: ${x}`)])];
}

/** How many of a fight's four rounds a bonus of its own lasts: the Price book has those on all the time. */
const roundsOn = (draft) => (draft.passive || draft.stance || draft.duration === "fight" ? 1 : Math.min(1, ({ once: 1, other: 2, round: 4 }[draft.limit ?? "once"] * (draft.duration ?? 1)) / 4));

export function featureOf(draft) {
    const atoms = [];
    const unpriced = [];
    const via = draft.delivery ?? "auto";
    // Frightened 2 is frightened 1 a round later, unless the draft says how long it lasts; the Price book's lasts one round.
    const tails = effectsOf(draft).flatMap(({ e, degree }) => (e.type === "condition" && e.slug === "frightened" && draft.duration == null ? Array.from({ length: Math.max(0, (e.value ?? 1) - 1) }, (_, i) => ({ e: { ...e, value: i + 1 }, degree })) : []));
    for (const { e, degree } of [...effectsOf(draft), ...tails]) {
        const list = atomsOfEffect(e, { level: draft.level });
        if (typeof list === "string") { unpriced.push(list); continue; }
        for (const { atom, size, modifier } of list) {
            const own = ATOMS[atom];
            // An effect of one degree alone lands as often as that degree comes, beside the half of the time its form was measured at.
            const weight = degree ? TOLD[via][degree] / LANDS : 1;
            const on = own.on === "always" ? roundsOn(draft) : 1;
            atoms.push({ atom, size, modifier: modifier ?? null, weight: weight * on, ...(own.on === "always" ? {} : { targets: draft.area ?? draft.targets ?? 1, duration: draft.duration ?? 1, via: own.on === "foe" ? via : "auto" }) });
        }
    }
    return { feature: { name: draft.name, cost: draft.cost ?? 0, limit: draft.limit ?? "once", passive: !!draft.passive, atoms }, unpriced };
}
