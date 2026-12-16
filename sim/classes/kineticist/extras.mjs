/**
 * The Kineticist's impulses and feats beside the Defaults': each read from `packs/pf2e/feats/class/kineticist/**`.
 *
 *   extraImpulses(K, slug, k)     the actions an impulse gives (`k` is the Build's context)
 *   extraStances()                stances: their cost and worth, as `STANCES` holds them
 *   extraPlugin(K, cfg)           what stands in the fight: trees, clouds, seasons, seeds, the reactions
 *   transformation(cfg, c)        Elemental Transformation's battle form, or null
 *   fromBeast(K, actions)         Crawling Fire: the fire impulses as they come from the beast
 *
 * `K` carries kineticist.mjs's own helpers: `stateOf`, `inAura`, `customImpulse`, `saveImpulse`, `area`, `elementsOf`.
 * What lasts is an entry of `stateOf(owner).sustained`, which the 1-action Sustain and Effortless Impulse keep up (`hold`).
 */
import { addCondition, addEffect, has, removeCondition } from "../../rules/conditions.mjs";
import { counteracts } from "../../rules/counteract.mjs";
import { rollFormula } from "../../rules/dice.mjs";
import { SUCCESS } from "../../rules/degree.mjs";
import { DOMAINS } from "../../rules/modifiers.mjs";
import { areaTargets, heal, saveAction, strike, traitsOf } from "../../engine/actions.mjs";
import { addObstacle, moveToward, removeObstacles } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, hasTrait, isRanged, isUp } from "../../engine/state.mjs";
import { effectValue, pressureOn, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { untamed } from "../druid.mjs";
import { rollCheck } from "../paizo.mjs";
import { foeDC, liftChance } from "../removal.mjs";
import { summonPlugin, summonSpell, sustainSummon } from "../summons.mjs";
import { castSpell } from "../wizard.mjs";

const up = (fight, o, feet = 1000) => foesOf(fight, o).filter((f) => isUp(f) && distance(o, f) <= feet);
const friends = (fight, o, feet = 1000) => alliesOf(fight, o).filter((a) => isUp(a) && distance(o, a) <= feet);
const at = (p) => ({ position: { x: p.x, y: p.y }, spec: {} });
const within = (c, p, feet) => distance(c, at(p)) <= feet;
const block = (p, n) => { const out = []; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) out.push({ x: p.x + i * 5, y: p.y + j * 5 }); return out; };
const HELD = ["grabbed", "immobilized", "paralyzed", "restrained"];
/** Creatures of metal: the trait, or a construct built of it. */
const metallic = (f) => hasTrait(f, "metal") || (hasTrait(f, "construct") && /iron|steel|clockwork|metal|adamantine|bronze|copper|brass/i.test(f.spec.name ?? ""));
/** A square up to `feet` from `p` toward `q`, `stop` feet short of it. */
function spot(p, q, feet, stop = 5) {
    const d = Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y));
    const go = Math.max(0, Math.min(feet, d - stop));
    const snap = (v) => Math.round(v / 5) * 5;
    return d ? { x: snap(p.x + ((q.x - p.x) * go) / d), y: snap(p.y + ((q.y - p.y) * go) / d) } : { ...p };
}

/** An impulse that stands until the end of the next turn and may be Sustained: `o.cast`, `o.sustain`, `o.now` (its worth as it is used), `o.value` (a round of it more), `o.end`. */
function hold(K, o) {
    return K.customImpulse({
        id: o.id, name: o.name, elements: o.elements ?? K.elementsOf(o.id), cost: o.cost, overflow: !!o.overflow, sustained: true,
        candidates: (fight, owner) => (K.stateOf(owner).sustained.has(o.id) ? [] : o.candidates ? o.candidates(fight, owner) : up(fight, owner, o.range ?? 60).length ? [{ targets: [] }] : []),
        score: (fight, owner, cand) => o.now(fight, owner, cand) + 0.6 * o.value(fight, owner, null),
        run: (fight, owner, choice) => {
            const entry = { id: o.id, until: fight.round + 1, sustainedRound: fight.round };
            K.stateOf(owner).sustained.set(o.id, Object.assign(entry, {
                value: (f, a) => o.value(f, a, entry),
                sustain: (f, a) => { entry.until = f.round + 1; entry.sustainedRound = f.round; o.sustain?.(f, a, entry); },
                onEnd: (f, a) => o.end?.(f, a, entry),
            }));
            o.cast(fight, owner, entry, choice);
        },
    });
}

