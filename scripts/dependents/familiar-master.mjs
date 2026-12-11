import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { REFOCUSED_HOOK } from "../economy/refocus.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { FamiliarAid } from "./familiar-aid.mjs";
import { castTraitThisTurn } from "../economy/cast-this-turn.mjs";
import { isCommanded, turnKey } from "./familiar.mjs";

/**
 * What a familiar ability gives its master (1.9.0). pf2e keeps a familiar ability's rules on the familiar, where they cannot
 * reach the master; these keys carry them across while the familiar holds the ability.
 *
 * - `masterEffect: { uuid }` — the master carries that effect while it is held (*Extra Alchemy*: pf2e's Effect: Extra
 *   Alchemy, one more Advanced Alchemy item).
 * - `masterAction: { name, text, actionType, actions, traits, frequency, adjacent, resource: { slug, amount } }` — the master
 *   has that action while it is held, with pf2e's own frequency; with `adjacent`, using it is refused unless the familiar
 *   stands beside the master; `resource` adds `amount` to that special resource, never past its maximum (*Extra Vial*).
 *
 * - `healsOnRefocus: true` — *Focused Rejuvenation*: "Your familiar regains 1 Hit Point per level whenever you Refocus."
 *   The master's Refocus heals the familiar by the master's level, never past its maximum.
 *
 * - `accompanies: { skill, bonus, masterBonus }` — *Accompanist*: "Whenever you attempt a Performance check, if your familiar
 *   is nearby and can act, it accompanies you … a +1 circumstance bonus, or +2 if you're a master in Performance." The
 *   master's check in `skill` takes the bonus while the familiar stands on the master's scene, alive and able to act.
 *
 * `masterAction` may also carry `on: "familiar"` (the action is the familiar's), `inSpace` (refused unless the familiar shares its
 * master's space), `riders` (written onto the granted action — *Recall Familiar*'s `fetch-familiar`), `healsMaster: { die }`
 * (the master regains that die × half its level, at least one — *Restorative Familiar*) and `restoresInnate: { from }` (one use
 * of a spent innate spell an item of those categories granted comes back — *Innate Surge*).
 *
 * And for a familiar's Speeds: `landSwimTop` on the familiar is the highest land or swim base Speed its other abilities set,
 * at least its own 25 feet, for a rule to read (*Amphibious*: "a land Speed and a swim Speed, each equal to its highest land Speed or swim Speed").
 */

const SOURCE = "familiarSource";
const ACTION = "familiarMasterAction";

const masterOf = (familiar) => (familiar?.type === "familiar" ? game.actors.get(familiar.system?.master?.id ?? "") ?? null : null);

/** The highest land or swim BaseSpeed among a familiar's items, other than `except`. Pure over the items. */
export function landSwimTop(items, except = null) {
    // A familiar starts with a 25-foot land Speed.
    let top = 25;
    for (const item of items) {
        if (except && (item === except || item.id === except.id)) continue;
        for (const rule of item.system?.rules ?? []) {
            if (rule.key !== "BaseSpeed") continue;
            let selector = String(rule.selector ?? "");
            const injected = /^\{item\|flags\.system\.rulesSelections\.(\w+)\}$/.exec(selector);
            if (injected) selector = item.flags?.system?.rulesSelections?.[injected[1]] ?? item.flags?.pf2e?.rulesSelections?.[injected[1]] ?? "";
            if (selector !== "land" && selector !== "swim") continue;
            const value = Number(rule.value);
            if (Number.isFinite(value)) top = Math.max(top, value);
        }
    }
    return top;
}

// One sync at a time per familiar: creating what it grants fires the hooks that call it again.
const syncing = new Map();
function sync(familiar) {
    if (!familiar?.id) return Promise.resolve();
    const next = (syncing.get(familiar.id) ?? Promise.resolve()).then(() => syncNow(familiar)).catch((error) => console.error("Isaac's PF2e Automation | familiar gifts", error));
    syncing.set(familiar.id, next);
    return next;
}

