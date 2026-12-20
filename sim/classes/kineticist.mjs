/**
 * Kineticist (Rage of Elements): a Constitution-keyed impulse blaster. The Subclass is the gate's first element (air,
 * earth, fire, metal, water, wood); single versus dual gate is a Slot (`picks[0]`: "single" or "dual-<element>").
 * Every number below is read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`), the Paizo snapshot
 * (`sim/data/paizo-feats.json`, `sim/data/paizo-classes.json`, which `chassisFor` uses), and is written here only
 * as the formula pf2e prints.
 *
 * Community guides read for the Default lines (summarised, never copied; remaster-era where there is any — the
 * kineticist is a Rage of Elements class, already written to the remaster's rules, and Player Core 2 left it alone):
 *
 *   RPGBOT, Kineticist Handbook (PF2) ................ https://rpgbot.net/p2/characters/classes/kineticist/
 *   Vamp By Day's Kineticist guide (Paizo forums) .... https://paizo.com/threads/rzs43v1l?Vamp-By-Days-Kineticist-guide
 *   Sanityfaerie, "rough analysis of what the elements are good for" (Paizo forums)
 *                                                       https://paizo.com/threads/rzs43us2?Kineticist-rough-analysis-of-what-the
 *   HunterIV4's Kineticist Guide (r/Pathfinder2e) .... https://www.reddit.com/r/Pathfinder2e/comments/153hsgh/hunteriv4s_kineticist_guide_draft_release/
 *   "Brainstorming a lower level fire Kineticist" (r/Pathfinder2e)
 *                                                       https://www.reddit.com/r/Pathfinder2e/comments/15pzvs9/brainstorming_a_lower_level_fire_kineticist/
 *   (Gortle has no kineticist guide; the Zenith "guide to the guides" lists the ones above.)
 *
 * What they agree on, and what the lines below take from it:
 * - Single or dual: no consensus (RPGBOT calls it a wash; Sanityfaerie leans dual for most players, single for the
 *   fire damage build). Single is the Default; dual is the Slot, measured by Swaps.
 * - Junctions: critical blast is the safe first pick for fire, metal and wood; aura junctions for fire and water;
 *   skill junctions last everywhere. The single-gate line takes critical blast (5th), resistance (9th), aura (13th),
 *   skill (17th). Dissent: the fire-aura builders (Sanityfaerie, the Vamp By Day thread) take fire's aura junction
 *   first. A dual gate takes the first element's impulse junction (5th), critical blast (9th), resistance (13th) and
 *   aura (17th).
 * - Per element, the signature picks: fire — Flying Flame, Blazing Wave ("the highest damage before 18th"), Thermal
 *   Nimbus with the aura junction (the thread's favourite stance), Solar Detonation; air — Aerial Boomerang, Lightning
 *   Dash, Storm Spiral, and its mobility utilities; earth — Armor in Earth, Tremor, Weight of Stone, Spike Skin; metal —
 *   Metal Carapace, Shard Strike, Magnetic Pinions, Retch Rust, Shattershields; water — Tidal Hands, Winter's Clutch,
 *   Deflecting Wave, Call the Hurricane, Sea Glass Guardians; wood — Hail of Splinters ("phenomenal" opener),
 *   Hardwood Armor, Tumbling Lumber, Sanguivolent Roots, Orchard's Endurance. Weapon Infusion for a 30-foot element.
 *   Stance builders take Aura Shaping and Imperious Aura; sustain builders Effortless Impulse; Kinetic Pinnacle at 20th.
 *   Dissent: an overflow-heavy line skips stances (Sanityfaerie: pick overflow or aura, not both).
 *
 * The Default lines (`LINES`): the gate's two impulses, a class feat at 1st and every even level, and the impulse of
 * each Gate's Threshold (Expand the Portal) at 5th, 9th, 13th and 17th — slots 5, 9, 13 and 17.
 *
 * Chassis and class features:
 * - Hit Points, saves, armor, Perception, class DC: the snapshot through `chassisFor` (Kinetic Expertise, Mastery and
 *   Legend; Kinetic Durability, Quickness, Greater Kinetic Durability as save adjustments; Will and Perception
 *   Expertise; Light Armor Expertise and Mastery). Weapon Expertise and Specialization reach no blast: pf2e's blast
 *   damage domains (`elemental-blast.ts`) are not the weapon domains the specialization selects.
 * - Impulse attack: class DC − 10 + a gate attenuator's item bonus (+1 at 3rd, +2 at 11th).
 * - Elemental Blast (`actions/class/kineticist/elemental-blast.json`): 1 or 2 actions (2 adds Constitution as a
 *   status bonus), `1 + floor((L − 1) / 4)` dice; air d6 electricity 60 ft, earth d8 bludgeoning 30, fire d6 fire 60,
 *   metal d8 slashing 30, water d8 cold 30, wood d8 bludgeoning 30. Both the ranged blast and the melee blast (adding
 *   Strength) are played; the melee one only against a foe already adjacent, so a kineticist caught in melee stops
 *   drawing Reactive Strikes with ranged blasts.
 * - Kinetic Aura and Channel Elements: the aura is up as each fight starts and falls on an overflow impulse or a
 *   knock-out; Channel Elements raises it with a 1-action blast or a 1-action stance impulse inside it. Stances end
 *   with the aura. Final Gate (19th): the aura rises free at the start of the turn, blast and all.
 * - Impulse junction (`kinetic-gate.json`), on a 2-action-or-more impulse of the element, once a round: fire one die
 *   size larger (on the formulas, every such fire impulse), earth +1 circumstance AC, metal half the level to melee
 *   attackers, wood temporary Hit Points equal to the level. Air's half Stride and water's 5-foot shove are not
 *   modelled.
 * - Gate junctions (`<element>-gate.json`): critical blasts (air push 10, earth prone, fire 1d6 persistent fire and
 *   metal 1d6 bleed plus the attenuator, water 2 splash a die, wood immobilized until its next turn ends); elemental
 *   resistance (level, immunity at 17th; air and metal electricity, earth and wood poison, fire cold and fire, water
 *   fire); aura junctions (fire: weakness to the kineticist's fire half the level in the aura; wood: 1/2/3 temporary
 *   Hit Points to allies starting a turn in it; water: allies in it resist fire half the level).
 *
 * The impulses and feats played are listed in `IMPULSES` below with pf2e's formula; `meta.marks` says why every
 * other one is Inert or Unmodelled.
 *
 * Mechanics built here, on the engine's events:
 * - **Stances** (one at a time, ending with the aura): Thermal Nimbus, Kindle Inner Flames, Ghosts in the Storm,
 *   Crowned in Tempest's Fury, Winter Sleet, Drowning Mist, Sea Glass Guardians, Ravel of Thorns, Drifting Pollen,
 *   Orchard's Endurance, Shattershields, Steam Knight, Assume Earth's Mantle. "In the aura" is within its size
 *   (10 feet; Aura Shaping's maximum when taken) in the one-dimensional model.
 * - **Sustained impulses**: an impulse that lasts "until the end of your next turn" and can be Sustained keeps going
 *   while a 1-action Sustain is spent each turn; Effortless Impulse Sustains the best one free.
 * - **Reactions** (one a round): Deflecting Wave, Consume Power, Calcifying Sand, Volcanic Escape, read off the
 *   damage type of the attacker's action in progress.
 * - A die of damage an impulse adds to a Strike or blast (Furnace Form, Alloy Flesh and Steel, Rebirth in Living
 *   Stone, Crowned in Tempest's Fury, Ignite the Sun, a Kindle Inner Flames or Ghosts in the Storm rune) is rolled as
 *   the hit lands, doubled on a critical.
 *
 * Approximations: areas are capped (`AREA_CAP`); forced movement into hazards, lingering terrain (except the
 * Shattered Mountain's falling rocks and Winter Sleet's ice), and the air and water impulse junctions are not
 * modelled; Glacial Prison's frozen state costs the target its next turn unless it is attacked first; Burning Demand's
 * failure is read as the target obeying (one action lost); Infinite Expanse's fleeing as slowed 2; Two-Element
 * Infusion's blast uses the first element's damage type; Lightning Dash, Lava Leap and Ash Strider move the kineticist
 * only as far as their damage needs; Spike Skin is cast on the front-line ally before the day's first fight.
 */
