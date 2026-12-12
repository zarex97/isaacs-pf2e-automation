import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { AUTHORED_KEYS, sourceOf } from "../lib/config-of.mjs";
import { RIDERS_OFF } from "./coexistence.mjs";

/**
 * What the module automates for an item, in words — the indicator's panel, and nothing else.
 *
 * One row per authored key that has something to say: the value summarised, where it came from, and
 * whether the GM may switch it. Pure enough to test: Foundry is only reached for module titles and effect
 * names, and both have fallbacks.
 */

const titleOf = (moduleId) => globalThis.game?.modules?.get(moduleId)?.title ?? moduleId;
const outcomeWords = (outcomes) => (outcomes ?? []).map((o) => t(`Outcome.${o}`)).join(" / ");

function whatARiderDoes(rider) {
    const apply = rider?.apply ?? {};
    switch (apply.type) {
        case "condition":
            return [apply.slug, apply.value].filter((x) => x !== undefined && x !== null).join(" ");
        case "effect":
            return globalThis.fromUuidSync?.(apply.uuid)?.name ?? t("Indicator.AnEffect");
        case "save":
            return t("Indicator.SaveRider", { statistic: apply.statistic });
        default:
            return apply.type ?? "?";
    }
}

/** One line per rider: what it does, and on which outcomes. */
export function describeRiders(riders) {
    return (riders ?? []).map((rider) => {
        const what = whatARiderDoes(rider);
        const on = outcomeWords(rider.outcomes);
        return on ? t("Indicator.RiderOn", { what, on }) : what;
    });
}

/** The area rule in a line: shape and size, who it catches, how many. */
export function describeArea(area, item) {
    const parts = [];
    const shape = area?.area ?? item?.system?.area;
    if (shape?.type) parts.push(t("Indicator.Shape", { size: shape.value, shape: shape.type }));
    parts.push(t(({ allies: "Rule.Allies", enemies: "Rule.Enemies" })[area?.affects] ?? "Rule.Everyone"));
    if (area?.maxTargets) parts.push(area.maxTargets === 1 ? t("Rule.UpToTargetsOne") : t("Rule.UpToTargets", { count: area.maxTargets }));
    if (area?.range) parts.push(t("Rule.Within", { range: area.range }));
    return [parts.join(" · ")];
}

