/**
 * Druid (Player Core): a prepared primal caster, blaster and back-up healer, in hide armour with a shield.
 *
 * Read from pf2e's packs (`../pf2e-14-dev/packs/pf2e/`):
 *   - class-features/druid-spellcasting.json — two 1st-rank slots and five cantrips at 1st, the full-caster table;
 *   - class-features/druidic-order.json — the seven orders it lists (animal, flame, leaf, stone, storm, untamed, wave:
 *     `animal-order.json` … `wave-order.json`), each an order spell (a focus spell, pool of 1) and a 1st-level feat;
 *   - class-features/shield-block.json — Shield Block at 1st, so a shield (a sturdy one on the shieldHardness curve);
 *   - classes/druid.json via sim/data/paizo-classes.json — medium armour trained (expert 13), spellcasting expert 7 /
 *     master 15 / legendary 19, Wild Willpower 11; Primal Hierophant's 10th-rank slot at 19 (fullCasterSlots gives it).
 *
 * Orders, as modelled:
 *   storm   — Tempest Surge (spells/focus/tempest-surge.json); Wind Caller (feats, 8th) adds Stormwind Flight, a second
 *             focus point. The Default.
 *   flame   — Wildfire (spells/focus/wildfire.json), read as one Reflex save against its persistent fire.
 *   stone   — Crushing Ground (spells/focus/crushing-ground.json).
 *   leaf    — Cornucopia (spells/focus/cornucopia.json), cast in each rest for (rank)×(1d6+4) Hit Points.
 *   untamed — Untamed Form (feats/class/druid/level-1/untamed-form.json, spells/focus/untamed-form.json): Animal Form
 *             (bear) from 3rd, Dinosaur Form (tyrannosaurus, Ferocious Shape at 8th) once its 7th rank is better.
 *   animal  — an animal companion (bear), Commanded for 1 action; mature at 4th, savage at 8th.
 *   wave    — Rising Surf is movement only; nothing in a fight.
 *
 * Prepared slots follow the Default line: one heal per rank, the rest primal blasts (thunderstrike, breathe fire,
 * lightning bolt, fireball, howling blizzard, chain lightning, sunburst, arctic rift, falling stars, cataclysm) and
 * slow; electric arc and ignition as cantrips.
 */
import { addEffect } from "../rules/conditions.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { heal, strike } from "../engine/actions.mjs";
import { strikeEV } from "../engine/ev.mjs";
import { distance, foesOf, isUp } from "../engine/state.mjs";
import { cantripRank, chassisFor, fullCasterSlots, highestRank, primarySkill, saveAdjustmentsAt, shieldHardness, skillModifier } from "./paizo.mjs";
import { castSpell, casterPolicy, fill, preparedSlots } from "./wizard.mjs";

export const meta = {
    id: "druid",
    catalogue: { class: "druid" }, name: "Druid",
    subclasses: ["animal", "flame", "leaf", "stone", "storm", "untamed", "wave"], defaultSubclass: "storm",
};

/** The regular slots' line per rank: a heal first, then the Player Core primal list's strongest blasts. */
const PRIMAL_LINE = {
    1: ["heal", "thunderstrike", "breathe-fire"],
    2: ["heal", "thunderstrike", "sudden-blight"],
    3: ["heal", "lightning-bolt", "fireball", "slow"],
    4: ["heal", "lightning-bolt", "fireball", "hydraulic-torrent"],
    5: ["heal", "howling-blizzard", "lightning-bolt"],
    6: ["heal", "chain-lightning", "howling-blizzard"],
    7: ["heal", "sunburst", "chain-lightning"],
    8: ["heal", "arctic-rift", "chain-lightning"],
    9: ["heal", "falling-stars", "chain-lightning"],
    10: ["cataclysm"],
};

/* ------------------------------------------------------------------------------------------------ */
/*  Untamed: battle forms                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The battle form Untamed Form gives at the focus rank. spells/rank-2/animal-form.json (bear: jaws 2d8 piercing, claw
 * 1d8 slashing agile), heightened 3rd/4th/5th; spells/rank-4/dinosaur-form.json (tyrannosaurus: jaws 1d12 piercing
 * deadly d12, tail 1d10), heightened 5th/7th, from Ferocious Shape (8th). The form's own attack modifier is used: the
 * druid's unarmed attack (trained, low Strength) never beats it, so untamed form's +2 status never applies.
 */
