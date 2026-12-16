/**
 * Commander (Battlecry!): an Intelligence-keyed martial who spends its actions on its allies' — signalling tactics
 * that let them Step, Stride and Strike off-turn — under a banner. pf2e gives it no subclass, so it has one,
 * "default"; its tactics are Slots: the three prepared at 1st (`-2`, `-1`, `0`, chosen before the 1st-level feat),
 * and the one more each Expert, Master and Legendary Tactician lets it prepare (`7`, `15`, `19`).
 *
 * Every number is read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) or the Paizo snapshot:
 *
 * - **Chassis** (`classes/commander.json`, the snapshot): 8 Hit Points, Intelligence key, every armor trained → expert
 *   11 → master 17; weapons trained → expert 5 (Military Expertise, with critical specialization) → master 13; Will
 *   expert → master 11 with Commanding Will's success step, Reflex expert → master 15 with Battlefield Intuition's,
 *   Fortitude trained → expert 9; class DC expert 7, master 15, legendary 19; Weapon Specialization 7, greater 15.
 * - **Gear**: full plate (`equipment/full-plate.json`, +6, Dexterity cap +0, Speed 20 here) and a halberd
 *   (`equipment/halberd.json`, d10 piercing, reach, versatile S) — a Strength melee commander, the guide's "melee"
 *   build [GZ], with the iconic Ulka's halberd (`iconics/ulka/*.json`).
 * - **Warfare Expertise** (3rd): Warfare Lore (expert 3, master 7 with Expert Tactician, legendary 15) for initiative;
 *   the spec's Perception, which the engine reads only for initiative, is the better of the two.
 * - **Commander's Banner** (`class-features/commanders-banner.json`): a 30-foot emanation (60 with Glorious Banner)
 *   whose +1 to Will and DCs against fear no benchmark creature tests; the aura is where squadmates must stand to answer
 *   an aura tactic. The banner is held, so brandish tactics are open — until Plant Banner plants it.
 * - **Tactics** (`class-features/tactics.json`, `actions/class/commander/*.json`, the tactic trait in pf2e's
 *   `static/lang/en.json`): three prepared, four from Expert Tactician (7), five from Master (15), six from Legendary
 *   (19), one more with Efficient Preparation. A creature answers at most one tactic a round. Every squadmate of the
 *   Reference party is drilled (2 + Intelligence squadmates is at least four).
 * - **Drilled Reactions** (`class-features/drilled-reactions.json`): once a round, when a tactic is used, one ally who
 *   answers it gets an extra reaction for it (Drilled Reflexes 10th: two, Practiced Reflexes 18th: four). The spec
 *   spends those before an ally's own reaction, and never an ally's own reaction it has another use for (the
 *   fighter's Reactive Strike, the champion's) unless the tactic is worth more than that reaction.
 *
 * Credit: what an ally does in answer to a tactic — the damage of its Strike, the foe it knocks prone — is filed under
 * the commander's Contributed, labelled with the tactic, besides the ally's own pillars; an off-guard or a bonus a
 * tactic or banner lays carries the commander as its source, so Counterfactual credit splits the rolls it moved.
 *
 * Tactics played (offensive and mobility unless noted): Strike Hard!, Pincer Attack, Tactical Takedown, Shields Up!,
 * Demoralizing Charge (expert), Roaring Charge and Pop, Drop, and Lock (master), Valkyrie's Charge, Cry Havoc! and
 * Insta-Ballista (legendary). The others move allies on a grid the one-dimensional model does not have (Gather to Me!,
 * Coordinating Maneuvers, Defensive Retreat, Protective Screen, Passage of Lines, Take the High Ground), or ask for
 * conditions the engine lacks (End It!'s fleeing, Stupefying Raid's stupefied), ammunition or climbing (Reload!,
 * Mountaineering and Naval Training, Alley-Oop) — none of them is offered at a Slot.
 *
 * Class feats played: `FEATS` below; the Catalogue's marks say why the rest are not.
 *
 * The Default line (summarised from the sources, never quoted; majority pick, dissent noted):
 *   tactics  Strike Hard!, Pincer Attack, Tactical Takedown; Demoralizing Charge (7), Roaring Charge (15), Valkyrie's
 *            Charge (19). [GZ] rates Gather to Me! highest of the basic tactics and Demoralizing Charge highest of the
 *            expert ones; Gather to Me! is a formation move with nothing to gain in one dimension, so its Slot goes to
 *            the next-rated playable tactic. Paizo's Officer sample [AoN-S] prepares Pincer Attack and Tactical
 *            Takedown, the Standard-Bearer Strike Hard!.
 *   feats    1 Combat Assessment ([AoN-S] Officer, [GZ] ★★★; dissent: [GZ] rates Commander's Companion highest, which
 *            the model cannot field), 2 Set-Up Strike ([GZ] ★★★★ melee, Officer), 4 Banner Twirl (Standard-Bearer; [GZ]
 *            rates every 4th-level option ★★), 6 Reactive Strike (Standard-Bearer, [GZ] ★★★; the Officer takes
 *            Efficient Preparation, ★★★ as well), 8 Rallying Banner ([GZ] ★★★ over Defiant Banner), 10 Drilled Reflexes
 *            ([GZ] ★★★★; Officer: Targeting Strike), 12 Fortunate Blow ([GZ] ★★★★), 14 Quickening Banner (the guide's
 *            ★★★ Desperate Resuscitation is not playable), 16 Efficient Preparation (the 16th-level picks are a
 *            companion and Confusing Commands, neither playable), 18 Practiced Reflexes, 20 Glorious Banner ([GZ] ★★★).
 *
 * Approximations: Pincer Attack's off-guard is laid on a foe only for the melee Strikes of those who answered;
 * squadmates who Stride or Step "toward" a foe move along the one line; Insta-Ballista's crew is every drilled ally in
 * the aura; Quickening Banner's extra action is a plain one (the allies' policies spend it on a Strike or a Stride as a
 * rule); Banner Twirl's concealment answers ranged Strikes only.
 *
 * Sources:
 *   [GZ]    GazeboMimic, Definitive Commander Build Guide (updated Oct 2026), Google Doc linked from r/Pathfinder2e
 *           https://docs.google.com/document/d/1Qntxk1RtJYWVdjG8ZPf8nNFqLfOE2tpy — star ratings per tactic and feat;
 *           melee commanders in heavy armor, Intelligence then Strength
 *   [AoN-S] Paizo's sample commanders (Officer, Standard-Bearer), https://2e.aonprd.com/ClassSamples.aspx?Class=66
 *   [PZ]    Paizo forums, tactics discussion: https://paizo.com/threads/rzs7klhj, https://paizo.com/threads/rzs6tz5e
 *           (Plant Banner divides opinion; Strike Hard! strong early, outgrown later)
 */
import { at, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, has, removeCondition } from "../rules/conditions.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../rules/degree.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { dealDamage, heal, saveAction, strike } from "../engine/actions.mjs";
import { commandAction, companionOf } from "../engine/companions.mjs";
import { saveEV, strikeEV } from "../engine/ev.mjs";
import { moveToward as gridMove } from "../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, reachOf } from "../engine/state.mjs";
import { effectValue, threatPerAction } from "../policy/greedy.mjs";
import { catalogueMarks, checkOddsOf, chassisFor, classFeatureSlugs, coverageOf, featureLevel, primarySkill, rollCheck, saveAdjustmentsAt, skillModifier } from "./paizo.mjs";

const CLS = "commander";

const LEVEL = {
    expertTactician: featureLevel(CLS, /^Expert Tactician/) ?? 7,
    masterTactician: featureLevel(CLS, /^Master Tactician/) ?? 15,
    legendaryTactician: featureLevel(CLS, /^Legendary Tactician/) ?? 19,
};

/** equipment/halberd.json and equipment/full-plate.json. */
const HALBERD = { id: "halberd", name: "Halberd", die: "d10", type: "piercing", traits: ["reach", "versatile-s"], reach: 10, group: "polearm" };
const FULL_PLATE = { item: 6, dexCap: 0 };

/* ------------------------------------------------------------------------------------------------ */
/*  Slots: tactics and feats                                                                         */
/* ------------------------------------------------------------------------------------------------ */

