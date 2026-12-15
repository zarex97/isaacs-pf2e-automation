/** The Alchemist's bombs: what each throws, its splash, the additives it may carry, and which suit a fight. */
import { strike } from "../../engine/actions.mjs";
import { saveEV, strikeOutlook } from "../../engine/ev.mjs";
import { centreOf, inArea } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, isUp } from "../../engine/state.mjs";
import { scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { has } from "../../rules/conditions.mjs";
import { applyIWR, instancesOf } from "../../rules/damage.mjs";
import { averageOf } from "../../rules/dice.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../../rules/degree.mjs";
import { BOMBS, bombTier, vialTier } from "./items.mjs";
import { conditionValue, effectOf, persistentWorth, stateOf, stepUp } from "./shared.mjs";

/**
 * A bomb Strike: `cost` 1 with Quick Bomber (or a vial already in hand), 2 without (make or draw, then Strike). Splash,
 * additives and a bomb's save are the plugin's. `group` is the pool it is thrown from: each fight keeps only the bombs
 * of a group that suit its foes (`packFor`).
 */
function bombStrike(c, cfg, bomb, { id, group, cost, resource, additive = false, hand = false }) {
    const dice = cfg.specDamage ? `${bomb.dice}+${cfg.specDamage}` : bomb.dice;
    const damage = [{ formula: dice, type: bomb.type }];
    if (bomb.persistent) damage.push({ formula: bomb.persistent, type: bomb.type, persistent: true });
    return {
        id, name: bomb.name, feature: bomb.slug, kind: "strike", cost, attack: c.attr.dex + c.weaponProf + bomb.bonus, damage, type: bomb.type,
        range: cfg.range, traits: ["alchemical", "bomb", "consumable", "splash", "ranged", "manipulate"], ignoresConcealed: cfg.feats.has("uncanny-bombs"),
        ...(resource ? { resource: { slot: resource } } : {}), ...(bomb.onHit ? { onHit: bomb.onHit } : {}), ...(bomb.onCrit ? { onCrit: bomb.onCrit } : {}),
        bomb: true, group, splash: bomb.splash, dice: bomb.dice, additive, itemLevel: bomb.itemLevel, hand, vial: !!bomb.vial, needsVoid: !!bomb.needsVoid,
        ...(bomb.save ? { rider: { id: bomb.slug, feature: bomb.slug, kind: "save", dc: cfg.level >= 5 ? "class" : bomb.save.dcs[bomb.splash - 1], save: "fortitude", basic: false, area: { type: "single" }, traits: bomb.save.traits, effects: bomb.save.effects } } : {}),
    };
}

/** The types a field's vials may be. */
const VIAL_TYPES = { bomber: ["acid", "cold", "electricity", "fire"], toxicologist: ["poison", "acid"], chirurgeon: ["acid"], mutagenist: ["acid"] };

export function bombs(c, cfg) {
    const throwCost = cfg.feats.has("quick-bomber") ? 1 : 2;
    const vt = vialTier(cfg.level);
    const bt = bombTier(cfg.level);
    const out = [];
    for (const type of VIAL_TYPES[cfg.field]) {
        const vial = { slug: "versatile-vials", name: `Quick vial (${type})`, type, dice: `${vt}d6`, splash: vt, bonus: vt - 1, itemLevel: [1, 4, 12, 18][vt - 1], vial: true };
        out.push(bombStrike(c, cfg, vial, { id: `quick-vial-${type}`, group: "vial", cost: throwCost }));
        // Abundant Vials (17th): a quick vial in hand at each turn's start, thrown for one action.
        if (cfg.level >= 17) out.push(bombStrike(c, cfg, vial, { id: `hand-vial-${type}`, group: "hand", cost: 1, hand: true }));
    }
    for (const b of BOMBS) {
        // A toxicologist's poison items hurt whoever is immune to poison with acid instead.
        const types = cfg.field === "toxicologist" && b.type === "poison" ? ["poison", "acid"] : [b.type];
        for (const type of types) {
            const bomb = { ...b, type, dice: b.dice(bt), persistent: b.persistent?.(bt), splash: bt, bonus: bt - 1, itemLevel: [1, 3, 11, 17][bt - 1] };
            const id = type === b.type ? b.slug : `${b.slug}-${type}`;
            // Advanced alchemy's daily bombs, drawn and thrown; and one Quick-Alchemized from a vial, which takes an additive.
            out.push(bombStrike(c, cfg, bomb, { id: `aa-${id}`, group: "aa", cost: throwCost, resource: "aa" }));
            out.push(bombStrike(c, cfg, bomb, { id: `qa-${id}`, group: "qa", cost: throwCost, resource: "vial", additive: true }));
            if (cfg.level >= 20 && cfg.feats.has("mega-bomb") && !b.save) out.push(megaBomb(bomb, id, bt));
        }
    }
    return out;
}

/** Mega Bomb (20th): two actions, a 30-ft burst within 60, every creature as a primary target, basic Reflex. */
function megaBomb(bomb, id, tier) {
    const flat = `${bomb.dice}+${tier}`;
    const worse = [...(bomb.onHit ?? [])];
    const burn = (n) => (bomb.persistent ? [{ type: "persistent", formula: n === 2 ? `${bomb.persistent}+${bomb.persistent}` : bomb.persistent, damageType: bomb.type }] : []);
    return {
        id: `mega-${id}`, name: `Mega Bomb (${bomb.name})`, feature: "mega-bomb", group: "mega", kind: "save", cost: 2, dc: "class", save: "reflex", basic: true, range: 60,
        damage: [{ formula: flat, type: bomb.type }], area: { type: "burst", size: 30 }, affects: "all", needsVoid: !!bomb.needsVoid,
        traits: ["additive", "alchemical", "manipulate"], resource: { slot: "vial" },
        effects: { failure: [...worse, ...burn(1)], criticalFailure: [...worse, ...burn(2)] },
    };
}

/** Double Brew without Quick Bomber: Quick Alchemy makes two quick vials, both thrown (three actions). */
export function doubleBrewVolley(cfg, vials) {
    const thrown = (actor) => ({ ...(vials.find((v) => actor.spec.actions.includes(v)) ?? vials[0]), cost: 1 });
    return {
        id: "double-brew-volley", name: "Double Brew (two quick vials)", feature: "double-brew", kind: "custom", cost: 3, traits: ["manipulate"],
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= cfg.range * 3).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => {
            const one = thrown(actor);
            return [0, 1].reduce((s, n) => {
                const at = { ...state, attacksMade: state.attacksMade + n };
                return s + bombWorth(fight, actor, cfg, one, cand.targets[0], scoreOf(fight, actor, { action: one, targets: cand.targets }, at), at.attacksMade);
            }, 0);
        },
        run: (fight, actor, choice) => {
            const one = thrown(actor);
            for (let i = 0; i < 2; i++) {
                const t = isUp(choice.targets[0]) ? choice.targets[0] : foesOf(fight, actor).sort((a, b) => distance(actor, a) - distance(actor, b))[0];
                if (t) strike(fight, actor, { action: one, targets: [t] });
            }
        },
    };
}

