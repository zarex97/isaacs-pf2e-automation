/**
 * Guardian (Battlecry!): a heavy-armored defender who draws enemies with Taunt and takes blows meant for allies with
 * Intercept Attack. pf2e gives the class no subclass, so it has one, "default"; its second axis — shield or
 * two-handed weapon — is the Slot `0` (gear), chosen before the 1st-level feat.
 *
 * Every number is read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) or the Paizo snapshot:
 *
 * - **Chassis** (`classes/guardian.json`, the snapshot): 12 Hit Points, Strength key, heavy armor trained → expert 5
 *   (Unbreakable Expertise) → master 11 → legendary 15; weapons trained → expert 5 → master 13; Fortitude and Will
 *   expert, Reflex trained → expert 7; Battle Hardened (9), Unyielding Resolve (17), Guardian Mastery (19) as save
 *   adjustments; Weapon Specialization at 11 and greater at 17.
 * - **Armor** `equipment/full-plate.json`: +6 AC, Dexterity cap +0, Strength 4, **bulwark** (+3 instead of Dexterity to
 *   Reflex saves against damaging effects — every Reflex save the benchmark asks is one).
 * - **Guardian's Armor** (`class-features/guardians-armor.json`): resistance to physical damage 1 + half the level in
 *   medium or heavy armor; Unyielding Force (20th) makes it 6 + half the level.
 * - **Taunt** (`actions/class/guardian/taunt.json`): one action, concentrate; an enemy within 30 feet that takes a hostile
 *   action including an ally but not the guardian takes −1 circumstance to its attack rolls and DCs for that action and
 *   is off-guard until the start of its next turn; it stays taunted until the start of the guardian's next turn.
 * - **Intercept Attack** (`actions/class/guardian/intercept-attack.json`): a reaction when an ally within 10 feet (15
 *   from the taunted enemy) takes physical damage; Step adjacent and take it instead, through the guardian's own
 *   resistances.
 * - **Guardian's Techniques** (`class-features/guardians-techniques.json`): Ever Ready, a reaction for guardian
 *   reactions on rolling initiative. **Reaction Time** (7th): an extra reaction every turn for guardian reactions,
 *   Shield Block included. **Tough to Kill** (3rd): Diehard (death at dying 5), and the first time a day the guardian
 *   would reach dying 3 or more it stays at dying 2.
 * - **Shield Block** (`class-features/shield-block.json`): Hardness of a sturdy shield by level (`shieldHardness`),
 *   `equipment/steel-shield.json` +2 AC raised.
 *
 * The plugin plays Shield Block itself (rather than the engine's) so the guardian's extra reactions and the feats
 * hanging off a block (Aggressive Block, Quick Vengeance) can see it.
 *
 * Class feats played (`feats/class/guardian/…`): `FEATS` below; the Catalogue's marks say why the rest are not.
 *
 * The Default line (`DEFAULT` below, sources at the end of this header) takes full plate, a steel shield and a
 * longsword (`equipment/longsword.json` d8 slashing, versatile P): Defensive Advance, Shielding Taunt, Proud Nail,
 * Reactive Strike, Group Taunt, Tough Cookie, Paragon's Guard, Keep Up the Good Fight, Clobber, Demolish Defenses,
 * Boundless Reprisals. The gear Slot's alternative is a greatsword (`equipment/greatsword.json` d12, versatile P) with
 * Punishing Shove, Taunting Strike and Weakening Assault in the shield's feats' places.
 *
 * Approximations and gaps:
 * - Enemies choose their targets greedily and do not see Taunt's penalty before acting, so Taunt draws no attack the
 *   greedy plan would not already make; its −1 and off-guard land on whatever they do to an ally.
 * - Intercept Attack moves the guardian next to the ally (one position, the one-dimensional model's adjacency) and
 *   takes the damage after the ally's own resistances were read; damage arrives untyped, so the guardian's resistance
 *   is read as physical.
 * - Hampering Stance's difficult terrain, the Reposition and Disarm riders, Shield Wallop's stupefied and anything
 *   that moves an ally have no seat in the one-dimensional model (Unmodelled, with reasons, in the Catalogue).
 *
 * Sources for the Default line (summarised; their ratings, not their words):
 *   [TAR]   Tarondor's guardian guide, https://docs.google.com/document/d/1ehkmP1JVU8UQ-MZVvdc4T-ghmxo9G7KYk0HVIlKX_80
 *           (full plate, steel shield, Str 4 / Con 3 / Wis 2; weapon-and-shield rated above two-handed; sample build
 *           Defensive Advance, Shielding Taunt, Proud Nail, Tough Cookie, Paragon's Guard, Clobber, Boundless Reprisals.
 *           A Paizo moderator asked for AI-generated material to be removed from it: https://paizo.com/threads/rzs70gyb)
 *   [RB-G]  RPGBOT guardian, https://rpgbot.net/p2/characters/classes/guardian/ — heaviest armor, shields favoured
 *   [RB-GF] RPGBOT guardian feats, https://rpgbot.net/p2/characters/classes/guardian/guardian-feats/ — dissent:
 *           Defensive Advance outclassed by Shielding Taunt, Reactive Strike at 6th rated highly (Tarondor
 *           rates it low and takes Hampering Stance into Lock Down, which the model cannot play), Demolish Defenses and
 *           Quick Vengeance rated unreliable, Improved Reflexive Shield at 16th
 *   [RD-G]  r/Pathfinder2e, https://www.reddit.com/r/Pathfinder2e/comments/1qn94jo/two_handed_guardian/ — the
 *           two-hander leans on Taunting Strike and Proud Nail
 *   [AoN]   https://2e.aonprd.com/Classes.aspx?ID=67
 */
