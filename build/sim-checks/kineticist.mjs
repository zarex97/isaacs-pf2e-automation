// Kineticist ordering checks (ADR 0012), from the guides' consensus: fire is the damage gate (RPGBOT, Sanityfaerie's
// element analysis, HunterIV4), earth the defensive one — so a fire kineticist out-damages an earth one in a squad.
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("kineticist"), subclass, levels: [10], cells: ["squad-moderate"], trials: 300 }))[0];
    const fire = await run("fire");
    const earth = await run("earth");
    check("kineticist: a fire gate out-damages an earth gate against a squad at 10",
        fire.test.seats.seat4.effectiveDamage.mean > earth.test.seats.seat4.effectiveDamage.mean, true);

    // Each impulse is there for the gate that holds its elements, and only for it.
    const { build: make } = await import(seat("kineticist"));
    const ids = (level, gate, picks = {}) => new Set(make(level, { subclass: gate, picks }).actions.map((a) => a.id));
    const WANT = [["wood", 1, "fresh-produce"], ["earth", 12, "rattle-the-earth"], ["wood", 18, "turn-the-wheel-of-seasons"], ["water", 18, "usurp-the-lunar-reins"], ["air", 4, "air-shroud"], ["metal", 4, "magnetic-field"], ["air", 6, "clear-as-air"],
        ["fire", 6, "crawling-fire"], ["metal", 8, "conductive-sphere"], ["fire", 6, "fearsome-familiar"], ["fire", 4, "command-elemental"]];
    check("kineticist: each new impulse is its own gate's", WANT.filter(([gate, level, id]) => !ids(18, gate, { [level]: id }).has(id)).map(([, , id]) => id), []);
    check("kineticist: a composite needs both its elements", [["ambush-bladderwort", 4, "water", "wood"], ["living-bonfire", 4, "wood", "fire"], ["rain-of-rust", 4, "metal", "water"], ["desert-wind", 6, "air", "earth"], ["tree-of-duality", 6, "air", "wood"], ["liberating-dive", 14, "metal", "air"]]
        .map(([id, level, a, b]) => [ids(18, a, { [level]: id }).has(id), ids(18, a, { 0: `dual-${b}`, [level]: id }).has(id)]), Array(6).fill([false, true]));
    check("kineticist: Elemental Transformation is for a single gate, once a day, with the gate closed", (() => {
        const a = make(10, { subclass: "earth", picks: { 10: "elemental-transformation" } }).actions.find((x) => x.id === "elemental-transformation");
        const open = (aura) => a.candidates({ combatants: [], enemies: [] }, { memory: { kineticist: { aura } }, effects: [], side: "party" }).length;
        return [a.cost, a.frequency.max, open(true), ids(10, "earth", { 0: "dual-fire", 10: "elemental-transformation" }).has("elemental-transformation")];
    })(), [1, 1, 0, false]);
    // Fearsome Familiar's summon is weighed beside the impulses, and setting it down to weigh it asks for no Priority: either slip crashed.
    const familiar = await runBuild({ seatModule: seat("kineticist"), subclass: "water", picks: { 12: "fearsome-familiar" }, levels: [15], cells: ["squad-severe"], trials: 20, targeting: "priority", roster: "bestiary", party: "full" });
    check("kineticist: Fearsome Familiar plays through a day", Number.isFinite(familiar[0].test.kpis.attrition.mean), true);
}
