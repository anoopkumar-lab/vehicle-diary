// Everything that works on the records, with no screen code: dates, mileage, reminders, charts' numbers, import and export.
const L = (() => {
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const nowT = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const day = s => Date.UTC(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
  const fromDay = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const addM = (s, m) => { const y = +s.slice(0, 4), mo = +s.slice(5, 7) - 1 + m, d = +s.slice(8, 10), last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, mo, Math.min(d, last))).toISOString().slice(0, 10); };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dm = s => `${+s.slice(8, 10)} ${MON[s.slice(5, 7) - 1]}`;
  const dmy = s => `${dm(s)} ${s.slice(0, 4)}`;
  const ds = s => s.slice(0, 4) === today().slice(0, 4) ? dm(s) : dmy(s);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const r2 = n => Math.round(n * 100) / 100;
  const COST = { fuel: 1, service: 1, expense: 1 };
  const unit = f => /cng|natural|lpg|metano|hydrogen/i.test(f || '') ? 'kg' : /electric/i.test(f || '') ? 'kWh' : 'L';
  const cost = e => COST[e.t] ? e.amt || 0 : 0;
  const inc = e => e.t === 'income' || e.t === 'trip' ? e.amt || 0 : 0; // a trip's amount is the fare collected

  const key = e => e.date + (e.time || '00:00');
  const asc = (es, vid) => es.filter(e => !vid || e.vid === vid).sort((a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : (a.odo || 0) - (b.odo || 0));
  const odoNow = (v, es) => es.reduce((m, e) => e.vid === v.id && e.odo > m ? e.odo : m, Math.max(v.odo0 || 0, v.c?.role === 'driver' ? v.c.odo || 0 : 0));

  // Mileage is measured between two full tanks: distance covered ÷ all fuel put in since the last full tank.
  function mileage(list) {
    const out = {}; let from = null, vol = 0, u = null;
    for (const e of list) {
      if (e.t !== 'fuel') continue;
      const eu = unit(e.fuel);
      if (e.missed || !e.odo || !e.vol || (u && u !== eu)) from = null;
      u = eu;
      if (!e.odo || !e.vol) continue;
      if (from !== null) {
        vol += e.vol;
        if (e.full !== false) { if (e.odo > from && vol > 0) out[e.id] = { eff: (e.odo - from) / vol, dist: e.odo - from, vol, u }; from = e.odo; vol = 0; }
      } else if (e.full !== false) { from = e.odo; vol = 0; }
    }
    return out;
  }
  const avgEff = ms => { const d = ms.reduce((s, m) => s + m.dist, 0), v = ms.reduce((s, m) => s + m.vol, 0); return v ? d / v : null; };

  // Usual km a day, from the last 120 days of readings where there are enough of them.
  function pace(list) {
    const o = list.filter(e => e.odo); if (o.length < 2) return null;
    const last = o[o.length - 1], f = d => { const a = o.find(e => day(e.date) >= day(last.date) - d); const n = day(last.date) - day(a.date); return n >= 7 && last.odo > a.odo ? (last.odo - a.odo) / n : null; };
    return f(120) || f(1e6);
  }

  function nextFill(list) {
    const f = list.filter(e => e.t === 'fuel' && e.odo); if (f.length < 3) return null;
    const r = f.slice(-7), n = r.length - 1, a = r[0], z = r[n];
    const km = (z.odo - a.odo) / n, d = (day(z.date) - day(a.date)) / n;
    return km > 0 ? { odo: Math.round(z.odo + km), date: fromDay(Math.round(day(z.date) + d)), km: Math.round(km), days: Math.round(d) } : null;
  }

  const names = e => e.items ? e.items.map(i => i.n) : e.name ? [e.name] : [];
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const lastOf = (list, name) => { for (let i = list.length - 1; i >= 0; i--) if (names(list[i]).some(n => same(n, name)) && COST[list[i].t]) return list[i]; return null; };

  // A repeating reminder counts from the last matching record, so logging the job moves it on by itself.
  function due(r, list, odo) {
    let lastDate = r.lastDate || '', lastOdo = r.lastOdo ?? null, date = null, at = null, done = false;
    const l = lastOf(list, r.name);
    const p0 = r.pub; // what the owner's phone worked out, for drivers who see only their own records
    if (r.once) {
      date = r.date || null; at = r.odo || null;
      if (l && (l.date > r.made || (l.date === r.made && (l.m || 0) > (r.m || 0)))) done = true; if (p0?.done) done = true;
    } else {
      if (l && l.date >= lastDate) { lastDate = l.date; if (l.odo) lastOdo = l.odo; }
      if (p0?.date && p0.date >= lastDate) { lastDate = p0.date; if (p0.odo) lastOdo = p0.odo; }
      if (r.months && lastDate) date = addM(lastDate, r.months);
      if (r.km && lastOdo !== null) at = lastOdo + r.km;
    }
    const days = date ? day(date) - day(today()) : null, km = at !== null ? at - odo : null;
    const p = pace(list), est = km > 0 && p ? fromDay(day(today()) + Math.min(36500, Math.round(km / p))) : null;
    const soonKm = Math.min(500, (r.km || 5000) / 10);
    const st = (days !== null && days < 0) || (km !== null && km < 0) ? 'over' : (days !== null && days <= 15) || (km !== null && km <= soonKm) ? 'soon' : 'ok';
    const rank = Math.min(days ?? 1e6, km === null ? 1e6 : p ? km / p : km / 20);
    return { date, at, days, km, est, st, rank, done, lastDate, lastOdo };
  }

  // Where a reading does not fit between the ones before and after it.
  function odoClash(e, list) {
    if (!e.odo) return '';
    const o = list.filter(x => x.odo && x.id !== e.id), k = key(e);
    let p = null, n = null; for (const x of o) { if (key(x) <= k) p = x; else if (!n) n = x; }
    if (p && e.odo < p.odo && !(p.date === e.date && n === null && !p.time)) return `The odometer was already ${p.odo.toLocaleString('en-IN')} km on ${ds(p.date)}.`;
    if (n && e.odo > (n.odo0 || n.odo)) return `The odometer was only ${n.odo.toLocaleString('en-IN')} km later, on ${ds(n.date)}.`;
    return '';
  }

  function months(list, ms) {
    const g = {}, order = []; let prev = null;
    for (const e of list) {
      const m = e.date.slice(0, 7);
      if (!g[m]) { g[m] = { m, cost: 0, income: 0, es: [], ms: [], from: prev, to: prev }; order.push(m); }
      const x = g[m]; x.es.push(e); x.cost += cost(e); x.income += inc(e);
      if (ms[e.id]) x.ms.push(ms[e.id]);
      if (e.odo) { if (x.from === null) x.from = e.odo0 || e.odo; if (x.to === null || e.odo > x.to) x.to = e.odo; if (prev === null || e.odo > prev) prev = e.odo; }
    }
    return order.map(m => ({ ...g[m], km: g[m].to !== null ? g[m].to - g[m].from : 0, eff: avgEff(g[m].ms) })).reverse();
  }

  function report(all, from, to) {
    const ms = mileage(all), es = all.filter(e => (!from || e.date >= from) && (!to || e.date <= to));
    const o = es.filter(e => e.odo), sum = t => r2(es.filter(e => e.t === t).reduce((s, e) => s + (e.amt || 0), 0));
    // The reading just before the range is where its distance starts.
    const before = from ? all.filter(e => e.odo && e.date < from).pop() : null;
    const lo = before ? before.odo : o.length ? Math.min(...o.map(e => e.odo0 || e.odo)) : 0, hi = o.length ? Math.max(...o.map(e => e.odo)) : 0;
    const start = from && before ? from : es.length ? es[0].date : today(), end = to && to < today() ? to : today();
    const days = Math.max(1, day(end) - day(start) + 1), km = Math.max(0, hi - lo);
    const fuel = sum('fuel'), service = sum('service'), expense = sum('expense'), income = r2(es.reduce((s, e) => s + inc(e), 0)), total = r2(fuel + service + expense);
    const fl = es.filter(e => e.t === 'fuel'), eff = fl.filter(e => ms[e.id]).map(e => ({ ...ms[e.id], date: e.date, id: e.id }));
    const by = f => { const g = {}; es.forEach(e => f(e).forEach(([k, a]) => { const x = g[k.toLowerCase()] ||= { n: k, a: 0, c: 0 }; x.a += a; x.c++; })); return Object.values(g).sort((a, b) => b.a - a.a || b.c - a.c); };
    // A visit with one total and no prices per job is named after its first job.
    const jobs = by(e => e.t !== 'service' && e.t !== 'expense' ? [] : e.items.some(i => i.amt) ? [...e.items.filter(i => i.amt).map(i => [i.n, i.amt]), ...(e.amt - e.items.reduce((s, i) => s + (i.amt || 0), 0) > .5 ? [['Other charges', e.amt - e.items.reduce((s, i) => s + (i.amt || 0), 0)]] : [])] : [[e.items[0]?.n || 'Other', e.amt || 0]]);
    const income_ = by(e => inc(e) ? [[e.t === 'trip' ? 'Trip fares' : e.name || 'Other', e.amt]] : []);
    const st = {}; fl.forEach(e => { if (e.place && e.vol && e.amt) { const x = st[e.place.toLowerCase()] ||= { n: e.place, a: 0, v: 0, c: 0 }; x.a += e.amt; x.v += e.vol; x.c++; } });
    return { es, start, end, days, km, fuel, service, expense, income, total, fl, eff, avg: avgEff(eff), jobs, income_, stations: Object.values(st).map(s => ({ ...s, p: s.a / s.v })).sort((a, b) => a.p - b.p), vol: fl.reduce((s, e) => s + (e.vol || 0), 0) };
  }

  // Months, quarters or years, whichever leaves a readable number of columns. Empty periods stay in.
  function periods(es, start, end) {
    const mi = s => +s.slice(0, 4) * 12 + +s.slice(5, 7) - 1, a = mi(start), z = Math.max(a, mi(end)), n = z - a + 1, step = n <= 13 ? 1 : n <= 39 ? 3 : 12;
    const b = Math.floor(a / step), out = [];
    for (let i = b; i <= Math.floor(z / step); i++) { const m = i * step, y = Math.floor(m / 12), k = m % 12; out.push({ l: step === 1 ? MON[k] : step === 3 ? 'Q' + (k / 3 + 1) : '' + y, l2: step < 12 && (i === b || k === 0) ? '' + y : '', full: step === 1 ? `${MON[k]} ${y}` : step === 3 ? `${MON[k]} to ${MON[k + 2]} ${y}` : '' + y, fuel: 0, service: 0, expense: 0, income: 0 }); }
    es.forEach(e => { const o = out[Math.floor(mi(e.date) / step) - b], k = e.t === 'trip' ? 'income' : e.t; if (o && o[k] !== undefined) o[k] += e.amt || 0; });
    return out;
  }

  /* ---------- CSV ---------- */
  function rows(text, sep) {
    const out = []; let r = [], c = '', q = false, was = false;
    const endC = () => { r.push(was ? c : c.trim()); c = ''; was = false; }, endR = () => { endC(); if (r.some(x => x !== '')) out.push(r); r = []; };
    for (let i = 0; i < text.length; i++) {
      const h = text[i];
      if (q) { if (h === '"') { if (text[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += h; }
      else if (h === '"' && !c.trim()) { q = true; was = true; c = ''; }
      else if (h === sep) endC(); else if (h === '\n') endR(); else if (h !== '\r') c += h;
    }
    if (c || r.length) endR();
    return out;
  }
  function num(s, sep) {
    s = String(s ?? '').replace(/[^\d.,-]/g, ''); if (!/\d/.test(s)) return 0;
    const c = s.lastIndexOf(','), d = s.lastIndexOf('.');
    if (c > -1 && d > -1) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (c > -1) s = sep !== ';' && /^-?\d{1,3}(,\d{2,3})*,\d{3}$/.test(s) ? s.replace(/,/g, '') : s.replace(/,(?=.*,)/g, '').replace(',', '.');
    return parseFloat(s) || 0;
  }
  function date(s) {
    s = String(s || '').trim(); let m, y, mo, d;
    if (m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)) [, y, mo, d] = m;
    else if (m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/)) { [, d, mo, y] = m; if (+mo > 12) [d, mo] = [mo, d]; }
    else return null;
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return null;
    const iso = `${y}-${pad(+mo)}-${pad(+d)}`; if (fromDay(day(iso)) !== iso) return null;
    const t = s.slice(m[0].length).match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?/i); let h = t ? +t[1] : 0;
    if (t?.[3]) h = h % 12 + (/p/i.test(t[3]) ? 12 : 0);
    return { date: iso, time: t ? pad(h) + ':' + t[2] : '' };
  }
  const clean = s => String(s || '').replace(/%u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).trim().slice(0, 500);
  const fuelName = s => { s = clean(s); return /^(gasoline|petrol|gas|regular)$/i.test(s) ? 'Petrol' : /compressed|natural gas|^cng/i.test(s) ? 'CNG' : /electric/i.test(s) ? 'Electric' : s || 'Petrol'; };
  const sepOf = t => { const n = c => t.split('\n').slice(0, 6).join('\n').split(c).length; return n(';') > n(',') ? ';' : n('\t') > n(',') ? '\t' : ','; };
  const NO = /^(no|não|nao|nein|non|нет|false|0|n)$/i;

  // Drivvo writes one block per kind of record. English headings are looked up by name, any other language by position.
  function drivvo(text) {
    const sep = sepOf(text), rs = rows(text, sep), groups = {}, bad = [], skipped = {}; let sec = '', H = null, visits = {};
    const G = n => groups[n] ||= { name: n, entries: [] };
    for (const r of rs) {
      if (/^#/.test(r[0])) { sec = r[0].replace(/[#\s]/g, '').toLowerCase(); H = null; continue; }
      if (!H) { H = r.map(x => x.toLowerCase()); continue; }
      const off = /vehicle/.test(H[0]) ? 1 : 0, vn = off ? clean(r[0]) : '';
      const at = (re, p) => { const i = H.findIndex(h => re.test(h)); return r[i > -1 ? i : p < 0 ? -1 : p + off] ?? ''; };
      const kind = /^(refuel|reabast|abast|fuel)/.test(sec) ? 'fuel' : /^serv/.test(sec) ? 'service' : /^(expense|gasto|despesa)/.test(sec) ? 'expense' : /^(income|receita|ingreso)/.test(sec) ? 'income' : /^route/.test(sec) ? 'trip' : '';
      if (!kind) { if (!/^(vehicle|setting|driver)/.test(sec)) skipped[sec] = (skipped[sec] || 0) + 1; continue; }
      const d = date(at(/^date$/, 1)) || (kind === 'trip' && date(at(/date/, 1)));
      if (!d) { bad.push(r); continue; }
      const N = (re, p) => num(at(re, p), sep), base = { t: kind, ...d, odo: Math.round(N(/odomet/, 0)) || null, note: [clean(at(/^note/, -1)), clean(at(/^payment/, -1)) && 'Paid by ' + clean(at(/^payment/, -1))].filter(Boolean).join('. ') };
      if (kind === 'fuel') {
        const pl = clean(at(/station/, -1)), f = (n, p, a, v, full) => G(vn).entries.push({ ...base, fuel: fuelName(n), price: p, amt: r2(a), vol: v, full: !NO.test(String(full).trim()), place: pl });
        const i = H.findIndex(h => /^price/.test(h)), v = N(/^volume/, 5), a = N(/^total/, 4);
        if (!a && !v) { bad.push(r); continue; }
        f(at(/^fuel( type)?$/, 2), N(/^price/, 3), a, v, at(/filled|^full/, 6));
        [5, 10].forEach(s => { if (i < 0) return; const k = i + s, vv = num(r[k + 2], sep); if (/^price/.test(H[k]) && vv > 0) f(r[k - 1], num(r[k], sep), num(r[k + 1], sep), vv, r[k + 3]); });
      } else if (kind === 'service' || kind === 'expense') {
        const a = r2(N(/^(total|value|amount)/, 2)), n = clean(at(/^type/, 3)) || (kind === 'service' ? 'Service' : 'Expense'), pl = clean(at(/location/, 4)), ti = clean(at(/^title/, -1));
        const k = [vn, kind, d.date, d.time, base.odo].join('|');
        let e = visits[k]; if (!e) { e = visits[k] = { ...base, items: [], amt: 0, place: pl }; G(vn).entries.push(e); }
        e.items.push({ n, amt: a }); e.amt = r2(e.amt + a);
        [base.note, ti].forEach(x => { if (x && !e.note.includes(x)) e.note = e.note ? e.note + '. ' + x : x; }); if (!e.place) e.place = pl;
      } else if (kind === 'income') G(vn).entries.push({ ...base, amt: r2(N(/^(total|value|amount)/, 2)), name: clean(at(/^type/, 3)) || 'Income' });
      else { const o0 = Math.round(N(/(initial|start).*odomet|odomet.*(initial|start)/, -1)), o1 = Math.round(N(/(final|end).*odomet|odomet.*(final|end)/, -1)); G(vn).entries.push({ ...base, odo: o1 || base.odo, odo0: o0 || null, from: clean(at(/^origin/, -1)), to: clean(at(/^destination/, -1)), name: clean(at(/^reason/, -1)) }); }
    }
    return { kind: 'Drivvo', groups: Object.values(groups), bad: bad.length, skipped };
  }

  const COLS = ['Vehicle', 'Kind', 'Date', 'Time', 'Odometer', 'Amount', 'Fuel', 'Volume', 'Price', 'Full tank', 'Missed fill before', 'Items', 'Place', 'Trip start odometer', 'From', 'To', 'Checklist', 'Note'];
  // A leading = + - @ would run as a formula in a spreadsheet, so those cells get an apostrophe.
  const q = s => { s = String(s ?? ''); if (/^[=+\-@\t]/.test(s) && isNaN(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function toCSV(S) {
    const nm = Object.fromEntries(S.vehicles.map(v => [v.id, v.name]));
    return '\ufeff' + [COLS, ...asc(S.entries).map(e => [nm[e.vid], e.t, e.date, e.time, e.odo, e.amt, e.fuel, e.vol, e.price, e.t === 'fuel' ? e.full === false ? 'No' : 'Yes' : '', e.missed ? 'Yes' : '', e.items ? e.items.map(i => e.t === 'check' ? (i.ok ? '[x] ' : '[ ] ') + i.n : i.n + (i.amt ? '=' + i.amt : '')).join('; ') : e.name, e.place, e.odo0, e.from, e.to, e.t === 'check' ? e.name : '', e.note])].map(r => r.map(q).join(',')).join('\r\n');
  }
  function ownCSV(text) {
    const sep = sepOf(text), rs = rows(text, sep), H = rs[0], groups = {}; let bad = 0;
    for (const r of rs.slice(1)) {
      const g = n => { const s = r[H.indexOf(n)] ?? ''; return /^'[=+\-@]/.test(s) ? s.slice(1) : s; }, d = date(g('Date') + ' ' + g('Time')), t = g('Kind'), n = k => num(g(k), sep);
      if (!d || !['fuel', 'service', 'expense', 'income', 'trip', 'reading', 'check'].includes(t)) { bad++; continue; }
      const e = { t, ...d, odo: n('Odometer') || null, note: clean(g('Note')) }, it = g('Items');
      if (t !== 'reading' && t !== 'check') e.amt = n('Amount');
      if (t === 'fuel') Object.assign(e, { fuel: g('Fuel') || 'Petrol', vol: n('Volume'), price: n('Price'), full: !NO.test(g('Full tank')), missed: /^y/i.test(g('Missed fill before')) });
      if (t === 'service' || t === 'expense') e.items = it.split('; ').filter(Boolean).map(x => { const m = x.match(/^(.*)=([\d.]+)$/); return m ? { n: m[1], amt: +m[2] } : { n: x }; });
      else if (t === 'check') e.items = it.split('; ').filter(Boolean).map(x => ({ n: x.slice(4), ok: x.startsWith('[x]') })), e.name = clean(g('Checklist')) || 'Checklist'; else if (it) e.name = it;
      if (g('Place')) e.place = clean(g('Place')); if (t === 'trip') Object.assign(e, { odo0: n('Trip start odometer') || null, from: g('From'), to: g('To') });
      const v = clean(g('Vehicle')); (groups[v] ||= { name: v, entries: [] }).entries.push(e);
    }
    return { kind: 'spreadsheet', groups: Object.values(groups), bad, skipped: {} };
  }

  // A backup may have been edited or damaged, so only known fields of the right type are taken from it.
  function backup(j) {
    if (!Array.isArray(j.vehicles) || !Array.isArray(j.entries)) throw Error('This is not a backup from this app.');
    const data = clean_(j); return { kind: 'backup', data, lost: j.vehicles.length + j.entries.length - data.vehicles.length - data.entries.length };
  }
  function clean_(j) {
    const id = x => /^[\w-]{1,40}$/.test(x) ? x : null, s = (x, n = 500) => typeof x === 'string' ? x.slice(0, n) : '', f = x => typeof x === 'number' && isFinite(x) ? x : null, D = x => { const d = typeof x === 'string' && date(x); return d ? d.date : ''; };
    const out = { vehicles: [], entries: [], rem: [], cur: s(j.cur, 4) || '₹' }, has = new Set();
    for (const v of j.vehicles) if (v && id(v.id) && s(v.name)) { has.add(v.id); out.vehicles.push({ id: v.id, name: s(v.name, 40), type: ['car', 'bike', 'scooter', 'truck'].includes(v.type) ? v.type : 'car', make: s(v.make, 60), plate: s(v.plate, 16), fuel: s(v.fuel, 20) || 'Petrol', tank: f(v.tank), year: f(v.year), color: /^#[0-9a-f]{6}$/i.test(v.color) ? v.color : '#2f6fd0', odo0: f(v.odo0), note: s(v.note), off: !!v.off, m: f(v.m) || 0 }); }
    for (const e of j.entries) if (e && id(e.id) && has.has(e.vid) && D(e.date) && ['fuel', 'service', 'expense', 'income', 'trip', 'reading', 'check'].includes(e.t)) {
      const o = { id: e.id, vid: e.vid, t: e.t, date: D(e.date), time: /^\d\d:\d\d$/.test(e.time) ? e.time : '', odo: f(e.odo), note: s(e.note), m: f(e.m) || 0 };
      ['amt', 'vol', 'price', 'odo0'].forEach(k => { if (f(e[k]) !== null) o[k] = e[k]; }); ['fuel', 'place', 'name', 'from', 'to'].forEach(k => { if (s(e[k])) o[k] = s(e[k], 120); });
      if (e.t === 'fuel') { o.full = e.full !== false; o.missed = !!e.missed; }
      if (['service', 'expense', 'check'].includes(e.t)) o.items = (Array.isArray(e.items) ? e.items : []).filter(i => i && s(i.n)).map(i => e.t === 'check' ? { n: s(i.n, 120), ok: !!i.ok } : { n: s(i.n, 120), ...(f(i.amt) ? { amt: i.amt } : {}) });
      if (id(e.by)) o.by = e.by; out.entries.push(o);
    }
    for (const r of Array.isArray(j.rem) ? j.rem : []) if (r && id(r.id) && has.has(r.vid) && s(r.name)) out.rem.push({ id: r.id, vid: r.vid, name: s(r.name, 120), kind: r.kind === 'expense' ? 'expense' : 'service', once: !!r.once, km: f(r.km), months: f(r.months), lastDate: D(r.lastDate), lastOdo: f(r.lastOdo), date: D(r.date), odo: f(r.odo), made: D(r.made) || today(), m: f(r.m) || 0, ...(r.pub && typeof r.pub === 'object' ? { pub: { date: D(r.pub.date), odo: f(r.pub.odo), done: !!r.pub.done } } : {}) });
    return out;
  }

  function read(text) {
    text = text.replace(/^\ufeff/, '').trim(); if (!text) throw Error('That file is empty.');
    if (text[0] === '{') { let j; try { j = JSON.parse(text); } catch { throw Error('That backup file is damaged and could not be read.'); } return backup(j); }
    if (/^"?Vehicle"?[,;\t]"?Kind/.test(text)) return ownCSV(text);
    if (/^\W*#/.test(text) || /^"?##?\s*\w/m.test(text)) { const r = drivvo(text); if (r.groups.length) return r; throw Error('No refuelling, service or expense records were found in that file.'); }
    throw Error('This file type is not one the app knows. Use a CSV exported from Drivvo, or a backup or spreadsheet saved from this app.');
  }

  const print = e => [e.t, e.date, e.odo || 0, Math.round((e.amt || 0) * 100), e.t === 'trip' ? e.to : '', e.t === 'check' ? e.name : ''].join('|');
  function fresh(have, add) { const n = {}; have.forEach(e => n[print(e)] = (n[print(e)] || 0) + 1); return add.filter(e => { const k = print(e); if (n[k] > 0) { n[k]--; return false; } return true; }); }
  function merge(S, d) { const c = { v: 0, e: 0, r: 0, u: 0 }; [['vehicles', 'v'], ['entries', 'e'], ['rem', 'r']].forEach(([k, n]) => { const at = new Map(S[k].map((x, i) => [x.id, i])); d[k].forEach(x => { const i = at.get(x.id); if (i === undefined) { S[k].push(x); c[n]++; } else if ((x.m || 0) > (S[k][i].m || 0)) { S[k][i] = x; c.u++; } }); }); return c; }

  function ics(list) {
    const T = s => String(s).replace(/[\\,;]/g, '\\$&').replace(/\n/g, '\\n'), c = s => s.replace(/-/g, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vehicle Diary//EN', ...list.flatMap(x => ['BEGIN:VEVENT', 'UID:' + x.id + '@vehicle-diary', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART;VALUE=DATE:' + c(x.date), 'SUMMARY:' + T(x.title), 'DESCRIPTION:' + T(x.text), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P3D', 'DESCRIPTION:' + T(x.title), 'END:VALARM', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT9H', 'DESCRIPTION:' + T(x.title), 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
  }
  return { today, nowT, day, fromDay, addM, MON, dm, dmy, ds, uid, r2, unit, cost, inc, asc, odoNow, mileage, avgEff, pace, nextFill, names, same, lastOf, due, odoClash, months, report, periods, num, date, read, toCSV, fresh, merge, ics, clean: clean_ };
})();
if (typeof module !== 'undefined') module.exports = L;
