import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { Relay } from "../riders/relay.mjs";
import { bearing } from "./charge.mjs";

/**
 * An emanation centred on a charge (1.9.0). *Seneschal Witch Dedication*: "When you cast or Sustain manifest will, as long as
 * your charge is within 30 feet, you can choose to center the spell's emanation on your charge instead of yourself."
 *
 * `centersOnCharge: { spell, within, effect }` — `spell` the slug of the sustained effect the cast leaves (the spell's own),
 * `effect` the compendium UUID of the aura effect it puts on the caster. On the cast and on each Sustain, with a charge
 * within `within` feet, the caster's owner is asked where the emanation stands; the aura effect is moved there (kept tied to
 * the caster's spell, so it still ends with it) or back to the caster.
 */
export const KEY = "centersOnCharge";
const RELAY = "centersOnChargeMove";
const SUSTAIN = "sustain";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Which creatures may hold the emanation: the caster, and each charge within reach. Pure over distances in feet. */
export function centres({ charges, within }) {
    return charges.filter((charge) => charge.feet !== null && charge.feet <= Number(within));
}

function specOf(actor) {
    for (const item of actor?.items ?? []) {
        const spec = configOf(item, KEY);
        if (spec) return spec;
    }
    return null;
}

function feetBetween(a, b) {
    if (!a || !b || a.parent !== b.parent) return null;
    if (a.object && b.object && typeof a.object.distanceTo === "function") return a.object.distanceTo(b.object);
    return bearing({ x: a.x, y: a.y }, { x: b.x, y: b.y }, a.parent.grid.size, a.parent.grid.distance).feet;
}

/** The aura effect cast by this caster, wherever it stands now. */
function auraOf(caster, spec) {
    const actors = new Set([caster, ...(caster.getFlag(LIB_ID, "charges") ?? []).map((uuid) => fromUuidSync(uuid)).filter(Boolean)]);
    for (const actor of actors) {
        const found = actor.itemTypes?.effect?.find((e) => e.sourceId === spec.effect
            && (actor === caster || e.flags?.[LIB_ID]?.withEffect?.actorUuid === caster.uuid));
        if (found) return found;
    }
    return null;
}

async function move(effect, toUuid) {
    const to = await fromUuid(toUuid);
    if (!to || to === effect.actor) return;
    const source = effect.toObject();
    delete source._id;
    if (to.isOwner) await to.createEmbeddedDocuments("Item", [source]);
    else await Relay.request({ action: RELAY, toUuid, source });
    if (effect.actor.isOwner) await effect.delete();
    else await Relay.request({ action: RELAY, deleteUuid: effect.uuid });
}

async function offer(caster, spec) {
    let aura = auraOf(caster, spec);
    for (let tries = 0; !aura && tries < 20; tries++) {
        await wait(250);
        aura = auraOf(caster, spec);
    }
    if (!aura) return;
    const own = caster.getActiveTokens(true, true)[0];
    const charges = (caster.getFlag(LIB_ID, "charges") ?? []).map((uuid) => {
        const actor = fromUuidSync(uuid);
        return { uuid, name: actor?.name ?? "?", feet: feetBetween(own, actor?.getActiveTokens?.(true, true)[0]) };
    });
    const reachable = centres({ charges, within: spec.within ?? 30 });
    if (reachable.length === 0) {
        if (aura.actor !== caster) await move(aura, caster.uuid);
        return;
    }
    const options = [{ uuid: caster.uuid, name: t("CentersOnCharge.Self") }, ...reachable]
        .map((c, i) => `<label style="display:block"><input type="radio" name="centre" value="${c.uuid}"${c.uuid === aura.actor.uuid || (i === 0 && aura.actor === caster) ? " checked" : ""}> ${c.name}</label>`).join("");
    const choice = await foundry.applications.api.DialogV2.prompt({
        window: { title: t("CentersOnCharge.Title", { name: aura.name }) },
        content: `<p>${t("CentersOnCharge.Ask")}</p>${options}`,
        ok: { callback: (_event, button) => button.form.querySelector('input[name="centre"]:checked')?.value ?? null },
        rejectClose: false,
    });
    if (choice && choice !== aura.actor.uuid) await move(aura, choice);
}

export const ChargeAura = {
    register() {
        CastPipeline.after("an emanation centred on a charge", 74, async (_cast, item) => {
            const caster = item?.actor;
            const spec = specOf(caster);
            if (!spec) return;
            const sustained = item.getFlag?.(LIB_ID, SUSTAIN);
            const isCast = item.type === "spell" && item.slug === spec.spell;
            const sustainedSlug = sustained ? (caster.items.get(sustained.effectId ?? "")?.slug ?? fromUuidSync(sustained.spellUuid ?? "")?.slug) : null;
            const isSustain = Boolean(sustained) && sustainedSlug === spec.spell;
            if (!isCast && !isSustain) return;
            offer(caster, spec).catch((error) => console.error("Isaac's PF2e Automation | an emanation on a charge", error));
        }, { doors: ["spell", "action"] });
    },
    registerHooks() {
        Relay.register(RELAY, async ({ toUuid, source, deleteUuid }) => {
            if (deleteUuid) return (await fromUuid(deleteUuid))?.delete();
            const to = await fromUuid(toUuid);
            if (to && source) await to.createEmbeddedDocuments("Item", [source]);
        });
    },
};
