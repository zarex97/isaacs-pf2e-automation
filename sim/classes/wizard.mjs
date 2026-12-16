/**
 * Wizard (Player Core): a prepared arcane caster. Int key, unarmoured, at the back. Every remaster arcane school is a
 * Subclass; the arcane thesis is Slot 0 (chosen at 1st, before any feat), so a Swap can change it alone.
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`):
 *   - class-features/wizard-spellcasting.json — two 1st-rank slots and five cantrips at 1st, the full-caster table,
 *     one extra curriculum spell of each rank it can cast from its school;
 *   - class-features/school-of-*.json — the seventeen remaster schools, their curricula and school spells (initial;
 *     advanced through Advanced School Spell at 8th, which also raises the pool). Rooted Wisdom takes its
 *     Tempest-Sun Mages branch (class-features/tempest-sun-mages.json), the branch with blasts;
 *   - class-features/arcane-bond.json, actions/drain-bonded-item.json — once per day recast a spell already cast,
 *     read as one extra top-rank slot per day (unified magical theory: one per rank it can cast);
 *   - class-features/arcane-thesis.json and its five theses; class-features/archwizards-spellcraft.json (10th rank at 19);
 *   - feats/class/wizard/** for every feat played below; spells/** for every spell (focus spells in spells/focus);
 *   - proficiencies (spellcasting expert 7, master 15, legendary 19; Prodigious Will 17) from sim/data/paizo-classes.json.
 *
 * The thesis, as modelled:
 *   spell-blending        (the Default) at daily preparations two slots of each of the lowest ranks — every rank up to
 *                         four below the highest, and always the 1st — become one slot two ranks higher;
 *   experimental-spellshaping  Widen Spell free, and from 4th a daily spellshape feat of up to half its level
 *                         (Elemental Defense, Knockback Spell at 16th, Quickened Casting at 20th);
 *   staff-nexus           a makeshift staff holding force barrage (1st rank), charged each day by expending the lowest
 *                         spells (one, two at 8th, three at 16th) for as many casts as their ranks;
 *   spell-substitution, improved-familiar-attunement   nothing a fight here reads: every fight of a day is the same
 *                         cell, so re-preparing between them changes no plan, and a familiar's abilities never act.
 *
 * Sustained spells are Sustained for real (engine/sustain.mjs): a spell whose pf2e duration is sustained lasts while
 * its caster spends the action, to its maximum duration, and SUSTAINED below says what each Sustain does again
 * (implosion's new target, circle of weakness's new saves, animated assault's damage); protective wards grows 5 ft a
 * Sustain from 5 ft; Effortless Concentration Sustains the best running spell free as each turn begins.
 *
 * Approximations: a spell's lasting effect is as the HAND table reads it; "stupefied" lowers only a spell DC (the
 * benchmark spellcaster's area); heroism's touch is read as a pre-fight cast that reaches its ally; haste's extra
 * action may be spent on anything, not only Strike and Stride; an area that hurts whoever ends a turn in it (conjured
 * clockwork, ice storm, voracious gestalt) is read as one save a round for its occupants, as it is Sustained.
 *
 * Default lines come from the guides (sources below), majority pick; the dissent is noted beside each Slot.
 *   RPGBOT remastered wizard, schools, thesis, feats and arcane list (Oct 2026):
 *     https://rpgbot.net/p2/characters/classes/remastered-wizard/ (and /arcane-schools/, /arcane-thesis/, /wizard-feats/)
 *     https://rpgbot.net/p2/characters/remastered-arcane-spell-list/
 *   Gortle's remastered spell guide (Aug 2026): https://docs.google.com/document/u/0/d/16Jw63bxQsTLTWwfa072XusX6ctFNsYr1aJO7Vq-bh8k/mobilebasic
 *   Tarondor's Remastered Wizard v4.0 (Jul 2024): https://docs.google.com/document/d/1nMvKYaoImIfQFUo9mCRgg8KyUQw48AWFt4xKixoM6RY/
 *   r/Pathfinder2e: school analysis https://www.reddit.com/r/Pathfinder2e/comments/191dkc1/, thesis
 *     https://www.reddit.com/r/Pathfinder2e/comments/1jr59t0/, best school (2026) https://www.reddit.com/r/Pathfinder2e/comments/1v81s15/,
 *     Quickened Casting https://www.reddit.com/r/Pathfinder2e/comments/1efwwpu/
 *   Paizo forums, "Wizard feats are better than you think" (Aug 2026): https://paizo.com/threads/rzs8p1ig
 *   Know Direction, Impossible Magic (Jul 2026): https://knowdirectionpodcast.com/2026/07/investing-in-impossible-magic/
 *
 * This file also exports the caster helpers bard.mjs and druid.mjs build on (`castSpell`, `autoHit`, `casterPolicy`,
 * `preparedSlots`, `withShapes`, `casterPlugin`, the HAND spells), so a fix to how a spell is read lands in all three.
 */
import SPELLS from "../data/paizo-spells.json" with { type: "json" };
import { counterspellPlugin } from "./counterspell.mjs";
import { SINS, extraActions, extraPlugins, sinSpell } from "./wizard/extras.mjs";
import { paizoItem } from "../catalogue.mjs";
import { applyIWR } from "../rules/damage.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { addCondition, addEffect, has } from "../rules/conditions.mjs";
import { CRITICAL_SUCCESS } from "../rules/degree.mjs";
import { areaTargets, dealDamage, heal, saveAction } from "../engine/actions.mjs";
import { moveToward } from "../engine/grid.mjs";
import { alliesOf, distance, foesOf, isSpellAction, isUp } from "../engine/state.mjs";
import { strikeEV } from "../engine/ev.mjs";
import { effectValue, pressureOn, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { cantripRank, chassisFor, fullCasterSlots, highestRank, primarySkill, saveAdjustmentsAt, shieldHardness, skillModifier, spell } from "./paizo.mjs";

/* ------------------------------------------------------------------------------------------------ */
/*  Shared caster helpers (bard.mjs and druid.mjs import these)                                      */
/* ------------------------------------------------------------------------------------------------ */

/** pf2e's "for N rounds" from the caster's turn: gone as the caster's Nth next turn starts. */
export const rounds = (turns = 1) => ({ turns, phase: "start" });

/** A condition effect, optionally timed. */
export const cond = (slug, value = 1, turns = null) => ({ type: "condition", slug, value, ...(turns ? { duration: rounds(turns) } : {}) });

export const ONE_MINUTE = 10;

/**
 * feats/class/shared-class-feats/level-16/effortless-concentration.json (bard, druid, necromancer, sorcerer, summoner,
 * witch, wizard): as each turn begins, the effects of a Sustain for one active class spell — a spec's `freeSustain`
 * (engine/fight.mjs). Every spell a Build here casts is a class spell.
 */
export const EFFORTLESS = { feature: "effortless-concentration", spellsOnly: true };

/** Stupefied, as an effect: the engine's conditions carry no spell penalty, so it lowers the target's spell DC. */
export const stupefied = (v, turns = 1) => ({ type: "effect", effect: { slug: "stupefied", modifiers: [{ domains: ["spell-dc"], value: -v, type: "status" }], duration: rounds(turns) } });

/** A −1 status penalty to one save, as an effect (appeal to authority). */
const savePenalty = (slug, save, v, turns) => ({ type: "effect", effect: { slug, modifiers: [{ domains: [save], value: -v, type: "status" }], duration: rounds(turns) } });

/** A rough hit-point worth for debuff effects the greedy policy reads as 0 (a spell penalty, a save penalty). */
function effectsWorth(fight, actor, targets, effects) {
    let total = 0;
    for (const t of targets) {
        for (const e of effects ?? []) {
            if (e.type !== "effect") continue;
            const mods = e.effect.modifiers ?? [];
            if (mods.some((m) => m.domains.includes("spell-dc"))) total += t.spec.spellDC ? 0.05 * 3 * threatPerAction(fight, t) * Math.abs(mods[0].value) : 0;
            else if (mods.some((m) => ["will", "fortitude", "reflex"].some((d) => m.domains.includes(d)))) total += 0.05 * threatPerAction(fight, actor) * 3 * ((e.effect.duration?.turns ?? 1) > 1 ? 3 : 1);
            if (e.effect.weakness) total += e.effect.weakness * 1.5;
        }
    }
    return total;
}

/** An ally buff on the single best ally in range (heroism, halcyon mists): a custom action valued as a buff is. */
function oneAllyBuff({ id, name, cost = 2, rank, range = 30, traits = ["concentrate", "manipulate"], effect, self = false, worth }) {
    return {
        id, name, kind: "custom", cost, rank, range, traits, spell: true,
        candidates: (fight, actor) => alliesOf(fight, actor)
            .filter((a) => isUp(a) && (self || a !== actor) && distance(actor, a) <= range && !a.effects.some((e) => e.slug === effect.slug))
            .map((a) => ({ targets: [a] })),
        score: (fight, actor, cand) => (worth ? worth(fight, actor, cand.targets[0]) : scoreOf(fight, actor, { action: { kind: "buff", effect }, targets: cand.targets })),
        run: (fight, actor, choice) => {
            for (const t of choice.targets) addEffect(t, { feature: id, ...effect, expiry: { of: actor.id, phase: "start", turns: effect.duration?.turns ?? 1 } }, actor.id);
        },
    };
}

/** Haste (spells/rank-3/haste.json) and the like: quickened allies, an extra action each turn while it lasts. */
export function quickenAllies({ id, name, cost, rank, range = 30, count = 1, turns = ONE_MINUTE, traits = ["concentrate", "manipulate"], resource, extra = {} }) {
    return {
        id, name, kind: "custom", cost, rank, range, traits, spell: true, ...(resource ? { resource } : {}), ...extra,
        candidates: (fight, actor) => {
            const allies = alliesOf(fight, actor)
                .filter((a) => isUp(a) && a !== actor && distance(actor, a) <= range && !a.effects.some((e) => e.quickened)
                    && a.spec.actions.some((x) => x.kind === "strike"))
                .sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a))
                .slice(0, count);
            return allies.length ? [{ targets: allies }] : [];
        },
        // An extra action a round for the rounds a fight has left (about three), each worth the ally's third Strike.
        score: (fight, actor, cand) => cand.targets.reduce((s, t) => s + Math.min(turns, 3) * thirdStrike(fight, t), 0),
        run: (fight, actor, choice) => {
            for (const t of choice.targets) addEffect(t, { slug: id, quickened: true, feature: id, expiry: { of: actor.id, phase: "start", turns } }, actor.id);
        },
    };
}

/** What one more action is worth to an ally: its best Strike at the third attack's penalty, against its nearest foe. */
function thirdStrike(fight, t) {
    const foes = foesOf(fight, t);
    if (!foes.length) return 0;
    const f = foes.reduce((a, b) => (distance(t, a) <= distance(t, b) ? a : b));
    let best = 0;
    for (const a of t.spec.actions) if (a.kind === "strike") best = Math.max(best, strikeEV(fight, t, a, f, { attacksMade: 2 }));
    return best;
}

/**
 * Spells the extractor cannot read (lasting effects) or reads too coarsely, written by hand from the spell text in
 * `packs/pf2e/spells/`. Each returns an action spec at `rank`.
 */
