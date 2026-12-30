// The forms for every kind of record, for reminders and for vehicles.
const T = {
  fuel: { n: 'Refuelling', c: 'var(--fuel)' }, service: { n: 'Service', c: 'var(--service)' }, expense: { n: 'Expense', c: 'var(--expense)' }, income: { n: 'Income', c: 'var(--income)' },
  trip: { n: 'Trip', c: 'var(--trip)' }, reading: { n: 'Reading', c: 'var(--reading)' }, check: { n: 'Checklist', c: 'var(--check)' }, bell: { n: 'Reminder', c: 'var(--bell)' }
};
const two = v => v.type === 'bike' || v.type === 'scooter';
const JOBS = v => two(v) ? ['General Service', 'Oil Change', 'Air Filter', 'Spark Plug', 'Brake Pads', 'Brake Fluid', ...(v.type === 'bike' ? ['Chain Lubrication', 'Chain and Sprocket'] : ['Drive Belt']), 'Clutch', 'Tyres', 'Battery', 'Cables', 'Labour'] : ['General Service', 'Oil Change', 'Oil Filter', 'Air Filter', 'Cabin Filter', 'Brake Pads', 'Brake Fluid', 'Coolant', 'Tyres', 'Tyre Rotation', 'Wheel Alignment', 'Battery', 'AC Service', 'Wipers', 'Labour'];
const COSTS = ['Insurance', 'PUC', 'FASTag', 'Toll', 'Parking', 'Washing', 'Road Tax', 'Accessories', 'Fine', 'Loan EMI', 'Registration'];
const EARN = ['Transport', 'Ride sharing', 'Rent', 'Refund', 'Insurance claim', 'Vehicle sale'];
const CHECKS = { 'Before a long trip': ['Tyre pressure, spare too', 'Engine oil level', 'Coolant level', 'Brakes', 'All lights and horn', 'Wipers and washer', 'Tool kit and jack', 'Licence, RC, insurance and PUC', 'FASTag balance'], 'Weekly look': ['Tyre pressure', 'Lights and horn', 'Brakes feel normal', 'No leaks underneath', 'Fuel level'], 'After a service': ['Jobs done match the bill', 'Oil level', 'Brakes feel normal', 'No new noises', 'Next service date noted'] };
const FARES = ['Fares', 'App rides', 'Waiting charge', 'Tip'];
const kindName = t => t === 'income' && driver() ? 'Fare' : T[t].n;
const FUELS = ['Petrol', 'Diesel', 'CNG', 'Electric'];
const PAINT = ['#2f6fd0', '#c62f2b', '#f2f3f4', '#8d949c', '#33373d', '#1f8a5b', '#e0851f', '#7a4b2b'];
const REM = v => [
  ...(two(v) ? [['General Service', 'service', 5000, 6], ['Oil Change', 'service', 5000, 12], ...(v.type === 'bike' ? [['Chain Lubrication', 'service', 500, 1]] : [])] : [['General Service', 'service', 10000, 12], ['Oil Change', 'service', 10000, 12], ['Tyre Rotation', 'service', 10000, 12]]),
  ['Tyres', 'service', 40000, 0], ['Battery', 'service', 0, 36], ['Insurance', 'expense', 0, 12], ['PUC', 'expense', 0, 12], ['Road Tax', 'expense', 0, 12]].filter(r => !/electric/i.test(v.fuel) || !['Oil Change', 'PUC'].includes(r[0]));