function battleForm(level, rank) {
    if (rank < 2) return null;                                       // 1st rank is Pest Form only
    if (level >= 8 && rank >= 7) {
        return { name: "tyrannosaurus", ac: 21 + level, temp: 25, attack: 25, reach: 20,
            strikes: [{ id: "jaws", die: "2d12", bonus: 15, type: "piercing", traits: ["deadly-d12"] }, { id: "tail", die: "2d10", bonus: 15, type: "bludgeoning" }] };
    }
    const r = Math.min(5, rank);
    const t = {
        2: { ac: 16 + level, temp: 5, attack: 9, bonus: 1, n: 1, reach: 5 },
        3: { ac: 17 + level, temp: 10, attack: 14, bonus: 5, n: 1, reach: 5 },
        4: { ac: 18 + level, temp: 15, attack: 16, bonus: 9, n: 1, reach: 10 },
        5: { ac: 18 + level, temp: 20, attack: 18, bonus: 7, n: 2, reach: 15 },
    }[r];
    return { name: "bear", ac: t.ac, temp: t.temp, attack: t.attack, reach: t.reach,
        strikes: [{ id: "jaws", die: `${2 * t.n}d8`, bonus: t.bonus, type: "piercing" }, { id: "claw", die: `${t.n}d8`, bonus: t.bonus, type: "slashing", traits: ["agile"] }] };
}

