import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { turnKey } from "../dependents/index.mjs";

/**
 * What Hide and Sneak need (1.8.0). pf2e rolls both whether or not the creature has anything to hide behind. Hide: "You
 * … attempt to hide behind cover or concealment"; Sneak follows from being hidden. A Hide or Sneak by a creature with no
 * cover effect and no concealment is put to its user — "do you have cover or concealment?" — and refused on a no.
 *
 * - `hidesAnywhere: { still }` on an item its holder owns, worn: no question — *Camouflage Pigmentation*: "While wearing
 *   your armor, you can Hide even without cover or concealment as long as you stay still". With `still`, only while the
 *   creature has not moved since its turn began (its token's moves are written down per turn).
 *   `while: "armor-innovation"` asks for the armor innovation to be worn; `actions: ["hide"]` lifts Hide alone — *Chameleon
 *   Suit*: "This doesn't allow you to Sneak without ending your movement in cover or concealment". A creature hidden this
 *   way with `still` that then moves, with no cover or concealment, is no longer hidden — "allowing you to blend in as
 *   long as you stay still". The key may sit on an effect a rider wrote out (`apply.config`).
 * - `concealmentNoHide: true` on an item: the concealment it grants does not count — *Multisensory Mask*: "you can't use
 *   this concealment to Hide or Sneak."
 */

const MOVED = "movedOnTurn";

/** Whether Hide or Sneak may go ahead without asking. Pure. */
export function mayHideUnasked({ coverOrConcealment, anywhere, still, moved }) {
    return !!(coverOrConcealment || (anywhere && (!still || !moved)));
}

/** The `hidesAnywhere` that lets this creature use this action with nothing to hide behind, if any. */
export function specApplies(spec, action, rollOptions) {
    if (!spec) return false;
    if (Array.isArray(spec.actions) && !spec.actions.includes(action)) return false;
    if (spec.while === "armor-innovation" && !rollOptions.includes("armor:granter:armor-innovation")) return false;
    return true;
}

function anywhereSpec(actor, action) {
    const options = actor.getRollOptions();
    return actor.items.map((i) => (i.isEquipped !== false ? configOf(i, "hidesAnywhere") : null)).find((spec) => specApplies(spec, action, options)) ?? null;
}

function concealedCounts(actor) {
    // `conditions`, not `itemTypes.condition`: a condition an item grants in memory only — the mask's — is in the first alone.
    const concealed = [...(actor.conditions ?? [])].filter((c) => c.slug === "concealed");
    return concealed.some((c) => {
        const by = actor.items.get(c.flags?.pf2e?.grantedBy?.id ?? "");
        return !(by && configOf(by, "concealmentNoHide"));
    });
}

const FOOLED = "fooledBy";

async function gate(_check, context) {
    if (context?.type !== "skill-check") return true;
    const options = context.options instanceof Set ? context.options : new Set(context.options ?? []);
    if (!options.has("action:hide") && !options.has("action:sneak")) return true;
    const actor = context.actor;
    if (!actor) return true;
    const cover = actor.itemTypes?.effect?.some((e) => e.slug === "effect-cover");
    const action = options.has("action:hide") ? "hide" : "sneak";
    const spec = anywhereSpec(actor, action);
    let anywhere = !!spec;
    // `playsDead` (1.9.0) — *Play Dead*: "It can Hide without any cover or concealment from creatures that don't realize it's
    // alive, so long as it's in a location where it wouldn't seem out of place … After being fooled once, they realize your
    // familiar is alive, and it can't Hide from them in that way again." A creature targeted that it already hid from this
    // way is remembered, and the Hide asks about cover as any other; otherwise the user says whether it would seem out of
    // place there — yes refuses — and those targeted are remembered.
    if (spec?.playsDead && !(cover || concealedCounts(actor))) {
        const targets = [...(game.user?.targets ?? [])].map((token) => token.actor?.uuid).filter(Boolean);
        const fooled = actor.getFlag(LIB_ID, FOOLED) ?? [];
        if (targets.some((uuid) => fooled.includes(uuid))) anywhere = false;
        else {
            const outOfPlace = await foundry.applications.api.DialogV2.confirm({
                window: { title: t("Hiding.Title") }, content: `<p>${t("Hiding.OutOfPlace", { actor: actor.name })}</p>`, rejectClose: false,
            });
            if (outOfPlace !== false) {
                ui.notifications?.warn(t("Hiding.Refused", { actor: actor.name }));
                return false;
            }
            if (targets.length) await actor.setFlag(LIB_ID, FOOLED, [...new Set([...fooled, ...targets])]);
            return true;
        }
    }
    const moved = actor.getFlag(LIB_ID, MOVED) === turnKey();
    if (mayHideUnasked({ coverOrConcealment: cover || concealedCounts(actor), anywhere, still: spec?.still, moved })) return true;
    const yes = await foundry.applications.api.DialogV2.confirm({
        window: { title: t("Hiding.Title") },
        content: `<p>${t(anywhere && moved ? "Hiding.Moved" : "Hiding.Ask", { actor: actor.name })}</p>`,
        rejectClose: false,
    });
    if (yes) return true;
    ui.notifications?.warn(t("Hiding.Refused", { actor: actor.name }));
    return false;
}

export const Hiding = {
    register() {
        CheckPipeline.gate("Hide and Sneak need cover or concealment", 24, gate);
    },
    registerHooks() {
        Hooks.on("updateToken", async (token, changes, _options, userId) => {
            if (userId !== game.user.id || (changes.x === undefined && changes.y === undefined) || !token.actor) return;
            if (token.actor.getFlag(LIB_ID, MOVED) !== turnKey()) await token.actor.setFlag(LIB_ID, MOVED, turnKey());
            // Hidden with nothing to hide behind, and moved: seen.
            const actor = token.actor;
            const spec = anywhereSpec(actor, "hide");
            if (!spec?.still || !actor.hasCondition?.("hidden")) return;
            const cover = actor.itemTypes?.effect?.some((e) => e.slug === "effect-cover");
            if (cover || concealedCounts(actor)) return;
            await actor.decreaseCondition("hidden", { forceRemove: true });
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("Hiding.Seen", { actor: actor.name })}</p>` });
        });
    },
};
