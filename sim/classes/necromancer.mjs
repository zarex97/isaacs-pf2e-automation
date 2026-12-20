/**
 * Necromancer (Pathfinder Impossible Magic): an Intelligence-keyed occult prepared caster who raises **thralls** and
 * spends them on grave spells. The fatal method is the Subclass — puppeteer (the Default) and reaper — and the grim
 * fascination (blood, bone, flesh, spirit) a Slot at 1st (the necromancer has no 1st-level class feat; its feats start
 * at 2nd, `meta.featLevels`).
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`), the Paizo snapshot and the class's rules text:
 *
 * - **Chassis**: 8 Hit Points; Fortitude expert → master 11 (Unnatural Fortitude: success → critical success) →
 *   legendary 17 (Undying Resilience: critical failure → failure); Reflex trained → expert 5; Will trained → expert 3
 *   (Mental Wards; Archives of Nethys' initial proficiencies — the class item's Will 2 is read as the 3rd-level rank);
 *   light armor trained → expert 13; spell attack and DC trained → expert 7 → master 15 → legendary 19
 *   (`class-features/necromancer/{expert,master,legendary}-necromancy.json`, which the snapshot does not raise).
 * - **Spells per day** (Archives of Nethys, Necromancer Spells per Day): five cantrips; two slots of each rank, one of a
 *   rank gained at this odd level; a 10th-rank slot at 19th (Epitaph), a second with Mortem Ultimatum.
 * - **Thralls** (the class's rules, https://2e.aonprd.com/Classes.aspx?ID=75): a level −1 undead with 1 Hit Point, Speed
 *   15 feet, auto-hit by anything (its AC and saves are read as unmissable), acting only when commanded; it flanks. A
 *   Commanded Strike uses the necromancer's spell attack and multiple attack penalty and deals 1d6, one more die at 5th
 *   and every 4 levels. Thralls are extra combatants on the necromancer's seat, made in the fight, gone at its end.
 * - **Grave cantrips** (`spells/focus/necromancer/`): create thrall (1 action: two thralls within 30 ft, or one and a
 *   Command; the puppeteer's Thrall Proliferation one more), thrall charge (2 actions: a thrall Strides and Strikes with
 *   +1d6 / 2d6 at 2nd / 3d6 at 6th / 4d6 at 10th, destroyed for + the rank as a status bonus). Command a Thrall (1 action).
 * - **Grave spells** (focus, 1 point; pool 2, +1 per feat grave spell, to 3; Refocus with a thrall at hand restores 2):
 *   necrotic bomb (10-ft emanation from a thrall, (rank)d12 void, basic Fortitude), and the fascination's — bone spear
 *   (15-ft line from a thrall, (2×rank)d6 piercing, basic Reflex), blood infusion (Fortitude: rank / (rank)d6 / (2×rank)d6
 *   persistent bleed), dead weight (Fortitude: off-guard / slowed 1 / slowed 2, 1 round), life tap (Fortitude: drained
 *   1 / 2 / 3, an ally healed twice what it lost). Thrall enhancements: blood heals ceil(level/4) when a thrall falls,
 *   bone +5 ft Speed; flesh's difficult terrain and spirit's damage type change nothing here.
 * - **Puppeteer**: Thrall Proliferation; Consume Thrall (free, once a day at 0 Focus Points). **Reaper**: martial
 *   weapons and medium armor (expert 11 / 13), Thrall Teamwork (a free melee Strike after create thrall at a foe beside a
 *   thrall); a scythe (`equipment/scythe.json`: d10 slashing, deadly d10, trip) in a breastplate.
 * - **Inevitable Return** (3rd, reaction): an enemy dying within 60 ft becomes a thrall (`actions/class/necromancer/
 *   inevitable-return.json`). Mastery of Life and Death: void and vitality spells harm the benchmark's living foes.
 *
 * Feats played: grave spells (Deathly Scream, Muscle Barrier, Song of the Soul, Bony Barrage, Zombie Horde, Bloody
 * Tendrils, Bind Heroic Spirit, Conglomerate of Limbs, Recurring Nightmare, Skeletal Lancers, Flesh Tsunami,
 * Calcification, Perfected Thrall, Living Graveyard), Widespread Fascination, Hallowed and Unholy Dead, Draining Strike,
 * Body Shield (its resistance), Bone Burst, Reclaim Power, Final Spite, Expanded Necromancy, Quickened Casting, Steady
 * Spellcasting, Become as Spirit, Endless Return, Grave Focus, Reinforced Skeleton, Sanguine Mastery, Thick Skin,
 * Amalgamate, Instinctual Creation, Anatomical Quartering, Beckoning Dirge, Ectoplasmic Aura, Power Hungry, Final Union,
 * Instant Army, Mortem Ultimatum.
 *
 * Approximations and gaps:
 * - The occult line's sustained spells (sanguine mist, devouring void, voracious gestalt) are Sustained for real
 *   (engine/sustain.mjs, wizard.mjs SUSTAINED), the gestalt's aura read as one save a round as it is Sustained; Effortless
 *   Concentration Sustains the best of them free as each turn begins.
 * - A thrall is placed on the one-dimensional line within 30 ft of its maker, at the foe it is raised against when that
 *   foe is in reach; a Command's Stride is folded into thrall charge.
 * - Zombie horde and bloody tendrils hold where they were made; the horde does not grow. Instant Army raises ten, not
 *   twenty (twenty bodies on one line add nothing a fight can feel, and cost time).
 * - Body Shield's +2 AC is not played (see `partial`). The later feats are in necromancer/extras.mjs.
 *
 * Sources for the Default lines (summarised, never quoted):
 *   [KD1] Know Direction, "Investing In: the Necromancer, Part 1" (June 2026), levels 1–4:
 *         https://knowdirectionpodcast.com/2026/06/investing-in-the-necromancer-part-1/ — puppeteer the ranged thrall
 *         spender, reaper the martial; blood the strongest fascination with either method, bone the reaper's.
 *   [KD2] Know Direction, "Investing In: the Necromancer, Part 2" (July 2026), levels 11–20:
 *         https://knowdirectionpodcast.com/2026/07/investing-in-the-necromancer-part-2/ — Endless Return top of the
 *         puppeteer's 12th, Reinforced Skeleton the bone reaper's, Amalgamate the puppeteer's 14th; Instant Army, Living
 *         Graveyard and Final Union at 20th; Anatomical Quartering and Desperate Revival the reaper's 16th.
 *   [PZ]  Paizo forums, necromancer threads (https://paizo.com/threads/rzs8lb91?Necromancer-First-Session): thralls
 *         as flankers and spell fuel; Grave Focus less needed with the thrall Refocus.
 *   [AoN] https://2e.aonprd.com/Classes.aspx?ID=75
 * The guides give few ratings below 12th; there the line takes the grave spell of each level (each adds a Focus Point
 * to 3), the consensus way to grow the pool. Ordering check: a reaper takes the necromancer's hits better than a
 * puppeteer — it is the method built to stand at the front (build/sim-checks/necromancer.mjs).
 */
