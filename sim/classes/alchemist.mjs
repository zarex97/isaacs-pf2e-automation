/**
 * Alchemist (Player Core 2): an Intelligence-keyed maker of bombs, elixirs, mutagens and poisons. Every remaster
 * research field is a Subclass: bomber (the Default), chirurgeon, mutagenist and toxicologist.
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) and the Paizo snapshot:
 *
 * - **Chassis** (snapshot, `classes/alchemist.json`): 8 Hit Points; Fortitude and Reflex expert, Will trained → expert 7;
 *   simple weapons, unarmed attacks and **alchemical bombs** trained → expert 7 (Alchemical Weapon Expertise) → master
 *   15 (Alchemical Weapon Mastery): the snapshot's simple ranks; light and medium armor trained → expert 13 → master 19;
 *   class DC trained → expert 9 → master 17; Chemical Hardiness (11) and Explosion Dodger (15) as save adjustments;
 *   Weapon Specialization (13) adds to bombs, which are weapons.
 * - **The remaster's attack and DC**: a bomb's attack is Dexterity + the bomb proficiency + the bomb's own item bonus
 *   (no potency rune touches it, no Strength to damage: the splash trait); an infused item's DC is the class DC
 *   (Powerful Alchemy, 5th; everything this spec rolls a save for is already the class DC).
 * - **Versatile vials** (`class-features/versatile-vials.json`, `equipment/versatile-vial.json`): 2 + Int a day, the
 *   maximum; 2 back for each 10 minutes of exploration (3 from Alchemical Expertise, 9th). A vial is the best type the
 *   alchemist can craft: item level 1 / 4 / 12 / 18 — 1d6 / 2d6 / 3d6 / 4d6 acid, splash 1 / 2 / 3 / 4, item bonus to the
 *   attack +0 / +1 / +2 / +3 (the vial's `DamageAlteration`, `AdjustModifier` and `FlatModifier`). Range increment 20 ft.
 * - **Quick Alchemy** (`actions/class/alchemist/quick-alchemy.json`, 1 action): spend a vial for any alchemical
 *   consumable of the alchemist's level, or make a **quick vial** for nothing, usable only as a bomb or for the research
 *   field's vial option. Quick Bomber (1st feat) draws or Quick-Alchemizes a bomb and Strikes with it, one action; without
 *   it a throw is two (make or draw, then Strike). Double Brew (9th) makes two items, Alchemical Alacrity (15th) three;
 *   Abundant Vials (17th) a free quick vial each turn.
 * - **Advanced alchemy** (`advanced-alchemy.json`): 4 + Int items a day at the alchemist's level (6 + Int with Efficient
 *   Alchemy, 8 / 10 + Int with Advanced Efficient Alchemy). Both pools are spent to the day's plan, like spell slots.
 * - **Bombs** (`equipment/*.json`, best tier at or below the level): alchemist's fire lesser 1 / moderate 3 / greater 11 /
 *   major 17 — (1/2/3/4)d8 fire, as much persistent fire and splash, +0/+1/+2/+3; bottled lightning, the same levels —
 *   (1/2/3/4)d6 electricity, splash 1–4, off-guard on a hit until the thrower's next turn.
 * - **Splash** (pf2e's trait): the splash to the target on a failure or better, and to the creatures within 5 feet on a
 *   hit; never doubled. The bomber's Field Discovery (5th) makes it the Intelligence modifier, Expanded Splash (10th) 10
 *   feet and + Int status, Greater Field Discovery (13th) 10 feet (15 with Expanded Splash). Other creatures in the
 *   radius are capped by `AREA_CAP` (a 5-ft burst two creatures, the target and one more).
 * - **Research fields**:
 *     bomber       the bombs above; field vials in cold, electricity or fire (nothing here resists acid).
 *     chirurgeon   field vials heal the vial's initial damage, thrown 20 ft as an Interact (a quick vial does: Quick
 *                  Alchemy + throw, two actions); coagulant — once per creature per 10 minutes, lifted for a creature at
 *                  half its Hit Points or fewer by Advanced Vials (11th). Elixirs of life (`elixir-of-life-*.json`: minor
 *                  1d6 L1, lesser 3d6+6 L5, moderate 5d6+12 L9, greater 7d6+18 L13, major 8d6+21 L15, true 10d6+27 L19)
 *                  from advanced alchemy or a vial, administered to an adjacent ally; Field Discovery (5th) + Int temporary
 *                  Hit Points to the drinker; Greater Field Discovery (13th) heals the maximum from a Quick Alchemy elixir.
 *                  Crafting stands in for Medicine: the chirurgeon is a Treat Wounds medic between fights.
 *     mutagenist   bestial mutagen (`bestial-mutagen-*.json`, L1/3/11/17: +1/+2/+3/+4 to unarmed attacks, claw
 *                  (1d4/2d6/3d8/4d8 slashing, agile) and jaws (1d6/2d8/3d10/4d10 piercing), no striking rune, −2 Reflex;
 *                  1 minute / 10 minutes / 1 hour / 1 hour — so drunk each fight below 11th, once a day from it; the major
 *                  one gives greater weapon specialization); Field Benefit Int + half the level in temporary Hit Points;
 *                  a field vial (one action) suppresses the drawback, and Advanced Vials (11th) adds physical resistance
 *                  of half the level for its minute. A Strength alchemist in medium armor, at the front.
 *     toxicologist field vials deal poison (the benchmark resists no poison, so a bomber's vial without the bomber's
 *                  splash); Field Discovery's poison resistance has nothing to resist. Injury poisons — the field's own
 *                  weapon line — are not played (see the gaps).
 *
 * Feats played (feats/class/alchemist/**): Quick Bomber, Far Lobber, Improvise Admixture, Revivifying Mutagen,
 * Efficient and Advanced Efficient Alchemy, Fermenting Liquors, Healing Bomb, Regurgitate Mutagen, Combine Elixirs,
 * Debilitating Bomb (and its greater, true and perfect steps), Directional Bombs, Sticky Bomb, Mutant Physique, Expanded
 * Splash, Sour Bomb, Unstable Concoction, Uncanny Bombs, Mega Bomb. Additives (debilitating, sticky, sour, healing bomb,
 * combine, unstable) go only on a consumable made with Quick Alchemy from a vial, one each.
 *
 * Approximations and gaps:
 * - Advanced alchemy's items are one pool spent on the best item at the time, not a list fixed in the morning.
 * - Injury poisons (the toxicologist's weapon line, Pernicious Poison, Pinpoint Poisoner, Double Poison, Sticky Poison,
 *   Advanced and Greater Field Discovery (Toxicologist)) are not played: the engine has no affliction stages.
 * - Smoke Bomb's cloud, Numbing Spice Exhalation's breath and the familiar are not played.
 * - A mutagen is drunk in the fight (draw and drink, two actions); the major bestial mutagen's greater specialization is
 *   read on top of the class's.
 *
 * Sources for the Default lines (summarised, never quoted):
 *   [PZ-AG] "A Guide to the remastered Alchemist" and its thread (Paizo forums, solkanar; replies by SuperBidi, TripH):
 *           https://paizo.com/threads/rzs6ajax?A-Guide-to-the-remastered-Alchemist — Quick Bomber and Double Brew the core
 *           of throwing; the remaster's default alchemist weapon moved from bombs to the bestial mutagen; bombs matter
 *           for their riders (debilitating line) more than their damage; chirurgeon heals well by 13th.
 *   [R-BB]  r/Pathfinder2e, "Bomber Alchemist Build Recommendations":
 *           https://www.reddit.com/r/Pathfinder2e/comments/1fo4uu1/ — Quick Bomber a must; the Debilitating line good
 *           but feat-hungry; Sticky Bomb the additive to take otherwise; Expanded Splash for bombers.
 *   [YT-SB] "Pathfinder 2e Remaster Alchemist Build | Stealth Bomber", https://www.youtube.com/watch?v=Pnvp2uPntzw —
 *           Int to splash by 10th with Expanded Splash; Directional Bombs alongside (dissent: a 6th-level pick over
 *           Debilitating Bomb).
 *   [AoN]   https://2e.aonprd.com/Classes.aspx?ID=56, https://2e.aonprd.com/ResearchFields.aspx
 * Consensus: the bomber is the field that throws; toxicologist is the weakest in a fight; chirurgeon trades damage for
 * healing. The ordering check (build/sim-checks/alchemist.mjs) holds a bomber above a toxicologist.
 */
