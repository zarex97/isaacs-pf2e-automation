import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { DamageBus } from "../lib/damage-bus.mjs";
import { placeSquare } from "./mines.mjs";

/**
 * A gadget that is set down and becomes a thing on the board (1.8.0) — *Clockwork Spider Bomb*, *Wind-Up Cart*, *Flare
 * Beacon*. pf2e posts the card and nothing stands anywhere. `placesObject` puts a hazard actor — pf2e's object, with AC,
 * Hardness, Hit Points and saves — where its user chose:
 *
 * - `stats: { ac, hp, hardness, save, size, brokenThreshold }`;
 * - `range` (feet, default the user's reach): the square it is set in; `toss: { up }` offers instead to throw it that high
 *   straight up from the user's own space;
 * - `heading: true` asks a direction; `moves: { atUse, perTurn, turns }` advances it that many feet that way as it is set
 *   down and at the end of each of its user's turns, `turns` times — stopped by a wall (`pushes: { athletics }` rolls once
 *   per round to push on, for the GM to judge); a creature riding it (pf2e's Mount) goes with it;
 * - `lasts: { value, unit }`: it is gone, harmlessly, when that much world time has passed;
 * - `light: { bright, dim }`, `falls` (feet a round, while above the ground);
 * - `detonates: { onDamage, command, radius, damage: [{ formula, type }], save, dc }`: any damage, or a 1-action command its
 *   user is granted, sets off a burst centred on it, and it is gone;
 * - `aura: { radius, statistic, dc, condition, critical }`: each creature within `radius` feet of it (in three dimensions)
 *   rolls `statistic` against `dc` once — as it is set down or on first coming near — and on a failure has `condition`
 *   while it stays within; on a critical failure also `critical` (`{ slug, rounds }`) — *Flare Beacon*'s dazzle;
 * - `capacity` (Bulk, with `stats.actorType: "vehicle"`): what it may be loaded with;
 * - `riderTurn: <lang key>`: what a creature riding it is told at the start of its turn (*Wind-Up Cart*'s two actions);
 * - `replaces: true` (1.9.0): placing it removes the one its user placed before with the same item;
 * - `sight: true` (1.9.0): it sees, and its user can switch to its senses and back (`sharesSenses`) — *Watcher on the Wall*'s
 *   etched symbol, "you can see and hear what you could from the symbol's location". Deleting its token, as the GM does when
 *   its surface is destroyed, ends it like anything else that removes it.
 * A feat or an action with `placesObject` places it as it is used, as a consumable does.
 */

const KEY = "placesObject";
const FLAG = "placedObject";
const COMMAND = "placedObjectCommand";
const SIGHT = "placedObjectSight";
const COMPASS = { n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0], nw: [-1, -1] };

const isActiveGM = () => game.users.activeGM?.id === game.user.id;
const tokenOf = (actor) => actor?.getActiveTokens?.(true, false)?.[0] ?? null;

/** Where a heading takes a square, `feet` along it, in pixels. Diagonals count every square as 5 feet. Pure. */
export function stepped(at, heading, feet, size, distance = 5) {
    const [dx, dy] = COMPASS[heading] ?? [0, 0];
    const squares = Math.floor((Number(feet) || 0) / distance);
    return { x: at.x + dx * squares * size, y: at.y + dy * squares * size };
}

/** A tossed object's height after `rounds`, falling `falls` feet a round. Pure. */
export function heightAfter(start, falls, rounds) {
    return Math.max(0, (Number(start) || 0) - (Number(falls) || 0) * Math.max(0, Math.floor(rounds)));
}

/** A lang key, or the text a table already resolved it to, with its placeholders filled. */
function formatted(text, data) {
    if (game.i18n.has(text)) return game.i18n.format(text, data);
    return String(text).replace(/\{(\w+)\}/g, (whole, key) => (data[key] ?? whole));
}

const SECONDS = { rounds: 6, minutes: 60, hours: 3600 };

/** All placed objects on this scene, with their token and record. */
function placed(scene = canvas.scene) {
    return (scene?.tokens ?? []).filter((token) => token.actor?.getFlag(LIB_ID, FLAG)).map((token) => ({ token, record: token.actor.getFlag(LIB_ID, FLAG) }));
}

