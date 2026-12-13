/**
 * Bard (Player Core): an occult spontaneous caster whose turn starts with a composition. Cha key, light armour, at
 * the back.
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`):
 *   - class-features/occult-spellcasting.json, spell-repertoire-bard.json — two 1st-rank slots at 1st and the
 *     full-caster table, a repertoire the size of the slots; signature-spells.json (3rd) lets one spell per rank be
 *     heightened freely. Magnum Opus's 10th-rank slot (19th) casts only 10th-rank occult spells, and Player Core's one
 *     (fabricated truth) does nothing in a fight, so it is left out;
 *   - class-features/composition-spells.json — a focus pool of 1, Counter Performance (not modelled: it answers saves
 *     against auditory and visual effects, which the benchmark's enemies do not tag) and Courageous Anthem;
 *   - class-features/muses.json and enigma/maestro/polymath/warrior.json — each muse's 1st-level feat and spell;
 *   - spells/focus/courageous-anthem.json — 1 action, 60-ft emanation, +1 status to attack and damage for 1 round;
 *   - feats/class/bard: lingering-composition (maestro, 1st), rallying-anthem (4th), dirge-of-doom (6th),
 *     fortissimo-composition (maestro, 8th), courageous-assault (warrior, 10th), inspirational-focus (12th), with
 *     their spells in spells/focus;
 *   - proficiencies (spellcasting expert 7 / master 15 / legendary 19, Performer's Heart 9 and 17) from
 *     sim/data/paizo-classes.json.
 *
 * Muses, as modelled: maestro (the Default) casts Courageous Anthem through Lingering Composition, and from 8th may
 * use Fortissimo Composition instead; warrior gains Courageous Assault at 10th; enigma (Bardic Lore, sure strike)
 * and polymath (Versatile Performance, phantasmal minion) take nothing a fight in the Simulator reads, so they play
 * the bare class. Every bard takes Rallying Anthem at 4th, Dirge of Doom at 6th and Inspirational Focus at 12th.
 * The repertoire is fear, soothe, noise blast, slow, vision of death, synesthesia, phantasmal calamity, visions of
 * danger, canticle of everlasting grief and phantasmagoria, with soothe, slow, synesthesia and phantasmal calamity as
 * signature spells; telekinetic projectile and daze are the cantrips.
 */
import { at } from "../chassis.mjs";
import { addCondition } from "../rules/conditions.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS, judge } from "../rules/degree.mjs";
import { strike } from "../engine/actions.mjs";
import { strikeEV } from "../engine/ev.mjs";
import { distance, foesOf, isRanged, isUp, saveOf } from "../engine/state.mjs";
import { effectValue } from "../policy/greedy.mjs";
import { cantripRank, chassisFor, fullCasterSlots, highestRank, primarySkill, saveAdjustmentsAt, skillModifier } from "./paizo.mjs";
import { castSpell, casterPolicy, rounds } from "./wizard.mjs";

export const meta = {
    id: "bard",
    catalogue: { class: "bard" }, name: "Bard",
    subclasses: ["enigma", "maestro", "polymath", "warrior"], defaultSubclass: "maestro",
};

/** GM Core's DCs by level (Table 10–5), for Lingering Composition's "standard-difficulty DC of a level". */
const LEVEL_DC = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40];

/** The repertoire by slot rank: spells learned at that rank, plus signature spells heightened into it. */
const REPERTOIRE = {
    1: ["fear", "soothe"],
    2: ["noise-blast", "soothe"],
    3: ["slow", "fear", "soothe"],
    4: ["vision-of-death", "slow", "soothe"],
    5: ["synesthesia", "slow", "soothe"],
    6: ["phantasmal-calamity", "slow", "synesthesia", "soothe"],
    7: ["visions-of-danger", "phantasmal-calamity", "slow", "synesthesia", "soothe"],
    8: ["canticle-of-everlasting-grief", "phantasmal-calamity", "slow", "synesthesia", "soothe"],
    9: ["phantasmagoria", "phantasmal-calamity", "synesthesia", "slow", "soothe"],
};

/** Composition effects a bard leaves on allies; casting a composition ends the others (Composition Spells). */
const COMPOSITION_EFFECTS = new Set(["courageous-anthem", "rallying-anthem"]);

const COURAGEOUS = (value, turns) => ({
    slug: "courageous-anthem",
    modifiers: [
        { domains: ["attack"], value, type: "status" },
        { domains: ["damage"], value, type: "status" },
    ],
    duration: rounds(turns),
});

const COMPOSITION_TRAITS = ["bard", "cantrip", "composition", "concentrate", "emotion", "mental"];

/** Mine, on any combatant: the composition effects still running. */
function runningCompositions(fight, actor) {
    return fight.combatants.some((c) => c.effects.some((e) => e.source === actor.id && COMPOSITION_EFFECTS.has(e.slug)));
}

