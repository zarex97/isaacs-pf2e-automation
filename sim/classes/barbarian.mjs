/**
 * Barbarian (Player Core 2): a two-handed raging striker, one Subclass per remaster instinct — the ten
 * `barbarian-instinct` features in `sim/data/paizo-feats.json`: animal, bloodrager (the class archetype), decay,
 * dragon, elemental, fury, giant, ligneous, spirit, superstition.
 *
 * What moves combat numbers, and where it comes from in pf2e's packs:
 *
 * - **Rage** (`actions/class/barbarian/rage.json`, `feat-effects/effect-rage.json`): temporary Hit Points equal to
 *   level + Constitution, +2 damage on melee Strikes (halved, truncated, when agile), no concentrate actions unless
 *   they also have the rage trait. The remaster Rage has **no AC penalty**. Rage ends when the barbarian falls
 *   unconscious; Rage again in the same fight gives no temporary Hit Points (the 1-minute immunity) unless
 *   Revitalizing Rage (17th) and a full turn spent out of rage.
 * - **Quick-Tempered**: Rage as a free action on rolling initiative, in anything but heavy armor (Invulnerable Rager
 *   lifts that). Every fight opens raging; a `custom` Rage action covers the re-Rage after being revived.
 * - **Instinct rage damage** (each instinct's `AdjustModifier` on the `rage` slug, base / 7th / 15th):
 *     fury 3/7/13, giant 6/10/18 (its larger weapon, clumsy 1), dragon 4/8/16, spirit 3/7/13,
 *     superstition 3/7/13 (4/8/16 against a witnessed caster), animal 2/5/12 (its own attacks, a die step at 7th),
 *     decay 6/10/18 as poison (the barbarian takes 1/5/10 at the end of each of its turns),
 *     elemental 4/6/12 (concealed against ranged attacks while raging), ligneous 6/10/18 (Speed −10 while raging),
 *     bloodrager 2/4/8 with persistent bleed of half that on physical Strikes (its `FlatModifier`, 1/2/4).
 * - **Instinct abilities** as listed; superstition's +2 status to saves against magic and its once-per-10-minutes
 *   heal equal to the Rage temporary Hit Points.
 * - **Furious Footfalls** (3rd): +5 status to Speed, +10 while raging. **Brutality** (5th): critical specialization
 *   while raging (the sword's off-guard, the brawling group's slowed save). **Raging Resistance** (9th): 3 + Con to
 *   each instinct's types (ligneous also weakness to fire of 3 + Con). **Mighty Rage** (11th): after Quick-Tempered,
 *   the first Strike of the first turn adds the Rage damage again. Juggernaut and the save steps: the snapshot.
 *
 * Class feats this spec plays (Slots at every class feat level; `meta.slots`): Sudden Charge, Raging Intimidation,
 * Intimidating Strike, Furious Finish, Swipe, Scars of Steel, Reactive Strike, Giant's Stature, Dragon's Rage Breath,
 * Animal Skin, Elemental Explosion, Spirits' Interference, Scouring Rage, Cleave, Renewed Vigor, Invulnerable Rager,
 * Share Rage, Follow-up Assault, Silencing Strike, Terrifying Howl, Knockback, Great Cleave, Titan's Stature,
 * Predator's Pounce, Spirit's Wrath, Unbalancing Sweep, Whirlwind Strike, Giant's Lunge, Desperate Wrath, Furious
 * Vengeance, Brutal Critical, Contagious Rage (and Unstoppable Juggernaut, which the feat compiler plays).
 *
 * Default line sources (summarised; dissent noted):
 *   - Gortle's Barbarian Guide, PF2 Remastered,
 *     https://docs.google.com/document/d/e/2PACX-1vRQGhpFfcHjNIdfZiw8jZymk4WemZIBljTsJbjgP1eoDvWU9_zIPaEBY9hy8-RvVW2l6SXEnvSjoA5F/pub
 *     — the skeleton: Sudden Charge (1), Intimidating Strike (2), Swipe (4), Reactive Strike "almost compulsory" and
 *     the instinct's 6th-level feat (Giant's Stature, Dragon's Rage Breath, Animal Skin, Elemental Explosion,
 *     Spirits' Interference), Silencing Strike (10), Titan's Stature / Predator's Pounce / Spirit's Wrath (12),
 *     Whirlwind Strike (14), Giant's Lunge or Desperate Wrath (16), Unstoppable Juggernaut (20). Its 8th-level
 *     favourites (Furious Bully, Instinctive Strike) need maneuvers or concealment the benchmark lacks; the line
 *     takes Reactive Strike or Invulnerable Rager there.
 *   - RPGBOT's Barbarian handbook (pre-remaster, Oct 2023), https://rpgbot.net/p2/characters/classes/barbarian/ —
 *     agreement on Sudden Charge, Swipe, Reactive Strike, Silencing Strike, Terrifying Howl, Whirlwind Strike, Brutal
 *     Critical. Dissent: it rates Renewed Vigor and Furious Finish red; neither is on a default line. At 18th both
 *     rate Perfect Clarity blue: a failed Will save is rolled again (+2, the better stands) at the cost of the rage.
 *   - The Default instinct is the median by measured VORP after this review (decay, #163), checked against the guide (it rates the dragon blue);
 *     Devastator (blue, 19th) waits for a resistance-ignoring hook (#209).
 *
 * Approximations: rage damage is an untyped `melee-damage` effect (the benchmark has no resistances, so a changed
 * damage type is the same number); Raging Resistance is standing; Swipe and Whirlwind Strike roll each target apart;
 * Sudden Charge's Strides are paid for with Reactive Strikes; elemental's concealment and Spirits' Interference are a
 * 20% chance that a ranged attack's damage is lost (a DC 5 flat check); Share Rage gives an ally +2 melee damage and
 * level + 3 temporary Hit Points; Bloodrager Dedication fills the 2nd-level Slot and its spells are not modelled.
 */
