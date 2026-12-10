import { LIB_ID } from "../id.mjs";
import { t } from "../i18n.mjs";
import { CastPipeline } from "../cast-pipeline.mjs";
import { configOf } from "../lib/config-of.mjs";
import { Extensions } from "../targeting/extensions.mjs";
import { coneFacing, excludeSquares, inCone, launchShape, leaveRubble, syncMortarSlots } from "./mortar-modifications.mjs";

/**
 * The light mortar (1.8.0): a Dependent the module keeps for a light-mortar inventor (*Munitions Master*), as it keeps the
 * construct (Docs/adr/0005). pf2e ships the innovation as a class feature and nothing else — no siege weapon, no Aim, Load
 * or Launch. The mortar is a **hazard** actor, pf2e's object with AC, Hardness, Hit Points and Fortitude and Reflex; the
 * inventor carries a 2-Bulk item for it and is granted its six actions, which the use pipeline carries out.
 *
 * "Your light mortar begins as a 1st-level siege weapon … It deals an additional die of damage at 5th level and every 4
 * levels thereafter. Its AC is equal to your inventor class DC, it has Hardness 5 … trained proficiency in Reflex and
 * Fortitude saves, using your Intelligence modifier … 10 Hit Points, plus … 2 plus your Intelligence modifier for each
 * level you have. Its Broken Threshold is equal to half its total Hit Points."
 */

export const MORTAR_ACTION = "mortarAction";
const STATE = "mortarState";
const ITEM = "mortarItem";

/** The mortar's statistics at its inventor's level. Pure. */
export function mortarStatistics({ level, int = 0, classDC = 10 }) {
    const lvl = Math.max(1, Number(level) || 1);
    const rank = lvl >= 15 ? 3 : lvl >= 10 ? 2 : 1;
    const hp = 10 + (2 + Number(int)) * lvl;
    return {
        level: lvl,
        ac: Number(classDC) || 10,
        hardness: lvl >= 15 ? 20 : lvl >= 10 ? 15 : lvl >= 5 ? 10 : 5,
        hp,
        brokenThreshold: Math.floor(hp / 2),
        save: lvl + 2 * rank + Number(int),
        dice: 2 + Math.floor((lvl - 1) / 4),
        speed: 20,
        rangeIncrement: 120,
        burst: 10,
        minimumAim: 10,
    };
}

/** The Launch's DC: the class DC, 2 lower for each range increment past the first. Pure. */
export function launchDC(classDC, distanceFeet, increment = 120, attacksBefore = 0) {
    const increments = Math.max(0, Math.ceil((Number(distanceFeet) || 0) / increment) - 1);
    // "and your multiple attack penalty" (1.8.0): this turn's earlier attacks, 5 for the second, 10 after.
    const map = attacksBefore >= 2 ? 10 : attacksBefore === 1 ? 5 : 0;
    return (Number(classDC) || 10) - 2 * increments - map;
}

/** The actions an owner is granted: kind → [actions, traits]. */
const GRANTS = {
    deploy: [1, ["manipulate"]],
    pack: [2, ["manipulate"]],
    move: [1, ["move"]],
    aim: [1, ["manipulate"]],
    load: [1, ["manipulate"]],
    launch: [1, ["attack", "manipulate"]],
};

const isActiveGM = () => game.user?.isGM && game.users.activeGM?.id === game.user.id;
const hasSlug = (actor, slug) => actor?.items?.some((item) => item.slug === slug) ?? false;

/** An owner's mortar actor, if it has one. */
export function mortarOf(owner) {
    const id = owner?.getFlag?.(LIB_ID, "dependents")?.mortar;
    const actor = id ? game.actors.get(id) : null;
    return actor?.getFlag(LIB_ID, "dependent")?.owner === owner.uuid ? actor : null;
}

