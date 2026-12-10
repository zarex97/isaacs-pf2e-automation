import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { Relay } from "../riders/relay.mjs";

/**
 * An effect shared with allies chosen at daily preparations (`sharesEffect`, 1.8.0). *Ubiquitous Overdrive*: "During your
 * daily preparations, select up to six willing allies. Whenever you Overdrive, you grant the benefits of your overdrive to
 * any of these allies you choose who are within 30 feet of you. The allies don't gain the increased damage from expert,
 * master, or legendary overdrive."
 *
 * `sharesEffect: { effect, allies, within, when, substitutions }` on an item its holder owns:
 *
 *  - at a night's rest (`pf2e.restForTheNight`) the holder chooses up to `allies` creatures on the scene who are its
 *    allies, recorded on the item;
 *  - when an effect with the slug `effect` lands on the holder and its ChoiceSet answers are among `when` (`{ baseDamage:
 *    ["success", "critical-success"] }`), the recorded allies within `within` feet are offered, and each one chosen gets a
 *    copy — its origin still the holder, each `substitutions` entry (`{ path, value }`) written over it — that ends when
 *    the holder's effect ends (`withEffect`).
 */

const SHARED = "sharedWith";
const FROM = "sharedFrom";
const RELAY = "sharesEffect";

/** Whether an effect's ChoiceSet answers meet `when`. Pure. */
export function answersMeet(selections, when) {
    return Object.entries(when ?? {}).every(([flag, allowed]) => (Array.isArray(allowed) ? allowed : [allowed]).includes(selections?.[flag]));
}

const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;
const tokenOf = (actor) => actor?.getActiveTokens?.(true, false).find((t) => t.document?.parent === canvas?.scene) ?? null;

function checkboxes(rows) {
    return rows.map(([uuid, name, checked]) => `<label style="display:block"><input type="checkbox" name="pick" value="${uuid}"${checked ? " checked" : ""}> ${foundry.utils.escapeHTML(name)}</label>`).join("");
}

async function pick(title, question, rows, max) {
    if (!rows.length) return null;
    return foundry.applications.api.DialogV2.prompt({
        window: { title },
        content: `<p>${question}</p>${checkboxes(rows)}`,
        ok: { label: t("SharesEffect.Choose"), callback: (_event, button) => [...button.form.querySelectorAll("input[name=pick]:checked")].map((input) => input.value).slice(0, max) },
        rejectClose: false,
    });
}

/** The allies on the scene a holder may choose: other creatures it counts as allies. */
function candidates(actor) {
    return (canvas?.scene?.tokens ?? [])
        .map((token) => token.actor)
        .filter((other, i, all) => other && other !== actor && all.indexOf(other) === i && actor.isAllyOf?.(other));
}

async function prepare(actor) {
    if (!isActiveGM() || !actor?.isOfType?.("character")) return;
    for (const item of actor.items) {
        const spec = configOf(item, "sharesEffect");
        if (!spec) continue;
        const max = Number(spec.allies) || 1;
        const rows = candidates(actor).map((ally) => [ally.uuid, ally.name, false]);
        const chosen = await pick(item.name, t("SharesEffect.Prepare", { name: item.name, count: max }), rows, max);
        if (chosen) await item.setFlag(LIB_ID, SHARED, chosen);
    }
}

async function share(effect, userId) {
    const actor = effect.actor;
    if (effect.type !== "effect" || !actor || userId !== game.user.id || effect.flags?.[LIB_ID]?.[FROM]) return;
    for (const item of actor.items) {
        const spec = configOf(item, "sharesEffect");
        if (!spec || spec.effect !== effect.slug) continue;
        if (!answersMeet(effect.flags?.pf2e?.rulesSelections, spec.when)) continue;
        const origin = tokenOf(actor);
        const recorded = item.getFlag(LIB_ID, SHARED) ?? [];
        const rows = [];
        for (const uuid of recorded) {
            const ally = await fromUuid(uuid);
            const there = tokenOf(ally);
            if (!ally || !origin || !there) continue;
            const feet = canvas.grid.measurePath([origin.center, there.center]).distance;
            if (feet <= (Number(spec.within) || Infinity)) rows.push([uuid, ally.name, true]);
        }
        const chosen = await pick(item.name, t("SharesEffect.Grant", { name: item.name, effect: effect.name }), rows, rows.length);
        for (const uuid of chosen ?? []) {
            const ally = await fromUuid(uuid);
            if (!ally) continue;
            const source = effect.toObject();
            delete source._id;
            for (const { path, value } of spec.substitutions ?? []) foundry.utils.setProperty(source, path, value);
            source.flags = foundry.utils.mergeObject(source.flags ?? {}, {
                [LIB_ID]: { [FROM]: actor.uuid, withEffect: { slug: effect.slug, actorUuid: actor.uuid } },
            });
            // A player sharing with an ally they do not own: the GM creates it.
            if (ally.isOwner) await ally.createEmbeddedDocuments("Item", [source]);
            else await Relay.request({ action: RELAY, allyUuid: uuid, source });
        }
    }
}

export const SharesEffect = {
    registerHooks() {
        Relay.register(RELAY, async ({ allyUuid, source }) => {
            const ally = await fromUuid(allyUuid);
            if (ally && source) await ally.createEmbeddedDocuments("Item", [source]);
        });
        Hooks.on("pf2e.restForTheNight", (actor) => prepare(actor));
        Hooks.on("createItem", (item, _options, userId) => void share(item, userId));
    },
};
