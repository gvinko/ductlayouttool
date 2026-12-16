// Plan geometry for BTO / DBTO branch take-offs and supply plenums (fitGeom: 2).
// Everything is in millimetres in the part's own frame, before rotation. The outline and the
// connection points come from the same numbers, so a duct always meets its collar.
// Body lengths are schematic (for layout and clearance), not a fabrication drawing.
import { branchDiameters } from './branchFitting.js';

export const FIT_GEOM = 2;
export const SHAPED_TYPES = new Set(['bto', 'dbto', 'saplenum']);
// Parts that can be mirrored. Others carry lettering or sit on a duct run.
export const FLIP_TYPES = new Set(['bto', 'dbto', 'saplenum', 'reducer']);

export const COLLAR = 70;
const GAP = 25;
const RAD = Math.PI / 180;
const num = (v, lo, hi, dflt) => {
  if (v == null || v === '') return dflt;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.max(lo, Math.min(hi, n)) : dflt;
};

const plenumMatch = (item) => String(item.spec?.size || '2 x 14"').match(/(\d)\s*x\s*(\d+)"/);
const plenumCount = (item) => Number(plenumMatch(item)?.[1]) || 2;
const plenumDia = (item) => ({ 6: 150, 8: 200, 10: 250, 12: 300, 14: 350, 16: 400, 18: 450 }[Number(plenumMatch(item)?.[2])] || 350);

export const isShaped = (item) => item?.fitGeom === FIT_GEOM && SHAPED_TYPES.has(item.type)
  && (item.type !== 'saplenum' || plenumCount(item) <= 3);

// Connection sizes (mm) by port id: the catalogue size, with any custom size typed on the part winning.
// Port ids never change: w = inlet, e = straight through, s = branch, n = second branch.
export function fitSizes(item) {
  const c = item.fit || {};
  if (item.type === 'saplenum') {
    const d = plenumDia(item);
    return Object.fromEntries(Array.from({ length: plenumCount(item) }, (_, i) => [`sa${i + 1}`, num(c[`sa${i + 1}`], 50, 1000, d)]));
  }
  const [w, e, s, n] = branchDiameters(item.type, item.spec?.size);
  return { w: num(c.w, 50, 1000, w), e: num(c.e, 50, 1000, e), s: num(c.s, 50, 1000, s), ...(item.type === 'dbto' ? { n: num(c.n, 50, 1000, n) } : {}) };
}

export const fitAngles = (item) => ({ s: num(item.fit?.angS, 30, 90, 45), n: num(item.fit?.angN, 30, 90, 45) });

const meet = (p, d, q, e) => { // p + t d  ×  q + u e
  const det = d.x * -e.y + e.x * d.y;
  if (Math.abs(det) < 1e-9) return null;
  const t = ((q.x - p.x) * -e.y + e.x * (q.y - p.y)) / det;
  return { x: p.x + d.x * t, y: p.y + d.y * t };
};

function branchShape(item) {
  const z = fitSizes(item);
  const ang = fitAngles(item);
  const R = z.w / 2;
  const sides = ['s', ...(item.type === 'dbto' ? ['n'] : [])].map((id) => {
    const th = ang[id] * RAD;
    return { id, c: z[id], sin: Math.sin(th), cos: Math.cos(th), deg: ang[id] };
  });
  const need = Math.max(...sides.map((b) => b.c / b.sin)) + 2 * (COLLAR + GAP);
  const L = Math.max(need, num(item.fit?.len, 100, 3000, 0));
  const half = (x) => { // main body half width along its length: straight collars, tapered between
    const t = Math.max(0, Math.min(1, (x - COLLAR) / (L - 2 * COLLAR)));
    return R + (z.e / 2 - R) * t;
  };
  const ports = [{ id: 'w', x: 0, y: 0, ang: 180 }, { id: 'e', x: L, y: 0, ang: 0 }];
  const edges = {};
  sides.forEach((b) => {
    const sg = b.id === 's' ? 1 : -1;
    const xb = COLLAR + GAP + b.c / (2 * b.sin) - R * (b.cos / b.sin); // axis crossing
    const t = (Math.max(R, z.e / 2) + GAP) / b.sin + (b.c / 2) * (b.cos / b.sin) + COLLAR;
    const d = { x: b.cos, y: b.sin };
    const at = { x: xb + d.x * t, y: d.y * t };
    const up = { x: -b.sin * (b.c / 2), y: b.cos * (b.c / 2) }; // toward the inlet
    const taperA = { x: COLLAR, y: R };
    const taperD = { x: L - 2 * COLLAR, y: z.e / 2 - R };
    const mouthUp = { x: at.x + up.x, y: at.y + up.y };
    const mouthDn = { x: at.x - up.x, y: at.y - up.y };
    const rootUp = meet(mouthUp, d, taperA, taperD);
    const rootDn = meet(mouthDn, d, taperA, taperD);
    const sgn = (p) => ({ x: p.x, y: p.y * sg });
    edges[b.id] = [rootDn, mouthDn, mouthUp, rootUp].map(sgn);
    ports.push({ id: b.id, x: at.x, y: at.y * sg, ang: sg * b.deg });
  });
  const outline = [
    { x: 0, y: -R }, { x: COLLAR, y: -R },
    ...(edges.n ? [...edges.n].reverse() : []),
    { x: L - COLLAR, y: -half(L - COLLAR) }, { x: L, y: -z.e / 2 },
    { x: L, y: z.e / 2 }, { x: L - COLLAR, y: half(L - COLLAR) },
    ...edges.s,
    { x: COLLAR, y: R }, { x: 0, y: R },
  ];
  return { outline, ports, sizes: z };
}

// Supply plenum: flat flange on the unit. One way tapers to a straight spigot, two way is a triangle
// with an angled spigot on each sloping face, three way adds a flat front with one straight spigot.
function plenumShape(item) {
  const z = fitSizes(item);
  const n = Object.keys(z).length;
  const phi = num(item.fit?.angP, 20, 70, 45) * RAD;
  const sin = Math.sin(phi);
  const cos = Math.cos(phi);
  const flange = num(item.fit?.flange, 200, 3000, 700);
  const skirt = 80;
  if (n === 1) {
    const W = Math.max(flange, z.sa1 + 60);
    const g = (z.sa1 + 60) / 2;
    const y1 = skirt + 220;
    return {
      outline: [{ x: -W / 2, y: 0 }, { x: W / 2, y: 0 }, { x: W / 2, y: skirt }, { x: g, y: y1 }, { x: z.sa1 / 2, y: y1 }, { x: z.sa1 / 2, y: y1 + COLLAR }, { x: -z.sa1 / 2, y: y1 + COLLAR }, { x: -z.sa1 / 2, y: y1 }, { x: -g, y: y1 }, { x: -W / 2, y: skirt }],
      ports: [{ id: 'in', x: 0, y: 0, ang: -90 }, { id: 'sa1', x: 0, y: y1 + COLLAR, ang: 90 }],
      sizes: z,
    };
  }
  const left = z.sa1;
  const right = n === 3 ? z.sa3 : z.sa2;
  const face = Math.max(left, right) + 60;
  const g = n === 3 ? z.sa2 + 60 : 0;
  const W = Math.max(flange, g + 2 * face * cos);
  const run = (W - g) / 2; // plan width of each sloping face
  const f = run / cos;
  const yb = skirt + f * sin;
  const side = (sx, dia) => {
    const mid = { x: sx * (W / 2 - run / 2), y: skirt + (f * sin) / 2 };
    const nrm = { x: sx * sin, y: cos };
    const tan = { x: -sx * cos, y: sin }; // along the face, outer edge toward the front
    const p = (along, out) => ({ x: mid.x + tan.x * along + nrm.x * out, y: mid.y + tan.y * along + nrm.y * out });
    return { port: p(0, COLLAR), ang: sx > 0 ? 90 - phi / RAD : 90 + phi / RAD, pts: [p(-dia / 2, 0), p(-dia / 2, COLLAR), p(dia / 2, COLLAR), p(dia / 2, 0)] };
  };
  const r = side(1, right);
  const l = side(-1, left);
  const front = n === 3 ? [{ x: g / 2, y: yb }, { x: z.sa2 / 2, y: yb }, { x: z.sa2 / 2, y: yb + COLLAR }, { x: -z.sa2 / 2, y: yb + COLLAR }, { x: -z.sa2 / 2, y: yb }, { x: -g / 2, y: yb }] : [{ x: 0, y: yb }];
  return {
    outline: [{ x: -W / 2, y: 0 }, { x: W / 2, y: 0 }, { x: W / 2, y: skirt }, ...r.pts, ...front, ...[...l.pts].reverse(), { x: -W / 2, y: skirt }],
    ports: [{ id: 'in', x: 0, y: 0, ang: -90 }, { id: 'sa1', ...l.port, ang: l.ang },
      ...(n === 3 ? [{ id: 'sa2', x: 0, y: yb + COLLAR, ang: 90 }] : []),
      { id: `sa${n}`, ...r.port, ang: r.ang }],
    sizes: z,
  };
}

const CACHE = new Map();
// Outline and ports with the top-left of the box at 0,0. Branch fittings keep their inlet / through
// centre line on the middle of the box, so cutting one into a duct lands on the duct.
export function fittingShape(item) {
  const key = JSON.stringify([item.type, item.spec?.size, item.fit || 0]);
  if (CACHE.has(key)) return CACHE.get(key);
  const raw = item.type === 'saplenum' ? plenumShape(item) : branchShape(item);
  const xs = raw.outline.map((p) => p.x);
  const ys = raw.outline.map((p) => p.y);
  const x0 = Math.min(...xs);
  const w = Math.max(...xs) - x0;
  const branch = item.type !== 'saplenum';
  const hy = Math.max(...ys.map(Math.abs));
  const y0 = branch ? -hy : Math.min(...ys);
  const d = branch ? 2 * hy : Math.max(...ys) - y0;
  const shape = {
    w, d, sizes: raw.sizes,
    outline: raw.outline.map((p) => ({ x: p.x - x0, y: p.y - y0 })),
    ports: raw.ports.map((p) => ({ ...p, x: p.x - x0, y: p.y - y0 })),
  };
  if (CACHE.size > 400) CACHE.clear();
  CACHE.set(key, shape);
  return shape;
}

const AROUND = ['e', 's', 'w', 'n'];
export const nearestDir = (ang) => AROUND[((Math.round(ang / 90) % 4) + 4) % 4];

export function shapedPorts(item) {
  const s = fittingShape(item);
  return s.ports.map((p) => ({
    id: p.id, fx: p.x / s.w, fy: p.y / s.d, ang: p.ang,
    // The way an angled spigot is filed for old square-route code: branches stay s / n, plenum outlets s.
    dir: item.type === 'saplenum' ? (p.id === 'in' ? 'n' : 's') : ['n', 's', 'e', 'w'].includes(p.id) ? p.id : nearestDir(p.ang),
    ...(item.type === 'saplenum' ? (p.id === 'in' ? { joinOnly: true } : { air: 'supply' }) : {}),
  }));
}

// Mirror a connection point left-right (flipX) and / or top-bottom (flipY) in the part's own frame.
// The id stays with the point, so an inlet is still the inlet after a flip.
const SWAP_X = { e: 'w', w: 'e', n: 'n', s: 's' };
const SWAP_Y = { n: 's', s: 'n', e: 'e', w: 'w' };
export function flipPort(def, flipX, flipY) {
  let p = def;
  if (flipX) p = { ...p, fx: 1 - p.fx, dir: SWAP_X[p.dir], ...(p.ang != null ? { ang: 180 - p.ang } : {}) };
  if (flipY) p = { ...p, fy: 1 - p.fy, dir: SWAP_Y[p.dir], ...(p.ang != null ? { ang: -p.ang } : {}) };
  return p;
}

// Flip as seen on the sheet, whatever angle the part sits at: reflecting a part turned by r is the
// same as reflecting it in its own frame and turning it by -r.
export function flipOnSheet(item, axis) {
  const rot = ((-(item.rot || 0) % 360) + 360) % 360;
  return axis === 'h' ? { ...item, rot, flipX: !item.flipX } : { ...item, rot, flipY: !item.flipY };
}

// Custom fitting collars take the size of the duct already on them. Only ports named in `ids` (or all).
export function matchDuctSizes(item, connections, ids = null) {
  if (!SHAPED_TYPES.has(item.type)) return item;
  const fit = { ...(item.fit || {}) };
  let changed = false;
  connections.forEach((c) => {
    [c.from, c.to].forEach((e) => {
      const size = Number(c.size);
      if (e.itemId !== item.id || !(size > 0) || (ids && !ids.includes(e.portId))) return;
      if (!(e.portId in fitSizes(item))) return;
      if (fitSizes({ ...item, fit })[e.portId] !== size) { fit[e.portId] = size; changed = true; }
    });
  });
  return changed ? { ...item, fit } : item;
}
