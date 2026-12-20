/**
 * Champion (Player Core 2): a longsword-and-shield defender, one Subclass per cause — the seven `champion-cause`
 * features: redemption, justice, liberation, grandeur (the ally-protecting reactions) and obedience, desecration,
 * iniquity (the reactions that answer damage to the champion). The Reference party's champion is redemption.
 *
 * Every cause's reaction (`actions/class/champion/<reaction>.json`, numbers from its text) within the 15-foot
 * champion's aura (30 with Expand Aura):
 *
 *   redemption   Glimpse of Redemption: the ally resists 2 + level of the triggering damage (the enemy refuses) and
 *                the enemy is enfeebled 2 until the end of its next turn; relentless (9th) persistent spirit = Cha.
 *   justice      Retributive Strike: the ally resists 2 + level; a melee Strike at the enemy if in reach; relentless:
 *                a hit adds persistent spirit = Cha; exalted (11th): allies with it in reach Strike at −5.
 *   liberation   Liberating Step: the ally resists 2 + level, Escapes what holds it and, at the back, Steps away; relentless: persistent
 *                spirit = Cha to whoever held it; exalted: every ally in the aura may Step (champion/extras.mjs).
 *   grandeur     Flash of Grandeur: the ally resists 2 + level; the enemy is dazzled (revealing light) until the end
 *                of your next turn; relentless: persistent spirit = Cha; exalted: every other enemy in the aura
 *                dazzled for a round. Brilliant Flash (1st) adds off-guard for a round.
 *   obedience    Iron Command (damage to you): the enemy kneels (prone) or takes 1d6–6d6 mental (whichever costs it
 *                less); your Strikes deal it +1/+2/+3 spirit until the end of your next turn; relentless: persistent
 *                spirit = Cha on a refusal; exalted: every other enemy in the aura takes the minimum.
 *   desecration  Selfish Shield (damage to you): resist 2 + half level (Cha + half level at 9th with Cha +3);
 *                +1/+2/+3 spirit as above; exalted: enemies in the aura −1 status to attack you.
 *   iniquity     Destructive Vengeance (damage to you): you take 1d6–6d6 more and deal as much spirit to the enemy;
 *                +2/+4/+6 spirit; relentless: persistent spirit = Cha; exalted: other enemies in the aura take half.
 *
 * Deity and sanctification are defaults, not Slots: the holy and neutral causes serve a deity of the heal font with
 * the longsword as its favoured weapon (Iomedae), and their devotion spell is Lay on Hands (6 Hit Points a rank, and
 * +2 status to an ally's AC for a round); the unholy causes serve a harm-font deity and cast Touch of the Void
 * (1d6 void a rank, basic Fortitude, −2 status AC on a failure). Sanctification only matters against holy or unholy
 * creatures, and the benchmark has none. Blessing of the Devoted is the Slot at 3rd: Blessed Shield (+1 Hardness on
 * a level-appropriate sturdy shield), Blessed Armament (the sword's critical specialization and a fearsome rune),
 * Blessed Swiftness (+5 Speed). Hero's Defiance (19th) heals 6d8+20 when a blow would drop the champion.
 *
 * Default line sources (summarised; dissent noted):
 *   - Nintendogeek01, "Praise the Champion" (remaster, Dec 2024),
 *     https://docs.google.com/document/d/1rNMMTIb_PNNUu-BKLmCcpUAKmfZvgN8B0yLUjchD_Kc/ (thread
 *     https://paizo.com/threads/rzs5lb4p) — Lay on Hands as the devotion spell, Blessed Shield, each cause's
 *     1st-level feat (Brilliant Flash, Iron Repercussions, Ongoing Selfishness, Vicious Vengeance), Defensive
 *     Advance, Aura of Courage, Smite, Quick Shield Block, Shield of Reckoning, Blessed Counterstrike, Divine
 *     Reflexes, Instrument of Zeal, Shield Paragon. It rates Divine Grace and Shield Warden low; Shield Warden stays
 *     on the ally-protecting lines as Shield of Reckoning's prerequisite, Divine Grace as the only modelled 2nd.
 *   - RPGBOT Champion handbook (pre-remaster, Oct 2023), https://rpgbot.net/p2/characters/classes/champion/ —
 *     agreement on Lay on Hands, Quick Shield Block, Shield of Reckoning, Divine Reflexes, Shield Paragon.
 *   - Paizo forums, two-handed champions, https://paizo.com/threads/rzs6boyx — sword and board over a two-hander
 *     (Shield of Reckoning's free blocks), the style every cause's line takes.
 *
 * Reviewed against RPGBOT's Champion handbook (#165): Lasting Doubt (12th) and Amplifying
 * Touch (green) is a Slot. The later feats are in champion/extras.mjs.
 *
 * Approximations: Glimpse's enemy always refuses; Smite's +3/+4 lasts until the start of the next turn; Rejuvenating
 * Touch's temporary Hit Points are renewed at each of the ally's turns; Share of reactions follows the kit's plugin
 * (sim/classes/fighter.mjs). Divine Grace's +2 re-judges the save it was spent on (the same die).
 */
import { weaponStrike, at } from "../chassis.mjs";
import { addCondition, addEffect } from "../rules/conditions.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { BASIC_SAVE, CRITICAL_SUCCESS, SUCCESS, judge } from "../rules/degree.mjs";
import { dealDamage, heal, strike, stride, offerReactiveStrikes } from "../engine/actions.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, withinReach } from "../engine/state.mjs";
import { threatPerAction, scoreOf } from "../policy/greedy.mjs";
import { bestTreatWounds, catalogueMarks, chassisFor, highestRank, saveAdjustmentsAt, secondarySkill, shieldHardness, skillModifier } from "./paizo.mjs";
import { commandAction, companionOf } from "../engine/companions.mjs";
import { animalCompanion } from "./companion.mjs";
import { addObstacle, removeObstacles } from "../engine/grid.mjs";
import { liftChance, counteractAilment, patientsOf } from "./removal.mjs";
import { domainOf, extraActions, extraPlugin, liberate, splitGrace } from "./champion/extras.mjs";
import { DOMAINS } from "./domains.mjs";
import { facesOf, martialAllowed, martialPlugin, mstate, strikeThen, variant } from "./fighter.mjs";