import { AREA_CAP, dealDamage, heal, saveAction, strike } from "../engine/actions.mjs";
import { summonPlugin, summonSpell, sustainSummon } from "./summons.mjs";
import { extraActions, extraPlugin, infused, vampiric } from "./necromancer/extras.mjs";
import { strikeOutlook } from "../engine/ev.mjs";
import { moveToward } from "../engine/grid.mjs";
import { alliesOf, distance, foesOf, hasTrait, isUp, makeCombatant, withinReach } from "../engine/state.mjs";
import { pressureOn, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { addEffect } from "../rules/conditions.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../rules/degree.mjs";
import { weaponStrike } from "../chassis.mjs";
import { bestArmor, cantripRank, catalogueMarks, chassisFor, classFeatureSlugs, coverageOf, highestRank, skillModifier, primarySkill } from "./paizo.mjs";
import { EFFORTLESS, castSpell, casterPlugin, casterPolicy, cond, fill, preparedSlots, withShapes } from "./wizard.mjs";

const CLS = "necromancer";

const FASCINATIONS = ["blood", "bone", "flesh", "spirit"];

/** Each method's Default line (see the header): its fascination at Slot 1, then a feat at every even level. */
// Re-picked from the Swaps for Band v4 (#207): the reaper's 4 Bony Barrage, 6 Bloody Tendrils and 16 Desperate Revival; without Bind Heroic Spirit, 20 is Instant Army.
const LINES = {
    puppeteer: { 1: "blood", 2: "deathly-scream", 4: "bony-barrage", 6: "zombie-horde-necromancer", 8: "conglomerate-of-limbs", 10: "expanded-necromancy", 12: "endless-return", 14: "amalgamate", 16: "beckoning-dirge", 18: "ectoplasmic-aura", 20: "instant-army" },
    reaper: { 1: "bone", 2: "draining-strike", 4: "bony-barrage", 6: "bloody-tendrils", 8: "final-spite", 10: "quickened-casting", 12: "reinforced-skeleton", 14: "amalgamate", 16: "desperate-revival", 18: "ectoplasmic-aura", 20: "instant-army" },
};

/** Feats this spec's code plays. */
const PLAYED = [
    "conjurer-of-corpses", "hallowed-earth", "corrupted-ground", "void-siphon-necromancer",
    "effortless-concentration", "widespread-fascination", "the-hallowed-dead", "the-unholy-dead", "deathly-scream", "draining-strike", "muscle-barrier", "song-of-the-soul",
    "body-shield", "bony-barrage", "bind-heroic-spirit", "bloody-tendrils", "bone-burst", "reclaim-power", "zombie-horde-necromancer",
    "steady-spellcasting", "conglomerate-of-limbs", "final-spite", "expanded-necromancy", "quickened-casting", "become-as-spirit", "endless-return",
    "grave-focus", "reinforced-skeleton", "sanguine-mastery", "thick-skin", "amalgamate", "instinctual-creation", "recurring-nightmare",
    "skeletal-lancers", "anatomical-quartering", "beckoning-dirge", "flesh-tsunami", "calcification", "ectoplasmic-aura", "power-hungry",
    "final-union", "instant-army", "living-graveyard", "mortem-ultimatum", "perfected-thrall",
    "vampiric-spell", "ghostly-stride", "collateral-reinforcement", "infuse-void", "march-of-the-dead", "poison-drinker", "sanguine-transference", "blossoming-gore", "desperate-surge",
    "blood-pool", "desperate-revival", "temporary-possession", "dread-mosquito-storm", "reanimate-foe",
];
const FEATURES_PLAYED = [
    "fatal-method", "necromancer-spellcasting", "grave-spells", "mastery-of-life-and-death", "grim-fascination", "blood", "bone", "flesh", "spirit",
    "puppeteer", "reaper", "inevitable-return", "epitaph",
];

/** Feats that teach a grave spell (each one more Focus Point, to 3). */
const GRAVE_FEATS = ["deathly-scream", "muscle-barrier", "song-of-the-soul", "bony-barrage", "bind-heroic-spirit", "bloody-tendrils", "zombie-horde-necromancer",
    "conglomerate-of-limbs", "recurring-nightmare", "skeletal-lancers", "flesh-tsunami", "calcification", "perfected-thrall", "living-graveyard", "widespread-fascination", "sanguine-transference", "blossoming-gore", "temporary-possession", "dread-mosquito-storm", "reanimate-foe"];

export const meta = {
    id: CLS,
    catalogue: { class: CLS },
    name: "Necromancer",
    subclasses: Object.keys(LINES),
    defaultSubclass: "reaper",
    featLevels: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
    slots: {
        1: ["blood", "bone", "flesh", "spirit"],
        2: ["deathly-scream", "draining-strike", "muscle-barrier", "song-of-the-soul", "widespread-fascination", "the-hallowed-dead"],
        4: ["bony-barrage", "body-shield", "void-siphon-necromancer", "vampiric-spell", "ghostly-stride"],
        6: ["conjurer-of-corpses", "hallowed-earth", "corrupted-ground", "zombie-horde-necromancer", "bind-heroic-spirit", "bloody-tendrils", "bone-burst", "reclaim-power", "steady-spellcasting", "collateral-reinforcement"],
        8: ["conglomerate-of-limbs", "final-spite", "infuse-void", "march-of-the-dead", "poison-drinker", "sanguine-transference"],
        10: ["expanded-necromancy", "quickened-casting", "blossoming-gore", "desperate-surge"],
        12: ["endless-return", "reinforced-skeleton", "grave-focus", "thick-skin", "sanguine-mastery", "become-as-spirit"],
        14: ["amalgamate", "instinctual-creation", "recurring-nightmare", "skeletal-lancers", "blood-pool"],
        16: ["beckoning-dirge", "anatomical-quartering", "flesh-tsunami", "desperate-revival", "temporary-possession"],
        18: ["ectoplasmic-aura", "calcification", "power-hungry", "dread-mosquito-storm", "reanimate-foe"],
        20: ["instant-army", "final-union", "living-graveyard", "mortem-ultimatum", "perfected-thrall"],
    },
    handles: [...PLAYED, ...FEATURES_PLAYED],
    partial: {
        "vampiric-spell": "for spells, not for the grave spells aimed through a thrall",
        "desperate-surge": "Grapple and Trip, once a fight: not recharged by striking a thrall down",
        "blood-pool": "an ally within 10 feet of it as its turn starts steps in",
        "march-of-the-dead": "encumbered is read as clumsy 1",
        "temporary-possession": "its actions are Strikes at its neighbours; with nobody in reach it drops prone",
        "dread-mosquito-storm": "the weakness to bleed is not played",
        "reanimate-foe": "Undead Lore is read as the spellcasting skill",
        "ghostly-stride": "the reaper's way to a foe; a puppeteer keeps its distance",
        "body-shield": "its +2 AC against the attack is not played, only the resistance",
        "zombie-horde-necromancer": "the horde holds where it was made and does not grow",
        "instant-army": "ten thralls, not twenty",
        "sanguine-mastery": "its fast healing is read at each of the necromancer's turns while a foe bleeds",
        flesh: "its difficult terrain is not modelled on the line",
    },
    marks: catalogueMarks({
        modelled: {
            "chassis: proficiency or a save adjustment, written from the class's features": [
                "reflex-expertise", "perception-expertise", "expert-necromancy", "master-necromancy", "legendary-necromancy", "mental-wards",
                "unnatural-fortitude", "undying-resilience", "weapon-expertise", "weapon-specialization", "light-armor-expertise",
            ],
        },
        inert: {
            "Recall Knowledge, a lore or a conversation: nothing in a fight": ["undead-lore", "death-speaker", "bone-speaker", "speak-with-days-long-dead", "necromantic-lifesense", "soul-thief"],
            "a familiar never acts in the benchmark's fights": ["undead-familiar", "enhanced-undead-familiar"],
            "downtime rituals and raising the dead outside a fight": ["undead-creator", "unholy-resurrection"],
            "harm heals undead only, and the party has none": ["invert-harm"],
            "the grid's distances already let the spell reach from where the necromancer stands": ["reach-of-the-dead", "skeletal-extension"],
            "movement modes and terrain the line cannot use": ["mobile-thralls", "wings-of-bone-and-sinew", "bridge-of-graves"],
            "a weapon the wealth curve's runes already match": ["osteo-armaments"],
            "a Speed penalty, which the line does not price": ["overburdening-spell"],
            "a 60-ft emanation catches no more than the 30-ft one already does (AREA_CAP)": ["overwhelming-harm"],
            "scouting eyes: nothing in a fight": ["ocular-flesh"],
            "hiding a spell: no benchmark creature notices": ["conceal-spell"],
        },
    }),
};

/* ------------------------------------------------------------------------------------------------ */
/*  Spells                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

/** The occult line by rank: blasts first, then control (fear, slow, synesthesia), from the occult list. */
const OCCULT = {
    1: ["grim-tendrils", "fear"],
    2: ["noise-blast", "vomit-swarm"],
    3: ["vampiric-feast", "slow"],
    4: ["sanguine-mist", "vision-of-death"],
    5: ["spiritual-torrent", "synesthesia"],
    6: ["vampiric-exsanguination", "phantasmal-calamity"],
    7: ["devouring-void", "vampiric-exsanguination"],
    8: ["spirit-song", "canticle-of-everlasting-grief"],
    9: ["voracious-gestalt", "weird"],
    10: ["shadow-army"],
};
/** expanded-necromancy.json: execute, desiccate and massacre in the dirge. */
const EXPANDED = { 7: "execute", 8: "desiccate", 9: "massacre" };

/** Necromancer Spells per Day: two of each rank, one of a rank gained at this odd level; 10th at 19 (Epitaph). */
function necromancerSlots(level, feats) {
    const top = Math.min(9, highestRank(level));
    const slots = {};
    for (let r = 1; r <= top; r++) slots[r] = r === top && level % 2 === 1 ? 1 : 2;
    if (level >= 19) slots[10] = 1 + (feats.has("mortem-ultimatum") ? 1 : 0);
    // beckoning-dirge.json: once a day, a dirge spell one rank below the highest, with no slot.
    if (feats.has("beckoning-dirge") && level >= 16) slots[top - 1] += 1;
    return slots;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Thralls                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

const thrallDice = (level) => 1 + Math.floor((level - 1) / 4);
const chargeDice = (rank) => (rank >= 10 ? 4 : rank >= 6 ? 3 : rank >= 2 ? 2 : 1);
const MAX_THRALLS = 12;

function stateOf(owner) {
    return (owner.memory.necro ??= { serial: 0 });
}

/** The necromancer's thralls standing in this fight. */
function thrallsOf(fight, owner) {
    return fight.combatants.filter((c) => c.spec.thrall && c.spec.companionOf === owner.id && isUp(c));
}

/**
 * A thrall made in the fight: an extra combatant on its maker's seat that never takes a turn of its own. `kind` may be
 * a big thrall (`hp`, `reach`, `chargeBonus`, `strikeBonus`) or a stationary one.
 */
function raiseThrall(fight, owner, cfg, position, extra = {}) {
    if (thrallsOf(fight, owner).length >= MAX_THRALLS && !extra.hp) return null;
    const m = stateOf(owner);
    const spirit = cfg.feats.has("the-hallowed-dead") || cfg.feats.has("the-unholy-dead") ? (cfg.level >= 10 ? 2 : 1) : 0;
    const strikeBonus = extra.strikeBonus ?? 0;
    const spec = {
        id: `${owner.id}-thrall-${++m.serial}`, name: extra.name ?? "Thrall", side: owner.side, seat: owner.seat, companionOf: owner.id,
        thrall: true, diesAtZero: true, level: -1, hp: extra.hp ?? 1, ac: -50, speed: extra.speed ?? (cfg.fascination === "bone" ? 20 : 15),
        perception: -50, saves: { fortitude: -50, reflex: -50, will: -50 }, ...(extra.iwr ? { iwr: extra.iwr } : {}),
        actions: [{
            id: "thrall-strike", name: "Thrall Strike", feature: "command-a-thrall", kind: "strike", attack: cfg.spellAttack,
            damage: `${thrallDice(cfg.level)}d6${spirit + strikeBonus ? `+${spirit + strikeBonus}` : ""}`, type: "bludgeoning", reach: extra.reach ?? 5,
            traits: ["unarmed"],
        }],
        chargeBonus: extra.chargeBonus ?? null, double: !!extra.double, lancer: !!extra.lancer, tendril: !!extra.tendril, perfected: !!extra.perfected,
    };
    const t = makeCombatant(spec, position);
    fight.combatants.push(t);
    fight.byId.set(t.id, t);
    // On the grid a thrall takes the free square nearest where it is raised.
    moveToward(fight, t, { ...t.position }, 1000, 5);
    return t;
}

/** Where a thrall raised against `foe` stands: at the foe when it is within 30 ft, else 30 ft toward it. */
function spotToward(owner, foe, range = 30) {
    if (!foe) return { ...owner.position };
    const d = distance(owner, foe);
    if (d <= range + 5) return { ...foe.position };
    const k = range / d;
    const snap = (v) => Math.round(v / 5) * 5;
    return { x: snap(owner.position.x + (foe.position.x - owner.position.x) * k), y: snap(owner.position.y + (foe.position.y - owner.position.y) * k) };
}

/** Destroy a thrall, and every rider its fall carries. */
function destroyThrall(fight, owner, thrall, cfg) {
    if (!thrall || thrall.dead) return;
    if (thrall.spec.perfected) {
        // perfected-thrall.json: an ability that would destroy it takes 20 Hit Points instead.
        thrall.hp -= 20;
        if (thrall.hp > 0) return;
    }
    thrall.hp = 0;
    thrall.dead = true;
    fight.emit("died", { target: thrall });
}

function nearestFoe(fight, from) {
    const foes = foesOf(fight, from);
    return foes.length ? foes.reduce((a, b) => (distance(from, a) <= distance(from, b) ? a : b)) : null;
}

/** A thrall's Strike at a foe, with its maker's multiple attack penalty; `bonus` dice and a status bonus for a charge. */
function thrallStrike(fight, owner, thrall, target, { extra = null, status = 0, feature = "command-a-thrall" } = {}) {
    const base = thrall.spec.actions[0];
    const damage = [base.damage, extra].filter(Boolean).join("+") + (status ? `+${status}` : "");
    const action = { ...base, damage, feature };
    const result = strike(fight, thrall, { action, targets: [target] }, { attacksMade: owner.attacksMade });
    owner.attacksMade += 1;
    return result;
}

function thrallStrikeEV(fight, owner, thrall, target, attacksMade, { extra = null, status = 0 } = {}) {
    const base = thrall.spec.actions[0];
    const action = { ...base, damage: [base.damage, extra].filter(Boolean).join("+") + (status ? `+${status}` : "") };
    const { p, damage } = strikeOutlook(fight, thrall, action, target, { attacksMade });
    return p.reduce((s, pd, d) => s + pd * Math.min(target.hp + target.temp, damage[d]), 0);
}

/** A thrall's worth standing beside a foe: flanking for the party's melee, a Strike for the next Command. */
const thrallWorth = (fight, owner, foe) => (foe ? 0.25 * pressureOn(fight, foe) / 4 + 0.4 * threatPerAction(fight, owner) : 0);

/* ------------------------------------------------------------------------------------------------ */
/*  Grave cantrips and Command a Thrall                                                              */
/* ------------------------------------------------------------------------------------------------ */

function createThrall(cfg) {
    const extra = cfg.method === "puppeteer" ? 1 : 0;
    return {
        id: "create-thrall", name: "Create Thrall", feature: "create-thrall", kind: "custom", cost: 1, cantrip: true, spell: true,
        traits: ["cantrip", "concentrate", "manipulate", "necromancer", "thrall"],
        candidates: (fight, owner) => {
            const foe = nearestFoe(fight, owner);
            if (!foe) return [];
            return [{ targets: [foe], mode: "raise" }, ...(distance(owner, foe) <= 35 ? [{ targets: [foe], mode: "command" }] : [])];
        },
        score: (fight, owner, cand, state) => {
            const foe = cand.targets[0];
            const reaches = distance(owner, foe) <= 35;
            const near = thrallsOf(fight, owner).filter((t) => distance(t, foe) <= 5).length;
            const spare = thrallsOf(fight, owner).filter((t) => t.spec.hp === 1 && distance(owner, t) <= 30).length;
            // A thrall's worth: a flank for the party's melee beside a foe no thrall stands by, and fuel for a grave spell.
            const melee = alliesOf(fight, owner).filter((a) => isUp(a) && !a.spec.thrall && a !== owner && distance(a, foe) <= 5);
            const flank = reaches && near === 0 ? 0.25 * melee.reduce((sum, a) => sum + threatPerAction(fight, a), 0) : 0;
            const fuel = owner.focus > 0 && spare < 2 ? 0.5 * threatPerAction(fight, owner) : 0;
            let s = flank + fuel;
            if (cand.mode === "command" && reaches) {
                s += thrallStrikeEV(fight, owner, { spec: { actions: [probeStrike(cfg)] }, position: foe.position, conditions: new Map(), effects: [], id: "probe", side: owner.side, level: -1 }, foe, state.attacksMade);
            }
            if (cfg.method === "reaper" && stateOf(owner).teamworkRound !== fight.round && owner.spec.reaperWeapon && distance(owner, foe) <= 5) s += 0.8 * scoreOf(fight, owner, { action: owner.spec.reaperWeapon, targets: [foe] }, state);
            return s;
        },
        run: (fight, owner, choice) => {
            const foe = choice.targets[0];
            const at = spotToward(owner, foe);
            const made = [];
            const n = (choice.mode === "raise" ? 2 : 1) + extra;
            for (let i = 0; i < n; i++) made.push(raiseThrall(fight, owner, cfg, at));
            if (choice.mode === "command" && made[0] && isUp(foe) && distance(made[0], foe) <= 5) thrallStrike(fight, owner, made[0], foe);
            // Thrall Teamwork (reaper): once a round, a free melee Strike at a foe in reach beside a thrall.
            if (cfg.method === "reaper" && stateOf(owner).teamworkRound !== fight.round && owner.spec.reaperWeapon) {
                const t = foesOf(fight, owner).find((f) => distance(owner, f) <= 5 && thrallsOf(fight, owner).some((x) => distance(x, f) <= 5));
                if (t) {
                    stateOf(owner).teamworkRound = fight.round;
                    strike(fight, owner, { action: { ...owner.spec.reaperWeapon, feature: "thrall-teamwork" }, targets: [t] });
                }
            }
        },
    };
}

const probeStrike = (cfg) => ({ id: "thrall-strike", kind: "strike", attack: cfg.spellAttack, damage: `${thrallDice(cfg.level)}d6`, type: "bludgeoning", reach: 5, traits: ["unarmed"] });

function commandThrall() {
    return {
        id: "command-a-thrall", name: "Command a Thrall", feature: "command-a-thrall", kind: "custom", cost: 1, traits: ["concentrate", "necromancer", "thrall"],
        candidates: (fight, owner) => {
            const out = [];
            for (const t of thrallsOf(fight, owner)) {
                if (t.spec.tendril) continue;
                for (const f of foesOf(fight, owner)) if (withinReach(t, f, t.spec.actions[0].reach ?? 5)) out.push({ targets: [f], thrall: t });
            }
            return out.slice(0, 8);
        },
        score: (fight, owner, cand, state) => thrallStrikeEV(fight, owner, cand.thrall, cand.targets[0], state.attacksMade),
        run: (fight, owner, choice) => {
            if (isUp(choice.thrall) && isUp(choice.targets[0])) thrallStrike(fight, owner, choice.thrall, choice.targets[0]);
        },
    };
}

/** thrall-charge.json: a thrall within 30 ft Strides and Strikes, +Nd6; destroyed for + the rank when spares remain. */
function thrallCharge(cfg) {
    const rank = cfg.cantripRank;
    return {
        id: "thrall-charge", name: "Thrall Charge", feature: "thrall-charge", kind: "custom", cost: 2, cantrip: true, spell: true,
        traits: ["cantrip", "concentrate", "manipulate", "necromancer"],
        candidates: (fight, owner) => {
            const out = [];
            for (const t of thrallsOf(fight, owner)) {
                if (t.spec.tendril || distance(owner, t) > 30) continue;
                for (const f of foesOf(fight, owner)) if (distance(t, f) <= (t.spec.speed ?? 15) + (t.spec.actions[0].reach ?? 5)) out.push({ targets: [f], thrall: t });
            }
            return out.slice(0, 8);
        },
        score: (fight, owner, cand, state) => {
            const t = cand.thrall;
            const extra = `${chargeDice(rank)}d6${t.spec.chargeBonus ? `+${t.spec.chargeBonus}` : ""}`;
            const spare = thrallsOf(fight, owner).length >= 3 && t.spec.hp === 1;
            let s = thrallStrikeEV(fight, owner, t, cand.targets[0], state.attacksMade, { extra, status: spare ? rank : 0 });
            if (t.spec.double) s *= 1.8;
            return s;
        },
        run: (fight, owner, choice) => {
            const t = choice.thrall;
            const f = choice.targets[0];
            if (!isUp(t) || !isUp(f)) return;
            moveToward(fight, t, f, 1000, 5);
            const extra = `${chargeDice(rank)}d6${t.spec.chargeBonus ? `+${t.spec.chargeBonus}` : ""}`;
            const spare = thrallsOf(fight, owner).length >= 3 && t.spec.hp === 1;
            if (t.spec.double) {
                // conglomerate-of-limbs.json: two Strikes at different creatures within 10 ft, the penalty rising after both;
                // a hit grabs on a failed Fortitude save.
                const at = owner.attacksMade;
                const foes = [f, ...foesOf(fight, owner).filter((x) => x !== f && distance(t, x) <= 10)].slice(0, 2);
                for (const x of foes) {
                    const r = strike(fight, t, { action: { ...t.spec.actions[0], damage: `${t.spec.actions[0].damage}+${extra}`, feature: "conglomerate-of-limbs" }, targets: [x] }, { attacksMade: at });
                    if (r?.degree >= SUCCESS && isUp(x)) saveAction(fight, owner, { action: { id: "conglomerate-grab", feature: "conglomerate-of-limbs", kind: "save", dc: "spell", save: "fortitude", basic: false, area: { type: "single" }, effects: { failure: [cond("grabbed", 1, 1)], criticalFailure: [cond("restrained", 1, 1)] } }, targets: [x] });
                }
                owner.attacksMade += 1;
                return;
            }
            const r = thrallStrike(fight, owner, t, f, { extra, status: spare ? rank : 0, feature: "thrall-charge" });
            if (spare) destroyThrall(fight, owner, t, cfg);
            // perfected-thrall.json: a critical hit raises up to four thralls beside it.
            if (t.spec.perfected && r?.degree === CRITICAL_SUCCESS) for (let i = 0; i < 4; i++) raiseThrall(fight, owner, cfg, f.position);
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Grave spells                                                                                     */
/* ------------------------------------------------------------------------------------------------ */

/**
 * A grave spell aimed through a thrall within 30 ft: `area` is centred on the thrall (an emanation, a burst, a line from
 * its space) or `reach` names how far from it a single target may stand. `save` is the engine's save action; `destroy`
 * whether the thrall falls; `after(fight, owner, targets, results)` its other effects.
 */
function graveSpell(cfg, { id, name, cost = 2, save = null, area = null, reach = 15, destroy = true, worth = null, after = null, traits = [] }) {
    return {
        id, name, feature: id, kind: "custom", cost, spell: true, resource: { focus: 1 }, traits: ["concentrate", "focus", "manipulate", "necromancer", ...traits],
        candidates: (fight, owner) => {
            const out = [];
            for (const t of thrallsOf(fight, owner)) {
                if (distance(owner, t) > 30) continue;
                if (area) {
                    const caught = foesOf(fight, owner).filter((f) => distance(f, t) <= area.size)
                        .sort((a, b) => distance(a, t) - distance(b, t)).slice(0, area.cap ?? AREA_CAP[area.type]?.(area.size) ?? 3);
                    if (caught.length) out.push({ targets: caught, thrall: t });
                } else {
                    for (const f of foesOf(fight, owner)) if (distance(f, t) <= reach) out.push({ targets: [f], thrall: t });
                }
            }
            return out.slice(0, 6);
        },
        score: (fight, owner, cand, state) => (save ? scoreOf(fight, owner, { action: save, targets: cand.targets }, state) : 0) + (worth?.(fight, owner, cand) ?? 0) - (cand.thrall.spec.hp > 1 ? 5 : 0),
        run: (fight, owner, choice) => {
            const results = save ? saveAction(fight, owner, { action: save, targets: choice.targets.filter(isUp) }) : [];
            if (destroy) destroyThrall(fight, owner, choice.thrall, cfg);
            after?.(fight, owner, choice, results);
        },
    };
}

const saveSpec = (id, save, { damage = null, basic = true, effects = undefined } = {}) => ({
    id, feature: id, kind: "save", dc: "spell", save, basic, damage: damage ?? [], area: { type: "single" }, ...(effects ? { effects } : {}),
});

function graveSpells(cfg) {
    const r = cfg.cantripRank;
    const out = [];
    const has = (s) => cfg.feats.has(s);
    const fascinations = new Set([cfg.fascination, ...(has("widespread-fascination") ? [cfg.fascination === "bone" ? "blood" : "bone"] : [])]);
    // necrotic-bomb.json
    out.push(graveSpell(cfg, { id: "necrotic-bomb", name: "Necrotic Bomb", area: { type: "emanation", size: 10 }, traits: ["void"],
        save: saveSpec("necrotic-bomb", "fortitude", { damage: [{ formula: `${r}d12`, type: "void" }] }) }));
    if (fascinations.has("bone")) out.push(graveSpell(cfg, { id: "bone-spear", name: "Bone Spear", area: { type: "line", size: 15 },
        save: saveSpec("bone-spear", "reflex", { damage: [{ formula: `${2 * r}d6`, type: "piercing" }] }) }));
    if (fascinations.has("blood")) {
        const bleed = (f) => [{ type: "persistent", formula: f, damageType: "bleed" }];
        out.push(graveSpell(cfg, { id: "blood-infusion", name: "Blood Infusion", reach: 15,
            save: saveSpec("blood-infusion", "fortitude", { basic: false, effects: { success: bleed(String(r)), failure: bleed(`${r}d6`), criticalFailure: bleed(`${2 * r}d6`) } }) }));
    }
    if (fascinations.has("flesh")) {
        const og = cond("off-guard", 1, 1);
        out.push(graveSpell(cfg, { id: "dead-weight", name: "Dead Weight", reach: 15,
            save: saveSpec("dead-weight", "fortitude", { basic: false, effects: { success: [og], failure: [og, cond("slowed", 1, 1)], criticalFailure: [og, cond("slowed", 2, 1)] } }) }));
    }
    if (fascinations.has("spirit")) {
        out.push(graveSpell(cfg, { id: "life-tap", name: "Life Tap", reach: 30,
            save: saveSpec("life-tap", "fortitude", { basic: false }),
            worth: (fight, owner, cand) => {
                const ally = mostHurt(fight, owner);
                return ally ? 0.6 * Math.min(ally.maxHp - ally.hp, 2 * Math.max(1, cand.targets[0].level) * 1.5) + Math.max(1, cand.targets[0].level) : 0;
            },
            after: (fight, owner, choice, results) => {
                const t = choice.targets[0];
                const degree = results[0]?.degree;
                if (degree == null || degree === CRITICAL_SUCCESS) return;
                const drained = [3, 2, 1][degree];
                const lost = Math.max(1, t.level) * drained;
                const taken = dealDamage(fight, { actor: owner, target: t, byType: new Map([["untyped", lost]]), feature: "life-tap" });
                const ally = mostHurt(fight, owner);
                if (ally) heal(fight, owner, ally, 2 * taken, "life-tap");
            } }));
    }
    // deathly-scream.json: a 5-ft emanation from the thrall, (rank)d4 mental, Will; frightened 1 / 2.
    if (has("deathly-scream")) out.push(graveSpell(cfg, { id: "deathly-scream", name: "Deathly Scream", cost: 1, area: { type: "emanation", size: 5 }, destroy: false,
        save: saveSpec("deathly-scream", "will", { damage: [{ formula: `${r}d4`, type: "mental" }], basic: true, effects: { failure: [cond("frightened", 1)], criticalFailure: [cond("frightened", 2)] } }) }));
    // muscle-barrier.json: 10 temporary Hit Points per rank to an ally within 15 ft of the thrall.
    if (has("muscle-barrier")) out.push(graveSpell(cfg, { id: "muscle-barrier", name: "Muscle Barrier", reach: 999,
        worth: (fight, owner) => {
            const a = pressedAlly(fight, owner);
            return a ? Math.min(10 * r, 0.5 * pressureOn(fight, a)) - a.temp : 0;
        },
        after: (fight, owner) => {
            const a = pressedAlly(fight, owner);
            if (a) a.temp = Math.max(a.temp, 10 * r);
        } }));
    // song-of-the-soul.json: (rank)d8 healing to a creature within 15 ft of the thrall.
    if (has("song-of-the-soul")) out.push(graveSpell(cfg, { id: "song-of-the-soul", name: "Song of the Soul", reach: 999, destroy: false,
        worth: (fight, owner) => {
            const a = mostHurt(fight, owner);
            return a && a.hp < a.maxHp * 0.5 ? Math.min(a.maxHp - a.hp, averageOf(`${r}d8`)) : 0;
        },
        after: (fight, owner) => {
            const a = mostHurt(fight, owner);
            if (a) heal(fight, owner, a, rollFormula(`${r}d8`, fight.rng), "song-of-the-soul");
        } }));
    // bony-barrage.json (2nd): a 30-ft cone, (rank)d10 piercing, basic Reflex.
    if (has("bony-barrage") && r >= 2) out.push({ ...castSaveSpell("bony-barrage", "Bony Barrage", { save: "reflex", damage: [{ formula: `${r}d10`, type: "piercing" }], area: { type: "cone", size: 30 }, range: 0 }) });
    // zombie-horde.json (3rd): the thrall becomes a 10-ft horde; a creature starting its turn there takes (rank)d4, basic Fortitude.
    if (has("zombie-horde-necromancer") && r >= 3) out.push(graveSpell(cfg, { id: "zombie-horde", name: "Zombie Horde", area: { type: "burst", size: 10 },
        worth: (fight, owner, cand) => (stateOf(owner).horde?.fight === fight ? 0 : cand.targets.length * 2 * averageOf(`${r}d4`) * 0.6),
        after: (fight, owner, choice) => { stateOf(owner).horde = { fight, position: { ...choice.thrall.position }, rank: r }; } }));
    // bloody-tendrils.json (3rd, 1 action): three stationary tendrils, reach 10, immune to physical damage; a foe ending its
    // turn within reach takes (1 + 1 per 3 ranks above 3rd)d12, basic Reflex.
    if (has("bloody-tendrils") && r >= 3) out.push({
        id: "bloody-tendrils", name: "Bloody Tendrils", feature: "bloody-tendrils", kind: "custom", cost: 1, spell: true, resource: { focus: 1 }, traits: ["concentrate", "focus", "manipulate", "thrall"],
        candidates: (fight, owner) => {
            const f = nearestFoe(fight, owner);
            return f && distance(owner, f) <= 40 && !thrallsOf(fight, owner).some((t) => t.spec.tendril) ? [{ targets: [f] }] : [];
        },
        score: (fight, owner) => Math.min(3, foesOf(fight, owner).length) * 2 * averageOf(`${1 + Math.floor((r - 3) / 3)}d12`) * 0.6,
        run: (fight, owner, choice) => {
            for (let i = 0; i < 3 + Math.floor((r - 3) / 3); i++) raiseThrall(fight, owner, cfg, spotToward(owner, choice.targets[0]), { name: "Bloody tendril", tendril: true, speed: 0, reach: 10, iwr: { immunities: ["bludgeoning", "piercing", "slashing"] } });
        },
    });
    // bind-heroic-spirit.json (3rd): the thrall falls; +1 status to attacks and saves for a minute (+2 from 6th).
    if (has("bind-heroic-spirit") && r >= 3) out.push(graveSpell(cfg, { id: "bind-heroic-spirit", name: "Bind Heroic Spirit", reach: 999,
        worth: (fight, owner) => (owner.effects.some((e) => e.slug === "bind-heroic-spirit") ? -99 : 0.15 * pressureOn(fight, owner) * 3 + 2 * (cfg.method === "reaper" ? threatPerAction(fight, owner) * 0.3 : 0)),
        after: (fight, owner) => addEffect(owner, { slug: "bind-heroic-spirit", feature: "bind-heroic-spirit", modifiers: [{ domains: ["attack", "saving-throw"], value: r >= 6 ? 2 : 1, type: "status" }], expiry: { of: owner.id, phase: "start", turns: 10 } }, owner.id) }));
    // Thrall-making grave spells: conglomerate of limbs (4th), recurring nightmare and skeletal lancers (7th), perfected
    // thrall and living graveyard (10th).
    const maker = (id, name, minRank, make, worth) => ({
        id, name, feature: id, kind: "custom", cost: 1, spell: true, resource: { focus: 1 }, traits: ["concentrate", "focus", "manipulate", "thrall"],
        candidates: (fight, owner) => {
            const f = nearestFoe(fight, owner);
            return f && r >= minRank && !(stateOf(owner)[id] === fight) ? [{ targets: [f] }] : [];
        },
        score: (fight, owner) => worth(fight, owner),
        run: (fight, owner, choice) => {
            stateOf(owner)[id] = fight;
            make(fight, owner, choice.targets[0]);
        },
    });
    if (has("conglomerate-of-limbs")) out.push(maker("conglomerate-of-limbs", "Conglomerate of Limbs", 4,
        (fight, owner, f) => raiseThrall(fight, owner, cfg, spotToward(owner, f), { name: "Conglomerate of limbs", hp: 40 + 10 * (r - 4), speed: 25, reach: 10, double: true }),
        (fight, owner) => 3 * threatPerAction(fight, owner)));
    if (has("recurring-nightmare")) out.push(maker("recurring-nightmare", "Recurring Nightmare", 7,
        (fight, owner, f) => {
            raiseThrall(fight, owner, cfg, f.position, { name: "Recurring nightmare", chargeBonus: r >= 8 ? "3d6" : "2d6" });
            saveAction(fight, owner, { action: saveSpec("recurring-nightmare", "will", { basic: false, effects: { failure: [cond("frightened", 1)], criticalFailure: [cond("frightened", 2)] } }), targets: [f] });
        },
        (fight, owner) => 2.5 * threatPerAction(fight, owner)));
    if (has("skeletal-lancers")) out.push(maker("skeletal-lancers", "Skeletal Lancers", 7,
        (fight, owner, f) => { for (let i = 0; i < 5; i++) raiseThrall(fight, owner, cfg, spotToward(owner, f, 60), { name: "Skeletal lancer", speed: 30, reach: 10, lancer: true, chargeBonus: r >= 8 ? "3d6" : "2d6" }); },
        (fight, owner) => 3 * threatPerAction(fight, owner)));
    if (has("perfected-thrall")) out.push(maker("perfected-thrall", "Perfected Thrall", 10,
        (fight, owner, f) => raiseThrall(fight, owner, cfg, spotToward(owner, f, 60), { name: "Perfected thrall", hp: 200, speed: 40, chargeBonus: "6d6", perfected: true }),
        (fight, owner) => 4 * threatPerAction(fight, owner)));
    if (has("living-graveyard")) out.push(maker("living-graveyard", "Living Graveyard", 10,
        (fight, owner, f) => {
            const at = spotToward(owner, f, 120);
            raiseThrall(fight, owner, cfg, at, { name: "Living graveyard", hp: 400, speed: 60, reach: 15, chargeBonus: "3d6" });
            for (let i = 0; i < 5; i++) raiseThrall(fight, owner, cfg, at);
            const near = foesOf(fight, owner).filter((x) => distance(x, at) <= 10).slice(0, 4);
            saveAction(fight, owner, { action: saveSpec("living-graveyard", "fortitude", { basic: false, effects: { failure: [cond("prone")], criticalFailure: [cond("prone")] } }), targets: near });
        },
        (fight, owner) => 4 * threatPerAction(fight, owner)));
    // flesh-tsunami.json (8th): two thralls fall; a 60-ft cone, Fortitude or immobilized for a round.
    if (has("flesh-tsunami") && r >= 8) out.push(graveSpell(cfg, { id: "flesh-tsunami", name: "Flesh Tsunami", area: { type: "cone", size: 60 },
        save: saveSpec("flesh-tsunami", "fortitude", { basic: false, effects: { failure: [cond("immobilized", 1, 1)], criticalFailure: [cond("immobilized", 1, 1)] } }),
        after: (fight, owner, choice) => destroyThrall(fight, owner, thrallsOf(fight, owner).find((t) => t !== choice.thrall && t.spec.hp === 1), cfg) }));
    // calcification.json (9th): Fortitude; slowed 1 for a round / slowed 1 while the bone holds (read as 3 rounds), worse
    // on a critical failure.
    if (has("calcification") && r >= 9) out.push(graveSpell(cfg, { id: "calcification", name: "Calcification", reach: 60,
        save: saveSpec("calcification", "fortitude", { basic: false, effects: { success: [cond("slowed", 1, 1)], failure: [cond("slowed", 1, 3)], criticalFailure: [cond("slowed", 2, 3)] } }) }));
    return out;
}

/** A focus spell with a save, cast from the necromancer (not through a thrall). */
function castSaveSpell(id, name, { save, damage, area, range = 30 }) {
    return { id, name, feature: id, kind: "save", cost: 2, dc: "spell", save, basic: true, damage, area, range, spell: true, resource: { focus: 1 }, traits: ["concentrate", "focus", "manipulate", "necromancer"] };
}

function mostHurt(fight, owner) {
    return alliesOf(fight, owner).filter((a) => !a.dead && !a.spec.thrall && a.hp < a.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? null;
}

function pressedAlly(fight, owner) {
    return alliesOf(fight, owner).filter((a) => isUp(a) && !a.spec.thrall).sort((a, b) => pressureOn(fight, b) - pressureOn(fight, a))[0] ?? null;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Other feats                                                                                      */
/* ------------------------------------------------------------------------------------------------ */

function featActions(cfg) {
    const out = [];
    const has = (s) => cfg.feats.has(s);
    const L = cfg.level;
    // reclaim-power.json: destroy up to three thralls within 60 ft, the level in Hit Points each; Power Hungry refills the pool.
    if (has("reclaim-power")) out.push({
        id: "reclaim-power", name: "Reclaim Power", kind: "custom", cost: 1, traits: ["concentrate", "necromancer"],
        candidates: (fight, owner) => (thrallsOf(fight, owner).filter((t) => t.spec.hp === 1 && distance(owner, t) <= 60).length >= 2 && (owner.hp < owner.maxHp * 0.5 || (has("power-hungry") && owner.focus === 0)) ? [{ targets: [owner] }] : []),
        score: (fight, owner) => Math.min(owner.maxHp - owner.hp, 3 * L) * 0.6 + (has("power-hungry") && owner.focus === 0 ? 3 * threatPerAction(fight, owner) : 0),
        run: (fight, owner) => {
            const ts = thrallsOf(fight, owner).filter((t) => t.spec.hp === 1 && distance(owner, t) <= 60).slice(0, 3);
            for (const t of ts) destroyThrall(fight, owner, t, cfg);
            heal(fight, owner, owner, L * ts.length, "reclaim-power");
            if (has("power-hungry") && ts.length === 3) owner.focus = owner.focusMax;
        },
    });
    // amalgamate.json: two thralls fuse into a Large thrall, reach 10, + the level to its Strikes' damage.
    if (has("amalgamate")) out.push({
        id: "amalgamate", name: "Amalgamate", kind: "custom", cost: 1, traits: ["concentrate", "necromancer", "thrall"],
        candidates: (fight, owner) => {
            const ts = thrallsOf(fight, owner).filter((t) => t.spec.hp === 1 && !t.spec.amalgam && !t.spec.tendril && distance(owner, t) <= 30);
            return ts.length >= 3 && stateOf(owner).amalgam !== fight ? [{ targets: [ts[0]], pair: ts.slice(0, 2) }] : [];
        },
        score: (fight, owner) => 0.8 * threatPerAction(fight, owner),
        run: (fight, owner, choice) => {
            const at = { ...choice.pair[0].position };
            stateOf(owner).amalgam = fight;
            for (const t of choice.pair) destroyThrall(fight, owner, t, cfg);
            raiseThrall(fight, owner, cfg, at, { name: "Amalgamation", reach: 10, speed: 25, strikeBonus: L });
        },
    });
    // instant-army.json: once a day, thralls within 120 ft (ten here; see the header).
    if (has("instant-army")) out.push({
        id: "instant-army", name: "Instant Army", kind: "custom", cost: 1, frequency: { per: "day", max: 1 }, traits: ["necromancer", "thrall"],
        candidates: (fight, owner) => (fight.fightsLeft <= 1 || foesOf(fight, owner).length >= 3 ? [{ targets: [nearestFoe(fight, owner)].filter(Boolean) }] : []),
        score: (fight, owner) => 4 * threatPerAction(fight, owner),
        run: (fight, owner) => {
            const foes = foesOf(fight, owner);
            for (let i = 0; i < 10; i++) raiseThrall(fight, owner, cfg, spotToward(owner, foes[i % Math.max(1, foes.length)], 120));
        },
    });
    // ectoplasmic-aura.json: +1 circumstance AC to the necromancer and allies within 30 ft for 10 minutes.
    if (has("ectoplasmic-aura")) out.push({
        id: "ectoplasmic-aura", name: "Ectoplasmic Aura", kind: "buff", cost: 1, radius: 30, traits: ["necromancer"],
        effect: { slug: "ectoplasmic-aura", modifiers: [{ domains: ["ac"], value: 1, type: "circumstance" }], duration: { turns: 10, phase: "start" } },
    });
    // draining-strike.json (reaper): a Strike counting as two attacks; a hit spends a thrall within 10 ft for +1d6 spirit
    // (one more thrall and die at 10th and 18th) and heals that much.
    if (has("draining-strike") && cfg.weapon) {
        const n = L >= 18 ? 3 : L >= 10 ? 2 : 1;
        out.push({
            id: "draining-strike", name: "Draining Strike", kind: "custom", cost: 1, traits: ["necromancer"],
            candidates: (fight, owner) => foesOf(fight, owner).filter((f) => distance(owner, f) <= 5 && thrallsOf(fight, owner).some((t) => t.spec.hp === 1 && (distance(t, owner) <= 10 || distance(t, f) <= 10))).map((f) => ({ targets: [f] })),
            score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: cfg.weapon, targets: cand.targets }, state) + 0.6 * n * 3.5 * 2 - 0.3 * threatPerAction(fight, owner),
            run: (fight, owner, choice) => {
                const f = choice.targets[0];
                const r = strike(fight, owner, { action: { ...cfg.weapon, attacksCounted: 2, feature: "draining-strike" }, targets: [f] });
                if (!(r?.degree >= SUCCESS) || !isUp(f)) return;
                const spend = thrallsOf(fight, owner).filter((t) => t.spec.hp === 1 && (distance(t, owner) <= 10 || distance(t, f) <= 10)).slice(0, n);
                for (const t of spend) destroyThrall(fight, owner, t, cfg);
                const dealt = dealDamage(fight, { actor: owner, target: f, byType: new Map([["spirit", rollFormula(`${spend.length}d6`, fight.rng)]]), feature: "draining-strike" });
                heal(fight, owner, owner, dealt, "draining-strike");
            },
        });
    }
    // anatomical-quartering.json (16th): three actions, up to four Strikes at different targets, the penalty rising after all.
    if (has("anatomical-quartering") && cfg.weapon) out.push({
        id: "anatomical-quartering", name: "Anatomical Quartering", kind: "custom", cost: 3, traits: ["necromancer"],
        candidates: (fight, owner) => {
            const t = foesOf(fight, owner).filter((f) => withinReach(owner, f, cfg.weapon.reach ?? 5));
            return t.length >= 2 ? [{ targets: t.slice(0, 4) }] : [];
        },
        score: (fight, owner, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, owner, { action: cfg.weapon, targets: [t] }, state), 0),
        run: (fight, owner, choice) => {
            const at = owner.attacksMade;
            for (const t of choice.targets) if (isUp(t)) strike(fight, owner, { action: { ...cfg.weapon, feature: "anatomical-quartering" }, targets: [t] }, { attacksMade: at });
            owner.attacksMade = at + choice.targets.length;
        },
    });
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function necromancerPlugin(cfg) {
    const has = (s) => cfg.feats.has(s);
    const L = cfg.level;
    return {
        id: "necromancer",
        on: {
            encounterStart: ({ fight, owner }) => {
                const m = stateOf(owner);
                m.horde = null;
                m.thrallRound = -1;
                m.returnRound = -1;
                // instinctual-creation.json: two thralls beside the necromancer as initiative is rolled.
                if (has("instinctual-creation") && isUp(owner)) for (let i = 0; i < 2; i++) raiseThrall(fight, owner, cfg, owner.position);
            },
            turnStart: ({ fight, actor, owner }) => {
                const m = stateOf(owner);
                if (actor === owner) {
                    m.extraReturn = has("endless-return") ? fight.round : -1;
                    // sanguine-mastery.json: fast healing of half the level while a foe within 30 ft bleeds.
                    if (has("sanguine-mastery") && isUp(owner) && foesOf(fight, owner).some((f) => distance(owner, f) <= 30 && f.persistent.some((p) => p.type === "bleed"))) heal(fight, owner, owner, Math.floor(L / 2), "sanguine-mastery");
                    // consume-thrall.json (puppeteer): free, once a day, at 0 Focus Points with a thrall within 30 ft.
                    if (cfg.method === "puppeteer" && owner.focus === 0 && !(owner.dayUsed.get("consume-thrall") > 0)) {
                        const t = thrallsOf(fight, owner).find((x) => x.spec.hp === 1 && distance(owner, x) <= 30);
                        if (t) {
                            owner.dayUsed.set("consume-thrall", 1);
                            destroyThrall(fight, owner, t, cfg);
                            owner.focus += 1;
                        }
                    }
                    return;
                }
                // zombie-horde.json: a foe starting its turn in the horde.
                const h = m.horde;
                if (h?.fight === fight && actor.side !== owner.side && isUp(actor) && distance(actor, h.position) <= 10) {
                    saveAction(fight, owner, { action: saveSpec("zombie-horde", "fortitude", { damage: [{ formula: `${h.rank}d4`, type: "bludgeoning" }] }), targets: [actor] });
                }
            },
            turnEnd: ({ fight, actor, owner }) => {
                // hallowed-earth.json and corrupted-ground.json (6th, 1 action): an unholy (or holy) creature that ends its turn within 10 feet takes spirit damage, and an unholy undead (a holy living one) more.
                if (actor.side !== owner.side && isUp(actor) && isUp(owner)) {
                    const step = 2 * (1 + Math.max(0, Math.floor((L - 6) / 4)));
                    for (const [slug, trait, more, type] of [["hallowed-earth", "unholy", "undead", "vitality"], ["corrupted-ground", "holy", "living", "void"]]) {
                        if (!owner.effects.some((e) => e.slug === slug) || !hasTrait(actor, trait) || distance(owner, actor) > 10) continue;
                        const byType = new Map([["spirit", step]]);
                        if (more === "living" ? !hasTrait(actor, "undead", "construct") : hasTrait(actor, more)) byType.set(type, step);
                        dealDamage(fight, { actor: owner, target: actor, byType, feature: slug });
                    }
                }
                // bloody-tendrils.json: a foe ending its turn within a tendril's reach.
                if (actor.side === owner.side || !isUp(actor)) return;
                if (thrallsOf(fight, owner).some((t) => t.spec.tendril && distance(t, actor) <= 10)) {
                    const n = 1 + Math.floor((cfg.cantripRank - 3) / 3);
                    saveAction(fight, owner, { action: saveSpec("bloody-tendrils", "reflex", { damage: [{ formula: `${n}d12`, type: "bludgeoning" }] }), targets: [actor] });
                }
            },
            actionStart: ({ fight, actor, action, owner }) => {
                // bone-burst.json (reaction): a foe beside a thrall moves, manipulates or shoots; the thrall bursts, (2/3/4)d10.
                if (!has("bone-burst") || actor.side === owner.side || owner.reactionUsed || !isUp(owner)) return;
                const traits = action.traits ?? [];
                if (!(traits.includes("move") || traits.includes("manipulate") || (action.kind === "strike" && (action.range ?? 0) > 0))) return;
                const t = thrallsOf(fight, owner).find((x) => x.spec.hp === 1 && distance(x, actor) <= 5 && distance(owner, x) <= 30);
                if (!t) return;
                owner.reactionUsed = true;
                destroyThrall(fight, owner, t, cfg);
                saveAction(fight, owner, { action: saveSpec("bone-burst", "reflex", { damage: [{ formula: `${L >= 18 ? 4 : L >= 12 ? 3 : 2}d10`, type: "piercing" }] }), targets: [actor] });
            },
            strike: ({ fight, actor, target, degree, owner }) => {
                // skeletal-lancers.json: a foe Striking within 10 ft of a lancer takes 5 piercing.
                if (actor.side !== owner.side && isUp(actor) && thrallsOf(fight, owner).some((t) => t.spec.lancer && distance(t, actor) <= 10)) {
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["piercing", 5]]), feature: "skeletal-lancers" });
                }
                // bind-heroic-spirit.json: the necromancer's critical hit raises a thrall beside its target.
                if (actor === owner && degree === CRITICAL_SUCCESS && owner.effects.some((e) => e.slug === "bind-heroic-spirit") && target) raiseThrall(fight, owner, cfg, target.position);
            },
            beforeDamage: ({ fight, target, hit, physical, byType, owner }) => {
                if (target !== owner) return;
                let r = 0;
                let label = null;
                // body-shield.json (reaction): a thrall beside the necromancer takes the blow's edge — resistance of the level.
                if (has("body-shield") && physical && !owner.reactionUsed) {
                    const t = thrallsOf(fight, owner).find((x) => x.spec.hp === 1 && distance(x, owner) <= 5);
                    if (t) {
                        owner.reactionUsed = true;
                        destroyThrall(fight, owner, t, cfg);
                        r = Math.max(r, L);
                        label = "body-shield";
                    }
                }
                // void-siphon.json (4th, reaction): void damage to the living necromancer meets resistance of the level and leaves temporary Hit Points of the level for a round.
                if (has("void-siphon-necromancer") && hit.amount > 0 && byType?.has("void") && !owner.reactionUsed) {
                    owner.reactionUsed = true;
                    r = Math.max(r, L);
                    label = "void-siphon";
                    owner.temp = Math.max(owner.temp, L);
                }
                // become-as-spirit.json: half the level against everything for a round after a thrall falls.
                if (has("become-as-spirit") && stateOf(owner).spiritRound >= fight.round - 1) [r, label] = r >= Math.floor(L / 2) ? [r, label] : [Math.floor(L / 2), "become-as-spirit"];
                // reinforced-skeleton.json: half the level to fire (the benchmark's energy) and slashing.
                if (has("reinforced-skeleton") && Math.floor(L / 2) > r) [r, label] = [Math.floor(L / 2), "reinforced-skeleton"];
                if (!r) return;
                const prevented = Math.min(hit.amount, r);
                hit.amount -= prevented;
                fight.telemetry.add(owner.seat, "mitigated", prevented, label);
            },
            died: ({ fight, target, owner }) => {
                if (!target) return;
                if (target.spec.thrall && target.spec.companionOf === owner.id) {
                    // Blood's thrall enhancement: ceil(level / 4) Hit Points back as a thrall falls.
                    if (cfg.fascination === "blood" && isUp(owner)) heal(fight, owner, owner, Math.ceil(L / 4), "blood");
                    if (has("become-as-spirit")) stateOf(owner).spiritRound = fight.round;
                    // thick-skin.json: the first thrall each round sickens adjacent foes on a failed Fortitude save.
                    if (has("thick-skin") && stateOf(owner).thickRound !== fight.round) {
                        stateOf(owner).thickRound = fight.round;
                        const near = foesOf(fight, owner).filter((f) => distance(owner, f) <= 5);
                        if (near.length) saveAction(fight, owner, { action: saveSpec("thick-skin", "fortitude", { basic: false, effects: { failure: [cond("sickened", 1)], criticalFailure: [cond("sickened", 1)] } }), targets: near });
                    }
                    // sanguine-mastery.json: a falling thrall bleeds a creature beside it for 1.
                    if (has("sanguine-mastery")) {
                        const f = foesOf(fight, owner).find((x) => distance(x, target) <= 5);
                        if (f) f.persistent.push({ formula: "1", type: "bleed", source: owner.id, feature: "sanguine-mastery" });
                    }
                    return;
                }
                // inevitable-return.json (3rd, reaction): an enemy dying within 60 ft rises as a thrall.
                if (target.side !== owner.side && L >= 3 && isUp(owner) && distance(owner, target) <= 60) {
                    const m = stateOf(owner);
                    if (m.extraReturn === fight.round) m.extraReturn = -1;
                    else if (!owner.reactionUsed) owner.reactionUsed = true;
                    else return;
                    raiseThrall(fight, owner, cfg, target.position);
                }
            },
            downed: ({ fight, target, actor, owner }) => {
                // final-spite.json: the creature that drops the necromancer or an ally within 30 ft takes 4d4 persistent poison.
                if (has("final-spite") && actor && actor.side !== owner.side && target.side === owner.side && !target.spec.thrall && distance(owner, target) <= 30 && !(owner.used.get("final-spite") > 0)) {
                    owner.used.set("final-spite", 1);
                    saveAction(fight, owner, { action: { id: "final-spite", feature: "final-spite", kind: "save", dc: "spell", save: "fortitude", basic: true, damage: [{ formula: "4d4", type: "poison", persistent: true }], area: { type: "single" } }, targets: [actor] });
                }
                // Thralls act only when commanded: with nobody left standing to command them, they fall with the party.
                if (target.side === owner.side && !fight.combatants.some((c) => c.side === owner.side && !c.spec.thrall && isUp(c))) {
                    for (const t of fight.combatants.filter((c) => c.spec.thrall && c.spec.companionOf === owner.id)) t.dead = true;
                }
            },
            encounterEnd: ({ fight, owner }) => {
                // Thralls last the fight; they are not the party's Hit Points.
                fight.combatants = fight.combatants.filter((c) => !(c.spec.thrall && c.spec.companionOf === owner.id));
            },
            rest: ({ owner }) => {
                if (owner.dead) return;
                // grave-spells.json: Refocusing with a thrall at hand restores 2 (the engine's rest gave 1); Grave Focus refills.
                owner.focus = has("grave-focus") ? owner.focusMax : Math.min(owner.focusMax, owner.focus + 1);
            },
        },
    };
}

/**
 * The reaper closes to its scythe: an approach is worth the Strike it opens (the greedy default prices a Stride below
 * any cantrip, which would leave a martial caster at range all fight).
 */
function reaperGate(weapon) {
    return (cand, { fight, actor, state }) => {
        if (cand.action.kind !== "stride" || !cand.approach || state.actionsLeft < 2) return undefined;
        const foe = cand.targets[0];
        return foe ? 0.9 * scoreOf(fight, actor, { action: weapon, targets: [foe] }, { actionsLeft: state.actionsLeft - 1, attacksMade: state.attacksMade }) : undefined;
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The build                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

const ARMOR = {
    puppeteer: [{ name: "explorer's clothing", category: "unarmored", item: 0, dexCap: 5 }, { name: "leather armor", category: "light", item: 1, dexCap: 4 }, { name: "studded leather armor", category: "light", item: 2, dexCap: 3 }],
    reaper: [{ name: "studded leather armor", category: "light", item: 2, dexCap: 3 }, { name: "hide armor", category: "medium", item: 3, dexCap: 2 }, { name: "breastplate", category: "medium", item: 4, dexCap: 1 }],
};
const ATTRIBUTES = {
    puppeteer: { int: "key", dex: "high", con: "mid", wis: "low", str: "dump", cha: "dump" },
    reaper: { int: "key", str: "high", con: "mid", dex: "low", wis: "low", cha: "dump" },
};

function featsFor(level, method, picks) {
    const feats = new Set();
    let fascination = picks[1] ?? LINES[method][1];
    if (!FASCINATIONS.includes(fascination)) fascination = LINES[method][1];
    for (const [slot, def] of Object.entries(LINES[method])) {
        if (Number(slot) === 1 || Number(slot) > level) continue;
        const pick = picks[slot] ?? def;
        if (pick && pick !== "none") feats.add(pick);
    }
    return { feats, fascination };
}

export function build(level, { subclass = meta.defaultSubclass, picks = {}, seat = "necromancer" } = {}) {
    const method = LINES[subclass] ? subclass : meta.defaultSubclass;
    const { feats, fascination } = featsFor(level, method, picks);
    const attributes = ATTRIBUTES[method];
    const probe = chassisFor(CLS, { level, key: "int", attributes });
    const armor = bestArmor(ARMOR[method], probe.attr.dex);
    const overrides = {
        spell: { 1: 1, 7: 2, 15: 3, 19: 4 },
        fortitude: { 1: 2, 11: 3, 17: 4 },
        will: { 1: 1, 3: 2 },
        ...(method === "reaper" ? { weapon: { 1: 1, 11: 2 }, armor: { 1: 1, 13: 2 } } : {}),
    };
    const c = chassisFor(CLS, { level, key: "int", attributes, spellAttribute: "int", armor: { category: armor.category, item: armor.item, dexCap: armor.dexCap }, weapon: { category: "simple" }, overrides });
    const top = Math.min(9, highestRank(level));
    const cr = cantripRank(level);
    const cfg = { level, method, fascination, feats, spellAttack: c.spellAttack, cantripRank: cr };

    // equipment/scythe.json: martial, 1d10 slashing, deadly d10, trip, two-hand (the reaper).
    const weapon = method === "reaper" ? weaponStrike(c, { id: "scythe", name: "Scythe", die: "d10", type: "slashing", traits: ["deadly-d10", "trip", "two-hand"] }) : null;
    cfg.weapon = weapon;

    const slots = necromancerSlots(level, feats);
    const plan = [];
    for (let r = 1; r <= top; r++) {
        const line = [...OCCULT[r]];
        if (feats.has("expanded-necromancy") && EXPANDED[r]) line.splice(1, 0, EXPANDED[r]);
        plan.push({ rank: r, spells: fill(line, slots[r]) });
    }
    if (slots[10]) plan.push({ rank: 10, spells: fill(OCCULT[10], slots[10]) });
    const spells = [
        castSpell("void-warp", c, { rank: cr }),
        castSpell("telekinetic-projectile", c, { rank: cr }),
        castSpell("daze", c, { rank: cr }),
        ...preparedSlots(c, plan).map((a) => (a.slug === "spiritual-torrent" ? { ...a, damage: a.damage.map((d) => ({ ...d, type: "void" })) } : a)),
    ];

    const focus = Math.min(3, 2 + GRAVE_FEATS.filter((f) => feats.has(f)).length);
    const K = { stateOf, thrallsOf, raiseThrall, destroyThrall, saveSpec };
    const grave = graveSpells(cfg);
    const actions = [
        ...(weapon ? [weapon] : []),
        createThrall(cfg), commandThrall(), thrallCharge(cfg),
        ...grave, ...(feats.has("infuse-void") ? infused(grave, cr, new Set(["necrotic-bomb", "bone-spear", "deathly-scream", "bony-barrage"])) : []),
        ...featActions(cfg), ...extraActions(K, cfg),
        ...withShapes(spells, feats, { top }), ...(feats.has("vampiric-spell") ? vampiric(spells) : []),
    ];
    // The feats of extras.mjs that answer something, or leave something behind.
    const WATCHES = ["vampiric-spell", "collateral-reinforcement", "infuse-void", "poison-drinker", "blossoming-gore", "blood-pool", "desperate-revival", "temporary-possession", "dread-mosquito-storm", "reanimate-foe", "desperate-surge"];
    const saveAdjustments = {
        ...(level >= 11 ? { fortitude: { success: "to-critical-success", ...(level >= 17 ? { criticalFailure: "to-failure" } : {}) } } : {}),
    };
    const standing = feats.has("final-union") ? [{ slug: "final-union", feature: "final-union", modifiers: [{ domains: ["attack", "saving-throw"], value: 2, type: "status" }] }] : [];
    const hp = c.hp + (feats.has("thick-skin") ? level : 0);
    const coverage = coverageOf(meta, [...classFeatureSlugs(CLS, level), method, fascination, ...feats]);
    // hallowed-earth.json / corrupted-ground.json: a 1-action aura that lasts the fight; worth the damage the foes of that sanctity take standing near.
    const auras = [];
    for (const [slug, trait] of [["hallowed-earth", "unholy"], ["corrupted-ground", "holy"]]) {
        if (!feats.has(slug)) continue;
        const step = 2 * (1 + Math.max(0, Math.floor((level - 6) / 4)));
        auras.push({
            id: slug, kind: "custom", cost: 1, traits: ["necromancer"], feature: slug,
            candidates: (fight, actor) => (actor.effects.some((e) => e.slug === slug) ? [] : foesOf(fight, actor).some((f) => isUp(f) && hasTrait(f, trait)) ? [{ targets: [actor] }] : []),
            score: (fight, actor) => 2 * step * 1.5 * foesOf(fight, actor).filter((f) => isUp(f) && hasTrait(f, trait)).length,
            run: (fight, actor) => addEffect(actor, { slug, feature: slug }, actor.id),
        });
    }
    // conjurer-of-corpses.json (6th): the summon undead spell, at the top two ranks it has slots for.
    const summons = [];
    if (feats.has("conjurer-of-corpses")) {
        for (const r of [top, top - 1].filter((x) => x >= 1 && slots[x] > 0)) summons.push(summonSpell({ id: `summon-undead-${r}`, name: "Summon Undead", rank: r, traits: ["undead"], feature: "conjurer-of-corpses" }));
        if (summons.length) summons.push(sustainSummon());
    }
    return {
        id: seat, name: `Necromancer (${method}, ${fascination})`, side: "party", level,
        ...(method === "puppeteer" ? { formation: "back" } : {}),
        hp, ac: c.ac, speed: 25 + (feats.has("reinforced-skeleton") ? 5 : 0), perception: c.perception, saves: c.saves,
        tradition: "occult", spellDC: c.spellDC, classDC: c.classDC,
        skills: { occultism: skillModifier(c.attr.int, primarySkill(level), level), ...(feats.has("desperate-surge") ? { "desperate-surge": c.spellAttack } : {}) },
        saveAdjustments,
        ...(standing.length ? { standing } : {}),
        reaperWeapon: weapon,
        resources: { slots, focus },
        actions: [...actions, ...summons, ...auras],
        ...(feats.has("effortless-concentration") ? { freeSustain: EFFORTLESS } : {}),
        policy: casterPolicy(method === "reaper" ? reaperGate(weapon) : undefined),
        plugins: [necromancerPlugin(cfg), ...(WATCHES.some((f) => feats.has(f)) ? [extraPlugin(K, cfg)] : []), casterPlugin({ feats, label: "necromancer" }), ...(summons.length ? [summonPlugin()] : [])],
        coverage,
        notes: { method, fascination, armor: armor.name, feats: [...feats] },
    };
}

