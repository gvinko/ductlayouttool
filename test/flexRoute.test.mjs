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
