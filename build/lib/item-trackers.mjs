/**
 * Item trackers: clause trackers whose rows quote items, traits or Archives of Nethys pages, rather than one
 * spell or one condition each — the Inventor's five, the Witch's seven (1.9.0) and the generic trackers they cite.
 *
 * A tracker lists its **items** in a table headed `| ID | Item | Name | Source |`: the item's slugs (one or
 * more, in backticks — a gadget family lists every tier), and the texts its clauses quote, separated by ` · `:
 *
 *   - `pf2e` — the listed items' own descriptions (`build/data/pf2e-item-text.json`, `npm run index:pf2e`);
 *   - `pf2e:<slug>` — another item's description, quoted without listing it (the construct modifications live in
 *     the construct innovation's text, which the class tracker lists);
 *   - `trait:<slug>` — a trait's description, from the same file;
 *   - `aon:<key>` — an Archives of Nethys page (`build/data/aon-text.json`, `npm run snapshot:aon`).
 *
 * Its clause rows, `<ID><letters>`, quote a verbatim fragment of one of those texts. `checkTracker` says what is
 * wrong with one file; `coverage` what the Inventor's trackers between them leave out.
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { problems as patternProblems, readVocabulary, trackerRows } from "./patterns.mjs";

const ROOT = path.resolve(url.fileURLToPath(new URL(".", import.meta.url)), "..", "..");
export const CLAUSE_DIR = path.join(ROOT, "Docs", "clauses");

/** File → its ID prefix. */
export const ITEM_TRACKERS = {
    "inventor-class.md": "INV",
    "inventor-modifications.md": "INM",
    "inventor-feats.md": "INF",
    "inventor-archetypes.md": "INA",
    "inventor-gadgets.md": "GAD",
    "pf2e-weapon-traits.md": "WT",
    "pf2e-armor-specialization.md": "AS",
    "pf2e-action-traits.md": "AT",
    "witch-class.md": "WIT",
    "witch-patrons-lessons.md": "WPL",
    "witch-hexes.md": "WHX",
    "witch-spells.md": "WSP",
    "witch-feats.md": "WIF",
    "witch-archetypes.md": "WIA",
    "familiar-abilities.md": "FAM",
};

/** The trackers that between them must list every Inventor item pf2e ships. */
export const INVENTOR_TRACKERS = ["inventor-class.md", "inventor-modifications.md", "inventor-feats.md", "inventor-archetypes.md", "inventor-gadgets.md"];

/** The trackers that between them must list every Witch item the snapshot holds (1.9.0). */
export const WITCH_TRACKERS = ["witch-class.md", "witch-patrons-lessons.md", "witch-hexes.md", "witch-spells.md", "witch-feats.md", "witch-archetypes.md", "familiar-abilities.md"];

/** Each class's trackers, by the class the snapshot files an item under. */
export const CLASS_TRACKERS = { inventor: INVENTOR_TRACKERS, witch: WITCH_TRACKERS };

export const MARKS = ["☐", "✅", "⚠️", "❌", "🔧", "—"];

export function readTexts(root = ROOT) {
    const read = (file) => JSON.parse(fs.readFileSync(path.join(root, "build", "data", file), "utf8"));
    const pf2e = read("pf2e-item-text.json");
    return { items: pf2e.items, traits: pf2e.traits, aon: read("aon-text.json").pages };
}

