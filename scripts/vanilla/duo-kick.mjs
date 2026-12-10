import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { constructOf, turnKey } from "../dependents/index.mjs";
import { AttackLedger } from "../economy/attack-ledger.mjs";
import { applyLeap } from "../riders/leap.mjs";

/**
 * The inventor and its construct Leap together, Striking at the start or the end (`duoKick`, 1.8.0). *Duo Dragon Kick*:
 * "Requirements Your construct innovation is adjacent to you. … You Command your construct companion to fight alongside
 * you, after which you both Leap in the same direction, making an unarmed Strike at the start or end of the Leap; this
 * uses your companion's actions for the turn. If the Strikes both hit the same creature, combine their damage for the
 * purposes of resistances and weaknesses. Unstable Function … Increase the distance of your Leaps by 10 feet if horizontal
 * or 5 feet if vertical."
 *
 * `duoKick: { unstableExtra }`. Refused unless the construct stands adjacent. The use is the turn's Command, its actions
 * spent. The user picks when the two unarmed Strikes come (at the start or the end); both Strike the user's target, the
 * inventor at its multiple attack penalty this turn. Both hitting the one creature, their damage is merged by type into a
 * single roll, so a resistance or a weakness counts once. The inventor Leaps (pf2e's Leap: 15 feet with a Speed of 30 or
 * more, else 10; `unstableExtra` more with the unstable trait chosen) and the construct moves the same way.
 */

const tokenOf = (actor) => actor?.getActiveTokens?.(true, false).find((t) => t.document?.parent === canvas?.scene) ?? null;

/**
 * Damage instances merged by type: `[{ type, total, persistent, head }]` → one formula. Persistent damage has no total until
 * it ticks, so it is carried as written (`head`, pf2e's `1d6[persistent,cold]`), once per distinct formula. Pure.
 */
export function mergedFormula(instances) {
    const by = new Map();
    const persistent = new Set();
    for (const { type, total, persistent: isPersistent, head } of instances) {
        if (isPersistent) {
            if (head) persistent.add(head);
            continue;
        }
        by.set(type, (by.get(type) ?? 0) + (Number(total) || 0));
    }
    return `{${[...[...by].map(([type, total]) => `${total}[${type}]`), ...persistent].join(",")}}`;
}

/** pf2e's Leap distance by land Speed, plus any extra. Pure. */
export function leapFeet(speed, extra = 0) {
    return (Number(speed) >= 30 ? 15 : 10) + (Number(extra) || 0);
}

async function before(item) {
    if (!configOf(item, "duoKick") || !item?.actor) return true;
    const construct = constructOf(item.actor);
    const own = tokenOf(item.actor);
    const it = tokenOf(construct);
    if (!construct || !own || !it || own.distanceTo(it) > 5) {
        ui.notifications?.warn(t("DuoKick.NotAdjacent", { name: item.name }));
        return false;
    }
    return true;
}

const lastAttack = () => [...game.messages].reverse().find((m) => m.flags?.pf2e?.context?.type === "attack-roll");

async function strikes(actor, construct) {
    const target = [...(game.user?.targets ?? [])][0] ?? null;
    if (!target) return;
    const mine = (actor.system.actions ?? []).find((s) => s.type === "strike" && (s.item?.system?.category === "unarmed" || s.slug === "basic-unarmed"));
    const its = (construct.system.actions ?? []).find((s) => s.type === "strike");
    const results = [];
    const step = Math.min(2, AttackLedger.attacksThisTurn(actor));
    for (const [who, strike, variant] of [[actor, mine, step], [construct, its, 0]]) {
        if (!strike) continue;
        if (who === construct) await construct.setFlag(LIB_ID, "commanded", { turn: turnKey(), actions: 1 });
        // The outcome of this Strike's own card: a Strike refused (out of reach) posts none, and an older card is not its.
        const before = game.messages.size;
        await strike.variants[variant].roll({ createMessage: true });
        const card = game.messages.size > before ? lastAttack() : null;
        const outcome = card?.flags?.pf2e?.context?.outcome ?? null;
        results.push({ strike, outcome, hit: outcome === "success" || outcome === "criticalSuccess" });
    }
    const hits = results.filter((r) => r.hit);
    if (hits.length === 2) {
        // "combine their damage for the purposes of resistances and weaknesses": one roll, merged by type.
        const rolls = [];
        for (const { strike, outcome } of hits) {
            const roll = await (outcome === "criticalSuccess" ? strike.critical : strike.damage)({ createMessage: false });
            if (roll?.instances) rolls.push(roll);
        }
        const instances = rolls.flatMap((roll) => roll.instances.map((i) => ({ type: i.type, total: i.total, persistent: !!i.persistent, head: i.head?.formula })));
        const DamageRoll = CONFIG.Dice.rolls.find((r) => r.name === "DamageRoll");
        const combined = await new DamageRoll(mergedFormula(instances)).evaluate();
        await combined.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: t("DuoKick.Combined", { target: target.name }) });
        return;
    }
    for (const { strike, outcome } of hits) await (outcome === "criticalSuccess" ? strike.critical : strike.damage)({ createMessage: true });
}

async function after(_cast, item) {
    const spec = configOf(item, "duoKick");
    const actor = item?.actor;
    if (!spec || !actor) return;
    const construct = constructOf(actor);
    const own = tokenOf(actor);
    const it = tokenOf(construct);
    if (!construct || !own || !it) return;
    const when = await foundry.applications.api.DialogV2.wait({
        window: { title: item.name },
        content: `<p>${t("DuoKick.When")}</p>`,
        buttons: [{ action: "start", label: t("DuoKick.Start"), default: true }, { action: "end", label: t("DuoKick.End") }],
        rejectClose: false,
    }) ?? "start";
    if (when === "start") await strikes(actor, construct);
    const unstable = actor.getFlag(LIB_ID, `castChoices.${item.id}`)?.trait === "with";
    const speed = actor.system.movement?.speeds?.land?.value ?? actor.system.attributes?.speed?.value;
    const from = { x: own.document._source.x, y: own.document._source.y, elevation: Number(own.document._source.elevation) || 0 };
    const context = { originActor: actor, actor, originToken: own, target: own, item, notes: [], moves: [] };
    const { applyRiderList } = await import("../riders/apply.mjs");
    await applyLeap({ apply: { type: "leap", distance: leapFeet(speed, unstable ? spec.unstableExtra ?? 10 : 0) } }, context, applyRiderList);
    const to = own.document._source;
    // The construct Leaps the same way.
    await it.document.update({ x: it.document._source.x + (to.x - from.x), y: it.document._source.y + (to.y - from.y), elevation: (Number(it.document._source.elevation) || 0) + ((Number(to.elevation) || 0) - from.elevation) }, { animate: false });
    if (when === "end") await strikes(actor, construct);
    // "this uses your companion's actions for the turn".
    await construct.setFlag(LIB_ID, "commanded", { turn: turnKey(), actions: 0 });
    if (context.notes.length) await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: context.notes.map((n) => `<p>${n}</p>`).join("") });
}

export const DuoKick = {
    register() {
        CastPipeline.before("the construct beside you", 6, before, { doors: ["action", "feat"] });
        CastPipeline.after("a leap together, Striking", 41, after, { doors: ["action", "feat"] });
    },
};
