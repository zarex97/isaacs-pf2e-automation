import { lazy } from "./lib/lazy.mjs";
import { LIB_ID } from "./id.mjs";
import { SpellFrequency } from "./economy/spell-frequency.mjs";
import { wrap } from "./lib/wrap.mjs";
import { configFor } from "./targeting/config.mjs";
import { AreaTargeting, VARIANT } from "./targeting/index.mjs";

/**
 * Where this pipeline's own stages fall. Leave gaps; a stage registered elsewhere slots between.
 *
 * Aiming comes first of the work so that backing out of a placement does not spend an allowance on a cast
 * that never happened, and the spell's own Frequency is spent last of the refusals: a spell that is going
 * to be turned away by any check before it must not have paid for it.
 */
export const CAST_PRIORITY = {
    conditions: 3,
    forbids: 4,
    requires: 5,
    sacrifice: 6,
    weaponVariant: 7,
    actionVariant: 8,
    castChoice: 9,
    castCost: 49,
    aim: 10,
    spellFrequency: 50,
};

const stages = { before: [], after: [] };

/**
 * The four ways an ability reaches the table (Docs/adr/0006). A stage names the doors it serves; one registered
 * without saying serves spells alone, as every stage did before 1.8.0.
 */
export const DOORS = ["spell", "action", "feat", "consumable"];

/** On a consumable's card: the item's data, when the use was its last (1.8.0). Read by `usedItemOf`. */
export const USED_ITEM = "usedItem";
/** Consumables being used up, waiting for their card: uuid → data. */
const usedUp = new Map();

/** The door a use came through, carried on its `options` for the stages that serve several. */
export const DOOR = Symbol("isaacs-pf2e-automation.door");

/** The door an item would come through by its type, when the options do not say. */
export function doorOfItem(item) {
    const type = item?.type;
    return DOORS.includes(type) ? type : "spell";
}

function add(list, name, priority, fn, { doors = ["spell"] } = {}) {
    if (typeof fn !== "function") throw new Error(`Isaac's PF2e Automation | cast stage "${name}" is not a function.`);
    if (list.some((stage) => stage.name === name)) {
        throw new Error(`Isaac's PF2e Automation | the cast pipeline already has a stage called "${name}".`);
    }
    const unknown = doors.filter((door) => !DOORS.includes(door));
    if (unknown.length || doors.length === 0) {
        throw new Error(`Isaac's PF2e Automation | cast stage "${name}" names doors ${JSON.stringify(doors)}; a door is one of ${DOORS.join(", ")}.`);
    }
    list.push({ name, priority, fn, doors: [...doors] });
    list.sort((a, b) => a.priority - b.priority);
}

/**
 * Items a door has already let through, on their way to a second door — an action used from the sheet reaches
 * pf2e's `toMessage` next, and must not be asked twice.
 */
const passed = new WeakSet();

/**
 * Everything the module does on the way to an ability reaching the table.
 *
 * Several features want a word before a spell is cast — the area is aimed, a caster who may not cast is
 * turned away, an allowance pays the Focus Point — and they all want it at `SpellcastingEntryPF2e#cast`,
 * which is where the point is spent. They used to register a wrapper each; libWrapper refuses two wrappers
 * for the same target from one package, so the second one threw and took the rest of `setup` with it.
 * There is one wrapper now, and the features are **stages** inside it, in ascending priority:
 *
 *  - `before(spell, options)` must resolve **truthy** for the cast to go ahead; anything falsy — `false`,
 *    or the `null` a closed dialog answers — refuses it. `options` is the object the system receives, so a
 *    stage may leave something on it for a later one.
 *  - `after(cast, spell)` runs once the spell has actually reached the table: `cast` is what was posted
 *    (a chosen variant, if there was one) and `spell` the one the caster owns.
 *
 * A stage that throws stops the cast, as it always did: a refusal that is skipped because it crashed would
 * let through a cast it existed to stop.
 */
// The stages' modules, each imported once (`lib/lazy.mjs`).
const forbidsModule = lazy(() => import("./riders/forbids.mjs"));
const conditionsModule = lazy(() => import("./conditions/index.mjs"));
const requiresModule = lazy(() => import("./vanilla/requires.mjs"));
const sacrificeModule = lazy(() => import("./vanilla/sacrifice.mjs"));

