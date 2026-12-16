/**
 * The Psychic's feats that answer something or stand in for an amp, each read from `feats/class/psychic/**`.
 *
 *   substituteAmps(psi, cfg)   the amps that replace a psi cantrip's own (Mental Balm, Warp Space, Inertial Barrier, Target of Psychic Ire)
 *   featActions(cfg)           Astral Tether, Impose Order, Scour the Library, the summons
 *   featPlugin(cfg)            the reactions and what follows an Unleash or a cast
 */
import { addCondition, addEffect, valueOf } from "../../rules/conditions.mjs";
import { counteractChance, rollCounteract } from "../../rules/counteract.mjs";
import { DOMAINS } from "../../rules/modifiers.mjs";
import { instancesOf } from "../../rules/damage.mjs";
import { parseFormula } from "../../rules/dice.mjs";
import { saveAction } from "../../engine/actions.mjs";
import { retreat } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, isUp } from "../../engine/state.mjs";
import { pressureOn, threatPerAction } from "../../policy/greedy.mjs";
import { rollCheck } from "../paizo.mjs";
import { levelDC } from "../inventor/core.mjs";
import { ailments, counteractAilment, liftChance } from "../removal.mjs";
import { summonPlugin, summonSpell, sustainSummon } from "../summons.mjs";
import { psiState } from "./cantrips.mjs";

const unleashed = (fight, owner) => (owner.memory.unleashedUntil ?? -1) >= fight.round;

/** Whether a psi cantrip is aimed at one creature (Target of Psychic Ire), or at allies alone (Mental Balm). */
const aimed = (a) => a.kind === "strike" || (a.kind === "save" && (a.area?.type ?? "single") === "single");

export function substituteAmps(psi, { feats, modifier, rank }) {
    const out = [];
    const plain = psi.filter((a) => a.psi && !a.amp);
    const harmful = plain.filter((a) => a.kind !== "custom" && a.damage);
    const with_ = (a, slug, extra = {}) => out.push({ ...a, ...extra, id: `${a.id}-${slug}`, name: `${a.name} [${slug}]`, resource: { focus: 1 }, amp: true, ampAs: slug });
    for (const a of harmful) {
        // inertial-barrier.json (6th): resistance to physical damage of 2 and the rank, to the next turn.
        if (feats.has("inertial-barrier")) with_(a, "inertial-barrier", { worth: (fight, actor) => 0.4 * Math.min(2 + rank, 0.3 * pressureOn(fight, actor)) * 2 });
        // target-of-psychic-ire.json (16th): a cantrip of two actions or more at one creature; a d4 a rank as each of its next 3 turns begins.
        if (feats.has("target-of-psychic-ire") && (a.cost ?? 2) >= 2 && aimed(a)) with_(a, "target-of-psychic-ire", { worth: (fight, actor, cand) => Math.min(cand.targets[0].hp, 3 * 2.5 * rank * 0.6) });
        // warp-space.json (2nd): cast as from a square up to 30 feet off: that much farther, and round what stands between.
        if (feats.has("warp-space") && a.range) with_(a, "warp-space", { range: a.range + 30, ignoresCover: true });
    }
    // mental-balm.json (2nd): on a psi cantrip for allies: +2 status to Will saves against emotion for a minute, and a counteract of what frightens or stupefies.
    const kind = plain.find((a) => a.kind === "custom" && ["psi-shield", "guidance", "ghostly-shift", "thermal-stasis"].includes(a.id));
    if (feats.has("mental-balm") && kind) {
        const ail = (fight, actor, t) => ailments(fight, actor, t, ["frightened", "stupefied"])[0];
        out.push({
            ...kind, id: "mental-balm", name: "Mental Balm", resource: { focus: 1 }, amp: true, feature: "mental-balm",
            candidates: (fight, actor) => alliesOf(fight, actor).filter((t) => isUp(t) && distance(actor, t) <= 30 && ail(fight, actor, t)).map((t) => ({ targets: [t] })),
            score: (fight, actor, cand) => { const x = ail(fight, actor, cand.targets[0]); return x ? liftChance(x, { modifier, rank }) * (x.worth ?? 0.15 * threatPerAction(fight, cand.targets[0]) * 3) : 0; },
            run: (fight, actor, choice) => {
                const t = choice.targets[0];
                addEffect(t, { slug: "mental-balm", feature: "mental-balm", modifiers: [{ domains: ["will"], value: 2, type: "status" }] }, actor.id);
                const x = ail(fight, actor, t);
                if (x) counteractAilment(fight, actor, t, x, { modifier, rank, feature: "mental-balm" });
            },
        });
    }
    return out;
}

