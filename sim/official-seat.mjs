/**
 * Every official class's Default Build as one family, for a run that keeps their Ledgers (#351):
 *
 *   npm run sim -- sim/official-seat.mjs --family --ledger --paired --trials 1000 --out report/official-ledger.md --json report/official-ledger.json
 */
import { bandClasses } from "./band.mjs";
import { buildSeat } from "./seat.mjs";

const mods = new Map();
for (const id of bandClasses()) mods.set(id, await import(`./classes/${id}.mjs`));

export const meta = { id: "official", name: "The official classes", subclasses: [...mods.keys()], defaultSubclass: "fighter", slots: {}, handles: [] };
export const build = (level, { subclass = "fighter", seat } = {}) => buildSeat(mods.get(subclass), level, { subclass: mods.get(subclass).meta.defaultSubclass, seat });