import { AREA_CAP, areaTargets, dealDamage, heal, saveAction, stride, strike } from "../engine/actions.mjs";
import { at, runes } from "../chassis.mjs";
import { addCondition, addEffect, has, removeCondition } from "../rules/conditions.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../rules/degree.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { addObstacle, moveToward, pointToward, removeObstacles, retreat } from "../engine/grid.mjs";
import { bestFog, bestMounds, bestWall, worthOf } from "./walls.mjs";
import { alliesOf, distance, foesOf, hasTrait, isUp, reachOf, withinReach } from "../engine/state.mjs";
import { planValue, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { paizoItem } from "../catalogue.mjs";
import { chassisFor, featureLevel, saveAdjustmentsAt } from "./paizo.mjs";

import { extraImpulses, extraPlugin, extraStances, fromBeast, transformation } from "./kineticist/extras.mjs";

const SLUG = "kineticist";
const ELEMENTS = ["air", "earth", "fire", "metal", "water", "wood"];
/** versatile-blasts.json: the second damage types each element's blast may take. */
const VERSATILE = { air: ["cold"], earth: ["poison"], fire: ["cold"], metal: ["electricity"], water: ["acid"], wood: ["poison"] };

/* ------------------------------------------------------------------------------------------------ */
/*  Default lines                                                                                   */
/* ------------------------------------------------------------------------------------------------ */

/** Per element: the gate's two impulses, then slot → feat (class feat levels, and the thresholds 5/9/13/17). */
const LINES = {
    air: {
        gate: ["aerial-boomerang", "whisper-on-the-wind"],
        slots: { 1: "four-winds", 2: "kinetic-activation", 4: "lightning-dash", 5: "air-shroud", 6: "clear-as-air", 8: "storm-spiral", 9: "cyclonic-ascent", 10: "chain-infusion", 12: "ghosts-in-the-storm", 13: "wiles-on-the-wind", 14: "body-of-air", 16: "imperious-aura", 17: "flinging-updraft", 18: "crowned-in-tempests-fury", 20: "kinetic-pinnacle" },
    },
    earth: {
        gate: ["tremor", "armor-in-earth"],
        slots: { 1: "weapon-infusion", 2: "geologic-attunement", 4: "calcifying-sand", 5: "igneogenesis", 6: "weight-of-stone", 8: "spike-skin", 9: "sand-snatcher", 10: "chain-infusion", 12: "rock-rampart", 13: "rattle-the-earth", 14: "assume-earths-mantle", 16: "effortless-impulse", 17: "swim-through-earth", 18: "the-shattered-mountain-weeps", 20: "kinetic-pinnacle" },
    },
    fire: {
        gate: ["flying-flame", "scorching-column"],
        slots: { 1: "burning-jet", 2: "kinetic-activation", 4: "blazing-wave", 5: "thermal-nimbus", 6: "volcanic-escape", 8: "solar-detonation", 9: "kindle-inner-flames", 10: "aura-shaping", 12: "furnace-form", 13: "burning-demand", 14: "effortless-impulse", 16: "imperious-aura", 17: "architect-of-flame", 18: "all-shall-end-in-flames", 20: "kinetic-pinnacle" },
    },
    metal: {
        gate: ["metal-carapace", "shard-strike"],
        slots: { 1: "weapon-infusion", 2: "magnetic-pinions", 4: "magnetic-field", 5: "plate-in-treasure", 6: "consume-power", 8: "retch-rust", 9: "scrap-barricade", 10: "chain-infusion", 12: "shattershields", 13: "rain-of-razors", 14: "alloy-flesh-and-steel", 16: "effortless-impulse", 17: "conductive-sphere", 18: "hell-of-1-000-000-needles", 20: "kinetic-pinnacle" },
    },
    water: {
        gate: ["tidal-hands", "winters-clutch"],
        slots: { 1: "weapon-infusion", 2: "deflecting-wave", 4: "winter-sleet", 5: "oceans-balm", 6: "driving-rain", 8: "call-the-hurricane", 9: "torrent-in-the-blood", 10: "aura-shaping", 12: "sea-glass-guardians", 13: "glacial-prison", 14: "drowning-mist", 16: "imperious-aura", 17: "impenetrable-fog", 18: "ride-the-tsunami", 20: "kinetic-pinnacle" },
    },
    wood: {
        gate: ["hail-of-splinters", "hardwood-armor"],
        slots: { 1: "weapon-infusion", 2: "timber-sentinel", 4: "tumbling-lumber", 5: "ravel-of-thorns", 6: "dash-of-herbs", 8: "sanguivolent-roots", 9: "drifting-pollen", 10: "aura-shaping", 12: "witchwood-seed", 13: "hedge-maze", 14: "orchards-endurance", 16: "imperious-aura", 17: "wooden-palisade", 18: "the-thousand-lashes-of-the-weeping-willow", 20: "kinetic-pinnacle" },
    },
};

/** Composite impulses by their two elements (the snapshot's traits), and the one Elemental Overlap takes per element. */
const COMPOSITES = {
    "lava-leap": ["earth", "fire"], "whirling-grindstone": ["earth", "metal"], "living-bonfire": ["fire", "wood"],
    "rain-of-rust": ["metal", "water"], "ambush-bladderwort": ["water", "wood"], "ash-strider": ["air", "fire"],
    "desert-wind": ["air", "earth"], "elemental-artillery": ["metal", "wood"], "jagged-berms": ["earth", "wood"],
    "lightning-rod": ["air", "metal"], "molten-wire": ["fire", "metal"], "rising-hurricane": ["air", "water"],
    "roiling-mudslide": ["earth", "water"], "steam-knight": ["fire", "water"], "tree-of-duality": ["air", "wood"],
    "liberating-dive": ["air", "metal"],
};
const OVERLAP = { air: "ash-strider", earth: "lava-leap", fire: "molten-wire", metal: "molten-wire", water: "roiling-mudslide", wood: "elemental-artillery" };

/** The composite a dual gate's second threshold takes, if one of its level exists for the pair. */
function compositeFor(a, b) {
    const order = ["lava-leap", "whirling-grindstone", "molten-wire", "steam-knight", "roiling-mudslide", "lightning-rod", "rising-hurricane", "ash-strider", "elemental-artillery"];
    return order.find((s) => COMPOSITES[s].includes(a) && COMPOSITES[s].includes(b)) ?? null;
}

/** The feats taken at each slot for a Build: the element's line, or a dual gate's variation of it. */
function lineFor(primary, second) {
    const P = LINES[primary];
    if (!second) return { gate: [...P.gate], slots: { ...P.slots } };
    const S = LINES[second];
    const slots = { ...P.slots, 1: S.gate[1], 2: P.gate[1], 5: S.slots[4], 6: "two-element-infusion", 9: compositeFor(primary, second) ?? S.slots[8] };
    return { gate: [P.gate[0], S.gate[0]], slots };
}

const FEAT_SLOTS = [1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14, 16, 17, 18, 20];
const THRESHOLDS = [5, 9, 13, 17];

/* ------------------------------------------------------------------------------------------------ */
/*  The Catalogue: what is played, and why the rest is not                                         */
/* ------------------------------------------------------------------------------------------------ */

/** Impulses and feats this spec plays (see `impulseActions`, the stances and the plugin). */
const PLAYED = [
    // air
    "aerial-boomerang", "lightning-dash", "storm-spiral", "ghosts-in-the-storm", "crowned-in-tempests-fury", "infinite-expanse-of-bluest-heaven",
    // earth
    "tremor", "armor-in-earth", "calcifying-sand", "weight-of-stone", "sand-snatcher", "spike-skin", "assume-earths-mantle", "rebirth-in-living-stone", "the-shattered-mountain-weeps",
    // fire
    "flying-flame", "scorching-column", "blazing-wave", "thermal-nimbus", "volcanic-escape", "kindle-inner-flames", "solar-detonation", "burning-demand", "furnace-form", "all-shall-end-in-flames", "ignite-the-sun",
    // metal
    "shard-strike", "metal-carapace", "magnetic-pinions", "consume-power", "retch-rust", "rain-of-razors", "shattershields", "alloy-flesh-and-steel", "hell-of-1-000-000-needles",
    // water
    "tidal-hands", "winters-clutch", "deflecting-wave", "oceans-balm", "winter-sleet", "driving-rain", "torrent-in-the-blood", "call-the-hurricane", "glacial-prison", "drowning-mist", "sea-glass-guardians", "ride-the-tsunami",
    // wood
    "hail-of-splinters", "hardwood-armor", "timber-sentinel", "tumbling-lumber", "ravel-of-thorns", "dash-of-herbs", "sanguivolent-roots", "drifting-pollen", "witchwood-seed", "orchards-endurance", "the-thousand-lashes-of-the-weeping-willow", "rouse-the-forests-fury",
    // composite
    "lava-leap", "whirling-grindstone", "molten-wire", "roiling-mudslide", "lightning-rod", "rising-hurricane", "ash-strider", "elemental-artillery", "steam-knight",
    // general
    "weapon-infusion", "two-element-infusion", "chain-infusion", "aura-shaping", "effortless-impulse", "imperious-aura", "kinetic-pinnacle", "elemental-overlap", "safe-elements",
    // walls, mounds and fog (classes/walls.mjs) and the blast's second damage type
    "rock-rampart", "wooden-palisade", "scrap-barricade", "barrier-of-boreal-frost", "architect-of-flame", "hedge-maze", "jagged-berms", "impenetrable-fog", "versatile-blasts",
    // kineticist/extras.mjs
    "fresh-produce", "geologic-attunement", "elemental-transformation", "rattle-the-earth", "body-of-air", "liberating-dive", "nourishing-gate", "turn-the-wheel-of-seasons",
    "usurp-the-lunar-reins", "air-shroud", "ambush-bladderwort", "command-elemental", "living-bonfire", "magnetic-field", "rain-of-rust", "clear-as-air", "counter-element",
    "crawling-fire", "desert-wind", "fearsome-familiar", "tree-of-duality", "conductive-sphere",
];

/** Class features the spec plays (chassis ranks and the gate's machinery). */
const FEATURES_PLAYED = [
    "kinetic-aura", "kinetic-gate", "impulses", "gates-threshold", "gate-junction", "second-gates-threshold", "third-gates-threshold",
    "fourth-gates-threshold", "final-gate", "will-expertise", "kinetic-expertise", "kinetic-mastery", "kinetic-legend", "perception-expertise",
    "light-armor-expertise", "light-armor-mastery",
];

const inert = (reason) => ({ status: "inert", reason });
const UTILITY = "utility or exploration; nothing in the benchmark's fights";

const MARKS = {
    // Features with nothing to play.
    "reflow-elements": inert("retraining at daily preparations"),
    "double-reflow": inert("retraining at daily preparations"),
    "weapon-expertise": inert("weapon proficiency; no blast uses it"),
    "weapon-specialization": inert("adds to weapon damage domains, which no blast uses (elemental-blast.ts)"),
    // General feats.
    "extended-kinesis": inert(UTILITY),
    "elemental-familiar-kineticist": inert("a familiar's utility"), "kinetic-activation": inert("activating items; none in the benchmark"),
    "voice-of-elements": inert("speech with elementals"), 
    
    
    "purify-element": inert(UTILITY), 
    "rapid-reattunement": inert("retraining"),
    "elemental-apotheosis": inert("Speeds and darkvision"), "omnikinesis": inert("retraining"),
    // Air.
    "air-cushion": inert(UTILITY), "four-winds": inert("allies' half Strides; positions are not a grid"), "whisper-on-the-wind": inert(UTILITY),
    
    "flinging-updraft": inert("repositioning; no grid"),
    "cyclonic-ascent": inert("flight; no grid"), "wiles-on-the-wind": inert(UTILITY), 
    // Earth.
    "stepping-stones": inert(UTILITY), 
    "igneogenesis": inert(UTILITY), "swim-through-earth": inert("burrowing; no grid"),
    
    // Fire.
    "burning-jet": inert("a Stride; positions are not a grid"), "eternal-torch": inert(UTILITY),
    
    "walk-through-the-conflagration": inert("teleportation between fires"),
    // Metal.
    "flashforge": inert(UTILITY), 
    "plate-in-treasure": inert(UTILITY), 
    "beasts-of-slumbering-steel": inert("mounts; no grid"),
    // Water.
    "return-to-the-sea": inert(UTILITY), 
    
    // Wood.
    "born-to-the-trees": inert(UTILITY),
    
    
    // Composite.
    
    
    
    
};

export const meta = {
    id: "kineticist",
    catalogue: { class: SLUG },
    name: "Kineticist",
    subclasses: [...ELEMENTS],
    defaultSubclass: "earth",
    /** Slot 0: single or dual gate. The class feat slots list the fire line's default first, then what else is played. */
    slots: (() => {
        const out = { 0: ["single", ...ELEMENTS.map((e) => `dual-${e}`)] };
        for (const s of FEAT_SLOTS) {
            const def = LINES.fire.slots[s];
            const sameLevel = PLAYED.filter((slug) => (paizoItem(slug)?.level ?? 99) === s && slug !== def);
            out[s] = [def, ...sameLevel];
        }
        return out;
    })(),
    handles: [...PLAYED, ...FEATURES_PLAYED],
    partial: {
        "geologic-attunement": "from 13th, when its tremorsense is precise; before that it finds nobody the engine hides from the kineticist",
        "elemental-transformation": "taken when an overflow has closed the gate, as the Druid's elemental form",
        "rattle-the-earth": "the shaking alone, without the fissures or the collapse",
        "body-of-air": "the reaction alone, taken at a blow of twice its resistance; Sustaining the form is not played",
        "usurp-the-lunar-reins": "flood and modulate, as difficult ground for the foes",
        "ambush-bladderwort": "the seed goes before the ally the foe is nearest to; its fruit is not played",
        "command-elemental": "a commanded elemental loses its turns, and does nothing for the kineticist",
        "living-bonfire": "the blast gains the fire; its range is still measured from the kineticist",
        "magnetic-field": "difficult ground whichever way the creature moves; metal armor is not known",
        "rain-of-rust": "on creatures of metal; metal armor is not known",
        "clear-as-air": "used again within 10 minutes, it is as strong as the first time",
        "counter-element": "the effect is not turned on another (12th)",
        "crawling-fire": "the beast is not attacked",
        "desert-wind": "foes in the aura are concealed from nobody",
        "fearsome-familiar": "the familiar it needs is taken as had",
        "conductive-sphere": "it either moves or strikes as it is Sustained",
        "fresh-produce": "eaten as the ally's turn begins, for one of its actions",
    },
    marks: MARKS,
};

/* ------------------------------------------------------------------------------------------------ */
/*  Elements                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

const BLAST = {
    air: { name: "Air", die: 6, type: "electricity", range: 60 },
    earth: { name: "Earth", die: 8, type: "bludgeoning", range: 30 },
    fire: { name: "Fire", die: 6, type: "fire", range: 60 },
    metal: { name: "Metal", die: 8, type: "slashing", range: 30 },
    water: { name: "Water", die: 8, type: "cold", range: 30 },
    wood: { name: "Wood", die: 8, type: "bludgeoning", range: 30 },
};
const RESIST = { air: ["electricity"], earth: ["poison"], fire: ["cold", "fire"], metal: ["electricity"], water: ["fire"], wood: ["poison"] };
const STEP = { 4: 6, 6: 8, 8: 10, 10: 12, 12: 12 };

const LEVEL = {
    threshold: featureLevel(SLUG, /^Gate's Threshold/) ?? 5,
    second: featureLevel(SLUG, /^Second Gate's Threshold/) ?? 9,
    third: featureLevel(SLUG, /^Third Gate's Threshold/) ?? 13,
    fourth: featureLevel(SLUG, /^Fourth Gate's Threshold/) ?? 17,
    finalGate: featureLevel(SLUG, /^Final Gate/) ?? 19,
};

/** The engine's own caps (`AREA_CAP`), applied up front so the spec reads the same number. */
function area(type, size, { wide = false, maxTargets } = {}) {
    return { type, size, maxTargets: maxTargets ?? AREA_CAP[type]?.(size, wide) };
}

const half = (n) => Math.floor(n / 2);
const elementsOf = (slug) => COMPOSITES[slug] ?? (paizoItem(slug)?.traits ?? []).filter((t) => ELEMENTS.includes(t));

/* ------------------------------------------------------------------------------------------------ */
/*  The kineticist's state for one fight                                                             */
/* ------------------------------------------------------------------------------------------------ */

function stateOf(actor) {
    return (actor.memory.kineticist ??= freshState());
}

function freshState() {
    return {
        aura: true, stance: null, boomerang: null, woodTemp: false, carapaceBroken: false, junctionRound: -1,
        sustained: new Map(), current: new Map(), turnActor: null, plates: 4, tree: null, rocks: null,
        wired: new Map(), muddy: new Map(), immune: new Set(), roundSaves: new Set(), pinnacleRound: -1, moved: new Map(),
    };
}

/** Whether `c` is in the kineticist's aura now (the aura must be up). */
function inAura(cfg, owner, c) {
    return stateOf(owner).aura && distance(owner, c) <= cfg.auraSize;
}

/** Whether the policy may take `action` against `target` now: impulses need the aura, blasts their range. */
function allowedNow(actor, action, target, cfg) {
    const m = stateOf(actor);
    if (action.impulse && !m.aura) return false;
    if (action.maxRange != null && target && distance(actor, target) > action.maxRange) return false;
    if (action.minRange != null && target && distance(actor, target) <= action.minRange) return false;
    if (action.kind === "raise-shield" && m.carapaceBroken) return false;
    if (action.overflowGuard && m.stance && cfg) return true;
    return true;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Impulses                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

/** A save impulse. `junction` when it costs two actions or more (the gate's impulse junction). */
function saveImpulse({ id, name, elements, cost, damage, type, save, area: a, range, overflow = false, effects, basic = true, incapacitation = false, feat = id }) {
    return {
        id, name, kind: "save", cost, dc: "class", save, basic,
        damage: damage ? (Array.isArray(damage) ? damage : [damage]).map((d) => (typeof d === "string" ? { formula: d, type } : d)) : undefined,
        type, area: a, ...(range ? { range } : {}), ...(incapacitation ? { incapacitation: true } : {}),
        traits: [...elements, "impulse", "kineticist", "primal", ...(overflow ? ["overflow"] : [])],
        impulse: true, overflow, junction: cost >= 2, elements, feat,
        ...(effects ? { effects } : {}),
    };
}

/** A custom impulse: needs the aura, carries its elements for the junction. */
function customImpulse(o) {
    return { kind: "custom", traits: [...o.elements, "impulse", "kineticist", "primal", ...(o.overflow ? ["overflow"] : [])], impulse: true, junction: (o.cost ?? 1) >= 2, feat: o.id, ...o };
}

/** Foes whose position lies within `size` feet of `centre`, nearest first, capped as the engine caps an area. */
function caughtAround(fight, actor, centre, type, size, cap) {
    const foes = foesOf(fight, actor).filter((f) => distance(f, centre) <= size);
    foes.sort((a, b) => distance(a, centre) - distance(b, centre));
    return foes.slice(0, cap ?? AREA_CAP[type]?.(size) ?? foes.length);
}

/** An impulse attack Strike (not a blast). */
function impulseStrike(cfg, { id, damage, type, extra, range, reach, traits = [] }) {
    return {
        id, kind: "strike", attack: cfg.attack, damage, type, traits: ["impulse", "kineticist", "primal", ...traits],
        ...(range ? { range } : { reach: reach ?? 5 }), ...(extra ? { extra } : {}), feature: id,
    };
}

/**
 * The actions an impulse or feat gives at this Build: `k` is the build's context. Each carries `feat` for coverage.
 * Formulas are pf2e's, with `s(from, per)` = floor((L − from) / per).
 */
function impulseActions(slug, k) {
    const { L, s, fd, cfg } = k;
    const els = elementsOf(slug);
    const prone = [{ type: "condition", slug: "prone" }];
    const SI = (o) => saveImpulse({ elements: els, feat: slug, ...o });
    switch (slug) {
        // ---- air
        case "aerial-boomerang": return [SI({ id: slug, name: "Aerial Boomerang", cost: 2, damage: `${s(1, 2) + 2}d4`, type: "slashing", save: "reflex", area: area("line", 60) })];
        case "lightning-dash": return [SI({ id: slug, name: "Lightning Dash", cost: 2, overflow: true, damage: `${s(4, 3) + 2}d12`, type: "electricity", save: "reflex", area: area("line", 30 + 5 * s(4, 3)) })];
        case "storm-spiral": return [SI({ id: slug, name: "Storm Spiral", cost: 3, overflow: true, damage: [{ formula: `${s(8, 3) + 3}d12`, type: "electricity" }, { formula: "1d10", type: "sonic" }], type: "electricity", save: "reflex", area: area("burst", 20), range: 60 })];
        case "infinite-expanse-of-bluest-heaven": return [SI({
            id: slug, name: "Infinite Expanse of Bluest Heaven", cost: 3, overflow: true, save: "will", area: area("burst", 20), range: 100,
            effects: {
                success: [{ type: "condition", slug: "off-guard", duration: { turns: 2, phase: "end", of: "actor" } }],
                failure: [{ type: "condition", slug: "off-guard", duration: { turns: 2, phase: "end", of: "actor" } }, { type: "condition", slug: "slowed", value: 2, duration: { turns: 1, phase: "end", of: "target" } }],
                criticalFailure: [{ type: "condition", slug: "off-guard", duration: { turns: 2, phase: "end", of: "actor" } }, { type: "condition", slug: "slowed", value: 2, duration: { turns: 1, phase: "end", of: "target" } }],
            },
        })];
        // ---- earth
        case "tremor": return [SI({ id: slug, name: "Tremor", cost: 2, overflow: true, damage: `${Math.ceil(L / 2)}d8`, type: "bludgeoning", save: "fortitude", area: area("burst", 10), range: 30, effects: { criticalFailure: prone } })];
        case "weight-of-stone": return [SI({ id: slug, name: "Weight of Stone", cost: 3, overflow: true, damage: `${s(6, 2) + 4}d8`, type: "bludgeoning", save: "reflex", area: area("burst", 10), range: 120 })];
        case "the-shattered-mountain-weeps": return [customImpulse({
            id: slug, name: "The Shattered Mountain Weeps", elements: els, cost: 3, overflow: true,
            spec: SI({ id: slug, name: "The Shattered Mountain Weeps", cost: 3, overflow: true, damage: `${L >= 20 ? 10 : 9}d10`, type: "bludgeoning", save: "fortitude", area: area("burst", 20), range: 120, effects: { failure: prone, criticalFailure: prone } }),
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 120).map((f) => ({ targets: areaTargets(fight, actor, { area: area("burst", 20) }, f), centre: { ...f.position } })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: cand.action.spec, targets: cand.targets }, state) * 1.4,
            run: (fight, actor, choice) => {
                saveAction(fight, actor, { action: choice.action.spec, targets: choice.targets });
                stateOf(actor).rocks = { centre: choice.centre, formula: `${L >= 20 ? 4 : 3}d10`, until: fight.round + 10 };
            },
        })];
        // ---- fire
        case "flying-flame": return [SI({ id: slug, name: "Flying Flame", cost: 2, damage: fd(s(1, 2) + 1, 6), type: "fire", save: "reflex", area: area("line", 30, { maxTargets: 3 }) })];
        case "scorching-column": return [SI({ id: slug, name: "Scorching Column", cost: 3, overflow: true, damage: fd(s(1, 3) + 1, 6), type: "fire", save: "reflex", area: area("burst", 5), range: 60 })];
        case "blazing-wave": return [SI({ id: slug, name: "Blazing Wave", cost: 2, overflow: true, damage: fd(s(4, 2) + 4, 6), type: "fire", save: "reflex", area: area("cone", 30), effects: { criticalFailure: prone } })];
        case "solar-detonation": return [SI({
            id: slug, name: "Solar Detonation", cost: 3, overflow: true, incapacitation: true, damage: fd(s(8, 2) + 6, 6), type: "fire", save: "reflex", area: area("burst", 20), range: 60,
            // The vitality half harms only undead and void-healing creatures; the benchmark has neither.
            effects: {
                success: [{ type: "condition", slug: "dazzled", duration: { turns: 1, phase: "start", of: "actor" } }],
                failure: [{ type: "condition", slug: "blinded", duration: { turns: 1, phase: "start", of: "actor" } }],
                criticalFailure: [{ type: "condition", slug: "blinded", duration: { turns: 10, phase: "start", of: "actor" } }],
            },
        })];
        case "burning-demand": {
            const burn = [{ type: "damage", formula: fd(half(L) + 2, 6), damageType: "fire" }, { type: "persistent", formula: `${s(12, 2) + 2}d6`, damageType: "fire" }];
            return [SI({
                id: slug, name: "Burning Demand", cost: 2, overflow: true, save: "fortitude", range: 30, area: { type: "single" },
                effects: { failure: [{ type: "condition", slug: "stunned", value: 1 }], criticalFailure: [{ type: "condition", slug: "stunned", value: 1 }, ...burn] },
            })];
        }
        case "all-shall-end-in-flames": return [SI({ id: slug, name: "All Shall End in Flames", cost: 3, overflow: true, damage: fd(L >= 20 ? 15 : 13, 6), type: "fire", save: "reflex", area: area("burst", 30), range: 500 })];
        case "ignite-the-sun": return [sustainedImpulse(k, {
            id: slug, name: "Ignite the Sun", cost: 2, range: 500,
            spec: (size) => SI({ id: slug, name: "Ignite the Sun", cost: 2, damage: fd(7, 6), type: "fire", save: "reflex", area: area("burst", size), range: 500 }),
            onCast: (fight, actor, entry) => (entry.size = 5),
            pulse: (fight, actor, entry, centre) => {
                const spec = entry.spec(entry.size);
                saveAction(fight, actor, { action: spec, targets: areaTargets(fight, actor, spec, centre) });
            },
            onSustain: (entry) => (entry.size += 5),
        })];
        // ---- metal
        case "shard-strike": return [
            SI({ id: "shard-strike-shards", name: "Shard Strike (shards)", cost: 2, damage: `${s(1, 2) + 1}d6`, type: "slashing", save: "reflex", area: area("cone", 15), effects: { criticalFailure: [{ type: "persistent", formula: "1d6", damageType: "bleed" }] } }),
            SI({ id: "shard-strike-spines", name: "Shard Strike (spines)", cost: 2, damage: `${s(1, 2) + 1}d6`, type: "piercing", save: "reflex", area: area("line", 30), effects: { criticalFailure: [{ type: "condition", slug: "clumsy", value: 1, duration: { turns: 1, phase: "start" } }] } }),
        ];
        case "magnetic-pinions": {
            const n = s(1, 2) + 1;
            const shot = impulseStrike(cfg, { id: "magnetic-pinions-shot", damage: `${n}d4`, type: "bludgeoning", extra: [{ formula: `${n}d4`, type: "piercing" }], range: 60 });
            return [customImpulse({
                id: slug, name: "Magnetic Pinions", elements: els, cost: 3, overflow: true, attacksCounted: 3,
                candidates: (fight, actor) => {
                    const t = foesOf(fight, actor).filter((f) => distance(actor, f) <= 60).sort((a, b) => b.hp - a.hp).slice(0, 3);
                    return t.length ? [{ targets: t }] : [];
                },
                score: (fight, actor, cand, state) => cand.targets.reduce((sum, t) => sum + scoreOf(fight, actor, { action: shot, targets: [t] }, state), 0),
                run: (fight, actor, choice) => {
                    const m = actor.attacksMade;
                    for (const t of choice.targets) if (isUp(t)) strike(fight, actor, { action: shot, targets: [t] }, { attacksMade: m });
                },
            })];
        }
        case "retch-rust": return [SI({ id: slug, name: "Retch Rust", cost: 2, overflow: true, damage: `${s(8, 2) + 4}d10`, type: "slashing", save: "fortitude", area: area("cone", 30) })];
        case "rain-of-razors": return [SI({ id: slug, name: "Rain of Razors", cost: 3, overflow: true, damage: `${s(12, 2) + 9}d6`, type: "slashing", save: "reflex", area: area("burst", 20), range: 60 })];
        case "hell-of-1-000-000-needles": return [sustainedImpulse(k, {
            id: slug, name: "Hell of 1,000,000 Needles", cost: 3, overflow: true, range: 500,
            spec: () => SI({
                id: slug, name: "Hell of 1,000,000 Needles", cost: 3, overflow: true, damage: `${L >= 20 ? 17 : 13}d6`, type: "piercing", save: "reflex", area: area("burst", 15), range: 500,
                effects: {
                    failure: [{ type: "condition", slug: "immobilized", duration: { turns: 2, phase: "end", of: "target" } }],
                    criticalFailure: [{ type: "condition", slug: "immobilized", duration: { turns: 2, phase: "end", of: "target" } }, { type: "condition", slug: "off-guard", duration: { turns: 2, phase: "end", of: "target" } }],
                },
            }),
            sustainSpec: () => SI({ id: `${slug}-lightning`, name: "Hell of 1,000,000 Needles (lightning)", cost: 1, damage: "3d12", type: "electricity", save: "reflex", area: area("burst", 15), range: 500 }),
        })];
        // ---- water
        case "tidal-hands": return [SI({ id: slug, name: "Tidal Hands", cost: 2, overflow: true, damage: `${s(1, 2) + 1}d8`, type: "bludgeoning", save: "reflex", area: area("cone", 30), effects: { criticalFailure: [{ type: "push", feet: 5 }] } })];
        case "winters-clutch": return [SI({ id: slug, name: "Winter's Clutch", cost: 2, damage: `${s(1, 2) + 2}d4`, type: "cold", save: "reflex", area: area("burst", 10), range: 60 })];
        case "driving-rain": return [SI({ id: slug, name: "Driving Rain", cost: 3, overflow: true, damage: `${s(6, 2) + 3}d8`, type: "bludgeoning", save: "reflex", area: area("burst", 15), range: 120 })];
        case "call-the-hurricane": return [SI({ id: slug, name: "Call the Hurricane", cost: 2, overflow: true, damage: `${s(8, 2) + 6}d8`, type: "bludgeoning", save: "reflex", area: area("emanation", 20), effects: { failure: [{ type: "push", feet: 10 }], criticalFailure: [{ type: "push", feet: 20 }] } })];
        case "glacial-prison": return [SI({
            id: slug, name: "Glacial Prison", cost: 2, overflow: true, incapacitation: true, save: "fortitude", range: 120, area: { type: "single" },
            effects: {
                success: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 1, phase: "end", of: "target" } }],
                failure: [{ type: "effect", effect: { slug: "glacial-prison", frozen: true, duration: { turns: 2, phase: "end", of: "actor" } } }],
                criticalFailure: [{ type: "effect", effect: { slug: "glacial-prison", frozen: true, slowAfter: true, duration: { turns: 2, phase: "end", of: "actor" } } }],
            },
        })];
        case "ride-the-tsunami": return [SI({ id: slug, name: "Ride the Tsunami", cost: 3, overflow: true, damage: "10d10", type: "bludgeoning", save: "reflex", area: area("cone", 60), effects: { failure: [{ type: "push", feet: 20 }], criticalFailure: [{ type: "push", feet: 40 }] } })];
        case "oceans-balm": return [healImpulse(k, { id: slug, name: "Ocean's Balm", cost: 1, reach: 5, formula: `${s(1, 2) + 1}d8` })];
        case "torrent-in-the-blood": return [healImpulse(k, { id: slug, name: "Torrent in the Blood", cost: 2, reach: 30, formula: `${Math.floor((Math.max(6, L) - 6) / 2) + 3}d8`, area: true, overflow: true })];
        // ---- wood
        case "hail-of-splinters": {
            const n = s(1, 2) + 1;
            const bleed = (formula) => [{ type: "persistent", formula, damageType: "bleed" }];
            return [SI({
                id: slug, name: "Hail of Splinters", cost: 2, overflow: true, damage: `${n}d4`, type: "piercing", save: "reflex", area: area("cone", 30),
                effects: { success: bleed(n === 1 ? "1d2" : `${half(n)}d4`), failure: bleed(`${n}d4`), criticalFailure: bleed(`${2 * n}d4`) },
            })];
        }
        case "tumbling-lumber": return [SI({ id: slug, name: "Tumbling Lumber", cost: 2, damage: `${s(4, 3) + 2}d8`, type: "bludgeoning", save: "reflex", area: area("line", 30, { wide: true }), effects: { criticalFailure: prone } })];
        case "dash-of-herbs": return [healImpulse(k, { id: slug, name: "Dash of Herbs", cost: 2, reach: 30, formula: `${Math.floor((Math.max(6, L) - 6) / 2) + 2}d10+4` })];
        case "witchwood-seed": return [SI({
            id: slug, name: "Witchwood Seed", cost: 2, overflow: true, damage: `${s(12, 4) + 5}d10`, type: "piercing", save: "fortitude", range: "touch", area: { type: "single" },
            effects: {
                failure: [{ type: "condition", slug: "clumsy", value: 2, duration: { turns: 1, phase: "end", of: "target" } }, { type: "condition", slug: "immobilized", duration: { turns: 1, phase: "end", of: "target" } }],
                criticalFailure: [{ type: "condition", slug: "clumsy", value: 2, duration: { turns: 3, phase: "end", of: "target" } }, { type: "condition", slug: "immobilized", duration: { turns: 3, phase: "end", of: "target" } }],
            },
        })];
        case "sanguivolent-roots": return [sustainedImpulse(k, {
            id: slug, name: "Sanguivolent Roots", cost: 3, overflow: true, range: 120,
            spec: () => SI({ id: slug, name: "Sanguivolent Roots", cost: 3, overflow: true, damage: `${s(8, 2) + 3}d6`, type: "piercing", save: "fortitude", area: area("burst", 15), range: 120 }),
            heals: 15,
        })];
        case "the-thousand-lashes-of-the-weeping-willow": {
            const slowed = [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "end", of: "actor" } }];
            return [sustainedImpulse(k, {
                id: slug, name: "The Thousand Lashes of the Weeping Willow", cost: 3, overflow: true, range: 500,
                spec: () => SI({ id: slug, name: "The Thousand Lashes of the Weeping Willow", cost: 3, overflow: true, damage: `${L >= 20 ? 14 : 10}d8`, type: "slashing", save: "reflex", area: area("burst", 30), range: 500, effects: { failure: slowed, criticalFailure: slowed } }),
                sustainSpec: () => SI({ id: `${slug}-lash`, name: "The Thousand Lashes (sustained)", cost: 1, damage: `${L >= 20 ? 5 : Math.floor(L / 4)}d8`, type: "slashing", save: "reflex", area: area("burst", 30), range: 500 }),
            })];
        }
        case "rouse-the-forests-fury": {
            const tree = { id: "forest-tree", kind: "strike", attack: L >= 20 ? 32 : 30, damage: `${L >= 20 ? 5 : 4}d10+9`, type: "bludgeoning", range: 60, traits: ["wood", "plant"], feature: slug };
            return [sustainedImpulse(k, {
                id: slug, name: "Rouse the Forest's Fury", cost: 3, overflow: true, range: 500, strikes: { action: tree, onCast: 3, onSustain: 1 },
            })];
        }
        case "timber-sentinel": return [customImpulse({
            id: slug, name: "Timber Sentinel", elements: els, cost: 2,
            candidates: (fight, actor) => {
                const m = stateOf(actor);
                if (m.tree && m.tree.hp > 0) return [];
                const front = alliesOf(fight, actor, false).filter((a) => isUp(a) && foesOf(fight, actor).some((f) => distance(a, f) <= 5) && distance(actor, a) <= 35);
                return front.length ? [{ targets: [front[0]] }] : [];
            },
            score: (fight, actor) => 0.6 * 10 * Math.ceil(L / 2),
            run: (fight, actor, choice) => (stateOf(actor).tree = { hp: 10 * Math.ceil(L / 2), position: { ...choice.targets[0].position } }),
        })];
        // ---- composite
        case "lava-leap": {
            const spec = SI({ id: slug, name: "Lava Leap", cost: 2, overflow: true, damage: [{ formula: `${s(4, 3) + 1}d6`, type: "bludgeoning" }, { formula: fd(s(4, 3) + 2, 6), type: "fire" }], type: "fire", save: "reflex", area: area("emanation", 10) });
            const landing = (fight, actor) => {
                const near = foesOf(fight, actor).reduce((a, b) => (!a || distance(actor, b) < distance(actor, a) ? b : a), null);
                if (!near) return { ...actor.position };
                return pointToward(actor, near, Math.max(0, Math.min(actor.spec.speed ?? 25, distance(actor, near) - 5)));
            };
            return [customImpulse({
                id: slug, name: "Lava Leap", elements: els, cost: 2, overflow: true, spec,
                candidates: (fight, actor) => {
                    if (has(actor, "immobilized") || has(actor, "grabbed")) return [];
                    const at = landing(fight, actor);
                    const t = caughtAround(fight, actor, at, "emanation", 10);
                    return t.length ? [{ targets: t, point: at }] : [];
                },
                score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: spec, targets: cand.targets }, state),
                run: (fight, actor, choice) => {
                    moveToward(fight, actor, choice.point, 1000, 0);
                    saveAction(fight, actor, { action: spec, targets: caughtAround(fight, actor, actor.position, "emanation", 10) });
                    addEffect(actor, { slug: "lava-leap", modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }], expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
                },
            })];
        }
        case "ash-strider": return [SI({ id: slug, name: "Ash Strider", cost: 2, overflow: true, damage: fd(s(6, 2) + 3, 6), type: "fire", save: "reflex", range: 25, area: { type: "single" } })];
        case "roiling-mudslide": {
            const mud = [{ type: "effect", effect: { slug: "mud", mud: true, duration: { turns: 1, phase: "end", of: "target" } } }];
            return [SI({ id: slug, name: "Roiling Mudslide", cost: 2, damage: `${s(6, 4) + 2}d8`, type: "bludgeoning", save: "fortitude", area: area("cone", 30), effects: { failure: [{ type: "push", feet: 5 }, ...mud], criticalFailure: [{ type: "push", feet: 10 }, ...mud] } })];
        }
        case "rising-hurricane": {
            const fall = [{ type: "damage", formula: "20", damageType: "bludgeoning" }, { type: "condition", slug: "prone" }];
            return [SI({ id: slug, name: "Rising Hurricane", cost: 3, overflow: true, damage: `${s(6, 3) + 2}d6`, type: "bludgeoning", save: "fortitude", area: area("burst", 15), range: 120, effects: { failure: fall, criticalFailure: fall } })];
        }
        case "whirling-grindstone": {
            const n = s(4, 5);
            const stone = impulseStrike(cfg, { id: "whirling-grindstone-strike", damage: `${n + 2}d6`, type: "slashing", extra: [{ formula: fd(n + 1, 6), type: "fire" }], range: 35 });
            return [sustainedImpulse(k, { id: slug, name: "Whirling Grindstone", cost: 2, range: 35, strikes: { action: stone, onCast: 1, onSustain: 1 } })];
        }
        case "elemental-artillery": {
            const bolt = impulseStrike(cfg, { id: "elemental-artillery-bolt", damage: `${s(6, 3) + 3}d12`, type: "piercing", range: 120 });
            return [sustainedImpulse(k, { id: slug, name: "Elemental Artillery", cost: 3, range: 150, strikes: { action: bolt, onCast: 1, onSustain: 1, reload: 2 } })];
        }
        case "molten-wire": {
            const wire = impulseStrike(cfg, { id: "molten-wire-strike", damage: `${s(6, 4) + 2}d6`, type: "slashing", range: 15 });
            return [customImpulse({
                id: slug, name: "Molten Wire", elements: els, cost: 2, maxRange: 15,
                candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= 15 && !stateOf(actor).wired.has(f)).map((f) => ({ targets: [f] })),
                score: (fight, actor, cand, state) => {
                    const t = cand.targets[0];
                    const p = strikeOutlook(fight, actor, wire, t, { attacksMade: state.attacksMade }).p;
                    return scoreOf(fight, actor, { action: wire, targets: [t] }, state) + (p[2] + p[3]) * (2.5 * (s(6, 4) + 2) * 2 + 0.04 * threatPerAction(fight, t) * 3 * 3);
                },
                run: (fight, actor, choice) => {
                    const t = choice.targets[0];
                    const r = strike(fight, actor, { action: wire, targets: [t] });
                    if (r?.degree >= SUCCESS && isUp(t)) {
                        addCondition(t, { slug: "clumsy", value: 1, source: actor.id, feature: slug, expiry: { of: t.id, phase: "end", turns: 10 } });
                        stateOf(actor).wired.set(t, { formula: fd(s(6, 4) + 2, 4), rounds: 10 });
                    }
                },
            })];
        }
        case "lightning-rod": {
            const metal = cfg.blasts.metal?.two ?? cfg.blasts[cfg.primary].two;
            const rod = { ...metal, id: "lightning-rod-blast", feature: slug, extra: [...(metal.extra ?? []), { formula: `${s(6, 6) + 1}d12`, type: "electricity" }] };
            return [customImpulse({
                id: slug, name: "Lightning Rod", elements: els, cost: 3,
                candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= rod.maxRange).map((f) => ({ targets: [f] })),
                score: (fight, actor, cand, state) => {
                    const t = cand.targets[0];
                    const p = strikeOutlook(fight, actor, rod, t, { attacksMade: state.attacksMade }).p;
                    return scoreOf(fight, actor, { action: rod, targets: [t] }, state) + (p[2] + p[3]) * 0.05 * 2 * threatPerAction(fight, t);
                },
                run: (fight, actor, choice) => {
                    const t = choice.targets[0];
                    const r = strike(fight, actor, { action: rod, targets: [t] });
                    if (r?.degree >= SUCCESS && isUp(t)) addEffect(t, { slug: "lightning-rod", feature: slug, modifiers: [{ domains: ["ac"], value: -1, type: "circumstance" }] }, actor.id);
                },
            })];
        }
        // ---- earth, sustained
        case "sand-snatcher": {
            const grab = { id: "sand-snatcher-grapple", kind: "check", skill: "impulse", against: "fortitude", traits: ["attack"], feature: slug,
                effects: {
                    success: [{ type: "condition", slug: "grabbed", duration: { turns: 2, phase: "end", of: "actor" } }],
                    criticalSuccess: [{ type: "condition", slug: "grabbed", duration: { turns: 2, phase: "end", of: "actor" } }, { type: "condition", slug: "off-guard", duration: { turns: 2, phase: "end", of: "actor" } }],
                } };
            return [sustainedImpulse(k, { id: slug, name: "Sand Snatcher", cost: 2, range: 35, check: grab })];
        }
        case "rock-rampart": return [wallImpulse(k, { id: slug, name: "Rock Rampart", length: 40 + 10 * Math.floor(Math.max(0, L - 12) / 4) })];
        case "wooden-palisade": return [wallImpulse(k, { id: slug, name: "Wooden Palisade", length: 30 + 10 * Math.floor(Math.max(0, L - 6) / 2) })];
        case "scrap-barricade": return [wallImpulse(k, { id: slug, name: "Scrap Barricade", length: 30, collapse: { damage: `${Math.floor((L - 6) / 2) + 2}d8`, type: "slashing" } })];
        case "barrier-of-boreal-frost": return [wallImpulse(k, { id: slug, name: "Barrier of Boreal Frost", length: Math.min(60, 10 * Math.ceil(L / 2)) })];
        case "architect-of-flame": return [wallImpulse(k, { id: slug, name: "Architect of Flame", length: 40, burn: { damage: `${Math.ceil(L / 2)}d6`, type: "fire" } })];
        case "hedge-maze": return [wallImpulse(k, { id: slug, name: "Hedge Maze", length: 40, cover: true })];
        case "jagged-berms": return [wallImpulse(k, { id: slug, name: "Jagged Berms", mounds: 6, cover: true })];
        case "impenetrable-fog": return [wallImpulse(k, { id: slug, name: "Impenetrable Fog", fog: 10 + 5 * Math.floor(Math.max(0, L - 8) / 3) })];
        default: return extraImpulses(KIT, slug, k);
    }
}

