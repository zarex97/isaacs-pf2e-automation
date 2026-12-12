import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline, DOOR, doorOfItem } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";

/**
 * Spellshape (1.9.0). Player Core: "If the next action you use is not Casting a Spell, the spellshape action is wasted."
 * pf2e makes a spellshape a sheet toggle that stays on and changes nothing measured. Here using an item with the
 * authored `spellshape` arms the very next use of its creature: a Cast a Spell carries the shape on its `options`
 * (`SPELLSHAPE`), where the stages that measure read it; any other use wastes it, told why; the turn's end clears it.
 *
 * `spellshape: { range, touch, widen }` — *Reach Spell*: `range` feet more, a touch spell reaching `touch` feet;
 * *Widen Spell*: `widen: true`, a burst of 10 feet or more 5 feet wider, a cone or line of 15 feet or less 5 feet
 * longer and a longer one 10 feet longer.
 *
 * `toggle: true` — pf2e's own spellshape toggle (`spellshape:<slug>`, which its rules are predicated on) is switched on
 * as the shape is armed; the spell that takes it keeps it on through its damage roll, and the next use or the turn's
 * end switches it off (*Spiritual Secret*'s spirit damage and traits). `requiresSpell: { damaging, tradition }` — a
 * next cast that is not such a spell is refused, the shape kept (`tradition: "witch"`: an entry of the holder's witch
 * tradition; "a witch cantrip or witch spell that deals damage").
 *
 * `actionsLess: n` — the spell that takes it costs `n` actions fewer, never fewer than one (*Quickened Casting*: "If your
 * next action is to cast a witch cantrip or a witch spell that is at least 2 ranks lower than the highest-rank witch spell
 * slot you have, reduce the number of actions to cast it by 1 (minimum 1 action)"); with `requiresSpell: { belowHighest }`
 * a class spell — of a prepared, spontaneous or focus entry — must be a cantrip or cast at least that many ranks below the
 * highest slot of its entry (a focus spell: of its tradition). A spell that does not fit is cast at its full cost and the use is wasted. A spell cast with
 * a variable number of actions ("1 to 3") is left as it is.
 */
export const SPELLSHAPE = Symbol.for(`${LIB_ID}.spellshape`);
// The targeting module's own symbol for the spell actually cast (it imports this module, so it is named, not imported).
const VARIANT = Symbol.for(`${LIB_ID}.castVariant`);
const FLAG = "armedSpellshape";

/** The shape armed on this creature and not yet spent by a spell, or null. */
export function armedShape(actor) {
    const armed = actor?.getFlag?.(LIB_ID, FLAG);
    return armed && !armed.spentBy ? armed : null;
}

/** Does this spell fit the shape's `requiresSpell`? Pure over what the stage reads off the spell. */
export function fitsShape(requires, { damaging = false, tradition = null, witchTradition = null, cantrip = false, rank = null, highest = null, classSpell = true, traits = [], singleTarget = false, harmful = false } = {}) {
    if (!requires) return true;
    // *Split Hex* (1.9.0): "a harmful hex with a single target".
    if (requires.trait && !traits.includes(requires.trait)) return false;
    if (requires.singleTarget && !singleTarget) return false;
    if (requires.harmful && !harmful) return false;
    if (requires.damaging && !damaging) return false;
    if (requires.tradition === "witch" && (!witchTradition || tradition !== witchTradition)) return false;
    if (requires.belowHighest) {
        if (!classSpell) return false;
        if (!cantrip && !(Number(highest) - Number(rank) >= Number(requires.belowHighest))) return false;
    }
    return true;
}

/** A spell's cost with `less` actions taken off, never under one; anything but a single number is left. Pure. */
export function lessActions(time, less) {
    const value = String(time ?? "").trim();
    if (!/^\d+$/.test(value) || !(Number(less) > 0)) return value;
    return String(Math.max(1, Number(value) - Number(less)));
}

const CLASS_ENTRIES = new Set(["prepared", "spontaneous", "focus"]);

