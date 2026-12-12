import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";

/**
 * The spells a familiar learns as its master grows (1.9.0). *Familiar (Witch)*: "Your familiar starts off knowing 10
 * cantrips, five 1st-rank spells … chosen from the common spells of the tradition determined by your patron … Each time
 * you gain a level, your patron teaches your familiar two new spells of any rank for which you have spell slots."
 *
 * `keepsFamiliar.learns: { cantrips, first, perLevel }`: when the kept entry is new the master is asked for `cantrips`
 * cantrips and `first` 1st-rank spells, then `perLevel` spells at each level gained, of a rank the entry has slots for —
 * all common spells of the entry's tradition, never one already known. The picks are put in the entry, so the familiar
 * learns them. The level last asked for is kept on the familiar, so a level is asked once.
 */
const ASKED = "spellsAskedAt";
const PACK = "pf2e.spells-srd";

let index = null;
async function spellIndex() {
    index ??= await game.packs.get(PACK)?.getIndex({ fields: ["system.slug", "system.traits", "system.level", "system.ritual"] });
    return index ?? [];
}

/** What a level asks: the first ask takes the starting spells, each later level `perLevel`. Pure. */
export function asksFor({ askedAt = null, level, learns }) {
    if (!learns) return [];
    const asks = [];
    if (askedAt === null) {
        if (learns.cantrips) asks.push({ count: Number(learns.cantrips), ranks: [0] });
        if (learns.first) asks.push({ count: Number(learns.first), ranks: [1] });
    }
    // A master first kept above 1st level is owed the levels already gained too.
    const gained = Math.max(0, level - (askedAt ?? 1));
    if (gained > 0 && learns.perLevel) asks.push({ count: Number(learns.perLevel) * gained, ranks: "slots" });
    return asks;
}

async function ask(master, { count, ranks }, tradition, known) {
    const all = await spellIndex();
    const options = all.filter((e) => e.system?.traits?.rarity === "common" && (e.system?.traits?.traditions ?? []).includes(tradition)
        && !e.system?.ritual && ranks.includes((e.system?.traits?.value ?? []).includes("cantrip") ? 0 : e.system?.level?.value)
        && !(e.system?.traits?.value ?? []).includes("focus") && !known.has(e.system?.slug));
    if (options.length === 0) return [];
    options.sort((a, b) => (a.system.level.value - b.system.level.value) || a.name.localeCompare(b.name));
    const boxes = options.map((e) => `<label style="display:block"><input type="checkbox" name="pick" value="${e._id}"> ${e.name}${ranks.length > 1 ? ` (${e.system.level.value})` : ""}</label>`).join("");
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: t("FamiliarSpells.Title", { actor: master.name }) },
        content: `<p>${t("FamiliarSpells.Ask", { count })}</p><div style="max-height:400px;overflow:auto">${boxes}</div>`,
        ok: { callback: (_event, button) => [...button.form.querySelectorAll('input[name="pick"]:checked')].map((input) => input.value) },
        rejectClose: false,
    });
    return (picked ?? []).slice(0, count);
}

const learning = new Map();

export const FamiliarSpells = {
    asksFor,
    /** Ask what the familiar learns now, and put the picks in the entry. */
    /** One familiar's asks run one after another: two at once would each offer what the other is about to add. */
    learn(master, familiar, entry, learns) {
        if (!learns || !entry || !familiar) return Promise.resolve();
        const prior = learning.get(familiar.id) ?? Promise.resolve();
        const next = prior.catch(() => {}).then(() => FamiliarSpells.learnNow(master, familiar, entry, learns));
        learning.set(familiar.id, next);
        next.finally(() => learning.get(familiar.id) === next && learning.delete(familiar.id)).catch(() => {});
        return next;
    },
    async learnNow(master, familiar, stale, learns) {
        const entry = master.items.get(stale.id) ?? stale;
        const askedAt = familiar.getFlag(LIB_ID, ASKED) ?? null;
        const asks = asksFor({ askedAt, level: master.level ?? 1, learns });
        const slotted = Object.entries(entry.system?.slots ?? {}).filter(([key, slot]) => key !== "slot0" && slot?.max > 0).map(([key]) => Number(key.slice(4)));
        // `perNewRank` — *Basic Witch Spellcasting*: "Each time you gain a spell slot of a new rank from the witch archetype,
        // add two common spells of that rank to your familiar." The ranks asked for are kept on the familiar.
        const ranksAsked = familiar.getFlag(LIB_ID, "ranksAsked") ?? [];
        const newRanks = learns.perNewRank ? slotted.filter((rank) => !ranksAsked.includes(rank)) : [];
        for (const rank of newRanks) asks.push({ count: Number(learns.perNewRank), ranks: [rank] });
        if (asks.length === 0) return;
        const tradition = entry.system?.tradition?.value ?? "arcane";
        const known = new Set(master.itemTypes.spell.filter((s) => s.system?.location?.value === entry.id).map((s) => s.slug));
        const pack = game.packs.get(PACK);
        for (const each of asks) {
            const ranks = each.ranks === "slots" ? slotted : each.ranks;
            const ids = await ask(master, { ...each, ranks }, tradition, known);
            const sources = [];
            for (const id of ids) {
                const source = (await pack.getDocument(id))?.toObject();
                if (!source) continue;
                const uuid = `Compendium.${PACK}.Item.${id}`;
                delete source._id;
                source._stats = { ...(source._stats ?? {}), compendiumSource: uuid };
                source.system.location = { value: entry.id };
                sources.push(source);
                known.add(source.system?.slug);
            }
            if (sources.length) await master.createEmbeddedDocuments("Item", sources);
        }
        await familiar.setFlag(LIB_ID, ASKED, master.level ?? 1);
        if (newRanks.length) await familiar.setFlag(LIB_ID, "ranksAsked", [...ranksAsked, ...newRanks]);
    },
};
