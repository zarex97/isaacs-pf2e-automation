/**
 * Probes (#346): one Atom put on a plain character (the Replacement, or the plain caster), so that what it adds is its price and
 * nothing else's. A probe keeps to a fixed schedule whatever the policy thinks of it: a bad deal must be able to score under zero.
 *
 *   ATOMS                                                    what can be put on, by name
 *   withAtom(spec, form) → spec                              the character with it
 *   parseForm("frightened 1;targets=2;via=save") → form      a form by name, and `nameOf` back: what a run calls it
 *
 * A form is `{ atom, size, targets, duration, via, every, cost }`. Its reference, what a bare name means: used once a fight, on the first
 * turn it can be, on one target, for one round, automatically and for nothing.
 *
 *   size      how many times over: `2` for +2 in place of +1, 2d6 in place of 1d6
 *   targets   a number, "burst" (10 feet) or "emanation" (30 feet)
 *   duration  rounds, or "fight"
 *   via       "auto"; "strike", on the first Strike that hits; "save", on a failure; "check", on a success
 *   every     "once", "other" round or "round"
 *   cost      actions, or "reaction"
 *
 * A round runs from the start of its user's turn to the next. Nothing is renewed while it lasts, and nothing is spent with nobody in
 * range to spend it on. An Atom that is always on (`on: "always"`) takes only a size.
 */
import { areaTargets, applyEffects, checkAction, heal, saveAction } from "../engine/actions.mjs";
import { distance, foesOf, isUp } from "../engine/state.mjs";
import { FAILURE, SUCCESS } from "../rules/degree.mjs";
import { effectsWorth, pressureOn, priorityOf, threatPerAction } from "../policy/greedy.mjs";

export const FEATURE = "probe";
const RANGE = 60;
const FIGHT = 99;

const condition = (slug, save, value = 1) => ({ on: "foe", save, effect: (size) => ({ type: "condition", slug, value: value * size }) });
const boon = (domain, suits) => ({ on: "ally", suits, effect: (size) => ({ type: "effect", effect: { slug: FEATURE, modifiers: [{ slug: FEATURE, domains: [domain], value: size, type: "status" }] } }) });
/** +n to what the character rolls or is rolled against, on its sheet. */
const standing = (domain) => ({ on: "always", put: (spec, size) => ({ ...spec, standing: [...(spec.standing ?? []), { slug: FEATURE, feature: FEATURE, modifiers: [{ slug: FEATURE, domains: [domain], value: size, type: "untyped" }] }] }) });
const onActions = (spec, change) => ({ ...spec, actions: spec.actions.map((a) => (a.kind === "strike" || a.kind === "save" ? change(a) : a)) });
const plus = (formula, n) => `${formula}+${n}`;
/** More flat damage on everything it deals. */
const harder = (size) => (a) => ({ ...a, damage: Array.isArray(a.damage) ? a.damage.map((d, i) => (i ? d : { ...d, formula: plus(d.formula, size) })) : plus(a.damage, size) });

export const ATOMS = {
    // Damage
    "+1 damage": { on: "always", put: (spec, size) => onActions(spec, harder(size)) },
    "1d6 on every Strike": { on: "always", who: "warrior", put: (spec, size) => onActions(spec, (a) => (a.kind === "strike" ? { ...a, extra: [...(a.extra ?? []), { formula: `${size}d6`, type: "force" }] } : a)) },
    "2d6 damage": { on: "foe", save: "reflex", damage: (size) => `${2 * size}d6` },
    "1d6 persistent": { on: "foe", save: "reflex", effect: (size) => ({ type: "persistent", formula: `${size}d6`, damageType: "fire" }) },
    // Its own rolls
    "+1 attack": { ...standing("attack"), who: "warrior" },
    "+1 AC": standing("ac"),
    "+1 saves": standing("saving-throw"),
    "+1 DC": { on: "always", who: "caster", put: (spec, size) => ({ ...spec, classDC: spec.classDC + size, spellDC: spec.spellDC + size }) },
    // An ally's
    "ally +1 attack": boon("attack", threatPerAction),
    "ally +1 damage": boon("damage", threatPerAction),
    "ally +1 AC": boon("ac", pressureOn),
    "ally +1 saves": boon("saving-throw", pressureOn),
    // Conditions
    "frightened 1": condition("frightened", "will"),
    "frightened 2": condition("frightened", "will", 2),
    "off-guard": condition("off-guard", "reflex"),
    "sickened 1": condition("sickened", "fortitude"),
    "clumsy 1": condition("clumsy", "reflex"),
    "enfeebled 1": condition("enfeebled", "fortitude"),
    "stupefied 1": condition("stupefied", "will"),
    "slowed 1": condition("slowed", "fortitude"),
    "stunned 1": condition("stunned", "fortitude"),
    prone: condition("prone", "reflex"),
    grabbed: condition("grabbed", "reflex"),
    dazzled: condition("dazzled", "fortitude"),
    // Protection
    "resist half level": { on: "always", put: (spec, size) => { const n = size * Math.max(1, Math.floor(spec.level / 2)); const own = spec.iwr?.resistances ?? {}; return { ...spec, iwr: { ...(spec.iwr ?? {}), resistances: { ...own, physical: Math.max(n, own.physical ?? 0) } } }; } },
    "temporary HP": { on: "self", give: (fight, actor, t, size) => { t.temp = Math.max(t.temp, size * actor.level); } },
    healing: { on: "hurt", give: (fight, actor, t, size) => heal(fight, actor, t, 2 * size * actor.level, FEATURE) },
    // Movement
    "+10 Speed": { on: "always", put: (spec, size) => ({ ...spec, speed: spec.speed + 10 * size }) },
    "push 10 feet": { on: "foe", save: "fortitude", effect: (size) => ({ type: "push", feet: 10 * size }) },
    "+5 reach": { on: "always", who: "warrior", put: (spec, size) => onActions(spec, (a) => (a.kind === "strike" && !a.range ? { ...a, reach: (a.reach ?? 5) + 5 * size } : a)) },
    // Dice and actions
    "reroll an attack": { on: "reroll", who: "warrior" },
    "an extra action": { on: "self", give: (fight, actor, t, size) => { t.actionsLeft += size; } },
    // Nothing at all: what its cost takes from whoever pays it.
    nothing: { on: "self", give: () => {} },
};

