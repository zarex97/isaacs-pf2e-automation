/**
 * Atoms and the Ledger (#339): an effect reads the same wherever it comes from, the books add up to the credit they explain,
 * and keeping them changes nothing in a fight.
 */
import { readdirSync } from "node:fs";
import { atomFrom, atomKey, atomOf, describe } from "../../sim/atoms/atom.mjs";
import { coverageShare, runFamily, spreadOf } from "../../sim/family.mjs";
import { renderFamily, swings } from "../../sim/report.mjs";
import { compareWithRemovals, ledgerOf, netOf, rankAgreement, renderLedger, yieldOf } from "../../sim/atoms/report.mjs";
import { overused, rarelyUsed } from "../../sim/atoms/audit.mjs";
import { choose, planValue } from "../../sim/policy/greedy.mjs";
import { basicWorth, basicsOf } from "../../sim/atoms/basics.mjs";
import { creditOf, newLedger } from "../../sim/atoms/ledger.mjs";
import { strikeEV } from "../../sim/engine/ev.mjs";
import { runDay } from "../../sim/engine/day.mjs";
import { Fight } from "../../sim/engine/fight.mjs";
import { restore, snapshot } from "../../sim/engine/rewind.mjs";
import { CREDIT_PILLARS, Telemetry, makeCombatant } from "../../sim/engine/state.mjs";
import { applyEffects, dealDamage, heal as healUp, saveAction, stride, strike } from "../../sim/engine/actions.mjs";
import { fileCredits, resolveRoll } from "../../sim/engine/resolve.mjs";
import { addEffect } from "../../sim/rules/conditions.mjs";
import { createRng } from "../../sim/lib/rng.mjs";
import { readRemovals, verdictOf } from "../../sim/removal.mjs";
import { pageOf } from "../../sim/atoms/price-page.mjs";
import { DOUBTS } from "../../sim/atoms/price-core.mjs";
import { priceOf, typeOf } from "../../sim/atoms/price.mjs";
import * as official from "../../sim/removal-official.mjs";
import { precedentsOf } from "../../sim/removal-official.mjs";
import { featSlots, layerOf, plainAttackOf, readLayers, renderLayers } from "../../sim/layers.mjs";
import { buildSeat } from "../../sim/seat.mjs";
import { stable } from "../../sim/cache.mjs";
import { PASSES, pass, SIX } from "../../sim/atoms/passes.mjs";
import { cornersOf, factor, factorsOf, readPrices, renderPrices, witnessCheck } from "../../sim/atoms/prices.mjs";
import { ATOMS, nameOf, parseForm, withAtom } from "../../sim/atoms/probe.mjs";
import { REF, referenceParty } from "../../sim/setup.mjs";
import { bandClasses, computeBand } from "../../sim/band.mjs";
import { fitRates, rowsOf, standing, toVorp } from "../../sim/atoms/rates.mjs";
import { badDays, runCell } from "../../sim/run.mjs";
import squadSetup from "../fixtures/sim-squad.mjs";

const near = (a, b, tolerance) => Math.abs(a - b) <= tolerance;

/** The largest gap, over every seat and pillar of one day, between the credit on the seat and what its Atoms add up to. */
function gapOfDay(telemetry) {
    let worst = 0;
    for (const [seat, pillars] of telemetry.seats) for (const p of CREDIT_PILLARS) {
        const lines = Object.values(telemetry.ledger.books[seat] ?? {}).flatMap((atoms) => Object.values(atoms));
        worst = Math.max(worst, Math.abs(pillars[p] - lines.reduce((sum, l) => sum + (l.credit[p] ?? 0), 0)));
    }
    return worst;
}

