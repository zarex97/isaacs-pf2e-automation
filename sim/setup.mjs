/**
 * A benchmark run's setup, as a module a worker thread can import (sim/parallel.mjs): the Reference party — Paizo's
 * fighter, champion and cleric — plus whoever sits in the fourth seat, in one matrix cell at one party level.
 *
 *   args { seatModule, subclass?, picks?, level, cellId, fights?, startDistance? }
 */
import * as fighter from "./classes/fighter.mjs";
import * as champion from "./classes/champion.mjs";
import * as cleric from "./classes/cleric.mjs";
import { MATRIX, cellFor } from "./enemies.mjs";
import { buildSeat } from "./seat.mjs";

export function referenceParty(level) {
    return [fighter.build(level, { seat: "ref-fighter" }), champion.build(level, { seat: "ref-champion" }), cleric.build(level, { seat: "ref-cleric" })];
}

export default async function setup(args) {
    const mod = await import(args.seatModule);
    const seat = buildSeat(mod, args.level, { subclass: args.subclass, picks: args.picks ?? {}, seat: "seat4" });
    const entry = MATRIX.find((m) => m.id === args.cellId);
    if (!entry) throw new Error(`No matrix cell "${args.cellId}"`);
    return {
        party: [...referenceParty(args.level), seat],
        cell: cellFor(entry, args.level, { fights: args.fights, startDistance: args.startDistance }),
    };
}
