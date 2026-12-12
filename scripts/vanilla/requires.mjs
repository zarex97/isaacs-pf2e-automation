import { constructOf, ownerOf } from "../dependents/index.mjs";
import { testPredicate } from "../lib/roll-options.mjs";
import { configOf } from "../lib/config-of.mjs";
import { t } from "../i18n.mjs";
import { chooseHeldWeapon, heldWeapons, weaponDamageTypes } from "../riders/weapon.mjs";
import { VARIANT } from "../targeting/index.mjs";
import { LIB_ID } from "../id.mjs";
import { AttackLedger } from "../economy/attack-ledger.mjs";
import { throwable } from "../riders/perspective.mjs";
import { trainedLores } from "../riders/share-lore.mjs";

/** The flag on the caster that carries the multiple attack penalty chosen for a cast's attacks to its riders. */
/**
 * *Toolbearer* (1.9.0): "So long as your familiar is adjacent to you, you can draw and replace the tools as part of the
 * action that uses them as if you were wearing them." A toolkit given to the familiar (flagged `carriedByFamiliar`) counts
 * as the master's own while that familiar stands within 5 feet, and not farther.
 */
function toolsFromFamiliar(actor, slugs) {
    const kit = (actor?.items ?? []).find((i) => slugs.includes(i.slug) && i.flags?.[LIB_ID]?.carriedByFamiliar);
    const familiar = kit ? game.actors?.get?.(kit.flags[LIB_ID].carriedByFamiliar) : null;
    const mine = actor?.getActiveTokens?.(true, false)?.[0];
    const its = familiar?.getActiveTokens?.(true, false)?.[0];
    return !!mine && !!its && mine.document.parent === its.document.parent && mine.distanceTo(its) <= 5;
}

export const ATTACK_NUMBER = "attackNumber";

/** `targetWithin` in feet: a number, or `"reach"` — the user's reach for an Interact (*Helpful Tinkering*, 1.8.0). */
export function withinFeet(within, actor) {
    if (within === "reach") return Number(actor?.getReach?.({ action: "interact" })) || 5;
    return Number(within);
}

/**
 * Which action counts can be spent: every one the spell offers, and — when each action buys a target
 * (`targetsPerAction`) — only those that pay for every creature targeted. *Blazing Bolt*: "For each additional
 * action you use when Casting the Spell, you can fire an additional ray at a different target". Fewer targets than
 * actions is a ray not fired, never refused. Empty: more targets than the most actions can pay for.
 */
export function actionChoices(counts, targets, perAction) {
    const sorted = [...counts].map(Number).filter((n) => n > 0).sort((a, b) => a - b);
    return perAction ? sorted.filter((n) => n >= targets) : sorted;
}

/**
 * What a spell needs before it can be cast. *Weapon Storm*: "You swing a weapon you're holding" — with nothing in
 * hand there is nothing to swing, and the cast is refused before anything is aimed. `requires` on a table entry.
 */
