/** The Alchemist's elixirs: healing vials, elixirs of life and their additives, tonics, and the dead brought back. */
import { dealDamage, heal } from "../../engine/actions.mjs";
import { alliesOf, distance, isUp } from "../../engine/state.mjs";
import { pressureOn, threatPerAction } from "../../policy/greedy.mjs";
import { addCondition, addEffect, has, removeCondition } from "../../rules/conditions.mjs";
import { counteractChance, rollCounteract } from "../../rules/counteract.mjs";
import { averageOf, rollFormula } from "../../rules/dice.mjs";
import { elixirAt, numbingTonic, soothingTonic, vialTier } from "./items.mjs";
import { conditionValue, effectOf, healScore, maximum, stateOf, stepUp } from "./shared.mjs";

const patients = (fight, actor, reach) => alliesOf(fight, actor).filter((t) => !t.dead && !t.spec.companionOf && distance(actor, t) <= reach);

/**
 * An elixir takes two actions where a bomb takes one, and the policy compares one choice with another: the second action
 * is paid for here, unless the patient is about to drop.
 */
const secondAction = (fight, actor, t) => (t.hp < 0.35 * t.maxHp ? 0 : 0.6 * threatPerAction(fight, actor));

const foeDC = (source) => source.spec.spellDC ?? source.spec.classDC ?? 14 + source.level;

/** The conditions on `ally` some foe put there, of those in `slugs`, dearest first. */
function ailments(fight, actor, ally, slugs) {
    return [...ally.conditions.values()].filter((x) => slugs.has(x.slug) && fight.byId.get(x.source)?.side === "enemy")
        .map((cond) => ({ cond, worth: -conditionValue(fight, actor, ally, { type: "condition", slug: cond.slug, value: cond.value, duration: { turns: 2 } }, { held: true }) }))
        .filter((x) => x.worth > 0).sort((a, b) => b.worth - a.worth);
}

function cure(fight, actor, ally, cond, feature) {
    fight.creditRemoval(actor, ally, cond, feature);
    removeCondition(ally, cond.slug);
}

/** soothing-vials.json: a mental effect on whom a vial heals faces a new Will save at +1. */
const MENTAL = new Set(["confused", "fleeing", "frightened", "fascinated", "stupefied"]);

/** Field vial healing: the vial's initial damage in Hit Points, thrown 20 ft; coagulant. Quick Alchemy + throw. */
export function healingVial(cfg, { hand = false } = {}) {
    const formula = `${vialTier(cfg.level)}d6`;
    const soothing = cfg.feats.has("soothing-vials");
    const ok = (actor, t) => t.hp < t.maxHp && (!stateOf(actor).coagulated.has(t.id) || (cfg.level >= 11 && t.hp <= t.maxHp / 2));
    return {
        id: hand ? "hand-healing-vial" : "healing-vial", name: "Healing vial", feature: "chirurgeon", kind: "custom", cost: hand ? 1 : 2, hand,
        traits: ["coagulant", "healing", "manipulate"],
        candidates: (fight, actor) => patients(fight, actor, 20).filter((t) => ok(actor, t)).map((t) => ({ targets: [t] })),
        score: (fight, actor, cand) => healScore(cand.targets[0], averageOf(formula)) + (soothing ? 0.4 * (ailments(fight, actor, cand.targets[0], MENTAL)[0]?.worth ?? 0) : 0),
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            if (!t || t.dead) return;
            if (!(cfg.level >= 11 && t.hp <= t.maxHp / 2)) stateOf(actor).coagulated.add(t.id);
            heal(fight, actor, t, rollFormula(formula, fight.rng), "chirurgeon");
            if (!soothing) return;
            const worst = ailments(fight, actor, t, MENTAL)[0]?.cond;
            if (worst && fight.rng.die(20) + (t.spec.saves?.will ?? 0) + 1 >= foeDC(fight.byId.get(worst.source))) cure(fight, actor, t, worst, "soothing-vials");
        },
    };
}

/** invigorating-elixir.json and its two steps: what the additive may counteract. Improved is read as mental invigoration. */
function invigorated(cfg) {
    const out = ["clumsy", "enfeebled", "sickened", "stupefied"];
    if (cfg.feats.has("improved-invigorating-elixir")) out.push("confused", "fleeing", "frightened", "paralyzed", "slowed");
    if (cfg.feats.has("supreme-invigorating-elixir")) out.push("petrified", "stunned");
    return new Set(out);
}
const GLITTER = new Set(["drained", "stupefied", "dazzled", "deafened"]);