async function syncNow(familiar) {
    if (familiar?.type !== "familiar" || game.users?.activeGM?.id !== game.user?.id) return;
    const master = masterOf(familiar);
    // The top land or swim Speed, for Amphibious.
    const top = landSwimTop(familiar.items.filter((i) => !configOf(i, "landSwimFromTop")));
    if (familiar.getFlag(LIB_ID, "landSwimTop") !== top) await familiar.setFlag(LIB_ID, "landSwimTop", top);
    if (!master) return;
    const held = familiar.items.filter((i) => configOf(i, "masterEffect") || configOf(i, "masterAction"));
    // Effects and actions whose ability is gone go with it.
    for (const item of [...master.items, ...familiar.items].filter((i) => i.flags?.[LIB_ID]?.[SOURCE])) {
        if (!held.some((h) => h.id === item.flags[LIB_ID][SOURCE])) await item.delete();
    }
    for (const ability of held) {
        const has = [...master.items, ...familiar.items].some((i) => i.flags?.[LIB_ID]?.[SOURCE] === ability.id);
        if (has) continue;
        const effect = configOf(ability, "masterEffect");
        if (effect?.uuid) {
            const source = (await fromUuid(effect.uuid))?.toObject();
            if (source) {
                foundry.utils.setProperty(source, `flags.${LIB_ID}.${SOURCE}`, ability.id);
                await master.createEmbeddedDocuments("Item", [source]);
            }
        }
        // A list grants several (*Pot of Tea*: the brew and its three infusions), each remembered by its place.
        const actions = [configOf(ability, "masterAction") ?? []].flat();
        for (const [index, action] of actions.entries()) {
            // `on: "familiar"` — the familiar's own action (*Restorative Familiar*); `riders` travel on the granted copy.
            const holder = action.on === "familiar" ? familiar : master;
            await holder.createEmbeddedDocuments("Item", [{
                type: "action", name: game.i18n.localize(action.name ?? ability.name), img: ability.img,
                system: { actionType: { value: action.actionType ?? "action" }, actions: { value: action.actionType === "free" ? null : Number(action.actions) || 1 },
                    traits: { value: action.traits ?? [], rarity: "common" }, description: { value: `<p>${game.i18n.localize(action.text ?? "")}</p>` },
                    ...(action.frequency ? { frequency: { max: Number(action.frequency.max) || 1, value: Number(action.frequency.max) || 1, per: action.frequency.per ?? "day" } } : {}) },
                flags: { [LIB_ID]: { [SOURCE]: ability.id, [ACTION]: { abilityId: ability.id, familiarId: familiar.id, index },
                    ...(action.riders ? { riders: action.riders } : {}), ...(action.requires ? { requires: action.requires } : {}),
                    // A form's own action turns it back, even from a shape that otherwise holds the familiar still.
                    ...(action.toggleForm ? { wakes: true } : {}),
                    // `keys`: authored keys the granted action carries itself (*Item Delivery*'s `deliversItem`).
                    ...(action.keys ?? {}) } },
            }]);
        }
    }
}


/** Hands left free: two less those its held items take. */
function freeHands(actor) {
    return 2 - (actor?.items ?? []).filter((i) => i.system?.equipped?.carryType === "held").reduce((n, i) => n + (Number(i.system.equipped.handsHeld) || 0), 0);
}

/** What a valet may hand over: worn on its master's person, not in a container, of light Bulk or less. */
export function valetMay(item, maxBulk = 0.1) {
    const equipped = item?.system?.equipped;
    if (!equipped || equipped.carryType !== "worn" || item.system?.containerId) return false;
    const bulk = Number(item.system?.bulk?.value ?? 0);
    return bulk <= (Number(maxBulk) || 0.1);
}

function valetItems(actor, spec) {
    return (actor?.items ?? []).filter((i) => ["weapon", "equipment", "consumable", "shield", "treasure"].includes(i.type) && valetMay(i, spec?.maxBulk));
}

export const TOOLS = "carriedByFamiliar";
const RESERVOIR = "poisonReservoir";
const POISONED = "poisonedWeapon";

/** A master's injury poisons, not in a container. */
function injuryPoisons(actor) {
    return (actor?.itemTypes?.consumable ?? []).filter((i) => (i.system?.traits?.value ?? []).includes("poison") && (i.system?.traits?.value ?? []).includes("injury"));
}

const POT = "pot";
const POT_REFUSALS = { NoPot: "FamiliarMaster.NoPot", PotCold: "FamiliarMaster.PotCold", OutOfOrder: "FamiliarMaster.OutOfOrder" };

/** Why the n-th infusion cannot be poured from this pot now, as a lang key's last part, or null. Pure. */
export function potRefusal(pot, serves, now) {
    if (!pot) return "NoPot";
    if (now > Number(pot.at) + (Number(pot.lasts) || 60) * 60) return "PotCold";
    if (Number(pot.next) !== Number(serves)) return "OutOfOrder";
    return null;
}


const FORM = "familiarForm";
const ABSORBED = "absorbedToken";

