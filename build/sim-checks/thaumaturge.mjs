/**
 * Thaumaturge ordering checks (#133), from the guides' consensus: the bell is the weakest first implement, the weapon
 * one of the combat implements (its intensify a large accuracy gain) — https://the-whiteroom.github.io/thaumaturge-optimisation-guide,
 * https://rpgbot.net/p2/characters/classes/remastered-thaumaturge/thaumaturge-implements/.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("thaumaturge"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const weapon = await run("weapon");
    const bell = await run("bell");
    check("thaumaturge: a weapon-implement thaumaturge scores above a bell one against a lone boss at 10",
        weapon.vorp.score > bell.vorp.score, true);
}
