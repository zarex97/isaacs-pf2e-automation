/**
 * The Thaumaturge's feats beside the first ones written: each read from `packs/pf2e/feats/class/thaumaturge/**`.
 *
 *   scrolls(cfg, c)          Scroll Esoterica's temporary scrolls, and Wonder Worker's spell
 *   extraActions(K, cfg)     Divine Disharmony, Root to Life, Sever Magic, the talismans an action activates
 *   extraPlugin(K, cfg)      the day's talismans, the links of Paired Link, and who is off-guard to the thaumaturge alone
 *   aimed(cfg, ...)          what Divine Disharmony adds to a Strike's worth
 *   linked(fight, owner, cfg) the allies a Paired Link reaches
 *
 * `K` carries thaumaturge.mjs's own helpers: `stateOf`.
 */
import { addCondition, addEffect, has } from "../../rules/conditions.mjs";
import { SUCCESS } from "../../rules/degree.mjs";
import { DOMAINS } from "../../rules/modifiers.mjs";
import { flankers, strike } from "../../engine/actions.mjs";
import { strikeOutlook } from "../../engine/ev.mjs";
import { alliesOf, distance, foesOf, hasTrait, isUp, reachOf, withinReach } from "../../engine/state.mjs";
import { effectValue, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { counteractBest, counteractValue } from "../../bestiary.mjs";
import { spellAt } from "../casting.mjs";
import { checkOddsOf, rollCheck } from "../paizo.mjs";
import { strikeThen } from "../fighter.mjs";

const single = (list) => list.map((t) => ({ targets: [t] }));

/* ------------------------------------------------------------------------------------------------ */
/*  Scrolls and wonders                                                                              */
/* ------------------------------------------------------------------------------------------------ */

/** A scroll by its rank, of any tradition: what a martial with a class DC and no slots would want once a day. */
const SCROLLS = { 1: "fear", 2: "acid-grip", 3: "slow", 4: "vision-of-death", 5: "synesthesia", 6: "chain-lightning", 7: "eclipse-burst" };
/** When each feat's scrolls come: [feat, level, rank]. */
const SCROLL_FEATS = [["scroll-esoterica", 6, 1], ["scroll-esoterica", 8, 2], ["elaborate-scroll-esoterica", 12, 3], ["elaborate-scroll-esoterica", 14, 4], ["elaborate-scroll-esoterica", 16, 5], ["grand-scroll-esoterica", 18, 6], ["grand-scroll-esoterica", 20, 7]];
/** Wonder Worker's 8th-rank spells, by the tradition of the skill made legendary (Occultism or Religion here). */
const WONDERS = ["eclipse-burst", "spirit-song"];

export function scrolls(cfg, c) {
    // scroll-thaumaturgy.json: any tradition, on the class DC.
    const caster = { ...c, spellDC: c.classDC, spellAttack: c.classDC - 10 };
    const out = [];
    for (const [feat, level, rank] of SCROLL_FEATS) {
        if (!cfg.feats.has(feat) || cfg.level < level) continue;
        const a = spellAt(SCROLLS[rank], caster, { rank, copies: 1 });
        // An Interact draws it, with the hand that holds the implement.
        if ((a.cost ?? 2) <= 2) out.push({ ...a, id: `scroll-${a.id}`, name: `${a.name} (scroll)`, feature: "scroll-esoterica", cost: (a.cost ?? 2) + 1, traits: [...new Set([...(a.traits ?? []), "manipulate"])], cantrip: undefined });
    }
    if (cfg.feats.has("wonder-worker")) {
        // wonder-worker.json (20th), once a day: one spell of 8th rank on the class DC.
        for (const slug of WONDERS) {
            const a = spellAt(slug, caster, { rank: 8, copies: 1 });
            out.push({ ...a, id: `wonder-${a.id}`, name: `${a.name} (Wonder Worker)`, feature: "wonder-worker", wonder: true, cantrip: undefined });
        }
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Links                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/** paired-link.json (4th): an ally counts as adjacent whatever the distance; seven-part-link.json (16th): up to six. */
export function linked(fight, owner, cfg) {
    if (!cfg.feats.has("paired-link")) return [];
    const allies = alliesOf(fight, owner, false).filter((a) => !a.spec.companionOf);
    return allies.sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, cfg.feats.has("seven-part-link") ? 6 : 1);
}

/* ------------------------------------------------------------------------------------------------ */
/*  Talismans                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

/**
 * talisman-esoterica.json (2nd): two temporary talismans a day, of an item level up to half the thaumaturge's; elaborate (8th): four; grand
 * (14th): two on one item. One (or two) on the weapon for each fight, the best its level affords (`equipment/*.json`, GM Core):
 *   predators-claw 1   a critical hit's critical specialization          fear-gem 4        2 actions: a Strike that frightens
 *   tiger-menuki 5     forceful and sweep for the fight                  gallows-tooth 8   a Strike its target is off-guard to, and to the turn's end
 *   potency-crystal 1  +1 striking for a turn, before the runes are
 */
export function talismansOf(cfg) {
    if (!cfg.feats.has("talisman-esoterica")) return { perDay: 0, kinds: [] };
    const top = Math.floor(cfg.level / 2);
    const best = top >= 8 ? ["gallows-tooth", "tiger-menuki"] : top >= 4 ? ["fear-gem", "tiger-menuki"] : cfg.level < 4 ? ["potency-crystal"] : ["predators-claw"];
    return { perDay: cfg.feats.has("elaborate-talisman-esoterica") ? 4 : 2, kinds: best.slice(0, cfg.feats.has("grand-talisman-esoterica") ? 2 : 1) };
}

export function extraActions(K, cfg) {
    const { feats, weapon, level } = cfg;
    const out = [];
    const { kinds } = talismansOf(cfg);
    const worn = (owner, kind) => K.stateOf(owner).talismans?.includes(kind);
    const spend = (owner, kind) => { const m = K.stateOf(owner); m.talismans = m.talismans.filter((k) => k !== kind); owner.dayUsed.set("talismans", (owner.dayUsed.get("talismans") ?? 0) + 1); };
    const reach = weapon.reach ?? 5;
    if (kinds.includes("fear-gem")) {
        const gem = strikeThen(weapon, { id: "fear-gem", feature: "talisman-esoterica", cost: 2 }, (fight, owner, t, r) => {
            if (r?.degree >= SUCCESS && isUp(t)) addCondition(t, { slug: "frightened", value: r.degree > SUCCESS ? 2 : 1, source: owner.id, feature: "talisman-esoterica" });
        }, (fight, owner, t) => 0.6 * effectValue(fight, owner, t, { type: "condition", slug: "frightened", value: 1 }));
        out.push({ ...gem, strikes: true, candidates: (fight, owner) => (worn(owner, "fear-gem") ? single(foesOf(fight, owner).filter((f) => isUp(f) && withinReach(owner, f, reach) && !has(f, "frightened"))) : []), run: (fight, owner, choice) => { spend(owner, "fear-gem"); gem.run(fight, owner, choice); } });
    }
    if (kinds.includes("gallows-tooth")) {
        out.push({
            id: "gallows-tooth", name: "Gallows Tooth", kind: "custom", cost: 1, traits: ["attack", "manipulate"], attacksCounted: 1, feature: "talisman-esoterica", strikes: true,
            candidates: (fight, owner) => (worn(owner, "gallows-tooth") ? single(foesOf(fight, owner).filter((f) => isUp(f) && distance(owner, f) <= 5 && !has(f, "off-guard") && !flankers(fight, owner, f).length)) : []),
            score: (fight, owner, cand, state) => scoreOf(fight, owner, { action: weapon, targets: cand.targets }, state) + (1 + Math.max(0, state.actionsLeft - 1)) * edge(fight, owner, weapon, cand.targets[0], state),
            run: (fight, owner, choice) => {
                spend(owner, "gallows-tooth");
                addCondition(choice.targets[0], { slug: "off-guard", source: owner.id, expiry: { of: owner.id, phase: "end", turns: 1 }, feature: "talisman-esoterica" });
                strike(fight, owner, { action: { ...weapon, feature: "talisman-esoterica" }, targets: choice.targets });
            },
        });
    }
    if (feats.has("divine-disharmony")) {
        // divine-disharmony.json (1st), 1 action, 60 feet: Intimidation against Will (+2 circumstance against the devout): off-guard to the thaumaturge to the turn's end, or the next one's on a critical success.
        const devout = (t) => hasTrait(t, "celestial", "fiend", "monitor", "angel", "demon", "devil", "daemon") || t.spec.actions.some((a) => a.tradition === "divine");
        const roll = (t) => ({ base: cfg.intimidation + (devout(t) ? 2 : 0), domains: DOMAINS.skill("intimidation"), dcBase: 10 + t.spec.saves.will });
        out.push({
            id: "divine-disharmony", name: "Divine Disharmony", kind: "custom", cost: 1, traits: ["divine", "esoterica", "manipulate", "thaumaturge"], feature: "divine-disharmony",
            candidates: (fight, owner) => single(foesOf(fight, owner).filter((f) => isUp(f) && withinReach(owner, f, reachOf(owner)) && K.stateOf(owner).jarred?.id !== f.id && !has(f, "off-guard") && !flankers(fight, owner, f).length)),
            score: (fight, owner, cand, state) => {
                const p = checkOddsOf(owner, roll(cand.targets[0]));
                const one = edge(fight, owner, weapon, cand.targets[0], state);
                return ((p[2] + p[3]) * Math.max(0, Math.min(2, state.actionsLeft - 1)) + p[3] * 1.5) * one;
            },
            run: (fight, owner, choice) => {
                const r = rollCheck(fight, owner, roll(choice.targets[0]));
                if (r.degree >= SUCCESS) K.stateOf(owner).jarred = { id: choice.targets[0].id, until: fight.round + (r.degree > SUCCESS ? 1 : 0) };
            },
        });
    }
    if (feats.has("root-to-life")) {
        // root-to-life.json (1st), 1 action, adjacent or linked: a dying creature is stable.
        out.push({
            id: "root-to-life", name: "Root to Life", kind: "custom", cost: 1, traits: ["esoterica", "manipulate", "primal", "thaumaturge"], feature: "root-to-life",
            candidates: (fight, owner) => single(alliesOf(fight, owner, false).filter((a) => !a.dead && has(a, "dying") && (distance(owner, a) <= 5 || linked(fight, owner, cfg).includes(a)))),
            // The nearer it is to death, the more it is worth.
            score: (fight, owner, cand) => (0.4 + 0.4 * (cand.targets[0].conditions.get("dying")?.value ?? 1)) * threatPerAction(fight, owner),
            run: (fight, owner, choice) => { choice.targets[0].conditions.delete("dying"); },
        });
    }
    if (feats.has("sever-magic")) {
        // sever-magic.json (16th), 2 actions: a Strike that hits counteracts a spell on its target: class DC − 10, half the level.
        const how = (t) => ({ modifier: cfg.classDC - 10, rank: Math.ceil(level / 2), on: t });
        const sever = strikeThen(weapon, { id: "sever-magic", cost: 2 }, (fight, owner, t, r) => {
            if (r?.degree >= SUCCESS && isUp(t)) counteractBest(fight, owner, how(t));
        }, (fight, owner, t) => 0.7 * counteractValue(fight, owner, how(t)));
        out.push({ ...sever, strikes: true, candidates: (fight, owner, state) => sever.candidates(fight, owner, state).filter((c) => counteractValue(fight, owner, how(c.targets[0])) > 0) });
    }
    return out;
}

/** What a target being off-guard adds to one Strike. */
function edge(fight, owner, weapon, t, state) {
    const read = (extra) => strikeOutlook(fight, owner, weapon, t, { attacksMade: state.attacksMade, ...extra });
    const [a, b] = [read({}), read({ extraRoll: 2 })];
    return b.p.reduce((s, p, d) => s + (p - a.p[d]) * a.damage[d], 0);
}

/** Divine Disharmony's target: off-guard to this thaumaturge alone, unless it already is to everyone. */
const opened = (K, fight, owner, t) => !!t && K.stateOf(owner).jarred?.id === t.id && fight.round <= K.stateOf(owner).jarred.until && !has(t, "off-guard") && !flankers(fight, owner, t).length;

export const aimed = (K, cfg, fight, owner, t, state) => (opened(K, fight, owner, t) ? edge(fight, owner, cfg.weapon, t, state) : 0);

export function extraPlugin(K, cfg) {
    const { perDay, kinds } = talismansOf(cfg);
    const clear = (owner) => { owner.effects = owner.effects.filter((e) => e.slug !== "divine-disharmony"); };
    return {
        id: "thaumaturge-extras",
        on: {
            encounterStart: ({ owner }) => {
                // Affixed between fights: what is left of the day's.
                K.stateOf(owner).talismans = kinds.slice(0, Math.max(0, perDay - (owner.dayUsed.get("talismans") ?? 0)));
                K.stateOf(owner).jarred = null;
            },
            actionStart: ({ fight, owner, actor, action, choice }) => {
                if (actor !== owner) return;
                if (action.wonder) owner.dayUsed.set("wonder-worker", 1);
                const m = K.stateOf(owner);
                const use = (kind) => { m.talismans = m.talismans.filter((k) => k !== kind); owner.dayUsed.set("talismans", (owner.dayUsed.get("talismans") ?? 0) + 1); };
                const attacks = action.kind === "strike" || action.strikes || action.id === "twin-weakness";
                if (!attacks) return;
                if (opened(K, fight, owner, choice?.targets?.[0])) addEffect(owner, { slug: "divine-disharmony", feature: "divine-disharmony", modifiers: [{ domains: ["attack"], value: 2, type: "circumstance" }] }, owner.id);
                const n = Number(String(cfg.weapon.damage).match(/^(\d+)d/)?.[1] ?? 1);
                const free = (kind, effect) => { if (m.talismans?.includes(kind)) { use(kind); addEffect(owner, { slug: kind, feature: "talisman-esoterica", ...effect }, owner.id); } };
                // potency-crystal.json, free: a +1 striking weapon to the turn's end, while the runes are not there.
                if (n < 2) free("potency-crystal", { modifiers: [{ domains: ["strike-damage"], value: 6, type: "untyped" }], expiry: { of: owner.id, phase: "end", turns: 1 } });
                // tiger-menuki.json, free: forceful for a minute: the second Strike of a turn 1 more a die, later ones 2.
                free("tiger-menuki", { menuki: n, modifiers: [] });
                if (owner.effects.some((e) => e.menuki) && owner.attacksMade >= 1) addEffect(owner, { slug: "menuki-forceful", feature: "talisman-esoterica", modifiers: [{ domains: ["strike-damage"], value: n * Math.min(2, owner.attacksMade), type: "circumstance" }], expiry: { of: owner.id, phase: "end", turns: 1 } }, owner.id);
            },
            actionEnd: ({ owner, actor }) => {
                if (actor !== owner) return;
                clear(owner);
                owner.effects = owner.effects.filter((e) => e.slug !== "menuki-forceful");
            },
            strike: ({ owner, actor, target, degree }) => {
                // predators-claw.json, free: a critical hit has the sword's critical specialization: off-guard to the next turn.
                const m = K.stateOf(owner);
                if (actor !== owner || degree <= SUCCESS || !isUp(target) || !m.talismans?.includes("predators-claw") || (cfg.has("weapon") && cfg.level >= 5)) return;
                m.talismans = m.talismans.filter((k) => k !== "predators-claw");
                owner.dayUsed.set("talismans", (owner.dayUsed.get("talismans") ?? 0) + 1);
                addCondition(target, { slug: "off-guard", source: owner.id, expiry: { of: owner.id, phase: "start", turns: 1 }, feature: "talisman-esoterica" });
            },
        },
    };
}
