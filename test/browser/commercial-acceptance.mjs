// Commercial release acceptance: a realistic four-bedroom house, driven through the real app.
// Serve a build first (node test/browser/serve.mjs dist), then run this. Uses a throwaway browser only.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.DP_TEST_URL || 'http://127.0.0.1:18749';
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
const out = process.env.DP_EVIDENCE_DIR || 'acceptance-evidence';
mkdirSync(out, { recursive: true });
const JOB = 'Acceptance house';
const PPM = 48;
let passed = 0;
const pass = (msg) => { passed += 1; console.log(`PASS ${String(passed).padStart(2, '0')}: ${msg}`); };

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1720, height: 1080 }, acceptDownloads: true });
await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => {
  window.print = () => { window.__printed = true; };
  // Pop-up messages stay up while the pointer rests on them; keep them clear of the test's clicks.
  document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '[data-sonner-toaster]{pointer-events:none!important;opacity:0!important}[data-sonner-toaster] *{pointer-events:none!important}'; document.head.append(s); });
});

const read = () => page.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('ductplanner'); q.onsuccess = () => r(q.result); });
  const rows = await new Promise((r) => { const q = db.transaction('plan_pages').objectStore('plan_pages').getAll(); q.onsuccess = () => r(q.result); });
  db.close();
  return JSON.parse(rows[0].drawingJson_c || '{}');
});
const seed = (d) => page.evaluate(async (drawing) => {
  const db = await new Promise((r) => { const q = indexedDB.open('ductplanner'); q.onsuccess = () => r(q.result); });
  const rows = await new Promise((r) => { const q = db.transaction('plan_pages').objectStore('plan_pages').getAll(); q.onsuccess = () => r(q.result); });
  await new Promise((res, rej) => { const tx = db.transaction('plan_pages', 'readwrite'); tx.objectStore('plan_pages').put({ ...rows[0], drawingJson_c: JSON.stringify(drawing) }); tx.oncomplete = res; tx.onerror = rej; });
  db.close();
  Object.keys(localStorage).filter((k) => k.startsWith('dp-draft')).forEach((k) => localStorage.removeItem(k));
}, d);
const save = async () => {
  await page.getByRole('button', { name: 'Save drawing', exact: true }).click();
  await page.getByText(/Saved ✓|Auto-saved ✓/).first().waitFor();
  await page.waitForTimeout(250);
  return read();
};
const open = async () => {
  await page.goto(base);
  await page.getByRole('button', { name: new RegExp(`^${JOB}`) }).first().click();
  await page.getByRole('button', { name: 'Save drawing', exact: true }).waitFor();
  await page.waitForTimeout(500);
};
const load = async (d) => { await page.goto(base); await page.waitForTimeout(300); await seed(d); await open(); };
const part = (name) => page.getByRole('button', { name, exact: true });
const drag = async (loc, dx, dy) => {
  const b = await loc.boundingBox();
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 6 });
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(150);
};
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const tab = (name) => page.getByRole('button', { name }).first().click();
const base0 = { items: [], connections: [], joins: [], sketch: [], scale: { pxPerM: PPM }, showLabels: true };

