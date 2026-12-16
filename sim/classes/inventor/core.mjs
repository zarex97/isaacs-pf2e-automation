/** What the Inventor's parts share: its state in a fight, the level's DCs and the unstable trait. */
import { dealDamage } from "../../engine/actions.mjs";
import { companionOf } from "../../engine/companions.mjs";

const DC_BY_LEVEL = [13, 14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
export const levelDC = (level) => DC_BY_LEVEL[Math.max(-1, Math.min(25, level)) + 1];

export function stateOf(owner) {
    return (owner.memory.inventor ??= { overdrive: null, lockedUntil: -1, stable: true, redundancy: true, overdriveRound: -1, lockOn: null, form: 0, hit: null, tinkered: false, rescued: false });
}
export const constructOf = (fight, owner) => companionOf(fight, owner, `${owner.id}:construct`);

/** An unstable action's flat check: DC 15 (13 at legendary Crafting); a failure locks unstable actions for the fight. */
export function unstableCheck(fight, actor, cfg) {
    const m = stateOf(actor);
    if (cfg.feats.has("unstable-redundancies") && m.redundancy) { m.redundancy = false; return; }
    const die = fight.rng.die(20);
    const dc = cfg.level >= 15 ? 13 : 15;
    if (die >= dc) return;
    m.stable = false;
    if (die <= dc - 10) dealDamage(fight, { actor: null, target: actor, byType: new Map([[cfg.core, Math.ceil(cfg.level / 2)]]) });
}

/** The chance an unstable action leaves the innovation usable for the next one, for the policy. */
export const stableAfter = (cfg) => (cfg.level >= 15 ? 8 : 6) / 20;

/** What spending the innovation's stability is worth to the policy: the next unstable action, by the chance it is lost. */
export const instability = (cfg) => (1 - stableAfter(cfg)) * 2;

