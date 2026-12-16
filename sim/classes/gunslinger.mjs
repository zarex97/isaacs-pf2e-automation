/**
 * Gunslinger (Guns & Gears Remastered): a firearm specialist whose shots must be reloaded and whose way gives it a
 * slinger's reload and three deeds. One spec per remaster way: drifter, pistolero, sniper, vanguard, and the
 * spellshot class archetype. (Way of the Triggerbrand is from Lost Omens Impossible Lands, not remastered: left out.)
 *
 * Every number is read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) or the Paizo snapshot:
 *
 * - **Chassis** (snapshot): 8 Hit Points, Dexterity key; simple and martial **firearms and crossbows expert at 1st**
 *   (`classes/gunslinger.json` `attacks.other` rank 2), master at Gunslinger Weapon Mastery (5th), legendary at
 *   Gunslinging Legend (13th) — the snapshot's martial ranks are the other weapons', so the firearm's are written here;
 *   light and medium armor trained → expert 13 → master 19; Perception expert → master 7 → legendary 19; Fortitude and
 *   Reflex expert, Will trained → expert 3; Evasion/Blast Dodger (Reflex) and Lead Constitution as save adjustments.
 * - **Slinger's Precision** (`class-features/slingers-precision.json`): non-repeating firearms +1d4 precision (1d6 with
 *   Gunslinging Legend), crossbows +2 (+3).
 * - **Reload**: every firearm here is reload 1 — one Interact (manipulate, so Reactive Strike answers it) between shots.
 *   **Misfire** (G&G Remastered, https://2e.aonprd.com/Rules.aspx?ID=1648): a gun cleaned each day makes no misfire
 *   check, so only the abilities that say so (Risky Reload, Final Shot) misfire it; a misfired shot is a critical
 *   failure and the gun jams until an Interact clears it.
 * - **Ways** (`class-features/way-of-the-*.json`, `actions/class/gunslinger/*.json`, `actions/archetype/spellshot/*`):
 *     drifter    Reloading Strike (a melee Strike, then reload without reactions); Into the Fray (a free Stride toward
 *                a foe on the first turn); Finish the Job (9th: after a failed shot, a melee Strike at the same MAP);
 *                Drifter's Wake (15th: a Stride with up to three Strikes at different foes, MAP rising after).
 *                `equipment/dueling-pistol.json` (d6, fatal d10, range 60) and a rapier.
 *     pistolero  Raconteur's Reload (reload, then Demoralize); Ten Paces (a free 10-foot Step on the first turn);
 *                Pistolero's Retort (9th: a shot at a foe that critically fails an attack against you); Grim Swagger
 *                (15th: Demoralize every foe within 30 feet, frightened 2 / 3). Dueling pistol, a free hand.
 *     sniper     Covered Reload (Take Cover — +2 circumstance AC until the next attack — or Hide, then reload); One
 *                Shot, One Kill (the first hit each fight +1d6 precision, 2d6 at 9, 3d6 at 15); Vital Shot (9th: two
 *                actions, against an off-guard target an extra weapon die and that much bleed); Ghost Shot (15th: the
 *                One Shot precision while hidden). `equipment/arquebus.json` (d8, fatal d12, kickback, range 150).
 *     vanguard   Clear a Path (Shove with the gun's item bonus, then reload); Living Fortification (+1 circumstance AC
 *                until the end of the first turn); Spinning Crush (9th: 3 actions, adjacent foes (4/6/8/10)d6 + Str,
 *                basic Reflex, pushed on a failure); Siegebreaker (15th: Stride, Strike +3d8, +1 AC, immobilized).
 *                Arquebus.
 *     spellshot  Thoughtful Reload (Recall Knowledge, then reload); Energy Shot (the first three shots +1 energy damage
 *                per weapon die); Recall Ammunition (9th: a missed shot is reloaded, a reaction); Dispelling Bullet
 *                (15th: nothing to counteract on the benchmark's creatures). `equipment/arbalest.json` (d10, backstabber,
 *                range 110). Spellshot Dedication takes the 2nd-level class feat; its cantrips are not played.
 * - Kickback (+1 circumstance damage, −2 to hit without Strength +1): the sniper and vanguard keep Strength +1.
 *   Scatter is not on any way's gun here.
 *
 * Approximations and gaps:
 * - Fake Out (2nd) Aids an ally's next attack with an attack roll against DC 15 without spending the shot.
 * - Hide (Covered Reload) is taken to have the cover it needs; hidden, the sniper is off-guard-making and makes foes'
 *   attacks against it take the DC 11 flat check until it next attacks.
 * - Cover Fire's target ducks when it has no ranged Strike (ducking then costs it nothing).
 * - Penetrating Fire rolls its two targets apart. Grit and Tenacity has nothing to answer: no benchmark creature asks for
 *   Fortitude or Will saves.
 *
 * Sources for the Default lines (summarised; their ratings, not their words):
 *   [FTE]  "Front Toward Enemy" remastered gunslinger guide, https://docs.google.com/document/d/1ZdDEQ0jWwYWzThevvjri8_P_Rtno5D2s4mRT2ktXYXU
 *          (https://www.reddit.com/r/Pathfinder2e/comments/1jt7c41/): Sniper the striker way, Vanguard clunky; the
 *          dueling pistol for Drifter and Pistolero, the arquebus for Sniper and Vanguard, an arbalest for Spellshot;
 *          Sword and Pistol (drifter), Fake Out (everyone), Pistol Twirl (pistolero), Running Reload, Sniper's Aim,
 *          Phalanx Breaker, Pistolero's Challenge, Drifter's Juke, Grit and Tenacity, Called Shot, Dance of Thunder,
 *          Hair Trigger, Piercing Critical, Perfect Readiness. Munitions Crafter is rated high and not playable here.
 *   [RB-GS] RPGBOT (legacy), https://rpgbot.net/p2/characters/classes/gunslinger/ — dissent: Hit the Dirt rated
 *          highly, Risky Reload to avoid, Shooter's Camouflage crucial for snipers.
 *   [AoN]  https://2e.aonprd.com/Classes.aspx?ID=73, https://2e.aonprd.com/Rules.aspx?ID=2186 (reload)
 */
import { at, runes, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, has, removeCondition } from "../rules/conditions.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../rules/degree.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { applyEffects, dealDamage, offerReactiveStrikes, saveAction, strike, stride, traitsOf } from "../engine/actions.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { moveToward, retreat } from "../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp } from "../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import {
    PERCEPTION_DC, bestArmor, checkOddsOf, chassisFor, classFeatureSlugs, coverageOf, featureLevel, primarySkill, rollCheck,
    saveAdjustmentsAt, secondarySkill, skillModifier,
} from "./paizo.mjs";

const CLS = "gunslinger";
const WAYS = ["drifter", "pistolero", "sniper", "vanguard", "spellshot"];

const COMMON = { 1: "cover-fire", 2: "fake-out", 4: "running-reload", 6: "snipers-aim", 8: "grit-and-tenacity", 10: "called-shot", 12: "unshakable-grit", 14: "dance-of-thunder", 16: "hair-trigger", 18: "piercing-critical", 20: "perfect-readiness" };
const DEFAULTS = {
    drifter: { ...COMMON, 1: "sword-and-pistol", 6: "drifters-juke" },
    pistolero: { ...COMMON, 2: "pistol-twirl", 6: "pistoleros-challenge" },
    sniper: { ...COMMON },
    vanguard: { ...COMMON, 2: "defensive-armaments", 6: "phalanx-breaker" },
    spellshot: { ...COMMON, 2: "spellshot-dedication" },
};

const FEATS = {
    1: ["cover-fire", "sword-and-pistol", "hit-the-dirt"],
    2: ["fake-out", "pistol-twirl", "risky-reload", "warning-shot", "defensive-armaments"],
    4: ["running-reload", "paired-shots", "instant-backup"],
    6: ["snipers-aim", "phalanx-breaker", "pistoleros-challenge", "drifters-juke"],
    8: ["grit-and-tenacity"],
    10: ["called-shot", "penetrating-fire", "precious-munitions"],
    12: ["unshakable-grit", "flesh-wound"],
    14: ["dance-of-thunder", "headshot", "disruptive-blur", "two-weapon-fusillade"],
    16: ["hair-trigger", "fatal-bullet"],
    18: ["piercing-critical", "final-shot", "unerring-shot"],
    20: ["perfect-readiness"],
};

const slots = { 0: ["one-gun", "two-guns"] };
for (const [level, list] of Object.entries(FEATS)) {
    const def = DEFAULTS.sniper[level];
    slots[level] = [def, ...list.filter((s) => s !== def)];
}

/** The precious material a foe is weak to, else one that gets past its resistance: [] when none matters. */
function materialFor(target) {
    const iwr = target?.spec?.iwr;
    if (!iwr) return [];
    const m = ["cold-iron", "silver", "adamantine"].find((x) => iwr.weaknesses?.[x]) ?? ["silver", "adamantine", "cold-iron"].find((x) => Object.values(iwr.exceptions ?? {}).some((l) => l.includes(x)));
    return m ? [m] : [];
}

