/**
 * Situational modifiers and how they stack.
 *
 * A creature's standing numbers (attack bonus, AC, saves) are part of its spec; only what comes and goes during a
 * fight is a modifier. Every modifier says who supplied it — `source`, a combatant id or null — because that is what
 * Counterfactual credit re-judges a roll without.
 *
 * Domains name what a modifier touches. A roll or a DC is read with a list of domains, and a modifier applies when
 * it shares one:
 *   attack          every attack roll (Strike or spell)        damage   every damage roll
 *   ac              Armor Class                                fortitude / reflex / will   that save or its DC
 *   perception      Perception                                 skill:<name>   a skill check
 *   check / dc      every check / every DC                     all      both
 */
export const TYPES = ["status", "circumstance", "item", "untyped"];

/** Domains for each way a number is read. */
export const DOMAINS = {
    attack: ["attack", "check", "all"],
    damage: ["damage"],
    ac: ["ac", "dc", "all"],
    save: (save) => [save, "saving-throw", "check", "all"],
    saveDC: (save) => [save, `${save}-dc`, "dc", "all"],
    skill: (skill) => [`skill:${skill}`, "skill", "check", "all"],
    classDC: ["class-dc", "dc", "all"],
    spellDC: ["spell-dc", "dc", "all"],
    perception: ["perception", "check", "all"],
};

/** The modifiers of `list` that touch any of `domains`. */
export function touching(list, domains) {
    const wanted = new Set(domains);
    return list.filter((m) => m.domains.some((d) => wanted.has(d)));
}

/**
 * pf2e stacking: of each typed kind only the best bonus and the worst penalty count; untyped all add up. Returns
 * the total and the modifiers that counted, so a caller can tell which sources moved the number.
 */
export function stack(mods) {
    const bonus = new Map();
    const penalty = new Map();
    const applied = [];
    for (const m of mods) {
        if (!m.value) continue;
        const type = m.type ?? "untyped";
        if (type === "untyped") {
            applied.push(m);
            continue;
        }
        const pool = m.value > 0 ? bonus : penalty;
        const held = pool.get(type);
        if (!held || (m.value > 0 ? m.value > held.value : m.value < held.value)) pool.set(type, m);
    }
    applied.push(...bonus.values(), ...penalty.values());
    return { total: applied.reduce((sum, m) => sum + m.value, 0), applied };
}

/** Stack only the modifiers whose source is in `allowed` (null and the roller's own are always allowed). */
export function stackFrom(mods, allowed) {
    return stack(mods.filter((m) => m.source == null || allowed.has(m.source)));
}
