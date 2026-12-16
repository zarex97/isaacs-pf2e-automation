/**
 * The psi cantrips the engine's own spell machinery cannot cast from their data: those that help allies, move creatures,
 * answer an enemy, or Strike twice. Each with its amp, read from `spells/cantrip/*.json` and the conscious mind that
 * gives it (`class-features/the-*.json`).
 *
 *   handCantrips(mind, c, rank, level, psi)   their actions; `psi(a)` makes an amped copy
 *   cantripPlugin(cfg)                        what they answer between the psychic's turns
 *
 * What a cantrip leaves running is in `owner.memory.psi`.
 */
import { addEffect, has } from "../../rules/conditions.mjs";
import { rollFormula } from "../../rules/dice.mjs";
import { DOMAINS } from "../../rules/modifiers.mjs";
import { applyEffects, dealDamage, saveAction, strike, traitsOf } from "../../engine/actions.mjs";
import { strikeEV } from "../../engine/ev.mjs";
import { addObstacle, removeObstacles, retreat } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, reachOf } from "../../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { checkOddsOf, rollCheck } from "../paizo.mjs";
import { worthOf } from "../walls.mjs";

const TRAITS = ["cantrip", "concentrate", "psi", "psychic"];
const fresh = () => ({ shield: null, shieldGone: false, scan: null, screen: null, wheel: 0, spun: -1, turn: 0, tether: null, ire: [], shifted: null });
export const psiState = (owner) => (owner.memory.psi ??= fresh());
export const resetPsi = (owner) => { owner.memory.psi = fresh(); };

const custom = (id, name, rank, o) => ({ id, name, kind: "custom", cost: 1, rank, spell: true, cantrip: true, psi: true, feature: id, ...o, traits: [...TRAITS, ...(o.traits ?? [])] });
const friends = (fight, actor, range, self = true) => alliesOf(fight, actor, self).filter((a) => isUp(a) && !a.spec.companionOf && distance(actor, a) <= range);
const single = (list) => list.map((t) => ({ targets: [t] }));
const nearestFoe = (fight, c) => foesOf(fight, c).filter(isUp).sort((a, b) => distance(c, a) - distance(c, b))[0];

/**
 * What the attacks on `c` before the next turn are likely to be worth: each foe's about one and a half good attacks, shared
 * among those it can reach as it stands, or thinly over the party when it can reach nobody. `pressureOn` is every foe on
 * the one creature, several times what it takes.
 */
export function likelyOn(fight, c) {
    const party = alliesOf(fight, c).filter((a) => isUp(a));
    let total = 0;
    for (const f of foesOf(fight, c)) {
        if (!isUp(f)) continue;
        const r = reachOf(f);
        const near = party.filter((a) => distance(a, f) <= r);
        const share = near.includes(c) ? 1 / near.length : near.length ? 0 : 0.5 / party.length;
        total += 1.5 * share * threatPerAction(fight, f);
    }
    return total;
}

/** The Hardness of the shield cantrip: 5, and 5 more every two ranks. */
const hardness = (rank) => 5 * (1 + Math.floor((rank - 1) / 2));
/** What the first hit on a foe seen weak adds: 1 and the rank, or the amp's (1d4 + 1) every two ranks. */
const glimpse = (rank, amp) => (amp ? { n: 1 + Math.floor((rank - 1) / 2) } : { flat: 1 + rank });
const glimpseAverage = (g) => (g.flat ?? g.n * 3.5);

/** The best Strike an ally could make now, at no penalty: { action, target, ev }. */
export function bestStrike(fight, ally) {
    let best = null;
    for (const a of ally.spec.actions) {
        if (a.kind !== "strike" || a.spell) continue;
        for (const f of foesOf(fight, ally)) {
            if (!isUp(f) || distance(ally, f) > (isRanged(a) ? a.range ?? 30 : a.reach ?? 5)) continue;
            const ev = strikeEV(fight, ally, a, f, { attacksMade: 0 });
            if (!best || ev > best.ev) best = { action: a, target: f, ev };
        }
    }
    return best;
}

