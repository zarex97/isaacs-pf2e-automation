/**
 * Necromancer ordering checks (Simulator expansion 3c, #132), from the guides' consensus:
 *   - Blood is the fascination that sustains its necromancer ([KD1], [KD2] in sim/classes/necromancer.mjs): a blood
 *     puppeteer heals more than a bone puppeteer at 5, its thralls' falls giving Hit Points back.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass, picks = {}) => (await runBuild({ seatModule: seat("necromancer"), subclass, picks, levels: [5], cells: ["boss-moderate"], trials: 300 }))[0];
    const [blood, bone] = [await run("puppeteer"), await run("puppeteer", { 1: "bone" })];
    const [h1, h2] = [blood.test.seats.seat4.effectiveHealing.mean, bone.test.seats.seat4.effectiveHealing.mean];
    check(`necromancer: a blood puppeteer heals more than a bone puppeteer at 5 (${h1.toFixed(2)} vs ${h2.toFixed(2)})`, h1 > h2, true);
}
