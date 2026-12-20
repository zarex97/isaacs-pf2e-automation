/**
 * Druid (Player Core): a prepared primal caster, blaster and back-up healer, in hide armour with a shield. Every
 * remaster order is a Subclass: animal, cultivation, leaf, spore, storm (the Default) and untamed. Flame, stone and
 * wave are legacy-only (Secrets of Magic; `remaster: false` in the packs) and are left out.
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`):
 *   - class-features/druid-spellcasting.json — the full-caster table; druidic-order.json and the six `*-order.json`,
 *     each an order spell (a focus spell, pool of 1) and a 1st-level feat; shield-block.json; primal-hierophant.json
 *     (10th rank at 19);
 *   - classes/druid.json via sim/data/paizo-classes.json — medium armour trained (expert 13), spellcasting expert 7 /
 *     master 15 / legendary 19, Wild Willpower 11;
 *   - spells/focus/*.json for every order spell; feats/class/druid/** for every feat played below;
 *   - the battle forms Untamed Form takes, from each spell's text (spells/rank-2/animal-form.json, rank-4/dinosaur-form,
 *     rank-5/elemental-form and plant-form, rank-6/dragon-form, rank-8/monstrosity-form) and its strikes from
 *     spell-effects/spell-effect-*-form*.json;
 *   - the animal companion: the packs carry no companion chassis (they live in the pf2e-animal-companions module), but
 *     the iconic druid's companion does — iconics/lini/droogami-level-{1,3,5}.json, a cat: Str +2, Dex +3, Con +1,
 *     Wis +2, 4 ancestry Hit Points, jaws 1d6 (finesse), claw 1d4 (agile, finesse), Speed 35, 1d4 precision against an
 *     off-guard target — and its Mature Animal Companion feat: +1 Str, Dex, Con and Wis, two damage dice (a striking
 *     rune), expert Perception and saves, one size larger. Its class item: trained unarmed and unarmored; a specialized
 *     companion +1 Dex. Nimble (Incredible Companion, 8th) is Player Core's, not in the packs: +2 Dex, +1 Str, Con, Wis,
 *     three damage dice, expert unarmored defense and unarmed attacks.
 *
 * Orders, as modelled:
 *   storm       Tempest Surge; Wind Caller (8th) adds a point; Storm Retribution, Thunderclap Spell, Invoke Disaster.
 *   untamed     Untamed Form (two focus spells: two points) into the best battle form its feats open; Form Control,
 *               Toppling and Towering Transformation, Rip and Tear, the shape feats; true shapeshifter's kaiju.
 *   animal      a cat companion, Commanded for 1 action (two of its own); mature at 4th, nimble at 8th; Heal Animal.
 *   leaf        Cornucopia, eaten in each rest; Floral Restoration, Grown of Oak, Impaling Briars.
 *   cultivation Cornucopia; Hedge Prison.
 *   spore       Mushroom Patch (a lasting area of dazzle); Fungal Exhalation.
 * Order Explorer (2nd) gives a storm druid Untamed Form (a second focus spell) and every other order Storm Born, which
 * opens storm feats; Order Magic (4th) then gives the explored order's spell (Untamed Shift, or Tempest Surge).
 *
 * Sustained spells are Sustained for real (engine/sustain.mjs): Impaling Briars and Storm Lord last while the druid
 * spends the action (and a Sustain re-runs the briars' Ensnare), Raise Menhir's monument the same, and Effortless
 * Concentration Sustains the best running spell free as each turn begins.
 *
 * Approximations: the companion's Support benefit (the druid never Strikes) is not played; Hedge Prison's hedge is read
 * as the actions its prisoner spends breaking out (stunned 1 / 2 / 3), spent at its next turn — before the first Sustain
 * falls due, so Sustaining the hedge adds nothing here; Mushroom Patch's area holds where it was cast on the
 * one-dimensional line; a Sustain of Storm Lord chooses no weather (none reaches a fight here).
 *
 * Default lines come from the guides, majority pick; the dissent is noted beside each Slot below.
 *   Gortle's Guide to Druids PF2 Remastered (Player Core 2, Howl of the Wild, Wardens of Wildwood):
 *     https://docs.google.com/document/d/e/2PACX-1vQ4ff6i5gmzw5qsoixCabPgQ8Q_TX0E9VyPqfIw6C2CD9q02Rd2ei1qELx308PjNMCGV2V_o-vUNijs/pub
 *   RPGBOT Druid Handbook (Oct 2023, pre-remaster, dissent only): https://rpgbot.net/p2/characters/classes/druid/
 *   Archives of Nethys, Druidic Orders: https://2e.aonprd.com/DruidicOrders.aspx
 *   r/Pathfinder2e: "10 Spells per Rank – Primal" (Apr 2024) https://www.reddit.com/r/Pathfinder2e/comments/1byjran/,
 *     druid guide (Jan 2026) https://www.reddit.com/r/Pathfinder2e/comments/1qdjoi2/, strongest druid (Aug 2026)
 *     https://www.reddit.com/r/Pathfinder2e/comments/1w2cibg/, untamed routes (May 2026)
 *     https://www.reddit.com/r/Pathfinder2e/comments/1tj6t4i/, best companions (Jul 2024)
 *     https://www.reddit.com/r/Pathfinder2e/comments/1dv8gj4/, legacy orders (Jul 2026) https://www.reddit.com/r/Pathfinder2e/comments/1ukzgid/
 */
import { addCondition, addEffect } from "../rules/conditions.mjs";
import { summonPlugin, summonSpell, sustainSummon } from "./summons.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../rules/degree.mjs";
import { checkAction, heal, saveAction } from "../engine/actions.mjs";
import { empowered, extraGate, extraPlugins, formActions, howl, terrainShapes, terrainWorth } from "./druid/extras.mjs";
import { commandAction, companionOf } from "../engine/companions.mjs";
import { strikeEV } from "../engine/ev.mjs";
import { alliesOf, distance, foesOf, isSpellAction, isUp, withinReach } from "../engine/state.mjs";
import { pressureOn, threatPerAction } from "../policy/greedy.mjs";
import { paizoItem } from "../catalogue.mjs";
import { cantripRank, chassisFor, fullCasterSlots, highestRank, primarySkill, saveAdjustmentsAt, shieldHardness, skillModifier } from "./paizo.mjs";
import { EFFORTLESS, ONE_MINUTE, castSpell, casterPlugin, casterPolicy, cond, coverageOf, fill, lineFor, markAll, preparedSlots, rounds, stupefied, withShapes } from "./wizard.mjs";

/**
 * The primal list by rank and role, the guides' consensus the extractor can read (heal a staple at every rank;
 * thunderstrike, slow, haste, lightning bolt, howling blizzard, chain lightning; Gortle keeps fireball where Reddit's
 * top ten drops it).
 */
const PRIMAL = {
    1: { heal: ["heal"], blast: ["thunderstrike", "breathe-fire"], control: ["fear"] },
    2: { heal: ["heal"], blast: ["sudden-blight", "thunderstrike"], control: ["fear"] },
    3: { heal: ["heal"], blast: ["lightning-bolt", "fireball"], control: ["slow"], buff: ["haste"] },
    4: { heal: ["heal"], blast: ["hydraulic-torrent", "lightning-bolt"], control: ["slow"], buff: ["haste"] },
    5: { heal: ["heal"], blast: ["howling-blizzard", "lightning-bolt"], control: ["slow"], buff: ["haste"] },
    6: { heal: ["heal"], blast: ["chain-lightning", "howling-blizzard"], control: ["slow"], buff: ["haste"] },
    7: { heal: ["heal"], blast: ["sunburst", "chain-lightning"], control: ["slow"], buff: ["haste"] },
    8: { heal: ["heal"], blast: ["arctic-rift", "desiccate"], control: ["slow"], buff: ["haste"] },
    9: { heal: ["heal"], blast: ["falling-stars", "chain-lightning"], control: ["slow"], buff: ["haste"] },
    10: { blast: ["cataclysm"] },
};

