/**
 * The apparition spells the RPGBOT guides rate blue or green that the extractor cannot read, written from the spell
 * text in `packs/pf2e/spells/` (#162). Each takes `(c, rank, slot)` and returns one action, or null when it has no use
 * in the benchmark's fights. `c` is the animist's chassis (spell DC and attack).
 */
import { applyEffects, heal, strike } from "../../engine/actions.mjs";
import { alliesOf, distance, foesOf, isUp } from "../../engine/state.mjs";
import { conditionPrice, pressureOn, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { addEffect } from "../../rules/conditions.mjs";
import { averageOf, rollFormula } from "../../rules/dice.mjs";
import { ONE_MINUTE, cond } from "../wizard.mjs";

/** An action every spell below shares: spent from an apparition slot, valued like any other spell. */
const base = (id, name, rank, slot, extra) => ({ id, name, feature: id, rank, spell: true, slug: id, apparition: true, lasting: true, resource: { slot }, ...extra });

/** spells/rank-1/protector-tree.json: a tree that takes the blows of the allies beside it, 10 Hit Points a rank. Read as temporary Hit Points on the ally it shelters. */
function protectorTree(c, rank, slot) {
    const hp = 10 * rank;
    return base("protector-tree", "Protector Tree", rank, slot, {
        kind: "custom", cost: 2, range: 30, traits: ["concentrate", "manipulate", "plant", "wood"],
        candidates: (fight, actor) => alliesOf(fight, actor).filter((a) => isUp(a) && a.temp < hp * 0.5 && distance(actor, a) <= 30).map((a) => ({ targets: [a] })),
        score: (fight, actor, cand) => 0.6 * Math.min(hp, 2 * pressureOn(fight, cand.targets[0])),
        run: (fight, actor, choice) => {
            for (const t of choice.targets) t.temp = Math.max(t.temp, hp);
        },
    });
}

/**
 * spells/rank-8/quandary.json: the target is locked in a puzzle room and must solve it over two turns at least; read as a
 * turn or so lost (stunned 3), worth half what a stun is, since the party cannot Strike it meanwhile. No save, no
 * incapacitation. With a single foe on the board it would only stall the fight, so it is cast when there are two or more.
 */
function quandary(c, rank, slot) {
    return base("quandary", "Quandary", rank, slot, {
        kind: "custom", cost: 2, range: 30, traits: ["concentrate", "manipulate", "teleportation", "extradimensional"],
        candidates: (fight, actor) => (foesOf(fight, actor).filter(isUp).length < 2 ? [] : foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 30 && !f.conditions.has("stunned")).map((f) => ({ targets: [f] }))),
        score: (fight, actor, cand) => 0.5 * conditionPrice(fight, cand.targets[0], "stunned", 3),
        run: (fight, actor, choice) => {
            for (const t of choice.targets) applyEffects(fight, actor, t, [{ type: "condition", slug: "stunned", value: 3 }], "quandary");
        },
    });
}

/** spells/rank-6/frost-pillar.json: Reflex or Restrained in an icy pillar (60 Hit Points, weakness 15 to fire), Sustained. */
function frostPillar(c, rank, slot) {
    const held = [cond("restrained", 1, 2)];
    return base("frost-pillar", "Frost Pillar", rank, slot, {
        kind: "save", cost: 2, range: 30, dc: "spell", save: "reflex", traits: ["cold", "concentrate", "manipulate", "water"], area: { type: "single" },
        effects: { failure: held, criticalFailure: held }, sustain: { max: ONE_MINUTE },
    });
}

/** spells/rank-6/petrify.json: Fortitude; slowed 1 on a success, slowed worsening on a failure until the statue forms. Read as slowed 1 / 2 for a round or two. */
function petrify(c, rank, slot) {
    return base("petrify", "Petrify", rank, slot, {
        kind: "save", cost: 2, range: 120, dc: "spell", save: "fortitude", traits: ["concentrate", "earth", "manipulate"], area: { type: "single" },
        effects: { success: [cond("slowed", 1, 1)], failure: [cond("slowed", 2, 2)], criticalFailure: [cond("slowed", 2, 3)] },
    });
}

