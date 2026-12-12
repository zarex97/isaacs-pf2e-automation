import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { familiarOf } from "../riders/companion.mjs";
import { ADDED_TRAITS } from "./arms-strike.mjs";

/**
 * A swarm scattered by the familiar (`scatterSwarm`, 1.9.0). *Scatter Swarm*: "A swarm that shares a space with your
 * familiar takes damage equal to the swarm's weakness to area damage. You choose whether this is acid, cold, electricity,
 * or fire damage, and this action gains the trait of the damage type you choose."
 *
 * `scatterSwarm: { types }`: the use is refused unless a creature with the swarm trait shares a square with the user's
 * familiar; the user picks one of `types` (and the swarm, if there are several), the use's card gains that type as a
 * trait, and the swarm takes damage of that type equal to its weakness to area damage.
 */

const chosen = new Map();

function overlaps(a, b, grid) {
    const box = (tk) => ({ x: tk.x, y: tk.y, w: (tk.width ?? 1) * grid, h: (tk.height ?? 1) * grid });
    const p = box(a);
    const q = box(b);
    return p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
}

/** The swarms sharing a square with the token. */
export function swarmsWith(token, tokens, grid) {
    return tokens.filter((other) => other !== token && other.actor?.system?.traits?.value?.includes?.("swarm") && overlaps(token, other, grid));
}

/** A creature's weakness to area damage, or 0. Pure over the actor. */
export function areaWeakness(actor) {
    return Number((actor?.system?.attributes?.weaknesses ?? []).find((w) => w.type === "area-damage")?.value) || 0;
}

async function before(item) {
    const spec = configOf(item, "scatterSwarm");
    if (!spec) return true;
    const familiar = familiarOf(item.actor);
    const token = familiar?.getActiveTokens?.(true, true)?.[0];
    const scene = token?.parent;
    const swarms = token ? swarmsWith(token, scene.tokens.contents, scene.grid.size) : [];
    if (!swarms.length) {
        ui.notifications.warn(t("ScatterSwarm.None", { familiar: familiar?.name ?? "" }));
        return false;
    }
    const types = spec.types ?? ["acid", "cold", "electricity", "fire"];
    const type = await foundry.applications.api.DialogV2.wait({
        window: { title: item.name }, content: `<p>${t("ScatterSwarm.Type")}</p>`,
        buttons: types.map((value) => ({ action: value, label: game.i18n.localize(CONFIG.PF2E?.damageTypes?.[value] ?? value) })),
        rejectClose: false,
    });
    if (!type) return false;
    let swarm = swarms[0];
    if (swarms.length > 1) {
        const id = await foundry.applications.api.DialogV2.wait({ window: { title: item.name }, content: `<p>${t("ScatterSwarm.Which")}</p>`, buttons: swarms.map((s) => ({ action: s.id, label: s.name })), rejectClose: false });
        swarm = swarms.find((s) => s.id === id);
        if (!swarm) return false;
    }
    chosen.set(item.uuid, { type, swarmUuid: swarm.uuid });
    return true;
}

async function after(_cast, item) {
    const pick = chosen.get(item?.uuid);
    if (!pick) return;
    chosen.delete(item.uuid);
    const swarm = fromUuidSync(pick.swarmUuid);
    const amount = areaWeakness(swarm?.actor);
    if (!swarm?.actor) return;
    if (amount <= 0) {
        await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: item.actor }), content: `<p>${t("ScatterSwarm.NoWeakness", { swarm: swarm.name })}</p>` });
        return;
    }
    const DamageRoll = CONFIG.Dice.rolls.find((cls) => cls.name === "DamageRoll");
    const roll = await new DamageRoll(`${amount}[${pick.type}]`).evaluate();
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: item.actor }), flavor: t("ScatterSwarm.Flavor", { name: item.name, swarm: swarm.name }) });
    await swarm.actor.applyDamage({ damage: roll, token: swarm });
}

export const ScatterSwarm = {
    register() {
        CastPipeline.before("a swarm the familiar shares a space with", 12, before, { doors: ["action", "feat"] });
        CastPipeline.after("a swarm scattered", 41, after, { doors: ["action", "feat"] });
    },
    registerHooks() {
        // "This action gains the trait of the damage type you choose": stamped on the use's own card.
        Hooks.on("preCreateChatMessage", (message) => {
            const uuid = message.flags?.pf2e?.origin?.uuid;
            const pick = uuid ? chosen.get(uuid) : null;
            if (pick) message.updateSource({ [`flags.${LIB_ID}.${ADDED_TRAITS}`]: [pick.type] });
        });
    },
};
