/**
 * Domain spells (#235): the initial and advanced focus spells of the domains the Builds take, from `spells/focus/cleric/*.json`.
 * Shared by the classes that choose a domain (Oracle: Domain Acumen and Fluency, Paradoxical Mystery).
 *
 *   domain(name, c, rank, { level, charisma, advanced, initial, key })   `{ actions, plugins }`: what the domain's spells put on a turn,
 *       and the reactions and delayed effects that answer the fight. Each costs a Focus Point.
 *
 * Read plainly: Fire Ray's burning ground and Winter Bolt's burst come at the end of the target's next turn, the ground's only if the
 * target has not left it; Fallow Field and Malignant Sustenance have nobody to act on here (no regeneration, no undead ally).
 */
import { addEffect } from "../rules/conditions.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { dealDamage, heal, strike } from "../engine/actions.mjs";
import { alliesOf, distance, foesOf, hasTrait, isUp } from "../engine/state.mjs";
import { pressureOn, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { ONE_MINUTE, castSpell, cond } from "./wizard.mjs";

/** Each domain's [initial, advanced] spell. */
export const DOMAINS = {
    cold: ["winter-bolt", null],
    death: ["deaths-call", "eradicate-undeath"],
    decay: ["withering-grasp", null],
    destruction: ["cry-of-destruction", "destructive-aura"],
    fate: ["tempt-fate", "lucky-break"],
    fire: ["fire-ray", "flame-barrier"],
    healing: ["healers-blessing", "rebuke-death"],
    lightning: ["charged-javelin", "bottle-the-storm"],
    magic: ["magics-vessel", "mystic-beacon"],
    moon: ["moonbeam", "touch-of-the-moon"],
};

const focus = { resource: { focus: 1 } };
const spellOf = (slug, name, rank, extra) => ({ id: slug, slug, name, feature: slug, kind: "custom", rank, spell: true, traits: ["concentrate", "focus"], ...focus, ...extra });
/** Pay for a reaction spell: the Focus Point and the reaction. */
function react(owner) {
    if (owner.reactionUsed || owner.focus < 1 || !isUp(owner)) return false;
    owner.reactionUsed = true;
    owner.focus -= 1;
    return true;
}
const friends = (fight, c, feet) => alliesOf(fight, c).filter((a) => isUp(a) && distance(a, c) <= feet);

const SPELLS = {
    // A spell attack, 2d6 fire a rank; but for a critical failure the target's space burns: (rank)d6 fire to who ends its turn there.
    "fire-ray": (c, rank) => ({
        actions: [{ ...castSpell("fire-ray", c, { rank, focus: true }), feature: "fire-ray" }],
        plugin: {
            strike: ({ owner, actor, action, target, degree }) => { if (actor === owner && action.slug === "fire-ray" && degree >= 1 && isUp(target)) (owner.memory.burning ??= []).push({ id: target.id, at: { ...target.position } }); },
            turnEnd: ({ fight, owner, actor }) => {
                const here = (owner.memory.burning ?? []).filter((b) => b.id === actor.id);
                if (!here.length) return;
                owner.memory.burning = owner.memory.burning.filter((b) => b.id !== actor.id);
                if (isUp(actor) && here[0].at.x === actor.position.x && here[0].at.y === actor.position.y) dealDamage(fight, { actor: owner, target: actor, byType: new Map([["fire", rollFormula(`${rank}d6`, fight.rng)]]), feature: "fire-ray" });
            },
            encounterStart: ({ owner }) => { owner.memory.burning = []; },
        },
    }),
    // A reaction: fire about to be dealt to the caster or an ally within 30 feet: resistance 15 to it (+5 every two ranks from 4th).
    "flame-barrier": (c, rank) => barrier("flame-barrier", "fire", 15 + 5 * Math.floor((rank - 4) / 2), 30),
    // A spell attack, 1d8 piercing a rank; at the end of the target's next turn (rank)d12 cold to it and all beside it.
    "winter-bolt": (c, rank) => ({
        actions: [{ ...castSpell("winter-bolt", c, { rank, focus: true }), damage: [{ formula: `${rank}d8`, type: "piercing" }], feature: "winter-bolt" }],
        plugin: {
            strike: ({ owner, actor, action, target, degree }) => { if (actor === owner && action.slug === "winter-bolt" && degree >= 2 && isUp(target)) (owner.memory.bolts ??= []).push({ id: target.id, twice: degree === 3 }); },
            turnEnd: ({ fight, owner, actor }) => {
                for (const b of (owner.memory.bolts ?? []).filter((x) => x.id === actor.id)) {
                    const cold = rollFormula(`${rank}d12`, fight.rng) * (b.twice ? 2 : 1);
                    for (const t of foesOf(fight, owner).filter((f) => isUp(f) && (f === actor || distance(f, actor) <= 5))) dealDamage(fight, { actor: owner, target: t, byType: new Map([["cold", cold]]), feature: "winter-bolt" });
                }
                owner.memory.bolts = (owner.memory.bolts ?? []).filter((x) => x.id !== actor.id);
            },
            encounterStart: ({ owner }) => { owner.memory.bolts = []; },
        },
    }),
    // A reaction: a creature within 20 feet dies: temporary Hit Points of its level and the spellcasting attribute, twice that if it was undead.
    "deaths-call": (c, rank, o) => ({
        actions: [],
        plugin: {
            died: ({ owner, target }) => {
                if (target === owner || distance(owner, target) > 20 || owner.temp >= target.level + o.key) return;
                if (react(owner)) owner.temp = Math.max(owner.temp, (target.level + o.key) * (hasTrait(target, "undead") ? 2 : 1));
            },
        },
    }),
    // A 30-foot cone, 4d12 vitality (+1d12 a rank above 4th) to the undead alone, basic Fortitude.
    "eradicate-undeath": (c, rank) => ({ actions: [{ ...castSpell("eradicate-undeath", c, { rank, focus: true }), feature: "eradicate-undeath", only: "undead" }] }),
    "withering-grasp": (c, rank) => ({ actions: [{ ...castSpell("withering-grasp", c, { rank, focus: true }), feature: "withering-grasp" }] }),
    // A 15-foot cone, 1d8 sonic a rank, basic Fortitude; d12s once the caster has dealt damage this turn.
    "cry-of-destruction": (c, rank) => ({ actions: [{ ...castSpell("cry-of-destruction", c, { rank, focus: true }), feature: "cry-of-destruction" }] }),
    // A minute: the resistances of those within 15 feet, 2 lower (2 more every two ranks).
    "destructive-aura": (c, rank) => ({
        actions: [spellOf("destructive-aura", "Destructive Aura", rank, {
            cost: 2,
            candidates: (fight, owner) => (owner.effects.some((e) => e.slug === "destructive-aura") || !foesOf(fight, owner).some((f) => isUp(f) && distance(f, owner) <= 15 && Object.keys(f.spec.iwr?.resistances ?? {}).length) ? [] : [{ targets: [owner] }]),
            score: () => 4 * (1 + Math.floor((rank - 4) / 2)),
            run: (fight, owner) => addEffect(owner, { slug: "destructive-aura", feature: "destructive-aura", ignoresResistance: [{ amount: 2 + 2 * Math.floor((rank - 4) / 2), types: "all" }], modifiers: [], expiry: { of: owner.id, phase: "start", turns: ONE_MINUTE } }, owner.id),
        })],
    }),
    // A reaction as an ally saves: +1 status (+2 at 8th), a success is critical, and so is a failure: when a success is likely.
    "tempt-fate": (c, rank) => ({
        actions: [],
        plugin: {
            rollRolled: ({ owner, roller, kind, rolled, degreeAt }) => {
                if (kind !== "save" || roller?.side !== owner.side || distance(owner, roller) > 120 || owner.reactionUsed || owner.focus < 1 || !isUp(owner)) return;
                // The caster answers before the die is seen: worth it when the ally needs less than an 8.
                const needs = [...Array(20).keys()].map((i) => i + 1).find((d) => degreeAt(d) >= 2) ?? 21;
                if (needs > 7 || !react(owner)) return;
                const die = Math.min(20, rolled.die + (rank >= 8 ? 2 : 1));
                const want = degreeAt(die) >= 2 ? 3 : 0;
                for (const d of want ? [20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10] : [1, 2, 3, 4]) if (degreeAt(d) === want) { rolled.die = d; return; }
                rolled.die = die;
            },
        },
    }),
    // A reaction: a failed save of the caster's own is rolled again, the better kept; then immune for 10 minutes.
    "lucky-break": () => ({
        actions: [],
        plugin: {
            encounterStart: ({ owner }) => { owner.memory.lucky = false; },
            rollRolled: ({ fight, owner, roller, kind, rolled, degreeAt }) => {
                if (kind !== "save" || roller !== owner || owner.memory.lucky || degreeAt(rolled.die) !== 1 || !react(owner)) return;
                owner.memory.lucky = true;
                rolled.die = Math.max(rolled.die, fight.rng.die(20));
            },
        },
    }),
    // One action: for a minute a creature within 30 feet regains 2 more Hit Points a rank from each healing spell.
    "healers-blessing": (c, rank) => ({
        actions: [spellOf("healers-blessing", "Healer's Blessing", rank, {
            cost: 1,
            candidates: (fight, owner) => friends(fight, owner, 30).filter((a) => !a.effects.some((e) => e.slug === "healers-blessing") && a.hp < 0.7 * a.maxHp).map((a) => ({ targets: [a] })),
            score: (fight, owner) => (owner.spec.actions.some((a) => a.kind === "heal" && a.resource?.slot && owner.slots[a.resource.slot] > 0) ? 1.2 * 2 * rank : 0),
            run: (fight, owner, choice) => addEffect(choice.targets[0], { slug: "healers-blessing", feature: "healers-blessing", modifiers: [], expiry: { of: owner.id, phase: "start", turns: ONE_MINUTE } }, owner.id),
        })],
        plugin: {
            actionEnd: ({ fight, owner, actor, action, choice }) => {
                if (actor.side !== owner.side || !action.spell || !(action.kind === "heal" || (action.traits ?? []).includes("healing"))) return;
                for (const t of choice?.targets ?? []) if (isUp(t) && t.effects.some((e) => e.slug === "healers-blessing" && e.source === owner.id)) heal(fight, owner, t, 2 * rank, "healers-blessing");
            },
        },
    }),
    // One to three actions, as many creatures within 20 feet: 3d6 (+1d6 a rank above 4th) each, and no Wounded from what it brings back.
    "rebuke-death": (c, rank) => ({
        actions: [1, 2, 3].map((n) => spellOf("rebuke-death", `Rebuke Death (${n})`, rank, {
            cost: n, traits: ["concentrate", "focus", "healing", "manipulate", "vitality"],
            candidates: (fight, owner) => { const hurt = alliesOf(fight, owner).filter((a) => !a.dead && a.hp < a.maxHp && distance(a, owner) <= 20).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp); return hurt.length >= n ? [{ targets: hurt.slice(0, n) }] : []; },
            score: (fight, owner, cand) => cand.targets.reduce((s, a) => s + Math.min(a.maxHp - a.hp, 3.5 * (rank - 1)) * (a.hp <= 0 ? 2.5 : a.hp < 0.35 * a.maxHp ? 1.5 : 0.4), 0),
            run: (fight, owner, choice) => {
                for (const a of choice.targets) {
                    const wounded = a.conditions.get("wounded");
                    const was = wounded?.value;
                    const down = a.hp <= 0;
                    heal(fight, owner, a, rollFormula(`${Math.max(3, rank - 1)}d6`, fight.rng), "rebuke-death");
                    if (down) was ? (a.conditions.get("wounded").value = was) : a.conditions.delete("wounded");
                }
            },
        })),
    }),
    // A spell attack, 1d6 electricity a rank and (rank) persistent; while it lasts, the target's saves against electricity −1.
    "charged-javelin": (c, rank) => ({ actions: [{ ...castSpell("charged-javelin", c, { rank, focus: true }), feature: "charged-javelin" }] }),
    // A reaction: electricity about to hurt the caster: resistance 10 (15 from 7th) to it, and what it spared thrown back for an action.
    "bottle-the-storm": (c, rank) => {
        const b = barrier("bottle-the-storm", "electricity", rank >= 7 ? 15 : 10, 0);
        const throwBack = (owner) => ({ id: "bottled-storm", kind: "strike", cost: 1, attack: c.spellAttack, damage: String(owner.memory.bottled), type: "electricity", range: 60, traits: ["attack", "ranged"], feature: "bottle-the-storm" });
        return {
            actions: [{
                id: "bottled-storm", kind: "custom", cost: 1, traits: ["attack"], feature: "bottle-the-storm",
                candidates: (fight, owner) => (owner.memory.bottled > 0 ? foesOf(fight, owner).filter((f) => isUp(f) && distance(f, owner) <= 60).map((f) => ({ targets: [f] })) : []),
                score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: throwBack(owner), targets: cand.targets }, state),
                run: (fight, owner, choice) => { const a = throwBack(owner); owner.memory.bottled = 0; strike(fight, owner, { action: a, targets: choice.targets }); },
            }],
            plugin: { ...b.plugin, encounterStart: ({ owner }) => { owner.memory.bottled = 0; } },
        };
    },
    // One action: an ally touched has +1 status to saves for a minute, and after each slot spell of the caster's resists spells by its rank.
    "magics-vessel": (c, rank) => ({
        actions: [spellOf("magics-vessel", "Magic's Vessel", rank, {
            cost: 1,
            candidates: (fight, owner) => (alliesOf(fight, owner).some((a) => a.effects.some((e) => e.slug === "magics-vessel")) ? [] : friends(fight, owner, 5).map((a) => ({ targets: [a] }))),
            score: (fight, owner, cand) => 0.08 * pressureOn(fight, cand.targets[0]),
            run: (fight, owner, choice) => addEffect(choice.targets[0], { slug: "magics-vessel", feature: "magics-vessel", modifiers: [{ domains: ["saving-throw"], value: 1, type: "status" }], expiry: { of: owner.id, phase: "start", turns: ONE_MINUTE } }, owner.id),
        })],
        plugin: {
            actionEnd: ({ fight, owner, actor, action }) => {
                if (actor !== owner || !action.spell || !action.resource?.slot) return;
                const a = alliesOf(fight, owner).find((x) => x.effects.some((e) => e.slug === "magics-vessel" && e.source === owner.id));
                if (a) owner.memory.vessel = { id: a.id, amount: action.rank, until: fight.round + 1 };
            },
            actionStart: ({ owner, actor, action }) => { if (actor.side !== owner.side) owner.memory.foeSpell = !!action.spell; },
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                const v = owner.memory.vessel;
                if (!v || v.id !== target.id || v.until < fight.round || !actor || actor.side === owner.side || !owner.memory.foeSpell) return;
                const spared = Math.min(hit.amount, v.amount);
                hit.amount -= spared;
                fight.telemetry.add(owner.seat, "mitigated", spared, "magics-vessel");
            },
            encounterStart: ({ owner }) => { owner.memory.vessel = null; },
        },
    }),
    // One action: the next damaging spell of a creature within 30 feet is a rank higher for its damage (read as one more of its dice, on the caster itself).
    "mystic-beacon": (c, rank) => ({
        actions: [spellOf("mystic-beacon", "Mystic Beacon", rank, {
            cost: 1,
            candidates: (fight, owner, state) => ((state?.actionsLeft ?? owner.actionsLeft) >= 3 && !owner.memory.beacon && owner.spec.actions.some((a) => a.spell && a.kind === "save" && a.resource?.slot && owner.slots[a.resource.slot] > 0) ? [{ targets: [owner] }] : []),
            score: (fight, owner) => 5 + 0.1 * threatPerAction(fight, owner),
            run: (fight, owner) => { owner.memory.beacon = true; },
        })],
        plugin: {
            encounterStart: ({ owner }) => { owner.memory.beacon = false; },
            turnStart: ({ owner, actor }) => { if (actor === owner) owner.memory.beacon = false; },
            actionEnd: ({ fight, owner, actor, action, choice }) => {
                if (actor !== owner || !owner.memory.beacon || !action.spell || !Array.isArray(action.damage) || !action.damage.length) return;
                owner.memory.beacon = false;
                const d = action.damage.find((x) => !x.persistent);
                if (d) for (const t of (choice?.targets ?? []).filter((x) => isUp(x) && x.side !== owner.side)) dealDamage(fight, { actor: owner, target: t, byType: new Map([[d.type, Math.ceil(rollFormula("2d6", fight.rng) / 2) /* a rank is about 2d6, half of it saved */]]), feature: "mystic-beacon" });
            },
        },
    }),
    // A spell attack, 120 feet, 2d6 fire (+1d6 a rank), silver; dazzled for a round, a minute on a critical hit.
    "moonbeam": (c, rank) => ({ actions: [{ ...castSpell("moonbeam", c, { rank, focus: true }), material: "silver", onHit: [cond("dazzled", 1, 1)], onCrit: [cond("dazzled", 1, ONE_MINUTE)], feature: "moonbeam" }] }),
    // One action, touch: an ally's phases for a minute: nothing, then +1 to attacks and +4 to damage, then that and +1 to AC and saves, then the last alone.
    "touch-of-the-moon": (c, rank) => ({
        actions: [spellOf("touch-of-the-moon", "Touch of the Moon", rank, {
            cost: 1,
            candidates: (fight, owner) => friends(fight, owner, 5).filter((a) => a !== owner && !a.effects.some((e) => e.slug === "touch-of-the-moon") && a.spec.actions.some((x) => x.kind === "strike" && !x.spell)).map((a) => ({ targets: [a] })),
            score: (fight, owner, cand) => 0.3 * threatPerAction(fight, cand.targets[0]) + 4,
            run: (fight, owner, choice) => { const t = choice.targets[0]; addEffect(t, { slug: "touch-of-the-moon", feature: "touch-of-the-moon", phase: 0, modifiers: [], expiry: { of: owner.id, phase: "start", turns: ONE_MINUTE } }, owner.id); },
        })],
        plugin: {
            turnEnd: ({ owner, actor }) => {
                const e = actor.effects.find((x) => x.slug === "touch-of-the-moon" && x.source === owner.id);
                if (!e) return;
                e.phase = (e.phase + 1) % 4;
                const strikes = [{ domains: ["attack"], value: 1, type: "status" }, { domains: ["damage"], value: 4, type: "status" }];
                const guard = [{ domains: ["ac", "saving-throw"], value: 1, type: "status" }];
                e.modifiers = [[], strikes, [...strikes, ...guard], guard][e.phase].map((m) => ({ ...m, source: owner.id, feature: "touch-of-the-moon" }));
            },
        },
    }),
};

/** A reaction that gives resistance to one type against the blow about to land. */
function barrier(slug, type, amount, reach) {
    return {
        actions: [],
        plugin: {
            beforeDamage: ({ fight, owner, target, hit, byType }) => {
                if (target !== owner && (target.side !== owner.side || distance(owner, target) > reach)) return;
                const dealt = Math.min(hit.amount, byType?.get?.(type) ?? 0);
                if (dealt < Math.min(8, amount / 2) || !react(owner)) return;
                const spared = Math.min(dealt, amount);
                hit.amount -= spared;
                if (slug === "bottle-the-storm") owner.memory.bottled = spared;
                fight.telemetry.add(owner.seat, "mitigated", spared, slug);
            },
        },
    };
}

export function domain(name, c, rank, { advanced = false, initial = true, key = 4 } = {}) {
    const actions = [];
    const plugins = [];
    const [first, second] = DOMAINS[name] ?? [];
    for (const slug of [initial ? first : null, advanced && rank >= 4 ? second : null]) {
        const made = slug && SPELLS[slug]?.(c, rank, { key });
        if (!made) continue;
        actions.push(...made.actions);
        if (made.plugin) plugins.push({ id: `domain-${slug}`, on: made.plugin });
    }
    return { actions, plugins };
}
