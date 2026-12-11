import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { DamageBus } from "../lib/damage-bus.mjs";

/**
 * An elemental familiar's nature (1.9.0). pf2e ships these abilities as a trait and nothing else.
 *
 * - `stillInvisible: true` — *Elemental Familiar (Air)*: "If your familiar stays completely still for 1 round, it becomes
 *   invisible until it next takes an action. Any motion, even being moved or carried by another creature, ends this
 *   effect." At each start of its master's turn, a familiar whose token has not moved and who has posted nothing since the
 *   last one becomes invisible; any change of its position, or anything it posts, ends it.
 * - `warmsAround: { radius }` — *Elemental Familiar (Fire)*: "Creatures who remain within a 15-foot emanation don't take
 *   damage from severe environmental cold." The familiar carries an emanation that marks everyone within with an effect
 *   saying so; the environment is the GM's, the shelter is on the sheet.
 * - `resistsMetal: true` — *Elemental Familiar (Metal)*: "resistance to physical damage from metal weapons equal to half
 *   your level". Physical damage from a weapon that is not wood nor unarmed is reduced by half its master's level.
 * - `lightHeals: true` — *Elemental Familiar (Wood)*: "If your familiar remains in bright light for 1 round, it gains fast
 *   healing equal to half your level. Once it is out of bright light, this effect ends." At each start of its master's turn
 *   a familiar that stood in bright light at the last one too gains the fast healing; out of bright light, it goes.
 */

const STILL = "stillSince";
const masterOf = (familiar) => (familiar?.type === "familiar" ? game.actors.get(familiar.system?.master?.id ?? "") ?? null : null);
const has = (actor, key) => actor?.type === "familiar" && actor.items.some((i) => configOf(i, key));
const familiarsOf = (master) => game.actors.filter((a) => a.type === "familiar" && a.system?.master?.id === master?.id);

/** Is the point in bright light: daylight on the scene, or within a light source's bright radius. */
export function inBrightLight(token) {
    const scene = token?.parent;
    const object = token?.object;
    if (!scene || !object) return false;
    const darkness = Number(scene.environment?.darknessLevel ?? scene.darkness ?? 0);
    const globalOn = scene.environment?.globalLight?.enabled !== false && darkness <= 0.25;
    if (globalOn) return true;
    const point = object.center;
    for (const source of canvas.effects?.lightSources ?? []) {
        if (!source?.active || source.data?.bright <= 0) continue;
        const bright = Number(source.data?.bright) || 0;
        if (Math.hypot(point.x - source.x, point.y - source.y) <= bright && (source.shape?.contains?.(point.x, point.y) ?? true)) return true;
    }
    return false;
}

async function effectOn(actor, flag, data) {
    const existing = actor.itemTypes.effect.find((e) => e.flags?.[LIB_ID]?.[flag]);
    if (existing || !data) return existing ?? null;
    const [made] = await actor.createEmbeddedDocuments("Item", [{ type: "effect", ...data, flags: { [LIB_ID]: { [flag]: true, ...(data.flags?.[LIB_ID] ?? {}) } } }]);
    return made;
}

async function turnStart(master) {
    if (game.users?.activeGM?.id !== game.user?.id) return;
    for (const familiar of familiarsOf(master)) {
        const token = familiar.getActiveTokens?.(true, true)?.[0];
        if (!token) continue;
        if (has(familiar, "stillInvisible")) {
            const still = familiar.getFlag(LIB_ID, STILL);
            const here = `${token.x},${token.y}`;
            if (still?.at === here && !still.acted) {
                await effectOn(familiar, "stillHidden", { name: t("FamiliarElements.Still"), img: familiar.img,
                    system: { duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, rules: [{ key: "GrantItem", uuid: "Compendium.pf2e.conditionitems.Item.zJxUflt9np0q4yML", onDeleteActions: { grantee: "restrict" } }] } });
            }
            await familiar.setFlag(LIB_ID, STILL, { at: here, acted: false });
        }
        if (has(familiar, "lightHeals")) {
            const lit = inBrightLight(token);
            const was = familiar.getFlag(LIB_ID, "litSince");
            const healing = familiar.itemTypes.effect.find((e) => e.flags?.[LIB_ID]?.photosynthesis);
            if (lit && was && !healing) {
                const value = Math.floor((Number(master.level) || 1) / 2);
                await effectOn(familiar, "photosynthesis", { name: t("FamiliarElements.Photosynthesis", { value }), img: familiar.img,
                    system: { duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, rules: [{ key: "FastHealing", value }] } });
            }
            if (!lit && healing) await healing.delete();
            await familiar.setFlag(LIB_ID, "litSince", lit ? game.time.worldTime : null);
        }
    }
}