const stateOf = (mortar) => mortar?.getFlag(LIB_ID, STATE) ?? {};
const tokenOf = (mortar) => mortar?.getActiveTokens?.(true, false)?.[0] ?? null;
const ownerToken = (owner) => owner?.getActiveTokens?.(true, false)?.[0] ?? null;
const feetBetween = (a, b) => {
    const size = canvas.grid.size;
    const distance = canvas.scene.grid.distance || 5;
    return Math.round((Math.hypot(a.x - b.x, a.y - b.y) / size) * distance);
};

/** The source of the mortar's hazard actor: what pf2e reads for an object. */
function hazardSystem(stats) {
    return {
        "attributes.ac.value": stats.ac,
        "attributes.hardness": stats.hardness,
        "attributes.hp.max": stats.hp,
        "attributes.immunities": [{ type: "object-immunities" }],
        "saves.fortitude.value": stats.save,
        "saves.reflex.value": stats.save,
        "details.level.value": stats.level,
        "traits.size.value": "med",
    };
}

async function ensureMortar(owner) {
    let mortar = mortarOf(owner);
    if (!mortar) {
        mortar = await Actor.create({
            name: t("Mortar.Name", { owner: owner.name }),
            type: "hazard",
            img: "icons/weapons/guns/gun-blunderbuss-bronze.webp",
            ownership: { ...owner.ownership },
            prototypeToken: { actorLink: true, disposition: owner.prototypeToken?.disposition ?? 1, width: 1, height: 1 },
            flags: { [LIB_ID]: { dependent: { owner: owner.uuid, kind: "mortar" }, [STATE]: { deployed: false, loaded: false, aim: null, launched: null } } },
        });
        await owner.setFlag(LIB_ID, "dependents", { ...(owner.getFlag(LIB_ID, "dependents") ?? {}), mortar: mortar.id });
    }
    const stats = mortarStatistics({ level: owner.level, int: owner.system.abilities?.int?.mod ?? 0, classDC: owner.classDCs?.inventor?.dc?.value ?? owner.classDC?.dc?.value });
    const hp = mortar.system.attributes?.hp;
    await mortar.update({
        system: foundry.utils.expandObject({ ...hazardSystem(stats), "attributes.hp.value": Math.min(hp?.value || stats.hp, stats.hp) }),
        [`flags.${LIB_ID}.dependent.stats`]: stats,
    });
    return mortar;
}

/**
 * Carry shot (1.8.0): "A group of 10 carry shot, which weighs 1 Bulk, can be purchased for 5 sp from most shops that sell
 * ammunition." pf2e has none, and cannot write "1 Bulk per 10": it counts Bulk per group only for light items, so its own
 * *backpack catapult stones* (1 Bulk, priced per 10) weigh 10 Bulk a stack. One shot is Light and 5 cp instead — ten are
 * 1 Bulk and 5 sp. Put in the world once a light-mortar inventor is synced, for the GM to hand out or sell.
 */
export function carryShotSource() {
    return {
        type: "ammo",
        name: t("Mortar.CarryShot"),
        img: "systems/pf2e/icons/equipment/consumables/ammunition/backpack-catapult-stone.webp",
        system: {
            slug: "carry-shot",
            description: { value: `<p>${t("Mortar.CarryShotText")}</p>` },
            traits: { value: ["consumable"], rarity: "uncommon", otherTags: [] },
            level: { value: 0 },
            quantity: 10,
            bulk: { value: 0.1 },
            price: { value: { cp: 5 }, per: 1 },
            uses: { value: 1, max: 1, autoDestroy: true },
        },
        flags: { [LIB_ID]: { carryShot: true } },
    };
}

async function ensureCarryShot() {
    if (!game.items || game.items.some((item) => item.slug === "carry-shot")) return;
    await Item.create(carryShotSource());
}