export const HAND = {
    // spells/rank-1/fear.json: Will; frightened 1 / 2 / 3 (+ fleeing 1 round, not modelled). Heightened (3rd): 5 targets.
    fear: (rank) => ({
        id: "fear", name: "Fear", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "will",
        traits: ["concentrate", "emotion", "fear", "manipulate", "mental"],
        area: rank >= 3 ? { type: "burst", size: 30, maxTargets: 5 } : { type: "single" },
        effects: { success: [cond("frightened", 1)], failure: [cond("frightened", 2)], criticalFailure: [cond("frightened", 3)] },
    }),
    // spells/rank-3/slow.json: Fortitude; slowed 1 for 1 round on a success, 1 minute on a failure. Heightened (6th): 10 targets.
    slow: (rank) => ({
        id: "slow", name: "Slow", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "fortitude",
        traits: ["concentrate", "manipulate"],
        area: rank >= 6 ? { type: "burst", size: 30, maxTargets: 10 } : { type: "single" },
        effects: {
            success: [cond("slowed", 1, 1)],
            failure: [cond("slowed", 1, ONE_MINUTE)],
            criticalFailure: [cond("slowed", 1, ONE_MINUTE)],
        },
    }),
    // spells/rank-5/synesthesia.json: Will; clumsy 3, everything concealed from it (read as dazzled), a DC 5 flat check on
    // concentrate actions and −10 ft Speed (neither modelled); 1 round on a success, 1 minute on a failure, + stunned 2 on
    // a critical failure. Heightened (9th): 5 targets.
    synesthesia: (rank) => {
        const hit = (turns) => [cond("clumsy", 3, turns), cond("dazzled", 1, turns)];
        return {
            id: "synesthesia", name: "Synesthesia", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "will",
            traits: ["concentrate", "manipulate", "mental"],
            area: rank >= 9 ? { type: "burst", size: 30, maxTargets: 5 } : { type: "single" },
            effects: { success: hit(1), failure: hit(ONE_MINUTE), criticalFailure: [...hit(ONE_MINUTE), cond("stunned", 2)] },
        };
    },
    // spells/rank-1/dizzying-colors.json: 15-ft cone, Will, incapacitation; dazzled 1 round / stunned 1 + blinded 1 round +
    // dazzled 1 minute / stunned for 1 round (all its actions, read as stunned 3) + blinded 1 minute.
    "dizzying-colors": (rank) => ({
        id: "dizzying-colors", name: "Dizzying Colors", kind: "save", cost: 2, rank, range: 15, dc: "spell", save: "will",
        traits: ["concentrate", "illusion", "manipulate", "visual"], incapacitation: true,
        area: { type: "cone", size: 15 },
        effects: {
            success: [cond("dazzled", 1, 1)],
            failure: [cond("stunned", 1), cond("blinded", 1, 1), cond("dazzled", 1, ONE_MINUTE)],
            criticalFailure: [cond("stunned", 3), cond("blinded", 1, ONE_MINUTE)],
        },
    }),
    // spells/focus/scramble-body.json: Fortitude; sickened 1 / sickened 2 and slowed 1 while sickened. pf2e ends sickened
    // when the creature retches (an action, Fortitude save); the enemies never do here, so it is read as 2 rounds.
    "scramble-body": (rank) => ({
        id: "scramble-body", name: "Scramble Body", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "fortitude",
        traits: ["concentrate", "focus", "manipulate", "wizard"], area: { type: "single" },
        effects: { failure: [cond("sickened", 1, 2)], criticalFailure: [cond("sickened", 2, 2), cond("slowed", 1, 2)] },
    }),
    // spells/focus/charming-push.json: 1 action, Will, incapacitation. Its success and failure only protect the caster
    // (who stands at the back); the critical failure stuns 1.
    "charming-push": (rank) => ({
        id: "charming-push", name: "Charming Push", kind: "save", cost: 1, rank, range: 30, dc: "spell", save: "will",
        traits: ["concentrate", "focus", "mental", "wizard"], incapacitation: true, area: { type: "single" },
        effects: { criticalFailure: [cond("stunned", 1)] },
    }),
    // spells/focus/debilitating-terror.json (Red Mantis): the same shape as charming push — 1 action, Will, incapacitation;
    // only the critical failure (stunned 1) reaches past the caster.
    "debilitating-terror": (rank) => ({
        id: "debilitating-terror", name: "Debilitating Terror", kind: "save", cost: 1, rank, range: 30, dc: "spell", save: "will",
        traits: ["concentrate", "fear", "focus", "incapacitation", "mental", "wizard"], incapacitation: true, area: { type: "single" },
        effects: { criticalFailure: [cond("stunned", 1)] },
    }),
    // spells/rank-1/befuddle.json: Will; clumsy 1 + stupefied 1 / clumsy 2 + stupefied 2 / clumsy 3 + stupefied 3 (and
    // confused, not modelled), all for 1 round.
    befuddle: (rank) => ({
        id: "befuddle", name: "Befuddle", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "will",
        traits: ["concentrate", "emotion", "manipulate", "mental"], area: { type: "single" },
        effects: {
            success: [cond("clumsy", 1, 1), stupefied(1)],
            failure: [cond("clumsy", 2, 1), stupefied(2)],
            criticalFailure: [cond("clumsy", 3, 1), stupefied(3)],
        },
    }),
    // spells/rank-5/synaptic-pulse.json: 30-ft emanation of enemies, Will, incapacitation; stunned 1 / 2 / for 1 round
    // (read as stunned 3).
    "synaptic-pulse": (rank) => ({
        id: "synaptic-pulse", name: "Synaptic Pulse", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "will",
        traits: ["concentrate", "incapacitation", "manipulate", "mental"], incapacitation: true,
        area: { type: "emanation", size: 30 },
        effects: { success: [cond("stunned", 1)], failure: [cond("stunned", 2)], criticalFailure: [cond("stunned", 3)] },
    }),
    // spells/rank-5/wave-of-despair.json: 30-ft cone (60 ft at 7th), Will. A success or failure makes the creature save
    // again each turn or be slowed 1 for it (1 round / 1 minute): read as nothing / slowed 1 for 2 rounds; a critical
    // failure slows 1 for 1 minute outright.
    "wave-of-despair": (rank) => ({
        id: "wave-of-despair", name: "Wave of Despair", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "will",
        traits: ["concentrate", "emotion", "manipulate", "mental"], area: { type: "cone", size: rank >= 7 ? 60 : 30 },
        effects: { failure: [cond("slowed", 1, 2)], criticalFailure: [cond("slowed", 1, ONE_MINUTE)] },
    }),
    // spells/rank-3/haste.json: one ally quickened for 1 minute (6 allies from 7th).
    haste: (rank) => quickenAllies({ id: "haste", name: "Haste", cost: 2, rank, count: rank >= 7 ? 6 : 1 }),
    // spells/rank-3/heroism.json: +1 status to attack rolls, Perception, saves and skills for 10 minutes; +2 at 6th, +3 at 9th.
    heroism: (rank) => {
        const v = rank >= 9 ? 3 : rank >= 6 ? 2 : 1;
        return oneAllyBuff({
            id: "heroism", name: "Heroism", rank, cost: 2, traits: ["concentrate", "manipulate", "mental"],
            effect: { slug: "heroism", modifiers: [{ domains: ["attack"], value: v, type: "status" }, { domains: ["saving-throw"], value: v, type: "status" }], duration: rounds(100) },
        });
    },
    // spells/focus/appeal-to-authority.json (Breathtaking Influence): 1 action, Will; −1 status to saves against the
    // caster's emotion effects (read as Will saves) until it saves again (success: 1 round) or for 1 minute.
    "appeal-to-authority": (rank) => ({
        id: "appeal-to-authority", name: "Appeal to Authority", kind: "save", cost: 1, rank, range: 30, dc: "spell", save: "will",
        traits: ["concentrate", "emotion", "focus", "mental", "subtle", "wizard"], area: { type: "single" },
        effects: { success: [savePenalty("appeal-to-authority", "will", 1, 1)], failure: [savePenalty("appeal-to-authority", "will", 1, ONE_MINUTE)], criticalFailure: [savePenalty("appeal-to-authority", "will", 1, ONE_MINUTE)] },
        worth: (fight, actor, cand) => effectsWorth(fight, actor, cand.targets, [savePenalty("x", "will", 1, ONE_MINUTE)]) * 0.6,
    }),
    // spells/focus/unexpected-windfall.json (Kalistrade): Fortitude; encumbered (clumsy 1, and −10 ft not modelled) for
    // 1 round / for as long as the spell is Sustained, + prone on a critical failure.
    "unexpected-windfall": (rank) => ({
        id: "unexpected-windfall", name: "Unexpected Windfall", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "fortitude",
        traits: ["concentrate", "focus", "manipulate", "metal", "wizard"], area: { type: "single" },
        effects: { success: [cond("clumsy", 1, 1)], failure: [cond("clumsy", 1, ONE_MINUTE)], criticalFailure: [cond("clumsy", 1, ONE_MINUTE), cond("prone")] },
    }),
    // spells/focus/grasping-vine.json (the Reclamation): Reflex; grabbed until the end of the caster's next turn on a
    // success, and on a failure for as long as the spell is Sustained (its Reposition is not modelled).
    "grasping-vine": (rank) => ({
        id: "grasping-vine", name: "Grasping Vine", kind: "save", cost: 2, rank, range: 60, dc: "spell", save: "reflex",
        traits: ["concentrate", "focus", "manipulate", "plant", "wizard", "wood"], area: { type: "single" },
        effects: { success: [cond("grabbed", 1, 1)], failure: [cond("grabbed", 1, ONE_MINUTE)], criticalFailure: [cond("grabbed", 1, ONE_MINUTE)] },
        sustain: { max: ONE_MINUTE },
    }),
    // spells/focus/unsettling-perspective.json (Keen Inquiry, advanced): 1 action, 2d10 mental, Will; half on a success;
    // the snapshot has no heightening, so it stays 2d10. A critical failure stuns 1.
    "unsettling-perspective": (rank) => ({
        id: "unsettling-perspective", name: "Unsettling Perspective", kind: "save", cost: 1, rank, range: 30, dc: "spell", save: "will",
        basic: true, damage: [{ formula: "2d10", type: "mental" }], traits: ["concentrate", "emotion", "focus", "mental", "wizard"],
        area: { type: "single" }, effects: { criticalFailure: [cond("stunned", 1)] },
    }),
    // spells/focus/circle-of-weakness.json (Quantic Control): a 15-ft burst within 60 ft, Fortitude, as it is cast and
    // the first time it is Sustained each turn (SUSTAINED); weakness 1 (+1 per 2 ranks), doubled on a failure, to the
    // caster's damage type for 1 round; immobilized 1 round as well on a critical failure. The weakness is read off the
    // caster's own damage only (its plugin).
    "circle-of-weakness": (rank) => {
        const v = 1 + Math.floor((rank - 1) / 2);
        const weak = (w) => ({ type: "effect", effect: { slug: "circle-of-weakness", weakness: w, modifiers: [], duration: rounds(1) } });
        return {
            id: "circle-of-weakness", name: "Circle of Weakness", kind: "save", cost: 1, rank, range: 60, dc: "spell", save: "fortitude",
            traits: ["concentrate", "focus", "manipulate", "wizard"], area: { type: "burst", size: 15 },
            effects: { success: [weak(v)], failure: [weak(2 * v)], criticalFailure: [weak(2 * v), cond("immobilized", 1, 1)] },
            worth: (fight, actor, cand) => cand.targets.length * 2 * v,
        };
    },
    // spells/focus/halcyon-mists.json (Rooted Wisdom): 2 actions, an ally gains (rank)d8 temporary HP, one persistent
    // damage ends, and it is concealed until its next turn starts.
    "halcyon-mists": (rank) => ({
        id: "halcyon-mists", name: "Halcyon Mists", kind: "custom", cost: 2, rank, range: 30, spell: true,
        traits: ["concentrate", "focus", "manipulate", "water"],
        candidates: (fight, actor) => alliesOf(fight, actor).filter((a) => isUp(a) && distance(actor, a) <= 30 && a.hp < a.maxHp).map((a) => ({ targets: [a] })),
        score: (fight, actor, cand) => {
            const t = cand.targets[0];
            const temp = Math.max(0, averageOf(`${rank}d8`) - t.temp);
            return 0.6 * Math.min(temp, pressureOn(fight, t)) + (t.persistent.length ? 6 * rank : 0) + 0.3 * pressureOn(fight, t);
        },
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            t.temp = Math.max(t.temp, rollFormula(`${rank}d8`, fight.rng));
            t.persistent = t.persistent.slice(1);
            addEffect(t, { slug: "halcyon-mists", concealed: true, feature: "halcyon-mists", expiry: { of: t.id, phase: "start", turns: 1 } }, actor.id);
        },
    }),
};

