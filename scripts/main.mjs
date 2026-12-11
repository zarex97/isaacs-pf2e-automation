import { CastPipeline } from "./cast-pipeline.mjs";
import { UseDoor } from "./use-door.mjs";
import { ConditionGate } from "./lib/condition-gate.mjs";
import { Dependents } from "./dependents/index.mjs";
import { RulesPatch } from "./vanilla/rules-patch.mjs";
import { Cooldown } from "./economy/cooldown.mjs";
import { OnEnd } from "./riders/on-end.mjs";
import { TraitRequires } from "./vanilla/trait-requires.mjs";
import { ConditionCounteract } from "./vanilla/condition-counteract.mjs";
import { Usage } from "./economy/usage.mjs";
import { InnovationItem } from "./vanilla/innovation-item.mjs";
import { HalfLevel } from "./lib/half-level.mjs";
import { FillsSlot } from "./vanilla/fills-slot.mjs";
import { Invent } from "./economy/invent.mjs";
import { ForeignInnovation } from "./vanilla/foreign-innovation.mjs";
import { HealingImmunity } from "./vanilla/healing-immunity.mjs";
import { ConstructDying } from "./dependents/construct-dying.mjs";
import { InnovationRebuild } from "./vanilla/innovation-rebuild.mjs";
import { ConstructLimits } from "./dependents/construct-limits.mjs";
import { CompanionKind } from "./vanilla/companion-kind.mjs";
import { AsksToggle } from "./vanilla/asks-toggle.mjs";
import { WouldTakeDamage } from "./vanilla/would-take-damage.mjs";
import { AttackDcSwap } from "./vanilla/attack-dc-swap.mjs";
import { FollowsStrike } from "./vanilla/follows-strike.mjs";
import { SkillActionVia } from "./vanilla/skill-action-via.mjs";
import { SharesEffect } from "./vanilla/shares-effect.mjs";
import { SkillSwap } from "./vanilla/skill-swap.mjs";
import { CarriesChoice } from "./vanilla/carries-choice.mjs";
import { Contingency } from "./vanilla/contingency.mjs";
import { Collapses } from "./vanilla/collapses.mjs";
import { BuiltIn } from "./vanilla/built-in.mjs";
import { StridesFirst } from "./vanilla/strides-first.mjs";
import { Mounted } from "./vanilla/mounted.mjs";
import { Distracts } from "./vanilla/distracts.mjs";
import { DualForm } from "./vanilla/dual-form.mjs";
import { DuoKick } from "./vanilla/duo-kick.mjs";
import { Mines } from "./vanilla/mines.mjs";
import { Bounces } from "./vanilla/bounces.mjs";
import { SetupTime } from "./economy/setup-time.mjs";
import { PlacedObject } from "./vanilla/placed-object.mjs";
import { Wake } from "./riders/wake.mjs";
import { Emanates } from "./riders/emanates.mjs";
import { Melts } from "./targeting/melts.mjs";
import { Cushion } from "./riders/cushion.mjs";
import { Gravity } from "./vanilla/gravity.mjs";
import { Seal } from "./vanilla/seal.mjs";
import { AnimatesCorpse } from "./vanilla/animates-corpse.mjs";
import { Skates } from "./vanilla/skates.mjs";
import { Entrench } from "./weapons/entrench.mjs";
import { AsksFirst } from "./vanilla/asks-first.mjs";
import { Information } from "./vanilla/information.mjs";
import { RuneCapacity } from "./vanilla/rune-capacity.mjs";
import { UnarmoredProficiency } from "./vanilla/unarmored-proficiency.mjs";
import { TurnsBack } from "./vanilla/turns-back.mjs";
import { WindWall } from "./targeting/wind-wall.mjs";
import { RaiseDead } from "./vanilla/raise-dead.mjs";
import { TemporaryEffects } from "./economy/temporary-effects.mjs";
import { FamiliarLanguage } from "./dependents/familiar-language.mjs";
import { ScatterSwarm } from "./vanilla/scatter-swarm.mjs";
import { Portents } from "./vanilla/portents.mjs";
import { CeremonialKnife } from "./dependents/ceremonial-knife.mjs";
import { WitchsBottle } from "./vanilla/witchs-bottle.mjs";
import { CovenSpell } from "./economy/coven-spell.mjs";
import { WitchsBroom } from "./vanilla/witchs-broom.mjs";
import { WitchsHut } from "./vanilla/witchs-hut.mjs";
import { ContinuedUse } from "./vanilla/continued-use.mjs";
import { DamageAvoidance } from "./dependents/damage-avoidance.mjs";
import { FamiliarAid } from "./dependents/familiar-aid.mjs";
import { Kindling } from "./dependents/kindling.mjs";
import { CastThisTurn } from "./economy/cast-this-turn.mjs";
import { Dormant } from "./riders/dormant.mjs";
import { FamiliarSpellcasting } from "./dependents/familiar-spellcasting.mjs";
import { FamiliarDelivery } from "./dependents/familiar-delivery.mjs";
import { FamiliarCarries } from "./dependents/familiar-carries.mjs";
import { FamiliarMaster } from "./dependents/familiar-master.mjs";
import { FamiliarElements } from "./dependents/familiar-elements.mjs";
import { Hiding } from "./vanilla/hiding.mjs";
import { ArmorSpellBonus } from "./vanilla/armor-spell-bonus.mjs";
import { ItemPreparation } from "./lib/item-preparation.mjs";
import { Nonlethal } from "./conditions/nonlethal.mjs";
import { Reconfigure } from "./economy/reconfigure.mjs";
import { InfiniteInvention } from "./vanilla/infinite-invention.mjs";
import { PreparesEffect } from "./vanilla/prepares-effect.mjs";
import { VersatileRechoice } from "./vanilla/versatile-rechoice.mjs";
import { GrantsAction } from "./vanilla/grants-action.mjs";
import { Concealable } from "./weapons/concealable.mjs";
import { Hampering } from "./weapons/hampering.mjs";
import { DisarmOutcome } from "./weapons/disarm-outcome.mjs";
import { Tethered } from "./weapons/tethered.mjs";
import { Parry } from "./weapons/parry.mjs";
import { LethalChoice } from "./weapons/lethal-choice.mjs";
import { Razing } from "./weapons/razing.mjs";
import { Climbing } from "./weapons/climbing.mjs";
import { FatalAim } from "./weapons/fatal-aim.mjs";
import { WornTerrain } from "./vanilla/worn-terrain.mjs";
import { LockOn } from "./dependents/lock-on.mjs";
import { WhileEquipped } from "./riders/while-equipped.mjs";
import { AttackLedger } from "./economy/attack-ledger.mjs";
import { Mortar } from "./dependents/mortar.mjs";
import { Waivers } from "./riders/waivers.mjs";
import { FormulaGrant } from "./vanilla/formula-grant.mjs";
import { TakenAgain } from "./vanilla/taken-again.mjs";
import { IfTrainedChoose } from "./vanilla/if-trained-choose.mjs";
import { RepertoireCantrips } from "./vanilla/repertoire-cantrips.mjs";
import { SiphonPower } from "./vanilla/siphon-power.mjs";
import { SwapsSlot } from "./dependents/swaps-slot.mjs";
import { VisionLink } from "./riders/vision-link.mjs";
import { Vengeance } from "./riders/vengeance.mjs";
import { SustainOnDamage } from "./riders/sustain-on-damage.mjs";
import { FamiliarWings } from "./dependents/familiar-wings.mjs";
import { Unravel } from "./riders/unravel.mjs";
import { Pact } from "./riders/pact.mjs";
import { Approach } from "./riders/approach.mjs";
import { SpiritObject } from "./riders/spirit-object.mjs";
import { StartAura } from "./riders/start-aura.mjs";
import { DejaVu } from "./riders/deja-vu.mjs";
import { ManeuverWeapon } from "./weapons/maneuver-weapon.mjs";
import { StrikeGates } from "./weapons/strike-gates.mjs";
import { TargetMarks } from "./lib/target-marks.mjs";
import { Fortification } from "./vanilla/fortification.mjs";
import { OfferedAt } from "./economy/offered-at.mjs";
import { Flourish } from "./economy/flourish.mjs";
import { Refocus } from "./economy/refocus.mjs";
import { TurnLimit } from "./economy/turn-limit.mjs";
import { Familiar } from "./dependents/familiar.mjs";
import { SustainAnother } from "./riders/sustain-another.mjs";
import { Spellshape } from "./economy/spellshape.mjs";
import { Charge } from "./dependents/charge.mjs";
import { ChargeAura } from "./dependents/charge-aura.mjs";
import { AsksSuboption } from "./vanilla/asks-suboption.mjs";
import { FooledDetection } from "./vanilla/fooled-detection.mjs";
import { FamiliarLearning } from "./dependents/familiar-learning.mjs";
import { FamiliarRelease } from "./dependents/familiar-release.mjs";
import { ObjectFamiliar } from "./dependents/object-familiar.mjs";
import { SkillRules } from "./economy/skill-rules.mjs";
import { Subtle } from "./economy/subtle.mjs";
import { Counterspell } from "./economy/counterspell.mjs";
import { ArmsStrike } from "./vanilla/arms-strike.mjs";
import { FrequencyGuard } from "./economy/frequency-guard.mjs";
import { Recharge } from "./economy/recharge.mjs";
import { SpellFrequency } from "./economy/spell-frequency.mjs";
import { ActorPreparation } from "./lib/actor-preparation.mjs";
import { CheckPipeline } from "./lib/check-pipeline.mjs";
import { DamageBus } from "./lib/damage-bus.mjs";
import { DetectionModes } from "./lib/detection-modes.mjs";
import { EncounterDamage } from "./lib/encounter-damage.mjs";
import { ShieldBlock } from "./riders/shield-block.mjs";
import { SpellShield } from "./riders/spell-shield.mjs";
import { ShareDamage } from "./riders/share-damage.mjs";
import { Nudge } from "./riders/nudge.mjs";
import { ConditionFloor } from "./riders/condition-floor.mjs";
import { Unfettered } from "./riders/unfettered.mjs";
import { Deters } from "./riders/deters.mjs";
import { Dismiss } from "./riders/dismiss.mjs";
import { OriginAction } from "./riders/origin-action.mjs";
import { Affliction } from "./riders/affliction.mjs";
import { Unobserved } from "./riders/unobserved.mjs";
import { SetAside } from "./riders/set-aside.mjs";
import { Fall } from "./riders/fall.mjs";
import { ShareLore } from "./riders/share-lore.mjs";
import { Steal } from "./riders/steal.mjs";
import { Forbids } from "./riders/forbids.mjs";
import { Guardian } from "./riders/guardian.mjs";
import { Conditions } from "./conditions/index.mjs";
import { CastZones } from "./targeting/zones.mjs";
import { Repels } from "./targeting/repels.mjs";
import { Barrier } from "./targeting/barrier.mjs";
import { MovementCost } from "./lib/movement-cost.mjs";
import { FastHealing } from "./lib/fast-healing.mjs";
import { RerollPipeline } from "./lib/reroll-pipeline.mjs";
import { Banish } from "./riders/banish.mjs";
import { registerRollBypass } from "./riders/bypass.mjs";
import { Encasement } from "./riders/encasement.mjs";
import { Escape } from "./riders/escape.mjs";
import { Riders } from "./riders/index.mjs";
import { SharedAllowance } from "./riders/shared-allowance.mjs";
import { StrikeTechnique } from "./riders/strike-technique.mjs";
import { registerEnemyTerrain } from "./targeting/enemy-terrain.mjs";
import { Extensions } from "./targeting/extensions.mjs";
import { AreaTargeting } from "./targeting/index.mjs";
import { Lingering } from "./targeting/lingering.mjs";
import { LingeringRider } from "./targeting/lingering-rider.mjs";
import { UseAction } from "./riders/use-action.mjs";
import { Prolong } from "./riders/prolong.mjs";
import { ConsecutiveHit } from "./riders/consecutive-hit.mjs";
import { Inside } from "./targeting/inside.mjs";
import { Sustain } from "./riders/sustain.mjs";
import { registerTargetTiming, registerEndsWith, registerHostileEnd } from "./riders/apply.mjs";
import { Overlap } from "./targeting/overlap.mjs";
import { CastShape } from "./targeting/cast-shape.mjs";
import { MoveCaster } from "./targeting/move-caster.mjs";
import { Summon } from "./targeting/summon.mjs";
import { Sacrifice } from "./vanilla/sacrifice.mjs";
import { Phase } from "./vanilla/phase.mjs";
import { SaveModifier } from "./vanilla/save-modifier.mjs";
import { Draws } from "./riders/draws.mjs";
import { HeldFast } from "./riders/held-fast.mjs";
import { FlanksWith } from "./riders/flanks-with.mjs";
import { DcSwap } from "./riders/dc-swap.mjs";
import { Reminder } from "./riders/reminder.mjs";
import { SpellImmunity } from "./riders/spell-immunity.mjs";
import { Conjure } from "./riders/conjure.mjs";
import { Trail } from "./riders/trail.mjs";
import { Disbelief } from "./targeting/disbelief.mjs";
import { Languages } from "./vanilla/languages.mjs";
import { Pocket } from "./targeting/pocket.mjs";
import { Message } from "./riders/message.mjs";
import { Ventriloquism } from "./riders/ventriloquism.mjs";
import { SensesLink } from "./riders/senses-link.mjs";
import { SecretPage } from "./riders/secret-page.mjs";
import { BlindEye } from "./riders/blind-eye.mjs";
import { Travel } from "./riders/travel.mjs";
import { Victuals } from "./riders/poison.mjs";
import { Recall } from "./riders/recall.mjs";
import { Journey } from "./riders/journey.mjs";
import { Liberate } from "./riders/liberate.mjs";
import { Leash } from "./riders/leash.mjs";
import { Rune } from "./riders/rune.mjs";
import { Pathway } from "./riders/pathway.mjs";
import { Disguise } from "./riders/disguise.mjs";
import { Parade } from "./riders/perspective.mjs";
import { Wayfinding } from "./riders/wayfinding.mjs";
import { Obstruction } from "./riders/obstruction.mjs";
import { FromTarget } from "./targeting/from-target.mjs";
import { Hostility } from "./riders/hostility.mjs";
import { Cradle } from "./riders/cradle.mjs";
import { Chest } from "./riders/chest.mjs";
import { Duplicate } from "./riders/duplicate.mjs";
import { Cabin } from "./riders/cabin.mjs";
import { Fish } from "./riders/fish.mjs";
import { Glimpse } from "./riders/glimpse.mjs";
import { AirWalk } from "./riders/airwalk.mjs";
import { Augury } from "./riders/augury.mjs";
import { Curse } from "./riders/curse.mjs";
import { Preparations } from "./riders/preparations.mjs";
import { Reveal } from "./riders/reveal.mjs";
import { LightOrb } from "./targeting/light-orb.mjs";
import { Coexistence } from "./vanilla/coexistence.mjs";
import { Indicator } from "./vanilla/indicator.mjs";
import { Vanilla } from "./vanilla/table.mjs";

