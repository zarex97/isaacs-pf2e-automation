/**
 * Cleric (Player Core). Three doctrines, read from pf2e's doctrine features (`class-features/*-doctrine-*.json`) and
 * the Battle Harbinger class archetype's creed (`battle-creed.json` and its `*-creed.json` features):
 *
 *   cloistered    the Reference party's healer: unarmored at the back, spellcasting expert 7 / master 15 /
 *                 legendary 19, Fortitude expert at 3, simple weapons expert at 11.
 *   warpriest     a front-line caster: light and medium armor, Shield Block and Deadly Simplicity, Fortitude expert at
 *                 1 and master at 15 with its success-to-critical, martial weapons at 3, expert weapons at 7,
 *                 spellcasting expert at 11 and master at 19.
 *   battle-creed  the Battle Harbinger: martial weapons at 1, the favored weapon expert at 5 (with its critical
 *                 specialization) and master at 13, class DC expert 5 / master 15 / legendary 19, Reactive Strike at
 *                 9, spellcasting expert at 11, Fortitude master at 13 with its success-to-critical, Will master at
 *                 15 (no Resolute Faith), armor expert at 13 and master at 19. Two slots of its top two ranks, and
 *                 the battle font: 4 (5 at 5th, 6 at 15th) extra top-rank slots for Bless, its auras on the class DC.
 *                 Battle Harbinger Dedication fills its 2nd-level Slot (its own feats are archetype feats).
 *
 * Slots beyond the class feats: the divine font at 3 (`healing` or `harmful`; a harm font's Harm is a basic
 * Fortitude save of a d8 a rank against the living, Healing's slots go to Heal) and the deity at 5, by favored
 * weapon: `mace` (simple d6, the Reference cleric's), `greatsword` (Gorum, martial d12, two hands), `scimitar`
 * (Sarenrae, martial d6 forceful sweep). Deadly Simplicity steps a simple favored weapon's die (mace d6 → d8).
 *
 * Spells by role: Heal (2 actions, 30 feet, a d8 a rank + 8 a rank) from the font and the slots, Bless, Divine
 * Lance; a cleric outside the Reference party also casts the 3-action Heal (a 30-foot emanation of a d8 a rank)
 * and, from 4th rank, one Divine Wrath a rank (a d10 a rank in a 20-foot burst, Fortitude).
 *
 * Default line sources (summarised; dissent noted):
 *   - Tarondor's Remastered Cleric guide v2.0, https://docs.google.com/document/d/1Bl0rDvel4aA4MxC4rUlzd63L3CwiEN7JJ_bOYFOCffY/
 *     (thread https://paizo.com/threads/rzs79a34) — Healing Hands, Rapid Response, Divine Infusion, Replenishment of
 *     War, Fast Channel, Channeling Block, Maker of Miracles; Cast Down and Channel Smite "must-haves" — they need a
 *     harmful font, so they sit on the font Slot's harmful lines rather than the healing defaults. It rates
 *     Warpriest's Armor and Communal Healing 2 stars (dissent on the warpriest's Warpriest's Armor).
 *   - RPGBOT, Warpriest of Gorum remaster build, https://rpgbot.net/p2/characters/classes/cleric/warpriest/ — the
 *     warpriest's greatsword, Warpriest's Armor, Restorative Strike, Divine Weapon, Heroic Recovery (it takes it at
 *     10th over Replenishment of War; the warpriest line follows Tarondor's Replenishment, the cloistered line takes
 *     Heroic Recovery), Defensive Recovery, Fast Channel, Eternal Blessing.
 *   - RPGBOT's legacy Cleric handbook (Mar 2024), https://rpgbot.net/p2/characters/classes/cleric/, and RPGBOT's
 *     remaster deities page, https://rpgbot.net/p2/characters/deities-remastered — the healing font for a healer.
 *
 * Reviewed against RPGBOT's Cleric handbook, domains and deities pages (#166): Domain Initiate (blue) is a Slot option, with the sun
 * domain's Dazzling Flash as its focus spell (a deity with the sun domain, as Iomedae); the domains of
 * domains.mjs are Slot options too (#235). Of the blue domain spells, Protector's Sacrifice, Sudden Shift, Charming Touch and Savor the Sting are not played.
 *
 * Approximations: Divine Infusion's 1d6 (2d6, 3d6) is its average as a flat bonus; Divine Weapon's 1d4 is +2;
 * Eternal Blessing is Bless on every ally within 15 feet as each turn starts; Rapid Response moves the cleric up to
 * its Speed + 10 toward the fallen ally.
 */