/** What `fitsShape` reads off a spell about to be cast. */
export function spellFacts(actor, item, options) {
    const entry = actor.items.get(item.system?.location?.value ?? "");
    const tradition = entry?.system?.tradition?.value ?? null;
    // "The highest-rank witch spell slot you have": the entry's own slots — a bard's are not a witch's; a focus spell, which
    // has none, against the slots of its tradition.
    const slotRanks = (e) => Object.entries(e?.system?.slots ?? {}).filter(([key, slot]) => key !== "slot0" && slot?.max > 0);
    const slotted = slotRanks(entry).length ? [entry]
        : actor.itemTypes.spellcastingEntry.filter((e) => e.system?.tradition?.value === tradition);
    const ranks = slotted.flatMap((e) => Object.entries(e.system?.slots ?? {})
        .filter(([key, slot]) => key !== "slot0" && slot?.max > 0).map(([key]) => Number(key.slice(4))));
    return {
        damaging: Object.keys(item.system?.damage ?? {}).length > 0,
        tradition,
        witchTradition: actor.system?.proficiencies?.aliases?.witch ?? null,
        cantrip: !!item.isCantrip,
        rank: Number(options?.rank ?? item.rank) || 0,
        highest: ranks.length ? Math.max(...ranks) : null,
        classSpell: CLASS_ENTRIES.has(entry?.system?.prepared?.value),
        traits: [...(item.system?.traits?.value ?? [])],
        // One creature, by its target text, and no area.
        singleTarget: !item.system?.area && /^\s*(1|one) (creature|enemy|ally)/i.test(String(item.system?.target?.value ?? "")),
        // Something that harms: a save, an attack, or damage.
        harmful: !!item.system?.defense?.save || (item.system?.traits?.value ?? []).includes("attack") || Object.keys(item.system?.damage ?? {}).length > 0,
    };
}



async function setToggle(actor, armed, value) {
    const item = armed?.spec?.toggle && armed.itemId ? actor.items.get(armed.itemId) : null;
    if (!item) return;
    // pf2e merges every spellshape's toggle into one, its suboption the feat's slug: name the one meant.
    await actor.toggleRollOption("all", "spellshape", item.id, value, item.slug).catch(() => null);
}

async function clear(actor) {
    const armed = actor.getFlag(LIB_ID, FLAG);
    await actor.unsetFlag(LIB_ID, FLAG);
    await setToggle(actor, armed, false);
}

async function arm(item, spec) {
    // A shape armed over another — spent or not — takes the other's toggle down first.
    const before = item.actor.getFlag(LIB_ID, FLAG);
    if (before && before.itemId !== item.id) await setToggle(item.actor, before, false);
    const armed = { uuid: item.uuid, itemId: item.id, name: item.name, spec };
    // `setFlag` merges into what is there: a shape spent before would keep its `spentBy`, and the next cast drop it.
    if (before) await item.actor.unsetFlag(LIB_ID, FLAG);
    await item.actor.setFlag(LIB_ID, FLAG, armed);
    await setToggle(item.actor, armed, true);
}

/** A shape's effect on an area and a range, as targeting reads them. Pure. */
export function shapeConfig(config, spec) {
    if (!config || !spec) return config;
    const next = { ...config };
    if (spec.range && Number(next.range) > 0) next.range = Number(next.range) + Number(spec.range);
    else if (spec.touch && !(Number(next.range) > 0)) next.range = Number(spec.touch);
    // *Split Hex* (1.9.0): "you can select a second target".
    if (Number(spec.extraTargets) > 0 && Number(next.maxTargets) > 0) next.maxTargets = Number(next.maxTargets) + Number(spec.extraTargets);
    if (spec.widen && next.area) {
        const area = { ...next.area };
        const size = Number(area.value) || 0;
        if (area.type === "burst" && size >= 10) area.value = size + 5;
        if (["cone", "line"].includes(area.type)) area.value = size + (size <= 15 ? 5 : 10);
        next.area = area;
    }
    return next;
}