export function unmetRequirement(spell, options = {}) {
    const requires = configOf(spell, "requires");
    // `{ targetTraits, atRank }`: every target has one of the traits — *Impart Empathy*'s "1 animal", and from 4th rank
    // "also target plants and fungi".
    if (requires && typeof requires === "object" && Array.isArray(requires.targetTraits)) {
        const rank = Number(options?.rank) || Number(spell?.rank) || 1;
        const traits = [...requires.targetTraits, ...Object.entries(requires.atRank ?? {}).filter(([at]) => rank >= Number(at)).flatMap(([, list]) => list)];
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        if (targets.length === 0 || !targets.every((token) => traits.some((trait) => (token.actor?.system?.traits?.value ?? []).includes(trait)))) {
            return t("Requires.TargetTraits", { name: spell.name, traits: traits.join(", ") });
        }
        // …and on to whatever else it asks: *Tangibility Resonator*'s "one incorporeal creature within 15 feet".
    }
    // `{ targetAllTraits, targetMaxLevelRank }`: every trait, and a level no greater than the rank — *Bind Undead*'s "1
    // mindless undead creature with a level no greater than bind undead's spell rank".
    if (requires && typeof requires === "object" && (Array.isArray(requires.targetAllTraits) || requires.targetMaxLevelRank)) {
        const rank = Number(options?.rank) || Number(spell?.rank) || 1;
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        const ok = targets.length > 0 && targets.every((token) => (requires.targetAllTraits ?? []).every((trait) => (token.actor?.system?.traits?.value ?? []).includes(trait))
            && (!requires.targetMaxLevelRank || (Number(token.actor?.level) || 0) <= rank));
        if (!ok) return t("Requires.TargetAllTraits", { name: spell.name, traits: (requires.targetAllTraits ?? []).join(", "), rank });
    }
    // `{ casterNotTraits }`: the caster is none of them — *Blood Duplicate*'s "you can't cast this spell if you don't have blood".
    if (requires && typeof requires === "object" && Array.isArray(requires.casterNotTraits)) {
        // The traits as prepared — a character's come from its ancestry and its effects, not its source.
        const own = [...(spell?.actor?.traits ?? spell?.actor?.system?.traits?.value ?? [])];
        if (requires.casterNotTraits.some((trait) => own.includes(trait))) return t("Requires.CasterNotTraits", { name: spell.name, traits: requires.casterNotTraits.join(", ") });
    }
    // `{ targetBleeds, orLastHit }` (1.9.0): the target takes persistent bleed damage, or the caster's last act was a hit on it
    // with a weapon dealing `orLastHit` — *Blood in the Water*'s "The target is taking persistent bleed damage or your last
    // action dealt slashing damage to the target".
    if (requires && typeof requires === "object" && requires.targetBleeds) {
        const target = [...(globalThis.game?.user?.targets ?? [])][0];
        const bleeding = (target?.actor?.itemTypes?.condition ?? []).some((c) => c.slug === "persistent-damage" && c.system?.persistent?.damageType === "bleed");
        const last = AttackLedger.lastAct(spell?.actor);
        // The Strike's own weapon: an armament a feat grants is a weapon only in the Strike, its item the feat.
        const strike = last?.item ? (spell.actor.system?.actions ?? []).find((action) => action.item?.id === last.item) : null;
        const weapon = strike?.item ?? (last?.item ? spell.actor.items.get(last.item) : null);
        const types = [weapon?.system?.damage?.damageType, ...Object.values(weapon?.system?.damageRolls ?? {}).map((r) => r.damageType)].filter(Boolean);
        const slashed = !!requires.orLastHit && last?.kind === "strike" && ["success", "criticalSuccess"].includes(last.outcome)
            && last.target === target?.document?.uuid && types.includes(requires.orLastHit);
        if (!bleeding && !slashed) return t("Requires.BleedOrSlash", { name: spell.name, type: requires.orLastHit ?? "" });
    }
    // `{ strikeTagged }` (1.9.0): the user has a Strike with an item carrying the tag — *Sympathetic Strike*'s witch's armaments.
    if (requires && typeof requires === "object" && requires.strikeTagged) {
        const actions = spell?.actor?.system?.actions ?? [];
        if (!actions.some((action) => (action.item?.system?.traits?.otherTags ?? []).includes(requires.strikeTagged))) {
            return t("Requires.StrikeTagged", { name: spell.name });
        }
    }
    // `{ targetsSelf }` (1.9.0): no target but the caster — *Patron's Glamour*'s Illusory Disguise, "only to disguise yourself".
    if (requires && typeof requires === "object" && requires.targetsSelf) {
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        if (targets.some((token) => token.actor !== spell?.actor)) return t("Requires.TargetsSelf", { name: spell.name });
    }
    // `{ targetsHostile }`: two targets, each hostile to the other — *Fated Healing*'s "2 creatures who are hostile toward each other".
    if (requires && typeof requires === "object" && requires.targetsHostile) {
        const [a, b] = [...(globalThis.game?.user?.targets ?? [])].map((token) => token.actor);
        const both = [...(globalThis.game?.user?.targets ?? [])].length === 2;
        if (!both || !a?.isEnemyOf?.(b)) return t("Requires.TargetsHostile", { name: spell.name });
    }
    // `{ targetCondition }`: every target has it — *Dreaming Potential*'s "1 willing sleeping creature", unconscious.
    if (requires && typeof requires === "object" && requires.targetCondition) {
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        if (targets.length === 0 || !targets.every((token) => token.actor?.hasCondition?.(requires.targetCondition))) {
            return t("Requires.TargetCondition", { name: spell.name, condition: requires.targetCondition });
        }
    }
    // `{ targetNotTraits }`: no target has any of them — *Spiritual Renewal*'s "1 living creature", not undead or construct.
    if (requires && typeof requires === "object" && Array.isArray(requires.targetNotTraits)) {
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        if (targets.length === 0 || targets.some((token) => requires.targetNotTraits.some((trait) => (token.actor?.system?.traits?.value ?? []).includes(trait)))) {
            return t("Requires.TargetNotTraits", { name: spell.name, traits: requires.targetNotTraits.join(", ") });
        }
    }
    // `{ targetSameSize, targetWithin }`: one creature the caster's size, within so many feet — *Reflected Beauty*'s "a
    // willing creature that's the same size as you and that you can see within 30 feet".
    if (requires && typeof requires === "object" && (requires.targetSameSize || requires.targetWithin)) {
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        const own = spell?.actor?.getActiveTokens?.(true, false)?.[0];
        const size = spell?.actor?.size;
        const ok = targets.length === 1 && targets.every((token) => (!requires.targetSameSize || token.actor?.size === size)
            && (!requires.targetWithin || (own && own.distanceTo(token) <= withinFeet(requires.targetWithin, spell.actor))));
        if (!ok) return t(requires.targetSameSize ? "Requires.SameSizeWithin" : "Requires.Within", { name: spell.name, feet: withinFeet(requires.targetWithin, spell?.actor) || "" });
    }
    // `{ casterPredicate }`: the user's own roll options satisfy it — *Overdrive Ally*'s "You are currently in overdrive" (a
    // success or a critical success, never a failure's).
    if (requires && typeof requires === "object" && Array.isArray(requires.casterPredicate)) {
        const options = new Set(spell?.actor?.getRollOptions?.() ?? []);
        if (!testPredicate(requires.casterPredicate, options)) return t("Requires.CasterState", { name: spell.name });
    }
    // `{ targetAlly }`: every target is an ally of the user, not the user — *Overdrive Ally*'s "Choose an ally".
    if (requires && typeof requires === "object" && requires.targetAlly) {
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        const actor = spell?.actor;
        if (targets.length === 0 || targets.some((token) => !token.actor || token.actor === actor || !token.actor.isAllyOf?.(actor))) return t("Requires.TargetAlly", { name: spell.name });
    }
    // `{ innovationWorn }`: the user wears the armor pf2e records as its innovation — *Electrify Armor*'s "You are wearing your
    // armor innovation".
    if (requires && typeof requires === "object" && requires.innovationWorn) {
        const item = spell?.actor?.items?.get?.(spell.actor.flags?.pf2e?.innovationId ?? "");
        if (!item?.isOfType?.("armor") || !item.isEquipped) return t("Requires.InnovationWorn", { name: spell.name });
    }
    // `{ targetMaxSize: "med" }` (1.8.0): one target no larger than that — the *Net*'s "a Medium or smaller creature".
    if (requires && typeof requires === "object" && requires.targetMaxSize) {
        const order = ["tiny", "sm", "med", "lg", "huge", "grg"];
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        const most = order.indexOf(requires.targetMaxSize);
        if (targets.length !== 1 || targets.some((token) => order.indexOf(token.actor?.size ?? "med") > most)) return t("Requires.TargetMaxSize", { name: spell.name, size: game.i18n.localize(CONFIG.PF2E?.actorSizes?.[requires.targetMaxSize] ?? requires.targetMaxSize) });
    }
    // `{ carries: [slug] }` (1.8.0): the user has one of these items on them — *Haphazard Repair*'s "having a repair kit as
    // normal". Dropped does not count.
    if (requires && typeof requires === "object" && Array.isArray(requires.carries)) {
        const has = (spell?.actor?.items ?? []).some((item) => requires.carries.includes(item.slug) && item.system?.equipped?.carryType !== "dropped")
            || toolsFromFamiliar(spell?.actor, requires.carries);
        if (!has) return t("Requires.Carries", { name: spell.name });
    }
    // `{ innovationAdjacent }` (1.8.0): the item pf2e records as the innovation is on the user (held, worn or carried), or
    // its construct stands within 5 feet — *Haphazard Repair*'s "you do need to be adjacent to it (including holding or
    // wearing it)".
    if (requires && typeof requires === "object" && requires.innovationAdjacent) {
        const actor = spell?.actor;
        const item = actor?.items?.get?.(actor.flags?.pf2e?.innovationId ?? "");
        const near = item?.isOfType?.("physical") ? item.system?.equipped?.carryType !== "dropped"
            : (() => {
                const construct = constructOf(actor);
                const own = actor?.getActiveTokens?.(true, false)?.[0];
                const its = construct?.getActiveTokens?.(true, false)?.[0];
                return !!(own && its && own.distanceTo(its) <= 5);
            })();
        if (!near) return t("Requires.InnovationAdjacent", { name: spell.name });
    }
    // `{ freeHand }`: a hand not holding anything — *Tamper*'s "using a free hand". pf2e counts them (`handsFree`).
    if (requires && typeof requires === "object" && requires.freeHand) {
        const free = Number(spell?.actor?.handsFree);
        if (Number.isFinite(free) && free < 1) return t("Requires.FreeHand", { name: spell.name });
    }
    // `{ targetEnemyInReach }`: one enemy within the user's reach — *Tamper*'s "an enemy in your reach". The reach is
    // pf2e's `manipulate` reach, the one an Interact uses, falling back to the base reach.
    if (requires && typeof requires === "object" && requires.targetEnemyInReach) {
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        const actor = spell?.actor;
        const own = actor?.getActiveTokens?.(true, false)?.[0];
        const reach = Number(actor?.system?.attributes?.reach?.manipulate ?? actor?.system?.attributes?.reach?.base) || 5;
        const ok = targets.length === 1 && own && targets.every((token) => token.actor && token.actor.isEnemyOf?.(actor) && own.distanceTo(token) <= reach);
        if (!ok) return t("Requires.TargetEnemyInReach", { name: spell.name, feet: reach });
    }
    // `{ heldGroups }`: a held weapon of one of those groups — *Shillelagh*'s "1 club or staff you hold".
    if (requires && typeof requires === "object" && Array.isArray(requires.heldGroups)) {
        const held = heldWeapons(spell?.actor).filter((weapon) => requires.heldGroups.includes(weapon.system?.group));
        return held.length > 0 ? null : t("Requires.HeldGroups", { name: spell.name, groups: requires.heldGroups.join(", ") });
    }
    // *Shift Perspective*: "one item of light Bulk or less that you're holding".
    if (requires === "held-light" && !throwable([...(spell?.actor?.items ?? [])])) return t("Requires.HeldLight", { name: spell.name });
    if (requires === "held-weapon" && heldWeapons(spell?.actor).length === 0) return t("Requires.HeldWeapon", { name: spell.name });
    // *Earthbind*: "you hamper a target's flight" — every creature targeted is off the ground.
    if (requires === "flying-target") {
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        if (targets.length === 0 || targets.some((token) => !((Number(token.document?._source?.elevation ?? token.document?.elevation ?? token.elevation) || 0) > 0))) return t("Requires.FlyingTarget", { name: spell.name });
    }
    // *Telekinetic Haul*: "1 unattended object of up to 80 Bulk with no dimension longer than 20 feet" — loot or a
    // vehicle, four squares across at most.
    if (requires === "object-target") {
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        const object = (token) => ["loot", "vehicle"].includes(token.actor?.type) && Math.max(token.document?.width ?? 1, token.document?.height ?? 1) <= 4
            && (Number(token.actor?.inventory?.bulk?.value?.normal) || 0) <= 80;
        if (targets.length === 0 || !targets.every(object)) return t("Requires.ObjectTarget", { name: spell.name });
    }
    // *Peaceful Rest*: "Target 1 corpse" — a creature at 0 Hit Points, or marked dead.
    if (requires === "corpse-target") {
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        const dead = (token) => token.actor && ((token.actor.hitPoints?.value ?? 1) <= 0 || token.actor.statuses?.has?.("dead"));
        if (targets.length === 0 || !targets.every(dead)) return t("Requires.CorpseTarget", { name: spell.name });
    }
    // *Animal Vision*: "Target 1 animal".
    if (requires === "animal-target") {
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        if (targets.length === 0 || !targets.every((token) => (token.actor?.system?.traits?.value ?? []).includes("animal"))) return t("Requires.AnimalTarget", { name: spell.name });
    }
    // *Familiar's Call*: "Target your familiar" — the caster's own, and nothing else. No target is a familiar out of sight,
    // up to 100 miles off, which the table brings.
    if (requires === "own-familiar" || requires === "own-companion") {
        const caster = spell?.actor;
        const mine = (actor) => actor?.type === "familiar" && actor.system?.master?.id === caster?.id;
        // *1.9.0* "your companion" takes the caster's familiar too, and any creature the module keeps as its dependent.
        const ours = requires === "own-companion" ? (actor) => mine(actor) || ownerOf(actor) === caster : mine;
        // "If you Cast a Spell that can target only a familiar when you don't have a familiar, the spell does nothing."
        const living = (actor) => actor && (Number(actor.system?.attributes?.hp?.value) || 0) > 0;
        const has = game.actors?.some?.((actor) => ours(actor) && living(actor));
        if (!has) return t(requires === "own-familiar" ? "Requires.NoFamiliar" : "Requires.NoCompanion", { name: spell.name });
        const targets = [...(globalThis.game?.user?.targets ?? [])];
        if (targets.some((token) => !ours(token.actor))) return t(requires === "own-familiar" ? "Requires.OwnFamiliar" : "Requires.OwnCompanion", { name: spell.name });
    }
    return null;
}

