import test from 'node:test';
import assert from 'node:assert/strict';
import { flatten, flexRoute, insertLock, midHandles, minRadius, nearestOnRoute, pruneLocks, routeLength } from '../src/lib/flexRoute.js';

const E = { ux: 1, uy: 0 };
const W = { ux: -1, uy: 0 };
const N = { ux: 0, uy: -1 };

test('aligned ports give one dead straight run', () => {
  assert.deepEqual(flexRoute({ x: 0, y: 0, ...E }, { x: 200, y: 0, ...W }, [], 12), [{ x: 0, y: 0 }, { x: 200, y: 0 }]);
  assert.equal(flexRoute({ x: 0, y: 0, ...E }, { x: 200, y: 4, ...W }, [], 12).length, 2); // a few mm out is still straight
});

test('a run leaves and arrives square to its collars and keeps an easy radius', () => {
  const pts = flexRoute({ x: 0, y: 0, ...E }, { x: 200, y: 200, ...N }, [], 15);
  const a = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
  const n = pts.length - 1;
  const b = Math.atan2(pts[n].y - pts[n - 1].y, pts[n].x - pts[n - 1].x);
  assert.ok(Math.abs(a) < 0.2 && Math.abs(b - Math.PI / 2) < 0.2);
  assert.ok(minRadius(pts) >= 15);
  assert.ok(routeLength(pts) < 400 && routeLength(pts) > Math.hypot(200, 200));
});

test('locked points stay put however the ends move', () => {
  const lock = { x: 120, y: 60 };
  for (const y of [0, 40, 160]) {
    const pts = flexRoute({ x: 0, y: 0, ...E }, { x: 260, y, ...W }, [lock], 12);
    assert.ok(nearestOnRoute(lock, pts).d < 1e-6);
  }
});

test('a lock that makes no difference is removed, one that matters is kept', () => {
  const a = { x: 0, y: 0, ...E };
  const b = { x: 200, y: 0, ...W };
  assert.deepEqual(pruneLocks(a, b, [{ x: 100, y: 0.5 }], 12, 2), []);
  assert.deepEqual(pruneLocks(a, b, [{ x: 100, y: 50 }], 12, 2), [{ x: 100, y: 50 }]);
});

test('new locks go in running order; handles sit between them', () => {
  const route = flexRoute({ x: 0, y: 0, ...E }, { x: 300, y: 0, ...W }, [], 12);
  const one = insertLock(route, [], { x: 200, y: 0 }).locks;
  const two = insertLock(route, one, { x: 80, y: 0 });
  assert.deepEqual(two.locks.map((l) => l.x), [80, 200]);
  assert.deepEqual(midHandles(route, two.locks).map((h) => Math.round(h.x)), [40, 140, 250]);
});

test('ports facing away still give a finite route, and flatten stays within tolerance', () => {
  const pts = flexRoute({ x: 0, y: 0, ...W }, { x: 100, y: 10, ...E }, [], 10);
  assert.ok(pts.every((p) => Number.isFinite(p.x + p.y)));
  const f = flatten(pts, 3);
  assert.ok(f.length < pts.length);
  pts.forEach((p) => assert.ok(nearestOnRoute(p, f).d <= 3.01));
  assert.ok(flexRoute({ x: 5, y: 5, ...E }, { x: 5, y: 5, ...W }, [], 10).length >= 1);
});

// The length that is ordered comes from the sampled points. Check it against the true curve: rebuild each
// cubic from four of its points, confirm the rest lie on it, then add it up in 20,000 steps.
function trueLength(p) {
  const n = p.length - 1;
  const ctrl = ['x', 'y'].map((k) => {
    const [a, b, c, d] = [p[0][k], p[n / 3][k], p[(2 * n) / 3][k], p[n][k]];
    const u = 27 * b - 8 * a - d; // 12 c1 + 6 c2
    const v = 27 * c - a - 8 * d; // 6 c1 + 12 c2
    return [a, (2 * u - v) / 18, (2 * v - u) / 18, d];
  });
  const at = (t) => ctrl.map(([a, b, c, d]) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d);
  p.forEach((q, i) => { const [x, y] = at(i / n); assert.ok(Math.hypot(x - q.x, y - q.y) < 1e-6); });
  let sum = 0;
  let was = at(0);
  for (let i = 1; i <= 20000; i += 1) { const now = at(i / 20000); sum += Math.hypot(now[0] - was[0], now[1] - was[1]); was = now; }
  return sum;
}

test('curved duct length follows the curve, within half a percent, in every direction', () => {
  let worst = 0;
  let curved = 0;
  for (let turn = 0; turn < 360; turn += 15) for (const [x, y] of [[200, 200], [300, 60], [80, 250], [-120, 180], [400, -90]]) {
    const r = (turn * Math.PI) / 180;
    const a = { x: 0, y: 0, ...E };
    const b = { x, y, ux: Math.cos(r), uy: Math.sin(r) };
    const pts = flexRoute(a, b, [], 15);
    if (pts.length < 3) continue;
    const real = trueLength(pts);
    const got = routeLength(pts);
    curved += 1;
    assert.ok(got <= real + 1e-6 && got >= Math.hypot(x, y) - 1e-6);
    worst = Math.max(worst, 1 - got / real);
  }
  assert.ok(curved > 100);
  assert.ok(worst < 0.005, `worst error ${(worst * 100).toFixed(2)}%`);
});

test('a duct with a fixed point is the sum of both curves', () => {
  const a = { x: 0, y: 0, ...E };
  const b = { x: 300, y: 200, ...N };
  const pts = flexRoute(a, b, [{ x: 160, y: 30 }], 15);
  const mid = pts.findIndex((q) => q.x === 160 && q.y === 30);
  const real = trueLength(pts.slice(0, mid + 1)) + trueLength(pts.slice(mid));
  assert.ok(Math.abs(routeLength(pts) / real - 1) < 0.005);
});
