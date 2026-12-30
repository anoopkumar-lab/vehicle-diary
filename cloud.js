// Optional sign-in, backup and shared vehicles. The phone's own copy (S) stays the one the screens use; this brings it and the online copy together.
// S.sync = { uid, in, name, email, at, del: [vehicles to remove online], v: { vehicle id: { m, rev, mrev, rrev, cur, role, e: {record: m}, r: {reminder: m} } } }
// e and r hold the version both sides last agreed on, so a record that differs was changed here, and one that is missing was deleted here.
const C = (() => {
  const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-', TICK = '`';
  let cfg = window.claude?.use ? null : CLOUD, sdk = null, auth = null, user = null, busy = null, again = false, timer = 0;
  if (['localhost', '127.0.0.1'].includes(location.hostname)) try { cfg = JSON.parse(localStorage.getItem('vd-test-cloud')) || cfg; } catch { }
  const out = { state: '', get on() { return !!cfg; }, get user() { return user; }, get uid() { return user?.uid || ''; }, get signed() { return !!S.sync?.in; } };
  const tell = s => { out.state = s; onCloud(); };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { broken = true; } };
  const EDIT = ['owner', 'manager'], REMS = [...EDIT, 'family']; // who changes the vehicle and everyone's records; who sets reminders

  /* ---------- Google sign-in ---------- */
  function ready() {
    if (!cfg) return Promise.reject(Error('off'));
    if (cfg.test) return Promise.resolve(null);
    return sdk ||= (async () => { const [A, B] = await Promise.all([import(SDK + 'app.js'), import(SDK + 'auth.js')]); auth = B.getAuth(A.initializeApp(cfg)); await auth.authStateReady(); return B; })().catch(e => { sdk = null; throw e; });
  }
  const WORDS = { 'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.', 'auth/network-request-failed': 'No connection. Try again when you are online.', 'auth/unauthorized-domain': 'This web address is not allowed to sign in yet.', 'auth/operation-not-supported-in-this-environment': 'Sign-in does not work here. Open the app in your browser and try again.' };
  const testUser = () => { const u = JSON.parse(localStorage.getItem('vd-test-user')), b = o => btoa(JSON.stringify(o)).replace(/=/g, ''); return { uid: u.uid, displayName: u.name, email: u.uid + '@example.com', getIdToken: async () => `${b({ alg: 'none', typ: 'JWT' })}.${b({ sub: u.uid, user_id: u.uid, aud: cfg.projectId, iss: 'https://securetoken.google.com/' + cfg.projectId, iat: 0, exp: 4e9, auth_time: 0, firebase: { sign_in_provider: 'google.com', identities: {} } })}.` }; };
  /** Returns '' when signed in, 'other' when this phone holds another account's records, or a sentence that says what went wrong. */
  async function signIn(swap) {
    let B; try { B = await ready(); } catch { return 'Sign-in could not load. Check your connection and try again.'; }
    try {
      let u; if (swap) u = swap; else if (cfg.test) u = testUser(); else { const p = new B.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); u = (await B.signInWithPopup(auth, p)).user; }
      if (!swap && S.sync?.uid && S.sync.uid !== u.uid) { out.next = u; return 'other'; }
      if (swap) S = blank();
      user = u; S.sync = { del: [], v: {}, ...S.sync, uid: u.uid, in: 1, name: S.sync?.name || (u.displayName || u.email || 'Me').slice(0, 40), email: u.email || '' }; keep(); await sync(); return '';
    } catch (e) { return ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code) ? 'Sign-in was closed.' : WORDS[e.code] || 'Sign-in did not work. Please try again.'; }
  }
  const drop = async () => { try { if (!cfg.test) { const B = await ready(); await B.signOut(auth); } } catch { } user = null; };
  /** Your own vehicles stay on the phone. Vehicles that belong to someone else go. */
  async function signOut(skip) {
    if (!skip) await sync(); clearTimeout(timer); if (busy) await busy; await drop();
    S.vehicles.filter(v => v.c && v.c.role !== 'owner').forEach(v => gone(v.id)); if (S.sync) S.sync.in = 0; fix(); keep(); tell('');
  }
  async function cancel() { out.next = null; await drop(); }

  /* ---------- Firestore over plain requests ---------- */
  const enc = v => v === null ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(Math.round(v)) } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
  const dec = v => 'integerValue' in v ? +v.integerValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(dec) : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)])) : Object.values(v)[0];
  const DB = () => `projects/${cfg.projectId}/databases/(default)/documents`, root = () => (cfg.host || 'https://firestore.googleapis.com') + '/v1/' + DB();
  async function api(tail, body) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000);
    try {
      const x = await fetch(root() + tail, { method: body ? 'POST' : 'GET', signal: ctl.signal, headers: { Authorization: 'Bearer ' + await user.getIdToken(), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
      if (!x.ok) { const e = Error('database ' + x.status + ' ' + (await x.text()).slice(0, 200)); e.status = x.status; throw e; } return x.json();
    } finally { clearTimeout(t); }
  }
  const doc = d => ({ id: d.name.split('/').pop(), ut: d.updateTime, ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, dec(v)])) });
  const query = async (path, where, only) => (await api(path + ':runQuery', { structuredQuery: { ...(only ? { select: { fields: [{ fieldPath: '__name__' }] } } : {}), from: [{ collectionId: where.from }], ...(where.f ? { where: { fieldFilter: { field: { fieldPath: where.f }, op: where.op, value: where.v } } } : {}) } })).filter(x => x.document).map(x => doc(x.document));
  const one = async path => { try { return doc(await api('/' + path)); } catch (e) { if (e.status === 404) return null; throw e; } };
  // set: whole document. Otherwise only the paths in data change; undefined removes one. now: paths that take the server's time.
  function put(path, data, { set, now = [], add, rm, ut, exists } = {}) {
    const fields = {}, mask = [];
    for (const [k, v] of Object.entries(data)) { mask.push(k); if (v === undefined) continue; const p = k.split('.').map(x => x.replaceAll(TICK, '')), z = p.pop(); let o = fields; for (const s of p) o = (o[s] ||= { mapValue: { fields: {} } }).mapValue.fields; o[z] = enc(v); }
    const tr = [...now.map(f => ({ fieldPath: f, setToServerValue: 'REQUEST_TIME' })), ...(add ? [{ fieldPath: add[0], appendMissingElements: { values: [enc(add[1])] } }] : []), ...(rm ? [{ fieldPath: rm[0], removeAllFromArray: { values: [enc(rm[1])] } }] : [])];
    return { update: { name: DB() + '/' + path, fields }, ...(set ? {} : { updateMask: { fieldPaths: mask } }), ...(tr.length ? { updateTransforms: tr } : {}), ...(ut ? { currentDocument: { updateTime: ut } } : exists !== undefined ? { currentDocument: { exists } } : {}) };
  }
  const commit = writes => api(':commit', { writes });
  const Q = u => TICK + u + TICK;

  /* ---------- keeping the two copies together ---------- */
  const strip = ({ c, ...v }) => JSON.stringify(v), slim = ({ by, vid, ...e }) => JSON.stringify(e);
  function gone(vid) { S.vehicles = S.vehicles.filter(v => v.id !== vid); S.entries = S.entries.filter(e => e.vid !== vid); S.rem = S.rem.filter(r => r.vid !== vid); if (S.sync) delete S.sync.v[vid]; }
  function fix() { memo = null; if (!cv()) S.active = S.vehicles[0]?.id || null; }
  const people = d => Object.fromEntries(Object.entries(d.names).map(([u, n]) => [u, { n, role: d.roles[u] || '' }]));

  // Only one side changed: that side wins. Both changed: the later edit wins, and an edit beats a deletion.
  function blend(K, list, far, vid, sort) {
    const at = new Map(list.map((x, i) => [x.id, i])), kill = new Set(); let hit = false;
    for (const f of far) {
      const i = at.get(f.id), l = i === undefined ? null : list[i], base = K[f.id]; if (f.m === base) continue;
      const dirty = l ? l.m !== base : base !== undefined;
      if (dirty && l && l.m > f.m) { if (f.gone) delete K[f.id]; else K[f.id] = f.m; continue; }
      if (f.gone) { delete K[f.id]; if (l) { kill.add(f.id); hit = true; } continue; }
      let x; try { x = safe(sort, { ...JSON.parse(f.d), id: f.id, vid }); } catch { x = null; } if (!x) continue;
      x.m = f.m; if (sort === 'entries') x.by = f.by; K[f.id] = f.m; hit = true;
      if (l) list[i] = x; else { at.set(f.id, list.length); list.push(x); }
    }
    return { list: kill.size ? list.filter(x => !kill.has(x.id)) : list, hit };
  }
  // Records from other people go through the same checks as a backup file.
  function safe(sort, x) { const d = L.clean({ vehicles: [{ id: x.vid, name: 'x' }], entries: sort === 'entries' ? [x] : [], rem: sort === 'rem' ? [x] : [] }); return d[sort][0] || null; }

  async function round() {
    const Y = S.sync, me = user.uid, same = () => { if (S.sync !== Y || !user) throw Error('stop'); }; let hit = false;
    const docs = Object.fromEntries((await query('', { from: 'vehicles', f: 'uids', op: 'ARRAY_CONTAINS', v: enc(me) })).map(d => [d.id, d])); same();
    for (const vid of [...Y.del]) {
      const d = docs[vid];
      if (d && d.owner === me) { if (!d.gone) await commit([put('vehicles/' + vid, { gone: true, uids: [me], roles: { [me]: 'owner' }, m: Date.now() }, { now: ['rev'], ut: d.ut })]); await purge(vid); } else if (d) await commit([put('vehicles/' + vid, { ['roles.' + Q(me)]: undefined }, { rm: ['uids', me] })]);
      same(); Y.del = Y.del.filter(x => x !== vid); if (!S.vehicles.some(v => v.id === vid)) delete Y.v[vid]; else Y.v[vid] = undefined; delete docs[vid]; if (d) again = true; keep();
    }
    if (again) return again = false, 'again';
    for (const vid of Object.keys(Y.v)) if (!docs[vid]) { if (Y.v[vid]?.role && Y.v[vid].role !== 'owner') { const v = S.vehicles.find(v => v.id === vid); gone(vid); hit = true; if (v) out.notice = `You no longer have access to ${v.name}.`; } else { out.notice = 'Your online copy was deleted from another phone. The records here are kept.'; await drop(); S.vehicles.forEach(v => delete v.c); delete S.sync; keep(); throw Error('stop'); } }
    for (const d of Object.values(docs)) {
      const l = S.vehicles.find(v => v.id === d.id);
      if (d.gone) { if (Y.v[d.id]) { gone(d.id); hit = true; } else if (l) { await commit([put('vehicles/' + d.id, { gone: false, d: strip(l), m: l.m || 1, odo: L.odoNow(l, S.entries) }, { ut: d.ut })]); return 'again'; } continue; }
      let K = Y.v[d.id]; const role = d.roles[me];
      if (!K || (K.role !== role && [K.role, role].includes('driver'))) { K = Y.v[d.id] = { ...(K || { e: {}, r: {} }), rev: '', mrev: '', rrev: '', cur: '' }; }
      if (role === 'driver' && K.role && K.role !== 'driver') { S.entries = S.entries.filter(e => e.vid !== d.id || !e.by || e.by === me); const m = new Set(S.entries.map(e => e.id)); Object.keys(K.e).forEach(i => { if (!m.has(i)) delete K.e[i]; }); hit = true; }
      K.role = role;
      const c = { role, owner: d.owner, odo: d.odo, people: people(d) };
      if (!l || (d.m !== K.m && !(l.m !== K.m && (l.m || 0) > d.m && EDIT.includes(role)))) { let v; try { v = L.clean({ vehicles: [{ ...JSON.parse(d.d), id: d.id }], entries: [] }).vehicles[0]; } catch { } if (v) { v.m = d.m; v.c = c; const i = S.vehicles.findIndex(x => x.id === d.id); i < 0 ? S.vehicles.push(v) : S.vehicles[i] = v; hit = true; } } else { if (JSON.stringify(l.c) !== JSON.stringify(c)) hit = true; l.c = c; }
      K.m = d.m;
      const mrev = d.revs?.[me] || '', P = '/vehicles/' + d.id;
      if (d.rrev && d.rrev !== K.rrev) { const f = await query(P, { from: 'rem' }); same(); const b = blend(K.r, S.rem, f, d.id, 'rem'); S.rem = b.list; hit ||= b.hit; K.rrev = d.rrev; }
      if (role !== 'driver' ? d.rev !== K.rev : mrev !== K.mrev) {
        const f = await query(P, role === 'driver' ? { from: 'entries', f: 'by', op: 'EQUAL', v: enc(me) } : K.cur ? { from: 'entries', f: 'at', op: 'GREATER_THAN', v: { timestampValue: new Date(Date.parse(K.cur) - 1e4).toISOString() } } : { from: 'entries' }); same();
        const b = blend(K.e, S.entries, f, d.id, 'entries'); S.entries = b.list; hit ||= b.hit; K.rev = d.rev; K.mrev = mrev; K.cur = f.reduce((m, x) => x.at > m ? x.at : m, K.cur);
      }
      fix(); keep();
    }
    hit = twins(docs, me) || hit;
    for (const v of S.vehicles.filter(v => !docs[v.id] && !v.id.startsWith('smp'))) {
      try {
        const t = v.m || 1, r = await commit([put('vehicles/' + v.id, { owner: me, uids: [me], roles: { [me]: 'owner' }, names: { [me]: Y.name }, d: strip(v), m: t, odo: L.odoNow(v, S.entries), gone: false, revs: {}, join: '' }, { set: 1, exists: false })]); same();
        docs[v.id] = { id: v.id, owner: me, roles: { [me]: 'owner' }, ut: r.writeResults[0].updateTime }; Y.v[v.id] = { m: t, rev: '', mrev: '', rrev: '', cur: '', role: 'owner', e: {}, r: {} }; v.c = { role: 'owner', owner: me, odo: 0, people: { [me]: { n: Y.name, role: 'owner' } } }; keep();
      } catch (e) {
        if (![403, 409].includes(e.status)) throw e;
        // The number belongs to a vehicle that is not ours, such as one from someone else's backup. Keep the records under a new one.
        const id = L.uid(); [S.entries, S.rem].forEach(l => l.forEach(x => { if (x.vid === v.id) { x.vid = id; x.id = L.uid(); delete x.by; } })); if (S.active === v.id) S.active = id; v.id = id; delete v.c; fix(); keep(); return 'again';
      }
    }
    for (const v of S.vehicles.slice()) { const d = docs[v.id]; if (d && Y.v[v.id] && await push(v, d, Y, me, same) === 'again') return 'again'; }
    if (hit) { fix(); render_(); } keep();
  }

  async function push(v, d, Y, me, same) {
    const K = Y.v[v.id], role = K.role, P = 'vehicles/' + v.id, ed = EDIT.includes(role), rem_ = REMS.includes(role), all = [];
    const es = S.entries.filter(e => e.vid === v.id), rs = S.rem.filter(r => r.vid === v.id), odo = L.odoNow(v, S.entries);
    // Drivers who see only their own records cannot work out when a job was last done, so it is written on the reminder for them.
    if (rem_) { const l = L.asc(es); rs.forEach(r => { const u = L.due({ ...r, pub: null }, l, odo), p = { date: u.lastDate, odo: u.lastOdo, done: u.done }; if (JSON.stringify(p) !== JSON.stringify(r.pub || null)) { r.pub = p; r.m = Math.max(Date.now(), (r.m || 0) + 1); } }); }
    const scan = (list, base, kind) => { const has = new Set(); list.forEach(x => { has.add(x.id); x.m ||= 1; if (base[x.id] !== x.m) all.push({ kind, id: x.id, m: x.m, by: x.by || me, x }); }); Object.keys(base).forEach(id => { if (!has.has(id)) all.push({ kind, id, m: Date.now(), dead: 1 }); }); };
    if (rem_) scan(rs, K.r, 'rem'); scan(es, K.e, 'entries');
    const mine = all.filter(w => ed || w.kind === 'rem' || w.dead || w.by === me), veh = ed && v.m !== K.m, count = role === 'driver' ? Math.max(odo, d.odo || 0) : odo;
    if (!mine.length && !veh && !(ed && d.odo !== undefined && d.odo !== odo)) return;
    let ut = d.ut;
    for (let i = 0; i === 0 || i < mine.length; i += 150) {
      const part = mine.slice(i, i + 150), whose = new Set([me]), rem = part.some(w => w.kind === 'rem'), sent = v.m || 1;
      const writes = part.map(w => { const path = `${P}/${w.kind}/${w.id}`; if (w.dead) { if (ed && w.kind === 'entries') Object.entries(v.c?.people || {}).forEach(([u, p]) => p.role === 'driver' && whose.add(u)); return put(path, { gone: true, m: w.m }, { now: ['at'], exists: true }); } if (ed) whose.add(w.by); return put(path, { by: w.by, m: w.m, gone: false, t: w.x.t || 'rem', d: slim(w.x) }, { set: 1, now: ['at'] }); });
      writes.unshift(put(P, { odo: count, ...(veh && !i ? { d: strip(v), m: sent } : {}) }, { now: ['rev', ...[...whose].map(u => 'revs.' + Q(u)), ...(rem ? ['rrev'] : [])], ut }));
      let r; try { r = await commit(writes); } catch (e) { if ([400, 409, 412].includes(e.status)) return 'again'; if (e.status === 404) { part.filter(w => w.dead).forEach(w => delete K[w.kind === 'rem' ? 'r' : 'e'][w.id]); return 'again'; } throw e; } same();
      // Nobody else touched the vehicle since we read it, or the write would have been refused. So everything up to now has been seen.
      ut = r.writeResults[0].updateTime; const tr = r.writeResults[0].transformResults || [], now = tr[0]?.timestampValue || r.commitTime; K.rev = now; K.mrev = now; K.cur = now; if (rem) K.rrev = now; if (veh && !i) K.m = sent;
      part.forEach(w => { const b = K[w.kind === 'rem' ? 'r' : 'e']; if (w.dead) delete b[w.id]; else { b[w.id] = w.m; if (w.kind === 'entries') w.x.by = w.by; } }); keep();
    }
  }

  // The same car set up on two phones before signing in becomes one car, not two.
  function twins(docs, me) {
    let hit = false;
    for (const v of S.vehicles.filter(v => !docs[v.id] && !v.id.startsWith('smp'))) {
      const mine = S.entries.filter(e => e.vid === v.id), t = S.vehicles.find(x => docs[x.id]?.owner === me && !docs[x.id].gone && (L.same(x.name, v.name) || (v.plate && x.plate === v.plate)) && (!mine.length || (() => { const o = S.entries.filter(e => e.vid === x.id), n = mine.length - L.fresh(o, mine).length; return n >= Math.min(mine.length, o.length || 1e9) / 2; })()));
      if (!t) continue; const have = S.entries.filter(e => e.vid === t.id), ok = new Set(L.fresh(have, mine)); S.entries = S.entries.filter(e => e.vid !== v.id || ok.has(e)); ok.forEach(e => e.vid = t.id);
      S.rem = S.rem.filter(r => r.vid !== v.id || !S.rem.some(x => x.vid === t.id && L.same(x.name, r.name))); S.rem.forEach(r => { if (r.vid === v.id) r.vid = t.id; }); if (S.active === v.id) S.active = t.id; S.vehicles = S.vehicles.filter(x => x !== v); hit = true;
    }
    return hit;
  }

  async function purge(vid) { for (const k of ['entries', 'rem']) { const x = await query('/vehicles/' + vid, { from: k }, true); for (let i = 0; i < x.length; i += 300) await commit(x.slice(i, i + 300).map(d => ({ delete: `${DB()}/vehicles/${vid}/${k}/${d.id}` }))); } }

  function sync() {
    clearTimeout(timer); timer = 0; if (!user || !S.sync?.in) return Promise.resolve(); if (busy) { again = true; return busy; }
    tell('busy'); return busy = (async () => { again = false; for (let i = 0; i < 6; i++) if (await round() !== 'again') { S.sync.at = Date.now(); keep(); return; } throw Error('busy'); })()
      .then(() => tell('ok'), e => { if (e.message !== 'stop') { console.warn('sync', e.message); out.why = e.status === 429 ? 'full' : e.status === 403 ? 'rules' : ''; } tell(e.message === 'stop' ? '' : 'error'); })
      .finally(() => { busy = null; if (again) { again = false; later(500); } });
  }
  const later = (ms = 2500) => { if (!user || !S.sync?.in) return; clearTimeout(timer); timer = setTimeout(sync, ms); };

  /* ---------- people ---------- */
  async function invite(vids, role, name) {
    await sync(); if (out.state !== 'ok') throw Error('offline'); const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', code = [...crypto.getRandomValues(new Uint8Array(10))].map(b => A[b % 32]).join('');
    const cars = S.vehicles.filter(v => vids.includes(v.id)).map(v => v.name).join(', ').slice(0, 500);
    await commit([put('invites/' + code, { owner: user.uid, from: S.sync.name, name: name.slice(0, 40), cars, vids, role, used: '' }, { set: 1, now: ['at'], exists: false })]); return code;
  }
  const invites = async () => (await query('', { from: 'invites', f: 'owner', op: 'EQUAL', v: enc(user.uid) })).filter(x => !x.used && Date.parse(x.at) > Date.now() - 6048e5);
  const uninvite = code => commit([{ delete: `${DB()}/invites/${code}` }]);
  const look = async code => { const c = await one('invites/' + code); return !c || c.used || Date.parse(c.at) < Date.now() - 6048e5 ? null : c; };
  async function join(c) {
    const have = new Set(S.vehicles.filter(v => v.c && S.sync.v[v.id]).map(v => v.id)), v = c.vids.filter(x => !have.has(x)), nm = c.name || S.sync.name; if (!v.length) return;
    await commit([...v.map(id => put('vehicles/' + id, { join: c.id, ['roles.' + Q(user.uid)]: c.role, ['names.' + Q(user.uid)]: nm }, { add: ['uids', user.uid], exists: true })), put('invites/' + c.id, { used: user.uid }, { exists: true })]);
    await sync(); S.active = v.find(x => S.vehicles.some(y => y.id === x)) || S.active; fix(); keep();
  }
  const setRole = async (vid, uid, role) => { await commit([put('vehicles/' + vid, { ['roles.' + Q(uid)]: role }, { exists: true })]); await sync(); };
  const remove = async (vid, uid) => { await commit([put('vehicles/' + vid, { ['roles.' + Q(uid)]: undefined }, { rm: ['uids', uid], exists: true })]); await sync(); };
  /** Delete everything of this person's online. The phone keeps its own copy. */
  async function forget() {
    clearTimeout(timer); if (busy) await busy; const me = user.uid;
    for (const d of await query('', { from: 'vehicles', f: 'uids', op: 'ARRAY_CONTAINS', v: enc(me) })) { if (d.owner === me) { await purge(d.id); await commit([{ delete: `${DB()}/vehicles/${d.id}` }]); } else await commit([put('vehicles/' + d.id, { ['roles.' + Q(me)]: undefined }, { rm: ['uids', me] })]); }
    for (const c of await query('', { from: 'invites', f: 'owner', op: 'EQUAL', v: enc(me) })) await uninvite(c.id);
    await signOut(true); S.vehicles.forEach(v => delete v.c); delete S.sync; keep(); tell('');
  }

  async function wake() {
    if (!cfg || !S.sync?.in || document.hidden || !navigator.onLine) return;
    if (!user) { try { await ready(); } catch { return; } const u = cfg.test ? testUser() : auth.currentUser; if (!S.sync?.in) return; if (!u || u.uid !== S.sync.uid) { S.sync.in = 0; keep(); return tell(''); } user = u; }
    if (Date.now() - (S.sync.at || 0) > 4000) sync();
  }
  function begin() { if (!cfg) return; addEventListener('online', wake); document.addEventListener('visibilitychange', () => document.hidden ? user && timer && sync() : wake()); setInterval(() => { if (!document.hidden) wake(); }, cfg.every || 12e4); setTimeout(wake, 300); }
  return Object.assign(out, { signIn, signOut, cancel, sync, later, begin, invite, invites, uninvite, look, join, setRole, remove, forget });
})();
