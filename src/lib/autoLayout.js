import { chainOptions, cheapest, madeToSize, plenumFor } from './matchSizes.js';
import { flexRoute, minRadius, routeLength } from './flexRoute.js';
// Automatic ducted layout scenarios.
// Builds FCU (if needed) -> S/A plenum -> zone motors -> BTO chain -> outlets,
// plus a return air grille, from rooms that have a heat load and a zone.
// Everything comes back as normal drawing parts so it can be edited after "Select".

const ROUND_SIZES = [150, 200, 250, 300, 350, 400, 450];
const DUCT_VELOCITY = 4; // m/s in flex runs
const NECK_VELOCITY = 2.5; // m/s through an outlet neck
const RA_FACE_VELOCITY = 2.5;
const RA_FREE_AREA = 0.75;
const MAX_ZONES = 6;

const neckLps = (mm) => (Math.PI * (mm / 1000) ** 2) / 4 * NECK_VELOCITY * 1000;

export function ductMmFor(lps, min = 150) {
  const area = lps / 1000 / DUCT_VELOCITY;
  const dia = Math.sqrt((4 * area) / Math.PI) * 1000;
  return ROUND_SIZES.find((s) => s >= dia && s >= min) || 450;
}

// Zone motors come in these four sizes, the same each side.
const MOTOR_MM = [250, 300, 350, 400];
const RA_SPIGOTS = [350, 400, 450]; // return plenum spigots: 14, 16 and 18 inch
const motorSize = (mm) => `${mm / 25}" (${mm}mm)`;
const motorNeed = (lps) => Math.min(400, ductMmFor(lps, 250));

function raGrilleFor(lps, grilles) {
  const need = lps / 1000 / (RA_FACE_VELOCITY * RA_FREE_AREA);
  const sized = grilles
    .map((g) => {
      const m = g.match(/(\d+)\s*x\s*(\d+)/);
      return m ? { g, area: (Number(m[1]) * Number(m[2])) / 1e6 } : null;
    })
    .filter(Boolean)
    .sort((x, y) => x.area - y.area);
  return (sized.find((s) => s.area >= need) || { g: 'Full Tile' }).g;
}

// Split one room rectangle into n outlet spots along its long side.
function outletSpots(room, n) {
  const w = room.x2 - room.x1;
  const h = room.y2 - room.y1;
  const cx = (room.x1 + room.x2) / 2;
  const cy = (room.y1 + room.y2) / 2;
  return Array.from({ length: n }, (_, i) => (w >= h
    ? { x: room.x1 + (w * (i + 0.5)) / n, y: cy }
    : { x: cx, y: room.y1 + (h * (i + 0.5)) / n }));
}

// Every order of a short list.
function orders(list) {
  if (list.length < 2) return [list];
  return list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest]));
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * rooms: [{ id, name, zone, x1, y1, x2, y2, coolW, type }]  (world units, normalised)
 * opts: { option: 'comfort' | 'economy', fcu, model, unitKw, ppm, ctx }
 * ctx: { newItem(type, spec, at, extra), portInfo(item, portId), itemBox(item), btoStock, raGrilles }
 */
export function buildLayout(rooms, opts) {
  const { ppm } = opts;
  // Rough layouts first, then the best few again with every fitting nudged into place.
  const tries = opts.fcu
    ? ZONE_SPLITS.flatMap((split) => [0, 1].flatMap((far) => [1, 3].map((firm) => ({ split, far, firm }))))
    : unitSpots(rooms, ppm).flatMap((spot) => ZONE_SPLITS.map((split) => ({ spot, split })));
  const rough = [];
  for (const t of tries) {
    const o = layoutOnce(rooms, { ...opts, ...t, rough: true });
    if (o.error) return o;
    rough.push({ t, cost: layoutCost(o, opts) });
  }
  rough.sort((x, y) => x.cost - y.cost);
  rough.splice(MOST);
  // Last resort: move only the fittings on a tight duct and leave the rest where they first landed.
  rough.push(...rough.slice(0, 2).map(({ t }) => ({ t: { ...t, onlyTight: true } })), { t: { ...tries[0], onlyTight: true } });
  let best = null;
  for (const [k, { t }] of rough.entries()) {
    if (k >= FINISH && !best.faults) break; // keep looking only while the best still has a tight or doubled-back duct
    const o = layoutOnce(rooms, { ...opts, ...t });
    const cost = layoutCost(o, opts);
    const faults = tightDucts(o, opts) + supplyPaths(o, opts).filter(doublesBack).length;
    if (!best || faults < best.faults || (faults === best.faults && cost < best.cost)) best = { o, cost, faults };
  }
  return best.o;
}
const FINISH = 3; // always finished
const MOST = 8; // finished at most, plus the last resorts

// Which end of the zone order the plenum's spare zones share a spigot: as they fall, or from the other end.
const ZONE_SPLITS = ['low', 'high'];