/** Tactics this spec plays, by the tier that opens them (the level it can first be prepared). */
const TACTIC_TIER = {
    "strike-hard": 1, "pincer-attack": 1, "tactical-takedown": 1, "shields-up": 1,
    "demoralizing-charge": LEVEL.expertTactician,
    "roaring-charge": LEVEL.masterTactician, "pop-drop-and-lock": LEVEL.masterTactician,
    "valkyries-charge": LEVEL.legendaryTactician, "cry-havoc": LEVEL.legendaryTactician, "insta-ballista": LEVEL.legendaryTactician,
};
const BASIC = ["strike-hard", "pincer-attack", "tactical-takedown", "shields-up"];
const UP_TO = (lvl) => Object.keys(TACTIC_TIER).filter((t) => TACTIC_TIER[t] <= lvl);

/** Tactic Slots: the three prepared at 1st, then one more at each Tactician feature. */
const TACTIC_SLOTS = {
    [-2]: ["strike-hard", ...BASIC],
    [-1]: ["pincer-attack", ...BASIC],
    0: ["tactical-takedown", ...BASIC],
    [LEVEL.expertTactician]: ["demoralizing-charge", ...UP_TO(LEVEL.expertTactician)],
    [LEVEL.masterTactician]: ["roaring-charge", ...UP_TO(LEVEL.masterTactician)],
    [LEVEL.legendaryTactician]: ["valkyries-charge", ...UP_TO(LEVEL.legendaryTactician)],
};
/** Efficient Preparation's extra tactic: the first of these not already prepared. */
const RESERVE = ["shields-up", "strike-hard", "pincer-attack", "tactical-takedown", "demoralizing-charge", "pop-drop-and-lock", "roaring-charge"];

const DEFAULT = {
    1: "combat-assessment", 2: "set-up-strike", 4: "banner-twirl", 6: "reactive-strike", 8: "rallying-banner",
    10: "drilled-reflexes", 12: "fortunate-blow", 14: "quickening-banner", 16: "efficient-preparation",
    18: "practiced-reflexes", 20: "glorious-banner",
};

/** Every class feat the code plays, by the level it can first be taken. */
const FEATS = {
    1: ["combat-assessment", "plant-banner", "officers-medical-training", "commanders-companion"],
    2: ["set-up-strike", "defensive-swap"],
    4: ["banner-twirl", "banners-inspiration"],
    6: ["reactive-strike", "efficient-preparation", "battle-tested-companion"],
    8: ["rallying-banner", "defiant-banner"],
    10: ["drilled-reflexes", "targeting-strike", "battle-hardened-companion", "standard-bearers-sacrifice"],
    12: ["fortunate-blow"],
    14: ["quickening-banner", "desperate-resuscitation"],
    16: ["peerless-mascot-companion"],
    18: ["practiced-reflexes"],
    20: ["glorious-banner", "pennant-of-victory"],
};
const ALL_FEATS = Object.values(FEATS).flat();
const FEAT_LEVELS = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];

function slotTable() {
    const slots = { ...TACTIC_SLOTS };
    for (const l of FEAT_LEVELS) {
        const def = DEFAULT[l];
        const played = Object.entries(FEATS).filter(([x]) => Number(x) <= l).flatMap(([, s]) => s);
        slots[l] = [def, ...played.filter((s) => s !== def)];
    }
    for (const [k, list] of Object.entries(slots)) slots[k] = [...new Set(list)];
    return slots;
}

const CHASSIS = "a proficiency or save step, from the snapshot's chassis";
const MARKS = catalogueMarks({
    modelled: {
        [CHASSIS]: ["military-expertise", "weapon-specialization", "fortitude-expertise", "commanding-will", "armor-expertise",
            "weapon-mastery", "perception-mastery", "greater-weapon-specialization", "battlefield-intuition", "armor-mastery"],
    },
    inert: {
        "the Builds here carry a halberd and no shield, so there is nothing to block or bandage with": ["shield-block", "shield-warden", "shielded-recovery"],
        "exploration or downtime only": ["armored-regiment-training", "officers-education", "adaptive-stratagem", "contact-with-the-enemy", "tactical-expansion"],
        "needs a thrown weapon to carry the banner; the Builds here do not throw": ["claim-the-field"],
        "a ranged commander's Strike; the Builds here fight in melee": ["guiding-shot"],
        "its penalty helps only a maneuver (Trip, Grapple, Shove, Disarm), and no Build here attempts one": ["unsteadying-strike"],
        "information only: a Recall Knowledge changes nothing the policy does not already know of the foe (its numbers are read straight from the creature); the one feature that gates on a weakness, Exploit Vulnerability, is played in the Thaumaturge": ["rapid-assessment", "observational-analysis", "unrivaled-analysis", "perfected-evaluations"],
    },
    unmodelled: {
        "Feint and Create a Diversion with Warfare Lore are not played": ["deceptive-tactics"],
        "disrupting an enemy's reaction is not played": ["reactive-interference"],
        "confused has no seat in the engine": ["confusing-commands"],
        "surrender, fleeing and controlled creatures have no seat in the engine": ["demand-surrender", "mercenary-reversal"],
    },
});

export const meta = {
    id: CLS,
    name: "Commander",
    catalogue: { class: CLS },
    subclasses: ["default"],
    defaultSubclass: "default",
    slots: slotTable(),
    handles: [
        ...ALL_FEATS, ...Object.keys(TACTIC_TIER),
        "commanders-banner", "tactics", "drilled-reactions", "warfare-expertise", "expert-tactician", "master-tactician", "legendary-tactician",
    ],
    partial: {
        "commanders-banner": "its bonus against fear finds no fear effect in the benchmark; its aura gates the tactics",
        "combat-assessment": "the Recall Knowledge is not played: a Strike",
        "officers-medical-training": "Battle Medicine and Treat Wounds are played; the skill training is not",
        "quickening-banner": "the quickened action is not limited to Strike and Stride",
        "plant-banner": "the banner is planted where the commander stands and is never attacked",
    },
    marks: MARKS,
};

/** The Build's feats: each class feat Slot's pick, or the Default line. */
export function featsOf(level, picks = {}) {
    const out = new Set();
    for (const l of FEAT_LEVELS) {
        if (l > level) continue;
        const pick = picks[l] ?? DEFAULT[l];
        if (pick && pick !== "none") out.add(pick);
    }
    return out;
}

