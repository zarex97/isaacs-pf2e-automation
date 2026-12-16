/**
 * Runesmith (Impossible Magic): an Intelligence-keyed martial who traces runes on foes and etches them on weapons,
 * then speaks their names to make them blaze. pf2e gives the class no subclass, so it has one, "default"; its rune
 * choices are Slots: the four 1st-level runes of its repertoire (`-3` to `0`), the rune its 5th-level repertoire adds
 * (`5`) and its 9th-level rune (`9`).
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
import { areaTargets, dealDamage, heal, saveAction, strike } from "../engine/actions.mjs";
import { saveEV } from "../engine/ev.mjs";
import { centreOf, inArea, moveToward } from "../engine/grid.mjs";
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
    trolistri: { name: "Trolistri, Rune of Forlorn Sorrow", on: "creature", level: 9, invoke: () => ({ save: "will", area: 15, effects: { failure: [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 1, phase: "start" } }], criticalFailure: [{ type: "condition", slug: "slowed", value: 2, duration: { turns: 1, phase: "start" } }] } }) },
    cruonign: { name: "Cruonign, Rune of Leeching", on: "blade", level: 9, invoke: (L) => ({ save: "fortitude", basic: true, damage: `${4 + Math.floor((L - 9) / 2)}d10`, type: "void", cone: 30 }) },
};
const FIRST = ["atryl", "ranshu", "thullax", "esvadir", "marssyl", "holtrik"];
const NINTH = ["trolistri", "cruonign"];

/* ------------------------------------------------------------------------------------------------ */
/*  Slots and the Default line                                                                       */
/* ------------------------------------------------------------------------------------------------ */

const DEFAULT = {
    [-3]: "atryl", [-2]: "ranshu", [-1]: "esvadir", 0: "marssyl", 5: "thullax", 9: "trolistri",
    1: "engraving-strike", 2: "runic-tattoo", 4: "terrifying-invocation", 6: "words-fly-free", 8: "swiping-trace", 10: "chain-of-words",
    12: "distant-invocation", 14: "dance-of-bloody-ink", 16: "tracing-trance", 18: "unbounded-invocations", 20: "artists-attendance",
};

const FEATS = {
    1: ["engraving-strike", "smithing-weapons", "rune-ward"],
    2: ["runic-tattoo"],
    4: ["terrifying-invocation", "artists-attendance", "ghostly-resonance"],
    6: ["words-fly-free", "tracing-trance"],
    8: ["swiping-trace", "edifying-trace"],
    10: ["chain-of-words"],
    12: ["distant-invocation"],
    14: ["dance-of-bloody-ink"],
    16: ["maze-of-runes"],
    18: ["unbounded-invocations"],
    20: [],
};
const FEAT_LEVELS = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
const PLAYED = Object.values(FEATS).flat();
const NEEDS = { "words-fly-free": (feats) => feats.has("runic-tattoo") };

function slotTable() {
    const slots = { [-3]: FIRST, [-2]: FIRST, [-1]: FIRST, 0: FIRST, 5: FIRST, 9: NINTH };
    for (const k of [-3, -2, -1, 0, 5, 9]) slots[k] = [DEFAULT[k], ...slots[k].filter((r) => r !== DEFAULT[k])];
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
    unmodelled: {
        "a ranged runesmith is not fielded (ammunition carrying runes)": ["remote-detonation", "pattern-flight", "unerring-runic-attraction", "henge-gate"],
        "Rune-Singer's sung Trace is not played": ["rune-singer", "song-of-glorious-invocation", "prodigal-rune-singer", "generational-rune-singer"],
        "Return Unto Runes seals the spell in a rune to be traced: a spell stored as a rune is not played": ["return-unto-runes"],
        "diacritic runes are not played": ["diacritic-fluency", "shades-of-meaning"],
        "moving an etched or traced rune is not played": ["transpose-etching"],
        "Shove, Trip or Disarm carrying a rune is not played": ["engraving-maneuver"],
        "tracing from 60 feet off a blooded creature is not played": ["drawn-in-vital-ink"],
        "compound invocations need runes of two or four traditions the Builds here do not hold together": [
            "vital-compound-invocation", "clashing-compound-invocation", "astral-compound-invocation", "annihilating-compound-invocation"],
        "the runestone, the canvas and the forge are not played": ["orbiting-runestone", "define-the-canvas", "stone-forge-of-the-first"],
        "By Your Name's crafted name rune is not played": ["by-your-name"],
        "a new rune from a spell is not played": ["forge-new-word"],
    },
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
        "tracing-trance": "the extra action is not barred from anything but invocations",
    },
    marks: MARKS,
};

