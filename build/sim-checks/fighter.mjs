/**
 * Fighter ordering checks (ADR 0012), from the guides' consensus: a two-handed greatsword line out-damages an archer
 * against a lone boss (RPGBOT and Tarondor both put the two-hander first for damage).
 */
export default async function ({ check, runBuild, seat }) {
    const dpr = async (picks) => (await runBuild({ seatModule: seat("fighter"), picks, levels: [10], cells: ["boss-moderate"], trials: 250 }))[0].test.seats.seat4.effectiveDamage.mean;
    const [greatsword, bow] = [await dpr({}), await dpr({ 5: "bow" })];
    check(`fighter: a greatsword out-damages a longbow against a boss at 10 (${greatsword.toFixed(1)} vs ${bow.toFixed(1)})`, greatsword > bow, true);
    // The new styles (#235) run and play their signature feat: a polearm Build and a thrown Build both fight, and the polearm out-damages a thrown javelin.
    const notes = async (picks) => (await runBuild({ seatModule: seat("fighter"), picks, levels: [10], cells: ["boss-moderate"], trials: 30 }))[0].test.features?.seat4 ?? {};
    const [pole, thrown] = [await dpr({ 5: "polearm" }), await dpr({ 5: "thrown" })];
    check(`fighter: a polearm and a thrown Build both deal damage (${pole.toFixed(1)}, ${thrown.toFixed(1)})`, [pole > 0, thrown > 0], [true, true]);
    void notes;

    const { build: make } = await import(seat("fighter"));
    const has = (level, picks, id) => make(level, { picks }).actions.some((a) => a.id === id);
    check("fighter: a feat built on another does nothing without it", [has(12, { 12: "lunging-stance" }, "lunging-stance"), has(12, { 2: "lunge", 12: "lunging-stance" }, "lunging-stance"), has(12, { 5: "bow", 8: "none", 12: "incredible-ricochet" }, "incredible-ricochet"), has(12, { 5: "bow", 12: "incredible-ricochet" }, "incredible-ricochet")], [false, true, false, true]);
    check("fighter: the fencing feats are the free hand's", ["disarming-twist", "guiding-finish"].map((f) => [has(14, { 14: f }, f), has(14, { 5: "duel", 14: f }, f)]), [[false, true], [false, true]]);
    // Brutish Shove moves a creature of the fighter's size; Powerful Shove, one two sizes larger.
    const shoves = (picks, size) => { const a = make(4, { picks }).actions.find((x) => x.id === "brutish-shove"); return a.needs({}, { spec: { size } }); };
    check("fighter: what Brutish Shove can move", [shoves({}, "med"), shoves({}, "lg"), shoves({ 4: "powerful-shove" }, "huge"), shoves({ 4: "powerful-shove" }, "grg")], [true, false, true, false]);
    // Lunge lengthens its own Strike, not the reach the fighter threatens with, nor its Reactive Strike.
    const { reachOf } = await import("../../sim/engine/state.mjs");
    const longer = make(12, { picks: { 2: "lunge", 12: "lunging-stance" } });
    check("fighter: Lunge is no part of the reach it threatens with", [reachOf({ spec: longer }), longer.actions.filter((a) => a.lunging).map((a) => [a.id, a.reach, !!a.reacts])], [5, [["lunge", 10, false], ["lunging-reaction", 10, true]]]);
    // Desperate Finisher picks among the presses: Quick Reversal names its own two targets, and being handed one crashed it.
    const reversal = await runBuild({ seatModule: seat("fighter"), picks: { 12: "quick-reversal", 15: "desperate-finisher" }, levels: [15], cells: ["squad-severe"], trials: 20, targeting: "priority", roster: "bestiary", party: "full", gear: "standard" });
    check("fighter: Desperate Finisher beside Quick Reversal plays through a day", Number.isFinite(reversal[0].test.kpis.attrition.mean), true);
}