/** A healing elixir drunk. clotting-elixirs.json: a DC 10 flat check ends persistent bleed damage. */
function drink(fight, actor, cfg, t, hp) {
    heal(fight, actor, t, hp, "elixir-of-life");
    if (cfg.feats.has("clotting-elixirs") && t.persistent.some((x) => x.type === "bleed") && fight.rng.die(20) >= 10) t.persistent = t.persistent.filter((x) => x.type !== "bleed");
    // field-discovery-chirurgeon.json: Int temporary Hit Points.
    if (cfg.field === "chirurgeon" && cfg.level >= 5 && !t.dead) t.temp = Math.max(t.temp, Math.max(0, cfg.int));
}

/** What one elixir of life from Quick Alchemy heals: the maximum from a chirurgeon of 13th (Greater Field Discovery). */
const brewedMaximum = (cfg) => cfg.field === "chirurgeon" && cfg.level >= 13;

/**
 * An elixir of life given to an ally: from advanced alchemy (draw and administer, adjacent) or Quick Alchemy from a vial,
 * which may carry one additive, the best for that ally: Healing Bomb (thrown 20 ft, healing those beside it too), Combine
 * Elixirs (a second vial, twice the healing), Unstable Concoction (larger dice), Invigorating Elixir (counteract a
 * condition) or Glitter Crystals (ease one).
 */
export function elixirAction(cfg, { source }) {
    const [itemLevel, base, dice] = elixirAt(cfg.level);
    const brewed = source === "vial";
    const max = brewed && brewedMaximum(cfg);
    const average = (formula) => (max ? maximum(formula) : averageOf(formula));
    const roll = (formula, rng) => (max ? maximum(formula) : rollFormula(formula, rng));
    const rank = Math.ceil((cfg.level + (cfg.feats.has("supreme-invigorating-elixir") ? 2 : 0)) / 2);
    const cures = invigorated(cfg);
    const has = (slug) => cfg.feats.has(slug);

    const modes = (fight, actor, t) => {
        const near = distance(actor, t) <= 5;
        const hurt = t.hp < t.maxHp * 0.7;
        const out = [];
        if (near && hurt) out.push({ mode: "plain", worth: healScore(t, average(base)) });
        if (!brewed || stateOf(actor).additiveRound === fight.round) return out;
        if (has("healing-bomb") && hurt) {
            const beside = alliesOf(fight, actor).filter((x) => x !== t && !x.dead && distance(x, t) <= 5);
            out.push({ mode: "healing-bomb", worth: healScore(t, average(base)) + beside.reduce((s, x) => s + healScore(x, dice), 0) });
        }
        if (!near) return out;
        if (has("combine-elixirs") && hurt && (actor.slots.vial ?? 0) >= 2) out.push({ mode: "combine-elixirs", worth: healScore(t, 2 * average(base)) - 4 });
        if (has("unstable-concoction") && hurt) out.push({ mode: "unstable-concoction", worth: healScore(t, average(stepUp(base)) - 0.45 * itemLevel) });
        if (has("invigorating-elixir") && !stateOf(actor).soothed.has(t.id)) {
            const worst = ailments(fight, actor, t, cures)[0];
            if (worst) {
                const foe = fight.byId.get(worst.cond.source);
                const chance = counteractChance(cfg.classDC - 10, foeDC(foe), rank, Math.ceil(foe.level / 2));
                out.push({ mode: "invigorating-elixir", cond: worst.cond, worth: healScore(t, average(base)) + chance * worst.worth });
            }
        }
        if (has("glitter-crystals")) {
            const worst = ailments(fight, actor, t, GLITTER)[0];
            if (worst) out.push({ mode: "glitter-crystals", cond: worst.cond, worth: healScore(t, average(base)) + worst.worth / Math.max(1, worst.cond.value) });
        }
        return out;
    };

    return {
        id: `elixir-${source}`, name: `Elixir of life (${brewed ? "Quick Alchemy" : "advanced alchemy"})`, feature: "elixir-of-life", kind: "custom", cost: 2,
        resource: { slot: source }, traits: ["alchemical", "elixir", "healing", "manipulate"], itemLevel,
        candidates: (fight, actor) => patients(fight, actor, brewed && has("healing-bomb") ? 20 : 5).flatMap((t) => {
            const best = modes(fight, actor, t).sort((a, b) => b.worth - a.worth)[0];
            return best ? [{ targets: [t], elixir: best }] : [];
        }),
        score: (fight, actor, cand) => cand.elixir.worth - (brewed ? 2 : 1) - secondAction(fight, actor, cand.targets[0]),
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            if (!t || t.dead) return;
            const { mode, cond } = choice.elixir;
            if (mode !== "plain") stateOf(actor).additiveRound = fight.round;
            const formula = mode === "unstable-concoction" ? stepUp(base) : base;
            let hp = roll(formula, fight.rng);
            if (mode === "combine-elixirs" && (actor.slots.vial ?? 0) >= 1) {
                actor.slots.vial -= 1;
                hp += roll(formula, fight.rng);
            }
            // unstable-concoction.json: DC 10 flat check or acid damage equal to the item's level to the drinker.
            if (mode === "unstable-concoction" && fight.rng.die(20) < 10) dealDamage(fight, { actor: null, target: t, byType: new Map([["acid", itemLevel]]) });
            drink(fight, actor, cfg, t, hp);
            if (mode === "healing-bomb") {
                for (const o of alliesOf(fight, actor).filter((x) => x !== t && !x.dead && distance(x, t) <= 5)) heal(fight, actor, o, dice, "healing-bomb");
            }
            if (mode === "invigorating-elixir" && t.conditions.get(cond.slug) === cond) {
                stateOf(actor).soothed.add(t.id);
                const foe = fight.byId.get(cond.source);
                if (rollCounteract(fight.rng, { modifier: cfg.classDC - 10, dc: foeDC(foe), rank, targetRank: Math.ceil(foe.level / 2) }).success) cure(fight, actor, t, cond, "invigorating-elixir");
            }
            if (mode === "glitter-crystals" && t.conditions.get(cond.slug) === cond) {
                if (cond.value > 1) cond.value -= 1;
                else cure(fight, actor, t, cond, "glitter-crystals");
            }
        },
    };
}

