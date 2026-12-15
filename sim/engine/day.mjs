/**
 * An adventuring day: several fights in a row, with a short rest between them. Hit points, spell slots, wounds and
 * the dead carry from one fight to the next, so a class that spends everything in the first fight pays for it in
 * the third, and a class that heals between fights earns it.
 *
 * Spell slots are spent to a plan rather than freely: in each fight a caster may use its remaining slots of a rank
 * divided by the fights left (one more in a Severe fight), the way a table rations a day.
 */
import { addCondition, removeCondition, valueOf } from "../rules/conditions.mjs";
import { rollFormula } from "../rules/dice.mjs";
import { CRITICAL_FAILURE, CRITICAL_SUCCESS, SUCCESS, degreeDistribution, judge } from "../rules/degree.mjs";
import { Fight } from "./fight.mjs";
import { Telemetry, makeCombatant } from "./state.mjs";

/**
 * @param o.party       party specs
 * @param o.encounters  [(rng) → enemy specs], one per fight
 * @param o.rng
 * @param o.plugins
 * @param o.restMinutes minutes of rest between fights (default 10)
 * @param o.severe      whether the fights are Severe (an extra slot each)
 * @param o.roundCap, o.startDistance, o.targeting — passed to each Fight
 */
export function runDay(o) {
    // A companion (an animal companion, an eidolon, a construct) is an extra combatant on its owner's seat (#128).
    const party = o.party.flatMap((s) => [makeCombatant(s), ...(s.companions ?? []).map((c) => makeCombatant({ ...c, side: s.side, seat: s.seat ?? s.id, companionOf: s.id }))]);
    const telemetry = new Telemetry();
    // Every seat reports every day, zeros included, or a quiet day would drop out of the averages.
    for (const c of party) telemetry.seat(c.seat);
    telemetry.seat("enemies");
    const fights = [];
    for (let i = 0; i < o.encounters.length; i++) {
        const alive = party.filter((c) => !c.dead);
        if (!alive.length) break;
        const fight = new Fight({
            party: alive,
            enemies: o.encounters[i](o.rng),
            rng: o.rng,
            plugins: o.plugins,
            telemetry,
            roundCap: o.roundCap,
            startDistance: o.startDistance,
            targeting: o.targeting,
            allowance: slotPlan(alive, Math.max(o.encounters.length, o.budgetFights ?? 0) - i, o.severe),
            fightsLeft: o.encounters.length - i,
            log: o.log,
        });
        const result = fight.run();
        fights.push(result);
        settle(party);
        if (result.outcome === "tpk") break;
        if (i < o.encounters.length - 1) rest(party, o.rng, o.restMinutes ?? 10, fight);
    }
    return { fights, telemetry, party };
}

/** A fight's slot allowance: of each rank, the remaining slots over the fights left, rounded up, +1 if Severe. */
export function slotPlan(party, fightsLeft, severe = false) {
    const start = new Map(party.map((c) => [c, { ...c.slots }]));
    const allowed = new Map(party.map((c) => [c, Object.fromEntries(Object.entries(c.slots).map(([r, n]) => [r, Math.ceil(n / fightsLeft) + (severe ? 1 : 0)]))]));
    return (actor, action) => {
        const rank = action.resource?.slot;
        if (!rank) return true;
        const begun = start.get(actor)?.[rank] ?? 0;
        return begun - (actor.slots[rank] ?? 0) < (allowed.get(actor)?.[rank] ?? 0);
    };
}

/** After a fight: the dying are stabilised (unconscious at 0, wounded one more), and every fight-long thing ends. */
function settle(party) {
    for (const c of party) {
        if (c.dead) continue;
        if (c.conditions.has("dying")) {
            c.conditions.delete("dying");
            addCondition(c, { slug: "wounded", value: valueOf(c, "wounded") + 1 });
        }
        for (const slug of [...c.conditions.keys()]) {
            if (!["wounded", "doomed", "drained", "unconscious"].includes(slug)) c.conditions.delete(slug);
        }
        c.effects = [];
        c.persistent = [];
        c.temp = 0;
    }
}

/** What one Treat Wounds is expected to heal: 2d8 and the bonus, 4d8 on a critical success, −1d8 on a critical failure. */
export function treatWoundsValue({ modifier, dc = 15, bonus = 0 }) {
    const p = degreeDistribution(modifier, dc);
    return p[SUCCESS] * (9 + bonus) + p[CRITICAL_SUCCESS] * (18 + bonus) - p[CRITICAL_FAILURE] * 4.5;
}

/**
 * A short rest between fights (10 minutes by default): every wounded character gets one Treat Wounds from the best
 * medic (the one expected to heal most), the most hurt first — the party shares the work, as a table does — and
 * everyone Refocuses once per 10 minutes. A medic is a spec's `medicine: { modifier, dc, bonus }` (dc 15/20/30/40 with bonus 0/10/30/50). Treat
 * Wounds' hour of immunity means a longer rest heals no more.
 */
export function rest(party, rng, minutes, fight) {
    const blocks = Math.max(1, Math.floor(minutes / 10));
    const living = party.filter((c) => !c.dead);
    for (const c of living) c.focus = Math.min(c.focusMax, c.focus + blocks);
    const medic = living.filter((c) => c.spec.medicine && c.hp > 0).sort((a, b) => treatWoundsValue(b.spec.medicine) - treatWoundsValue(a.spec.medicine))[0];
    const patients = medic ? living.filter((c) => c.hp < c.maxHp).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp) : [];
    for (const patient of patients) {
        const { modifier, dc = 15, bonus = 0 } = medic.spec.medicine;
        const degree = judge(rng.die(20), modifier, dc);
        if (degree === CRITICAL_FAILURE) {
            patient.hp = Math.max(0, patient.hp - rollFormula("1d8", rng));
            continue;
        }
        if (degree < SUCCESS) continue;
        const amount = rollFormula(degree === CRITICAL_SUCCESS ? "4d8" : "2d8", rng) + bonus;
        const effective = Math.min(amount, patient.maxHp - patient.hp);
        patient.hp += effective;
        fight?.telemetry.add(medic.seat, "effectiveHealing", effective);
        removeCondition(patient, "wounded");
        if (patient.hp > 0) removeCondition(patient, "unconscious");
    }
    fight?.emit("rest", { party: living, minutes });
}

export { Telemetry };