async function toggleForm(familiar, abilityId, spec, master) {
    const standing = familiar.itemTypes.effect.filter((e) => e.getFlag(LIB_ID, FORM) === abilityId);
    if (standing.length) {
        await familiar.deleteEmbeddedDocuments("Item", standing.map((e) => e.id));
        return void ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiar }), content: `<p>${t("FamiliarMaster.FormOff", { familiar: familiar.name })}</p>` });
    }
    let image = spec.image ?? null;
    if (spec.ask) {
        image = familiar.getFlag(LIB_ID, `formImage.${abilityId}`) ?? null;
        if (!image) {
            const fallback = master?.prototypeToken?.texture?.src ?? master?.img ?? familiar.img;
            image = await foundry.applications.api.DialogV2.prompt({
                window: { title: t("FamiliarMaster.FormImageTitle") },
                content: `<p>${t("FamiliarMaster.FormImage", { familiar: familiar.name })}</p><input type="text" name="image" value="${fallback}">`,
                ok: { callback: (_event, button) => button.form.elements.image.value }, rejectClose: false,
            }) || fallback;
            await familiar.setFlag(LIB_ID, `formImage.${abilityId}`, image);
        }
    }
    await familiar.createEmbeddedDocuments("Item", [{
        type: "effect", name: game.i18n.localize(spec.label ?? "FamiliarMaster.Form"), img: image ?? familiar.img,
        system: { rules: [...(image ? [{ key: "TokenImage", value: image }] : []), ...(spec.rules ?? [])],
            duration: spec.duration ?? { value: -1, unit: "unlimited", expiry: null, sustained: false } },
        flags: { [LIB_ID]: { [FORM]: abilityId, ...(spec.dormant ? { dormant: spec.dormant } : {}) } },
    }]);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiar }), content: `<p>${t("FamiliarMaster.FormOn", { familiar: familiar.name, form: game.i18n.localize(spec.label ?? "FamiliarMaster.Form") })}</p>` });
}

async function absorb(familiar, master) {
    const stored = familiar.getFlag(LIB_ID, ABSORBED);
    if (stored) {
        const mine = master?.getActiveTokens?.(true, true)?.[0];
        const scene = mine?.parent ?? canvas.scene;
        const grid = scene.grid.size;
        const at = mine ? { x: mine.x + grid, y: mine.y } : { x: stored.x, y: stored.y };
        await scene.createEmbeddedDocuments("Token", [{ ...stored.token, ...at }]);
        await familiar.unsetFlag(LIB_ID, ABSORBED);
        const marks = [...familiar.itemTypes.effect, ...(master?.itemTypes?.effect ?? [])].filter((e) => e.getFlag(LIB_ID, ABSORBED));
        for (const mark of marks) await mark.delete();
        return void ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: master }), content: `<p>${t("FamiliarMaster.Unabsorbed", { familiar: familiar.name })}</p>` });
    }
    const tokens = familiar.getActiveTokens?.(true, true) ?? [];
    const first = tokens[0];
    await familiar.setFlag(LIB_ID, ABSORBED, { token: first ? first.toObject() : null, x: first?.x ?? 0, y: first?.y ?? 0 });
    for (const token of tokens) await token.delete();
    await familiar.createEmbeddedDocuments("Item", [{ type: "effect", name: t("FamiliarMaster.AbsorbedFamiliar"), img: familiar.img,
        system: { rules: [], duration: { value: -1, unit: "unlimited", expiry: null, sustained: false } }, flags: { [LIB_ID]: { [ABSORBED]: true, dormant: true } } }]);
    if (master) await master.createEmbeddedDocuments("Item", [{ type: "effect", name: t("FamiliarMaster.Mark", { familiar: familiar.name }), img: familiar.img,
        system: { rules: [], duration: { value: -1, unit: "unlimited", expiry: null, sustained: false } }, flags: { [LIB_ID]: { [ABSORBED]: true } } }]);
    await ChatMessage.create({ whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id), content: `<p>${t("FamiliarMaster.AbsorbedGm", { familiar: familiar.name, actor: master?.name ?? "" })}</p>` });
}

/** The `masterAction` a granted action was made from, by its place in the list. */
function actionSpec(familiar, spec) {
    return [configOf(familiar?.items?.get(spec?.abilityId), "masterAction") ?? []].flat()[Number(spec?.index) || 0] ?? null;
}

