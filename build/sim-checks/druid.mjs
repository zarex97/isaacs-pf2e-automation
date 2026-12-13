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
}