/** Corrections to what the extractor reads, by slug: areas it cannot see, saves whose success still halves, riders. */
const TWEAKS = {
    // spells/spells/cantrips: electric arc hits one or two creatures.
    "electric-arc": () => ({ area: { type: "burst", size: 30, maxTargets: 2 } }),
    // telekinetic projectile deals bludgeoning, piercing or slashing (the extractor reads it untyped).
    "telekinetic-projectile": (r, a) => ({ damage: a.damage.map((d) => ({ ...d, type: "bludgeoning" })) }),
    // ignition: a critical hit adds 1d4 persistent fire per rank.
    ignition: (r) => ({ onCrit: [{ type: "persistent", formula: `${r}d4`, damageType: "fire" }] }),
    // daze: stunned 1 on a critical failure.
    daze: () => ({ effects: { criticalFailure: [cond("stunned", 1)] } }),
    // chain lightning arcs to creature after creature within 30 ft of the last: read as a 30-ft burst.
    "chain-lightning": () => ({ area: { type: "burst", size: 30 } }),
    // falling stars: four 40-ft bursts, one basic Reflex save each.
    "falling-stars": () => ({ area: { type: "burst", size: 40 } }),
    // cataclysm: range 1,000 ft (the extractor reads "1,000 feet" as 0).
    cataclysm: () => ({ range: 500 }),
    // noise blast: success halves; deafened (not modelled), stunned 1 on a critical failure.
    "noise-blast": () => ({ basic: true, effects: { criticalFailure: [cond("stunned", 1)] } }),
    // vision of death: success halves; frightened 1 / 2 / 4 (+ fleeing, not modelled).
    "vision-of-death": () => ({
        basic: true,
        effects: { success: [cond("frightened", 1)], failure: [cond("frightened", 2)], criticalFailure: [cond("frightened", 4)] },
    }),
    // canticle of everlasting grief: frightened 1 / 3 / 4 (the curse on bonuses is not modelled).
    "canticle-of-everlasting-grief": () => ({
        effects: { success: [cond("frightened", 1)], failure: [cond("frightened", 3)], criticalFailure: [cond("frightened", 4)] },
    }),
    // phantasmal calamity: a critical failure may trap the creature, stunned for up to a minute (read as stunned 1).
    "phantasmal-calamity": () => ({ effects: { criticalFailure: [cond("stunned", 1)] } }),
    // phantasmagoria: success halves (and no reactions); confusion is not modelled.
    phantasmagoria: () => ({ basic: true }),
    // eclipse burst: success halves; blinded on a critical failure.
    "eclipse-burst": () => ({ basic: true, effects: { criticalFailure: [cond("blinded", 1)] } }),
    // sunburst: success halves; a critical failure is full damage (read as double) and blinded.
    sunburst: () => ({ basic: true, effects: { criticalFailure: [cond("blinded", 1)] } }),
    // arctic rift: success halves; slowed 1 until your next turn / immobilized and slowed while the ice holds (2 rounds).
    "arctic-rift": () => ({
        basic: true,
        effects: { failure: [cond("slowed", 1, 1)], criticalFailure: [cond("immobilized", 1, 2), cond("slowed", 1, 2)] },
    }),
    // acid grip: floor(rank/2)d6 persistent acid on a failure (full, not doubled, on a critical failure); the push is not modelled.
    "acid-grip": (r) => {
        const p = { type: "persistent", formula: `${Math.floor(r / 2)}d6`, damageType: "acid" };
        return { effects: { failure: [p], criticalFailure: [p] } };
    },
    // pummeling rubble: success halves; pushed 5 / 10 ft.
    "pummeling-rubble": () => ({ basic: true, effects: { failure: [{ type: "push", feet: 5 }], criticalFailure: [{ type: "push", feet: 10 }] } }),
    // grim tendrils: success halves the void damage; persistent bleed equal to the rank on a failure, double on a critical failure.
    "grim-tendrils": (r) => ({
        basic: true,
        effects: {
            failure: [{ type: "persistent", formula: String(r), damageType: "bleed" }],
            criticalFailure: [{ type: "persistent", formula: String(2 * r), damageType: "bleed" }],
        },
    }),
    // hydraulic torrent: knocked back 5 / 10 ft.
    "hydraulic-torrent": () => ({ effects: { failure: [{ type: "push", feet: 5 }], criticalFailure: [{ type: "push", feet: 10 }] } }),
    // tempest surge (spells/focus): clumsy 2 for 1 round on a failure.
    "tempest-surge": () => ({ effects: { failure: [cond("clumsy", 2, 1)], criticalFailure: [cond("clumsy", 2, 1)] } }),
    // crushing ground (spells/focus): success halves; off-guard and −10 ft / off-guard and immobilized, for 1 round.
    "crushing-ground": () => ({
        basic: true,
        effects: { failure: [cond("off-guard", 1, 1)], criticalFailure: [cond("off-guard", 1, 1), cond("immobilized", 1, 1)] },
    }),
    // fungal exhalation (spells/focus, spore order): sickened 1 / 2 on a failure / critical failure.
    "fungal-exhalation": () => ({ effects: { failure: [cond("sickened", 1, 2)], criticalFailure: [cond("sickened", 2, 2)] } }),
    // impaling spike: a failure also immobilizes while impaled (read as 2 rounds).
    "impaling-spike": () => ({ basic: true, effects: { failure: [cond("immobilized", 1, 2)], criticalFailure: [cond("immobilized", 1, 2)] } }),
};

const ENERGY = new Set(["acid", "cold", "electricity", "fire", "force", "sonic", "vitality", "void"]);
const ELEMENTS = ["air", "earth", "fire", "metal", "water", "wood"];

/** The damage types an action deals. */
export function damageTypes(a) {
    if (Array.isArray(a.damage)) return a.damage.map((d) => d.type);
    return a.type ? [a.type] : [];
}

/**
 * One spell as an action spec at `rank`, cast from a `slot` of that rank (null for a cantrip or focus spell). A
 * prepared caster passes `copies`, the number of slots holding it, which becomes a per-day frequency; spontaneous
 * casters leave it out and share the rank's slots across every spell they know. `bonus` is flat healing added to a
 * healing spell (heal's 2-action, ranged version: +8 per rank, spells/rank-1/heal.json).
 */
export function castSpell(slug, c, { rank, slot = null, copies = 0, cost, bonus = 0, focus = false } = {}) {
    const base = HAND[slug] ? HAND[slug](rank, c) : spell(slug, { rank, dc: c.spellDC, attack: c.spellAttack, cost, bonus });
    if (!base) throw new Error(`Spell "${slug}" has no readable effect; write it in HAND`);
    const action = { ...base, ...(TWEAKS[slug]?.(rank, base) ?? {}), id: `${slug}-${rank}`, rank, spell: true, slug };
    const item = SPELLS.spells[slug];
    action.lasting = !!item?.system.duration?.value;
    action.elements = (item?.system.traits.value ?? []).filter((t) => ELEMENTS.includes(t));
    // A sustained spell (its pf2e duration says so) is Sustained for real, to its maximum duration (engine/sustain.mjs);
    // SUSTAINED says what its Sustain does again. A spec's own `sustain` (HAND) stands.
    if (item?.system.duration?.sustained && action.sustain === undefined) {
        action.sustain = { max: durationRounds(item.system.duration.value), ...(SUSTAINED[slug]?.(rank, action) ?? {}) };
    } else if (action.sustain && action.sustain.max === undefined) {
        action.sustain = { ...action.sustain, max: durationRounds(item?.system.duration?.value) };
    }
    if (cost) action.cost = cost;
    if (slot) action.resource = { slot };
    if (focus) action.resource = { focus: 1 };
    if (!slot && !focus) action.cantrip = true;
    if (copies) action.frequency = { per: "day", max: copies };
    return action;
}

/**
 * An automatic-hit damage spell (force barrage, force bolt): no roll, so a custom action. Several actions may share an
 * `id` (force barrage's 1-, 2- and 3-action casts), and with it one frequency count.
 */
export function autoHit({ id, name, formula, type = "force", cost = 1, range = 30, rank, resource, frequency, traits }) {
    const value = (t) => Math.min(t.hp + t.temp, applyIWR(new Map([[type, averageOf(formula)]]), t.spec.iwr).total);
    return {
        id, name, kind: "custom", cost, rank, range, resource, frequency, spell: true, damage: [{ formula, type }],
        traits: traits ?? ["concentrate", "manipulate", "force"],
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= range).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand) => value(cand.targets[0]),
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            if (!t || !isUp(t)) return;
            dealDamage(fight, { actor, target: t, byType: new Map([[type, rollFormula(formula, fight.rng)]]), feature: id });
        },
    };
}

/** spells/rank-1/force-barrage.json: 1–3 actions, a 1d4+1 force shard per action; heightened (+2) one more shard per action. */
export function forceBarrage(rank, { slot = null, copies, id = `force-barrage-${rank}` } = {}) {
    const perAction = 1 + Math.floor((rank - 1) / 2);
    return [1, 2, 3].map((n) => autoHit({
        id, name: `Force Barrage (${n})`, formula: `${n * perAction}d4+${n * perAction}`,
        cost: n, range: 120, rank, resource: slot ? { slot } : undefined, ...(copies ? { frequency: { per: "day", max: copies } } : {}),
    }));
}

/**
 * A copy of a save action whose condition durations are capped at 3 rounds, the horizon buffs are valued over — at 2
 * for a sustained spell, valued as it is cast: now and, while it may be Sustained, about once more (each Sustain is
 * then weighed on its own, engine/sustain.mjs).
 */
function capped(action) {
    const cap = action.sustain && !action.sustain.optional ? 2 : 3;
    let changed = false;
    const effects = {};
    for (const [degree, list] of Object.entries(action.effects ?? {})) {
        effects[degree] = list.map((e) => {
            if ((e.duration?.turns ?? 0) <= cap) return e;
            changed = true;
            return { ...e, duration: { ...e.duration, turns: cap } };
        });
    }
    return changed ? { ...action, effects } : null;
}

/** pf2e's duration text as rounds: "1 minute" 10, "4 rounds" 4, "10 minutes" 100, "1 hour" 600; 10 when unread. */
export function durationRounds(text) {
    const m = String(text ?? "").match(/(\d+)\s*(round|minute|hour|day)/i);
    if (!m) return ONE_MINUTE;
    const n = Number(m[1]);
    return { round: n, minute: 10 * n, hour: 600 * n, day: 14400 * n }[m[2].toLowerCase()];
}

/**
 * What each sustained spell's Sustain does again, from its text in `packs/pf2e/spells/` (keyed by slug; `(rank,
 * action)` → a sustain block, engine/sustain.mjs). A spell not listed holds only what its cast put on the board — or
 * nothing the engine reads (hot air's burn when its target speaks, revival's raised dead), and lapses unsustained.
 */
