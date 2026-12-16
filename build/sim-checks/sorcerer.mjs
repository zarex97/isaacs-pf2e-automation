/**
 * Sorcerer ordering checks (Simulator expansion 3b, #131), from the guides' consensus:
 *   - The elemental bloodline is a top blaster and the aberrant one the weakest bloodline (Gortle's remaster guide: 4★
 *     against 2★; the Paizo "Blasting Remastered" thread names elemental among the best): against a swarm at 10, a fire
 *     elemental sorcerer out-damages an aberrant one.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("sorcerer"), subclass, levels: [10], cells: ["swarm-moderate"], trials: 300 }))[0];
    const [elemental, aberrant] = [await run("elemental"), await run("aberrant")];
    const [e, a] = [elemental.test.seats.seat4.effectiveDamage.mean, aberrant.test.seats.seat4.effectiveDamage.mean];
    check(`sorcerer: an elemental sorcerer out-damages an aberrant one against a swarm at 10 (${e.toFixed(1)} vs ${a.toFixed(1)})`, e > a, true);

    // What a feat brings, and what it needs.
    const { build } = await import(seat("sorcerer"));
    const at = (level, subclass, picks = {}) => build(level, { subclass, picks });
    const ids = (b) => b.actions.map((a) => a.id);
    const shapes = (b) => new Set(b.actions.map((a) => a.shape).filter(Boolean));
    check("sorcerer: Primal Evolution's slot casts one summon, and only a primal bloodline has it", ["elemental", "fey", "undead", "imperial"].map((s) => ids(at(9, s)).includes("primal-evolution-5")), [true, true, false, false]);
    check("sorcerer: Greater Physical Evolution is a battle form once a day from a slot, for the arcane and primal bloodlines", ["elemental", "imperial", "undead"].map((s) => {
        const a = at(12, s, { 12: "greater-physical-evolution" }).actions.find((x) => x.id === "greater-physical-evolution");
        return a ? [a.resource.slot, a.frequency.max] : null;
    }), [[6, 1], [6, 1], null]);
    check("sorcerer: Energy Fusion spends a second slot of another energy; Interweave Dispel one to dispel", [shapes(at(10, "elemental", { 10: "energy-fusion" })).has("energy-fusion"), shapes(at(14, "imperial", { 14: "interweave-dispel" })).has("interweave-dispel"),
        shapes(at(14, "imperial")).has("interweave-dispel")], [true, true, false]);
    check("sorcerer: a feat whose prerequisite is missing is not held", [at(14, "undead", { 14: "blood-ascendancy" }), at(14, "undead", { 1: "blood-rising", 14: "blood-ascendancy" }), at(18, "undead", { 18: "greater-crossblooded-evolution" })]
        .map((b, i) => b.notes.feats.includes(["blood-ascendancy", "blood-ascendancy", "greater-crossblooded-evolution"][i])), [false, true, false]);
    check("sorcerer: Bloodline Mutation resists its creatures' energy, and is for the bloodlines that have one", [at(20, "undead", { 20: "bloodline-mutation" }).iwr?.resistances, at(20, "imperial", { 20: "bloodline-mutation" }).iwr], [{ void: 20 }, undefined]);

    // Shared pieces this class brought or corrected.
    const { summonLevel } = await import("../../sim/classes/summons.mjs");
    check("summons: the creature's level is the summon trait's table, not twice the rank less one", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(summonLevel), [-1, 1, 2, 3, 5, 7, 9, 11, 13, 15]);
    const { averageOf, halfOf } = await import("../../sim/rules/dice.mjs");
    check("dice: half of a formula is dice that average half of it", ["7d4+3", "1d12", "6d6", "5"].map((f) => Math.abs(averageOf(halfOf(f)) - averageOf(f) / 2) <= 0.5), [true, true, true, true]);
}
