/**
 * Swashbuckler ordering checks (#130). Guides: Braggart is the best style and Rascal among the weakest (the attack
 * trait on Dirty Trick) — https://docs.google.com/document/d/1YXNrab4KxW3biT35a36y7mdlKl8tChkqwmPOWzsI-o4,
 * https://docs.google.com/document/d/1LMsx3189jx-M68NNPnMkB_neboI52s9v7ZEzEtqPdBc.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("swashbuckler"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const braggart = await run("braggart");
    const rascal = await run("rascal");
    check("swashbuckler: a braggart is worth more than a rascal against a lone boss at 10", braggart.vorp.score > rascal.vorp.score, true);
}
