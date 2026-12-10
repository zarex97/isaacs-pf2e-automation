import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * A disguise that fools lesser detection (1.9.0). *Patron's Glamour*: "Detection spells of lower rank than this illusory
 * disguise give your patron's information rather than your own." What the spell then reads is the table's; the module tells
 * the GM it happened. `fooledDetection: { note }` on an effect (a rider's written-out effect carries it in `config`): when a
 * spell with the `detection` trait, of lower rank than the effect's level, is cast with its holder among the targets, the GM
 * is whispered `note`.
 */
export const KEY = "fooledDetection";

/** Is a detection spell of this rank fooled by a disguise of that level? Pure. */
export function fooled(spellRank, disguiseLevel) {
    return Number(spellRank) < Number(disguiseLevel);
}

export const FooledDetection = {
    register() {
        CastPipeline.after("a detection spell fooled by a disguise", 77, async (_cast, item) => {
            if (item?.type !== "spell" || !(item.system?.traits?.value ?? []).includes("detection")) return;
            const rank = Number(item.rank) || 1;
            for (const token of game.user?.targets ?? []) {
                const actor = token.actor;
                for (const effect of actor?.itemTypes?.effect ?? []) {
                    const spec = configOf(effect, KEY);
                    if (!spec || !fooled(rank, effect.system?.level?.value)) continue;
                    await ChatMessage.create({
                        whisper: game.users.filter((u) => u.isGM).map((u) => u.id),
                        content: `<p>${t("FooledDetection.Note", { spell: item.name, actor: actor.name, effect: effect.name })}</p><p>${game.i18n.localize(spec.note ?? "")}</p>`,
                    });
                }
            }
        });
    },
};