import { AREA_CAP, dealDamage, heal, saveAction, strike } from "../engine/actions.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { alliesOf, distance, foesOf, isUp } from "../engine/state.mjs";
import { pressureOn, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { addEffect, has } from "../rules/conditions.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { FAILURE, SUCCESS } from "../rules/degree.mjs";
import { at } from "../chassis.mjs";
import { bestArmor, catalogueMarks, chassisFor, classFeatureSlugs, coverageOf, primarySkill, saveAdjustmentsAt, skillModifier, treatWounds } from "./paizo.mjs";

const CLS = "alchemist";

/** Each field's Default line: the guides' majority pick at each class feat level (see the header). */
const LINES = {
    // [R-BB], [PZ-AG]: Quick Bomber, then the Debilitating line and Expanded Splash; Sticky Bomb at 8th ([R-BB]).
    bomber: { 1: "quick-bomber", 2: "improvise-admixture", 4: "efficient-alchemy-alchemist", 6: "debilitating-bomb", 8: "sticky-bomb", 10: "expanded-splash", 12: "uncanny-bombs", 14: "true-debilitating-bomb", 16: "greater-debilitating-bomb", 18: "perfect-debilitation", 20: "mega-bomb" },
    // [PZ-AG]: healing vials and elixirs; Healing Bomb, Combine Elixirs, Unstable Concoction for bigger elixirs; bombs for riders.
    chirurgeon: { 1: "quick-bomber", 2: "improvise-admixture", 4: "healing-bomb", 6: "combine-elixirs", 8: "debilitating-bomb", 10: "unstable-concoction", 12: "efficient-alchemy-alchemist", 14: "greater-debilitating-bomb", 16: "advanced-efficient-alchemy", 18: "true-debilitating-bomb", 20: "perfect-debilitation" },
    // [PZ-AG]: the bestial mutagen is the weapon; Mutant Physique the 8th-level staple.
    mutagenist: { 1: "quick-bomber", 2: "revivifying-mutagen", 4: "efficient-alchemy-alchemist", 6: "debilitating-bomb", 8: "mutant-physique", 10: "greater-debilitating-bomb", 12: "advanced-efficient-alchemy", 14: "true-debilitating-bomb", 16: "unstable-concoction", 18: "perfect-debilitation", 20: "mega-bomb" },
    // The toxicologist's own poison feats are not played; its line throws poison vials with the debilitating riders.
    toxicologist: { 1: "quick-bomber", 2: "improvise-admixture", 4: "efficient-alchemy-alchemist", 6: "debilitating-bomb", 8: "sticky-bomb", 10: "sour-bomb", 12: "uncanny-bombs", 14: "true-debilitating-bomb", 16: "greater-debilitating-bomb", 18: "perfect-debilitation", 20: "mega-bomb" },
};

/** Feats this spec's code plays. */
const PLAYED = [
    "quick-bomber", "far-lobber", "improvise-admixture", "revivifying-mutagen", "efficient-alchemy-alchemist", "fermenting-liquors",
    "healing-bomb", "regurgitate-mutagen", "combine-elixirs", "debilitating-bomb", "directional-bombs", "sticky-bomb", "mutant-physique",
    "advanced-efficient-alchemy", "expanded-splash", "greater-debilitating-bomb", "sour-bomb", "unstable-concoction", "uncanny-bombs",
    "true-debilitating-bomb", "perfect-debilitation", "mega-bomb",
];

/** Class features the code plays (the chassis features are marked modelled below). */
const FEATURES_PLAYED = [
    "alchemy", "research-field", "advanced-alchemy", "quick-alchemy", "versatile-vials", "bomber", "chirurgeon", "mutagenist", "toxicologist",
    "field-discovery", "field-discovery-bomber", "field-discovery-chirurgeon", "powerful-alchemy", "double-brew", "advanced-vials",
    "advanced-vials-chirurgeon", "advanced-vials-mutagenist", "greater-field-discovery", "greater-field-discovery-bomber",
    "greater-field-discovery-chirurgeon", "alchemical-alacrity", "abundant-vials",
];

const FIELD_FEATURES = {
    bomber: ["bomber", "field-discovery-bomber", "advanced-vials-bomber", "greater-field-discovery-bomber"],
    chirurgeon: ["chirurgeon", "field-discovery-chirurgeon", "advanced-vials-chirurgeon", "greater-field-discovery-chirurgeon"],
    mutagenist: ["mutagenist", "field-discovery-mutagenist", "advanced-vials-mutagenist", "greater-field-discovery-mutagenist"],
    toxicologist: ["toxicologist", "field-discovery-toxicologist", "advanced-vials-toxicologist", "greater-field-discovery-toxicologist"],
};
const FIELD_LEVELS = [1, 5, 11, 13];

export const meta = {
    id: CLS,
    catalogue: { class: CLS },
    name: "Alchemist",
    subclasses: Object.keys(LINES),
    defaultSubclass: "bomber",
    slots: {
        1: ["quick-bomber", "far-lobber"],
        2: ["improvise-admixture", "revivifying-mutagen"],
        4: ["efficient-alchemy-alchemist", "healing-bomb", "regurgitate-mutagen", "fermenting-liquors"],
        6: ["debilitating-bomb", "directional-bombs", "combine-elixirs"],
        8: ["sticky-bomb", "mutant-physique"],
        10: ["expanded-splash", "greater-debilitating-bomb", "sour-bomb", "unstable-concoction", "advanced-efficient-alchemy"],
        12: ["uncanny-bombs"],
        14: ["true-debilitating-bomb"],
        16: ["greater-debilitating-bomb"],
        18: ["perfect-debilitation"],
        20: ["mega-bomb"],
    },
    handles: [...PLAYED, ...FEATURES_PLAYED],
    partial: {
        "advanced-alchemy": "one pool spent on the best item at the time, not a list fixed in the morning",
        toxicologist: "its injury-poison weapon line is not played",
        mutagenist: "only the bestial mutagen; its field vial's suppression is played, Field Discovery's reroll is not",
    },
    marks: catalogueMarks({
        modelled: {
            "chassis: proficiency, armor, class DC or a save adjustment, from the snapshot": [
                "will-expertise", "perception-expertise", "alchemical-weapon-expertise", "alchemical-weapon-mastery", "alchemical-expertise",
                "alchemical-mastery", "chemical-hardiness", "explosion-dodger", "medium-armor-expertise", "medium-armor-mastery",
                "alchemist-armor-expertise-level-13", "alchemist-armor-mastery-level-19", "weapon-specialization",
            ],
        },
        inert: {
            "a pre-remaster alchemist feature, not on the Player Core 2 class": [
                "infused-reagents", "perpetual-infusions", "perpetual-infusions-bomber", "perpetual-infusions-chirurgeon", "perpetual-infusions-mutagenist",
                "perpetual-infusions-toxicologist", "perpetual-potency", "perpetual-potency-bomber", "perpetual-potency-chirurgeon",
                "perpetual-potency-mutagenist", "perpetual-potency-toxicologist", "perpetual-perfection", "perpetual-perfection-bomber",
                "perpetual-perfection-chirurgeon", "perpetual-perfection-mutagenist", "perpetual-perfection-toxicologist",
            ],
            "formulas and identification: the spec names its items": ["formula-book", "alchemical-assessment", "craft-philosophers-stone", "alter-admixture"],
            "a familiar never acts in the benchmark's fights": ["alchemical-familiar"],
            "an elixir's duration already outlasts the fight (or a greater mutagen's hour the day)": ["enduring-alchemy", "extend-elixir", "eternal-elixir", "persistent-mutagen"],
            "a mental mutagen's skills and telepathy: nothing in a fight": ["mutant-innervation"],
        },
        unmodelled: {
            "not played: «the benchmark's creatures deal no poison, bleed or mental effect» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)": ["poison-resistance", "field-discovery-toxicologist", "clotting-elixirs", "soothing-vials", "fortified-elixirs", "glitter-crystals"],
            "not played: «the benchmark's creatures have no resistance to pierce or weakness to choose for» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)": ["advanced-vials-bomber", "exploitive-bomb"],
            "not played: «the benchmark imposes none of the conditions it counteracts» held only for the synthetic enemies; the bestiary's creatures make it matter (#195)": ["invigorating-elixir", "improved-invigorating-elixir", "supreme-invigorating-elixir"],
            "injury poisons: the engine has no affliction stages": [
                "blowgun-poisoner", "pernicious-poison", "tenacious-toxins", "sticky-poison", "pinpoint-poisoner", "double-poison",
                "advanced-vials-toxicologist", "greater-field-discovery-toxicologist",
            ],
            "a fortune reroll that ends the mutagen: no reroll hook for saves": ["field-discovery-mutagenist"],
            "two mutagens at once: only the bestial mutagen is played": ["greater-field-discovery-mutagenist"],
            "a smoke cloud concealing both sides is not modelled on the line": ["smoke-bomb"],
            "an alchemical food's breath weapon is not played": ["numbing-spice-exhalation"],
            "potions brewed as elixirs: a choice of spells not modelled": ["improbable-elixirs"],
            "returning the dead: the engine has no raise": ["miracle-worker", "alchemical-revivification"],
        },
    }),
};

/* ------------------------------------------------------------------------------------------------ */
/*  Items by level                                                                                   */
/* ------------------------------------------------------------------------------------------------ */

/** equipment/versatile-vial.json: item level 1 / 4 / 12 / 18 → tier 1–4. */
const vialTier = (level) => at({ 1: 1, 4: 2, 12: 3, 18: 4 }, level);
/** Lesser / moderate / greater / major bombs at item level 1 / 3 / 11 / 17. */
const bombTier = (level) => at({ 1: 1, 3: 2, 11: 3, 17: 4 }, level);
/** equipment/elixir-of-life-*.json: the best one at or below the level. */
const ELIXIRS = [[1, "1d6", 1], [5, "3d6+6", 3], [9, "5d6+12", 5], [13, "7d6+18", 7], [15, "8d6+21", 8], [19, "10d6+27", 10]];
const elixirAt = (level) => ELIXIRS.filter(([l]) => level >= l).at(-1);
/** equipment/bestial-mutagen-*.json: item bonus, claw dice, jaws dice. */
const MUTAGEN = { 1: [1, "1d4", "1d6"], 2: [2, "2d6", "2d8"], 3: [3, "3d8", "3d10"], 4: [4, "4d8", "4d10"] };

/** A die one step larger (Unstable Concoction, Mutant Physique). */
const stepUp = (formula) => formula.replace(/d(4|6|8|10)\b/g, (m, n) => `d${{ 4: 6, 6: 8, 8: 10, 10: 12 }[n]}`);

/* ------------------------------------------------------------------------------------------------ */
/*  State                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

function stateOf(actor) {
    return (actor.memory.alchemist ??= { fight: 0, mutagenUntil: 0, coagulated: new Set(), additiveRound: -1, handRound: -1, admixture: false });
}

const mutagenUp = (actor) => actor.effects.some((e) => e.slug === "bestial-mutagen");

/* ------------------------------------------------------------------------------------------------ */
/*  Bombs                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/**
 * A bomb Strike: `cost` 1 with Quick Bomber (or a vial already in hand), 2 without (make or draw, then Strike). `bomb`
 * is `{ id, name, dice, type, splash, bonus, persistent?, onHit? }`. Splash, additives and the rest are the plugin's.
 */
function bombStrike(c, cfg, bomb, { id, cost, resource, additive = false, hand = false }) {
    const attack = c.attr.dex + c.weaponProf + bomb.bonus;
    const flat = cfg.specDamage;
    const dice = cfg.feats.has("unstable-concoction") && additive ? stepUp(bomb.dice) : bomb.dice;
    const damage = [{ formula: flat ? `${dice}+${flat}` : dice, type: bomb.type }];
    if (bomb.persistent) damage.push({ formula: String(bomb.persistent), type: bomb.type, persistent: true });
    return {
        id, name: bomb.name, feature: bomb.feature ?? bomb.name, kind: "strike", cost, attack, damage, type: bomb.type,
        range: cfg.range, traits: ["alchemical", "bomb", "consumable", "splash", "ranged", "manipulate"],
        ...(resource ? { resource: { slot: resource } } : {}), ...(bomb.onHit ? { onHit: bomb.onHit } : {}),
        bomb: true, splash: bomb.splash, additive, unstable: additive && cfg.feats.has("unstable-concoction"), itemLevel: bomb.itemLevel, hand,
    };
}

function bombs(c, cfg) {
    const { level, feats } = cfg;
    const qb = feats.has("quick-bomber");
    const throwCost = qb ? 1 : 2;
    const vt = vialTier(level);
    const bt = bombTier(level);
    const vialType = cfg.field === "toxicologist" ? "poison" : cfg.field === "bomber" ? "fire" : "acid";
    const vial = { name: "Quick vial", feature: "versatile-vials", dice: `${vt}d6`, type: vialType, splash: vt, bonus: vt - 1, itemLevel: [1, 4, 12, 18][vt - 1] };
    const fire = { name: "Alchemist's fire", feature: "alchemists-fire", dice: `${bt}d8`, type: "fire", splash: bt, bonus: bt - 1, persistent: bt, itemLevel: [1, 3, 11, 17][bt - 1] };
    const lightning = { name: "Bottled lightning", feature: "bottled-lightning", dice: `${bt}d6`, type: "electricity", splash: bt, bonus: bt - 1, itemLevel: [1, 3, 11, 17][bt - 1],
        onHit: [{ type: "condition", slug: "off-guard", duration: { turns: 1, phase: "start" } }] };
    const out = [
        bombStrike(c, cfg, vial, { id: "quick-vial", cost: throwCost }),
        // Advanced alchemy's daily bombs, drawn and thrown.
        bombStrike(c, cfg, lightning, { id: "aa-bottled-lightning", cost: throwCost, resource: "aa" }),
        bombStrike(c, cfg, fire, { id: "aa-alchemists-fire", cost: throwCost, resource: "aa" }),
        // A bomb Quick-Alchemized from a vial: the one that takes an additive.
        bombStrike(c, cfg, { ...fire, name: "Alchemist's fire (Quick Alchemy)" }, { id: "qa-alchemists-fire", cost: throwCost, resource: "vial", additive: true }),
    ];
    // Abundant Vials (17th): a quick vial in hand at each turn's start, thrown for one action.
    if (level >= 17) out.push(bombStrike(c, cfg, vial, { id: "hand-vial", cost: 1, hand: true }));
    return out;
}

/** Double Brew without Quick Bomber: Quick Alchemy makes two quick vials, both thrown (three actions). */
function doubleBrewVolley(vialAction) {
    const one = { ...vialAction, cost: 1 };
    return {
        id: "double-brew-volley", name: "Double Brew (two quick vials)", feature: "double-brew", kind: "custom", cost: 3, traits: ["manipulate"],
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => distance(actor, f) <= one.range * 3).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => {
            const t = cand.targets[0];
            const ev = (n) => {
                const { p, damage } = strikeOutlook(fight, actor, one, t, { attacksMade: state.attacksMade + n });
                return p.reduce((s, pd, d) => s + pd * Math.min(t.hp + t.temp, damage[d]), 0);
            };
            return ev(0) + ev(1);
        },
        run: (fight, actor, choice) => {
            for (let i = 0; i < 2; i++) {
                const t = isUp(choice.targets[0]) ? choice.targets[0] : foesOf(fight, actor).sort((a, b) => distance(actor, a) - distance(actor, b))[0];
                if (t) strike(fight, actor, { action: one, targets: [t] });
            }
        },
    };
}

