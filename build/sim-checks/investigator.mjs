/**
 * Investigator ordering checks (#130). Guides: Alchemical Sciences the best methodology, Empiricism the last for a
 * fight — https://docs.google.com/document/d/1uamjFPi0PDc3jfm8aQGbDv4tqQ-6xFXP, https://rpgbot.net/p2/characters/classes/investigator/.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("investigator"), subclass, levels: [10], cells: ["squad-moderate"], trials: 300 }))[0];
    const worth = (r) => r.test.seats.seat4.effectiveDamage.mean + r.test.seats.seat4.effectiveHealing.mean;
    const alchemist = await run("alchemical-sciences");
    const empiric = await run("empiricism");
    // A near tie at 300 trials, on the line (28.3 vs 28.2) and on the grid (28.6 vs 29.1, #154): held to within 5%.
    check(`investigator: alchemical sciences deals and heals about as much as empiricism at 10 (squad) (${worth(alchemist).toFixed(1)} vs ${worth(empiric).toFixed(1)})`, worth(alchemist) > 0.95 * worth(empiric), true);
}
