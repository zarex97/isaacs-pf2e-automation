import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { DamageBus } from "../lib/damage-bus.mjs";
import { RiderExtensions } from "../riders/extensions.mjs";
import { askOwner } from "./would-take-damage.mjs";

/**
 * A hut brought to life (`animatesHut`, 1.9.0). *Witch's Hut*: "By performing a rite that takes 1 day, you create an animated
 * object from a hut … of up to Huge size. The hut uses your AC, saving throw modifiers, and Perception modifier and has 150 HP
 * and Hardness 10. It has the construct armor ability … The hut can't attack or attempt skill checks. You can give the hut a
 * command as a single action, which has the auditory and concentrate traits; after 1 round of reconfiguring itself, the hut
 * then follows that command until you give it a different command. Guard … Hide … Leap … Lock … Move … You can have only one
 * witch's hut at a time. If you animate a new hut, your previous hut immediately reverts to its original, mundane form. If
 * you die, the hut continues following the last order you gave it indefinitely."
 *
 * `animatesHut: { hp, hardness, guardFeet, speed, size, rank }` on the feat. Its holder has *Animate a hut* (refused in an
 * encounter: a day of world time) and, once a hut stands, *Command your hut*. The hut is an NPC on the scene beside her,
 * its AC, saves and Perception hers, kept in step; Hardness takes `hardness` off each blow; below half its Hit Points, or
 * after a critical hit, its AC is 4 lower until it is whole again; its attacks and skill checks are refused. A command takes
 * hold a round later and stands until replaced, whether or not its witch lives — it is the hut's own: Guard checks the
 * witch's Perception against each creature coming within `guardFeet` and tells the GM and the witch; Hide shows it as a
 * mundane hut, a rank-`rank` illusion; Leap moves it and every creature inside it beside a creature the witch names; Lock
 * (again, unlock) tells the GM at her spell DC; Move gives it a `speed`-foot Speed and the GM the witch's direction.
 */

const HUT = "witchsHut";
const CMD = "hutCommand";
const ANIMATE = "hutAnimate";
const COMMANDS = ["guard", "hide", "leap", "lock", "move"];
const LABEL = { guard: "WitchsHut.Cmd.Guard", hide: "WitchsHut.Cmd.Hide", leap: "WitchsHut.Cmd.Leap", lock: "WitchsHut.Cmd.Lock", move: "WitchsHut.Cmd.Move" };

const featOf = (actor) => actor?.items?.find?.((item) => configOf(item, "animatesHut")) ?? null;
const hutsOf = (witchUuid) => game.actors.filter((a) => a.flags?.[LIB_ID]?.[HUT]?.witchUuid === witchUuid);
const roundOf = () => (game.combat?.started ? game.combat.round : null);
const gms = () => game.users.filter((u) => u.isGM).map((u) => u.id);
const ownersOf = (actor) => game.users.filter((u) => u.isGM || actor?.testUserPermission?.(u, "OWNER")).map((u) => u.id);

/** Is a command in force yet: a round after it was given (or six seconds of world time out of an encounter). Pure. */
export function commandInForce(command, { round = null, worldTime = 0 } = {}) {
    if (!command?.name) return false;
    if (command.round !== null && command.round !== undefined && round !== null) return round > command.round;
    return worldTime >= (Number(command.at) || 0) + 6;
}

/** The witch's statistics the hut takes: AC, saves and Perception. Pure over the witch. */
export function hutStatistics(witch) {
    return {
        "system.attributes.ac.value": Number(witch?.armorClass?.value ?? witch?.system?.attributes?.ac?.value) || 10,
        "system.saves.fortitude.value": Number(witch?.saves?.fortitude?.mod) || 0,
        "system.saves.reflex.value": Number(witch?.saves?.reflex?.mod) || 0,
        "system.saves.will.value": Number(witch?.saves?.will?.mod) || 0,
        "system.perception.mod": Number(witch?.perception?.mod ?? witch?.system?.perception?.mod) || 0,
    };
}

