// Screens for signing in, for the people on a vehicle, and for invitations.
let iv = null, codeNow = null;
const ROLE = { owner: 'Owner', manager: 'Manager', driver: 'Driver', family: 'Family member' };
const WHAT = { family: 'Shares the car at home. Sees everything and adds any record, but changes only their own.', driver: 'Drives it for work. Adds refuelling, expenses, trips, fares and readings, and sees only their own.', manager: 'Runs it with you. Sees and changes everything.' };
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} minute${m > 1 ? 's' : ''} ago` : m < 1440 ? `${Math.round(m / 60)} hour${Math.round(m / 60) > 1 ? 's' : ''} ago` : L.ds(L.fromDay(Math.floor((t - new Date().getTimezoneOffset() * 6e4) / 864e5))); };
const status = () => !S.sync?.in ? '' : C.state === 'busy' ? 'Saving online' : C.state === 'error' ? C.why === 'full' ? 'The free daily limit is used up. It will try again later' : C.why === 'rules' ? 'Not saved: the online database refused. Check its rules in Firebase' : 'Not saved online yet. It will try again' : S.sync.at ? 'Saved online ' + ago(S.sync.at) : 'Waiting for a connection';
const account = () => !C.on ? '' : C.signed ? `<button class="row" data-a="account">${icon('people')}<span class="m"><b>${esc(S.sync.name)}</b><small id="cstat">${status()}</small></span>${icon('go')}</button>` : `<div class="note" style="margin-bottom:6px"><b>Keep your records safe</b><p class="mut">Sign in to save them online by themselves, open them on another phone, and share a vehicle with family or drivers.</p><button class="btn go" style="margin-top:12px" data-a="signIn">Sign in with Google</button><button class="lnk" data-a="askCode">I have an invitation code</button></div>`;
const peopleLine = v => { const n = Object.values(v.c?.people || {}).filter(p => p.role).length; return v.c && v.c.role !== 'owner' ? `You are ${{ driver: 'a driver', family: 'a family member', manager: 'a manager' }[v.c.role]} here` : n > 1 ? `${n} people` : 'Invite a driver, family or a partner'; };
function onCloud() {
  const s = $('#cstat'); if (s) s.textContent = status(); const a = $('#astat'); if (a) a.textContent = status();
  if (!cv() && $('#veil').hidden) render(); if (C.notice) { toast(C.notice); C.notice = ''; render_(); }
}
const offline = e => toast(e?.status === 403 ? 'You do not have permission for that.' : 'That did not work. Check your connection and try again.');
const busyBtn = (b, t) => { if (b) { b.disabled = true; b.textContent = t; } };

async function signIn(swap) {
  busyBtn($('#sheet .go'), 'Opening Google'); const r = await C.signIn(swap);
  if (r === 'other') return sheet(`<h2>Use this account instead?</h2><p style="margin:10px 0 18px">This phone holds the records of ${esc(S.sync.email)}. They will be replaced by the ones in ${esc(C.next.email)}. Anything not yet saved online would be lost.</p><button class="btn go" data-a="swap">Replace and sign in</button><button class="btn" data-a="noSwap">Cancel</button>`);
  if (r) { if (codeNow) showJoin(); return toast(r); }
  memo = null; if (codeNow) { render(); return showJoin(); } shut(); render(); toast(C.state === 'ok' ? 'Signed in. Your records are saved online.' : 'Signed in. Your records will be saved online when there is a connection.');
}
function showAccount() {
  sheet(`${head(esc(S.sync.name))}<p class="mut">${esc(S.sync.email)}</p><p style="margin:10px 0 18px" id="astat">${status()}</p><button class="btn go" data-a="syncNow">Save now</button><button class="btn" data-a="askCode">I have an invitation code</button><button class="btn" data-a="signOut">Sign out</button><button class="btn bad" data-a="askForget">Delete my online copy</button><p class="small" style="margin-top:14px">Signing out keeps your own vehicles on this phone. Vehicles that belong to someone else are removed from it.</p>`);
}

/* ---------- people on a vehicle ---------- */
async function showPeople() {
  const v = cv(); if (!C.signed) return sheet(`${head('Share ' + esc(v.name))}<p style="margin:10px 0 18px">Sign in first, so that people you invite can reach the vehicle from their own phones.</p><button class="btn go" data-a="signIn">Sign in with Google</button><button class="btn" data-a="close">Not now</button>`);
  if (!v.c) return sheet(`${head('Share ' + esc(v.name))}<p style="margin:10px 0 18px">${v.id.startsWith('smp') ? 'Sample vehicles cannot be shared.' : 'This vehicle is not saved online yet. Try again when you are connected.'}</p><button class="btn" data-a="close">Close</button>`);
  const own = v.c.role === 'owner', P = Object.entries(v.c.people).filter(([, p]) => p.role).sort((a, b) => (b[1].role === 'owner') - (a[1].role === 'owner')), draw = (inv = '') => sheet(`${head('People on ' + esc(v.name))}${P.map(([u, p]) => `<${own && p.role !== 'owner' ? `button data-a="person" data-v="${esc(u)}"` : 'div'} class="row">${icon('people')}<span class="m"><b>${esc(p.n)}${u === S.sync.uid ? ' (you)' : ''}</b><small>${ROLE[p.role]}</small></span>${own && p.role !== 'owner' ? icon('go') + '</button>' : '</div>'}`).join('')}<div id="invs">${inv}</div>${own ? `<button class="btn go" style="margin-top:18px" data-a="invite">${icon('plus')}Invite someone</button>` : `<button class="btn bad" style="margin-top:18px" data-a="askLeave">Leave this vehicle</button>`}`);
  draw(); if (!own) return;
  try { const l = (await C.invites()).filter(c => c.vids.includes(v.id)); if ($('#invs')) $('#invs').innerHTML = l.map(c => `<div class="row"><span class="m"><b>${esc(c.name || ROLE[c.role])}</b><small>Invited as ${ROLE[c.role].toLowerCase()}, not joined yet</small></span><button class="lnk" data-a="reshare" data-v="${esc(c.id)}">Share</button><button class="ib" data-a="uninvite" data-v="${esc(c.id)}" aria-label="Cancel the invitation">${icon('x')}</button></div>`).join(''); } catch { }
}
function showPerson(u) {
  const v = cv(), p = v.c.people[u]; sheet(`${head(esc(p.n))}<div class="f"><span>What can they do on ${esc(v.name)}?</span>${roles(p.role, 'setRole', u)}</div><button class="btn bad" style="margin-top:18px" data-a="askRemove" data-v="${esc(u)}">Remove from this vehicle</button>`);
}
const roles = (on, a, u = '') => ['family', 'driver', 'manager'].map(r => `<button class="role" data-a="${a}" data-v="${r}" data-u="${esc(u)}" aria-pressed="${on === r}"><b>${ROLE[r]}</b><small>${WHAT[r]}</small></button>`).join('');
function drawInvite() {
  const own = S.vehicles.filter(v => v.c?.role === 'owner');
  sheet(`${head('Invite someone')}<label class="f"><span>Their name</span><input id="iv-name" maxlength="40" value="${esc(iv.name)}" autocomplete="off"></label><div class="f"><span>They join as</span>${roles(iv.role, 'ivRole')}</div>${own.length > 1 ? `<div class="f"><span>Vehicles</span><div class="chips">${own.map(v => `<button class="chip" data-a="ivCar" data-v="${v.id}" aria-pressed="${iv.vids.includes(v.id)}">${esc(v.name)}</button>`).join('')}</div></div>` : ''}<button class="btn go" style="margin-top:18px" data-a="ivGo">Create the invitation</button><p class="small" style="margin-top:12px">It works once, for one person, within 7 days.</p>`);
}
const link = c => location.href.split(/[?#]/)[0] + '#join=' + c;
function showInvite(c, name, cars) {
  sheet(`${head('Invitation ready')}<p style="margin-top:8px">Send this link to ${esc(name || 'them')}. They open it, sign in with Google and join ${esc(cars)}.</p><p class="note" style="overflow-wrap:anywhere;user-select:all">${esc(link(c))}</p><p class="small" style="margin:10px 0 16px">Or they can type the code <b>${c.slice(0, 5)} ${c.slice(5)}</b> in the app.</p><button class="btn go" data-a="sendLink" data-v="${c}">${icon('share')}Share the link</button><button class="btn" data-a="close">Done</button>`);
}

/* ---------- joining ---------- */
function invited() {
  const m = location.hash.match(/^#join=([A-Za-z2-9]{10})$/); let c = m?.[1].toUpperCase(); try { if (c) { localStorage.setItem('vd-join', c); history.replaceState(null, '', location.pathname); } else c = localStorage.getItem('vd-join'); } catch { }
  if (!c || !C.on || !$('#veil').hidden) return; codeNow = c; showJoin();
}
const dropJoin = () => { codeNow = null; try { localStorage.removeItem('vd-join'); } catch { } };
async function showJoin() {
  if (!C.uid) { if (C.signed && navigator.onLine) { sheet(`<h2>Opening your invitation</h2>`); for (let i = 0; i < 40 && C.signed && !C.uid; i++) await new Promise(r => setTimeout(r, 250)); if (C.uid) return showJoin(); } return sheet(`<h2>You are invited to a vehicle</h2><p style="margin:10px 0 18px">Sign in with Google to see it and join. The owner sees your name, not your email address.</p><button class="btn go" data-a="signIn">Sign in with Google</button><button class="btn" data-a="noJoin">Not now</button>`); }
  let c; try { sheet('<h2>Opening your invitation</h2>'); c = await C.look(codeNow); } catch (e) { shut(); return offline(e); }
  if (!c) { dropJoin(); return sheet(`<h2>This invitation no longer works</h2><p style="margin:10px 0 18px">It was used already, cancelled, or is more than 7 days old. Ask the owner for a new one.</p><button class="btn" data-a="close">Close</button>`); }
  if (c.owner === C.uid) { dropJoin(); return sheet(`<h2>This is your own invitation</h2><p style="margin:10px 0 18px">Send the link to the person you want to invite.</p><button class="btn go" data-a="sendLink" data-v="${esc(c.id)}">Share the link</button><button class="btn" data-a="close">Close</button>`); }
  iv = c; sheet(`<h2>${esc(c.from)} invited you</h2><p style="margin:10px 0 4px"><b>${esc(c.cars)}</b></p><p class="mut" style="margin-bottom:18px">You join as ${{ driver: 'a driver: you add refuelling, expenses, trips, fares and readings, and see only your own. The owner sees what you add.', family: 'a family member: you see everything and add any record, and change only your own.', manager: 'a manager: you see and change everything on it.' }[c.role] || ''}</p><button class="btn go" data-a="joinGo">Join</button><button class="btn" data-a="noJoin">Not now</button>`);
}

const AC = {
  signIn: () => { if (!C.signed || !C.uid) signIn(); }, swap: () => signIn(C.next), noSwap: async () => { await C.cancel(); shut(); }, account: () => showAccount(), syncNow: async () => { await C.sync(); },
  signOut: async () => { busyBtn($('#sheet [data-a=signOut]'), 'Signing out'); await C.signOut(); shut(); render(); toast('Signed out'); },
  askForget: () => sheet(`<h2>Delete your online copy?</h2><p style="margin:10px 0 18px">This removes your vehicles, records and invitations from the server and signs you out. People you share a vehicle with lose it. The records on this phone stay.</p><button class="btn bad" data-a="forget">Delete the online copy</button><button class="btn" data-a="close">Keep it</button>`),
  forget: async () => { busyBtn($('#sheet .bad'), 'Deleting'); try { await C.forget(); memo = null; shut(); render(); toast('Your online copy was deleted'); } catch (e) { shut(); offline(e); } },
  people: () => showPeople(), person: v => showPerson(v), invite: () => { iv = { name: '', role: S.vehicles.some(v => v.c?.role === 'owner' && Object.values(v.c.people).some(p => p.role === 'driver')) ? 'driver' : 'family', vids: [S.active] }; drawInvite(); }, ivRole: v => { iv.role = v; drawInvite(); }, ivCar: v => { iv.vids = iv.vids.includes(v) ? iv.vids.filter(x => x !== v) : [...iv.vids, v]; drawInvite(); },
  ivGo: async () => { if (!iv.vids.length) return toast('Choose a vehicle.'); if (iv.vids.length > 10) return toast('Choose up to 10 vehicles for one invitation.'); const x = iv; busyBtn($('#sheet .go'), 'Creating'); try { const c = await C.invite(x.vids, x.role, x.name.trim()); showInvite(c, x.name.trim(), S.vehicles.filter(v => x.vids.includes(v.id)).map(v => v.name).join(', ')); } catch (e) { drawInvite(); offline(e); } },
  reshare: v => AC.sendLink(v), uninvite: async v => { try { await C.uninvite(v); showPeople(); } catch (e) { offline(e); } },
  sendLink: async v => { const text = 'Join my vehicle on Vehicle Diary: ' + link(v); if (navigator.share) try { return await navigator.share({ text }); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(text); const b = $('#sheet .go'); if (b) b.textContent = 'Link copied'; } catch { showInvite(v, '', 'the vehicle'); } },
  setRole: async (v, d) => { try { await C.setRole(S.active, d.u, v); showPeople(); } catch (e) { offline(e); } },
  askRemove: u => { const p = cv().c.people[u]; sheet(`<h2>Remove ${esc(p.n)}?</h2><p style="margin:10px 0 18px">They can no longer see ${esc(cv().name)}. The records they added stay.</p><button class="btn bad" data-a="removeGo" data-v="${esc(u)}">Remove</button><button class="btn" data-a="close">Keep them</button>`); },
  removeGo: async u => { try { await C.remove(S.active, u); showPeople(); } catch (e) { offline(e); } },
  askLeave: () => sheet(`<h2>Leave ${esc(cv().name)}?</h2><p style="margin:10px 0 18px">It goes from your phone. The records you added stay with the owner, and you need a new invitation to come back.</p><button class="btn bad" data-a="leaveGo">Leave</button><button class="btn" data-a="close">Stay</button>`),
  leaveGo: () => { const id = S.active; S.vehicles = S.vehicles.filter(v => v.id !== id); S.entries = S.entries.filter(e => e.vid !== id); S.rem = S.rem.filter(r => r.vid !== id); S.sync.del.push(id); S.active = S.vehicles[0]?.id || null; tab = 'history'; save(true); shut(); toast('You left the vehicle'); },
  askCode: () => { sheet(`${head('Join with a code')}<label class="f"><span>Invitation code</span><input id="jcode" autocomplete="off" autocapitalize="characters" maxlength="12" placeholder="10 letters and numbers"></label><button class="btn go" style="margin-top:18px" data-a="codeGo">Continue</button>`); $('#jcode').focus(); },
  codeGo: () => { const c = $('#jcode').value.toUpperCase().replace(/\s/g, ''); if (!/^[A-Z2-9]{10}$/.test(c)) return toast('The code has 10 letters and numbers.'); codeNow = c; try { localStorage.setItem('vd-join', c); } catch { } showJoin(); },
  noJoin: () => { dropJoin(); shut(); }, joinGo: async () => { const c = iv; busyBtn($('#sheet .go'), 'Joining'); try { await C.join(c); dropJoin(); memo = null; tab = 'history'; shut(); render(); scrollTo(0, 0); toast(`You joined ${c.cars}`); } catch (e) { shut(); offline(e); } },
  who: v => { find = v; render(); scrollTo(0, 0); }
};
document.addEventListener('input', e => { if (e.target.id === 'iv-name') iv.name = e.target.value; });
