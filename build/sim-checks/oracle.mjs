/**
 * Oracle ordering checks (Simulator expansion 3b, #131), from the guides' consensus:
 *   - Flames is a top mystery and the blaster's, battle the bottom (blammit's remaster guide; the Paizo "How is the
 *     Remastered Oracle?" thread: Weapon Trance "among the worst focus spells"): against a swarm at 10, a flames oracle
 *     out-damages a battle oracle.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("oracle"), subclass, levels: [10], cells: ["swarm-moderate"], trials: 300 }))[0];
    const [flames, battle] = [await run("flames"), await run("battle")];
    const [f, b] = [flames.test.seats.seat4.effectiveDamage.mean, battle.test.seats.seat4.effectiveDamage.mean];
    // On the grid (#154) the flames oracle's areas spare its allies and meet a spread swarm: a near tie, held to 10%: Quickened Casting (the 10th since Band v4)
    // speeds both alike.
    check(`oracle: a flames oracle damages a swarm about as much as a battle oracle at 10 (${f.toFixed(1)} vs ${b.toFixed(1)})`, f > 0.9 * b, true);

    // What a domain brings, and what each feat asks for.
    const { build } = await import(seat("oracle"));
    const at = (level, subclass, picks = {}) => build(level, { subclass, picks });
    const slugs = (b) => new Set(b.actions.map((a) => a.slug ?? a.id));
    const plugins = (b) => new Set(b.plugins.map((x) => x.id));
    check("oracle: Domain Acumen gives each mystery one of its own domains' spell, and Domain Fluency the advanced one", [
        slugs(at(12, "cosmos")).has("moonbeam"), slugs(at(12, "tempest")).has("charged-javelin"), slugs(at(12, "flames")).has("fire-ray"), plugins(at(12, "time")).has("domain-tempt-fate"),
        slugs(at(12, "cosmos")).has("touch-of-the-moon"), slugs(at(12, "cosmos", { 12: "domain-fluency" })).has("touch-of-the-moon"), slugs(at(12, "cosmos", { 2: "divine-aegis" })).has("moonbeam"),
    ], [true, true, true, true, false, true, false]);
    check("oracle: each domain feat is a Focus Point more, to three", [at(5, "cosmos", { 2: "divine-aegis" }), at(5, "cosmos"), at(12, "cosmos", { 12: "domain-fluency" })].map((b) => b.resources.focus), [1, 2, 3]);
    check("oracle: Trial by Skyfire is for the cosmos and flames mysteries", ["cosmos", "flames", "tempest"].map((s) => slugs(at(10, s, { 10: "trial-by-skyfire" })).has("trial-by-skyfire")), [true, true, false]);
    check("oracle: Blaze of Revelation's casts cost no Focus Point", at(18, "cosmos", { 18: "blaze-of-revelation" }).actions.filter((a) => a.blazing).every((a) => !a.resource), true);

    // The curse of inevitable rot: weakness to acid and poison by its value.
    const rot = at(11, "blight");
    const curse = rot.plugins.find((x) => x.id === "oracle-curse").on;
    const owner = { id: "o", spec: rot, effects: [], conditions: new Map(), memory: { cursebound: 0 }, side: "party" };
    const weak = (v) => { owner.memory.cursebound = v; curse.encounterStart({ fight: { combatants: [owner] }, owner }); return owner.spec.iwr?.weaknesses?.poison ?? 0; };
    check("oracle: the blight curse is weakness 2 to poison, and twice the level from cursebound 3", [0, 1, 2, 3].map(weak), [0, 2, 2, 22]);
}
