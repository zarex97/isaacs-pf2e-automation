/**
 * The Witch's feats and lesson hexes beside the first ones written: each read from `packs/pf2e/feats/class/witch/**`,
 * `class-features/lesson-of-*.json` and the hexes' own spells (`spells/focus/*.json`).
 *
 *   extraHex(slug, c, rank)      a greater or major lesson's hex as an action (null for a reaction)
 *   extraActions(cfg)            Scatter Swarm, Patron's Presence, Rites of Convocation
 *   extraPlugin(cfg)             the reactions, the portent, the presence, and what ends when a hex does
 */
import { addCondition, addEffect, has } from "../../rules/conditions.mjs";
import { averageOf, rollFormula } from "../../rules/dice.mjs";
import { SUCCESS } from "../../rules/degree.mjs";
import { dealDamage, saveAction } from "../../engine/actions.mjs";
import { endAffliction, expose } from "../../engine/affliction.mjs";
import { saveEV } from "../../engine/ev.mjs";
import { alliesOf, distance, foesOf, hasTrait, isUp } from "../../engine/state.mjs";
import { effectValue, pressureOn, threatPerAction } from "../../policy/greedy.mjs";
import { summonPlugin, summonSpell, sustainSummon } from "../summons.mjs";
import { ONE_MINUTE, cond } from "../wizard.mjs";

const near = (fight, c, feet) => foesOf(fight, c).filter((f) => isUp(f) && distance(c, f) <= feet);
const single = (list) => list.map((t) => ({ targets: [t] }));
const HEX = { resource: { focus: 1 }, hex: true, spell: true };
/** What each tradition's summon spells call that the Roster has (Rites of Convocation). */
const SUMMONS = { arcane: ["construct", "animal"], primal: ["animal", "plant", "fungus"], divine: ["undead"], occult: ["undead"] };

/** A hex whose save leaves an affliction (Curse of Death, Mycological Malady), which lasts as long as it is Sustained. */
function afflicting({ id, name, rank, range, traits, dc, affliction, onSuccess, worth }) {
    const save = { id, feature: id, kind: "save", dc: "spell", save: "fortitude", area: { type: "single" }, effects: {}, rank, spell: true, traits };
    return {
        id, name, feature: id, kind: "custom", cost: 2, rank, range, traits: ["concentrate", "focus", "hex", "manipulate", "witch", ...traits], ...HEX,
        candidates: (fight, owner) => single(near(fight, owner, range).filter((t) => !t.immuneTo.has(id))),
        score: (fight, owner, cand) => { const { p } = saveEV(fight, owner, save, cand.targets[0]); return worth(fight, owner, cand.targets[0], p); },
        run: (fight, owner, choice) => {
            const t = choice.targets[0];
            t.immuneTo.add(id);
            const degree = expose(fight, owner, t, { ...affliction, slug: id, feature: id, save: "fortitude", dc, maxRounds: ONE_MINUTE });
            if (degree === SUCCESS) onSuccess(fight, owner, t);
        },
        sustain: { max: ONE_MINUTE, value: (fight, owner, entry) => entry.targets.filter((t) => isUp(t) && (t.afflictions ?? []).some((h) => h.affliction.slug === id)).reduce((s, t) => s + 0.5 * worth(fight, owner, t, [0, 1, 0, 0]), 0) },
    };
}

