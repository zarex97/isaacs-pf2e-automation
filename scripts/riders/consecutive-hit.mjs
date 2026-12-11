import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * A second hit in a row (1.9.0). *Wild Witch's Armaments*: "If you hit the same enemy with two consecutive nails Strikes, that
 * enemy takes additional slashing damage equal to half your level on the second Strike." pf2e writes the bonus behind a
 * toggle the player must remember.
 *
 * `consecutiveHit: { slug, option }` on an item: the holder's last attack is remembered; an attack with the weapon of that
 * slug, right after a hit with it on the same creature, switches the holder's toggle `option` on — so the bonus reaches that
 * Strike's damage — and any other attack, or any use between, switches it off.
 */
export const KEY = "consecutiveHit";
const LAST = "lastAttack";

/** Does this attack follow a hit of the same weapon on the same creature? Pure. */
export function follows(last, { slug, target }) {
    return !!last && last.hit === true && last.slug === slug && !!target && last.target === target;
}

function specOf(actor) {
    for (const item of actor?.items ?? []) {
        const spec = configOf(item, KEY);
        if (spec?.slug && spec?.option) return { spec, item };
    }
    return null;
}

async function setToggle(actor, found, on) {
    const current = actor.getRollOptions(["all"]).includes(found.spec.option);
    if (current === on) return;
    await actor.toggleRollOption("all", found.spec.option, found.item.id, on).catch(() => null);
}

export const ConsecutiveHit = {
    register() {
        // A `before` stage is synchronous: the toggle is switched alongside, in time for the Strike's damage roll.
        CheckPipeline.before("a second hit in a row", 39, (_check, context) => {
            if (context?.type !== "attack-roll") return;
            const actor = context.actor;
            const found = specOf(actor);
            if (!found) return;
            const slug = context.item?.slug ?? null;
            const target = context.target?.actor?.uuid ?? null;
            setToggle(actor, found, slug === found.spec.slug && follows(actor.getFlag(LIB_ID, LAST), { slug, target })).catch(() => null);
        });
        // Anything else used between two Strikes breaks the run.
        CastPipeline.after("a run of hits broken", 80, async (_cast, item) => {
            const actor = item?.actor;
            if (!actor || !specOf(actor) || !actor.isOwner) return;
            await actor.setFlag(LIB_ID, LAST, { slug: null, hit: false });
        }, { doors: ["spell", "action", "feat", "consumable"] });
    },
    registerHooks() {
        Hooks.on("createChatMessage", async (message, _options, userId) => {
            const context = message.flags?.pf2e?.context;
            if (userId !== game.user.id || context?.type !== "attack-roll") return;
            const actor = message.actor;
            const found = specOf(actor);
            if (!found) return;
            const hit = ["success", "criticalSuccess"].includes(context.outcome);
            const slug = message.item?.slug ?? null;
            const target = message.target?.actor?.uuid ?? context.target?.actor ?? null;
            await actor.setFlag(LIB_ID, LAST, { slug, target, hit });
            if (slug !== found.spec.slug) await setToggle(actor, found, false);
        });
    },
};