/** The 2-Bulk item the inventor carries, and the six actions. */
async function grant(owner) {
    const carried = owner.items.find((item) => item.getFlag(LIB_ID, ITEM));
    // A copy granted before 1.8.0's carrying rule said "held in one hand"; it is worn as a backpack.
    if (carried && carried.system.usage?.value !== "wornbackpack") await carried.update({ "system.usage.value": "wornbackpack" });
    if (!carried) {
        await owner.createEmbeddedDocuments("Item", [{
            type: "equipment",
            name: t("Mortar.Item"),
            img: "icons/weapons/guns/gun-blunderbuss-bronze.webp",
            system: { bulk: { value: 2 }, usage: { value: "wornbackpack" }, equipped: { carryType: "worn" } },
            flags: { [LIB_ID]: { [ITEM]: true } },
        }]);
    }
    const have = new Set(owner.itemTypes.action.map((item) => item.getFlag(LIB_ID, MORTAR_ACTION)).filter(Boolean));
    const missing = Object.entries(GRANTS).filter(([kind]) => !have.has(kind));
    if (missing.length === 0) return;
    await owner.createEmbeddedDocuments("Item", missing.map(([kind, [actions, traits]]) => ({
        type: "action",
        name: t(`Mortar.Action.${kind}`),
        img: "icons/weapons/guns/gun-blunderbuss-bronze.webp",
        system: { actionType: { value: "action" }, actions: { value: actions }, traits: { value: traits, rarity: "common" },
            description: { value: `<p>${t(`Mortar.Text.${kind}`)}</p>` } },
        flags: { [LIB_ID]: { [MORTAR_ACTION]: kind } },
    })));
}

/** Eight compass points and a stay, for Deploy and Move. */
const POINTS = { nw: [-1, -1], n: [0, -1], ne: [1, -1], w: [-1, 0], e: [1, 0], sw: [-1, 1], s: [0, 1], se: [1, 1] };

async function askDirection(title, maxFeet = null) {
    const step = canvas.scene.grid.distance || 5;
    const feet = maxFeet ? Array.from({ length: Math.floor(maxFeet / step) }, (_, i) => (i + 1) * step) : null;
    const select = feet ? `<p><select name="feet">${feet.map((f) => `<option value="${f}" ${f === maxFeet ? "selected" : ""}>${f} ft.</option>`).join("")}</select></p>` : "";
    return foundry.applications.api.DialogV2.wait({
        window: { title },
        content: `<p>${t("Mortar.Direction")}</p>${select}`,
        buttons: Object.keys(POINTS).map((point) => ({ action: point, label: t(`Move.Direction.${point}`),
            callback: (_event, button) => ({ point, feet: Number(button.form?.elements?.feet?.value) || step }) })),
        rejectClose: false,
    });
}

/** Refusals and the actions that are done before their card is posted. A falsy answer refuses. */
/** What a use does to the mortar: a granted action's own kind, or a Launch for a feat that runs one (`launchesMortar`). */
function kindOf(item) {
    if (configOf(item, "mortarEfficiency")) return "efficiency";
    if (configOf(item, "mortarRecoil")) return "recoil";
    return item?.getFlag?.(LIB_ID, MORTAR_ACTION) ?? (configOf(item, "launchesMortar") ? "launch" : null);
}

/** What an Engineer's Efficiency chose to do after its Aim, waiting for its after stage: item uuid → kind. */
const efficiencyChoice = new Map();

