/**
 * A benchmark run's setup, as a module a worker thread can import (sim/parallel.mjs): the Reference party plus
 * whoever sits in the fourth seat, in one matrix cell at one party level. The party is three whole Builds, the
 * fighter, the redemption champion who Treats Wounds and the battle magic wizard, each on its class's Default line
 * (ADR 0013, #208). Older parties, cut down to one class feat a character, stay to reproduce older Bands:
 * `martial` and `caster` are whole Builds too, for what an effect on allies is worth beside others than the Reference party (#345);
 * `no-healer` (two fighters and a champion, Band v3) and `classic` (fighter, champion and cleric).
 *
 *   args { seatModule, subclass?, picks?, level, cellId, party?, roster?, targeting?, gear?, rest?, fights?, startDistance? }
 */
import * as barbarian from "./classes/barbarian.mjs";
import * as fighter from "./classes/fighter.mjs";
import * as champion from "./classes/champion.mjs";
import * as cleric from "./classes/cleric.mjs";
import * as wizard from "./classes/wizard.mjs";
import { MATRIX, cellFor } from "./enemies.mjs";
import { buildSeat } from "./seat.mjs";
import { BENCH_DEFAULTS, PARTY_CLASSES, RESTS } from "./bench.mjs";
import { equip, wear } from "./gear.mjs";

/** The Reference party's own subclasses: fixed here, so a class's Default subclass (its median, #151) never changes the party (ADR 0013). */
export const REF = { fighter: "default", champion: "redemption", cleric: "cloistered", wizard: "battle-magic", barbarian: "decay" };

const SPECS = { fighter, champion, cleric, wizard, barbarian };

/** A whole Build in a party: the champion is its medic, and the only one. */
function whole(id, level) {
    const spec = SPECS[id].build(level, { seat: `party-${id}`, ...(id === "champion" ? { medic: true } : {}), subclass: REF[id] });
    if (id === "champion" || !spec.medicine) return spec;
    const { medicine, ...rest } = spec;
    return rest;
}

/** A seat named `ref-…` takes its class's cut-down line; one named `party-…` the whole Default line. */
export function referenceParty(level, party = BENCH_DEFAULTS.party) {
    if (PARTY_CLASSES[party]) return PARTY_CLASSES[party].map((id) => whole(id, level));
    if (party === "no-healer") return [fighter.build(level, { seat: "ref-fighter", subclass: REF.fighter }), fighter.build(level, { seat: "ref-fighter-2", subclass: REF.fighter }), champion.build(level, { seat: "ref-champion", medic: true, subclass: REF.champion })];
    if (party !== "classic") throw new Error(`Unknown Reference party "${party}"`);
    return [fighter.build(level, { seat: "ref-fighter", subclass: REF.fighter }), champion.build(level, { seat: "ref-champion", subclass: REF.champion }), cleric.build(level, { seat: "ref-cleric", subclass: REF.cleric })];
}

export default async function setup(args) {
    wear(args.gear ?? "none");
    const mod = await import(args.seatModule);
    const seat = buildSeat(mod, args.level, { subclass: args.subclass, picks: args.picks ?? {}, seat: "seat4" });
    const entry = MATRIX.find((m) => m.id === args.cellId);
    if (!entry) throw new Error(`No matrix cell "${args.cellId}"`);
    return {
        party: [...referenceParty(args.level, args.party), seat].map((s) => equip(s)),
        cell: { ...cellFor(entry, args.level, { fights: args.fights, startDistance: args.startDistance, roster: args.roster ?? "synthetic" }), targeting: args.targeting ?? "priority", ...(args.paired ? { paired: true } : {}), ...(args.ledger ? { ledger: ["seat4"] } : {}), ...RESTS[args.rest ?? "short"].cell },
    };
}
