/**
 * Barbarian (Player Core 2): a two-handed raging striker, one spec per remaster instinct (animal, dragon, fury,
 * giant, spirit, superstition — the six `barbarian-instinct` features published in Player Core 2).
 *
 * What moves combat numbers, and where it comes from in pf2e's packs:
 *
 * - **Rage** (`actions/class/barbarian/rage.json`, `feat-effects/effect-rage.json`): temporary Hit Points equal to
 *   level + Constitution, +2 damage on melee Strikes (halved, truncated, when agile), no concentrate actions unless
 *   they also have the rage trait. The remaster Rage has **no AC penalty**: neither file carries an AC modifier.
 *   Rage ends when the barbarian falls unconscious; Rage again in the same fight gives no temporary Hit Points
 *   (the 1-minute immunity) unless Revitalizing Rage (17th) and a full turn spent out of rage.
 * - **Quick-Tempered** (`actions/class/barbarian/quick-tempered.json`): Rage as a free action on rolling initiative,
 *   in anything but heavy armor. Modelled on `encounterStart`, so every fight opens raging; a `custom` Rage action
 *   covers the re-Rage after being revived.
 * - **Instinct rage damage** (each instinct's `AdjustModifier` on the `rage` slug, evaluated for the level here):
 *     fury 3 / 7 (7th) / 13 (Greater Weapon Specialization, 15th)        `class-features/fury-instinct.json`
 *     giant, with its larger weapon, 6 / 10 / 18                          `class-features/giant-instinct.json`
 *     dragon, draconic rage, 4 / 8 / 16                                    `class-features/dragon-instinct.json`
 *     spirit, spirit rage, 3 / 7 / 13                                      `class-features/spirit-instinct.json`
 *     superstition 3 / 7 / 13, or 4 / 8 / 16 against a witnessed caster   `class-features/superstition-instinct.json`
 *     animal, its own attacks, 2 / 5 / 12, and one die step up at 7th     `class-features/animal-instinct.json`
 * - **Instinct abilities**: the giant's clumsy 1 from the larger weapon; the animal's jaws and claw (bear) while
 *   raging, no weapons; superstition's +2 status to saves against magic and its once-per-10-minutes heal equal to
 *   the Rage temporary Hit Points; draconic and spirit rage's damage *type* (see the approximations).
 * - **Furious Footfalls** (3rd, `class-features/furious-footfalls.json`): +5 status to Speed, +10 while raging.
 * - **Brutality** (5th, `class-features/brutality.json`): critical specialization while raging — the sword's off-guard
 *   until the start of your next turn, the brawling group's Fortitude save against slowed 1.
 * - **Weapon Specialization** (7th) and **Greater Weapon Specialization** (15th): the chassis's own.
 * - **Juggernaut**, **Greater Juggernaut**, **Indomitable Will**: `saveAdjustmentsAt` from the snapshot.
 * - **Raging Resistance** (9th, `class-features/instinct.json`: 3 + Constitution) to each instinct's types.
 * - **Mighty Rage** (11th, `class-features/mighty-rage.json`): after Quick-Tempered, the first Strike of the first
 *   turn adds the Rage damage again.
 * - **Revitalizing Rage** (17th), as above. **Devastator** (19th) ignores 10 physical resistance — a no-op against
 *   the benchmark's enemies, which have no resistances.
 *
 * The Default line (class feats, `feats/class/...`): Sudden Charge (1st), Swipe (4th), the instinct's 6th-level feat
 * (Giant's Stature, Animal Skin, Dragon's Rage Breath; none that moves numbers for fury, spirit or superstition),
 * Titan's Stature (12th, giant), Brutal Critical (18th). The fury instinct's bonus 1st-level feat is Raging
 * Intimidation, which lets it Demoralize while raging. Weapon: a greatsword (sword group), built Large for the giant;
 * the animal instinct is a bear. Hide armor until Animal Skin replaces it.
 *
 * Approximations (the engine has no seat for these): rage damage is an untyped `melee-damage` effect, so it lands on
 * the weapon's damage type even when draconic or spirit rage would change it (the benchmark's enemies have no
 * resistances or weaknesses, so the number is the same); Raging Resistance is a standing resistance on the spec, so
 * it also applies in the rare moments out of rage; Swipe rolls its two targets apart rather than one roll and one
 * damage; Sudden Charge's two Strides are paid for with Reactive Strikes like any Stride.
 */
import { weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, has } from "../rules/conditions.mjs";
import { parseFormula, rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS } from "../rules/degree.mjs";
import { applyEffects, dealDamage, heal, offerReactiveStrikes, saveAction, strike, stride, traitsOf } from "../engine/actions.mjs";
import { distance, foesOf, isUp } from "../engine/state.mjs";
import { scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { chassisFor, featureLevel, primarySkill, saveAdjustmentsAt, secondarySkill, skillModifier } from "./paizo.mjs";

export const meta = {
    id: "barbarian",
    catalogue: { class: "barbarian" },
    name: "Barbarian",
    subclasses: ["animal", "dragon", "fury", "giant", "spirit", "superstition"],
    defaultSubclass: "giant",
    slots: {
        1: ["sudden-charge", "raging-intimidation"],
        4: ["swipe", "none"],
        6: ["instinct", "none"],
        18: ["brutal-critical", "none"],
    },
};

const SLUG = "barbarian";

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

/** An instinct's Rage damage at a level: base, from the specialization ability (7th), from greater (15th). */
const RAGE_STEPS = {
    fury: [3, 7, 13],
    giant: [6, 10, 18],
    dragon: [4, 8, 16],
    spirit: [3, 7, 13],
    superstition: [3, 7, 13],
    animal: [2, 5, 12],
};
/** Superstition's extra against a creature seen Casting a Spell: 4/8/16 less 3/7/13. */
const CASTER_EXTRA = [1, 1, 3];

/** Raging Resistance's damage types per instinct (giant's energy choice: fire; dragon: a cinder dragon, fire). */
const RESISTS = {
    animal: ["piercing", "slashing"],
    dragon: ["piercing", "fire"],
    fury: ["bludgeoning", "piercing", "slashing"],
    giant: ["bludgeoning", "fire"],
    spirit: ["void"],
    superstition: [],
};

const tier = (level) => (level >= LEVEL.greaterSpecialization ? 2 : level >= LEVEL.specialization ? 1 : 0);

/** A spell an enemy casts, for superstition: the benchmark spellcaster's ray and area, or anything tagged a spell. */
function isSpell(action) {
    return (action?.traits ?? []).includes("spell") || /^spell-|^area-blast$/.test(action?.id ?? "");
}

/** The barbarian's state for this fight, on the combatant (specs are shared between trials). */
function stateOf(actor) {
    return (actor.memory.barbarian ??= freshState());
}

function freshState() {
    return { raging: false, tempReady: true, stature: false, flourished: false, myTurn: false, thisTurnCalm: false, fullCalmTurn: false, casters: new Set(), current: null, healedThisFight: false };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Rage                                                                                             */
/* ------------------------------------------------------------------------------------------------ */

function startRage(fight, actor, cfg, { quick = false } = {}) {
    const m = stateOf(actor);
    m.raging = true;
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
    // Superstitious Resilience: regain Hit Points equal to the temporary Hit Points gained, once per 10 minutes —
    // once per fight, since the day rests 10 minutes between them.
    if (cfg.instinct === "superstition" && gained > 0 && !m.healedThisFight) {
        m.healedThisFight = true;
        heal(fight, actor, actor, gained);
    }
    // Mighty Rage: after Quick-Tempered, the first Strike of the first turn adds the Rage damage again.
    if (quick && cfg.level >= LEVEL.mightyRage) {
        addEffect(actor, {
            slug: "mighty-rage",
            modifiers: [{ domains: ["melee-damage"], value: cfg.rage, type: "untyped" }],
            expiry: { of: actor.id, phase: "end", turns: 1 },
        }, null);
    }
}

function endRage(actor) {
    const m = stateOf(actor);
    m.raging = false;
    m.stature = false;
    // Revitalizing Rage counts full turns out of rage: a turn already under way when rage ends is not one.
    m.thisTurnCalm = !m.myTurn;
    actor.temp = 0;
    actor.effects = actor.effects.filter((e) => !["rage", "animal-skin", "mighty-rage", "superstition-caster"].includes(e.slug));
}

/** Whether the policy may take `action` now: rage gates, the concentrate restriction, one flourish a turn. */
function allowedNow(actor, action) {
    const m = stateOf(actor);
    const needs = action.needs;
    if (needs === "raging" && !m.raging) return false;
    if (needs === "calm" && m.raging) return false;
    if (needs === "stature" && !m.stature) return false;
    if (needs === "no-stature" && m.stature) return false;
    const traits = traitsOf(action);
    if (m.raging && traits.has("concentrate") && !traits.has("rage") && !action.rageAllowed) return false;
    if (traits.has("flourish") && m.flourished) return false;
    return true;
}

/** The melee Strike the barbarian would swing now. */
function primaryStrike(actor, strikes) {
    return strikes.find((s) => allowedNow(actor, s)) ?? strikes[0];
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin: Quick-Tempered, rage's end, Brutality, Mighty Rage, Brutal Critical, superstition    */
/* ------------------------------------------------------------------------------------------------ */

function barbarianPlugin(cfg) {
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
    return {
        id: "barbarian",
        on: {
            encounterStart: ({ fight, owner }) => {
                owner.memory.barbarian = freshState();
                if (!isUp(owner)) return;
                // Titan Mauler: the larger weapon's clumsy 1, which nothing removes while it is wielded.
                if (cfg.instinct === "giant") addCondition(owner, { slug: "clumsy", value: 1, source: null });
                // Quick-Tempered: Rage as a free action on rolling initiative (medium armor, so allowed).
                startRage(fight, owner, cfg, { quick: true });
            },
            downed: ({ owner, target }) => {
                if (target === owner) endRage(owner);
            },
            turnStart: ({ owner, actor }) => {
                if (actor !== owner) return;
                const m = stateOf(owner);
                m.myTurn = true;
                m.flourished = false;
            },
            turnEnd: ({ owner, actor }) => {
                if (actor !== owner) return;
                // turnStart is not emitted for an unconscious barbarian, so the next turn's footing is set here.
                const m = stateOf(owner);
                if (m.thisTurnCalm && !m.raging) m.fullCalmTurn = true;
                m.myTurn = false;
                m.thisTurnCalm = !m.raging;
                clearTransient(owner);
            },
            actionStart: ({ owner, actor, action, choice }) => {
                const m = stateOf(owner);
                m.current = { actor, action };
                if (actor === owner) {
                    if (traitsOf(action).has("flourish")) m.flourished = true;
                    // Superstition's higher Rage damage against a creature it has seen Cast a Spell.
                    const target = choice?.targets?.[0];
                    if (cfg.instinct === "superstition" && m.raging && target && m.casters.has(target.id)) {
                        addEffect(owner, { slug: "superstition-caster", modifiers: [{ domains: ["melee-damage"], value: cfg.casterExtra, type: "untyped" }] }, null);
                    }
                } else if (actor.side !== owner.side && isSpell(action)) {
                    m.casters.add(actor.id);
                    // Superstitious Resilience: +2 status to saves against magic while raging.
                    if (cfg.instinct === "superstition" && m.raging) {
                        addEffect(owner, { slug: "superstition-saves", modifiers: [{ domains: ["saving-throw"], value: 2, type: "status" }] }, null);
                    }
                }
            },
            actionEnd: ({ owner }) => clearTransient(owner),
            actionDisrupted: ({ owner }) => clearTransient(owner),
            strike: ({ fight, owner, actor, target, action, degree }) => {
                if (actor !== owner) return;
                const m = stateOf(owner);
                owner.effects = owner.effects.filter((e) => e.slug !== "mighty-rage");
                if (degree !== CRITICAL_SUCCESS || !target || target.dead || target.hp <= 0) return;
                const melee = !action.range;
                // Brutality: critical specialization while raging.
                if (melee && m.raging && cfg.level >= LEVEL.brutality) {
                    if (action.group === "sword") {
                        applyEffects(fight, owner, target, [{ type: "condition", slug: "off-guard", duration: { turns: 1, phase: "start" } }]);
                    } else if (action.group === "brawling") {
                        saveAction(fight, owner, { action: brawlingSave, targets: [target] });
                    }
                }
                // Brutal Critical (18th): one more weapon die, not doubled, and persistent bleed of two dice.
                if (melee && cfg.brutalCritical && isUp(target)) {
                    const faces = parseFormula(action.damage).dice[0]?.faces ?? 12;
                    const extra = rollFormula(`1d${faces}`, fight.rng);
                    dealDamage(fight, { actor: owner, target, byType: new Map([[action.type, extra]]), crit: true, physical: true });
                    if (!target.dead) target.persistent.push({ formula: `2d${faces}`, type: "bleed", source: owner.id });
                }
            },
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                // Superstition's Raging Resistance applies to all damage from spells (the two traditions chosen are
                // taken to cover the benchmark caster's).
                if (cfg.instinct !== "superstition" || target !== owner || !cfg.resistance) return;
                const m = stateOf(owner);
                if (!m.raging || !actor || m.current?.actor !== actor || !isSpell(m.current.action)) return;
                const prevented = Math.min(hit.amount, cfg.resistance);
                hit.amount -= prevented;
                fight.telemetry.add(owner.seat, "mitigated", prevented);
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Actions                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

function rageAction(cfg) {
    return {
        id: "rage", kind: "custom", cost: 1, traits: ["barbarian", "concentrate", "emotion", "mental"], needs: "calm",
        candidates: (fight, actor) => (stateOf(actor).raging ? [] : [{ targets: [] }]),
        // Worth more than any Strike, so it comes first: the damage over the fight and the temporary Hit Points.
        score: (fight, actor) => (stateOf(actor).tempReady ? cfg.tempHp : 0) + 3 * Math.max(1, threatPerAction(fight, actor)),
        run: (fight, actor) => startRage(fight, actor, cfg),
    };
}

/** Giant's Stature (6th): Large, reach +5 (Titan's Stature at 12th: Huge, +10) until the rage ends. */
function statureAction() {
    return {
        id: "giants-stature", kind: "custom", cost: 1, traits: ["barbarian", "polymorph", "primal", "rage"], needs: "raging",
        candidates: (fight, actor) => (stateOf(actor).stature ? [] : [{ targets: [] }]),
        score: (fight, actor) => 2.5 * Math.max(1, threatPerAction(fight, actor)),
        run: (fight, actor) => {
            stateOf(actor).stature = true;
            addCondition(actor, { slug: "clumsy", value: 1, source: null });
        },
    };
}

/** Sudden Charge (1st, `feats/class/shared-class-feats/level-1/sudden-charge.json`): Stride twice, then a melee Strike. */
function suddenChargeAction(strikes) {
    return {
        id: "sudden-charge", kind: "custom", cost: 2, traits: ["barbarian", "flourish", "attack"],
        candidates: (fight, actor) => {
            if (has(actor, "grabbed") || has(actor, "immobilized")) return [];
            const s = primaryStrike(actor, strikes);
            const reach = s.reach ?? 5;
            const far = 2 * (actor.spec.speed ?? 25) + reach;
            return foesOf(fight, actor).filter((f) => distance(actor, f) > reach && distance(actor, f) <= far).map((f) => ({ targets: [f] }));
        },
        score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: primaryStrike(actor, strikes), targets: cand.targets }, state),
        run: (fight, actor, choice) => {
            const s = primaryStrike(actor, strikes);
            const target = choice.targets[0];
            const reach = s.reach ?? 5;
            for (let i = 0; i < 2 && isUp(actor) && isUp(target) && distance(actor, target) > reach; i++) {
                offerReactiveStrikes(fight, actor, "move");
                if (isUp(actor)) stride(fight, actor, target.position, reach);
            }
            if (isUp(actor) && isUp(target) && distance(actor, target) <= reach) strike(fight, actor, { action: s, targets: [target] });
        },
    };
}

/**
 * Swipe (4th, `feats/class/shared-class-feats/level-4/swipe.json`): one Strike against two foes in reach, counting
 * as two attacks. Approximation: two Strikes at the same multiple attack penalty, rolled apart.
 */
function swipeAction(strikes) {
    return {
        id: "swipe", kind: "custom", cost: 2, attacksCounted: 2, traits: ["barbarian", "fighter", "flourish", "attack"],
        candidates: (fight, actor, state) => {
            const s = primaryStrike(actor, strikes);
            const inReach = foesOf(fight, actor).filter((f) => distance(actor, f) <= (s.reach ?? 5));
            if (inReach.length < 2) return [];
            const ranked = inReach
                .map((f) => ({ f, v: scoreOf(fight, actor, { action: s, targets: [f] }, state) }))
                .sort((a, b) => b.v - a.v);
            return [{ targets: [ranked[0].f, ranked[1].f] }];
        },
        score: (fight, actor, cand, state) => {
            const s = primaryStrike(actor, strikes);
            return cand.targets.reduce((sum, t) => sum + scoreOf(fight, actor, { action: s, targets: [t] }, state), 0);
        },
        run: (fight, actor, choice) => {
            const s = primaryStrike(actor, strikes);
            const made = actor.attacksMade;
            for (const t of choice.targets) {
                if (isUp(actor) && isUp(t)) strike(fight, actor, { action: s, targets: [t] }, { attacksMade: made });
            }
            actor.attacksMade = made + 2;
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "barbarian" } = {}) {
    const instinct = meta.subclasses.includes(subclass) ? subclass : meta.defaultSubclass;
    const slot = (n, fallback) => picks[n] ?? fallback;
    const first = slot(1, "sudden-charge");
    const hasSudden = first === "sudden-charge" || instinct === "fury";
    const hasIntimidation = first === "raging-intimidation" || instinct === "fury";
    const hasSwipe = level >= 4 && slot(4, "swipe") === "swipe";
    const instinctFeat = level >= 6 && slot(6, "instinct") === "instinct";
    const brutalCritical = level >= 18 && slot(18, "brutal-critical") === "brutal-critical";

    // Animal Skin (6th, `feats/class/barbarian/level-6/animal-skin.json`): unarmored defense to expert, +2 item to AC
    // while raging (+3 with Greater Juggernaut), Dexterity cap +3. Before it, and for every other instinct, hide armor
    // (`equipment/hide-armor.json`: +3 AC, Dexterity cap +2).
    const animalSkin = instinct === "animal" && instinctFeat;
    const c = chassisFor(SLUG, {
        level, key: "str",
        attributes: { str: "key", con: "high", dex: "mid", wis: "low", int: "dump", cha: "dump" },
        armor: animalSkin ? { category: "unarmored", item: 0, dexCap: 3 } : { category: "medium", item: 3, dexCap: 2 },
        weapon: { category: instinct === "animal" ? "unarmed" : "martial" },
        overrides: animalSkin ? { armor: { 1: 1, 6: 2, 19: 3 } } : {},
    });

    const t = tier(level);
    const rage = RAGE_STEPS[instinct][t];
    const cfg = {
        level,
        instinct,
        rage,
        tempHp: level + c.attr.con,
        casterExtra: CASTER_EXTRA[t],
        animalSkin: animalSkin ? (level >= LEVEL.greaterJuggernaut ? 3 : 2) : 0,
        resistance: level >= LEVEL.ragingResistance ? 3 + c.attr.con : 0,
        brutalCritical,
    };

    // Strikes. Rage's damage is an effect while raging (see startRage); an agile attack takes half of it, so the
    // agile claw carries the other half off its own formula (it only exists while raging).
    const strikes = [];
    if (instinct === "animal") {
        const step = level >= LEVEL.specialization; // the specialization ability's die step
        strikes.push({ ...weaponStrike(c, { id: "jaws", die: step ? "d12" : "d10", type: "piercing", traits: ["unarmed"] }), group: "brawling", needs: "raging" });
        strikes.push({ ...weaponStrike(c, { id: "claw", die: step ? "d8" : "d6", type: "slashing", traits: ["unarmed", "agile"], bonusDamage: -(rage - Math.trunc(rage / 2)) }), group: "brawling", needs: "raging" });
        // Out of rage (revived and not yet raging again): a fist, agile and nonlethal.
        strikes.push({ ...weaponStrike(c, { id: "fist", die: "d4", type: "bludgeoning", traits: ["unarmed", "agile", "nonlethal"] }), group: "brawling", needs: "calm" });
    } else {
        const greatsword = { ...weaponStrike(c, { id: "greatsword", name: instinct === "giant" ? "Large greatsword" : "greatsword", die: "d12", type: "slashing", traits: ["versatile-p"] }), group: "sword" };
        if (instinct === "giant" && instinctFeat) {
            // Giant's Stature: reach 10 (Titan's Stature, 12th: Huge, reach 15) once the action is spent.
            const reach = level >= 12 ? 15 : 10;
            strikes.push({ ...greatsword, needs: "no-stature" });
            strikes.push({ ...greatsword, id: "greatsword-stature", reach, needs: "stature" });
        } else {
            strikes.push(greatsword);
        }
    }
    const actions = [...strikes, rageAction(cfg)];
    if (instinct === "giant" && instinctFeat) actions.push(statureAction());
    if (hasSudden) actions.push(suddenChargeAction(strikes));
    if (hasSwipe) actions.push(swipeAction(strikes));
    if (instinct === "dragon" && instinctFeat) {
        // Dragon's Rage Breath (6th, `feats/class/barbarian/level-6/dragons-rage-breath.json`): 2 actions, a 30-foot
        // cone of (level)d6 of the dragon's breath type, basic Reflex against class DC, once per 10 minutes.
        actions.push({
            id: "dragons-rage-breath", kind: "save", cost: 2, dc: "class", save: "reflex", basic: true,
            damage: `${level}d6`, type: "fire", area: { type: "cone", size: 30 },
            traits: ["barbarian", "concentrate", "rage", "primal"], needs: "raging", frequency: { per: "encounter", max: 1 },
        });
    }
    const intimidation = skillModifier(c.attr.cha, secondarySkill(level), level);
    if (hasIntimidation) {
        // Raging Intimidation (1st): Demoralize gains the rage trait, so it can be used while raging.
        actions.push({
            id: "demoralize", kind: "check", skill: "intimidation", against: "will", range: 30, oncePerTarget: true,
            traits: ["auditory", "concentrate", "emotion", "fear", "mental"], rageAllowed: true,
            effects: {
                criticalSuccess: [{ type: "condition", slug: "frightened", value: 2 }],
                success: [{ type: "condition", slug: "frightened", value: 1 }],
            },
        });
    }

    const resists = cfg.resistance ? Object.fromEntries(RESISTS[instinct].map((type) => [type, cfg.resistance])) : {};
    return {
        id: seat, name: "Barbarian", side: "party", level,
        hp: c.hp, ac: c.ac,
        // Furious Footfalls: +5 status to Speed from 3rd, +10 while raging (and a barbarian is raging from initiative).
        speed: 25 + (level >= LEVEL.footfalls ? 10 : 0),
        perception: c.perception, saves: c.saves, classDC: c.classDC,
        skills: { athletics: skillModifier(c.attr.str, primarySkill(level), level), intimidation },
        saveAdjustments: saveAdjustmentsAt(SLUG, level),
        ...(Object.keys(resists).length ? { iwr: { resistances: resists } } : {}),
        actions,
        plugins: [barbarianPlugin(cfg)],
        policy: {
            score: (cand, { actor }) => (allowedNow(actor, cand.action) ? undefined : 0),
        },
    };
}