const SUMMARIES = {
    areaTargeting: describeArea,
    areaTargetingShapes: (shapes) => [t("Indicator.Shapes", { count: shapes?.length ?? 0 })],
    riders: describeRiders,
    lingering: () => [t("Indicator.Lingering")],
    overlap: () => [t("Indicator.Overlap")],
    bypass: () => [t("Indicator.Bypass")],
    counterThresholds: () => [t("Indicator.Thresholds")],
    requires: () => [t("Indicator.Requires")],
    variantFromWeapon: () => [t("Indicator.VariantFromWeapon")],
    actionVariants: (variants) => [t("Indicator.ActionVariants", { counts: Object.keys(variants ?? {}).join(", ") })],
    targetsPerAction: () => [t("Indicator.TargetsPerAction")],
    sameAttackPenalty: () => [t("Indicator.SameAttackPenalty")],
    castChoice: (spec) => [t("Indicator.CastChoice", { count: spec?.choices?.length ?? spec?.fields?.length ?? 0 })],
    sacrifice: () => [t("Indicator.Sacrifice")],
    circumstanceAcLess: (by) => [t("Indicator.CircumstanceAcLess", { by })],
    saveOrSkill: (skill) => [t("Indicator.SaveOrSkill", { skill })],
    castCost: (spec) => [t("Indicator.CastCost", { gp: spec?.gp ?? 0, rank: spec?.fromRank ?? 1 })],
    traitChoice: (spec) => [t("Indicator.TraitChoice", { trait: spec?.trait ?? "" })],
    armsStrike: () => [t("Indicator.ArmsStrike")],
    fromDependent: () => [t("Indicator.FromDependent")],
    minionUse: () => [t("Indicator.MinionUse")],
    minionCarries: () => [t("Indicator.MinionCarries")],
    grantsFormulas: (spec) => [t("Indicator.GrantsFormulas", { count: spec?.count ?? 0, traits: (spec?.traits ?? []).join(", ") })],
    mortarRecoil: () => [t("Indicator.MortarRecoil")],
    fillsSlot: (slot) => [t("Indicator.FillsSlot", { slot })],
    invents: () => [t("Indicator.Invents")],
    companionKind: (kind) => [t("Indicator.CompanionKind", { kind })],
    hidesAnywhere: () => [t("Indicator.HidesAnywhere")],
    concealmentNoHide: () => [t("Indicator.ConcealmentNoHide")],
    armorSpellBonus: (spec) => [t("Indicator.ArmorSpellBonus", { value: spec?.value ?? 4, spells: (spec?.spells ?? []).join(", ") })],
    extraPropertyRune: (spec) => [t("Indicator.ExtraPropertyRune", { max: spec?.max ?? 4 })],
    skates: (spec) => [t("Indicator.Skates", { times: spec?.times ?? 2, dc: spec?.turnDc ?? 20 })],
    animatesCorpse: (spec) => [t("Indicator.AnimatesCorpse", { minutes: spec?.minutes ?? 1 })],
    seals: (spec) => [t("Indicator.Seals", { dc: spec?.dc ?? 20 })],
    gravityWell: (spec) => [t("Indicator.GravityWell", { radius: spec?.radius ?? 10, height: spec?.height ?? 40, rounds: spec?.rounds ?? 4 })],
    cushionsFall: (spec) => [t("Indicator.CushionsFall", { reduces: spec?.reduces ?? 0 })],
    records: (spec) => [t("Indicator.Records", { hours: spec?.hours ?? 1, playback: spec?.playbackHours ?? 24 })],
    revealsAround: (spec) => [t("Indicator.RevealsAround", { feet: spec?.feet ?? 30 })],
    asksFirst: () => [t("Indicator.AsksFirst")],
    placesObject: (spec) => [t("Indicator.PlacesObject", { ac: spec?.stats?.ac ?? 10, hp: spec?.stats?.hp ?? 1 })],
    setupTime: (spec) => [t("Indicator.SetupTime", { minutes: spec?.minutes ?? 0 })],
    bouncesLines: (spec) => [t("Indicator.BouncesLines", { items: (spec?.items ?? []).join(", ") })],
    mines: (spec) => [t("Indicator.Mines", { perDay: spec?.perDay ?? "" })],
    duoKick: () => [t("Indicator.DuoKick")],
    dualForm: () => [t("Indicator.DualForm")],
    distracts: (spec) => [t("Indicator.Distracts", { trait: spec?.trait ?? "concentrate" })],
    leavesMountArea: () => [t("Indicator.LeavesMountArea")],
    stridesFirst: () => [t("Indicator.StridesFirst")],
    builtIn: (spec) => [t("Indicator.BuiltIn", { count: spec?.count ?? "", bulk: spec?.maxBulk ?? "" })],
    collapses: (spec) => [t("Indicator.Collapses", { kind: spec ?? "" })],
    contingency: (spec) => [t("Indicator.Contingency", { count: spec?.count ?? 1, legendary: spec?.legendary ?? spec?.count ?? 1, ability: spec?.ability ?? "" })],
    carriesChoice: (spec) => [t("Indicator.CarriesChoice", { other: spec?.to?.slug ?? "" })],
    preparesWeapon: () => [t("Indicator.PreparesWeapon")],
    skillSwap: (spec) => [t("Indicator.SkillSwap", { to: spec?.to ?? "", from: spec?.from ?? "", actions: (spec?.actions ?? []).join(", ") })],
    sharesEffect: (spec) => [t("Indicator.SharesEffect", { count: spec?.allies ?? "", effect: spec?.effect ?? "", within: spec?.within ?? "" })],
    skillActionVia: (spec) => [t("Indicator.SkillActionVia", { statistic: spec?.statistic ?? "" })],
    followsStrike: (spec) => [t("Indicator.FollowsStrike", { weapon: spec?.weapon ?? "", maneuvers: (spec?.maneuvers ?? []).join(", ") })],
    swapsAttackDc: (spec) => [t("Indicator.SwapsAttackDc", { statistic: spec?.statistic ?? "" })],
    wouldTakeDamage: (spec) => [t("Indicator.WouldTakeDamage", { reduce: spec?.reduce ? t("WouldTakeDamage.Reduce", { reduce: spec.reduceWith ? `${spec.reduce}/${spec.reduceWith}` : spec.reduce }) : "" })],
    asksToggle: (spec) => [t("Indicator.AsksToggle", { option: spec?.option ?? "" })],
    changesAtPreparations: () => [t("Indicator.ChangesAtPreparations")],
    preparesEffect: () => [t("Indicator.PreparesEffect")],
    locksOn: () => [t("Indicator.LocksOn")],
    liftsTurnLimit: (trait) => [t("Indicator.LiftsTurnLimit", { trait: [trait].flat().join(", ") })],
    keepsFamiliar: () => [t("Indicator.KeepsFamiliar")],
    refocusRefills: () => [t("Indicator.RefocusRefills")],
    spellshape: () => [t("Indicator.Spellshape")],
    pickRequires: () => [t("Indicator.PickRequires")],
    commandsFamiliar: () => [t("Indicator.CommandsFamiliar")],
    extraCantrips: (n) => [t("Indicator.ExtraCantrips", { n })],
    extraSlotBelow: (n) => [t("Indicator.ExtraSlotBelow", { n })],
    asksSuboption: () => [t("Indicator.AsksSuboption")],
    chargesByPatron: () => [t("Indicator.ChargesByPatron")],
    impartsRitual: () => [t("Indicator.ImpartsRitual")],
    fooledDetection: () => [t("Indicator.FooledDetection")],
    extraSlots: (spec) => [t("Indicator.ExtraSlots", { slots: Object.entries(spec ?? {}).map(([r, n]) => `${n} × ${r}`).join(", ") })],
    releasesFamiliar: () => [t("Indicator.ReleasesFamiliar")],
    steadyCasting: (spec) => [t("Indicator.SteadyCasting", { dc: spec?.dc ?? 15 })],
    choiceExcludesHeld: () => [t("Indicator.ChoiceExcludesHeld")],
    consecutiveHit: () => [t("Indicator.ConsecutiveHit")],
    counterspell: () => [t("Indicator.Counterspell")],
    flanksFor: () => [t("Indicator.FlanksFor")],
    objectFamiliar: () => [t("Indicator.ObjectFamiliar")],
    asksAquatic: () => [t("Indicator.AsksAquatic")],
    familiarLearns: () => [t("Indicator.FamiliarLearns")],
    lendsSpell: () => [t("Indicator.LendsSpell")],
    centersOnCharge: (spec) => [t("Indicator.CentersOnCharge", { feet: spec?.within ?? 30 })],
    designatesCharge: (spec) => [t("Indicator.DesignatesCharge", { count: spec?.count ?? 1 })],
    spellcastingBenefit: (tier) => [t("Indicator.SpellcastingBenefit", { tier })],
    spellcastingBreadth: () => [t("Indicator.SpellcastingBreadth")],
    familiarActions: (slugs) => [t("Indicator.FamiliarActions", { actions: [slugs].flat().join(", ").replace(/-/g, " ") })],
    sustainsAnother: (spec) => [t("Indicator.SustainsAnother", { trait: spec?.trait ?? "" })],
    grantsSpells: (spec) => [t("Indicator.GrantsSpells", { spells: [...(spec?.focus ?? []), ...(spec?.familiar ?? []), ...(spec?.chooseFocus ?? []), ...(spec?.chooseFamiliar ?? [])].join(", ").replace(/-/g, " ") })],
    familiarAbility: (spec) => [t("Indicator.FamiliarAbility", { ability: String(spec?.slug ?? spec ?? "").replace(/-/g, " ") })],
    wornTerrain: (spec) => [t("Indicator.WornTerrain", { feet: spec?.feet ?? 5 })],
    grantsAction: (spec) => [t("Indicator.GrantsAction", { name: game.i18n.localize(spec?.name ?? "") })],
    reconfigures: (mode) => [t(mode === "all" ? "Indicator.ReconfiguresAll" : "Indicator.Reconfigures")],
    offeredAt: () => [t("Indicator.OfferedAt")],
    mortarEfficiency: () => [t("Indicator.MortarEfficiency")],
    launchesMortar: () => [t("Indicator.LaunchesMortar")],
    fortification: (spec) => [t("Indicator.Fortification", { dc: spec?.dc ?? "" })],
    takenAgainAt: (level) => [t("Indicator.TakenAgainAt", { level })],
    ifTrainedChoose: () => [t("Indicator.IfTrainedChoose")],
    spiritObject: () => [t("Indicator.SpiritObject")],
    offeredWithin: (feet) => [t("Indicator.OfferedWithin", { feet })],
    swapsSlot: (spec) => [t("Indicator.SwapsSlot", { minutes: spec?.minutes ?? 10 })],
    unarmoredProficiency: () => [t("Indicator.UnarmoredProficiency")],
    masterEffect: () => [t("Indicator.MasterEffect")],
    masterAction: () => [t("Indicator.MasterAction")],
    landSwimFromTop: () => [t("Indicator.LandSwimFromTop")],
    stillInvisible: () => [t("Indicator.StillInvisible")],
    warmsAround: () => [t("Indicator.WarmsAround")],
    resistsMetal: () => [t("Indicator.ResistsMetal")],
    lightHeals: () => [t("Indicator.LightHeals")],
    healsOnRefocus: () => [t("Indicator.HealsOnRefocus")],
    actsUncommanded: () => [t("Indicator.ActsUncommanded")],
    choiceExcludesOwn: () => [t("Indicator.ChoiceExcludesOwn")],
    accompanies: () => [t("Indicator.Accompanies")],
    revivesAtRest: () => [t("Indicator.RevivesAtRest")],
    asksMasterLanguage: () => [t("Indicator.AsksMasterLanguage")],
    swallowsBomb: () => [t("Indicator.SwallowsBomb")],
    deliversItem: () => [t("Indicator.DeliversItem")],
    handsOver: () => [t("Indicator.HandsOver")],
    ignoresDifficultTerrain: () => [t("Indicator.IgnoresDifficultTerrain")],
    burstsOnDeath: () => [t("Indicator.BurstsOnDeath")],
    deliversTouch: () => [t("Indicator.DeliversTouch")],
    familiarCasts: () => [t("Indicator.FamiliarCasts")],
    familiarAura: () => [t("Indicator.FamiliarAura")],
    needsMasterCast: (spec) => [t("Indicator.NeedsMasterCast", { traits: [spec?.traits ?? []].flat().join(", ") })],
    inscribesSeal: () => [t("Indicator.InscribesSeal")],
    sacrificedForSpell: () => [t("Indicator.SacrificedForSpell")],
    aidsMaster: () => [t("Indicator.AidsMaster")],
    avoidsDamageOnSave: () => [t("Indicator.AvoidsDamageOnSave")],
    continuesNextRound: () => [t("Indicator.ContinuesNextRound")],
    animatesHut: (spec) => [t("Indicator.AnimatesHut", { hp: spec?.hp ?? 150 })],
    anointsBroom: (spec) => [t("Indicator.AnointsBroom", { fly: spec?.fly ?? 20 })],
    reflectsSpell: () => [t("Indicator.ReflectsSpell")],
    covenSpell: (spec) => [t("Indicator.CovenSpell", { within: spec?.within ?? 30 })],
    bottlesHex: (spec) => [t("Indicator.BottlesHex", { minutes: spec?.minutes ?? 10 })],
    ceremonialKnife: () => [t("Indicator.CeremonialKnife")],
    portent: (spec) => [t("Indicator.Portent", { within: spec?.within ?? 30 })],
    scatterSwarm: (spec) => [t("Indicator.ScatterSwarm", { types: (spec?.types ?? []).join(", ") })],
    familiarLanguage: (spec) => [t("Indicator.FamiliarLanguage", { days: spec?.suspendDays ?? 7 })],
    raisesDead: (spec) => [t("Indicator.RaisesDead", { days: spec?.withinDays ?? 3 })],
    turnsBack: (spec) => [t("Indicator.TurnsBack", { trait: spec?.trait ?? "mental", save: spec?.save ?? "will" })],
    siphonsPower: (spec) => [t("Indicator.SiphonsPower", { below: spec?.below ?? 1 })],
    repertoireCantrips: (n) => [t("Indicator.RepertoireCantrips", { count: n })],
    waivesCheck: (spec) => [t("Indicator.WaivesCheck", { check: spec?.check ?? "" })],
    conditionCounteract: (spec) => [t("Indicator.ConditionCounteract", { conditions: (spec?.conditions ?? []).join(", "), dc: spec?.dc ?? "" })],
    traitRequires: (specs) => (Array.isArray(specs) ? specs : []).map((spec) => t("Indicator.TraitRequires", { trait: spec.trait })),
    rulesPatch: (patch) => (patch?.rules ?? []).map((step) => t("Indicator.RulesPatch", { op: step.op, rule: step.match?.key ?? step.rule?.key ?? "?", note: step.note ? game.i18n.localize(step.note) : "" }).trim()),
    saveModifier: (spec) => [spec].flat().filter(Boolean).map((s) => t("Indicator.SaveModifier", { value: s.value, type: s.type ?? "untyped" })),
};

