/**
 * The Wizard's feats beside the Default's, and its two class archetypes (Slot −1): the Runelord's seven sins and the War Mage. Each read
 * from `packs/pf2e/feats/class/wizard/**`, `class-features/{runelord,war-magic,<sin>}.json` and the sins' own school spells
 * (`spells/focus/wizard/*.json`).
 *
 *   SINS                              the sins as schools: curriculum, school spell, and the spells their anathema forbids
 *   extraActions(cfg)                 the feats' actions
 *   combinations(c, slots)            Spell Combination's merged spells
 *   sinSpell(slug, c, rank)           a sin's school spell as an action (null for a reaction)
 *   extraPlugins(cfg)                 what answers the fight
 */
import { addEffect } from "../../rules/conditions.mjs";
import { rollFormula } from "../../rules/dice.mjs";
import { SUCCESS } from "../../rules/degree.mjs";
import { DOMAINS } from "../../rules/modifiers.mjs";
import { dealDamage, saveAction, traitsOf } from "../../engine/actions.mjs";
import { alliesOf, distance, foesOf, isUp } from "../../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { levelDC } from "../inventor/core.mjs";
import { checkOddsOf, rollCheck } from "../paizo.mjs";
import { summonPlugin, summonSpell, sustainSummon } from "../summons.mjs";
import { castSpell } from "../wizard.mjs";

const ELEMENTAL = ["breathe-fire", "acid-grip", "fireball", "lightning-bolt", "howling-blizzard", "chain-lightning", "eclipse-burst", "arctic-rift", "desiccate", "falling-stars", "cataclysm", "electric-arc"];
const MENTAL = ["fear", "vision-of-death", "wave-of-despair"];

/** Each sin (class-features/<sin>.json): as a school, with `avoid`: what its anathema forbids among the arcane line's spells. */
export const SINS = {
    envy: { feature: "envy", prefer: ["control", "blast"], focus: "cutting-eye", avoid: [...ELEMENTAL, "massacre"], curriculum: { 5: "grisly-growths", 6: "grisly-growths", 7: "grisly-growths", 8: "grisly-growths", 9: "detonate-magic" } },
    gluttony: { feature: "gluttony", prefer: ["blast", "control"], focus: "all-encompassing-hunger", avoid: MENTAL,
        curriculum: { 1: "grim-tendrils", 2: "grim-tendrils", 3: "vampiric-feast", 4: "vampiric-maiden", 5: "slither", 6: "vampiric-exsanguination", 7: "devouring-void", 8: "desiccate", 9: "massacre" } },
    greed: { feature: "greed", prefer: ["blast", "control"], focus: "precious-gleam", avoid: MENTAL, curriculum: { 5: "impaling-spike", 6: "impaling-spike", 7: "impaling-spike", 8: "impaling-spike", 9: "impaling-spike" } },
    lust: { feature: "lust", prefer: ["control", "blast"], focus: "hearts-hook", avoid: ["massacre", "eclipse-burst"], curriculum: {} },
    pride: { feature: "pride", prefer: ["control", "blast"], focus: "crescent-scepter", avoid: [],
        curriculum: { 1: "dizzying-colors", 2: "dizzying-colors", 3: "dizzying-colors", 4: "vision-of-death", 5: "vision-of-death", 6: "phantasmal-calamity", 7: "phantasmal-calamity", 8: "phantasmal-calamity", 9: "phantasmal-calamity" } },
    sloth: { feature: "sloth", prefer: ["control", "blast"], focus: null, avoid: ELEMENTAL, curriculum: { 3: "slow", 4: "slow", 5: "slow", 6: "slow", 7: "indolent-haze", 8: "indolent-haze", 9: "indolent-haze" } },
    wrath: { feature: "wrath", prefer: ["blast", "control"], focus: "vengeful-glare", avoid: ["haste"],
        curriculum: { 1: "force-barrage", 2: "blistering-invective", 3: "fireball", 4: "ice-storm", 5: "howling-blizzard", 6: "disintegrate", 7: "eclipse-burst", 8: "earthquake", 9: "falling-stars" } },
};