// Places to try for a new indoor unit: over the hall and round the middle of the load, each way round.
function unitSpots(rooms, ppm) {
  const used = rooms.filter((r) => r.coolW > 0);
  const total = used.reduce((n, r) => n + r.coolW, 0) || 1;
  const cx = used.reduce((n, r) => n + ((r.x1 + r.x2) / 2) * r.coolW, 0) / total;
  const cy = used.reduce((n, r) => n + ((r.y1 + r.y2) / 2) * r.coolW, 0) / total;
  const hall = rooms.find((r) => r.type === 'hall');
  const at = [{ x: cx, y: cy - 1.5 * ppm }, { x: cx, y: cy + 0.5 * ppm }];
  if (hall) {
    const h = { x: (hall.x1 + hall.x2) / 2, y: (hall.y1 + hall.y2) / 2 };
    const l = dist(h, { x: cx, y: cy }) || 1;
    const u = { x: (cx - h.x) / l, y: (cy - h.y) / l };
    [2.5, 4].forEach((m) => at.push({ x: h.x + u.x * m * ppm, y: h.y + u.y * m * ppm }));
  }
  return at.flatMap((p) => [0, 90, 180, 270].map((rot) => ({ ...p, rot })));
}

/**
 * Every path from the plenum to an outlet, followed through its zone motor and branches.
 * swing: how far the heading strays from end to end, in degrees. A duct that loops swings past 270,
 * even when the loop is made of two gentle ducts either side of a zone motor.
 */
export function supplyPaths({ items, connections }, { keep = [], fcu, ctx, ppm }) {
  const byId = new Map([...keep, ...(fcu ? [fcu] : []), ...items].map((i) => [i.id, i]));
  const from = new Map();
  connections.forEach((c) => { if (c.type !== 'return') from.set(c.from.itemId, [...(from.get(c.from.itemId) || []), c]); });
  const out = [];
  const walk = (itemId, pts, length, seen = []) => {
    if (seen.includes(itemId)) return; // a ring drawn by hand
    const next = from.get(itemId) || [];
    if (!next.length) { if (pts.length) out.push({ itemId, metres: length / ppm, direct: dist(pts[0], pts[pts.length - 1]) / ppm, swing: headingSwing(pts) }); return; }
    next.forEach((c) => {
      const p = ctx.route(c, byId.get(c.from.itemId), byId.get(c.to.itemId)).pts;
      walk(c.to.itemId, [...pts, ...p], length + routeLength(p), [...seen, itemId]);
    });
  };
  items.filter((i) => i.type === 'saplenum').forEach((p) => walk(p.id, [], 0));
  return out;
}

export function headingSwing(pts) {
  let run = 0; let lo = 0; let hi = 0; let last = null;
  for (let i = 1; i < pts.length; i += 1) {
    const dx = pts[i].x - pts[i - 1].x; const dy = pts[i].y - pts[i - 1].y;
    if (Math.abs(dx) + Math.abs(dy) < 1e-6) continue;
    const a = Math.atan2(dy, dx);
    if (last !== null) {
      run += Math.atan2(Math.sin(a - last), Math.cos(a - last));
      lo = Math.min(lo, run); hi = Math.max(hi, run);
    }
    last = a;
  }
  return ((hi - lo) * 180) / Math.PI;
}
const LOOP_SWING = 200;
// Worth telling the designer about: a full loop, or a duct several metres longer than it needs to be.
export const doublesBack = (p) => p.swing > 270 || (p.metres > 2.5 * p.direct && p.metres - p.direct > 4);

// Lower is better: metres of duct, ducts that double back or bend tightly, and ducts lying across each other.
function layoutCost(o, opts) {
  const { ctx, ppm, keep = [], fcu } = opts;
  const byId = new Map([...keep, ...(fcu ? [fcu] : []), ...o.items].map((i) => [i.id, i]));
  const routes = o.connections.map((c) => ({ c, pts: ctx.route(c, byId.get(c.from.itemId), byId.get(c.to.itemId)).pts }));
  const shape = routes.reduce((n, { c, pts }) => n + strain(pts, c.size, ppm), 0);
  const loops = supplyPaths(o, { ...opts }).reduce((n, p) => n + Math.max(0, p.swing - 120) / 15 + (p.swing > LOOP_SWING ? 15 : 0), 0);
  let crossings = 0;
  routes.forEach((a, i) => routes.slice(i + 1).forEach((b) => {
    const ends = new Set([a.c.from.itemId, a.c.to.itemId]);
    if (!ends.has(b.c.from.itemId) && !ends.has(b.c.to.itemId) && crosses(a.pts, b.pts)) crossings += 1;
  }));
  return shape + loops + crossings * 2;
}

function tightDucts(o, { ctx, ppm, keep = [], fcu }) {
  const byId = new Map([...keep, ...(fcu ? [fcu] : []), ...o.items].map((i) => [i.id, i]));
  return o.connections.filter((c) => minRadius(ctx.route(c, byId.get(c.from.itemId), byId.get(c.to.itemId)).pts) < (c.size / 1000) * ppm * 0.95).length;
}

function crosses(a, b) {
  const side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  for (let i = 1; i < a.length; i += 1) for (let j = 1; j < b.length; j += 1) {
    if (side(a[i - 1], a[i], b[j - 1]) * side(a[i - 1], a[i], b[j]) < 0 && side(b[j - 1], b[j], a[i - 1]) * side(b[j - 1], b[j], a[i]) < 0) return true;
  }
  return false;
}

