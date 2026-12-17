/**
 * Commander ordering checks (#134). Every guide reads the commander as a support class that acts through its allies
 * rather than a striker (GazeboMimic's Definitive Commander Build Guide, linked from r/Pathfinder2e; Paizo forums
 * https://paizo.com/threads/rzs7klhj).
 */
export default async function ({ check, runBuild, seat }) {
    // A commander works through its allies. Not "more than its own damage": two Strikes of its own are often worth what
    // Strike Hard!'s one ally Strike is for the same two actions, now that the policy weighs whole turns (#209).
    // Measured without the companion the Default line has had since Band v4: the cat's Strikes count as the commander's own.
    const ALONE = { 4: "banner-twirl", 6: "reactive-strike", 8: "rallying-banner", 10: "drilled-reflexes" };
    const run = async (id, picks) => (await runBuild({ seatModule: seat(id), subclass: "default", picks, levels: [10], cells: ["boss-moderate"], trials: 250 }))[0].test.seats.seat4;
    const [own, striker] = [await run("commander", ALONE), await run("fighter")];
    const share = (s) => s.contributed.mean / (s.contributed.mean + s.effectiveDamage.mean);
    check(`commander: much more of what it does is through its allies than a fighter's, against a boss at 10 (${(100 * share(own)).toFixed(0)}% vs ${(100 * share(striker)).toFixed(0)}%)`,
        share(own) > 2 * share(striker), true);
}