/** What kineticist/extras.mjs takes from here. */
const KIT = {
    stateOf, inAura, customImpulse, saveImpulse, area, elementsOf,
    dropAura: (fight, owner) => { stateOf(owner).aura = false; leaveStance(owner); for (const a of alliesOf(fight, owner)) a.effects = a.effects.filter((e) => !(e.source === owner.id && e.auraStance)); },
};

/** A healing impulse, once per creature a fight (temporarily immune for 10 minutes). */
function healImpulse(k, { id, name, cost, reach, formula, area: isArea = false, overflow = false }) {
    const avg = (f) => rollAvg(f);
    return customImpulse({
        id, name, elements: elementsOf(id), cost, overflow,
        candidates: (fight, actor) => {
            const m = stateOf(actor);
            const hurt = alliesOf(fight, actor).filter((a) => !a.dead && a.hp < a.maxHp && distance(actor, a) <= reach && !m.immune.has(`${id}:${a.id}`));
            if (!hurt.length) return [];
            return isArea ? [{ targets: hurt.slice(0, 4) }] : hurt.map((a) => ({ targets: [a] }));
        },
        score: (fight, actor, cand) => cand.targets.reduce((sum, t) => {
            const eff = Math.min(avg(formula), t.maxHp - t.hp);
            return sum + (t.hp <= 0 ? eff + 4 * threatPerAction(fight, t) : eff * (t.hp < 0.35 * t.maxHp ? 1.5 : 0.4));
        }, 0),
        run: (fight, actor, choice) => {
            const amount = rollFormula(formula, fight.rng);
            for (const t of choice.targets) {
                heal(fight, actor, t, amount, id);
                stateOf(actor).immune.add(`${id}:${t.id}`);
            }
        },
    });
}