function layoutOnce(rooms, opts) {
  const { option, ppm, ctx, keep = [] } = opts;
  const notes = [];
  const items = [];
  const connections = [];
  const joins = [];
  const id = () => crypto.randomUUID();

  const used = rooms.filter((r) => r.coolW > 0);
  if (!used.length) return { error: 'Add at least one room with a heat load.' };
  const totalW = used.reduce((n, r) => n + r.coolW, 0);

  // 1. Indoor unit — reuse the one on the plan, or drop the chosen model in.
  let fcu = opts.fcu;
  if (!fcu) {
    if (!opts.model) return { error: 'Pick an indoor unit model.' };
    const cx = used.reduce((n, r) => n + ((r.x1 + r.x2) / 2) * r.coolW, 0) / totalW;
    const cy = used.reduce((n, r) => n + ((r.y1 + r.y2) / 2) * r.coolW, 0) / totalW;
    fcu = ctx.newItem('indoor', { model: opts.model }, opts.spot || { x: cx, y: cy - 1.5 * ppm }, { rot: opts.spot?.rot || 0 });
    items.push(fcu);
  }
  const unitKw = opts.unitKw || totalW / 1000;
  const unitLps = Number(fcu.airflow) > 0 ? Number(fcu.airflow) : Math.round(unitKw * 50);

  // 2. Zones — rooms grouped by zone name, kept to what one plenum can feed.
  const zoneMap = new Map();
  used.forEach((r) => {
    const z = r.zone && r.zone !== 'None' ? r.zone : 'Zone 1';
    if (!zoneMap.has(z)) zoneMap.set(z, []);
    zoneMap.get(z).push(r);
  });
  let zones = [...zoneMap.entries()].map(([name, list]) => ({ name, rooms: list }));
  if (zones.length > MAX_ZONES) {
    notes.push(`Only ${MAX_ZONES} zones are laid out automatically — the rest were merged into ${zones[MAX_ZONES - 1].name}.`);
    const extra = zones.slice(MAX_ZONES - 1).flatMap((z) => z.rooms);
    zones = [...zones.slice(0, MAX_ZONES - 1), { name: zones[MAX_ZONES - 1].name, rooms: extra }];
  }
  zones.forEach((z) => {
    z.coolW = z.rooms.reduce((n, r) => n + r.coolW, 0);
    z.lps = (unitLps * z.coolW) / totalW;
  });

  // Outlets the user placed or moved stay where they are and are fed as they stand.
  const within = (r, i) => i.cx >= r.x1 && i.cx <= r.x2 && i.cy >= r.y1 && i.cy <= r.y2;
  const keptOutlets = (r) => keep.filter((i) => i.type === 'supply' && within(r, i));

  // 3. S/A plenum bolted to the FCU supply face.
  const spigots = Math.min(3, zones.length);
  const perSpigot = Array.from({ length: spigots }, () => []);
  const sa = ctx.portInfo(fcu, 'sa');
  const [dx, dy] = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[sa.dir] || [0, 1];
  // Zones side by side in the same order as the spigots, so ducts don't cross each other.
  // Bearing from the spigot face: 0 straight ahead, + one way, - the other, so rooms behind the unit use an outside spigot.
  const centre = (z) => ({ x: z.rooms.reduce((n, r) => n + (r.x1 + r.x2) / 2, 0) / z.rooms.length, y: z.rooms.reduce((n, r) => n + (r.y1 + r.y2) / 2, 0) / z.rooms.length });
  const across = (z) => { const c = centre(z); const vx = c.x - sa.x; const vy = c.y - sa.y; return Math.atan2(vx * dy - vy * dx, vx * dx + vy * dy); };
  zones.sort((a, b) => across(a) - across(b));
  const share = (i) => Math.floor((i * spigots) / zones.length);
  zones.forEach((z, i) => perSpigot[opts.split === 'high' ? spigots - 1 - share(zones.length - 1 - i) : share(i)].push(z));
  const maxSpigotLps = Math.max(...perSpigot.map((g) => g.reduce((n, z) => n + z.lps, 0)));
  const plenumDraft = ctx.newItem('saplenum', { size: plenumFor(Array(spigots).fill(motorNeed(maxSpigotLps))).size }, { x: sa.x, y: sa.y }, { rot: fcu.rot || 0 });
  const pBox = ctx.itemBox(plenumDraft);
  const plenum = { ...plenumDraft, cx: sa.x + (dx * pBox.uh) / 2, cy: sa.y + (dy * pBox.uh) / 2 };
  items.push(plenum);
  joins.push({ id: id(), a: { itemId: fcu.id, portId: 'sa' }, b: { itemId: plenum.id, portId: 'in' } });

  // Two or more return grilles placed by the designer share a return plenum on the back of the unit.
  const keptRas = keep.filter((i) => i.type === 'return');
  let raPlenum = null;
  if (keptRas.length > 1) {
    const mm = RA_SPIGOTS.find((v) => v >= ductMmFor(unitLps / keptRas.length, 350)) || 450;
    const face = ctx.portInfo(fcu, 'ra');
    raPlenum = ctx.newItem('raplenum', { size: `${keptRas.length} x ${mm / 25}"` }, { x: face.x, y: face.y }, { rot: fcu.rot || 0 });
    const b = ctx.itemBox(raPlenum);
    raPlenum.cx = face.x + (face.ux * b.uh) / 2;
    raPlenum.cy = face.y + (face.uy * b.uh) / 2;
    items.push(raPlenum);
    joins.push({ id: id(), a: { itemId: fcu.id, portId: 'ra' }, b: { itemId: raPlenum.id, portId: 'out' } });
    raPlenum.mm = mm;
  }

  // 4. Zone motors: each goes where the duct from its spigot and the duct on to its rooms are short,
  // easy curves, clear of the unit, the plenum and the other motors.
  const shared = zones.length > spigots;
  const outDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const solid = [fcu, plenum, raPlenum].filter(Boolean).map((i) => ({ x: i.cx, y: i.cy, r: ctx.itemBox(i) }));
  const inSolid = (p, pad) => solid.some((b) => Math.abs(p.x - b.x) < b.r.w / 2 + pad && Math.abs(p.y - b.y) < b.r.h / 2 + pad);
  // An outlet never sits on the unit or the plenum: it would hide them and take every tap meant for them.
  // Move it to the nearest clear spot inside its room, if there is one.
  const clearOfUnit = (d, r) => {
    const b = ctx.itemBox(d);
    const pad = Math.max(b.w, b.h) / 2 + 0.2 * ppm;
    if (!inSolid({ x: d.cx, y: d.cy }, pad)) return;
    const inset = Math.max(b.w, b.h) / 2 + 0.1 * ppm;
    const inRoom = (q) => q.x >= r.x1 + inset && q.x <= r.x2 - inset && q.y >= r.y1 + inset && q.y <= r.y2 - inset;
    let best = null;
    for (let m = 0.25; m <= 8 && !best; m += 0.25) {
      for (let a = 0; a < 16; a += 1) {
        const q = { x: d.cx + Math.cos((a * Math.PI) / 8) * m * ppm, y: d.cy + Math.sin((a * Math.PI) / 8) * m * ppm };
        if (inRoom(q) && !inSolid(q, pad)) { best = q; break; }
      }
    }
    if (best) Object.assign(d, { cx: best.x, cy: best.y });
  };
  const placed = [];
  const placeMotor = (z, spigot, size) => {
    const c = centre(z);
    const from = ctx.portInfo(plenum, spigot);
    const served = z.rooms.filter((r) => r.type !== 'hall').map((r) => ({ x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }));
    const radius = (size / 1000) * ppm;
    const reach = (shared ? [1.9, 2.5, 3.2, 4] : [1, 1.4, 1.9, 2.5, 3.2]).map((m) => m + (opts.far ? 0.8 : 0));
    let best = null;
    const face = Math.atan2(from.uy, from.ux);
    for (const m of reach) for (let a = -100; a <= 100; a += 20) {
      const at = { x: from.x + Math.cos(face + (a * Math.PI) / 180) * m * ppm, y: from.y + Math.sin(face + (a * Math.PI) / 180) * m * ppm };
      if (inSolid(at, 0.35 * ppm) || placed.some((p) => dist(p, at) < 0.8 * ppm)) continue;
      for (let deg = 0; deg < 360; deg += 30) {
        const u = { x: Math.cos((deg * Math.PI) / 180), y: Math.sin((deg * Math.PI) / 180) };
        const close = served.reduce((n, p) => n + Math.max(0, 2.6 - dist(p, at) / ppm), 0); // room left for the branch fittings before the outlets
        const d = dist(at, c) || 1;
        const turn = 1 - (u.x * (c.x - at.x) + u.y * (c.y - at.y)) / d; // 0 facing the rooms, 2 facing away
        // The duct is never shorter than a straight line, so skip spots that have already lost.
        if (best && close * 4 + (dist(from, at) / ppm - 0.15) + d / ppm + turn * 2.5 >= best.cost) continue;
        const feed = flexRoute(from, { x: at.x - u.x * 0.15 * ppm, y: at.y - u.y * 0.15 * ppm, ux: -u.x, uy: -u.y }, [], radius);
        const hits = feed.filter((p, k) => k > 2 && inSolid(p, 0.1 * ppm)).length + [0.25, 0.5, 0.75].filter((t) => inSolid({ x: at.x + (c.x - at.x) * t, y: at.y + (c.y - at.y) * t }, 0.15 * ppm)).length;
        const cost = close * 4 + routeLength(feed) / ppm + d / ppm + turn * 2.5 + Math.max(0, 1 - minRadius(feed) / radius) * 12 + hits * 4;
        if (!best || cost < best.cost) best = { cost, at, deg };
      }
    }
    const pick = best || { at: { x: from.x + dx * 1.5 * ppm, y: from.y + dy * 1.5 * ppm }, deg: outDeg };
    placed.push(pick.at);
    return { at: pick.at, rot: (pick.deg + 360) % 360 };
  };
  const link = (fromItem, fromPort, toItem, toPort, size, type = 'flex') => {
    const conn = { id: id(), type, size, flow: true, from: { itemId: fromItem.id, portId: fromPort }, to: { itemId: toItem.id, portId: toPort }, auto: true };
    connections.push(conn);
    return conn;
  };

  // A branch fitting on the way from `feed` to `next`, turned along the trunk with its branch toward `side`.
  const branchSpot = (f, side, next) => {
    const n = { x: next.cx, y: next.cy };
    const len = dist(f, n) || 1;
    const u = { x: (n.x - f.x) / len, y: (n.y - f.y) / len };
    const reach = (side.cx - f.x) * u.x + (side.cy - f.y) * u.y; // how far along the trunk the side outlet sits
    const off = Math.abs(u.x * (side.cy - f.y) - u.y * (side.cx - f.x));
    const along = Math.min(Math.max(reach - off, 0.9 * ppm), Math.max(len - 1.1 * ppm, len * 0.45)); // a 45 degree branch aims straight at it
    const right = u.x * (side.cy - f.y) - u.y * (side.cx - f.x) >= 0; // branch side of the trunk, sheet coordinates
    return { at: { x: f.x + u.x * along, y: f.y + u.y * along }, u, right };
  };
  const placeBranch = (feed, side, next) => {
    const b = branchSpot(ctx.portInfo(feed.item, feed.port), side, next);
    const rot = (((Math.round((Math.atan2(b.u.y, b.u.x) * 1800) / Math.PI) / 10) % 360) + 360) % 360;
    return ctx.newItem('bto', { size: ctx.btoStock[0] }, b.at, { rot, ...(b.right ? {} : { flipY: true }) });
  };

  // Sizes are chosen after everything has its place. A chain holds the parts and ducts that wait for them.
  // legs: one per leaf: the duct into the BTO (feed), the BTO, and the duct to the leaf.
  const useSizes = (chain, pick) => {
    pick.picks.forEach((leaf, k) => {
      const leg = chain.legs[k];
      const bto = pick.btos[k];
      if (bto) {
        leg.bto.spec.size = bto.size;
        if (bto.fit) leg.bto.fit = bto.fit;
        leg.feed.size = k ? pick.btos[k - 1].through : pick.mm;
      }
      leg.duct.size = leaf.mm;
      leaf.use?.(leaf.mm);
    });
    if (pick.custom) notes.push(`${chain.name}: no listed BTO suits those outlet sizes, so it is marked to be made to size.`);
  };

  const outletCap = option === 'economy' ? neckLps(300) : neckLps(250);
  const neckChoices = option === 'economy' ? [200, 250, 300] : [150, 200, 250];
  let outletCount = 0;
  const zoneMotors = [];

  zones.forEach((z) => {
    const spot = placeMotor(z, `sa${perSpigot.findIndex((g) => g.includes(z)) + 1}`, motorNeed(z.lps));
    const motor = ctx.newItem('zone', { size: motorSize(motorNeed(z.lps)), cable: '12m', zone: z.name }, spot.at, { rot: spot.rot });
    items.push(motor);
    zoneMotors.push({ zone: z, motor });

    // Outlets for every room in this zone.
    const outlets = [];
    z.rooms.forEach((r) => {
      if (r.type === 'hall' && z.rooms.length > 1) return; // halls take the return, not supply
      const roomLps = (unitLps * r.coolW) / totalW;
      const kept = keptOutlets(r);
      if (kept.length) {
        const share = roomLps / kept.length;
        kept.forEach((d) => outlets.push({ item: d, lps: share, options: [{ mm: ctx.neckMm(d), cost: 0 }], room: r }));
        outletCount += kept.length;
        if (kept.some((d) => neckLps(ctx.neckMm(d)) < share * 0.9)) notes.push(`${r.name}: the outlets you placed are small for its air — add one or go up a neck size.`);
        return;
      }
      const n = Math.max(1, Math.ceil(roomLps / outletCap));
      const each = roomLps / n;
      const neck = neckChoices.find((mm) => neckLps(mm) >= each) || neckChoices[neckChoices.length - 1];
      outletSpots(r, n).forEach((spot) => {
        const d = ctx.newItem('supply', { neck: `${neck}mm` }, spot);
        clearOfUnit(d, r);
        items.push(d);
        // A bigger neck is fine (quieter); a smaller one is never offered.
        const options = neckChoices.filter((mm) => mm >= neck).map((mm) => ({ mm, cost: (mm - neck) / 30, use: (v) => { d.spec.neck = `${v}mm`; } }));
        outlets.push({ item: d, lps: each, options, room: r });
        outletCount += 1;
      });
    });
    if (!outlets.length) return;

    // Nearest outlet first along a chain of BTOs: branch to an outlet, run on to the next.
    const motorPt = { x: motor.cx, y: motor.cy };
    outlets.sort((a, b) => dist(motorPt, { x: a.item.cx, y: a.item.cy }) - dist(motorPt, { x: b.item.cx, y: b.item.cy }));
    // Up to six outlets: try every order and keep the one with the least duct and the fewest hard turns.
    if (outlets.length > 1 && outlets.length <= 6) {
      const out = ctx.portInfo(motor, 'e');
      const bend = (u, a, b) => { const l = dist(a, b) || 1; return l * (1 + 0.9 * (1 - (u.x * (b.x - a.x) + u.y * (b.y - a.y)) / l)); };
      const cost = (list) => {
        let at = { x: out.x, y: out.y };
        let u = { x: out.ux, y: out.uy };
        let sum = 0;
        list.slice(0, -1).forEach((o, k) => {
          const b = branchSpot(at, o.item, list[k + 1].item);
          sum += bend(u, at, b.at);
          const s45 = Math.SQRT1_2;
          const lean = b.right ? { x: (b.u.x - b.u.y) * s45, y: (b.u.y + b.u.x) * s45 } : { x: (b.u.x + b.u.y) * s45, y: (b.u.y - b.u.x) * s45 };
          sum += bend(lean, b.at, { x: o.item.cx, y: o.item.cy });
          at = b.at;
          u = b.u;
        });
        const last = list[list.length - 1].item;
        return sum + bend(u, at, { x: last.cx, y: last.cy });
      };
      outlets.splice(0, outlets.length, ...orders(outlets).map((l) => ({ l, c: cost(l) })).reduce((a, b) => (b.c < a.c ? b : a)).l);
    }
    let feed = { item: motor, port: 'e' };
    let remaining = outlets.reduce((n, o) => n + o.lps, 0);
    const needs = [];
    const legs = outlets.map((o, k) => {
      needs.push(Math.min(400, ductMmFor(remaining, 200)));
      if (k === outlets.length - 1) return { duct: link(feed.item, feed.port, o.item, 'n', 0) };
      const bto = placeBranch(feed, o.item, outlets[k + 1].item);
      items.push(bto);
      const leg = { bto, feed: link(feed.item, feed.port, bto, 'w', 0), duct: link(bto, 's', o.item, 'n', 0) };
      feed = { item: bto, port: 'e' };
      remaining -= o.lps;
      return leg;
    });
    needs[0] = motorNeed(z.lps); // the trunk is also the zone motor's size
    const leaves = outlets.map((o) => o.options);
    let options = chainOptions(leaves, needs, ctx.btoStock).filter((c) => MOTOR_MM.includes(c.mm) && c.mm >= needs[0]);
    if (!options.length && outlets.length > 1) options = [madeToSize(leaves, needs, ctx.btoStock)];
    const chain = { name: z.name, legs };
    if (!options.length) {
      // One small outlet the user placed: a reducer after the motor brings the duct down to its neck.
      const o = outlets[0];
      const p = ctx.portInfo(motor, 'e');
      const reducer = ctx.newItem('reducer', {}, { x: p.x + p.ux * 0.5 * ppm, y: p.y + p.uy * 0.5 * ppm }, { rot: motor.rot });
      items.push(reducer);
      const stub = legs[0].duct;
      stub.to = { itemId: reducer.id, portId: 'w' };
      stub.size = needs[0];
      link(reducer, 'e', o.item, 'n', o.options[0].mm);
      options = [{ mm: needs[0], cost: 0, btos: [], picks: [], done: true }];
    }
    motor.sizes = options.map((c) => ({ mm: c.mm, cost: c.cost, use: () => { motor.spec.size = motorSize(c.mm); if (!c.done) useSizes(chain, c); } }));
  });

  // 5. Plenum spigots to the zone motors (a BTO splits a spigot shared by two zones).
  const spigotMm = perSpigot.map(() => 350);
  perSpigot.forEach((group, si) => {
    const portId = `sa${si + 1}`;
    const motors = group.map((z) => zoneMotors.find((m) => m.zone === z)?.motor).filter((m) => m?.sizes);
    if (!motors.length) return;
    let feed = { item: plenum, port: portId };
    let left = group.reduce((n, z) => n + z.lps, 0);
    const needs = [];
    const legs = motors.map((m, k) => {
      needs.push(Math.min(400, ductMmFor(left, 250)));
      if (k === motors.length - 1) return { duct: link(feed.item, feed.port, m, 'w', 0) };
      const bto = placeBranch(feed, m, motors[k + 1]);
      items.push(bto);
      const leg = { bto, feed: link(feed.item, feed.port, bto, 'w', 0), duct: link(bto, 's', m, 'w', 0) };
      feed = { item: bto, port: 'e' };
      left -= group[k].lps;
      return leg;
    });
    const leaves = motors.map((m) => m.sizes);
    const pick = cheapest(chainOptions(leaves, needs, ctx.btoStock)) || madeToSize(leaves, needs, ctx.btoStock);
    useSizes({ name: group.map((z) => z.name).join(' and '), legs }, pick);
    spigotMm[si] = pick.mm;
    const lps = group.reduce((n, z) => n + z.lps, 0);
    if (lps / 1000 / ((Math.PI * (pick.mm / 1000) ** 2) / 4) > DUCT_VELOCITY * 1.15) notes.push(`${group.map((z) => z.name).join(' and ')}: ${Math.round(lps)} L/s is a lot for one ${pick.mm} duct. Consider splitting the zone.`);
  });
  zoneMotors.forEach(({ motor }) => { delete motor.sizes; });

  // The plenum takes its spigot sizes from the ducts on it, with its flange still on the unit's supply face.
  const made = plenumFor(spigotMm);
  plenum.spec.size = made.size;
  if (made.fit) plenum.fit = made.fit;
  const fitted = ctx.itemBox(plenum);
  plenum.cx = sa.x + (dx * fitted.uh) / 2;
  plenum.cy = sa.y + (dy * fitted.uh) / 2;

  settle({ items, connections, fixed: [fcu, plenum, ...(raPlenum ? [raPlenum] : []), ...keep], ctx, ppm, rough: opts.rough, onlyTight: opts.onlyTight, firm: opts.firm });

  // 6. Return air: hallway if there is one, else the room nearest the unit.
  const fcuPt = { x: fcu.cx, y: fcu.cy };
  const raRoom = rooms.find((r) => r.type === 'hall')
    || [...used].sort((a, b) => dist({ x: (a.x1 + a.x2) / 2, y: (a.y1 + a.y2) / 2 }, fcuPt) - dist({ x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 }, fcuPt))[0];
  const grille = raGrilleFor(unitLps, ctx.raGrilles);
  const keptRa = keptRas[0];
  const ra = keptRa || ctx.newItem('return', { size: grille, box: 'None' }, { x: (raRoom.x1 + raRoom.x2) / 2, y: (raRoom.y1 + raRoom.y2) / 2 });
  const raMm = ductMmFor(unitLps, 350);
  if (!keptRa) {
    // Clear spot in that room: off the fittings and outlets, under as little supply duct as possible, near the unit.
    const byId = new Map([...keep, ...items, fcu].map((i) => [i.id, i]));
    const ducts = connections.map((c) => ctx.route(c, byId.get(c.from.itemId), byId.get(c.to.itemId)).pts);
    const box = ctx.itemBox(ra);
    const pad = { x: Math.min((raRoom.x2 - raRoom.x1) / 2, box.w / 2 + 0.1 * ppm), y: Math.min((raRoom.y2 - raRoom.y1) / 2, box.h / 2 + 0.1 * ppm) };
    // The spot and the way the grille faces are picked together, by the duct they give back to the unit.
    const raConn = { size: raMm, from: { itemId: ra.id, portId: 'ra1' }, to: { itemId: fcu.id, portId: 'ra' } };
    let spot = null;
    for (let a = 0; a <= 16; a += 1) for (let b = 0; b <= 4; b += 1) {
      const at = { x: raRoom.x1 + pad.x + ((raRoom.x2 - raRoom.x1 - 2 * pad.x) * a) / 16, y: raRoom.y1 + pad.y + ((raRoom.y2 - raRoom.y1 - 2 * pad.y) * b) / 4 };
      const blocked = [fcu, ...items].filter((i, k, all) => all.indexOf(i) === k).filter((i) => { const o = ctx.itemBox(i); return Math.abs(i.cx - at.x) < (Math.max(o.w, o.h) + Math.max(box.w, box.h)) / 2 + 0.1 * ppm && Math.abs(i.cy - at.y) < (Math.max(o.w, o.h) + Math.max(box.w, box.h)) / 2 + 0.1 * ppm; }).length;
      const under = ducts.filter((pts) => pts.some((q) => Math.abs(q.x - at.x) < box.w / 2 + 0.15 * ppm && Math.abs(q.y - at.y) < box.h / 2 + 0.15 * ppm)).length;
      const base = blocked * 50 + under * 8 + dist(at, fcuPt) / ppm;
      if (spot && base >= spot.cost) continue;
      for (const rot of [0, 90, 180, 270]) {
        const bend = strain(ctx.route(raConn, { ...ra, cx: at.x, cy: at.y, rot }, fcu).pts, raMm, ppm);
        if (!spot || base + bend < spot.cost) spot = { cost: base + bend, at, rot };
      }
    }
    ra.cx = spot.at.x;
    ra.cy = spot.at.y;
    ra.rot = spot.rot;
    items.push(ra);
  }
  if (!raPlenum && unitLps / 1000 / ((Math.PI * 0.45 ** 2) / 4) > 5.5) notes.push('Return air is above 5.5 m/s in one 450 duct — consider a second return grille.');
  if (raPlenum) {
    // Pair grilles with spigots so the ducts are shortest and don't cross.
    const { mm } = raPlenum;
    delete raPlenum.mm;
    const run = (g, k) => strain(ctx.route({ size: mm, from: { itemId: g.id, portId: 'ra1' }, to: { itemId: raPlenum.id, portId: `ra${k + 1}` } }, g, raPlenum).pts, mm, ppm);
    const order = keptRas.length <= 5 ? orders(keptRas).map((l) => ({ l, c: l.reduce((n, g, k) => n + run(g, k), 0) })).reduce((a, b) => (b.c < a.c ? b : a)).l : keptRas;
    order.forEach((g, k) => link(g, 'ra1', raPlenum, `ra${k + 1}`, mm, 'return'));
  } else link(ra, 'ra1', fcu, 'ra', raMm, 'return');

  // Use final ports and sizes, including the return. Stock rounding belongs to the takeoff.
  const finalItems = new Map([...keep, ...items, fcu].map(i => [i.id, i]));
  const flexWorld = connections.reduce((total, c) => total + routeLength(
    ctx.route(c, finalItems.get(c.from.itemId), finalItems.get(c.to.itemId)).pts
  ), 0);
  const flexM = Math.ceil(flexWorld / ppm);
  notes.push('Add the zone controller and sensors, then check outlet positions against lights and trusses.');
  return {
    items,
    connections,
    joins,
    summary: {
      option,
      title: option === 'economy' ? 'Fewer, larger outlets' : 'More, smaller outlets',
      zones: zones.length,
      outlets: outletCount,
      btos: items.filter((i) => i.type === 'bto').length,
      flexM,
      unitKw,
      loadKw: totalW / 1000,
      unitLps,
      grille: keptRas.length ? keptRas.map((g) => g.spec?.size).join(' + ') : grille,
      newFcu: !opts.fcu,
      notes,
    },
  };
}

