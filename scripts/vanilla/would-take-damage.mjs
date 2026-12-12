import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { DamageBus } from "../lib/damage-bus.mjs";
import { looksAbleToReact } from "../riders/reactions.mjs";
import { unmetRequirement } from "./trait-requires.mjs";
import { forbiddenTrait, preAnswer } from "./arms-strike.mjs";

/**
 * "Trigger: You would take damage" (1.8.0). pf2e can only offer such a reaction from the card, after the damage has
 * landed — too late for *Negate Damage*'s "reduce the damage you would take by 15", or for *Geobukseon Retaliation*'s
 * resistance to count against the blow that set it off.
 *
 * `wouldTakeDamage: { reduce, reduceWith, selfEffect, inUse }` on an item its holder owns. As damage is about to be
 * applied to the holder, its owner is asked (through a query when another user owns it). Taken:
 *
 *  - `selfEffect: true` puts the item's own pf2e self-effect on the holder **before** the damage, so its resistance
 *    counts against it;
 *  - `reduce` lowers the damage by that much — `reduceWith` instead when the item's `traitChoice` was answered "with"
 *    (*Negate Damage*'s unstable 50). The reduction is lent as temporary Hit Points and taken back afterwards, so it
 *    comes off the damage after resistances, as "the damage you would take" does;
 *  - once the damage has landed the item's use is posted, its trait choice already answered, so the use's riders — the
 *    Unstable check, an emanation's damage — run as for any other use.
 *
 * `inUse` names the actor path of an item id (`flags.pf2e.innovationId`) that must be worn or held for the reaction to
 * be offered at all ("Your armor innovation activates various devices"). Its reaction is spent until the holder's next
 * turn starts, in an encounter.
 */

const QUERY = `${LIB_ID}.wouldTakeDamage`;
const SPENT = "reactionSpent";

/** The damage about to land, as a number, or 0 when it is healing or unknown. */
export function pendingAmount(params) {
    const damage = params?.damage;
    const total = typeof damage === "number" ? damage : Number(damage?.total);
    return Number.isFinite(total) && total > 0 ? total : 0;
}

/** Temporary Hit Points to restore after a reduction lent as `reduce` was used: what the reduction did not absorb. */
export function restoredTemp(originalTemp, leftTemp) {
    return Math.max(0, Math.min(originalTemp, leftTemp));
}

/** Whether the holder's reaction was spent in this encounter and has not come back yet. */
export function reactionSpent(actor) {
    const mark = actor.getFlag(LIB_ID, SPENT);
    return !!(mark && game.combat?.started && mark === game.combat.id);
}

/**
 * Lend `reduce` temporary Hit Points for one blow, and return a function giving back what the blow left of them. The
 * actor applying damage may be a copy — a chat card's apply button hands `applyDamage` one — so the loan is written to the
 * document itself and into the copy, which pf2e reads and writes back from.
 */
async function lendTemp(actor, reduce) {
    if (!(reduce > 0)) return async () => {};
    const real = fromUuidSync(actor.uuid) ?? actor;
    const originalTemp = Number(real.system.attributes.hp.temp) || 0;
    await real.update({ "system.attributes.hp.temp": originalTemp + reduce });
    if (real !== actor) {
        actor.updateSource({ "system.attributes.hp.temp": originalTemp + reduce });
        actor.reset();
    }
    return async () => {
        const left = Number(real.system.attributes.hp.temp) || 0;
        await real.update({ "system.attributes.hp.temp": restoredTemp(originalTemp, left) });
    };
}

/** The choices the holder may make: `without`, and `with` when the trait is open to it. */
async function offered(item, spec) {
    const actor = item.actor;
    if (spec.inUse) {
        const id = foundry.utils.getProperty(actor, spec.inUse);
        if (id && !actor.items.get(id)?.isEquipped) return [];
    }
    if (unmetRequirement(actor, item)) return [];
    // A trait the item already has and the holder may not use now — *Geobukseon Retaliation* is unstable, and refused in
    // an Unstable lockout.
    for (const trait of item.system?.traits?.value ?? []) {
        if (await forbiddenTrait(actor, trait)) return [];
    }
    const choice = configOf(item, "traitChoice");
    if (!choice?.trait) return ["take"];
    const closed = await forbiddenTrait(actor, choice.trait);
    return closed ? ["without"] : ["without", "with"];
}

