/**
 * The Simulator's Paizo snapshot: every class's chassis read out of the pf2e system's packs, committed as
 * `sim/data/paizo-classes.json` so CI and cloud sessions need no pf2e source, and a pf2e upgrade is a reviewed diff.
 *
 *   node build/sim-extract-paizo.mjs [path-to-pf2e-checkout]      (default ../pf2e-14-dev, or PF2E_PATH)
 *
 * Per class: Hit Points, key attributes, the starting proficiency ranks, and every rank increase its class features
 * grant, by level — from three places pf2e keeps them:
 *   - a feature's `system.subfeatures.proficiencies` ({ fortitude: { rank: 3 } }),
 *   - an `ActiveEffectLike` upgrading a `…rank` path, when its predicate names this class or none,
 *   - a `MartialProficiency` (a fighter's chosen weapon group), read as the rank of the class's chosen weapon.
 * Save and degree adjustments (`AdjustDegreeOfSuccess` on a save: Juggernaut, Evasion) are kept by level too.
 * Everything else a feature does is listed by name with its rule keys, so a spec can see what is left to model.
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { extractClass } from "../sim/extract.mjs";

const ROOT = path.resolve(url.fileURLToPath(new URL(".", import.meta.url)), "..");
const PF2E = path.resolve(process.argv[2] ?? process.env.PF2E_PATH ?? path.join(ROOT, "..", "pf2e-14-dev"));
const PACKS = path.join(PF2E, "packs", "pf2e");
const OUT = path.join(ROOT, "sim", "data", "paizo-classes.json");
const SPELLS_OUT = path.join(ROOT, "sim", "data", "paizo-spells.json");

/** Every spell in the packs is kept (its mechanical fields only), so a spec can use any of them. */

const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const jsonFiles = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith(".json") && !f.startsWith("_"));

const features = new Map();
for (const f of jsonFiles(path.join(PACKS, "class-features"))) {
    const j = read(path.join(PACKS, "class-features", f));
    features.set(j._id, j);
    features.set(j.name, j);
}

const classes = {};
for (const f of jsonFiles(path.join(PACKS, "classes"))) {
    const cls = read(path.join(PACKS, "classes", f));
    const slug = cls.system.slug ?? path.basename(f, ".json");
    classes[slug] = extractClass(slug, cls, (item) => features.get(item.uuid.split(".").pop()) ?? features.get(item.name) ?? null);
}

/**
 * pf2e's own class features, by name, with only what a chassis reads: the proficiency subfeatures, rank upgrades and
 * save adjustments. A homebrew class granting one (Juggernaut, Evasion, Weapon Specialization) is read through these.
 */
const coreFeatures = {};
for (const f of new Set(features.values())) {
    const rules = (f.system.rules ?? []).filter((r) => (r.key === "ActiveEffectLike" && /\.rank$/.test(r.path ?? "")) || r.key === "AdjustDegreeOfSuccess" || r.key === "MartialProficiency");
    const proficiencies = f.system.subfeatures?.proficiencies ?? {};
    if (!rules.length && !Object.keys(proficiencies).length) continue;
    coreFeatures[f.name] = { name: f.name, system: { slug: f.system.slug ?? null, subfeatures: { proficiencies }, rules } };
}

const pf2eVersion = read(path.join(PF2E, "system.pf2e.json")).version ?? null;

/** Every spell file under packs/pf2e/spells, by slug. */
function spellFiles(dir, out = new Map()) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) spellFiles(full, out);
        else if (entry.name.endsWith(".json") && !entry.name.startsWith("_")) out.set(path.basename(entry.name, ".json"), full);
    }
    return out;
}
const allSpells = spellFiles(path.join(PACKS, "spells"));
/**
 * Whom an area spell catches, from its text (the grid's friendly fire, #154): "enemies" when it says so ("each enemy",
 * "creatures of your choice"), "allies" for a spell that only helps ("you and your allies", "willing"), else "all" —
 * pf2e's default, every creature in the area.
 */
function affectsOf(html, sys) {
    const text = html.replace(/<[^>]+>/g, " ");
    if (/\b(each|every|all) enem(y|ies)\b|\benemies (in|within|inside)\b|creatures? of your choice|\benemy creatures\b/i.test(text)) return "enemies";
    const harmful = Object.keys(sys.damage ?? {}).length || sys.defense?.save;
    if (!harmful && /\b(you and your allies|your allies|allies in|each ally|willing creatures?)\b/i.test(text)) return "allies";
    return "all";
}

