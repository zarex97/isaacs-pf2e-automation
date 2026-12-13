/**
 * Rogue (Player Core): a Band class. Sneak Attack, a racket, Weapon Tricks, Debilitating Strike and Master Strike.
 *
 * Every number is read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`):
 *
 *   class-features/sneak-attack.json   1d6 precision against an off-guard target with an agile or finesse melee
 *                                      weapon (or a ranged one); 2d6 at 5, 3d6 at 11, 4d6 at 17.
 *   class-features/thief.json          Dexterity instead of Strength to melee damage with a finesse weapon.
 *   class-features/ruffian.json        Sneak attack with any simple weapon up to d8 or martial up to d6; critical
 *                                      specialization with those weapons against an off-guard target; medium armor,
 *                                      expert at Light Armor Expertise (13) and master at Light Armor Mastery (19).
 *   class-features/scoundrel.json      A successful Feint makes the target off-guard to your melee attacks until the
 *                                      end of your next turn; a critical success to everyone's.
 *   class-features/mastermind.json     Identifying a creature with Recall Knowledge makes it off-guard to your attacks
 *                                      until the start of your next turn; a critical success for 1 minute.
 *   class-features/weapon-tricks.json  (5) critical specialization with agile or finesse weapons against off-guard.
 *   actions/class/rogue/debilitating-strike.json  (9) free action on a hit against an off-guard target: enfeebled 1
 *                                      or −10 feet Speed until the end of your next turn.
 *   class-features/double-debilitation.json       (15) both of them at once.
 *   actions/class/rogue/master-strike.json        (19) Fortitude against class DC, incapacitation: success
 *                                      enfeebled 2, failure paralyzed 4 rounds, critical failure killed.
 *   actions/skill/feint.json, actions/skill/recall-knowledge.json, src/module/dc.ts (DCs by level).
 *
 * Proficiencies, save adjustments (Evasive Reflexes, Rogue Resilience, …) and weapon specialization come from the
 * Paizo snapshot through `chassisFor`. Weapons: equipment/rapier.json (d6, deadly d8, finesse) for the Dexterity
 * rackets, equipment/pick.json (martial d6, fatal d10) for the ruffian — a Strength rogue in a breastplate.
 *
 * "Off-guard to you" (a Feint, a Recall Knowledge) is a per-attacker condition the engine does not have: it is kept
 * in the rogue's memory and laid on the target as an off-guard effect only for the length of the rogue's own Strikes
 * (and the policy's look at them), so allies never benefit from it.
 */
import { at, attribute, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, modifiersOn, removeCondition } from "../rules/conditions.mjs";
import { DOMAINS, stack, touching } from "../rules/modifiers.mjs";
import { degreeDistribution } from "../rules/degree.mjs";
import { dealDamage, flankers, saveAction } from "../engine/actions.mjs";
import { fileCredits, resolveRoll } from "../engine/resolve.mjs";
import { distance, foesOf, isRanged, isUp, reachOf } from "../engine/state.mjs";
import { effectValue, scoreOf } from "../policy/greedy.mjs";
import { chassisFor, classData, featureLevel, primarySkill, saveAdjustmentsAt, secondarySkill, skillModifier } from "./paizo.mjs";

export const meta = {
    id: "rogue",
    catalogue: { class: "rogue" },
    name: "Rogue",
    subclasses: ["thief", "ruffian", "scoundrel", "mastermind"],
    defaultSubclass: "thief",
};

