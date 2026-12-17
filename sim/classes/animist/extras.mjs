/**
 * The Animist's feats beside the first ones written: each read from `packs/pf2e/feats/class/animist/**`.
 *
 *   SKILLS                       the lores that the wandering feats ask for, by apparition
 *   dispersed(cfg, owner)        the apparitions Apparition's Quickening has sent away today
 *   variants(cfg, spells, apparitions)   Apparition's Quickening and Apparition's Reflection
 *   extraActions(K, cfg, c)      Roaring Heart, Forest's Heart, the maneuvers of an apparition in control
 *   battleForms(cfg, c, circle)  Darkened Forest Form and Monstrous Inclinations: the Druid's battle forms, worn by an animist
 *   extraGate(K, cfg, forms)     what a dispersed apparition, or one in control, leaves the animist able to do
 *   extraPlugin(K, cfg)          Relinquish Control, Spirit Walk, what the dispersing feats cost
 *
 * `K`: { stateOf, spiritual }.
 */
import { addCondition, addEffect, has } from "../../rules/conditions.mjs";
import { SUCCESS } from "../../rules/degree.mjs";
import { checkAction, offerReactiveStrikes, stride } from "../../engine/actions.mjs";
import { endSustained } from "../../engine/sustain.mjs";
import { alliesOf, distance, foesOf, isUp } from "../../engine/state.mjs";
import { pressureOn, scoreOf, threatPerAction } from "../../policy/greedy.mjs";
import { weaponStrike } from "../../chassis.mjs";
import { untamed } from "../druid.mjs";
import { maneuversOf } from "../weapon-traits.mjs";
import { ONE_MINUTE } from "../wizard.mjs";

/** Each apparition's skills (class-features/<slug>.json). */
export const SKILLS = {
    "steward-of-stone-and-fire": ["mountain", "volcano"], "lurker-in-devouring-dark": ["ocean", "sailing"], "custodian-of-groves-and-gardens": ["farming", "herbalism"],
    "echo-of-lost-moments": ["fortune-telling", "genealogy"], "witness-to-ancient-battles": ["battlegrounds", "heraldry"], "stalker-in-darkened-boughs": ["forest", "hunting"],
    "speaker-in-sibilance": ["fortune-telling", "mountain"], "crafter-in-the-vault": ["architecture", "engineering"], "impostor-in-hidden-places": ["fortune-telling", "underworld"],
    "monarch-of-the-fey-courts": ["art", "fey"], "reveler-in-lost-glee": ["circus", "fortune-telling"], "shepherd-of-errant-winds": ["sailing", "scouting"], "vanguard-of-roaring-waters": ["mountain", "river"],
};
const lore = (cfg, ...names) => cfg.attuned.some((a) => SKILLS[a].some((s) => names.includes(s)));
const held = (c) => ["grabbed", "immobilized", "restrained"].some((s) => has(c, s));
const inHeart = (owner) => owner.effects.some((e) => e.slug === "forests-heart");

/** apparitions-quickening.json: gone until the next daily preparations: the last attuned first. */
export const dispersed = (cfg, owner) => { const n = owner.dayUsed?.get("dispersed") ?? 0; return n ? cfg.attuned.slice(-n) : []; };

export function variants(cfg, spells, apparitions) {
    const out = [];
    if (cfg.feats.has("apparitions-quickening")) {
        // apparitions-quickening.json (10th), free, once a round: a cantrip, or a spell two ranks under the highest, for an action less; an apparition goes.
        for (const a of spells) if (a.kind !== "custom" && (a.cost ?? 2) >= 2 && (a.cantrip || a.rank <= cfg.top - 2)) out.push({ ...a, cost: (a.cost ?? 2) - 1, disperses: true, name: `${a.name ?? a.id} [Apparition's Quickening]` });
    }
    if (cfg.feats.has("apparitions-reflection")) {
        // apparitions-reflection.json (8th), once an hour: an apparition slot already spent, two ranks under the highest, cast again at once; then confused to the end of the next turn.
        for (const a of apparitions) if (a.kind !== "custom" && a.rank <= cfg.top - 2 && a.resource?.slot) out.push({ ...a, regains: a.resource.slot, resource: undefined, frequency: undefined, name: `${a.name ?? a.id} [Apparition's Reflection]` });
    }
    return out;
}

