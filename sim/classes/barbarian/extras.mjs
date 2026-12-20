/**
 * The Barbarian's feats beside the first ones written: each read from `packs/pf2e/feats/class/barbarian/**` and the shared class feats.
 *
 *   extraStrikes(cfg, c)         the thrown weapon of Raging Thrower, and the dragon's attacks
 *   extraActions(K, cfg, c, strikes, pick)
 *   extraPlugin(K, cfg)          what it answers, and what its marks leave on others
 *
 * `K` carries barbarian.mjs's own helpers: `stateOf`, `allowedNow`.
 */
import { addCondition, addEffect, has } from "../../rules/conditions.mjs";
import { CRITICAL_SUCCESS, SUCCESS } from "../../rules/degree.mjs";
import { applyEffects, saveAction, strike, stride, traitsOf } from "../../engine/actions.mjs";
import { inArea, inReach, moveToward } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp, reachOf, withinReach } from "../../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { weaponStrike } from "../../chassis.mjs";
import { diceOf, strikeThen, variant } from "../fighter.mjs";
import { barrelingCharge, disarmable, outsizes, suddenLeap } from "../footwork.mjs";
import { maneuversOf } from "../weapon-traits.mjs";
import { castSpell } from "../wizard.mjs";

const near = (fight, c, feet) => foesOf(fight, c).filter((f) => isUp(f) && distance(c, f) <= feet);
const held = (c) => ["grabbed", "immobilized", "restrained"].some((s) => has(c, s));
const single = (list) => list.map((t) => ({ targets: [t] }));

/** Strikes that stand beside the weapon's own. */
export function extraStrikes(cfg, c) {
    const out = [];
    if (cfg.has("raging-thrower") || cfg.has("penetrating-projectile")) {
        // raging-thrower.json (1st): rage's damage on thrown weapons: a trident (1d8 piercing, thrown 20 feet) with a returning rune. (The rage effect is melee damage only.)
        const t = weaponStrike(c, { id: "trident-thrown", name: "Trident (thrown)", die: "d8", type: "piercing", traits: ["thrown-20"], range: 20, damageAttribute: "str", bonusDamage: cfg.has("raging-thrower") ? cfg.rage : 0 });
        out.push({ ...t, group: "spear", rage: "raging", feature: "raging-thrower" });
    }
    if (cfg.dragon) {
        // dragon-transformation.json (16th): dragon form's jaws and claw (dragon-form.json) on the barbarian's own attack modifier, rage added by the rage.
        const n = cfg.level >= 18 ? 12 : 6;
        const own = weaponStrike(c, { id: "x", die: "d4", type: "piercing" }).attack;
        const bite = (id, name, damage, type, traits, extra) => ({ id, name, kind: "strike", cost: 1, attack: own, damage, type, traits: ["unarmed", ...traits], reach: 5, group: "brawling", rage: "raging", dragon: true, feature: "dragon-transformation", ...extra });
        out.push(bite("dragon-jaws", "Dragon jaws", `2d12+${n}`, "piercing", [], { extra: [{ formula: "2d6", type: "fire" }] }), bite("dragon-claw", "Dragon claw", `3d10+${n}`, "slashing", ["agile"]));
    }
    return out;
}

