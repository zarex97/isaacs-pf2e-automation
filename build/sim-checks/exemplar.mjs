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
}
