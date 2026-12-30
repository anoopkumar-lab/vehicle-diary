// Screens, storage and everything you can tap.
const $ = s => document.querySelector(s), KEY = 'vehicle-diary';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const nf = (n, d = 0) => (+n || 0).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d });
const km = n => nf(n) + ' km';
const rs = (n, d) => esc(S.cur) + nf(n, d ?? (Math.abs(n % 1) > .004 ? 2 : 0));
const blank = () => ({ v: 1, vehicles: [], entries: [], rem: [], cur: '₹', active: null, saved: 0, since: 0, hide: {} });
let S = blank(), tab = 'history', rt = 'all', range = 'all', cust = {}, find = null, more = 60, broken = false, memo = null;

const cv = () => S.vehicles.find(v => v.id === S.active);
const mine = () => memo && memo.id === S.active ? memo.l : (memo = { id: S.active, l: L.asc(S.entries, S.active) }).l;
const odoN = () => cv() ? L.odoNow(cv(), S.entries) : 0;
// Someone driving another person's vehicle sees only their own records on it.
const driver = (v = cv()) => v?.c?.role === 'driver';
// A family member sees everything and adds anything, but changes only their own records and not the vehicle.
const family = (v = cv()) => v?.c?.role === 'family';
const locked = e => !!e && family(S.vehicles.find(v => v.id === e.vid)) && !!e.by && e.by !== S.sync?.uid;
const shared = v => Object.values(v?.c?.people || {}).filter(p => p.role).length > 1 || Object.keys(v?.c?.people || {}).length > 1;
const whoIs = e => { const v = S.vehicles.find(v => v.id === e.vid); return shared(v) ? (e.by && v.c.people[e.by]?.n) || (e.by ? 'Someone who left' : S.sync?.name || '') : ''; };
const rems = vid => { const v = S.vehicles.find(x => x.id === vid), l = L.asc(S.entries, vid), o = L.odoNow(v, S.entries); return S.rem.filter(r => r.vid === vid).map(r => ({ r, d: L.due(driver(v) ? r : { ...r, pub: null }, l, o) })).filter(x => !x.d.done).sort((a, b) => a.d.rank - b.d.rank); };

function load() {
  let t = null; try { t = localStorage.getItem(KEY); } catch { broken = true; }
  if (t) try { S = { ...blank(), ...JSON.parse(t) }; } catch { try { localStorage.setItem(KEY + '-damaged', t); } catch { } }
  if (!cv()) S.active = (S.vehicles.find(v => !v.off) || S.vehicles[0])?.id || null; memo = null;
}
function save(quiet) {
  memo = null; if (!quiet) { S.since++; try { localStorage.removeItem(KEY + '-undo'); } catch { } }
  try { localStorage.setItem(KEY, JSON.stringify(S)); broken = false; } catch { broken = true; }
  render(); C.later();
}
function render_() { if (find === null) { const y = scrollY; render(); scrollTo(0, y); } }

/* ---------- sheets, toast, back button ---------- */
let deep = false, back = null;
function sheet(html, cls = '') {
  $('#toast').innerHTML = ''; const s = $('#sheet'), was = !$('#veil').hidden; if (!was) back = document.activeElement;
  s.className = cls; s.innerHTML = html; $('#veil').hidden = false; document.body.classList.add('lock');
  if (!was) { s.focus(); if (!deep) try { history.pushState({ s: 1 }, ''); deep = true; } catch { } }
}
function shut(pop) {
  if ($('#veil').hidden) return; $('#veil').hidden = true; $('#sheet').innerHTML = ''; document.body.classList.remove('lock'); fm = null; imp = null; draft();
  if (!pop && deep) try { history.back(); } catch { } deep = false; if (back?.isConnected) back.focus(); back = null;
  if (queue.length) setTimeout(nextShared, 400);
}
let tt = 0, act = null;
function toast(m, a) {
  act = a ? a[1] : null; $('#toast').innerHTML = `<div><span>${esc(m)}</span>${a ? `<button data-a="toast">${esc(a[0])}</button>` : ''}</div>`;
  clearTimeout(tt); tt = setTimeout(() => $('#toast').innerHTML = '', a ? 9000 : 3500);
}

/* ---------- shared pieces ---------- */
const rowName = e => e.t === 'fuel' ? e.fuel || 'Fuel' : e.items && e.t !== 'check' ? e.items[0]?.n || T[e.t].n : e.t === 'trip' ? [e.from, e.to].filter(Boolean).join(' to ') || 'Trip' : e.t === 'reading' ? 'Odometer reading' : e.name || T[e.t].n;
function row(e, ms) {
  const m = ms[e.id], bits = [];
  if (e.t === 'trip' && e.odo0) bits.push(km(e.odo - e.odo0)); if (e.odo) bits.push(km(e.odo));
  if (e.t === 'fuel') { if (m) bits.push(`<b class="small" style="color:var(--ink)">${nf(m.eff, 1)} km/${m.u}</b>`); if (e.vol) bits.push(nf(e.vol, 2) + ' ' + L.unit(e.fuel)); if (!m && e.price) bits.push(rs(e.price) + '/' + L.unit(e.fuel)); if (e.full === false) bits.push('part fill'); }
  if (e.t === 'check') bits.push(`${e.items.filter(i => i.ok).length} of ${e.items.length} fine`);
  const w = whoIs(e); if (w) bits.push(esc(w)); if (find !== null && e.place) bits.push(esc(e.place)); if (find !== null && e.note) bits.push(esc(e.note));
  return `<button class="row" data-a="edit" data-v="${e.id}"><span class="disc ${e.t}" style="--c:${T[e.t].c}">${icon(e.t)}</span><span class="m"><b>${esc(rowName(e))}${e.items?.length > 1 && e.t !== 'check' ? ` <span class="n">+${e.items.length - 1}</span>` : ''}</b><small>${bits.join(' · ')}</small></span><span class="e"><b>${e.amt ? (L.inc(e) ? '+' : '') + rs(e.amt) : ''}</b><small>${L.dm(e.date)}</small></span></button>`;
}
const left = d => { const a = []; if (d.km !== null) a.push(d.km < 0 ? km(-d.km) + ' over' : d.km === 0 ? 'due now' : 'in ' + km(d.km)); if (d.days !== null) a.push(d.days < 0 ? (d.days === -1 ? '1 day' : nf(-d.days) + ' days') + ' late' : d.days === 0 ? 'today' : d.days === 1 ? 'tomorrow' : 'in ' + nf(d.days) + ' days'); const s = a.join(' or '); return s[0].toUpperCase() + s.slice(1); };
const stc = { over: 'over', soon: 'soon', ok: 'okk' };
const target = d => [d.at !== null ? km(d.at) : '', d.date ? L.ds(d.date) : ''].filter(Boolean).join(' or ');

const bar = extra => { const v = cv(); return `<div class="bar"><button class="who" data-a="vehicles" aria-label="Change vehicle, ${esc(v.name)} is open"><span>${esc(v.name)}</span>${icon('down')}</button>${extra}</div>`; };
const srch = `<button class="ib" data-a="find" aria-label="Search">${icon('search')}</button>`;