const inert = (reason) => ({ status: "inert", reason });
const unmodelled = (reason) => ({ status: "unmodelled", reason });

export const meta = {
    id: CLS,
    name: "Gunslinger",
    catalogue: { class: CLS },
    subclasses: WAYS,
    defaultSubclass: "vanguard",
    slots,
    handles: [
        ...Object.values(FEATS).flat(), "slingers-reflexes",
        "way-of-the-drifter", "way-of-the-pistolero", "way-of-the-sniper", "way-of-the-vanguard", "way-of-the-spellshot",
        "gunslingers-way", "slingers-precision", "stubborn", "gunslinger-weapon-mastery", "weapon-specialization",
        "perception-mastery", "gunslinger-expertise", "advanced-deed", "medium-armor-expertise", "gunslinging-legend",
        "greater-deed", "greater-weapon-specialization", "shootists-edge", "perception-legend", "medium-armor-mastery",
    ],
    partial: {
        "way-of-the-sniper": "Hide is taken to have the cover it needs",
        "way-of-the-spellshot": "the dedication's cantrips and Dispelling Bullet's counteract are not played",
        "fake-out": "the Aid does not spend the shot",
        "penetrating-fire": "its two targets are rolled apart",
        stubborn: "no benchmark creature controls",
        "gunslinger-weapon-mastery": "crossbow and firearm critical specialization is not played",
    },
    marks: {
        "disruptive-blur": unmodelled("movement without reactions after a shot is not written"),
        "way-of-the-triggerbrand": inert("a legacy way (Lost Omens Impossible Lands), outside the remaster Subclasses"),
        "blast-lock": inert("exploration"),
        "crossbow-crack-shot": unmodelled("the crossbow line (other than the spellshot's) is not modelled"),
        "dual-weapon-reload": unmodelled("the two-weapon line is not modelled"),
        "bullet-and-a-broadside": inert("needs a siege weapon"),
        "quick-draw": inert("the weapon is drawn before every benchmark fight"),
        "alchemical-shot": unmodelled("bombs are not modelled"),
        "black-powder-boost": inert("leaping adds nothing on the grid"),
        "advanced-shooter": inert("no way's gun here is an advanced weapon"),
        cauterize: unmodelled("not played: «no benchmark creature inflicts bleed» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)"),
        "munitions-crafter": inert("crafting: the alchemical ammunition and bombs it makes are made between fights"),
        "munitions-machinist": unmodelled("alchemical ammunition and bombs are not modelled"),
        "scatter-blast": unmodelled("no way's gun here has scatter"),
        "seize-an-advantage": unmodelled("needs Dirty Trick"),
        "fight-or-flight": unmodelled("a Strike or Stride triggered by gaining frightened is not played"),
        "bullet-split": unmodelled("the gun-and-blade split is not played"),
        "leap-and-fire": unmodelled("needs Hit the Dirt's Leap and a Strike inside a reaction"),
        "smoke-curtain": unmodelled("concealment that cuts both ways is not played"),
        "stab-and-blast": unmodelled("needs a bayonet or combination weapon"),
        "cannonball-fall": inert("needs a height to fall from"),
        "deflecting-shot": unmodelled("needs the attack's result before the bonus is given"),
        "rebounding-assault": unmodelled("the thrown-weapon combination is not played"),
        "redirecting-shot": unmodelled("needs an ally's missed ranged attack to be re-rolled"),
        "trick-shot": unmodelled("its effects depend on the battlefield's objects"),
        "twin-shot-knockdown": unmodelled("the two-gun line is not modelled"),
        "halyard-strike": inert("needs a rope"),
        "blood-in-the-air": unmodelled("not played: «no benchmark creature is concealed or hidden» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)"),
        deadeye: unmodelled("not played: «no benchmark creature is invisible» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)"),
        "ricochet-shot": inert("cover is not modelled"),
        "shattering-shot": unmodelled("bombs are not modelled"),
        "shooters-camouflage": unmodelled("Hide without cover is not distinguished from Hide with it"),
        "blast-tackle": unmodelled("Grapple is not modelled"),
        "come-at-me": unmodelled("several Pistolero's Challenges at once are not played"),
        showstopper: unmodelled("needs Pistol Twirl against several creatures"),
        "think-twice": unmodelled("needs a frightened attacker and the bonus before the roll"),
        "instant-return": unmodelled("catching a projectile is not played"),
        "ricochet-master": inert("needs Ricochet Shot"),
        "reach-for-the-stars": inert("leaping adds nothing on the grid"),
        "ricochet-legend": inert("needs Ricochet Shot"),
        evasion: { status: "modelled" },
        "blast-dodger": { status: "modelled" },
        "lead-constitution": { status: "modelled" },
    },
};

/* ------------------------------------------------------------------------------------------------ */
/*  Gear                                                                                             */
/* ------------------------------------------------------------------------------------------------ */

const GUNS = {
    // equipment/dueling-pistol.json: martial firearm, 1d6 piercing, concussive, fatal d10, range 60, reload 1, one hand.
    "dueling-pistol": { id: "dueling-pistol", die: "d6", type: "piercing", traits: ["ranged", "concussive", "fatal-d10"], range: 60, firearm: true },
    // equipment/arquebus.json: martial firearm, 1d8 piercing, concussive, fatal d12, kickback, range 150, reload 1, two hands.
    arquebus: { id: "arquebus", die: "d8", type: "piercing", traits: ["ranged", "concussive", "fatal-d12", "kickback"], range: 150, firearm: true, kickback: true },
    // equipment/arbalest.json: martial crossbow, 1d10 piercing, backstabber, range 110, reload 1.
    arbalest: { id: "arbalest", die: "d10", type: "piercing", traits: ["ranged", "backstabber"], range: 110, crossbow: true },
};
// equipment/rapier.json: martial, 1d6 piercing, deadly d8, disarm, finesse.
const RAPIER = { id: "rapier", die: "d6", type: "piercing", traits: ["deadly-d8", "disarm", "finesse"], group: "sword" };
const ARMOR = [
    { name: "explorer's clothing", category: "unarmored", item: 0, dexCap: 5 },
    { name: "leather armor", category: "light", item: 1, dexCap: 4 },
    { name: "studded leather armor", category: "light", item: 2, dexCap: 3 },
];

const WAY = {
    drifter: { gun: "dueling-pistol", melee: true, attributes: { dex: "key", str: "high", con: "mid", wis: "low", cha: "dump", int: "dump" }, back: false, skill: "acrobatics" },
    pistolero: { gun: "dueling-pistol", attributes: { dex: "key", cha: "high", con: "mid", wis: "low", str: "dump", int: "dump" }, back: true, skill: "intimidation" },
    sniper: { gun: "arquebus", attributes: { dex: "key", con: "high", wis: "mid", str: "low", cha: "dump", int: "dump" }, back: true, skill: "stealth" },
    vanguard: { gun: "arquebus", attributes: { dex: "key", str: "high", con: "mid", wis: "low", cha: "dump", int: "dump" }, back: false, skill: "athletics" },
    spellshot: { gun: "arbalest", attributes: { dex: "key", int: "high", con: "mid", wis: "low", str: "dump", cha: "dump" }, back: true, skill: "arcana" },
};

/* ------------------------------------------------------------------------------------------------ */
/*  State                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

function stateOf(owner) {
    return (owner.memory.gun ??= fresh());
}

function fresh() {
    return { loaded: true, jammed: false, firstTurn: true, oneShot: true, energy: 3, marks: new Map(), meleeMark: new Set(), quietShot: false, failedShot: false, damaged: new Set(), challenged: null, freeReload: false, firing: false, coverFired: -1, flourished: false };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Shots                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/** Off-guard to the gunslinger alone (Pistol Twirl, Sword and Pistol), laid on the target for its own Strikes. */
const MARK = "gun-off-guard";
function layMark(owner, target) {
    if (target.effects.some((e) => e.slug === MARK && e.source === owner.id)) return false;
    addEffect(target, { slug: MARK, feature: "Pistol Twirl", modifiers: [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }] }, owner.id);
    return true;
}
function liftMark(owner, target) {
    target.effects = target.effects.filter((e) => !(e.slug === MARK && e.source === owner.id));
}
function marked(owner, target, ranged) {
    const m = stateOf(owner);
    return m.marks.has(target) || (!ranged && m.meleeMark.has(target));
}
function withMark(owner, target, ranged, fn) {
    if (!marked(owner, target, ranged)) return fn();
    const laid = layMark(owner, target);
    try {
        return fn();
    } finally {
        if (laid) liftMark(owner, target);
    }
}

/**
 * Fire the gun at `target` with `variant` (a copy of the shot with a deed's changes): unloads it, honours a misfire,
 * and — for `quiet` shots (Sword and Pistol, a reaction) — triggers no reaction.
 */
