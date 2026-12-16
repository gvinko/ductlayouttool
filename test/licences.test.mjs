import test from 'node:test';
import assert from 'node:assert/strict';
import { permitted } from '../tools/licences.mjs';

test('licence rules: either side of OR, both sides of AND, unknown refused', () => {
  assert.equal(permitted('(MIT OR GPL-3.0-or-later)'), true);
  assert.equal(permitted('(MIT AND Zlib)'), true);
  assert.equal(permitted('MIT AND GPL-3.0'), false);
  assert.equal(permitted('SEE LICENSE IN LICENSE'), false);
  assert.equal(permitted(''), false);
});
