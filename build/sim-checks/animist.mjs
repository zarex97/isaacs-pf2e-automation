/**
 * Animist ordering checks (Simulator expansion 3c, #132), from the guides' consensus:
 *   - Channeler's Stance is the blaster's first feat ([PZ-AA], [R-LIT] in sim/classes/animist.mjs). In the benchmark's
 *     three-round fights its action and its +rank a creature come out even (800 trials, 10th to 20th), so the check only
 *     guards that it does not cost the liturgist its damage.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (picks) => (await runBuild({ seatModule: seat("animist"), subclass: "liturgist", picks, levels: [15], cells: ["boss-moderate"], trials: 300 }))[0];
    const [stance, none] = [await run({}), await run({ 2: "none" })];
    const [s, n] = [stance.test.seats.seat4.effectiveDamage.mean, none.test.seats.seat4.effectiveDamage.mean];
    check(`animist: Channeler's Stance costs a liturgist no more than a tenth of its damage against a lone boss at 15 (${s.toFixed(1)} vs ${n.toFixed(1)})`, s >= 0.9 * n, true);
    // #162: Cardinal Guardians is a 14th-level feat; the Default lines take it then, not at 12th.
    const { build } = await import(seat("animist"));
    check("animist: the Default line takes Cardinal Guardians at 14th, not 12th", [build(13).notes.feats.includes("cardinal-guardians"), build(14).notes.feats.includes("cardinal-guardians")].join(), "false,true");
    // A medium that attunes the Witness to Ancient Battles first is a martial build; the others cast.
    const melee = build(10, { subclass: "medium", picks: { 1: "witness-to-ancient-battles+custodian-of-groves-and-gardens" } });
    check("animist: a medium on the Witness Strikes with a club and plays Embodiment of Battle", [melee.actions.some((a) => a.id === "greatclub"), melee.actions.some((a) => a.feature === "embodiment-of-battle")].join(), "true,true");
    check("animist: the liturgist carries no weapon", build(10).actions.some((a) => a.id === "greatclub"), false);
    // A liturgist reaches another apparition's vessel spell only by Circle of Spirits, for one action more.
    const circle = build(10).actions.filter((a) => a.vessel && a.id.endsWith("-circle"));
    check("animist: a liturgist's other vessel spells cost the Circle of Spirits action more", circle.every((a) => a.cost === 2) && circle.length > 0, true);
    check("animist: a seer's bonus against spirits is its own", build(10, { subclass: "seer" }).plugins.length, build(10, { subclass: "shaman" }).plugins.length);
}
