/**
 * Alchemist (Player Core 2): an Intelligence-keyed maker of bombs, elixirs, mutagens and poisons. Every remaster
 * research field is a Subclass: bomber, chirurgeon, mutagenist and toxicologist (the Default).
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`) and the Paizo snapshot; the items are in `alchemist/items.mjs`,
 * poisons with stages in `../engine/affliction.mjs`:
 *
 * - **Chassis** (snapshot, `classes/alchemist.json`): 8 Hit Points; Fortitude and Reflex expert, Will trained → expert 7;
 *   simple weapons, unarmed attacks and **alchemical bombs** trained → expert 7 (Alchemical Weapon Expertise) → master
 *   15 (Alchemical Weapon Mastery): the snapshot's simple ranks; light and medium armor trained → expert 13 → master 19;
 *   class DC trained → expert 9 → master 17; Chemical Hardiness (11) and Explosion Dodger (15) as save adjustments;
 *   Weapon Specialization (13) adds to bombs, which are weapons.
 * - **The remaster's attack and DC**: a bomb's attack is Dexterity + the bomb proficiency + the bomb's own item bonus
 *   (no potency rune touches it, no Strength to damage: the splash trait); an infused item's DC is the class DC from 5th
 *   (Powerful Alchemy), the item's own before.
 * - **Versatile vials** (`class-features/versatile-vials.json`, `equipment/versatile-vial.json`): 2 + Int a day, the
 *   maximum; 2 back for each 10 minutes of exploration (3 from Alchemical Expertise, 9th). A vial is the best type the
 *   alchemist can craft: item level 1 / 4 / 12 / 18 — 1d6 / 2d6 / 3d6 / 4d6 acid, splash 1 / 2 / 3 / 4, item bonus to the
 *   attack +0 / +1 / +2 / +3. Range increment 20 ft. Vials that a rest would give back anyway are spent on it: an
 *   elixir of life for whoever is still hurt.
 * - **Quick Alchemy** (`actions/class/alchemist/quick-alchemy.json`, 1 action): spend a vial for any alchemical
 *   consumable of the alchemist's level, or make a **quick vial** for nothing, usable only as a bomb or for the research
 *   field's vial option. Quick Bomber (1st feat) draws or Quick-Alchemizes a bomb and Strikes with it, one action; without
 *   it a throw is two (make or draw, then Strike). Double Brew (9th) makes two items, Alchemical Alacrity (15th) three;
 *   Abundant Vials (17th) a free quick vial each turn.
 * - **Advanced alchemy** (`advanced-alchemy.json`): 4 + Int items a day at the alchemist's level (6 + Int with Efficient
 *   Alchemy, 8 / 10 + Int with Advanced Efficient Alchemy, one more with a familiar's Extra Alchemy). Both pools are
 *   spent to the day's plan, like spell slots.
 * - **Bombs**: as a fight begins the alchemist settles which bombs suit the foes it faces — their immunities,
 *   resistances and weaknesses, and what else each bomb does — among fire, electricity, cold, acid, blight, dread, ghost
 *   charge and skunk. Persistent damage of one type never stacks: the larger stays.
 * - **Splash** (pf2e's trait): the splash to the target on a failure or better, added to the bomb's own damage before
 *   resistances and weaknesses on a hit, and to every creature within 5 feet on a hit, allies too; never doubled. The
 *   bomber may keep it on the target alone (its field benefit); Directional Bombs may turn it into a 15-foot cone. The
 *   bomber's Field Discovery (5th) makes it the Intelligence modifier, Expanded Splash (10th) 10 feet and + Int status,
 *   Greater Field Discovery (13th) 10 feet (15 with Expanded Splash). A creature weak to splash damage takes it.
 * - **Additives** go only on a consumable made with Quick Alchemy from a vial, one on each and one a round. The one that
 *   suits the target is picked as it is made: Debilitating, Sticky, Sour, Smoke or Exploitive Bomb on a bomb; Healing
 *   Bomb, Combine Elixirs, Unstable Concoction, Invigorating Elixir or Glitter Crystals on an elixir of life.
 * - **Any field** may give an adjacent ally an elixir of life or a numbing tonic. From 11th, when a mutagen lasts an
 *   hour, the day's spare items begin as energy mutagens on the allies who fight in melee.
 * - **Research fields**:
 *     bomber       field vials in cold, electricity or fire; Advanced Vials (11th) makes them cold iron, adamantine or
 *                  dawnsilver, for a creature weak to one.
 *     chirurgeon   field vials heal the vial's initial damage, thrown 20 ft as an Interact (a quick vial does: Quick
 *                  Alchemy + throw, two actions); coagulant — once per creature per 10 minutes, lifted for a creature at
 *                  half its Hit Points or fewer by Advanced Vials (11th) — and once more for everyone in each rest. Field
 *                  Discovery (5th) + Int temporary Hit Points to who drinks a healing elixir; Greater Field Discovery
 *                  (13th) heals the maximum from a Quick Alchemy elixir of life; soothing tonics. Crafting stands in for
 *                  Medicine: the chirurgeon is a Treat Wounds medic between fights.
 *     mutagenist   bestial mutagen (claw and jaws) and juggernaut mutagen (temporary Hit Points, Fortitude): one at a
 *                  time, both from 13th (Greater Field Discovery). They last 1 minute, 10 minutes, then an hour from 11th,
 *                  when both are drunk before the day's first fight. From 5th a collar of the shifting spider
 *                  (`equipment/collar-of-the-shifting-spider.json`) injects the bestial one as initiative is rolled.
 *                  Field Benefit: Int + half the level in temporary Hit Points. Field Discovery (5th) ends a mutagen to
 *                  reroll a failed Fortitude save. A field vial (one action) suppresses a drawback, and Advanced Vials
 *                  (11th) adds physical resistance of half the level for its minute. A Strength alchemist in medium armor.
 *     toxicologist injury poisons. Before each fight its share of the day's items goes on its own bolt and on the blades
 *                  of the allies who fight in melee, and the first hit delivers them. In the fight, one action puts a
 *                  quick vial or a poison on its loaded crossbow (Field Benefit), and the shot and its reload take two.
 *                  Its poisons work on creatures immune to poison, as acid when that hurts more. Poison resistance (5th);
 *                  persistent damage from a vial on a weapon (11th); a failed save sprays the poison onto a neighbour (13th).
 *
 * Feats played (feats/class/alchemist/**): see PLAYED. A pick whose prerequisite the Build lacks is dropped.
 *
 * Approximations and gaps:
 * - Advanced alchemy's items are one pool spent on the best item at the time, not a list fixed in the morning.
 * - Injury poisons come from the toxicologist alone, though any alchemist could make them.
 * - A skunk bomb sickens and slows for two rounds (no creature retches it off), and only the target saves.
 * - A smoke cloud lasts a round: its creatures step out of it.
 * - Field Discovery (Chirurgeon)'s and a tonic's temporary Hit Points absorb damage; they do not lower the damage taken.
 * - A mutagen is drunk in the fight with two actions (draw and drink); the major bestial mutagen's greater
 *   specialization is read on top of the class's. A greater juggernaut mutagen's better degrees are not read.
 * - The quicksilver mutagen (+1 over a bomb's own bonus for twice the level in Hit Points) is left out.
 *
 * Sources for the Default lines (summarised, never quoted):
 *   [RPGBOT] https://rpgbot.net/p2/characters/classes/alchemist/ and its /research-fields/ (October 2023, before the
 *           remaster; compared option by option on #161) — Quick Bomber, Debilitating, Sticky and Uncanny Bombs, Healing
 *           Bomb, Pinpoint Poisoner and Miracle Worker its highest ratings that survive; a mutagenist's collar and two
 *           mutagens at once; a toxicologist's poisons on every weapon in the party.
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
 * The ordering checks are in build/sim-checks/alchemist.mjs.
 */