export function extraActions(K, cfg, c, strikes, pick) {
    const { has: took, level } = cfg;
    const out = [];
    const each = (make, fits = () => true) => strikes.filter((s) => s.rage !== "calm" && !isRanged(s) && fits(s)).map(make);
    const st = (o) => K.stateOf(o);

    if (took("barreling-charge")) out.push(barrelingCharge(pick, { athletics: cfg.athletics, trample: took("overpowering-charge") ? Math.max(1, cfg.str) : 0 }));
    if (took("sudden-leap")) out.push(suddenLeap(pick, { athletics: cfg.athletics }));
    if (took("resounding-blow")) {
        // resounding-blow.json (10th), 2 actions, bludgeoning: a hit deafens: −2 to Perception, and a spell with a word to it may be lost (DC 5).
        const deaf = (turns) => [{ type: "effect", effect: { slug: "deafened", deafened: true, modifiers: [{ domains: ["perception"], value: -2, type: "status" }], duration: { turns, phase: "start" } } }];
        out.push(...each((s) => strikeThen(s, { id: `resounding-blow:${s.id}`, feature: "resounding-blow", cost: 2, traits: ["rage"] }, (fight, o, t, r) => {
            if (r?.degree >= SUCCESS && isUp(t)) applyEffects(fight, o, t, deaf(r.degree === CRITICAL_SUCCESS ? 10 : 1), "resounding-blow");
        }, (fight, o, t) => (t.spec.actions.some((a) => a.spell) ? 0.15 * threatPerAction(fight, t) * 2 : 0)), (s) => s.type === "bludgeoning"));
    }
    if (took("impaling-thrust")) {
        // impaling-thrust.json (14th), 2 actions, piercing: a hit holds the foe until it Escapes or the weapon swings again; then it bleeds, a point for each weapon die.
        out.push(...each((s) => strikeThen(s, { id: `impaling-thrust:${s.id}`, feature: "impaling-thrust", cost: 2, traits: ["rage"] }, (fight, o, t, r) => {
            if (!(r?.degree >= SUCCESS) || !isUp(t)) return;
            addCondition(t, { slug: "grabbed", source: o.id, expiry: { of: o.id, phase: "end", turns: 2 }, feature: "impaling-thrust" });
            st(o).impaled = { t, bleed: diceOf(s) };
        }, (fight, o, t) => 0.6 * effectValue(fight, o, t, { type: "condition", slug: "grabbed", duration: { turns: 1 } }) + 1.5 * diceOf(s)), (s) => s.type === "piercing" || (s.traits ?? []).includes("versatile-p")));
    }
    if (took("penetrating-projectile")) {
        // penetrating-projectile.json (16th), 2 actions, flourish: a thrown Strike at every creature in a 30-foot line, all at one penalty.
        const throwing = strikes.find((s) => isRanged(s));
        const line = (fight, o, t) => foesOf(fight, o).filter((f) => isUp(f) && inArea({ type: "line", from: o, toward: t.position, size: 30 }, f));
        out.push({
            id: "penetrating-projectile", name: "Penetrating Projectile", kind: "custom", cost: 2, traits: ["attack", "flourish", "rage"], rage: "raging", feature: "penetrating-projectile",
            candidates: (fight, o) => near(fight, o, 30).map((t) => ({ targets: line(fight, o, t) })).filter((x) => x.targets.length >= 2).sort((a, b) => b.targets.length - a.targets.length).slice(0, 2),
            score: (fight, o, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, o, { action: throwing, targets: [t] }, state), 0),
            run: (fight, o, choice) => {
                const made = o.attacksMade;
                for (const t of choice.targets) if (isUp(t) && isUp(o)) strike(fight, o, { action: { ...throwing, ignoresCover: true, feature: "penetrating-projectile" }, targets: [t] }, { attacksMade: made });
                o.attacksMade = made + choice.targets.length;
            },
        });
    }
    if (took("oversized-throw")) {
        // oversized-throw.json (4th), 2 actions: a boulder, a log, a table: 1d10 bludgeoning, 20 feet, thrown; 2d10 with Weapon Specialization, 3d10 with the greater. A simple weapon, with no runes.
        const n = level >= 15 ? 3 : level >= 7 ? 2 : 1;
        const base = weaponStrike(c, { id: "boulder", name: "Oversized Throw", die: "d10", type: "bludgeoning", traits: ["thrown-20"], range: 20, damageAttribute: "str", bonusDamage: took("raging-thrower") ? cfg.rage : 0 });
        out.push({ ...base, id: "oversized-throw", feature: "oversized-throw", cost: 2, rage: "raging", traits: [...base.traits, "rage"], attack: base.attack - cfg.potency, damage: base.damage.replace(/^\d+d10/, `${n}d10`) });
    }
    if (took("disarming-assault")) {
        // disarming-assault.json (8th), flourish: a hit, then a Disarm.
        const disarm = { ...maneuversOf({ traits: ["disarm"], reach: 15 })[0], id: "disarming-assault-check", feature: "disarming-assault", traits: [] };
        out.push(...each((s) => strikeThen(s, { id: `disarming-assault:${s.id}`, feature: "disarming-assault", traits: ["flourish", "rage"], needs: (o, t) => disarmable(t) && outsizes(t) <= 1 }, (fight, o, t, r) => {
            if (r?.degree >= SUCCESS && isUp(t)) K.check(fight, o, { action: disarm, targets: [t] });
        }, (fight, o, t) => 0.35 * effectValue(fight, o, t, disarm.effects.success[0]))));
    }
    if (took("friendly-toss")) {
        // friendly-toss.json (8th), 2 actions: an adjacent ally flies up to 30 feet, answered by nothing, and may spend its reaction on a Strike where it lands.
        const blow = (a) => a.spec.actions.find((x) => x.kind === "strike" && !isRanged(x) && !x.spell);
        out.push({
            id: "friendly-toss", name: "Friendly Toss", kind: "custom", cost: 2, traits: ["barbarian", "manipulate", "rage"], rage: "raging", feature: "friendly-toss",
            candidates: (fight, o) => alliesOf(fight, o, false).filter((a) => isUp(a) && distance(o, a) <= 5 && !outsizes(a) && !a.reactionUsed && !a.spec.thrall && blow(a) && !held(a))
                .flatMap((a) => near(fight, o, 35).filter((f) => !withinReach(a, f, reachOf(a))).map((f) => ({ targets: [f], ally: a }))).slice(0, 6),
            // The Strike, and the Stride the ally is spared.
            score: (fight, o, cand) => scoreOf(fight, cand.ally, { action: blow(cand.ally), targets: cand.targets }, { actionsLeft: 1, attacksMade: 0 }) + 0.6 * threatPerAction(fight, cand.ally),
            run: (fight, o, choice) => {
                const { ally } = choice;
                const t = choice.targets[0];
                moveToward(fight, ally, t, 30, reachOf(ally));
                if (!isUp(t) || !withinReach(ally, t, reachOf(ally)) || ally.reactionUsed) return;
                ally.reactionUsed = true;
                const before = t.hp + t.temp;
                strike(fight, ally, { action: { ...blow(ally), feature: "friendly-toss" }, targets: [t] }, { attacksMade: 0, reaction: true });
                fight.telemetry.add(o.seat, "contributed", Math.max(0, before - t.hp - t.temp), "friendly-toss");
            },
        });
    }
    if (took("meditate-on-this")) {
        // meditate-on-this.json (14th), 1 action: to the next turn, whoever an unarmed Strike hits, or whoever beside the barbarian cuts it, saves against fear.
        out.push({
            id: "meditate-on-this", name: "Meditate on This!", kind: "custom", cost: 1, traits: ["barbarian", "concentrate", "rage"], rage: "raging", feature: "meditate-on-this",
            candidates: (fight, o) => (st(o).meditating >= fight.round || !near(fight, o, 5).some((f) => !f.immuneTo.has(`meditate:${o.id}`)) ? [] : [{ targets: [] }]),
            score: (fight, o) => 0.6 * Math.max(0, ...near(fight, o, 5).filter((f) => !f.immuneTo.has(`meditate:${o.id}`)).map((f) => effectValue(fight, o, f, { type: "condition", slug: "frightened", value: 2 }))),
            run: (fight, o) => { st(o).meditating = fight.round; },
        });
    }
    if (took("animalistic-brutality") && cfg.instinct === "animal") {
        // animalistic-brutality.json (8th), 1 action, once a Rage: the unarmed attack is forceful.
        out.push({
            id: "animalistic-brutality", name: "Animalistic Brutality", kind: "custom", cost: 1, traits: ["barbarian", "concentrate", "morph", "rage"], rage: "raging", feature: "animalistic-brutality",
            candidates: (fight, o) => (st(o).forceful ? [] : [{ targets: [] }]),
            score: (fight, o, cand, state) => (near(fight, o, 15).length ? 2.5 * 0.5 * diceOf(strikes[0]) * 1.5 : 0) - (state.attacksMade ? 0 : 1),
            run: (fight, o) => { st(o).forceful = true; },
        });
    }
    if (cfg.instinct === "animal") {
        // rip-and-tear.json and brutal-crush.json (4th): the last action hit with the animal's attack: another at the same foe, that bleeds it or clouds it.
        const follows = (o, t) => st(o).thisHit === t;
        if (took("rip-and-tear")) out.push(...each((s) => variant(s, { id: `rip-and-tear:${s.id}`, feature: "rip-and-tear", needs: follows, onHit: [{ type: "persistent", formula: level >= 12 ? "2d6" : "1d6", damageType: "bleed" }] }), (s) => ["piercing", "slashing"].includes(s.type) && !s.dragon));
        if (took("brutal-crush")) {
            const cloud = (value) => [{ type: "condition", slug: "stupefied", value, duration: { turns: 1, phase: "start" } }];
            out.push(...each((s) => variant(s, { id: `brutal-crush:${s.id}`, feature: "brutal-crush", needs: follows, onHit: cloud(2), onCrit: cloud(3) }), (s) => s.type === "bludgeoning"));
        }
    }
    if (cfg.dragon) {
        // dragon-transformation.json (16th), 1 action: a Large dragon for a minute: its attacks and its breath, the barbarian's own AC.
        const breath = { id: "dragon-form-breath", name: "Dragon Breath", kind: "save", cost: 2, dc: "class", save: "reflex", basic: true, damage: level >= 18 ? "10d6+14" : "10d6", type: "fire", area: { type: "cone", size: 30 }, traits: ["barbarian", "rage"], rage: "raging", dragon: true, breath: true, feature: "dragon-transformation" };
        out.push(breath, {
            id: "dragon-transformation", name: "Dragon Transformation", kind: "custom", cost: 1, traits: ["barbarian", "concentrate", "polymorph", "primal", "rage"], rage: "raging", feature: "dragon-transformation",
            candidates: (fight, o) => (st(o).dragon ? [] : [{ targets: [] }]),
            // A breath, and about three rounds of the jaws in the weapon's place, for better or worse: past 16th level the weapon's runes outgrow them.
            score: (fight, o, cand, state) => {
                const t = foesOf(fight, o).filter(isUp).sort((a, b) => distance(o, a) - distance(o, b))[0];
                const jaws = strikes.find((s) => s.id === "dragon-jaws");
                const fresh = { actionsLeft: 3, attacksMade: 0 };
                return t ? 5 + 5 * (scoreOf(fight, o, { action: jaws, targets: [t] }, fresh) - scoreOf(fight, o, { action: strikes[0], targets: [t] }, fresh)) + 0.8 * Math.max(0, scoreOf(fight, o, { action: breath, targets: near(fight, o, 30).slice(0, 2) }, fresh) - threatPerAction(fight, o)) : 0;
            },
            run: (fight, o) => { st(o).dragon = true; o.temp += 10; K.grew(fight, o, 1); },
        });
    }
    if (took("quaking-stomp")) {
        // quaking-stomp.json (20th), 1 action, once per 10 minutes: Earthquake on the class DC.
        const quake = castSpell("earthquake", { spellDC: c.classDC, spellAttack: c.classDC - 10 }, { rank: 8 });
        out.push({ ...quake, id: "quaking-stomp", name: "Quaking Stomp", feature: "quaking-stomp", cost: 1, spell: false, cantrip: undefined, resource: undefined, traits: ["barbarian", "manipulate", "rage"], rage: "raging", frequency: { per: "encounter", max: 1 } });
    }
    return out;
}

