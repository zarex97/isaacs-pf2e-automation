import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { ActorPreparation } from "../lib/actor-preparation.mjs";
import { t } from "../i18n.mjs";
import { isAbilityUse } from "../riders/data.mjs";

/**
 * The attacks a creature has made this turn, and the weapon traits that count them (1.8.0). pf2e builds *backswing*'s
 * and *sweep*'s +1 circumstance on roll options it never sets (`backswing-bonus`, `sweep-bonus`), so they wait for a tick
 * in the roll dialog. *Backswing*: "After missing with this weapon on your turn, you gain a +1 circumstance bonus to your
 * next attack with this weapon before the end of your turn." *Sweep*: "+1 circumstance bonus to your attack roll if you
 * already attempted to attack a different target this turn using this weapon." Each attack roll is written down — the
 * weapon, the target, the degree — for the turn of the encounter it was made in, and a later attack roll of the same turn
 * is given the options its record earns. Outside an encounter there are no turns, and nothing is counted.
 */

/** In memory, on the client that rolls: actor uuid → { turn, attacks: [{ item, target, outcome }] }. */
const ledger = new Map();

/**
 * The last thing each creature did, on the client that did it (1.8.0): actor uuid → { turn, kind, item, target, outcome,
 * map }. *Explosive Maneuver*: "Requirements Your last action was a successful Strike against a foe using your weapon
 * innovation." An attack roll is a `strike`; an ability's use card or an action's skill check is an `action`. Outside an
 * encounter the turn is `null`, and the last act is simply the last one.
 */
const lastActs = new Map();

/** What a message says its author's creature just did, or null when it is not an act (a damage roll, a save). Pure. */
export function actOf({ type, isUse = false, itemId = null, target = null, outcome = null, map = 0, options = [] } = {}) {
    if (type === "attack-roll") return { kind: "strike", item: itemId, target, outcome, map };
    if (isUse) return { kind: "action", item: itemId };
    if (type === "skill-check" && options.some((option) => option.startsWith("action:"))) return { kind: "action", item: itemId };
    return null;
}

/** Whether `act` is a hit with the item `itemId`. Pure. */
export function isHitWith(act, itemId) {
    return !!act && act.kind === "strike" && !!itemId && act.item === itemId && (act.outcome === "success" || act.outcome === "criticalSuccess");
}

/** The options a new attack earns from this turn's earlier ones. Pure. */
export function earnedOptions(attacks, { item, target }) {
    const same = (attacks ?? []).filter((attack) => attack.item && attack.item === item);
    const options = [];
    if (same.some((attack) => attack.outcome === "failure" || attack.outcome === "criticalFailure")) options.push("backswing-bonus");
    if (target && same.some((attack) => attack.target && attack.target !== target)) options.push("sweep-bonus");
    return options;
}

/**
 * *Forceful*: "When you attack with it more than once on your turn, the second attack gains a circumstance bonus to damage
 * equal to the number of weapon damage dice, and each subsequent attack gains a circumstance bonus to damage equal to
 * double the number of weapon damage dice." The bonus for the `count`th attack this turn with the weapon. Pure.
 */
export function forcefulBonus(count, dice) {
    const n = Number(count) || 0;
    const d = Math.max(0, Number(dice) || 0);
    return n < 2 ? 0 : n === 2 ? d : 2 * d;
}

/**
 * The multiple attack penalty at a step (0, 1, 2), as pf2e's own `calculateMAPs` builds it: −5/−10, −4/−8 agile, or the
 * least of the creature's `multipleAttackPenalties` for the roll. Pure.
 */
export function mapAt(step, { agile = false, penalties = [] } = {}) {
    const per = [agile ? -4 : -5, ...penalties].reduce((best, penalty) => (penalty > best ? penalty : best));
    return step >= 2 ? per * 2 : step === 1 ? per : 0;
}

/**
 * The step an attack must be rolled at once an attack without a roll has been made this turn: every attack this turn
 * counts, capped at the third. An attack that rolls is left to the roller (pf2e asks which attack it is); only one that
 * pf2e never saw — a light mortar's Launch — raises it. `null` when nothing unrolled happened. Pure.
 */
export function requiredStep(attacks) {
    const list = attacks ?? [];
    if (!list.some((attack) => attack.unrolled)) return null;
    return Math.min(2, list.length);
}

/** The encounter turn the actor is in, or null outside one. */
function turnOf(actor) {
    const combat = game.combats?.find((c) => c.started && c.combatants.some((combatant) => combatant.actor === actor || combatant.actor?.uuid === actor?.uuid));
    return combat ? `${combat.id}:${combat.round}:${combat.turn}` : null;
}

function attacksOf(actor) {
    const turn = turnOf(actor);
    const entry = ledger.get(actor?.uuid);
    if (!turn || !entry || entry.turn !== turn) return { turn, attacks: [] };
    return entry;
}

const itemOf = (context) => context?.item?.id ?? [...(context?.options ?? [])].find((option) => option.startsWith("item:id:"))?.slice(8) ?? null;