export function extraHex(slug, c, rank) {
    const base = (extra) => ({ kind: "save", dc: "spell", area: { type: "single" }, rank, ...HEX, ...extra });
    switch (slug) {
        // 2 actions, touch, Fortitude: enfeebled 1 for a round on a success; voidcap spores on a failure: enfeebled 2, then slowed 1, then stupefied 2 too.
        case "mycological-malady": {
            const worst = { slug: "enfeebled", value: 2 };
            return afflicting({
                id: slug, name: "Mycological Malady", rank, range: 5, traits: ["disease"], dc: c.spellDC,
                affliction: { name: "Voidcap Spores", traits: ["disease"], stages: [{ conditions: [worst] }, { conditions: [worst, { slug: "slowed", value: 1 }] }, { conditions: [worst, { slug: "slowed", value: 1 }, { slug: "stupefied", value: 2 }] }] },
                onSuccess: (fight, owner, t) => addCondition(t, { slug: "enfeebled", value: 1, source: owner.id, feature: slug, expiry: { of: owner.id, phase: "start", turns: 1 } }),
                worth: (fight, owner, t, p) => (p[0] * 2 + p[1]) * (effectValue(fight, owner, t, { type: "condition", slug: "enfeebled", value: 2, duration: { turns: 2 } }) + 0.5 * threatPerAction(fight, t)) + p[2] * 0.5 * effectValue(fight, owner, t, { type: "condition", slug: "enfeebled", value: 1 }),
            });
        }
        // 2 actions, 30 feet, Fortitude: (rank − 1)d6 void on a success; the curse on a failure: (rank − 1), (rank + 3), (rank + 7)d6 void, then death.
        case "curse-of-death": {
            const dice = (floor, add) => `${Math.max(floor, rank + add)}d6`;
            const stage = (formula) => ({ damage: [{ formula, type: "void" }] });
            const first = dice(4, -1);
            return afflicting({
                id: slug, name: "Curse of Death", rank, range: 30, traits: ["curse", "death", "void"], dc: c.spellDC,
                affliction: { name: "Curse of Death", traits: ["curse", "death", "void"], stages: [stage(first), stage(dice(8, 3)), stage(dice(12, 7)), { damage: [{ formula: "9999", type: "void" }] }] },
                onSuccess: (fight, owner, t) => dealDamage(fight, { actor: owner, target: t, byType: new Map([["void", rollFormula(first, fight.rng)]]), feature: slug }),
                // The first stage at once, and about a round more of it.
                worth: (fight, owner, t, p) => Math.min(t.hp, p[2] * averageOf(first) + p[1] * 2 * averageOf(first) + p[0] * 2.2 * averageOf(dice(8, 3))),
            });
        }
        // 2 actions, 30 feet, Reflex, at a creature that is bleeding, or that the witch's last action cut: 2d6 spirit (+2d6 every two ranks from 3rd) now and as it is Sustained.
        case "blood-in-the-water": {
            const bite = base({ id: slug, name: "Blood in the Water", feature: slug, cost: 2, save: "reflex", basic: true, range: 30, damage: [{ formula: `${2 + 2 * Math.max(0, Math.floor((rank - 3) / 2))}d6`, type: "spirit" }], traits: ["concentrate", "focus", "hex", "manipulate", "spirit", "witch"] });
            const bleeding = (owner) => (t) => owner.memory.slashed === t.id || t.persistent.some((p) => p.type === "bleed");
            return {
                ...bite, kind: "custom",
                candidates: (fight, owner) => single(near(fight, owner, 30).filter(bleeding(owner))),
                score: (fight, owner, cand) => 1.8 * saveEV(fight, owner, bite, cand.targets[0]).ev,
                run: (fight, owner, choice) => saveAction(fight, owner, { action: bite, targets: choice.targets }),
                sustain: { max: ONE_MINUTE, again: { ...bite, range: 500 }, target: "same" },
            };
        }
        // 2 actions, 30 feet, Fortitude: sickened 1 on a success, 2 on a failure. (The creature must have tried a Deception or Stealth check on the party: read as had.)
        case "censure-falsehoods":
            return base({ id: slug, name: "Censure Falsehoods", feature: slug, cost: 2, save: "fortitude", range: 30, traits: ["auditory", "concentrate", "focus", "hex", "manipulate", "witch"], effects: { success: [cond("sickened", 1)], failure: [cond("sickened", 2)], criticalFailure: [cond("sickened", 2)] } });
        // 2 actions, 120 feet, Will: what it will not pay, it loses: 3d8 persistent void on a success, 6d8 and drained 1 on a failure, doomed 1 too on a critical one; two creatures at 9th. (A foe in a fight is read as never paying.)
        case "over-the-coals": {
            const owed = (n) => ({ type: "persistent", formula: `${n}d8`, damageType: "void" });
            return base({ id: slug, name: "Over the Coals", feature: slug, cost: 2, save: "will", range: 120, traits: ["concentrate", "focus", "hex", "manipulate", "mental", "witch"], oncePerTarget: true, ...(rank >= 9 ? { area: { type: "burst", size: 120, maxTargets: 2 } } : {}),
                effects: { success: [owed(3)], failure: [owed(6), cond("drained", 1)], criticalFailure: [owed(6), cond("drained", 1), cond("doomed", 1)] } });
        }
        default: return null;
    }
}

