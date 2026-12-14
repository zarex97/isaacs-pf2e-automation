/**
 * Sustained spells (#157): a spell with a sustained duration lasts while its caster spends the Sustain action, and the
 * features that make the Sustain free (Cackle, Effortless Concentration) are credited with the action they save.
 *
 * Every fight here is scripted (a spec's `policy.choose`), so each check reads one rule and nothing the greedy policy
 * might decide differently.
 */
import { createRng } from "../../sim/lib/rng.mjs";
import { makeCombatant } from "../../sim/engine/state.mjs";
import { Fight } from "../../sim/engine/fight.mjs";
import { SUSTAIN } from "../../sim/engine/sustain.mjs";
import { planValue, sustainCandidates, sustainValue } from "../../sim/policy/greedy.mjs";
import * as witch from "../../sim/classes/witch.mjs";

/** A hex that always lands: sickened 1 on any degree, Sustained to `max` rounds. */
const hex = (max = 10) => ({
    id: "test-hex", kind: "save", cost: 1, range: 30, dc: 60, save: "will", area: { type: "single" }, spell: true,
    effects: Object.fromEntries(["criticalSuccess", "success", "failure", "criticalFailure"].map((d) => [d, [{ type: "condition", slug: "sickened", value: 1 }]])),
    sustain: { max },
});
const caster = (actions, over = {}) => ({
    id: "caster", side: "party", level: 5, hp: 60, ac: 20, speed: 25, perception: 30,
    saves: { fortitude: 8, reflex: 8, will: 12 }, spellDC: 60, actions, ...over,
});
/** A foe that cannot reach the caster but hits hard enough for a debuff on it to be worth keeping. */
const dummy = () => ({
    id: "dummy", side: "enemy", level: 5, hp: 100000, ac: 22, speed: 0, perception: 0, saves: { fortitude: 0, reflex: 0, will: 0 },
    actions: [{ id: "claw", kind: "strike", attack: 15, damage: "2d8+5", type: "slashing", reach: 5 }],
});

/**
 * A fight whose caster follows `script[round]` — a list of `(fight, actor) → choice` — and records, at the end of each of
 * its turns, whether the dummy is still sickened and how many actions it had left after each choice.
 */
function scripted(spec, script, { rounds = 3 } = {}) {
    const seen = { sickened: {}, actionsAfter: {}, focus: {} };
    const policy = {
        choose: (fight, actor) => {
            const step = (script[fight.round] ?? []).shift?.();
            return step ? step(fight, actor) : null;
        },
    };
    const plugin = {
        id: "watch",
        on: {
            actionEnd: ({ fight, actor }) => {
                if (actor.id === "caster") (seen.actionsAfter[fight.round] ??= []).push(actor.actionsLeft);
            },
            turnEnd: ({ fight, actor }) => {
                if (actor.id !== "caster") return;
                const d = fight.byId.get("dummy");
                seen.sickened[fight.round] = d.conditions.has("sickened");
                seen.focus[fight.round] = actor.focus;
            },
        },
    };
    const c = makeCombatant({ ...spec, policy });
    const fight = new Fight({ party: [c], enemies: [dummy()], rng: createRng(11), startDistance: 20, roundCap: rounds, plugins: [plugin] });
    fight.run();
    return { seen, fight, caster: c };
}

const cast = (id) => (fight, actor) => ({ action: actor.spec.actions.find((a) => a.id === id), targets: [fight.byId.get("dummy")] });
const sustainIt = (fight, actor) => sustainCandidates(fight, actor)[0];

