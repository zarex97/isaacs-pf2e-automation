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
