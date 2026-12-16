/**
 * Exemplar ordering checks (#134). The forums treat the weapon ikon as the exemplar's damage source and Gleaming Blade
 * as the damage pick (https://paizo.com/threads/rzs5tlqg, https://paizo.com/threads/rzs79uwq, Bell of Lost Souls'
 * guide): the spark kept in the weapon ikon is where the damage comes from.
 */
export default async function ({ check, runBuild, seat }) {
    const row = (await runBuild({ seatModule: seat("exemplar"), subclass: "gleaming-blade", levels: [5], cells: ["boss-moderate"], trials: 250 }))[0];
    const features = row.test.features?.seat4 ?? {};
    const top = Object.entries(features).sort((a, b) => b[1].credit - a[1].credit)[0]?.[0];
    check(`exemplar: a Gleaming Blade exemplar's most credited feature against a boss at 5 is its weapon ikon (${top})`, top, "Gleaming Blade");
    const melee = row.test.seats.seat4.effectiveDamage.mean;
    const bow = (await runBuild({ seatModule: seat("exemplar"), subclass: "unfailing-bow", levels: [5], cells: ["boss-moderate"], trials: 250 }))[0].test.seats.seat4.effectiveDamage.mean;
    check(`exemplar: Gleaming Blade out-damages Unfailing Bow against a boss at 5 (${melee.toFixed(1)} vs ${bow.toFixed(1)})`, melee > bow, true);

    // Each ikon feat's transcendence comes with it, on a Build that can hold it, and only there.
    const { build } = await import(seat("exemplar"));
    const has = (subclass, picks, id, level = 20) => build(level, { subclass, picks }).actions.some((a) => a.id === id);
    const FEATS = [
        ["noble-branch", { 4: "follow-the-threads-of-fate" }, "unravel-the-future"], ["noble-branch", { 6: "riddle-the-sphinx" }, "tangle-in-riddle"],
        ["unfailing-bow", { 6: "binding-serpents-celestial-arrow" }, "coiling-serpents"], ["unfailing-bow", { 14: "infinite-blades-celestial-arrow" }, "heaven-rains-an-ending"],
        ["shadow-sheath", { 10: "mated-birds-in-paired-flight" }, "rejoin-in-flight"], ["noble-branch", { 12: "warped-by-rage" }, "spasm-of-the-berserker"],
        ["noble-branch", { 14: "destined-victory" }, "only-you-and-i"], ["noble-branch", { 16: "gift-of-the-immortal-herb" }, "shed-the-mortal-skin"],
        ["noble-branch", { 16: "mark-of-the-sage" }, "a-challenge-for-heroes"], ["noble-branch", { 16: "shroud-of-ghosts" }, "skirt-the-underworld"],
        ["noble-branch", { 7: "restless-as-the-tide", 8: "raise-island" }, "raise-island"], ["noble-branch", { 7: "plunderer-of-the-hives-riches", 8: "as-a-thousand-soldiers" }, "as-a-thousand-soldiers"],
        ["hands-of-the-wildling", { 0: "mirrored-aegis", 6: "shield-of-stone" }, "brandish-the-gorgons-gaze"],
    ];
    check("exemplar: each ikon feat brings its transcendence, and a Build without the feat has none", FEATS.filter(([s, picks, id]) => !has(s, picks, id) || has(s, {}, id)).map(([, , id]) => id), []);
    check("exemplar: a longspear throws no pair of birds and looses no serpents", [has("noble-branch", { 10: "mated-birds-in-paired-flight" }, "rejoin-in-flight"), has("noble-branch", { 6: "binding-serpents-celestial-arrow" }, "coiling-serpents")], [false, false]);
    check("exemplar: each worn ikon has its own transcendence", ["victors-wreath", "mirrored-aegis", "bands-of-imprisonment", "thousand-league-sandals"].map((w, i) => has("noble-branch", { 0: w }, ["one-moment-till-glory", "raise-the-walls", "break-free", "marathon-dash"][i])), [true, true, true, true]);
    check("exemplar: the Mirrored Aegis blocks only where a hand is free for it", [["hands-of-the-wildling"], ["noble-branch"]].map(([s]) => build(5, { subclass: s, picks: { 0: "mirrored-aegis" } }).reactions.includes("shield-block")), [true, false]);
}
