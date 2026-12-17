import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FLEX_EXTRA, cleanFlexExtra, cutLengths } from '../src/lib/cutLengths.js';

const order = (...a) => cutLengths(...a).order;

test('runs are cut from whole lengths, not from one long total', () => {
  // 4 runs of 4 m add up to 16 m = "3 lengths", but each 6 m length only yields one 4 m run.
  assert.equal(order([4, 4, 4, 4], 6), 4);
  // Offcuts are used where a whole run fits.
  assert.equal(order([4, 2, 4, 2], 6), 2);
  assert.equal(order([3, 3, 3], 6), 2);
});

test('a run longer than the stock length uses full lengths plus one cut, and is counted as joined', () => {
  assert.deepEqual(cutLengths([13], 6), { order: 3, metres: 13, joined: 1 });
  assert.deepEqual(cutLengths([12], 6), { order: 2, metres: 12, joined: 1 });
  assert.equal(order([7, 5], 6), 2);
});

test('the extra per run is added before cutting', () => {
  assert.equal(order([5.8, 5.8], 6), 2);
  assert.equal(order([5.8, 5.8], 6, 0.5), 3); // 6.3 m each: 2 full lengths, and both 0.3 m ends from a third
  assert.equal(cutLengths([1, 2], 6, 0.5).metres, 4);
});

test('never orders less than the total, never more than one length per started 6 m of each run', () => {
  let n = 7;
  const rnd = () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
  for (let k = 0; k < 500; k += 1) {
    const runs = Array.from({ length: 1 + Math.floor(rnd() * 15) }, () => rnd() * 14);
    const { order: q, metres } = cutLengths(runs, 6, 0.5);
    assert.ok(q * 6 >= metres - 1e-6);
    assert.ok(q <= runs.reduce((s, r) => s + Math.ceil((r + 0.5) / 6), 0));
  }
});

test('rounding noise does not add a length, and blank runs still order one', () => {
  assert.equal(order([0.1 + 0.2 + 5.7], 6), 1);
  assert.equal(order([0], 6), 1);
  assert.equal(order([], 6), 0);
});

test('the extra per run is kept sensible; old drawings get the starting value and 0 is allowed', () => {
  assert.equal(cleanFlexExtra(undefined), DEFAULT_FLEX_EXTRA);
  assert.equal(cleanFlexExtra(''), DEFAULT_FLEX_EXTRA);
  assert.equal(cleanFlexExtra('x'), DEFAULT_FLEX_EXTRA);
  assert.equal(cleanFlexExtra(0), 0);
  assert.equal(cleanFlexExtra(-1), 0);
  assert.equal(cleanFlexExtra(50), 5);
});