const CAUSES = ["redemption", "justice", "liberation", "grandeur", "obedience", "desecration", "iniquity"];
const ALLY = new Set(["redemption", "justice", "liberation", "grandeur"]);
const UNHOLY = new Set(["desecration", "iniquity"]);

/** Each cause's own 1st-level feat, where it plays; Defensive Advance otherwise. */
const CAUSE_FEAT = { grandeur: "brilliant-flash", obedience: "iron-repercussions", desecration: "ongoing-selfishness", iniquity: "vicious-vengeance" };

// Re-picked from the Swaps for Band v4 (#207): 1 Faithful Steed, 8 Reactive Strike and 12 Expand Aura, over Defensive Advance, Quick Shield Block and Blessed Counterstrike.
function lineFor(cause) {
    const ally = ALLY.has(cause);
    return {
        1: CAUSE_FEAT[cause] ?? "faithful-steed", 2: "divine-grace", 3: "blessed-shield", 4: UNHOLY.has(cause) ? "cruelty" : "aura-of-courage",
        6: ally ? "shield-warden" : "smite", 8: ally ? "reactive-strike" : "quick-shield-block", 10: ally ? "shield-of-reckoning" : "reactive-strike",
        12: ally ? "expand-aura" : "gruesome-strike", 14: "divine-reflexes", 16: cause === "justice" ? "instrument-of-zeal" : ally ? "smite" : "instrument-of-slaughter",
        18: "swift-retribution", 20: "shield-paragon",
    };
}

/** The Reference champion: the Blessing of the Devoted it gets at 3rd, and no class feats (the Band rests on it). */
const REFERENCE_LINE = { 3: "blessed-shield" };

const PLAYED = {
    1: ["defensive-advance", "brilliant-flash", "iron-repercussions", "ongoing-selfishness", "vicious-vengeance", "desperate-prayer", "faithful-steed", "deitys-domain", "weight-of-guilt"],
    2: ["divine-grace", "oath-of-the-slayer", "oath-of-the-defender", "divine-health", "oath-of-the-avenger"],
    4: ["cruelty", "aura-of-courage", "mercy", "aura-of-despair", "security"],
    6: ["smite", "shield-warden", "reactive-strike", "expand-aura", "loyal-warhorse"],
    8: ["quick-shield-block", "second-blessing", "greater-cruelty", "heal-mount", "greater-mercy", "advanced-deitys-domain", "faithful-stride", "greater-security"],
    10: ["shield-of-reckoning", "imposing-destrier", "radiant-armament", "devoted-focus", "spectral-advance"],
    12: ["blessed-counterstrike", "gruesome-strike", "lasting-doubt", "amplifying-touch", "steeds-toppling-strike", "aura-of-faith", "divine-wall", "affliction-mercy", "champions-sacrifice", "enforce-oath"],
    14: ["divine-reflexes", "aura-of-life", "aura-of-righteousness", "aura-of-determination", "exalted-greatness"],
    16: ["instrument-of-zeal", "instrument-of-slaughter", "auspicious-mount", "shield-of-grace"],
    18: ["swift-retribution", "rejuvenating-touch", "retributive-focus", "ultimate-mercy"],
    20: ["shield-paragon", "sacred-defender", "armament-paragon", "swift-paragon"],
};
const ALL_PLAYED = [...Object.values(PLAYED).flat(), "blessed-shield", "blessed-armament", "blessed-swiftness"];
/** The feats a feat is built on: without one of them, it does nothing. */
const AFTER = {
    "advanced-deitys-domain": ["deitys-domain"], "greater-security": ["security"], "faithful-stride": ["faithful-steed"], "shield-of-grace": ["shield-warden"], "affliction-mercy": ["mercy"], "ultimate-mercy": ["mercy"],
    "enforce-oath": ["oath-of-the-avenger", "oath-of-the-slayer", "oath-of-the-defender"],
};
const FEAT_LEVELS = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
const playableAt = (slot) => Object.entries(PLAYED).filter(([l]) => Number(l) <= slot).flatMap(([, s]) => s);

function slotTable() {
    const def = lineFor("redemption");
    const out = Object.fromEntries(FEAT_LEVELS.map((l) => [l, [def[l], ...playableAt(l).filter((s) => s !== def[l]), "none"]]));
    out[3] = ["blessed-shield", "blessed-armament", "blessed-swiftness"];
    // The domain of Deity's Domain.
    out[5] = Object.keys(DOMAINS);
    return out;
}

const CHASSIS = "a proficiency or save step, from the snapshot's chassis";
const MARKS = catalogueMarks({
    modelled: {
        "the cause's champion's reaction, relentless and exalted": CAUSES,
        "the reaction and its 15-foot range": ["cause", "champions-aura", "champions-reaction", "relentless-reaction", "exalted-reaction"],
        "Lay on Hands or Touch of the Void, with a focus pool": ["devotion-spells", "deity-champion"],
        "Shield Block with the sturdy shield": ["shield-block"],
        "the Slot at 3rd": ["blessing-of-the-devoted"],
        "6d8+20 Hit Points as a blow would drop the champion, once per Refocus": ["heros-defiance"],
        [CHASSIS]: ["weapon-expertise", "armor-expertise", "weapon-specialization", "champion-expertise", "reflex-expertise", "sacred-body", "divine-will", "perception-expertise", "armor-mastery", "martial-weapon-mastery", "greater-weapon-specialization", "champion-mastery", "legendary-armor"],
        "the longsword is martial: no die step": ["deific-weapon"],
    },
    inert: {
        "a ranged reaction: the Builds fight in melee": ["nimble-reprisal"],
        "territory and downtime": ["sacral-lord", "sacral-monarch", "splinter-faith"],
        "natural terrain: the grid has none to train a mount or a Step for, and the pale horse's aura is a frightening look, not a rule here": ["unimpeded-step", "acclimated-mount", "pale-horse"],
        "exploration: a vague sense of creatures of the other sanctity within 120 feet, for before the fight": ["sense-holiness", "sense-unholiness"],
        "a fly Speed and darkvision change nothing: the grid has no height or darkness": ["celestial-form", "fiendish-form"],
    },
});