function untamed(level, baseAc) {
    const rank = cantripRank(level);
    const form = battleForm(level, rank);
    if (!form) return { actions: [], gate: null };
    const strikes = form.strikes.map((s) => ({
        id: `untamed-${s.id}`, name: `${form.name} ${s.id}`, kind: "strike", cost: 1, formOnly: true,
        attack: form.attack, damage: `${s.die}+${s.bonus}`, type: s.type, traits: ["unarmed", ...(s.traits ?? [])], reach: form.reach,
    }));
    const inForm = (actor) => actor.effects.some((e) => e.slug === "untamed-form");
    const transform = {
        id: "untamed-form", name: `Untamed Form (${form.name})`, kind: "custom", cost: 2, rank,
        traits: ["concentrate", "druid", "focus", "manipulate", "polymorph"], resource: { focus: 1 },
        candidates: (fight, actor) => (inForm(actor) || !foesOf(fight, actor).length ? [] : [{ targets: [actor] }]),
        // Worth about three rounds of the form's two Strikes against the nearest foe, since the form lasts the fight.
        score: (fight, actor) => {
            const foes = foesOf(fight, actor);
            const f = foes.reduce((a, b) => (distance(actor, a) <= distance(actor, b) ? a : b));
            return 3 * (strikeEV(fight, actor, strikes[0], f, { attacksMade: 0 }) + strikeEV(fight, actor, strikes[1], f, { attacksMade: 1 }));
        },
        run: (fight, actor) => {
            addEffect(actor, {
                slug: "untamed-form",
                // The battle form's AC replaces the druid's own (armour and shield included).
                modifiers: [{ domains: ["ac"], value: form.ac - baseAc, type: "untyped" }],
                expiry: { of: actor.id, phase: "start", turns: 10 },
            }, actor.id);
            actor.temp = Math.max(actor.temp, form.temp);
        },
    };
    // In a battle form the druid Strikes only with the form's attacks and cannot cast spells or raise a shield.
    const gate = (cand, ctx) => {
        const { actor } = ctx;
        const a = cand.action;
        if (a.formOnly) return inForm(actor) ? undefined : 0;
        // Out of form, the battle form's reach must not draw the druid into melee while a cantrip can reach a foe.
        if (!inForm(actor)) return cand.approach && foesOf(ctx.fight, actor).some((f) => distance(actor, f) <= 30) ? 0 : undefined;
        if (a.kind === "raise-shield" || a.resource?.slot || a.id === "untamed-form") return 0;
        if (["save", "heal"].includes(a.kind) || (a.kind === "strike" && !a.formOnly)) return 0;
        return undefined;
    };
    return { actions: [transform, ...strikes], gate };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Animal: a companion                                                                              */
/* ------------------------------------------------------------------------------------------------ */

/**
 * A bear companion (Player Core's animal companions, which the pf2e packs carry no chassis for — these numbers are the
 * book's as recalled, and the first thing to check if the animal order looks wrong): young Str +3, trained, jaws 1d8,
 * claw 1d6 agile; mature (Mature Animal Companion, 4th) +1 Str and two damage dice; savage (Incredible Companion, 8th)
 * +2 Str and +2 damage; expert in its attacks from 14th (Specialized Companion). Level is the druid's; no runes.
 *
 * The Simulator has no summons, so the companion is not a combatant: it Strikes through the druid, its damage filed
 * under the druid's seat, and foes never attack it. Its position is tracked (Speed 35) so it must close to attack.
 */
function companion(level) {
    const str = level >= 8 ? 6 : level >= 4 ? 4 : 3;
    const dice = level >= 4 ? 2 : 1;
    const flat = str + (level >= 8 ? 2 : 0);
    const prof = level + 2 * (level >= 14 ? 2 : 1);
    const actions = [
        { id: "companion-jaws", kind: "strike", attack: prof + str, damage: `${dice}d8+${flat}`, type: "piercing", traits: ["unarmed"], reach: 5 },
        { id: "companion-claw", kind: "strike", attack: prof + str, damage: `${dice}d6+${flat}`, type: "slashing", traits: ["unarmed", "agile"], reach: 5 },
    ];
    const SPEED = 35;

    /** The druid's companion for this fight, made on first use. */
    const pet = (fight, owner) => {
        const m = owner.memory;
        if (m.companionFight !== fight) {
            m.companionFight = fight;
            m.companion = {
                id: `${owner.id}:companion`, name: "Animal companion", side: owner.side, seat: owner.seat, level,
                spec: { id: `${owner.id}:companion`, side: owner.side, actions, ac: 10, saves: {} },
                hp: 1, maxHp: 1, temp: 0, position: owner.position, conditions: new Map(), effects: [], persistent: [],
                attacksMade: 0, reactionUsed: true, dead: false, memory: {}, used: new Map(), immuneTo: new Set(),
            };
        }
        return m.companion;
    };
    const nearest = (fight, owner, from) => {
        const foes = foesOf(fight, owner);
        return foes.length ? foes.reduce((a, b) => (Math.abs(a.position - from) <= Math.abs(b.position - from) ? a : b)) : null;
    };
    /** Spend `n` companion actions on `target`: Stride until adjacent, then Strike (jaws, then the agile claw). */
    const act = (fight, owner, target, n) => {
        const c = pet(fight, owner);
        for (let i = 0; i < n && target && isUp(target); i++) {
            const gap = target.position - c.position;
            if (Math.abs(gap) > 5) {
                c.position += Math.sign(gap) * Math.min(SPEED, Math.abs(gap) - 5);
                continue;
            }
            const a = c.attacksMade === 0 ? actions[0] : actions[1];
            strike(fight, c, { action: a, targets: [target] });
        }
    };
    /** Expected damage of `n` companion actions on `target`, for the policy. */
    const worth = (fight, owner, target, n) => {
        const c = pet(fight, owner);
        let pos = c.position;
        let made = c.attacksMade;
        let total = 0;
        for (let i = 0; i < n; i++) {
            if (Math.abs(target.position - pos) > 5) {
                pos += Math.sign(target.position - pos) * Math.min(SPEED, Math.abs(target.position - pos) - 5);
                continue;
            }
            total += strikeEV(fight, c, made === 0 ? actions[0] : actions[1], target, { attacksMade: made });
            made += 1;
        }
        return total;
    };
    const command = {
        id: "command-an-animal", name: "Command an Animal", kind: "custom", cost: 1, traits: ["auditory", "concentrate"],
        candidates: (fight, actor) => (actor.memory.commandedRound === fight.round ? [] : foesOf(fight, actor).map((f) => ({ targets: [f] }))),
        score: (fight, actor, cand) => worth(fight, actor, cand.targets[0], 2),
        run: (fight, actor, choice) => {
            actor.memory.commandedRound = fight.round;
            act(fight, actor, choice.targets[0], 2);
        },
    };
    const plugin = {
        id: "animal-companion",
        on: {
            encounterStart: ({ owner }) => {
                owner.memory.commandedRound = null;
            },
            turnStart: ({ fight, actor, owner }) => {
                if (actor === owner) pet(fight, owner).attacksMade = 0;
            },
            // Mature: uncommanded, it still takes 1 action on the druid's turn (Strike or Stride).
            turnEnd: ({ fight, actor, owner }) => {
                if (actor !== owner || level < 4 || owner.memory.commandedRound === fight.round || !isUp(owner)) return;
                act(fight, owner, nearest(fight, owner, pet(fight, owner).position), 1);
            },
        },
    };
    return { actions: [command], plugin };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Order spells                                                                                     */
/* ------------------------------------------------------------------------------------------------ */

/** The order's focus action at `rank`, or null. */
function orderSpell(order, c, rank) {
    switch (order) {
        case "storm": return castSpell("tempest-surge", c, { rank, focus: true });
        case "stone": return castSpell("crushing-ground", c, { rank, focus: true });
        // spells/focus/wildfire.json: a 10-ft burst of hazardous terrain for a sustained minute; a creature ending its turn
        // there fails a Reflex save or takes 1 persistent fire (+1 per 2 ranks). Read as one save on casting.
        case "flame": {
            const p = { type: "persistent", formula: String(1 + Math.floor((rank - 1) / 2)), damageType: "fire" };
            return {
                id: "wildfire", name: "Wildfire", kind: "save", cost: 2, rank, range: 30, dc: "spell", save: "reflex",
                traits: ["concentrate", "fire", "focus", "manipulate"], area: { type: "burst", size: 10 }, resource: { focus: 1 },
                effects: { failure: [p], criticalFailure: [p] },
            };
        }
        default: return null;
    }
}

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
                    heal(fight, owner, p, rollFormula("1d6+4", fight.rng));
                }
            },
        },
    };
}

