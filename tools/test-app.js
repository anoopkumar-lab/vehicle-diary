// NODE_PATH=<global modules> node tools/test-app.js <url> <folder for pictures> <part> [a real Drivvo file]
// Parts are flow, light, dark and wide. They do not depend on each other, so run them at the same time.
const { chromium } = require('playwright'), [, , URL_, OUT, PART, REAL] = process.argv, assert = require('assert');
(async () => {
  const b = await chromium.launch(), errs = [];
  const ctx = async (o = {}) => { const c = await b.newContext({ viewport: { width: 360, height: 708 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, acceptDownloads: true, ...o }), p = await c.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); await p.goto(URL_); return p; };
  const shot = async (p, n, full) => { const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 0) errs.push(n + ' is too wide by ' + w); await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/${n}.png`, fullPage: full }); };
  const a = (p, k, v) => p.locator(`[data-a="${k}"]${v ? `[data-v="${v}"]` : ''}`).first().click();
  const toast = p => p.locator('#toast').innerText();
  let p;
  if (PART === 'flow') {
  p = await ctx(); await shot(p, '01-hello'); await a(p, 'new', 'veh'); await p.fill('#f-name', 'Test <b>bike'); await a(p, 'pick', 'bike'); await p.fill('#f-plate', 'od 02 ab 1234'); await p.fill('#f-odo0', '1000'); await shot(p, '02-vehicle'); await a(p, 'saveForm'); await shot(p, '03-empty');
  await a(p, 'new', 'fuel'); await p.fill('#f-odo', '1010'); await p.fill('#f-amt', '500'); await p.fill('#f-price', '100'); assert.equal(await p.inputValue('#f-vol'), '5'); await a(p, 'saveForm');
  await a(p, 'add'); await shot(p, '04-add'); await a(p, 'new', 'fuel'); await p.fill('#f-odo', '1210'); await p.fill('#f-amt', '400'); assert.equal(await p.inputValue('#f-vol'), '4'); await shot(p, '05-fuel'); await a(p, 'saveForm'); assert.match(await toast(p), /50\.0 km\/L/);
  // a half-filled form survives a reload
  await a(p, 'add'); await a(p, 'new', 'service'); await a(p, 'job', 'Oil Change'); await a(p, 'job', 'General Service'); await p.fill('#f-i0', '550'); await p.fill('#f-i1', '900'); assert.equal(await p.inputValue('#f-amt'), '1450'); await p.fill('#f-odo', '900'); await p.reload(); assert.equal(await p.inputValue('#f-amt'), '1450'); await shot(p, '06-service');
  await a(p, 'saveForm'); assert.match(await p.locator('#err').innerText(), /already 1,210/); await p.fill('#f-odo', '1215'); await a(p, 'saveForm'); await a(p, 'toast'); await shot(p, '07-reminder'); await a(p, 'saveForm');
  for (const [k, f] of [['expense', async () => { await a(p, 'job', 'Insurance'); await p.fill('#f-amt', '1200'); }], ['trip', async () => { await p.fill('#f-from', 'Home'); await p.fill('#f-to', 'Puri'); await p.fill('#f-odo', '1300'); }], ['reading', () => p.fill('#f-odo', '1350')], ['income', async () => { await p.fill('#f-name', 'Refund'); await p.fill('#f-amt', '300'); }], ['check', () => p.locator('[data-c="0"]').check()]]) { await a(p, 'add'); await a(p, 'new', k); await f(); await shot(p, '08-' + k); await a(p, 'saveForm'); assert.equal(await p.locator('#form').count(), 0, k + ' did not save'); }
  await shot(p, '09-history', true);
  // the phone's back button closes a form and stays in the app
  await a(p, 'edit'); await p.goBack(); assert.equal(await p.locator('#form').count(), 0); assert.equal(await p.locator('nav').count(), 1);
  await a(p, 'edit'); await a(p, 'del'); await a(p, 'toast'); assert.equal(await p.evaluate(() => S.entries.length), 8);
  await a(p, 'find'); await p.fill('#q', 'puri'); assert.equal(await p.locator('#hits .row').count(), 1); await a(p, 'find');
  await a(p, 'tab', 'reminders'); await shot(p, '10-reminders', true); await a(p, 'tab', 'more'); await shot(p, '11-more', true);
  const dl = async k => { const [d] = await Promise.all([p.waitForEvent('download'), a(p, k)]); return d.path(); }; const bak = await dl('backup'), csv = await dl('csv');
  // wipe, then restore from the backup, then the spreadsheet adds nothing new
  const before = await p.evaluate(() => [S.vehicles, S.entries, S.rem]); await a(p, 'wipe'); await a(p, 'wipeGo'); await p.setInputFiles('#file', bak); await a(p, 'impGo'); assert.deepEqual(await p.evaluate(() => [S.vehicles, S.entries, S.rem]), before);
  await p.setInputFiles('#file', csv); await p.locator('[data-a=impGo]').waitFor(); assert.match(await p.locator('#sheet').innerText(), /8 already in/); await a(p, 'close');
  await p.reload(); assert.equal(await p.evaluate(() => S.entries.length), 8);
  // Drivvo import into a new vehicle, and undo
  await p.setInputFiles('#file', __dirname + '/drivvo-sample.csv'); await a(p, 'impTo', 'new'); await p.fill('#imp-0', 'Old car'); await shot(p, '12-import'); await a(p, 'impGo'); assert.equal(await p.evaluate(() => mine().length), 6); await a(p, 'toast'); assert.equal(await p.evaluate(() => [S.vehicles.length, S.entries.length].join()), '1,8');
  }
  for (const [n, o] of [['light', {}], ['dark', { colorScheme: 'dark' }], ['wide', { viewport: { width: 1100, height: 800 }, isMobile: false }]].filter(x => x[0] === PART)) {
    p = await ctx(o); if (REAL) { await p.setInputFiles('#file', REAL); await p.fill('#imp-0', 'My car'); await shot(p, n + '-0import'); await a(p, 'impGo'); } else await a(p, 'sample'); await p.waitForTimeout(n === 'light' ? 0 : 100); await shot(p, n + '-1history'); await a(p, 'vehicles'); await shot(p, n + '-2vehicles'); await a(p, 'close');
    await a(p, 'tab', 'reports'); for (const t of ['all', 'fuel', 'cost', 'income']) { await a(p, 'rt', t); const c = p.locator('.chart').first(); if (await c.count()) await c.click({ position: { x: 200, y: 100 } }); await shot(p, `${n}-3${t}`, true); }
    for (const r of ['30', '12m', 'ly', 'pick']) await a(p, 'range', r); await a(p, 'tab', 'reminders'); await shot(p, n + '-4reminders', true);
  }
  await b.close(); assert.deepEqual(errs, []); console.log(PART + ' ok');
})().catch(e => { console.error(e); process.exit(1); });
