/**
 * Counterspell (Prepared) (#235): a reaction as a foe casts a spell the caster has prepared (`feats/counterspell-prepared.json`).
 *
 * The caster expends a prepared slot as if it had cast the spell, then rolls a counteract check against the foe's spell DC at the rank of
 * the spell it expended: on a success the spell ends before it resolves. The Wizard's Clever Counterspell widens it to a prepared spell that
 * shares a trait; Shrink Spell takes 5 feet off the burst or emanation of a spell it fails to counteract (10 off a cone or line); Reflect
 * Spell turns a countered spell on its caster alone.
 *
 *   counterspellPlugin({ modifier, clever, shrink, reflect })   `modifier`: the counteract check's, the caster's spell attack
 */
import { saveAction } from "../engine/actions.mjs";
import { isUp } from "../engine/state.mjs";
import { counteractChance, rollCounteract } from "../rules/counteract.mjs";

const RANK_TRAITS = new Set(["concentrate", "manipulate", "arcane", "divine", "occult", "primal", "spell", "cantrip", "attack", "incapacitation"]);

/** Whether two spells share a trait that is not a tradition or a casting trait (Clever Counterspell). */
const shares = (a, b) => (a.traits ?? []).some((t) => !RANK_TRAITS.has(t) && (b.traits ?? []).includes(t));

export function counterspellPlugin({ modifier, clever = false, shrink = false, reflect = false }) {
    return {
        id: "counterspell",
        on: {
            actionStart: ({ fight, actor, action, choice, owner }) => {
                if (actor.side === owner.side || !action.spell || choice.countered || owner.reactionUsed || !isUp(owner) || !isUp(actor)) return;
                const targetRank = action.rank ?? 1;
                const spend = owner.spec.actions.filter((a) => a.spell && a.resource?.slot && owner.slots[a.resource.slot] > 0 && ((a.slug && a.slug === action.slug) || (clever && shares(a, action))))
                    .sort((a, b) => a.resource.slot - b.resource.slot)[0];
                if (!spend) return;
                const rank = spend.resource.slot;
                const dc = actor.spec.spellDC ?? 10 + (actor.level ?? 1) + 7;
                // Only a spell worth stopping: the chance it ends, times what the foe's action is, against the slot that is lost.
                if (counteractChance(modifier, dc, rank, targetRank) < 0.35) return;
                owner.slots[rank] -= 1;
                owner.reactionUsed = true;
                const r = rollCounteract(fight.rng, { modifier, dc, rank, targetRank });
                fight.emit("counteract", { actor: owner, target: { kind: "spell", caster: actor, action }, ...r });
                if (r.success) {
                    choice.countered = true;
                    if (reflect && action.kind === "save") saveAction(fight, actor, { action, targets: [actor] });
                } else if (shrink && action.area && action.area.type !== "single" && !action.duration) {
                    const cut = action.area.type === "cone" || action.area.type === "line" ? 10 : 5;
                    choice.action = { ...action, area: { ...action.area, size: Math.max(5, action.area.size - cut) } };
                }
            },
        },
    };
}
