/**
 * Guardian ordering checks (#130). Guides: Tarondor rates weapon-and-shield above a two-hander, and every guide reads
 * the guardian as the tank — https://docs.google.com/document/d/1ehkmP1JVU8UQ-MZVvdc4T-ghmxo9G7KYk0HVIlKX_80,
 * https://rpgbot.net/p2/characters/classes/guardian/.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (picks) => (await runBuild({ seatModule: seat("guardian"), subclass: "default", picks, levels: [10], cells: ["squad-moderate"], trials: 300 }))[0];
    const shield = await run({});
    const twoHander = await run({ 0: "two-hander" });
    check("guardian: with a shield it keeps more damage off the party than with a two-hander at 10 (squad)",
        shield.test.seats.seat4.mitigated.mean > twoHander.test.seats.seat4.mitigated.mean, true);

    // What each feat brings, and what it needs.
    const { build, featsOf } = await import(seat("guardian"));
    const ids = (level, picks) => build(level, { picks }).actions.map((a) => a.id);
    check("guardian: Lock Down and Not So Fast! are Hampering Stance's", [{ 6: "lock-down", 4: "not-so-fast" }, { 2: "hampering-stance", 6: "lock-down", 4: "not-so-fast" }]
        .map((picks) => ["lock-down", "not-so-fast"].filter((x) => featsOf(6, picks).has(x)).length), [0, 2]);
    check("guardian: the shield's feats are not a two-hander's", ["reactive-shield", "shield-warfare", "shield-your-eyes", "shielded-attrition", "repositioning-block", "blanket-defense"]
        .filter((s) => featsOf(20, Object.assign({ 0: "two-hander" }, Object.fromEntries([1, 2, 4, 8, 14].map((l) => [l, s])))).has(s)), []);
    const push = (picks) => build(12, { picks }).actions.find((a) => a.id === "shove")?.effects;
    check("guardian: Right Where You Want Them shoves 10 and 15 feet", [push({ 1: "punishing-shove" }), push({ 1: "punishing-shove", 12: "right-where-you-want-them" })].map((e) => [e.success[0].feet, e.criticalSuccess[0].feet]), [[5, 10], [10, 15]]);
    check("guardian: Belly Flop, Scattering Charge and Blanket Defense are its actions", ["belly-flop", "scattering-charge", "blanket-defense"].map((x, i) => ids(14, { [[10, 12, 14][i]]: x }).includes(x)), [true, true, true]);

    // A critical hit on its wearer is only a hit on a DC 14 flat check (Perfect Protection).
    const foe = { side: "enemy" }, me = { side: "party" };
    const spare = (flat) => {
        const rolled = { die: 19 };
        build(18, { picks: { 18: "perfect-protection" } }).plugins.find((x) => x.id === "guardian-extras").on
            .rollRolled({ fight: { rng: { die: () => flat } }, owner: me, actor: foe, target: me, kind: "strike", rolled, degreeAt: (die) => (die >= 17 ? 3 : die >= 7 ? 2 : 1) });
        return rolled.die;
    };
    check("guardian: Perfect Protection lowers a critical hit to a hit on a flat 14, and not on a 13", [spare(14), spare(13)], [16, 19]);
}
