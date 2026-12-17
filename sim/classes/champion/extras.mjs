/**
 * The Champion's feats beside the first ones written: each read from `packs/pf2e/feats/class/champion/**`, `class-features/*.json` and the
 * devotion spells (`spells/focus/*.json`).
 *
 *   liberate(K, cfg, fight, owner, enemy, ally)   Liberating Step's Escape and Step, relentless and exalted
 *   extraActions(K, cfg, c)                       devotion spells, oaths and mercies
 *   extraPlugin(K, cfg)                           its reactions and auras
 *
 * `K`: { cstate, inAura, layOnHands }.
 */
import { addCondition, addEffect, has, removeCondition } from "../../rules/conditions.mjs";
import { counteracts } from "../../rules/counteract.mjs";
import { rollFormula } from "../../rules/dice.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../../rules/degree.mjs";
import { DOMAINS as ROLL } from "../../rules/modifiers.mjs";
import { dealDamage, stride } from "../../engine/actions.mjs";
import { endAffliction } from "../../engine/affliction.mjs";
import { retreat } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, hasTrait, isRanged, isUp } from "../../engine/state.mjs";
import { pressureOn, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { companionOf } from "../../engine/companions.mjs";
import { domain } from "../domains.mjs";
import { rollCheck } from "../paizo.mjs";
import { foeDC } from "../removal.mjs";

const HOLDS = ["grabbed", "restrained", "immobilized", "paralyzed"];
const single = (list) => list.map((t) => ({ targets: [t] }));
const friends = (fight, owner) => alliesOf(fight, owner, false).filter((a) => isUp(a) && !a.spec.companionOf);
const raised = (c) => c.effects.some((e) => e.shieldRaised);
const react = (owner) => {
    if (owner.reactionUsed || !isUp(owner)) return false;
    owner.reactionUsed = true;
    return true;
};

/** Try to break what holds `ally`: an Escape with its best of Athletics, Acrobatics or its attack. */
function breakFree(fight, ally) {
    const slug = HOLDS.find((s) => has(ally, s) && ally.conditions.get(s).source);
    if (!slug) return;
    const by = fight.byId.get(ally.conditions.get(slug).source);
    const strike = ally.spec.actions.find((a) => a.kind === "strike");
    const base = Math.max(strike?.attack ?? 0, ally.spec.skills?.athletics ?? 0, ally.spec.skills?.acrobatics ?? 0);
    const r = rollCheck(fight, ally, { base, domains: ROLL.skill("athletics"), dcBase: foeDC(by) });
    if (r.degree >= SUCCESS) for (const s of HOLDS) if (ally.conditions.get(s)?.source === by?.id) removeCondition(ally, s);
}

/** liberating-step.json: the ally may Escape, and Step; liberation.json: persistent spirit damage to whoever held it (9th), and everyone in the aura may Step (11th). */
export function liberate(K, cfg, fight, owner, enemy, ally) {
    const held = HOLDS.some((s) => ally.conditions.get(s)?.source === enemy.id);
    if (held && cfg.level >= 9 && isUp(enemy)) enemy.persistent.push({ formula: String(Math.max(1, cfg.cha)), type: "spirit", source: owner.id, feature: "liberation-relentless" });
    breakFree(fight, ally);
    if (cfg.greatness) for (const a of friends(fight, owner)) if (a !== ally && K.inAura(owner, a)) breakFree(fight, a);
    // Who fights from the back Steps out of reach; who fights in front stays.
    const step = (a) => { if (isUp(a) && a.spec.formation === "back" && distance(a, enemy) <= 5 && !HOLDS.some((s) => has(a, s))) retreat(fight, a, enemy, 5); };
    step(ally);
    if (cfg.level >= 11) for (const a of friends(fight, owner)) if (a !== ally && K.inAura(owner, a)) step(a);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Its turn                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

/** deitys-domain.json (1st) and advanced-deitys-domain.json (8th): the domain Slot 5 names. */
export function domainOf(cfg, c, picks) {
    if (!cfg.has("deitys-domain")) return { actions: [], plugins: [], spells: 0 };
    const advanced = cfg.has("advanced-deitys-domain");
    return { ...domain(picks[5] ?? "fire", c, cfg.rank, { advanced, key: c.attr.cha }), spells: advanced ? 2 : 1 };
}

export function extraActions(K, cfg, c) {
    const { has: took, rank, level } = cfg;
    const st = (o) => K.cstate(o);
    const out = [];
    if (took("security")) {
        // shields-of-the-spirit.json, a Focus Point: Raise a Shield, and to the next turn each ally in the aura has +1 status to AC and hurts whoever attacks it.
        const bite = `${1 + Math.floor((rank - 1) / 2)}d4`;
        const shield = (fight, owner, a, turns) => addEffect(a, { slug: turns > 1 ? "companion-shield" : "spirit-shield", feature: "shields-of-the-spirit", bite, modifiers: [{ domains: ["ac"], value: 1, type: "status" }], expiry: { of: owner.id, phase: "start", turns } }, owner.id);
        const raise = (owner) => addEffect(owner, { slug: "raise-shield", shieldRaised: true, modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
        const near = (fight, owner) => friends(fight, owner).filter((a) => K.inAura(owner, a));
        const worth = (fight, a) => 0.07 * pressureOn(fight, a);
        out.push({
            id: "shields-of-the-spirit", name: "Shields of the Spirit", kind: "custom", cost: 1, traits: ["champion", "concentrate", "focus", "spirit"], resource: { focus: 1 }, feature: "shields-of-the-spirit", raises: true,
            candidates: (fight, owner) => (near(fight, owner).length && !near(fight, owner).some((a) => a.effects.some((e) => e.slug === "spirit-shield")) ? [{ targets: near(fight, owner) }] : []),
            score: (fight, owner, cand) => cand.targets.reduce((s, a) => s + worth(fight, a) + 0.5, 0) + (raised(owner) ? 0 : 0.1 * pressureOn(fight, owner)),
            run: (fight, owner, choice) => { raise(owner); for (const a of choice.targets) shield(fight, owner, a, 1); },
        }, {
            // security.json (4th): 2 actions: one ally keeps its shield a minute, wherever it goes.
            id: "shields-of-the-spirit-companion", name: "Shields of the Spirit (companion)", kind: "custom", cost: 2, traits: ["champion", "concentrate", "focus", "spirit"], resource: { focus: 1 }, feature: "security", raises: true,
            candidates: (fight, owner) => (friends(fight, owner).some((a) => a.effects.some((e) => e.slug === "companion-shield")) ? [] : single(near(fight, owner).sort((a, b) => pressureOn(fight, b) - pressureOn(fight, a)).slice(0, 2))),
            score: (fight, owner, cand) => near(fight, owner).reduce((s, a) => s + worth(fight, a) + 0.5, 0) + (2.5 + (took("greater-security") ? 3 : 0)) * worth(fight, cand.targets[0]) + (raised(owner) ? 0 : 0.1 * pressureOn(fight, owner)),
            run: (fight, owner, choice) => { raise(owner); for (const a of near(fight, owner)) shield(fight, owner, a, 1); shield(fight, owner, choice.targets[0], 10); },
        });
    }
    if (took("oath-of-the-avenger") && !cfg.unholy && !took("security")) {
        // oath-of-the-avenger.json (2nd): Lay on Hands as a harm to a creature seen harming an ally, as to the undead: 1d6 a rank, spirit, basic Fortitude, −2 status to AC for a round on a failure.
        const weak = [{ type: "effect", effect: { slug: "lay-on-hands-harm", modifiers: [{ domains: ["ac"], value: -2, type: "status" }], duration: { turns: 1, phase: "start" } } }];
        const palm = { id: "avenging-hands", name: "Lay on Hands (sworn foe)", feature: "oath-of-the-avenger", kind: "save", cost: 1, dc: "spell", save: "fortitude", basic: true, damage: `${rank}d6`, type: "spirit", area: { type: "single" }, range: 5, resource: { focus: 1 }, traits: ["manipulate", "spirit"], effects: { failure: weak, criticalFailure: weak } };
        out.push({ ...palm, needs: (owner, t) => !t || (st(owner).sworn?.has(t.id) && distance(owner, t) <= 5) });
    }
    if (took("enforce-oath")) {
        // enforce-oath.json (12th), 1 action, once an hour: +1 status to attacks on, and AC and saves against, one sworn foe; −1 with the rest.
        const sworn = (owner, f) => hasTrait(f, cfg.oathKind) || (took("oath-of-the-avenger") && st(owner).sworn?.has(f.id));
        out.push({
            id: "enforce-oath", name: "Enforce Oath", kind: "custom", cost: 1, traits: ["champion"], frequency: { per: "encounter", max: 1 }, feature: "enforce-oath",
            candidates: (fight, owner) => (st(owner).enforced ? [] : single(foesOf(fight, owner).filter((f) => isUp(f) && sworn(owner, f)))),
            score: (fight, owner, cand) => { const n = foesOf(fight, owner).filter(isUp).length; const t = cand.targets[0]; return (0.05 * pressureOn(fight, owner) * 2 + 0.1 * threatPerAction(fight, owner) * 3) * (n === 1 ? 1.5 : 1.5 - 0.5 * (n - 1)) * (distance(owner, t) <= 30 ? 1 : 0.5); },
            run: (fight, owner, choice) => { st(owner).enforced = choice.targets[0].id; },
        });
    }
    if (took("spectral-advance") && rank >= 5) {
        // spectral-advance.json (10th), a Focus Point: a Stride (two for 2 actions) to a space beside an enemy, answered by nothing, resisting all damage.
        for (const n of [1, 2]) {
            const far = (owner) => n * (owner.spec.speed ?? 25) + 5;
            out.push({
                id: `spectral-advance-${n}`, name: "Spectral Advance", kind: "custom", cost: n, traits: ["champion", "concentrate", "focus", "spirit"], resource: { focus: 1 }, feature: "spectral-advance",
                candidates: (fight, owner) => (HOLDS.some((s) => has(owner, s)) || foesOf(fight, owner).some((f) => isUp(f) && distance(owner, f) <= 5) ? [] : single(foesOf(fight, owner).filter((f) => isUp(f) && distance(owner, f) > (n === 2 ? far(owner) - 25 : 5) && distance(owner, f) <= far(owner)))),
                score: (fight, owner, cand, state) => (state.actionsLeft > n ? 0.9 * scoreOf(fight, owner, { action: cfg.strike, targets: cand.targets }, state) : 0.3 * threatPerAction(fight, owner)) - 0.5 * threatPerAction(fight, owner),
                run: (fight, owner, choice) => { for (let i = 0; i < n && distance(owner, choice.targets[0]) > 5; i++) stride(fight, owner, choice.targets[0], 5); },
            });
        }
    }
    if (took("faithful-stride") && took("faithful-steed")) {
        // faithful-stride.json (8th), 2 actions: the mount carries the champion up to twice its Speed.
        const steed = (fight, owner) => companionOf(fight, owner, "horse");
        out.push({
            id: "faithful-stride", name: "Faithful Stride", kind: "custom", cost: 2, traits: ["magical", "move"], feature: "faithful-stride",
            candidates: (fight, owner) => {
                const m = steed(fight, owner);
                if (!m || !isUp(m) || distance(owner, m) > 10 || HOLDS.some((s) => has(owner, s)) || foesOf(fight, owner).some((f) => isUp(f) && distance(owner, f) <= 5)) return [];
                return single(foesOf(fight, owner).filter((f) => isUp(f) && distance(owner, f) > 2 * (owner.spec.speed ?? 25) && distance(owner, f) <= 2 * (m.spec.speed ?? 40) + 5));
            },
            score: (fight, owner) => 1.8 * threatPerAction(fight, owner),
            run: (fight, owner, choice) => { const m = steed(fight, owner); const feet = 2 * (m.spec.speed ?? 40); stride(fight, owner, choice.targets[0], 5, feet); stride(fight, m, choice.targets[0], 5, feet); owner.memory.commandedRound = fight.round; },
        });
    }
    const mercy = took("mercy") && K.layOnHands;
    if (mercy && took("affliction-mercy")) {
        // affliction-mercy.json (12th): Mercy against an affliction.
        const ill = (a) => (a.afflictions ?? [])[0];
        const rankOf = (h) => Math.max(1, Math.ceil((h.source?.level ?? level) / 2));
        out.push({
            id: "lay-on-hands-recuperation", name: "Lay on Hands (mercy of recuperation)", kind: "custom", cost: 2, traits: ["healing", "manipulate", "vitality"], resource: { focus: 1 }, feature: "affliction-mercy",
            candidates: (fight, owner) => single(alliesOf(fight, owner).filter((a) => isUp(a) && ill(a) && distance(owner, a) <= 5)),
            score: (fight, owner, cand, state) => (cand.targets[0].hp < cand.targets[0].maxHp ? mercy.score(fight, owner, cand, state) : 0) + 0.5 * threatPerAction(fight, cand.targets[0]),
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                const h = ill(t);
                mercy.run(fight, owner, { targets: [t] });
                const r = rollCheck(fight, owner, { base: c.spellDC - 10, domains: ["check", "all"], dcBase: foeDC(h.source) });
                if (counteracts(r.degree, rank, rankOf(h))) endAffliction(t, h);
            },
        });
    }
    if (mercy && took("ultimate-mercy")) {
        // ultimate-mercy.json (18th): Mercy at a creature dead since the champion's last turn: alive with 1 Hit Point, wounded 1, and then the healing.
        out.push({
            id: "ultimate-mercy", name: "Ultimate Mercy", kind: "custom", cost: 2, traits: ["healing", "manipulate", "vitality"], resource: { focus: 1 }, feature: "ultimate-mercy",
            candidates: (fight, owner) => single(fight.combatants.filter((a) => a.dead && a.side === owner.side && !a.spec.companionOf && fight.round - (st(owner).fell?.get(a.id) ?? -9) <= 1 && distance(owner, a) <= 5)),
            score: (fight, owner, cand) => 6 * Math.max(1, threatPerAction(fight, owner)) + cand.targets[0].maxHp * 0.1,
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                t.dead = false;
                for (const s of ["dying", "unconscious"]) t.conditions.delete(s);
                t.conditions.set("wounded", { slug: "wounded", value: 1, source: null, expiry: null });
                t.hp = 1;
                fight.telemetry.add(t.seat, "deaths", -1);
                fight.telemetry.add(owner.seat, "revives", 1, "ultimate-mercy");
                mercy.run(fight, owner, { targets: [t] });
            },
        });
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  What it answers                                                                                  */
/* ------------------------------------------------------------------------------------------------ */

export function extraPlugin(K, cfg) {
    const { has: took, level } = cfg;
    const st = (o) => K.cstate(o);
    const drop = (c, ...slugs) => { c.effects = c.effects.filter((e) => !slugs.includes(e.slug)); };
    const ill = ["poison", "disease"];
    const shielded = (a) => a.effects.find((e) => e.bite);
    const despair = (owner, f) => f.side !== owner.side && took("aura-of-despair") && cfg.unholy && K.inAura(owner, f);
    /** What the auras give each ally (and take from each foe) near the champion. */
    const around = (fight, owner, a) => {
        drop(a, "divine-health", "swift-paragon", "aura-of-despair");
        if (!isUp(owner) || !isUp(a)) return;
        if (a.side === owner.side) {
            if (took("divine-health") && K.inAura(owner, a)) addEffect(a, { slug: "divine-health", feature: "divine-health", saveBonuses: ill.map((vs) => ({ value: a === owner ? 2 : 1, type: "status", vs })), modifiers: [] }, owner.id);
            if (took("swift-paragon") && cfg.swift && a !== owner && K.inAura(owner, a)) addEffect(a, { slug: "swift-paragon", feature: "swift-paragon", unanswered: ["move"], modifiers: [] }, owner.id);
        } else if (despair(owner, a)) addEffect(a, { slug: "aura-of-despair", feature: "aura-of-despair", saveBonuses: [{ value: -1, type: "circumstance", vs: "fear" }], modifiers: [] }, owner.id);
    };
    return {
        id: "champion-extras",
        on: {
            encounterStart: ({ fight, owner }) => {
                Object.assign(st(owner), { sworn: new Set(), enforced: null, fell: new Map(), swift: false });
                for (const a of fight.combatants) around(fight, owner, a);
            },
            turnStart: ({ fight, owner, actor }) => {
                around(fight, owner, actor);
                if (actor === owner) st(owner).swift = took("swift-paragon") && cfg.swift;
                st(owner).scared = actor.side !== owner.side && has(actor, "frightened");
            },
            effectApplied: ({ owner, target, effect }) => { if (effect.slug === "frightened" && target.side !== owner.side) st(owner).scared = true; },
            turnEnd: ({ owner, actor }) => {
                // aura-of-despair.json (4th): a foe that ends its turn in the aura stays frightened 1.
                if (actor.side !== owner.side && isUp(actor) && st(owner).scared && despair(owner, actor) && !has(actor, "frightened")) addCondition(actor, { slug: "frightened", value: 1, source: owner.id, feature: "aura-of-despair" });
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const s = st(owner);
                const t = choice?.targets?.[0];
                const foe = s.enforced && fight.byId.get(s.enforced);
                if (foe && !isUp(foe)) s.enforced = null;
                if (actor === owner) {
                    if (s.enforced && t && t.side !== owner.side) addEffect(owner, { slug: "enforce-oath", feature: "enforce-oath", modifiers: [{ domains: ["attack"], value: t.id === s.enforced ? 1 : -1, type: "status" }] }, owner.id);
                    return;
                }
                if (actor.side === owner.side) return;
                if (s.enforced && (choice?.targets ?? []).includes(owner)) addEffect(owner, { slug: "enforce-oath", feature: "enforce-oath", modifiers: [{ domains: ["ac", "saving-throw"], value: actor.id === s.enforced ? 1 : -1, type: "status" }] }, owner.id);
                // greater-security.json (8th): the companion shield lends the champion's own bonus while it is raised.
                if (took("greater-security") && t?.side === owner.side && raised(owner) && t.effects.some((e) => e.slug === "companion-shield")) addEffect(t, { slug: "greater-security", feature: "greater-security", modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }] }, owner.id);
            },
            actionEnd: ({ fight, owner, actor, action }) => {
                for (const a of fight.combatants) drop(a, "enforce-oath", "greater-security");
                st(owner).guard = null;
                // Fear that came during its own turn counts too.
                if (actor.side !== owner.side && has(actor, "frightened")) st(owner).scared = true;
                // swift-paragon.json (20th): quickened, for a Step or a Stride.
                if (actor === owner && st(owner).swift && ["stride", "step"].includes(action.kind)) { st(owner).swift = false; owner.actionsLeft += 1; }
            },
            strike: ({ fight, owner, actor, target }) => {
                // shields-of-the-spirit.json: an attack on a shielded ally hurts the attacker, even if it misses.
                const e = target && actor.side !== owner.side && shielded(target);
                if (e && e.source === owner.id && isUp(actor) && (e.slug === "companion-shield" || (K.inAura(owner, target) && raised(owner)))) dealDamage(fight, { actor: owner, target: actor, byType: new Map([["spirit", rollFormula(e.bite, fight.rng)]]), feature: "shields-of-the-spirit" });
            },
            rollRolled: ({ owner, roller, rolled, kind, traits, degreeAt }) => {
                // divine-health.json (2nd): a success against a poison or disease is a critical success.
                if (!took("divine-health") || roller !== owner || kind !== "save" || !traits?.some((x) => ill.includes(x)) || degreeAt(rolled.die) !== SUCCESS) return;
                while (rolled.die < 20 && degreeAt(rolled.die) < CRITICAL_SUCCESS) rolled.die += 1;
            },
            beforeDamage: ({ fight, owner, actor, target, hit, physical }) => {
                if (!actor || actor.side === owner.side || target.side !== owner.side || !isUp(owner)) return;
                // redemption.json, exalted (11th): the resistance reaches everyone else in the aura caught by the same blow, 2 lower; whole with Exalted Greatness.
                const guard = st(owner).guard;
                if (guard && guard.action === actor.acting && target !== guard.ally && K.inAura(owner, target)) {
                    const less = Math.min(hit.amount, level + (cfg.greatness ? 2 : 0));
                    hit.amount -= less;
                    fight.telemetry.add(owner.seat, "mitigated", less, "redemption-exalted");
                }
                // Greater Security: the champion's shield Blocks for the companion shield's ally.
                if (took("greater-security") && target !== owner && physical && raised(owner) && target.effects.some((e) => e.slug === "companion-shield") && hit.amount > 5 && react(owner)) {
                    const less = Math.min(hit.amount, cfg.hardness);
                    hit.amount -= less;
                    fight.telemetry.add(owner.seat, "mitigated", less, "greater-security");
                }
                // champions-sacrifice.json (12th), a reaction and a Focus Point: a Strike that would fell an ally within 30 feet falls on the champion instead, past all that would soften it.
                if (took("champions-sacrifice") && !cfg.unholy && target !== owner && !target.spec.companionOf && actor.acting?.kind === "strike" && owner.focus > 0 && distance(owner, target) <= 30 && hit.amount >= target.hp + target.temp && owner.hp + owner.temp > hit.amount && react(owner)) {
                    owner.focus -= 1;
                    const amount = hit.amount;
                    hit.amount = 0;
                    fight.telemetry.add(owner.seat, "mitigated", amount, "champions-sacrifice");
                    dealDamage(fight, { actor, target: owner, byType: new Map([["untyped", amount]]), feature: "champions-sacrifice" });
                }
            },
            damage: ({ owner, actor, target }) => { if (actor && actor.side !== owner.side && target !== owner && target.side === owner.side) st(owner).sworn?.add(actor.id); },
            died: ({ fight, owner, target }) => { if (target?.side === owner.side) st(owner).fell?.set(target.id, fight.round); },
            rest: ({ owner }) => { if (took("devoted-focus") && !owner.dead) owner.focus = owner.focusMax; },
        },
    };
}

/** shield-of-grace.json (16th): what a Shield Block for an ally leaves is halved with the champion, when the ally is the worse for it. */
export function splitGrace(fight, owner, actor, ally, hit) {
    if (hit.amount < 2 || ally.hp / ally.maxHp > owner.hp / owner.maxHp) return;
    const half = Math.floor(hit.amount / 2);
    hit.amount -= half;
    fight.telemetry.add(owner.seat, "mitigated", half, "shield-of-grace");
    dealDamage(fight, { actor, target: owner, byType: new Map([["untyped", half]]), feature: "shield-of-grace" });
}
