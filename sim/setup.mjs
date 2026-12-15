/**
 * A benchmark run's setup, as a module a worker thread can import (sim/parallel.mjs): the Reference party — Paizo's
 * fighter, champion and cleric, or with `party: "no-healer"` two fighters and a champion
 * who is trained in Medicine (#158) — plus whoever sits in the fourth seat, in one matrix cell at one party level.
 *
 *   args { seatModule, subclass?, picks?, level, cellId, party?, roster?, targeting?, fights?, startDistance? }
 */
import * as fighter from "./classes/fighter.mjs";
import * as champion from "./classes/champion.mjs";
import * as cleric from "./classes/cleric.mjs";
import { MATRIX, cellFor } from "./enemies.mjs";
import { buildSeat } from "./seat.mjs";

export function referenceParty(level, party = "no-healer") {
    if (party === "no-healer") return [fighter.build(level, { seat: "ref-fighter" }), fighter.build(level, { seat: "ref-fighter-2" }), champion.build(level, { seat: "ref-champion", medic: true })];
    if (party !== "classic") throw new Error(`Unknown Reference party "${party}"`);
    return [fighter.build(level, { seat: "ref-fighter" }), champion.build(level, { seat: "ref-champion" }), cleric.build(level, { seat: "ref-cleric" })];
}

export default async function setup(args) {
    const mod = await import(args.seatModule);
    const seat = buildSeat(mod, args.level, { subclass: args.subclass, picks: args.picks ?? {}, seat: "seat4" });
    const entry = MATRIX.find((m) => m.id === args.cellId);
    if (!entry) throw new Error(`No matrix cell "${args.cellId}"`);
    return {
        party: [...referenceParty(args.level, args.party), seat],
        cell: { ...cellFor(entry, args.level, { fights: args.fights, startDistance: args.startDistance, roster: args.roster ?? "synthetic" }), targeting: args.targeting ?? "priority" },
    };
}