import { weaponStrike, at } from "../chassis.mjs";
import { addEffect } from "../rules/conditions.mjs";
import { cond, steadyPlugin } from "./wizard.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { SUCCESS } from "../rules/degree.mjs";
import { dealDamage, heal, saveAction, strike } from "../engine/actions.mjs";
import { moveToward, pushAway } from "../engine/grid.mjs";
import { alliesOf, distance, foesOf, hasTrait, isUp, withinReach } from "../engine/state.mjs";
import { counteractAilment, liftChance, patientsOf } from "./removal.mjs";
import { FAILURE } from "../rules/degree.mjs";
import { effectValue, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { cantripRank, catalogueMarks, chassisFor, fullCasterSlots, highestRank, primarySkill, saveAdjustmentsAt, shieldHardness, skillModifier, spell, treatWounds } from "./paizo.mjs";
import { directed, domainSpells, domainsOf, extraPlugin, harmArea, healShapes } from "./cleric/extras.mjs";
import { DOMAINS } from "./domains.mjs";
import { martialAllowed, martialPlugin, variant } from "./fighter.mjs";

const DOCTRINES = ["cloistered", "warpriest", "battle-creed"];

/** The doctrines' proficiency increases, on top of the class's own (sim/data/paizo-classes.json). */
const DOCTRINE = {
    cloistered: { spell: { 1: 1, 7: 2, 15: 3, 19: 4 }, fortitude: { 1: 1, 3: 2 }, weapon: { 1: 1, 11: 2 } },
    warpriest: {
        spell: { 1: 1, 11: 2, 19: 3 }, fortitude: { 1: 2, 15: 3 }, weapon: { 1: 1, 7: 2, 19: 3 },
        armor: { 1: 1, 13: 2 }, // the class's own Divine Defense raises armor at 13 (classes/cleric.json)
    },
    "battle-creed": {
        spell: { 1: 1, 11: 2 }, fortitude: { 1: 2, 13: 3 }, weapon: { 1: 1, 5: 2, 13: 3 }, armor: { 1: 1, 13: 2, 19: 3 },
        will: { 1: 2, 15: 3 }, classDC: { 1: 1, 5: 2, 15: 3, 19: 4 },
    },
};

/** Favored weapons (`equipment/*.json`): the deity Slot. */
const DEITIES = {
    mace: { id: "mace", die: "d6", type: "bludgeoning", simple: true, hands: 1 },
    greatsword: { id: "greatsword", die: "d12", type: "slashing", traits: ["versatile-p"], hands: 2 },
    scimitar: { id: "scimitar", die: "d6", type: "slashing", traits: ["forceful", "sweep"], hands: 1 },
};

// Re-picked from the Swaps for Band v4 (#207): 6 Divine Rebuttal, over Divine Weapon; 20 Avatar's Protection, over Maker of Miracles.
function lineFor(doctrine) {
    if (doctrine === "warpriest") return { 1: "healing-hands", 2: "warpriests-armor", 3: "healing", 4: "restorative-strike", 5: "greatsword", 6: "divine-rebuttal", 8: "emblazon-armament", 10: "replenishment-of-war", 12: "defensive-recovery", 14: "fast-channel", 16: "eternal-blessing", 18: "inviolable", 20: "avatars-protection" };
    if (doctrine === "battle-creed") return { 1: "healing-hands", 2: "battle-harbinger-dedication", 3: "healing", 4: "emblazon-armament", 5: "greatsword", 6: "divine-rebuttal", 8: "martyr", 10: "replenishment-of-war", 12: "defensive-recovery", 14: "fast-channel", 16: "eternal-blessing", 18: "inviolable", 20: "avatars-protection" };
    return { 1: "healing-hands", 2: "rapid-response", 3: "healing", 4: "divine-infusion", 5: "mace", 6: "magic-hands", 8: "martyr", 10: "heroic-recovery", 12: "defensive-recovery", 14: "fast-channel", 16: "eternal-blessing", 18: "inviolable", 20: "avatars-protection" };
}

/** The Reference cleric: cloistered, healing font, a mace, and no class feats (the Band rests on it). */
const REFERENCE_LINE = { 3: "healing", 5: "mace" };

const PLAYED = {
    1: ["healing-hands", "harming-hands", "domain-initiate", "divine-castigation"],
    2: ["communal-healing", "emblazon-armament", "rapid-response", "sap-life", "warpriests-armor", "panic-the-dead", "versatile-font"],
    4: ["channel-smite", "divine-infusion", "raise-symbol", "restorative-strike", "directed-channel", "expanded-domain-initiate"],
    6: ["cast-down", "divine-weapon", "magic-hands", "steady-spellcasting", "selective-energy", "divine-rebuttal"],
    8: ["martyr", "surging-focus", "cremate-undead", "sanctify-armament", "restorative-channel", "void-siphon", "advanced-domain", "emblazon-energy"],
    10: ["heroic-recovery", "replenishment-of-war", "shield-of-faith", "castigating-weapon"],
    12: ["defensive-recovery", "shared-replenishment", "fortunate-relief", "domain-focus", "emblazon-antimagic", "sapping-symbol"],
    14: ["fast-channel", "channeling-block", "lasting-armament", "premonition-of-clarity", "deitys-protection", "ebb-and-flow", "swift-banishment"],
    16: ["eternal-blessing", "eternal-bane", "rebounding-smite", "remediate", "resurrectionist"],
    18: ["inviolable", "shared-clarity", "echoing-channel", "improved-swift-banishment"],
    20: ["maker-of-miracles", "avatars-protection", "spellshape-channel"],
};
const ALL_PLAYED = Object.values(PLAYED).flat();
/** The feats a feat is built on: without it, it does nothing. */
const AFTER = {
    "expanded-domain-initiate": "domain-initiate", "advanced-domain": "domain-initiate", "domain-focus": "domain-initiate", "deitys-protection": "advanced-domain", "emblazon-energy": "emblazon-armament", "emblazon-antimagic": "emblazon-armament",
    "sapping-symbol": "raise-symbol", "rebounding-smite": "channel-smite", "improved-swift-banishment": "swift-banishment", "ebb-and-flow": "versatile-font",
};
const FEAT_LEVELS = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
const playableAt = (slot) => Object.entries(PLAYED).filter(([l]) => Number(l) <= slot).flatMap(([, s]) => s);

function slotTable() {
    const def = lineFor("cloistered");
    const out = Object.fromEntries(FEAT_LEVELS.map((l) => [l, [def[l], ...playableAt(l).filter((s) => s !== def[l]), "none"]]));
    out[3] = ["healing", "harmful"];
    out[5] = ["mace", "greatsword", "scimitar"];
    // The domains of Domain Initiate and of Expanded Domain Initiate.
    out[7] = ["sun", ...Object.keys(DOMAINS)];
    out[9] = ["healing", ...Object.keys(DOMAINS).filter((d) => d !== "healing"), "sun"];
    return out;
}

const CHASSIS = "a proficiency or save step, from the snapshot's chassis and the doctrine's overrides";
const MARKS = catalogueMarks({
    modelled: {
        "the doctrine's proficiencies and features": ["cloistered-cleric", "warpriest", "battle-creed", "doctrine", "first-doctrine", "first-doctrine-cloistered-cleric", "first-doctrine-warpriest",
            "second-doctrine", "second-doctrine-cloistered-cleric", "second-doctrine-warpriest", "third-doctrine", "third-doctrine-cloistered-cleric", "third-doctrine-warpriest",
            "fourth-doctrine", "fourth-doctrine-cloistered-cleric", "fourth-doctrine-warpriest", "fifth-doctrine", "fifth-doctrine-cloistered-cleric", "fifth-doctrine-warpriest",
            "final-doctrine", "final-doctrine-cloistered-cleric", "final-doctrine-warpriest", "initial-creed", "lesser-creed", "moderate-creed", "greater-creed", "major-creed", "true-creed", "final-creed"],
        "prepared divine spells by rank (Heal, Bless, Divine Lance, Divine Wrath)": ["cleric-spellcasting", "deity-cleric"],
        "the font Slot's extra Heal or Harm slots": ["divine-font"],
        "a single 10th-rank slot from 19th": ["miraculous-spell"],
        "the warpriest's and the creed's simple favored weapon one die larger": ["deadly-simplicity"],
        [CHASSIS]: ["perception-expertise", "resolute-faith", "reflex-expertise", "divine-defense", "weapon-specialization"],
    },
    inert: {
        "Heal is cast at 30 feet with two actions; more range changes nothing on the line": ["reach-spell"],
        "exploration, downtime or a choice of slots made between days": ["sacred-ground", "versatile-font", "cantrip-expansion", "splinter-faith", "miraculous-possibility", "divine-apex", "avatars-audience", "anathema-cleric"],
    },
    unmodelled: {
        "the Roster has no hazards to roll a save against": ["premonition-of-avoidance", "shared-avoidance"],
        "a Stride after a spell that affects only the cleric: no Build has one": ["zealous-rush"],
    },
});

export const meta = {
    id: "cleric",
    catalogue: { class: "cleric" },
    name: "Cleric",
    subclasses: DOCTRINES,
    defaultSubclass: "warpriest",
    slots: slotTable(),
    handles: ALL_PLAYED,
    marks: MARKS,
    partial: {
        "domain-initiate": "the domain is the Slot's choice, whatever the deity; the sun's, or one of the ten in domains.mjs",
        "advanced-domain": "cold, decay and the sun have no advanced spell written",
        "ebb-and-flow": "a Heal that also harms; no ally is undead for the Harm to heal",
        "echoing-channel": "on Heal",
        "emblazon-energy": "the weapon's, 1d4 fire (1d6 with the fire domain)",
        "directed-channel": "Heal's cone and Harm's; the smiting Heal keeps its emanation",
        "divine-rebuttal": "for a save asked of an ally by a spell",
        "swift-banishment": "any creature with a planar trait is read as away from home; one Banishment a day is prepared for it",
        remediate: "only a spell of the divine tradition",
        "avatars-protection": "the critical hit and the Hit Points; the avatar's own attacks are not played",
        "sapping-symbol": "enfeebled for three rounds",
    },
    lineFor,
};

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function clericPlugin(cfg) {
    return {
        id: "cleric",
        on: {
            // shield-of-faith.json (10th): spending a Focus Point on a domain spell gives +1 status to AC until the start of the next turn.
            actionStart: ({ actor, action, owner }) => {
                if (actor === owner && cfg.shieldOfFaith && action.resource?.focus) addEffect(owner, { slug: "shield-of-faith", feature: "shield-of-faith", modifiers: [{ domains: ["ac"], value: 1, type: "status" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
            },
            turnStart: ({ fight, owner, actor }) => {
                if (actor !== owner || !isUp(owner)) return;
                // Eternal Blessing (16th): Bless on every ally within 15 feet.
                if (cfg.eternalBless) {
                    for (const a of alliesOf(fight, owner)) {
                        if (!isUp(a)) continue;
                        if (distance(owner, a) <= 15) addEffect(a, { slug: "eternal-blessing", feature: "eternal-blessing", modifiers: [{ domains: ["attack"], value: 1, type: "status" }] }, owner.id);
                        else a.effects = a.effects.filter((e) => !(e.slug === "eternal-blessing" && e.source === owner.id));
                    }
                }
                // Eternal Bane (16th): enemies within 15 feet save (Will) or take −1 status to attacks.
                if (cfg.eternalBane) {
                    const near = foesOf(fight, owner).filter((f) => distance(owner, f) <= 15 && !f.immuneTo.has(`bane:${owner.id}`));
                    for (const f of near) f.immuneTo.add(`bane:${owner.id}`);
                    const bane = [{ type: "effect", effect: { slug: "bane", modifiers: [{ domains: ["attack"], value: -1, type: "status" }] } }];
                    if (near.length) saveAction(fight, owner, { action: { id: "eternal-bane", kind: "save", dc: cfg.auraDC, save: "will", effects: { failure: bane, criticalFailure: bane } }, targets: near });
                }
            },
            actionEnd: ({ owner, actor, action }) => {
                if (actor !== owner) return;
                owner.effects = owner.effects.filter((e) => e.slug !== "cleric-transient");
                // Divine Weapon (6th): a spell from a divine slot, then +1d4 spirit on the weapon until the turn ends.
                if (cfg.divineWeapon && action.resource?.slot) addEffect(owner, { slug: "divine-weapon", feature: "divine-weapon", modifiers: [{ domains: ["strike-damage"], value: 2, type: "untyped" }], expiry: { of: owner.id, phase: "end", turns: 1 } }, owner.id);
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                // Replenishment of War (10th): a favored-weapon hit gives half the level (the level on a critical) in
                // temporary Hit Points until the next turn — to an ally within 10 feet instead with Shared Replenishment.
                if (cfg.replenishment && actor === owner && degree >= SUCCESS && action.favored) {
                    const amount = degree === 3 ? cfg.level : Math.floor(cfg.level / 2);
                    const ally = cfg.sharedReplenishment ? alliesOf(fight, owner, false).filter((a) => isUp(a) && distance(owner, a) <= 10).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] : null;
                    const who = ally && ally.hp / ally.maxHp < owner.hp / owner.maxHp ? ally : owner;
                    who.temp = Math.max(who.temp, amount);
                }
                // Inviolable (18th): a creature that hits the cleric takes 3d6 spirit.
                if (cfg.inviolable && target === owner && actor.side !== owner.side && degree >= SUCCESS && isUp(actor)) {
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["spirit", rollFormula("3d6", fight.rng)]]), feature: "inviolable" });
                }
            },
            beforeDamage: ({ fight, owner, target, hit, physical }) => {
                // Channeling Block (14th): Shield Block with a Heal spell expended: its rank in d8s more Hardness.
                if (!cfg.channelingBlock || target !== owner || !physical || owner.reactionUsed || !owner.effects.some((e) => e.shieldRaised)) return;
                const r = Object.keys(owner.slots).map(Number).filter((k) => owner.slots[k] > 0 && k <= 9).sort((a, b) => a - b)[0];
                if (!r || hit.amount <= (owner.spec.shield?.hardness ?? 0)) return;
                owner.slots[r] -= 1;
                const extra = Math.min(hit.amount - (owner.spec.shield?.hardness ?? 0), rollFormula(`${r}d8`, fight.rng));
                hit.amount -= extra;
                fight.telemetry.add(owner.seat, "mitigated", extra, "channeling-block");
            },
            downed: ({ owner, target }) => {
                // surging-focus.json (8th, free, once a day): an ally falling to 0 Hit Points gives back 1 Focus Point.
                if (cfg.surgingFocus && target !== owner && target.side === owner.side && isUp(owner) && !owner.dayUsed.get("surging-focus")) {
                    owner.dayUsed.set("surging-focus", 1);
                    owner.focus = Math.min(owner.focusMax, owner.focus + 1);
                }
                // Rapid Response (2nd): an ally drops; Stride toward it with +10 feet.
                if (!cfg.rapidResponse || target === owner || target.side !== owner.side || owner.reactionUsed || !isUp(owner) || target.spec.companionOf) return;
                owner.reactionUsed = true;
                moveToward(null, owner, target, (owner.spec.speed ?? 25) + 10, 5);
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "cleric" } = {}) {
    const doctrine = String(seat).startsWith("ref-") ? "cloistered" : DOCTRINE[subclass] ? subclass : meta.defaultSubclass; // the classic party rests on the cloistered cleric
    const reference = String(seat).startsWith("ref-");
    const line = reference ? REFERENCE_LINE : lineFor(doctrine);
    const pickAt = (l) => (doctrine === "battle-creed" && l === 2 ? "battle-harbinger-dedication" : picks[l] ?? line[l]);
    const chosen = new Set();
    for (const l of FEAT_LEVELS) if (l <= level && pickAt(l) && pickAt(l) !== "none") chosen.add(pickAt(l));
    for (let i = 0; i < 2; i++) for (const [f, needs] of Object.entries(AFTER)) if (chosen.has(f) && !chosen.has(needs)) chosen.delete(f);
    const has = (slug) => chosen.has(slug);
    const domains = domainsOf(has, picks);
    const font = pickAt(3) === "harmful" ? "harmful" : "healing";
    const deity = DEITIES[pickAt(5)] ?? DEITIES.mace;
    const warpriest = doctrine === "warpriest";
    const creed = doctrine === "battle-creed";
    const martial = warpriest || creed;
    const d = DOCTRINE[doctrine];
    // A shield with a one-handed weapon at the front (a warpriest's or creed's), none with two hands.
    const shielded = martial && deity.hands === 1;
    const heavy = has("warpriests-armor") && martial;
    const c = chassisFor("cleric", {
        level, key: creed ? "str" : "wis",
        attributes: martial
            ? { wis: creed ? "high" : "key", str: creed ? "key" : "high", con: "mid", dex: "low", cha: "low", int: "dump" }
            : { wis: "key", con: "mid", dex: "mid", str: "low", cha: "low", int: "dump" },
        // Breastplate (`equipment/breastplate.json`: +4, cap +1); full plate with Warpriest's Armor (+6, cap +0).
        armor: martial ? (heavy ? { category: "medium", item: 6, dexCap: 0 } : { category: "medium", item: 4, dexCap: 1 }) : { category: "unarmored", item: 0, dexCap: 99 },
        weapon: { category: "simple" },
        spellAttribute: "wis",
        overrides: { spell: d.spell, fortitude: d.fortitude, weapon: d.weapon, ...(d.armor ? { armor: d.armor } : {}), ...(d.will ? { will: d.will } : {}), ...(d.classDC ? { classDC: d.classDC } : {}) },
    });
    const top = highestRank(level);
    let slots;
    if (creed) {
        // Battle Harbinger spells: two slots of the top rank and two of the next (`battle-creed.json`'s table), and
        // the battle font's 4/5/6 top-rank slots, for Bless only.
        slots = { [top]: 2, ...(top > 1 ? { [top - 1]: 2 } : {}) };
        if (level <= 2) slots = { 1: level === 1 ? 1 : 2 };
    } else {
        slots = fullCasterSlots(level);
    }
    const fontSlots = at({ 1: 4, 5: 5, 15: 6 }, level);
    if (!creed) slots[top] = (slots[top] ?? 0) + fontSlots;
    if (has("maker-of-miracles") && level >= 19) slots[10] = (slots[10] ?? 0) + 1;
    const die = has("healing-hands") ? "d10" : "d8";
    const harmDie = has("harming-hands") ? "d10" : "d8";
    const sanctity = font === "harmful" ? "unholy" : "holy";
    const opposed = sanctity === "holy" ? "unholy" : "holy";

    const actions = [];
    // Deadly Simplicity: a simple favored weapon's die steps up (a mace's d6 to d8), for the warpriest and the creed.
    const weapon = { ...weaponStrike(c, { id: deity.id, die: martial && deity.simple ? "d8" : deity.die, type: deity.type, traits: deity.traits }), favored: true };
    actions.push(weapon);
    // spells/focus/dazzling-flash.json (the sun domain Domain Initiate gives the Iomedae-like deity; RPGBOT's blue pick for the domain):
    // 2 actions, a 15-foot cone (30 from the 3rd rank, heightened to half the level), Fortitude: dazzled on a success, blinded a round and dazzled a minute on a failure.
    if (domains.some((d) => d.name === "sun")) {
        const dazzled = cond("dazzled", 1, 10);
        const blinded = [cond("blinded", 1, 1), dazzled];
        actions.push({
            id: "dazzling-flash", name: "Dazzling Flash", feature: "dazzling-flash", domain: true, kind: "save", cost: 2, spell: true, rank: cantripRank(level), dc: "spell", save: "fortitude",
            area: { type: "cone", size: cantripRank(level) >= 3 ? 30 : 15 }, resource: { focus: 1 }, traits: ["cleric", "concentrate", "focus", "light", "manipulate", "visual"],
            effects: { success: [dazzled], failure: blinded, criticalFailure: blinded },
        });
    }
    const holy = domainSpells(domains, c, cantripRank(level), c.attr.wis);
    actions.push(...holy.actions);
    const lance = spell("divine-lance", { rank: cantripRank(level), attack: c.spellAttack });
    actions.push(lance);
    const bless = {
        id: "bless", kind: "buff", cost: 2, radius: 15, resource: { slot: 1 }, traits: ["manipulate"],
        effect: { slug: "bless", modifiers: [{ domains: ["attack"], value: 1, type: "status" }], duration: { turns: 10, phase: "end" } },
    };
    if (creed) {
        // The battle font's Bless: from the top-rank font slots, which only it may use.
        actions.push({ ...bless, id: "bless-font", resource: { slot: 99 } });
        slots[99] = fontSlots;
    } else {
        actions.push(bless);
    }
    const heals = [];
    const healRanks = creed ? Object.keys(slots).map(Number).filter((r) => r < 99) : Array.from({ length: top }, (_, i) => i + 1);
    const healingFontRank = (r) => font === "healing" || r !== top;
    for (const r of healRanks) {
        if (!healingFontRank(r) && !reference) continue;
        heals.push({ ...spell("heal", { rank: r, cost: 2, bonus: 8 * r }), id: `heal-${r}`, rank: r, formula: `${r}${die}+${8 * r}`, resource: { slot: r } });
    }
    if (reference) {
        actions.push(...heals);
    } else {
        // Each Heal, plus what spellshapes and passives add to it.
        const extra = (r) => [
            has("divine-infusion") && { id: "divine-infusion", mods: [{ domains: ["melee-damage"], value: r >= 8 ? 10 : r >= 5 ? 7 : 3, type: "untyped" }], turns: 1 },
            has("heroic-recovery") && { id: "heroic-recovery", mods: [{ domains: ["attack"], value: 1, type: "status" }, { domains: ["damage"], value: 1, type: "status" }], turns: 1 },
            has("defensive-recovery") && { id: "defensive-recovery", mods: [{ domains: ["ac", "saving-throw"], value: 2, type: "status" }], turns: 1 },
        ].filter(Boolean);
        for (const h of heals) {
            const r = h.rank;
            for (const shape of [null, ...extra(r), ...(has("martyr") ? [{ id: "martyr", martyr: true }] : []), ...healShapes(r, die, has, { dc: "spell", opposed })]) {
                actions.push({
                    id: shape ? `${h.id}-${shape.id}` : h.id, kind: "custom", cost: shape && !has("spellshape-channel") ? 3 : 2, traits: ["healing", "manipulate", "vitality"], resource: { slot: r }, feature: shape ? shape.id : "heal",
                    candidates: (fight, actor) => alliesOf(fight, actor).filter((a) => !a.dead && a.hp < a.maxHp && distance(actor, a) <= 30 && (!shape?.martyr || a !== actor)).map((a) => ({ targets: [a] })),
                    score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: { kind: "heal", formula: h.formula }, targets: cand.targets }, state) + (shape ? (!shape.mods ? shape.gain?.(fight, actor, cand.targets[0]) ?? 0 : 0.6 * Math.max(1, threatPerAction(fight, cand.targets[0]))) - 0.5 * Math.max(1, threatPerAction(fight, actor)) : 0),
                    run: (fight, actor, choice) => {
                        const t = choice.targets[0];
                        let amount = rollFormula(h.formula, fight.rng);
                        if (shape?.martyr) {
                            // Martyr: lose a d8 a rank, which the ally regains as well.
                            const lost = Math.min(actor.hp - 1, rollFormula(`${r}d8`, fight.rng));
                            actor.hp -= Math.max(0, lost);
                            amount += Math.max(0, lost);
                        }
                        heal(fight, actor, t, amount, shape?.id ?? "heal");
                        shape?.then?.(fight, actor, t);
                        if (shape?.mods) addEffect(t, { slug: shape.id, feature: shape.id, modifiers: shape.mods, expiry: { of: t.id, phase: "end", turns: 1 } }, actor.id);
                        // Communal Healing (2nd): the cleric (or another) regains the spell's rank.
                        if (has("communal-healing") && t !== actor) heal(fight, actor, actor, r, "communal-healing");
                    },
                });
            }
            // The 3-action Heal (2 actions with Fast Channel): a 30-foot emanation, a die a rank to every ally.
            const fast = has("fast-channel");
            actions.push({
                id: `${h.id}-area`, kind: "custom", cost: fast ? 2 : 3, traits: ["healing", "manipulate", "vitality"], resource: { slot: r }, feature: fast ? "fast-channel" : "heal",
                candidates: (fight, actor) => {
                    const mend = (feet) => alliesOf(fight, actor).filter((a) => !a.dead && a.hp < a.maxHp && distance(actor, a) <= feet);
                    const hurt = mend(30);
                    // Directed Channel (4th): a 60-foot cone, where it reaches more of them.
                    const cone = has("directed-channel") ? directed(fight, actor, mend(60)) : [];
                    const best = cone.length > hurt.length ? cone : hurt;
                    return best.length >= 2 ? [{ targets: best }] : [];
                },
                score: (fight, actor, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, actor, { action: { kind: "heal", formula: `${r}${die}` }, targets: [t] }, state), 0),
                run: (fight, actor, choice) => {
                    const amount = rollFormula(`${r}${die}`, fight.rng);
                    for (const t of choice.targets) heal(fight, actor, t, amount, fast ? "fast-channel" : "heal");
                },
            });
        }
        // Harm against the living (the harmful font's top-rank slots): a d8 (d10, Harming Hands) a rank, basic
        // Fortitude against the spell DC, 30 feet with two actions. Cast Down knocks a damaged target prone; Sap Life
        // returns the rank to the cleric.
        if (font === "harmful") {
            if (has("directed-channel") || has("selective-energy")) actions.push(harmArea({ r: top, harmDie, has, fast: has("fast-channel") }));
            for (let r = 1; r <= top; r++) {
                const harm = { id: `harm-${r}`, feature: "harm", kind: "save", cost: 2, dc: "spell", save: "fortitude", basic: true, damage: `${r}${harmDie}`, type: "void", range: 30, resource: { slot: r }, traits: ["manipulate", "void"], ...(has("void-siphon") ? { effects: { criticalFailure: [{ type: "condition", slug: "drained", value: 1 }] } } : {}) };
                if (r === top) {
                    actions.push(sapping(harm, has("sap-life"), r));
                    if (has("cast-down")) {
                        const prone = [{ type: "condition", slug: "prone" }];
                        actions.push(sapping({ ...harm, id: `harm-${r}-cast-down`, feature: "cast-down", cost: has("spellshape-channel") ? 2 : 3, effects: { success: prone, failure: prone, criticalFailure: prone } }, has("sap-life"), r));
                    }
                }
            }
        }
        // Heal against the undead (heal.json: a living creature is healed and an undead one harmed, basic Fortitude) and,
        // with Divine Castigation, against the creatures of the opposed sanctity, in spirit damage. A healing-font cleric
        // is holy and a harmful-font one unholy (Docs/glossary: the cleric's sanctification follows its font).
        if (font === "healing" && heals.length) actions.push(...healSmites({ heals, die, opposed, has, fast: has("fast-channel"), level }));
        if (has("sanctify-armament") && martial) actions.push(sanctifyArmament({ opposed, lasting: has("lasting-armament") }));
        // Restorative Channel (8th): a Heal from the healing font's extra slots cast instead as Clear Mind, Sound Body or Sure Footing at its rank,
        // each counteracting a condition (Fortunate Relief rolls the check twice and keeps the higher).
        if (font === "healing" && has("restorative-channel")) actions.push(...restoratives({ top, mod: c.spellAttack, fortune: has("fortunate-relief") }));
        // Divine Wrath from 4th rank: one slot of each rank 4 and up (a d10 a rank, a 20-foot burst, Fortitude).
        for (let r = 4; r <= Math.min(top, 9) && !creed; r++) {
            if (font === "healing" && r === top) continue;
            // Its ladder is a basic save's, with sickened 1 on a failure (`spells/rank-4/divine-wrath.json` text).
            const sick = [{ type: "condition", slug: "sickened", value: 1 }];
            actions.push({ ...spell("divine-wrath", { rank: r }), id: `divine-wrath-${r}`, dc: "spell", basic: true, effects: { failure: sick, criticalFailure: sick }, resource: { slot: r }, frequency: { per: "day", max: 1 } });
        }
    }

    if (!reference) {
        if (has("channel-smite") && font === "harmful") {
            // Channel Smite (4th): a melee Strike; on a hit, Harm's 1-action version, a failed save (critical on a crit).
            for (let r = 1; r <= top; r++) {
                if (r !== top) continue;
                const v = variant(weapon, { id: `channel-smite-${r}`, feature: "channel-smite", cost: 2, onHit: [{ type: "damage", formula: `${r}${harmDie}`, damageType: "void" }], onCrit: [{ type: "damage", formula: `${r}${harmDie}`, damageType: "void" }] });
                actions.push({ ...v, resource: { slot: r } });
            }
        }
        if (has("restorative-strike")) {
            // Restorative Strike (4th): a 1-action Heal on oneself (a die a rank), then a Strike, +1 status with the
            // favored weapon; a hit heals an ally beside the target by as much.
            const r = top;
            actions.push({
                id: "restorative-strike", kind: "custom", cost: 2, traits: ["attack"], resource: { slot: r }, feature: "restorative-strike",
                candidates: (fight, actor) => (actor.hp < actor.maxHp ? foesOf(fight, actor).filter((f) => withinReach(actor, f, weapon.reach ?? 5)).map((f) => ({ targets: [f] })) : []),
                score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: { ...weapon, attack: weapon.attack + 1 }, targets: cand.targets }, state) + Math.min(actor.maxHp - actor.hp, r * (die === "d10" ? 5.5 : 4.5)) * 0.4,
                run: (fight, actor, choice) => {
                    const amount = rollFormula(`${r}${die}`, fight.rng);
                    heal(fight, actor, actor, amount, "restorative-strike");
                    const result = strike(fight, actor, { action: { ...weapon, id: "restorative-strike", feature: "restorative-strike", attack: weapon.attack + 1 }, targets: choice.targets });
                    if (result?.degree >= SUCCESS) {
                        const ally = alliesOf(fight, actor, false).filter((a) => isUp(a) && a.hp < a.maxHp && distance(a, choice.targets[0]) <= 5)[0];
                        if (ally) heal(fight, actor, ally, amount, "restorative-strike");
                    }
                },
            });
        }
        if (has("raise-symbol")) {
            actions.push({ id: "raise-symbol", kind: "buff", self: true, cost: 1, feature: "raise-symbol", effect: { slug: "raise-symbol", modifiers: [{ domains: ["saving-throw"], value: 2, type: "circumstance" }], duration: { turns: 1, phase: "start" } } });
        }
    }

    const medicine = primarySkill(level);
    const saveAdjustments = creed ? {} : saveAdjustmentsAt("cleric", level);
    // fifth-doctrine-warpriest.json / major-creed.json: a Fortitude success becomes a critical success.
    if ((warpriest && level >= 15) || (creed && level >= 13)) saveAdjustments.fortitude = { ...(saveAdjustments.fortitude ?? {}), success: "to-critical-success" };
    const tw = treatWounds(skillModifier(c.attr.wis, medicine, level), medicine);
    // Magic Hands (6th): Treat Wounds in d10s (+1 a die) and + the level.
    if (has("magic-hands")) tw.bonus += level + 2;
    const standing = [];
    // emblazon-energy.json (8th): fire in place of the symbol's +1.
    if (has("emblazon-energy") && martial) standing.push({ slug: "emblazon-energy", feature: "emblazon-energy", modifiers: [], extraDamage: [{ damage: domains.some((d) => d.name === "fire") ? "1d6" : "1d4", type: "fire" }] });
    else if (has("emblazon-armament") && martial) standing.push({ slug: "emblazon-armament", feature: "emblazon-armament", modifiers: [{ domains: ["strike-damage"], value: 1, type: "status" }] });
    const cfg = {
        level, divineWeapon: has("divine-weapon"), replenishment: has("replenishment-of-war"), sharedReplenishment: has("shared-replenishment"),
        inviolable: has("inviolable"), eternalBless: has("eternal-blessing"), eternalBane: has("eternal-bane"), channelingBlock: has("channeling-block") && shielded,
        rapidResponse: has("rapid-response"), shieldOfFaith: has("shield-of-faith"), surgingFocus: has("surging-focus"), auraDC: creed ? "class" : "spell",
    };
    const religion = skillModifier(c.attr.wis, has("sapping-symbol") ? primarySkill(level) : 1, level);
    const extra = { has, level, harmDie, weapon, shielded, martial, top, spellAttack: c.spellAttack, religion };
    const focus = domains.length + domains.filter((d) => d.advanced).length;
    const reactions = [...(shielded ? ["shield-block"] : []), ...(creed && level >= 9 ? ["reactive-strike"] : [])];
    return {
        id: seat, name: "Cleric", side: "party", level, subclass: doctrine, traits: [sanctity],
        formation: martial ? "front" : "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, tradition: "divine", spellDC: c.spellDC, classDC: c.classDC,
        skills: { medicine: skillModifier(c.attr.wis, medicine, level), religion },
        medicine: tw,
        ...(shielded ? { shield: { ac: 2, hardness: shieldHardness(level) + (has("emblazon-armament") ? 1 : 0) } } : {}),
        ...(reactions.length ? { reactions } : {}),
        ...(standing.length ? { standing } : {}),
        saveAdjustments,
        resources: { slots, ...(focus ? { focus: Math.min(3, focus) } : {}) },
        // selective-energy.json (6th): a Heal or Harm area leaves out the creatures the cleric names: damaging areas catch foes alone.
        actions: has("selective-energy") ? actions.map((a) => (a.area && a.area.type !== "single" && (a.damage || a.kind === "save") ? { ...a, affects: "enemies" } : a)) : actions,
        ...(reference ? {} : {
            plugins: [clericPlugin(cfg), martialPlugin({}), ...holy.plugins, ...(WATCHES.some(has) ? [extraPlugin(extra)] : []), ...(has("premonition-of-clarity") ? [clarityPlugin({ shared: has("shared-clarity") })] : []), ...(has("steady-spellcasting") ? [steadyPlugin()] : [])],
            policy: { score: (cand, { fight, actor, state, base }) => {
                const a = cand.action;
                if (!martialAllowed(actor, a, cand.targets?.[0], state)) return 0;
                // The Harm a hit carries (Channel Smite): the generic read of a Strike prices its riders' conditions, not their damage.
                if (a.feature === "channel-smite") {
                    const { p } = strikeOutlook(fight, actor, a, cand.targets[0], { attacksMade: state.attacksMade });
                    return base + Math.min(cand.targets[0].hp, (p[2] + 2 * p[3]) * averageOf(`${a.resource.slot}${harmDie}`));
                }
                // Raised with Sapping Symbol, the symbol waits for the next melee blow.
                if (a.id === "raise-symbol" && has("sapping-symbol") && !actor.reactionUsed) {
                    const by = foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 10 && !actor.memory.sapped?.has(f.id))[0];
                    return base + (by ? 0.6 * effectValue(fight, actor, by, { type: "condition", slug: "enfeebled", value: 1, duration: { turns: 3 } }) : 0);
                }
                return undefined;
            } },
        }),
        coverage: { modelled: [`${doctrine} doctrine`, ...[...chosen].filter((s) => ALL_PLAYED.includes(s))], unmodelled: [] },
    };
}


