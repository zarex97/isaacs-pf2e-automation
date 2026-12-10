import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { testPredicate } from "../lib/roll-options.mjs";

/**
 * An effect taken at daily preparations, its choice made then (1.8.0). *Offensive Boost*: "If your innovation is armor,
 * the boost applies to … your melee Strikes with one weapon you choose during daily preparations." pf2e ships the effect
 * (*Effect: Offensive Boost*) for the player to drag on and lets it name any weapon.
 *
 * `preparesEffect: { uuid, flag, choose: "melee-weapon", predicate }`: at a night's rest (`pf2e.restForTheNight`) a holder
 * the predicate allows is asked for one of its melee weapons; the effect is created with its `ChoiceSet` of that `flag`
 * already answered, and the holder's previous copy goes.
 */

/** The weapons a choice may name. Pure over plain `{ id, isMelee, category }`. */
export function preparedChoices(weapons, choose) {
    if (choose !== "melee-weapon") return weapons;
    return weapons.filter((weapon) => weapon.isMelee && weapon.category !== "unarmed");
}

const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;

async function prepare(actor) {
    if (!isActiveGM() || !actor?.isOfType?.("character")) return;
    for (const item of actor.items) {
        const spec = configOf(item, "preparesEffect");
        if (!spec?.uuid || !testPredicate(spec.predicate ?? [], actor.getRollOptions())) continue;
        const weapons = preparedChoices(actor.itemTypes.weapon, spec.choose);
        if (weapons.length === 0) continue;
        const rows = weapons.map((weapon) => `<option value="${weapon.id}">${weapon.name}</option>`).join("");
        const picked = await foundry.applications.api.DialogV2.prompt({
            window: { title: item.name },
            content: `<p>${t("PreparesEffect.Ask", { name: item.name })}</p><select name="pick">${rows}</select>`,
            ok: { label: t("PreparesEffect.Choose"), callback: (_event, button) => button.form.elements.pick.value },
            rejectClose: false,
        });
        if (!picked) continue;
        const source = (await fromUuid(spec.uuid))?.toObject();
        if (!source) continue;
        source.system.rules = (source.system.rules ?? []).map((rule) => (rule.key === "ChoiceSet" && rule.flag === spec.flag ? { ...rule, selection: picked } : rule));
        source.system.context = { origin: { actor: actor.uuid, token: null, item: item.uuid, spellcasting: null, rollOptions: [] }, target: null, roll: null };
        source._stats = { ...(source._stats ?? {}), compendiumSource: spec.uuid };
        const previous = actor.itemTypes.effect.filter((effect) => effect.sourceId === spec.uuid);
        if (previous.length) await actor.deleteEmbeddedDocuments("Item", previous.map((effect) => effect.id));
        await actor.createEmbeddedDocuments("Item", [source]);
    }
}

/**
 * A weapon prepared at daily preparations (`preparesWeapon`, 1.8.0). *Megaton Strike*: "Armor … To use a melee weapon for
 * this, you must have prepared it in advance with special contraptions when you make your daily preparations."
 * `preparesWeapon: { flag, choose: "melee-weapon", predicate }`: at a night's rest a holder the predicate allows names one
 * of its melee weapons, recorded on the holder as `flags.<module>.preparedWeapon.<flag>` for a rule to inject
 * (`{actor|flags.isaacs-pf2e-automation.preparedWeapon.<flag>}`).
 */
async function prepareWeapon(actor) {
    if (!isActiveGM() || !actor?.isOfType?.("character")) return;
    for (const item of actor.items) {
        const spec = configOf(item, "preparesWeapon");
        if (!spec?.flag || !testPredicate(spec.predicate ?? [], actor.getRollOptions())) continue;
        const weapons = preparedChoices(actor.itemTypes.weapon, spec.choose);
        if (weapons.length === 0) continue;
        const rows = weapons.map((weapon) => `<option value="${weapon.id}">${weapon.name}</option>`).join("");
        const picked = await foundry.applications.api.DialogV2.prompt({
            window: { title: item.name },
            content: `<p>${t("PreparesEffect.AskWeapon", { name: item.name })}</p><select name="pick">${rows}</select>`,
            ok: { label: t("PreparesEffect.Choose"), callback: (_event, button) => button.form.elements.pick.value },
            rejectClose: false,
        });
        if (picked) await actor.update({ [`flags.isaacs-pf2e-automation.preparedWeapon.${spec.flag}`]: picked });
    }
}

export const PreparesEffect = {
    registerHooks() {
        Hooks.on("pf2e.restForTheNight", async (actor) => {
            await prepare(actor);
            await prepareWeapon(actor);
        });
    },
};