try {
  await page.goto(base);
  await page.getByPlaceholder('Customer name').fill(JOB);
  await page.getByPlaceholder('Suburb').fill('Test');
  await page.getByRole('button', { name: 'New project', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(`^${JOB}`) }).first().click();
  await page.getByRole('button', { name: 'Save drawing', exact: true }).waitFor();

  // ---- New parts use the accurate shapes ----
  for (const label of ['BTO', 'DBTO', 'S/A Plenum']) await page.getByRole('button', { name: label, exact: true }).first().click();
  let d = await save();
  assert.deepEqual(d.items.map((i) => i.fitGeom), [2, 2, 2]);
  assert.equal(await page.locator('[data-fitting-plan]').count(), 3);
  pass('new BTO, DBTO and supply plenum are placed with the accurate shapes');

  // ---- A connected BTO: flip, custom size, undo, redo, reopen ----
  const flex = (id, size, f, fp, t, tp, extra = {}) => ({ id, type: 'flex', size, flow: true, from: { itemId: f, portId: fp }, to: { itemId: t, portId: tp }, ...extra });
  const fixture = {
    ...base0,
    items: [
      { id: 'plen', type: 'saplenum', cx: 300, cy: 200, rot: 270, spec: { size: '3 x 16" (400mm)' }, fitGeom: 2 },
      { id: 'b', type: 'bto', cx: 620, cy: 330, rot: 0, spec: { size: '16 / 14 / 10' }, branchGeometry: 1, fitGeom: 2 },
      { id: 'd1', type: 'supply', cx: 980, cy: 330, rot: 0, spec: { neck: '300mm' }, airflow: 180 },
      { id: 'd2', type: 'supply', cx: 840, cy: 560, rot: 0, spec: { neck: '250mm' }, airflow: 120 },
    ],
    connections: [flex('c1', 400, 'plen', 'sa2', 'b', 'w'), flex('c2', 350, 'b', 'e', 'd1', 'n'), flex('c3', 250, 'b', 's', 'd2', 'n')],
  };
  await load(fixture);
  const cleanWidths = () => page.locator('[data-clean-duct]').evaluateAll((groups) => Object.fromEntries(groups.map((g) => [g.dataset.cleanDuct, Number([...g.querySelectorAll('path')].at(-1).getAttribute('stroke-width'))])));
  const widths = await cleanWidths();
  assert.deepEqual(widths, { c1: 400 / 1000 * PPM, c2: 350 / 1000 * PPM, c3: 250 / 1000 * PPM });
  await shot('01-bto-and-plenum');
  const bto = part('BTO1 BTO');
  await bto.click();
  const before = await page.locator('[data-part=bto]').screenshot();
  await page.getByRole('button', { name: 'Flip up / down' }).click();
  await page.waitForTimeout(150);
  await shot('02-bto-flipped');
  assert.notEqual(Buffer.compare(before, await page.locator('[data-part=bto]').screenshot()), 0);
  d = await save();
  assert.equal(d.items.find((i) => i.id === 'b').flipY, true);
  assert.deepEqual(await cleanWidths(), widths, 'flip does not change the matched duct widths');
  assert.deepEqual(d.connections.map((c) => [c.id, c.size, c.from, c.to]), fixture.connections.map((c) => [c.id, c.size, c.from, c.to]));
  assert.deepEqual(d.items.filter((i) => i.type === 'supply').map((i) => i.airflow), [180, 120]);
  pass('flipping keeps every connection, duct size and airflow');
  await page.getByRole('button', { name: 'Flip left / right' }).click();
  d = await save();
  assert.deepEqual([d.items.find((i) => i.id === 'b').flipX, d.items.find((i) => i.id === 'b').flipY], [true, true]);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  d = await save();
  assert.ok(!d.items.find((i) => i.id === 'b').flipX);
  await page.keyboard.press('Control+Shift+z');
  await page.waitForTimeout(200);
  let redo = await save();
  if (!redo.items.find((i) => i.id === 'b').flipX) { await page.keyboard.press('Control+y'); await page.waitForTimeout(200); redo = await save(); }
  assert.equal(redo.items.find((i) => i.id === 'b').flipX, true);
  pass('left-right and up-down flips are independent, and undo / redo follow them');

  await load(fixture);
  await bto.click();
  const panel = page.locator('[data-custom-fitting]');
  await panel.getByLabel('Branch', { exact: true }).fill('275');
  await panel.getByLabel('Branch angle (°)').fill('60');
  d = await save();
  assert.deepEqual(d.items.find((i) => i.id === 'b').fit, { s: 275, angS: 60 });
  assert.equal(d.connections.find((c) => c.id === 'c3').size, 250);
  await panel.getByLabel('Take collar sizes from the ducts on it').check();
  d = await save();
  assert.equal(d.items.find((i) => i.id === 'b').fit.s, 250);
  assert.equal(d.connections.find((c) => c.id === 'c3').size, 250);
  pass('custom sizes and angles save; collars can take the duct size without changing the duct');
  assert.deepEqual(await cleanWidths(), widths, 'Match duct restores the correct drawn collar width');
  const unmatched = { ...fixture, connections: fixture.connections.map((c) => c.id === 'c3' ? { ...c, size: 200 } : c) };
  await load(unmatched);
  assert.equal((await cleanWidths()).c3, 200 / 1000 * PPM, 'a mismatched branch draws at its own duct size, not the collar size; never fake a match');
  const double = { ...fixture, items: fixture.items.map((i) => i.id === 'b' ? { ...i, type: 'dbto', spec: { size: '16 / 14 / 10 / 8' }, flipX: true, flipY: true, rot: 90 } : i), connections: fixture.connections.map((c) => c.id === 'c3' ? { ...c, size: 200, from: { itemId: 'b', portId: 'n' } } : c) };
  await load(double);
  assert.deepEqual(await cleanWidths(), { ...widths, c3: 200 / 1000 * PPM });
  // One size, one width: a run with no BTO on it draws the same as one joined to a BTO.
  await load({ ...fixture, items: [...fixture.items, { id: 'd3', type: 'supply', cx: 200, cy: 560, rot: 0, spec: { neck: '250mm' }, airflow: 120 }], connections: [...fixture.connections, flex('c4', 250, 'plen', 'sa1', 'd3', 'n')] });
  const same = await cleanWidths();
  assert.equal(same.c4, same.c3, 'two 250 ducts draw the same width with or without a BTO');
  pass('matched BTO and DBTO duct widths follow their own size; flipped ports and mismatches stay honest');

  // ---- Routing ----
  await load(fixture);
  const routes = () => page.evaluate(() => [...document.querySelectorAll('svg path[stroke="transparent"]')].map((p) => ({ d: p.getAttribute('d'), n: (p.getAttribute('d').match(/L/g) || []).length })));
  const r0 = await routes();
  assert.equal(r0.length, 3);
  assert.ok(r0.some((r) => r.n === 1), 'the aligned trunk is one straight');
  const bb = await bto.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.down();
  await page.mouse.move(bb.x + bb.width / 2 + 10, bb.y + bb.height / 2 + 70, { steps: 5 });
  const mid = await routes();
  await page.mouse.up();
  assert.notDeepEqual(mid, r0);
  assert.ok(mid.filter((r) => r.n > 1).length >= 2);
  await shot('03-routes-after-drag');
  pass('ducts re-route live while a fitting is dragged; aligned ducts are dead straight');

  await load(fixture);
  const duct = page.locator('svg path[stroke="transparent"]').nth(2);
  const at = await duct.evaluate((p) => { const q = p.getPointAtLength(p.getTotalLength() / 2); const m = p.getScreenCTM(); return { x: q.x * m.a + m.e, y: q.y * m.d + m.f }; });
  await page.mouse.click(at.x, at.y);
  await page.getByLabel('Bend the duct here').first().waitFor();
  await drag(page.getByLabel('Bend the duct here').first(), -70, 60);
  d = await save();
  const lock = d.connections.find((c) => c.id === 'c3').locks;
  assert.equal(lock?.length, 1);
  await shot('04-locked-point');
  await drag(bto, 0, -40);
  d = await save();
  assert.deepEqual(d.connections.find((c) => c.id === 'c3').locks, lock);
  await open();
  d = await save();
  assert.deepEqual(d.connections.find((c) => c.id === 'c3').locks, lock);
  pass('a locked point stays put when the fitting moves, and after save and reopen');

  // ---- Old drawings ----
  const old = { ...fixture, items: fixture.items.map(({ fitGeom, ...i }) => i), connections: fixture.connections.map(({ flow, ...c }) => c) };
  await load(old);
  await shot('05-old-drawing-untouched');
  assert.equal(await page.locator('[data-fitting-plan]').count(), 0);
  d = await save();
  assert.ok(d.connections.every((c) => !c.flow) && d.items.every((i) => !i.fitGeom));
  await bto.click();
  await page.getByRole('button', { name: 'Use the accurate shape' }).click();
  assert.equal(await page.locator('[data-fitting-plan]').count(), 1);
  pass('a drawing saved by the live app opens unchanged; shapes upgrade only when asked');

  // ---- Four-bedroom house, Auto Layout, re-run ----
  const room = (id, name, zone, x1, y1, w, h, type) => ({ id, kind: 'room', name, zone, x1: 150 + x1 * PPM, y1: 110 + y1 * PPM, x2: 150 + (x1 + w) * PPM, y2: 110 + (y1 + h) * PPM, hl: { type } });
  const house = {
    ...base0,
    sketch: [
      room('r1', 'Master', 'Zone 1', 0, 0, 4.5, 4.2, 'bed'), room('r2', 'Bed 2', 'Zone 2', 4.7, 0, 3.5, 3.4, 'bed'), room('r3', 'Bed 3', 'Zone 2', 8.4, 0, 3.5, 3.4, 'bed'), room('r4', 'Bed 4', 'Zone 2', 12.1, 0, 3.6, 3.4, 'bed'),
      room('r5', 'Hall', 'Zone 2', 4.7, 3.6, 11, 1.3, 'hall'), room('r6', 'Family', 'Zone 3', 7.5, 9.6, 8.2, 5.2, 'living'), room('r7', 'Lounge', 'Zone 4', 0, 9.6, 5, 5.2, 'living'),
    ],
  };
  const openAuto = () => page.getByTitle('Heat load by room and an automatic duct layout').click();
  const drawn = { id: 'drawn-unit', type: 'indoor', cx: 510, cy: 410, rot: 90, spec: {} };
  await load({ ...house, items: [drawn] });
  await page.getByLabel('Run material').selectOption('sheet');
  await openAuto();
  await page.getByText('Suggested unit for the design load:', { exact: false }).waitFor();
  const selectUnit = page.getByLabel('Indoor unit to use');
  const selectedModel = await selectUnit.inputValue();
  assert.ok(/kW/i.test(selectedModel));
  await page.getByText('Manual run material selected: Sheet metal.', { exact: false }).waitFor();
  await page.getByRole('button', { name: 'Generate options' }).click();
  await page.getByText('Replaces drawn indoor unit model with', { exact: false }).waitFor();
  await page.getByText('Suggested layout material: Flex · Manual run selection: Sheet metal (Auto Layout generates flex only)', { exact: true }).waitFor();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  d = await save();
  assert.equal(d.items.length, 1, 'cancel must not add parts');
  assert.equal(d.items[0].id, drawn.id);
  assert.ok(!d.items[0].spec.model, 'cancel must not replace the drawn unit');
  await openAuto();
  await page.getByRole('button', { name: 'Generate options' }).click();
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  d = await save();
  const units = d.items.filter((i) => i.type === 'indoor');
  assert.equal(units.length, 1);
  assert.equal(units[0].id, drawn.id);
  assert.deepEqual([units[0].cx, units[0].cy, units[0].rot], [drawn.cx, drawn.cy, drawn.rot]);
  assert.equal(units[0].spec.model, selectedModel);
  assert.ok(d.connections.length && d.connections.every((c) => !c.material && c.flow));
  await openAuto();
  assert.equal(await page.getByLabel('Indoor unit to use').inputValue(), '', 'a modelled unit defaults to keep');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  pass('pre-drawn unit shows recommendation, can select a model without moving or duplicating it, cancel is safe, and material is truthful');
  await load(house);
  await openAuto();
  await page.getByText('Design load', { exact: true }).waitFor();
  await shot('06-auto-layout-dialog');
  await page.getByRole('button', { name: 'Generate options' }).click();
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.waitForTimeout(400);
  await shot('07-auto-layout');
  d = await save();
  const outlets = d.items.filter((i) => i.type === 'supply');
  assert.ok(outlets.length >= 6 && d.connections.length > outlets.length);
  assert.ok(d.connections.every((c) => c.flow && c.auto));
  const ids = new Set(d.items.map((i) => i.id));
  assert.ok(d.connections.every((c) => ids.has(c.from.itemId) && ids.has(c.to.itemId)));
  const grille = d.items.find((i) => i.type === 'return');
  assert.ok(d.items.every((i) => i === grille || Math.hypot(i.cx - grille.cx, i.cy - grille.cy) > 0.6 * PPM), 'the return grille sits clear of every other part');
  // No loops: no duct is much longer than the straight line between its ends.
  const loops = await page.evaluate(() => [...document.querySelectorAll('svg path[stroke="transparent"]')].map((p) => { const L = p.getTotalLength(); const a = p.getPointAtLength(0); const b = p.getPointAtLength(L); return { L, ratio: L / Math.hypot(a.x - b.x, a.y - b.y) }; }).filter((r) => r.ratio > 1.6 && r.L > 60));
  assert.deepEqual(loops, [], 'ducts run without loops');
  pass(`Auto Layout: ${outlets.length} outlets, ${d.connections.length} ducts, every duct joined at both ends`);

  await tab(/^Checks/);
  await page.locator('[data-zone-air]').waitFor();
  const checksText = await page.locator('[data-zone-air]').locator('..').innerText();
  assert.ok(!/Undersized/.test(checksText), 'Checks must not reject the unit Auto Layout picked');
  assert.ok(!/bends tighter/.test(checksText), 'Auto Layout must not draw a kinked duct');
  assert.equal(await page.locator('[data-zone-air] [data-status]').count(), 4);
  await shot('08-checks-zone-air');
  pass('Checks agrees with the suggested unit and shows air by zone');

  const name = await page.locator('[data-part=supply]').first().getAttribute('aria-label');
  const movedId = outlets[0].id;
  await drag(part(name), 26, 22);
  d = await save();
  const moved = d.items.find((i) => i.id === movedId);
  assert.equal(moved.pinned, true);
  await openAuto();
  await page.getByRole('button', { name: 'Generate options' }).click();
  await page.getByText(/Replaces the last auto layout/).waitFor();
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.waitForTimeout(300);
  d = await save();
  const kept = d.items.find((i) => i.id === movedId);
  assert.deepEqual([kept.cx, kept.cy], [moved.cx, moved.cy]);
  assert.equal(d.items.filter((i) => i.type === 'indoor').length, 1);
  assert.equal(d.items.filter((i) => i.type === 'saplenum').length, 1);
  assert.ok(d.connections.some((c) => c.from.itemId === movedId || c.to.itemId === movedId));
  await shot('09-auto-layout-again');
  pass('re-running Auto Layout replaces its own parts, keeps the moved outlet in place and feeds it');

  // Work done by hand on top of the auto layout is never swept away without asking.
  const lockedConn = d.connections.find((c) => c.auto && c.from.itemId !== movedId && c.to.itemId !== movedId);
  const withLock = { ...d, connections: d.connections.map((c) => (c.id === lockedConn.id ? { ...c, locks: [{ x: 400, y: 300 }] } : c)) };
  await load(withLock);
  await openAuto();
  await page.getByRole('button', { name: 'Generate options' }).click();
  const warning = page.getByRole('alert').filter({ hasText: 'This would also remove 1 duct with locked points' });
  await warning.waitFor();
  const select = page.getByRole('button', { name: 'Select', exact: true });
  assert.equal(await select.isDisabled(), true);
  await shot('09b-auto-layout-protects-locks');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.ok((await save()).connections.some((c) => c.id === lockedConn.id && c.locks?.length), 'cancel keeps the locked duct');
  await openAuto();
  await page.getByRole('button', { name: 'Generate options' }).click();
  await warning.getByLabel('Replace these too').check();
  await select.click();
  await page.waitForTimeout(300);
  assert.ok(!(await save()).connections.some((c) => c.id === lockedConn.id), 'replaced once the designer agreed');
  pass('re-running Auto Layout lists locked and hand-drawn work and only replaces it when the designer agrees');

  // ---- Schedules and exports ----
  const [dxf] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Control+Shift+E')]);
  const text = (await dxf.saveAs(`${out}/commercial-export.dxf`), readFileSync(`${out}/commercial-export.dxf`, 'utf8'));
  assert.ok(text.includes('EQUIP') && text.includes('DUCT-FLEX') && !/NaN|Infinity/.test(text));
  pass('DXF export has the fitting outlines and curved ducts, with no bad numbers');

  // ---- Refrigerant pipe height ----
  await load({ ...base0, items: [
    { id: 'u', type: 'splitindoor', cx: 300, cy: 300, rot: 0, spec: {} }, { id: 'o', type: 'outdoor', cx: 900, cy: 600, rot: 0, spec: {} },
  ], connections: [{ id: 'p', type: 'pipe', from: { itemId: 'u', portId: 'ref' }, to: { itemId: 'o', portId: 'ref' } }] });
  await tab(/^Checks/);
  await page.getByText(/not checked against the manual yet/).click();
  await page.getByLabel(/^Height difference/).fill('4');
  await page.getByLabel(/^Max pipe length/).fill('60');
  await page.getByLabel(/^Max height difference/).fill('3');
  await page.getByText(/4\.0 m height — over the 3 m limit/).waitFor();
  await shot('10-pipe-height');
  d = await save();
  assert.deepEqual([d.connections[0].riseM, d.connections[0].maxLen, d.connections[0].maxRise], [4, 60, 3]);
  pass('pipe runs add the height, and height is checked separately from length');

  // ---- Ordering flexible duct and pipe ----
  const flexRow = async () => { const r = page.locator('aside tr', { hasText: 'Flex duct R1.0' }).first(); return { qty: Number(await r.locator('td').last().innerText()), note: await r.locator('td').first().innerText() }; };
  const pairs = [0, 1, 2, 3].map((i) => ({ a: { id: `z${i}`, type: 'zone', cx: 200, cy: 120 + i * 100, rot: 0, spec: {} }, b: { id: `y${i}`, type: 'zone', cx: 200 + 4.35 * PPM, cy: 120 + i * 100, rot: 0, spec: {} } }));
  await load({ ...base0, items: pairs.flatMap((p) => [p.a, p.b]), connections: pairs.map((p, i) => ({ id: `f${i}`, type: 'supply', size: 250, flow: true, from: { itemId: p.a.id, portId: 'e' }, to: { itemId: p.b.id, portId: 'w' } })) });
  await tab(/^List/);
  const first = await flexRow();
  assert.equal(first.qty, 4, `four 4 m runs need four 6 m lengths, not three: ${JSON.stringify(first)}`);
  assert.match(first.note, /over 4 run\(s\)$/);
  assert.equal(await page.getByLabel(/Extra flex/).count(), 0);
  await shot('11-flex-order');
  pass('flex is ordered run by run: each run up to 6 m is one length');

  // Each curved duct's length on the list is the length of the curve on the plan, not the straight line or the square route.
  await load({ ...fixture, connections: fixture.connections.map((c) => (c.id === 'c3' ? { ...c, locks: [{ x: 650, y: 560 }] } : c)) });
  await tab(/^List/);
  const curves = await page.evaluate(() => [...document.querySelectorAll('svg path[stroke="transparent"]')].map((q) => { const L = q.getTotalLength(); const s = q.getPointAtLength(0); const e = q.getPointAtLength(L); return { L, chord: Math.hypot(e.x - s.x, e.y - s.y) }; }));
  assert.equal(curves.length, 3);
  const listed = [];
  for (const size of ['16"', '14"', '10"']) listed.push(Number((await page.locator('aside tr', { hasText: `Flex duct R1.0 — ${size}` }).innerText()).match(/([\d.]+) m (?:drawn|incl. entered drops) over 1 run/)[1]));
  curves.forEach(({ L, chord }, i) => {
    assert.ok(Math.abs(listed[i] - L / PPM) < 0.06, `duct ${i + 1}: ${listed[i]} m listed, ${L / PPM} m on the plan`);
    assert.ok(L >= chord);
  });
  assert.ok(curves.some(({ L, chord }) => L > chord * 1.05), `the test ducts really curve: ${JSON.stringify(curves)}`);
  pass('curved ducts are listed at their length along the curve');

  // Hard drawn copper: two tubes, each in 6 m lengths, and the height counts. Runs of 10 m + 4 m height need three of each.
  await load({ ...base0, items: [
    { id: 'u', type: 'splitindoor', cx: 300, cy: 300, rot: 0, spec: {} }, { id: 'o', type: 'outdoor', cx: 300 + 10 * PPM, cy: 300, rot: 0, spec: {} },
  ], connections: [{ id: 'p', type: 'pipe', coil: 3, riseM: 4, from: { itemId: 'u', portId: 'ref' }, to: { itemId: 'o', portId: 'ref' } }] });
  await tab(/^List/);
  assert.equal(await page.locator('aside tr', { hasText: 'PAIR COIL BLACK' }).locator('td').last().innerText(), '1');
  await page.getByRole('button', { name: /^Selection/ }).first().click();
  await page.getByLabel(/^Select drawing element/).selectOption('connection:p');
  await page.getByLabel(/^Copper/).selectOption('hard');
  await shot('13-hard-drawn');
  assert.equal((await save()).connections[0].hardDrawn, true);
  await open();
  await tab(/^List/);
  for (const size of ["3/8''", "5/8''"]) assert.equal(await page.locator('aside tr', { hasText: `Hard Drawn Copper — ${size} x 6m` }).locator('td').last().innerText(), '3');
  assert.equal(await page.locator('aside tr', { hasText: 'PAIR COIL' }).count(), 0);
  pass('hard drawn copper is ordered as two tubes in 6 m lengths, height included');

  // Two drains just over 6 m: two lengths each.
  const drainEnds = [0, 1].flatMap((i) => [{ id: `du${i}`, type: 'indoor', cx: 200, cy: 150 + i * 250, rot: 0, spec: {} }, { id: `dp${i}`, type: 'drainpoint', cx: 200 + 7 * PPM, cy: 150 + i * 250, rot: 0, spec: {} }]);
  await load({ ...base0, items: drainEnds, connections: [0, 1].map((i) => ({ id: `d${i}`, type: 'drain', from: { itemId: `du${i}`, portId: 'drain' }, to: { itemId: `dp${i}`, portId: 'w' } })) });
  await tab(/^List/);
  const drainRow = page.locator('aside tr', { hasText: 'Condensate drain pipe x 6m' });
  assert.equal(await drainRow.locator('td').last().innerText(), '4', await drainRow.innerText());
  assert.match(await drainRow.innerText(), /over 2 run\(s\), drops not included · 2 run\(s\) need joining/);
  await shot('12-drain-order');
  pass('drain pipe is ordered in 6 m lengths');

  // A job from before WorkBrain was removed, opened from one of its old links.
  const oldFields = { wbJobId_c: 'J9', wbJobRef_c: 'WB-9' };
  const rows = (write) => page.evaluate(async (add) => {
    const db = await new Promise((r) => { const q = indexedDB.open('ductplanner'); q.onsuccess = () => r(q.result); });
    const all = (t) => new Promise((r) => { const q = db.transaction(t).objectStore(t).getAll(); q.onsuccess = () => r(q.result); });
    const job = (await all('projects'))[0];
    const level = (await all('plan_pages'))[0];
    if (add) await new Promise((res, rej) => { const tx = db.transaction(['projects', 'plan_pages'], 'readwrite'); tx.objectStore('projects').put({ ...job, ...add }); tx.objectStore('plan_pages').put({ ...level, bom_c: { groups: [] } }); tx.oncomplete = res; tx.onerror = rej; });
    db.close();
    return { job, level };
  }, write);
  await rows(oldFields);
  await page.goto(`${base}/?wbJobId=J9&wbJobRef=WB-9&wbCustomer=Someone`);
  await page.getByRole('button', { name: new RegExp(`^${JOB}`) }).first().waitFor();
  assert.equal(await page.getByPlaceholder('Customer name').inputValue(), '');
  assert.doesNotMatch(await page.locator('body').innerText(), /workbrain|WB-9/i);
  await page.getByRole('button', { name: new RegExp(`^${JOB}`) }).first().click();
  await page.getByRole('button', { name: 'Save drawing', exact: true }).waitFor();
  await page.waitForTimeout(500);
  assert.equal((await save()).items.length, 4);
  await tab(/^List/);
  assert.equal(await page.getByRole('button', { name: 'Price list' }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'CSV' }).count(), 1);
  const after = await rows();
  assert.deepEqual([after.job.wbJobId_c, after.job.wbJobRef_c], ['J9', 'WB-9']);
  pass('an old WorkBrain job opens and saves as a normal job, and nothing of WorkBrain shows');

  assert.deepEqual(errors, []);
  pass('no application errors');
  console.log(`ALL ${passed} ACCEPTANCE CHECKS PASSED`);
} catch (e) {
  await shot('failure').catch(() => {});
  console.error('page errors:', errors);
  throw e;
} finally {
  await browser.close();
}