function rollAvg(formula) {
    let total = 0;
    for (const term of String(formula).split("+")) {
        const m = term.trim().match(/^(\d+)d(\d+)$/);
        total += m ? Number(m[1]) * (Number(m[2]) + 1) / 2 : Number(term) || 0;
    }
    return total;
}

/**
 * An impulse that lasts until the end of the kineticist's next turn and can be Sustained. `spec(size)` is its save on
 * cast (and `sustainSpec` its save on a Sustain, else the same again); `strikes` an attack it makes on cast and
 * Sustain (a tree, a grindstone, a ballista that must be reloaded); `check` a Grapple it makes; `heals` a radius in
 * which allies regain half the most damage one creature took.
 */
/**
 * A wall, a field of mounds or a bank of fog (3 actions, overflow, until the end of the next turn and Sustained up to a minute):
 * where it goes is the placement worth most (classes/walls.mjs), and a Sustain is worth what it still holds back.
 * `burn` is Architect of Flame's fire on whoever starts a turn beside the wall; `collapse` Scrap Barricade's slashing when it falls.
 */
function wallImpulse(k, o) {
    const els = elementsOf(o.id);
    const place = (fight, actor) => (o.fog ? bestFog(fight, actor, { radius: o.fog }) : o.mounds ? bestMounds(fight, actor, { count: o.mounds }) : bestWall(fight, actor, { length: o.length, cover: !!o.cover }));
    return customImpulse({
        id: o.id, name: o.name, elements: els, cost: 3, overflow: true, sustained: true,
        candidates: (fight, actor) => {
            if (stateOf(actor).sustained.has(o.id)) return [];
            const placement = place(fight, actor);
            return placement ? [{ targets: [], placement }] : [];
        },
        score: (fight, actor, cand) => cand.placement?.worth ?? 0,
        run: (fight, actor, choice) => {
            const m = stateOf(actor);
            const obstacle = addObstacle(fight, { id: o.id, owner: actor.id, kind: o.fog ? "fog" : o.mounds ? "cover" : "wall", cover: !!o.cover, squares: choice.placement.squares, burn: o.burn ?? null });
            m.sustained.set(o.id, {
                id: o.id, until: fight.round + 1, sustainedRound: fight.round, obstacle,
                onEnd: (f, a) => {
                    removeObstacles(f, a.id, o.id);
                    if (o.collapse) for (const t of foesOf(f, a).filter((x) => isUp(x) && obstacle.squares.some((s) => distance(x, s) <= 5))) saveAction(f, a, { action: { id: o.id + "-collapse", kind: "save", dc: "class", save: "reflex", basic: true, damage: o.collapse.damage, type: o.collapse.type, feature: o.id }, targets: [t] });
                },
                value: (f, a) => worthOf(f, a, obstacle),
                sustain: (f) => {
                    const e = m.sustained.get(o.id);
                    if (e) { e.until = f.round + 1; e.sustainedRound = f.round; }
                },
            });
        },
    });
}

function sustainedImpulse(k, o) {
    const { L } = k;
    const els = elementsOf(o.id);
    const centreFor = (fight, actor, prev) => {
        const foes = foesOf(fight, actor).filter((f) => distance(actor, f) <= o.range);
        if (!foes.length) return null;
        if (prev != null) return { ...foes.reduce((a, b) => (distance(b, prev) < distance(a, prev) ? b : a)).position };
        return { ...foes.reduce((a, b) => (b.hp > a.hp ? b : a)).position };
    };
    const pulseValue = (fight, actor, spec, centre) => {
        if (!spec || centre == null) return 0;
        const t = caughtAround(fight, actor, centre, spec.area.type, spec.area.size, spec.area.maxTargets);
        return t.length ? scoreOf(fight, actor, { action: spec, targets: t }, { actionsLeft: 3, attacksMade: actor.attacksMade }) : 0;
    };
    const strikeTarget = (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= o.range).sort((a, b) => a.hp - b.hp)[0] ?? null;
    const doStrikes = (fight, actor, n) => {
        for (let i = 0; i < n; i++) {
            const t = strikeTarget(fight, actor);
            if (!t) break;
            const r = strike(fight, actor, { action: o.strikes.action, targets: [t] });
            if (o.id === "rouse-the-forests-fury" && r?.degree >= SUCCESS && isUp(t) && distance(actor, t) <= 10) addCondition(t, { slug: "grabbed", source: actor.id, feature: o.id, expiry: { of: actor.id, phase: "end", turns: 2 } });
        }
    };
    const doCheck = (fight, actor) => {
        const t = foesOf(fight, actor).filter((f) => distance(actor, f) <= o.range && !has(f, "grabbed")).sort((a, b) => threatPerAction(fight, b) - threatPerAction(fight, a))[0];
        if (!t) return;
        checkAt(fight, actor, o.check, t);
    };
    const effectOnce = (fight, actor, entry, sustaining) => {
        if (o.spec) {
            const spec = sustaining && o.sustainSpec ? o.sustainSpec() : (entry.spec ? entry.spec(entry.size) : o.spec(entry.size));
            if (o.pulse) o.pulse(fight, actor, entry, entry.centre);
            else {
                const targets = caughtAround(fight, actor, entry.centre, spec.area.type, spec.area.size, spec.area.maxTargets);
                const results = saveAction(fight, actor, { action: spec, targets });
                if (o.heals && results.length) {
                    const best = Math.max(0, ...targets.map((t) => (t.maxHp - t.hp)));
                    const amount = Math.floor(Math.min(best, rollAvg(spec.damage[0].formula)) / 2);
                    for (const a of alliesOf(fight, actor).filter((x) => isUp(x) && distance(x, entry.centre) <= o.heals)) heal(fight, actor, a, amount, o.id);
                }
            }
        }
        if (o.strikes) {
            if (sustaining && o.strikes.reload) {
                entry.loaded = (entry.loaded ?? 0) + 1;
                if (entry.loaded <= o.strikes.reload) return;
                entry.loaded = 0;
            }
            doStrikes(fight, actor, sustaining ? o.strikes.onSustain : o.strikes.onCast);
        }
        if (o.check) doCheck(fight, actor);
    };
    const value = (fight, actor, entry, sustaining) => {
        let v = 0;
        if (o.spec) {
            const centre = centreFor(fight, actor, entry?.centre ?? null);
            const spec = sustaining && o.sustainSpec ? o.sustainSpec() : o.spec(entry?.size ?? 5);
            v += pulseValue(fight, actor, spec, centre);
        }
        if (o.strikes) {
            const t = strikeTarget(fight, actor);
            const n = sustaining ? o.strikes.onSustain / (o.strikes.reload ? o.strikes.reload + 1 : 1) : o.strikes.onCast;
            if (t) v += n * scoreOf(fight, actor, { action: o.strikes.action, targets: [t] }, { actionsLeft: 3, attacksMade: actor.attacksMade });
        }
        if (o.check) v += 0.6 * Math.max(0, ...foesOf(fight, actor).filter((f) => distance(actor, f) <= o.range).map((f) => threatPerAction(fight, f)));
        return v;
    };
    return customImpulse({
        id: o.id, name: o.name, elements: els, cost: o.cost, overflow: !!o.overflow, sustained: true,
        candidates: (fight, actor) => {
            if (!foesOf(fight, actor).some((f) => distance(actor, f) <= o.range)) return [];
            return [{ targets: [] }];
        },
        // Worth its effect now and, while it may be Sustained, about once more.
        score: (fight, actor) => {
            const now = value(fight, actor, null, false);
            const active = stateOf(actor).sustained.get(o.id);
            return now + (active ? -value(fight, actor, active, true) : 0.6 * value(fight, actor, null, true));
        },
        run: (fight, actor) => {
            const m = stateOf(actor);
            const entry = { id: o.id, until: fight.round + 1, sustainedRound: fight.round, centre: centreFor(fight, actor, null), size: 5, spec: o.spec };
            o.onCast?.(fight, actor, entry);
            m.sustained.set(o.id, {
                ...entry,
                value: (f, a) => value(f, a, m.sustained.get(o.id), true),
                sustain: (f, a) => {
                    const e = m.sustained.get(o.id);
                    if (!e) return;
                    e.until = f.round + 1;
                    e.sustainedRound = f.round;
                    if (o.spec) e.centre = centreFor(f, a, e.centre) ?? e.centre;
                    o.onSustain?.(e);
                    effectOnce(f, a, e, true);
                },
            });
            effectOnce(fight, actor, m.sustained.get(o.id), false);
        },
    });
}

