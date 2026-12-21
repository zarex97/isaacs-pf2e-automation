/**
 * The Price book's arithmetic, and nothing else: no imports, so that the command (price.mjs), the agents' tools (index/estimate.mjs) and the
 * page a feature is priced on by hand (price-page.mjs, which carries this file whole) cannot disagree. What each part means is said there
 * and in prices.mjs. `kinds` is what an Atom is, as data: `{ [atom]: { on, damage } }` (probe.mjs, KINDS).
 */

/** The smallest effect worth a figure, in VORP points. */
export const SMALLEST = 0.5;
export function verdictOf(loss, margin) {
    return Math.abs(loss) >= SMALLEST && Math.abs(loss) > margin ? "measured" : "too small to measure";
}

/** A form with nothing said about it: once a fight, one target, one round, automatically and for nothing. */
export const REFERENCE = { size: 1, targets: 1, duration: 1, via: "auto", every: "once", cost: 0 };
export const KEYS = Object.keys(REFERENCE);
/** A form as text: what is not its reference is said. */
export const nameOf = (form) => [form.atom, ...KEYS.filter((k) => form[k] != null && form[k] !== REFERENCE[k]).map((k) => `${k}=${form[k]}`)].join(";");

/** The Atoms that were swept, the two they are held to, and what a sweep changes one thing from (passes.mjs). */
export const SIX = ["2d6 damage", "frightened 1", "off-guard", "slowed 1", "ally +1 attack", "healing"];
export const WITNESSES = ["sickened 1", "temporary HP"];
/** The typical Atom each witness is checked against: the same kind of effect, so its factors should be the same. */
export const WITNESS_OF = { "sickened 1": "frightened 1", "temporary HP": "healing" };

/**
 * Do the six speak for the rest (the plan's step 5)? Each witness's factor beside its type's, change by change. A pair is
 * apart when they differ by more than both margins together plus a quarter of the type's factor.
 */
export function witnessCheck(factors) {
    const out = [];
    for (const [witness, type] of Object.entries(WITNESS_OF)) {
        const w = factors[witness], t = factors[type];
        if (!w || !t) continue;
        for (const [change, x] of Object.entries(w.changes)) {
            const y = t.changes[change];
            if (!x?.factor || !y?.factor) continue;
            const gap = Math.abs(x.factor.value - y.factor.value), allowed = Math.hypot(x.factor.margin, y.factor.margin) + 0.25 * Math.abs(y.factor.value);
            out.push({ witness, type, change, witnessFactor: x.factor.value, typeFactor: y.factor.value, gap, allowed, apart: gap > allowed });
        }
    }
    return out;
}
export const ANCHOR = { every: "round" };
export const CHANGES = ["duration", "targets", "via", "every"];

/** a ÷ b with a margin: both relative margins together; null where b cannot be told from nothing. */
export function factor(a, b) {
    if (verdictOf(b.value, b.margin) !== "measured") return null;
    const value = a.value / b.value;
    return { value, margin: Math.sqrt(a.margin ** 2 + (value * b.margin) ** 2) / Math.abs(b.value) };
}

/** Prices the Simulator measured and should not be taken at their word, with why. */
export const DOUBTS = {
    "push 10 feet": "measured as done every time, even when it spoils an ally's flank; somebody who may choose loses less",
};

const anchorOf = (atom) => nameOf({ atom, ...REFERENCE, ...ANCHOR });
/** What a form changes from its Atom's anchor: `[["targets", 2]]`. One use that lasts longer is one change (passes.mjs). */
export const changed = (form) => CHANGES.filter((k) => form[k] !== (ANCHOR[k] ?? REFERENCE[k]) && !(k === "every" && form.every === "once" && form.duration !== 1)).map((k) => [k, form[k]]);

export function factorsOf(prices, who = "warrior", party = "full") {
    const out = {};
    for (const atom of [...SIX, ...WITNESSES]) {
        const own = prices[who]?.[anchorOf(atom)]?.[party];
        if (!own) continue;
        const changes = {};
        for (const entry of Object.values(prices[who])) {
            const c = entry.form.atom === atom && entry[party] ? changed(entry.form) : [];
            if (c.length !== 1 || entry.form.size !== 1 || entry.form.cost !== 0) continue;
            changes[c[0].join("=")] = { price: entry[party], factor: factor(entry[party], own) };
        }
        out[atom] = { price: own, changes };
    }
    return out;
}