/** The splash a bomb deals and how far it may reach, for this Build. */
export function splashOf(cfg, action) {
    let amount = action.splash;
    if (cfg.field === "bomber" && cfg.level >= 5) amount = Math.max(1, cfg.int);                     // field-discovery-bomber.json
    if (cfg.feats.has("expanded-splash")) amount += cfg.int;                                          // expanded-splash.json (status)
    let radius = cfg.feats.has("expanded-splash") ? 10 : 5;
    if (cfg.field === "bomber" && cfg.level >= 13) radius = cfg.feats.has("expanded-splash") ? 15 : 10; // greater-field-discovery-bomber.json
    return { amount, radius };
}

/**
 * Who else the splash of a bomb that hits `target` catches: everyone within its radius, allies too. Directional Bombs may
 * turn it into a cone from the target (15 feet, 20 with a wider splash), and a bomber may keep it on the target alone —
 * whichever leaves the most foes caught against allies.
 */
export function splashTargets(fight, owner, cfg, target, splash) {
    const near = fight.combatants.filter((c) => c !== target && isUp(c) && distance(c, target) <= Math.max(20, splash.radius));
    const net = (list) => list.reduce((s, c) => s + (c.side === owner.side ? -1.5 : 1), 0);
    let best = near.filter((c) => distance(c, target) <= splash.radius);
    if (cfg.feats.has("directional-bombs")) {
        const size = splash.radius > 5 ? 20 : 15;
        for (const aim of near) {
            const cone = near.filter((c) => inArea({ type: "cone", from: target, toward: centreOf(aim), size }, c));
            if (net(cone) > net(best)) best = cone;
        }
    }
    return cfg.field === "bomber" && net(best) < 0 ? [] : best;
}

