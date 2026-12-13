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

/** A Build's whole report: VORP per level and cell, then the fourth seat's pillars in each. */
export function renderBuild({ meta, subclass, rows }) {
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
        ...levels.map((l) => `| ${l} | ${cells.map((c) => fmt(at(l, c)?.vorp.score)).join(" | ")} |`),
        "",
        "VORP is the mean of three improvements over the replacement, in points out of 100: rounds saved (share of the",
        "replacement's), party hit points kept, and days with nobody down.",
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