/* ---------- History ---------- */
function history_() {
  const v = cv(), all = mine(), ms = driver() ? {} : L.mileage(all);
  if (find !== null) {
    return `<header class="top"><div class="wrap"><div class="bar"><button class="ib" data-a="find" aria-label="Close search">${icon('back')}</button><div style="flex:1;color:var(--ink)"><input id="q" type="search" placeholder="Oil, insurance, a station, 2025" aria-label="Search records" value="${esc(find)}"></div></div></div></header><div class="wrap" id="hits">${hits(ms)}</div>`;
  }
  const R = rems(v.id), nx = driver() ? null : L.nextFill(all), sug = driver() ? [] : REM(v).filter(r => !S.hide[v.id + r[0]] && !S.rem.some(x => x.vid === v.id && L.same(x.name, r[0])) && (L.lastOf(all, r[0]) || ['Insurance', 'General Service'].includes(r[0])));
  const nd = nx && L.day(nx.date) - L.day(L.today()), nk = nx && nx.odo - odoN();
  const cards = [
    ...(S.since >= 10 && !C.signed ? [`<div><b>Keep a backup</b><small>${S.saved ? 'Last one ' + L.ds(S.saved) : 'Your records are only on this phone'}</small><button class="lnk" data-a="data">Back up now</button></div>`] : []),
    ...R.map(({ r, d }) => `<button data-a="rem" data-v="${r.id}"><b>${esc(r.name)}</b><small>${target(d)}</small><span class="st ${stc[d.st]}">${left(d)}</span></button>`),
    ...(nx ? [`<div><b>Next ${L.unit(v.fuel) === 'kWh' ? 'charge' : 'refuelling'}</b><small>About ${km(nx.odo)} or ${L.ds(nx.date)}</small><span class="st">${nk <= 0 || nd < 0 ? 'Any day now' : `In ${km(nk)}${nd ? ` or ${nd} day${nd > 1 ? 's' : ''}` : ', maybe today'}`}</span></div>`] : []),
    ...(all.length ? sug.slice(0, 2) : []).map(r => { const l = L.lastOf(all, r[0]); return `<div><b>${esc(r[0])}</b><small>${l ? 'Last one ' + L.ds(l.date) : 'No reminder yet'}</small><p><button class="lnk" data-a="sug" data-v="${esc(r[0])}">Set a reminder</button><button class="lnk mut" data-a="hide" data-v="${esc(r[0])}">Hide</button></p></div>`; })
  ];
  const M = L.months(all, ms); let n = 0, h = '';
  for (let i = 0; i < M.length && n < more; i++) {
    const m = M[i], p = M.slice(i + 1).find(x => x.eff), y = m.m.slice(0, 4), ch = m.eff && p ? (m.eff / p.eff - 1) * 100 : 0; n += m.es.length;
    const say = Math.abs(ch) >= 5 ? `Mileage ${nf(Math.abs(ch))}% ${ch > 0 ? 'better' : 'lower'} than ${L.MON[p.m.slice(5) - 1]}${p.m.slice(0, 4) !== y ? ' ' + p.m.slice(0, 4) : ''}` : m.km > 0 && m.cost && !driver() ? `${rs(m.cost / m.km, 2)} per km` : '';
    h += `<div class="stone"><div class="ms"><i></i><span>${L.MON[m.m.slice(5) - 1]}<small>${y}</small></span></div><p><b>${rs(m.cost, 0)}</b><br><small>${[m.km > 0 && !driver() ? km(m.km) : '', m.eff ? nf(m.eff, 1) + ' km/' + m.ms[0].u : '', m.income ? rs(m.income) + ' income' : ''].filter(Boolean).join(' · ')}${say ? `<br>${say}` : ''}</small></p></div>` + m.es.slice().reverse().map(e => row(e, ms)).join('');
  }
  return `<header class="top"><div class="wrap">${bar(srch)}<div class="scene"><div class="l">${plate(v)}${odo(odoN())}</div>${pic(v)}</div></div><div class="road"></div></header>
  <div class="wrap">${broken ? `<p class="note w">${icon('warn')}<span>This browser is not letting the app save. Export a backup before you close it.</span></p>` : ''}${cards.length ? `<div class="strip">${cards.join('')}</div>` : ''}
  ${all.length ? h + (n < all.length ? `<button class="btn" style="margin-top:16px" data-a="more">Show older records</button>` : '') : `<div class="none"><h2>Nothing logged yet</h2><p>Start with your next fill, ${driver() ? 'and it reaches the owner too.' : 'or bring in your old records.'}</p><button class="btn go" data-a="new" data-v="fuel">Log a refuelling</button>${driver() ? '' : '<button class="btn" data-a="import">Import from Drivvo or a backup</button>'}</div>`}</div>`;
}
function hits(ms) {
  const q = find.trim().toLowerCase().split(/\s+/).filter(Boolean), r = !q.length ? [] : mine().filter(e => { const s = [T[e.t].n, rowName(e), ...(e.items || []).map(i => i.n), e.place, e.note, e.from, e.to, e.name, whoIs(e), e.amt, e.odo, L.dmy(e.date), e.date].join(' ').toLowerCase(); return q.every(w => s.includes(w)); }).reverse();
  if (!q.length) return '<p class="none">Search by job, place, note, amount or date.</p>'; if (!r.length) return '<p class="none">No records match that.</p>';
  const c = r.reduce((s, e) => s + L.cost(e), 0); return `<p class="small" style="padding:14px 0 4px">${nf(r.length)} record${r.length > 1 ? 's' : ''}${c ? ', ' + rs(c) + ' in all' : ''}</p>` + r.slice(0, 150).map(e => row(e, ms).replace(L.dm(e.date) + '</small>', L.ds(e.date) + '</small>')).join('');
}

/* ---------- Reports ---------- */
const RANGES = [['all', 'All time'], ['30', '30 days'], ['3m', '3 months'], ['12m', '12 months'], ['yr', 'This year'], ['ly', 'Last year'], ['pick', 'Choose dates']];
const span = () => { const t = L.today(), y = +t.slice(0, 4); return range === '30' ? [L.fromDay(L.day(t) - 29), t] : range === '3m' ? [L.addM(t, -3), t] : range === '12m' ? [L.addM(t, -12), t] : range === 'yr' ? [y + '-01-01', t] : range === 'ly' ? [y - 1 + '-01-01', y - 1 + '-12-31'] : range === 'pick' ? [cust.a || '', cust.b || ''] : ['', '']; };
const CS = [['fuel', 'Fuel'], ['service', 'Service'], ['expense', 'Expenses']];
let charts = [];
const nums = a => `<div class="nums">${a.filter(Boolean).map(([l, v, s]) => `<div><small>${l}</small><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`).join('')}</div>`;
const big = (l, v, s) => `<div class="big"><p>${l}</p><p class="v">${v}</p><p class="mut">${s}</p></div>`;
const chart = (t, o, key = '') => { charts.push(o); const i = charts.length - 1; return `<section class="sec"><h2>${t}</h2>${key}<p class="read mut" id="rd${i}">${o.hint}</p><svg class="chart" id="ch${i}" data-i="${i}" height="210" role="img" aria-label="${esc(t)}. The figures are in the table below."></svg><details><summary>Show as a table</summary><table><thead><tr>${o.head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${o.rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></details></section>`; };
const hbars = (xs, c) => { const m = Math.max(...xs.map(x => x.a), 1); return xs.map(x => `<div class="hb" style="--c:${c}"><p><span>${esc(x.n)} <small style="display:inline">${x.c > 1 ? x.c + ' times' : ''}</small></span><b>${rs(x.a)}</b></p><i style="width:${x.a / m * 100}%"></i></div>`).join(''); };
const stack = (P, cs, t) => chart(t, { type: 'bar', P, cs, hint: 'Tap a column for its figures.', head: ['', ...cs.map(c => c[1]), ...(cs.length > 1 ? ['Total'] : [])], rows: P.slice().reverse().map(p => [p.full, ...cs.map(c => rs(p[c[0]], 0)), ...(cs.length > 1 ? [rs(cs.reduce((s, c) => s + p[c[0]], 0), 0)] : [])]) }, cs.length > 1 ? `<div class="key">${cs.map(c => `<span><i style="--c:var(--${c[0]})"></i>${c[1]}</span>`).join('')}</div>` : '');
const line = (t, pts, c, f) => chart(t, { type: 'line', pts, c, f, hint: 'Tap the line for each fill.', head: ['Date', t], rows: pts.slice().reverse().map(p => [L.dmy(p.d), f(p.y)]) });

