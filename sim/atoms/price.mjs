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
import { ANCHOR, SIX } from "./passes.mjs";
import { cornersOf, factorsOf, pricesOnFile } from "./prices.mjs";
import { ATOMS, nameOf, parseForm } from "./probe.mjs";

/** Whose factors stand for an Atom's that was not swept itself: the typical one of its kind. */
export function typeOf(atom) {
    if (SIX.includes(atom) || !ATOMS[atom]) return atom;
    const def = ATOMS[atom];
    if (def.on === "ally") return "ally +1 attack";
    if (def.on === "hurt" || def.on === "self") return "healing";
    if (def.damage || atom === "1d6 persistent") return "2d6 damage";
    if (["slowed 1", "stunned 1", "prone", "grabbed", "push 10 feet"].includes(atom)) return "slowed 1";
    return ["off-guard", "clumsy 1"].includes(atom) ? "off-guard" : "frightened 1";
}

const USES = { once: 1, other: 2, round: 4 };

/** A price at a level, between the two measured on either side of it; outside them, the nearest. */
export function atLevel(byLevel, level) {
    const levels = Object.keys(byLevel).map(Number).sort((a, b) => a - b);
    if (!levels.length) return null;
    const above = levels.find((l) => l >= level) ?? levels.at(-1);
    const below = [...levels].reverse().find((l) => l <= level) ?? levels[0];
    const t = above === below ? 0 : (level - below) / (above - below);
    const mix = (i) => byLevel[below][i] + t * (byLevel[above][i] - byLevel[below][i]);
    return { value: mix(0), margin: mix(1) };
}

const times = (a, f) => ({ value: a.value * f.value, margin: Math.hypot(a.margin * f.value, f.margin * a.value) });

/** A factor for a number between two that were measured, or past the last (which it then equals, and says so). */
function factorAt(changes, key, n, warnings, what) {
    const one = { value: 1, margin: 0 };
    const measured = [[1, one], ...Object.entries(changes).filter(([k, c]) => k.startsWith(`${key}=`) && Number.isFinite(Number(k.split("=")[1])) && c.factor).map(([k, c]) => [Number(k.split("=")[1]), c.factor])].sort((a, b) => a[0] - b[0]);
    const exact = measured.find(([x]) => x === n);
    if (exact) return exact[1];
    const last = measured.at(-1);
    if (n > last[0]) {
        warnings.push(`${what}: most measured is ${last[0]}`);
        return last[1];
    }
    const i = measured.findIndex(([x]) => x > n);
    const [[x0, a], [x1, b]] = [measured[i - 1], measured[i]];
    const t = (n - x0) / (x1 - x0);
    return { value: a.value + t * (b.value - a.value), margin: a.margin + t * (b.margin - a.margin) };
}

/** An area in feet as the one measured nearest to it: 10-foot bursts and 30-foot emanations were. */
function areaOf(targets, warnings) {
    const m = /^(\d+)-foot (burst|emanation)$/.exec(targets);
    if (!m) return targets;
    const measured = { burst: 10, emanation: 30 }[m[2]];
    if (Number(m[1]) > measured) warnings.push(`${targets}: widest measured is ${measured}`);
    else if (Number(m[1]) < measured) warnings.push(`${targets}: priced as ${measured} feet`);
    return m[2];
}

