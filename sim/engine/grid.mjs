/**
 * The battlefield as pf2e's grid (#154): 5-foot squares, a creature filling a space of its size, distances counted
 * square by square with every second diagonal costing 10 feet (Player Core, Movement on a Grid).
 *
 * A position is `{ x, y }` in feet — the top-left square of a creature's space, always a multiple of 5. The party
 * starts on the low side of the y axis and its foes on the high side. A point (a burst's grid intersection, a banner
 * planted on the ground) is a position with no creature on it.
 *
 *   distance(a, b)        feet between two spaces (or points), as pf2e counts them; adjacent is 5
 *   inReach(a, b, reach)  a melee reach, with reach 10's special case: two squares diagonally still reach
 *   moveToward(fight, c, target, feet, stopAt)    Stride: a free square within `stopAt` of target, flanking if it can
 *   pushAway(fight, c, from, feet)                 forced movement straight away
 *   flanks(a, b, target)  the line between a's and b's centres crosses opposite sides or corners of target's space
 *   inArea(area, c)       a creature with any square in a burst, emanation, cone or line
 *
 * Obstacles (#235): `fight.obstacles` holds what a spell or an impulse put on the board, each `{ id, owner, kind, squares, cover? }`:
 * `smoke` conceals as fog does and slows nobody; a `wall` is solid (nobody walks or shoots through it), `difficult` ground and `fog` cost extra to cross, and `cover` gives the
 * creatures behind it +2 to AC against what is shot or cast across it.
 *
 *   addObstacle(fight, o) · removeObstacles(fight, owner, id)    put one down, take a caster's away
 *   lineOfEffect(a, b)     no wall between two spaces (a shot, a spell, an area needs it)
 *   coverBetween(a, b)     2 when a cover obstacle or a wall lies between them, else 0
 *   pathFeet(fight, c, target, { extra })   the way round to a target, with squares more walled off: Infinity if none
 *   pathFeet(…, { route: true })            the same as { feet, squares }: every square the creature fills on the way
 *   pathFeet(…, { within })                 Infinity for a way longer than `within` feet (300 at most), searched no further
 */

export const SQUARE = 5;

/** What stands in a wall's squares for a pathfinder: never crossed. */
const WALL = { wall: true };

/** The fight being played (a worker plays one at a time): a helper handed no fight moves its creature on this one. */
let CURRENT = null;
export function setFight(fight) {
    CURRENT = fight;
}
const SIZE = { tiny: 1, sm: 1, small: 1, med: 1, medium: 1, lg: 2, large: 2, huge: 3, grg: 4, gargantuan: 4 };

/** Squares a side of `c`'s space covers. */
export function sideOf(c) {
    return SIZE[c?.spec?.size ?? c?.size ?? "med"] ?? 1;
}

const posOf = (o) => (o?.position && typeof o.position === "object" ? o.position : o);
/** True for a creature (it has a spec), false for a bare point. */
const isCreature = (o) => !!o?.spec;

/** The squares between two spaces along each axis: 0 when they overlap, 1 when they touch. */
function gaps(a, b) {
    const pa = posOf(a);
    const pb = posOf(b);
    const sa = isCreature(a) ? sideOf(a) : 1;
    const sb = isCreature(b) ? sideOf(b) : 1;
    const ax0 = pa.x / SQUARE, ay0 = pa.y / SQUARE, bx0 = pb.x / SQUARE, by0 = pb.y / SQUARE;
    const gx = Math.max(0, bx0 - (ax0 + sa - 1), ax0 - (bx0 + sb - 1));
    const gy = Math.max(0, by0 - (ay0 + sa - 1), ay0 - (by0 + sb - 1));
    return [gx, gy];
}

/** Feet of `dx` and `dy` squares, every second diagonal 10 feet. */
export function feetOf(dx, dy) {
    const d = Math.min(dx, dy);
    const s = Math.max(dx, dy) - d;
    return SQUARE * (s + d + Math.floor(d / 2));
}

/** Feet between two spaces or points, as pf2e counts them. */
export function distance(a, b) {
    const [gx, gy] = gaps(a, b);
    return feetOf(gx, gy);
}