import { at, runes, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, has, removeCondition, valueOf } from "../rules/conditions.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../rules/degree.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { applyEffects, areaTargets, dealDamage, offerReactiveStrikes, saveAction, strike, stride, traitsOf } from "../engine/actions.mjs";
import { saveEV, strikeOutlook } from "../engine/ev.mjs";
import { addObstacle, moveToward, removeObstacles } from "../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, withinReach } from "../engine/state.mjs";
import { effectValue, pressureOn, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { checkOddsOf, chassisFor, classData, classFeatureSlugs, coverageOf, featureLevel, primarySkill, rollCheck, saveAdjustmentsAt, shieldHardness, skillModifier } from "./paizo.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";

import { extraActions, extraPlugins, wire } from "./guardian/extras.mjs";

const CLS = "guardian";

/**
 * The Default line, by class feat level; `0` is the gear Slot. The shield line follows Tarondor's sample build and
 * ratings [TAR] where it is playable here, RPGBOT [RB-GF] where his pick is not (Lock Down, Perfect Protection); the
 * two-hander swaps the shield's feats for the Strike-and-Taunt ones the guides give it [RD-G][TAR].
 */
const DEFAULT = {
    0: "shield",
    1: "defensive-advance",
    2: "shielding-taunt",
    4: "proud-nail",
    6: "reactive-strike",
    8: "group-taunt",
    10: "tough-cookie",
    12: "paragons-guard",
    14: "keep-up-the-good-fight",
    16: "clobber",
    18: "demolish-defenses",
    20: "boundless-reprisals",
};
const TWO_HANDER = { ...DEFAULT, 0: "two-hander", 1: "punishing-shove", 2: "taunting-strike", 12: "weakening-assault" };

/** Every class feat the code plays, by the level it can first be taken. */
const FEATS = {
    1: ["long-distance-taunt", "bodyguard", "defensive-advance", "shoulder-check", "punishing-shove", "reactive-shield", "shield-warfare"],
    2: ["taunting-strike", "shielding-taunt", "covering-stance", "hampering-stance", "raise-haft", "aggressive-block", "shield-your-eyes"],
    4: ["proud-nail", "armored-courage", "energy-interceptor", "area-armor", "flying-tackle", "not-so-fast", "shielded-attrition"],
    6: ["reactive-strike", "ring-their-bell", "stomp-ground", "retaliating-rescue", "reflexive-shield", "guarded-advance", "disarming-intercept", "lock-down"],
    8: ["group-taunt", "juggernaut-charge", "mighty-bulwark", "shield-from-arrows", "shield-wallop", "repositioning-block"],
    10: ["tough-cookie", "momentum-strike", "belly-flop", "get-behind-me", "sure-footed"],
    12: ["armored-counterattack", "armor-break", "weakening-assault", "paragons-guard", "devastating-shield-wallop", "right-where-you-want-them", "scattering-charge"],
    14: ["keep-up-the-good-fight", "bloody-denial", "opening-stance", "blanket-defense"],
    16: ["clang", "clobber", "improved-reflexive-shield", "never"],
    18: ["demolish-defenses", "quick-vengeance", "shield-from-spells", "perfect-protection"],
    20: ["unyielding-force", "boundless-reprisals", "great-shield-mastery"],
};

/** A feat only with another, or only with a shield. */
const NEEDS = {
    "not-so-fast": (f) => f.has("hampering-stance"),
    "lock-down": (f) => f.has("hampering-stance"),
    "improved-reflexive-shield": (f) => f.has("reflexive-shield"),
    "reactive-shield": (f, shield) => shield,
    "shield-warfare": (f, shield) => shield,
    "shield-your-eyes": (f, shield) => shield,
    "shielded-attrition": (f, shield) => shield,
    "repositioning-block": (f, shield) => shield,
    "blanket-defense": (f, shield) => shield,
};

const slots = { 0: ["shield", "two-hander"] };
for (const [level, list] of Object.entries(FEATS)) {
    const def = DEFAULT[level];
    slots[level] = [def, ...list.filter((s) => s !== def)];
}

const inert = (reason) => ({ status: "inert", reason });
const unmodelled = (reason) => ({ status: "unmodelled", reason });

export const meta = {
    id: CLS,
    name: "Guardian",
    catalogue: { class: CLS },
    subclasses: ["default"],
    defaultSubclass: "default",
    slots,
    handles: [
        ...Object.values(FEATS).flat(),
        // Class features the chassis and the plugin play.
        "taunt", "guardians-techniques", "shield-block", "guardians-armor", "tough-to-kill", "unbreakable-expertise",
        "weapon-expertise", "reaction-time", "reflex-expertise", "guardian-expertise", "unbreakable-mastery",
        "weapon-specialization", "weapon-mastery", "unbreakable-legend", "greater-weapon-specialization", "guardian-mastery",
    ],
    partial: {
        taunt: "enemies choose targets without seeing the penalty, so Taunt draws no attack",
        "guardians-techniques": "Intercept Attack reads the ally's own resistances before the guardian's",
        "retaliating-rescue": "the ally is not pushed; the +2 applies whenever an ally is in the target's reach",
        "juggernaut-charge": "the second Stride and the drag are not played",
        "momentum-strike": "the forced movement is not played, only the collision damage when another foe stands next to the target",
        "shield-warfare": "the larger die plays on Shield Wallop's bash, the one the guardian makes",
        "not-so-fast": "a critical hit stops the movement; the 10 or 5 feet of Speed lost on a lesser one are not played",
        "lock-down": "read as immobilized: the moves left to it within reach are not played",
        "belly-flop": "the Escape is not played: the pin ends as the guardian stands or moves",
        "repositioning-block": "the creature is moved to a square where an ally flanks it, when there is one",
        "shield-your-eyes": "the bonus to saves; a critical failure made a failure is not played",
        "never": "the new save is rolled as the turn begins and, passed, ends the confusion",
        "blanket-defense": "Take Cover behind the shield is not played",
        "improved-reflexive-shield": "an ally caught before the guardian in the same area has already taken its damage",
        "armor-break": "the broken armor's AC penalty lasts the fight; it is repaired at the rest",
    },
    marks: {
        "larger-than-life-guardian": inert("the engine lets a maneuver through whatever the two sizes are, so there is no limit to lift"),
        "phalanx-formation": inert("cover from allies is not modelled, so there is none to remove"),
        "shield-salvation": inert("shields never break in the engine"),
        "disarming-flair": unmodelled("Disarm is not modelled"),
        "battle-hardened": { status: "modelled" },
        "unyielding-resolve": { status: "modelled" },
    },
};

/* ------------------------------------------------------------------------------------------------ */
/*  Gear                                                                                             */
/* ------------------------------------------------------------------------------------------------ */

// equipment/full-plate.json: +6 AC, Dexterity cap +0, bulwark.
const FULL_PLATE = { name: "full plate", category: "heavy", item: 6, dexCap: 0, bulwark: 3 };
const WEAPONS = {
    // equipment/longsword.json: martial, 1d8 slashing, versatile P; sword group.
    shield: { id: "longsword", die: "d8", type: "slashing", traits: ["versatile-p"], group: "sword" },
    // equipment/greatsword.json: martial, 1d12 slashing, versatile P, two-handed.
    "two-hander": { id: "greatsword", die: "d12", type: "slashing", traits: ["versatile-p"], group: "sword" },
};
// The fist (pf2e's basic unarmed attack): 1d4 bludgeoning, agile, finesse, nonlethal — Shoulder Check, Ring Their Bell.
const FIST = { id: "fist", die: "d4", type: "bludgeoning", traits: ["agile", "finesse", "nonlethal", "unarmed"] };

/** A Strike with `n` more weapon dice (Proud Nail, Clobber). */
function withDice(action, n, extra = {}) {
    const m = action.damage.match(/^(\d+)(d\d+)(.*)$/);
    return { ...action, ...extra, damage: `${Number(m[1]) + n}${m[2]}${m[3]}` };
}

/* ------------------------------------------------------------------------------------------------ */
/*  State                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

function stateOf(owner) {
    return (owner.memory.guardian ??= fresh());
}

function fresh() {
    return { taunted: new Set(), pinned: null, blanket: false, attrited: null, extra: 0, boundless: 0, flourished: false, stance: null, quickened: 0, armorBroken: false, keepUpReady: false };
}

/** Spend a reaction usable for guardian reactions: the class's extra ones first, then the ordinary one. */
function guardianReaction(owner, { peek = false } = {}) {
    const m = stateOf(owner);
    if (m.boundless > 0) return peek || (m.boundless -= 1, true);
    if (m.extra > 0) return peek || (m.extra -= 1, true);
    if (!owner.reactionUsed) return peek || (owner.reactionUsed = true, true);
    return false;
}

const isTaunted = (owner, c) => stateOf(owner).taunted.has(c.id);

/** Off-guard because it ignored the taunt (Proud Nail, Ring Their Bell's requirement). */
function ignoredTaunt(owner, c) {
    const og = c.conditions.get("off-guard");
    return !!og && og.source === owner.id && og.feature === "Taunt";
}

/* ------------------------------------------------------------------------------------------------ */
/*  Taunt                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/** What it is worth to taunt `enemy`: the −1 and the off-guard on whatever it does to an ally, roughly. */
function tauntValue(fight, owner, enemy, cfg) {
    if (!enemy || isTaunted(owner, enemy)) return 0;
    const allies = alliesOf(fight, owner).filter(isUp);
    const pAlly = allies.length > 1 ? (allies.length - 1) / allies.length : 0;
    const penalty = (cfg.bodyguard ? 0.075 : 0.05) * 2 * threatPerAction(fight, enemy);
    const offGuard = effectValue(fight, owner, enemy, { type: "condition", slug: "off-guard", duration: { turns: 1 } });
    // The taunt-dependent strikes (Proud Nail, Ring Their Bell, Weakening Assault) are worth a little more again.
    return pAlly * (penalty + offGuard) * (cfg.followUps ? 1.3 : 1);
}

function taunt(owner, enemies, cfg) {
    const m = stateOf(owner);
    if (m.taunted.size + enemies.length > cfg.tauntMax) m.taunted.clear();
    for (const e of enemies) m.taunted.add(e.id);
}

function tauntAction(cfg) {
    return {
        id: "taunt", kind: "custom", cost: 1, traits: ["concentrate", "guardian", "auditory", "visual"], feature: "Taunt",
        candidates: (fight, actor) => {
            const near = foesOf(fight, actor).filter((f) => distance(actor, f) <= cfg.tauntRange && !isTaunted(actor, f));
            if (!near.length) return [];
            if (cfg.tauntMax > 1) return [{ targets: near.sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a)).slice(0, cfg.tauntMax) }];
            return near.map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand) => cand.targets.reduce((s, t) => s + tauntValue(fight, actor, t, cfg), 0),
        run: (fight, actor, choice) => taunt(actor, choice.targets, cfg),
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Feat actions                                                                                     */
/* ------------------------------------------------------------------------------------------------ */

/** A melee Strike action that the policy may take now (one flourish a turn). */
function allowedNow(actor, action) {
    const m = stateOf(actor);
    if (traitsOf(action).has("flourish") && m.flourished) return false;
    return true;
}

function inReach(actor, s, f) {
    return withinReach(actor, f, s.reach ?? 5);
}

/** A custom action that makes one Strike with `variant(target)` and then does `after`. */
function strikeAction({ id, feature, cost = 1, traits = [], weapon, variant = () => weapon, when = () => true, bonus = () => 0, after = null, attacksCounted }) {
    return {
        id, feature, kind: "custom", cost, traits: ["attack", ...traits], attacksCounted,
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => inReach(actor, weapon, f) && when(fight, actor, f)).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: variant(cand.targets[0], actor), targets: cand.targets }, state) + bonus(fight, actor, cand.targets[0], state),
        run: (fight, actor, choice) => {
            const target = choice.targets[0];
            const result = strike(fight, actor, { action: { ...variant(target, actor), feature }, targets: [target] });
            if (after) after(fight, actor, target, result?.degree ?? -1);
        },
    };
}