/** Whether two tokens share a space: the smaller one's centre inside the other's square. Pure on their documents. */
export function shareSpace(a, b, grid = canvas?.grid?.size ?? 100) {
    const box = (t) => ({ x: Number(t.x), y: Number(t.y), w: (Number(t.width) || 1) * grid, h: (Number(t.height) || 1) * grid });
    const [p, q] = [box(a), box(b)];
    const [small, big] = p.w * p.h <= q.w * q.h ? [p, q] : [q, p];
    const cx = small.x + small.w / 2, cy = small.y + small.h / 2;
    return cx >= big.x && cx <= big.x + big.w && cy >= big.y && cy <= big.y + big.h;
}

/** The master's innate spells, granted by an item of `from`'s categories, with a use spent. */
function spentInnate(master, spec) {
    const from = [spec?.from ?? ["ancestry", "heritage"]].flat();
    return (master?.itemTypes?.spell ?? []).filter((spell) => {
        if (!spell.spellcasting?.isInnate) return false;
        const uses = spell.system?.location?.uses;
        if (!(Number(uses?.max) > 0) || !(Number(uses.value) < Number(uses.max))) return false;
        const granter = spell.grantedBy;
        return !!granter && (from.includes(granter.type) || from.includes(granter.system?.category));
    });
}

async function restoreInnate(master, spec) {
    const spells = spentInnate(master, spec);
    if (!spells.length) return;
    let spell = spells[0];
    if (spells.length > 1) {
        const id = await foundry.applications.api.DialogV2.wait({
            window: { title: t("FamiliarMaster.InnateTitle") },
            content: `<p>${t("FamiliarMaster.InnateQuestion")}</p>`,
            buttons: spells.map((s) => ({ action: s.id, label: s.name })),
            rejectClose: false,
        });
        spell = spells.find((s) => s.id === id) ?? spell;
    }
    const uses = spell.system.location.uses;
    await spell.update({ "system.location.uses.value": Math.min(Number(uses.max), Number(uses.value) + 1) });
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: master }), content: `<p>${t("FamiliarMaster.InnateRestored", { actor: master.name, spell: spell.name })}</p>` });
}

/** The dice a familiar's restoration rolls: half the master's level, at least one. Pure. */
export function restorationDice(level, die = "d8") {
    return `${Math.max(1, Math.floor((Number(level) || 0) / 2))}${die}`;
}

async function healMaster(master, familiar, spec) {
    const roll = await new Roll(restorationDice(master.level, spec.die ?? "d8")).evaluate();
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: familiar }), flavor: t("FamiliarMaster.Restores", { actor: master.name }) });
    const hp = master.system.attributes.hp;
    await master.update({ "system.attributes.hp.value": Math.min(Number(hp.max) || 0, (Number(hp.value) || 0) + roll.total) });
}

const UNABLE = ["unconscious", "paralyzed", "petrified", "stunned", "dying"];

/** The circumstance bonus a familiar's accompaniment gives, or 0. Pure. */
export function accompaniment(spec, { rank = 0, able = false } = {}) {
    if (!spec || !able) return 0;
    return rank >= 3 ? Number(spec.masterBonus ?? 2) : Number(spec.bonus ?? 1);
}