export function priceOf(feature, { level, prices, miss = null }) {
    const warnings = [];
    const forms = prices.warrior ?? {};
    const factors = factorsOf(prices);
    const corners = cornersOf(prices, factors);
    // Corners that the product missed by more than their margins and a quarter: what they combine is uncertain.
    const bent = new Set(corners.filter((c) => Math.abs(c.both.value - c.product.value) > c.both.margin + c.product.margin + 0.25 * Math.abs(c.both.value)).map((c) => c.name));
    const often = feature.limit ?? "once";
    const parts = [];
    for (const given of feature.atoms) {
        const own = ATOMS[given.atom];
        if (!own) {
            warnings.push(`${given.atom}: not measured`);
            continue;
        }
        const size = given.size ?? 1;
        const always = own.on === "always";
        const targets = areaOf(given.targets ?? 1, warnings);
        const form = { ...parseForm(given.atom), size, ...(always ? {} : { targets, duration: given.duration ?? 1, via: given.via ?? "auto", every: often }) };
        const measured = (forms[nameOf(form)] ?? prices.caster?.[nameOf(form)])?.full;
        const tell = (p) => parts.push({ atom: nameOf(form), ...p });
        if (measured) {
            tell(atLevel(measured.byLevel, level));
            continue;
        }
        // Twice the size is measured by itself where one was too small; anything else is in proportion, and says so.
        const one = { ...form, size: 1 };
        const base = (name) => (forms[name] ?? prices.caster?.[name])?.full;
        const grown = (p) => ({ value: p.value * size, margin: p.margin * size });
        if (size !== 1) warnings.push(`${given.atom} × ${size}: in proportion to one`);
        if (always || base(nameOf(one))) {
            const p = base(nameOf(one));
            if (p) tell(grown(atLevel(p.byLevel, level)));
            else warnings.push(`${given.atom}: not measured`);
            continue;
        }
        const type = typeOf(given.atom);
        const of = factors[type];
        const anchored = base(nameOf({ ...parseForm(given.atom), ...ANCHOR }));
        const bare = base(given.atom);
        if (!of || !(anchored || bare)) {
            warnings.push(`${given.atom}: not measured`);
            continue;
        }
        let p = anchored ? atLevel(anchored.byLevel, level) : null;
        if (!p) {
            // Measured on a single use alone: what a use every round is to one, as its kind's is.
            const once = of.changes["every=once"]?.factor;
            if (!once) {
                warnings.push(`${given.atom}: not measured`);
                continue;
            }
            const b = atLevel(bare.byLevel, level);
            p = { value: b.value / once.value, margin: Math.hypot(b.margin, (b.value * once.margin) / once.value) / Math.abs(once.value) };
        }
        const by = (key) => {
            const f = of.changes[key]?.factor;
            if (!f) warnings.push(`${given.atom}, ${key.replace("=", " ")}: not measured`);
            return f ?? { value: 1, margin: 0 };
        };
        if (typeof targets === "number") p = times(p, factorAt(of.changes, "targets", targets, warnings, `${targets} targets`));
        else p = times(p, by(`targets=${targets}`));
        if (form.via !== "auto") p = times(p, by(`via=${form.via}`));
        // One use that lasts is one change; used more than once, whichever of the two keeps it there longer.
        const lasting = form.duration === "fight" ? by("duration=fight") : form.duration > 1 ? factorAt(of.changes, "duration", form.duration, warnings, `${form.duration} rounds`) : null;
        const repeated = often === "round" ? { value: 1, margin: 0 } : by(`every=${often}`);
        p = times(p, lasting && Math.abs(lasting.value) > Math.abs(repeated.value) ? lasting : repeated);
        const changed = [targets !== 1 && "targets", form.via !== "auto" && "via", often === "other" && "every", form.duration !== 1 && "duration"].filter(Boolean);
        if (changed.length > 1 && [...bent].some((name) => parseForm(name).atom === type && changed.every((k) => name.includes(`${k}=`)))) warnings.push(`${given.atom}: its ${changed.join(" and ")} together are uncertain`);
        tell(grown(p));
    }
    const uses = feature.passive ? 0 : USES[often];
    const cost = feature.cost ?? 0;
    let tax = { value: 0, margin: 0 };
    if (uses && cost) {
        // A use in the first round, where an action is dearest, for each of them: a ceiling.
        const spent = forms[nameOf({ ...parseForm("nothing"), cost })] && cost !== "reaction" ? forms[nameOf({ ...parseForm("nothing"), cost })] : prices.fighter?.[nameOf({ ...parseForm("nothing"), cost })];
        if (spent?.full) {
            const t = atLevel(spent.full.byLevel, level);
            tax = { value: Math.max(0, -t.value) * uses, margin: t.margin * uses };
        } else warnings.push(`${cost === "reaction" ? "a reaction" : `${cost} actions`}: what it costs is not measured`);
    }
    const perFight = parts.reduce((s, p) => s + p.value, 0) - tax.value;
    const spread = Math.hypot(...parts.map((p) => p.margin), tax.margin, miss ?? 0);
    return { name: feature.name ?? "feature", level, perFight, toClass: feature.passive ? perFight : Math.max(0, perFight), low: perFight - spread, high: perFight + spread, uses, parts, tax: tax.value, warnings };
}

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