function buildActions(cfg, main) {
    const out = [tauntAction(cfg)];
    const took = (slug) => cfg.feats.has(slug);
    const tauntBonus = (fight, actor, t) => tauntValue(fight, actor, t, cfg);
    const save = (o) => ({ kind: "save", dc: "class", ...o });

    if (took("taunting-strike")) {
        out.push(strikeAction({
            id: "taunting-strike", feature: "Taunting Strike", traits: ["flourish", "guardian"], weapon: main, bonus: tauntBonus,
            after: (fight, actor, t) => isUp(t) && taunt(actor, [t], cfg),
        }));
    }
    if (took("shielding-taunt") && cfg.shield) {
        out.push({
            id: "shielding-taunt", kind: "custom", cost: 1, traits: ["flourish", "guardian"], feature: "Shielding Taunt",
            candidates: (fight, actor) => (actor.effects.some((e) => e.shieldRaised) ? [] : foesOf(fight, actor).filter((f) => distance(actor, f) <= cfg.tauntRange).map((f) => ({ targets: [f] }))),
            score: (fight, actor, cand) => shieldWorth(fight, actor, cfg) + tauntValue(fight, actor, cand.targets[0], cfg),
            run: (fight, actor, choice) => {
                raiseShield(actor, cfg);
                taunt(actor, choice.targets, cfg);
            },
        });
    }
    if (took("proud-nail")) {
        const dice = cfg.level >= 18 ? 3 : cfg.level >= 10 ? 2 : 1;
        out.push(strikeAction({
            id: "proud-nail", feature: "Proud Nail", traits: ["flourish", "guardian"], weapon: main,
            // "If this Strike hits, you deal an extra die (two at 10th, three at 18th) of weapon damage."
            variant: () => withDice(main, dice), when: (fight, actor, f) => ignoredTaunt(actor, f),
        }));
    }
    if (took("shoulder-check")) {
        out.push(strikeAction({
            id: "shoulder-check", feature: "Shoulder Check", weapon: cfg.fist,
            after: (fight, actor, t, degree) => {
                if (!isUp(t)) return;
                if (degree === CRITICAL_SUCCESS) addCondition(t, { slug: "off-guard", source: actor.id, feature: "Shoulder Check", expiry: { of: actor.id, phase: "end", turns: 2 } });
                else if (degree === SUCCESS) addCondition(t, { slug: "off-guard", source: actor.id, feature: "Shoulder Check", expiry: { of: actor.id, phase: "end", turns: 1 } });
                else if (degree === 0) addCondition(actor, { slug: "off-guard", source: t.id, expiry: { of: actor.id, phase: "end", turns: 2 } });
            },
        }));
    }
    if (took("defensive-advance") && cfg.shield) out.push(advanceAction({ id: "defensive-advance", feature: "Defensive Advance", cost: 2, traits: ["flourish", "guardian"], main, cfg, raise: true }));
    if (took("juggernaut-charge")) out.push(advanceAction({ id: "juggernaut-charge", feature: "Juggernaut Charge", cost: 2, traits: ["flourish", "guardian"], main, cfg }));
    if (took("retaliating-rescue")) out.push(advanceAction({ id: "retaliating-rescue", feature: "Retaliating Rescue", cost: 2, traits: ["guardian"], main, cfg, rescue: true }));
    cfg.shoveAction = maneuvers(cfg)[0];
    if (took("punishing-shove") || took("flying-tackle") || took("right-where-you-want-them")) out.push(...maneuvers(cfg));
    if (took("covering-stance")) out.push(stanceAction("covering-stance", "Covering Stance", cfg));
    // hampering-stance.json (2nd, stance): the squares around the guardian are difficult terrain for the foes (the obstacle is set down as the stance is taken and at each turn).
    if (took("hampering-stance")) out.push({ ...stanceAction("hampering-stance", "Hampering Stance", cfg), run: (fight, actor) => { enterStance(actor, "hampering-stance", cfg); hamper(fight, actor); } });
    // shield-wallop.json (8th, 1 action): a shield bash; a hit that deals damage leaves the target stupefied 1 (2 on a critical hit) until the start of the guardian's next turn;
    // devastating-shield-wallop.json (12th): then a Fortitude save: off-guard on a success, prone on a failure, prone and stunned 1 on a critical failure.
    if (took("shield-wallop") && cfg.shield) {
        const bash = { ...main, id: "shield-wallop", feature: "shield-wallop", damage: main.damage.replace(/d\d+/, took("shield-warfare") ? "d6" : "d4"), type: "bludgeoning", traits: [] };
        const devastating = { id: "devastating-shield-wallop", kind: "save", dc: "class", save: "fortitude", feature: "devastating-shield-wallop", effects: {
            success: [{ type: "condition", slug: "off-guard", duration: { turns: 1, phase: "end", of: "actor" } }],
            failure: [{ type: "condition", slug: "prone" }],
            criticalFailure: [{ type: "condition", slug: "prone" }, { type: "condition", slug: "stunned", value: 1 }],
        } };
        out.push({
            id: "shield-wallop", kind: "custom", cost: 1, traits: ["attack", "guardian"], feature: "shield-wallop",
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 5).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: bash, targets: cand.targets }, state) + 0.5 * effectValue(fight, actor, cand.targets[0], { type: "condition", slug: "stupefied", value: 1, duration: { turns: 1 } })
                + (took("devastating-shield-wallop") ? 0.5 * saveEV(fight, actor, devastating, cand.targets[0]).ev + 0.6 * effectValue(fight, actor, cand.targets[0], { type: "condition", slug: "prone" }) : 0),
            run: (fight, actor, choice) => {
                const target = choice.targets[0];
                const r = strike(fight, actor, { action: bash, targets: [target] });
                if (r?.degree >= SUCCESS && isUp(target)) {
                    addCondition(target, { slug: "stupefied", value: r.degree === CRITICAL_SUCCESS ? 2 : 1, source: actor.id, feature: "shield-wallop", expiry: { of: actor.id, phase: "start", turns: 1 } });
                    if (took("devastating-shield-wallop")) saveAction(fight, actor, { action: devastating, targets: [target] });
                }
            },
        });
    }
    if (took("paragons-guard") && cfg.shield) out.push(stanceAction("paragons-guard", "Paragon's Guard", cfg));
    if (took("raise-haft") && !cfg.shield) {
        // Raise Haft: a two-handed weapon gains parry — one action, +1 circumstance AC until the start of the next turn.
        out.push({
            id: "parry", kind: "buff", self: true, cost: 1, traits: ["guardian"], feature: "Raise Haft",
            effect: { slug: "parry", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], duration: { turns: 1, phase: "start" } },
        });
    }
    if (took("armored-courage")) {
        // Once per hour — once in the benchmark's day of three fights and ten-minute rests.
        out.push({
            id: "armored-courage", kind: "custom", cost: 1, traits: ["guardian"], feature: "Armored Courage", frequency: { per: "day", max: 1 },
            candidates: (fight, actor) => (actor.temp < cfg.level ? [{ targets: [] }] : []),
            score: (fight, actor) => (actor.hp < 0.7 * actor.maxHp ? cfg.level - actor.temp + 2 * valueOf(actor, "frightened") : 0),
            run: (fight, actor) => {
                actor.temp = Math.max(actor.temp, cfg.level);
                const f = actor.conditions.get("frightened");
                if (f) (f.value <= 1 ? removeCondition(actor, "frightened") : (f.value -= 1));
            },
        });
    }
    if (took("ring-their-bell")) {
        const bell = save({ id: "ring-their-bell-save", feature: "Ring Their Bell", save: "fortitude", incapacitation: true, rank: Math.ceil(cfg.level / 2),
            effects: { success: [{ type: "condition", slug: "stunned", value: 1 }], failure: [{ type: "condition", slug: "stunned", value: 2 }], criticalFailure: [{ type: "condition", slug: "stunned", value: 3 }] } });
        out.push(strikeAction({
            id: "ring-their-bell", feature: "Ring Their Bell", traits: ["flourish", "guardian", "incapacitation"], weapon: cfg.fist,
            when: (fight, actor, f) => ignoredTaunt(actor, f),
            bonus: (fight, actor, t, state) => {
                const { p } = strikeOutlook(fight, actor, cfg.fist, t, { attacksMade: state.attacksMade });
                return (p[2] + p[3]) * 1.2 * threatPerAction(fight, t);
            },
            after: (fight, actor, t, degree) => degree >= SUCCESS && isUp(t) && saveAction(fight, actor, { action: bell, targets: [t] }),
        }));
    }
    if (took("stomp-ground")) {
        out.push(save({
            id: "stomp-ground", feature: "Stomp Ground", cost: 2, save: "reflex", traits: ["guardian"], area: { type: "emanation", size: 5 }, damage: null,
            effects: {
                success: [{ type: "condition", slug: "off-guard", duration: { turns: 1, phase: "end", of: "actor" } }],
                failure: [{ type: "condition", slug: "prone" }],
                criticalFailure: [{ type: "condition", slug: "prone" }, { type: "damage", formula: "1d6", damageType: "bludgeoning" }],
            },
        }));
    }
    if (took("guarded-advance") && cfg.shield) {
        out.push({
            id: "guarded-advance", kind: "custom", cost: 1, traits: ["guardian"], feature: "Guarded Advance",
            candidates: (fight, actor) => {
                if (actor.effects.some((e) => e.shieldRaised)) return [];
                const near = foesOf(fight, actor).sort((a, b) => distance(actor, a) - distance(actor, b))[0];
                return near && !withinReach(actor, near, main.reach ?? 5) && distance(actor, near) <= (main.reach ?? 5) + 10 ? [{ targets: [near] }] : [];
            },
            score: (fight, actor) => shieldWorth(fight, actor, cfg) + 0.8 * threatPerAction(fight, actor),
            run: (fight, actor, choice) => {
                raiseShield(actor, cfg);
                const t = choice.targets[0];
                moveToward(fight, actor, t, 10, main.reach ?? 5);
            },
        });
    }
    if (took("tough-cookie")) {
        out.push({
            id: "tough-cookie", kind: "custom", cost: 2, traits: ["guardian"], feature: "Tough Cookie", frequency: { per: "day", max: 1 },
            candidates: (fight, actor) => (actor.hp <= actor.maxHp / 2 ? [{ targets: [] }] : []),
            score: (fight, actor) => Math.max(0, Math.floor(actor.maxHp / 2) - actor.temp),
            run: (fight, actor) => { actor.temp = Math.max(actor.temp, Math.floor(actor.maxHp / 2)); },
        });
    }
    if (took("momentum-strike")) {
        out.push(strikeAction({
            id: "momentum-strike", feature: "Momentum Strike", cost: 2, traits: ["flourish", "guardian"], weapon: main,
            bonus: (fight, actor, t, state) => {
                const other = foesOf(fight, actor).some((f) => f !== t && distance(f, t) <= 5);
                const { p } = strikeOutlook(fight, actor, main, t, { attacksMade: state.attacksMade });
                return other ? (p[2] + p[3]) * 2 * cfg.str : 0;
            },
            after: (fight, actor, t, degree) => {
                if (degree < SUCCESS) return;
                const other = foesOf(fight, actor).find((f) => f !== t && distance(f, t) <= 5);
                if (other) dealDamage(fight, { actor, target: other, byType: new Map([["bludgeoning", 2 * cfg.str]]), feature: "Momentum Strike" });
            },
        }));
    }
    if (took("armor-break")) {
        const blast = save({
            id: "armor-break", feature: "Armor Break", save: "reflex", basic: true,
            damage: `${11 + Math.max(0, cfg.level - 14)}d6`, type: "piercing", area: { type: "emanation", size: 10 },
            effects: { failure: [{ type: "push", feet: 5 }], criticalFailure: [{ type: "push", feet: 10 }] },
        });
        out.push({
            id: "armor-break", kind: "custom", cost: 2, traits: ["guardian"], feature: "Armor Break", frequency: { per: "encounter", max: 1 }, needs: "half-hp",
            candidates: (fight, actor) => {
                const caught = areaTargets(fight, actor, blast, null);
                return caught.length ? [{ targets: caught }] : [];
            },
            score: (fight, actor, cand) => cand.targets.reduce((s, t) => s + saveEV(fight, actor, blast, t).ev, 0) - 3,
            run: (fight, actor, choice) => {
                saveAction(fight, actor, { action: blast, targets: choice.targets });
                // The armor is broken (heavy: −3 to its AC) until it is repaired at the rest.
                addEffect(actor, { slug: "armor-broken", feature: "Armor Break", modifiers: [{ domains: ["ac"], value: -3, type: "untyped" }] }, actor.id);
            },
        });
    }
    if (took("weakening-assault")) out.push(weakeningAssault(cfg, main));
    if (took("bloody-denial")) {
        const denial = save({ id: "bloody-denial-save", feature: "Bloody Denial", save: "fortitude",
            effects: { success: [{ type: "effect", effect: { slug: "no-reactions" } }], failure: [{ type: "effect", effect: { slug: "no-reactions" } }], criticalFailure: [{ type: "effect", effect: { slug: "no-reactions" } }, { type: "condition", slug: "stunned", value: 1 }] } });
        out.push(strikeAction({
            id: "bloody-denial", feature: "Bloody Denial", cost: 2, traits: ["flourish", "guardian"], weapon: main,
            bonus: (fight, actor, t, state) => {
                const { p } = strikeOutlook(fight, actor, main, t, { attacksMade: state.attacksMade });
                return (p[2] + p[3]) * 0.4 * threatPerAction(fight, t);
            },
            after: (fight, actor, t, degree) => {
                if (degree < SUCCESS || !isUp(t)) return;
                // A critical hit makes the save's outcome one degree worse.
                const [r] = saveAction(fight, actor, { action: degree === CRITICAL_SUCCESS ? worse(denial) : denial, targets: [t] });
                if (r && r.degree <= SUCCESS) t.reactionUsed = true; // its reaction is spent until its own turn begins
            },
        }));
    }
    if (took("clobber")) {
        out.push(strikeAction({
            id: "clobber", feature: "Clobber", cost: 2, traits: ["guardian"], weapon: main, attacksCounted: 2,
            variant: () => ({ ...withDice(main, 1), attacksCounted: 2 }),
            bonus: (fight, actor, t, state) => {
                const { p } = strikeOutlook(fight, actor, main, t, { attacksMade: state.attacksMade });
                return (p[2] + p[3]) * effectValue(fight, actor, t, { type: "condition", slug: "prone" });
            },
            after: (fight, actor, t, degree) => {
                if (degree < SUCCESS || !isUp(t)) return;
                applyEffects(fight, actor, t, [{ type: "push", feet: degree === CRITICAL_SUCCESS ? 10 : 5 }, { type: "condition", slug: "prone" }], "Clobber");
            },
        }));
    }
    if (took("demolish-defenses")) {
        const demolish = save({ id: "demolish-defenses-save", feature: "Demolish Defenses", save: "fortitude",
            effects: {
                success: [{ type: "condition", slug: "off-guard", duration: { turns: 2, phase: "end", of: "actor" } }],
                failure: [{ type: "condition", slug: "clumsy", value: 2, duration: { turns: 2, phase: "end", of: "actor" } }, { type: "condition", slug: "off-guard", duration: { turns: 3, phase: "end", of: "actor" } }],
                criticalFailure: [{ type: "condition", slug: "clumsy", value: 3, duration: { turns: 2, phase: "end", of: "actor" } }, { type: "condition", slug: "off-guard", duration: { turns: 3, phase: "end", of: "actor" } }],
            } });
        out.push(strikeAction({
            id: "demolish-defenses", feature: "Demolish Defenses", cost: 2, traits: ["guardian"], weapon: main, attacksCounted: 2,
            variant: (t, actor) => ({ ...withDice(main, t && isTaunted(actor, t) ? 2 : 1), attacksCounted: 2 }),
            bonus: (fight, actor, t, state) => {
                const { p } = strikeOutlook(fight, actor, main, t, { attacksMade: state.attacksMade });
                return (p[2] + p[3]) * effectValue(fight, actor, t, { type: "condition", slug: "clumsy", value: 2, duration: { turns: 2 } });
            },
            after: (fight, actor, t, degree) => degree >= SUCCESS && isUp(t) && saveAction(fight, actor, { action: demolish, targets: [t] }),
        }));
    }
    return out;
}