/** Whether `b` is within `reach` of `a`: reach 10 also reaches two squares diagonally (Player Core). */
export function inReach(a, b, reach) {
    if (reach <= 0) return false;
    const [gx, gy] = gaps(a, b);
    if (reach === 10 && gx <= 2 && gy <= 2) return true;
    return feetOf(gx, gy) <= reach;
}

/** The centre of a space, in feet. */
export function centreOf(c) {
    const p = posOf(c);
    const half = ((isCreature(c) ? sideOf(c) : 1) * SQUARE) / 2;
    return { x: p.x + half, y: p.y + half };
}

const key = (x, y) => `${x},${y}`;

/** Every square some standing creature other than `except` fills. */
function occupied(fight, except) {
    const out = wallKeys(fight);
    for (const o of fight?.combatants ?? []) {
        if (o === except || o.dead || o.hp <= 0) continue;
        const s = sideOf(o);
        for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) out.add(key(o.position.x + i * SQUARE, o.position.y + j * SQUARE));
    }
    return out;
}

/** Whether `c` could stand with its top-left square at (x, y). */
function fits(taken, c, x, y) {
    const s = sideOf(c);
    for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) if (taken.has(key(x + i * SQUARE, y + j * SQUARE))) return false;
    return true;
}

/** Feet of a path straight from one square to another. */
export function walk(from, to) {
    return feetOf(Math.abs(to.x - from.x) / SQUARE, Math.abs(to.y - from.y) / SQUARE);
}

/** The farthest square along the straight line from `from` toward `to` that `feet` of movement reaches. */
function along(from, to, feet) {
    const total = walk(from, to);
    if (total <= feet) return { ...to };
    const t = feet / Math.max(1, total);
    const x = Math.round((from.x + (to.x - from.x) * t) / SQUARE) * SQUARE;
    const y = Math.round((from.y + (to.y - from.y) * t) / SQUARE) * SQUARE;
    return walk(from, { x, y }) <= feet ? { x, y } : { x: from.x + Math.sign(to.x - from.x) * SQUARE * Math.floor(feet / SQUARE / 1.5), y: from.y + Math.sign(to.y - from.y) * SQUARE * Math.floor(feet / SQUARE / 1.5) };
}

/** Squares a creature's foes stand on (no passing) and that anyone stands on (no stopping), `c` aside. */
function bodies(fight, c) {
    const foes = new Map();
    const anyone = new Set();
    for (const k of wallKeys(fight)) {
        anyone.add(k);
        foes.set(k, WALL);
    }
    for (const o of fight?.combatants ?? []) {
        if (o === c || o.dead || o.hp <= 0) continue;
        const s = sideOf(o);
        for (let i = 0; i < s; i++) {
            for (let j = 0; j < s; j++) {
                const k = key(o.position.x + i * SQUARE, o.position.y + j * SQUARE);
                anyone.add(k);
                if (o.side !== c.side) foes.set(k, o);
            }
        }
    }
    return { foes, anyone };
}

/** Whether `c`'s space at (x, y) touches no square in `set` (a Set or a Map). */
function clearOf(set, c, x, y) {
    const s = sideOf(c);
    for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) if (set.has(key(x + i * SQUARE, y + j * SQUARE))) return false;
    return true;
}

/** The foe whose square a space at (x, y) would enter, if any. */
function foeAt(foes, c, x, y) {
    const s = sideOf(c);
    for (let i = 0; i < s; i++) {
        for (let j = 0; j < s; j++) {
            const o = foes.get(key(x + i * SQUARE, y + j * SQUARE));
            if (o) return o;
        }
    }
    return null;
}

/** A binary heap of arrays ordered by their first element. */
function heapOf() {
    const a = [];
    return {
        get size() {
            return a.length;
        },
        push(e) {
            a.push(e);
            let i = a.length - 1;
            while (i > 0) {
                const p = (i - 1) >> 1;
                if (a[p][0] <= a[i][0]) break;
                [a[p], a[i]] = [a[i], a[p]];
                i = p;
            }
        },
        pop() {
            const top = a[0];
            const last = a.pop();
            if (a.length) {
                a[0] = last;
                let i = 0;
                for (;;) {
                    const l = 2 * i + 1;
                    const r = l + 1;
                    let m = i;
                    if (l < a.length && a[l][0] < a[m][0]) m = l;
                    if (r < a.length && a[r][0] < a[m][0]) m = r;
                    if (m === i) break;
                    [a[m], a[i]] = [a[i], a[m]];
                    i = m;
                }
            }
            return top;
        },
    };
}

