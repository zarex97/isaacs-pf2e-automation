import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { AttackLedger, isHitWith } from "../economy/attack-ledger.mjs";

/**
 * A maneuver that follows a Strike that hit (`followsStrike`, 1.8.0). *Explosive Maneuver*: "Requirements Your last
 * action was a successful Strike against a foe using your weapon innovation. … choose Grapple, Shove, or Trip. Your
 * weapon innovation must have a weapon trait that matches the action you chose … You take the chosen action against the
 * same foe as your previous successful Strike, using the same multiple attack penalty as your previous successful
 * Strike. You still increase your multiple attack penalty after the Grapple, Shove, or Trip, as normal."
 *
 * `followsStrike: { weapon: "innovation", maneuvers: ["grapple", "shove", "trip"] }`. The use is refused unless the
 * holder's last act (`AttackLedger.lastAct`) was a hit with the weapon; the maneuvers the weapon has a trait for are
 * offered; once the use is posted the chosen one is rolled at the Strike's target with the Strike's multiple attack
 * penalty, and written down as an attack, so the next attack this turn counts it.
 */

/** The maneuvers a weapon has a trait for, of those offered. Pure. */
export function maneuversFor(traits, offered) {
    const have = new Set(traits ?? []);
    return (offered ?? []).filter((maneuver) => have.has(maneuver));
}

/** Chosen at the gate, rolled once posted: item uuid → { maneuver, target, map }. */
const pending = new Map();

const weaponOf = (actor, spec) => (spec?.weapon === "innovation" ? actor.items.get(actor.flags?.pf2e?.innovationId) : null);

async function before(item) {
    const spec = configOf(item, "followsStrike");
    const actor = item?.actor;
    if (!spec || !actor) return true;
    const weapon = weaponOf(actor, spec);
    const act = AttackLedger.lastAct(actor);
    if (!weapon || !isHitWith(act, weapon.id)) {
        ui.notifications?.warn(t("FollowsStrike.NoHit", { actor: actor.name, name: item.name, weapon: weapon?.name ?? "" }));
        return false;
    }
    const choices = maneuversFor(weapon.system?.traits?.value, spec.maneuvers);
    if (!choices.length) {
        ui.notifications?.warn(t("FollowsStrike.NoTrait", { name: item.name, weapon: weapon.name }));
        return false;
    }
    const label = (slug) => game.i18n.localize(CONFIG.PF2E.weaponTraits?.[slug] ?? slug);
    const maneuver = choices.length === 1 ? choices[0] : await foundry.applications.api.DialogV2.wait({
        window: { title: item.name },
        content: `<p>${t("FollowsStrike.Question", { name: item.name })}</p>`,
        buttons: choices.map((choice) => ({ action: choice, label: label(choice) })),
        rejectClose: false,
    });
    if (!choices.includes(maneuver)) return false;
    pending.set(item.uuid, { maneuver, target: act.target, map: act.map ?? 0 });
    return true;
}

async function after(_cast, item) {
    const chosen = pending.get(item?.uuid);
    if (!chosen) return;
    pending.delete(item.uuid);
    const actor = item.actor;
    const target = chosen.target ? await fromUuid(chosen.target) : null;
    if (target?.object) target.object.setTarget(true, { user: game.user, releaseOthers: true });
    const modifiers = chosen.map ? [new game.pf2e.Modifier({ slug: "multiple-attack-penalty", label: t("FollowsStrike.Map"), modifier: chosen.map, type: "untyped" })] : [];
    await game.pf2e.actions[chosen.maneuver]?.({ actors: [actor], modifiers });
    // "You still increase your multiple attack penalty": the maneuver is an attack this turn.
    AttackLedger.record(actor, { item: null, target: chosen.target });
}

export const FollowsStrike = {
    register() {
        CastPipeline.before("a maneuver after a Strike that hit", 6, before, { doors: ["action", "feat"] });
        CastPipeline.after("the maneuver, at the Strike's target", 42, after, { doors: ["action", "feat"] });
    },
};
