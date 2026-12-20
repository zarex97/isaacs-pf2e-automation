/**
 * A cell's results as Markdown: the KPIs with their spread, then each seat's pillars per round.
 */
import { PARTY_CLASSES, benchLine, benchOfBand } from "./bench.mjs";
import { rosterLine } from "./bestiary.mjs";
import { MATRIX } from "./enemies.mjs";
import { badDays } from "./run.mjs";
const fmt = (n, digits = 1) => (Number.isFinite(n) ? n.toFixed(digits) : "—");
const pct = (n) => `${fmt(100 * n)}%`;

export function renderCell(result, { title = result.cell, vorp = null } = {}) {
    const k = result.kpis;
    const lines = [
        `### ${title}`,
        "",
        `${result.trials} days.`,
        "",
        "| KPI | Mean | Median | 10th pct | SD |",
        "| --- | --- | --- | --- | --- |",
        `| Rounds to clear | ${fmt(k.ttk.mean, 2)} | ${fmt(k.ttk.median, 2)} | ${fmt(k.ttk.p10, 2)} | ${fmt(k.ttk.sd, 2)} |`,
        `| Deepest party HP deficit in a fight | ${pct(k.peak.mean)} | ${pct(k.peak.median)} | ${pct(k.peak.p10)} | ${pct(k.peak.sd)} |`,
        `| Party HP lost per fight, before healing | ${pct(k.attrition.mean)} | ${pct(k.attrition.median)} | ${pct(k.attrition.p10)} | ${pct(k.attrition.sd)} |`,
        `| Days with someone down | ${pct(k.failure)} | | | |`,
        `| Days ending in a TPK | ${pct(k.tpk)} | | | |`,
        "",
    ];
    if (vorp) {
        lines.push(`VORP **${fmt(vorp.score)}** (tempo ${pct(vorp.tempo)}, HP deficit ${pct(vorp.depth)}, safety ${pct(vorp.safety)}).`, "");
    }
    lines.push(
        "| Seat | Effective DPR | Raw DPR | Contributed | Mitigated | Healing | Denied actions | Denial value |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
    );
    for (const [seat, p] of Object.entries(result.seats)) {
        lines.push(`| ${seat} | ${fmt(p.effectiveDamage.mean)} | ${fmt(p.rawDamage.mean)} | ${fmt(p.contributed.mean)} | ${fmt(p.mitigated.mean)} | ${fmt(p.effectiveHealing.mean)} | ${fmt(p.actionsDenied.mean, 2)} | ${fmt(p.denialValue.mean)} |`);
    }
    lines.push("", "_Every figure is per round fought, averaged over days._", "");
    return lines.join("\n");
}

