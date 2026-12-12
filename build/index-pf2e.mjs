/**
 * Index pf2e's own compendium, for checking the vanilla table offline.
 *
 * CI has no pf2e, and the system ships its packs as LevelDB only, so the table's slugs, effect uuids and
 * conditions cannot be checked against the real thing there. This reads the installed system's packs once
 * and writes what the checks need — small, stable, and committed — to `build/data/pf2e-index.json`, with the
 * pf2e version it came from. Re-run it when pf2e updates:
 *
 *     npm run index:pf2e                     # Foundry's default data folder
 *     FOUNDRY_DATA=D:/Foundry/Data npm run index:pf2e
 *
 * Foundry holds a lock on a pack while a world is open, so each pack is copied aside and read from there.
 */
import { ClassicLevel } from "classic-level";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import url from "node:url";
import { plainText, trackedSlugs } from "./lib/spell-text.mjs";

const ROOT = path.resolve(url.fileURLToPath(new URL(".", import.meta.url)), "..");
const DATA = process.env.FOUNDRY_DATA ?? path.join(process.env.LOCALAPPDATA ?? os.homedir(), "FoundryVTT", "Data");
const SYSTEM = path.join(DATA, "systems", "pf2e");
const OUT = path.join(ROOT, "build", "data", "pf2e-index.json");
const TEXT_OUT = path.join(ROOT, "build", "data", "pf2e-spell-text.json");
const CONDITION_TEXT_OUT = path.join(ROOT, "build", "data", "pf2e-condition-text.json");
const CLAUSES = path.join(ROOT, "Docs", "clauses");
const ITEM_TEXT_OUT = path.join(ROOT, "build", "data", "pf2e-item-text.json");

const system = JSON.parse(fs.readFileSync(path.join(SYSTEM, "system.json"), "utf8"));
const packOf = (name) => system.packs.find((p) => p.name === name) ?? (() => { throw new Error(`pf2e has no pack "${name}"`); })();

/** Every top-level Item in a pack, read from a copy so a running world's lock does not matter. */
async function itemsOf(name) {
    const pack = packOf(name);
    const copy = fs.mkdtempSync(path.join(os.tmpdir(), `pf2e-${name}-`));
    // File by file, leaving LOCK behind: a running Foundry holds it open, and the copy needs its own.
    for (const file of fs.readdirSync(path.join(SYSTEM, pack.path))) {
        if (file !== "LOCK") fs.copyFileSync(path.join(SYSTEM, pack.path, file), path.join(copy, file));
    }
    const db = new ClassicLevel(copy, { valueEncoding: "json" });
    const items = [];
    try {
        for await (const [key, value] of db.iterator({ gte: "!items!", lt: "!items!~" })) {
            if (key.split("!").length === 3) items.push(value);
        }
    } finally {
        await db.close();
        fs.rmSync(copy, { recursive: true, force: true });
    }
    return { pack, items };
}

const uuid = (pack, id) => `Compendium.pf2e.${pack.name}.Item.${id}`;
const slugOf = (doc) => doc.system?.slug ?? null;

const spells = {};
const descriptions = {};
{
    const { pack, items } = await itemsOf("spells-srd");
    for (const doc of items) {
        const slug = slugOf(doc);
        if (!slug) continue;
        const s = doc.system;
        descriptions[slug] = s.description?.value ?? "";
        const overlays = Object.fromEntries(
            Object.entries(s.overlays ?? {}).map(([id, o]) => [id, { name: o.name ?? null, type: o.overlayType, area: o.system?.area ?? null }]),
        );
        spells[slug] = {
            uuid: uuid(pack, doc._id),
            name: doc.name,
            rank: s.level?.value ?? null,
            traits: [...(s.traits?.value ?? [])].sort(),
            save: s.defense?.save ? { statistic: s.defense.save.statistic, basic: !!s.defense.save.basic } : null,
            area: s.area?.type ? { type: s.area.type, value: s.area.value } : null,
            range: s.range?.value || null,
            target: s.target?.value || null,
            duration: s.duration?.value || null,
            ...(Object.keys(overlays).length ? { overlays } : {}),
        };
    }
}

/** Slug → uuid for a pack of effects or conditions. */
async function slugMap(name) {
    const { pack, items } = await itemsOf(name);
    return Object.fromEntries(items.filter(slugOf).map((doc) => [slugOf(doc), uuid(pack, doc._id)]).sort(([a], [b]) => a.localeCompare(b)));
}

