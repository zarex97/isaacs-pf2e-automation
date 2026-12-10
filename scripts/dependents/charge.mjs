import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { AreaTargeting } from "../targeting/index.mjs";
import { familiarEntryOf } from "./familiar.mjs";
import { Relay } from "../riders/relay.mjs";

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

/**
 * Witches who count as charges without being named (1.9.0). *Patron Reborn*: "An allied witch you can observe who has that
 * patron counts as and gains the benefits of your Witch's Charge feat, even if you did not select them as your charge during
 * your daily preparations." `chargesByPatron: { flag }` — the patron chosen in the holder's `ChoiceSet` of that flag; every
 * allied character on the holder's scene, in its line of sight, carrying a patron of that source.
 */
function patronCharges(actor) {
    const own = actor?.getActiveTokens?.(true, true)[0];
    if (!own) return [];
    const uuids = [];
    for (const item of actor.items) {
        const spec = configOf(item, "chargesByPatron");
        const patron = spec?.flag ? item.flags?.system?.rulesSelections?.[spec.flag] : null;
        if (!patron) continue;
        for (const token of own.parent.tokens) {
            const other = token.actor;
            if (!other || other === actor || !other.isOfType?.("character") || !other.isAllyOf?.(actor)) continue;
            if (!other.items.some((i) => i.sourceId === patron)) continue;
            const blocked = CONFIG.Canvas.polygonBackends?.sight?.testCollision?.(own.object?.center ?? own, token.object?.center ?? token, { type: "sight", mode: "any" });
            if (!blocked) uuids.push(other.uuid);
        }
    }
    return uuids;
}

/** Every creature that is the holder's charge now: those named at the night's rest, and those its patron makes so. */
export function chargeUuids(actor) {
    return [...new Set([...(actor?.getFlag?.(LIB_ID, FLAG) ?? []), ...patronCharges(actor)])];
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
    return chargeUuids(actor).map((uuid) => {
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
    await grantImpart(actor);
}

const LENT = "lentSpellBy";

/** The highest rank of spells the holder can cast: the highest slot of any entry, or half its level rounded up. Pure. */
export function highestRank(slotRanks, level) {
    const ranks = (slotRanks ?? []).filter((r) => Number(r) > 0);
    return ranks.length ? Math.max(...ranks) : Math.max(1, Math.ceil((Number(level) || 1) / 2));
}

/**
 * A spell lent to a charge (1.9.0). *Unstable Patronage*: "When you finish your daily preparations, choose a spell your
 * familiar knows and one of your charges. Once before your next daily preparations, that creature can Cast the Spell as an
 * innate spell; this spell can be of no higher a rank than the highest rank of spells you can cast –2." `lendsSpell:
 * { below }` — after the charges are named at the night's rest, the owner picks a spell from the familiar's entry of rank
 * no higher than the highest − `below`, and a charge; the charge gets it in an innate entry, once, and the spell lent the
 * day before is taken back first.
 */
async function lendSpell(actor) {
    const spec = [...actor.items].map((item) => configOf(item, "lendsSpell")).find(Boolean);
    // Yesterday's loan ends at these preparations, whatever comes next.
    for (const holder of game.actors) {
        const ids = holder.itemTypes.spellcastingEntry.filter((e) => e.getFlag(LIB_ID, LENT) === actor.uuid).map((e) => e.id);
        if (ids.length) await holder.deleteEmbeddedDocuments("Item", ids);
    }
    if (!spec) return;
    const charges = (actor.getFlag(LIB_ID, FLAG) ?? []).map((uuid) => fromUuidSync(uuid)).filter(Boolean);
    const entry = familiarEntryOf(actor);
    if (!charges.length || !entry) return;
    const slotRanks = actor.itemTypes.spellcastingEntry.flatMap((e) => Object.entries(e.system?.slots ?? {})
        .filter(([key, slot]) => key !== "slot0" && slot?.max > 0).map(([key]) => Number(key.slice(4))));
    const cap = highestRank(slotRanks, actor.level) - (Number(spec.below) || 2);
    const spells = actor.itemTypes.spell.filter((s) => s.system?.location?.value === entry.id && !s.isCantrip && s.rank <= cap);
    if (!spells.length) return;
    const spellOptions = spells.map((s) => `<option value="${s.id}">${s.name} (${s.rank})</option>`).join("");
    const chargeOptions = charges.map((c) => `<option value="${c.uuid}">${c.name}</option>`).join("");
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: t("Charge.LendTitle", { actor: actor.name }) },
        content: `<p>${t("Charge.LendAsk", { cap })}</p><select name="spell">${spellOptions}</select><select name="charge">${chargeOptions}</select>`,
        ok: { callback: (_event, button) => ({ spell: button.form.elements.spell.value, charge: button.form.elements.charge.value }) },
        rejectClose: false,
    });
    const spell = picked ? actor.items.get(picked.spell) : null;
    const charge = picked ? await fromUuid(picked.charge) : null;
    if (!spell || !charge) return;
    const tradition = entry.system?.tradition?.value ?? "arcane";
    const [innate] = await charge.createEmbeddedDocuments("Item", [{
        type: "spellcastingEntry",
        name: t("Charge.LentEntry", { actor: actor.name }),
        system: { prepared: { value: "innate" }, tradition: { value: tradition }, ability: { value: "cha" }, proficiency: { value: 1 } },
        flags: { [LIB_ID]: { [LENT]: actor.uuid } },
    }]);
    const source = spell.toObject();
    delete source._id;
    source.system.location = { value: innate.id, uses: { value: 1, max: 1 }, heightenedLevel: spell.rank };
    await charge.createEmbeddedDocuments("Item", [source]);
}

