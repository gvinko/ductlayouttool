import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLayout, ductMmFor } from '../src/lib/autoLayout.js';
import { chainOptions, madeToSize, parseBto, plenumFor } from '../src/lib/matchSizes.js';
import { FIT_GEOM, fitSizes, fittingShape, flipPort, isShaped, matchDuctSizes, shapedPorts } from '../src/lib/fittingGeometry.js';
import { flexRoute, minRadius, routeLength } from '../src/lib/flexRoute.js';
import { networkAirflow } from '../src/lib/airflow.js';
import { BTO_STOCK, DBTO_STOCK } from '../src/data/fittingSizes.js';

const PPM = 40;
const mmIn = (s) => Number(String(s).match(/\((\d+)mm\)/)?.[1]);
// The drawing's own port and box rules, for the parts Auto Layout uses.
const SIZE = { indoor: [1250, 490], zone: [350, 300], supply: [300, 300], return: [900, 400], reducer: [300, 300] };
const PORTS = {
  indoor: [{ id: 'ra', fx: 0.5, fy: 0, ang: -90, dir: 'n' }, { id: 'sa', fx: 0.5, fy: 1, ang: 90, dir: 's' }],
  zone: [{ id: 'w', fx: 0, fy: 0.5, ang: 180, dir: 'w' }, { id: 'e', fx: 1, fy: 0.5, ang: 0, dir: 'e' }],
  supply: [{ id: 'n', fx: 0.5, fy: 0, ang: -90, dir: 'n' }],
  return: [{ id: 'ra1', fx: 0.5, fy: 0, ang: -90, dir: 'n' }],
};
PORTS.reducer = PORTS.zone;
const dims = (it) => (isShaped(it) ? [fittingShape(it).w, fittingShape(it).d] : SIZE[it.type]);
const ctx = {
  newItem: (type, spec, at, extra = {}) => ({ id: crypto.randomUUID(), type, cx: at.x, cy: at.y, rot: 0, spec: { ...spec }, ...(['bto', 'saplenum'].includes(type) ? { fitGeom: FIT_GEOM } : {}), ...extra }),
  itemBox: (it) => {
    const [uw, uh] = dims(it).map((v) => (v / 1000) * PPM);
    const a = ((it.rot || 0) * Math.PI) / 180;
    return { uw, uh, w: Math.abs(uw * Math.cos(a)) + Math.abs(uh * Math.sin(a)), h: Math.abs(uw * Math.sin(a)) + Math.abs(uh * Math.cos(a)) };
  },
  portInfo: (it, id) => {
    const def = (isShaped(it) ? shapedPorts(it) : PORTS[it.type]).map((p) => flipPort(p, it.flipX, it.flipY)).find((p) => p.id === id);
    const [uw, uh] = dims(it).map((v) => (v / 1000) * PPM);
    const a = ((it.rot || 0) * Math.PI) / 180;
    const x = (def.fx - 0.5) * uw;
    const y = (def.fy - 0.5) * uh;
    const out = a + (def.ang * Math.PI) / 180;
    const q = ((Math.round((out * 180) / Math.PI / 90) % 4) + 4) % 4;
    return { x: it.cx + x * Math.cos(a) - y * Math.sin(a), y: it.cy + x * Math.sin(a) + y * Math.cos(a), ux: Math.cos(out), uy: Math.sin(out), dir: ['e', 's', 'w', 'n'][q] };
  },
  neckMm: (it) => Number(String(it.spec.neck).match(/\d+/)[0]),
  // A ceiling diffuser is fed from whichever side suits, as in the drawing.
  route: (c, a, b) => {
    const r = (c.size / 1000) * PPM;
    const to = b.type === 'supply' ? [0, 90, 180, 270].map((rot) => ctx.portInfo({ ...b, rot }, 'n')) : [ctx.portInfo(b, c.to.portId)];
    return to.map((q) => flexRoute(ctx.portInfo(a, c.from.portId), q, [], r))
      .map((pts) => ({ pts, cost: routeLength(pts) * (1 + Math.max(0, 1 - minRadius(pts) / r)) })).reduce((x, y) => (y.cost < x.cost ? y : x));
  },
  btoStock: BTO_STOCK,
  raGrilles: ['600 x 400', '900 x 500', '900 x 550', 'Full Tile'],
};
const portMm = (it, id) => (isShaped(it) ? fitSizes(it)[id] : it.type === 'zone' ? mmIn(it.spec.size) : it.type === 'supply' ? ctx.neckMm(it) : null);