/** A save one degree worse for its target (a critical hit's Bloody Denial). */
function worse(action) {
    const shift = { criticalSuccess: "success", success: "failure", failure: "criticalFailure", criticalFailure: "criticalFailure" };
    const effects = {};
    for (const [from, to] of Object.entries(shift)) effects[from] = action.effects?.[to] ?? [];
    return { ...action, effects };
}

/** Stride, then a melee Strike (Defensive Advance raises the shield first; Retaliating Rescue's +2). */
function advanceAction({ id, feature, cost, traits, main, cfg, raise = false, rescue = false }) {
    return {
        id, kind: "custom", cost, traits: ["attack", ...traits], feature,
        candidates: (fight, actor) => {
            if (has(actor, "immobilized") || has(actor, "grabbed")) return [];
            const reach = main.reach ?? 5;
            return foesOf(fight, actor).filter((f) => !withinReach(actor, f, reach) && distance(actor, f) <= (actor.spec.speed ?? 25) + reach).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: main, targets: cand.targets }, state) + (raise ? shieldWorth(fight, actor, cfg) : 0) + 2,
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            if (raise) raiseShield(actor, cfg);
            stride(fight, actor, t, main.reach ?? 5);
            if (!isUp(actor) || !isUp(t) || !withinReach(actor, t, main.reach ?? 5)) return;
            const ally = rescue && alliesOf(fight, actor, false).some((a) => isUp(a) && distance(a, t) <= 5);
            strike(fight, actor, { action: { ...main, feature, attack: main.attack + (ally ? 2 : 0) }, targets: [t] });
        },
    };
}

