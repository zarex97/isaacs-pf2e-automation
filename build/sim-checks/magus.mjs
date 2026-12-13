/**
 * Magus ordering checks (#133), from the guides' consensus: Arcane Cascade's damage is for melee Strikes, so a melee
 * study out-damages the ranged starlit span when foes close in — https://rpgbot.net/p2/characters/classes/magus/.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("magus"), subclass, levels: [10], cells: ["squad-moderate"], trials: 300 }))[0];
    const iron = await run("inexorable-iron");
    const starlit = await run("starlit-span");
    check("magus: an inexorable iron magus out-damages a starlit span magus against a squad at 10",
        iron.test.seats.seat4.effectiveDamage.mean > starlit.test.seats.seat4.effectiveDamage.mean, true);
}