/**
 * What the automation does at `init` and at `setup`, as named steps.
 *
 * Named so whoever runs them can isolate each one — a feature that fails to start should cost that feature
 * and not the rest. `module.mjs` runs them, each in its own try so one failing step costs only itself.
 */
export const INIT = [
    ["area targeting's settings", () => AreaTargeting.registerSettings()],
    ["the cast pipeline's own stages", () => CastPipeline.registerDefaults()],
    ["the use door: an action or a feat used from the sheet", () => UseDoor.registerHooks()],
    ["Dependents: a construct companion kept in step with its inventor", () => { Dependents.registerHooks(); Dependents.register(); }],
    ["cooldowns: a use refused while one runs", () => Cooldown.register()],
    ["riders an effect runs when it ends", () => OnEnd.registerHooks()],
    ["what a trait needs of its holder", () => TraitRequires.register()],
    ["a condition that must counteract its holder", () => ConditionCounteract.register()],
    ["what a consumable's usage needs", () => Usage.register()],
    ["an innovation's level and Price", () => { InnovationItem.register(); InnovationItem.registerHooks(); }],
    ["an effect that lasts while an item is worn", () => WhileEquipped.registerHooks()],
    ["backswing and sweep, from this turn's attacks", () => { AttackLedger.register(); AttackLedger.registerHooks(); }],
    ["the light mortar's actions", () => { Mortar.register(); Mortar.registerHooks(); }],
    ["a check waiver set up again", () => { Waivers.register(); Waivers.registerHooks(); }],
    ["formulas an item grants", () => FormulaGrant.registerHooks()],
    ["a feat taken again only from a level", () => TakenAgain.registerHooks()],
    ["a skill already trained asks for another", () => IfTrainedChoose.registerHooks()],
    ["cantrips added to a repertoire", () => RepertoireCantrips.registerHooks()],
    ["a maneuver made with a weapon", () => { ManeuverWeapon.register(); ManeuverWeapon.registerHooks(); }],
    ["a Strike within reach, with the hand it needs", () => { StrikeGates.register(); StrikeGates.registerHooks(); }],
    ["marks of the one creature targeted", () => TargetMarks.register()],
    ["a critical hit turned by fortification", () => Fortification.register()],
    ["a free action offered as its trigger comes", () => OfferedAt.registerHooks()],
    ["one flourish a round", () => Flourish.register()],
    ["one hex a turn", () => TurnLimit.register()],
    ["the familiar, a minion kept like a Dependent", () => { Familiar.register(); Familiar.registerHooks(); }],
    ["a Sustain of another spell", () => SustainAnother.register()],
    ["a patron's spell cast without a slot", () => SiphonPower.register()],
    ["a prepared slot swapped with the familiar", () => { SwapsSlot.register(); SwapsSlot.registerHooks(); }],
    ["two creatures sharing their sight", () => VisionLink.registerHooks()],
    ["harm turned back on its doer", () => Vengeance.registerHooks()],
    ["damage that Sustains a spell", () => SustainOnDamage.registerHooks()],
    ["a familiar flying to an ally and riding along", () => { FamiliarWings.register(); FamiliarWings.registerHooks(); }],
    ["an ability unravelled", () => { Unravel.register(); Unravel.registerHooks(); }],
    ["a pact offered, kept or broken", () => { Pact.register(); Pact.registerHooks(); }],
    ["hurt for drawing nearer", () => Approach.registerHooks()],
    ["an object brought to life", () => { SpiritObject.register(); SpiritObject.registerHooks(); }],
    ["an emanation acting at a turn's start", () => StartAura.registerHooks()],
    ["a turn lived twice", () => { DejaVu.register(); DejaVu.registerHooks(); }],
    ["a spellshape arms the next cast", () => { Spellshape.register(); Spellshape.registerHooks(); }],
    ["a charge designated at the night's rest", () => { Charge.register(); Charge.registerHooks(); }],
    ["an emanation centred on a charge", () => { ChargeAura.register(); ChargeAura.registerHooks(); }],
    ["a suboption asked on a cast or Sustain", () => AsksSuboption.register()],
    ["a detection spell fooled by a disguise", () => FooledDetection.register()],
    ["a familiar taught a spell", () => { FamiliarLearning.register(); FamiliarLearning.registerHooks(); }],
    ["a familiar released, retrained or aquatic", () => { FamiliarRelease.register(); FamiliarRelease.registerHooks(); }],
    ["an object familiar", () => ObjectFamiliar.registerHooks()],
    ["half the character's level, as a roll option", () => HalfLevel.register()],
    ["a feat that must fill its slot", () => FillsSlot.registerHooks()],
    ["the Invent downtime activity", () => { Invent.register(); Invent.registerHooks(); }],
    ["someone else's innovation, used untrained", () => { ForeignInnovation.register(); ForeignInnovation.registerHooks(); }],
    ["no healing for a creature immune to it", () => HealingImmunity.register()],
    ["a construct at 0 Hit Points: broken, dying, destroyed, rebuilt", () => { ConstructDying.register(); ConstructDying.registerHooks(); }],
    ["an innovation rebuilt, and fixed at daily preparations", () => { InnovationRebuild.register(); InnovationRebuild.registerHooks(); }],
    ["what a construct companion cannot do", () => ConstructLimits.register()],
    ["a construct companion or an animal companion, not both", () => CompanionKind.registerHooks()],
    ["a toggle asked for as its moment comes", () => { AsksToggle.register(); AsksToggle.registerHooks(); }],
    ["a reaction to damage about to land", () => { WouldTakeDamage.register(); WouldTakeDamage.registerHooks(); }],
    ["an attack against AC answered with another DC", () => AttackDcSwap.register()],
    ["a maneuver after a Strike that hit", () => FollowsStrike.register()],
    ["a skill action with another statistic", () => SkillActionVia.register()],
    ["an effect shared with allies chosen at preparations", () => SharesEffect.registerHooks()],
    ["a skill rolled in place of another", () => SkillSwap.register()],
    ["a choice carried to another item", () => CarriesChoice.registerHooks()],
    ["daily items left undeclared", () => { Contingency.register(); Contingency.registerHooks(); }],
    ["an innovation folded into its compact form", () => Collapses.register()],
    ["tools built into the innovation", () => BuiltIn.registerHooks()],
    ["a Stride before the rest", () => StridesFirst.register()],
    ["riding a construct", () => Mounted.register()],
    ["a reaction to a concentrate action", () => Distracts.register()],
    ["a weapon innovation with two configurations", () => { DualForm.register(); DualForm.registerHooks(); }],
    ["a Leap with the construct, Striking", () => DuoKick.register()],
    ["mines laid on the board", () => { Mines.register(); Mines.registerHooks(); }],
    ["a line that bounces off walls", () => Bounces.register()],
    ["minutes to attach, and what comes off with its armor or shield", () => SetupTime.register()],
    ["an object set down on the board", () => { PlacedObject.register(); PlacedObject.registerHooks(); }],
    ["a sleeper shaken awake", () => Wake.registerHooks()],
    ["an emanation that moves with its holder", () => Emanates.registerHooks()],
    ["a lingering area a damage type clears", () => Melts.register()],
    ["a fall caught by something worn", () => Cushion.registerHooks()],
    ["a well of upturned gravity", () => { Gravity.register(); Gravity.registerHooks(); }],
    ["a seal against the summoned", () => { Seal.register(); Seal.registerHooks(); }],
    ["a corpse made to walk", () => { AnimatesCorpse.register(); AnimatesCorpse.registerHooks(); }],
    ["wheels that carry their wearer", () => { Skates.register(); Skates.registerHooks(); }],
    ["the entrench armor traits", () => { Entrench.register(); Entrench.registerHooks(); }],
    ["a condition only the table knows, asked first", () => AsksFirst.register()],
    ["what a gadget gathers, told to the GM", () => { Information.register(); Information.registerHooks(); }],
    ["one more property rune on the innovation", () => { RuneCapacity.register(); RuneCapacity.registerHooks(); }],
    ["AC on the unarmored proficiency", () => UnarmoredProficiency.register()],
    ["a mental effect turned back; one contingency at a time", () => TurnsBack.register()],
    ["a wall of wind", () => { WindWall.register(); WindWall.registerHooks(); }],
    ["a soul called back", () => { RaiseDead.register(); RaiseDead.registerHooks(); }],
    ["a temporary item's effects end with it", () => TemporaryEffects.registerHooks()],
    ["speaking with the familiar's kin", () => FamiliarLanguage.registerHooks()],
    ["a swarm scattered by the familiar", () => { ScatterSwarm.register(); ScatterSwarm.registerHooks(); }],
    ["a portent read in a fall", () => Portents.register()],
    ["a knife made a wand", () => { CeremonialKnife.register(); CeremonialKnife.registerHooks(); }],
    ["a hex in a bottle", () => { WitchsBottle.register(); WitchsBottle.registerHooks(); }],
    ["an ally's spell linked to the witch's", () => CovenSpell.register()],
    ["a broom anointed to fly", () => { WitchsBroom.register(); WitchsBroom.registerHooks(); }],
    ["a hut brought to life", () => { WitchsHut.register(); WitchsHut.registerHooks(); }],
    ["what a familiar gives its master", () => { FamiliarMaster.register(); FamiliarMaster.registerHooks(); }],
    ["an elemental familiar's nature", () => { FamiliarElements.register(); FamiliarElements.registerHooks(); }],
    ["a use continued the next round", () => ContinuedUse.register()],
    ["a success that avoids damage", () => { DamageAvoidance.register(); DamageAvoidance.registerHooks(); }],
    ["a familiar aids its master", () => FamiliarAid.register()],
    ["a familiar sacrificed to a spell", () => { Kindling.register(); Kindling.registerHooks(); }],
    ["a spell cast this turn", () => CastThisTurn.register()],
    ["a dormant creature", () => { Dormant.register(); Dormant.registerHooks(); }],
    ["a familiar casting its master's spell", () => { FamiliarSpellcasting.register(); FamiliarSpellcasting.registerHooks(); }],
    ["a familiar delivers a touch spell", () => FamiliarDelivery.register()],
    ["what a familiar carries", () => { FamiliarCarries.register(); FamiliarCarries.registerHooks(); }],
    ["Hide and Sneak need cover or concealment", () => { Hiding.register(); Hiding.registerHooks(); }],
    ["a bonus against spells aimed at the armor", () => ArmorSpellBonus.register()],
    ["nonlethal damage knocks out", () => Nonlethal.register()],
    ["Reconfigure: a choice made again", () => { Reconfigure.register(); Reconfigure.registerHooks(); }],
    ["Infinite Invention, and a feat whose innovation is gone", () => { InfiniteInvention.register(); InfiniteInvention.registerHooks(); }],
    ["an effect taken at daily preparations", () => PreparesEffect.registerHooks()],
    ["a versatile trait for a type the weapon already deals, chosen again", () => VersatileRechoice.registerHooks()],
    ["an action an item gives its holder", () => { GrantsAction.register(); GrantsAction.registerHooks(); }],
    ["a concealable weapon", () => { Concealable.register(); Concealable.registerHooks(); }],
    ["a hampering weapon slows what it hits", () => Hampering.registerHooks()],
    ["what a Disarm reaches and takes", () => { DisarmOutcome.register(); DisarmOutcome.registerHooks(); }],
    ["a tethered weapon pulled back", () => { Tethered.register(); Tethered.registerHooks(); }],
    ["Parry needs training in the weapon", () => Parry.registerHooks()],
    ["a lethal attack with a nonlethal weapon", () => { LethalChoice.register(); LethalChoice.registerHooks(); }],
    ["a razing weapon against objects", () => Razing.register()],
    ["Climb needs both hands", () => Climbing.register()],
    ["fatal aim changes grip with an Interact", () => FatalAim.registerHooks()],
    ["difficult terrain around a worn innovation", () => WornTerrain.registerHooks()],
    ["Lock On", () => { LockOn.register(); LockOn.registerHooks(); }],
    ["a trait chosen at use, and a Strike armed by a use", () => { ArmsStrike.register(); ArmsStrike.registerHooks(); }],
    ["recharging", () => Recharge.registerHooks()],
    ["spell frequency", () => SpellFrequency.registerHooks()],
    ["feat and action frequency", () => FrequencyGuard.registerHooks()],
    ["damaged this encounter", () => EncounterDamage.registerHooks()],
    ["a shield that ends when it blocks", () => ShieldBlock.register()],
    ["a shield a spell makes", () => SpellShield.register()],
    ["damage shared with a caster", () => { ShareDamage.register(); ShareDamage.registerHooks(); }],
    ["a nudge after the die falls", () => Nudge.register()],
    ["a condition held at a value", () => ConditionFloor.registerHooks()],
    ["an escape unfettered movement makes", () => Unfettered.register()],
    ["fast healing and regeneration, applied", () => FastHealing.registerHooks()],
    // Not awaited: nothing reads the table before a cast, and a failed fetch leaves vanilla content as it was.
    ["the vanilla table", () => void Vanilla.load()],
    ["the vanilla riders setting", () => Coexistence.registerSettings()],
    ["the automation indicator", () => Indicator.registerHooks()],
    ["the shape a cast chose, on its card", () => CastShape.registerHooks()],
    ["who stands where in the areas, on its card", () => CastZones.register()],
    ["an aura that keeps creatures off its caster", () => { Repels.registerHooks(); Repels.register(); }],
    ["walls of breakable sections", () => Barrier.registerHooks()],
    ["a spell that moves its caster", () => MoveCaster.register()],
    ["a creature summoned", () => { Summon.register(); Summon.registerHooks(); }],
    ["a minion sacrificed", () => Sacrifice.register()],
    ["a circumstance bonus to AC that counts less", () => Phase.register()],
    ["a save a spell changes for some", () => SaveModifier.register()],
    ["metal drawn to a creature", () => Draws.register()],
    ["a weapon that cannot be let go", () => HeldFast.registerHooks()],
    ["a pair that flanks wherever it stands", () => FlanksWith.register()],
    ["a DC its holder sets another way, and an anchor", () => DcSwap.register()],
    ["a message for a moment of the clock", () => Reminder.registerHooks()],
    ["a ward against one named spell", () => SpellImmunity.register()],
    ["an object conjured for as long as an effect lasts", () => Conjure.registerHooks()],
    ["a path its holder leaves behind", () => Trail.registerHooks()],
    ["an illusion a creature can see through", () => Disbelief.registerHooks()],
    ["languages a vanilla spell makes up", () => Languages.register()],
    ["a room that is not on the map", () => Pocket.registerHooks()],
    ["words passed from mind to mind", () => Message.registerHooks()],
    ["a voice thrown", () => Ventriloquism.registerHooks()],
    ["seeing through another creature's eyes", () => SensesLink.registerHooks()],
    ["a page that says something else", () => SecretPage.registerHooks()],
    ["an object that will not be used to watch", () => BlindEye.register()],
    ["where a creature has been", () => Travel.registerHooks()],
    ["food made fine for an hour", () => Victuals.registerHooks()],
    ["knowledge recalled all at once", () => { Recall.register(); Recall.registerHooks(); }],
    ["words for when an effect ends", () => Journey.registerHooks()],
    ["an escape offered at once", () => Liberate.registerHooks()],
    ["an effect that ends past a distance", () => Leash.registerHooks()],
    ["a message left in a rune", () => Rune.registerHooks()],
    ["from one fire or tree to another", () => Pathway.registerHooks()],
    ["magic made to look like other magic", () => Disguise.registerHooks()],
    ["an effect that ends with its area", () => Parade.registerHooks()],
    ["where each creature has been", () => Wayfinding.registerHooks()],
    ["a place where rituals fail", () => { Obstruction.register(); Obstruction.registerHooks(); }],
    ["an area on the creature touched", () => FromTarget.register()],
    ["a hostile act between two particular creatures", () => Hostility.registerHooks()],
    ["a held thing left floating", () => Cradle.registerHooks()],
    ["a chest kept on another plane", () => Chest.registerHooks()],
    ["a copy shaped from blood", () => Duplicate.registerHooks()],
    ["a cabin raised for the night", () => Cabin.registerHooks()],
    ["a fish from another plane", () => Fish.registerHooks()],
    ["a weakness shown to the whole party", () => Glimpse.registerHooks()],
    ["walking on air", () => AirWalk.registerHooks()],
    ["a glimpse of what a course of action brings", () => { Augury.registerSettings(); Augury.registerHooks(); }],
    ["a curse carried for someone else", () => Curse.registerHooks()],
    ["until the caster's daily preparations", () => Preparations.registerHooks()],
    ["a revealed creature is seen", () => Reveal.registerMode()],
    ["a light set down", () => { LightOrb.register(); LightOrb.registerHooks(); }],
    ["pf2e's conditions, made to do what they say", () => { Conditions.registerSettings(); Conditions.registerHooks(); Conditions.register(); }],
    ["Refocus restores a Focus Point", () => { Refocus.registerSettings(); Refocus.registerHooks(); }],
    ["skills as Player Core builds them", () => { SkillRules.registerSettings(); SkillRules.registerHooks(); }],
    ["a subtle cast seen by no one else", () => Subtle.registerHooks()],
    ["a foe's Counterspell", () => Counterspell.register()],
];