/** Shove (Punishing Shove's damage) and Flying Tackle's Trip. */
function maneuvers(cfg) {
    const out = [];
    const athletics = cfg.athletics;
    // right-where-you-want-them.json (12th): 10 feet on a success, 15 on a critical one.
    const wide = cfg.feats.has("right-where-you-want-them") ? 5 : 0;
    const punish = cfg.feats.has("punishing-shove") ? cfg.str + [0, 0, 2, 6, 12][cfg.athleticsRank] : 0;
    out.push({
        id: "shove", kind: "check", skill: "athletics", against: "fortitude", reach: 5, traits: ["attack"], feature: cfg.feats.has("punishing-shove") ? "Punishing Shove" : "Shove",
        effects: {
            criticalSuccess: [{ type: "push", feet: 10 + wide }, ...(punish ? [{ type: "damage", formula: String(2 * punish), damageType: "bludgeoning" }] : [])],
            success: [{ type: "push", feet: 5 + wide }, ...(punish ? [{ type: "damage", formula: String(punish), damageType: "bludgeoning" }] : [])],
            criticalFailure: [{ type: "condition", slug: "prone", self: true }],
        },
    });
    if (cfg.feats.has("flying-tackle")) {
        out.push({
            id: "flying-tackle", kind: "custom", cost: 2, traits: ["attack", "flourish", "guardian"], feature: "Flying Tackle",
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= (actor.spec.speed ?? 25) + 10 && !has(f, "prone")).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => {
                const t = cand.targets[0];
                const p = checkOddsOf(actor, { base: athletics, domains: DOMAINS.skill("athletics"), target: t, dcBase: 10 + t.spec.saves.reflex, dcDomains: DOMAINS.saveDC("reflex"), extra: state.attacksMade ? -5 : 0 });
                return (p[2] + p[3]) * effectValue(fight, actor, t, { type: "condition", slug: "prone" });
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                stride(fight, actor, t, 5);
                moveToward(fight, actor, t, 10, 5);
                if (!isUp(actor) || !isUp(t) || distance(actor, t) > 5) return;
                const r = rollCheck(fight, actor, { base: athletics, domains: DOMAINS.skill("athletics"), target: t, dcBase: 10 + t.spec.saves.reflex, dcDomains: DOMAINS.saveDC("reflex"),
                    rollExtra: actor.attacksMade ? [{ slug: "map", value: actor.attacksMade >= 2 ? -10 : -5, type: "untyped", source: null, domains: [] }] : [] });
                actor.attacksMade += 1;
                // "If you succeed at the Athletics check to Trip, you get a critical success instead."
                if (r.degree >= SUCCESS) applyEffects(fight, actor, t, [{ type: "condition", slug: "prone" }, { type: "damage", formula: "1d6", damageType: "bludgeoning" }], "Flying Tackle");
                else if (r.degree === 0) addCondition(actor, { slug: "prone" });
            },
        });
    }
    return out;
}

