import { Vanilla } from "../vanilla/table.mjs";
import { flagOf, flagScopes } from "./flags.mjs";

/**
 * The keys a piece of content is *authored* with — the ones a table entry may supply.
 *
 * Everything else read off a document is state the module wrote itself (receipts, markers, a Region's
 * bookkeeping) and goes through `flagOf` alone: no table can answer for it.
 */
export const AUTHORED_KEYS = Object.freeze([
    "areaTargeting",
    "areaTargetingShapes",
    "riders",
    "lingering",
    "overlap",
    "bypass",
    "counterThresholds",
    // What a spell needs before it is cast — *Weapon Storm*'s "a weapon you're holding" (`vanilla/requires.mjs`).
    "requires",
    // A spell's damage type from the weapon in hand, as its own variants — *Spiritual Armament* (`vanilla/requires.mjs`).
    "variantFromWeapon",
    // A spell's variant from the actions spent, a target per action, one penalty for every attack — *Blazing Bolt*.
    "actionVariants",
    "targetsPerAction",
    "sameAttackPenalty",
    // A choice made as the spell is cast, for its riders — *Seal Fate*'s damage type (`vanilla/requires.mjs`).
    "castChoice",
    // A minion spent — *Final Sacrifice* (`vanilla/sacrifice.mjs`).
    "sacrifice",
    // A circumstance bonus to AC an attack counts for less — *Phase Bolt* (`vanilla/phase.mjs`).
    "circumstanceAcLess",
    // A modifier to the save for some of those who roll it — *Wilding Word* (`vanilla/save-modifier.mjs`).
    "saveModifier",
    // A cost paid as the spell is cast — *Peaceful Rest* (`vanilla/requires.mjs`).
    "castCost",
    // A skill a save may be rolled with instead — *Shape Stone* (`vanilla/save-modifier.mjs`).
    "saveOrSkill",
    // A correction to pf2e's own rule elements on the item (`vanilla/rules-patch.mjs`, Docs/adr/0007). Since 1.8.0.
    "rulesPatch",
    // What an ability of a trait needs of its holder — the unstable trait's innovation in use (`vanilla/trait-requires.mjs`). Since 1.8.0.
    "traitRequires",
    // An area measured from the construct when it is the innovation — *Explode*'s "around your innovation (if your innovation is a minion)" (`dependents/index.mjs`). Since 1.8.0.
    "fromDependent",
    // A trait chosen at use, and a Strike armed by a use — *Megaton Strike* (`vanilla/arms-strike.mjs`). Since 1.8.0.
    "traitChoice",
    "armsStrike",
    // A condition that has to counteract its holder first — *Visual Fidelity*'s Blinded (`vanilla/condition-counteract.mjs`). Since 1.8.0.
    "conditionCounteract",
    // An action its construct may take instead of its owner (`dependents/minion-use.mjs`). Since 1.8.0.
    "minionUse",
    "minionCarries",
    // A flat check of a kind its holder may pass without a roll, once until set up again (`riders/waivers.mjs`). Since 1.8.0.
    "waivesCheck",
    // Formulas an item grants, asked for when it arrives and as a rank rises (`vanilla/formula-grant.mjs`). Since 1.8.0.
    "grantsFormulas",
    // Another copy of a feat refused below this level (`vanilla/taken-again.mjs`). Since 1.8.0.
    "takenAgainAt",
    "ifTrainedChoose",
    "repertoireCantrips",
    "siphonsPower",
    "unarmoredProficiency",
    "turnsBack",
    "raisesDead",
    "familiarLanguage",
    "scatterSwarm",
    "portent",
    "ceremonialKnife",
    "bottlesHex",
    "covenSpell",
    "reflectsSpell",
    "anointsBroom",
    "animatesHut",
    "continuesNextRound",
    "avoidsDamageOnSave",
    "aidsMaster",
    "sacrificedForSpell",
    "inscribesSeal",
    "needsMasterCast",
    "familiarAura",
    "familiarCasts",
    "deliversTouch",
    "burstsOnDeath",
    "ignoresDifficultTerrain",
    "swallowsBomb",
    "deliversItem",
    "handsOver",
    "revivesAtRest",
    "asksMasterLanguage",
    "choiceExcludesOwn",
    "accompanies",
    "healsOnRefocus",
    "actsUncommanded",
    "masterEffect",
    "masterAction",
    "landSwimFromTop",
    "stillInvisible",
    "warmsAround",
    "resistsMetal",
    "lightHeals",
    "swapsSlot",
    "offeredWithin",
    "spiritObject",
    // A DC for a flat check that turns a critical hit into a hit (`vanilla/fortification.mjs`). Since 1.8.0.
    "fortification",
    // A feat that runs a light mortar Launch, and how it shapes it (`dependents/mortar.mjs`). Since 1.8.0.
    "launchesMortar",
    // An Aim, then a Load or a Launch, in one action, once per turn (`dependents/mortar.mjs`). Since 1.8.0.
    "mortarEfficiency",
    // A free action offered to its holder's owner as its trigger comes — `turn-start` (`economy/offered-at.mjs`). Since 1.8.0.
    "offeredAt",
    // The inventor and the light mortar moved together up to its Speed (`dependents/mortar.mjs`). Since 1.8.0.
    "mortarRecoil",
    // A feat that must fill one feat slot, and no other feat that slot (`vanilla/fills-slot.mjs`). Since 1.8.0.
    "fillsSlot",
    // Its holder may invent formulas: the Invent downtime action (`economy/invent.mjs`). Since 1.8.0.
    "invents",
    // The companion an item gives, for "a construct companion or an animal companion, but not both" (`vanilla/companion-kind.mjs`). Since 1.8.0.
    "companionKind",
    // A toggle of the item asked for when an effect arrives on its holder (`vanilla/asks-toggle.mjs`). Since 1.8.0.
    "asksToggle",
    "wouldTakeDamage",
    "swapsAttackDc",
    "followsStrike",
    "skillActionVia",
    "sharesEffect",
    "skillSwap",
    "preparesWeapon",
    "carriesChoice",
    "contingency",
    "collapses",
    "builtIn",
    "stridesFirst",
    "leavesMountArea",
    "distracts",
    "dualForm",
    "duoKick",
    "mines",
    "bouncesLines",
    // Minutes to attach, out of an encounter; what it carries ends when its armor or shield comes off (`economy/setup-time.mjs`). Since 1.8.0.
    "setupTime",
    // A gadget set down as an object on the board: it moves, lights, falls, and may detonate (`vanilla/placed-object.mjs`). Since 1.8.0.
    "placesObject",
    // A question put to the user before the use, refusing it on one answer (`vanilla/asks-first.mjs`). Since 1.8.0.
    "asksFirst",
    // A recording heard later, and what is unseen nearby, told to the GM (`vanilla/information.mjs`). Since 1.8.0.
    "records",
    // A worn item that catches a fall, then holds its wearer in foam (`riders/cushion.mjs`). Since 1.8.0.
    "cushionsFall",
    // A cylinder that lifts creatures and drops them when it ends (`vanilla/gravity.mjs`). Since 1.8.0.
    "gravityWell",
    // A placed ward a summoned creature must save to enter or to Strike into (`vanilla/seal.mjs`). Since 1.8.0.
    "seals",
    // An adjacent corpse raised as a minion for a time (`vanilla/animates-corpse.mjs`). Since 1.8.0.
    "animatesCorpse",
    // Wheels that carry their wearer, Sustained, with no ground moves after (`vanilla/skates.mjs`). Since 1.8.0.
    "skates",
    "revealsAround",
    "extraPropertyRune",
    "hidesAnywhere",
    "concealmentNoHide",
    "armorSpellBonus",
    // Reconfigure: a downtime action that changes one choice, or all of them (`economy/reconfigure.mjs`). Since 1.8.0.
    "reconfigures",
    // At daily preparations, the innovation and every modification may change (`vanilla/infinite-invention.mjs`). Since 1.8.0.
    "changesAtPreparations",
    // An effect taken at daily preparations, its weapon chosen then (`vanilla/prepares-effect.mjs`). Since 1.8.0.
    "preparesEffect",
    // An action the item gives its holder while a predicate holds (`vanilla/grants-action.mjs`). Since 1.8.0.
    "grantsAction",
    // Enemies-only difficult terrain around the holder while it wears its armor innovation (`vanilla/worn-terrain.mjs`). Since 1.8.0.
    "wornTerrain",
    // Lock On: an enemy designated, and the construct's bonus against it after a Command (`dependents/lock-on.mjs`). Since 1.8.0.
    "locksOn",
    // A limit of one of a trait each turn lifted for the holder — *Hex Master*'s hexes (`economy/turn-limit.mjs`). Since 1.9.0.
    "liftsTurnLimit",
    // The familiar kept like a Dependent, and the ability a patron always gives it (`dependents/familiar.mjs`). Since 1.9.0.
    "keepsFamiliar",
    "familiarAbility",
    // Spells an item grants, put in a focus entry or the familiar's (`dependents/granted-spells.mjs`). Since 1.9.0.
    "grantsSpells",
    // Sustaining another of the holder's spells — *Cackle*, *Effortless Concentration* (`riders/sustain-another.mjs`). Since 1.9.0.
    "sustainsAnother",
    // Refocus refills the whole focus pool — *Hex Focus* (`economy/refocus.mjs`). Since 1.9.0.
    "refocusRefills",
    // More cantrip slots in the entry the module keeps — *Cantrip Expansion* (`dependents/familiar.mjs`). Since 1.9.0.
    "extraCantrips",
    // pf2e actions an item puts on the holder's familiar — *Spirit Familiar*, *Patron's Presence* (`dependents/familiar.mjs`). Since 1.9.0.
    "familiarActions",
    // A multiclass archetype's Basic, Expert or Master Spellcasting benefit, and Patron's Breadth, for the entry the
    // module keeps with `keepsFamiliar.slots: "archetype"` (`dependents/familiar.mjs`). Since 1.9.0.
    "spellcastingBenefit",
    "spellcastingBreadth",
    // A spellshape that arms the next cast only — *Reach Spell*, *Widen Spell* (`economy/spellshape.mjs`). Since 1.9.0.
    "spellshape",
    // What a familiar ability needs before it can be picked (`dependents/familiar.mjs`). Since 1.9.0.
    "pickRequires",
    // The use Commands the holder's familiar — *Patron's Puppet* (`dependents/familiar.mjs`). Since 1.9.0.
    "commandsFamiliar",
    // One more slot that many ranks below the highest, in the kept entry — *Spell Battery* (`dependents/familiar.mjs`). Since 1.9.0.
    "extraSlotBelow",
    // Charges designated at the night's rest, sensed at will — *Witch's Charge*, *Witch's Communion* (`dependents/charge.mjs`). Since 1.9.0.
    "designatesCharge",
    "centersOnCharge",
    "lendsSpell",
    "familiarLearns",
    "releasesFamiliar",
    "asksAquatic",
    "objectFamiliar",
    "flanksFor",
    "counterspell",
    "consecutiveHit",
    "choiceExcludesHeld",
    "steadyCasting",
    "extraSlots",
    "fooledDetection",
    "chargesByPatron",
    "impartsRitual",
    "asksSuboption",
]);