/**
 * Paths over squares from `start`, pf2e's way (#199): a step 5 feet, diagonals 5 then 10 then 5…; never through a
 * foe's square (an ally's may be crossed), except `tumble`'s, crossed at double cost. An A* search aimed at `aim`
 * (with `slack`, how near counts as there) inside `box`, out to `budget` feet; it stops once it has found a goal
 * and no other within `feet` can remain. Returns Map of square → { cost, prev, x, y }.
 */
function paths(c, start, { budget, foes, box, tumble = null, aim, slack, goals, feet, difficult = null }) {
    const best = new Map();
    const h = (x, y) => Math.max(0, walk({ x, y }, aim) - slack);
    const heap = heapOf();
    heap.push([h(start.x, start.y), start.x, start.y, 0, null, 0]);
    const seen = new Set();
    let found = false;
    let left = goals.size;
    while (heap.size) {
        const [f, x, y, parity, prev, cost] = heap.pop();
        if (found && f > feet) break;
        const k = key(x, y);
        const sk = `${k}|${parity}`;
        if (seen.has(sk)) continue;
        seen.add(sk);
        if (!best.has(k)) best.set(k, { cost, prev, x, y });
        if (goals.has(k)) {
            found = true;
            if (--left <= 0) break;
        }
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                if (!dx && !dy) continue;
                const nx = x + dx * SQUARE;
                const ny = y + dy * SQUARE;
                if (nx < box.x0 || nx > box.x1 || ny < box.y0 || ny > box.y1) continue;
                const diag = dx && dy;
                let step = diag ? (parity ? 10 : 5) : 5;
                const foe = foeAt(foes, c, nx, ny);
                if (foe) {
                    if (foe !== tumble) continue;
                    step *= 2;
                }
                if (difficult?.has(key(nx, ny))) step += SQUARE;
                const nc = cost + step;
                if (nc > budget) continue;
                heap.push([nc + h(nx, ny), nx, ny, diag ? 1 - parity : parity, k, nc]);
            }
        }
    }
    return best;
}

/** The squares of a path from the start to square `k`, in order. */
function route(map, k) {
    const out = [];
    for (let at = map.get(k); at; at = at.prev ? map.get(at.prev) : null) {
        out.unshift(at);
        if (!at.prev) break;
    }
    return out;
}

/** Foes (other than `except`) standing on the straight 5-foot line from `c` to a square. */
function inTheWay(fight, c, to, except) {
    const line = { type: "line", from: c, toward: { x: to.x + SQUARE / 2, y: to.y + SQUARE / 2 }, size: walk(c.position, to) + SQUARE };
    return (fight?.combatants ?? []).filter((o) => o !== except && o.side !== c.side && !o.dead && o.hp > 0 && inArea(line, o));
}

/**
 * Stride `c` toward `target` (a creature or a point) by up to `feet`, ending within `stopAt` of it on a free square
 * (#199): along a real path, around its foes' bodies (an ally's it may cross). Among the squares that reach, it takes
 * one opposite an ally who already reaches the target — a flank — and, for the fight's own preference (a party line,
 * `fight.squareBonus`), one that shields a friend, before the nearest. With nobody in the way it walks straight; too
 * long a way round, it Tumbles Through the foe in the way (`fight.tumble`); a body that stops it short of a square a
 * straight line would have reached is credited (`fight.creditBlocked`). Returns the feet moved.
 */
