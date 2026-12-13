/**
 * Psychic ordering checks (Simulator expansion 3b, #131), from the guides' consensus:
 *   - The oscillating wave is the blaster's mind and the unbound step the weakest in a fight (RPGBOT; Reddit's best-damage
 *     mind thread): against a swarm at 10, the oscillating wave out-damages the unbound step.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("psychic"), subclass, levels: [10], cells: ["swarm-moderate"], trials: 300 }))[0];
    const [wave, step] = [await run("the-oscillating-wave"), await run("the-unbound-step")];
    const [w, s] = [wave.test.seats.seat4.effectiveDamage.mean, step.test.seats.seat4.effectiveDamage.mean];
    check(`psychic: the oscillating wave out-damages the unbound step against a swarm at 10 (${w.toFixed(1)} vs ${s.toFixed(1)})`, w > s, true);
}
