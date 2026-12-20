/**
 * Conditions and timed effects on a combatant, and the modifiers they produce.
 *
 * A condition is pf2e's (frightened 2, prone); an effect is anything else with modifiers and a duration (a bard's
 * anthem, a raised shield). Both remember their source — the combatant who caused them — because a frightened
 * enemy's lost accuracy is credited to whoever frightened it.
 *
 * Expiry is `{ of, phase, turns }`: gone after `turns` of combatant `of`'s turn-`phase`s ("until the start of your
 * next turn" is `{ of: self, phase: "start", turns: 1 }`). No expiry lasts the encounter.
 */

/** What each condition does to rolls. Action loss (slowed, stunned) and dying are the engine's. */
const TABLE = {
    frightened: (v) => [{ slug: "frightened", value: -v, type: "status", domains: ["all"] }],
    sickened: (v) => [{ slug: "sickened", value: -v, type: "status", domains: ["all"] }],
    clumsy: (v) => [{ slug: "clumsy", value: -v, type: "status", domains: ["ac", "reflex", "ranged-attack"] }],
    enfeebled: (v) => [{ slug: "enfeebled", value: -v, type: "status", domains: ["melee-attack", "melee-damage", "skill:athletics"] }],
    "off-guard": () => [{ slug: "off-guard", value: -2, type: "circumstance", domains: ["ac"] }],
    prone: () => [
        { slug: "off-guard", value: -2, type: "circumstance", domains: ["ac"] },
        { slug: "prone", value: -2, type: "circumstance", domains: ["attack"] },
    ],
    grabbed: () => [{ slug: "off-guard", value: -2, type: "circumstance", domains: ["ac"] }],
    unconscious: () => [
        { slug: "unconscious", value: -4, type: "status", domains: ["ac", "perception", "reflex"] },
        { slug: "off-guard", value: -2, type: "circumstance", domains: ["ac"] },
    ],
    blinded: () => [
        { slug: "off-guard", value: -2, type: "circumstance", domains: ["ac"] },
        { slug: "blinded", value: -4, type: "status", domains: ["perception"] },
    ],
    // #155: the rest of pf2e's conditions that touch a roll.
    stupefied: (v) => [{ slug: "stupefied", value: -v, type: "status", domains: ["spell-attack", "spell-dc", "will", "perception"] }],
    drained: (v) => [{ slug: "drained", value: -v, type: "status", domains: ["fortitude"] }],
    fatigued: () => [{ slug: "fatigued", value: -1, type: "status", domains: ["ac", "fortitude", "reflex", "will"] }],
    fascinated: () => [{ slug: "fascinated", value: -2, type: "status", domains: ["perception", "skill"] }],
    deafened: () => [{ slug: "deafened", value: -2, type: "status", domains: ["perception"] }],
    restrained: () => [{ slug: "off-guard", value: -2, type: "circumstance", domains: ["ac"] }],
    paralyzed: () => [{ slug: "off-guard", value: -2, type: "circumstance", domains: ["ac"] }],
    confused: () => [{ slug: "off-guard", value: -2, type: "circumstance", domains: ["ac"] }],
    petrified: () => [],
};

/**
 * Conditions that take a creature's whole turn: paralyzed and petrified act not at all, fleeing spends its actions
 * running, confused spends them at random (engine/fight.mjs).
 */
export const NO_TURN = new Set(["paralyzed", "petrified", "fleeing", "confused"]);

/** Conditions that rule out kinds of action: the policy leaves them out (policy/greedy.mjs). */
export const FORBIDS = {
    fascinated: (traits) => traits.has("concentrate"),
    restrained: (traits) => traits.has("attack") || traits.has("move") || traits.has("manipulate"),
};

/** Conditions that stop a creature from moving. */
export const IMMOBILIZING = new Set(["grabbed", "immobilized", "restrained", "paralyzed", "petrified"]);

/** Whether `c` is held where it stands. */
export function cannotMove(c) {
    for (const slug of IMMOBILIZING) if (c.conditions.has(slug)) return true;
    return false;
}

