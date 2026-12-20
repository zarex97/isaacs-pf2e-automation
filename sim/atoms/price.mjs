#!/usr/bin/env node
/**
 * The price calculator (#348): what a feature would be worth, from what its effects were measured to be worth (prices.mjs).
 *
 *   priceOf(feature, { level, prices }) → { perFight, toClass, low, high, uses, parts: [{ atom, value, margin }], tax, warnings }
 *   npm run sim:price -- feature.json --level 10
 *
 * A feature is `{ name, cost, limit, passive, atoms: [{ atom, size, targets, duration, via }] }`: `cost` 0 to 3 actions or
 * "reaction", `limit` "once", "other" or "round", and Atoms by the Price book's names (probe.mjs).
 *
 * - Each Atom is worth its price used every round, times a factor for each thing about it that differs: whom it catches, how
 *   it is delivered, and how often it is used or how long one use lasts. An Atom or a form that was measured itself gives its own
 *   price back and not a product.
 * - The action tax is then **taken off**, once for every use. It is never a factor: an effect worth 1 for actions worth 3.5 is
 *   worth −2.5, and one worth 10 is worth 6.5.
 * - `perFight` may be negative; `toClass` may not, for something its owner may choose not to use.
 * - `low` and `high` carry every margin that went in, and the calculator's own average miss once one is known (`miss`).
 * - Nothing is guessed in silence: what was never measured, and what lies outside it, is in `warnings`.
 */
import fs from "node:fs";
import url from "node:url";
import * as core from "./price-core.mjs";
import { pricesOnFile } from "./prices.mjs";
import { KINDS } from "./probe.mjs";

export { atLevel } from "./price-core.mjs";
export const typeOf = (atom) => core.typeOf(atom, KINDS);
export const priceOf = (feature, o) => core.priceOf(feature, { kinds: KINDS, ...o });

const f1 = (n) => n.toFixed(1).replace("-", "−");
export function renderPrice(p) {
    return [`${p.name}, level ${p.level}: ${f1(p.toClass)} VORP to its class (${f1(p.perFight)} as used, between ${f1(p.low)} and ${f1(p.high)})`,
        ...p.parts.map((x) => `  ${f1(x.value)} ±${f1(x.margin)}  ${x.atom}`), ...(p.tax ? [`  −${f1(p.tax)}  its actions, ${p.uses} time${p.uses > 1 ? "s" : ""} a fight`] : []), ...p.warnings.map((w) => `  ⚠ ${w}`)].join("\n");
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    const args = process.argv.slice(2);
    const file = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--level");
    const kept = pricesOnFile();
    if (!file || !kept) {
        console.error(kept ? "usage: npm run sim:price -- feature.json --level 10" : "There are no prices yet (sim/data/prices.json)");
        process.exit(2);
    }
    const level = args.includes("--level") ? Number(args[args.indexOf("--level") + 1]) : null;
    const given = JSON.parse(fs.readFileSync(file, "utf8"));
    for (const feature of [].concat(given)) for (const l of level ? [level] : [1, 5, 10, 15, 20]) console.log(renderPrice(priceOf(feature, { level: l, prices: kept.prices, miss: kept.miss })));
}