/** src/module/dc.ts `dcByLevel`: the DC to identify a creature of a level (common rarity). */
const DC_BY_LEVEL = [13, 14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
const levelDC = (level) => DC_BY_LEVEL[Math.max(-1, Math.min(25, level)) + 1];

/** Armor a rogue can wear, from equipment/*.json: AC bonus and Dexterity cap. */
const LIGHT = [
    { name: "explorer's clothing", category: "unarmored", item: 0, dexCap: 5 },
    { name: "leather armor", category: "light", item: 1, dexCap: 4 },
    { name: "studded leather armor", category: "light", item: 2, dexCap: 3 },
];
const MEDIUM = [
    { name: "hide armor", category: "medium", item: 3, dexCap: 2 },
    { name: "breastplate", category: "medium", item: 4, dexCap: 1 },
];

/** The armor that gives the most AC at this Dexterity (ties go to the lighter). */
function bestArmor(options, dex) {
    return options.reduce((b, o) => (o.item + Math.min(dex, o.dexCap) > b.item + Math.min(dex, b.dexCap) ? o : b));
}

/** Each racket's build: attributes by tier, weapon, armor list. */
const RACKETS = {
    thief: {
        attributes: { dex: "key", con: "mid", wis: "low", str: "dump", int: "dump", cha: "low" },
        key: "dex", weapon: "rapier", damageAttribute: "dex", armor: LIGHT,
    },
    scoundrel: {
        attributes: { dex: "key", cha: "high", con: "mid", wis: "low", str: "dump", int: "dump" },
        key: "dex", weapon: "rapier", damageAttribute: "str", armor: LIGHT,
    },
    mastermind: {
        attributes: { dex: "key", int: "high", con: "mid", wis: "low", str: "dump", cha: "dump" },
        key: "dex", weapon: "rapier", damageAttribute: "str", armor: LIGHT,
    },
    ruffian: {
        attributes: { str: "key", dex: "mid", con: "mid", wis: "low", cha: "low", int: "dump" },
        key: "str", weapon: "pick", damageAttribute: "str", armor: [...LIGHT, ...MEDIUM],
    },
};

const WEAPONS = {
    // equipment/rapier.json: martial, 1d6 piercing, deadly d8, disarm, finesse; sword group.
    rapier: { id: "rapier", die: "d6", type: "piercing", traits: ["deadly-d8", "disarm", "finesse"], group: "sword" },
    // equipment/pick.json: martial, 1d6 piercing, fatal d10; pick group (crit spec: +2 damage per weapon die).
    pick: { id: "pick", die: "d6", type: "piercing", traits: ["fatal-d10"], group: "pick" },
};

/* ------------------------------------------------------------------------------------------------ */
/*  Off-guard to the rogue alone: marks kept in memory, laid on the target only for the rogue's own   */
/* ------------------------------------------------------------------------------------------------ */

const MARK = "rogue-off-guard";

function marksOf(owner) {
    return (owner.memory.marks ??= new Map());
}

/** Record that `target` is off-guard to the rogue: `phase`/`turns` count the rogue's own turns; no phase lasts the fight. */
function mark(owner, target, { meleeOnly, phase = null, turns = 0 }) {
    const held = marksOf(owner).get(target);
    if (held && held.phase === null && (!held.meleeOnly || meleeOnly)) return;
    marksOf(owner).set(target, { meleeOnly, phase, turns });
}

function markApplies(owner, target, action) {
    const m = marksOf(owner).get(target);
    return !!m && !(m.meleeOnly && isRanged(action));
}

function layMark(owner, target) {
    if (target.effects.some((e) => e.slug === MARK && e.source === owner.id)) return false;
    addEffect(target, { slug: MARK, modifiers: [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }] }, owner.id);
    return true;
}

function liftMark(owner, target) {
    target.effects = target.effects.filter((e) => !(e.slug === MARK && e.source === owner.id));
}

/** Run `fn` with the rogue's mark laid on `target`, as it would be during the rogue's Strike. */
function withMark(owner, target, fn) {
    const laid = layMark(owner, target);
    try {
        return fn();
    } finally {
        if (laid) liftMark(owner, target);
    }
}

function tickMarks(owner, phase) {
    for (const [target, m] of marksOf(owner)) {
        if (m.phase === phase && --m.turns <= 0) marksOf(owner).delete(target);
    }
}

/** Whether `target` is off-guard to this Strike of the rogue's: flanked (melee), or any off-guard on it. */
function offGuardTo(fight, owner, target, ranged = false) {
    if (!ranged && flankers(fight, owner, target).length) return true;
    return modifiersOn(target).some((m) => m.slug === "off-guard" && m.domains.includes("ac"));
}

