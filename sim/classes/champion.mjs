/**
 * Champion (Player Core 2): a longsword-and-shield champion of redemption, the Reference party's defender.
 * Shield Block with a sturdy shield; Glimpse of Redemption reduces an ally's damage by 2 + level and enfeebles the
 * attacker; Lay on Hands is the devotion spell.
 */
import { weaponStrike } from "../chassis.mjs";
import { addCondition } from "../rules/conditions.mjs";
import { chassisFor, highestRank, saveAdjustmentsAt, shieldHardness } from "./paizo.mjs";

export const meta = { id: "champion", catalogue: { class: "champion" }, name: "Champion", subclasses: ["redemption"], defaultSubclass: "redemption" };

/** Glimpse of Redemption, as a plugin on the moment before damage lands. */
function glimpse(level) {
    return {
        id: "glimpse-of-redemption",
        on: {
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                if (!actor || actor.side === owner.side || target.side !== owner.side || target === owner) return;
                if (owner.reactionUsed || owner.hp <= 0 || owner.dead || Math.abs(owner.position - target.position) > 15) return;
                owner.reactionUsed = true;
                const prevented = Math.min(hit.amount, 2 + level);
                hit.amount -= prevented;
                fight.telemetry.add(owner.seat, "mitigated", prevented);
                addCondition(actor, { slug: "enfeebled", value: 2, source: owner.id, expiry: { of: actor.id, phase: "end", turns: 1 } });
            },
        },
    };
}

export function build(level, { seat = "champion" } = {}) {
    const c = chassisFor("champion", {
        level, key: "str",
        attributes: { str: "key", dex: "low", con: "mid", wis: "low", int: "dump", cha: "mid" },
        armor: { category: "heavy", item: 6, dexCap: 0 },
        weapon: { category: "martial" },
        spellAttribute: "cha",
    });
    const rank = highestRank(level);
    return {
        id: seat, name: "Champion", side: "party", level,
        hp: c.hp, ac: c.ac, speed: 25, perception: c.perception, saves: c.saves, classDC: c.classDC, spellDC: c.spellDC,
        shield: { ac: 2, hardness: shieldHardness(level) },
        reactions: ["shield-block"],
        saveAdjustments: saveAdjustmentsAt("champion", level),
        resources: { focus: 1 },
        actions: [
            weaponStrike(c, { id: "longsword", die: "d8", type: "slashing" }),
            { id: "lay-on-hands", kind: "heal", cost: 1, formula: String(6 * rank), range: "touch", resource: { focus: 1 } },
        ],
        plugins: [glimpse(level)],
    };
}