import { dealDamage, heal, saveAction } from "../engine/actions.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp } from "../engine/state.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { threatPerAction } from "../policy/greedy.mjs";
import { addEffect } from "../rules/conditions.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, FAILURE, SUCCESS } from "../rules/degree.mjs";
import { instancesOf } from "../rules/damage.mjs";
import { bestAdditive, bombWorth, bombs, doubleBrewVolley, materialWorth, packFor, shrugsOff, splashAlone, splashOf, splashTargets, splashWithHit } from "./alchemist/bombs.mjs";
import { elixirAction, giveTonic, healingVial, miracleWorker, quickness, raise, restWithVials, tonicAction, tonicAfter, tonicTurn } from "./alchemist/elixirs.mjs";
import { numbingTonic, poisonsAt } from "./alchemist/items.mjs";
import { bestialUp, endMutagen, energyDefence, giveEnergy, mutagenActions, mutagensUp, startMutagens } from "./alchemist/mutagens.mjs";
import { coatWorth, coatings, deliver, fadeCoat, poisonBlades, toxicShot, toxicType } from "./alchemist/poisons.mjs";
import { effectOf, healScore, keepLargest, stateOf, stepUp } from "./alchemist/shared.mjs";
import { bestArmor, catalogueMarks, chassisFor, classFeatureSlugs, coverageOf, primarySkill, saveAdjustmentsAt, skillModifier, treatWounds } from "./paizo.mjs";

