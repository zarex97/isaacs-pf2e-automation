/**
 * Guardian ordering checks (#130). Guides: Tarondor rates weapon-and-shield above a two-hander, and every guide reads
 * the guardian as the tank — https://docs.google.com/document/d/1ehkmP1JVU8UQ-MZVvdc4T-ghmxo9G7KYk0HVIlKX_80,
 * https://rpgbot.net/p2/characters/classes/guardian/.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (picks) => (await runBuild({ seatModule: seat("guardian"), subclass: "default", picks, levels: [10], cells: ["squad-moderate"], trials: 300 }))[0];
    const shield = await run({});
    const twoHander = await run({ 0: "two-hander" });
    check("guardian: with a shield it keeps more damage off the party than with a two-hander at 10 (squad)",
        shield.test.seats.seat4.mitigated.mean > twoHander.test.seats.seat4.mitigated.mean, true);
}
