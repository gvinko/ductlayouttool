import test from 'node:test';
import assert from 'node:assert/strict';
import { branchDiameters, branchEnvelope, branchCutInSize } from '../src/lib/branchFitting.js';
import { indoorReference } from '../src/data/indoorReferences.js';
test('BTO collar sizes and envelopes grow with the selected nominal sizes', () => {
  assert.deepEqual(branchDiameters('bto', '16 / 14 / 10'), [400,350,250]);
  assert.deepEqual(branchDiameters('dbto', '16 / 10 / 10 / 08'), [400,250,250,200]);
  assert.ok(branchEnvelope('bto', '16 / 14 / 14').w > branchEnvelope('bto', '10 / 08 / 08').w);
});
test('cut-in keeps both trunk diameters and picks the closest branch', () => {
  const options = ['14 / 12 / 10', '12 / 12 / 08', '12 / 12 / 10'];
  assert.equal(branchCutInSize('bto', '14 / 12 / 10', 300, options), '12 / 12 / 10');
  assert.equal(branchCutInSize('bto', '', 350, options), null);
});
test('verified indoor dimensions are model-specific, case insensitive, and independent', () => {
  assert.deepEqual([indoorReference('Fujitsu ARTH36KHTA-HP').h, indoorReference('ARTH36KHTA').w, indoorReference('ARTH36KHTA').d], [400,1050,500]);
  assert.deepEqual(indoorReference('ARTH54KHTA-3PH').supply, [921,304]);
  assert.equal(indoorReference('daikin fdyan71a-c2v').w, 1210);
  assert.equal(indoorReference('ARTH60KHTB'), null);
  assert.equal(indoorReference('FDYAN125AV1'), null);
  assert.equal(indoorReference('ARTH36KHTAX'), null);
  assert.equal(indoorReference(''), null);
});