/**
 * The rider engine and what it runs on its own — skipped, as a whole, while a homebrew that carries its own
 * copy of the engine is active (`module.mjs`). Two engines would register the same damage stages, the
 * second throwing, and would both apply every rider.
 */
export const RIDER_INIT = [
    ["the rider engine's settings", () => Riders.registerSettings()],
    ["the banishment register", () => { Banish.registerSettings(); Banish.registerHooks(); }],
    ["enemies-only difficult terrain", () => registerEnemyTerrain()],
    ["lingering areas", () => { Lingering.register(); Lingering.registerHooks(); }],
    ["an area made docile by a spell over it", () => AreaTargeting.registerAfterAim("an area pacified", 40, (config, regions) => Lingering.pacify(config, regions))],
    ["a lingering area a rider leaves", () => LingeringRider.register()],
    ["a familiar using an action, or its master's Recall Knowledge", () => UseAction.register()],
    ["a timed condition prolonged", () => Prolong.register()],
    ["a second hit in a row", () => { ConsecutiveHit.register(); ConsecutiveHit.registerHooks(); }],
    ["areas held while inside", () => Inside.registerHooks()],
    ["sustaining a spell that grows", () => Sustain.registerHooks()],
    ["effects timed to their target's turn", () => registerTargetTiming()],
    ["what ends with a condition", () => registerEndsWith()],
    ["what a hostile action ends", () => registerHostileEnd()],
    ["a ward its attackers save against", () => Deters.register()],
    ["dismissing an area", () => Dismiss.registerHooks()],
    ["an action spent from a creature's effect", () => { OriginAction.register(); OriginAction.registerHooks(); }],
    ["afflictions: stage damage and the save at the end of each turn", () => { Affliction.register(); Affliction.registerHooks(); }],
    ["a creature one cannot observe", () => Unobserved.register()],
    ["what a near-miss counteract set aside, put back", () => SetAside.registerHooks()],
    ["a creature kept on the ground", () => Fall.registerHooks()],
    ["Lore lent while a spell lasts", () => ShareLore.registerHooks()],
    ["things stolen by a spell", () => { Steal.register(); Steal.registerHooks(); }],
    ["what a form forbids", () => Forbids.register()],
    ["a guardian that takes a Strike first", () => Guardian.register()],
    ["overlapping areas' relay", () => Overlap.registerRelay()],
    ["armed Strikes", () => StrikeTechnique.registerHooks()],
    ["shared allowances", () => SharedAllowance.registerHooks()],
    ["encasements", () => Encasement.registerHooks()],
    ["escapes", () => Escape.registerHooks()],
    ["an item's bypass on its own damage roll", () => registerRollBypass()],
];