function fire(fight, actor, cfg, target, { variant = cfg.gun, feature, quiet = false, misfireOnFailure = false, reaction = false, attacksMade } = {}) {
    const m = stateOf(actor);
    if (!m.loaded || m.jammed || !isUp(target)) return null;
    m.loaded = false;
    m.firing = true;
    const extra = [];
    // One Shot, One Kill: the first hit of the encounter (Ghost Shot: while hidden) — precision, rolled with the shot.
    const oneShot = cfg.way === "sniper" && (m.oneShot || (cfg.level >= cfg.greaterDeed && actor.effects.some((e) => e.hidden)));
    if (oneShot) extra.push({ formula: `${cfg.oneShotDice}d6`, type: cfg.gun.type, precision: true });
    // Energy Shot: +1 energy damage per weapon die on the first three shots.
    if (cfg.way === "spellshot" && m.energy > 0) {
        m.energy -= 1;
        extra.push({ formula: String(cfg.weaponDice), type: "fire" });
    }
    // Pistolero's Challenge: +2 status (3 master, 4 legendary) to damage against the challenged foe.
    const challenge = m.challenged === target.id ? cfg.challengeBonus : 0;
    const shot = { ...variant, feature: feature ?? variant.feature ?? cfg.gun.name ?? cfg.gun.id, extra: [...(variant.extra ?? []), ...extra], damage: challenge ? bump(variant.damage, challenge) : variant.damage };
    const laid = marked(actor, target, true) && layMark(actor, target);
    const silent = quiet || m.quietShot || reaction;
    const before = actor.attacksMade;
    const r = strike(fight, actor, { action: shot, targets: [target] }, { attacksMade: attacksMade ?? actor.attacksMade, reaction: silent });
    if (silent && !reaction) actor.attacksMade = before + (shot.attacksCounted ?? 1);
    if (laid) liftMark(actor, target);
    m.marks.delete(target);
    m.quietShot = false;
    m.firing = false;
    const degree = r?.degree ?? -1;
    if (degree >= SUCCESS) {
        m.oneShot = cfg.way === "sniper" ? false : m.oneShot;
        m.damaged.add(target.id);
        // Sword and Pistol: a ranged hit within reach leaves the target off-guard to the next melee attack.
        if (cfg.feats.has("sword-and-pistol") && distance(actor, target) <= 5) m.meleeMark.add(target);
    }
    if (misfireOnFailure && degree <= FAILURE) {
        m.jammed = true;
        // instant-backup.json (4th, reaction): the jammed gun dropped and a loaded spare of the same make drawn, once a fight.
        if (cfg.feats.has("instant-backup") && !m.backup && !actor.reactionUsed) {
            actor.reactionUsed = true;
            Object.assign(m, { backup: true, jammed: false, loaded: true });
        }
    }
    // The sniper's cover ends with the attack; so does hiding.
    actor.effects = actor.effects.filter((e) => e.slug !== "take-cover" && !e.hidden);
    m.failedShot = degree === FAILURE;
    return r;
}

const bump = (formula, n) => {
    const m = String(formula).match(/^(.*?)([+-]\d+)?$/);
    const flat = Number(m[2] ?? 0) + n;
    return `${m[1]}${flat >= 0 ? "+" : ""}${flat}`;
};

/** What a shot at `target` is worth now, with the marks and deeds it would carry. */
function shotWorth(fight, actor, cfg, target, state, variant = cfg.gun) {
    const m = stateOf(actor);
    const extra = [];
    if (cfg.way === "sniper" && m.oneShot) extra.push({ formula: `${cfg.oneShotDice}d6`, type: cfg.gun.type, precision: true });
    const shot = { ...variant, extra: [...(variant.extra ?? []), ...extra] };
    return withMark(actor, target, true, () => scoreOf(fight, actor, { action: shot, targets: [target] }, state));
}

function inRange(actor, gun, f) {
    return distance(actor, f) <= gun.range * 2;
}

function shotAction(cfg, { id, feature, cost = 1, traits = [], variant = (t) => cfg.gun, when = () => true, bonus = () => 0, after = null, misfire = false, needsLoaded = true, reload = false, attacksCounted }) {
    return {
        id, kind: "custom", cost, traits: ["attack", ...traits, ...(reload ? ["manipulate"] : [])], feature, attacksCounted, shot: true,
        candidates: (fight, actor) => {
            const m = stateOf(actor);
            if (m.jammed || (needsLoaded && !m.loaded) || (reload && m.loaded)) return [];
            return foesOf(fight, actor).filter((f) => inRange(actor, cfg.gun, f) && when(fight, actor, f)).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => shotWorth(fight, actor, cfg, cand.targets[0], state, variant(cand.targets[0], actor)) + bonus(fight, actor, cand.targets[0], state),
        run: (fight, actor, choice) => {
            const m = stateOf(actor);
            if (reload) m.loaded = true;
            const t = choice.targets[0];
            const r = fire(fight, actor, cfg, t, { variant: variant(t, actor), feature, misfireOnFailure: misfire });
            after?.(fight, actor, t, r?.degree ?? -1);
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Reloads and deeds                                                                                */
/* ------------------------------------------------------------------------------------------------ */

function reloadWorth(fight, actor, cfg, state) {
    // A loaded gun is the next shot: worth most of one, a little less with no action left to fire it.
    const foes = foesOf(fight, actor).filter((f) => inRange(actor, cfg.gun, f));
    if (!foes.length) return 0.1;
    const best = Math.max(...foes.map((f) => shotWorth(fight, actor, cfg, f, { ...state, attacksMade: state.attacksMade })));
    return state.actionsLeft >= 2 ? 0.9 * best : 0.6 * best;
}

function reloadActions(cfg) {
    const out = [];
    const unloaded = (actor) => !stateOf(actor).loaded && !stateOf(actor).jammed;
    out.push({
        id: "reload", kind: "custom", cost: 1, traits: ["manipulate"], feature: "Reload", reloads: true,
        candidates: (fight, actor) => (unloaded(actor) ? [{ targets: [] }] : []),
        score: (fight, actor, cand, state) => reloadWorth(fight, actor, cfg, state),
        run: (fight, actor) => { stateOf(actor).loaded = true; },
    });
    out.push({
        id: "clear-jam", kind: "custom", cost: 1, traits: ["manipulate"], feature: "Clear a jam",
        candidates: (fight, actor) => (stateOf(actor).jammed ? [{ targets: [] }] : []),
        score: (fight, actor, cand, state) => 0.8 * reloadWorth(fight, actor, cfg, state),
        run: (fight, actor) => { stateOf(actor).jammed = false; },
    });
    const way = cfg.way;
    if (way === "drifter") {
        // Reloading Strike: a melee Strike, then reload; the reload triggers nothing.
        out.push({
            id: "reloading-strike", kind: "custom", cost: 1, traits: ["attack"], feature: "Reloading Strike", reloads: true,
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 5).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => withMark(actor, cand.targets[0], false, () => scoreOf(fight, actor, { action: cfg.melee, targets: cand.targets }, state)) + (unloaded(actor) ? reloadWorth(fight, actor, cfg, { ...state, attacksMade: state.attacksMade + 1 }) : 0),
            run: (fight, actor, choice) => {
                meleeStrike(fight, actor, cfg, choice.targets[0], "Reloading Strike");
                if (!stateOf(actor).jammed) stateOf(actor).loaded = true;
            },
        });
    } else if (way === "pistolero") {
        // Raconteur's Reload: reload, then Demoralize.
        out.push({
            id: "raconteurs-reload", kind: "custom", cost: 1, traits: ["manipulate", "auditory", "concentrate", "emotion", "fear", "mental"], feature: "Raconteur's Reload", reloads: true,
            candidates: (fight, actor) => (unloaded(actor) ? [{ targets: [] }] : []),
            score: (fight, actor, cand, state) => reloadWorth(fight, actor, cfg, state) + demoralizeWorth(fight, actor, cfg),
            run: (fight, actor) => {
                stateOf(actor).loaded = true;
                demoralize(fight, actor, cfg, "Raconteur's Reload");
            },
        });
    } else if (way === "sniper") {
        // Covered Reload: Take Cover (+2 circumstance AC, kept until the next attack) or Hide, then reload.
        out.push({
            id: "covered-reload", kind: "custom", cost: 1, traits: ["manipulate"], feature: "Covered Reload", reloads: true,
            candidates: (fight, actor) => (unloaded(actor) ? [{ targets: [] }] : []),
            score: (fight, actor, cand, state) => reloadWorth(fight, actor, cfg, state) + 0.5 * threatPerAction(fight, foesOf(fight, actor)[0] ?? actor),
            run: (fight, actor) => {
                const m = stateOf(actor);
                m.loaded = true;
                const foes = foesOf(fight, actor);
                const dc = Math.max(...foes.map((f) => 10 + (f.spec.perception ?? 0)));
                const p = checkOddsOf(actor, { base: cfg.skills.stealth, domains: DOMAINS.skill("stealth"), dcBase: dc });
                if (p[2] + p[3] >= 0.6) {
                    const r = rollCheck(fight, actor, { base: cfg.skills.stealth, domains: DOMAINS.skill("stealth"), dcBase: dc });
                    if (r.degree >= SUCCESS) {
                        // Hidden: foes' attacks face the DC 11 flat check, and the next shot finds its target off-guard.
                        addEffect(actor, { slug: "hidden", hidden: true, feature: "Covered Reload" }, actor.id);
                        for (const f of foes) m.marks.set(f, { turns: 2 });
                        return;
                    }
                }
                addEffect(actor, { slug: "take-cover", feature: "Covered Reload", modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }] }, actor.id);
            },
        });
    } else if (way === "vanguard") {
        // Clear a Path: Shove with the gun (its item bonus to Athletics), then reload.
        out.push({
            id: "clear-a-path", kind: "custom", cost: 1, traits: ["attack", "manipulate"], feature: "Clear a Path", reloads: true,
            candidates: (fight, actor) => (unloaded(actor) ? foesOf(fight, actor).filter((f) => distance(actor, f) <= 5).map((f) => ({ targets: [f] })) : []),
            score: (fight, actor, cand, state) => reloadWorth(fight, actor, cfg, state) + 0.5 * effectValue(fight, actor, cand.targets[0], { type: "push", feet: 5 }),
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const rollExtra = [{ slug: "potency", value: runes.potency(cfg.level), type: "item", source: null, domains: [] }];
                if (actor.attacksMade) rollExtra.push({ slug: "map", value: actor.attacksMade >= 2 ? -10 : -5, type: "untyped", source: null, domains: [] });
                const r = rollCheck(fight, actor, { base: cfg.skills.athletics, domains: DOMAINS.skill("athletics"), target: t, dcBase: 10 + t.spec.saves.fortitude, dcDomains: DOMAINS.saveDC("fortitude"), rollExtra });
                actor.attacksMade += 1;
                if (r.degree >= SUCCESS) applyEffects(fight, actor, t, [{ type: "push", feet: r.degree === CRITICAL_SUCCESS ? 10 : 5 }], "Clear a Path");
                else if (r.degree === 0) addCondition(actor, { slug: "prone" });
                stateOf(actor).loaded = true;
            },
        });
    } else if (way === "spellshot") {
        // Thoughtful Reload: Recall Knowledge (no effect the engine reads), then reload — no manipulate trigger of its own.
        out.push({
            id: "thoughtful-reload", kind: "custom", cost: 1, traits: ["concentrate", "manipulate"], feature: "Thoughtful Reload", reloads: true,
            candidates: (fight, actor) => (unloaded(actor) ? [{ targets: [] }] : []),
            score: (fight, actor, cand, state) => reloadWorth(fight, actor, cfg, state) + 0.1,
            run: (fight, actor) => { stateOf(actor).loaded = true; },
        });
    }
    if (cfg.feats.has("running-reload")) {
        // Running Reload: Stride, then reload.
        out.push({
            id: "running-reload", kind: "custom", cost: 1, traits: ["move", "manipulate"], feature: "Running Reload", reloads: true,
            candidates: (fight, actor) => {
                if (!unloaded(actor)) return [];
                const near = foesOf(fight, actor).filter((f) => distance(actor, f) <= 5);
                return near.length && cfg.back ? [{ targets: near }] : [];
            },
            // Stepping out of reach before reloading is what it buys a ranged gunslinger.
            score: (fight, actor, cand, state) => reloadWorth(fight, actor, cfg, state) + 0.3 * cand.targets.reduce((s, f) => s + threatPerAction(fight, f), 0),
            run: (fight, actor, choice) => {
                if (!has(actor, "grabbed") && !has(actor, "immobilized")) retreat(fight, actor, choice.targets[0], actor.spec.speed ?? 25);
                stateOf(actor).loaded = true;
            },
        });
    }
    return out;
}