/** Mega Bomb (20th): two actions, a 30-ft burst within 60, every creature as a primary target, basic Reflex. */
function megaBomb(c, cfg) {
    const bt = bombTier(cfg.level);
    return {
        id: "mega-bomb", name: "Mega Bomb", kind: "save", cost: 2, dc: "class", save: "reflex", basic: true, range: 60,
        damage: [{ formula: `${bt}d8+${bt}`, type: "fire" }], area: { type: "burst", size: 30 },
        traits: ["additive", "alchemical", "manipulate"], resource: { slot: "vial" },
        effects: { failure: [{ type: "persistent", formula: String(bt), damageType: "fire" }], criticalFailure: [{ type: "persistent", formula: String(2 * bt), damageType: "fire" }] },
    };
}

/** The splash a bomb deals and how far, for this Build. */
function splashOf(cfg, action) {
    let amount = action.splash;
    if (cfg.field === "bomber" && cfg.level >= 5) amount = Math.max(1, cfg.int);                     // field-discovery-bomber.json
    if (cfg.feats.has("expanded-splash")) amount += cfg.int;                                          // expanded-splash.json (status)
    let radius = cfg.feats.has("expanded-splash") ? 10 : 5;
    if (cfg.field === "bomber" && cfg.level >= 13) radius = cfg.feats.has("expanded-splash") ? 15 : 10; // greater-field-discovery-bomber.json
    // directional-bombs.json: the splash as a 15-ft cone (20 with a wider splash) into the enemy line — one more creature.
    const others = Math.max(1, (AREA_CAP.burst(radius) ?? 2) - 1) + (cfg.feats.has("directional-bombs") ? 1 : 0);
    return { amount, radius: cfg.feats.has("directional-bombs") ? Math.max(radius, 15) : radius, others };
}