/**
 * A tonic given to an adjacent ally (or drunk): numbing (temporary Hit Points now and at each turn's start) or, for the
 * chirurgeon, soothing (fast healing, a healing elixir). Both last a minute.
 */
export function tonicAction(cfg, { tonic, source }) {
    const numbing = tonic === "numbing-tonic";
    const n = numbing ? numbingTonic(cfg.level) : soothingTonic(cfg.level);
    return {
        id: `${tonic}-${source}`, name: numbing ? "Numbing tonic" : "Soothing tonic", feature: tonic, kind: "custom", cost: 2, resource: { slot: source },
        traits: ["alchemical", "elixir", "manipulate", ...(numbing ? [] : ["healing"])],
        candidates: (fight, actor) => patients(fight, actor, 5).filter((t) => isUp(t) && !effectOf(t, tonic)).map((t) => ({ targets: [t] })),
        score: (fight, actor, cand) => {
            const t = cand.targets[0];
            const up = Math.max(1, alliesOf(fight, actor).filter(isUp).length);
            const share = (pressureOn(fight, t) * (t.spec.formation === "back" ? 0.4 : 1.2)) / up;
            // Two actions for a trickle: worth about half of what it could absorb over three rounds (checked on #161).
            return 1.5 * Math.min(n, share) - 0.6 * threatPerAction(fight, actor);
        },
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            giveTonic(t, tonic, n, actor, 10);
            if (!numbing && cfg.level >= 5) t.temp = Math.max(t.temp, cfg.int);
        },
    };
}

/** Put a tonic on `target` for `rounds` of its turns (for good when none is given: Eternal Elixir). */
export function giveTonic(target, tonic, n, actor, rounds) {
    addEffect(target, { slug: tonic, feature: tonic, tonic: n, ...(tonic === "soothing-tonic" ? { fastHealing: n } : {}), held: 0, ...(rounds ? { expiry: { of: target.id, phase: "end", turns: rounds } } : {}) }, actor.id);
    if (tonic === "numbing-tonic") {
        target.temp = Math.max(target.temp, n);
        effectOf(target, tonic).held = n;
    }
}

