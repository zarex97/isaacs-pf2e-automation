/**
 * Magus ordering checks (#133), from the guides' consensus: Arcane Cascade's damage is for melee Strikes, so a melee
 * study out-damages the ranged starlit span when foes close in — https://rpgbot.net/p2/characters/classes/magus/.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("magus"), subclass, levels: [10], cells: ["squad-moderate"], trials: 300 }))[0];
    const iron = await run("inexorable-iron");
    const starlit = await run("starlit-span");
    check("magus: an inexorable iron magus out-damages a starlit span magus against a squad at 10",
        iron.test.seats.seat4.effectiveDamage.mean > starlit.test.seats.seat4.effectiveDamage.mean, true);

    // A firearm fires once and is then reloaded; an improvised weapon breaks with Turbulent Tide and another is picked up.
    const { build } = await import(seat("magus"));
    const acts = (subclass, picks = {}) => build(12, { subclass, picks }).actions.map((a) => a.id);
    check("magus: only what must be reloaded or replaced has the action for it", [acts("volatile-spark").includes("reload"), acts("starlit-span").includes("reload"), acts("resurgent-maelstrom").includes("improvise"), acts("inexorable-iron").includes("improvise")], [true, false, true, false]);
    const has = (subclass, picks, id) => acts(subclass, picks).some((a) => a.startsWith(id));
    check("magus: a Spellstrike variant comes only to the study whose weapon can make it", [
        has("volatile-spark", { 10: "meteoric-spellstrike" }, "meteoric"), has("inexorable-iron", { 10: "meteoric-spellstrike" }, "meteoric"),
        has("twisting-tree", { 10: "lunging-spellstrike" }, "lunging"), has("volatile-spark", { 8: "spell-swipe" }, "spell-swipe"),
    ], [true, false, true, false]);
}
