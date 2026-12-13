/**
 * Witch ordering checks (Simulator expansion 3b, #131), from the guides' consensus:
 *   - The Resentment is the strongest patron and the Wilding Steward among the weakest (Reddit's best-patron thread,
 *     Mattrellen 4★ against 2★): against a boss at 10, the Resentment's witch places higher than the Wilding Steward's.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("witch"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const [resentment, wilding] = [await run("the-resentment"), await run("wilding-steward")];
    const [r, w] = [resentment.vorp.score, wilding.vorp.score];
    check(`witch: the Resentment's witch out-scores the Wilding Steward's against a boss at 10 (VORP ${r.toFixed(1)} vs ${w.toFixed(1)})`, r > w, true);
}