/**
 * *Spiritual Armament*: "The damage type is the same as the chosen weapon (or any of its types for a versatile weapon).
 * The attack deals spirit damage instead if that would be more detrimental to the creature (as determined by the
 * GM)." pf2e ships the spell as one variant per damage type; the caster picks a weapon in hand and one of its types —
 * or spirit — and that variant is cast. `variantFromWeapon`: `{ <damage type>: <overlay id> }`.
 */
export async function weaponVariant(spell, options) {
    const overlays = configOf(spell, "variantFromWeapon");
    if (!overlays || typeof spell?.loadVariant !== "function" || options?.[VARIANT]) return true;
    const weapon = await chooseHeldWeapon(spell.actor, spell.name);
    if (!weapon) return true;
    const types = [...weaponDamageTypes(weapon), "spirit"].filter((type) => overlays[type]);
    if (types.length === 0) return true;
    const label = (type) => game.i18n.localize(CONFIG.PF2E?.damageTypes?.[type] ?? type);
    const type = types.length === 1 ? types[0] : await foundry.applications.api.DialogV2.wait({
        window: { title: spell.name },
        content: `<p>${t("Weapon.ChooseType", { weapon: weapon.name })}</p>`,
        buttons: types.map((ty) => ({ action: ty, label: label(ty) })),
        rejectClose: false,
    });
    if (!type) return false;
    const variant = spell.loadVariant({ overlayIds: [overlays[type]], castRank: spell.rank });
    if (variant && options) options[VARIANT] = variant;
    return true;
}