export const SUSTAINED = {
    // rank-9/implosion.json: the first Sustain each round implodes a new creature, never one it already took.
    implosion: () => ({ again: true, target: "fresh" }),
    // rank-2/animated-assault.json: the first Sustain each round, (rank/2)d10 bludgeoning, basic Reflex, in the area.
    "animated-assault": (rank, a) => ({ again: { ...a, damage: [{ formula: `${Math.floor(rank / 2)}d10`, type: "bludgeoning" }] }, target: "area" }),
    // rank-5/invoke-spirits.json: the first Sustain each round moves the area up to 30 ft and those in it save again.
    "invoke-spirits": () => ({ again: true }),
    // rank-2/floating-flame.json: a Sustain flies the flame 10 ft, the same damage to those it passes (read as any foe in
    // range: the flame is never far from where the fight is).
    "floating-flame": () => ({ again: true }),
    // focus/interstellar-void.json (oracle, cosmos): 3d6 cold again on the same target the first Sustain each round.
    "interstellar-void": () => ({ again: true, target: "same" }),
    // focus/malicious-shadow.json (witch, lesson of shadow): the shadow Strikes its target again at each Sustain (it
    // uses and adds to the multiple attack penalty).
    "malicious-shadow": () => ({ again: true, target: "same" }),
    // rank-4/sanguine-mist.json: (rank − 2)d6 void, basic Fortitude, in the cloud the first Sustain each round (the
    // caster's temporary Hit Points from it are not modelled).
    "sanguine-mist": (rank, a) => ({ again: { ...a, damage: [{ formula: `${Math.max(1, rank - 2)}d6`, type: "void" }] }, target: "area" }),
    // rank-7/devouring-void.json: the same void damage in its area the first time each round it is Sustained.
    "devouring-void": () => ({ again: true, target: "area" }),
    // rank-9/voracious-gestalt.json: chosen creatures ending their turns in the aura take (rank − 3)d6 void, basic
    // Fortitude — read as one save a round, as it is Sustained (its growth on a kill is not modelled).
    "voracious-gestalt": (rank, a) => ({ again: { ...a, damage: [{ formula: `${rank - 3 + (rank >= 10 ? 1 : 0)}d6`, type: "void" }] } }),
    // rank-10/dragon-turret.json: the dragon breathes again once a round when Sustained.
    "dragon-turret": () => ({ again: true }),
    // focus/conjured-clockwork.json: each creature ending its turn in the area takes the damage, once a turn — read as
    // one save a round for those in it, as it is Sustained (the 5-ft growth and difficult terrain are not modelled).
    "conjured-clockwork": () => ({ again: true, target: "area" }),
    // rank-7/hungry-depths.json: each Sustain moves the vortex 10 ft, and those it moves through take the damage again.
    "hungry-depths": () => ({ again: true }),
    // focus/circle-of-weakness.json: the first Sustain each turn, every creature in the circle saves again.
    "circle-of-weakness": () => ({ again: true, target: "area" }),
    // rank-4/ice-storm.json: a creature ending its turn under the cloud takes (rank/2) cold — read as once a round for
    // those in it, as it is Sustained (the difficult terrain is not modelled).
    "ice-storm": (rank, a) => {
        const n = Math.floor(rank / 2);
        return { again: { id: a.id, kind: "custom", area: a.area, feature: a.id, spell: true,
            score: (fight, actor, cand) => cand.targets.length * n,
            run: (fight, actor, choice) => {
                for (const t of choice.targets) if (isUp(t)) dealDamage(fight, { actor, target: t, byType: new Map([["cold", n]]), feature: a.id });
            } }, target: "area" };
    },
};

/* ------------------------------------------------------------------------------------------------ */
/*  Spellshapes                                                                                      */
/* ------------------------------------------------------------------------------------------------ */

const addEffects = (effects, more) => {
    const out = { ...(effects ?? {}) };
    for (const [deg, list] of Object.entries(more)) out[deg] = [...(out[deg] ?? []), ...list];
    return out;
};
const isSave = (a) => a.kind === "save";
const areaOf = (a) => a.area?.type ?? "single";
const QUICKENED = "quickened-casting";

/**
 * Spellshape feats as variants of a spell action: the spellshape's action is added to the cast's cost (none with
 * Spellshape Mastery) and the variant shares the spell's id, so its slot and copies are spent alike. `after` runs as
 * the variant's cast ends (its caster's `casterPlugin`); `worth` is what the policy adds for it, in hit points.
 */
export const SPELLSHAPES = {
    // druid, sorcerer and wizard level-10/overwhelming-energy.json: the spell ignores a creature's level of resistance to acid, cold, electricity, fire and sonic damage (#235).
    "overwhelming-energy": {
        label: "Overwhelming", traits: ["manipulate"],
        fits: (a) => damageTypes(a).some((t) => ["acid", "cold", "electricity", "fire", "sonic"].includes(t)),
        make: (a, o) => ({ ignoresResistance: [{ amount: o.level, types: "energy" }] }),
    },
    // feats/class/wizard/level-1/reach-spell.json: +30 ft range (touch becomes 30 ft).
    "reach-spell": { label: "Reach", traits: ["concentrate"], fits: (a) => (a.range ?? 0) > 0 && a.range <= 60 && !["emanation", "cone", "line"].includes(areaOf(a)), make: (a) => ({ range: a.range + 30 }) },
    // widen-spell.json: a burst of 10 ft or more +5 ft; a cone or line of 15 ft or less +5 ft, a longer one +10 ft; no duration.
    "widen-spell": {
        label: "Widen", traits: ["manipulate"],
        fits: (a) => isSave(a) && !a.lasting && ((areaOf(a) === "burst" && a.area.size >= 10) || ["cone", "line"].includes(areaOf(a))),
        make: (a) => ({ area: { ...a.area, size: a.area.size + (a.area.type === "burst" || a.area.size <= 15 ? 5 : 10) } }),
    },
    // level-8/knockback-spell.json: a burst, cone, emanation or line with no duration and a Reflex or Fortitude save
    // pushes a failure 5 ft, a critical failure 10 ft.
    "knockback-spell": {
        label: "Knockback", traits: ["manipulate"],
        fits: (a) => isSave(a) && !a.lasting && areaOf(a) !== "single" && ["reflex", "fortitude"].includes(a.save),
        make: (a) => ({ effects: addEffects(a.effects, { failure: [{ type: "push", feet: 5 }], criticalFailure: [{ type: "push", feet: 10 }] }) }),
    },
    // level-16/scintillating-spell.json: a Reflex save with no duration; dazzled 1 round on a failure, blinded 1 round on
    // a critical failure.
    "scintillating-spell": {
        label: "Scintillating", traits: ["concentrate", "light"],
        fits: (a) => isSave(a) && !a.lasting && a.save === "reflex",
        make: (a) => ({ effects: addEffects(a.effects, { failure: [cond("dazzled", 1, 1)], criticalFailure: [cond("blinded", 1, 1)] }) }),
    },
    // druid level-10/thunderclap-spell.json: electricity, no duration, a save; a failure deafened (not modelled), a
    // critical failure also prone.
    "thunderclap-spell": {
        label: "Thunderclap", traits: ["sonic"],
        fits: (a) => isSave(a) && !a.lasting && (a.traits.includes("electricity") || damageTypes(a).includes("electricity")),
        make: (a) => ({ effects: addEffects(a.effects, { criticalFailure: [cond("prone")] }) }),
    },
    // level-14/dizzying-spell.json: a single target's Will save; stupefied 2 (3) for 1 round on a (critical) failure.
    "dizzying-spell": {
        label: "Dizzying", traits: ["concentrate"],
        fits: (a) => isSave(a) && a.save === "will" && areaOf(a) === "single",
        make: (a) => ({ effects: addEffects(a.effects, { failure: [stupefied(2)], criticalFailure: [stupefied(3)] }) }),
        worth: (fight, actor, cand) => effectsWorth(fight, actor, cand.targets, [stupefied(2)]),
    },
    // level-2/energy-ablation.json: a spell dealing energy damage; resistance (rank) to one energy type until the end of
    // the caster's next turn — fire, the benchmark spellcaster's.
    "energy-ablation": {
        label: "Energy Ablation", traits: ["manipulate"],
        fits: (a) => damageTypes(a).some((t) => ENERGY.has(t)),
        after: (fight, owner, a) => addEffect(owner, { slug: "energy-ablation", resist: a.rank, expiry: { of: owner.id, phase: "end", turns: 2 } }, owner.id),
        worth: (fight, actor, cand) => 0.5 * cand.action.rank * casterFoes(fight, actor),
    },
    // level-2/elemental-defense.json: a spell with an element trait; resistance (2 × rank) to effects of that element until
    // the start of the caster's next turn. Only fire is dealt by the benchmark, so only a fire spell protects.
    "elemental-defense": {
        label: "Elemental Defense", traits: [],
        fits: (a) => (a.elements ?? []).includes("fire"),
        after: (fight, owner, a) => addEffect(owner, { slug: "elemental-defense", resist: 2 * a.rank, expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id),
        worth: (fight, actor, cand) => 0.5 * 2 * cand.action.rank * casterFoes(fight, actor),
    },
    // level-12/forcible-energy.json: acid, cold, electricity, fire or sonic; one damaged target gains weakness 5 to it until
    // the end of the caster's next turn (read off the caster's own damage: no ally here deals the same type).
    "forcible-energy": {
        label: "Forcible", traits: ["manipulate"],
        fits: (a) => damageTypes(a).some((t) => ["acid", "cold", "electricity", "fire", "sonic"].includes(t)),
        after: (fight, owner, a, choice) => {
            const t = choice.targets.filter(isUp).sort((x, y) => y.hp - x.hp)[0];
            if (t) addEffect(t, { slug: "forcible-energy", weakness: 5, modifiers: [], expiry: { of: owner.id, phase: "end", turns: 2 } }, owner.id);
        },
        worth: () => 5,
    },
    // level-14/secondary-detonation-array.json: a damaging area spell with no duration leaves a 5-ft circle that detonates
    // at the start of the caster's next turn for (rank)d6 of the spell's type, basic Reflex.
    "secondary-detonation-array": {
        label: "Secondary Detonation", traits: ["manipulate"],
        fits: (a) => isSave(a) && !a.lasting && areaOf(a) !== "single" && (a.damage?.length ?? 0) > 0,
        after: (fight, owner, a, choice) => {
            const at = choice.targets.find(isUp);
            if (at) (owner.memory.detonations ??= []).push({ rank: a.rank, type: damageTypes(a)[0] ?? "force", centre: at.id });
        },
        worth: (fight, actor, cand) => 0.6 * averageOf(`${cand.action.rank}d6`) * Math.min(2, cand.targets.length),
    },
    // druid level-6/current-spell.json: an air or water spell; +1 circumstance to AC until the start of the next turn.
    "current-spell": {
        label: "Current", traits: ["concentrate"],
        fits: (a) => (a.elements ?? []).some((e) => e === "air" || e === "water"),
        after: (fight, owner) => addEffect(owner, { slug: "current-spell", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id),
        worth: (fight, actor) => 0.1 * pressureOn(fight, actor),
    },
};

/** How many spellcasters still stand against `actor`: foes with a spell among their actions (either Roster). */
function casterFoes(fight, actor) {
    return foesOf(fight, actor).filter((f) => isUp(f) && f.spec.actions.some(isSpellAction)).length;
}

/**
 * The spell actions plus a variant per spellshape feat the Build has that fits each (and Quickened Casting's cheaper
 * cast: a cantrip or a spell at least 2 ranks below the highest, once a day). `top` is the highest slot rank;
 * `mastery` (Spellshape Mastery) makes a 1-action spellshape free.
 */
export function withShapes(actions, feats, { top, mastery = false, level = null } = {}) {
    const out = [...actions];
    for (const a of actions) {
        if (!a.spell || a.kind === "heal") continue;
        for (const [slug, shape] of Object.entries(SPELLSHAPES)) {
            if (!feats.has(slug) || !shape.fits(a)) continue;
            const extra = mastery ? 0 : 1;
            if ((a.cost ?? 1) + extra > 3) continue;
            out.push({ ...a, ...(shape.make?.(a, { top, level: level ?? 2 * top - 1 }) ?? {}), cost: (a.cost ?? 1) + extra, shape: slug, shapeCost: extra, name: `${a.name ?? a.id} [${shape.label}]`, traits: [...new Set([...(a.traits ?? []), ...shape.traits])] });
        }
        if (feats.has(QUICKENED) && (a.cost ?? 1) >= 2 && (a.cantrip || (a.rank ?? 0) <= top - 2) && !a.resource?.focus) {
            out.push({ ...a, cost: a.cost - 1, quickened: true, name: `${a.name ?? a.id} [Quickened]` });
        }
    }
    return out;
}

/**
 * The casters' policy: the greedy one, with a lasting condition (slowed for a minute) valued over 3 rounds rather than
 * its full duration — a fight lasts about four, and buffs are already valued over three. A spellshape variant pays for
 * its extra action at the caster's own threat per action; a Quickened cast saves one, once a day. `gate(cand, ctx)`
 * answers first for class rules (a number, or undefined to fall through).
 */
export function casterPolicy(gate) {
    const cache = new WeakMap();
    return {
        score(cand, ctx) {
            const a = cand.action;
            const { fight, actor } = ctx;
            if (a.quickened && (actor.dayUsed.get(QUICKENED) ?? 0) >= 1) return 0;
            const g = gate?.(cand, ctx);
            if (g !== undefined) return g;
            let s = ctx.base;
            let changed = false;
            if (a.kind === "save" && a.effects) {
                if (!cache.has(a)) cache.set(a, capped(a));
                const clone = cache.get(a);
                if (clone) {
                    s = ctx.helpers.scoreOf(fight, actor, { ...cand, action: clone }, ctx.state);
                    changed = true;
                }
            }
            if (a.worth && a.kind !== "custom") {
                s += a.worth(fight, actor, cand);
                changed = true;
            }
            if (a.shape) {
                s += (SPELLSHAPES[a.shape]?.worth?.(fight, actor, cand) ?? 0) - (a.shapeCost ?? 1) * 0.8 * threatPerAction(fight, actor);
                changed = true;
            }
            if (a.quickened) {
                s += 0.5 * threatPerAction(fight, actor);
                changed = true;
            }
            return changed ? s : undefined;
        },
    };
}

/**
 * The plugin every caster carries: Quickened Casting's daily count, spellshapes' after-effects, Steady Spellcasting's
 * flat check, quickened allies' extra action, Secondary Detonation Array's circle, the resistances and weaknesses its
 * effects carry, Second Thoughts, and a pool refilled by Refocus (`refill`: Inspirational Focus, Bonded Focus, Primal
 * Focus).
 */
/**
 * steady-spellcasting.json (and the Magus's own): a reaction that would disrupt a spell goes ahead on a DC 15 flat check (13 and 10 where
 * a class lowers it: `dc`).
 */
export function steadyPlugin({ dc = 15 } = {}) {
    return {
        id: "steady-spellcasting",
        on: {
            disrupting: ({ fight, actor, action, disruption, owner }) => {
                if (actor === owner && action.spell && fight.rng.die(20) >= dc) disruption.disrupted = false;
            },
        },
    };
}

export function casterPlugin({ feats = new Set(), refill = false, label = "caster" } = {}) {
    return {
        id: `${label}-caster`,
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.detonations = [];
            },
            actionStart: ({ actor, action, owner }) => {
                if (actor === owner && action.quickened) owner.dayUsed.set(QUICKENED, (owner.dayUsed.get(QUICKENED) ?? 0) + 1);
                if (actor === owner) owner.memory.lastSave = null;
            },
            save: ({ actor, results, owner }) => {
                if (actor === owner) owner.memory.lastSave = results;
            },
            actionEnd: ({ fight, actor, action, choice, owner }) => {
                if (actor !== owner) return;
                SPELLSHAPES[action.shape]?.after?.(fight, owner, action, choice);
                // feats/class/wizard/level-18/second-thoughts.json: a single-target mental spell the target critically
                // saves against is cast again at another creature, as a reaction, with no slot.
                const res = owner.memory.lastSave;
                if (feats.has("second-thoughts") && res?.length === 1 && res[0].degree === CRITICAL_SUCCESS && action.kind === "save"
                    && areaOf(action) === "single" && (action.traits ?? []).includes("mental") && !owner.reactionUsed) {
                    const other = foesOf(fight, owner).find((f) => f !== choice.targets[0] && distance(owner, f) <= (action.range ?? 30));
                    if (other) {
                        owner.reactionUsed = true;
                        saveAction(fight, owner, { action: { ...action, feature: "second-thoughts" }, targets: [other] });
                    }
                }
            },
            // feats/class/*/steady-spellcasting.json: a disrupted spell goes ahead on a DC 15 flat check.
            disrupting: ({ fight, actor, action, disruption, owner }) => {
                if (actor === owner && feats.has("steady-spellcasting") && action.spell && fight.rng.die(20) >= 15) disruption.disrupted = false;
            },
            turnStart: ({ fight, actor, owner }) => {
                // Quickened by this caster (haste, allegro): one more action this turn.
                if (actor.effects.some((e) => e.quickened && e.source === owner.id)) actor.actionsLeft += 1;
                if (actor !== owner) return;
                for (const d of owner.memory.detonations ?? []) {
                    const centre = fight.byId.get(d.centre);
                    if (!centre) continue;
                    const action = { id: "secondary-detonation-array", kind: "save", dc: "spell", save: "reflex", basic: true, damage: [{ formula: `${d.rank}d6`, type: d.type }], area: { type: "burst", size: 5 }, rank: d.rank };
                    const targets = areaTargets(fight, owner, action, centre);
                    if (targets.length) saveAction(fight, owner, { action, targets });
                }
                owner.memory.detonations = [];
            },
            beforeDamage: ({ fight, actor, target, hit, physical, owner }) => {
                // Resistance from the caster's own effects (Energy Ablation, Elemental Defense, energy absorption): the
                // benchmark's only energy damage is its spellcaster's fire.
                if (target === owner && !physical) {
                    const r = Math.max(0, ...owner.effects.filter((e) => e.resist).map((e) => e.resist));
                    if (r) {
                        const prevented = Math.min(hit.amount, r);
                        hit.amount -= prevented;
                        fight.telemetry.add(owner.seat, "mitigated", prevented, owner.effects.find((e) => e.resist === r)?.slug);
                    }
                }
                // Weakness the caster's spells laid (Forcible Energy, circle of weakness), read off its own damage.
                if (actor === owner && target.side !== owner.side) {
                    const w = target.effects.filter((e) => e.weakness && e.source === owner.id).reduce((s, e) => s + e.weakness, 0);
                    if (w) hit.amount += w;
                }
            },
            rest: ({ owner }) => {
                if (refill && !owner.dead) owner.focus = owner.focusMax;
            },
        },
    };
}