/** The prepared tactics: each tactic Slot reached, then Efficient Preparation's extra one. */
export function tacticsOf(level, picks = {}, feats = new Set()) {
    const out = [];
    for (const [k, list] of Object.entries(TACTIC_SLOTS).sort((a, b) => Number(a[0]) - Number(b[0]))) {
        const at = Math.max(1, Number(k));
        if (at > level) continue;
        const pick = picks[k] ?? list[0];
        if (TACTIC_TIER[pick] && TACTIC_TIER[pick] <= level && !out.includes(pick)) out.push(pick);
    }
    if (feats.has("efficient-preparation")) {
        const extra = RESERVE.find((t) => TACTIC_TIER[t] <= level && !out.includes(t));
        if (extra) out.push(extra);
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Squadmates: the aura, one answer a round, drilled reactions                                      */
/* ------------------------------------------------------------------------------------------------ */

function cmd(owner) {
    return (owner.memory.commander ??= { answered: new Map(), drilledRound: -1, drilledLeft: 0, credit: null, setUp: null, banner: null, pincer: new Map(), quickened: new Set() });
}

const auraOf = (cfg) => (cfg.feats.has("glorious-banner") ? 60 : 30);

/** Where the banner's aura is measured from: the commander, or where it was planted. */
function bannerAt(owner) {
    return cmd(owner).banner ?? owner;
}

function inAura(owner, cfg, c) {
    return distance(c, bannerAt(owner)) <= auraOf(cfg);
}

/** The allies who may answer a tactic now (the commander is a squadmate too, where a tactic lets it be). */
function squad(fight, owner, cfg, { aura = true, self = false } = {}) {
    const s = cmd(owner);
    return alliesOf(fight, owner, self).filter((a) => isUp(a) && (s.answered.get(a.id) ?? -1) !== fight.round && (!aura || inAura(owner, cfg, a)));
}

function drilled(fight, owner, cfg) {
    const s = cmd(owner);
    if (s.drilledRound !== fight.round) {
        s.drilledRound = fight.round;
        s.drilledLeft = cfg.feats.has("practiced-reflexes") ? 4 : cfg.feats.has("drilled-reflexes") ? 2 : 1;
    }
    return s.drilledLeft;
}

/** What an ally's own reaction is worth to it this round: a Reactive Strike, a champion's or a shield's. */
function reactionWorth(fight, ally) {
    if (ally.reactionUsed) return Infinity;
    const has = (ally.spec.reactions ?? []).length || (ally.spec.plugins ?? []).length;
    return has ? 0.6 * Math.max(1, threatPerAction(fight, ally)) : 0;
}

/** The cost of having `ally` answer with a reaction: free while drilled reactions last, else its own reaction's worth. */
function answerCost(fight, owner, cfg, ally, reactions) {
    if (!reactions) return 0;
    return drilled(fight, owner, cfg) > 0 ? 0 : reactionWorth(fight, ally);
}

/** Mark `ally` as having answered this round, spending a drilled reaction or its own. */
function answer(fight, owner, cfg, ally, reactions) {
    cmd(owner).answered.set(ally.id, fight.round);
    if (!reactions || ally === owner) {
        if (reactions && ally === owner) owner.reactionUsed = true;
        return;
    }
    if (drilled(fight, owner, cfg) > 0) cmd(owner).drilledLeft -= 1;
    else ally.reactionUsed = true;
}

/** An ally's single-action Strikes it could make as a reaction (no two-action variants). */
function reactionStrikes(ally) {
    const usable = (a) => ally.spec.policy?.score?.({ action: a, targets: [] }, { fight: null, actor: ally, state: ally }) !== 0;
    return ally.spec.actions.filter((a) => a.kind === "strike" && (a.cost ?? 1) === 1 && !a.needs && safe(() => usable(a)));
}

function safe(fn) {
    try {
        return fn();
    } catch {
        return true;
    }
}

/** Move `c` toward `target` by up to `feet`, stopping at `stop`. */
function moveToward(c, target, feet, stop) {
    if (has(c, "grabbed") || has(c, "immobilized")) return;
    gridMove(null, c, target, feet, stop);
}

/**
 * The best Strike `ally` could make after moving up to `move` feet: { action, target, ev }. Ranged Strikes count
 * where the tactic allows them.
 */
function bestStrikeOf(fight, ally, { move = 0, ranged = true, melee = true, target = null } = {}) {
    let best = null;
    for (const a of reactionStrikes(ally)) {
        const r = isRanged(a);
        if ((r && !ranged) || (!r && !melee)) continue;
        for (const f of target ? [target] : foesOf(fight, ally)) {
            if (!isUp(f)) continue;
            const reach = r ? (a.range ?? 30) * 2 : (a.reach ?? 5);
            if (distance(ally, f) > reach + move) continue;
            const ev = strikeEV(fight, ally, a, f, { attacksMade: 0 });
            if (!best || ev > best.ev) best = { ally, action: a, target: f, ev };
        }
    }
    return best;
}

/** An ally's Strike in answer to a tactic: its damage also filed as the commander's Contributed, under the tactic. */
function grantStrike(fight, owner, ally, action, target, feature) {
    const s = cmd(owner);
    s.credit = { ally, feature, sum: 0 };
    const r = strike(fight, ally, { action, targets: [target] }, { attacksMade: 0, reaction: true });
    const sum = s.credit.sum;
    s.credit = null;
    if (sum > 0) fight.telemetry.add(owner.seat, "contributed", sum, feature);
    return r;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Tactics                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

const TACTIC_TRAITS = ["commander", "tactic"];

/** The 1-round off-guard Pincer Attack lays, for the melee Strikes of those who answered it. */
const PINCER = { slug: "off-guard", value: -2, type: "circumstance", domains: ["ac"] };

function tactic(cfg, id, o) {
    return {
        id, name: o.name, feature: o.name, kind: "custom", cost: o.cost, traits: [...TACTIC_TRAITS, ...(o.brandish ? ["brandish"] : [])],
        tactic: true, brandish: !!o.brandish, ...(o.frequency ? { frequency: o.frequency } : {}),
        candidates: (fight, actor, state) => {
            if (o.brandish && cmd(actor).banner != null) return [];
            return o.candidates(fight, actor, state) ?? [];
        },
        score: o.score,
        run: o.run,
    };
}

function strikeHard(cfg) {
    // actions/class/commander/strike-hard.json: 2 actions, brandish; a squadmate in the aura Strikes as a reaction.
    const pick = (fight, owner) => {
        let best = null;
        for (const a of squad(fight, owner, cfg)) {
            const b = bestStrikeOf(fight, a);
            if (!b) continue;
            const v = b.ev - answerCost(fight, owner, cfg, a, true);
            if (!best || v > best.v) best = { ...b, v };
        }
        return best;
    };
    return tactic(cfg, "strike-hard", {
        name: "Strike Hard!", cost: 2, brandish: true,
        candidates: (fight, owner) => (pick(fight, owner) ? [{ targets: [] }] : []),
        score: (fight, owner) => Math.max(0, pick(fight, owner)?.v ?? 0),
        run: (fight, owner) => {
            const b = pick(fight, owner);
            if (!b) return;
            answer(fight, owner, cfg, b.ally, true);
            grantStrike(fight, owner, b.ally, b.action, b.target, "Strike Hard!");
        },
    });
}

function pincerAttack(cfg) {
    // actions/class/commander/pincer-attack.json: 1 action; squadmates Step as a reaction; a foe next to an ally who
    // answered is off-guard to the melee attacks of the commander and every squadmate who answered, until the
    // commander's next turn. Here: the drilled allies and the commander answer; an ally answers with its own reaction
    // only when it has no other use for it.
    const plan = (fight, owner) => {
        const free = drilled(fight, owner, cfg);
        const melee = (a) => reachOf(a) > 0;
        const allies = squad(fight, owner, cfg, { aura: false }).filter(melee);
        allies.sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a));
        const answering = [];
        let left = free;
        for (const a of allies) {
            if (left > 0) {
                answering.push(a);
                left -= 1;
            } else if (reactionWorth(fight, a) === 0) answering.push(a);
        }
        const engaged = (a) => foesOf(fight, a).filter((f) => distance(a, f) <= reachOf(a) + 5);
        const foes = new Set(answering.flatMap(engaged));
        const who = [...answering, ...(owner.reactionUsed ? [] : [owner])];
        return { answering, who, foes: [...foes] };
    };
    return tactic(cfg, "pincer-attack", {
        name: "Pincer Attack", cost: 1,
        candidates: (fight, owner) => {
            const p = plan(fight, owner);
            return p.answering.length && p.foes.length ? [{ targets: p.foes, plan: p }] : [];
        },
        score: (fight, owner, cand) => {
            let v = 0;
            for (const a of cand.plan.who) {
                const s = bestStrikeOf(fight, a, { ranged: false, move: 5 });
                if (!s || !cand.plan.foes.includes(s.target)) continue;
                const n = a === owner ? 1 : 2;
                v += n * (strikeEV(fight, a, s.action, s.target, { attacksMade: 0, extraAC: -2 }) - s.ev);
            }
            return v;
        },
        run: (fight, owner, choice) => {
            const p = plan(fight, owner);
            const ids = new Set(p.who.map((c) => c.id));
            for (const a of p.who) answer(fight, owner, cfg, a, true);
            for (const f of p.foes) cmd(owner).pincer.set(f.id, ids);
        },
    });
}

function tacticalTakedown(cfg) {
    // actions/class/commander/tactical-takedown.json: 2 actions; two squadmates in the aura Stride half their Speed as
    // a reaction; both next to one enemy: Reflex against the class DC or prone.
    const save = { id: "tactical-takedown", feature: "Tactical Takedown", kind: "save", dc: "class", save: "reflex", effects: { failure: [{ type: "condition", slug: "prone" }], criticalFailure: [{ type: "condition", slug: "prone" }] } };
    const plan = (fight, owner) => {
        const allies = squad(fight, owner, cfg).filter((a) => reachOf(a) > 0);
        let best = null;
        for (const f of foesOf(fight, owner)) {
            if (has(f, "prone")) continue;
            const can = allies.filter((a) => distance(a, f) <= reachOf(a) + (a.spec.speed ?? 25) / 2)
                .map((a) => ({ a, cost: answerCost(fight, owner, cfg, a, true) })).sort((x, y) => x.cost - y.cost).slice(0, 2);
            if (can.length < 2) continue;
            const p = saveEV(fight, owner, save, f).p;
            const v = (p[0] + p[1]) * effectValue(fight, owner, f, { type: "condition", slug: "prone" }) - can[0].cost - can[1].cost;
            if (!best || v > best.v) best = { f, pair: can.map((x) => x.a), v };
        }
        return best;
    };
    return tactic(cfg, "tactical-takedown", {
        name: "Tactical Takedown", cost: 2,
        candidates: (fight, owner) => (plan(fight, owner) ? [{ targets: [] }] : []),
        score: (fight, owner) => Math.max(0, plan(fight, owner)?.v ?? 0),
        run: (fight, owner) => {
            const p = plan(fight, owner);
            if (!p) return;
            for (const a of p.pair) {
                answer(fight, owner, cfg, a, true);
                moveToward(a, p.f, (a.spec.speed ?? 25) / 2, reachOf(a));
            }
            if (p.pair.every((a) => distance(a, p.f) <= reachOf(a))) saveAction(fight, owner, { action: save, targets: [p.f] });
        },
    });
}

function shieldsUp(cfg) {
    // actions/class/commander/shields-up.json: 1 action; squadmates in the aura with a shield Raise it as a reaction.
    const who = (fight, owner) => squad(fight, owner, cfg).filter((a) => a.spec.shield && !a.effects.some((e) => e.shieldRaised) && answerCost(fight, owner, cfg, a, true) === 0);
    return tactic(cfg, "shields-up", {
        name: "Shields Up!", cost: 1,
        candidates: (fight, owner) => (who(fight, owner).length ? [{ targets: who(fight, owner) }] : []),
        score: (fight, owner, cand) => cand.targets.reduce((s, a) => s + 0.25 * foesOf(fight, a).filter((f) => distance(a, f) <= 10).reduce((x, f) => x + threatPerAction(fight, f), 0), 0),
        run: (fight, owner) => {
            for (const a of who(fight, owner)) {
                answer(fight, owner, cfg, a, true);
                addEffect(a, { slug: "raise-shield", feature: "Shields Up!", shieldRaised: true, modifiers: [{ domains: ["ac"], value: a.spec.shield.ac ?? 2, type: "circumstance" }], expiry: { of: a.id, phase: "start", turns: 1 } }, owner.id);
            }
        },
    });
}

function demoralizingCharge(cfg) {
    // actions/class/commander/demoralizing-charge.json: 2 actions, brandish; up to two squadmates in the aura Stride
    // toward an enemy (free) and Strike (reaction); a hit: Will against the class DC, frightened 1 (2 on a critical
    // failure). Both on one enemy: one save after both, −1 (−2 if both hit).
    const fear = () => ({ id: "demoralizing-charge-will", feature: "Demoralizing Charge", kind: "save", dc: "class", save: "will", traits: ["emotion", "fear", "mental"],
        effects: { failure: [{ type: "condition", slug: "frightened", value: 1 }], criticalFailure: [{ type: "condition", slug: "frightened", value: 2 }] } });
    const pick = (fight, owner) => {
        const cands = [];
        for (const a of squad(fight, owner, cfg)) {
            const b = bestStrikeOf(fight, a, { move: a.spec.speed ?? 25, ranged: false });
            if (b) cands.push({ ...b, v: b.ev * 1.15 - answerCost(fight, owner, cfg, a, true) });
        }
        return cands.filter((c) => c.v > 0).sort((x, y) => y.v - x.v).slice(0, 2);
    };
    return tactic(cfg, "demoralizing-charge", {
        name: "Demoralizing Charge", cost: 2, brandish: true,
        candidates: (fight, owner) => (pick(fight, owner).length ? [{ targets: [] }] : []),
        score: (fight, owner) => pick(fight, owner).reduce((s, c) => s + c.v, 0),
        run: (fight, owner) => {
            const hits = new Map();
            for (const c of pick(fight, owner)) {
                answer(fight, owner, cfg, c.ally, true);
                moveToward(c.ally, c.target, c.ally.spec.speed ?? 25, c.action.reach ?? 5);
                if (distance(c.ally, c.target) > (c.action.reach ?? 5)) continue;
                const r = grantStrike(fight, owner, c.ally, c.action, c.target, "Demoralizing Charge");
                const e = hits.get(c.target) ?? { tries: 0, hits: 0 };
                e.tries += 1;
                if (r?.degree >= SUCCESS) e.hits += 1;
                hits.set(c.target, e);
            }
            for (const [t, e] of hits) {
                if (!e.hits || !isUp(t)) continue;
                const penalty = e.tries >= 2 ? (e.hits >= 2 ? 2 : 1) : 0;
                if (penalty) addEffect(t, { slug: "demoralizing-charge-penalty", modifiers: [{ domains: ["will"], value: -penalty, type: "circumstance" }] }, owner.id);
                saveAction(fight, owner, { action: fear(), targets: [t] });
                t.effects = t.effects.filter((x) => x.slug !== "demoralizing-charge-penalty");
            }
        },
    });
}

function roaringCharge(cfg) {
    // actions/class/commander/roaring-charge.json: 2 actions, once per 10 minutes; squadmates in the aura Stride twice
    // toward an enemy (reaction); every creature within 10 feet of one: Will (incapacitation) — success frightened 1,
    // failure 2, critical failure 3 (and fleeing, not modelled).
    const save = { id: "roaring-charge", feature: "Roaring Charge", kind: "save", dc: "class", save: "will", incapacitation: true, rank: 0,
        traits: ["emotion", "fear", "incapacitation", "mental"],
        effects: { success: [{ type: "condition", slug: "frightened", value: 1 }], failure: [{ type: "condition", slug: "frightened", value: 2 }], criticalFailure: [{ type: "condition", slug: "frightened", value: 3 }] } };
    const movers = (fight, owner) => squad(fight, owner, cfg).filter((a) => reachOf(a) > 0 && answerCost(fight, owner, cfg, a, true) === 0);
    return tactic(cfg, "roaring-charge", {
        name: "Roaring Charge", cost: 2, frequency: { per: "encounter", max: 1 },
        candidates: (fight, owner) => {
            const foes = foesOf(fight, owner).filter((f) => [owner, ...movers(fight, owner)].some((a) => distance(a, f) <= 10 + 2 * (a.spec.speed ?? 25)));
            return foes.length >= 2 ? [{ targets: foes.slice(0, 6) }] : [];
        },
        score: (fight, owner, cand) => cand.targets.reduce((s, f) => {
            const p = saveEV(fight, owner, { ...save, rank: Math.ceil(owner.level / 2) }, f).p;
            return s + p.reduce((x, pd, d) => x + pd * effectValue(fight, owner, f, save.effects[["criticalFailure", "failure", "success", "criticalSuccess"][d]]?.[0] ?? {}), 0);
        }, 0),
        run: (fight, owner) => {
            const ms = movers(fight, owner);
            for (const a of ms) {
                answer(fight, owner, cfg, a, true);
                const f = foesOf(fight, a).reduce((x, y) => (distance(a, x) <= distance(a, y) ? x : y), foesOf(fight, a)[0]);
                if (f) moveToward(a, f, 2 * (a.spec.speed ?? 25), reachOf(a));
            }
            const caught = foesOf(fight, owner).filter((f) => [owner, ...ms].some((a) => distance(a, f) <= 10));
            if (caught.length) saveAction(fight, owner, { action: { ...save, rank: Math.ceil(owner.level / 2) }, targets: caught });
        },
    });
}

function popDropAndLock(cfg) {
    // actions/class/commander/pop-drop-and-lock.json: 2 actions, once per 10 minutes; up to three squadmates with one
    // enemy in reach each take one of Strike, Trip, Grapple against it as a reaction.
    const plan = (fight, owner) => {
        let best = null;
        for (const f of foesOf(fight, owner)) {
            const near = squad(fight, owner, cfg, { self: true }).filter((a) => reachOf(a) > 0 && distance(a, f) <= reachOf(a));
            if (near.length < 2) continue;
            const strikes = near.map((a) => bestStrikeOf(fight, a, { target: f, ranged: false })).filter(Boolean).sort((x, y) => y.ev - x.ev);
            if (!strikes.length) continue;
            const v = strikes[0].ev + effectValue(fight, owner, f, { type: "condition", slug: "prone" }) * 0.4 + effectValue(fight, owner, f, { type: "condition", slug: "grabbed" }) * 0.4;
            if (!best || v > best.v) best = { f, near, striker: strikes[0], v };
        }
        return best;
    };
    const maneuver = (fight, owner, a, f, against, slug) => {
        const base = a.spec.skills?.athletics ?? a.spec.attributes?.str ?? 0;
        const r = rollCheck(fight, a, { base, domains: DOMAINS.skill("athletics"), target: f, dcBase: 10 + (f.spec.saves?.[against] ?? 0), dcDomains: DOMAINS.saveDC(against) });
        if (r.degree >= SUCCESS) addCondition(f, { slug, source: owner.id, feature: "Pop, Drop, and Lock", expiry: slug === "grabbed" ? { of: a.id, phase: "end", turns: 2 } : null });
    };
    return tactic(cfg, "pop-drop-and-lock", {
        name: "Pop, Drop, and Lock", cost: 2, brandish: true, frequency: { per: "encounter", max: 1 },
        candidates: (fight, owner) => (plan(fight, owner) ? [{ targets: [] }] : []),
        score: (fight, owner) => plan(fight, owner)?.v ?? 0,
        run: (fight, owner) => {
            const p = plan(fight, owner);
            if (!p) return;
            const rest = p.near.filter((a) => a !== p.striker.ally);
            answer(fight, owner, cfg, p.striker.ally, true);
            grantStrike(fight, owner, p.striker.ally, p.striker.action, p.f, "Pop, Drop, and Lock");
            if (rest[0] && isUp(p.f)) {
                answer(fight, owner, cfg, rest[0], true);
                maneuver(fight, owner, rest[0], p.f, "reflex", "prone");
            }
            if (rest[1] && isUp(p.f)) {
                answer(fight, owner, cfg, rest[1], true);
                maneuver(fight, owner, rest[1], p.f, "fortitude", "grabbed");
            }
        },
    });
}

function valkyriesCharge(cfg) {
    // actions/class/commander/valkyries-charge.json: 3 actions, once per day; 80 Hit Points to each squadmate in the
    // aura (the unconscious Stand), then each Strides up to twice its Speed toward an enemy (free) and Strikes (reaction).
    return tactic(cfg, "valkyries-charge", {
        name: "Valkyrie's Charge", cost: 3, brandish: true, frequency: { per: "day", max: 1 },
        candidates: (fight, owner) => (squad(fight, owner, cfg, { self: true }).length ? [{ targets: [] }] : []),
        score: (fight, owner) => {
            let v = 0;
            for (const a of alliesOf(fight, owner).filter((x) => !x.dead && inAura(owner, cfg, x))) {
                const missing = a.maxHp - a.hp;
                v += Math.min(80, missing) * (a.hp <= 0 ? 2 : missing > a.maxHp / 2 ? 1 : 0.3);
                const b = a.hp > 0 && a !== owner ? bestStrikeOf(fight, a, { move: 2 * (a.spec.speed ?? 25), ranged: false }) : null;
                if (b) v += b.ev;
            }
            return v;
        },
        run: (fight, owner) => {
            const team = alliesOf(fight, owner).filter((x) => !x.dead && inAura(owner, cfg, x));
            for (const a of team) {
                heal(fight, owner, a, 80, "Valkyrie's Charge");
                removeCondition(a, "prone");
            }
            for (const a of team.filter((x) => x !== owner && isUp(x))) {
                const b = bestStrikeOf(fight, a, { move: 2 * (a.spec.speed ?? 25), ranged: false });
                if (!b || (cmd(owner).answered.get(a.id) ?? -1) === fight.round) continue;
                answer(fight, owner, cfg, a, true);
                moveToward(a, b.target, 2 * (a.spec.speed ?? 25), b.action.reach ?? 5);
                if (distance(a, b.target) <= (b.action.reach ?? 5)) grantStrike(fight, owner, a, b.action, b.target, "Valkyrie's Charge");
            }
        },
    });
}

function cryHavoc(cfg) {
    // actions/class/commander/cry-havoc.json: 3 actions, once per day; squadmates Stride twice toward a target (reaction);
    // each enemy they come next to: basic Fortitude, 2d6 bludgeoning + 2d6 sonic, plus as much again per squadmate taking
    // part. Here every enemy within reach of a squadmate after the charge is caught once.
    const action = (n) => ({ id: "cry-havoc", feature: "Cry Havoc!", kind: "save", dc: "class", save: "fortitude", basic: true,
        damage: [{ formula: `${2 + 2 * n}d6`, type: "bludgeoning" }, { formula: `${2 + 2 * n}d6`, type: "sonic" }] });
    const movers = (fight, owner) => squad(fight, owner, cfg).filter((a) => reachOf(a) > 0 && answerCost(fight, owner, cfg, a, true) === 0);
    return tactic(cfg, "cry-havoc", {
        name: "Cry Havoc!", cost: 3, brandish: true, frequency: { per: "day", max: 1 },
        candidates: (fight, owner) => (movers(fight, owner).length && foesOf(fight, owner).length ? [{ targets: foesOf(fight, owner).slice(0, 6) }] : []),
        score: (fight, owner, cand) => {
            const n = movers(fight, owner).length;
            return cand.targets.slice(0, Math.max(1, 2 * n)).reduce((s, f) => s + saveEV(fight, owner, action(n), f).ev, 0);
        },
        run: (fight, owner) => {
            const ms = movers(fight, owner);
            const target = foesOf(fight, owner)[0];
            for (const a of ms) {
                answer(fight, owner, cfg, a, true);
                if (target) moveToward(a, target, 2 * (a.spec.speed ?? 25), reachOf(a));
            }
            const caught = foesOf(fight, owner).filter((f) => ms.some((a) => distance(a, f) <= Math.max(5, reachOf(a))));
            if (caught.length) saveAction(fight, owner, { action: action(ms.length), targets: caught });
        },
    });
}

function instaBallista(cfg, c) {
    // actions/class/commander/insta-ballista.json: 2 actions, once per day; a ranged Strike at the commander's martial
    // proficiency (Strength here, the attribute its Strikes use) with an item bonus of the crew (max +4), 10d12 piercing.
    const crew = (fight, owner) => Math.min(4, squad(fight, owner, cfg).length);
    const shot = (n) => ({ id: "insta-ballista", name: "Insta-Ballista", feature: "Insta-Ballista", kind: "strike", attack: c.attr.str + c.weaponProf + n, damage: "10d12", type: "piercing", range: 200, traits: ["ranged"] });
    return tactic(cfg, "insta-ballista", {
        name: "Insta-Ballista", cost: 2, brandish: true, frequency: { per: "day", max: 1 },
        candidates: (fight, owner) => (crew(fight, owner) ? foesOf(fight, owner).map((f) => ({ targets: [f] })) : []),
        score: (fight, owner, cand) => strikeEV(fight, owner, shot(crew(fight, owner)), cand.targets[0], { attacksMade: owner.attacksMade }),
        run: (fight, owner, choice) => {
            const n = crew(fight, owner);
            for (const a of squad(fight, owner, cfg)) cmd(owner).answered.set(a.id, fight.round);
            strike(fight, owner, { action: shot(n), targets: choice.targets });
        },
    });
}

/* ------------------------------------------------------------------------------------------------ */
/*  Feats                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

function setUpStrike(main) {
    // feats/class/commander/level-2/set-up-strike.json: 1 action, flourish; a Strike; on a success the target is
    // off-guard to the next attack an ally makes against it before the commander's next turn.
    return {
        ...main, id: "set-up-strike", name: "Set-Up Strike", feature: "Set-Up Strike", traits: [...(main.traits ?? []), "flourish"], setUp: true,
    };
}

function plantBanner(cfg) {
    // feats/class/commander/level-1/plant-banner.json: 1 action; the banner planted where the commander stands; allies in
    // a 30-foot burst gain 4 temporary Hit Points (+4 at 4th and every 4 levels), renewed as each starts its turn there.
    const temp = 4 * (1 + Math.floor(cfg.level / 4));
    return {
        id: "plant-banner", name: "Plant Banner", feature: "Plant Banner", kind: "custom", cost: 1, traits: ["commander", "manipulate"],
        candidates: (fight, owner) => (cmd(owner).banner == null ? [{ targets: [] }] : []),
        score: (fight, owner) => alliesOf(fight, owner).filter((a) => isUp(a) && distance(a, owner) <= 30).length * temp * 1.5,
        run: (fight, owner) => {
            cmd(owner).banner = { ...owner.position };
            for (const a of alliesOf(fight, owner)) if (isUp(a) && inAura(owner, cfg, a)) a.temp = Math.max(a.temp, temp);
        },
        plantTemp: temp,
    };
}

function battleMedicine(cfg) {
    // feats/general/battle-medicine.json via Officer's Medical Training (Intelligence for Medicine): 1 action, DC 15
    // (the trained DC), 2d8 healing (4d8 on a critical success), once a day per patient.
    return {
        id: "battle-medicine", name: "Battle Medicine", feature: "Officer's Medical Training", kind: "custom", cost: 1, traits: ["healing", "manipulate"],
        candidates: (fight, owner) => alliesOf(fight, owner).filter((a) => !a.dead && a.hp < a.maxHp && distance(owner, a) <= 5 && !(owner.memory.medicined ??= new Set()).has(a.id)).map((a) => ({ targets: [a] })),
        score: (fight, owner, cand) => {
            const t = cand.targets[0];
            const p = checkOddsOf(owner, { base: cfg.medicine, domains: DOMAINS.skill("medicine"), dcBase: 15 });
            const amount = p[2] * 9 + p[3] * 18;
            return Math.min(amount, t.maxHp - t.hp) * (t.hp <= 0 ? 3 : t.hp < 0.35 * t.maxHp ? 1.5 : 0.4);
        },
        run: (fight, owner, choice) => {
            const t = choice.targets[0];
            (owner.memory.medicined ??= new Set()).add(t.id);
            const r = rollCheck(fight, owner, { base: cfg.medicine, domains: DOMAINS.skill("medicine"), dcBase: 15 });
            if (r.degree >= SUCCESS) heal(fight, owner, t, rollFormula(r.degree === CRITICAL_SUCCESS ? "4d8" : "2d8", fight.rng), "Officer's Medical Training");
        },
    };
}

function bannerAction(cfg, id, name, o) {
    return {
        id, name, feature: name, kind: "custom", cost: 1, traits: ["brandish", "commander", "visual"], brandish: true,
        ...(o.frequency ? { frequency: o.frequency } : {}),
        candidates: (fight, owner) => (cmd(owner).banner != null ? [] : [{ targets: alliesOf(fight, owner).filter((a) => isUp(a) && inAura(owner, cfg, a)) }]),
        score: o.score,
        run: o.run,
    };
}

function rallyingBanner(cfg) {
    // feats/class/commander/level-8/rallying-banner.json: 1 action, once per 10 minutes; max(4, 4 + floor((level − 8)/2))
    // d6 healing to each ally in the aura.
    const dice = Math.max(4, 4 + Math.floor((cfg.level - 8) / 2));
    const avg = dice * 3.5;
    return bannerAction(cfg, "rallying-banner", "Rallying Banner", {
        frequency: { per: "encounter", max: 1 },
        score: (fight, owner, cand) => cand.targets.reduce((s, a) => s + Math.min(avg, a.maxHp - a.hp) * (a.hp < 0.4 * a.maxHp ? 1.5 : 0.4), 0),
        run: (fight, owner, choice) => {
            const amount = rollFormula(`${dice}d6`, fight.rng);
            for (const a of choice.targets) heal(fight, owner, a, amount, "Rallying Banner");
        },
    });
}

function defiantBanner(cfg) {
    // feats/class/commander/level-8/defiant-banner.json: 1 action; resistance to bludgeoning, piercing and slashing equal
    // to the Intelligence modifier for the commander and allies in the aura, until its next turn.
    return bannerAction(cfg, "defiant-banner", "Defiant Banner", {
        score: (fight, owner, cand) => cand.targets.length * cfg.int * 0.9,
        run: (fight, owner, choice) => {
            for (const a of choice.targets) addEffect(a, { slug: "defiant-banner", feature: "Defiant Banner", modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
        },
    });
}

function quickeningBanner(cfg) {
    // feats/class/commander/level-14/quickening-banner.json: 1 action, once per 10 minutes; allies in the aura quickened
    // for 1 round (an extra Strike or Stride), taken as each starts its next turn.
    return bannerAction(cfg, "quickening-banner", "Quickening Banner", {
        frequency: { per: "encounter", max: 1 },
        score: (fight, owner, cand) => cand.targets.filter((a) => a !== owner).reduce((s, a) => s + 0.8 * threatPerAction(fight, a), 0),
        run: (fight, owner, choice) => {
            for (const a of choice.targets) if (a !== owner) cmd(owner).quickened.add(a.id);
        },
    });
}

function pennantOfVictory(cfg) {
    // feats/class/commander/level-20/pennant-of-victory.json (feat-effects "Effect: Pennant of Victory"): 1 action, once
    // per 10 minutes; +4 status to attack and damage rolls and 40 temporary Hit Points until the commander's next turn.
    return bannerAction(cfg, "pennant-of-victory", "Pennant of Victory", {
        frequency: { per: "encounter", max: 1 },
        score: (fight, owner, cand) => cand.targets.reduce((s, a) => s + 20 + 0.6 * threatPerAction(fight, a), 0),
        run: (fight, owner, choice) => {
            for (const a of choice.targets) {
                a.temp = Math.max(a.temp, 40);
                addEffect(a, { slug: "pennant-of-victory", feature: "Pennant of Victory", modifiers: [{ domains: ["attack"], value: 4, type: "status" }, { domains: ["damage"], value: 4, type: "status" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
            }
        },
    });
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

/** The cat companion (the druid's chassis, iconics/lini/droogami-level-*.json): young, mature (Battle-Tested), nimble (Battle-Hardened), specialized (Peerless Mascot). */
function catCompanion(level, { mature, nimble, specialized }) {
    const str = 2 + (mature ? 1 : 0) + (nimble ? 1 : 0);
    const dex = 3 + (mature ? 1 : 0) + (nimble ? 2 : 0) + (specialized ? 1 : 0);
    const con = 1 + (mature ? 1 : 0) + (nimble ? 1 : 0);
    const wis = 2 + (mature ? 1 : 0) + (nimble ? 1 : 0);
    const prof = (rank) => level + 2 * rank;
    const attackRank = nimble || specialized ? 2 : 1;
    const saveRank = mature ? 2 : 1;
    const dice = nimble ? 3 : mature ? 2 : 1;
    const precision = [{ formula: "1d4", type: "piercing", when: "off-guard", precision: true }];
    return {
        id: "cat", name: "Cat companion", level, formation: "front",
        hp: 4 + level * (6 + con), ac: 10 + dex + prof(nimble ? 2 : 1), speed: 35,
        perception: wis + prof(saveRank),
        saves: { fortitude: con + prof(saveRank), reflex: dex + prof(saveRank), will: wis + prof(saveRank) },
        actions: [
            { id: "cat-jaws", name: "Cat jaws", kind: "strike", attack: dex + prof(attackRank), damage: `${dice}d6+${str}`, type: "piercing", traits: ["unarmed", "finesse"], reach: 5, extra: precision },
            { id: "cat-claw", name: "Cat claw", kind: "strike", attack: dex + prof(attackRank), damage: `${dice}d4+${str}`, type: "slashing", traits: ["unarmed", "agile", "finesse"], reach: 5, extra: precision },
        ],
    };
}

/** The companion's plugin: a mature one takes 1 action uncommanded at the end of its commander's turn; deaths are dated for Desperate Resuscitation. */
function companionPlugin(feats) {
    return {
        id: "commander-companion",
        on: {
            encounterStart: ({ owner }) => { owner.memory.commandedRound = null; },
            died: ({ fight, target }) => { target.diedRound = fight.round; },
            turnEnd: ({ fight, actor, owner }) => {
                if (actor !== owner || !feats.has("battle-tested-companion") || owner.memory.commandedRound === fight.round || !isUp(owner)) return;
                const pet = companionOf(fight, owner, "cat");
                if (pet && isUp(pet)) fight.subTurn(pet, 1);
            },
        },
    };
}

/**
 * The two reactions that change who an attack lands on, taken as the foe's action starts (its choice is rewritten before it
 * is performed):
 *   defensive-swap.json (2nd): the commander and an adjacent willing ally swap places and the commander becomes the target;
 *   standard-bearers-sacrifice.json (10th): a ranged attack against an ally in range turns on the commander unless the foe
 *   saves against the class DC (a critical failure also gives the commander +2 AC against it).
 */
function retargetPlugin(feats, level) {
    const tougher = (owner, ally) => owner.ac >= ally.ac && owner.hp / owner.maxHp >= ally.hp / ally.maxHp - 0.1;
    return {
        id: "commander-retarget",
        on: {
            actionStart: ({ fight, actor, action, choice, owner }) => {
                if (actor.side === owner.side || owner.reactionUsed || !isUp(owner) || !choice?.targets?.length) return;
                const ally = choice.targets[0];
                if (!ally || ally === owner || ally.side !== owner.side || !isUp(ally) || !["strike"].includes(action.kind)) return;
                if (feats.has("standard-bearers-sacrifice") && isRanged(action) && distance(owner, ally) <= 30 && distance(owner, actor) <= (action.range ?? 100)) {
                    owner.reactionUsed = true;
                    const dc = owner.spec.classDC;
                    const die = fight.rng.die(20);
                    const total = die + (actor.spec.saves?.will ?? 0);
                    if (total >= dc + 10 || (die === 20 && total >= dc)) return;
                    choice.targets = [owner];
                    if (total < dc - 10) addEffect(owner, { slug: "standard-bearers-sacrifice", modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }], expiry: { of: actor.id, phase: "end", turns: 1 } }, owner.id);
                    return;
                }
                if (feats.has("defensive-swap") && distance(owner, ally) <= 5 && tougher(owner, ally)) {
                    owner.reactionUsed = true;
                    const keep = owner.position;
                    owner.position = ally.position;
                    ally.position = keep;
                    choice.targets = [owner];
                }
            },
        },
    };
}