export function moveToward(fight, c, target, feet, stopAt = 5) {
    fight ??= CURRENT;
    const start = { ...c.position };
    const near = (spot) => (isCreature(target) ? inReach(spot, target, stopAt) : distance(spot, target) <= stopAt);
    if (near(c)) return 0;
    const { foes, anyone } = bodies(fight, c);
    const t = posOf(target);
    const allies = isCreature(target) ? (fight?.combatants ?? []).filter((o) => o !== c && o.side === c.side && !o.dead && o.hp > 0 && inReach(o, target, Math.max(5, ...(o.spec?.actions ?? []).filter((a) => a.kind === "strike" && !(a.range > 0) && !a.lunging).map((a) => a.reach ?? 5)))) : [];
    const goals = [];
    const span = Math.ceil((stopAt + SQUARE * sideOf(c) + (isCreature(target) ? SQUARE * sideOf(target) : SQUARE)) / SQUARE) + 1;
    for (let i = -span; i <= span; i++) {
        for (let j = -span; j <= span; j++) {
            const x = t.x + i * SQUARE;
            const y = t.y + j * SQUARE;
            if (!clearOf(anyone, c, x, y)) continue;
            const spot = { spec: c.spec, position: { x, y }, side: c.side };
            if (!near(spot)) continue;
            const flank = allies.some((a) => flanks(spot, a, target)) ? 1 : 0;
            const bonus = fight?.squareBonus?.(c, target, spot) ?? 0;
            goals.push({ x, y, pref: flank * 1000 + bonus * 500, straight: walk(start, { x, y }) });
        }
    }
    if (!goals.length) return 0;
    // The goal it would pick on an empty board: best preference, then nearest.
    const ideal = goals.reduce((a, b) => (b.straight - b.pref < a.straight - a.pref ? b : a));
    const moved = () => {
        if (c.position.x !== start.x || c.position.y !== start.y) fight?.afterMove?.(c, start);
        if (near(c)) fight?.arrived?.(c, start, target);
        return walk(start, c.position);
    };
    // Nobody in the way: straight there, or as far as `feet` goes onto a free square.
    if (!inTheWay(fight, c, ideal, target).length && !crossesWall(fight, start, ideal)) {
        c.position = ideal.straight <= feet ? { x: ideal.x, y: ideal.y } : nearestFree(anyone, c, along(start, ideal, feet), start, feet);
        return moved();
    }
    const box = {
        x0: Math.min(start.x, t.x) - 60, x1: Math.max(start.x, t.x) + 60,
        y0: Math.min(start.y, t.y) - 60, y1: Math.max(start.y, t.y) + 60,
    };
    const goalKeys = new Set(goals.map((g) => key(g.x, g.y)));
    const search = (tumble) => paths(c, start, {
        budget: Math.max(2 * feet, ideal.straight + 40), foes, box, tumble,
        aim: t, slack: stopAt + SQUARE * (sideOf(c) - 1), goals: goalKeys, feet, difficult: difficultKeys(fight, c),
    });
    const pick = (map) => {
        let reach = null;
        let far = null;
        for (const g of goals) {
            const p = map.get(key(g.x, g.y));
            if (!p) continue;
            if (p.cost <= feet && (!reach || p.cost - g.pref < reach.score)) reach = { ...g, cost: p.cost, score: p.cost - g.pref };
            if (!far || p.cost < far.cost) far = { ...g, cost: p.cost };
        }
        return { reach, far };
    };
    let map = search(null);
    let { reach, far } = pick(map);
    // The way round is too long, or there is none: Tumble Through the foe on the straight line.
    if (!reach && fight?.tumble && isCreature(target)) {
        const [inWay] = inTheWay(fight, c, ideal, target);
        if (inWay && (!far || far.cost > ideal.straight + 10) && fight.tumble(c, inWay)) {
            map = search(inWay);
            ({ reach, far } = pick(map));
        }
    }
    if (reach) {
        c.position = { x: reach.x, y: reach.y };
        return moved();
    }
    // Short of every goal. Who stood in the straight way is read before moving.
    const blockers = ideal.straight <= feet ? inTheWay(fight, c, ideal, target) : [];
    // As far along the shortest way as `feet` allows, onto a free square.
    if (far) {
        let to = null;
        for (const step of route(map, key(far.x, far.y))) if (step.cost <= feet && clearOf(anyone, c, step.x, step.y)) to = { x: step.x, y: step.y };
        if (to) c.position = to;
    }
    // A body stopped it short of a goal a straight line would have reached.
    if (blockers.length) fight?.creditBlocked?.(c, blockers);
    return moved();
}

