/**
 * The Exemplar's worn ikons' transcendences and the ikon feats beside the weapon's own: each read from
 * `packs/pf2e/feats/class/exemplar/**` and the action it embeds (`actions/class/exemplar/*.json`).
 *
 *   extraActions(E, cfg)   their actions, most of them transcendences (`E.transcend`: the spark must dwell in the ikon)
 *   extraPlugin(E, cfg)    the immanences and answers that need the fight
 *
 * `E` carries exemplar.mjs's own helpers: `ex` (its state), `transcend`, `cfgStrike`, `inReach`.
 */
import { addCondition, addEffect, has, removeCondition } from "../../rules/conditions.mjs";
import { parseFormula, rollFormula } from "../../rules/dice.mjs";
import { DOMAINS } from "../../rules/modifiers.mjs";
import { applyEffects, areaTargets, dealDamage, heal, saveAction, strike, stride } from "../../engine/actions.mjs";
import { saveEV } from "../../engine/ev.mjs";
import { moveToward } from "../../engine/grid.mjs";
import { alliesOf, distance, foesOf, hasTrait, isRanged, isUp, reachOf, withinReach } from "../../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { rollCheck } from "../paizo.mjs";
import { ailments, foeDC } from "../removal.mjs";

const single = (list) => list.map((t) => ({ targets: [t] }));
const HELD = ["grabbed", "restrained", "immobilized"];
/** What a new save might end (One Moment till Glory). */
const ONGOING = ["confused", "fleeing", "paralyzed", "blinded", "slowed", "stunned", "immobilized", "frightened", "sickened", "dazzled", "clumsy", "enfeebled", "stupefied"];