/** A fresh "until the end of your next turn" expiry, counted from inside the rogue's turn. */
const untilEndOfNextTurn = (owner) => ({ of: owner.id, phase: "end", turns: 2 });

/* ------------------------------------------------------------------------------------------------ */
/*  Feint (scoundrel) and Recall Knowledge (mastermind)                                             */
/* ------------------------------------------------------------------------------------------------ */

/** A skill check's degree odds against a DC, read the same way the roll will be. */
function odds(actor, skill, base, dcOwner, dcBase, dcDomains) {
    const modifier = base + stack(touching(modifiersOn(actor), DOMAINS.skill(skill))).total;
    const dc = dcBase + (dcOwner ? stack(touching(modifiersOn(dcOwner), dcDomains)).total : 0);
    return degreeDistribution(modifier, dc);
}

/** Perception DC: 10 + Perception, lowered by whatever lowers the creature's Perception (frightened, sickened). */
const PERCEPTION_DC = ["perception", "dc", "all"];

/**
 * What it is worth to make `target` off-guard to the rogue's melee Strikes: the extra damage of the Strikes left
 * this turn (up to two) and of two next turn. Zero when it is already off-guard (flanked), since off-guard does not
 * stack with itself.
 */
function markGain(fight, actor, weapon, target, attacksMade, actionsLeft, { nextTurn = true } = {}) {
    const ev = (am) => scoreOf(fight, actor, { action: weapon, targets: [target] }, { attacksMade: am, actionsLeft: 3 });
    const gain = (am) => Math.max(0, withMark(actor, target, () => ev(am)) - ev(am));
    let total = 0;
    for (let i = 0; i < Math.min(2, actionsLeft); i++) total += gain(attacksMade + i);
    if (nextTurn) total += gain(0) + gain(1);
    return total;
}

function feintAction(weapon, deception) {
    return {
        id: "feint", kind: "custom", cost: 1, traits: ["mental"],
        candidates: (fight, actor) => foesOf(fight, actor)
            .filter((f) => distance(actor, f) <= reachOf(actor))
            .filter((f) => { const m = marksOf(actor).get(f); return !m || (m.phase === "end" && m.turns < 2); })
            .map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => {
            const target = cand.targets[0];
            const p = odds(actor, "deception", deception, target, 10 + (target.spec.perception ?? 0), PERCEPTION_DC);
            const own = markGain(fight, actor, weapon, target, state.attacksMade, state.actionsLeft - 1);
            const everyone = effectValue(fight, actor, target, { type: "condition", slug: "off-guard", duration: { turns: 2 } });
            return (p[2] + p[3]) * own + p[3] * everyone;
        },
        run: (fight, actor, choice) => {
            const target = choice.targets[0];
            const result = resolveRoll(fight, {
                actor, kind: "check",
                roller: actor, rollBase: deception, rollDomains: DOMAINS.skill("deception"), rollExtra: [],
                dcOwner: target, dcBase: 10 + (target.spec.perception ?? 0), dcDomains: PERCEPTION_DC, dcExtra: [],
            });
            fileCredits(fight, actor, result);
            if (result.degree >= 2) mark(actor, target, { meleeOnly: true, phase: "end", turns: 2 });
            if (result.degree === 3) addCondition(target, { slug: "off-guard", source: actor.id, expiry: untilEndOfNextTurn(actor) });
            if (result.degree === 0) addCondition(actor, { slug: "off-guard", source: target.id, expiry: untilEndOfNextTurn(actor) });
            fight.emit("check", { actor, target, action: choice.action, degree: result.degree });
        },
    };
}