// What each person on a shared vehicle added in the period.
function byPerson(es) {
  const g = {}; es.forEach(e => { const n = whoIs(e), x = g[n] ||= { n, c: 0, fuel: 0, a: 0, inc: 0, km: 0 }; x.c++; x.a += L.cost(e); if (e.t === 'fuel') x.fuel += e.amt || 0; x.inc += L.inc(e); if (e.t === 'trip' && e.odo0) x.km += Math.max(0, e.odo - e.odo0); });
  return `<section class="sec"><h2>By person</h2>${Object.values(g).sort((a, b) => b.a - a.a).map(x => `<button class="row" data-a="who" data-v="${esc(x.n)}"><span class="m"><b>${esc(x.n)}</b><small>${[nf(x.c) + ' record' + (x.c > 1 ? 's' : ''), x.km ? km(x.km) + ' of trips' : '', x.fuel ? rs(x.fuel, 0) + ' fuel' : '', x.inc ? rs(x.inc, 0) + ' income' : ''].filter(Boolean).join(' · ')}</small></span><span class="e"><b>${rs(x.a, 0)}</b></span></button>`).join('')}</section>`;
}
function reports() {
  charts = []; const all = mine(), [a, b] = span(), R = L.report(all, a, b), P = L.periods(R.es, R.start, R.end); let h = '';
  const sub = `${nf(R.es.length)} record${R.es.length === 1 ? '' : 's'}, ${R.es.length ? L.dmy(R.start) + ' to ' + L.dmy(R.end) : 'none in this period'}`;
  if (family() && rt === 'income') rt = 'all';
  if (driver()) {
    const t = R.es.filter(e => e.t === 'trip'), f = R.fl.length; rt = 'all';
    h = big('You have logged', rs(R.total, 0), sub) + nums([['Fuel', rs(R.fuel, 0), `${nf(f)} fill${f === 1 ? '' : 's'}`], ['Expenses', rs(R.expense, 0)], ['Trips', nf(t.length)], ['Trip distance', km(t.reduce((s, e) => s + Math.max(0, e.odo - (e.odo0 || e.odo)), 0))], ['Fares collected', rs(R.income, 0)], ['Fares after costs', (R.income - R.total < 0 ? '−' : '') + rs(Math.abs(R.income - R.total), 0)]]) + (R.total ? stack(P, [CS[0], CS[2]], 'Over time') : '') + '<p class="small" style="margin-top:18px">You see only the records you added. The owner sees the full reports.</p>';
  } else if (rt === 'all') h = big('You have spent', rs(R.total, 0), sub) + (R.total ? `<div class="split">${CS.filter(c => R[c[0]]).map(c => `<i style="--c:var(--${c[0]});flex:${R[c[0]]}"></i>`).join('')}</div><div class="key">${CS.map(c => `<span><i style="--c:var(--${c[0]})"></i>${c[1]} ${rs(R[c[0]], 0)}</span>`).join('')}</div>` : '')
    + nums([['Cost per km', R.km ? rs(R.total / R.km, 2) : 'No distance yet'], ['Cost per day', rs(R.total / R.days, 2)], ['Distance', km(R.km), nf(R.km / R.days) + ' km a day'], ['Mileage', R.avg ? nf(R.avg, 1) + ' km/' + R.eff[0].u : 'Needs two full fills'], R.income && !family() ? ['Income', rs(R.income, 0)] : 0, R.income && !family() ? ['Balance', (R.income - R.total < 0 ? '−' : '') + rs(Math.abs(R.income - R.total), 0)] : 0]) + (R.total ? stack(P, CS, 'Spending over time') : '') + (shared(cv()) && !family() && R.es.length ? byPerson(R.es) : '');
  if (rt === 'fuel') {
    const e = R.eff, s = e.slice().sort((x, y) => x.eff - y.eff), u = e[0]?.u || L.unit(cv().fuel), pr = R.fl.filter(f => f.price), z = e[e.length - 1];
    h = big('Average mileage', R.avg ? `${nf(R.avg, 1)} km/${u}` : 'Not yet', R.avg ? `From ${nf(e.length)} full tank${e.length > 1 ? 's' : ''}, over ${km(e.reduce((q, x) => q + x.dist, 0))}` : 'Fill to full twice and it appears here.')
      + (R.fl.length ? nums([z ? ['Latest', nf(z.eff, 1), L.ds(z.date)] : 0, s.length ? ['Best', nf(s[s.length - 1].eff, 1), L.ds(s[s.length - 1].date)] : 0, s.length ? ['Lowest', nf(s[0].eff, 1), L.ds(s[0].date)] : 0, ['Fuel cost per km', R.km ? rs(R.fuel / R.km, 2) : '–'], ['Spent on fuel', rs(R.fuel, 0), `${nf(R.fl.length)} fills`], ['Fuel bought', nf(R.vol, 1) + ' ' + u, R.fl.length ? 'about ' + rs(R.fuel / R.fl.length, 0) + ' a fill' : '']]) : '')
      + (e.length > 1 ? line(`Mileage, km/${u}`, e.map(x => ({ d: x.date, y: x.eff })), 'var(--fuel)', v => nf(v, 1)) : '') + (pr.length > 1 ? line(`Price per ${u}`, pr.map(x => ({ d: x.date, y: x.price })), 'var(--service)', v => rs(v, 2)) : '')
      + (R.stations.length ? `<section class="sec"><h2>Average price by station</h2><p class="mut small">Prices change over time, so compare stations you used in the same period.</p><table><thead><tr><th>Station</th><th>Fills</th><th>Per ${u}</th></tr></thead><tbody>${R.stations.sort((x, y) => y.c - x.c).slice(0, 12).map(x => `<tr><td>${esc(x.n)}</td><td>${x.c}</td><td>${rs(x.p, 2)}</td></tr>`).join('')}</tbody></table></section>` : '');
  }
  if (rt === 'cost') h = big('Service and expenses', rs(R.service + R.expense, 0), `Service ${rs(R.service, 0)}, expenses ${rs(R.expense, 0)}`) + (R.jobs.length ? stack(P, CS.slice(1), 'Over time') + `<section class="sec"><h2>Where it went</h2>${hbars(R.jobs.slice(0, 15), 'var(--service)')}</section>` : '<p class="none">No services or expenses in this period.</p>');
  if (rt === 'income') h = big('Income', rs(R.income, 0), R.income ? `Balance after costs ${R.income - R.total < 0 ? '−' : ''}${rs(Math.abs(R.income - R.total), 0)}` : 'Log rent, rides or refunds and they add up here.') + (R.income ? stack(P, [['income', 'Income']], 'Over time') + `<section class="sec"><h2>Where it came from</h2>${hbars(R.income_, 'var(--income)')}</section>` : '');
  return `<header class="top"><div class="wrap">${bar(`<button class="ib" data-a="share" aria-label="Share this summary">${icon('share')}</button>`)}<div class="tabs" ${driver() ? 'hidden' : ''}>${[['all', 'Overview'], ['fuel', 'Fuel'], ['cost', 'Costs'], ['income', 'Income']].filter(([k]) => k !== 'income' || !family()).map(([k, n]) => `<button data-a="rt" data-v="${k}" aria-pressed="${rt === k}">${n}</button>`).join('')}</div></div></header>
  <div class="wrap"><div class="chips one" style="padding-top:14px">${RANGES.map(([k, n]) => `<button class="chip" data-a="range" data-v="${k}" aria-pressed="${range === k}">${n}</button>`).join('')}</div>${range === 'pick' ? `<div class="two"><label class="f"><span>From</span><input type="date" id="ra" value="${esc(cust.a || '')}"></label><label class="f"><span>To</span><input type="date" id="rb" value="${esc(cust.b || '')}"></label></div>` : ''}${h}</div>`;
}

