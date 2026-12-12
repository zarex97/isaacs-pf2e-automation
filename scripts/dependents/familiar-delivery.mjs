import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { AreaTargeting } from "../targeting/index.mjs";
import { askOwner } from "../vanilla/would-take-damage.mjs";
import { shareSpace } from "./familiar-master.mjs";
import { turnKey } from "./familiar.mjs";

/**
 * `deliversTouch: true` (1.9.0) — *Spell Delivery*: "If your familiar is in your space, you can cast a spell with a range of
 * touch, transfer its power to your familiar, and command the familiar to deliver the spell. If you do, the familiar uses its
 * 2 actions for the round to move to a target of your choice and touch that target."
 *
 * Casting a touch spell with the familiar in its master's space asks the master's owner. Taken, a target within the
 * familiar's land Speed and its touch passes the range check; once cast, the familiar's token stands beside the first
 * target and its two actions for the round are spent. A target beyond that reach gets nothing — the card says so, the
 * spell is spent and the familiar stays — and, for a spell whose range this module checks, is refused there.
 */

const delivering = new Map();

/** How far a delivering familiar reaches: one Stride and a touch. Pure. */
export function deliveryReach(speed) {
    return (Number(speed) || 0) + 5;
}

function familiarFor(caster) {
    return game.actors.find((a) => a.type === "familiar" && a.system?.master?.id === caster?.id && a.items.some((i) => configOf(i, "deliversTouch") === true)) ?? null;
}

export const FamiliarDelivery = {
    register() {
        CastPipeline.before("a familiar delivers a touch spell", 9, async (spell) => {
            const caster = spell?.actor;
            delivering.delete(caster?.id);
            if (spell?.type !== "spell" || !/^touch$/i.test(String(spell.system?.range?.value ?? "").trim())) return true;
            const familiar = familiarFor(caster);
            const mine = caster?.getActiveTokens?.(true, true)?.[0];
            const its = familiar?.getActiveTokens?.(true, true)?.[0];
            if (!familiar || !mine || !its || mine.parent !== its.parent || !shareSpace(mine, its) || !((familiar.system.attributes.hp.value ?? 0) > 0)) return true;
            const answer = await askOwner(caster, {
                actorName: caster.name, itemName: spell.name, amount: 0, choices: ["deliver"],
                labels: { deliver: t("Delivery.Take", { familiar: familiar.name }) }, question: t("Delivery.Question", { familiar: familiar.name, spell: spell.name }),
            });
            if (answer === "deliver") delivering.set(caster.id, { spellId: spell.id, familiar, token: its, reach: deliveryReach(familiar.system?.movement?.speeds?.land?.value ?? 25) });
            return true;
        }, { doors: ["spell"] });
        AreaTargeting.registerRangeExemption("a familiar delivering a touch spell", 45, (item, token) => {
            const run = delivering.get(item?.actor?.id);
            if (!run || run.spellId !== item.id || !token) return false;
            const from = run.token.object ?? run.token;
            const to = token.object ?? token;
            return canvas.grid.measurePath([from.center, to.center]).distance <= run.reach;
        });
        CastPipeline.after("a familiar delivers a touch spell", 44, async (_cast, spell) => {
            const run = delivering.get(spell?.actor?.id);
            if (!run) return;
            delivering.delete(spell.actor.id);
            const target = [...game.user.targets][0]?.document;
            const from = run.token.object ?? run.token;
            const reached = !!target && target.parent === run.token.parent
                && canvas.grid.measurePath([from.center, target.object?.center ?? target]).distance <= run.reach;
            if (!reached) {
                // "If it doesn't reach the target to touch it this turn, the spell has no effect": spent all the same.
                await run.familiar.setFlag(LIB_ID, "commanded", { turn: turnKey(run.familiar), actions: 0 });
                await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: run.familiar }), content: `<p>${t("Delivery.NoReach", { familiar: run.familiar.name, spell: spell.name, feet: run.reach })}</p>` });
                return;
            }
            if (target) {
                const grid = target.parent.grid.size;
                const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => ({ x: target.x + dx * grid * (target.width || 1), y: target.y + dy * grid * (target.height || 1) }));
                const free = spots.find((p) => !target.parent.tokens.some((tk) => tk.id !== run.token.id && tk._source.x === p.x && tk._source.y === p.y)) ?? spots[0];
                await run.token.update(free, { animate: false, forcedMovement: true });
            }
            await run.familiar.setFlag(LIB_ID, "commanded", { turn: turnKey(run.familiar), actions: 0 });
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: run.familiar }), content: `<p>${t("Delivery.Done", { familiar: run.familiar.name, spell: spell.name, target: target?.name ?? "" })}</p>` });
        }, { doors: ["spell"] });
    },
};