const SEPARATOR = /\s*·\s*/;
const slugsOf = (cell) => [...String(cell ?? "").matchAll(/`([^`]+)`/g)].map((m) => m[1]);
const unquote = (cell) => String(cell ?? "").trim().replace(/^"|"$/g, "").replace(/\\\|/g, "|");

/** The text one Source entry names, or an error. */
function sourceText(source, slugs, texts) {
    if (source === "pf2e") {
        const missing = slugs.filter((s) => !texts.items[s]);
        if (missing.length) return { error: `pf2e has no item ${missing.join(", ")}` };
        return { text: slugs.map((s) => texts.items[s].text).join("\n") };
    }
    const m = /^(trait|aon|pf2e):([a-z0-9:-]+)$/.exec(source);
    if (!m) return { error: `"${source}" is not a source (pf2e, pf2e:<slug>, trait:<slug>, aon:<key>)` };
    const text = { trait: () => texts.traits[m[2]], aon: () => texts.aon[m[2]]?.text, pf2e: () => texts.items[m[2]]?.text }[m[1]]();
    return text ? { text } : { error: `there is no ${{ trait: "trait", aon: "Archives of Nethys page", pf2e: "pf2e item" }[m[1]]} "${m[2]}"` };
}

/**
 * One tracker's items, clauses and problems. `name` is the file's name in `Docs/clauses`, which fixes its prefix.
 */
export function checkTracker(name, markdown, texts) {
    const prefix = ITEM_TRACKERS[name];
    const problems = [];
    const rows = trackerRows(markdown, name);
    const items = rows.filter((r) => "Item" in r.cells);
    const clauses = rows.filter((r) => "Clause" in r.cells);
    const itemId = new RegExp(`^${prefix}-\\d{2,3}$`);
    const clauseId = new RegExp(`^(${prefix}-\\d{2,3})([a-z]{1,2})$`);

    const byId = new Map();
    for (const item of items) {
        if (!itemId.test(item.id)) problems.push(`${item.id}: an item ID is ${prefix}-<number>`);
        if (byId.has(item.id)) problems.push(`${item.id} is listed twice`);
        const slugs = slugsOf(item.cells.Item);
        const sources = String(item.cells.Source ?? "").split(SEPARATOR).filter(Boolean);
        if (sources.length === 0) problems.push(`${item.id} names no source`);
        if (sources.includes("pf2e") && slugs.length === 0) problems.push(`${item.id} quotes pf2e but lists no item`);
        const texts_ = sources.map((s) => sourceText(s, slugs, texts));
        for (const t of texts_) if (t.error) problems.push(`${item.id}: ${t.error}`);
        byId.set(item.id, { slugs, text: texts_.map((t) => t.text ?? "").join("\n") });
    }

    const seen = new Set();
    for (const clause of clauses) {
        const m = clauseId.exec(clause.id);
        if (!m) {
            problems.push(`${clause.id}: a clause ID is an item's ID and a letter`);
            continue;
        }
        if (seen.has(clause.id)) problems.push(`${clause.id} is numbered twice`);
        seen.add(clause.id);
        const item = byId.get(m[1]);
        if (!item) problems.push(`${clause.id} belongs to no listed item`);
        const mark = clause.cells.Status ?? "";
        if (!MARKS.includes(mark)) problems.push(`${clause.id} carries "${mark}", not one of ${MARKS.join(" ")}`);
        const words = unquote(clause.cells.Clause);
        if (!words) problems.push(`${clause.id} quotes nothing`);
        else if (item && !item.text.includes(words)) problems.push(`${clause.id} is not a verbatim fragment of its sources: "${words.slice(0, 80)}"`);
    }
    for (const id of byId.keys()) if (!clauses.some((c) => clauseId.exec(c.id)?.[1] === id)) problems.push(`${id} has no clauses`);

    // The progress table, when there is one, is the clauses counted.
    const counts = Object.fromEntries(MARKS.map((mark) => [mark, clauses.filter((c) => c.cells.Status === mark).length]));
    const progress = /^\| \*\*Total\*\* \| \*\*(\d+)\*\* \|/m.exec(markdown);
    if (!progress) problems.push("no progress table (a **Total** row)");
    else {
        if (Number(progress[1]) !== clauses.length) problems.push(`the progress table totals ${progress[1]}, but there are ${clauses.length} clauses`);
        for (const mark of MARKS) {
            const row = new RegExp(`^\\| ${mark.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\| (\\d+) \\|`, "m").exec(markdown);
            if (!row || Number(row[1]) !== counts[mark]) problems.push(`the progress table says ${row?.[1] ?? "nothing"} for ${mark}, but there are ${counts[mark]}`);
        }
    }
    return { problems, items: [...byId.values()].flatMap((i) => i.slugs), clauses: clauses.length, counts };
}

/** What one class's trackers leave out, or list twice, of the items the snapshot files under that class. */
export function coverage(listed, texts, klass = "inventor") {
    const problems = [];
    const counted = new Map();
    for (const slug of listed) counted.set(slug, (counted.get(slug) ?? 0) + 1);
    for (const [slug, n] of counted) if (n > 1) problems.push(`${slug} is listed ${n} times`);
    const label = klass[0].toUpperCase() + klass.slice(1);
    const missing = Object.keys(texts.items).filter((slug) => (texts.items[slug].class ?? "inventor") === klass && !counted.has(slug));
    // A long list is one line: a tracker still being written leaves out hundreds.
    if (missing.length > 10) problems.push(`${missing.length} ${label} items are in no tracker, among them ${missing.slice(0, 5).join(", ")}`);
    else for (const slug of missing) problems.push(`${slug} (${texts.items[slug].name}) is in no ${label} tracker`);
    return problems;
}

/** Check every item tracker present; with `requireAll`, a missing one is a problem. */
export function checkAll({ root = ROOT, requireAll = false } = {}) {
    const texts = readTexts(root);
    const problems = [];
    const listed = Object.fromEntries(Object.keys(CLASS_TRACKERS).map((k) => [k, []]));
    const summary = {};
    for (const name of Object.keys(ITEM_TRACKERS)) {
        const file = path.join(root, "Docs", "clauses", name);
        if (!fs.existsSync(file)) {
            if (requireAll) problems.push(`${name} does not exist`);
            continue;
        }
        const result = checkTracker(name, fs.readFileSync(file, "utf8"), texts);
        problems.push(...result.problems.map((p) => `${name}: ${p}`));
        for (const [klass, files] of Object.entries(CLASS_TRACKERS)) if (files.includes(name)) listed[klass].push(...result.items);
        summary[name] = { clauses: result.clauses, counts: result.counts };
    }
    if (requireAll) for (const klass of Object.keys(CLASS_TRACKERS)) problems.push(...coverage(listed[klass], texts, klass));
    // Every row's tags, from the closed list — the vocabulary's own problems (precedents) are npm test's.
    const rows = Object.keys(summary).flatMap((name) => trackerRows(fs.readFileSync(path.join(root, "Docs", "clauses", name), "utf8"), name));
    const ids = new Set(rows.map((r) => r.id));
    problems.push(...patternProblems(readVocabulary(), rows, { requireTags: true })
        .filter((p) => ids.has(p.split(/[: ]/)[0]))
        .map((p) => `tags: ${p}`));
    return { problems, summary };
}
