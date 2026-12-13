/**
 * A cell's results as Markdown: the KPIs with their spread, then each seat's pillars per round.
 */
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
        `| Party HP lost per fight | ${pct(k.attrition.mean)} | ${pct(k.attrition.median)} | ${pct(k.attrition.p10)} | ${pct(k.attrition.sd)} |`,
        `| Days with someone down | ${pct(k.failure)} | | | |`,
        `| Days ending in a TPK | ${pct(k.tpk)} | | | |`,
        "",
    ];
    if (vorp) {
        lines.push(`VORP **${fmt(vorp.score)}** (tempo ${pct(vorp.tempo)}, HP kept ${pct(vorp.attrition)}, safety ${pct(vorp.safety)}).`, "");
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
        `The Simulator, ${trials} trials per cell: a Moderate cell is a day of three fights with 10-minute rests, a Severe`,
        "cell one fight with the day's spell budget. The fourth seat beside the Reference party (fighter, champion,",
        "cleric), against the replacement in the same seat.",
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
        "replacement's), party hit points kept, and days with nobody down.",
        ...(band ? ["", `Band position against Paizo's classes (\`sim/data/band.json\`, ${band.trials} trials, generated ${band.generated}); a cell reads inside when the score sits between the Band's min and max.`] : []),
        "",
        "## The fourth seat, per round",
        "",
        "| Level | Cell | VORP | Eff. DPR | Raw DPR | Contributed | Mitigated | Healing | Denied | Rounds | HP lost | Someone down |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ];
    for (const r of rows) {
        const s = r.test.seats.seat4;
        const k = r.test.kpis;
        lines.push(`| ${r.level} | ${r.cell} | ${fmt(r.vorp.score)} | ${fmt(s.effectiveDamage.mean)} | ${fmt(s.rawDamage.mean)} | ${fmt(s.contributed.mean)} | ${fmt(s.mitigated.mean)} | ${fmt(s.effectiveHealing.mean)} | ${fmt(s.actionsDenied.mean, 2)} | ${fmt(k.ttk.mean, 2)} | ${pct(k.attrition.mean)} | ${pct(k.failure)} |`);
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
    const lines = [
        "# The Band",
        "",
        `Paizo's classes in the fourth seat beside the Reference party, ${band.trials} trials per cell (seed ${band.seed}),`,
        `generated ${band.generated} by \`npm run sim:band\`. Each figure is VORP against the replacement; a class is on par`,
        "when its VORP sits between the Band's min and max.",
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
        lines.push(`| ${id} | ${cells.join(" | ")} |`, `| --- | ${cells.map(() => "---").join(" | ")} |`);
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
