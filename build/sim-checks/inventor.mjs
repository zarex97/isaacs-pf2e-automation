/**
 * Inventor ordering checks (#133), from the guides' consensus: the armor innovation is the most durable —
 * https://rpgbot.net/p2/characters/classes/inventor/. (The guides also call the weapon innovation the most effective
 * offensively; against a lone boss the Simulator has the armor inventor dealing as much, because it stays up longer —
 * a disagreement the report flags rather than a check.)
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("inventor"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const weapon = await run("weapon");
    const armor = await run("armor");
    check("inventor: an armor innovation takes less damage than a weapon innovation against a lone boss at 10",
        armor.test.seats.seat4.damageTaken.mean < weapon.test.seats.seat4.damageTaken.mean, true);

    // The modifications write on the weapon: its die, its traits, the types it chooses among, its reach.
    const { weaponWith, baseFor } = await import("../../sim/classes/inventor/mods.mjs");
    const spear = weaponWith(baseFor("maul", ["complex-simplicity"]), ["complex-simplicity", "extensible-weapon", "deadly-strike"], 15);
    check("inventor: Complex Simplicity asks for a simple weapon and steps its die; Extensible Weapon adds 10 feet to a reach weapon", [spear.id, spear.die, spear.reach, spear.traits.includes("deadly-d8")], ["longspear", "d10", 20, true]);
    const { build } = await import(seat("inventor"));
    const acts = (subclass, level, picks) => build(level, { subclass, picks }).actions.map((a) => a.id);
    check("inventor: feats bring their actions only to the innovation that can use them", [
        acts("armor", 8, { 2: "oil-fire" }).includes("oil-fire"), acts("weapon", 8, { 2: "oil-fire" }).includes("oil-fire"),
        acts("weapon", 8, { 1: "prototype-companion" }).includes("command-construct"), acts("weapon", 8, { 2: "reverse-engineer" }).includes("command-construct"),
    ], [true, false, true, false]);
}
