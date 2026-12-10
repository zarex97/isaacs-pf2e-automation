import { t } from "../i18n.mjs";

/**
 * A creature's spellcasting, told to the one who looked (1.8.0). *Krasovnatype*, *Moritype*: "If you're trained in
 * Occultism, you learn whether the target has any spellcasting abilities, the type and tradition of those abilities, and
 * the highest rank spell the creature can cast". `tell-spellcasting` whispers the origin's owners each of the target's
 * spellcasting entries — its kind, its tradition and the highest rank of spell in it — or that it has none. Who may learn
 * it is the rider's predicate (`{ "gte": ["skill:occultism:rank", 1] }`).
 */

/** Each entry's kind, tradition and highest rank, from plain data. Pure. */
export function spellcastingSummary(entries) {
    return (entries ?? []).map((entry) => ({
        name: entry.name,
        kind: entry.kind ?? null,
        tradition: entry.tradition ?? null,
        highest: Math.max(0, ...(entry.ranks ?? []).map(Number).filter((rank) => Number.isFinite(rank))),
    }));
}

export async function tellSpellcasting(rider, context) {
    const target = context.target?.actor ?? context.actor;
    const origin = context.originActor;
    if (!target || !origin) return;
    const entries = [...(target.spellcasting?.contents ?? target.spellcasting ?? [])].filter((entry) => entry?.isOfType?.("spellcastingEntry") ?? entry?.type === "spellcastingEntry");
    const summary = spellcastingSummary(entries.map((entry) => ({
        name: entry.name,
        kind: entry.system?.prepared?.value ?? null,
        tradition: entry.system?.tradition?.value ?? null,
        ranks: (target.itemTypes?.spell ?? []).filter((spell) => spell.system?.location?.value === entry.id && !spell.isCantrip && !spell.isFocusSpell).map((spell) => spell.rank),
    })));
    const lines = summary.length
        ? summary.map((entry) => `<li>${t("TellSpellcasting.Entry", { name: entry.name, kind: entry.kind ?? "—", tradition: entry.tradition ?? "—", highest: entry.highest || t("TellSpellcasting.CantripsOnly") })}</li>`).join("")
        : `<li>${t("TellSpellcasting.None")}</li>`;
    const owners = game.users.filter((user) => origin.testUserPermission(user, "OWNER")).map((user) => user.id);
    await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: origin }),
        whisper: owners,
        content: `<p>${t("TellSpellcasting.Title", { target: target.name, item: context.item?.name ?? "" })}</p><ul>${lines}</ul>`,
    });
}
