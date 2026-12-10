import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { Extensions } from "../targeting/extensions.mjs";
import { ownerOf } from "../dependents/index.mjs";

/**
 * Riding a construct (1.8.0). pf2e's *Mount* changes nothing and its *Effect: Mounted* is dragged by hand. Used with a
 * creature targeted (and, for a construct, past the size gate in `dependents/construct-limits.mjs`), Mount puts pf2e's
 * Effect: Mounted on the rider, remembering the mount and saying `self:mounted:construct` when the mount is a construct
 * Dependent — what *Construct Shell*'s lesser cover is predicated on ("when mounted on your construct innovation").
 *
 * `leavesMountArea: true` on an item the rider owns — *Construct Shell*: "if your construct uses an emanation while you're
 * riding on it, such as Explode, you can choose not to be affected by the emanation". An emanation from the ridden
 * construct that caught its rider asks whether to leave the rider out.
 */

const MOUNTED_UUID = "Compendium.pf2e.other-effects.Item.9c93NfZpENofiGUp";
const ON = "mountedOn";

/** Whether an effect says its holder rides `mountUuid`. Pure. */
export function ridesOn(effect, mountUuid) {
    return effect?.slug === "effect-mounted" && effect.flags?.[LIB_ID]?.[ON] === mountUuid;
}

async function mount(_cast, item) {
    if (item?.slug !== "mount" || !item.actor) return;
    const rider = item.actor;
    const target = [...(game.user?.targets ?? [])][0]?.actor;
    if (!target || target === rider) return;
    const source = (await fromUuid(MOUNTED_UUID))?.toObject();
    if (!source) return;
    const construct = target.getFlag?.(LIB_ID, "dependent")?.kind === "construct" && !!ownerOf(target);
    source.system.rules = [...(source.system.rules ?? []), { key: "RollOption", option: "self:mounted" }, ...(construct ? [{ key: "RollOption", option: "self:mounted:construct" }] : [])];
    source.name = `${source.name} (${target.name})`;
    source.flags = foundry.utils.mergeObject(source.flags ?? {}, { [LIB_ID]: { [ON]: target.uuid } });
    source._stats = { ...(source._stats ?? {}), compendiumSource: MOUNTED_UUID };
    const before = rider.itemTypes.effect.filter((e) => e.slug === "effect-mounted").map((e) => e.id);
    if (before.length) await rider.deleteEmbeddedDocuments("Item", before);
    await rider.createEmbeddedDocuments("Item", [source]);
}

async function leaveOut(config, _regions, originToken) {
    if (config?.area?.type !== "emanation") return;
    const mountActor = originToken?.actor;
    if (!mountActor) return;
    for (const token of [...(game.user?.targets ?? [])]) {
        const rider = token.actor;
        if (!rider?.itemTypes?.effect?.some((e) => ridesOn(e, mountActor.uuid))) continue;
        const item = rider.items.find((i) => configOf(i, "leavesMountArea"));
        if (!item) continue;
        const out = await foundry.applications.api.DialogV2.confirm({
            window: { title: item.name },
            content: `<p>${t("Mounted.LeaveOut", { rider: rider.name, mount: mountActor.name, name: item.name })}</p>`,
            rejectClose: false,
        });
        if (out) token.setTarget(false, { user: game.user, releaseOthers: false });
    }
}

export const Mounted = {
    register() {
        CastPipeline.after("a Mount puts the rider on its mount", 43, mount, { doors: ["action"] });
        Extensions.registerAfterAim("a rider left out of its mount's emanation", 45, leaveOut);
    },
};
