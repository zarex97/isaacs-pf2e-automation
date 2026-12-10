import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { ActorPreparation } from "../lib/actor-preparation.mjs";
import { CheckPipeline } from "../lib/check-pipeline.mjs";
import { innovationItemOf } from "./innovation-item.mjs";

/**
 * Someone else's innovation (1.8.0). Armor: "everyone except you is untrained in it, even if they would normally be trained
 * (or better) in medium armor." Weapon: "everyone except you is untrained in it". pf2e grants the innovation as a plain
 * armor or weapon, so a copy handed to another creature is used at that creature's own proficiency.
 *
 * The inventor's innovation is marked with its inventor (`flags[LIB_ID].innovationOf`, the actor's uuid) and keeps the mark
 * when it is handed over. Worn by anyone else, the suit gives no proficiency to Armor Class; struck with by anyone else, the
 * weapon's attack roll has none.
 */

const MARK = "innovationOf";
const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;

/** Whether an item is an innovation marked as someone else's. Pure. */
export function isForeign(markedBy, actorUuid) {
    return !!markedBy && !!actorUuid && markedBy !== actorUuid;
}

async function mark(actor) {
    if (!isActiveGM() || !actor?.isOfType?.("character")) return;
    const item = innovationItemOf(actor);
    if (item && item.getFlag(LIB_ID, MARK) !== actor.uuid) await item.setFlag(LIB_ID, MARK, actor.uuid);
}

/**
 * The weapon specialization damage pf2e would add at a proficiency rank — its own rules: 2 at expert, 3 at master, 4 at
 * legendary, doubled by greater weapon specialization. Untrained, the wielder of someone else's innovation earns none. Pure.
 */
export function specializationOf({ rank = 0, specialization = false, greater = false }) {
    if (!specialization || rank < 2) return 0;
    return Math.min(rank, 4) * (greater ? 2 : 1);
}

const foreignOn = (item, actor) => isForeign(item?.flags?.[LIB_ID]?.[MARK], actor?.uuid);

export const ForeignInnovation = {
    register() {
        ActorPreparation.after("someone else's innovation armor gives no proficiency", 55, (actor) => {
            const armor = actor.wornArmor;
            if (!foreignOn(armor, actor) || typeof actor.createArmorStatistic !== "function") return;
            const ranks = actor.system.proficiencies?.defenses?.[armor.category];
            if (!ranks || !ranks.rank) return;
            const rank = ranks.rank;
            ranks.rank = 0;
            try {
                const statistic = actor.createArmorStatistic();
                actor.armorClass = statistic.dc;
                actor.system.attributes.ac = foundry.utils.mergeObject(statistic.getTraceData(), { attribute: statistic.attribute ?? "dex" });
            } finally {
                ranks.rank = rank;
            }
        });
        // pf2e's weapon specialization reads the wielder's own rank for the weapon's category (`item:proficiency:rank`), out
        // of reach; it is cancelled instead, for this weapon only.
        ActorPreparation.after("someone else's innovation earns no weapon specialization", 55, (actor) => {
            const modifiers = actor.synthetics?.modifiers;
            if (!modifiers) return;
            const list = (modifiers["strike-damage"] ??= []);
            list.push((options) => {
                const weapon = options?.resolvables?.weapon;
                if (!foreignOn(weapon, actor)) return null;
                const all = actor.rollOptions?.all ?? {};
                const value = specializationOf({
                    rank: actor.system.proficiencies?.attacks?.[weapon.category]?.rank ?? 0,
                    specialization: !!all["feature:weapon-specialization"],
                    greater: !!all["feature:greater-weapon-specialization"],
                });
                if (!value) return null;
                return new game.pf2e.Modifier({ slug: "foreign-innovation-untrained", label: t("ForeignInnovation.Untrained"), modifier: -value, type: "untyped" });
            });
        });
        CheckPipeline.before("someone else's innovation weapon is used untrained", 34, (check, context) => {
            if (context?.type !== "attack-roll") return;
            const actor = context.actor ?? check?.actor;
            if (!foreignOn(context.item, actor) || typeof check?.delete !== "function") return;
            const proficiency = check.modifiers?.find?.((modifier) => modifier.slug === "proficiency");
            if (!proficiency) return;
            check.delete(proficiency);
        });
    },

    registerHooks() {
        Hooks.once("ready", async () => {
            for (const actor of game.actors ?? []) await mark(actor);
        });
        Hooks.on("createItem", (item) => mark(item.parent));
        Hooks.on("updateActor", (actor, changes) => {
            if (foundry.utils.hasProperty(changes, "flags.pf2e.innovationId") || foundry.utils.hasProperty(changes, "flags.system.innovationId")) mark(actor);
        });
    },
};