const spells = {};
const missing = [];
for (const [slug, file] of [...allSpells].sort((x, y) => x[0].localeCompare(y[0]))) {
    const j = read(file);
    if (j.type !== "spell") continue;
    const sys = j.system;
    spells[slug] = {
        name: j.name,
        system: {
            slug, level: sys.level, traits: { value: sys.traits.value, traditions: sys.traits.traditions },
            damage: sys.damage, heightening: sys.heightening ?? null, range: sys.range, area: sys.area, defense: sys.defense,
            time: sys.time, duration: sys.duration, target: sys.target, rules: sys.rules ?? [],
            ...(sys.area ? { affects: affectsOf(sys.description?.value ?? "", sys) } : {}),
        },
    };
}
/**
 * Every class feat and class feature, and the effects they apply, for the Catalogue (ADR 0012): what a class can
 * take, with the fields the feat compiler reads and the text a spec's `stated` numbers are checked against.
 */
const FEATS_OUT = path.join(ROOT, "sim", "data", "paizo-feats.json");
const strip = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, " ").replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/\s+/g, " ").trim();
function walkJson(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkJson(full, out);
        else if (entry.name.endsWith(".json") && !entry.name.startsWith("_")) out.push(full);
    }
    return out;
}
const classSlugs = new Set(Object.keys(classes));
const slim = (j) => {
    const sy = j.system;
    return {
        name: j.name, type: j.type, slug: sy.slug ?? null, level: sy.level?.value ?? 0, category: sy.category ?? null,
        traits: sy.traits?.value ?? [], otherTags: sy.traits?.otherTags ?? [], rarity: sy.traits?.rarity ?? "common",
        actionType: sy.actionType?.value ?? "passive", actions: sy.actions?.value ?? null, frequency: sy.frequency ?? null,
        prerequisites: (sy.prerequisites?.value ?? []).map((p) => p.value), selfEffect: sy.selfEffect?.name ?? null,
        remaster: sy.publication?.remaster ?? false, rules: sy.rules ?? [], text: strip(sy.description?.value),
    };
};
const feats = {};
for (const file of walkJson(path.join(PACKS, "feats"))) {
    const j = read(file);
    const traits = j.system.traits?.value ?? [];
    if (j.system.category !== "class" || !traits.some((t) => classSlugs.has(t)) || traits.includes("archetype")) continue;
    feats[path.basename(file, ".json")] = slim(j);
}
const featureItems = {};
for (const file of walkJson(path.join(PACKS, "class-features"))) featureItems[path.basename(file, ".json")] = slim(read(file));
const effects = {};
const wantEffects = new Set(Object.values({ ...feats, ...featureItems }).map((x) => x.selfEffect).filter(Boolean));
for (const file of walkJson(path.join(PACKS, "feat-effects"))) {
    const j = read(file);
    if (wantEffects.has(j.name)) effects[j.name] = { name: j.name, rules: j.system.rules ?? [], duration: j.system.duration ?? null, text: strip(j.system.description?.value) };
}
fs.writeFileSync(FEATS_OUT, `${JSON.stringify({ source: "pf2e system packs", pf2eVersion, feats, features: featureItems, effects })}\n`);
console.log(`Wrote ${Object.keys(feats).length} class feats, ${Object.keys(featureItems).length} class features and ${Object.keys(effects).length} effects to ${path.relative(ROOT, FEATS_OUT)}.`);
fs.writeFileSync(SPELLS_OUT, `${JSON.stringify({ source: "pf2e system packs", pf2eVersion, spells })}\n`);
console.log(`Wrote ${Object.keys(spells).length} spells to ${path.relative(ROOT, SPELLS_OUT)}${missing.length ? `; not found: ${missing.join(", ")}` : ""}.`);
fs.writeFileSync(OUT, `${JSON.stringify({ source: "pf2e system packs", pf2eVersion, classes, coreFeatures }, null, 1)}\n`);
console.log(`Wrote ${Object.keys(classes).length} classes from pf2e ${pf2eVersion} to ${path.relative(ROOT, OUT)}.`);
