/**
 * Expected values, worked out exactly over the d20 rather than sampled: what the policy scores actions by, what a
 * Shadow turn is priced in, and what the closed-form check compares the dice against.
 *
 * Every function reads the same setup the real roll uses (engine/actions.mjs), so the expectation and the dice can
 * never disagree about a modifier.
 */
import { BASIC_SAVE, CRITICAL_SUCCESS, STRIKE, degreeDistribution } from "../rules/degree.mjs";
import { stack, touching } from "../rules/modifiers.mjs";
import { modifiersOn } from "../rules/conditions.mjs";
import { applyIWR, averageDamage, instancesOf, readDamage } from "../rules/damage.mjs";
import { iwrAgainst } from "./iwr.mjs";
import { averageOf } from "../rules/dice.mjs";
import { checkSetup, saveSetup, strikeSetup } from "./actions.mjs";

function totals(setup, extraRoll = 0, extraDC = 0) {
    const rollMods = [...touching(modifiersOn(setup.roller), setup.rollDomains), ...setup.rollExtra];
    const dcMods = setup.dcOwner ? [...touching(modifiersOn(setup.dcOwner), setup.dcDomains), ...setup.dcExtra] : setup.dcExtra;
    return {
        modifier: setup.rollBase + stack(rollMods).total + extraRoll,
        dc: setup.dcBase + stack(dcMods).total + extraDC,
        dcMods,
    };
}

/** Chance a flat check of `dc` is passed (0 means none to pass). */
export function flatPass(dc) {
    return dc > 1 ? Math.max(0, (21 - dc) / 20) : 1;
}

/**
 * Probability of each degree and the average damage at each, for a Strike. `extraRoll` / `extraDamage` /
 * `extraAC` let a caller ask "what would a +1 be worth" without building a modifier.
 */
export function strikeOutlook(fight, actor, action, target, { attacksMade = actor.attacksMade, extraRoll = 0, extraDamage = 0, extraAC = 0 } = {}) {
    const setup = strikeSetup(fight, actor, action, target, { attacksMade });
    const { modifier, dc, dcMods } = totals(setup, extraRoll, extraAC);
    const p = degreeDistribution(modifier, dc);
    const offGuard = dcMods.some((m) => m.slug === "off-guard");
    const instances = setup.instances.filter((i) => i.when !== "off-guard" || offGuard);
    const avg = averageDamage(instances, setup.traits);
    const bonus = stack(touching(modifiersOn(actor), setup.damageDomains)).total + extraDamage;
    const damage = [0, 1, 2, 3].map((deg) => {
        const { now } = readDamage(avg, { multiplier: STRIKE[deg], bonus, strikeCrit: deg === CRITICAL_SUCCESS });
        return applyIWR(now, iwrAgainst(actor, target, action)).total;
    });
    const pass = flatPass(setup.flatDC);
    return { p: p.map((x) => x * pass), damage, modifier, dc };
}

/** Expected hit points a Strike takes off `target`, capped at what it has: Effective, not Raw. */
export function strikeEV(fight, actor, action, target, opts = {}) {
    const { p, damage } = strikeOutlook(fight, actor, action, target, opts);
    const cap = opts.uncapped ? Infinity : target.hp + target.temp;
    return p.reduce((sum, pd, deg) => sum + pd * Math.min(cap, damage[deg]), 0);
}

/** Expected damage a save effect deals one target, capped. */
export function saveEV(fight, actor, action, target, { uncapped = false } = {}) {
    const setup = saveSetup(fight, actor, action, target);
    const { modifier, dc } = totals(setup);
    const p = degreeDistribution(modifier, dc, setup.adjustments);
    const instances = instancesOf(action.damage, action.type ?? "untyped");
    if (!instances.length) return { ev: 0, p };
    const avg = averageDamage(instances);
    const cap = uncapped ? Infinity : target.hp + target.temp;
    const ev = p.reduce((sum, pd, deg) => {
        const mult = action.basic === false ? (deg <= 1 ? (deg === 0 ? 2 : 1) : 0) : BASIC_SAVE[deg];
        return sum + pd * Math.min(cap, applyIWR(readDamage(avg, { multiplier: mult }).now, iwrAgainst(actor, target, action)).total);
    }, 0);
    return { ev, p };
}

/** Probability of each degree for a skill check against a target's save DC. */
export function checkOdds(fight, actor, action, target, opts = {}) {
    const setup = checkSetup(fight, actor, action, target, opts);
    const { modifier, dc } = totals(setup);
    return degreeDistribution(modifier, dc, setup.adjustments);
}

export function healAverage(action) {
    return averageOf(action.formula);
}
