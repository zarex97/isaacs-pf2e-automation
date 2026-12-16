/**
 * Runesmith ordering checks (#134). The community's runesmith play is the trace-then-invoke cycle, with Atryl and
 * Ranshu as its damaging runes (r/Pathfinder2e playtest thread https://www.reddit.com/r/Pathfinder2e/comments/1h8yr9h/,
 * https://paizo.com/threads/rzs5k5h1): invoking runes is where the class's damage beyond its Strikes comes from.
 */
export default async function ({ check, runBuild, seat }) {
    const row = (await runBuild({ seatModule: seat("runesmith"), subclass: "default", levels: [5], cells: ["squad-moderate"], trials: 250 }))[0];
    const f = row.test.features?.seat4 ?? {};
    const runes = Object.entries(f).filter(([k]) => /Atryl|Ranshu|Thullax|Esvadir|Marssyl/.test(k)).reduce((s, [, v]) => s + v.credit, 0);
    check(`runesmith: its runes earn credit against a squad at 5 (${runes.toFixed(1)} a round)`, runes > 1, true);
    const engraving = row.test.seats.seat4.effectiveDamage.mean;
    const none = (await runBuild({ seatModule: seat("runesmith"), subclass: "default", picks: { 1: "smithing-weapons" }, levels: [5], cells: ["squad-moderate"], trials: 250 }))[0].test.seats.seat4.effectiveDamage.mean;
    check(`runesmith: Engraving Strike's free Trace out-damages Smithing Weapons' spark against a squad at 5 (${engraving.toFixed(1)} vs ${none.toFixed(1)})`, engraving > none, true);
    // The bow Build (#183) and the compound invocations: both earn credit under their own names.
    const credit = async (picks, level, name) => (await runBuild({ seatModule: seat("runesmith"), subclass: "default", picks, levels: [level], cells: ["squad-moderate"], trials: 120 }))[0].test.features?.seat4?.[name]?.credit ?? 0;
    const bow = await credit({ [-4]: "shortbow", 1: "remote-detonation", 2: "pattern-flight" }, 5, "Shortbow");
    const clash = await credit({ 10: "clashing-compound-invocation" }, 10, "Clashing Compound Invocation");
    check(`runesmith: a bow Build's arrows and a compound invocation earn credit (${bow.toFixed(1)}, ${clash.toFixed(2)})`, [bow > 0, clash > 0], [true, true]);
}