/** The foe around whom `count` is highest: where a cloud or a tree goes. */
const heart = (fight, o, range, count) => up(fight, o, range).map((f) => ({ f, n: count(f) })).sort((a, b) => b.n - a.n)[0]?.f ?? null;

const bind = (o, e) => addCondition(e.foe, { slug: "slowed", value: e.hold, source: o.id, feature: "command-elemental", expiry: { of: e.foe.id, phase: "end", turns: 1 } });

/** Clear as Air's veil. */
function veil(fight, o, L) {
    o.effects = o.effects.filter((x) => x.slug !== "clear-as-air");
    addEffect(o, { slug: "clear-as-air", feature: "clear-as-air", hidden: true, from: new Set(foesOf(fight, o).map((f) => f.id)), holdsAfterStrike: L >= 10, modifiers: [], expiry: { of: o.id, phase: "end", turns: 2 } }, o.id);
}

/** One round of Turn the Wheel of Seasons: summer, autumn, winter, spring. */
function season(K, fight, o) {
    const s = K.stateOf(o).seasons;
    const foes = up(fight, o);
    const id = "turn-the-wheel-of-seasons";
    const once = { turns: 1, phase: "start", of: "actor" };
    const cond = (slug, value) => [{ type: "condition", slug, ...(value ? { value } : {}), duration: once }];
    const save = (x) => foes.length && saveAction(fight, o, { action: { id, feature: id, kind: "save", dc: "class", ...x }, targets: foes });
    if (s.at === 0) save({ save: "reflex", traits: ["light"], effects: { success: cond("dazzled"), failure: cond("blinded"), criticalFailure: cond("blinded") } });
    else if (s.at === 1) {
        for (const c of [...foes, ...friends(fight, o)]) addEffect(c, { slug: "autumn", feature: id, concealed: true, modifiers: [], expiry: { of: o.id, phase: "start", turns: 1 } }, o.id);
        save({ save: "fortitude", effects: { failure: cond("slowed", 1), criticalFailure: cond("slowed", 1) } });
    } else if (s.at === 2) {
        const burn = [{ type: "persistent", formula: "2d6", damageType: "cold" }];
        save({ save: "reflex", basic: true, damage: "5d6", type: "cold", effects: { failure: burn, criticalFailure: burn } });
    } else for (const a of friends(fight, o)) a.temp = Math.max(a.temp, 20);
    s.at += 1;
    if (--s.left <= 0) K.stateOf(o).seasons = null;
}