function splashTargets(fight, owner, target, splash) {
    return foesOf(fight, owner).filter((f) => f !== target && distance(f, target) <= splash.radius)
        .sort((a, b) => distance(a, target) - distance(b, target)).slice(0, splash.others);
}

/** The additive a Quick Alchemy bomb carries: Debilitating Bomb first, then Sticky Bomb, then Sour Bomb. */
function additiveOf(cfg) {
    if (cfg.feats.has("debilitating-bomb")) return "debilitating";
    if (cfg.feats.has("sticky-bomb")) return "sticky";
    if (cfg.feats.has("sour-bomb")) return "sour";
    return null;
}

/** Debilitating Bomb's condition for this target: off-guard, else the worst the later feats allow. */
function debilitation(cfg, target) {
    const turns = { turns: 1, phase: "start" };
    if (!has(target, "off-guard")) return { type: "condition", slug: "off-guard", duration: turns };
    if (cfg.feats.has("true-debilitating-bomb")) return { type: "condition", slug: "enfeebled", value: 2, duration: turns };
    if (cfg.feats.has("greater-debilitating-bomb")) return { type: "condition", slug: "clumsy", value: 1, duration: turns };
    return { type: "condition", slug: "dazzled", duration: turns };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Healing (chirurgeon) and mutagens (mutagenist)                                                    */
/* ------------------------------------------------------------------------------------------------ */

const healScore = (target, amount) => {
    const eff = Math.min(amount, target.maxHp - target.hp);
    if (target.hp <= 0) return eff + 20;
    return eff * (target.hp < 0.35 * target.maxHp ? 1.5 : target.hp < 0.6 * target.maxHp ? 0.6 : 0.2);
};

/** Field vial healing: the vial's initial damage in Hit Points, thrown 20 ft; coagulant. Quick Alchemy + throw. */
function healingVial(cfg, { hand = false } = {}) {
    const formula = `${vialTier(cfg.level)}d6`;
    const ok = (actor, t) => t.hp < t.maxHp && (!stateOf(actor).coagulated.has(t.id) || (cfg.level >= 11 && t.hp <= t.maxHp / 2));
    return {
        id: hand ? "hand-healing-vial" : "healing-vial", name: "Healing vial", feature: "chirurgeon", kind: "custom", cost: hand ? 1 : 2, hand,
        traits: ["coagulant", "healing", "manipulate"],
        candidates: (fight, actor) => alliesOf(fight, actor).filter((t) => !t.dead && !t.spec.companionOf && distance(actor, t) <= 20 && ok(actor, t)).map((t) => ({ targets: [t] })),
        score: (fight, actor, cand) => healScore(cand.targets[0], averageOf(formula)),
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            if (!t || t.dead) return;
            if (!(cfg.level >= 11 && t.hp <= t.maxHp / 2)) stateOf(actor).coagulated.add(t.id);
            heal(fight, actor, t, rollFormula(formula, fight.rng), "chirurgeon");
        },
    };
}

