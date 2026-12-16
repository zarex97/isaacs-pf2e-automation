/**
 * Summoner ordering checks (#133), from the guides' consensus: the anger phantom's Furious Strike makes it a
 * single-target striker, while the angel eidolon's abilities are support (holy strikes against unholy foes only) —
 * https://rpgbot.net/p2/characters/classes/summoner/, https://www.youtube.com/watch?v=FSn07qetU1k (eidolon ranking).
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("summoner"), subclass, levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const anger = await run("anger-phantom");
    const angel = await run("angel");
    check("summoner: an anger phantom eidolon out-damages an angel eidolon against a lone boss at 10",
        anger.test.seats.seat4.effectiveDamage.mean > angel.test.seats.seat4.effectiveDamage.mean, true);

    // What each evolution gives the eidolon, and what it asks for.
    const { build } = await import(seat("summoner"));
    const at = (level, subclass, picks = {}) => build(level, { subclass, picks });
    const eidolon = (b) => b.companions[0];
    const acts = (b) => eidolon(b).actions.map((a) => a.id);
    check("summoner: Advanced Weaponry's grapple trait brings Trip and Grapple, and Grasping Limbs and Constricting Hold need it", [
        acts(at(12, "dragon", { 1: "advanced-weaponry", 8: "constricting-hold", 12: "grasping-limbs" })), acts(at(12, "dragon", { 8: "constricting-hold", 12: "grasping-limbs" })),
    ].map((ids) => ["eidolon-trip", "eidolon-grapple", "constricting-hold", "eidolon-grab"].filter((x) => ids.includes(x)).length), [4, 0]);
    check("summoner: Merciless Rend is for a slashing eidolon, Piercing Jab for a piercing one", ["dragon", "beast"].map((s) => [acts(at(14, s, { 10: "merciless-rend" })).includes("merciless-rend"), acts(at(14, s, { 14: "piercing-jab" })).includes("piercing-jab")]),
        [[true, false], [false, true]]);
    check("summoner: the eidolon's innate spells: two cantrips, then one of each rank from 1 to 7 a day, the summoner's too with Share Eidolon Magic", (() => {
        const b = at(18, "dragon", { 2: "magical-understudy", 8: "magical-adept", 14: "share-eidolon-magic", 18: "magical-master" });
        const ranks = (list) => list.filter((a) => a.shared).map((a) => a.rank).sort();
        return [eidolon(b).actions.filter((a) => a.feature === "magical-understudy").length, ranks(eidolon(b).actions), ranks(b.actions), eidolon(b).actions.filter((a) => a.shared).every((a) => a.frequency.max === 1)];
    })(), [2, [1, 2, 3, 4, 5, 6, 7], [1, 2, 3, 4, 5, 6, 7], true]);
    check("summoner: Master Summoner turns one slot into two for summons; Legendary Summoner's is cast at 10th rank", (() => {
        const sum = (b) => Object.entries(b.resources.slots).filter(([r]) => Number(r) <= 10).reduce((s, [, n]) => s + n, 0);
        const [plain, master, legend] = [at(20, "undead"), at(20, "undead", { 6: "master-summoner" }), at(20, "undead", { 6: "master-summoner", 20: "legendary-summoner" })];
        return [sum(plain) - sum(master), master.resources.slots[96], legend.actions.find((a) => a.resource?.slot === 96).rank];
    })(), [1, 2, 10]);
    check("summoner: Alacritous Action is 10 feet of Speed, and Tandem Strike is its own two Strikes, not Magical Onslaught", [eidolon(at(2, "dragon", { 2: "alacritous-action" })).speed - eidolon(at(2, "dragon")).speed,
        at(6, "dragon", { 6: "tandem-strike" }).actions.map((a) => a.id).filter((x) => ["tandem-strike", "magical-onslaught"].includes(x))], [10, ["tandem-strike"]]);
}
