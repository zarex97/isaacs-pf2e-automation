/**
 * Drafts on their classes, as a removal spec (removal.mjs): `<draft>~base` is the class as it is and `<draft>~with` the same with the
 * draft in, and the feature it replaces gone. The gain is a loss with its sign turned.
 *
 * `<draft>` is the name of a file in sim/data/drafts/, for a run on GitHub, or the draft itself as JSON (check.mjs). A draft's class is
 * an official one, or a spec module said in `module`, from the workspace both repositories are checked out in.
 */
import fs from "node:fs";
import url from "node:url";
import { bandClasses } from "../band.mjs";
import { BASE } from "../removal.mjs";
import { buildSeat } from "../seat.mjs";
import { withDraft } from "./play.mjs";

const DIR = new URL("../data/drafts/", import.meta.url);
const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort().map((f) => f.slice(0, -5)) : [];
const read = (name) => (name.startsWith("{") ? JSON.parse(name) : JSON.parse(fs.readFileSync(new URL(`${name}.json`, DIR), "utf8")));

const modules = new Map();
export const WITH = "with";
/** Load the class specs some drafts need: a Build is made at once, and cannot wait for them. */
export async function load(drafts) {
    for (const d of drafts) {
        const key = d.module ?? d.class;
        if (modules.has(key)) continue;
        if (!d.module && !bandClasses().includes(d.class)) throw new Error(`No official class "${d.class}"; a homebrew one needs its \`module\``);
        modules.set(key, await import(d.module ? (d.module.startsWith("file:") ? d.module : url.pathToFileURL(d.module).href) : new URL(`../classes/${d.class}.mjs`, import.meta.url)));
    }
}
await load(files.map(read));
for (const id of bandClasses()) if (!modules.has(id)) modules.set(id, await import(`../classes/${id}.mjs`));
if (process.env.SIM_DRAFT_MODULES) await load(JSON.parse(process.env.SIM_DRAFT_MODULES).map((module) => ({ module })));

const names = files.flatMap((f) => [`${f}~${BASE}`, `${f}~${WITH}`]);
export const meta = { id: "drafts", name: "Drafts on their classes", subclasses: names, defaultSubclass: names[0], slots: {}, handles: [] };

export function build(level, { subclass = meta.defaultSubclass, seat = "seat4" } = {}) {
    const at = subclass.lastIndexOf("~");
    const [draft, what] = [read(subclass.slice(0, at)), subclass.slice(at + 1)];
    const mod = modules.get(draft.module ?? draft.class);
    const own = { subclass: draft.subclass ?? mod.meta.defaultSubclass, seat };
    if (what === BASE) return buildSeat(mod, level, own);
    // Held from its own level on; before it, the class is as it was.
    if (level < draft.level) return buildSeat(mod, level, own);
    return withDraft(buildSeat(mod, level, { ...own, ...(draft.slot != null ? { picks: { [draft.slot]: "none" } } : {}) }), draft);
}
