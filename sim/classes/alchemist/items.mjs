/**
 * The alchemical items the Alchemist's spec uses (`../alchemist.mjs`), read from pf2e's `equipment/*.json`: the best
 * version at or below a level. Common items only — the ones an alchemist may always learn. An item that allows a save
 * uses the class DC from 5th level (Powerful Alchemy), its own printed DC before.
 */
import { at } from "../../chassis.mjs";

/** equipment/versatile-vial.json: item level 1 / 4 / 12 / 18 → tier 1–4. */
export const vialTier = (level) => at({ 1: 1, 4: 2, 12: 3, 18: 4 }, level);
/** Lesser / moderate / greater / major bombs and mutagens at item level 1 / 3 / 11 / 17. */
export const bombTier = (level) => at({ 1: 1, 3: 2, 11: 3, 17: 4 }, level);

const untilNextTurn = { turns: 1, phase: "start" };

/**
 * Bombs, `t` the tier (item bonus t − 1, splash t). `persistent` is the same type. `onHit` / `onCrit` land on a hit;
 * `save` is a Fortitude save the hit creature makes; `needsVoid` harms only undead and creatures with void healing.
 */
export const BOMBS = [
    { slug: "alchemists-fire", name: "Alchemist's fire", type: "fire", dice: (t) => `${t}d8`, persistent: (t) => String(t) },
    { slug: "bottled-lightning", name: "Bottled lightning", type: "electricity", dice: (t) => `${t}d6`, onHit: [{ type: "condition", slug: "off-guard", duration: untilNextTurn }] },
    { slug: "frost-vial", name: "Frost vial", type: "cold", dice: (t) => `${t}d6` },
    { slug: "acid-flask", name: "Acid flask", type: "acid", dice: () => "1", persistent: (t) => `${t}d6` },
    { slug: "blight-bomb", name: "Blight bomb", type: "poison", dice: (t) => `${t}d4`, persistent: (t) => `${t}d4` },
    { slug: "dread-ampoule", name: "Dread ampoule", type: "mental", dice: (t) => `${t}d6`, onHit: [{ type: "condition", slug: "frightened", value: 1 }], onCrit: [{ type: "condition", slug: "frightened", value: 2 }] },
    { slug: "ghost-charge", name: "Ghost charge", type: "vitality", needsVoid: true, dice: (t) => `${t}d8`, onHit: [{ type: "condition", slug: "enfeebled", value: 1, duration: untilNextTurn }] },
    {
        // Sickened and what rides on it are read at two rounds: the creature spends an action retching it off.
        slug: "skunk-bomb", name: "Skunk bomb", type: "poison", dice: (t) => `${t}d4`,
        save: {
            dcs: [15, 17, 28, 37], traits: ["poison", "olfactory"],
            effects: {
                success: [{ type: "condition", slug: "sickened", value: 1, duration: { turns: 2, phase: "start" } }],
                failure: [{ type: "condition", slug: "sickened", value: 1, duration: { turns: 2, phase: "start" } }, { type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "start" } }],
                criticalFailure: [{ type: "condition", slug: "blinded", duration: untilNextTurn }, { type: "condition", slug: "sickened", value: 2, duration: { turns: 2, phase: "start" } }, { type: "condition", slug: "slowed", value: 1, duration: { turns: 2, phase: "start" } }],
            },
        },
    },
];

/** equipment/elixir-of-life-*.json: [item level, healing, dice]. */
const ELIXIRS = [[1, "1d6", 1], [5, "3d6+6", 3], [9, "5d6+12", 5], [13, "7d6+18", 7], [15, "8d6+21", 8], [19, "10d6+27", 10]];
export const elixirAt = (level) => ELIXIRS.filter(([l]) => level >= l).at(-1);

/** equipment/numbing-tonic-*.json: temporary Hit Points at once and at each turn's start, for a minute. */
export const numbingTonic = (level) => at({ 1: 2, 5: 5, 9: 10, 13: 15, 16: 20, 19: 25 }, level);
/** equipment/soothing-tonic-*.json: fast healing for a minute (a healing elixir). */
export const soothingTonic = (level) => at({ 2: 1, 5: 3, 10: 5, 17: 10 }, level);

