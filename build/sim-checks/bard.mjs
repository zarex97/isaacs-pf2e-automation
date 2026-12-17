/**
 * Bard ordering checks (Simulator expansion 2, #129), from the guides' consensus:
 *   - Maestro is the strongest muse in a fight, for Lingering Composition (Tarondor 4★, the Role Players Guild, Reddit
 *     2025–26); zoophonia is the weakest (Tarondor 2★). Measured as Counterfactual credit to allies' rolls.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("bard"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const [maestro, zoophonia] = [await run("maestro"), await run("zoophonia")];
    const [m, z] = [maestro.test.seats.seat4.contributed.mean, zoophonia.test.seats.seat4.contributed.mean];
    check(`bard: a maestro's anthems contribute more than a zoophonia bard's against a boss at 10 (${m.toFixed(1)} vs ${z.toFixed(1)})`, m > z, true);

    const { build: make } = await import(seat("bard"));
    const spec = (level, subclass, picks) => make(level, { subclass, picks });
    const feats = (...a) => spec(...a).notes.feats;
    check("bard: a muse's feats are the muse's", [feats(2, "enigma", { 2: "song-of-strength" }).includes("song-of-strength"), feats(2, "warrior", { 2: "song-of-strength" }).includes("song-of-strength"), feats(16, "enigma", { 2: "none", 16: "resounding-finale" }).includes("resounding-finale"), feats(16, "enigma", { 16: "resounding-finale" }).includes("resounding-finale")], [false, true, false, true]);
    check("bard: Educate Allies needs Well-Versed", [feats(6, "enigma", { 6: "educate-allies" }), feats(6, "enigma", { 1: "well-versed", 6: "educate-allies" })].map((f) => f.includes("educate-allies")), [false, true]);
    check("bard: only Triumphant Inspiration brings the warrior to the front", [spec(14, "warrior", {}).formation, spec(14, "warrior", { 14: "triumphant-inspiration" }).formation], ["back", "front"]);
    // The free anthem of Triumphant Inspiration: on a melee critical hit, and not while another composition runs.
    const { extraPlugin } = await import("../../sim/classes/bard/extras.mjs");
    const sung = (degree, action, running) => { let n = 0; extraPlugin({ sings: () => running, anthem: () => { n++; } }, { has: (f) => f === "triumphant-inspiration", level: 14, rank: 7, performance: 25, rapier: null }).on.strike({ fight: {}, owner: 1, actor: 1, action, degree }); return n; };
    const rapier = { kind: "strike", traits: [] };
    check("bard: Triumphant Inspiration sings on a melee critical hit alone", [sung(3, rapier, false), sung(2, rapier, false), sung(3, { ...rapier, range: 60 }, false), sung(3, rapier, true)], [1, 0, 0, 0]);
    const { speedOf } = await import("../../sim/engine/actions.mjs");
    check("bard: Triple Time's ten feet", [speedOf({ spec: { speed: 25 }, effects: [] }), speedOf({ spec: { speed: 25 }, effects: [{ speedBonus: 10 }] })], [25, 35]);
}
