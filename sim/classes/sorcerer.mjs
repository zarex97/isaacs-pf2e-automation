/**
 * Sorcerer (Player Core 2): a spontaneous caster whose bloodline fixes its tradition. Cha key, unarmoured, at the back.
 * Every remaster bloodline is a Subclass (ten; the eight legacy bloodlines are catalogued out of scope).
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`):
 *   - class-features/sorcerer-spellcasting.json — three 1st-rank slots at 1st, then four a rank (three of a rank gained at
 *     this odd level), as the iconics' spellcasting entries read; spell-repertoire-sorcerer.json — a repertoire the size
 *     of the slots, the bloodline's sorcerous gift first at each rank; signature-spells.json — read as the role table's
 *     heightened copies;
 *   - class-features/sorcerous-potency.json — a slot spell's initial damage or healing gains a status bonus of its rank;
 *   - class-features/bloodline-*.json — each remaster bloodline's tradition, sorcerous gifts, bloodline spells (initial;
 *     advanced and greater through Advanced Bloodline (6th) and Greater Bloodline (10th), each a Focus Point, to 3) and
 *     blood magic, gained on casting a bloodline spell or a sorcerous gift from a slot;
 *   - class-features/bloodline-paragon.json — two 10th-rank spells and one 10th-rank slot at 19th;
 *   - feats/class/sorcerer/** for every feat played below; spells/** for every spell (focus spells in spells/focus);
 *   - proficiencies (spellcasting expert 7, master 15, legendary 19; Majestic Will 17) from sim/data/paizo-classes.json.
 *
 * Blood magic, as modelled: a foe-side effect lands on the spell's first target (aberrant −1 Will, demonic −1 AC,
 * diabolic and elemental fire, undead void), a self-side one on the sorcerer (angelic saves, draconic and imperial AC,
 * fey concealment) — or on the most pressed ally with Anoint Ally; hag's retributive spite answers the first creature to
 * damage it. Explosion of Power is taken instead when a foe stands within 5 feet; Reflect Harm when a foe spellcaster
 * stands and nothing else applies.
 *
 * Sustained spells in the repertoire (floating flame, implosion) are Sustained for real (engine/sustain.mjs, wizard.mjs
 * SUSTAINED), and Effortless Concentration Sustains the best of them free as each turn begins.
 *
 * Approximations: a draconic sorcerer's exemplar is arcane (Gortle: arcane is the strongest list) and an elemental one's
 * influence fire (Gortle's and the Paizo optimizers' blaster pick); blood magic damage is dealt after the spell rather than
 * combined with it before resistances (the benchmark has none); Ancestral Memories lowers its foe's saves until the end
 * of the turn rather than for the next save only; Greater Vital Evolution's two casts are one extra slot of each of the
 * two highest ranks; Echoing Spell's second cast is a refunded slot of the rank; temporary Hit Points a focus spell grants
 * (drain life, glutton's jaws) are not.
 *
 * Default lines come from the guides (majority pick; the dissent beside each Slot below):
 *   Gortle's remastered Sorcerer guide (Player Core 2): https://docs.google.com/document/d/e/2PACX-1vSlIgrilqXs6oNq38LAM2fDud096EdRyKjeOKHLoQY2PpefrRRDrlEGloSzfGoAMj562B_Elr0x6k3Q/pub
 *   RPGBOT sorcerer and bloodlines (pre-remaster, Oct 2023; where still true): https://rpgbot.net/p2/characters/classes/sorcerer/
 *   Paizo forums: "Blasting Remastered" https://paizo.com/threads/rzs6tw28, "The Most Optimized Sorcerer?"
 *     https://paizo.com/threads/rzs8im0q (Anoint Ally, Explosion of Power, Blood Rising)
 *   Archives of Nethys, remaster sorcerer feats: https://2e.aonprd.com/Feats.aspx?Traits=148
 * Bloodline tiers (Gortle): imperial 5; elemental, undead, demonic, fey 4; draconic, angelic, diabolic, hag 3; aberrant 2.
 */
import { addEffect } from "../rules/conditions.mjs";
import { halfOf } from "../rules/dice.mjs";
import { applyEffects, dealDamage, saveAction, strike } from "../engine/actions.mjs";
import { strikeEV } from "../engine/ev.mjs";
import { alliesOf, distance, foesOf, isSpellFeature, isUp } from "../engine/state.mjs";
import { pressureOn, threatPerAction } from "../policy/greedy.mjs";
import { paizoItem } from "../catalogue.mjs";
import { cantripRank, catalogueMarks, chassisFor, classFeatureSlugs, coverageOf, highestRank, primarySkill, saveAdjustmentsAt, skillModifier } from "./paizo.mjs";
import { retreat } from "../engine/grid.mjs";
import { evolved, extraActions, extraGate, extraPlugins, mutation } from "./sorcerer/extras.mjs";
import { EFFORTLESS, ONE_MINUTE, castSpell, casterPlugin, casterPolicy, cond, rounds, stupefied, withShapes } from "./wizard.mjs";
import { CANTRIPS, TRADITIONS, castable, oneAlly, penaltyWorth, repertoireActions, spellAt, spontaneousSlots } from "./casting.mjs";

/* ------------------------------------------------------------------------------------------------ */
/*  Bloodlines                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

/**
 * Each remaster bloodline (class-features/bloodline-*.json): tradition, roles in order of preference, the sorcerous
 * gifts the engine plays by rank (a gift kept as a signature spell is heightened into later ranks), the gift cantrip,
 * the bloodline spells, and its blood magic. Gifts nothing in a fight here reads (detect magic, translocate, charm,
 * suggestion, talking corpse…) are left out of the repertoire, and the table's line fills their place.
 */