export function handCantrips(mind, c, rank, level, amped) {
    const out = [];
    const both = (base, amp) => out.push(base, amped(base, amp));
    if (mind === "the-tangible-dream") {
        // imaginary-weapon.json (surface), touch: 2d6 (+1d6 a rank) force, pushed 10 feet on a critical hit; amp: two targets, the penalty after both, 2d6 a rank.
        // Both are written by hand, not as the spec's own Strike: one with a 5-foot reach makes the engine take a caster at the back for a melee fighter (it closes, and its threat is read as that of the weapon).
        const weapon = { id: "imaginary-weapon", name: "Imaginary Weapon", kind: "strike", cost: 2, rank, reach: 5, attack: c.spellAttack, damage: [{ formula: `${1 + rank}d6`, type: "force" }], traits: [...TRAITS, "attack", "force", "manipulate"],
            spell: true, cantrip: true, psi: true, onCrit: [{ type: "push", feet: 10 }] };
        const swing = (amp) => (fight, actor) => ({ ...weapon, damage: [{ formula: `${amp ? 2 * rank : 1 + rank}d6${cfgBoost(fight, actor, rank)}`, type: "force" }], feature: "imaginary-weapon" });
        const lash = (amp, big = swing(amp)) => ({
            candidates: (fight, actor) => {
                const near = foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 5);
                return amp && near.length >= 2 ? [{ targets: near.sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a)).slice(0, 2) }] : single(near);
            },
            score: (fight, actor, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, actor, { action: big(fight, actor), targets: [t] }, state), 0),
            run: (fight, actor, choice) => {
                const made = actor.attacksMade;
                for (const t of choice.targets) if (isUp(t) && isUp(actor)) strike(fight, actor, { action: big(fight, actor), targets: [t] }, { attacksMade: made });
                actor.attacksMade = made + choice.targets.length;
            },
        });
        both(custom("imaginary-weapon", "Imaginary Weapon", rank, { cost: 2, traits: ["attack", "force", "manipulate"], ...lash(false) }), lash(true));
        // shield.json, 30 feet onto an ally: +1 circumstance to AC, and the psychic's own Shield Block with it, spells too. Amp: three layers, raised again by a Sustain.
        const raise = (fight, actor, t, layers) => {
            const m = psiState(actor);
            m.shield = { bearer: t.id, layers, from: m.shield?.from ?? fight.round, rank };
            addEffect(t, { slug: "psi-shield", feature: "shield", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
        };
        const worth = (fight, t, layers) => 0.05 * likelyOn(fight, t) + 0.25 * Math.min(hardness(rank), likelyOn(fight, t)) * (layers > 1 ? 1.5 : 1);
        const ward = (layers) => ({
            candidates: (fight, actor) => (psiState(actor).shieldGone || psiState(actor).shield ? [] : single(friends(fight, actor, 30))),
            score: (fight, actor, cand) => worth(fight, cand.targets[0], layers),
            run: (fight, actor, choice) => raise(fight, actor, choice.targets[0], layers),
        });
        both(custom("psi-shield", "Shield", rank, { traits: ["force"], feature: "shield", ...ward(1) }), ward(3));
        out.push(custom("psi-shield-sustain", "Sustain Shield", rank, {
            cantrip: false, spell: false, psi: false, feature: "shield",
            candidates: (fight, actor) => { const s = psiState(actor).shield; const t = s && fight.byId.get(s.bearer); return s && t && isUp(t) && s.layers > 0 && !t.effects.some((e) => e.slug === "psi-shield") ? [{ targets: [t] }] : []; },
            score: (fight, actor, cand) => worth(fight, cand.targets[0], 1),
            run: (fight, actor, choice) => raise(fight, actor, choice.targets[0], psiState(actor).shield.layers),
        }));
        // figment.json's amp: an illusion that flanks a foe with one melee attack.
        out.push(amped(custom("figment", "Figment", rank, { cost: 2, traits: ["illusion", "manipulate"],
            candidates: (fight, actor) => single(foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 60 && !has(f, "off-guard") && !has(f, "prone") && friends(fight, actor, 1000, false).some((a) => distance(a, f) <= 5))),
            score: (fight, actor, cand) => 0.5 * effectValue(fight, actor, cand.targets[0], { type: "condition", slug: "off-guard" }),
            run: (fight, actor, choice) => addEffect(choice.targets[0], { slug: "figment-flank", feature: "figment", modifiers: [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id),
        }), {}));
        if (level >= 6) {
            // astral-rain.json (deeper): 4d4 (+1d4 a rank above 3rd), basic Reflex, in one square; amp: a 5-foot burst, Sustained, moved 20 feet a round.
            const rain = { id: "astral-rain", name: "Astral Rain", kind: "save", cost: 2, rank, range: 60, dc: "spell", save: "reflex", basic: true, area: { type: "single" }, damage: [{ formula: `${1 + rank}d4`, type: "bludgeoning" }], traits: [...TRAITS, "force", "manipulate"], spell: true, cantrip: true, psi: true };
            both(rain, { area: { type: "burst", size: 5 }, sustain: { again: true } });
        }
        if (level >= 10) {
            // hologram-cage.json (deepest), 3 actions; amp: 20 feet of force wall on every side of a foe. Read as standing until the psychic's next turn: what is inside breaks a section in about that long.
            const ring = (fight, f) => {
                const squares = [];
                for (let i = -2; i <= 3; i++) for (let j = -2; j <= 3; j++) if (i === -2 || i === 3 || j === -2 || j === 3) squares.push({ x: f.position.x + 5 * i, y: f.position.y + 5 * j });
                return squares;
            };
            const free = (fight, squares) => !fight.combatants.some((x) => isUp(x) && squares.some((s) => Math.abs(s.x - x.position.x) < 5 && Math.abs(s.y - x.position.y) < 5));
            out.push(amped(custom("hologram-cage", "Hologram Cage", rank, { cost: 3, traits: ["illusion", "light", "manipulate"],
                // Somebody must be left outside it: the party cannot reach who is in.
                candidates: (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 60 && foesOf(fight, actor).some((o) => isUp(o) && distance(o, f) > 10)).map((f) => ({ targets: [f], squares: ring(fight, f) })).filter((x) => free(fight, x.squares) && !friends(fight, actor, 1000).some((a) => distance(a, x.targets[0]) <= 10)),
                score: (fight, actor, cand) => {
                    // `worthOf` prices a wall that stands, and leaves it standing: this one is taken away again.
                    const standing = fight.obstacles ?? [];
                    const cage = { id: "hologram-cage", owner: actor.id, kind: "wall", squares: cand.squares };
                    fight.obstacles = [...standing, cage];
                    const v = worthOf(fight, actor, cage);
                    fight.obstacles = standing;
                    return 0.5 * v;
                },
                run: (fight, actor, choice) => { removeObstacles(fight, actor.id, "hologram-cage"); addObstacle(fight, { id: "hologram-cage", owner: actor.id, kind: "wall", squares: choice.squares }); },
            }), {}));
        }
    }
    if (mind === "the-infinite-eye") {
        // guidance.json, 120 feet: +1 status to the ally's next attack roll or save, once an hour each. (Its amp is a reaction: cantripPlugin.)
        out.push(custom("guidance", "Guidance", rank, {
            candidates: (fight, actor) => single(friends(fight, actor, 120, false).filter((a) => !a.immuneTo.has("guidance"))),
            score: (fight, actor, cand) => 0.08 * threatPerAction(fight, cand.targets[0]),
            run: (fight, actor, choice) => {
                choice.targets[0].immuneTo.add("guidance");
                addEffect(choice.targets[0], { slug: "guidance", feature: "guidance", modifiers: [{ domains: ["attack", "saving-throw"], value: 1, type: "status" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
            },
        }));
        // detect-magic.json's amp: +1 status (+2 from 7th rank) to saves against a caster's magic for 3 rounds.
        out.push(amped(custom("detect-magic", "Detect Magic", rank, { cost: 2, traits: ["detection", "manipulate"],
            candidates: (fight, actor) => (foesOf(fight, actor).some((f) => isUp(f) && distance(actor, f) <= 30 && f.spec.actions.some((a) => a.spell)) && !actor.effects.some((e) => e.slug === "detect-magic") ? [{ targets: [] }] : []),
            score: (fight, actor) => 0.05 * (rank >= 7 ? 2 : 1) * 3 * likelyOn(fight, actor),
            run: (fight, actor) => addEffect(actor, { slug: "detect-magic", feature: "detect-magic", modifiers: [{ domains: ["saving-throw"], value: rank >= 7 ? 2 : 1, type: "status" }], expiry: { of: actor.id, phase: "start", turns: 3 } }, actor.id),
        }), {}));
        // glimpse-weakness.json (surface), 60 feet: the first ally to hit the foe with a Strike deals more precision damage.
        const weak = (amp) => ({
            candidates: (fight, actor) => single(foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 60 && !f.effects.some((e) => e.glimpse) && !f.spec.iwr?.immunities?.includes("precision"))),
            score: (fight, actor, cand) => {
                const able = friends(fight, actor, 1000, false).filter((a) => bestStrike(fight, a)?.target === cand.targets[0] || distance(a, cand.targets[0]) <= 30).length;
                return Math.min(0.9, 0.5 * able) * glimpseAverage(glimpse(rank, amp));
            },
            run: (fight, actor, choice) => addEffect(choice.targets[0], { slug: "glimpse-weakness", feature: "glimpse-weakness", glimpse: glimpse(rank, amp), expiry: { of: actor.id, phase: "start", turns: 2 } }, actor.id),
        });
        both(custom("glimpse-weakness", "Glimpse Weakness", rank, weak(false)), weak(true));
        if (level >= 6) {
            // omnidirectional-scan.json (deeper): Aid an ally's attack on a foe with the spell attack (cantripPlugin); amp: +1 circumstance to attacks and damage on it for the party too, and more from the Aid.
            const scan = (amp) => ({
                candidates: (fight, actor) => {
                    const f = foesOf(fight, actor).filter((x) => isUp(x) && distance(actor, x) <= 30).sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a))[0];
                    const a = friends(fight, actor, 30, false).filter((x) => x.spec.actions.some((y) => y.kind === "strike" && !y.spell)).sort((x, y) => threatPerAction(fight, y) - threatPerAction(fight, x))[0];
                    return f && a ? [{ targets: [f], ally: a }] : [];
                },
                score: (fight, actor, cand) => 0.12 * threatPerAction(fight, cand.ally) + (amp ? friends(fight, actor, 30).reduce((s, a) => s + 0.1 * 2 * threatPerAction(fight, a), 0) : 0),
                run: (fight, actor, choice) => {
                    psiState(actor).scan = { ally: choice.ally.id, foe: choice.targets[0].id, amp, until: fight.round + 1 };
                    if (amp) for (const a of friends(fight, actor, 30)) addEffect(a, { slug: "omnidirectional-scan", feature: "omnidirectional-scan", modifiers: [{ domains: ["attack", "strike-damage"], value: 1, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
                },
            });
            both(custom("omnidirectional-scan", "Omnidirectional Scan", rank, { traits: ["scrying"], ...scan(false) }), scan(true));
        }
        if (level >= 10) {
            // foresee-the-path.json (deepest), 60 feet: Perception against the foe's Will DC; a melee ally may Strike it as it moves away, or takes +1 (+2 on a critical success) to the Strikes it makes as reactions. Amp: a failure serves as a success.
            const dc = (t) => ({ target: t, dcBase: 10 + t.spec.saves.will, dcDomains: DOMAINS.saveDC("will") });
            const path = (amp) => ({
                candidates: (fight, actor) => friends(fight, actor, 60, false).flatMap((a) => foesOf(fight, actor).filter((f) => isUp(f) && distance(a, f) <= 5 && !f.immuneTo.has("foresee-the-path") && a.spec.actions.some((x) => x.kind === "strike" && !isRanged(x) && !x.spell)).map((f) => ({ targets: [f], ally: a }))),
                score: (fight, actor, cand) => {
                    const p = checkOddsOf(actor, { base: c.perception, domains: DOMAINS.perception, ...dc(cand.targets[0]) });
                    return (p[2] + p[3] + (amp ? p[1] : 0)) * 0.25 * (bestStrike(fight, cand.ally)?.ev ?? 0);
                },
                run: (fight, actor, choice) => {
                    const t = choice.targets[0];
                    t.immuneTo.add("foresee-the-path");
                    const r = rollCheck(fight, actor, { base: c.perception, domains: DOMAINS.perception, ...dc(t) });
                    if (r.degree >= (amp ? 1 : 2)) addEffect(choice.ally, { slug: "foresee-the-path", feature: "foresee-the-path", strikesMoving: t.id, expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
                },
            });
            both(custom("foresee-the-path", "Foresee the Path", rank, path(false)), path(true));
        }
    }
    if (mind === "the-unbound-step") {
        // warp-step.json, 2 actions: two Strides at 10 feet more Speed; amp: one action, and from 4th rank a teleport of twice that. Cast to leave a foe that has come up.
        const far = 2 * (25 + 10);
        const away = (teleport) => ({
            candidates: (fight, actor) => { const f = nearestFoe(fight, actor); return f && distance(actor, f) <= 10 && !has(actor, "immobilized") && !has(actor, "grabbed") && !has(actor, "restrained") ? [{ targets: [f] }] : []; },
            score: (fight, actor) => 0.6 * foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 10).reduce((s, f) => s + threatPerAction(fight, f), 0),
            run: (fight, actor, choice) => retreat(teleport ? null : fight, actor, choice.targets[0], far),
        });
        both(custom("warp-step", "Warp Step", rank, { cost: 2, traits: ["manipulate", "move"], ...away(false) }), { cost: 1, ...away(rank >= 4) });
        if (level >= 6) {
            // ghostly-shift.json (deeper), 30 feet: resistance 2 (+1 every two ranks above 3rd) to all damage but force to the next turn; amp: once a round, (2 + that)d6 force to a creature passed through, basic Fortitude.
            const n = 2 + Math.floor((rank - 3) / 2);
            const all = Object.fromEntries(["physical", "acid", "cold", "electricity", "fire", "sonic", "mental", "poison", "spirit", "vitality", "void"].map((t) => [t, n]));
            const shift = (amp) => ({
                candidates: (fight, actor) => single(friends(fight, actor, 30).filter((a) => !a.effects.some((e) => e.slug === "ghostly-shift"))),
                score: (fight, actor, cand) => 1.2 * n * Math.min(3, foesOf(fight, actor).filter((f) => distance(f, cand.targets[0]) <= 10).length) + (amp && distance(actor, cand.targets[0]) > 0 ? 1.75 * n : 0),
                run: (fight, actor, choice) => {
                    addEffect(choice.targets[0], { slug: "ghostly-shift", feature: "ghostly-shift", resistances: all, expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
                    psiState(actor).shifted = amp ? { id: choice.targets[0].id, dice: n, round: -1, until: fight.round + 1 } : null;
                },
            });
            both(custom("ghostly-shift", "Ghostly Shift", rank, shift(false)), shift(true));
        }
    }
    if (mind === "the-distant-grasp") {
        // telekinetic-hand.json's amp, 2 actions: a Shove with the spell attack against the Fortitude DC.
        const dc = (t) => ({ target: t, dcBase: 10 + t.spec.saves.fortitude, dcDomains: DOMAINS.saveDC("fortitude") });
        out.push(amped(custom("telekinetic-hand", "Telekinetic Hand", rank, { cost: 2, range: 30, traits: ["manipulate", "attack"],
            candidates: (fight, actor) => single(foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 30)),
            score: (fight, actor, cand) => { const p = checkOddsOf(actor, { base: c.spellAttack, domains: DOMAINS.attack, ...dc(cand.targets[0]) }); return (p[2] + p[3]) * effectValue(fight, actor, cand.targets[0], { type: "push", feet: 5 }); },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                const r = rollCheck(fight, actor, { base: c.spellAttack, domains: DOMAINS.attack, ...dc(t) });
                actor.attacksMade += 1;
                if (r.degree >= 2) applyEffects(fight, actor, t, [{ type: "push", feet: r.degree === 3 ? 10 : 5 }], "telekinetic-hand");
            },
        }), {}));
        if (level >= 6) {
            // vector-screen.json (deeper), 2 actions: to the next turn, ammunition shot at those behind it is caught; amp: a minute.
            const shooters = (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && f.spec.actions.some((a) => a.kind === "strike" && !a.spell && isRanged(a) && ![...traitsOf(a)].some((t) => t.startsWith("thrown"))));
            const screen = (amp) => ({
                candidates: (fight, actor) => (shooters(fight, actor).length && !((psiState(actor).screen?.until ?? -1) > fight.round) ? [{ targets: [] }] : []),
                score: (fight, actor) => 0.4 * shooters(fight, actor).reduce((s, f) => s + threatPerAction(fight, f), 0) * (amp ? 2 : 1),
                run: (fight, actor) => { psiState(actor).screen = { at: { ...actor.position }, half: rank >= 5 ? 10 : 5, until: fight.round + (amp ? 10 : 1) }; },
            });
            both(custom("vector-screen", "Vector Screen", rank, { cost: 2, traits: ["force", "manipulate"], ...screen(false) }), screen(true));
        }
        if (level >= 10) {
            // dancing-blade.json (deepest), 2 actions: a weapon that Strikes with the spell attack, 3d6 (+1d6 every two ranks above 5th), and again each time it is Sustained; amp: d10s.
            const n = 3 + Math.floor((rank - 5) / 2);
            const blade = { id: "dancing-blade", name: "Dancing Blade", kind: "strike", cost: 2, rank, range: 30, attack: c.spellAttack, damage: [{ formula: `${n}d6`, type: "slashing" }], traits: [...TRAITS, "attack", "manipulate"], spell: true, cantrip: true, psi: true, sustain: { again: true, target: "same" } };
            both(blade, { damage: [{ formula: `${n}d10`, type: "slashing" }] });
        }
    }
    if (mind === "the-oscillating-wave") {
        // thermal-stasis.json (surface), 60 feet: resistance 2 a rank to fire and to cold to the next turn; amp: a minute.
        const burns = (fight, actor) => foesOf(fight, actor).some((f) => isUp(f) && f.spec.actions.some((a) => [a.type, ...(Array.isArray(a.damage) ? a.damage.map((d) => d.type) : []), ...(a.extra ?? []).map((d) => d.type)].some((t) => t === "fire" || t === "cold")));
        const stasis = (amp) => ({
            candidates: (fight, actor) => (burns(fight, actor) ? single(friends(fight, actor, 60).filter((a) => !a.effects.some((e) => e.slug === "thermal-stasis"))) : []),
            score: (fight, actor, cand) => Math.min(2 * rank, 0.5 * likelyOn(fight, cand.targets[0])) * (amp ? 2 : 1),
            run: (fight, actor, choice) => addEffect(choice.targets[0], { slug: "thermal-stasis", feature: "thermal-stasis", resistances: { fire: 2 * rank, cold: 2 * rank }, ...(amp ? {} : { expiry: { of: actor.id, phase: "start", turns: 1 } }) }, actor.id),
        });
        both(custom("thermal-stasis", "Thermal Stasis", rank, stasis(false)), stasis(true));
    }
    if (mind === "the-silent-whisper") {
        // message.json's amp: the ally who hears it spends its reaction to Strike (from 4th rank), else to Stride.
        out.push(amped(custom("message", "Message", rank, { traits: ["linguistic"],
            candidates: (fight, actor) => (rank < 4 ? [] : single(friends(fight, actor, 120, false).filter((a) => !a.reactionUsed && bestStrike(fight, a)))),
            score: (fight, actor, cand) => bestStrike(fight, cand.targets[0])?.ev ?? 0,
            run: (fight, actor, choice) => {
                const a = choice.targets[0];
                const s = bestStrike(fight, a);
                if (!s) return;
                a.reactionUsed = true;
                const before = s.target.hp + s.target.temp;
                strike(fight, a, { action: { ...s.action, feature: "message" }, targets: [s.target] }, { attacksMade: 0, reaction: true });
                const dealt = before - Math.max(0, s.target.hp) - s.target.temp;
                if (dealt > 0) fight.telemetry.add(actor.seat, "contributed", dealt, "message");
            },
        }), {}));
        if (level >= 10) {
            // contagious-idea.json (deepest), 2 actions: a terrifying thought, Will or frightened 1, 2 or 3 (1 on a success), passed to a second creature within 30 feet; amp: to a third.
            const idea = { id: "contagious-idea", name: "Contagious Idea", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "will", area: { type: "burst", size: 15, maxTargets: 2 }, oncePerTarget: true, traits: [...TRAITS, "emotion", "fear", "manipulate", "mental"], spell: true, cantrip: true, psi: true,
                effects: { success: [{ type: "condition", slug: "frightened", value: 1 }], failure: [{ type: "condition", slug: "frightened", value: 2 }], criticalFailure: [{ type: "condition", slug: "frightened", value: 3 }] } };
            both(idea, { area: { type: "burst", size: 15, maxTargets: 3 } });
        }
    }
    return out;
}

/** Unleash Psyche's bonus on a custom cantrip's dice, as a string to add to its formula. */
const cfgBoost = (fight, actor, rank) => ((actor.memory.unleashedUntil ?? -1) >= fight.round ? `+${2 * rank}` : "");

export function cantripPlugin({ mind, rank, level, attack }) {
    const eye = mind === "the-infinite-eye";
    const wave = mind === "the-oscillating-wave";
    const spells = (a) => !!a?.spell;
    return {
        id: "psi-cantrips",
        on: {
            encounterStart: ({ owner }) => resetPsi(owner),
            turnStart: ({ fight, owner, actor }) => {
                const m = psiState(owner);
                m.turn += 1;
                if (actor === owner) removeObstacles(fight, owner.id, "hologram-cage");
                // Target of Psychic Ire (16th): (rank)d4 bludgeoning as each of the marked creature's next 3 turns begins, basic Reflex.
                for (const mark of m.ire) {
                    if (mark.id !== actor.id || mark.left <= 0 || !isUp(actor)) continue;
                    mark.left -= 1;
                    saveAction(fight, owner, { action: { id: "target-of-psychic-ire", feature: "target-of-psychic-ire", kind: "save", dc: "spell", save: "reflex", basic: true, damage: `${mark.rank}d4`, type: "bludgeoning", area: { type: "single" } }, targets: [actor] });
                }
                m.ire = m.ire.filter((x) => x.left > 0);
            },
            rollRolled: ({ fight, owner, roller, rolled, kind, degreeAt }) => {
                // Guidance's amp (reaction, a Focus Point): +1 status (+2 from 6th rank) to an ally's roll that failed, when it turns it.
                if (!eye || roller.side !== owner.side || owner.reactionUsed || !isUp(owner) || owner.focus < 1 || distance(owner, roller) > 120 || !["strike", "save", "check"].includes(kind)) return;
                const b = rank >= 6 ? 2 : 1;
                const now = degreeAt(rolled.die);
                if (now > 1 || rolled.die === 1 || rolled.die + b >= 20 || degreeAt(rolled.die + b) <= now) return;
                owner.reactionUsed = true;
                owner.focus -= 1;
                rolled.die += b;
                owner.memory.castRound = fight.round;
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const m = psiState(owner);
                if (actor.side !== owner.side) {
                    // Vector Screen: ammunition that would cross it is caught.
                    const t = choice?.targets?.[0];
                    if (m.screen && m.screen.until > fight.round - 1 && action.kind === "strike" && !spells(action) && isRanged(action) && t?.side === owner.side && distance(actor, t) > 10
                        && Math.max(Math.abs(t.position.x - m.screen.at.x), Math.abs(t.position.y - m.screen.at.y)) <= m.screen.half && ![...traitsOf(action)].some((x) => x.startsWith("thrown"))) {
                        choice.countered = true;
                        fight.telemetry.add(owner.seat, "mitigated", strikeEV(fight, actor, action, t, { attacksMade: actor.attacksMade, uncapped: true }), "vector-screen");
                    }
                    return;
                }
                // Omnidirectional Scan's Aid: the spell attack against DC 15.
                const s = m.scan;
                if (s && actor.id === s.ally && action.kind === "strike" && choice?.targets?.[0]?.id === s.foe && !owner.reactionUsed && isUp(owner) && s.until >= fight.round) {
                    owner.reactionUsed = true;
                    m.scan = null;
                    const r = rollCheck(fight, owner, { base: attack, domains: DOMAINS.attack, dcBase: 15 });
                    const best = level >= 19 ? 4 : level >= 15 ? 3 : 2;
                    const v = r.degree === 3 ? (s.amp ? (level >= 19 ? 4 : 3) : best) : r.degree === 2 ? (s.amp ? 2 : 1) : 0;
                    if (v) addEffect(actor, { slug: "scan-aid", feature: "omnidirectional-scan", modifiers: [{ domains: ["attack"], value: v, type: "circumstance" }] }, owner.id);
                }
            },
            actionEnd: ({ owner, actor }) => { actor.effects = actor.effects.filter((e) => !(e.slug === "scan-aid" && e.source === owner.id)); },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                if (actor.side !== owner.side) return;
                actor.effects = actor.effects.filter((e) => !(e.slug === "guidance" && e.source === owner.id));
                if (!isRanged(action)) target.effects = target.effects.filter((e) => e.slug !== "figment-flank");
                // Glimpse Weakness: the first ally's Strike to hit.
                const g = degree >= 2 && actor !== owner && !action.spell && target.effects.find((e) => e.glimpse && e.source === owner.id);
                if (g) {
                    target.effects = target.effects.filter((e) => e !== g);
                    if (isUp(target)) dealDamage(fight, { actor: owner, target, byType: new Map([["untyped", g.glimpse.flat ?? rollFormula(`${g.glimpse.n}d4+${g.glimpse.n}`, fight.rng)]]), feature: "glimpse-weakness" });
                }
            },
            beforeDamage: ({ fight, owner, actor, target, hit, physical }) => {
                // The shield cantrip's Shield Block, the psychic's reaction: physical damage or a spell's. Layers enough of the amp's three are broken to stop the blow, up to twice the Hardness.
                const m = psiState(owner);
                const s = m.shield;
                if (!s || !actor || actor.side === owner.side || target.id !== s.bearer || owner.reactionUsed || !isUp(owner) || !target.effects.some((e) => e.slug === "psi-shield")) return;
                const full = hardness(s.rank);
                if ((!physical && !spells(actor.acting)) || hit.amount < Math.min(full, 0.5 * full + 2)) return;
                const broken = hit.amount <= full || s.layers < 2 ? 1 : hit.amount <= 1.5 * full || s.layers < 3 ? 2 : 3;
                const stopped = Math.min(hit.amount, Math.floor(full * [0, 1, 1.5, 2][broken]));
                owner.reactionUsed = true;
                hit.amount -= stopped;
                fight.telemetry.add(owner.seat, "mitigated", stopped, "shield");
                s.layers -= broken;
                target.effects = target.effects.filter((e) => e.slug !== "psi-shield");
                if (s.layers <= 0) { m.shield = null; m.shieldGone = true; }
            },
            damage: ({ fight, owner, actor, target, byType }) => {
                // entropic-wheel.json (deeper, a reaction the first time): motes, one more each turn a fire or cold spell lands, up to its rank; each such spell burns with as much of the other.
                const m = psiState(owner);
                if (!wave || level < 6 || actor !== owner || target.side === owner.side || m.turning || !spells(owner.acting)) return;
                const type = byType?.has?.("fire") ? "cold" : byType?.has?.("cold") ? "fire" : null;
                if (!type) return;
                if (!m.wheel) {
                    if (owner.reactionUsed) return;
                    owner.reactionUsed = true;
                    m.wheel = 1;
                    m.spun = m.turn;
                } else if (m.spun !== m.turn) {
                    m.wheel = Math.min(rank, m.wheel + 1);
                    m.spun = m.turn;
                }
                if (!isUp(target)) return;
                m.turning = true;
                dealDamage(fight, { actor: owner, target, byType: new Map([[type, m.wheel]]), feature: "entropic-wheel" });
                m.turning = false;
            },
            moved: ({ fight, owner, actor }) => {
                // Ghostly Shift's amp: read as passing through a foe beside where the move ends, once a round.
                const s = psiState(owner).shifted;
                if (!s || actor.id !== s.id || s.round === fight.round || fight.round > s.until) return;
                const t = foesOf(fight, actor).find((f) => isUp(f) && distance(actor, f) <= 5);
                if (!t) return;
                s.round = fight.round;
                saveAction(fight, owner, { action: { id: "ghostly-shift", feature: "ghostly-shift", kind: "save", dc: "spell", save: "fortitude", basic: true, damage: `${s.dice}d6`, type: "force", area: { type: "single" } }, targets: [t] });
            },
        },
    };
}