async function sync(witch) {
    if (game.users?.activeGM?.id !== game.user?.id || !witch?.isOfType?.("character")) return;
    const feat = featOf(witch);
    const animate = witch.itemTypes.action.find((a) => a.getFlag(LIB_ID, ANIMATE));
    const command = witch.itemTypes.action.find((a) => a.getFlag(LIB_ID, CMD));
    const hasHut = hutsOf(witch.uuid).length > 0;
    const make = (key, name, actions, traits, text) => ({ type: "action", name: t(name), img: feat?.img ?? "icons/environment/settlement/house-small.webp",
        system: { actionType: { value: actions ? "action" : "passive" }, actions: { value: actions }, traits: { value: traits, rarity: "common" }, description: { value: `<p>${t(text)}</p>` } },
        flags: { [LIB_ID]: { [key]: true } } });
    if (feat && !animate) await witch.createEmbeddedDocuments("Item", [make(ANIMATE, "WitchsHut.Animate", null, ["downtime"], "WitchsHut.AnimateText")]);
    if (!feat && animate) await animate.delete();
    if (feat && hasHut && !command) await witch.createEmbeddedDocuments("Item", [make(CMD, "WitchsHut.Command", 1, ["auditory", "concentrate"], "WitchsHut.CommandText")]);
    if ((!feat || !hasHut) && command) await command.delete();
    for (const hut of hutsOf(witch.uuid)) {
        const stats = hutStatistics(witch);
        const changed = Object.entries(stats).some(([path, value]) => foundry.utils.getProperty(hut._source, path) !== value);
        if (changed) await hut.update(stats);
    }
}

async function animate(witch) {
    const feat = featOf(witch);
    const spec = configOf(feat, "animatesHut") ?? {};
    if (game.combat?.started && game.combat.combatants.some((c) => c.actor === witch)) return void ui.notifications.warn(t("WitchsHut.Encounter"));
    const own = witch.getActiveTokens?.(true, true)?.[0];
    if (!own) return;
    // "Only one witch's hut at a time": the last one is a mundane hut again.
    for (const old of hutsOf(witch.uuid)) {
        for (const token of old.getActiveTokens?.(true, true) ?? []) await token.delete().catch(() => {});
        await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: witch }), content: `<p>${t("WitchsHut.Reverts", { hut: old.name })}</p>` });
        await old.delete();
    }
    await game.time.advance(86400);
    const hp = Number(spec.hp) || 150;
    const [hut] = await Actor.createDocuments([{
        type: "npc", name: t("WitchsHut.Name", { witch: witch.name }), img: "icons/environment/settlement/house-small.webp",
        system: { details: { level: { value: witch.level } }, traits: { size: { value: spec.size ?? "huge" }, value: ["construct"], rarity: "common" },
            attributes: { hp: { value: hp, max: hp }, speed: { value: 0, otherSpeeds: [] } } },
        flags: { [LIB_ID]: { [HUT]: { witchUuid: witch.uuid, hardness: Number(spec.hardness) || 10, command: null, locked: false, spec } } },
        ownership: { ...witch.ownership },
    }]);
    await hut.update(hutStatistics(witch));
    const token = await hut.getTokenDocument({ x: own.x + own.width * own.parent.grid.size, y: own.y, actorLink: true });
    await own.parent.createEmbeddedDocuments("Token", [token.toObject()]);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: witch }), content: `<p>${t("WitchsHut.Made", { witch: witch.name, hut: hut.name })}</p>` });
    await sync(witch);
}

async function command(witch) {
    const hut = hutsOf(witch.uuid)[0];
    if (!hut) return void ui.notifications.warn(t("WitchsHut.NoHut"));
    const spec = hut.flags[LIB_ID][HUT];
    const name = await askOwner(witch, { actorName: witch.name, itemName: hut.name, choices: COMMANDS, labels: Object.fromEntries(COMMANDS.map((c) => [c, t(LABEL[c])])), declineLabel: t("WitchsHut.Cancel"), question: t("WitchsHut.Which") });
    if (!COMMANDS.includes(name)) return;
    let detail = null;
    if (name === "leap") {
        const scene = hut.getActiveTokens?.(true, true)?.[0]?.parent;
        const marks = (scene?.tokens ?? []).filter((tk) => tk.actor && tk.actor !== hut);
        detail = await askOwner(witch, { actorName: witch.name, itemName: hut.name, choices: marks.map((tk) => tk.id), labels: Object.fromEntries(marks.map((tk) => [tk.id, tk.name])), declineLabel: t("WitchsHut.Cancel"), question: t("WitchsHut.Where") });
        if (!marks.some((tk) => tk.id === detail)) return;
    }
    if (name === "move") {
        detail = await foundry.applications.api.DialogV2.prompt({ window: { title: hut.name }, content: `<p>${t("WitchsHut.Direction")}</p><input type="text" name="d" value="">`, ok: { callback: (_e, b) => b.form.elements.d.value }, rejectClose: false });
    }
    await hut.setFlag(LIB_ID, HUT, { ...spec, command: { name, detail, round: roundOf(), at: game.time.worldTime, applied: false } });
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: witch }), content: `<p>${t("WitchsHut.Given", { hut: hut.name, command: t(LABEL[name]) })}</p>` });
}