async function askHeading(title) {
    const labels = {
        n: t("PlacedObject.Compass.n"), ne: t("PlacedObject.Compass.ne"), e: t("PlacedObject.Compass.e"), se: t("PlacedObject.Compass.se"),
        s: t("PlacedObject.Compass.s"), sw: t("PlacedObject.Compass.sw"), w: t("PlacedObject.Compass.w"), nw: t("PlacedObject.Compass.nw"),
    };
    const buttons = Object.keys(COMPASS).map((key) => ({ action: key, label: labels[key] }));
    const answer = await foundry.applications.api.DialogV2.wait({ window: { title }, content: `<p>${t("PlacedObject.Heading")}</p>`, buttons, rejectClose: false });
    return COMPASS[answer] ? answer : null;
}

async function askToss(title, up) {
    const answer = await foundry.applications.api.DialogV2.wait({
        window: { title },
        content: `<p>${t("PlacedObject.TossOrPlace", { up })}</p>`,
        buttons: [{ action: "place", label: t("PlacedObject.Place"), default: true }, { action: "toss", label: t("PlacedObject.Toss", { up }) }],
        rejectClose: false,
    });
    if (answer !== "toss") return answer === "place" ? 0 : null;
    return foundry.applications.api.DialogV2.prompt({
        window: { title },
        content: `<div class="form-group"><label>${t("PlacedObject.Height")}</label><input type="number" name="h" value="${up}" min="5" max="${up}" step="5"></div>`,
        ok: { callback: (_e, button) => Math.min(up, Math.max(5, Number(button.form.elements.h.value) || up)) },
        rejectClose: false,
    });
}

/** The Bulk a load would weigh with one more item: Light counts a tenth. Pure. */
export function loadAfter(items, added) {
    const weight = (entry) => (Number(entry?.bulk) || 0) * Math.max(1, Number(entry?.quantity) || 1);
    return Math.round(((items ?? []).reduce((sum, entry) => sum + weight(entry), 0) + weight(added)) * 10) / 10;
}

function hazardSource(spec, item, owner) {
    const s = spec.stats ?? {};
    // `stats.actorType: "vehicle"` — an object that carries a load (*Wind-Up Cart*): pf2e's vehicle has an inventory.
    if (s.actorType === "vehicle") {
        return {
            name: item.name, type: "vehicle", img: item.img, ownership: { ...owner.ownership },
            system: {
                attributes: { ac: { value: Number(s.ac) || 10 }, hardness: Number(s.hardness) || 0, hp: { value: Number(s.hp) || 1, max: Number(s.hp) || 1, brokenThreshold: Number(s.brokenThreshold) || 0 } },
                details: { level: { value: item.level ?? 0 } },
                traits: { size: { value: s.size ?? "med" } },
            },
            prototypeToken: { actorLink: true, disposition: owner.prototypeToken?.disposition ?? 1 },
        };
    }
    return {
        name: item.name,
        type: "hazard",
        img: item.img,
        ownership: { ...owner.ownership },
        system: foundry.utils.expandObject({
            "attributes.ac.value": Number(s.ac) || 10,
            "attributes.hardness": Number(s.hardness) || 0,
            "attributes.hp.max": Number(s.hp) || 1,
            "attributes.hp.value": Number(s.hp) || 1,
            "attributes.hp.brokenThreshold": Number(s.brokenThreshold) || 0,
            "attributes.immunities": [{ type: "object-immunities" }],
            "saves.fortitude.value": Number(s.save) || 0,
            "saves.reflex.value": Number(s.save) || 0,
            "details.level.value": item.level ?? 0,
            "traits.size.value": s.size ?? "tiny",
        }),
        prototypeToken: { actorLink: true, disposition: owner.prototypeToken?.disposition ?? 1 },
    };
}

/** Item uuid → when `after` last ran for it: a feat card that lands with no use button is placed once, not twice. */
const handled = new Map();

