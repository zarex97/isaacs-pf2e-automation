/**
 * The animal companion every class that fields one shares (#235): a cat or a horse on the cat's numbers
 * (iconics/lini/droogami-level-*.json, as the druid's), young, then mature, nimble and specialized as the class's feats say.
 * `catCompanion` is the druid's; this module is the commander's, the champion's mount's and whoever comes next.
 */
export function animalCompanion(level, { id = "cat", name = "Cat companion", mount = false, mature = false, nimble = false, specialized = false } = {}) {
    const str = 2 + (mature ? 1 : 0) + (nimble ? 1 : 0);
    const dex = 3 + (mature ? 1 : 0) + (nimble ? 2 : 0) + (specialized ? 1 : 0);
    const con = 1 + (mature ? 1 : 0) + (nimble ? 1 : 0);
    const wis = 2 + (mature ? 1 : 0) + (nimble ? 1 : 0);
    const prof = (rank) => level + 2 * rank;
    const attackRank = nimble || specialized ? 2 : 1;
    const saveRank = mature ? 2 : 1;
    const dice = nimble ? 3 : mature ? 2 : 1;
    const precision = [{ formula: "1d4", type: "piercing", when: "off-guard", precision: true }];
    const strikes = mount
        ? [{ id: `${id}-hooves`, name: "Hooves", kind: "strike", attack: dex + prof(attackRank), damage: `${dice}d6+${str}`, type: "bludgeoning", traits: ["unarmed"], reach: 5 },
            { id: `${id}-bite`, name: "Bite", kind: "strike", attack: dex + prof(attackRank), damage: `${dice}d4+${str}`, type: "piercing", traits: ["unarmed", "agile"], reach: 5 }]
        : [{ id: `${id}-jaws`, name: "Cat jaws", kind: "strike", attack: dex + prof(attackRank), damage: `${dice}d6+${str}`, type: "piercing", traits: ["unarmed", "finesse"], reach: 5, extra: precision },
            { id: `${id}-claw`, name: "Cat claw", kind: "strike", attack: dex + prof(attackRank), damage: `${dice}d4+${str}`, type: "slashing", traits: ["unarmed", "agile", "finesse"], reach: 5, extra: precision }];
    return {
        id, name, level, formation: "front",
        hp: 4 + level * (6 + con), ac: 10 + dex + prof(nimble ? 2 : 1), speed: mount ? 40 : 35,
        perception: wis + prof(saveRank),
        saves: { fortitude: con + prof(saveRank), reflex: dex + prof(saveRank), will: wis + prof(saveRank) },
        actions: strikes,
    };
}
