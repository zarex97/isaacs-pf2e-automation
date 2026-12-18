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

    const { build: make } = await import(seat("necromancer"));
    const held = (level, slot, id, subclass = "reaper") => make(level, { subclass, picks: { [slot]: id } });
    const GRAVE = [[8, "sanguine-transference"], [10, "blossoming-gore"], [16, "temporary-possession"], [18, "dread-mosquito-storm"], [18, "reanimate-foe"]];
    check("necromancer: each later grave spell is there with its feat, for a Focus Point", GRAVE.map(([l, id]) => held(l, l, id).actions.find((a) => a.id === id)?.resource?.focus ?? 0), GRAVE.map(() => 1));
    check("necromancer: and not without it", GRAVE.filter(([l, id]) => held(l, l, "none").actions.some((a) => a.id === id)).map(([, id]) => id), []);
    // Infuse Void costs an action more and carries the spell's rank; Vampiric Spell shapes only what deals damage.
    const infused = held(10, 8, "infuse-void").actions.filter((a) => a.infused);
    check("necromancer: Infuse Void shapes the grave spells that deal damage", infused.map((a) => [a.id, a.cost, a.infused]), [["necrotic-bomb-infused", 3, 5], ["bone-spear-infused", 3, 5], ["bony-barrage-infused", 3, 5]]);
    const drinks = held(10, 4, "vampiric-spell").actions.filter((a) => a.drinks);
    check("necromancer: Vampiric Spell leaves fear and slow alone", [drinks.length > 0, drinks.some((a) => /^(fear|slow)/.test(a.slug ?? a.id))], [true, false]);
    check("necromancer: a possessed creature needs a thrall and a neighbour's reach: incapacitation, one action", (() => { const a = held(16, 16, "temporary-possession").actions.find((x) => x.id === "temporary-possession"); return [a.cost, a.traits.includes("incapacitation")]; })(), [1, true]);
}
