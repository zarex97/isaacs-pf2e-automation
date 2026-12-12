import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { configOf } from "../lib/config-of.mjs";
import { RiderExtensions } from "../riders/extensions.mjs";
import { familiarOf } from "../riders/companion.mjs";
import { offer } from "../economy/offered-at.mjs";

/**
 * The familiar flying to an ally and riding along (1.9.0). *Sheltering Wings*: "Trigger An ally moves through a square
 * within 15 feet of you or uses an action that has the move trait. … Your familiar Flies up to 30 feet, though it must move
 * toward the triggering ally. If your familiar ends this movement adjacent to the triggering ally, it lands on their back;
 * until the beginning of your next turn, the familiar automatically is carried by the ally, and its wings provide them
 * cover. When the spell ends, the familiar hops off your ally into an adjacent square."
 *
 * - `offeredAt: "ally-moves-near"` with `offeredWithin` (feet): an ally's token moving through a square that near the holder
 *   offers the item, aimed at that ally;
 * - apply type `familiar-flies-to` (`{ feet }`): the caster's familiar flies straight toward the rider's creature, up to
 *   `feet`; ending adjacent, it is carried — its token follows the ally's — and the ally has standard cover, until the
 *   caster's next turn begins; then it is set down beside the ally.
 */
const CARRIED = "carriedBy";
const GRID = () => canvas.grid?.size ?? 100;
const FEET = () => canvas.grid?.distance ?? 5;

/** The least distance, in grid squares, from a point to a segment. Pure. */
export function segmentDistance(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = dx * dx + dy * dy;
    const k = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
    return Math.hypot(a.x + k * dx - p.x, a.y + k * dy - p.y);
}

/** Where a token flying straight from `from` toward `to` stops: adjacent to it, or `squares` along. Pure, in grid squares. */
export function flyToward(from, to, squares) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const gap = Math.max(Math.abs(dx), Math.abs(dy));
    if (gap <= 1) return { x: from.x, y: from.y, adjacent: true };
    const steps = Math.min(squares, gap - 1);
    const sx = Math.sign(dx), sy = Math.sign(dy);
    // Diagonal first, as the grid counts it, then straight on.
    const diag = Math.min(steps, Math.min(Math.abs(dx), Math.abs(dy)));
    let x = from.x + sx * diag, y = from.y + sy * diag;
    const rest = steps - diag;
    if (Math.abs(to.x - x) > Math.abs(to.y - y)) x += sx * rest; else y += sy * rest;
    return { x, y, adjacent: Math.max(Math.abs(to.x - x), Math.abs(to.y - y)) <= 1 };
}

const isGM = () => game.users?.activeGM?.id === game.user?.id;
/** Where a token stood before the move being heard. */
const startOf = new Map();
const cell = (doc) => ({ x: Math.round(doc._source.x / GRID()), y: Math.round(doc._source.y / GRID()) });

async function fliesTo(rider, context) {
    const caster = context.originActor;
    const ally = context.actor ?? context.target?.actor;
    const allyToken = context.target?.document ?? context.target ?? ally?.getActiveTokens?.(true, true)?.[0];
    const familiar = familiarOf(caster);
    const famToken = familiar?.getActiveTokens?.(true, true)?.[0];
    if (!famToken || !allyToken) {
        context.notes?.push?.(t("Wings.NoFamiliar", { actor: caster?.name ?? "" }));
        return;
    }
    const squares = Math.floor((Number(rider.apply.feet) || 30) / FEET());
    const stop = flyToward(cell(famToken), cell(allyToken), squares);
    await famToken.update({ x: stop.x * GRID(), y: stop.y * GRID() }, { animate: false, riderMove: true });
    if (!stop.adjacent) {
        context.notes?.push?.(t("Wings.Short", { familiar: famToken.name, ally: allyToken.name }));
        return;
    }
    const offset = { dx: famToken._source.x - allyToken._source.x, dy: famToken._source.y - allyToken._source.y };
    const combat = game.combat;
    await familiar.setFlag(LIB_ID, CARRIED, { tokenUuid: allyToken.uuid, offset, casterUuid: caster.uuid, combat: combat?.id ?? null });
    await ally.createEmbeddedDocuments("Item", [{
        type: "effect", name: t("Wings.Cover", { familiar: famToken.name }), img: "icons/magic/control/silhouette-hold-beam-blue.webp",
        system: {
            slug: "sheltering-wings-cover",
            duration: { value: 1, unit: "rounds", expiry: "turn-start", sustained: false },
            rules: [
                { key: "FlatModifier", selector: "ac", type: "circumstance", value: 2, slug: "cover" },
                { key: "FlatModifier", selector: "reflex", type: "circumstance", value: 2, slug: "cover", predicate: ["area-effect"] },
            ],
            context: { origin: { actor: caster.uuid, token: null, item: null, spellcasting: null, rollOptions: [] }, target: null, roll: null },
        },
        flags: { [LIB_ID]: { wingsOf: familiar.uuid } },
    }]);
    context.notes?.push?.(t("Wings.Landed", { familiar: famToken.name, ally: allyToken.name }));
}