export const FamiliarMaster = {
    register() {
        CheckPipeline.before("a familiar accompanies its master", 38, (check, context) => {
            const master = context?.actor;
            if (master?.type !== "character" || typeof check?.push !== "function") return;
            for (const familiar of game.actors.filter((a) => a.type === "familiar" && a.system?.master?.id === master.id)) {
                const spec = familiar.items.map((i) => configOf(i, "accompanies")).find(Boolean);
                if (!spec?.skill || !(context.domains ?? []).includes(spec.skill)) continue;
                const mine = master.getActiveTokens?.(true, true)?.[0];
                const its = familiar.getActiveTokens?.(true, true)?.[0];
                const able = !!mine && !!its && mine.parent === its.parent && (familiar.system.attributes.hp.value ?? 0) > 0
                    && !familiar.itemTypes.condition.some((c) => UNABLE.includes(c.slug));
                const bonus = accompaniment(spec, { rank: master.skills?.[spec.skill]?.rank ?? 0, able });
                if (bonus) check.push(new game.pf2e.Modifier({ slug: "familiar-accompanies", label: t("FamiliarMaster.Accompanies", { familiar: familiar.name }), modifier: bonus, type: "circumstance" }));
            }
        });
        // `needsMasterCast: { traits }` (1.9.0) — on a familiar's action: "Requirements You Cast a Spell that had the air or
        // electricity traits this turn" (*Lightning Needles*); its master must have.
        CastPipeline.before("a familiar's action after its master's spell", 4, (item) => {
            const spec = configOf(item, "needsMasterCast");
            if (!spec?.traits || item?.actor?.type !== "familiar") return true;
            const master = masterOf(item.actor);
            if (master && castTraitThisTurn(master, spec.traits)) return true;
            ui.notifications.warn(t("FamiliarMaster.NeedsCast", { item: item.name, traits: [spec.traits].flat().join(", ") }));
            return false;
        }, { doors: ["action"] });
        // `valet: { maxBulk }` (1.9.0) — *Valet*: "Instead, up to twice before the end of your turn, you can have your familiar
        // Interact to retrieve an item of light or negligible Bulk from your person and place it into your hand." A Commanded
        // familiar's actions are held for it; each retrieval spends one, needs a free hand, and is refused with none left.
        CastPipeline.before("a familiar's valet retrieval", 4, (item) => {
            const spec = item?.flags?.[LIB_ID]?.[ACTION];
            const familiar = spec ? game.actors.get(spec.familiarId) : null;
            const action = spec ? actionSpec(familiar, spec) : null;
            if (!action?.valet) return true;
            const master = item.actor;
            const held = familiar.getFlag(LIB_ID, "commanded");
            const reason = !isCommanded(familiar) || !(Number(held?.actions) > 0) ? "FamiliarMaster.ValetNoActions"
                : freeHands(master) <= 0 ? "FamiliarMaster.ValetNoHand"
                    : !valetItems(master, action.valet).length ? "FamiliarMaster.ValetNothing" : null;
            if (!reason) return true;
            ui.notifications.warn(t(reason, { familiar: familiar.name, actor: master.name }));
            return false;
        }, { doors: ["action"] });
        CastPipeline.after("a familiar's valet retrieval", 41, async (_cast, item) => {
            const spec = item?.flags?.[LIB_ID]?.[ACTION];
            const familiar = spec ? game.actors.get(spec.familiarId) : null;
            const action = spec ? actionSpec(familiar, spec) : null;
            if (!action?.valet) return;
            const master = item.actor;
            const items = valetItems(master, action.valet);
            const id = items.length === 1 ? items[0].id : await foundry.applications.api.DialogV2.wait({
                window: { title: item.name }, content: `<p>${t("FamiliarMaster.ValetQuestion", { familiar: familiar.name })}</p>`,
                buttons: items.map((i) => ({ action: i.id, label: i.name })), rejectClose: false,
            });
            const chosen = master.items.get(id);
            if (!chosen) return;
            await chosen.update({ "system.equipped.carryType": "held", "system.equipped.handsHeld": 1 });
            const held = familiar.getFlag(LIB_ID, "commanded");
            await familiar.setFlag(LIB_ID, "commanded", { ...held, actions: Math.max(0, (Number(held?.actions) || 0) - 1) });
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiar }), content: `<p>${t("FamiliarMaster.ValetDone", { familiar: familiar.name, item: chosen.name, actor: master.name })}</p>` });
        }, { doors: ["action"] });
        // `handsTools: { maxBulk }` (1.9.0) — *Toolbearer*: "Your familiar can carry a toolkit of up to light Bulk." pf2e lets a
        // familiar hold no gear, so the toolkit stays its master's: given, it leaves the master's person (no Bulk there) and
        // is marked as the familiar's; given again, it comes back. One at a time.
        CastPipeline.after("a familiar carries its master's toolkit", 40, async (_cast, item) => {
            const spec = item?.flags?.[LIB_ID]?.[ACTION];
            const familiar = spec ? game.actors.get(spec.familiarId) : null;
            const action = spec ? actionSpec(familiar, spec) : null;
            if (!action?.handsTools) return;
            const master = item.actor;
            const carried = master.items.find((i) => i.getFlag(LIB_ID, TOOLS) === familiar.id);
            if (carried) {
                await carried.update({ "system.equipped.carryType": "worn", [`flags.${LIB_ID}.-=${TOOLS}`]: null });
                return void ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiar }), content: `<p>${t("FamiliarMaster.ToolsBack", { familiar: familiar.name, item: carried.name, actor: master.name })}</p>` });
            }
            const kits = master.items.filter((i) => i.isOfType?.("physical") && /tool|kit/i.test(i.slug ?? i.name) && i.system?.equipped?.carryType !== "dropped"
                && !i.system?.containerId && Number(i.system?.bulk?.value ?? 0) <= (Number(action.handsTools.maxBulk) || 0.1));
            if (!kits.length) return void ui.notifications.warn(t("FamiliarMaster.ToolsNone", { actor: master.name }));
            const id = kits.length === 1 ? kits[0].id : await foundry.applications.api.DialogV2.wait({
                window: { title: item.name }, content: `<p>${t("FamiliarMaster.ToolsQuestion", { familiar: familiar.name })}</p>`,
                buttons: kits.map((k) => ({ action: k.id, label: k.name })), rejectClose: false,
            });
            const kit = master.items.get(id);
            if (!kit) return;
            await kit.update({ "system.equipped.carryType": "dropped", [`flags.${LIB_ID}.${TOOLS}`]: familiar.id });
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiar }), content: `<p>${t("FamiliarMaster.ToolsGiven", { familiar: familiar.name, item: kit.name })}</p>` });
        }, { doors: ["action"] });
        // `toggleForm: { image, ask, label, rules, duration, dormant }` (1.9.0) — *Master's Form*, *Plant Form*: the familiar's
        // shape change, on and off by the same action. On, a written-out effect shows its token as `image` (or, with `ask`,
        // an image asked at the first use and kept for every later one) and carries `rules`, lasting `duration`; `dormant`
        // leaves it unable to act while it holds the shape. Used again, the effect goes.
        // `absorbs: true` — *Absorb Familiar*: the master's activity takes the familiar's token off the board, a mark on the
        // master, and puts it back beside the master the next time. While absorbed it can do nothing and nothing reaches it.
        CastPipeline.after("a familiar's form", 39, async (_cast, item) => {
            const spec = item?.flags?.[LIB_ID]?.[ACTION];
            const familiar = spec ? game.actors.get(spec.familiarId) : null;
            const action = spec ? actionSpec(familiar, spec) : null;
            if (action?.toggleForm) await toggleForm(familiar, spec.abilityId, action.toggleForm, masterOf(familiar));
            if (action?.absorbs) await absorb(familiar, masterOf(familiar));
        }, { doors: ["action"] });
        // `instillsPoison` / `appliesPoison` (1.9.0) — *Poison Reservoir*: "allowing it to apply an injury poison to an adjacent
        // ally's exposed weapon with a single Interact action. You must supply the poison and instill it into this reservoir
        // using two consecutive Interact actions." The master's instilling spends one injury poison of its own into the
        // familiar; the familiar's applying puts it on the targeted ally's weapons, until that ally's next hit, which posts
        // it against the creature hit.
        CastPipeline.before("a familiar's poison reservoir", 4, (item) => {
            const spec = item?.flags?.[LIB_ID]?.[ACTION];
            const familiar = spec ? game.actors.get(spec.familiarId) : null;
            const action = spec ? actionSpec(familiar, spec) : null;
            if (!action?.instillsPoison && !action?.appliesPoison) return true;
            const stored = familiar.getFlag(LIB_ID, RESERVOIR);
            const reason = action.instillsPoison ? (stored ? "FamiliarMaster.ReservoirFull" : !injuryPoisons(masterOf(familiar)).length ? "FamiliarMaster.NoPoison" : null)
                : !stored ? "FamiliarMaster.ReservoirEmpty" : null;
            if (!reason) return true;
            ui.notifications.warn(t(reason, { familiar: familiar.name, actor: masterOf(familiar)?.name ?? "" }));
            return false;
        }, { doors: ["action"] });
        CastPipeline.after("a familiar's poison reservoir", 38, async (_cast, item) => {
            const spec = item?.flags?.[LIB_ID]?.[ACTION];
            const familiar = spec ? game.actors.get(spec.familiarId) : null;
            const action = spec ? actionSpec(familiar, spec) : null;
            if (action?.instillsPoison) {
                const master = masterOf(familiar);
                const poisons = injuryPoisons(master);
                const id = poisons.length === 1 ? poisons[0].id : await foundry.applications.api.DialogV2.wait({
                    window: { title: item.name }, content: `<p>${t("FamiliarMaster.PoisonQuestion", { familiar: familiar.name })}</p>`,
                    buttons: poisons.map((p) => ({ action: p.id, label: p.name })), rejectClose: false,
                });
                const poison = master.items.get(id);
                if (!poison) return;
                await familiar.setFlag(LIB_ID, RESERVOIR, { name: poison.name, uuid: poison.sourceId ?? poison.uuid, img: poison.img });
                const quantity = Number(poison.system?.quantity) || 1;
                if (quantity > 1) await poison.update({ "system.quantity": quantity - 1 });
                else await poison.delete();
                return void ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiar }), content: `<p>${t("FamiliarMaster.Instilled", { familiar: familiar.name, poison: poison.name })}</p>` });
            }
            if (action?.appliesPoison) {
                const stored = familiar.getFlag(LIB_ID, RESERVOIR);
                const ally = [...game.user.targets][0]?.actor;
                if (!stored || !ally) return;
                await familiar.unsetFlag(LIB_ID, RESERVOIR);
                await ally.createEmbeddedDocuments("Item", [{
                    type: "effect", name: t("FamiliarMaster.PoisonedWeapon", { poison: stored.name }), img: stored.img,
                    system: { rules: [], duration: { value: -1, unit: "unlimited", expiry: null, sustained: false } },
                    flags: { [LIB_ID]: { [POISONED]: stored } },
                }]);
                await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiar }), content: `<p>${t("FamiliarMaster.Applied", { familiar: familiar.name, poison: stored.name, actor: ally.name })}</p>` });
            }
        }, { doors: ["action"] });
        // A brew and what it pours (1.9.0, *Pot of Tea*): `minutes` (an activity the clock pays, never in an encounter),
        // `brews: { lasts }` (a pot standing `lasts` minutes), `serves: n` (the pot's n-th infusion, in order, once).
        CastPipeline.before("a familiar's brew and what it pours", 4, (item) => {
            const spec = item?.flags?.[LIB_ID]?.[ACTION];
            const familiar = spec ? game.actors.get(spec.familiarId) : null;
            const action = spec ? actionSpec(familiar, spec) : null;
            if (!action) return true;
            if (action.minutes && game.combats?.some((c) => c.started && c.combatants.some((x) => x.actor === item.actor || x.actor === masterOf(familiar)))) {
                ui.notifications.warn(t("FamiliarMaster.NotInEncounter", { item: item.name }));
                return false;
            }
            if (!action.serves) return true;
            const refusal = potRefusal(familiar.getFlag(LIB_ID, POT), action.serves, game.time.worldTime);
            if (!refusal) return true;
            ui.notifications.warn(t(POT_REFUSALS[refusal], { item: item.name, familiar: familiar.name }));
            return false;
        }, { doors: ["action"] });
        CastPipeline.after("a familiar's brew and what it pours", 42, async (_cast, item) => {
            const spec = item?.flags?.[LIB_ID]?.[ACTION];
            const familiar = spec ? game.actors.get(spec.familiarId) : null;
            const action = spec ? actionSpec(familiar, spec) : null;
            if (!action) return;
            if (action.minutes) await game.time.advance(Number(action.minutes) * 60);
            // `reopensPicks` (*Versatile Form*): one of today's picks may be swapped; the count closes them again.
            if (action.reopensPicks) await familiar.setFlag(LIB_ID, "familiarPicks", { open: true, at: game.time.worldTime });
            if (action.brews) await familiar.setFlag(LIB_ID, POT, { at: game.time.worldTime, next: 1, lasts: Number(action.brews.lasts) || 60, last: Number(action.brews.infusions) || 3 });
            if (action.serves) {
                const pot = familiar.getFlag(LIB_ID, POT);
                if (pot && action.serves >= pot.last) await familiar.unsetFlag(LIB_ID, POT);
                else if (pot) await familiar.setFlag(LIB_ID, POT, { ...pot, next: action.serves + 1 });
            }
        }, { doors: ["action"] });
        CastPipeline.before("a familiar's gift to its master, refused when apart", 4, (item) => {
            const spec = item?.flags?.[LIB_ID]?.[ACTION];
            if (!spec) return true;
            const familiar = game.actors.get(spec.familiarId);
            const action = actionSpec(familiar, spec);
            const master = masterOf(familiar);
            if (action?.restoresInnate && !spentInnate(master, action.restoresInnate).length) {
                ui.notifications.warn(t("FamiliarMaster.NoInnate", { actor: master?.name ?? "" }));
                return false;
            }
            if (!action?.adjacent && !action?.inSpace) return true;
            const a = master?.getActiveTokens?.(true, false)?.[0];
            const b = familiar?.getActiveTokens?.(true, false)?.[0];
            const together = a && b && a.document.parent === b.document.parent;
            if (action.inSpace && together && shareSpace(a.document, b.document)) return true;
            if (!action.inSpace && together && a.distanceTo(b) <= 5) return true;
            ui.notifications.warn(t(action.inSpace ? "FamiliarMaster.NotInSpace" : "FamiliarMaster.NotAdjacent", { familiar: familiar?.name ?? "" }));
            return false;
        }, { doors: ["action"] });
        CastPipeline.after("a familiar's gift to its master", 43, async (_cast, item) => {
            const spec = item?.flags?.[LIB_ID]?.[ACTION];
            if (!spec) return;
            const familiar = game.actors.get(spec.familiarId);
            const action = actionSpec(familiar, spec);
            const master = masterOf(familiar);
            if (action?.healsMaster && master) await healMaster(master, familiar, action.healsMaster);
            if (action?.restoresInnate && master) await restoreInnate(master, action.restoresInnate);
            // `preparesAid` — the familiar readies an Aid (*Partner in Crime*, *Second Opinion*).
            if (action?.preparesAid && familiar) await FamiliarAid.prepare(familiar);
            const resource = action?.resource;
            const actor = item.actor;
            if (!resource?.slug || typeof actor?.updateResource !== "function") return;
            const now = actor.getResource?.(resource.slug);
            if (!now) return void ui.notifications.warn(t("FamiliarMaster.NoResource", { actor: actor.name }));
            const next = Math.min(Number(now.max) || Infinity, (Number(now.value) || 0) + (Number(resource.amount) || 1));
            await actor.updateResource(resource.slug, next);
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("FamiliarMaster.Gained", { actor: actor.name, value: next, max: now.max ?? "" })}</p>` });
        }, { doors: ["action"] });
    },
    registerHooks() {
        // A poisoned weapon's first hit (*Poison Reservoir*): the poison is posted against the creature hit, and spent.
        Hooks.on("createChatMessage", async (message) => {
            const context = message.flags?.pf2e?.context;
            if (context?.type !== "attack-roll" || !["success", "criticalSuccess"].includes(context.outcome)) return;
            const actor = message.actor;
            const effect = actor?.itemTypes?.effect?.find((e) => e.getFlag(LIB_ID, POISONED));
            if (!effect || game.users?.activeGM?.id !== game.user?.id) return;
            const poison = effect.getFlag(LIB_ID, POISONED);
            const target = message.target?.actor ?? (context.target?.actor ? fromUuidSync(context.target.actor) : null);
            await effect.delete();
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("FamiliarMaster.PoisonHits", { actor: actor.name, target: target?.name ?? "", poison: `@UUID[${poison.uuid}]{${poison.name}}` })}</p>` });
        });
        // Called on the client that Refocused, which owns the master and, as a rule, its familiar.
        Hooks.on(REFOCUSED_HOOK, async (master) => {
            for (const familiar of game.actors.filter((a) => a.type === "familiar" && a.system?.master?.id === master?.id)) {
                if (!familiar.isOwner || !familiar.items.some((i) => configOf(i, "healsOnRefocus") === true)) continue;
                const hp = familiar.system.attributes.hp;
                if (!(hp.value > 0)) continue;
                const next = Math.min(Number(hp.max) || 0, (Number(hp.value) || 0) + (Number(master.level) || 1));
                if (next <= hp.value) continue;
                await familiar.update({ "system.attributes.hp.value": next });
                await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: familiar }), content: `<p>${t("FamiliarMaster.Rejuvenated", { familiar: familiar.name, value: next - hp.value })}</p>` });
            }
        });
        // `asksMasterLanguage` (1.9.0) — *Speech*: "It understands and speaks a language you know." As the ability arrives its
        // creator picks one of the master's languages, written onto the ability as a rule that gives the familiar it.
        Hooks.on("createItem", async (item, _options, userId) => {
            if (userId !== game.user.id || item.parent?.type !== "familiar" || configOf(item, "asksMasterLanguage") !== true) return;
            if ((item.system?.rules ?? []).some((r) => r.key === "ActiveEffectLike" && r.path === "system.details.languages.value")) return;
            const master = masterOf(item.parent);
            const known = [...(master?.system?.details?.languages?.value ?? [])];
            if (!known.length) return;
            const language = known.length === 1 ? known[0] : await foundry.applications.api.DialogV2.wait({
                window: { title: item.name }, content: `<p>${t("FamiliarMaster.LanguageQuestion", { familiar: item.parent.name })}</p>`,
                buttons: known.map((slug) => ({ action: slug, label: game.i18n.localize(CONFIG.PF2E?.languages?.[slug]?.label ?? CONFIG.PF2E?.languages?.[slug] ?? slug) })),
                rejectClose: false,
            });
            if (!known.includes(language)) return;
            await item.update({ "system.rules": [...(item.system?.rules ?? []), { key: "ActiveEffectLike", mode: "add", path: "system.details.languages.value", value: language }] });
        });
        for (const hook of ["createItem", "updateItem", "deleteItem"]) Hooks.on(hook, (item) => { if (item.parent?.type === "familiar") void sync(item.parent); });
        Hooks.on("createActor", (actor) => void sync(actor));
        Hooks.once("ready", () => { for (const actor of game.actors.filter((a) => a.type === "familiar")) void sync(actor); });
    },
};
