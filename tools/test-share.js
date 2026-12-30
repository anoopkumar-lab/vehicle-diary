// NODE_PATH=<global modules> node tools/test-share.js <url of repo/>   Shares files into the installed app the way Android does.
const { chromium } = require('playwright'), fs = require('fs'), assert = require('assert');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 360, height: 708 } }), p = await c.newPage(), errs = []; p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message));
  const csv = fs.readFileSync(__dirname + '/drivvo-sample.csv', 'utf8'), a = (k, v) => p.locator(`[data-a="${k}"]${v ? `[data-v="${v}"]` : ''}`).first().click();
  await p.goto(process.argv[2]); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller);
  const m = await p.evaluate(async () => { const u = document.querySelector('link[rel=manifest]').href, j = await (await fetch(u)).json(); return new URL(j.share_target.action, u).href; });
  const share = async files => { await Promise.all([p.waitForURL(/\/$/, { waitUntil: 'load' }).catch(() => { }), p.evaluate(([u, fs]) => { const f = document.createElement('form'), i = document.createElement('input'), d = new DataTransfer(); f.method = 'POST'; f.enctype = 'multipart/form-data'; f.action = u; i.type = 'file'; i.name = 'file'; i.multiple = true; fs.forEach(([n, t]) => d.items.add(new File([t], n, { type: 'text/csv' }))); i.files = d.files; f.append(i); document.body.append(f); f.submit(); }, [m, files])]); };
  const head = t => p.locator('#sheet', { hasText: t }).waitFor(), n = () => p.evaluate(() => [S.vehicles.length, S.entries.length].join());
  await share([['a.csv', csv]]); await head('Drivvo export found'); await p.fill('#imp-0', 'Old car'); await a('impGo'); assert.equal(await n(), '1,6'); assert.ok(!p.url().includes('shared'));
  // the same export with one more fill goes to the same vehicle and adds one record, even with no network
  await c.setOffline(true); await share([['b.csv', csv.replace('"1900","2025-04-20', '"2300","2025-05-20 10:00:00","Gasoline","100","3000","30","Yes"\n"1900","2025-04-20')]]); await head('6 already in'); assert.equal(await p.locator('[data-a=impTo][aria-pressed=true]').innerText(), 'Old car'); await a('impGo'); assert.equal(await n(), '1,7'); await c.setOffline(false);
  // two at once open in turn; a file it cannot read is explained
  await p.waitForTimeout(300); await share([['bad.csv', 'hello'], ['c.csv', csv]]); await head('did not open'); await a('close'); await head('Drivvo export found'); await a('close');
  // a half-filled form is not lost
  await p.waitForTimeout(300); await a('add'); await a('new', 'reading'); await p.fill('#f-odo', '2400'); await share([['d.csv', csv]]); await p.waitForFunction(() => document.querySelector('#f-odo')?.value === '2400'); await a('saveForm'); await head('Drivvo export found'); assert.equal(await n(), '1,8');
  await a('close'); await p.waitForTimeout(500); await share([]); await p.locator('#toast', { hasText: 'No file' }).waitFor(); assert.deepEqual(errs, []); await b.close(); console.log('share ok');
})().catch(e => { console.error(e); process.exit(1); });
