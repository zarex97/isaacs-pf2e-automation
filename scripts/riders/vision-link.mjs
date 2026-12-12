import { LIB_ID } from "../id.mjs";

/**
 * Two creatures sharing their sight (1.9.0). *Share Vision*: "For the duration of the hex, the two of you share any
 * vision-based senses (such as darkvision or low-light vision), but if either of you are Blinded or Dazzled, you both
 * are." A rider effect with `visionLink: { senses, conditions }` is made with a `Sense` rule for each of the other
 * creature's vision senses it lacks (the caster's on the target's effect, the target's on the caster's own), and keeps
 * that creature as its partner: one of `conditions` landing on the holder lands on the partner too, and goes when it goes.
 */
export const FLAG = "visionLink";
const MIRRORED = "mirroredFrom";
export const VISION_SENSES = ["darkvision", "greater-darkvision", "low-light-vision", "see-invisibility", "infrared-vision"];

/** The vision senses one creature has that another lacks. Pure over two lists of sense types. */
export function sensesToShare(partnerSenses, ownSenses, kinds = VISION_SENSES) {
    const own = new Set(ownSenses ?? []);
    return [...new Set(partnerSenses ?? [])].filter((type) => kinds.includes(type) && !own.has(type));
}

export const sensesOf = (actor) => [...(actor?.perception?.senses ?? [])].map((sense) => sense.type);

/** The source changes a rider effect needs to link its holder's sight to `partner`. */
export function linkSource(source, spec, holder, partner) {
    if (!partner) return source;
    const rules = sensesToShare(sensesOf(partner), sensesOf(holder), spec.senses ?? VISION_SENSES).map((selector) => ({ key: "Sense", selector, force: true }));
    source.system = { ...(source.system ?? {}), rules: [...(source.system?.rules ?? []), ...rules] };
    source.flags = foundry.utils.mergeObject(source.flags ?? {}, { [LIB_ID]: { [FLAG]: { partnerUuid: partner.uuid, conditions: spec.conditions ?? ["blinded", "dazzled"] } } });
    return source;
}

const isGM = () => game.users?.activeGM?.id === game.user?.id;

function partnersFor(actor, slug) {
    return (actor?.itemTypes?.effect ?? []).map((effect) => effect.flags?.[LIB_ID]?.[FLAG]).filter((spec) => spec?.partnerUuid && (spec.conditions ?? []).includes(slug))
        .map((spec) => fromUuidSync(spec.partnerUuid)).filter(Boolean).map((p) => p.actor ?? p);
}

export const VisionLink = {
    registerHooks() {
        Hooks.on("createItem", async (item) => {
            if (!isGM() || item.type !== "condition" || item.getFlag(LIB_ID, MIRRORED)) return;
            for (const partner of partnersFor(item.actor, item.slug)) {
                if (partner.hasCondition?.(item.slug)) continue;
                const source = item.toObject();
                delete source._id;
                source.flags = foundry.utils.mergeObject(source.flags ?? {}, { [LIB_ID]: { [MIRRORED]: item.uuid } });
                await partner.createEmbeddedDocuments("Item", [source]);
            }
        });
        Hooks.on("deleteItem", async (item) => {
            if (!isGM() || item.type !== "condition" || item.getFlag(LIB_ID, MIRRORED)) return;
            for (const partner of partnersFor(item.actor, item.slug)) {
                const ids = partner.itemTypes.condition.filter((c) => c.getFlag(LIB_ID, MIRRORED) === item.uuid).map((c) => c.id);
                if (ids.length) await partner.deleteEmbeddedDocuments("Item", ids);
            }
        });
    },
};