/**
 * A spell cast with a variable number of actions, pf2e's variants keyed by the count. *Blazing Bolt*: one action
 * for 2d6, "If you spend 2 or more actions Casting the Spell, the damage increases to 4d6". `actionVariants`:
 * `{ "1": <overlay id>, "2": <overlay id>, "3": <overlay id> }`; `targetsPerAction`: one creature per action, "to a
 * maximum of three rays targeting three different targets for 3 actions". With `sameAttackPenalty` the cast also
 * asks the penalty every attack of the cast rolls at — "you don't increase your multiple attack penalty until after
 * you make all the spell attack rolls" — and leaves it on the caster for the riders (`ATTACK_NUMBER`).
 */
export async function actionVariant(spell, options) {
    const variants = configOf(spell, "actionVariants");
    // No variants, one creature per action — *Infuse Vitality*: "The number of targets is equal to the number of actions
    // you spent casting this spell." The targets say how many were spent; more than the spell's most is refused.
    if (!variants && configOf(spell, "targetsPerAction") === true && !options?.[VARIANT]) {
        const max = mostActions(spell);
        const targets = [...(game.user?.targets ?? [])].filter((token) => token.actor).length;
        if (max && targets > max) {
            ui.notifications.warn(t("Actions.TooManyTargets", { name: spell.name, max, targets }));
            return false;
        }
        return true;
    }
    if (!variants || typeof spell?.loadVariant !== "function" || options?.[VARIANT]) return true;
    const perAction = configOf(spell, "targetsPerAction") === true;
    const targets = [...(game.user?.targets ?? [])].filter((token) => token.actor && token.actor !== spell.actor).length;
    const counts = actionChoices(Object.keys(variants), targets, perAction);
    if (counts.length === 0) {
        ui.notifications.warn(t("Actions.TooManyTargets", { name: spell.name, max: Math.max(...Object.keys(variants).map(Number)), targets }));
        return false;
    }
    const penalty = configOf(spell, "sameAttackPenalty") === true;
    const select = penalty
        ? `<label>${t("Actions.Penalty")} <select name="attackNumber">${[[1, t("Actions.MapFirst")], [2, t("Actions.MapSecond")], [3, t("Actions.MapThird")]].map(([n, label]) => `<option value="${n}">${label}</option>`).join("")}</select></label>`
        : "";
    const chosen = await foundry.applications.api.DialogV2.wait({
        window: { title: spell.name },
        content: `<p>${t(perAction ? "Actions.ChoosePerTarget" : "Actions.Choose", { targets })}</p>${select}`,
        buttons: counts.map((n) => ({
            action: String(n),
            label: t(n === 1 ? "Actions.One" : "Actions.Many", { n }),
            callback: (_event, button) => ({ count: n, attackNumber: Number(button.form?.elements?.attackNumber?.value) || 1 }),
        })),
        rejectClose: false,
    });
    if (!chosen?.count) return false;
    if (penalty) await spell.actor?.setFlag(LIB_ID, ATTACK_NUMBER, { item: (spell.original ?? spell).id, value: chosen.attackNumber });
    const variant = spell.loadVariant({ overlayIds: [variants[String(chosen.count)]], castRank: spell.rank });
    if (variant && options) options[VARIANT] = variant;
    return true;
}