const REFERENCE = { size: 1, targets: 1, duration: 1, via: "auto", every: "once", cost: 0 };
const KEYS = Object.keys(REFERENCE);

/** A form as text, and text as a form: what is not its reference is said. */
export const nameOf = (form) => [form.atom, ...KEYS.filter((k) => form[k] != null && form[k] !== REFERENCE[k]).map((k) => `${k}=${form[k]}`)].join(";");
export function parseForm(name) {
    const [atom, ...rest] = String(name).split(";");
    if (!ATOMS[atom]) throw new Error(`No Atom "${atom}" to put on a character; there are ${Object.keys(ATOMS).join(", ")}`);
    const form = { atom, ...REFERENCE };
    for (const part of rest) {
        const [k, v] = part.split("=");
        if (!KEYS.includes(k) || v == null) throw new Error(`"${part}" in "${name}": a form takes ${KEYS.join(", ")}`);
        form[k] = Number.isFinite(Number(v)) ? Number(v) : v;
    }
    const allowed = { targets: ["burst", "emanation"], duration: ["fight"], via: ["auto", "strike", "save", "check"], every: ["once", "other", "round"], cost: ["reaction"] };
    for (const [k, words] of Object.entries(allowed)) if (typeof form[k] === "string" ? !words.includes(form[k]) : k === "via" || k === "every") throw new Error(`"${k}=${form[k]}" in "${name}": one of ${words.join(", ")}`);
    if ((form.via === "save" || form.via === "check") && !ATOMS[atom].save) throw new Error(`"${name}": only what is put on a foe is rolled against`);
    return form;
}

const turnsOf = (form) => (form.duration === "fight" ? FIGHT : form.duration);
const within = (actor, size) => (t) => distance(actor, t) <= size;

/** Whom a use is spent on now, the best first: nobody is a use kept. */
function targetsFor(fight, actor, def, form) {
    const best = (list, worth) => list.map((t) => ({ t, w: worth(t) })).sort((a, b) => b.w - a.w).map((x) => x.t);
    if (def.on === "self") return [actor];
    if (def.on === "foe") {
        const foes = foesOf(fight, actor).filter(isUp);
        if (form.targets === "emanation") return areaTargets(fight, actor, { area: { type: "emanation", size: 30 } }, null);
        const effect = def.effect ? [def.effect(form.size)] : [];
        const ranked = best(foes.filter(within(actor, RANGE)), (t) => effectsWorth(fight, actor, t, effect) + 1e-3 * priorityOf(fight, t));
        if (form.targets !== "burst") return ranked.slice(0, form.targets);
        const bursts = ranked.map((t) => areaTargets(fight, actor, { area: { type: "burst", size: 10 } }, t));
        return bursts.sort((a, b) => b.length - a.length)[0] ?? [];
    }
    const friends = fight.combatants.filter((c) => c.side === actor.side && c !== actor && !c.dead);
    // Healing waits for somebody who can use half of it, and may be its user's own.
    if (def.on === "hurt") {
        const room = [...friends, actor].filter((t) => t.maxHp - t.hp >= form.size * actor.level);
        const near = best(room.filter(within(actor, form.targets === "emanation" ? 30 : RANGE)), (t) => 1 - Math.max(0, t.hp) / t.maxHp);
        return typeof form.targets === "number" ? near.slice(0, form.targets) : near;
    }
    const up = friends.filter(isUp);
    if (form.targets === "emanation") return [...up.filter(within(actor, 30)), actor];
    const ranked = best(up.filter(within(actor, RANGE)), (t) => def.suits(fight, t));
    return form.targets === "burst" ? ranked.filter((t) => distance(ranked[0], t) <= 10) : ranked.slice(0, form.targets);
}