export function extraActions(K, cfg, c) {
    const { feats, level } = cfg;
    const out = [];
    if (feats.has("roaring-heart") && lore(cfg, "mountain")) {
        // roaring-heart.json (6th), 2 actions: two Strides and a Shove at up to two foes passed; everyone within 30 feet gains temporary Hit Points: half the level for one, the level for both.
        const shove = { id: "roaring-shove", name: "Shove", feature: "roaring-heart", kind: "check", skill: "athletics", against: "fortitude", cost: 0, reach: 5, traits: [], effects: { criticalSuccess: [{ type: "push", feet: 10 }], success: [{ type: "push", feet: 5 }] } };
        const friends = (fight, owner) => alliesOf(fight, owner).filter((a) => isUp(a) && distance(owner, a) <= 30);
        const run = (fight, owner) => foesOf(fight, owner).filter((f) => isUp(f) && distance(owner, f) <= 2 * (owner.spec.speed ?? 25)).sort((a, b) => a.spec.saves.fortitude - b.spec.saves.fortitude).slice(0, 2);
        out.push({
            id: "roaring-heart", name: "Roaring Heart", kind: "custom", cost: 2, traits: ["animist", "apparition", "divine", "move"], apparition: true, feature: "roaring-heart",
            candidates: (fight, owner) => { const t = held(owner) ? [] : run(fight, owner); return t.length ? [{ targets: t }] : []; },
            score: (fight, owner, cand) => {
                const p = cand.targets.map((t) => Math.max(0.05, Math.min(0.95, (21 + (owner.spec.skills.athletics ?? 0) - 10 - t.spec.saves.fortitude) / 20)));
                const worth = (amount) => friends(fight, owner).reduce((s, a) => s + Math.min(amount, Math.max(0, 0.5 * pressureOn(fight, a)) - a.temp > 0 ? amount : 0), 0);
                const both = p.length > 1 ? p[0] * p[1] : 0;
                return 0.6 * (both * worth(level) + (p.reduce((s, x) => s + x, 0) - 2 * both) * worth(Math.floor(level / 2)));
            },
            run: (fight, owner, choice) => {
                let n = 0;
                for (const t of choice.targets) {
                    offerReactiveStrikes(fight, owner, "move");
                    if (!isUp(owner)) return;
                    stride(fight, owner, t, 5);
                    if (isUp(t) && distance(owner, t) <= 5 && checkAction(fight, owner, { action: shove, targets: [t] })?.degree >= SUCCESS) n++;
                }
                const temp = n > 1 ? level : n ? Math.floor(level / 2) : 0;
                if (temp) for (const a of friends(fight, owner)) addEffect(a, { slug: "roaring-heart", feature: "roaring-heart", modifiers: [], expiry: { of: owner.id, phase: "start", turns: 1 } }, owner.id), a.temp = Math.max(a.temp, temp);
            },
        });
    }
    if (feats.has("forests-heart") && lore(cfg, "forest", "herbalism")) {
        // forests-heart.json (16th), a stance: roots and vines, 4d8 bludgeoning, finesse, grapple, 30 feet of reach.
        const base = weaponStrike(c, { id: "forests-heart", name: "Roots and vines", die: "d8", type: "bludgeoning", traits: ["finesse", "grapple", "unarmed"], attribute: c.attr.dex > c.attr.str ? "dex" : "str" });
        const vine = { ...base, damage: base.damage.replace(/^\d+d8/, "4d8"), reach: 30, lunging: true, heart: true, feature: "forests-heart" };
        const grapple = { ...maneuversOf({ traits: ["grapple"], reach: 30 })[0], id: "forests-grapple", feature: "forests-heart", heart: true };
        out.push(vine, grapple, {
            id: "forests-heart-stance", name: "Forest's Heart", kind: "custom", cost: 1, traits: ["animist", "apparition", "divine", "stance"], apparition: true, feature: "forests-heart",
            candidates: (fight, owner) => (inHeart(owner) || !foesOf(fight, owner).some((f) => isUp(f) && distance(owner, f) <= 35) ? [] : [{ targets: [] }]),
            // A Strike a turn beside the spells, for the two or three rounds left.
            score: (fight, owner) => { const t = foesOf(fight, owner).filter(isUp).sort((a, b) => distance(owner, a) - distance(owner, b))[0]; return t ? 1.8 * scoreOf(fight, owner, { action: vine, targets: [t] }, { actionsLeft: 1, attacksMade: 0 }) : 0; },
            // One stance at a time: Channeler's Stance ends.
            run: (fight, owner) => { owner.effects = owner.effects.filter((e) => e.slug !== "channelers-stance"); addEffect(owner, { slug: "forests-heart", feature: "forests-heart", modifiers: [] }, owner.id); },
        });
    }
    if (feats.has("instinctive-maneuvers") && feats.has("relinquish-control")) {
        // instinctive-maneuvers.json (8th): while the apparition is in control, Grapple, Shove and Trip at +2 status.
        for (const m of maneuversOf({ traits: ["grapple", "shove", "trip"], reach: 5 }, 2)) out.push({ ...m, id: `instinctive-${m.id}`, feature: "instinctive-maneuvers", instinctive: true });
    }
    return out;
}

