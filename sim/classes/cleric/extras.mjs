/**
 * The Cleric's feats beside the first ones written: each read from `packs/pf2e/feats/class/cleric/**`.
 *
 *   domainsOf(has, picks)              the domains chosen, and which of them give their advanced spell
 *   domainSpells(list, c, rank, key)   their actions and plugins (../domains.mjs; the sun's Dazzling Flash stays in cleric.mjs)
 *   healShapes(r, die, has)            Echoing Channel and Ebb and Flow, as shapes of the 2-action Heal
 *   directed(fight, actor)             Directed Channel: the allies a 60-foot cone reaches better than the emanation
 *   harmArea(...)                      the 3-action Harm, which only a cone (or Selective Energy) keeps off one's friends
 *   extraPlugin(cfg)                   the reactions, the emblazons, Deity's Protection, Remediate, Resurrectionist, Domain Focus
 */
import { addEffect, has as carries } from "../../rules/conditions.mjs";
import { rollFormula } from "../../rules/dice.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../../rules/degree.mjs";
import { DOMAINS as ROLL } from "../../rules/modifiers.mjs";
import { applyEffects, heal, knockOut, saveAction, strike } from "../../engine/actions.mjs";
import { inArea } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, hasTrait, isRanged, isSpellAction, isUp } from "../../engine/state.mjs";
import { scoreOf } from "../../policy/greedy.mjs";
import { counteractBest, counteractOne, dispellable } from "../../bestiary.mjs";
import { DOMAINS, domain } from "../domains.mjs";
import { rollCheck } from "../paizo.mjs";

const react = (owner) => {
    if (owner.reactionUsed || !isUp(owner)) return false;
    owner.reactionUsed = true;
    return true;
};
const hurtFirst = (list) => list.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);

/* ------------------------------------------------------------------------------------------------ */
/*  Domains                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

/** Slot 7 names Domain Initiate's domain (the sun's by default, the fire's with Advanced Domain, since the sun's advanced spell is not written), Slot 9 Expanded Domain Initiate's. */
export function domainsOf(has, picks) {
    if (!has("domain-initiate")) return [];
    const known = (d) => DOMAINS[d] || d === "sun";
    const first = known(picks[7]) ? picks[7] : has("advanced-domain") ? "fire" : "sun";
    const out = [{ name: first, advanced: has("advanced-domain") && !!DOMAINS[first]?.[1] }];
    if (has("expanded-domain-initiate")) out.push({ name: known(picks[9]) && picks[9] !== first ? picks[9] : first === "healing" ? "fire" : "healing", advanced: false });
    return out;
}

