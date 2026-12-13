// Rogue ordering checks (ADR 0012), from the guides' consensus: the thief is the default, strongest racket for a
// striker (RPGBOT; TheGamer), ahead of the mastermind, whose off-guard waits on a Recall Knowledge.
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("rogue"), subclass, levels: [5], cells: ["boss-moderate"], trials: 300 }))[0];
    const thief = await run("thief");
    const mastermind = await run("mastermind");
    check("rogue: a thief out-damages a mastermind against a lone boss at 5",
        thief.test.seats.seat4.effectiveDamage.mean > mastermind.test.seats.seat4.effectiveDamage.mean, true);
}
