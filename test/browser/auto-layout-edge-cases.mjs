import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.DP_TEST_URL || 'http://127.0.0.1:18749';
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1720, height: 1080 } });
await context.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const job = 'Auto Layout edge cases';
const ppm = 48;
const baseDrawing = { items: [], connections: [], joins: [], sketch: [], scale: { pxPerM: ppm }, showLabels: true };
const read = () => page.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('ductplanner'); q.onsuccess = () => r(q.result); });
  const rows = await new Promise((r) => { const q = db.transaction('plan_pages').objectStore('plan_pages').getAll(); q.onsuccess = () => r(q.result); });
  db.close(); return JSON.parse(rows[0].drawingJson_c || '{}');
});
const seed = (drawing) => page.evaluate(async (d) => {
  const db = await new Promise((r) => { const q = indexedDB.open('ductplanner'); q.onsuccess = () => r(q.result); });
  const rows = await new Promise((r) => { const q = db.transaction('plan_pages').objectStore('plan_pages').getAll(); q.onsuccess = () => r(q.result); });
  await new Promise((res, rej) => { const tx = db.transaction('plan_pages', 'readwrite'); tx.objectStore('plan_pages').put({ ...rows[0], drawingJson_c: JSON.stringify(d) }); tx.oncomplete = res; tx.onerror = rej; });
  db.close(); Object.keys(localStorage).filter((k) => k.startsWith('dp-draft')).forEach((k) => localStorage.removeItem(k));
}, drawing);
const open = async () => {
  await page.goto(base);
  await page.getByRole('button', { name: new RegExp('^' + job) }).first().click();
  await page.getByRole('button', { name: 'Save drawing', exact: true }).waitFor();
  await page.waitForTimeout(250);
};
const load = async (d) => { await page.goto(base); await page.waitForTimeout(250); await seed(d); await open(); };
const room = (id, name, zone, x, y, w, h, type = 'bed') => ({ id, kind: 'room', name, zone, x1: 180 + x * ppm, y1: 130 + y * ppm, x2: 180 + (x + w) * ppm, y2: 130 + (y + h) * ppm, hl: { type } });
const save = async () => { await page.getByRole('button', { name: 'Save drawing', exact: true }).click(); await page.getByText(/Saved ✓|Auto-saved ✓/).first().waitFor(); await page.waitForTimeout(150); return read(); };
const generate = async () => {
  await page.getByTitle('Heat load by room and an automatic duct layout').click();
  await page.getByText('Design load', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Generate options' }).click();
  await page.getByRole('button', { name: 'Select', exact: true }).waitFor();
  const summary = await page.getByText(/m flex/).first().locator('..').innerText();
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.waitForTimeout(300);
  const drawing = await save();
  assert.ok(drawing.items.some((i) => i.type === 'return'), 'layout should include a return grille');
  assert.ok(drawing.connections.length > 0, 'layout should include duct connections');
  const itemIds = new Set(drawing.items.map((i) => i.id));
  assert.ok(drawing.connections.every((c) => itemIds.has(c.from.itemId) && itemIds.has(c.to.itemId)), 'every duct endpoint must resolve');
  return { drawing, summary };
};
let passed = 0;
const pass = (s) => { passed += 1; console.log('PASS ' + passed + ': ' + s); };
try {
  await page.goto(base);
  await page.getByPlaceholder('Customer name').fill(job);
  await page.getByPlaceholder('Suburb').fill('Synthetic');
  await page.getByRole('button', { name: 'New project', exact: true }).click();
  await page.getByRole('button', { name: new RegExp('^' + job) }).first().click();
  const noHall = { ...baseDrawing, sketch: [room('one', 'Open plan', 'Zone 1', 0, 0, 8, 5, 'living')] };
  await load(noHall);
  const one = await generate();
  assert.equal(one.drawing.items.filter((i) => i.type === 'zone').length, 1);
  pass('single-zone home without a hall generates a complete return and supply network');

  const lHome = { ...baseDrawing, sketch: [room('l1', 'Living', 'Zone 1', 0, 0, 7, 3, 'living'), room('l2', 'Bedroom', 'Zone 1', 0, 3.2, 3, 4, 'bed'), room('l3', 'Kitchen', 'Zone 1', 3.2, 3.2, 4, 3.8, 'kitchen')] };
  await load(lHome);
  const l = await generate();
  assert.equal(l.drawing.items.filter((i) => i.type === 'zone').length, 1);
  pass('L-shaped arrangement without a hall produces connected ducts');

  const many = { ...baseDrawing, sketch: Array.from({ length: 7 }, (_, i) => room('z' + i, 'Room ' + (i + 1), 'Zone ' + (i + 1), (i % 3) * 4, Math.floor(i / 3) * 4, 3.5, 3, 'bed')) };
  await load(many);
  const over = await generate();
  const zoneNames = new Set(over.drawing.items.filter((i) => i.type === 'zone').map((i) => i.spec.zone));
  assert.equal(zoneNames.size, 6);
  assert.match(over.summary, /Only 6 zones/i);
  pass('seven requested zones are capped at six and the preview warns which zones were merged');

  // Gerad, 19 Dec: the unit Auto Layout dropped would not move, because a diffuser sat on top of it.
  const fourRoom = { ...baseDrawing, sketch: [room('f1', 'Family', 'Zone 1', 0, 0, 7, 5.5, 'living'), room('f2', 'Kitchen', 'Zone 1', 7.2, 0, 4.5, 4, 'living'), room('f3', 'Bed 1', 'Zone 2', 0, 5.7, 5, 4.5, 'bed'), room('f4', 'Bed 2', 'Zone 2', 5.2, 5.7, 3.2, 3.2, 'bed')] };
  await load(fourRoom);
  const four = await generate();
  const fcu = four.drawing.items.find((i) => i.type === 'indoor');
  const unit = page.locator('[data-part=indoor]').first();
  const ub = await unit.boundingBox();
  const top = await page.evaluate(([x, y]) => document.elementsFromPoint(x, y).map((e) => e.closest('[data-part]')?.getAttribute('data-part')).find(Boolean), [ub.x + ub.width / 2, ub.y + ub.height / 2]);
  assert.equal(top, 'indoor', `the unit is covered by a ${top}`);
  await page.mouse.move(ub.x + ub.width / 2, ub.y + ub.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i += 1) await page.mouse.move(ub.x + ub.width / 2 + i * 5, ub.y + ub.height / 2 + i * 4);
  await page.mouse.up();
  await page.waitForTimeout(200);
  const moved = (await save()).items.find((i) => i.id === fcu.id);
  assert.ok(Math.hypot(moved.cx - fcu.cx, moved.cy - fcu.cy) > 20, 'the indoor unit drags');
  pass('no outlet covers the indoor unit Auto Layout placed, and the unit drags');

  await load(noHall);
  const initial = await generate();
  const rotated = { ...initial.drawing, items: initial.drawing.items.map((i) => i.type === 'indoor' ? { ...i, rot: 90 } : i) };
  assert.ok(rotated.items.some((i) => i.type === 'indoor' && i.rot === 90));
  await load(rotated);
  const turn = await generate();
  assert.equal(turn.drawing.items.find((i) => i.type === 'indoor').rot, 90);
  assert.ok(turn.drawing.connections.every((c) => Number.isFinite(c.size) && c.size > 0));
  pass('rotated indoor unit retains orientation and regenerated duct sizes remain valid');

  // On a tablet the unit's label sat on the plenum and took the finger. Labels only take a touch once their part is selected.
  {
    const tctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, hasTouch: true, isMobile: true });
    await tctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
    const tp = await tctx.newPage();
    tp.on('pageerror', (e) => errors.push(e.message));
    await tp.goto(base);
    assert.equal(await tp.evaluate(() => matchMedia('(pointer: coarse)').matches), true, 'tablet browser has a coarse pointer');
    await tp.evaluate(async (d) => {
      const db = await new Promise((r) => { const q = indexedDB.open('ductplanner'); q.onsuccess = () => r(q.result); });
      const now = new Date().toISOString();
      await new Promise((res) => { const tx = db.transaction(['projects', 'plan_pages'], 'readwrite'); tx.objectStore('projects').put({ Id: 1, Name: 'Tablet job', CreatedOn: now, ModifiedOn: now }); tx.objectStore('plan_pages').put({ Id: 1, Name: 'Level 1', projectId_c: 1, level_c: 'Level 1', drawingJson_c: JSON.stringify(d), CreatedOn: now, ModifiedOn: now }); tx.oncomplete = res; });
      db.close();
    }, four.drawing);
    await tp.goto(base);
    await tp.getByRole('button', { name: /^Tablet job/ }).first().click();
    await tp.getByRole('button', { name: 'Save drawing', exact: true }).waitFor();
    await tp.waitForTimeout(400);
    const cdp = await tctx.newCDPSession(tp);
    const touchDrag = async (loc) => {
      const b = await loc.boundingBox();
      const x = b.x + b.width / 2;
      const y = b.y + b.height / 2;
      const t = (type, px, py) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py, radiusX: 6, radiusY: 6 }] });
      await t('touchStart', x, y);
      for (let i = 1; i <= 8; i += 1) { await t('touchMove', x + i * 5, y + i * 4); await tp.waitForTimeout(16); }
      await t('touchEnd');
      await tp.waitForTimeout(250);
      const a = await loc.boundingBox();
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    for (const type of ['saplenum', 'indoor', 'supply', 'bto']) {
      const moved = await touchDrag(tp.locator(`[data-part=${type}]`).first());
      assert.ok(moved > 20, `a finger drags the ${type} (moved ${Math.round(moved)} px)`);
    }
    await tctx.close();
    pass('on a tablet a finger drags the plenum, the unit, an outlet and a BTO straight away');
  }

  assert.deepEqual(errors, []);
  console.log('ALL ' + passed + ' AUTO LAYOUT EDGE CASES PASSED');
} finally { await browser.close(); }