const CLS = "alchemist";

/** Each field's Default line: the guides' picks at each class feat level, in an order their prerequisites allow. */
const LINES = {
    // [RPGBOT], [R-BB], [PZ-AG]: Quick Bomber, Far Lobber toward Uncanny Bombs, the Debilitating line, Sticky Bomb, Expanded Splash.
    bomber: { 1: "quick-bomber", 2: "far-lobber", 4: "efficient-alchemy-alchemist", 6: "debilitating-bomb", 8: "sticky-bomb", 10: "expanded-splash", 12: "uncanny-bombs", 14: "greater-debilitating-bomb", 16: "true-debilitating-bomb", 18: "perfect-debilitation", 20: "mega-bomb" },
    // [RPGBOT], [PZ-AG]: Healing Bomb, Combine Elixirs, then the elixirs that take conditions off, and Miracle Worker.
    chirurgeon: { 1: "quick-bomber", 2: "improvise-admixture", 4: "healing-bomb", 6: "combine-elixirs", 8: "invigorating-elixir", 10: "improved-invigorating-elixir", 12: "efficient-alchemy-alchemist", 14: "supreme-invigorating-elixir", 16: "advanced-efficient-alchemy", 18: "miracle-worker", 20: "mega-bomb" },
    // [PZ-AG], [RPGBOT]: the bestial mutagen is the weapon; Mutant Physique for it and the juggernaut.
    mutagenist: { 1: "quick-bomber", 2: "revivifying-mutagen", 4: "efficient-alchemy-alchemist", 6: "debilitating-bomb", 8: "mutant-physique", 10: "greater-debilitating-bomb", 12: "advanced-efficient-alchemy", 14: "true-debilitating-bomb", 16: "sticky-bomb", 18: "perfect-debilitation", 20: "mega-bomb" },
    // [RPGBOT]: Pinpoint Poisoner, Sticky Poison, Tenacious Toxins; more poisons a day, and two on each blade.
    toxicologist: { 1: "quick-bomber", 2: "pernicious-poison", 4: "efficient-alchemy-alchemist", 6: "sticky-poison", 8: "pinpoint-poisoner", 10: "advanced-efficient-alchemy", 12: "tenacious-toxins", 14: "double-poison", 16: "debilitating-bomb", 18: "miracle-worker", 20: "mega-bomb" },
};

/** Feats this spec's code plays. */
const PLAYED = [
    "alchemical-familiar", "blowgun-poisoner", "far-lobber", "quick-bomber", "soothing-vials",
    "clotting-elixirs", "improvise-admixture", "pernicious-poison", "poison-resistance", "revivifying-mutagen", "smoke-bomb",
    "efficient-alchemy-alchemist", "fermenting-liquors", "healing-bomb", "invigorating-elixir", "numbing-spice-exhalation", "regurgitate-mutagen", "tenacious-toxins",
    "combine-elixirs", "debilitating-bomb", "directional-bombs", "sticky-poison",
    "glitter-crystals", "improved-invigorating-elixir", "mutant-physique", "pinpoint-poisoner", "sticky-bomb",
    "advanced-efficient-alchemy", "expanded-splash", "greater-debilitating-bomb", "sour-bomb", "unstable-concoction",
    "supreme-invigorating-elixir", "uncanny-bombs", "double-poison", "true-debilitating-bomb", "eternal-elixir", "exploitive-bomb",
    "improbable-elixirs", "miracle-worker", "perfect-debilitation", "alchemical-revivification", "mega-bomb",
];