/**
 * An elixir of life given to an ally: from advanced alchemy (draw and administer, adjacent) or Quick Alchemy from a vial
 * (with Healing Bomb thrown 20 ft and healing those beside the target; Combine Elixirs spends a second vial to double it;
 * Unstable Concoction raises the dice; Greater Field Discovery heals the maximum).
 */
function elixirAction(cfg, { source }) {
    const [itemLevel, base, dice] = elixirAt(cfg.level);
    const qa = source === "vial";
    const thrown = qa && cfg.feats.has("healing-bomb");
    const unstable = qa && cfg.feats.has("unstable-concoction");
    const formula = unstable ? stepUp(base) : base;
    const max = qa && cfg.field === "chirurgeon" && cfg.level >= 13;
    const combine = qa && cfg.feats.has("combine-elixirs");
    const amount = (rng) => (max ? averageOf(formula.replace(/(\d+)d(\d+)/g, (m, n, f) => String(n * f))) : rollFormula(formula, rng));
    const reach = thrown ? 20 : 5;
    const temp = cfg.field === "chirurgeon" && cfg.level >= 5 ? Math.max(0, cfg.int) : 0;
    return {
        id: `elixir-${source}`, name: `Elixir of life (${qa ? "Quick Alchemy" : "advanced alchemy"})`, feature: "elixir-of-life", kind: "custom", cost: 2,
        resource: { slot: qa ? "vial" : "aa" }, traits: ["alchemical", "elixir", "healing", "manipulate"], itemLevel,
        candidates: (fight, actor) => alliesOf(fight, actor).filter((t) => !t.dead && !t.spec.companionOf && distance(actor, t) <= reach && t.hp < t.maxHp * 0.7).map((t) => ({ targets: [t] })),
        score: (fight, actor, cand) => {
            const t = cand.targets[0];
            const avg = max ? averageOf(formula.replace(/(\d+)d(\d+)/g, (m, n, f) => String(n * f))) : averageOf(formula);
            const doubled = combine && (actor.slots.vial ?? 0) >= 2 && t.hp < t.maxHp * 0.35;
            return healScore(t, doubled ? 2 * avg : avg) - (qa ? 2 : 1);
        },
        run: (fight, actor, choice) => {
            const t = choice.targets[0];
            if (!t || t.dead) return;
            let hp = amount(fight.rng);
            if (combine && (actor.slots.vial ?? 0) >= 1 && t.hp < t.maxHp * 0.35) {
                actor.slots.vial -= 1;
                hp += amount(fight.rng);
            }
            // unstable-concoction.json: DC 10 flat check or acid damage equal to the item's level to the drinker.
            if (unstable && fight.rng.die(20) < 10) dealDamage(fight, { actor: null, target: t, byType: new Map([["acid", itemLevel]]) });
            heal(fight, actor, t, hp, "elixir-of-life");
            if (temp && !t.dead) t.temp = Math.max(t.temp, temp);
            if (thrown) {
                for (const o of alliesOf(fight, actor).filter((x) => x !== t && !x.dead && distance(x, t) <= 5).slice(0, 2)) heal(fight, actor, o, dice, "healing-bomb");
            }
        },
    };
}

