import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";
import { levelDC } from "../lib/level-dc.mjs";
import { choicesFor, regrant, selectionOf } from "../lib/regrant.mjs";
import { constructOf, Dependents } from "../dependents/index.mjs";
import { Mortar, mortarOf } from "../dependents/mortar.mjs";

/**
 * Reconfigure (1.8.0). "You can attempt to change the modifications on your innovation by spending 1 day of downtime
 * tinkering with it and attempting a Crafting check, with a high DC for your level. On a success, you can change one
 * modification you've chosen for your innovation to a different modification of the same kind (initial, breakthrough, or
 * revolutionary). If you have any modification feats, on a successful check you can choose to instead retrain a
 * modification feat to a different modification feat." *Offensive Boost*: "You can spend downtime to switch to a different
 * boost in the same way." *Complete Reconfiguration*: "you can swap any number of modifications, swap your offensive boost,
 * or retrain any number of modification feats, rather than one."
 *
 * `reconfigures: "one" | "all"` gives the holder a Reconfigure downtime action. On a success the inventor picks what to
 * change — a modification pf2e chose (its own `ChoiceSet`, asked again: the same kind only), a construct's or a light
 * mortar's modification slot (asked again), the offensive boost, or a modification feat (retrained to another the
 * character could take at that level) — once, or each in turn with Complete Reconfiguration.
 */

