/**
 * An adventuring day: several fights in a row, with a rest between them. Hit points, spell slots, wounds and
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
import { newLedger } from "../atoms/ledger.mjs";

/**
 * @param o.party       party specs
 * @param o.encounters  [(rng) → enemy specs], one per fight
 * @param o.rng
 * @param o.plugins
 * @param o.restMinutes minutes of rest between fights (default 10)
 * @param o.untilHealed whether those minutes are a limit, the party resting until it is healed (see `rest`)
 * @param o.severe      whether the fights are Severe (an extra slot each)
 * @param o.ledger      keep a Ledger (atoms/ledger.mjs): true for every seat, or the seats to keep it for
 * @param o.roundCap, o.startDistance, o.targeting — passed to each Fight
 */
export function runDay(o) {
    // A companion (an animal companion, an eidolon, a construct) is an extra combatant on its owner's seat (#128).
    const party = o.party.flatMap((s) => [makeCombatant(s), ...(s.companions ?? []).map((c) => makeCombatant({ ...c, side: s.side, seat: s.seat ?? s.id, companionOf: s.id }))]);
    const telemetry = new Telemetry({ ledger: o.ledger ? newLedger(Array.isArray(o.ledger) ? o.ledger : null) : null });
    // Every seat reports every day, zeros included, or a quiet day would drop out of the averages.
    for (const c of party) telemetry.seat(c.seat);
    telemetry.seat("enemies");
    const fights = [];
    const pool = party.filter((c) => !c.spec.companionOf || !c.spec.sharesHp);
    for (let i = 0; i < o.encounters.length; i++) {
        const alive = party.filter((c) => !c.dead);
        if (!alive.length) break;
        // Keyed dice (a paired run): each fight, and the rest after it, starts from dice of its own.
        o.rng.at?.(i + 1, 0, 0);
        const fight = new Fight({
            party: alive,
            enemies: o.encounters[i](o.rng),
            rng: o.rng,
            number: i + 1,
            pool,
            plugins: o.plugins,
            telemetry,
            roundCap: o.roundCap,
            startDistance: o.startDistance,
            targeting: o.targeting,
            allowance: slotPlan(alive, Math.max(o.encounters.length, o.budgetFights ?? 0) - i, o.severe),
            fightsLeft: o.encounters.length - i,
            log: o.log,
        });
        const left = fight.missing();
        const result = { ...fight.run(), left };
        fights.push(result);
        settle(party);
        telemetry.round = 0;
        if (result.outcome === "tpk") break;
        o.rng.at?.(i + 1, 0, 2);
        if (i < o.encounters.length - 1) rest(party, o.rng, o.restMinutes ?? 10, fight, { untilHealed: o.untilHealed });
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
        c.afflictions = [];
        c.inside = null;
        c.temp = 0;
    }
}

/** What one Treat Wounds is expected to heal: 2d8 and the bonus, 4d8 on a critical success, −1d8 on a critical failure. */
export function treatWoundsValue({ modifier, dc = 15, bonus = 0 }) {
    const p = degreeDistribution(modifier, dc);
    return p[SUCCESS] * (9 + bonus) + p[CRITICAL_SUCCESS] * (18 + bonus) - p[CRITICAL_FAILURE] * 4.5;
}

/** One Treat Wounds on one patient. */
function treat(medic, patient, rng, fight) {
    const { modifier, dc = 15, bonus = 0 } = medic.spec.medicine;
    const degree = judge(rng.die(20), modifier, dc);
    if (degree === CRITICAL_FAILURE) {
        patient.hp = Math.max(0, patient.hp - rollFormula("1d8", rng));
        return;
    }
    if (degree < SUCCESS) return;
    const amount = rollFormula(degree === CRITICAL_SUCCESS ? "4d8" : "2d8", rng) + bonus;
    const effective = Math.min(amount, patient.maxHp - patient.hp);
    patient.hp += effective;
    fight?.telemetry.add(medic.seat, "effectiveHealing", effective);
    removeCondition(patient, "wounded");
    if (patient.hp > 0) removeCondition(patient, "unconscious");
}

/** How many a medic of a rank treats at once, with Ward Medic (a 2nd-level skill feat for an expert): 2, 4 as a master, 8 as a legend. */
const WARD = [1, 1, 2, 4, 8];

/**
 * A rest between fights of `minutes`. The best medic (the one expected to heal most; a spec's `medicine: { modifier, dc,
 * bonus, rank }`, dc 15/20/30/40 with bonus 0/10/30/50) treats the most hurt first, and everyone Refocuses once per 10
 * minutes. Treat Wounds' hour of immunity means each is treated once.
 *
 * `untilHealed` (#204): a party that takes its time. Ten minutes a round of treatment, until nobody is hurt or `minutes`
 * run out; from expert the medic has the two skill feats every medic takes, Ward Medic (several patients at once) and
 * Continual Recovery (the same patient again after ten minutes). Without it, every wounded character gets one treatment
 * in the ten minutes, the party sharing the work: the rest every Band before v4 had.
 */
export function rest(party, rng, minutes, fight, { untilHealed = false } = {}) {
    const living = party.filter((c) => !c.dead);
    const medic = () => living.filter((c) => c.spec.medicine && c.hp > 0).sort((a, b) => treatWoundsValue(b.spec.medicine) - treatWoundsValue(a.spec.medicine))[0];
    const hurt = () => living.filter((c) => c.hp < c.maxHp).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp);
    const blocks = Math.max(1, Math.floor(minutes / 10));
    const seen = new Set();
    let spent = 0;
    for (; spent < blocks; spent++) {
        const who = medic();
        const patients = who ? hurt().filter((c) => !seen.has(c)) : [];
        if (untilHealed && spent > 0 && !patients.length && living.every((c) => c.focus >= c.focusMax)) break;
        const rank = who?.spec.medicine.rank ?? 1;
        for (const patient of untilHealed ? patients.slice(0, WARD[rank]) : patients) {
            treat(who, patient, rng, fight);
            if (!untilHealed || rank < 2) seen.add(patient);
        }
        for (const c of living) c.focus = Math.min(c.focusMax, c.focus + 1);
    }
    fight?.emit("rest", { party: living, minutes: 10 * spent });
}

export { Telemetry };