async function after(_cast, item) {
    if (item?.uuid) handled.set(item.uuid, Date.now());
    const spec = configOf(item, KEY);
    const owner = item?.actor;
    const from = tokenOf(owner);
    if (!spec || !owner || !from) return;
    const reach = Number(spec.range) || Number(owner.getReach?.({ action: "interact" })) || 5;
    let elevation = 0;
    let at = null;
    if (spec.toss?.up) {
        const height = await askToss(item.name, Number(spec.toss.up));
        if (height === null || height === undefined) return;
        if (height > 0) { elevation = (Number(from.document.elevation) || 0) + height; at = { x: from.document.x, y: from.document.y }; }
    }
    if (!at) at = await placeSquare(item, from, reach);
    if (!at) return;
    const heading = spec.heading ? await askHeading(item.name) : null;
    if (spec.replaces) {
        for (const { token: old, record: earlier } of placed()) {
            if (earlier.owner === owner.uuid && earlier.item === item.name) await remove(old);
        }
    }
    const actor = await Actor.create(hazardSource(spec, item, owner));
    const lasts = spec.lasts ? (Number(spec.lasts.value) || 0) * (SECONDS[spec.lasts.unit] ?? 6) : 0;
    const record = {
        owner: owner.uuid, item: item.name, img: item.img, spec, heading, elevation, placedAt: game.time.worldTime,
        expiresAt: lasts ? game.time.worldTime + lasts : null, turnsLeft: Number(spec.moves?.turns) || 0, pushedRound: null,
    };
    await actor.setFlag(LIB_ID, FLAG, record);
    const source = (await actor.getTokenDocument({ x: at.x, y: at.y, elevation })).toObject();
    if (spec.light) source.light = { bright: Number(spec.light.bright) || 0, dim: (Number(spec.light.bright) || 0) + (Number(spec.light.dim) || 0) };
    if (spec.sight) source.sight = { ...(from.document.sight?.toObject?.() ?? from.document.sight ?? {}), enabled: true };
    const [token] = await canvas.scene.createEmbeddedDocuments("Token", [source]);
    if (spec.sight) {
        await owner.createEmbeddedDocuments("Item", [{
            type: "effect", name: t("PlacedObject.Sight", { name: item.name }), img: item.img,
            system: { duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, tokenIcon: { show: false } },
            flags: { [LIB_ID]: { sharesSenses: { tokenUuid: token.uuid, using: false }, [SIGHT]: actor.id } },
        }]);
    }
    if (spec.detonates?.command) {
        await owner.createEmbeddedDocuments("Item", [{
            type: "action", name: t("PlacedObject.Command", { name: item.name }), img: item.img,
            system: { actionType: { value: "action" }, actions: { value: 1 }, traits: { value: ["auditory", "concentrate"], rarity: "common" }, description: { value: `<p>${t("PlacedObject.CommandText", { name: item.name })}</p>` } },
            flags: { [LIB_ID]: { [COMMAND]: actor.id } },
        }]);
    }
    if (heading && spec.moves?.atUse) await advance(token, Number(spec.moves.atUse));
    if (spec.aura) await sweep(canvas.scene.tokens.get(token.id));
}

/** Move a placed object along its heading, its riders with it; a wall stops it. */
async function advance(token, feet) {
    const record = token.actor?.getFlag(LIB_ID, FLAG);
    if (!record?.heading) return;
    const size = canvas.grid.size;
    const here = { x: token._source.x, y: token._source.y };
    let to = here;
    for (let step = 5; step <= feet; step += 5) {
        const next = stepped(here, record.heading, step, size, canvas.scene.grid.distance || 5);
        const a = { x: to.x + size / 2, y: to.y + size / 2 }, b = { x: next.x + size / 2, y: next.y + size / 2 };
        const blocked = CONFIG.Canvas.polygonBackends.move.testCollision(a, b, { type: "move", mode: "any" });
        if (blocked) { await blockedAt(token, record); break; }
        to = next;
    }
    if (to.x === here.x && to.y === here.y) return;
    const dx = to.x - here.x, dy = to.y - here.y;
    const { ridesOn } = await import("./mounted.mjs");
    const riders = canvas.scene.tokens.filter((other) => other !== token && other.actor?.itemTypes?.effect?.some((e) => ridesOn(e, token.uuid) || ridesOn(e, token.actor.uuid)));
    await canvas.scene.updateEmbeddedDocuments("Token", [{ _id: token.id, x: to.x, y: to.y }, ...riders.map((r) => ({ _id: r.id, x: r._source.x + dx, y: r._source.y + dy }))], { animate: false });
}

