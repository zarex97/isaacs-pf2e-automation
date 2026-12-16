/**
 * Gunslinger ordering checks (#130). Guides: the sniper is the striker way, the vanguard clunky —
 * https://docs.google.com/document/d/1ZdDEQ0jWwYWzThevvjri8_P_Rtno5D2s4mRT2ktXYXU.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("gunslinger"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const sniper = await run("sniper");
    const vanguard = await run("vanguard");
    check("gunslinger: a sniper out-damages a vanguard against a lone boss at 10",
        sniper.test.seats.seat4.effectiveDamage.mean > vanguard.test.seats.seat4.effectiveDamage.mean, true);

    // Each weapon Slot option brings the actions its feats give.
    const { build } = await import(seat("gunslinger"));
    const ids = (subclass, picks) => build(14, { subclass, picks }).actions.map((a) => a.id);
    check("gunslinger: the weapon Slot's options play their feats", [
        ids("vanguard", { 0: "scatter", 6: "scatter-blast" }).includes("scatter-blast"),
        ids("pistolero", { 0: "two-guns", 10: "twin-shot-knockdown" }).includes("twin-shot-knockdown"),
        ids("drifter", { 0: "blade", 8: "bullet-split" }).includes("bullet-split"),
        ids("drifter", { 8: "bullet-split" }).includes("bullet-split"),
    ], [true, true, true, false]);
}
