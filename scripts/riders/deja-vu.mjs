import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { isAbilityUse } from "./data.mjs";

/**
 * A turn lived twice (1.9.0). *Déjà Vu*: "If the target fails, whatever actions the target uses on its next turn, it must
 * repeat on its following turn. The actions must be repeated in the same order and as close to the same specifics as
 * possible. For example, if the target makes an attack, it must repeat the attack against the same creature, if possible,
 * and if the target moves, it must move the same distance and direction, if possible, on its next turn. If the target can't
 * repeat an action, such as Casting a Spell that has been exhausted or needing to target a creature that has died, it can act
 * as it chooses for that action but becomes Stupefied 1 until the end of its turn."
 *
 * A rider effect with `repeatsTurn: true`: the holder's next turn is recorded — each Strike (with its target), each spell,
 * action or check action by slug, each move by its offset — and its following turn is held to it, act by act: a different
 * act where the recorded one is still possible is refused, saying what is due; one that can't be repeated (its spell spent,
 * its target dead) is let through and leaves stupefied 1 until the end of that turn; a move that differs is told to the GM.
 */
export const FLAG = "repeatsTurn";

/** Does `act` repeat `due`? Pure over two acts `{ kind, slug, target }`. */
export function repeats(due, act) {
    if (!due) return true;
    if (due.kind !== act.kind) return false;
    if (due.kind === "strike") return !due.target || due.target === act.target;
    return due.slug === act.slug;
}

const isGM = () => game.users?.activeGM?.id === game.user?.id;
const turnKey = (combat) => `${combat?.id}:${combat?.round}:${combat?.turn}`;
const effectOf = (actor) => (actor?.itemTypes?.effect ?? []).find((e) => e.flags?.[LIB_ID]?.[FLAG]);

function phaseOf(effect, actor) {
    const spec = effect.flags[LIB_ID][FLAG];
    const combat = game.combat;
    // By uuid: a token's synthetic actor reaches a check as another object than the combatant holds.
    const mine = !!actor && combat?.combatant?.actor?.uuid === actor.uuid;
    if (!mine) return { phase: null, spec };
    const key = turnKey(combat);
    if (!spec.recordTurn || spec.recordTurn === key) return { phase: "record", spec, key };
    if (!spec.enforceTurn || spec.enforceTurn === key) return { phase: "enforce", spec, key };
    return { phase: null, spec };
}

/** The act a use is: a Strike at a creature, or a spell, action or check action by slug. */
function actOf(item, context) {
    if (context?.type === "attack-roll") return { kind: "strike", slug: null, target: context.target?.actor ?? null };
    const option = [...(context?.options ?? [])].find((o) => /^action:[a-z-]+$/.test(o));
    if (option) return { kind: "action", slug: option.slice(7) };
    if (item) return { kind: item.type === "spell" ? "spell" : "action", slug: item.slug ?? item.name };
    return null;
}

async function record(effect, act, key) {
    const spec = effect.flags[LIB_ID][FLAG];
    await effect.setFlag(LIB_ID, FLAG, { ...spec, recordTurn: key, acts: [...(spec.acts ?? []), act] });
}

/** Is a recorded act still possible? A Strike's target alive, a spell not spent. */
function possible(actor, due) {
    if (due.kind === "strike") {
        const target = due.target ? fromUuidSync(due.target) : null;
        return !target || (target.hitPoints?.value ?? 1) > 0;
    }
    if (due.kind === "spell") {
        const spell = actor.itemTypes.spell.find((s) => s.slug === due.slug);
        if (!spell) return false;
        const entry = actor.items.get(spell.system?.location?.value ?? "");
        if (!entry || entry.system?.prepared?.value !== "prepared" || spell.isCantrip) return true;
        return Object.values(entry.system.slots ?? {}).some((slot) => (slot.prepared ?? []).some((p) => p.id === spell.id && !p.expended));
    }
    return true;
}