export default async function ({ check }) {
    // pf2e: a sustained spell lasts until the end of its caster's next turn unless Sustained on it.
    {
        const { seen } = scripted(caster([hex()]), { 1: [cast("test-hex")] });
        check("sustain: an unsustained spell outlasts the turn it was cast in, and ends at the end of its caster's next turn",
            [seen.sickened[1], seen.sickened[2]], [true, false]);
    }
    {
        const { seen } = scripted(caster([hex()]), { 1: [cast("test-hex")], 2: [sustainIt], 3: [] });
        check("sustain: Sustained, it lasts through that turn, then lapses at the next it is not Sustained in",
            [seen.sickened[1], seen.sickened[2], seen.sickened[3]], [true, true, false]);
        check("sustain: the Sustain costs one action (three left before it, two after)", seen.actionsAfter[2], [2]);
    }
    {
        const { seen } = scripted(caster([hex(2)]), { 1: [cast("test-hex")], 2: [sustainIt], 3: [sustainIt] }, { rounds: 3 });
        check("sustain: it ends at its maximum duration, Sustained or not (2 rounds: gone by the third)", [seen.sickened[2], seen.sickened[3], seen.actionsAfter[3] ?? null], [true, false, null]);
    }
    {
        // Sustaining a spell is offered once a round, and never in the round it was cast.
        let offered = {};
        const probe = (fight, actor) => {
            offered[fight.round] = sustainCandidates(fight, actor).length;
            return null;
        };
        scripted(caster([hex()]), { 1: [cast("test-hex"), probe], 2: [sustainIt, probe] });
        check("sustain: not offered in the casting round, and once a round after", [offered[1], offered[2]], [0, 0]);
    }
    {
        // The policy weighs a Sustain by what one more round of the spell holds: here, sickened 1 on a foe.
        const c = makeCombatant(caster([hex()]));
        const fight = new Fight({ party: [c], enemies: [dummy()], rng: createRng(3), startDistance: 5 });
        fight.round = 1;
        c.actionsLeft = 3;
        fight.memo = new Map();
        fight.byId.get("dummy").position = { x: 0, y: 10 };
        const { perform } = await import("../../sim/engine/actions.mjs");
        const { watch, begin } = await import("../../sim/engine/sustain.mjs");
        const choice = { action: c.spec.actions[0], targets: [fight.byId.get("dummy")] };
        const seen = watch(fight, c, choice.action);
        perform(fight, c, choice);
        begin(fight, c, choice.action, choice, seen);
        fight.round = 2;
        fight.memo = new Map();
        const [cand] = sustainCandidates(fight, c);
        const worth = sustainValue(fight, c, cand);
        check("sustain: a Sustain holding sickened 1 on a foe that hits is worth something to the policy", worth > 0, true);
        check("sustain: a plan counts a spell's Sustain once, however many actions it has", planValue(fight, c, 3) - worth < 1e-9, true);
    }

    // Cackle (spells/focus/cackle.json): a free action, a Focus Point and the turn's hex — the Sustain for no action.
    {
        const w = witch.build(1, { subclass: "the-resentment", seat: "caster" });
        const evilEye = w.actions.find((a) => a.id === "evil-eye");
        const cackle = w.actions.find((a) => a.id === "cackle");
        const spec = caster([{ ...evilEye, dc: 60 }, cackle], { resources: { focus: 2 }, plugins: w.plugins, spellDC: 60 });
        const cackleIt = (fight, actor) => {
            const [cand] = cackle.candidates(fight, actor, actor);
            return cand ? { action: cackle, ...cand } : null;
        };
        const { seen, fight } = scripted(spec, { 1: [cast("evil-eye")], 2: [cackleIt], 3: [] });
        check("cackle: the hex is Sustained with no action spent (three left after Cackle) and a Focus Point paid",
            [seen.sickened[2], seen.actionsAfter[2], seen.focus[1] - seen.focus[2]], [true, [3], 1]);
        check("cackle: credited with the action it saved", fight.telemetry.features.get("caster")?.get("cackle")?.actionsSaved, 1);
        check("cackle: the hex lapses the next turn nothing Sustains it", seen.sickened[3], false);
    }

    // Effortless Concentration: the Sustain's effects as the turn begins, for nothing.
    {
        const spec = caster([hex()], { freeSustain: { feature: "effortless-concentration", spellsOnly: true } });
        const { seen, fight, caster: c } = scripted(spec, { 1: [cast("test-hex")], 2: [], 3: [] });
        check("effortless concentration: the spell holds through turns the caster spends no action on it",
            [seen.sickened[2], seen.sickened[3]], [true, true]);
        check("effortless concentration: credited with an action saved each turn it Sustained",
            fight.telemetry.features.get("caster")?.get("effortless-concentration")?.actionsSaved, 2);
        check("effortless concentration: the spell was Sustained, not recast", c.sustaining.length, 1);
    }
    check("sustain: the Sustain action is one concentrate action", [SUSTAIN.cost, SUSTAIN.traits], [1, ["concentrate"]]);
}
