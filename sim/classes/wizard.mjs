/**
 * Wizard (Player Core): a prepared arcane blaster. Int key, unarmoured, at the back.
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`):
 *   - class-features/wizard-spellcasting.json — two 1st-rank slots and five cantrips at 1st, the full-caster table,
 *     "one extra curriculum cantrip and one extra curriculum spell of each rank you can cast from your arcane school";
 *   - class-features/arcane-school.json and school-of-*.json — the seven Player Core schools, their curricula and
 *     school spells (initial; advanced at 8th through the Advanced School Spell feat, which only raises the pool);
 *   - class-features/arcane-bond.json, actions/drain-bonded-item.json — once per day recast a spell already cast,
 *     modelled as one extra top-rank slot per day (unified magical theory: one per rank it can cast);
 *   - class-features/archwizards-spellcraft.json — one 10th-rank slot at 19th (fullCasterSlots gives it);
 *   - proficiencies (spellcasting expert 7, master 15, legendary 19; Prodigious Will 17) from sim/data/paizo-classes.json.
 *
 * The Default line prepares blasts (force barrage, breathe fire, fireball, lightning bolt, howling blizzard, chain
 * lightning, eclipse burst, falling stars, cataclysm) plus slow, with the school's curriculum spell in the curriculum
 * slot, and electric arc / ignition / telekinetic projectile as cantrips. The arcane thesis is not modelled (no
 * thesis changes a fight in the one-dimensional model except Spell Blending, which trades slots rather than adds).
 *
 * This file also exports the spell helpers bard.mjs and druid.mjs build on (`castSpell`, `autoHit`, `casterPolicy`,
 * `preparedSlots`), so a fix to how a spell is read lands in all three casters at once.
 */
import { applyIWR } from "../rules/damage.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { dealDamage } from "../engine/actions.mjs";
import { distance, foesOf, isUp } from "../engine/state.mjs";
import { cantripRank, chassisFor, fullCasterSlots, highestRank, primarySkill, saveAdjustmentsAt, skillModifier, spell } from "./paizo.mjs";

/* ------------------------------------------------------------------------------------------------ */
/*  Shared caster helpers (bard.mjs and druid.mjs import these)                                      */
/* ------------------------------------------------------------------------------------------------ */

/** pf2e's "for N rounds" from the caster's turn: gone as the caster's Nth next turn starts. */
export const rounds = (turns = 1) => ({ turns, phase: "start" });

/** A condition effect, optionally timed. */
export const cond = (slug, value = 1, turns = null) => ({ type: "condition", slug, value, ...(turns ? { duration: rounds(turns) } : {}) });

const ONE_MINUTE = 10;

/**
 * Spells the extractor cannot read (lasting effects) or reads too coarsely, written by hand from the spell text in
 * `packs/pf2e/spells/`. Each returns an action spec at `rank`.
 */
const HAND = {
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
};

/**
 * One spell as an action spec at `rank`, cast from a `slot` of that rank (null for a cantrip or focus spell). A
 * prepared caster passes `copies`, the number of slots holding it, which becomes a per-day frequency; spontaneous
 * casters leave it out and share the rank's slots across every spell they know. `bonus` is flat healing added to a
 * healing spell (heal's 2-action, ranged version: +8 per rank, spells/rank-1/heal.json).
 */
export function castSpell(slug, c, { rank, slot = null, copies = 0, cost, bonus = 0, focus = false } = {}) {
    const base = HAND[slug] ? HAND[slug](rank) : spell(slug, { rank, dc: c.spellDC, attack: c.spellAttack, cost, bonus });
    if (!base) throw new Error(`Spell "${slug}" has no readable effect; write it in HAND`);
    const action = { ...base, ...(TWEAKS[slug]?.(rank, base) ?? {}), id: `${slug}-${rank}`, rank };
    if (cost) action.cost = cost;
    if (slot) action.resource = { slot };
    if (focus) action.resource = { focus: 1 };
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
        id, name, kind: "custom", cost, rank, range, resource, frequency,
        traits: traits ?? ["concentrate", "manipulate", "force"],
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= range).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand) => value(cand.targets[0]),
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            if (!t || !isUp(t)) return;
            dealDamage(fight, { actor, target: t, byType: new Map([[type, rollFormula(formula, fight.rng)]]) });
        },
    };
}

/** spells/rank-1/force-barrage.json: 1–3 actions, a 1d4+1 force shard per action; heightened (+2) one more shard per action. */
export function forceBarrage(rank, { slot, copies }) {
    const perAction = 1 + Math.floor((rank - 1) / 2);
    return [1, 2, 3].map((n) => autoHit({
        id: `force-barrage-${rank}`, name: `Force Barrage (${n})`, formula: `${n * perAction}d4+${n * perAction}`,
        cost: n, range: 120, rank, resource: { slot }, ...(copies ? { frequency: { per: "day", max: copies } } : {}),
    }));
}