async function before(item, forced = null) {
    const kind = forced ?? kindOf(item);
    if (!kind) return true;
    const owner = item.actor;
    const mortar = mortarOf(owner);
    const state = stateOf(mortar);
    const refuse = (key, data = {}) => { ui.notifications?.warn(t(key, { name: item.name, ...data })); return false; };
    if (!mortar) return refuse("Mortar.NoMortar");
    if (kind !== "deploy" && !state.deployed) return refuse("Mortar.NotDeployed");
    const self = ownerToken(owner);
    const placed = tokenOf(mortar);
    const size = canvas.grid.size;
    if (kind === "deploy") {
        if (state.deployed) return refuse("Mortar.Deployed");
        if (!self) return refuse("Mortar.NoToken");
        const answer = await askDirection(item.name);
        if (!answer?.point) return false;
        const [dx, dy] = POINTS[answer.point];
        const source = (await mortar.getTokenDocument({ x: self.document.x + dx * size * (dx > 0 ? self.document.width : 1), y: self.document.y + dy * size * (dy > 0 ? self.document.height : 1) })).toObject();
        await canvas.scene.createEmbeddedDocuments("Token", [source]);
        await mortar.setFlag(LIB_ID, STATE, { ...state, deployed: true });
        return true;
    }
    if (kind === "pack") {
        if (placed) await placed.document.delete();
        await clearAimMarker(mortar);
        await mortar.setFlag(LIB_ID, STATE, { ...state, deployed: false, aim: null });
        return true;
    }
    if (kind === "move") {
        const speed = Math.min(Number(owner.system.movement?.speeds?.land?.value ?? owner.system.attributes?.speed?.value) || 25, mortarStatistics({ level: owner.level }).speed);
        const answer = await askDirection(item.name, speed);
        if (!answer?.point) return false;
        const [dx, dy] = POINTS[answer.point];
        const squares = Math.floor(answer.feet / (canvas.scene.grid.distance || 5));
        const shift = { x: dx * squares * size, y: dy * squares * size };
        if (self) await self.document.update({ x: self.document._source.x + shift.x, y: self.document._source.y + shift.y });
        if (placed) await placed.document.update({ x: placed.document._source.x + shift.x, y: placed.document._source.y + shift.y });
        if (state.aim) await setAim(mortar, { x: state.aim.x + shift.x, y: state.aim.y + shift.y });
        return true;
    }
    // *Recoiling Relocation* (1.8.0): "You and your light mortar move up to the light mortar's Speed in the direction of
    // your choice. You must end this movement adjacent" — both by the same steps, so adjacency holds; the Aim stays.
    if (kind === "recoil") {
        if (!self || !placed || feetBetween(self.center, placed.center) > 5 * Math.max(1, self.document.width)) return refuse("Mortar.NotAdjacent");
        const answer = await askDirection(item.name, mortarStatistics({ level: owner.level }).speed);
        if (!answer?.point) return false;
        const [dx, dy] = POINTS[answer.point];
        const squares = Math.floor(answer.feet / (canvas.scene.grid.distance || 5));
        const shift = { x: dx * squares * size, y: dy * squares * size };
        await self.document.update({ x: self.document._source.x + shift.x, y: self.document._source.y + shift.y });
        await placed.document.update({ x: placed.document._source.x + shift.x, y: placed.document._source.y + shift.y });
        return true;
    }
    if (kind === "aim") {
        // The corner nearest the targeted creature's centre, or the one the user picks on the canvas.
        const target = [...(game.user.targets ?? [])][0];
        const point = target ? target.center : null;
        if (!point) return refuse("Mortar.AimTarget");
        const corner = { x: Math.round(point.x / size) * size, y: Math.round(point.y / size) * size };
        if (placed && feetBetween(placed.center, corner) < mortarStatistics({ level: owner.level }).minimumAim) return refuse("Mortar.TooClose");
        await setAim(mortar, corner);
        // The square the targeted creature stands in, for a Launch that targets one square (*Focused Fire*).
        await mortar.setFlag(LIB_ID, STATE, { ...stateOf(mortar), square: { x: target.document._source.x, y: target.document._source.y } });
        return true;
    }
    if (kind === "load") {
        if (state.loaded) return refuse("Mortar.Loaded");
        const shot = owner.items.find((owned) => owned.slug === "carry-shot" || /carry shot/i.test(owned.name));
        if (!shot || (Number(shot.quantity) || 0) < 1) return refuse("Mortar.NoShot");
        await shot.update({ "system.quantity": shot.quantity - 1 });
        await mortar.setFlag(LIB_ID, STATE, { ...state, loaded: true });
        return true;
    }
    // *Engineer's Efficiency* (1.8.0): "You Aim your light mortar, then either Load or Launch it" — once per turn, adjacent,
    // the Aim's and the chosen action's own refusals all standing.
    if (kind === "efficiency") {
        if (!self || !placed || feetBetween(self.center, placed.center) > 5 * Math.max(1, self.document.width)) return refuse("Mortar.NotAdjacent");
        if (state.efficiency && state.efficiency === turnOf()) return refuse("Mortar.OncePerTurn");
        if (!(await before(item, "aim"))) return false;
        const choice = await foundry.applications.api.DialogV2.wait({
            window: { title: item.name },
            content: `<p>${t("Mortar.EfficiencyAsk")}</p>`,
            buttons: [{ action: "load", label: t("Mortar.Load") }, { action: "launch", label: t("Mortar.Launch") }],
            rejectClose: false,
        });
        if (!choice || !(await before(item, choice))) return false;
        await mortar.setFlag(LIB_ID, STATE, { ...stateOf(mortar), efficiency: turnOf() });
        efficiencyChoice.set(item.uuid, choice);
        return true;
    }
    if (kind === "launch") {
        if (!state.loaded) return refuse("Mortar.NotLoaded");
        if (!state.aim) return refuse("Mortar.NotAimed");
        if (!self || !placed || feetBetween(self.center, placed.center) > 5 * Math.max(1, self.document.width)) return refuse("Mortar.NotAdjacent");
        if (state.launched && state.launched === roundKey()) return refuse("Mortar.OncePerRound");
        return true;
    }
    return true;
}