export function buildOf(level, picks = {}) {
    const rune = (k, list) => (list.includes(picks[k]) ? picks[k] : DEFAULT[k]);
    const repertoire = new Set([rune(-3, FIRST), rune(-2, FIRST), rune(-1, FIRST), rune(0, FIRST)]);
    if (level >= 5) repertoire.add(rune(5, FIRST));
    if (level >= 9) repertoire.add(rune(9, NINTH));
    const feats = new Set();
    for (const l of FEAT_LEVELS) {
        if (l > level) continue;
        const f = picks[l] ?? DEFAULT[l];
        if (f && f !== "none") feats.add(f);
    }
    for (const f of [...feats]) if (NEEDS[f] && !NEEDS[f](feats)) feats.delete(f);
    return { repertoire, feats };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Rune state                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function rs(owner) {
    return (owner.memory.runesmith ??= { runes: [], moved: new Set(), flourished: -1, trance: -1, tattoo: true, marssylNext: null, immune: new Set(), chained: false, n: 0 });
}

function place(owner, slug, bearer, kind, extra = {}) {
    const s = rs(owner);
    if (kind === "traced") s.runes = s.runes.filter((r) => !(r.slug === slug && r.bearer === bearer && r.kind === "traced"));
    s.runes.push({ id: ++s.n, slug, bearer, kind, turns: kind === "traced" ? 2 : Infinity, ...extra });
}

const creatureRunes = (cfg) => [...cfg.b.repertoire].filter((r) => RUNES[r].on === "creature");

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
        for (const [i, deg] of ["criticalFailure", "failure", "success", "criticalSuccess"].entries()) for (const e of action.effects?.[deg] ?? []) v += p[i] * effectValue(fight, owner, t, e);
        return s + v;
    }, 0);
}

/** The save an invoked rune asks, and of whom. */
function invokeAction(fight, owner, cfg, r) {
    const def = RUNES[r.slug];
    const inv = def.invoke(cfg.level);
    const action = { id: `invoke-${r.slug}`, feature: def.name, kind: "save", dc: "class", traits: ["runesmith", "invocation"], ...inv };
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
    return { action, targets };
}

/** Invoke one rune: its effect, then it fades (an etched rune until the next rest, the tattoo until the next day). */
function invoke(fight, owner, cfg, r) {
    const s = rs(owner);
    s.runes = s.runes.filter((x) => x !== r);
    if (r.kind === "tattoo") s.tattoo = false;
    if (r.slug === "marssyl") {
        s.marssylNext = { wielder: r.bearer, round: fight.round };
        return;
    }
    const { action, targets } = invokeAction(fight, owner, cfg, r);
    if (!targets.length) return;
    const results = saveAction(fight, owner, { action, targets });
    if (r.slug === "trolistri") for (const t of targets) s.immune.add(`trolistri:${t.id}`);
    if (action.criticalFailurePersistent) results.forEach((res, i) => { if (res.degree === 0 && isUp(targets[i])) targets[i].persistent.push({ formula: String(action.criticalFailurePersistent), type: "acid", source: owner.id, feature: RUNES[r.slug].name }); });
    if (r.slug === "cruonign" && targets.length && isUp(r.bearer)) heal(fight, owner, r.bearer, 12 + 3 * Math.floor((cfg.level - 9) / 2), RUNES.cruonign.name);
}

