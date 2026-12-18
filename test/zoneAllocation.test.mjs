import test from 'node:test';
import assert from 'node:assert/strict';
import { ownerRoom, zoneAdequacy } from '../src/lib/zoneAirflow.js';
import { explicitFlow, networkAirflow } from '../src/lib/airflow.js';

// Two rooms side by side sharing the wall at x = 100, one in each zone.
const A = { name: 'Bed 1', zone: 'Zone 1', kw: 2, x1: 0, y1: 0, x2: 100, y2: 100 };
const B = { name: 'Bed 2', zone: 'Zone 2', kw: 2, x1: 100, y1: 0, x2: 200, y2: 100 };

test('an outlet on a shared wall counts in one zone only', () => {
  const out = zoneAdequacy([A, B], [{ x: 100, y: 50, lps: 200 }, { x: 150, y: 50, lps: 100 }], 400);
  const total = out.reduce((n, z) => n + z.lps, 0);
  assert.equal(total, 300, 'the 200 L/s outlet must not be counted twice');
  assert.equal(out.reduce((n, z) => n + z.outlets, 0), 2);
});

test('the owner is the room it is strictly inside, then the smaller room, then the first drawn', () => {
  const big = { x1: 0, y1: 0, x2: 300, y2: 300 };
  const small = { x1: 50, y1: 50, x2: 100, y2: 100 };
  assert.equal(ownerRoom({ x: 60, y: 60 }, [big, small]), small);
  assert.equal(ownerRoom({ x: 100, y: 60 }, [big, small]), big, 'on the small room wall but inside the big one');
  assert.equal(ownerRoom({ x: 100, y: 50 }, [A, B]), A);
  assert.equal(ownerRoom({ x: 500, y: 50 }, [A, B]), null);
});

test('a typed 0 L/s outlet supplies nothing; only a blank is filled in', () => {
  assert.equal(explicitFlow(0), 0);
  assert.equal(explicitFlow('0'), 0);
  assert.equal(explicitFlow(''), null);
  assert.equal(explicitFlow(undefined), null);
  assert.ok(Number.isNaN(explicitFlow(-5)));
  const [z] = zoneAdequacy([A], [{ x: 50, y: 50, lps: 0 }], 200);
  assert.equal(z.lps, 0);
  assert.equal(z.status, 'low');
});

test('a zone with no load needs no air and is not reported short', () => {
  const store = { ...B, kw: 0, zone: 'Zone 2' };
  const out = zoneAdequacy([A, store], [{ x: 50, y: 50, lps: 400 }], 400);
  const z2 = out.find((z) => z.zone === 'Zone 2');
  assert.equal(z2.need, 0);
  assert.equal(z2.status, 'good');
});

test('the network keeps a typed 0 and does not give the outlet a room share', () => {
  const items = [
    { id: 'u', type: 'unit' }, { id: 'o1', type: 'out', airflow: 0 }, { id: 'o2', type: 'out' },
  ];
  const sketch = [{ id: 'r', kind: 'smduct', a: { kind: 'port', itemId: 'u' }, b: { kind: 'port', itemId: 'o1' } }];
  const roleOf = (t) => ({ unit: 'unit', out: 'supplyTerm' })[t];
  const res = networkAirflow({ sketch, items, connections: [{ from: { itemId: 'r1' }, to: {} }], joins: [{ a: { itemId: 'o1' }, b: { itemId: 'o2' } }] }, { roleOf, roomLps: () => 150, unitLps: () => 300 });
  assert.deepEqual(res.terminals.get('o1'), { lps: 0, source: 'typed' });
  assert.deepEqual(res.terminals.get('o2'), { lps: 150, source: 'room' });
});