/**
 * A prepared caster's slot actions: for each rank, its slots spread over that rank's line of spells, first choice
 * first. Returns actions with per-day frequencies, so a prepared spell is spent like the slot it sits in. A plan entry's
 * `curriculum` names its curriculum spell (Linked Focus reads it).
 */
export function preparedSlots(c, plan) {
    const actions = [];
    for (const { rank, spells, curriculum } of plan) {
        const copies = new Map();
        for (const slug of spells) copies.set(slug, (copies.get(slug) ?? 0) + 1);
        for (const [slug, n] of copies) {
            if (slug === "force-barrage") actions.push(...forceBarrage(rank, { slot: rank, copies: n }).map((a) => ({ ...a, curriculum: slug === curriculum })));
            else actions.push({ ...castSpell(slug, c, { rank, slot: rank, copies: n, ...(slug === "heal" ? { cost: 2, bonus: 8 * rank } : {}) }), curriculum: slug === curriculum });
        }
    }
    return actions;
}

/** `n` slots filled round-robin from a line of spells. */
export function fill(line, n) {
    return Array.from({ length: n }, (_, i) => line[i % line.length]);
}

/**
 * A rank's line from a role table (`{ blast: [...], control: [...], buff: [...], heal: [...] }` per rank), roles in the
 * Subclass's order of preference: the first two roles' first choices, the first role's second, then the other roles'
 * first choices (a buff, a heal), and the rest after.
 */
export function lineFor(table, prefer, rank) {
    const row = table[rank] ?? {};
    const pick = (role, i) => row[role]?.[i];
    const [p0, p1] = prefer;
    const others = ["blast", "control", "buff", "heal"].filter((r) => !prefer.includes(r));
    const order = [pick(p0, 0), pick(p1, 0), pick(p0, 1), ...others.map((r) => pick(r, 0)), pick(p1, 1), pick(p0, 2), ...others.map((r) => pick(r, 1)), pick(p1, 2)];
    return [...new Set(order.filter(Boolean))];
}

/** The Build's coverage: the items its code played, and the items it took that it does not play. */
export function coverageOf(feats, { handles, marks, extraModelled = [] }) {
    const modelled = [...extraModelled];
    const unmodelled = [];
    for (const slug of feats) {
        const name = paizoItem(slug)?.name ?? slug;
        const mark = marks[slug];
        if (mark && mark.status === "unmodelled") unmodelled.push({ item: name, what: mark.reason });
        else if (handles.has(slug) || mark) modelled.push(name);
    }
    return { modelled, unmodelled };
}

/** Marks for a list of slugs: `{ slug: { status, reason } }`. */
export const markAll = (status, reason, slugs) => Object.fromEntries(slugs.map((s) => [s, { status, reason }]));

/* ------------------------------------------------------------------------------------------------ */
/*  The wizard                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The arcane list by rank and role — the guides' consensus picks the extractor or HAND can play (RPGBOT, Gortle and
 * Tarondor agree on slow above all, then fireball, howling blizzard, chain lightning and eclipse burst; breathe fire is
 * RPGBOT's red, kept as the second 1st-rank blast for want of another readable one).
 */
const ARCANE = {
    1: { blast: ["force-barrage", "breathe-fire"], control: ["fear"] },
    2: { blast: ["acid-grip", "breathe-fire"], control: ["fear"] },
    3: { blast: ["fireball", "lightning-bolt"], control: ["slow"], buff: ["haste"] },
    4: { blast: ["fireball", "vision-of-death"], control: ["slow"], buff: ["haste"] },
    5: { blast: ["howling-blizzard", "fireball"], control: ["slow", "wave-of-despair"], buff: ["haste"] },
    6: { blast: ["chain-lightning", "disintegrate"], control: ["slow"], buff: ["haste"] },
    7: { blast: ["eclipse-burst", "chain-lightning"], control: ["slow"], buff: ["haste"] },
    8: { blast: ["arctic-rift", "desiccate"], control: ["slow"], buff: ["haste"] },
    9: { blast: ["falling-stars", "massacre"], control: ["slow"], buff: ["haste"] },
    10: { blast: ["cataclysm"] },
};

/** Cantrips every school prepares: electric arc (the guides' best), telekinetic projectile and needle darts. */
const CANTRIPS = ["electric-arc", "telekinetic-projectile", "needle-darts"];

/**
 * Each school (class-features/school-of-*.json): its roles in order of preference, its initial and advanced school
 * spells (null where nothing in them reaches a fight here), and the best combat curriculum spell for a slot of each
 * rank (a lower-rank curriculum spell heightened into it). `{}` where the curriculum has nothing the Simulator plays.
 */