/** The most actions a spell can be cast with: "1 to 3" is 3. */
export function mostActions(spell) {
    const value = String(spell?.system?.time?.value ?? "");
    const numbers = value.match(/\d+/g)?.map(Number) ?? [];
    return numbers.length ? Math.max(...numbers) : null;
}

/** The flag on the caster that keeps what was chosen as a spell was cast, by spell: `{ [spellId]: { [flag]: value } }`. */
export const CAST_CHOICES = "castChoices";

/**
 * A choice the caster makes as the spell is cast, for its riders to read. *Seal Fate*: "Choose one type of damage from
 * the following list: acid, bludgeoning, cold, electricity, fire, piercing, slashing, sonic, or void." `castChoice`:
 * `{ flag, prompt, choices }` — damage types are labelled as pf2e labels them. Kept on the caster (`CAST_CHOICES`),
 * and read back by a rider's `"$cast"` (`preselect`) or `"$cast:<flag>"` (`carries`).
 *
 * `fields` asks for words or numbers instead of a button: *Timely Reminder*'s message and when, *Spell Immunity*'s
 * spell. `[{ key, label, type: "text" | "number", options }]`, each kept under its `key`; `options` makes it a list to pick
 * from — *Glowing Trail*'s visible or invisible.
 */
export async function castChoice(spell, options) {
    const spec = configOf(spell, "castChoice");
    // The rank it is being cast at, which a heightened cast passes in: the sheet's spell is at its own.
    const rank = Number(options?.rank) || Number(spell.rank) || 0;
    const key = `${CAST_CHOICES}.${(spell.original ?? spell).id}`;
    if (Array.isArray(spec?.fields) && spec.fields.length > 0) return askFields(spell, spec, key, rank);
    if (!spec?.flag || !Array.isArray(spec.choices) || spec.choices.length === 0) return true;
    // A choice only some ranks ask — *Enlarge*: "Heightened (6th) Choose either the 2nd-rank or 4th-rank version". Below
    // `fromRank` nothing is asked, and nothing an earlier cast chose is left to be read.
    // …and one some ranks stop asking — *Environmental Endurance* protects from both from 3rd: `toRank`.
    const outside = (Number(spec.fromRank) > 0 && rank < Number(spec.fromRank)) || (Number(spec.toRank) > 0 && rank > Number(spec.toRank));
    if (outside) {
        if (spell.actor?.getFlag(LIB_ID, key)) await spell.actor.unsetFlag(LIB_ID, key);
        return true;
    }
    // Sizes by their names, as pf2e's own choices spell them ("large"); its labels are keyed by the short form ("lg").
    const SIZES = { tiny: "tiny", small: "sm", medium: "med", large: "lg", huge: "huge", gargantuan: "grg" };
    const label = (value) => game.i18n.localize(spec.labels?.[value] ?? CONFIG.PF2E?.damageTypes?.[value] ?? CONFIG.PF2E?.actorSizes?.[SIZES[value] ?? value] ?? value);
    const chosen = spec.choices.length === 1 ? spec.choices[0] : await foundry.applications.api.DialogV2.wait({
        window: { title: spell.name },
        content: `<p>${game.i18n.localize(spec.prompt ?? "")}</p>`,
        buttons: spec.choices.map((value) => ({ action: value, label: label(value) })),
        rejectClose: false,
    });
    if (!chosen) return false;
    await spell.actor?.setFlag(LIB_ID, key, { [spec.flag]: chosen });
    return true;
}

