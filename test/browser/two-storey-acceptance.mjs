// Double-storey acceptance: a synthetic two-level house, Auto Layout on each level, level switching,
// parts list, checks, then a backup restored into a clean browser (a second computer). Throwaway browser only.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.DP_TEST_URL || 'http://127.0.0.1:18749';
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
const out = process.env.DP_EVIDENCE_DIR || 'acceptance-evidence';
mkdirSync(out, { recursive: true });
const JOB = 'Two storey synthetic';
const PPM = 48;
let passed = 0;
const pass = (m) => { passed += 1; console.log(`PASS ${String(passed).padStart(2, '0')}: ${m}`); };
const browser = await chromium.launch({ headless: true });
const errors = [];

async function session() {
  const ctx = await browser.newContext({ viewport: { width: 1720, height: 1080 }, acceptDownloads: true });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style');
    s.textContent = '[data-sonner-toaster]{pointer-events:none!important;opacity:0!important}[data-sonner-toaster] *{pointer-events:none!important}';
    document.head.appendChild(s);
  }));
  return { ctx, page };
}
const rows = (page) => page.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('ductplanner'); q.onsuccess = () => r(q.result); });
  const all = (t) => new Promise((r) => { const q = db.transaction(t).objectStore(t).getAll(); q.onsuccess = () => r(q.result); });
  const res = { projects: await all('projects'), pages: await all('plan_pages') };
  db.close();
  return res;
});
const seed = (page, name, drawing) => page.evaluate(async ([n, d]) => {
  const db = await new Promise((r) => { const q = indexedDB.open('ductplanner'); q.onsuccess = () => r(q.result); });
  const all = await new Promise((r) => { const q = db.transaction('plan_pages').objectStore('plan_pages').getAll(); q.onsuccess = () => r(q.result); });
  const row = all.find((p) => p.Name === n);
  await new Promise((res, rej) => { const tx = db.transaction('plan_pages', 'readwrite'); tx.objectStore('plan_pages').put({ ...row, drawingJson_c: JSON.stringify(d) }); tx.oncomplete = res; tx.onerror = rej; });
  db.close();
  Object.keys(localStorage).filter((k) => k.startsWith('dp-draft')).forEach((k) => localStorage.removeItem(k));
}, [name, drawing]);
const room = (id, name, zone, x1, y1, w, h, type) => ({ id, kind: 'room', name, zone, x1: 150 + x1 * PPM, y1: 110 + y1 * PPM, x2: 150 + (x1 + w) * PPM, y2: 110 + (y1 + h) * PPM, hl: { type } });
const plan = (rooms) => ({ items: [], connections: [], joins: [], sketch: rooms, scale: { pxPerM: PPM } });
const ground = plan([
  room('g1', 'Family', 'Zone 1', 0, 0, 7, 5.5, 'living'), room('g2', 'Kitchen', 'Zone 1', 7.2, 0, 4.5, 4, 'living'),
  room('g3', 'Lounge', 'Zone 2', 0, 5.7, 5, 4.5, 'living'), room('g4', 'Study', 'Zone 2', 5.2, 5.7, 3.2, 3.2, 'bed'),
  room('g5', 'Hall', 'Zone 2', 8.6, 4.2, 3.1, 6, 'hall'),
]);
const upstairs = plan([
  room('u1', 'Master', 'Zone 3', 0, 0, 4.6, 4.2, 'bed'), room('u2', 'Bed 2', 'Zone 4', 4.8, 0, 3.4, 3.3, 'bed'),
  room('u3', 'Bed 3', 'Zone 4', 8.4, 0, 3.4, 3.3, 'bed'), room('u4', 'Rumpus', 'Zone 3', 0, 4.4, 5, 4.2, 'living'),
  room('u5', 'Landing', 'Zone 4', 5.2, 3.5, 6.6, 1.4, 'hall'),
]);
const inRoom = (i, r) => i.cx >= r.x1 && i.cx <= r.x2 && i.cy >= r.y1 && i.cy <= r.y2;
const levelName = (page) => page.locator('select[aria-label="Floor level"] option:checked').innerText();

