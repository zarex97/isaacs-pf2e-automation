/**
 * Spell tables and spellcasting shared by the sorcerer, oracle, witch and psychic (Simulator expansion 3b, #131). It
 * builds on wizard.mjs's caster helpers (castSpell, the HAND spells, spellshapes, the caster policy and plugin) and adds
 * what those four need beyond a wizard's:
 *
 *   - spontaneousSlots(level, { per, first })  the sorcerer's and oracle's table (3 at 1st, 4 a rank, 3 of a new rank)
 *     and the psychic's (1 at 1st, 2 a rank, 1 of a new rank);
 *   - spellAt(slug, c, opts)  castSpell plus the spells it cannot read (bless, harm's 2-action cast) and corrections
 *     read from the spell text in `packs/pf2e/spells/`;
 *   - the four traditions' role tables (`{ blast, control, buff, heal }` per rank), the guides' picks the engine plays;
 *   - repertoireActions(...)  a spontaneous repertoire from a role table, with a Subclass's granted spells first;
 *   - withPotency(action, rank)  Sorcerous Potency's status bonus to a slot spell's initial damage or healing;
 *   - oneAlly(...)  a single-ally buff, valued as the engine values a buff.
 */
import { addDice } from "../extract.mjs";
import { addEffect } from "../rules/conditions.mjs";
import { alliesOf, distance, foesOf, isUp } from "../engine/state.mjs";
import { scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { autoHit, castSpell, cond, lineFor, ONE_MINUTE, rounds } from "./wizard.mjs";
import { spell } from "./paizo.mjs";

/**
 * Spontaneous slots by rank. Sorcerer and oracle (class-features/sorcerer-spellcasting.json, oracle-spellcasting.json:
 * "Each day, you can cast up to three 1st-rank spells"; the iconics' entries in packs/pf2e/iconics read 4 a rank, 3 of a
 * rank gained at this odd level): `{ per: 4, first: 3 }`. Psychic (journals/classes.json, Psychic Spells per Day: 1 at
 * 1st, 2 a rank, 1 of a new rank): `{ per: 2, first: 1 }`. The 10th rank is the caller's (one slot at 19th).
 */
export function spontaneousSlots(level, { per = 4, first = 3 } = {}) {
    const top = Math.min(9, Math.ceil(level / 2));
    const slots = {};
    for (let r = 1; r <= top; r++) slots[r] = r === top && level % 2 === 1 ? (r === 1 ? first : per - 1) : per;
    return slots;
}

/**
 * A single-ally buff (diabolic edict, stoke the heart): the best ally in range, valued as the engine values a buff.
 * `sustain` makes it a sustained spell (engine/sustain.mjs): the buff lasts while it is Sustained.
 */
export function oneAlly({ id, name, cost = 1, rank, range = 30, traits = ["concentrate", "manipulate"], effect, resource, worth, self = false, sustain }) {
    return {
        id, name, kind: "custom", cost, rank, range, traits, spell: true, ...(resource ? { resource } : {}), ...(sustain ? { sustain } : {}),
        candidates: (fight, actor) => alliesOf(fight, actor)
            .filter((a) => isUp(a) && (self || a !== actor) && distance(actor, a) <= range && !a.effects.some((e) => e.slug === effect.slug))
            .map((a) => ({ targets: [a] })),
        score: (fight, actor, cand) => (worth ? worth(fight, actor, cand.targets[0]) : scoreOf(fight, actor, { action: { kind: "buff", effect, sustain }, targets: cand.targets })),
        run: (fight, actor, choice) => {
            for (const t of choice.targets) addEffect(t, { feature: id, ...effect, expiry: { of: actor.id, phase: "start", turns: effect.duration?.turns ?? 1 } }, actor.id);
        },
    };
}

/**
 * Hit-point worth of a timed penalty on foes, for the policy (the greedy scorer reads an effect as 0). A −1 to a save
 * is about a twentieth of the caster's next save spell; a −1 to AC about a twentieth of the party's Strikes at it.
 */
export function penaltyWorth(fight, actor, targets, { save = 0, ac = 0, turns = 1 }) {
    let total = 0;
    const horizon = Math.min(3, turns);
    for (const t of targets) {
        if (!isUp(t)) continue;
        if (save) total += save * 0.05 * 2 * threatPerAction(fight, actor) * horizon;
        if (ac) {
            const hitters = alliesOf(fight, actor).filter((a) => isUp(a) && a.spec.actions.some((x) => x.kind === "strike"));
            total += ac * 0.05 * hitters.reduce((s, a) => s + 2 * threatPerAction(fight, a), 0) * horizon / Math.max(1, foesOf(fight, actor).length);
        }
    }
    return total;
}

/** Spells castSpell cannot read, written from their text. Each returns an action spec at `rank`. */
const EXTRA = {
    // spells/rank-1/bless.json: +1 status to attack rolls in a 15-ft emanation for 1 minute; once a round a Sustain grows
    // it 10 ft (engine/sustain.mjs: a fixed duration, so unsustained it stays as it is). A caster at the back reaches the
    // front line, 25 ft off, with one Sustain; the cast is valued with half of what that Sustain would add.
    bless: (rank) => {
        const effect = { slug: "bless", modifiers: [{ domains: ["attack"], value: 1, type: "status" }], duration: rounds(ONE_MINUTE) };
        const fresh = (fight, actor, radius) => alliesOf(fight, actor).filter((a) => isUp(a) && distance(actor, a) <= radius && !a.effects.some((e) => e.slug === "bless"));
        const worth = (fight, actor, targets) => (targets.length ? scoreOf(fight, actor, { action: { kind: "buff", effect }, targets }) : 0);
        const cover = (fight, actor, radius) => {
            for (const t of fresh(fight, actor, radius)) addEffect(t, { feature: "bless", ...effect, expiry: { of: actor.id, phase: "start", turns: ONE_MINUTE } }, actor.id);
        };
        return {
            id: "bless", name: "Bless", kind: "custom", cost: 2, rank, traits: ["aura", "concentrate", "manipulate"], effect,
            candidates: (fight, actor) => (actor.sustaining.some((e) => e.action.slug === "bless") ? [] : [{ targets: fresh(fight, actor, 15) }]),
            score: (fight, actor, cand) => {
                const now = cand.targets;
                return worth(fight, actor, now) + 0.5 * worth(fight, actor, fresh(fight, actor, 25).filter((a) => !now.includes(a)));
            },
            run: (fight, actor) => cover(fight, actor, 15),
            sustain: {
                optional: true, max: ONE_MINUTE,
                onSustain: (fight, actor, entry) => {
                    entry.data.radius = (entry.data.radius ?? 15) + 10;
                    cover(fight, actor, entry.data.radius);
                },
                value: (fight, actor, entry) => worth(fight, actor, fresh(fight, actor, (entry.data.radius ?? 15) + 10)),
            },
        };
    },
    // spells/rank-1/harm.json, two actions: 30 ft, 1d8 void a rank to a living creature, basic Fortitude.
    harm: (rank, c) => ({ ...spell("harm", { rank, dc: c.spellDC, attack: c.spellAttack, as: "damage" }), cost: 2, range: 30, area: { type: "single" } }),
};

/** Corrections to what castSpell reads, from the spell text. */
const FIX = {
    // spells/rank-4/divine-wrath.json: basic Fortitude; sickened 1 on a failure, and slowed 1 while sickened on a critical
    // failure (read as 2 rounds).
    "divine-wrath": () => ({ basic: true, effects: { failure: [cond("sickened", 1)], criticalFailure: [cond("sickened", 1), cond("slowed", 1, 2)] } }),
    // spells/rank-7/divine-decree.json: success halves; enfeebled 1 / 2 for 1 minute (the banishment and the 10th-level
    // paralysis are not modelled: no benchmark creature is that low or off its plane).
    "divine-decree": () => ({ basic: true, effects: { failure: [cond("enfeebled", 1, ONE_MINUTE)], criticalFailure: [cond("enfeebled", 2, ONE_MINUTE)] } }),
    // spells/rank-9/wails-of-the-damned.json: a success still takes full damage, a failure drained (not in the engine);
    // read as a basic save, which undersells its success.
    "wails-of-the-damned": () => ({ basic: true }),
    // spells/rank-7/volcanic-eruption.json: encased creatures are clumsy 1 (and −10 ft) until they Escape; read as a basic
    // save with clumsy 1 for 1 minute on a failure.
    "volcanic-eruption": () => ({ basic: true, effects: { failure: [cond("clumsy", 1, ONE_MINUTE)], criticalFailure: [cond("clumsy", 1, ONE_MINUTE)] } }),
    // spells/rank-5/divine-immolation.json: (rank − 3)d6 persistent fire on a failure, doubled on a critical failure.
    "divine-immolation": (r, a) => ({ damage: [...a.damage, { formula: `${r - 3}d6`, type: "fire", persistent: true }] }),
    // spells/rank-9/implosion.json: basic Fortitude; Sustained, a new target each round (wizard.mjs SUSTAINED).
    implosion: () => ({ basic: true }),
};

/**
 * One spell as an action at `rank` (see castSpell), with the extra spells and corrections above. Heal is cast with two
 * actions at 30 ft (+8 a rank, spells/rank-1/heal.json).
 */
export function spellAt(slug, c, { rank, slot = null, focus = false, copies = 0 } = {}) {
    if (slug === "heal") return castSpell("heal", c, { rank, slot, focus, copies, cost: 2, bonus: 8 * rank });
    if (EXTRA[slug]) {
        const base = EXTRA[slug](rank, c);
        const a = { ...base, id: `${slug}-${rank}`, rank, spell: true, slug, lasting: !!base.effect?.duration };
        if (slot) a.resource = { slot };
        if (focus) a.resource = { focus: 1 };
        if (!slot && !focus) a.cantrip = true;
        if (copies) a.frequency = { per: "day", max: copies };
        return a;
    }
    const a = castSpell(slug, c, { rank, slot, focus, copies });
    return FIX[slug] ? { ...a, ...FIX[slug](rank, a) } : a;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The four traditions' role tables                                                                 */
/* ------------------------------------------------------------------------------------------------ */

/**
 * By rank and role, the spells the guides rate highest that the engine plays (a lower-rank spell heightened into a
 * rank where a guide keeps it as a signature spell). Sources are each class file's header.
 */
export const TRADITIONS = {
    // Gortle's remaster sorcerer guide and RPGBOT's remastered arcane list: force barrage, fireball, slow, haste,
    // chain lightning, disintegrate, eclipse burst, falling stars.
    arcane: {
        1: { blast: ["force-barrage", "breathe-fire"], control: ["fear"] },
        2: { blast: ["acid-grip", "breathe-fire"], control: ["fear"] },
        3: { blast: ["fireball", "lightning-bolt"], control: ["slow"], buff: ["haste"] },
        4: { blast: ["fireball", "vision-of-death"], control: ["slow"], buff: ["haste"] },
        5: { blast: ["howling-blizzard", "fireball"], control: ["slow"], buff: ["haste"] },
        6: { blast: ["chain-lightning", "disintegrate"], control: ["slow"], buff: ["haste"] },
        7: { blast: ["eclipse-burst", "chain-lightning"], control: ["slow"], buff: ["haste"] },
        8: { blast: ["arctic-rift", "desiccate"], control: ["slow"], buff: ["haste"] },
        9: { blast: ["falling-stars", "massacre"], control: ["slow"], buff: ["haste"] },
        10: { blast: ["cataclysm"] },
    },
    // Gortle's primal picks (fireball, haste, chain lightning) and the druid spec's primal line.
    primal: {
        1: { blast: ["thunderstrike", "breathe-fire"], control: ["fear"], heal: ["heal"] },
        2: { blast: ["sudden-blight", "thunderstrike"], control: ["fear"], heal: ["heal"] },
        3: { blast: ["fireball", "lightning-bolt"], control: ["slow"], buff: ["haste"], heal: ["heal"] },
        4: { blast: ["fireball", "hydraulic-torrent"], control: ["slow"], buff: ["haste"], heal: ["heal"] },
        5: { blast: ["howling-blizzard", "fireball"], control: ["slow"], buff: ["haste"], heal: ["heal"] },
        6: { blast: ["chain-lightning", "howling-blizzard"], control: ["slow"], buff: ["haste"], heal: ["heal"] },
        7: { blast: ["volcanic-eruption", "chain-lightning"], control: ["slow"], buff: ["haste"], heal: ["heal"] },
        8: { blast: ["arctic-rift", "desiccate"], control: ["slow"], buff: ["haste"], heal: ["heal"] },
        9: { blast: ["falling-stars", "chain-lightning"], control: ["slow"], buff: ["haste"], heal: ["heal"] },
        10: { blast: ["cataclysm"] },
    },
    // blammit's remaster oracle guide (bless, fear, divine wrath, divine immolation, divine decree, wails of the damned;
    // heal the easy signature spell) and Gortle's divine picks.
    divine: {
        1: { heal: ["heal"], blast: ["harm"], control: ["fear"], buff: ["bless"] },
        2: { heal: ["heal"], blast: ["sudden-blight", "noise-blast"], control: ["fear"], buff: ["bless"] },
        3: { heal: ["heal"], blast: ["chilling-darkness", "sudden-blight"], control: ["fear"], buff: ["heroism"] },
        4: { heal: ["heal"], blast: ["divine-wrath", "chilling-darkness"], control: ["fear"], buff: ["heroism"] },
        5: { heal: ["heal"], blast: ["divine-immolation", "divine-wrath"], control: ["fear"], buff: ["heroism"] },
        6: { heal: ["heal"], blast: ["vampiric-exsanguination", "spirit-blast"], control: ["fear"], buff: ["heroism"] },
        7: { heal: ["heal"], blast: ["divine-decree", "eclipse-burst"], control: ["fear"], buff: ["heroism"] },
        8: { heal: ["heal"], blast: ["divine-armageddon", "divine-decree"], control: ["fear"], buff: ["heroism"] },
        9: { heal: ["heal"], blast: ["wails-of-the-damned", "divine-armageddon"], control: ["fear"], buff: ["heroism"] },
        10: { heal: ["revival"] },
    },
    // blammit's occult ratings (slow, vision of death, synesthesia, vampiric exsanguination, phantasmagoria) and the bard
    // spec's occult line.
    occult: {
        1: { control: ["fear", "befuddle"], blast: ["force-barrage", "phantom-pain"], heal: ["soothe"] },
        2: { blast: ["noise-blast", "vomit-swarm"], control: ["fear"], heal: ["soothe"] },
        3: { control: ["slow", "fear"], blast: ["noise-blast", "vomit-swarm"], buff: ["haste", "heroism"], heal: ["soothe"] },
        4: { control: ["slow", "fear"], blast: ["vision-of-death", "vomit-swarm"], buff: ["haste"], heal: ["soothe"] },
        5: { control: ["synesthesia", "slow"], blast: ["vision-of-death", "synaptic-pulse"], buff: ["haste"], heal: ["soothe"] },
        6: { control: ["slow", "synesthesia"], blast: ["phantasmal-calamity", "vampiric-exsanguination"], buff: ["heroism"], heal: ["soothe"] },
        7: { control: ["slow", "synesthesia"], blast: ["visions-of-danger", "phantasmal-calamity"], buff: ["haste"], heal: ["soothe"] },
        8: { control: ["slow", "synesthesia"], blast: ["canticle-of-everlasting-grief", "spirit-song"], buff: ["haste"], heal: ["soothe"] },
        9: { control: ["synesthesia", "slow"], blast: ["phantasmagoria", "wails-of-the-damned"], buff: ["heroism"], heal: ["soothe"] },
        10: { blast: ["shadow-army"] },
    },
};

/** Cantrips by tradition: the guides' damage cantrips the engine plays (electric arc, needle darts, daze, divine lance). */
export const CANTRIPS = {
    arcane: ["electric-arc", "telekinetic-projectile", "needle-darts"],
    primal: ["electric-arc", "needle-darts", "frostbite"],
    divine: ["divine-lance", "void-warp", "needle-darts"],
    occult: ["telekinetic-projectile", "needle-darts", "daze"],
};

/**
 * Sorcerous Potency (class-features/sorcerous-potency.json): a spell cast from a slot that deals damage or restores Hit
 * Points gains a status bonus equal to its rank, once per creature, to its initial damage or healing only.
 */
export function withPotency(action, rank) {
    if (action.kind === "heal") return { ...action, formula: addDice(action.formula, String(rank)) };
    if (!Array.isArray(action.damage) || !action.damage.length) return action;
    const i = action.damage.findIndex((d) => !d.persistent);
    if (i < 0) return action;
    const damage = action.damage.map((d, k) => (k === i ? { ...d, formula: addDice(d.formula, String(rank)) } : d));
    return { ...action, damage };
}

/** Force barrage (spells/rank-1/force-barrage.json) with a flat bonus once per cast (Sorcerous Potency). */
export function forceBarrageAt(rank, { slot = null, bonus = 0, id = `force-barrage-${rank}` } = {}) {
    const per = 1 + Math.floor((rank - 1) / 2);
    return [1, 2, 3].map((n) => autoHit({
        id, name: `Force Barrage (${n})`, formula: `${n * per}d4+${n * per + bonus}`, cost: n, range: 120, rank,
        resource: slot ? { slot } : undefined,
    })).map((a) => ({ ...a, slug: "force-barrage" }));
}

/**
 * A spontaneous repertoire's actions: for each rank up to `top`, `granted[rank]` (the Subclass's own spells, flagged
 * `granted`) and then the role table's line in the Subclass's order of preference, `size(rank)` spells in all. Every
 * spell casts from a slot of its rank; `potency` adds Sorcerous Potency. `granted` slugs heightened into higher ranks
 * (a signature spell) appear in those ranks' `granted` too.
 */
export function repertoireActions(c, table, prefer, { top, size = () => 5, granted = {}, potency = false } = {}) {
    const out = [];
    const grantedSlugs = new Set(Object.values(granted).flat());
    for (let r = 1; r <= Math.min(9, top); r++) {
        const line = [...new Set([...(granted[r] ?? []), ...lineFor(table, prefer, r)])].slice(0, Math.max(size(r), (granted[r] ?? []).length));
        for (const slug of line) out.push(...castable(slug, c, r, potency, grantedSlugs.has(slug)));
    }
    return out;
}

/** The actions for one repertoire spell at a rank. */
export function castable(slug, c, r, potency = false, granted = false) {
    const mark = (a) => ({ ...a, ...(granted ? { granted: true } : {}) });
    if (slug === "force-barrage") return forceBarrageAt(r, { slot: r, bonus: potency ? r : 0 }).map(mark);
    const a = spellAt(slug, c, { rank: r, slot: r });
    return [mark(potency ? withPotency(a, r) : a)];
}