/** The free square nearest `want` that `c` can reach from `start` with `feet`. */
function nearestFree(taken, c, want, start, feet) {
    for (let r = 0; r <= 4; r++) {
        for (let i = -r; i <= r; i++) {
            for (let j = -r; j <= r; j++) {
                if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
                const x = want.x + i * SQUARE;
                const y = want.y + j * SQUARE;
                if (fits(taken, c, x, y) && walk(start, { x, y }) <= feet) return { x, y };
            }
        }
    }
    return start;
}

/* ------------------------------------------------------------------------------------------------ */
/*  Obstacles                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

const keysOf = (fight, wanted) => {
    const out = new Set();
    for (const o of fight?.obstacles ?? []) if (wanted(o)) for (const s of o.squares) out.add(key(s.x, s.y));
    return out;
};
export const wallKeys = (fight) => keysOf(fight, (o) => o.kind === "wall");
/** The squares that cost `c` more: an obstacle's `spares` names a side it does not slow (Automated Impediments). */
export const difficultKeys = (fight, c = null) => keysOf(fight, (o) => (o.kind === "difficult" || o.kind === "fog" || o.difficult) && !(o.spares && o.spares === c?.side));
export const fogKeys = (fight) => keysOf(fight, (o) => o.kind === "fog" || o.kind === "smoke");

export function addObstacle(fight, o) {
    (fight.obstacles ??= []).push(o);
    return o;
}

export function removeObstacles(fight, owner, id) {
    fight.obstacles = (fight.obstacles ?? []).filter((o) => !(o.owner === owner && o.id === id));
}

/** The squares a straight line between two points crosses, ends and the spaces of `skip` left out. */
function squaresBetween(p, q, skip = []) {
    const out = [];
    const seen = new Set(skip.map((s) => key(s.x, s.y)));
    const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / (SQUARE / 2)));
    for (let i = 0; i <= n; i++) {
        const x = Math.floor((p.x + ((q.x - p.x) * i) / n) / SQUARE) * SQUARE;
        const y = Math.floor((p.y + ((q.y - p.y) * i) / n) / SQUARE) * SQUARE;
        const k = key(x, y);
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ x, y });
    }
    return out;
}

/** Whether a straight line from one square to another crosses a wall (a Stride cannot go straight). */
function crossesWall(fight, from, to) {
    const walls = wallKeys(fight);
    if (!walls.size) return false;
    return squaresBetween({ x: from.x + SQUARE / 2, y: from.y + SQUARE / 2 }, { x: to.x + SQUARE / 2, y: to.y + SQUARE / 2 }).some((s) => walls.has(key(s.x, s.y)));
}

/** Whether nothing solid stands between two spaces: a shot, a spell and an area need it (Player Core, Line of Effect). */
export function lineOfEffect(a, b, fight = CURRENT) {
    const walls = wallKeys(fight);
    if (!walls.size) return true;
    return !squaresBetween(centreOf(a), centreOf(b), [...squaresOf(a), ...squaresOf(b)]).some((s) => walls.has(key(s.x, s.y)));
}

/** Cover: 2 when a cover obstacle or a wall stands between two spaces (the target's own square and the shooter's do not count). */
export function coverBetween(a, b, fight = CURRENT) {
    const cover = keysOf(fight, (o) => o.kind === "wall" || o.cover);
    if (!cover.size) return 0;
    return squaresBetween(centreOf(a), centreOf(b), [...squaresOf(a), ...squaresOf(b)]).some((s) => cover.has(key(s.x, s.y))) ? 2 : 0;
}

/** Whether a creature stands in fog (what it fights from or in is concealed). */
export function inFog(fight, c) {
    const fog = fogKeys(fight);
    return fog.size > 0 && squaresOf(c).some((s) => fog.has(key(s.x, s.y)));
}