/** Bestial mutagen: drawn and drunk (two actions) from advanced alchemy; claws and jaws while it lasts. */
function mutagenActions(c, cfg) {
    const tier = bombTier(cfg.level);
    const [bonus, clawDice, jawsDice] = MUTAGEN[tier];
    const rank = c.unarmedRank;
    let spec = cfg.level >= 13 ? [0, 0, 2, 3, 4][rank] : 0;
    if (tier === 4) spec = [0, 0, 4, 6, 8][rank];                                                        // major: greater specialization
    const physique = cfg.feats.has("mutant-physique");
    const flat = c.attr.str + spec;
    const attack = c.attr.str + c.unarmedProf + bonus;
    const strikeOf = (id, name, dice, type, traits) => ({
        id, name, feature: "bestial-mutagen", kind: "strike", attack, damage: `${physique ? stepUp(dice) : dice}+${flat}`, type, reach: 5,
        traits: [...traits, ...(physique ? ["deadly-d10"] : [])], mutagen: true,
    });
    const claw = strikeOf("mutagen-claw", "Claw (bestial mutagen)", clawDice, "slashing", ["agile", "unarmed"]);
    const jaws = strikeOf("mutagen-jaws", "Jaws (bestial mutagen)", jawsDice, "piercing", ["unarmed"]);
    const temp = Math.max(0, cfg.int) + Math.floor(cfg.level / 2);
    const drink = {
        id: "drink-bestial-mutagen", name: "Bestial mutagen", feature: "bestial-mutagen", kind: "custom", cost: 2, resource: { slot: "aa" },
        traits: ["alchemical", "elixir", "manipulate", "mutagen", "polymorph"],
        candidates: (fight, actor) => (mutagenUp(actor) ? [] : [{ targets: [actor] }]),
        score: (fight, actor) => 4 * Math.max(1, threatPerAction(fight, actor)),
        run: (fight, actor) => {
            applyMutagen(actor, cfg, temp);
            stateOf(actor).mutagenUntil = cfg.level >= 11 ? Infinity : stateOf(actor).fight;
        },
    };
    // The field vial (mutagenist): suppress the drawback for a minute; Advanced Vials (11th) adds physical resistance.
    const fieldVial = {
        id: "mutagenist-field-vial", name: "Field vial (mutagenist)", feature: "mutagenist", kind: "custom", cost: 1, resource: { slot: "vial" },
        traits: ["alchemical", "elixir", "manipulate"],
        candidates: (fight, actor) => (mutagenUp(actor) && !actor.effects.some((e) => e.slug === "mutagenist-vial") ? [{ targets: [actor] }] : []),
        score: (fight, actor) => (cfg.level >= 11 ? 0.15 * pressureOn(fight, actor) * Math.floor(cfg.level / 2) / 5 : 0.02 * pressureOn(fight, actor)),
        run: (fight, actor) => {
            actor.effects = actor.effects.map((e) => (e.slug === "bestial-mutagen" ? { ...e, modifiers: [] } : e));
            addEffect(actor, { slug: "mutagenist-vial", resistPhysical: cfg.level >= 11 ? Math.floor(cfg.level / 2) : 0 }, actor.id);
        },
    };
    const out = [claw, jaws, drink, fieldVial];
    // revivifying-mutagen.json: (L/2)d6 healing, the mutagen ends.
    if (cfg.feats.has("revivifying-mutagen") && cfg.level >= 2) {
        const formula = `${Math.max(1, Math.floor(cfg.level / 2))}d6`;
        out.push({
            id: "revivifying-mutagen", name: "Revivifying Mutagen", kind: "custom", cost: 1, traits: ["concentrate", "healing", "manipulate"],
            candidates: (fight, actor) => (mutagenUp(actor) && actor.hp < actor.maxHp * 0.3 ? [{ targets: [actor] }] : []),
            score: (fight, actor) => healScore(actor, averageOf(formula)) - 2 * threatPerAction(fight, actor),
            run: (fight, actor) => {
                endMutagen(actor);
                heal(fight, actor, actor, rollFormula(formula, fight.rng), "revivifying-mutagen");
            },
        });
    }
    // regurgitate-mutagen.json: 30 ft, (L/2)d6 acid basic Reflex against the class DC, sickened 1 / 2; the mutagen ends.
    if (cfg.feats.has("regurgitate-mutagen") && cfg.level >= 4) {
        const save = { id: "regurgitate-mutagen", kind: "save", dc: "class", save: "reflex", basic: true, damage: [{ formula: `${Math.floor(cfg.level / 2)}d6`, type: "acid" }],
            area: { type: "single" }, effects: { failure: [{ type: "condition", slug: "sickened", value: 1 }], criticalFailure: [{ type: "condition", slug: "sickened", value: 2 }] } };
        out.push({
            id: "regurgitate-mutagen", name: "Regurgitate Mutagen", kind: "custom", cost: 1, traits: ["manipulate"],
            candidates: (fight, actor) => (mutagenUp(actor) && fight.fightsLeft <= 1 ? foesOf(fight, actor).filter((f) => distance(actor, f) <= 30).map((f) => ({ targets: [f] })) : []),
            score: (fight, actor, cand, state) => scoreOf(fight, actor, { action: save, targets: cand.targets }, state) - 3 * threatPerAction(fight, actor),
            run: (fight, actor, choice) => {
                endMutagen(actor);
                saveAction(fight, actor, { action: save, targets: choice.targets });
            },
        });
    }
    return out;
}

