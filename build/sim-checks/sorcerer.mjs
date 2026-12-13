/**
 * Sorcerer ordering checks (Simulator expansion 3b, #131), from the guides' consensus:
 *   - The elemental bloodline is a top blaster and the aberrant one the weakest bloodline (Gortle's remaster guide: 4★
 *     against 2★; the Paizo "Blasting Remastered" thread names elemental among the best): against a swarm at 10, a fire
 *     elemental sorcerer out-damages an aberrant one.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("sorcerer"), subclass, levels: [10], cells: ["swarm-moderate"], trials: 300 }))[0];
    const [elemental, aberrant] = [await run("elemental"), await run("aberrant")];
    const [e, a] = [elemental.test.seats.seat4.effectiveDamage.mean, aberrant.test.seats.seat4.effectiveDamage.mean];
    check(`sorcerer: an elemental sorcerer out-damages an aberrant one against a swarm at 10 (${e.toFixed(1)} vs ${a.toFixed(1)})`, e > a, true);
}
