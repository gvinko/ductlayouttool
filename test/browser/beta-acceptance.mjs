// Private beta acceptance: company details, printed scale, DXF units, matched Auto Layout sizes in both
// drawing styles, touch, no-signal start and the access gate. Serve a build first (serve.mjs), then run this.
// Needs pdftoppm (poppler) to measure the PDF.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.DP_TEST_URL || 'http://127.0.0.1:18749';
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
const out = process.env.DP_EVIDENCE_DIR || 'acceptance-evidence';
mkdirSync(out, { recursive: true });
const PPM = 48;
let passed = 0;
const pass = (msg) => { passed += 1; console.log(`PASS ${String(passed).padStart(2, '0')}: ${msg}`); };

const browser = await chromium.launch({ headless: true });
const errors = [];
async function session(options) {
  const ctx = await browser.newContext({ acceptDownloads: true, ...options });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.print = () => {};
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '[data-sonner-toaster],[data-sonner-toaster] *{pointer-events:none!important;opacity:0!important}'; document.head.append(s); });
  });
  return { ctx, page };
}
const rows = (page, put) => page.evaluate(async (d) => {
  const db = await new Promise((r) => { const q = indexedDB.open('ductplanner'); q.onsuccess = () => r(q.result); });
  const all = await new Promise((r) => { const q = db.transaction('plan_pages').objectStore('plan_pages').getAll(); q.onsuccess = () => r(q.result); });
  if (d) {
    await new Promise((res, rej) => { const tx = db.transaction('plan_pages', 'readwrite'); tx.objectStore('plan_pages').put({ ...all[0], drawingJson_c: JSON.stringify(d) }); tx.oncomplete = res; tx.onerror = rej; });
    Object.keys(localStorage).filter((k) => k.startsWith('dp-draft')).forEach((k) => localStorage.removeItem(k));
  }
  db.close();
  return JSON.parse(all[0].drawingJson_c || '{}');
}, put);
const base0 = { items: [], connections: [], joins: [], sketch: [], scale: { pxPerM: PPM }, showLabels: true };
async function newJob(page) {
  await page.goto(base);
  await page.getByPlaceholder('Customer name').fill('Beta job');
  await page.getByPlaceholder('Suburb').fill('Test');
  await page.getByRole('button', { name: 'New project', exact: true }).click();
  await openJob(page);
}
async function openJob(page) {
  await page.getByRole('button', { name: /^Beta job/ }).first().click();
  await page.getByRole('button', { name: 'Save drawing', exact: true }).waitFor();
  await page.waitForTimeout(500);
}
const load = async (page, d) => { await page.goto(base); await page.waitForTimeout(300); await rows(page, d); await openJob(page); };
const save = async (page) => { await page.getByRole('button', { name: 'Save drawing', exact: true }).click(); await page.getByText(/Saved ✓|Auto-saved ✓/).first().waitFor(); await page.waitForTimeout(250); return rows(page); };
// A solid red 160 x 60 PNG, drawn by the browser.
const redLogo = (page) => page.evaluate(() => { const c = document.createElement('canvas'); c.width = 160; c.height = 60; const g = c.getContext('2d'); g.fillStyle = '#ff0000'; g.fillRect(0, 0, 160, 60); return c.toDataURL('image/png').split(',')[1]; });

const { ctx, page } = await session({ viewport: { width: 1720, height: 1080 } });
const shot = (name, p = page) => p.screenshot({ path: `${out}/beta-${name}.png` });
// Ask for a PDF the way a person does, then measure it at 10 dots per mm.
async function pdf(name, { paper, scale, button = 'Make PDF' }) {
  const dlg = page.getByRole('dialog').filter({ hasText: 'Plan window on the sheet' });
  await page.getByRole('button', { name: 'Export PDF' }).first().click();
  await dlg.waitFor();
  const selects = dlg.locator('select');
  for (let i = 0; i < await selects.count(); i += 1) {
    const values = await selects.nth(i).locator('option').evaluateAll((o) => o.map((x) => x.value));
    if (values.includes('A3')) await selects.nth(i).selectOption(paper);
    if (values.includes('100')) await selects.nth(i).selectOption(String(scale));
  }
  await dlg.getByRole('button', { name: button }).click();
  await page.waitForTimeout(900);
  const file = `${out}/beta-${name}.pdf`;
  writeFileSync(file, await page.pdf({ printBackground: true, preferCSSPageSize: true }));
  execFileSync('pdftoppm', ['-q', '-r', '254', '-f', '1', '-l', '1', '-png', '-singlefile', file, file.replace('.pdf', '')]);
  return { file, png: file.replace('.pdf', '.png'), text: execFileSync('pdftotext', ['-q', '-layout', file, '-']).toString() };
}
// Size in mm of everything of one colour on a 10 dots/mm picture.
const extent = (png, rgb) => JSON.parse(execFileSync('python3', ['-c', `
import sys,json,numpy as n
from PIL import Image
a=n.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int)
m=(abs(a-n.array(json.loads(sys.argv[2]))).max(axis=2)<40)
y,x=n.where(m)
print(json.dumps([int(x.max()-x.min()+1)/10,int(y.max()-y.min()+1)/10,a.shape[1]/10,a.shape[0]/10] if len(x) else None))`, png, JSON.stringify(rgb)]).toString());

