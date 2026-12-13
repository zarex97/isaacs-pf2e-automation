// Monk ordering checks (ADR 0012), from the guides' consensus: Stunning Blows is the majority 2nd-level pick (RPGBOT,
// Tarondor, r/Pathfinder2e); the dissent is that incapacitation blunts it against a boss, so it is measured where
// the guides agree it earns its slot — a squad of lower-level foes.
export default async function ({ check, runBuild, seat }) {
    const run = async (picks) => (await runBuild({ seatModule: seat("monk"), subclass: "tiger", picks, levels: [10], cells: ["squad-moderate"], trials: 300 }))[0];
    const stunning = await run(undefined);
    const without = await run({ 2: "none" });
    check("monk: Stunning Blows denies a squad more actions than a monk without it at 10",
        stunning.test.seats.seat4.actionsDenied.mean > without.test.seats.seat4.actionsDenied.mean, true);
}