export function extraImpulses(K, slug, k) {
    const { L, cfg } = k;
    const { stateOf } = K;
    const els = K.elementsOf(slug);
    const steps = (from, per) => Math.floor((Math.max(from, L) - from) / per);
    switch (slug) {
        case "fresh-produce": {
            // 1 action: an ally in the aura may eat it (its own Interact) before the next turn: (n + 1)d4 + 5n + 1, n one for each two levels past 1st; then it is full for 10 minutes.
            const n = steps(1, 2);
            const avg = 2.5 * (n + 1) + 5 * n + 1;
            return [K.customImpulse({
                id: slug, name: "Fresh Produce", elements: els, cost: 1,
                candidates: (fight, o) => friends(fight, o).filter((a) => a !== o && K.inAura(cfg, o, a) && a.maxHp - a.hp >= 0.7 * avg && !stateOf(o).immune.has(`${slug}:${a.id}`)).map((a) => ({ targets: [a] })),
                score: (fight, o, cand) => { const a = cand.targets[0]; return Math.min(avg, a.maxHp - a.hp) * (a.hp < 0.4 * a.maxHp ? 1.3 : 0.5) - 0.5 * threatPerAction(fight, a); },
                run: (fight, o, choice) => { stateOf(o).produce = { id: choice.targets[0].id, formula: `${n + 1}d4+${5 * n + 1}`, until: fight.round + 1 }; },
            })];
        }
        case "rattle-the-earth": {
            // 2 actions, overflow: Earthquake's shaking in a 60-foot cone.
            const quake = castSpell("earthquake", { spellDC: cfg.classDC, spellAttack: cfg.attack }, { rank: 8 });
            return [K.saveImpulse({ id: slug, name: "Rattle the Earth", elements: els, cost: 2, overflow: true, damage: quake.damage, save: quake.save, basic: !!quake.basic, area: K.area("cone", 60), effects: quake.effects })];
        }
        case "liberating-dive": {
            // 2 actions: a flight of 40 feet that triggers nothing: a metal blast in melee at a foe passed, and an ally passed helped out of a hold.
            const wing = cfg.metalWing;
            const caught = (fight, o) => friends(fight, o, 45).filter((a) => a !== o && HELD.some((s) => has(a, s)));
            return !wing ? [] : [K.customImpulse({
                id: slug, name: "Liberating Dive", elements: els, cost: 2,
                candidates: (fight, o) => (HELD.some((s) => has(o, s)) ? [] : up(fight, o, 45).map((f) => ({ targets: [f] }))),
                score: (fight, o, cand, state) => scoreOf(fight, o, { action: wing, targets: cand.targets }, state) + (caught(fight, o).length ? 0.6 * threatPerAction(fight, caught(fight, o)[0]) : 0),
                run: (fight, o, choice) => {
                    const a = caught(fight, o)[0];
                    moveToward(null, o, choice.targets[0], 40, 5);
                    if (distance(o, choice.targets[0]) <= 5) strike(fight, o, { action: { ...wing, feature: slug }, targets: choice.targets });
                    for (const s of a ? HELD : []) {
                        const held = a.conditions.get(s);
                        if (!held) continue;
                        const r = rollCheck(fight, a, { base: Math.max(cfg.attack, a.spec.skills?.athletics ?? 0), domains: DOMAINS.skill("athletics"), dcBase: foeDC(fight.byId.get(held.source)) });
                        if (r.degree >= SUCCESS) removeCondition(a, s);
                    }
                },
            })];
        }
        case "turn-the-wheel-of-seasons": return [K.customImpulse({
            // 3 actions, overflow: four rounds of seasons over the field, from summer on.
            id: slug, name: "Turn the Wheel of Seasons", elements: els, cost: 3, overflow: true,
            candidates: (fight, o) => (stateOf(o).seasons ? [] : [{ targets: up(fight, o) }]),
            score: (fight, o, cand) => cand.targets.reduce((s, f) => s + 0.9 * threatPerAction(fight, f) + 8, 0) + 6 * friends(fight, o).length,
            run: (fight, o) => { stateOf(o).seasons = { left: 4, at: 0 }; season(K, fight, o); },
        })];
        case "usurp-the-lunar-reins": return [hold(K, {
            // 3 actions, overflow: a flood 50 feet square, made turbulent: difficult ground while it is Sustained; water creatures in it are slowed.
            id: slug, name: "Usurp the Lunar Reins", cost: 3, overflow: true, range: 500,
            now: (fight, o) => up(fight, o).filter((f) => !f.spec.flies).length * 3,
            value: (fight, o, e) => 0.12 * up(fight, o).filter((f) => !f.spec.flies && (!e?.centre || within(f, e.centre, 25))).reduce((s, f) => s + threatPerAction(fight, f), 0),
            cast: (fight, o, e) => {
                const f = heart(fight, o, 500, (x) => up(fight, o).filter((y) => distance(x, y) <= 25).length);
                e.centre = { ...f.position };
                addObstacle(fight, { id: slug, owner: o.id, kind: "difficult", spares: o.side, squares: block(e.centre, 5) });
                const wet = up(fight, o).filter((x) => hasTrait(x, "water") && within(x, e.centre, 25));
                const slow = (value) => [{ type: "condition", slug: "slowed", value, duration: { turns: 2, phase: "end", of: "actor" } }];
                if (wet.length) saveAction(fight, o, { action: { id: slug, feature: slug, kind: "save", dc: "class", save: "fortitude", effects: { failure: slow(1), criticalFailure: slow(2) } }, targets: wet });
            },
            end: (fight, o) => removeObstacles(fight, o.id, slug),
        })];
        case "ambush-bladderwort": return [K.customImpulse({
            // 3 actions: a seed in a square within 30 feet: the first foe to come onto it, Reflex or immobilized in the plant until it Escapes (read as two of its turns).
            id: slug, name: "Ambush Bladderwort", elements: els, cost: 3,
            candidates: (fight, o) => (stateOf(o).seed ? [] : up(fight, o, 60).filter((f) => distance(f, o) > 10 && !has(f, "immobilized")).slice(0, 1).map((f) => ({ targets: [], foe: f }))),
            score: (fight, o, cand) => 0.35 * effectValue(fight, o, cand.foe, { type: "condition", slug: "immobilized", duration: { turns: 2 } }),
            run: (fight, o, choice) => {
                // Before whoever the foe is nearest to.
                const f = choice.foe;
                const a = friends(fight, o, 30).sort((x, y) => distance(x, f) - distance(y, f))[0] ?? o;
                stateOf(o).seed = { x: a.position.x + Math.sign(f.position.x - a.position.x) * 5, y: a.position.y + Math.sign(f.position.y - a.position.y) * 5 };
            },
        })];
        case "command-elemental": return [hold(K, {
            // 2 actions, 30 feet, an elemental of one of the kineticist's elements: Will, or commanded (three levels under) or slowed 1, while it is Sustained.
            id: slug, name: "Command Elemental", elements: cfg.elements, cost: 2,
            candidates: (fight, o) => up(fight, o, 30).filter((f) => hasTrait(f, "elemental") && hasTrait(f, ...cfg.elements) && !f.immuneTo.has(slug)).map((f) => ({ targets: [f] })),
            now: (fight, o, cand) => 0.5 * effectValue(fight, o, cand.targets[0], { type: "condition", slug: "slowed", value: cand.targets[0].level <= L - 3 ? 3 : 1, duration: { turns: 1 } }),
            value: (fight, o, e) => (e?.hold && isUp(e.foe) ? e.hold * threatPerAction(fight, e.foe) : 0),
            cast: (fight, o, e, choice) => {
                const f = choice.targets[0];
                const [r] = saveAction(fight, o, { action: { id: slug, feature: slug, kind: "save", dc: "class", save: "will", effects: {} }, targets: [f] }) ?? [];
                if (r?.degree === 3) f.immuneTo.add(slug);
                if (!r || r.degree >= SUCCESS) return;
                Object.assign(e, { foe: f, hold: f.level <= L - 3 ? 3 : 1 });
                bind(o, e);
            },
            sustain: (fight, o, e) => { if (e.hold && isUp(e.foe)) bind(o, e); },
        })];
        case "living-bonfire": {
            // 2 actions: a fire 10 feet square within 30 feet: four ranged wood blasts may come from it, each with (n)d6 fire more.
            const n = steps(4, 5) + 1;
            return [K.customImpulse({
                id: slug, name: "Living Bonfire", elements: els, cost: 2,
                candidates: (fight, o) => ((stateOf(o).bonfire?.left ?? 0) > 0 ? [] : [{ targets: [] }]),
                score: (fight, o) => 3 * 3.5 * n * 0.6 - 0.3 * threatPerAction(fight, o),
                run: (fight, o) => { stateOf(o).bonfire = { left: 4, formula: `${n}d6` }; },
            })];
        }
        case "rain-of-rust": {
            // 3 actions: a minute of rust in a 10-foot burst: metal creatures in it are clumsy 1, and as each turn starts take (n + 3)d6, basic Fortitude, and 1d6 persistent on a failure.
            const n = steps(4, 2) + 3;
            return [K.customImpulse({
                id: slug, name: "Rain of Rust", elements: els, cost: 3,
                candidates: (fight, o) => (stateOf(o).rust ? [] : up(fight, o, 60).filter(metallic).map((f) => ({ targets: [f] }))),
                score: (fight, o, cand) => 3.5 * n * 1.2 * up(fight, o).filter((f) => metallic(f) && distance(f, cand.targets[0]) <= 10).length,
                run: (fight, o, choice) => { stateOf(o).rust = { centre: { ...choice.targets[0].position }, formula: `${n}d6`, until: fight.round + 10 }; },
            })];
        }
        case "clear-as-air": {
            // 2 actions, overflow: invisible to the end of the next turn, and Sustained: until a hostile act before 10th; only concealed for a round after one to 15th; from 16th, whatever it does.
            // Its share of what the foes do: half of it misses while it is unseen.
            const hunted = (fight, o) => (0.45 * pressureOn(fight, o) * (L >= 16 ? 1 : L >= 10 ? 0.7 : 0.3)) / Math.max(1, friends(fight, o).length);
            return [hold(K, {
                id: slug, name: "Clear as Air", cost: 2, overflow: true,
                candidates: (fight, o) => (up(fight, o).length && !o.effects.some((x) => x.slug === slug) ? [{ targets: [] }] : []),
                // And the gate it closes is opened again with an action.
                now: (fight, o) => hunted(fight, o) - 0.8 * threatPerAction(fight, o),
                value: hunted,
                cast: (fight, o) => veil(fight, o, L),
                sustain: (fight, o) => veil(fight, o, L),
                end: (fight, o) => { o.effects = o.effects.filter((x) => x.slug !== slug); },
            })];
        }
        case "crawling-fire": return [hold(K, {
            // 2 actions: a beast of fire within 30 feet, 40 feet more each Sustain: fire impulses may come from where it stands (`fromBeast`).
            id: slug, name: "Crawling Fire", cost: 2,
            candidates: (fight, o) => (stateOf(o).beast ? [] : up(fight, o, 70).slice(0, 1).map((f) => ({ targets: [], foe: f }))),
            now: () => 4,
            value: (fight, o) => 0.4 * threatPerAction(fight, o),
            cast: (fight, o, e, choice) => { stateOf(o).beast = spot(o.position, choice.foe.position, 30); },
            sustain: (fight, o) => { const m = stateOf(o); const f = up(fight, o).sort((a, b) => distance(a, at(m.beast)) - distance(b, at(m.beast)))[0]; if (f) m.beast = spot(m.beast, f.position, 40); },
            end: (fight, o) => { stateOf(o).beast = null; },
        })];
        case "tree-of-duality": {
            // 3 actions: a tree in the air within 60 feet, Sustained: each ally within 10 feet of it regains (n + 3)d4, once; foes there are dazzled.
            const n = steps(6, 2) + 3;
            const fresh = (o, a) => a.hp < a.maxHp && !stateOf(o).immune.has(`${slug}:${a.id}`);
            const serve = (fight, o, e) => {
                for (const a of friends(fight, o).filter((x) => within(x, e.centre, 10) && fresh(o, x))) { stateOf(o).immune.add(`${slug}:${a.id}`); heal(fight, o, a, rollFormula(`${n}d4`, fight.rng), slug); }
                for (const f of up(fight, o).filter((x) => within(x, e.centre, 10))) addCondition(f, { slug: "dazzled", source: o.id, feature: slug, expiry: { of: f.id, phase: "start", turns: 2 } });
            };
            const worth = (fight, o, p) => friends(fight, o).filter((a) => within(a, p, 10) && fresh(o, a)).reduce((s, a) => s + 0.6 * Math.min(2.5 * n, a.maxHp - a.hp), 0)
                + up(fight, o).filter((f) => within(f, p, 10)).reduce((s, f) => s + effectValue(fight, o, f, { type: "condition", slug: "dazzled", duration: { turns: 1 } }), 0);
            return [hold(K, {
                id: slug, name: "Tree of Duality", cost: 3,
                now: (fight, o) => Math.max(0, ...up(fight, o, 60).map((f) => worth(fight, o, f.position))),
                value: (fight, o, e) => (e?.centre ? up(fight, o).filter((f) => within(f, e.centre, 10)).reduce((s, f) => s + 0.4 * threatPerAction(fight, f), 0) : 0),
                cast: (fight, o, e) => { e.centre = { ...heart(fight, o, 60, (x) => worth(fight, o, x.position)).position }; serve(fight, o, e); },
                sustain: serve,
            })];
        }
        case "conductive-sphere": {
            // 2 actions: a sphere within 30 feet, Sustained: each time (n)d12 electricity to a creature beside it, basic Reflex; allies beside it deal 1d6 electricity more with their weapons, and resist it.
            const zap = { id: slug, feature: slug, kind: "save", dc: "class", save: "reflex", basic: true, damage: `${Math.max(1, Math.floor((L - 5) / 3))}d12`, type: "electricity", area: { type: "single" }, range: 60 };
            const shock = (fight, o, e) => {
                const f = up(fight, o, 60).sort((a, b) => distance(a, at(e.centre)) - distance(b, at(e.centre)))[0];
                if (!f) return;
                if (!within(f, e.centre, 5)) e.centre = spot(e.centre, f.position, 20);
                else saveAction(fight, o, { action: zap, targets: [f] });
                for (const a of friends(fight, o)) {
                    a.effects = a.effects.filter((x) => x.slug !== slug);
                    if (within(a, e.centre, 5)) addEffect(a, { slug, feature: slug, extraDamage: [{ damage: "1d6", type: "electricity" }], resistances: { electricity: L }, modifiers: [], expiry: { of: o.id, phase: "end", turns: 2 } }, o.id);
                }
            };
            const worth = (fight, o) => { const f = up(fight, o, 60).sort((a, b) => distance(o, a) - distance(o, b))[0]; return f ? scoreOf(fight, o, { action: zap, targets: [f] }, { actionsLeft: 3, attacksMade: 0 }) + 4 : 0; };
            return [hold(K, {
                id: slug, name: "Conductive Sphere", cost: 2, range: 35, now: worth, value: worth,
                cast: (fight, o, e) => { const f = heart(fight, o, 35, (x) => friends(fight, o).filter((a) => distance(a, x) <= 5).length); e.centre = { x: f.position.x + 5, y: f.position.y }; shock(fight, o, e); },
                sustain: shock,
                end: (fight, o) => { for (const a of friends(fight, o)) a.effects = a.effects.filter((x) => x.slug !== slug); },
            })];
        }
        case "fearsome-familiar": {
            // 3 actions, once a day: the familiar trades places with an elemental of at most the kineticist's level less 4.
            const s = summonSpell({ id: slug, name: "Fearsome Familiar", rank: Math.ceil(L / 2), cap: L - 4, traits: ["elemental"], feature: slug });
            return [{ ...s, resource: undefined, spell: false, impulse: true, feat: slug, traits: ["impulse", "kineticist", "primal"], frequency: { per: "day", max: 1 } }, sustainSummon()];
        }
        default: return [];
    }
}