const BLOODLINES = {
    // Phantom pain / vampiric feast (3rd); tentacular limbs, aberrant whispers, unusual anatomy. Eerie Veil: −1 Will.
    aberrant: { tradition: "occult", prefer: ["control", "blast"], cantrip: "daze", gifts: { 1: ["phantom-pain"], 3: ["vampiric-feast"] }, focus: [null, "aberrant-whispers", null], blood: "aberrant" },
    // Heal / holy light (3rd) / divine wrath / divine immolation / blessed boundary / divine decree; angelic halo,
    // angelic wings, celestial brand. Divine Aura: +1 status to saves.
    angelic: { tradition: "divine", prefer: ["heal", "blast"], cantrip: null, gifts: { 1: ["heal"], 3: ["holy-light"], 4: ["divine-wrath"], 5: ["divine-immolation"], 6: ["blessed-boundary"], 7: ["divine-decree"] }, focus: ["angelic-halo", null, "celestial-brand"], blood: "angelic" },
    // Caustic blast; fear / slow / divine wrath / blister / disintegrate / divine decree / canticle / implosion; glutton's
    // jaws, swamp of sloth, chthonian wrath. Corruption of Sin: −1 status to AC.
    demonic: { tradition: "divine", prefer: ["blast", "control"], cantrip: "caustic-blast", gifts: { 1: ["fear"], 3: ["slow"], 4: ["divine-wrath", "slow"], 5: ["blister", "slow"], 6: ["disintegrate", "slow"], 7: ["divine-decree", "slow"], 8: ["canticle-of-everlasting-grief", "slow"], 9: ["implosion", "slow"] }, focus: ["gluttons-jaws", "swamp-of-sloth", "chthonian-wrath"], blood: "demonic" },
    // Ignition; floating flame (2nd) / wave of despair (5th) / divine decree / falling stars (9th); diabolic edict, embrace
    // the pit, hellfire plume. Tongue of Flame: 1 fire a rank.
    diabolic: { tradition: "divine", prefer: ["blast", "control"], cantrip: "ignition", gifts: { 2: ["floating-flame"], 5: ["wave-of-despair"], 7: ["divine-decree"], 9: ["falling-stars"] }, focus: ["diabolic-edict", null, "hellfire-plume"], blood: "diabolic" },
    // Arcane exemplar: fear / haste (3rd); flurry of claws, dragon breath (force), dragon wings. Scaly Hide: +1 AC.
    draconic: { tradition: "arcane", prefer: ["blast", "control"], cantrip: null, gifts: { 1: ["fear"], 3: ["haste"] }, focus: ["flurry-of-claws", "dragon-breath", null], blood: "draconic" },
    // Fire influence: ignition; breathe fire / fireball (3rd, kept as a signature) / earthquake (8th); elemental toss,
    // elemental motion, elemental blast. Elemental Fury: 1 fire a rank.
    elemental: { tradition: "primal", prefer: ["blast", "control"], cantrip: "ignition", gifts: { 1: ["breathe-fire"], 3: ["fireball"], 4: ["fireball"], 5: ["fireball"], 8: ["earthquake"] }, focus: ["elemental-toss", null, "elemental-blast"], blood: "elemental" },
    // Visions of danger (7th); faerie dust, fey disappearance, fey glamour. Cloak of Ribbons: concealed 1 round.
    fey: { tradition: "primal", prefer: ["control", "blast"], cantrip: null, gifts: { 7: ["visions-of-danger"] }, focus: ["faerie-dust", null, null], blood: "fey" },
    // Daze; phantasmagoria (9th); jealous hex, horrific visage, you're mine. Retributive Spite.
    hag: { tradition: "occult", prefer: ["control", "blast"], cantrip: "daze", gifts: { 9: ["phantasmagoria"] }, focus: ["jealous-hex", "horrific-visage", "youre-mine"], blood: "hag" },
    // Force barrage (kept as a signature) / haste / disintegrate / implosion; ancestral memories, extend blood magic,
    // arcane countermeasure. Imperious Defense: +1 status to AC.
    imperial: { tradition: "arcane", prefer: ["blast", "control"], cantrip: null, gifts: { 1: ["force-barrage"], 2: ["force-barrage"], 3: ["haste"], 6: ["disintegrate"], 9: ["implosion"] }, focus: ["ancestral-memories", null, null], blood: "imperial" },
    // Void warp; harm (kept as a signature) / vampiric exsanguination / execute / canticle / wails of the damned;
    // undeath's blessing, drain life, grasping grave. Stolen Life: 1 void a rank.
    undead: { tradition: "divine", prefer: ["blast", "heal"], cantrip: "void-warp", gifts: { 1: ["harm"], 2: ["harm"], 3: ["harm"], 4: ["harm"], 5: ["harm"], 6: ["vampiric-exsanguination"], 7: ["execute"], 8: ["canticle-of-everlasting-grief"], 9: ["wails-of-the-damned"] }, focus: [null, "drain-life", "grasping-grave"], blood: "undead" },
};

/** The ten remaster bloodlines' feature slugs, and the legacy ones the Catalogue holds out of scope. */
const REMASTER = Object.keys(BLOODLINES);
const LEGACY = ["aesir", "genie", "harrow", "nymph", "phoenix", "psychopomp", "shadow", "wyrmblessed"];

/** Blood magic by bloodline: a foe's effect or damage (`foe`), or a buff for the sorcerer or an anointed ally (`self`). */
const BLOOD = {
    aberrant: { foe: (r) => ({ slug: "eerie-veil", modifiers: [{ domains: ["will"], value: -1, type: "status" }] }), self: () => ({ slug: "eerie-veil", modifiers: [{ domains: ["will"], value: 2, type: "status" }] }) },
    angelic: { self: () => ({ slug: "divine-aura", modifiers: [{ domains: ["saving-throw"], value: 1, type: "status" }] }) },
    demonic: { foe: () => ({ slug: "corruption-of-sin", modifiers: [{ domains: ["ac"], value: -1, type: "status" }] }) },
    diabolic: { damage: "fire" },
    draconic: { self: () => ({ slug: "scaly-hide", modifiers: [{ domains: ["ac"], value: 1, type: "status" }] }) },
    elemental: { damage: "fire" },
    fey: { self: () => ({ slug: "cloak-of-ribbons", concealed: true, modifiers: [] }) },
    hag: { spite: true },
    imperial: { self: () => ({ slug: "imperious-defense", modifiers: [{ domains: ["ac"], value: 1, type: "status" }] }) },
    undead: { damage: "void" },
};

/** Tradition → Explosion of Power's damage type (feats/class/sorcerer/level-8/explosion-of-power.json). */
const EXPLOSION_TYPE = { arcane: "force", divine: "spirit", occult: "mental", primal: "fire" };

