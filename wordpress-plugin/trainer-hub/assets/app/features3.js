/* Batch 3 features: chat, form-check videos, group classes and bookings. */
{
const TH = window.TH, { esc, today, addDays, fmtDate } = TH;

/* ---------- shared helpers ---------- */
const pad = n => String(n).padStart(2, '0');
/** Index just after the page heading block (<div class="head">…</div>), counting nested divs. */
const afterHead = html => { const s = html.indexOf('<div class="head"'); if (s < 0) return 0; const re = /<\/?div\b/g; re.lastIndex = s; let depth = 0, m;
  while ((m = re.exec(html))) { depth += m[0] === '<div' ? 1 : -1; if (!depth) return html.indexOf('>', m.index) + 1; } return 0; };
TH.nowStr = () => { const d = new Date(); return `${TH.ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
TH.parseDT = s => new Date(String(s).replace(' ', 'T'));
TH.fmtDT = (s, o = { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) => TH.parseDT(s).toLocaleString('en-AU', o);
TH.fmtTime = s => TH.parseDT(s).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' });
TH.VERDICTS = { good: ['Looks good', 'ok'], tweak: ['Small tweaks', 'warn'], redo: ['Needs work', 'bad'] };
TH.REPORT_NAMES = Object.assign(TH.REPORT_NAMES || {}, { message: (db, id) => { const m = (db.messages || []).find(x => x.id === id); return m ? '“' + m.body.slice(0, 40) + (m.body.length > 40 ? '…”' : '”') : 'Deleted message'; } });
const videoUrls = {}; // demo only: uploaded videos live in this browser tab, never saved

/* ---------- demo data ---------- */
TH.SEED_HOOKS.push((db) => {
  const at = (d, hm) => `${addDays(today(), d)} ${hm}`;
  // Messages
  db.messages = []; let mid = 1;
  const M = (from, to, d, hm, body, read = true) => db.messages.push({ id: mid++, from, to, body, created: at(d, hm), read: read ? at(d, hm) : null });
  M(2, 3, -6, '07:40', 'Morning Mia! New program is in your app. Upper and lower split, 2 days each week to start.');
  M(3, 2, -6, '08:12', 'Thanks Sam. Should I still do the Saturday bootcamp on top?');
  M(2, 3, -6, '08:20', 'Yes, treat it as your cardio day. Keep it easy if your legs are sore from Friday.');
  M(3, 2, -2, '18:05', 'Squats felt heavy today. I sent a form check from my last set.');
  M(2, 3, -2, '19:30', 'Saw it. Depth is great, small tweak on your knees. Notes are on the video.');
  M(3, 2, -1, '07:02', 'Got it, will try that next session 💪');
  M(2, 3, 0, '06:45', 'Check-in is due today. Also you\'re 2 kg off your goal trend, great work!', false);
  M(2, 4, -3, '12:10', 'Jack, can you log your food for a few days this week? Want to check protein.');
  M(4, 2, -3, '12:31', 'Will do.');
  M(4, 2, -1, '20:14', 'Can I swap Tuesday class for Thursday this week?', false);
  M(8, 9, -4, '05:30', 'Beach run club is on Sunday. Bring water!');
  M(9, 8, -4, '06:02', 'See you there');
  // Form checks
  const ex = n => db.exercises.find(e => e.name === n).id;
  db.formchecks = [
    { id: 1, client: 3, trainer: 2, exercise_id: ex('Barbell Back Squat'), note: 'Last set at 60 kg. Felt my knees cave a bit?', video: null, created: at(-2, '18:03'), status: 'reviewed', verdict: 'tweak', feedback: 'Depth is great and your back stays neutral. Your knees drift in as you stand up, mostly on the last two reps.', notes: [{ t: 4, text: 'Knees cave here. Push them out over your little toes.' }, { t: 9, text: 'Good bracing on this rep.' }], reviewed: at(-2, '19:28') },
    { id: 2, client: 4, trainer: 2, exercise_id: ex('Romanian Deadlift'), note: 'First time with 80 kg', video: null, created: at(-1, '17:45'), status: 'waiting', verdict: null, feedback: '', notes: [], reviewed: null },
    { id: 3, client: 9, trainer: 8, exercise_id: ex('Barbell Back Squat'), note: 'Is this deep enough?', video: null, created: at(-8, '09:10'), status: 'reviewed', verdict: 'good', feedback: 'Yes, nice and deep. Keep it up.', notes: [], reviewed: at(-7, '08:00') },
  ];
  // Classes: Sam runs a weekly bootcamp and a small-group strength class; Kai runs a run club
  db.classes = []; db.bookings = []; let cid = 1, bid = 1;
  const nextDow = (dow, w) => { const t = today(), d = addDays(t, ((dow - TH.dow(t)) + 7) % 7 + 7 * w); return d; };
  const C = (trainer, title, date, hm, mins, cap, loc, notes) => { const c = { id: cid++, trainer, title, starts: `${date} ${hm}`, duration: mins, capacity: cap, location: loc, notes, cancelled: false }; db.classes.push(c); return c; };
  const B = (c, user, status = 'booked', attended = null) => db.bookings.push({ id: bid++, class_id: c.id, user, status, attended, created: addDays(c.starts.slice(0, 10), -3) });
  for (let w = -2; w <= 3; w++) {
    const sat = C(2, 'Saturday bootcamp', nextDow(6, w), '07:00', 45, 12, 'New Farm Park, by the playground', 'Bring a towel and water. Runs rain or shine.');
    const tue = C(2, 'Small-group strength', nextDow(2, w), '18:00', 60, 3, 'Sam\'s studio, Newstead', 'Barbell work in a group of 3. Book early.');
    C(8, 'Beach run club', nextDow(7, w), '06:00', 50, 20, 'Burleigh Heads, surf club', 'All paces welcome.');
    const past = tue.starts < TH.nowStr();
    if (w <= 0 || w === 1) { B(sat, 3, 'booked', past ? true : null); B(sat, 5, 'booked', past ? w % 2 === 0 : null); }
    B(tue, 4, 'booked', past ? true : null); B(tue, 5, 'booked', past ? true : null); B(tue, 6, 'booked', past ? false : null);
  }
  for (const c of db.classes.filter(x => x.trainer === 8)) B(c, 9, 'booked', c.starts < TH.nowStr() ? true : null);
  // More classes so every member has something to join. "Open" classes show to everyone, solo members included.
  for (let w = 0; w <= 3; w++) {
    C(2, 'HIIT express', nextDow(1, w), '06:00', 30, 16, 'Sam\'s studio, Newstead', 'Fast 30-minute interval session before work.').open = true;
    C(2, 'Lunchtime core', nextDow(3, w), '12:15', 30, 8, 'Sam\'s studio, Newstead', 'Core and posture. For Sam\'s clients.');
    C(2, 'Mobility and stretch', nextDow(4, w), '17:30', 45, 14, 'New Farm Park, by the river', 'Bring a mat. Gentle and good for sore legs.').open = true;
    const box = C(2, 'Boxing fitness', nextDow(5, w), '06:00', 45, 5, 'Sam\'s studio, Newstead', 'Gloves provided. Small group, books out fast.'); box.open = true; [4, 5, 6, 9].forEach(u => B(box, u));
    const bh = C(8, 'Beach HIIT', nextDow(6, w), '08:00', 45, 20, 'Burleigh Heads, surf club', 'Sand sprints and bodyweight circuits.'); bh.open = true; B(bh, 9);
  }
});

/* ---------- demo backend ---------- */
const baseMock = TH.MockAPI;
TH.MockAPI = function () {
  const api = baseMock();
  const X = () => api._ctx(), R = fn => X().run(fn);
  const partnersOf = u => { const { role, clientsOf, trainersOf, db } = X(); const r = db.users.find(x => x.id === u).role; return r === 'trainer' ? clientsOf(u) : r === 'client' ? trainersOf(u) : []; };
  const canChat = (a, b) => partnersOf(a).includes(+b);
  const fcOut = f => { const { user, exName } = X(); return { ...f, client_name: user(f.client).name, trainer_name: user(f.trainer).name, exercise: exName(f.exercise_id), video_url: f.video ? videoUrls[f.video] || null : null }; };
  const classOut = c => { const { db, me, user } = X(); const bk = db.bookings.filter(b => b.class_id === c.id && b.status !== 'cancelled'), booked = bk.filter(b => b.status === 'booked'), wait = bk.filter(b => b.status === 'waitlist'), mine = bk.find(b => b.user === me);
    return { ...c, trainer_name: user(c.trainer).name, ends: c.starts, booked: booked.length, spots_left: Math.max(0, c.capacity - booked.length), waitlist: wait.length, my_status: mine ? mine.status : null, my_place: mine && mine.status === 'waitlist' ? wait.findIndex(b => b.user === me) + 1 : null, past: c.starts < TH.nowStr(),
      roster: c.trainer === me || X().role() === 'admin' ? bk.map(b => ({ booking_id: b.id, id: b.user, name: user(b.user).name, status: b.status, attended: b.attended })) : null }; };
  const promote = c => { const { db } = X(); const booked = db.bookings.filter(b => b.class_id === c.id && b.status === 'booked').length; if (booked >= c.capacity) return; const w = db.bookings.filter(b => b.class_id === c.id && b.status === 'waitlist').sort((a, b) => a.id - b.id)[0]; if (w) w.status = 'booked'; };
  const visibleClass = c => { const { me, role, trainersOf } = X(); return !c.cancelled && (c.open || c.trainer === me || role() === 'admin' || trainersOf(me).includes(c.trainer)); };

  Object.assign(api, {
    /* chat */
    conversations: () => R(() => { const { db, me, user } = X(); return partnersOf(me).map(p => { const ms = db.messages.filter(m => (m.from === me && m.to === p) || (m.from === p && m.to === me)), last = ms[ms.length - 1];
      return { id: p, name: user(p).name, role: user(p).role, last: last ? { body: last.body, created: last.created, mine: last.from === me } : null, unread: ms.filter(m => m.to === me && !m.read).length }; }).sort((a, b) => ((b.last || {}).created || '') < ((a.last || {}).created || '') ? -1 : 1); }),
    messages: uid => R(() => { const { db, me, user, fail } = X(); uid = +uid; if (!canChat(me, uid)) fail('You can message your trainer or your clients.');
      const ms = db.messages.filter(m => (m.from === me && m.to === uid) || (m.from === uid && m.to === me)); for (const m of ms) if (m.to === me && !m.read) m.read = TH.nowStr();
      return { with: { id: uid, name: user(uid).name, role: user(uid).role }, messages: ms.map(m => ({ id: m.id, mine: m.from === me, body: m.body, created: m.created, read: !!m.read })) }; }),
    sendMessage: (uid, body) => R(() => { const { db, me, id, fail } = X(); body = String(body || '').trim(); if (!body) fail('Type a message.'); if (body.length > 4000) fail('Keep it under 4,000 characters.'); if (!canChat(me, +uid)) fail('You can message your trainer or your clients.');
      db.messages.push({ id: id(), from: me, to: +uid, body, created: TH.nowStr(), read: null }); return true; }),
    unreadCount: () => R(() => { const { db, me } = X(); return db.messages.filter(m => m.to === me && !m.read && canChat(me, m.from)).length; }),

    /* form checks */
    formChecks: () => R(() => { const { db, me, role } = X(); const r = role(); return db.formchecks.filter(f => r === 'trainer' ? f.trainer === me && X().clientsOf(me).includes(f.client) : f.client === me).sort((a, b) => a.created < b.created ? 1 : -1).map(fcOut); }),
    submitFormCheck: d => R(() => { const { db, me, id, fail, trainersOf } = X(); const t = trainersOf(me)[0]; if (!t) fail('Join a trainer to send form checks.'); if (!+d.exercise_id) fail('Pick the exercise.'); if (!d.file) fail('Choose a video.');
      if (!/^video\//.test(d.file.type || '')) fail('That file is not a video.'); if (d.file.size > 100 * 1024 * 1024) fail('Videos can be up to 100 MB. Trim it to the set you want checked.');
      const key = 'v' + id(); videoUrls[key] = URL.createObjectURL(d.file);
      const f = { id: id(), client: me, trainer: t, exercise_id: +d.exercise_id, note: String(d.note || '').slice(0, 500), video: key, created: TH.nowStr(), status: 'waiting', verdict: null, feedback: '', notes: [], reviewed: null }; db.formchecks.push(f); return fcOut(f); }),
    reviewFormCheck: (fid, d) => R(() => { const { db, me, fail } = X(); const f = db.formchecks.find(x => x.id === +fid && x.trainer === me); if (!f) fail('Form check not found.'); if (!TH.VERDICTS[d.verdict]) fail('Pick a verdict.');
      Object.assign(f, { verdict: d.verdict, feedback: String(d.feedback || '').slice(0, 4000), notes: (d.notes || []).filter(n => String(n.text || '').trim()).map(n => ({ t: Math.max(0, Math.round(+n.t || 0)), text: String(n.text).slice(0, 300) })).sort((a, b) => a.t - b.t), status: 'reviewed', reviewed: TH.nowStr() }); return fcOut(f); }),

    /* classes */
    classes: () => R(() => { const { db } = X(); return db.classes.filter(visibleClass).sort((a, b) => a.starts < b.starts ? -1 : 1).map(classOut); }),
    saveClass: d => R(() => { const { db, me, need, fail, id } = X(); need('trainer'); if (!d.title) fail('Name the class.'); if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date || '') || !/^\d{2}:\d{2}$/.test(d.time || '')) fail('Pick a date and start time.');
      const cap = Math.round(+d.capacity); if (!(cap >= 1 && cap <= 200)) fail('Capacity is 1 to 200 people.'); const weeks = Math.min(12, Math.max(1, +d.repeat || 1)), made = [];
      for (let w = 0; w < weeks; w++) { const c = { id: id(), trainer: me, title: String(d.title).slice(0, 80), starts: `${addDays(d.date, 7 * w)} ${d.time}`, duration: Math.max(10, Math.min(240, +d.duration || 60)), capacity: cap, location: String(d.location || '').slice(0, 120), notes: String(d.notes || '').slice(0, 500), open: !!d.open, cancelled: false }; if (c.starts < TH.nowStr()) fail('Pick a time in the future.'); db.classes.push(c); made.push(c.id); }
      return made.length; }),
    cancelClass: cid => R(() => { const { db, me, fail } = X(); const c = db.classes.find(x => x.id === +cid && x.trainer === me); if (!c) fail('Class not found.'); c.cancelled = true; return true; }),
    book: cid => R(() => { const { db, me, fail, id } = X(); const c = db.classes.find(x => x.id === +cid); if (!c || !visibleClass(c)) fail('Class not found.'); if (c.starts < TH.nowStr()) fail('This class has started.');
      const ex = db.bookings.find(b => b.class_id === c.id && b.user === me && b.status !== 'cancelled'); if (ex) fail(ex.status === 'booked' ? 'You\'re already booked.' : 'You\'re already on the waitlist.');
      const full = db.bookings.filter(b => b.class_id === c.id && b.status === 'booked').length >= c.capacity; db.bookings.push({ id: id(), class_id: c.id, user: me, status: full ? 'waitlist' : 'booked', attended: null, created: today() }); return full ? 'waitlist' : 'booked'; }),
    cancelBooking: cid => R(() => { const { db, me, fail } = X(); const c = db.classes.find(x => x.id === +cid); const b = c && db.bookings.find(x => x.class_id === c.id && x.user === me && x.status !== 'cancelled'); if (!b) fail('Booking not found.'); if (c.starts < TH.nowStr()) fail('This class has started.');
      const was = b.status; b.status = 'cancelled'; if (was === 'booked') promote(c); return true; }),
    markAttendance: (bkid, attended) => R(() => { const { db, me, fail } = X(); const b = db.bookings.find(x => x.id === +bkid); const c = b && db.classes.find(x => x.id === b.class_id && x.trainer === me); if (!c) fail('Booking not found.'); b.attended = !!attended; return true; }),
  });
  const modBase = api.moderate;
  api.moderate = async (type, itemId, action) => { if (type === 'report') { const { db } = X(); const rep = db.reports.find(x => x.id === +itemId); if (rep && action === 'remove' && rep.type === 'message') db.messages = db.messages.filter(m => m.id !== rep.target); } return modBase(type, itemId, action); };
  return api;
};

/* ---------- WordPress backend ---------- */
const baseRest = TH.RestAPI;
TH.RestAPI = function (cfg) {
  const api = baseRest(cfg);
  const call = async (method, path, body, form) => { const sep = cfg.root.includes('?') ? '&' : '?';
    const res = await fetch(cfg.root + path.replace('?', sep), { method, credentials: 'same-origin', headers: { 'X-WP-Nonce': cfg.nonce, ...(body && !form ? { 'Content-Type': 'application/json' } : {}) }, body: form || (body ? JSON.stringify(body) : undefined) });
    const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.message || (res.status === 413 ? 'That video is too big for the server.' : 'Something went wrong.')); return data; };
  const G = p => call('GET', p), P = (p, b) => call('POST', p, b || {}), D = p => call('DELETE', p);
  Object.assign(api, {
    conversations: () => G('/messages'),
    messages: uid => G('/messages/' + uid),
    sendMessage: (uid, body) => P('/messages/' + uid, { body }),
    unreadCount: async () => (await G('/messages/unread')).unread,
    formChecks: () => G('/form-checks'),
    submitFormCheck: d => { if (!d.file) return Promise.reject(new Error('Choose a video.')); const f = new FormData(); f.append('video', d.file); f.append('exercise_id', d.exercise_id); f.append('note', d.note || ''); return call('POST', '/form-checks', true, f); },
    reviewFormCheck: (id, d) => P(`/form-checks/${id}/review`, d),
    classes: () => G('/classes'),
    saveClass: async d => (await P('/classes', d)).created,
    cancelClass: id => D('/classes/' + id),
    book: async id => (await P(`/classes/${id}/book`)).status,
    cancelBooking: id => D(`/classes/${id}/book`),
    markAttendance: (bid, attended) => P(`/bookings/${bid}/attendance`, { attended: !!attended }),
  });
  return api;
};

/* ======================= UI ======================= */
const ui = () => TH.ui, A = () => TH.api;
Object.assign(TH.ui ? TH.ui.ICON : {}, {
  coach: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h2M12 14h2M8 17h2"/>',
});
/* Group the coaching screens under one menu item with tabs, so the menu stays short on a phone. */
const GROUPS = {
  coach: { label: 'Coach', tabs: [['messages', 'Messages', 'chat'], ['checkins', 'Check-ins', 'checkins'], ['formchecks', 'Form checks', 'form_checks']] },
  inbox: { label: 'Inbox', tabs: [['tmessages', 'Messages', 'chat'], ['tcheckins', 'Check-ins', 'checkins'], ['tformchecks', 'Form checks', 'form_checks']] },
};
const swapNav = (role, from, item) => { const n = TH.NAV[role], i = n.findIndex(x => x[0] === from); if (i >= 0) n.splice(i, 1, item); else n.splice(1, 0, item); };
const ins = (role, after, items) => { const n = TH.NAV[role], i = n.findIndex(x => x[0] === after); n.splice(i + 1, 0, ...items); };
swapNav('client', 'checkins', ['coach', 'Coach', 'coach']);
swapNav('trainer', 'tcheckins', ['inbox', 'Inbox', 'checkin']);
ins('client', 'coach', [['classes', 'Classes', 'cal']]);
ins('trainer', 'workouts', [['tclasses', 'Classes', 'cal']]);
Object.assign(TH.NAV_MOD, { coach: ['chat', 'checkins', 'form_checks'], inbox: ['chat', 'checkins', 'form_checks'], classes: 'classes', tclasses: 'classes' });
for (const [g, def] of Object.entries(GROUPS)) for (const [v] of def.tabs) TH.SUBVIEWS[v] = g;
TH.SUBVIEWS.cform = 'inbox';
/* ---------- Messages ---------- */
const bubbles = t => t.messages.map((m, i) => { const day = m.created.slice(0, 10), prev = t.messages[i - 1];
  return `${!prev || prev.created.slice(0, 10) !== day ? `<div class="mut sm" style="text-align:center;margin:12px 0 6px">${day === today() ? 'Today' : fmtDate(day, { weekday: 'long', day: 'numeric', month: 'short' })}</div>` : ''}<div style="display:flex;justify-content:${m.mine ? 'flex-end' : 'flex-start'};margin:4px 0"><div style="max-width:72%;padding:9px 12px;border-radius:14px;${m.mine ? 'background:var(--hot);color:#fff;border-bottom-right-radius:4px' : 'background:var(--soft);border-bottom-left-radius:4px'}"><div style="white-space:pre-wrap">${esc(m.body)}</div><div class="sm" style="opacity:.7;text-align:right;margin-top:2px">${TH.fmtTime(m.created)}${m.mine && m.read ? ' · Seen' : ''}${!m.mine ? ` · <button class="linkish" data-report="message:${m.id}" style="background:none;border:0;padding:0;color:inherit;text-decoration:underline;cursor:pointer;font-size:inherit">Report</button>` : ''}</div></div></div>`; }).join('');
const messagesView = async () => {
  const { st, person } = ui(), convs = await A().conversations(), trainer = st.me.role === 'trainer';
  const cur = convs.find(c => c.id === st.tab.chatwith) || convs[0];
  const head = `<div class="head"><div><h1>Messages</h1><p>${trainer ? 'Chat with your clients.' : 'Chat with your coach.'}</p></div>${cur ? '<button class="btn s" data-act="chatrefresh">Refresh</button>' : ''}</div>`;
  if (!convs.length) return head + `<div class="empty">${trainer ? 'Add clients to start chatting.' : 'Join a trainer from Profile to message them.'}</div>`;
  const t = await A().messages(cur.id); st.tab.chatwith = cur.id;
  return head + `<div class="g2" style="grid-template-columns:${convs.length > 1 ? 'minmax(220px,1fr) 2.2fr' : '1fr'}">${convs.length > 1 ? `<div class="card" style="padding:8px"><ul class="list">${convs.map(c => `<li style="cursor:pointer;padding:10px;border-radius:10px;${c.id === cur.id ? 'background:var(--hotbg)' : ''}" data-act="chatwith" data-id="${c.id}">${person(c, c.last ? (c.last.mine ? 'You: ' : '') + c.last.body.slice(0, 38) : 'No messages yet')}${c.unread && c.id !== cur.id ? `<span class="cnt" style="background:var(--hot);color:#fff;border-radius:9px;padding:0 7px;font-size:12px">${c.unread}</span>` : ''}</li>`).join('')}</ul></div>` : ''}
  <div class="card" style="display:flex;flex-direction:column;min-height:420px"><div class="ch">${person(t.with, ui().roleLabel(t.with.role))}</div>
  <div id="chatlog" style="flex:1;overflow:auto;max-height:480px;padding:4px 2px">${bubbles(t) || '<p class="mut" style="text-align:center;margin-top:40px">Say hello 👋</p>'}</div>
  <form data-form="chat" class="row" style="margin-top:10px"><textarea name="body" rows="2" placeholder="Message ${esc(t.with.name.split(' ')[0])}…" style="flex:1;min-height:44px" maxlength="4000"></textarea><button class="btn p">Send</button></form></div></div>`;
};
TH.VIEWS.messages = messagesView; TH.VIEWS.tmessages = messagesView;
TH.ACTIONS.chatwith = d => { ui().st.tab.chatwith = +d.id; return ui().render(); };
TH.ACTIONS.chatrefresh = () => ui().render();
TH.FORMS.chat = async fd => { if (!fd.body.trim()) return; await A().sendMessage(ui().st.tab.chatwith, fd.body); await ui().render(); const l = document.getElementById('chatlog'); if (l) l.scrollTop = l.scrollHeight; document.querySelector('[data-form=chat] textarea')?.focus(); };
document.getElementById('app').addEventListener('click', e => { const li = e.target.closest('li[data-act="chatwith"]'); if (li && !e.target.closest('button')) { e.stopPropagation(); TH.ACTIONS.chatwith(li.dataset); } }, true);
document.getElementById('app').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.closest('[data-form=chat]') && e.target.tagName === 'TEXTAREA') { e.preventDefault(); e.target.form.requestSubmit(); } });
new MutationObserver(() => { const l = document.getElementById('chatlog'); if (l && !l.dataset.s) { l.dataset.s = 1; l.scrollTop = l.scrollHeight; } }).observe(document.getElementById('app'), { childList: true, subtree: true });
setInterval(() => { const st = TH.ui && TH.ui.st; if (st && ['messages', 'tmessages'].includes(st.view) && document.visibilityState === 'visible' && !document.querySelector('[data-form=chat] textarea:focus') && TH.api && !TH.api.demo) ui().render(); }, 20000);

/* ---------- Form checks ---------- */
const fmtSec = s => `${Math.floor(s / 60)}:${pad(s % 60)}`;
const videoBox = f => f.video_url ? `<video src="${esc(f.video_url)}" controls playsinline preload="metadata" data-fcv="${f.id}" style="width:100%;max-height:360px;border-radius:12px;background:#111"></video>` : `<div style="aspect-ratio:16/9;max-height:260px;border-radius:12px;background:#1d2029;color:#cfd3dc;display:grid;place-items:center;text-align:center;padding:16px" class="sm">▶<br>${TH.api.demo ? 'Sample entry. Videos you upload in the demo play here until you close the tab.' : 'Video unavailable'}</div>`;
const fcCard = (f, trainer) => `<div class="card"><div class="ch"><h3>${trainer ? esc(f.client_name) + ' · ' : ''}${esc(f.exercise)}</h3>${f.status === 'reviewed' ? `<span class="pill ${TH.VERDICTS[f.verdict][1]}">${TH.VERDICTS[f.verdict][0]}</span>` : '<span class="pill warn">Waiting for review</span>'}</div>
  <div class="g2" style="align-items:start"><div>${videoBox(f)}<p class="mut sm" style="margin:6px 0 0">Sent ${TH.fmtDT(f.created)}</p>${f.note ? `<p style="margin:6px 0 0">“${esc(f.note)}”</p>` : ''}</div>
  <div>${f.status === 'reviewed' ? `<h3 style="font-size:16px">${trainer ? 'Your feedback' : 'Feedback from ' + esc(f.trainer_name)}</h3><p style="white-space:pre-line">${esc(f.feedback)}</p>${f.notes.length ? `<ul class="list">${f.notes.map(n => `<li><button class="btn s ghost" data-act="seek" data-id="${f.id}" data-t="${n.t}">${fmtSec(n.t)}</button><span style="flex:1;margin-left:8px">${esc(n.text)}</span></li>`).join('')}</ul>` : ''}`
  : trainer ? `<form data-form="fcreview" data-id="${f.id}"><label class="f">Verdict<select name="verdict"><option value="">Choose…</option>${Object.entries(TH.VERDICTS).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join('')}</select></label><label class="f">Feedback<textarea name="feedback" rows="3" placeholder="What to keep, what to change"></textarea></label>
    <div class="sm" style="margin:8px 0 4px"><b>Notes at a time in the video</b> <span class="mut">Pause the video, then add a note at that moment.</span></div><div id="fcn${f.id}"></div><button type="button" class="btn s" data-act="fcnote" data-id="${f.id}">+ Note at current time</button><div class="row end" style="margin-top:10px"><button class="btn p">Send feedback</button></div></form>`
  : '<p class="mut">Your coach will reply here, usually within a day.</p>'}</div></div></div>`;
TH.VIEWS.formchecks = async () => {
  const { st } = ui(), list = await A().formChecks(), exs = await A().exercises();
  return `<div class="head"><div><h1>Form checks</h1><p>Film a set and send it to your coach. They reply with notes pinned to moments in the video.</p></div></div>
  <form class="card" data-form="fcsend"><h3>Send a video</h3><div class="g2" style="margin-top:8px"><label class="f">Exercise<select name="exercise_id" required><option value="">Choose…</option>${exs.filter(e => e.status !== 'pending').map(e => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select></label><label class="f">Video (up to 100 MB)<input name="video" type="file" accept="video/*" capture="environment" required></label></div>
  <label class="f">Anything to look at?<input name="note" maxlength="500" placeholder="e.g. Do my knees cave on the last rep?"></label><div class="row end" style="margin-top:8px"><button class="btn p">Send to coach</button></div></form>
  ${list.map(f => fcCard(f, false)).join('') || '<div class="empty">No form checks yet.</div>'}`;
};
TH.VIEWS.tformchecks = async () => {
  const list = await A().formChecks(), waiting = list.filter(f => f.status === 'waiting');
  return `<div class="head"><div><h1>Form checks</h1><p>Videos from your clients. Pause on a moment and pin a note to it.</p></div></div>
  ${waiting.length ? `<h2 style="margin:4px 0 10px">Waiting (${waiting.length})</h2>${waiting.map(f => fcCard(f, true)).join('')}` : '<div class="card"><span class="pill ok">All reviewed</span></div>'}
  ${list.length > waiting.length ? `<h2 style="margin:18px 0 10px">Reviewed</h2>${list.filter(f => f.status === 'reviewed').map(f => fcCard(f, true)).join('')}` : ''}`;
};
const fcNotes = {};
TH.ACTIONS.fcnote = d => { const v = document.querySelector(`[data-fcv="${d.id}"]`), t = v ? Math.round(v.currentTime) : 0, box = document.getElementById('fcn' + d.id);
  box.insertAdjacentHTML('beforeend', `<div class="row" data-fcnote style="margin-bottom:6px"><input name="t" type="number" min="0" value="${t}" style="width:80px" aria-label="Seconds"><span class="sm">s</span><input name="nt" placeholder="Note" style="flex:1"></div>`); box.lastElementChild.querySelector('[name=nt]').focus(); };
TH.ACTIONS.seek = d => { const v = document.querySelector(`[data-fcv="${d.id}"]`); if (!v) return ui().toast('No video in this sample.'); v.currentTime = +d.t; v.play(); };
TH.FORMS.fcsend = async (fd, f) => { const file = f.video.files[0]; const btn = f.querySelector('button.p'); btn.disabled = true; btn.textContent = 'Uploading…';
  try { await A().submitFormCheck({ exercise_id: fd.exercise_id, note: fd.note, file }); ui().toast('Sent to your coach'); } finally { btn.disabled = false; btn.textContent = 'Send to coach'; } return ui().render(); };
TH.FORMS.fcreview = async (fd, f) => { const notes = [...f.querySelectorAll('[data-fcnote]')].map(x => ({ t: +x.querySelector('[name=t]').value, text: x.querySelector('[name=nt]').value })); await A().reviewFormCheck(+f.dataset.id, { verdict: fd.verdict, feedback: fd.feedback, notes }); ui().toast('Feedback sent'); return ui().render(); };

/* ---------- Classes ---------- */
const classRow = (c, trainer) => `<div class="card" style="margin:0 0 12px"><div class="ch"><div><h3>${esc(c.title)}</h3><p class="mut sm" style="margin:2px 0 0">${TH.fmtDT(c.starts)} · ${c.duration} min · ${esc(c.location || 'Location TBC')}${trainer ? (c.open ? ' · open to everyone' : ' · clients only') : ' · with ' + esc(c.trainer_name)}</p></div></div>
  ${c.notes ? `<p class="sm" style="margin:6px 0 0">${esc(c.notes)}</p>` : ''}
  ${trainer && c.roster ? `<details style="margin-top:8px"${c.past && c.roster.some(r => r.attended == null && r.status === 'booked') ? ' open' : ''}><summary class="sm" style="cursor:pointer">${c.booked} booked${c.waitlist ? ', ' + c.waitlist + ' on the waitlist' : ''}</summary><ul class="list">${c.roster.map(r => `<li><span>${esc(r.name)} ${r.status === 'waitlist' ? '<span class="pill warn">Waitlist</span>' : ''}</span>${c.past && r.status === 'booked' ? `<div class="row"><button class="btn s ${r.attended === true ? 'g' : ''}" data-act="attend" data-id="${r.booking_id}" data-v="1">Came</button><button class="btn s ${r.attended === false ? 'd' : ''}" data-act="attend" data-id="${r.booking_id}" data-v="0">No-show</button></div>` : ''}</li>`).join('') || '<li class="mut">Nobody yet</li>'}</ul></details>` : ''}
  <div class="row clsacts">${c.past ? '<span class="pill">Finished</span>' : `<span class="pill ${c.spots_left ? 'ok' : 'warn'}">${c.spots_left ? c.spots_left + ' of ' + c.capacity + ' spots left' : 'Full' + (c.waitlist ? ' · ' + c.waitlist + ' waiting' : '')}</span>`}
  ${trainer ? (c.past ? '' : `<button class="btn s ghost" data-act="cancelclass" data-id="${c.id}">Cancel class</button>`) : c.past ? '' : c.my_status === 'booked' ? `<span class="pill hot">Booked</span><button class="btn s ghost" data-act="unbook" data-id="${c.id}">Cancel booking</button>` : c.my_status === 'waitlist' ? `<span class="pill warn">Waitlist #${c.my_place}</span><button class="btn s ghost" data-act="unbook" data-id="${c.id}">Leave waitlist</button>` : `<button class="btn ${c.spots_left ? 'p' : ''} s" data-act="book" data-id="${c.id}">${c.spots_left ? 'Book' : 'Join waitlist'}</button>`}</div></div>`;
TH.VIEWS.classes = async () => {
  const list = await A().classes(), up = list.filter(c => !c.past), mine = up.filter(c => c.my_status);
  return `<div class="head"><div><h1>Classes</h1><p>Group sessions run by your coach. Book a spot, or join the waitlist and move up automatically if someone cancels.</p></div></div>
  ${mine.length ? `<h2 style="margin:4px 0 10px">Your bookings</h2>${mine.map(c => classRow(c, false)).join('')}` : ''}
  <h2 style="margin:14px 0 10px">Coming up</h2>${up.filter(c => !c.my_status).map(c => classRow(c, false)).join('') || '<div class="empty">No classes scheduled right now.</div>'}`;
};
TH.VIEWS.tclasses = async () => {
  const list = await A().classes(), up = list.filter(c => !c.past), past = list.filter(c => c.past).reverse().slice(0, 6), next = TH.ymd(new Date(Date.now() + 864e5));
  const att = past.flatMap(c => c.roster.filter(r => r.status === 'booked' && r.attended != null)), rate = att.length ? Math.round(att.filter(r => r.attended).length / att.length * 100) : null;
  return `<div class="head"><div><h1>Classes</h1><p>Run group sessions for your clients. They book in the app; the waitlist fills spots when someone cancels.</p></div></div>
  <div class="stats">${ui().stat(up.length, 'Classes coming up', '', true)}${ui().stat(up.reduce((a, c) => a + c.booked, 0), 'Spots booked')}${ui().stat(rate == null ? '–' : rate + '%', 'Attendance', 'Last 6 classes')}</div>
  <div class="g2" style="grid-template-columns:2fr 1fr;align-items:start"><div><h2 style="margin:0 0 10px">Coming up</h2>${up.map(c => classRow(c, true)).join('') || '<div class="empty">Nothing scheduled.</div>'}
  ${past.length ? `<h2 style="margin:18px 0 10px">Recent</h2>${past.map(c => classRow(c, true)).join('')}` : ''}</div>
  <form class="card" data-form="newclass"><h3>Schedule a class</h3><label class="f" style="margin-top:8px">Name<input name="title" required placeholder="e.g. Saturday bootcamp"></label>
  <div class="g2"><label class="f">Date<input name="date" type="date" value="${next}" required></label><label class="f">Start<input name="time" type="time" value="07:00" required></label><label class="f">Minutes<input name="duration" type="number" value="45" min="10" max="240"></label><label class="f">Spots<input name="capacity" type="number" value="10" min="1" max="200"></label></div>
  <label class="f">Where<input name="location" placeholder="e.g. New Farm Park"></label><label class="f">Notes<textarea name="notes" rows="2" placeholder="What to bring"></textarea></label><label class="f">Repeat weekly for<select name="repeat">${[1, 4, 8, 12].map(n => `<option value="${n}">${n === 1 ? 'Just once' : n + ' weeks'}</option>`).join('')}</select></label><label class="chk" style="margin-top:8px"><input type="checkbox" name="open" value="1"> Open to everyone, not just my clients</label>
  <button class="btn p" style="margin-top:8px">Schedule</button></form></div>`;
};
TH.ACTIONS.book = async d => { const s = await A().book(+d.id); ui().toast(s === 'waitlist' ? 'You\'re on the waitlist. We\'ll book you in if a spot opens.' : 'Booked. See you there!'); return ui().render(); };
TH.ACTIONS.unbook = async d => { if (!(await ui().dialog('Cancel this booking?', 'Your spot goes to the next person on the waitlist.', 'Cancel booking', true))) return; await A().cancelBooking(+d.id); ui().toast('Booking cancelled'); return ui().render(); };
TH.ACTIONS.cancelclass = async d => { if (!(await ui().dialog('Cancel this class?', 'Everyone booked will see it is cancelled.', 'Cancel class', true))) return; await A().cancelClass(+d.id); ui().toast('Class cancelled'); return ui().render(); };
TH.ACTIONS.attend = async d => { await A().markAttendance(+d.id, d.v === '1'); return ui().render(); };
TH.FORMS.newclass = async fd => { const n = await A().saveClass(fd); ui().toast(n > 1 ? `${n} classes scheduled` : 'Class scheduled'); return ui().render(); };

/* ---------- Today: unread messages, next class, new feedback ---------- */
const todayBase = TH.VIEWS.today;
TH.VIEWS.today = async () => {
  const html = await todayBase(), me = ui().st.me; let add = '';
  if (me.modules.chat && me.role === 'client') { const n = await A().unreadCount(); if (n) add += `<div class="card"><div class="ch" style="margin:0"><span><b>${n} new message${n === 1 ? '' : 's'}</b> <span class="mut sm">from your coach</span></span><button class="btn s" data-go="messages">Read</button></div></div>`; }
  if (me.modules.classes && me.role === 'client') { const c = (await A().classes()).find(x => !x.past && x.my_status === 'booked'); if (c) add += `<div class="card"><div class="ch" style="margin:0"><span><span class="mut sm">Next class</span><br><b>${esc(c.title)}</b> <span class="mut sm">${TH.fmtDT(c.starts)} · ${esc(c.location)}</span></span><button class="btn s ghost" data-go="classes">Classes</button></div></div>`; }
  const i = afterHead(html);
  return add ? html.slice(0, i) + add + html.slice(i) : html;
};

/* ---------- Trainer's client page: message button ---------- */
const clientBase = TH.VIEWS.client;
TH.VIEWS.client = async () => {
  const html = await clientBase(), st = ui().st;
  if (!st.me.modules.chat) return html;
  const i = afterHead(html) - 6; // just inside the heading's closing </div>
  return i > 0 ? html.slice(0, i) + `<button class="btn" data-act="msgclient" data-id="${st.p.id}">Message</button>` + html.slice(i) : html;
};
TH.ACTIONS.msgclient = d => { ui().st.tab.chatwith = +d.id; ui().st.tab.inbox = 'tmessages'; return ui().go('tmessages'); };
/* ---------- tabbed groups (wrap last, once every view exists) ---------- */
for (const [g, def] of Object.entries(GROUPS)) {
  TH.VIEWS[g] = async () => { const st = ui().st, on = def.tabs.filter(t => st.me.modules[t[2]]); const pick = on.find(t => t[0] === st.tab[g]) || on[0]; st.view = pick[0]; return TH.VIEWS[pick[0]](); };
  for (const [v, , mod] of def.tabs) {
    const base = TH.VIEWS[v];
    TH.VIEWS[v] = async () => {
      const st = ui().st; if (!st.me.modules[mod]) { st.view = g; return TH.VIEWS[g](); }
      st.tab[g] = v; const html = await base(), unread = st.me.modules.chat ? await A().unreadCount().catch(() => 0) : 0;
      const bar = `<div class="tabs">${def.tabs.filter(t => st.me.modules[t[2]]).map(([k, l]) => `<button class="tab${k === v ? ' on' : ''}" data-go="${k}">${l}${k.endsWith('messages') && unread ? ` <span class="cnt">${unread}</span>` : ''}</button>`).join('')}</div>`;
      const i = afterHead(html); return html.slice(0, i) + bar + html.slice(i);
    };
  }
}

}
