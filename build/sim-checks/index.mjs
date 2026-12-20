/**
 * The index agents read (#352): a card says where its figure came from and never passes an estimate off as a measurement, likeness finds
 * features that do the same job, and the same data gives the same files.
 */
import { atom, atomKey } from "../../sim/atoms/atom.mjs";
import { BRIEF_BYTES, briefOf, buildIndex } from "../../sim/index/build.mjs";
import { nearest, pick, slugOf, valueOf } from "../../sim/index/card.mjs";

const line = (more) => ({ used: 0, landed: 0, triggered: 0, changed: 0, lasted: 0, inside: 0, lent: 0, credit: {}, rounds: [0, 0, 0, 0, 0], waste: {}, ...more });
const fear = (n) => ({ [atomKey(atom({ kind: "condition", slug: "frightened", size: 1, delivery: "will save", aim: 1, duration: 1 }))]: line({ used: 0.5, landed: 0.3, triggered: 1, changed: 0.1 * n, credit: { contributed: 1 + n / 10, mitigated: 1 }, rounds: [0, 1, 1, n / 10, 0] }) });
const blow = (n, type = "slashing") => ({ [atomKey(atom({ kind: "damage", size: "2d8", type, delivery: "strike", aim: 1 }))]: line({ used: 1, landed: 0.6, credit: { effectiveDamage: 8 + n }, rounds: [0, 3, 3, 2 + n, 0] }) });
const balm = (n) => ({ [atomKey(atom({ kind: "healing", size: "3d8", aim: 1 }))]: line({ used: 0.3, landed: 0.3, credit: { effectiveHealing: 4 + n }, rounds: [0, 0, 2, 2 + n, 0] }) });
const FEATURES = { Demoralize: fear(1), "Dread Glare": fear(2), "Battle Cry": fear(3), "Fell Shout": fear(1.5), "Grim Look": fear(2.5), Slash: blow(1), Cleave: blow(2), Gash: blow(3), Salve: balm(1), Balm: balm(2), "healing potion": balm(1) };
const spent = (actions, more = {}) => ({ uses: 0.5, actions, reactions: 0, focus: 0, slots: {}, basic: 1, plain: 0, ...more });

/** A class of one subclass at two levels, in three fights. */
const family = (subclass = "only") => ({
    subclasses: [subclass], levels: [5, 10], cells: ["boss-moderate", "squad-moderate", "swarm-moderate"],
    rows: [5, 10].flatMap((level) => ["boss-moderate", "squad-moderate", "swarm-moderate"].map((cell) => ({
        level, cell, subclass, vorp: { score: 8, tempo: 0.1 },
        test: { trials: 100, kpis: { ttk: { mean: 4 } }, ledger: { seat4: FEATURES }, spent: { seat4: Object.fromEntries(Object.keys(FEATURES).map((f) => [f, spent(0.5)])) }, choices: { seat4: { turns: 100, actions: {} } } },
    }))),
});
const RATE = { damage: 1, help: 1, protection: 1, healing: 1, denial: 1, toughness: 0, error: { damage: 0.1, help: 0.1, protection: 0.1, healing: 0.1, denial: 0.1 } };
const rates = Object.fromEntries([5, 10].map((l) => [l, Object.fromEntries(["boss-moderate", "squad-moderate", "swarm-moderate"].map((c) => [c, RATE]))]));
const precedents = { classes: { knight: { subclass: "only", feats: [
    { id: "battle-cry", slot: 4, vorp: 1.5, margin: 0.4, verdict: "measured", byLevel: { 5: [1.5, 0.5] }, byShape: { boss: 2, squad: 1, swarm: 0.5 }, instead: [], against: "an empty Slot" },
    { id: "grim-look", slot: 6, vorp: 0.2, margin: 0.4, verdict: "too small to measure", byLevel: {}, byShape: {}, instead: [], against: "an empty Slot" },
] } } };
const data = () => ({ version: 5, rates, precedents, official: { ...family("knight"), subclasses: ["knight"] }, homebrew: [{ cls: "ours", family: family() }] });

export default async function ({ check }) {
    check("card: a measured value is never replaced by an estimate", [pick(["price", "removal"]), pick(["price", "ledger"]), pick([])], ["removal", "ledger", null]);
    const small = valueOf({ removal: { vorp: 0.2, margin: 0.7 }, ledger: { vorp: 4, margin: 0.1 } });
    check("card: too small to measure is said, with no number passed off as exact", [small.verdict, small.vorp, small.under, small.source], ["too small to measure", null, 0.7, "removal"]);

    const index = buildIndex(data());
    const cards = index.features.trim().split("\n").map((l) => JSON.parse(l));
    const card = (id) => cards.find((c) => c.id === id);
    check("card: same data, same files", JSON.stringify(buildIndex(data())), JSON.stringify(index));
    check("card: a feat and its Ledger line are one card, under the measured value", [cards.filter((c) => c.class === "knight" && slugOf(c.name) === "battle-cry").length, card("knight:only:battle-cry").value.source, card("knight:only:battle-cry").value.vorp, card("knight:only:battle-cry").kind, card("knight:only:battle-cry").level], [1, "removal", 1.5, "feat", 4]);
    check("card: what was not taken away is an estimate, and says so", [card("ours:only:battle-cry").value.source, card("ours:only:battle-cry").summary.includes("estimated")], ["ledger", true]);
    check("card: the summary of a small one gives no figure but what it is under", [card("knight:only:grim-look").summary.includes("Too small to measure (under 0.5)"), card("knight:only:grim-look").summary.includes("0.2")], [true, false]);
    check("card: what everyone owns is nobody's feature", cards.some((c) => c.name === "healing potion"), false);
    check("card: its tags come of its effects", ["frightened", "will-save", "help", "active"].filter((t) => !card("ours:only:demoralize").tags.includes(t)), []);
    check("card: its cost is a use's, not a round's", [card("ours:only:slash").cost.actions, card("ours:only:slash").perFight], [1, 2]);

    const near = nearest(card("ours:only:demoralize"), cards, 5);
    check("nearest: a fear ability finds others, and never itself", [near.length, near.every((c) => c.tags.includes("frightened")), near.some((c) => c.id === "ours:only:demoralize")], [5, true, false]);
    check("nearest: a healer finds a healer", nearest(card("ours:only:salve"), cards, 1)[0].tags.includes("healing"), true);

    const lots = Array.from({ length: 400 }, (_, i) => ({ ...card("knight:only:battle-cry"), name: `a feat with a long name indeed ${i}` }));
    const band = { cells: Object.fromEntries([1, 5, 10, 15, 20].map((l) => [l, Object.fromEntries(["boss-moderate", "boss-severe", "squad-moderate", "squad-severe", "swarm-moderate", "swarm-severe"].map((c) => [c, { min: -10, max: 14, median: 3 }]))])) };
    const brief = briefOf({ version: 5, band, features: lots });
    check("brief: fits in 6 KB, with its tables and its Band", [Buffer.byteLength(brief) <= BRIEF_BYTES, brief.includes("Band v5"), brief.includes("| 20 |"), brief.includes("What it does not see")], [true, true, true, true]);
    check("index: a class says where it stands", JSON.parse(index.classes.split("\n").find((l) => l.includes('"ours"'))).mean, 8);
}