/** The enforcing turn's check of one act: true lets it through. */
async function enforce(actor, effect, act, key) {
    const spec = effect.flags[LIB_ID][FLAG];
    const index = Number(spec.done ?? 0);
    const due = (spec.acts ?? [])[index];
    if (!due) return true;
    const dueAct = { ...due, target: due.target };
    if (repeats(dueAct, act)) {
        await effect.setFlag(LIB_ID, FLAG, { ...spec, enforceTurn: key, done: index + 1 });
        return true;
    }
    if (possible(actor, due)) {
        ui.notifications?.warn(t("DejaVu.MustRepeat", { actor: actor.name, act: describe(due) }));
        return false;
    }
    await effect.setFlag(LIB_ID, FLAG, { ...spec, enforceTurn: key, done: index + 1 });
    await actor.createEmbeddedDocuments("Item", [{ type: "effect", name: t("DejaVu.Free", { name: effect.name }), img: effect.img,
        system: { duration: { value: 0, unit: "rounds", expiry: "turn-end", sustained: false }, rules: [{ key: "GrantItem", uuid: "Compendium.pf2e.conditionitems.Item.e1XGnhKNSQIm5IXg", alterations: [{ mode: "override", property: "badge-value", value: 1 }] }] } }]);
    return true;
}

function describe(due) {
    if (due.kind === "strike") return t("DejaVu.Strike", { target: due.target ? fromUuidSync(due.target)?.name ?? "" : "" });
    if (due.kind === "move") return t("DejaVu.Move", { dx: due.dx, dy: due.dy });
    return due.slug;
}

const startOf = new Map();

export const DejaVu = {
    register() {
        CastPipeline.before("a turn lived twice", 2, async (item) => {
            const actor = item?.actor;
            const effect = effectOf(actor);
            if (!effect || !isGM()) return true;
            const { phase, key } = phaseOf(effect, actor);
            const act = actOf(item, null);
            if (phase === "record" && act) { await record(effect, act, key); return true; }
            if (phase === "enforce" && act) return enforce(actor, effect, act, key);
            return true;
        }, { doors: ["spell", "action", "feat", "consumable"] });
        CheckPipeline.gate("a turn lived twice: its Strikes", 27, async (_check, context) => {
            const actor = context?.actor ?? context?.origin?.actor;
            const effect = effectOf(actor);
            if (!effect || !isGM() || !["attack-roll", "skill-check"].includes(context?.type)) return true;
            const act = actOf(null, context);
            if (!act || (act.kind === "action" && context.type !== "skill-check")) return true;
            if (act.kind === "strike") act.target = context.target?.actor?.uuid ?? null;
            const { phase, key } = phaseOf(effect, actor);
            if (phase === "record") { await record(effect, act, key); return true; }
            if (phase === "enforce") return enforce(actor, effect, act, key);
            return true;
        });
    },
    registerHooks() {
        Hooks.on("preUpdateToken", (token, changes) => {
            if ("x" in changes || "y" in changes) startOf.set(token.uuid, { x: token._source.x, y: token._source.y });
        });
        Hooks.on("updateToken", async (token, changes) => {
            if (!("x" in changes || "y" in changes) || !isGM()) return;
            const before = startOf.get(token.uuid);
            startOf.delete(token.uuid);
            const actor = token.actor;
            const effect = effectOf(actor);
            if (!effect || !before) return;
            const size = canvas.grid.size;
            const act = { kind: "move", dx: Math.round((token._source.x - before.x) / size), dy: Math.round((token._source.y - before.y) / size) };
            const { phase, key, spec } = phaseOf(effect, actor);
            if (phase === "record") return record(effect, act, key);
            if (phase !== "enforce") return;
            const index = Number(spec.done ?? 0);
            const due = (spec.acts ?? [])[index];
            await effect.setFlag(LIB_ID, FLAG, { ...spec, enforceTurn: key, done: index + 1 });
            if (!due || (due.kind === "move" && due.dx === act.dx && due.dy === act.dy)) return;
            await ChatMessage.create({ whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id), speaker: ChatMessage.getSpeaker({ actor }),
                content: `<p>${t("DejaVu.MoveDiffers", { actor: actor.name, due: describe(due), dx: act.dx, dy: act.dy })}</p>` });
        });
    },
};