/** A command a round old takes hold: what it does once, as it does. Active GM. */
async function takeHold(hut) {
    const spec = hut.flags?.[LIB_ID]?.[HUT];
    const cmd = spec?.command;
    if (!cmd || cmd.applied || !commandInForce(cmd, { round: roundOf(), worldTime: game.time.worldTime })) return;
    await hut.setFlag(LIB_ID, HUT, { ...spec, command: { ...cmd, applied: true } });
    const token = hut.getActiveTokens?.(true, true)?.[0];
    const witch = fromUuidSync(spec.witchUuid);
    const say = (key, data = {}) => ChatMessage.create({ whisper: [...new Set([...gms(), ...ownersOf(witch)])], speaker: ChatMessage.getSpeaker({ actor: hut }), content: `<p>${t(key, { hut: hut.name, ...data })}</p>` });
    // Hide's illusion and Move's Speed stand only while their command does.
    await hut.update({ "system.attributes.speed.value": cmd.name === "move" ? Number(spec.spec?.speed) || 60 : 0 });
    const hidden = hut.itemTypes.effect.find((e) => e.flags?.[LIB_ID]?.hutHidden);
    if (cmd.name !== "hide" && hidden) await hidden.delete();
    if (token) await token.update({ name: cmd.name === "hide" ? t("WitchsHut.Mundane") : hut.name, displayName: cmd.name === "hide" ? CONST.TOKEN_DISPLAY_MODES.NONE : CONST.TOKEN_DISPLAY_MODES.OWNER_HOVER });
    if (cmd.name === "hide" && !hidden) {
        await hut.createEmbeddedDocuments("Item", [{ type: "effect", name: t("WitchsHut.Hidden"), img: hut.img,
            system: { level: { value: Number(spec.spec?.rank) || 10 }, traits: { value: ["illusion"], rarity: "common" }, duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, rules: [] },
            flags: { [LIB_ID]: { hutHidden: true } } }]);
    }
    if (cmd.name === "guard") await say("WitchsHut.Guarding", { feet: Number(spec.spec?.guardFeet) || 120 });
    if (cmd.name === "move") await say("WitchsHut.Moving", { speed: Number(spec.spec?.speed) || 60, direction: cmd.detail || t("WitchsHut.Follow") });
    if (cmd.name === "lock") {
        const locked = !spec.locked;
        await hut.setFlag(LIB_ID, HUT, { ...hut.flags[LIB_ID][HUT], locked });
        const dc = RiderExtensions.statistic(witch, "spellcasting")?.dc?.value ?? null;
        await say(locked ? "WitchsHut.Locked" : "WitchsHut.Unlocked", { dc: dc ?? "—" });
    }
    if (cmd.name === "leap" && token) {
        const scene = token.parent;
        const to = scene.tokens.get(cmd.detail);
        if (!to) return;
        const size = scene.grid.size;
        const inside = scene.tokens.filter((tk) => tk !== token && tk.actor && tk.x >= token.x && tk.x < token.x + token.width * size && tk.y >= token.y && tk.y < token.y + token.height * size);
        const dx = to.x + to.width * size - token.x;
        const dy = to.y - token.y;
        for (const tk of [token, ...inside]) await tk.update({ x: tk.x + dx, y: tk.y + dy }, { animate: false, forcedMovement: true, teleport: true });
        await say("WitchsHut.Leapt", { to: to.name, count: inside.length });
    }
}

async function guard(tokenDoc) {
    const scene = tokenDoc.parent;
    for (const hutToken of scene?.tokens?.filter((tk) => tk.actor?.flags?.[LIB_ID]?.[HUT]?.command?.name === "guard") ?? []) {
        const hut = hutToken.actor;
        const spec = hut.flags[LIB_ID][HUT];
        if (!commandInForce(spec.command, { round: roundOf(), worldTime: game.time.worldTime }) || tokenDoc === hutToken || !tokenDoc.object || !hutToken.object) continue;
        const witch = fromUuidSync(spec.witchUuid);
        if (tokenDoc.actor === witch) continue;
        if (hutToken.object.distanceTo(tokenDoc.object) > (Number(spec.spec?.guardFeet) || 120)) continue;
        const seen = { ...(spec.seen ?? {}) };
        if (seen[tokenDoc.id]) continue;
        seen[tokenDoc.id] = game.time.worldTime;
        await hut.setFlag(LIB_ID, HUT, { ...spec, seen });
        const dc = Number(tokenDoc.actor?.skills?.stealth?.dc?.value) || 10;
        const roll = await new Roll(`1d20 + ${Number(hut.system?.perception?.mod) || 0}`).evaluate();
        const spotted = roll.total >= dc;
        await roll.toMessage({ whisper: [...new Set([...gms(), ...ownersOf(witch)])], speaker: ChatMessage.getSpeaker({ actor: hut }), flavor: t(spotted ? "WitchsHut.Screams" : "WitchsHut.Quiet", { hut: hut.name, who: tokenDoc.name, dc }) });
    }
}

