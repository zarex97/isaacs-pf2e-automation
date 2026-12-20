/**
 * A four-character party and a squad of four orcs, at level-5-ish numbers: the Simulator tests' whole-cell fixture.
 * A module so worker threads can import it (sim/parallel.mjs); the default export builds the cell.
 */
const longsword = { id: "longsword", kind: "strike", attack: 15, damage: "2d8+4", type: "slashing", reach: 5 };

export const fighter = (over = {}) => ({
    id: "fighter", side: "party", level: 5, hp: 75, ac: 22, speed: 25, perception: 12,
    saves: { fortitude: 14, reflex: 12, will: 10 }, skills: { athletics: 14, intimidation: 10 },
    actions: [longsword], ...over,
});

const orc = (i) => ({
    id: `orc${i}`, side: "enemy", level: 3, hp: 45, ac: 19, speed: 25, perception: 8,
    saves: { fortitude: 12, reflex: 9, will: 8 },
    actions: [{ ...longsword, attack: 11, damage: "1d12+4" }],
});

const anthem = { id: "anthem", kind: "buff", cost: 1, radius: 60, effect: { slug: "anthem", modifiers: [{ domains: ["attack", "damage"], value: 1, type: "status" }], duration: { turns: 1, phase: "start" } } };
const healSpell = { id: "heal", kind: "heal", cost: 2, formula: "3d8+8", range: 30, resource: { slot: 3 } };

export default function squadSetup({ fights = 3, paired = false } = {}) {
    return {
        party: [
            fighter({ id: "fighter", reactions: ["reactive-strike"], medicine: { modifier: 9, dc: 15, bonus: 0 } }),
            fighter({ id: "champion", shield: { ac: 2, hardness: 8 }, reactions: ["shield-block"], ac: 24 }),
            fighter({ id: "cleric", hp: 55, ac: 20, spellDC: 21, resources: { slots: { 3: 2 } }, actions: [longsword, healSpell] }),
            fighter({ id: "seat4", hp: 60, actions: [longsword, anthem] }),
        ],
        squad: { name: "squad", fights, startDistance: 30, ...(paired ? { paired } : {}), make: () => Array.from({ length: 4 }, (_, i) => orc(i)) },
        get cell() { return this.squad; },
    };
}