let fm = null; // the open form: {t, id, v: values, ed: fuel boxes typed last, ok: warned already}
const N = s => { s = String(s ?? '').trim(); if (!s) return null; const n = L.num(s); return isFinite(n) ? n : null; };
const inp = (k, l, o = {}) => `<label class="f"><span>${l}</span><span class="unit" style="display:block;margin:0"><input id="f-${k}" data-k="${k}" type="${o.type || 'text'}" ${o.type ? '' : o.txt ? 'autocomplete="off" maxlength="120"' : 'inputmode="decimal" autocomplete="off"'} value="${esc(fm.v[k] ?? '')}" placeholder="${esc(o.ph || '')}" ${o.list ? `list="l-${k}"` : ''} ${o.max ? `max="${o.max}"` : ''}>${o.u ? `<em>${esc(o.u)}</em>` : ''}</span>${o.list ? `<datalist id="l-${k}">${o.list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}${o.h ? `<small>${esc(o.h)}</small>` : ''}</label>`;
const chips = (k, l, xs) => `<div class="f"><span>${l}</span><div class="chips">${xs.map(x => { const [v, n] = Array.isArray(x) ? x : [x, x]; return `<button type="button" class="chip" data-a="pick" data-k="${k}" data-v="${esc(v)}" aria-pressed="${String(fm.v[k] ?? '') === String(v)}">${esc(n)}</button>`; }).join('')}</div></div>`;
const sw = (k, l) => `<label class="sw"><input type="checkbox" id="f-${k}" data-k="${k}" ${fm.v[k] ? 'checked' : ''}><span>${l}</span></label>`;
const when = () => `<div class="two">${inp('date', 'Date', { type: 'date', max: L.today() })}${inp('time', 'Time', { type: 'time' })}</div>`;
const note = () => `<label class="f"><span>Note</span><textarea id="f-note" data-k="note" maxlength="500">${esc(fm.v.note || '')}</textarea></label>`;
const used = f => [...new Map(mine().slice().reverse().filter(f).map(f).map(x => [x.toLowerCase(), x])).values()].slice(0, 30);
const odoBox = l => inp('odo', l || 'Odometer', { u: 'km', ph: '' + odoN(), h: odoN() ? `Last reading ${km(odoN())}` : '' });

function formBody() {
  const v = fm.v, V = cv();
  if (fm.t === 'fuel') {
    const u = L.unit(v.fuel);
    return odoBox() + `<div class="three">${inp('amt', 'Amount', { u: S.cur })}${inp('price', 'Price per ' + u, { u: '' })}${inp('vol', u === 'L' ? 'Litres' : u, { u: '' })}</div><p class="small" style="margin-top:6px">Fill any two and the third is worked out.</p>`
      + sw('full', u === 'kWh' ? 'Charged to full' : 'Filled to full') + sw('missed', 'I missed logging a fill before this') + `<div id="calc"></div>` + when() + chips('fuel', 'Fuel', [...new Set([...FUELS, v.fuel])]) + inp('place', u === 'kWh' ? 'Charging point' : 'Fuel station', { txt: 1, list: used(e => e.t === 'fuel' && e.place) }) + note();
  }
  if (fm.t === 'service' || fm.t === 'expense') {
    const base = fm.t === 'service' ? JOBS(V) : COSTS, seen = used(e => e.t === fm.t && e.items[0]?.n), all = [...new Map([...v.items.map(i => i.n), ...base, ...seen].map(x => [x.toLowerCase(), x])).values()];
    return `<div class="f"><span>${fm.t === 'service' ? 'What was done?' : 'What was it for?'}</span><div class="chips">${all.map(n => `<button type="button" class="chip" data-a="job" data-v="${esc(n)}" aria-pressed="${v.items.some(i => L.same(i.n, n))}">${esc(n)}</button>`).join('')}</div></div><div class="item" style="grid-template-columns:minmax(0,1fr) auto"><input id="f-other" data-k="other" value="${esc(v.other || '')}" placeholder="Something else" maxlength="80" aria-label="Something else"><button type="button" class="lnk" data-a="jobAdd">Add</button></div>`
      + (v.items.length > 1 ? `<div class="f"><span>Cost of each, if you know it</span>${v.items.map((i, n) => `<div class="item"><b>${esc(i.n)}</b><input id="f-i${n}" data-i="${n}" inputmode="decimal" value="${esc(i.amt ?? '')}" aria-label="Cost of ${esc(i.n)}"><button type="button" class="ib" data-a="job" data-v="${esc(i.n)}" aria-label="Remove ${esc(i.n)}">${icon('x')}</button></div>`).join('')}</div>` : '')
      + inp('amt', 'Total cost', { u: S.cur }) + odoBox() + when() + inp('place', fm.t === 'service' ? 'Workshop' : 'Paid to', { txt: 1, list: used(e => e.t === fm.t && e.place) }) + note();
  }
  if (fm.t === 'income') return inp('name', 'Where from?', { txt: 1, list: [...new Set([...used(e => e.t === 'income' && e.name), ...(driver() ? FARES : EARN)])] }) + inp('amt', 'Amount', { u: S.cur }) + odoBox() + when() + note();
  if (fm.t === 'reading') return odoBox() + when() + note();
  if (fm.t === 'trip') return `<div class="two">${inp('from', 'From', { txt: 1, list: used(e => e.t === 'trip' && e.from) })}${inp('to', 'To', { txt: 1, list: used(e => e.t === 'trip' && e.to) })}</div><div class="two">${inp('odo0', 'Start', { u: 'km', ph: '' + odoN() })}${inp('odo', 'End', { u: 'km' })}</div><div id="calc"></div>` + (family() ? '' : inp('amt', 'Fare collected (optional)', { u: S.cur })) + inp('name', 'Purpose', { txt: 1, list: [...new Set([...used(e => e.t === 'trip' && e.name), 'Work', 'Family', 'Holiday'])] }) + when() + note();
  if (fm.t === 'check') return chips('name', 'Which list?', [...new Set([...Object.keys(CHECKS), ...used(e => e.t === 'check' && e.name)])]) + `<div class="f"><span>Tick what is fine</span>${v.items.map((i, n) => `<label class="sw" style="margin:0"><input type="checkbox" id="f-c${n}" data-c="${n}" ${i.ok ? 'checked' : ''}><span style="flex:1">${esc(i.n)}</span><button type="button" class="ib" data-a="ckDel" data-v="${n}" aria-label="Remove ${esc(i.n)}">${icon('x')}</button></label>`).join('')}</div><div class="item" style="grid-template-columns:minmax(0,1fr) auto"><input id="f-other" data-k="other" value="${esc(v.other || '')}" placeholder="Add a line" maxlength="100" aria-label="Add a line"><button type="button" class="lnk" data-a="ckAdd">Add</button></div>` + odoBox('Odometer (optional)') + when() + note();
  if (fm.t === 'bell') {
    const kms = v.kind === 'expense' ? [] : [500, 3000, 5000, 7500, 10000, 15000], ms = v.kind === 'expense' ? [1, 3, 6, 12, 36] : [3, 6, 12, 24];
    return (fm.id || fm.fixed ? '' : chips('kind', 'Remind me about', [['service', 'Service or part'], ['expense', 'Paper or payment']])) + inp('name', 'Name', { txt: 1, list: v.kind === 'expense' ? COSTS : JOBS(V), h: 'Use the same name as in your records and it resets itself each time you log it.' })
      + chips('mode', 'How often?', [['rep', 'Repeats'], ['once', 'Only once']])
      + (v.mode === 'once' ? `<div class="two">${inp('date', 'On date', { type: 'date' })}${inp('odo', 'Or at', { u: 'km' })}</div>`
        : `<div class="f"><span>Repeat every</span>${kms.length ? `<div class="chips">${kms.map(k => `<button type="button" class="chip" data-a="tog" data-k="km" data-v="${k}" aria-pressed="${N(v.km) === k}">${k.toLocaleString('en-IN')} km</button>`).join('')}</div>` : ''}<div class="chips" style="margin-top:8px">${ms.map(k => `<button type="button" class="chip" data-a="tog" data-k="months" data-v="${k}" aria-pressed="${N(v.months) === k}">${k === 1 ? '1 month' : k % 12 || k === 12 ? k + ' months' : k / 12 + ' years'}</button>`).join('')}</div></div><div class="two">${kms.length ? inp('km', 'Or type km', { u: 'km' }) : ''}${inp('months', 'Or type months', {})}</div><div class="two">${inp('lastDate', 'Last done on', { type: 'date', max: L.today() })}${kms.length ? inp('lastOdo', 'At', { u: 'km', ph: '' + odoN() }) : ''}</div>`)
      + `<div id="calc"></div>` + (v.kind === 'service' ? '<p class="small" style="margin-top:12px">Suggested gaps are only a start. Your owner’s manual has the right ones.</p>' : '');
  }
  if (fm.t === 'veh') return `<div class="f"><span>Kind</span><div class="kinds">${[['car', 'Car'], ['bike', 'Bike'], ['scooter', 'Scooter'], ['truck', 'Van, truck']].map(([k, n]) => `<button type="button" data-a="pick" data-k="type" data-v="${k}" aria-pressed="${v.type === k}">${pic({ type: k, color: v.color })}${n}</button>`).join('')}</div></div>`
    + inp('name', 'Name', { txt: 1, ph: 'What you call it' }) + inp('make', 'Make and model', { txt: 1 }) + `<div class="two">${inp('plate', 'Number plate', { txt: 1 })}${inp('odo0', 'Odometer', { u: 'km', h: fm.id ? 'When you started' : 'Reading today' })}</div>` + chips('fuel', 'Fuel', FUELS) + `<div class="f"><span>Colour</span><div class="cols">${PAINT.map((c, i) => `<button type="button" data-a="pick" data-k="color" data-v="${c}" style="--c:${c}" aria-label="Colour ${i + 1}" aria-pressed="${v.color === c}"></button>`).join('')}</div></div><div class="two">${inp('tank', L.unit(v.fuel) === 'kWh' ? 'Battery size' : 'Tank size', { u: L.unit(v.fuel) })}${inp('year', 'Year bought', {})}</div>` + `<label class="f"><span>Note</span><textarea id="f-note" data-k="note" maxlength="500" placeholder="Policy number, tyre size, engine oil grade">${esc(v.note || '')}</textarea></label>`;
}

function calc() {
  const el = $('#calc'); if (!el) return; const v = fm.v; let h = '';
  if (fm.t === 'fuel') {
    const o = N(v.odo), vol = N(v.vol); if (o && vol && v.full) { const e = { ...built(), id: fm.id || '~' }, m = L.mileage(L.asc([...mine().filter(x => x.id !== fm.id), e]))[e.id]; if (m) h = `<b>${nf(m.eff, 1)} km/${m.u}</b> since the last full tank, over ${km(m.dist)}.`; }
  } else if (fm.t === 'trip') { const a = N(v.odo0) ?? odoN(), b = N(v.odo); if (b > a) h = `<b>${km(b - a)}</b> trip.`; }
  else if (fm.t === 'bell') {
    const r = builtRem(), d = r.once || r.km || r.months ? L.due(r, mine(), odoN()) : null;
    if (d && (d.date || d.at !== null)) h = `Next: <b>${[d.at !== null ? km(d.at) : '', d.date ? L.dmy(d.date) : ''].filter(Boolean).join(' or ')}</b>${d.at !== null && d.date ? ', whichever comes first' : ''}.${d.est && d.km > 0 ? ` You should reach ${km(d.at)} around ${L.dmy(d.est)}.` : ''}`;
    else h = r.once ? 'Give a date, a distance, or both.' : r.km || r.months ? 'Add when it was last done to see the next date.' : 'Choose a distance, a time, or both.';
  }
  el.innerHTML = h ? `<p class="note">${h}</p>` : '';
}

function built() {
  const v = fm.v, t = fm.t, e = { id: fm.id || L.uid(), vid: S.active, t, date: v.date || L.today(), time: v.time || (v.date === L.today() ? L.nowT() : ''), odo: N(v.odo) ? Math.round(N(v.odo)) : null, note: (v.note || '').trim(), m: Date.now() }, was = S.entries.find(x => x.id === fm.id); if (was?.by) e.by = was.by;
  if (t !== 'reading' && t !== 'check' && t !== 'trip') e.amt = L.r2(N(v.amt) || 0);
  if (t === 'fuel') Object.assign(e, { fuel: v.fuel, price: N(v.price) || 0, vol: N(v.vol) || 0, full: !!v.full, missed: !!v.missed });
  if (t === 'service' || t === 'expense') e.items = v.items.map(i => N(i.amt) ? { n: i.n, amt: N(i.amt) } : { n: i.n });
  if (t === 'check') { e.items = v.items.map(i => ({ n: i.n, ok: !!i.ok })); e.name = v.name || 'Checklist'; }
  if (t === 'trip' && N(v.amt)) e.amt = L.r2(N(v.amt));
  if (t === 'trip') Object.assign(e, { odo0: N(v.odo0) ?? (odoN() || null), from: (v.from || '').trim(), to: (v.to || '').trim() });
  if ((t === 'income' || t === 'trip') && v.name) e.name = v.name.trim();
  if (v.place?.trim()) e.place = v.place.trim();
  return e;
}
function builtRem() {
  const v = fm.v, once = v.mode === 'once';
  return { id: fm.id || L.uid(), vid: S.active, name: (v.name || '').trim() || ' ', kind: v.kind, once, km: once || v.kind === 'expense' ? null : N(v.km), months: once ? null : Math.round(N(v.months) || 0) || null, lastDate: once ? '' : v.lastDate || '', lastOdo: once ? null : N(v.lastOdo), date: once ? v.date || '' : '', odo: once ? N(v.odo) : null, made: v.made || L.today(), m: Date.now() };
}

function openForm(t, id, pre = {}) {
  const V = cv(), list = mine(); let v, ed = [];
  if (t === 'veh') { const x = S.vehicles.find(x => x.id === id); v = x ? { ...x } : { type: 'car', color: PAINT[S.vehicles.length % PAINT.length], fuel: 'Petrol' }; }
  else if (t === 'bell') { const r = S.rem.find(r => r.id === id); v = r ? { ...r, mode: r.once ? 'once' : 'rep' } : { kind: 'service', mode: 'rep', ...pre }; if (!r && v.name) { const l = L.lastOf(list, v.name); if (l) { v.lastDate = l.date; v.lastOdo = l.odo; } } }
  else {
    const e = S.entries.find(e => e.id === id);
    v = e ? structuredClone(e) : { date: L.today(), items: [], ...pre };
    if (t === 'fuel') { const p = list.filter(e => e.t === 'fuel').pop(); if (!e) Object.assign(v, { fuel: p?.fuel || V.fuel, full: p ? p.full !== false : true, price: p?.price || '', place: p?.place || '' }); ed = e ? ['price', 'amt'] : p?.price ? ['price'] : []; }
    if (t === 'income' && !e && driver()) v.name = 'Fares';
    if (t === 'check' && !e) { v.name = 'Before a long trip'; v.items = CHECKS[v.name].map(n => ({ n })); }
  }
  fm = { t, id, v, ed, fixed: !!pre.name }; drawForm();
}
const byline = () => { const e = fm.id && S.entries.find(e => e.id === fm.id), n = e && whoIs(e); return n ? `<p class="small" style="margin-top:14px">Added by ${esc(n)}${locked(e) ? '. Only they, the owner or a manager can change it.' : ''}</p>` : ''; };
function drawForm() {
  const veh = fm.t === 'veh', k = T[fm.t], ink = ['fuel', 'expense'].includes(fm.t) ? '#17181a' : fm.t === 'bell' ? 'var(--bg)' : '#fff', y = $('#sheet form')?.scrollTop || 0;
  const no = !veh && locked(S.entries.find(e => e.id === fm.id)), title = no ? kindName(fm.t) : veh ? (fm.id ? 'Edit vehicle' : 'Add a vehicle') : fm.id ? 'Edit ' + kindName(fm.t).toLowerCase() : kindName(fm.t);
  sheet(`<header ${veh ? '' : `style="--c:${k.c};--ci:${ink}"`}><button class="ib" data-a="close" aria-label="Close">${icon('x')}</button><h2>${title}</h2>${fm.id && !no ? `<button class="ib" data-a="del" aria-label="Delete">${icon('bin')}</button>` : ''}</header><form id="form" novalidate>${byline()}${no ? `<fieldset disabled>${formBody()}</fieldset>` : formBody()}</form><footer><div id="err"></div>${no ? '<button class="btn" data-a="close">Close</button>' : `<button class="btn go" data-a="saveForm">${fm.ok ? 'Save anyway' : 'Save'}</button>`}</footer>`, 'full');
  $('#sheet form').scrollTop = y; calc(); draft();
}
// Keeps a half-filled form if the phone reloads the page.
const draft = () => { try { fm ? sessionStorage.setItem('vd-draft', JSON.stringify({ ...fm, vid: S.active, at: Date.now() })) : sessionStorage.removeItem('vd-draft'); } catch { } };

function onForm(el) {
  const v = fm.v, k = el.dataset.k; if (fm.ok) { fm.ok = false; $('#sheet footer .btn').textContent = 'Save'; } $('#err').innerHTML = '';
  if (el.dataset.i) {
    v.items[el.dataset.i].amt = el.value; const s = v.items.reduce((s, i) => s + (N(i.amt) || 0), 0); if (s) { v.amt = L.r2(s); $('#f-amt').value = v.amt; }
  } else if (el.dataset.c) v.items[el.dataset.c].ok = el.checked;
  else if (k) {
    v[k] = el.type === 'checkbox' ? el.checked : el.value;
    if (fm.t === 'fuel' && ['amt', 'price', 'vol'].includes(k)) {
      fm.ed = [...fm.ed.filter(x => x !== k), k].slice(-2);
      if (fm.ed.length === 2) { const t = ['amt', 'price', 'vol'].find(x => !fm.ed.includes(x)), a = N(v.amt), p = N(v.price), l = N(v.vol), r = t === 'amt' ? p * l : t === 'price' ? a / l : a / p; v[t] = r > 0 && isFinite(r) ? '' + +r.toFixed(t === 'vol' ? 3 : 2) : ''; $('#f-' + t).value = v[t]; }
    }
  }
  calc(); draft();
}

function saveForm() {
  const v = fm.v, bad = m => { $('#err').innerHTML = `<p class="note w" role="alert" style="margin:0 0 10px">${icon('warn')}<span>${esc(m)}</span></p>`; };
  if (fm.t === 'veh') {
    if (!(v.name || v.make || '').trim()) return bad('Give the vehicle a name.');
    const x = { id: fm.id || L.uid(), name: (v.name || v.make).trim().slice(0, 40), type: v.type, make: (v.make || '').trim(), plate: (v.plate || '').trim().toUpperCase().slice(0, 16), fuel: v.fuel, tank: N(v.tank), year: N(v.year), color: v.color, odo0: N(v.odo0), note: (v.note || '').trim(), off: !!v.off, m: Date.now() }, had = S.vehicles.find(y => y.id === x.id); if (had?.c) x.c = had.c;
    const i = S.vehicles.findIndex(y => y.id === x.id); if (i < 0) { S.vehicles.push(x); S.active = x.id; tab = 'history'; } else S.vehicles[i] = x;
    save(); shut(); return toast(i < 0 ? 'Vehicle added' : 'Saved');
  }
  if (fm.t === 'bell') {
    const r = builtRem(); if (r.name === ' ') return bad('Give the reminder a name.');
    if (r.once ? !r.date && !r.odo : !r.km && !r.months) return bad('Choose when to remind you: a distance, a time, or both.');
    if (!r.once && r.months && !r.lastDate && !L.lastOf(mine(), r.name)) r.lastDate = L.today();
    if (!r.once && r.km && r.lastOdo === null && !L.lastOf(mine(), r.name)?.odo) r.lastOdo = odoN();
    const i = S.rem.findIndex(x => x.id === r.id); i < 0 ? S.rem.push(r) : S.rem[i] = r; save(); shut(); return toast('Reminder saved');
  }
  if (['service', 'expense'].includes(fm.t) && (v.other || '').trim()) { v.items.push({ n: v.other.trim() }); v.other = ''; }
  const e = built();
  if (e.date > L.today()) return bad('That date is in the future. For something still to come, add a reminder.');
  if (fm.t === 'fuel' && (!e.amt && !e.vol)) return bad('Enter the amount or the litres.');
  if ((fm.t === 'fuel' || fm.t === 'reading') && !e.odo) return bad('Enter the odometer reading.');
  if (['service', 'expense'].includes(fm.t) && !e.items.length) return bad(fm.t === 'service' ? 'Choose what was done.' : 'Choose what it was for.');
  if (fm.t === 'income' && !e.amt) return bad('Enter the amount.');
  if (fm.t === 'trip' && !(e.odo > e.odo0)) return bad('The end reading should be more than the start.');
  if (!fm.ok) { const c = L.odoClash(e, mine()); if (c) { bad(c + ' Check the reading and the date.'); fm.ok = true; $('#sheet footer .btn').textContent = 'Save anyway'; return; } }
  const i = S.entries.findIndex(x => x.id === e.id), isNew = i < 0; isNew ? S.entries.push(e) : S.entries[i] = e; save(); shut();
  const m = e.t === 'fuel' && L.mileage(mine())[e.id];
  // After logging a job that usually repeats, offer the reminder once.
  const want = isNew && e.items && !driver() && REM(cv()).find(r => e.items.some(x => L.same(x.n, r[0])) && !S.rem.some(x => x.vid === S.active && L.same(x.name, r[0])));
  toast(m ? `Saved. ${nf(m.eff, 1)} km/${m.u} on this tank` : 'Saved', want ? ['Remind me next time', () => openForm('bell', null, { name: want[0], kind: want[1], km: want[2], months: want[3] })] : null);
}