/** A tonic's work at its drinker's turn start. What the last temporary Hit Points absorbed is damage prevented. */
export function tonicTurn(fight, owner, target) {
    const numbing = effectOf(target, "numbing-tonic");
    if (numbing?.source === owner.id) {
        fight.telemetry.add(owner.seat, "mitigated", Math.max(0, numbing.held - target.temp), "numbing-tonic");
        target.temp = Math.max(target.temp, numbing.tonic);
        numbing.held = numbing.tonic;
    }
    const soothing = effectOf(target, "soothing-tonic");
    if (soothing?.source === owner.id && target.hp < target.maxHp) heal(fight, owner, target, soothing.tonic, "soothing-tonic");
}

/** The rounds a soothing tonic has left once the fight is over. */
export function tonicAfter(fight, owner) {
    for (const t of alliesOf(fight, owner)) {
        const soothing = effectOf(t, "soothing-tonic");
        if (soothing?.source === owner.id && isUp(t) && t.hp < t.maxHp) heal(fight, owner, t, soothing.tonic * (soothing.expiry?.turns ?? 0), "soothing-tonic");
    }
}

/**
 * The ten minutes between two fights: a chirurgeon heals everyone once with a field vial (quick vials are free, and the
 * coagulant's ten minutes have passed), and the vials a rest gives back anyway go first on elixirs of life for the hurt.
 */
export function restWithVials(fight, owner, cfg) {
    const hurt = () => alliesOf(fight, owner).filter((t) => !t.spec.companionOf && t.hp < t.maxHp * 0.9).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (cfg.field === "chirurgeon") {
        for (const t of alliesOf(fight, owner)) if (t.hp < t.maxHp && !t.spec.companionOf) heal(fight, owner, t, rollFormula(`${vialTier(cfg.level)}d6`, fight.rng), "chirurgeon");
    }
    // versatile-vials.json, alchemical-expertise.json: 2 vials (3 from 9th) per 10 minutes, to the maximum.
    const back = cfg.level >= 9 ? 3 : 2;
    const formula = elixirAt(cfg.level)[1];
    for (let spare = (owner.slots.vial ?? 0) + back - cfg.maxVials; spare > 0 && (owner.slots.vial ?? 0) > 0; spare--) {
        const t = hurt();
        if (!t) break;
        owner.slots.vial -= 1;
        heal(fight, owner, t, brewedMaximum(cfg) ? maximum(formula) : rollFormula(formula, fight.rng), "elixir-of-life");
    }
    owner.slots.vial = Math.min(cfg.maxVials, (owner.slots.vial ?? 0) + back);
}

/** improbable-elixirs.json: a potion of quickness (haste for a minute) brewed as an elixir, for an ally in the fight. */
export function quickness() {
    return {
        id: "potion-of-quickness", name: "Potion of quickness (Improbable Elixirs)", feature: "improbable-elixirs", kind: "custom", cost: 2, resource: { slot: "vial" },
        traits: ["alchemical", "elixir", "manipulate"],
        candidates: (fight, actor) => patients(fight, actor, 5).filter((t) => isUp(t) && !has(t, "quickened")).map((t) => ({ targets: [t] })),
        score: (fight, actor, cand) => 3 * 0.6 * threatPerAction(fight, cand.targets[0]),
        run: (fight, actor, choice) => addCondition(choice.targets[0], { slug: "quickened", value: 1, source: actor.id, feature: "improbable-elixirs", expiry: { of: choice.targets[0].id, phase: "end", turns: 10 } }),
    };
}

/** miracle-worker.json: a major or true elixir of life to a creature dead no more than 2 rounds: 1 Hit Point, wounded 1. */
export function miracleWorker() {
    const fresh = (fight, actor, t) => fight.round - (stateOf(actor).killed.get(t.id) ?? -9) <= 2;
    return {
        id: "miracle-worker", name: "Miracle Worker", kind: "custom", cost: 2, resource: { slot: "vial" }, frequency: { per: "encounter", max: 1 },
        traits: ["alchemical", "elixir", "healing", "manipulate"],
        candidates: (fight, actor) => fight.party().filter((t) => t.dead && !t.spec.companionOf && distance(actor, t) <= 5 && fresh(fight, actor, t)).map((t) => ({ targets: [t] })),
        score: (fight, actor, cand) => cand.targets[0].maxHp * 0.5,
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            raise(t);
            heal(fight, actor, t, 1, "miracle-worker");
            addCondition(t, { slug: "wounded", value: 1 });
        },
    };
}

/** Back from death at 0 Hit Points, awake; whoever raises it heals it. */
export function raise(target) {
    target.dead = false;
    target.hp = 0;
    target.conditions.delete("dying");
    target.conditions.delete("unconscious");
    target.persistent = [];
}