/** After `init`, so the system's document classes exist to be wrapped. */
export const SETUP = [
    ["the damage bus", () => DamageBus.install()],
    ["the check pipeline", () => CheckPipeline.install()],
    ["the cast pipeline", () => CastPipeline.install()],
    ["the use door: an item macro", () => UseDoor.install()],
    ["the condition gate", () => ConditionGate.install()],
    ["rules patches on pf2e's own rule elements", () => RulesPatch.install()],
    ["character preparation", () => ActorPreparation.install()],
    ["weapon and armor preparation", () => ItemPreparation.install()],
    ["detection modes", () => DetectionModes.install()],
    ["movement cost", () => MovementCost.install()],
    ["the reroll pipeline", () => RerollPipeline.install()],
];

export const RIDER_SETUP = [
    ["the rider engine", () => Riders.registerHooks()],
    ["ground left behind and overlapping placements, after aiming", () => registerAreaSteps()],
];

/**
 * Lingering ground and overlapping placements are this module's own, so it asks for them after an area is
 * aimed. They were registered by the homebrew alone, which left a world running this module by itself with
 * an Ice Storm that never stormed. At `setup`, after every module's `init` has had its say, and only
 * where nobody registered the same step — a homebrew that still does so keeps its own.
 */
export const AREA_STEP = { lingering: 20, overlap: 30 };

export function registerAreaSteps() {
    const taken = new Set(Extensions.registered().afterAim.map((step) => step.name));
    if (!taken.has("lingering areas")) {
        Extensions.registerAfterAim("lingering areas", AREA_STEP.lingering, (config, regions, originToken) => Lingering.create(config, regions, originToken));
    }
    if (!taken.has("overlapping areas")) {
        Extensions.registerAfterAim("overlapping areas", AREA_STEP.overlap, (config, regions, originToken) => Overlap.apply(config, regions, originToken));
    }
}