/** Of `allies`, the one with the best melee Strike it could make now as a reaction, with its target and worth. */
function bestReactionStrike(fight, actor, allies) {
    let best = null;
    for (const ally of allies) {
        if (ally.side !== actor.side || ally === actor || !isUp(ally) || ally.reactionUsed) continue;
        for (const a of ally.spec.actions) {
            if (a.kind !== "strike" || isRanged(a)) continue;
            for (const f of foesOf(fight, ally)) {
                if (distance(ally, f) > (a.reach ?? 5)) continue;
                const ev = strikeEV(fight, ally, a, f, { attacksMade: 0 });
                if (!best || ev > best.ev) best = { ally, action: a, target: f, ev };
            }
        }
    }
    return best;
}

/**
 * The bard's compositions as a plugin: Lingering Composition's and Fortissimo Composition's Performance checks,
 * Courageous Assault's Strike, Dirge of Doom's hold on fear, Rallying Anthem's resistance, Inspirational Focus.
 */
function compositions(level, performance) {
    const rallyResist = Math.floor(cantripRank(level) / 2);
    return {
        id: "bard-compositions",
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.dirge = false;
                owner.memory.compositionRound = null;
            },
            turnStart: ({ actor, owner }) => {
                if (actor === owner) owner.memory.dirge = false;       // Dirge of Doom lasts 1 round
            },
            actionStart: ({ fight, actor, action, owner }) => {
                if (actor !== owner || !action.composition) return;
                owner.memory.compositionRound = fight.round;
                owner.memory.dirge = false;
                const keep = action.effect?.slug;
                for (const c of fight.combatants) {
                    c.effects = c.effects.filter((e) => !(e.source === owner.id && COMPOSITION_EFFECTS.has(e.slug) && e.slug !== keep));
                }
            },
            actionEnd: ({ fight, actor, action, choice, owner }) => {
                if (actor !== owner) return;
                const mine = (t) => t.effects.find((e) => e.slug === "courageous-anthem" && e.source === owner.id);
                if (action.lingering) {
                    // spells/focus/lingering-composition.json: Performance vs the standard DC of the targets' level;
                    // 4 rounds / 3 rounds / 1 round and the Focus Point back.
                    const degree = judge(fight.rng.die(20), performance, LEVEL_DC[Math.min(20, level)]);
                    const turns = degree === CRITICAL_SUCCESS ? 4 : degree === SUCCESS ? 3 : 1;
                    for (const t of choice.targets) if (mine(t)?.expiry) mine(t).expiry.turns = turns;
                    if (degree <= FAILURE) owner.focus += 1;
                }
                if (action.fortissimo) {
                    // spells/focus/fortissimo-composition.json: Performance vs the highest Will DC among the targets;
                    // +3 / +2 / +1 and the Focus Point back.
                    const dc = Math.max(...choice.targets.map((t) => 10 + saveOf(t, "will")));
                    const degree = judge(fight.rng.die(20), performance, dc);
                    const value = degree === CRITICAL_SUCCESS ? 3 : degree === SUCCESS ? 2 : 1;
                    for (const t of choice.targets) {
                        const e = mine(t);
                        if (e) e.modifiers = e.modifiers.map((m) => ({ ...m, value }));
                    }
                    if (degree <= FAILURE) owner.focus += 1;
                }
                if (action.assault) {
                    // feats/class/bard/level-10/courageous-assault.json: one ally who gains the bonus Strikes in melee
                    // with its reaction.
                    const best = bestReactionStrike(fight, owner, choice.targets);
                    if (best) {
                        best.ally.reactionUsed = true;
                        strike(fight, best.ally, { action: best.action, targets: [best.target] }, { attacksMade: 0, reaction: true });
                    }
                }
            },
            // Dirge of Doom: an enemy in the area cannot reduce its frightened value below 1 while the dirge lasts.
            turnEnd: ({ actor, owner }) => {
                if (!owner.memory.dirge || actor.side === owner.side || !isUp(actor) || distance(owner, actor) > 30) return;
                addCondition(actor, { slug: "frightened", value: 1, source: owner.id });
            },
            // Rallying Anthem: resistance to physical damage equal to half the spell's rank.
            beforeDamage: ({ fight, target, hit, physical, owner }) => {
                if (!physical || !rallyResist || !target.effects.some((e) => e.slug === "rallying-anthem" && e.source === owner.id)) return;
                const prevented = Math.min(hit.amount, rallyResist);
                hit.amount -= prevented;
                fight.telemetry.add(owner.seat, "mitigated", prevented);
            },
            // Inspirational Focus (12th): Refocusing refills the whole pool.
            rest: ({ owner }) => {
                if (level >= 12 && !owner.dead) owner.focus = owner.focusMax;
            },
        },
    };
}