const index = {
    pf2e: system.version,
    spells: Object.fromEntries(Object.entries(spells).sort(([a], [b]) => a.localeCompare(b))),
    effects: await slugMap("spell-effects"),
    conditions: await slugMap("conditionitems"),
    // Effects a table entry for something other than a spell lands — *Effect: Overdrive* (since 1.8.0).
    otherEffects: { ...(await slugMap("feat-effects")), ...(await slugMap("equipment-effects")) },
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify(index, null, 1)}\n`);

// The words of every spell a clause tracker lists, for its clauses to be held to offline.
const tracked = new Set(fs.readdirSync(CLAUSES).filter((f) => f.endsWith(".md")).flatMap((f) => trackedSlugs(fs.readFileSync(path.join(CLAUSES, f), "utf8"))));
const text = { pf2e: system.version, spells: Object.fromEntries([...tracked].sort().filter((slug) => slug in descriptions).map((slug) => [slug, plainText(descriptions[slug])])) };
fs.writeFileSync(TEXT_OUT, `${JSON.stringify(text, null, 1)}\n`);
console.log(`${Object.keys(text.spells).length} tracked spells' text → ${path.relative(ROOT, TEXT_OUT)}`);
console.log(`pf2e ${index.pf2e}: ${Object.keys(index.spells).length} spells, ${Object.keys(index.effects).length} spell effects, ${Object.keys(index.conditions).length} conditions → ${path.relative(ROOT, OUT)}`);

