// node tools/test-logic.js
const L = require('../logic.js'), fs = require('fs'), eq = require('assert').deepStrictEqual, ok = require('assert').ok;
const near = (a, b) => ok(Math.abs(a - b) < 1e-9, a + ' vs ' + b);
const r = L.read(fs.readFileSync(__dirname + '/drivvo-sample.csv', 'utf8')), es = L.asc(r.groups[0].entries.map((e, i) => ({ ...e, id: 'e' + i, vid: 'v' })));
eq([es.length, r.bad], [6, 0]);
const f = es.filter(e => e.t === 'fuel'), m = L.mileage(es);
eq(f.map(e => e.full), [true, true, false, true]); eq(f[0].note, 'café'); eq(f[3].note, 'Paid by UPI'); eq(f[1].place, 'Test, "Pump"'); eq(f[0].fuel, 'Petrol');
near(m[f[1].id].eff, 15); eq(m[f[2].id], undefined); near(m[f[3].id].eff, 600 / 40);
const x = es.find(e => e.t === 'expense'); eq([x.amt, x.items.map(i => i.n)], [5100, ['Insurance', 'PUC']]);
const R = L.report(es); eq([R.total, R.km, R.fuel, R.service, R.expense], [15100, 900, 8500, 1500, 5100]); eq(L.report(es, '2025-03-01', '2025-03-31').km, 300);
eq(L.fresh(es, r.groups[0].entries).length, 0);
// A missed fill, or a different kind of fuel, breaks the chain instead of giving a false figure.
eq(Object.keys(L.mileage(es.map(e => e.id === f[1].id ? { ...e, missed: true } : e))).length, 1);
// Spreadsheet and backup round trips
const S = { vehicles: [{ id: 'v', name: '=Car, "one"', type: 'car', color: '#2f6fd0' }], entries: [...es, { id: 'c1', vid: 'v', t: 'check', date: '2025-05-01', time: '', name: 'Weekly', items: [{ n: 'Tyres', ok: true }, { n: 'Horn', ok: false }] }, { id: 't1', vid: 'v', t: 'trip', date: '2025-05-02', time: '08:00', odo: 2100, odo0: 1950, from: 'A', to: 'B', name: 'Work' }], rem: [], cur: '₹' };
const c = L.read(L.toCSV(S)); eq([c.groups.length, c.groups[0].name, c.groups[0].entries.length, c.bad], [1, '=Car, "one"', 8, 0]); eq(L.fresh(S.entries, c.groups[0].entries).length, 0);
eq(c.groups[0].entries.find(e => e.t === 'check').items, S.entries[6].items);
const b = L.read(JSON.stringify(S)); eq(b.lost, 0); const e = { vehicles: [], entries: [], rem: [] }; L.merge(e, b.data); L.merge(e, b.data); eq([e.vehicles.length, e.entries.length], [1, 8]);
eq(L.read(JSON.stringify({ vehicles: [{ id: '"><x', name: 'a' }, 7], entries: [{ id: 'a' }] })).lost, 3);
// Dates, numbers, reminders
eq([L.addM('2024-02-29', 12), L.addM('2025-08-31', 6)], ['2025-02-28', '2026-02-28']); eq([L.num('1,05,000'), L.num('1.234,5'), L.num('1,659', ';'), L.num('109.16')], [105000, 1234.5, 1.659, 109.16]);
eq(L.date('31/12/2025 7:05 pm'), { date: '2025-12-31', time: '19:05' }); eq(L.date('2025-02-30'), null);
let d = L.due({ name: 'oil change', km: 1000, months: 12 }, es, 1900); eq([d.at, d.date, d.km], [2500, '2026-03-20', 600]);
d = L.due({ name: 'Chain', km: 500, lastOdo: 1300 }, es, 1900); eq([d.km, d.st], [-100, 'over']);
eq(L.due({ name: 'PUC', once: true, date: '2025-02-25', made: '2025-01-01' }, es, 1900).done, true);
ok(L.odoClash({ id: 'n', date: '2025-03-10', time: '10:00', odo: 1100 }, es)); ok(L.odoClash({ id: 'n', date: '2025-03-10', time: '10:00', odo: 1460 }, es)); eq(L.odoClash({ id: 'n', date: '2025-03-10', time: '10:00', odo: 1400 }, es), '');
for (const s of ['', 'hello', '{bad', '##Refuelling\n']) { let t = 0; try { L.read(s); } catch { t = 1; } eq(t, 1); }
eq(L.periods([], '2022-01-27', '2026-12-29').map(p => p.l), ['2022', '2023', '2024', '2025', '2026']); eq(L.periods([], '2025-11-02', '2026-12-29').length, 5);
{ const l = [{ id: '1', vid: 'v', t: 'trip', date: '2026-01-02', odo: 120, odo0: 100, amt: 450 }, { id: '2', vid: 'v', t: 'income', date: '2026-01-03', odo: null, amt: 50, name: 'Fares' }, { id: '3', vid: 'v', t: 'trip', date: '2026-01-04', odo: 150, odo0: 120 }], r = L.report(l, '', ''); require('assert').deepEqual([r.income, r.total, r.income_.map(x => x.n + x.a), L.periods(l, '2026-01-01', '2026-01-31')[0].income, L.months(l, {})[0].income], [500, 0, ['Trip fares450', 'Fares50'], 500, 500]); }
console.log('logic ok');