/** Ask, on this client. `data`: `{ actorName, itemName, amount, choices, labels, question? }` → the choice, or null. */
export async function askHere(data) {
    const buttons = [
        ...data.choices.map((choice) => ({ action: choice, label: data.labels[choice] })),
        { action: "decline", label: data.declineLabel ?? t("WouldTakeDamage.Decline") },
    ];
    const answer = await foundry.applications.api.DialogV2.wait({
        window: { title: data.itemName },
        content: `<p>${data.question ?? t("WouldTakeDamage.Question", { actor: data.actorName, amount: data.amount, item: data.itemName })}</p>`,
        buttons,
        rejectClose: false,
    });
    return data.choices.includes(answer) ? answer : null;
}

/** Ask the holder's owner: a player online who owns it, else whoever is applying the damage. */
export async function askOwner(actor, data) {
    const owner = game.users.find((user) => user.active && !user.isGM && actor.testUserPermission(user, "OWNER"));
    if (!owner || owner.isSelf) return askHere(data);
    try {
        return await owner.query(QUERY, data, { timeout: 60_000 });
    } catch {
        return null;
    }
}

/**
 * `forFamiliar: true` (1.9.0) — *Phase Familiar*: "Trigger Your familiar would take damage." Damage about to land on a
 * familiar is put to its master's owner; taken, the master's reaction is spent, the familiar's damage is `reduce` lower
 * (`reducePerRank` more for each rank above 1 the item is cast at), immune to `immuneTo` for that damage alone, and the
 * item is used after — a spell through its entry, its Focus Point spent there.
 */
async function interruptForFamiliar(familiar, params, amount) {
    const master = familiar.master ?? game.actors.get(familiar.system?.master?.id ?? "");
    if (!master || !looksAbleToReact(master) || reactionSpent(master)) return undefined;
    // `takesAll` (1.9.0) — on the familiar's own ability (*Lifelink*): "If your familiar would be reduced to 0 HP by
    // damage … you can take all the damage, and your familiar takes none." With `ifDropping`, only a blow that would drop
    // it is asked about. The blow's damage is emptied for the familiar alone, so what else the blow carries still lands
    // on it; the master takes the same damage.
    const hp = familiar.system.attributes.hp;
    for (const item of familiar.items) {
        const spec = configOf(item, "wouldTakeDamage");
        if (!spec?.takesAll) continue;
        if (spec.ifDropping && amount < (Number(hp.value) || 0) + (Number(hp.temp) || 0)) continue;
        const labels = { take: t("WouldTakeDamage.TakeAll", { actor: master.name }) };
        const answer = await askOwner(master, { actorName: familiar.name, itemName: item.name, amount, choices: ["take"], labels });
        if (answer !== "take") continue;
        await spendReaction(master);
        // The blow itself is emptied — not the familiar's Hit Points padded, which a card's apply button reads from a
        // copy of the actor that never sees the padding.
        params.damage = typeof params.damage === "number" ? 0 : params.damage.alter(0, 0);
        return async () => {
            const token = master.getActiveTokens?.(true, false)?.[0] ?? null;
            await master.applyDamage({ damage: amount, token, item: params.item, rollOptions: params.rollOptions });
            await item.toMessage?.();
        };
    }
    for (const item of master.items) {
        const spec = configOf(item, "wouldTakeDamage");
        if (!spec?.forFamiliar) continue;
        if (item.type === "spell" && (master.system?.resources?.focus?.value ?? 0) <= 0 && !item.isCantrip) continue;
        const labels = { take: t("WouldTakeDamage.Take", { item: item.name }) };
        const answer = await askOwner(master, { actorName: familiar.name, itemName: item.name, amount, choices: ["take"], labels });
        if (answer !== "take") continue;
        await spendReaction(master);
        const rank = Number(item.rank ?? 1) || 1;
        const reduce = (Number(spec.reduce) || 0) + (Number(spec.reducePerRank) || 0) * Math.max(0, rank - 1);
        const giveBack = await lendTemp(familiar, reduce);
        // `immuneTo` (1.9.0): immunities against this damage alone — "and is immune to precision damage".
        const [shield] = spec.immuneTo?.length ? await familiar.createEmbeddedDocuments("Item", [{
            type: "effect", name: item.name, img: item.img,
            system: { rules: spec.immuneTo.map((type) => ({ key: "Immunity", type })), duration: { value: -1, unit: "unlimited", expiry: null, sustained: false } },
        }]) : [];
        return async () => {
            if (shield) await shield.delete().catch(() => null);
            await giveBack();
            setTimeout(() => void (item.type === "spell" ? item.spellcasting?.cast(item, { message: true }) : game.pf2e.rollItemMacro(item.uuid)), 0);
        };
    }
    return undefined;
}