try {
  // ---- Company details ----
  await newJob(page);
  assert.ok(!/echo|gerad|vinko/i.test(await page.locator('body').innerText()));
  await page.goto(base);
  await page.getByRole('button', { name: 'Company details' }).first().click();
  const dlg = page.getByRole('dialog');
  await dlg.getByLabel('Company name').fill('Northside Test Air');
  await dlg.getByLabel('ABN', { exact: true }).first().fill('51824753556');
  await dlg.getByLabel('Address', { exact: true }).fill('1 Sample Street, Testville NSW 2000');
  await dlg.getByLabel('Phone', { exact: true }).fill('02 5550 1234');
  await dlg.getByLabel('Email', { exact: true }).first().fill('office@example.com');
  await dlg.getByLabel('Name', { exact: true }).fill('Sam Tester');
  await dlg.getByLabel(/^Note (under|at)/).fill('Confirm on site before ordering');
  await dlg.getByLabel('Logo picture').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(await redLogo(page), 'base64') });
  await dlg.getByAltText('Company logo').waitFor();
  await shot('01-company');
  await dlg.getByRole('button', { name: 'Save details' }).click();
  await page.reload();
  await page.getByText('Northside Test Air').first().waitFor();
  pass('company details and logo save, and are still there after a reload');

  // ---- Printed scale, both styles ----
  // The plan is a picture with a purple block exactly 10 x 4 m, so the block on the printed page can be measured.
  await page.evaluate(async (ppm) => {
    const c = document.createElement('canvas'); c.width = 20 * ppm; c.height = 12 * ppm;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#ff00ff'; g.fillRect(5 * ppm, 4 * ppm, 10 * ppm, 4 * ppm);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const db = await new Promise((r) => { const q = indexedDB.open('ductplanner'); q.onsuccess = () => r(q.result); });
    const all = await new Promise((r) => { const q = db.transaction('plan_pages').objectStore('plan_pages').getAll(); q.onsuccess = () => r(q.result); });
    await new Promise((res, rej) => {
      const tx = db.transaction(['plan_pages', 'files'], 'readwrite');
      tx.objectStore('files').put({ key: 'scale-plan', name: 'plan.png', type: 'image/png', size: blob.size, blob, addedOn: new Date().toISOString() });
      tx.objectStore('plan_pages').put({ ...all[0], planFile_c: [{ key: 'scale-plan', name: 'plan.png', size: blob.size, type: 'image/png' }] });
      tx.oncomplete = res; tx.onerror = rej;
    });
    db.close();
  }, PPM);
  await page.goto(base);
  await openJob(page);
  // The plan is stretched to the drawing's own width, so read what a metre is from the picture on screen.
  const plan = await page.locator('[data-drawing-canvas] img').first().evaluate((el) => ({ w: el.offsetWidth, h: el.offsetHeight }));
  const ppm = plan.w / 20;
  await load(page, { ...base0, scale: { pxPerM: ppm }, sketch: [{ id: 'r', kind: 'room', name: 'Ten by four', zone: 'Zone 1', x1: 5 * ppm, y1: 4 * ppm, x2: 15 * ppm, y2: 8 * ppm, hl: { type: 'living' } }] });
  const measured = [];
  for (const style of ['clean', 'cad']) {
    await page.evaluate((s) => localStorage.setItem('dp-plan-style', s), style);
    await page.goto(base);
    await openJob(page);
    for (const [paper, scale, sheet] of [['A3', 100, [420, 297]], ['A3', 50, [420, 297]], ['A4', 100, [297, 210]]]) {
      const r = await pdf(`02-${style}-${paper}-${scale}`, { paper, scale });
      const [w, h, pw, ph] = extent(r.png, [255, 0, 255]) || [];
      assert.ok(Math.abs(pw - sheet[0]) < 0.6 && Math.abs(ph - sheet[1]) < 0.6, `${paper} page is ${pw} x ${ph}`);
      const want = [10000 / scale, 4000 / scale];
      measured.push(`${style} ${paper} 1:${scale} ${w} x ${h} mm`);
      assert.ok(Math.abs(w - want[0]) <= 0.5 && Math.abs(h - want[1]) <= 0.5, `${style} 1:${scale} on ${paper}: ${w} x ${h} mm, should be ${want.join(' x ')}`);
      assert.match(r.text, new RegExp(`1:${scale} @ ${paper}`));
      if (style === 'clean' && scale === 100 && paper === 'A3') {
        for (const t of ['Northside Test Air', '1 Sample Street', '02 5550 1234', 'ABN 51 824 753 556', 'Drawn: Sam Tester', 'Confirm on site before ordering']) assert.ok(r.text.includes(t), `PDF has ${t}`);
        assert.ok(!/echo|gerad|vinko/i.test(r.text));
        const logo = extent(r.png, [255, 0, 0]);
        assert.ok(logo && logo[0] > 15, 'logo is printed');
      }
    }
  }
  pass(`a 10 x 4 m block prints to scale: ${measured.join('; ')}`);
  pass('the PDF carries the company’s own logo, name, ABN, contact and note');

  // ---- DXF is full size in millimetres ----
  const [dxf] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Control+Shift+E')]);
  const lines = (await dxf.saveAs(`${out}/beta-export.dxf`), readFileSync(`${out}/beta-export.dxf`, 'utf8')).split(/\r?\n/);
  assert.equal(lines[lines.indexOf('$INSUNITS') + 2].trim(), '4');
  const xs = [];
  for (let i = 0; i < lines.length - 1; i += 2) if (/^\s*1[01]$/.test(lines[i])) xs.push(Math.round(Number(lines[i + 1])));
  assert.ok(xs.some((a) => xs.includes(a + 10000)), 'the 10 m room is 10000 units wide');
  assert.ok(lines.length % 2 === 1 || lines.at(-1) === '', 'group codes come in pairs');
  pass('DXF is in millimetres at full size (10 m room = 10000 units)');

  // ---- Auto Layout: no size mismatch, both styles ----
  const room = (id, name, zone, x, y, w, h, type) => ({ id, kind: 'room', name, zone, x1: 150 + x * PPM, y1: 110 + y * PPM, x2: 150 + (x + w) * PPM, y2: 110 + (y + h) * PPM, hl: { type } });
  // Take the measuring block off the plan so the pictures are readable.
  await page.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('ductplanner'); q.onsuccess = () => r(q.result); });
    const all = await new Promise((r) => { const q = db.transaction('plan_pages').objectStore('plan_pages').getAll(); q.onsuccess = () => r(q.result); });
    await new Promise((res) => { const tx = db.transaction('plan_pages', 'readwrite'); tx.objectStore('plan_pages').put({ ...all[0], planFile_c: [] }); tx.oncomplete = res; });
    db.close();
  });
  const houses = {
    'four bedroom': [room('r1', 'Master', 'Zone 1', 0, 0, 4.5, 4.2, 'bed'), room('r2', 'Bed 2', 'Zone 2', 4.7, 0, 3.5, 3.4, 'bed'), room('r3', 'Bed 3', 'Zone 2', 8.4, 0, 3.5, 3.4, 'bed'), room('r4', 'Bed 4', 'Zone 2', 12.1, 0, 3.6, 3.4, 'bed'), room('r5', 'Hall', 'Zone 2', 4.7, 3.6, 11, 1.3, 'hall'), room('r6', 'Family', 'Zone 3', 7.5, 9.6, 8.2, 5.2, 'living'), room('r7', 'Lounge', 'Zone 4', 0, 9.6, 5, 5.2, 'living')],
    'one zone, no hall': [room('a', 'Living', 'Zone 1', 0, 0, 6, 5, 'living'), room('b', 'Bed 1', 'Zone 1', 6.2, 0, 4, 4, 'bed'), room('c', 'Bed 2', 'Zone 1', 6.2, 4.4, 4, 4, 'bed')],
    'seven zones': Array.from({ length: 7 }, (_, i) => room(`s${i}`, `Room ${i + 1}`, `Zone ${i + 1}`, (i % 4) * 4.4, Math.floor(i / 4) * 6, 4, 4, i % 3 ? 'bed' : 'living')),
  };
  for (const [name, sketch] of Object.entries(houses)) {
    await load(page, { ...base0, sketch });
    await page.getByTitle('Heat load by room and an automatic duct layout').click();
    await page.getByRole('button', { name: 'Generate options' }).click();
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.waitForTimeout(400);
    const d = await save(page);
    assert.ok(d.connections.length > 3);
    for (const style of ['clean', 'cad']) {
      await page.evaluate((s) => localStorage.setItem('dp-plan-style', s), style);
      await page.goto(base);
      await openJob(page);
      const marked = await page.locator('[data-drawing-canvas] svg text').evaluateAll((t) => t.map((x) => x.textContent).filter((x) => x.startsWith('! ')));
      assert.deepEqual(marked, [], `${name} (${style}) has mismatched ducts`);
      const loops = await page.evaluate(() => [...document.querySelectorAll('svg path[stroke="transparent"]')].filter((p) => { const L = p.getTotalLength(); const a = p.getPointAtLength(0); const b = p.getPointAtLength(L); return L > 60 && L / Math.hypot(a.x - b.x, a.y - b.y) > 1.6; }).length);
      assert.equal(loops, 0, `${name} (${style}) has a looped duct`);
      await shot(`03-${name.replace(/\W+/g, '-')}-${style}`);
      assert.deepEqual((await rows(page)).connections, d.connections, 'changing the look does not change the drawing');
    }
  }
  pass('Auto Layout draws three different houses with every duct matching its fittings, in Clean and CAD');

  // ---- Touch ----
  const t = await session({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: false });
  await newJob(t.page);
  await load(t.page, { ...base0, items: [{ id: 'b', type: 'bto', cx: 420, cy: 320, rot: 0, spec: { size: '14 / 12 / 10' }, branchGeometry: 1, fitGeom: 2 }] });
  const partBox = t.page.locator('[data-part=bto]').first();
  await partBox.tap();
  await t.page.getByRole('button', { name: /Flip/ }).first().waitFor();
  const b0 = await partBox.boundingBox();
  const cdp = await t.ctx.newCDPSession(t.page);
  const at = (dx, dy) => [{ x: b0.x + b0.width / 2 + dx, y: b0.y + b0.height / 2 + dy }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0, 0) });
  for (let i = 1; i <= 8; i += 1) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i * 12, i * 8) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await t.page.waitForTimeout(300);
  const moved = (await save(t.page)).items[0];
  assert.ok(moved.cx > 440 && moved.cy > 330, `a finger drag moved it to ${moved.cx}, ${moved.cy}`);
  await shot('04-touch', t.page);
  await t.ctx.close();
  const phone = await session({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await phone.page.goto(base);
  await phone.page.getByRole('button', { name: 'Company details' }).last().tap();
  await phone.page.getByRole('button', { name: 'Save details' }).scrollIntoViewIfNeeded();
  const wide = await phone.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(wide <= 0, `phone page is ${wide}px too wide`);
  await shot('05-phone-company', phone.page);
  await phone.ctx.close();
  pass('a tap selects and a finger drag moves a fitting; company details fit a phone');

  // ---- No signal, then no access ----
  await page.goto(base);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await ctx.setOffline(true);
  await page.goto(base);
  await page.getByRole('button', { name: /^Beta job/ }).first().waitFor();
  await ctx.setOffline(false);
  pass('the app opens with no signal, the way Cloudflare serves it');
  await fetch(`${base}/__gate/on`);
  for (const path of ['/', '/index.html', '/sw.js', '/version.json', '/assets/x.js']) {
    const r = await fetch(base + path, { redirect: 'manual' });
    assert.equal(r.status, 403, path);
    assert.ok(!(await r.text()).includes('LEAKED'));
  }
  await page.goto(base);
  await page.getByText('This beta is invitation only').waitFor();
  await fetch(`${base}/__gate/off`);
  await page.goto(base);
  await page.getByRole('button', { name: /^Beta job/ }).first().waitFor();
  pass('without a sign-in every address is refused, the saved copy does not hide it, and drawings are still there when access returns');

  assert.deepEqual(errors, []);
  pass('no application errors');
  console.log(`ALL ${passed} BETA CHECKS PASSED`);
} catch (e) {
  await fetch(`${base}/__gate/off`).catch(() => {});
  await shot('failure').catch(() => {});
  console.error('page errors:', errors);
  throw e;
} finally {
  await browser.close();
}