/** A check made by an impulse (Sand Snatcher's Grapple, with the impulse attack and the kineticist's MAP). */
function checkAt(fight, actor, check, target) {
    const choice = { action: check, targets: [target] };
    fight.emit("actionStart", { actor, action: check, choice });
    import("../engine/actions.mjs").then(() => {});
    CHECK(fight, actor, choice);
}
let CHECK = null;

/** The 1-action Sustain: one per sustained impulse running. */
function sustainAction() {
    return {
        id: "sustain-impulse", kind: "custom", cost: 1, traits: ["concentrate"],
        candidates: (fight, actor) => {
            const out = [];
            for (const [id, e] of stateOf(actor).sustained) if (e.sustainedRound !== fight.round) out.push({ targets: [], sustain: id });
            return out;
        },
        score: (fight, actor, cand) => stateOf(actor).sustained.get(cand.sustain)?.value(fight, actor) ?? 0,
        run: (fight, actor, choice) => stateOf(actor).sustained.get(choice.sustain)?.sustain(fight, actor),
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Stances                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

/**
 * Each stance: its cost and a rough worth per round (for the policy), read off who is in the aura now. Their effects
 * are the plugin's (`stanceEvents`).
 */
const STANCES = {
    "thermal-nimbus": { cost: 1, worth: (cfg, fight, o) => foesIn(cfg, fight, o) * (half(cfg.level) + (cfg.auraJunction.has("fire") ? 2 * half(cfg.level) : 0)) },
    "kindle-inner-flames": { cost: 1, worth: (cfg, fight, o) => alliesIn(cfg, fight, o) * (cfg.level >= 12 ? 4 : 2.5) },
    "ghosts-in-the-storm": { cost: 1, worth: (cfg, fight, o) => alliesIn(cfg, fight, o) * 4 },
    "crowned-in-tempests-fury": { cost: 1, worth: (cfg, fight, o) => foesIn(cfg, fight, o) * 13 + 6.5 },
    "winter-sleet": { cost: 1, worth: (cfg, fight, o) => foesComing(cfg, fight, o) * 0.15 * avgThreat(fight, o) },
    "drowning-mist": { cost: 2, worth: (cfg, fight, o) => foesIn(cfg, fight, o) * 0.3 * avgThreat(fight, o) },
    "sea-glass-guardians": { cost: 1, worth: (cfg, fight, o) => alliesIn(cfg, fight, o) * 2.5 },
    "ravel-of-thorns": { cost: 1, worth: (cfg, fight, o) => foesNear(cfg, fight, o) * (Math.floor((cfg.level - 4) / 4) + 2) },
    "drifting-pollen": { cost: 1, worth: (cfg, fight, o) => foesIn(cfg, fight, o) * 0.4 * avgThreat(fight, o) },
    "orchards-endurance": { cost: 1, worth: (cfg, fight, o) => alliesIn(cfg, fight, o) * 3 },
    shattershields: { cost: 1, worth: (cfg, fight, o) => alliesIn(cfg, fight, o) * 4 },
    "steam-knight": { cost: 1, worth: (cfg, fight, o) => foesIn(cfg, fight, o) * 3.5 * (Math.floor((cfg.level - 6) / 5) + 2) * 0.6 },
    "assume-earths-mantle": { cost: 1, worth: () => 1 },
    ...extraStances(),
};

const foesIn = (cfg, fight, o) => foesOf(fight, o).filter((f) => distance(o, f) <= cfg.auraSize).length;
const foesNear = (cfg, fight, o) => foesOf(fight, o).filter((f) => distance(o, f) <= cfg.auraSize + 25).length;
/** The foes near that have nobody in reach yet: the ones that will move, and so cross the ice. A foe that fights where it stands never slips. */
const foesComing = (cfg, fight, o) => foesOf(fight, o).filter((f) => distance(o, f) <= cfg.auraSize + 25 && !alliesOf(fight, o).some((a) => isUp(a) && withinReach(a, f, reachOf(f)))).length;
const alliesIn = (cfg, fight, o) => alliesOf(fight, o).filter((a) => isUp(a) && distance(o, a) <= cfg.auraSize).length;
const avgThreat = (fight, o) => {
    const f = foesOf(fight, o);
    return f.length ? f.reduce((s, x) => s + threatPerAction(fight, x), 0) / f.length : 0;
};

function stanceAction(cfg, slug) {
    const st = STANCES[slug];
    return {
        id: slug, kind: "custom", cost: st.cost, traits: [...elementsOf(slug), "impulse", "kineticist", "primal", "stance"], impulse: true, feat: slug,
        candidates: (fight, actor) => (stateOf(actor).aura && stateOf(actor).stance !== slug ? [{ targets: [] }] : []),
        score: (fight, actor) => {
            const cur = stateOf(actor).stance;
            const now = st.worth(cfg, fight, actor);
            const held = cur ? STANCES[cur].worth(cfg, fight, actor) : 0;
            // A stance held is kept unless the new one is clearly better: two stances that trade places as the
            // fight shifts would otherwise spend an action every turn swapping.
            if (cur && now < 1.5 * held + 2) return 0;
            const gain = 3 * (now - held);
            return gain > 0 ? gain : 0;
        },
        run: (fight, actor) => enterStance(cfg, fight, actor, slug),
    };
}

function enterStance(cfg, fight, owner, slug) {
    const m = stateOf(owner);
    leaveStance(owner);
    m.stance = slug;
    if (slug === "assume-earths-mantle") addEffect(owner, { slug: "stance-mantle", feature: slug, modifiers: [{ domains: ["fortitude"], value: 1, type: "circumstance" }] }, owner.id);
    if (slug === "drifting-pollen") for (const f of foesOf(fight, owner).filter((x) => inAura(cfg, owner, x))) pollen(cfg, fight, owner, f);
    refreshAuraEffects(cfg, fight, owner);
}

function leaveStance(owner) {
    const m = stateOf(owner);
    m.stance = null;
    owner.effects = owner.effects.filter((e) => e.slug !== "stance-mantle");
}

/** Status bonuses a stance gives creatures in the aura, refreshed as turns go. */
function refreshAuraEffects(cfg, fight, owner) {
    const m = stateOf(owner);
    for (const a of alliesOf(fight, owner)) {
        a.effects = a.effects.filter((e) => !(e.source === owner.id && e.auraStance));
        if (!m.aura || !m.stance || !isUp(a) || distance(owner, a) > cfg.auraSize) continue;
        const mods = [];
        if (m.stance === "kindle-inner-flames") mods.push({ domains: ["reflex"], value: cfg.level >= 12 ? 2 : 1, type: "status" });
        if (m.stance === "ghosts-in-the-storm") mods.push({ domains: ["reflex"], value: 2, type: "status" });
        if (m.stance === "sea-glass-guardians") mods.push({ domains: ["ac", "saving-throw"], value: 1, type: "status" });
        if (m.stance === "shattershields") mods.push({ domains: ["ac"], value: 1, type: "circumstance" });
        if (mods.length) addEffect(a, { slug: `aura-${m.stance}`, auraStance: true, feature: m.stance, modifiers: mods }, owner.id);
    }
}

function pollen(cfg, fight, owner, f) {
    const m = stateOf(owner);
    const key = `pollen:${f.id}:${fight.round}`;
    if (m.roundSaves.has(key) || has(f, "sickened") || !isUp(f)) return;
    m.roundSaves.add(key);
    saveAction(fight, owner, { action: {
        id: "drifting-pollen", kind: "save", dc: "class", save: "fortitude", feature: "drifting-pollen",
        effects: {
            failure: [{ type: "condition", slug: "sickened", value: 1 }, { type: "condition", slug: "dazzled" }],
            criticalFailure: [{ type: "condition", slug: "sickened", value: 2 }, { type: "condition", slug: "dazzled" }],
        },
    }, targets: [f] });
}

/* ------------------------------------------------------------------------------------------------ */
/*  Other actions                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

/** Channel Elements: raise the aura with a 1-action Elemental Blast, or a 1-action stance impulse, inside it. */
function channelAction(cfg, blasts, stances) {
    const best = (fight, actor, state) => {
        let pick = null;
        for (const b of blasts) for (const f of foesOf(fight, actor)) {
            if (distance(actor, f) > b.maxRange || (b.minRange != null && distance(actor, f) <= b.minRange) || (b.reach && !withinReach(actor, f, b.reach))) continue;
            const v = scoreOf(fight, actor, { action: b, targets: [f] }, state);
            if (!pick || v > pick.v) pick = { b, f, v };
        }
        return pick;
    };
    return {
        id: "channel-elements", kind: "custom", cost: 1, traits: ["aura", "kineticist", "primal"],
        candidates: (fight, actor) => {
            if (stateOf(actor).aura) return [];
            const out = [{ targets: [] }];
            for (const s of stances) if (STANCES[s].cost === 1) out.push({ targets: [], stance: s });
            return out;
        },
        score: (fight, actor, cand, state) => {
            if (cand.stance) return 1 + 3 * STANCES[cand.stance].worth(cfg, fight, actor);
            return 1 + (best(fight, actor, state)?.v ?? 0);
        },
        run: (fight, actor, choice) => {
            stateOf(actor).aura = true;
            if (choice.stance) return enterStance(cfg, fight, actor, choice.stance);
            const p = best(fight, actor, actor);
            if (p && isUp(p.f)) strike(fight, actor, { action: p.b, targets: [p.f] });
        },
    };
}

/** How far from a foe an impulse can be used: an area from the kineticist reaches its size, a burst its range. */
function reachOfImpulse(impulse) {
    return ["line", "cone", "emanation"].includes(impulse.area?.type) ? impulse.area.size : typeof impulse.range === "number" ? impulse.range : 5;
}

/** The best score any offensive action has now, for the policy's "is moving worth an action" test. */
function bestNow(fight, actor, offence, state, cfg) {
    let best = 0;
    for (const a of offence) {
        if ((a.cost ?? 1) > state.actionsLeft || !allowedNow(actor, a, null, cfg)) continue;
        if (a.kind === "strike") {
            for (const f of foesOf(fight, actor)) if (distance(actor, f) <= (a.maxRange ?? a.reach ?? 5) && (a.minRange == null || distance(actor, f) > a.minRange)) best = Math.max(best, scoreOf(fight, actor, { action: a, targets: [f] }, state));
        } else if (a.kind === "custom" && a.candidates) {
            for (const cand of a.candidates(fight, actor, state)) best = Math.max(best, scoreOf(fight, actor, { action: a, ...cand }, state));
        } else {
            for (const targets of impulseTargets(fight, actor, a)) best = Math.max(best, scoreOf(fight, actor, { action: a, targets }, state));
        }
    }
    return best;
}

/** The target lists an area impulse could take from where the kineticist stands. */
function impulseTargets(fight, actor, impulse) {
    if (["line", "cone", "emanation"].includes(impulse.area?.type)) {
        const caught = areaTargets(fight, actor, impulse, null);
        return caught.length ? [caught] : [];
    }
    const range = impulse.range === "touch" ? 5 : impulse.range ?? 30;
    return foesOf(fight, actor).filter((f) => distance(actor, f) <= range).map((f) => areaTargets(fight, actor, impulse, f));
}

/**
 * A Stride toward the foes: to bring a blast into range, or an area impulse within reach when the impulse from there
 * beats what can be done from here by more than the action the Stride costs.
 */
function advanceAction(cfg, blast, offence, impulses) {
    const after = (actor, cand, fn) => {
        const was = actor.position;
        moveToward(null, actor, cand.targets[0], actor.spec.speed ?? 25, cand.stopAt);
        try {
            return fn();
        } finally {
            actor.position = was;
        }
    };
    return {
        id: "advance", kind: "custom", cost: 1, traits: ["move"],
        candidates: (fight, actor, state) => {
            const foes = foesOf(fight, actor);
            if (!foes.length || has(actor, "immobilized") || has(actor, "grabbed")) return [];
            const nearest = foes.reduce((a, b) => (distance(actor, a) <= distance(actor, b) ? a : b));
            if (distance(actor, nearest) > blast.maxRange) return [{ targets: [nearest], stopAt: Math.max(5, blast.maxRange - 5) }];
            if (!stateOf(actor).aura) return [];
            return impulses
                .filter((imp) => imp.kind === "save" && state.actionsLeft >= 1 + imp.cost && distance(actor, nearest) > reachOfImpulse(imp))
                .map((imp) => ({ targets: [nearest], stopAt: reachOfImpulse(imp), impulse: imp }));
        },
        score: (fight, actor, cand, state) => {
            if (!cand.impulse) return 0.8 * Math.max(1, threatPerAction(fight, actor));
            const left = { actionsLeft: state.actionsLeft - 1, attacksMade: state.attacksMade };
            const there = after(actor, cand, () => Math.max(0, ...impulseTargets(fight, actor, cand.impulse).map((targets) => scoreOf(fight, actor, { action: cand.impulse, targets }, left))));
            const here = bestNow(fight, actor, offence, state, cfg);
            const oneAction = bestNow(fight, actor, [blast], { actionsLeft: 1, attacksMade: state.attacksMade }, cfg);
            return there > here + oneAction ? there : 0;
        },
        run: (fight, actor, choice) => stride(fight, actor, choice.targets[0], choice.stopAt),
    };
}

/** Aerial Boomerang's return: one concentrate action on the next turn, the same line again. */
function boomerangReturn(impulse) {
    const back = { ...impulse, id: "aerial-boomerang-return", cost: 1, impulse: false, junction: false, traits: ["air", "concentrate", "kineticist", "primal"] };
    return {
        id: "aerial-boomerang-return", kind: "custom", cost: 1, traits: back.traits,
        candidates: (fight, actor) => {
            const b = stateOf(actor).boomerang;
            if (!b || b.fight !== fight || b.round !== fight.round - 1) return [];
            const caught = foesOf(fight, actor).filter((f) => distance(actor, f) <= back.area.size).sort((x, y) => distance(actor, x) - distance(actor, y)).slice(0, back.area.maxTargets);
            return caught.length ? [{ targets: caught }] : [];
        },
        score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: back, targets: cand.targets }, state),
        run: (fight, actor, choice) => {
            stateOf(actor).boomerang = null;
            saveAction(fight, actor, { action: back, targets: choice.targets });
        },
    };
}

