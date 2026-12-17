/**
 * Champion ordering checks (ADR 0012), from the guides' consensus: justice (Retributive Strike) is a top-rated cause
 * and iniquity (Destructive Vengeance) the lowest (Nintendogeek01: 4 stars against 1), so a justice champion's VORP
 * beats an iniquity champion's against a lone boss.
 */
export default async function ({ check, runBuild, seat }) {
    const vorp = async (subclass) => (await runBuild({ seatModule: seat("champion"), subclass, levels: [10], cells: ["boss-moderate"], trials: 250 }))[0].vorp.score;
    const [justice, iniquity] = [await vorp("justice"), await vorp("iniquity")];
    check(`champion: justice above iniquity against a boss at 10 (${justice.toFixed(1)} vs ${iniquity.toFixed(1)})`, justice > iniquity, true);

    const { build: make } = await import(seat("champion"));
    const spec = (level, picks, subclass = "redemption") => make(level, { subclass, picks });
    const ids = (s) => s.actions.map((a) => a.id);
    check("champion: each devotion spell is a point in the pool", [{}, { 1: "deitys-domain" }, { 1: "deitys-domain", 8: "advanced-deitys-domain" }].map((p2) => spec(10, p2).resources.focus), [1, 2, 3]);
    check("champion: a feat built on another does nothing without it", [spec(10, { 10: "spectral-advance" }), spec(10, { 3: "blessed-swiftness", 10: "spectral-advance" }), spec(12, { 12: "enforce-oath" }), spec(12, { 2: "oath-of-the-slayer", 12: "enforce-oath" })].map((s) => ids(s).some((id) => /spectral|enforce/.test(id))), [false, true, false, true]);
    check("champion: with Security, Shields of the Spirit is the devotion spell", (() => { const l = ids(spec(8, { 4: "security" })); return [l.includes("shields-of-the-spirit"), l.includes("shields-of-the-spirit-companion"), l.includes("lay-on-hands")]; })(), [true, true, false]);
    // Liberating Step frees the ally it shields.
    const { liberate } = await import("../../sim/classes/champion/extras.mjs");
    const foe = { id: "foe", side: "enemy", hp: 10, level: 1, persistent: [], position: { x: 5, y: 0 }, conditions: new Map(), effects: [], spec: { actions: [], spellDC: -20 } };
    const ally = { id: "ally", side: "party", hp: 10, level: 1, position: { x: 0, y: 0 }, conditions: new Map([["grabbed", { slug: "grabbed", value: 1, source: "foe" }]]), effects: [], spec: { actions: [{ kind: "strike", attack: 30 }], skills: {} } };
    const fight = { rng: { die: () => 15, next: () => 0.5 }, byId: new Map([["foe", foe], ["ally", ally]]), combatants: [foe, ally], emit: () => {}, telemetry: { add: () => {} }, plugins: [] };
    let freed = null;
    try { liberate({ inAura: () => true }, { level: 9, cha: 3 }, fight, ally, foe, ally); freed = [ally.conditions.has("grabbed"), foe.persistent[0]?.formula]; } catch (e) { freed = e.message; }
    check("champion: Liberating Step breaks the hold, and the captor bleeds spirit from 9th", freed, [false, "3"]);
}