function meleeStrike(fight, actor, cfg, t, feature, opts = {}) {
    const m = stateOf(actor);
    const laid = m.meleeMark.has(t) && layMark(actor, t);
    m.meleeMark.delete(t);
    const challenge = m.challenged === t.id ? cfg.challengeBonus : 0;
    const r = strike(fight, actor, { action: { ...cfg.melee, feature, damage: challenge ? bump(cfg.melee.damage, challenge) : cfg.melee.damage }, targets: [t] }, opts);
    if (laid) liftMark(actor, t);
    // Sword and Pistol: a melee hit lets the next shot at that foe trigger no reactions.
    if ((r?.degree ?? 0) >= SUCCESS && cfg.feats.has("sword-and-pistol")) m.quietShot = true;
    return r;
}

function demoralizeWorth(fight, actor, cfg) {
    const t = foesOf(fight, actor).filter((f) => distance(actor, f) <= 30 && !f.immuneTo.has(`demoralize:${actor.id}`)).sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a))[0];
    if (!t) return 0;
    const p = checkOddsOf(actor, { base: cfg.skills.intimidation, domains: DOMAINS.skill("intimidation"), target: t, dcBase: 10 + t.spec.saves.will, dcDomains: DOMAINS.saveDC("will") });
    return p[2] * effectValue(fight, actor, t, { type: "condition", slug: "frightened", value: 1 }) + p[3] * effectValue(fight, actor, t, { type: "condition", slug: "frightened", value: 2 });
}

function demoralize(fight, actor, cfg, feature, { all = false, levels = [1, 2] } = {}) {
    const foes = foesOf(fight, actor).filter((f) => distance(actor, f) <= 30 && !f.immuneTo.has(`demoralize:${actor.id}`)).sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a));
    for (const t of all ? foes : foes.slice(0, 1)) {
        const r = rollCheck(fight, actor, { base: cfg.skills.intimidation, domains: DOMAINS.skill("intimidation"), target: t, dcBase: 10 + t.spec.saves.will, dcDomains: DOMAINS.saveDC("will") });
        t.immuneTo.add(`demoralize:${actor.id}`);
        if (r.degree >= SUCCESS) addCondition(t, { slug: "frightened", value: levels[r.degree - 2], source: actor.id, feature });
    }
}

function deedActions(cfg) {
    const out = [];
    const way = cfg.way;
    const lvl = cfg.level;
    if (way === "drifter" && lvl >= cfg.advancedDeed) {
        // Finish the Job: after a failed (not critically) shot, a melee Strike at the shot's MAP.
        out.push({
            id: "finish-the-job", kind: "custom", cost: 1, traits: ["attack"], feature: "Finish the Job",
            candidates: (fight, actor) => (stateOf(actor).failedShot ? foesOf(fight, actor).filter((f) => distance(actor, f) <= 5).map((f) => ({ targets: [f] })) : []),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: cfg.melee, targets: cand.targets }, { ...state, attacksMade: Math.max(0, state.attacksMade - 1) }),
            run: (fight, actor, choice) => {
                stateOf(actor).failedShot = false;
                meleeStrike(fight, actor, cfg, choice.targets[0], "Finish the Job", { attacksMade: Math.max(0, actor.attacksMade - 1) });
            },
        });
    }
    if (way === "drifter" && lvl >= cfg.greaterDeed) {
        // Drifter's Wake: a Stride with up to three Strikes at different foes, MAP rising only after; no reactions.
        out.push({
            id: "drifters-wake", kind: "custom", cost: 3, traits: ["attack"], feature: "Drifter's Wake",
            candidates: (fight, actor) => (foesOf(fight, actor).length >= 2 ? [{ targets: foesOf(fight, actor).slice(0, 3) }] : []),
            score: (fight, actor, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, actor, { action: cfg.melee, targets: [t] }, state), 0),
            run: (fight, actor, choice) => {
                const made = actor.attacksMade;
                let n = 0;
                for (const t of choice.targets) {
                    if (!isUp(t) || !isUp(actor)) continue;
                    moveToward(null, actor, t, 1000, 5);
                    const m = stateOf(actor);
                    if (m.loaded && !m.jammed && n === 0) fire(fight, actor, cfg, t, { feature: "Drifter's Wake", quiet: true, attacksMade: made });
                    else meleeStrike(fight, actor, cfg, t, "Drifter's Wake", { attacksMade: made });
                    n++;
                }
                actor.attacksMade = made + n;
            },
        });
    }
    if (way === "pistolero" && lvl >= cfg.greaterDeed) {
        out.push({
            id: "grim-swagger", kind: "custom", cost: 2, traits: ["auditory", "emotion", "fear", "mental"], feature: "Grim Swagger",
            candidates: (fight, actor) => (foesOf(fight, actor).some((f) => distance(actor, f) <= 30 && !f.immuneTo.has(`grim-swagger:${actor.id}`)) ? [{ targets: [] }] : []),
            score: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 30 && !f.immuneTo.has(`grim-swagger:${actor.id}`)).reduce((s, f) => s + 0.6 * effectValue(fight, actor, f, { type: "condition", slug: "frightened", value: 2 }), 0),
            run: (fight, actor) => {
                for (const t of foesOf(fight, actor).filter((f) => distance(actor, f) <= 30 && !f.immuneTo.has(`grim-swagger:${actor.id}`))) {
                    t.immuneTo.add(`grim-swagger:${actor.id}`);
                    const r = rollCheck(fight, actor, { base: cfg.skills.intimidation, domains: DOMAINS.skill("intimidation"), target: t, dcBase: 10 + t.spec.saves.will, dcDomains: DOMAINS.saveDC("will") });
                    if (r.degree >= SUCCESS) addCondition(t, { slug: "frightened", value: r.degree === CRITICAL_SUCCESS ? 3 : 2, source: actor.id, feature: "Grim Swagger" });
                }
            },
        });
    }
    if (way === "sniper" && lvl >= cfg.advancedDeed) {
        out.push(shotAction(cfg, {
            id: "vital-shot", feature: "Vital Shot", cost: 2,
            variant: (t, actor) => (t && offGuardTo(actor, t) ? withDice(cfg.gun, 1) : cfg.gun),
            when: (fight, actor, t) => offGuardTo(actor, t),
            bonus: (fight, actor, t) => effectValue(fight, actor, t, { type: "persistent", formula: `${cfg.oneShotDice}d6` }) * 0.6,
            after: (fight, actor, t, degree) => degree >= SUCCESS && isUp(t) && t.persistent.push({ formula: `${cfg.oneShotDice}d6`, type: "bleed", source: actor.id, feature: "Vital Shot" }),
        }));
    }
    if (way === "vanguard" && lvl >= cfg.advancedDeed) {
        const crush = { id: "spinning-crush", feature: "Spinning Crush", kind: "save", dc: "class", save: "reflex", basic: true, type: "bludgeoning",
            damage: `${2 + 2 * cfg.strikingDice}d6+${cfg.str}`, area: { type: "emanation", size: 5 }, effects: { failure: [{ type: "push", feet: 10 }], criticalFailure: [{ type: "push", feet: 10 }] } };
        out.push({ ...crush, id: "spinning-crush", cost: 3, traits: ["gunslinger"], needsLoaded: true });
    }
    if (way === "vanguard" && lvl >= cfg.greaterDeed) {
        out.push({
            id: "siegebreaker", kind: "custom", cost: 2, traits: ["attack", "move"], feature: "Siegebreaker",
            candidates: (fight, actor) => (stateOf(actor).loaded && !stateOf(actor).jammed ? foesOf(fight, actor).filter((f) => distance(actor, f) <= (actor.spec.speed ?? 25) + 5).map((f) => ({ targets: [f] })) : []),
            score: (fight, actor, cand, state) => shotWorth(fight, actor, cfg, cand.targets[0], state, { ...cfg.gun, extra: [...(cfg.gun.extra ?? []), { formula: "3d8", type: "bludgeoning" }] }) + 0.5,
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                stride(fight, actor, t, 5);
                if (!isUp(actor) || distance(actor, t) > 5) return;
                fire(fight, actor, cfg, t, { variant: { ...cfg.gun, extra: [...(cfg.gun.extra ?? []), { formula: "3d8", type: "bludgeoning" }] }, feature: "Siegebreaker" });
                addEffect(actor, { slug: "siegebreaker", feature: "Siegebreaker", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
                addCondition(actor, { slug: "immobilized", source: actor.id, expiry: { of: actor.id, phase: "start", turns: 1 } });
            },
        });
    }
    return out;
}

