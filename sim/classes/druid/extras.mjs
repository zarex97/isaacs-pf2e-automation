/**
 * The Druid's feats beside the Default's: each read from `packs/pf2e/feats/class/druid/**` and the actions and spells they name.
 *
 *   terrainShapes(cfg, spells)       Snowdrift, Garland and Sow Spell: spell variants an action dearer, that leave something on the ground
 *   empowered(cfg, summons)          Primal Summons: a summon of animals or plants, its Strikes on fire, for a Focus Point
 *   howl(cfg)                        Primal Howl, the animal companion's
 *   formActions(u, cfg)              Bizarre Transformation: the battle form's first attack in another type
 *   extraPlugins(cfg)                the reactions of a form, and what the shaped spells left behind
 *
 * `cfg.untamed` is what druid.mjs `untamed()` returns, or null.
 */
import { addEffect, removeCondition } from "../../rules/conditions.mjs";
import { rollFormula } from "../../rules/dice.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../../rules/degree.mjs";
import { areaTargets, dealDamage, saveAction, strike } from "../../engine/actions.mjs";
import { addObstacle, removeObstacles } from "../../engine/grid.mjs";
import { distance, foesOf, isUp } from "../../engine/state.mjs";
import { scoreOf, threatPerAction } from "../../policy/greedy.mjs";

const ENERGY = ["fire", "cold", "electricity", "acid"];
const inForm = (c) => c.effects.some((e) => e.slug === "untamed-form");
const onGround = (t) => !t.spec.flies;
const ring = (p, n) => { const out = []; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) out.push({ x: p.x + i * 5, y: p.y + j * 5 }); return out; };

export function terrainShapes({ feats }, spells) {
    const out = [];
    const shaped = (a, shape, label, extra = {}) => ({ ...a, cost: (a.cost ?? 2) + 1, shape, shapeCost: 1, name: `${a.name ?? a.id} [${label}]`, ...extra });
    for (const a of spells) {
        if (!a.spell || !["save", "strike"].includes(a.kind) || typeof (a.cost ?? 2) !== "number" || (a.cost ?? 2) > 2) continue;
        const traits = new Set([...(a.traits ?? []), ...(a.elements ?? [])]);
        // snowdrift-spell.json (4th): an air, water or cold spell, and no fire: snow under and beside one creature it took, to the next turn.
        if (feats.has("snowdrift-spell") && ["air", "water", "cold"].some((t) => traits.has(t)) && !traits.has("fire")) out.push(shaped(a, "snowdrift-spell", "Snowdrift"));
        // garland-spell.json (12th): a fungus or plant spell: a 10-foot burst of thorns for a minute.
        if (feats.has("garland-spell") && ["plant", "fungus"].some((t) => traits.has(t))) out.push(shaped(a, "garland-spell", "Garland"));
        // sow-spell.json (14th): the spell waits in a square beside the druid, and answers the first creature that comes up to it.
        if (feats.has("sow-spell") && a.damage && !a.lasting) {
            out.push({
                ...shaped(a, "sow-spell", "Sown"), kind: "custom", sows: a,
                candidates: (fight, owner) => (owner.memory.sown || !foesOf(fight, owner).some((f) => isUp(f) && distance(f, owner) > 10) ? [] : [{ targets: [] }]),
                // The same spell later, as a reaction, if something comes: about half of it, less the action.
                score: (fight, owner) => { const t = foesOf(fight, owner).filter(isUp).sort((x, y) => distance(x, owner) - distance(y, owner))[0]; return t && distance(t, owner) <= 40 ? 0.5 * scoreOf(fight, owner, { action: { ...a, range: 500 }, targets: [t] }, { actionsLeft: 3, attacksMade: 0 }) : 0; },
                run: (fight, owner) => { owner.memory.sown = { action: a, at: { ...owner.position } }; },
            });
        }
    }
    return out;
}

/** What the next step costs a foe on bad ground, about: for the policy's price of a shaped spell. */
export const terrainWorth = (fight, owner, cand) => (["snowdrift-spell", "garland-spell"].includes(cand.action.shape) ? 0.3 * Math.max(0, ...cand.targets.filter((t) => isUp(t) && onGround(t)).map((t) => threatPerAction(fight, t))) : 0);

export function empowered({ feats }, summons) {
    if (!feats.has("primal-summons")) return [];
    // primal-summons.json (focus, a free action before the summoning): fire: its Strikes deal 1d6 more.
    return summons.filter((a) => a.id.startsWith("summon-animal")).map((a) => ({
        ...a, name: `${a.name} [Primal Summons]`, feature: "primal-summons",
        candidates: (fight, owner) => (owner.focus > 0 ? a.candidates(fight, owner) : []),
        score: (fight, owner, cand) => { const v = a.score(fight, owner, cand); return v > 0 ? v + 3.5 * 1.5 : v; },
        run: (fight, owner, choice) => {
            owner.focus -= 1;
            const before = new Set(fight.combatants);
            a.run(fight, owner, choice);
            // From its next two actions on: those it takes as it appears are gone by then.
            for (const c of fight.combatants) if (!before.has(c) && c.spec.companionOf === owner.id) kindle(owner, c);
        },
    }));
}
const kindle = (owner, c) => { if (!c.effects.some((e) => e.slug === "primal-summons")) addEffect(c, { slug: "primal-summons", feature: "primal-summons", extraDamage: [{ damage: "1d6", type: "fire" }], resistances: { fire: 10 }, modifiers: [] }, owner.id); };

