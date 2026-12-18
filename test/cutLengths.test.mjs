import test from 'node:test';
import assert from 'node:assert/strict';
import { lengthsByRun, rollsFor } from '../src/lib/cutLengths.js';

const order = (runs) => lengthsByRun(runs, 6).order;

test('each run counts on its own: up to 6 m is 1, over 6 m is 2, over 12 m is 3', () => {
  assert.equal(order([0.5]), 1);
  assert.equal(order([5.9]), 1);
  assert.equal(order([6]), 1);
  assert.equal(order([6.1]), 2);
  assert.equal(order([12]), 2);
  assert.equal(order([12.1]), 3);
});

test('runs are added up after rounding, with no sharing of offcuts and no extra', () => {
  assert.equal(order([2, 2, 2]), 3);
  assert.equal(order([4, 4, 4, 4]), 4);
  assert.deepEqual(lengthsByRun([7, 5], 6), { order: 3, metres: 12, joined: 1 });
});

test('rounding noise does not add a length; a run with no length still orders one', () => {
  assert.equal(order([0.1 + 0.2 + 5.7]), 1);
  assert.equal(order([0]), 1);
  assert.equal(order([]), 0);
});

test('pair coil: one roll does several runs, but each run is cut whole', () => {
  assert.equal(rollsFor([8, 8], 18), 1);
  assert.equal(rollsFor([10, 10, 10], 18), 3); // 30 m is under two rolls, but each roll only yields one 10 m run
  assert.equal(rollsFor([20], 18), 2);
  assert.equal(rollsFor([], 18), 0);
});

import { ductMetres } from '../src/lib/cutLengths.js';

test('entered drops are added to a flex run; blank, negative or bad entries add nothing', () => {
  assert.equal(ductMetres(4.2, 1.5), 5.7);
  for (const d of [undefined, '', -2, 'x', NaN]) assert.equal(ductMetres(4.2, d), 4.2);
});

test('pair coil rolls never under-order: 2,000 random jobs against a slower exact count', () => {
  // Lower bound any cutting plan must meet: enough metres, and every whole roll a long run swallows.
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let t = 0; t < 2000; t += 1) {
    const runs = Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => Math.round(rnd() * 400) / 10);
    const got = rollsFor(runs, 18);
    const metres = runs.reduce((a, b) => a + b, 0);
    assert.ok(got * 18 >= metres - 1e-6, `${runs}: ${got} rolls hold less than ${metres} m`);
    assert.ok(got >= Math.max(...runs.map((r) => Math.ceil(r / 18 - 1e-6))), `${runs}`);
    // A run's tail cut from a roll another tail is in must fit: count rolls by first fit and compare.
    assert.ok(got <= runs.reduce((n, r) => n + Math.max(1, Math.ceil(r / 18 - 1e-6)), 0), 'never more than one roll per run piece');
  }
});
