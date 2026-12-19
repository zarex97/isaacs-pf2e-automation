/**
 * The Oracle's feats beside the Default's, its domains and the curses that answer what the Roster does: each read from
 * `packs/pf2e/feats/class/oracle/**` and `class-features/curse-of-*.json`.
 *
 *   extraActions(K, cfg, actions)   their actions, and the variants they make of the Build's spells
 *   extraPlugins(K, cfg)            what they answer, and the three curses read off a foe's action
 *   extraGate(K, cfg)               when the policy may take them
 *
 * `K` carries oracle.mjs's own helpers: `cursebound`, `raise`, `revelation`.
 */
import { addEffect, concealmentDC, has, removeCondition } from "../../rules/conditions.mjs";
import { CRITICAL_SUCCESS, judge } from "../../rules/degree.mjs";
import { rollFormula } from "../../rules/dice.mjs";
import { dealDamage, heal, saveAction, traitsOf } from "../../engine/actions.mjs";
import { distance, foesOf, isUp, saveOf } from "../../engine/state.mjs";
import { effectValue, isPricing, threatPerAction } from "../../policy/greedy.mjs";
import { castable } from "../casting.mjs";
import { domain } from "../domains.mjs";
import { cond } from "../wizard.mjs";

/** The domain each mystery's oracle takes, of the four it offers: the one whose spells a fight reads best. */
const DOMAIN = { ancestors: "death", ashes: "fire", battle: "destruction", blight: "decay", bones: "death", cosmos: "moon", flames: "fire", life: "healing", lore: "magic", tempest: "lightning", time: "fate" };
/** The revelation another mystery lends (Diverse Mystery), and the one Paradoxical Mystery adds. */
const LENT = { flames: "thunderburst", default: "whirling-flames" };

/** Everything the domains bring, as `{ actions, plugins }`. */
export function domains(cfg) {
    const f = cfg.feats;
    const out = f.has("domain-acumen") ? domain(DOMAIN[cfg.mystery], cfg.c, cfg.rank, { advanced: f.has("domain-fluency"), key: cfg.key }) : { actions: [], plugins: [] };
    // paradoxical-mystery.json (20th): each day one domain spell or another mystery's revelation: Moonbeam, or Fire Ray where the moon is held.
    if (f.has("paradoxical-mystery")) {
        const more = domain(DOMAIN[cfg.mystery] === "moon" ? "fire" : "moon", cfg.c, cfg.rank, { key: cfg.key });
        out.actions.push(...more.actions);
        out.plugins.push(...more.plugins);
    }
    return { actions: out.actions.map((a) => (a.resource?.focus ? { ...a, revelation: true } : a)), plugins: out.plugins };
}