const nice = (lo, hi, n) => { const r = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(r)), s = [1, 2, 2.5, 5, 10].find(x => x * p >= r) * p, a = Math.floor(lo / s) * s, o = []; for (let v = a; v < hi + s * .999; v += s) o.push(+v.toFixed(6)); return o; };
const short = v => v >= 1e7 ? +(v / 1e7).toFixed(1) + ' Cr' : v >= 1e5 ? +(v / 1e5).toFixed(1) + ' L' : v >= 1e4 ? +(v / 1e3).toFixed(1) + 'K' : nf(v);
function drawCharts() {
  document.querySelectorAll('.chart').forEach(el => {
    const c = charts[el.dataset.i], W = el.clientWidth, H = 210, B = H - 36, X0 = 44; if (!c || !W) return; let g = '';
    if (c.type === 'bar') {
      const tot = c.P.map(p => c.cs.reduce((s, k) => s + p[k[0]], 0)), tk = nice(0, Math.max(...tot, 1), 4), mx = tk[tk.length - 1], y = v => B - v / mx * (B - 10), bw = (W - X0) / c.P.length, w = Math.min(24, bw * .7);
      g = tk.map(t => `<line class="g" x1="${X0}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text x="${X0 - 6}" y="${y(t) + 4}" text-anchor="end">${short(t)}</text>`).join('');
      c.P.forEach((p, i) => { const x = X0 + bw * (i + .5); let v = 0; const on = c.cs.filter(k => p[k[0]] > 0); on.forEach((k, j) => { const a = y(v), top = y(v += p[k[0]]), h = Math.max(1, a - top - (j ? 2 : 0)), last = j === on.length - 1, r = last ? Math.min(4, h, w / 2) : 0; g += `<path d="M${x - w / 2} ${top + h}V${top + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${top + h}z" fill="var(--${k[0]})"/>`; }); if (bw > 21 || i % 2 === 0) g += `<text x="${x}" y="${B + 16}" text-anchor="middle">${p.l}</text>`; if (p.l2) g += `<text x="${x}" y="${B + 32}" text-anchor="middle">${p.l2}</text>`; });
      c.at = px => Math.max(0, Math.min(c.P.length - 1, Math.floor((px - X0) / bw))); c.x = i => X0 + bw * (i + .5);
      c.say = i => { const p = c.P[i]; return `<b>${p.full}: ${rs(tot[i], 0)}</b>${c.cs.length > 1 ? '<br>' + c.cs.filter(k => p[k[0]]).map(k => `${k[1]} ${rs(p[k[0]], 0)}`).join(', ') : ''}`; };
    } else {
      const d0 = L.day(c.pts[0].d), d1 = Math.max(d0 + 1, L.day(c.pts[c.pts.length - 1].d)), ys = c.pts.map(p => p.y), tk = nice(Math.min(...ys), Math.max(...ys), 4), lo = tk[0], hi = tk[tk.length - 1], y = v => B - (v - lo) / (hi - lo || 1) * (B - 10), x = d => X0 + 6 + (L.day(d) - d0) / (d1 - d0) * (W - X0 - 14);
      g = tk.map(t => `<line class="g" x1="${X0}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text x="${X0 - 6}" y="${y(t) + 4}" text-anchor="end">${+t.toFixed(2)}</text>`).join('') + `<path d="M${c.pts.map(p => x(p.d).toFixed(1) + ' ' + y(p.y).toFixed(1)).join('L')}" fill="none" stroke="${c.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      const z = c.pts[c.pts.length - 1]; g += `<circle cx="${x(z.d)}" cy="${y(z.y)}" r="4.5" fill="${c.c}" stroke="var(--bg)" stroke-width="2"/><text x="${X0 + 6}" y="${B + 18}">${L.dmy(c.pts[0].d)}</text><text x="${W - 4}" y="${B + 18}" text-anchor="end">${L.dmy(z.d)}</text>`;
      c.at = px => { let b = 0, bd = 1e9; c.pts.forEach((p, i) => { const q = Math.abs(x(p.d) - px); if (q < bd) { bd = q; b = i; } }); return b; }; c.x = i => x(c.pts[i].d); c.say = i => `<b>${L.dmy(c.pts[i].d)}: ${c.f(c.pts[i].y)}</b>`;
    }
    el.innerHTML = g + `<line class="cur" y1="4" y2="${B}" visibility="hidden"/>`;
  });
}
const point = e => { const el = e.target.closest?.('.chart'); if (!el) return; const c = charts[el.dataset.i]; if (!c?.at) return; const i = c.at(e.clientX - el.getBoundingClientRect().left), l = el.querySelector('.cur'); l.setAttribute('x1', c.x(i)); l.setAttribute('x2', c.x(i)); l.setAttribute('visibility', 'visible'); $('#rd' + el.dataset.i).innerHTML = c.say(i); };

/* ---------- Reminders and More ---------- */
function reminders() {
  const v = cv(), R = rems(v.id), done = driver() ? [] : S.rem.filter(r => r.vid === v.id && r.once && L.due(r, mine(), odoN()).done), sug = driver() ? [] : REM(v).filter(r => !S.rem.some(x => x.vid === v.id && L.same(x.name, r[0])));
  const others = S.vehicles.filter(x => x.id !== v.id && !x.off).map(x => [x, rems(x.id).filter(y => y.d.st !== 'ok').length]).filter(x => x[1]);
  return `<header class="top"><div class="wrap">${bar(R.some(x => x.d.date || x.d.est) ? `<button class="ib" data-a="ics" aria-label="Add to phone calendar">${icon('cal')}</button>` : '')}</div></header><div class="wrap">
  ${others.map(([x, n]) => `<button class="note" style="width:100%" data-a="open" data-v="${x.id}">${esc(x.name)} also has ${n} due. <span class="lnk">Open</span></button>`).join('')}
  ${R.map(({ r, d }) => { const f = Math.max(r.km && d.km !== null ? 1 - d.km / r.km : 0, r.months && d.days !== null ? 1 - d.days / (r.months * 30.4) : 0); return `<div class="rem"><span class="disc ${r.kind}" style="--c:${T[r.kind].c}">${icon(r.kind)}</span><div class="m"><h3>${esc(r.name)}</h3><p class="mut">${target(d) || 'Add when it was last done'}</p>${d.date || d.at !== null ? `<div class="${stc[d.st]}"><div class="meter"><i style="width:${Math.min(100, Math.max(2, f * 100))}%"></i></div><p class="st">${left(d)}</p></div>` : ''}${d.est && !(d.date && d.date < d.est) ? `<p class="small">At your usual pace, around ${L.ds(d.est)}</p>` : ''}${driver() ? '' : `<div class="a"><button class="lnk" data-a="done" data-v="${r.id}">Log it as done</button><button class="lnk mut" data-a="editRem" data-v="${r.id}">Edit</button></div>`}</div></div>`; }).join('') || '<div class="none"><h2>No reminders yet</h2><p>' + (driver() ? 'The owner has not set any for this vehicle.' : 'Set one below, by distance, by date, or whichever comes first.') + '</p></div>'}
  <button ${driver() ? 'hidden' : ''} class="btn" style="margin-top:18px" data-a="new" data-v="bell">${icon('plus')}New reminder</button>
  ${sug.length ? `<section class="sec"><h2>Suggested</h2>${sug.map(r => { const l = L.lastOf(mine(), r[0]); return `<button class="row" data-a="sug" data-v="${esc(r[0])}"><span class="disc ${r[1]}" style="--c:${T[r[1]].c}">${icon(r[1])}</span><span class="m"><b>${esc(r[0])}</b><small>${l ? 'Last one ' + L.dmy(l.date) : r[2] ? 'By distance or date' : 'By date'}</small></span><span class="lnk">Set up</span></button>`; }).join('')}</section>` : ''}
  ${done.length ? `<section class="sec"><h2>Finished</h2>${done.map(r => `<button class="row" data-a="editRem" data-v="${r.id}"><span class="m"><b>${esc(r.name)}</b><small>Once only</small></span>${icon('ok')}</button>`).join('')}</section>` : ''}
  <p class="small" style="margin-top:20px">Reminders show when you open the app. For an alert while it is closed, use the calendar button at the top to put them in your phone’s calendar.</p></div>`;
}
const mrow = (a, i, t, s) => `<button class="row" data-a="${a}">${icon(i)}<span class="m"><b>${t}</b><small>${s}</small></span>${icon('go')}</button>`;
function more_() {
  const v = cv();
  return `<header class="top"><div class="wrap">${bar('')}</div></header><div class="wrap">${account()}${v.note ? `<p class="note" style="white-space:pre-wrap">${esc(v.note)}</p>` : ''}
  ${mrow('vehicles', 'list', 'My vehicles', S.vehicles.length === 1 ? 'Add another or switch' : S.vehicles.length + ' vehicles')}${driver() || family() ? '' : mrow('editVeh', 'edit', 'Edit ' + esc(v.name), 'Name, number plate, colour, notes')}${C.on ? mrow('people', 'people', 'People on ' + esc(v.name), peopleLine(v)) : ''}
  <section class="sec"><h2>Your data</h2>${mrow('import', 'open', 'Import', 'From Drivvo, a backup or a spreadsheet saved here')}${mrow('backup', 'save', 'Save a backup', S.saved ? `Last saved ${L.dmy(S.saved)}` : 'Not backed up yet')}${mrow('csv', 'chart', 'Export to a spreadsheet', 'Every record as a CSV file')}${canUndo() ? mrow('undoImp', 'back', 'Undo the last import', 'Puts everything back as it was') : ''}</section>
  <section class="sec"><h2>Settings</h2><label class="f" style="margin-top:8px"><span>Currency</span><select id="cur">${['₹', '$', '£', '€', 'AED', 'Rs'].map(c => `<option ${c === S.cur ? 'selected' : ''}>${c}</option>`).join('')}</select></label></section>
  <p class="small" style="margin:24px 0 12px">${C.signed ? 'Your records are on this phone and in your account online. Only you and the people you invite to a vehicle can see them.' : 'Your records stay in this browser on this phone. Nothing is sent anywhere. Clearing the browser’s data removes them, so save a backup now and then.'}${C.on ? ' <a class="lnk" href="privacy.html">Privacy</a>' : ''}</p><button class="btn bad" data-a="wipe">Delete everything</button></div>`;
}
const canUndo = () => { try { return !!localStorage.getItem(KEY + '-undo'); } catch { return false; } };

function hello() {
  return `<div class="hello"><header class="top"><div class="wrap"><h1 style="padding-top:22px">Vehicle Diary</h1><p style="font-size:18px;margin-top:6px">Fuel, services, papers and costs for every vehicle at home.</p><div class="scene">${pic({ type: 'car', color: '#c62f2b' })}</div></div><div class="road"></div></header><div class="wrap in"><button class="btn go" data-a="new" data-v="veh">Add your first vehicle</button><button class="btn" data-a="import">Import from Drivvo or a backup</button>${C.on ? `<button class="btn" data-a="signIn">${C.state === 'busy' ? 'Getting your vehicles' : C.signed ? 'Signed in as ' + esc(S.sync.email) : 'Sign in with Google'}</button><button class="btn" data-a="askCode">I have an invitation code</button>` : ''}<button class="btn" data-a="sample">Look around with sample data</button><p class="small" style="margin-top:18px">In Drivvo, open History for one vehicle and tap the download arrow at the top to get its CSV file. Each vehicle has its own file. With this app on your home screen, you can also share the file straight to Vehicle Diary.</p></div></div>`;
}

function render() {
  const v = cv(); document.body.classList.toggle('empty', !v); if (!v) { $('#app').innerHTML = hello(); return; }
  const n = S.vehicles.filter(x => !x.off).reduce((s, x) => s + rems(x.id).filter(y => y.d.st !== 'ok').length, 0);
  $('#app').innerHTML = ({ history: history_, reports, reminders, more: more_ })[tab]() + `<nav aria-label="Main"><div>${[['history', 'list', 'History'], ['reports', 'chart', 'Reports'], 0, ['reminders', 'bell', 'Reminders'], ['more', 'more', 'More']].map(x => x ? `<button data-a="tab" data-v="${x[0]}" ${tab === x[0] ? 'aria-current="page"' : ''}>${icon(x[1])}${x[2]}${x[0] === 'reminders' && n ? `<span class="dot" aria-label="${n} due">${n}</span>` : ''}</button>` : `<button class="add" data-a="add" aria-label="Add a record">${icon('plus')}</button>`).join('')}</div></nav>`;
  if (tab === 'reports') drawCharts();
}

/* ---------- import and export ---------- */
let imp = null, queue = [];
// Files shared from other apps, kept by sw.js until now. They open one after another.
async function inbox() {
  let n = null; try { n = new URLSearchParams(location.search).get('shared'); } catch { } if (n === null) return;
  try { history.replaceState(null, '', location.pathname); const c = await caches.open('vd-inbox'); for (const k of await c.keys()) { const r = await c.match(k); queue.push(new File([await r.blob()], decodeURIComponent(r.headers.get('x-name') || 'shared file'))); await c.delete(k); } } catch { }
  if (!queue.length) return toast('No file came through. Download it, then use Import.');
  fm ? toast('Finish this form and your shared file opens next.') : nextShared();
}
function nextShared() { if (queue.length && $('#veil').hidden) gotFile(queue.shift()); }
// The vehicle that already holds most of these records, so sharing the same export again only adds what is new.
function guess(g) {
  const named = S.vehicles.find(v => !driver(v) && g.name && L.same(v.name, g.name)); if (named) return named.id;
  let id = null, best = Math.min(3, g.entries.length) - 1; S.vehicles.filter(v => !driver(v)).forEach(v => { const n = g.entries.length - L.fresh(L.asc(S.entries, v.id), g.entries).length; if (n > best) { best = n; id = v.id; } });
  return id || (S.vehicles.length === 1 && !S.entries.length && !driver() ? S.active : 'new');
}
function pickFile() { const f = $('#file'); f.value = ''; f.click(); }
async function gotFile(f) {
  if (!f) return; if (f.size > 2e7) return toast('That file is too big to be a backup.');
  try { const r = L.read(await f.text()); imp = { ...r, file: f.name }; if (r.groups) imp.to = r.groups.map(g => ({ id: guess(g), name: g.name || '', type: 'car' })); drawImp(); }
  catch (e) { imp = null; sheet(`<h2>That file did not open</h2><p style="margin:10px 0 18px">${esc(e.message)}</p><button class="btn go" data-a="import">Choose another file</button><button class="btn" data-a="close">Close</button>`); }
}
function drawImp() {
  if (imp.kind === 'backup') {
    const d = imp.data, n = S.vehicles.length;
    return sheet(`<h2>Backup found</h2><p style="margin:10px 0">${d.vehicles.map(v => esc(v.name)).join(', ')}<br><span class="mut">${nf(d.entries.length)} records and ${nf(d.rem.length)} reminders${imp.lost ? `. ${nf(imp.lost)} damaged ones will be left out` : ''}</span></p><button class="btn go" data-a="impGo">${n ? 'Add to what I have' : 'Restore it'}</button>${n ? `<button class="btn" data-a="impAll">Replace everything with this backup</button>` : ''}<button class="btn" data-a="close">Cancel</button>`);
  }
  const sk = Object.entries(imp.skipped).map(([k, n]) => `${n} ${k}`).join(', ');
  sheet(`<h2>${imp.kind === 'Drivvo' ? 'Drivvo export' : 'Spreadsheet'} found</h2>${imp.groups.map((g, i) => {
    const t = imp.to[i], a = L.asc(g.entries), c = k => a.filter(e => e.t === k).length, f = t.id === 'new' ? a : L.fresh(L.asc(S.entries, t.id), a), dup = a.length - f.length;
    return `<div class="${i ? 'sec' : ''}" style="margin-top:14px">${g.name ? `<h3>${esc(g.name)}</h3>` : ''}<p><b>${nf(a.length)} records</b>, ${L.dmy(a[0].date)} to ${L.dmy(a[a.length - 1].date)}, ${rs(a.reduce((s, e) => s + L.cost(e), 0))} in all.</p><p class="mut">${['fuel', 'service', 'expense', 'income', 'trip', 'reading', 'check'].filter(c).map(k => `${nf(c(k))} ${({ fuel: 'refuelling', service: 'service', expense: 'expense', income: 'income', trip: 'trip', reading: 'reading', check: 'checklist' })[k]}`).join(', ')}. Last odometer ${km(Math.max(0, ...a.map(e => e.odo || 0)))}.</p>${dup ? `<p class="soon">${nf(dup)} already in this vehicle, so they will be skipped.</p>` : ''}
    <div class="f"><span>Which vehicle is this?</span><div class="chips">${S.vehicles.filter(v => !driver(v)).map(v => `<button class="chip" data-a="impTo" data-i="${i}" data-v="${v.id}" aria-pressed="${t.id === v.id}">${esc(v.name)}</button>`).join('')}<button class="chip" data-a="impTo" data-i="${i}" data-v="new" aria-pressed="${t.id === 'new'}">A new vehicle</button></div></div>
    ${t.id === 'new' ? `<label class="f"><span>Name</span><input id="imp-${i}" data-imp="${i}" maxlength="40" value="${esc(t.name)}" placeholder="What you call it"></label><div class="chips" style="margin-top:10px">${[['car', 'Car'], ['bike', 'Bike'], ['scooter', 'Scooter'], ['truck', 'Van, truck']].map(([k, n]) => `<button class="chip" data-a="impType" data-i="${i}" data-v="${k}" aria-pressed="${t.type === k}">${n}</button>`).join('')}</div>` : ''}</div>`; }).join('')}
  ${imp.bad || sk ? `<p class="note">${[imp.bad ? `${nf(imp.bad)} rows could not be read and will be left out.` : '', sk ? `Not brought in: ${esc(sk)}.` : ''].join(' ')}</p>` : ''}<div id="ierr"></div><button class="btn go" style="margin-top:18px" data-a="impGo">Import</button><button class="btn" data-a="close">Cancel</button>`);
}
function impGo(all) {
  const before = JSON.stringify(S); let msg;
  if (imp.kind === 'backup') {
    if (all) { const d = imp.data, sh = new Set(S.vehicles.filter(v => v.c && v.c.role !== 'owner').map(v => v.id)), new_ = new Set(d.vehicles.map(v => v.id)), k = l => l.filter(x => sh.has(x.vid || x.id)); if (S.sync) S.sync.del.push(...S.vehicles.filter(v => !sh.has(v.id) && !new_.has(v.id)).map(v => v.id)); const kc = Object.fromEntries(S.vehicles.map(v => [v.id, v.c])), n = l => l.filter(x => !sh.has(x.vid || x.id)), t = Date.now(); S = { ...blank(), cur: d.cur, sync: S.sync, vehicles: [...n(d.vehicles).map(v => ({ ...v, c: kc[v.id], m: t })), ...k(S.vehicles)], entries: [...n(d.entries).map(e => ({ ...e, m: t })), ...k(S.entries)], rem: [...n(d.rem).map(r => ({ ...r, m: t })), ...k(S.rem)] }; msg = `Replaced with ${nf(d.entries.length)} records`; } else { const fresh = !S.vehicles.length, c = L.merge(S, imp.data); if (fresh) S.cur = imp.data.cur; msg = c.v + c.e + c.r + c.u ? `Added ${nf(c.e)} records${c.u ? ` and updated ${c.u}` : ''}` : 'You already have everything in it'; }
  } else {
    const miss = imp.to.findIndex(t => t.id === 'new' && !t.name.trim()); if (miss > -1) { $('#ierr').innerHTML = `<p class="note w" role="alert">${icon('warn')}<span>Give the new vehicle a name.</span></p>`; return $('#imp-' + miss).focus(); }
    let n = 0; imp.groups.forEach((g, i) => {
      const t = imp.to[i]; let id = t.id; const now = Date.now();
      if (id === 'new') { id = L.uid(); S.vehicles.push({ id, name: t.name.trim(), type: t.type, color: PAINT[(S.vehicles.length) % PAINT.length], make: '', plate: '', fuel: g.entries.filter(e => e.fuel).pop()?.fuel || 'Petrol', tank: null, year: null, odo0: null, note: '', off: false, m: now }); }
      L.fresh(L.asc(S.entries, id), g.entries).forEach(e => { S.entries.push({ ...e, id: L.uid(), vid: id, m: now }); n++; }); S.active = id;
    }); S.since += n; msg = n ? `Imported ${nf(n)} records` : 'Those records were already here';
  }
  if (!cv()) S.active = S.vehicles[0]?.id || null; tab = 'history'; more = 60; find = null; save(); try { localStorage.setItem(KEY + '-undo', before); } catch { }
  shut(); scrollTo(0, 0); toast(msg, ['Undo', undoImp]);
}
// Putting an earlier state back is itself a change, so it is stamped as one and the online copy follows.
function restore(t) { const o = { ...blank(), ...JSON.parse(t), sync: S.sync }, now = Date.now(); for (const k of ['vehicles', 'entries', 'rem']) { const m = new Map(S[k].map(x => [x.id, x.m])); o[k].forEach(x => { if (m.get(x.id) !== x.m) x.m = now; }); } if (S.sync) { const has = new Set(o.vehicles.map(v => v.id)); S.sync.del = [...S.sync.del.filter(i => !has.has(i)), ...S.vehicles.filter(v => !has.has(v.id)).map(v => v.id)]; } return o; }
function undoImp() { try { const t = localStorage.getItem(KEY + '-undo'); if (!t) return toast('That can no longer be undone.'); S = restore(t); localStorage.removeItem(KEY + '-undo'); save(true); toast('Import undone'); } catch { toast('That could not be undone.'); } }

async function give(name, type, text) {
  const blob = new Blob([text], { type });
  if (window.claude?.use) { const d = await claude.use('downloads').catch(() => null); if (!d) { toast('This page cannot save files here.'); return false; } try { await d.save({ filename: name, data: blob }); return true; } catch { toast('The file was not saved.'); return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return true;
}
const backupText = () => JSON.stringify({ app: 'vehicle-diary', v: 1, made: L.today(), cur: S.cur, vehicles: S.vehicles, entries: S.entries, rem: S.rem });
async function backup() { if (await give(`vehicle-diary-backup-${L.today()}.json`, 'application/json', backupText())) { S.saved = L.today(); S.since = 0; save(true); toast('Backup saved to your downloads'); } }
async function shareText() {
  const [a, b] = span(), R = L.report(mine(), a, b), t = [`${cv().name}, ${L.dmy(R.start)} to ${L.dmy(R.end)}`, `Spent ${S.cur}${nf(R.total)} (fuel ${S.cur}${nf(R.fuel)}, service ${S.cur}${nf(R.service)}, expenses ${S.cur}${nf(R.expense)})`, `Distance ${km(R.km)}`, R.km ? `Cost per km ${S.cur}${nf(R.total / R.km, 2)}` : '', R.avg ? `Average mileage ${nf(R.avg, 1)} km/${R.eff[0].u}` : ''].filter(Boolean).join('\n');
  if (navigator.share && !window.claude?.use) try { return await navigator.share({ text: t }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(t); toast('Summary copied. Paste it anywhere.'); } catch { sheet(`<h2>Summary</h2><p style="white-space:pre-wrap;margin:12px 0 18px;user-select:all">${esc(t)}</p><button class="btn" data-a="close">Close</button>`); }
}

/* ---------- sample data, made up ---------- */
function sample() {
  const V = (id, o) => ({ id, make: '', plate: '', fuel: 'Petrol', tank: null, year: 2024, odo0: null, note: '', off: false, m: 1, ...o }), t = L.day(L.today()); let n = 0; const E = [], add = (vid, ago, o) => E.push({ id: 'smp' + n++, vid, date: L.fromDay(t - ago), time: '10:00', note: '', m: 1, ...o });
  const run = (vid, gap, count, end, dist, eff, base) => { let o = end - dist * (count - 1); for (let i = count - 1; i >= 0; i--) { const w = 1 + Math.sin(i * 2.3) * .09, vol = +(dist / eff / w).toFixed(2), price = +(base - (i > count / 2 ? 1.6 : 0)).toFixed(2); add(vid, i * gap + 3, { t: 'fuel', odo: Math.round(o), fuel: 'Petrol', price, vol, amt: L.r2(vol * price), full: true, missed: false, place: ['Highway Fuels', 'City Pump'][i % 3 ? 0 : 1] }); o += dist; } };
  run('smpcar', 17, 22, 24860, 412, 15.2, 103.5); run('smpsct', 12, 16, 7940, 178, 44, 103.5);
  add('smpcar', 330, { t: 'service', odo: 16900, amt: 6240, items: [{ n: 'General Service', amt: 2400 }, { n: 'Oil Change', amt: 2900 }, { n: 'Oil Filter', amt: 940 }], place: 'Family Garage' }); add('smpcar', 351, { t: 'expense', odo: 16400, amt: 12800, items: [{ n: 'Insurance' }] }); add('smpcar', 40, { t: 'expense', odo: 24000, amt: 500, items: [{ n: 'FASTag' }] }); add('smpcar', 150, { t: 'service', odo: 21200, amt: 1800, items: [{ n: 'Wheel Alignment', amt: 700 }, { n: 'Tyre Rotation', amt: 1100 }], place: 'Family Garage' }); add('smpcar', 62, { t: 'trip', odo: 23560, odo0: 23140, from: 'Home', to: 'Beach road', name: 'Holiday' });
  add('smpsct', 70, { t: 'service', odo: 6900, amt: 1450, items: [{ n: 'General Service', amt: 900 }, { n: 'Oil Change', amt: 550 }], place: 'Corner Workshop' });
  const r = (id, vid, name, kind, k, m) => ({ id, vid, name, kind, once: false, km: k, months: m, lastDate: '', lastOdo: null, date: '', odo: null, made: L.today(), m: 1 });
  S = { ...blank(), sync: S.sync, vehicles: [V('smpcar', { name: 'Sample car', type: 'car', color: '#2f6fd0', plate: 'SAMPLE 01' }), V('smpsct', { name: 'Sample scooter', type: 'scooter', color: '#c62f2b', plate: 'SAMPLE 02' })], entries: E, rem: [r('smpr1', 'smpcar', 'Insurance', 'expense', null, 12), r('smpr2', 'smpcar', 'Oil Change', 'service', 10000, 12), r('smpr3', 'smpsct', 'General Service', 'service', 3000, 6)], active: 'smpcar', sample: true };
  save(true); scrollTo(0, 0); toast('This is made-up data', ['Clear it', () => { S = { ...blank(), sync: S.sync }; save(true); }]);
}

/* ---------- taps ---------- */
const head = t => `<div class="hd"><h2>${t}</h2><button class="ib" data-a="close" aria-label="Close">${icon('x')}</button></div>`;
const sure = (t, p, b, a) => sheet(`<h2>${t}</h2><p style="margin:10px 0 18px">${p}</p><button class="btn bad" data-a="${a}">${b}</button><button class="btn" data-a="close">Keep it</button>`);
const A = {
  close: () => shut(), toast: () => { const f = act; $('#toast').innerHTML = ''; act = null; f?.(); },
  tab: v => { tab = v; find = null; render(); scrollTo(0, 0); }, more: () => { more += 120; render(); },
  find: () => { find = find === null ? '' : null; render(); scrollTo(0, 0); $('#q')?.focus(); },
  add: () => sheet(`${head('Add to ' + esc(cv().name))}<div class="adds">${(driver() ? ['fuel', 'expense', 'trip', 'income', 'reading'] : ['fuel', 'service', 'expense', 'bell', 'trip', 'reading', 'check', ...(family() ? [] : ['income'])]).map(k => `<button data-a="new" data-v="${k}"><span class="disc ${k}" style="--c:${T[k].c}">${icon(k)}</span>${kindName(k)}</button>`).join('')}</div>`),
  new: v => openForm(v), edit: v => openForm(S.entries.find(e => e.id === v).t, v), editRem: v => openForm('bell', v), editVeh: () => openForm('veh', S.active),
  pick: (v, d) => { fm.v[d.k] = v; if (fm.t === 'check' && d.k === 'name') { const l = mine().filter(e => e.t === 'check' && e.name === v).pop(); fm.v.items = (l ? l.items.map(i => i.n) : CHECKS[v] || []).map(n => ({ n })); } drawForm(); },
  tog: (v, d) => { fm.v[d.k] = N(fm.v[d.k]) === +v ? '' : +v; drawForm(); },
  job: v => { const i = fm.v.items, k = i.findIndex(x => L.same(x.n, v)); k < 0 ? i.push({ n: v }) : i.splice(k, 1); drawForm(); },
  jobAdd: () => { const n = (fm.v.other || '').trim(); if (n && !fm.v.items.some(i => L.same(i.n, n))) fm.v.items.push({ n }); fm.v.other = ''; drawForm(); },
  ckAdd: () => { const n = (fm.v.other || '').trim(); if (n) fm.v.items.push({ n }); fm.v.other = ''; drawForm(); }, ckDel: v => { fm.v.items.splice(+v, 1); drawForm(); },
  saveForm: () => saveForm(),
  del: () => {
    if (fm.t === 'veh') { const id = fm.id, n = S.entries.filter(e => e.vid === id).length; return sure('Delete ' + esc(cv().name) + '?', `This removes the vehicle, its ${nf(n)} records and its reminders${shared(cv()) ? ', for everyone on it' : ''}. Save a backup first if you may want them.`, 'Delete vehicle', 'delVeh'); }
    const k = fm.t === 'bell' ? 'rem' : 'entries', x = S[k].find(e => e.id === fm.id); S[k] = S[k].filter(e => e.id !== x.id); save(); shut(); toast('Deleted', ['Undo', () => { x.m = Date.now(); S[k].push(x); save(); }]);
  },
  delVeh: () => { const x = JSON.stringify(S), id = S.active; S.vehicles = S.vehicles.filter(v => v.id !== id); S.entries = S.entries.filter(e => e.vid !== id); S.rem = S.rem.filter(r => r.vid !== id); S.active = S.vehicles[0]?.id || null; if (S.sync) S.sync.del.push(id); tab = 'history'; save(); shut(); toast('Vehicle deleted', ['Undo', () => { S = restore(x); save(); }]); },
  vehicles: () => sheet(`${head('My vehicles')}${S.vehicles.map(v => { const l = L.asc(S.entries, v.id), y = L.today().slice(0, 4), n = rems(v.id).filter(x => x.d.st !== 'ok').length; return `<button class="veh ${v.id === S.active ? 'on' : ''}" data-a="open" data-v="${v.id}">${pic(v)}<span class="m"><b>${esc(v.name)}</b><small style="display:block">${km(L.odoNow(v, S.entries))}, ${rs(l.filter(e => e.date.startsWith(y)).reduce((s, e) => s + L.cost(e), 0), 0)} in ${y}</small>${v.c && v.c.role !== 'owner' ? `<small style="display:block">${esc(v.c.people[v.c.owner]?.n || '')}’s vehicle, you are ${v.c.role === 'driver' ? 'a driver' : 'a manager'}</small>` : ''}${n ? `<small class="soon st">${n} reminder${n > 1 ? 's' : ''} due</small>` : ''}</span>${icon('go')}</button>`; }).join('')}<button class="btn go" style="margin-top:18px" data-a="new" data-v="veh">${icon('plus')}Add a vehicle</button>`),
  open: v => { S.active = v; more = 60; find = null; save(true); shut(); scrollTo(0, 0); },
  rem: () => A.tab('reminders'), sug: v => { const r = REM(cv()).find(r => r[0] === v); openForm('bell', null, { name: r[0], kind: r[1], km: r[2] || '', months: r[3] || '' }); }, hide: v => { S.hide[S.active + v] = 1; save(true); },
  done: v => { const r = S.rem.find(r => r.id === v); openForm(r.kind, null, { items: [{ n: r.name }] }); },
  rt: v => { rt = v; render(); }, range: v => { range = v; render(); $('.chips.one [aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, share: () => shareText(),
  data: () => A.backup(), import: () => pickFile(), backup: () => backup(), csv: async () => { if (await give(`vehicle-diary-${L.today()}.csv`, 'text/csv', L.toCSV(S))) toast('Spreadsheet saved to your downloads'); },
  impTo: (v, d) => { imp.to[d.i].id = v; drawImp(); }, impType: (v, d) => { imp.to[d.i].type = v; drawImp(); }, impGo: () => impGo(), impAll: () => sure('Replace everything?', `Your ${nf(S.entries.length)} records here will be swapped for the ones in the backup. You can undo it until you add something new.`, 'Replace', 'impAllGo'), impAllGo: () => impGo(true), undoImp: () => undoImp(),
  ics: async () => { const l = rems(S.active).map(({ r, d }) => ({ id: r.id, date: [d.date, d.est].filter(Boolean).sort()[0], title: `${r.name}: ${cv().name}`, text: 'Due at ' + target(d) })).filter(x => x.date).map(x => ({ ...x, date: x.date < L.today() ? L.today() : x.date })); if (await give('vehicle-reminders.ics', 'text/calendar', L.ics(l))) toast('Open the saved file to add them to your calendar'); },
  sample: () => sample(), wipe: () => sure('Delete everything?', `All ${S.vehicles.length} vehicles and ${nf(S.entries.length)} records will be removed from this phone. ${C.signed ? 'You will be signed out, and your online copy stays.' : 'Save a backup first if you may want them.'}`, 'Delete everything', 'wipeGo'), wipeGo: async () => { if (C.signed) await C.signOut(); S = blank(); tab = 'history'; save(); shut(); toast('Everything was deleted'); }
};

function boot() {
  load();
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { if (b.closest('label')) e.preventDefault(); (A[b.dataset.a] || AC[b.dataset.a])(b.dataset.v, b.dataset); } else if (e.target.id === 'veil' && !fm) shut(); else point(e); });
  document.addEventListener('pointermove', e => { if (e.target.closest?.('.chart')) point(e); });
  document.addEventListener('input', e => { const t = e.target; if (t.id === 'q') { find = t.value; $('#hits').innerHTML = hits(driver() ? {} : L.mileage(mine())); } else if (t.dataset.imp) imp.to[t.dataset.imp].name = t.value; else if (fm && t.closest('#form')) onForm(t); });
  document.addEventListener('change', e => { const t = e.target; if (t.id === 'file') gotFile(t.files[0]); if (t.id === 'cur') { S.cur = t.value; save(true); } if (t.id === 'ra' || t.id === 'rb') { cust[t.id === 'ra' ? 'a' : 'b'] = t.value; render(); } });
  document.addEventListener('submit', e => { e.preventDefault(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); if (e.key === 'Enter' && e.target.id === 'f-other') { e.preventDefault(); A[fm.t === 'check' ? 'ckAdd' : 'jobAdd'](); } });
  addEventListener('popstate', () => { if (deep) { deep = false; shut(true); } });
  addEventListener('resize', () => { if (tab === 'reports') drawCharts(); });
  addEventListener('storage', e => { if (e.key === KEY && !fm) { load(); render(); } });
  // Days move on while the app sits open in the background.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#veil').hidden) render(); });
  render();
  try { const d = JSON.parse(sessionStorage.getItem('vd-draft')); if (d && Date.now() - d.at < 36e5 && (d.t === 'veh' || S.vehicles.some(v => v.id === d.vid))) { if (d.vid && d.t !== 'veh') { S.active = d.vid; memo = null; render(); } fm = d; drawForm(); } } catch { }
  inbox(); C.begin(); invited();
  navigator.storage?.persist?.().catch(() => { });
}