// Repeatable random houses.
const seeded = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
function house(rnd, zones, count) {
  let x = 0;
  return Array.from({ length: count }, (_, i) => {
    const w = (2.4 + rnd() * 4) * PPM;
    const row = i % 2;
    const r = { id: `r${i}`, name: `Room ${i}`, zone: `Zone ${(i % zones) + 1}`, type: 'bed', x1: x, x2: x + w, y1: row * 6 * PPM, y2: (row * 6 + 4.5) * PPM, coolW: 700 + rnd() * 4200 };
    if (row) x += w;
    return r;
  });
}

function verify(rooms, opts) {
  const o = buildLayout(rooms, { ppm: PPM, ctx, ...opts });
  assert.ok(!o.error, o.error);
  const by = new Map([...(opts.keep || []), ...(opts.fcu ? [opts.fcu] : []), ...o.items].map((i) => [i.id, i]));
  const metres = o.connections.reduce((n, c) => n + routeLength(ctx.route(c, by.get(c.from.itemId), by.get(c.to.itemId)).pts) / PPM, 0);
  assert.equal(o.summary.flexM, Math.ceil(metres));
  o.connections.forEach((c) => {
    assert.ok(c.size > 0, 'every duct has a size');
    [c.from, c.to].forEach((e) => {
      const want = portMm(by.get(e.itemId), e.portId);
      if (want != null) assert.equal(c.size, want, `${by.get(e.itemId).type} ${e.portId} is ${want} but its duct is ${c.size}`);
    });
  });
  o.items.filter((i) => i.type === 'bto' && !i.fit).forEach((i) => assert.ok(BTO_STOCK.includes(i.spec.size)));
  // Follow the air: each supply duct must be at least the size its own flow needs (400 is the largest motor).
  const down = (id) => o.connections.filter((c) => c.from.itemId === id && c.type !== 'return');
  const flow = (id) => (by.get(id).type === 'supply' ? share.get(id) : down(id).reduce((n, c) => n + flow(c.to.itemId), 0));
  const total = rooms.reduce((n, r) => n + r.coolW, 0);
  const share = new Map();
  rooms.forEach((r) => {
    const outs = [...by.values()].filter((i) => i.type === 'supply' && i.cx >= r.x1 && i.cx <= r.x2 && i.cy >= r.y1 && i.cy <= r.y2);
    outs.forEach((i) => share.set(i.id, (o.summary.unitLps * r.coolW) / total / outs.length));
  });
  o.connections.filter((c) => c.type !== 'return' && by.get(c.to.itemId).type !== 'supply').forEach((c) => {
    assert.ok(c.size >= Math.min(400, ductMmFor(flow(c.to.itemId))), `${c.size} duct carries ${Math.round(flow(c.to.itemId))} L/s`);
  });
  return o;
}