export function extraActions(K, cfg, actions) {
    const f = cfg.feats;
    const { c, top } = cfg;
    const out = [];
    if (f.has("mysterious-repertoire")) {
        // mysterious-repertoire.json (14th): one spell off the divine list: Chain Lightning, at the highest rank.
        out.push(...castable("chain-lightning", c, Math.max(6, top)).map((a) => ({ ...a, feature: "mysterious-repertoire" })));
    }
    if (f.has("diverse-mystery")) {
        // diverse-mystery.json (16th): another mystery's revelation, cursebound, with that curse's first stage for a minute.
        const slug = LENT[cfg.mystery] ?? LENT.default;
        const a = K.revelation(slug, c, cfg.rank);
        if (a) out.push({ ...a, id: `${a.id}-diverse`, feature: "diverse-mystery", cursebound: true, lent: slug });
    }
    if (f.has("trial-by-skyfire")) {
        // trial-by-skyfire.json (10th), 1 action: for a minute, at the end of each of its turns, fire on all within 10 feet, the oracle too: 2d6, or 4d6 and 15 feet from cursebound 3.
        const caught = (fight, owner) => foesOf(fight, owner).filter((x) => isUp(x) && distance(x, owner) <= (K.cursebound(owner) >= 3 ? 15 : 10));
        out.push({
            id: "trial-by-skyfire", name: "Trial by Skyfire", kind: "custom", cost: 1, traits: ["concentrate", "cursebound", "fire", "oracle"], feature: "trial-by-skyfire", cursebound: true,
            candidates: (fight, owner) => (owner.memory.skyfire || !caught(fight, owner).length ? [] : [{ targets: [] }]),
            score: (fight, owner) => (K.cursebound(owner) >= 3 ? 14 : 7) * 0.6 * 2 * (caught(fight, owner).length - 0.6),
            run: (fight, owner) => { owner.memory.skyfire = true; },
        });
    }
    if (f.has("surging-might")) {
        // surging-might.json (8th), 1 action: the next spell ignores the oracle's level of resistance to spirit, vitality and void.
        const types = ["spirit", "vitality", "void"];
        for (const a of actions) {
            if (!a.spell || !Array.isArray(a.damage) || !a.damage.some((d) => types.includes(d.type)) || (a.cost ?? 2) > 2) continue;
            out.push({ ...a, cost: (a.cost ?? 2) + 1, shape: "surging-might", shapeCost: 1, ignoresResistance: [{ amount: cfg.level, types }], name: `${a.name ?? a.id} [Surging Might]` });
        }
    }
    if (f.has("portentous-spell")) {
        // portentous-spell.json (16th), 1 action: whoever the next spell hits, or who fails its save, is fascinated with the oracle to its next turn.
        const held = cond("fascinated", 1, 1);
        const add = (e, k) => [...(e?.[k] ?? []), held];
        for (const a of actions) {
            if (!a.spell || !["save", "strike"].includes(a.kind) || (a.cost ?? 2) > 2) continue;
            out.push({ ...a, cost: (a.cost ?? 2) + 1, shape: "portentous-spell", shapeCost: 1, name: `${a.name ?? a.id} [Portentous]`,
                ...(a.kind === "save" ? { effects: { ...(a.effects ?? {}), failure: add(a.effects, "failure"), criticalFailure: add(a.effects, "criticalFailure") } } : { onHit: [...(a.onHit ?? []), held] }) });
        }
    }
    if (f.has("blaze-of-revelation")) {
        // blaze-of-revelation.json (18th), free, at cursebound 4: for a minute one revelation spell a turn costs no Focus Point. Then Fortitude, DC 40, or drained: kept for the day's last fight.
        out.push({
            id: "blaze-of-revelation", name: "Blaze of Revelation", kind: "custom", cost: 0, traits: ["oracle"], feature: "blaze-of-revelation",
            candidates: (fight, owner) => (K.cursebound(owner) >= 4 && !owner.memory.blaze && fight.fightsLeft <= 1 ? [{ targets: [] }] : []),
            // It goes first as a turn is chosen; a plan being priced (what foes think the oracle is worth) leaves it out.
            score: () => (isPricing() ? 0 : 1e4),
            run: (fight, owner) => { owner.memory.blaze = true; },
        });
        for (const a of actions) if (a.revelation && a.resource?.focus) out.push({ ...a, resource: undefined, blazing: true, name: `${a.name ?? a.id} [Blaze]` });
    }
    if (f.has("meddling-futures")) {
        // meddling-futures.json (2nd), free, once a turn: a spirit of four; the next action must be of its kind (a Strike, a skill, a spell, a Stride) or pass a DC 6 flat check; a spell of the Sage's gains its rank in damage (3 more from cursebound 3).
        out.push({
            id: "meddling-futures", name: "Meddling Futures", kind: "custom", cost: 0, traits: ["concentrate", "cursebound", "oracle"], feature: "meddling-futures", cursebound: true,
            candidates: (fight, owner) => (owner.memory.spirit || owner.memory.spiritRound === fight.round ? [] : [{ targets: [] }]),
            // One time in four the spell gains its rank; three in four it is lost one time in four.
            score: (fight, owner) => 0.25 * cfg.rank * 1.5 - 0.75 * 0.25 * 2 * threatPerAction(fight, owner),
            run: (fight, owner) => { owner.memory.spirit = ["warrior", "adept", "sage", "wanderer"][fight.rng.die(4) - 1]; owner.memory.spiritRound = fight.round; },
        });
    }
    if (f.has("thousand-visions")) {
        // thousand-visions.json (4th), free: for a minute no flat check for the concealed within 30 feet, and everything past it is blurred: when its foes are near and veiled.
        const veiled = (fight, owner) => foesOf(fight, owner).filter((x) => isUp(x) && distance(x, owner) <= 30 && concealmentDC(x, owner) === 5);
        out.push({
            id: "thousand-visions", name: "Thousand Visions", kind: "custom", cost: 0, traits: ["concentrate", "cursebound", "oracle", "prediction"], feature: "thousand-visions", cursebound: true,
            candidates: (fight, owner) => (!owner.effects.some((e) => e.slug === "thousand-visions") && veiled(fight, owner).length && foesOf(fight, owner).every((x) => !isUp(x) || distance(x, owner) <= 30) ? [{ targets: [] }] : []),
            score: (fight, owner) => 0.2 * 2 * threatPerAction(fight, owner),
            run: (fight, owner) => addEffect(owner, { slug: "thousand-visions", feature: "thousand-visions", seesConcealed: 30, modifiers: [], expiry: { of: owner.id, phase: "start", turns: 10 } }, owner.id),
        });
    }
    return out;
}

