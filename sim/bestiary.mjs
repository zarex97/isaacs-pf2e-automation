/**
 * The bestiary Roster (#153): benchmark encounters built from real pf2e creatures (`sim/data/bestiary.json`, written
 * by `build/sim-extract-bestiary.mjs`) instead of GM Core's synthetic archetypes.
 *
 * A creature plays what the engine can read: its Strikes (agile, reach, range, persistent damage, and Grab, Knockdown
 * and Push on a hit), its spells through the classes' own spell machinery (`castSpell`, every spell by slug from
 * `sim/data/paizo-spells.json`, prepared copies, spontaneous slots and innate uses kept), Reactive Strike, its
 * immunities, weaknesses and resistances. Senses and other things no benchmark fight tests are Inert; everything else
 * — a Breath Weapon whose damage only its text gives, Frightful Presence, Regeneration — is listed as unmodelled, and
 * the Roster's coverage is what share of the abilities in its encounters it played.
 *
 * Encounters follow GM Core's XP budgets for four characters (Moderate 80, Severe 120) in the matrix's three shapes:
 *
 *   boss    one creature 2 levels up (Severe: 3)
 *   squad   three to six creatures from 2 levels down to the party's level, their XP summing to the budget
 *   swarm   eight creatures 4 levels down (Severe: 3)
 *
 * A level with fewer than ten common creatures also draws on its uncommon ones, then its rare ones, then those a level
 * down with GM Core's Elite adjustment (from 16th level; before #204 a 20th-level party only ever met two bosses). A
 * boss no creature can reach is the highest one that exists, the rest of the budget spent on a squad. Each cell keeps a fixed sample of
 * twenty encounters per party level, drawn from a seed of its own, and a fight picks one of them with the fight's
 * random source — so a run repeats exactly.
 */
import DATA from "./data/bestiary.json" with { type: "json" };
import SPELLS from "./data/paizo-spells.json" with { type: "json" };
import { createRng } from "./lib/rng.mjs";
import { castSpell } from "./classes/wizard.mjs";
import { heal, saveAction, strike as strikeRun } from "./engine/actions.mjs";
import { strikeEV, saveEV } from "./engine/ev.mjs";
import { distance, foesOf, isUp } from "./engine/state.mjs";
import { endSustained } from "./engine/sustain.mjs";
import { buffValue, effectValue, sustainedWorth } from "./policy/greedy.mjs";
import { readAbility, riderOf } from "./roster/abilities.mjs";
import { afflictionsOf, exposedBy } from "./roster/afflictions.mjs";
import { IDLE_SPELLS, OLD_NAMES, ROSTER_SPELLS, SEVERAL } from "./roster/spells.mjs";
import { followUps, maneuverKit } from "./roster/maneuvers.mjs";
import { counteractChance, rollCounteract } from "./rules/counteract.mjs";

export const ENCOUNTERS_PER_CELL = 20;

/** GM Core's XP per creature, by its level relative to the party's. */
const XP = { "-4": 10, "-3": 15, "-2": 20, "-1": 30, 0: 40, 1: 60, 2: 80, 3: 120, 4: 160 };
export const xpOf = (relative) => XP[String(Math.max(-4, Math.min(4, relative)))] ?? 0;
export const BUDGET = { moderate: 80, severe: 120 };