test('Auto Layout: every duct matches both its fittings, in listed sizes, across 80 random houses', () => {
  let customs = 0;
  let btos = 0;
  let ducts = 0;
  let tight = 0;
  let loops = 0;
  for (let i = 1; i <= 20; i += 1) {
    const rnd = seeded(i);
    const rooms = house(rnd, 1 + (i % 8), 1 + Math.floor(rnd() * 11));
    const kw = [7.1, 10, 14, 20][i % 4];
    const fcu = i % 2 ? ctx.newItem('indoor', {}, { x: rnd() * 300, y: 5.2 * PPM }, { rot: [0, 90, 180, 270, 37][i % 5] }) : null;
    ['comfort', 'economy'].forEach((option) => [kw, kw * 0.6].forEach((unitKw) => {
      const o = verify(rooms, { option, unitKw, fcu, model: 'x' });
      const by = new Map([...(fcu ? [fcu] : []), ...o.items].map((x) => [x.id, x]));
o.connections.forEach((c) => {
        const { pts } = ctx.route(c, by.get(c.from.itemId), by.get(c.to.itemId));
        ducts += 1;
        if (minRadius(pts) < (c.size / 1000) * PPM * 0.95) { tight += 1; }
        if (routeLength(pts) > 60 && routeLength(pts) / Math.hypot(pts[0].x - pts.at(-1).x, pts[0].y - pts.at(-1).y) > 1.6) loops += 1;
      });
      btos += o.items.filter((x) => x.type === 'bto').length;
      customs += o.items.filter((x) => x.type === 'bto' && x.fit).length;
    }));
  }
  assert.ok(btos > 100);
  assert.equal(tight, 0, `${tight} of ${ducts} ducts bend tighter than their own diameter`);
  assert.equal(loops, 0, 'no duct goes the long way round');
  assert.equal(customs, 0, 'houses Auto Layout draws by itself never need a made-to-size BTO');
});

test('Auto Layout keeps the neck of an outlet the user placed, even an awkward one', () => {
  for (const neck of [150, 200, 350]) for (const count of [1, 3, 6]) {
    const rooms = house(seeded(7), 2, count);
    const r = rooms[0];
    const kept = ctx.newItem('supply', { neck: `${neck}mm` }, { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 });
    verify(rooms, { option: 'comfort', unitKw: 10, model: 'x', keep: [kept] });
    assert.equal(kept.spec.neck, `${neck}mm`);
  }
});

test('chain sizing only ever goes up, and falls back to made-to-size with ducts untouched', () => {
  const leaf = (mm) => [{ mm, cost: 0 }];
  chainOptions([leaf(250), leaf(250), leaf(250)], [350, 300, 250], BTO_STOCK).forEach((c) => {
    assert.ok(c.mm >= 350);
    const [first, second] = c.btos.map((b) => parseBto(b.size));
    assert.equal(first[1], second[0]);
    assert.ok(second[0] >= 300);
  });
  assert.deepEqual(chainOptions([leaf(350), leaf(150)], [300, 150], BTO_STOCK), []);
  const own = madeToSize([leaf(350), leaf(150)], [300, 150], BTO_STOCK);
  assert.equal(own.custom, true);
  assert.deepEqual(own.btos[0].fit, { w: 350, e: 150, s: 350 });
});

test('plenum: a listed size when the spigots agree, made to suit when they do not', () => {
  assert.deepEqual(plenumFor([350, 350, 350]), { size: '3 x 14" (350mm)' });
  assert.deepEqual(plenumFor([300, 400]), { size: '2 x 16" (400mm)', fit: { sa1: 300 } });
});

test('automatic collar sizing changes the fitting only: ducts and airflow stay as they were', () => {
  const ducts = [{ id: 'a', type: 'flex', size: 300, from: { itemId: 'm', portId: 'e' }, to: { itemId: 'b', portId: 'w' } }, { id: 'c', type: 'flex', size: 200, from: { itemId: 'b', portId: 's' }, to: { itemId: 'o1', portId: 'n' } }, { id: 'd', type: 'flex', size: 250, from: { itemId: 'b', portId: 'e' }, to: { itemId: 'o2', portId: 'n' } }];
  const bto = { id: 'b', type: 'bto', fitGeom: FIT_GEOM, spec: { size: '16 / 14 / 14' }, fit: { auto: true } };
  const items = [{ id: 'm', type: 'zone' }, bto, { id: 'o1', type: 'supply', airflow: 60 }, { id: 'o2', type: 'supply', airflow: 110 }];
  const run = { id: 'r', kind: 'smduct', a: { kind: 'port', itemId: 'u' }, b: { kind: 'port', itemId: 'm' } };
  const air = (list) => { const n = networkAirflow({ sketch: [run], items: [{ id: 'u', type: 'indoor' }, ...list], connections: ducts }, { roleOf: (t) => ({ supply: 'supplyTerm', indoor: 'unit' }[t] || 'fit') }); return JSON.stringify([[...n.terminals], [...n.runs]]); };
  const before = [JSON.stringify(ducts), air(items)];
  const sized = matchDuctSizes(bto, ducts);
  assert.deepEqual(fitSizes(sized), { w: 300, e: 250, s: 200 });
  assert.deepEqual([JSON.stringify(ducts), air(items.map((i) => (i.id === 'b' ? sized : i)))], before);
  assert.match(before[1], /170/);
});