async function blockedAt(token, record) {
    const bonus = record.spec?.pushes?.athletics;
    if (bonus === undefined) return;
    const round = game.combat?.started ? `${game.combat.id}:${game.combat.round}` : `t${Math.floor(game.time.worldTime / 6)}`;
    if (record.pushedRound === round) return;
    await token.actor.setFlag(LIB_ID, `${FLAG}.pushedRound`, round);
    const roll = await new Roll(`1d20 + ${Number(bonus)}`).evaluate();
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ token }), flavor: t("PlacedObject.Push", { name: token.name }) });
}

/** Set it off: the burst, then it is gone. */
export async function detonate(token) {
    const record = token?.actor?.getFlag(LIB_ID, FLAG);
    const spec = record?.spec?.detonates;
    if (!spec) return;
    const owner = await fromUuid(record.owner);
    const centre = token.object?.center ?? { x: token._source.x + canvas.grid.size / 2, y: token._source.y + canvas.grid.size / 2 };
    const radius = Number(spec.radius) || 5;
    const caught = canvas.tokens.placeables.filter((other) => other.document !== token && other.actor && !other.actor.getFlag(LIB_ID, FLAG)
        && canvas.grid.measurePath([centre, other.center]).distance <= radius);
    await remove(token);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: owner }), content: `<p>${t("PlacedObject.Detonates", { name: record.item, count: caught.length, feet: radius })}</p>` });
    const { applyRiderList, postNotes } = await import("../riders/apply.mjs");
    // The gadget is spent: a copy of it in memory names the burst and is what the saves come from.
    const item = new CONFIG.Item.documentClass({ name: record.item, type: "consumable", img: record.img ?? null }, { parent: owner });
    const rider = { apply: { type: "area-damage", save: spec.save ?? "reflex", dc: spec.dc, parts: spec.damage ?? [] } };
    for (const other of caught) {
        const context = { originActor: owner, actor: other.actor, target: other.document, eventTarget: other.document, item, message: { id: `placed-${token.id}` }, adjustments: [], notes: [], prompts: [], choices: [], moves: [] };
        await applyRiderList([rider], context);
        if (context.notes.length) await postNotes({ notes: context.notes, item, originActor: owner, actor: other.actor, outcome: null });
    }
}

const AURA = "fromPlacedObject";

const conditionUuid = (slug) => {
    const condition = game.pf2e?.ConditionManager?.getCondition?.(slug);
    return condition?.sourceId ?? condition?._stats?.compendiumSource ?? null;
};

/** Who is within an object's aura, in feet measured in three dimensions. Pure apart from the grid. */
export function withinFeet(distanceFlat, dz) {
    return Math.hypot(Number(distanceFlat) || 0, Number(dz) || 0);
}

function conditionEffect(object, record, slug, rounds = null) {
    const uuid = conditionUuid(slug);
    return {
        type: "effect",
        name: `${record.item}: ${game.pf2e?.ConditionManager?.getCondition?.(slug)?.name ?? slug}`,
        img: record.img ?? "icons/svg/aura.svg",
        system: {
            rules: uuid ? [{ key: "GrantItem", uuid, onDeleteActions: { grantee: "restrict" } }] : [],
            duration: rounds ? { value: rounds, unit: "rounds", expiry: "turn-start", sustained: false } : { value: -1, unit: "unlimited", expiry: null, sustained: false },
            start: { value: game.time.worldTime },
            tokenIcon: { show: true },
        },
        flags: { [LIB_ID]: rounds ? {} : { [AURA]: object.actor.uuid } },
    };
}