const ACTION = "reconfigureAction";
const FLAGS = { initialModification: "Initial", breakthroughModification: "Breakthrough", revolutionaryModification: "Revolutionary", offensiveBoostDamage: "Boost" };
const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;
const say = (actor, key, data = {}) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t(key, data)}</p>` });

/** The mode the holder's items give: "all" beats "one". Pure. */
export function reconfigureMode(modes) {
    return modes.includes("all") ? "all" : modes.includes("one") ? "one" : null;
}

const modeOf = (actor) => reconfigureMode(actor.items.map((item) => configOf(item, "reconfigures")).filter(Boolean));

const nameOf = (value) => (typeof value === "string" && /^(Compendium|Item)\./.test(value) ? fromUuidSync(value)?.name ?? value : String(value ?? ""));

/** Everything a Reconfigure may change, as it stands. */
function changeable(actor) {
    const entries = [];
    for (const item of actor.items) {
        for (const [flag, kind] of Object.entries(FLAGS)) {
            const value = selectionOf(item, flag);
            if (!value || !(item.rules ?? []).some((rule) => rule.key === "ChoiceSet" && rule.flag === flag)) continue;
            entries.push({ type: "choice", item, flag, label: `${t(`Reconfigure.${kind}`)}: ${nameOf(value)}` });
        }
    }
    const construct = constructOf(actor);
    for (const [slot, slug] of Object.entries(construct?.getFlag(LIB_ID, "dependent")?.slots ?? {})) {
        entries.push({ type: "construct", slot, label: `${t("Reconfigure.Construct")} (${slot}): ${slug}` });
    }
    const mortar = mortarOf(actor);
    for (const [slot, slug] of Object.entries(mortar?.getFlag(LIB_ID, "mortarSlots") ?? {})) {
        entries.push({ type: "mortar", slot, label: `${t("Reconfigure.Mortar")} (${slot}): ${t(`MortarMod.${slug}.Name`)}` });
    }
    for (const feat of actor.itemTypes.feat.filter((f) => f.system.traits?.value?.includes("modification") && f.category === "class")) {
        entries.push({ type: "feat", item: feat, label: `${t("Reconfigure.Feat")}: ${feat.name}` });
    }
    return entries;
}

async function pick(title, options, keep = false) {
    const rows = [...(keep ? [`<option value="">${t("Reconfigure.Keep")}</option>`] : []), ...options.map((o, i) => `<option value="${i}">${o.label}</option>`)].join("");
    const answer = await foundry.applications.api.DialogV2.prompt({
        window: { title },
        content: `<select name="pick">${rows}</select>`,
        ok: { label: t("Reconfigure.Choose"), callback: (_event, button) => button.form.elements.pick.value },
        rejectClose: false,
    });
    return answer === null || answer === undefined || answer === "" ? null : options[Number(answer)] ?? null;
}

/** Modification feats the character could take in place of `feat`: inventor class feats with the trait, at its level or lower. */
async function featChoices(actor, feat) {
    const pack = game.packs.get("pf2e.feats-srd");
    const index = await pack.getIndex({ fields: ["system.slug", "system.traits.value", "system.level.value", "system.category"] });
    const owned = new Set(actor.itemTypes.feat.map((f) => f.slug));
    return index.filter((row) => row.system.category === "class" && (row.system.traits?.value ?? []).includes("modification")
        && (row.system.traits?.value ?? []).includes("inventor") && (row.system.level?.value ?? 99) <= feat.level && !owned.has(row.system.slug))
        .map((row) => ({ value: row.uuid ?? `Compendium.pf2e.feats-srd.Item.${row._id}`, label: row.name }));
}

async function change(actor, entry) {
    if (entry.type === "choice") {
        // "To a different modification": not the one it is, nor one the innovation already has.
        const current = selectionOf(entry.item, entry.flag);
        const offered = (await choicesFor(entry.item, entry.flag)).filter((choice) => choice.value !== current
            && !actor.items.some((owned) => owned.sourceId && owned.sourceId === choice.value));
        const chosen = await pick(entry.label, offered);
        if (!chosen) return false;
        await regrant(entry.item, entry.flag, chosen.value);
        await say(actor, "Reconfigure.Changed", { from: entry.label, to: chosen.label });
        return true;
    }
    if (entry.type === "construct") {
        const construct = constructOf(actor);
        await construct.update({ [`flags.${LIB_ID}.dependent.slots.-=${entry.slot}`]: null });
        await Dependents.sync(actor);
        return true;
    }
    if (entry.type === "mortar") {
        await mortarOf(actor).update({ [`flags.${LIB_ID}.mortarSlots.-=${entry.slot}`]: null });
        await Mortar.sync(actor);
        return true;
    }
    if (entry.type === "feat") {
        const chosen = await pick(entry.label, await featChoices(actor, entry.item));
        if (!chosen) return false;
        const source = (await fromUuid(chosen.value))?.toObject();
        if (!source) return false;
        source.system.location = entry.item.system.location ?? null;
        await entry.item.delete();
        await actor.createEmbeddedDocuments("Item", [source]);
        await say(actor, "Reconfigure.Changed", { from: entry.label, to: chosen.label });
        return true;
    }
    return false;
}

/** The innovation kind a modification was made for, from its tags (`weapon-innovation-modification`), or null. Pure. */
export function modificationKind(tags) {
    const tag = (tags ?? []).find((value) => /-innovation-modification$/.test(value));
    return tag ? tag.replace(/-modification$/, "") : null;
}

/**
 * Every choice offered in turn, kept unless changed — *Complete Reconfiguration*, and *Infinite Invention*'s preparations.
 * A modification made for another kind of innovation than the one now held cannot be kept: it is changed, not asked about.
 */
export async function reconfigureEach(actor) {
    const held = actor.items.map((item) => item.slug);
    for (const entry of changeable(actor)) {
        const granted = entry.type === "choice" ? actor.items.get(entry.item.flags?.pf2e?.itemGrants?.[entry.flag]?.id) : null;
        const kind = modificationKind(granted?.system?.traits?.otherTags);
        // pf2e takes back a grant whose predicate stops holding (a weapon modification, once the innovation is armor), and
        // leaves the answer standing with nothing granted: that choice is made again too.
        const isItemChoice = entry.type === "choice" && entry.flag !== "offensiveBoostDamage";
        const mustChange = (!!kind && !held.includes(kind)) || (isItemChoice && !granted);
        const answer = mustChange || (await pick(entry.label, [{ label: t("Reconfigure.ChangeIt") }], true));
        if (answer) await change(actor, entry);
    }
}

async function reconfigure(actor) {
    const mode = modeOf(actor);
    if (!mode) return false;
    const roll = await actor.skills?.crafting?.roll({
        dc: { value: levelDC(actor.level, { difficulty: "hard" }) },
        extraRollOptions: ["action:reconfigure"],
        traits: ["downtime"],
        title: t("Reconfigure.Title"),
        skipDialog: true,
    });
    if (typeof roll?.degreeOfSuccess !== "number") return false;
    if (roll.degreeOfSuccess < 2) {
        await say(actor, "Reconfigure.Failed", { actor: actor.name });
        return true;
    }
    const entries = changeable(actor);
    if (mode === "one") {
        const entry = await pick(t("Reconfigure.WhichOne"), entries);
        if (entry) await change(actor, entry);
        return true;
    }
    // *Complete Reconfiguration*: each in turn, kept unless changed.
    await reconfigureEach(actor);
    return true;
}

async function sync(actor) {
    if (!isActiveGM() || !actor?.isOfType?.("character")) return;
    const holds = !!modeOf(actor);
    const granted = actor.itemTypes.action.filter((item) => item.getFlag(LIB_ID, ACTION));
    if (holds && granted.length === 0) {
        await actor.createEmbeddedDocuments("Item", [{
            type: "action",
            name: t("Reconfigure.Title"),
            img: "icons/tools/hand/screwdriver-steel-grey.webp",
            system: { actionType: { value: "passive" }, actions: { value: null }, traits: { value: ["downtime", "manipulate"], rarity: "common" },
                description: { value: `<p>${t("Reconfigure.Text")}</p>` } },
            flags: { [LIB_ID]: { [ACTION]: true } },
        }]);
    } else if (!holds && granted.length) {
        await actor.deleteEmbeddedDocuments("Item", granted.map((item) => item.id));
    }
}

export const Reconfigure = {
    register() {
        CastPipeline.before("Reconfigure", 3, async (item) => {
            if (!item?.getFlag?.(LIB_ID, ACTION)) return true;
            await reconfigure(item.actor);
            return false;
        }, { doors: ["action"] });
    },

    registerHooks() {
        Hooks.on("createItem", (item) => sync(item.parent));
        Hooks.on("deleteItem", (item) => {
            if (!item.getFlag?.(LIB_ID, ACTION)) sync(item.parent);
        });
        Hooks.once("ready", async () => {
            for (const actor of game.actors ?? []) await sync(actor);
        });
    },
};