/** The feats of cleric/extras.mjs that answer something, or last. */
const WATCHES = ["domain-focus", "emblazon-antimagic", "sapping-symbol", "divine-rebuttal", "deitys-protection", "swift-banishment", "rebounding-smite", "remediate", "resurrectionist", "avatars-protection"];

/** Harm as a save, with Sap Life's rank back to the cleric when it damages someone. */
function sapping(harm, sap, rank) {
    if (!sap) return harm;
    return {
        ...harm, kind: "custom",
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 30).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: { ...harm }, targets: cand.targets }, state) + rank * 0.4,
        run: (fight, actor, choice) => {
            const before = choice.targets[0].hp;
            saveAction(fight, actor, { action: harm, targets: choice.targets });
            if (choice.targets[0].hp < before) heal(fight, actor, actor, rank, "sap-life");
        },
    };
}


/**
 * Heal as a harm to the undead, and with Divine Castigation to the opposed sanctity (`spells/rank-1/heal.json`,
 * `feats/divine-castigation.json`): a basic Fortitude save against the spell DC, vitality damage (spirit for the
 * castigated), the spell's own amount; the 3-action form is a 30-foot emanation with a die a rank. Panic the Dead
 * frightens an undead that fails (and sends one that critically fails running); Cremate Undead sets each that takes
 * damage alight for the spell's rank; Castigating Weapon lends the rank in spirit damage to the Strikes that turn.
 */
