import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { AreaTargeting } from "../targeting/index.mjs";

/**
 * A charge (1.9.0). *Witch's Charge*: "During your daily preparations, you can designate one willing creature as your
 * charge. You are always aware of your charge's direction from you, its distance from you, and any conditions affecting
 * it … These effects persist until your next daily preparations." *Witch's Communion*: "a number of charges equal to your
 * Intelligence modifier".
 *
 * `designatesCharge: { count }` — `count` a number, or `"int"` for the holder's Intelligence modifier; the most any item
 * the holder carries allows. At the night's rest the owner is asked for that many creatures on the scene, the old ones
 * forgotten, and the answer is kept on the holder. The holder is given *Sense your Charge*, a free action that whispers its
 * owners each charge's direction, distance and conditions, on any scene. `excludes: ["familiar", "minion"]` — creatures the
 * holder may not choose (a familiar is known by its actor type: pf2e gives it no traits).
 */
export const KEY = "designatesCharge";
const FLAG = "charges";
const SENSE_FLAG = "senseCharge";
const EVER = "everCharges";

/** Has this creature ever been the holder's charge? Pure over the ledger. */
export function everCharge(ledger, uuid) {
    return Array.isArray(ledger) && ledger.includes(uuid);
}

const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;

/** How many charges the holder's items allow. */
export function chargeCount(actor) {
    let best = 0;
    for (const item of actor?.items ?? []) {
        const spec = configOf(item, KEY);
        if (!spec) continue;
        const n = spec.count === "int" ? Math.max(1, actor.abilities?.int?.mod ?? 1) : Number(spec.count ?? 1) || 1;
        best = Math.max(best, n);
    }
    return best;
}

/** What the holder may not choose: the union of its items' `excludes` (*Seneschal Witch Dedication*: familiar, minion). */
export function chargeExclusions(actor) {
    return new Set([...(actor?.items ?? [])].flatMap((item) => configOf(item, KEY)?.excludes ?? []));
}

/** May this creature be one of the holder's charges? Pure over its type and traits. */
export function mayBeCharge({ type, traits = [] }, excludes) {
    if (excludes.has("familiar") && type === "familiar") return false;
    if (excludes.has("minion") && traits.includes("minion")) return false;
    return true;
}

const traitsOf = (actor) => [...(actor?.traits ?? actor?.system?.traits?.value ?? [])];

/** The compass direction and distance in feet from one point to another. Pure. */
export function bearing(from, to, gridSize = 100, gridDistance = 5) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const feet = Math.round((Math.hypot(dx, dy) / gridSize) * gridDistance);
    const names = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    return { feet, direction: names[((Math.round(angle / 45) % 8) + 8) % 8] };
}

/** Feet between two token documents on one scene, or null. */
export function feetBetween(a, b) {
    if (!a || !b || a.parent !== b.parent) return null;
    if (a.object && b.object && typeof a.object.distanceTo === "function") return a.object.distanceTo(b.object);
    return bearing({ x: a.x, y: a.y }, { x: b.x, y: b.y }, a.parent.grid.size, a.parent.grid.distance).feet;
}

/** The holder's charges whose token is within `feet` of its own, nearest first: `[{ actor, token, feet }]`. */
export function chargesWithin(actor, feet) {
    const own = actor?.getActiveTokens?.(true, true)[0];
    return (actor?.getFlag?.(LIB_ID, FLAG) ?? []).map((uuid) => {
        const charge = fromUuidSync(uuid);
        const token = charge?.getActiveTokens?.(true, true)[0] ?? null;
        return { actor: charge, token, feet: feetBetween(own, token) };
    }).filter((c) => c.feet !== null && c.feet <= Number(feet)).sort((a, b) => a.feet - b.feet);
}

