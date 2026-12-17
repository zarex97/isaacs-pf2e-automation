/**
 * A Roster creature's poisons, diseases and curses with stages (#205), read from its stat block's text into the
 * affliction the engine plays (engine/affliction.mjs). A Strike that lists one exposes whom it hits; a save that says
 * "a creature that fails is exposed to it" exposes whom it catches.
 *
 * A stage that lasts hours or days asks for no second save in a fight; a first stage that does nothing for a day (a
 * carrier, an onset) does nothing here either. Not read: death, unconsciousness, and what a text says beside its stages.
 */
const CONDITIONS = ["blinded", "clumsy", "confused", "dazzled", "deafened", "doomed", "drained", "enfeebled", "fascinated", "fatigued", "fleeing", "frightened", "immobilized", "off-guard", "paralyzed", "petrified", "prone", "restrained", "sickened", "slowed", "stunned", "stupefied"];
const NEVER = 1000;
const TYPES = "acid|bleed|bludgeoning|cold|electricity|fire|force|mental|piercing|poison|slashing|sonic|spirit|untyped|vitality|void";

/** The text with its links read as their names ("enfeebled 1"), its rolls left as they are. */
const plain = (text) => text
    .replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g, (_, name, label) => label ?? name)
    .replace(/\[\[\/[^\]]*\]\](?:\{([^}]*)\})?/g, (_, label) => label ?? "");

function stageOf(text) {
    const damage = [];
    for (const m of text.matchAll(/@Damage\[\(?([0-9d+\- ]+)\)?\[([a-z,]+)\]/g)) {
        const kinds = m[2].split(",");
        damage.push({ formula: m[1].replace(/\s+/g, ""), type: kinds.find((k) => k !== "persistent") ?? "untyped", ...(kinds.includes("persistent") ? { persistent: true } : {}) });
    }
    const rest = text.replace(/@Damage\[[^\]]*\][^\]]*\](?:\{[^}]*\})?/g, " ").toLowerCase();
    for (const m of rest.matchAll(new RegExp(`(\\d+d\\d+(?:\\+\\d+)?) (persistent )?(${TYPES})\\b`, "g"))) damage.push({ formula: m[1], type: m[3], ...(m[2] ? { persistent: true } : {}) });
    const conditions = [];
    for (const slug of CONDITIONS) {
        const m = new RegExp(`\\b${slug}\\b(?: (\\d))?`).exec(rest);
        if (m) conditions.push({ slug, value: Number(m[1] ?? 1) });
    }
    const last = [...text.matchAll(/\(([^()]*(?:round|minute|hour|day|week)s?)\)/g)].at(-1)?.[1] ?? "1 round";
    const rounds = /round/.test(last) ? Number(/\d+/.exec(last)?.[0] ?? 1) : NEVER;
    return { ...(damage.length ? { damage } : {}), ...(conditions.length ? { conditions } : {}), rounds };
}

/** The affliction an ability's text prints, or null: none, no save the fight can roll, or nothing a fight would see. */
export function afflictionOf(a, { dcBonus = 0 } = {}) {
    const text = plain(a.text ?? "");
    const check = /@Check\[(fortitude|reflex|will)\|dc:(\d+)/.exec(text);
    const parts = text.split(/Stage (\d+)/);
    if (!check || parts.length < 3) return null;
    const stages = [];
    for (let i = 1; i < parts.length; i += 2) {
        if (Number(parts[i]) !== stages.length + 1) break;
        stages.push(stageOf(parts[i + 1]));
    }
    // An onset, or a first stage of hours with nothing in it, keeps the whole of it out of a fight, but for a critical failure's second stage.
    if (/onset/i.test(parts[0])) return null;
    if (!stages.slice(0, 2).some((s) => s.damage || s.conditions)) return null;
    const most = /Maximum Duration (\d+) (round|minute|hour|day)/i.exec(parts[0]);
    const slug = a.slug ?? a.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const kinds = ["poison", "disease", "curse"].filter((t) => a.traits.includes(t));
    return {
        slug, name: a.name, feature: slug, save: check[1], dc: Number(check[2]) + dcBonus,
        maxRounds: most && most[2].toLowerCase() === "round" ? Number(most[1]) : NEVER,
        ...(/virulent/i.test(text) || a.traits.includes("virulent") ? { virulent: true } : {}),
        ...(a.traits.includes("incapacitation") ? { incapacitation: true } : {}),
        traits: [...new Set([...a.traits, ...(kinds.length ? [] : ["poison"])])], stages,
    };
}

/** Every affliction of a creature, by slug. */
export function afflictionsOf(c) {
    const out = new Map();
    for (const a of c.abilities) {
        if (!/Stage 1/i.test(a.text ?? "")) continue;
        const read = afflictionOf(a, { dcBonus: c.elite ? 2 : 0 });
        if (read) out.set(read.slug, { affliction: read, ability: a });
    }
    return out;
}

/** The one of `afflictions` that a text exposes a creature to ("is also exposed to wasp venom"), or null. */
export function exposedBy(text, afflictions) {
    const said = plain(text ?? "").toLowerCase();
    if (!/expose/.test(said)) return null;
    for (const { affliction } of afflictions.values()) if (said.includes(affliction.name.toLowerCase())) return affliction;
    return null;
}