function turnOf() {
    const combat = game.combat;
    return combat?.started ? `${combat.id}:${combat.round}:${combat.turn}` : `t${Math.floor(game.time.worldTime / 6)}`;
}

function roundKey() {
    const combat = game.combat;
    return combat?.started ? `${combat.id}:${combat.round}` : `t${Math.floor(game.time.worldTime / 6)}`;
}

async function clearAimMarker(mortar) {
    const id = stateOf(mortar).marker;
    const drawing = id ? canvas.scene.drawings.get(id) : null;
    if (drawing) await drawing.delete();
}

/** The Aim marker: a 10-foot circle drawn at the corner, kept on the mortar's state. */
async function setAim(mortar, corner) {
    await clearAimMarker(mortar);
    const size = canvas.grid.size;
    const radius = (10 / (canvas.scene.grid.distance || 5)) * size;
    const [drawing] = await canvas.scene.createEmbeddedDocuments("Drawing", [{
        x: corner.x - radius, y: corner.y - radius, shape: { type: "e", width: radius * 2, height: radius * 2 },
        strokeColor: "#d9534f", strokeWidth: 3, fillType: 0, text: t("Mortar.AimLabel"), fontSize: 24,
    }]);
    await mortar.setFlag(LIB_ID, STATE, { ...stateOf(mortar), aim: corner, marker: drawing?.id ?? null });
}

/** The extra damage a Launch takes "as if it were a Strike": Overdrive's and the offensive boost's. */
function launchExtras(owner) {
    const parts = [];
    const overdrive = owner.itemTypes.effect.find((effect) => effect.slug === "effect-overdrive");
    if (overdrive) {
        const options = owner.getRollOptions();
        const int = owner.system.abilities?.int?.mod ?? 0;
        const base = options.includes("self:effect:overdrive-critical-success") ? int : options.includes("self:effect:overdrive-success") ? Math.floor(int / 2) : 0;
        const ladder = ["expert-overdrive", "master-overdrive", "legendary-overdrive"].reduce((best, slug, i) => (hasSlug(owner, slug) ? i + 1 : best), 0);
        const failed = options.includes("overdrive:failure");
        const flat = failed ? 1 : base + ladder;
        if (flat) parts.push(String(flat));
    }
    const boost = hasSlug(owner, "offensive-boost") ? owner.flags?.system?.inventor?.offensiveBoost : null;
    return { flat: parts, boost };
}

/**
 * A Launch: the burst at the Aim, one damage roll, a basic Reflex save each against the class DC. Since 1.8.0 a feat
 * that runs one may shape it (`launchesMortar`): `area: "square"` — only the aimed creature's square (*Focused Fire*);
 * `extraDice`; `creatureDamage` and `objectDamage`, multipliers on the rolled damage before the save (*Burrowing Shot*'s
 * half to creatures and double to objects and structures — an object, a hazard or a vehicle, takes it with no save).
 */
