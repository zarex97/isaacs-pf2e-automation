/**
 * What a spec says it plays, it has code for (#235). Two faults that coverage alone never shows:
 *
 *   - a class feat named in `meta.handles` whose slug appears nowhere but in lists (a Slot's options, a Default line, the
 *     PLAYED table): it counts as modelled and does nothing. Any file under sim/classes may hold the code, since
 *     spellshapes and the martial plugin are shared; a feat marked, or noted in `partial`, has said what it is.
 *   - two handlers of one name in one plugin's `on`: JavaScript keeps the last, so the first never runs.
 */
import fs from "node:fs";
import path from "node:path";
import { entriesFor } from "../../sim/catalogue.mjs";

const ROOT = new URL("../../sim/classes/", import.meta.url);
const filesIn = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesIn(new URL(`${e.name}/`, dir)) : e.name.endsWith(".mjs") ? [new URL(e.name, dir)] : []));

/** A line that only lists slugs: `4: ["a", "b"],`, `"a", "b",`, or a Default line `style: { 1: "a", 2: "b" },`. */
const LIST = /^\s*(?:\[?-?\w+\]?:\s*)?(?:\[\s*)?(?:"[\w-]+",?\s*)+\]?,?;?\s*$|^\s*(?:const \w+ = |[\w"-]+:\s*)?\{.*\b\d+:\s*"|\.\.\.COMMON/;

export default async function ({ check }) {
    const files = filesIn(ROOT).map((url) => ({ name: path.basename(url.pathname), lines: fs.readFileSync(url, "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, "")).split(/\r?\n/).filter((l) => !/^\s*\/\//.test(l)) }));
    const code = new Set(files.flatMap((f) => f.lines.filter((l) => !LIST.test(l)).flatMap((l) => [...l.matchAll(/["`]([a-z0-9][a-z0-9-]*)/g)].map((m) => m[1]))));
    const empty = [];
    for (const url of filesIn(ROOT)) {
        const { meta } = await import(url);
        if (!meta?.handles || !meta.catalogue) continue;
        const feats = new Set(entriesFor(meta).filter((e) => e.kind === "feat").map((e) => e.slug));
        for (const slug of new Set(meta.handles)) if (feats.has(slug) && !code.has(slug) && !meta.marks?.[slug] && !meta.partial?.[slug]) empty.push(`${meta.id}:${slug}`);
    }
    check("claims: every class feat a spec says it plays has code", empty, []);

    const twice = [];
    for (const f of files) {
        const open = [];
        for (const l of f.lines) {
            if (!l.trim()) continue;
            const indent = /^ */.exec(l)[0].length;
            while (open.length && open.at(-1).indent > indent) open.pop();
            const key = /^ *([a-zA-Z]+): (?:async )?\(/.exec(l)?.[1];
            if (!key) continue;
            if (open.at(-1)?.indent !== indent) open.push({ indent, keys: new Set() });
            if (open.at(-1).keys.has(key)) twice.push(`${f.name}:${key}`);
            open.at(-1).keys.add(key);
        }
    }
    check("claims: no plugin names one handler twice", twice, []);
}