export function extraPlugin(K, cfg) {
    const { has: took, level } = cfg;
    const st = (o) => K.stateOf(o);
    const react = (o) => {
        if (o.reactionUsed || !isUp(o) || !st(o).raging) return false;
        o.reactionUsed = true;
        return true;
    };
    const dread = (value, extra = []) => [{ type: "condition", slug: "frightened", value }, ...extra];
    const meditation = { id: "meditate-on-this", feature: "meditate-on-this", kind: "save", dc: "class", save: "will", incapacitation: true, rank: Math.ceil(level / 2), traits: ["emotion", "mental"],
        effects: { success: dread(1), failure: dread(2), criticalFailure: dread(3, [{ type: "condition", slug: "fleeing", value: 1, duration: { turns: 1, phase: "end", of: "target" } }]) } };
    const qi = (fight, o, f) => {
        if (!took("meditate-on-this") || !(st(o).meditating >= fight.round - 1) || !isUp(f) || f.immuneTo.has(`meditate:${o.id}`)) return;
        f.immuneTo.add(`meditate:${o.id}`);
        saveAction(fight, o, { action: meditation, targets: [f] });
    };
    /** The foe let off the weapon: it bleeds. */
    const free = (o) => {
        const held2 = st(o).impaled;
        if (!held2) return;
        st(o).impaled = null;
        held2.t.conditions.delete("grabbed");
        if (isUp(held2.t)) held2.t.persistent.push({ formula: String(held2.bleed), type: "bleed", source: o.id, feature: "impaling-thrust" });
    };
    return {
        id: "barbarian-extras",
        on: {
            encounterStart: ({ fight, owner }) => {
                // elemental-evolution.json (2nd): as the rage begins, the element, or the second one, whichever the foes are weak to.
                if (!took("elemental-evolution") || cfg.instinct !== "elemental") return;
                const worth = (type) => foesOf(fight, owner).reduce((s, f) => s + (f.spec.iwr?.weaknesses?.[type] ?? 0) - 0.5 * (f.spec.iwr?.resistances?.[type] ?? 0), 0);
                st(owner).element = ["fire", "cold"].sort((a, b) => worth(b) - worth(a))[0];
            },
            turnStart: ({ owner, actor }) => { if (actor === owner) st(owner).breathed = Math.max(0, (st(owner).breathed ?? 0) - 1); },
            actionStart: ({ owner, actor, action, choice }) => {
                if (actor !== owner) return;
                const m = st(owner);
                const swings = action.kind === "strike" || action.strikeVariant || traitsOf(action).has("attack");
                // Impaling Thrust: the weapon is drawn out to swing again.
                if (m.impaled && swings && !String(action.id).startsWith("impaling-thrust")) free(owner);
                if (m.forceful && swings && owner.attacksMade >= 1 && choice?.targets?.length) addEffect(owner, { slug: "brutality", feature: "animalistic-brutality", modifiers: [{ domains: ["strike-damage"], value: Math.min(2, owner.attacksMade) * cfg.dice, type: "circumstance" }] }, owner.id);
            },
            actionEnd: ({ fight, owner, actor, action }) => {
                if (actor !== owner) return;
                owner.effects = owner.effects.filter((e) => e.slug !== "brutality");
                if (action.breath) st(owner).breathed = 1 + fight.rng.die(4);
            },
            turnEnd: ({ owner }) => {
                // It Escaped, or fell.
                const m = st(owner);
                if (m.impaled && (!isUp(m.impaled.t) || m.impaled.t.conditions.get("grabbed")?.source !== owner.id)) free(owner);
            },
            moved: ({ fight, owner, actor, from }) => {
                // no-escape.json (2nd), a reaction: a foe that leaves the barbarian's reach is followed.
                if (!took("no-escape") || actor.side === owner.side || held(owner) || !isUp(actor)) return;
                const reach = K.reach(owner);
                if (!inReach(owner, { spec: actor.spec, position: from }, reach) || inReach(owner, actor, reach) || !react(owner)) return;
                stride(fight, owner, actor, reach);
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                if (actor === owner && degree >= SUCCESS && traitsOf(action).has("unarmed")) qi(fight, owner, target);
            },
            damage: ({ fight, owner, actor, target, byType }) => {
                if (target === owner && actor && actor.side !== owner.side && distance(owner, actor) <= 5 && ["piercing", "slashing", "bleed"].some((t) => byType?.has?.(t))) qi(fight, owner, actor);
            },
            beforeDamage: ({ owner, actor, target, hit }) => {
                const m = st(owner);
                const weak = m.element && actor === owner && m.raging && owner.acting && !isRanged(owner.acting) && target.side !== owner.side ? target.spec.iwr?.weaknesses?.[m.element] ?? 0 : 0;
                if (weak) hit.amount += weak;
            },
            effectApplied: ({ owner, target, actor, effect }) => {
                // creature-comforts.json (4th), a reaction in the animal's shape: frightened is 1 less.
                if (!took("creature-comforts") || cfg.instinct !== "animal" || target !== owner || actor?.side === owner.side || effect.slug !== "frightened" || !react(owner)) return;
                const f = owner.conditions.get("frightened");
                if (f && --f.value <= 0) owner.conditions.delete("frightened");
            },
        },
    };
}

/** towering-transformation.json (14th), a reaction as a polymorph makes the barbarian bigger: each smaller foe within 30 feet, Will. `size`: categories over Medium. */
export function towering(fight, owner, size) {
    if (owner.reactionUsed || !isUp(owner)) return;
    const caught = near(fight, owner, 30).filter((f) => outsizes(f) < size);
    if (!caught.length) return;
    owner.reactionUsed = true;
    const fear = (value) => ({ type: "condition", slug: "frightened", value });
    saveAction(fight, owner, { action: { id: "towering-transformation", feature: "towering-transformation", kind: "save", dc: "class", save: "will", area: { type: "emanation", size: 30 }, traits: ["emotion", "fear", "mental", "visual"], effects: { failure: [fear(1)], criticalFailure: [fear(2), { type: "push", feet: 10 }] } }, targets: caught });
}
