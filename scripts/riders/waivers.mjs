import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";

/**
 * Setting a check waiver back up (1.8.0). *Unstable Redundancies*: "You can't rely on your Unstable Redundancies again
 * until you spend 10 minutes setting them back up. If you spend 10 minutes retuning your innovation so you can use
 * unstable actions again, you can set up your Unstable Redundancies during the same time." An item authoring
 * `waivesCheck` is spent by its waiver (`flat-check`'s `waivable`); posting its own card outside an encounter is the
 * setup, and the end of the innovation's Lockout — a Retune — sets it up too.
 */
export const SPENT = "waiverSpent";

async function setUp(actor, onlyItem = null) {
    for (const item of actor?.items ?? []) {
        if (onlyItem && item !== onlyItem) continue;
        if (configOf(item, "waivesCheck") && item.getFlag(LIB_ID, SPENT)) {
            await item.unsetFlag(LIB_ID, SPENT);
            ui.notifications?.info(t("FlatCheck.SetUp", { item: item.name, actor: actor.name }));
        }
    }
}

export const Waivers = {
    register() {
        CastPipeline.after("a check waiver set up again", 60, async (cast, item) => {
            if (!configOf(item, "waivesCheck") || !item.getFlag(LIB_ID, SPENT)) return;
            if (game.combat?.started && game.combat.combatants.some((c) => c.actor === item.actor)) {
                ui.notifications?.warn(t("FlatCheck.SetUpInEncounter", { item: item.name }));
                return;
            }
            await setUp(item.actor, item);
        }, { doors: ["action", "feat"] });
    },

    registerHooks() {
        Hooks.on("deleteItem", async (item) => {
            if (item?.type !== "effect" || item.slug !== "unstable-lockout" || game.users?.activeGM?.id !== game.user?.id) return;
            await setUp(item.parent);
        });
    },
};