export const meta = {
    id: "champion",
    catalogue: { class: "champion" },
    name: "Champion",
    subclasses: CAUSES,
    defaultSubclass: "liberation",
    slots: slotTable(),
    handles: ALL_PLAYED,
    marks: MARKS,
    partial: {
        "deitys-domain": "the domain Slot 5 names, whatever the deity",
        security: "Shields of the Spirit is then the devotion spell, in Lay on Hands' place",
        "oath-of-the-avenger": "any creature that has harmed an ally is sworn against; Lay on Hands is not turned on the undead without it",
        "exalted-greatness": "grandeur's lasting light changes nothing here",
        "weight-of-guilt": "stupefied for a spellcaster, enfeebled for the rest",
        "faithful-stride": "the mount keeps pace beside the champion",
        "champions-sacrifice": "a Strike that would fell the ally; a failed save is not taken over",
        "armament-paragon": "greater fearsome, of the five runes",
        "swift-paragon": "quickened for the champion's Stride or Step",
        "enforce-oath": "a foe of the oath's kind, or one the Avenger has sworn against",
        redemption: "its exalted resistance is played, but for the cut-down champion of the older Reference parties",
    },
    lineFor,
};

/** The feats of champion/extras.mjs that answer something, or give it to others. */
const WATCHES = ["divine-health", "oath-of-the-avenger", "aura-of-despair", "security", "devoted-focus", "champions-sacrifice", "enforce-oath", "ultimate-mercy", "swift-paragon"];

/* ------------------------------------------------------------------------------------------------ */
/*  The champion's plugin: the cause's reaction and what hangs off it                                */
/* ------------------------------------------------------------------------------------------------ */

function cstate(owner) {
    return (owner.memory.champion ??= { triggered: null, extra: new Map(), aura: 15, auraUntil: null, smite: null, quickened: false, defiance: false, prayer: false });
}

const nd6 = (level) => at({ 1: 1, 5: 2, 9: 3, 12: 4, 16: 5, 19: 6 }, level);
const extraOf = (level, cause) => (cause === "iniquity" ? at({ 1: 2, 9: 4, 16: 6 }, level) : at({ 1: 1, 9: 2, 16: 3 }, level));

