import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { askOwner } from "../vanilla/would-take-damage.mjs";

/**
 * `sacrificedForSpell: { trait, perRank }` (1.9.0) — *Kindling*: "Once per day as a free action when you Cast a Spell that
 * has the fire trait, deals damage, and doesn't have a duration, you can sacrifice your familiar. Your familiar is
 * immediately slain, and you gain a status bonus to that spell's damage equal to twice the spell rank."
 *
 * Casting such a spell with a living familiar that holds the ability asks the master's owner. Taken, the familiar drops to
 * 0 Hit Points and dead before anything is rolled, and the caster carries an effect adding `perRank` × rank status damage
 * to that spell, gone with its first damage roll or at the turn's end. Dead, the familiar is asked about no more until it
 * is replaced at the next rest — which is the "once per day".
 */

const EFFECT = "kindlingBonus";
const SEAL = "seal";
const ELEMENTS = ["air", "earth", "fire", "metal", "water", "wood"];

/** Whether a spell qualifies: the trait, damage, no duration. Pure on its facts. */
export function kindles({ traits = [], damaging = false, duration = "" }, trait = "fire") {
    return traits.includes(trait) && damaging && !String(duration ?? "").trim();
}

export const Kindling = {
    register() {
        CastPipeline.before("a familiar sacrificed to a spell", 9, async (spell, options) => {
            const caster = spell?.actor;
            if (!caster || spell.type !== "spell") return true;
            const familiar = game.actors.find((a) => a.type === "familiar" && a.system?.master?.id === caster.id);
            if (!familiar || !((familiar.system.attributes.hp.value ?? 0) > 0)) return true;
            const ability = familiar.items.find((i) => configOf(i, "sacrificedForSpell"));
            const spec = ability && configOf(ability, "sacrificedForSpell");
            if (!spec) return true;
            const facts = { traits: spell.system?.traits?.value ?? [], damaging: Object.keys(spell.system?.damage ?? {}).length > 0, duration: spell.system?.duration?.value };
            // `seal` (1.9.0) — *Seal-Bearer*: the element inscribed at the day's preparations counts as well as fire.
            const seal = familiar.getFlag(LIB_ID, SEAL);
            if (![spec.trait ?? "fire", seal].filter(Boolean).some((trait) => kindles(facts, trait))) return true;
            const rank = Number(options?.rank ?? spell.rank) || 1;
            const bonus = (Number(spec.perRank) || 2) * rank;
            const answer = await askOwner(caster, {
                actorName: caster.name, itemName: ability.name, amount: 0, choices: ["sacrifice"],
                labels: { sacrifice: t("Kindling.Take", { familiar: familiar.name, bonus }) },
                question: t("Kindling.Question", { familiar: familiar.name, spell: spell.name, bonus }),
            });
            if (answer !== "sacrifice") return true;
            await familiar.update({ "system.attributes.hp.value": 0 });
            const dead = familiar.getActiveTokens?.(true, false)?.[0];
            if (dead) await dead.actor?.toggleStatusEffect?.("dead", { active: true, overlay: true });
            await caster.createEmbeddedDocuments("Item", [{
                type: "effect", name: t("Kindling.Effect", { spell: spell.name }), img: ability.img,
                system: {
                    rules: [{ key: "FlatModifier", selector: "spell-damage", type: "status", value: bonus, predicate: [`item:slug:${spell.slug}`] }],
                    duration: { value: 0, unit: "rounds", expiry: "turn-end", sustained: false },
                },
                flags: { [LIB_ID]: { [EFFECT]: spell.slug } },
            }]);
            await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: caster }), content: `<p>${t("Kindling.Done", { familiar: familiar.name, spell: spell.name, bonus })}</p>` });
            return true;
        }, { doors: ["spell"] });
    },
    registerHooks() {
        // `inscribesSeal: true` — *Seal-Bearer*: "During your daily preparations, you can inscribe a symbol or seal upon your
        // shikigami that corresponds to the air, earth, fire, metal, water, or wood element." Asked at the master's night's rest.
        Hooks.on("pf2e.restForTheNight", async (master) => {
            if (game.users?.activeGM?.id !== game.user?.id) return;
            const familiar = game.actors.find((a) => a.type === "familiar" && a.system?.master?.id === master?.id && a.items.some((i) => configOf(i, "inscribesSeal") === true));
            if (!familiar) return;
            const element = await askOwner(master, {
                actorName: master.name, itemName: t("Kindling.SealTitle"), amount: 0, choices: ELEMENTS,
                labels: Object.fromEntries(ELEMENTS.map((e) => [e, game.i18n.localize(CONFIG.PF2E?.traits?.[e] ?? e)])), question: t("Kindling.SealQuestion", { familiar: familiar.name }),
            });
            if (ELEMENTS.includes(element)) await familiar.setFlag(LIB_ID, SEAL, element);
            else await familiar.unsetFlag(LIB_ID, SEAL);
        });
        // The bonus is that cast's alone: its first damage roll spends it.
        Hooks.on("createChatMessage", async (message) => {
            if (message.flags?.pf2e?.context?.type !== "damage-roll") return;
            const actor = message.actor;
            const slug = message.item?.slug;
            if (!actor?.isOwner || !slug) return;
            const spent = actor.itemTypes.effect.filter((e) => e.flags?.[LIB_ID]?.[EFFECT] === slug).map((e) => e.id);
            if (spent.length && game.user === (game.users.activeGM ?? game.user)) await actor.deleteEmbeddedDocuments("Item", spent);
        });
    },
};
