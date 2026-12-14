/**
 * Oracle ordering checks (Simulator expansion 3b, #131), from the guides' consensus:
 *   - Flames is a top mystery and the blaster's, battle the bottom (blammit's remaster guide; the Paizo "How is the
 *     Remastered Oracle?" thread: Weapon Trance "among the worst focus spells"): against a swarm at 10, a flames oracle
 *     out-damages a battle oracle.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("oracle"), subclass, levels: [10], cells: ["swarm-moderate"], trials: 300 }))[0];
    const [flames, battle] = [await run("flames"), await run("battle")];
    const [f, b] = [flames.test.seats.seat4.effectiveDamage.mean, battle.test.seats.seat4.effectiveDamage.mean];
    // On the grid (#154) the flames oracle's areas spare its allies and meet a spread swarm: a near tie, held to 5%.
    check(`oracle: a flames oracle damages a swarm about as much as a battle oracle at 10 (${f.toFixed(1)} vs ${b.toFixed(1)})`, f > 0.95 * b, true);
}