/** A copy of a save action whose condition durations are capped at 3 rounds, the horizon buffs are valued over. */
function capped(action) {
    let changed = false;
    const effects = {};
    for (const [degree, list] of Object.entries(action.effects ?? {})) {
        effects[degree] = list.map((e) => {
            if ((e.duration?.turns ?? 0) <= 3) return e;
            changed = true;
            return { ...e, duration: { ...e.duration, turns: 3 } };
        });
    }
    return changed ? { ...action, effects } : null;
}

/**
 * The casters' policy: the greedy one, with a lasting condition (slowed for a minute) valued over 3 rounds rather than
 * its full duration — a fight lasts about four, and buffs are already valued over three. `gate(cand, ctx)` answers
 * first for class rules (a number, or undefined to fall through).
 */
export function casterPolicy(gate) {
    const cache = new WeakMap();
    return {
        score(cand, ctx) {
            const g = gate?.(cand, ctx);
            if (g !== undefined) return g;
            const a = cand.action;
            if (a.kind !== "save" || !a.effects) return undefined;
            if (!cache.has(a)) cache.set(a, capped(a));
            const clone = cache.get(a);
            return clone ? ctx.helpers.scoreOf(ctx.fight, ctx.actor, { ...cand, action: clone }, ctx.state) : undefined;
        },
    };
}

/**
 * A prepared caster's slot actions: for each rank, `n` slots spread over that rank's line of spells, first choice
 * first. Returns actions with per-day frequencies, so a prepared spell is spent like the slot it sits in.
 */
export function preparedSlots(c, plan) {
    const actions = [];
    for (const { rank, spells } of plan) {
        const copies = new Map();
        for (const slug of spells) copies.set(slug, (copies.get(slug) ?? 0) + 1);
        for (const [slug, n] of copies) {
            if (slug === "force-barrage") actions.push(...forceBarrage(rank, { slot: rank, copies: n }));
            else actions.push(castSpell(slug, c, { rank, slot: rank, copies: n, ...(slug === "heal" ? { cost: 2, bonus: 8 * rank } : {}) }));
        }
    }
    return actions;
}

/** `n` slots filled round-robin from a line of spells. */
export function fill(line, n) {
    return Array.from({ length: n }, (_, i) => line[i % line.length]);
}

/* ------------------------------------------------------------------------------------------------ */
/*  The wizard                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The best combat curriculum spell for a slot of each rank (a lower-rank curriculum spell heightened into it), from
 * each school's class feature. `null` where the curriculum has nothing the Simulator can use in a fight.
 */
const SCHOOLS = {
    // school-of-battle-magic.json: breathe fire, force barrage / fireball / howling blizzard / chain lightning / falling stars.
    "battle-magic": { focus: "force-bolt", curriculum: { 1: "force-barrage", 2: "breathe-fire", 3: "fireball", 4: "fireball", 5: "howling-blizzard", 6: "chain-lightning", 7: "chain-lightning", 8: "chain-lightning", 9: "falling-stars" } },
    // school-of-civic-wizardry.json: pummeling rubble / disintegrate (6th) / earthquake (8th). Earthworks is terrain.
    "civic-wizardry": { focus: null, curriculum: { 1: "pummeling-rubble", 2: "pummeling-rubble", 3: "pummeling-rubble", 4: "pummeling-rubble", 5: "pummeling-rubble", 6: "disintegrate", 7: "disintegrate", 8: "earthquake", 9: "earthquake" } },
    // school-of-mentalism.json: dizzying colors / vision of death (4th) / phantasmal calamity (6th) / phantasmagoria (9th).
    mentalism: { focus: "charming-push", curriculum: { 1: "dizzying-colors", 2: "dizzying-colors", 3: "dizzying-colors", 4: "vision-of-death", 5: "vision-of-death", 6: "phantasmal-calamity", 7: "phantasmal-calamity", 8: "phantasmal-calamity", 9: "phantasmagoria" } },
    // school-of-protean-form.json: vampiric feast (3rd, touch) / toxic cloud (5th) / desiccate (8th).
    "protean-form": { focus: "scramble-body", curriculum: { 3: "vampiric-feast", 4: "vampiric-feast", 5: "toxic-cloud", 6: "toxic-cloud", 7: "toxic-cloud", 8: "desiccate", 9: "desiccate" } },
    // school-of-the-boundary.json: grim tendrils / vampiric exsanguination (6th) / eclipse burst (7th). Fortify Summoning
    // needs a summon, which the Simulator does not model.
    boundary: { focus: null, curriculum: { 1: "grim-tendrils", 2: "grim-tendrils", 3: "grim-tendrils", 4: "grim-tendrils", 5: "grim-tendrils", 6: "vampiric-exsanguination", 7: "eclipse-burst", 8: "eclipse-burst", 9: "eclipse-burst" } },
    // school-of-ars-grammatica.json: runes, dispels and wards; Protective Wards is the school spell.
    "ars-grammatica": { focus: "protective-wards", curriculum: {} },
    // school-of-unified-magical-theory.json: no curriculum; Drain Bonded Item once per day per rank; Hand of the Apprentice.
    "unified-magical-theory": { focus: "hand-of-the-apprentice", curriculum: null },
};

