/**
 * What each pass of the Price book plays (#347): the forms (probe.mjs), by the name `--probes` gives them.
 *
 *   base      every Atom on its reference form
 *   double    the same, twice as large: for what was too small to measure
 *   tax       1, 2 or 3 actions, or the reaction, spent on nothing: on the plain characters, the fighter and the wizard
 *   sweeps    six typical Atoms, and two more to check them by, with one thing changed at a time
 *   corners   the six with two things changed at once: whether the factors may be multiplied
 *   allies    the Atoms that depend on who else is there, for a run in each party
 *
 * A sweep changes one thing from its anchor, which is the Atom used every round: one use a fight of a small effect is under what a
 * run can measure, and a factor between two figures that small would say nothing. Duration alone is measured on a single use: what is
 * put on again every round gains nothing by lasting longer. So "3 rounds" is one use that lasts three, beside one use every round.
 */
import { BASE } from "../removal.mjs";
import { ATOMS, nameOf, parseForm, PROBES } from "./probe.mjs";

export const SIX = ["2d6 damage", "frightened 1", "off-guard", "slowed 1", "ally +1 attack", "healing"];
/** Two that must follow the six if the six speak for their kinds: a condition, and protection. */
export const WITNESSES = ["sickened 1", "temporary HP"];
export const ANCHOR = { every: "round" };

const lasts = (atom) => ["foe", "ally"].includes(ATOMS[atom].on) && !!ATOMS[atom].effect;
const hostile = (atom) => ATOMS[atom].on === "foe";
const wide = (atom) => ATOMS[atom].on !== "self";

/** What may be changed about an Atom, and to what. The plain character's one kind of Strike makes "strike" hostile only. */
export function changesOf(atom) {
    return {
        ...(lasts(atom) ? { duration: [2, 3, "fight"] } : {}),
        ...(wide(atom) ? { targets: [2, "burst", "emanation"] } : {}),
        ...(hostile(atom) ? { via: ["strike", "save", "check"] } : {}),
        every: ["other", "once"],
    };
}

const form = (atom, change = {}) => nameOf({ ...parseForm(atom), ...(change.duration ? {} : ANCHOR), ...change });
const sweep = (atom) => [form(atom), ...Object.entries(changesOf(atom)).flatMap(([k, values]) => values.map((v) => form(atom, { [k]: v })))];

function cornersOf(atom) {
    const c = changesOf(atom);
    return [
        ...(c.duration && c.targets ? [form(atom, { duration: 3, targets: "burst" })] : []),
        ...(c.targets && c.via ? [form(atom, { targets: "burst", via: "save" })] : []),
        ...(c.via ? [form(atom, { every: "other", via: "save" })] : []),
        ...(c.targets ? [form(atom, { every: "other", targets: "burst" })] : []),
    ];
}

const with1 = (who, list) => [`${who}~${BASE}`, ...list.map((f) => `${who}~${f}`)];
const COSTS = [1, 2, 3, "reaction"].map((cost) => nameOf({ ...parseForm("nothing"), cost }));

export const PASSES = {
    base: () => Object.entries(PROBES).flatMap(([who, atoms]) => with1(who, atoms)),
    double: () => Object.entries(PROBES).flatMap(([who, atoms]) => with1(who, atoms.map((a) => nameOf({ ...parseForm(a), size: 2 })))),
    tax: () => ["warrior", "caster", "fighter", "wizard"].flatMap((who) => with1(who, COSTS)),
    sweeps: () => with1("warrior", [...SIX, ...WITNESSES].flatMap(sweep)),
    corners: () => with1("warrior", SIX.flatMap(cornersOf)),
    allies: () => with1("warrior", Object.keys(ATOMS).filter((a) => ["ally", "hurt"].includes(ATOMS[a].on) || a === "off-guard").map((a) => form(a))),
};

export function pass(name) {
    if (!PASSES[name]) throw new Error(`No pass "${name}"; there are ${Object.keys(PASSES).join(", ")}`);
    return [...new Set(PASSES[name]())];
}