/** Metal Carapace again, after a critical hit shattered it. */
function carapaceAction() {
    return {
        id: "metal-carapace", kind: "custom", cost: 1, traits: ["impulse", "kineticist", "metal", "primal"], impulse: true,
        candidates: (fight, actor) => (stateOf(actor).carapaceBroken ? [{ targets: [] }] : []),
        score: (fight, actor) => 1.5 * Math.max(1, threatPerAction(fight, actor)),
        run: (fight, actor) => {
            stateOf(actor).carapaceBroken = false;
            actor.effects = actor.effects.filter((e) => e.slug !== "carapace-shattered");
        },
    };
}

/** Shattershields: replenish the destroyed plates (one concentrate action). */
function replenishAction() {
    return {
        id: "replenish-shattershields", kind: "custom", cost: 1, traits: ["concentrate"],
        candidates: (fight, actor) => (stateOf(actor).stance === "shattershields" && stateOf(actor).plates <= 1 ? [{ targets: [] }] : []),
        score: (fight, actor) => 3 * (4 - stateOf(actor).plates),
        run: (fight, actor) => (stateOf(actor).plates = 4),
    };
}

/** Chain Infusion + a blast: on a hit, blast again from the target at another creature in range, up to five. */
function chainAction(blast, cost) {
    const chainOf = (fight, actor, first) => {
        const out = [first];
        let from = first;
        while (out.length < 5) {
            const next = foesOf(fight, actor).filter((f) => !out.includes(f) && distance(f, from) <= blast.maxRange)
                .sort((a, b) => distance(a, from) - distance(b, from))[0];
            if (!next) break;
            out.push(next);
            from = next;
        }
        return out;
    };
    return {
        id: `chain-infusion-${cost}`, kind: "custom", cost, traits: ["infusion", "impulse", "attack"], impulse: true, feat: "chain-infusion", attacksCounted: 2,
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= blast.maxRange).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => {
            const chain = chainOf(fight, actor, cand.targets[0]);
            if (chain.length < 2) return 0;
            let p = 1;
            let total = 0;
            chain.forEach((t, i) => {
                const am = state.attacksMade + i;
                total += p * scoreOf(fight, actor, { action: blast, targets: [t] }, { actionsLeft: 3, attacksMade: am });
                const o = strikeOutlook(fight, actor, blast, t, { attacksMade: am }).p;
                p *= o[2] + o[3];
            });
            return total;
        },
        run: (fight, actor, choice) => {
            const hit = [];
            let t = choice.targets[0];
            while (t && hit.length < 5 && isUp(actor)) {
                const r = strike(fight, actor, { action: blast, targets: [t] });
                hit.push(t);
                if (!(r?.degree >= SUCCESS)) break;
                const from = t;
                t = foesOf(fight, actor).filter((f) => !hit.includes(f) && distance(f, from) <= blast.maxRange)
                    .sort((a, b) => distance(a, from) - distance(b, from))[0];
            }
        },
    };
}