/** Cantrips: electric arc (the most popular), needle darts and frostbite (tangle vine's Speed penalty is not modelled). */
const CANTRIPS = ["electric-arc", "needle-darts", "frostbite"];

/** Each order: its feature, granted feat, order spell (null where it is played by hand) and roles in order of preference. */
const ORDERS = {
    animal: { feature: "animal-order", feat: "animal-companion", prefer: ["blast", "heal"] },
    cultivation: { feature: "cultivation-order", feat: "leshy-familiar", prefer: ["heal", "blast"] },
    leaf: { feature: "leaf-order", feat: "leshy-familiar", prefer: ["heal", "blast"] },
    spore: { feature: "spore-order", feat: "leshy-familiar", prefer: ["blast", "heal"] },
    storm: { feature: "storm-order", feat: "storm-born", prefer: ["blast", "heal"] },
    untamed: { feature: "untamed-order", feat: "untamed-form", prefer: ["blast", "control"] },
};

/**
 * The Default line per order (Gortle's remastered stars, Reddit; RPGBOT is pre-remaster). Dissent:
 *   1  widen spell (RPGBOT's "essential" for blasters) — reach spell (Gortle rates the two alike).
 *   2  order explorer (★★★★★): storm into untamed for the second point; the rest into storm.
 *   4  storm/leaf/cultivation/spore: order magic — snowdrift spell; untamed: form control — rip and tear, brutal crush;
 *      animal: mature animal companion.
 *   6  storm: storm retribution (★★; one Reddit build); untamed: toppling transformation — insect shape; leaf: grown of
 *      oak; cultivation: hedge prison; spore: fungal exhalation; animal: instinctive support (no guide rates it).
 *   8  wind caller (storm, and the explorers) — untamed: ferocious shape; leaf: floral restoration; animal: incredible
 *      companion.
 *  10  overwhelming energy — untamed: soaring shape (for Dragon Shape; plant shape is the dissent); animal: side by side
 *      (primal howl ties).
 *  12  primal focus (Reddit: near-useless with long rests) — untamed: dragon shape (★★★★★).
 *  14  sow spell — untamed: towering transformation; animal: specialized companion.
 *  16  effortless concentration — untamed: monstrosity shape; leaf: impaling briars.
 *  18  primal aegis — untamed: perfect form control; storm: invoke disaster is the dissent.
 *  20  hierophant's power — untamed: true shapeshifter.
 */
// Re-picked from the Swaps for Band v4 (#207): the cultivation order's 6 Reach Spell, over Hedge Prison.
const CASTER = { 1: "widen-spell", 2: "order-explorer", 4: "order-magic", 6: "storm-retribution", 8: "wind-caller", 10: "overwhelming-energy", 12: "primal-focus", 14: "sow-spell", 16: "effortless-concentration", 18: "primal-aegis", 20: "hierophants-power" };
const LINES = {
    storm: { ...CASTER },
    leaf: { ...CASTER, 6: "grown-of-oak", 8: "floral-restoration", 16: "impaling-briars" },
    cultivation: { ...CASTER, 6: "reach-spell" },
    spore: { ...CASTER, 6: "fungal-exhalation" },
    animal: { ...CASTER, 4: "mature-animal-companion-druid", 6: "instinctive-support", 8: "incredible-companion-druid", 10: "side-by-side-druid", 14: "specialized-companion-druid" },
    untamed: { 1: "widen-spell", 2: "order-explorer", 4: "form-control", 6: "toppling-transformation", 8: "ferocious-shape", 10: "soaring-shape", 12: "dragon-shape", 14: "towering-transformation", 16: "monstrosity-shape", 18: "perfect-form-control", 20: "true-shapeshifter" },
};

const PLAYED = [
    "call-of-the-wild", "elemental-summons",
    "overwhelming-energy",
    "druid-spellcasting", "druidic-order", "shield-block", "primal-hierophant", "expert-spellcaster", "master-spellcaster",
    "legendary-spellcaster", "fortitude-expertise", "reflex-expertise", "perception-expertise", "medium-armor-expertise",
    ...Object.values(ORDERS).map((o) => o.feature),
    "animal-companion", "untamed-form", "widen-spell", "reach-spell", "order-explorer", "order-magic",
    "form-control", "rip-and-tear", "brutal-crush", "mature-animal-companion-druid", "current-spell", "fungal-exhalation",
    "hedge-prison", "instinctive-support", "misty-transformation", "steady-spellcasting", "storm-retribution",
    "toppling-transformation", "deimatic-display", "ferocious-shape", "floral-restoration", "incredible-companion-druid",
    "raise-menhir", "soaring-shape", "wind-caller", "elemental-shape", "healing-transformation", "plant-shape",
    "thunderclap-spell", "dragon-shape", "explosive-metamorphosis", "primal-focus", "grown-of-oak",
    "specialized-companion-druid", "towering-transformation", "impaling-briars", "monstrosity-shape", "invoke-disaster",
    "primal-aegis", "hierophants-power", "ley-line-conduit", "true-shapeshifter", "insect-shape", "effortless-concentration",
    "poison-resistance", "creature-comforts", "snowdrift-spell", "primal-howl", "primal-summons", "garland-spell", "defensive-dismissal", "sow-spell", "timeless-nature",
    "bizarre-transformation", "cleansing-transformation", "reactive-transformation", "too-much-to-swallow",
];
/** A feat only with another. */
const NEEDS = {
    "primal-howl": (f) => f.has("incredible-companion-druid"),
    "primal-summons": (f) => f.has("call-of-the-wild"),
    "cleansing-transformation": (f) => f.has("healing-transformation"),
    "reactive-transformation": (f) => ["dragon-shape", "elemental-shape", "plant-shape"].some((s) => f.has(s)),
};

const INERT = (reason, slugs) => markAll("inert", reason, slugs);
const UNMODELLED = (reason, slugs) => markAll("unmodelled", reason, slugs);

export const meta = {
    id: "druid",
    catalogue: { class: "druid" }, name: "Druid",
    subclasses: Object.keys(ORDERS), defaultSubclass: "cultivation",
    slots: {
        1: ["widen-spell", "reach-spell"],
        2: ["order-explorer", "call-of-the-wild", "poison-resistance"],
        4: ["order-magic", "creature-comforts", "snowdrift-spell", "elemental-summons", "form-control", "mature-animal-companion-druid", "rip-and-tear", "brutal-crush"],
        6: ["storm-retribution", "toppling-transformation", "grown-of-oak", "hedge-prison", "fungal-exhalation", "instinctive-support", "current-spell", "misty-transformation", "steady-spellcasting", "insect-shape"],
        8: ["wind-caller", "ferocious-shape", "floral-restoration", "incredible-companion-druid", "soaring-shape", "deimatic-display", "raise-menhir"],
        10: ["overwhelming-energy", "soaring-shape", "side-by-side-druid", "plant-shape", "elemental-shape", "healing-transformation", "thunderclap-spell", "primal-howl"],
        12: ["primal-focus", "dragon-shape", "explosive-metamorphosis", "defensive-dismissal", "garland-spell", "primal-summons"],
        14: ["sow-spell", "towering-transformation", "specialized-companion-druid", "bizarre-transformation", "cleansing-transformation", "reactive-transformation", "timeless-nature"],
        16: ["effortless-concentration", "monstrosity-shape", "impaling-briars", "too-much-to-swallow"],
        18: ["primal-aegis", "perfect-form-control", "invoke-disaster"],
        20: ["hierophants-power", "true-shapeshifter", "ley-line-conduit"],
    },
    handles: PLAYED,
    partial: {
        "insect-shape": "the beetle, the hardest hitter of the shapes; Untamed Form takes its best form, and the bear beats it at every rank",
        "sow-spell": "a damaging spell with no duration; it answers the first foe that comes within 10 feet of the seed",
        "garland-spell": "with Life-Draining Roots and Bramble Bush prepared for it; the thorns hurt a foe that ends its turn in them, not one that only passes",
        "snowdrift-spell": "the snow is not cleared or melted",
        "primal-summons": "fire alone; it is on the creature from the first Sustain",
        "primal-howl": "once a fight",
        "bizarre-transformation": "acid, cold, electricity or fire, the foes' weakest",
        "cleansing-transformation": "the counteract check is not rolled",
        "reactive-transformation": "the shape taken is the form the druid always takes, with 10 resistance for a dragon's and 5 for the others",
        "defensive-dismissal": "used under half Hit Points",
    },
    marks: {
        ...INERT("flying forms: the grid has no height (Dragon Shape needs the feat)", ["soaring-shape"]),
        ...INERT("a language, an anathema or an empathy: nothing in a fight", ["anathema-druid", "wildsong", "voice-of-nature", "animal-empathy", "plant-empathy"]),
        ...INERT("a familiar's abilities never act in the benchmark's fights", ["leshy-familiar", "enhanced-familiar", "leshy-familiar-secrets"]),
        ...INERT("exploration, downtime or terrain the benchmark has none of", ["forest-passage", "eerie-traces", "eerie-environs", "cant-you-see", "forgotten-presence", "fey-caller", "wandering-oasis", "verdant-metamorphosis", "anthropomorphic-shape", "verdant-weapon", "pristine-weapon", "eerie-proclamation"]),
        ...INERT("its effect hides a spell, which no benchmark creature notices", ["cryptic-spell"]),
        ...INERT("flight, which the grid has no height for", ["uplifting-winds"]),
        ...INERT("the druid stands at the back, so it is never adjacent to its companion's foe", ["side-by-side-druid"]),
        ...INERT("a day of three fights fits inside Form Control's hour already", ["perfect-form-control"]),
        ...INERT("a weapon proficiency or specialization for a caster who never Strikes outside a battle form", ["weapon-expertise", "druid-weapon-expertise", "weapon-specialization"]),
        ...INERT("weather penalties and concealment the benchmark has none of", ["storm-born"]),
        ...UNMODELLED("legacy order (Secrets of Magic), not remastered", ["flame-order", "stone-order", "wave-order"]),
        ...UNMODELLED("an elemental medicine stance (Tian Xia) outside the class's own line", ["intensified-element-stance"]),
    },
};

