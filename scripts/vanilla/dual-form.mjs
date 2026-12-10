import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { choicesFor, regrant, selectionOf } from "../lib/regrant.mjs";

/**
 * A weapon innovation with two configurations (`dualForm`, 1.8.0). *Dual-Form Weapon*: "When you select this feat, choose
 * a level 0 weapon. It must be either a common weapon or another to which you have access. Select a new set of weapon
 * modifications for this new configuration. You can spend two Interact actions to switch your weapon innovation between
 * the two configurations; if you've provided the first and not the second, the weapon is non-functional as it is stranded
 * between states. Your weapon's Bulk is always the greater Bulk of the two configurations. Any runes on your weapon
 * innovation affect the second weapon configuration as long as it would normally qualify for them."
 *
 * `dualForm: true` on the feat; its granted Interact (`grantsAction`) is the switch. Taking the feat asks for the second
 * weapon (level 0, common) and a second answer to each of the innovation's modification choices, recorded on the feat. The
 * first Interact strands the innovation — its Strikes refused — and the second swaps its base statistics and its
 * modifications for the other configuration's. Runes stay on the item; pf2e's own preparation keeps those the weapon
 * qualifies for.
 */

const FLAG = "dualForm";
const STRANDED = "stranded";
const MOD_FLAGS = ["initialModification", "breakthroughModification", "revolutionaryModification"];

/** The base statistics a configuration carries, from a weapon's source. Pure. */
export function profileOf(system, name, img) {
    return {
        name, img,
        baseItem: system.baseItem ?? null, category: system.category, group: system.group,
        damage: { die: system.damage?.die, damageType: system.damage?.damageType },
        traits: [...(system.traits?.value ?? [])], range: system.range ?? null,
        reload: system.reload?.value ?? null, usage: system.usage?.value ?? null, bulk: Number(system.bulk?.value) || 0,
    };
}

/** The update that puts a profile on the innovation, its Bulk the greater of both. Pure. */
export function profileUpdate(profile, otherBulk) {
    return {
        name: profile.name, img: profile.img,
        "system.baseItem": profile.baseItem, "system.category": profile.category, "system.group": profile.group,
        "system.damage.die": profile.damage.die, "system.damage.damageType": profile.damage.damageType,
        "system.traits.value": profile.traits, "system.range": profile.range, "system.reload.value": profile.reload,
        "system.usage.value": profile.usage, "system.bulk.value": Math.max(profile.bulk, Number(otherBulk) || 0),
    };
}

/**
 * Whether a property rune's usage lets it sit on a weapon of this profile (1.8.0) — "Any runes on your weapon innovation
 * affect the second weapon configuration as long as it would normally qualify for them." pf2e's rune items say it in
 * `usage` (`etched-onto-piercing-or-slashing-melee-weapon`). Pure.
 */
export function runeFits(usage, { melee, damageTypes = [], traits = [], baseItem = null } = {}) {
    const u = String(usage ?? "");
    const has = (type) => damageTypes.includes(type);
    if (!u || u === "etched-onto-a-weapon" || /holy-rune|unholy-rune/.test(u)) return true;
    if (u === "etched-onto-melee-weapon") return !!melee;
    if (u === "etched-onto-melee-weapon-monk") return !!melee && traits.includes("monk");
    if (u === "etched-onto-slashing-melee-weapon") return !!melee && has("slashing");
    if (u === "etched-onto-piercing-or-slashing-melee-weapon") return !!melee && (has("piercing") || has("slashing"));
    if (u === "etched-onto-bludgeoning-weapon") return has("bludgeoning");
    if (u === "etched-onto-thrown-weapon") return traits.some((trait) => trait.startsWith("thrown"));
    if (u === "etched-onto-clan-dagger") return baseItem === "clan-dagger";
    return true;
}

const VERSATILE = { b: "bludgeoning", p: "piercing", s: "slashing" };
/** The damage types a profile deals: its own and its versatile ones. Pure. */
export function profileDamageTypes(profile) {
    const extra = (profile?.traits ?? []).map((trait) => VERSATILE[/^versatile-([bps])$/.exec(trait)?.[1]]).filter(Boolean);
    return [...new Set([profile?.damage?.damageType, ...extra].filter(Boolean))];
}

let runeUsages = null;
async function usageOf(rune) {
    if (!runeUsages) {
        runeUsages = new Map();
        const index = await game.packs.get("pf2e.equipment-srd")?.getIndex({ fields: ["system.slug", "system.usage.value"] });
        for (const entry of index ?? []) if (/^etched-onto/.test(entry.system?.usage?.value ?? "")) runeUsages.set(entry.system?.slug, entry.system.usage.value);
    }
    const slug = String(rune).replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
    const flipped = slug.replace(/^(greater|major|true|lesser|moderate)-(.+)$/, "$2-$1");
    const base = slug.replace(/^(greater|major|true|lesser|moderate)-/, "");
    return runeUsages.get(slug) ?? runeUsages.get(flipped) ?? runeUsages.get(base) ?? null;
}

const innovationOf = (actor) => actor?.items?.get(actor.flags?.pf2e?.innovationId ?? "");
const modItems = (actor) => actor.items.filter((item) => MOD_FLAGS.some((flag) => selectionOf(item, flag) && (item.rules ?? []).some((r) => r.key === "ChoiceSet" && r.flag === flag)));