export function build(level, { subclass = meta.defaultSubclass, seat = "bard" } = {}) {
    if (!meta.subclasses.includes(subclass)) throw new Error(`Unknown muse "${subclass}"; one of ${meta.subclasses.join(", ")}`);
    // Studded leather (equipment/studded-leather-armor.json): +2 AC, Dex cap +3.
    const c = chassisFor("bard", {
        level, key: "cha",
        attributes: { cha: "key", dex: "mid", con: "mid", wis: "low", int: "low", str: "dump" },
        armor: { category: "light", item: 2, dexCap: 3 },
        weapon: { category: "martial" },
        spellAttribute: "cha",
    });
    // Performance: trained, raised first; an instrument's item bonus on the wealth curve (+1 at 3rd, +2 at 9th, +3 at 17th).
    const performance = skillModifier(c.attr.cha, primarySkill(level), level) + at({ 3: 1, 9: 2, 17: 3 }, level);
    const top = Math.min(9, highestRank(level));
    const slots = fullCasterSlots(level);
    delete slots[10];
    const cr = cantripRank(level);
    const maestro = subclass === "maestro";

    const anthem = { id: "courageous-anthem", name: "Courageous Anthem", kind: "buff", cost: 1, radius: 60, rank: cr, composition: true, traits: COMPOSITION_TRAITS, effect: COURAGEOUS(1, 1) };
    const actions = [anthem];
    if (maestro) {
        // Lingering Composition is a free-action spellshape: with the anthem, 1 action for (usually) 3 rounds.
        actions.push({ ...anthem, id: "lingering-courageous-anthem", name: "Lingering Courageous Anthem", resource: { focus: 1 }, lingering: true, effect: COURAGEOUS(1, 3) });
        if (level >= 8) actions.push({ ...anthem, id: "fortissimo-courageous-anthem", name: "Fortissimo Courageous Anthem", resource: { focus: 1 }, fortissimo: true, effect: COURAGEOUS(2, 1) });
    }
    if (level >= 4) {
        // spells/focus/rallying-anthem.json: +1 status to AC and saves, resistance to physical damage of half the rank.
        actions.push({
            id: "rallying-anthem", name: "Rallying Anthem", kind: "buff", cost: 1, radius: 60, rank: cr, composition: true, traits: COMPOSITION_TRAITS,
            effect: { slug: "rallying-anthem", modifiers: [{ domains: ["ac"], value: 1, type: "status" }, { domains: ["saving-throw"], value: 1, type: "status" }], duration: rounds(1) },
        });
    }
    if (level >= 6) {
        // spells/focus/dirge-of-doom.json: 1 action, enemies in a 30-ft emanation are frightened 1 for the round.
        const frightened = { type: "condition", slug: "frightened", value: 1 };
        actions.push({
            id: "dirge-of-doom", name: "Dirge of Doom", kind: "custom", cost: 1, rank: cr, composition: true,
            traits: [...COMPOSITION_TRAITS, "fear"],
            candidates: (fight, actor) => {
                const caught = foesOf(fight, actor).filter((f) => distance(actor, f) <= 30);
                return caught.length ? [{ targets: caught }] : [];
            },
            score: (fight, actor, cand) => cand.targets.reduce((s, f) => s + effectValue(fight, actor, f, frightened), 0),
            run: (fight, actor, choice) => {
                actor.memory.dirge = true;
                for (const f of choice.targets) if (isUp(f)) addCondition(f, { slug: "frightened", value: 1, source: actor.id });
            },
        });
    }
    if (subclass === "warrior" && level >= 10) {
        actions.push({ ...anthem, id: "courageous-assault", name: "Courageous Assault + Anthem", cost: 2, assault: true });
    }
    actions.push(castSpell("telekinetic-projectile", c, { rank: cr }), castSpell("daze", c, { rank: cr }));
    for (let r = 1; r <= top; r++) {
        for (const slug of REPERTOIRE[r]) actions.push(castSpell(slug, c, { rank: r, slot: r }));
    }

    // One composition a turn, and none while a lingering one still runs (it would end it).
    const gate = (cand, { fight, actor, base }) => {
        const a = cand.action;
        if (!a.composition) return undefined;
        if (actor.memory.compositionRound === fight.round || runningCompositions(fight, actor)) return 0;
        if (a.assault) return base + (bestReactionStrike(fight, actor, cand.targets)?.ev ?? 0);
        return undefined;
    };

    return {
        id: seat, name: "Bard", side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, spellDC: c.spellDC, classDC: c.classDC,
        skills: { performance, occultism: skillModifier(c.attr.int, primarySkill(level), level) },
        saveAdjustments: saveAdjustmentsAt("bard", level),
        // Counter Performance, plus Lingering Composition (maestro) and Fortissimo Composition (maestro, 8th).
        resources: { slots, focus: 1 + (maestro ? 1 : 0) + (maestro && level >= 8 ? 1 : 0) },
        actions,
        policy: casterPolicy(gate),
        plugins: [compositions(level, performance)],
    };
}