export function build(level, { subclass = meta.defaultSubclass, seat = "druid" } = {}) {
    if (!meta.subclasses.includes(subclass)) throw new Error(`Unknown druidic order "${subclass}"; one of ${meta.subclasses.join(", ")}`);
    // Hide armour (equipment/hide-armor.json): +3 AC, Dex cap +2, Strength +2 or −5 ft Speed.
    const c = chassisFor("druid", {
        level, key: "wis",
        attributes: { wis: "key", con: "mid", dex: "mid", str: "low", int: "dump", cha: "dump" },
        armor: { category: "medium", item: 3, dexCap: 2 },
        weapon: { category: "simple" },
        spellAttribute: "wis",
    });
    const top = Math.min(9, highestRank(level));
    const slots = fullCasterSlots(level);
    const plan = [];
    for (let r = 1; r <= top; r++) plan.push({ rank: r, spells: fill(PRIMAL_LINE[r], slots[r]) });
    if (slots[10]) plan.push({ rank: 10, spells: fill(PRIMAL_LINE[10], slots[10]) });

    const cr = cantripRank(level);
    const actions = [
        castSpell("electric-arc", c, { rank: cr }),
        castSpell("ignition", c, { rank: cr }),
        ...preparedSlots(c, plan),
    ];
    const plugins = [];
    let gate = null;
    let focus = 1;
    const order = orderSpell(subclass, c, cr);
    if (order) actions.push(order);
    if (subclass === "storm" && level >= 8) focus = 2;              // Wind Caller: Stormwind Flight, a second order spell
    if (subclass === "leaf") plugins.push(cornucopia(cr));
    if (subclass === "untamed") {
        const u = untamed(level, c.ac);
        actions.push(...u.actions);
        gate = u.gate;
        focus = 2;                                                    // untamed shift + untamed form
    }
    if (subclass === "animal") {
        const a = companion(level);
        actions.push(...a.actions);
        plugins.push(a.plugin);
    }
    const shield = { ac: 2, hardness: shieldHardness(level) };
    return {
        id: seat, name: "Druid", side: "party", level, formation: "back",
        hp: c.hp, ac: c.ac, speed: c.attr.str >= 2 ? 25 : 20, perception: c.perception, saves: c.saves,
        spellDC: c.spellDC, classDC: c.classDC,
        skills: { nature: skillModifier(c.attr.wis, primarySkill(level), level), medicine: skillModifier(c.attr.wis, 1, level) },
        saveAdjustments: saveAdjustmentsAt("druid", level),
        shield,
        reactions: ["shield-block"],
        resources: { slots, focus },
        actions,
        policy: casterPolicy(gate ?? undefined),
        plugins,
    };
}