/** The runes invocable now: within the invocation range of the runesmith, with something to do. */
function invocable(fight, owner, cfg) {
    return rs(owner).runes.filter((r) => isUp(r.bearer) && distance(owner, r.bearer) <= cfg.invokeRange && (RUNES[r.slug].invoke || r.slug === "marssyl")
        && !(RUNES[r.slug].on === "creature" && r.bearer.side === owner.side))
        .map((r) => ({ r, v: invokeWorth(fight, owner, cfg, r) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
}

/** The best creature rune to put on `target`, and its worth (an invocation later, Ranshu's static now). */
function bestTrace(fight, owner, cfg, target) {
    let best = null;
    for (const slug of creatureRunes(cfg)) {
        if (rs(owner).runes.some((r) => r.slug === slug && r.bearer === target)) continue;
        if (slug === "trolistri" && foesOf(fight, owner).filter((f) => distance(f, target) <= 15 && !rs(owner).immune.has(`trolistri:${f.id}`)).length < 1) continue;
        let v = 0.85 * invokeWorth(fight, owner, cfg, { slug, bearer: target, kind: "traced" });
        if (slug === "ranshu") v += 0.6 * RUNES.ranshu.static(cfg.level);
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
        candidates: (fight, owner) => foesOf(fight, owner).filter((f) => distance(owner, f) <= (cost === 1 ? 5 : 30)).map((f) => {
            const b = bestTrace(fight, owner, cfg, f);
            return b ? { targets: [f], rune: b.slug, worth: b.v } : null;
        }).filter(Boolean),
        score: (fight, owner, cand) => cand.worth,
        run: (fight, owner, choice) => place(owner, choice.rune, choice.targets[0], "traced"),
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
    if (rep.has("marssyl")) put("marssyl", owner);
    else if (rep.has("cruonign") && cfg.main.type !== "bludgeoning") put("cruonign", owner);
    for (const slug of ["cruonign", "esvadir"]) {
        if (!rep.has(slug)) continue;
        for (const a of allies) if (["slashing", "piercing"].includes(mainOf(a)?.type) && !s.runes.some((r) => r.bearer === a && r.kind === "etched" && RUNES[r.slug].on === "blade")) put(slug, a);
    }
    if (rep.has("holtrik")) for (const a of allies) if (a.spec.shield) put("holtrik", a);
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
            actionStart: ({ owner, actor, action, choice }) => {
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
                for (const r of s.runes) if (r.kind === "traced") r.turns -= 1;
                s.runes = s.runes.filter((r) => r.kind !== "traced" || (r.turns > 0 && !r.bearer.dead));
                if (s.marssylNext && s.marssylNext.round < fight.round) s.marssylNext = null;
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                if (actor.side !== owner.side || !target || degree < SUCCESS || isRanged(action)) return;
                const s = rs(owner);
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
    const attributes = { int: "key", str: "high", con: "mid", dex: "low", wis: "low", cha: "dump" };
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
    const main = { ...weaponStrike(c, { ...MAUL, bonusDamage: optimization }), id: "maul", group: "hammer", feature: "Maul", ...(b.feats.has("ghostly-resonance") ? { damageTags: ["ghost-touch"] } : {}) };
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
    for (const r of b.repertoire) coverage.modelled.push(RUNES[r].name);

    return {
        id: seat, name: "Runesmith", side: "party", level,
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC,
        attributes: c.attr,
        skills: { athletics: skillModifier(c.attr.str, 1, level), crafting: skillModifier(c.attr.int, primarySkill(level), level), intimidation: cfg.intimidation },
        saveAdjustments,
        actions,
        plugins: [runesmithPlugin(cfg)],
        coverage,
        notes: { repertoire: [...b.repertoire], feats: [...b.feats], etched: cfg.maxEtched, weapon: MAUL.id, armor: armor.name },
    };
}
