/**
 * Cleric ordering checks (ADR 0012), from the guides' consensus: the warpriest trades spellcasting for weapon
 * damage (Tarondor, RPGBOT's warpriest build), so it out-damages the cloistered healer, and the cloistered healer
 * heals more.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("cleric"), subclass, levels: [5], cells: ["squad-moderate"], trials: 200 }))[0].test.seats.seat4;
    const [war, clo] = [await run("warpriest"), await run("cloistered")];
    check(`cleric: a warpriest out-damages a cloistered cleric at 5 (${war.effectiveDamage.mean.toFixed(1)} vs ${clo.effectiveDamage.mean.toFixed(1)})`, war.effectiveDamage.mean > clo.effectiveDamage.mean, true);
    check(`cleric: a cloistered cleric heals more than a warpriest at 5 (${clo.effectiveHealing.mean.toFixed(1)} vs ${war.effectiveHealing.mean.toFixed(1)})`, clo.effectiveHealing.mean > war.effectiveHealing.mean, true);
}
