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

const ROOT = path.resolve(url.fileURLToPath(new URL(".", import.meta.url)), "..");
const PF2E = path.resolve(process.argv[2] ?? process.env.PF2E_PATH ?? path.join(ROOT, "..", "pf2e-14-dev"));
const PACKS = path.join(PF2E, "packs", "pf2e");
const OUT = path.join(ROOT, "sim", "data", "paizo-classes.json");
const SPELLS_OUT = path.join(ROOT, "sim", "data", "paizo-spells.json");

/** The spells Paizo specs use. Add a slug here and re-run to make another available to a spec. */
const SPELLS = [
    "heal", "bless", "divine-lance", "void-warp", "electric-arc", "ignition", "force-barrage", "fireball",
    "breathe-fire", "slow", "fear", "courageous-anthem", "needle-darts", "caustic-blast", "frostbite",
    "thunderstrike", "chain-lightning", "lightning-bolt", "haste",
];

const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const jsonFiles = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith(".json") && !f.startsWith("_"));

const features = new Map();
for (const f of jsonFiles(path.join(PACKS, "class-features"))) {
    const j = read(path.join(PACKS, "class-features", f));
    features.set(j._id, j);
    features.set(j.name, j);
}

/**
 * Does a predicate allow this class? Only class:… terms can be decided here; every other term is unknown, and an
 * unknown never rules a rule out (`{ not: "class:barbarian" }` allows a fighter; `["class:champion"]` does not).
 */
function predicateAllows(predicate, slug) {
    const judge = (st) => {
        if (typeof st === "string") return st.startsWith("class:") ? st === `class:${slug}` : null;
        if (st?.not !== undefined) {
            const v = judge(st.not);
            return v === null ? null : !v;
        }
        if (Array.isArray(st?.or)) {
            const vs = st.or.map(judge);
            return vs.includes(true) ? true : vs.includes(null) ? null : false;
        }
        if (Array.isArray(st?.and)) return all(st.and);
        return null;
    };
    const all = (list) => {
        const vs = list.map(judge);
        return vs.includes(false) ? false : vs.includes(null) ? null : true;
    };
    return all(Array.isArray(predicate) ? predicate : predicate ? [predicate] : []) !== false;
}

const SAVES = new Set(["fortitude", "reflex", "will"]);
const ARMOR = new Set(["unarmored", "light", "medium", "heavy"]);
const WEAPONS = new Set(["simple", "martial", "advanced", "unarmed"]);

function extractClass(slug, cls) {
    const s = cls.system;
    const ranks = {};
    const set = (key, level, rank) => {
        ranks[key] ??= {};
        ranks[key][level] = Math.max(ranks[key][level] ?? 0, rank);
    };
    for (const [k, v] of Object.entries(s.attacks)) if (WEAPONS.has(k)) set(k, 1, v);
    for (const [k, v] of Object.entries(s.defenses)) if (ARMOR.has(k)) set(k, 1, v);
    for (const [k, v] of Object.entries(s.savingThrows)) set(k, 1, v);
    set("perception", 1, s.perception);
    set("classDC", 1, 1);
    if (s.spellcasting) set("spellcasting", 1, s.spellcasting);

    const adjustments = [];
    const list = [];
    for (const item of Object.values(s.items).sort((a, b) => a.level - b.level)) {
        const feature = features.get(item.uuid.split(".").pop()) ?? features.get(item.name);
        if (!feature) {
            list.push({ level: item.level, name: item.name, missing: true });
            continue;
        }
        const level = item.level;
        for (const [k, v] of Object.entries(feature.system.subfeatures?.proficiencies ?? {})) {
            const key = k === slug ? "classDC" : k;
            set(key, level, v.rank);
        }
        const keys = [];
        for (const r of feature.system.rules ?? []) {
            keys.push(r.key);
            if (!predicateAllows(r.predicate, slug)) continue;
            if (r.key === "ActiveEffectLike" && /\.rank$/.test(r.path ?? "") && Number.isFinite(Number(r.value))) {
                const m = r.path.match(/(?:attacks|defenses)\.(\w+)\.rank$|saves\.(\w+)\.rank$|(spellcasting|perception)\.rank$/);
                const key = m?.[1] ?? m?.[2] ?? m?.[3];
                if (key && !key.includes("{")) set(key, level, Number(r.value));
                else if (key === undefined && r.path.includes("pathToPerfection")) set("pathToPerfection", level, Number(r.value));
            }
            if (r.key === "MartialProficiency" && Number.isFinite(Number(r.value))) set("chosenWeapon", level, Number(r.value));
            if (r.key === "AdjustDegreeOfSuccess" && (SAVES.has(r.selector) || String(r.selector).includes("pathToPerfection"))) {
                adjustments.push({ level, save: SAVES.has(r.selector) ? r.selector : "chosen", adjustment: r.adjustment, feature: feature.name });
            }
        }
        list.push({ level, name: feature.name, slug: feature.system.slug ?? null, rules: [...new Set(keys)] });
    }
    return {
        hp: s.hp,
        keyAttributes: s.keyAbility.value,
        ranks,
        saveAdjustments: adjustments,
        features: list,
    };
}

const classes = {};
for (const f of jsonFiles(path.join(PACKS, "classes"))) {
    const cls = read(path.join(PACKS, "classes", f));
    const slug = cls.system.slug ?? path.basename(f, ".json");
    classes[slug] = extractClass(slug, cls);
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
const spells = {};
const missing = [];
for (const slug of SPELLS) {
    const file = allSpells.get(slug);
    if (!file) { missing.push(slug); continue; }
    const j = read(file);
    const sys = j.system;
    spells[slug] = {
        name: j.name,
        system: {
            slug, level: sys.level, traits: { value: sys.traits.value, traditions: sys.traits.traditions },
            damage: sys.damage, heightening: sys.heightening ?? null, range: sys.range, area: sys.area, defense: sys.defense,
            time: sys.time, duration: sys.duration, target: sys.target, rules: sys.rules ?? [],
        },
    };
}
fs.writeFileSync(SPELLS_OUT, `${JSON.stringify({ source: "pf2e system packs", pf2eVersion, spells }, null, 1)}\n`);
console.log(`Wrote ${Object.keys(spells).length} spells to ${path.relative(ROOT, SPELLS_OUT)}${missing.length ? `; not found: ${missing.join(", ")}` : ""}.`);
fs.writeFileSync(OUT, `${JSON.stringify({ source: "pf2e system packs", pf2eVersion, classes }, null, 1)}\n`);
console.log(`Wrote ${Object.keys(classes).length} classes from pf2e ${pf2eVersion} to ${path.relative(ROOT, OUT)}.`);
