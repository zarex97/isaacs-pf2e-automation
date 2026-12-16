/**
 * The Sorcerer's feats beside its blood magic: each read from `packs/pf2e/feats/class/sorcerer/**`.
 *
 *   extraActions(cfg, actions)   their actions, and the variants they make of the Build's spells
 *   extraPlugins(cfg)            what they answer
 *   extraGate(cfg)               when the policy may take them (a number, or undefined to fall through)
 *   mutation(bloodline)          Bloodline Mutation's resistance, for the spec
 */
import { addEffect } from "../../rules/conditions.mjs";
import { halfOf } from "../../rules/dice.mjs";
import { counteractBest, counteractValue } from "../../bestiary.mjs";
import { foesOf, isRanged, isUp } from "../../engine/state.mjs";
import { threatPerAction } from "../../policy/greedy.mjs";
import { counterspellPlugin } from "../counterspell.mjs";
import { untamed } from "../druid.mjs";
import { summonPlugin, summonSpell, sustainSummon } from "../summons.mjs";

const ENERGY = ["acid", "cold", "electricity", "fire", "force", "sonic", "vitality", "void"];
const energyOf = (a) => (Array.isArray(a.damage) ? a.damage.find((d) => ENERGY.includes(d.type) && !d.persistent)?.type : null);

/** bloodline-mutation.json (20th): resistance 20 to an energy the bloodline's creatures are immune or resistant to. */
const MUTATION = { diabolic: "fire", elemental: "fire", undead: "void" };
export const mutation = (bloodline) => (MUTATION[bloodline] ? { immunities: [], weaknesses: {}, resistances: { [MUTATION[bloodline]]: 20 } } : null);

/** greater-physical-evolution.json (12th): the battle forms of the arcane and primal lists, through the Druid's own (its Untamed Form). */
const FORMS = { arcane: ["dragon-shape", "elemental-shape", "monstrosity-shape"], primal: ["ferocious-shape", "plant-shape", "dragon-shape", "elemental-shape", "monstrosity-shape"] };
export function evolved({ level, c, tradition, feats }) {
    if (!feats.has("greater-physical-evolution") || !FORMS[tradition]) return null;
    const u = untamed(level, c, new Set(FORMS[tradition]));
    const slot = Math.min(9, Math.ceil(level / 2));
    return {
        ...u,
        actions: u.actions.map((a) => (a.becomes ? { ...a, id: "greater-physical-evolution", name: `Greater Physical Evolution (${a.becomes})`, feature: "greater-physical-evolution", resource: { slot }, frequency: { per: "day", max: 1 } } : a)),
    };
}