const SCHOOLS = {
    // Breathe fire, force barrage / fireball / howling blizzard / chain lightning / arctic rift / falling stars.
    "battle-magic": { feature: "school-of-battle-magic", prefer: ["blast", "control"], focus: "force-bolt", advanced: "energy-absorption",
        curriculum: { 1: "force-barrage", 2: "breathe-fire", 3: "fireball", 4: "fireball", 5: "howling-blizzard", 6: "chain-lightning", 7: "chain-lightning", 8: "arctic-rift", 9: "falling-stars" } },
    // Pummeling rubble / disintegrate (6th) / earthquake (8th). Earthworks is terrain (not modelled).
    "civic-wizardry": { feature: "school-of-civic-wizardry", prefer: ["control", "blast"], focus: null, advanced: "community-restoration",
        curriculum: { 1: "pummeling-rubble", 2: "pummeling-rubble", 3: "pummeling-rubble", 4: "pummeling-rubble", 5: "pummeling-rubble", 6: "disintegrate", 7: "disintegrate", 8: "earthquake", 9: "earthquake" } },
    // Dizzying colors / vision of death (4th) / phantasmal calamity (6th) / phantasmagoria (9th). Invisibility cloak (advanced)
    // ends on a hostile act; not modelled.
    mentalism: { feature: "school-of-mentalism", prefer: ["control", "blast"], focus: "charming-push", advanced: null,
        curriculum: { 1: "dizzying-colors", 2: "dizzying-colors", 3: "dizzying-colors", 4: "vision-of-death", 5: "vision-of-death", 6: "phantasmal-calamity", 7: "phantasmal-calamity", 8: "phantasmal-calamity", 9: "phantasmagoria" } },
    // Vampiric feast (3rd) / toxic cloud (5th) / desiccate (8th). Shifting form (advanced) is movement or a claw.
    "protean-form": { feature: "school-of-protean-form", prefer: ["blast", "control"], focus: "scramble-body", advanced: null,
        curriculum: { 3: "vampiric-feast", 4: "vampiric-feast", 5: "toxic-cloud", 6: "toxic-cloud", 7: "toxic-cloud", 8: "desiccate", 9: "desiccate" } },
    // Grim tendrils / invoke spirits (5th) / vampiric exsanguination (6th) / eclipse burst (7th) / massacre (9th). Fortify
    // Summoning needs a summon, which the Simulator does not model; spiral of horrors (advanced) is played.
    boundary: { feature: "school-of-the-boundary", prefer: ["blast", "control"], focus: null, advanced: "spiral-of-horrors",
        curriculum: { 1: "grim-tendrils", 2: "grim-tendrils", 3: "grim-tendrils", 4: "grim-tendrils", 5: "invoke-spirits", 6: "vampiric-exsanguination", 7: "eclipse-burst", 8: "eclipse-burst", 9: "massacre" } },
    // Runes, dispels and wards; Protective Wards is the school spell; rune of observation (advanced) is scrying.
    "ars-grammatica": { feature: "school-of-ars-grammatica", prefer: ["control", "blast"], focus: "protective-wards", advanced: null, curriculum: {} },
    // No curriculum; Drain Bonded Item once per day per rank; Hand of the Apprentice; an extra 1st-level feat (Widen
    // Spell). Interdisciplinary incantation (advanced) answers an enemy's arcane spell, which the benchmark has none of.
    "unified-magical-theory": { feature: "school-of-unified-magical-theory", prefer: ["blast", "control"], focus: "hand-of-the-apprentice", advanced: null, curriculum: null },
    // Fear / wave of despair (5th); appeal to authority; hot air (advanced, 4d6 fire basic Fortitude).
    "breathtaking-influence": { feature: "school-of-breathtaking-influence", prefer: ["control", "blast"], focus: "appeal-to-authority", advanced: "hot-air",
        curriculum: { 1: "fear", 2: "fear", 3: "fear", 4: "fear", 5: "wave-of-despair", 6: "wave-of-despair", 7: "wave-of-despair", 8: "wave-of-despair", 9: "wave-of-despair" } },
    // Teleportation and travel; friendly push moves an ally (no grid to move on); rapid retreat (advanced) is played.
    gates: { feature: "school-of-gates", prefer: ["blast", "control"], focus: null, advanced: "rapid-retreat", curriculum: {} },
    // Charms and wards; unexpected windfall; capital dividend (advanced) is played.
    kalistrade: { feature: "school-of-kalistrade", prefer: ["control", "blast"], focus: "unexpected-windfall", advanced: "capital-dividend", curriculum: {} },
    // Divination; fact check answers Recall Knowledge (not modelled); unsettling perspective (advanced) is played.
    "keen-inquiry": { feature: "school-of-keen-inquiry", prefer: ["control", "blast"], focus: null, advanced: "unsettling-perspective", curriculum: {} },
    // Animated assault (2nd) / impaling spike (5th) / beheading buzz saw (7th); augmented body is a self-buff of 1 point;
    // conjured clockwork (advanced) read as one save as it is cast.
    "magical-technologies": { feature: "school-of-magical-technologies", prefer: ["blast", "control"], focus: null, advanced: "conjured-clockwork",
        curriculum: { 2: "animated-assault", 3: "animated-assault", 4: "animated-assault", 5: "impaling-spike", 6: "impaling-spike", 7: "beheading-buzz-saw", 8: "beheading-buzz-saw", 9: "beheading-buzz-saw" } },
    // Planar spaces; extradimensional cover and unbounded sphere shape a grid the Simulator does not have.
    "nexian-spaces": { feature: "school-of-nexian-spaces", prefer: ["blast", "control"], focus: null, advanced: null, curriculum: {} },
    // Pummeling rubble / arctic rift (8th) / implosion (9th); circle of weakness; quantic dampening (advanced) steps a
    // save, which the engine cannot do after the roll.
    "quantic-control": { feature: "school-of-quantic-control", prefer: ["control", "blast"], focus: "circle-of-weakness", advanced: null,
        curriculum: { 1: "pummeling-rubble", 2: "pummeling-rubble", 3: "pummeling-rubble", 4: "pummeling-rubble", 5: "pummeling-rubble", 6: "pummeling-rubble", 7: "pummeling-rubble", 8: "arctic-rift", 9: "implosion" } },
    // The Magaambya trunk with its Tempest-Sun Mages branch: breathe fire / fireball (3rd) / implosion (9th); halcyon mists;
    // call the ten (advanced).
    "rooted-wisdom": { feature: "school-of-rooted-wisdom", prefer: ["blast", "control"], focus: "halcyon-mists", advanced: "call-the-ten",
        curriculum: { 1: "breathe-fire", 2: "breathe-fire", 3: "fireball", 4: "fireball", 5: "fireball", 6: "fireball", 7: "fireball", 8: "fireball", 9: "implosion" } },
    // Gust of wind; grasping vine; unsettling knowledge (advanced) fascinates (not modelled).
    reclamation: { feature: "school-of-the-reclamation", prefer: ["control", "blast"], focus: "grasping-vine", advanced: null,
        curriculum: { 1: "gust-of-wind", 2: "gust-of-wind", 3: "gust-of-wind", 4: "gust-of-wind", 5: "gust-of-wind", 6: "gust-of-wind", 7: "gust-of-wind", 8: "gust-of-wind", 9: "gust-of-wind" } },
    // Red Mantis: phantasmal calamity (6th) / phantasmagoria (9th); debilitating terror; shroud of the mantis (invisibility).
    "red-mantis": { feature: "red-mantis-magic-school", prefer: ["control", "blast"], focus: "debilitating-terror", advanced: null,
        curriculum: { 6: "phantasmal-calamity", 7: "phantasmal-calamity", 8: "phantasmal-calamity", 9: "phantasmagoria" } },
};

/**
 * The Default line, Slot by Slot (the arcane thesis is Slot 0). Majority pick; dissent:
 *   0  spell blending — RPGBOT's top is spell substitution; Tarondor rates the two equal.
 *   1  reach spell — widen spell for pure blasters (unified magical theory takes widen as its extra feat).
 *   2  cantrip expansion — conceal spell (Unicore), energy ablation / elemental defense.
 *   4  linked focus — spell protection array; most guides take an archetype feat here.
 *   6  explosive arrival — steady spellcasting and split slot (Tarondor 3, RPGBOT red), irresistible magic.
 *   8  advanced school spell — bond conservation (unified magical theory's pick), knockback spell.
 *  10  scroll adept — quickened casting (Reddit and Paizo threads, for hard fights).
 *  12  forcible energy.  14 secondary detonation array — superior bond, dizzying spell.
 *  16  effortless concentration (unanimous) — scintillating spell.  18 second thoughts — infinite possibilities.
 *  20  archwizard's might — spell mastery.
 */
const LINE = {
    0: "spell-blending", 1: "reach-spell", 2: "cantrip-expansion", 4: "linked-focus", 6: "explosive-arrival",
    8: "advanced-school-spell", 10: "scroll-adept", 12: "forcible-energy", 14: "secondary-detonation-array",
    16: "effortless-concentration", 18: "second-thoughts", 20: "archwizards-might",
};

/** Slugs this spec's code plays (the theses, the schools and every feat below). */
const PLAYED = [
    "overwhelming-energy",
    "arcane-bond", "arcane-school", "arcane-thesis", "wizard-spellcasting", "archwizards-spellcraft",
    "expert-spellcaster", "master-spellcaster", "legendary-spellcaster", "reflex-expertise", "magical-fortitude",
    "perception-expertise", "defensive-robes",
    "spell-blending", "experimental-spellshaping", "staff-nexus",
    ...Object.values(SCHOOLS).map((s) => s.feature), "tempest-sun-mages",
    "reach-spell", "widen-spell", "energy-ablation", "elemental-defense", "linked-focus", "spell-protection-array",
    "steady-spellcasting", "advanced-school-spell", "bond-conservation", "knockback-spell", "quickened-casting",
    "scroll-adept", "forcible-energy", "bonded-focus", "dizzying-spell", "secondary-detonation-array", "superior-bond",
    "scintillating-spell", "reprepare-spell", "second-thoughts", "archwizards-might", "spell-mastery", "spellshape-mastery",
    "effortless-concentration", "counterspell-prepared", "shrink-spell", "clever-counterspell", "reflect-spell",
    "explosive-arrival", "irresistible-magic", "knowledge-is-power-wizard", "spellbinding-speech", "shared-focus", "spell-combination",
    "runelord", "school-of-thassilonian-rune-magic", "envy", "gluttony", "greed", "lust", "pride", "sloth", "wrath", "war-magic",
];
/** The class archetypes (Slot −1): the runelord's seven sins, and the war mage. */
const ARCHETYPES = ["envy", "gluttony", "greed", "lust", "pride", "sloth", "wrath", "war-magic"];

const INERT = (reason, slugs) => markAll("inert", reason, slugs);
const UNMODELLED = (reason, slugs) => markAll("unmodelled", reason, slugs);

