import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { AreaTargeting } from "../targeting/index.mjs";

/**
 * `familiarCasts: { below }` (1.9.0) — *Spellcasting* (familiar ability): "Choose a spell in your repertoire or that you
 * prepared today at least 5 ranks lower than your highest-rank spell slot. Your familiar can Cast that Spell once per day
 * using your magical tradition, spell attack modifier, and spell DC."
 *
 * As the ability arrives, its creator picks the spell. The master is given an innate entry of the familiar's (a familiar
 * holds no spellcasting of its own in pf2e) with the master's tradition, attribute and proficiency — so its attack and DC
 * are the master's — holding that spell once a day; cast from it, the spell is measured from the familiar's token. The
 * ability gone, so is the entry.
 */

const FLAG = "familiarCasts";
const masterOf = (familiar) => game.actors.get(familiar?.system?.master?.id ?? "") ?? null;

/** The highest slot rank among prepared and spontaneous entries. Pure over the entries' slots. */
export function highestSlot(entries) {
    return Math.max(0, ...entries.flatMap((e) => Object.entries(e.system?.slots ?? {}).filter(([k, v]) => k !== "slot0" && v?.max > 0).map(([k]) => Number(k.slice(4)))));
}

/** The spells a master may choose: prepared today or in a repertoire, at most `cap` rank, no cantrip. */
function choosable(master, cap) {
    const out = [];
    for (const entry of master.itemTypes.spellcastingEntry) {
        if (entry.getFlag(LIB_ID, FLAG)) continue;
        if (entry.isPrepared) {
            const ids = Object.values(entry.system?.slots ?? {}).flatMap((slot) => (slot?.prepared ?? []).map((p) => p?.id)).filter(Boolean);
            for (const id of new Set(ids)) { const spell = master.items.get(id); if (spell && !spell.isCantrip && spell.rank <= cap) out.push(spell); }
        } else if (entry.isSpontaneous) {
            for (const spell of master.itemTypes.spell) if (spell.system?.location?.value === entry.id && !spell.isCantrip && spell.rank <= cap) out.push(spell);
        }
    }
    return [...new Map(out.map((s) => [s.slug ?? s.id, s])).values()];
}

async function grant(item) {
    const familiar = item.parent;
    const master = masterOf(familiar);
    const spec = configOf(item, FLAG);
    if (!master || !spec) return;
    const slotted = master.itemTypes.spellcastingEntry.filter((e) => (e.isPrepared || e.isSpontaneous) && !e.getFlag(LIB_ID, FLAG));
    const cap = highestSlot(slotted) - (Number(spec.below) || 5);
    const spells = choosable(master, cap);
    if (!spells.length) return void ui.notifications.warn(t("FamiliarCasts.None", { actor: master.name, cap }));
    const id = spells.length === 1 ? spells[0].id : await foundry.applications.api.DialogV2.wait({
        window: { title: item.name }, content: `<p>${t("FamiliarCasts.Question", { familiar: familiar.name, cap })}</p>`,
        buttons: spells.map((s) => ({ action: s.id, label: `${s.name} (${s.rank})` })), rejectClose: false,
    });
    const spell = master.items.get(id);
    if (!spell) return;
    const best = slotted.reduce((a, b) => ((b.system?.proficiency?.value ?? 0) > (a?.system?.proficiency?.value ?? 0) ? b : a), slotted[0]);
    const [entry] = await master.createEmbeddedDocuments("Item", [{
        type: "spellcastingEntry", name: t("FamiliarCasts.Entry", { familiar: familiar.name }),
        system: { prepared: { value: "innate" }, tradition: { value: best?.system?.tradition?.value ?? "arcane" }, ability: { value: best?.system?.ability?.value ?? "int" }, proficiency: { value: best?.system?.proficiency?.value ?? 1 } },
        flags: { [LIB_ID]: { [FLAG]: { abilityId: item.id, familiarId: familiar.id } } },
    }]);
    const source = spell.toObject();
    delete source._id;
    source.system.location = { value: entry.id, uses: { value: 1, max: 1 }, heightenedLevel: spell.rank };
    await master.createEmbeddedDocuments("Item", [source]);
}

export const FamiliarSpellcasting = {
    register() {
        AreaTargeting.registerOriginResolver("a familiar casting its master's spell", 25, (actor, item) => {
            const spec = actor?.items?.get(item?.system?.location?.value ?? "")?.getFlag?.(LIB_ID, FLAG);
            return spec ? game.actors.get(spec.familiarId)?.getActiveTokens?.(true, false)?.[0] ?? null : null;
        });
    },
    registerHooks() {
        Hooks.on("createItem", (item, _options, userId) => {
            if (userId === game.user.id && item.parent?.type === "familiar" && configOf(item, FLAG)) void grant(item);
        });
        Hooks.on("deleteItem", async (item, _options, userId) => {
            if (userId !== game.user.id || item.parent?.type !== "familiar" || !configOf(item, FLAG)) return;
            const master = masterOf(item.parent);
            const entries = (master?.itemTypes?.spellcastingEntry ?? []).filter((e) => e.getFlag(LIB_ID, FLAG)?.abilityId === item.id).map((e) => e.id);
            const spells = (master?.itemTypes?.spell ?? []).filter((sp) => entries.includes(sp.system?.location?.value)).map((sp) => sp.id);
            const ids = [...spells, ...entries].filter((id) => master.items.has(id));
            if (ids.length) await master.deleteEmbeddedDocuments("Item", ids);
        });
    },
};
