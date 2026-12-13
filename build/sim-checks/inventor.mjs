/**
 * Inventor ordering checks (#133), from the guides' consensus: the armor innovation is the most durable —
 * https://rpgbot.net/p2/characters/classes/inventor/. (The guides also call the weapon innovation the most effective
 * offensively; against a lone boss the Simulator has the armor inventor dealing as much, because it stays up longer —
 * a disagreement the report flags rather than a check.)
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("inventor"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const weapon = await run("weapon");
    const armor = await run("armor");
    check("inventor: an armor innovation takes less damage than a weapon innovation against a lone boss at 10",
        armor.test.seats.seat4.damageTaken.mean < weapon.test.seats.seat4.damageTaken.mean, true);
}