async function interrupt(actor, params) {
    const amount = pendingAmount(params);
    if (amount && actor?.type === "familiar") return interruptForFamiliar(actor, params, amount);
    if (!amount || !looksAbleToReact(actor) || reactionSpent(actor)) return undefined;
    for (const item of actor.items) {
        const spec = configOf(item, "wouldTakeDamage");
        if (!spec || spec.forFamiliar) continue;
        const choices = await offered(item, spec);
        if (!choices.length) continue;
        const traitChoice = configOf(item, "traitChoice");
        const labels = {
            take: t("WouldTakeDamage.Take", { item: item.name }),
            without: game.i18n.localize(traitChoice?.without ?? "") || t("WouldTakeDamage.Take", { item: item.name }),
            with: game.i18n.localize(traitChoice?.with ?? "") || t("WouldTakeDamage.Take", { item: item.name }),
        };
        const answer = await askOwner(actor, { actorName: actor.name, itemName: item.name, amount, choices, labels });
        if (!answer) continue;
        return take(actor, item, spec, answer);
    }
    return undefined;
}

/** Spend the holder's reaction until its next turn starts — in an encounter; out of one nothing is counted. */
export async function spendReaction(actor) {
    if (game.combat?.started) await actor.setFlag(LIB_ID, SPENT, game.combat.id);
}

async function take(actor, item, spec, answer) {
    await spendReaction(actor);
    if (answer !== "take") preAnswer(item, answer);

    if (spec.selfEffect && item.system?.selfEffect?.uuid) {
        const effect = await fromUuid(item.system.selfEffect.uuid);
        if (effect) {
            const source = foundry.utils.deepClone(effect.toObject());
            source.system.context = { origin: { actor: actor.uuid, item: item.uuid }, target: null, roll: null };
            await actor.createEmbeddedDocuments("Item", [source]);
        }
    }

    const reduce = Number(answer === "with" ? spec.reduceWith ?? spec.reduce : spec.reduce) || 0;
    const giveBack = await lendTemp(actor, reduce);

    return async () => {
        await giveBack();
        // The use itself, once the damage is in: its riders (the Unstable check, an emanation) as for any use.
        setTimeout(() => void game.pf2e.rollItemMacro(item.uuid), 0);
    };
}

export const WouldTakeDamage = {
    register() {
        DamageBus.interrupt("a reaction to damage about to land", 10, interrupt);
    },

    registerHooks() {
        CONFIG.queries ??= {};
        CONFIG.queries[QUERY] = (data) => askHere(data);
        Hooks.on("pf2e.startTurn", async (combatant) => {
            const actor = combatant?.actor;
            if (actor?.isOwner && actor.getFlag(LIB_ID, SPENT) && game.user === (game.users.activeGM ?? game.user)) {
                await actor.unsetFlag(LIB_ID, SPENT);
            }
        });
    },
};