/** Abilities that change nothing in a benchmark fight: senses, languages, a shape a fight never asks for. */
const INERT = new Set([
    "telepathy", "tremorsense", "darkvision", "greater-darkvision", "low-light-vision", "scent", "lifesense", "wavesense",
    "all-around-vision", "smoke-vision", "change-shape", "swarm-mind", "earth-glide", "light-blindness", "thoughtsense",
    "echolocation", "motion-sense", "spiderwebs", "web-sense", "water-breathing", "amphibious", "aquatic-ambush",
    "deep-breath", "throw-rock", "catch-rock", "statue", "compression", "personality-fragments", "trackless-step", "coven", "no-breath", "hover", "constrained",
]);
/** The same, by what their names say: a sense, a bonus to a skill nothing here rolls, a way through terrain or between planes. */
const IDLE = /\b(sense|senses|vision|telepath\w*|sense motive|to (perception|stealth|deception|survival|society|diplomacy|athletics) .*|stealth|passage|glide|archon's door|breach planar wards|easy to call|climb stone|forest step|speak with|languages?|disguise|infiltrate|tracking|tracker|swift tracker|mimicry|imitation|planar adaptation.*|skip between)\b/i;
/** Abilities the engine plays: Reactive Strike, and the Strike riders read off the Strikes themselves. */
const PLAYED = new Set(["reactive-strike", "attack-of-opportunity", "grab", "improved-grab", "knockdown", "improved-knockdown", "push", "improved-push"]);

/** Pre-remaster spell names the legacy Bestiaries still use, by their remaster slug. */
const SPELL_ALIAS = {
    "dimension-door": "translocate", "mage-hand": "telekinetic-hand", "true-strike": "sure-strike", "tanglefoot": "tangle-vine",
    "ray-of-enfeeblement": "enfeeble", "tongues": "truespeech", "see-invisibility": "see-the-unseen", "true-seeing": "truesight",
    "magic-missile": "force-barrage", "burning-hands": "breathe-fire", "acid-splash": "caustic-blast", "produce-flame": "ignition",
    "ray-of-frost": "frostbite", "chill-touch": "void-warp", "magic-weapon": "runic-weapon", "shield-other": "share-life",
    "color-spray": "dizzying-colors", "hideous-laughter": "laughing-fit", "flaming-sphere": "floating-flame",
    "lightning-bolt": "lightning-bolt", "harm": "harm", "heal": "heal", "dancing-lights": "light", "disrupt-undead": "vitality-lash",
    "magic-fang": "runic-body", "faerie-fire": "revealing-light", "glitterdust": "revealing-light", "obscuring-mist": "mist",
    "sound-burst": "noise-blast", "shocking-grasp": "thunderstrike", "feather-fall": "gentle-landing", "remove-fear": "clear-mind",
};

const slugOf = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** GM Core's Elite adjustment: +2 to its numbers and Strike damage, more Hit Points, one level up (two from −1 or 0). */
export function elite(c) {
    const hpUp = c.level <= 1 ? 10 : c.level <= 4 ? 15 : c.level <= 19 ? 20 : 30;
    return {
        ...c,
        id: `${c.id}+elite`,
        name: `Elite ${c.name}`,
        level: c.level + (c.level <= 0 ? 2 : 1),
        elite: true,
        hp: c.hp + hpUp,
        ac: c.ac + 2,
        perception: c.perception + 2,
        saves: { fortitude: c.saves.fortitude + 2, reflex: c.saves.reflex + 2, will: c.saves.will + 2 },
        strikes: c.strikes.map((s) => ({ ...s, attack: s.attack + 2, damage: s.damage.map((d, i) => (i === 0 ? { ...d, formula: `${d.formula}+2` } : d)) })),
        skills: Object.fromEntries(Object.entries(c.skills ?? {}).map(([k, v]) => [k, v + 2])),
        casting: c.casting.map((e) => ({ ...e, dc: e.dc == null ? null : e.dc + 2, attack: e.attack == null ? null : e.attack + 2 })),
    };
}

function strikeAction(s, i) {
    const [main, ...rest] = s.damage.filter((d) => d.category !== "persistent");
    if (!main) return null;
    const persistent = s.damage.filter((d) => d.category === "persistent").map((d) => ({ type: "persistent", formula: d.formula, damageType: d.type }));
    const onHit = [...persistent];
    const opens = followUps(s.effects);
    const ranged = s.range != null;
    // Its reload is paid with the shot (one Interact, or two): the round loaded as the fight starts is not counted.
    const trait = (name) => Number(s.traits.find((t) => t.startsWith(`${name}-`))?.slice(name.length + 1) ?? 0);
    const reload = ranged ? trait("reload") : 0;
    return {
        id: `strike-${i}-${slugOf(s.name)}`,
        name: s.name,
        kind: "strike",
        attack: s.attack,
        damage: main.formula,
        type: main.type,
        extra: rest.map((d) => ({ formula: d.formula, type: d.type, precision: d.category === "precision" })),
        traits: [...s.traits.filter((t) => !/^(range|reach)/.test(t)), ...(ranged ? ["ranged"] : [])],
        ...(ranged ? { range: s.range, ...(reload ? { reload, cost: 1 + reload } : {}), ...(trait("volley") ? { volley: trait("volley") } : {}) } : { reach: s.reach ?? 5 }),
        ...(onHit.length ? { onHit } : {}),
        ...(opens.length ? { opens } : {}),
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Abilities read from their text's inline rolls                                                    */
/* ------------------------------------------------------------------------------------------------ */

const AREA = { cone: "cone", line: "line", burst: "burst", emanation: "emanation", cylinder: "burst", square: "burst", cube: "burst" };

/** The bodies of every `@Name[…]` in a text, brackets balanced. */
function macros(text, name) {
    const out = [];
    let i = 0;
    while ((i = text.indexOf(`@${name}[`, i)) >= 0) {
        let depth = 0;
        const from = i + name.length + 2;
        let j = from - 1;
        for (; j < text.length; j++) {
            if (text[j] === "[") depth++;
            else if (text[j] === "]" && --depth === 0) break;
        }
        out.push(text.slice(from, j));
        i = j;
    }
    return out;
}

/** Split on commas outside brackets and parentheses. */
function splitTop(s) {
    const out = [];
    let depth = 0;
    let cur = "";
    for (const ch of s) {
        if (ch === "[" || ch === "(") depth++;
        if (ch === "]" || ch === ")") depth--;
        if (ch === "," && depth === 0) {
            out.push(cur);
            cur = "";
        } else cur += ch;
    }
    out.push(cur);
    return out;
}

/**
 * How often an ability may be used: `recharge` ("can't use it again for 1d4 rounds"), or `frequency` — once an hour, a
 * day or ten minutes is once in a fight; once a minute too, as a fight is shorter.
 */
export function limitOf(text = "") {
    const wait = /can't use [^.]{0,80}? for (\d+d\d+|\d+) (round|minute|hour|day)s?/i.exec(text);
    if (wait) return wait[2].toLowerCase() === "round" ? { recharge: wait[1] } : { frequency: { per: "encounter", max: 1 } };
    const f = /Frequency\s+(once|twice|three times|four times|\d+ times?) per (?:\d+ )?(round|turn|minute|hour|day)/i.exec(text);
    if (!f) return {};
    const times = { once: 1, twice: 2, "three times": 3, "four times": 4 }[f[1].toLowerCase()] ?? Number.parseInt(f[1], 10);
    return /round|turn/i.test(f[2]) ? { recharge: "1" } : { frequency: { per: "encounter", max: times } };
}

/** The inline rolls of an ability's text: `@Damage[…]`, `@Check[…]`, `@Template[…]`. */
export function rollsOf(text = "") {
    const damage = [];
    for (const body of macros(text, "Damage")) {
        const formula = body.split("|")[0];
        for (const part of splitTop(formula)) {
            const p = /^\(?([0-9d+\-\s]+?)\)?\[([a-z,]+)\]$/.exec(part.trim());
            if (!p) continue;
            const kinds = p[2].split(",");
            damage.push({ formula: p[1].replace(/\s+/g, ""), type: kinds.find((k) => !["persistent", "precision", "splash"].includes(k)) ?? "untyped", persistent: kinds.includes("persistent") });
        }
    }
    const check = /@Check\[(fortitude|reflex|will)\|dc:(\d+)([^\]]*)\]/.exec(text);
    const template = /@Template\[(?:type:)?([a-z]+)\|distance:(\d+)/.exec(text);
    return {
        damage,
        save: check ? { save: check[1], dc: Number(check[2]), basic: /\bbasic\b/.test(check[3]) } : null,
        area: template && AREA[template[1]] ? { type: AREA[template[1]], size: Number(template[2]) } : null,
        ...limitOf(text),
    };
}

/** A creature's Strikes named in a Frenzy's text ("two claw Strikes and one tail Strike"), in order. */
function frenzyStrikes(text, strikes) {
    const words = { one: 1, two: 2, three: 3, four: 4 };
    const out = [];
    for (const m of text.matchAll(/(one|two|three|four) ([a-z ]+?) Strikes?/gi)) {
        const n = words[m[1].toLowerCase()];
        const want = m[2].toLowerCase().trim().split(" ").pop();
        const hit = strikes.find((x) => x.name.toLowerCase().includes(want));
        if (hit) for (let i = 0; i < n; i++) out.push(hit);
    }
    return out;
}

/** Several Strikes as one activity, each at the multiple attack penalty it would have had in turn. */
function multiStrike({ id, name, cost, strikes }) {
    return {
        id, name, kind: "custom", cost, traits: ["attack"],
        candidates: (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && distance(actor, f) <= Math.max(...strikes.map((x) => x.reach ?? 5))).map((f) => ({ targets: [f] })),
        score: (fight, actor, cand, state) => strikes.reduce((sum, x, i) => sum + (distance(actor, cand.targets[0]) <= (x.reach ?? 5) ? strikeEV(fight, actor, x, cand.targets[0], { attacksMade: state.attacksMade + i }) : 0), 0),
        run: (fight, actor, choice) => {
            for (const x of strikes) {
                const t = choice.targets[0];
                if (!t || !isUp(t) || distance(actor, t) > (x.reach ?? 5)) continue;
                strikeRun(fight, actor, { action: x, targets: [t] }, { attacksMade: actor.attacksMade });
                actor.attacksMade += 1;
            }
        },
    };
}

/**
 * What the engine makes of one ability: `{ action?, plugin?, saveBonuses?, strikeExtra?, strikes?, spec?, reaction? }`, or null when it cannot
 * play it. Read from the name (Regeneration 10, +1 Status to All Saves vs. Magic) and the text's inline rolls.
 */
export function abilityOf(a, c, strikes, afflictions = new Map()) {
    const name = a.name.trim();
    const text = a.text ?? "";
    // Void healing: void damage heals the creature instead. Read as immunity to it — no party member heals a foe.
    if (/^(void|negative) healing$/i.test(name)) return { immune: ["void", "negative"] };
    const n = /^(Regeneration|Fast Healing) (\d+)/i.exec(name);
    if (n) {
        const amount = Number(n[2]);
        const feature = slugOf(n[1]);
        return { plugin: { id: `${feature}-${c.id}`, on: { turnStart: ({ fight, actor, owner }) => {
            if (actor === owner && isUp(owner) && owner.hp < owner.maxHp) heal(fight, owner, owner, amount, feature);
        } } } };
    }
    const bonus = /^\+(\d+) (status|circumstance) (?:bonus )?to all saves vs\.? (.+)$/i.exec(name);
    // "vs. Disease and Poison" is one bonus against either; "vs. Divine Magic" is the tradition's.
    if (bonus) return { saveBonuses: bonus[3].replace(/\(.*\)/, "").split(/ and /i).map((x) => ({ value: Number(bonus[1]), type: bonus[2].toLowerCase(), vs: slugOf(x).replace(/^(arcane|divine|occult|primal)-magic$/, "$1") })) };
    const sneak = /(\d+d\d+) (?:extra )?precision damage/i.exec(text);
    if (/^sneak attack/i.test(name) && sneak) return { strikeExtra: { formula: sneak[1], type: "precision", precision: true, when: "off-guard" } };
    const rolls = rollsOf(text);
    // The Elite adjustment raises every DC, the ones its abilities print too.
    if (c.elite && rolls.save) rolls.save.dc += 2;
    if (/^frightful presence/i.test(name) && rolls.save) {
        const radius = Number(/^(\d+) feet/.exec(text)?.[1] ?? 30);
        // An aura, not an action: each foe within it rolls once, at the creature's first turn of the encounter.
        const save = {
            id: "frightful-presence", name, kind: "save", save: "will", dc: rolls.save.dc, traits: ["aura", "emotion", "fear", "mental"],
            // The glossary: frightened 1 even on a success, 2 on a failure, 4 on a critical failure.
            effects: { success: [{ type: "condition", slug: "frightened", value: 1 }], failure: [{ type: "condition", slug: "frightened", value: 2 }], criticalFailure: [{ type: "condition", slug: "frightened", value: 4 }] },
        };
        return { plugin: { id: `frightful-presence-${c.id}`, on: { turnStart: ({ fight, actor, owner }) => {
            if (actor !== owner || !isUp(owner) || owner.memory.frightfulPresence) return;
            owner.memory.frightfulPresence = true;
            const targets = foesOf(fight, owner).filter((f) => isUp(f) && distance(owner, f) <= radius);
            if (targets.length) saveAction(fight, owner, { action: save, targets });
        } } } };
    }
    if (/^frenzy|frenzy$/i.test(name) && a.actions) {
        const list = frenzyStrikes(text, strikes);
        if (list.length >= 2) return { action: multiStrike({ id: slugOf(name), name, cost: a.actions, strikes: list }) };
    }
    if (/^(greater )?constrict/i.test(name) && rolls.save && rolls.damage.length) {
        const save = { id: "constrict", name, kind: "save", cost: 1, save: rolls.save.save, dc: rolls.save.dc, basic: true, damage: rolls.damage[0].formula, type: rolls.damage[0].type };
        const grabbed = (fight, actor) => foesOf(fight, actor).filter((f) => isUp(f) && f.conditions.get("grabbed")?.source === actor.id);
        return { action: {
            id: "constrict", name, kind: "custom", cost: 1, traits: ["attack"],
            candidates: (fight, actor) => grabbed(fight, actor).map((f) => ({ targets: [f] })),
            score: (fight, actor, cand) => saveEV(fight, actor, save, cand.targets[0]).ev,
            run: (fight, actor, choice) => saveAction(fight, actor, { action: save, targets: choice.targets }),
        } };
    }
    // Any other activity whose text rolls damage against a save — a Breath Weapon, a spit, a stomp.
    if (a.actionType === "action" && a.actions && rolls.save && rolls.damage.length) {
        const [main, ...more] = rolls.damage;
        // "A creature that fails its save is exposed to wasp venom."
        const venom = exposedBy(text, afflictions);
        const onFailure = [
            ...rolls.damage.filter((d) => d.persistent).map((d) => ({ type: "persistent", formula: d.formula, damageType: d.type })),
            ...(venom ? [{ type: "affliction", affliction: venom }] : []),
        ];
        // A swarm bites whoever shares its space: the foes it is on, two at most.
        if (!rolls.area && /each (enemy|creature) in the [\w' -]*space/i.test(text)) rolls.area = { type: "emanation", size: 5, maxTargets: 2 };
        return { ...(venom ? { carries: venom.slug } : {}), action: {
            id: slugOf(name), name, kind: "save", cost: a.actions, save: rolls.save.save, dc: rolls.save.dc, basic: rolls.save.basic,
            damage: main.persistent ? undefined : main.formula, type: main.type,
            ...(rolls.area ? { area: rolls.area, range: rolls.area.type === "burst" ? 60 : undefined } : { range: Number(/within (\d+) feet/.exec(text)?.[1] ?? 30) }),
            traits: a.traits,
            ...(onFailure.length ? { effects: { failure: onFailure, criticalFailure: onFailure } } : {}),
            ...(rolls.recharge ? { recharge: rolls.recharge } : {}), ...(rolls.frequency ? { frequency: rolls.frequency } : {}),
        } };
    }
    return readAbility(a, c, strikes, rolls);
}

/**
 * What a foe's magic has on the board that a counteract could end: its casters' running sustained spells, their spell
 * effects on their allies, and the conditions their spells put on ours — each with its rank, its DC and its worth to
 * the foes over about two more rounds, the damage a held spell would go on dealing included.
 */
export function dispellable(fight, actor) {
    const out = [];
    const spellOf = (source, feature) => source?.spec.actions.find((a) => a.spell && (a.id === feature || a.slug === feature));
    for (const foe of foesOf(fight, actor)) {
        for (const entry of foe.sustaining ?? []) {
            out.push({ kind: "entry", owner: foe, entry, tradition: entry.action.tradition, rank: entry.action.rank ?? 1, dc: foe.spec.spellDC ?? 10, worth: 2 * sustainedWorth(fight, foe, entry) });
        }
    }
    for (const bearer of fight.combatants) {
        if (!isUp(bearer)) continue;
        for (const e of bearer.effects) {
            const source = fight.combatants.find((c) => c.id === e.source);
            if (!source || source.side === actor.side) continue;
            const spell = spellOf(source, e.feature);
            if (!spell || bearer.side === actor.side) continue;
            out.push({ kind: "effect", bearer, ref: e, tradition: spell.tradition, rank: spell.rank ?? 1, dc: source.spec.spellDC ?? 10, worth: buffValue(fight, source, { effect: { ...e, duration: { turns: 2 } } }, [bearer]) });
        }
        if (bearer.side !== actor.side) continue;
        for (const [slug, cond] of bearer.conditions) {
            const source = fight.combatants.find((c) => c.id === cond.source);
            if (!source || source.side === actor.side) continue;
            const spell = spellOf(source, cond.feature);
            if (!spell) continue;
            out.push({ kind: "condition", bearer, slug, tradition: spell.tradition, rank: spell.rank ?? 1, dc: source.spec.spellDC ?? 10, worth: effectValue(fight, source, bearer, { type: "condition", slug, value: cond.value, duration: { turns: 2 } }, { held: true }) });
        }
    }
    return out.filter((t) => t.worth > 0);
}

/** Dispel Magic as a creature casts it: a counteract against the foes' most valuable spell on the board. */
export function dispelAction({ id, rank, modifier, resource, frequency }) {
    return {
        id, name: "Dispel Magic", kind: "custom", cost: 2, rank, range: 120, spell: true, slug: "dispel-magic",
        traits: ["concentrate", "manipulate"], ...(resource ? { resource } : {}), ...(frequency ? { frequency } : {}),
        candidates: (fight, actor) => dispellable(fight, actor).map((t) => ({ targets: [], dispel: t })),
        score: (fight, actor, cand) => cand.dispel.worth * counteractChance(modifier, cand.dispel.dc, rank, cand.dispel.rank),
        run: (fight, actor, choice) => counteractOne(fight, actor, choice.dispel, { modifier, rank }),
    };
}

/** Roll a counteract against one thing a foe's magic has on the board (`dispellable`): when it succeeds, that ends. */
export function counteractOne(fight, actor, t, { modifier, rank }) {
    const r = rollCounteract(fight.rng, { modifier, dc: t.dc, rank, targetRank: t.rank });
    fight.emit("counteract", { actor, target: t, ...r });
    if (!r.success) return false;
    if (t.kind === "entry") endSustained(fight, t.owner, t.entry, "counteracted");
    else if (t.kind === "effect") t.bearer.effects = t.bearer.effects.filter((e) => e !== t.ref);
    else t.bearer.conditions.delete(t.slug);
    return true;
}

/**
 * A counteract of `modifier` at `rank` against the most valuable spell of a foe's the party can reach: `on` limits it to what is on or from
 * one creature (a Strike that dispels what its target carries). Returns the worth it was aimed at, or 0 when there was nothing.
 */
export function counteractBest(fight, actor, { modifier, rank, on = null }) {
    const options = dispellable(fight, actor).filter((t) => !on || t.bearer === on || t.owner === on);
    if (!options.length) return 0;
    const best = options.reduce((a, b) => (b.worth * counteractChance(modifier, b.dc, rank, b.rank) > a.worth * counteractChance(modifier, a.dc, rank, a.rank) ? b : a));
    counteractOne(fight, actor, best, { modifier, rank });
    return best.worth;
}

/** What a counteract of `modifier` at `rank` is worth now against the same target as `counteractBest`. */
export function counteractValue(fight, actor, { modifier, rank, on = null }) {
    return Math.max(0, ...dispellable(fight, actor).filter((t) => !on || t.bearer === on || t.owner === on).map((t) => t.worth * counteractChance(modifier, t.dc, rank, t.rank)));
}

/** A spell no benchmark fight tests: no damage, no healing, no save and no attack roll (Detect Magic, Translocate, Light). */
function isUtility(slug) {
    const item = SPELLS.spells[slug];
    if (!item) return false;
    const sys = item.system;
    return !Object.keys(sys.damage ?? {}).length && !sys.defense?.save && !sys.defense?.passive && !(sys.traits?.value ?? []).includes("attack") && !(sys.traits?.value ?? []).includes("healing");
}

const atWill = (s) => /at.?will/i.test(s.name);

function spellActions(c, unmodelled, inert) {
    const actions = [];
    const slots = {};
    for (const entry of c.casting) {
        if (entry.constant) {
            for (const s of entry.spells) inert.push(`constant spell: ${s.name}`);
            continue;
        }
        const caster = { spellDC: entry.dc ?? 10 + (entry.attack ?? 0), spellAttack: entry.attack ?? (entry.dc ?? 10) - 10, level: c.level };
        if (entry.type === "spontaneous") for (const [rank, n] of Object.entries(entry.slots)) slots[rank] = (slots[rank] ?? 0) + n;
        for (const s of entry.spells) {
            // "Charm (At Will)" may keep its note in the slug; an old name reads as the remaster's.
            const bare = s.slug.replace(/-(at-will|constant|animals-only|self-only|evil-only|good-only|plant-creatures-only).*$/, "");
            const slug = SPELL_ALIAS[bare] ?? OLD_NAMES[bare] ?? bare;
            if (slug === "dispel-magic") {
                const rank = Math.max(1, s.rank);
                const id = `dispel-magic-${rank}-${entry.type}`;
                if (actions.some((a) => a.id === id)) continue;
                const resource = entry.type === "spontaneous" ? { slot: s.rank } : null;
                const copies = entry.type === "prepared" ? s.prepared ?? 1 : entry.type === "innate" && !atWill(s) ? s.uses ?? 1 : null;
                actions.push(dispelAction({ id, rank, modifier: caster.spellAttack, resource, frequency: copies ? { per: "day", max: copies } : null }));
                continue;
            }
            const own = ROSTER_SPELLS[slug]?.(Math.max(1, s.rank));
            if (/\(constant\)/i.test(s.name) || IDLE_SPELLS.has(slug) || own === null || (!own && !SEVERAL[slug] && isUtility(slug))) {
                inert.push(`spell: ${s.name}`);
                continue;
            }
            const opts = { rank: Math.max(1, s.rank) };
            if (!s.cantrip) {
                if (entry.type === "spontaneous") opts.slot = s.rank;
                else if (entry.type === "prepared") opts.copies = s.prepared ?? 1;
                else if (entry.type === "focus") opts.copies = 1;
                // An innate spell is once a day unless its entry says more, or "at will" (pf2e's own reading, #204).
                else if (!atWill(s)) opts.copies = s.uses ?? 1;
            }
            if (SEVERAL[slug]) {
                const id = `${slug}-${opts.rank}-${entry.type}`;
                if (!actions.some((a) => a.id === id)) actions.push(...SEVERAL[slug](opts.rank, { slot: opts.slot, copies: opts.copies, id }).map((a) => ({ ...a, slug, ...(entry.tradition ? { tradition: entry.tradition } : {}) })));
                continue;
            }
            let action = null;
            try {
                action = own ? { ...own, rank: opts.rank, spell: true, slug, ...(opts.slot ? { resource: { slot: opts.slot } } : {}), ...(opts.copies ? { frequency: { per: "day", max: opts.copies } } : {}) } : castSpell(slug, caster, opts);
            } catch {
                action = null;
            }
            if (!action) {
                unmodelled.push(`spell: ${s.name}`);
                continue;
            }
            // Cast in answer to a trigger (Blood Vendetta): no creature plays those yet (#209).
            if (typeof (action.cost ?? 1) !== "number") {
                unmodelled.push(`reaction spell: ${s.name}`);
                continue;
            }
            if (!(action.damage || action.effects || action.run || action.kind === "heal")) {
                inert.push(`spell: ${s.name}`);
                continue;
            }
            // The tradition it is cast in (Blood Rising, Divine Aegis).
            if (entry.tradition) action = { ...action, tradition: entry.tradition };
            // One action per spell and rank: a spell prepared in two entries keeps one count.
            const id = `${slug}-${opts.rank}-${entry.type}`;
            if (actions.some((a) => a.id === id)) continue;
            actions.push({ ...action, id });
        }
    }
    return { actions, slots };
}

const SPECS = new Map();
/** The engine spec for a creature (memoised), with what it plays and what it does not. */
export function creatureSpec(c) {
    if (SPECS.has(c.id)) return SPECS.get(c.id);
    const unmodelled = [];
    const modelled = [];
    const inert = [];
    const strikes = c.strikes.map(strikeAction).filter(Boolean);
    const afflictions = afflictionsOf(c);
    const carried = new Set();
    c.strikes.forEach((s) => {
        const action = strikes.find((x) => x.name === s.name);
        for (const e of action ? s.effects : []) if (afflictions.has(e)) {
            action.onHit = [...(action.onHit ?? []), { type: "affliction", affliction: afflictions.get(e).affliction }];
            carried.add(e);
        }
    });
    const actions = [...strikes];
    const spells = spellActions(c, unmodelled, inert);
    actions.push(...spells.actions);
    modelled.push(...actions.map((a) => a.name ?? a.id));
    const reactions = [];
    const own = {};
    // What a Strike's hit asks a save for, by the ability it names (a ghast's paralysis): its rider.
    const ridden = new Set();
    c.strikes.forEach((s) => {
        const action = strikes.find((x) => x.name === s.name);
        for (const e of action ? s.effects : []) {
            const a = afflictions.has(e) ? null : c.abilities.find((x) => (x.slug ?? slugOf(x.name)) === e && x.actionType === "passive");
            const rolls = a ? rollsOf(a.text) : null;
            if (rolls?.save && c.elite) rolls.save.dc += 2;
            const rider = a && !/Stage 1/i.test(a.text) ? riderOf(a, rolls) : null;
            if (!rider) continue;
            action.onHit = [...(action.onHit ?? []), rider];
            ridden.add(a);
        }
    });
    const plugins = [];
    const saveBonuses = [];
    const immunities = [];
    for (const a of c.abilities) {
        const slug = a.slug ?? slugOf(a.name);
        if (ridden.has(a)) {
            modelled.push(a.name);
            continue;
        }
        if (INERT.has(slug) || IDLE.test(a.name) || slug === "constant-spells" || slug === "at-will-spells") {
            inert.push(a.name);
            continue;
        }
        if (PLAYED.has(slug)) {
            if (slug === "reactive-strike" || slug === "attack-of-opportunity") reactions.push("reactive-strike");
            modelled.push(a.name);
            continue;
        }
        if (afflictions.has(slug)) continue;
        // A disease that first does something a day later: nothing a fight sees.
        if (/Stage 1/i.test(a.text ?? "")) {
            inert.push(a.name);
            continue;
        }
        const read = abilityOf(a, c, strikes, afflictions);
        if (!read) {
            unmodelled.push(a.name);
            continue;
        }
        modelled.push(a.name);
        if (read.carries) carried.add(read.carries);
        if (read.action) actions.push(read.action);
        if (read.plugin) plugins.push(read.plugin);
        if (read.spec) Object.assign(own, read.spec);
        if (read.reaction) reactions.push(read.reaction);
        if (read.strikes) strikes.forEach((x, i) => { const next = read.strikes(x); actions[actions.indexOf(x)] = next; strikes[i] = next; });
        if (read.saveBonuses) saveBonuses.push(...read.saveBonuses);
        if (read.strikeExtra) for (const x of strikes) x.extra = [...(x.extra ?? []), read.strikeExtra];
        if (read.immune) immunities.push(...read.immune);
    }
    for (const [slug, { affliction }] of afflictions) (carried.has(slug) ? modelled : unmodelled).push(affliction.name);
    const pushFeet = Number(/push[^0-9]*(\d+) feet/i.exec(c.abilities.map((a) => a.name).join("; "))?.[1] ?? 5);
    const kit = maneuverKit(strikes, { pushFeet });
    actions.push(...kit.actions);
    plugins.push(...kit.plugins);
    const melee = actions.some((a) => a.kind === "strike" && !a.range);
    const casts = spells.actions.some((a) => a.damage || a.effects);
    const spec = {
        id: c.id,
        name: c.name,
        side: "enemy",
        level: c.level,
        hp: c.hp,
        ac: c.ac,
        ...(c.otherSpeeds.fly ? { flies: true } : {}),
        speed: c.speed || c.otherSpeeds.fly || c.otherSpeeds.swim || c.otherSpeeds.burrow || 0,
        perception: c.perception,
        saves: { ...c.saves },
        spellDC: c.casting.find((e) => e.dc)?.dc ?? null,
        classDC: 10 + Math.max(...c.strikes.map((s) => s.attack), c.level + 4),
        iwr: immunities.length ? { ...c.iwr, immunities: [...new Set([...c.iwr.immunities, ...immunities])] } : c.iwr,
        reactions: [...new Set(reactions)],
        actions,
        ...(plugins.length ? { plugins } : {}),
        ...(saveBonuses.length ? { saveBonuses } : {}),
        ...own,
        resources: Object.keys(spells.slots).length ? { slots: spells.slots } : undefined,
        formation: !melee ? "back" : casts && actions.filter((a) => a.kind === "strike" && !a.range).every((a) => a.attack < (c.casting[0]?.attack ?? 0)) ? "back" : "front",
        traits: c.traits ?? [],
        skills: { athletics: c.mods?.str ?? 0, acrobatics: c.mods?.dex ?? 0, ...c.skills },
        size: c.size,
        bestiary: { id: c.id, elite: !!c.elite },
    };
    const out = { spec, modelled, unmodelled, inert, fights: actions.some((a) => a.kind === "strike" || a.damage || a.effects) };
    SPECS.set(c.id, out);
    return out;
}

/** The creatures that can fight in the engine, by level, Elite ones filling levels no plain one has. */
const FEWEST = 10;
let POOL = null;
export function pool() {
    if (POOL) return POOL;
    const byLevel = new Map();
    const add = (c) => {
        const list = byLevel.get(c.level) ?? [];
        list.push(c);
        byLevel.set(c.level, list);
    };
    const plain = DATA.creatures.filter((c) => creatureSpec(c).fights);
    const few = (level) => (byLevel.get(level)?.length ?? 0) < FEWEST;
    for (const c of plain) if (!c.rarity) add(c);
    // Read off the levels as they stand, so one that takes in its uncommon creatures takes in all of them.
    for (const rarity of ["uncommon", "rare"]) {
        const short = new Set(plain.map((c) => c.level).filter(few));
        for (const c of plain) if (c.rarity === rarity && short.has(c.level)) add(c);
    }
    const short = new Set(plain.map((c) => elite(c).level).filter(few));
    const elites = plain.map(elite).filter((e) => short.has(e.level));
    for (const e of elites) add(e);
    for (const list of byLevel.values()) list.sort((a, b) => a.id.localeCompare(b.id));
    POOL = { byLevel, levels: [...byLevel.keys()].sort((a, b) => a - b) };
    return POOL;
}

/** Every multiset of relative levels in [lo, hi], `min` to `max` creatures, whose XP is exactly `budget`. */
function compositions(budget, lo, hi, min, max) {
    const out = [];
    const walk = (left, from, acc) => {
        if (left === 0 && acc.length >= min) out.push([...acc]);
        if (acc.length >= max || left <= 0) return;
        for (let r = from; r <= hi; r++) {
            if (xpOf(r) > left) break;
            acc.push(r);
            walk(left - xpOf(r), r, acc);
            acc.pop();
        }
    };
    walk(budget, lo, []);
    return out;
}

/** The nearest level at or above `level` (or below, when none is above) that has creatures. */
function levelNear(level, { up = true } = {}) {
    const { levels } = pool();
    if (up) return levels.find((l) => l >= level) ?? levels[levels.length - 1];
    return [...levels].reverse().find((l) => l <= level) ?? levels[0];
}

/** Relative levels for an entry at a party level: what the encounter's creatures are, before they are drawn. */
function plan(entry, partyLevel, rng) {
    const budget = entry.severe ? BUDGET.severe : BUDGET.moderate;
    const topology = entry.id.split("-")[0];
    if (topology === "boss") {
        const want = partyLevel + (entry.severe ? 3 : 2);
        const level = levelNear(want, { up: false });
        const rest = budget - xpOf(level - partyLevel);
        const squad = rest > 0 ? rng.pick(compositions(rest, -2, 0, 1, 4)) ?? [] : [];
        return [level, ...squad.map((r) => levelNear(partyLevel + r))];
    }
    if (topology === "squad") {
        const options = compositions(budget, -2, 0, entry.severe ? 4 : 3, entry.severe ? 6 : 4);
        return rng.pick(options).map((r) => levelNear(partyLevel + r));
    }
    const level = levelNear(partyLevel + (entry.severe ? -3 : -4));
    const each = xpOf(level - partyLevel);
    return Array.from({ length: Math.max(1, Math.round(budget / each)) }, () => level);
}

/** Twenty encounters for one matrix entry at one party level, each a list of creatures (memoised). */
const ENCOUNTERS = new Map();
export function encountersFor(entry, partyLevel) {
    const key = `${entry.id}@${partyLevel}`;
    if (!ENCOUNTERS.has(key)) ENCOUNTERS.set(key, drawEncounters(entry, partyLevel));
    return ENCOUNTERS.get(key);
}

/** The draw itself, from a seed of the entry and the level alone: the same twenty every time. */
export function drawEncounters(entry, partyLevel) {
    const key = `${entry.id}@${partyLevel}`;
    let seed = 2166136261;
    for (const ch of key) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
    const rng = createRng(seed);
    const { byLevel } = pool();
    const out = [];
    for (let i = 0; i < ENCOUNTERS_PER_CELL; i++) {
        const levels = plan(entry, partyLevel, rng);
        const creatures = levels.map((l) => rng.pick(byLevel.get(l)));
        out.push(creatures);
    }
    return out;
}

/** XP of an encounter for a party of four at `partyLevel`. */
export function xpOfEncounter(creatures, partyLevel) {
    return creatures.reduce((s, c) => s + xpOf(c.level - partyLevel), 0);
}

/** The line a report carries about the Roster it was measured against. */
export function rosterLine(entries, levels) {
    const c = rosterCoverage(entries, levels);
    const top = c.top.slice(0, 6).map(([name, n]) => `${name} (${n})`).join(", ");
    return `Roster coverage: ${(100 * c.share).toFixed(0)}% of the abilities in these encounters' creatures are played (senses and utility spells left out); the most common left out: ${top}.`;
}

/** What the Roster plays in a cell's encounters: abilities modelled and unmodelled, counted over every creature. */
export function rosterCoverage(entries, levels) {
    let modelled = 0;
    const missing = new Map();
    for (const entry of entries) {
        for (const level of levels) {
            for (const enc of encountersFor(entry, level)) {
                for (const c of enc) {
                    const s = creatureSpec(c);
                    modelled += s.modelled.length;
                    for (const u of s.unmodelled) missing.set(u, (missing.get(u) ?? 0) + 1);
                }
            }
        }
    }
    const unmodelled = [...missing.values()].reduce((a, b) => a + b, 0);
    return { share: modelled / Math.max(1, modelled + unmodelled), modelled, unmodelled, top: [...missing].sort((a, b) => b[1] - a[1]) };
}

/** A matrix entry at a party level as a cell `runCell` takes, its creatures drawn from the bestiary. */
export function bestiaryCell(entry, partyLevel, { fights = entry.severe ? 1 : 3, startDistance = 30 } = {}) {
    const encounters = encountersFor(entry, partyLevel).map((enc) => enc.map((c, i) => ({ ...creatureSpec(c).spec, id: `${slugOf(c.name)}-${i}` })));
    return {
        name: `${entry.id} @ ${partyLevel}`,
        roster: "bestiary",
        fights,
        startDistance,
        severe: !!entry.severe,
        budgetFights: 3,
        clamped: false,
        make: (rng) => rng.pick(encounters).map((s) => ({ ...s })),
    };
}
