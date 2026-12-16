// Ranger ordering checks (ADR 0012), from the guides' consensus: Hunted Shot is the archer's 1st-level feat (RPGBOT,
// Tarondor) — two shots at the prey for one action beat a 1st-level feat that adds nothing to the turn.
export default async function ({ check, runBuild, seat }) {
    const run = async (picks) => (await runBuild({ seatModule: seat("ranger"), subclass: "flurry", picks, levels: [5], cells: ["boss-moderate"], trials: 300 }))[0];
    const huntedShot = await run(undefined);
    const without = await run({ 1: "monster-hunter" });
    check("ranger: a flurry archer with Hunted Shot out-damages one without it at 5",
        huntedShot.test.seats.seat4.effectiveDamage.mean > without.test.seats.seat4.effectiveDamage.mean, true);

    // What a weapon asks for: the arbalest is reloaded and fires no flurry of shots; the haft needs its stance.
    const { build } = await import(seat("ranger"));
    const ids = (picks) => build(12, { subclass: "flurry", picks }).actions.map((a) => a.id);
    check("ranger: a crossbow is reloaded and has no Hunted Shot; a longbow the reverse", [
        ids({ 0: "crossbow" }).includes("reload"), ids({ 0: "crossbow" }).includes("hunted-shot"), ids({}).includes("reload"), ids({}).includes("hunted-shot")], [true, false, false, true]);
    check("ranger: a halberd's haft comes with its stance", [ids({ 0: "polearm" }).includes("haft"), ids({ 0: "polearm", 4: "haft-striker-stance" }).includes("haft")], [false, true]);
}
