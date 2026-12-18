/**
 * Runesmith (Impossible Magic): an Intelligence-keyed martial who traces runes on foes and etches them on weapons,
 * then speaks their names to make them blaze. pf2e gives the class no subclass, so it has one, "default"; its rune
 * choices are Slots: the four 1st-level runes of its repertoire (`-3` to `0`), the two its 5th-level repertoire adds
 * (`5`, `-5`) and the two its 9th adds (`9`, `-9`). Slot `-4` is the weapon: the maul, or a shortbow for the feats that
 * send a rune on an arrow.
 *
 * Numbers: the chassis is the Paizo snapshot's (`classes/runesmith.json`), corrected where pf2e's class item leaves a
 * progression to a feature the snapshot does not read — class DC expert 7 (Expert Runes), master 15 (Masterful),
 * legendary 19 (Legendary); Fortitude master 11 with Forged Endurance's success step (`forged-endurance.json`). The runes
 * themselves are **not in pf2e 8.3's packs** (`class-features/runesmith/runes.json` describes them and names a few);
 * their numbers are Archives of Nethys' rune list, https://2e.aonprd.com/RunesmithRunes.aspx (Impossible Magic pp. 55–
 * 60), written here by hand:
 *
 *   atryl      (creature)  invoke: ceil(L/2)d8 fire, basic Fortitude; critical failure dazzled 1 round
 *   ranshu     (creature)  passive: 3 + floor((L−1)/2) electricity at the end of a turn the bearer took no move action;
 *                          invoke: ceil(L/2)d8 electricity, basic Fortitude
 *   thullax    (creature)  invoke: ceil(L/2)d6 acid, basic Fortitude; critical failure 1 + floor((L−1)/2) persistent acid
 *   esvadir    (P/S weapon) passive: 2 persistent bleed per weapon die on a hit; invoke: ceil(L/2)d8 slashing to a
 *                          creature next to the wielder, basic Reflex
 *   marssyl    (B weapon)  passive: 1 bludgeoning splash per weapon die (the wielder immune); invoke: the wielder's next
 *                          hit before the end of its next turn deals one more weapon die, and Fortitude or pushed 10 feet
 *   holtrik    (shield)    passive: +1 status AC while raised; invoke: the shield Raised
 *   trolistri  (creature, 9th) invoke: enemies in a 15-foot emanation of the bearer, Will or slowed 1 for 1 round (2 on a
 *                          critical failure), then immune for an hour
 *   cruonign   (P/S weapon, 9th) passive: 3 + floor((L−9)/2) void per hit; invoke: (4 + floor((L−9)/2))d10 void in a
 *                          30-foot cone from the wielder, basic Fortitude, and the wielder regains 12 (+3 per 2 levels)
 *
 *   camonica   (creature)  passive: 2 + floor((L−1)/2) mental at its first concentrate action each round; invoke:
 *                          ceil(L/2)d4 mental, basic Will, stupefied 1 on a failure (2 on a critical failure)
 *   lyskel     (creature)  passive: clumsy 1 after a move action; invoke: ceil(L/2)d4 cold, basic Fortitude (its snow is
 *                          not placed)
 *   Diacritics (5th): `DIACRITICS` below; what is left of the etched maximum etches Ur- on the damaging runes.
 *
 * - **Trace Rune** (`actions/class/runesmith/trace-rune.json`): 1 action on an adjacent target, 2 within 30 feet; it lasts
 *   until the end of the runesmith's next turn. **Invoke Rune** (`invoke-rune.json`): 1 action, up to two runes within
 *   30 feet; an invoked rune fades. Etched runes (`runes.json`, the repertoire table in `runic-repertoire.json`): 2, 3
 *   at 5th, 4 at 9th, 5 at 13th, 6 at 17th, put on weapons and shields at each rest — the spec's own maul and its allies'
 *   — and gone once invoked until the next rest. Runes use the class DC.
 * - **Runic Optimization** (`runic-optimization.json`, 7th): +2/+3/+4 damage with a striking/greater/major striking
 *   weapon; doubled by Greater Runic Optimization (15th).
 *
 * Gear: a maul (`equipment/maul.json`, d12 bludgeoning, shove) and hide armor; Strength second to Intelligence, as
 * Paizo's Hammer of Torag and Runic Duelist samples ask.
 *
 * Class feats played: `FEATS` below; the Catalogue's marks say why the rest are not.
 *
 * The Default line (summarised, never quoted). The community's runesmith writing is mostly from the playtest; its one
 * steady thread is the melee cycle — Engraving Strike to put a rune on with a Strike, a second rune traced, both
 * invoked next turn [RD][PZ-E] — with Atryl and Ranshu as the damaging runes [PZ-F][RD]. Paizo's samples [AoN-S]: the
 * Hammer of Torag takes Smithing Weapons, Terrifying Invocation (4), Swiping Trace (8), Clashing Compound Invocation
 * (10), Define the Canvas (14); the Runic Duelist Engraving Strike, Artist's Attendance (4), Engraving Maneuver (6), Drawn
 * in Vital Ink (8), Dance of Bloody Ink (14); the Rune Thrower Remote Detonation, Pattern Flight (2), Tracing Trance (6),
 * Unerring Runic Attraction (14), Unbounded Invocations (18). The line: runes Atryl, Ranshu, Esvadir (etched on the
 * allies' blades), Marssyl (etched on the maul); Thullax at 5; Trolistri at 9. Feats 1 Engraving Strike, 2 Runic Tattoo
 * (Atryl), 4 Terrifying Invocation, 6 Words Fly Free (the tattoo flung over a cone), 8 Swiping Trace, 10 Chain of Words
 * (Clashing Compound Invocation needs runes of opposed traditions the line does not hold), 12 Distant Invocation, 14
 * Dance of Bloody Ink, 16 Tracing Trance, 18 Unbounded Invocations, 20 Artist's Attendance. Dissent: a playtest thread
 * calls Engraving Strike a trap, since a miss traces nothing [PZ-E]; the Swaps measure it.
 *
 * Approximations: a rune "within 30 feet" is measured on the one line; Words Fly Free and Swiping Trace's targets are
 * capped like any cone; Chain of Words' line catches foes standing between the two bearers; Ranshu's "move action" is a
 * Stride or a Step; Marssyl's push moves the target 10 feet away; Tracing Trance's extra action is spent by the policy on
 * a Trace and is not barred from anything else.
 *
 * Sources:
 *   [AoN-R] Runesmith runes, https://2e.aonprd.com/RunesmithRunes.aspx; class, https://2e.aonprd.com/Classes.aspx?ID=76
 *   [AoN-S] Paizo's sample runesmiths, https://2e.aonprd.com/ClassSamples.aspx?Class=76
 *   [RD]    r/Pathfinder2e playtest thread (Dec 2024), the Engraving Strike → Trace Atryl → Invoke cycle,
 *           https://www.reddit.com/r/Pathfinder2e/comments/1h8yr9h/
 *   [PZ-E]  Paizo forums, "Engraving Strike - Is it the most OP Trap feat ever?", https://paizo.com/threads/rzs5ka3d
 *   [PZ-F]  Paizo forums, "My first impressions upon a read-through", https://paizo.com/threads/rzs5k5h1, and "Guide to
 *           Runesmith", https://paizo.com/threads/rzs8j4jd
 *   [WG]    Wargamer, the final runes' numbers against the playtest's, https://www.wargamer.com/pathfinder/runesmith-exclusive
 */
import { EXTRA_SPELLS } from "./animist/spells.mjs";
import { at, runes as RUNES_OF_GEAR, weaponStrike } from "../chassis.mjs";
import { addCondition, addEffect, has } from "../rules/conditions.mjs";
import { averageOf, rollFormula } from "../rules/dice.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../rules/degree.mjs";
import { DOMAINS } from "../rules/modifiers.mjs";
import { addDice } from "../extract.mjs";
import { areaTargets, checkAction, dealDamage, heal, saveAction, strike } from "../engine/actions.mjs";
import { checkOdds, saveEV, strikeOutlook } from "../engine/ev.mjs";
import { centreOf, cornerAt, inArea, moveToward } from "../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp } from "../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../policy/greedy.mjs";
import { bestArmor, catalogueMarks, chassisFor, classFeatureSlugs, coverageOf, primarySkill, rollCheck, skillModifier } from "./paizo.mjs";

const CLS = "runesmith";

/** equipment/maul.json. */
const MAUL = { id: "maul", name: "Maul", die: "d12", type: "bludgeoning", traits: ["shove"], group: "hammer" };

