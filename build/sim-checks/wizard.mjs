/**
 * Wizard ordering checks (Simulator expansion 2, #129), from the guides' consensus:
 *   - Battle Magic is the blaster's school (RPGBOT green, Tarondor 4, Reddit 2025–26) and Protean Form the weakest
 *     (unanimous): against a swarm at 10, the battle mage out-damages the protean-form wizard.
 */
export default async function ({ check, runBuild, seat }) {
    const run = async (subclass) => (await runBuild({ seatModule: seat("wizard"), subclass, levels: [10], cells: ["swarm-moderate"], trials: 300 }))[0];
    const [battle, protean] = [await run("battle-magic"), await run("protean-form")];
    const [b, p] = [battle.test.seats.seat4.effectiveDamage.mean, protean.test.seats.seat4.effectiveDamage.mean];
    check(`wizard: a battle mage out-damages a protean-form wizard against a swarm at 10 (${b.toFixed(1)} vs ${p.toFixed(1)})`, b > p, true);

    // The class archetypes (Slot −1), and the feats the Default does not hold.
    const { build: make } = await import(seat("wizard"));
    const at = (level, picks = {}) => make(level, { subclass: "kalistrade", picks });
    const slugs = (b) => new Set(b.actions.map((a) => a.slug ?? a.id));
    check("wizard: a runelord has no arcane thesis, and its sin and Personal Runewell in their place", [at(12, { [-1]: "wrath" }), at(12)].map((b) => [b.notes.feats.includes("wrath"), b.notes.feats.includes("spell-blending"), slugs(b).has("personal-runewell"), slugs(b).has("vengeful-glare")]),
        [[true, false, true, true], [false, true, false, false]]);
    check("wizard: envy's anathema keeps the elements out of its spells", ["fireball", "chain-lightning", "electric-arc"].filter((x) => slugs(at(12, { [-1]: "envy" })).has(x)), []);
    check("wizard: the war mage wears a breastplate and blocks with a shield, with a slot less for the bond it lacks", (() => {
        const [war, none] = [at(12, { [-1]: "war-magic", 0: "staff-nexus" }), at(12, { 0: "none" })];
        return [war.reactions, war.ac > none.ac, none.resources.slots[6] - war.resources.slots[6]];
    })(), [["shield-block"], true, 1]);
    check("wizard: Spell Combination holds two Reflex spells in one slot of each rank from 3rd, once a day each", (() => {
        const list = at(20, { 20: "spell-combination" }).actions.filter((a) => a.slug === "spell-combination" && !a.shape);
        return [list.map((a) => a.rank), list.every((a) => a.save === "reflex" && a.frequency.max === 1 && a.damage.length > 2)];
    })(), [[3, 4, 5, 6, 7, 8, 9], true]);
    const { saveSetup } = await import("../../sim/engine/actions.mjs");
    const bonus = (b) => saveSetup({}, { spec: b, level: 6 }, { save: "will", spell: true, dc: "spell" }, { spec: { saves: { will: 10 }, saveBonuses: [{ value: 1, type: "status", vs: "magic" }] }, effects: [], conditions: new Map(), level: 6 }).rollExtra.map((m) => m.value);
    check("wizard: Irresistible Magic takes 1 off a creature's status bonus to saves against magic", [bonus(at(6, { 6: "irresistible-magic" })), bonus(at(6))], [[0], [1]]);
    // With every foe swallowed or gone there is nobody to be frightened, and the option is not offered (it crashed a Band).
    const spiral = make(12, { subclass: "boundary" }).actions.find((a) => a.id === "spiral-of-horrors");
    const alone = { side: "party", sustaining: [], inside: null };
    check("wizard: Spiral of Horrors is not cast with no foe to reach", spiral.candidates({ combatants: [alone] }, alone), []);
}
