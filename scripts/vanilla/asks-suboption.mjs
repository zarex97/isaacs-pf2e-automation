import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * A suboption asked as a spell is cast or Sustained (1.9.0). *Multifaceted Will*: "When you cast or Sustain manifest will,
 * you can choose any tradition's manifestation." pf2e writes the tradition as a toggle with suboptions on the spell's aura
 * effect, set by hand on the sheet at any time.
 *
 * `asksSuboption: { spell, effect, option }` on an item: on the cast of the spell with that slug, and each Sustain of it, the
 * caster's owner is asked which of the `option` toggle's suboptions holds, among those pf2e offers, on the effect whose
 * compendium source is `effect` — wherever it stands (on a charge, after *Seneschal Witch Dedication*).
 */
export const KEY = "asksSuboption";
const SUSTAIN = "sustain";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The spec on the caster for a cast or Sustain of `slug`, or null. */
function specFor(actor, slug) {
    for (const item of actor?.items ?? []) {
        const spec = configOf(item, KEY);
        if (spec?.spell === slug) return spec;
    }
    return null;
}

/** The suboptions a toggle offers, as pf2e prepared them: `[{ value, label, selected }]`. */
export function offeredSuboptions(toggle) {
    return (toggle?.suboptions ?? []).map((s) => ({ value: s.value, label: s.label, selected: !!s.selected }));
}

function effectOf(caster, spec) {
    const holders = new Set([caster, ...(caster.getFlag(LIB_ID, "charges") ?? []).map((uuid) => fromUuidSync(uuid)).filter(Boolean)]);
    for (const actor of holders) {
        const found = actor.itemTypes?.effect?.find((e) => e.sourceId === spec.effect
            && (actor === caster || e.flags?.[LIB_ID]?.withEffect?.actorUuid === caster.uuid));
        if (found) return found;
    }
    return null;
}

async function ask(caster, spec) {
    let effect = effectOf(caster, spec);
    for (let tries = 0; !effect && tries < 20; tries++) {
        await wait(250);
        effect = effectOf(caster, spec);
    }
    if (!effect) return;
    const holder = effect.actor;
    const rule = (effect.rules ?? []).find((r) => r.key === "RollOption" && r.option === spec.option);
    const domain = rule?.domain ?? "all";
    const toggle = holder.synthetics?.toggles?.[domain]?.[spec.option];
    const choices = offeredSuboptions(toggle);
    if (choices.length < 2) return;
    const picked = await foundry.applications.api.DialogV2.wait({
        window: { title: effect.name },
        content: `<p>${t("AsksSuboption.Ask", { name: effect.name })}</p>`,
        buttons: choices.map((c) => ({ action: c.value, label: game.i18n.localize(c.label), default: c.selected })),
        rejectClose: false,
    });
    if (!choices.some((c) => c.value === picked)) return;
    await holder.toggleRollOption(domain, spec.option, effect.id, true, picked);
}

export const AsksSuboption = {
    register() {
        CastPipeline.after("a suboption asked on a cast or Sustain", 75, async (_cast, item) => {
            const caster = item?.actor;
            if (!caster) return;
            const sustained = item.getFlag?.(LIB_ID, SUSTAIN);
            const slug = item.type === "spell" ? item.slug
                : sustained ? (caster.items.get(sustained.effectId ?? "")?.slug ?? fromUuidSync(sustained.spellUuid ?? "")?.slug) : null;
            const spec = slug ? specFor(caster, slug) : null;
            if (!spec) return;
            ask(caster, spec).catch((error) => console.error("Isaac's PF2e Automation | a suboption asked", error));
        }, { doors: ["spell", "action"] });
    },
};
