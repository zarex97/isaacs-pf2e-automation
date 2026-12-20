/**
 * The benchmark's settings that are not the Build under test: which Reference party sits beside it (#158), which
 * Roster its enemies are drawn from (#153), how they pick targets (#159) what everyone owns (#210) and how long it rests between fights (#204). Each one
 * is part of every cell's arguments, so it is part of the run cache's key, and a Band records the settings it was
 * measured with.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import { GEAR } from "./gear.mjs";

export const ROSTERS = {
    bestiary: "real creatures from Monster Core and the Bestiaries",
    synthetic: "GM Core's synthetic creatures",
};

export const TARGETING = {
    priority: "focus and protection by Priority",
    expected: "the most expected damage, closing on the nearest foe",
};

/** The rest between a day's fights: what it is called in a report, and what it sets on the cell (engine/day.mjs `rest`). */
export const RESTS = {
    healed: { name: "treated until healed, an hour at most", cell: { restMinutes: 60, untilHealed: true } },
    short: { name: "ten minutes, one treatment each", cell: {} },
};

export const PARTIES = {
    full: "fighter, redemption champion (who Treats Wounds between fights) and battle magic wizard, each a whole Build",
    martial: "fighter, barbarian and redemption champion (who Treats Wounds between fights), each a whole Build",
    caster: "redemption champion (who Treats Wounds between fights), cloistered cleric and battle magic wizard, each a whole Build",
    classic: "fighter, champion and cleric",
    "no-healer": "two fighters and a champion who Treats Wounds between fights",
};

/** The classes whose own specs sit in a party. Only a whole party follows them past the cut-down lines (ADR 0013). */
export const PARTY_CLASSES = { full: ["fighter", "champion", "wizard"], martial: ["fighter", "champion", "barbarian"], caster: ["champion", "cleric", "wizard"] };

/** Three whole Builds, one a caster and none a healer, since Band v4 (#208, ADR 0013). */
export const BENCH_DEFAULTS = { party: "full", roster: "bestiary", targeting: "priority", gear: "standard", rest: "healed" };

/** The settings a runner was given, defaults filled in, refusing a name it does not know. */
export function benchOf(o = {}) {
    const party = o.party ?? BENCH_DEFAULTS.party;
    if (!PARTIES[party]) throw new Error(`Unknown Reference party "${party}": ${Object.keys(PARTIES).join(", ")}`);
    const roster = o.roster ?? BENCH_DEFAULTS.roster;
    if (!ROSTERS[roster]) throw new Error(`Unknown Roster "${roster}": ${Object.keys(ROSTERS).join(", ")}`);
    const targeting = o.targeting ?? BENCH_DEFAULTS.targeting;
    if (!TARGETING[targeting]) throw new Error(`Unknown targeting "${targeting}": ${Object.keys(TARGETING).join(", ")}`);
    const gear = o.gear ?? BENCH_DEFAULTS.gear;
    if (!GEAR[gear]) throw new Error(`Unknown gear "${gear}": ${Object.keys(GEAR).join(", ")}`);
    const rest = o.rest ?? BENCH_DEFAULTS.rest;
    if (!RESTS[rest]) throw new Error(`Unknown rest "${rest}": ${Object.keys(RESTS).join(", ")}`);
    // Paired days and the Ledger (run.mjs) are named only when asked for, so every other run's arguments stay as they were.
    return { party, roster, targeting, gear, rest, ...(o.paired ? { paired: true } : {}), ...(o.ledger ? { ledger: true } : {}) };
}

/**
 * The text of the specs a party is played from, hashed: a Band keeps the one it was measured with, so a report can say
 * that the party has changed since. Line endings are left out, or a Windows checkout would never match a runner's.
 */
export function partyVersion(party) {
    const classes = PARTY_CLASSES[party];
    if (!classes) return null;
    const dir = new URL("./classes/", import.meta.url);
    const h = crypto.createHash("sha256");
    for (const id of classes) {
        const own = new URL(`${id}/`, dir);
        const files = [new URL(`${id}.mjs`, dir), ...(fs.existsSync(own) ? fs.readdirSync(own).filter((f) => f.endsWith(".mjs")).sort().map((f) => new URL(f, own)) : [])];
        for (const f of files) h.update(fs.readFileSync(f, "utf8").replaceAll("\r\n", "\n"));
    }
    return h.digest("hex").slice(0, 16);
}

/** What a reader must know before placing a report against a Band: settings that differ, a party changed since, or nothing. */
export function bandWarnings(band, bench) {
    if (!band) return [];
    const banded = benchOfBand(band);
    const out = [];
    if (["party", "roster", "targeting", "gear", "rest"].some((k) => banded[k] !== bench[k])) {
        out.push(`The Band in sim/data/band.json was measured with the ${banded.party} party, the ${banded.roster} Roster, ${banded.targeting} targeting, ${banded.gear === "none" ? "no" : banded.gear} gear and the ${banded.rest} rest, not these: read Band positions with care.`);
    } else if (PARTY_CLASSES[bench.party] && band.partyVersion !== partyVersion(bench.party)) {
        out.push(`The Reference party's classes (${PARTY_CLASSES[bench.party].join(", ")}) have changed since the Band in sim/data/band.json was measured: read Band positions with care.`);
    }
    return out;
}

/** The line that marks a class which also sits in the party: the reader should know two of it were fielded. */
export function partyNote(id, party) {
    return (PARTY_CLASSES[party] ?? []).includes(id) ? `The ${id} also sits in the Reference party, so every party here has two.` : null;
}

/** The line a report carries to say what it was measured against. */
export function benchLine(bench) {
    return `Reference party: ${PARTIES[bench.party]} (\`--party ${bench.party}\`). Roster: ${ROSTERS[bench.roster]} (\`--roster ${bench.roster}\`). Targeting: ${TARGETING[bench.targeting]} (\`--targeting ${bench.targeting}\`). Gear: ${GEAR[bench.gear]} (\`--gear ${bench.gear}\`). Between fights: ${RESTS[bench.rest].name} (\`--rest ${bench.rest}\`).`;
}

/** The settings a Band was measured with; a Band from before they existed had the classic party and synthetic enemies. */
export function benchOfBand(band) {
    return { party: "classic", roster: "synthetic", targeting: "expected", gear: "none", rest: "short", ...(band?.bench ?? {}) };
}