/** Who is near an object with an aura now: saves owed, conditions kept or taken off. */
async function sweep(object) {
    const record = object.actor?.getFlag(LIB_ID, FLAG);
    const aura = record?.spec?.aura;
    if (!aura || !isActiveGM()) return;
    const size = canvas.grid.size;
    const centre = { x: object._source.x + size / 2, y: object._source.y + size / 2 };
    const radius = Number(aura.radius) || 5;
    const saved = new Set(record.saved ?? []);
    for (const token of canvas.scene.tokens) {
        const actor = token.actor;
        if (!actor || token === object || actor.getFlag(LIB_ID, FLAG)) continue;
        const flat = canvas.grid.measurePath([centre, { x: token._source.x + (token.width * size) / 2, y: token._source.y + (token.height * size) / 2 }]).distance;
        const inside = withinFeet(flat, (Number(token._source.elevation) || 0) - (Number(object._source.elevation) || 0)) <= radius + 0.01;
        const held = actor.itemTypes.effect.filter((e) => e.flags?.[LIB_ID]?.[AURA] === object.actor.uuid);
        if (!inside) {
            if (held.length) await actor.deleteEmbeddedDocuments("Item", held.map((e) => e.id));
            continue;
        }
        // Its save is owed once; a creature that failed it is dazzled again whenever it comes back within.
        if (saved.has(actor.uuid)) {
            if (!held.length && (record.failed ?? []).includes(actor.uuid)) await actor.createEmbeddedDocuments("Item", [conditionEffect(object, record, aura.condition ?? "dazzled")]);
            continue;
        }
        saved.add(actor.uuid);
        await object.actor.setFlag(LIB_ID, `${FLAG}.saved`, [...saved]);
        const roll = await actor.saves?.[aura.statistic ?? "fortitude"]?.roll({ dc: { value: Number(aura.dc) || 10 }, skipDialog: true, label: record.item });
        const degree = roll?.degreeOfSuccess ?? 3;
        if (degree > 1) continue;
        record.failed = [...(object.actor.getFlag(LIB_ID, FLAG)?.failed ?? []), actor.uuid];
        await object.actor.setFlag(LIB_ID, `${FLAG}.failed`, record.failed);
        const sources = [conditionEffect(object, record, aura.condition ?? "dazzled")];
        if (degree === 0 && aura.critical?.slug) sources.push(conditionEffect(object, record, aura.critical.slug, Number(aura.critical.rounds) || 1));
        await actor.createEmbeddedDocuments("Item", sources);
    }
}

async function clearAura(actor) {
    if (!actor) return;
    for (const token of canvas.scene?.tokens ?? []) {
        const held = token.actor?.itemTypes?.effect?.filter((e) => e.flags?.[LIB_ID]?.[AURA] === actor.uuid) ?? [];
        if (held.length) await token.actor.deleteEmbeddedDocuments("Item", held.map((e) => e.id));
    }
}

/** Gone: its token, its actor, the command its user held. */
async function remove(token, note = null) {
    const actor = token.actor;
    const record = actor?.getFlag(LIB_ID, FLAG);
    const owner = record ? await fromUuid(record.owner) : null;
    const command = owner?.itemTypes?.action?.filter((a) => a.getFlag(LIB_ID, COMMAND) === actor?.id).map((a) => a.id) ?? [];
    if (command.length) await owner.deleteEmbeddedDocuments("Item", command);
    await endSight(owner, actor?.id);
    await clearAura(actor);
    await token.delete().catch(() => null);
    await actor?.delete().catch(() => null);
    if (note) await ChatMessage.create({ content: `<p>${t(note, { name: record?.item ?? "" })}</p>` });
}

/** The senses its owner borrowed from it, given back. */
async function endSight(owner, objectId) {
    const ids = owner?.itemTypes?.effect?.filter((e) => objectId && e.getFlag(LIB_ID, SIGHT) === objectId).map((e) => e.id) ?? [];
    if (ids.length) await owner.deleteEmbeddedDocuments("Item", ids).catch(() => null);
}

async function commanded(_cast, item) {
    const id = item?.getFlag?.(LIB_ID, COMMAND);
    if (!id) return;
    const entry = placed().find(({ token }) => token.actor?.id === id);
    if (entry) await detonate(entry.token);
}

