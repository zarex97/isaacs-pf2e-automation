import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * Gadgets that gather what the GM then tells (1.8.0).
 *
 * - `records: { hours, playbackHours }` — *Instant Spy*: "it surreptitiously begins recording all the sounds around it for
 *   an hour … once within the next 24 hours, you or another creature can use an Interact action to play back the stored
 *   audio … If no one plays the recorded sounds back within 1 day, the gem crumbles into dust anyway." The GM is told
 *   where and when it started and when it stops; its user is granted a *Play back* Interact, refused until the recording
 *   is done and gone `playbackHours` after; played, it is gone.
 * - `revealsAround: { feet }` — *Periscopic Viewfinder*: "This reveals the area around you up to 30 feet … including
 *   objects and areas that aren't in your line of sight." The GM is whispered every creature within `feet` that its user
 *   cannot see — behind a wall or hidden — to describe.
 */

const PLAYBACK = "playback";
const gmIds = () => ChatMessage.getWhisperRecipients("GM").map((user) => user.id);
const tokenOf = (actor) => actor?.getActiveTokens?.(true, false)?.[0] ?? null;

/** Whether a playback may be heard now: `"early"`, `"late"` or `"ready"`. Pure. */
export function playbackState(now, { readyAt, expiresAt }) {
    if (now < readyAt) return "early";
    if (now > expiresAt) return "late";
    return "ready";
}

const hours = (seconds) => Math.round((seconds / 3600) * 10) / 10;

async function used(_cast, item) {
    const actor = item?.actor;
    if (!actor) return;
    const records = configOf(item, "records");
    if (records) {
        const now = game.time.worldTime;
        const readyAt = now + (Number(records.hours) || 1) * 3600;
        const expiresAt = readyAt + (Number(records.playbackHours) || 24) * 3600;
        const own = tokenOf(actor);
        const place = own ? `${canvas.scene.name} (${own.document.x}, ${own.document.y})` : canvas.scene?.name ?? "";
        await ChatMessage.create({ whisper: gmIds(), content: `<p>${t("Information.Recording", { name: item.name, actor: actor.name, place, hours: records.hours ?? 1 })}</p>` });
        await actor.createEmbeddedDocuments("Item", [{
            type: "action", name: t("Information.PlaybackName", { name: item.name }), img: item.img,
            system: { actionType: { value: "action" }, actions: { value: 1 }, traits: { value: ["manipulate"], rarity: "common" }, description: { value: `<p>${t("Information.PlaybackText", { name: item.name })}</p>` } },
            flags: { [LIB_ID]: { [PLAYBACK]: { readyAt, expiresAt, place, name: item.name, startedAt: now } } },
        }]);
    }
    const reveals = configOf(item, "revealsAround");
    if (reveals) {
        const own = tokenOf(actor);
        if (!own) return;
        const feet = Number(reveals.feet) || 30;
        const unseen = canvas.tokens.placeables.filter((other) => other !== own && other.actor
            && canvas.grid.measurePath([own.center, other.center]).distance <= feet
            && (other.document.hidden || CONFIG.Canvas.polygonBackends.sight.testCollision(own.center, other.center, { type: "sight", mode: "any" })));
        const names = unseen.map((other) => other.name).join(", ") || t("Information.Nothing");
        await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("Information.Reveals", { actor: actor.name, feet })}</p>` });
        await ChatMessage.create({ whisper: gmIds(), content: `<p>${t("Information.RevealsGM", { actor: actor.name, feet, names })}</p>` });
    }
}

async function playbackBefore(item) {
    const record = item?.getFlag?.(LIB_ID, PLAYBACK);
    if (!record) return true;
    const state = playbackState(game.time.worldTime, record);
    if (state === "ready") return true;
    ui.notifications?.warn(t(state === "early" ? "Information.StillRecording" : "Information.Crumbled", { name: record.name, left: hours(record.readyAt - game.time.worldTime) }));
    if (state === "late") await item.delete();
    return false;
}

async function playbackAfter(_cast, item) {
    const record = item?.getFlag?.(LIB_ID, PLAYBACK);
    if (!record) return;
    await ChatMessage.create({ whisper: gmIds(), content: `<p>${t("Information.Played", { name: record.name, actor: item.actor?.name ?? "", place: record.place })}</p>` });
    await item.delete();
}

export const Information = {
    register() {
        CastPipeline.after("what a gadget gathers, told to the GM", 45, used, { doors: ["consumable"] });
        CastPipeline.before("a recording played back in its time", 8, playbackBefore, { doors: ["action"] });
        CastPipeline.after("a recording played back", 45, playbackAfter, { doors: ["action"] });
    },
    registerHooks() {
        Hooks.on("updateWorldTime", async (now) => {
            if (game.users.activeGM?.id !== game.user.id) return;
            for (const actor of game.actors) {
                const gone = actor.itemTypes.action.filter((a) => a.getFlag(LIB_ID, PLAYBACK) && now > a.getFlag(LIB_ID, PLAYBACK).expiresAt);
                for (const action of gone) {
                    await ChatMessage.create({ whisper: gmIds(), content: `<p>${t("Information.Crumbled", { name: action.getFlag(LIB_ID, PLAYBACK).name })}</p>` });
                    await action.delete();
                }
            }
        });
    },
};