export function extraGate(K, cfg) {
    return (cand, { fight, actor, base }) => {
        const a = cand.action;
        if (a.blazing) return actor.memory.blaze && actor.memory.blazeRound !== fight.round ? undefined : 0;
        // Eradicate Undeath is for the undead alone.
        if (a.only === "undead" && !cand.targets.some((t) => (t.spec.traits ?? []).includes("undead"))) return 0;
        // A fascinated foe cannot concentrate on others: worth about half a spellcaster's turn when the save is failed or the attack hits.
        if (a.shape === "portentous-spell") {
            const casters = cand.targets.filter((t) => t.spec.actions.some((x) => x.spell)).length;
            return base + 0.4 * cand.targets.filter((t) => t.spec.actions.some((x) => x.spell)).reduce((s, t) => s + effectValue(fight, actor, t, { type: "condition", slug: "stunned", value: 1 }), 0) * (casters ? 1 : 0);
        }
        return undefined;
    };
}

export function extraPlugins(K, cfg) {
    const f = cfg.feats;
    const { mystery, level } = cfg;
    const drop = (c, ...slugs) => { c.effects = c.effects.filter((e) => !slugs.includes(e.slug)); };
    /** The conditions a foe's action could leave, by any degree. */
    const leaves = (action) => new Set(Object.values(action.effects ?? {}).flat().concat(action.onHit ?? []).map((e) => (e.type === "push" ? "push" : e.slug)));
    return [{
        id: "oracle-extras",
        on: {
            encounterStart: ({ owner }) => { Object.assign(owner.memory, { skyfire: false, blaze: false, blazeRound: null, spirit: null, spiritRound: null, lent: 0 }); drop(owner, "divine-aegis"); },
            turnStart: ({ owner, actor }) => { if (actor === owner) owner.memory.spirit = null; },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                if (actor === owner) {
                    if (action.blazing) owner.memory.blazeRound = fight.round;
                    // Meddling Futures: an action of another kind, lost but for a DC 6 flat check.
                    const s = owner.memory.spirit;
                    if (s && action.id !== "meddling-futures") {
                        const kind = action.spell ? "sage" : action.kind === "strike" ? "warrior" : action.kind === "check" ? "adept" : (action.traits ?? []).includes("move") ? "wanderer" : null;
                        owner.memory.sage = s === "sage" && kind === "sage";
                        owner.memory.spirit = null;
                        if (kind !== s && fight.rng.die(20) < 6) choice.countered = true;
                    }
                    return;
                }
                if (actor.side === owner.side || !choice?.targets?.includes(owner)) return;
                const traits = traitsOf(action);
                const mods = [];
                const v = K.cursebound(owner);
                // divine-aegis.json (2nd), a reaction: to the next turn, +1 circumstance to saves against magic that is not divine, −1 against divine.
                if (f.has("divine-aegis") && action.spell && action.kind === "save" && action.tradition && action.tradition !== "divine" && !owner.reactionUsed && !owner.effects.some((e) => e.slug === "divine-aegis")) {
                    owner.reactionUsed = true;
                    addEffect(owner, { slug: "divine-aegis", feature: "divine-aegis", modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                }
                if (owner.effects.some((e) => e.slug === "divine-aegis") && action.spell) mods.push({ domains: ["saving-throw"], value: action.tradition === "divine" ? -1 : 1, type: "circumstance", feature: "divine-aegis" });
                // curse-of-inevitable-rot.json: −1 to saves against disease and poison from cursebound 2, −2 at 4.
                if (mystery === "blight" && v >= 2 && (traits.has("poison") || traits.has("disease"))) mods.push({ domains: ["saving-throw"], value: v >= 4 ? -2 : -1, type: "status" });
                // curse-of-the-skys-call.json: the value off saves against forced movement; curse-of-turbulent-moments.json: off saves against what slows or fatigues.
                if (mystery === "cosmos" && v && leaves(action).has("push")) mods.push({ domains: ["saving-throw"], value: -v, type: "status" });
                if (mystery === "time" && v && leaves(action).has("slowed")) mods.push({ domains: ["saving-throw"], value: -v, type: "status" });
                if (mods.length) addEffect(owner, { slug: "oracle-transient", feature: mods[0].feature ?? "oracular-curse", modifiers: mods }, owner.id);
            },
            // curse-of-turbulent-moments.json: the value off its AC against a reaction's attack.
            reacting: ({ owner, actor, target }) => {
                if (target === owner && actor.side !== owner.side && mystery === "time" && K.cursebound(owner)) addEffect(owner, { slug: "oracle-reaction", feature: "oracular-curse", modifiers: [{ domains: ["ac"], value: -K.cursebound(owner), type: "status" }] }, owner.id);
            },
            strike: ({ owner, target }) => { if (target === owner) drop(owner, "oracle-reaction"); },
            actionEnd: ({ fight, owner, actor, action, choice }) => {
                drop(owner, "oracle-transient", "oracle-reaction");
                if (actor !== owner) return;
                // The Sage's spell: its rank in damage, or 3 more from cursebound 3.
                if (owner.memory.sage) {
                    owner.memory.sage = false;
                    const t = (choice?.targets ?? []).find((x) => isUp(x) && x.side !== owner.side);
                    const type = Array.isArray(action.damage) ? action.damage.find((d) => !d.persistent)?.type : null;
                    if (t && type) dealDamage(fight, { actor: owner, target: t, byType: new Map([[type, (action.rank ?? 1) + (K.cursebound(owner) >= 3 ? 3 : 0)]]), feature: "meddling-futures" });
                }
                if (action.lent === "whirling-flames") owner.memory.lent = 1;
            },
            turnEnd: ({ fight, owner, actor }) => {
                // epiphany-at-the-crossroads.json (12th), free, once a day, as its turn begins dying: up again with twice its level in Hit Points (asked as the turn before it ends).
                if (f.has("epiphany-at-the-crossroads") && actor !== owner && !owner.dead && has(owner, "dying") && !owner.dayUsed.get("epiphany-at-the-crossroads")) {
                    owner.dayUsed.set("epiphany-at-the-crossroads", 1);
                    heal(fight, owner, owner, 2 * level, "epiphany-at-the-crossroads");
                    removeCondition(owner, "prone");
                }
                if (actor !== owner || !isUp(owner)) return;
                // The curse a lent revelation brings: the flames' first stage, 1 fire at each turn's end.
                if (owner.memory.lent) dealDamage(fight, { actor: null, target: owner, byType: new Map([["fire", owner.memory.lent]]), feature: "oracular-curse" });
                if (!owner.memory.skyfire) return;
                const hot = K.cursebound(owner) >= 3;
                const fire = { id: "trial-by-skyfire", feature: "trial-by-skyfire", kind: "save", dc: "spell", save: "reflex", basic: true, damage: [{ formula: hot ? "4d6" : "2d6", type: "fire" }], area: { type: "emanation", size: hot ? 15 : 10 } };
                const near = foesOf(fight, owner).filter((x) => isUp(x) && distance(x, owner) <= (hot ? 15 : 10));
                if (near.length) saveAction(fight, owner, { action: fire, targets: near });
                const degree = Math.min(CRITICAL_SUCCESS, judge(fight.rng.die(20), saveOf(owner, "reflex"), cfg.c.spellDC));
                dealDamage(fight, { actor: null, target: owner, byType: new Map([["fire", Math.floor(rollFormula(hot ? "4d6" : "2d6", fight.rng) * [2, 1, 0.5, 0][degree])]]), feature: "trial-by-skyfire" });
            },
        },
    }];
}
