/**
 * A choice pf2e made at creation, made again (1.8.0). pf2e asks a `ChoiceSet` once, when its item arrives, and keeps the
 * answer in the rule (`selection`) and in `flags.pf2e.rulesSelections`; a `GrantItem` that read it keeps what it granted in
 * `flags.pf2e.itemGrants`. Nothing re-asks. *Reconfigure*: "you can change one modification you've chosen for your
 * innovation to a different modification of the same kind".
 *
 * `choicesFor(granter, flag)` asks pf2e's own prepared rule element for what it would offer now (its filter and every
 * predicate, against the actor as it is); `regrant(granter, flag, value)` writes the new answer where pf2e keeps it and, for
 * an item, swaps the granted copy — the new one created as pf2e creates a grant, so its own choices are asked in turn.
 */

const ruleOf = (granter, flag) => (granter?.rules ?? []).find((rule) => rule.key === "ChoiceSet" && rule.flag === flag) ?? null;

/** What the item's `ChoiceSet` with this flag would offer now: `[{ value, label }]`. */
export async function choicesFor(granter, flag) {
    const rule = ruleOf(granter, flag);
    if (!rule || typeof rule.inflateChoices !== "function") return [];
    const options = new Set([...(granter.actor?.getRollOptions?.() ?? []), ...(granter.getRollOptions?.("parent") ?? [])]);
    // pf2e filters an array of choices by their predicates only while the rule has no answer yet.
    const selection = rule.selection;
    rule.selection = null;
    try {
        const choices = await rule.inflateChoices(options, []);
        return (choices ?? []).map((choice) => ({ value: choice.value, label: choice.label }));
    } finally {
        rule.selection = selection;
    }
}

/** The answer pf2e keeps for the item's `ChoiceSet` with this flag. */
export function selectionOf(granter, flag) {
    return granter?.flags?.pf2e?.rulesSelections?.[flag] ?? null;
}

/** The source rules with the `ChoiceSet` of this flag answered `value`. Pure. */
export function withSelection(rules, flag, value) {
    return (rules ?? []).map((rule) => (rule?.key === "ChoiceSet" && rule.flag === flag ? { ...rule, selection: value } : rule));
}

/** An item and everything granted under it, however deep (a "detach" grant would otherwise be left behind). */
export function grantTree(actor, rootId) {
    const ids = [rootId];
    for (let i = 0; i < ids.length; i++) {
        for (const item of actor.items) if (item.flags?.pf2e?.grantedBy?.id === ids[i] && !ids.includes(item.id)) ids.push(item.id);
    }
    return ids;
}

/** Make the choice again: write the answer and, for an item, swap what was granted. Returns the new granted item, if any. */
export async function regrant(granter, flag, value) {
    const actor = granter.actor;
    const grantKey = Object.keys(granter.flags?.pf2e?.itemGrants ?? {}).find((key) => key === flag)
        ?? Object.entries(granter.flags?.pf2e?.itemGrants ?? {}).find(([, grant]) => actor.items.get(grant?.id)?.sourceId === selectionOf(granter, flag))?.[0]
        ?? flag;
    const oldId = granter.flags?.pf2e?.itemGrants?.[grantKey]?.id ?? null;
    await granter.update({
        "system.rules": withSelection(granter._source.system.rules, flag, value),
        [`flags.pf2e.rulesSelections.${flag}`]: value,
        [`flags.pf2e.itemGrants.-=${grantKey}`]: null,
    });
    if (oldId && actor.items.get(oldId)) await actor.deleteEmbeddedDocuments("Item", grantTree(actor, oldId));
    if (typeof value !== "string" || !/^(Compendium|Item)\./.test(value)) return null;
    const source = (await fromUuid(value))?.toObject();
    if (!source) return null;
    source.flags = foundry.utils.mergeObject(source.flags ?? {}, { pf2e: { grantedBy: { id: granter.id, onDelete: "detach" } } });
    source._stats = { ...(source._stats ?? {}), compendiumSource: value };
    const [created] = await actor.createEmbeddedDocuments("Item", [source]);
    if (created) await granter.update({ [`flags.pf2e.itemGrants.${grantKey}`]: { id: created.id, onDelete: "detach" } });
    return created ?? null;
}