/** A Build's whole report: VORP per level and cell (with its Band position when a Band is given), then the fourth seat's pillars. */
export function renderBuild({ meta, subclass, rows, band = null }) {
    const levels = [...new Set(rows.map((r) => r.level))];
    const cells = [...new Set(rows.map((r) => r.cell))];
    const at = (level, cell) => rows.find((r) => r.level === level && r.cell === cell);
    const trials = rows[0]?.test.trials ?? 0;
    const lines = [
        `# ${meta?.name ?? meta?.id ?? "Build"}${subclass && subclass !== "default" ? ` — ${subclass}` : ""}`,
        "",
        `The Simulator, ${trials} trials per cell: a Moderate cell is a day of three fights with a rest between them, a Severe`,
        "cell one fight with the day's spell budget. The fourth seat beside the Reference party (named at the end of this",
        "report), against the replacement in the same seat.",
        "",
        "## VORP",
        "",
        `| Level | ${cells.join(" | ")} |`,
        `| --- | ${cells.map(() => "---").join(" | ")} |`,
        ...levels.map((l) => `| ${l} | ${cells.map((c) => {
            const score = at(l, c)?.vorp.score;
            const b = band?.cells?.[l]?.[c];
            if (!b || score == null) return fmt(score);
            const where = score > b.max ? "▲ above" : score < b.min ? "▼ below" : "inside";
            return `${fmt(score)} (${where} ${fmt(b.min)}–${fmt(b.max)})`;
        }).join(" | ")} |`),
        "",
        "VORP is the mean of three improvements over the replacement, in points out of 100: rounds saved (share of the",
        "replacement's), a shallower deepest deficit of the party's hit points (so healing in a fight counts), and days with nobody down.",
        ...(band ? ["", `Band position against Paizo's classes (\`sim/data/band.json\`, ${band.trials} trials, generated ${band.generated}); a cell reads inside when the score sits between the Band's min and max.`] : []),
        "",
        "## The fourth seat, per round",
        "",
        "| Level | Cell | VORP | Eff. DPR | Raw DPR | Contributed | Mitigated | Healing | Denied | Rounds | HP deficit | HP lost | Someone down |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ];
    for (const r of rows) {
        const s = r.test.seats.seat4;
        const k = r.test.kpis;
        lines.push(`| ${r.level} | ${r.cell} | ${fmt(r.vorp.score)} | ${fmt(s.effectiveDamage.mean)} | ${fmt(s.rawDamage.mean)} | ${fmt(s.contributed.mean)} | ${fmt(s.mitigated.mean)} | ${fmt(s.effectiveHealing.mean)} | ${fmt(s.actionsDenied.mean, 2)} | ${fmt(k.ttk.mean, 2)} | ${pct(k.peak.mean)} | ${pct(k.attrition.mean)} | ${pct(k.failure)} |`);
    }
    if (rows.some((r) => r.entry?.roster.some(([, offset]) => r.level + offset < -1))) {
        lines.push("", "_At low levels some swarm and squad creatures would fall below level −1; they are clamped to −1, so those cells run a little harder than their XP budget._");
    }
    lines.push("");
    return lines.join("\n");
}

/** The Band report: each cell's spread of Paizo VORP, who sits where, and the sibling tolerance. */
export function renderBand(band) {
    const levels = Object.keys(band.cells).map(Number);
    const cells = Object.keys(band.cells[levels[0]] ?? {});
    const inParty = PARTY_CLASSES[benchOfBand(band).party] ?? [];
    const lines = [
        "# The Band",
        "",
        `Paizo's classes in the fourth seat beside the Reference party, ${band.trials} trials per cell (seed ${band.seed}),`,
        `generated ${band.generated} by \`npm run sim:band\`. Each figure is VORP against the replacement; a class is on par`,
        "when its VORP sits between the Band's min and max.",
        "",
        benchLine(benchOfBand(band)),
        ...(inParty.length ? ["", `Classes marked † (${inParty.join(", ")}) also sit in the Reference party, so theirs has two of them.`] : []),
        ...(benchOfBand(band).roster === "bestiary" ? ["", rosterLine(MATRIX.filter((m) => band.cells[band.levels[0]]?.[m.id]), band.levels)] : []),
        "",
        "## The Band (min – max, median)",
        "",
        `| Level | ${cells.join(" | ")} |`,
        `| --- | ${cells.map(() => "---").join(" | ")} |`,
        ...levels.map((l) => `| ${l} | ${cells.map((c) => {
            const b = band.cells[l][c];
            return `${fmt(b.min)} – ${fmt(b.max)} (${fmt(b.median)})`;
        }).join(" | ")} |`),
        "",
        "## Each class",
        "",
    ];
    for (const id of band.classes) {
        lines.push(`| ${id}${inParty.includes(id) ? " †" : ""} | ${cells.join(" | ")} |`, `| --- | ${cells.map(() => "---").join(" | ")} |`);
        for (const l of levels) lines.push(`| ${l} | ${cells.map((c) => fmt(band.cells[l][c].members[id])).join(" | ")} |`);
        lines.push("");
    }
    if (Object.keys(band.families ?? {}).length) {
        lines.push("## Sibling tolerance", "", "The widest spread between one Paizo class's subclasses — how far a homebrew class's siblings may sit apart.", "",
            `| Level | ${cells.join(" | ")} |`, `| --- | ${cells.map(() => "---").join(" | ")} |`,
            ...levels.map((l) => `| ${l} | ${cells.map((c) => fmt(band.tolerance[l][c])).join(" | ")} |`), "");
        for (const [family, byLevel] of Object.entries(band.families)) {
            const subs = Object.keys(byLevel[levels[0]][cells[0]].members);
            lines.push(`### ${family}`, "", `| Level | Cell | ${subs.join(" | ")} | Spread |`, `| --- | --- | ${subs.map(() => "---").join(" | ")} | --- |`);
            for (const l of levels) for (const c of cells) {
                const f = byLevel[l][c];
                lines.push(`| ${l} | ${c} | ${subs.map((s) => fmt(f.members[s])).join(" | ")} | ${fmt(f.spread)} |`);
            }
            lines.push("");
        }
    }
    return lines.join("\n");
}

/**
 * How much a Build's days differ, beside its score and no part of it (#350): for paired runs, which keep every day. `detail` is what
 * a Band keeps of the official Builds (`sim/data/band-detail.json`); a saved row has no baseline of its own, and takes that one's.
 */
export function swings(family, detail = null) {
    const KEYS = ["p10", "worst", "down", "tpk"];
    const mean = (list) => Object.fromEntries(KEYS.map((k) => [k, list.reduce((s, x) => s + x[k], 0) / list.length]));
    const out = {};
    for (const level of family.levels) {
        const own = {};
        for (const sub of family.subclasses) {
            const list = family.rows.filter((r) => r.level === level && r.subclass === sub).map((r) => {
                const kept = detail?.baseline?.[level]?.[r.cell];
                const baseline = r.baseline ?? (kept && { kpis: { ttk: { mean: kept.rounds }, peak: { mean: kept.peak }, failure: kept.down } });
                const bad = baseline ? badDays(r.test, baseline) : null;
                return bad && { ...bad, down: r.test.kpis.failure, tpk: r.test.kpis.tpk };
            });
            if (list.length && list.every(Boolean)) own[sub] = mean(list);
        }
        // Official Builds over the same fights: a class with Subclasses by each of them, as the exchange rates read it.
        const builds = (detail?.builds ?? []).filter((b) => b.sub || !detail.builds.some((x) => x.cls === b.cls && x.sub));
        const theirs = builds.map((b) => family.cells.map((c) => b.at[level]?.[c])).filter((list) => list.length && list.every((x) => x && Number.isFinite(x.p10))).map(mean);
        const range = theirs.length ? Object.fromEntries(KEYS.map((k) => { const v = theirs.map((x) => x[k]).sort((a, b) => a - b); return [k, { min: v[0], max: v.at(-1) }]; })) : null;
        if (Object.keys(own).length) out[level] = { own, range };
    }
    return out;
}

/**
 * A class family's report (sim/family.mjs): each Subclass's Band position, the sibling spread against the tolerance
 * Paizo's own subclasses set, Coverage, the five pillars, the features that earned the most credit, and every
 * unmodelled item.
 */
export function renderFamily({ meta, family, band = null, detail = null, spreadOf, coverageShare }) {
    const { subclasses, levels, cells, rows, coverage } = family;
    const at = (level, cell, sub) => rows.find((r) => r.level === level && r.cell === cell && r.subclass === sub);
    const trials = rows[0]?.test.trials ?? 0;
    const mark = (score, b) => (!b || score == null ? "" : score > b.max ? " ▲" : score < b.min ? " ▼" : "");
    const head = (first) => [`| ${first} | ${cells.join(" | ")} |`, `| ${first.split("|").map(() => "---").join(" | ")} | ${cells.map(() => "---").join(" | ")} |`];
    const lines = [
        `# ${meta?.name ?? meta?.id ?? "Class"} — the Simulator`,
        "",
        `${trials} trials per cell. Each Subclass sits in the fourth seat beside the Reference party`,
        "(named at the end of this report); every figure is VORP against the replacement in the same seat. A Moderate cell is a day of three",
        "fights with a rest between them, a Severe cell one fight with the day's budget.",
        ...(band ? ["", `Band: \`sim/data/band.json\` (${band.trials} trials, generated ${band.generated}). ▲ above the Band's max, ▼ below its min, unmarked inside.`] : []),
        "",
        "## Band position",
        "",
    ];
    for (const level of levels) {
        lines.push(`### Level ${level}`, "", ...head("Subclass"));
        for (const sub of subclasses) {
            lines.push(`| ${sub} | ${cells.map((c) => {
                const s = at(level, c, sub)?.vorp.score;
                return s == null ? "—" : `${s.toFixed(1)}${mark(s, band?.cells?.[level]?.[c])}`;
            }).join(" | ")} |`);
        }
        if (band) lines.push(`| *Band* | ${cells.map((c) => {
            const b = band.cells?.[level]?.[c];
            return b ? `*${b.min.toFixed(1)} – ${b.max.toFixed(1)}*` : "—";
        }).join(" | ")} |`);
        lines.push("");
    }

    lines.push("## Sibling spread", "", "The gap between the best and worst Subclass in each cell, against the widest Paizo subclass spread there (the", "sibling tolerance). ⚠ marks a spread wider than the tolerance, naming the two ends.", "");
    lines.push(...head("Level"));
    const flagged = [];
    for (const level of levels) {
        lines.push(`| ${level} | ${cells.map((c) => {
            const cellRows = subclasses.map((s) => at(level, c, s)).filter(Boolean);
            if (cellRows.length < 2) return "—";
            const sp = spreadOf(cellRows);
            const tol = band?.tolerance?.[level]?.[c];
            if (tol != null && sp.spread > tol) {
                flagged.push({ level, cell: c, ...sp, tol });
                return `⚠ ${sp.spread.toFixed(1)} / ${tol.toFixed(1)}`;
            }
            return tol != null ? `${sp.spread.toFixed(1)} / ${tol.toFixed(1)}` : sp.spread.toFixed(1);
        }).join(" | ")} |`);
    }
    lines.push("");
    if (flagged.length) {
        lines.push("Wider than the tolerance:", "");
        for (const f of flagged) lines.push(`- **${f.level} ${f.cell}**: ${f.top} ${f.high.toFixed(1)} to ${f.bottom} ${f.low.toFixed(1)} (spread ${f.spread.toFixed(1)}, tolerance ${f.tol.toFixed(1)})`);
        lines.push("");
    }

    const swung = swings(family, detail);
    if (Object.keys(swung).length) {
        lines.push("## Bad days", "", "How much a Build's days differ, averaged over the fights. None of it is part of the Band position. A *bad day* is one only a day in ten is", "worse than, by its rounds and deepest Hit Point deficit; *the worst tenth* is the mean score of the worst tenth of days.", "");
        for (const [level, { own, range }] of Object.entries(swung)) {
            const row = (name, x) => `| ${name} | ${fmt(x.p10)} | ${fmt(x.worst)} | ${pct(x.down)} | ${pct(x.tpk)} |`;
            lines.push(`### Level ${level}`, "", "| Subclass | A bad day | The worst tenth | Someone down | Party wiped out |", "| --- | ---: | ---: | ---: | ---: |", ...Object.entries(own).map(([sub, x]) => row(sub, x)));
            if (range) lines.push(`| *Official Builds* | *${["p10", "worst"].map((k) => `${fmt(range[k].min)} – ${fmt(range[k].max)}`).join("* | *")}* | *${["down", "tpk"].map((k) => `${pct(range[k].min)} – ${pct(range[k].max)}`).join("* | *")}* |`);
            lines.push("");
        }
    }

    lines.push("## Coverage", "", "The share of each Build its verdict rests on: items modelled whole count 1, partly ½, not at all 0.", "",
        `| Subclass | ${levels.join(" | ")} |`, `| --- | ${levels.map(() => "---").join(" | ")} |`);
    for (const sub of subclasses) lines.push(`| ${sub} | ${levels.map((l) => {
        const share = coverageShare(coverage[sub]?.[l]);
        return share == null ? "—" : `${Math.round(100 * share)}%`;
    }).join(" | ")} |`);
    lines.push("");

    lines.push("## The five pillars", "", "The fourth seat's per-round figures, averaged over the cells run: damage that landed (Effective DPR), the share of",
        "allies' rolls it moved (Contributed), damage it prevented (Mitigated), healing that was needed, and the Shadow-turn",
        "value of the actions it denied.", "");
    for (const level of levels) {
        lines.push(`### Level ${level}`, "", "| Subclass | Eff. DPR | Contributed | Mitigated | Healing | Denial value | Rounds | Someone down |", "| --- | --- | --- | --- | --- | --- | --- | --- |");
        for (const sub of subclasses) {
            const rs = cells.map((c) => at(level, c, sub)).filter(Boolean);
            const mean = (fn) => rs.reduce((s, r) => s + fn(r), 0) / Math.max(1, rs.length);
            const seat = (p) => mean((r) => r.test.seats.seat4?.[p]?.mean ?? 0);
            lines.push(`| ${sub} | ${seat("effectiveDamage").toFixed(1)} | ${seat("contributed").toFixed(1)} | ${seat("mitigated").toFixed(1)} | ${seat("effectiveHealing").toFixed(1)} | ${seat("denialValue").toFixed(1)} | ${mean((r) => r.test.kpis.ttk.mean).toFixed(2)} | ${(100 * mean((r) => r.test.kpis.failure)).toFixed(0)}% |`);
        }
        lines.push("");
    }

    lines.push("## Top features by Counterfactual credit", "", "Credit per round (damage dealt, rolls moved, damage prevented, healing, denial), averaged over the cells run; a free Sustain's actions saved per round after it.", "");
    for (const sub of subclasses) {
        lines.push(`### ${sub}`, "", "| Level | Top features |", "| --- | --- |");
        for (const level of levels) {
            const rs = cells.map((c) => at(level, c, sub)).filter(Boolean);
            const sums = new Map();
            for (const r of rs) for (const [f, v] of Object.entries(r.test.features?.seat4 ?? {})) sums.set(f, (sums.get(f) ?? 0) + v.credit / rs.length);
            const top = [...sums].sort((a, b) => b[1] - a[1]).slice(0, 6).filter(([, v]) => v >= 0.05);
            // A free Sustain (Cackle, Effortless Concentration) is credited in the actions it saved, not in hit points.
            const saved = new Map();
            for (const r of rs) for (const [f, v] of Object.entries(r.test.features?.seat4 ?? {})) if (v.actionsSaved) saved.set(f, (saved.get(f) ?? 0) + v.actionsSaved / rs.length);
            const savedText = [...saved].filter(([, v]) => v >= 0.01).map(([f, v]) => `${f} saves ${v.toFixed(2)} actions`).join(" · ");
            lines.push(`| ${level} | ${top.map(([f, v]) => `${f} ${v.toFixed(1)}`).join(" · ") || "—"}${savedText ? ` · ${savedText}` : ""} |`);
        }
        lines.push("");
    }

    lines.push("## Unmodelled", "", "What each Build carries that the Simulator does not play, from the level it first appears.", "");
    for (const sub of subclasses) {
        const seen = new Map();
        for (const level of levels) {
            for (const u of coverage[sub]?.[level]?.unmodelled ?? []) {
                const key = `${u.item} — ${u.what}`;
                if (!seen.has(key)) seen.set(key, level);
            }
        }
        lines.push(`### ${sub}`, "");
        if (!seen.size) lines.push("Nothing reported.", "");
        else {
            for (const [key, level] of seen) lines.push(`- (${level}) ${key}`);
            lines.push("");
        }
    }
    return lines.join("\n");
}

/**
 * A Swap report (sim/swaps.mjs): per Slot, the alternatives ranked by how much VORP they gain or lose against the
 * Default line, screened at few trials, the best few confirmed at full trials. A large confirmed gain marks a Slot
 * whose default deserves a second look.
 */
export function renderSwaps({ meta, swaps, catalogue = null }) {
    const f = (n) => (Number.isFinite(n) ? `${n > 0 ? "+" : ""}${n.toFixed(1)}` : "—");
    const lines = [
        `# ${meta?.name ?? meta?.id ?? "Class"} — ${swaps.subclass ?? "default"}: Swaps`,
        "",
        "Each row is the Default line with one Slot changed. ΔVORP is the change against the Default line, averaged over",
        `the encounters (${swaps.cells.join(", ")}) at the Slot's first Benchmark level and the next. "Screen" is a quick pass;`,
        "\"Confirmed\" reruns the best few at full trials. Only alternatives the Simulator can play are listed.",
        "",
    ];
    for (const s of swaps.slots) {
        lines.push(`## Slot ${s.slot} (default: ${s.default ?? "the subclass's own, not listed"}; measured at ${s.levels.join(" and ")})`, "", "| Alternative | ΔVORP screen | ΔVORP confirmed |", "| --- | --- | --- |");
        for (const r of s.results.slice(0, 10)) lines.push(`| ${r.name}${r.pick && r.pick !== r.name ? ` (\`${r.pick}\`)` : ""} | ${f(r.screen)} | ${r.confirm == null ? "" : f(r.confirm)} |`);
        const best = s.results.filter((r) => r.confirm != null).sort((a, b) => b.confirm - a.confirm)[0];
        if (best && best.confirm >= 1.5) lines.push("", `⚑ ${best.name} beats the default by ${f(best.confirm)} confirmed: worth a second look at this Slot's default.`);
        lines.push("");
    }
    if (catalogue) lines.push(catalogue);
    return lines.join("\n");
}

/** Whole lines (sim/swaps.mjs, runLines): several Slots changed together, against the Default line, best first. */
export function renderLines({ meta, result }) {
    const f = (n) => (Number.isFinite(n) ? `${n > 0 ? "+" : ""}${n.toFixed(1)}` : "—");
    return [
        `# ${meta?.name ?? meta?.id ?? "Class"} — ${result.subclass ?? "default"}: lines`,
        "",
        `Each row is the Default line with every Slot named changed at once. VORP by level, averaged over ${result.cells.join(", ")}.`,
        "",
        `| Line | ΔVORP | ${result.levels.join(" | ")} |`,
        `| --- | --- | ${result.levels.map(() => "---").join(" | ")} |`,
        `| Default | | ${result.base.map((x) => x.toFixed(1)).join(" | ")} |`,
        ...[...result.lines].sort((a, b) => b.delta - a.delta).map((l) => `| ${Object.entries(l.picks).map(([s, p]) => `${s}: \`${p}\``).join(", ")} | ${f(l.delta)} | ${l.by.map((x) => x.toFixed(1)).join(" | ")} |`),
        "",
    ].join("\n");
}

/** The Catalogue's summary, for a family report: counts by status and Coverage per level. */
export function renderCatalogue({ counts, coverage, levels }) {
    const pct = (n) => (n == null ? "—" : `${Math.round(100 * n)}%`);
    return [
        "## Catalogue",
        "",
        "Every class feat and class feature the class can take, marked modelled (by the spec's code), compiled (from its rule",
        "elements), Inert (nothing to play in these fights), Outside combat (skills, exploration, downtime: left out of the Coverage),",
        "partly modelled, or Unmodelled. Coverage counts what can be used in combat.",
        "",
        `| Modelled | Compiled | Inert | Outside combat | Partly | Unmodelled |`,
        "| --- | --- | --- | --- | --- | --- |",
        `| ${counts.modelled} | ${counts.compiled} | ${counts.inert} | ${counts.outside ?? 0} | ${counts.partial} | ${counts.unmodelled} |`,
        "",
        `| Level | ${levels.join(" | ")} |`,
        `| --- | ${levels.map(() => "---").join(" | ")} |`,
        `| Catalogue coverage | ${levels.map((l) => pct(coverage[l])).join(" | ")} |`,
        "",
    ].join("\n");
}

/** How far each cell's Band moved from an archived one: min, max and median, new minus old. */
export function renderBandMove(old, band, label = "v1") {
    const f = (n) => (Number.isFinite(n) ? `${n > 0 ? "+" : ""}${n.toFixed(1)}` : "—");
    const levels = Object.keys(band.cells).map(Number);
    const cells = Object.keys(band.cells[levels[0]] ?? {});
    const lines = [`## How far the Band moved from ${label}`, "", `Each cell: the change in the Band's min / median / max (new minus ${label}). Band ${label} had ${old.classes?.length ?? "?"} classes; this one has ${band.classes.length}.`, "",
        `| Level | ${cells.join(" | ")} |`, `| --- | ${cells.map(() => "---").join(" | ")} |`];
    for (const l of levels) {
        lines.push(`| ${l} | ${cells.map((c) => {
            const a = old.cells?.[l]?.[c], b = band.cells[l][c];
            return a ? `${f(b.min - a.min)} / ${f(b.median - a.median)} / ${f(b.max - a.max)}` : "—";
        }).join(" | ")} |`);
    }
    lines.push("");
    return lines.join("\n");
}
