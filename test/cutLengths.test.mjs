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
