import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";
import { Sustain, canSustain, roundFor } from "./sustain.mjs";
import { OfferedAt } from "../economy/offered-at.mjs";

/**
 * Sustaining another spell (1.9.0). *Cackle*: "You Sustain a spell." *Effortless Concentration*: "You immediately gain the
 * effects of a Sustain action for one of your active class spells." *Hex Master*: "when you cast Cackle to sustain a hex,
 * you gain the effects of Sustain for all your active hexes that have a duration of sustained."
 *
 * `sustainsAnother: { count, trait, allWithTrait, allIfHolds }` on the item used:
 *  - the spells it can Sustain are the holder's Sustain actions (`riders/sustain.mjs`) that may be Sustained now — not in
 *    the round they were cast, not twice in a round — and, with `trait`, only those whose spell carries it;
 *  - with none, the use is refused with a reason; with one, it is Sustained; with several, the user picks one;
 *  - `allWithTrait` with `allIfHolds: "<slug>"`: a holder who has that item Sustains every one with the trait instead.
 * A spell Sustained this way counts as Sustained this turn, its own Sustain (a growth, a repeat) happening as the action's.
 */
export const KEY = "sustainsAnother";

/** The spell or effect a Sustain action keeps going, for its traits. */
function sustainedOf(actor, action) {
    const spec = action.getFlag(LIB_ID, "sustain") ?? {};
    if (spec.spellUuid) return fromUuidSync(spec.spellUuid);
    const effect = spec.effectId ? actor.items.get(spec.effectId) : null;
    const origin = effect?.flags?.pf2e?.origin?.uuid ?? effect?.system?.context?.origin?.item;
    return (origin ? fromUuidSync(origin) : null) ?? effect;
}

/** The holder's Sustain actions that may be Sustained now, with the trait if one is asked. */
export function candidates(actor, { trait = null } = {}) {
    const round = roundFor(actor);
    return (actor?.items ?? []).filter((item) => {
        const spec = item.getFlag?.(LIB_ID, "sustain");
        if (!spec || !canSustain(spec, round)) return false;
        if (!trait) return true;
        return (sustainedOf(actor, item)?.system?.traits?.value ?? []).includes(trait);
    });
}

const holds = (actor, slug) => !!slug && (actor?.items ?? []).some((item) => item.slug === slug);

async function pick(actor, item, options) {
    if (options.length <= 1) return options;
    const picked = await foundry.applications.api.DialogV2.wait({
        window: { title: item.name },
        content: `<p>${t("SustainAnother.Pick", { actor: actor.name })}</p>`,
        buttons: options.map((action) => ({ action: action.id, label: action.name })),
        rejectClose: false,
    });
    return options.filter((action) => action.id === picked);
}

export const SustainAnother = {
    register() {
        // Offered at a trigger, it is offered only with something to Sustain (*Effortless Concentration*).
        OfferedAt.registerCondition((actor, item) => {
            const spec = configOf(item, KEY);
            return !spec || candidates(actor, { trait: spec.trait ?? null }).length > 0;
        });
        CastPipeline.before("a Sustain needs a spell to keep going", 13, (item) => {
            const spec = configOf(item, KEY);
            if (!spec || !item.actor) return true;
            if (candidates(item.actor, { trait: spec.trait ?? null }).length > 0) return true;
            ui.notifications?.warn(t("SustainAnother.Nothing", { actor: item.actor.name, name: item.name }));
            return false;
        }, { doors: ["spell", "action", "feat"] });
        CastPipeline.after("a Sustain of another spell", 60, async (_cast, item) => {
            const spec = configOf(item, KEY);
            const actor = item?.actor;
            if (!spec || !actor) return;
            const all = spec.allWithTrait && holds(actor, spec.allIfHolds);
            const options = candidates(actor, { trait: all ? spec.allWithTrait : spec.trait ?? null });
            const chosen = all ? options : await pick(actor, item, options);
            for (const action of chosen) await Sustain.apply({ apply: { type: "sustain" } }, { item: action, actor, riderItem: item });
        }, { doors: ["spell", "action", "feat"] });
    },
};