/** The scope an item's own value for `key` was found in, or null. */
function scopeWith(doc, key) {
    return flagScopes().find((scope) => doc?.flags?.[scope]?.[key] !== undefined) ?? null;
}

/**
 * An authored key, with where it came from.
 *
 * `{ value, source, module, off, deferred }`:
 *  - `source` — `"flags"` (the item's own, in `module`'s scope), `"registered"` (an entry `module`
 *    registered), `"table"` (this module's vanilla table), or null;
 *  - `off` — the item says `false` for this key: nothing applies, not even a table entry;
 *  - `deferred` — a table rider left to `deferred`, a module that already covers this spell.
 *
 * Order: the item's flags, then registered entries, then the table; a cast variant's `variants[overlayId]`
 * keys over its entry's.
 */
export function sourceOf(doc, key) {
    const own = flagOf(doc, key);
    if (own === false) return { value: undefined, source: "flags", module: scopeWith(doc, key), off: true, deferred: null };
    if (own !== undefined) return { value: own, source: "flags", module: scopeWith(doc, key), off: false, deferred: null };
    if (!AUTHORED_KEYS.includes(key) || doc?.documentName !== "Item") return none();

    for (const found of Vanilla.entriesFor(doc)) {
        const variant = doc.variantId ? found.entry.variants?.[doc.variantId] : null;
        const value = variant && key in variant ? variant[key] : found.entry[key];
        if (value === undefined) continue;
        if (value === false) return none();

        if (key === "riders") {
            const deferred = Vanilla.deferredTo(found.slug);
            if (deferred) return { value: undefined, source: found.source, module: found.module, off: false, deferred };
        }
        return { value: localized(value), source: found.source, module: found.module, off: false, deferred: null, slug: found.slug };
    }
    return none();
}

/** An authored key's value: the item's own, else a registered entry's, else the vanilla table's. */
export function configOf(doc, key) {
    return sourceOf(doc, key).value;
}

/**
 * An entry's words, in the table's language.
 *
 * A table entry names its text by i18n key (`ISAACS_AUTOMATION.Vanilla.<slug>.…`) rather than in English, so
 * every string in it that is a key is translated as it is read, and the engine prints it as it would an
 * item's own text. Cached per value: riders are read on every event.
 */
const translated = new WeakMap();
function localized(value) {
    const i18n = globalThis.game?.i18n;
    if (!i18n?.has || value === null || typeof value !== "object") return typeof value === "string" && i18n?.has?.(value) ? i18n.localize(value) : value;
    if (translated.has(value)) return translated.get(value);
    const walk = (v) => {
        if (typeof v === "string") return i18n.has(v) ? i18n.localize(v) : v;
        if (Array.isArray(v)) return v.map(walk);
        if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
        return v;
    };
    const out = walk(value);
    translated.set(value, out);
    return out;
}

function none() {
    return { value: undefined, source: null, module: null, off: false, deferred: null, slug: null };
}