export const AttackLedger = {
    /** How many attacks the actor made this turn, with anything (1.8.0) — a Launch's multiple attack penalty. */
    attacksThisTurn(actor) {
        return attacksOf(actor).attacks.length;
    },

    /** Write down an attack that rolled no attack roll — a light mortar's Launch is "an attack for MAP". */
    record(actor, { item = null, target = null, outcome = null } = {}) {
        const turn = turnOf(actor);
        if (!actor || !turn) return;
        const entry = ledger.get(actor.uuid);
        const attacks = entry?.turn === turn ? entry.attacks : [];
        attacks.push({ item, target, outcome, unrolled: true });
        ledger.set(actor.uuid, { turn, attacks });
    },

    /** The actor's last act this turn (outside an encounter, its last act), or null. */
    lastAct(actor) {
        const entry = lastActs.get(actor?.uuid);
        return entry && entry.turn === turnOf(actor) ? entry : null;
    },

    /** How many attack rolls the actor made this turn with the item. */
    attacksWith(actor, itemId) {
        return attacksOf(actor).attacks.filter((attack) => attack.item === itemId).length;
    },

    register() {
        // pf2e builds forceful's two modifiers ignored, for a tick in the damage dialog. This one counts: a deferred
        // `strike-damage` synthetic, resolved when the damage is rolled — after the attack it follows was written down.
        ActorPreparation.after("forceful counts this turn's attacks", 45, (actor) => {
            const list = (actor.synthetics.modifiers["strike-damage"] ??= []);
            list.push((options) => {
                const weapon = options?.resolvables?.weapon;
                if (!weapon?.system?.traits?.value?.includes?.("forceful")) return null;
                const bonus = forcefulBonus(AttackLedger.attacksWith(actor, weapon.id), weapon.system.damage?.dice);
                if (bonus <= 0) return null;
                return new game.pf2e.Modifier({ slug: "forceful-counted", label: t("Forceful.Label"), modifier: bonus, type: "circumstance" });
            });
        });
        // *Light mortar*: "the Launch action still has the attack trait and therefore counts toward your multiple attack
        // penalty." pf2e never saw the Launch, so the Strike after it would be rolled as the first attack.
        CheckPipeline.before("an attack without a roll counts toward the multiple attack penalty", 37, (check, context) => {
            if (context?.type !== "attack-roll" || typeof check?.push !== "function") return;
            const actor = context.actor ?? check?.actor;
            const step = requiredStep(attacksOf(actor).attacks);
            if (!step) return;
            const item = context.item;
            const options = context.options instanceof Set ? context.options : new Set(context.options ?? []);
            const penalties = (context.domains ?? [])
                .flatMap((domain) => actor?.synthetics?.multipleAttackPenalties?.[domain] ?? [])
                .filter((entry) => entry.predicate?.test?.(options) ?? true)
                .map((entry) => entry.penalty);
            const agile = !!item?.traits?.has?.("agile") || !!item?.system?.traits?.value?.includes?.("agile");
            const value = mapAt(step, { agile, penalties });
            const current = check.modifiers?.find?.((modifier) => modifier.slug === "multiple-attack-penalty" && modifier.enabled)?.modifier ?? 0;
            if (value >= current) return;
            check.push(new game.pf2e.Modifier({ slug: "multiple-attack-penalty", label: t("AttackLedger.UnrolledMap"), modifier: value, type: "untyped" }));
        });
        CheckPipeline.before("what this turn's earlier attacks earn", 36, (check, context) => {
            if (context?.type !== "attack-roll") return;
            const actor = context.actor ?? check?.actor;
            const { attacks } = attacksOf(actor);
            const earned = earnedOptions(attacks, { item: itemOf(context), target: context.target?.token?.uuid ?? context.target?.token ?? null });
            if (earned.length === 0) return;
            const options = context.options instanceof Set ? new Set(context.options) : new Set(context.options ?? []);
            for (const option of earned) options.add(option);
            return { ...context, options: context.options instanceof Set ? options : [...options] };
        });
    },

    registerHooks() {
        Hooks.on("createChatMessage", (message) => {
            const context = message.flags?.pf2e?.context;
            if (message.author?.id === game.user.id && message.actor) {
                const map = (message.flags?.pf2e?.modifiers ?? []).find((m) => m.slug === "multiple-attack-penalty" && m.enabled !== false)?.modifier ?? 0;
                const act = actOf({
                    type: context?.type, isUse: isAbilityUse(message), itemId: message.item?.id ?? itemOf(context),
                    target: context?.target?.token ?? null, outcome: context?.outcome ?? null, map, options: context?.options ?? [],
                });
                if (act) lastActs.set(message.actor.uuid, { ...act, turn: turnOf(message.actor) });
            }
            if (context?.type !== "attack-roll" || message.author?.id !== game.user.id) return;
            const actor = message.actor;
            const turn = turnOf(actor);
            if (!actor || !turn) return;
            const entry = ledger.get(actor.uuid);
            const attacks = entry?.turn === turn ? entry.attacks : [];
            attacks.push({ item: message.item?.id ?? itemOf(context), target: context.target?.token ?? null, outcome: context.outcome ?? null });
            ledger.set(actor.uuid, { turn, attacks });
        });
    },
};