export const Spellshape = {
    register() {
        // Arming: the spellshape's own use.
        CastPipeline.after("a spellshape armed", 72, async (_cast, item) => {
            const spec = configOf(item, "spellshape");
            if (!spec || !item.actor) return;
            await arm(item, spec);
        }, { doors: ["action", "feat"] });
        CastPipeline.after("a toggled spellshape spent", 72, async (_cast, item) => {
            const actor = item?.actor;
            const armed = actor?.getFlag(LIB_ID, FLAG);
            if (!armed?.spec?.toggle || armed.spentBy || item.uuid === armed.uuid) return;
            await actor.setFlag(LIB_ID, FLAG, { ...armed, spentBy: item.uuid });
        });
        // The next use: a spell carries it; anything else wastes it.
        CastPipeline.before("the armed spellshape", 1, async (item, options) => {
            const actor = item?.actor;
            const armed = actor?.getFlag(LIB_ID, FLAG);
            if (!armed || item.uuid === armed.uuid) return true;
            // A spell that took a toggled shape keeps it through its damage roll; the use after it switches it off.
            if (armed.spentBy) {
                await clear(actor);
                return true;
            }
            if ((options?.[DOOR] ?? doorOfItem(item)) === "spell") {
                    const fits = fitsShape(armed.spec?.requiresSpell, spellFacts(actor, item, options));
                // A cost cut that does not fit is simply not taken: the spell goes at its full cost, the use wasted.
                if (!fits && armed.spec?.actionsLess) {
                    ui.notifications?.info(t("Spellshape.NotReduced", { name: armed.name, spell: item.name }));
                    await clear(actor);
                    return true;
                }
                if (!fits) {
                    ui.notifications?.warn(t("Spellshape.NotThisSpell", { name: armed.name, spell: item.name }));
                    return false;
                }
                if (options) options[SPELLSHAPE] = { ...(options[SPELLSHAPE] ?? {}), ...armed.spec };
                // *Split Hex* (1.9.0): "reduce its rank by 2 (making it 2 ranks lower than the maximum spell rank you can
                // cast)" — set before it is aimed, so the heightened variant, its area and its card all fall with it.
                if (options && Number(armed.spec?.rankLess) > 0) {
                    const highest = spellFacts(actor, item, options).highest ?? Math.ceil((Number(actor.level) || 1) / 2);
                    options.rank = Math.max(1, highest - Number(armed.spec.rankLess));
                    // pf2e heightens a focus spell or a cantrip to its maximum whatever rank it is handed: the variant
                    // loaded at the lower rank is what is cast (`CastPipeline` reads it back off `options`).
                    if (!options[VARIANT] && typeof item.clone === "function") {
                        // A cantrip or a focus spell heightens itself: its auto-heightened rank is set on a copy.
                        const lower = item.isCantrip || item.isFocusSpell
                            ? item.clone({ "system.location.autoHeightenLevel": options.rank }, { keepId: true })
                            : item.loadVariant?.({ castRank: options.rank });
                        if (lower) {
                            lower.original ??= item.original ?? item;
                            options[VARIANT] = lower;
                        }
                    }
                }
                // Spent once the spell reaches the table (the after stage below): one refused later keeps it armed.
                if (armed.spec?.toggle) return true;
            } else {
                ui.notifications?.info(t("Spellshape.Wasted", { actor: actor.name, name: armed.name }));
            }
            await clear(actor);
            return true;
        }, { doors: ["spell", "action", "feat", "consumable"] });
        // The cost, cut on the spell that is actually cast, last of all: every refusal has had its say. A copy, cast in its
        // place as a variant is — pf2e re-prepares the caster as the slot is expended, and a cut made on the owned spell
        // would be gone before the card is drawn.
        CastPipeline.before("a spellshape takes actions off", 60, (spell, options) => {
            const less = Number(options?.[SPELLSHAPE]?.actionsLess) || 0;
            const cast = options?.[VARIANT] ?? spell;
            const time = cast?.system?.time;
            if (!less || !time || typeof cast.clone !== "function") return true;
            const cut = lessActions(time.value, less);
            if (cut === String(time.value)) return true;
            // Heightened, the copy is taken at the rank cast: pf2e would otherwise load that rank afresh from the original.
            const rank = Number(options?.rank) || 0;
            const base = (rank && rank !== cast.rank && cast.loadVariant?.({ castRank: rank })) || cast;
            const copy = base.clone({ "system.time.value": cut }, { keepId: true });
            copy.original = cast.original ?? cast;
            if (cast.appliedOverlays) copy.appliedOverlays = cast.appliedOverlays;
            options[VARIANT] = copy;
            return true;
        });
    },
    registerHooks() {
        // Its card posted from the sheet's chat button is a use too: a feat's sheet row has no use button of its own.
        Hooks.on("createChatMessage", (message, _options, userId) => {
            if (userId !== game.user.id || message.flags?.pf2e?.context) return;
            const item = message.item;
            const spec = item ? configOf(item, "spellshape") : null;
            if (!spec || !item.actor?.isOwner) return;
            arm(item, spec);
        });
        Hooks.on("pf2e.endTurn", (combatant) => {
            const actor = combatant?.actor;
            if (game.users.activeGM?.id === game.user.id && actor?.getFlag(LIB_ID, FLAG)) clear(actor);
        });
    },
};