export const WitchsHut = {
    register() {
        CastPipeline.before("a hut animated", 11, async (item) => {
            if (!item?.getFlag?.(LIB_ID, ANIMATE)) return true;
            await animate(item.actor);
            return false;
        }, { doors: ["action"] });
        CastPipeline.before("a hut commanded", 11, async (item) => {
            if (!item?.getFlag?.(LIB_ID, CMD)) return true;
            await command(item.actor);
            return true;
        }, { doors: ["action"] });
        // "The hut can't attack or attempt skill checks."
        CheckPipeline.gate("a hut that neither attacks nor uses skills", 26, (_check, context) => {
            const actor = context?.actor ?? context?.origin?.actor;
            if (!actor?.flags?.[LIB_ID]?.[HUT]) return true;
            if (context?.type !== "attack-roll" && context?.type !== "skill-check") return true;
            ui.notifications?.warn(t("WitchsHut.Cannot", { hut: actor.name }));
            return false;
        });
        // Hardness: each blow `hardness` less.
        DamageBus.before("a hut's Hardness", 25, (actor, params) => {
            const hardness = Number(actor?.flags?.[LIB_ID]?.[HUT]?.hardness) || 0;
            // Read before the roll is altered: an altered roll need not keep its degree of success.
            if (params) params.hutCritical = params.outcome === "criticalSuccess" || params.damage?.options?.degreeOfSuccess === 3;
            if (!hardness || !params?.damage?.total || params.damage.total <= 0) return;
            const left = Math.max(0, params.damage.total - hardness);
            params.damage = params.damage.alter(left / params.damage.total, 0);
        });
        // Construct armor: below half, or a critical hit, its AC 4 lower until whole.
        DamageBus.after("a hut's construct armor", 93, async (actor, params) => {
            if (!actor?.flags?.[LIB_ID]?.[HUT] || game.users?.activeGM?.id !== game.user?.id) return;
            const hp = actor.hitPoints;
            const critical = params?.hutCritical === true || params?.damage?.options?.degreeOfSuccess === 3 || params?.outcome === "criticalSuccess";
            const broken = actor.itemTypes.effect.find((e) => e.flags?.[LIB_ID]?.hutArmor);
            if (!broken && (hp.value < hp.max / 2 || critical)) {
                await actor.createEmbeddedDocuments("Item", [{ type: "effect", name: t("WitchsHut.ArmorBroken"), img: actor.img,
                    system: { duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, rules: [{ key: "FlatModifier", selector: "ac", value: -4, label: t("WitchsHut.ArmorBroken") }] },
                    flags: { [LIB_ID]: { hutArmor: true } } }]);
            }
        });
    },
    registerHooks() {
        const witchOf = (doc) => (doc?.isOfType?.("character") ? doc : null);
        Hooks.on("updateActor", (actor) => {
            if (witchOf(actor)) void sync(actor);
            // Repaired to full: its construct armor is whole again.
            const broken = actor.flags?.[LIB_ID]?.[HUT] && actor.itemTypes.effect.find((e) => e.flags?.[LIB_ID]?.hutArmor);
            if (broken && actor.hitPoints.value >= actor.hitPoints.max && game.users?.activeGM?.id === game.user?.id) void broken.delete();
        });
        // An effect, an item worn or taken off changes the witch's AC or saves: the hut follows.
        for (const hook of ["createItem", "updateItem", "deleteItem"]) {
            Hooks.on(hook, (item) => { const owner = item.parent; if (owner?.isOfType?.("character") && (configOf(item, "animatesHut") || hutsOf(owner.uuid).length)) void sync(owner); });
        }
        Hooks.on("deleteActor", (actor) => { const w = actor.flags?.[LIB_ID]?.[HUT]?.witchUuid; if (w) fromUuid(w).then((a) => a && sync(a)).catch(() => {}); });
        Hooks.on("updateWorldTime", () => { if (game.users?.activeGM?.id === game.user?.id) for (const hut of game.actors.filter((a) => a.flags?.[LIB_ID]?.[HUT])) void takeHold(hut); });
        Hooks.on("updateCombat", () => { if (game.users?.activeGM?.id === game.user?.id) for (const hut of game.actors.filter((a) => a.flags?.[LIB_ID]?.[HUT])) void takeHold(hut); });
        Hooks.on("updateToken", (tokenDoc, changes) => {
            if (game.users?.activeGM?.id !== game.user?.id || !("x" in changes || "y" in changes)) return;
            void guard(tokenDoc);
        });
        Hooks.once("ready", () => { for (const actor of game.actors) void sync(actor); });
    },
};