/** equipment/bestial-mutagen-*.json by tier: item bonus, claw dice, jaws dice. */
export const BESTIAL = { 1: [1, "1d4", "1d6"], 2: [2, "2d6", "2d8"], 3: [3, "3d8", "3d10"], 4: [4, "4d8", "4d10"] };
/** equipment/juggernaut-mutagen-*.json by tier: item bonus to Fortitude, temporary Hit Points. */
export const JUGGERNAUT = { 1: [1, 5], 2: [2, 10], 3: [3, 30], 4: [4, 45] };
/** equipment/quicksilver-mutagen-*.json by tier: item bonus to Dexterity attacks and Reflex. */
export const QUICKSILVER = { 1: 1, 2: 2, 3: 3, 4: 4 };
/** equipment/energy-mutagen-*.json by tier: resistance to the attuned energy, extra damage on a melee weapon's hit. */
export const ENERGY = { 1: [5, "1"], 2: [10, "1d4"], 3: [15, "1d6"], 4: [20, "2d6"] };

const p = (formula) => ({ formula, type: "poison" });
const c = (slug, value = 1) => ({ slug, value });
const stage = (damage, ...conditions) => ({ damage: damage.map((d) => (typeof d === "string" ? p(d) : d)), conditions });

/**
 * Injury poisons: [item level, slug, name, DC, maximum rounds, stages, { virulent }]. Left out: those whose stages are
 * not played (Clown Monarch's falls, Warpwobble's terrain, False Hope's delays), incapacitation ones (curare) and
 * Unending Itch. Blisterwort's weakness and the Speed penalties of Leadenleg are not read.
 */