async function designate(actor) {
    const count = chargeCount(actor);
    if (!count || !isActiveGM()) return;
    const excludes = chargeExclusions(actor);
    const tokens = (canvas.scene?.tokens ?? []).filter((token) => token.actor && token.actor !== actor
        && mayBeCharge({ type: token.actor.type, traits: traitsOf(token.actor) }, excludes));
    const allowed = new Set(tokens.map((token) => token.actor.uuid));
    const boxes = tokens.map((token) => `<label style="display:block"><input type="checkbox" name="pick" value="${token.actor.uuid}"> ${token.name}</label>`).join("");
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: t("Charge.Title", { actor: actor.name }) },
        content: `<p>${t("Charge.Ask", { count })}</p><div style="max-height:400px;overflow:auto">${boxes}</div>`,
        ok: { callback: (_event, button) => [...button.form.querySelectorAll('input[name="pick"]:checked')].map((input) => input.value) },
        rejectClose: false,
    });
    const charges = [...new Set(picked ?? [])].filter((uuid) => allowed.has(uuid)).slice(0, count);
    await actor.setFlag(LIB_ID, FLAG, charges);
    // Every creature it has ever named, for *Patron's Whisper*'s "if they have ever been your charge".
    await actor.setFlag(LIB_ID, EVER, [...new Set([...(actor.getFlag(LIB_ID, EVER) ?? []), ...charges])]);
    if ((picked ?? []).length > count) ui.notifications?.warn(t("Charge.TooMany", { count }));
    await grantSense(actor);
}

async function grantSense(actor) {
    if (actor.itemTypes.action.some((item) => item.getFlag(LIB_ID, SENSE_FLAG))) return;
    await actor.createEmbeddedDocuments("Item", [{
        type: "action",
        name: t("Charge.Sense"),
        img: "icons/magic/perception/eye-ringed-glow-yellow.webp",
        system: { actionType: { value: "free" }, actions: { value: null }, description: { value: `<p>${t("Charge.SenseText")}</p>` }, traits: { value: [], rarity: "common" } },
        flags: { [LIB_ID]: { [SENSE_FLAG]: true } },
    }]);
}

/** Each charge's direction, distance and conditions, as the holder senses them. */
export function senseCharges(actor) {
    const own = actor.getActiveTokens(true, true)[0];
    return (actor.getFlag(LIB_ID, FLAG) ?? []).map((uuid) => {
        const charge = fromUuidSync(uuid);
        const token = charge?.getActiveTokens?.(true, true)[0];
        const where = own && token && token.parent === own.parent ? bearing({ x: own.x, y: own.y }, { x: token.x, y: token.y }, own.parent.grid.size, own.parent.grid.distance) : null;
        const conditions = (charge?.itemTypes?.condition ?? []).map((c) => c.name).join(", ") || t("Charge.NoConditions");
        return { name: charge?.name ?? "?", where, conditions };
    });
}

export const Charge = {
    register() {
        // `areaTargeting.rangeExempt: "ever-charge"`: a creature that has ever been the caster's charge is out of no range.
        AreaTargeting.registerRangeExemption("a creature that was ever a charge", 50, (item, token) =>
            configOf(item, "areaTargeting")?.rangeExempt === "ever-charge"
            && everCharge(item.actor?.getFlag?.(LIB_ID, EVER), token?.actor?.uuid));
        CastPipeline.after("a charge sensed", 73, async (_cast, item) => {
            if (!item?.getFlag?.(LIB_ID, SENSE_FLAG)) return;
            const actor = item.actor;
            const lines = senseCharges(actor).map((c) => `<li>${t(c.where ? "Charge.Line" : "Charge.LineAway", { name: c.name, feet: c.where?.feet ?? "", direction: c.where?.direction ?? "", conditions: c.conditions })}</li>`).join("");
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), whisper: game.users.filter((u) => actor.testUserPermission(u, "OWNER")).map((u) => u.id), content: `<ul>${lines || `<li>${t("Charge.None")}</li>`}</ul>` });
        }, { doors: ["action"] });
    },
    registerHooks() {
        Hooks.on("pf2e.restForTheNight", (actor) => {
            if (chargeCount(actor)) designate(actor).catch((error) => console.error("Isaac's PF2e Automation | a charge", error));
        });
    },
};