export const CastPipeline = {
    /**
     * @param {string} name
     * @param {number} priority   Ascending; see `CAST_PRIORITY`.
     * @param {(spell: object, options: object) => Promise<unknown> | unknown} fn  Truthy to continue.
     */
    before(name, priority, fn, options) {
        add(stages.before, name, priority, fn, options);
    },

    /**
     * @param {string} name
     * @param {number} priority
     * @param {(cast: object, spell: object) => Promise<void> | void} fn
     */
    after(name, priority, fn, options) {
        add(stages.after, name, priority, fn, options);
    },

    /** The stages in the order they run, for the console and the tests. */
    stages() {
        return {
            before: stages.before.map(({ name, priority, doors }) => ({ name, priority, doors })),
            after: stages.after.map(({ name, priority, doors }) => ({ name, priority, doors })),
        };
    },

    /** This pipeline's own stages: aiming the area, and spending a spell's Frequency. */
    registerDefaults() {
        const ABILITIES = { doors: ["action", "feat", "consumable"] };
        // What a spell needs in hand, before anything is asked or aimed.
        // A form that can't cast — *Vapor Form* — or can't take an action of a trait it forbids.
        CastPipeline.before("what a form forbids", CAST_PRIORITY.forbids, async (item, options) => {
            const forbids = await forbidsModule();
            return item?.type === "spell" ? forbids.Forbids.castAllowed(item, options) : !forbids.actionForbidden(item);
        }, { doors: DOORS });
        // An ability its holder's condition refuses, or the flat check a condition asks first. Spells have their
        // own two stages, registered by the conditions themselves.
        CastPipeline.before("an ability a condition refuses", CAST_PRIORITY.conditions, async (item) => {
            const conditions = await conditionsModule();
            return !conditions.actionRefused(item) && (await conditions.flatCheckPassed(item));
        }, ABILITIES);
        CastPipeline.before("what a spell needs", CAST_PRIORITY.requires, async (spell, options) => (await requiresModule()).checkRequirements(spell, options), { doors: DOORS });
        // A minion spent — *Final Sacrifice*: its target must be the caster's summon, and its element sets the spell's.
        CastPipeline.before("a minion sacrificed", CAST_PRIORITY.sacrifice, async (spell, options) => (await sacrificeModule()).sacrificeBefore(spell, options));
        // A spell whose damage type is a weapon's: the matching pf2e variant, chosen before anything is aimed.
        CastPipeline.before("a variant from the weapon in hand", CAST_PRIORITY.weaponVariant, async (spell, options) => (await requiresModule()).weaponVariant(spell, options));
        // A spell cast with 1 to 3 actions: how many, and pf2e's variant for that many.
        CastPipeline.before("the actions spent", CAST_PRIORITY.actionVariant, async (spell, options) => (await requiresModule()).actionVariant(spell, options));
        // A choice the spell asks for as it is cast — *Seal Fate*'s damage type.
        CastPipeline.before("a choice made as it is cast", CAST_PRIORITY.castChoice, async (spell, options) => (await requiresModule()).castChoice(spell, options), { doors: DOORS });
        // A spell always goes through the aim, which says when there is nothing to aim; any other ability only
        // when it carries an area.
        CastPipeline.before("area targeting", CAST_PRIORITY.aim, (item, options) => (item?.type === "spell" || configFor(item) ? AreaTargeting.run(item, options) : true), { doors: DOORS });
        // A cost paid as it is cast — *Peaceful Rest*'s embalming fluid at 5th rank. Last of the refusals before the Frequency.
        CastPipeline.before("a cost paid as it is cast", CAST_PRIORITY.castCost, async (spell, options) => (await requiresModule()).payCost(spell, options));
        // pf2e never spends a *spell's* Frequency, so a spell that says "once per round" was limited by
        // nothing until this step existed.
        CastPipeline.before("spell frequency", CAST_PRIORITY.spellFrequency, (spell) => SpellFrequency.beforeCast(spell));
    },

    install() {
        // MIXED rather than WRAPPER: a cancelled placement returns without calling through.
        wrap(
            "CONFIG.PF2E.Item.documentClasses.spellcastingEntry.prototype.cast",
            async function (wrapped, spell, options = {}) {
                if (!(await CastPipeline.beforeCast(spell, options))) return;
                // A spell offered in two shapes decides which spell is actually cast: the line is a real
                // pf2e variant, and posting the original would announce the cone whatever was aimed.
                // `consume` already unwraps to `spell.original`, so the Focus Point still comes off the
                // spell the character owns.
                const cast = options[VARIANT] ?? spell;
                // pf2e refuses a cast it cannot pay for — no Focus Point, an expended slot — by warning and returning,
                // the same as a cast that went ahead. A spell's card posted during the call is what says it reached
                // the table; with none, the after stages (a frequency spent, riders armed) do not run (1.9.0). A cast
                // asked for with no card at all keeps the after stages.
                let posted = options.message === false;
                const listen = Hooks.on("createChatMessage", (message) => {
                    if (message.item?.type === "spell" || message.flags?.pf2e?.origin?.type === "spell" || message.flags?.pf2e?.casting) posted = true;
                });
                let result;
                try {
                    result = await wrapped(cast, options);
                } finally {
                    Hooks.off("createChatMessage", listen);
                }
                if (posted) await CastPipeline.afterCast(cast, spell, options);
                return result;
            },
            { feature: "area targeting and free casts", type: "MIXED" },
        );

        // Actions never pass through `cast`; `toMessage` is where they reach the table instead, and the
        // Zenith activities are actions — a 60-foot emanation and a 60-foot line among them.
        //
        // Aimed at the ability class rather than at whichever prototype declares `toMessage`, because that
        // is `ItemPF2e` and patching there would put this guard in front of every weapon, consumable and
        // feat in the world for the sake of a handful of activities.
        wrap(
            "CONFIG.PF2E.Item.documentClasses.action.prototype.toMessage",
            async function (wrapped, event, options = {}) {
                // Used from the sheet, the use door already asked; posted any other way, this door asks.
                const use = { [DOOR]: "action" };
                if (passed.has(this)) passed.delete(this);
                else if (!(await CastPipeline.beforeCast(this, use))) return undefined;
                const result = await wrapped(event, options);
                if (result !== undefined) await CastPipeline.afterCast(this, this, use);
                return result;
            },
            { feature: "an action reaching the table", type: "MIXED" },
        );

        // A consumable is used through `consume`, which posts its card and spends it — and deletes the last one,
        // which would leave a rider resolved against it with nothing to find. So the deletion waits until the
        // `after` stages have run (Docs/adr/0006): `autoDestroy` is off for this one call, in memory only.
        wrap(
            "CONFIG.PF2E.Item.documentClasses.consumable.prototype.consume",
            async function (wrapped, ...args) {
                const use = { [DOOR]: "consumable" };
                if (!(await CastPipeline.beforeCast(this, use))) return undefined;
                // pf2e deletes the item when it is the last use of the last one (`ConsumablePF2e#consume`): only then is
                // the deletion held, and only when an after stage could want the item. A stack keeps pf2e's own logic.
                const count = args[0] ?? 1;
                const uses = this.uses ?? this.system?.uses ?? {};
                const lastOne = !!this.system?.uses?.autoDestroy && (uses.value ?? 1) <= count && this.quantity - ((uses.max ?? 1) > 1 ? 1 : count) <= 0;
                const holdDelete = lastOne && stages.after.some((stage) => stage.doors.includes("consumable"));
                // The card carries a copy of the last one (`USED_ITEM`): its riders are resolved by the GM, after a
                // player's client has already deleted it — and even on the GM's, one target at a time, past the delete.
                if (lastOne) usedUp.set(this.uuid, this.toObject());
                if (holdDelete) this.system.uses.autoDestroy = false;
                let result;
                try {
                    result = await wrapped(...args);
                } finally {
                    if (holdDelete) this.system.uses.autoDestroy = true;
                }
                await CastPipeline.afterCast(this, this, use);
                if (holdDelete && this.actor?.items.has(this.id)) await this.delete();
                return result;
            },
            { feature: "a consumable reaching the table", type: "MIXED" },
        );
        Hooks.on("preCreateChatMessage", (message) => {
            const uuid = message.flags?.pf2e?.origin?.uuid;
            const data = uuid ? usedUp.get(uuid) : null;
            if (!data) return;
            usedUp.delete(uuid);
            message.updateSource({ [`flags.${LIB_ID}.${USED_ITEM}`]: data });
        });
    },

    /**
     * Resolves false when the use should not go ahead. Mutates `options` — the system gets the same object.
     * Only the stages serving the use's door run.
     */
    async beforeCast(item, options = {}) {
        const door = options[DOOR] ?? doorOfItem(item);
        if (!(DOOR in options)) options[DOOR] = door;
        for (const stage of stages.before) {
            if (!stage.doors.includes(door)) continue;
            if (!(await stage.fn(item, options))) return false;
        }
        return true;
    },

    /** After the use has actually reached the table, never before. */
    async afterCast(cast, item = cast, options = {}) {
        const door = options[DOOR] ?? doorOfItem(item);
        for (const stage of stages.after) {
            if (stage.doors.includes(door)) await stage.fn(cast, item);
        }
    },

    /** The door a use's options say it came through. */
    doorOf(options) {
        return options?.[DOOR] ?? null;
    },

    /**
     * The use door (`use-door.mjs`): an action or feat used from the sheet or a macro, asked before pf2e spends
     * its frequency. When it is let through, its later `toMessage` is not asked again.
     */
    async useAllowed(item) {
        const door = doorOfItem(item);
        const allowed = await CastPipeline.beforeCast(item, { [DOOR]: door });
        if (allowed && door === "action") passed.add(item);
        return allowed;
    },
};
