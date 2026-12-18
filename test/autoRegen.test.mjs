import test from 'node:test';
import assert from 'node:assert/strict';
import { regenPlan, riskText } from '../src/lib/autoRegen.js';

const it = (id, type, extra = {}) => ({ id, type, auto: true, ...extra });
const c = (id, from, to, extra = {}) => ({ id, from: { itemId: from }, to: { itemId: to }, auto: true, ...extra });
const items = [it('plenum', 'plenum'), it('bto', 'bto'), it('o1', 'supply'), it('o2', 'supply', { pinned: true }), { id: 'mine', type: 'supply' }];

test('an untouched auto layout is replaced with nothing to confirm', () => {
  const r = regenPlan(items, [c('a', 'plenum', 'bto'), c('b', 'bto', 'o1'), c('d', 'bto', 'o2')]);
  assert.deepEqual([...r.oldItems].sort(), ['bto', 'o1', 'plenum']);
  assert.equal(r.riskCount, 0);
  assert.ok(r.oldConns.has('d'), 'the pinned outlet is kept and re-fed, its old duct goes');
});

test('hand-drawn ducts, locked routes and moved fittings are listed, never removed silently', () => {
  const r = regenPlan(
    items.map((i) => (i.id === 'bto' ? { ...i, pinned: true } : i)),
    [c('a', 'plenum', 'bto', { locks: [{ x: 1, y: 2 }] }), c('h', 'bto', 'mine', { auto: undefined }), c('b', 'bto', 'o1')],
  );
  assert.deepEqual(r.atRisk, { ducts: ['h'], locked: ['a'], fittings: ['bto'] });
  assert.equal(r.riskCount, 3);
  assert.equal(riskText(r), '1 duct you drew, 1 duct with locked points, 1 fitting you moved');
});

test('work that does not touch the auto layout is not at risk and not removed', () => {
  const r = regenPlan([...items, { id: 'x', type: 'bto' }], [c('h', 'mine', 'x', { auto: undefined, locks: [{ x: 0, y: 0 }] })]);
  assert.equal(r.riskCount, 0);
  assert.ok(!r.oldConns.has('h') && !r.oldItems.has('x') && !r.oldItems.has('mine'));
});
