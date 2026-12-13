/**
 * Gunslinger ordering checks (#130). Guides: the sniper is the striker way, the vanguard clunky —
 * https://docs.google.com/document/d/1ZdDEQ0jWwYWzThevvjri8_P_Rtno5D2s4mRT2ktXYXU.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("gunslinger"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const sniper = await run("sniper");
    const vanguard = await run("vanguard");
    check("gunslinger: a sniper out-damages a vanguard against a lone boss at 10",
        sniper.test.seats.seat4.effectiveDamage.mean > vanguard.test.seats.seat4.effectiveDamage.mean, true);
}
