import test from 'node:test';
import assert from 'node:assert/strict';
import { ductMetres, lengthsByRun } from '../src/lib/cutLengths.js';
import { flexRoute, routeLength } from '../src/lib/flexRoute.js';

test('Auto Layout flex estimate follows the displayed curve and fitting directions', () => {
  const a = { x: 0, y: 0, ux: 0, uy: 1 };
  const b = { x: -120, y: 0, ux: -1, uy: 0 };
  const ppm = 50;
  const sizeMm = 250;
  const route = flexRoute(a, b, [], sizeMm / 1000 * ppm);
  const actualCurve = routeLength(route);
  const estimate = ductMetres(actualCurve / ppm, 0) * ppm;
  const oldManhattanChord = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

  assert.equal(estimate, actualCurve);
  assert.ok(estimate > oldManhattanChord * 2, 'adversarial reversed-port turn should expose chord undercount');
});

test('vertical legs count once and separate runs cannot share stock', () => {
  const lengths = [ductMetres(5.6, 0.4), ductMetres(5.6, 0.5), ductMetres(1, -1)];
  assert.deepEqual(lengthsByRun(lengths, 6), { order: 4, metres: 13.1, joined: 1 });
  assert.equal(ductMetres(3), 3);
});
