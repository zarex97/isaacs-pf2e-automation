/**
 * Swashbuckler ordering checks (#130). Guides: Braggart is the best style and Rascal among the weakest (the attack
 * trait on Dirty Trick) — https://docs.google.com/document/d/1YXNrab4KxW3biT35a36y7mdlKl8tChkqwmPOWzsI-o4,
 * https://docs.google.com/document/d/1LMsx3189jx-M68NNPnMkB_neboI52s9v7ZEzEtqPdBc.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("swashbuckler"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const braggart = await run("braggart");
    const rascal = await run("rascal");
    check("swashbuckler: a braggart is worth more than a rascal against a lone boss at 10", braggart.vorp.score > rascal.vorp.score, true);

    // What each feat brings, and what it needs.
    const { build: make, featsOf } = await import(seat("swashbuckler"));
    const at = (level, style, picks = {}) => make(level, { subclass: style, picks });
    const ids = (b) => new Set(b.actions.map((a) => a.id));
    check("swashbuckler: Dual Finisher wants two weapons, Distracting Toss a thrown one, Flashy Roll its Dodge", [
        ["dual-finisher", {}], ["dual-finisher", { 0: "pair" }], ["distracting-toss", {}], ["distracting-toss", { 0: "thrown" }], ["flashy-roll", { 1: "none" }], ["flashy-roll", { 1: "flashy-dodge" }],
    ].map(([f, picks]) => featsOf("wit", 8, { ...picks, 8: f }).has(f)), [false, true, false, true, false, true]);
    check("swashbuckler: its new bravado actions and finishers are there when picked", [["wit", 1, "disarming-flair", "disarm"], ["wit", 1, "one-for-all"], ["wit", 2, "enjoy-the-show"], ["gymnast", 4, "dastardly-dash"], ["wit", 4, "impaling-finisher"], ["battledancer", 4, "leading-dance"],
        ["wit", 12, "the-bigger-they-are"], ["wit", 14, "flamboyant-leap"]].filter(([s, l, f, id]) => !ids(at(14, s, { [l]: f })).has(id ?? f) || ids(at(14, s)).has(id ?? f)).map(([, , f]) => f), []);

    // After You: last to act, with panache from the start.
    const { Fight } = await import("../../sim/engine/fight.mjs");
    check("swashbuckler: After You goes last", (() => {
        const one = (id, side, extra) => ({ id, spec: { perception: 30, ...extra }, side });
        const list = [one("me", "party", { goesLast: true, perception: 99 }), one("a", "party", {}), one("b", "enemy", {})];
        return Fight.prototype.initiative.call({ combatants: list, rng: { die: () => 10 } }).map((c) => c.id).at(-1);
    })(), "me");
}
