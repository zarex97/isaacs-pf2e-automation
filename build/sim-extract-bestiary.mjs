/**
 * The Simulator's bestiary snapshot (#153): every common creature (and, from 16th level, the uncommon and rare ones) of Monster Core, Monster Core 2 and the
 * three Bestiaries, read out of the pf2e system's packs into `sim/data/bestiary.json` — only what a fight reads, so
 * CI and cloud sessions need no pf2e source and a pf2e upgrade is a reviewed diff.
 *
 *   node build/sim-extract-bestiary.mjs [path-to-pf2e-checkout]      (default ../pf2e-14-dev, or PF2E_PATH)
 *
 * A creature found in Monster Core and a Bestiary keeps the Monster Core version (the remaster). Spells are kept by
 * slug and rank, looked up in `sim/data/paizo-spells.json` when a fight is built; abilities by name, slug, actions
 * and traits, so `sim/bestiary.mjs` can say which it plays and which it lists as unmodelled.
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const ROOT = path.resolve(url.fileURLToPath(new URL(".", import.meta.url)), "..");
const PF2E = path.resolve(process.argv[2] ?? process.env.PF2E_PATH ?? path.join(ROOT, "..", "pf2e-14-dev"));
const PACKS = path.join(PF2E, "packs", "pf2e");
const OUT = path.join(ROOT, "sim", "data", "bestiary.json");
/** In order of preference: a name met again later is the same creature, already kept. */
const SOURCES = ["pathfinder-monster-core", "pathfinder-monster-core-2", "pathfinder-bestiary", "pathfinder-bestiary-2", "pathfinder-bestiary-3"];

/** From this level on, fewer than ten common creatures a level (20th aside). */
const FEW_COMMON = 16;

const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);

function strikeOf(item) {
    const s = item.system;
    const traits = s.traits?.value ?? [];
    const rangeTrait = traits.find((t) => /^range(-increment)?-\d+$/.test(t));
    const reachTrait = traits.find((t) => /^reach-\d+$/.test(t));
    const damage = Object.values(s.damageRolls ?? {}).map((d) => ({ formula: String(d.damage ?? "").replace(/\s+/g, ""), type: d.damageType ?? "untyped", category: d.category ?? null }))
        .filter((d) => d.formula);
    return {
        name: item.name,
        attack: num(s.bonus?.value) ?? 0,
        damage,
        traits,
        // pf2e 8.3 keeps a ranged Strike's increment (or a flat maximum) in `system.range`; the trait is the older form (#290).
        range: num(s.range?.increment || null) || num(s.range?.max || null) || (rangeTrait ? Number(rangeTrait.split("-").pop()) : null),
        // A bare `reach` is a weapon's: 10 feet.
        reach: reachTrait ? Number(reachTrait.split("-").pop()) : traits.includes("reach") ? 10 : null,
        effects: s.attackEffects?.value ?? [],
    };
}

/** The shield it holds: what Raise a Shield gives it, and its Hardness. */
function shieldOf(c) {
    const s = c.items.find((i) => i.type === "shield");
    return s ? { shield: { ac: num(s.system.acBonus) ?? 2, hardness: num(s.system.hardness) ?? 0 } } : {};
}

function castingOf(creature) {
    const entries = creature.items.filter((i) => i.type === "spellcastingEntry");
    const spells = creature.items.filter((i) => i.type === "spell");
    return entries.map((e) => {
        const type = e.system.prepared?.value ?? "innate";
        const slots = {};
        const prepared = new Map();
        for (const [key, slot] of Object.entries(e.system.slots ?? {})) {
            const rank = Number(key.replace("slot", ""));
            if (slot?.max) slots[rank] = slot.max;
            for (const p of slot?.prepared ?? []) if (p?.id) prepared.set(p.id, (prepared.get(p.id) ?? 0) + 1);
        }
        const own = spells.filter((s) => s.system.location?.value === e._id).map((s) => {
            const traits = s.system.traits?.value ?? [];
            const cantrip = traits.includes("cantrip");
            return {
                slug: s.system.slug ?? s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
                name: s.name,
                rank: num(s.system.location?.heightenedLevel) ?? num(s.system.level?.value) ?? 1,
                cantrip,
                uses: num(s.system.location?.uses?.max),
                prepared: prepared.get(s._id) ?? null,
            };
        });
        return {
            name: e.name,
            tradition: e.system.tradition?.value ?? null,
            type,
            constant: /constant/i.test(e.name),
            dc: num(e.system.spelldc?.dc),
            attack: num(e.system.spelldc?.value),
            slots,
            spells: own,
        };
    }).filter((e) => e.spells.length);
}