function withDice(action, n) {
    const m = action.damage.match(/^(\d+)(d\d+)(.*)$/);
    return { ...action, damage: `${Number(m[1]) + n}${m[2]}${m[3]}` };
}

function offGuardTo(actor, t) {
    return marked(actor, t, true) || t.conditions.has("off-guard") || t.conditions.has("prone") || t.effects.some((e) => (e.modifiers ?? []).some((x) => x.slug === "off-guard"));
}

/* ------------------------------------------------------------------------------------------------ */
/*  Class feats                                                                                      */
/* ------------------------------------------------------------------------------------------------ */

function featActions(cfg) {
    const out = [];
    const took = (s) => cfg.feats.has(s);
    if (took("cover-fire")) {
        out.push(shotAction(cfg, {
            id: "cover-fire", feature: "Cover Fire",
            when: (fight, actor) => stateOf(actor).coverFired !== fight.round,
            // The target ducks when it has no ranged Strike to lose: +2 AC against this shot. Otherwise +1 to hit.
            variant: (t) => (t && !hasRanged(t) ? { ...cfg.gun, attack: cfg.gun.attack - 2 } : { ...cfg.gun, attack: cfg.gun.attack + 1 }),
            after: (fight, actor) => { stateOf(actor).coverFired = fight.round; },
        }));
    }
    if (took("risky-reload")) {
        out.push(shotAction(cfg, { id: "risky-reload", feature: "Risky Reload", traits: ["flourish"], needsLoaded: false, reload: true, misfire: true }));
    }
    if (took("snipers-aim")) out.push(shotAction(cfg, { id: "snipers-aim", feature: "Sniper's Aim", cost: 2, traits: ["concentrate"], variant: () => ({ ...cfg.gun, attack: cfg.gun.attack + 2 }) }));
    if (took("phalanx-breaker")) {
        out.push(shotAction(cfg, {
            id: "phalanx-breaker", feature: "Phalanx Breaker", cost: 2, when: (fight, actor, t) => distance(actor, t) <= cfg.gun.range,
            bonus: (fight, actor, t) => 0.6 * effectValue(fight, actor, t, { type: "push", feet: 10 }),
            after: (fight, actor, t, degree) => degree >= SUCCESS && isUp(t) && applyEffects(fight, actor, t, [{ type: "push", feet: degree === CRITICAL_SUCCESS ? 20 : 10 }], "Phalanx Breaker"),
        }));
    }
    if (took("called-shot")) {
        out.push(shotAction(cfg, {
            id: "called-shot", feature: "Called Shot", cost: 2, traits: ["flourish"],
            bonus: (fight, actor, t, state) => {
                const { p } = strikeOutlook(fight, actor, cfg.gun, t, { attacksMade: state.attacksMade });
                return (p[2] + p[3]) * effectValue(fight, actor, t, { type: "condition", slug: "enfeebled", value: 2, duration: { turns: 2 } });
            },
            // The arms: enfeebled 2 until the end of your next turn.
            after: (fight, actor, t, degree) => degree >= SUCCESS && isUp(t) && addCondition(t, { slug: "enfeebled", value: 2, source: actor.id, feature: "Called Shot", expiry: { of: actor.id, phase: "end", turns: 2 } }),
        }));
    }
    if (took("penetrating-fire")) {
        out.push({
            id: "penetrating-fire", kind: "custom", cost: 2, traits: ["attack"], feature: "Penetrating Fire", attacksCounted: 2,
            candidates: (fight, actor) => {
                if (!stateOf(actor).loaded || stateOf(actor).jammed) return [];
                const foes = foesOf(fight, actor).filter((f) => inRange(actor, cfg.gun, f)).sort((a, b) => distance(actor, a) - distance(actor, b));
                return foes.length >= 2 ? [{ targets: foes.slice(0, 2) }] : [];
            },
            score: (fight, actor, cand, state) => cand.targets.reduce((s, t) => s + shotWorth(fight, actor, cfg, t, state), 0),
            run: (fight, actor, choice) => {
                const made = actor.attacksMade;
                const [a, b] = choice.targets;
                fire(fight, actor, cfg, a, { feature: "Penetrating Fire", attacksMade: made });
                stateOf(actor).loaded = true;
                fire(fight, actor, cfg, b, { feature: "Penetrating Fire", attacksMade: made });
                actor.attacksMade = made + 2;
            },
        });
    }
    if (took("flesh-wound")) {
        out.push(shotAction(cfg, {
            id: "flesh-wound", feature: "Flesh Wound",
            bonus: (fight, actor, t, state) => strikeOutlook(fight, actor, cfg.gun, t, { attacksMade: state.attacksMade }).p[1] * (cfg.dieAverage + cfg.specialization),
            after: (fight, actor, t, degree) => degree === FAILURE && isUp(t) && dealDamage(fight, { actor, target: t, byType: new Map([[cfg.gun.type, rollFormula(`1${cfg.gunDie}`, fight.rng) + cfg.specialization]]), feature: "Flesh Wound" }),
        }));
    }
    if (took("headshot")) {
        const death = { id: "headshot-save", feature: "Headshot", kind: "save", dc: "class", save: "fortitude", incapacitation: true, rank: Math.ceil(cfg.level / 2), effects: {} };
        out.push(shotAction(cfg, {
            id: "headshot", feature: "Headshot", cost: 2, traits: ["concentrate"],
            when: (fight, actor, t) => stateOf(actor).damaged.has(t.id),
            bonus: (fight, actor, t, state) => strikeOutlook(fight, actor, cfg.gun, t, { attacksMade: state.attacksMade }).p[3] * 0.3 * t.hp,
            after: (fight, actor, t, degree) => {
                if (degree !== CRITICAL_SUCCESS || !isUp(t) || t.immuneTo.has(`headshot:${actor.id}`)) return;
                t.immuneTo.add(`headshot:${actor.id}`);
                const [r] = saveAction(fight, actor, { action: death, targets: [t] });
                if (r && r.degree <= FAILURE && isUp(t)) dealDamage(fight, { actor, target: t, byType: new Map([["untyped", t.hp + t.temp]]), feature: "Headshot" });
            },
        }));
    }
    if (took("dance-of-thunder")) {
        out.push({
            id: "dance-of-thunder", kind: "custom", cost: 3, traits: ["attack", "concentrate"], feature: "Dance of Thunder", frequency: { per: "encounter", max: 1 },
            candidates: (fight, actor) => (stateOf(actor).loaded && !stateOf(actor).jammed && !has(actor, "fatigued") ? foesOf(fight, actor).filter((f) => distance(actor, f) <= cfg.gun.range).map((f) => ({ targets: [f] })) : []),
            score: (fight, actor, cand, state) => {
                const p = strikeOutlook(fight, actor, cfg.gun, cand.targets[0], { attacksMade: state.attacksMade }).p;
                const hit = p[2] + p[3];
                return shotWorth(fight, actor, cfg, cand.targets[0], state) * (1 + hit + hit * hit) * 0.85;
            },
            run: (fight, actor, choice) => {
                let t = choice.targets[0];
                for (let i = 0; i < 3 && isUp(actor); i++) {
                    if (!isUp(t)) t = foesOf(fight, actor).find((f) => distance(actor, f) <= cfg.gun.range);
                    if (!t) break;
                    const m = stateOf(actor);
                    if (!m.loaded) m.loaded = true;
                    const r = fire(fight, actor, cfg, t, { feature: "Dance of Thunder" });
                    stateOf(actor).loaded = true;
                    if ((r?.degree ?? 0) < SUCCESS) break;
                }
                // Fatigued for a minute: −1 status to AC and saves.
                addEffect(actor, { slug: "fatigued", feature: "Dance of Thunder", modifiers: [{ domains: ["ac", "saving-throw"], value: -1, type: "status" }] }, actor.id);
            },
        });
    }
    if (took("final-shot")) {
        out.push({
            id: "final-shot", kind: "custom", cost: 3, traits: ["attack", "manipulate"], feature: "Final Shot",
            candidates: (fight, actor) => (!stateOf(actor).loaded && !stateOf(actor).jammed ? foesOf(fight, actor).filter((f) => distance(actor, f) <= cfg.gun.range).map((f) => ({ targets: [f] })) : []),
            score: (fight, actor, cand, state) => {
                const { p, damage } = strikeOutlook(fight, actor, cfg.gun, cand.targets[0], { attacksMade: state.attacksMade });
                return (p[2] + p[3]) * damage[3] - 0.5 * threatPerAction(fight, actor);
            },
            run: (fight, actor, choice) => {
                stateOf(actor).loaded = true;
                stateOf(actor).finalShot = true;
                fire(fight, actor, cfg, choice.targets[0], { feature: "Final Shot", misfireOnFailure: true });
                stateOf(actor).finalShot = false;
                addCondition(actor, { slug: "off-guard", source: actor.id, expiry: { of: actor.id, phase: "start", turns: 1 } });
                addCondition(actor, { slug: "stunned", value: 1, source: actor.id });
            },
        });
    }
    if (took("pistol-twirl")) {
        out.push({
            id: "pistol-twirl", kind: "custom", cost: 1, traits: ["mental"], feature: "Pistol Twirl",
            candidates: (fight, actor) => (stateOf(actor).loaded ? foesOf(fight, actor).filter((f) => distance(actor, f) <= cfg.gun.range && !stateOf(actor).marks.has(f)).map((f) => ({ targets: [f] })) : []),
            score: (fight, actor, cand, state) => {
                const t = cand.targets[0];
                const p = checkOddsOf(actor, { base: cfg.skills.deception, domains: DOMAINS.skill("deception"), target: t, dcBase: 10 + (t.spec.perception ?? 0), dcDomains: PERCEPTION_DC });
                const plain = scoreOf(fight, actor, { action: cfg.gun, targets: [t] }, state);
                const laid = layMark(actor, t);
                const with_ = scoreOf(fight, actor, { action: cfg.gun, targets: [t] }, state);
                if (laid) liftMark(actor, t);
                return state.actionsLeft >= 2 ? (p[2] + p[3]) * Math.max(0, with_ - plain) * 1.4 : 0;
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const r = rollCheck(fight, actor, { base: cfg.skills.deception, domains: DOMAINS.skill("deception"), target: t, dcBase: 10 + (t.spec.perception ?? 0), dcDomains: PERCEPTION_DC });
                if (r.degree >= SUCCESS) stateOf(actor).marks.set(t, { turns: r.degree === CRITICAL_SUCCESS ? 2 : 1 });
                else if (r.degree === 0) addCondition(actor, { slug: "off-guard", source: t.id, expiry: { of: actor.id, phase: "end", turns: 2 } });
            },
        });
    }
    if (took("warning-shot")) {
        out.push({
            id: "warning-shot", kind: "custom", cost: 1, traits: ["auditory", "emotion", "fear", "mental"], feature: "Warning Shot",
            candidates: (fight, actor) => (stateOf(actor).loaded && !stateOf(actor).jammed && demoralizeWorth(fight, actor, cfg) > 0 ? [{ targets: [] }] : []),
            score: (fight, actor) => demoralizeWorth(fight, actor, cfg) - 0.5 * threatPerAction(fight, actor),
            run: (fight, actor) => {
                stateOf(actor).loaded = false;
                demoralize(fight, actor, cfg, "Warning Shot");
            },
        });
    }
    if (took("defensive-armaments") && cfg.gun.id === "arquebus") {
        out.push({ id: "parry", kind: "buff", self: true, cost: 1, feature: "Defensive Armaments", effect: { slug: "parry", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], duration: { turns: 1, phase: "start" } } });
    }
    if (took("pistoleros-challenge")) {
        out.push({
            id: "pistoleros-challenge", kind: "custom", cost: 1, traits: ["auditory", "flourish", "linguistic", "mental"], feature: "Pistolero's Challenge",
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 30 && !f.immuneTo.has(`challenge:${actor.id}`) && stateOf(actor).challenged !== f.id).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand) => {
                const t = cand.targets[0];
                const p = checkOddsOf(actor, { base: cfg.skills.intimidation, domains: DOMAINS.skill("intimidation"), target: t, dcBase: 10 + t.spec.saves.will, dcDomains: DOMAINS.saveDC("will") });
                return (p[2] + p[3]) * cfg.challengeBonus * 0.55 * 2 * 3 - p[0] * 2;
            },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                t.immuneTo.add(`challenge:${actor.id}`);
                const r = rollCheck(fight, actor, { base: cfg.skills.intimidation, domains: DOMAINS.skill("intimidation"), target: t, dcBase: 10 + t.spec.saves.will, dcDomains: DOMAINS.saveDC("will") });
                if (r.degree >= SUCCESS) stateOf(actor).challenged = t.id;
                else if (r.degree === 0) addCondition(actor, { slug: "frightened", value: 1, source: t.id });
            },
        });
    }
    if (took("drifters-juke") && cfg.melee) {
        out.push({
            id: "drifters-juke", kind: "custom", cost: 2, traits: ["attack", "flourish"], feature: "Drifter's Juke",
            candidates: (fight, actor) => (stateOf(actor).loaded && !stateOf(actor).jammed ? foesOf(fight, actor).filter((f) => distance(actor, f) <= 10).map((f) => ({ targets: [f] })) : []),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: cfg.melee, targets: cand.targets }, state) + shotWorth(fight, actor, cfg, cand.targets[0], { ...state, attacksMade: state.attacksMade + 1 }),
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                if (distance(actor, t) > 5) moveToward(null, actor, t, 5, 5);
                meleeStrike(fight, actor, cfg, t, "Drifter's Juke");
                if (isUp(t)) fire(fight, actor, cfg, t, { feature: "Drifter's Juke" });
            },
        });
    }
    return out;
}

