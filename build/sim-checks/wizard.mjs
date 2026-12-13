/**
 * Wizard ordering checks (Simulator expansion 2, #129), from the guides' consensus:
 *   - Battle Magic is the blaster's school (RPGBOT green, Tarondor 4, Reddit 2025–26) and Protean Form the weakest
 *     (unanimous): against a swarm at 10, the battle mage out-damages the protean-form wizard.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("wizard"), subclass, levels: [10], cells: ["swarm-moderate"], trials: 300 }))[0];
    const [battle, protean] = [await run("battle-magic"), await run("protean-form")];
    const [b, p] = [battle.test.seats.seat4.effectiveDamage.mean, protean.test.seats.seat4.effectiveDamage.mean];
    check(`wizard: a battle mage out-damages a protean-form wizard against a swarm at 10 (${b.toFixed(1)} vs ${p.toFixed(1)})`, b > p, true);
}