/** A bloodline spell as an action at the focus rank, or null where nothing in it reaches a fight here. */
function bloodlineSpell(slug, c, rank) {
    const focus = { resource: { focus: 1 }, bloodline: true, granted: true };
    const read = (s, extra = {}) => ({ ...castSpell(s, c, { rank, focus: true }), ...focus, ...extra });
    switch (slug) {
        // spells/focus/aberrant-whispers.json: 1–3 actions, a 5-ft emanation +5 ft an action (read as 3 actions, 15 ft), Will;
        // stupefied 2 on a failure, confused on a critical failure (read as stupefied 3), for 1 round.
        case "aberrant-whispers":
            return { id: "aberrant-whispers", name: "Aberrant Whispers", kind: "save", cost: 3, rank, dc: "spell", save: "will", area: { type: "emanation", size: 15 },
                traits: ["auditory", "concentrate", "focus", "mental", "sorcerer"], spell: true, ...focus, effects: { failure: [stupefied(2)], criticalFailure: [stupefied(3)] } };
        // spells/focus/angelic-halo.json: 1 action, 1 minute; allies healed by the sorcerer's heal gain 2 × its rank more.
        case "angelic-halo":
            return { id: "angelic-halo", name: "Angelic Halo", kind: "custom", cost: 1, rank, traits: ["aura", "focus", "sorcerer"], spell: true, ...focus,
                candidates: (fight, actor) => (actor.effects.some((e) => e.slug === "angelic-halo") ? [] : [{ targets: [actor] }]),
                // Worth two heals' bonus while a heal slot is left and an ally is hurt.
                score: (fight, actor) => (alliesOf(fight, actor).some((a) => isUp(a) && a.hp < 0.6 * a.maxHp) && Object.entries(actor.slots).some(([r, n]) => n > 0 && Number(r) < 11) ? 4 * rank : 0),
                run: (fight, actor) => addEffect(actor, { slug: "angelic-halo", modifiers: [], expiry: { of: actor.id, phase: "start", turns: ONE_MINUTE } }, actor.id) };
        // spells/focus/celestial-brand.json: 1 action, 30 ft; +1 status to attack rolls against the target for allies for a
        // round (read as −1 status to its AC), then temporarily immune.
        case "celestial-brand":
            return { id: "celestial-brand", name: "Celestial Brand", kind: "custom", cost: 1, rank, range: 30, traits: ["curse", "focus", "holy", "sorcerer"], spell: true, ...focus,
                candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 30 && !f.immuneTo.has(`brand:${actor.id}`)).map((f) => ({ targets: [f] })),
                score: (fight, actor, cand) => penaltyWorth(fight, actor, cand.targets, { ac: 1, turns: 1 }),
                run: (fight, actor, choice) => {
                    const t = choice.targets[0];
                    t.immuneTo.add(`brand:${actor.id}`);
                    addEffect(t, { slug: "celestial-brand", feature: "celestial-brand", modifiers: [{ domains: ["ac"], value: -1, type: "status" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
                } };
        // spells/focus/gluttons-jaws.json: a spell attack, 2d6 piercing a rank (temporary Hit Points not modelled).
        case "gluttons-jaws":
            return read("gluttons-jaws");
        // spells/focus/swamp-of-sloth.json: a lasting 10-ft burst (2 actions) of difficult terrain, 1d6 poison (+1d6 per 2
        // ranks) basic Fortitude at turn end; read as one tick on cast.
        case "swamp-of-sloth":
            return { ...read("swamp-of-sloth"), cost: 2, range: 120, basic: true, area: { type: "burst", size: 10 } };
        // spells/focus/chthonian-wrath.json: a 60-ft cone, 4d6 of an energy and 4d6 of a physical type, basic Reflex.
        case "chthonian-wrath": {
            const a = read("chthonian-wrath");
            return { ...a, damage: [{ ...a.damage[0], type: "fire" }, { ...a.damage[1], type: "piercing" }] };
        }
        // spells/focus/diabolic-edict.json: 1 action, an ally gains +1 status to attack rolls for its task, for 1 round.
        case "diabolic-edict":
            return { ...oneAlly({ id: "diabolic-edict", name: "Diabolic Edict", cost: 1, rank, range: 30, traits: ["focus", "sorcerer", "unholy"], resource: { focus: 1 },
                effect: { slug: "diabolic-edict", modifiers: [{ domains: ["attack"], value: 1, type: "status" }], duration: rounds(1) } }), bloodline: true, granted: true };
        // spells/focus/hellfire-plume.json: a 10-ft-radius cylinder within 60 ft, 4d6 fire + 4d6 spirit, basic Reflex.
        case "hellfire-plume":
            return { ...read("hellfire-plume"), range: 60, area: { type: "burst", size: 10 } };
        // spells/focus/flurry-of-claws.json: two foes within 30 ft, a spell attack each (two attacks for MAP, which rises only
        // after both), 1d8 slashing + 1d4 force (arcane exemplar) a rank.
        case "flurry-of-claws": {
            const claw = { id: "flurry-of-claws", kind: "strike", attack: c.spellAttack, range: 30, traits: ["focus", "ranged", "sorcerer"],
                damage: [{ formula: `${rank}d8`, type: "slashing" }, { formula: `${rank}d4`, type: "force" }] };
            return { id: "flurry-of-claws", name: "Flurry of Claws", kind: "custom", cost: 2, rank, range: 30, traits: ["attack", "concentrate", "focus", "manipulate", "sorcerer"], spell: true, ...focus,
                candidates: (fight, actor) => {
                    const near = foesOf(fight, actor).filter((f) => distance(actor, f) <= 30);
                    return near.length ? [{ targets: near.sort((a, b) => strikeEV(fight, actor, claw, b) - strikeEV(fight, actor, claw, a)).slice(0, 2) }] : [];
                },
                score: (fight, actor, cand) => cand.targets.reduce((s, t) => s + strikeEV(fight, actor, claw, t), 0),
                run: (fight, actor, choice) => {
                    const made = actor.attacksMade;
                    for (const t of choice.targets) strike(fight, actor, { action: claw, targets: [t] }, { attacksMade: made });
                } };
        }
        // spells/focus/dragon-breath.json: a 30-ft cone, 5d6 (+2d6 a rank above 3rd), basic Reflex; force for an arcane exemplar.
        case "dragon-breath": {
            const a = read("dragon-breath");
            return { ...a, damage: a.damage.map((d) => ({ ...d, type: "force" })) };
        }
        // spells/focus/elemental-toss.json: a spell attack, 1d8 a rank of the influence's type (fire).
        case "elemental-toss": {
            const a = read("elemental-toss");
            return { ...a, damage: a.damage.map((d) => ({ ...d, type: "fire" })) };
        }
        // spells/focus/elemental-blast.json: a 10-ft burst within 30 ft (or a cone or line), 8d6 (+2d6 a rank) fire, basic Reflex.
        case "elemental-blast": {
            const a = read("elemental-blast");
            return { ...a, range: 30, basic: true, area: { type: "burst", size: 10 }, damage: a.damage.map((d) => ({ ...d, type: "fire" })) };
        }
        // spells/focus/faerie-dust.json: 1–3 actions, a 5-ft burst +5 ft an action (read as 2 actions, 10 ft), Will; no
        // reactions and −2 status to Will and Perception for 1 round on a failure, and −1 for a minute more on a critical
        // failure (read as the −2 for 3 rounds).
        case "faerie-dust": {
            const pen = (turns) => ({ type: "effect", effect: { slug: "faerie-dust", modifiers: [{ domains: ["will", "perception"], value: -2, type: "status" }], duration: rounds(turns) } });
            return { id: "faerie-dust", name: "Faerie Dust", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "will", area: { type: "burst", size: 10 },
                traits: ["concentrate", "focus", "manipulate", "mental", "sorcerer"], spell: true, ...focus, effects: { failure: [pen(1)], criticalFailure: [pen(3)] },
                worth: (fight, actor, cand) => penaltyWorth(fight, actor, cand.targets, { save: 1, turns: 1 }) };
        }
        // spells/focus/jealous-hex.json: 1 action, Will; enfeebled (the benchmark's strongest attribute is Strength) 1 / 2,
        // a new save each turn (read as 3 rounds).
        case "jealous-hex":
            return { id: "jealous-hex", name: "Jealous Hex", kind: "save", cost: 1, rank, range: 30, dc: "spell", save: "will", area: { type: "single" },
                traits: ["curse", "focus", "manipulate", "sorcerer"], spell: true, ...focus, effects: { failure: [cond("enfeebled", 1, 3)], criticalFailure: [cond("enfeebled", 2, 3)] } };
        // spells/focus/horrific-visage.json: 2 actions, a 30-ft emanation, Will; frightened 1 / 2; heightened (5th) frightened 1
        // on a success, 2 on a failure, 3 (and fleeing, not modelled) on a critical failure.
        case "horrific-visage": {
            const h = rank >= 5;
            return { id: "horrific-visage", name: "Horrific Visage", kind: "save", cost: 2, rank, dc: "spell", save: "will", area: { type: "emanation", size: 30 },
                traits: ["concentrate", "emotion", "fear", "focus", "manipulate", "mental", "sorcerer", "visual"], spell: true, ...focus,
                effects: { ...(h ? { success: [cond("frightened", 1)] } : {}), failure: [cond("frightened", h ? 2 : 1)], criticalFailure: [cond("frightened", h ? 3 : 2)] } };
        }
        // spells/focus/youre-mine.json: 2 actions, Will, incapacitation; stunned 1 on a success, stunned and one action of the
        // sorcerer's choosing on a failure (read as stunned 2), controlled for a round on a critical failure (stunned 3).
        case "youre-mine":
            return { id: "youre-mine", name: "You're Mine", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "will", area: { type: "single" }, incapacitation: true,
                traits: ["emotion", "focus", "incapacitation", "manipulate", "mental", "sorcerer"], spell: true, ...focus,
                effects: { success: [cond("stunned", 1)], failure: [cond("stunned", 2)], criticalFailure: [cond("stunned", 3)] } };
        // spells/focus/ancestral-memories.json: 1 action; an enemy within 60 ft takes −1 status (−2 at 5th, −3 at 8th) to its
        // next save against the sorcerer's spell this turn. Cast first in a turn with a two-action spell to follow.
        case "ancestral-memories": {
            const v = rank >= 8 ? 3 : rank >= 5 ? 2 : 1;
            return { id: "ancestral-memories", name: "Ancestral Memories", kind: "custom", cost: 1, rank, range: 60, traits: ["concentrate", "focus", "sorcerer"], spell: true, ...focus,
                candidates: (fight, actor, state) => {
                    if ((state.actionsLeft ?? actor.actionsLeft) < 3) return [];
                    const spells = actor.spec.actions.some((a) => a.kind === "save" && a.resource?.slot && actor.slots[a.resource.slot] > 0 && fight.allows(actor, a));
                    const foes = foesOf(fight, actor).filter((f) => distance(actor, f) <= 60);
                    return spells && foes.length ? [{ targets: [foes.reduce((a, b) => (a.hp >= b.hp ? a : b))] }] : [];
                },
                // The third action a two-action spell leaves over, spent on its save: worth a −v on that save.
                score: (fight, actor) => v * 0.15 * 2 * threatPerAction(fight, actor),
                run: (fight, actor, choice) => addEffect(choice.targets[0], { slug: "ancestral-memories", feature: "ancestral-memories", modifiers: [{ domains: ["saving-throw"], value: -v, type: "status" }], expiry: { of: actor.id, phase: "end", turns: 1 } }, actor.id) };
        }
        // spells/focus/drain-life.json: 3d4 void (+1d4 a rank), basic Fortitude (its temporary Hit Points are not modelled).
        case "drain-life":
            return read("drain-life");
        // spells/focus/grasping-grave.json: a 20-ft burst within 60 ft, 6d6 slashing (+2d6 a rank); success halves, immobilized
        // 1 round on a critical failure (−10 ft on a failure, not modelled).
        case "grasping-grave":
            return { ...read("grasping-grave"), range: 60, basic: true, effects: { criticalFailure: [cond("immobilized", 1, 1)] } };
        default:
            return null;
    }
}

/* ------------------------------------------------------------------------------------------------ */
/*  The Catalogue                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The Default line, Slot by Slot. Majority pick (Gortle's stars, the Paizo optimizers); dissent:
 *   1  widen spell — reach spell (Gortle rates them equal; blammit and RPGBOT split), blood rising (Kyle's build).
 *   2  anoint ally — propelling sorcery (Gortle 4 each).
 *   4  the tradition's evolution (Gortle 4–5; only Divine Evolution's heal slot reaches a fight) — split shot.
 *   6  advanced bloodline (Gortle, RPGBOT) — energy ward.
 *   8  explosion of power (the optimizers' core) — crossblooded evolution, bloodline resistance.
 *  10  greater bloodline — quickened casting.  12 bloodline focus — greater physical evolution.
 *  14  reflect harm — interweave dispel, blood ascendancy.  16 greater vital evolution — effortless concentration.
 *  18  echoing spell — greater crossblooded evolution, which needs the one of 8th.  20 bloodline perfection — spellshape mastery.
 */
// Re-picked from the Swaps for Band v4 (#207): 10 Quickened Casting and 12 Bloodline Resistance, over Greater Bloodline and Bloodline Focus.
const LINE = {
    1: "widen-spell", 2: "anoint-ally", 4: "evolution", 6: "advanced-bloodline", 8: "explosion-of-power", 10: "quickened-casting",
    12: "bloodline-resistance", 14: "reflect-harm", 16: "greater-vital-evolution", 18: "echoing-spell", 20: "bloodline-perfection",
};

/** Slugs this spec's code plays. */
const PLAYED = [
    "overwhelming-energy",
    "sorcerer-spellcasting", "spell-repertoire-sorcerer", "spell-repertoire", "signature-spells", "sorcerous-potency", "bloodline", "bloodline-spells",
    "bloodline-paragon", "magical-fortitude", "expert-spellcaster", "reflex-expertise", "perception-expertise", "defensive-robes",
    "master-spellcaster", "majestic-will", "legendary-spellcaster", ...REMASTER.map((b) => `bloodline-${b}`),
    "reach-spell", "widen-spell", "anoint-ally", "bleed-out", "divine-evolution", "split-shot", "advanced-bloodline", "energy-ward",
    "steady-spellcasting", "bloodline-resistance", "explosion-of-power", "quickened-casting", "greater-bloodline", "bloodline-focus",
    "reflect-harm", "scintillating-spell", "greater-vital-evolution", "echoing-spell", "spellshape-mastery", "bloodline-conduit",
    "bloodline-perfection", "effortless-concentration",
    "blood-rising", "counterspell-spontaneous", "propelling-sorcery", "primal-evolution", "diverting-vortex", "crossblooded-evolution", "energy-fusion",
    "blood-sovereignty", "greater-physical-evolution", "greater-spiritual-evolution", "blood-ascendancy", "interweave-dispel", "reflect-spell",
    "greater-crossblooded-evolution", "bloodline-mutation",
];
/** A feat only with another, or only for some bloodlines. */
const NEEDS = {
    "divine-evolution": ({ tradition }) => tradition === "divine",
    "primal-evolution": ({ tradition }) => tradition === "primal",
    "greater-physical-evolution": ({ feats }) => feats.has("arcane-evolution") || feats.has("primal-evolution"),
    "greater-spiritual-evolution": ({ feats }) => feats.has("divine-evolution") || feats.has("occult-evolution"),
    "blood-ascendancy": ({ feats }) => feats.has("blood-rising"),
    "reflect-spell": ({ feats }) => feats.has("counterspell-spontaneous"),
    "greater-crossblooded-evolution": ({ feats }) => feats.has("crossblooded-evolution"),
    "bloodline-mutation": ({ bloodline }) => !!mutation(bloodline),
};

const CHASSIS = "a proficiency step, from the snapshot's chassis";

export const meta = {
    id: "sorcerer",
    catalogue: { class: "sorcerer" }, name: "Sorcerer",
    subclasses: REMASTER, defaultSubclass: "undead",
    slots: {
        1: ["widen-spell", "reach-spell", "blood-rising", "counterspell-spontaneous"],
        2: ["anoint-ally", "bleed-out", "propelling-sorcery"],
        4: ["evolution", "split-shot"],
        6: ["advanced-bloodline", "energy-ward", "steady-spellcasting", "diverting-vortex"],
        8: ["explosion-of-power", "bloodline-resistance", "crossblooded-evolution"],
        10: ["greater-bloodline", "quickened-casting", "energy-fusion"],
        12: ["bloodline-focus", "blood-sovereignty", "greater-physical-evolution", "greater-spiritual-evolution"],
        14: ["reflect-harm", "blood-ascendancy", "interweave-dispel", "reflect-spell"],
        16: ["greater-vital-evolution", "scintillating-spell"],
        18: ["echoing-spell", "greater-crossblooded-evolution"],
        20: ["bloodline-perfection", "spellshape-mastery", "bloodline-conduit", "bloodline-mutation"],
    },
    handles: PLAYED,
    partial: {
        "bloodline-aberrant": "tentacular limbs and unusual anatomy (touch reach, resistances to precision and critical damage)",
        "bloodline-angelic": "angelic wings (flight)",
        "bloodline-diabolic": "embrace the pit (resistance to fire, poison and 1 physical)",
        "bloodline-draconic": "dragon wings (flight); the shield cantrip",
        "bloodline-elemental": "elemental motion (a Speed)",
        "bloodline-fey": "fey disappearance and fey glamour (invisibility, illusion)",
        "bloodline-imperial": "extend blood magic and arcane countermeasure",
        "bloodline-undead": "undeath's blessing; drain life's temporary Hit Points",
        "crossblooded-evolution": "the second bloodline is the demonic one (the elemental one where that is the first): its blood magic where it is worth more",
        "greater-crossblooded-evolution": "three of the second bloodline's gifts at the highest rank",
        "propelling-sorcery": "used when a foe is beside the sorcerer: it is moved 5 feet off, or the sorcerer Steps",
        "primal-evolution": "the strongest animal, plant or fungus of the Roster at the spell's level",
        "greater-physical-evolution": "the Druid's battle forms (Untamed Form's), the best the rank and the tradition's list open",
        "energy-fusion": "the second spell is the one of another energy nearest three ranks under the highest",
        "interweave-dispel": "dispel magic is held beside the role line, and cast from a slot one rank under the highest",
        "bloodline-mutation": "the energy resistance alone (diabolic and elemental: fire; undead: void)",
        "blood-rising": "the rank is the triggering spell's",
        "anoint-ally": "the rune needs an adjacent ally; read as always placed",
        "greater-vital-evolution": "read as one extra slot of each of the two highest ranks",
        "echoing-spell": "the echo is a refunded slot of the rank, not the same spell",
    },
    marks: catalogueMarks({
        modelled: {
            [CHASSIS]: ["weapon-expertise", "weapon-specialization"],
        },
        inert: {
            "out of scope: a legacy (pre-remaster) bloodline; the Simulator measures the ten remaster bloodlines": LEGACY.map((b) => `bloodline-${b}`),
            "a familiar's abilities never act in the benchmark's fights": ["familiar", "enhanced-familiar"],
            "the combat cantrips are already in the repertoire; more cantrips known change no fight": ["cantrip-expansion"],
            "exploration, skills or a repertoire choice made between days: nothing in a fight": ["tap-into-blood", "arcane-evolution", "occult-evolution", "magic-sense", "signature-spell-expansion", "greater-mental-evolution", "terraforming-trickery"],
            "a weapon feat for a caster who never Strikes": ["bespell-strikes"],
        },
        unmodelled: {
            "areas in the engine catch foes alone, so there is nothing to be spared": ["safeguard-spell"],
            "an ally's spell measured from the sorcerer: the party's casters stand beside it, at the back": ["spell-relay"],
            "the shroud's concealment for a spell that targets the caster: the Builds cast none": ["spell-shroud"],
        },
    }),
};

/** The feats a Build holds at `level`: the Default line with any picks at their Slots, the evolution by tradition. */
function featsFor(level, bloodline, tradition, picks) {
    const feats = new Set();
    for (const [slot, def] of Object.entries(LINE)) {
        if (Number(slot) > level) continue;
        let pick = picks[slot] ?? def;
        if (pick === "evolution") pick = `${tradition}-evolution`;
        if (pick && pick !== "none") feats.add(pick);
    }
    for (const f of [...feats]) if (NEEDS[f] && !NEEDS[f]({ feats, bloodline, tradition })) feats.delete(f);
    return feats;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Blood magic                                                                                      */
/* ------------------------------------------------------------------------------------------------ */

function sorcererPlugin({ bloodline, tradition, feats, c }) {
    const blood = BLOOD[bloodline];
    const oneRound = (owner) => ({ of: owner.id, phase: "start", turns: 1 });
    /** The ally an Anoint Ally rune sits on: the most pressed one. */
    const anointed = (fight, owner) => alliesOf(fight, owner).filter((a) => isUp(a) && a !== owner).sort((a, b) => pressureOn(fight, b) - pressureOn(fight, a))[0] ?? owner;

    // crossblooded-evolution.json (8th): a second bloodline's blood magic known.
    const second = feats.has("crossblooded-evolution") ? secondOf(bloodline) : null;
    /** Whether any of a feat's own blood magic, or of a second bloodline's, widens the choice. */
    const wide = !!second || feats.has("propelling-sorcery") || feats.has("blood-sovereignty") || feats.has("blood-ascendancy");

    /** The blood magic effects the sorcerer could have now, each with what it is worth (to pick among them, or to take two). */
    function known(fight, owner, rank, target, { answers = false } = {}) {
        const list = [];
        const near = foesOf(fight, owner).filter((f) => isUp(f) && distance(owner, f) <= 5);
        for (const line of [bloodline, second].filter(Boolean)) {
            const b = BLOOD[line];
            const feature = `blood-magic-${line}`;
            if (b.damage && target) list.push({ worth: rank, run: () => dealDamage(fight, { actor: owner, target, byType: new Map([[b.damage, rank]]), feature }) });
            else if (b.damage === "void") list.push({ worth: 0.5 * rank, run: () => { owner.temp = Math.max(owner.temp, rank); } });
            if (b.foe && target) list.push({ worth: b.foe(rank).modifiers[0].domains.includes("ac") ? penaltyWorth(fight, owner, [target], { ac: 1, turns: 1 }) : penaltyWorth(fight, owner, [target], { save: 0.5, turns: 1 }), run: () => addEffect(target, { ...b.foe(rank), feature, expiry: oneRound(owner) }, owner.id) });
            if (b.spite) list.push({ worth: 1.5 * rank, run: () => { owner.memory.spite = { rank, round: fight.round }; } });
            if (b.self && (!b.foe || answers)) {
                const who = !answers && feats.has("anoint-ally") ? anointed(fight, owner) : owner;
                list.push({ worth: (answers ? 0.1 : 0.05) * pressureOn(fight, who) + 0.1, run: () => addEffect(who, { ...b.self(rank), feature, expiry: oneRound(owner) }, owner.id) });
            }
        }
        if (feats.has("explosion-of-power") && !answers && near.length) list.push({ worth: 2.5 * rank * near.length, run: () => explode(fight, owner, rank, near) });
        // propelling-sorcery.json (2nd): the target moved 5 feet, or a Step: a foe beside the sorcerer spends an action to come back.
        if (feats.has("propelling-sorcery") && near.length) {
            const pest = target && near.includes(target) ? target : null;
            list.push({ worth: 0.4 * threatPerAction(fight, pest ?? near[0]), run: () => (pest ? applyEffects(fight, owner, pest, [{ type: "push", feet: 5 }], "propelling-sorcery") : retreat(fight, owner, near[0], 5)) });
        }
        return list.sort((x, y) => y.worth - x.worth);
    }

    function explode(fight, owner, rank, near) {
        const blast = { id: "explosion-of-power", kind: "save", dc: "spell", save: "reflex", basic: true, damage: [{ formula: `${rank}d6`, type: EXPLOSION_TYPE[tradition] }], area: { type: "emanation", size: 5 }, rank };
        saveAction(fight, owner, { action: blast, targets: near });
    }

    function bloodMagic(fight, owner, action, choice) {
        const rank = action.rank ?? 1;
        const target = (choice.targets ?? []).find((t) => t.side !== owner.side && isUp(t));
        const near = foesOf(fight, owner).filter((f) => distance(owner, f) <= 5);
        if (wide) {
            const [one, two] = known(fight, owner, rank, target);
            one?.run();
            // blood-sovereignty.json (12th): a second for Hit Points, twice the spell's rank: while there are Hit Points to spare, and it is worth them.
            if (two && feats.has("blood-sovereignty") && owner.hp > 0.6 * owner.maxHp && two.worth > 0.8 * rank && isUp(owner)) {
                owner.hp -= 2 * rank;
                two.run();
            }
            return;
        }
        // feats/class/sorcerer/level-8/explosion-of-power.json: each creature within 5 ft, (rank)d6 basic Reflex.
        if (feats.has("explosion-of-power") && near.length) {
            explode(fight, owner, rank, near);
            return;
        }
        if (blood.damage && target) {
            dealDamage(fight, { actor: owner, target, byType: new Map([[blood.damage, rank]]), feature: `blood-magic-${bloodline}` });
            return;
        }
        if (blood.foe && target) {
            addEffect(target, { ...blood.foe(rank), feature: `blood-magic-${bloodline}`, expiry: oneRound(owner) }, owner.id);
            return;
        }
        if (blood.spite) {
            owner.memory.spite = { rank, round: fight.round };
            return;
        }
        // feats/class/sorcerer/level-14/reflect-harm.json: the first spell damage before the next turn, a spell attack back.
        if (feats.has("reflect-harm") && foesOf(fight, owner).some((f) => f.spec.spellDC)) {
            owner.memory.reflect = true;
            return;
        }
        if (blood.self) {
            const who = feats.has("anoint-ally") ? anointed(fight, owner) : owner;
            addEffect(who, { ...blood.self(rank), feature: `blood-magic-${bloodline}`, expiry: oneRound(owner) }, owner.id);
        } else if (bloodline === "undead") {
            owner.temp = Math.max(owner.temp, rank);                          // Stolen Life's other half: temporary HP of the rank
        }
    }

    return {
        id: "sorcerer-blood",
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.spite = null;
                owner.memory.reflect = false;
            },
            actionStart: ({ fight, actor, action, choice, owner }) => {
                // blood-rising.json (1st), a reaction: a foe's spell of the bloodline's tradition aimed at the sorcerer wakes a blood magic effect; blood-ascendancy.json (14th): two.
                if (!feats.has("blood-rising") || actor.side === owner.side || !action.spell || action.tradition !== tradition || choice?.countered || !choice?.targets?.includes(owner) || owner.reactionUsed || !isUp(owner)) return;
                const list = known(fight, owner, action.rank ?? 1, actor, { answers: true });
                if (!list.length) return;
                owner.reactionUsed = true;
                for (const e of list.slice(0, feats.has("blood-ascendancy") ? 2 : 1)) if (isUp(owner) && isUp(actor)) e.run();
            },
            turnStart: ({ fight, actor, owner }) => {
                if (actor !== owner) return;
                owner.memory.reflect = false;
                // Retributive spite unspent by the start of the next turn but one: temporary Hit Points of the rank.
                const s = owner.memory.spite;
                if (s && fight.round > s.round + 1) {
                    owner.temp = Math.max(owner.temp, s.rank);
                    owner.memory.spite = null;
                }
            },
            actionEnd: ({ fight, actor, action, choice, owner }) => {
                if (actor !== owner) return;
                const fromSlotOrFocus = action.resource?.slot || action.resource?.focus;
                if (action.granted && fromSlotOrFocus) bloodMagic(fight, owner, action, choice);
                // Angelic Halo: an ally the sorcerer heals with heal gains 2 × its rank more.
                if (action.slug === "heal" && owner.effects.some((e) => e.slug === "angelic-halo")) {
                    for (const t of choice.targets) if (t !== owner && isUp(t)) healMore(fight, owner, t, 2 * action.rank);
                }
                // feats/class/sorcerer/level-6/energy-ward.json: a slot spell's energy damage, resistance 4 + rank until the
                // next turn (the benchmark's only energy damage is its spellcaster's fire; the caster plugin applies it).
                if (feats.has("energy-ward") && action.resource?.slot && (action.damage ?? []).some((d) => ["acid", "cold", "electricity", "fire", "force", "sonic", "vitality", "void"].includes(d.type))) {
                    addEffect(owner, { slug: "energy-ward", resist: 4 + action.rank, modifiers: [], expiry: oneRound(owner) }, owner.id);
                }
                // Echoing Spell: the echo's slot comes back.
                if (action.echo) owner.slots[action.rank] = (owner.slots[action.rank] ?? 0) + 1;
            },
            damage: ({ fight, actor, target, amount, feature, owner }) => {
                if (target !== owner || !actor || actor.side === owner.side || !isUp(actor)) return;
                const s = owner.memory.spite;
                if (s && fight.round <= s.round + 1) {
                    owner.memory.spite = null;
                    const spite = { id: "retributive-spite", kind: "save", dc: "spell", save: "will", basic: true, damage: [{ formula: String(4 * s.rank), type: "mental" }], area: { type: "single" }, rank: s.rank };
                    saveAction(fight, owner, { action: spite, targets: [actor] });
                }
                if (owner.memory.reflect && isSpellFeature(actor, feature)) {
                    owner.memory.reflect = false;
                    strike(fight, owner, { action: { id: "reflect-harm", kind: "strike", attack: c.spellAttack, damage: String(amount), type: "fire", range: 500, traits: ["ranged"] }, targets: [actor] }, { reaction: true });
                }
            },
        },
    };
}

/** The second bloodline Crossblooded Evolution brings: its blood magic, and (18th) three of its gifts. */
const secondOf = (bloodline) => (bloodline === "demonic" ? "elemental" : "demonic");

/** Halo's bonus healing, credited to the sorcerer. */
function healMore(fight, owner, t, amount) {
    const missing = t.maxHp - t.hp;
    const eff = Math.min(missing, amount);
    if (eff <= 0) return;
    t.hp += eff;
    fight.telemetry.add(owner.seat, "effectiveHealing", eff, "angelic-halo");
}

/* ------------------------------------------------------------------------------------------------ */
/*  Build                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "sorcerer" } = {}) {
    const line = BLOODLINES[subclass];
    if (!line) throw new Error(`Unknown bloodline "${subclass}"; one of ${meta.subclasses.join(", ")}`);
    const { tradition } = line;
    const feats = featsFor(level, subclass, tradition, picks);
    const has = (f) => feats.has(f);
    const c = chassisFor("sorcerer", {
        level, key: "cha",
        attributes: { cha: "key", dex: "mid", con: "mid", wis: "low", int: "low", str: "dump" },
        armor: { category: "unarmored", item: 0, dexCap: 99 },
        weapon: { category: "simple" },
        spellAttribute: "cha",
    });
    const top = Math.min(9, highestRank(level));
    const slots = spontaneousSlots(level);
    // Greater Vital Evolution: two more casts a day, of different ranks (read as the two highest).
    if (has("greater-vital-evolution")) for (const r of [top, top - 1]) if (slots[r]) slots[r] += 1;
    const cr = cantripRank(level);
    const table = TRADITIONS[tradition];

    // The repertoire: each rank's gifts, then the role table's line, as many spells as the rank has slots (one more for the
    // gift), Sorcerous Potency on every slot spell.
    const granted = {};
    for (const [r, list] of Object.entries(line.gifts)) granted[r] = list;
    // greater-crossblooded-evolution.json (18th): three of the second bloodline's gifts, heightened to the highest rank.
    const crossed = has("greater-crossblooded-evolution") ? [...new Set(Object.values(BLOODLINES[secondOf(subclass)].gifts).flat())].slice(-3) : [];
    const spells = [
        ...[...new Set([...(line.cantrip ? [line.cantrip] : []), ...CANTRIPS[tradition]])].slice(0, 3).map((s) => spellAt(s, c, { rank: cr })),
        ...repertoireActions(c, table, line.prefer, { top, size: (r) => (slots[r] ?? 3) + 1, granted, potency: true }),
    ];
    for (const s of crossed) if (!spells.some((a) => a.slug === s && a.resource?.slot === top)) spells.push(...castable(s, c, top, true));
    // Bloodline Paragon (19th): one 10th-rank slot (two with Bloodline Perfection) and two 10th-rank spells.
    if (level >= 19) {
        slots[10] = 1 + (has("bloodline-perfection") ? 1 : 0);
        for (const s of (table[10]?.blast ?? table[10]?.heal ?? []).slice(0, 2)) spells.push(...castable(s, c, 10, true));
    }
    // Divine Evolution: a slot of the highest rank for heal or harm only.
    if (has("divine-evolution")) {
        slots[98] = 1;
        spells.push({ ...castable("heal", c, top, true)[0], id: `heal-evolution-${top}`, resource: { slot: 98 } });
        spells.push({ ...castable("harm", c, top, true)[0], id: `harm-evolution-${top}`, resource: { slot: 98 } });
    }

    // Bloodline spells: initial, advanced (6th feat), greater (10th feat).
    const [initial, advanced, greater] = line.focus;
    const learned = [initial, has("advanced-bloodline") ? advanced ?? "none" : null, has("greater-bloodline") ? greater ?? "none" : null].filter(Boolean);
    const focusActions = learned.filter((s) => s !== "none").map((s) => bloodlineSpell(s, c, cr)).filter(Boolean);
    const pool = Math.min(3, 1 + (has("advanced-bloodline") ? 1 : 0) + (has("greater-bloodline") ? 1 : 0));

    let actions = [...spells, ...focusActions];
    const extra = { level, top, slots, feats, c, form: evolved({ level, c, tradition, feats }) };
    actions.push(...extraActions(extra, actions));
    // feats/class/sorcerer/level-2/bleed-out.json: after a non-cantrip spell that granted blood magic, a ranged spell
    // attack within 60 ft for persistent bleed of the spell's rank.
    if (has("bleed-out")) {
        actions.push({
            id: "bleed-out", name: "Bleed Out", kind: "strike", cost: 1, attack: c.spellAttack, range: 60, traits: ["attack", "ranged", "sorcerer"],
            damage: [{ formula: "0", type: "bleed" }], afterBlood: true,
        });
    }
    // feats/class/sorcerer/level-4/split-shot.json: a single-target spell attack with no duration takes a second target at
    // half damage — one roll; read as the attack against the second target rolled apart, its damage halved.
    if (has("split-shot")) {
        for (const a of [...actions]) {
            if (a.kind !== "strike" || !a.spell || a.lasting || !a.resource?.slot) continue;
            actions.push({
                ...a, id: a.id, name: `${a.name} [Split Shot]`, kind: "custom", cost: (a.cost ?? 2) + 1, shapeCost: 1,
                candidates: (fight, actor) => {
                    const foes = foesOf(fight, actor).filter((f) => distance(actor, f) <= (a.range ?? 30));
                    return foes.length >= 2 ? [{ targets: foes.slice(0, 2) }] : [];
                },
                score: (fight, actor, cand) => strikeEV(fight, actor, a, cand.targets[0]) + 0.5 * strikeEV(fight, actor, a, cand.targets[1]),
                run: (fight, actor, choice) => {
                    const made = actor.attacksMade;
                    strike(fight, actor, { action: a, targets: [choice.targets[0]] }, { attacksMade: made });
                    const half = { ...a, damage: a.damage.map((d) => ({ ...d, formula: halfOf(d.formula) })) };
                    if (choice.targets[1] && isUp(choice.targets[1])) strike(fight, actor, { action: half, targets: [choice.targets[1]] }, { attacksMade: made, reaction: true });
                },
            });
        }
    }
    // Echoing Spell (18th): a spell of 4th rank or lower with no duration, its slot back for a second cast (1 action more).
    if (has("echoing-spell")) {
        for (const a of [...actions]) {
            if (!a.spell || a.lasting || !a.resource?.slot || a.rank > 4 || a.kind === "custom" || (a.cost ?? 2) > 2) continue;
            actions.push({ ...a, cost: (a.cost ?? 2) + 1, echo: true, shapeCost: 1, shape: "echoing-spell", name: `${a.name ?? a.id} [Echoing]` });
        }
    }
    // Bloodline Conduit (20th): once a minute, a spell of 5th rank or lower with no duration casts with no slot.
    if (has("bloodline-conduit")) {
        for (const a of [...actions]) {
            if (!a.spell || a.lasting || !a.resource?.slot || a.rank > 5 || a.resource.slot > 10) continue;
            actions.push({ ...a, id: "bloodline-conduit", name: `${a.name ?? a.id} [Conduit]`, resource: undefined, frequency: { per: "encounter", max: 1 }, shapeCost: 0 });
        }
    }
    actions = withShapes(actions, feats, { top, mastery: has("spellshape-mastery") });

    // Bloodline Resistance (8th): +1 status to saves against spells and magic — every save the benchmark asks.
    const standing = has("bloodline-resistance")
        ? [{ slug: "bloodline-resistance", feature: "bloodline-resistance", modifiers: [{ domains: ["saving-throw"], value: 1, type: "status" }] }]
        : [];

    // Bleed Out only after a blood magic spell: the policy gates it on the last action.
    const more = extraGate(extra);
    const gate = (cand, ctx) => {
        const { actor } = ctx;
        const g = more(cand, ctx);
        if (g !== undefined) return g;
        if (cand.action.id === "bleed-out") {
            const last = actor.memory.lastAction;
            return last?.granted && last.resource?.slot ? 0.6 * 3.3 * (last.rank ?? 1) : 0;
        }
        return undefined;
    };
    const lastActionPlugin = {
        id: "sorcerer-last-action",
        on: {
            actionEnd: ({ fight, actor, action, choice, owner }) => {
                if (actor !== owner) return;
                if (action.id === "bleed-out") {
                    // The bleed lands on a hit: the strike above deals 0; its persistent damage is the last spell's rank.
                    const t = choice.targets[0];
                    if (t && isUp(t) && owner.memory.bleedHit) t.persistent.push({ formula: String(owner.memory.lastAction?.rank ?? 1), type: "bleed", source: owner.id, feature: "bleed-out" });
                }
                owner.memory.lastAction = action;
                owner.memory.lastActionRound = fight.round;
            },
            strike: ({ actor, action, degree, owner }) => {
                if (actor === owner && action.id === "bleed-out") owner.memory.bleedHit = degree >= 2;
            },
            encounterStart: ({ owner }) => {
                owner.memory.lastAction = null;
            },
        },
    };

    const slugs = [...classFeatureSlugs("sorcerer", level), `bloodline-${subclass}`, ...feats];
    const coverage = coverageOf(meta, slugs);
    for (const s of line.focus) if (s && !bloodlineSpell(s, c, cr)) coverage.unmodelled.push({ item: paizoItem(s)?.name ?? s, what: "nothing in it reaches the benchmark's fights" });
    return {
        id: seat, name: "Sorcerer", side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, tradition, spellDC: c.spellDC, classDC: c.classDC, attributes: c.attr,
        skills: { [tradition === "arcane" ? "arcana" : tradition === "primal" ? "nature" : tradition === "divine" ? "religion" : "occultism"]: skillModifier(c.attr.int, primarySkill(level), level) },
        saveAdjustments: saveAdjustmentsAt("sorcerer", level),
        resources: { slots, focus: pool },
        ...(has("greater-spiritual-evolution") ? { damageTags: ["ghost-touch"] } : {}),
        ...(has("bloodline-mutation") ? { iwr: mutation(subclass) } : {}),
        standing,
        actions,
        ...(has("effortless-concentration") ? { freeSustain: EFFORTLESS } : {}),
        policy: casterPolicy(gate),
        plugins: [
            casterPlugin({ feats, refill: has("bloodline-focus"), label: "sorcerer" }),
            sorcererPlugin({ bloodline: subclass, tradition, feats, c }),
            lastActionPlugin,
            ...extraPlugins(extra),
        ],
        coverage,
        notes: { bloodline: subclass, tradition, feats: [...feats] },
    };
}

export { BLOODLINES };