/** The battle forms: each `{ actions, gate, plugins }` of the Druid's, cast the animist's way. */
export function battleForms(cfg, c, circle) {
    const out = [];
    const { level, cantripRank: rank, top } = cfg;
    const app = "stalker-in-darkened-boughs";
    if (cfg.attuned.includes(app) && rank >= 2) {
        // darkened-forest-form.json, a vessel spell: 1 action and a Focus Point, then Sustained: animal form, and elemental form from 5th rank.
        const u = untamed(level, c, new Set(["elemental-shape"]));
        const cast = u.actions.find((a) => a.becomes);
        const make = (extra, allowed) => ({
            ...cast, id: `darkened-forest-form${extra ? "-circle" : ""}`, name: "Darkened Forest Form", feature: "darkened-forest-form", cost: 1 + extra, app, vessel: true, apparition: true, spell: true, traits: ["animist", "focus", "polymorph"],
            candidates: (fight, owner) => (allowed(owner) && !owner.sustaining.some((e) => e.action.feature === "darkened-forest-form") ? cast.candidates(fight, owner) : []),
            // Each Sustain costs the form an action.
            score: (fight, owner, cand, state) => 0.6 * cast.score(fight, owner, cand, state),
            sustain: { max: ONE_MINUTE, value: (fight, owner) => 1.5 * threatPerAction(fight, owner) },
        });
        out.push({ ...u, actions: [make(0, (o) => o.memory.animist?.primaries.includes(app)), ...(circle ? [{ ...make(1, (o) => !o.memory.animist?.primaries.includes(app)), turnsTo: app }] : []), ...u.actions.filter((a) => !a.becomes)] });
    }
    if (top >= 8 && (cfg.attuned.includes(app) || (cfg.feats.has("monstrous-inclinations") && lore(cfg, "forest", "ocean")))) {
        // monstrous-inclinations.json (16th), and the stalker's own 8th-rank spell: monstrosity form from an apparition slot.
        const u = untamed(level, c, new Set(["monstrosity-shape"]));
        if (u.form?.name === "cave worm") {
            const cast = u.actions.find((a) => a.becomes);
            out.push({ ...u, actions: [...[8, 9].filter((r) => r <= top).map((r) => ({ ...cast, id: `app-monstrosity-form-${r}`, name: "Monstrosity Form", feature: "monstrosity-form", spell: true, apparition: true, app: cfg.attuned.includes(app) ? app : undefined, rank: r, resource: { slot: `p${r}` }, traits: ["concentrate", "manipulate", "polymorph"] })), ...u.actions.filter((a) => !a.becomes)] });
        }
    }
    return out;
}

