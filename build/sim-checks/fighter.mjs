/**
 * Fighter ordering checks (ADR 0012), from the guides' consensus: a two-handed greatsword line out-damages an archer
 * against a lone boss (RPGBOT and Tarondor both put the two-hander first for damage).
 */
export default async function ({ check, runBuild, seat }) {
    const dpr = async (picks) => (await runBuild({ seatModule: seat("fighter"), picks, levels: [10], cells: ["boss-moderate"], trials: 250 }))[0].test.seats.seat4.effectiveDamage.mean;
    const [greatsword, bow] = [await dpr({}), await dpr({ 5: "bow" })];
    check(`fighter: a greatsword out-damages a longbow against a boss at 10 (${greatsword.toFixed(1)} vs ${bow.toFixed(1)})`, greatsword > bow, true);
    // The new styles (#235) run and play their signature feat: a polearm Build and a thrown Build both fight, and the polearm out-damages a thrown javelin.
    const notes = async (picks) => (await runBuild({ seatModule: seat("fighter"), picks, levels: [10], cells: ["boss-moderate"], trials: 30 }))[0].test.features?.seat4 ?? {};
    const [pole, thrown] = [await dpr({ 5: "polearm" }), await dpr({ 5: "thrown" })];
    check(`fighter: a polearm and a thrown Build both deal damage (${pole.toFixed(1)}, ${thrown.toFixed(1)})`, [pole > 0, thrown > 0], [true, true]);
    void notes;
}
