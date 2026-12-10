import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { Extensions } from "../targeting/extensions.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";

/**
 * A ward against the summoned (1.8.0). *Portable Seal*: "When a creature with the summoned trait attempts to enter the
 * seal's area or make a melee Strike against a creature in that area, the summoned creature must attempt a Will save.
 * Success The action occurs normally, and the creature is immune to the effects of this portable seal this round. Failure
 * The movement or Strike is disrupted, but the creature is immune to further effects of the portable seal this round.
 * Critical Failure The movement or Strike is disrupted."
 *
 * `seals: { dc, traits, minutes }` on an item with a placed area: a Region stays where it was put — through the encounter
 * it was put down in, or `minutes` outside one. A creature with one of `traits` stepping in, or making a melee Strike at
 * a creature inside, is stopped while it rolls Will against `dc`: a success lets it through (the step made for it), a
 * failure disrupts the action, and either leaves it immune to that seal for the round; a critical failure disrupts it.
 */

const KEY = "seals";
const SEAL = "seal";
const isActiveGM = () => game.users.activeGM?.id === game.user.id;
/** A flag key for a creature: a uuid's dots would make it a path. */
const keyOf = (actor) => String(actor?.uuid ?? "").replaceAll(".", "_");
const roundKey = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}` : `t${Math.floor(game.time.worldTime / 6)}`);
const seals = (scene = canvas.scene) => [...(scene?.regions ?? [])].filter((r) => r.flags?.[LIB_ID]?.[SEAL]);
const centreAt = (pos, token) => ({ x: pos.x + (token.width * canvas.grid.size) / 2, y: pos.y + (token.height * canvas.grid.size) / 2, elevation: 0 });

/** What a Will save against the seal does: `{ passes, immune }`. Pure. */
export function sealOutcome(outcome) {
    if (outcome === "criticalSuccess" || outcome === "success") return { passes: true, immune: true };
    if (outcome === "failure") return { passes: false, immune: true };
    return { passes: false, immune: false };
}

function answers(region, actor) {
    const spec = region.flags[LIB_ID][SEAL];
    const traits = actor?.system?.traits?.value ?? [];
    if (!(spec.traits ?? ["summoned"]).some((trait) => traits.includes(trait))) return false;
    return spec.immune?.[keyOf(actor)] !== roundKey();
}

async function save(region, actor, what) {
    const spec = region.flags[LIB_ID][SEAL];
    const roll = await actor.getStatistic?.("will")?.roll({ dc: { value: Number(spec.dc) || 20 }, skipDialog: true, label: spec.name });
    const outcome = ["criticalFailure", "failure", "success", "criticalSuccess"][roll?.degreeOfSuccess ?? 0];
    const result = sealOutcome(outcome);
    if (result.immune) await region.setFlag(LIB_ID, `${SEAL}.immune`, { ...(spec.immune ?? {}), [keyOf(actor)]: roundKey() });
    if (!result.passes) await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t(what === "strike" ? "Seal.StrikeDisrupted" : "Seal.MoveDisrupted", { actor: actor.name, name: spec.name })}</p>` });
    return result;
}

async function made(config, regions) {
    const spec = configOf(config?.item, KEY);
    if (!spec || !regions?.length) return;
    const encounter = game.combat?.started ? game.combat.id : null;
    await canvas.scene.createEmbeddedDocuments("Region", [{
        name: config.item.name,
        shapes: regions[0].toObject().shapes,
        color: "#d4af37",
        visibility: CONST.REGION_VISIBILITY.ALWAYS,
        flags: { [LIB_ID]: { [SEAL]: { name: config.item.name, dc: Number(spec.dc) || 20, traits: spec.traits ?? ["summoned"], immune: {}, encounter, expiresAt: encounter ? null : game.time.worldTime + (Number(spec.minutes) || 1) * 60 } } },
    }]);
}

export const Seal = {
    register() {
        Extensions.registerAfterAim("a seal against the summoned", 23, made);
        // A melee Strike at a creature inside: the attacker saves first; disrupted, the Strike is not rolled.
        CheckPipeline.gate("a seal against the summoned: Strikes", 26, async (_check, context) => {
            if (context?.type !== "attack-roll") return true;
            const options = context.options instanceof Set ? context.options : new Set(context.options ?? []);
            if (!options.has("item:melee") && !options.has("melee")) return true;
            const attacker = context.actor;
            const target = context.target?.token ?? null;
            if (!attacker || !target) return true;
            const doc = target.document ?? target;
            for (const region of seals(doc.parent)) {
                if (!region.testPoint(centreAt(doc._source ?? doc, doc)) || !answers(region, attacker)) continue;
                const { passes } = await save(region, attacker, "strike");
                if (!passes) return false;
            }
            return true;
        });
    },
    registerHooks() {
        // Stepping in: stopped, the save rolled, and on a success the step made for it.
        Hooks.on("preMoveToken", (token, movement, operation) => {
            if (operation?.forcedMovement || operation?.[LIB_ID]?.sealPass) return;
            for (const region of seals(token.parent)) {
                const from = centreAt(movement.origin ?? token._source, token);
                const to = centreAt(movement.destination ?? token._source, token);
                if (!region.testPoint(to) || region.testPoint(from) || !answers(region, token.actor)) continue;
                ui.notifications.info(t("Seal.Saving", { actor: token.name, name: region.name }));
                const destination = { x: movement.destination.x, y: movement.destination.y };
                void (async () => {
                    const { passes } = await save(region, token.actor, "move");
                    if (passes) await token.update(destination, { [LIB_ID]: { sealPass: true } });
                })();
                return false;
            }
        });
        Hooks.on("deleteCombat", async (combat) => {
            if (!isActiveGM()) return;
            for (const region of seals()) if (region.flags[LIB_ID][SEAL].encounter === combat.id) await region.delete();
        });
        Hooks.on("updateWorldTime", async (now) => {
            if (!isActiveGM()) return;
            for (const region of seals()) {
                const at = region.flags[LIB_ID][SEAL].expiresAt;
                if (at !== null && now >= at) await region.delete();
            }
        });
    },
};
