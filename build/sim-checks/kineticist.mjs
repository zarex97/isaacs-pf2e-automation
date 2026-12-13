// Kineticist ordering checks (ADR 0012), from the guides' consensus: fire is the damage gate (RPGBOT, Sanityfaerie's
// element analysis, HunterIV4), earth the defensive one — so a fire kineticist out-damages an earth one in a squad.
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("kineticist"), subclass, levels: [10], cells: ["squad-moderate"], trials: 300 }))[0];
    const fire = await run("fire");
    const earth = await run("earth");
    check("kineticist: a fire gate out-damages an earth gate against a squad at 10",
        fire.test.seats.seat4.effectiveDamage.mean > earth.test.seats.seat4.effectiveDamage.mean, true);
}