function healSmites({ heals, die, opposed, has, fast, level }) {
    const castigates = has("divine-castigation");
    const typeOf = (f) => (hasTrait(f, "undead") ? "vitality" : castigates && hasTrait(f, opposed) ? "spirit" : null);
    const out = [];
    for (const h of heals) {
        const r = h.rank;
        const make = (f, area) => {
            const type = typeOf(f);
            const undead = type === "vitality";
            const burn = undead && has("cremate-undead") ? [{ type: "persistent", formula: String(r), damageType: "fire" }] : [];
            const scare = undead && has("panic-the-dead");
            return {
                id: "heal-smite", feature: type === "spirit" ? "divine-castigation" : "heal", kind: "save", dc: "spell", save: "fortitude", basic: true, range: 30,
                damage: area ? `${r}${die}` : `${r}${die}+${8 * r}`, type, traits: ["manipulate", "vitality"],
                effects: {
                    success: burn,
                    failure: [...burn, ...(scare ? [{ type: "condition", slug: "frightened", value: 1 }] : [])],
                    criticalFailure: [...burn, ...(scare ? [{ type: "condition", slug: "frightened", value: 1 }, { type: "condition", slug: "fleeing", duration: { turns: 1, phase: "start" } }] : [])],
                },
            };
        };
        // A healer smites with a Heal only when the party would waste most of it: the missing Hit Points it could mend are fewer than its amount.
        const spare = (fight, actor) => alliesOf(fight, actor).reduce((s, a) => s + (a.dead || distance(actor, a) > 30 ? 0 : a.maxHp - a.hp), 0) < r * (die === "d10" ? 5.5 : 4.5) + 8 * r;
        const cast = (fight, actor, targets, area) => {
            let spirit = 0;
            for (const f of targets) {
                const before = f.hp + f.temp;
                const action = make(f, area);
                saveAction(fight, actor, { action, targets: [f] });
                if (action.type === "spirit" && f.hp + f.temp < before) spirit = r;
            }
            if (spirit && has("castigating-weapon")) addEffect(actor, { slug: "castigating-weapon", feature: "castigating-weapon", extraDamage: [{ damage: String(spirit), type: "spirit" }], expiry: { of: actor.id, phase: "end", turns: 1 } }, actor.id);
        };
        out.push({
            id: `${h.id}-smite`, kind: "custom", cost: 2, traits: ["manipulate", "vitality"], resource: { slot: r }, feature: "heal",
            candidates: (fight, actor) => (spare(fight, actor) ? foesOf(fight, actor).filter((f) => isUp(f) && typeOf(f) && distance(actor, f) <= 30).map((f) => ({ targets: [f] })) : []),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: make(cand.targets[0], false), targets: cand.targets }, state),
            run: (fight, actor, choice) => cast(fight, actor, choice.targets, false),
        });
        out.push({
            id: `${h.id}-smite-area`, kind: "custom", cost: fast ? 2 : 3, traits: ["manipulate", "vitality"], resource: { slot: r }, feature: fast ? "fast-channel" : "heal",
            candidates: (fight, actor) => {
                const hit = foesOf(fight, actor).filter((f) => isUp(f) && typeOf(f) && distance(actor, f) <= 30);
                return hit.length >= 2 && spare(fight, actor) ? [{ targets: hit }] : [];
            },
            score: (fight, actor, cand, state) => cand.targets.reduce((s, f) => s + scoreOf(fight, actor, { action: make(f, true), targets: [f] }, state), 0),
            run: (fight, actor, choice) => cast(fight, actor, choice.targets, true),
        });
    }
    return out;
}