async function setDown(familiar) {
    const spec = familiar.getFlag(LIB_ID, CARRIED);
    if (!spec) return;
    await familiar.unsetFlag(LIB_ID, CARRIED);
    for (const actor of game.actors) {
        const ids = actor.itemTypes?.effect?.filter((e) => e.getFlag(LIB_ID, "wingsOf") === familiar.uuid).map((e) => e.id) ?? [];
        if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
    }
}

export const FamiliarWings = {
    register() {
        RiderExtensions.registerApplyType("familiar-flies-to", fliesTo);
    },
    registerHooks() {
        // An ally moving near: the holder is offered the item, aimed at that ally.
        Hooks.on("preUpdateToken", (token, changes) => {
            if ("x" in changes || "y" in changes) startOf.set(token.uuid, { x: token._source.x, y: token._source.y });
        });
        Hooks.on("updateToken", async (token, changes) => {
            if (!("x" in changes || "y" in changes) || !game.combat?.started) return;
            const mover = token.actor;
            const from = startOf.get(token.uuid) ?? null;
            startOf.delete(token.uuid);
            for (const holder of game.actors) {
                const items = holder.items?.filter?.((item) => configOf(item, "offeredAt") === "ally-moves-near") ?? [];
                if (!items.length || holder === mover || !mover?.isAllyOf?.(holder)) continue;
                const own = holder.getActiveTokens(true, true)[0];
                if (!own || own.parent !== token.parent) continue;
                const within = Math.max(...items.map((item) => Number(configOf(item, "offeredWithin")) || 15)) / FEET();
                const a = from ?? { x: token._source.x, y: token._source.y };
                const b = { x: token._source.x, y: token._source.y };
                const toCells = (p) => ({ x: p.x / GRID(), y: p.y / GRID() });
                if (segmentDistance(toCells(own._source), toCells(a), toCells(b)) > within + 0.01) continue;
                await offer(holder, "ally-moves-near", `${game.combat.id}:${game.combat.round}:${token.id}:${b.x}:${b.y}`, { target: token });
            }
            // A familiar riding an ally follows it.
            for (const familiar of game.actors.filter((a) => a.getFlag?.(LIB_ID, CARRIED)?.tokenUuid === token.uuid)) {
                if (!isGM()) continue;
                const spec = familiar.getFlag(LIB_ID, CARRIED);
                const ft = familiar.getActiveTokens(true, true)[0];
                if (ft) await ft.update({ x: token._source.x + spec.offset.dx, y: token._source.y + spec.offset.dy }, { animate: false, riderMove: true });
            }
        });
        // The caster's next turn: the familiar hops off, beside the ally where it already is.
        Hooks.on("pf2e.startTurn", async (combatant) => {
            if (!isGM()) return;
            for (const familiar of game.actors.filter((a) => a.getFlag?.(LIB_ID, CARRIED)?.casterUuid === combatant?.actor?.uuid)) await setDown(familiar);
        });
    },
};