/** The regular slots' line per rank (Player Core arcane list, rank-for-rank the strongest blasts, slow for control). */
const ARCANE_LINE = {
    1: ["force-barrage", "breathe-fire"],
    2: ["breathe-fire", "acid-grip"],
    3: ["fireball", "lightning-bolt", "slow"],
    4: ["fireball", "lightning-bolt", "slow"],
    5: ["howling-blizzard", "fireball", "slow"],
    6: ["chain-lightning", "fireball", "slow"],
    7: ["eclipse-burst", "chain-lightning", "fireball"],
    8: ["eclipse-burst", "chain-lightning", "arctic-rift"],
    9: ["falling-stars", "eclipse-burst", "chain-lightning"],
    10: ["cataclysm"],
};

export const meta = {
    id: "wizard",
    catalogue: { class: "wizard" }, name: "Wizard",
    subclasses: Object.keys(SCHOOLS), defaultSubclass: "battle-magic",
};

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
            return castSpell(slug, c, { rank, focus: true });
        // spells/focus/protective-wards.json: 1 action, +1 status bonus to AC in a 5-ft emanation that grows 5 ft per
        // Sustain (to 30 ft). Read as a 15-ft aura for a minute; Sustaining is not charged.
        case "protective-wards":
            return {
                id: "protective-wards", name: "Protective Wards", kind: "buff", cost: 1, radius: 15, rank, resource: { focus: 1 },
                traits: ["aura", "focus", "manipulate", "wizard"],
                effect: { slug: "protective-wards", modifiers: [{ domains: ["ac"], value: 1, type: "status" }], duration: rounds(ONE_MINUTE) },
            };
        // spells/focus/hand-of-the-apprentice.json: hurl a held melee weapon (a staff, d4, with the wealth curve's striking
        // runes) with a spell attack; the weapon's damage plus the spellcasting modifier.
        case "hand-of-the-apprentice":
            return {
                id: "hand-of-the-apprentice", name: "Hand of the Apprentice", kind: "strike", cost: 1, rank, range: 500,
                attack: c.spellAttack, damage: `${c.strikingDice}d4+${c.attr.int}`, type: "bludgeoning",
                traits: ["attack", "focus", "manipulate", "wizard", "ranged"], resource: { focus: 1 },
            };
        default:
            return null;
    }
}

export function build(level, { subclass = meta.defaultSubclass, seat = "wizard" } = {}) {
    const school = SCHOOLS[subclass];
    if (!school) throw new Error(`Unknown arcane school "${subclass}"; one of ${meta.subclasses.join(", ")}`);
    const c = chassisFor("wizard", {
        level, key: "int",
        attributes: { int: "key", dex: "mid", con: "mid", wis: "low", str: "dump", cha: "dump" },
        armor: { category: "unarmored", item: 0, dexCap: 99 },
        weapon: { category: "simple" },
        spellAttribute: "int",
    });
    c.strikingDice = level >= 19 ? 4 : level >= 12 ? 3 : level >= 4 ? 2 : 1;
    const top = Math.min(9, highestRank(level));
    const regular = fullCasterSlots(level);
    const slots = { ...regular };

    // Each rank's prepared spells: the regular slots from the arcane line, plus the curriculum slot.
    const plan = [];
    for (let r = 1; r <= top; r++) {
        const spells = fill(ARCANE_LINE[r], regular[r]);
        const extra = school.curriculum?.[r];
        if (school.curriculum) slots[r] += 1;                // the curriculum slot exists even if its spell is no use here
        if (extra) spells.push(extra);
        // Drain Bonded Item: one spell already cast, recast — read as one more of the rank's first choice.
        if (subclass === "unified-magical-theory" || r === top) {
            slots[r] += 1;
            spells.push(ARCANE_LINE[r][0]);
        }
        plan.push({ rank: r, spells });
    }
    if (regular[10]) plan.push({ rank: 10, spells: fill(ARCANE_LINE[10], regular[10]) });

    const cr = cantripRank(level);
    const focusAction = school.focus ? schoolSpell(school.focus, c, cr) : null;
    return {
        id: seat, name: "Wizard", side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, spellDC: c.spellDC, classDC: c.classDC,
        skills: { arcana: skillModifier(c.attr.int, primarySkill(level), level) },
        saveAdjustments: saveAdjustmentsAt("wizard", level),
        // A focus pool of 1 (the initial school spell); Advanced School Spell at 8th adds a second school spell and point.
        resources: { slots, focus: focusAction ? (level >= 8 ? 2 : 1) : 0 },
        actions: [
            castSpell("electric-arc", c, { rank: cr }),
            castSpell("ignition", c, { rank: cr }),
            castSpell("telekinetic-projectile", c, { rank: cr }),
            ...(focusAction ? [focusAction] : []),
            ...preparedSlots(c, plan),
        ],
        policy: casterPolicy(),
    };
}