export function domainSpells(list, c, rank, key) {
    const made = list.filter((d) => d.name !== "sun").map((d) => domain(d.name, c, rank, { advanced: d.advanced, key }));
    return { actions: made.flatMap((m) => m.actions).map((a) => ({ ...a, domain: true, rank: a.rank ?? rank })), plugins: made.flatMap((m) => m.plugins) };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Heal and Harm                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

export function healShapes(r, die, has, { dc, opposed }) {
    const out = [];
    const small = `${r}${die}`;
    if (has("echoing-channel")) {
        // echoing-channel.json (18th), 1 action: a 2-action Heal also gives another creature in range the 1-action one.
        const next = (fight, owner, t) => hurtFirst(alliesOf(fight, owner).filter((a) => !a.dead && a !== t && a.hp < a.maxHp && distance(owner, a) <= 30))[0];
        out.push({
            id: "echoing-channel",
            gain: (fight, owner, t) => { const a = next(fight, owner, t); return a ? scoreOf(fight, owner, { action: { kind: "heal", formula: small }, targets: [a] }) : -99; },
            then: (fight, owner, t) => { const a = next(fight, owner, t); if (a) heal(fight, owner, a, rollFormula(small, fight.rng), "echoing-channel"); },
        });
    }
    if (has("ebb-and-flow")) {
        // ebb-and-flow.json (14th), 1 action: the same Heal harms a creature vitality hurts: the undead, and with Divine Castigation the opposed sanctity.
        const burns = (f) => (hasTrait(f, "undead") ? "vitality" : has("divine-castigation") && hasTrait(f, opposed) ? "spirit" : null);
        const smite = (f) => ({ id: "ebb-and-flow", feature: "ebb-and-flow", kind: "save", dc, save: "fortitude", basic: true, damage: `${small}+${8 * r}`, type: burns(f), area: { type: "single" }, traits: ["vitality"] });
        const foe = (fight, owner) => foesOf(fight, owner).filter((f) => isUp(f) && burns(f) && distance(owner, f) <= 30)[0];
        out.push({
            id: "ebb-and-flow",
            gain: (fight, owner) => { const f = foe(fight, owner); return f ? scoreOf(fight, owner, { action: smite(f), targets: [f] }) : -99; },
            then: (fight, owner) => { const f = foe(fight, owner); if (f) saveAction(fight, owner, { action: smite(f), targets: [f] }); },
        });
    }
    return out;
}

/** directed-channel.json (4th): the creatures a 60-foot cone catches, aimed at each in turn; the fullest. */
export function directed(fight, actor, list) {
    const cones = list.filter((a) => a !== actor).map((aim) => list.filter((a) => a !== actor && inArea({ type: "cone", from: actor, toward: aim.position, size: 60 }, a)));
    return cones.sort((a, b) => b.length - a.length)[0] ?? [];
}

/** The 3-action Harm as a 60-foot cone (Directed Channel), or an emanation that leaves one's friends out (Selective Energy). */
export function harmArea({ r, harmDie, has, fast }) {
    const harm = { id: `harm-${r}-area`, feature: "harm", kind: "save", dc: "spell", save: "fortitude", basic: true, damage: `${r}${harmDie}`, type: "void", area: { type: "cone", size: 60 }, traits: ["manipulate", "void"] };
    const caught = (fight, owner) => {
        const foes = foesOf(fight, owner).filter((f) => isUp(f) && !hasTrait(f, "undead", "construct"));
        return has("directed-channel") ? directed(fight, owner, foes) : foes.filter((f) => distance(owner, f) <= 30);
    };
    return {
        id: harm.id, name: "Harm (area)", kind: "custom", cost: fast ? 2 : 3, spell: true, rank: r, traits: ["manipulate", "void"], resource: { slot: r }, feature: "harm",
        candidates: (fight, owner) => { const t = caught(fight, owner); return t.length >= 2 ? [{ targets: t }] : []; },
        score: (fight, owner, cand, state) => cand.targets.reduce((s, f) => s + scoreOf(fight, owner, { action: harm, targets: [f] }, state), 0),
        run: (fight, owner, choice) => saveAction(fight, owner, { action: harm, targets: choice.targets.filter(isUp) }),
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Reactions, emblazons and what lasts                                                              */
/* ------------------------------------------------------------------------------------------------ */

/** Creatures whose home is another plane (Banishment). */
const ELSEWHERE = ["celestial", "fiend", "monitor", "elemental", "astral", "dream", "ethereal", "shadow"];

export function extraPlugin(cfg) {
    const { has, level, harmDie, weapon, shielded } = cfg;
    const rank = Math.ceil(level / 2);
    const drop = (c, ...slugs) => { c.effects = c.effects.filter((e) => !slugs.includes(e.slug)); };
    const antimagicShield = has("emblazon-antimagic") && shielded;
    return {
        id: "cleric-extras",
        on: {
            encounterStart: ({ owner }) => { Object.assign(owner.memory, { sapped: new Set(), antimagic: has("emblazon-antimagic") && !shielded, remediated: false, fallen: new Set(), warded: 0 }); },
            turnStart: ({ fight, owner, actor }) => {
                if (actor === owner) owner.memory.warded = 0;
                // resurrectionist.json (16th): fast healing 5 for a minute.
                if (actor.effects.some((e) => e.slug === "resurrectionist" && e.source === owner.id) && actor.hp > 0) heal(fight, owner, actor, 5, "resurrectionist");
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                if (actor === owner) {
                    // deitys-protection.json (14th): a domain spell, and resistance to all damage of its rank to the next turn.
                    if (has("deitys-protection") && action.domain && action.resource?.focus) owner.memory.warded = action.rank ?? rank;
                    return;
                }
                if (actor.side === owner.side || !isSpellAction(action)) return;
                // emblazon-antimagic.json (12th), the shield: its bonus to saves against magic while it is raised.
                if (antimagicShield && owner.effects.some((e) => e.shieldRaised)) addEffect(owner, { slug: "emblazon-antimagic", feature: "emblazon-antimagic", modifiers: [{ domains: ["saving-throw"], value: 2, type: "circumstance" }] }, owner.id);
                // divine-rebuttal.json (6th), a reaction: a foe beside the cleric asks an ally for a save: a Strike that hits gives the party +2 to it, +3 on a critical hit.
                const asked = action.save && (choice?.targets ?? []).some((t) => t && t !== owner && t.side === owner.side);
                if (!has("divine-rebuttal") || !cfg.martial || !asked || distance(owner, actor) > (weapon.reach ?? 5) || !react(owner)) return;
                const r = strike(fight, owner, { action: { ...weapon, feature: "divine-rebuttal" }, targets: [actor] }, { attacksMade: 0, reaction: true });
                if (!(r?.degree >= SUCCESS)) return;
                for (const a of alliesOf(fight, owner, false)) addEffect(a, { slug: "divine-rebuttal", feature: "divine-rebuttal", modifiers: [{ domains: ["saving-throw"], value: r.degree === CRITICAL_SUCCESS ? 3 : 2, type: "circumstance" }] }, owner.id);
            },
            actionEnd: ({ fight, owner, actor, action }) => {
                drop(owner, "emblazon-antimagic");
                for (const a of fight.combatants) if (a.side === owner.side) drop(a, "divine-rebuttal");
                // remediate.json (16th), free, once an hour: the 3-action Heal of the font counteracts a divine effect as well.
                if (actor !== owner || !has("remediate") || owner.memory.remediated || !/^heal-\d+-area$/.test(action.id) || action.resource?.slot !== cfg.top) return;
                const best = dispellable(fight, owner, { full: true }).filter((t) => t.tradition === "divine").sort((a, b) => b.worth - a.worth)[0];
                if (!best) return;
                owner.memory.remediated = true;
                counteractOne(fight, owner, best, { modifier: cfg.spellAttack, rank: cfg.top });
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                if (actor !== owner) return;
                // rebounding-smite.json (16th), a reaction: Channel Smite misses: the Harm goes to another creature beside the cleric.
                if (has("rebounding-smite") && /^channel-smite/.test(action.id) && degree <= FAILURE && !owner.reactionUsed) {
                    const other = foesOf(fight, owner).filter((f) => isUp(f) && f !== target && distance(owner, f) <= 5)[0];
                    if (other && react(owner)) saveAction(fight, owner, { action: { id: "rebounding-smite", feature: "rebounding-smite", kind: "save", dc: "spell", save: "fortitude", basic: true, damage: `${action.resource.slot}${harmDie}`, type: "void" }, targets: [other] });
                }
                if (degree !== CRITICAL_SUCCESS || !isUp(target)) return;
                // emblazon-antimagic.json (12th), the weapon: a critical hit counteracts a spell on its target, and the symbol is spent.
                if (owner.memory.antimagic && counteractBest(fight, owner, { modifier: cfg.spellAttack, rank, on: target })) owner.memory.antimagic = false;
                // swift-banishment.json (14th), a reaction: a critical hit on a creature from elsewhere casts Banishment; improved (18th), with any slot of 5th rank or more, and −2 to the save.
                if (!has("swift-banishment") || !hasTrait(target, ...ELSEWHERE) || owner.reactionUsed) return;
                const better = has("improved-swift-banishment");
                const slot = better ? Object.keys(owner.slots).map(Number).filter((k) => k >= 5 && k <= 9 && owner.slots[k] > 0).sort((a, b) => a - b)[0] : owner.slots[5] > 0 && !owner.dayUsed.get("swift-banishment") ? 5 : null;
                if (!slot || !react(owner)) return;
                owner.dayUsed.set("swift-banishment", 1);
                owner.slots[slot] -= 1;
                if (better) addEffect(target, { slug: "banish-penalty", modifiers: [{ domains: ["saving-throw"], value: -2, type: "circumstance" }] }, owner.id);
                const [r] = saveAction(fight, owner, { action: { id: "swift-banishment", feature: "swift-banishment", kind: "save", dc: "spell", save: "will", incapacitation: true, rank: slot, effects: {} }, targets: [target] });
                drop(target, "banish-penalty");
                if (r?.degree === CRITICAL_SUCCESS) applyEffects(fight, owner, owner, [{ type: "condition", slug: "stunned", value: 1 }], "swift-banishment");
                if (!r || r.degree > FAILURE) return;
                fight.telemetry.add(owner.seat, "contributed", target.hp + target.temp, "swift-banishment");
                knockOut(fight, target, false, owner);
            },
            beforeDamage: ({ fight, owner, actor, target, hit, physical }) => {
                if (target !== owner || !actor || actor.side === owner.side) return;
                const spare = (amount, label) => { const less = Math.min(hit.amount, amount); hit.amount -= less; if (less) fight.telemetry.add(owner.seat, "mitigated", less, label); };
                const a = actor.acting;
                if (owner.memory.warded) spare(owner.memory.warded, "deitys-protection");
                // emblazon-antimagic.json, the shield: Shield Block against a spell's damage.
                if (antimagicShield && !physical && a && isSpellAction(a) && owner.effects.some((e) => e.shieldRaised) && hit.amount > 5 && react(owner)) spare(owner.spec.shield.hardness, "emblazon-antimagic");
                // sapping-symbol.json (12th), a reaction with the symbol raised: Religion against a melee attacker's Will: enfeebled 1, or 2 on a critical success, while it stays near.
                if (has("sapping-symbol") && a?.kind === "strike" && !isRanged(a) && owner.effects.some((e) => e.slug === "raise-symbol") && !owner.memory.sapped.has(actor.id) && react(owner)) {
                    owner.memory.sapped.add(actor.id);
                    const r = rollCheck(fight, owner, { base: cfg.religion, domains: ROLL.skill("religion"), target: actor, dcBase: 10 + actor.spec.saves.will, dcDomains: ROLL.saveDC("will") });
                    if (r.degree >= SUCCESS) applyEffects(fight, owner, actor, [{ type: "condition", slug: "enfeebled", value: r.degree === CRITICAL_SUCCESS ? 2 : 1, duration: { turns: 3, phase: "start" } }], "sapping-symbol");
                }
                // avatars-protection.json (20th), a reaction: a critical hit becomes a hit, met by the avatar's temporary Hit Points, for the 10th-rank slot.
                if (has("avatars-protection") && owner.memory.lastDegree === CRITICAL_SUCCESS && owner.slots[10] > 0 && react(owner)) {
                    owner.slots[10] -= 1;
                    spare(Math.ceil(hit.amount / 2), "avatars-protection");
                    owner.temp = Math.max(owner.temp, 30);
                }
            },
            rollJudged: ({ owner, actor, roller, degree }) => { if (roller === actor && actor.side !== owner.side) owner.memory.lastDegree = degree; },
            downed: ({ owner, target }) => {
                if (target.side !== owner.side) return;
                owner.memory.fallen?.add(target.id);
                drop(target, "resurrectionist");
            },
            healed: ({ owner, actor, target }) => {
                if (!has("resurrectionist") || actor !== owner || !owner.memory.fallen?.has(target.id) || !(target.hp > 0) || carries(target, "unconscious")) return;
                owner.memory.fallen.delete(target.id);
                addEffect(target, { slug: "resurrectionist", feature: "resurrectionist", modifiers: [], expiry: { of: owner.id, phase: "start", turns: 10 } }, owner.id);
            },
            rest: ({ owner }) => { if (has("domain-focus") && !owner.dead) owner.focus = owner.focusMax; },
        },
    };
}