/** The feet `c` walks to stand beside `target`, round the walls and the foes in the way, with `extra` squares walled off too: Infinity if there is no way. */
export function pathFeet(fight, c, target, { extra = [], route: withRoute = false, within = 300 } = {}) {
    const start = { ...c.position };
    const { foes } = bodies(fight, c);
    for (const sq of extra) foes.set(key(sq.x, sq.y), WALL);
    const t = posOf(target);
    const goals = new Set();
    const span = 1 + Math.max(sideOf(c), isCreature(target) ? sideOf(target) : 1);
    for (let i = -span; i <= span; i++) {
        for (let j = -span; j <= span; j++) {
            const x = t.x + i * SQUARE;
            const y = t.y + j * SQUARE;
            if (foes.has(key(x, y)) || !inReach({ spec: c.spec, position: { x, y } }, target, 5)) continue;
            goals.add(key(x, y));
        }
    }
    if (!goals.size) return withRoute ? { feet: Infinity, squares: new Set() } : Infinity;
    const box = { x0: Math.min(start.x, t.x) - 100, x1: Math.max(start.x, t.x) + 100, y0: Math.min(start.y, t.y) - 100, y1: Math.max(start.y, t.y) + 100 };
    const reach = Math.min(300, within);
    const map = paths(c, start, { budget: reach, foes, box, aim: t, slack: 5, goals, feet: reach, difficult: difficultKeys(fight, c) });
    let best = Infinity;
    let goal = null;
    for (const g of goals) {
        const p = map.get(g);
        if (p && p.cost < best) {
            best = p.cost;
            goal = g;
        }
    }
    if (!withRoute) return best;
    const squares = new Set();
    const s = sideOf(c);
    if (goal) for (const at of route(map, goal)) for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) squares.add(key(at.x + i * SQUARE, at.y + j * SQUARE));
    return { feet: best, squares };
}

/** Move `c` straight away from `from` by `feet` (a Shove, a push): stops at the first square it cannot stand on. */
export function pushAway(fight, c, from, feet) {
    fight ??= CURRENT;
    const a = centreOf(c);
    const b = centreOf(from);
    let dx = Math.sign(a.x - b.x);
    let dy = Math.sign(a.y - b.y);
    if (!dx && !dy) dy = c.side === "party" ? -1 : 1;
    const taken = occupied(fight, c);
    let moved = 0;
    while (moved + SQUARE <= feet) {
        const x = c.position.x + dx * SQUARE;
        const y = c.position.y + dy * SQUARE;
        if (!fits(taken, c, x, y)) break;
        c.position = { x, y };
        moved += dx && dy ? (moved % 10 === 5 ? 10 : 5) : SQUARE;
    }
    return moved;
}

/** The square `feet` along the straight line from `a`'s space toward `b`'s, snapped to the grid. */
export function pointToward(a, b, feet) {
    const p = posOf(a);
    const q = posOf(b);
    const d = Math.max(1, distance(a, b));
    const k = Math.min(1, feet / d);
    const snap = (v) => Math.round(v / SQUARE) * SQUARE;
    return { x: snap(p.x + (q.x - p.x) * k), y: snap(p.y + (q.y - p.y) * k) };
}

/** Move `c` straight away from `from` by up to `feet` of its own movement (a Step back, a retreat). */
export function retreat(fight, c, from, feet) {
    fight ??= CURRENT;
    const start = { ...c.position };
    const moved = pushAway(fight, c, from, feet);
    if (moved) fight?.afterMove?.(c, start);
    return moved;
}

/**
 * Whether `a` and `b` flank `target`: the line between their centres passes through opposite sides or opposite corners
 * of its space (Player Core, Flanking). Both must also reach it, which the caller checks.
 */
export function flanks(a, b, target) {
    const p = centreOf(a);
    const q = centreOf(b);
    const t = posOf(target);
    const s = sideOf(target) * SQUARE;
    const x0 = t.x, x1 = t.x + s, y0 = t.y, y1 = t.y + s;
    // Liang–Barsky: the parameter range of the segment inside the box, and the sides it enters and leaves by.
    let t0 = 0, t1 = 1, enter = null, leave = null;
    const dx = q.x - p.x, dy = q.y - p.y;
    const clip = (pp, qq, side) => {
        if (pp === 0) return qq >= 0;
        const r = qq / pp;
        if (pp < 0) {
            if (r > t1) return false;
            if (r > t0) { t0 = r; enter = side; }
            else if (r === t0) enter = `${enter}+${side}`;
        } else {
            if (r < t0) return false;
            if (r < t1) { t1 = r; leave = side; }
            else if (r === t1) leave = `${leave}+${side}`;
        }
        return true;
    };
    if (!clip(-dx, p.x - x0, "left") || !clip(dx, x1 - p.x, "right") || !clip(-dy, p.y - y0, "top") || !clip(dy, y1 - p.y, "bottom")) return false;
    if (t0 >= t1 || !enter || !leave) return false;
    const opposite = { left: "right", right: "left", top: "bottom", bottom: "top" };
    const a1 = enter.split("+");
    const b1 = leave.split("+");
    return a1.some((x) => b1.includes(opposite[x]));
}

