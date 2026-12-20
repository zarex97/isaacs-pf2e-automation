/**
 * The plain characters with one Atom on them, as a removal spec (removal.mjs): `warrior~base` is the Replacement and
 * `warrior~frightened 1;targets=2` the same with that form of that Atom (probe.mjs), so `--removal` plays them over the same
 * days. A price is a loss with its sign turned. The fighter and the wizard are there for what an action costs a real class.
 */
import * as fighter from "../classes/fighter.mjs";
import * as caster from "../classes/plain-caster.mjs";
import * as warrior from "../classes/replacement.mjs";
import * as wizard from "../classes/wizard.mjs";
import { BASE, partsOf } from "../removal.mjs";
import { parseForm, PROBES, withAtom } from "./probe.mjs";

export const CHARACTERS = { warrior, caster, fighter, wizard };

const names = Object.entries(PROBES).flatMap(([who, atoms]) => [`${who}~${BASE}`, ...atoms.map((a) => `${who}~${a}`)]);

export const meta = { id: "probes", name: "Plain characters with one effect", subclasses: names, defaultSubclass: names[0], slots: {}, handles: [] };

export function build(level, { subclass = meta.defaultSubclass, seat = "seat4" } = {}) {
    const { subclass: who, cut } = partsOf(subclass);
    if (!CHARACTERS[who]) throw new Error(`No character "${who}" to put an effect on; there are ${Object.keys(CHARACTERS).join(", ")}`);
    const spec = CHARACTERS[who].build(level, { seat });
    return cut === BASE ? spec : withAtom(spec, parseForm(cut));
}