// The words of every condition, for the condition tracker's clauses to be held to offline. A few keep their
// text in pf2e's language file, pulled in by `@Localize[…]` — Sickened's whole description.
{
    const lang = JSON.parse(fs.readFileSync(path.join(SYSTEM, "lang", "en.json"), "utf8"));
    const lookup = (key) => key.split(".").reduce((node, part) => node?.[part], lang);
    const localized = (html) => html.replace(/@Localize\[([\w.]+)\]/g, (whole, key) => (typeof lookup(key) === "string" ? lookup(key) : whole));
    const { items } = await itemsOf("conditionitems");
    const words = { pf2e: system.version, conditions: Object.fromEntries(items.filter(slugOf).map((doc) => [slugOf(doc), plainText(localized(doc.system?.description?.value ?? ""))]).sort(([a], [b]) => a.localeCompare(b))) };
    fs.writeFileSync(CONDITION_TEXT_OUT, `${JSON.stringify(words, null, 1)}\n`);
    console.log(`${Object.keys(words.conditions).length} conditions' text → ${path.relative(ROOT, CONDITION_TEXT_OUT)}`);

    // The words of the Inventor and everything it leans on — the class, its features, feats and actions, the
    // archetypes built on it, every gadget — and of every trait, for the Inventor trackers and the generic
    // trackers they cite (pf2e-weapon-traits, pf2e-action-traits).
    // …and of the Witch (1.9.0): its class, features, feats and actions, the two archetypes built on it (Witch, Seneschal
    // Witch), the familiar every witch has (the Familiar and Pet feats) and the whole familiar-abilities pack, and Refocus,
    // which ADR-0010 makes restore a point.
    // …and of the Witch (1.9.0): its class, features, feats and actions, the two archetypes built on it (Witch, Seneschal
    // Witch), the familiar every witch has (the Familiar and Pet feats) and the whole familiar-abilities pack, Refocus —
    // which ADR-0010 makes restore a point — every hex, and the spells a patron or lesson teaches the familiar that no
    // vanilla-spell tracker holds yet. `inScope` answers which class's trackers must list the item, or false.
    const INVENTOR_ROOTS = /inventor dedication|munitions master dedication|basic breakthrough/i;
    const WITCH_ROOTS = /witch dedication|basic witchcraft|basic witch spellcasting|expert witch spellcasting/i;
    const WITCH_SPELLS = ["summon-plant-or-fungus", "déjà-vu", "share-lore", "pest-form", "gentle-landing", "pummeling-rubble", "mystic-armor",
        "mad-monkeys", "chilling-darkness", "wall-of-wind", "mind-of-menace", "insect-form", "feet-to-fins", "ring-of-truth", "raise-dead",
        "field-of-life", "subconscious-suggestion"];
    const inScope = (doc, pack) => {
        const traits = doc.system?.traits?.value ?? [];
        const prerequisites = (doc.system?.prerequisites?.value ?? []).map((p) => p.value ?? "").join("; ");
        const slug = itemSlug(doc);
        switch (pack) {
            case "classes": return slug === "inventor" ? "inventor" : slug === "witch" ? "witch" : false;
            case "classfeatures": return traits.includes("inventor") ? "inventor" : traits.includes("witch") ? "witch" : false;
            case "feats-srd":
                if (traits.includes("inventor") || INVENTOR_ROOTS.test(prerequisites) || ["inventor-dedication", "munitions-master-dedication", "inventor"].includes(slug)) return "inventor";
                if (traits.includes("witch") || WITCH_ROOTS.test(prerequisites) || ["witch-dedication", "seneschal-witch-dedication", "familiar", "pet"].includes(slug)) return "witch";
                return false;
            case "actionspf2e":
                if (traits.includes("inventor") || slug === "engineers-efficiency") return "inventor";
                return traits.includes("witch") || ["patrons-presence", "patrons-claim", "refocus"].includes(slug) ? "witch" : false;
            case "equipment-srd": return traits.includes("gadget") ? "inventor" : false;
            case "familiar-abilities": return "witch";
            case "spells-srd": return traits.includes("hex") || WITCH_SPELLS.includes(slug) ? "witch" : false;
            default: return false;
        }
    };
    // A class item carries no slug of its own; its name, slugged, is what pf2e's roll options call it.
    const itemSlug = (doc) => slugOf(doc) ?? doc.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const itemText = { pf2e: system.version, items: {}, traits: {} };
    // Slugs repeat across packs — the Overdrive feature and the Overdrive action, the Inventor class and the
    // Inventor skill feat — so a slug already taken is keyed with its kind (`action:overdrive`), and a class
    // always is (`class:inventor`). Packs are read in a fixed order, so the keys are stable.
    const KIND = { classes: "class", classfeatures: "feature", "feats-srd": "feat", actionspf2e: "action", "equipment-srd": "equipment", "familiar-abilities": "ability", "spells-srd": "spell" };
    for (const name of Object.keys(KIND)) {
        const { items: docs } = await itemsOf(name);
        for (const doc of docs.filter((d) => itemSlug(d) && inScope(d, name)).sort((a, b) => itemSlug(a).localeCompare(itemSlug(b)))) {
            const slug = itemSlug(doc);
            const key = name === "classes" || slug in itemText.items ? `${KIND[name]}:${slug}` : slug;
            if (key in itemText.items) throw new Error(`two ${name} items share the slug "${slug}"`);
            itemText.items[key] = {
                name: doc.name,
                pack: name,
                type: doc.type,
                level: doc.system?.level?.value ?? null,
                traits: [...(doc.system?.traits?.value ?? [])].sort(),
                class: inScope(doc, name),
                // A legacy item (pre-remaster) is listed and marked —, not automated (1.9.0).
                remaster: doc.system?.publication?.remaster ?? null,
                text: plainText(localized(doc.system?.description?.value ?? "")),
            };
        }
    }
    itemText.items = Object.fromEntries(Object.entries(itemText.items).sort(([a], [b]) => a.localeCompare(b)));
    // A trait's description is `PF2E.TraitDescription<Name>`; it is keyed here by its slug, as items carry it.
    for (const [key, value] of Object.entries(lang.PF2E ?? {})) {
        const m = /^TraitDescription(.+)$/.exec(key);
        if (!m || typeof value !== "string") continue;
        const slug = m[1].replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/([A-Za-z])(\d)/g, "$1-$2").toLowerCase();
        itemText.traits[slug] = plainText(localized(value));
    }
    itemText.traits = Object.fromEntries(Object.entries(itemText.traits).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(ITEM_TEXT_OUT, `${JSON.stringify(itemText, null, 1)}\n`);
    // …and the slugs a non-spell table entry may name: an action, a feat, a feature, a gadget (since 1.8.0).
    // Plus pf2e items a table entry carries riders for that are no Inventor's own: `armor-expertise` is pf2e's armor
    // specialization, where the wood group's rider lives.
    const CITED = { "armor-expertise": "classfeatures", "animal-companion-ranger": "feats-srd", "cavalier-dedication": "feats-srd", "faithful-steed": "feats-srd", "spirit-companion": "feats-srd", "mammoth-lord-dedication": "feats-srd", "demon-hunting-companion": "feats-srd", "commanders-companion": "feats-srd", "animal-companion": "feats-srd", "drake-rider-dedication": "feats-srd", "animal-trainer-dedication": "feats-srd", "beastmaster-dedication": "feats-srd", "spell-effect-mystic-armor": "spell-effects", "fight-with-fear": "actionspf2e" };
    index.items = Object.fromEntries([...Object.entries(itemText.items).filter(([, item]) => item.pack !== "spells-srd").map(([key, item]) => [key.replace(/^[a-z]+:/, ""), item.pack]), ...Object.entries(CITED)].sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(OUT, `${JSON.stringify(index, null, 1)}\n`);
    console.log(`${Object.keys(itemText.items).length} items' and ${Object.keys(itemText.traits).length} traits' text → ${path.relative(ROOT, ITEM_TEXT_OUT)}`);
}
