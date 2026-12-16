// Natural flexible duct routes. A run leaves each fitting square to its collar, passes through any
// points the user has locked, and is otherwise the shortest easy curve between them.
const len = (x, y) => Math.hypot(x, y);
const unit = (x, y) => { const l = len(x, y) || 1; return { x: x / l, y: y / l }; };
const STEPS = 18;

function bezier(p, q, t) { // p, q: {x,y,ux,uy}; t = [handle out of p, handle into q]
  const c1 = { x: p.x + p.ux * t[0], y: p.y + p.uy * t[0] };
  const c2 = { x: q.x - q.ux * t[1], y: q.y - q.uy * t[1] };
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const s = i / STEPS;
    const k = 1 - s;
    return {
      x: k * k * k * p.x + 3 * k * k * s * c1.x + 3 * k * s * s * c2.x + s * s * s * q.x,
      y: k * k * k * p.y + 3 * k * k * s * c1.y + 3 * k * s * s * c2.y + s * s * s * q.y,
    };
  });
}

export const routeLength = (pts) => pts.reduce((n, p, i) => (i ? n + len(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0);

// Tightest radius along a sampled route (Infinity when straight).
export function minRadius(pts) {
  let r = Infinity;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const a = unit(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    const b = unit(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    const turn = Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y)));
    if (turn < 1e-3) continue;
    const step = (len(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) + len(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y)) / 2;
    r = Math.min(r, step / turn);
  }
  return r;
}

const HANDLES = [0.2, 0.33, 0.5, 0.75, 1.1, 1.6];
// One span: the shortest curve that keeps to the bend radius, else the gentlest one available.
function span(p, q, radius) {
  const d = len(q.x - p.x, q.y - p.y);
  if (d < 1e-6) return [{ x: p.x, y: p.y }];
  const along = unit(q.x - p.x, q.y - p.y);
  const inline = along.x * p.ux + along.y * p.uy > 0.9986 && along.x * q.ux + along.y * q.uy > 0.9986; // within 3 degrees
  if (inline) return [{ x: p.x, y: p.y }, { x: q.x, y: q.y }];
  let best = null;
  for (const a of HANDLES) for (const b of HANDLES) {
    const pts = bezier(p, q, [a * d, b * d]);
    const L = routeLength(pts);
    const r = minRadius(pts);
    const short = Math.max(0, 1 - r / radius);
    const cost = L / d + short * 6;
    if (!best || cost < best.cost) best = { cost, pts };
  }
  return best.pts;
}

// a, b: ports {x, y, ux, uy} with the direction a duct leaves. locks: [{x, y}] fixed by the user.
export function flexRoute(a, b, locks = [], radius = 10) {
  const ends = [
    { x: a.x, y: a.y, ux: a.ux, uy: a.uy },
    ...locks.map((l) => ({ x: l.x, y: l.y })),
    { x: b.x, y: b.y, ux: -b.ux, uy: -b.uy },
  ];
  for (let i = 1; i < ends.length - 1; i += 1) {
    const t = unit(ends[i + 1].x - ends[i - 1].x, ends[i + 1].y - ends[i - 1].y);
    ends[i].ux = t.x;
    ends[i].uy = t.y;
  }
  const out = [{ x: a.x, y: a.y }];
  for (let i = 1; i < ends.length; i += 1) out.push(...span(ends[i - 1], ends[i], radius).slice(1));
  return out;
}

// Fewest points that stay within tol of the route: long straights for labels, hit tests and cut-ins.
export function flatten(pts, tol) {
  if (pts.length < 3) return pts;
  const a = pts[0];
  const b = pts[pts.length - 1];
  const l = len(b.x - a.x, b.y - a.y);
  let far = -1;
  let at = 0;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const d = l < 1e-9 ? len(pts[i].x - a.x, pts[i].y - a.y) : Math.abs((b.x - a.x) * (a.y - pts[i].y) - (a.x - pts[i].x) * (b.y - a.y)) / l;
    if (d > far) { far = d; at = i; }
  }
  if (far <= tol) return [a, b];
  return [...flatten(pts.slice(0, at + 1), tol), ...flatten(pts.slice(at), tol).slice(1)];
}

const distTo = (p, pts) => {
  let best = { d: Infinity, at: 0 };
  let run = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    const l = len(dx, dy);
    const t = l ? Math.max(0, Math.min(1, ((p.x - pts[i - 1].x) * dx + (p.y - pts[i - 1].y) * dy) / (l * l))) : 0;
    const q = { x: pts[i - 1].x + dx * t, y: pts[i - 1].y + dy * t };
    const d = len(p.x - q.x, p.y - q.y);
    if (d < best.d) best = { d, at: run + l * t, x: q.x, y: q.y, ux: l ? dx / l : 1, uy: l ? dy / l : 0 };
    run += l;
  }
  return best;
};
export const nearestOnRoute = distTo;

// Where each lock sits along the run, so a new one goes in the right place.
export function insertLock(route, locks, point) {
  const at = distTo(point, route).at;
  const i = locks.findIndex((l) => distTo(l, route).at > at);
  const k = i < 0 ? locks.length : i;
  return { locks: [...locks.slice(0, k), { x: point.x, y: point.y }, ...locks.slice(k)], index: k };
}

// Drop locked points that no longer change the route.
export function pruneLocks(a, b, locks, radius, tol) {
  let keep = locks;
  for (let i = 0; i < keep.length;) {
    const rest = keep.filter((_, k) => k !== i);
    if (distTo(keep[i], flexRoute(a, b, rest, radius)).d <= tol) keep = rest;
    else i += 1;
  }
  return keep;
}

// Points that show handles: the middle of each stretch between ports and locks.
export function midHandles(route, locks) {
  const total = routeLength(route);
  const stops = [0, ...locks.map((l) => distTo(l, route).at), total];
  const at = (s) => {
    let run = 0;
    for (let i = 1; i < route.length; i += 1) {
      const l = len(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y);
      if (run + l >= s) { const t = l ? (s - run) / l : 0; return { x: route[i - 1].x + (route[i].x - route[i - 1].x) * t, y: route[i - 1].y + (route[i].y - route[i - 1].y) * t }; }
      run += l;
    }
    return route[route.length - 1];
  };
  return stops.slice(1).map((s, i) => ({ ...at((s + stops[i]) / 2), i, len: s - stops[i] }));
}