import { runes, weaponStrike } from "../chassis.mjs";
import { counteractBest, counteractValue } from "../bestiary.mjs";
import { addCondition, addEffect, has } from "../rules/conditions.mjs";
import { parseFormula, rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../rules/degree.mjs";
import { applyEffects, checkAction, dealDamage, heal, saveAction, strike, traitsOf } from "../engine/actions.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, isSpellAction, withinReach } from "../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { catalogueMarks, chassisFor, featureLevel, primarySkill, saveAdjustmentsAt, secondarySkill, skillModifier } from "./paizo.mjs";
import { extraActions, extraPlugin, extraStrikes, towering } from "./barbarian/extras.mjs";
import { diceOf, facesOf, groupStrike, martialAllowed, martialPlugin, mstate, strikeThen, suddenCharge, swipe, tripCheck, variant, whirlwind } from "./fighter.mjs";

const SLUG = "barbarian";
/** The Default instinct: the median instinct by measured VORP after the review (decay, #163); RPGBOT rates the dragon blue and fury, giant, spirit and animal green. */
const DEFAULT = "decay";
const INSTINCTS = ["animal", "bloodrager", "decay", "dragon", "elemental", "fury", "giant", "ligneous", "spirit", "superstition"];

/** Feature levels, read from the snapshot (`sim/data/paizo-classes.json`). */
const LEVEL = {
    footfalls: featureLevel(SLUG, /^Furious Footfalls/) ?? 3,
    brutality: featureLevel(SLUG, /^Brutality/) ?? 5,
    specialization: featureLevel(SLUG, /^Weapon Specialization/) ?? 7,
    ragingResistance: featureLevel(SLUG, /^Raging Resistance/) ?? 9,
    mightyRage: featureLevel(SLUG, /^Mighty Rage/) ?? 11,
    greaterJuggernaut: featureLevel(SLUG, /^Greater Juggernaut/) ?? 13,
    greaterSpecialization: featureLevel(SLUG, /^Greater Weapon Specialization/) ?? 15,
    revitalizing: featureLevel(SLUG, /^Revitalizing Rage/) ?? 17,
};

/** An instinct's Rage damage: base, from the specialization ability (7th), from greater (15th). */
const RAGE_STEPS = {
    fury: [3, 7, 13], giant: [6, 10, 18], dragon: [4, 8, 16], spirit: [3, 7, 13], superstition: [3, 7, 13], animal: [2, 5, 12],
    decay: [6, 10, 18], elemental: [4, 6, 12], ligneous: [6, 10, 18], bloodrager: [2, 4, 8],
};
/** Superstition's extra against a creature seen Casting a Spell: 4/8/16 less 3/7/13. */
const CASTER_EXTRA = [1, 1, 3];
/** Decay's rotting rage: damage the barbarian takes at the end of each of its turns (`decay-instinct.json` text). */
const ROT = [1, 5, 10];
/** Bloodrager's blood rage: persistent bleed on physical Strikes (`bloodrager.json`'s FlatModifier: 1, 2 at 7th, 4 at 15th). */
const BLEED = [1, 2, 4];

/** Raging Resistance's damage types (giant's energy and the dragon's breath: fire; elemental: a fire instinct). */
const RESISTS = {
    animal: ["piercing", "slashing"], dragon: ["piercing", "fire"], fury: ["bludgeoning", "piercing", "slashing"], giant: ["bludgeoning", "fire"],
    spirit: ["void"], superstition: [], decay: ["poison"], elemental: ["fire"], ligneous: ["piercing", "slashing"], bloodrager: ["slashing", "bleed"],
};

const tier = (level) => (level >= LEVEL.greaterSpecialization ? 2 : level >= LEVEL.specialization ? 1 : 0);

/** A spell an enemy casts: the benchmark spellcaster's ray and area, or anything tagged a spell. */
function isSpell(action) {
    return isSpellAction(action);
}

/** Each instinct's 6th-level feat (its own), or Reactive Strike where it has none worth a Slot. */
const INSTINCT_FEAT = { giant: "giants-stature", dragon: "dragons-rage-breath", animal: "animal-skin", elemental: "elemental-explosion", spirit: "spirits-interference" };

/** The Default line per instinct. */
function lineFor(instinct) {
    const own = INSTINCT_FEAT[instinct];
    const line = {
        1: "sudden-charge", 2: "intimidating-strike", 4: "swipe", 6: own ?? "reactive-strike", 8: own ? "reactive-strike" : "invulnerable-rager",
        10: "silencing-strike", 12: "terrifying-howl", 14: "whirlwind-strike", 16: "desperate-wrath", 18: "perfect-clarity", 20: "unstoppable-juggernaut",
    };
    if (instinct === "giant") Object.assign(line, { 12: "titans-stature", 16: "giants-lunge" });
    if (instinct === "animal") Object.assign(line, { 12: "predators-pounce" });
    if (instinct === "spirit") Object.assign(line, { 12: "spirits-wrath" });
    if (instinct === "bloodrager") line[2] = "bloodrager-dedication";
    return line;
}

const UNTIL_NEXT = { turns: 2, phase: "end", of: "actor" };
/** The flat damage a Strike's formula carries ("2d12+8" → 8). */
const flatOf = (s) => Number(/([+-]\d+)$/.exec(s?.damage ?? "")?.[1] ?? 0);
/** awesome-blow.json: Athletics against Fortitude; a success is a Shove's push and a Trip's prone, a critical success the pair at their critical strength. */
const AWESOME_BLOW = {
    id: "awesome-blow", kind: "check", skill: "athletics", against: "fortitude", feature: "awesome-blow",
    effects: {
        criticalSuccess: [{ type: "push", feet: 10 }, { type: "condition", slug: "prone" }, { type: "damage", formula: "1d6", damageType: "bludgeoning" }],
        success: [{ type: "push", feet: 5 }, { type: "condition", slug: "prone" }],
    },
};
const GRAPPLE = {
    id: "grapple", kind: "check", skill: "athletics", against: "fortitude", reach: 5, traits: ["attack"], feature: "grapple",
    effects: { criticalSuccess: [{ type: "condition", slug: "restrained", duration: UNTIL_NEXT }], success: [{ type: "condition", slug: "grabbed", duration: UNTIL_NEXT }] },
};
const MANEUVER_FEATS = ["thrash", "brutal-bully", "furious-bully", "collateral-thrash", "furious-grab", "tangle-of-battle", "whirlwind-toss", "awesome-blow", "embrace-the-pain"];

const PLAYED = {
    1: ["sudden-charge", "raging-intimidation", "raging-thrower"],
    2: ["intimidating-strike", "furious-finish", "draconic-arrogance", "shake-it-off", "acute-scent", "elemental-evolution", "no-escape"],
    4: ["swipe", "scars-of-steel", "barreling-charge", "brutal-crush", "creature-comforts", "oversized-throw", "rip-and-tear", "supernatural-senses"],
    6: ["brutal-bully", "mage-hunter", "inner-strength", "reactive-strike", "giants-stature", "dragons-rage-breath", "animal-skin", "elemental-explosion", "spirits-interference", "scouring-rage", "cleave"],
    8: ["renewed-vigor", "invulnerable-rager", "share-rage", "follow-up-assault", "thrash", "furious-bully", "animalistic-brutality", "disarming-assault", "friendly-toss", "instinctive-strike", "sudden-leap"],
    10: ["silencing-strike", "terrifying-howl", "knockback", "great-cleave", "tangle-of-battle", "come-and-get-me", "overpowering-charge", "resounding-blow"],
    12: ["titans-stature", "predators-pounce", "spirits-wrath", "unbalancing-sweep", "furious-grab", "embrace-the-pain", "sunder-spell", "dragons-rage-wings"],
    14: ["whirlwind-strike", "giants-lunge", "awesome-blow", "vengeful-strike", "impaling-thrust", "meditate-on-this", "towering-transformation"],
    16: ["desperate-wrath", "furious-vengeance", "collateral-thrash", "dragon-transformation", "penetrating-projectile"],
    18: ["brutal-critical", "perfect-clarity", "whirlwind-toss", "vicious-evisceration"],
    20: ["contagious-rage", "annihilating-swing", "quaking-stomp"],
};
const ALL_PLAYED = Object.values(PLAYED).flat();
/** The feats a feat is built on: without it, it does nothing. */
const AFTER = { "overpowering-charge": "barreling-charge", "supernatural-senses": "acute-scent", "instinctive-strike": "acute-scent", "dragon-transformation": "dragons-rage-wings" };
const FEAT_LEVELS = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
const playableAt = (slot) => Object.entries(PLAYED).filter(([l]) => Number(l) <= slot).flatMap(([, s]) => s);

function slotTable() {
    const def = lineFor(DEFAULT);
    return Object.fromEntries(FEAT_LEVELS.map((l) => [l, [def[l], ...playableAt(l).filter((s) => s !== def[l]), "none"]]));
}

const CHASSIS = "a proficiency or save step, from the snapshot's chassis";
const MARKS = catalogueMarks({
    modelled: {
        "the subclass's own rage damage, resistance and ability": INSTINCTS.map((i) => (i === "bloodrager" ? "bloodrager" : `${i}-instinct`)),
        "Rage, Quick-Tempered and the instinct's choice": ["rage", "quick-tempered", "instinct"],
        "+5/+10 status to Speed": ["furious-footfalls"],
        "expert weapons from the snapshot; critical specialization while raging": ["brutality"],
        "resistance per instinct while raging": ["raging-resistance"],
        "the first Strike after Quick-Tempered adds the Rage damage again": ["mighty-rage"],
        "melee Strikes ignore 10 resistance to physical damage (the spec's ignoresResistance, engine/iwr.mjs)": ["devastator"],
        "temporary Hit Points again after a full turn out of rage": ["revitalizing-rage"],
        [CHASSIS]: ["weapon-specialization", "reflex-expertise", "medium-armor-expertise", "weapon-mastery", "greater-weapon-specialization-barbarian", "heightened-senses", "perception-mastery", "armor-of-fury"],
    },
    inert: {
        "an object or a magic item to break: the Roster's creatures have no Hardness and carry no magic items": ["sunder-enchantment", "shattering-blows"],
        "a skill or exploration benefit": ["adrenaline-rush", "raging-athlete", "spiritual-guides", "bashing-charge", "furious-sprint", "impressive-landing"],
        "Quick-Tempered already opens every fight raging": ["wounded-rage", "moment-of-clarity"],
        "flight changes nothing: the grid has no height": ["dragons-rage-wings"],
        "a sense: the fields are lit, and the board has nothing to Hide behind": ["acute-vision", "nocturnal-senses", "acute-scent"],
        "a second Rage's temporary Hit Points: a barbarian rarely Rages twice in one fight here": ["second-wind"],
    },
});

export const meta = {
    id: "barbarian",
    catalogue: { class: "barbarian" },
    name: "Barbarian",
    subclasses: INSTINCTS,
    defaultSubclass: DEFAULT,
    slots: slotTable(),
    handles: ALL_PLAYED,
    marks: MARKS,
    partial: {
        "raging-thrower": "a trident in place of the two-hander, with a returning rune",
        "resounding-blow": "a maul in place of the greatsword; deafened is −2 to Perception, the flat check on spells is not rolled",
        "oversized-throw": "there is always something to throw, and a hand for it",
        "elemental-evolution": "fire and cold, whichever the foes are weak to; without it the element's type is not read",
        "animalistic-brutality": "forceful, of the five traits",
        "brutal-crush": "the animal is then the ape, and its attack bludgeoning",
        "dragon-transformation": "a fire dragon; the tail, the flight and the resistance are not played",
        "impaling-thrust": "the hold ends at the next swing or the end of the next turn",
        "no-escape": "followed once the foe has stopped",
        "quaking-stomp": "as Earthquake is read: the shaking and the collapse",
        "meditate-on-this": "uncommon (Tian Xia)",
    },
    lineFor,
};

/** The barbarian's state for this fight, on the combatant (specs are shared between trials). */
function stateOf(actor) {
    return (actor.memory.barbarian ??= freshState());
}

function freshState() {
    return {
        raging: false, tempReady: true, stature: false, lunge: false, myTurn: false, thisTurnCalm: false, fullCalmTurn: false, casters: new Set(),
        current: null, healedThisFight: false, rageRound: 0, shared: false, explosion: false, interference: false, wrath: false, thisHit: null, lastMiss: false,
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Rage                                                                                             */
/* ------------------------------------------------------------------------------------------------ */

function startRage(fight, actor, cfg, { quick = false } = {}) {
    const m = stateOf(actor);
    m.raging = true;
    m.rageRound = fight.round;
    m.shared = false;
    m.explosion = false;
    // Temporary Hit Points once per minute; Revitalizing Rage needs only one full turn out of rage.
    const tempAllowed = m.tempReady || (cfg.level >= LEVEL.revitalizing && m.fullCalmTurn);
    let gained = 0;
    if (tempAllowed) {
        gained = cfg.tempHp;
        actor.temp = Math.max(actor.temp, cfg.tempHp);
        m.tempReady = false;
        m.fullCalmTurn = false;
    }
    addEffect(actor, { slug: "rage", modifiers: [{ domains: ["melee-damage"], value: cfg.rage, type: "untyped" }] }, null);
    if (cfg.animalSkin) addEffect(actor, { slug: "animal-skin", modifiers: [{ domains: ["ac"], value: cfg.animalSkin, type: "item" }] }, null);
    if (cfg.instinct === "superstition" && gained > 0 && !m.healedThisFight) {
        m.healedThisFight = true;
        heal(fight, actor, actor, gained);
    }
    if (quick && cfg.level >= LEVEL.mightyRage) {
        addEffect(actor, { slug: "mighty-rage", modifiers: [{ domains: ["melee-damage"], value: cfg.rage, type: "untyped" }], expiry: { of: actor.id, phase: "end", turns: 1 } }, null);
    }
    // Scouring Rage (6th): every enemy within 20 feet takes the level in damage, basic Fortitude against class DC.
    if (cfg.scouring) {
        const near = foesOf(fight, actor).filter((f) => distance(actor, f) <= 20);
        if (near.length) saveAction(fight, actor, { action: { id: "scouring-rage", kind: "save", dc: "class", save: "fortitude", basic: true, damage: String(cfg.level), type: "untyped" }, targets: near });
    }
}

function endRage(actor) {
    const m = stateOf(actor);
    m.raging = false;
    m.stature = false;
    m.lunge = false;
    m.dragon = false;
    m.forceful = false;
    m.interference = false;
    // Revitalizing Rage counts full turns out of rage: a turn already under way when rage ends is not one.
    m.thisTurnCalm = !m.myTurn;
    actor.temp = 0;
    actor.effects = actor.effects.filter((e) => !["rage", "animal-skin", "mighty-rage", "superstition-caster", "desperate-wrath"].includes(e.slug));
}

/** Whether the policy may take `action` now: rage gates, the concentrate restriction, the kit's flourish and press. */
function allowedNow(actor, action, target, state) {
    const m = stateOf(actor);
    const needs = action.rage;
    if (needs === "raging" && !m.raging) return false;
    if (needs === "calm" && m.raging) return false;
    if (action.stature === true && !m.stature) return false;
    if (action.stature === false && m.stature) return false;
    if (action.lunge === true && !m.lunge) return false;
    if (action.lunge === false && m.lunge) return false;
    // In the dragon's shape, only the dragon's attacks; out of it, none of them.
    if (action.dragon && (!m.dragon || (action.breath && m.breathed > 0))) return false;
    if (!action.dragon && m.dragon && (action.kind === "strike" || action.strikeVariant)) return false;
    const traits = traitsOf(action);
    if (m.raging && traits.has("concentrate") && !traits.has("rage") && !action.rageAllowed) return false;
    return martialAllowed(actor, action, target, state);
}

/** The melee Strike the barbarian would swing now. */
function primaryStrike(actor, strikes) {
    return strikes.find((s) => allowedNow(actor, s)) ?? strikes[0];
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function barbarianPlugin(cfg, strikes) {
    const brawlingSave = {
        id: "brawling-critical", kind: "save", dc: "class", save: "fortitude",
        effects: {
            failure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "end" } }],
            criticalFailure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "end" } }],
        },
    };
    const clearTransient = (owner) => {
        owner.effects = owner.effects.filter((e) => e.slug !== "superstition-caster" && e.slug !== "superstition-saves");
        stateOf(owner).current = null;
    };
    const cleaveFrom = (fight, owner, dead, depth) => {
        if (!isUp(owner)) return;
        const s = primaryStrike(owner, strikes);
        const next = foesOf(fight, owner).find((f) => distance(f, dead) <= 5 && withinReach(owner, f, s.reach ?? 5));
        if (!next) return;
        const r = strike(fight, owner, { action: { ...s, id: "cleave", feature: "cleave" }, targets: [next] }, { attacksMade: owner.attacksMade, reaction: true });
        if (cfg.greatCleave && depth < 6 && r && !isUp(next)) cleaveFrom(fight, owner, next, depth + 1);
    };
    return {
        id: "barbarian",
        on: {
            encounterStart: ({ fight, owner }) => {
                owner.memory.barbarian = freshState();
                if (!isUp(owner)) return;
                if (cfg.instinct === "giant") addCondition(owner, { slug: "clumsy", value: 1, source: null });
                if (cfg.furiousBully) addEffect(owner, { slug: "furious-bully", feature: "furious-bully", requiresEffect: "rage", modifiers: [{ domains: ["skill:athletics"], value: 2, type: "circumstance" }] }, null);
                startRage(fight, owner, cfg, { quick: true });
            },
            // brutal-bully.json (6th): while raging, a successful Disarm, Grapple, Reposition, Shove or Trip deals the Strength modifier in bludgeoning damage.
            check: ({ fight, owner, actor, target, action, degree }) => {
                if (actor !== owner || !cfg.brutalBully || !["grapple", "trip", "shove", "awesome-blow"].includes(action.id) || degree < SUCCESS || !stateOf(owner).raging || !isUp(target)) return;
                dealDamage(fight, { actor: owner, target, byType: new Map([["bludgeoning", Math.max(0, cfg.str)]]), physical: true, feature: "brutal-bully" });
            },
            // embrace-the-pain.json (12th, reaction): a creature in reach that damages the barbarian in melee is Grappled.
            damage: ({ fight, owner, actor, target }) => {
                if (!cfg.embrace || target !== owner || !actor || actor.side === owner.side || owner.reactionUsed || !isUp(owner) || !isUp(actor)) return;
                const used = actor.acting;
                if (used?.kind !== "strike" || isRanged(used) || distance(owner, actor) > 5) return;
                owner.reactionUsed = true;
                checkAction(fight, owner, { action: GRAPPLE, targets: [actor] });
            },
            downed: ({ owner, target }) => {
                if (target === owner) endRage(owner);
            },
            // shake-it-off.json (once a day): a failed save against a condition or adverse effect is rolled again and the better result stands.
            // perfect-clarity.json (reaction, 18th): a failed Will save is rolled again at +2 and the better result stands; the rage ends.
            rollRolled: ({ fight, owner, roller, rolled, kind, domains, degreeAt }) => {
                if (cfg.shakeItOff && roller === owner && kind === "save" && !owner.dayUsed.get("shake-it-off") && degreeAt(rolled.die) <= FAILURE) {
                    owner.dayUsed.set("shake-it-off", 1);
                    rolled.die = Math.max(rolled.die, fight.rng.die(20));
                    return;
                }
                if (!cfg.perfectClarity || roller !== owner || kind !== "save" || !domains?.includes("will") || owner.reactionUsed) return;
                if (!stateOf(owner).raging || degreeAt(rolled.die) > FAILURE) return;
                owner.reactionUsed = true;
                rolled.die = Math.max(rolled.die, Math.min(20, fight.rng.die(20) + 2));
                endRage(owner);
            },
            turnStart: ({ owner, actor }) => {
                if (actor !== owner) return;
                const m = stateOf(owner);
                m.myTurn = true;
                // Desperate Wrath (16th): at half Hit Points or less, +2 to attacks, −1 to AC and saves, while raging.
                if (cfg.desperateWrath) {
                    owner.effects = owner.effects.filter((e) => e.slug !== "desperate-wrath");
                    if (m.raging && owner.hp <= owner.maxHp / 2) {
                        addEffect(owner, { slug: "desperate-wrath", feature: "desperate-wrath", modifiers: [
                            { domains: ["attack"], value: 2, type: "circumstance" }, { domains: ["ac"], value: -1, type: "untyped" }, { domains: ["saving-throw"], value: -1, type: "untyped" },
                        ] }, owner.id);
                    }
                }
            },
            turnEnd: ({ fight, owner, actor }) => {
                if (actor !== owner) return;
                const m = stateOf(owner);
                if (m.thisTurnCalm && !m.raging) m.fullCalmTurn = true;
                m.myTurn = false;
                m.thisTurnCalm = !m.raging;
                clearTransient(owner);
                // Decay's rotting rage eats its own flesh at the end of each turn.
                if (cfg.rot && m.raging && isUp(owner)) dealDamage(fight, { actor: null, target: owner, byType: new Map([["untyped", cfg.rot]]) });
            },
            actionStart: ({ owner, actor, action, choice }) => {
                const m = stateOf(owner);
                m.current = { actor, action };
                if (actor === owner) {
                    m.lastMiss = m.thisMiss ?? false;
                    m.thisMiss = false;
                    m.prevHit = m.thisHit;
                    m.thisHit = null;
                    const target = choice?.targets?.[0];
                    if (cfg.instinct === "superstition" && m.raging && target && m.casters.has(target.id)) {
                        addEffect(owner, { slug: "superstition-caster", modifiers: [{ domains: ["melee-damage"], value: cfg.casterExtra, type: "untyped" }] }, null);
                    }
                } else if (actor.side !== owner.side && isSpell(action)) {
                    m.casters.add(actor.id);
                    if (cfg.instinct === "superstition" && m.raging) {
                        addEffect(owner, { slug: "superstition-saves", modifiers: [{ domains: ["saving-throw"], value: 2, type: "status" }] }, null);
                    }
                }
            },
            actionEnd: ({ owner }) => clearTransient(owner),
            actionDisrupted: ({ owner }) => clearTransient(owner),
            strike: ({ fight, owner, actor, target, action, degree }) => {
                const m = stateOf(owner);
                // Furious Vengeance (16th): an enemy in reach critically hits you in melee; Strike it.
                if (cfg.furiousVengeance && actor.side !== owner.side && target === owner && degree === CRITICAL_SUCCESS && !isRanged(action) && !owner.reactionUsed && isUp(owner)) {
                    const s = primaryStrike(owner, strikes);
                    if (withinReach(owner, actor, s.reach ?? 5)) {
                        owner.reactionUsed = true;
                        strike(fight, owner, { action: { ...s, id: "furious-vengeance", feature: "furious-vengeance" }, targets: [actor] }, { attacksMade: 0, reaction: true });
                    }
                }
                // come-and-get-me.json: a creature that hits the barbarian is off-guard to it until the end of its next turn; vengeful-strike.json (14th): it answers with a melee Strike
                // (a free action when the blow was a critical hit, else the reaction).
                if (cfg.comeAndGetMe && actor.side !== owner.side && target === owner && degree >= SUCCESS && owner.effects.some((e) => e.slug === "come-and-get-me") && isUp(actor)) {
                    addCondition(actor, { slug: "off-guard", source: owner.id, feature: "come-and-get-me", expiry: { of: owner.id, phase: "end", turns: 2 } });
                    owner.memory.marked = new Set([...(owner.memory.marked ?? []), actor.id]);
                    if (cfg.vengeful && !isRanged(action) && distance(owner, actor) <= 5 && isUp(owner) && (degree === CRITICAL_SUCCESS || !owner.reactionUsed)) {
                        if (degree !== CRITICAL_SUCCESS) owner.reactionUsed = true;
                        strike(fight, owner, { action: { ...primaryStrike(owner, strikes), id: "vengeful-strike", feature: "vengeful-strike" }, targets: [actor] }, { attacksMade: 0, reaction: true });
                    }
                }
                if (actor !== owner) return;
                if (actor === owner && cfg.comeAndGetMe && degree >= SUCCESS && owner.memory.marked?.has(target.id)) owner.temp = Math.max(owner.temp, Math.max(0, cfg.con) * (degree === CRITICAL_SUCCESS ? 2 : 1));
                // tangle-of-battle.json (10th, reaction): a critical hit on an adjacent enemy lets the barbarian Grapple it.
                if (cfg.tangle && degree === CRITICAL_SUCCESS && !isRanged(action) && !owner.reactionUsed && isUp(target) && distance(owner, target) <= 5) {
                    owner.reactionUsed = true;
                    checkAction(fight, owner, { action: GRAPPLE, targets: [target] });
                }
                owner.effects = owner.effects.filter((e) => e.slug !== "mighty-rage");
                if (!isRanged(action)) {
                    if (degree >= SUCCESS) m.thisHit = target;
                    else m.thisMiss = true;
                }
                // Bloodrager's blood rage: persistent bleed on a physical hit (the higher of two bleeds stays).
                if (cfg.bleed && m.raging && degree >= SUCCESS && isUp(target)) {
                    const held = target.persistent.find((p) => p.type === "bleed" && p.source === owner.id);
                    if (!held) target.persistent.push({ formula: String(cfg.bleed), type: "bleed", source: owner.id, feature: "blood-rage" });
                }
                // Cleave (6th): a melee Strike drops a foe; Strike one beside it (Great Cleave: on while they drop).
                if (cfg.cleave && !isRanged(action) && target && !isUp(target) && !owner.reactionUsed && isUp(owner)) {
                    owner.reactionUsed = true;
                    cleaveFrom(fight, owner, target, 0);
                }
                if (degree !== CRITICAL_SUCCESS || !target || target.dead || target.hp <= 0) return;
                const melee = !isRanged(action);
                if (melee && m.raging && cfg.level >= LEVEL.brutality) {
                    if (action.group === "sword") applyEffects(fight, owner, target, [{ type: "condition", slug: "off-guard", duration: { turns: 1, phase: "start" } }]);
                    else if (action.group === "brawling") saveAction(fight, owner, { action: brawlingSave, targets: [target] });
                }
                // Brutal Critical (18th): one more weapon die, not doubled, and persistent bleed of two dice.
                if (melee && cfg.brutalCritical && isUp(target)) {
                    const faces = parseFormula(action.damage).dice[0]?.faces ?? 12;
                    dealDamage(fight, { actor: owner, target, byType: new Map([[action.type, rollFormula(`1d${faces}`, fight.rng)]]), crit: true, physical: true, feature: "brutal-critical" });
                    if (!target.dead) target.persistent.push({ formula: `2d${faces}`, type: "bleed", source: owner.id, feature: "brutal-critical" });
                }
            },
            beforeDamage: ({ fight, owner, actor, target, hit, crit, physical }) => {
                // come-and-get-me.json: damage rolls against the barbarian gain +2.
                if (cfg.comeAndGetMe && target === owner && actor && actor.side !== owner.side && owner.effects.some((e) => e.slug === "come-and-get-me")) hit.amount += 2;
                if (target !== owner || !actor || actor.side === owner.side) return;
                const m = stateOf(owner);
                const current = m.current?.actor === actor ? m.current.action : null;
                // Elemental rage's concealment and Spirits' Interference: a DC 5 flat check on ranged attacks.
                if (m.raging && current && isRanged(current) && (cfg.instinct === "elemental" || m.interference) && fight.rng.die(20) < 5) {
                    fight.telemetry.add(owner.seat, "mitigated", hit.amount, cfg.instinct === "elemental" ? "elemental-instinct" : "spirits-interference");
                    hit.amount = 0;
                    return;
                }
                // Scars of Steel (4th, once a day): a physical critical hit; resist Con + half level of it.
                if (cfg.scars && crit && physical && !owner.reactionUsed && !(owner.dayUsed.get("scars-of-steel") > 0)) {
                    owner.reactionUsed = true;
                    owner.dayUsed.set("scars-of-steel", 1);
                    const prevented = Math.min(hit.amount, cfg.scars);
                    hit.amount -= prevented;
                    fight.telemetry.add(owner.seat, "mitigated", prevented, "scars-of-steel");
                }
                // Superstition's Raging Resistance applies to all damage from spells.
                if (cfg.instinct === "superstition" && cfg.resistance && m.raging && current && isSpell(current)) {
                    const prevented = Math.min(hit.amount, cfg.resistance);
                    hit.amount -= prevented;
                    fight.telemetry.add(owner.seat, "mitigated", prevented);
                }
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Actions                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

function rageAction(cfg) {
    return {
        id: "rage", kind: "custom", cost: 1, traits: ["barbarian", "concentrate", "emotion", "mental"], rage: "calm",
        candidates: (fight, actor) => (stateOf(actor).raging ? [] : [{ targets: [] }]),
        score: (fight, actor) => (stateOf(actor).tempReady ? cfg.tempHp : 0) + 3 * Math.max(1, threatPerAction(fight, actor)),
        run: (fight, actor) => startRage(fight, actor, cfg),
    };
}

/** A once-per-rage self action: `flag` on the barbarian's state, `run` its effect. */
function rageOnce({ id, flag, cost = 1, traits = [], score, run }) {
    return {
        id, kind: "custom", cost, traits: ["barbarian", "rage", ...traits], rage: "raging", feature: id,
        candidates: (fight, actor) => (stateOf(actor)[flag] ? [] : [{ targets: [] }]),
        score: (fight, actor, cand, state) => score(fight, actor, state),
        run: (fight, actor) => {
            stateOf(actor)[flag] = true;
            run?.(fight, actor);
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "barbarian" } = {}) {
    const instinct = INSTINCTS.includes(subclass) ? subclass : meta.defaultSubclass;
    const line = lineFor(instinct);
    const chosen = new Set();
    for (const l of FEAT_LEVELS) {
        if (l > level) continue;
        // Bloodrager Dedication fills the bloodrager's 2nd-level Slot.
        const pick = instinct === "bloodrager" && l === 2 ? "bloodrager-dedication" : (picks[l] === "instinct" ? INSTINCT_FEAT[instinct] : picks[l]) ?? line[l];
        if (pick && pick !== "none") chosen.add(pick);
    }
    // The fury instinct's bonus 1st-level feat: Raging Intimidation.
    if (instinct === "fury") chosen.add("raging-intimidation");
    for (const [f, needs] of Object.entries(AFTER)) if (chosen.has(f) && !chosen.has(needs)) chosen.delete(f);
    const has = (slug) => chosen.has(slug);
    const ownFeat = (slug, inst) => has(slug) && instinct === inst;

    const animalSkin = ownFeat("animal-skin", "animal");
    const heavy = has("invulnerable-rager") && !animalSkin;
    const c = chassisFor(SLUG, {
        level, key: "str",
        attributes: { str: "key", con: "high", dex: "mid", wis: "low", int: "dump", cha: "dump" },
        // Hide armor (+3, cap +2); full plate with Invulnerable Rager (+6, cap +0, heavy at the medium rank); Animal
        // Skin unarmored (expert, +2/+3 item while raging, cap +3).
        armor: animalSkin ? { category: "unarmored", item: 0, dexCap: 3 } : heavy ? { category: "medium", item: 6, dexCap: 0 } : { category: "medium", item: 3, dexCap: 2 },
        weapon: { category: instinct === "animal" ? "unarmed" : "martial" },
        overrides: animalSkin ? { armor: { 1: 1, 6: 2, 19: 3 } } : {},
    });

    const t = tier(level);
    const rage = RAGE_STEPS[instinct][t];
    const cfg = {
        level, instinct, rage,
        tempHp: level + c.attr.con,
        casterExtra: CASTER_EXTRA[t],
        animalSkin: animalSkin ? (level >= LEVEL.greaterJuggernaut ? 3 : 2) : 0,
        resistance: level >= LEVEL.ragingResistance ? 3 + c.attr.con : 0,
        brutalCritical: has("brutal-critical"),
        perfectClarity: has("perfect-clarity"),
        shakeItOff: has("shake-it-off"),
        rot: instinct === "decay" ? ROT[t] : 0,
        bleed: instinct === "bloodrager" ? BLEED[t] : 0,
        scouring: has("scouring-rage"),
        scars: has("scars-of-steel") ? c.attr.con + Math.floor(level / 2) : 0,
        cleave: has("cleave") || has("great-cleave"),
        greatCleave: has("great-cleave"),
        desperateWrath: has("desperate-wrath"),
        furiousVengeance: has("furious-vengeance"),
        brutalBully: has("brutal-bully"),
        awesomeBlow: has("awesome-blow"),
        comeAndGetMe: has("come-and-get-me"),
        vengeful: has("vengeful-strike"),
        str: c.attr.str,
        con: c.attr.con,
        tangle: has("tangle-of-battle"),
        embrace: has("embrace-the-pain"),
        furiousBully: has("furious-bully"),
        has, dragon: instinct === "dragon" && has("dragon-transformation"), athletics: skillModifier(c.attr.str, primarySkill(level), level), potency: runes.potency(level), dice: runes.strikingDice(level),
    };
    const thrower = (has("raging-thrower") || has("penetrating-projectile")) && instinct !== "animal";
    const basher = has("resounding-blow") && instinct !== "animal" && !thrower;

    // A barbarian who takes a maneuver feat fights with a one-handed weapon and a hand free to grab with (animal instinct always has one).
    const grappling = MANEUVER_FEATS.some((s) => has(s));
    const grappler = grappling && instinct !== "animal";
    // Strikes. Rage's damage is an effect while raging; the agile claw carries the other half off its own formula.
    const strikes = [];
    const stature = ownFeat("giants-stature", "giant");
    const lunge = has("giants-lunge");
    const reachVariants = (s) => {
        // Giant's Stature: reach 10 (Titan's Stature, 12th: 15) once spent; Giant's Lunge adds 5 until the rage ends.
        const out = [];
        const statureReach = has("titans-stature") && level >= 12 ? 15 : 10;
        for (const st of stature ? [false, true] : [null]) {
            for (const lg of lunge ? [false, true] : [null]) {
                const reach = (st ? statureReach : (s.reach ?? 5)) + (lg ? 5 : 0);
                out.push({ ...s, id: `${s.id}${st ? "-stature" : ""}${lg ? "-lunge" : ""}`, reach, ...(st != null ? { stature: st } : {}), ...(lg != null ? { lunge: lg } : {}) });
            }
        }
        return out;
    };
    if (instinct === "animal") {
        const step = level >= LEVEL.specialization;
        strikes.push(...reachVariants({ ...weaponStrike(c, { id: "jaws", die: step ? "d12" : "d10", type: has("brutal-crush") ? "bludgeoning" : "piercing", traits: ["unarmed"] }), group: "brawling", rage: "raging" }));
        strikes.push(...reachVariants({ ...weaponStrike(c, { id: "claw", die: step ? "d8" : "d6", type: "slashing", traits: ["unarmed", "agile"], bonusDamage: -(rage - Math.trunc(rage / 2)) }), group: "brawling", rage: "raging" }));
        strikes.push({ ...weaponStrike(c, { id: "fist", die: "d4", type: "bludgeoning", traits: ["unarmed", "agile", "nonlethal"] }), group: "brawling", rage: "calm" });
    } else {
        strikes.push(...reachVariants({ ...weaponStrike(c, thrower ? { id: "trident", name: "Trident", die: "d8", type: "piercing", traits: ["thrown-20"] } : basher ? { id: "maul", name: "Maul", die: "d12", type: "bludgeoning", traits: ["shove"] } : grappler ? { id: "longsword", die: "d8", type: "slashing", traits: ["versatile-p"] } : { id: "greatsword", name: instinct === "giant" ? "Large greatsword" : "greatsword", die: "d12", type: "slashing", traits: ["versatile-p"] }), group: thrower ? "spear" : basher ? "hammer" : "sword" }));
    }
    strikes.push(...extraStrikes(cfg, c));
    // The senses of the scent feats: the flat check against what is concealed or hidden is 2 easier (supernatural-senses.json, 4th), or none in melee (instinctive-strike.json, 8th).
    const keen = (s) => ({ ...s, ...(has("instinctive-strike") && !s.range ? { flatEase: 99 } : has("supernatural-senses") ? { flatEase: 2 } : {}) });
    if (has("instinctive-strike") || has("supernatural-senses")) strikes.splice(0, strikes.length, ...strikes.map(keen));
    // The bare Strike first: Reactive Strike swings the first melee Strike the policy allows.
    const pick = (actor) => primaryStrike(actor, strikes);
    const K = {
        stateOf, check: checkAction, reach: (actor) => primaryStrike(actor, strikes).reach ?? 5,
        grew: (fight, actor, size) => { if (has("towering-transformation")) towering(fight, actor, size); },
    };
    const actions = [...strikes, rageAction(cfg), ...extraActions(K, cfg, c, strikes, pick)];
    // annihilating-swing.json (20th, 2 actions): a melee Strike that ignores every resistance (a Slot option; the object rule is not played).
    if (has("annihilating-swing")) {
        const base = strikes.find((s) => s.id.startsWith("greatsword") || s.id.startsWith("longsword") || s.id.startsWith("jaws"));
        if (base) actions.push({ ...base, id: "annihilating-swing", name: "Annihilating Swing", feature: "annihilating-swing", cost: 2, ignoresResistance: [{ amount: Infinity, types: "all", immunity: 0 }] });
    }

    if (stature) {
        actions.push({
            id: "giants-stature", kind: "custom", cost: 1, traits: ["barbarian", "polymorph", "primal", "rage"], rage: "raging",
            candidates: (fight, actor) => (stateOf(actor).stature ? [] : [{ targets: [] }]),
            score: (fight, actor) => 2.5 * Math.max(1, threatPerAction(fight, actor)),
            run: (fight, actor) => {
                stateOf(actor).stature = true;
                addCondition(actor, { slug: "clumsy", value: 1, source: null });
                K.grew(fight, actor, has("titans-stature") && level >= 12 ? 2 : 1);
            },
        });
    }
    if (lunge) {
        actions.push({
            id: "giants-lunge", kind: "custom", cost: 1, traits: ["barbarian", "concentrate", "rage"], rage: "raging",
            candidates: (fight, actor) => (stateOf(actor).lunge ? [] : [{ targets: [] }]),
            score: (fight, actor) => 2 * Math.max(1, threatPerAction(fight, actor)),
            run: (fight, actor) => { stateOf(actor).lunge = true; },
        });
    }
    if (has("sudden-charge")) actions.push(suddenCharge(pick));
    if (has("predators-pounce") && (animalSkin || instinct === "animal")) actions.push(suddenCharge(pick, { id: "predators-pounce", strides: 1, cost: 1, traits: ["flourish", "rage"] }));
    if (has("swipe")) actions.push(swipe(pick));
    if (has("whirlwind-strike")) actions.push(whirlwind(pick));

    // Strike feats, built on whichever Strike is current (a variant for each Strike, gated with it).
    const forEach = (make) => strikes.filter((s) => s.rage !== "calm" && !s.range).map(make);
    if (has("intimidating-strike")) {
        actions.push(...forEach((s) => variant(s, { id: `intimidating-strike:${s.id}`, feature: "intimidating-strike", cost: 2, traits: ["emotion", "fear", "mental"], onHit: [{ type: "condition", slug: "frightened", value: 1 }], onCrit: [{ type: "condition", slug: "frightened", value: 2 }] })));
    }
    // vicious-evisceration.json (18th, 2 actions): a melee Strike; a hit that deals damage drains the foe 1 (2 on a critical).
    if (has("vicious-evisceration")) {
        actions.push(...forEach((s) => variant(s, { id: `vicious-evisceration:${s.id}`, feature: "vicious-evisceration", cost: 2, traits: ["rage"], onHit: [{ type: "condition", slug: "drained", value: 1 }], onCrit: [{ type: "condition", slug: "drained", value: 2 }] })));
    }
    // come-and-get-me.json (10th, 1 action): until the rage ends the barbarian is off-guard and damage against it is +2; a creature that hits it is off-guard to it a turn, and a hit on such a creature gives temporary Hit Points.
    if (has("come-and-get-me")) {
        actions.push({
            id: "come-and-get-me", kind: "custom", cost: 1, traits: ["barbarian", "rage"], rage: "raging", feature: "come-and-get-me",
            candidates: (fight, actor) => (stateOf(actor).raging && !actor.effects.some((e) => e.slug === "come-and-get-me") && foesOf(fight, actor).some(isUp) ? [{ targets: [actor] }] : []),
            score: (fight, actor) => 0.2,
            run: (fight, actor) => addEffect(actor, { slug: "come-and-get-me", feature: "come-and-get-me", modifiers: [{ domains: ["ac"], value: -2, type: "circumstance" }], takesMore: 2, requiresEffect: "rage" }, actor.id),
        });
    }
    // sunder-spell.json (12th, 2 actions): a melee Strike; a hit counteracts a spell on the target, at half the level, the attack roll as the check (read as the Strike's bonus + 10).
    // sunder-enchantment.json (14th) adds a magic item to break: the Roster's creatures carry none.
    if (has("sunder-spell")) {
        const rank = Math.ceil(level / 2);
        actions.push(...forEach((s) => strikeThen(s, { id: `sunder-spell:${s.id}`, feature: "sunder-spell", cost: 2 }, (fight, actor, target, result) => {
            if (result?.degree >= SUCCESS && isUp(target)) counteractBest(fight, actor, { modifier: s.attack + 10, rank, on: target });
        }, (fight, actor, target) => counteractValue(fight, actor, { modifier: s.attack + 10, rank, on: target }) - 0.6 * scoreOf(fight, actor, { action: s, targets: [target] }, { actionsLeft: 2, attacksMade: 0 }))));
    }
    if (has("follow-up-assault")) {
        // Follow-up Assault: after a missed melee Strike, again with backswing (+1) and forceful (+1 per die).
        actions.push(...forEach((s) => variant(s, { id: `follow-up-assault:${s.id}`, feature: "follow-up-assault", traits: ["rage"], attack: 1, flat: diceOf(s), needs: (actor) => stateOf(actor).lastMiss || stateOf(actor).thisMiss })));
    }
    if (has("furious-finish")) {
        // Furious Finish: a circumstance bonus to damage of the rounds left in the rage (at most 10); the rage ends,
        // fatigued after. Its worth is docked the rage it throws away, so it waits for a blow that finishes.
        actions.push(...forEach((s) => strikeThen(s, { id: `furious-finish:${s.id}`, feature: "furious-finish", traits: ["rage"], flat: 5 }, (fight, actor) => {
            endRage(actor);
            addEffect(actor, { slug: "fatigued", feature: "furious-finish", modifiers: [{ domains: ["ac", "saving-throw"], value: -1, type: "status" }] }, actor.id);
        }, () => -3 * rage)));
    }
    // mage-hunter.json (6th, 2 actions, superstition): a melee Strike at a creature seen casting; a hit leaves it Stupefied 1 (2 on a critical hit) until the start of the barbarian's next turn.
    if (has("mage-hunter")) {
        const stup = (n) => ({ type: "effect", effect: { slug: "stupefied", modifiers: [{ domains: ["spell-dc", "spell-attack"], value: -n, type: "status" }], duration: { turns: 1, phase: "start" } } });
        actions.push(...forEach((s) => strikeThen(s, { id: `mage-hunter:${s.id}`, feature: "mage-hunter", cost: 2, traits: ["rage"], needs: (actor, tgt) => !!tgt.spec.spellDC }, (fight, actor, target, result) => {
            if (result?.degree >= SUCCESS && isUp(target)) applyEffects(fight, actor, target, [stup(result.degree === CRITICAL_SUCCESS ? 2 : 1)], "mage-hunter");
        }, (fight, actor, target) => 0.6 * threatPerAction(fight, target))));
    }
    // inner-strength.json (6th, spirit): 1 action, enfeebled lowers by 1.
    if (has("inner-strength")) {
        actions.push({
            id: "inner-strength", name: "Inner Strength", feature: "inner-strength", kind: "custom", cost: 1, traits: ["concentrate", "rage"], rage: "raging",
            candidates: (fight, actor) => ((actor.conditions.get("enfeebled")?.value ?? 0) > 0 ? [{ targets: [actor] }] : []),
            score: (fight, actor) => 1.5 * (actor.conditions.get("enfeebled")?.value ?? 0) * 2,
            run: (fight, actor) => { const e = actor.conditions.get("enfeebled"); e.value -= 1; if (e.value <= 0) actor.conditions.delete("enfeebled"); },
        });
    }
    if (has("silencing-strike")) {
        const silence = {
            id: "silencing-strike-save", feature: "silencing-strike", kind: "save", dc: "class", save: "fortitude", incapacitation: true, rank: Math.ceil(level / 2),
            effects: { failure: [{ type: "condition", slug: "stunned", value: 1 }], criticalFailure: [{ type: "condition", slug: "stunned", value: 3 }] },
        };
        actions.push(...forEach((s) => strikeThen(s, { id: `silencing-strike:${s.id}`, feature: "silencing-strike", traits: ["incapacitation", "rage"] }, (fight, actor, target, result) => {
            if (result?.degree >= SUCCESS && isUp(target)) saveAction(fight, actor, { action: silence, targets: [target] });
        }, (fight, actor, target) => 0.5 * Math.max(1, threatPerAction(fight, target)))));
    }
    if (has("knockback")) {
        actions.push({
            id: "knockback", kind: "custom", cost: 1, traits: ["barbarian", "rage"], rage: "raging", feature: "knockback",
            candidates: (fight, actor) => {
                const t = stateOf(actor).thisHit;
                return t && isUp(t) ? [{ targets: [t] }] : [];
            },
            score: (fight, actor, cand) => 0.4 * Math.max(1, threatPerAction(fight, cand.targets[0])),
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                // awesome-blow.json (14th): Athletics against Fortitude; a success Shoves and Trips as well, else the plain Knockback.
                if (cfg.awesomeBlow) {
                    const r = checkAction(fight, actor, { action: AWESOME_BLOW, targets: [t] });
                    if (r && r.degree >= SUCCESS) return;
                }
                applyEffects(fight, actor, t, [{ type: "push", feet: 5 }], "knockback");
            },
        });
    }
    if (grappling) {
        // grapple.json and trip.json (Athletics): a grabbed foe is off-guard and cannot move; a critical Grapple restrains it. Both until the end of the barbarian's next turn.
        actions.push(GRAPPLE, { ...tripCheck("trip"), reach: 5 });
    }
    // thrash.json (8th): a grabbed or restrained foe takes the Strength modifier, the weapon specialization damage and the rage damage, basic Fortitude against the class DC.
    // collateral-thrash.json (16th): another enemy beside the foe takes it too (basic Reflex); whirlwind-toss.json (18th): every enemy beside the barbarian does,
    // and the foe is thrown 10 feet, prone, and let go.
    if (has("thrash")) {
        const held = (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && ["grabbed", "restrained"].some((s) => f.conditions.get(s)?.source === actor.id));
        const amount = flatOf(strikes[0]) + rage;
        const thrash = { id: "thrash", feature: "thrash", kind: "save", dc: "class", save: "fortitude", basic: true, damage: String(amount), type: "bludgeoning", traits: ["barbarian", "rage"] };
        const spill = { ...thrash, id: "collateral-thrash", feature: "collateral-thrash", save: "reflex" };
        const toss = has("whirlwind-toss");
        const beside = (fight, actor, f) => (toss ? foesOf(fight, actor).filter((o) => o !== f && isUp(o) && distance(actor, o) <= 5) : has("collateral-thrash") ? foesOf(fight, actor).filter((o) => o !== f && isUp(o) && distance(f, o) <= 5) : []);
        actions.push({
            id: "thrash", kind: "custom", cost: 1, traits: ["barbarian", "rage"], rage: "raging", feature: "thrash",
            candidates: (fight, actor) => held(fight, actor).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: thrash, targets: cand.targets }, state) + beside(fight, actor, cand.targets[0]).reduce((s, o) => s + scoreOf(fight, actor, { action: spill, targets: [o] }, state), 0),
            run: (fight, actor, choice) => {
                const f = choice.targets[0];
                const others = beside(fight, actor, f);
                saveAction(fight, actor, { action: thrash, targets: [f] });
                if (others.length) saveAction(fight, actor, { action: spill, targets: others });
                if (toss && isUp(f)) {
                    f.conditions.delete("grabbed");
                    f.conditions.delete("restrained");
                    applyEffects(fight, actor, f, [{ type: "push", feet: 10 }, { type: "condition", slug: "prone" }], "whirlwind-toss");
                }
            },
        });
    }
    // furious-grab.json (12th, rage): after a successful Strike, the foe it hit is grabbed as if by a successful Grapple.
    if (has("furious-grab")) {
        actions.push({
            id: "furious-grab", kind: "custom", cost: 1, traits: ["barbarian", "rage"], rage: "raging", feature: "furious-grab",
            candidates: (fight, actor) => {
                const t = stateOf(actor).thisHit;
                return t && isUp(t) && !t.conditions.has("grabbed") && !t.conditions.has("restrained") ? [{ targets: [t] }] : [];
            },
            score: (fight, actor, cand) => effectValue(fight, actor, cand.targets[0], { type: "condition", slug: "grabbed", duration: { turns: 2 } }) + 0.5,
            run: (fight, actor, choice) => applyEffects(fight, actor, choice.targets[0], [{ type: "condition", slug: "grabbed", duration: UNTIL_NEXT }], "furious-grab"),
        });
    }
    if (ownFeat("dragons-rage-breath", "dragon")) {
        // Dragon's Rage Breath (6th): a 30-foot cone of (level)d6, basic Reflex against class DC, once per 10 minutes.
        actions.push({
            id: "dragons-rage-breath", kind: "save", cost: 2, dc: "class", save: "reflex", basic: true,
            damage: `${level}d6`, type: "fire", area: { type: "cone", size: 30 },
            traits: ["barbarian", "concentrate", "rage", "primal"], rage: "raging", frequency: { per: "encounter", max: 1 },
        });
    }
    if (ownFeat("elemental-explosion", "elemental")) {
        // Elemental Explosion (6th): a 15-foot emanation of (level)d8, basic Reflex, once per Rage.
        actions.push({
            id: "elemental-explosion", kind: "save", cost: 2, dc: "class", save: "reflex", basic: true,
            damage: `${level}d8`, type: "fire", area: { type: "emanation", size: 15 },
            traits: ["barbarian", "concentrate", "primal", "rage"], rage: "raging", frequency: { per: "encounter", max: 1 },
        });
    }
    if (ownFeat("spirits-interference", "spirit")) {
        actions.push(rageOnce({ id: "spirits-interference", flag: "interference", traits: ["divine"],
            score: (fight, actor) => (foesOf(fight, actor).some((f) => f.spec.actions.some(isRanged)) ? 1.2 * Math.max(1, threatPerAction(fight, actor)) : 0) }));
    }
    if (has("spirits-wrath")) {
        // Spirit's Wrath (12th): a wisp's attack within 120 feet — martial proficiency + Str + 2 item, 4d8 + Con spirit,
        // a critical hit frightens 1. It uses and counts toward the multiple attack penalty.
        actions.push({
            id: "spirits-wrath", kind: "strike", attack: c.weaponProf + c.attr.str + 2, damage: `4d8+${c.attr.con}`, type: "spirit", range: 120,
            traits: ["barbarian", "concentrate", "rage"], rage: "raging", onCrit: [{ type: "condition", slug: "frightened", value: 1 }],
        });
    }
    if (has("renewed-vigor")) {
        // Renewed Vigor (8th): half the level + Con temporary Hit Points, or level + Con after an attack this turn.
        actions.push({
            id: "renewed-vigor", kind: "custom", cost: 1, traits: ["barbarian", "concentrate", "rage"], rage: "raging", feature: "renewed-vigor",
            candidates: (fight, actor) => [{ targets: [] }],
            score: (fight, actor, cand, state) => Math.max(0, (state.attacksMade > 0 ? level : Math.floor(level / 2)) + c.attr.con - actor.temp) * 0.5,
            run: (fight, actor) => { actor.temp = Math.max(actor.temp, (actor.attacksMade > 0 ? level : Math.floor(level / 2)) + c.attr.con); },
        });
    }
    if (has("share-rage")) {
        // Share Rage (8th): one ally within 30 feet gains Rage's effects (Contagious Rage, 20th: any number of times).
        const contagious = has("contagious-rage");
        actions.push({
            id: "share-rage", kind: "custom", cost: 1, traits: ["auditory", "barbarian", "rage", "visual"], rage: "raging", feature: "share-rage",
            candidates: (fight, actor) => {
                if (stateOf(actor).shared && !contagious) return [];
                return alliesOf(fight, actor, false).filter((a) => isUp(a) && distance(actor, a) <= 30 && !a.effects.some((e) => e.slug === "shared-rage") && a.spec.actions.some((x) => x.kind === "strike" && !isRanged(x)))
                    .map((a) => ({ targets: [a] }));
            },
            score: (fight, actor, cand) => 3 + 0.3 * (cand.targets[0].level + 3),
            run: (fight, actor, choice) => {
                stateOf(actor).shared = true;
                const a = choice.targets[0];
                a.temp = Math.max(a.temp, a.level + 3);
                addEffect(a, { slug: "shared-rage", feature: "share-rage", modifiers: [{ domains: ["melee-damage"], value: contagious ? rage : 2, type: "untyped" }] }, actor.id);
            },
        });
    }
    const intimidation = skillModifier(c.attr.cha, secondarySkill(level), level);
    const demoralize = {
        id: "demoralize", kind: "check", skill: "intimidation", against: "will", range: 30, oncePerTarget: true,
        traits: ["auditory", "concentrate", "emotion", "fear", "mental"], rageAllowed: true,
        effects: { criticalSuccess: [{ type: "condition", slug: "frightened", value: 2 }], success: [{ type: "condition", slug: "frightened", value: 1 }] },
    };
    if (has("raging-intimidation")) actions.push(demoralize);
    if (has("terrifying-howl")) {
        // Terrifying Howl (10th): Demoralize every enemy within 30 feet.
        actions.push({
            id: "terrifying-howl", kind: "custom", cost: 1, traits: ["auditory", "barbarian", "rage"], rage: "raging", feature: "terrifying-howl",
            candidates: (fight, actor) => {
                const near = foesOf(fight, actor).filter((f) => distance(actor, f) <= 30 && !f.immuneTo.has(`terrifying-howl:${actor.id}`));
                return near.length ? [{ targets: near }] : [];
            },
            score: (fight, actor, cand) => cand.targets.reduce((s, f) => s + 0.12 * Math.max(1, threatPerAction(fight, f)) * 3, 0),
            run: (fight, actor, choice) => {
                for (const f of choice.targets) {
                    checkAction(fight, actor, { action: { ...demoralize, id: "terrifying-howl", feature: "terrifying-howl", oncePerTarget: false }, targets: [f] });
                    f.immuneTo.add(`terrifying-howl:${actor.id}`);
                }
            },
        });
    }
    if (has("unbalancing-sweep")) {
        // Unbalancing Sweep (12th): Trip up to three enemies in reach, all at the penalty it began with.
        const trip = tripCheck("unbalancing-sweep");
        actions.push({
            id: "unbalancing-sweep", kind: "custom", cost: 3, traits: ["barbarian", "flourish", "attack"], attacksCounted: 3, feature: "unbalancing-sweep",
            candidates: (fight, actor) => {
                const s = pick(actor);
                const near = foesOf(fight, actor).filter((f) => withinReach(actor, f, s.reach ?? 5) && !has2(f, "prone"));
                return near.length >= 2 ? [{ targets: near.slice(0, 3) }] : [];
            },
            score: (fight, actor, cand) => cand.targets.reduce((s, f) => s + 0.5 * Math.max(1, threatPerAction(fight, f)), 0),
            run: (fight, actor, choice) => {
                const made = actor.attacksMade;
                for (const f of choice.targets) {
                    actor.attacksMade = made;
                    if (isUp(f)) checkAction(fight, actor, { action: trip, targets: [f] });
                }
                actor.attacksMade = made + choice.targets.length;
            },
        });
    }
    const reactive = has("reactive-strike");

    const resists = cfg.resistance ? Object.fromEntries(RESISTS[instinct].map((type) => [type, cfg.resistance])) : {};
    const weaknesses = cfg.resistance && instinct === "ligneous" ? { fire: 3 + c.attr.con } : {};
    const speed = 25 + (level >= LEVEL.footfalls ? 10 : 0) - (instinct === "ligneous" ? 10 : 0);
    return {
        id: seat, name: "Barbarian", side: "party", level, subclass: instinct,
        hp: c.hp, ac: c.ac,
        // Furious Footfalls: +5 status to Speed from 3rd, +10 while raging (and a barbarian is raging from initiative);
        // ligneous rage's bark costs 10 feet.
        speed,
        perception: c.perception, saves: c.saves, classDC: c.classDC,
        skills: { athletics: skillModifier(c.attr.str, primarySkill(level), level), intimidation },
        saveAdjustments: saveAdjustmentsAt(SLUG, level),
        // draconic-arrogance.json: +2 status to saves against emotion effects while raging (the barbarian is raging from initiative).
        ...(has("draconic-arrogance") ? { saveBonuses: [{ value: 2, type: "status", vs: "emotion" }] } : {}),
        // devastator.json (19th): melee Strikes ignore up to 10 resistance to the physical damage they deal.
        ...(level >= 19 ? { ignoresResistance: [{ amount: 10, types: "physical", when: "melee-strike" }] } : {}),
        ...(Object.keys(resists).length || Object.keys(weaknesses).length ? { iwr: { resistances: resists, weaknesses } } : {}),
        reactions: reactive ? ["reactive-strike"] : [],
        actions,
        plugins: [barbarianPlugin(cfg, strikes), martialPlugin({}), ...(WATCHES.some(has) ? [extraPlugin(K, cfg)] : [])],
        policy: { score: (cand, { actor, state }) => (allowedNow(actor, cand.action, cand.targets?.[0], state) ? undefined : 0) },
        coverage: { modelled: [`${instinct} instinct`, ...[...chosen].filter((s) => ALL_PLAYED.includes(s))], unmodelled: [] },
    };
}

const has2 = (c, slug) => c.conditions.has(slug);
/** The feats of barbarian/extras.mjs that answer something, or leave something behind. */
const WATCHES = ["elemental-evolution", "no-escape", "impaling-thrust", "meditate-on-this", "animalistic-brutality", "creature-comforts", "dragon-transformation"];
