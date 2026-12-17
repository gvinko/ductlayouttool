import test from 'node:test';
import assert from 'node:assert/strict';
import { fittingShape, fitSizes, flipOnSheet, flipPort, matchDuctSizes, shapedPorts } from '../src/lib/fittingGeometry.js';
import { rotatePt } from '../src/lib/angle.js';

const part = (type, size, extra = {}) => ({ id: 'p', type, spec: { size }, fitGeom: 2, ...extra });
const port = (item, id) => fittingShape(item).ports.find((p) => p.id === id);
const simple = (pts) => { // no edge crosses another
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 0; i < pts.length; i += 1) for (let j = i + 2; j < pts.length; j += 1) {
    if (i === 0 && j === pts.length - 1) continue;
    const [a, b, c, d] = [pts[i], pts[i + 1], pts[j], pts[(j + 1) % pts.length]];
    if (cross(a, b, c) * cross(a, b, d) < -1e-6 && cross(c, d, a) * cross(c, d, b) < -1e-6) return false;
  }
  return true;
};

test('every catalogue-style branch outline is finite, closed on itself once and holds its ports', () => {
  for (const type of ['bto', 'dbto']) for (const i of [18, 16, 14, 12, 10]) for (const t of [16, 12, 8]) for (const b of [14, 10, 6]) for (const ang of [30, 45, 60, 90]) {
    if (t > i || b > i) continue;
    const s = fittingShape(part(type, [i, t, b, b].slice(0, type === 'bto' ? 3 : 4).join(' / '), { fit: { angS: ang, angN: ang } }));
    assert.ok(s.outline.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
    assert.ok(simple(s.outline), `${type} ${i}/${t}/${b} @${ang}`);
    s.ports.forEach((p) => assert.ok(p.x >= -1e-6 && p.x <= s.w + 1e-6 && p.y >= -1e-6 && p.y <= s.d + 1e-6));
  }
});

test('a BTO tapers from inlet to outlet with an angled branch, inlet and outlet in line', () => {
  const item = part('bto', '16 / 14 / 10');
  assert.equal(port(item, 'w').y, port(item, 'e').y);
  assert.equal(port(item, 'w').y, fittingShape(item).d / 2);
  assert.equal(port(item, 's').ang, 45);
  assert.deepEqual(fitSizes(item), { w: 400, e: 350, s: 250 });
});

test('a DBTO can be asymmetric', () => {
  const item = part('dbto', '16 / 12 / 10 / 8', { fit: { angS: 60, angN: 30 } });
  assert.equal(port(item, 's').ang, 60);
  assert.equal(port(item, 'n').ang, -30);
  const s = fittingShape(item);
  assert.notEqual(Math.round(s.d / 2 - port(item, 'n').y), Math.round(port(item, 's').y - s.d / 2));
});

test('two-way plenum: two angled outlets on a triangle; three-way: one straight and two angled', () => {
  const two = part('saplenum', '2 x 14" (350mm)');
  assert.deepEqual(shapedPorts(two).filter((p) => p.air).map((p) => [p.id, Math.round(p.ang)]), [['sa1', 135], ['sa2', 45]]);
  const three = part('saplenum', '3 x 16" (400mm)');
  assert.deepEqual(shapedPorts(three).filter((p) => p.air).map((p) => [p.id, Math.round(p.ang)]), [['sa1', 135], ['sa2', 90], ['sa3', 45]]);
  for (const p of [two, three]) {
    const s = fittingShape(p);
    assert.ok(simple(s.outline));
    assert.equal(s.ports.find((q) => q.id === 'in').y, 0);
    assert.ok(Math.abs(s.ports.find((q) => q.id === 'in').x - s.w / 2) < 1e-6);
  }
});

test('custom sizes win over the catalogue, are not rounded, and bad values are ignored', () => {
  assert.deepEqual(fitSizes(part('bto', '16 / 14 / 10', { fit: { s: 275, e: '', w: 'abc' } })), { w: 400, e: 350, s: 275 });
  assert.equal(fitSizes(part('saplenum', '2 x 14" (350mm)', { fit: { sa2: 425 } })).sa2, 425);
});

test('flipping is a true mirror at any angle, reverses cleanly, and keeps port identity', () => {
  const at = (item, id) => {
    const s = fittingShape(item);
    const d = flipPort(shapedPorts(item).find((p) => p.id === id), item.flipX, item.flipY);
    const [x, y] = rotatePt((d.fx - 0.5) * s.w, (d.fy - 0.5) * s.d, item.rot || 0);
    const [ux, uy] = rotatePt(Math.cos(d.ang * Math.PI / 180), Math.sin(d.ang * Math.PI / 180), item.rot || 0);
    return [x, y, ux, uy];
  };
  for (const rot of [0, 90, 180, 270, 17.5]) for (const id of ['w', 'e', 's']) {
    const item = part('bto', '16 / 14 / 10', { rot });
    const [x, y, ux, uy] = at(item, id);
    const h = flipOnSheet(item, 'h');
    const v = flipOnSheet(item, 'v');
    at(h, id).forEach((n, i) => assert.ok(Math.abs(n - [-x, y, -ux, uy][i]) < 1e-6));
    at(v, id).forEach((n, i) => assert.ok(Math.abs(n - [x, -y, ux, -uy][i]) < 1e-6));
    at(flipOnSheet(h, 'h'), id).forEach((n, i) => assert.ok(Math.abs(n - [x, y, ux, uy][i]) < 1e-6));
    assert.deepEqual(fitSizes(h), fitSizes(item));
  }
});

test('a custom fitting takes the sizes of the ducts on it and leaves the ducts alone', () => {
  const ducts = [{ size: 300, from: { itemId: 'x', portId: 'e' }, to: { itemId: 'p', portId: 'w' } }, { size: 225, from: { itemId: 'p', portId: 's' }, to: { itemId: 'y', portId: 'n' } }];
  const before = structuredClone(ducts);
  const next = matchDuctSizes(part('bto', '16 / 14 / 10'), ducts);
  assert.deepEqual(fitSizes(next), { w: 300, e: 350, s: 225 });
  assert.deepEqual(ducts, before);
});

test('one outlet remains centred and custom flanges and outlet angles survive saving', () => {
  for (const n of [1,2,3]) {
    const p = JSON.parse(JSON.stringify(part('saplenum', n + ' x 14" (350mm)', { fit: { flange: 1750, angP: 30 } })));
    const s = fittingShape(p);
    assert.ok(simple(s.outline));
    assert.ok(s.w >= 1750);
    const supply = shapedPorts(p).filter(e => e.air);
    assert.equal(supply.length, n);
    if (n === 1) assert.equal(port(p,'sa1').x, s.w / 2);
    assert.deepEqual(supply.map(e=>Math.round(e.ang)), n===1 ? [90] : n===2 ? [120,60] : [120,90,60]);
  }
});