export const PlacedObject = {
    register() {
        CastPipeline.after("an object set down on the board", 46, after, { doors: ["consumable", "feat", "action"] });
        CastPipeline.after("a placed object set off", 46, commanded, { doors: ["action"] });
        DamageBus.after("a placed object damaged", 60, async (actor, _params, before) => {
            const record = actor?.getFlag?.(LIB_ID, FLAG);
            if (!record || !isActiveGM()) return;
            const hp = actor.system?.attributes?.hp?.value ?? 0;
            if (!(hp < (Number(before) || Infinity))) return;
            const token = actor.getActiveTokens?.(true, true)?.[0];
            if (!token) return;
            if (record.spec?.detonates?.onDamage) await detonate(token);
            else if (hp <= 0) await remove(token, "PlacedObject.Destroyed");
        });
    },

    registerHooks() {
        // A feat with no use button reaches the table by its card alone (the sheet's chat button): place from the card.
        Hooks.on("createChatMessage", (message, _options, userId) => {
            if (userId !== game.user.id || message.flags?.pf2e?.context) return;
            const item = message.item;
            if (!item?.isOfType?.("feat") || !configOf(item, KEY)) return;
            const posted = Date.now();
            setTimeout(() => {
                if ((handled.get(item.uuid) ?? 0) >= posted - 50) return;
                after(null, item).catch((error) => console.error("Isaac's PF2e Automation | an object set down", error));
            }, 1500);
        });
        // A placed object's token deleted by hand (the GM, its surface destroyed): what it lent its owner goes with it.
        Hooks.on("deleteToken", async (token) => {
            const record = token.actor?.getFlag?.(LIB_ID, FLAG);
            if (!record || !isActiveGM()) return;
            const owner = await fromUuid(record.owner);
            const actor = token.actor;
            await endSight(owner, actor.id);
            // The object's actor is the module's own: it goes with its token.
            if (actor && !actor.isToken && game.actors.has(actor.id)) await actor.delete().catch(() => null);
        });
        // `capacity` (Bulk): a load past it is refused — *Wind-Up Cart*'s "It can be loaded with up to 4 Bulk of items."
        Hooks.on("preCreateItem", (item, data) => {
            const capacity = Number(item.parent?.getFlag?.(LIB_ID, FLAG)?.spec?.capacity);
            if (!Number.isFinite(capacity) || capacity <= 0 || !item.isOfType?.("physical")) return true;
            const held = item.parent.items.filter((i) => i.isOfType?.("physical")).map((i) => ({ bulk: i.system?.bulk?.value, quantity: i.system?.quantity }));
            const after = loadAfter(held, { bulk: data?.system?.bulk?.value ?? item.system?.bulk?.value, quantity: data?.system?.quantity ?? item.system?.quantity });
            if (after <= capacity) return true;
            ui.notifications?.warn(t("PlacedObject.Overloaded", { name: item.parent.name, capacity, after }));
            return false;
        });
        Hooks.on("pf2e.endTurn", async (combatant) => {
            if (!isActiveGM() || !combatant?.actor) return;
            for (const { token, record } of placed()) {
                if (record.owner !== combatant.actor.uuid || !record.spec?.moves?.perTurn || record.turnsLeft <= 0) continue;
                await token.actor.setFlag(LIB_ID, `${FLAG}.turnsLeft`, record.turnsLeft - 1);
                await advance(token, Number(record.spec.moves.perTurn));
            }
        });
        Hooks.on("pf2e.startTurn", async (combatant) => {
            if (!isActiveGM() || !combatant?.actor) return;
            const { ridesOn } = await import("./mounted.mjs");
            for (const { token, record } of placed()) {
                if (!record.spec?.riderTurn) continue;
                if (combatant.actor.itemTypes?.effect?.some((e) => ridesOn(e, token.uuid) || ridesOn(e, token.actor.uuid))) {
                    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: combatant.actor }), content: `<p>${formatted(record.spec.riderTurn, { actor: combatant.actor.name, name: record.item })}</p>` });
                }
            }
        });
        // An aura follows whoever moves, the object included.
        Hooks.on("updateToken", async (token, changes) => {
            if (!isActiveGM() || (changes.x === undefined && changes.y === undefined && changes.elevation === undefined)) return;
            for (const { token: object, record } of placed(token.parent)) if (record.spec?.aura) await sweep(object);
        });
        Hooks.on("updateWorldTime", async (now) => {
            if (!isActiveGM()) return;
            for (const { token, record } of placed()) {
                if (record.expiresAt !== null && now >= record.expiresAt) { await remove(token, "PlacedObject.Expired"); continue; }
                if (record.spec?.falls && record.elevation > 0) {
                    const height = heightAfter(record.elevation, record.spec.falls, (now - record.placedAt) / 6);
                    if (height !== token._source.elevation) await token.update({ elevation: height });
                }
            }
        });
    },
};