/** An ability's text with its HTML dropped and its inline rolls kept (`@Damage[…]`, `@Check[…]`, `@Template[…]`). */
function textOf(html = "") {
    return html.replace(/<[^>]+>/g, " ").replace(/\[\[\/gmr [^\]]*\]\]\{([^}]*)\}/g, "$1").replace(/\s+/g, " ").trim().slice(0, 2400);
}

function iwrOf(a) {
    return {
        immunities: (a.immunities ?? []).map((i) => i.type),
        weaknesses: Object.fromEntries((a.weaknesses ?? []).map((w) => [w.type, w.value])),
        resistances: Object.fromEntries((a.resistances ?? []).map((r) => [r.type, r.value])),
        // What a resistance does not cover ("physical 5 (except magical)"): the damage's traits and materials that get past it.
        ...((a.resistances ?? []).some((r) => r.exceptions?.length)
            ? { exceptions: Object.fromEntries((a.resistances ?? []).filter((r) => r.exceptions?.length).map((r) => [r.type, r.exceptions])) }
            : {}),
    };
}

const creatures = [];
const seen = new Set();
const counts = {};
for (const source of SOURCES) {
    const dir = path.join(PACKS, source);
    counts[source] = 0;
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".json") && !f.startsWith("_")).sort()) {
        const c = read(path.join(dir, file));
        if (c.type !== "npc") continue;
        const t = c.system.traits ?? {};
        // Common creatures, and the uncommon and rare ones of the levels that have too few common ones to draw from.
        const level = c.system.details.level.value;
        if (t.rarity !== "common" && !(level >= FEW_COMMON && ["uncommon", "rare"].includes(t.rarity))) continue;
        const key = c.name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const a = c.system.attributes;
        creatures.push({
            id: `${source.replace("pathfinder-", "")}/${path.basename(file, ".json")}`,
            name: c.name,
            level,
            ...(t.rarity === "common" ? {} : { rarity: t.rarity }),
            size: t.size?.value ?? "med",
            traits: t.value ?? [],
            hp: a.hp?.max ?? 0,
            ac: a.ac?.value ?? 10,
            saves: { fortitude: c.system.saves.fortitude.value, reflex: c.system.saves.reflex.value, will: c.system.saves.will.value },
            perception: c.system.perception?.mod ?? 0,
            skills: Object.fromEntries(Object.entries(c.system.skills ?? {}).map(([k, v]) => [k, num(v?.base)]).filter(([, v]) => v != null)),
            mods: Object.fromEntries(Object.entries(c.system.abilities ?? {}).map(([k, v]) => [k, num(v?.mod) ?? 0])),
            speed: a.speed?.value ?? 0,
            otherSpeeds: Object.fromEntries((a.speed?.otherSpeeds ?? []).map((s) => [s.type, s.value])),
            iwr: iwrOf(a),
            ...shieldOf(c),
            strikes: c.items.filter((i) => i.type === "melee").map(strikeOf),
            casting: castingOf(c),
            abilities: c.items.filter((i) => i.type === "action").map((i) => ({
                name: i.name,
                slug: i.system.slug ?? null,
                actionType: i.system.actionType?.value ?? "passive",
                actions: num(i.system.actions?.value),
                traits: i.system.traits?.value ?? [],
                category: i.system.category ?? null,
                text: textOf(i.system.description?.value),
            })),
        });
        counts[source]++;
    }
}
const pf2eVersion = read(path.join(PF2E, "system.pf2e.json")).version ?? null;
fs.writeFileSync(OUT, `${JSON.stringify({ pf2e: pf2eVersion, sources: counts, creatures })}\n`);
console.error(`wrote ${path.relative(ROOT, OUT)}: ${creatures.length} creatures (${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ")}), ${(fs.statSync(OUT).size / 1e6).toFixed(1)} MB`);
