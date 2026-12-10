/**
 * Snapshot the Archives of Nethys pages a tracker quotes where pf2e ships no text of its own.
 *
 * pf2e has no construct companion, no siege weapon and no armor specialization, and prints the unstable trait
 * cut short; the remastered rules for those live on Archives of Nethys (Docs/adr/0005). A tracker row quoting
 * them names its source `aon:<key>`, and `npm test` holds the clause to the text written here — offline, so a
 * changed page cannot silently break the tracker. Re-run when a page is errata'd:
 *
 *     npm run snapshot:aon
 *
 * Each page is reduced to the plain text of its entry: the site's navigation and footer are cut, the HTML is
 * dropped, entities decoded and whitespace collapsed — the same shape `plainText` gives pf2e's own text.
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const ROOT = path.resolve(url.fileURLToPath(new URL(".", import.meta.url)), "..");
const OUT = path.join(ROOT, "build", "data", "aon-text.json");
const BASE = "https://2e.aonprd.com/";

/** Key → page. The key is what a tracker's Source column writes after `aon:`. */
export const PAGES = {
    "inventor": "Classes.aspx?ID=19",
    "unstable": "Traits.aspx?ID=416",
    "armor-innovation": "Innovations.aspx?ID=1",
    "construct-innovation": "Innovations.aspx?ID=2",
    "weapon-innovation": "Innovations.aspx?ID=3",
    "light-mortar-innovation": "Innovations.aspx?ID=4",
    "construct-companions": "Rules.aspx?ID=1600",
    "prototype-construct-companions": "Rules.aspx?ID=1602",
    "advanced-construct-companions": "Rules.aspx?ID=1612",
    "incredible-construct-companions": "Rules.aspx?ID=1613",
    "paragon-construct-companions": "Rules.aspx?ID=1614",
    "gadgets": "Rules.aspx?ID=1621",
    "siege-weapons": "Rules.aspx?ID=1622",
    "light-mortar": "SiegeWeapons.aspx?ID=36",
    "armor-chain": "ArmorGroups.aspx?ID=1",
    "armor-composite": "ArmorGroups.aspx?ID=2",
    "armor-leather": "ArmorGroups.aspx?ID=3",
    "armor-plate": "ArmorGroups.aspx?ID=4",
    "armor-cloth": "ArmorGroups.aspx?ID=5",
    "armor-skeletal": "ArmorGroups.aspx?ID=6",
    "armor-wood": "ArmorGroups.aspx?ID=7",
    // The Witch (1.9.0): the class page, its patron themes and lessons, and the familiar rules pf2e ships no text for.
    "witch": "Classes.aspx?ID=38",
    "patron-themes": "Patrons.aspx",
    "lessons": "Lessons.aspx",
    "familiars": "Rules.aspx?ID=2121",
    "familiar-abilities-rules": "Rules.aspx?ID=2125",
    "selecting-familiar-abilities": "Rules.aspx?ID=2124",
};

const decode = (text) => text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&nbsp;/g, " ")
    .replace(/&[a-z]+;/g, " ");

/** The entry's own text: from its first title to the site's footer. */
export function entryText(html) {
    const main = html.slice(Math.max(0, html.indexOf("id=\"main\"")));
    const title = main.search(/<h1[^>]*class="title"/);
    const body = (title >= 0 ? main.slice(title) : main).replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
    let text = decode(body.replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    for (const end of ["Site Owner:", "Character Creation +"]) {
        const at = text.indexOf(end);
        if (at > 0) text = text.slice(0, at).trim();
    }
    return text.replace(/ There is a Legacy version here \./g, "");
}

if (import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    // Only pages not yet snapshotted are fetched, unless `--all`: a page re-fetched could change under a tracker already
    // driven against it.
    const all = process.argv.includes("--all");
    const kept = !all && fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")).pages : {};
    const pages = { ...kept };
    for (const [key, page] of Object.entries(PAGES)) {
        if (pages[key]) continue;
        const response = await fetch(BASE + page);
        if (!response.ok) throw new Error(`${page} answered ${response.status}`);
        pages[key] = { url: BASE + page, text: entryText(await response.text()) };
        if (pages[key].text.length < 200) throw new Error(`${page} came back nearly empty — has the site's layout changed?`);
    }
    fs.writeFileSync(OUT, `${JSON.stringify({ fetched: new Date().toISOString().slice(0, 10), pages }, null, 1)}\n`);
    console.log(`${Object.keys(pages).length} Archives of Nethys pages → ${path.relative(ROOT, OUT)}`);
}