/* ------------------------------------------------------------------------------------------------ */
/*  Runes                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

const half = (L) => Math.ceil(L / 2);

/** Runes this spec plays: where they go, and what invoking does (a save spec on the bearer, or a function). */
const RUNES = {
    atryl: { name: "Atryl, Rune of Fire", on: "creature", level: 1, invoke: (L) => ({ save: "fortitude", basic: true, damage: `${half(L)}d8`, type: "fire", effects: { criticalFailure: [{ type: "condition", slug: "dazzled", duration: { turns: 1, phase: "start" } }] } }) },
    ranshu: { name: "Ranshu, Rune of Thunder", on: "creature", level: 1, invoke: (L) => ({ save: "fortitude", basic: true, damage: `${half(L)}d8`, type: "electricity" }), static: (L) => 3 + Math.floor((L - 1) / 2) },
    thullax: { name: "Thullax, Rune of Corrosion", on: "creature", level: 1, invoke: (L) => ({ save: "fortitude", basic: true, damage: `${half(L)}d6`, type: "acid", criticalFailurePersistent: 1 + Math.floor((L - 1) / 2) }) },
    esvadir: { name: "Esvadir, Rune of Whetstones", on: "blade", level: 1, invoke: (L) => ({ save: "reflex", basic: true, damage: `${half(L)}d8`, type: "slashing" }) },
    marssyl: { name: "Marssyl, Rune of Impact", on: "bludgeon", level: 1 },
    holtrik: { name: "Holtrik, Rune of Dwarven Ramparts", on: "shield", level: 1 },
    camonica: { name: "Camonica, Rune of Perplexity", on: "creature", level: 1, static: (L) => 2 + Math.floor((L - 1) / 2), invoke: (L) => ({ save: "will", basic: true, damage: `${half(L)}d4`, type: "mental", effects: {
        failure: [{ type: "condition", slug: "stupefied", value: 1, duration: { turns: 1, phase: "start" } }], criticalFailure: [{ type: "condition", slug: "stupefied", value: 2, duration: { turns: 1, phase: "start" } }] } }) },
    lyskel: { name: "Lyskel, Rune of Frost", on: "creature", level: 1, invoke: (L) => ({ save: "fortitude", basic: true, damage: `${half(L)}d4`, type: "cold" }) },
    // forge-new-word.json (20th): the rune of a spell of 4th rank or lower, here Vision of Death (spells/rank-4/vision-of-death.json).
    "new-word": { name: "a New Word (Vision of Death)", on: "creature", level: 20, invoke: () => ({ save: "will", basic: true, damage: "8d6", type: "mental", effects: {
        success: [{ type: "condition", slug: "frightened", value: 1 }], failure: [{ type: "condition", slug: "frightened", value: 2 }], criticalFailure: [{ type: "condition", slug: "frightened", value: 4 }] } }) },
    trolistri: { name: "Trolistri, Rune of Forlorn Sorrow", on: "creature", level: 9, invoke: () => ({ save: "will", area: 15, effects: { failure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 1, phase: "start" } }], criticalFailure: [{ type: "condition", slug: "slowed", value: 2, duration: { turns: 1, phase: "start" } }] } }) },
    cruonign: { name: "Cruonign, Rune of Leeching", on: "blade", level: 9, invoke: (L) => ({ save: "fortitude", basic: true, damage: `${4 + Math.floor((L - 9) / 2)}d10`, type: "void", cone: 30 }) },
};
const FIRST = ["atryl", "ranshu", "thullax", "esvadir", "marssyl", "holtrik", "camonica", "lyskel"];
/**
 * The tradition each rune carries (AoN's traits). A rune with the magical trait takes whichever tradition the runesmith is
 * trained in as it is applied (`class-features/runesmith/runes.json`): read as any of the four, all trained.
 */
const TRADITIONS = ["arcane", "divine", "occult", "primal"];
const TRADITION = { atryl: "primal", ranshu: "primal", lyskel: "primal", thullax: "arcane", trolistri: "arcane", camonica: "occult" };
const traditionsOf = (slug) => (TRADITION[slug] ? [TRADITION[slug]] : TRADITIONS);
/** Whether `slugs` can carry the traditions of `wanted`, one each. */
const carries = (slugs, wanted) => !wanted.length || traditionsOf(slugs[0]).some((t) => wanted.includes(t) && carries(slugs.slice(1), wanted.filter((w) => w !== t)));
/**
 * Diacritic runes (5th, AoN): drawn on another rune, each changes its invocation.
 *   ur-  status bonus of 2 + half the level to its damage     en-  every other creature within 15 feet of the bearer takes it too
 *   kit- -1 status to the bearer's save                       sun- the rune traces itself back on the bearer
 *   per- it traces itself on another target within 15 feet    av-  another rune within 15 feet is invoked with it
 * Sun-, per- and av- come once every 10 minutes, one copy at a time.
 */
const DIACRITICS = ["ur-", "en-", "kit-", "sun-", "per-", "av-"];
const ONCE = new Set(["sun-", "per-", "av-"]);
const DEGREE_NAMES = ["criticalFailure", "failure", "success", "criticalSuccess"];
const NINTH = ["trolistri", "cruonign"];

/* ------------------------------------------------------------------------------------------------ */
/*  Slots and the Default line                                                                       */
/* ------------------------------------------------------------------------------------------------ */

// Re-picked from the Swaps for Band v4 (#207): 8 Vital and 14 Clashing Compound Invocation, over Swiping Trace and Dance of Bloody Ink.
const DEFAULT = {
    [-4]: "maul", [-3]: "atryl", [-2]: "ranshu", [-1]: "esvadir", 0: "marssyl", 5: "thullax", [-5]: "ur-", 9: "trolistri", [-9]: "camonica",
    1: "engraving-strike", 2: "runic-tattoo", 4: "terrifying-invocation", 6: "words-fly-free", 8: "vital-compound-invocation", 10: "chain-of-words",
    12: "distant-invocation", 14: "clashing-compound-invocation", 16: "tracing-trance", 18: "unbounded-invocations", 20: "artists-attendance",
};

const FEATS = {
    1: ["engraving-strike", "smithing-weapons", "rune-ward", "rune-singer", "remote-detonation"],
    2: ["runic-tattoo", "pattern-flight"],
    4: ["terrifying-invocation", "artists-attendance", "ghostly-resonance", "song-of-glorious-invocation", "transpose-etching"],
    6: ["words-fly-free", "tracing-trance", "diacritic-fluency", "engraving-maneuver", "vital-compound-invocation"],
    8: ["swiping-trace", "edifying-trace", "drawn-in-vital-ink"],
    10: ["chain-of-words", "clashing-compound-invocation", "prodigal-rune-singer"],
    12: ["distant-invocation", "astral-compound-invocation", "orbiting-runestone"],
    14: ["dance-of-bloody-ink", "define-the-canvas", "henge-gate", "unerring-runic-attraction"],
    16: ["maze-of-runes", "by-your-name", "return-unto-runes"],
    18: ["unbounded-invocations", "annihilating-compound-invocation"],
    20: ["generational-rune-singer", "shades-of-meaning", "stone-forge-of-the-first", "forge-new-word"],
};
const FEAT_LEVELS = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
const PLAYED = Object.values(FEATS).flat();
const NEEDS = {
    "words-fly-free": (feats) => feats.has("runic-tattoo"), "song-of-glorious-invocation": (feats) => feats.has("rune-singer"),
    "prodigal-rune-singer": (feats) => feats.has("rune-singer"), "generational-rune-singer": (feats) => feats.has("prodigal-rune-singer"),
    "diacritic-fluency": (feats, runes) => DIACRITICS.some((d) => runes.has(d)), "shades-of-meaning": (feats) => feats.has("diacritic-fluency"),
};
/** The weapon Slot (-4): the maul, or a bow whose arrows carry runes (Remote Detonation, Pattern Flight, Unerring Runic Attraction, Henge Gate). */
const WEAPONS = ["maul", "shortbow"];
/** `equipment/shortbow.json`: martial, 1d6 piercing, deadly d10, range 60, reload 0. */
const SHORTBOW = { id: "shortbow", die: "d6", type: "piercing", traits: ["deadly-d10", "ranged"], range: 60, attribute: "dex", damageAttribute: null, group: "bow" };
const MELEE_ONLY = new Set(["engraving-strike", "smithing-weapons", "swiping-trace", "dance-of-bloody-ink", "engraving-maneuver", "drawn-in-vital-ink"]);
const BOW_ONLY = new Set(["remote-detonation", "pattern-flight", "unerring-runic-attraction", "henge-gate"]);

function slotTable() {
    const slots = { [-4]: WEAPONS, [-3]: FIRST, [-2]: FIRST, [-1]: FIRST, 0: FIRST, 5: FIRST, [-5]: [...DIACRITICS, ...FIRST], 9: NINTH, [-9]: [...NINTH, ...FIRST, ...DIACRITICS] };
    for (const k of [-4, -3, -2, -1, 0, 5, -5, 9, -9]) slots[k] = [DEFAULT[k], ...slots[k].filter((r) => r !== DEFAULT[k])];
    for (const l of FEAT_LEVELS) {
        const played = Object.entries(FEATS).filter(([x]) => Number(x) <= l).flatMap(([, s]) => s);
        slots[l] = [...new Set([DEFAULT[l], ...played])];
    }
    return slots;
}

const CHASSIS = "a proficiency or save step, from the snapshot's chassis (corrected for the class DC and Forged Endurance)";
const MARKS = catalogueMarks({
    modelled: {
        [CHASSIS]: ["weapon-expertise", "reflex-expertise", "expert-runes", "forged-endurance", "perception-expertise", "medium-armor-expertise",
            "weapon-mastery", "masterful-runes", "legendary-runes", "medium-armor-mastery"],
    },
    inert: {
        "crafting, downtime and exploration": ["runic-crafter", "assured-runic-crafter", "invisible-ink", "writing-on-the-wall", "runic-correspondence",
            "seek-the-hidden-glyphs", "elemental-revision", "expanded-glossary", "living-lexicon", "overloaded-ammunition"],
        "the Builds here use no shield": ["shield-block", "fortifying-knock", "runic-reprisal"],
        "a familiar never acts in the benchmark's fights (a familiar cannot Strike)": ["glyph-familiar", "enhanced-glyph-familiar"],
        "the sigil cantrip marks an object or creature: utility": ["backup-runic-enhancement"],
        "a precise sense of rune-bearers adds nothing while the policy already sees every creature (no hidden or undetected state exists)": ["runesight"],
    },
    unmodelled: {},
});

export const meta = {
    id: CLS,
    name: "Runesmith",
    catalogue: { class: CLS },
    subclasses: ["default"],
    defaultSubclass: "default",
    slots: slotTable(),
    handles: [...PLAYED, ...Object.keys(RUNES), "runes", "runic-repertoire", "runic-optimization", "greater-runic-optimization"],
    partial: {
        runes: "only the runes in `RUNES` are played; diacritics and the rest of the list are not",
        "runic-repertoire": "the repertoire's runes beyond the six Slots are not chosen",
        "return-unto-runes": "the +4 to AC is played; a spell that misses is not sealed in a rune to be traced",
        "henge-gate": "the runesmith's own arrows take the rune; an ally's shot through the gate does not",
        "tracing-trance": "the extra action is not barred from anything but invocations",
    },
    marks: MARKS,
};

