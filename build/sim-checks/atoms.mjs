/**
 * Atoms and the Ledger (#339): an effect reads the same wherever it comes from, the books add up to the credit they explain,
 * and keeping them changes nothing in a fight.
 */
import { atomFrom, atomKey, atomOf, describe } from "../../sim/atoms/atom.mjs";
import { creditOf, newLedger } from "../../sim/atoms/ledger.mjs";
import { runDay } from "../../sim/engine/day.mjs";
import { Fight } from "../../sim/engine/fight.mjs";
import { restore, snapshot } from "../../sim/engine/rewind.mjs";
import { CREDIT_PILLARS, Telemetry, makeCombatant } from "../../sim/engine/state.mjs";
import { saveAction, strike } from "../../sim/engine/actions.mjs";
import { createRng } from "../../sim/lib/rng.mjs";
import { runCell } from "../../sim/run.mjs";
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
