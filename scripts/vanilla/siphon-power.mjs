import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";
import { AttackLedger } from "../economy/attack-ledger.mjs";
import { familiarEntryOf } from "../dependents/familiar.mjs";
import { LIB_ID } from "../id.mjs";

/**
 * A patron's or a lesson's spell cast without a slot (1.9.0). *Siphon Power*: "Requirements You haven't acted yet on your
 * turn. During your turn, you can cast one spell your familiar knows that was granted by your patron or lessons without
 * spending a spell slot to do so (or even having it prepared). The spell must be at least 1 rank lower than your
 * highest-rank witch spell slot." `siphonsPower: { below }` — the use is refused once its holder has acted this turn (in an
 * encounter, on its own turn only); used, the user picks one spell in its familiar's entry that an item granted
 * (`grantsSpells`: a patron's, a lesson's) and a rank from its own to `below` under the entry's highest slot, and it is
 * cast at once at that rank, spending no slot.
 */
export const KEY = "siphonsPower";
const GRANTED_FLAG = "grantedSpellBy";

/** The highest slot rank of an entry, 1 to 10, or 0. Pure over its `slots`. */
export function highestSlot(slots) {
    const ranks = Object.entries(slots ?? {}).filter(([key, slot]) => key !== "slot0" && slot?.max > 0).map(([key]) => Number(key.slice(4)));
    return ranks.length ? Math.max(...ranks) : 0;
}

/** The ranks a spell of `base` may be siphoned at: its own up to `below` under the highest. Pure. */
export function siphonRanks(base, highest, below = 1) {
    const top = Number(highest) - Number(below);
    const ranks = [];
    for (let rank = Math.max(1, Number(base) || 1); rank <= top; rank += 1) ranks.push(rank);
    return ranks;
}

function choices(actor, spec) {
    const entry = familiarEntryOf(actor);
    if (!entry) return { entry: null, spells: [] };
    const highest = highestSlot(entry.system?.slots);
    const spells = actor.itemTypes.spell.filter((s) => s.system?.location?.value === entry.id && s.getFlag(LIB_ID, GRANTED_FLAG)
        && !s.isCantrip && siphonRanks(s.rank, highest, spec?.below ?? 1).length > 0)
        .map((s) => ({ spell: s, ranks: siphonRanks(s.rank, highest, spec?.below ?? 1) }));
    return { entry, spells };
}

function refusal(actor, spec) {
    const combat = game.combat;
    const fighting = combat?.started && combat.combatants.some((c) => c.actor === actor);
    if (fighting && combat.combatant?.actor !== actor) return t("SiphonPower.NotYourTurn", { actor: actor.name });
    if (fighting && AttackLedger.lastAct(actor)) return t("SiphonPower.Acted", { actor: actor.name });
    if (!choices(actor, spec).spells.length) return t("SiphonPower.Nothing", { actor: actor.name });
    return null;
}

async function ask(item, spells) {
    const options = spells.flatMap(({ spell, ranks }) => ranks.map((rank) => `<option value="${spell.id}:${rank}">${spell.name} (${t("SiphonPower.Rank", { rank })})</option>`)).join("");
    const picked = await foundry.applications.api.DialogV2.prompt({
        window: { title: item.name },
        content: `<p>${t("SiphonPower.Ask", { actor: item.actor.name })}</p><select name="spell">${options}</select>`,
        ok: { callback: (_event, button) => button.form.elements.spell.value },
        rejectClose: false,
    });
    const [id, rank] = String(picked ?? "").split(":");
    const found = spells.find(({ spell }) => spell.id === id);
    return found && found.ranks.includes(Number(rank)) ? { spell: found.spell, rank: Number(rank) } : null;
}

export const SiphonPower = {
    register() {
        CastPipeline.before("a power siphoned before acting", 14, (item) => {
            const spec = configOf(item, KEY);
            if (!spec || !item.actor) return true;
            const why = refusal(item.actor, spec);
            if (!why) return true;
            ui.notifications?.warn(why);
            return false;
        }, { doors: ["action", "feat"] });
        CastPipeline.after("a power siphoned", 62, async (_cast, item) => {
            const spec = configOf(item, KEY);
            const actor = item?.actor;
            if (!spec || !actor?.isOwner) return;
            const { entry, spells } = choices(actor, spec);
            const picked = spells.length ? await ask(item, spells) : null;
            if (!picked) return;
            await entry.cast(picked.spell, { consume: false, rank: picked.rank, message: true });
        }, { doors: ["action", "feat"] });
    },
};
