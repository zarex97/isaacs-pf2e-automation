/**
 * Fighter ordering checks (ADR 0012), from the guides' consensus: a two-handed greatsword line out-damages an archer
 * against a lone boss (RPGBOT and Tarondor both put the two-hander first for damage).
 */
export default async function ({ check, runBuild, seat }) {
    const dpr = async (picks) => (await runBuild({ seatModule: seat("fighter"), picks, levels: [10], cells: ["boss-moderate"], trials: 250 }))[0].test.seats.seat4.effectiveDamage.mean;
    const [greatsword, bow] = [await dpr({}), await dpr({ 5: "bow" })];
    check(`fighter: a greatsword out-damages a longbow against a boss at 10 (${greatsword.toFixed(1)} vs ${bow.toFixed(1)})`, greatsword > bow, true);
}