/** Where a key's config came from, in words. */
export function describeSource(found) {
    if (found.off) return t("Indicator.Source.Off", { module: titleOf(found.module) });
    if (found.deferred === RIDERS_OFF) return t("Indicator.Source.SettingOff");
    if (found.deferred) return t("Indicator.Source.Deferred", { module: titleOf(found.deferred) });
    if (found.source === "flags") return t("Indicator.Source.Flags", { module: titleOf(found.module) });
    if (found.source === "registered") return t("Indicator.Source.Registered", { module: titleOf(found.module) });
    return t("Indicator.Source.Table");
}

/**
 * The panel's rows for an item: `[{ key, label, lines, source, applies, switchable }]`.
 *
 * `switchable` — the GM may turn this key off or back on for this item. Only what this module can own:
 * a table or registered entry (turning it off writes `false` under this module's id), or a \`false\` this
 * module wrote (turning it back on removes it). An item's own authored config is never touched from here.
 */
export function rowsFor(item) {
    const rows = [];
    for (const key of AUTHORED_KEYS) {
        const found = sourceOf(item, key);
        if (!found.source && !found.off) continue;
        const summary = SUMMARIES[key](found.value, item);
        rows.push({
            key,
            label: t(`Indicator.Key.${key}`),
            lines: found.value === undefined ? [] : summary,
            source: describeSource(found),
            applies: found.value !== undefined,
            // A deferred rider is the setting's to decide, not this item's.
            switchable: found.off ? found.module === LIB_ID : !found.deferred && (found.source === "table" || found.source === "registered"),
        });
    }
    return rows;
}

/** Does the module automate anything on this item? */
export function isAutomated(item) {
    return rowsFor(item).length > 0;
}