/** A feat's prerequisite feat: a pick without it is dropped. */
const NEEDS = {
    "uncanny-bombs": "far-lobber", "greater-debilitating-bomb": "debilitating-bomb", "true-debilitating-bomb": "greater-debilitating-bomb",
    "advanced-efficient-alchemy": "efficient-alchemy-alchemist", "improved-invigorating-elixir": "invigorating-elixir",
    "supreme-invigorating-elixir": "invigorating-elixir", "eternal-elixir": "extend-elixir",
};

/** Class features the code plays (the chassis features are marked modelled below). */
const FEATURES_PLAYED = [
    "alchemy", "research-field", "advanced-alchemy", "quick-alchemy", "versatile-vials", "bomber", "chirurgeon", "mutagenist", "toxicologist",
    "field-discovery", "field-discovery-bomber", "field-discovery-chirurgeon", "field-discovery-mutagenist", "field-discovery-toxicologist",
    "powerful-alchemy", "double-brew", "advanced-vials", "advanced-vials-bomber", "advanced-vials-chirurgeon", "advanced-vials-mutagenist",
    "advanced-vials-toxicologist", "greater-field-discovery", "greater-field-discovery-bomber", "greater-field-discovery-chirurgeon",
    "greater-field-discovery-mutagenist", "greater-field-discovery-toxicologist", "alchemical-alacrity", "abundant-vials",
];

const FIELD_FEATURES = Object.fromEntries(Object.keys(LINES).map((f) => [f, [f, `field-discovery-${f}`, `advanced-vials-${f}`, `greater-field-discovery-${f}`]]));
const FIELD_LEVELS = [1, 5, 11, 13];

export const meta = {
    id: CLS,
    catalogue: { class: CLS },
    name: "Alchemist",
    subclasses: Object.keys(LINES),
    defaultSubclass: "toxicologist",
    // The bomber's line first; every other feat the code plays is offered to the Swaps through `handles`.
    slots: Object.fromEntries(Object.entries(LINES.bomber).map(([slot, feat]) => [slot, [feat]])),
    handles: [...PLAYED, ...FEATURES_PLAYED],
    partial: {
        "advanced-alchemy": "one pool spent on the best item at the time, not a list fixed in the morning",
        "alchemical-familiar": "Extra Alchemy and Extra Vial; the familiar itself never acts",
        mutagenist: "the bestial and juggernaut mutagens only",
        "mutant-physique": "its bestial and juggernaut halves; the quicksilver one is not drunk",
        "improbable-elixirs": "a potion of quickness given to an ally; no other potion",
        "improved-invigorating-elixir": "mental invigoration",
        "smoke-bomb": "the cloud lasts one round",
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
            "an elixir's minute already outlasts the fight, and a greater mutagen's hour the day": ["enduring-alchemy", "extend-elixir", "persistent-mutagen"],
            "a mental mutagen's skills and telepathy: nothing in a fight": ["mutant-innervation"],
        },
        unmodelled: {
            "antidotes and antiplagues: the bestiary's poisons and diseases are not played yet (#205)": ["fortified-elixirs"],
        },
    }),
};

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

