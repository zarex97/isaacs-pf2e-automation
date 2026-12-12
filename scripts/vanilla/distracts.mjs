import { LIB_ID } from "../id.mjs";
import { resistsDisruption } from "../economy/steady.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { looksAbleToReact } from "../riders/reactions.mjs";
import { constructOf, turnKey } from "../dependents/index.mjs";
import { askOwner, reactionSpent, spendReaction } from "./would-take-damage.mjs";
import { forbiddenTrait, preAnswer } from "./arms-strike.mjs";

/**
 * A reaction to another creature's action, before it resolves (`distracts`, 1.8.0). *Distracting Explosion*: "Trigger A
 * creature within your reach uses a concentrate action. Make a melee Strike against the triggering creature with a weapon or
 * unarmed attack that is benefiting from your offensive boost. This Strike doesn't count toward your multiple attack
 * penalty, and your multiple attack penalty doesn't apply to this Strike. Unstable Function … If the attack hits, you
 * disrupt the triggering concentrate action. … If your innovation is a minion, it can take this reaction instead of you …
 * It uses your reaction for the turn to do so."
 *
 * `distracts: { trait: "concentrate" }` on an item its holder owns. A use (any door) with that trait by a creature that is
 * not the holder's ally and stands within its reach — or its construct innovation's — is put to the holder's owner first.
 * Taken, the holder's reaction is spent and the offensive-boosted Strike rolls at no multiple attack penalty: the weapon
 * innovation's, the fist for an armor innovation, or the construct's own for a construct innovation (which strikes from
 * its own space). Unstable and a hit, the triggering use is refused as disrupted. The item's card follows, its trait choice
 * already answered, so the Unstable check runs.
 */

const tokenOf = (actor) => actor?.getActiveTokens?.(true, false).find((t) => t.document?.parent === canvas?.scene) ?? null;

/** The Strike that carries the offensive boost, by innovation. */
function boostedStrike(actor, striker) {
    const strikes = (striker.system?.actions ?? []).filter((a) => a.type === "strike");
    if (striker !== actor) return strikes[0] ?? null;
    const opts = actor.getRollOptions();
    if (opts.includes("feature:armor-innovation")) return strikes.find((s) => s.item?.system?.category === "unarmed" || s.slug === "basic-unarmed") ?? null;
    return strikes.find((s) => s.item?.id === actor.flags?.pf2e?.innovationId) ?? null;
}

async function before(item) {
    const user = item?.actor;
    if (!user || !(item.system?.traits?.value ?? []).length) return true;
    const userToken = tokenOf(user);
    if (!userToken) return true;
    for (const token of canvas.scene?.tokens ?? []) {
        const holder = token.actor;
        if (!holder || holder === user || holder.isAllyOf?.(user) || !looksAbleToReact(holder) || reactionSpent(holder)) continue;
        const feat = holder.items.find((i) => configOf(i, "distracts"));
        const spec = feat ? configOf(feat, "distracts") : null;
        if (!spec || !item.system.traits.value.includes(spec.trait ?? "concentrate")) continue;
        const construct = holder.getRollOptions().includes("feature:construct-innovation") ? constructOf(holder) : null;
        const striker = construct ?? holder;
        const from = tokenOf(striker);
        const strike = boostedStrike(holder, striker);
        if (!from || !strike) continue;
        const reach = Number(striker.getReach?.({ action: "attack", weapon: strike.item })) || 5;
        if (from.distanceTo(userToken.object ?? userToken) > reach) continue;
        const choice = configOf(feat, "traitChoice");
        const unstableOpen = choice?.trait && !(await forbiddenTrait(holder, choice.trait));
        const labels = { take: t("Distracts.Take", { name: feat.name }), without: game.i18n.localize(choice?.without ?? "") || t("Distracts.Take", { name: feat.name }), with: game.i18n.localize(choice?.with ?? "") };
        const answer = await askOwner(holder, {
            actorName: holder.name, itemName: feat.name, amount: 0, labels,
            choices: choice?.trait ? (unstableOpen ? ["without", "with"] : ["without"]) : ["take"],
            declineLabel: t("Distracts.Decline"),
            question: t("Distracts.Question", { user: user.name, item: item.name, name: feat.name, striker: striker.name }),
        });
        if (!answer) continue;
        await spendReaction(holder);
        if (answer !== "take") preAnswer(feat, answer);
        if (construct) await construct.setFlag(LIB_ID, "commanded", { turn: turnKey(), actions: 1 });
        // "doesn't count toward your multiple attack penalty": the first variant, and an ability's Strike (`rider:volley`).
        // pf2e reads the target from the user's targets: the triggering creature for this Strike, the user's own after.
        const kept = [...(game.user.targets ?? [])];
        const posted = game.messages.size;
        (userToken.object ?? userToken).setTarget(true, { user: game.user, releaseOthers: true });
        try {
            await strike.variants[0].roll({ options: ["rider:volley", "distracting-explosion"], createMessage: true });
        } finally {
            (userToken.object ?? userToken).setTarget(false, { user: game.user, releaseOthers: true });
            for (const token of kept) token.setTarget(true, { user: game.user, releaseOthers: false });
        }
        // This Strike's own card only: a Strike another gate refused posts none.
        const outcome = game.messages.size > posted ? [...game.messages].reverse().find((m) => m.flags?.pf2e?.context?.type === "attack-roll")?.flags?.pf2e?.context?.outcome : null;
        const hit = outcome === "success" || outcome === "criticalSuccess";
        if (hit) await (outcome === "criticalSuccess" ? strike.critical : strike.damage)?.({ createMessage: true });
        setTimeout(() => void game.pf2e.rollItemMacro(feat.uuid), 0);
        if (answer === "with" && hit) {
            // *Steady Spellcasting* (1.9.0): a spell it would disrupt may hold.
            if (await resistsDisruption(user, item)) return true;
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: holder }), content: `<p>${t("Distracts.Disrupted", { user: user.name, item: item.name, name: feat.name })}</p>` });
            return false;
        }
        return true;
    }
    return true;
}

export const Distracts = {
    register() {
        CastPipeline.before("a reaction to a concentrate action", 2, before, { doors: ["spell", "action", "feat", "consumable"] });
    },
};
