/**
 * Every official class in its three layers, as one removal spec (layers.mjs):
 *
 *   npm run sim -- sim/layer-seat.mjs --layers --trials 1000 --out report/layers.md --json report/layers.json
 */
import { bandClasses } from "./band.mjs";
import { layerSpec } from "./layers.mjs";

const mods = [];
for (const id of bandClasses()) mods.push(await import(`./classes/${id}.mjs`));

export const { meta, build } = layerSpec(mods);