/** A bomb's splash, persistent damage, save and additive, once it has been thrown. */
function bombLands(fight, owner, cfg, target, action, degree) {
    if (degree < FAILURE) return;
    const splash = splashOf(cfg, action);
    const hit = degree >= SUCCESS;
    // Picked against the target as the bomb found it; spent whether or not it hits (Quick Alchemy made it with the additive).
    const additive = bestAdditive(fight, owner, cfg, action, target);
    if (additive) stateOf(owner).additiveRound = fight.round;
    if (!target.dead) {
        // On a hit the splash was met by the same resistance as the bomb's damage; alone, it meets the creature's own.
        const amount = hit ? splashWithHit(target, action.type, splash.amount) : splashAlone(target, action.type, splash.amount);
        dealDamage(fight, { actor: owner, target, byType: new Map([["untyped", amount]]), feature: "splash" });
    }
    if (!hit) return;
    const material = materialWorth(cfg, action, target);
    if (material && isUp(target)) dealDamage(fight, { actor: owner, target, byType: new Map([["untyped", material]]), feature: "advanced-vials-bomber" });
    for (const o of splashTargets(fight, owner, cfg, target, splash)) {
        dealDamage(fight, { actor: owner, target: o, byType: new Map([["untyped", splashAlone(o, action.type, splash.amount)]]), feature: "splash" });
    }
    if (!isUp(target)) return;
    if (action.rider && !shrugsOff(cfg, action, target)) saveAction(fight, owner, { action: action.rider, targets: [target] });
    if (additive) applyAdditive(fight, owner, cfg, target, action, degree, additive);
    keepLargest(target);
}

function applyAdditive(fight, owner, cfg, target, action, degree, additive) {
    if (additive.rider) {
        saveAction(fight, owner, { action: additive.rider, targets: [target] });
        return;
    }
    if (additive.slug === "sticky-bomb") {
        // sticky-bomb.json: persistent damage equal to the bomb's listed splash, combined with what it already deals.
        const own = [...target.persistent].reverse().find((x) => x.type === action.type && x.source === owner.id && x.feature === action.feature);
        if (own && instancesOf(action.damage).some((i) => i.persistent)) own.formula = `${own.formula}+${action.splash}`;
        else target.persistent.push({ formula: String(action.splash), type: action.type, source: owner.id, feature: "sticky-bomb" });
    } else if (additive.slug === "exploitive-bomb") {
        dealDamage(fight, { actor: owner, target, byType: new Map([["untyped", additive.worth]]), feature: "exploitive-bomb" });
    } else if (additive.slug === "unstable-concoction") {
        const more = Math.round(averageOf(stepUp(action.dice)) - averageOf(action.dice)) * (degree === CRITICAL_SUCCESS ? 2 : 1);
        dealDamage(fight, { actor: owner, target, byType: new Map([[action.type, more]]), feature: "unstable-concoction" });
        if (fight.rng.die(20) < 10) dealDamage(fight, { actor: null, target: owner, byType: new Map([["acid", action.itemLevel]]) });
    } else if (additive.slug === "smoke-bomb") {
        // smoke-bomb.json: creatures in the cloud are concealed, and everyone else is concealed to them.
        const until = { of: owner.id, phase: "start", turns: 1 };
        for (const f of foesOf(fight, owner).filter((x) => distance(x, target) <= 10)) {
            addEffect(f, { slug: "smoke-bomb", feature: "smoke-bomb", concealed: true, modifiers: [], expiry: { ...until } }, owner.id);
            f.conditions.has("dazzled") || f.conditions.set("dazzled", { slug: "dazzled", value: 1, source: owner.id, feature: "smoke-bomb", expiry: { ...until } });
        }
    }
}

/** From 11th, the day's spare items begin as energy mutagens on the allies who fight with a melee weapon. */
function shareMutagens(fight, owner, cfg) {
    const bearers = alliesOf(fight, owner, false).filter((a) => isUp(a) && !a.spec.companionOf && a.spec.actions.some((x) => x.kind === "strike" && !isRanged(x) && !(x.traits ?? []).includes("unarmed")));
    // A toxicologist keeps enough for every blade in each fight; the others, for two throws or draughts.
    const keep = fight.fightsLeft * (cfg.field === "toxicologist" ? bearers.length + 1 : 2);
    for (const a of bearers) {
        if ((owner.slots.aa ?? 0) <= keep) return;
        owner.slots.aa -= 1;
        stateOf(owner).energised ??= new Set();
        stateOf(owner).energised.add(a.id);
    }
}

