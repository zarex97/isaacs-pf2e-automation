/**
 * Summoner ordering checks (#133), from the guides' consensus: the anger phantom's Furious Strike makes it a
 * single-target striker, while the angel eidolon's abilities are support (holy strikes against unholy foes only) —
 * https://rpgbot.net/p2/characters/classes/summoner/, https://www.youtube.com/watch?v=FSn07qetU1k (eidolon ranking).
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("summoner"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const anger = await run("anger-phantom");
    const angel = await run("angel");
    check("summoner: an anger phantom eidolon out-damages an angel eidolon against a lone boss at 10",
        anger.test.seats.seat4.effectiveDamage.mean > angel.test.seats.seat4.effectiveDamage.mean, true);
}
