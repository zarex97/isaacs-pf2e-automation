/**
 * The weapon innovation: the weapon it starts from and what each modification writes on it
 * (`class-features/*.json`, the weapon-innovation modifications). Only traits and dice: what a trait does is the engine's
 * or `weapon-traits.mjs`'s.
 */
const STEP = { d4: "d6", d6: "d8", d8: "d10", d10: "d12", d12: "d12" };
const VERSATILE = { b: "bludgeoning", p: "piercing", s: "slashing" };
const PHYSICAL = Object.values(VERSATILE);

/** equipment/*.json, every one common and level 0. */
export const WEAPONS = {
    maul: { id: "maul", die: "d12", type: "bludgeoning", traits: ["shove"], group: "hammer" },
    longsword: { id: "longsword", die: "d8", type: "slashing", traits: ["versatile-p"], group: "sword", oneHanded: true },
    longspear: { id: "longspear", die: "d8", type: "piercing", traits: ["reach"], reach: 10, group: "spear", simple: true },
    broadspear: { id: "broadspear", die: "d10", type: "piercing", traits: ["reach", "sweep", "versatile-s"], reach: 10, group: "spear" },
    guisarme: { id: "guisarme", die: "d10", type: "slashing", traits: ["reach", "trip"], reach: 10, group: "polearm" },
    longbow: { id: "longbow", die: "d8", type: "piercing", traits: ["deadly-d10", "volley-30", "ranged"], range: 100, group: "bow", ranged: true },
};

/** The weapon Slot's bases, and the one a modification asks for ("simple weapon only", "one-handed melee weapon only", an advanced one). */
export const BASES = ["maul", "longsword", "longbow"];
const ASKS = { "complex-simplicity": "longspear", "dynamic-weighting": "longsword", "advanced-design": "broadspear", "integrated-gauntlet": "longsword" };
const RANGED_ONLY = new Set(["blunt-shot", "advanced-rangefinder", "rope-shot", "omnirange-stabilizers"]);
const ANY = new Set(["modular-head", "segmented-frame", "manifold-alloy", "impossible-alloy", "deadly-strike", "attack-refiner", "momentum-enhancer", "enhanced-damage", "rune-capacity"]);

/** Which base carries the modifications picked: the first that asks for one, a bow for a ranged one, else the Slot's. */
export function baseFor(slot, mods) {
    const asked = mods.map((m) => ASKS[m]).find(Boolean);
    if (asked) return asked;
    if (mods.some((m) => RANGED_ONLY.has(m))) return "longbow";
    return BASES.includes(slot) ? slot : "maul";
}

/** Whether the weapon can take the modification ("ranged only", "melee only"). */
export function fits(base, mod) {
    if (ASKS[mod]) return ASKS[mod] === base;
    if (ANY.has(mod)) return true;
    return WEAPONS[base].ranged ? RANGED_ONLY.has(mod) : !RANGED_ONLY.has(mod);
}

const GIVES = {
    "razor-prongs": ["tearing", "trip", "versatile-s"],
    "entangling-form": ["disarm", "grapple", "trip"],
    "hampering-spikes": ["hampering", "trip", "versatile-p"],
    "hefty-composition": ["shove", "razing", "versatile-b"],
    "pacification-tools": ["disarm", "hampering", "nonlethal-choice"],
    "modular-head": ["modular"],
    "segmented-frame": ["modular"],
    "dynamic-weighting": ["versatile-b"],
    "complex-simplicity": ["versatile-s", "versatile-b"],
    "blunt-shot": ["concussive", "ranged-trip"],
    "aerodynamic-construction": ["sweep", "versatile-s"],
    "inconspicuous-appearance": ["backstabber", "versatile-p"],
    "integrated-gauntlet": ["free-hand"],
    "advanced-rangefinder": ["backstabber"],
    "rope-shot": ["climbing", "ranged-trip"],
    "attack-refiner": ["backswing", "forceful"],
    "momentum-enhancer": ["agile"],
    "extensible-weapon": ["reach"],
};

/** The weapon with its modifications: die, traits, reach and range, the physical types it can choose among, its metals. */
export function weaponWith(base, mods, level) {
    const w = WEAPONS[base];
    const has = (m) => mods.includes(m);
    const traits = new Set([...w.traits, ...mods.flatMap((m) => GIVES[m] ?? [])]);
    let die = w.die;
    if (has("complex-simplicity") || has("dynamic-weighting") || has("enhanced-damage")) die = STEP[die];
    // Enhanced Damage after Dynamic Weighting steps the two-hand die too; never twice with Complex Simplicity.
    if (has("dynamic-weighting") && has("enhanced-damage")) die = STEP[die];
    if (has("deadly-strike")) {
        const had = [...traits].find((t) => t.startsWith("deadly-d"));
        if (had) traits.delete(had);
        traits.add(had ? `deadly-d${Math.min(12, Number(had.slice(8)) + 4)}` : "deadly-d8");
    }
    if (has("omnirange-stabilizers")) traits.delete("volley-30");
    const alt = traits.has("modular") ? PHYSICAL : [...traits].filter((t) => t.startsWith("versatile-")).map((t) => VERSATILE[t.slice(10)]);
    if (traits.has("concussive")) alt.push("bludgeoning");
    return {
        ...w, die,
        traits: [...traits].filter((t) => t !== "nonlethal-choice"),
        ...(w.ranged ? { range: w.range + (has("advanced-rangefinder") ? 20 : 0) } : { reach: has("extensible-weapon") ? (w.reach ?? 5) + (w.reach ? 10 : 5) : w.reach ?? 5 }),
        alt: [...new Set(alt)].filter((t) => t !== w.type),
        // Manifold Alloy: cold iron and silver; Impossible Alloy: the seven skymetals.
        damageTags: [...(has("manifold-alloy") ? ["cold-iron", "silver"] : []), ...(has("impossible-alloy") ? ["abysium", "adamantine", "djezet", "inubrix", "noqual", "orichalcum", "siccatite"] : [])],
        backstab: traits.has("backstabber") ? (level >= 16 ? 2 : 1) : 0,
    };
}
