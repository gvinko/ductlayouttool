import test from 'node:test';
import assert from 'node:assert/strict';
import { DUCTED_RANGES, SPLIT_RANGES } from '../src/data/equipment.js';
import { PAIR_COILS, PIPE_SIZES, pairTubes, cleanOwnUnits, findUnit, unitCoil, unitGroups, unitName } from '../src/lib/equipmentList.js';
import { unitDims } from '../src/data/unitDims.js';

const coil = (name, own) => { const i = unitCoil(name, own); return i == null ? null : PAIR_COILS[i].split(' - ')[0]; };

test('every range says where its figures came from and when they were read', () => {
  [...DUCTED_RANGES, ...SPLIT_RANGES].forEach((r) => {
    assert.ok(r.source.length > 10 && /^\d{4}-\d\d-\d\d$/.test(r.read), r.range);
    r.units.forEach((u) => assert.ok(u.kW > 1 && u.kW < 30, u.indoor));
  });
  const names = [...unitGroups('ducted'), ...unitGroups('split')].flatMap((g) => g.models);
  assert.equal(new Set(names).size, names.length);
});

test('every listed ducted unit has a published size on the plan', () => {
  DUCTED_RANGES.forEach((r) => r.units.forEach((u) => assert.ok(unitDims(unitName(r, u))?.indoor, unitName(r, u))));
});

test('pipe sizes follow the manufacturer, for new names and for names in older drawings', () => {
  assert.equal(coil('Fujitsu ARTH45KHTA 12.5kW'), "3/8'' x 5/8''");
  assert.equal(coil('ARTH45KHTA 12.5kW High static Single Phase R32'), "3/8'' x 5/8''");
  assert.equal(coil('ARTH24KHTA 7.1kW High static Single Phase R32'), "1/4'' x 1/2''");
  assert.equal(coil('Actron Advance CRV15BT / EVV15BS - 14.6kW (3Ph)'), "3/8'' x 3/4''");
});

test('Advance B field pipe outside the roll list does not invent a roll product', () => {
  for (const [n, liquid] of [[19, '3/8'], [22, '1/2'], [25, '1/2']]) {
    const i = unitCoil('ActronAir EVV' + n + 'BS / CRV' + n + 'BT');
    assert.ok(PIPE_SIZES[i]);
    assert.equal(PAIR_COILS[i], undefined);
    assert.deepEqual(pairTubes(i), [liquid + "''", "7/8''"]);
  }
});

test('unknown or unclear pipe sizes come back empty, so the app asks', () => {
  assert.equal(unitCoil('Mitsubishi Electric MSZ-XX99VGKD2 / MUZ-XX99VGD2 9.9kW'), null); // not a listed model: never guessed from a sister range
  assert.equal(PAIR_COILS[unitCoil('Daikin FDYAN125AV1 / RZA125C2V1 12.5kW')].slice(0, 13), "3/8'' x 5/8''"); // read 18 Dec 2026, PCDUAU0126 p. 26
  assert.equal(unitCoil('Choose a model'), null);
  assert.equal(findUnit('FDYAN125AV1'), null, 'two outdoor units suit it');
});

test('the saved order of pair coils never changes: drawings store the position', () => {
  assert.deepEqual(PAIR_COILS.map((c) => c.slice(0, 12)), ["1/4'' x 3/8'", "1/4'' x 1/2'", "1/4'' x 5/8'", "3/8'' x 5/8'", "3/8'' x 3/4'"]);
});

test('a company’s own units come first and bad entries are dropped', () => {
  const own = cleanOwnUnits({ ducted: [{ group: 'Mine', models: ['X1 5kW', '', 'X1 5kW'] }, { models: 'no' }], coils: { 'X1 5kW': 1, bad: 99 } });
  assert.deepEqual(own, { ducted: [{ group: 'Mine', models: ['X1 5kW'] }], split: [], coils: { 'X1 5kW': 1 } });
  assert.equal(unitGroups('ducted', own)[0].group, 'Mine');
  assert.equal(coil('X1 5kW', own), "1/4'' x 1/2''");
  assert.deepEqual(cleanOwnUnits(null), { ducted: [], split: [], coils: {} });
});

test('a pipe pair splits into its two tubes for hard drawn copper', async () => {
  const { PAIR_COILS, pairTubes } = await import('../src/lib/equipmentList.js');
  assert.deepEqual(pairTubes(3), ["3/8''", "5/8''"]);
  PAIR_COILS.forEach((_, i) => assert.equal(pairTubes(i).length, 2));
});