const POISONS = [
    [1, "giant-centipede-venom", "Giant centipede venom", 17, 6, [stage(["1d4"]), stage(["1d4"], c("fatigued")), stage(["1d4"], c("clumsy"), c("fatigued"))]],
    [1, "spear-frog-poison", "Spear frog poison", 15, 6, [stage(["1d4"]), stage(["1d6"], c("enfeebled"))]],
    [2, "black-adder-venom", "Black adder venom", 18, 3, [stage(["1d4"]), stage(["1d6"]), stage(["1d8"])]],
    [3, "cytillesh-oil", "Cytillesh oil", 19, 4, [stage(["1d8"]), stage(["1d10"]), stage(["2d8"])]],
    [3, "graveroot", "Graveroot", 19, 4, [stage(["1d8"]), stage(["1d10"], c("stupefied")), stage(["2d6"], c("stupefied", 2))]],
    [4, "brightshade", "Brightshade", 21, 6, [stage(["1d6"]), stage(["2d6"])]],
    [4, "fearflower-nectar", "Fearflower nectar", 21, 6, [stage(["1d6"], c("frightened")), stage(["1d6"], c("frightened", 2)), stage(["1d6"], c("frightened", 3))]],
    [4, "essence-of-mandragora", "Essence of mandragora", 21, 6, [stage(["1d6"], c("stupefied")), stage(["1d6"], c("confused"), c("stupefied")), stage(["2d6"], c("confused"), c("stupefied"))]],
    [4, "leadenleg", "Leadenleg", 20, 6, [stage(["1d10"]), stage(["2d6"]), stage(["2d6"])]],
    [5, "spider-venom", "Spider venom", 22, 6, [stage(["1d10"], c("sickened")), stage(["1d12"], c("clumsy"), c("sickened", 2)), stage(["2d6"], c("clumsy", 2), c("sickened", 3))]],
    [6, "giant-scorpion-venom", "Giant scorpion venom", 22, 6, [stage(["2d6"], c("enfeebled")), stage(["2d8"], c("enfeebled")), stage(["2d10"], c("enfeebled", 2))]],
    [7, "smother-shroud", "Smother shroud", 22, 10, [stage(["2d4"], c("dazzled")), stage(["3d4"], c("dazzled")), stage(["4d4"], c("blinded"), c("deafened"))]],
    [8, "wyvern-poison", "Wyvern poison", 26, 6, [stage(["3d6"]), stage(["3d8"]), stage(["3d10"])]],
    [8, "scarlet-mist", "Scarlet mist", 25, 6, [1, 2, 3].map((n) => stage(["3d6", { formula: `${n}d4`, type: "bleed", persistent: true }]))],
    [10, "nethershade", "Nethershade", 29, 6, [stage(["2d6", { formula: "2d6", type: "void" }]), stage(["2d6", { formula: "3d6", type: "void" }], c("enfeebled")), stage(["3d6", { formula: "3d6", type: "void" }], c("enfeebled", 2))]],
    [11, "blisterwort", "Blisterwort", 30, 6, [stage(["4d6"]), stage(["5d6"]), stage(["7d6"])]],
    [11, "dancing-lamentation", "Dancing lamentation", 30, 6, [stage(["4d6"]), stage(["6d6"], c("clumsy")), stage(["8d6"], c("clumsy", 2))]],
    [12, "cave-worm-venom", "Cave worm venom", 32, 6, [stage(["5d6"], c("enfeebled", 2)), stage(["6d6"], c("enfeebled", 2)), stage(["8d6"], c("enfeebled", 2))]],
    [12, "clubhead-poison", "Clubhead poison", 32, 6, [stage(["3d8"], c("off-guard")), stage(["4d8"], c("off-guard"), c("stunned")), stage(["5d8"], c("off-guard"), c("stunned"))]],
    [13, "pummel-growth-toxin", "Pummel-growth toxin", 32, 6, [stage(["4d6"], c("clumsy")), stage(["4d6", { formula: "2d6", type: "bludgeoning" }], c("clumsy"), c("slowed")), stage(["4d6", { formula: "4d6", type: "bludgeoning" }], c("clumsy", 2), c("slowed", 2))]],
    [15, "eldritch-flare", "Eldritch flare", 35, 6, ["8d6", "10d6", "12d6"].map((f) => stage([{ formula: f, type: "untyped" }]))],
    [16, "cerulean-scourge", "Cerulean scourge", 37, 6, [stage(["10d6"]), stage(["12d6"]), stage(["14d6"])]],
    [18, "choleric-contagion", "Choleric contagion", 40, 6, [stage(["6d10"]), stage(["8d10"]), stage(["10d10"])]],
    [19, "pale-fade", "Pale fade", 42, 6, [stage(["10d6"], c("drained")), stage(["12d6"], c("drained")), stage(["15d6"], c("drained"))]],
];

/**
 * The injury poisons worth carrying at a level, as afflictions (engine/affliction.mjs): the best six levels' worth.
 * `extraRounds` lengthens them (Tenacious Toxins), `typeFor` and `ignoresImmunity` are a toxicologist's.
 */
export function poisonsAt(level, { extraRounds = 0, ...rest } = {}) {
    return POISONS.filter(([l]) => l <= level && l > level - 6).map(([l, slug, name, dc, rounds, stages]) => ({
        slug, name, feature: slug, level: l, save: "fortitude", dc: level >= 5 ? "class" : dc,
        maxRounds: Math.min(2 * rounds, rounds + extraRounds), traits: ["poison"], stages, ...rest,
    }));
}

/** Double Poison (14th): two poisons on one weapon, each two levels under the alchemist's, as one. */
export function merge(a, b) {
    const n = Math.min(a.stages.length, b.stages.length);
    return {
        ...a, slug: `${a.slug}+${b.slug}`, name: `${a.name} and ${b.name}`, feature: "double-poison", level: Math.min(a.level, b.level),
        maxRounds: Math.min(a.maxRounds, b.maxRounds),
        stages: Array.from({ length: n }, (_, i) => ({ damage: [...(a.stages[i].damage ?? []), ...(b.stages[i].damage ?? [])], conditions: [...(a.stages[i].conditions ?? []), ...(b.stages[i].conditions ?? [])] })),
    };
}