function commanderPlugin(cfg) {
    const lay = (owner, target) => addEffect(target, { slug: "pincer-attack", feature: "Pincer Attack", modifiers: [PINCER] }, owner.id);
    const lift = (owner, target) => (target.effects = target.effects.filter((e) => !(e.slug === "pincer-attack" && e.source === owner.id)));
    return {
        id: "commander",
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.commander = null;
                cmd(owner);
            },
            turnStart: ({ fight, owner, actor }) => {
                const s = cmd(owner);
                if (actor === owner) {
                    s.pincer.clear();
                    s.setUp = null;
                    for (const c of fight.combatants) c.effects = c.effects.filter((e) => !(e.slug === "set-up-strike" && e.source === owner.id));
                }
                if (actor.side === owner.side && s.quickened.has(actor.id)) {
                    s.quickened.delete(actor.id);
                    actor.actionsLeft += 1;
                }
                // Plant Banner: temporary Hit Points renewed as an ally starts its turn in the burst.
                if (actor.side === owner.side && s.banner != null && cfg.plantTemp && inAura(owner, cfg, actor) && isUp(actor)) actor.temp = Math.max(actor.temp, cfg.plantTemp);
                // Glorious Banner: +1 status to AC, Fortitude and Reflex for allies in the aura; −2 Will for enemies in it.
                if (cfg.feats.has("glorious-banner")) {
                    for (const c of fight.combatants) {
                        c.effects = c.effects.filter((e) => !(e.slug === "glorious-banner" && e.source === owner.id));
                        if (!isUp(c) || !inAura(owner, cfg, c) || !isUp(owner)) continue;
                        const mods = c.side === owner.side
                            ? [{ domains: ["ac"], value: 1, type: "status" }, { domains: ["fortitude"], value: 1, type: "status" }, { domains: ["reflex"], value: 1, type: "status" }]
                            : [{ domains: ["will"], value: -2, type: "status" }];
                        addEffect(c, { slug: "glorious-banner", feature: "Glorious Banner", modifiers: mods }, owner.id);
                    }
                }
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const s = cmd(owner);
                if (actor === owner && (action.traits ?? []).includes("flourish")) owner.memory.flourishRound = fight.round;
                const target = choice?.targets?.[0];
                if (!target || action.kind !== "strike") return;
                // Pincer Attack: off-guard to the melee Strikes of those who answered.
                if (!isRanged(action) && s.pincer.get(target.id)?.has(actor.id)) lay(owner, target);
                // Banner Twirl: concealment from ranged attacks for the commander and adjacent allies.
                if (actor.side !== owner.side && isRanged(action) && owner.effects.some((e) => e.slug === "banner-twirl-up") && (target === owner || distance(target, owner) <= 5)) {
                    addEffect(target, { slug: "banner-twirl", feature: "Banner Twirl", concealed: true, modifiers: [] }, owner.id);
                }
            },
            actionEnd: ({ owner, actor, action, choice }) => {
                const target = choice?.targets?.[0];
                if (target) lift(owner, target);
                if (target) target.effects = target.effects.filter((e) => !(e.slug === "banner-twirl" && e.source === owner.id));
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                const s = cmd(owner);
                if (actor === owner && action.setUp && degree >= SUCCESS && isUp(target)) {
                    s.setUp = target;
                    addEffect(target, { slug: "set-up-strike", feature: "Set-Up Strike", modifiers: [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }] }, owner.id);
                    return;
                }
                if (actor !== owner && actor.side === owner.side && target && target === s.setUp) {
                    // Targeting Strike: the next ally's hit deals the commander's Intelligence modifier in precision damage.
                    if (cfg.feats.has("targeting-strike") && degree >= SUCCESS && isUp(target)) {
                        dealDamage(fight, { actor: owner, target, byType: new Map([[action.type ?? "untyped", cfg.int]]), feature: "Targeting Strike" });
                    }
                    s.setUp = null;
                    target.effects = target.effects.filter((e) => !(e.slug === "set-up-strike" && e.source === owner.id));
                }
            },
            // Fortunate Blow: the next ally's attack against the set-up target rolls twice and keeps the higher.
            rollRolled: ({ fight, owner, actor, rolled, kind, target }) => {
                if (!cfg.feats.has("fortunate-blow") || kind !== "strike" || actor === owner || actor.side !== owner.side) return;
                if (!target || target !== cmd(owner).setUp) return;
                rolled.die = Math.max(rolled.die, fight.rng.die(20));
            },
            damage: ({ owner, actor, effective }) => {
                const c = cmd(owner).credit;
                if (c && actor === c.ally) c.sum += effective;
            },
            beforeDamage: ({ fight, owner, target, hit, physical }) => {
                if (!physical || !target.effects.some((e) => e.slug === "defiant-banner" && e.source === owner.id)) return;
                const prevented = Math.min(hit.amount, cfg.int);
                hit.amount -= prevented;
                fight.telemetry.add(owner.seat, "mitigated", prevented, "Defiant Banner");
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The spec                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = "default", picks = {}, seat = CLS } = {}) {
    const feats = featsOf(level, picks);
    const tactics = tacticsOf(level, picks, feats);
    const c = chassisFor(CLS, {
        level, key: "int",
        attributes: { int: "key", str: "high", con: "mid", wis: "low", cha: "low", dex: "dump" },
        armor: { category: "heavy", ...FULL_PLATE },
        weapon: { category: "martial" },
    });
    const main = { ...weaponStrike(c, HALBERD), group: HALBERD.group };
    // Warfare Lore: trained 1, expert 3, master 7, legendary 15 (Warfare Expertise and the Tactician features).
    const lore = c.attr.int + level + 2 * at({ 1: 1, 3: 2, 7: 3, 15: 4 }, level);
    const medicine = feats.has("officers-medical-training") ? skillModifier(c.attr.int, primarySkill(level), level) : null;
    const cfg = { level, feats, int: c.attr.int, medicine, plantTemp: feats.has("plant-banner") ? 4 * (1 + Math.floor(level / 4)) : 0 };

    const actions = [main];
    if (feats.has("combat-assessment")) actions.push({ ...main, id: "combat-assessment", name: "Combat Assessment", feature: "Combat Assessment" });
    if (feats.has("set-up-strike")) actions.push(setUpStrike(main));
    const T = {
        "strike-hard": () => strikeHard(cfg), "pincer-attack": () => pincerAttack(cfg), "tactical-takedown": () => tacticalTakedown(cfg),
        "shields-up": () => shieldsUp(cfg), "demoralizing-charge": () => demoralizingCharge(cfg), "roaring-charge": () => roaringCharge(cfg),
        "pop-drop-and-lock": () => popDropAndLock(cfg), "valkyries-charge": () => valkyriesCharge(cfg), "cry-havoc": () => cryHavoc(cfg),
        "insta-ballista": () => instaBallista(cfg, c),
    };
    for (const t of tactics) actions.push(T[t]());
    if (feats.has("plant-banner")) actions.push(plantBanner(cfg));
    if (feats.has("officers-medical-training")) actions.push(battleMedicine(cfg));
    if (feats.has("banner-twirl")) {
        actions.push({
            id: "banner-twirl", name: "Banner Twirl", feature: "Banner Twirl", kind: "custom", cost: 1, traits: ["brandish", "commander", "manipulate"],
            candidates: (fight, owner) => (cmd(owner).banner == null && !owner.effects.some((e) => e.slug === "banner-twirl-up") && foesOf(fight, owner).some((f) => f.spec.actions.some(isRanged)) ? [{ targets: [] }] : []),
            score: (fight, owner) => 0.15 * foesOf(fight, owner).filter((f) => f.spec.actions.some(isRanged)).reduce((s, f) => s + threatPerAction(fight, f), 0),
            run: (fight, owner) => addEffect(owner, { slug: "banner-twirl-up", modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id),
        });
    }
    // commanders-companion.json: a young animal companion (a cat here, as the druid's), Commanded for 1 action to take 2 of its own; Battle-Tested
    // makes it mature (and it takes 1 action uncommanded), Battle-Hardened nimble, Peerless Mascot specialized.
    const companions = [];
    if (feats.has("commanders-companion")) {
        companions.push(catCompanion(level, { mature: feats.has("battle-tested-companion"), nimble: feats.has("battle-hardened-companion"), specialized: feats.has("peerless-mascot-companion") }));
        actions.push(commandAction({ id: "command-an-animal", companion: "cat", feature: "Command an Animal" }));
    }
    // banners-inspiration.json (4th, 1 action): each ally under the banner lowers its frightened by 1.
    if (feats.has("banners-inspiration")) {
        actions.push({
            id: "banners-inspiration", name: "Banner's Inspiration", feature: "Banner's Inspiration", kind: "custom", cost: 1, traits: ["brandish", "commander", "emotion", "flourish", "mental", "visual"],
            candidates: (fight, owner) => {
                const afraid = alliesOf(fight, owner).filter((a) => isUp(a) && distance(owner, a) <= 30 && (a.conditions.get("frightened")?.value ?? 0) > 0);
                return afraid.length ? [{ targets: afraid }] : [];
            },
            score: (fight, owner, cand) => cand.targets.reduce((s, a) => s + effectValue(fight, owner, a, { type: "condition", slug: "frightened", value: 1 }), 0),
            run: (fight, owner, choice) => {
                for (const a of choice.targets) {
                    const f = a.conditions.get("frightened");
                    if (!f) continue;
                    f.value -= 1;
                    if (f.value <= 0) a.conditions.delete("frightened");
                }
            },
        });
    }
    // desperate-resuscitation.json (14th, 3 actions): a Medicine check (DC 40) revives an ally dead for no more than 3 rounds.
    if (feats.has("desperate-resuscitation") && medicine != null) {
        actions.push({
            id: "desperate-resuscitation", name: "Desperate Resuscitation", feature: "Desperate Resuscitation", kind: "custom", cost: 3, traits: ["commander", "healing", "manipulate"],
            candidates: (fight, owner) => {
                const dead = alliesOf(fight, owner).filter((a) => a.dead && !a.spec.companionOf && fight.round - (a.diedRound ?? -99) <= 3 && distance(owner, a) <= 5 && !owner.dayUsed.get(`resuscitated:${a.id}`));
                return dead.length ? [{ targets: [dead[0]] }] : [];
            },
            score: (fight, owner, cand) => 0.45 * 8 * threatPerAction(fight, cand.targets[0]),
            run: (fight, owner, choice) => {
                const a = choice.targets[0];
                owner.dayUsed.set(`resuscitated:${a.id}`, 1);
                if (fight.rng.die(20) + medicine < 40 && fight.rng.die(20) !== 20) return;
                a.dead = false;
                a.conditions.delete("dying");
                addCondition(a, { slug: "wounded", value: (a.conditions.get("wounded")?.value ?? 0) + 1, source: null });
                a.hp = Math.min(a.maxHp, 1);
                removeCondition(a, "unconscious");
                fight.telemetry.add(owner.seat, "revives", 1, "desperate-resuscitation");
            },
        });
    }
    if (feats.has("rallying-banner")) actions.push(rallyingBanner(cfg));
    if (feats.has("defiant-banner")) actions.push(defiantBanner(cfg));
    if (feats.has("quickening-banner")) actions.push(quickeningBanner(cfg));
    if (feats.has("pennant-of-victory")) actions.push(pennantOfVictory(cfg));

    const coverage = coverageOf(meta, [...classFeatureSlugs(CLS, level), ...feats]);
    for (const t of tactics) coverage.modelled.push(TACTIC_NAMES[t]);

    return {
        id: seat, name: "Commander", side: "party", level,
        hp: c.hp, ac: c.ac, speed: 20, perception: Math.max(c.perception, lore), saves: c.saves, classDC: c.classDC,
        attributes: c.attr,
        skills: { athletics: skillModifier(c.attr.str, 1, level), ...(medicine != null ? { medicine } : {}) },
        ...(medicine != null ? { medicine: { modifier: medicine, dc: 15, bonus: 0 } } : {}),
        saveAdjustments: saveAdjustmentsAt(CLS, level),
        reactions: feats.has("reactive-strike") ? ["reactive-strike"] : [],
        actions,
        ...(companions.length ? { companions } : {}),
        plugins: [commanderPlugin(cfg), retargetPlugin(feats, level), ...(companions.length ? [companionPlugin(feats)] : [{ id: "died-round", on: { died: ({ fight, target }) => { target.diedRound = fight.round; } } }])],
        policy: {
            score: (cand, { fight, actor }) => {
                const a = cand.action;
                // Set-Up Strike and Combat Assessment are flourishes or plain Strikes: one flourish a turn.
                if (a.id === "set-up-strike" && actor.memory.flourishRound === fight.round) return 0;
                return undefined;
            },
        },
        coverage,
        notes: { tactics, feats: [...feats], weapon: HALBERD.id },
    };
}

const TACTIC_NAMES = {
    "strike-hard": "Strike Hard!", "pincer-attack": "Pincer Attack", "tactical-takedown": "Tactical Takedown", "shields-up": "Shields Up!",
    "demoralizing-charge": "Demoralizing Charge", "roaring-charge": "Roaring Charge", "pop-drop-and-lock": "Pop, Drop, and Lock",
    "valkyries-charge": "Valkyrie's Charge", "cry-havoc": "Cry Havoc!", "insta-ballista": "Insta-Ballista",
};