function recallKnowledgeAction(weapon, modifier) {
    const blocked = (actor) => (actor.memory.rkBlocked ??= new WeakSet());
    return {
        id: "recall-knowledge", kind: "custom", cost: 1, traits: ["concentrate", "secret"],
        candidates: (fight, actor) => foesOf(fight, actor)
            .filter((f) => distance(actor, f) <= reachOf(actor) && !blocked(actor).has(f))
            .filter((f) => { const m = marksOf(actor).get(f); return !m || m.phase !== null; })
            .map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => {
            const target = cand.targets[0];
            const p = odds(actor, "society", modifier, null, levelDC(target.level), []);
            const thisTurn = markGain(fight, actor, weapon, target, state.attacksMade, state.actionsLeft - 1, { nextTurn: false });
            const restOfFight = thisTurn + 2 * markGain(fight, actor, weapon, target, 0, 0);
            return p[2] * thisTurn + p[3] * restOfFight;
        },
        run: (fight, actor, choice) => {
            const target = choice.targets[0];
            const result = resolveRoll(fight, {
                actor, kind: "check",
                roller: actor, rollBase: modifier, rollDomains: DOMAINS.skill("society"), rollExtra: [],
                dcOwner: null, dcBase: levelDC(target.level), dcDomains: [], dcExtra: [],
            });
            fileCredits(fight, actor, result);
            if (result.degree === 3) mark(actor, target, { meleeOnly: false, phase: null });
            else if (result.degree === 2) mark(actor, target, { meleeOnly: false, phase: "start", turns: 1 });
            else blocked(actor).add(target); // a failed Recall Knowledge can't be retried on the same creature
            fight.emit("check", { actor, target, action: choice.action, degree: result.degree });
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin: marks, critical specialization, Debilitating Strike, Master Strike                  */
/* ------------------------------------------------------------------------------------------------ */

function roguePlugin({ level, racket, weapon, strikingDice }) {
    const tricks = featureLevel("rogue", /^Weapon Tricks/) ?? 5;
    const debilitating = level >= (featureLevel("rogue", /^Debilitating Strike/) ?? 9);
    const master = level >= (featureLevel("rogue", /^Master Strike/) ?? 19);
    const finesse = weapon.traits.some((t) => t === "agile" || t === "finesse");
    // Critical specialization: the ruffian's with its sneak-attack weapons from 1st; everyone's with agile or
    // finesse weapons from Weapon Tricks.
    const critSpec = racket === "ruffian" || (finesse && level >= tricks);
    const masterStrike = {
        id: "master-strike", kind: "save", dc: "class", save: "fortitude", incapacitation: true, rank: level / 2,
        effects: {
            success: [{ type: "condition", slug: "enfeebled", value: 2, duration: { turns: 2, phase: "end", of: "actor" } }],
            // Paralyzed 4 rounds: no actions (slowed 3) and off-guard, for the target's next four turns.
            failure: [
                { type: "condition", slug: "slowed", value: 3, duration: { turns: 4, phase: "end", of: "target" } },
                { type: "condition", slug: "off-guard", duration: { turns: 4, phase: "end", of: "target" } },
            ],
            criticalFailure: [],
        },
    };
    const struck = new WeakSet();
    return {
        id: `rogue-${racket}`,
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.marks = new Map();
                owner.memory.rkBlocked = new WeakSet();
            },
            turnStart: ({ owner, actor }) => { if (actor === owner) tickMarks(owner, "start"); },
            turnEnd: ({ fight, owner, actor }) => {
                if (actor !== owner) return;
                tickMarks(owner, "end");
                for (const c of fight.combatants) liftMark(owner, c);
            },
            actionStart: ({ owner, actor, action, choice }) => {
                if (actor !== owner || action.kind !== "strike") return;
                const target = choice.targets?.[0];
                if (target && markApplies(owner, target, action)) layMark(owner, target);
            },
            actionEnd: ({ owner, actor, choice }) => {
                if (actor !== owner) return;
                const target = choice.targets?.[0];
                if (target) liftMark(owner, target);
            },
            // Pick critical specialization (ruffian): 2 extra damage per weapon die, off-guard target only.
            beforeDamage: ({ fight, owner, actor, target, hit, crit, physical }) => {
                if (actor !== owner || !crit || !physical || !critSpec || weapon.group !== "pick") return;
                if (offGuardTo(fight, owner, target)) hit.amount += 2 * strikingDice;
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                if (actor !== owner || degree < 2 || target.dead) return;
                const offGuard = offGuardTo(fight, owner, target, isRanged(action));
                if (!offGuard) return;
                // Sword critical specialization: off-guard until the start of your next turn.
                if (degree === 3 && critSpec && weapon.group === "sword") {
                    addCondition(target, { slug: "off-guard", source: owner.id, expiry: { of: owner.id, phase: "start", turns: 1 } });
                }
                if (master && !struck.has(target) && isUp(target)) {
                    struck.add(target);
                    const [result] = saveAction(fight, owner, { action: masterStrike, targets: [target] });
                    if (result?.degree === 0 && isUp(target)) {
                        dealDamage(fight, { actor: owner, target, byType: new Map([["untyped", target.hp + target.temp]]) });
                    }
                }
                // Debilitating Strike: enfeebled 1 until the end of your next turn (the −10-foot Speed of Double
                // Debilitation's second pick has nothing to bite on in the one-dimensional model).
                if (debilitating && isUp(target)) {
                    const held = target.conditions.get("enfeebled");
                    if (!held || held.value <= 1) {
                        removeCondition(target, "enfeebled");
                        addCondition(target, { slug: "enfeebled", value: 1, source: owner.id, expiry: untilEndOfNextTurn(owner) });
                    }
                }
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The spec                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "rogue" } = {}) {
    const racket = RACKETS[subclass] ? subclass : meta.defaultSubclass;
    const r = RACKETS[racket];
    const ranks = classData("rogue").ranks;
    const armor = bestArmor(r.armor, attribute(r.attributes.dex, level));
    const c = chassisFor("rogue", {
        level, key: r.key, attributes: r.attributes,
        armor: { category: armor.category, item: armor.item, dexCap: armor.dexCap },
        weapon: { category: "martial" },
        // Ruffian: medium armor at the rank of light armor (trained, expert at 13, master at 19).
        overrides: armor.category === "medium" ? { armor: ranks.light } : {},
    });
    const w = WEAPONS[r.weapon];
    const strikingDice = Number(weaponStrike(c, { ...w, attribute: r.key }).damage.match(/^(\d+)d/)[1]);
    const sneakDice = at({ 1: 1, 5: 2, 11: 3, 17: 4 }, level);
    const strike = weaponStrike(c, {
        ...w,
        attribute: r.key === "str" ? "str" : "dex",
        damageAttribute: r.damageAttribute,
        extra: [{ formula: `${sneakDice}d6`, type: w.type, precision: true, when: "off-guard" }],
    });

    const skills = {
        stealth: skillModifier(c.attr.dex, primarySkill(level), level),
        acrobatics: skillModifier(c.attr.dex, secondarySkill(level), level),
        thievery: skillModifier(c.attr.dex, racket === "thief" ? primarySkill(level) : 1, level),
        deception: skillModifier(c.attr.cha, racket === "scoundrel" ? primarySkill(level) : 1, level),
        intimidation: skillModifier(c.attr.cha, racket === "ruffian" ? secondarySkill(level) : 0, level),
        society: skillModifier(c.attr.int, racket === "mastermind" ? primarySkill(level) : 0, level),
    };
    const actions = [strike];
    if (racket === "scoundrel") actions.push(feintAction(strike, skills.deception));
    if (racket === "mastermind") actions.push(recallKnowledgeAction(strike, skills.society));

    return {
        id: seat, name: "Rogue", side: "party", level,
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        skills,
        saveAdjustments: saveAdjustmentsAt("rogue", level),
        actions,
        plugins: [roguePlugin({ level, racket, weapon: w, strikingDice })],
        policy: {
            // A Strike against a creature the rogue has marked is scored with the mark on, as it will be rolled.
            score: (cand, { fight, actor, state, helpers }) => {
                if (cand.action.kind !== "strike") return undefined;
                const target = cand.targets[0];
                if (!markApplies(actor, target, cand.action)) return undefined;
                return withMark(actor, target, () => helpers.scoreOf(fight, actor, cand, state));
            },
        },
        notes: { racket, armor: armor.name, weapon: w.id, sneakAttack: `${sneakDice}d6`, picks: Object.keys(picks).length ? picks : undefined },
    };
}