/** Sanctify Armament (1 action, 8th): a round of 2d6 spirit damage against the opposed sanctity; Lasting Armament makes it an hour. */
function sanctifyArmament({ opposed, lasting }) {
    const rivals = (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && hasTrait(f, opposed));
    return {
        id: "sanctify-armament", kind: "custom", cost: 1, traits: ["divine"], feature: "sanctify-armament",
        candidates: (fight, actor) => (!actor.effects.some((e) => e.slug === "sanctify-armament") && rivals(fight, actor).length ? [{ targets: [actor] }] : []),
        score: (fight, actor) => 7 * 0.6 * (lasting ? 6 : 3) * (rivals(fight, actor).length / Math.max(1, foesOf(fight, actor).filter(isUp).length)),
        run: (fight, actor) => addEffect(actor, {
            slug: "sanctify-armament", feature: "sanctify-armament", extraDamage: [{ traits: [opposed], damage: "2d6", type: "spirit" }],
            expiry: { of: actor.id, phase: "start", turns: lasting ? 10 : 1 },
        }, actor.id),
    };
}

/** Clear Mind, Sound Body and Sure Footing (spells/rank-*): what each may counteract on an ally within 30 feet. */
const RESTORATIVES = {
    "clear-mind": ["confused", "fascinated", "fleeing", "frightened", "stupefied"],
    "sound-body": ["blinded", "clumsy", "deafened", "drained", "enfeebled", "sickened"],
    "sure-footing": ["grabbed", "immobilized", "restrained", "slowed"],
};

