import test from 'node:test';
import assert from 'node:assert/strict';
import { assessCapacity, cleanDiversity, designLoad } from '../src/lib/unitSizing.js';
import { suggestModel } from '../src/lib/autoLayout.js';
import { pipeRun } from '../src/lib/pipeRun.js';
import { zoneAdequacy } from '../src/lib/zoneAirflow.js';

test('the Checks tab never calls the unit Auto Layout suggested undersized', () => {
  const kw = { a: 7.1, b: 10, c: 12.5, d: 14, e: 16, f: 20, g: 24 };
  for (const div of [0.7, 0.85, 1]) for (let load = 5; load <= 23; load += 0.1) {
    const pick = suggestModel(Object.keys(kw), designLoad(load, div), (m) => kw[m]);
    assert.notEqual(assessCapacity(kw[pick], load, div).status, 'under');
  }
  assert.equal(assessCapacity(10, 14, 0.85).status, 'under');
  assert.equal(assessCapacity(20, 14, 0.85).status, 'over');
  assert.equal(cleanDiversity('x'), 0.85);
  assert.equal(cleanDiversity(3), 1);
});

test('pipe length includes the vertical part; length and height limits are separate', () => {
  const r = pipeRun({ riseM: 6, maxLen: 50, maxRise: 30 }, 46, 'indoor');
  assert.equal(r.total, 52);
  assert.equal(r.overLen, true);
  assert.equal(r.overRise, false);
  const h = pipeRun({ riseM: 12, maxLen: 50, maxRise: 10 }, 5, 'indoor');
  assert.deepEqual([h.overLen, h.overRise], [false, true]);
});

test('a run is not called verified until the height and the manual limits are entered', () => {
  const r = pipeRun({}, 10, 'splitindoor');
  assert.equal(r.verified, false);
  assert.equal(r.max, 25);
  assert.equal(r.missing.length, 3);
  assert.equal(pipeRun({ riseM: 0, maxLen: 30 }, 10, 'splitindoor').verified, true);
  assert.equal(pipeRun({ riseM: '' }, null, 'indoor').total, null);
});

test('zone airflow: green, amber, red, and a room with no outlet is always red', () => {
  const room = (name, zone, x, kw) => ({ name, zone, kw, x1: x, x2: x + 10, y1: 0, y2: 10 });
  const rooms = [room('Bed', 'Zone 1', 0, 2), room('Living', 'Zone 2', 20, 2), room('Study', 'Zone 2', 40, 0.5)];
  const out = zoneAdequacy(rooms, [{ x: 5, y: 5, lps: 210 }, { x: 25, y: 5, lps: 300 }], 450);
  assert.deepEqual(out.map((z) => [z.zone, z.need, z.status]), [['Zone 1', 200, 'good'], ['Zone 2', 250, 'low']]);
  assert.deepEqual(out[1].unserved, ['Study']);
  assert.equal(zoneAdequacy(rooms.slice(0, 2), [{ x: 5, y: 5, lps: 210 }, { x: 25, y: 5, lps: 210 }], 450)[0].status, 'close');
  assert.equal(zoneAdequacy(rooms, [], 0)[0].status, 'unknown');
});
