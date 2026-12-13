/**
 * Bard ordering checks (Simulator expansion 2, #129), from the guides' consensus:
 *   - Maestro is the strongest muse in a fight, for Lingering Composition (Tarondor 4★, the Role Players Guild, Reddit
 *     2025–26); zoophonia is the weakest (Tarondor 2★). Measured as Counterfactual credit to allies' rolls.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("bard"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const [maestro, zoophonia] = [await run("maestro"), await run("zoophonia")];
    const [m, z] = [maestro.test.seats.seat4.contributed.mean, zoophonia.test.seats.seat4.contributed.mean];
    check(`bard: a maestro's anthems contribute more than a zoophonia bard's against a boss at 10 (${m.toFixed(1)} vs ${z.toFixed(1)})`, m > z, true);
}
