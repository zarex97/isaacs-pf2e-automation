/** The toxicologist's injury poisons: on its crossbow, on its allies' blades, and into whoever they hit. */
import { dealDamage } from "../../engine/actions.mjs";
import { afflictionValue, expose } from "../../engine/affliction.mjs";
import { strikeOutlook } from "../../engine/ev.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp } from "../../engine/state.mjs";
import { has } from "../../rules/conditions.mjs";
import { applyIWR, instancesOf } from "../../rules/damage.mjs";
import { averageOf, rollFormula } from "../../rules/dice.mjs";
import { CRITICAL_FAILURE, CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../../rules/degree.mjs";
import { weaponStrike } from "../../chassis.mjs";
import { merge, vialTier } from "./items.mjs";
import { conditionValue, keepLargest, persistentWorth, stateOf } from "./shared.mjs";

/** toxicologist.json, Field Benefit: acid instead of poison for a creature immune to poison, or hurt more by acid. */
export function toxicType(target, type) {
    if (type !== "poison") return type;
    const taken = (t) => applyIWR(new Map([[t, 20]]), target.spec.iwr).total;
    return taken("acid") > taken("poison") ? "acid" : "poison";
}

/** A weapon an injury poison goes on: a melee weapon that cuts or pierces. */
const isBlade = (a) => a.kind === "strike" && !isRanged(a) && !(a.traits ?? []).includes("unarmed")
    && instancesOf(a.damage, a.type).some((i) => ["piercing", "slashing"].includes(i.type));

/** What a poison is worth once it is in `target`. `own` adds the riders of the alchemist's own blow. */
function doseWorth(fight, owner, cfg, target, poison, own = false) {
    const key = `dose:${poison.slug}:${target.id}:${own}`;
    const memo = (fight.memo ??= new Map());
    if (memo.has(key)) return memo.get(key);
    const held = target.afflictions?.some((h) => h.affliction.slug === poison.slug);
    const v = afflictionValue(fight, owner, target, poison, {
        conditionWorth: (x) => conditionValue(fight, owner, target, { type: "condition", slug: x.slug, value: x.value ?? 1, duration: { turns: 1 } }),
        dcBonus: own && cfg.feats.has("pinpoint-poisoner") && has(target, "off-guard") ? 2 : 0,
        successDamage: own && cfg.feats.has("pernicious-poison") ? poison.level : 0,
    });
    const worth = held ? 0.4 * v : v;
    memo.set(key, worth);
    return worth;
}

/** The poison worth the most over `foes`, of those in `list`. */
function bestPoison(fight, owner, cfg, foes, { list = cfg.poisons, own = false } = {}) {
    let best = null;
    for (const poison of list) {
        const worth = foes.reduce((s, f) => s + doseWorth(fight, owner, cfg, f, poison, own), 0) / Math.max(1, foes.length);
        if (!best || worth > best.worth) best = { poison, worth };
    }
    return best;
}

/**
 * Before a fight: the day's poisons go on the blades of the allies who fight in melee and on the alchemist's loaded bolt,
 * an even share of what is left for each fight. Double Poison (14th) puts two on a blade when there are enough.
 */
export function poisonBlades(fight, owner, cfg) {
    const m = stateOf(owner);
    const foes = foesOf(fight, owner);
    if (!foes.length || !cfg.poisons.length) return;
    let share = Math.ceil((owner.slots.aa ?? 0) / Math.max(1, fight.fightsLeft));
    const take = () => {
        if (share < 1 || (owner.slots.aa ?? 0) < 1) return false;
        share -= 1;
        owner.slots.aa -= 1;
        return true;
    };
    const single = bestPoison(fight, owner, cfg, foes);
    if (!single?.worth) return;
    const bearers = alliesOf(fight, owner, false).filter((a) => isUp(a) && !a.spec.companionOf && a.spec.actions.some(isBlade) && !m.coats.has(a.id));
    for (const a of bearers) if (take()) m.coats.set(a.id, single.poison);
    if (!m.own && take()) m.own = { poison: single.poison };
    if (!cfg.feats.has("double-poison") || cfg.level < 14) return;
    const low = cfg.poisons.filter((x) => x.level <= cfg.level - 2);
    const pairs = low.flatMap((a, i) => low.slice(i + 1).map((b) => merge(a, b)));
    const double = bestPoison(fight, owner, cfg, foes, { list: pairs });
    if (!double || double.worth <= single.worth) return;
    for (const a of bearers) if (m.coats.get(a.id) === single.poison && take()) m.coats.set(a.id, double.poison);
}

/** The toxicologist's crossbow (or blowgun): a shot and its reload, two actions. */
export function toxicShot(c, cfg) {
    const blowgun = cfg.feats.has("blowgun-poisoner");
    const shot = weaponStrike(c, { id: "toxic-shot", name: blowgun ? "Blowgun" : "Crossbow", die: "d8", type: "piercing", attribute: "dex", range: blowgun ? 20 : 120 });
    return { ...shot, feature: "toxic-shot", cost: 2, ...(blowgun ? { damage: String(1 + cfg.specDamage), traits: ["agile"] } : {}), toxic: true, blowgun };
}

/** What a quick vial on the weapon adds to a hit: its initial damage, and from 11th persistent damage equal to its splash. */
function vialWorth(cfg, target) {
    const type = toxicType(target, "poison");
    const tier = vialTier(cfg.level);
    return applyIWR(new Map([[type, averageOf(`${tier}d6`)]]), target.spec.iwr).total + (cfg.level >= 11 ? persistentWorth(target, type, String(tier)) : 0);
}

/** What the poison already on the alchemist's weapon adds to a hit on `target`. */
export function coatWorth(fight, owner, cfg, target) {
    const coat = stateOf(owner).own;
    if (!coat) return 0;
    return coat.vial ? vialWorth(cfg, target) : doseWorth(fight, owner, cfg, target, coat.poison, true);
}

/** One action each: a quick vial, a poison brewed from a vial, or one of the day's poisons, on the loaded weapon. */
export function coatings(cfg, shot) {
    const coat = (id, name, resource, worthOf, own) => ({
        id, name, feature: "toxicologist", kind: "custom", cost: 1, ...(resource ? { resource: { slot: resource } } : {}), traits: ["alchemical", "manipulate", "poison"],
        candidates: (fight, actor, state) => (state.actionsLeft >= 3 && !stateOf(actor).own ? foesOf(fight, actor).filter((f) => distance(actor, f) <= shot.range * 3).map((f) => ({ targets: [f] })) : []),
        score: (fight, actor, cand, state) => {
            const { p } = strikeOutlook(fight, actor, shot, cand.targets[0], { attacksMade: state.attacksMade });
            return (p[SUCCESS] + p[CRITICAL_SUCCESS]) * worthOf(fight, actor, cand.targets[0]);
        },
        run: (fight, actor, choice) => {
            stateOf(actor).own = own(fight, actor, choice.targets[0]);
        },
    });
    const pick = (fight, actor, t) => bestPoison(fight, actor, cfg, [t], { own: true });
    const worth = (fight, actor, t) => pick(fight, actor, t)?.worth ?? 0;
    return [
        coat("coat-quick-vial", "Quick vial on the weapon", null, (fight, actor, t) => vialWorth(cfg, t), () => ({ vial: true })),
        coat("coat-brewed-poison", "Poison on the weapon (Quick Alchemy)", "vial", worth, (fight, actor, t) => ({ poison: pick(fight, actor, t).poison, brewed: true })),
        coat("coat-poison", "Poison on the weapon (advanced alchemy)", "aa", worth, (fight, actor, t) => ({ poison: pick(fight, actor, t).poison })),
    ];
}

/** What is left on the alchemist's weapon as a turn starts or ends: a vial goes inert, a brew loses its potency. */
export function fadeCoat(fight, owner, phase) {
    const m = stateOf(owner);
    if (!m.own) return;
    if (phase === "end" && (m.own.vial || m.own.until <= fight.round)) m.own = null;
    else if (phase === "start" && m.own.brewed && !m.own.until) m.own = null;
}

/** A poisoned weapon's blow: spent on a hit, or on a critical miss. */
export function deliver(fight, owner, cfg, striker, target, action, degree) {
    const m = stateOf(owner);
    const own = striker === owner;
    if (own ? !action.toxic : !isBlade(action)) return;
    const coat = own ? m.own : m.coats.has(striker.id) ? { poison: m.coats.get(striker.id) } : null;
    if (!coat) return;
    const spend = () => {
        if (own) m.own = null;
        else m.coats.delete(striker.id);
    };
    const sticky = own && cfg.feats.has("sticky-poison") && coat.poison;
    if (degree === CRITICAL_FAILURE) {
        if (!(sticky && fight.rng.die(20) >= 5)) spend();
        return;
    }
    if (degree < SUCCESS) return;
    // sticky-poison.json: after a hit, a DC 17 flat check keeps it on the weapon until the end of the next turn.
    if (sticky && fight.rng.die(20) >= 17) m.own = { ...coat, until: fight.round + 1 };
    else spend();
    if (!isUp(target)) return;
    if (coat.vial) {
        const tier = vialTier(cfg.level);
        const type = toxicType(target, "poison");
        const amount = rollFormula(`${tier}d6`, fight.rng) * (degree === CRITICAL_SUCCESS ? 2 : 1);
        dealDamage(fight, { actor: owner, target, byType: new Map([[type, amount]]), feature: "versatile-vials" });
        // advanced-vials-toxicologist.json: persistent damage equal to the vial's splash.
        if (cfg.level >= 11 && isUp(target)) {
            target.persistent.push({ formula: String(tier), type, source: owner.id, feature: "advanced-vials-toxicologist" });
            keepLargest(target);
        }
        return;
    }
    const { poison } = coat;
    const off = own && cfg.feats.has("pinpoint-poisoner") && has(target, "off-guard");
    const result = expose(fight, owner, target, poison, { clock: striker, dcBonus: off ? 2 : 0, worse: own && action.blowgun && degree === CRITICAL_SUCCESS ? 1 : 0 });
    if (result == null) return;
    // pernicious-poison.json: an additive, so only on a poison made with Quick Alchemy.
    if (result === SUCCESS && coat.brewed && cfg.feats.has("pernicious-poison")) {
        dealDamage(fight, { actor: owner, target, byType: new Map([[toxicType(target, "poison"), poison.level]]), feature: "pernicious-poison" });
    }
    // greater-field-discovery-toxicologist.json: a failed first save sprays the poison onto one creature beside it.
    if (result <= FAILURE && cfg.level >= 13) {
        const beside = foesOf(fight, owner).filter((f) => f !== target && distance(f, target) <= 5);
        const next = beside.sort((a, b) => doseWorth(fight, owner, cfg, b, poison) - doseWorth(fight, owner, cfg, a, poison))[0];
        if (next) expose(fight, owner, next, { ...poison, feature: "greater-field-discovery-toxicologist" }, { clock: striker });
    }
}
