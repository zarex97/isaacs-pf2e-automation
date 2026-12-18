/**
 * Walls, mounds and fog on the grid (#235): where a caster puts them and what they are worth.
 *
 * A wall is a line of squares nobody walks or shoots through (engine/grid.mjs obstacles). Its worth is what it takes from the
 * foes for the rounds it stands: a melee creature that must go round loses the actions its detour costs, one that cannot
 * get through at all loses the whole of them, one that shoots or casts across it loses its line of effect. Mounds give
 * cover (+2 AC to what stands behind them against shots and spells); fog conceals what stands in it.
 *
 *   bestWall(fight, actor, { length, range })      the placement of a straight wall worth most: { squares, worth } or null
 *   bestMounds(fight, actor, { count, range })     cover squares between the allies and the foes
 *   bestFog(fight, actor, { radius, range })       a burst of fog round the allies, clear of the foes
 *   worthOf(fight, actor, obstacle, ways)          what a placed obstacle is still worth (a Sustain's worth); `ways`, a Map
 *                                                  the caller keeps, holds each foe's way round with no obstacle there
 */
import { addObstacle, centreOf, distance as gridDistance, pathFeet, removeObstacles, SQUARE } from "../engine/grid.mjs";
import { alliesOf, distance, foesOf, isRanged, isUp } from "../engine/state.mjs";
import { threatPerAction } from "../policy/greedy.mjs";

const ROUNDS = 2;
const key = (x, y) => `${x},${y}`;
const snap = (v) => Math.round(v / SQUARE) * SQUARE;

/** The squares a creature fills. */
function filled(c) {
    const s = { tiny: 1, sm: 1, small: 1, med: 1, medium: 1, lg: 2, large: 2, huge: 3, grg: 4, gargantuan: 4 }[c.spec?.size ?? "med"] ?? 1;
    const out = [];
    for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) out.push(key(c.position.x + i * SQUARE, c.position.y + j * SQUARE));
    return out;
}

/** Whether `squares` are all free of creatures and of obstacles already there. */
function free(fight, squares) {
    const taken = new Set();
    for (const c of fight.combatants) if (isUp(c)) for (const k of filled(c)) taken.add(k);
    for (const o of fight.obstacles ?? []) if (o.kind === "wall" || o.cover) for (const s of o.squares) taken.add(key(s.x, s.y));
    return squares.every((s) => !taken.has(key(s.x, s.y)));
}

/** Whether a foe shoots, casts or throws from afar rather than only fighting in reach. */
const farFighter = (f) => f.spec.actions.some((a) => (a.kind === "strike" && isRanged(a)) || a.spell || (a.range && a.range !== "touch" && a.range > 10));

/**
 * A foe's way to `target` with `obstacle` taken off the board: `{ feet, squares }` (pathFeet's route). The obstacle is
 * put back, standing, as `worthOf` has always left it.
 */
function wayWithout(fight, f, target, obstacle) {
    fight.obstacles = (fight.obstacles ?? []).filter((o) => o !== obstacle);
    const way = pathFeet(fight, f, target, { route: true });
    fight.obstacles.push(obstacle);
    return way;
}

/**
 * What `obstacle` is worth with its squares standing now: the foes' lost movement and lines of effect over the rounds it lasts.
 * A wall that touches no square of a foe's way round leaves that way as it was, so only the foes whose way it cuts are
 * walked again (#207: a 20th-level swarm against twelve trial placements made one Build's day take half a minute).
 * `ways` (a Map by foe id) keeps each foe's way with no obstacle across a placement search, where only the probe moves.
 */
export function worthOf(fight, actor, obstacle, ways = null) {
    const foes = foesOf(fight, actor).filter(isUp);
    const allies = alliesOf(fight, actor).filter((a) => isUp(a));
    if (!foes.length || !allies.length) return 0;
    let total = 0;
    if (obstacle.kind === "wall") {
        for (const f of foes) {
            const nearest = allies.reduce((a, b) => (distance(b, f) < distance(a, f) ? b : a));
            const speed = Math.max(5, f.spec.speed ?? 25);
            const tpa = threatPerAction(fight, f);
            const k = `${f.id}>${nearest.id}`;
            const way = ways?.get(k) ?? wayWithout(fight, f, nearest, obstacle);
            ways?.set(k, way);
            const before = way.feet;
            const cut = before !== Infinity && obstacle.squares.some((s) => way.squares.has(key(s.x, s.y)));
            // Past three Strides more the delay counts as no way at all (both are capped below), so the search stops there.
            const now = before === Infinity ? Infinity : cut ? pathFeet(fight, f, nearest, { within: before + 3 * speed }) : before;
            if (!(fight.obstacles ?? []).includes(obstacle)) (fight.obstacles ??= []).push(obstacle);
            const delay = now === Infinity ? 3 * speed : Math.max(0, now - before);
            // A creature that fights from afar is stopped only where the wall cuts its line; a melee one is held by the way round.
            if (farFighter(f)) total += before === Infinity ? 0 : Math.min(1, delay / speed) * 0.5 * tpa * ROUNDS * 3;
            else total += Math.min(3, delay / speed) * tpa * ROUNDS;
        }
    } else if (obstacle.cover) {
        for (const f of foes) if (farFighter(f)) total += 0.12 * threatPerAction(fight, f) * 3 * ROUNDS * Math.min(2, allies.filter((a) => a.position).length) / 2;
    } else if (obstacle.kind === "fog") {
        const inside = allies.filter((a) => filled(a).some((k) => obstacle.squares.some((s) => key(s.x, s.y) === k)));
        for (const f of foes) total += 0.2 * threatPerAction(fight, f) * 3 * ROUNDS * Math.min(1, inside.length / 2);
    }
    return total;
}