const { ctx, page } = await session();
try {
  await page.goto(base);
  await page.getByPlaceholder('Customer name').fill(JOB);
  await page.getByPlaceholder('Suburb').fill('Synthetic');
  await page.getByRole('button', { name: 'New project', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(`^${JOB}`) }).first().waitFor();
  const openJob = async () => {
    await page.goto(base);
    await page.getByRole('button', { name: new RegExp(`^${JOB}`) }).first().click();
    await page.getByRole('button', { name: 'Save drawing', exact: true }).waitFor();
    await page.waitForTimeout(400);
  };
  await openJob();
  const groundName = await levelName(page);
  page.once('dialog', (d) => d.accept('Upstairs'));
  await page.getByLabel('Floor level').selectOption('__add');
  await page.waitForFunction(() => document.querySelector('select[aria-label="Floor level"] option:checked')?.textContent === 'Upstairs');
  await seed(page, groundName, ground);
  await seed(page, 'Upstairs', upstairs);
  pass(`a second level is added from the level menu (${groundName}, Upstairs)`);

  const autoLayout = async () => {
    await page.getByTitle('Heat load by room and an automatic duct layout').click();
    await page.getByRole('button', { name: 'Generate options' }).click();
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Save drawing', exact: true }).click();
    await page.getByText(/Saved ✓|Auto-saved ✓/).first().waitFor();
    await page.waitForTimeout(300);
  };
  const drawingOf = async (name) => JSON.parse((await rows(page)).pages.find((p) => p.Name === name).drawingJson_c);
  const checkLevel = async (name, spec) => {
    const d = await drawingOf(name);
    const outlets = d.items.filter((i) => i.type === 'supply');
    const ids = new Set(d.items.map((i) => i.id));
    assert.ok(d.connections.length > outlets.length);
    assert.ok(d.connections.every((c) => ids.has(c.from.itemId) && ids.has(c.to.itemId)), `${name}: every duct joined at both ends`);
    for (const r of spec.sketch.filter((x) => x.hl.type !== 'hall')) assert.ok(outlets.some((o) => inRoom(o, r)), `${name}: ${r.name} has an outlet`);
    assert.equal(d.items.filter((i) => i.type === 'indoor').length, 1, `${name}: one indoor unit`);
    return d;
  };

  await openJob();
  await page.getByLabel('Floor level').selectOption({ label: groundName });
  await page.waitForFunction((n) => document.querySelector('select[aria-label="Floor level"] option:checked')?.textContent === n, groundName);
  await autoLayout();
  const g = await checkLevel(groundName, ground);
  await page.screenshot({ path: `${out}/two-storey-ground.png` });
  pass(`ground floor: Auto Layout puts an outlet in every room, ${g.connections.length} ducts all joined`);

  await page.getByLabel('Floor level').selectOption({ label: 'Upstairs' });
  await page.waitForFunction(() => document.querySelector('select[aria-label="Floor level"] option:checked')?.textContent === 'Upstairs');
  await page.waitForTimeout(400);
  await autoLayout();
  const u = await checkLevel('Upstairs', upstairs);
  await page.screenshot({ path: `${out}/two-storey-upstairs.png` });
  pass(`upstairs: Auto Layout puts an outlet in every bedroom and the rumpus, ${u.connections.length} ducts all joined`);

  assert.deepEqual(await drawingOf(groundName), g, 'switching levels and laying out upstairs leaves the ground floor untouched');
  assert.notDeepEqual(g.items.map((i) => i.id).sort(), u.items.map((i) => i.id).sort());
  pass('each level keeps its own drawing; working upstairs does not change the ground floor');

  await page.getByRole('button', { name: /^Checks/ }).click();
  await page.locator('[data-zone-air]').waitFor();
  assert.equal(await page.locator('[data-zone-air] [data-status]').count(), 2, 'upstairs shows its own two zones');
  await page.getByRole('button', { name: /^List/ }).click();
  const list = await page.locator('aside').last().innerText();
  assert.match(list, /Flex duct R1\.0/);
  assert.match(list, /m (drawn|incl\. entered drops) over \d+ run/);
  pass('Checks and the parts list cover the level on screen: two upstairs zones, flex counted run by run');

  // Back up, then restore into a clean browser, as on a second computer.
  await page.goto(base);
  await page.getByRole('button', { name: /^Backup/ }).first().click();
  const [zip] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Back up now (zip)' }).click()]);
  const zipPath = `${out}/two-storey-backup.zip`;
  await zip.saveAs(zipPath);
  const before = await rows(page);
  const other = await session();
  await other.page.goto(base);
  await other.page.locator('input[accept=".zip,application/zip"]').first().setInputFiles({ name: 'backup.zip', mimeType: 'application/zip', buffer: readFileSync(zipPath) });
  await other.page.getByText('Backup restored', { exact: true }).waitFor();
  const after = await rows(other.page);
  const pick = (r) => r.pages.map((p) => [p.Name, p.drawingJson_c]).sort();
  assert.deepEqual(pick(after), pick(before), 'both levels come back exactly');
  assert.equal(after.projects.find((p) => p.Name.startsWith(JOB))?.suburb_c ?? 'Synthetic', 'Synthetic');
  await other.page.locator('input[accept=".zip,application/zip"]').first().setInputFiles({ name: 'backup.zip', mimeType: 'application/zip', buffer: readFileSync(zipPath) });
  await other.page.waitForTimeout(2500);
  const again = await rows(other.page);
  assert.equal(again.pages.length, after.pages.length, 'restoring the same backup twice adds nothing');
  await other.ctx.close();
  pass('a backup restored on a clean browser brings back both levels exactly; restoring it again adds nothing');

  assert.deepEqual(errors, []);
  pass('no application errors');
  console.log(`ALL ${passed} TWO-STOREY CHECKS PASSED`);
} catch (e) {
  await page.screenshot({ path: `${out}/two-storey-failure.png` }).catch(() => {});
  throw e;
} finally {
  await ctx.close();
  await browser.close();
}
