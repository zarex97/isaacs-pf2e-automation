/**
 * The four numbers every Simulator figure is reported with. A mean alone hides the streaks that kill a party:
 * a class that crit-fishes can average well and still drop someone in one fight in ten.
 */
export function summarize(values) {
    const n = values.length;
    if (n === 0) return { n: 0, mean: 0, median: 0, p10: 0, p90: 0, sd: 0 };
    const sorted = Float64Array.from(values).sort();
    const mean = sorted.reduce((sum, v) => sum + v, 0) / n;
    const variance = sorted.reduce((sum, v) => sum + (v - mean) ** 2, 0) / n;
    return {
        n,
        mean,
        median: quantile(sorted, 0.5),
        p10: quantile(sorted, 0.1),
        p90: quantile(sorted, 0.9),
        sd: Math.sqrt(variance),
    };
}

/** Linear interpolation between the two nearest ranks, on an already sorted array. */
export function quantile(sorted, q) {
    if (sorted.length === 0) return 0;
    const at = (sorted.length - 1) * q;
    const low = Math.floor(at);
    const high = Math.ceil(at);
    return sorted[low] + (sorted[high] - sorted[low]) * (at - low);
}

/** A share, 0 to 1, of trials where `predicate` held. */
export function rate(values, predicate = Boolean) {
    if (values.length === 0) return 0;
    return values.filter(predicate).length / values.length;
}