/** Memoise a placement search on what is on the board: who stands where and what is placed. */
function memo(fight, tag, args, compute) {
    const cache = (fight.wallMemo ??= new Map());
    const k = `${tag}|${JSON.stringify(args)}|${fight.combatants.map((c) => (isUp(c) ? `${c.id}@${c.position.x},${c.position.y}` : "x")).join(";")}|${(fight.obstacles ?? []).map((o) => o.id + o.squares.length).join(",")}`;
    if (!cache.has(k)) cache.set(k, compute());
    return cache.get(k);
}

/** A straight wall of `length` feet: the placement along and across the line to the nearest foe that is worth most. */
export function bestWall(fight, actor, opts = {}) {
    return memo(fight, `wall${actor.id}`, opts, () => searchWall(fight, actor, opts));
}

function searchWall(fight, actor, { length, range = 120, kind = "wall", cover = false } = {}) {
    const foes = foesOf(fight, actor).filter(isUp);
    if (!foes.length) return null;
    const near = foes.reduce((a, b) => (distance(actor, b) < distance(actor, a) ? b : a));
    const a = centreOf(actor);
    const b = centreOf(near);
    const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
    const dir = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    const n = Math.max(1, Math.round(length / SQUARE));
    let best = null;
    const ways = new Map();
    for (const d of [10, 15, 20, 30]) {
        if (d > range || d >= len - 5) continue;
        const cx = a.x + dir.x * d;
        const cy = a.y + dir.y * d;
        for (const orient of [{ x: -dir.y, y: dir.x }, { x: 1, y: 0 }, { x: 0, y: 1 }]) {
            const squares = [];
            for (let i = 0; i < n; i++) {
                const off = (i - (n - 1) / 2) * SQUARE;
                squares.push({ x: snap(cx + orient.x * off - SQUARE / 2), y: snap(cy + orient.y * off - SQUARE / 2) });
            }
            const seen = new Set();
            const unique = squares.filter((s) => !seen.has(key(s.x, s.y)) && seen.add(key(s.x, s.y)));
            if (!free(fight, unique) || unique.some((s) => gridDistance(actor, { x: s.x, y: s.y }) > range)) continue;
            const probe = { id: "probe", owner: actor.id, kind, cover, squares: unique };
            (fight.obstacles ??= []).push(probe);
            const worth = worthOf(fight, actor, probe, ways);
            fight.obstacles = fight.obstacles.filter((o) => o !== probe);
            if (!best || worth > best.worth) best = { squares: unique, worth };
        }
    }
    return best && best.worth > 0 ? best : null;
}

/** Up to `count` single-square mounds between the allies and the foes: one square in front of each ally, toward the nearest foe. */
export function bestMounds(fight, actor, opts = {}) {
    return memo(fight, `mounds${actor.id}`, opts, () => searchMounds(fight, actor, opts));
}

function searchMounds(fight, actor, { count = 6, range = 120 } = {}) {
    const foes = foesOf(fight, actor).filter(isUp);
    const allies = alliesOf(fight, actor).filter(isUp);
    if (!foes.length) return null;
    const squares = [];
    const seen = new Set();
    for (const ally of allies) {
        const f = foes.reduce((x, y) => (distance(ally, y) < distance(ally, x) ? y : x));
        const a = centreOf(ally);
        const b = centreOf(f);
        const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
        for (const step of [10, 15]) {
            const s = { x: snap(a.x + ((b.x - a.x) / len) * step - SQUARE / 2), y: snap(a.y + ((b.y - a.y) / len) * step - SQUARE / 2) };
            if (seen.has(key(s.x, s.y)) || gridDistance(actor, s) > range) continue;
            seen.add(key(s.x, s.y));
            squares.push(s);
        }
        if (squares.length >= count) break;
    }
    const chosen = squares.filter((s) => free(fight, [s])).slice(0, count);
    if (!chosen.length) return null;
    const probe = { id: "probe", owner: actor.id, kind: "cover", cover: true, squares: chosen };
    return { squares: chosen, worth: worthOf(fight, actor, probe) };
}

/** A burst of fog `radius` feet across centred on the allies: the placement with most allies in it and no foe. */
export function bestFog(fight, actor, opts = {}) {
    return memo(fight, `fog${actor.id}`, opts, () => searchFog(fight, actor, opts));
}

function searchFog(fight, actor, { radius = 10, range = 120 } = {}) {
    const allies = alliesOf(fight, actor).filter(isUp);
    const foes = foesOf(fight, actor).filter(isUp);
    if (!allies.length || !foes.length) return null;
    const r = Math.ceil(radius / SQUARE);
    let best = null;
    for (const centre of allies) {
        const squares = [];
        for (let i = -r; i < r; i++) for (let j = -r; j < r; j++) squares.push({ x: centre.position.x + i * SQUARE, y: centre.position.y + j * SQUARE });
        const inside = new Set(squares.map((s) => key(s.x, s.y)));
        if (foes.some((f) => filled(f).some((k) => inside.has(k)))) continue;
        if (gridDistance(actor, centre) > range) continue;
        const probe = { id: "probe", owner: actor.id, kind: "fog", squares };
        const worth = worthOf(fight, actor, probe);
        if (!best || worth > best.worth) best = { squares, worth };
    }
    return best && best.worth > 0 ? best : null;
}

export { addObstacle, removeObstacles };
