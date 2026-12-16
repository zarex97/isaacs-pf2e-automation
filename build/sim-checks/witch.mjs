/**
 * Witch ordering checks (Simulator expansion 3b, #131), from the guides' consensus:
 *   - The Resentment is the strongest patron and the Wilding Steward among the weakest (Reddit's best-patron thread,
 *     Mattrellen 4★ against 2★): against a boss at 10, the Resentment's witch places higher than the Wilding Steward's.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("witch"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const [resentment, wilding] = [await run("the-resentment"), await run("wilding-steward")];
    const [r, w] = [resentment.vorp.score, wilding.vorp.score];
    check(`witch: the Resentment's witch out-scores the Wilding Steward's against a boss at 10 (VORP ${r.toFixed(1)} vs ${w.toFixed(1)})`, r > w, true);

    // Each lesson's hex is there for a witch who took the lesson, at its tier's level.
    const { build: make } = await import(seat("witch"));
    const act = (level, picks, id) => make(level, { picks }).actions.find((a) => a.id === id);
    const HEXES = [[6, "lesson-of-decay", "mycological-malady"], [6, "lesson-of-the-shark", "blood-in-the-water"], [6, "lesson-of-vows", "censure-falsehoods"], [10, "lesson-of-bargains", "over-the-coals"], [10, "lesson-of-death", "curse-of-death"]];
    check("witch: the lessons' hexes cost a Focus Point and the turn's hex", HEXES.map(([l, lesson, id]) => { const a = act(l, { [l]: lesson }, id); return [a?.cost, a?.resource?.focus, a?.hex]; }), HEXES.map(() => [2, 1, true]));
    check("witch: no lesson, no hex", HEXES.filter(([l, , id]) => act(l, { [l]: "none" }, id)).map(([, , id]) => id), []);
    check("witch: Over the Coals takes two creatures from 9th rank", [act(16, { 10: "lesson-of-bargains" }, "over-the-coals").area.maxTargets ?? 1, act(17, { 10: "lesson-of-bargains" }, "over-the-coals").area.maxTargets], [1, 2]);
    check("witch: Blood in the Water is 4d6 at 5th rank", act(10, { 6: "lesson-of-the-shark" }, "blood-in-the-water").damage[0].formula, "4d6");
}