function restoratives({ top, mod, fortune }) {
    return Object.entries(RESTORATIVES).map(([id, slugs]) => ({
        id, kind: "custom", cost: 2, traits: ["concentrate", "manipulate"], resource: { slot: top }, feature: "restorative-channel",
        candidates: (fight, actor) => patientsOf(fight, actor, slugs, 30).map((p) => ({ targets: [p.ally], ailment: p.ailment })),
        score: (fight, actor, cand) => cand.ailment.worth * liftChance(cand.ailment, { modifier: mod, rank: top, fortune }),
        run: (fight, actor, choice) => counteractAilment(fight, actor, choice.targets[0], choice.ailment, { modifier: mod, rank: top, fortune, feature: "restorative-channel" }),
    }));
}

/**
 * premonition-of-clarity.json (14th, reaction, once an hour): a failed save against a mental effect is rolled again at +2 and the second result
 * stands. shared-clarity.json (18th): after that, an ally within 15 feet who fails a mental save the same round rolls again at +2 as well.
 */
function clarityPlugin({ shared }) {
    return {
        id: "premonition-of-clarity",
        on: {
            encounterStart: ({ owner }) => { owner.memory.clarity = { used: false, round: -1 }; },
            rollRolled: ({ fight, owner, roller, rolled, kind, traits, degreeAt }) => {
                if (kind !== "save" || !traits?.includes("mental") || degreeAt(rolled.die) > FAILURE || roller.reactionUsed) return;
                const m = (owner.memory.clarity ??= { used: false, round: -1 });
                const own = roller === owner && !m.used;
                const borrowed = shared && roller !== owner && roller.side === owner.side && m.round === fight.round && distance(owner, roller) <= 15;
                if (!own && !borrowed) return;
                if (own) { m.used = true; m.round = fight.round; }
                roller.reactionUsed = true;
                rolled.die = Math.min(20, fight.rng.die(20) + 2);
            },
        },
    };
}
