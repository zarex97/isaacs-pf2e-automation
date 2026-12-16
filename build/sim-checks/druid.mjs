/**
 * Druid ordering checks (Simulator expansion 2, #129), from the guides' consensus:
 *   - The untamed druid is the order for single-target damage, a switch-hitter into battle forms (Gortle ★★★★; Reddit
 *     2025–26), while a storm druid casts: against a lone boss at 15, the untamed druid out-damages the storm druid.
 *   - A leaf druid can be the party's healer (Gortle; Cornucopia's produce between fights): at 5, it heals more than a
 *     storm druid.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass, level, cell) => (await runBuild({ seatModule: seat("druid"), subclass, levels: [level], cells: [cell], trials: 300 }))[0];
    const [untamed, storm15] = [await run("untamed", 15, "boss-moderate"), await run("storm", 15, "boss-moderate")];
    const [u, s] = [untamed.test.seats.seat4.effectiveDamage.mean, storm15.test.seats.seat4.effectiveDamage.mean];
    check(`druid: an untamed druid out-damages a storm druid against a lone boss at 15 (${u.toFixed(1)} vs ${s.toFixed(1)})`, u > s, true);
    const [leaf, storm5] = [await run("leaf", 5, "boss-moderate"), await run("storm", 5, "boss-moderate")];
    const [l, h] = [leaf.test.seats.seat4.effectiveHealing.mean, storm5.test.seats.seat4.effectiveHealing.mean];
    check(`druid: a leaf druid heals more than a storm druid at 5 (${l.toFixed(1)} vs ${h.toFixed(1)})`, l > h, true);

    // What each feat brings, and what it needs.
    const { build: make } = await import(seat("druid"));
    const at = (level, order, picks = {}) => make(level, { subclass: order, picks });
    const shapes = (b) => new Set(b.actions.map((a) => a.shape).filter(Boolean));
    check("druid: Snowdrift, Garland and Sow Spell shape the spells that fit them", [["storm", 4, "snowdrift-spell"], ["leaf", 12, "garland-spell"], ["storm", 14, "sow-spell"]]
        .map(([o, l, f]) => [shapes(at(14, o, { [l]: f })).has(f), shapes(at(14, o, { [l]: "none" })).has(f)]), [[true, false], [true, false], [true, false]]);
    check("druid: snow falls on no fire spell", at(14, "storm", { 4: "snowdrift-spell" }).actions.filter((a) => a.shape === "snowdrift-spell" && (a.traits ?? []).includes("fire")).length, 0);
    check("druid: a feat whose prerequisite is missing is not held", [["primal-howl", 10, "storm", {}], ["primal-summons", 12, "storm", {}], ["primal-summons", 12, "storm", { 2: "call-of-the-wild" }], ["reactive-transformation", 14, "untamed", { 12: "none" }], ["reactive-transformation", 14, "untamed", { 10: "plant-shape" }]]
        .map(([f, l, o, picks]) => at(14, o, { ...picks, [l]: f }).notes.feats.includes(f)), [false, false, true, false, true]);
    check("druid: Primal Howl is the companion's, once a fight", at(10, "animal", { 10: "primal-howl" }).companions[0].actions.filter((a) => a.id === "primal-howl").map((a) => [a.damage[0].formula, a.frequency.max]), [["5d6", 1]]);
    const { saveSetup } = await import("../../sim/engine/actions.mjs");
    const bonus = (tradition) => saveSetup({}, { spec: {}, level: 14 }, { save: "will", spell: true, dc: 30, tradition }, { spec: at(14, "storm", { 14: "timeless-nature" }), effects: [], conditions: new Map(), level: 14 }).rollExtra.map((m) => m.value);
    check("druid: Timeless Nature is +2 to saves against primal magic, and not against arcane", [bonus("primal"), bonus("arcane")], [[2], []]);
}