const hasRanged = (c) => c.spec.actions.some((a) => a.kind === "strike" && isRanged(a));

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function gunPlugin(cfg) {
    const took = (s) => cfg.feats.has(s);
    return {
        id: `gunslinger-${cfg.way}`,
        on: {
            encounterStart: ({ fight, owner }) => {
                owner.memory.gun = fresh();
                owner.memory.gun.second = cfg.twoGuns;
                const m = stateOf(owner);
                // precious-munitions.json (10th): a round of silver, cold iron or adamantine (a piece a day for each of 4 + half the level), the one the foe is weak to or can't resist.
                if (took("precious-munitions")) {
                    addEffect(owner, { slug: "precious-munitions", feature: "precious-munitions", tagsAgainst: (target, action) => (action?.kind === "strike" && isRanged(action) && (owner.dayUsed.get("precious-munitions") ?? 0) < 4 + Math.ceil(cfg.level / 2) ? materialFor(target) : []) }, owner.id);
                }
                // Living Fortification: +1 circumstance AC until the end of the first turn.
                if (cfg.way === "vanguard") addEffect(owner, { slug: "living-fortification", feature: "Living Fortification", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], expiry: { of: owner.id, phase: "end", turns: 1 } }, owner.id);
                // Hair Trigger: the initial deed's draw becomes a shot, off-guard until the end of the first turn on a hit.
                if (took("hair-trigger") && isUp(owner)) {
                    const t = foesOf(fight, owner).filter((f) => inRange(owner, cfg.gun, f)).sort((a, b) => a.hp - b.hp)[0];
                    if (t) {
                        const r = fire(fight, owner, cfg, t, { feature: "Hair Trigger", reaction: true });
                        if ((r?.degree ?? 0) >= SUCCESS && isUp(t)) addCondition(t, { slug: "off-guard", source: owner.id, feature: "Hair Trigger", expiry: { of: owner.id, phase: "end", turns: 1 } });
                        m.hairTriggered = true;
                    }
                }
            },
            turnStart: ({ fight, owner, actor }) => {
                // slingers-reflexes.json (20th): at the start of each creature's turn, one more reaction for a gunslinger reaction that turn.
                if (cfg.feats.has("slingers-reflexes") && actor !== owner && isUp(owner)) owner.reactionUsed = false;
                if (actor !== owner) return;
                const m = stateOf(owner);
                m.flourished = false;
                for (const [t, mk] of m.marks) if (--mk.turns <= 0) m.marks.delete(t);
                if (m.firstTurn) {
                    m.firstTurn = false;
                    // Into the Fray: a free Stride toward a foe. Ten Paces: a free 10-foot Step (away, for a pistolero).
                    const near = foesOf(fight, owner).sort((a, b) => distance(owner, a) - distance(owner, b))[0];
                    if (near && cfg.way === "drifter") stride(fight, owner, near, 5);
                    if (near && cfg.way === "pistolero" && distance(owner, near) <= 10) retreat(null, owner, near, 10);
                }
                // Perfect Readiness: an extra action, for a reload (or a Step).
                if (took("perfect-readiness")) {
                    if (!m.loaded && !m.jammed) m.loaded = true;
                    else m.freeReload = true;
                }
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                if (actor === owner) {
                    const m = stateOf(owner);
                    if (traitsOf(action).has("flourish")) m.flourished = true;
                    const t = choice?.targets?.[0];
                    if (action.kind === "strike" && !isRanged(action) && t && m.meleeMark.has(t)) {
                        m.meleeMark.delete(t);
                        m.liftAfter = t;
                        layMark(owner, t);
                    }
                    return;
                }
                if (actor.side !== owner.side || !isUp(owner)) return;
                // Fake Out: Aid an ally's attack on a foe within the gun's first range increment, with an attack roll.
                const t = choice?.targets?.[0];
                if (!took("fake-out") || owner.reactionUsed || !t || t.side === owner.side || !(action.kind === "strike" || traitsOf(action).has("attack"))) return;
                const m = stateOf(owner);
                if (!m.loaded || m.jammed || distance(owner, t) > cfg.gun.range) return;
                owner.reactionUsed = true;
                const r = rollCheck(fight, owner, { base: cfg.gun.attack + (m.damaged.has(t.id) ? 1 : 0), domains: DOMAINS.attack, dcBase: 15, kind: "check" });
                const bonus = r.degree === CRITICAL_SUCCESS ? cfg.aidCrit : r.degree === SUCCESS ? 1 : r.degree === 0 ? -1 : 0;
                if (bonus) addEffect(actor, { slug: "fake-out", feature: "Fake Out", modifiers: [{ domains: ["attack"], value: bonus, type: "circumstance" }] }, owner.id);
            },
            actionEnd: ({ owner, actor, action, choice }) => {
                if (actor === owner) {
                    const m = stateOf(owner);
                    if (m.liftAfter) {
                        liftMark(owner, m.liftAfter);
                        m.liftAfter = null;
                    }
                    if (action.id === "spinning-crush") m.loaded = false;
                    // Perfect Readiness pays for one reload a turn.
                    if (action.reloads && stateOf(owner).freeReload) {
                        stateOf(owner).freeReload = false;
                        owner.actionsLeft += 1;
                    }
                    return;
                }
                actor.effects = actor.effects.filter((e) => !(e.slug === "fake-out" && e.source === owner.id));
            },
            rollRolled: ({ fight, owner, actor, roller, kind, rolled, degreeAt, domains }) => {
                // grit-and-tenacity.json (8th, reaction, once per hour): a failed Fortitude or Will save is rolled again at +2 and the second result stands;
                // unshakable-grit.json (12th): a success on that roll is a critical success.
                if (cfg.feats.has("grit-and-tenacity") && roller === owner && kind === "save" && (domains?.includes("fortitude") || domains?.includes("will"))
                    && !owner.reactionUsed && !owner.dayUsed.get("grit-and-tenacity") && degreeAt(rolled.die) <= FAILURE) {
                    owner.reactionUsed = true;
                    owner.dayUsed.set("grit-and-tenacity", 1);
                    rolled.die = Math.min(20, fight.rng.die(20) + 2);
                    if (cfg.feats.has("unshakable-grit") && degreeAt(rolled.die) >= SUCCESS) rolled.die = 20;
                    return;
                }
                if (actor !== owner || kind !== "strike") return;
                const m = stateOf(owner);
                // Piercing Critical: a 19 that hits with a legendary gun is a critical hit.
                if (m.firing && cfg.piercingCritical && rolled.die === 19 && degreeAt(19) === SUCCESS) rolled.die = 20;
                // Final Shot: a success is a critical success.
                if (m.finalShot && degreeAt(rolled.die) === SUCCESS) rolled.die = Math.max(rolled.die, 20);
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                const m = stateOf(owner);
                if (actor === owner && took("precious-munitions") && isRanged(action) && materialFor(target).length) owner.dayUsed.set("precious-munitions", (owner.dayUsed.get("precious-munitions") ?? 0) + 1);
                // Pistolero's Retort: a shot at a foe in the first range increment that critically fails an attack on you.
                if (cfg.way === "pistolero" && cfg.level >= cfg.advancedDeed && target === owner && actor.side !== owner.side && degree === 0 && !owner.reactionUsed && m.loaded && !m.jammed && distance(owner, actor) <= cfg.gun.range) {
                    owner.reactionUsed = true;
                    fire(fight, owner, cfg, actor, { feature: "Pistolero's Retort", reaction: true });
                }
                // Recall Ammunition: a missed shot is reloaded.
                if (cfg.way === "spellshot" && cfg.level >= cfg.advancedDeed && actor === owner && isRanged(action) && degree <= FAILURE && !owner.reactionUsed && !m.jammed) {
                    owner.reactionUsed = true;
                    m.loaded = true;
                }
                // Hit the Dirt!: handled before the attack (actionStart); landing prone afterwards.
            },
            beforeDamage: ({ fight, owner, actor, crit, hit }) => {
                // Fatal Bullet: one more fatal die after doubling.
                if (actor === owner && crit && took("fatal-bullet") && stateOf(owner).firing && cfg.fatal) hit.amount += fight.rng.die(cfg.fatal);
            },
        },
    };
}