/** The character with one Atom on it; with none, the character. */
export function withAtom(spec, given) {
    if (!given) return spec;
    const form = { ...REFERENCE, ...given };
    const def = ATOMS[form.atom];
    const label = { probe: nameOf(form) };
    if (def.on === "always") return { ...def.put(spec, form.size), ...label };
    const turns = turnsOf(form);
    const gap = { once: Infinity, other: 2, round: 1 }[form.every];
    const stateOf = (c) => (c.memory.probe ??= { turn: 0, next: 1, held: [] });
    /** A use is spent: the next is after its gap, and after what it put on has run out. */
    const spent = (s) => { s.next = s.turn + Math.max(gap, def.on === "foe" || def.on === "ally" ? turns : 1); };
    const effects = (left = turns) => (def.effect ? [def.effect(form.size)].map((e) => {
        const duration = { turns: left, phase: "start", of: "actor" };
        return e.type === "condition" ? { ...e, duration } : e.type === "effect" ? { ...e, effect: { ...e.effect, duration } } : e;
    }) : []);
    const hurts = def.damage ? { damage: [{ formula: def.damage(form.size), type: "force" }] } : {};
    const action = { id: FEATURE, feature: FEATURE, traits: [], range: RANGE, ...hurts };
    // Damage with nothing to roll is a save everyone fails: the Ledger and the resistances read it as any other.
    const outright = def.damage ? [{ type: "damage", formula: def.damage(form.size), damageType: "force" }] : [];

    const land = (fight, owner, t) => {
        if (def.give) def.give(fight, owner, t, form.size);
        else applyEffects(fight, owner, t, [...outright, ...effects()], FEATURE, action);
        // Frightened falls and stunned is used up before a longer duration is over: they are put back while it lasts.
        if (def.on === "foe" && def.effect?.(1).type === "condition" && turns > 1) stateOf(owner).held.push({ t, until: stateOf(owner).turn + turns });
    };
    const use = (fight, owner) => {
        const s = stateOf(owner);
        if (s.turn < s.next) return;
        if (form.cost === "reaction" ? owner.reactionUsed : owner.actionsLeft < form.cost) return;
        const targets = targetsFor(fight, owner, def, form);
        if (!targets.length) return;
        if (form.cost === "reaction") owner.reactionUsed = true;
        else owner.actionsLeft -= form.cost;
        spent(s);
        if (form.via === "auto") for (const t of targets) land(fight, owner, t);
        else if (form.via === "save") {
            const results = saveAction(fight, owner, { action: { ...action, kind: "save", dc: owner.spec.spellDC ? "spell" : "class", save: def.save, basic: true }, targets });
            results.forEach((r, i) => { if (r.degree <= FAILURE && targets[i] && !targets[i].dead && def.effect) land(fight, owner, targets[i]); });
        } else for (const t of targets) if ((checkAction(fight, owner, { action: { ...action, kind: "check", skill: FEATURE, against: def.save }, targets: [t] })?.degree ?? 0) >= SUCCESS) land(fight, owner, t);
    };
    const on = {
        encounterStart: ({ owner }) => { owner.memory.probe = null; },
        turnStart: ({ fight, owner, actor }) => {
            if (actor !== owner) return;
            const s = stateOf(owner);
            s.turn += 1;
            s.held = s.held.filter((h) => h.until > s.turn);
            if (def.on !== "reroll" && form.via !== "strike") use(fight, owner);
        },
        turnEnd: ({ fight, owner, actor }) => {
            const s = stateOf(owner);
            for (const h of s.held) if (h.t === actor && isUp(actor)) applyEffects(fight, owner, actor, effects(h.until - s.turn), FEATURE, action);
        },
        ...(form.via === "strike" ? {
            strike: ({ fight, owner, actor, target, degree }) => {
                const s = stateOf(owner);
                if (actor !== owner || degree < SUCCESS || s.turn < s.next || !isUp(target)) return;
                spent(s);
                land(fight, owner, target);
            },
        } : {}),
        ...(def.on === "reroll" ? {
            rollRolled: ({ fight, owner, roller, rolled, kind, degreeAt }) => {
                const s = stateOf(owner);
                if (kind !== "strike" || roller !== owner || s.turn < s.next || degreeAt(rolled.die) > FAILURE) return;
                spent(s);
                rolled.by = FEATURE;
                rolled.die = fight.rng.die(20);
            },
        } : {}),
    };
    // A trained skill, as its class DC is: for what lands on a check.
    return { ...spec, ...label, skills: { ...(spec.skills ?? {}), [FEATURE]: (spec.spellDC ?? spec.classDC) - 10 }, plugins: [...(spec.plugins ?? []), { id: FEATURE, on }] };
}

/** Every Atom on its reference form, on each plain character it suits. */
export const PROBES = {
    warrior: Object.keys(ATOMS).filter((a) => a !== "nothing" && ATOMS[a].who !== "caster"),
    caster: Object.keys(ATOMS).filter((a) => a !== "nothing" && ATOMS[a].who !== "warrior" && (ATOMS[a].on === "always" || ATOMS[a].on === "self")),
};