/** A formula with each die counted as its average rounded up (Impose Order). */
function steady(formula) {
    const { dice, flat } = parseFormula(formula);
    return String(dice.reduce((s, d) => s + d.n * (d.faces / 2 + 1), 0) + flat);
}
const steadied = (a) => ({ ...a, damage: instancesOf(a.damage, a.type).map((i) => ({ ...i, formula: steady(i.formula) })) });

export function featActions({ feats, level, occultism, slots, top }) {
    const out = [];
    if (feats.has("astral-tether")) {
        // astral-tether.json (4th, 1 action), 60 feet: what an amp gives the psychic may go to the ally instead.
        out.push({
            id: "astral-tether", kind: "custom", cost: 1, traits: ["occult", "psychic"], feature: "astral-tether",
            candidates: (fight, actor) => (psiState(actor).tether ? [] : alliesOf(fight, actor, false).filter((a) => isUp(a) && !a.spec.companionOf && distance(actor, a) <= 60).sort((a, b) => pressureOn(fight, b) - pressureOn(fight, a)).slice(0, 1).map((a) => ({ targets: [a] }))),
            score: (fight, actor, cand) => (actor.focus > 0 && actor.spec.actions.some((a) => a.tempHp || a.ampAs === "inertial-barrier") ? 0.08 * pressureOn(fight, cand.targets[0]) : 0),
            run: (fight, actor, choice) => { psiState(actor).tether = choice.targets[0].id; },
        });
    }
    if (feats.has("impose-order-psychic")) {
        // impose-order-psychic.json (10th, 1 action, psyche): until the turn ends, each damage die counts as its average rounded up, half a point more.
        out.push({
            id: "impose-order", name: "Impose Order", kind: "custom", cost: 1, psycheAction: true, traits: ["fortune", "psyche", "psychic"], feature: "impose-order-psychic",
            candidates: (fight, actor, state) => ((state?.actionsLeft ?? actor.actionsLeft) >= 3 && !actor.effects.some((e) => e.slug === "impose-order") ? [{ targets: [actor] }] : []),
            // About half a point a die on the spell to come, over the creatures it catches.
            score: () => 0.5 * 2 * top * 0.7,
            run: (fight, actor) => addEffect(actor, { slug: "impose-order", feature: "impose-order-psychic", expiry: { of: actor.id, phase: "end", turns: 1 } }, actor.id),
        });
    }
    if (feats.has("scour-the-library")) {
        // scour-the-library.json (10th, 1 action, psyche): Recall Knowledge within 60 feet; +1 circumstance (+2 on a critical success) to the next attack on the creature and to AC against its next.
        out.push({
            id: "scour-the-library", kind: "custom", cost: 1, psycheAction: true, traits: ["psyche", "psychic"], feature: "scour-the-library",
            candidates: (fight, actor) => (actor.effects.some((e) => e.slug === "scour-the-library") ? [] : foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 60).sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a)).slice(0, 1).map((f) => ({ targets: [f] }))),
            score: (fight, actor) => 0.05 * (threatPerAction(fight, actor) + pressureOn(fight, actor)),
            run: (fight, actor, choice) => {
                const r = rollCheck(fight, actor, { base: occultism, domains: DOMAINS.skill("occultism"), dcBase: levelDC(choice.targets[0].level ?? level) });
                if (r.degree >= 2) addEffect(actor, { slug: "scour-the-library", feature: "scour-the-library", modifiers: [{ domains: ["attack", "ac"], value: r.degree === 3 ? 2 : 1, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
            },
        });
    }
    if (feats.has("thoughtform-summoning")) {
        // thoughtform-summoning.json (4th): the creatures the psychic summons are psychic constructs; the summons come into its repertoire for it.
        for (const r of [top, top - 1].filter((x) => x >= 1 && slots[x] > 0)) out.push(summonSpell({ id: `${r >= 5 ? "summon-entity" : "summon-undead"}-${r}`, name: r >= 5 ? "Summon Entity" : "Summon Undead", rank: r, traits: [r >= 5 ? "aberration" : "undead"], feature: "thoughtform-summoning" }));
        out.push(sustainSummon());
    }
    return out;
}

export function featPlugins(cfg) {
    const { feats, level, modifier, rank } = cfg;
    const took = (s) => feats.has(s);
    const burst = { id: "psi-burst", feature: "no", kind: "save", range: 30, dc: "spell", save: "reflex", basic: true, area: { type: "single" }, damage: [{ formula: `${Math.ceil(level / 2)}d4`, type: "bludgeoning" }] };
    /** Dark Persona's Presence (8th): 30 feet about the unleashed psychic, Will or frightened, once a creature an Unleash. */
    const presence = (fight, owner, list) => {
        const d = owner.memory.dark;
        if (!d) return;
        const fresh = list.filter((f) => isUp(f) && !d.has(f.id) && distance(owner, f) <= 30);
        if (!fresh.length) return;
        for (const f of fresh) d.set(f.id, 0);
        const fear = (v) => [{ type: "condition", slug: "frightened", value: v }];
        const results = saveAction(fight, owner, { action: { id: "dark-personas-presence", feature: "dark-personas-presence", kind: "save", dc: "spell", save: "will", traits: ["emotion", "fear", "mental"], area: { type: "emanation", size: 30 }, effects: { success: fear(1), failure: fear(2), criticalFailure: fear(3) } }, targets: fresh });
        (results ?? []).forEach((r, i) => { if (r.degree < 3) d.set(fresh[i].id, 1); });
    };
    const plugin = {
        id: "psychic-feats",
        on: {
            encounterStart: ({ owner }) => { Object.assign(owner.memory, { dark: null, cut: -1, skipped: -1, kills: [], foresaw: owner.memory.foresaw ?? false, lastDegrees: null }); },
            rest: ({ owner }) => { owner.memory.foresaw = false; },
            turnStart: ({ fight, owner }) => {
                const on = unleashed(fight, owner) && isUp(owner);
                if (took("dark-personas-presence")) {
                    if (!on) owner.memory.dark = null;
                    else {
                        owner.memory.dark ??= new Map();
                        presence(fight, owner, foesOf(fight, owner));
                        // Its fear never falls below 1 while they stay within it.
                        for (const f of foesOf(fight, owner)) if (isUp(f) && owner.memory.dark.get(f.id) && distance(owner, f) <= 30 && valueOf(f, "frightened") < 1) addCondition(f, { slug: "frightened", value: 1, source: owner.id, feature: "dark-personas-presence" });
                    }
                }
            },
            moved: ({ fight, owner, actor }) => { if (took("dark-personas-presence") && actor.side !== owner.side && unleashed(fight, owner) && isUp(owner)) presence(fight, owner, [actor]); },
            downed: ({ fight, owner, target }) => {
                // no.json (12th, reaction): an ally at 0 Hit Points within 60 feet: the psyche unleashed at once, to the end of the next turn; unleashed already, a psyche action.
                if (!took("no") || target.side !== owner.side || target === owner || target.spec.companionOf || owner.reactionUsed || !isUp(owner) || distance(owner, target) > 60) return;
                if (unleashed(fight, owner)) {
                    const f = took("psi-burst") && foesOf(fight, owner).filter((x) => isUp(x) && distance(owner, x) <= 30).sort((a, b) => a.hp - b.hp)[0];
                    if (!f) return;
                    owner.reactionUsed = true;
                    saveAction(fight, owner, { action: burst, targets: [f] });
                } else if (fight.round > (owner.memory.cooldownUntil ?? -1)) {
                    owner.reactionUsed = true;
                    owner.memory.unleashedUntil = fight.round + 1;
                    owner.memory.unleashRound = fight.round + 1;
                }
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                if (actor === owner) {
                    owner.memory.lastDegrees = [];
                    owner.memory.kills = [];
                    if (owner.effects.some((e) => e.slug === "impose-order") && action.damage && (action.kind === "save" || action.kind === "strike")) choice.action = steadied(action);
                    return;
                }
                if (actor.side === owner.side || owner.reactionUsed || !isUp(owner) || choice?.countered) return;
                // counter-thought.json (1st, reaction): a foe's mental spell, counteracted at the cost of a slot that could cast a mental one.
                if (took("counter-thought") && action.spell && (action.traits ?? []).includes("mental")) {
                    const spend = owner.spec.actions.filter((a) => a.spell && a.resource?.slot <= 10 && owner.slots[a.resource.slot] > 0 && (a.traits ?? []).includes("mental")).sort((a, b) => a.resource.slot - b.resource.slot);
                    const dc = actor.spec.spellDC ?? levelDC(actor.level ?? level);
                    const pick = spend.find((a) => counteractChance(modifier, dc, a.resource.slot, action.rank ?? 1) >= 0.35);
                    if (pick) {
                        owner.slots[pick.resource.slot] -= 1;
                        owner.reactionUsed = true;
                        if (rollCounteract(fight.rng, { modifier, dc, rank: pick.resource.slot, targetRank: action.rank ?? 1 }).success) choice.countered = true;
                        return;
                    }
                }
                // all-in-your-head.json (18th, reaction, psyche): a Will save in place of a Fortitude or Reflex one.
                if (took("all-in-your-head") && unleashed(fight, owner) && action.kind === "save" && ["fortitude", "reflex"].includes(action.save) && choice?.targets?.includes(owner)) {
                    const gain = owner.spec.saves.will - owner.spec.saves[action.save];
                    if (gain <= 0) return;
                    owner.reactionUsed = true;
                    addEffect(owner, { slug: "all-in-your-head", feature: "all-in-your-head", modifiers: [{ domains: [action.save], value: gain, type: "untyped" }] }, owner.id);
                }
            },
            save: ({ owner, actor, results }) => { if (actor === owner) (owner.memory.lastDegrees ??= []).push(...(results ?? []).map((r) => r.degree === 3)); },
            strike: ({ owner, actor, action, degree }) => { if (actor === owner && action.spell) (owner.memory.lastDegrees ??= []).push(degree === 0); },
            died: ({ owner, actor, target }) => { if (actor === owner && target.side !== owner.side && (owner.acting?.spell || owner.memory.detonating)) (owner.memory.kills ??= []).push(target); },
            actionEnd: ({ fight, owner, actor, action, choice }) => {
                if (actor !== owner) {
                    owner.effects = owner.effects.filter((e) => e.slug !== "all-in-your-head");
                    return;
                }
                const m = psiState(owner);
                const tethered = () => { const t = m.tether && fight.byId.get(m.tether); return t && isUp(t) && distance(owner, t) <= 60 ? t : owner; };
                if (action.ampAs === "inertial-barrier") addEffect(tethered(), { slug: "inertial-barrier", feature: "inertial-barrier", resistances: { physical: 2 + rank }, expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                if (action.ampAs === "target-of-psychic-ire" && choice.targets[0]) {
                    m.ire = m.ire.filter((x) => x.id !== choice.targets[0].id);
                    m.ire.push({ id: choice.targets[0].id, rank, left: 3 });
                }
                if (!action.spell) return;
                // foreseen-failure.json (12th, once a day): a spell that did nothing to anyone is seen beforehand: its slot is lost, its actions are not, for another spell.
                const d = owner.memory.lastDegrees ?? [];
                if (took("foreseen-failure") && !owner.memory.foresaw && d.length && d.every(Boolean)) {
                    owner.memory.foresaw = true;
                    owner.memory.seen = { id: action.id, round: fight.round };
                    owner.actionsLeft += action.cost ?? 2;
                }
                // cranial-detonation.json (18th, psyche, once a round): each foe a spell kills bursts, 10d6 bludgeoning within 15 feet, basic Reflex, and so on from each it kills.
                if (took("cranial-detonation") && owner.memory.kills?.length && unleashed(fight, owner) && owner.memory.cut !== fight.round) {
                    owner.memory.cut = fight.round;
                    const taken = new Set();
                    const queue = owner.memory.kills.filter((k) => !(k.spec.traits ?? []).includes("mindless"));
                    owner.memory.detonating = true;
                    while (queue.length) {
                        const from = queue.shift();
                        const caught = fight.combatants.filter((x) => isUp(x) && !taken.has(x.id) && distance(x, from) <= 15);
                        if (!caught.length) continue;
                        for (const x of caught) taken.add(x.id);
                        owner.memory.kills = [];
                        saveAction(fight, owner, { action: { id: "cranial-detonation", feature: "cranial-detonation", kind: "save", dc: "spell", save: "reflex", basic: true, damage: "10d6", type: "bludgeoning", area: { type: "emanation", size: 15 } }, targets: caught });
                        queue.push(...owner.memory.kills.filter((k) => !(k.spec.traits ?? []).includes("mindless")));
                    }
                    owner.memory.detonating = false;
                }
                owner.memory.kills = [];
                // wandering-thoughts.json (16th, free, once a round, psyche): 15 feet away in a fold of space, after a spell.
                if (took("wandering-thoughts") && unleashed(fight, owner) && owner.memory.skipped !== fight.round && isUp(owner)) {
                    const f = foesOf(fight, owner).filter(isUp).sort((a, b) => distance(owner, a) - distance(owner, b))[0];
                    if (f && distance(owner, f) <= 10) {
                        owner.memory.skipped = fight.round;
                        retreat(null, owner, f, 15);
                    }
                }
            },
        },
    };
    const out = [plugin];
    if (took("thoughtform-summoning")) {
        out.push(summonPlugin(), {
            id: "thoughtform",
            on: { actionEnd: ({ fight, owner, actor }) => {
                // Resistance to physical damage of half its level; weakness 5 to force and mental.
                if (actor === owner) for (const c of fight.combatants) if (c.spec.companionOf === owner.id && c.summonLife != null && !c.effects.some((e) => e.slug === "thoughtform")) addEffect(c, { slug: "thoughtform", feature: "thoughtform-summoning", resistances: { physical: Math.max(1, Math.floor((c.level ?? c.spec.level ?? 1) / 2)) } }, owner.id);
            } },
        });
    }
    return out;
}