/** spells/rank-4/weapon-storm.json: four dice of the weapon's damage, a die more a rank, to a 30-ft cone; basic Reflex (a critical failure also takes the weapon's critical specialization). */
function weaponStorm(c, rank, slot, ctx) {
    return base("weapon-storm", "Weapon Storm", rank, slot, {
        kind: "save", cost: 2, dc: "spell", save: "reflex", basic: true, traits: ["concentrate", "manipulate"],
        area: { type: "cone", size: 30 }, damage: [{ formula: `${rank}${ctx.die}`, type: ctx.type }], lasting: false,
    });
}

/**
 * spells/rank-2/enlarge.json: an ally grows Large, +2 status to melee damage and 5 feet of reach (Clumsy 1); 4th rank, Huge
 * and +4; 6th, up to ten creatures. Cast on the allies that Strike hardest in melee.
 */
function enlarge(c, rank, slot) {
    const bonus = rank >= 4 ? 4 : 2;
    const count = rank >= 6 ? 10 : 1;
    const effect = { slug: "enlarge", modifiers: [{ domains: ["melee-damage"], value: bonus, type: "status" }] };
    return base("enlarge", "Enlarge", rank, slot, {
        kind: "custom", cost: 2, range: 30, traits: ["concentrate", "manipulate", "polymorph"],
        candidates: (fight, actor) => {
            const melee = alliesOf(fight, actor).filter((a) => isUp(a) && distance(actor, a) <= 30 && !a.effects.some((e) => e.slug === "enlarge") && a.spec.actions.some((x) => x.kind === "strike" && !x.range));
            return melee.length ? [{ targets: melee.sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a)).slice(0, count) }] : [];
        },
        // About three rounds of two or three blows each, the status bonus on every one that hits.
        score: (fight, actor, cand) => cand.targets.reduce((s, t) => s + scoreOf(fight, actor, { action: { kind: "buff", effect: { ...effect, duration: { turns: ONE_MINUTE } } }, targets: [t] }), 0),
        run: (fight, actor, choice) => {
            for (const t of choice.targets) addEffect(t, { feature: "enlarge", ...effect, expiry: { of: actor.id, phase: "start", turns: 50 } }, actor.id);
        },
    });
}

/**
 * spells/rank-9/weapon-of-judgment.json ("peace"): a weapon above the target Strikes it, with the caster's spell attack,
 * for 4d10 each time it takes a hostile action against the caster or the allies named — once per action, for a minute.
 * `fight.judged` is the plugin's hook (`judgmentPlugin`).
 */
function weaponOfJudgment(c, rank, slot) {
    const strikeSpec = { id: "weapon-of-judgment-strike", name: "Weapon of Judgment", feature: "weapon-of-judgment", kind: "strike", attack: c.spellAttack, damage: `${4 + Math.max(0, rank - 9)}d10`, type: "slashing", traits: ["spell", "ranged"], spell: true, range: 100 };
    return base("weapon-of-judgment", "Weapon of Judgment", rank, slot, {
        kind: "custom", cost: 2, range: 100, traits: ["concentrate", "manipulate", "sanctified", "spirit"], strikeSpec,
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 100 && !f.effects.some((e) => e.slug === "weapon-of-judgment")).map((f) => ({ targets: [f] })),
        // About two hostile actions a round for the two or three rounds a fight has left, each a 65% blow of 22, never past the foe's Hit Points.
        score: (fight, actor, cand) => Math.min(cand.targets[0].hp, 0.65 * averageOf(strikeSpec.damage) * 2 * 2.5),
        run: (fight, actor, choice) => {
            for (const t of choice.targets) addEffect(t, { slug: "weapon-of-judgment", feature: "weapon-of-judgment", judgment: strikeSpec, expiry: { of: actor.id, phase: "start", turns: ONE_MINUTE } }, actor.id);
        },
    });
}