async function ensureWarmth(familiar) {
    if (familiar?.type !== "familiar" || game.users?.activeGM?.id !== game.user?.id) return;
    // `warmsAround` (Fire) and, generally, `familiarAura: { radius, label, rules }` (*Purify Air*): an emanation the familiar
    // carries, marking every creature within with an effect of those rules.
    const wanted = [...familiar.items].flatMap((i) => {
        const warm = configOf(i, "warmsAround");
        const aura = configOf(i, "familiarAura");
        return [
            ...(warm ? [{ id: `${i.id}:warm`, name: t("FamiliarElements.Warmth"), radius: Number(warm.radius) || 15, label: t("FamiliarElements.Warmed"), rules: [] }] : []),
            ...(aura ? [{ id: `${i.id}:aura`, name: i.name, radius: Number(aura.radius) || 15, label: game.i18n.localize(aura.label ?? i.name), rules: aura.rules ?? [] }] : []),
        ];
    });
    const standing = familiar.itemTypes.effect.filter((e) => e.flags?.[LIB_ID]?.warmthAura);
    const stale = standing.filter((e) => !wanted.some((w) => w.id === e.flags[LIB_ID].warmthAura)).map((e) => e.id);
    if (stale.length) await familiar.deleteEmbeddedDocuments("Item", stale);
    const add = wanted.filter((w) => !standing.some((e) => e.flags[LIB_ID].warmthAura === w.id));
    if (add.length) {
        await familiar.createEmbeddedDocuments("Item", add.map((w) => ({ type: "effect", name: w.name, img: familiar.img,
            system: { duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, rules: [] },
            flags: { [LIB_ID]: { warmthAura: w.id, emanates: { radius: w.radius, allies: false, label: w.label, rules: w.rules } } } })));
    }
}

export const FamiliarElements = {
    register() {
        DamageBus.before("a metal familiar's resistance to metal weapons", 26, (actor, params) => {
            if (!has(actor, "resistsMetal")) return;
            const weapon = params?.item;
            if (weapon?.type !== "weapon") return;
            const traits = weapon.system?.traits?.value ?? [];
            const wood = weapon.system?.material?.type === "wood" || /\bwood|club|staff|bo staff/i.test(weapon.system?.baseItem ?? "");
            if (wood || weapon.system?.category === "unarmed" || traits.includes("unarmed")) return;
            const physical = (params.damage?.instances ?? []).filter((i) => ["bludgeoning", "piercing", "slashing"].includes(i.type)).reduce((s, i) => s + (Number(i.total) || 0), 0);
            const value = Math.min(physical, Math.floor((Number(masterOf(actor)?.level ?? actor.level) || 1) / 2));
            if (value <= 0 || !params.damage?.total) return;
            params.damage = params.damage.alter((params.damage.total - value) / params.damage.total, 0);
        });
    },
    registerHooks() {
        Hooks.on("pf2e.startTurn", (combatant) => { if (combatant?.actor?.type === "character") void turnStart(combatant.actor); });
        // Any motion ends the stillness: its own, a push, being carried.
        Hooks.on("updateToken", async (token, changes) => {
            const familiar = token.actor;
            if (!has(familiar, "stillInvisible") || !("x" in changes || "y" in changes) || game.users?.activeGM?.id !== game.user?.id) return;
            await familiar.setFlag(LIB_ID, STILL, { at: null, acted: true });
            const invisible = familiar.itemTypes.effect.find((e) => e.flags?.[LIB_ID]?.stillHidden);
            if (invisible) await invisible.delete();
        });
        // An action ends it, and spoils the stillness.
        Hooks.on("createChatMessage", async (message) => {
            const familiar = message.actor;
            if (!has(familiar, "stillInvisible") || game.users?.activeGM?.id !== game.user?.id) return;
            const still = familiar.getFlag(LIB_ID, STILL);
            await familiar.setFlag(LIB_ID, STILL, { ...(still ?? {}), acted: true });
            const invisible = familiar.itemTypes.effect.find((e) => e.flags?.[LIB_ID]?.stillHidden);
            if (invisible) await invisible.delete();
        });
        for (const hook of ["createItem", "deleteItem"]) Hooks.on(hook, (item) => { if (item.parent?.type === "familiar" && (configOf(item, "warmsAround") !== undefined || configOf(item, "familiarAura") !== undefined)) void ensureWarmth(item.parent); });
        Hooks.once("ready", () => { for (const a of game.actors.filter((x) => x.type === "familiar")) void ensureWarmth(a); });
    },
};