const IMPART = "impartsRitual";

/** An action to give a ritual the holder knows to one of its charges (*Patron Reborn*'s Wish). */
async function grantImpart(actor) {
    for (const item of actor.items) {
        const spec = configOf(item, IMPART);
        if (!spec?.slug || actor.itemTypes.action.some((a) => a.getFlag(LIB_ID, IMPART) === spec.slug)) continue;
        const ritual = actor.itemTypes.spell.find((s) => s.slug === spec.slug);
        await actor.createEmbeddedDocuments("Item", [{
            type: "action", name: t("Charge.Impart", { name: ritual?.name ?? spec.slug }), img: ritual?.img ?? item.img,
            system: { actionType: { value: "passive" }, actions: { value: null }, description: { value: `<p>${t("Charge.ImpartText", { name: ritual?.name ?? spec.slug })}</p>` }, traits: { value: [], rarity: "common" } },
            flags: { [LIB_ID]: { [IMPART]: spec.slug } },
        }]);
    }
}

async function impart(actor, slug) {
    const ritual = actor.itemTypes.spell.find((s) => s.slug === slug);
    const charges = chargeUuids(actor).map((uuid) => fromUuidSync(uuid)).filter((c) => c && !c.itemTypes?.spell?.some((s) => s.slug === slug));
    if (!ritual || !charges.length) { ui.notifications?.warn(t("Charge.ImpartNone", { name: ritual?.name ?? slug })); return; }
    const options = charges.map((c) => `<option value="${c.uuid}">${c.name}</option>`).join("");
    const uuid = await foundry.applications.api.DialogV2.prompt({
        window: { title: t("Charge.Impart", { name: ritual.name }) },
        content: `<select name="charge">${options}</select>`,
        ok: { callback: (_event, button) => button.form.elements.charge.value },
        rejectClose: false,
    });
    const charge = uuid ? await fromUuid(uuid) : null;
    if (!charge) return;
    const source = ritual.toObject();
    delete source._id;
    source.flags = foundry.utils.mergeObject(source.flags ?? {}, { [LIB_ID]: { impartedBy: actor.uuid } });
    if (charge.isOwner) await charge.createEmbeddedDocuments("Item", [source]);
    else await Relay.request({ action: "chargeImpart", uuid, source });
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("Charge.Imparted", { actor: actor.name, name: ritual.name, charge: charge.name })}</p>` });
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
    return chargeUuids(actor).map((uuid) => {
        const charge = fromUuidSync(uuid);
        const token = charge?.getActiveTokens?.(true, true)[0];
        const where = own && token && token.parent === own.parent ? bearing({ x: own.x, y: own.y }, { x: token.x, y: token.y }, own.parent.grid.size, own.parent.grid.distance) : null;
        const conditions = (charge?.itemTypes?.condition ?? []).map((c) => c.name).join(", ") || t("Charge.NoConditions");
        return { name: charge?.name ?? "?", where, conditions };
    });
}

export const Charge = {
    register() {
        CastPipeline.after("a ritual imparted to a charge", 73, async (_cast, item) => {
            const slug = item?.getFlag?.(LIB_ID, IMPART);
            if (slug && item.actor) await impart(item.actor, slug);
        }, { doors: ["action"] });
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
        Relay.register("chargeImpart", async ({ uuid, source }) => {
            const charge = await fromUuid(uuid);
            if (charge && source) await charge.createEmbeddedDocuments("Item", [source]);
        });
        Hooks.on("pf2e.restForTheNight", (actor) => {
            if (!chargeCount(actor)) return;
            designate(actor).then(() => lendSpell(actor)).catch((error) => console.error("Isaac's PF2e Automation | a charge", error));
        });
    },
};