function stanceAction(id, feature, cfg) {
    return {
        id, kind: "custom", cost: 1, traits: ["guardian", "stance"], feature,
        candidates: (fight, actor) => (stateOf(actor).stance === id ? [] : [{ targets: [] }]),
        score: (fight, actor) => (stateOf(actor).stance ? 0 : 1.5 * Math.max(1, threatPerAction(fight, actor))),
        run: (fight, actor) => enterStance(actor, id, cfg),
    };
}

/** Hampering Stance's difficult ground: the ring of squares round the guardian, set down again where it stands now. */
function hamper(fight, actor) {
    removeObstacles(fight, actor.id, "hampering-stance");
    const squares = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) squares.push({ x: actor.position.x + i * 5, y: actor.position.y + j * 5 });
    addObstacle(fight, { id: "hampering-stance", owner: actor.id, kind: "difficult", squares });
}

const m_isHampering = (owner) => stateOf(owner).stance === "hampering-stance";

function enterStance(actor, id, cfg) {
    stateOf(actor).stance = id;
    if (id === "paragons-guard") raiseShield(actor, cfg, { lasting: true });
}

/** Weakening Assault: Strike a taunted enemy twice; one hit enfeebles 1, two enfeeble 3, until the next turn starts. */
function weakeningAssault(cfg, main) {
    return {
        id: "weakening-assault", kind: "custom", cost: 2, traits: ["attack", "guardian"], feature: "Weakening Assault",
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => isTaunted(actor, f) && inReach(actor, main, f)).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const a = scoreOf(fight, actor, { action: main, targets: [t] }, state);
            const b = scoreOf(fight, actor, { action: main, targets: [t] }, { ...state, attacksMade: state.attacksMade + 1 });
            return a + b + 0.5 * effectValue(fight, actor, t, { type: "condition", slug: "enfeebled", value: 1 });
        },
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            let hits = 0;
            for (let i = 0; i < 2 && isUp(t) && isUp(actor); i++) if ((strike(fight, actor, { action: { ...main, feature: "Weakening Assault" }, targets: [t] })?.degree ?? 0) >= SUCCESS) hits++;
            if (hits && isUp(t)) addCondition(t, { slug: "enfeebled", value: hits === 2 ? 3 : 1, source: actor.id, feature: "Weakening Assault", expiry: { of: actor.id, phase: "start", turns: 1 } });
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The shield                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function raiseShield(actor, cfg, { lasting = false } = {}) {
    const expiry = lasting ? null : { of: actor.id, phase: "start", turns: 1 };
    addEffect(actor, { slug: "raise-shield", shieldRaised: true, feature: "Raise a Shield", modifiers: [{ domains: ["ac"], value: cfg.shieldAC, type: "circumstance" }], expiry }, actor.id);
    if (cfg.feats.has("reflexive-shield")) addEffect(actor, { slug: "reflexive-shield", feature: "Reflexive Shield", modifiers: [{ domains: ["reflex"], value: 2, type: "circumstance" }], expiry: expiry && { ...expiry } }, actor.id);
}