export function buildOf(level, picks = {}) {
    const rune = (k, list) => (list.includes(picks[k]) ? picks[k] : DEFAULT[k]);
    const repertoire = new Set([rune(-3, FIRST), rune(-2, FIRST), rune(-1, FIRST), rune(0, FIRST)]);
    // runic-repertoire.json: four runes known at 1st, six at 5th, eight at 9th (two more at 13th and at 17th, which no line here has a use for).
    if (level >= 5) repertoire.add(rune(5, FIRST)).add(rune(-5, [...DIACRITICS, ...FIRST]));
    if (level >= 9) repertoire.add(rune(9, NINTH)).add(rune(-9, [...NINTH, ...FIRST, ...DIACRITICS]));
    const bow = picks[-4] === "shortbow";
    const feats = new Set();
    for (const l of FEAT_LEVELS) {
        if (l > level) continue;
        const f = picks[l] ?? DEFAULT[l];
        if (f && f !== "none") feats.add(f);
    }
    for (const f of [...feats]) if ((bow ? MELEE_ONLY : BOW_ONLY).has(f)) feats.delete(f);
    for (const f of [...feats]) if (NEEDS[f] && !NEEDS[f](feats, repertoire)) feats.delete(f);
    if (feats.has("forge-new-word")) repertoire.add("new-word");
    return { repertoire, feats, bow };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Rune state                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function rs(owner) {
    return (owner.memory.runesmith ??= { runes: [], moved: new Set(), flourished: -1, trance: -1, tattoo: true, marssylNext: null, immune: new Set(), chained: false, n: 0, cfg: null, spent: new Set(), fluent: false, named: null, inked: null, stone: null, canvas: null, henge: null, forge: null });
}

function place(owner, slug, bearer, kind, extra = {}) {
    const s = rs(owner);
    if (kind === "traced") s.runes = s.runes.filter((r) => !(r.slug === slug && r.bearer === bearer && r.kind === "traced"));
    const r = { id: ++s.n, slug, bearer, kind, turns: kind === "traced" ? 2 : Infinity, dia: null, ...extra };
    s.runes.push(r);
    // diacritic-fluency.json (6th, free, once every 10 minutes) and shades-of-meaning.json (20th, every Trace): a diacritic drawn with the rune.
    const cfg = s.cfg;
    if (kind === "traced" && cfg && (cfg.b.feats.has("shades-of-meaning") || (cfg.b.feats.has("diacritic-fluency") && !s.fluent))) {
        const best = bestDiacritic(cfg.fight, owner, cfg, r);
        if (best) {
            r.dia = best.dia;
            s.fluent = true;
        }
    }
    return r;
}

/** The diacritic worth most on `r` now, and what it adds to its invocation. */
function bestDiacritic(fight, owner, cfg, r) {
    const s = rs(owner);
    const base = RUNES[r.slug].invoke?.(cfg.level);
    if (r.dia || r.faint || !base || (RUNES[r.slug].on === "creature" && r.bearer.side === owner.side)) return null;
    const plain = invokeWorth(fight, owner, cfg, { ...r, dia: null });
    const near = foesOf(fight, owner).filter((f) => f !== r.bearer && isUp(f) && distance(f, r.bearer) <= 15);
    let best = null;
    for (const dia of [...DIACRITICS.filter((d) => cfg.b.repertoire.has(d)), ...(s.named?.target === r.bearer ? ["name"] : [])]) {
        // One copy of each of the three that come back, and none again once invoked.
        if (ONCE.has(dia) && (s.spent.has(dia) || s.runes.some((x) => x.dia === dia))) continue;
        if (["ur-", "en-", "kit-"].includes(dia) && !base.damage) continue;
        let v;
        if (dia === "sun-") v = 0.7 * plain;
        else if (dia === "per-") v = near.length ? 0.7 * plain : 0;
        else if (dia === "av-") v = Math.max(0, ...s.runes.filter((x) => x !== r && !x.faint && near.includes(x.bearer)).map((x) => invokeWorth(fight, owner, cfg, x)));
        else v = invokeWorth(fight, owner, cfg, { ...r, dia }) - plain;
        if (v > (best?.v ?? 0)) best = { dia, v };
    }
    return best;
}

const creatureRunes = (cfg) => [...cfg.b.repertoire].filter((r) => RUNES[r]?.on === "creature");

/** The worth of invoking `rune` now: its save's expected damage and conditions over who it catches. */
function invokeWorth(fight, owner, cfg, r) {
    const def = RUNES[r.slug];
    if (!def.invoke && r.slug !== "marssyl") return 0;
    if (r.slug === "marssyl") {
        const wielder = r.bearer;
        return isUp(wielder) && foesOf(fight, wielder).some((f) => distance(f, wielder) <= 5) ? 0.6 * averageOf(`${cfg.dice}d12`) : 0;
    }
    const { action, targets } = invokeAction(fight, owner, cfg, r);
    return targets.reduce((s, t) => {
        const { ev, p } = saveEV(fight, owner, action, t);
        let v = ev;
        for (const [i, deg] of DEGREE_NAMES.entries()) for (const e of action.effects?.[deg] ?? []) v += p[i] * effectValue(fight, owner, t, e);
        // What makes the save harder is worth about 7% of the damage a point.
        if (action.harder && action.damage && t === r.bearer) v -= 0.07 * action.harder.value * averageOf(action.damage);
        return s + (t.side === owner.side ? -1 : 1) * v;
    }, 0);
}

const inForge = (fight, s, r) => !!s.forge && s.forge.until >= fight.round && distance(r.bearer, s.forge.point) <= 60;

/** The save an invoked rune asks, and of whom. */
function invokeAction(fight, owner, cfg, r) {
    const def = RUNES[r.slug];
    const inv = def.invoke(cfg.level);
    const action = { id: `invoke-${r.slug}`, feature: def.name, kind: "save", dc: "class", traits: ["runesmith", "invocation"], ...inv };
    // Atryl's passive: its bearer's fire resistance is 5 lower, and 1 more every 2 levels.
    if (r.slug === "atryl") action.ignoresResistance = [{ amount: 5 + Math.floor((cfg.level - 1) / 2), types: ["fire"] }];
    if (action.damage && r.dia === "ur-") action.damage = `${action.damage}+${2 + Math.floor(cfg.level / 2)}`;
    if (action.damage && r.dia === "name" && rs(owner).named?.critical) action.damage = `${action.damage}+${Math.floor(cfg.level / 2)}`;
    const harder = r.dia === "name" ? { value: -2, type: "circumstance" } : r.dia === "kit-" ? { value: -1, type: "status" } : r.harder;
    if (harder) action.harder = harder;
    let targets = [];
    if (def.on === "creature") {
        if (inv.area) targets = foesOf(fight, owner).filter((f) => distance(f, r.bearer) <= inv.area && !rs(owner).immune.has(`${r.slug}:${f.id}`));
        else targets = isUp(r.bearer) ? [r.bearer] : [];
    } else if (inv.cone) {
        targets = areaTargets(fight, r.bearer, { area: { type: "cone", size: inv.cone } }, null);
    } else {
        const near = foesOf(fight, r.bearer).filter((f) => distance(f, r.bearer) <= 5);
        targets = near.length ? [near[0]] : [];
    }
    if (r.dia === "en-" && action.damage) targets = [...targets, ...fight.combatants.filter((x) => isUp(x) && !targets.includes(x) && x !== r.bearer && distance(x, r.bearer) <= 15)];
    return { action, targets };
}

/** Invoke one rune: its effect, then it fades (an etched rune until the next rest, the tattoo until the next day). */
function invoke(fight, owner, cfg, r) {
    const s = rs(owner);
    // stone-forge-of-the-first.json (20th): within 60 feet of the forge an invoked rune turns faint instead of fading: its passive stays.
    if (s.runes.includes(r) && inForge(fight, s, r)) r.faint = true;
    else s.runes = s.runes.filter((x) => x !== r);
    if (r.kind === "tattoo") s.tattoo = false;
    if (r.slug === "marssyl") {
        s.marssylNext = { wielder: r.bearer, round: fight.round };
        return;
    }
    const { action, targets } = invokeAction(fight, owner, cfg, r);
    if (!targets.length) return;
    // What makes the save harder is on the bearer for this save alone.
    if (action.harder) addEffect(r.bearer, { slug: "rune-harder", feature: RUNES[r.slug].name, saveBonuses: [{ ...action.harder, vs: "runesmith" }] }, owner.id);
    const results = saveAction(fight, owner, { action, targets });
    if (action.harder) r.bearer.effects = r.bearer.effects.filter((e) => e.slug !== "rune-harder");
    if (ONCE.has(r.dia)) {
        s.spent.add(r.dia);
        const near = foesOf(fight, owner).filter((f) => f !== r.bearer && isUp(f) && distance(f, r.bearer) <= 15);
        if (r.dia === "sun-" && isUp(r.bearer)) place(owner, r.slug, r.bearer, "traced");
        if (r.dia === "per-" && near.length) place(owner, r.slug, near[0], "traced");
        if (r.dia === "av-") {
            const next = s.runes.filter((x) => x !== r && !x.faint && near.includes(x.bearer)).map((x) => ({ x, v: invokeWorth(fight, owner, cfg, x) })).sort((a, b) => b.v - a.v)[0];
            if (next) invoke(fight, owner, cfg, next.x);
        }
    }
    if (r.slug === "trolistri") for (const t of targets) s.immune.add(`trolistri:${t.id}`);
    if (action.criticalFailurePersistent) results.forEach((res, i) => { if (res.degree === 0 && isUp(targets[i])) targets[i].persistent.push({ formula: String(action.criticalFailurePersistent), type: "acid", source: owner.id, feature: RUNES[r.slug].name }); });
    if (r.slug === "cruonign" && targets.length && isUp(r.bearer)) heal(fight, owner, r.bearer, 12 + 3 * Math.floor((cfg.level - 9) / 2), RUNES.cruonign.name);
}

/** The runes invocable now: within the invocation range of the runesmith, with something to do. */
function invocable(fight, owner, cfg) {
    return rs(owner).runes.filter((r) => !r.faint && isUp(r.bearer) && distance(owner, r.bearer) <= cfg.invokeRange && (RUNES[r.slug].invoke || r.slug === "marssyl")
        && !(RUNES[r.slug].on === "creature" && r.bearer.side === owner.side))
        .map((r) => ({ r, v: invokeWorth(fight, owner, cfg, r) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
}

/** The best creature rune to put on `target`, and its worth (an invocation later, Ranshu's static now). */
function bestTrace(fight, owner, cfg, target) {
    let best = null;
    for (const slug of creatureRunes(cfg)) {
        if (rs(owner).runes.some((r) => r.slug === slug && r.bearer === target && !r.faint)) continue;
        if (slug === "trolistri" && foesOf(fight, owner).filter((f) => distance(f, target) <= 15 && !rs(owner).immune.has(`trolistri:${f.id}`)).length < 1) continue;
        let v = 0.85 * invokeWorth(fight, owner, cfg, { slug, bearer: target, kind: "traced" });
        if (slug === "ranshu") v += 0.6 * RUNES.ranshu.static(cfg.level);
        if (slug === "camonica" && target.spec.spellDC) v += 0.8 * RUNES.camonica.static(cfg.level);
        if (!best || v > best.v) best = { slug, v };
    }
    return best;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Actions                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

function traceAction(cfg, cost) {
    return {
        id: `trace-rune-${cost}`, name: `Trace Rune (${cost})`, feature: "Trace Rune", kind: "custom", cost, traits: ["concentrate", "manipulate", "runesmith"],
        candidates: (fight, owner) => foesOf(fight, owner).filter((f) => distance(owner, f) <= (rs(owner).inked === f ? 60 : cost === 1 ? 5 : 30)).map((f) => {
            const b = bestTrace(fight, owner, cfg, f);
            return b ? { targets: [f], rune: b.slug, worth: b.v } : null;
        }).filter(Boolean),
        score: (fight, owner, cand) => cand.worth,
        run: (fight, owner, choice) => place(owner, choice.rune, choice.targets[0], "traced"),
    };
}

/** A diacritic traced on a rune already drawn: 1 action on one beside the runesmith, 2 within 30 feet. */
function diacriticAction(cfg, cost) {
    return {
        id: `trace-diacritic-${cost}`, name: `Trace a diacritic (${cost})`, feature: "Trace a diacritic", kind: "custom", cost, traits: ["concentrate", "manipulate", "runesmith"],
        candidates: (fight, owner) => rs(owner).runes.filter((r) => isUp(r.bearer) && (cost === 1 ? distance(owner, r.bearer) <= 5 : distance(owner, r.bearer) > 5 && distance(owner, r.bearer) <= 30)).map((r) => {
            const b = bestDiacritic(fight, owner, cfg, r);
            return b ? { targets: [r.bearer], rune: r, dia: b.dia, worth: 0.85 * b.v } : null;
        }).filter(Boolean),
        score: (fight, owner, cand) => cand.worth,
        run: (fight, owner, choice) => { choice.rune.dia = choice.dia; },
    };
}

/**
 * A compound invocation: two runes (or four) of given traditions invoked as one action, with an effect of its own on one
 * creature within 30 feet of every bearer. `pairs` lists the sets of traditions that serve.
 */
function compound(cfg, { id, name, pairs, save = null, heals = 0 }) {
    const action = save && { id, feature: name, kind: "save", dc: "class", traits: ["runesmith", "invocation"], ...save };
    const n = pairs[0].length;
    const sets = (list) => {
        const out = [];
        const walk = (from, acc) => {
            if (acc.length === n) {
                if (pairs.some((p) => carries(acc.map((x) => x.r.slug), p))) out.push(acc);
                return;
            }
            for (let i = from; i < list.length; i++) walk(i + 1, [...acc, list[i]]);
        };
        walk(0, []);
        return out.sort((a, b) => b.reduce((s, x) => s + x.v, 0) - a.reduce((s, x) => s + x.v, 0));
    };
    const own = (fight, owner, t) => {
        if (heals) return Math.min(t.maxHp - t.hp, heals) * 0.6;
        const { ev, p } = saveEV(fight, owner, action, t);
        return ev + DEGREE_NAMES.reduce((s, deg, i) => s + (action.effects?.[deg] ?? []).reduce((x, e) => x + p[i] * effectValue(fight, owner, t, e), 0), 0);
    };
    return {
        id, name, feature: name, kind: "custom", cost: 1, traits: ["invocation", "runesmith"],
        candidates: (fight, owner) => {
            if (rs(owner).trance === fight.round) return [];
            const set = sets(invocable(fight, owner, cfg).slice(0, 8))[0];
            if (!set) return [];
            const pool = (heals ? alliesOf(fight, owner) : foesOf(fight, owner)).filter((c) => isUp(c) && set.every((x) => distance(c, x.r.bearer) <= 30));
            const t = pool.map((c) => ({ c, v: own(fight, owner, c) })).sort((a, b) => b.v - a.v)[0]?.c;
            return t ? [{ targets: [t], set }] : [];
        },
        score: (fight, owner, cand) => (cand.set ? cand.set.reduce((s, x) => s + x.v, 0) + own(fight, owner, cand.targets[0]) : 0),
        run: (fight, owner, choice) => {
            for (const x of choice.set) if (isUp(owner)) invoke(fight, owner, cfg, x.r);
            const t = choice.targets[0];
            if (!isUp(t) || !isUp(owner)) return;
            if (heals) heal(fight, owner, t, heals, name);
            else saveAction(fight, owner, { action, targets: [t] });
        },
    };
}

function invokeAction2(cfg) {
    return {
        id: "invoke-rune", name: "Invoke Rune", feature: "Invoke Rune", kind: "custom", cost: 1, traits: ["concentrate", "invocation", "runesmith"],
        candidates: (fight, owner) => {
            if (rs(owner).trance === fight.round) return [];
            const list = invocable(fight, owner, cfg);
            return list.length ? [{ targets: [], picks: list.slice(0, cfg.maxInvoke) }] : [];
        },
        score: (fight, owner, cand) => cand.picks.reduce((s, x) => s + x.v, 0),
        run: (fight, owner, choice) => {
            for (const { r } of choice.picks) if (isUp(owner)) invoke(fight, owner, cfg, r);
        },
    };
}

/** The Strike as a variant that traces a rune on a hit: Engraving Strike. */
function engravingStrike(cfg) {
    return {
        id: "engraving-strike", name: "Engraving Strike", feature: "Engraving Strike", kind: "custom", cost: 1, traits: ["attack", "flourish", "runesmith"],
        candidates: (fight, owner) => (rs(owner).flourished === fight.round ? [] : foesOf(fight, owner).filter((f) => distance(owner, f) <= 5).map((f) => ({ targets: [f] }))),
        score: (fight, owner, cand, state) => {
            const t = cand.targets[0];
            const s = scoreOf(fight, owner, { action: cfg.main, targets: [t] }, state);
            const b = bestTrace(fight, owner, cfg, t);
            return s + (b ? 0.6 * b.v : 0);
        },
        run: (fight, owner, choice) => {
            rs(owner).flourished = fight.round;
            const t = choice.targets[0];
            const r = strike(fight, owner, { action: cfg.main, targets: [t] });
            if (r?.degree >= SUCCESS && isUp(t)) {
                const b = bestTrace(fight, owner, cfg, t);
                if (b) place(owner, b.slug, t, "traced");
            }
        },
    };
}

function featActions(cfg) {
    const f = cfg.b.feats;
    const out = [];
    if (f.has("engraving-strike")) out.push(engravingStrike(cfg));
    if (f.has("terrifying-invocation")) {
        // terrifying-invocation.json: 1 action; Demoralize a target within 30 feet, then Invoke one Rune on it.
        out.push({
            id: "terrifying-invocation", name: "Terrifying Invocation", feature: "Terrifying Invocation", kind: "custom", cost: 1, traits: ["invocation", "runesmith"],
            candidates: (fight, owner) => {
                if (rs(owner).trance === fight.round) return [];
                return invocable(fight, owner, cfg).filter((x) => RUNES[x.r.slug].on === "creature" && !x.r.bearer.immuneTo.has(`demoralize:${owner.id}`)).slice(0, 1).map((x) => ({ targets: [x.r.bearer], pick: x }));
            },
            score: (fight, owner, cand) => cand.pick.v + 0.4 * effectValue(fight, owner, cand.targets[0], { type: "condition", slug: "frightened", value: 1 }),
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                t.immuneTo.add(`demoralize:${owner.id}`);
                const r = rollCheck(fight, owner, { base: cfg.intimidation, domains: DOMAINS.skill("intimidation"), target: t, dcBase: 10 + (t.spec.saves?.will ?? 0), dcDomains: DOMAINS.saveDC("will") });
                if (r.degree >= SUCCESS) addCondition(t, { slug: "frightened", value: r.degree === CRITICAL_SUCCESS ? 2 : 1, source: owner.id, feature: "Terrifying Invocation" });
                invoke(fight, owner, cfg, choice.pick.r);
            },
        });
    }
    if (f.has("words-fly-free")) {
        // words-fly-free.json: 1 action, the Runic Tattoo unfaded; its rune traced on every target in a 15-foot cone.
        out.push({
            id: "words-fly-free", name: "Words Fly Free", feature: "Words Fly Free", kind: "custom", cost: 1, traits: ["manipulate", "runesmith"],
            candidates: (fight, owner) => {
                if (!rs(owner).tattoo) return [];
                const t = areaTargets(fight, owner, { area: { type: "cone", size: 15 } }, null).filter((x) => !rs(owner).runes.some((r) => r.slug === cfg.tattoo && r.bearer === x));
                return t.length ? [{ targets: t }] : [];
            },
            score: (fight, owner, cand) => cand.targets.reduce((s, t) => s + 0.85 * invokeWorth(fight, owner, cfg, { slug: cfg.tattoo, bearer: t, kind: "traced" }), 0) - (cand.targets.length < 2 ? 3 : 0),
            run: (fight, owner, choice) => {
                rs(owner).tattoo = false;
                rs(owner).runes = rs(owner).runes.filter((r) => r.kind !== "tattoo");
                for (const t of choice.targets) place(owner, cfg.tattoo, t, "traced");
            },
        });
    }
    if (f.has("swiping-trace")) {
        // swiping-trace.json: 3 actions, flourish; one Strike compared against two enemies in reach (rolled apart here),
        // the same rune traced on each hit; two attacks for the penalty.
        out.push({
            id: "swiping-trace", name: "Swiping Trace", feature: "Swiping Trace", kind: "custom", cost: 3, traits: ["attack", "flourish", "runesmith"], attacksCounted: 2,
            candidates: (fight, owner) => {
                if (rs(owner).flourished === fight.round) return [];
                const t = foesOf(fight, owner).filter((x) => distance(owner, x) <= 5);
                return t.length >= 2 ? [{ targets: t.slice(0, 2) }] : [];
            },
            score: (fight, owner, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, owner, { action: cfg.main, targets: [t] }, state) + 0.5 * (bestTrace(fight, owner, cfg, t)?.v ?? 0), 0),
            run: (fight, owner, choice) => {
                rs(owner).flourished = fight.round;
                const made = owner.attacksMade;
                const slug = bestTrace(fight, owner, cfg, choice.targets[0])?.slug;
                for (const t of choice.targets) {
                    const r = strike(fight, owner, { action: cfg.main, targets: [t] }, { attacksMade: made });
                    if (r?.degree >= SUCCESS && isUp(t) && slug) place(owner, slug, t, "traced");
                }
                owner.attacksMade = made + 2;
            },
        });
    }
    if (f.has("chain-of-words")) {
        // chain-of-words.json: 2 actions, once per 10 minutes; Invoke two Runes within 60 feet, and 5d6 force (+1d6 at 12th
        // and every 2 levels) to every creature on the line between them, basic Reflex.
        const n = 5 + (cfg.level >= 12 ? 1 + Math.floor((cfg.level - 12) / 2) : 0);
        const chain = { id: "chain-of-words-line", feature: "Chain of Words", kind: "save", dc: "class", save: "reflex", basic: true, damage: `${n}d6`, type: "force",
            effects: { criticalFailure: [{ type: "condition", slug: "immobilized", duration: { turns: 1, phase: "start" } }] } };
        out.push({
            id: "chain-of-words", name: "Chain of Words", feature: "Chain of Words", kind: "custom", cost: 2, traits: ["force", "invocation", "runesmith"], frequency: { per: "encounter", max: 1 },
            candidates: (fight, owner) => {
                if (rs(owner).trance === fight.round) return [];
                const list = rs(owner).runes.filter((r) => isUp(r.bearer) && distance(owner, r.bearer) <= cfg.invokeRange + 30 && RUNES[r.slug].invoke && r.bearer.side !== owner.side);
                if (list.length < 2) return [];
                const [a, b] = list.slice(0, 2);
                // Between the two bearers: on the 5-foot line from one to the other (engine/grid.mjs).
                const line = { type: "line", from: a.bearer, toward: centreOf(b.bearer), size: distance(a.bearer, b.bearer) + 5 };
                const between = foesOf(fight, owner).filter((x) => x !== a.bearer && x !== b.bearer && inArea(line, x)).slice(0, 3);
                return [{ targets: between, pair: [a, b] }];
            },
            score: (fight, owner, cand) => cand.pair.reduce((s, r) => s + invokeWorth(fight, owner, cfg, r), 0) + cand.targets.reduce((s, t) => s + saveEV(fight, owner, chain, t).ev, 0),
            run: (fight, owner, choice) => {
                for (const r of choice.pair) invoke(fight, owner, cfg, r);
                const between = choice.targets.filter(isUp);
                if (between.length) saveAction(fight, owner, { action: chain, targets: between });
            },
        });
    }
    if (f.has("dance-of-bloody-ink")) {
        // dance-of-bloody-ink.json: 3 actions; Invoke a Rune on the wielded weapon and Strike, Step, Strike again (one
        // penalty for both); the second hit traces a rune.
        out.push({
            id: "dance-of-bloody-ink", name: "Dance of Bloody Ink", feature: "Dance of Bloody Ink", kind: "custom", cost: 3, traits: ["attack", "runesmith"], attacksCounted: 2,
            candidates: (fight, owner) => {
                const weaponRune = rs(owner).runes.find((r) => r.bearer === owner && r.kind === "etched");
                if (!weaponRune) return [];
                const t = foesOf(fight, owner).filter((x) => distance(owner, x) <= 10);
                return t.length ? [{ targets: [t[0], t[1] ?? t[0]], rune: weaponRune }] : [];
            },
            score: (fight, owner, cand, state) => invokeWorth(fight, owner, cfg, cand.rune) + cand.targets.reduce((s, t) => s + scoreOf(fight, owner, { action: cfg.main, targets: [t] }, state), 0) + 0.5 * (bestTrace(fight, owner, cfg, cand.targets[1])?.v ?? 0),
            run: (fight, owner, choice) => {
                invoke(fight, owner, cfg, choice.rune);
                const made = owner.attacksMade;
                const [a, b] = choice.targets;
                if (isUp(a)) strike(fight, owner, { action: cfg.main, targets: [a] }, { attacksMade: made });
                const second = isUp(b) ? b : foesOf(fight, owner).find((x) => distance(owner, x) <= 10);
                if (second) {
                    if (distance(owner, second) > 5) moveToward(null, owner, second, 5, 5);
                    const r = strike(fight, owner, { action: cfg.main, targets: [second] }, { attacksMade: made });
                    if (r?.degree >= SUCCESS && isUp(second)) {
                        const bt = bestTrace(fight, owner, cfg, second);
                        if (bt) place(owner, bt.slug, second, "traced");
                    }
                }
                owner.attacksMade = made + 2;
            },
        });
    }
    if (f.has("artists-attendance")) {
        // artists-attendance.json: 2 actions, flourish; Stride twice, then Trace a Rune on a target next to a rune-bearer.
        out.push({
            id: "artists-attendance", name: "Artist's Attendance", feature: "Artist's Attendance", kind: "custom", cost: 2, traits: ["flourish", "runesmith"],
            candidates: (fight, owner) => {
                if (rs(owner).flourished === fight.round || has(owner, "immobilized")) return [];
                return foesOf(fight, owner).filter((x) => distance(owner, x) > 5 && distance(owner, x) <= 2 * (owner.spec.speed ?? 25) + 5 && rs(owner).runes.some((r) => r.bearer === x)).map((x) => ({ targets: [x] }));
            },
            score: (fight, owner, cand) => 0.8 * Math.max(1, threatPerAction(fight, owner)) + (bestTrace(fight, owner, cfg, cand.targets[0])?.v ?? 0) * 0.85,
            run: (fight, owner, choice) => {
                rs(owner).flourished = fight.round;
                const t = choice.targets[0];
                moveToward(null, owner, t, 2 * (owner.spec.speed ?? 25), 5);
                const b = distance(owner, t) <= 5 ? bestTrace(fight, owner, cfg, t) : null;
                if (b) place(owner, b.slug, t, "traced");
            },
        });
    }
    if (DIACRITICS.some((d) => cfg.b.repertoire.has(d)) || f.has("by-your-name")) out.push(diacriticAction(cfg, 1), diacriticAction(cfg, 2));
    const L = cfg.level;
    const stupefied = (value) => [{ type: "condition", slug: "stupefied", value, duration: { turns: 2, phase: "end" } }];
    const sickened = (value) => [{ type: "condition", slug: "sickened", value }];
    if (f.has("vital-compound-invocation")) out.push(compound(cfg, { id: "vital-compound-invocation", name: "Vital Compound Invocation", pairs: [["divine", "primal"]], heals: 5 + 2 * L }));
    if (f.has("clashing-compound-invocation")) {
        out.push(compound(cfg, {
            id: "clashing-compound-invocation", name: "Clashing Compound Invocation", pairs: [["arcane", "divine"], ["occult", "primal"]],
            save: { save: "fortitude", effects: { success: sickened(1), failure: sickened(1), criticalFailure: sickened(2) } },
        }));
    }
    if (f.has("astral-compound-invocation")) {
        out.push(compound(cfg, {
            id: "astral-compound-invocation", name: "Astral Compound Invocation", pairs: [["arcane", "occult"]],
            save: { save: "will", effects: { success: stupefied(1), failure: stupefied(2), criticalFailure: stupefied(3) } },
        }));
    }
    if (f.has("annihilating-compound-invocation")) {
        out.push(compound(cfg, {
            id: "annihilating-compound-invocation", name: "Annihilating Compound Invocation", pairs: [TRADITIONS],
            save: { save: "fortitude", basic: true, damage: "10d4", type: "force" },
        }));
    }
    if (f.has("rune-singer")) {
        // rune-singer.json (1st): the 2-action Trace sung for 1, without the manipulate trait, once every 10 minutes; prodigal-rune-singer.json
        // (10th): once a round; generational-rune-singer.json (20th): at will, within 60 feet.
        const free = f.has("generational-rune-singer");
        const sung = traceAction(cfg, 2);
        out.push({
            ...sung, id: "sung-trace", name: "Trace with song", feature: "rune-singer", cost: 1, traits: ["concentrate", "auditory", "runesmith"],
            ...(f.has("prodigal-rune-singer") ? {} : { frequency: { per: "encounter", max: 1 } }),
            candidates: (fight, owner) => {
                if (!free && rs(owner).sungRound === fight.round) return [];
                return foesOf(fight, owner).filter((x) => distance(owner, x) <= (free ? 60 : 30)).map((x) => {
                    const b = bestTrace(fight, owner, cfg, x);
                    return b ? { targets: [x], rune: b.slug, worth: b.v } : null;
                }).filter(Boolean);
            },
            run: (fight, owner, choice) => {
                rs(owner).sungRound = fight.round;
                sung.run(fight, owner, choice);
            },
        });
    }
    if (f.has("song-of-glorious-invocation")) {
        // song-of-glorious-invocation.json (4th, once every 10 minutes): one rune invoked on each of up to three bearers within 30 feet.
        const perBearer = (list) => [...new Map([...list].reverse().map((x) => [x.r.bearer.id, x])).values()].sort((a, b) => b.v - a.v).slice(0, 3);
        out.push({
            id: "song-of-glorious-invocation", name: "Song of Glorious Invocation", feature: "Song of Glorious Invocation", kind: "custom", cost: 1,
            traits: ["auditory", "concentrate", "invocation", "runesmith"], frequency: { per: "encounter", max: 1 },
            candidates: (fight, owner) => {
                if (rs(owner).trance === fight.round) return [];
                const set = perBearer(invocable(fight, owner, cfg).filter((x) => distance(owner, x.r.bearer) <= 30));
                return set.length >= 3 ? [{ targets: set.map((x) => x.r.bearer), set }] : [];
            },
            score: (fight, owner, cand) => cand.set.reduce((s, x) => s + x.v, 0),
            run: (fight, owner, choice) => {
                for (const x of choice.set) if (isUp(owner)) invoke(fight, owner, cfg, x.r);
            },
        });
    }
    if (f.has("transpose-etching")) {
        // transpose-etching.json (4th): a creature rune within 30 feet (the tattoo on the runesmith's own skin, one on a lesser foe) moved to
        // another target within 30 feet.
        out.push({
            id: "transpose-etching", name: "Transpose Etching", feature: "Transpose Etching", kind: "custom", cost: 1, traits: ["manipulate", "runesmith"],
            candidates: (fight, owner) => {
                let best = null;
                for (const r of rs(owner).runes) {
                    if (r.faint || RUNES[r.slug].on !== "creature" || distance(owner, r.bearer) > 30) continue;
                    const now = r.bearer.side === owner.side ? 0 : invokeWorth(fight, owner, cfg, r);
                    for (const t of foesOf(fight, owner)) {
                        if (t === r.bearer || distance(owner, t) > 30 || rs(owner).runes.some((x) => x.slug === r.slug && x.bearer === t)) continue;
                        const v = 0.85 * (invokeWorth(fight, owner, cfg, { ...r, bearer: t }) - now);
                        if (v > (best?.v ?? 1)) best = { r, t, v };
                    }
                }
                return best ? [{ targets: [best.t], rune: best.r, worth: best.v }] : [];
            },
            score: (fight, owner, cand) => cand.worth ?? 0,
            run: (fight, owner, choice) => { choice.rune.bearer = choice.targets[0]; },
        });
    }
    if (f.has("engraving-maneuver")) {
        // engraving-maneuver.json (6th, flourish): a Shove with the maul's shove trait; a success also traces a rune on the foe, wherever it lands.
        const shove = {
            id: "engraving-maneuver-shove", feature: "Engraving Maneuver", kind: "check", skill: "athletics", against: "fortitude", reach: 5, traits: ["attack"],
            effects: { criticalSuccess: [{ type: "push", feet: 10 }], success: [{ type: "push", feet: 5 }], criticalFailure: [{ type: "condition", slug: "prone", self: true }] },
        };
        out.push({
            id: "engraving-maneuver", name: "Engraving Maneuver", feature: "Engraving Maneuver", kind: "custom", cost: 1, traits: ["attack", "flourish", "runesmith"],
            candidates: (fight, owner) => (rs(owner).flourished === fight.round ? [] : foesOf(fight, owner).filter((x) => distance(owner, x) <= 5).map((x) => ({ targets: [x] }))),
            score: (fight, owner, cand, state) => {
                const t = cand.targets[0];
                const p = checkOdds(fight, owner, shove, t, { attacksMade: state.attacksMade });
                return (p[2] + p[3]) * ((bestTrace(fight, owner, cfg, t)?.v ?? 0) + 0.4 * threatPerAction(fight, t));
            },
            run: (fight, owner, choice) => {
                rs(owner).flourished = fight.round;
                const t = choice.targets[0];
                const r = checkAction(fight, owner, { action: shove, targets: [t] });
                const b = r?.degree >= SUCCESS && isUp(t) ? bestTrace(fight, owner, cfg, t) : null;
                if (b) place(owner, b.slug, t, "traced");
            },
        });
    }
    if (f.has("orbiting-runestone")) {
        // orbiting-runestone.json (12th): a stone of 10 Hit Points with a damaging rune on it; a Strike that hits meets it on a flat 11, and as
        // it breaks the rune is invoked on an attacker within 15 feet (the plugin's beforeDamage).
        const slug = ["atryl", "ranshu", "thullax", "lyskel", "camonica"].find((x) => cfg.b.repertoire.has(x));
        if (slug) {
            out.push({
                id: "orbiting-runestone", name: "Orbiting Runestone", feature: "Orbiting Runestone", kind: "custom", cost: 1, traits: ["concentrate", "runesmith"],
                candidates: (fight, owner) => (rs(owner).stone ? [] : [{ targets: [] }]),
                score: (fight, owner) => {
                    const foe = foesOf(fight, owner).filter((x) => distance(owner, x) <= 15)[0];
                    return foe ? 4 + 0.4 * invokeWorth(fight, owner, cfg, { slug, bearer: foe }) : 1;
                },
                run: (fight, owner) => { rs(owner).stone = { slug, hp: 10, until: fight.round + 10 }; },
            });
        }
    }
    if (f.has("define-the-canvas")) {
        // define-the-canvas.json (14th, 2 actions, once every 10 minutes): a 20-foot burst round the runesmith; from within it, one Trace draws
        // the rune on every foe in it.
        const drawn = (fight, owner, caught) => creatureRunes(cfg).map((slug) => ({
            slug, v: caught.filter((t) => !rs(owner).runes.some((r) => r.slug === slug && r.bearer === t)).reduce((s, t) => s + 0.85 * invokeWorth(fight, owner, cfg, { slug, bearer: t }), 0),
        })).sort((a, b) => b.v - a.v)[0];
        out.push({
            id: "define-the-canvas", name: "Define the Canvas", feature: "Define the Canvas", kind: "custom", cost: 2, traits: ["earth", "magical", "runesmith"], frequency: { per: "encounter", max: 1 },
            candidates: (fight, owner) => (foesOf(fight, owner).filter((x) => distance(owner, x) <= 20).length >= 2 ? [{ targets: [] }] : []),
            score: (fight, owner) => {
                const caught = foesOf(fight, owner).filter((x) => distance(owner, x) <= 20);
                return 1.2 * Math.max(0, (drawn(fight, owner, caught)?.v ?? 0) - Math.max(0, ...caught.map((t) => bestTrace(fight, owner, cfg, t)?.v ?? 0)));
            },
            run: (fight, owner) => { rs(owner).canvas = { point: cornerAt(owner), until: fight.round + 10 }; },
        }, {
            id: "canvas-trace", name: "Trace on the canvas", feature: "Define the Canvas", kind: "custom", cost: 1, traits: ["concentrate", "manipulate", "runesmith"],
            candidates: (fight, owner) => {
                const canvas = rs(owner).canvas;
                if (!canvas || canvas.until < fight.round || !inArea({ type: "burst", point: canvas.point, size: 25 }, owner)) return [];
                const caught = foesOf(fight, owner).filter((x) => isUp(x) && inArea({ type: "burst", point: canvas.point, size: 20 }, x));
                const best = caught.length ? drawn(fight, owner, caught) : null;
                return best?.v > 0 ? [{ targets: caught, rune: best.slug, worth: best.v }] : [];
            },
            score: (fight, owner, cand) => cand.worth,
            run: (fight, owner, choice) => {
                for (const t of choice.targets) if (!rs(owner).runes.some((r) => r.slug === choice.rune && r.bearer === t)) place(owner, choice.rune, t, "traced");
            },
        });
    }
    if (f.has("stone-forge-of-the-first")) {
        // stone-forge-of-the-first.json (20th, 2 actions, once a day): for a minute traced runes within 60 feet do not run out, and invoked ones
        // turn faint (`invoke`, the plugin's turnEnd).
        out.push({
            id: "stone-forge-of-the-first", name: "Stone Forge of the First", feature: "Stone Forge of the First", kind: "custom", cost: 2, traits: ["earth", "magical", "runesmith"], frequency: { per: "day", max: 1 },
            candidates: () => [{ targets: [] }],
            score: (fight, owner) => 3 * RUNES.ranshu.static(L) * (cfg.b.repertoire.has("ranshu") ? 1 : 0.3) * Math.min(2, foesOf(fight, owner).length),
            run: (fight, owner) => { rs(owner).forge = { point: { ...owner.position }, until: fight.round + 10 }; },
        });
    }
    if (f.has("by-your-name")) {
        // by-your-name.json (16th, once an hour): Crafting against the DC of the target's level; its runic name is then a diacritic: -2
        // circumstance to its save against the rune, and half the level in damage on a critical success.
        out.push({
            id: "by-your-name", name: "By Your Name", feature: "By Your Name", kind: "custom", cost: 1, traits: ["runesmith"], frequency: { per: "encounter", max: 1 },
            candidates: (fight, owner) => foesOf(fight, owner).filter((x) => isUp(x) && x.level >= owner.level).map((x) => ({ targets: [x] })),
            score: (fight, owner, cand) => 0.25 * (bestTrace(fight, owner, cfg, cand.targets[0])?.v ?? 0),
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                const r = rollCheck(fight, owner, { base: cfg.crafting, domains: DOMAINS.skill("crafting"), dcBase: 14 + t.level + Math.floor(t.level / 3) });
                if (r.degree >= SUCCESS) rs(owner).named = { target: t, critical: r.degree === CRITICAL_SUCCESS };
            },
        });
    }
    if (cfg.b.bow) out.push(...bowActions(cfg));
    return out;
}

/** The feats that send a rune on an arrow: the bow Build's. */
function bowActions(cfg) {
    const f = cfg.b.feats;
    const out = [];
    const onTarget = (fight, owner, t) => invocable(fight, owner, cfg).filter((x) => x.r.bearer === t).slice(0, 2);
    const inFirst = (fight, owner) => foesOf(fight, owner).filter((x) => isUp(x) && distance(owner, x) <= cfg.main.range);
    if (f.has("remote-detonation")) {
        // remote-detonation.json (1st, flourish): a ranged Strike; a hit invokes up to two runes on the target, with -1 circumstance to its saves
        // on a critical hit.
        out.push({
            id: "remote-detonation", name: "Remote Detonation", feature: "Remote Detonation", kind: "custom", cost: 1, traits: ["attack", "flourish", "invocation", "runesmith"],
            candidates: (fight, owner) => (rs(owner).flourished === fight.round || rs(owner).trance === fight.round ? [] : inFirst(fight, owner).filter((x) => onTarget(fight, owner, x).length).map((x) => ({ targets: [x] }))),
            score: (fight, owner, cand, state) => {
                const t = cand.targets[0];
                const { p } = strikeOutlook(fight, owner, cfg.main, t, { attacksMade: state.attacksMade });
                return scoreOf(fight, owner, { action: cfg.main, targets: [t] }, state) + (p[2] + p[3]) * onTarget(fight, owner, t).reduce((s, x) => s + x.v, 0);
            },
            run: (fight, owner, choice) => {
                rs(owner).flourished = fight.round;
                const t = choice.targets[0];
                const set = onTarget(fight, owner, t);
                const r = strike(fight, owner, { action: cfg.main, targets: [t] });
                if (!(r?.degree >= SUCCESS)) return;
                for (const x of set) {
                    if (!isUp(t)) break;
                    if (r.degree === CRITICAL_SUCCESS) x.r.harder = { value: -1, type: "circumstance" };
                    invoke(fight, owner, cfg, x.r);
                }
            },
        });
    }
    if (f.has("pattern-flight")) {
        // pattern-flight.json (2nd, 2 actions, flourish): a ranged Strike past cover, then a rune traced on one target on the line of its flight,
        // hit or miss.
        out.push({
            id: "pattern-flight", name: "Pattern Flight", feature: "Pattern Flight", kind: "custom", cost: 2, traits: ["attack", "flourish", "runesmith"],
            candidates: (fight, owner) => (rs(owner).flourished === fight.round ? [] : inFirst(fight, owner).map((x) => ({ targets: [x] }))),
            score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: cfg.main, targets: cand.targets }, state) + 0.95 * (bestTrace(fight, owner, cfg, cand.targets[0])?.v ?? 0),
            run: (fight, owner, choice) => {
                rs(owner).flourished = fight.round;
                const t = choice.targets[0];
                const line = { type: "line", from: owner, toward: centreOf(t), size: distance(owner, t) + 5 };
                strike(fight, owner, { action: { ...cfg.main, ignoresCover: true }, targets: [t] });
                const best = foesOf(fight, owner).filter((x) => isUp(x) && (x === t || inArea(line, x))).map((x) => ({ x, b: bestTrace(fight, owner, cfg, x) })).filter((y) => y.b).sort((a, b) => b.b.v - a.b.v)[0];
                if (best) place(owner, best.b.slug, best.x, "traced");
            },
        });
    }
    if (f.has("unerring-runic-attraction")) {
        // unerring-runic-attraction.json (14th): a ranged Strike at a rune-bearer that needs no sight and ignores concealment, cover and shields.
        const sure = { ...cfg.main, id: "unerring-runic-attraction", feature: "Unerring Runic Attraction", ignoresCover: true, ignoresConcealed: true };
        out.push({
            id: "unerring-runic-attraction", name: "Unerring Runic Attraction", feature: "Unerring Runic Attraction", kind: "custom", cost: 1, traits: ["attack", "magical", "runesmith"],
            candidates: (fight, owner) => inFirst(fight, owner).filter((x) => rs(owner).runes.some((r) => r.bearer === x)).map((x) => ({ targets: [x] })),
            score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: sure, targets: cand.targets }, state) + 0.01,
            run: (fight, owner, choice) => strike(fight, owner, { action: sure, targets: choice.targets }),
        });
    }
    if (f.has("henge-gate")) {
        // henge-gate.json (14th, 2 actions, once every 10 minutes): for a minute an arrow that hits through the gate traces its rune on the target
        // (the plugin's strike handler).
        out.push({
            id: "henge-gate", name: "Henge Gate", feature: "Henge Gate", kind: "custom", cost: 2, traits: ["earth", "runesmith"], frequency: { per: "encounter", max: 1 },
            candidates: (fight, owner) => {
                const t = inFirst(fight, owner)[0];
                const b = t ? bestTrace(fight, owner, cfg, t) : null;
                return b ? [{ targets: [], rune: b.slug, worth: b.v }] : [];
            },
            score: (fight, owner, cand) => 1.2 * (cand.worth ?? 0),
            run: (fight, owner, choice) => { rs(owner).henge = { slug: choice.rune, until: fight.round + 10 }; },
        });
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  The plugin                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

/** The etched runes put on at a rest: the maul's, then the allies' blades and shields, up to the maximum. */
function etch(fight, owner, cfg) {
    const s = rs(owner);
    let left = cfg.maxEtched;
    const rep = cfg.b.repertoire;
    const allies = alliesOf(fight, owner, false).filter((a) => !a.dead && !a.spec.companionOf);
    const mainOf = (a) => a.spec.actions.find((x) => x.kind === "strike" && !isRanged(x));
    const put = (slug, bearer) => {
        if (left <= 0) return;
        place(owner, slug, bearer, "etched");
        left -= 1;
    };
    if (cfg.b.bow) {
        const slug = ["cruonign", "esvadir"].find((x) => rep.has(x));
        if (slug) put(slug, owner);
    } else if (rep.has("marssyl")) put("marssyl", owner);
    else if (rep.has("cruonign") && cfg.main.type !== "bludgeoning") put("cruonign", owner);
    for (const slug of ["cruonign", "esvadir"]) {
        if (!rep.has(slug)) continue;
        for (const a of allies) if (["slashing", "piercing"].includes(mainOf(a)?.type) && !s.runes.some((r) => r.bearer === a && r.kind === "etched" && RUNES[r.slug].on === "blade")) put(slug, a);
    }
    if (rep.has("holtrik")) for (const a of allies) if (a.spec.shield) put("holtrik", a);
    // What is left of the maximum etches Ur- on the runes that deal damage (a diacritic is a rune of its own).
    if (rep.has("ur-")) {
        for (const r of s.runes) {
            if (left <= 0 || r.dia || !RUNES[r.slug].invoke?.(cfg.level).damage) continue;
            r.dia = "ur-";
            left -= 1;
        }
    }
    if (cfg.b.feats.has("runic-tattoo") && s.tattoo) place(owner, cfg.tattoo, owner, "tattoo");
}

function runesmithPlugin(cfg) {
    const weaponRunes = (owner, wielder) => rs(owner).runes.filter((r) => r.bearer === wielder && (RUNES[r.slug].on === "blade" || RUNES[r.slug].on === "bludgeon"));
    return {
        id: "runesmith",
        on: {
            encounterStart: ({ fight, owner }) => {
                const tattoo = owner.memory.runesmith?.tattoo ?? true;
                owner.memory.runesmith = null;
                rs(owner).tattoo = tattoo;
                cfg.fight = fight;
                rs(owner).cfg = cfg;
                etch(fight, owner, cfg);
            },
            turnStart: ({ fight, owner, actor }) => {
                const s = rs(owner);
                s.moved.delete(actor.id);
                if (actor !== owner || !cfg.b.feats.has("tracing-trance")) return;
                // Tracing Trance: quickened for a Trace, and no invocation this turn — taken when nothing waits to be invoked.
                const worth = invocable(fight, owner, cfg).reduce((x, y) => x + y.v, 0);
                if (worth < 2 && foesOf(fight, owner).some((f) => distance(owner, f) <= 30)) {
                    s.trance = fight.round;
                    owner.actionsLeft += 1;
                }
            },
            // The orbiting runestone (12th) takes a Strike that hits on a flat 11, and breaks over the attacker.
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                const s = rs(owner);
                if (target !== owner || !s.stone || !actor || actor.side === owner.side || actor.acting?.kind !== "strike" || fight.rng.die(20) < 11) return;
                const taken = Math.min(s.stone.hp, hit.amount);
                s.stone.hp -= taken;
                hit.amount -= taken;
                fight.telemetry.add(owner.seat, "mitigated", taken, "Orbiting Runestone");
                if (s.stone.hp > 0) return;
                const { slug } = s.stone;
                s.stone = null;
                if (isUp(actor) && distance(owner, actor) <= 15) invoke(fight, owner, cfg, { slug, bearer: actor, kind: "stone" });
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const acts = action.traits ?? [];
                const bears = (slug) => actor.side !== owner.side && rs(owner).runes.some((r) => r.slug === slug && r.bearer === actor);
                // return-unto-runes.json (16th, reaction, once every 10 minutes): +4 circumstance to AC against a spell attack.
                if (cfg.b.feats.has("return-unto-runes") && actor.side !== owner.side && action.spell && action.kind === "strike" && choice?.targets?.includes(owner) && !owner.reactionUsed && isUp(owner) && !rs(owner).spent.has("return")) {
                    owner.reactionUsed = true;
                    rs(owner).spent.add("return");
                    addEffect(owner, { slug: "return-unto-runes", feature: "return-unto-runes", modifiers: [{ domains: ["ac"], value: 4, type: "circumstance" }], expiry: { of: actor.id, phase: "end", turns: 1 } }, owner.id);
                }
                // Camonica: the first concentrate action each round costs its bearer.
                if (acts.includes("concentrate") && bears("camonica") && actor.memory.perplexed !== fight.round) {
                    actor.memory.perplexed = fight.round;
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["mental", RUNES.camonica.static(cfg.level)]]), feature: RUNES.camonica.name });
                }
                // Lyskel: a move action leaves its bearer clumsy 1 until its next turn begins.
                if ((acts.includes("move") || action.kind === "stride") && bears("lyskel")) {
                    addCondition(actor, { slug: "clumsy", value: 1, source: owner.id, feature: RUNES.lyskel.name, expiry: { of: actor.id, phase: "start", turns: 1 } });
                }
                // rune-ward.json (1st, reaction): an enemy spell aimed at the runesmith meets a +1 circumstance bonus to its save and AC.
                if (cfg.b.feats.has("rune-ward") && actor.side !== owner.side && action.spell && choice?.targets?.includes(owner) && !owner.reactionUsed && isUp(owner)) {
                    owner.reactionUsed = true;
                    addEffect(owner, { slug: "rune-ward", feature: "rune-ward", modifiers: [{ domains: ["ac", "saving-throw"], value: 1, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                }
                if ((action.traits ?? []).includes("move") || action.kind === "stride" || action.kind === "step") rs(owner).moved.add(actor.id);
            },
            turnEnd: ({ fight, owner, actor }) => {
                const s = rs(owner);
                // Ranshu: static on a bearer that took no move action this turn.
                if (actor.side !== owner.side && isUp(actor) && !s.moved.has(actor.id) && s.runes.some((r) => r.slug === "ranshu" && r.bearer === actor)) {
                    dealDamage(fight, { actor: owner, target: actor, byType: new Map([["electricity", RUNES.ranshu.static(cfg.level)]]), feature: RUNES.ranshu.name });
                }
                if (actor !== owner) return;
                for (const r of s.runes) if (r.kind === "traced" && !inForge(fight, s, r)) r.turns -= 1;
                if (s.stone && s.stone.until <= fight.round) s.stone = null;
                s.runes = s.runes.filter((r) => r.kind !== "traced" || (r.turns > 0 && !r.bearer.dead));
                if (s.marssylNext && s.marssylNext.round < fight.round) s.marssylNext = null;
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                if (actor.side !== owner.side || !target || degree < SUCCESS || (isRanged(action) && !(actor === owner && cfg.b.bow))) return;
                const s = rs(owner);
                // drawn-in-vital-ink.json (8th, free): the blood of a foe struck in melee lets the runesmith Trace on it from 60 feet.
                if (actor === owner && cfg.b.feats.has("drawn-in-vital-ink") && isUp(target) && !target.spec.iwr?.immunities?.includes("bleed")) s.inked = target;
                if (actor === owner && s.henge && s.henge.until >= fight.round && isUp(target) && !s.runes.some((r) => r.slug === s.henge.slug && r.bearer === target)) place(owner, s.henge.slug, target, "traced");
                const dice = Number(String(action.damage).match(/^(\d+)d/)?.[1] ?? 1);
                for (const r of weaponRunes(owner, actor)) {
                    if (!isUp(target)) break;
                    if (r.slug === "esvadir") target.persistent.push({ formula: String(2 * dice), type: "bleed", source: owner.id, feature: RUNES.esvadir.name });
                    if (r.slug === "cruonign") dealDamage(fight, { actor: owner, target, byType: new Map([["void", 3 + Math.floor((cfg.level - 9) / 2)]]), feature: RUNES.cruonign.name });
                    if (r.slug === "marssyl") for (const f of foesOf(fight, owner).filter((x) => distance(x, target) <= 5)) dealDamage(fight, { actor: owner, target: f, byType: new Map([["bludgeoning", dice]]), feature: RUNES.marssyl.name });
                }
                // Marssyl's invocation: the wielder's next hit deals one more weapon die, and Fortitude or pushed 10 feet.
                if (s.marssylNext?.wielder === actor && isUp(target)) {
                    s.marssylNext = null;
                    const faces = Number(String(action.damage).match(/d(\d+)/)?.[1] ?? 12);
                    dealDamage(fight, { actor: owner, target, byType: new Map([[action.type ?? "bludgeoning", rollFormula(`1d${faces}`, fight.rng) * (degree === CRITICAL_SUCCESS ? 2 : 1)]]), feature: RUNES.marssyl.name });
                    if (isUp(target)) saveAction(fight, owner, { action: { id: "marssyl-push", feature: RUNES.marssyl.name, kind: "save", dc: "class", save: "fortitude", effects: { failure: [{ type: "push", feet: 10 }], criticalFailure: [{ type: "push", feet: 20 }] } }, targets: [target] });
                }
                // Smithing Weapons: 1 fire with a hammer against a creature bearing one of the runesmith's runes.
                if (actor === owner && cfg.b.feats.has("smithing-weapons") && isUp(target) && s.runes.some((r) => r.bearer === target)) {
                    dealDamage(fight, { actor: owner, target, byType: new Map([["fire", 1]]), feature: "Smithing Weapons" });
                }
            },
            died: ({ owner, target }) => {
                const s = rs(owner);
                s.runes = s.runes.filter((r) => r.bearer !== target || r.kind !== "traced");
            },
        },
    };
}

