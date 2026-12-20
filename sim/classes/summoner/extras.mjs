/**
 * The Summoner's evolutions and tandem feats beside the Default's: each read from `packs/pf2e/feats/class/summoner/**`.
 *
 *   eidolonActions(cfg, eidolon, o)   what the eidolon gains to do (pushed on its spec)
 *   ownActions(K, cfg, o)             what the summoner does: summons, movement in tandem, the shared magic
 *   extrasPlugin(K, cfg)              the reactions, riders and frenzies
 *
 * `K` carries summoner.mjs's own helpers (`stateOf`, `eidolonOf`, `setTemp`, `unmanifest`).
 * The eidolon's last Strikes of the turn are kept in `eid.memory.run`: Knockdown, Grab and Merciless Rend answer them.
 */
import { addCondition, addEffect, has } from "../../rules/conditions.mjs";
import { parseFormula, rollFormula } from "../../rules/dice.mjs";
import { applyEffects, checkAction, dealDamage, flankers, heal, strike, stride } from "../../engine/actions.mjs";
import { moveToward, retreat } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, withinReach } from "../../engine/state.mjs";
import { scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { summonPlugin, summonSpell, sustainSummon } from "../summons.mjs";
import { maneuversOf } from "../weapon-traits.mjs";
import { castSpell } from "../wizard.mjs";

const PRONE = { type: "condition", slug: "prone" };
const ENERGY = ["fire", "cold", "electricity", "acid", "sonic"];
/** What each tradition's summon spells call that the Roster has. */
const SUMMONS = { arcane: ["construct", "animal"], primal: ["animal", "plant", "fungus"], divine: ["undead"], occult: ["undead"] };

const single = (list) => list.map((t) => ({ targets: [t] }));
const near = (fight, c, feet) => foesOf(fight, c).filter((f) => isUp(f) && distance(c, f) <= feet);
const heldBy = (eid, f) => ["grabbed", "restrained"].some((s) => f.conditions.get(s)?.source === eid.id);

/** The spells the eidolon's own magic gives it, each as the repertoire's line for its tradition at that rank. */
function magic(cfg, c, line, cantrips) {
    const f = cfg.feats;
    const out = [];
    if (f.has("magical-understudy")) for (const slug of cantrips) out.push({ ...castSpell(slug, c, { rank: cfg.cantripRank }), feature: "magical-understudy" });
    const top = Math.ceil(cfg.level / 2);
    // magical-adept.json (8th): a 2nd- and a 1st-rank spell, one swapped each even level for one two ranks or more under the highest: both there from 10th.
    const adept = f.has("magical-adept") ? (cfg.level >= 10 ? [top - 2, Math.max(1, top - 3)] : [2, 1]) : [];
    // magical-master.json (18th): one of each other rank from 1 to 7.
    const ranks = [...new Set([...adept, ...(f.has("magical-master") ? [1, 2, 3, 4, 5, 6, 7] : [])])].filter((r) => r >= 1);
    for (const r of ranks) {
        const slug = line[r]?.[0];
        if (slug) out.push({ ...castSpell(slug, c, { rank: r, copies: 1 }), id: `eidolon-magic-${r}`, feature: adept.includes(r) ? "magical-adept" : "magical-master", shared: true });
    }
    return out.map((a) => ({ ...a, traits: [...(a.traits ?? [])] }));
}

export function eidolonActions(cfg, eidolon, { c, line, cantrips }) {
    const f = cfg.feats;
    const [primary, secondary] = eidolon.actions;
    const last = (eid) => eid.memory.run?.at(-1);
    const answers = (eid) => { const l = last(eid); return l && l.fresh && l.hit && l.id === primary.id && isUp(l.target) ? [l.target] : []; };
    eidolon.actions.push(...magic(cfg, c, line, cantrips));

    if (f.has("advanced-weaponry")) {
        // advanced-weaponry.json (1st): the primary attack gains the grapple trait, beside the trip it has.
        primary.traits = [...primary.traits, "grapple"];
        eidolon.actions.push(...maneuversOf(primary, 0).map((a) => ({ ...a, id: `eidolon-${a.id}`, feature: "advanced-weaponry", bonus: cfg.potency })));
    }
    const follow = (id, feature, against, effects) => ({ id, name: feature, kind: "check", skill: "athletics", against, reach: primary.reach, cost: 1, traits: [], feature, effects });
    const answer = (action) => ({
        id: action.id, kind: "custom", cost: 1, traits: ["eidolon"], feature: action.feature,
        candidates: (fight, eid) => single(answers(eid).filter((t) => (action.id === "knockdown" ? !has(t, "prone") : action.id === "eidolon-grab" ? !heldBy(eid, t) : true))),
        score: (fight, eid, cand, state) => scoreOf(fight, eid, { action, targets: cand.targets }, state),
        run: (fight, eid, choice) => checkAction(fight, eid, { action, targets: choice.targets }),
    });
    if (f.has("weighty-impact")) {
        // weighty-impact.json (10th): Knockdown and Push for the attack with trip, 1 action each after it hits (a Trip or a Shove outside the penalty).
        eidolon.actions.push(answer(follow("knockdown", "weighty-impact", "reflex", { criticalSuccess: [PRONE], success: [PRONE] })),
            answer(follow("push", "weighty-impact", "fortitude", { criticalSuccess: [{ type: "push", feet: 10 }], success: [{ type: "push", feet: 5 }] })));
    }
    if (f.has("grasping-limbs")) {
        // grasping-limbs.json (12th): Grab, 1 action after the grappling attack hits.
        const held = { turns: 2, phase: "end", of: "actor" };
        eidolon.actions.push(answer(follow("eidolon-grab", "grasping-limbs", "fortitude", { criticalSuccess: [{ type: "condition", slug: "restrained", duration: held }], success: [{ type: "condition", slug: "grabbed", duration: held }] })));
    }
    if (f.has("constricting-hold")) {
        // constricting-hold.json (8th), 1 action: a creature it holds: its level and its Strength, basic Fortitude.
        eidolon.actions.push({
            id: "constricting-hold", kind: "save", cost: 1, dc: cfg.spellDC, save: "fortitude", basic: true, damage: String(cfg.level + cfg.strength), type: "bludgeoning", reach: primary.reach, range: primary.reach, area: { type: "single" },
            traits: ["eidolon"], feature: "constricting-hold", holds: true,
        });
    }
    if (f.has("piercing-jab")) {
        // piercing-jab.json (14th), 2 actions: the primary attack; a hit holds the target until it Escapes (read as its next turn's end), and it bleeds when let go.
        eidolon.actions.push({
            id: "piercing-jab", kind: "custom", cost: 2, traits: ["eidolon"], feature: "piercing-jab",
            candidates: (fight, eid) => single(near(fight, eid, primary.reach).filter((t) => !heldBy(eid, t))),
            score: (fight, eid, cand, state) => scoreOf(fight, eid, { action: { ...primary, onHit: [{ type: "condition", slug: "grabbed", duration: { turns: 1 } }] }, targets: cand.targets }, state),
            run: (fight, eid, choice) => {
                const t = choice.targets[0];
                const r = strike(fight, eid, { action: primary, targets: [t] });
                if (!(r?.degree >= 2) || !isUp(t)) return;
                addCondition(t, { slug: "grabbed", source: eid.id, feature: "piercing-jab", expiry: { of: t.id, phase: "end", turns: 1 } });
                eid.memory.jabbed = t.id;
            },
        });
    }
    if (f.has("merciless-rend")) {
        // merciless-rend.json (10th), 1 action: after two Strikes in a row have hit one enemy for slashing damage: the secondary attack's damage, with no roll.
        const rend = (eid) => { const [a, b] = (eid.memory.run ?? []).slice(-2); return a && b && b.fresh && a.hit && b.hit && a.slash && b.slash && a.target === b.target && isUp(b.target) && !eid.memory.rent ? [b.target] : []; };
        eidolon.actions.push({
            id: "merciless-rend", kind: "custom", cost: 1, traits: ["eidolon"], feature: "merciless-rend",
            candidates: (fight, eid) => single(rend(eid)),
            score: (fight, eid, cand) => Math.min(cand.targets[0].hp, averageDamage(secondary)),
            run: (fight, eid, choice) => {
                eid.memory.rent = true;
                dealDamage(fight, { actor: eid, target: choice.targets[0], byType: new Map([[secondary.type, rollFormula(secondary.damage, fight.rng)]]), physical: true, feature: "merciless-rend" });
            },
        });
    }
    if (f.has("surprising-leap")) {
        // surprising-leap.json (8th), 2 actions: a Leap of up to twice its Speed with a Strike in it, through nobody's reach.
        eidolon.actions.push({
            id: "surprising-leap", kind: "custom", cost: 2, traits: ["eidolon", "move"], feature: "surprising-leap",
            candidates: (fight, eid) => single(near(fight, eid, 2 * eid.spec.speed + primary.reach).filter((t) => !withinReach(eid, t, primary.reach))),
            score: (fight, eid, cand, state) => scoreOf(fight, eid, { action: primary, targets: cand.targets }, state),
            run: (fight, eid, choice) => {
                moveToward(null, eid, choice.targets[0], 2 * eid.spec.speed, primary.reach);
                if (withinReach(eid, choice.targets[0], primary.reach)) strike(fight, eid, { action: primary, targets: choice.targets });
            },
        });
    }
    // energy-heart.json (1st): one attack deals the heart's energy: the secondary, fire.
    if (f.has("energy-heart")) secondary.type = "fire";
}

const averageDamage = (a) => { const { dice, flat } = parseFormula(a.damage); return dice.reduce((s, d) => s + (d.n * (d.faces + 1)) / 2, 0) + flat; };

export function ownActions(K, cfg, { slots }) {
    const f = cfg.feats;
    const out = [];
    const eidOf = (fight, owner) => { const e = K.eidolonOf(fight, owner); return e && isUp(e) ? e : null; };
    if (f.has("tandem-strike")) {
        // tandem-strike.json (6th), 2 actions: the eidolon's melee Strike and then the summoner's at a creature both reach, the penalty after both.
        out.push({
            id: "tandem-strike", kind: "custom", cost: 2, traits: ["attack", "summoner", "tandem"], feature: "tandem-strike", attacksCounted: 2,
            candidates: (fight, owner) => { const e = eidOf(fight, owner); return e ? single(near(fight, owner, 5).filter((t) => withinReach(e, t, e.spec.actions[0].reach))) : []; },
            score: (fight, owner, cand, state) => { const e = eidOf(fight, owner); return scoreOf(fight, e, { action: e.spec.actions[0], targets: cand.targets }, { ...state, attacksMade: owner.attacksMade }) + scoreOf(fight, owner, { action: cfg.fist, targets: cand.targets }, state); },
            run: (fight, owner, choice) => {
                const e = eidOf(fight, owner);
                const made = owner.attacksMade;
                const t = choice.targets[0];
                if (e) strike(fight, e, { action: e.spec.actions[0], targets: [t] }, { attacksMade: made });
                if (isUp(t)) strike(fight, owner, { action: cfg.fist, targets: [t] }, { attacksMade: made });
                owner.attacksMade = made + 2;
                if (e) e.attacksMade = owner.attacksMade;
            },
        });
    }
    if (f.has("tandem-movement")) {
        // tandem-movement.json (4th), 1 action: both Stride: the eidolon to its foe, the summoner away from its own.
        const away = (fight, e) => { const t = near(fight, e, 1000).sort((a, b) => distance(e, a) - distance(e, b))[0]; return t && !withinReach(e, t, e.spec.actions[0].reach) ? t : null; };
        out.push({
            id: "tandem-movement", kind: "custom", cost: 1, traits: ["move", "summoner", "tandem"], feature: "tandem-movement",
            candidates: (fight, owner) => { const e = eidOf(fight, owner); return e && (away(fight, e) || near(fight, owner, 10).length) ? [{ targets: [] }] : []; },
            score: (fight, owner) => { const e = eidOf(fight, owner); return (away(fight, e) ? 0.6 * threatPerAction(fight, e) : 0) + near(fight, owner, 10).reduce((s, t) => s + 0.4 * threatPerAction(fight, t), 0); },
            run: (fight, owner) => {
                const e = eidOf(fight, owner);
                const t = away(fight, e);
                const pest = near(fight, owner, 10)[0];
                if (t) stride(fight, e, t, e.spec.actions[0].reach);
                if (pest) retreat(fight, owner, pest, owner.spec.speed ?? 25);
            },
        });
    }
    if (f.has("transpose")) {
        // transpose.json (10th), 1 action: the two change places: the eidolon where the summoner is beset.
        out.push({
            id: "transpose", kind: "custom", cost: 1, traits: ["summoner", "teleportation"], feature: "transpose",
            candidates: (fight, owner) => { const e = eidOf(fight, owner); return e && near(fight, owner, 5).length && !near(fight, e, e.spec.actions[0].reach).length ? [{ targets: [] }] : []; },
            score: (fight, owner) => 0.6 * threatPerAction(fight, eidOf(fight, owner)) + 0.4 * near(fight, owner, 5).reduce((s, t) => s + threatPerAction(fight, t), 0),
            run: (fight, owner) => { const e = eidOf(fight, owner); const at = owner.position; owner.position = e.position; e.position = at; },
        });
    }
    if (f.has("protective-pose")) {
        // protective-pose.json (8th), 2 actions: to the next turn, all within 30 feet of either resist half the level of one energy: the one the foes deal most.
        const dealt = (fight, owner) => {
            const by = new Map();
            for (const foe of foesOf(fight, owner).filter(isUp)) for (const a of foe.spec.actions) for (const d of Array.isArray(a.damage) ? a.damage : []) if (ENERGY.includes(d.type)) by.set(d.type, (by.get(d.type) ?? 0) + 1);
            return [...by].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
        };
        const covered = (fight, owner) => { const e = eidOf(fight, owner); return alliesOf(fight, owner).filter((a) => isUp(a) && (distance(a, owner) <= 30 || (e && distance(a, e) <= 30))); };
        out.push({
            id: "protective-pose", kind: "custom", cost: 2, traits: ["summoner", "tandem"], feature: "protective-pose",
            candidates: (fight, owner) => { const e = eidOf(fight, owner); return e && distance(e, owner) <= 30 && dealt(fight, owner) ? [{ targets: covered(fight, owner) }] : []; },
            score: (fight, owner, cand) => 0.25 * Math.floor(cfg.level / 2) * cand.targets.length,
            run: (fight, owner, choice) => {
                const type = dealt(fight, owner);
                for (const a of choice.targets) addEffect(a, { slug: "protective-pose", feature: "protective-pose", resistances: { [type]: Math.floor(cfg.level / 2) }, modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
            },
        });
    }
    if (f.has("master-summoner")) {
        // master-summoner.json (6th): a slot becomes two of its rank for summon spells alone; legendary-summoner.json (20th): a 9th-rank one, cast at 10th.
        const ranks = Object.keys(slots).map(Number).filter((r) => slots[r] > 0).sort((a, b) => b - a);
        const from = ranks.find((r) => slots[r] > 1 && r !== ranks[0]) ?? ranks[0];
        const spent = f.has("legendary-summoner") && slots[9] ? 9 : from;
        slots[spent] -= 1;
        slots[96] = 2;
        const rank = spent === 9 && f.has("legendary-summoner") ? 10 : spent;
        out.push({ ...summonSpell({ id: `master-summoner-${rank}`, name: "Summon (Master Summoner)", rank, traits: SUMMONS[cfg.tradition], feature: "master-summoner" }), resource: { slot: 96 } }, { ...sustainSummon(), own: true });
    }
    return out;
}

export function extrasPlugin(K, cfg) {
    const f = cfg.feats;
    const summons = (fight, owner) => fight.combatants.filter((x) => x.spec.companionOf === owner.id && x.summonLife != null && isUp(x));
    const plugin = {
        id: "summoner-extras",
        on: {
            encounterStart: ({ fight, owner }) => {
                const e = K.eidolonOf(fight, owner);
                if (e) Object.assign(e.memory, { run: [], rent: false, jabbed: null, frenzied: false });
            },
            turnStart: ({ fight, owner, actor }) => {
                const e = K.eidolonOf(fight, owner);
                if (actor !== owner || !e) return;
                e.memory.run = [];
                e.memory.rent = false;
                // effortless-concentration.json (16th): a Sustain free as the turn begins: the summon's.
                if (f.has("effortless-concentration") && owner.memory.summonSustained !== fight.round) {
                    const s = summons(fight, owner)[0];
                    if (s) { owner.memory.summonSustained = fight.round; fight.subTurn(s, 2); }
                }
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const e = K.eidolonOf(fight, owner);
                if (!e) return;
                if (actor === e) {
                    // Knockdown, Grab and the rend answer the action just before them.
                    const answers = ["knockdown", "push", "eidolon-grab", "merciless-rend"].includes(action.id);
                    for (const r of e.memory.run ?? []) if (!answers && action.kind !== "strike") r.fresh = false;
                    // The eidolon's innate spells, and the summoner's share of them, are one day's uses.
                    if (action.shared && f.has("share-eidolon-magic")) owner.dayUsed.set(action.id, 1);
                }
                if (actor === owner && action.shared) e.dayUsed.set(action.id, 1);
                // ever-vigilant-senses.json (16th): flanked by none of its level or lower.
                if (f.has("ever-vigilant-senses") && actor.side !== owner.side && action.kind === "strike" && !isRanged(action) && choice?.targets?.includes(e) && actor.level <= cfg.level && flankers(fight, actor, e).length) {
                    addEffect(e, { slug: "ever-vigilant-senses", feature: "ever-vigilant-senses", modifiers: [{ domains: ["ac"], value: 2, type: "untyped" }] }, owner.id);
                }
            },
            actionEnd: ({ fight, owner, actor, action }) => {
                const e = K.eidolonOf(fight, owner);
                if (e) e.effects = e.effects.filter((x) => x.slug !== "ever-vigilant-senses");
                // boost-summons.json (8th): Boost Eidolon also takes the summoned creatures within 60 feet.
                if (actor === owner && e && action.feature === "boost-eidolon" && f.has("boost-summons")) {
                    const boost = e.effects.find((x) => x.slug === "boost-eidolon");
                    if (boost) for (const s of summons(fight, owner)) if (distance(s, owner) <= 60) addEffect(s, { ...boost, feature: "boost-summons" }, owner.id);
                }
            },
            reacting: ({ fight, owner, actor, target, reaction }) => {
                const e = K.eidolonOf(fight, owner);
                if (actor !== e) return;
                // One reaction between the two of them.
                if (owner.reactionUsed) { reaction.cancelled = true; return; }
                owner.reactionUsed = true;
                e.memory.retort = target.id;
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                const e = K.eidolonOf(fight, owner);
                if (actor !== e) return;
                (e.memory.run ??= []).push({ id: action.id, target, hit: degree >= 2, slash: action.type === "slashing", fresh: true });
                // guiding-retort.json (14th): Eidolon's Retort that hits moves its target up to 10 feet.
                if (e.memory.retort === target.id) {
                    e.memory.retort = null;
                    if (f.has("guiding-retort") && degree >= 2 && isUp(target)) applyEffects(fight, e, target, [{ type: "push", feet: 10 }], "guiding-retort");
                }
                // blood-frenzy.json (6th): once its attack has dealt bleed damage: boosted for a minute, temporary Hit Points of its level, −1 to AC.
                if (f.has("blood-frenzy") && degree === 3 && !e.memory.frenzied && isUp(e)) {
                    e.memory.frenzied = true;
                    e.effects = e.effects.filter((x) => x.slug !== "boost-eidolon");
                    addEffect(e, { slug: "boost-eidolon", feature: "blood-frenzy", modifiers: [{ domains: ["strike-damage"], value: cfg.boost, type: "status" }], expiry: { of: owner.id, phase: "start", turns: 10 } }, owner.id);
                    addEffect(e, { slug: "blood-frenzy", feature: "blood-frenzy", modifiers: [{ domains: ["ac"], value: -1, type: "untyped" }], expiry: { of: owner.id, phase: "start", turns: 10 } }, owner.id);
                    K.setTemp(owner, e, Math.max(e.temp, cfg.level));
                }
            },
            turnEnd: ({ fight, owner, actor }) => {
                // Piercing Jab: let go, the target bleeds the attack's number of dice.
                const e = K.eidolonOf(fight, owner);
                if (!e?.memory.jabbed || actor.id !== e.memory.jabbed || heldBy(e, actor)) return;
                e.memory.jabbed = null;
                if (isUp(actor)) actor.persistent.push({ formula: String(cfg.dice), type: "bleed", source: owner.id, feature: "piercing-jab" });
            },
            beforeDamage: ({ fight, owner, target, hit }) => {
                const e = K.eidolonOf(fight, owner);
                const m = K.stateOf(owner);
                // reactive-dismissal.json (4th), a reaction: twice the level less damage to the eidolon, which goes: when the blow would otherwise bring both down.
                if (!f.has("reactive-dismissal") || !e || target !== e || owner.reactionUsed || !isUp(e)) return;
                const pool = owner.hp + owner.temp;
                if (hit.amount < pool || hit.amount - 2 * cfg.level >= pool) return;
                owner.reactionUsed = true;
                hit.amount = Math.max(0, hit.amount - 2 * cfg.level);
                fight.telemetry.add(owner.seat, "mitigated", 2 * cfg.level, "reactive-dismissal");
                m.dismissing = true;
                m.noManifestUntil = fight.round + 1;
            },
            damage: ({ fight, owner, actor, target }) => {
                const e = K.eidolonOf(fight, owner);
                const m = K.stateOf(owner);
                if (!e || (target !== owner && target !== e)) return;
                if (m.dismissing && target === e) { m.dismissing = false; K.unmanifest(e); return; }
                // summoners-call.json (12th), a reaction: the eidolon back beside the summoner: out of the reach of those that beset it, when the pool runs low.
                if (f.has("summoners-call") && actor && actor.side !== owner.side && !owner.reactionUsed && isUp(e) && isUp(owner) && owner.hp < 0.4 * owner.maxHp && distance(e, owner) > 5 && near(fight, e, 10).length > near(fight, owner, 10).length) {
                    owner.reactionUsed = true;
                    moveToward(null, e, owner, 1000, 5);
                }
            },
        },
    };
    return f.has("master-summoner") ? [plugin, summonPlugin()] : [plugin];
}

/** ostentatious-arrival.json (6th), free: the eidolon, manifested as three actions, arrives in a burst: half the level in d4 fire to each foe within 10 feet. */
export function arrival(cfg) {
    if (!cfg.feats.has("ostentatious-arrival") || cfg.level >= 19) return null;
    const formula = `${Math.max(1, Math.floor(cfg.level / 2))}d4`;
    return (fight, owner, eid) => { for (const t of near(fight, eid, 10)) dealDamage(fight, { actor: eid, target: t, byType: new Map([["fire", rollFormula(formula, fight.rng)]]), feature: "ostentatious-arrival" }); };
}

/** protective-bond.json (10th), a reaction: caught in one area, the pool takes the lower of the two damages: what was over it is given back. */
export function bond(fight, cfg, owner, already, amount) {
    if (!cfg.feats.has("protective-bond") || owner.reactionUsed || !isUp(owner) || already === amount) return false;
    owner.reactionUsed = true;
    if (already > amount) heal(fight, owner, owner, already - amount, "protective-bond");
    else fight.telemetry.add(owner.seat, "mitigated", amount - already, "protective-bond");
    return true;
}