/** A raised shield's worth for a turn: the AC the policy already counts, plus the guardian's own Shield Block. */
function shieldWorth(fight, actor, cfg) {
    const share = 1 / Math.max(1, alliesOf(fight, actor).filter(isUp).length);
    let total = 0;
    for (const f of foesOf(fight, actor)) {
        const s = f.spec.actions.find((a) => a.kind === "strike");
        if (!s) continue;
        const before = strikeOutlook(fight, f, s, actor, { attacksMade: 0 });
        const after = strikeOutlook(fight, f, s, actor, { attacksMade: 0, extraAC: cfg.shieldAC });
        const ev = (o) => o.p.reduce((sum, pd, deg) => sum + pd * o.damage[deg], 0);
        total += 2 * share * (ev(before) - ev(after)) + share * (after.p[2] + after.p[3]) * cfg.hardness;
    }
    return total;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

/** What guardian/extras.mjs takes from here. */
const KIT = { stateOf, raiseShield, shieldWorth, guardianReaction, isHampering: m_isHampering };

function guardianPlugin(cfg, main) {
    const took = (slug) => cfg.feats.has(slug);
    const hostileToParty = (owner, choice) => (choice?.targets ?? []).filter((t) => t && t.side === owner.side);
    const reactionStrike = (fight, owner, target, feature) => {
        if (!isUp(owner) || !isUp(target) || !withinReach(owner, target, main.reach ?? 5)) return null;
        return strike(fight, owner, { action: { ...main, feature }, targets: [target] }, { attacksMade: 0, reaction: true });
    };
    return {
        id: "guardian",
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.guardian = fresh();
                const m = stateOf(owner);
                // Ever Ready: a reaction for guardian reactions on rolling initiative (Reaction Time's extra one too).
                owner.reactionUsed = false;
                m.extra = 1 + (cfg.level >= cfg.reactionTime ? 1 : 0);
                // Tough to Kill: Diehard — death at dying 5 — read by the engine as doomed −1.
                if (cfg.level >= cfg.toughToKill) owner.conditions.set("doomed", { slug: "doomed", value: Math.min(-1, valueOf(owner, "doomed") || -1), source: null, expiry: null });
                if (took("opening-stance")) enterStance(owner, took("paragons-guard") && cfg.shield ? "paragons-guard" : took("covering-stance") ? "covering-stance" : null, cfg);
                m.keepUpReady = took("keep-up-the-good-fight") && !owner.dayUsed.get("keep-up-the-good-fight");
            },
            turnStart: ({ fight, owner, actor }) => {
                if (actor === owner && m_isHampering(owner) && isUp(owner)) hamper(fight, owner);
                const m = stateOf(owner);
                if (actor === owner) {
                    m.taunted.clear(); // a taunt lasts until the start of the guardian's next turn
                    m.flourished = false;
                    m.extra = cfg.level >= cfg.reactionTime ? 1 : 0;
                    if (m.quickened) {
                        // Quick Vengeance: one more action, spent on a Stride or Strike at the enemy that provoked it.
                        owner.actionsLeft += 1;
                        m.quickened = 0;
                    }
                    if (m.stance === "paragons-guard" && !owner.effects.some((e) => e.shieldRaised)) raiseShield(owner, cfg, { lasting: true });
                } else if (actor.side !== owner.side && took("boundless-reprisals")) {
                    m.boundless = 1;
                }
            },
            turnEnd: ({ fight, owner, actor }) => {
                const m = stateOf(owner);
                if (actor !== owner) {
                    if (actor.side !== owner.side) m.boundless = 0;
                    return;
                }
                if (m.stance === "covering-stance" && isUp(owner)) {
                    // Lesser cover (+1 circumstance AC) for the most pressed adjacent ally until the next turn starts.
                    const ally = alliesOf(fight, owner, false).filter((a) => isUp(a) && distance(a, owner) <= 5).sort((a, b) => pressureOn(fight, b) - pressureOn(fight, a))[0];
                    if (ally) addEffect(ally, { slug: "covering-stance", feature: "Covering Stance", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                }
            },
            downed: ({ owner, target }) => {
                if (target !== owner) return;
                const m = stateOf(owner);
                m.stance = null;
                // Tough to Kill: the first time a day dying would reach 3 or more, it stays at 2.
                const d = owner.conditions.get("dying");
                if (d && d.value >= 3 && cfg.level >= cfg.toughToKill && !owner.dayUsed.get("tough-to-kill")) {
                    owner.dayUsed.set("tough-to-kill", 1);
                    d.value = 2;
                }
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                if (actor === owner) {
                    if (traitsOf(action).has("flourish")) stateOf(owner).flourished = true;
                    return;
                }
                if (actor.side === owner.side || !isUp(owner)) return;
                const targets = hostileToParty(owner, choice);
                if (!targets.length) return;
                // Taunt: a hostile action that includes an ally but not the guardian.
                if (isTaunted(owner, actor) && !targets.includes(owner)) {
                    const charge = cfg.bodyguard && targets.some((t) => t.id === cfg.charge(fight, owner)?.id);
                    addEffect(actor, { slug: "taunt-penalty", feature: "Taunt", modifiers: [{ domains: ["attack", "dc"], value: charge ? -2 : -1, type: "circumstance" }] }, owner.id);
                    addCondition(actor, { slug: "off-guard", source: owner.id, feature: "Taunt", expiry: { of: actor.id, phase: "start", turns: 1 } });
                }
                // Area Armor: adjacent allies +1 circumstance to Reflex against an area (+2 with master armor).
                if (took("area-armor") && action.area && action.area.type !== "single" && action.save === "reflex") {
                    for (const a of alliesOf(fight, owner, false)) if (distance(a, owner) <= 5) addEffect(a, { slug: "area-armor", feature: "Area Armor", modifiers: [{ domains: ["reflex"], value: cfg.armorRank >= 3 ? 2 : 1, type: "circumstance" }] }, owner.id);
                }
                // Shield from Arrows (Spells): +4 circumstance AC to an adjacent ally against a ranged attack.
                if (took("shield-from-arrows") && action.kind === "strike" && isRanged(action) && targets.length === 1 && targets[0] !== owner) {
                    const ally = targets[0];
                    const physical = ["bludgeoning", "piercing", "slashing"].includes(action.type);
                    if ((physical || took("shield-from-spells")) && distance(ally, owner) <= 5 && owner.effects.some((e) => e.shieldRaised) && !has(owner, "off-guard") && guardianReaction(owner)) {
                        addEffect(ally, { slug: "shield-from-arrows", feature: "Shield from Arrows", modifiers: [{ domains: ["ac"], value: 4, type: "circumstance" }] }, owner.id);
                    }
                }
            },
            actionEnd: ({ fight, owner, actor, action }) => {
                if (actor === owner) {
                    // The engine's Raise a Shield: Reflexive Shield's bonus to Reflex rides with it.
                    if (action.kind === "raise-shield" && took("reflexive-shield")) raiseShield(owner, cfg);
                    return;
                }
                actor.effects = actor.effects.filter((e) => !(e.slug === "taunt-penalty" && e.source === owner.id));
                for (const a of alliesOf(fight, owner)) a.effects = a.effects.filter((e) => !((e.slug === "area-armor" || e.slug === "shield-from-arrows") && e.source === owner.id));
            },
            actionDisrupted: ({ owner, actor }) => {
                actor.effects = actor.effects.filter((e) => !(e.slug === "taunt-penalty" && e.source === owner.id));
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                // Clang: an enemy critically misses a Strike against the guardian.
                if (took("clang") && target === owner && actor.side !== owner.side && degree === 0 && isUp(owner) && !isRanged(action) && guardianReaction(owner, { peek: true })) {
                    if (withinReach(owner, actor, main.reach ?? 5)) {
                        guardianReaction(owner);
                        reactionStrike(fight, owner, actor, "Clang");
                    }
                }
            },
            beforeDamage: ({ fight, owner, actor, target, hit, physical }) => {
                if (!actor || actor.side === owner.side || !isUp(owner) || hit.amount <= 0) return;
                const m = stateOf(owner);
                if (target === owner) {
                    // Shield Block, the guardian's own: any of its reactions.
                    // reflexive-shield.json (6th): damage from a Reflex save, of any type, can be Blocked too.
                    const reflex = took("reflexive-shield") && m.foeAction?.save === "reflex";
                    if ((physical || reflex) && cfg.shield && owner.effects.some((e) => e.shieldRaised) && guardianReaction(owner, { peek: true })) {
                        guardianReaction(owner);
                        const blocked = Math.min(cfg.hardness, hit.amount);
                        hit.amount -= blocked;
                        fight.telemetry.add(owner.seat, "mitigated", blocked, "shield-block");
                        if (took("aggressive-block") && distance(owner, actor) <= 5 && isUp(actor)) {
                            addCondition(actor, { slug: "off-guard", source: owner.id, feature: "Aggressive Block", expiry: { of: owner.id, phase: "start", turns: 1 } });
                        }
                        if (took("quick-vengeance")) m.quickened = 1;
                        if (reflex) m.reflexBlocked = m.foeAction;
                        cfg.afterBlock(fight, owner, actor);
                    }
                    // Keep Up the Good Fight: reduced to 0 Hit Points by an enemy, stay at 1.
                    if (m.keepUpReady && hit.amount >= owner.hp + owner.temp && guardianReaction(owner)) {
                        m.keepUpReady = false;
                        owner.dayUsed.set("keep-up-the-good-fight", 1);
                        const kept = hit.amount - (owner.hp + owner.temp - 1);
                        hit.amount -= kept;
                        fight.telemetry.add(owner.seat, "mitigated", kept, "Keep Up the Good Fight");
                        addCondition(owner, { slug: "wounded", value: valueOf(owner, "wounded") + 1 });
                        m.keepUpTemp = cfg.level;
                    }
                    return;
                }
                if (target.side !== owner.side || target.dead) return;
                // Intercept Attack: physical damage (any of the five energies with Energy Interceptor) to an ally within 10
                // feet, 15 from the taunted enemy.
                if (!physical && !took("energy-interceptor")) return;
                const reach = isTaunted(owner, actor) ? 15 : 10;
                if (distance(owner, target) > reach || !guardianReaction(owner, { peek: true })) return;
                const resist = cfg.resistance;
                const takes = Math.max(0, hit.amount - (physical ? resist : 0));
                const worth = hit.amount >= target.hp + target.temp || target.hp - hit.amount < 0.4 * target.maxHp || takes < hit.amount;
                if (!worth || owner.hp + owner.temp - takes < 0.25 * owner.maxHp) return;
                guardianReaction(owner);
                moveToward(null, owner, target, reach === 15 ? owner.spec.speed ?? 25 : 5, 5);
                const amount = hit.amount;
                hit.amount = 0;
                // The guardian takes it through its own resistance, credited to Intercept Attack as what it kept off the
                // party; a Shield Block on it credits itself.
                const resisted = Math.min(amount, physical ? resist : 0);
                fight.telemetry.add(owner.seat, "mitigated", resisted, "Intercept Attack");
                if (amount > resisted) dealDamage(fight, { actor, target: owner, byType: new Map([["untyped", amount - resisted]]), physical, feature: null });
                if (took("quick-vengeance")) m.quickened = 1;
                cfg.afterIntercept(fight, owner, actor, target, m.foeAction);
                // Armored Counterattack: a free Strike back at an adjacent melee attacker, Taunting it on a hit.
                if (took("armored-counterattack") && physical && distance(owner, actor) <= 5 && isUp(actor)) {
                    const r = reactionStrike(fight, owner, actor, "Armored Counterattack");
                    if ((r?.degree ?? 0) >= SUCCESS && isUp(actor)) taunt(owner, [actor], cfg);
                }
            },
            damage: ({ owner, target }) => {
                const m = stateOf(owner);
                if (target === owner && m.keepUpTemp) {
                    owner.temp = Math.max(owner.temp, m.keepUpTemp);
                    m.keepUpTemp = 0;
                }
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

const LEVEL = {
    reactionTime: featureLevel(CLS, /^Reaction Time/) ?? 7,
    toughToKill: featureLevel(CLS, /^Tough To Kill/i) ?? 3,
    mastery: featureLevel(CLS, /^Guardian Mastery/) ?? 19,
};

/** The feats a Build takes: each Slot's pick, or the Default line. */
export function featsOf(level, picks = {}) {
    const line = picks[0] === "two-hander" ? TWO_HANDER : DEFAULT;
    const out = new Set();
    for (const l of Object.keys(FEATS).map(Number)) {
        if (l > level) continue;
        const pick = picks[l] ?? line[l];
        if (pick && pick !== "none" && (!NEEDS[pick] || NEEDS[pick](out, picks[0] !== "two-hander"))) out.add(pick);
    }
    return out;
}

export function build(level, { subclass = "default", picks = {}, seat = CLS } = {}) {
    const gear = picks[0] === "two-hander" ? "two-hander" : DEFAULT[0];
    const feats = featsOf(level, picks);
    const shield = gear === "shield";
    const attributes = { str: "key", con: "high", wis: "mid", cha: "low", dex: "dump", int: "dump" };
    const c = chassisFor(CLS, {
        level, key: "str", attributes,
        armor: { category: "heavy", item: FULL_PLATE.item, dexCap: FULL_PLATE.dexCap },
        weapon: { category: "martial" },
    });
    const weapon = WEAPONS[gear];
    const main = { ...weaponStrike(c, weapon), group: weapon.group };
    const fist = { ...weaponStrike(c, FIST), group: "brawling" };
    const athleticsRank = primarySkill(level);
    const armorRank = at(classData(CLS).ranks.heavy, level);

    // Bulwark: +3 (Mighty Bulwark +4) to Reflex instead of Dexterity; Guardian Mastery: the armor's item bonus + 1.
    const dex = c.attr.dex;
    let reflexAttr = Math.max(dex, feats.has("mighty-bulwark") ? 4 : FULL_PLATE.bulwark);
    if (level >= LEVEL.mastery) reflexAttr = Math.max(reflexAttr, FULL_PLATE.item + runes.armorPotency(level) + 1);
    const saves = { ...c.saves, reflex: c.saves.reflex - dex + reflexAttr };
    const saveAdjustments = saveAdjustmentsAt(CLS, level);

    const resistance = feats.has("unyielding-force") ? 6 + Math.floor(level / 2) : 1 + Math.floor(level / 2);
    const hardness = shieldHardness(level);
    const great = feats.has("great-shield-mastery") && shield;
    const cfg = {
        level, feats, shield, str: c.attr.str, fist, athleticsRank, armorRank,
        athletics: skillModifier(c.attr.str, athleticsRank, level),
        // Great Shield Mastery wants a tower shield (equipment/tower-shield.json, +2, +4 behind it with Take Cover).
        shieldAC: great ? 4 : 2, hardness, resistance,
        tauntRange: feats.has("long-distance-taunt") ? 120 : 30,
        tauntMax: feats.has("group-taunt") ? 3 : 1,
        bodyguard: feats.has("bodyguard"),
        followUps: ["proud-nail", "ring-their-bell", "weakening-assault"].some((s) => feats.has(s)),
        // Bodyguard's charge: the ally with the fewest Hit Points.
        charge: (fight, owner) => alliesOf(fight, owner, false).filter(isUp).sort((a, b) => a.maxHp - b.maxHp)[0] ?? null,
        reactionTime: LEVEL.reactionTime, toughToKill: LEVEL.toughToKill,
    };

    cfg.armorPotency = runes.armorPotency(level);
    wire(KIT, cfg);
    const actions = [main, ...buildActions(cfg, main)];
    actions.push(...extraActions(KIT, cfg, main));
    const coverage = coverageOf(meta, [...classFeatureSlugs(CLS, level), ...feats]);

    return {
        id: seat, name: "Guardian", side: "party", level,
        hp: c.hp, ac: c.ac, speed: 20, perception: c.perception, saves, classDC: c.classDC,
        attributes: c.attr,
        skills: { athletics: cfg.athletics, intimidation: skillModifier(c.attr.cha, 1, level) },
        saveAdjustments: level >= LEVEL.mastery ? { ...saveAdjustments, reflex: { ...(saveAdjustments.reflex ?? {}), success: "to-critical-success" } } : saveAdjustments,
        iwr: { resistances: { bludgeoning: resistance, piercing: resistance, slashing: resistance, physical: resistance } },
        ...(shield ? { shield: { ac: cfg.shieldAC, hardness } } : {}),
        reactions: feats.has("reactive-strike") ? ["reactive-strike"] : [],
        actions,
        plugins: [...extraPlugins(KIT, cfg), guardianPlugin(cfg, main)],
        policy: {
            score: (cand, { fight, actor, base }) => {
                const a = cand.action;
                if (!allowedNow(actor, a)) return 0;
                if (a.needs === "half-hp" && actor.hp > actor.maxHp / 2) return 0;
                if (a.kind === "raise-shield") return shieldWorth(fight, actor, cfg);
                return undefined;
            },
        },
        coverage,
        notes: { gear, armor: FULL_PLATE.name, weapon: weapon.id, resistance, feats: [...feats] },
    };
}
