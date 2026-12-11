import { LIB_ID } from "../id.mjs";
import { riderOptions, testPredicate } from "../lib/roll-options.mjs";

/**
 * An emanation that acts on whoever begins a turn in it (1.9.0). *Manifest Will*: "Any creature that begins its turn in the
 * emanation is affected based on your patron's tradition." pf2e's `Aura` grants on contact, never at a turn's start.
 *
 * A rider effect with `startAura: { radius, options: { <tradition>: [riders] } }` keeps its caster's tradition and the
 * cast's rank: as any combatant's turn starts with its token within `radius` feet of the holder's, the riders for that
 * tradition run on it, `{rank}` and `{rank2}` in them read as the rank and twice it.
 */
export const FLAG = "startAura";

/** The riders for a tradition, the rank written in. Pure. */
export function ridersFor(spec, tradition, rank) {
    const list = spec?.options?.[tradition];
    if (!Array.isArray(list)) return [];
    const r = Math.max(1, Number(rank) || 1);
    return JSON.parse(JSON.stringify(list).replaceAll("\"{rank}\"", String(r)).replaceAll("\"{rank2}\"", String(r * 2)).replaceAll("{rank}", String(r)).replaceAll("{rank2}", String(r * 2)));
}

const isGM = () => game.users?.activeGM?.id === game.user?.id;

export const StartAura = {
    registerHooks() {
        Hooks.on("pf2e.startTurn", async (combatant) => {
            const token = combatant?.token;
            if (!isGM() || !token?.actor) return;
            for (const holderToken of token.parent?.tokens ?? []) {
                const holder = holderToken.actor;
                for (const effect of (holder?.itemTypes?.effect ?? []).filter((e) => e.flags?.[LIB_ID]?.[FLAG])) {
                    const spec = effect.flags[LIB_ID][FLAG];
                    const feet = holderToken.object && token.object ? holderToken.object.distanceTo(token.object) : Infinity;
                    if (feet > (Number(spec.radius) || 10)) continue;
                    const tradition = holder.flags?.system?.manifestWillTradition || spec.tradition;
                    const item = spec.itemUuid ? fromUuidSync(spec.itemUuid) : effect;
                    // Each rider's own predicate, read from the holder: an ally only, a living or undead creature only.
                    const options = riderOptions({ originActor: holder, targetActor: token.actor, item });
                    const riders = ridersFor(spec, tradition, spec.rank).filter((rider) => testPredicate(rider.predicate, options));
                    if (!riders.length) continue;
                    const { applyRiderList, postNotes } = await import("./apply.mjs");
                    const context = { actor: token.actor, target: token, originActor: holder, originToken: holderToken, item, riderItem: effect,
                        eventTarget: null, adjustments: [], notes: [], prompts: [], choices: [], moves: [], picks: [] };
                    await applyRiderList(riders, context);
                    if (context.notes.length) await postNotes({ notes: context.notes, item, originActor: holder, actor: token.actor, outcome: null });
                }
            }
        });
    },
};
