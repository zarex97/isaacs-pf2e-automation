import { t } from "../i18n.mjs";
import { DamageBus } from "../lib/damage-bus.mjs";

/**
 * Nonlethal (1.8.0). *Nonlethal*: "Attacks with this weapon are nonlethal, and are used to knock creatures unconscious
 * instead of kill them." pf2e carries the trait and changes nothing at 0 Hit Points.
 *
 * Damage that is nonlethal — its roll options carry `item:trait:nonlethal` or `nonlethal` (a Strike with a nonlethal weapon,
 * a Launch through Contained Shrapnel) — and brings a creature to 0 Hit Points leaves it unconscious, not dying. Runs after
 * the knock-out (`conditions/index.mjs`), and takes back the dying it gave. A creature immune to nonlethal attacks (a
 * construct) takes none of it.
 */

/** Whether damage applied with these roll options is nonlethal. Pure. */
export function isNonlethal(options) {
    const all = options instanceof Set ? options : new Set(options ?? []);
    return (all.has("item:trait:nonlethal") || all.has("nonlethal")) && !all.has("lethal");
}

const activeGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;

async function afterDamage(actor, params, before) {
    if (!activeGM() || !isNonlethal(params?.rollOptions)) return;
    const after = actor.hitPoints?.value ?? 0;
    if (after > 0 || before <= 0) return;
    if (actor.getCondition?.("dying")) await actor.decreaseCondition("dying", { forceRemove: true });
    if (!actor.getCondition?.("unconscious")) await actor.increaseCondition("unconscious");
    if (actor.statuses?.has?.("dead")) await actor.toggleStatusEffect?.("dead", { overlay: true, active: false });
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${t("Nonlethal.KnockedOut", { actor: actor.name })}</p>` });
}

export const Nonlethal = {
    register() {
        // "Immune to … nonlethal attacks" — a construct's — is pf2e's immunity type, which pf2e's IWR never matches.
        DamageBus.before("no damage from a nonlethal attack to a creature immune to it", 4, (actor, params) => {
            if (!isNonlethal(params?.rollOptions)) return;
            if (!(actor?.system?.attributes?.immunities ?? []).some((immunity) => immunity.type === "nonlethal-attacks")) return;
            params.damage = 0;
        });
        DamageBus.after("nonlethal damage knocks out, not dying", 62, afterDamage);
    },
};