async function launch(item, opts = {}) {
    const owner = item.actor;
    const mortar = mortarOf(owner);
    const state = stateOf(mortar);
    const placed = tokenOf(mortar);
    if (!mortar || !placed || !state.aim) return;
    const stats = mortarStatistics({ level: owner.level, int: owner.system.abilities?.int?.mod ?? 0, classDC: owner.classDCs?.inventor?.dc?.value ?? owner.classDC?.dc?.value });
    const distance = feetBetween(placed.center, state.aim);
    const { AttackLedger } = await import("../economy/attack-ledger.mjs");
    const dc = launchDC(stats.ac, distance, stats.rangeIncrement, AttackLedger.attacksThisTurn(owner));
    const { flat, boost } = launchExtras(owner);
    // The modifications' choices and what they always do (`mortar-modifications.mjs`); closing the question calls it off.
    const shape = await launchShape(mortar);
    if (!shape) return;
    const DamageRoll = CONFIG.Dice.rolls.find((cls) => cls.name === "DamageRoll");
    const dice = stats.dice + (Number(opts.extraDice) || 0);
    const flavor = [shape.damageType, ...shape.materials].join(",");
    const formula = `(${dice}d${shape.die}${flat.length ? ` + ${flat.join(" + ")}` : ""})[${flavor}]${boost ? `, 1d6[${boost}]` : ""}`;
    const roll = await new DamageRoll(formula).evaluate();
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: owner }), flavor: t("Mortar.LaunchFlavor", { dc, distance }) });
    const radius = (stats.burst / (canvas.scene.grid.distance || 5)) * canvas.grid.size;
    const inSquare = (token) => state.square && token.document._source.x <= state.square.x && state.square.x < token.document._source.x + canvas.grid.size * token.document.width
        && token.document._source.y <= state.square.y && state.square.y < token.document._source.y + canvas.grid.size * token.document.height;
    // *Narrow Blast*: a 20-foot cone from the point of impact, straight away from the inventor or 45° to either side.
    const self = tokenOf(owner);
    const coneLength = (20 / (canvas.scene.grid.distance || 5)) * canvas.grid.size;
    const coneAngle = shape.cone !== null && self ? coneFacing(self.center, state.aim, shape.cone) : null;
    const reach = (token) => (canvas.grid.size * (token.document.width - 1)) / 2;
    let caught = canvas.tokens.placeables.filter((token) => token.actor && token.actor !== mortar && (opts.area === "square"
        ? inSquare(token)
        : coneAngle !== null
            ? inCone(token.center, state.aim, coneAngle, coneLength + reach(token))
            : Math.hypot(token.center.x - state.aim.x, token.center.y - state.aim.y) <= radius + reach(token)));
    // *Precise Blast*: up to Intelligence-modifier squares left out of the blast.
    if (shape.precise) caught = await excludeSquares(caught, owner.system.abilities?.int?.mod ?? 0);
    const rollOptions = new Set(["item:trait:attack", ...(shape.nonlethal ? ["nonlethal"] : [])]);
    for (const token of caught) {
        const object = token.actor.isOfType?.("hazard", "vehicle", "loot") ?? false;
        // *Earthbreaker*: "dealing half damage".
        const scale = (object ? Number(opts.objectDamage) || 1 : Number(opts.creatureDamage) || 1) * (shape.downward ? 0.5 : 1);
        const statistic = object ? null : token.actor.getStatistic?.("reflex");
        const save = statistic ? await statistic.roll({ dc: { value: dc }, skipDialog: true, item, extraRollOptions: ["damaging-effect"] }) : null;
        const multiplier = [2, 1, 0.5, 0][save?.degreeOfSuccess ?? 1];
        if (!multiplier) continue;
        const damage = await new DamageRoll(`(${Math.floor(Math.floor(roll.total * scale) * multiplier)})[${flavor}]`).evaluate();
        await token.actor.applyDamage({ damage, token: token.document, item, rollOptions });
    }
    // *Earthbreaker*: "but creating difficult terrain in the blast area".
    if (shape.downward) await leaveRubble(state.aim, radius, t("MortarMod.earthbreaker.Name"));
    await mortar.setFlag(LIB_ID, STATE, { ...stateOf(mortar), loaded: false, launched: roundKey() });
    // A Launch is an attack for the multiple attack penalty: the next one this turn counts it.
    AttackLedger.record(owner, { item: item.id });
    // What a Launch triggers — *Recoiling Relocation* (`economy/offered-at.mjs`).
    const { offer } = await import("../economy/offered-at.mjs");
    await offer(owner, "mortar-launch", `launch:${roundKey()}`);
}