const single = (list) => list.map((t) => ({ targets: [t] }));
const near = (fight, c, feet) => foesOf(fight, c).filter((f) => isUp(f) && distance(c, f) <= feet);
const FOCUS = { resource: { focus: 1 }, spell: true };
const ARCANE_CREATURES = ["beast", "construct", "dragon", "elemental", "magical"];

/** A sin's school spell, and the runelords' advanced one, as an action; a reaction (Cutting Eye) is the plugin's. */
export function sinSpell(slug, c, rank) {
    switch (slug) {
        // 1 action, 30 feet, 1d4 cold or fire a rank, basic Fortitude; a creature already hurt this turn also takes its rank, persistent.
        case "vengeful-glare": {
            const glare = { id: "vengeful-glare", kind: "save", dc: "spell", save: "fortitude", basic: true, damage: [{ formula: `${rank}d4`, type: "fire" }], area: { type: "single" }, range: 30, traits: ["fire", "focus", "wizard"], rank, spell: true };
            return { ...glare, name: "Vengeful Glare", feature: "vengeful-glare", cost: 1, ...FOCUS };
        }
        // 1 action, 30 feet, 1d6 void a rank, basic Fortitude; a kill is temporary Hit Points of the damage.
        case "all-encompassing-hunger":
            return { id: slug, name: "All-Encompassing Hunger", feature: slug, kind: "save", cost: 1, rank, dc: "spell", save: "fortitude", basic: true, damage: [{ formula: `${rank}d6`, type: "void" }], area: { type: "single" }, range: 30, traits: ["concentrate", "focus", "void", "wizard"], ...FOCUS };
        // 1 action, 60 feet: a weapon's next hit before the next turn: 1d6 a rank more, in cold iron or silver.
        case "precious-gleam":
            return {
                id: slug, name: "Precious Gleam", feature: slug, kind: "custom", cost: 1, rank, traits: ["concentrate", "focus", "manipulate", "wizard"], ...FOCUS,
                candidates: (fight, owner) => single(alliesOf(fight, owner, false).filter((a) => isUp(a) && distance(a, owner) <= 60 && !a.effects.some((e) => e.slug === slug) && a.spec.actions.some((x) => x.kind === "strike" && !x.spell))),
                score: () => 3.5 * rank * 0.8,
                run: (fight, owner, choice) => addEffect(choice.targets[0], { slug, feature: slug, extraDamage: [{ damage: `${rank}d6`, type: "piercing" }], damageTags: ["silver", "cold-iron"], modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id),
            };
        // 2 actions, 120 feet, two creatures, Will: a failure spends its next first action going to the other, with no reactions; a critical failure, all its actions.
        case "hearts-hook":
            return { id: slug, name: "Heart's Hook", feature: slug, kind: "save", cost: 2, rank, dc: "spell", save: "will", area: { type: "burst", size: 120, maxTargets: 2 }, range: 120, traits: ["concentrate", "focus", "manipulate", "mental", "wizard"], ...FOCUS,
                effects: { failure: [{ type: "condition", slug: "stunned", value: 1 }], criticalFailure: [{ type: "condition", slug: "stunned", value: 3 }] } };
        // 1 action, to the next turn: who attacks the caster saves first (Will): frightened 1 on a success, 2 on a failure.
        case "crescent-scepter":
            return {
                id: slug, name: "Crescent Scepter", feature: slug, kind: "custom", cost: 1, rank, traits: ["emotion", "fear", "focus", "mental", "visual", "wizard"], ...FOCUS,
                candidates: (fight, owner) => (near(fight, owner, 30).length && !owner.effects.some((e) => e.slug === slug) ? [{ targets: [owner] }] : []),
                score: (fight, owner) => 0.25 * near(fight, owner, 30).slice(0, 2).reduce((s, f) => s + effectValue(fight, owner, f, { type: "condition", slug: "frightened", value: 1 }), 0),
                run: (fight, owner) => addEffect(owner, { slug, feature: slug, modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id),
            };
        // 2 actions, a minute: the caster's and its allies' spells cast within 15 feet of it deal their rank more; a foe casting there takes (rank)d6 force, basic Reflex.
        case "personal-runewell":
            return {
                id: slug, name: "Personal Runewell", feature: slug, kind: "custom", cost: 2, rank, traits: ["arcane", "concentrate", "focus", "force", "manipulate", "wizard"], ...FOCUS,
                candidates: (fight, owner) => (owner.memory.runewell ? [] : [{ targets: [] }]),
                score: (fight, owner) => 2.5 * rank * (owner.spec.actions.some((a) => a.spell && a.resource?.slot && Array.isArray(a.damage) && owner.slots[a.resource.slot] > 0) ? 1 : 0.3),
                run: (fight, owner) => { owner.memory.runewell = { at: { ...owner.position }, until: fight.round + 10 }; },
            };
        default: return null;
    }
}

/** Spell Combination (20th): a slot of each rank from 3rd holds two spells two ranks lower in one casting: Thunderstrike and Acid Grip, Reflex both, at one creature. */
export function combinations(c, slots) {
    return Object.keys(slots).map(Number).filter((r) => r >= 3 && r <= 9 && slots[r] > 0).map((r) => {
        const [a, b] = [castSpell("thunderstrike", c, { rank: r - 2 }), castSpell("acid-grip", c, { rank: r - 2 })];
        const merge = (k) => [...(a.effects?.[k] ?? []), ...(b.effects?.[k] ?? [])];
        return {
            ...a, id: `spell-combination-${r}`, name: `Thunderstrike and Acid Grip (${r})`, slug: "spell-combination", feature: "spell-combination", rank: r, cantrip: false, resource: { slot: r }, frequency: { per: "day", max: 1 },
            damage: [...a.damage, ...b.damage], effects: { success: merge("success"), failure: merge("failure"), criticalFailure: merge("criticalFailure") },
        };
    });
}

export function extraActions(cfg) {
    const f = cfg.feats;
    const { c, slots } = cfg;
    const out = [];
    if (f.has("spell-combination")) out.push(...combinations(c, slots));
    if (f.has("explosive-arrival") && cfg.summonRank) {
        // explosive-arrival.json (6th), free: the summoned creature appears in a burst: 1d4 fire a rank to each creature within 10 feet of it.
        const r = cfg.summonRank;
        const spell = summonSpell({ id: `summon-construct-${r}`, name: "Summon Construct", rank: r, traits: ["construct", "animal"], feature: "explosive-arrival" });
        out.push({
            ...spell, frequency: { per: "day", max: 1 },
            run: (fight, owner) => {
                spell.run(fight, owner);
                const made = fight.combatants.findLast((x) => x.spec.companionOf === owner.id && x.summonLife != null);
                if (made) for (const t of near(fight, made, 10)) dealDamage(fight, { actor: owner, target: t, byType: new Map([["fire", rollFormula(`${r}d4`, fight.rng)]]), feature: "explosive-arrival" });
            },
        }, sustainSummon());
    }
    if (f.has("knowledge-is-power-wizard")) {
        // knowledge-is-power-wizard.json (8th): Recall Knowledge, 1 action, Arcana against its level's DC: a critical success: −1 circumstance to its AC and saves the next time it defends (each ally's too), and to its next attack.
        const base = cfg.arcana;
        const known = (t) => (ARCANE_CREATURES.some((x) => (t.spec.traits ?? []).includes(x)) ? 0 : 5);
        const open = { domains: ["ac", "saving-throw", "attack"], value: -1, type: "circumstance" };
        out.push({
            id: "recall-knowledge", name: "Recall Knowledge", kind: "custom", cost: 1, traits: ["concentrate", "secret"], feature: "knowledge-is-power-wizard",
            candidates: (fight, owner) => single(near(fight, owner, 60).filter((t) => !owner.memory.recalled?.has(t.id))),
            score: (fight, owner, cand) => { const t = cand.targets[0]; const p = checkOddsOf(owner, { base, domains: DOMAINS.skill("arcana"), dcBase: levelDC(t.level) + known(t) }); return p[3] * 0.05 * 3 * (2 * threatPerAction(fight, owner) + threatPerAction(fight, t)); },
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                const r = rollCheck(fight, owner, { base, domains: DOMAINS.skill("arcana"), dcBase: levelDC(t.level) + known(t) });
                (owner.memory.recalled ??= new Set()).add(t.id);
                if (r.degree === 3) addEffect(t, { slug: "knowledge-is-power", feature: "knowledge-is-power-wizard", modifiers: [open], expiry: { of: owner.id, phase: "start", turns: 2 } }, owner.id);
            },
        });
    }
    if (f.has("spellbinding-speech")) {
        // spellbinding-speech.json (8th), 1 action, 30 feet: Arcana against its Will DC: no reactions to the caster's next turn; once a day each.
        const odds = (owner, t) => checkOddsOf(owner, { base: cfg.arcana, domains: DOMAINS.skill("arcana"), target: t, dcBase: 10 + (t.spec.saves?.will ?? 0), dcDomains: DOMAINS.saveDC("will") });
        out.push({
            id: "spellbinding-speech", name: "Spellbinding Speech", kind: "custom", cost: 1, traits: ["arcane", "auditory", "linguistic", "mental"], feature: "spellbinding-speech",
            candidates: (fight, owner) => single(near(fight, owner, 30).filter((t) => !t.immuneTo.has("spellbinding-speech") && !t.reactionUsed && (t.spec.reactions ?? []).length)),
            score: (fight, owner, cand) => { const p = odds(owner, cand.targets[0]); return (p[2] + p[3]) * 0.5 * threatPerAction(fight, cand.targets[0]); },
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                t.immuneTo.add("spellbinding-speech");
                const r = rollCheck(fight, owner, { base: cfg.arcana, domains: DOMAINS.skill("arcana"), target: t, dcBase: 10 + (t.spec.saves?.will ?? 0), dcDomains: DOMAINS.saveDC("will") });
                if (r.degree >= SUCCESS) addEffect(t, { slug: "spellbound", feature: "spellbinding-speech", modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
            },
        });
    }
    if (f.has("shared-focus")) {
        // shared-focus.json (10th), 1 action, 30 feet: an ally with a focus pool has a Focus Point more to the caster's next turn; once a day each.
        out.push({
            id: "shared-focus", name: "Shared Focus", kind: "custom", cost: 1, traits: ["concentrate", "wizard"], feature: "shared-focus",
            candidates: (fight, owner) => single(alliesOf(fight, owner, false).filter((a) => isUp(a) && a.focusMax > 0 && a.focus < 1 && distance(a, owner) <= 30 && !a.dayUsed?.get("shared-focus") && a.hp < 0.7 * a.maxHp)),
            score: (fight, owner, cand) => Math.max(0, ...cand.targets[0].spec.actions.filter((x) => x.resource?.focus && x.candidates).flatMap((x) => x.candidates(fight, cand.targets[0], { actionsLeft: 3 }).map((k) => scoreOf(fight, cand.targets[0], { ...k, action: x }, { actionsLeft: 3, attacksMade: 0 })))) * 0.6,
            run: (fight, owner, choice) => { const a = choice.targets[0]; a.dayUsed.set("shared-focus", 1); a.focus += 1; owner.memory.lentFocus = a.id; },
        });
    }
    return out;
}

export function extraPlugins(cfg) {
    const f = cfg.feats;
    const { focus, rank } = cfg;
    const drop = (c, ...slugs) => { c.effects = c.effects.filter((e) => !slugs.includes(e.slug)); };
    const out = f.has("explosive-arrival") && cfg.summonRank ? [summonPlugin()] : [];
    out.push({
        id: "wizard-extras",
        on: {
            encounterStart: ({ owner }) => { Object.assign(owner.memory, { runewell: null, recalled: new Set(), lentFocus: null, hurt: new Set() }); },
            turnStart: ({ fight, owner, actor }) => {
                if (actor !== owner) return;
                owner.memory.hurt = new Set();
                // Shared Focus: lost at the caster's next turn, spent or not.
                const a = owner.memory.lentFocus && fight.byId.get(owner.memory.lentFocus);
                if (a && a.focus > 0) a.focus -= 1;
                owner.memory.lentFocus = null;
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                if (actor.side === owner.side) return;
                const well = owner.memory.runewell;
                // The runewell answers a foe that casts in it.
                if (well && well.until > fight.round && action.spell && isUp(owner) && distance(actor, { position: well.at, spec: {} }) <= 15) {
                    saveAction(fight, owner, { action: { id: "personal-runewell", feature: "personal-runewell", kind: "save", dc: "spell", save: "reflex", basic: true, damage: [{ formula: `${rank}d6`, type: "force" }] }, targets: [actor] });
                }
                if (!choice?.targets?.includes(owner) || !isUp(owner)) return;
                // cutting-eye.json, a reaction: the target of an attack or a spell's save: +2 circumstance to AC or the save, and never off-guard to it.
                const attacked = action.kind === "strike" || traitsOf(action).has("attack");
                if (focus === "cutting-eye" && owner.focus > 0 && !owner.reactionUsed && (attacked || (action.spell && action.kind === "save"))) {
                    owner.focus -= 1;
                    owner.reactionUsed = true;
                    addEffect(owner, { slug: "cutting-eye", feature: "cutting-eye", modifiers: [{ domains: attacked ? ["ac"] : ["saving-throw"], value: 2, type: "circumstance" }] }, owner.id);
                }
                // Crescent Scepter: who attacks saves first.
                if (attacked && owner.effects.some((e) => e.slug === "crescent-scepter")) {
                    const scare = (value) => [{ type: "condition", slug: "frightened", value }];
                    saveAction(fight, owner, { action: { id: "crescent-scepter", feature: "crescent-scepter", kind: "save", dc: "spell", save: "will", effects: { success: scare(1), failure: scare(2), criticalFailure: scare(2) } }, targets: [actor] });
                }
            },
            // Spellbinding Speech: no reactions while it lasts.
            reacting: ({ actor, reaction }) => { if (actor.effects.some((e) => e.slug === "spellbound")) reaction.cancelled = true; },
            strike: ({ actor, degree, owner }) => {
                // Precious Gleam is the next hit's alone.
                if (actor.side === owner.side && degree >= SUCCESS) actor.effects = actor.effects.filter((e) => !(e.slug === "precious-gleam" && e.source === owner.id));
            },
            actionEnd: ({ owner, actor, action, choice }) => {
                drop(owner, "cutting-eye");
                // Knowledge Is Power: spent as the creature defends once, or attacks once.
                const spent = (c) => { c.effects = c.effects.filter((e) => !(e.slug === "knowledge-is-power" && e.source === owner.id)); };
                if (actor.side === owner.side && action.id !== "recall-knowledge" && (action.spell || action.kind === "strike")) for (const t of choice?.targets ?? []) spent(t);
                if (actor.side !== owner.side && (action.kind === "strike" || action.kind === "save")) spent(actor);
                if (actor !== owner) return;
                // Vengeful Glare: a creature hurt before it this turn burns on.
                if (action.id === "vengeful-glare") for (const t of choice.targets) if (isUp(t) && owner.memory.hurtBefore?.has(t.id)) t.persistent.push({ formula: String(rank), type: "fire", source: owner.id, feature: "vengeful-glare" });
                owner.memory.hurtBefore = new Set(owner.memory.hurt);
            },
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                const well = owner.memory.runewell;
                const a = actor?.acting;
                // The runewell: the rank of a damaging spell with no duration more (three fifths of it through a save).
                if (well && well.until > fight.round && actor?.side === owner.side && target.side !== owner.side && a?.spell && !a.lasting && a.rank && distance(actor, { position: well.at, spec: {} }) <= 15) hit.amount += a.kind === "save" ? Math.ceil(0.6 * a.rank) : a.rank;
            },
            damage: ({ owner, actor, target, effective, feature }) => {
                if (actor !== owner || target.side === owner.side || effective <= 0) return;
                (owner.memory.hurt ??= new Set()).add(target.id);
                if (feature === "all-encompassing-hunger" && target.hp <= 0) owner.temp = Math.max(owner.temp, effective);
            },
        },
    });
    return out;
}
