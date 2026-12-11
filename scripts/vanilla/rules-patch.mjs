import { configOf } from "../lib/config-of.mjs";
import { sourceOf } from "../lib/config-of.mjs";
import { wrap } from "../lib/wrap.mjs";
import { mayTakeAgain } from "./taken-again.mjs";
import { Vanilla } from "./table.mjs";
import { LIB_ID } from "../id.mjs";

/**
 * Rules patches (1.8.0, Docs/adr/0007): corrections to the rule elements pf2e itself ships on an item, from a
 * table or registered entry's `rulesPatch`, applied whenever the item is prepared.
 *
 * pf2e builds an item's rule elements from `item.system.rules` in one method, `ItemPF2e#prepareRuleElements`,
 * and prepared data is rebuilt from the item's source every time — so the patch is applied to the prepared
 * copy just before the rule elements are built, and nothing is written to the item. Every copy, granted
 * yesterday or tomorrow, gets it; a GM switching the key off on one item (`false` under this module's id)
 * leaves that copy as pf2e ships it.
 *
 * A patch: `{ pf2e: "<version written against>", rules: [ { op, match, rule } ] }`
 *   - `replace` — the shipped rule `match` names becomes `rule`;
 *   - `remove`  — the shipped rule `match` names is dropped;
 *   - `add`     — `rule` is appended.
 * `match` names a shipped rule by its keys (`{ key: "ChoiceSet", flag: "revolutionaryModification" }`): every key
 * given must equal the rule's. One that finds nothing is reported, never applied to some other rule.
 */

const LOG = "Isaac's PF2e Automation |";

/**
 * Rule elements pf2e runs as the item is created. pf2e hands each one its source by position
 * (`itemSource.system.rules[i]`), so a patch that leaves one of these on the item — an added choice, or a shipped
 * one moved by a removal — has to be in the source of the copy being created. That copy is written once, flagged
 * `rulesPatched`, and never patched again: a GM switching the key off later leaves a choice already made standing.
 */
export const CREATION_KEYS = new Set(["ChoiceSet", "GrantItem"]);

/** Whether a patched rule list has to be written into the source of an item being created. */
export function bakesAtCreation(patchedRules) {
    return (patchedRules ?? []).some((rule) => CREATION_KEYS.has(rule?.key));
}

const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Whether a shipped rule is the one `match` names. */
export function matches(rule, match) {
    if (!rule || typeof rule !== "object" || !match || typeof match !== "object") return false;
    return Object.entries(match).every(([key, value]) => equal(rule[key], value));
}

/**
 * A patch applied to a list of rules: `{ rules, unmatched }`, `unmatched` being the indices of the patch's
 * operations that found nothing. Pure — the rules given are not changed.
 */
export function applyRulesPatch(rules, patch) {
    let out = [...(rules ?? [])];
    const unmatched = [];
    (patch?.rules ?? []).forEach((step, i) => {
        if (step.op === "add") {
            out.push(foundryClone(step.rule));
            return;
        }
        const at = out.findIndex((rule) => matches(rule, step.match));
        if (at < 0) {
            unmatched.push(i);
            return;
        }
        if (step.op === "replace") {
            // An answer pf2e keeps in the rule — a `ChoiceSet`'s `selection` — survives the replacement: a copy chosen before
            // the patch would otherwise lose it, and pf2e switches off every rule on an item whose choice has no answer.
            const replacement = foundryClone(step.rule);
            if (out[at]?.selection !== undefined && replacement.selection === undefined) replacement.selection = out[at].selection;
            out = [...out.slice(0, at), replacement, ...out.slice(at + 1)];
        }
        else if (step.op === "remove") out = [...out.slice(0, at), ...out.slice(at + 1)];
        else unmatched.push(i);
    });
    return { rules: out, unmatched };
}

const foundryClone = (value) => (globalThis.foundry?.utils?.deepClone ? foundry.utils.deepClone(value) : structuredClone(value));

/** The patch that applies to an item, or null: from the table or a registered entry only — never the item's own flags. */
export function patchFor(item) {
    if (Vanilla.entriesFor(item).length === 0) return null;
    const found = sourceOf(item, "rulesPatch");
    return found.source === "table" || found.source === "registered" ? found.value ?? null : null;
}

/** Each patch's complaint, once per slug and pf2e version. */
const warned = new Set();
function warnOnce(item, message) {
    const key = `${item.slug}|${message}`;
    if (warned.has(key)) return;
    warned.add(key);
    console.warn(`${LOG} rules patch for ${item.slug}: ${message}`);
}