/** Its plugin: a creature that acts against the party while judged is Struck by the weapon (once per action). */
export function judgmentPlugin() {
    return {
        id: "weapon-of-judgment",
        on: {
            actionEnd: ({ fight, actor, choice, owner }) => {
                const e = actor.effects.find((x) => x.slug === "weapon-of-judgment" && x.source === owner.id);
                if (!e || !isUp(actor) || !isUp(owner)) return;
                if (!(choice?.targets ?? []).some((t) => t && t.side !== actor.side)) return;
                strike(fight, owner, { action: e.judgment, targets: [actor] }, { reaction: true, attacksMade: 0 });
            },
        },
    };
}

/** spells/rank-8/moment-of-renewal.json: a touched ally recovers as if it had rested a day: its Hit Points in full. */
function momentOfRenewal(c, rank, slot) {
    return base("moment-of-renewal", "Moment of Renewal", rank, slot, {
        kind: "custom", cost: 2, range: 10, traits: ["concentrate", "healing", "manipulate"], lasting: false,
        candidates: (fight, actor) => alliesOf(fight, actor).filter((a) => !a.dead && a.hp < a.maxHp && distance(actor, a) <= 10).map((a) => ({ targets: [a] })),
        score: (fight, actor, cand) => 0.6 * (cand.targets[0].maxHp - cand.targets[0].hp),
        run: (fight, actor, choice) => {
            for (const t of choice.targets) heal(fight, actor, t, t.maxHp - t.hp, "moment-of-renewal");
        },
    });
}

/**
 * spells/rank-6/field-of-life.json: each living creature that starts its turn in the burst regains 1d8 Hit Points (1d10 at
 * 8th, 1d12 at 9th), for a minute Sustained. Read as one pulse to every ally in the burst as it is cast and as it is
 * Sustained, centred on the animist.
 */
function fieldOfLife(c, rank, slot) {
    const formula = rank >= 9 ? "1d12" : rank >= 8 ? "1d10" : "1d8";
    const near = (fight, actor) => alliesOf(fight, actor).filter((a) => !a.dead && !a.spec.companionOf && distance(actor, a) <= 20);
    const pulse = (fight, actor) => {
        for (const a of near(fight, actor)) heal(fight, actor, a, rollFormula(formula, fight.rng), "field-of-life");
    };
    const worth = (fight, actor) => near(fight, actor).reduce((s, a) => s + 0.6 * Math.min(a.maxHp - a.hp, averageOf(formula)), 0);
    return base("field-of-life", "Field of Life", rank, slot, {
        kind: "custom", cost: 2, range: 30, traits: ["concentrate", "healing", "manipulate", "vitality"],
        candidates: (fight, actor) => (near(fight, actor).some((a) => a.hp < a.maxHp) ? [{ targets: [actor] }] : []),
        score: (fight, actor) => 2 * worth(fight, actor),
        run: (fight, actor) => pulse(fight, actor),
        sustain: {
            max: ONE_MINUTE,
            again: { id: "field-of-life", name: "Sustain Field of Life", feature: "field-of-life", kind: "custom", rank, apparition: true, traits: ["concentrate"],
                candidates: (fight, actor) => (near(fight, actor).some((a) => a.hp < a.maxHp) ? [{ targets: [actor] }] : []),
                score: (fight, actor) => worth(fight, actor),
                run: (fight, actor) => pulse(fight, actor) },
        },
    });
}

export const EXTRA_SPELLS = {
    "protector-tree": protectorTree, quandary, "frost-pillar": frostPillar, petrify, "weapon-storm": weaponStorm, enlarge,
    "weapon-of-judgment": weaponOfJudgment, "moment-of-renewal": momentOfRenewal, "field-of-life": fieldOfLife,
};