/** primal-howl.json (10th), the companion's, 2 actions, once an hour: a 30-foot cone, half its level in d6 sonic, basic Fortitude against the druid's DC; frightened 1, or 2. */
export const howl = ({ level, c }) => ({
    id: "primal-howl", name: "Primal Howl", kind: "save", cost: 2, dc: c.spellDC, save: "fortitude", basic: true, damage: [{ formula: `${Math.floor(level / 2)}d6`, type: "sonic" }], area: { type: "cone", size: 30 },
    traits: ["auditory", "emotion", "fear", "mental", "primal", "sonic"], feature: "primal-howl", frequency: { per: "encounter", max: 1 },
    effects: { failure: [{ type: "condition", slug: "frightened", value: 1 }], criticalFailure: [{ type: "condition", slug: "frightened", value: 2 }] },
});

/** bizarre-transformation.json (14th), 1 action more: one attack of the form deals acid, cold, electricity or fire: the type the foes are weakest to. */
export function formActions(u, { feats }) {
    if (!u || !feats.has("bizarre-transformation")) return [];
    const change = u.actions.find((a) => a.becomes && a.id === "untamed-form" && (a.cost ?? 2) === 2);
    const first = u.actions.find((a) => a.kind === "strike" && a.formOnly === change?.becomes);
    if (!change || !first) return [];
    const gain = (fight, owner, type) => foesOf(fight, owner).filter(isUp).reduce((s, f) => s + (f.spec.iwr?.weaknesses?.[type] ?? 0) + (f.spec.iwr?.resistances?.physical ?? 0) + (f.spec.iwr?.resistances?.[first.type] ?? 0) - (f.spec.iwr?.resistances?.[type] ?? 0) - (f.spec.iwr?.immunities?.includes(type) ? 20 : 0), 0);
    const best = (fight, owner) => ENERGY.map((type) => ({ type, v: gain(fight, owner, type) })).sort((a, b) => b.v - a.v)[0];
    return [{
        ...change, cost: 3, name: `${change.name} [Bizarre]`, feature: "bizarre-transformation",
        candidates: (fight, owner) => (best(fight, owner).v > 0 ? change.candidates(fight, owner) : []),
        score: (fight, owner, cand) => change.score(fight, owner, cand) + 3 * best(fight, owner).v / Math.max(1, foesOf(fight, owner).length) - 0.8 * threatPerAction(fight, owner),
        run: (fight, owner, choice) => { owner.memory.formType = best(fight, owner).type; change.run(fight, owner, choice); },
    }, ...ENERGY.map((type) => ({ ...first, id: `${first.id}-${type}`, name: `${first.name} (${type})`, type, bizarre: type, feature: "bizarre-transformation" }))];
}

/** Whether the policy may take an action this module made (0 refuses; undefined lets the others judge). */
export function extraGate(cand, { actor }) {
    const a = cand.action;
    if (a.bizarre && actor.memory.formType !== a.bizarre) return 0;
    return undefined;
}

