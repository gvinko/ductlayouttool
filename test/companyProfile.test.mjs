import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => { if (v.length > 2_000_000) throw new Error('full'); kept.set(k, v); } };
const { EMPTY_COMPANY, abnValid, cleanCompany, companyIsSet, getCompany, profileFile, readProfileFile, saveCompany, titleBlock } = await import('../src/lib/companyProfile.js');
const { restoreSettings, settingsForBackup } = await import('../src/lib/backupSettings.js');
const { takeoffLink } = await import('../src/lib/wbTakeoff.js');

const LOGO = 'data:image/png;base64,iVBORw0KGgo=';
const acme = { name: 'Acme Air', abn: '51 824 753 556', address: '1 Test St', phone: '02 5550 0000', email: 'a@example.com', logo: LOGO, designer: { name: 'Sam', role: 'Designer', phone: '0400 000 000' }, pdf: { accent: '#3346C2', footer: 'Check on site' } };

test('a new install prints no company at all, rather than somebody else’s', () => {
  assert.equal(companyIsSet(getCompany()), false);
  assert.deepEqual(titleBlock(getCompany()), { logo: '', name: '', lines: [], drawn: null, accent: '#000000', footer: '' });
  assert.deepEqual(cleanCompany(null), cleanCompany(EMPTY_COMPANY));
});

test('the title block prints the details and follows the print choices', () => {
  const t = titleBlock(acme);
  assert.deepEqual(t.lines, ['1 Test St · 02 5550 0000 · a@example.com', 'ABN 51 824 753 556']);
  assert.deepEqual(t.drawn, { name: 'Sam', lines: ['Designer', 'm 0400 000 000'] });
  const off = titleBlock({ ...acme, pdf: { showLogo: false, showAbn: false, showContact: false, showDesigner: false } });
  assert.deepEqual([off.logo, off.lines, off.drawn, off.name], ['', [], null, 'Acme Air']);
});

test('ABN check sum', () => {
  assert.equal(abnValid('51 824 753 556'), true); // the ATO's own
  assert.equal(abnValid('51 824 753 557'), false);
  assert.equal(abnValid('123'), false);
});

test('a company file can carry only plain details: no scripts, web pictures or odd links', () => {
  const c = cleanCompany({ name: { a: 1 }, logo: 'data:image/svg+xml;base64,PHN2Zz4=', takeoffUrl: 'javascript:alert(1)', pdf: { accent: 'red;background:url(x)' }, extra: 'x' });
  assert.deepEqual([c.name, c.logo, c.takeoffUrl, c.pdf.accent, 'extra' in c], ['', '', '', '#000000', false]);
  for (const logo of ['https://x.com/a.png', `data:image/png;base64,${'A'.repeat(500_000)}`]) assert.equal(cleanCompany({ logo }).logo, '');
  for (const takeoffUrl of ['http://x.com', 'https://u:p@x.com', 'nope']) assert.equal(cleanCompany({ takeoffUrl }).takeoffUrl, '');
  assert.throws(() => readProfileFile('{"name":"x"}'), /not a Ductplanner company file/);
  assert.throws(() => readProfileFile('junk'), /not a Ductplanner company file/);
  assert.deepEqual(readProfileFile(profileFile(acme)), cleanCompany(acme));
});

test('backup carries the settings; a restore fills gaps and never replaces', () => {
  kept.set('dp-my-parts', JSON.stringify([{ name: 'Blank off plate', size: '1' }]));
  assert.deepEqual(restoreSettings({ company: acme, myParts: [{ name: 'blank off PLATE', size: '9' }, { name: 'Bracket' }], watchWords: ['fire'] }), ['company details', '1 saved part', 'spec watch words']);
  assert.equal(getCompany().name, 'Acme Air');
  assert.deepEqual(JSON.parse(kept.get('dp-my-parts')), [{ name: 'Blank off plate', size: '1' }, { name: 'Bracket' }]);
  assert.deepEqual(restoreSettings({ company: { name: 'Other' }, watchWords: ['x'] }), []);
  assert.equal(getCompany().name, 'Acme Air');
  assert.equal(settingsForBackup().company.name, 'Acme Air');
  assert.deepEqual(restoreSettings(undefined), []); // a backup made before this existed
});

test('full storage reports the failure and keeps the old details', () => {
  const set = localStorage.setItem;
  localStorage.setItem = () => { throw new Error('full'); };
  assert.equal(saveCompany({ name: 'New' }), false);
  localStorage.setItem = set;
  assert.equal(getCompany().name, 'Acme Air');
});

test('the parts list only goes to the address the company set', () => {
  assert.match(takeoffLink({ a: 1 }, 'https://price.example.com/app'), /^https:\/\/price\.example\.com\/app#wbTakeoff=/);
});

test('no company, person or private address is built into the app', () => {
  const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : [`${dir}/${f.name}`]));
  const banned = /\becho\b(?! -)|gerad|vinko|smeaton|costing sheet\.|9792 ?1200|0418 ?223|workbrain-7pz/i;
  [...files('src'), ...files('public'), ...files('functions'), 'index.html'].filter((f) => /\.(jsx?|css|html|svg|txt|json)$/.test(f))
    .forEach((f) => readFileSync(f, 'utf8').split('\n').forEach((line, i) => assert.ok(!banned.test(line), `${f}:${i + 1} ${line.slice(0, 120)}`)));
});