/** The words a `fields` choice asks for, in one dialog; a closed dialog refuses the cast. */
async function askFields(spell, spec, key, castRank) {
    const escape = (text) => foundry.utils.escapeHTML(game.i18n.localize(text ?? ""));
    // `options: "own-lores"` (1.9.0): the caster's Lores at trained or better — *Share Lore*. `optional` adds a blank
    // first; `fromRank` asks the field only at that rank or higher (its second Lore at 5th).
    const rank = Number(castRank) || Number(spell.rank) || 0;
    const fields = spec.fields.filter((field) => !(Number(field.fromRank) > 0 && rank < Number(field.fromRank)));
    const optionsOf = (field) => {
        const list = field.options === "own-lores" ? trainedLores(spell.actor) : field.options;
        return field.optional ? ["", ...list] : list;
    };
    const input = (field) => (Array.isArray(field.options) || field.options === "own-lores")
        ? `<select name="${field.key}">${optionsOf(field).map((option) => `<option value="${option}">${escape(spec.labels?.[option] ?? option)}</option>`).join("")}</select>`
        : `<input type="${field.type === "number" ? "number" : "text"}" name="${field.key}"${field.type === "number" ? ' min="0" value="0"' : field.initial ? ` value="${field.initial}"` : ""}>`;
    if (fields.some((field) => field.options === "own-lores") && !trainedLores(spell.actor).length) {
        ui.notifications.warn(t("ShareLore.NoLore", { actor: spell.actor?.name ?? "" }));
        return false;
    }
    const rows = fields.map((field) => `<div class="form-group"><label>${escape(field.label ?? field.key)}</label>${input(field)}</div>`);
    const data = await foundry.applications.api.DialogV2.input({
        window: { title: spell.name },
        content: `<p>${escape(spec.prompt)}</p>${rows.join("")}`,
        rejectClose: false,
    });
    if (!data) return false;
    await spell.actor?.setFlag(LIB_ID, key, Object.fromEntries(spec.fields.map((field) => [field.key, (field.optional ? data[field.key] || null : data[field.key]) ?? null])));
    return true;
}

/**
 * A cost paid as the spell is cast. *Peaceful Rest*: "Heightened (5th) … requires a cost (embalming fluid worth 6 gp)".
 * `castCost: { fromRank, gp }` takes the coins from the caster when cast at that rank or higher, and refuses the cast
 * when they do not have them.
 */
export async function payCost(spell, options) {
    const spec = configOf(spell, "castCost");
    const rank = Number(options?.rank) || Number(spell?.rank) || 1;
    if (!spec || rank < (Number(spec.fromRank) || 1)) return true;
    const paid = await spell.actor?.inventory?.removeCoins?.({ gp: Number(spec.gp) || 0 });
    if (paid) return true;
    ui.notifications.warn(t("Requires.Cost", { name: spell.name, gp: spec.gp }));
    return false;
}

export function checkRequirements(spell, options = {}) {
    const unmet = unmetRequirement(spell, options);
    if (!unmet) return true;
    ui.notifications.warn(unmet);
    return false;
}