function championPlugin(cfg) {
    const { level, cause, cha } = cfg;
    const persistent = (fight, owner, enemy, type = "spirit") => {
        if (isUp(enemy)) enemy.persistent.push({ formula: String(Math.max(1, cha)), type, source: owner.id, feature: `${cause}-relentless` });
    };
    const markExtra = (owner, enemy, amount) => {
        cstate(owner).extra.set(enemy.id, { amount, turns: 2 });
    };
    /** Spend the champion's reaction (or Divine Reflexes' extra one). */
    const spend = (owner) => {
        if (!owner.reactionUsed) return (owner.reactionUsed = true);
        const m = mstate(owner);
        if (m.extraChampion) {
            m.extraChampion = false;
            return true;
        }
        return false;
    };
    const afterTrigger = (fight, owner, enemy) => {
        const c = cstate(owner);
        c.triggered = enemy;
        if (cfg.swiftRetribution) c.quickened = true;
        if (cfg.retributiveFocus && owner.focus <= 0 && !(owner.dayUsed.get("retributive-focus") > 0)) {
            owner.dayUsed.set("retributive-focus", 1);
            owner.focus += 1;
        }
    };
    const inAura = (owner, c) => distance(owner, c) <= cstate(owner).aura;
    return {
        id: "champion",
        on: {
            encounterStart: ({ owner }) => {
                const prev = owner.memory.champion;
                owner.memory.champion = null;
                const c = cstate(owner);
                c.defiance = prev?.defiance ?? false;
                c.prayer = prev?.prayer ?? false;
            },
            rest: ({ party }) => {
                // Refocus restores Hero's Defiance (the day engine Refocuses everyone).
                for (const p of party) if (p.memory.champion) p.memory.champion.defiance = false;
            },
            turnStart: ({ fight, owner, actor }) => {
                const c = cstate(owner);
                // Rejuvenating Touch's temporary Hit Points, renewed on the ally's turn.
                if (actor.memory.rejuvenating?.from === owner.id && actor.memory.rejuvenating.rounds-- > 0) actor.temp = Math.max(actor.temp, 10);
                if (actor !== owner) return;
                for (const [id, e] of c.extra) if (--e.turns <= 0) c.extra.delete(id);
                c.smite = null;
                if (c.auraUntil != null && fight.round >= c.auraUntil) {
                    c.aura = 15;
                    c.auraUntil = null;
                }
                if (c.quickened) {
                    owner.actionsLeft += 1;
                    c.quickened = false;
                }
                // Desperate Prayer (1st, once a day): a Focus Point at a turn's start with none.
                if (cfg.desperatePrayer && owner.focus <= 0 && !c.prayer) {
                    c.prayer = true;
                    owner.focus += 1;
                }
            },
            turnEnd: ({ owner, actor }) => {
                // Blessed Counterstrike asks for a trigger since the end of the last turn.
                if (actor === owner) cstate(owner).triggered = null;
                // lasting-doubt.json: after Glimpse of Redemption's enfeebled 2 ends, the foe is enfeebled 1 for a minute.
                if (owner.memory.doubted?.delete(actor.id) && isUp(actor)) {
                    addCondition(actor, { slug: "enfeebled", value: 1, source: owner.id, expiry: { of: owner.id, phase: "start", turns: 9 }, feature: "lasting-doubt" });
                }
            },
            actionStart: ({ owner, actor, action, choice }) => {
                if (actor !== owner) return;
                const c = cstate(owner);
                const target = choice?.targets?.[0];
                const mods = [];
                const e = target && c.extra.get(target.id);
                if (e && (action.kind === "strike" || action.strikeVariant)) mods.push({ domains: ["strike-damage"], value: e.amount * (action.doublesExtra ? 2 : 1), type: "untyped" });
                if (target && c.smite === target.id && (action.kind === "strike" || action.strikeVariant)) mods.push({ domains: ["strike-damage"], value: cfg.smite, type: "status" });
                if (mods.length) addEffect(owner, { slug: "champion-transient", feature: e ? `${cause}-reaction` : "smite", modifiers: mods }, owner.id);
            },
            actionEnd: ({ owner, actor }) => {
                if (actor === owner) owner.effects = owner.effects.filter((x) => x.slug !== "champion-transient");
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                if (actor !== owner || degree !== CRITICAL_SUCCESS || !isUp(target)) return;
                // Instrument of Slaughter (16th): a critical hit carrying the reaction's extra damage bleeds two dice.
                if (cfg.slaughter && cstate(owner).extra.has(target.id)) target.persistent.push({ formula: `2d${facesOf(action)}`, type: "bleed", source: owner.id, feature: "instrument-of-slaughter" });
            },
            beforeDamage: ({ fight, owner, actor, target, hit, physical, feature }) => {
                if (!isUp(owner)) return;
                // Blessed Counterstrike's weakness: half the level to every Strike by the party.
                if (actor && actor.side === owner.side && physical && target.effects.some((e) => e.slug === "blessed-counterstrike" && e.source === owner.id)) {
                    const add = Math.floor(level / 2);
                    hit.amount += add;
                    fight.telemetry.add(owner.seat, "contributed", add, "blessed-counterstrike");
                }
                if (!actor || actor.side === owner.side || target.side !== owner.side) return;
                const c = cstate(owner);
                // Hero's Defiance (19th): a blow that would drop the champion; heal 6d8+20 first, once per Refocus.
                if (cfg.defiance && target === owner && hit.amount >= owner.hp + owner.temp && owner.focus >= 1 && !c.defiance) {
                    c.defiance = true;
                    owner.focus -= 1;
                    heal(fight, owner, owner, rollFormula("6d8+20", fight.rng), "heros-defiance");
                }
                // Divine Grace (2nd): +2 to a save against a spell, the same die re-judged.
                const roll = mstate(owner).lastSave;
                if (cfg.divineGrace && target === owner && roll && roll.actor === actor && !owner.reactionUsed) {
                    mstate(owner).lastSave = null;
                    const now = judge(roll.die, roll.modifier + 2, roll.dc);
                    if (now > roll.degree && BASIC_SAVE[roll.degree] > 0) {
                        owner.reactionUsed = true;
                        const before = hit.amount;
                        hit.amount = Math.floor((before * BASIC_SAVE[now]) / BASIC_SAVE[roll.degree]);
                        fight.telemetry.add(owner.seat, "mitigated", before - hit.amount, "divine-grace");
                    }
                }
                if (!inAura(owner, actor)) return;
                // Ongoing Selfishness: half the Selfish Shield resistance against the same enemy for the turn.
                if (target === owner && c.selfish?.enemy === actor && c.selfish.round === fight.round) {
                    const prevented = Math.min(hit.amount, c.selfish.amount);
                    hit.amount -= prevented;
                    fight.telemetry.add(owner.seat, "mitigated", prevented, "ongoing-selfishness");
                }
                if (ALLY.has(cause)) {
                    if (target === owner || !inAura(owner, target)) return;
                    // Shield of Reckoning (10th): Shield Block for the ally and the reaction at once, once a round.
                    const reckoning = cfg.reckoning && physical && owner.effects.some((e) => e.shieldRaised) && distance(owner, target) <= 5 && c.reckoningRound !== fight.round;
                    if (!spend(owner)) return;
                    if (reckoning) {
                        c.reckoningRound = fight.round;
                        const blocked = Math.min(cfg.hardness, hit.amount);
                        hit.amount -= blocked;
                        fight.telemetry.add(owner.seat, "mitigated", blocked, "shield-of-reckoning");
                        if (cfg.has("shield-of-grace")) splitGrace(fight, owner, actor, target, hit);
                    }
                    const prevented = Math.min(hit.amount, 2 + level);
                    hit.amount -= prevented;
                    fight.telemetry.add(owner.seat, "mitigated", prevented, `${cause}-reaction`);
                    afterTrigger(fight, owner, actor);
                    if (cause === "redemption") {
                        // weight-of-guilt.json (1st): stupefied 2 in place of enfeebled 2, against a spellcaster.
                        const guilt = cfg.has("weight-of-guilt") && actor.spec.actions.some((a) => a.spell) ? "stupefied" : "enfeebled";
                        addCondition(actor, { slug: guilt, value: 2, source: owner.id, expiry: { of: actor.id, phase: "end", turns: 1 }, feature: "glimpse-of-redemption" });
                        if (cfg.exalts && level >= 11) c.guard = { action: actor.acting, ally: target };
                        if (cfg.lastingDoubt && guilt === "enfeebled") (owner.memory.doubted ??= new Set()).add(actor.id);
                        if (level >= 9) persistent(fight, owner, actor);
                    } else if (cause === "grandeur") {
                        const dazzle = (e, turns) => addCondition(e, { slug: "dazzled", source: owner.id, expiry: { of: owner.id, phase: "end", turns }, feature: "flash-of-grandeur" });
                        dazzle(actor, 2);
                        if (cfg.brilliantFlash) addCondition(actor, { slug: "off-guard", source: owner.id, expiry: { of: actor.id, phase: "start", turns: 1 }, feature: "brilliant-flash" });
                        if (level >= 9) persistent(fight, owner, actor);
                        if (level >= 11) for (const e of foesOf(fight, owner)) if (e !== actor && inAura(owner, e)) dazzle(e, 1);
                    } else if (cause === "liberation") {
                        liberate(cfg.K, cfg, fight, owner, actor, target);
                    } else if (cause === "justice") {
                        const s = cfg.strike;
                        if (withinReach(owner, actor, s.reach ?? 5) && isUp(actor)) {
                            const r = strike(fight, owner, { action: { ...s, id: "retributive-strike", feature: "retributive-strike", ...(cfg.zeal ? { onCrit: cfg.zealCrit } : {}) }, targets: [actor] }, { attacksMade: 0, reaction: true });
                            if (r?.degree >= SUCCESS && level >= 9) persistent(fight, owner, actor);
                        }
                        if (level >= 11) {
                            for (const a of alliesOf(fight, owner, false)) {
                                if (!isUp(a) || a.reactionUsed || !inAura(owner, a) || a.spec.companionOf) continue;
                                const s2 = a.spec.actions.find((x) => x.kind === "strike" && !isRanged(x));
                                if (!s2 || !withinReach(a, actor, s2.reach ?? 5) || !isUp(actor)) continue;
                                a.reactionUsed = true;
                                strike(fight, a, { action: { ...s2, id: "exalted-retribution", feature: "justice-exalted", attack: s2.attack - (cfg.greatness ? 2 : 5) }, targets: [actor] }, { attacksMade: 0, reaction: true });
                            }
                        }
                    }
                    return;
                }
                // The selfish causes: an enemy in the aura damages the champion.
                if (target !== owner || !spend(owner)) return;
                afterTrigger(fight, owner, actor);
                markExtra(owner, actor, extraOf(level, cause));
                if (cause === "desecration") {
                    const amount = level >= 9 && cha >= 3 ? cha + Math.floor(level / 2) : 2 + Math.floor(level / 2);
                    const prevented = Math.min(hit.amount, amount);
                    hit.amount -= prevented;
                    fight.telemetry.add(owner.seat, "mitigated", prevented, "selfish-shield");
                    if (cfg.greatness) addEffect(owner, { slug: "exalted-greatness", feature: "exalted-greatness", modifiers: [{ domains: ["saving-throw"], value: 2, type: "status" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                    if (cfg.ongoing) c.selfish = { enemy: actor, round: fight.round, amount: Math.floor(amount / 2) };
                    if (level >= 11) {
                        for (const e of foesOf(fight, owner)) if (inAura(owner, e)) addEffect(e, { slug: "desecrator-exalted", feature: "desecration-exalted", modifiers: [{ domains: ["attack"], value: -1, type: "status" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                    }
                } else if (cause === "obedience") {
                    const n = nd6(level);
                    // The enemy kneels when an action is worth less to it than the mental damage.
                    const kneel = threatPerAction(fight, actor) < 3.5 * n;
                    if (kneel) addCondition(actor, { slug: "prone", source: owner.id, feature: "iron-command" });
                    else {
                        if (cfg.ironRepercussions) actor.persistent.push({ formula: `${n}d6`, type: "mental", source: owner.id, feature: "iron-command" });
                        else dealDamage(fight, { actor: owner, target: actor, byType: new Map([["mental", rollFormula(`${n}d6`, fight.rng)]]), feature: "iron-command" });
                        if (level >= 9) persistent(fight, owner, actor);
                    }
                    if (level >= 11) for (const e of foesOf(fight, owner)) if (e !== actor && inAura(owner, e)) dealDamage(fight, { actor: owner, target: e, byType: new Map([["mental", cfg.greatness ? Math.floor(rollFormula(`${n}d6`, fight.rng) / 2) : n]]), feature: "obedience-exalted" });
                } else if (cause === "iniquity") {
                    const n = nd6(level);
                    hit.amount += rollFormula(`${n}d6`, fight.rng);
                    const dealt = rollFormula(`${n}d6`, fight.rng) + (cfg.viciousVengeance ? n : 0);
                    const done = dealDamage(fight, { actor: owner, target: actor, byType: new Map([["spirit", dealt]]), feature: "destructive-vengeance" });
                    if (done > 0 && level >= 9) persistent(fight, owner, actor);
                    if (level >= 11) for (const e of foesOf(fight, owner)) if (e !== actor && inAura(owner, e)) dealDamage(fight, { actor: owner, target: e, byType: new Map([["spirit", Math.floor(dealt / 2) + (cfg.greatness ? n : 0)]]), feature: "iniquity-exalted" });
                }
            },
            rollJudged: ({ owner, actor, roller, die, degree, modifier, dc }) => {
                // A save the champion rolls against an enemy's spell (the benchmark caster's area), for Divine Grace.
                if (roller === owner && actor.side !== owner.side) mstate(owner).lastSave = { actor, die, degree, modifier, dc };
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "champion", medic = false } = {}) {
    const cause = CAUSES.includes(subclass) ? subclass : meta.defaultSubclass;
    const reference = String(seat).startsWith("ref-");
    const line = reference ? REFERENCE_LINE : lineFor(cause);
    const chosen = new Set();
    for (const l of [...FEAT_LEVELS, 3]) {
        if (l > level) continue;
        const pick = picks[l] ?? line[l];
        if (pick && pick !== "none") chosen.add(pick);
    }
    for (const [f, needs] of Object.entries(AFTER)) if (chosen.has(f) && !needs.some((n) => chosen.has(n))) chosen.delete(f);
    const has = (slug) => chosen.has(slug);
    const c = chassisFor("champion", {
        level, key: "str",
        attributes: { str: "key", dex: "low", con: "mid", wis: "low", int: "dump", cha: "mid" },
        armor: { category: "heavy", item: 6, dexCap: 0 },
        weapon: { category: "martial" },
        spellAttribute: "cha",
    });
    const rank = highestRank(level);
    const blessings = new Set([...chosen].filter((s) => s.startsWith("blessed-")));
    if (has("second-blessing")) blessings.add(blessings.has("blessed-swiftness") ? "blessed-armament" : "blessed-swiftness");
    for (const [f, blessing] of [["spectral-advance", "blessed-swiftness"], ["swift-paragon", "blessed-swiftness"], ["armament-paragon", "blessed-armament"]]) if (!blessings.has(blessing)) chosen.delete(f);
    // Blessed Shield: a sturdy shield of the level gains 1 Hardness.
    const hardness = shieldHardness(level) + (blessings.has("blessed-shield") ? 1 : 0);
    // Blessed Armament: the sword's critical specialization (off-guard until your next turn) and a fearsome rune
    // (frightened 1 on a critical hit).
    const armament = blessings.has("blessed-armament");
    const base = weaponStrike(c, { id: "longsword", die: "d8", type: "slashing", traits: ["versatile-p"] });
    const longsword = armament ? { ...base, onCrit: [{ type: "condition", slug: "off-guard", duration: { turns: 1, phase: "start" } }, { type: "condition", slug: "frightened", value: has("armament-paragon") ? 2 : 1 }] } : base;
    const zealCrit = [{ type: "damage", formula: `1d${facesOf(base)}`, damageType: "slashing" }, { type: "condition", slug: "slowed", value: 1, duration: { turns: 1, phase: "end", of: "target" } }];
    const cfg = {
        level, cause, cha: c.attr.cha, strike: longsword, hardness,
        reckoning: has("shield-of-reckoning"), brilliantFlash: has("brilliant-flash"), lastingDoubt: has("lasting-doubt"), amplifying: has("amplifying-touch"), ironRepercussions: has("iron-repercussions"),
        ongoing: has("ongoing-selfishness"), viciousVengeance: has("vicious-vengeance"), divineGrace: has("divine-grace"),
        swiftRetribution: has("swift-retribution"), retributiveFocus: has("retributive-focus"), slaughter: has("instrument-of-slaughter"),
        zeal: has("instrument-of-zeal"), zealCrit, desperatePrayer: has("desperate-prayer"), defiance: level >= 19,
        smite: level >= 13 ? 4 : 3,
        has, rank, greatness: has("exalted-greatness"), exalts: !reference, swift: blessings.has("blessed-swiftness"), unholy: UNHOLY.has(cause), oathKind: UNHOLY.has(cause) ? "undead" : "fiend",
    };
    const unholy = UNHOLY.has(cause);
    const holy = domainOf(cfg, c, picks);
    cfg.K = { cstate, inAura: (owner, x) => distance(owner, x) <= cstate(owner).aura, layOnHands: null };
    const actions = [longsword];
    const focusSpells = 1 + (level >= 19 ? 1 : 0) + holy.spells + (has("spectral-advance") ? 1 : 0) + (has("champions-sacrifice") && !unholy ? 1 : 0);
    const shields = has("security");

    if (!unholy && !shields) {
        // Lay on Hands (`spells/focus/lay-on-hands.json`): 6 Hit Points a rank; an ally also +2 status AC for a round.
        // Rejuvenating Touch (18th): 10 temporary Hit Points now and at each of the next 10 rounds.
        const rejuvenating = has("rejuvenating-touch");
        const loh = {
            id: "lay-on-hands", kind: "custom", cost: 1, traits: ["healing", "manipulate", "vitality"], resource: { focus: 1 }, feature: "lay-on-hands",
            candidates: (fight, actor) => alliesOf(fight, actor).filter((a) => !a.dead && a.hp < a.maxHp && distance(actor, a) <= 5).map((a) => ({ targets: [a] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: { kind: "heal", formula: String(6 * rank) }, targets: cand.targets }, state) + (cand.targets[0] !== actor ? 1 : 0),
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                heal(fight, actor, t, 6 * rank, "lay-on-hands");
                // amplifying-touch.json (12th): the ally healed Strikes at +1 status and +1 damage until the end of its next turn.
                if (cfg.amplifying) addEffect(t, { slug: "amplifying-touch", feature: "amplifying-touch", modifiers: [{ domains: ["attack"], value: 1, type: "status" }, { domains: ["damage"], value: 1, type: "untyped" }], expiry: { of: t.id, phase: "end", turns: 2 } }, actor.id);
                if (t !== actor) addEffect(t, { slug: "lay-on-hands", feature: "lay-on-hands", modifiers: [{ domains: ["ac"], value: 2, type: "status" }], expiry: { of: t.id, phase: "end", turns: 1 } }, actor.id);
                if (rejuvenating) {
                    t.temp = Math.max(t.temp, 10);
                    t.memory.rejuvenating = { from: actor.id, rounds: 10 };
                }
            },
        };
        actions.push(loh);
        cfg.K.layOnHands = loh;
        // mercy.json (4th) and greater-mercy.json (8th): Lay on Hands with 2 actions also counteracts a condition from the chosen type's list;
        // the Build takes the mind's (fleeing, frightened, stupefied; with Greater Mercy confused and slowed too), the Roster's commonest.
        if (has("mercy")) {
            const mind = ["fleeing", "frightened", "stupefied", ...(has("greater-mercy") ? ["confused", "slowed"] : [])];
            const mod = c.spellDC - 10;
            actions.push({
                id: "lay-on-hands-mercy", kind: "custom", cost: 2, traits: ["healing", "manipulate", "vitality"], resource: { focus: 1 }, feature: "mercy",
                candidates: (fight, actor) => patientsOf(fight, actor, mind, 5).map((p) => ({ targets: [p.ally], ailment: p.ailment })),
                score: (fight, actor, cand, state) => loh.score(fight, actor, cand, state) * (cand.targets[0].hp < cand.targets[0].maxHp ? 1 : 0) + cand.ailment.worth * liftChance(cand.ailment, { modifier: mod, rank }),
                run: (fight, actor, choice) => {
                    const t = choice.targets[0];
                    loh.run(fight, actor, { targets: [t] });
                    counteractAilment(fight, actor, t, choice.ailment, { modifier: mod, rank, feature: "mercy" });
                },
            });
        }
    } else if (!shields) {
        // Touch of the Void (`spells/focus/touch-of-the-void.json`): 1d6 void a rank, basic Fortitude against the spell
        // DC, −2 status AC for a round on a failure. Cruelty (4th): with 2 actions, enfeebled 1 for the fight too.
        const fail = [{ type: "effect", effect: { slug: "touch-of-the-void", modifiers: [{ domains: ["ac"], value: -2, type: "status" }], duration: { turns: 1, phase: "end", of: "target" } } }];
        const touch = { id: "touch-of-the-void", kind: "save", cost: 1, dc: "spell", save: "fortitude", basic: true, damage: `${rank}d6`, type: "void", range: "touch", resource: { focus: 1 }, traits: ["manipulate", "void"], effects: { failure: fail, criticalFailure: fail } };
        actions.push(touch);
        if (has("cruelty")) {
            // Greater Cruelty (8th): clumsy rather than enfeebled, the better of the two against a melee party.
            const weak = [...fail, { type: "condition", slug: has("greater-cruelty") ? "clumsy" : "enfeebled", value: 1 }];
            actions.push({ ...touch, id: "cruelty", cost: 2, effects: { failure: weak, criticalFailure: weak } });
        }
    }
    if (has("defensive-advance")) {
        // Defensive Advance (1st): Raise a Shield, Stride, and a melee Strike if one is in reach.
        actions.push({
            id: "defensive-advance", kind: "custom", cost: 2, traits: ["flourish", "attack"], feature: "defensive-advance",
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) > 5 && distance(actor, f) <= (actor.spec.speed ?? 25) + 5).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: longsword, targets: cand.targets }, state) + 2,
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                addEffect(actor, { slug: "raise-shield", shieldRaised: true, modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
                offerReactiveStrikes(fight, actor, "move");
                if (isUp(actor)) stride(fight, actor, t, 5);
                if (isUp(actor) && isUp(t) && distance(actor, t) <= 5) strike(fight, actor, { action: longsword, targets: [t] });
            },
        });
    }
    if (has("smite")) {
        // Smite (6th): +3 status damage (+4 at master proficiency) on Strikes at one enemy until the next turn.
        actions.push({
            id: "smite", kind: "custom", cost: 1, traits: ["concentrate"], feature: "smite",
            candidates: (fight, actor) => (cstate(actor).smite ? [] : foesOf(fight, actor).filter((f) => distance(actor, f) <= 10).map((f) => ({ targets: [f] }))),
            score: (fight, actor, cand, state) => (state.actionsLeft >= 2 ? 1.2 * cfg.smite * Math.max(1, 0.6 * (state.actionsLeft - 1)) : 0),
            run: (fight, actor, choice) => { cstate(actor).smite = choice.targets[0].id; },
        });
    }
    if (has("expand-aura")) {
        // Expand Aura (6th): 30 feet until the next turn (the fight from 10th).
        actions.push({
            id: "expand-aura", kind: "custom", cost: 1, traits: ["concentrate"], feature: "expand-aura",
            candidates: (fight, actor) => (cstate(actor).aura > 15 ? [] : [{ targets: [] }]),
            score: (fight, actor) => (alliesOf(fight, actor, false).some((a) => isUp(a) && distance(actor, a) > 15 && distance(actor, a) <= 30) ? 0.6 * Math.max(1, threatPerAction(fight, actor)) : 0),
            run: (fight, actor) => {
                const s = cstate(actor);
                s.aura = 30;
                s.auraUntil = level >= 10 ? null : fight.round + 1;
            },
        });
    }
    if (has("blessed-counterstrike")) {
        // Blessed Counterstrike (12th): one extra weapon die at the enemy who triggered the reaction; a hit gives it
        // weakness of half the level to the party's Strikes until your next turn. Instrument of Zeal adds its crit.
        const v = variant(longsword, { id: "blessed-counterstrike", traits: ["flourish"], dice: 1, ...(cfg.zeal ? { onCrit: [...(longsword.onCrit ?? []), ...zealCrit] } : {}), needs: (actor, t) => cstate(actor).triggered === t });
        actions.push(strikeThen(v, { id: "blessed-counterstrike", traits: ["flourish"], needs: (actor, t) => cstate(actor).triggered === t }, (fight, actor, target, result) => {
            if (result?.degree >= SUCCESS && isUp(target)) addEffect(target, { slug: "blessed-counterstrike", feature: "blessed-counterstrike", modifiers: [], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
        }));
    }
    // faithful-steed.json (1st): a young animal companion as a mount, Commanded for 1 action to take 2 of its own; Loyal Warhorse makes it mature,
    // Imposing Destrier nimble, Auspicious Mount specialized. Heal Mount (8th): Lay on Hands restores 10 Hit Points, 10 more a rank above 1st.
    // Steed's Toppling Strike (12th, flourish): the mount Strikes the enemy that triggered the reaction, one die more, and a hit topples it.
    const companions = [];
    if (has("faithful-steed")) {
        const horse = animalCompanion(level, { id: "horse", name: "Mount", mount: true, mature: has("loyal-warhorse"), nimble: has("imposing-destrier"), specialized: has("auspicious-mount") });
        companions.push(horse);
        actions.push(commandAction({ id: "command-an-animal", companion: "horse", feature: "Command an Animal" }));
        if (has("heal-mount") && !unholy) {
            const amount = 10 * rank;
            actions.push({
                id: "heal-mount", kind: "custom", cost: 1, traits: ["healing", "manipulate", "vitality"], resource: { focus: 1 }, feature: "heal-mount",
                candidates: (fight, actor) => { const m = companionOf(fight, actor, "horse"); return m && !m.dead && m.hp < m.maxHp ? [{ targets: [m] }] : []; },
                score: (fight, actor, cand) => 0.6 * Math.min(cand.targets[0].maxHp - cand.targets[0].hp, amount),
                run: (fight, actor, choice) => heal(fight, actor, choice.targets[0], amount, "heal-mount"),
            });
        }
        if (has("steeds-toppling-strike")) {
            const hoof = { ...horse.actions[0], id: "steeds-toppling-strike", feature: "steeds-toppling-strike", damage: horse.actions[0].damage.replace(/^(\d+)/, (m) => String(Number(m) + 1)) };
            actions.push({
                id: "steeds-toppling-strike", kind: "custom", cost: 1, traits: ["flourish"], feature: "steeds-toppling-strike",
                candidates: (fight, actor) => { const m = companionOf(fight, actor, "horse"); const t = cstate(actor).triggered; return m && isUp(m) && t && isUp(t) && actor.memory.commandedRound !== fight.round ? [{ targets: [t] }] : []; },
                score: (fight, actor, cand) => 0.6 * cand.targets[0].spec.actions.length + 4,
                run: (fight, actor, choice) => {
                    actor.memory.commandedRound = fight.round;
                    const m = companionOf(fight, actor, "horse");
                    const r = strike(fight, m, { action: hoof, targets: choice.targets }, { attacksMade: 0 });
                    if (r?.degree >= SUCCESS && isUp(choice.targets[0])) addCondition(choice.targets[0], { slug: "prone", source: actor.id, feature: "steeds-toppling-strike" });
                },
            });
        }
    }
    if (has("gruesome-strike")) {
        // Gruesome Strike (12th): at the enemy carrying the reaction's extra damage, which is doubled on this Strike.
        const g = strikeThen(longsword, { id: "gruesome-strike", needs: (actor, t) => cstate(actor).extra.has(t.id) && !t.immuneTo.has(`gruesome:${actor.id}`) }, (fight, actor, target) => target.immuneTo.add(`gruesome:${actor.id}`));
        g.doublesExtra = true;
        actions.push(g);
    }
    actions.push(...extraActions(cfg.K, cfg, c), ...holy.actions);
    const reactions = ["shield-block", ...(has("reactive-strike") ? ["reactive-strike"] : [])];
    const plugins = [
        championPlugin(cfg),
        martialPlugin({
            shieldWarden: has("shield-warden") && !has("shield-of-reckoning"),
            ...(has("shield-of-grace") ? { onWarden: splitGrace } : {}),
            quickShieldBlock: has("quick-shield-block"),
            divineReflexes: has("divine-reflexes"),
            shieldAlwaysRaised: has("shield-paragon"),
        }),
    ];
    if (WATCHES.some(has) || (cfg.exalts && cause === "redemption" && level >= 11)) plugins.push(extraPlugin(cfg.K, cfg));
    plugins.push(...holy.plugins);
    // The oaths (oath-of-the-slayer.json, oath-of-the-defender.json) name a kind of enemy for the day: the most common in the Roster the champion's
    // sanctity allows, a fiend for a holy champion and an undead for an unholy one. The auras (aura-of-faith.json, aura-of-righteousness.json,
    // aura-of-determination.json) give each ally within them, as its turn begins, what they grant.
    const oathKind = unholy ? "undead" : "fiend";
    // radiant-armament.json (10th): the Holy (or Unholy) rune on the armament: +1d4 spirit damage against creatures of the other sanctity.
    if (has("radiant-armament")) plugins.push({ id: "radiant-armament", on: { encounterStart: ({ owner }) => addEffect(owner, { slug: "radiant-armament", feature: "radiant-armament", extraDamage: [{ traits: [unholy ? "holy" : "unholy"], damage: "1d4", type: "spirit" }] }, owner.id) } });
    // divine-wall.json (12th): with a shield, every space adjacent to the champion is difficult terrain for its enemies (the ring is set again where it stands each turn).
    if (has("divine-wall")) plugins.push({ id: "divine-wall", on: { turnStart: ({ fight, owner, actor }) => {
        if (actor !== owner || !isUp(owner)) return;
        removeObstacles(fight, owner.id, "divine-wall");
        const squares = [];
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) squares.push({ x: owner.position.x + i * 5, y: owner.position.y + j * 5 });
        addObstacle(fight, { id: "divine-wall", owner: owner.id, kind: "difficult", squares });
    } } });
    const gifts = { faith: has("aura-of-faith"), righteous: has("aura-of-righteousness") && !unholy, mind: has("aura-of-determination"), defender: has("oath-of-the-defender") };
    if (has("oath-of-the-slayer") || Object.values(gifts).some(Boolean)) {
        const giftTo = (fight, owner, a) => {
            a.effects = a.effects.filter((e) => e.slug !== "champion-aura-gifts");
            if (!isUp(a) || distance(owner, a) > cstate(owner).aura) return;
            const self = a === owner;
            const resistsFrom = [...(gifts.righteous ? [{ traits: ["unholy"], amount: 5 }] : []), ...(gifts.defender && !self ? [{ traits: [oathKind], amount: at({ 1: 2, 7: 3, 12: 4, 17: 5 }, level) }] : [])];
            const saveBonuses = gifts.mind ? ["mental", "morph", "polymorph"].map((vs) => ({ value: 1, type: "status", vs })) : [];
            const damageTags = gifts.faith && !self ? [unholy ? "unholy" : "holy"] : [];
            if (resistsFrom.length || saveBonuses.length || damageTags.length) addEffect(a, { slug: "champion-aura-gifts", feature: "champion-aura", resistsFrom, saveBonuses, damageTags }, owner.id);
        };
        plugins.push({
            id: "champion-gifts",
            on: {
                encounterStart: ({ fight, owner }) => {
                    if (has("oath-of-the-slayer")) addEffect(owner, { slug: "oath-of-the-slayer", feature: "oath-of-the-slayer", extraDamage: [{ traits: [oathKind], damage: String(at({ 1: 1, 7: 2, 14: 3 }, level)), type: "spirit" }] }, owner.id);
                    for (const a of alliesOf(fight, owner)) giftTo(fight, owner, a);
                },
                turnStart: ({ fight, actor, owner }) => {
                    if (actor.side === owner.side) giftTo(fight, owner, actor);
                },
            },
        });
    }
    const resist = has("sacred-defender") ? { bludgeoning: 5, piercing: 5, slashing: 5 } : null;
    // aura-of-life.json (14th): the champion and allies in its aura resist 5 void damage; aura-of-courage.json (4th, holy): at the end of its turn each ally in the aura lowers its frightened by 1.
    if (has("aura-of-life") || has("aura-of-courage")) {
        plugins.push({
            id: "champion-auras",
            on: {
                beforeDamage: ({ fight, target, hit, byType, owner }) => {
                    if (!has("aura-of-life") || !byType?.has("void") || target.side !== owner.side || distance(owner, target) > cstate(owner).aura) return;
                    const prevented = Math.min(hit.amount, 5, byType.get("void"));
                    hit.amount -= prevented;
                    fight.telemetry.add(owner.seat, "mitigated", prevented, "aura-of-life");
                },
                turnEnd: ({ fight, actor, owner }) => {
                    if (actor !== owner || !has("aura-of-courage") || !isUp(owner)) return;
                    for (const a of alliesOf(fight, owner)) {
                        const f = a.conditions.get("frightened");
                        if (!f || !isUp(a) || distance(owner, a) > cstate(owner).aura) continue;
                        f.value -= 1;
                        if (f.value <= 0) a.conditions.delete("frightened");
                    }
                },
            },
        });
    }
    return {
        id: seat, name: "Champion", side: "party", level, subclass: cause, traits: [unholy ? "unholy" : "holy"],
        hp: c.hp, ac: c.ac,
        speed: 25 + (blessings.has("blessed-swiftness") ? 5 : 0),
        perception: c.perception, saves: c.saves, classDC: c.classDC, tradition: "divine", spellDC: c.spellDC,
        shield: { ac: 2, hardness },
        reactions,
        saveAdjustments: saveAdjustmentsAt("champion", level),
        resources: { focus: Math.min(3, focusSpells) },
        ...(resist ? { iwr: { resistances: resist } } : {}),
        // The no-healer party's medic: Medicine, the skill it raises second.
        ...(medic ? { medicine: bestTreatWounds(skillModifier(c.attr.wis, secondarySkill(level), level), secondarySkill(level)) } : {}),
        actions,
        ...(companions.length ? { companions } : {}),
        plugins: companions.length ? [...plugins, { id: "champion-mount", on: {
            encounterStart: ({ owner }) => { owner.memory.commandedRound = null; },
            turnEnd: ({ fight, actor, owner }) => {
                if (actor !== owner || !has("loyal-warhorse") || owner.memory.commandedRound === fight.round || !isUp(owner)) return;
                const m = companionOf(fight, owner, "horse");
                if (m && isUp(m)) fight.subTurn(m, 1);
            },
        } }] : plugins,
        policy: { score: (cand, { actor, state }) => (martialAllowed(actor, cand.action, cand.targets?.[0], state) ? undefined : 0) },
        coverage: { modelled: [`${cause} cause`, ...[...chosen].filter((s) => ALL_PLAYED.includes(s))], unmodelled: [] },
    };
}

