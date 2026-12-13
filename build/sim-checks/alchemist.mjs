/**
 * Alchemist ordering checks (Simulator expansion 3c, #132), from the guides' consensus:
 *   - The bomber is the field that throws: Quick Bomber, the bomber's own splash discoveries and Expanded Splash ([R-BB],
 *     [PZ-AG] in sim/classes/alchemist.mjs). Against a swarm at 10 a bomber out-damages a toxicologist, whose poison vials
 *     carry none of the bomber's splash.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("alchemist"), subclass, levels: [10], cells: ["swarm-moderate"], trials: 300 }))[0];
    const [bomber, tox] = [await run("bomber"), await run("toxicologist")];
    const [b, t] = [bomber.test.seats.seat4.effectiveDamage.mean, tox.test.seats.seat4.effectiveDamage.mean];
    check(`alchemist: a bomber out-damages a toxicologist against a swarm at 10 (${b.toFixed(1)} vs ${t.toFixed(1)})`, b > t, true);
}