/** What a splash of `amount` does to `target` by itself: its defences against the type, and a weakness to splash. */
export function splashAlone(target, type, amount) {
    const { total } = applyIWR(new Map([[type, amount]]), target.spec.iwr);
    return total > 0 ? total + (target.spec.iwr?.weaknesses?.["splash-damage"] ?? 0) : 0;
}

/** The same added to a bomb's own damage on a hit: resistance and weakness to the type were met by that damage. */
export function splashWithHit(target, type, amount) {
    if ((target.spec.iwr?.immunities ?? []).includes(type)) return 0;
    return amount + (target.spec.iwr?.weaknesses?.["splash-damage"] ?? 0);
}

/** Advanced Vials (Bomber, 11th): a vial that counts as cold iron, adamantine or dawnsilver (silver). */
export function materialWorth(cfg, action, target) {
    if (cfg.field !== "bomber" || cfg.level < 11 || !action.vial) return 0;
    const weak = target.spec.iwr?.weaknesses ?? {};
    return Math.max(0, weak["cold-iron"] ?? 0, weak.adamantine ?? 0, weak.silver ?? 0);
}

/** Whether a bomb's save has no hold on `target`: immune to poison (unless a toxicologist made it) or to smells. */
export function shrugsOff(cfg, action, target) {
    const immune = target.spec.iwr?.immunities ?? [];
    return (action.rider.traits ?? []).some((t) => immune.includes(t) && !(t === "poison" && cfg.field === "toxicologist"));
}

/** What a rider's save is expected to be worth against `target`. */
function riderWorth(fight, actor, target, rider) {
    const { p } = saveEV(fight, actor, rider, target);
    const at = [rider.effects.criticalFailure, rider.effects.failure, rider.effects.success, rider.effects.criticalSuccess];
    return p.reduce((s, pd, d) => s + pd * (at[d] ?? []).reduce((v, e) => v + conditionValue(fight, actor, target, e), 0), 0);
}

/** The additives this Build may put on a bomb, as `{ slug, rider? }`, for this target. */
function additivesOf(cfg, target) {
    const out = [];
    const rider = (slug, effects) => ({ slug, rider: { id: slug, feature: slug, kind: "save", dc: "class", save: "fortitude", basic: false, area: { type: "single" }, effects } });
    if (cfg.feats.has("debilitating-bomb")) {
        const turns = { turns: 1, phase: "start" };
        const effects = [{ type: "condition", slug: "off-guard", duration: turns }, { type: "condition", slug: "dazzled", duration: turns }];
        if (cfg.feats.has("greater-debilitating-bomb")) effects.push({ type: "condition", slug: "clumsy", value: 1, duration: turns });
        const v = cfg.feats.has("true-debilitating-bomb") ? 2 : cfg.feats.has("greater-debilitating-bomb") ? 1 : 0;
        if (v) effects.push({ type: "condition", slug: "enfeebled", value: v, duration: turns }, { type: "condition", slug: "stupefied", value: v, duration: turns });
        for (const e of effects) if (!has(target, e.slug)) out.push(rider("debilitating-bomb", { criticalFailure: [e], failure: [e], ...(cfg.feats.has("perfect-debilitation") ? { success: [e] } : {}) }));
    }
    if (cfg.feats.has("sour-bomb")) {
        out.push(rider("sour-bomb", { failure: [{ type: "condition", slug: "sickened", value: 1 }],
            criticalFailure: [{ type: "condition", slug: "sickened", value: 2 }, { type: "condition", slug: "fleeing", duration: { turns: 1, phase: "end", of: "target" } }] }));
    }
    for (const slug of ["sticky-bomb", "smoke-bomb", "exploitive-bomb", "unstable-concoction"]) if (cfg.feats.has(slug)) out.push({ slug });
    return out;
}