/** Which order Order Explorer opens: a storm druid explores the untamed (a second focus spell), the rest the storm. */
const exploredFor = (order) => (order === "storm" ? "untamed" : "storm");

/** The feats a Build holds at `level`: its order's feat, the Default line with any picks at their Slots. */
function featsFor(level, order, picks) {
    const feats = new Set([ORDERS[order].feat]);
    for (const [slot, def] of Object.entries(LINES[order])) {
        if (Number(slot) > level) continue;
        const pick = picks[slot] ?? def;
        if (pick && pick !== "none" && (!NEEDS[pick] || NEEDS[pick](feats))) feats.add(pick);
    }
    if (feats.has("order-explorer")) feats.add(ORDERS[exploredFor(order)].feat);
    return feats;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Untamed: battle forms                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/**
 * Every battle form Untamed Form can take at a spell rank, given the feats that open it: AC (its number plus the
 * level), temporary HP, the form's attack modifier, Athletics, reach, size, and its Strikes (dice before heightening,
 * the damage bonus added). From each spell's text; strikes from the spell effects.
 */
function formsAt(level, rank, feats) {
    const out = [];
    const strike = (id, n, die, type, bonus, extra = {}) => ({ id, die: `${n}${die}`, bonus, type, ...extra });
    if (rank >= 2) {
        // Animal form, bear: jaws 2d8, claw 1d8 agile. Heightened 3rd/4th/5th.
        const t = { 2: [16, 5, 9, 1, 1, 5, 9, "medium"], 3: [17, 10, 14, 5, 1, 5, 14, "medium"], 4: [18, 15, 16, 9, 1, 10, 16, "large"], 5: [18, 20, 18, 7, 2, 15, 20, "huge"] }[Math.min(5, rank)];
        out.push({ name: "bear", ac: t[0], temp: t[1], attack: t[2], reach: t[5], athletics: t[6], size: t[7],
            strikes: [strike("jaws", 2 * t[4], "d8", "piercing", t[3]), strike("claw", t[4], "d8", "slashing", t[3], { traits: ["agile"] })] });
    }
    if (rank >= 3 && feats.has("insect-shape")) {
        // Insect form, beetle (mandibles 2d10). Heightened 4th and 5th (double dice).
        const t = rank >= 5 ? [18, 20, 18, 2, 2, 15, 20, "huge"] : rank >= 4 ? [18, 15, 16, 6, 1, 10, 16, "large"] : [18, 10, 13, 2, 1, 5, 13, "medium"];
        out.push({ name: "beetle", ac: t[0], temp: t[1], attack: t[2], reach: t[5], athletics: t[6], size: t[7], strikes: [strike("mandibles", 2 * t[4], "d10", "bludgeoning", t[3])] });
    }
    if (rank >= 4 && feats.has("ferocious-shape")) {
        // Dinosaur form, triceratops (horn 2d8 + 1d6 bleed on a crit, foot 2d6). Heightened 5th (Huge, double dice) and 7th.
        const t = rank >= 7 ? [21, 25, 25, 15, 2, 20, 25, "gargantuan"] : rank >= 5 ? [18, 20, 18, 6, 2, 15, 21, "huge"] : [18, 15, 16, 9, 1, 5, 18, "large"];
        out.push({ name: "triceratops", ac: t[0], temp: t[1], attack: t[2], reach: t[5], athletics: t[6] + 1, size: t[7],
            strikes: [strike("horn", 2 * t[4], "d8", "piercing", t[3], { onCrit: [{ type: "persistent", formula: "1d6", damageType: "bleed" }] }), strike("foot", 2 * t[4], "d6", "bludgeoning", t[3])] });
    }
    if (rank >= 5 && feats.has("elemental-shape")) {
        // Elemental form, earth: boulder 2d10. Heightened 6th (Large) and 7th (Huge, double dice).
        const t = rank >= 7 ? [22, 20, 25, 11, 2, 15, 25, "huge"] : rank >= 6 ? [22, 15, 23, 13, 1, 10, 23, "large"] : [19, 10, 18, 9, 1, 5, 20, "medium"];
        out.push({ name: "earth elemental", ac: t[0], temp: t[1], attack: t[2], reach: t[5], athletics: t[6], size: t[7], resist: 5,
            strikes: [strike("boulder", 2 * t[4], "d10", "bludgeoning", t[3])] });
    }
    if (rank >= 5 && feats.has("plant-shape")) {
        // Plant form, arboreal: branch 2d10 (reach 15), foot 2d8. Heightened 6th (Huge, reach +5).
        const t = rank >= 6 ? [22, 24, 21, 16, 20, 22, "huge"] : [19, 12, 17, 11, 15, 19, "large"];
        out.push({ name: "arboreal", ac: t[0], temp: t[1], attack: t[2], reach: t[4], athletics: t[5], size: t[6],
            strikes: [strike("branch", 2, "d10", "bludgeoning", t[3]), strike("foot", 2, "d8", "bludgeoning", t[3])] });
    }
    if (rank >= 6 && feats.has("dragon-shape")) {
        // Dragon form: jaws 2d12 + 2d6 of the breath's type, claw 3d10 agile, tail 3d10 (reach 10); Dragon Breath 10d6
        // (+4d6 at 8th), a 30-ft cone, once every 1d4 rounds. Heightened 8th (Huge).
        const t = rank >= 8 ? [21, 15, 28, 12, 10, 28, "huge"] : [18, 10, 22, 6, 5, 23, "large"];
        out.push({ name: "dragon", ac: t[0], temp: t[1], attack: t[2], reach: t[4], athletics: t[5], size: t[6], breath: rank >= 8 ? "14d6" : "10d6",
            strikes: [strike("jaws", 2, "d12", "piercing", t[3], { extra: [{ formula: "2d6", type: "fire" }] }), strike("claw", 3, "d10", "slashing", t[3], { traits: ["agile"] })] });
    }
    if (rank >= 8 && feats.has("monstrosity-shape")) {
        // Monstrosity form, cave worm: jaws 2d12+20, stinger 2d8+15 agile + 2d6 persistent poison (reach 10).
        // Heightened 9th: one more damage die.
        const n = rank >= 9 ? 3 : 2;
        out.push({ name: "cave worm", ac: rank >= 9 ? 22 : 20, temp: rank >= 9 ? 25 : 20, attack: rank >= 9 ? 31 : 28, reach: 10, athletics: rank >= 9 ? 33 : 30, size: "huge",
            strikes: [strike("jaws", n, "d12", "piercing", 20), strike("stinger", n, "d8", "piercing", 15, { traits: ["agile"], onHit: [{ type: "persistent", formula: "2d6", damageType: "poison" }] })] });
    }
    return out.map((f) => ({ ...f, ac: f.ac + level }));
}

/** A form's worth for choosing among them: its first Strike's average damage (extra dice too), plus its attack modifier weighed in. */
const formWorth = (f) => averageOf(`${f.strikes[0].die}+${f.strikes[0].bonus}`) + (f.strikes[0].extra ?? []).reduce((s, e) => s + averageOf(e.formula), 0) + 1.5 * f.attack;

function bestForm(level, rank, feats) {
    const forms = formsAt(level, rank, feats);
    return forms.length ? forms.reduce((a, b) => (formWorth(b) > formWorth(a) ? b : a)) : null;
}

/** spell-effects/spell-effect-monstrosity-form-kaiju.json (True Shapeshifter's nature incarnate): claw 3d8+20 agile, jaws 3d12+20, reach 20, +31. */
const KAIJU = (level) => ({ name: "kaiju", ac: 22 + level, temp: 25, attack: 31, reach: 20, athletics: 33, size: "gargantuan", resistPhysical: 5,
    strikes: [{ id: "jaws", die: "3d12", bonus: 20, type: "piercing" }, { id: "claw", die: "3d8", bonus: 20, type: "slashing", traits: ["agile"] }] });

const LARGE = new Set(["large", "huge", "gargantuan"]);

/**
 * Untamed Form as actions and a plugin: the transformation (2 actions, a Focus Point), the form's Strikes, Rip and Tear
 * and Brutal Crush, Dragon Breath, and the transformation feats (Toppling, Towering, Misty, Explosive Metamorphosis,
 * Healing Transformation, Form Control, True Shapeshifter).
 */
export function untamed(level, c, feats) {
    const rank = cantripRank(level);
    const form = bestForm(level, rank, feats);
    if (!form) return { actions: [], gate: null, plugins: [] };
    const kaiju = feats.has("true-shapeshifter") ? KAIJU(level) : null;
    const forms = [form, ...(kaiju ? [kaiju] : [])];
    const strikesOf = (f) => f.strikes.map((s) => ({
        id: `${f.name}-${s.id}`, name: `${f.name} ${s.id}`, kind: "strike", cost: 1, formOnly: f.name,
        attack: f.attack, damage: `${s.die}+${s.bonus}`, type: s.type, traits: ["unarmed", ...(s.traits ?? [])], reach: f.reach,
        ...(s.extra ? { extra: s.extra } : {}), ...(s.onCrit ? { onCrit: s.onCrit } : {}), ...(s.onHit ? { onHit: s.onHit } : {}),
    }));
    const strikes = forms.flatMap(strikesOf);
    const inForm = (actor) => actor.effects.find((e) => e.slug === "untamed-form");
    const formName = (actor) => inForm(actor)?.form ?? null;

    /** Take a form: its AC replaces the druid's own (armour and shield included), and its temporary Hit Points. */
    const take = (fight, actor, f, { temp = true } = {}) => {
        addEffect(actor, { slug: "untamed-form", form: f.name, modifiers: [{ domains: ["ac"], value: f.ac - c.ac, type: "untyped" }], expiry: { of: actor.id, phase: "start", turns: ONE_MINUTE } }, actor.id);
        if (temp) actor.temp = Math.max(actor.temp, f.temp);
        actor.memory.formResist = f.resistPhysical ?? 0;
        actor.memory.athletics = f.athletics;
    };
    /** The feats that answer a transformation (Toppling and Towering on growing, Misty Transformation). */
    const onTransform = (fight, actor, f) => {
        const foes = foesOf(fight, actor);
        if (LARGE.has(f.size) && feats.has("toppling-transformation") && !actor.reactionUsed) {
            // toppling-transformation.json: Trip an adjacent creature (Athletics, the form's modifier) as a reaction.
            const t = foes.find((x) => withinReach(actor, x, f.reach));
            if (t) {
                actor.reactionUsed = true;
                checkAction(fight, actor, { action: { id: "toppling-transformation", kind: "check", skill: "athletics", against: "reflex", traits: ["attack"], effects: { criticalSuccess: [cond("prone")], success: [cond("prone")] } }, targets: [t] });
            }
        }
        if (LARGE.has(f.size) && feats.has("towering-transformation") && !actor.reactionUsed) {
            // towering-transformation.json: each smaller enemy within 30 ft, Will against the spell DC; frightened 1 / 2.
            const caught = foes.filter((x) => distance(actor, x) <= 30);
            if (caught.length) {
                actor.reactionUsed = true;
                saveAction(fight, actor, { action: { id: "towering-transformation", kind: "save", dc: "spell", save: "will", area: { type: "emanation", size: 30 }, effects: { failure: [cond("frightened", 1)], criticalFailure: [cond("frightened", 2), { type: "push", feet: 10 }] } }, targets: caught });
            }
        }
        if (feats.has("misty-transformation") && !actor.reactionUsed && (actor.memory.mistyRound ?? -99) + ONE_MINUTE <= fight.round) {
            // misty-transformation.json: concealed until the start of the next turn, once a minute.
            actor.reactionUsed = true;
            actor.memory.mistyRound = fight.round;
            addEffect(actor, { slug: "misty-transformation", concealed: true, expiry: { of: actor.id, phase: "start", turns: 1 } }, actor.id);
        }
    };

    const transform = (f, { id = "untamed-form", cost = 2, resource = { focus: 1 }, frequency, extra = 0, after = null, name = null } = {}) => ({
        id, name: name ?? `Untamed Form (${f.name})`, kind: "custom", cost: cost + extra, rank, resource, ...(frequency ? { frequency } : {}),
        traits: ["concentrate", "druid", "focus", "manipulate", "polymorph"], becomes: f.name,
        candidates: (fight, actor) => (formName(actor) === f.name || !foesOf(fight, actor).length ? [] : [{ targets: [actor] }]),
        // Worth about three rounds of the form's two Strikes against the nearest foe, since the form lasts the fight.
        score: (fight, actor) => {
            const foes = foesOf(fight, actor);
            const t = foes.reduce((a, b) => (distance(actor, a) <= distance(actor, b) ? a : b));
            const [s1, s2] = strikesOf(f);
            const own = 3 * (strikeEV(fight, actor, s1, t, { attacksMade: 0 }) + (s2 ? strikeEV(fight, actor, s2, t, { attacksMade: 1 }) : 0));
            const current = inForm(actor) ? 0.7 * own : 0;
            return own - current + (after?.worth?.(fight, actor) ?? 0);
        },
        run: (fight, actor) => {
            take(fight, actor, f);
            onTransform(fight, actor, f);
            after?.run(fight, actor);
        },
    });
    const actions = [transform(form), ...strikes];
    // explosive-metamorphosis.json (12th): +1 action, a 5-ft emanation of (rank)d6 fire, basic Reflex.
    if (feats.has("explosive-metamorphosis")) {
        actions.push(transform(form, { id: "untamed-form", extra: 1, name: `Untamed Form (${form.name}) [Explosive]`, after: {
            worth: (fight, actor) => foesOf(fight, actor).filter((x) => withinReach(actor, x, form.reach)).length * 0.6 * averageOf(`${rank}d6`),
            run: (fight, actor) => {
                const caught = foesOf(fight, actor).filter((x) => withinReach(actor, x, Math.max(5, form.reach)));
                if (caught.length) saveAction(fight, actor, { action: { id: "explosive-metamorphosis", kind: "save", dc: "spell", save: "reflex", basic: true, damage: [{ formula: `${rank}d6`, type: "fire" }], area: { type: "emanation", size: 5 } }, targets: caught });
            },
        } }));
    }
    // healing-transformation.json (10th): +1 action, the polymorph also heals (rank)d6.
    if (feats.has("healing-transformation")) {
        actions.push(transform(form, { id: "untamed-form", extra: 1, name: `Untamed Form (${form.name}) [Healing]`, after: {
            worth: (fight, actor) => Math.min(actor.maxHp - actor.hp, averageOf(`${rank}d6`)),
            run: (fight, actor) => heal(fight, actor, actor, rollFormula(`${rank}d6`, fight.rng), "healing-transformation"),
        } }));
    }
    // true-shapeshifter.json (20th): nature incarnate's kaiju once a day, with no Focus Point.
    if (kaiju) actions.push(transform(kaiju, { id: "true-shapeshifter", resource: undefined, frequency: { per: "day", max: 1 }, name: "True Shapeshifter (kaiju)" }));
    // Dragon form's Dragon Breath: 2 actions, a 30-ft cone, basic Reflex against the spell DC, then 1d4 rounds to recharge.
    if (form.breath) {
        actions.push({
            ...castSpell("breathe-fire", c, { rank: 1 }), id: "dragon-breath", name: "Dragon Breath", cost: 2, formOnly: form.name, damage: [{ formula: form.breath, type: "fire" }],
            area: { type: "cone", size: 30 }, basic: true, spell: false, cantrip: false, breath: true,
        });
    }
    // rip-and-tear.json / brutal-crush.json (4th): after a form Strike of the right type, another at the same target —
    // 1d6 (2d6 from 12th) persistent bleed / stupefied 2 (3 on a crit) for 1 round.
    for (const s of strikes) {
        if (feats.has("rip-and-tear") && ["piercing", "slashing"].includes(s.type)) actions.push({ ...s, id: `rip-and-tear-${s.id}`, name: `Rip and Tear (${s.name})`, follows: ["piercing", "slashing"], onHit: [...(s.onHit ?? []), { type: "persistent", formula: level >= 12 ? "2d6" : "1d6", damageType: "bleed" }] });
        if (feats.has("brutal-crush") && s.type === "bludgeoning") actions.push({ ...s, id: `brutal-crush-${s.id}`, name: `Brutal Crush (${s.name})`, follows: ["bludgeoning"], onHit: [...(s.onHit ?? []), stupefied(2)] });
    }

    // In a battle form the druid Strikes only with the form's attacks and cannot cast spells or raise a shield.
    const gate = (cand, ctx) => {
        const { actor, fight } = ctx;
        const a = cand.action;
        if (a.formOnly) {
            if (formName(actor) !== a.formOnly) return 0;
            if (a.breath && (actor.memory.breathReady ?? 0) > fight.round) return 0;
            if (a.follows) {
                const last = actor.memory.lastFormStrike;
                if (!last || last.round !== fight.round || last.target !== cand.targets[0]?.id || !a.follows.includes(last.type)) return 0;
            }
            return undefined;
        }
        // Out of form, the battle form's reach must not draw the druid into melee while a cantrip can reach a foe.
        if (!inForm(actor)) return cand.approach && foesOf(fight, actor).some((f) => distance(actor, f) <= 30) ? 0 : undefined;
        if (a.becomes) return undefined;
        if (a.kind === "raise-shield" || a.resource?.slot || a.resource?.focus || a.spell || ["save", "heal"].includes(a.kind) || a.kind === "strike") return 0;
        return undefined;
    };
    const plugin = {
        id: "untamed-forms",
        on: {
            encounterStart: ({ fight, owner }) => {
                owner.memory.breathReady = 0;
                owner.memory.lastFormStrike = null;
                // form-control.json (4th): untamed form 2 ranks lower lasts an hour — cast before the day's first fight, it
                // holds through the rest (its temporary Hit Points only the first time). Taken only when the smaller form
                // keeps up (four-fifths of the full form's worth).
                if (!feats.has("form-control")) return;
                const small = bestForm(level, Math.max(1, rank - 2), feats);
                if (!small || formWorth(small) < 0.8 * formWorth(form)) return;
                if (!owner.memory.formControlled) {
                    if (owner.focus < 1) return;
                    owner.focus -= 1;
                    owner.memory.formControlled = true;
                    take(fight, owner, small);
                } else take(fight, owner, small, { temp: false });
            },
            strike: ({ fight, actor, target, action, owner }) => {
                if (actor !== owner) return;
                owner.memory.lastFormStrike = action.formOnly ? { round: fight.round, target: target.id, type: action.type } : null;
            },
            actionEnd: ({ fight, actor, action, owner }) => {
                if (actor === owner && action.breath) owner.memory.breathReady = fight.round + 1 + Math.ceil(fight.rng.next() * 4);
            },
            beforeDamage: ({ fight, target, hit, physical, owner }) => {
                if (target !== owner || !physical || !owner.memory.formResist || !inForm(owner)) return;
                const prevented = Math.min(hit.amount, owner.memory.formResist);
                hit.amount -= prevented;
                fight.telemetry.add(owner.seat, "mitigated", prevented, "untamed-form");
            },
        },
    };
    // The druid rolls Athletics only in a battle form (Toppling Transformation's Trip), so its spec carries the form's.
    return { actions, gate, plugins: [plugin], form };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Animal: a companion                                                                              */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The cat companion (iconics/lini/droogami-level-*.json; see the header) as a combatant on the druid's seat: Commanded
 * for 1 action it takes 2 of its own; mature, it takes 1 on the druid's turn uncommanded (the plugin).
 */
function catCompanion(level, feats) {
    const mature = feats.has("mature-animal-companion-druid");
    const nimble = feats.has("incredible-companion-druid");
    const specialized = feats.has("specialized-companion-druid");
    const str = 2 + (mature ? 1 : 0) + (nimble ? 1 : 0);
    const dex = 3 + (mature ? 1 : 0) + (nimble ? 2 : 0) + (specialized ? 1 : 0);
    const con = 1 + (mature ? 1 : 0) + (nimble ? 1 : 0);
    const wis = 2 + (mature ? 1 : 0) + (nimble ? 1 : 0);
    const prof = (rank) => level + 2 * rank;
    const attackRank = nimble || specialized ? 2 : 1;
    const saveRank = mature ? 2 : 1;
    const dice = nimble ? 3 : mature ? 2 : 1;
    const precision = [{ formula: "1d4", type: "piercing", when: "off-guard", precision: true }];
    return {
        id: "cat", name: "Cat companion", level, formation: "front",
        hp: 4 + level * (6 + con), ac: 10 + dex + prof(nimble ? 2 : 1), speed: 35,
        perception: wis + prof(saveRank),
        saves: { fortitude: con + prof(saveRank), reflex: dex + prof(saveRank), will: wis + prof(saveRank) },
        actions: [
            { id: "cat-jaws", name: "Cat jaws", kind: "strike", attack: dex + prof(attackRank), damage: `${dice}d6+${str}`, type: "piercing", traits: ["unarmed", "finesse"], reach: 5, extra: precision },
            { id: "cat-claw", name: "Cat claw", kind: "strike", attack: dex + prof(attackRank), damage: `${dice}d4+${str}`, type: "slashing", traits: ["unarmed", "agile", "finesse"], reach: 5, extra: precision },
        ],
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Order spells and the druid's plugin                                                              */
/* ------------------------------------------------------------------------------------------------ */

/** spells/focus/cornucopia.json: (rank) pieces of produce, each 1d6+4 Hit Points, eaten in the rest after a fight. */
function cornucopia(rank) {
    return {
        id: "cornucopia",
        on: {
            rest: ({ fight, party, owner }) => {
                if (owner.dead || owner.hp <= 0 || owner.focus < 1) return;
                const hurt = party.filter((p) => !p.dead && p.hp < p.maxHp);
                if (!hurt.length) return;
                owner.focus -= 1;
                for (let i = 0; i < rank; i++) {
                    const p = party.filter((x) => !x.dead && x.hp < x.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
                    if (!p) break;
                    heal(fight, owner, p, rollFormula("1d6+4", fight.rng), "cornucopia");
                }
            },
        },
    };
}

/**
 * A lasting area or bolt the druid holds (Mushroom Patch's spores each round; Impaling Briars' impale and Storm Lord's
 * bolt, a single action once a round while it lasts). `kind` names it in memory.
 */
function heldSpell({ id, name, cost, rank, traits, area, run, worth, bolt, sustain }) {
    const cast = {
        id, name, kind: "custom", cost, rank, traits, resource: { focus: 1 }, spell: true,
        candidates: (fight, actor) => (heldActive(fight, actor, id) || !foesOf(fight, actor).length ? [] : [{ targets: foesOf(fight, actor) }]),
        // A sustained one is valued as it is cast: now and, while it may be Sustained, about once more.
        score: (fight, actor, cand) => worth(fight, actor, cand.targets) * (sustain ? 2 : 3),
        run: (fight, actor, choice) => {
            if (!sustain) actor.memory[id] = fight.round + ONE_MINUTE;
            actor.memory[`${id}:at`] = { ...((choice.targets.find(isUp) ?? choice.targets[0])?.position ?? actor.position) };
            run(fight, actor, choice);
        },
        ...(sustain ? { sustain: { max: ONE_MINUTE, ...sustain } } : {}),
    };
    const follow = bolt ? {
        ...bolt, id: `${id}-bolt`, name: `${name}: ${bolt.name}`, cost: 1,
        held: id,
    } : null;
    return { cast, follow, area };
}

/** Whether a held spell is up: Sustained (engine/sustain.mjs), or within its fixed minute. */
function heldActive(fight, actor, id) {
    return actor.sustaining?.some((e) => e.id === id) || (actor.memory[id] ?? 0) > fight.round;
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "druid" } = {}) {
    const order = ORDERS[subclass];
    if (!order) throw new Error(`Unknown druidic order "${subclass}"; one of ${meta.subclasses.join(", ")}`);
    const feats = featsFor(level, subclass, picks);
    const has = (f) => feats.has(f);
    // Hide armour (equipment/hide-armor.json): +3 AC, Dex cap +2, Strength +2 or −5 ft Speed.
    const c = chassisFor("druid", {
        level, key: "wis",
        attributes: { wis: "key", con: "mid", dex: "mid", str: "low", int: "dump", cha: "dump" },
        armor: { category: "medium", item: 3, dexCap: 2 },
        weapon: { category: "simple" },
        spellAttribute: "wis",
    });
    const top = Math.min(9, highestRank(level));
    const cr = cantripRank(level);
    const slots = fullCasterSlots(level);
    if (slots[10] && has("hierophants-power")) slots[10] += 1;
    const plan = [];
    for (let r = 1; r <= top; r++) plan.push({ rank: r, spells: fill(lineFor(PRIMAL, order.prefer, r), slots[r]) });
    // Garland Spell asks for a plant spell: Life-Draining Roots in two of the highest slots, and Bramble Bush among the cantrips.
    if (has("garland-spell")) for (const i of [0, 1]) plan[top - 1].spells[plan[top - 1].spells.length - 1 - i] = "life-draining-roots";
    if (slots[10]) plan.push({ rank: 10, spells: fill(PRIMAL[10].blast, slots[10]) });

    const spells = [...[...CANTRIPS, ...(has("garland-spell") ? ["bramble-bush"] : [])].map((s) => castSpell(s, c, { rank: cr })), ...preparedSlots(c, plan)];
    const actions = [];
    const plugins = [];
    const gates = [];
    const focusSpells = new Set();
    const companions = [];
    let formAthletics = null;
    let shape = null;

    // The order spells (and those Order Magic and feats teach).
    const explored = has("order-explorer") ? exploredFor(subclass) : null;
    const knowsSurge = subclass === "storm" || (explored === "storm" && has("order-magic"));
    if (knowsSurge) {
        spells.push(castSpell("tempest-surge", c, { rank: cr, focus: true }));
        focusSpells.add("tempest-surge");
    }
    // Untamed Form explored by another order adds its Focus Point only: the guides take it for a second Tempest Surge,
    // and that druid's line casts, so it never transforms.
    if (has("untamed-form")) focusSpells.add("untamed-form");
    if (subclass === "untamed") {
        focusSpells.add("untamed-shift");
        const u = untamed(level, c, feats);
        shape = u;
        actions.push(...formActions(u, { feats }));
        formAthletics = u.form?.athletics ?? null;
        actions.push(...u.actions);
        if (u.gate) gates.push(u.gate);
        plugins.push(...u.plugins);
    }
    if (explored === "untamed" && has("order-magic")) focusSpells.add("untamed-shift");      // claws: not played at the back
    if (subclass === "leaf" || subclass === "cultivation") {
        focusSpells.add("cornucopia");
        plugins.push(cornucopia(cr));
    }
    if (has("wind-caller")) focusSpells.add("stormwind-flight");                            // flight: its point is what counts
    if (has("fungal-exhalation") && cr >= 3) {
        spells.push(castSpell("fungal-exhalation", c, { rank: cr, focus: true }));
        focusSpells.add("fungal-exhalation");
    }
    // spells/focus/hedge-prison.json (cultivation, 6th): Reflex; trapped in a hedge it must break (AC 5, Hardness 5, 20 HP,
    // more from 4th) — read as the actions spent breaking out: stunned 1 / 2 / 3. Sustained to a minute; the read is
    // spent before a Sustain falls due, so it is never worth one.
    if (has("hedge-prison") && cr >= 3) {
        spells.push({ id: "hedge-prison", name: "Hedge Prison", kind: "save", cost: 2, rank: cr, range: 30, dc: "spell", save: "reflex", spell: true,
            traits: ["concentrate", "druid", "focus", "manipulate"], area: { type: "single" }, resource: { focus: 1 }, sustain: { max: ONE_MINUTE },
            effects: { success: [cond("stunned", 1)], failure: [cond("stunned", 2)], criticalFailure: [cond("stunned", 3)] } });
        focusSpells.add("hedge-prison");
    }
    // spells/focus/mushroom-patch.json (spore): a burst (10 ft; 20 at 3rd, 30 at 6th, 40 at 9th) within 60 ft for a
    // minute; on casting and each round, Fortitude: dazzled 1 round, and slowed 1 on a critical failure.
    if (subclass === "spore") {
        const size = cr >= 9 ? 40 : cr >= 6 ? 30 : cr >= 3 ? 20 : 10;
        const spores = { id: "mushroom-patch", kind: "save", dc: "spell", save: "fortitude", basic: false, area: { type: "burst", size },
            effects: { success: [cond("dazzled", 1, 1)], failure: [cond("dazzled", 1, 1)], criticalFailure: [cond("dazzled", 1, 1), cond("slowed", 1, 1)] } };
        const held = heldSpell({ id: "mushroom-patch", name: "Mushroom Patch", cost: 2, rank: cr, traits: ["concentrate", "druid", "focus", "manipulate"],
            worth: (fight, actor, targets) => targets.filter((t) => distance(actor, t) <= 60 + size).slice(0, 5).reduce((s, t) => s + 0.6 * 0.2 * 3 * threatPerAction(fight, t), 0),
            run: (fight, actor, choice) => saveAction(fight, actor, { action: spores, targets: choice.targets.filter((t) => distance(t, actor.memory["mushroom-patch:at"]) <= size).slice(0, 6) }) });
        spells.push(held.cast);
        focusSpells.add("mushroom-patch");
        plugins.push({ id: "mushroom-patch", on: { turnStart: ({ fight, actor, owner }) => {
            if (actor !== owner || !((owner.memory["mushroom-patch"] ?? 0) > fight.round)) return;
            const caught = foesOf(fight, owner).filter((t) => distance(t, owner.memory["mushroom-patch:at"]) <= size).slice(0, 6);
            if (caught.length) saveAction(fight, owner, { action: spores, targets: caught });
        } } });
    }
    // spells/focus/impaling-briars.json (leaf, 16th): 3 actions, a 100-ft emanation, Sustained to a minute; ensnare on
    // casting and the first Sustain each turn (Reflex: −10 ft, immobilized 1 round on a critical failure), and while it
    // lasts, once a round a single action impales: spell attack, 10d6 piercing.
    // spells/focus/storm-lord.json (Invoke Disaster, 18th): 2 actions, Sustained to a minute; while it lasts, once a
    // round a single action calls a bolt, 10d6 electricity, basic Reflex.
    // A Sustain of either keeps next round's single action open: worth half of it (the action it will cost is its own).
    const helds = [];
    if (has("impaling-briars") && cr >= 8) {
        const ensnare = (fight, actor, targets) => saveAction(fight, actor, { action: { id: "impaling-briars", kind: "save", dc: "spell", save: "reflex", basic: false, area: { type: "emanation", size: 100 }, effects: { criticalFailure: [cond("immobilized", 1, 1)] } }, targets: targets.filter(isUp).slice(0, 6) });
        helds.push(heldSpell({ id: "impaling-briars", name: "Impaling Briars", cost: 3, rank: cr, traits: ["concentrate", "druid", "focus", "manipulate", "plant", "wood"],
            worth: (fight, actor, targets) => averageOf("10d6") * 0.6,
            run: (fight, actor, choice) => ensnare(fight, actor, choice.targets),
            sustain: { onSustain: (fight, actor) => ensnare(fight, actor, foesOf(fight, actor)), value: () => 0.5 * averageOf("10d6") * 0.6 },
            bolt: { name: "Impale", kind: "strike", attack: c.spellAttack, damage: "10d6", type: "piercing", range: 100, traits: ["concentrate", "manipulate", "ranged"], onCrit: [cond("immobilized", 1, 1)] } }));
        focusSpells.add("impaling-briars");
    }
    if (has("invoke-disaster") && cr >= 9) {
        helds.push(heldSpell({ id: "storm-lord", name: "Storm Lord", cost: 2, rank: cr, traits: ["air", "concentrate", "druid", "electricity", "focus", "manipulate"],
            worth: () => averageOf("10d6") * 0.6, run: () => {},
            sustain: { value: () => 0.5 * averageOf("10d6") * 0.6 },
            bolt: { name: "Lightning", kind: "save", dc: "spell", save: "reflex", basic: true, damage: [{ formula: "10d6", type: "electricity" }], area: { type: "single" }, range: 100, traits: ["concentrate", "manipulate"] } }));
        focusSpells.add("storm-lord");
    }
    for (const h of helds) {
        spells.push(h.cast);
        actions.push(h.follow);
    }
    // feats/class/druid/level-8/floral-restoration.json (leaf): once a day, 1 Focus Point and (4 + 1 per 2 levels past
    // 7th)d8 Hit Points.
    if (has("floral-restoration")) {
        const formula = `${4 + Math.max(0, Math.floor((level - 7) / 2))}d8`;
        actions.push({ id: "floral-restoration", name: "Floral Restoration", kind: "custom", cost: 1, frequency: { per: "day", max: 1 }, traits: ["healing", "vitality"],
            candidates: (fight, actor) => (actor.hp < actor.maxHp * 0.6 || actor.focus < actor.focusMax ? [{ targets: [actor] }] : []),
            score: (fight, actor) => 0.6 * Math.min(actor.maxHp - actor.hp, averageOf(formula)) + (actor.focus < actor.focusMax ? 0.5 * threatPerAction(fight, actor) : 0),
            run: (fight, actor) => {
                heal(fight, actor, actor, rollFormula(formula, fight.rng), "floral-restoration");
                actor.focus = Math.min(actor.focusMax, actor.focus + 1);
            } });
    }
    // feats/class/druid/level-8/deimatic-display.json: Intimidation (−2 against creatures not animal, fungus or plant) to
    // Demoralize each enemy within 30 ft; frightened 1 / 2; then immune for a minute.
    const intimidation = skillModifier(c.attr.cha, subclass === "untamed" || subclass === "spore" ? primarySkill(level) : 0, level) - 2;
    if (has("deimatic-display")) {
        actions.push({ id: "deimatic-display", name: "Deimatic Display", kind: "custom", cost: 1, traits: ["visual"],
            candidates: (fight, actor) => {
                const t = foesOf(fight, actor).filter((f) => distance(actor, f) <= 30 && !f.immuneTo.has(`deimatic:${actor.id}`));
                return t.length ? [{ targets: t }] : [];
            },
            score: (fight, actor, cand) => cand.targets.length * 0.35 * 0.05 * 4 * threatPerAction(fight, cand.targets[0]),
            run: (fight, actor, choice) => {
                for (const t of choice.targets) {
                    checkAction(fight, actor, { action: { id: "deimatic-display", kind: "check", skill: "intimidation", against: "will", effects: { criticalSuccess: [cond("frightened", 2)], success: [cond("frightened", 1)] } }, targets: [t] });
                    t.immuneTo.add(`deimatic:${actor.id}`);
                }
            } });
    }
    // feats/class/druid/level-8/raise-menhir.json: 2 actions, once an hour; +2 status to saves against magic within 15 ft
    // for a round, Sustained to a minute (not a spell: no free Sustain) — read as the front allies' saves.
    if (has("raise-menhir")) {
        actions.push({ id: "raise-menhir", name: "Raise Menhir", kind: "custom", cost: 2, frequency: { per: "encounter", max: 1 }, traits: [],
            candidates: (fight, actor) => (foesOf(fight, actor).some((f) => f.spec.actions.some((a) => isSpellAction(a) && a.area && a.area.type !== "single")) ? [{ targets: alliesOf(fight, actor).filter((a) => isUp(a)).sort((a, b) => b.position.y - a.position.y).slice(0, 3) }] : []),
            score: (fight, actor, cand) => cand.targets.length * 2 * (2 / 3),
            run: (fight, actor, choice) => {
                for (const t of choice.targets) addEffect(t, { slug: "raise-menhir", feature: "raise-menhir", modifiers: [{ domains: ["saving-throw"], value: 2, type: "status" }], expiry: { of: actor.id, phase: "start", turns: 1 + ONE_MINUTE } }, actor.id);
            },
            // A round more of +2 to their saves against the benchmark spellcaster's magic.
            sustain: { max: ONE_MINUTE, value: (fight, actor, entry) => entry.targets.filter(isUp).length * 2 / 3 } });
    }
    // feats/class/druid/level-20/ley-line-conduit.json: once a minute, +1 action, a spell of 5th rank or lower with no
    // duration is cast without spending its slot (the variant pays no slot and no copy).
    if (has("ley-line-conduit")) {
        for (const a of spells.filter((x) => x.resource?.slot && x.rank <= 5 && !x.lasting && x.kind !== "custom" && (x.cost ?? 1) <= 2)) {
            const { resource, frequency, ...rest } = a;
            actions.push({ ...rest, id: "ley-line-conduit", name: `${a.name ?? a.id} [Ley Line]`, cost: (a.cost ?? 1) + 1, frequency: { per: "encounter", max: 1 } });
        }
    }

    // Animal order: the cat, Commanded for 1 action; Heal Animal (spells/focus/heal-animal.json: 2 actions, (rank)d8 + 8 ×
    // rank to the companion); Instinctive Support.
    if (has("animal-companion")) {
        const cat = catCompanion(level, feats);
        if (has("primal-howl")) cat.actions.push(howl({ level, c }));
        companions.push(cat);
        actions.push(commandAction({ id: "command-an-animal", companion: "cat", feature: "Command an Animal" }));
        focusSpells.add("heal-animal");
        actions.push({ id: "heal-animal", name: "Heal Animal", kind: "custom", cost: 2, rank: cr, resource: { focus: 1 }, spell: true,
            traits: ["druid", "focus", "healing", "manipulate", "vitality"],
            candidates: (fight, actor) => {
                const pet = companionOf(fight, actor, "cat");
                return pet && !pet.dead && pet.hp < pet.maxHp * 0.6 ? [{ targets: [pet] }] : [];
            },
            score: (fight, actor, cand) => 0.6 * Math.min(cand.targets[0].maxHp - cand.targets[0].hp, averageOf(`${cr}d8+${8 * cr}`)) + (cand.targets[0].hp <= 0 ? 2 * threatPerAction(fight, cand.targets[0]) : 0),
            run: (fight, actor, choice) => {
                heal(fight, actor, choice.targets[0], rollFormula(`${cr}d8+${8 * cr}`, fight.rng), "heal-animal");
                // instinctive-support.json (6th): the companion then acts as if Commanded (its Support does nothing for a
                // druid who never Strikes, so one action of its own).
                if (feats.has("instinctive-support") && actor.memory.commandedRound !== fight.round) {
                    actor.memory.commandedRound = fight.round;
                    fight.subTurn(choice.targets[0], 1);
                }
            } });
        // mature-animal-companion-druid.json: uncommanded, it still takes 1 action on the druid's turn (Strike or Stride).
        plugins.push({ id: "animal-companion", on: {
            encounterStart: ({ owner }) => {
                owner.memory.commandedRound = null;
            },
            turnEnd: ({ fight, actor, owner }) => {
                if (actor !== owner || !feats.has("mature-animal-companion-druid") || owner.memory.commandedRound === fight.round || !isUp(owner)) return;
                const pet = companionOf(fight, owner, "cat");
                if (pet && isUp(pet)) fight.subTurn(pet, 1);
            },
        } });
    }

    // The druid's own reactions and auras.
    const wis = c.attr.wis;
    plugins.push({
        id: "druid-order",
        on: {
            // storm-retribution.json (6th): a melee critical hit from an adjacent opponent is answered with Tempest Surge and a
            // push of 5 ft (10 on a critical failure).
            strike: ({ fight, actor, target, degree, action, owner }) => {
                if (!has("storm-retribution") || !knowsSurge || target !== owner || degree !== CRITICAL_SUCCESS || owner.reactionUsed || owner.focus < 1 || !isUp(owner) || !isUp(actor) || distance(owner, actor) > 5) return;
                owner.reactionUsed = true;
                owner.focus -= 1;
                const surge = castSpell("tempest-surge", c, { rank: cr, focus: true });
                saveAction(fight, owner, { action: { ...surge, feature: "storm-retribution", effects: { ...surge.effects, failure: [...surge.effects.failure, { type: "push", feet: 5 }], criticalFailure: [...surge.effects.criticalFailure, { type: "push", feet: 10 }] } }, targets: [actor] });
            },
            beforeDamage: ({ fight, actor, target, hit, physical, owner }) => {
                // primal-aegis.json (18th): the druid and allies within 30 ft resist acid, cold, electricity, fire, vitality and
                // void by its Wisdom — the benchmark's fire.
                if (has("primal-aegis") && !physical && target.side === owner.side && distance(owner, target) <= 30 && isUp(owner)) {
                    const prevented = Math.min(hit.amount, wis);
                    hit.amount -= prevented;
                    fight.telemetry.add(owner.seat, "mitigated", prevented, "primal-aegis");
                }
                // grown-of-oak.json (leaf, 6th): oaken resilience at will, one rank below the highest, cast before each fight —
                // resistance to bludgeoning and piercing (2 per 2 ranks), weakness 3 per 2 ranks to fire.
                if (has("grown-of-oak") && target === owner) {
                    const r = Math.max(2, top - 1);
                    const steps = Math.floor((r - 2) / 2);
                    const attackerType = actor?.spec.actions.find((a) => a.kind === "strike")?.type;
                    if (physical && ["bludgeoning", "piercing"].includes(attackerType)) {
                        const prevented = Math.min(hit.amount, 2 + 2 * steps);
                        hit.amount -= prevented;
                        fight.telemetry.add(owner.seat, "mitigated", prevented, "grown-of-oak");
                    } else if (!physical) hit.amount += 3 + 3 * steps;
                }
            },
        },
    });

    // Order Explorer opened the other order's prerequisites; Order Magic (its spell) and the feats teaching a focus spell
    // each add a Focus Point, to 3.
    if (has("primal-summons")) focusSpells.add("primal-summons");
    const focus = Math.min(3, Math.max(1, focusSpells.size));
    const shaped = [...withShapes(spells, feats, { top }), ...terrainShapes({ feats }, spells)];
    const gate = (cand, ctx) => {
        const extra = extraGate(cand, ctx);
        if (extra !== undefined) return extra;
        for (const g of gates) {
            const v = g(cand, ctx);
            if (v !== undefined) return v;
        }
        const a = cand.action;
        const ground = terrainWorth(ctx.fight, ctx.actor, cand);
        if (ground) return ctx.base + ground;
        // A held spell's single action only while it lasts, once a round.
        if (a.held) {
            if (!heldActive(ctx.fight, ctx.actor, a.held) || ctx.actor.memory[`${a.held}:round`] === ctx.fight.round) return 0;
        }
        return undefined;
    };
    plugins.push({ id: "held-spells", on: { actionStart: ({ fight, actor, action, owner }) => {
        if (actor === owner && action.held) owner.memory[`${action.held}:round`] = fight.round;
    } } });

    // call-of-the-wild.json (2nd) and elemental-summons.json (4th): a prepared spell of a rank becomes Summon Animal or Plant, or Summon Elemental; the top two ranks here.
    const summons = [];
    for (const r of [top, top - 1].filter((x) => x >= 1 && slots[x] > 0)) {
        if (has("call-of-the-wild")) summons.push(summonSpell({ id: `summon-animal-${r}`, name: "Summon Animal", rank: r, traits: ["animal", "plant"], feature: "call-of-the-wild" }));
        if (has("elemental-summons")) summons.push(summonSpell({ id: `summon-elemental-${r}`, name: "Summon Elemental", rank: r, traits: ["elemental"], feature: "elemental-summons" }));
    }
    summons.push(...empowered({ feats }, summons));
    if (summons.length) summons.push(sustainSummon());
    plugins.push(...extraPlugins({ feats, level, untamed: shape }));
    const shield = { ac: 2, hardness: shieldHardness(level) };
    const coverage = coverageOf(feats, { handles: new Set(PLAYED), marks: meta.marks, extraModelled: [paizoItem(order.feature)?.name ?? subclass] });
    return {
        id: seat, name: "Druid", side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: c.attr.str >= 2 ? 25 : 20, perception: c.perception, saves: c.saves,
        tradition: "primal", spellDC: c.spellDC, classDC: c.classDC,
        skills: { nature: skillModifier(c.attr.wis, primarySkill(level), level), medicine: skillModifier(c.attr.wis, 1, level), intimidation, athletics: formAthletics ?? skillModifier(c.attr.str, 1, level) },
        saveAdjustments: saveAdjustmentsAt("druid", level),
        shield,
        reactions: ["shield-block"],
        resources: { slots, focus },
        // poison-resistance.json (2nd) and timeless-nature.json (14th).
        ...(has("poison-resistance") ? { iwr: { immunities: [], weaknesses: {}, resistances: { poison: Math.max(1, Math.floor(level / 2)) } } } : {}),
        ...(has("poison-resistance") || has("timeless-nature") ? { saveBonuses: [...(has("poison-resistance") ? [{ value: 1, type: "status", vs: "poison" }] : []), ...(has("timeless-nature") ? ["disease", "primal"].map((vs) => ({ value: 2, type: "status", vs })) : [])] } : {}),
        actions: [...actions, ...shaped, ...summons],
        ...(companions.length ? { companions } : {}),
        ...(has("effortless-concentration") ? { freeSustain: EFFORTLESS } : {}),
        policy: casterPolicy(gate),
        plugins: [...plugins, casterPlugin({ feats, refill: has("primal-focus"), label: "druid" }), ...(summons.length ? [summonPlugin()] : [])],
        coverage,
        notes: { order: subclass, feats: [...feats] },
    };
}
