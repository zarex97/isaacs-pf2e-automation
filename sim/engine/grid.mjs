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
 */

export const SQUARE = 5;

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
    const out = new Set();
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
function walk(from, to) {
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

/**
 * Stride `c` toward `target` (a creature or a point) by up to `feet`, ending within `stopAt` of it on a free square.
 * Among the squares that reach, it takes one opposite an ally already beside the target — a flank — before the
 * nearest. Returns the feet moved.
 */
export function moveToward(fight, c, target, feet, stopAt = 5) {
    fight ??= CURRENT;
    const start = { ...c.position };
    if (isCreature(target) ? inReach(c, target, stopAt) : distance(c, target) <= stopAt) return 0;
    const taken = occupied(fight, c);
    const t = posOf(target);
    const span = Math.ceil((stopAt + SQUARE * sideOf(c) + (isCreature(target) ? SQUARE * sideOf(target) : SQUARE)) / SQUARE) + 1;
    let best = null;
    const allies = isCreature(target) ? (fight?.combatants ?? []).filter((o) => o !== c && o.side === c.side && !o.dead && o.hp > 0 && inReach(o, target, 5)) : [];
    for (let i = -span; i <= span; i++) {
        for (let j = -span; j <= span; j++) {
            const x = t.x + i * SQUARE;
            const y = t.y + j * SQUARE;
            if (!fits(taken, c, x, y)) continue;
            const spot = { spec: c.spec, position: { x, y } };
            if (isCreature(target) ? !inReach(spot, target, stopAt) : distance(spot, target) > stopAt) continue;
            const cost = walk(start, { x, y });
            const flank = allies.some((a) => flanks(spot, a, target)) ? 1 : 0;
            const score = cost - flank * 1000;
            if (!best || score < best.score) best = { x, y, cost, score };
        }
    }
    if (!best) {
        // Nowhere free within reach: close as far as the line allows, onto a free square.
        const to = along(start, t, feet);
        if (fits(taken, c, to.x, to.y)) c.position = to;
        return walk(start, c.position);
    }
    c.position = best.cost <= feet ? { x: best.x, y: best.y } : nearestFree(taken, c, along(start, { x: best.x, y: best.y }, feet), start, feet);
    fight?.afterMove?.(c, start);
    return walk(start, c.position);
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