/** Kinetic Pinnacle: a free extra action each turn, for a 1-action Elemental Blast (or Channel Elements). */
function pinnacleAction(blasts) {
    const best = (fight, actor, state) => {
        let pick = null;
        for (const b of blasts) for (const f of foesOf(fight, actor)) {
            if (distance(actor, f) > b.maxRange || (b.minRange != null && distance(actor, f) <= b.minRange) || (b.reach && !withinReach(actor, f, b.reach))) continue;
            const v = scoreOf(fight, actor, { action: b, targets: [f] }, state);
            if (!pick || v > pick.v) pick = { b, f, v };
        }
        return pick;
    };
    return {
        id: "kinetic-pinnacle", kind: "custom", cost: 0, traits: ["impulse"], impulse: true, feat: "kinetic-pinnacle",
        candidates: (fight, actor, state) => (state === actor && stateOf(actor).pinnacleRound !== fight.round && stateOf(actor).aura ? [{ targets: [] }] : []),
        score: (fight, actor, cand, state) => best(fight, actor, state)?.v ?? 0,
        run: (fight, actor) => {
            stateOf(actor).pinnacleRound = fight.round;
            const p = best(fight, actor, actor);
            if (p) strike(fight, actor, { action: p.b, targets: [p.f] });
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

const PHYSICAL = new Set(["bludgeoning", "piercing", "slashing"]);

/** The damage type of the action `c` is taking now (its Strike's, its save's), or null. */
function typeNow(m, c) {
    const a = m.current.get(c?.id);
    return a?.type ?? null;
}

function kineticistPlugin(cfg) {
    const { level, primary } = cfg;
    const blastElement = new Map(Object.entries(cfg.blastIds));
    const isStrikeLike = (a) => a && (a.kind === "strike" || (a.traits ?? []).includes("attack"));

    /** Spend the reaction; true if it was free. */
    const react = (owner) => {
        if (owner.reactionUsed || !isUp(owner)) return false;
        owner.reactionUsed = true;
        return true;
    };
    const dropAura = (fight, owner) => {
        stateOf(owner).aura = false;
        leaveStance(owner);
        refreshAuraEffects(cfg, fight, owner);
    };

    return {
        id: "kineticist",
        on: {
            encounterStart: ({ fight, owner }) => {
                const day = (owner.memory.kineticistDay ??= { spikeHits: 10 });
                owner.memory.kineticist = freshState();
                if (!isUp(owner)) stateOf(owner).aura = false;
                // Spike Skin: cast on the front-line ally before the day's first fight; 10 minutes less one per physical hit.
                if (cfg.feats.has("spike-skin") && day.spikeHits > 0) {
                    const front = alliesOf(fight, owner, false).filter((a) => !a.spec.companionOf && a.spec.formation !== "back").sort((a, b) => b.maxHp - a.maxHp)[0];
                    stateOf(owner).spike = front ?? owner;
                }
            },
            downed: ({ fight, owner, target }) => {
                if (target === owner) dropAura(fight, owner);
            },
            turnStart: ({ fight, owner, actor }) => {
                // architect-of-flame.json: a creature that starts its turn within 5 feet of the wall of fire takes its fire, basic Reflex against the class DC.
                if (actor.side !== owner.side && isUp(actor)) {
                    for (const o of fight.obstacles ?? []) {
                        if (o.owner !== owner.id || !o.burn || !o.squares.some((s) => distance(actor, s) <= 5)) continue;
                        saveAction(fight, owner, { action: { id: "architect-of-flame-burn", kind: "save", dc: "class", save: "reflex", basic: true, damage: o.burn.damage, type: o.burn.type, feature: "architect-of-flame" }, targets: [actor] });
                    }
                }
                const m = stateOf(owner);
                m.turnActor = actor;
                refreshAuraEffects(cfg, fight, owner);
                if (actor === owner) {
                    if (m.woodTemp) {
                        owner.temp = 0;
                        m.woodTemp = false;
                    }
                    // Final Gate: Channel Elements as a free action, blast and all.
                    if (level >= LEVEL.finalGate && !m.aura) {
                        m.aura = true;
                        const t = foesOf(fight, owner).filter((f) => distance(owner, f) <= cfg.blast.maxRange)
                            .sort((x, y) => scoreOf(fight, owner, { action: cfg.blast, targets: [y] }) - scoreOf(fight, owner, { action: cfg.blast, targets: [x] }))[0];
                        if (t) strike(fight, owner, { action: cfg.blast, targets: [t] });
                    }
                    // Imperious Aura: a stance impulse, free, as the turn begins.
                    if (cfg.feats.has("imperious-aura") && m.aura && cfg.stances.length) {
                        const best = cfg.stances.map((s) => [s, STANCES[s].worth(cfg, fight, owner)]).sort((a, b) => b[1] - a[1])[0];
                        const cur = m.stance ? STANCES[m.stance].worth(cfg, fight, owner) : 0;
                        if (best && best[1] > cur && best[0] !== m.stance) enterStance(cfg, fight, owner, best[0]);
                    }
                    // Effortless Impulse: Sustain the best running impulse, free.
                    if (cfg.feats.has("effortless-impulse") && m.sustained.size) {
                        const pick = [...m.sustained.values()].filter((e) => e.sustainedRound !== fight.round).sort((a, b) => b.value(fight, owner) - a.value(fight, owner))[0];
                        if (pick) pick.sustain(fight, owner);
                    }
                    // Steam Knight: a blast of steam, free, at creatures in the aura (allies spared only with Safe Elements).
                    if (m.stance === "steam-knight" && m.aura) {
                        const foes = foesOf(fight, owner).filter((f) => inAura(cfg, owner, f));
                        const allies = alliesOf(fight, owner, false).filter((a) => isUp(a) && inAura(cfg, owner, a));
                        if (foes.length && (cfg.feats.has("safe-elements") || !allies.length)) {
                            saveAction(fight, owner, { action: { id: "steam-knight", kind: "save", dc: "class", save: "reflex", basic: true, damage: [{ formula: cfg.fd(Math.floor((level - 6) / 5) + 2, 6), type: "fire" }], type: "fire", effects: { failure: [{ type: "push", feet: 5 }], criticalFailure: [{ type: "push", feet: 5 }] } }, targets: foes });
                        }
                    }
                    return;
                }
                // Molten Wire: fire at the start of the wrapped creature's turn.
                const wire = m.wired.get(actor);
                if (wire && isUp(actor)) {
                    saveAction(fight, owner, { action: { id: "molten-wire", kind: "save", dc: "class", save: "reflex", basic: true, damage: [{ formula: wire.formula, type: "fire" }], type: "fire" }, targets: [actor] });
                    if (--wire.rounds <= 0) m.wired.delete(actor);
                }
                // Glacial Prison: frozen solid, the creature loses its turn.
                const frozen = actor.effects.find((e) => e.slug === "glacial-prison" && e.frozen && e.source === owner.id);
                if (frozen && actor.side !== owner.side) {
                    const lost = actor.actionsLeft;
                    const shadow = planValue(fight, actor, lost);
                    actor.actionsLeft = 0;
                    fight.creditDenial(owner.id, lost, shadow, "glacial-prison");
                    actor.effects = actor.effects.filter((e) => e !== frozen);
                    if (frozen.slowAfter) addCondition(actor, { slug: "slowed", value: 1, source: owner.id, feature: "glacial-prison", expiry: { of: actor.id, phase: "end", turns: 2 } });
                }
                if (!m.aura) return;
                // Thermal Nimbus: a creature starting its turn in the aura takes half the level.
                if (m.stance === "thermal-nimbus" && actor.side !== owner.side && isUp(actor) && inAura(cfg, owner, actor)) {
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["fire", Math.max(1, half(level))]]), feature: "thermal-nimbus" });
                }
                // Wood's aura junction: allies starting their turn in the aura gain temporary Hit Points.
                if (cfg.auraJunction.has("wood") && actor.side === owner.side && isUp(actor) && inAura(cfg, owner, actor)) {
                    actor.temp = Math.max(actor.temp, level >= 15 ? 3 : level >= 10 ? 2 : 1);
                }
            },
            turnEnd: ({ fight, owner, actor }) => {
                const m = stateOf(owner);
                if (actor === owner) {
                    for (const [id, e] of m.sustained) if (fight.round >= e.until) { e.onEnd?.(fight, owner); m.sustained.delete(id); }
                    return;
                }
                if (actor.side === owner.side || !isUp(actor)) return;
                // The Shattered Mountain's rocks fall on whoever ends its turn in the area.
                if (m.rocks && fight.round <= m.rocks.until && distance(actor, m.rocks.centre) <= 20) {
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["bludgeoning", rollFormula(m.rocks.formula, fight.rng)]]), feature: "the-shattered-mountain-weeps" });
                }
                if (!m.aura || !inAura(cfg, owner, actor)) return;
                if (m.stance === "crowned-in-tempests-fury") {
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["electricity", rollFormula("2d12", fight.rng)]]), feature: "crowned-in-tempests-fury" });
                }
                if (m.stance === "drifting-pollen") pollen(cfg, fight, owner, actor);
                if (m.stance === "drowning-mist" && !m.immune.has(`mist:${actor.id}`)) {
                    const [r] = saveAction(fight, owner, { action: {
                        id: "drowning-mist", kind: "save", dc: "class", save: "fortitude",
                        effects: { failure: [{ type: "condition", slug: "sickened", value: 1 }], criticalFailure: [{ type: "condition", slug: "sickened", value: 2 }] },
                    }, targets: [actor] });
                    if (r?.degree === CRITICAL_SUCCESS) m.immune.add(`mist:${actor.id}`);
                }
            },
            actionStart: ({ fight, owner, actor, action }) => {
                const m = stateOf(owner);
                m.current.set(actor.id, action);
                if (actor.side !== owner.side && (action.kind === "stride" || (action.traits ?? []).includes("move"))) m.moved.set(actor.id, { ...actor.position });
                if (actor !== owner) {
                    // Kindle Inner Flames, Ghosts in the Storm: a move action by a creature in the aura.
                    if (actor.side === owner.side && m.aura && (action.kind === "stride" || action.kind === "step") && inAura(cfg, owner, actor)) {
                        if (m.stance === "ghosts-in-the-storm") addEffect(actor, { slug: "ghosts-concealed", concealed: true, feature: "ghosts-in-the-storm", expiry: { of: actor.id, phase: "start", turns: 1 } }, owner.id);
                        if (m.stance === "kindle-inner-flames" || m.stance === "ghosts-in-the-storm") m.rune = { ...(m.rune ?? {}), [actor.id]: { round: fight.round, stance: m.stance } };
                    }
                    return;
                }
                const els = action.elements ?? (action.element ? [action.element] : []);
                const junctionEl = els.find((e) => cfg.impulseJunction.has(e));
                if (!action.junction || !junctionEl || m.junctionRound === fight.round) return;
                m.junctionRound = fight.round;
                // The impulse junction, before the impulse's own effects (fire's is in the formulas).
                if (junctionEl === "earth") {
                    addEffect(owner, { slug: "earth-junction", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, null);
                } else if (junctionEl === "metal") {
                    addEffect(owner, { slug: "metal-junction", expiry: { of: owner.id, phase: "start", turns: 1 } }, null);
                } else if (junctionEl === "wood") {
                    owner.temp = Math.max(owner.temp, level);
                    m.woodTemp = true;
                }
            },
            actionEnd: ({ fight, owner, actor, action }) => {
                const m = stateOf(owner);
                m.current.delete(actor.id);
                if (actor === owner) {
                    if (action.overflow) dropAura(fight, owner);
                    if (action.id === "aerial-boomerang") m.boomerang = { fight, round: fight.round };
                    return;
                }
                // A foe's move through the kineticist's aura: Winter Sleet's ice, Ravel of Thorns, a Roiling Mudslide's mud.
                if (!m.moved.has(actor.id)) return;
                const from = m.moved.get(actor.id);
                m.moved.delete(actor.id);
                if (!isUp(actor) || (from.x === actor.position.x && from.y === actor.position.y)) return;
                const muddy = actor.effects.some((e) => e.mud && e.source === owner.id);
                if (muddy) slip(fight, owner, actor, "roiling-mudslide", cfg.classDC);
                if (!m.aura || !m.stance) return;
                // The feet of its move inside the aura: the whole of it when it started or ended there, up to the aura's size.
                const inAuraAt = (p) => distance(owner, { spec: actor.spec, position: p }) <= cfg.auraSize;
                const moved = distance({ spec: actor.spec, position: from }, actor);
                const inside = inAuraAt(from) || inAuraAt(actor.position) ? Math.min(moved, cfg.auraSize) : 0;
                if (inside <= 0) return;
                if (m.stance === "winter-sleet") slip(fight, owner, actor, "winter-sleet", cfg.classDC - 2);
                if (m.stance === "ravel-of-thorns") {
                    const per = Math.floor((level - 4) / 4) + 2;
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["piercing", per * Math.max(1, Math.round(inside / 5))]]), feature: "ravel-of-thorns" });
                }
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                const m = stateOf(owner);
                // Water's critical blast: 2 splash per blast die, to the target and the foes beside it.
                if (actor === owner && action.blast && cfg.critJunction.has("water") && action.element === "water" && degree === CRITICAL_SUCCESS && target) {
                    for (const f of foesOf(fight, owner).filter((x) => distance(x, target) <= 5)) {
                        dealDamage(fight, { actor: owner, target: f, byType: new Map([[action.type, 2 * cfg.blastDice]]), feature: action.id });
                    }
                }
                // Metal Carapace shatters on a critical hit.
                if (cfg.shatters && target === owner && actor.side !== owner.side && degree === CRITICAL_SUCCESS && !m.carapaceBroken) {
                    m.carapaceBroken = true;
                    owner.effects = owner.effects.filter((e) => !e.shieldRaised);
                    addEffect(owner, { slug: "carapace-shattered", modifiers: [{ domains: ["ac"], value: -cfg.carapaceAC, type: "untyped" }] }, null);
                }
                // A hostile action thaws a Glacial Prison.
                if (target) target.effects = target.effects.filter((e) => !(e.slug === "glacial-prison" && e.source === owner.id && actor.side === owner.side && actor !== owner) || false);
                // Sea Glass Guardians: a critical hit on a creature in the aura that stays up heals it, and ends the stance.
                if (m.stance === "sea-glass-guardians" && m.aura && degree === CRITICAL_SUCCESS && target && target.side === owner.side && actor.side !== owner.side && isUp(target) && inAura(cfg, owner, target)) {
                    const n = Math.floor((Math.max(12, level) - 12) / 3);
                    heal(fight, owner, target, rollFormula(`${n + 4}d8+${n * 4 + 8}`, fight.rng), "sea-glass-guardians");
                    leaveStance(owner);
                    refreshAuraEffects(cfg, fight, owner);
                }
            },
            beforeDamage: ({ fight, owner, actor, target, hit, crit, physical, feature }) => {
                const m = stateOf(owner);
                if (!actor) return;
                const type = typeNow(m, actor);
                // --- the kineticist's own damage
                if (actor === owner && target.side !== owner.side) {
                    // Fire's aura junction: weakness to the kineticist's fire impulses for enemies in the aura.
                    if (cfg.auraJunction.has("fire") && m.aura && inAura(cfg, owner, target) && (type === "fire" || feature === "thermal-nimbus" || feature === "steam-knight")) hit.amount += Math.max(1, half(level));
                    // Dice an impulse adds to a blast, rolled as it lands.
                    const el = blastElement.get(feature);
                    if (el && m.turnActor === owner) {
                        const extra = [];
                        const form = m.sustained;
                        if (el === "fire" && form.has("furnace-form")) extra.push(`1d${BLAST.fire.die}`);
                        if (el === "metal" && form.has("alloy-flesh-and-steel")) extra.push(`1d${BLAST.metal.die}`);
                        if (el === "earth" && form.has("rebirth-in-living-stone")) extra.push("1d10");
                        if (el === "air" && m.stance === "crowned-in-tempests-fury" && m.aura) extra.push("1d12");
                        if (form.has("ignite-the-sun")) extra.push("1d6");
                        for (const f of extra) hit.amount += rollFormula(f, fight.rng) * (crit ? 2 : 1);
                    }
                }
                // --- allies' Strikes: a stance's rune, Ignite the Sun's light
                if (actor !== owner && actor.side === owner.side && isStrikeLike(m.current.get(actor.id)) && m.turnActor === actor) {
                    const rune = m.rune?.[actor.id];
                    if (rune && rune.round === fight.round && m.stance === rune.stance && m.aura) {
                        if (rune.stance === "kindle-inner-flames") hit.amount += level >= 12 ? rollFormula("1d6", fight.rng) * (crit ? 2 : 1) : 2;
                        if (rune.stance === "ghosts-in-the-storm") hit.amount += rollFormula("1d6", fight.rng) * (crit ? 2 : 1);
                    }
                    if (m.sustained.has("ignite-the-sun")) hit.amount += rollFormula("1d6", fight.rng) * (crit ? 2 : 1);
                }
                // --- damage to the kineticist's side
                if (target.side !== owner.side || actor.side === owner.side) return;
                const inA = m.aura && inAura(cfg, owner, target);
                // A Protector Tree (Timber Sentinel) takes a Strike's damage for an ally beside it.
                if (m.tree && m.tree.hp > 0 && isStrikeLike(m.current.get(actor.id)) && distance(target, m.tree.position) <= 5) {
                    const taken = Math.min(m.tree.hp, hit.amount);
                    m.tree.hp -= taken;
                    hit.amount -= taken;
                    fight.telemetry.add(owner.seat, "mitigated", taken, "timber-sentinel");
                }
                const resist = (amount, label) => {
                    const r = Math.min(hit.amount, amount);
                    if (r <= 0) return;
                    hit.amount -= r;
                    fight.telemetry.add(owner.seat, "mitigated", r, label);
                };
                if (inA && m.stance === "thermal-nimbus" && type === "fire") resist(level, "thermal-nimbus");
                if (inA && cfg.auraJunction.has("water") && type === "fire") resist(Math.max(1, half(level)), "water-aura-junction");
                if (inA && m.stance === "orchards-endurance" && (type === "bludgeoning" || type === "piercing")) resist(5 + 2 * Math.floor((level - 14) / 4), "orchards-endurance");
                if (inA && m.stance === "shattershields" && physical && m.plates > 0 && isStrikeLike(m.current.get(actor.id))) {
                    const hardness = 5 + Math.floor((level - 12) / 2);
                    if (hit.amount > hardness) m.plates -= 1;
                    resist(hardness, "shattershields");
                }
                if (m.spike === target && physical) {
                    const day = owner.memory.kineticistDay;
                    if (day.spikeHits > 0) {
                        day.spikeHits -= 1;
                        resist(4 + 2 * Math.floor((level - 8) / 2), "spike-skin");
                    }
                }
                if (target !== owner) return;
                if (m.sustained.has("alloy-flesh-and-steel") && physical) resist(level >= 16 ? 15 : 10, "alloy-flesh-and-steel");
                // Reactions: the best one the trigger allows.
                if (owner.reactionUsed) return;
                if (cfg.feats.has("deflecting-wave") && (type === "bludgeoning" || type === "slashing" || type === "acid" || type === "fire")) {
                    if (react(owner)) resist(type === "acid" || type === "fire" ? 2 * level : level, "deflecting-wave");
                } else if (cfg.feats.has("consume-power") && ["acid", "electricity", "fire", "sonic"].includes(type)) {
                    if (react(owner)) resist(level, "consume-power");
                } else if (cfg.feats.has("calcifying-sand") && physical && m.aura && distance(owner, actor) <= 5 && isStrikeLike(m.current.get(actor.id)) && !m.immune.has(`sand:${actor.id}`)) {
                    if (react(owner)) {
                        resist(level, "calcifying-sand");
                        m.immune.add(`sand:${actor.id}`);
                        saveAction(fight, owner, { action: {
                            id: "calcifying-sand", kind: "save", dc: "class", save: "fortitude", incapacitation: true, rank: Math.ceil(level / 2),
                            effects: {
                                failure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 1, phase: "end", of: "target" } }],
                                criticalFailure: [{ type: "condition", slug: "stunned", value: 3 }, { type: "condition", slug: "off-guard", duration: { turns: 1, phase: "end", of: "target" } }],
                            },
                        }, targets: [actor] });
                        dropAura(fight, owner);
                    }
                }
            },
            damage: ({ fight, owner, actor, target }) => {
                const m = stateOf(owner);
                if (!actor || actor.side === owner.side || !isUp(actor)) return;
                const melee = distance(target, actor) <= 5 && isStrikeLike(m.current.get(actor.id));
                // Spike Skin's spikes.
                if (m.spike === target && melee && owner.memory.kineticistDay?.spikeHits > 0) {
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["piercing", Math.max(2, Math.floor((level - 8) / 2) * 2 + 2)]]), feature: "spike-skin" });
                }
                if (target !== owner) return;
                // Metal's impulse junction: a creature that damages the kineticist in melee takes half the level.
                if (melee && owner.effects.some((e) => e.slug === "metal-junction")) {
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["piercing", Math.max(1, half(level))]]), feature: "metal-junction" });
                }
                // Furnace Form: a creature striking the kineticist in melee takes 3d6 fire.
                if (melee && m.sustained.has("furnace-form")) {
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["fire", rollFormula(level >= 18 ? "4d6" : "3d6", fight.rng)]]), feature: "furnace-form" });
                }
                // Volcanic Escape: an enemy in the aura that damaged the kineticist (overflow).
                if (cfg.feats.has("volcanic-escape") && m.aura && inAura(cfg, owner, actor) && isUp(owner) && react(owner)) {
                    saveAction(fight, owner, { action: { id: "volcanic-escape", kind: "save", dc: "class", save: "reflex", basic: true, damage: [{ formula: cfg.fd(Math.floor((level - 6) / 4) + 1, 6, true), type: "fire" }], type: "fire" }, targets: [actor] });
                    retreat(null, owner, actor, Math.floor((owner.spec.speed ?? 25) / 2 / 5) * 5);
                    dropAura(fight, owner);
                }
            },
        },
    };
}

/** A creature moving on ice or in mud falls prone unless it makes a Reflex save. */
function slip(fight, owner, actor, feature, dc) {
    saveAction(fight, owner, { action: { id: feature, kind: "save", dc, save: "reflex", effects: { failure: [{ type: "condition", slug: "prone" }], criticalFailure: [{ type: "condition", slug: "prone" }] } }, targets: [actor] });
}

/* ------------------------------------------------------------------------------------------------ */
/*  Forms and self-impulses with a running effect                                                    */
/* ------------------------------------------------------------------------------------------------ */

/** Furnace Form, Alloy Flesh and Steel, Rebirth in Living Stone: a form that is Sustained (or lasts, at 16th). */
function formAction(cfg, slug, { cost, name, onCast }) {
    return customImpulse({
        id: slug, name, elements: elementsOf(slug), cost,
        candidates: (fight, actor) => (stateOf(actor).sustained.has(slug) || stateOf(actor).usedForm?.has(slug) ? [] : [{ targets: [] }]),
        score: (fight, actor) => {
            const el = elementsOf(slug)[0];
            const b = cfg.blasts[el];
            const f = foesOf(fight, actor)[0];
            const blastGain = b && f ? 4 * 0.6 * (slug === "rebirth-in-living-stone" ? 5.5 : (BLAST[el].die + 1) / 2) : 0;
            return blastGain + (slug === "rebirth-in-living-stone" ? 0.5 * (cfg.level >= 20 ? 50 : 40) : 0) + (slug === "alloy-flesh-and-steel" ? 6 : 0);
        },
        run: (fight, actor) => {
            const m = stateOf(actor);
            const lasting = cfg.level >= 16 && slug === "furnace-form";
            m.sustained.set(slug, {
                id: slug, until: lasting ? fight.round + 10 : fight.round + 1, sustainedRound: fight.round,
                value: () => (lasting ? 0 : 6),
                sustain: (f) => {
                    const e = m.sustained.get(slug);
                    e.until = f.round + 1;
                    e.sustainedRound = f.round;
                },
            });
            onCast?.(fight, actor);
        },
    });
}

/* ------------------------------------------------------------------------------------------------ */
/*  The build                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

/** The Build's feats: the line, then each pick in its slot (a pick of a feat above the slot's level is refused). */
function featsOf(line, picks, level) {
    const slots = { ...line.slots };
    for (const [slot, pick] of Object.entries(picks ?? {})) {
        const n = Number(slot);
        if (n === 0 || !pick) continue;
        const lvl = paizoItem(pick)?.level ?? 99;
        if (lvl <= n) slots[n] = pick;
        else if (pick === "none") slots[n] = null;
    }
    const out = new Set(level >= 1 ? line.gate : []);
    for (const [slot, slug] of Object.entries(slots)) if (slug && Number(slot) <= level) out.add(slug);
    return out;
}