/** The stances: what each is worth a round. */
export function extraStances() {
    const near = (cfg, fight, o) => up(fight, o).filter((f) => distance(o, f) <= cfg.auraSize);
    const shooters = (fight, o) => up(fight, o).filter((f) => f.spec.actions.some((a) => a.kind === "strike" && !a.spell && isRanged(a)));
    return {
        "air-shroud": { cost: 1, worth: (cfg, fight, o) => 0.05 * shooters(fight, o).reduce((s, f) => s + threatPerAction(fight, f), 0) },
        "geologic-attunement": { cost: 1, worth: (cfg, fight, o) => (cfg.level >= 13 ? near(cfg, fight, o).filter((f) => f.effects.some((e) => e.concealed || e.hidden)).length * 0.3 * threatPerAction(fight, o) : 0) },
        "magnetic-field": { cost: 1, worth: (cfg, fight, o) => near(cfg, fight, o).filter(metallic).reduce((s, f) => s + 0.15 * threatPerAction(fight, f), 0) },
        "desert-wind": { cost: 1, worth: (cfg, fight, o) => 0.12 * up(fight, o).filter((f) => distance(o, f) > cfg.auraSize).reduce((s, f) => s + threatPerAction(fight, f), 0) + 0.8 * cfg.desert },
    };
}

