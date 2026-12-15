/**
 * Animist (War of Immortals): a Wisdom-keyed divine caster with two spell pools — its own prepared divine slots and the
 * spontaneous slots of the apparitions it attunes to each day — and a sustained vessel spell from its primary
 * apparition. The animistic practice is the Subclass: liturgist (the Default), medium, seer and shaman. The day's
 * apparitions are Slots: the pair at 1st (primary first), the third at 7th, the fourth at 15th. Animist class feats
 * start at 2nd (`meta.featLevels`).
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`), the Paizo snapshot and Archives of Nethys:
 *
 * - **Chassis** (snapshot): 8 Hit Points; Fortitude trained → expert 3; Reflex trained → expert 11; Will expert → master
 *   13 (Master of Mind and Spirit: success → critical success); light and medium armor trained → expert 11; spell attack
 *   and DC trained → expert 7 → master 15 → legendary 19.
 * - **Spells per day** (Animist Spells Per Day, https://2e.aonprd.com/Classes.aspx?ID=64): animist slots two of each
 *   rank, one of a rank gained at this odd level (a 10th only with True Channel Spell); apparition slots one of each
 *   rank, two of ranks 1–3 from 10th, 1–4 from 11th, 1–5 from 13th, 1–6 from 15th, 1–7 from 17th, 1–8 from 19th, and a
 *   10th at 19th (Supreme Incarnation). Two prepared cantrips, one apparition cantrip per attuned apparition. Apparition
 *   spells are signature spells: any of them is cast from any apparition slot of its rank or higher.
 * - **Apparitions** (`class-features/<apparition>.json`): each grants a cantrip and one spell per rank (the repertoire),
 *   the primary a vessel spell. Played here: steward of stone and fire (ignition; exploding earth, fireball, volcanic
 *   eruption, earthquake, falling stars; vessel **earth's bile** — a 10-ft burst within 30 ft, (1 + (rank−1)/2)d4 fire and
 *   as much bludgeoning, ceil(rank/2) persistent fire, basic Reflex, cast for 1 action and Sustained once a round);
 *   lurker in devouring dark (caustic blast; grim tendrils, acid grip, grasp of the deep, hungry depths, arctic rift,
 *   implosion); custodian of groves and gardens (gentle breeze, field of life; vessel **garden of healing** — every
 *   creature within 10 ft heals (rank)d4 as it is cast and Sustained); echo of lost moments (curse of lost time, vision of
 *   death, phantasmal calamity); witness to ancient battles (invoke spirits, phantasmal calamity, canticle of everlasting
 *   grief). A vessel spell is cast or Sustained once a round; a Focus Point casts it.
 * - **Focus pool**: 1, +1 at Third Apparition (7th) and Fourth Apparition (15th), to 3. The liturgist's Circle of Spirits
 *   makes it the number of attuned apparitions.
 * - **Practices** (`liturgist.json`, `medium.json`, `seer.json`, `shaman.json`): liturgist — Circle of Spirits (a larger
 *   pool); medium — Relinquish Control (nothing a benchmark creature controls), Dual Invocation (9th: two primaries, two
 *   vessel spells); seer — defences against haunts and spirits the benchmark does not field, spirit and void resistance
 *   (inert here); shaman — a spirit familiar (familiars do not act here).
 *
 * Feats played (feats/class/animist/**): Channeler's Stance (+ the spell's rank to an apparition or vessel spell's
 * energy damage), Channeled Protection, Spiritual Expansion Spell (a wider burst, cone or line), Blazing Spirit,
 * Embodiment of the Balance (heal in the repertoire), Cardinal Guardians, Apparition Stabilization, Echoing Channel,
 * True Channel Spell.
 *
 * Approximations and gaps:
 * - Vessel spells and the sustained apparition spells (aqueous orb, invoke spirits, implosion, …) are Sustained for real
 *   (engine/sustain.mjs, wizard.mjs SUSTAINED): unsustained, a vessel spell ends, and casting it again costs a Focus Point.
 * - Channeler's Stance's bonus is added to each creature's damage after its save (pf2e adds it before halving).
 * - Cardinal Guardians' −2 to saves holds against every later spell of the animist's, not only another apparition's.
 * - The other apparitions' vessel spells (forms, auras, mirrors, a stored reaction) and Supreme Incarnation's avatar are
 *   not played; the 10th-rank apparition slot casts the highest apparition spell heightened.
 * - The liturgist's Dancing Invocation and Invocation of Praise, the medium's Synchronization, the shaman's familiar.
 *
 * Sources for the Default lines (summarised, never quoted):
 *   [PZ-AA] Paizo forums, "All Things Animist" (https://paizo.com/threads/rzs55aqj&page=3?All-Things-Animist): steward
 *           of stone and fire with Channeler's Stance the top-tier blaster, and the liturgist the practice that does it.
 *   [R-LIT] r/Pathfinder2e, "Getting your Steps in, 9th level Liturgist Animist"
 *           (https://www.reddit.com/r/Pathfinder2e/comments/1gaw9hd/): for damage, Channeler's Stance, lurker in devouring
 *           dark (caustic blast) and steward of stone and fire.
 *   [AoN]   https://2e.aonprd.com/Classes.aspx?ID=64, https://2e.aonprd.com/Apparitions.aspx
 *   Dissent: video guides favour stalker in darkened boughs for a melee animist (forms are not played here). The medium's
 *   pair takes the custodian so Dual Invocation has a second vessel to run.
 * Ordering check (build/sim-checks/animist.mjs): Channeler's Stance out-damages an animist without it — the guides'
 * universal first feat for a blaster.
 */
