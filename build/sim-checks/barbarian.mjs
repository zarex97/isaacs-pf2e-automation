/**
 * Barbarian ordering checks (ADR 0012), from the guides' consensus: the giant instinct's rage damage (6/10/18, the
 * highest) out-damages fury's (3/7/13) against a lone boss (Gortle rates giant 4, fury 2).
 */
export default async function ({ check, runBuild, seat }) {
    const dpr = async (subclass) => (await runBuild({ seatModule: seat("barbarian"), subclass, levels: [5], cells: ["boss-moderate"], trials: 250 }))[0].test.seats.seat4.effectiveDamage.mean;
    const [giant, fury] = [await dpr("giant"), await dpr("fury")];
    check(`barbarian: a giant out-damages a fury barbarian against a boss at 5 (${giant.toFixed(1)} vs ${fury.toFixed(1)})`, giant > fury, true);

    const { build: make } = await import(seat("barbarian"));
    const acts = (level, subclass, picks) => make(level, { subclass, picks }).actions;
    const first = (level, subclass, picks) => acts(level, subclass, picks)[0].id;
    check("barbarian: the weapon is the one its feats ask for", [first(10, "decay", {}), first(10, "decay", { 10: "resounding-blow" }), first(10, "decay", { 1: "raging-thrower" })], ["greatsword", "maul", "trident"]);
    check("barbarian: Raging Thrower puts the rage on the throw, and only its melee Strikes intimidate", (() => {
        const list = acts(6, "fury", { 1: "raging-thrower" });
        const [near, far] = ["trident", "trident-thrown"].map((id) => list.find((a) => a.id === id).damage);
        return [near, far, list.filter((a) => a.feature === "intimidating-strike").map((a) => a.id)];
    })(), ["2d8+4", "2d8+7", ["intimidating-strike:trident"]]);
    check("barbarian: a feat built on another does nothing without it", [acts(16, "dragon", { 16: "dragon-transformation" }), acts(16, "dragon", { 12: "dragons-rage-wings", 16: "dragon-transformation" })].map((l) => l.some((a) => a.id === "dragon-jaws")), [false, true]);
    check("barbarian: Rip and Tear and Brutal Crush are the animal's", [acts(8, "animal", { 4: "rip-and-tear" }), acts(8, "fury", { 4: "rip-and-tear" })].map((l) => l.some((a) => a.feature === "rip-and-tear")), [true, false]);
    // Come and Get Me marks whoever hits the barbarian: its code once stood where another creature's Strike never reached it.
    const { default: setup } = await import("../../sim/setup.mjs");
    const { simulateTrials } = await import("../../sim/run.mjs");
    const s = await setup({ seatModule: seat("barbarian"), picks: { 10: "come-and-get-me", 14: "vengeful-strike" }, level: 14, cellId: "squad-moderate", party: "no-healer", roster: "bestiary" });
    // The stance is taken as the fight opens, so that every blow asks the question.
    let answered = 0;
    simulateTrials({ ...s, trials: 40, seed: 7, plugins: [{ id: "spy", on: {
        turnStart: ({ fight, actor }) => { if (actor.spec.name === "Barbarian" && fight.round === 1) actor.spec.actions.find((x) => x.id === "come-and-get-me").run(fight, actor, { targets: [actor] }); },
        strike: ({ action }) => { if (action.id === "vengeful-strike") answered++; },
    } }] });
    check("barbarian: Vengeful Strike answers a blow", answered > 0, true);
}
