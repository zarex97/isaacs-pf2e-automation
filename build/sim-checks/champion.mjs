/**
 * Champion ordering checks (ADR 0012), from the guides' consensus: justice (Retributive Strike) is a top-rated cause
 * and iniquity (Destructive Vengeance) the lowest (Nintendogeek01: 4 stars against 1), so a justice champion's VORP
 * beats an iniquity champion's against a lone boss.
 */
export default async function ({ check, runBuild, seat }) {
    const vorp = async (subclass) => (await runBuild({ seatModule: seat("champion"), subclass, levels: [10], cells: ["boss-moderate"], trials: 250 }))[0].vorp.score;
    const [justice, iniquity] = [await vorp("justice"), await vorp("iniquity")];
    check(`champion: justice above iniquity against a boss at 10 (${justice.toFixed(1)} vs ${iniquity.toFixed(1)})`, justice > iniquity, true);
}