async function pickOne(title, question, options) {
    const rows = options.map((o, i) => `<option value="${i}">${foundry.utils.escapeHTML(o.label)}</option>`).join("");
    const answer = await foundry.applications.api.DialogV2.prompt({
        window: { title },
        content: `<p>${question}</p><select name="pick">${rows}</select>`,
        ok: { label: t("DualForm.Choose"), callback: (_event, button) => button.form.elements.pick.value },
        rejectClose: false,
    });
    return answer === null || answer === undefined ? null : options[Number(answer)] ?? null;
}

async function setUp(feat, userId) {
    if (!configOf(feat, FLAG) || userId !== game.user.id || feat.getFlag(LIB_ID, FLAG)) return;
    const actor = feat.actor;
    const innovation = innovationOf(actor);
    if (!actor || innovation?.type !== "weapon") return;
    const pack = game.packs.get("pf2e.equipment-srd");
    const index = await pack.getIndex({ fields: ["type", "system.level.value", "system.traits.rarity", "system.category", "system.slug"] });
    const weapons = index.filter((row) => row.type === "weapon" && (row.system.level?.value ?? 0) === 0 && (row.system.traits?.rarity ?? "common") === "common" && row.system.category !== "unarmed")
        .map((row) => ({ value: `Compendium.pf2e.equipment-srd.Item.${row._id}`, label: row.name })).sort((a, b) => a.label.localeCompare(b.label));
    const weapon = await pickOne(feat.name, t("DualForm.AskWeapon"), weapons);
    if (!weapon) return;
    const source = (await fromUuid(weapon.value))?.toObject();
    if (!source) return;
    // A list, not an object keyed "<id>.<flag>": a flag key with a dot in it is a path.
    const mods = [];
    for (const item of modItems(actor)) {
        for (const flag of MOD_FLAGS) {
            const current = selectionOf(item, flag);
            if (!current) continue;
            const choices = await choicesFor(item, flag);
            const chosen = await pickOne(feat.name, t("DualForm.AskModification", { name: item.name }), choices);
            mods.push({ id: item.id, flag, value: chosen?.value ?? current });
        }
    }
    const second = { profile: profileOf(source.system, source.name, source.img), mods };
    await feat.setFlag(LIB_ID, FLAG, { second });
    await innovation.update({ "system.bulk.value": Math.max(Number(innovation._source.system.bulk?.value) || 0, second.profile.bulk) });
}

async function step(_cast, item) {
    const actor = item?.actor;
    const feat = actor?.items?.get(item.getFlag?.(LIB_ID, "grantedActionOf") ?? "");
    if (!feat || !configOf(feat, FLAG)) return;
    const innovation = innovationOf(actor);
    const state = feat.getFlag(LIB_ID, FLAG);
    if (!innovation || !state?.second) return;
    if (!innovation.getFlag(LIB_ID, STRANDED)) {
        await innovation.setFlag(LIB_ID, STRANDED, true);
        await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("DualForm.Stranded", { weapon: innovation.name })}</p>` });
        return;
    }
    // The configuration in hand, kept as the other one.
    const mods = (state.second.mods ?? []).map(({ id, flag }) => ({ id, flag, value: selectionOf(actor.items.get(id), flag) }));
    const current = { profile: profileOf(innovation._source.system, innovation.name, innovation.img), mods };
    const runes = [...(innovation._source.system?.runes?.property ?? []), ...(state.setAside ?? [])];
    const next = state.second.profile;
    await innovation.update({ ...profileUpdate(next, current.profile.bulk), "system.runes.property": runes, [`flags.${LIB_ID}.-=${STRANDED}`]: null });
    for (const { id, flag, value } of state.second.mods ?? []) {
        const granter = actor.items.get(id);
        if (granter && value && selectionOf(granter, flag) !== value) await regrant(granter, flag, value);
    }
    // The property runes the new configuration qualifies for, judged on the weapon as prepared — its modifications' traits
    // included — and the rest set aside until it switches back.
    const prepared = actor.items.get(innovation.id) ?? innovation;
    const traits = [...(prepared.system?.traits?.value ?? [])];
    const shape = { melee: !prepared.isRanged, damageTypes: profileDamageTypes({ damage: { damageType: prepared.system?.damage?.damageType }, traits }), traits, baseItem: prepared.system?.baseItem };
    const kept = [], setAside = [];
    for (const rune of runes) (runeFits(await usageOf(rune), shape) ? kept : setAside).push(rune);
    if (setAside.length) await prepared.update({ "system.runes.property": kept });
    await feat.setFlag(LIB_ID, FLAG, { second: current, setAside });
    if (setAside.length) await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("DualForm.RunesAside", { weapon: next.name, runes: setAside.join(", ") })}</p>` });
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("DualForm.Switched", { weapon: state.second.profile.name })}</p>` });
}

export const DualForm = {
    register() {
        CastPipeline.after("a dual-form weapon switched", 61, step, { doors: ["action"] });
        CheckPipeline.gate("a weapon stranded between its forms", 23, (_check, context) => {
            if (context?.type !== "attack-roll") return true;
            const weapon = context.item;
            if (!weapon?.getFlag?.(LIB_ID, STRANDED)) return true;
            ui.notifications?.warn(t("DualForm.Refused", { weapon: weapon.name }));
            return false;
        });
    },

    registerHooks() {
        Hooks.on("createItem", (item, _options, userId) => void setUp(item, userId));
    },
};
