import { sourceOf } from "../lib/config-of.mjs";
import { wrap } from "../lib/wrap.mjs";
import { Vanilla } from "./table.mjs";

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
        if (step.op === "replace") out = [...out.slice(0, at), foundryClone(step.rule), ...out.slice(at + 1)];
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

export const RulesPatch = {
    install() {
        wrap(
            "CONFIG.PF2E.Item.documentClasses.feat.prototype.prepareRuleElements",
            function (wrapped, ...args) {
                const patch = this.actor ? patchFor(this) : null;
                if (patch) {
                    const { rules, unmatched } = applyRulesPatch(this.system.rules, patch);
                    if (unmatched.length) warnOnce(this, `operation(s) ${unmatched.join(", ")} found no shipped rule — has pf2e changed it?`);
                    if (patch.pf2e && game.system?.version && patch.pf2e !== game.system.version) {
                        warnOnce(this, `written against pf2e ${patch.pf2e}, running on ${game.system.version}`);
                    }
                    this.system.rules = rules;
                }
                return wrapped(...args);
            },
            { feature: "rules patches", type: "WRAPPER", strategy: "prototype" },
        );
    },
};
