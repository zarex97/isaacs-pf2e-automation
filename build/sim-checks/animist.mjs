/**
 * Animist ordering checks (Simulator expansion 3c, #132), from the guides' consensus:
 *   - Channeler's Stance is the blaster's first feat ([PZ-AA], [R-LIT] in sim/classes/animist.mjs): a liturgist with it
 *     out-damages the same liturgist without it (its 2nd-level Slot left empty) against a lone boss at 15. (At 5 the
 *     stance's action and its +3 a creature come out even in the benchmark's three-round fights.)
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (picks) => (await runBuild({ seatModule: seat("animist"), subclass: "liturgist", picks, levels: [15], cells: ["boss-moderate"], trials: 300 }))[0];
    const [stance, none] = [await run({}), await run({ 2: "none" })];
    const [s, n] = [stance.test.seats.seat4.effectiveDamage.mean, none.test.seats.seat4.effectiveDamage.mean];
    check(`animist: Channeler's Stance out-damages a liturgist without it against a lone boss at 15 (${s.toFixed(1)} vs ${n.toFixed(1)})`, s > n, true);
}