/** Hit the Dirt!: +2 circumstance AC against a ranged Strike, landing prone. */
function hitTheDirtPlugin(cfg) {
    return {
        id: "hit-the-dirt",
        on: {
            actionStart: ({ owner, actor, action, choice }) => {
                if (actor.side === owner.side || owner.reactionUsed || !isUp(owner) || action.kind !== "strike" || !isRanged(action) || choice?.targets?.[0] !== owner) return;
                owner.reactionUsed = true;
                owner.memory.dirt = true;
                addEffect(owner, { slug: "hit-the-dirt", feature: "Hit the Dirt!", modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }] }, owner.id);
            },
            actionEnd: ({ owner }) => {
                if (!owner.memory.dirt) return;
                owner.memory.dirt = false;
                owner.effects = owner.effects.filter((e) => e.slug !== "hit-the-dirt");
                addCondition(owner, { slug: "prone", source: owner.id });
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

const LEVEL = {
    advancedDeed: featureLevel(CLS, /^Advanced Deed/) ?? 9,
    greaterDeed: featureLevel(CLS, /^Greater Deed/) ?? 15,
    legend: featureLevel(CLS, /^Gunslinging Legend/) ?? 13,
    mastery: featureLevel(CLS, /^Gunslinger Weapon Mastery/) ?? 5,
    shootist: featureLevel(CLS, /^Shootist's Edge/) ?? 17,
};

export function featsOf(way, level, picks = {}) {
    const line = DEFAULTS[way] ?? DEFAULTS.sniper;
    const out = new Set();
    for (const l of Object.keys(FEATS).map(Number)) {
        if (l > level) continue;
        // The spellshot spends its 2nd-level class feat on Spellshot Dedication.
        const pick = way === "spellshot" && l === 2 ? line[l] : picks[l] ?? line[l];
        if (pick && pick !== "none") out.add(pick);
    }
    return out;
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = CLS } = {}) {
    const way = WAYS.includes(subclass) ? subclass : meta.defaultSubclass;
    const w = WAY[way];
    const feats = featsOf(way, level, picks);
    const dex = at({ 1: 4, 10: 5, 17: 6, 20: 7 }, level);
    const armor = bestArmor(ARMOR, dex);
    const armorOpts = { category: armor.category, item: armor.item, dexCap: armor.dexCap };
    // Simple and martial firearms and crossbows: expert at 1st, master at 5th, legendary at 13th.
    const gunRank = { 1: 2, [LEVEL.mastery]: 3, [LEVEL.legend]: 4 };
    const c = chassisFor(CLS, { level, key: "dex", attributes: w.attributes, armor: armorOpts, weapon: { category: "martial" }, overrides: { weapon: gunRank } });
    const cm = chassisFor(CLS, { level, key: "dex", attributes: w.attributes, armor: armorOpts, weapon: { category: "martial" } });
    const gunDef = GUNS[w.gun];
    const legend = level >= LEVEL.legend;
    const precision = gunDef.crossbow ? { formula: String(legend ? 3 : 2), type: gunDef.type, precision: true } : { formula: legend ? "1d6" : "1d4", type: gunDef.type, precision: true };
    // Kickback: +1 circumstance damage (the sniper and vanguard keep Strength +1, so no penalty to hit).
    const gun = { ...weaponStrike(c, { ...gunDef, attribute: "dex", bonusDamage: gunDef.kickback ? 1 : 0, extra: [precision] }), name: gunDef.id, group: gunDef.crossbow ? "crossbow" : "firearm" };
    // Shootist's Edge: no penalty in the second and third range increments; Unerring Shot: none at all.
    if (level >= LEVEL.shootist) gun.range = gunDef.range * (feats.has("unerring-shot") ? 6 : 3);
    const melee = w.melee ? { ...weaponStrike(cm, { ...RAPIER, attribute: "dex", damageAttribute: "str" }), group: "sword" } : null;
    const strikingDice = Number(gun.damage.match(/^(\d+)d/)[1]);
    const rank = primarySkill(level);
    const skills = {
        stealth: skillModifier(c.attr.dex, way === "sniper" ? rank : secondarySkill(level), level),
        intimidation: skillModifier(c.attr.cha, way === "pistolero" ? rank : 0, level),
        deception: skillModifier(c.attr.cha, way === "pistolero" ? secondarySkill(level) : 0, level),
        athletics: skillModifier(c.attr.str, way === "vanguard" ? rank : 0, level),
        acrobatics: skillModifier(c.attr.dex, way === "drifter" ? rank : 0, level),
    };
    const masterSkill = rank >= 3 ? (rank >= 4 ? 4 : 3) : 2;
    const spec = { spec: [0, 0, 2, 3, 4][c.weaponRank], greater: [0, 0, 4, 6, 8][c.weaponRank] }[c.specialization] ?? 0;
    const cfg = {
        twoGuns: picks[0] === "two-guns" && !GUNS[w.gun]?.kickback && !GUNS[w.gun]?.crossbow,
        level, way, feats, gun, melee, skills, back: w.back,
        str: c.attr.str, strikingDice, weaponDice: strikingDice, gunDie: gunDef.die, dieAverage: (Number(gunDef.die.slice(1)) + 1) / 2, specialization: spec,
        oneShotDice: level >= 15 ? 3 : level >= 9 ? 2 : 1,
        challengeBonus: masterSkill,
        aidCrit: c.weaponRank >= 4 ? 4 : c.weaponRank >= 3 ? 3 : 2,
        piercingCritical: feats.has("piercing-critical") && c.weaponRank >= 4,
        fatal: Number(gunDef.traits.find((t) => t.startsWith("fatal-d"))?.slice(7) ?? 0),
        advancedDeed: LEVEL.advancedDeed, greaterDeed: LEVEL.greaterDeed,
    };
    const fireAction = shotAction(cfg, { id: gunDef.id, feature: gunDef.id });
    const actions = [fireAction, ...(melee ? [melee] : []), ...reloadActions(cfg), ...deedActions(cfg), ...featActions(cfg)];
    // A second pistol in the off hand (the weapon Slot's two-guns): reloaded for an action of its own; Paired Shots (4th, 2 actions) fires both at the same MAP, as two attacks;
    // Instant Backup (4th, reaction) draws it as the first misfires.
    if (cfg.twoGuns) {
        actions.push({
            id: "reload-second", kind: "custom", cost: 1, traits: ["manipulate"], feature: "Reload", reloads: true,
            candidates: (fight, actor) => (!stateOf(actor).second ? [{ targets: [] }] : []),
            score: (fight, actor, cand, state) => 0.5 * reloadWorth(fight, actor, cfg, state),
            run: (fight, actor) => { stateOf(actor).second = true; },
        });
        // The second pistol fired once the first is empty; two-weapon-fusillade.json (14th, 1 action, flourish) fires both, the penalty rising between them.
        const switchGun = (actor) => Object.assign(stateOf(actor), { loaded: true, second: false });
        actions.push({
            id: "second-pistol", kind: "custom", cost: 1, traits: ["attack"], feature: gun.name ?? gun.id,
            candidates: (fight, actor) => (!stateOf(actor).second || stateOf(actor).loaded || stateOf(actor).jammed ? [] : foesOf(fight, actor).filter((f) => inRange(actor, cfg.gun, f)).map((f) => ({ targets: [f] }))),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: cfg.gun, targets: cand.targets }, state),
            run: (fight, actor, choice) => { switchGun(actor); fire(fight, actor, cfg, choice.targets[0]); },
        });
        if (feats.has("two-weapon-fusillade")) {
            actions.push({
                id: "two-weapon-fusillade", kind: "custom", cost: 1, traits: ["attack", "flourish"], feature: "two-weapon-fusillade", attacksCounted: 2,
                candidates: (fight, actor) => (!stateOf(actor).second || !stateOf(actor).loaded || stateOf(actor).jammed ? [] : foesOf(fight, actor).filter((f) => inRange(actor, cfg.gun, f)).map((f) => ({ targets: [f] }))),
                score: (fight, actor, cand, state) => [0, 1].reduce((s, n) => s + scoreOf(fight, actor, { action: cfg.gun, targets: cand.targets }, { ...state, attacksMade: (state.attacksMade ?? 0) + n }), 0),
                run: (fight, actor, choice) => {
                    fire(fight, actor, cfg, choice.targets[0], { feature: "two-weapon-fusillade" });
                    const t = isUp(choice.targets[0]) ? choice.targets[0] : foesOf(fight, actor).find((f) => isUp(f) && inRange(actor, cfg.gun, f));
                    if (t && isUp(actor)) { switchGun(actor); fire(fight, actor, cfg, t, { feature: "two-weapon-fusillade" }); }
                },
            });
        }
        if (feats.has("paired-shots")) {
            actions.push({
                id: "paired-shots", kind: "custom", cost: 2, traits: ["attack"], feature: "paired-shots", attacksCounted: 2,
                candidates: (fight, actor) => {
                    const m = stateOf(actor);
                    if (!m.loaded || !m.second || m.jammed) return [];
                    return foesOf(fight, actor).filter((f) => isUp(f) && inRange(actor, cfg.gun, f)).map((f) => ({ targets: [f] }));
                },
                score: (fight, actor, cand, state) => 2 * scoreOf(fight, actor, { action: cfg.gun, targets: cand.targets }, state) + 0.2,
                run: (fight, actor, choice) => {
                    const m = stateOf(actor);
                    const made = actor.attacksMade;
                    fire(fight, actor, cfg, choice.targets[0], { feature: "paired-shots", attacksMade: made });
                    m.loaded = true;
                    if (isUp(choice.targets[0])) fire(fight, actor, cfg, choice.targets[0], { feature: "paired-shots", attacksMade: made });
                    m.loaded = false;
                    m.second = false;
                    actor.attacksMade = made + 2;
                },
            });
        }
    }
    const plugins = [gunPlugin(cfg)];
    if (feats.has("hit-the-dirt")) plugins.push(hitTheDirtPlugin(cfg));
    const wayFeature = `way-of-the-${way}`;
    return {
        id: seat, name: "Gunslinger", side: "party", level,
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        attributes: c.attr, skills,
        saveAdjustments: saveAdjustmentsAt(CLS, level),
        ...(w.back ? { formation: "back", backDistance: 25 } : {}),
        actions,
        plugins,
        policy: {
            score: (cand, { fight, actor, state }) => {
                const a = cand.action;
                const m = stateOf(actor);
                if (traitsOf(a).has("flourish") && m.flourished) return 0;
                // Spinning Crush fires the gun: it needs a loaded one.
                if (a.id === "spinning-crush" && (!m.loaded || m.jammed)) return 0;
                // The drifter's rapier: scored with the mark Sword and Pistol left.
                if (a === melee && m.meleeMark.has(cand.targets[0])) return withMark(actor, cand.targets[0], false, () => scoreOf(fight, actor, cand, state ?? actor));
                return undefined;
            },
        },
        coverage: coverageOf(meta, [...classFeatureSlugs(CLS, level), wayFeature, ...[...feats].filter((f) => f !== "spellshot-dedication")]),
        notes: { way, gun: gunDef.id, melee: melee ? RAPIER.id : undefined, armor: armor.name, feats: [...feats] },
    };
}