/* ------------------------------------------------------------------------------------------------ */
/*  Areas                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/** Every square of `c`'s space, by its top-left corner in feet. */
function squaresOf(c) {
    const s = sideOf(c);
    const out = [];
    for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) out.push({ x: c.position.x + i * SQUARE, y: c.position.y + j * SQUARE });
    return out;
}

/** Feet from a grid intersection to a square, counted as pf2e counts a burst's reach. */
function fromCorner(point, sq) {
    const dx = sq.x >= point.x ? (sq.x - point.x) / SQUARE + 1 : (point.x - sq.x) / SQUARE;
    const dy = sq.y >= point.y ? (sq.y - point.y) / SQUARE + 1 : (point.y - sq.y) / SQUARE;
    return feetOf(dx, dy);
}

/**
 * Whether creature `c` is in an area:
 *   { type: "burst", point, size }            squares within `size` of the grid intersection `point`
 *   { type: "emanation", from, size }         squares within `size` of the creature `from`'s space (not its own)
 *   { type: "cone", from, toward, size }      a quarter circle from `from`'s space toward a point
 *   { type: "line", from, toward, size }      a 5-foot-wide line from `from`'s space toward a point
 */
export function inArea(area, c) {
    const squares = squaresOf(c);
    if (area.type === "burst") return squares.some((sq) => fromCorner(area.point, sq) <= area.size);
    if (area.type === "emanation") return c !== area.from && distance(area.from, c) <= area.size;
    const o = centreOf(area.from);
    const half = (sideOf(area.from) * SQUARE) / 2;
    const aim = area.toward;
    let vx = aim.x - o.x;
    let vy = aim.y - o.y;
    const len = Math.hypot(vx, vy) || 1;
    vx /= len;
    vy /= len;
    return squares.some((sq) => {
        const cx = sq.x + SQUARE / 2 - o.x;
        const cy = sq.y + SQUARE / 2 - o.y;
        const along = cx * vx + cy * vy - half;
        if (along <= 0 || along > area.size) return false;
        const across = Math.abs(cx * vy - cy * vx);
        if (area.type === "line") return across <= SQUARE / 2;
        // A cone: within 45 degrees of its axis, measured from the edge of the caster's space.
        return across <= along + half * 0.5;
    });
}

/** The grid intersection nearest a creature's centre: where a burst aimed at it is placed. */
export function cornerAt(c) {
    const p = centreOf(c);
    return { x: Math.round(p.x / SQUARE) * SQUARE, y: Math.round(p.y / SQUARE) * SQUARE };
}

/* ------------------------------------------------------------------------------------------------ */
/*  Starting places                                                                                  */
/* ------------------------------------------------------------------------------------------------ */

/**
 * Where each side starts: its front line in a row facing the other side `start` feet apart, its back line
 * (`formation: "back"`) `backDistance` (25) feet further back, each row centred with a square between creatures.
 */
export function placeSides(party, enemies, start) {
    const rows = (list, y0, dir) => {
        const front = list.filter((c) => c.spec.formation !== "back");
        const back = list.filter((c) => c.spec.formation === "back");
        const row = (cs, y) => {
            const widths = cs.map((c) => sideOf(c) * SQUARE);
            const total = widths.reduce((s, w) => s + w, 0) + SQUARE * Math.max(0, cs.length - 1);
            let x = -Math.floor(total / 2 / SQUARE) * SQUARE;
            for (let i = 0; i < cs.length; i++) {
                const c = cs[i];
                c.position = { x, y: dir > 0 ? y : y - (sideOf(c) - 1) * SQUARE };
                x += widths[i] + SQUARE;
            }
        };
        row(front, y0);
        if (back.length) row(back, y0 + dir * (back[0].spec.backDistance ?? 25));
    };
    rows(party, 0, -1);
    rows(enemies, Math.max(SQUARE, Math.round(start / SQUARE) * SQUARE), 1);
}
