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

    const { build: make } = await import(seat("animist"));
    const STONE = "steward-of-stone-and-fire";
    const acts = (level, app, picks = {}) => make(level, { subclass: "medium", picks: { 1: `${app}+${STONE}`, ...picks } }).actions;
    const VESSELS = { "speaker-in-sibilance": "crown-of-prophets", "lurker-in-devouring-dark": "devouring-dark-form", "echo-of-lost-moments": "store-time", "stalker-in-darkened-boughs": "darkened-forest-form", "impostor-in-hidden-places": "discomfiting-whispers",
        "monarch-of-the-fey-courts": "nymphs-grace", "reveler-in-lost-glee": "tricksters-mirrors", "shepherd-of-errant-winds": "gift-of-the-anemos", "vanguard-of-roaring-waters": "river-carving-mountains" };
    check("animist: every apparition's vessel spell is one action and a Focus Point", Object.entries(VESSELS).map(([app, id]) => { const a = acts(7, app).find((x) => x.id === id); return [id, a?.cost, a?.resource?.focus, !!a?.sustain]; }), Object.values(VESSELS).map((id) => [id, 1, 1, true]));
    check("animist: the wandering feats ask for an apparition with the lore", [["roaring-heart", 6, "vanguard-of-roaring-waters", "reveler-in-lost-glee", "roaring-heart"], ["forests-heart", 16, "stalker-in-darkened-boughs", "reveler-in-lost-glee", "forests-heart-stance"]]
        .map(([feat, l, yes, no, id]) => [yes, no].map((app) => make(l, { subclass: "medium", picks: { 1: `${app}+lurker-in-devouring-dark`, 7: "echo-of-lost-moments", 15: "crafter-in-the-vault", [l]: feat } }).actions.some((a) => a.id === id))), [[true, false], [true, false]]);
    const quick = acts(10, "reveler-in-lost-glee", { 10: "apparitions-quickening" }).filter((a) => a.disperses);
    check("animist: Apparition's Quickening shortens cantrips and spells two ranks under the highest", [quick.length > 0, quick.every((a) => a.cost >= 1 && (a.cantrip || a.rank <= 3))], [true, true]);
    check("animist: Monstrosity Form comes with the sea's or the forest's lore", [make(16, { subclass: "medium", picks: { 16: "monstrous-inclinations" } }), make(16, { subclass: "medium", picks: { 16: "none" } })].map((s) => s.actions.some((a) => a.feature === "monstrosity-form")), [true, false]);
}