export const meta = {
    id: "wizard",
    catalogue: { class: "wizard" }, name: "Wizard",
    subclasses: Object.keys(SCHOOLS), defaultSubclass: "kalistrade",
    // Slot 0 is the arcane thesis; the rest are class feat levels. The first of each is the Default line's pick.
    // Slot −1 is a class archetype: a sin's runelord or the war mage, which take the school's and the thesis's place.
    slots: {
        [-1]: ["none", ...ARCHETYPES],
        0: ["spell-blending", "experimental-spellshaping", "staff-nexus", "spell-substitution", "improved-familiar-attunement"],
        1: ["reach-spell", "widen-spell", "counterspell-prepared"],
        2: ["cantrip-expansion", "energy-ablation", "elemental-defense"],
        4: ["linked-focus", "spell-protection-array"],
        6: ["explosive-arrival", "steady-spellcasting", "shrink-spell", "irresistible-magic"],
        8: ["advanced-school-spell", "bond-conservation", "knockback-spell", "knowledge-is-power-wizard", "spellbinding-speech"],
        10: ["scroll-adept", "quickened-casting", "shared-focus"],
        12: ["forcible-energy", "clever-counterspell"],
        14: ["secondary-detonation-array", "superior-bond", "dizzying-spell", "bonded-focus", "reflect-spell"],
        16: ["effortless-concentration", "scintillating-spell"],
        18: ["second-thoughts", "reprepare-spell"],
        20: ["archwizards-might", "spell-mastery", "spellshape-mastery", "spell-combination"],
    },
    handles: PLAYED,
    partial: {
        "explosive-arrival": "one summon is prepared, a rank under the highest: the strongest construct or animal of the Roster at its level",
        "knowledge-is-power-wizard": "Arcana stands for every skill of Recall Knowledge, 5 harder where it is the wrong one; the penalty is spent at the first attack or save",
        "spell-combination": "Thunderstrike and Acid Grip, both Reflex, in a slot of each rank from 3rd",
        "shared-focus": "given to an ally whose pool is empty and who is hurt",
        runelord: "the personal rune is one more casting of the sin spell at the highest rank; the anathema keeps its forbidden spells out of the line",
        "school-of-thassilonian-rune-magic": "its own curriculum is divination and weapon magic, not played; Personal Runewell, its advanced spell, is",
        envy: "of its sin spells, Grisly Growths and Detonate Magic", greed: "of its sin spells, Impaling Spike", lust: "none of its sin spells, only Heart's Hook",
        sloth: "Slow and Indolent Haze; Reclined Apport fetches an object, which no fight asks",
        "war-magic": "the Sure Strike swap is not played: the war mage does not Strike",
    },
    marks: {
        ...INERT("a familiar's abilities never act in the benchmark's fights", ["familiar", "enhanced-familiar", "improved-familiar-attunement"]),
        ...INERT("every fight of a day is the same cell, so re-preparing between fights changes no plan", ["spell-substitution", "split-slot", "infinite-possibilities"]),
        ...INERT("the three combat cantrips are already prepared; more cantrips known change no fight", ["cantrip-expansion"]),
        ...INERT("downtime or exploration: nothing in a fight", ["spellbook-prodigy", "call-wizardly-tools", "spatial-awareness", "keen-magical-detection", "magic-sense", "spell-tinker"]),
        ...INERT("its effect is hiding or softening a spell, which no benchmark creature notices", ["conceal-spell", "nonlethal-spell", "incriminating-spell"]),
        ...UNMODELLED("no creature here teleports in, and no illusion is disbelieved", ["redirect-teleportation", "convincing-illusion"]),
        ...INERT("a weapon proficiency or critical specialization for a caster who never Strikes", ["weapon-expertise", "wizard-weapon-expertise", "weapon-specialization", "bespell-strikes"]),
        ...INERT("a Magaambya branch that only widens Rooted Wisdom's curriculum; Rooted Wisdom here takes the Tempest-Sun Mages", ["cascade-bearers", "emerald-boughs", "rain-scribes", "uzunjati"]),
        "form-retention": { status: "inert", reason: "no wizard Build here casts a battle form" },
    },
};

/** The feats a Build holds at `level`: the Default line with any picks at their Slots, plus what its school grants. */
function featsFor(level, subclass, picks) {
    const feats = new Set();
    for (const [slot, def] of Object.entries(LINE)) {
        const n = Number(slot);
        if (n > level) continue;
        let pick = picks[slot] ?? def;
        if (n === 8 && picks[slot] === undefined && subclass === "unified-magical-theory") pick = "bond-conservation";
        if (pick && pick !== "none") feats.add(pick);
    }
    // runelord.json and war-magic.json: no arcane thesis, their dedication at 2nd; the runelord's 8th-level feat is Advanced School Spell.
    const archetype = picks[-1];
    if (ARCHETYPES.includes(archetype)) {
        for (const t of meta.slots[0]) feats.delete(t);
        feats.delete(picks[2] ?? LINE[2]);
        if (archetype !== "war-magic") { feats.add("runelord"); feats.add("school-of-thassilonian-rune-magic"); if (level >= 8) feats.add("advanced-school-spell"); }
        feats.add(archetype);
    }
    if (subclass === "unified-magical-theory" && !ARCHETYPES.includes(archetype)) feats.add(feats.has("widen-spell") ? "reach-spell" : "widen-spell");
    // Experimental Spellshaping: a free 1st-level spellshape feat, and from 4th a daily one of up to half the level.
    if (feats.has("experimental-spellshaping")) {
        feats.add(feats.has("widen-spell") ? "reach-spell" : "widen-spell");
        if (level >= 20) feats.add("quickened-casting");
        else if (level >= 16) feats.add("knockback-spell");
        else if (level >= 4) feats.add("elemental-defense");
    }
    return feats;
}

/** The school spell as an action at the focus rank, or null if it does nothing the Simulator models. */
function schoolSpell(slug, c, rank) {
    switch (slug) {
        // spells/focus/force-bolt.json: 1 action, 30 ft, automatically hits, 1d4+1 force; heightened (+2) +1d4+1.
        case "force-bolt": {
            const n = 1 + Math.floor((rank - 1) / 2);
            return autoHit({ id: "force-bolt", name: "Force Bolt", formula: `${n}d4+${n}`, cost: 1, range: 30, rank, resource: { focus: 1 }, traits: ["focus", "force", "manipulate", "wizard"] });
        }
        case "charming-push":
        case "scramble-body":
        case "appeal-to-authority":
        case "unexpected-windfall":
        case "grasping-vine":
        case "debilitating-terror":
        case "circle-of-weakness":
        case "halcyon-mists":
        case "unsettling-perspective":
        case "hot-air":
        case "conjured-clockwork":
        case "call-the-ten":
            return castSpell(slug, c, { rank, focus: true });
        // spells/focus/protective-wards.json: 1 action, +1 status bonus to AC to the caster and allies in a 5-ft emanation
        // that grows 5 ft with each Sustain (to 30 ft), for as long as it is Sustained. An ally the growing ring reaches
        // gains the bonus then.
        case "protective-wards": {
            const ward = { slug: "protective-wards", modifiers: [{ domains: ["ac"], value: 1, type: "status" }], duration: rounds(ONE_MINUTE) };
            const inside = (fight, actor, radius) => alliesOf(fight, actor).filter((a) => isUp(a) && distance(actor, a) <= radius);
            const fresh = (fight, actor, radius) => inside(fight, actor, radius).filter((a) => !a.effects.some((e) => e.slug === "protective-wards" && e.source === actor.id));
            const cover = (fight, actor, radius) => {
                for (const t of fresh(fight, actor, radius)) addEffect(t, { feature: "protective-wards", ...ward, expiry: { of: actor.id, phase: "start", turns: ONE_MINUTE } }, actor.id);
            };
            const worth = (fight, actor, targets) => scoreOf(fight, actor, { action: { kind: "buff", effect: ward, sustain: true }, targets });
            return {
                id: "protective-wards", name: "Protective Wards", kind: "custom", cost: 1, rank, resource: { focus: 1 }, spell: true,
                traits: ["aura", "focus", "manipulate", "wizard"],
                candidates: (fight, actor) => (actor.sustaining.some((e) => e.id === "protective-wards") ? [] : [{ targets: inside(fight, actor, 5) }]),
                score: (fight, actor, cand) => worth(fight, actor, cand.targets),
                run: (fight, actor) => cover(fight, actor, 5),
                sustain: {
                    max: ONE_MINUTE,
                    onSustain: (fight, actor, entry) => {
                        entry.data.radius = Math.min(30, (entry.data.radius ?? 5) + 5);
                        cover(fight, actor, entry.data.radius);
                    },
                    // Beyond the round more for those it covers: the allies the next 5 ft reaches.
                    value: (fight, actor, entry) => worth(fight, actor, fresh(fight, actor, Math.min(30, (entry.data.radius ?? 5) + 5))),
                },
            };
        }
        // spells/focus/hand-of-the-apprentice.json: hurl a held melee weapon (a staff, d4, with the wealth curve's striking
        // runes) with a spell attack; the weapon's damage plus the spellcasting modifier.
        case "hand-of-the-apprentice":
            return {
                id: "hand-of-the-apprentice", name: "Hand of the Apprentice", kind: "strike", cost: 1, rank, range: 500, spell: true,
                attack: c.spellAttack, damage: `${c.strikingDice}d4+${c.attr.int}`, type: "bludgeoning",
                traits: ["attack", "focus", "manipulate", "wizard", "ranged"], resource: { focus: 1 },
            };
        // spells/focus/spiral-of-horrors.json (Boundary, advanced): 2 actions, enemies within a 30-ft emanation are
        // frightened 1 and cannot go below 1 for as long as it is Sustained (the plugin holds it); the frightened falls
        // on its own once the spiral ends.
        case "spiral-of-horrors": {
            const near = (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 30);
            return {
                id: "spiral-of-horrors", name: "Spiral of Horrors", kind: "custom", cost: 2, rank, resource: { focus: 1 }, spell: true,
                traits: ["aura", "concentrate", "emotion", "fear", "focus", "manipulate", "mental", "wizard"],
                candidates: (fight, actor) => (actor.sustaining.some((e) => e.id === "spiral-of-horrors") ? [] : [{ targets: foesOf(fight, actor) }]),
                score: (fight, actor, cand) => cand.targets.filter((f) => distance(actor, f) <= 40).length * 2.5 * 0.05 * 2 * threatPerAction(fight, cand.targets[0]),
                run: (fight, actor) => {
                    for (const f of near(fight, actor)) addCondition(f, { slug: "frightened", value: 1, source: actor.id, feature: "spiral-of-horrors" });
                },
                // A round more of the hold: frightened 1 on every enemy within 30 ft.
                sustain: { max: ONE_MINUTE, keeps: ["frightened"],
                    value: (fight, actor) => near(fight, actor).reduce((s, f) => s + effectValue(fight, actor, f, { type: "condition", slug: "frightened", value: 1 }, { held: true }), 0) },
            };
        }
        default:
            return sinSpell(slug, c, rank);
    }
}

/**
 * The wizard's own plugin: the school's reactions (energy absorption, rapid retreat, capital dividend, community
 * restoration), spiral of horrors' hold on fear, Linked Focus, Reprepare Spell.
 */