/**
 * `choiceExcludesHeld: { tag }` (1.9.0): as the item is created, its `ChoiceSet` leaves out the items its actor already holds
 * with that tag — *Major Lesson*: a lesson already learned is not offered again. Written into the copy being created.
 */
export function heldExclusion(filter, heldSlugs) {
    if (!heldSlugs.length) return filter;
    return [...(filter ?? []), { nor: heldSlugs.map((slug) => `item:slug:${slug}`) }];
}

/** The answers other copies gave to a ChoiceSet `flag`. Pure over the items. */
export function takenAnswers(copies, flag) {
    return copies.map((i) => i.flags?.pf2e?.rulesSelections?.[flag] ?? (i.system?.rules ?? []).find((r) => r.key === "ChoiceSet" && r.flag === flag)?.selection).filter(Boolean);
}

function excludeHeld(item) {
    // A copy `takenAgainAt` will refuse asks nothing and grants nothing: its rules are emptied before pf2e reads them.
    const at = configOf(item, "takenAgainAt");
    if (at && item.actor && (!item.id || !item.actor.items?.has?.(item.id))) {
        const copies = item.actor.items.filter((owned) => owned.slug && owned.slug === item.slug).length;
        if (!mayTakeAgain({ copies, level: item.actor.level, at })) {
            item.system.rules = [];
            if (item._source?.system) item._source.system.rules = [];
            return;
        }
    }
    // `choiceExcludesOwn` (1.9.0): a ChoiceSet of listed choices leaves out the answers its other copies gave — *Skilled*,
    // "choosing a different skill each time".
    const own = configOf(item, "choiceExcludesOwn");
    if (own && item.actor && (!item.id || !item.actor.items?.has?.(item.id))) {
        const rules = foundryClone(item.system.rules ?? []);
        const choice = rules.find((r) => r.key === "ChoiceSet" && Array.isArray(r.choices) && (!own.flag || r.flag === own.flag));
        if (choice) {
            const taken = takenAnswers(item.actor.items.filter((i) => i.slug && i.slug === item.slug), choice.flag);
            if (taken.length) {
                choice.choices = choice.choices.filter((c) => !taken.includes(c?.value));
                item.system.rules = rules;
                if (item._source?.system) item._source.system.rules = foundryClone(rules);
            }
        }
    }
    const spec = configOf(item, "choiceExcludesHeld");
    if (!spec?.tag || !item.actor) return;
    const creating = !item.id || !item.actor.items?.has?.(item.id);
    if (!creating) return;
    const held = item.actor.items.filter((i) => (i.system?.traits?.otherTags ?? []).includes(spec.tag)).map((i) => i.slug).filter(Boolean);
    const rules = foundryClone(item.system.rules ?? []);
    const choice = rules.find((r) => r.key === "ChoiceSet" && (!spec.flag || r.flag === spec.flag));
    if (!choice?.choices || Array.isArray(choice.choices)) return;
    choice.choices.filter = heldExclusion(choice.choices.filter, held);
    item.system.rules = rules;
    if (item._source?.system) item._source.system.rules = foundryClone(rules);
}

export const RulesPatch = {
    install() {
        wrap(
            "CONFIG.PF2E.Item.documentClasses.feat.prototype.prepareRuleElements",
            function (wrapped, ...args) {
                const baked = this._source?.flags?.[LIB_ID]?.rulesPatched;
                const patch = this.actor && !baked ? patchFor(this) : null;
                if (patch) {
                    const { rules, unmatched } = applyRulesPatch(this.system.rules, patch);
                    if (unmatched.length) warnOnce(this, `operation(s) ${unmatched.join(", ")} found no shipped rule — has pf2e changed it?`);
                    if (patch.pf2e && game.system?.version && patch.pf2e !== game.system.version) {
                        warnOnce(this, `written against pf2e ${patch.pf2e}, running on ${game.system.version}`);
                    }
                    this.system.rules = rules;
                    const creating = !this.id || !this.actor.items?.has?.(this.id);
                    if (creating && patch.rules?.length && bakesAtCreation(rules) && this._source?.system) {
                        this._source.system.rules = foundryClone(rules);
                        this._source.flags ??= {};
                        this._source.flags[LIB_ID] = { ...(this._source.flags[LIB_ID] ?? {}), rulesPatched: patch.pf2e ?? true };
                    }
                }
                excludeHeld(this);
                return wrapped(...args);
            },
            { feature: "rules patches", type: "WRAPPER", strategy: "prototype" },
        );
    },
};