/** Elemental Transformation (10th), 1 action, once a day, the gate closed: the Druid's elemental form, whose Strikes are then all it does. */
export function transformation(K, cfg, c) {
    if (!cfg.feats.has("elemental-transformation")) return null;
    const u = untamed(cfg.level, c, new Set(["elemental-shape"]));
    return {
        ...u,
        actions: u.actions.map((a) => (!a.becomes ? a : {
            ...a, id: "elemental-transformation", name: "Elemental Transformation", feature: "elemental-transformation", cost: 1, resource: undefined, frequency: { per: "day", max: 1 }, traits: ["kineticist", "polymorph", "primal"],
            candidates: (fight, o) => (K.stateOf(o).aura ? [] : a.candidates(fight, o)),
        })),
    };
}

export function extraPlugin(K, cfg) {
    const f = cfg.feats;
    const { level: L } = cfg;
    const { stateOf, inAura } = K;
    const drop = (c, ...slugs) => { c.effects = c.effects.filter((e) => !slugs.includes(e.slug)); };
    const stance = (o, s) => stateOf(o).stance === s && stateOf(o).aura;
    const trap = (fight, o, foe) => {
        const m = stateOf(o);
        if (!m.seed || foe.side === o.side || !isUp(foe) || !within(foe, m.seed, 0)) return;
        m.seed = null;
        const shut = [{ type: "condition", slug: "immobilized", duration: { turns: 2, phase: "end", of: "target" } }];
        saveAction(fight, o, { action: { id: "ambush-bladderwort", feature: "ambush-bladderwort", kind: "save", dc: "class", save: "reflex", effects: { failure: shut, criticalFailure: shut } }, targets: [foe] });
    };
    const plugin = {
        id: "kineticist-extras",
        on: {
            turnStart: ({ fight, owner, actor }) => {
                const m = stateOf(owner);
                if (actor === owner) {
                    if (m.seasons) season(K, fight, owner);
                    // Geologic Attunement from 13th: precise tremorsense: the concealed in the aura ask no flat check.
                    drop(owner, "geologic-attunement");
                    if (stance(owner, "geologic-attunement") && L >= 13) addEffect(owner, { slug: "geologic-attunement", feature: "geologic-attunement", seesConcealed: cfg.auraSize, modifiers: [] }, owner.id);
                }
                // Fresh Produce: eaten as the ally's turn begins.
                if (m.produce?.id === actor.id && isUp(actor)) {
                    const p = m.produce;
                    m.produce = null;
                    if (p.until >= fight.round && actor.actionsLeft > 1) {
                        actor.actionsLeft -= 1;
                        m.immune.add(`fresh-produce:${actor.id}`);
                        heal(fight, owner, actor, rollFormula(p.formula, fight.rng), "fresh-produce");
                    }
                }
                if (actor.side === owner.side || !isUp(actor)) return;
                // Rain of Rust on a creature of metal in it.
                if (m.rust && m.rust.until > fight.round && metallic(actor) && within(actor, m.rust.centre, 10)) {
                    const more = [{ type: "persistent", formula: "1d6", damageType: "untyped" }];
                    addCondition(actor, { slug: "clumsy", value: 1, source: owner.id, feature: "rain-of-rust", expiry: { of: actor.id, phase: "start", turns: 1 } });
                    saveAction(fight, owner, { action: { id: "rain-of-rust", feature: "rain-of-rust", kind: "save", dc: "class", save: "fortitude", basic: true, damage: m.rust.formula, type: "untyped", effects: { failure: more, criticalFailure: more } }, targets: [actor] });
                }
                // Magnetic Field: the aura is difficult ground for a metal creature, on its own turn.
                if (stance(owner, "magnetic-field") && metallic(actor) && isUp(owner)) addObstacle(fight, { id: "magnetic-field", owner: owner.id, kind: "difficult", squares: block(owner.position, Math.floor(cfg.auraSize / 5)) });
            },
            turnEnd: ({ fight, owner, actor }) => { removeObstacles(fight, owner.id, "magnetic-field"); trap(fight, owner, actor); },
            moved: ({ fight, owner, actor }) => trap(fight, owner, actor),
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const m = stateOf(owner);
                if (actor === owner) {
                    // Living Bonfire: a ranged wood blast comes from it.
                    if (m.bonfire?.left > 0 && action.blast && action.element === "wood" && !action.reach) {
                        m.bonfire.left -= 1;
                        addEffect(owner, { slug: "living-bonfire", feature: "living-bonfire", extraDamage: [{ damage: m.bonfire.formula, type: "fire" }], modifiers: [] }, owner.id);
                    }
                    return;
                }
                if (actor.side === owner.side) return;
                const t = choice?.targets?.[0];
                // Air Shroud: a ranged weapon's attack through the aura: at someone in it, or from inside.
                if (stance(owner, "air-shroud") && action.kind === "strike" && !action.spell && isRanged(action) && t && (inAura(cfg, owner, t) || inAura(cfg, owner, actor))) {
                    addEffect(actor, { slug: "air-shroud", feature: "air-shroud", modifiers: [{ domains: ["attack"], value: -1, type: "circumstance" }] }, owner.id);
                }
                // Desert Wind: sand between who is in the aura and who is not.
                if (stance(owner, "desert-wind") && t?.side === owner.side && inAura(cfg, owner, t) && !inAura(cfg, owner, actor)) addEffect(t, { slug: "desert-wind", feature: "desert-wind", concealed: true, modifiers: [] }, owner.id);
                // counter-element.json (6th), a reaction: an effect of the kineticist's element that takes it in: counteracted, for itself alone, or for all on a critical success.
                if (!f.has("counter-element") || !choice?.targets?.includes(owner) || owner.reactionUsed || !isUp(owner) || action.kind === "strike" || !cfg.elements.some((e) => traitsOf(action).has(e))) return;
                const rank = action.rank ?? Math.ceil((actor.level ?? 1) / 2);
                const mine = Math.ceil(L / 2);
                if (liftChance({ dc: foeDC(actor), rank }, { modifier: cfg.classDC - 10, rank: mine }) < 0.3) return;
                owner.reactionUsed = true;
                const r = rollCheck(fight, owner, { base: cfg.classDC - 10, domains: ["check", "all"], dcBase: foeDC(actor) });
                if (!counteracts(r.degree, mine, rank)) return;
                if (r.degree === 3 || choice.targets.length === 1) choice.countered = true;
                else choice.targets = choice.targets.filter((x) => x !== owner);
            },
            actionEnd: ({ owner, actor, action, choice }) => {
                drop(actor, "living-bonfire", "air-shroud");
                for (const t of choice?.targets ?? []) if (t?.effects) drop(t, "desert-wind");
                // Clear as Air between 10th and 15th: a hostile act leaves it concealed to the next turn.
                if (actor === owner && L >= 10 && L < 16 && (choice?.targets ?? []).some((t) => t?.side && t.side !== owner.side) && owner.effects.some((e) => e.slug === "clear-as-air" && e.hidden)) {
                    drop(owner, "clear-as-air");
                    addEffect(owner, { slug: "clear-as-air", feature: "clear-as-air", concealed: true, modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                }
            },
            beforeDamage: ({ fight, owner, actor, target, hit, physical }) => {
                // body-of-air.json (14th), a reaction, overflow: vapor to the end of the next turn, or until the aura is up again: resistance 8 and one more a level past 14th to physical damage.
                if (target === owner && f.has("body-of-air") && physical && actor && actor.side !== owner.side) {
                    const resist = 8 + Math.max(0, L - 14);
                    const on = owner.effects.some((e) => e.slug === "body-of-air") && !stateOf(owner).aura;
                    if (!on) {
                        if (owner.reactionUsed || hit.amount < 2 * resist || !isUp(owner)) return;
                        owner.reactionUsed = true;
                        K.dropAura(fight, owner);
                        addEffect(owner, { slug: "body-of-air", feature: "body-of-air", modifiers: [], expiry: { of: owner.id, phase: "end", turns: 2 } }, owner.id);
                    }
                    const spared = Math.min(hit.amount, resist);
                    hit.amount -= spared;
                    fight.telemetry.add(owner.seat, "mitigated", spared, "body-of-air");
                    return;
                }
                // Desert Wind's sand in an air impulse: more slashing to a creature in the aura.
                const a = actor === owner ? actor.acting : null;
                if (a?.impulse && stance(owner, "desert-wind") && target.side !== owner.side && (a.elements ?? [a.element]).includes("air") && inAura(cfg, owner, target)) hit.amount += cfg.desert * (a.kind === "strike" ? 2 : 1);
            },
        },
    };
    return f.has("fearsome-familiar") ? [plugin, summonPlugin()] : [plugin];
}

/** Crawling Fire: the fire impulses and ranged blasts again, aimed from the beast's square. */
export function fromBeast(K, actions) {
    const swap = (owner, fn) => { const p = owner.position; owner.position = { ...(K.stateOf(owner).beast ?? p) }; try { return fn(); } finally { owner.position = p; } };
    return actions.filter((a) => a.impulse && (a.elements ?? [a.element]).includes("fire") && (a.kind === "save" || (a.kind === "strike" && !a.reach && a.minRange == null))).map((a) => ({
        ...a, kind: "custom", name: `${a.name} [Crawling Fire]`, beastly: true,
        candidates: (fight, o) => (!K.stateOf(o).beast ? [] : swap(o, () => {
            const reach = a.maxRange ?? a.range ?? a.area?.size ?? 30;
            return up(fight, o, reach).map((f) => ({ targets: a.kind === "save" ? areaTargets(fight, o, a, f) : [f] })).filter((c) => c.targets.length);
        })),
        score: (fight, o, cand, state) => swap(o, () => scoreOf(fight, o, { action: a, targets: cand.targets }, state)),
        run: (fight, o, choice) => swap(o, () => (a.kind === "save" ? saveAction(fight, o, { action: a, targets: choice.targets }) : strike(fight, o, { action: a, targets: choice.targets }))),
    }));
}