export function extraActions(E, cfg) {
    const { b, level } = cfg;
    const { ex, transcend, cfgStrike, inReach } = E;
    const f = b.feats;
    const out = [];
    const near = (fight, owner, feet) => foesOf(fight, owner).filter((x) => isUp(x) && distance(owner, x) <= feet);
    const die = () => parseFormula(cfg.main.damage).dice[0].faces;
    const weapon = b.weapon;
    /** The ikons worn or on the body: where a body or a worn feat may be imbued. */
    const onBody = [b.body];
    const onWorn = [b.worn];

    for (const worn of cfg.ikons) {
        if (worn === "victors-wreath") {
            // one-moment-till-glory.json, 1 action: each ally in the aura saves again, at +2 status, against one condition that a save put on it (read as Will against its maker's DC).
            const patients = (fight, owner) => alliesOf(fight, owner).filter((a) => isUp(a) && distance(a, owner) <= 15).map((a) => [a, ailments(fight, owner, a, ONGOING)[0]]).filter(([, x]) => x);
            out.push(transcend(cfg, worn, {
                id: "one-moment-till-glory", name: "One Moment till Glory", cost: 1, traits: ["concentrate", "emotion", "mental"],
                candidates: (fight, owner) => { const list = patients(fight, owner); return list.length ? [{ targets: list.map(([a]) => a) }] : []; },
                score: (fight, owner) => patients(fight, owner).reduce((s, [a, x]) => s + x.worth * Math.max(0.05, Math.min(0.95, (21 + (a.spec.saves?.will ?? 0) + 2 - x.dc) / 20)), 0),
                run: (fight, owner) => {
                    for (const [a, x] of patients(fight, owner)) {
                        const r = rollCheck(fight, a, { base: (a.spec.saves?.will ?? 0) + 2, domains: DOMAINS.save("will"), dcBase: foeDC(x.source) });
                        if (r.degree >= 2) removeCondition(a, x.cond.slug);
                    }
                },
            }));
        }
        if (worn === "mirrored-aegis") {
            // raise-the-walls.json, 1 action: the exemplar and an ally within 15 feet have +1 status to AC and Reflex for a minute.
            const walled = (c) => c.effects.some((e) => e.slug === "raise-the-walls");
            out.push(transcend(cfg, worn, {
                id: "raise-the-walls", name: "Raise the Walls", cost: 1, traits: ["force"],
                candidates: (fight, owner) => { const a = alliesOf(fight, owner, false).filter((x) => isUp(x) && !walled(x) && distance(x, owner) <= 15)[0]; return a || !walled(owner) ? [{ targets: [owner, a].filter(Boolean) }] : []; },
                score: (fight, owner, cand) => cand.targets.filter((t) => !walled(t)).length * 0.12 * foesOf(fight, owner).filter(isUp).reduce((s, x) => s + threatPerAction(fight, x), 0),
                run: (fight, owner, choice) => { for (const t of choice.targets) if (!walled(t)) addEffect(t, { slug: "raise-the-walls", feature: "Raise the Walls", modifiers: [{ domains: ["ac", "reflex"], value: 1, type: "status" }] }, owner.id); },
            }));
        }
        if (worn === "bands-of-imprisonment") {
            // break-free.json, 2 actions: an Escape at +2 status, a Stride of twice the Speed, and a melee Strike.
            out.push(transcend(cfg, worn, {
                id: "break-free", name: "Break Free", cost: 2, traits: ["attack", "move"],
                candidates: (fight, owner) => (isRanged(cfg.main) ? [] : single(near(fight, owner, 2 * (owner.spec.speed ?? 25) + (cfg.main.reach ?? 5)))),
                score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: cfgStrike(owner, cfg), targets: cand.targets }, state) + (HELD.some((s) => has(owner, s)) ? 0.7 * threatPerAction(fight, owner) : 0),
                run: (fight, owner, choice) => {
                    const t = choice.targets[0];
                    for (const s of HELD) {
                        const held = owner.conditions.get(s);
                        if (!held) continue;
                        const r = rollCheck(fight, owner, { base: cfg.athletics + 2, domains: DOMAINS.skill("athletics"), dcBase: foeDC(fight.byId.get(held.source)) });
                        if (r.degree >= 2) removeCondition(owner, s);
                    }
                    if (!HELD.some((s) => has(owner, s)) && !inReach(owner, cfgStrike(owner, cfg), t)) moveToward(fight, owner, t, 2 * (owner.spec.speed ?? 25), cfg.main.reach ?? 5);
                    if (isUp(owner) && inReach(owner, cfgStrike(owner, cfg), t)) strike(fight, owner, { action: cfgStrike(owner, cfg), targets: [t] });
                },
            }));
        }
        if (worn === "thousand-league-sandals") {
            // marathon-dash.json, 1 action: a Stride, and each ally within 10 feet as it starts may Stride as a reaction.
            const far = (fight, c) => { const t = near(fight, c, 1000).sort((x, y) => distance(c, x) - distance(c, y))[0]; return t && reachOf(c) > 0 && !withinReach(c, t, reachOf(c)) ? t : null; };
            const behind = (fight, owner) => alliesOf(fight, owner, false).filter((a) => isUp(a) && !a.reactionUsed && distance(a, owner) <= 10 && far(fight, a));
            out.push(transcend(cfg, worn, {
                id: "marathon-dash", name: "Marathon Dash", cost: 1, traits: ["move"],
                candidates: (fight, owner) => { const t = far(fight, owner); return t ? [{ targets: [t] }] : []; },
                score: (fight, owner) => 0.8 * threatPerAction(fight, owner) + behind(fight, owner).reduce((s, a) => s + 0.6 * threatPerAction(fight, a), 0),
                run: (fight, owner, choice) => {
                    const along = behind(fight, owner);
                    stride(fight, owner, choice.targets[0], cfg.main.reach ?? 5);
                    for (const a of along) {
                        const t = far(fight, a);
                        if (!t) continue;
                        a.reactionUsed = true;
                        stride(fight, a, t, reachOf(a));
                    }
                },
            }));
        }
        if (worn === "eye-catching-spot") {
            // captivating-charm.json, 2 actions, 30 feet: Will against the class DC or fascinated to the next turn: it concentrates on nobody else, until the exemplar turns on it.
            const charm = { id: "captivating-charm", feature: "Captivating Charm", kind: "save", dc: "class", save: "will", effects: {} };
            const casts = (t) => t.spec.actions.some((a) => a.spell && (a.traits ?? []).includes("concentrate"));
            out.push(transcend(cfg, worn, {
                id: "captivating-charm", name: "Captivating Charm", cost: 2, traits: ["concentrate", "emotion", "mental", "visual"],
                candidates: (fight, owner) => single(near(fight, owner, 30).filter((t) => casts(t) && !ex(owner).charmed)),
                score: (fight, owner, cand) => { const { p } = saveEV(fight, owner, charm, cand.targets[0]); return (p[0] + p[1]) * 0.8 * threatPerAction(fight, cand.targets[0]); },
                run: (fight, owner, choice) => {
                    const [r] = saveAction(fight, owner, { action: charm, targets: choice.targets });
                    if (r && r.degree <= 1) ex(owner).charmed = { id: choice.targets[0].id, until: fight.round + 1 };
                },
            }));
        }
    }

    if (f.has("binding-serpents-celestial-arrow")) {
        // coiling-serpents.json, 2 actions: a ranged Strike; hit, Reflex or immobilized until it Escapes (read as its next two turns).
        const coil = { id: "coiling-serpents-save", feature: "Coiling Serpents", kind: "save", dc: "class", save: "reflex", effects: { failure: [{ type: "condition", slug: "immobilized", duration: { turns: 2, phase: "end", of: "target" } }], criticalFailure: [{ type: "condition", slug: "immobilized", duration: { turns: 2, phase: "end", of: "target" } }] } };
        out.push(transcend(cfg, weapon, {
            id: "coiling-serpents", name: "Coiling Serpents", cost: 2, traits: ["attack"],
            candidates: (fight, owner) => single(foesOf(fight, owner).filter((t) => isUp(t) && inReach(owner, cfg.main, t) && !has(t, "immobilized"))),
            score: (fight, owner, cand, state) => { const t = cand.targets[0]; const { p } = saveEV(fight, owner, coil, t); return scoreOf(fight, owner, { action: cfg.main, targets: [t] }, state) + 0.6 * (p[0] + p[1]) * effectValue(fight, owner, t, { type: "condition", slug: "immobilized", duration: { turns: 1 } }); },
            run: (fight, owner, choice) => {
                const r = strike(fight, owner, { action: cfg.main, targets: choice.targets });
                if (r?.degree >= 2 && isUp(choice.targets[0])) saveAction(fight, owner, { action: coil, targets: choice.targets });
            },
        }));
    }
    if (f.has("mated-birds-in-paired-flight")) {
        // rejoin-in-flight.json, 2 actions: two throws at one creature in the first increment, flanked for both, the penalty after; both hitting, a weapon die more.
        const open = [{ slug: "off-guard", domains: ["ac"], value: -2, type: "circumstance" }];
        out.push(transcend(cfg, weapon, {
            id: "rejoin-in-flight", name: "Rejoin in Flight", cost: 2, attacksCounted: 2, traits: ["attack"],
            candidates: (fight, owner) => single(near(fight, owner, cfg.main.range)),
            score: (fight, owner, cand, state) => 2.3 * scoreOf(fight, owner, { action: cfg.main, targets: cand.targets }, state),
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                const made = owner.attacksMade;
                addEffect(t, { slug: "rejoin-in-flight", feature: "Rejoin in Flight", modifiers: open }, owner.id);
                const hits = [0, 1].map(() => (isUp(t) ? strike(fight, owner, { action: cfg.main, targets: [t] }, { attacksMade: made }) : null)).filter((r) => r?.degree >= 2).length;
                t.effects = t.effects.filter((e) => e.slug !== "rejoin-in-flight");
                if (hits === 2 && isUp(t)) dealDamage(fight, { actor: owner, target: t, byType: new Map([[cfg.main.type, rollFormula(`1d${die()}`, fight.rng)]]), physical: true, feature: "Rejoin in Flight" });
                owner.attacksMade = made + 2;
            },
        }));
    }
    if (f.has("infinite-blades-celestial-arrow")) {
        // heaven-rains-an-ending.json, 3 actions: a ranged Strike at −2 at each enemy in a cone as long as the first range increment, spirit damage.
        const rain = { area: { type: "cone", size: cfg.main.range } };
        const shot = { ...cfg.main, id: "heaven-rains-an-ending-strike", attack: cfg.main.attack - 2, type: "spirit" };
        out.push(transcend(cfg, weapon, {
            id: "heaven-rains-an-ending", name: "Heaven Rains an Ending", cost: 3, traits: ["attack", "spirit"],
            candidates: (fight, owner) => near(fight, owner, cfg.main.range).map((t) => ({ targets: areaTargets(fight, owner, rain, t) })).filter((c) => c.targets.length >= 2),
            score: (fight, owner, cand, state) => cand.targets.reduce((s, t) => s + scoreOf(fight, owner, { action: shot, targets: [t] }, state), 0),
            run: (fight, owner, choice) => {
                const made = owner.attacksMade;
                for (const t of choice.targets) if (isUp(t) && isUp(owner)) strike(fight, owner, { action: shot, targets: [t] }, { attacksMade: made });
                owner.attacksMade = made + choice.targets.length;
            },
        }));
    }
    if (f.has("follow-the-threads-of-fate")) {
        // unravel-the-future.json, 1 action: for a minute, the first attack or skill check a +1 would turn has it.
        out.push(transcend(cfg, weapon, {
            id: "unravel-the-future", name: "Unravel the Future", cost: 1, traits: ["fortune"],
            candidates: (fight, owner) => (ex(owner).thread ? [] : [{ targets: [] }]),
            score: (fight, owner) => 0.25 * threatPerAction(fight, owner),
            run: (fight, owner) => { ex(owner).thread = true; },
        }));
    }
    if (f.has("riddle-the-sphinx")) {
        // tangle-in-riddle.json, 1 action, 30 feet: Will against the class DC: stupefied 1 for a round, or 1d4, confused too on a critical failure; once an hour each.
        const riddle = { id: "tangle-in-riddle", feature: "Tangle in Riddle", kind: "save", dc: "class", save: "will", effects: {} };
        for (const ikon of onBody) out.push(transcend(cfg, ikon, {
            id: "tangle-in-riddle", name: "Tangle in Riddle", cost: 1, traits: ["auditory", "mental"],
            candidates: (fight, owner) => single(near(fight, owner, 30).filter((t) => !t.immuneTo.has("tangle-in-riddle"))),
            score: (fight, owner, cand) => { const t = cand.targets[0]; const { p } = saveEV(fight, owner, riddle, t); return (p[1] + p[2]) * effectValue(fight, owner, t, { type: "condition", slug: "stupefied", value: 1 }) + p[0] * 3 * threatPerAction(fight, t); },
            run: (fight, owner, choice) => {
                const t = choice.targets[0];
                t.immuneTo.add("tangle-in-riddle");
                const [r] = saveAction(fight, owner, { action: riddle, targets: [t] });
                if (!r || r.degree > 2 || !isUp(t)) return;
                const expiry = () => ({ of: owner.id, phase: "start", turns: r.degree === 2 ? 1 : fight.rng.die(4) });
                addCondition(t, { slug: "stupefied", value: 1, source: owner.id, feature: "Tangle in Riddle", expiry: expiry() });
                if (r.degree === 0) addCondition(t, { slug: "confused", source: owner.id, feature: "Tangle in Riddle", expiry: expiry() });
            },
        }));
    }
    if (f.has("warped-by-rage")) {
        // spasm-of-the-berserker.json, 1 action: the 4th-rank Enlarge (its immanence) and a 6th-rank Moon Frenzy to the end of the next turn: 10 temporary Hit Points, 10 feet more Speed. (Its fangs are no better than the ikon.)
        out.push(transcend(cfg, b.body, {
            id: "spasm-of-the-berserker", name: "Spasm of the Berserker", cost: 1,
            candidates: () => [{ targets: [] }],
            score: (fight, owner) => Math.max(0, 10 - owner.temp) * 0.6 + 4 * 0.6 * 3,
            run: (fight, owner) => {
                owner.temp = Math.max(owner.temp, 10);
                addEffect(owner, { slug: "warped-by-rage", feature: "Warped by Rage", modifiers: [{ domains: ["melee-damage"], value: 4, type: "status" }, { slug: "clumsy", domains: ["ac", "reflex"], value: -1, type: "status" }], expiry: { of: owner.id, phase: "end", turns: 2 } }, owner.id);
            },
        }));
    }
    if (f.has("destined-victory")) {
        // only-you-and-i.json, 1 action: an enemy in reach has +2 circumstance to hit the exemplar to the end of its next turn, and Will against the class DC to do anything to anybody else; its misses heal 1d8 + 5.
        for (const ikon of onWorn) out.push(transcend(cfg, ikon, {
            id: "only-you-and-i", name: "Only You and I", cost: 1, traits: ["concentrate"],
            candidates: (fight, owner) => single(near(fight, owner, cfg.main.reach ?? 5)),
            score: (fight, owner, cand) => { const { p } = saveEV(fight, owner, { id: "x", kind: "save", dc: "class", save: "will" }, cand.targets[0]); return 0.8 * (p[0] + p[1]) * threatPerAction(fight, cand.targets[0]); },
            run: (fight, owner, choice) => { ex(owner).duel = { id: choice.targets[0].id, until: fight.round + 1 }; },
        }));
    }
    if (f.has("gift-of-the-immortal-herb")) {
        // shed-the-mortal-skin.json, 1 action: persistent fire and acid end; the next damage a foe deals the exemplar to its next turn grows a herb worth half of it to an ally.
        for (const ikon of onBody) out.push(transcend(cfg, ikon, {
            id: "shed-the-mortal-skin", name: "Shed the Mortal Skin", cost: 1, traits: ["healing", "light", "vitality"],
            candidates: () => [{ targets: [] }],
            score: (fight, owner) => { const hurt = alliesOf(fight, owner, false).some((a) => !a.dead && a.hp < 0.7 * a.maxHp && distance(a, owner) <= 15); return (hurt ? 0.3 * foesOf(fight, owner).filter((x) => distance(x, owner) <= 10).reduce((s, x) => s + threatPerAction(fight, x), 0) : 0) + (owner.persistent.some((p) => ["fire", "acid"].includes(p.type)) ? 5 : 0); },
            run: (fight, owner) => {
                owner.persistent = owner.persistent.filter((p) => !["fire", "acid"].includes(p.type));
                ex(owner).herb = fight.round + 1;
            },
        }));
    }
    if (f.has("mark-of-the-sage")) {
        // a-challenge-for-heroes.json, 2 actions, 60 feet: for a minute the enemy deals 10 more spirit damage to the exemplar, and each time, every ally that has it in melee reach may make a Reactive Strike.
        const helpers = (fight, owner, t) => alliesOf(fight, owner, false).filter((a) => isUp(a) && reachOf(a) > 0 && distance(a, t) <= reachOf(a) + 25).length;
        for (const ikon of onWorn) out.push(transcend(cfg, ikon, {
            id: "a-challenge-for-heroes", name: "A Challenge for Heroes", cost: 2, traits: ["concentrate", "mental", "spirit"],
            candidates: (fight, owner) => (ex(owner).challenge ? [] : single(near(fight, owner, 60).sort((x, y) => y.hp - x.hp).slice(0, 1))),
            score: (fight, owner, cand) => (owner.hp > 0.6 * owner.maxHp ? helpers(fight, owner, cand.targets[0]) * 1.2 * threatPerAction(fight, owner) - 15 : 0),
            run: (fight, owner, choice) => { ex(owner).challenge = choice.targets[0].id; },
        }));
    }
    if (f.has("shroud-of-ghosts")) {
        // skirt-the-underworld.json, 2 actions: invisible for a round and a flight of up to the Speed: each enemy passed, Fortitude against the class DC or blinded for a minute, a round more unseen for each.
        const pass = { id: "skirt-the-underworld", feature: "Skirt the Underworld", kind: "save", dc: "class", save: "fortitude", incapacitation: true, rank: Math.ceil(level / 2), effects: { failure: [{ type: "condition", slug: "blinded", duration: { turns: 10, phase: "start" } }], criticalFailure: [{ type: "condition", slug: "blinded" }] } };
        const beside = (fight, owner) => near(fight, owner, (owner.spec.speed ?? 25) / 2 + 5).filter((t) => !has(t, "blinded") && !hasTrait(t, "undead")).slice(0, 3);
        for (const ikon of onWorn) out.push(transcend(cfg, ikon, {
            id: "skirt-the-underworld", name: "Skirt the Underworld", cost: 2, traits: ["concentrate", "illusion", "incapacitation", "move"],
            candidates: (fight, owner) => { const t = beside(fight, owner); return t.length ? [{ targets: t }] : []; },
            score: (fight, owner, cand) => cand.targets.reduce((s, t) => { const { p } = saveEV(fight, owner, pass, t); return s + (p[0] + p[1]) * 0.5 * 2 * 2 * threatPerAction(fight, t); }, 0) + 0.4 * cand.targets.reduce((s, t) => s + threatPerAction(fight, t), 0),
            run: (fight, owner, choice) => {
                const res = saveAction(fight, owner, { action: pass, targets: choice.targets.filter(isUp) }) ?? [];
                addEffect(owner, { slug: "invisible", hidden: true, holdsAfterStrike: true, from: new Set(foesOf(fight, owner).map((x) => x.id)), feature: "Skirt the Underworld", expiry: { of: owner.id, phase: "start", turns: 1 + res.filter((r) => r.degree <= 1).length } }, owner.id);
            },
        }));
    }
    if (f.has("complete-the-heros-journey")) {
        // complete-the-heros-journey.json, 1 action, once every 10 minutes: two other ikons transcended, and the spark in a third: in place of its own transcendence, the 3-action Heal at half the level: (rank)d8 to all within 30 feet.
        const rank = Math.ceil(level / 2);
        const hurt = (fight, owner) => alliesOf(fight, owner).filter((a) => !a.dead && distance(a, owner) <= 30 && a.hp < a.maxHp);
        for (const ikon of cfg.ikons) out.push(transcend(cfg, ikon, {
            id: `complete-the-heros-journey-${ikon}`, name: "Complete the Hero's Journey", cost: 1, traits: ["healing", "vitality"], frequency: { per: "encounter", max: 1 },
            candidates: (fight, owner) => ([...ex(owner).done].filter((i) => i !== ikon).length >= 2 && !ex(owner).journeyed && hurt(fight, owner).length ? [{ targets: hurt(fight, owner) }] : []),
            score: (fight, owner, cand) => cand.targets.reduce((s, a) => s + Math.min(4.5 * rank, a.maxHp - a.hp) * (a.hp < 0.4 * a.maxHp ? 1.2 : 0.45), 0),
            run: (fight, owner, choice) => {
                ex(owner).journeyed = true;
                const back = rollFormula(`${rank}d8`, fight.rng);
                for (const a of choice.targets) heal(fight, owner, a, back, "Complete the Hero's Journey");
            },
        }));
    }
    if (f.has("shield-of-stone") && cfg.shielded) {
        // brandish-the-gorgons-gaze.json, 1 action: the aegis raised; a melee attack it Blocks to the next turn: its maker, Fortitude against the class DC or slowed 1 for a minute.
        out.push(transcend(cfg, "mirrored-aegis", {
            id: "brandish-the-gorgons-gaze", name: "Brandish the Gorgon's Gaze", cost: 1, traits: ["earth", "visual"],
            candidates: (fight, owner) => (near(fight, owner, 10).some((t) => !t.immuneTo.has("gorgons-gaze")) ? [{ targets: [] }] : []),
            score: (fight, owner) => 0.25 * Math.max(0, ...near(fight, owner, 10).map((t) => effectValue(fight, owner, t, { type: "condition", slug: "slowed", value: 1, duration: { turns: 3 } }))) + 0.3 * threatPerAction(fight, owner),
            run: (fight, owner) => {
                addEffect(owner, { slug: "raise-shield", shieldRaised: true, modifiers: [{ domains: ["ac"], value: 2, type: "circumstance" }], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id);
                ex(owner).gorgon = fight.round + 1;
            },
        }));
    }
    if (f.has("as-a-thousand-soldiers")) {
        // as-a-thousand-soldiers.json, 2 actions, once an hour: a flight of twice the Speed through enemies: (half of the level less two, and one more each two levels from 10th)d4 piercing and as much poison to each, basic Reflex.
        const n = Math.max(1, Math.floor((level - 2) / 2)) + (level >= 10 ? 1 + Math.floor((level - 10) / 2) : 0);
        const swarm = { id: "as-a-thousand-soldiers", feature: "As a Thousand Soldiers", kind: "save", dc: "class", save: "reflex", basic: true, damage: [{ formula: `${n}d4`, type: "piercing" }, { formula: `${n}d4`, type: "poison" }], area: { type: "line", size: 50 } };
        out.push({
            id: swarm.id, name: swarm.feature, feature: swarm.feature, kind: "custom", cost: 2, traits: ["divine", "exemplar", "move"], frequency: { per: "day", max: 1 },
            candidates: (fight, owner) => (HELD.some((s) => has(owner, s)) ? [] : near(fight, owner, 50).map((t) => ({ targets: areaTargets(fight, owner, swarm, t) })).filter((c) => c.targets.length)),
            score: (fight, owner, cand) => cand.targets.reduce((s, t) => s + saveEV(fight, owner, swarm, t).ev, 0) - (fight.fightsLeft > 1 ? 4 : 0),
            run: (fight, owner, choice) => {
                saveAction(fight, owner, { action: swarm, targets: choice.targets.filter(isUp) });
                const last = choice.targets[choice.targets.length - 1];
                if (isUp(owner) && !isRanged(cfg.main)) moveToward(null, owner, last, 50, cfg.main.reach ?? 5);
            },
        });
    }
    if (f.has("raise-island")) {
        // raise-island.json, 3 actions, once an hour: each enemy within 30 feet, Fortitude or swept 15 feet and off-guard to the next turn; then a melee Strike.
        const sweep = { id: "raise-island", feature: "Raise Island", kind: "save", dc: "class", save: "fortitude", area: { type: "emanation", size: 30 }, effects: {} };
        const open = [{ type: "condition", slug: "off-guard", duration: { turns: 1, phase: "start" } }];
        out.push({
            id: "raise-island", name: "Raise Island", feature: "Raise Island", kind: "custom", cost: 3, traits: ["attack", "divine", "earth", "exemplar"], frequency: { per: "day", max: 1 },
            candidates: (fight, owner) => { const t = near(fight, owner, 30); return t.length >= 2 ? [{ targets: t }] : []; },
            score: (fight, owner, cand, state) => cand.targets.reduce((s, t) => { const { p } = saveEV(fight, owner, sweep, t); return s + (p[0] + p[1]) * effectValue(fight, owner, t, { type: "condition", slug: "off-guard", duration: { turns: 1 } }); }, 0) + (isRanged(cfg.main) ? 0 : 0.7 * Math.max(0, ...cand.targets.map((t) => scoreOf(fight, owner, { action: cfg.main, targets: [t] }, state)))) - (fight.fightsLeft > 1 ? 4 : 0),
            run: (fight, owner, choice) => {
                const list = choice.targets.filter(isUp);
                const res = saveAction(fight, owner, { action: sweep, targets: list }) ?? [];
                res.forEach((r, i) => {
                    if (r.degree > 1 || !isUp(list[i])) return;
                    applyEffects(fight, owner, list[i], open, "Raise Island");
                    // Swept to where the exemplar, and its side, can reach it.
                    moveToward(null, list[i], owner, 15, 5);
                });
                const t = !isRanged(cfg.main) && list.filter((x) => isUp(x) && inReach(owner, cfgStrike(owner, cfg), x)).sort((x, y) => x.hp - y.hp)[0];
                if (t) strike(fight, owner, { action: cfgStrike(owner, cfg), targets: [t] });
            },
        });
    }
    return out;
}