export async function _loadCheck() {
    if (!CHECK) CHECK = (await import("../engine/actions.mjs")).checkAction;
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "kineticist" } = {}) {
    if (!ELEMENTS.includes(subclass)) throw new Error(`Unknown kinetic gate "${subclass}"; try ${ELEMENTS.join(", ")}`);
    const primary = subclass;
    const gatePick = picks[0] ?? "single";
    const second = typeof gatePick === "string" && gatePick.startsWith("dual-") && gatePick.slice(5) !== primary && ELEMENTS.includes(gatePick.slice(5)) ? gatePick.slice(5) : null;
    const elements = second ? [primary, second] : [primary];
    const line = lineFor(primary, second);
    const feats = featsOf(line, picks, level);

    // Junctions: a single gate's impulse junction at 1st; then one per Gate's Threshold (Expand the Portal).
    const impulseJunction = new Set(second ? [] : [primary]);
    const critJunction = new Set();
    const resistJunction = new Set();
    const auraJunction = new Set();
    const schedule = second ? [impulseJunction, critJunction, resistJunction, auraJunction] : [critJunction, resistJunction, auraJunction, null];
    [LEVEL.threshold, LEVEL.second, LEVEL.third, LEVEL.fourth].forEach((l, i) => { if (level >= l && schedule[i]) schedule[i].add(primary); });

    const attributes = { con: "key", dex: "mid", str: "low", wis: "low", int: "dump", cha: "dump" };
    const probe = chassisFor(SLUG, { level, key: "con", attributes });
    const attenuator = at({ 3: 1, 11: 2 }, level);
    const steps = (from, per) => Math.floor((level - from) / per);
    const fireJ = impulseJunction.has("fire");
    const fd = (n, die) => `${Math.max(1, n)}d${fireJ ? STEP[die] : die}`;

    // Armor impulses: the best one the Build has (kept up between fights; 10 minutes, renewed at rest).
    const armors = {
        "armor-in-earth": { item: level >= 3 ? 5 : 4, dexCap: 1, speed: probe.attr.str >= 3 ? -5 : -10, resist: { slashing: (level >= 3 ? 2 : 1) + runes.armorPotency(level) } },
        "metal-carapace": { item: 3, dexCap: 2, speed: probe.attr.str >= 2 ? 0 : -5, shield: { ac: 2, hardness: 5 + steps(1, 3) }, shatters: true },
        "hardwood-armor": { item: 3, dexCap: 2, speed: probe.attr.str >= 2 ? 0 : -5, shield: { ac: 2, hardness: 3 + steps(1, 3) } },
    };
    const has = (slug) => feats.has(slug) && elementsOf(slug).every((e) => elements.includes(e));
    const armorSlug = ["armor-in-earth", "metal-carapace", "hardwood-armor"].find(has);
    const worn0 = armorSlug ? armors[armorSlug] : null;
    const dex = probe.attr.dex;
    const light = 2 + Math.min(dex, 3) >= 1 + Math.min(dex, 4) ? { item: 2, dexCap: 3 } : { item: 1, dexCap: 4 };
    const worn = worn0 ?? light;
    const c = chassisFor(SLUG, { level, key: "con", attributes, armor: { category: "light", item: worn.item, dexCap: worn.dexCap } });
    const lightAC = 10 + light.item + Math.min(dex, light.dexCap) + (c.ac - 10 - worn.item - Math.min(dex, worn.dexCap));

    const attack = c.classDC - 10 + attenuator;
    const blastDice = 1 + Math.floor((level - 1) / 4);
    const auraSize = feats.has("aura-shaping") && level >= 10 ? (level >= 20 ? 30 : level >= 15 ? 25 : 20) : 10;
    const cfg = {
        // The plugin reads only the feats its gate can take: an impulse of another element, picked at a Slot, plays nothing.
        level, primary, second, elements, feats: new Set([...feats].filter(has)), attack, blastDice, auraSize, classDC: c.classDC, fd: (n, die) => fd(n, die),
        impulseJunction, critJunction, resistJunction, auraJunction, blasts: {}, blastIds: {}, stances: [],
        shatters: !!worn0?.shatters, carapaceAC: c.ac - lightAC,
        // desert-wind.json (6th): 1 slashing more, and 1 for each two levels past.
        desert: 1 + Math.floor(Math.max(0, level - 6) / 2),
    };

    // Critical blasts (from the first threshold, per element with the junction).
    const crit = (el) => {
        if (!critJunction.has(el)) return {};
        const plus = attenuator ? `1d6+${attenuator}` : "1d6";
        const on = {
            air: [{ type: "push", feet: 10 }], earth: [{ type: "condition", slug: "prone" }],
            fire: [{ type: "persistent", formula: plus, damageType: "fire" }], metal: [{ type: "persistent", formula: plus, damageType: "bleed" }],
            water: null, wood: [{ type: "condition", slug: "immobilized", duration: { turns: 1, phase: "end", of: "target" } }],
        }[el];
        return on ? { onCrit: on } : {};
    };

    // Elemental Blast for each element: ranged 1 and 2 actions; melee 1 and 2 (adjacent only); Weapon Infusion's long range.
    const blastActions = [];
    for (const el of elements) {
        const B = BLAST[el];
        const die2 = impulseJunction.has(el) && el === "fire" ? STEP[B.die] : B.die;
        const base = {
            kind: "strike", attack, type: B.type, element: el, blast: true, impulse: true, ...(cfg.feats.has("versatile-blasts") ? { alt: VERSATILE[el] } : {}),
            traits: ["impulse", "kineticist", "primal", el], ...crit(el),
        };
        const one = { ...base, id: `blast-${el}`, name: `Elemental Blast (${B.name})`, damage: `${blastDice}d${B.die}`, range: B.range, maxRange: B.range };
        const two = { ...base, id: `blast-${el}-2`, name: `Elemental Blast (${B.name}), 2 actions`, cost: 2, damage: `${blastDice}d${die2}+${c.attr.con}`, range: B.range, maxRange: B.range, junction: true, elements: [el] };
        const str = c.attr.str;
        const melee1 = { ...base, id: `blast-${el}-melee`, name: `Elemental Blast (${B.name}, melee)`, damage: `${blastDice}d${B.die}${str ? `+${str}` : ""}`, reach: 5, maxRange: 5 };
        const melee2 = { ...base, id: `blast-${el}-melee-2`, name: `Elemental Blast (${B.name}, melee), 2 actions`, cost: 2, damage: `${blastDice}d${die2}+${str + c.attr.con}`, reach: 5, maxRange: 5, junction: true, elements: [el] };
        cfg.blasts[el] = { one, two };
        if (el === "metal") cfg.metalWing = melee1;
        for (const b of [one, two, melee1, melee2]) cfg.blastIds[b.id] = el;
        blastActions.push(one, two, melee1, melee2);
        // Weapon Infusion: range increment 100 with volley 30, offered past the element's own range (so volley never bites).
        if (feats.has("weapon-infusion") && B.range < 100) {
            for (const b of [one, two]) {
                const far = { ...b, id: `${b.id}-infused`, name: `${b.name}, weapon infusion`, range: 100, maxRange: 600, minRange: B.range };
                cfg.blastIds[far.id] = el;
                blastActions.push(far);
            }
        }
    }
    // Two-Element Infusion (dual gate): the larger die and range, both critical blasts.
    if (second && feats.has("two-element-infusion") && level >= 6) {
        const [a, b] = elements.map((e) => BLAST[e]);
        const die = Math.max(a.die, b.die);
        const range = Math.max(a.range, b.range);
        const onCrit = [...(crit(primary).onCrit ?? []), ...(crit(second).onCrit ?? [])];
        const t1 = { kind: "strike", attack, type: a.type, element: primary, blast: true, impulse: true, traits: ["impulse", "kineticist", "primal", ...elements, "infusion"], ...(onCrit.length ? { onCrit } : {}), id: "blast-two-element", name: "Elemental Blast (two elements)", damage: `${blastDice}d${die}`, range, maxRange: range };
        const t2 = { ...t1, id: "blast-two-element-2", name: "Elemental Blast (two elements), 2 actions", cost: 2, damage: `${blastDice}d${die}+${c.attr.con}`, junction: true, elements };
        cfg.blastIds[t1.id] = primary;
        cfg.blastIds[t2.id] = primary;
        blastActions.push(t1, t2);
    }
    const best1 = blastActions.filter((b) => !b.cost && !b.reach && b.minRange == null).sort((x, y) => y.maxRange - x.maxRange)[0];
    cfg.blast = best1;

    // Impulses the Build has. Elemental Overlap takes a composite with the first element.
    const k = { L: level, s: steps, fd, cfg };
    const owned = [...feats].filter((slug) => has(slug));
    if (feats.has("elemental-overlap") && level >= 8 && !second) owned.push(OVERLAP[primary]);
    const impulseList = [];
    const played = new Set();
    for (const slug of owned) {
        const acts = impulseActions(slug, k);
        if (acts.length) played.add(slug);
        impulseList.push(...acts);
        if (STANCES[slug]) {
            cfg.stances.push(slug);
            played.add(slug);
        }
    }
    const stanceActions = cfg.stances.map((s) => stanceAction(cfg, s));
    const forms = [];
    if (has("furnace-form")) forms.push(formAction(cfg, "furnace-form", { cost: 2, name: "Furnace Form" }));
    if (has("alloy-flesh-and-steel")) forms.push(formAction(cfg, "alloy-flesh-and-steel", { cost: 2, name: "Alloy Flesh and Steel" }));
    if (has("rebirth-in-living-stone")) forms.push(formAction(cfg, "rebirth-in-living-stone", { cost: 1, name: "Rebirth in Living Stone", onCast: (fight, actor) => {
        const m = stateOf(actor);
        (m.usedForm ??= new Set()).add("rebirth-in-living-stone");
        actor.temp = Math.max(actor.temp, level >= 20 ? 50 : 40);
    } }));
    for (const f of forms) played.add(f.id);
    for (const slug of ["armor-in-earth", "metal-carapace", "hardwood-armor", "deflecting-wave", "consume-power", "calcifying-sand", "volcanic-escape", "spike-skin"]) if (has(slug)) played.add(slug);

    const extra = [];
    // extract-element.json (3rd, impulse, 1 action): a creature of one of the kineticist's elements takes the rank in d4s (Fortitude against the class DC); on a success or worse
    // the kineticist's impulses ignore its resistances and immunities and it is -1 to AC and saves, for the fight.
    {
        const mine = elements;
        const extractSave = { id: "extract-element", kind: "save", dc: "class", save: "fortitude", basic: true, damage: `${Math.ceil(level / 2)}d4`, type: "untyped", feature: "extract-element", traits: ["impulse", "kineticist", "primal"] };
        extra.push(customImpulse({
            id: "extract-element", name: "Extract Element", elements: mine, cost: 1,
            candidates: (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= 30 && hasTrait(f, ...mine) && !f.effects.some((e) => e.slug === "extracted" && e.source === actor.id)).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: extractSave, targets: cand.targets }, state) + 3 * threatPerAction(fight, cand.targets[0]) * 0.4,
            run: (fight, actor, choice) => {
                const f = choice.targets[0];
                const [r] = saveAction(fight, actor, { action: extractSave, targets: [f] });
                if (!r || r.degree > 2 || !isUp(f)) return;
                addEffect(actor, { slug: `extract-${f.id}`, feature: "extract-element", ignoresResistance: [{ amount: Infinity, types: "all", immunity: 0, only: f.id }] }, actor.id);
                addEffect(f, { slug: "extracted", feature: "extract-element", modifiers: [{ domains: ["ac"], value: -1, type: "circumstance" }, { domains: ["saving-throw"], value: -1, type: "circumstance" }] }, actor.id);
            },
        }));
        played.add("extract-element");
    }
    if (has("chain-infusion") && level >= 10) {
        extra.push(chainAction(cfg.blasts[primary].one, 2), chainAction(cfg.blasts[primary].two, 3));
        played.add("chain-infusion");
    }
    if (has("kinetic-pinnacle") && level >= 20) {
        extra.push(pinnacleAction(blastActions.filter((b) => !b.cost)));
        played.add("kinetic-pinnacle");
    }
    for (const s of ["weapon-infusion", "two-element-infusion", "aura-shaping", "effortless-impulse", "imperious-aura", "elemental-overlap", "safe-elements"]) if (feats.has(s)) played.add(s);
    if (cfg.stances.includes("shattershields")) extra.push(replenishAction());
    if (impulseList.some((a) => a.sustained) || forms.length) extra.push(sustainAction());
    if (impulseList.some((a) => a.id === "crawling-fire")) extra.push(...fromBeast(KIT, [...blastActions, ...impulseList]));
    const form = cfg.feats.has("elemental-transformation") && level >= 10 && !second ? transformation(KIT, cfg, c) : null;
    if (form) extra.push(...form.actions);
    for (const s of ["nourishing-gate", "counter-element", "body-of-air", "elemental-transformation"]) if (cfg.feats.has(s)) played.add(s);
    const boomerang = impulseList.find((a) => a.id === "aerial-boomerang");
    if (boomerang) extra.push(boomerangReturn(boomerang));
    if (cfg.shatters) extra.push(carapaceAction());

    const offence = [...blastActions.filter((b) => !b.reach), ...impulseList];
    const actions = [
        ...blastActions, ...impulseList, ...stanceActions, ...forms, ...extra,
        channelAction(cfg, blastActions.filter((b) => !b.cost), cfg.stances),
        advanceAction(cfg, best1, offence, impulseList),
    ];

    // Elemental resistance (from the second threshold): the level, immunity at 17th.
    const iwr = { resistances: { ...(worn0?.resist ?? {}) }, immunities: [] };
    for (const el of resistJunction) {
        for (const t of RESIST[el]) {
            if (level >= LEVEL.fourth) iwr.immunities.push(t);
            else iwr.resistances[t] = Math.max(iwr.resistances[t] ?? 0, level);
        }
    }

    const unmodelledHere = [];
    const names = [...played].map((s) => paizoItem(s)?.name ?? s);
    return {
        id: seat, name: `Kineticist (${BLAST[primary].name}${second ? `/${BLAST[second].name}` : ""} Gate)`, side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: 25 + (worn0?.speed ?? 0), perception: c.perception, saves: c.saves, classDC: c.classDC,
        skills: { impulse: attack },
        saveAdjustments: saveAdjustmentsAt(SLUG, level),
        ...(worn0?.shield ? { shield: worn0.shield, reactions: ["shield-block"] } : {}),
        ...(Object.keys(iwr.resistances).length || iwr.immunities.length ? { iwr } : {}),
        // nourishing-gate.json (14th).
        ...(cfg.feats.has("nourishing-gate") ? { saveBonuses: ["poison", "sleep"].map((vs) => ({ value: 2, type: "status", vs })) } : {}),
        actions,
        plugins: [kineticistPlugin(cfg), ...extraPlugin(KIT, cfg), ...(form?.plugins ?? [])],
        policy: {
            score: (cand, { fight, actor, state, base }) => {
                // In the elemental form only its Strikes; out of it, never them.
                const shaped = form?.gate?.(cand, { fight, actor, state, base });
                if (shaped !== undefined && shaped !== null) return shaped;
                if (form && actor.effects.some((e) => e.slug === "untamed-form")) return cand.action.formOnly || cand.approach || cand.action.kind === "stride" || cand.action.kind === "stand" ? undefined : 0;
                // The engine's own approach (closing to melee) is the kineticist's to decide (`advance`).
                if (cand.approach) return 0;
                if (!allowedNow(actor, cand.action, cand.targets?.[0], cfg)) return 0;
                // An overflow impulse ends a stance: worth its rounds lost.
                if (cand.action.overflow && stateOf(actor).stance) {
                    const st = stateOf(actor).stance;
                    return base - 2 * STANCES[st].worth(cfg, fight, actor);
                }
                return undefined;
            },
        },
        notes: { gate: second ? `dual (${primary}, ${second})` : `single (${primary})`, feats: [...feats], auraSize },
        coverage: { modelled: ["Elemental Blast", "Kinetic Aura", "Kinetic Gate", "Channel Elements", ...names], unmodelled: unmodelledHere },
    };
}

await _loadCheck();