export function cornersOf(prices, factors, who = "warrior", party = "full") {
    const out = [];
    for (const [name, entry] of Object.entries(prices[who] ?? {})) {
        const c = changed(entry.form);
        const of = factors[entry.form.atom];
        if (c.length !== 2 || entry.form.size !== 1 || entry.form.cost !== 0 || !of || !entry[party]) continue;
        const [a, b] = c.map((x) => of.changes[x.join("=")]?.factor);
        const both = factor(entry[party], of.price);
        if (a && b && both) out.push({ name, both, product: { value: a.value * b.value, margin: Math.hypot(a.margin * b.value, b.margin * a.value) } });
    }
    return out;
}

/** Whose factors stand for an Atom's that was not swept itself: the typical one of its kind. */
export function typeOf(atom, kinds) {
    if (SIX.includes(atom) || !kinds[atom]) return atom;
    const def = kinds[atom];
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

export function priceOf(feature, { level, prices, kinds, miss = null }) {
    const warnings = [];
    const forms = prices.warrior ?? {};
    const factors = factorsOf(prices);
    const corners = cornersOf(prices, factors);
    // Corners that the product missed by more than their margins and a quarter: what they combine is uncertain.
    const bent = new Set(corners.filter((c) => Math.abs(c.both.value - c.product.value) > c.both.margin + c.product.margin + 0.25 * Math.abs(c.both.value)).map((c) => c.name));
    const often = feature.limit ?? "once";
    const parts = [];
    for (const given of feature.atoms) {
        const own = kinds[given.atom];
        if (!own) {
            warnings.push(`${given.atom}: not measured`);
            continue;
        }
        const size = given.size ?? 1;
        const always = own.on === "always";
        if (DOUBTS[given.atom]) warnings.push(`${given.atom}: ${DOUBTS[given.atom]}`);
        const targets = areaOf(given.targets ?? 1, warnings);
        const form = { atom: given.atom, ...REFERENCE, size, ...(always ? {} : { targets, duration: given.duration ?? 1, via: given.via ?? "auto", every: often }) };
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
        const type = typeOf(given.atom, kinds);
        const of = factors[type];
        const anchored = base(nameOf({ atom: given.atom, ...REFERENCE, ...ANCHOR }));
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
        if (changed.length > 1 && [...bent].some((name) => name.split(";")[0] === type && changed.every((k) => name.includes(`${k}=`)))) warnings.push(`${given.atom}: its ${changed.join(" and ")} together are uncertain`);
        tell(grown(p));
    }
    const uses = feature.passive ? 0 : USES[often];
    const cost = feature.cost ?? 0;
    let tax = { value: 0, margin: 0 };
    if (uses && cost === "reaction") {
        // A reaction costs what the class's other reactions would have done, which the calculator can't know. The fighter's
        // measured reaction is its Reactive Strike: charging that would price every reaction against itself (the trial, #348).
        warnings.push("a reaction: nothing taken off; it costs what this class's other reactions would have done");
    } else if (uses && cost) {
        // A use in the first round, where an action is dearest, for each of them: a ceiling.
        const spent = forms[nameOf({ atom: "nothing", ...REFERENCE, cost })] ?? prices.fighter?.[nameOf({ atom: "nothing", ...REFERENCE, cost })];
        if (spent?.full) {
            const t = atLevel(spent.full.byLevel, level);
            tax = { value: Math.max(0, -t.value) * uses, margin: t.margin * uses };
        } else warnings.push(`${cost === "reaction" ? "a reaction" : `${cost} actions`}: what it costs is not measured`);
    }
    const perFight = parts.reduce((s, p) => s + p.value, 0) - tax.value;
    const spread = Math.hypot(...parts.map((p) => p.margin), tax.margin, miss ?? 0);
    return { name: feature.name ?? "feature", level, perFight, toClass: feature.passive ? perFight : Math.max(0, perFight), low: perFight - spread, high: perFight + spread, uses, parts, tax: tax.value, warnings };
}
