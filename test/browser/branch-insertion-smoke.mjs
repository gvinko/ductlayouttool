const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import assert from 'node:assert/strict';
const base = process.env.DP_TEST_URL || 'http://127.0.0.1:18749';
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
const browser = await chromium.launch({ headless:true, ...(process.env.DP_BROWSER_EXE ? { executablePath:process.env.DP_BROWSER_EXE } : {}) });
try {
  const ctx = await browser.newContext({viewport:{width:1600,height:1050}});
  await ctx.route('**/*', r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const page = await ctx.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.__testPrintInvoked=false;window.print=()=>{window.__testPrintInvoked=true;};});
  await page.goto(base);
  await page.getByPlaceholder('Customer name').fill('Branch insertion synthetic test');
  await page.getByPlaceholder('Suburb').fill('Test');
  await page.getByRole('button',{name:'New project',exact:true}).click();
  await page.getByRole('button',{name:/^Branch insertion synthetic test/}).click();
  await page.getByRole('button',{name:'Save drawing',exact:true}).waitFor();
  await page.getByRole('button',{name:'BTO',exact:true}).first().click();
  await page.getByRole('button',{name:'Save drawing',exact:true}).click();
  const readDrawing=()=>page.evaluate(async()=>{
    const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('ductplanner');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
    const rows=await new Promise((resolve,reject)=>{const r=db.transaction('plan_pages').objectStore('plan_pages').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
    db.close();
    return rows.map(r=>JSON.parse(r.drawingJson_c||'{}')).find(r=>r.items?.some(i=>i.type==='bto'));
  });
  let drawing;
  for(let i=0;i<20;i++){ drawing=await readDrawing(); if(drawing) break; await page.waitForTimeout(250); }
  assert.ok(drawing,'new BTO saved');
  assert.equal(drawing.items.find(i=>i.type==='bto').rot,180);
  const symbol=page.getByRole('button',{name:'BTO',exact:true}).first().locator('svg');
  assert.match(await symbol.getAttribute('class'),/text-blue-700/);
  console.log('PASS: new BTO uses 180 degrees and coloured catalogue icon; saved successfully');
  await page.reload();
  await page.getByRole('button',{name:/^Branch insertion synthetic test/}).click();
  await page.getByRole('button',{name:/^BTO1 BTO$/}).waitFor();
  assert.equal((await readDrawing()).items.find(i=>i.type==='bto').rot,180);
  // Seed only this disposable browser's drawing, then use actual pointer input
  // to snap the motor onto the run and verify the persisted network and labels.
  await page.evaluate(async()=>{
    const db=await new Promise(r=>{const q=indexedDB.open('ductplanner');q.onsuccess=()=>r(q.result)});
    const rows=await new Promise(r=>{const q=db.transaction('plan_pages').objectStore('plan_pages').getAll();q.onsuccess=()=>r(q.result)});
    const row=rows[0], d=JSON.parse(row.drawingJson_c);
    const bto=d.items.find(i=>i.type==='bto');
    d.items=[{...bto,id:'fixture-left',cx:300,cy:300,rot:0},{...bto,id:'fixture-right',cx:900,cy:300,rot:0},{id:'fixture-zone',type:'bto',cx:600,cy:470,rot:0,spec:{size:'14 / 12 / 10'},branchGeometry:1}];
    d.connections=[{id:'fixture-run',type:'flex',material:'flex',size:250,from:{itemId:'fixture-left',portId:'e'},to:{itemId:'fixture-right',portId:'w'}}];
    d.joins=[]; d.sketch=[]; d.scale={pxPerM:50}; d.showFab=false;
    await new Promise((resolve,reject)=>{const tx=db.transaction('plan_pages','readwrite');tx.objectStore('plan_pages').put({...row,drawingJson_c:JSON.stringify(d)});tx.oncomplete=resolve;tx.onerror=reject});
    db.close();
  });
  await page.reload();
  await page.getByRole('button',{name:/^Branch insertion synthetic test/}).click();
  const a=page.getByRole('button',{name:'BTO1 BTO',exact:true}), b=page.getByRole('button',{name:'BTO2 BTO',exact:true});
  const zone=page.getByRole('button',{name:/^BTO3 BTO$/});
  await zone.waitFor();
  const [ab,bb,zb]=await Promise.all([a.boundingBox(),b.boundingBox(),zone.boundingBox()]);
  const target={x:(ab.x+ab.width/2+bb.x+bb.width/2)/2,y:(ab.y+ab.height/2+bb.y+bb.height/2)/2};
  await page.mouse.move(zb.x+zb.width/2,zb.y+zb.height/2);
  await page.mouse.down(); await page.mouse.move(target.x,target.y,{steps:12}); await page.mouse.up();
  await page.getByRole('button',{name:'Save drawing',exact:true}).click();
  let snapped;
  for(let i=0;i<20;i++){snapped=await readDrawing();if(snapped?.connections?.length===2)break;await page.waitForTimeout(250);}
  assert.equal(snapped.connections.length,2,'snap splits the run into two');
  assert.ok(snapped.connections.every(c=>c.from.itemId==='fixture-zone'||c.to.itemId==='fixture-zone'));
  assert.equal(snapped.items.find(i=>i.id==='fixture-zone').spec.size, '10 / 10 / 10');
  assert.ok(snapped.connections.every(c=>c.size===250),'both duct halves keep their diameter');
  assert.equal(await page.locator('[data-branch-fitting]').count(),3);
  const labels=await page.locator('svg text').allTextContents(); console.log('Drawing SVG labels:',labels.map(x=>x.trim()).filter(Boolean));
  assert.ok(labels.some(t=>/250/.test(t)), 'size annotations remain visible');
  console.log('PASS: actual zone drag split and saved the duct, retained trunk size and connected both BTO ports');
  await page.mouse.move(10,10);
  await page.getByRole('button',{name:'Export PDF',exact:true}).click();
  await page.getByRole('button',{name:'Make PDF',exact:true}).click();
  await page.waitForFunction(()=>window.__testPrintInvoked);
  const pdf=await page.pdf({printBackground:true,preferCSSPageSize:true});
  assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  assert.ok(pdf.length>5000,'print output should contain the drawing');
  console.log('PASS: Export PDF opens the print workflow and creates a PDF');
  assert.deepEqual(errors,[]);
  await page.reload();
  await page.getByRole('button',{name:/^Branch insertion synthetic test/}).click();
  const restored=await readDrawing();
  assert.equal(restored.connections.length,2);
  assert.equal(restored.items.find(i=>i.id==='fixture-zone').branchGeometry,1);
  console.log('PASS: fitted BTO and both duct halves survive reload');
} finally { await browser.close(); }