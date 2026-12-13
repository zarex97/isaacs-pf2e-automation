/**
 * Barbarian ordering checks (ADR 0012), from the guides' consensus: the giant instinct's rage damage (6/10/18, the
 * highest) out-damages fury's (3/7/13) against a lone boss (Gortle rates giant 4, fury 2).
 */
export default async function ({ check, runBuild, seat }) {
    const dpr = async (subclass) => (await runBuild({ seatModule: seat("barbarian"), subclass, levels: [5], cells: ["boss-moderate"], trials: 250 }))[0].test.seats.seat4.effectiveDamage.mean;
    const [giant, fury] = [await dpr("giant"), await dpr("fury")];
    check(`barbarian: a giant out-damages a fury barbarian against a boss at 5 (${giant.toFixed(1)} vs ${fury.toFixed(1)})`, giant > fury, true);
}