function wizardPlugin({ advanced, rank, level, feats }) {
    const react = (owner) => owner.focus >= 1 && !owner.reactionUsed && isUp(owner);
    return {
        id: "wizard-school",
        on: {
            beforeDamage: ({ fight, target, hit, physical, owner }) => {
                if (target !== owner || hit.amount <= 0) return;
                let prevented = 0;
                let feature = null;
                if (advanced === "energy-absorption" && !physical && hit.amount >= 10 && react(owner)) {
                    // spells/focus/energy-absorption.json: resistance 15 (+5 per rank above 4th) to the triggering energy.
                    prevented = Math.min(hit.amount, 15 + 5 * (rank - 4));
                    feature = "energy-absorption";
                } else if (advanced === "rapid-retreat" && hit.amount >= Math.max(10, level) && react(owner)) {
                    // spells/focus/rapid-retreat.json: teleport 20 ft out of harm and resist the damage by its level.
                    prevented = Math.min(hit.amount, level);
                    feature = "rapid-retreat";
                    moveToward(null, owner, { x: owner.position.x, y: owner.position.y - 20 }, 1000, 0);
                } else if (advanced === "capital-dividend" && hit.amount >= owner.hp + owner.temp && react(owner)) {
                    // spells/focus/capital-dividend.json: reduced to 0 Hit Points, remain at 1.
                    prevented = hit.amount - (owner.hp + owner.temp - 1);
                    feature = "capital-dividend";
                }
                if (!feature) return;
                owner.focus -= 1;
                owner.reactionUsed = true;
                hit.amount -= prevented;
                fight.telemetry.add(owner.seat, "mitigated", prevented, feature);
            },
            actionEnd: ({ fight, actor, action, choice, owner }) => {
                if (actor !== owner) return;
                // spells/focus/community-restoration.json: a slot spell that helps allies without harming them gives 2 ×
                // its rank in temporary Hit Points to the caster and as much to share among them.
                if (advanced === "community-restoration" && action.resource?.slot && action.kind === "custom" && !action.damage && react(owner)) {
                    owner.focus -= 1;
                    owner.reactionUsed = true;
                    const amount = 2 * (action.rank ?? 1);
                    for (const t of [owner, ...(choice.targets ?? [])]) t.temp = Math.max(t.temp, amount);
                }
                // feats/class/wizard/level-4/linked-focus.json: once a day, a curriculum spell cast gives back a Focus Point.
                if (feats.has("linked-focus") && action.curriculum && !owner.dayUsed.get("linked-focus") && owner.focus < owner.focusMax) {
                    owner.dayUsed.set("linked-focus", 1);
                    owner.focus += 1;
                }
            },
            // Spiral of horrors: an enemy within 30 ft cannot reduce its frightened value below 1 while it is Sustained.
            turnEnd: ({ fight, actor, owner }) => {
                if (!owner.sustaining?.some((e) => e.id === "spiral-of-horrors") || actor.side === owner.side || !isUp(actor) || distance(owner, actor) > 30) return;
                addCondition(actor, { slug: "frightened", value: 1, source: owner.id, feature: "spiral-of-horrors" });
            },
            // feats/class/wizard/level-18/reprepare-spell.json: 10 minutes to prepare again a spell of 4th rank or lower
            // with no duration that was cast today.
            rest: ({ owner }) => {
                if (!feats.has("reprepare-spell") || owner.dead) return;
                for (let r = 4; r >= 1; r--) {
                    const spent = owner.spec.actions.find((a) => a.resource?.slot === r && !a.lasting && (owner.dayUsed.get(a.id) ?? 0) > 0);
                    if (!spent) continue;
                    owner.dayUsed.set(spent.id, owner.dayUsed.get(spent.id) - 1);
                    owner.slots[r] = (owner.slots[r] ?? 0) + 1;
                    break;
                }
            },
        },
    };
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "wizard" } = {}) {
    const sin = SINS[picks[-1]] ?? null;
    const warMage = picks[-1] === "war-magic";
    const school = sin ? { ...sin, advanced: "personal-runewell" } : warMage ? SCHOOLS["battle-magic"] : SCHOOLS[subclass];
    if (!school) throw new Error(`Unknown arcane school "${subclass}"; one of ${meta.subclasses.join(", ")}`);
    const feats = featsFor(level, subclass, picks);
    const c = chassisFor("wizard", {
        level, key: "int",
        attributes: { int: "key", dex: "mid", con: "mid", wis: "low", str: "dump", cha: "dump" },
        // The war mage wears a breastplate, trained, expert from 11th.
        armor: warMage ? { category: "medium", item: 4, dexCap: 1 } : { category: "unarmored", item: 0, dexCap: 99 },
        weapon: { category: "simple" },
        spellAttribute: "int",
        ...(warMage ? { overrides: { armor: { 1: 1, 11: 2 } } } : {}),
    });
    c.strikingDice = level >= 19 ? 4 : level >= 12 ? 3 : level >= 4 ? 2 : 1;
    const top = Math.min(9, highestRank(level));
    const regular = fullCasterSlots(level);
    const count = { ...regular };
    const extra = {};
    const add = (r, n = 1) => {
        if (r >= 1 && r <= top) extra[r] = (extra[r] ?? 0) + n;
    };

    // The thesis's slot changes. Spell Blending: two slots of each low rank (the 1st, and every rank at least four below
    // the highest) become one slot two ranks higher.
    if (feats.has("spell-blending")) {
        for (let r = 1; r + 2 <= top && (r === 1 || r <= top - 4); r++) {
            if (count[r] < 2) continue;
            count[r] -= 2;
            add(r + 2);
        }
    }
    // Staff Nexus: the lowest spells expended into charges — one, two at 8th, three at 16th — each charge a force barrage.
    let staffCharges = 0;
    if (feats.has("staff-nexus")) {
        const n = level >= 16 ? 3 : level >= 8 ? 2 : 1;
        const r = top >= 2 ? 2 : 1;
        const spend = Math.min(n, count[r] - 1);
        count[r] -= spend;
        staffCharges = spend * r;
    }
    if (feats.has("scroll-adept")) { add(top - 2); add(top - 3); }           // two temporary scrolls, ranks 2+ below the highest
    if (feats.has("bond-conservation")) add(top - 2);                         // a second drain, 2 ranks lower
    if (feats.has("superior-bond")) add(top - 2);                             // another drain, 2 ranks lower
    if (feats.has("spell-mastery")) for (const r of [9, 8, 7, 6]) add(r);     // four mastered spells, a slot each
    // Arcane Bond: one spell recast a day, read as one more of the top rank's first choice (unified magical theory: every rank).
    if (!warMage) for (let r = 1; r <= top; r++) if ((!sin && subclass === "unified-magical-theory") || r === top) add(r);
    // The summon Explosive Arrival wants: one prepared spell a rank under the highest, where the Build picked the feat for it.
    const summonRank = feats.has("explosive-arrival") && top >= 3 ? top - 1 : null;

    const plan = [];
    const slots = {};
    for (let r = 1; r <= top; r++) {
        const line = lineFor(ARCANE, school.prefer, r).filter((s) => !school.avoid?.includes(s));
        if (!line.length) line.push("force-barrage");
        const spells = [...fill(line, count[r]), ...fill(line, extra[r] ?? 0)];
        // The summon takes the place of the rank's last spell.
        if (r === summonRank) spells.pop();
        // The runelord's weapon is a staff of its sin's spells: its charges, the highest rank, are one casting of the best.
        if (sin && r === top && school.curriculum?.[r]) { spells.push(school.curriculum[r]); extra[r] = (extra[r] ?? 0) + 1; }
        const curriculum = school.curriculum?.[r] ?? null;
        slots[r] = count[r] + (extra[r] ?? 0);
        if (school.curriculum) {
            slots[r] += 1;                                                    // the curriculum slot exists even if its spell is no use here
            if (curriculum) spells.push(curriculum);
        }
        plan.push({ rank: r, spells, curriculum });
    }
    if (regular[10]) {
        slots[10] = regular[10] + (feats.has("archwizards-might") ? 1 : 0);
        plan.push({ rank: 10, spells: fill(ARCANE[10].blast, slots[10]) });
    }

    const cr = cantripRank(level);
    const focusAction = school.focus ? schoolSpell(school.focus, c, cr) : null;
    const advanced = feats.has("advanced-school-spell") ? school.advanced : null;
    const advancedAction = advanced ? schoolSpell(advanced, c, cr) : null;
    // A focus pool of 1 (the initial school spell), one more with Advanced School Spell.
    const pool = Math.min(3, 1 + (feats.has("advanced-school-spell") ? 1 : 0));

    let actions = [
        ...CANTRIPS.filter((s) => !school.avoid?.includes(s)).map((s) => castSpell(s, c, { rank: cr })),
        ...(focusAction ? [focusAction] : []),
        ...(advancedAction ? [advancedAction] : []),
        ...preparedSlots(c, plan),
        ...(staffCharges ? forceBarrage(1, { copies: staffCharges, id: "staff-nexus-force-barrage" }) : []),
    ];
    // feats/class/wizard/level-4/spell-protection-array.json: +1 status to saves against magic in a 5-ft burst within 30 ft
    // (read as the two front allies) until the end of the next turn, Sustained to a minute. Not a spell: no free Sustain.
    if (feats.has("spell-protection-array")) {
        const front = (fight, actor) => alliesOf(fight, actor).filter((a) => isUp(a) && distance(actor, a) <= 30).sort((a, b) => b.position.y - a.position.y).slice(0, 2);
        actions.push({
            id: "spell-protection-array", name: "Spell Protection Array", kind: "custom", cost: 1, traits: ["arcane", "manipulate"],
            candidates: (fight, actor) => {
                if (!casterFoes(fight, actor) || actor.sustaining.some((e) => e.id === "spell-protection-array")) return [];
                const t = front(fight, actor);
                return t.length ? [{ targets: t }] : [];
            },
            score: (fight, actor, cand) => cand.targets.length * 0.5 * casterFoes(fight, actor),
            run: (fight, actor, choice) => {
                for (const t of choice.targets) addEffect(t, { slug: "spell-protection-array", feature: "spell-protection-array", modifiers: [{ domains: ["saving-throw"], value: 1, type: "status" }], expiry: { of: actor.id, phase: "end", turns: 1 + ONE_MINUTE } }, actor.id);
            },
            // A round more of +1 to the front's saves against the benchmark spellcaster's magic.
            sustain: { max: ONE_MINUTE, value: (fight, actor, entry) => entry.targets.filter(isUp).length * 0.25 * casterFoes(fight, actor) },
        });
    }
    const cfg = { feats, c, top, slots, summonRank, arcana: skillModifier(c.attr.int, primarySkill(level), level), focus: school.focus, rank: cr };
    actions.push(...extraActions(cfg));
    // war-mage-dedication.json (2nd): a slot spell's area moves those who fail its save 10 feet.
    if (warMage && level >= 2) {
        const shove = (e, k) => [...(e?.[k] ?? []), { type: "push", feet: 10 }];
        actions = actions.map((a) => (a.kind === "save" && a.resource?.slot && a.damage && a.area && a.area.type !== "single" ? { ...a, effects: { ...(a.effects ?? {}), failure: shove(a.effects, "failure"), criticalFailure: shove(a.effects, "criticalFailure") } } : a));
    }
    actions = withShapes(actions, feats, { top, mastery: feats.has("spellshape-mastery") });

    const coverage = coverageOf(feats, { handles: new Set(PLAYED), marks: meta.marks, extraModelled: [paizoItem(school.feature)?.name ?? subclass] });
    if (!school.focus) coverage.unmodelled.push({ item: `${subclass} initial school spell`, what: "nothing in it reaches the benchmark's fights" });
    if (feats.has("advanced-school-spell") && !school.advanced) coverage.unmodelled.push({ item: `${subclass} advanced school spell`, what: "not modelled" });
    return {
        id: seat, name: "Wizard", side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, spellDC: c.spellDC, classDC: c.classDC,
        skills: { arcana: skillModifier(c.attr.int, primarySkill(level), level) },
        saveAdjustments: saveAdjustmentsAt("wizard", level),
        resources: { slots, focus: pool },
        ...(feats.has("irresistible-magic") ? { piercesMagicBonus: 1 } : {}),
        // war-magic.json: Shield Block, with the steel shield a free hand holds.
        ...(warMage ? { shield: { ac: 2, hardness: shieldHardness(level) }, reactions: ["shield-block"] } : {}),
        actions,
        ...(feats.has("effortless-concentration") ? { freeSustain: EFFORTLESS } : {}),
        policy: casterPolicy(),
        plugins: [
            casterPlugin({ feats, refill: feats.has("bonded-focus"), label: "wizard" }),
            wizardPlugin({ advanced, rank: cr, level, feats }),
            ...extraPlugins(cfg),
            ...(feats.has("counterspell-prepared") ? [counterspellPlugin({ modifier: c.spellAttack, clever: feats.has("clever-counterspell"), shrink: feats.has("shrink-spell"), reflect: feats.has("reflect-spell") })] : []),
        ],
        coverage,
        notes: { school: subclass, thesis: [...feats].find((f) => meta.slots[0].includes(f)) ?? "none", feats: [...feats] },
    };
}