import { AREA_CAP, dealDamage, heal, saveAction } from "../engine/actions.mjs";
import { alliesOf, distance, foesOf, isUp } from "../engine/state.mjs";
import { pressureOn, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { addEffect } from "../rules/conditions.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { FAILURE } from "../rules/degree.mjs";
import { bestArmor, cantripRank, catalogueMarks, chassisFor, classFeatureSlugs, coverageOf, highestRank, primarySkill, saveAdjustmentsAt, skillModifier } from "./paizo.mjs";
import { ONE_MINUTE, castSpell, casterPlugin, casterPolicy, fill, preparedSlots, withShapes } from "./wizard.mjs";

const CLS = "animist";

/** Each apparition's repertoire (class-features/<slug>.json): its cantrip and its spell of each rank; its vessel spell. */
const APPARITIONS = {
    "steward-of-stone-and-fire": { cantrip: "ignition", spells: { 1: "interposing-earth", 2: "exploding-earth", 3: "fireball", 4: "wall-of-fire", 5: "wall-of-stone", 6: "petrify", 7: "volcanic-eruption", 8: "earthquake", 9: "falling-stars" }, vessel: "earths-bile", lore: ["mountain", "volcano"] },
    "lurker-in-devouring-dark": { cantrip: "caustic-blast", spells: { 1: "grim-tendrils", 2: "acid-grip", 3: "aqueous-orb", 4: "grasp-of-the-deep", 5: "wall-of-ice", 6: "frost-pillar", 7: "hungry-depths", 8: "arctic-rift", 9: "implosion" }, vessel: "devouring-dark-form", lore: ["ocean", "sailing"] },
    "custodian-of-groves-and-gardens": { cantrip: "tangle-vine", spells: { 1: "protector-tree", 2: "gentle-breeze", 3: "safe-passage", 4: "peaceful-bubble", 5: "truespeech", 6: "field-of-life", 7: "lifewood-cage", 8: "moment-of-renewal", 9: "natures-enmity" }, vessel: "garden-of-healing", lore: ["farming", "herbalism"] },
    "echo-of-lost-moments": { cantrip: "figment", spells: { 1: "deja-vu", 2: "dispel-magic", 3: "curse-of-lost-time", 4: "vision-of-death", 5: "illusory-scene", 6: "phantasmal-calamity", 7: "retrocognition", 8: "quandary", 9: "foresight" }, vessel: "store-time", lore: ["fortune-telling"] },
    "witness-to-ancient-battles": { cantrip: "shield", spells: { 1: "sure-strike", 2: "enlarge", 3: "ghostly-weapon", 4: "weapon-storm", 5: "invoke-spirits", 6: "phantasmal-calamity", 7: "true-target", 8: "canticle-of-everlasting-grief", 9: "weapon-of-judgment" }, vessel: "embodiment-of-battle", lore: ["battlegrounds", "heraldry"] },
};
const PLAYED_VESSELS = new Set(["earths-bile", "garden-of-healing"]);

/** The divine line by rank for the animist's own slots: a heal and a blast at each rank (divine list). */
const DIVINE = {
    1: ["heal", "fear"], 2: ["heal", "sudden-blight"], 3: ["heal", "vampiric-feast"], 4: ["divine-wrath", "heal"], 5: ["divine-immolation", "heal"],
    6: ["vampiric-exsanguination", "heal"], 7: ["sunburst", "heal"], 8: ["divine-armageddon", "heal"], 9: ["massacre", "heal"], 10: ["revival"],
};

/** Each practice's Default line (see the header): its apparitions, then a feat at every even level. */
const BLASTER = { 2: "channelers-stance", 4: "spiritual-expansion-spell", 6: "blazing-spirit", 8: "channeled-protection", 10: "embodiment-of-the-balance", 12: "cardinal-guardians", 14: "apparition-stabilization", 16: "spiritual-spellshape-stance", 18: "echoing-channel", 20: "true-channel-spell" };
const LINES = {
    liturgist: { 1: "steward-of-stone-and-fire+lurker-in-devouring-dark", 7: "echo-of-lost-moments", 15: "witness-to-ancient-battles", ...BLASTER },
    medium: { 1: "steward-of-stone-and-fire+custodian-of-groves-and-gardens", 7: "lurker-in-devouring-dark", 15: "echo-of-lost-moments", ...BLASTER },
    seer: { 1: "steward-of-stone-and-fire+lurker-in-devouring-dark", 7: "echo-of-lost-moments", 15: "witness-to-ancient-battles", ...BLASTER },
    shaman: { 1: "steward-of-stone-and-fire+lurker-in-devouring-dark", 7: "echo-of-lost-moments", 15: "witness-to-ancient-battles", ...BLASTER },
};
const PRACTICE_FEATURE = { liturgist: "liturgist", medium: "medium", seer: "seer", shaman: "shaman" };

const PLAYED = ["channelers-stance", "channeled-protection", "spiritual-expansion-spell", "blazing-spirit", "embodiment-of-the-balance", "cardinal-guardians",
    "apparition-stabilization", "echoing-channel", "true-channel-spell", "circle-of-spirits"];
const FEATURES_PLAYED = ["apparition-attunement", "animistic-practice", "animist-apparition-spellcasting", "liturgist", "medium", "seer", "shaman", "third-apparition",
    "fourth-apparition", "supreme-incarnation", "steward-of-stone-and-fire", "lurker-in-devouring-dark", "custodian-of-groves-and-gardens", "echo-of-lost-moments",
    "witness-to-ancient-battles"];

export const meta = {
    id: CLS,
    catalogue: { class: CLS },
    name: "Animist",
    subclasses: Object.keys(LINES),
    defaultSubclass: "liturgist",
    featLevels: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
    slots: {
        1: ["steward-of-stone-and-fire+lurker-in-devouring-dark", "steward-of-stone-and-fire+custodian-of-groves-and-gardens", "lurker-in-devouring-dark+steward-of-stone-and-fire",
            "custodian-of-groves-and-gardens+steward-of-stone-and-fire", "steward-of-stone-and-fire+echo-of-lost-moments", "steward-of-stone-and-fire+witness-to-ancient-battles"],
        2: ["channelers-stance", "spiritual-expansion-spell", "embodiment-of-the-balance"],
        4: ["spiritual-expansion-spell", "channeled-protection"],
        6: ["blazing-spirit", "apparition-stabilization"],
        7: ["echo-of-lost-moments", "lurker-in-devouring-dark", "custodian-of-groves-and-gardens", "witness-to-ancient-battles"],
        8: ["channeled-protection"],
        10: ["embodiment-of-the-balance"],
        12: ["cardinal-guardians"],
        14: ["apparition-stabilization"],
        15: ["witness-to-ancient-battles", "echo-of-lost-moments", "custodian-of-groves-and-gardens", "lurker-in-devouring-dark"],
        18: ["echoing-channel"],
        20: ["true-channel-spell"],
    },
    handles: [...PLAYED, ...FEATURES_PLAYED],
    partial: {
        liturgist: "Circle of Spirits only enlarges the pool; Dancing Invocation and Invocation of Praise are not played",
        medium: "Relinquish Control has nothing to resist; Invocation of Synchronization (17th) is not played",
        seer: "its defences answer haunts and spirits the benchmark does not field",
        shaman: "the spirit familiar never acts",
        "lurker-in-devouring-dark": "its vessel spell (a tentacle form) is not played; aqueous orb, wall of ice and frost pillar neither",
        "echo-of-lost-moments": "store time (a bonus reaction) and its utility spells are not played",
        "witness-to-ancient-battles": "embodiment of battle (a melee form) and its weapon spells are not played",
        "custodian-of-groves-and-gardens": "its repertoire's terrain and utility spells are not played",
        "steward-of-stone-and-fire": "its walls, interposing earth and petrify are not played",
        "supreme-incarnation": "the avatar is not played; the 10th-rank slot casts the highest apparition spell",
        "channelers-stance": "its bonus is added after the save halves the damage",
    },
    marks: catalogueMarks({
        modelled: {
            "chassis: proficiency or a save adjustment, from the snapshot": ["fortitude-expertise", "expert-spellcaster", "perception-expertise", "expert-protections", "simple-weapon-expertise",
                "master-of-mind-and-spirit", "master-spellcaster", "legendary-spellcaster", "weapon-specialization"],
        },
        inert: {
            "the animist never Strikes in the benchmark (a back-line caster)": ["apparitions-enhancement", "grudge-strike", "forests-heart"],
            "a familiar never acts in the benchmark's fights": ["spirit-familiar-animist", "enhanced-familiar", "incredible-familiar-animist", "apparition-cloud"],
            "flight and terrain the line cannot use": ["fly-on-shadowed-wings", "wind-seeker", "walk-the-wilds", "jesters-gambol"],
            "its free spellshape only shapes spirit, vitality or void spells, and the line has no spellshape it plays on them": ["spiritual-spellshape-stance"],
            "a spell's range on the grid is never short": ["grasping-spirits-spell"],
            "a spell hidden from creatures that never notice": ["conceal-spell"],
            "the afterlife: nothing in a fight": ["eternal-guide"],
        },
        unmodelled: {
            "not played: «senses, lore and spirits the benchmark does not field» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)": ["apparition-sense", "spirit-walk", "banish-falsehoods-of-flesh", "shadows-within-shadows"],
            "not played: «no benchmark creature controls or disguises» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)": ["relinquish-control", "instinctive-maneuvers"],
            "an apparition and vessel spell no Default pair attunes": ["crafter-in-the-vault", "impostor-in-hidden-places", "monarch-of-the-fey-courts", "reveler-in-lost-glee",
                "shepherd-of-errant-winds", "speaker-in-sibilance", "stalker-in-darkened-boughs", "vanguard-of-roaring-waters"],
            "an initiative bonus: the engine rolls Perception for initiative with no hook": ["mediums-awareness"],
            "dispersing an apparition for a cheaper cast: the repertoire is fixed for the day": ["apparitions-quickening", "apparitions-reflection"],
            "a reroll of an attack against the animist: no reroll hook": ["whispers-of-warning"],
            "a two-Stride Shove run with temporary Hit Points": ["roaring-heart"],
            "battle forms: polymorph spells are not played": ["monstrous-inclinations"],
            "a free Step and stance at the start of each turn": ["cycle-of-souls"],
            "a save from death that disperses an apparition": ["spirits-sacrifice"],
        },
    }),
};

/* ------------------------------------------------------------------------------------------------ */
/*  Slots                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/** Animist slots: two of each rank, one of a rank gained at this odd level. */
function animistSlots(level, feats) {
    const top = Math.min(9, highestRank(level));
    const out = {};
    for (let r = 1; r <= top; r++) out[r] = r === top && level % 2 === 1 ? 1 : 2;
    if (feats.has("true-channel-spell") && level >= 20) out[10] = 1;
    return out;
}

/** Apparition slots (keys `p1`…`p10`): one per rank, two of the lower ranks as the table grows; a 10th at 19th. */
function apparitionSlots(level) {
    const top = Math.min(9, highestRank(level));
    const twoUpTo = level >= 19 ? 8 : level >= 17 ? 7 : level >= 15 ? 6 : level >= 13 ? 5 : level >= 11 ? 4 : level >= 10 ? 3 : 0;
    const out = {};
    for (let r = 1; r <= top; r++) out[`p${r}`] = r <= twoUpTo ? 2 : 1;
    if (level >= 19) out.p10 = 1;
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Vessel spells                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

const ENERGY = new Set(["acid", "cold", "electricity", "fire", "force", "sonic", "vitality", "void"]);

function stateOf(actor) {
    return (actor.memory.animist ??= { vessels: {} });
}

/**
 * A vessel spell: cast for a Focus Point (one action), then Sustained (one action) once a round — the engine's Sustain
 * (engine/sustain.mjs), which ends it at a turn it is not Sustained in; cast again, it costs another point. Its pulse
 * happens as it is cast and at each Sustain, aimed anew. Valued as it is cast: now and, while Sustained, about once more.
 */
function vessel(id, name, { rank, pulse, candidates, worth, traits }) {
    const cast = {
        id, name, feature: id, kind: "custom", cost: 1, rank, spell: true, vessel: true, apparition: true, resource: { focus: 1 }, traits: ["animist", "focus", ...traits],
        candidates: (fight, actor) => (actor.sustaining.some((e) => e.id === id) ? [] : candidates(fight, actor)),
        score: (fight, actor, cand, state) => 2 * worth(fight, actor, cand, state),
        run: (fight, actor, choice) => pulse(fight, actor, choice),
        sustain: {
            max: ONE_MINUTE,
            again: { id, name: `Sustain ${name}`, feature: id, kind: "custom", rank, vessel: true, apparition: true, traits: ["concentrate"],
                candidates: (fight, actor) => candidates(fight, actor),
                score: (fight, actor, cand, state) => worth(fight, actor, cand, state),
                run: (fight, actor, choice) => pulse(fight, actor, choice) },
        },
    };
    return [cast];
}

/** spells/focus/animist/earths-bile.json. */
function earthsBile(rank) {
    const n = 1 + Math.floor((rank - 1) / 2);
    const action = {
        id: "earths-bile", feature: "earths-bile", kind: "save", dc: "spell", save: "reflex", basic: true, rank, apparition: true,
        damage: [{ formula: `${n}d4`, type: "fire" }, { formula: `${n}d4`, type: "bludgeoning" }, { formula: String(Math.ceil(rank / 2)), type: "fire", persistent: true }],
        area: { type: "burst", size: 10 },
    };
    const targetsAt = (fight, actor, centre) => foesOf(fight, actor).filter((f) => distance(f, centre) <= 10)
        .sort((a, b) => distance(a, centre) - distance(b, centre)).slice(0, AREA_CAP.burst(10));
    return vessel("earths-bile", "Earth's Bile", {
        rank, traits: ["earth", "fire", "manipulate"],
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 30).map((f) => ({ targets: targetsAt(fight, actor, f) })),
        worth: (fight, actor, cand, state) => scoreOf(fight, actor, { action, targets: cand.targets }, state),
        pulse: (fight, actor, choice) => {
            const centre = choice.targets.find(isUp) ?? foesOf(fight, actor).find((f) => distance(actor, f) <= 30);
            if (centre) saveAction(fight, actor, { action, targets: targetsAt(fight, actor, centre) });
        },
    });
}

/** spells/focus/animist/garden-of-healing.json: everyone within 10 ft heals (rank)d4. */
function gardenOfHealing(rank) {
    const formula = `${rank}d4`;
    const near = (fight, actor) => alliesOf(fight, actor).filter((a) => !a.dead && !a.spec.companionOf && distance(actor, a) <= 10);
    return vessel("garden-of-healing", "Garden of Healing", {
        rank, traits: ["aura", "healing", "mental"],
        candidates: (fight, actor) => (near(fight, actor).some((a) => a.hp < a.maxHp) ? [{ targets: [actor] }] : []),
        worth: (fight, actor) => near(fight, actor).reduce((s, a) => s + 0.6 * Math.min(a.maxHp - a.hp, averageOf(formula)), 0),
        pulse: (fight, actor) => {
            for (const a of near(fight, actor)) heal(fight, actor, a, rollFormula(formula, fight.rng), "garden-of-healing");
        },
    });
}

/* ------------------------------------------------------------------------------------------------ */
/*  Spells                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

/** A spell action, or null when the extractor cannot read it (a wall, a utility spell). */
function trySpell(slug, c, opts) {
    try {
        return castSpell(slug, c, opts);
    } catch {
        return null;
    }
}

/** spiritual-expansion-spell.json: a burst of 10 ft or more +5; a cone or line of 15 ft or less +5, a longer one +10. */
function expanded(a) {
    const area = a.area;
    if (a.kind !== "save" || !area || area.type === "single" || a.lasting) return null;
    let size = area.size;
    if (area.type === "burst" && size >= 10) size += 5;
    else if (["cone", "line"].includes(area.type)) size += size <= 15 ? 5 : 10;
    else return null;
    const grown = { ...area, size, maxTargets: undefined };
    const before = AREA_CAP[area.type]?.(area.size) ?? 0;
    const after = AREA_CAP[area.type]?.(size) ?? 0;
    if (after <= before) return null;
    return { ...a, cost: (a.cost ?? 2) + 1, area: grown, name: `${a.name ?? a.id} [Spiritual Expansion]`, shape: "spiritual-expansion-spell", traits: [...(a.traits ?? []), "concentrate", "spellshape"] };
}

function apparitionSpells(c, level, attuned, feats) {
    const top = Math.min(9, highestRank(level));
    const out = [];
    const repertoire = new Map();
    for (const app of attuned) {
        for (const [rank, slug] of Object.entries(APPARITIONS[app].spells)) {
            if (Number(rank) > top) continue;
            if (!repertoire.has(slug)) repertoire.set(slug, Number(rank));
        }
    }
    // embodiment-of-the-balance.json: heal and harm in the apparition repertoire.
    if (feats.has("embodiment-of-the-balance")) repertoire.set("heal", 1);
    const slots = apparitionSlots(level);
    for (const [key] of Object.entries(slots)) {
        const r = Number(key.slice(1));
        for (const [slug, base] of repertoire) {
            if (base > Math.min(r, 9)) continue;
            // Signature spells: cast heightened to the slot's rank. Below the top two ranks only the slot's own spells, to keep
            // the list short (a lower spell heightened is what the policy would pick anyway at the top).
            if (r < top - 1 && base !== r && slug !== "heal") continue;
            const a = trySpell(slug, c, { rank: r, slot: key, ...(slug === "heal" ? { cost: 2, bonus: 8 * r } : {}) });
            if (a) out.push({ ...a, id: `app-${slug}-${r}`, apparition: true });
        }
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function animistPlugin(cfg) {
    const has = (s) => cfg.feats.has(s);
    return {
        id: "animist",
        on: {
            encounterStart: ({ owner }) => {
                const m = stateOf(owner);
                m.blazing = false;
            },
            actionStart: ({ actor, action, choice, owner }) => {
                if (actor !== owner) return;
                stateOf(owner).targets = (choice?.targets ?? []).filter(isUp);
                // A Sustain of an apparition or vessel spell is that spell's damage again (Channeler's Stance reads it).
                const spell = action.kind === "sustain" ? choice.sustain?.action : action;
                stateOf(owner).casting = spell?.apparition ? spell.rank ?? cfg.cantripRank : null;
                stateOf(owner).lastFromSlot = !!action.resource?.slot;
            },
            actionEnd: ({ actor, owner }) => {
                if (actor === owner) stateOf(owner).casting = null;
            },
            beforeDamage: ({ fight, actor, target, hit, physical, owner }) => {
                const m = stateOf(owner);
                // channelers-stance.json: + the spell's rank to an apparition or vessel spell's energy damage.
                if (actor === owner && target.side !== owner.side && m.casting && owner.effects.some((e) => e.slug === "channelers-stance") && !physical) {
                    hit.amount += m.casting;
                }
                // blazing-spirit.json (reaction, once per 10 minutes): resistance of the level against a melee blow, and
                // (1/2/3)d6 fire with as much persistent fire to the attacker.
                if (has("blazing-spirit") && target === owner && actor && actor.side !== owner.side && physical && !m.blazing && !owner.reactionUsed && distance(owner, actor) <= 10) {
                    m.blazing = true;
                    owner.reactionUsed = true;
                    const prevented = Math.min(hit.amount, cfg.level);
                    hit.amount -= prevented;
                    fight.telemetry.add(owner.seat, "mitigated", prevented, "blazing-spirit");
                    const n = cfg.level >= 18 ? 3 : cfg.level >= 12 ? 2 : 1;
                    fight.pendingBlaze = { owner, actor, n };
                }
            },
            damage: ({ fight, owner }) => {
                const b = fight.pendingBlaze;
                if (!b || b.owner !== owner) return;
                fight.pendingBlaze = null;
                if (!isUp(b.actor)) return;
                b.actor.persistent.push({ formula: String(b.n), type: "fire", source: owner.id, feature: "blazing-spirit" });
                dealDamage(fight, { actor: owner, target: b.actor, byType: new Map([["fire", rollFormula(`${b.n}d6`, fight.rng)]]), feature: "blazing-spirit" });
            },
            save: ({ fight, actor, action, results, owner }) => {
                // cardinal-guardians.json: a creature that fails a save against an apparition spell takes −2 to its saves
                // against the animist's next spells until the end of its next turn.
                if (!has("cardinal-guardians") || actor !== owner || !action.apparition) return;
                const targets = stateOf(owner).targets ?? [];
                (results ?? []).forEach((r, i) => {
                    const t = targets[i];
                    if (r.degree > FAILURE || !t || !isUp(t)) return;
                    addEffect(t, { slug: "cardinal-guardians", feature: "cardinal-guardians", modifiers: [{ domains: ["saving-throw"], value: -2, type: "status" }], expiry: { of: t.id, phase: "end", turns: 1 } }, owner.id);
                });
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The build                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

const ARMOR = [
    { name: "explorer's clothing", category: "unarmored", item: 0, dexCap: 5 },
    { name: "studded leather armor", category: "light", item: 2, dexCap: 3 },
    { name: "hide armor", category: "medium", item: 3, dexCap: 2 },
    { name: "breastplate", category: "medium", item: 4, dexCap: 1 },
];

function lineFor(level, practice, picks) {
    const feats = new Set();
    const line = LINES[practice];
    const pick = (slot) => picks[slot] ?? line[slot];
    const pair = String(pick(1)).split("+").filter((a) => APPARITIONS[a]);
    const attuned = pair.length === 2 ? pair : line[1].split("+");
    if (level >= 7 && APPARITIONS[pick(7)] && !attuned.includes(pick(7))) attuned.push(pick(7));
    if (level >= 15 && APPARITIONS[pick(15)] && !attuned.includes(pick(15))) attuned.push(pick(15));
    for (const [slot, def] of Object.entries(line)) {
        const n = Number(slot);
        if (n === 1 || n === 7 || n === 15 || n > level) continue;
        const f = picks[slot] ?? def;
        if (f && f !== "none") feats.add(f);
    }
    if (practice === "liturgist") feats.add("circle-of-spirits");
    return { feats, attuned };
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "animist" } = {}) {
    const practice = LINES[subclass] ? subclass : meta.defaultSubclass;
    const { feats, attuned } = lineFor(level, practice, picks);
    const attributes = { wis: "key", con: "mid", dex: "mid", str: "low", int: "low", cha: "dump" };
    const probe = chassisFor(CLS, { level, key: "wis", attributes });
    const armor = bestArmor(ARMOR, probe.attr.dex);
    const c = chassisFor(CLS, { level, key: "wis", attributes, spellAttribute: "wis", armor: { category: armor.category, item: armor.item, dexCap: armor.dexCap }, weapon: { category: "simple" } });
    const cr = cantripRank(level);
    const top = Math.min(9, highestRank(level));
    const cfg = { level, practice, feats, cantripRank: cr };

    // The animist's own prepared divine slots.
    const own = animistSlots(level, feats);
    const plan = [];
    for (let r = 1; r <= top; r++) plan.push({ rank: r, spells: fill(DIVINE[r], own[r]) });
    if (own[10]) plan.push({ rank: 10, spells: ["revival"] });
    let prepared = preparedSlots(c, plan);
    // echoing-channel.json (18th): a 2-action heal also heals a second ally with a 1-action heal of the same rank.
    if (feats.has("echoing-channel") && level >= 18) prepared = prepared.map((a) => (a.slug === "heal" ? { ...a, formula: `${a.formula}+${a.rank}d8`, cost: 3, name: "Heal [Echoing Channel]" } : a));

    const apparitions = apparitionSpells(c, level, attuned, feats);
    // The 10th-rank apparition slot (Supreme Incarnation): the highest apparition spell, heightened.
    const cantrips = [
        trySpell("divine-lance", c, { rank: cr }), trySpell("void-warp", c, { rank: cr }),
        ...attuned.map((a) => trySpell(APPARITIONS[a].cantrip, c, { rank: cr })).filter(Boolean).map((a) => ({ ...a, apparition: true })),
    ].filter(Boolean);

    // Vessel spells: the primary's; the medium's two primaries from Dual Invocation (9th); a liturgist's Circle of Spirits
    // reaches every attuned apparition's.
    const primaries = practice === "liturgist" ? attuned : practice === "medium" && level >= 9 ? attuned.slice(0, 2) : attuned.slice(0, 1);
    const vessels = [];
    for (const app of primaries) {
        if (APPARITIONS[app].vessel === "earths-bile") vessels.push(...earthsBile(cr));
        if (APPARITIONS[app].vessel === "garden-of-healing") vessels.push(...gardenOfHealing(cr));
    }
    const focus = Math.min(3, practice === "liturgist" ? attuned.length : 1 + (level >= 7 ? 1 : 0) + (level >= 15 ? 1 : 0));

    const spells = [...cantrips, ...prepared, ...apparitions];
    const shaped = withShapes(spells, feats, { top });
    if (feats.has("spiritual-expansion-spell")) for (const a of spells) { const e = expanded(a); if (e) shaped.push(e); }
    const actions = [...shaped, ...vessels];
    // channelers-stance.json: a stance (one action) for the encounter.
    if (feats.has("channelers-stance")) {
        actions.push({
            id: "channelers-stance", name: "Channeler's Stance", kind: "custom", cost: 1, traits: ["animist", "stance"],
            candidates: (fight, actor) => (actor.effects.some((e) => e.slug === "channelers-stance") ? [] : [{ targets: [actor] }]),
            // Worth the rank on every creature an apparition or vessel spell reaches for the rest of the fight (two pulses a round, about three rounds).
            score: (fight, actor) => cr * Math.min(3, foesOf(fight, actor).length) * 4 * (fight.round <= 2 ? 1 : 0.5),
            run: (fight, actor) => addEffect(actor, { slug: "channelers-stance", feature: "channelers-stance", modifiers: [] }, actor.id),
        });
    }
    // channeled-protection.json: in the stance, after a spell from a slot, +1 status AC and Reflex (+2 from a 7th-rank
    // spell) to the animist and adjacent allies until its next turn.
    if (feats.has("channeled-protection")) {
        actions.push({
            id: "channeled-protection", name: "Channeled Protection", kind: "custom", cost: 1, traits: ["animist"],
            candidates: (fight, actor) => (actor.effects.some((e) => e.slug === "channelers-stance") && stateOf(actor).lastFromSlot ? [{ targets: alliesOf(fight, actor).filter((a) => isUp(a) && distance(actor, a) <= 5) }] : []),
            score: (fight, actor, cand) => cand.targets.reduce((s, t) => s + 0.05 * pressureOn(fight, t), 0),
            run: (fight, actor, choice) => {
                const v = top >= 7 ? 2 : 1;
                for (const t of choice.targets) addEffect(t, { slug: "channeled-protection", feature: "channeled-protection", modifiers: [{ domains: ["ac", "reflex"], value: v, type: "status" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
            },
        });
    }

    const slots = { ...own, ...apparitionSlots(level) };
    const casterFeats = new Set(feats);
    if (feats.has("apparition-stabilization")) casterFeats.add("steady-spellcasting");     // its flat check, DC 15 (13 / 10 later)
    const practiceFeature = PRACTICE_FEATURE[practice];
    const coverage = coverageOf(meta, [...classFeatureSlugs(CLS, level), practiceFeature, ...attuned, ...feats]);
    return {
        id: seat, name: `Animist (${practice})`, side: "party", level, formation: "back", backDistance: 10,
        hp: c.hp, ac: c.ac, speed: c.attr.str >= 2 || armor.category !== "medium" ? 25 : 20, perception: c.perception, saves: c.saves,
        spellDC: c.spellDC, classDC: c.classDC,
        skills: { religion: skillModifier(c.attr.wis, primarySkill(level), level), medicine: skillModifier(c.attr.wis, 1, level) },
        saveAdjustments: saveAdjustmentsAt(CLS, level),
        resources: { slots, focus },
        actions,
        policy: casterPolicy((cand, ctx) => (cand.action.shape === "spiritual-expansion-spell" ? ctx.base - 0.8 * threatPerAction(ctx.fight, ctx.actor) : undefined)),
        plugins: [animistPlugin(cfg), casterPlugin({ feats: casterFeats, label: "animist" })],
        coverage,
        notes: { practice, attuned, armor: armor.name, feats: [...feats] },
    };
}