/** Conditions with a value; the rest are simply present. */
const VALUED = new Set(["frightened", "sickened", "clumsy", "enfeebled", "slowed", "stunned", "dying", "wounded", "doomed", "drained", "stupefied", "quickened"]);

/** pf2e: the same condition at a higher value replaces it; a lower one changes nothing. */
export function addCondition(c, { slug, value = 1, source = null, expiry = null, feature = null, atom = null }) {
    const held = c.conditions.get(slug);
    const v = VALUED.has(slug) ? value : 1;
    if (held && held.value >= v) return false;
    c.conditions.set(slug, { slug, value: v, source, expiry, feature, ...(atom ? { atom } : {}), ...(expiry ? { lasts: expiry.turns } : {}) });
    return true;
}

export function removeCondition(c, slug) {
    return c.conditions.delete(slug);
}

export function valueOf(c, slug) {
    return c.conditions.get(slug)?.value ?? 0;
}

export function has(c, slug) {
    return c.conditions.has(slug);
}

/** An effect with its own modifiers: `{ slug, modifiers: [{ domains, value, type }], expiry, concealed? }`. */
export function addEffect(c, effect, source) {
    c.effects = c.effects.filter((e) => !(e.slug === effect.slug && e.source === source));
    // `lasts` is the duration it came with: its expiry counts down.
    c.effects.push({ ...effect, source, ...(effect.expiry ? { lasts: effect.expiry.turns } : {}) });
}

/** Every situational modifier on `c`, with its source. */
export function modifiersOn(c) {
    const out = [];
    for (const cond of c.conditions.values()) {
        const make = TABLE[cond.slug];
        if (make) for (const m of make(cond.value)) out.push({ ...m, source: cond.source, feature: cond.feature ?? null, of: { conditionOf: cond } });
    }
    for (const e of c.effects) {
        // A modifier that holds only while its owner carries another effect (a stance's, a rage's): ADR 0012's compiler.
        if (e.requiresEffect && !c.effects.some((x) => x.slug === e.requiresEffect)) continue;
        for (const m of e.modifiers ?? []) out.push({ slug: e.slug, type: "untyped", ...m, source: e.source, feature: e.feature ?? e.slug, of: e });
    }
    return out;
}

/** Whether attacks against `c` face a flat check: 11 hidden, 5 concealed, else none. */
export function concealmentDC(c, observer = null) {
    // A hidden effect may name who it hides from (`from`: a Set of ids); Blind-Fight needs only DC 5 against a hidden creature.
    if (c.effects.some((e) => e.hidden && (!e.from || !observer || e.from.has(observer.id)))) return observer?.spec?.blindFight ? 5 : 11;
    // `except(observer)`: who sees through it (Shadow Hunter's prey).
    if (c.effects.some((e) => e.concealed && !(observer && e.except?.(observer)))) return 5;
    return 0;
}

/** The attacker's own senses: blinded attacks everything as hidden, dazzled as concealed. */
export function senseDC(c) {
    if (has(c, "blinded")) return 11;
    if (has(c, "dazzled")) return 5;
    return 0;
}

/**
 * Advance every expiry on `c` that counts `of`'s `phase`. Returns what ended, so the engine can tell plugins.
 */
export function tickExpiries(c, of, phase) {
    const ended = [];
    for (const [slug, cond] of c.conditions) {
        const e = cond.expiry;
        if (e && e.of === of && e.phase === phase && --e.turns <= 0) {
            c.conditions.delete(slug);
            ended.push(slug);
        }
    }
    c.effects = c.effects.filter((eff) => {
        const e = eff.expiry;
        if (e && e.of === of && e.phase === phase && --e.turns <= 0) {
            ended.push(eff.slug);
            return false;
        }
        return true;
    });
    return ended;
}

/** Frightened falls by one at the end of its bearer's turn. */
export function endOfTurnDecrements(c) {
    const f = c.conditions.get("frightened");
    if (!f) return;
    if (f.value <= 1) c.conditions.delete("frightened");
    else f.value -= 1;
}

/** A fresh copy of an expiry, since every condition counts its own down. */
export function expiry(of, phase = "end", turns = 1) {
    return { of, phase, turns };
}