export function extraActions({ feats, c, top, slots, tradition }) {
    const out = [];
    if (feats.has("scatter-swarm")) {
        // scatter-swarm.json (2nd), 1 action: a swarm the familiar shares a space with takes its weakness to area damage, as damage. (The familiar is read as able to get there.)
        const weak = (f) => f.spec.iwr?.weaknesses?.["area-damage"] ?? 0;
        out.push({
            id: "scatter-swarm", name: "Scatter Swarm", feature: "scatter-swarm", kind: "custom", cost: 1, traits: ["concentrate", "witch"],
            candidates: (fight, owner) => single(near(fight, owner, 40).filter((f) => hasTrait(f, "swarm") && weak(f) > 0)),
            score: (fight, owner, cand) => Math.min(cand.targets[0].hp, weak(cand.targets[0])),
            run: (fight, owner, choice) => dealDamage(fight, { actor: owner, target: choice.targets[0], byType: new Map([["fire", weak(choice.targets[0])]]), feature: "scatter-swarm" }),
        });
    }
    if (feats.has("patrons-presence")) {
        // patrons-presence.json (14th), 2 of the familiar's actions on a Command, once an hour: 15 feet about the familiar, Will as a foe starts its turn there: stupefied 2, or 3; Sustained by the familiar.
        out.push({
            id: "patrons-presence", name: "Patron's Presence", feature: "patrons-presence", kind: "custom", cost: 1, traits: ["auditory", "concentrate"], frequency: { per: "encounter", max: 1 },
            candidates: (fight, owner) => (near(fight, owner, 60).some((f) => f.spec.actions.some((a) => a.spell)) ? [{ targets: [] }] : []),
            score: (fight, owner) => 0.3 * near(fight, owner, 60).filter((f) => f.spec.actions.some((a) => a.spell)).slice(0, 3).reduce((s, f) => s + effectValue(fight, owner, f, { type: "condition", slug: "enfeebled", value: 2, duration: { turns: 3 } }), 0),
            run: (fight, owner) => {
                // The familiar goes to the caster among the foes with the most company.
                const at = near(fight, owner, 60).filter((f) => f.spec.actions.some((a) => a.spell)).map((f) => ({ f, n: foesOf(fight, owner).filter((x) => distance(x, f) <= 15).length })).sort((a, b) => b.n - a.n)[0].f;
                owner.memory.presence = { at: { ...at.position }, until: fight.round + ONE_MINUTE };
            },
        });
    }
    if (feats.has("rites-of-convocation")) {
        // rites-of-convocation.json (4th): one prepared spell is a summon of the tradition: here of the rank under the highest.
        const r = Math.max(1, top - 1);
        if (slots[r] > 0) out.push({ ...summonSpell({ id: `rites-of-convocation-${r}`, name: "Summon (Rites of Convocation)", rank: r, traits: SUMMONS[tradition], feature: "rites-of-convocation" }), frequency: { per: "day", max: 1 } }, sustainSummon());
    }
    return out;
}

const PORTENT = ["acid", "bludgeoning", "bludgeoning", "cold", "electricity", "fire", "mental", "piercing", "piercing", "poison", "slashing", "slashing"];