/** What an additive adds to a bomb that hits `target`. */
function additiveWorth(fight, actor, cfg, action, target, additive) {
    if (additive.rider) return riderWorth(fight, actor, target, additive.rider);
    const persistent = instancesOf(action.damage).find((i) => i.persistent)?.formula;
    if (additive.slug === "sticky-bomb") {
        // sticky-bomb.json: persistent damage equal to the bomb's listed splash, added to what it already deals.
        return persistentWorth(target, action.type, persistent ? `${persistent}+${action.splash}` : String(action.splash)) - (persistent ? persistentWorth(target, action.type, persistent) : 0);
    }
    if (additive.slug === "exploitive-bomb") return Math.min(target.spec.iwr?.resistances?.[action.type] ?? target.spec.iwr?.resistances?.all ?? 0, cfg.level);
    if (additive.slug === "unstable-concoction") {
        // unstable-concoction.json: the bomb's dice a step larger; DC 10 flat or acid equal to its level to the thrower.
        return averageOf(stepUp(action.dice)) - averageOf(action.dice) - 0.45 * action.itemLevel;
    }
    if (additive.slug === "smoke-bomb") {
        const foes = foesOf(fight, actor);
        const inside = foes.filter((f) => distance(f, target) <= 10 && !effectOf(f, "smoke-bomb"));
        const blind = 0.2 * 2 * inside.reduce((s, f) => s + threatPerAction(fight, f), 0);
        const cost = 0.2 * 2 * (inside.length / Math.max(1, foes.length)) * alliesOf(fight, actor, cfg.feats.has("uncanny-bombs") ? false : true).filter(isUp).reduce((s, a) => s + threatPerAction(fight, a), 0);
        return blind - cost;
    }
    return 0;
}

export function bestAdditive(fight, actor, cfg, action, target) {
    if (!action.additive || stateOf(actor).additiveRound === fight.round) return null;
    let best = null;
    for (const additive of additivesOf(cfg, target)) {
        const worth = additiveWorth(fight, actor, cfg, action, target, additive);
        if (worth > 0 && (!best || worth > best.worth)) best = { ...additive, worth };
    }
    return best;
}

/** A bomb's whole worth against `target`: `base` (its Strike, riders and all) plus splash, persistent damage, save and additive. */
export function bombWorth(fight, actor, cfg, action, target, base, attacksMade) {
    if (action.needsVoid && !(target.spec.iwr?.immunities ?? []).includes("void")) return 0;
    const { p } = strikeOutlook(fight, actor, action, target, { attacksMade });
    const hit = p[SUCCESS] + p[CRITICAL_SUCCESS];
    const s = splashOf(cfg, action);
    let onHit = splashWithHit(target, action.type, s.amount) + materialWorth(cfg, action, target);
    for (const o of splashTargets(fight, actor, cfg, target, s)) onHit += (o.side === actor.side ? -1.5 : 1) * Math.min(o.hp, splashAlone(o, action.type, s.amount));
    const persistent = instancesOf(action.damage).find((i) => i.persistent);
    if (persistent) onHit += persistentWorth(target, persistent.type, persistent.formula);
    if (action.rider && !shrugsOff(cfg, action, target)) onHit += riderWorth(fight, actor, target, action.rider);
    onHit += bestAdditive(fight, actor, cfg, action, target)?.worth ?? 0;
    return base + p[FAILURE] * Math.min(target.hp, splashAlone(target, action.type, s.amount)) + hit * onHit;
}

/**
 * The bombs that suit this fight: of each group (quick vials, daily bombs, Quick Alchemy, Mega Bomb), the one worth the
 * most over the foes, and a second if some foe calls for another. The rest stay in the pouch, so the policy weighs a
 * handful of throws and not every bomb against every foe.
 */
export function packFor(fight, owner, cfg) {
    const all = stateOf(owner).spec.actions;
    const foes = foesOf(fight, owner);
    const keep = new Set();
    const groups = new Map();
    for (const a of all) if (a.group) groups.set(a.group, [...(groups.get(a.group) ?? []), a]);
    for (const [group, list] of groups) {
        const usable = list.map((a) => ({
            a,
            worth: foes.map((f) => {
                if (a.needsVoid && !(f.spec.iwr?.immunities ?? []).includes("void")) return 0;
                const base = scoreOf(fight, owner, { action: a, targets: [f] }, { attacksMade: 0, actionsLeft: 3 });
                return a.bomb ? bombWorth(fight, owner, cfg, a, f, base, 0) : base;
            }),
        }));
        const total = (picks) => foes.reduce((s, _, i) => s + Math.max(0, ...picks.map((x) => x.worth[i])), 0);
        const first = usable.reduce((b, x) => (total([x]) > total([b]) ? x : b));
        keep.add(first.a);
        if (group === "mega") continue;
        const second = usable.reduce((b, x) => (total([first, x]) > total([first, b]) ? x : b), first);
        if (total([first, second]) > 1.05 * total([first])) keep.add(second.a);
    }
    return { ...stateOf(owner).spec, actions: all.filter((a) => !a.group || keep.has(a)) };
}
