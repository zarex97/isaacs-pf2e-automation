/**
 * Removals (#335): what a Build loses when one thing is taken from it — a feat, a feature, a kind of action — and everything
 * else stays. It is the truth the Simulator's estimates are held to: no credit, no price, only the same days played without it.
 *
 * A removal spec is an ordinary class spec whose Subclasses are named `<subclass>~<what is gone>`, the whole Build being
 * `<subclass>~base`. It runs as a family of paired days (run.mjs), so a version is compared with its base day against day.
 *
 *   readRemovals(family)    a removal run's rows → what each thing was worth, with its margin, and what was used instead
 *   verdictOf(loss, margin) "measured", or "too small to measure" — never zero
 *   renderRemovals(…)       the table
 */
import { pairedDelta } from "./run.mjs";

/** The smallest effect worth a figure, in VORP points. */
export const SMALLEST = 0.5;
/** Standard errors to either side that hold the true value nineteen times in twenty. */
export const MARGIN = 1.96;

export const BASE = "base";

/** `aries~star-guard` → what it is a version of, and what is gone from it. */
export function partsOf(name) {
    const at = String(name).indexOf("~");
    return at < 0 ? { subclass: String(name), cut: BASE } : { subclass: name.slice(0, at), cut: name.slice(at + 1) };
}

export function verdictOf(loss, margin) {
    return Math.abs(loss) >= SMALLEST && Math.abs(loss) > margin ? "measured" : "too small to measure";
}

const mean = (xs) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);

/** The mean of some cells' losses, each cell weighing the same, and its margin. */
function together(cells) {
    return { loss: mean(cells.map((c) => c.loss)), margin: (MARGIN * Math.sqrt(cells.reduce((s, c) => s + c.se ** 2, 0))) / Math.max(1, cells.length) };
}

const by = (cells, key) => Object.fromEntries([...new Set(cells.map((c) => c[key]))].map((k) => [k, together(cells.filter((c) => c[key] === k))]));

/** The Replacement's mean rounds in a row's cell, from the row's own tempo (a saved row has no baseline). */
const roundsOf = (row) => row.test.kpis.ttk.mean / (1 - row.vorp.tempo);

/** The features whose credit a round rose most once the thing was gone: what its actions went to. */
function insteadOf(pairs, most = 3) {
    const gain = new Map();
    for (const { test, base } of pairs) {
        const now = test.features?.seat4 ?? {};
        const was = base.features?.seat4 ?? {};
        for (const f of new Set([...Object.keys(now), ...Object.keys(was)])) gain.set(f, (gain.get(f) ?? 0) + ((now[f]?.credit ?? 0) - (was[f]?.credit ?? 0)) / pairs.length);
    }
    return [...gain].filter(([, g]) => g >= 0.1).sort((a, b) => b[1] - a[1]).slice(0, most).map(([feature, g]) => ({ feature, gain: g }));
}

/**
 * What each removal cost its Build, the dearest first: `[{ subclass, cut, loss, margin, verdict, score, byLevel, byCell, cells, instead }]`.
 * `loss` is the base's score less the version's, in VORP points, averaged over every cell; `score` the base's own.
 */
export function readRemovals(family) {
    const rows = family.rows.map((r) => ({ ...r, ...partsOf(r.subclass) }));
    const at = new Map(rows.map((r) => [`${r.subclass}~${r.cut}|${r.level}|${r.cell}`, r]));
    const out = [];
    for (const name of new Set(rows.map((r) => `${r.subclass}~${r.cut}`))) {
        const { subclass, cut } = partsOf(name);
        if (cut === BASE) continue;
        const pairs = rows.filter((r) => r.subclass === subclass && r.cut === cut).map((row) => {
            const base = at.get(`${subclass}~${BASE}|${row.level}|${row.cell}`);
            if (!base) throw new Error(`${name}: no ${subclass}~${BASE} at ${row.cell} @ ${row.level} to compare it with`);
            const { delta, se } = pairedDelta(row.test, base.test, roundsOf(base));
            return { level: row.level, cell: row.cell, loss: -delta, se, test: row.test, base: base.test, score: base.vorp.score };
        });
        const all = together(pairs);
        out.push({ subclass, cut, ...all, verdict: verdictOf(all.loss, all.margin), score: mean(pairs.map((p) => p.score)), byLevel: by(pairs, "level"), byCell: by(pairs, "cell"), cells: pairs.map(({ level, cell, loss, se }) => ({ level, cell, loss, margin: MARGIN * se })), instead: insteadOf(pairs) });
    }
    return out.sort((a, b) => b.loss - a.loss);
}

const f1 = (n) => (Math.abs(n) < 0.05 ? "0.0" : n.toFixed(1));

/** A removal run's report: one table a subclass, the dearest loss first. */
export function renderRemovals({ meta, removals, levels, cells, trials }) {
    const lines = [
        `# ${meta?.name ?? meta?.id ?? "Class"} — what it loses`,
        "",
        `Each row is the same Build with one thing taken away, played over the same ${trials} days a cell, and the VORP it loses, averaged over`,
        `${cells.length} fights at levels ${levels.join(", ")}. The margin holds the true value nineteen times in twenty. A loss under ${SMALLEST}, or under its own`,
        "margin, is too small to measure: not zero, unknown. A minus sign is a gain: the Build does better without it. \"—\" is a level the Build",
        "has nothing to lose at. The last column is what took its place, in Hit Points of credit a round.",
        "",
    ];
    for (const subclass of new Set(removals.map((r) => r.subclass))) {
        const own = removals.filter((r) => r.subclass === subclass);
        lines.push(`## ${subclass}: ${own[0].score.toFixed(1)} whole`, "", `| Without | Loses | Margin | ${levels.map((l) => `Level ${l}`).join(" | ")} | Instead |`, `| --- | ---: | ---: | ${levels.map(() => "---:").join(" | ")} | --- |`);
        for (const r of own) {
            const level = (l) => { const x = r.byLevel[l]; return !x || (x.loss === 0 && x.margin === 0) ? "—" : f1(x.loss); };
            lines.push(`| ${r.cut} | ${r.verdict === "measured" ? `**${f1(r.loss)}**` : "too small"} | ±${r.margin.toFixed(1)} | ${levels.map(level).join(" | ")} | ${r.instead.map((i) => `${i.feature} +${i.gain.toFixed(1)}`).join(", ") || "—"} |`);
        }
        const levelMargin = mean(own.flatMap((r) => levels.map((l) => r.byLevel[l]?.margin ?? 0)).filter((m) => m > 0));
        lines.push("", `A single level's figure has a margin near ±${levelMargin.toFixed(1)}.`, "");
        const idle = own.filter((r) => r.loss === 0 && r.margin === 0);
        if (idle.length) lines.push(`⚠ Not one day was different without: ${idle.map((r) => r.cut).join(", ")}. Never used in these fights, or the removal takes nothing away.`, "");
        const better = own.filter((r) => r.verdict === "measured" && r.loss < 0);
        if (better.length) lines.push(`⚑ Better without: ${better.map((r) => `${r.cut} (+${f1(-r.loss)})`).join(", ")}. A default worth a second look, or something the policy plays badly.`, "");
    }
    return lines.join("\n");
}
