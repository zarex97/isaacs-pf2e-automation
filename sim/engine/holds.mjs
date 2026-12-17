/**
 * Being held and getting loose (#209): the Escape action, and the flat check a grabbed creature's manipulate actions
 * need. Both sides use them.
 *
 * Escape (Player Core, 1 action, attack): an unarmed attack, Acrobatics or Athletics against the DC of whatever holds
 * it — a spell's against its caster's spell DC, anything else's against the holder's Athletics DC, or its class DC.
 */
import { DOMAINS } from "../rules/modifiers.mjs";
import { removeCondition } from "../rules/conditions.mjs";
import { SUCCESS, degreeDistribution, judge, mapPenalty } from "../rules/degree.mjs";
import { stack, touching } from "../rules/modifiers.mjs";
import { modifiersOn } from "../rules/conditions.mjs";
import { isRanged, isSpellFeature, isUp } from "./state.mjs";

export const HOLDS = ["restrained", "grabbed", "immobilized"];

/** The hold on `c` some other side's creature put there, the worst first: `{ slug, by, dc }`, or null. */
export function holdOn(fight, c) {
    for (const slug of HOLDS) {
        const cond = c.conditions.get(slug);
        const by = cond?.source ? fight.byId.get(cond.source) : null;
        if (by && by.side !== c.side) return { slug, by, dc: escapeDC(by, cond) };
    }
    return null;
}

export function escapeDC(by, cond) {
    if (by.spec.spellDC && isSpellFeature(by, cond.feature)) return by.spec.spellDC;
    if (by.spec.skills?.athletics) return 10 + by.spec.skills.athletics;
    return by.spec.classDC ?? by.spec.spellDC ?? 14 + by.level;
}

/** The best of what an Escape may roll: an unarmed attack (its melee Strike, read without the weapon's item bonus), Athletics or Acrobatics. */
function escapeBase(c) {
    const melee = c.spec.actions.filter((a) => a.kind === "strike" && !isRanged(a) && Number.isFinite(a.attack)).map((a) => a.attack);
    return Math.max(c.spec.skills?.athletics ?? 0, c.spec.skills?.acrobatics ?? 0, ...melee.map((a) => a - (c.side === "party" ? 1 : 0)));
}

function escapeRoll(c, attacksMade) {
    const mods = stack(touching(modifiersOn(c), DOMAINS.skill("athletics"))).total;
    return escapeBase(c) + mods + mapPenalty(attacksMade, false);
}

/** The chance an Escape works now. */
export function escapeOdds(c, hold, attacksMade = c.attacksMade) {
    const p = degreeDistribution(escapeRoll(c, attacksMade), hold.dc);
    return p[2] + p[3];
}

/** Roll the Escape: on a success everything that holder has on `c` is off. */
export function escape(fight, c) {
    const hold = holdOn(fight, c);
    if (!hold) return false;
    const degree = judge(fight.rng.die(20), escapeRoll(c, c.attacksMade), hold.dc);
    c.attacksMade += 1;
    if (degree >= SUCCESS) for (const s of HOLDS) if (c.conditions.get(s)?.source === hold.by.id) removeCondition(c, s);
    fight.emit("escape", { actor: c, from: hold.by, degree });
    return degree >= SUCCESS;
}

/** Grabbed: a manipulate action is lost on a failed DC 5 flat check (Player Core, Grabbed). Returns whether it is lost. */
export function grabbedFails(fight, c, traits) {
    const cond = c.conditions.get("grabbed");
    if (!cond || !traits.has("manipulate") || !isUp(c)) return null;
    return judge(fight.rng.die(20), 0, 5) >= SUCCESS ? null : cond;
}