export default async function ({ check, runBuild, seat }) {
    /* An Atom, from the engine's own data. */
    const fear = (value, action) => atomOf({ type: "condition", slug: "frightened", value }, action);
    const bard = { id: "dirge", kind: "save", save: "will", cost: 1 };
    const saint = { id: "roar", kind: "save", save: "will", cost: 2, resource: { focus: 1 } };
    check("atom: equal effects from two classes share a key, whatever each cost", atomKey(fear(1, bard)), atomKey(fear(1, saint)));
    check("atom: a bigger condition is another Atom", atomKey(fear(1, bard)) === atomKey(fear(2, bard)), false);
    check("atom: it reads as a sentence", [describe(fear(1, bard)), describe(atomOf({ type: "push", feet: 10 }, { kind: "strike" })), describe(atomOf({ type: "persistent", formula: "1d6", damageType: "fire" }, { kind: "save", save: "reflex", area: { type: "burst", size: 10 } }))],
        ["frightened 1, Will save, 1 target, 1 round", "pushed 10 feet, Strike, 1 target", "1d6 persistent fire, Reflex save, 10-foot burst"]);
    check("atom: a key reads back as its Atom", atomFrom(atomKey(fear(2, bard))), fear(2, bard));
    check("atom: an effect with no finer name keeps its feature's", atomOf({ type: "effect", effect: { slug: "odd" } }, bard, "Odd Song").slug, "Odd Song");

    /* The books of a whole cell. */
    const { party, cell } = squadSetup();
    const run = (over) => runCell({ party, cell: { ...cell, ...over }, trials: 60, seed: 5 });
    const plain = run({});
    const kept = run({ ledger: true });
    check("ledger: off, the result has none", "ledger" in plain, false);
    check("ledger: on, the fights are the same", JSON.stringify([kept.kpis, kept.seats, kept.features]), JSON.stringify([plain.kpis, plain.seats, plain.features]));
    const anthem = Object.entries(kept.ledger.seat4.anthem).map(([k, l]) => [describe(k), l]);
    check("ledger: the anthem is its two bonuses", anthem.map(([d]) => d).sort(), ["+1 status to attack, damage, allies within 60 feet, 1 round"]);
    check("atom: how long an effect lasts is what it came with, not what is left of it", Object.keys(kept.ledger.champion["raise-shield"] ?? {}).map(describe), ["+2 circumstance to ac, 1 target, 1 round"]);
    check("ledger: it was put on people, took part in more rolls than it changed, and changed some", (() => { const [, l] = anthem[0]; return [l.landed > 0, l.triggered > l.changed, l.changed > 0]; })(), [true, true, true]);
    const heal = Object.entries(kept.ledger.cleric.heal)[0];
    check("ledger: a heal is an Atom, used at least as often as it healed", [describe(heal[0]), heal[1].used >= heal[1].landed, heal[1].landed > 0], ["3d8+8 healing, 1 target", true, true]);
    const only = run({ ledger: ["seat4"] });
    check("ledger: only the seats asked for", Object.keys(only.ledger), ["seat4"]);

    const days = [1, 2, 3, 4, 5].map((seed) => runDay({ party, encounters: [cell.make, cell.make, cell.make], rng: createRng(seed), ledger: true }).telemetry);
    check("ledger: every seat's Atoms add up to its pillars, the rests included", days.every((t) => t.seats.get("cleric").effectiveHealing > 0 && gapOfDay(t) < 1e-6), true);

    /* A rewound turn leaves nothing on the books. */
    {
        const telemetry = new Telemetry({ ledger: newLedger() });
        const f = new Fight({ party: party.map((s) => makeCombatant(s)), enemies: cell.make(), rng: createRng(3), telemetry, startDistance: 5 });
        f.round = 1;
        const [hero] = f.combatants;
        const foe = f.combatants.find((c) => c.side === "enemy");
        foe.position = { x: hero.position.x, y: hero.position.y + 5 };
        const books = () => JSON.stringify(telemetry.ledger.books);
        strike(f, hero, { action: hero.spec.actions[0], targets: [foe] });
        const before = books();
        const then = snapshot(f);
        for (let i = 0; i < 6; i++) strike(f, hero, { action: hero.spec.actions[0], targets: [foe] }, { attacksMade: 0 });
        const during = books();
        restore(f, then);
        check("ledger: a rewound turn leaves nothing behind", [during === before, books() === before], [false, true]);
    }

    /* Whose a condition is, through a save and the rolls after it. */
    {
        const telemetry = new Telemetry({ ledger: newLedger() });
        const shout = { id: "shout", kind: "save", cost: 2, dc: 60, save: "will", basic: false, area: { type: "single" }, effects: { criticalFailure: [{ type: "condition", slug: "frightened", value: 2 }], failure: [{ type: "condition", slug: "frightened", value: 2 }] } };
        const f = new Fight({ party: party.map((s) => makeCombatant({ ...s, companions: undefined })), enemies: cell.make(), rng: createRng(3), telemetry, startDistance: 5 });
        f.round = 2;
        telemetry.round = 2;
        const [hero, , , caller] = f.combatants;
        const foe = f.combatants.find((c) => c.side === "enemy");
        foe.maxHp = foe.hp = 100000;
        foe.position = { x: hero.position.x, y: hero.position.y + 5 };
        saveAction(f, caller, { action: shout, targets: [foe] });
        for (let i = 0; i < 200; i++) strike(f, hero, { action: hero.spec.actions[0], targets: [foe] }, { attacksMade: 0 });
        const [[key, l]] = Object.entries(telemetry.ledger.books.seat4.shout);
        check("ledger: frightened 2 is followed from the save to the hits it made", [describe(key), l.used, l.landed, l.triggered, l.changed > 10 && l.changed < 60], ["frightened 2, Will save, 1 target, 2 rounds", 1, 1, 200, true]);
        check("ledger: its credit is dated", [l.rounds[2] > 0, l.rounds[1]], [true, 0]);
    }

    /* Rolls by hand: who changed the die, who was covered, what was wasted. */
    const bench = (seed = 3) => {
        const telemetry = new Telemetry({ ledger: newLedger() });
        const f = new Fight({ party: party.map((s) => makeCombatant(s)), enemies: cell.make(), rng: createRng(seed), telemetry, startDistance: 5 });
        f.round = telemetry.round = 1;
        const [hero, guard, medic, bard] = f.combatants;
        const foe = f.combatants.find((c) => c.side === "enemy");
        Object.assign(foe, { maxHp: 1000, hp: 1000, position: { x: hero.position.x, y: hero.position.y + 5 } });
        return { f, telemetry, hero, guard, medic, bard, foe, book: (s) => telemetry.ledger.books[s] ?? {} };
    };
    const line = (book, feature) => Object.values(book[feature] ?? {})[0];
    /** A roll of `die` at +`mod` against DC 12, worth `worth` on a success, with effects put on the roller and dice changed by the plugins given. */
    const roll = (b, { die = 7, worth = 20, effects = [], plugins = [], mod = 0 }) => {
        for (const [by, feature, value, type = "status"] of effects) addEffect(b.hero, { slug: feature, feature, modifiers: [{ domains: ["attack"], value, type }] }, by.id);
        b.f.plugins = plugins.map(([owner, id, to, by]) => ({ id, owner, on: { rollRolled: ({ rolled }) => { if (by) rolled.by = by; rolled.die = to; } } }));
        const result = resolveRoll(b.f, { actor: b.hero, roller: b.hero, rollBase: mod, rollDomains: ["attack"], dcOwner: b.foe, dcBase: 12, dcDomains: ["ac"], kind: "strike", die, value: (degree) => (degree >= 2 ? worth : 0) });
        fileCredits(b.f, b.hero, result);
        return result;
    };
    {
        // A miss on 7; the reroll gives 11, and the bard's +1 makes it a hit for 20.
        const b = bench();
        roll(b, { effects: [[b.bard, "Anthem", 1]], plugins: [[b.medic, "stars", 11, "Second Look"]] });
        check("reroll: shared with the bonus that made it hit", [line(b.book("cleric"), "Second Look").credit.contributed, line(b.book("seat4"), "Anthem").credit.contributed], [10, 10]);
        check("reroll: it took part, and turned the roll", (({ triggered, changed }) => [triggered, changed])(line(b.book("cleric"), "Second Look")), [1, 1]);
    }
    {
        const b = bench();
        roll(b, { worth: 13, plugins: [[b.medic, "stars", 15]] });
        check("reroll: alone, it earns the whole change, and goes by its plugin when it gives no name", line(b.book("cleric"), "stars: a die changed").credit.contributed, 13);
        const c = bench();
        roll(c, { plugins: [[c.medic, "stars", 8, "Second Look"]] });
        check("reroll: a die that changes nothing earns nothing", line(c.book("cleric"), "Second Look").credit, {});
        // Two dice, two bonuses, a worse and a better: whatever the mix, what is shared is what the roll gained.
        const d = bench();
        roll(d, { die: 5, mod: 1, effects: [[d.bard, "Anthem", 1], [d.guard, "Banner", 2, "circumstance"]], plugins: [[d.medic, "stars", 9, "Second Look"], [d.bard, "luck", 10, "Luck"]] });
        const shared = [...d.telemetry.seats.values()].reduce((sum, s) => sum + s.contributed, 0);
        check("credit: what is shared is what the roll gained, never more", near(shared, 20, 1e-9), true);
    }
    {
        const b = bench();
        roll(b, { die: 11, effects: [[b.hero, "Own Focus", 1]] });
        const own = line(b.book("fighter"), "Own Focus");
        check("own bonus: told apart, and added to no total", [own.inside, own.credit, b.telemetry.seat("fighter").contributed], [20, {}, 0]);
    }
    {
        // The bard's +1 under the guard's +2 of the same kind, on a die where +1 alone would have hit.
        const b = bench();
        roll(b, { die: 11, worth: 13, effects: [[b.bard, "Anthem", 1], [b.guard, "Great Banner", 2]] });
        check("stacking: both sides are told", [line(b.book("seat4"), "Anthem").waste.stackedUnder, line(b.book("champion"), "Great Banner").waste.stackedOver], [{ "champion: Great Banner": 13 }, { "seat4: Anthem": 13 }]);
        const c = bench();
        roll(c, { die: 3, effects: [[c.bard, "Anthem", 1], [c.guard, "Great Banner", 2]] });
        check("stacking: a roll neither could change wastes nothing", line(c.book("seat4"), "Anthem").waste, {});
    }
    {
        const b = bench();
        b.foe.hp = 5;
        b.foe.conditions.set("clumsy", { slug: "clumsy", value: 1, source: b.bard.id, feature: "Jinx", expiry: { of: b.foe.id, phase: "end", turns: 2 }, lasts: 3 });
        dealDamage(b.f, { actor: b.hero, target: b.foe, byType: new Map([["fire", 12]]), feature: "Blast" });
        check("waste: damage past 0 Hit Points", line(b.book("fighter"), "Blast").waste, { overkill: 7 });
        check("waste: the rounds left on a creature that died, once", line(b.book("seat4"), "Jinx").waste, { unused: 2 });
        b.guard.hp = b.guard.maxHp - 6;
        healUp(b.f, b.medic, b.guard, 10, "Mend");
        check("waste: healing past the maximum", line(b.book("cleric"), "Mend").waste, { overheal: 4 });
    }
    {
        // Two rounds of it, put on again in the second: on for three rounds, not four.
        const b = bench();
        const put = () => addEffect(b.foe, { slug: "jinx", feature: "Jinx", modifiers: [{ domains: ["ac"], value: -1, type: "status" }], expiry: { of: b.foe.id, phase: "end", turns: 2 } }, b.bard.id);
        put();
        b.f.endTurn(b.foe);
        put();
        for (let i = 0; i < 4; i++) b.f.endTurn(b.foe);
        check("a condition renewed in its second round counts its rounds once", line(b.book("seat4"), "Jinx").lasted, 3);
    }
    {
        const b = bench();
        b.foe.persistent.push({ formula: "5", type: "fire", source: b.hero.id, feature: "Burn", atom: "persistent::5|fire|strike|1|", dc: 21 });
        for (let i = 0; i < 3; i++) b.f.endTurn(b.foe);
        check("persistent damage: every tick goes to the Atom that set it", [line(b.book("fighter"), "Burn").credit.effectiveDamage, Object.keys(b.book("fighter").Burn)], [15, ["persistent::5|fire|strike|1|"]]);
    }
    {
        // Two creatures, and a Stride of 45 feet between them.
        const strideOf = (over, gap) => {
            const b = bench();
            b.f.combatants = [b.hero, b.foe];
            b.hero.spec = { ...b.hero.spec, ...over };
            b.foe.position = { x: b.hero.position.x, y: b.hero.position.y + gap };
            b.hero.actionsLeft = 2;
            stride(b.f, b.hero, b.foe, over.actions?.[0].reach ?? 5);
            return b.book("fighter");
        };
        const fast = line(strideOf({ speed: 45, speedFrom: "Incredible Movement" }, 50), "Incredible Movement");
        check("movement: permanent Speed that saves a Stride is credited by name", [fast.changed, fast.inside > 0, fast.credit], [1, true, {}]);
        check("movement: Speed that saves nothing earns nothing", strideOf({ speed: 45 }, 20), {});
        const long = strideOf({ actions: [{ ...party[0].actions[0], reach: 10 }] }, 35);
        check("movement: reach that saves a Stride is credited", Object.keys(long), ["reach"]);
        // Shoved away, the foe spends an action coming back.
        const b = bench();
        applyEffects(b.f, b.hero, b.foe, [{ type: "push", feet: 10 }], "Shove", { id: "shove", kind: "check" });
        b.foe.actionsLeft = 3;
        b.f.creditForcedStride(b.foe, { action: { kind: "stride" } });
        const shove = line(b.book("fighter"), "Shove");
        check("movement: a shoved foe's extra Stride is credited to the shove", [describe(Object.keys(b.book("fighter").Shove)[0]), shove.landed, shove.changed, shove.credit.denialValue === b.telemetry.seat("fighter").denialValue], ["pushed 10 feet, Check, 1 target", 1, 1, true]);
    }

    /* The basics: what the same actions were worth without the ability. */
    {
        const kinds = (spec) => basicsOf(spec).map((a) => a.id);
        const of = async (id, level) => (await import(seat(id))).build(level, { seat: "seat4" });
        const wizard = await of("wizard", 5);
        check("basics: a wizard's are its cantrips", [basicsOf(wizard).length > 0, basicsOf(wizard).every((a) => !a.resource && [].concat(a.damage).length)], [true, true]);
        const monk = await of("monk", 10);
        check("basics: a focus spell, and a flourish, are not basic", [basicsOf(monk).length > 0, basicsOf(monk).some((a) => a.resource || (a.traits ?? []).includes("flourish"))], [true, false]);
        const b = bench();
        const plain = { ...party[0], actions: [party[0].actions[0], { ...party[0].actions[0], id: "big", cost: 2, damage: "6d8+4" }, { ...party[0].actions[0], id: "daily", frequency: { per: "day", max: 1 } }] };
        check("basics: a Strike that costs two actions, or has a limit, is an ability", kinds(plain), ["longsword"]);
        b.f.combatants = [b.hero, b.foe];
        b.hero.actionsLeft = 3;
        const one = strikeEV(b.f, b.hero, b.hero.spec.actions[0], b.foe, { attacksMade: 0 });
        const two = strikeEV(b.f, b.hero, b.hero.spec.actions[0], b.foe, { attacksMade: 1 });
        check("basics: in reach, two actions are a Strike and a second one", near(basicWorth(b.f, b.hero, 2), one + two, 1e-9), true);
        b.hero.attacksMade = 1;
        b.f.memo = new Map();
        check("basics: a second attack is compared with a second attack", near(basicWorth(b.f, b.hero, 1), two, 1e-9), true);
        b.hero.attacksMade = 0;
        b.foe.position = { x: b.hero.position.x, y: b.hero.position.y + 25 };
        b.f.memo = new Map();
        const [near1, near2] = [basicWorth(b.f, b.hero, 1), basicWorth(b.f, b.hero, 2)];
        check("basics: out of reach, the first action closes and the second strikes", [near1 > 0, near2 >= one], [true, true]);
        check("basics: nothing costs nothing, and who has none is compared with nothing", [basicWorth(b.f, b.hero, 0), basicWorth(b.f, { ...b.hero, spec: { ...b.hero.spec, actions: [] } }, 2)], [0, 0]);
    }
    {
        const spent = run({ ledger: ["seat4", "cleric", "fighter"] }).spent;
        check("spent: a heal's slots and actions are counted, and its actions set beside two on the basics", (({ uses, actions, slots, basic }) => [near(actions, 2 * uses, 1e-9), near(slots[3], uses, 1e-9), basic > 0])(spent.cleric.heal), [true, true, true]);
        check("spent: a reaction is counted, apart from actions", (({ reactions, actions }) => [reactions > 0, actions])(spent.fighter["Reactive Strike"]), [true, 0]);
        const [{ test }] = await runBuild({ seatModule: seat("champion"), levels: [5], cells: ["squad-moderate"], trials: 40, ledger: true });
        check("spent: a reaction taken in a class's own code goes by the feature it was credited to", [test.spent.seat4["liberation-reaction"].reactions > 0, "liberation-reaction" in test.ledger.seat4], [true, true]);
        const bare = [];
        const dear = [];
        for (const file of readdirSync(new URL("../../sim/classes/", import.meta.url)).filter((f) => f.endsWith(".mjs"))) {
            const m = await import(new URL(`../../sim/classes/${file}`, import.meta.url));
            if (m.meta && m.build) for (const sub of m.meta.subclasses ?? [undefined]) for (const l of [1, 5, 10, 15, 20]) {
                const basics = basicsOf(m.build(l, { subclass: sub, seat: "seat4" }));
                if (!basics.length) bare.push(`${m.meta.id} ${sub} ${l}`);
                for (const a of basics) if (a.kind === "save" && ((a.cost ?? 1) > 2 || !(a.spell || (a.traits ?? []).includes("cantrip")))) dear.push(`${m.meta.id} ${a.id}`);
            }
        }
        check("basics: every official Build has some", bare, []);
        check("basics: a basic save is not a basic, unless it is a cantrip of two actions at most", [...new Set(dear)], []);
    }

    /* The audit: on offer and not taken, or taken for less than the basics. */
    {
        const cried = { turns: 100, actions: { "war-cry": { offered: 50, chosen: 1 }, Strike: { offered: 90, chosen: 80 }, stride: { offered: 60, chosen: 0 } } };
        check("audit: offered on half the turns and hardly ever taken is flagged", rarelyUsed(cried).map((x) => x.action), ["war-cry"]);
        check("audit: seldom offered is not flagged", rarelyUsed({ turns: 100, actions: { "war-cry": { offered: 10, chosen: 0 } } }), []);
        const often = { turns: 100, actions: { flourish: { offered: 60, chosen: 40 }, roar: { offered: 60, chosen: 40 }, hum: { offered: 60, chosen: 5 } } };
        check("audit: taken often and worth less than the basics is flagged, unless its error could explain it", overused(often, { flourish: { value: -2, error: 1 }, roar: { value: -2, error: 3 }, hum: { value: -9, error: 1 } }).map((x) => x.action), ["flourish"]);
        const b = bench();
        b.hero.actionsLeft = 3;
        planValue(b.f, b.hero, 3);
        const offers = () => b.telemetry.ledger.choices.fighter?.actions.longsword;
        check("audit: pricing a turn is not an offer", offers(), undefined);
        choose(b.f, b.hero);
        choose(b.f, b.hero);
        check("audit: an offer, and a choice, count once a turn", offers(), { offered: 1, chosen: 1 });
        const r = run({ ledger: ["seat4"] });
        check("audit: a whole cell keeps its turns", [r.choices.seat4.turns > 100, r.choices.seat4.actions.longsword.offered <= r.choices.seat4.turns], [true, true]);
    }

    /* How deep a fight cut, and bad days. */
    {
        const b = bench();
        b.f.pool = [b.hero];
        b.f.poolMax = 100;
        b.hero.maxHp = b.hero.hp = 100;
        const hurt = (n) => dealDamage(b.f, { actor: b.foe, target: b.hero, byType: new Map([["fire", n]]) });
        hurt(30);
        healUp(b.f, b.medic, b.hero, 30);
        hurt(30);
        check("peak: 60 taken in two halves with 30 healed between is 30 of 100", near(b.f.peak, 0.3, 1e-9), true);
        healUp(b.f, b.medic, b.hero, 30);
        check("peak: healing after the last blow changes nothing", near(b.f.peak, 0.3, 1e-9), true);
        hurt(500);
        check("peak: nobody left is all of it", b.f.peak, 1);
        const kpis = { ttk: { mean: 4 }, peak: { mean: 0.5 }, failure: 0.4 };
        // 200 days alike but for whether someone went down, on 9% of them or on 11%.
        const of = (down) => ({ days: { ttk: Array.from({ length: 200 }, (_, i) => 3 + (i % 5) / 10), peak: Array.from({ length: 200 }, (_, i) => 0.3 + (i % 7) / 100), failed: Array.from({ length: 200 }, (_, i) => (i < 2 * down ? 1 : 0)) } });
        const [nine, eleven] = [badDays(of(9), { kpis }), badDays(of(11), { kpis })];
        check("bad days: 9% and 11% of days with someone down are close", [Math.abs(nine.p10 - eleven.p10) < 3, Math.abs(nine.worst - eleven.worst) < 5], [true, true]);
        check("bad days: the worst tenth is worse than the average day", nine.worst < 0, true);
        check("bad days: an ordinary run has none to tell", badDays({}, { kpis }), null);
        // The same average day, steady or swinging: the score reads means only, so only the bad days tell them apart.
        const days = (wide) => ({ days: { ttk: Array.from({ length: 200 }, (_, i) => (wide ? (i % 2 ? 2 : 4) : 3)), peak: Array.from({ length: 200 }, (_, i) => (wide ? (i % 2 ? 0.2 : 0.6) : 0.4)), failed: Array(200).fill(0) } });
        const avg = (x) => x.reduce((s, v) => s + v, 0) / x.length;
        const [steady, swinging] = [days(false), days(true)];
        check("bad days: more spread round the same average is a worse bad day, and the same score", [badDays(swinging, { kpis }).p10 < badDays(steady, { kpis }).p10, avg(swinging.days.ttk) === avg(steady.days.ttk) && near(avg(swinging.days.peak), avg(steady.days.peak), 1e-9)], [true, true]);
    }

    /* Exchange rates: made-up Builds whose rates are known. */
    {
        const rng = createRng(9);
        const truth = { damage: 1, help: 2, protection: 0.5, healing: 0, denial: 1.5, toughness: 0 };
        const build = (cls) => {
            const pillars = Object.fromEntries(["damage", "help", "protection", "healing", "denial"].map((p) => [p, 10 * rng.next()]));
            return { level: 5, cell: "boss", cls, pillars, toughness: rng.next(), y: 4 + Object.entries(pillars).reduce((sum, [p, x]) => sum + x * truth[p], 0) };
        };
        const rows = Array.from({ length: 36 }, (_, i) => build(`c${i % 12}`));
        const fit = fitRates(rows)[5].boss;
        check("rates: made-up data gives its own rates back", Object.fromEntries(Object.keys(truth).map((p) => [p, Math.abs(Math.round(fit[p] * 1e4) / 1e4)])), truth);
        check("rates: and explains classes it was not shown", fit.r2 > 0.999, true);
        check("rates: what earns nothing is named unreliable", fit.unreliable, ["healing", "toughness"]);
        check("rates: an Atom that did nothing is worth nothing, whatever the chassis", toVorp({}, fit).value, 0);
        check("rates: the engine's own names for the pillars do as well", near(toVorp({ effectiveDamage: 3, contributed: 1 }, fit).value, 5, 1e-3), true);
        const noisy = rows.map((r, i) => ({ ...r, y: r.y - 3 * r.pillars.healing + (i % 3) }));
        const copies = [...noisy, ...noisy.filter((r) => r.cls === "c0"), ...noisy.filter((r) => r.cls === "c0")];
        const [one, many] = [fitRates(noisy)[5].boss, fitRates(copies)[5].boss];
        check("rates: never under zero", [one.healing, ["damage", "help", "protection", "denial"].every((p) => one[p] >= 0)], [0, true]);
        check("rates: a class counts once, however many Subclasses", near(one.damage, many.damage, 1e-6) && near(one.help, many.help, 1e-6), true);
        check("rates: a sheet with more Hit Points, or a better Armor Class, stands longer", [standing(120, 20, 5) > standing(100, 20, 5), standing(100, 22, 5) > standing(100, 20, 5)], [true, true]);
    }
    {
        const detail = {};
        const band = await computeBand({ levels: [5], cells: ["boss-moderate"], classes: ["fighter", "cleric"], families: ["cleric"], trials: 20, workers: 2, paired: true, detail });
        const fighter = detail.builds.find((x) => x.cls === "fighter").at[5]["boss-moderate"];
        check("band: its details hold each Build's own score, and the other one", [fighter.score === band.cells[5]["boss-moderate"].members.fighter, Number.isFinite(fighter.scoreTaken), Number.isFinite(fighter.p10), fighter.pillars.damage > 0], [true, true, true, true]);
        check("band: a class with Subclasses is read by them", rowsOf(detail).map((r) => r.cls), ["fighter", ...Object.keys(band.families.cleric[5]["boss-moderate"].members).map(() => "cleric")]);
    }

    /* The Ledger report. */
    {
        const flat = { damage: 1, help: 1, protection: 1, healing: 0.5, denial: 1, toughness: 0, error: { damage: 0.1, help: 0.1, protection: 0.1, healing: 0.1, denial: 0.1, toughness: 0 } };
        check("report: ten Hit Points healed and ten dealt are not the same", [netOf({ credit: { effectiveHealing: 10 } }, flat).value, netOf({ credit: { effectiveDamage: 10 } }, flat).value], [5, 10]);
        const strike = netOf({ credit: { effectiveDamage: 6 }, along: { effectiveDamage: 3 }, basic: 9 }, flat);
        check("report: a Strike is judged on its bonuses too, whoever gave them", [strike.gross, strike.value, strike.error], [6, 0, 0]);
        const rates = { 5: { "boss-moderate": flat, "squad-moderate": flat } };
        const family = await runFamily({ seatModule: seat("fighter"), subclasses: [undefined], levels: [5], cells: ["boss-moderate", "squad-moderate"], trials: 150, workers: 2, ledger: true, paired: true });
        const l = ledgerOf(family.rows, rates)[undefined][5];
        const nets = l.features.map((f) => f.net?.value ?? -Infinity);
        check("report: features go by their net, the best first", nets, [...nets].sort((a, b) => b - a));
        const seatCredit = (row) => Object.values(row.test.ledger.seat4).flatMap((atoms) => Object.values(atoms)).reduce((s, x) => s + creditOf(x), 0);
        check("report: the Atoms hold the whole credit", near(l.atoms.reduce((s, x) => s + x.hp, 0), family.rows.reduce((s, r) => s + seatCredit(r), 0) / 2, 1e-6), true);
        const md = renderLedger({ meta: { name: "Fighter" }, family, rates });
        check("report: it says there are no rates when there are none", [md.includes("no exchange rates"), renderLedger({ meta: {}, family, rates: null }).includes("no exchange rates")], [false, true]);
        check("report: every table row has its columns", md.split("\n").filter((x) => x.startsWith("|")).every((x) => [8, 10].includes(x.replaceAll("\\|", "").split("|").length - 1)), true);
        check("report: a plain Strike nets nothing", Math.abs(l.features.find((f) => f.feature === "longsword" || f.feature === "greatsword").net.value) < 0.5, true);
        const bow = await runFamily({ seatModule: seat("ranger"), subclasses: ["flurry"], levels: [5], cells: ["boss-moderate"], trials: 60, workers: 2, ledger: true, paired: true });
        const { ledger: { seat4: books }, spent: { seat4: spent } } = bow.rows[0].test;
        check("report: what Hunted Shot's arrows did is lent by the bow, and no more than the bow earned", (({ lent, all }) => [lent > 0, near(lent, spent["hunted-shot"].along.effectiveDamage, 1.5), lent <= all])({ lent: Object.values(books.longbow).reduce((s, x) => s + x.lent, 0), all: Object.values(books.longbow).reduce((s, x) => s + creditOf(x), 0) }), [true, true, true]);
        check("report: a Stride has no net of its own", l.features.find((f) => f.feature === "stride").net, null);
        check("report: with no basics played, they are taken as planned", yieldOf({}, {}), 1);
    }
    {
        const ledger = { 5: { features: [["Alpha", 3], ["Beta Wave (Red)", 2], ["Gamma", 1], ["Delta One", 4], ["Delta Two", 4]].map(([feature, value]) => ({ feature, net: { value, error: 0 } })) } };
        const cuts = (...losses) => ["alpha (1)", "beta-wave (4)", "Gamma"].map((cut, i) => ({ cut, loss: losses[i], margin: 0.5 }));
        check("report: the same order as the removals agrees wholly, the reverse not at all", [compareWithRemovals(ledger, cuts(9, 5, 1)).agreement, compareWithRemovals(ledger, cuts(1, 5, 9)).agreement], [1, -1]);
        check("report: the widest disagreement comes first", compareWithRemovals(ledger, cuts(3.5, 9, 1)).misses[0].feature, "beta-wave (4)");
        const grouped = compareWithRemovals(ledger, [{ cut: "every Delta", loss: 8, margin: 1 }, { cut: "all feats", loss: 20, margin: 1 }], { "every Delta": ["Delta"] });
        check("report: a cut may take several features, and one with none is said to have none", [grouped.misses[0].net, grouped.unmatched], [8, ["all feats"]]);
        check("report: ties share their place", rankAgreement([1, 1, 2], [5, 5, 9]), 1);
    }

    /* The plain caster, and the two other whole parties. */
    {
        const plain = await import("../../sim/classes/plain-caster.mjs");
        // By hand: 8 + (6 + con) a level; 10 + 2 + 3 + armor + its potency; 10 + wis + spell.
        const numbers = (level) => { const s = plain.build(level); return [s.hp, s.ac, s.spellDC, s.actions[0].damage[0].formula, s.saves.fortitude, s.saves.reflex, s.saves.will, s.perception]; };
        check("plain caster: its numbers at 1st level", numbers(1), [16, 18, 17, "2d4", 5, 6, 7, 7]);
        check("plain caster: its numbers at 5th level", numbers(5), [53, 23, 21, "4d4", 10, 11, 11, 11]);
        check("plain caster: its numbers at 20th level", numbers(20), [228, 42, 43, "11d4", 32, 32, 34, 31]);
        const bare = plain.build(20);
        check("plain caster: one action, and no slots, reactions or code of its own", [bare.actions.length, bare.resources, bare.reactions, bare.plugins, bare.formation], [1, undefined, undefined, undefined, "back"]);
        check("plain caster: in no Band, nor is the Replacement", bandClasses().filter((id) => ["plain-caster", "replacement"].includes(id)), []);
        check("plain caster: its bolt is its basic", basicsOf(bare).length, 1);
        for (const party of ["martial", "caster"]) {
            const three = referenceParty(10, party);
            check(`party: ${party} is three different classes with one medic, the champion`, [new Set(three.map((c) => c.id)).size, three.filter((c) => c.medicine).map((c) => c.id), three.every((c) => c.id.startsWith("party-"))], [3, ["party-champion"], true]);
        }
        const unknown = [];
        for (const [id, sub] of Object.entries(REF)) { const { meta } = await import(`../../sim/classes/${id}.mjs`); if (!meta.subclasses.includes(sub)) unknown.push(`${id} ${sub}`); }
        check("party: every seat names a subclass its class has", unknown, []);
        const row = await runBuild({ seatModule: seat("plain-caster"), levels: [10], cells: ["squad-moderate"], trials: 10, party: "caster" });
        check("party: a cell runs in another party, plain caster and all", row[0].test.trials, 10);
    }

    /* Probes: one Atom on a plain character, on a schedule. */
    {
        const plain = (await import("../../sim/classes/replacement.mjs")).build(5);
        const text = (spec) => JSON.stringify(spec);
        check("probe: nothing added is the plain warrior", text(withAtom(plain, null)), text(plain));
        check("probe: a form's name and back", [nameOf(parseForm("frightened 1;targets=2;via=save")), nameOf(parseForm("off-guard"))], ["frightened 1;targets=2;via=save", "off-guard"]);
        const refused = (name) => { try { parseForm(name); return false; } catch { return true; } };
        check("probe: a form it does not know is refused", ["frightned 1", "prone;target=2", "prone;via=magic", "prone;every=2", "healing;via=save"].map(refused), [true, true, true, true, true]);
        /** A warrior with a form, its friends and four foes; `turns` of its own are begun, its policy doing nothing but look. */
        const stage = (name, { foes = 4, gap = 20 } = {}) => {
            const seen = [];
            const spec = { ...withAtom(plain, parseForm(name)), policy: { choose: (fight, c) => { seen.push({ left: c.actionsLeft, on: fight.combatants.map((x) => [x.id, [...x.conditions.keys()], x.effects.filter((e) => e.slug === "probe").length]) }); return null; } } };
            const still = (id, side) => ({ ...plain, id, side, hp: 1000, level: 5, actions: [], policy: { choose: () => null } });
            const f = new Fight({ party: [spec, still("friend", "party"), still("friend-2", "party")].map((x) => makeCombatant(x)), enemies: Array.from({ length: foes }, (_, i) => still(`foe-${i}`, "enemy")), rng: createRng(5), startDistance: gap });
            f.emit("encounterStart", {});
            const [me, friend] = f.combatants;
            const round = () => { f.round += 1; for (const c of f.combatants) f.turn(c); };
            return { f, me, friend, seen, round, foesWith: (slug) => f.combatants.filter((c) => c.side === "enemy" && c.conditions.has(slug)).length };
        };
        {
            const x = stage("frightened 1");
            x.round();
            check("probe: it is on before its user's first action, on one creature", x.seen[0].on.filter(([, conditions]) => conditions.includes("frightened")).length, 1);
            check("probe: frightened 1 wears off with its bearer's turn", x.foesWith("frightened"), 0);
            x.round();
            check("probe: once a fight is once a fight", x.seen[1].on.filter(([, conditions]) => conditions.includes("frightened")).length, 0);
            x.f.emit("encounterStart", {});
            x.round();
            check("probe: and once again in the next one", x.seen[2].on.filter(([, conditions]) => conditions.includes("frightened")).length, 1);
        }
        {
            const x = stage("frightened 1;duration=3");
            const after = [0, 1, 2, 3].map(() => { x.round(); return x.foesWith("frightened"); });
            check("probe: three rounds are three rounds, frightened or not", after, [1, 1, 1, 0]);
        }
        {
            const x = stage("off-guard;duration=2;every=round");
            const on = [0, 1, 2, 3].map(() => { x.round(); return x.foesWith("off-guard"); });
            check("probe: nothing is renewed while it lasts, nor missed after", on, [1, 1, 1, 1]);
        }
        {
            const x = stage("slowed 1;targets=2;cost=2");
            x.round();
            check("probe: two targets are two creatures, and two actions leave one", [x.seen[0].on.filter(([, conditions]) => conditions.includes("slowed")).length, x.seen[0].left], [2, 1]);
        }
        {
            const x = stage("prone", { gap: 200 });
            x.round();
            check("probe: with nobody in range it is not spent", [x.foesWith("prone"), x.me.memory.probe.next], [0, 1]);
        }
        {
            const x = stage("sickened 1;every=other");
            const uses = [];
            x.f.plugins.push({ id: "watch", on: { effectApplied: () => uses.push(x.f.round) } });
            for (let i = 0; i < 5; i++) x.round();
            check("probe: every other round is every other round", uses, [1, 3, 5]);
        }
        {
            const x = stage("ally +1 attack");
            x.round();
            check("probe: a bonus goes to an ally and not to its giver", [x.seen[0].on.find(([id]) => id === x.me.id)[2], x.seen[0].on.filter(([, , n]) => n).length], [0, 1]);
            const all = stage("ally +1 attack;targets=emanation");
            all.round();
            check("probe: an emanation is everyone near, its giver too", all.seen[0].on.filter(([, , n]) => n).length, 3);
        }
        {
            const x = stage("healing");
            x.round();
            check("probe: healing waits for a wound", x.me.memory.probe.next, 1);
            x.friend.hp -= 8;
            x.round();
            check("probe: and then heals twice its level at most", [x.friend.hp, x.me.memory.probe.next], [1000, Infinity]);
        }
        check("probe: an extra action is there for the turn it is given", (() => { const x = stage("an extra action"); x.round(); x.round(); return x.seen.map((o) => o.left); })(), [4, 3]);
        check("probe: temporary Hit Points are its level", (() => { const x = stage("temporary HP"); x.round(); return x.me.temp; })(), 5);
        check("probe: a reaction spent on nothing is spent", (() => { const x = stage("nothing;cost=reaction"); x.f.round = 1; x.f.turn(x.me); return x.me.reactionUsed; })(), true);
        check("probe: what is always on is on the sheet", [withAtom(plain, parseForm("+10 Speed")).speed, withAtom(plain, parseForm("+5 reach")).actions[0].reach, withAtom(plain, parseForm("+1 damage;size=2")).actions[0].damage, withAtom(plain, parseForm("resist half level")).iwr.resistances.physical], [35, 10, `${plain.actions[0].damage}+2`, 2]);
        const run = await runFamily({ seatModule: String(new URL("../../sim/atoms/probe-seat.mjs", import.meta.url)), subclasses: ["warrior~base", "warrior~+1 attack;size=5", "warrior~nothing;cost=3;every=round"], levels: [5], cells: ["squad-moderate"], trials: 150, workers: 2, paired: true });
        const [good, bad] = ["+1 attack;size=5", "nothing;cost=3;every=round"].map((cut) => -readRemovals(run).find((r) => r.cut === cut).loss);
        check("probe: +5 to attack is worth something, and doing nothing all fight costs dear", [good > 2, bad < -5], [true, true]);
    }

    /* The Price book: passes, prices, factors. */
    {
        check("prices: every pass names forms that can be read, each beside its whole character", Object.keys(PASSES).flatMap((p) => {
            const names = pass(p).map((n) => n.split("~"));
            for (const [, form] of names) if (form !== "base") parseForm(form);
            return names.filter(([who]) => !names.some(([w, form]) => w === who && form === "base"));
        }), []);
        check("prices: a sweep changes one thing from its anchor, a corner two", [pass("sweeps").includes("warrior~off-guard;targets=2;every=round"), pass("corners").includes("warrior~off-guard;targets=burst;via=save;every=round"), pass("sweeps").includes("warrior~off-guard;duration=3")], [true, true, true]);
        // A made-up run: 200 days of 4 rounds and half the party's Hit Points, each form saving some of both.
        const fake = (gains) => {
            const days = (gain) => ({ ttk: Array.from({ length: 200 }, (_, i) => 4 - gain * (1 + (i % 3) / 100)), peak: Array.from({ length: 200 }, () => 0.5), failed: Array.from({ length: 200 }, () => 0) });
            const rows = Object.entries(gains).map(([cut, gain]) => ({ level: 5, cell: "boss-moderate", subclass: `warrior~${cut}`, vorp: { score: 0, tempo: 0 }, test: { cell: "boss", trials: 200, paired: true, kpis: { ttk: { mean: 4 } }, days: days(gain), features: {} } }));
            return { rows, levels: [5], cells: ["boss-moderate"] };
        };
        const A = "off-guard;every=round";
        const prices = readPrices([{ family: fake({ base: 0, [A]: 0.4, "off-guard;targets=2;every=round": 0.8, "off-guard;via=save;every=round": 0.2, "off-guard;targets=2;via=save;every=round": 0.4, "off-guard;duration=3": 0.3, prone: 0.001 }) }, { party: "martial", family: fake({ base: 0, [A]: 1.2 }) }]);
        check("prices: what a form gains is its price, above zero", [near(prices.warrior[A].full.value, (100 * 0.4 * 1.01) / 4 / 3, 0.05), prices.warrior[A].full.verdict], [true, "measured"]);
        check("prices: each party has its own", near(prices.warrior[A].martial.value / prices.warrior[A].full.value, 3, 0.01), true);
        check("prices: next to nothing is too small to measure, never nothing", prices.warrior.prone.full.verdict, "too small to measure");
        const factors = factorsOf(prices);
        check("prices: two targets are worth twice one here, a save half, one use of three rounds three quarters", ["targets=2", "via=save", "duration=3"].map((c) => Math.round(factors["off-guard"].changes[c].factor.value * 100) / 100), [2, 0.5, 0.75]);
        const [corner] = cornersOf(prices, factors);
        check("prices: a corner is set beside its two factors multiplied", [near(corner.both.value, 1, 0.01), near(corner.product.value, 1, 0.01)], [true, true]);
        check("prices: nothing can be told against a price that is too small", factor({ value: 3, margin: 0.1 }, { value: 0.1, margin: 0.4 }), null);
        check("prices: the book is written from them", renderPrices(prices).includes("| 2 targets |"), true);
        const kinds = (w) => ({ "frightened 1": { changes: { "via=save": { factor: { value: 0.3, margin: 0.03 } } } }, "sickened 1": { changes: { "via=save": { factor: { value: w, margin: 0.03 } } } } });
        check("prices: a witness close to its kind speaks for it, one far from it does not", [witnessCheck(kinds(0.35))[0].apart, witnessCheck(kinds(0.6))[0].apart], [false, true]);
    }

    /* The price calculator, on a made-up book: 5th level, and half as much at 15th. */
    {
        const at = (value, margin = 0.1) => ({ value, margin, verdict: verdictOf(value, margin), byLevel: { 5: [value, margin], 15: [value / 2, margin] }, at: {} });
        const book = (entries) => Object.fromEntries(Object.entries(entries).map(([name, v]) => [name, { form: parseForm(name), full: at(v) }]));
        const prices = {
            warrior: book({
                "off-guard;every=round": 4, "off-guard": 1, "off-guard;targets=2;every=round": 6, "off-guard;targets=emanation;every=round": 8, "off-guard;via=save;every=round": 2, "off-guard;every=other": 2.4, "off-guard;duration=3": 3,
                "clumsy 1": 0.8, prone: 10, "+1 AC": 1.5, "nothing;cost=1": -3.5,
            }),
            fighter: book({ "nothing;cost=reaction": -2 }),
        };
        const p = (feature, level = 5) => priceOf(feature, { level, prices });
        const one = (atom, more = {}) => ({ name: "a feat", atoms: [{ atom, ...more.atom }], ...more });
        check("price: a measured Atom gets its measured value back", near(p(one("off-guard", { limit: "round" })).perFight, 4, 1e-6), true);
        check("price: once and every round come from their own measurements", [p(one("off-guard")).perFight, p(one("off-guard", { limit: "round" })).perFight], [1, 4]);
        const [weak, strong] = [p(one("off-guard", { cost: 1 })), p(one("prone", { cost: 1 }))];
        check("price: cost is taken off, not multiplied", [weak.perFight, strong.perFight], [-2.5, 6.5]);
        check("price: a bad deal nobody must use costs the class nothing", [weak.toClass, strong.toClass], [0, 6.5]);
        check("price: every use pays", p(one("off-guard", { cost: 1, limit: "other" })).tax, 7);
        check("price: more targets never cost less than one", p(one("off-guard", { limit: "round", atom: { targets: 2 } })).perFight >= p(one("off-guard", { limit: "round" })).perFight, true);
        check("price: what was not measured whole is its factors multiplied", near(p(one("off-guard", { limit: "round", atom: { targets: 2, via: "save" } })).perFight, 4 * 1.5 * 0.5, 1e-6), true);
        check("price: one use that lasts three rounds, on two creatures", near(p(one("off-guard", { atom: { targets: 2, duration: 3 } })).perFight, 4 * 1.5 * 0.75, 1e-6), true);
        check("price: an Atom that was not swept takes its kind's factors", near(p(one("clumsy 1", { atom: { targets: 2 } })).perFight, 0.8 * 1.5, 1e-6), true);
        check("price: an Atom never measured is refused by name", [p(one("confused")).warnings, p(one("confused")).perFight], [["confused: not measured"], 0]);
        check("price: outside what was measured is marked", p(one("off-guard", { limit: "round", atom: { targets: "60-foot emanation" } })).warnings, ["60-foot emanation: widest measured is 30"]);
        check("price: between two levels, between their prices", near(p(one("off-guard", { limit: "round" }), 10).perFight, 3, 1e-6), true);
        check("price: a passive is worth what it is worth, and pays nothing", (({ perFight, tax, uses }) => [perFight, tax, uses])(p(one("+1 AC", { passive: true }))), [1.5, 0, 0]);
        {
            const { trialOf } = await import("../../sim/atoms/trial.mjs");
            const feats = [{ feat: "trip", build: "x:y", timing: "fixed", levels: [5], feature: one("prone") }, { feat: "jab", build: "x:y", timing: "chosen", levels: [5], feature: one("off-guard", { limit: "round" }) }];
            const lost = [{ subclass: "x:y", cut: "trip (2)", byLevel: { 5: { loss: 7, margin: 0.2 } } }, { subclass: "x:y", cut: "jab (4)", byLevel: { 5: { loss: 5, margin: 0.2 } } }];
            const t = trialOf(feats, lost, { prices });
            check("trial: the miss is the mean distance between priced and lost, and its sign the bias", [t.miss, t.bias, t.byTiming.fixed.bias], [2, 1, 3]);
        }
        check("price: a reaction is not charged another class's reaction, and says so", (({ perFight, tax, warnings }) => [perFight, tax, warnings.length])(p(one("prone", { cost: "reaction" }))), [p(one("prone")).perFight, 0, 1]);
        const whole = p(one("off-guard", { cost: 1, limit: "round", atom: { targets: 2, via: "save" } }));
        check("price: the range contains the value", whole.low < whole.perFight && whole.perFight < whole.high, true);
        check("price: the calculator's own miss widens it", priceOf(one("prone"), { level: 5, prices, miss: 3 }).high > p(one("prone")).high + 2, true);
        {
            const doubtful = { warrior: { ...prices.warrior, ...book({ "push 10 feet": -2.3 }) }, fighter: prices.fighter };
            check("price: a price not to be taken at its word says so, in the answer and in the book", [priceOf(one("push 10 feet"), { level: 5, prices: doubtful }).warnings.length, p(one("prone")).warnings.length, /\| push 10 feet ‡ \|/.test(renderPrices(doubtful)), /‡/.test(renderPrices(prices))], [1, 0, true, false]);
            check("price: every doubt is about an Atom there is", Object.keys(DOUBTS).filter((a) => !ATOMS[a]), []);
        }
        // The page carries the arithmetic as text: it must say what the command says.
        {
            const page = pageOf({ prices, miss: 1 });
            const script = page.slice(page.indexOf("<script>") + 8, page.lastIndexOf("</script>"));
            const onPage = new Function(`${script.slice(0, script.indexOf("\nconst $="))}\nreturn (f, level) => priceOf(f, { level, prices: D.prices, kinds: D.kinds, miss: D.miss });`)();
            const asked = [one("off-guard", { limit: "round", atom: { targets: 2, via: "save" } }), one("prone", { cost: "reaction" }), one("clumsy 1", { cost: 1, atom: { duration: 3 } })];
            check("price page: it says what the command says", asked.map((f) => onPage(f, 10)), asked.map((f) => JSON.parse(JSON.stringify(priceOf(f, { level: 10, prices, miss: 1 })))));
            check("price page: it is one file that asks nothing of the network", /(?:src|href)="|https?:|@import|fetch\(/.test(page), false);
        }
        check("price: every Atom's kind is one that is swept", Object.keys(ATOMS).filter((a) => ["foe", "ally", "hurt"].includes(ATOMS[a].on)).filter((a) => !SIX.includes(typeOf(a))), []);
    }

    /* The Power budget's three layers. */
    {
        const wrong = [];
        const richer = new Set();
        for (const id of bandClasses()) {
            const m = await import(`../../sim/classes/${id}.mjs`);
            for (const l of [1, 5, 10, 15, 20]) {
                const [n, f, w] = ["numbers", "features", "whole"].map((layer) => layerOf(m, l, layer));
                if (stable(w) !== stable(buildSeat(m, l, { subclass: m.meta.defaultSubclass, seat: "seat4" }))) wrong.push(`${id} ${l}: whole is not its Default Build`);
                if (n.actions.length !== 1 || n.plugins || n.reactions || n.resources || n.companions || n.policy) wrong.push(`${id} ${l}: numbers hold more than one attack`);
                if (typeof n.actions[0].cost === "function" || ["onHit", "onCrit", "effects"].some((k) => n.actions[0][k])) wrong.push(`${id} ${l}: its attack has riders`);
                if (n.hp !== f.hp || n.ac !== f.ac || stable(n.saves) !== stable(f.saves)) wrong.push(`${id} ${l}: the numbers are not its own`);
                if (n.hp !== w.hp || n.ac !== w.ac) richer.add(id);
            }
        }
        check("layers: one attack and its own sheet, for every official class at every level", wrong, []);
        check("layers: only a barbarian's and a cleric's feats change their Hit Points or Armor Class", [...richer], ["barbarian", "cleric"]);
        const { meta: wizard } = await import("../../sim/classes/wizard.mjs");
        check("layers: a thesis is not a feat", ["0", "-1", "2"].map((s) => featSlots(wizard).includes(s)), [false, false, true]);
        const { build: psychic, meta: psychicMeta } = await import("../../sim/classes/psychic.mjs");
        check("layers: a psychic's plain attack is not its unleashed one", plainAttackOf(psychic(10, { subclass: psychicMeta.defaultSubclass, seat: "seat4" })).damage[0].formula.includes("+"), false);
        const family = await runFamily({ seatModule: String(new URL("../../sim/layer-seat.mjs", import.meta.url)), subclasses: ["base", "features", "numbers"].map((x) => `fighter:default~${x}`), levels: [10], cells: ["boss-moderate", "squad-moderate"], trials: 60, workers: 2, paired: true });
        const x = readLayers(family).fighter.levels[10];
        check("layers: the steps add up to the whole", near(x.numbers.value + x.features.value + x.feats.value, x.whole.value, 1e-6), true);
        check("layers: a fighter is worth more whole than as bare numbers", x.whole.value > x.numbers.value, true);
        check("layers: a homebrew class outside every official one is marked", renderLayers({ ours: { levels: { 10: { ...x, whole: { value: 99 } } } }, fighter: { levels: { 10: x } } }, { fighter: { levels: { 10: x } } }).includes("99.0 ▲"), true);
        check("layers: across the levels, a homebrew class is told how many official ones are above it", /\| ours \(homebrew\) \| .* \| 99\.0 \(0 above\) \|/.test(renderLayers({ ours: { levels: { 10: { ...x, whole: { value: 99 } } } }, fighter: { levels: { 10: x } } }, { fighter: { levels: { 10: x } } })), true);
    }

    /* Bad days in a family's report: beside the score, never in it. */
    {
        // Two Builds of the same average: one the same every day, one that swings.
        const row = (subclass, spread) => ({
            level: 5, cell: "boss-moderate", subclass, vorp: { score: 8, tempo: 0.1 }, baseline: { kpis: { ttk: { mean: 4 }, peak: { mean: 0.5 }, failure: 0.4 } },
            test: { trials: 200, kpis: { ttk: { mean: 3.5 }, failure: 0.2, tpk: 0.01 }, seats: {}, features: {}, days: { ttk: Array.from({ length: 200 }, (_, i) => 3.5 + (i % 2 ? spread : -spread)), peak: Array(200).fill(0.4), failed: Array.from({ length: 200 }, (_, i) => (i < 40 ? 1 : 0)) } },
        });
        const family = { subclasses: ["steady", "wild"], levels: [5], cells: ["boss-moderate"], rows: [row("steady", 0.1), row("wild", 1.5)], coverage: {} };
        const detail = { baseline: {}, builds: [{ cls: "a", sub: null, at: { 5: { "boss-moderate": { p10: -9, worst: -30, down: 0.1, tpk: 0 } } } }, { cls: "b", sub: null, at: { 5: { "boss-moderate": { p10: 3, worst: -10, down: 0.5, tpk: 0.1 } } } }] };
        const { own, range } = swings(family, detail)[5];
        check("swings: the same average with more spread has a worse bad day", own.wild.p10 < own.steady.p10 - 5, true);
        check("swings: beside the official Builds' range", [range.p10, range.down], [{ min: -9, max: 3 }, { min: 0.1, max: 0.5 }]);
        const told = (f) => renderFamily({ meta: {}, family: f, band: { trials: 1, generated: "", cells: { 5: { "boss-moderate": { min: 0, max: 10 } } } }, detail, spreadOf, coverageShare });
        const position = (md) => md.slice(md.indexOf("## Band position"), md.indexOf("## Sibling spread"));
        const without = { ...family, rows: family.rows.map((r) => ({ ...r, test: { ...r.test, days: undefined } })) };
        check("swings: the Band position is the same with and without them", [position(told(family)) === position(told(without)), told(family).includes("## Bad days"), told(without).includes("## Bad days")], [true, true, false]);
        const saved = { ...family, rows: family.rows.map(({ baseline, ...r }) => r) };
        check("swings: a saved row takes the Band's baseline, and has no figure without one", [Math.round(swings(saved, { ...detail, baseline: { 5: { "boss-moderate": { rounds: 4, lost: 0.5, peak: 0.5, down: 0.4 } } } })[5].own.wild.p10 * 100), Object.keys(swings(saved, detail)).length], [Math.round(own.wild.p10 * 100), 0]);
    }

    /* Official precedents: every feat of every class, against an empty Slot. */
    {
        const { meta, build } = official;
        const versions = meta.subclasses.map((s) => ({ name: s, cls: s.split(":")[0], cut: s.split("~")[1] }));
        const classes = bandClasses();
        check("precedents: every official class has its feats, and its whole Build to compare them with", classes.filter((c) => !versions.some((v) => v.cls === c && v.cut === "base") || versions.filter((v) => v.cls === c).length < 9), []);
        const wrong = [];
        for (const v of versions.filter((x) => x.cut !== "base")) {
            const slot = /\(([\d.]+)\)$/.exec(v.cut)[1];
            const { meta: own } = await import(`../../sim/classes/${v.cls}.mjs`);
            if (!featSlots(own).includes(slot)) wrong.push(`${v.name}: not a feat Slot`);
            if (v.cut.startsWith("unnamed") && v.cls !== "rogue") wrong.push(`${v.name}: no name`);
            if (meta.levels[v.name].length < 1 || meta.levels[v.name].length > 2) wrong.push(`${v.name}: ${meta.levels[v.name].length} levels`);
            const l = meta.levels[v.name][0];
            const text = ({ cut, ...spec }) => stable(spec);
            if (text(build(l, { subclass: v.name, seat: "seat4" })) === text(build(l, { subclass: `${v.name.split("~")[0]}~base`, seat: "seat4" }))) wrong.push(`${v.name}: nothing is gone`);
        }
        check("precedents: each takes one class feat away, and changes the Build where it is played", wrong, []);
        check("precedents: a thesis is never offered", versions.some((v) => v.cls === "wizard" && /\((0|-1)\)$/.test(v.cut)), false);
        const family = await runFamily({ seatModule: String(new URL("../../sim/removal-official.mjs", import.meta.url)), subclasses: ["fighter:default~base", "fighter:default~slam-down (4)"], levels: [5, 10, 20], cells: ["boss-moderate", "squad-moderate"], trials: 30, workers: 2, paired: true });
        check("precedents: a feat is played at its own levels only", family.rows.filter((r) => r.subclass.includes("slam-down")).map((r) => r.level), [5, 5, 10, 10]);
        const [feat] = precedentsOf(family).fighter.feats;
        check("precedents: each says what it was measured against", [feat.id, feat.slot, feat.against, Object.keys(feat.byShape), Object.keys(feat.byLevel)], ["slam-down", 4, "an empty Slot", ["boss", "squad"], ["5", "10"]]);
    }

    /* Real classes: the books add up, a companion's are its owner's. */
    const want = [["fighter"], ["bard"], ["champion"], ["summoner"], ["kineticist"]];
    const worst = { features: 0, pillars: 0 };
    for (const [id] of want) {
        const [{ test }] = await runBuild({ seatModule: seat(id), levels: [10], cells: ["squad-moderate"], trials: 60, ledger: true });
        const books = test.ledger.seat4;
        for (const [f, x] of Object.entries(test.features.seat4)) worst.features = Math.max(worst.features, Math.abs(x.credit - Object.values(books[f] ?? {}).reduce((s, l) => s + creditOf(l), 0)));
        if (id === "summoner") check("ledger: a companion's Atoms are its owner's", [Object.keys(test.ledger), Object.values(books).some((a) => Object.keys(a).some((k) => k.startsWith("damage:")))], [["seat4"], true]);
    }
    check("ledger: a feature's Atoms add up to its credit, in five classes", near(worst.features, 0, 1e-6), true);
}
