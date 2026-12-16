// Rogue ordering checks (ADR 0012), from the guides' consensus: the thief is the default, strongest racket for a
// striker (RPGBOT; TheGamer), ahead of the mastermind, whose off-guard waits on a Recall Knowledge.
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("rogue"), subclass, levels: [5], cells: ["boss-moderate"], trials: 300 }))[0];
    const thief = await run("thief");
    const mastermind = await run("mastermind");
    check("rogue: a thief out-damages a mastermind against a lone boss at 5",
        thief.test.seats.seat4.effectiveDamage.mean > mastermind.test.seats.seat4.effectiveDamage.mean, true);

    // The weapon Slot gives a racket only what its key attribute can use.
    const { build } = await import(seat("rogue"));
    const arms = (subclass, weapon, picks = {}) => build(12, { subclass, picks: { 0: weapon, ...picks } });
    check("rogue: a thief throws starknives or shoots, a ruffian takes the polearm, and neither the other's", [
        arms("thief", "starknives").actions.some((a) => a.thrown), arms("ruffian", "starknives").actions.some((a) => a.thrown),
        arms("thief", "shortbow").notes.weapon, arms("ruffian", "polearm").notes.weapon, arms("thief", "polearm").notes.weapon], [true, false, "shortbow", "longspear", "rapier"]);
    check("rogue: the haft Strikes only with its stance's feat", [
        arms("ruffian", "polearm", { 4: "haft-striker-stance" }).actions.some((a) => a.haft), arms("ruffian", "polearm").actions.some((a) => a.haft)], [true, false]);
}