function alchemistPlugin(cfg) {
    return {
        id: "alchemist",
        on: {
            encounterStart: ({ fight, owner }) => {
                const m = stateOf(owner);
                m.fight += 1;
                m.coagulated = new Set();
                m.soothed = new Set();
                m.killed = new Map();
                m.additiveRound = -1;
                if (cfg.mutagen) startMutagens(owner, cfg);
                if (cfg.field === "toxicologist") poisonBlades(fight, owner, cfg);
                // A greater or major mutagen lasts an hour, so it is drunk before the day's first fight.
                if (cfg.level >= 11 && m.fight === 1) shareMutagens(fight, owner, cfg);
                for (const id of m.energised ?? []) if (fight.byId.has(id)) giveEnergy(fight.byId.get(id), cfg, owner);
                // eternal-elixir.json: one elixir of half the level or lower, for good.
                if (cfg.feats.has("eternal-elixir")) giveTonic(owner, "numbing-tonic", numbingTonic(Math.floor(cfg.level / 2)), owner);
                owner.spec = packFor(fight, owner, cfg);
            },
            turnStart: ({ fight, actor, owner }) => {
                if (actor.side === owner.side) tonicTurn(fight, owner, actor);
                if (actor !== owner) return;
                if (cfg.level >= 17) stateOf(owner).handRound = fight.round;                              // abundant-vials.json
                fadeCoat(fight, owner, "start");
            },
            turnEnd: ({ fight, actor, owner }) => {
                if (actor === owner) fadeCoat(fight, owner, "end");
                // alchemical-revivification.json: dead under an elixir, back by the next turn, whole, with a true elixir's worth besides.
                const m = stateOf(owner);
                if (!m.dying) return;
                m.dying = false;
                raise(owner);
                heal(fight, owner, owner, owner.maxHp, "alchemical-revivification");
            },
            actionStart: ({ actor, action, owner }) => {
                if (actor === owner && action.hand) stateOf(owner).handRound = -1;
            },
            strike: ({ fight, actor, target, action, degree, owner }) => {
                if (!target || actor.side !== owner.side) return;
                if (actor === owner && action.bomb) {
                    bombLands(fight, owner, cfg, target, action, degree);
                    return;
                }
                if (cfg.field === "toxicologist") deliver(fight, owner, cfg, actor, target, action, degree);
                const energy = effectOf(actor, "energy-mutagen");
                if (energy?.source === owner.id && degree >= SUCCESS && isUp(target) && !isRanged(action) && !(action.traits ?? []).includes("unarmed")) {
                    const amount = rollFormula(energy.extra, fight.rng) * (degree === CRITICAL_SUCCESS ? 2 : 1);
                    dealDamage(fight, { actor: owner, target, byType: new Map([[energy.energy, amount]]), feature: "energy-mutagen" });
                }
            },
            rollRolled: ({ fight, owner, roller, rolled, kind, domains, degreeAt }) => {
                // field-discovery-mutagenist.json: end a mutagen to reroll a Fortitude save. Kept for a critical failure, or
                // a failure with a second mutagen to spare.
                if (roller !== owner || kind !== "save" || cfg.field !== "mutagenist" || cfg.level < 5 || !domains?.includes("fortitude")) return;
                const degree = degreeAt(rolled.die);
                const up = mutagensUp(owner).length;
                if (!up || degree > FAILURE || (degree === FAILURE && up < 2)) return;
                endMutagen(owner);
                rolled.die = fight.rng.die(20);
            },
            beforeDamage: ({ fight, target, hit, byType, physical, owner }) => {
                const energy = effectOf(target, "energy-mutagen");
                if (energy?.source === owner.id) energyDefence(hit, byType, energy);
                if (target !== owner || !physical) return;
                // Physical resistance of half the level, from a field vial (11th) or Mutant Physique's juggernaut: the larger.
                const best = owner.effects.filter((e) => e.resistPhysical).sort((a, b) => b.resistPhysical - a.resistPhysical)[0];
                if (!best) return;
                const prevented = Math.min(hit.amount, best.resistPhysical);
                hit.amount -= prevented;
                fight.telemetry.add(owner.seat, "mitigated", prevented, best.resistFeature);
            },
            died: ({ fight, target, owner }) => {
                const m = stateOf(owner);
                m.killed.set(target.id, fight.round);
                if (target !== owner || !cfg.feats.has("alchemical-revivification") || m.revived) return;
                if (!owner.effects.some((e) => e.tonic || e.slug.endsWith("-mutagen"))) return;
                m.revived = true;
                m.dying = true;
            },
            encounterEnd: ({ fight, owner }) => {
                tonicAfter(fight, owner);
                owner.spec = stateOf(owner).spec;
            },
            rest: ({ fight, owner }) => {
                if (!owner.dead) restWithVials(fight, owner, cfg);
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

/** The line's feats with the picks in, less any whose prerequisite is missing. */
function featsFor(level, field, picks) {
    const feats = new Set();
    for (const slot of new Set([...Object.keys(LINES[field]), ...Object.keys(picks)])) {
        if (Number(slot) > level) continue;
        const pick = picks[slot] ?? LINES[field][slot];
        if (pick && pick !== "none") feats.add(pick);
    }
    for (let dropped = true; dropped; ) {
        dropped = false;
        for (const f of feats) if (NEEDS[f] && !feats.has(NEEDS[f])) dropped = feats.delete(f);
    }
    return feats;
}

/** alchemical-familiar.json: Extra Vial (familiar-abilities), once a day. */
const extraVial = {
    id: "extra-vial", name: "Extra Vial (familiar)", feature: "alchemical-familiar", kind: "custom", cost: 1, frequency: { per: "day", max: 1 }, traits: ["manipulate"],
    candidates: (fight, actor) => ((actor.slots.vial ?? 0) <= 1 ? [{ targets: [actor] }] : []),
    score: (fight, actor) => 0.3 * threatPerAction(fight, actor),
    run: (fight, actor) => {
        actor.slots.vial = (actor.slots.vial ?? 0) + 1;
    },
};

/** improvise-admixture.json: once a day, a Crafting check against the level's DC; 3 / 2 / 1 / 0 vials. */
const improvise = (cfg, crafting) => ({
    id: "improvise-admixture", name: "Improvise Admixture", kind: "custom", cost: 1, frequency: { per: "day", max: 1 }, traits: ["manipulate"],
    candidates: (fight, actor) => ((actor.slots.vial ?? 0) <= 1 ? [{ targets: [actor] }] : []),
    score: (fight, actor) => 0.6 * threatPerAction(fight, actor),
    run: (fight, actor) => {
        const dc = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40][cfg.level];
        const roll = fight.rng.die(20);
        const total = roll + crafting;
        const degree = roll === 20 ? (total >= dc - 10 ? 3 : 2) : roll === 1 ? (total >= dc + 10 ? 2 : 0) : total >= dc + 10 ? 3 : total >= dc ? 2 : total <= dc - 10 ? 0 : 1;
        actor.slots.vial = Math.min(cfg.maxVials, (actor.slots.vial ?? 0) + [0, 1, 2, 3][degree]);
    },
});

/** fermenting-liquors.json: once a day, an adjacent ally regains twice the level in Hit Points. */
const fermentingLiquors = (level) => ({
    id: "fermenting-liquors", name: "Fermenting Liquors", kind: "custom", cost: 1, frequency: { per: "day", max: 1 }, traits: ["manipulate"],
    candidates: (fight, actor) => alliesOf(fight, actor).filter((t) => !t.dead && distance(actor, t) <= 5 && t.hp < t.maxHp * 0.6).map((t) => ({ targets: [t] })),
    score: (fight, actor, cand) => healScore(cand.targets[0], 2 * level),
    run: (fight, actor, choice) => heal(fight, actor, choice.targets[0], 2 * level, "fermenting-liquors"),
});

/** numbing-spice-exhalation.json: spiced food eaten before the fight; once, a 15-foot cone of fire, basic Reflex. */
const spicedBreath = (level) => ({
    id: "numbing-spice-exhalation", name: "Numbing Spice Exhalation", kind: "save", cost: 1, dc: "class", save: "reflex", basic: true, affects: "all",
    damage: [{ formula: `${Math.floor(level / 2)}d6`, type: "fire" }], area: { type: "cone", size: 15 }, frequency: { per: "encounter", max: 1 }, traits: ["fire"],
});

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
    const familiar = feats.has("alchemical-familiar");
    const cfg = {
        level, field, feats, int, classDC: c.classDC,
        maxVials: 2 + int,
        range: feats.has("uncanny-bombs") ? 60 : feats.has("far-lobber") ? 30 : 20,
        specDamage: level >= 13 ? [0, 0, 2, 3, 4][c.weaponRank] : 0,
        mutagen: field === "mutagenist",
        poisons: field === "toxicologist" ? poisonsAt(level, { extraRounds: feats.has("tenacious-toxins") ? 1 : 0, typeFor: toxicType, ignoresImmunity: true }) : [],
    };
    const aa = 4 + int + (feats.has("advanced-efficient-alchemy") ? (level >= 16 ? 6 : 4) : feats.has("efficient-alchemy-alchemist") ? 2 : 0) + (familiar ? 1 : 0);

    const actions = bombs(c, cfg);
    if (level >= 9 && !feats.has("quick-bomber")) actions.push(doubleBrewVolley(cfg, actions.filter((a) => a.group === "vial")));
    if (field === "chirurgeon") {
        actions.push(healingVial(cfg));
        if (level >= 17) actions.push(healingVial(cfg, { hand: true }));
        if (level >= 2) actions.push(tonicAction(cfg, { tonic: "soothing-tonic", source: "aa" }), tonicAction(cfg, { tonic: "soothing-tonic", source: "vial" }));
    }
    for (const source of ["vial", "aa"]) actions.push(elixirAction(cfg, { source }), tonicAction(cfg, { tonic: "numbing-tonic", source }));
    if (cfg.mutagen) actions.push(...mutagenActions(c, cfg));
    if (field === "toxicologist") {
        const shot = toxicShot(c, cfg);
        actions.push(shot, ...coatings(cfg, shot));
    }
    const crafting = skillModifier(int, primarySkill(level), level);
    if (familiar) actions.push(extraVial);
    if (feats.has("improvise-admixture")) actions.push(improvise(cfg, crafting));
    if (feats.has("fermenting-liquors")) actions.push(fermentingLiquors(level));
    if (feats.has("numbing-spice-exhalation")) actions.push(spicedBreath(level));
    if (feats.has("improbable-elixirs")) actions.push(quickness());
    if (feats.has("miracle-worker")) actions.push(miracleWorker());

    const medic = field === "chirurgeon" ? treatWounds(crafting, primarySkill(level)) : null;
    // field-discovery-toxicologist.json and poison-resistance.json: half the level; the feat adds +1 status to saves.
    const resistsPoison = (field === "toxicologist" && level >= 5) || feats.has("poison-resistance");
    const fieldFeatures = FIELD_FEATURES[field].filter((s, i) => level >= FIELD_LEVELS[i]);
    const coverage = coverageOf(meta, [...classFeatureSlugs(CLS, level), ...fieldFeatures, ...feats]);
    return {
        id: seat, name: `Alchemist (${field})`, side: "party", level,
        ...(field === "mutagenist" ? {} : { formation: "back", backDistance: field === "chirurgeon" ? 5 : 15 }),
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        skills: { crafting, medicine: field === "chirurgeon" ? crafting : skillModifier(c.attr.wis, 0, level), athletics: skillModifier(c.attr.str, 1, level) },
        ...(medic ? { medicine: medic } : {}),
        ...(resistsPoison && level >= 2 ? { iwr: { resistances: { poison: Math.floor(level / 2) } } } : {}),
        ...(feats.has("poison-resistance") ? { saveBonuses: [{ value: 1, type: "status", vs: "poison" }] } : {}),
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
 * The policy: a mutagenist's claws only while the mutagen runs; an in-hand vial only on the turn it was made; a bomb's
 * splash, persistent damage, save and additive added to its worth; a poisoned bolt's poison to the shot's.
 */
function alchemistPolicy(cfg) {
    return {
        score(cand, { fight, actor, state, base }) {
            const a = cand.action;
            const t = cand.targets[0];
            if (a.mutagen && !bestialUp(actor)) return 0;
            if (a.hand && stateOf(actor).handRound !== fight.round) return 0;
            if (a.bomb) return t ? bombWorth(fight, actor, cfg, a, t, base, state.attacksMade) : undefined;
            if (a.toxic && t) {
                const { p } = strikeOutlook(fight, actor, a, t, { attacksMade: state.attacksMade });
                return base + (p[SUCCESS] + p[CRITICAL_SUCCESS]) * coatWorth(fight, actor, cfg, t);
            }
            return undefined;
        },
    };
}