/* ------------------------------------------------------------------------------------------------ */
/*  The spec                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

const ARMOR = [
    { name: "hide armor", category: "medium", item: 3, dexCap: 2 },
    { name: "breastplate", category: "medium", item: 4, dexCap: 1 },
    { name: "studded leather armor", category: "light", item: 2, dexCap: 3 },
];

export function build(level, { subclass = "default", picks = {}, seat = CLS } = {}) {
    const b = buildOf(level, picks);
    const attributes = b.bow ? { int: "key", dex: "high", con: "mid", wis: "low", str: "low", cha: "dump" } : { int: "key", str: "high", con: "mid", dex: "low", wis: "low", cha: "dump" };
    const probe = chassisFor(CLS, { level, key: "int", attributes });
    const armor = bestArmor(ARMOR, probe.attr.dex);
    const c = chassisFor(CLS, {
        level, key: "int", attributes,
        armor: { category: armor.category, item: armor.item, dexCap: armor.dexCap },
        weapon: { category: "martial" },
        // Expert, Masterful and Legendary Runes; Forged Endurance (runesmith features the snapshot's ranks miss).
        overrides: { classDC: { 1: 1, 7: 2, 15: 3, 19: 4 }, fortitude: { 1: 2, 11: 3 } },
    });
    const dice = RUNES_OF_GEAR.strikingDice(level);
    // Runic Optimization (7th): +2 striking, +3 greater, +4 major; Greater Runic Optimization (15th) doubles it.
    const optimization = level >= 7 ? (dice >= 4 ? 4 : dice >= 3 ? 3 : 2) * (level >= 15 ? 2 : 1) : 0;
    // ghostly-resonance.json (4th): the weapon carries the ghost touch property while a divine or occult rune is on it: read as always, as the Builds etch what they like.
    const main = { ...weaponStrike(c, { ...(b.bow ? SHORTBOW : MAUL), bonusDamage: optimization }), ...(b.bow ? { id: "shortbow", group: "bow", feature: "Shortbow" } : { id: "maul", group: "hammer", feature: "Maul" }), ...(b.feats.has("ghostly-resonance") ? { damageTags: ["ghost-touch"] } : {}) };
    const cfg = {
        level, b, main, dice,
        maxEtched: at({ 1: 2, 5: 3, 9: 4, 13: 5, 17: 6 }, level),
        maxInvoke: b.feats.has("unbounded-invocations") ? 99 : 2,
        invokeRange: b.feats.has("distant-invocation") ? 60 : 30,
        tattoo: b.repertoire.has("atryl") ? "atryl" : creatureRunes({ b })[0] ?? "ranshu",
        intimidation: skillModifier(c.attr.cha, b.feats.has("terrifying-invocation") ? primarySkill(level) : 1, level),
    };
    const actions = [main, traceAction(cfg, 1), traceAction(cfg, 2), invokeAction2(cfg), ...featActions(cfg)];
    cfg.crafting = skillModifier(c.attr.int, primarySkill(level), level);
    // edifying-trace.json (8th, 1 action, flourish): Trace a Rune on an adjacent enemy, then Recall Knowledge about it; a success puts a -1 status penalty on its saves against the invocations for a minute (one enemy at a time).
    if (b.feats.has("edifying-trace")) {
        actions.push({
            ...traceAction(cfg, 1), id: "edifying-trace", name: "Edifying Trace", feature: "edifying-trace", traits: ["flourish", "runesmith", "manipulate"],
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                place(owner, choice.rune, t, "traced");
                const r = rollCheck(fight, owner, { base: cfg.crafting, domains: DOMAINS.skill("crafting"), dcBase: 14 + t.level + Math.floor(t.level / 3) });
                if (r.degree < SUCCESS) return;
                for (const f of foesOf(fight, owner)) f.effects = f.effects.filter((e) => e.slug !== "edifying-trace");
                addEffect(t, { slug: "edifying-trace", feature: "edifying-trace", saveBonuses: [{ value: -1, type: "status", vs: "runesmith" }], expiry: { of: owner.id, phase: "end", turns: 10 } }, owner.id);
            },
        });
    }
    // maze-of-runes.json (16th): quandary once a day as an innate spell of half the level, rank-capped at its own 8th.
    if (b.feats.has("maze-of-runes")) {
        const q = EXTRA_SPELLS.quandary(c, Math.min(8, Math.ceil(level / 2)), null);
        actions.push({ ...q, id: "maze-of-runes", name: "Maze of Runes", feature: "maze-of-runes", resource: undefined, frequency: { per: "day", max: 1 } });
    }

    const saveAdjustments = level >= 11 ? { fortitude: { success: "to-critical-success" } } : {};
    const coverage = coverageOf(meta, [...classFeatureSlugs(CLS, level), ...b.feats]);
    for (const r of b.repertoire) coverage.modelled.push(RUNES[r]?.name ?? `${r} (a diacritic rune)`);

    return {
        id: seat, name: "Runesmith", side: "party", level, ...(b.bow ? { formation: "back" } : {}),
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        attributes: c.attr,
        skills: { athletics: skillModifier(c.attr.str, 1, level), crafting: skillModifier(c.attr.int, primarySkill(level), level), intimidation: cfg.intimidation },
        saveAdjustments,
        actions,
        plugins: [runesmithPlugin(cfg)],
        coverage,
        notes: { repertoire: [...b.repertoire], feats: [...b.feats], etched: cfg.maxEtched, weapon: main.id, armor: armor.name },
    };
}