test('listed branch sizes: no repeats, and each one steps down along the trunk', () => {
  [...BTO_STOCK, ...DBTO_STOCK].forEach((s) => { const [i, a, b] = parseBto(s); assert.ok(i >= a && a >= b, s); });
  assert.equal(new Set(BTO_STOCK).size, BTO_STOCK.length);
});

test('Auto Layout copes with awkward houses: L, U, no hall, long and narrow, more zones than motors', () => {
  const R = (id, x, y, w, h, zone) => ({ id, name: id, zone: `Zone ${zone}`, type: 'bed', x1: x * PPM, x2: (x + w) * PPM, y1: y * PPM, y2: (y + h) * PPM, coolW: w * h * 150 });
  const houses = {
    lShape: [R('a', 0, 0, 4, 4, 1), R('b', 4, 0, 3.5, 3.5, 1), R('c', 7.5, 0, 3.5, 3.5, 2), R('d', 7.5, 3.5, 6, 6, 3), R('e', 7.5, 9.5, 6, 4, 3), R('f', 7.5, 13.5, 6, 5, 4)],
    uShape: [R('a', 0, 0, 4, 4, 1), R('b', 0, 4, 4, 4, 1), R('c', 0, 8, 4, 4, 2), R('d', 4, 8, 5, 4, 3), R('e', 9, 8, 4, 4, 4), R('f', 9, 4, 4, 4, 4), R('g', 9, 0, 4, 4, 5)],
    noHall: Array.from({ length: 6 }, (_, i) => R(`r${i}`, (i % 3) * 4, Math.floor(i / 3) * 4, 4, 4, 1 + (i >> 1))),
    narrow: Array.from({ length: 7 }, (_, i) => R(`r${i}`, 0, i * 4, 4.5, 4, 1 + (i % 4))),
    nineZones: Array.from({ length: 9 }, (_, i) => R(`r${i}`, (i % 3) * 4.5, Math.floor(i / 3) * 5.5, 4.5, 4.2, i + 1)),
    tinyAndHuge: [R('a', 0, 0, 1.8, 1.8, 1), R('b', 1.8, 0, 1.6, 1.8, 1), R('c', 0, 3, 11, 8, 2), R('d', 11, 3, 2.5, 2.5, 3)],
  };
  Object.entries(houses).forEach(([name, rooms]) => [null, 0, 90, 37].forEach((rot) => ['comfort', 'economy'].forEach((option) => {
    const mid = { x: Math.max(...rooms.map((r) => r.x2)) / 2, y: Math.max(...rooms.map((r) => r.y2)) / 2 };
    const fcu = rot == null ? null : ctx.newItem('indoor', {}, mid, { rot });
    const o = verify(rooms, { option, unitKw: (rooms.reduce((n, r) => n + r.coolW, 0) / 1000) * 0.85, fcu, model: 'x' });
    const by = new Map([...(fcu ? [fcu] : []), ...o.items].map((i) => [i.id, i]));
    const at = `${name}, unit at ${rot}, ${option}`;
    const outlets = o.items.filter((i) => i.type === 'supply');
    rooms.forEach((r) => assert.ok(outlets.some((i) => i.cx >= r.x1 && i.cx <= r.x2 && i.cy >= r.y1 && i.cy <= r.y2), `${at}: ${r.id} has an outlet`));
    outlets.forEach((i) => assert.ok(o.connections.some((c) => c.to.itemId === i.id), `${at}: every outlet is fed`));
    o.connections.forEach((c) => assert.ok(minRadius(ctx.route(c, by.get(c.from.itemId), by.get(c.to.itemId)).pts) >= (c.size / 1000) * PPM * 0.95, `${at}: no tight bend`));
  })));
});