export function extraPlugin(E, cfg) {
    const { b } = cfg;
    const { ex } = E;
    const f = b.feats;
    const inIkon = (owner, ikon) => ex(owner).spark === ikon;
    const duelling = (fight, owner, actor) => { const d = ex(owner).duel; return d && d.id === actor.id && d.until >= fight.round; };
    const will = { id: "only-you-and-i-save", feature: "Only You and I", kind: "save", dc: "class", save: "will", effects: {} };
    return {
        id: "exemplar-extras",
        on: {
            turnStart: ({ fight, owner, actor }) => {
                if (actor !== owner) return;
                const s = ex(owner);
                if (s.charmed && s.charmed.until <= fight.round) s.charmed = null;
                if (s.herb && s.herb <= fight.round) s.herb = null;
                if (s.gorgon && s.gorgon <= fight.round) s.gorgon = null;
                owner.memory.swung = 0;
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                const s = ex(owner);
                const targets = choice?.targets ?? [];
                if (actor === owner) {
                    // The charm ends when the exemplar turns on the one it charmed.
                    if (s.charmed && targets.some((t) => t?.id === s.charmed.id) && action.id !== "captivating-charm") s.charmed = null;
                    if (action.kind !== "strike") return;
                    const mods = [];
                    // twin-stars.json (1st): two halves with the twin trait: 1 more a weapon die once the other has struck this turn.
                    if (f.has("twin-stars") && owner.memory.swung > 0) mods.push({ domains: ["strike-damage"], value: cfg.dice, type: "circumstance" });
                    if (mods.length) addEffect(owner, { slug: "ikon-transient", feature: "Twin Stars", modifiers: mods }, owner.id);
                    return;
                }
                if (actor.side === owner.side || !isUp(owner) || choice?.countered) return;
                // Captivating Charm: fascinated, it concentrates on nothing but the exemplar.
                if (s.charmed?.id === actor.id && (action.traits ?? []).includes("concentrate") && targets.length && !targets.includes(owner)) { choice.countered = true; return; }
                if (duelling(fight, owner, actor)) {
                    const away = targets.length && targets.some((t) => t?.side === owner.side) && !targets.includes(owner);
                    if (away) {
                        const [r] = saveAction(fight, owner, { action: will, targets: [actor] });
                        if (r && r.degree <= 1) { choice.countered = true; return; }
                    } else if (action.kind === "strike") addEffect(actor, { slug: "exemplar-on-foe", feature: "Only You and I", modifiers: [{ domains: ["attack"], value: 2, type: "circumstance" }] }, owner.id);
                }
                // destined-victory.json: +2 status to AC against the next attack of a foe that has hit the exemplar in melee.
                if (action.kind === "strike" && targets.includes(owner) && s.destined?.has(actor.id)) {
                    s.destined.delete(actor.id);
                    addEffect(owner, { slug: "ikon-transient", feature: "Destined Victory", modifiers: [{ domains: ["ac"], value: 2, type: "status" }] }, owner.id);
                }
            },
            actionEnd: ({ owner, actor }) => {
                if (actor !== owner) return;
                // warped-by-rage.json's immanence: the 4th-rank Enlarge while the spark is in the body ikon: +4 status to melee damage, clumsy 1. (Its reach is left out.)
                const on = owner.effects.some((e) => e.slug === "immanence:enlarged");
                if (f.has("warped-by-rage") && inIkon(owner, b.body) && !on) addEffect(owner, { slug: "immanence:enlarged", feature: "Warped by Rage", modifiers: [{ domains: ["melee-damage"], value: 4, type: "status" }, { slug: "clumsy", domains: ["ac", "reflex"], value: -1, type: "status" }] }, owner.id);
            },
            rollRolled: ({ owner, roller, rolled, kind, degreeAt }) => {
                // Unravel the Future: the +1 that turns the roll.
                if (roller !== owner || !ex(owner).thread || !["strike", "check"].includes(kind) || rolled.die >= 19 || rolled.die === 1) return;
                const now = degreeAt(rolled.die);
                if (now < 1 || degreeAt(rolled.die + 1) <= now) return;
                ex(owner).thread = false;
                rolled.die += 1;
            },
            strike: ({ fight, owner, actor, target, action, degree }) => {
                const s = ex(owner);
                if (actor === owner) {
                    owner.memory.swung = (owner.memory.swung ?? 0) + 1;
                    // infinite-blades-celestial-arrow.json's immanence: up to two enemies beside the target take the weapon's dice in spirit damage.
                    if (f.has("infinite-blades-celestial-arrow") && inIkon(owner, b.weapon) && degree >= 2 && isRanged(action) && action.id !== "heaven-rains-an-ending-strike") {
                        for (const x of foesOf(fight, owner).filter((o) => o !== target && isUp(o) && distance(o, target) <= 5).slice(0, 2)) dealDamage(fight, { actor: owner, target: x, byType: new Map([["spirit", rollFormula(`${cfg.dice}d${parseFormula(cfg.main.damage).dice[0].faces}`, fight.rng)]]), feature: "Infinite Blades, Celestial Arrow" });
                    }
                    // red-gold-mortality.json: the wound is marked.
                    if (f.has("red-gold-mortality") && inIkon(owner, b.weapon) && degree >= 2 && isUp(target)) s.gold.add(target.id);
                    return;
                }
                if (actor.side === owner.side || target !== owner) return;
                if (degree >= 2 && !isRanged(action) && f.has("destined-victory") && inIkon(owner, b.worn)) (s.destined ??= new Set()).add(actor.id);
                if (degree < 2 && duelling(fight, owner, actor) && isUp(owner)) heal(fight, owner, owner, rollFormula("1d8+5", fight.rng), "Only You and I");
                if (degree >= 2 && s.challenge === actor.id && isUp(owner) && isUp(actor)) {
                    // A Challenge for Heroes: 10 spirit damage more, and the allies' Reactive Strikes.
                    dealDamage(fight, { actor, target: owner, byType: new Map([["spirit", 10]]), feature: "A Challenge for Heroes" });
                    for (const a of alliesOf(fight, owner, false)) {
                        if (!isUp(actor) || !isUp(a) || a.reactionUsed) continue;
                        const w = a.spec.actions.find((x) => x.kind === "strike" && !x.spell && !isRanged(x) && withinReach(a, actor, x.reach ?? 5));
                        if (!w) continue;
                        a.reactionUsed = true;
                        const before = actor.hp + actor.temp;
                        strike(fight, a, { action: w, targets: [actor] }, { attacksMade: 0, reaction: true });
                        const dealt = before - Math.max(0, actor.hp) - actor.temp;
                        if (dealt > 0) fight.telemetry.add(owner.seat, "contributed", dealt, "A Challenge for Heroes");
                        if (!isUp(actor)) a.temp = Math.max(a.temp, cfg.level);
                    }
                }
            },
            damage: ({ fight, owner, actor, target, amount }) => {
                const s = ex(owner);
                // The herb that grows where the exemplar bled: half of it back to whoever needs it most beside it (who spends its reaction, read for the action it takes to pluck it).
                if (target !== owner || !s.herb || !actor || actor.side === owner.side || amount <= 0) return;
                const a = alliesOf(fight, owner, false).filter((x) => isUp(x) && !x.reactionUsed && x.hp < x.maxHp && distance(x, owner) <= 15).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
                if (!a) return;
                s.herb = null;
                a.reactionUsed = true;
                heal(fight, owner, a, Math.floor(amount / 2), "Shed the Mortal Skin");
            },
            healed: ({ fight, owner, target, effective }) => {
                const s = ex(owner);
                // Red-Gold Mortality: Will against the class DC, or half of what it regains is lost, all on a critical failure; then the mark fades.
                if (!effective || target.side === owner.side || !s.gold.has(target.id) || !isUp(target)) return;
                s.gold.delete(target.id);
                const [r] = saveAction(fight, owner, { action: { id: "red-gold-mortality", feature: "Red-Gold Mortality", kind: "save", dc: "class", save: "will", effects: {} }, targets: [target] }) ?? [];
                const lost = !r || r.degree >= 2 ? 0 : r.degree === 1 ? Math.floor(effective / 2) : effective;
                target.hp = Math.max(1, target.hp - lost);
                if (lost) fight.telemetry.add(owner.seat, "contributed", lost, "Red-Gold Mortality");
            },
            shieldBlocked: ({ fight, owner, actor, target }) => {
                if (target !== owner || !ex(owner).gorgon || !actor || actor.side === owner.side || !isUp(actor) || actor.immuneTo.has("gorgons-gaze")) return;
                actor.immuneTo.add("gorgons-gaze");
                const slow = [{ type: "condition", slug: "slowed", value: 1, duration: { turns: 10, phase: "start" } }];
                saveAction(fight, owner, { action: { id: "gorgons-gaze", feature: "Brandish the Gorgon's Gaze", kind: "save", dc: "class", save: "fortitude", effects: { failure: slow, criticalFailure: slow } }, targets: [actor] });
            },
        },
    };
}