export function extraPlugin({ feats, hexes, level, rank }) {
    const spend = (owner, focus = 0) => {
        if (owner.reactionUsed || !isUp(owner) || owner.focus < focus) return false;
        owner.reactionUsed = true;
        owner.focus -= focus;
        return true;
    };
    const plugin = {
        id: "witch-extras",
        on: {
            encounterStart: ({ owner }) => { Object.assign(owner.memory, { presence: null, portent: null, helpers: null }); },
            // portents-of-the-haruspex.json (4th), a reaction: a creature within 30 feet drops: a d12 names a damage type: the next of it dealt to a foe, to the end of the next turn, deals the level more.
            died: ({ fight, owner, target }) => {
                if (!feats.has("portents-of-the-haruspex") || owner.memory.portent || distance(owner, target) > 30 || !foesOf(fight, owner).some(isUp) || !spend(owner)) return;
                owner.memory.portent = { type: PORTENT[fight.rng.die(12) - 1], until: fight.round + 1 };
            },
            turnStart: ({ fight, owner, actor }) => {
                // Patron's Presence, as a foe starts its turn in it.
                const p = owner.memory.presence;
                if (!p || p.until <= fight.round || actor.side === owner.side || !isUp(actor) || !isUp(owner) || distance(actor, { position: p.at, spec: {} }) > 15 || has(actor, "stupefied")) return;
                const heavy = (value) => [{ type: "condition", slug: "stupefied", value, duration: { turns: 1, phase: "end", of: "target" } }];
                saveAction(fight, owner, { action: { id: "patrons-presence", feature: "patrons-presence", kind: "save", dc: "spell", save: "will", traits: ["mental"], effects: { failure: heavy(2), criticalFailure: heavy(3) } }, targets: [actor] });
            },
            turnEnd: ({ fight, owner, actor }) => {
                if (owner.memory.portent && actor === owner && owner.memory.portent.until <= fight.round) owner.memory.portent = null;
                // Curse of Death and Mycological Malady end when the hex does.
                if (actor !== owner) return;
                for (const f of fight.combatants) for (const held of [...(f.afflictions ?? [])]) {
                    if (held.source === owner && ["curse-of-death", "mycological-malady"].includes(held.affliction.slug) && !owner.sustaining?.some((e) => e.id === held.affliction.slug)) endAffliction(f, held);
                }
            },
            actionStart: ({ fight, owner, actor, choice }) => {
                if (actor === owner) owner.memory.slashed = null;
                // return-the-favor.json: who still had a reaction as a foe went for the witch.
                if (hexes.has("return-the-favor") && actor.side !== owner.side && choice?.targets?.includes(owner)) owner.memory.helpers = alliesOf(fight, owner, false).filter((a) => isUp(a) && !a.reactionUsed && distance(a, owner) <= 30);
            },
            actionEnd: ({ owner }) => {
                const who = owner.memory.helpers?.find((a) => a.reactionUsed && isUp(a));
                owner.memory.helpers = null;
                // A reaction: the ally that spent its own for the witch has 12 temporary Hit Points, and 4 more a rank from 4th.
                const temp = 12 + 4 * Math.max(0, rank - 3);
                if (who && who.temp < temp && spend(owner, 1)) who.temp = temp;
            },
            moved: ({ fight, owner, actor }) => {
                // sheltering-wings.json, a reaction: an ally that moves within 15 feet: the familiar rides it, and covers it (+2 circumstance to AC) to the witch's next turn.
                if (!hexes.has("sheltering-wings") || actor === owner || actor.side !== owner.side || distance(owner, actor) > 15 || pressureOn(fight, actor) <= 0 || !spend(owner, 1)) return;
                addEffect(actor, { slug: "sheltering-wings", feature: "sheltering-wings", modifiers: [{ domains: ["ac", "reflex"], value: 2, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
            },
            beforeDamage: ({ fight, owner, actor, target, hit, byType }) => {
                // Telekinetic Projectile throws what its caster picks: an edge, for a witch who wants blood.
                if (actor === owner && ((byType?.get?.("slashing") ?? 0) > 0 || owner.acting?.id?.startsWith("telekinetic-projectile"))) owner.memory.slashed = target.id;
                if (!actor || actor.side !== owner.side || target.side === owner.side) return;
                // coven-spell.json (12th), a reaction: an ally's damaging spell with no duration deals its rank more (three fifths of it through a save).
                const a = actor.acting;
                if (feats.has("coven-spell") && actor !== owner && a?.spell && !a.lasting && a.rank && distance(owner, actor) <= 30 && spend(owner)) {
                    const more = a.kind === "save" ? Math.ceil(0.6 * a.rank) : a.rank;
                    hit.amount += more;
                    fight.telemetry.add(owner.seat, "contributed", more, "coven-spell");
                }
                const p = owner.memory.portent;
                if (p && (byType?.get?.(p.type) ?? 0) > 0) {
                    owner.memory.portent = null;
                    hit.amount += level;
                    if (actor !== owner) fight.telemetry.add(owner.seat, "contributed", level, "portents-of-the-haruspex");
                }
            },
        },
    };
    return feats.has("rites-of-convocation") ? [plugin, summonPlugin()] : [plugin];
}