// How bad a duct's shape is: bends tighter than its own diameter, and going the long way round.
function strain(pts, size, ppm, firm = 1) {
  const short = Math.max(0, 0.98 - minRadius(pts) / ((size / 1000) * ppm));
  const len = routeLength(pts);
  const detour = Math.max(0, len / (dist(pts[0], pts[pts.length - 1]) || 1) - 1.3);
  return (short > 0.01 ? (4 + short * 25) * firm : 0) + (detour > 0 ? (2 + detour * 6) * Math.min(1, len / ppm) : 0) + (len / ppm) * 0.6;
}

// With the final sizes known, shift and turn every branch fitting, reducer and zone motor to where its ducts are
// short and easy. All of them, not just the bent ones: a loop can be two gentle ducts. Nothing else moves: not the unit, the plenum or an outlet.
function settle({ items, connections, fixed, ctx, ppm, rough, onlyTight, firm = 1 }) {
  const byId = new Map([...fixed, ...items].map((i) => [i.id, i]));
  const ducts = connections.filter((c) => c.type !== 'return');
  const reachOf = (i) => { const b = ctx.itemBox(i); return Math.max(b.w, b.h) / 2; };
  const strained = (c) => { const pts = ctx.route(c, byId.get(c.from.itemId), byId.get(c.to.itemId)).pts; return strain(pts, c.size, ppm, firm) + (onlyTight ? 0 : Math.max(0, headingSwing(pts) - 60) / 25); };
  const movable = items.filter((i) => ['bto', 'zone', 'reducer'].includes(i.type));
  const clash = (it) => {
    const own = reachOf(it);
    return [...byId.values()].reduce((n, o) => (o === it ? n : n + Math.max(0, (own + reachOf(o)) * 0.8 - dist({ x: it.cx, y: it.cy }, { x: o.cx, y: o.cy })) / ppm), 0);
  };
  const score = (mine, limit = Infinity) => { let n = 0; for (const c of mine) { n += strained(c); if (n >= limit) return Infinity; } return n; };
  const settled = new Set();
  for (let pass = 0; pass < (rough ? 1 : 6); pass += 1) {
    let better = false;
    movable.forEach((it) => {
      const mine = ducts.filter((c) => c.from.itemId === it.id || c.to.itemId === it.id);
      if (settled.has(it.id)) return; // nothing it joins has moved since it was last tried
      settled.add(it.id);
      if (onlyTight && !mine.some((c) => { const pts = ctx.route(c, byId.get(c.from.itemId), byId.get(c.to.itemId)).pts; return strain(pts, c.size, ppm) - (routeLength(pts) / ppm) * 0.6 > 1e-9; })) return;
      const was = { cx: it.cx, cy: it.cy, rot: it.rot };
      let best = { ...was, c: score(mine) + clash(it) * 12 - 0.15 };
      const turns = rough ? [0, 90, 180, 270] : [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
      for (const m of (rough ? [0, 1.2] : [0, 0.3, 0.7, 1.2, 2])) for (let a = 0; a < (m ? 8 : 1); a += 1) {
        it.cx = was.cx + Math.cos((a * Math.PI) / 4) * m * ppm;
        it.cy = was.cy + Math.sin((a * Math.PI) / 4) * m * ppm;
        const hit = clash(it) * 12;
        // Straight lines between the parts are the least this spot can cost: no point trying it if that already loses.
        const least = mine.reduce((n, c) => { const o = byId.get(c.from.itemId === it.id ? c.to.itemId : c.from.itemId); return n + Math.max(0, dist({ x: it.cx, y: it.cy }, { x: o.cx, y: o.cy }) - reachOf(it) - reachOf(o)) * 0.6 / ppm; }, 0);
        if (hit + least >= best.c) continue;
        for (const turn of turns) {
          it.rot = ((was.rot || 0) + turn) % 360;
          const c = score(mine, best.c - hit) + hit;
          if (c < best.c) best = { cx: it.cx, cy: it.cy, rot: it.rot, c };
        }
      }
      Object.assign(it, { cx: best.cx, cy: best.cy, rot: best.rot });
      if (best.cx !== was.cx || best.cy !== was.cy || best.rot !== was.rot) {
        better = true;
        settled.delete(it.id);
        mine.forEach((c) => { settled.delete(c.from.itemId); settled.delete(c.to.itemId); });
      }
    });
    if (!better) return;
  }
}

// Smallest model in a list whose kW covers the load.
export function suggestModel(models, needKw, kwOf) {
  const sized = models.map((m) => ({ m, kw: kwOf(m) })).filter((x) => x.kw > 0).sort((a, b) => a.kw - b.kw);
  return (sized.find((x) => x.kw >= needKw) || sized[sized.length - 1] || {}).m || '';
}
