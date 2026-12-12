import { LIB_ID } from "../id.mjs";

/**
 * An emanation that moves with its holder and gives everyone else inside a written-out effect (1.8.0). *Maelstromic
 * Destabilizer*: "while all creatures not immune to spirit damage in a 10-foot emanation gains weakness 2 to spirit
 * damage". pf2e's own `Aura` gives only an effect that is an item somewhere; this gives rules. A written-out rider
 * effect with `emanates: { radius, label, rules, notImmuneTo }` keeps, on every other creature within `radius` feet of its
 * holder — not immune to `notImmuneTo` — an effect of those `rules`, put on as one comes within and taken off as it
 * leaves or the holder's effect ends. *(1.9.0)* `allies: true` reaches only the holder's allies (a familiar's, its master
 * too), and `radius: 0` only creatures sharing its space — *Familiar of Swarm's Heart*'s concealment.
 */

const FROM = "emanatedBy";

/** Whether a creature takes it: not the holder, not immune. Pure. */
export function takesIt({ isHolder, immunities = [], ally = true }, notImmuneTo, alliesOnly = false) {
    if (isHolder) return false;
    if (alliesOnly && !ally) return false;
    return !(notImmuneTo && immunities.includes(notImmuneTo));
}

const holders = (scene) => [...(scene?.tokens ?? [])].flatMap((token) => (token.actor?.itemTypes?.effect ?? [])
    .filter((e) => e.flags?.[LIB_ID]?.emanates).map((effect) => ({ token, effect })));

const centre = (token) => {
    const size = canvas.grid.size;
    return { x: token._source.x + (token.width * size) / 2, y: token._source.y + (token.height * size) / 2 };
};

const footprint = (token) => {
    const size = canvas.grid.size;
    return { x: token._source.x, y: token._source.y, w: Math.max(token.width, 1) * size, h: Math.max(token.height, 1) * size };
};

/** Do two footprints share any space? Pure. */
export function overlap(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

async function sweep(scene) {
    if (game.users.activeGM?.id !== game.user.id || scene !== canvas.scene) return;
    const sources = holders(scene);
    for (const token of scene.tokens) {
        const actor = token.actor;
        if (!actor) continue;
        const held = actor.itemTypes.effect.filter((e) => e.flags?.[LIB_ID]?.[FROM]);
        const wanted = sources.filter(({ token: from, effect }) => {
            const spec = effect.flags[LIB_ID].emanates;
            const immunities = (actor.attributes?.immunities ?? []).map((i) => i.type);
            const ally = from.actor === actor || !!from.actor?.isAllyOf?.(actor);
            if (!takesIt({ isHolder: from.actor === actor, immunities, ally }, spec.notImmuneTo, spec.allies === true)) return false;
            const radius = Number.isFinite(Number(spec.radius)) ? Number(spec.radius) : 5;
            // Radius 0: sharing its space — the two footprints overlap (a Tiny holder's centre is off the grid).
            if (radius === 0) return overlap(footprint(from), footprint(token));
            return canvas.grid.measurePath([centre(from), centre(token)]).distance <= radius;
        });
        const keep = new Set(wanted.map(({ effect }) => effect.uuid));
        const stale = held.filter((e) => !keep.has(e.flags[LIB_ID][FROM])).map((e) => e.id);
        if (stale.length) await actor.deleteEmbeddedDocuments("Item", stale);
        const have = new Set(held.map((e) => e.flags[LIB_ID][FROM]));
        const add = wanted.filter(({ effect }) => !have.has(effect.uuid)).map(({ effect }) => {
            const spec = effect.flags[LIB_ID].emanates;
            return {
                type: "effect", name: spec.label ? game.i18n.localize(spec.label) : effect.name, img: effect.img,
                system: { rules: spec.rules ?? [], duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, tokenIcon: { show: true } },
                flags: { [LIB_ID]: { [FROM]: effect.uuid } },
            };
        });
        if (add.length) await actor.createEmbeddedDocuments("Item", add);
    }
}

export const Emanates = {
    registerHooks() {
        Hooks.on("updateToken", (token, changes) => {
            if (changes.x !== undefined || changes.y !== undefined) void sweep(token.parent);
        });
        const onEffect = (item) => {
            if (item.type === "effect" && item.flags?.[LIB_ID]?.emanates) void sweep(canvas.scene);
        };
        Hooks.on("createItem", onEffect);
        Hooks.on("deleteItem", onEffect);
    },
};