function applyMutagen(actor, cfg, temp) {
    addEffect(actor, { slug: "bestial-mutagen", feature: "bestial-mutagen", modifiers: [{ domains: ["reflex"], value: -2, type: "untyped" }] }, actor.id);
    if (cfg.field === "mutagenist") actor.temp = Math.max(actor.temp, temp);                              // mutagenist field benefit
}

function endMutagen(actor) {
    actor.effects = actor.effects.filter((e) => e.slug !== "bestial-mutagen" && e.slug !== "mutagenist-vial");
    stateOf(actor).mutagenUntil = 0;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function alchemistPlugin(cfg) {
    const additive = additiveOf(cfg);
    return {
        id: "alchemist",
        on: {
            encounterStart: ({ owner }) => {
                const m = stateOf(owner);
                m.fight += 1;
                m.coagulated = new Set();
                // A mutagen drunk earlier in the day still running (a greater or major one's hour).
                if (cfg.mutagen && m.mutagenUntil >= m.fight) applyMutagen(owner, { ...cfg, field: "none" }, 0);
            },
            turnStart: ({ fight, actor, owner }) => {
                if (actor === owner && cfg.level >= 17) stateOf(owner).handRound = fight.round;          // abundant-vials.json
            },
            actionStart: ({ fight, actor, action, owner }) => {
                if (actor === owner && action.hand) stateOf(owner).handRound = -1;
                if (actor === owner && action.additive && additive) stateOf(owner).additiveRound = fight.round;
            },
            strike: ({ fight, actor, target, action, degree, owner }) => {
                if (actor !== owner || !action.bomb || !target || degree < FAILURE) return;
                const s = splashOf(cfg, action);
                // pf2e's splash: the target on a failure or better, the others within the radius on a hit.
                if (!target.dead) dealDamage(fight, { actor: owner, target, byType: new Map([[action.type, s.amount]]), feature: "splash" });
                if (degree >= SUCCESS) {
                    for (const f of splashTargets(fight, owner, target, s)) dealDamage(fight, { actor: owner, target: f, byType: new Map([[action.type, s.amount]]), feature: "splash" });
                }
                if (action.unstable && fight.rng.die(20) < 10) dealDamage(fight, { actor: null, target: owner, byType: new Map([["acid", action.itemLevel]]) });
                if (degree < SUCCESS || !action.additive || !additive || !isUp(target)) return;
                if (additive === "sticky") {
                    // sticky-bomb.json: persistent damage equal to the bomb's listed splash.
                    target.persistent.push({ formula: String(action.splash), type: action.type, source: owner.id, feature: "sticky-bomb" });
                } else {
                    const dazed = additive === "debilitating"
                        ? { criticalFailure: [debilitation(cfg, target)], failure: [debilitation(cfg, target)], ...(cfg.feats.has("perfect-debilitation") ? { success: [debilitation(cfg, target)] } : {}) }
                        : { failure: [{ type: "condition", slug: "sickened", value: 1 }], criticalFailure: [{ type: "condition", slug: "sickened", value: 2 }] };
                    const feature = additive === "debilitating" ? "debilitating-bomb" : "sour-bomb";
                    saveAction(fight, owner, { action: { id: feature, feature, kind: "save", dc: "class", save: "fortitude", basic: false, area: { type: "single" }, effects: dazed }, targets: [target] });
                }
            },
            beforeDamage: ({ fight, target, hit, physical, owner }) => {
                // advanced-vials-mutagenist.json: physical resistance of half the level for the field vial's minute.
                if (target !== owner || !physical) return;
                const r = owner.effects.find((e) => e.resistPhysical)?.resistPhysical ?? 0;
                if (!r) return;
                const prevented = Math.min(hit.amount, r);
                hit.amount -= prevented;
                fight.telemetry.add(owner.seat, "mitigated", prevented, "advanced-vials-mutagenist");
            },
            rest: ({ owner }) => {
                if (owner.dead) return;
                // versatile-vials.json, alchemical-expertise.json: 2 vials (3 from 9th) per 10 minutes, to the maximum.
                owner.slots.vial = Math.min(cfg.maxVials, (owner.slots.vial ?? 0) + (cfg.level >= 9 ? 3 : 2));
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The build                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

const ARMOR = [
    { name: "explorer's clothing", category: "unarmored", item: 0, dexCap: 5 },
    { name: "leather armor", category: "light", item: 1, dexCap: 4 },
    { name: "studded leather armor", category: "light", item: 2, dexCap: 3 },
    { name: "chain shirt", category: "light", item: 2, dexCap: 3 },
    { name: "hide armor", category: "medium", item: 3, dexCap: 2 },
    { name: "breastplate", category: "medium", item: 4, dexCap: 1 },
];

const ATTRIBUTES = {
    thrower: { int: "key", dex: "high", con: "mid", wis: "low", str: "dump", cha: "dump" },
    mutagenist: { int: "key", str: "high", con: "mid", dex: "low", wis: "low", cha: "dump" },
};

function featsFor(level, field, picks) {
    const feats = new Set();
    for (const [slot, def] of Object.entries(LINES[field])) {
        if (Number(slot) > level) continue;
        const pick = picks[slot] ?? def;
        if (pick && pick !== "none") feats.add(pick);
    }
    return feats;
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "alchemist" } = {}) {
    const field = LINES[subclass] ? subclass : meta.defaultSubclass;
    const feats = featsFor(level, field, picks);
    const attributes = field === "mutagenist" ? ATTRIBUTES.mutagenist : ATTRIBUTES.thrower;
    const probe = chassisFor(CLS, { level, key: "int", attributes, weapon: { category: "simple" } });
    const armor = bestArmor(ARMOR, probe.attr.dex);
    const c = chassisFor(CLS, { level, key: "int", attributes, armor: { category: armor.category, item: armor.item, dexCap: armor.dexCap }, weapon: { category: "simple" } });
    // Unarmed attacks follow simple weapons (alchemical-weapon-expertise.json).
    c.unarmedRank = c.weaponRank;
    c.unarmedProf = c.weaponProf;

    const int = c.attr.int;
    const cfg = {
        level, field, feats, int,
        maxVials: 2 + int,
        range: feats.has("uncanny-bombs") ? 60 : feats.has("far-lobber") ? 30 : 20,
        specDamage: level >= 13 ? [0, 0, 2, 3, 4][c.weaponRank] : 0,
        mutagen: field === "mutagenist",
    };
    const aa = 4 + int + (feats.has("advanced-efficient-alchemy") ? (level >= 16 ? 6 : 4) : feats.has("efficient-alchemy-alchemist") ? 2 : 0);

    const actions = [...bombs(c, cfg)];
    if (level >= 9 && !feats.has("quick-bomber")) actions.push(doubleBrewVolley(actions[0]));
    if (feats.has("mega-bomb") && level >= 20) actions.push(megaBomb(c, cfg));
    if (field === "chirurgeon") {
        actions.push(healingVial(cfg));
        if (level >= 17) actions.push(healingVial(cfg, { hand: true }));
    }
    if (field === "chirurgeon" || field === "mutagenist" || feats.has("healing-bomb")) actions.push(elixirAction(cfg, { source: "vial" }), elixirAction(cfg, { source: "aa" }));
    if (cfg.mutagen) actions.push(...mutagenActions(c, cfg));
    // improvise-admixture.json: once a day, a Crafting check against the level's DC; 3 / 2 / 1 / 0 vials.
    const crafting = skillModifier(int, primarySkill(level), level);
    if (feats.has("improvise-admixture") && level >= 2) {
        actions.push({
            id: "improvise-admixture", name: "Improvise Admixture", kind: "custom", cost: 1, frequency: { per: "day", max: 1 }, traits: ["manipulate"],
            candidates: (fight, actor) => ((actor.slots.vial ?? 0) <= 1 ? [{ targets: [actor] }] : []),
            score: (fight, actor) => 0.6 * threatPerAction(fight, actor),
            run: (fight, actor) => {
                const dc = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40][level];
                const roll = fight.rng.die(20);
                const total = roll + crafting;
                const degree = roll === 20 ? (total >= dc - 10 ? 3 : 2) : roll === 1 ? (total >= dc + 10 ? 2 : 0) : total >= dc + 10 ? 3 : total >= dc ? 2 : total <= dc - 10 ? 0 : 1;
                actor.slots.vial = Math.min(cfg.maxVials, (actor.slots.vial ?? 0) + [0, 1, 2, 3][degree]);
            },
        });
    }
    // fermenting-liquors.json: once a day, an adjacent ally regains twice the level in Hit Points.
    if (feats.has("fermenting-liquors") && level >= 4) {
        actions.push({
            id: "fermenting-liquors", name: "Fermenting Liquors", kind: "custom", cost: 1, frequency: { per: "day", max: 1 }, traits: ["manipulate"],
            candidates: (fight, actor) => alliesOf(fight, actor).filter((t) => !t.dead && distance(actor, t) <= 5 && t.hp < t.maxHp * 0.6).map((t) => ({ targets: [t] })),
            score: (fight, actor, cand) => healScore(cand.targets[0], 2 * level),
            run: (fight, actor, choice) => heal(fight, actor, choice.targets[0], 2 * level, "fermenting-liquors"),
        });
    }

    const medic = field === "chirurgeon" ? treatWounds(crafting, primarySkill(level)) : null;
    const fieldFeatures = FIELD_FEATURES[field].filter((s, i) => level >= FIELD_LEVELS[i]);
    const coverage = coverageOf(meta, [...classFeatureSlugs(CLS, level), ...fieldFeatures, ...feats]);
    return {
        id: seat, name: `Alchemist (${field})`, side: "party", level,
        ...(field === "mutagenist" ? {} : { formation: "back", backDistance: field === "chirurgeon" ? 5 : 15 }),
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        skills: { crafting, medicine: field === "chirurgeon" ? crafting : skillModifier(c.attr.wis, 0, level), athletics: skillModifier(c.attr.str, 1, level) },
        ...(medic ? { medicine: medic } : {}),
        saveAdjustments: saveAdjustmentsAt(CLS, level),
        resources: { slots: { vial: cfg.maxVials, aa } },
        actions,
        plugins: [alchemistPlugin(cfg)],
        policy: alchemistPolicy(cfg),
        coverage,
        notes: { field, armor: armor.name, vials: cfg.maxVials, advancedAlchemy: aa, feats: [...feats] },
    };
}

/**
 * The policy: a mutagenist's claws only while the mutagen runs; an in-hand vial only on the turn it was made; one
 * additive a round; a bomb's splash and additive added to its worth.
 */
function alchemistPolicy(cfg) {
    const additive = additiveOf(cfg);
    return {
        score(cand, ctx) {
            const { fight, actor, state, helpers } = ctx;
            const a = cand.action;
            if (a.mutagen && !mutagenUp(actor)) return 0;
            if (a.hand && stateOf(actor).handRound !== fight.round) return 0;
            if (!a.bomb) return undefined;
            const t = cand.targets[0];
            if (!t) return undefined;
            if (a.additive && stateOf(actor).additiveRound === fight.round && additive) return 0;
            const { p } = strikeOutlook(fight, actor, a, t, { attacksMade: state.attacksMade });
            const s = splashOf(cfg, a);
            const hit = p[2] + p[3];
            let worth = ctx.base + (p[1] + hit) * Math.min(t.hp, s.amount) + hit * s.amount * splashTargets(fight, actor, t, s).length;
            if (a.additive && additive === "debilitating") worth += hit * 0.5 * helpers.effectValue(fight, actor, t, debilitation(cfg, t));
            if (a.additive && additive === "sticky") worth += hit * Math.min(t.hp, a.splash * 2);
            if (a.additive && additive === "sour") worth += hit * 0.5 * helpers.effectValue(fight, actor, t, { type: "condition", slug: "sickened", value: 1 });
            return worth;
        },
    };
}