export function extraActions({ top, slots, feats, form }, actions) {
    const out = [];
    if (feats.has("primal-evolution")) {
        // primal-evolution.json (4th): one more slot of the highest rank, for Summon Animal or Summon Plant or Fungus alone.
        slots[97] = 1;
        out.push({ ...summonSpell({ id: `primal-evolution-${top}`, name: "Summon Animal (Primal Evolution)", rank: top, traits: ["animal", "plant", "fungus"], feature: "primal-evolution" }), resource: { slot: 97 } }, sustainSummon());
    }
    if (feats.has("energy-fusion")) {
        // energy-fusion.json (10th), 1 action: with a second spell's slot of another energy, its rank more damage, the whole split evenly between the two.
        const second = actions.filter((a) => a.spell && a.resource?.slot && a.resource.slot <= 9 && energyOf(a));
        for (const a of actions) {
            const type = energyOf(a);
            if (!type || !a.spell || a.lasting || a.kind === "custom" || (a.cost ?? 2) > 2) continue;
            const other = second.filter((x) => energyOf(x) !== type).sort((x, y) => Math.abs(x.resource.slot - (top - 3)) - Math.abs(y.resource.slot - (top - 3)))[0];
            if (!other) continue;
            const r = other.resource.slot;
            const half = a.damage.filter((d) => !d.persistent).flatMap((d) => [{ ...d, formula: halfOf(d.formula) }, { ...d, formula: halfOf(d.formula), type: energyOf(other) }]);
            out.push({ ...a, damage: [...half, { formula: String(r), type: energyOf(other) }, ...a.damage.filter((d) => d.persistent)], cost: (a.cost ?? 2) + 1, shape: "energy-fusion", shapeCost: 1, fuses: r, name: `${a.name ?? a.id} [Energy Fusion]` });
        }
    }
    if (feats.has("interweave-dispel")) {
        // interweave-dispel.json (14th), 1 action: a single-target spell that hits, or is not saved against, dispels one spell on its target free, a slot spent as normal.
        for (const a of actions) {
            if (!a.spell || !["strike", "save"].includes(a.kind) || (a.area && a.area.type !== "single") || (a.cost ?? 2) > 2) continue;
            out.push({ ...a, cost: (a.cost ?? 2) + 1, shape: "interweave-dispel", shapeCost: 1, dispels: Math.max(1, top - 1), name: `${a.name ?? a.id} [Interweave Dispel]` });
        }
    }
    if (feats.has("diverting-vortex")) {
        // diverting-vortex.json (6th), 1 action, right after a non-cantrip spell: +1 status to AC against ranged weapon attacks to the next turn.
        const shooters = (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && f.spec.actions.some((a) => a.kind === "strike" && !a.spell && isRanged(a)));
        out.push({
            id: "diverting-vortex", name: "Diverting Vortex", feature: "diverting-vortex", kind: "custom", cost: 1, traits: ["sorcerer"],
            candidates: (fight, actor) => { const last = actor.memory.lastAction; return last?.spell && !last.cantrip && actor.memory.lastActionRound === fight.round && !actor.effects.some((e) => e.slug === "diverting-vortex") && shooters(fight, actor).length ? [{ targets: [] }] : []; },
            score: (fight, actor) => 0.1 * shooters(fight, actor).reduce((s, f) => s + threatPerAction(fight, f), 0),
            run: (fight, actor) => addEffect(actor, { slug: "diverting-vortex", feature: "diverting-vortex", modifiers: [], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id),
        });
    }
    if (form) out.push(...form.actions);
    return out;
}

export function extraGate({ feats, c, form }) {
    return (cand, ctx) => {
        const { fight, actor, base } = ctx;
        const a = cand.action;
        if (form?.gate) {
            const g = form.gate(cand, ctx);
            if (g !== undefined) return g;
        }
        if (a.fuses) {
            // The second slot is spent too: its own, and one more where the two share a rank.
            if ((actor.slots[a.fuses] ?? 0) < (a.resource?.slot === a.fuses ? 2 : 1)) return 0;
            return base - 0.8 * threatPerAction(fight, actor) - 2 * a.fuses * (fight.fightsLeft > 1 ? 1 : 0.4);
        }
        if (a.dispels && feats.has("interweave-dispel")) {
            if ((actor.slots[a.dispels] ?? 0) < (a.resource?.slot === a.dispels ? 2 : 1)) return 0;
            const worth = counteractValue(fight, actor, { modifier: c.spellAttack, rank: a.dispels, on: cand.targets[0] });
            return worth > 0 ? base + 0.6 * worth - 0.8 * threatPerAction(fight, actor) : 0;
        }
        return undefined;
    };
}

export function extraPlugins({ feats, c, form }) {
    const out = form ? [...form.plugins] : [];
    if (feats.has("primal-evolution")) out.push(summonPlugin());
    // counterspell-spontaneous.json (1st): a foe's spell the sorcerer knows, at the cost of a slot; reflect-spell.json (14th) turns it on its caster.
    if (feats.has("counterspell-spontaneous")) out.push(counterspellPlugin({ modifier: c.spellAttack, reflect: feats.has("reflect-spell") }));
    out.push({
        id: "sorcerer-extras",
        on: {
            actionStart: ({ owner, actor, action, choice }) => {
                if (actor === owner) {
                    owner.memory.landed = false;
                    if (action.fuses) owner.slots[action.fuses] -= 1;
                    return;
                }
                // Diverting Vortex: against a ranged weapon attack, not a spell's.
                if (action.kind === "strike" && !action.spell && isRanged(action) && choice?.targets?.includes(owner) && owner.effects.some((e) => e.slug === "diverting-vortex")) {
                    addEffect(owner, { slug: "diverting-vortex-shot", feature: "diverting-vortex", modifiers: [{ domains: ["ac"], value: 1, type: "status" }] }, owner.id);
                }
            },
            strike: ({ owner, actor, degree }) => { if (actor === owner && degree >= 2) owner.memory.landed = true; },
            save: ({ owner, actor, results }) => { if (actor === owner && results?.some((r) => r.degree <= 1)) owner.memory.landed = true; },
            actionEnd: ({ fight, owner, actor, action, choice }) => {
                owner.effects = owner.effects.filter((e) => e.slug !== "diverting-vortex-shot");
                if (actor !== owner || !action.dispels || !owner.memory.landed || (owner.slots[action.dispels] ?? 0) < 1) return;
                const target = choice.targets[0];
                if (isUp(target) && counteractBest(fight, owner, { modifier: c.spellAttack, rank: action.dispels, on: target })) owner.slots[action.dispels] -= 1;
            },
        },
    });
    return out;
}