/** What may be done, or the score of it; undefined to leave the caster's policy to it. */
export function extraGate(K, cfg, forms) {
    const formed = (actor) => actor.effects.find((e) => e.slug === "untamed-form")?.form ?? null;
    return (cand, ctx) => {
        const { fight, actor, base } = ctx;
        const a = cand.action;
        const m = K.stateOf(actor);
        if (a.app && dispersed(cfg, actor).includes(a.app)) return 0;
        if (a.heart && !inHeart(actor)) return 0;
        if (a.instinctive && m.relinquished !== fight.round) return 0;
        // relinquish-control.json: only Step, Strike, an apparition's or a vessel's spell and its Sustain, and what has the apparition trait.
        if (m.relinquished === fight.round && !(a.kind === "strike" || a.kind === "step" || a.kind === "sustain" || a.kind === "stride" || a.kind === "stand" || a.apparition || a.instinctive)) return 0;
        if (forms.length) {
            const own = a.formOnly ? forms.find((u) => u.form?.name === a.formOnly) : forms.find((u) => u.form?.name === formed(actor)) ?? forms[0];
            const g = own?.gate?.(cand, ctx);
            if (g !== undefined) return g;
            if (a.formOnly || a.becomes) return base;
        }
        if (a.disperses) {
            if (m.quickened === fight.round || fight.fightsLeft > 1 || cfg.attuned.length - dispersed(cfg, actor).length < 2 || a.app === cfg.attuned[cfg.attuned.length - 1 - dispersed(cfg, actor).length]) return 0;
            return base + 0.5 * threatPerAction(fight, actor);
        }
        // Confused to the end of the next turn: that turn is the price, less where there will be none.
        if (a.regains) return m.reflected || actor.slots[a.regains] >= cfg.slots[a.regains] ? 0 : Math.max(0, base - (foesOf(fight, actor).filter(isUp).length > 1 || base < (cand.targets?.[0]?.hp ?? 99) ? 2.5 : 0.5) * threatPerAction(fight, actor));
        return undefined;
    };
}

export function extraPlugin(K, cfg) {
    const { feats, level } = cfg;
    const controls = (a) => /"(confused|controlled|fleeing|fascinated)"/.test(JSON.stringify(a.effects ?? {}));
    return {
        id: "animist-extras",
        on: {
            encounterStart: ({ owner }) => { Object.assign(K.stateOf(owner), { relinquished: -1, quickened: -1, reflected: false }); },
            turnStart: ({ fight, owner, actor }) => {
                // relinquish-control.json (1st), free as the turn begins: for its maneuvers, or with someone about who would take the animist's actions from it.
                if (actor !== owner || !feats.has("relinquish-control")) return;
                const reach = cfg.melee && feats.has("instinctive-maneuvers") && foesOf(fight, owner).some((f) => isUp(f) && distance(owner, f) <= 5);
                if (reach || foesOf(fight, owner).some((f) => isUp(f) && f.spec.actions.some(controls))) K.stateOf(owner).relinquished = fight.round;
            },
            actionStart: ({ fight, owner, actor, action }) => {
                const m = K.stateOf(owner);
                if (actor === owner) {
                    if (action.disperses) {
                        m.quickened = fight.round;
                        const gone = cfg.attuned[cfg.attuned.length - 1 - dispersed(cfg, owner).length];
                        owner.dayUsed.set("dispersed", (owner.dayUsed.get("dispersed") ?? 0) + 1);
                        for (const e of [...owner.sustaining]) if (e.action.vessel && e.action.app === gone) endSustained(fight, owner, e, "dispersed");
                        m.primaries = m.primaries.filter((p) => p !== gone);
                    }
                    if (action.regains) m.reflected = true;
                    if (action.turnsTo) {
                        // Circle of Spirits: another apparition comes forward, and the old one's vessel spell ends.
                        m.primaries = [action.turnsTo];
                        for (const e of [...owner.sustaining]) if (e.action.vessel) endSustained(fight, owner, e, "switched");
                    }
                    return;
                }
                if (actor.side !== owner.side && m.relinquished >= fight.round - 1 && controls(action)) addEffect(owner, { slug: "relinquish-control", feature: "relinquish-control", modifiers: [{ domains: ["saving-throw"], value: 4, type: "status" }] }, owner.id);
            },
            actionEnd: ({ owner, actor, action }) => {
                owner.effects = owner.effects.filter((e) => e.slug !== "relinquish-control");
                if (actor === owner && action.regains && isUp(owner)) addCondition(owner, { slug: "confused", value: 1, source: owner.id, expiry: { of: owner.id, phase: "end", turns: 2 }, feature: "apparitions-reflection" });
            },
            beforeDamage: ({ fight, owner, actor, target, hit }) => {
                // spirit-walk.json (8th): in the first turn of the encounter, the party within 30 feet resists spirits and haunts by half the level.
                if (!feats.has("spirit-walk") || fight.round > 1 || !actor || actor.side === owner.side || target.side !== owner.side || !isUp(owner) || distance(owner, target) > 30 || !K.spiritual(actor)) return;
                const less = Math.min(hit.amount, Math.floor(level / 2));
                hit.amount -= less;
                fight.telemetry.add(owner.seat, "mitigated", less, "spirit-walk");
            },
        },
    };
}
