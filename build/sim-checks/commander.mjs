/**
 * Commander ordering checks (#134). Every guide reads the commander as a support class that acts through its allies
 * rather than a striker (GazeboMimic's Definitive Commander Build Guide, linked from r/Pathfinder2e; Paizo forums
 * https://paizo.com/threads/rzs7klhj).
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (picks, level) => (await runBuild({ seatModule: seat("commander"), subclass: "default", picks, levels: [level], cells: ["boss-moderate"], trials: 250 }))[0];
    const five = await run({}, 5);
    const s = five.test.seats.seat4;
    check(`commander: its credit on allies' rolls and actions exceeds its own damage against a boss at 5 (${s.contributed.mean.toFixed(1)} vs ${s.effectiveDamage.mean.toFixed(1)})`,
        s.contributed.mean > s.effectiveDamage.mean, true);
}