/**
 * *Light mortar*: "either worn as a backpack or carried in one hand while packed" (1.8.0). Worn (not in a container),
 * held in one hand, or dropped — nothing else. Pure.
 */
export function mortarCarryAllowed({ carryType, handsHeld = 0, containerId = null }) {
    if (carryType === "worn") return !containerId;
    if (carryType === "held") return Number(handsHeld) === 1;
    if (carryType === "dropped") return true;
    return false;
}

export const Mortar = {
    mortarOf,

    registerHooks() {
        Hooks.on("preUpdateItem", (item, changes) => {
            if (!item.getFlag?.(LIB_ID, ITEM)) return;
            const equipped = item.system.equipped ?? {};
            const next = {
                carryType: foundry.utils.getProperty(changes, "system.equipped.carryType") ?? equipped.carryType,
                handsHeld: foundry.utils.getProperty(changes, "system.equipped.handsHeld") ?? equipped.handsHeld,
                containerId: foundry.utils.hasProperty(changes, "system.containerId") ? foundry.utils.getProperty(changes, "system.containerId") : item.system.containerId,
            };
            if (mortarCarryAllowed(next)) return;
            ui.notifications?.warn(t("Mortar.CarryRefused"));
            return false;
        });
    },

    /** Create and keep the mortar in step with its inventor; grant the item and the actions. Active GM only. */
    async sync(owner) {
        if (!isActiveGM() || !hasSlug(owner, "light-mortar-innovation")) return;
        await ensureMortar(owner);
        await grant(owner);
        await ensureCarryShot();
        const mortar = mortarOf(owner);
        const deploy = owner.itemTypes.action.find((item) => item.getFlag(LIB_ID, MORTAR_ACTION) === "deploy");
        if (mortar) await syncMortarSlots(owner, mortar, deploy);
    },

    register() {
        CastPipeline.before("the light mortar's actions", 3, (item) => before(item), { doors: ["action", "feat"] });
        CastPipeline.after("a light mortar Launched", 45, async (cast, item) => {
            const kind = kindOf(item) === "efficiency" ? efficiencyChoice.get(item.uuid) : kindOf(item);
            efficiencyChoice.delete(item.uuid);
            if (kind === "launch") await launch(item, configOf(item, "launchesMortar") ?? {});
        }, { doors: ["action", "feat"] });
        // Explode around the mortar: "you can choose to exclude the square you are in from the emanation" (1.8.0).
        Extensions.registerAfterAim("the inventor's square left out of the mortar's emanation", 44, async (config, _regions, originToken) => {
            if (config?.area?.type !== "emanation" || originToken?.actor?.getFlag?.(LIB_ID, "dependent")?.kind !== "mortar") return;
            const owner = config.item?.actor;
            const own = [...(game.user?.targets ?? [])].find((token) => token.actor === owner);
            if (!own) return;
            const out = await foundry.applications.api.DialogV2.confirm({ window: { title: config.item.name }, content: `<p>${t("Mortar.ExcludeOwn", { actor: owner.name })}</p>`, rejectClose: false });
            if (out) own.setTarget(false, { user: game.user, releaseOthers: false });
        });
    },
};

