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

    const { build: make } = await import(seat("cleric"));
    const spec = (level, picks, subclass = "cloistered") => make(level, { subclass, picks });
    const ids = (s) => s.actions.map((a) => a.id);
    check("cleric: the domains chosen are the pool", [{ 1: "none" }, { 1: "domain-initiate" }, { 1: "domain-initiate", 8: "advanced-domain", 7: "fire" }, { 1: "domain-initiate", 4: "expanded-domain-initiate", 8: "advanced-domain", 7: "fire" }].map((p2) => spec(8, p2).resources.focus ?? 0), [0, 1, 2, 3]);
    check("cleric: Domain Initiate gives the domain the Slot names", [ids(spec(5, { 1: "domain-initiate" })).includes("dazzling-flash"), ids(spec(5, { 1: "domain-initiate", 7: "fire" })).some((id) => id.startsWith("fire-ray")), ids(spec(5, { 1: "domain-initiate", 7: "fire" })).includes("dazzling-flash")], [true, true, false]);
    check("cleric: a feat built on another does nothing without it", [spec(14, { 14: "ebb-and-flow" }), spec(14, { 2: "versatile-font", 14: "ebb-and-flow" })].map((s) => ids(s).some((id) => id.endsWith("ebb-and-flow"))), [false, true]);
    const cost = (s, id) => s.actions.find((a) => a.id === id)?.cost;
    check("cleric: Spellshape Channel makes a shaped Heal two actions", [cost(spec(20, {}), "heal-10-divine-infusion") ?? cost(spec(20, {}), "heal-9-divine-infusion"), cost(spec(20, { 20: "spellshape-channel" }), "heal-9-divine-infusion")], [3, 2]);
    const { directed } = await import("../../sim/classes/cleric/extras.mjs");
    const at = (x, y) => ({ position: { x, y }, spec: {} });
    const me = at(0, 0);
    check("cleric: Directed Channel's cone reaches 60 feet, one way", directed(null, me, [at(0, 40), at(5, 45), at(0, -40)]).length, 2);
}
