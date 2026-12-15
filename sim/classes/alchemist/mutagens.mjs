/** The Alchemist's mutagens: the mutagenist's own, and the energy mutagens given to allies. */
import { heal, saveAction } from "../../engine/actions.mjs";
import { distance, foesOf } from "../../engine/state.mjs";
import { pressureOn, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { addEffect } from "../../rules/conditions.mjs";
import { averageOf, rollFormula } from "../../rules/dice.mjs";
import { runes } from "../../chassis.mjs";
import { BESTIAL, ENERGY, JUGGERNAUT, bombTier } from "./items.mjs";
import { effectOf, healScore, stateOf, stepUp } from "./shared.mjs";

const OWN = ["bestial-mutagen", "juggernaut-mutagen"];
export const mutagensUp = (actor) => OWN.filter((slug) => effectOf(actor, slug));
export const bestialUp = (actor) => !!effectOf(actor, "bestial-mutagen");
/** Greater Field Discovery (Mutagenist, 13th): two mutagens at once. */
const roomFor = (actor, cfg) => mutagensUp(actor).length < (cfg.level >= 13 ? 2 : 1);

/** A mutagen takes hold. `fresh` is a new dose; otherwise one still running from an earlier fight. */
export function applyMutagen(actor, cfg, slug, { fresh = true } = {}) {
    const m = stateOf(actor);
    if (slug === "bestial-mutagen") {
        addEffect(actor, { slug, feature: slug, modifiers: [{ domains: ["reflex"], value: -2, type: "untyped", drawback: true }] }, actor.id);
    } else {
        const [bonus, temp] = JUGGERNAUT[bombTier(cfg.level)];
        // An item bonus, so only what it adds over a resilient rune's counts. Mutant Physique: physical resistance of half the level.
        const over = Math.max(0, bonus - runes.resilient(cfg.level));
        addEffect(actor, {
            slug, feature: slug, resistPhysical: cfg.feats.has("mutant-physique") ? Math.floor(cfg.level / 2) : 0, resistFeature: "mutant-physique",
            modifiers: [...(over ? [{ domains: ["fortitude"], value: over, type: "untyped" }] : []), { domains: ["will", "perception"], value: -2, type: "untyped", drawback: true }],
        }, actor.id);
        if (fresh || actor.hp >= actor.maxHp) actor.temp = Math.max(actor.temp, temp);
    }
    // mutagenist.json, Field Benefit: Int + half the level in temporary Hit Points, once a minute.
    if (fresh && m.fieldTemp !== m.fight) {
        m.fieldTemp = m.fight;
        actor.temp = Math.max(actor.temp, Math.max(0, cfg.int) + Math.floor(cfg.level / 2));
    }
    // A greater or major mutagen lasts an hour: the rest of the day's fights.
    if (cfg.level >= 11) m.lasting.add(slug);
}

/** End one mutagen: the juggernaut first, since the bestial one is the weapon. Returns whether one was running. */
export function endMutagen(actor) {
    const up = mutagensUp(actor);
    if (!up.length) return false;
    const slug = up.includes("juggernaut-mutagen") ? "juggernaut-mutagen" : "bestial-mutagen";
    actor.effects = actor.effects.filter((e) => e.slug !== slug);
    stateOf(actor).lasting.delete(slug);
    return true;
}

/**
 * The mutagens a mutagenist starts a fight with: those still running from earlier in the day; from 11th the day's first
 * ones, drunk beforehand (an hour); and from 5th a bestial one injected by its collar of the shifting spider as
 * initiative is rolled.
 */
export function startMutagens(actor, cfg) {
    const m = stateOf(actor);
    for (const slug of m.lasting) applyMutagen(actor, cfg, slug, { fresh: false });
    const dose = (slug) => {
        if (effectOf(actor, slug) || !roomFor(actor, cfg) || !(actor.slots.aa > 0)) return;
        actor.slots.aa -= 1;
        applyMutagen(actor, cfg, slug);
    };
    if (cfg.level >= 5) dose("bestial-mutagen");
    if (cfg.level >= 13 && m.fight === 1) dose("juggernaut-mutagen");
}

/** Bestial and juggernaut mutagens: drawn and drunk (two actions) from advanced alchemy; claws and jaws while the first lasts. */
export function mutagenActions(c, cfg) {
    const tier = bombTier(cfg.level);
    const [bonus, clawDice, jawsDice] = BESTIAL[tier];
    const rank = c.unarmedRank;
    let spec = cfg.level >= 13 ? [0, 0, 2, 3, 4][rank] : 0;
    if (tier === 4) spec = [0, 0, 4, 6, 8][rank];                                                        // major: greater specialization
    const physique = cfg.feats.has("mutant-physique");
    const flat = c.attr.str + spec;
    const attack = c.attr.str + c.unarmedProf + bonus;
    const strikeOf = (id, name, dice, type, traits) => ({
        id, name, feature: "bestial-mutagen", kind: "strike", attack, damage: `${physique ? stepUp(dice) : dice}+${flat}`, type, reach: 5,
        traits: [...traits, ...(physique ? ["deadly-d10"] : [])], mutagen: true,
    });
    const claw = strikeOf("mutagen-claw", "Claw (bestial mutagen)", clawDice, "slashing", ["agile", "unarmed"]);
    const jaws = strikeOf("mutagen-jaws", "Jaws (bestial mutagen)", jawsDice, "piercing", ["unarmed"]);
    const drink = (slug, name, score) => ({
        id: `drink-${slug}`, name, feature: slug, kind: "custom", cost: 2, resource: { slot: "aa" },
        traits: ["alchemical", "elixir", "manipulate", "mutagen", "polymorph"],
        candidates: (fight, actor) => (effectOf(actor, slug) || !roomFor(actor, cfg) ? [] : [{ targets: [actor] }]),
        score,
        run: (fight, actor) => applyMutagen(actor, cfg, slug),
    });
    const bestial = drink("bestial-mutagen", "Bestial mutagen", (fight, actor) => 4 * Math.max(1, threatPerAction(fight, actor)));
    // Only beside the bestial mutagen: before 13th the weapon comes first.
    const juggernaut = drink("juggernaut-mutagen", "Juggernaut mutagen", (fight, actor) => {
        if (cfg.level < 13 || !bestialUp(actor)) return 0;
        const pressure = pressureOn(fight, actor);
        return 0.7 * Math.min(JUGGERNAUT[tier][1], 2 * pressure) + (physique ? Math.min(pressure, 3 * Math.floor(cfg.level / 2)) : 0);
    });
    // The field vial (mutagenist): suppress a drawback for a minute; Advanced Vials (11th) adds physical resistance.
    const fieldVial = {
        id: "mutagenist-field-vial", name: "Field vial (mutagenist)", feature: "mutagenist", kind: "custom", cost: 1, resource: { slot: "vial" },
        traits: ["alchemical", "elixir", "manipulate"],
        candidates: (fight, actor) => (mutagensUp(actor).length && !effectOf(actor, "mutagenist-vial") ? [{ targets: [actor] }] : []),
        score: (fight, actor) => (cfg.level >= 11 ? (0.15 * pressureOn(fight, actor) * Math.floor(cfg.level / 2)) / 5 : 0.02 * pressureOn(fight, actor)),
        run: (fight, actor) => {
            const slug = bestialUp(actor) ? "bestial-mutagen" : "juggernaut-mutagen";
            actor.effects = actor.effects.map((e) => (e.slug === slug ? { ...e, modifiers: e.modifiers.filter((x) => !x.drawback) } : e));
            addEffect(actor, { slug: "mutagenist-vial", resistPhysical: cfg.level >= 11 ? Math.floor(cfg.level / 2) : 0, resistFeature: "advanced-vials-mutagenist" }, actor.id);
        },
    };
    const out = [claw, jaws, bestial, juggernaut, fieldVial];
    // revivifying-mutagen.json: (L/2)d6 healing, the mutagen ends.
    if (cfg.feats.has("revivifying-mutagen")) {
        const formula = `${Math.max(1, Math.floor(cfg.level / 2))}d6`;
        const spare = (actor) => mutagensUp(actor).length > 1;
        out.push({
            id: "revivifying-mutagen", name: "Revivifying Mutagen", kind: "custom", cost: 1, traits: ["concentrate", "healing", "manipulate"],
            candidates: (fight, actor) => (mutagensUp(actor).length && actor.hp < actor.maxHp * (spare(actor) ? 0.5 : 0.3) ? [{ targets: [actor] }] : []),
            score: (fight, actor) => healScore(actor, averageOf(formula)) - (spare(actor) ? 0 : 2 * threatPerAction(fight, actor)),
            run: (fight, actor) => {
                endMutagen(actor);
                heal(fight, actor, actor, rollFormula(formula, fight.rng), "revivifying-mutagen");
            },
        });
    }
    // regurgitate-mutagen.json: 30 ft, (L/2)d6 acid basic Reflex against the class DC, sickened 1 / 2; the mutagen ends.
    if (cfg.feats.has("regurgitate-mutagen")) {
        const save = {
            id: "regurgitate-mutagen", kind: "save", dc: "class", save: "reflex", basic: true, damage: [{ formula: `${Math.floor(cfg.level / 2)}d6`, type: "acid" }], area: { type: "single" },
            effects: { failure: [{ type: "condition", slug: "sickened", value: 1 }], criticalFailure: [{ type: "condition", slug: "sickened", value: 2 }] },
        };
        out.push({
            id: "regurgitate-mutagen", name: "Regurgitate Mutagen", kind: "custom", cost: 1, traits: ["manipulate"],
            candidates: (fight, actor) => (mutagensUp(actor).length && fight.fightsLeft <= 1 ? foesOf(fight, actor).filter((f) => distance(actor, f) <= 30).map((f) => ({ targets: [f] })) : []),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: save, targets: cand.targets }, state) - 3 * threatPerAction(fight, actor),
            run: (fight, actor, choice) => {
                endMutagen(actor);
                saveAction(fight, actor, { action: save, targets: choice.targets });
            },
        });
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Energy mutagens for the allies                                                                   */
/* ------------------------------------------------------------------------------------------------ */

const ENERGIES = ["acid", "cold", "electricity", "fire"];

/** An electricity-attuned energy mutagen: the energy the bestiary's creatures resist least. */
export function giveEnergy(target, cfg, actor) {
    const [resist, extra] = ENERGY[bombTier(cfg.level)];
    addEffect(target, { slug: "energy-mutagen", feature: "energy-mutagen", energy: "electricity", resist, extra, modifiers: [] }, actor.id);
}

/** Resistance to the attuned energy, weakness 5 to the other three. */
export function energyDefence(hit, byType, effect) {
    for (const type of ENERGIES) {
        const amount = byType?.get(type) ?? 0;
        if (amount <= 0 || hit.amount <= 0) continue;
        if (type === effect.energy) hit.amount = Math.max(0, hit.amount - Math.min(amount, effect.resist));
        else hit.amount += 5;
    }
}