// The 19 sizes that were wrong in the old list, typed from the makers' pages (docs/equipment-sources.md).
const CORRECTED = {
  'Lifefstyle ASTG09KMTC - 2.5kW R32': '1/4 x 3/8',
  'Lifefstyle ASTG12KMTC - 3.5kW R32': '1/4 x 3/8',
  'Lifefstyle ASTH18KMTD - 5kW R32': '1/4 x 1/2',
  'ARTH24KHTA 7.1kW High static Single Phase R32': '1/4 x 1/2',
  'ARTH30KHTA 8.5kW High static Single Phase R32': '3/8 x 5/8',
  'ARTH45KHTA 12.5kW High static Single Phase R32': '3/8 x 5/8',
  'ARTH60KHTA 15.5kW High static Single Phase R32': '3/8 x 5/8',
  'ARTH30KHTA-HP 8.5kW High Static Single Phase (HP) R32': '3/8 x 5/8',
  'ARTH45KHTA-HP 12.5kW High Static Single Phase (HP) R32': '3/8 x 5/8',
  'ARTH60KHTB 16kW High Static Single Phase (HP) R32': '3/8 x 5/8',
  'ARTH45KHTA-3PH 12.5kW High Static 3 Phase R32': '3/8 x 5/8',
  'ARTH60KHTA-3PH 15.5kW High Static 3 Phase R32': '3/8 x 5/8',
  'Fujitsu ARTH24KMTAP 7.1kW Mid Static Slimline Ducted R32': '1/4 x 1/2',
  'Fujitsu ARTH30KMTAP 8.5kW Mid Static Slimline Ducted R32': '3/8 x 5/8',
  'Fujitsu ARTH45KMTAP 12.5kW Mid Static Slimline Ducted R32': '3/8 x 5/8',
  'Actron Advance CRV13BS / EVV13BS - 13.0kW (1Ph)': '3/8 x 3/4',
  'Actron Advance CRV15BS / EVV15BS - 14.6kW (1Ph)': '3/8 x 3/4',
  'Actron Advance CRV13BT / EVV13BS - 13.0kW (3Ph)': '3/8 x 3/4',
  'Actron Advance CRV15BT / EVV15BS - 14.6kW (3Ph)': '3/8 x 3/4',
};

test('old drawings naming any of the 19 wrongly sized units get the maker’s size', () => {
  assert.equal(Object.keys(CORRECTED).length, 19);
  for (const [model, want] of Object.entries(CORRECTED)) assert.equal(coil(model)?.replace(/'/g, ''), want, model);
});

test('pipe sizes read from the Daikin and Mitsubishi table pages on 18 Dec 2026', async () => {
  const { DUCTED_RANGES } = await import('../src/data/equipment.js');
  const pipe = (indoor, outdoor) => DUCTED_RANGES.flatMap((r) => r.units).find((x) => x.indoor === indoor && (!outdoor || x.outdoor === outdoor))?.pipe?.join(' x ');
  // Daikin PCDUAU0126 pp. 24-30
  assert.equal(pipe('FDYAN50AV1'), '1/4 x 1/2');
  assert.equal(pipe('FDYAN85AV1', 'RZA85C2V1'), '3/8 x 5/8');
  assert.equal(pipe('FDYAN125AV1', 'RZA125C2Y1'), '3/8 x 5/8');
  assert.equal(pipe('FDYAN160AV1', 'RZA160C2V1'), '3/8 x 5/8');
  assert.equal(pipe('FBA60BAVMA'), '1/4 x 1/2');
  assert.equal(pipe('FBA125BVMA'), '3/8 x 5/8');
  assert.equal(pipe('FDYBA35AV1'), '1/4 x 3/8');
  assert.equal(pipe('FDYBA71AV1'), '1/4 x 1/2');
  // Mitsubishi DUCTED_BRO_AUG_2026 pp. 26-28
  assert.equal(pipe('PEAD-M60JAAD'), '1/4 x 5/8');
  assert.equal(pipe('PEA-M125GAA'), '3/8 x 5/8');
});

test('split pipe sizes read 18 Dec: Lifestyle p.10-11 and Mitsubishi MSZ-AP spec table', () => {
  const want = {
    ASTH22KMTD: "1/4'' x 1/2''", ASTH24KMTD: "1/4'' x 1/2''", ASTH30KMTD: "3/8'' x 5/8''", ASTH34KMTD: "3/8'' x 5/8''",
    'MSZ-AP25VGKD2': "1/4'' x 3/8''", 'MSZ-AP42VGKD2': "1/4'' x 3/8''", 'MSZ-AP50VGKD2': "1/4'' x 1/2''", 'MSZ-AP80VGKD2': "1/4'' x 1/2''",
  };
  for (const [model, size] of Object.entries(want)) assert.equal(coil(model), size, model);
  for (const r of SPLIT_RANGES) for (const x of r.units) assert.ok(x.pipe, `${x.model} has a pipe size`);
});