export function extraPlugins({ feats, level, untamed }) {
    const f = feats;
    const change = untamed?.actions.find((a) => a.becomes && a.id === "untamed-form" && (a.cost ?? 2) === 2) ?? null;
    /** Untamed Form cast as a reaction. */
    const transform = (fight, owner) => {
        if (!change || inForm(owner) || owner.focus < 1 || owner.reactionUsed || !isUp(owner)) return false;
        owner.focus -= 1;
        owner.reactionUsed = true;
        change.run(fight, owner, { action: change, targets: [owner] });
        return true;
    };
    const dice = level >= 20 ? "4d6" : level >= 16 ? "3d6" : "2d6";
    const sprout = (fight, owner, comer) => {
        const seed = owner.memory.sown;
        if (!seed || comer.side === owner.side || owner.reactionUsed || !isUp(owner) || !isUp(comer) || distance(comer, { position: seed.at, spec: {} }) > 10) return;
        owner.memory.sown = null;
        owner.reactionUsed = true;
        const a = { ...seed.action, feature: "sow-spell" };
        if (a.kind === "strike") strike(fight, owner, { action: a, targets: [comer] }, { attacksMade: 0, reaction: true });
        else saveAction(fight, owner, { action: a, targets: a.area && a.area.type !== "single" ? areaTargets(fight, owner, a, comer) : [comer] });
    };
    return [{
        id: "druid-extras",
        on: {
            encounterStart: ({ owner }) => { Object.assign(owner.memory, { formType: null, sown: null, garland: null }); },
            turnStart: ({ fight, owner, actor }) => { if (actor === owner) removeObstacles(fight, owner.id, "snowdrift-spell"); },
            actionEnd: ({ fight, owner, actor, action, choice }) => {
                if (actor !== owner) return;
                const t = (choice?.targets ?? []).find((x) => isUp(x) && x.side !== owner.side && onGround(x));
                if (action.shape === "snowdrift-spell" && t) addObstacle(fight, { id: "snowdrift-spell", owner: owner.id, kind: "difficult", squares: ring(t.position, 1) });
                if (action.shape === "garland-spell" && t) {
                    removeObstacles(fight, owner.id, "garland-spell");
                    const squares = ring(t.position, 2);
                    addObstacle(fight, { id: "garland-spell", owner: owner.id, kind: "difficult", squares });
                    owner.memory.garland = { squares: new Set(squares.map((s) => `${s.x},${s.y}`)), until: fight.round + 10 };
                }
                // cleansing-transformation.json (14th): Healing Transformation also counteracts a disease or a poison: read as ended by the casting's rank against its.
                if (f.has("cleansing-transformation") && action.becomes && /\[Healing\]/.test(action.name ?? "")) {
                    const ill = (owner.afflictions ?? []).find((h) => ["poison", "disease"].some((x) => (h.affliction.traits ?? ["poison"]).includes(x)));
                    if (ill) owner.afflictions = owner.afflictions.filter((h) => h !== ill);
                    else owner.persistent = owner.persistent.filter((p) => p.type !== "poison");
                }
            },
            turnEnd: ({ fight, owner, actor }) => {
                const g = owner.memory.garland;
                if (g && g.until > fight.round && actor.side !== owner.side && isUp(actor) && onGround(actor) && g.squares.has(`${actor.position.x},${actor.position.y}`)) {
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["piercing", rollFormula(dice, fight.rng)]]), feature: "garland-spell" });
                }
                sprout(fight, owner, actor);
            },
            moved: ({ fight, owner, actor }) => sprout(fight, owner, actor),
            effectApplied: ({ fight, owner, actor, target, effect }) => {
                if (target !== owner || effect.type !== "condition" || !isUp(owner)) return;
                // creature-comforts.json (4th), a reaction in a form: frightened 1 less.
                if (effect.slug === "frightened" && f.has("creature-comforts") && inForm(owner) && !owner.reactionUsed) {
                    const now = owner.conditions.get("frightened");
                    if (!now) return;
                    owner.reactionUsed = true;
                    if (now.value <= 1) removeCondition(owner, "frightened"); else now.value -= 1;
                }
                // too-much-to-swallow.json (16th), a reaction: held, Untamed Form: too large for the hold, and free.
                if (["grabbed", "restrained"].includes(effect.slug) && f.has("too-much-to-swallow") && transform(fight, owner)) {
                    for (const s of ["grabbed", "restrained", "immobilized"]) if (owner.conditions.get(s)?.source === actor?.id) removeCondition(owner, s);
                }
            },
            // defensive-dismissal.json (12th), a reaction in a form: a critical Strike against the druid is a hit, and the form is gone: when the blow would hurt more than the form is worth.
            rollRolled: ({ owner, actor, target, kind, rolled, degreeAt }) => {
                if (!f.has("defensive-dismissal") || target !== owner || kind !== "strike" || actor.side === owner.side || !inForm(owner) || owner.reactionUsed || owner.hp > 0.5 * owner.maxHp || degreeAt(rolled.die) !== CRITICAL_SUCCESS) return;
                for (let die = rolled.die; die > 0; die--) if (degreeAt(die) === SUCCESS) { rolled.die = die; break; }
                owner.reactionUsed = true;
                owner.effects = owner.effects.filter((e) => e.slug !== "untamed-form");
            },
            beforeDamage: ({ fight, owner, actor, target, hit, byType }) => {
                // reactive-transformation.json (14th), a reaction: a blow of bludgeoning or poison (a dragon's shape), of fire (an elemental's) or of poison (a plant's): Untamed Form, its Hit Points and resistance before the blow.
                if (!f.has("reactive-transformation") || target !== owner || !actor || actor.side === owner.side || hit.amount < level) return;
                const has = (t) => (byType?.get?.(t) ?? 0) > 0;
                const shape = (f.has("dragon-shape") && (has("bludgeoning") || has("poison"))) || (f.has("elemental-shape") && has("fire")) || (f.has("plant-shape") && has("poison"));
                if (!shape || !transform(fight, owner)) return;
                const spared = Math.min(hit.amount, f.has("dragon-shape") ? 10 : 5);
                hit.amount -= spared;
                fight.telemetry.add(owner.seat, "mitigated", spared, "reactive-transformation");
            },
        },
    }];
}
