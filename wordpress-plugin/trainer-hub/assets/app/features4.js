TH.priceLabel = p => +p.price ? 'A$' + Number(p.price).toFixed(2) : 'Free';
/* Batch 4 features: social feed, sell programs, trainer marketplace, wearable sync, offline mode. */
{
const TH = window.TH, { esc, today, addDays, fmtDate, round, money } = TH;

/* ---------- shared helpers ---------- */
TH.DEVICES = { apple_health: ['Apple Health', 'phone'], health_connect: ['Health Connect (Android)', 'phone'], garmin: ['Garmin', 'cloud'], fitbit: ['Fitbit', 'cloud'] };
TH.SPECIALTIES = ['Strength', 'Fat loss', 'Hypertrophy', 'Running', 'Hybrid', 'Mobility', 'Pre and postnatal', 'Women 40+', 'Online coaching'];
TH.REPORT_NAMES = Object.assign(TH.REPORT_NAMES || {}, { post: (db, id) => { const p = (db.posts || []).find(x => x.id === id); return p ? '“' + p.body.slice(0, 40) + (p.body.length > 40 ? '…”' : '”') : 'Deleted post'; } });
TH.extraWorkouts = (db, uid) => (db.purchases || []).filter(p => p.user === uid).flatMap(p => ((db.programs || []).find(x => x.id === p.program) || { workouts: [] }).workouts);
const ago = s => TH.ago ? TH.ago(s) : fmtDate(s.slice(0, 10));

/* ---------- demo data ---------- */
TH.SEED_HOOKS.push((db, { ri, wids }) => {
  // The demo shows everything; on a real site the feed and marketplace start switched off.
  db.switches.social_feed = true; db.switches.marketplace = true;
  const at = (d, hm) => `${addDays(today(), d)} ${hm}`;
  const lastSession = u => db.sessions.filter(s => s.user === u).sort((a, b) => a.date < b.date ? 1 : -1)[0];
  db.posts = []; db.comments = []; let pid = 1, cid = 1;
  const P = (user, d, hm, body, extra = {}) => { const p = { id: pid++, user, body, audience: 'everyone', session: null, created: at(d, hm), likes: [], deleted: false, ...extra }; db.posts.push(p); return p; };
  const Cm = (post, user, d, hm, body) => db.comments.push({ id: cid++, post: post.id, user, body, created: at(d, hm), deleted: false });
  const p1 = P(3, -1, '07:20', 'New squat PB this morning! 60 kg for 5 and it felt solid. Thanks @Sam for the knee cue 🙌', { session: (lastSession(3) || {}).id || null, likes: [2, 4, 7, 9] });
  Cm(p1, 2, -1, '08:01', 'Huge! Knees looked great on that last set.'); Cm(p1, 7, -1, '09:15', 'Nice one Mia 💪');
  const p2 = P(2, -2, '06:10', 'Coach tip: if your squat stalls, film one set from the side. Nine times out of ten it is depth or bracing, not strength.', { likes: [3, 4, 5] });
  Cm(p2, 5, -2, '07:40', 'Filming mine tonight!');
  P(7, -3, '17:30', 'Week 4 of the summer cut done. Down 2.1 kg and still lifting heavy. Burrito bowls are carrying me.', { likes: [3, 4], session: (lastSession(7) || {}).id || null });
  P(9, -4, '06:55', 'Beach run club sunrise was unreal today 🌅 8 km easy.', { likes: [8, 3] });
  P(4, -5, '19:05', 'Anyone at Newstead Strength want to train legs on Thursdays?', { audience: 'buddies', likes: [3] });
  P(12, -1, '11:11', 'BEST fat burner on the market, 70% off, DM me now!!!', { likes: [] });
  db.reports.push({ id: 900, type: 'post', target: 6, reporter: 7, reason: 'Spam advertising supplements.', status: 'open', created: today() });
  // Programs for sale
  const sam = Object.values(wids || {});
  db.programs = [
    { id: 1, trainer: 2, title: '6-week strength starter', description: 'Three full sessions a week built around the squat, bench and deadlift. Every set has a target so you always know what to lift. Best for people new to barbells.', price: 49, weeks: 6, workouts: sam.slice(0, 3), status: 'published', created: addDays(today(), -40) },
    { id: 2, trainer: 8, title: 'Hybrid engine: 8 weeks', description: 'Run faster and stay strong. Two interval sessions, one long run and two short lifting days each week.', price: 39, weeks: 8, workouts: [311], status: 'published', created: addDays(today(), -20) },
    { id: 3, trainer: 2, title: 'Glute and core builder', description: 'Draft: four weeks of lower body accessories.', price: 29, weeks: 4, workouts: sam.slice(1, 2), status: 'draft', created: addDays(today(), -2) },
  ];
  db.purchases = [{ id: 1, program: 1, user: 7, amount: 49, created: addDays(today(), -12), ref: 'demo' }, { id: 2, program: 1, user: 13, amount: 49, created: addDays(today(), -5), ref: 'demo' }, { id: 3, program: 2, user: 9, amount: 39, created: addDays(today(), -9), ref: 'demo' }];
  // Marketplace listings + coaching requests
  db.market = { 2: { listed: true, headline: 'Strength coach for busy people', specialties: ['Strength', 'Fat loss', 'Hypertrophy'], location: 'Brisbane CBD', online: true, price_note: 'From A$70 a session, online plans from A$45 a week' },
    8: { listed: true, headline: 'Run faster, stay strong', specialties: ['Running', 'Hybrid', 'Online coaching'], location: 'Gold Coast', online: true, price_note: 'Online coaching from A$40 a week' } };
  db.leads = [{ id: 1, trainer: 2, user: 13, message: 'Hi Sam, I train at CBD Performance Gym and want to get stronger for footy pre-season. Do you have Tuesday evenings?', status: 'pending', created: addDays(today(), -1) }];
  // Wearables
  db.devices = { 3: [{ source: 'apple_health', connected: addDays(today(), -40), last_sync: at(0, '06:31') }], 7: [{ source: 'garmin', connected: addDays(today(), -90), last_sync: at(0, '05:58') }] };
  db.wearable = [];
  for (const [u, base, src] of [[3, 8200, 'apple_health'], [7, 11500, 'garmin']]) for (let d = 30; d >= 0; d--) {
    const date = addDays(today(), -d), wk = TH.dow(date) >= 6, steps = d === 0 ? 3100 : Math.round(base * (wk ? 1.2 : 1) * (0.7 + ri(0, 60) / 100));
    db.wearable.push({ user: u, date, source: src, steps, active_kj: Math.round(steps * 0.17 + ri(200, 900)), resting_hr: u === 3 ? 58 + ri(0, 4) - Math.floor((30 - d) / 12) : 51 + ri(0, 3), sleep_h: d === 0 ? null : round(6.2 + ri(0, 22) / 10, 1) });
  }
});

/* ---------- demo backend ---------- */
const baseMock = TH.MockAPI;
TH.MockAPI = function () {
  const api = baseMock();
  const X = () => api._ctx(), R = fn => X().run(fn);
  const isBuddy = (a, b) => (X().db.buddies || []).some(x => x.status === 'accepted' && ((x.from === a && x.to === b) || (x.from === b && x.to === a)));
  const blocked = (a, b) => (X().db.buddies || []).some(x => x.status === 'blocked' && ((x.from === a && x.to === b) || (x.from === b && x.to === a)));
  const canSeePost = p => { const { me, role } = X(); return !p.deleted && !blocked(me, p.user) && (p.user === me || role() === 'admin' || p.audience === 'everyone' || isBuddy(me, p.user) || X().clientsOf(p.user).includes(me)); };
  const postOut = p => { const { db, me, user } = X(); const s = p.session ? db.sessions.find(x => x.id === p.session) : null;
    return { id: p.id, user: p.user, name: user(p.user).name, role: user(p.user).role, photo: (db.photos || {})[p.user] || null, body: p.body, audience: p.audience, created: p.created, likes: p.likes.length, liked: p.likes.includes(me), mine: p.user === me,
      workout: s ? { title: (db.workouts.find(w => w.id === s.workout) || {}).title || 'Workout', sets: s.sets.length, volume: Math.round(s.sets.reduce((a, x) => a + x.kg * x.reps, 0)), date: s.date.slice(0, 10) } : null,
      comments: db.comments.filter(c => c.post === p.id && !c.deleted && !blocked(me, c.user)).map(c => ({ id: c.id, user: c.user, name: user(c.user).name, body: c.body, created: c.created, mine: c.user === me })) }; };
  const progOut = p => { const { db, me, user } = X(); const sales = db.purchases.filter(x => x.program === p.id);
    return { ...p, trainer_name: user(p.trainer).name, workout_titles: p.workouts.map(w => (db.workouts.find(x => x.id === w) || {}).title).filter(Boolean), owned: sales.some(x => x.user === me), mine: p.trainer === me, sales: p.trainer === me ? sales.length : undefined, revenue: p.trainer === me ? sales.reduce((a, x) => a + x.amount, 0) : undefined }; };
  const listing = t => X().db.market[t] || { listed: false, headline: '', specialties: [], location: '', online: false, price_note: '' };
  const trainerCard = t => { const { db, user } = X(); const m = listing(t); return { id: t, name: user(t).name, bio: user(t).bio || '', ...m, clients: X().clientsOf(t).length, programs: db.programs.filter(p => p.trainer === t && p.status === 'published').map(progOut) }; };
  const days = (u, n) => X().db.wearable.filter(w => w.user === u && w.date >= addDays(today(), -n + 1)).sort((a, b) => a.date < b.date ? -1 : 1);

  Object.assign(api, {
    /* feed */
    feed: scope => R(() => { const { db, me } = X(); return db.posts.filter(canSeePost).filter(p => scope !== 'buddies' || p.user === me || isBuddy(me, p.user)).sort((a, b) => a.created < b.created ? 1 : -1).slice(0, 50).map(postOut); }),
    createPost: d => R(() => { const { db, me, id, fail } = X(); const body = String(d.body || '').trim(); if (!body) fail('Write something first.'); if (body.length > 2000) fail('Keep posts under 2,000 characters.');
      const s = d.attach ? db.sessions.filter(x => x.user === me).sort((a, b) => a.date < b.date ? 1 : -1)[0] : null; db.posts.push({ id: id(), user: me, body, audience: d.audience === 'buddies' ? 'buddies' : 'everyone', session: s ? s.id : null, created: TH.nowStr(), likes: [], deleted: false }); return true; }),
    likePost: pid => R(() => { const { db, me } = X(); const p = db.posts.find(x => x.id === +pid); if (!p || !canSeePost(p)) X().fail('Post not found.'); p.likes = p.likes.includes(me) ? p.likes.filter(x => x !== me) : [...p.likes, me]; return p.likes.includes(me); }),
    commentPost: (pid, body) => R(() => { const { db, me, id, fail } = X(); const p = db.posts.find(x => x.id === +pid); if (!p || !canSeePost(p)) fail('Post not found.'); body = String(body || '').trim(); if (!body) fail('Write a comment.'); db.comments.push({ id: id(), post: p.id, user: me, body: body.slice(0, 1000), created: TH.nowStr(), deleted: false }); return true; }),
    deletePost: pid => R(() => { const { db, me, role } = X(); const p = db.posts.find(x => x.id === +pid); if (!p || (p.user !== me && role() !== 'admin')) X().fail('You cannot delete this post.'); p.deleted = true; return true; }),
    deleteComment: cid => R(() => { const { db, me, role } = X(); const c = db.comments.find(x => x.id === +cid); if (!c || (c.user !== me && role() !== 'admin')) X().fail('You cannot delete this comment.'); c.deleted = true; return true; }),

    /* programs */
    programs: () => R(() => { const { db, me, role } = X(); const r = role(); return db.programs.filter(p => r === 'trainer' ? p.trainer === me : p.status === 'published').map(progOut); }),
    saveProgram: d => R(() => { const { db, me, need, fail, id } = X(); need('trainer'); if (!d.title) fail('Name the program.'); const price = d.free ? 0 : round(+d.price, 2); if (!(price === 0 || (price >= 5 && price <= 999))) fail('Price it between A$5 and A$999, or make it free.');
      const mineW = db.workouts.filter(w => w.author === me && !w.deleted).map(w => w.id), ws = (d.workouts || []).map(Number).filter(w => mineW.includes(w)); if (!ws.length) fail('Add at least one of your workouts.');
      let p = d.id && db.programs.find(x => x.id === +d.id && x.trainer === me); if (!p) { p = { id: id(), trainer: me, created: today(), status: 'draft' }; db.programs.push(p); }
      Object.assign(p, { title: String(d.title).slice(0, 80), description: String(d.description || '').slice(0, 2000), price, weeks: Math.max(1, Math.min(52, +d.weeks || 4)), workouts: ws, status: d.publish ? 'published' : p.status }); return progOut(p); }),
    setProgramStatus: (pid, status) => R(() => { const { db, me } = X(); const p = db.programs.find(x => x.id === +pid && x.trainer === me); if (!p) X().fail('Program not found.'); p.status = status === 'published' ? 'published' : 'draft'; return true; }),
    buyProgram: pid => R(() => { const { db, me, id, fail, role } = X(); if (!['client', 'solo'].includes(role())) fail('Only members can buy programs.'); const p = db.programs.find(x => x.id === +pid && x.status === 'published'); if (!p) fail('Program not found.');
      if (db.purchases.some(x => x.program === p.id && x.user === me)) fail('You already own this program.'); db.purchases.push({ id: id(), program: p.id, user: me, amount: p.price, created: today(), ref: +p.price ? 'demo' : 'free' }); return { mode: +p.price ? 'stub' : 'free' }; }),
    programSales: () => R(() => { const { db, me, need, user } = X(); need('trainer'); const mine = db.programs.filter(p => p.trainer === me).map(p => p.id);
      return db.purchases.filter(x => mine.includes(x.program)).sort((a, b) => a.created < b.created ? 1 : -1).map(x => ({ ...x, buyer: user(x.user).name, title: db.programs.find(p => p.id === x.program).title })); }),

    /* marketplace */
    trainers: q => R(() => { const { db, user } = X(); q = String(q || '').toLowerCase(); return db.users.filter(u => u.role === 'trainer' && u.status === 'active' && listing(u.id).listed).map(u => trainerCard(u.id))
      .filter(t => !q || [t.name, t.headline, t.location, ...t.specialties].join(' ').toLowerCase().includes(q)); }),
    trainer: tid => R(() => { const t = trainerCard(+tid); if (!t.listed) X().fail('Trainer not found.'); const { db, me } = X(); const l = db.leads.find(x => x.trainer === +tid && x.user === me && x.status === 'pending'); return { ...t, requested: !!l, coached: X().trainersOf(me).includes(+tid) }; }),
    requestCoaching: (tid, message) => R(() => { const { db, me, id, fail, role, trainersOf } = X(); if (!['client', 'solo'].includes(role())) fail('Only members can request coaching.'); if (trainersOf(me).includes(+tid)) fail('They already coach you.');
      if (db.leads.some(x => x.trainer === +tid && x.user === me && x.status === 'pending')) fail('You already asked. They will reply soon.'); if (!String(message || '').trim()) fail('Tell them a little about your goals.');
      db.leads.push({ id: id(), trainer: +tid, user: me, message: String(message).slice(0, 1000), status: 'pending', created: today() }); return true; }),
    myListing: () => R(() => { X().need('trainer'); return listing(X().me); }),
    saveListing: d => R(() => { const { db, me, need } = X(); need('trainer'); db.market[me] = { listed: !!d.listed, headline: String(d.headline || '').slice(0, 80), specialties: (d.specialties || []).filter(s => TH.SPECIALTIES.includes(s)), location: String(d.location || '').slice(0, 80), online: !!d.online, price_note: String(d.price_note || '').slice(0, 120) }; return db.market[me]; }),
    leads: () => R(() => { const { db, me, need, user } = X(); need('trainer'); return db.leads.filter(x => x.trainer === me).sort((a, b) => (a.status === 'pending') === (b.status === 'pending') ? (a.created < b.created ? 1 : -1) : a.status === 'pending' ? -1 : 1).map(x => ({ ...x, name: user(x.user).name, role: user(x.user).role })); }),
    answerLead: (lid, accept) => R(() => { const { db, me, fail, user } = X(); const l = db.leads.find(x => x.id === +lid && x.trainer === me && x.status === 'pending'); if (!l) fail('Request not found.');
      l.status = accept ? 'accepted' : 'declined'; if (accept) { const u = user(l.user); u.role = 'client'; const ex = db.links.find(k => k.trainer === me && k.client === u.id); if (ex) ex.status = 'active'; else db.links.push({ trainer: me, client: u.id, status: 'active', created: today() }); } return true; }),

    /* wearables */
    activity: (uid, n = 30) => R(() => { const { db, me, canView, fail } = X(); uid = +uid || me; if (!canView(uid)) fail('You cannot see this person.'); const d = days(uid, n), last7 = d.slice(-7), avg = (a, k) => { const v = a.map(x => x[k]).filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
      return { devices: (db.devices[uid] || []).map(x => ({ ...x, name: TH.DEVICES[x.source][0] })), days: d, today: d.find(x => x.date === today()) || null, avg_steps_7: avg(last7, 'steps'), avg_sleep_7: avg(last7, 'sleep_h'), resting_hr: avg(last7, 'resting_hr'), resting_hr_prev: avg(d.slice(-14, -7), 'resting_hr') }; }),
    connectDevice: src => R(() => { const { db, me, fail } = X(); if (!TH.DEVICES[src]) fail('Unknown device.'); db.devices[me] = (db.devices[me] || []).filter(x => x.source !== src); db.devices[me].push({ source: src, connected: today(), last_sync: TH.nowStr() });
      if (!db.wearable.some(w => w.user === me)) for (let d = 13; d >= 0; d--) { const steps = d ? 6000 + Math.round(Math.random() * 6000) : 2400; db.wearable.push({ user: me, date: addDays(today(), -d), source: src, steps, active_kj: Math.round(steps * 0.17 + 400), resting_hr: 60 + Math.round(Math.random() * 4), sleep_h: d ? round(6 + Math.random() * 2.4, 1) : null }); }
      return true; }),
    disconnectDevice: src => R(() => { const { db, me } = X(); db.devices[me] = (db.devices[me] || []).filter(x => x.source !== src); return true; }),
  });
  const moderateBase = api.moderate;
  api.moderate = async (type, itemId, action) => { if (type === 'report') { const { db } = X(); const rep = db.reports.find(x => x.id === +itemId); if (rep && action === 'remove' && rep.type === 'post') { const p = db.posts.find(x => x.id === rep.target); if (p) p.deleted = true; } } return moderateBase(type, itemId, action); };
  return api;
};

/* ---------- WordPress backend ---------- */
const baseRest = TH.RestAPI;
TH.RestAPI = function (cfg) {
  const api = baseRest(cfg);
  const call = async (method, path, body) => { const sep = cfg.root.includes('?') ? '&' : '?';
    const res = await fetch(cfg.root + path.replace('?', sep), { method, credentials: 'same-origin', headers: { 'X-WP-Nonce': cfg.nonce, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.message || 'Something went wrong.'); return data; };
  const G = p => call('GET', p), P = (p, b) => call('POST', p, b || {}), D = p => call('DELETE', p), U = (p, b) => call('PUT', p, b || {});
  Object.assign(api, {
    feed: scope => G('/feed?scope=' + (scope || 'everyone')),
    createPost: d => P('/feed', d),
    likePost: async id => (await P(`/feed/${id}/like`)).liked,
    commentPost: (id, body) => P(`/feed/${id}/comments`, { body }),
    deletePost: id => D('/feed/' + id),
    deleteComment: id => D('/feed/comments/' + id),
    programs: () => G('/programs'),
    saveProgram: d => P('/programs', d),
    setProgramStatus: (id, status) => P(`/programs/${id}/status`, { status }),
    buyProgram: async id => { const r = await P(`/programs/${id}/buy`, { return_url: location.href.split('#')[0] }); if (r.url && !['stub', 'free'].includes(r.mode)) location.href = r.url; return r; },
    programSales: () => G('/programs/sales'),
    trainers: q => G('/marketplace?q=' + encodeURIComponent(q || '')),
    trainer: id => G('/marketplace/' + id),
    requestCoaching: (id, message) => P(`/marketplace/${id}/request`, { message }),
    myListing: () => G('/marketplace/listing'),
    saveListing: d => U('/marketplace/listing', d),
    leads: () => G('/marketplace/requests'),
    answerLead: (id, accept) => P(`/marketplace/requests/${id}`, { accept: !!accept }),
    activity: (uid, n) => G(`/wearables?user_id=${uid || 0}&days=${n || 30}`),
    connectDevice: () => Promise.reject(new Error('Connect devices from the Trainer Hub phone app. It syncs Apple Health, Health Connect, Garmin and Fitbit here.')),
    disconnectDevice: src => D('/wearables/devices/' + src),
  });
  return api;
};

/* ---------- Offline mode: queue changes, replay when back online ---------- */
const QKEY = 'trainer-hub-offline-queue';
const queue = { get: () => { try { return JSON.parse(localStorage.getItem(QKEY)) || []; } catch (e) { return []; } }, set: q => { try { localStorage.setItem(QKEY, JSON.stringify(q)); } catch (e) {} } };
const isNetErr = e => e && (e.name === 'TypeError' || /network|fetch|offline/i.test(e.message || ''));
TH.simOffline = false;
const QUEUEABLE = { logSession: 'Workout', logFood: 'Food entry', addWeighin: 'Weigh-in', toggleHabit: 'Habit tick' };
function withOffline(api) {
  const real = {};
  for (const k of Object.keys(QUEUEABLE)) {
    real[k] = api[k];
    api[k] = async (...args) => {
      if (k === 'logSession' && args[0] && !args[0].client_ref) args[0] = { ...args[0], client_ref: 'q-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) };
      if (k === 'logFood' && args[0] && !args[0].client_ref) args[0] = { ...args[0], client_ref: 'q-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) };
      const on = TH.ui && TH.ui.st && TH.ui.st.me ? TH.ui.st.me.modules.offline : true;
      try { if (TH.simOffline || !navigator.onLine) throw new TypeError('offline'); return await real[k](...args); }
      catch (e) { if (!on || !isNetErr(e)) throw e; const q = queue.get(); q.push({ k, args, at: TH.nowStr() }); queue.set(q); return k === 'logSession' ? { queued: true, sets: (args[0].sets || []).length, pbs: [] } : k === 'toggleHabit' ? true : { queued: true }; }
    };
  }
  api.flushQueue = async () => { if (TH.simOffline || !navigator.onLine) return 0; const q = queue.get(); let done = 0; const left = [];
    for (const item of q) { try { await real[item.k](...item.args); done++; } catch (e) { if (isNetErr(e)) { left.push(item); } } } // a change the server rejects is dropped, a network failure stays queued
    queue.set(left); return done; };
  api.queued = () => queue.get();
  return api;
}
const mockBase4 = TH.MockAPI;
TH.MockAPI = function () { const api = mockBase4(); const ids = Object.keys(QUEUEABLE); for (const k of ids) { const f = api[k]; api[k] = (...a) => TH.simOffline ? Promise.reject(new TypeError('offline')) : f(...a); } return withOffline(api); };
const restBase4 = TH.RestAPI;
TH.RestAPI = function (cfg) {
  // Keep a copy of every page of data you've opened, so the app still shows it with no signal.
  if (!window.__thFetch) { const f = window.fetch.bind(window); window.__thFetch = f; const CK = 'trainer-hub-cache:';
    window.fetch = async (url, opt = {}) => { const get = !opt.method || opt.method === 'GET', mine = String(url).startsWith(cfg.root);
      try { const r = await f(url, opt); if (get && mine && r.ok) { const txt = await r.clone().text(); try { localStorage.setItem(CK + url, txt); } catch (e) { for (const k of Object.keys(localStorage)) if (k.startsWith(CK)) localStorage.removeItem(k); } } return r; }
      catch (e) { const c = get && mine ? localStorage.getItem(CK + url) : null; if (c != null) return new Response(c, { status: 200, headers: { 'Content-Type': 'application/json', 'X-TH-Offline': '1' } }); throw e; } };
  }
  return withOffline(restBase4(cfg));
};
const flush = async () => { if (!TH.api || !TH.api.flushQueue || !queue.get().length) return; const n = await TH.api.flushQueue(); if (n && TH.ui) { TH.ui.toast(`Back online. Synced ${n} change${n === 1 ? '' : 's'}.`); TH.ui.render(); } };
window.addEventListener('online', flush);
setTimeout(flush, 1500);
const chipBase = TH.topChip;
TH.topChip = async me => { const q = queue.get(), off = TH.simOffline || !navigator.onLine;
  const chip = q.length || off ? `<button class="btn s ghost" data-act="syncnow" title="Changes made offline are saved on this device and sent when you're back online"><span class="pill ${off ? 'warn' : 'ok'}">${off ? 'Offline' : 'Online'}</span>${q.length ? ` ${q.length} waiting to sync` : ''}</button>` : '';
  return chip + (chipBase ? await chipBase(me) : ''); };
TH.ACTIONS.syncnow = async () => { if (TH.simOffline || !navigator.onLine) return TH.ui.toast('Still offline. Your changes are saved on this device.'); await flush(); };

/* ======================= UI ======================= */
const ui = () => TH.ui, A = () => TH.api;
Object.assign(TH.ui ? TH.ui.ICON : {}, {
  feed: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  store: '<path d="M4 8h16l-1.5 12h-13z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  market: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
});
const ins = (role, after, items) => { const n = TH.NAV[role], i = n.findIndex(x => x[0] === after); n.splice(i < 0 ? n.length - 1 : i + 1, 0, ...items); };
ins('client', 'buddies', [['feed', 'Feed', 'feed']]); ins('client', 'classes', [['store', 'Programs', 'store']]);
ins('solo', 'buddies', [['feed', 'Feed', 'feed']]); ins('solo', 'workouts', [['store', 'Programs', 'store'], ['market', 'Find a trainer', 'market']]);
ins('trainer', 'tclasses', [['tprograms', 'Programs', 'store'], ['tmarket', 'Marketplace', 'market']]); ins('trainer', 'tchallenges', [['feed', 'Feed', 'feed']]);
Object.assign(TH.NAV_MOD, { feed: 'social_feed', store: 'sell_programs', tprograms: 'sell_programs', market: 'marketplace', tmarket: 'marketplace' });
Object.assign(TH.SUBVIEWS, { program: 'store', trainerpage: 'market', pedit: 'tprograms' });

/* ---------- Feed ---------- */
const postCard = p => `<div class="card"><div class="ch">${ui().person({ id: p.user, name: p.name, photo: p.photo }, `${p.role === 'trainer' ? 'Coach · ' : ''}${ago(p.created)}${p.audience === 'buddies' ? ' · buddies only' : ''}`)}<div class="row">${p.mine || ui().st.me.role === 'admin' ? `<button class="btn s ghost" data-act="delpost" data-id="${p.id}">Delete</button>` : `<button class="btn s ghost" data-report="post:${p.id}">Report</button>`}</div></div>
  <p style="white-space:pre-wrap;margin:4px 0 10px">${esc(p.body)}</p>
  ${p.workout ? `<div style="padding:10px 12px;border:1px solid var(--line);border-radius:12px;margin-bottom:10px" class="row"><span class="pill hot">Workout</span><b>${esc(p.workout.title)}</b><span class="mut sm">${p.workout.sets} sets · ${p.workout.volume.toLocaleString('en-AU')} kg lifted · ${fmtDate(p.workout.date)}</span></div>` : ''}
  <div class="row"><button class="btn s ${p.liked ? 'p' : ''}" data-act="like" data-id="${p.id}" aria-pressed="${p.liked}">👏 ${p.likes || ''}</button><span class="mut sm">${p.comments.length} comment${p.comments.length === 1 ? '' : 's'}</span></div>
  ${p.comments.length ? `<ul class="list" style="margin-top:8px">${p.comments.map(c => `<li style="align-items:flex-start"><span><b>${esc(c.name)}</b> ${esc(c.body)} <span class="mut sm">· ${ago(c.created)}</span></span>${c.mine || ui().st.me.role === 'admin' ? `<button class="btn s ghost" data-act="delcomment" data-id="${c.id}" aria-label="Delete comment">✕</button>` : ''}</li>`).join('')}</ul>` : ''}
  <form data-form="comment" data-id="${p.id}" class="row" style="margin-top:8px"><input name="body" placeholder="Write a comment…" style="flex:1" maxlength="1000"><button class="btn s">Reply</button></form></div>`;
TH.VIEWS.feed = async () => {
  const { st, seg } = ui(), scope = st.tab.fscope || 'everyone', posts = await A().feed(scope);
  return `<div class="head"><div><h1>Feed</h1><p>Share wins, ask questions and cheer each other on. Report anything that doesn't belong.</p></div>${st.me.modules.gym_buddies ? seg('fscope', [['everyone', 'Everyone'], ['buddies', 'Buddies']], scope) : ''}</div>
  <form class="card" data-form="post"><textarea name="body" rows="3" placeholder="Share a win, a question or a tip…" maxlength="2000"></textarea><div class="row" style="margin-top:8px;justify-content:space-between"><div class="row">${['client', 'solo'].includes(st.me.role) ? '<label class="chk"><input type="checkbox" name="attach"> Attach my last workout</label>' : ''}<select name="audience" style="width:auto"><option value="everyone">Everyone</option>${st.me.modules.gym_buddies ? '<option value="buddies">Buddies only</option>' : ''}</select></div><button class="btn p">Post</button></div></form>
  ${posts.map(postCard).join('') || '<div class="empty">Nothing here yet. Be the first to post.</div>'}`;
};
TH.FORMS.post = async fd => { await A().createPost({ body: fd.body, audience: fd.audience, attach: !!fd.attach }); ui().toast('Posted'); return ui().render(); };
TH.FORMS.comment = async (fd, f) => { await A().commentPost(+f.dataset.id, fd.body); return ui().render(); };
TH.ACTIONS.like = async d => { await A().likePost(+d.id); return ui().render(); };
TH.ACTIONS.delpost = async d => { if (!(await ui().dialog('Delete this post?', 'It disappears from the feed for everyone.', 'Delete', true))) return; await A().deletePost(+d.id); ui().toast('Deleted'); return ui().render(); };
TH.ACTIONS.delcomment = async d => { await A().deleteComment(+d.id); ui().toast('Comment deleted'); return ui().render(); };

/* ---------- Programs: store for members ---------- */
const progCard = (p, cta = true) => `<div class="card" style="margin:0;display:flex;flex-direction:column"><div class="ch" style="margin-bottom:4px"><h3>${esc(p.title)}</h3><span class="num" style="font-size:22px">${TH.priceLabel(p)}</span></div><p class="mut sm" style="margin:0 0 8px">by ${esc(p.trainer_name)} · ${p.weeks} weeks · ${p.workout_titles.length} workout${p.workout_titles.length === 1 ? '' : 's'}</p><p class="sm" style="flex:1;margin:0 0 10px">${esc(p.description)}</p>
  ${cta ? (p.owned ? '<div class="row"><span class="pill ok">Owned</span><button class="btn s" data-go="today">Train it now</button></div>' : `<div class="row"><button class="btn p s" data-act="buyprog" data-id="${p.id}">${+p.price ? `Buy for ${money(p.price)}` : 'Get it free'}</button><button class="btn s ghost" data-go="program" data-id="${p.id}">Details</button></div>`) : ''}</div>`;
TH.VIEWS.store = async () => {
  const list = await A().programs(), owned = list.filter(p => p.owned);
  return `<div class="head"><div><h1>Programs</h1><p>Ready-made training plans from our coaches. Buy once, keep it forever. The workouts land in your app straight away.</p></div></div>
  ${owned.length ? `<h2 style="margin:4px 0 10px">Yours</h2><div class="g3">${owned.map(p => progCard(p)).join('')}</div>` : ''}
  <h2 style="margin:18px 0 10px">Browse</h2><div class="g3">${list.filter(p => !p.owned).map(p => progCard(p)).join('') || '<div class="empty">No programs for sale yet.</div>'}</div>
  <p class="mut sm" style="margin-top:14px">On the website, payment goes through Stripe. In the iPhone and Android apps, purchases go through the App Store or Google Play.</p>`;
};
TH.VIEWS.program = async () => { const p = (await A().programs()).find(x => x.id === ui().st.p.id); if (!p) return '<div class="empty">Program not found.</div>';
  return `<button class="btn s ghost" data-go="store">← Programs</button><div class="head" style="margin-top:8px"><div><h1>${esc(p.title)}</h1><p>by ${esc(p.trainer_name)} · ${p.weeks} weeks</p></div>${p.owned ? '<span class="pill ok">Owned</span>' : `<button class="btn p" data-act="buyprog" data-id="${p.id}">${+p.price ? `Buy for ${money(p.price)}` : 'Get it free'}</button>`}</div>
  <div class="g2"><div class="card"><h3>About</h3><p>${esc(p.description)}</p></div><div class="card"><h3>What's inside</h3><ul class="list">${p.workout_titles.map(t => `<li><span>${esc(t)}</span><span class="pill">Workout</span></li>`).join('')}</ul></div></div>`; };
TH.ACTIONS.buyprog = async d => { const p = (await A().programs()).find(x => x.id === +d.id); if (!+p.price) { await A().buyProgram(+d.id); ui().toast('Added to your programs. Pick a start date to put it on your calendar.'); return ui().render(); } if (!(await ui().dialog(`Buy ${p.title}?`, `${money(p.price)}, one-off. ${A().demo ? 'Demo mode: no card is charged.' : 'You will pay securely with Stripe.'}`, 'Buy'))) return;
  const r = await A().buyProgram(+d.id); if (r.mode === 'stub') { ui().toast('Bought. The workouts are in your app now.'); return ui().render(); } };

/* ---------- Programs: trainer side ---------- */
TH.VIEWS.tprograms = async () => {
  const [list, sales] = await Promise.all([A().programs(), A().programSales()]), rev = sales.reduce((a, s) => a + s.amount, 0), m30 = sales.filter(s => s.created >= addDays(today(), -30));
  return `<div class="head"><div><h1>Programs</h1><p>Package your workouts into a program and sell it to anyone on Trainer Hub.</p></div><button class="btn p" data-act="newprog">New program</button></div>
  <div class="stats">${ui().stat(money(rev), 'Total sales', `${sales.length} sold`, true)}${ui().stat(money(m30.reduce((a, s) => a + s.amount, 0)), 'Last 30 days', `${m30.length} sold`)}${ui().stat(list.filter(p => p.status === 'published').length, 'On sale')}</div>
  <div class="g2" style="grid-template-columns:2fr 1fr;align-items:start"><div>${list.map(p => `<div class="card"><div class="ch"><div><h3>${esc(p.title)}</h3><p class="mut sm" style="margin:2px 0 0">${TH.priceLabel(p)} · ${p.weeks} weeks · ${p.workout_titles.map(esc).join(', ')}</p></div><div class="row">${p.status === 'published' ? (+p.price ? '<span class="pill ok">On sale</span>' : '<span class="pill ok">Free · published</span>') : '<span class="pill">Draft</span>'}<button class="btn s" data-act="editprog" data-id="${p.id}">Edit</button><button class="btn s ${p.status === 'published' ? 'ghost' : 'p'}" data-act="progstatus" data-id="${p.id}" data-v="${p.status === 'published' ? 'draft' : 'published'}">${p.status === 'published' ? 'Take off sale' : 'Publish'}</button></div></div><p class="sm" style="margin:0">${+p.price ? `${p.sales} sold · ${money(p.revenue)}` : `${p.sales} member${p.sales === 1 ? '' : 's'} added it`}</p></div>`).join('') || '<div class="empty">No programs yet.</div>'}</div>
  <div class="card"><h3>Recent sales</h3><ul class="list">${sales.slice(0, 10).map(s => `<li><span><b>${esc(s.buyer)}</b><br><span class="mut sm">${esc(s.title)} · ${fmtDate(s.created)}</span></span><b>${money(s.amount)}</b></li>`).join('') || '<li class="mut">No sales yet</li>'}</ul><p class="mut sm" style="margin:8px 0 0">Stripe and app-store fees come off these amounts.</p></div></div>`;
};
TH.ACTIONS.newprog = () => { ui().st.pedit = { id: 0, title: '', description: '', price: 39, weeks: 6, workouts: [] }; return ui().go('pedit'); };
TH.ACTIONS.editprog = async d => { const p = (await A().programs()).find(x => x.id === +d.id); ui().st.pedit = JSON.parse(JSON.stringify(p)); return ui().go('pedit'); };
TH.ACTIONS.progstatus = async d => { await A().setProgramStatus(+d.id, d.v); ui().toast(d.v === 'published' ? 'Program is on sale' : 'Taken off sale'); return ui().render(); };
TH.VIEWS.pedit = async () => { const p = ui().st.pedit, ws = await A().workouts();
  return `<button class="btn s ghost" data-go="tprograms">← Programs</button><div class="head" style="margin-top:8px"><h1>${p.id ? 'Edit program' : 'New program'}</h1></div>
  <form data-form="prog"><div class="card"><label class="f">Name<input name="title" value="${esc(p.title)}" required></label><label class="f">Description<textarea name="description" rows="4">${esc(p.description)}</textarea></label><div class="g2"><label class="f">Price (A$)<input name="price" type="number" min="5" max="999" step="1" value="${p.price}"></label><label class="f">Length (weeks)<input name="weeks" type="number" min="1" max="52" value="${p.weeks}"></label></div></div>
  <div class="card"><h3>Workouts in this program</h3><div style="display:grid;gap:8px;margin-top:8px">${ws.map(w => `<label class="chk"><input type="checkbox" name="w${w.id}" ${p.workouts.includes(w.id) ? 'checked' : ''}> ${esc(w.title)} <span class="mut sm">${w.items.length} exercises</span></label>`).join('') || '<span class="mut">Build a workout first.</span>'}</div></div>
  <div class="row end"><button class="btn" name="go" value="draft">Save draft</button><button class="btn p" name="go" value="publish">Save and publish</button></div></form>`; };
TH.FORMS.prog = async (fd, f) => { const pub = document.activeElement && document.activeElement.value === 'publish';
  const workouts = [...f.querySelectorAll('input[type=checkbox]')].filter(x => x.checked).map(x => +x.name.slice(1));
  await A().saveProgram({ id: ui().st.pedit.id, title: fd.title, description: fd.description, price: fd.price, weeks: fd.weeks, workouts, publish: pub }); ui().toast(pub ? 'Saved and on sale' : 'Draft saved'); return ui().go('tprograms'); };

/* ---------- Marketplace ---------- */
TH.VIEWS.market = async () => { const { st } = ui(), list = await A().trainers(st.tab.mq || '');
  return `<div class="head"><div><h1>Find a trainer</h1><p>Browse coaches on Trainer Hub. Send a request and they'll get back to you in the app.</p></div></div>
  <form data-form="msearch" class="row" style="margin-bottom:12px"><input name="q" type="search" value="${esc(st.tab.mq || '')}" placeholder="Search by name, suburb or goal, e.g. running" style="max-width:360px;flex:1"><button class="btn">Search</button></form>
  <div class="g3">${list.map(t => `<div class="card" style="margin:0;cursor:pointer" data-go="trainerpage" data-id="${t.id}">${ui().person(t, t.location + (t.online ? ' · online too' : ''))}<h3 style="margin:10px 0 4px">${esc(t.headline)}</h3><div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:8px">${t.specialties.map(s => `<span class="pill">${esc(s)}</span>`).join('')}</div><p class="mut sm" style="margin:0">${esc(t.price_note)}${t.programs.length ? ` · ${t.programs.length} program${t.programs.length === 1 ? '' : 's'} for sale` : ''}</p></div>`).join('') || '<div class="empty">No trainers match.</div>'}</div>`; };
TH.FORMS.msearch = fd => { ui().st.tab.mq = fd.q; return ui().render(); };
TH.VIEWS.trainerpage = async () => { const t = await A().trainer(ui().st.p.id);
  return `<button class="btn s ghost" data-go="market">← All trainers</button><div class="head" style="margin-top:8px">${ui().person(t, t.location + (t.online ? ' · online coaching available' : ''))}</div>
  <div class="g2" style="align-items:start"><div class="card"><h2 style="margin:0 0 6px">${esc(t.headline)}</h2><p>${esc(t.bio)}</p><div class="row" style="flex-wrap:wrap;gap:6px">${t.specialties.map(s => `<span class="pill">${esc(s)}</span>`).join('')}</div><p class="sm" style="margin:12px 0 0"><b>Pricing:</b> ${esc(t.price_note)}</p><p class="mut sm" style="margin:4px 0 0">${t.clients} active client${t.clients === 1 ? '' : 's'}</p></div>
  ${t.coached ? '<div class="card"><span class="pill ok">Your coach</span></div>' : t.requested ? '<div class="card"><span class="pill warn">Request sent</span> <span class="mut sm">They\'ll reply in the app.</span></div>' : `<form class="card" data-form="lead" data-id="${t.id}"><h3>Ask about coaching</h3><textarea name="message" rows="4" placeholder="Your goals, when you train, and anything they should know" style="margin-top:8px"></textarea><button class="btn p" style="margin-top:8px">Send request</button></form>`}</div>
  ${t.programs.length ? `<h2 style="margin:18px 0 10px">Programs by ${esc(t.name.split(' ')[0])}</h2><div class="g3">${t.programs.map(p => progCard(p)).join('')}</div>` : ''}`; };
TH.FORMS.lead = async (fd, f) => { await A().requestCoaching(+f.dataset.id, fd.message); ui().toast('Request sent'); return ui().render(); };
TH.VIEWS.tmarket = async () => { const [l, leads] = await Promise.all([A().myListing(), A().leads()]), open = leads.filter(x => x.status === 'pending');
  return `<div class="head"><div><h1>Marketplace</h1><p>List yourself in the trainer directory so members can find you and ask for coaching.</p></div></div>
  <div class="g2" style="align-items:start"><div><div class="card"><div class="ch"><h3>Coaching requests</h3>${open.length ? `<span class="pill hot">${open.length} new</span>` : ''}</div>${leads.length ? `<ul class="list">${leads.map(x => `<li style="align-items:flex-start"><div style="flex:1"><b>${esc(x.name)}</b> <span class="mut sm">${fmtDate(x.created)}</span><p class="sm" style="margin:4px 0 0">${esc(x.message)}</p></div>${x.status === 'pending' ? `<div class="row"><button class="btn s" data-act="lead" data-id="${x.id}" data-v="0">Decline</button><button class="btn g s" data-act="lead" data-id="${x.id}" data-v="1">Take them on</button></div>` : `<span class="pill ${x.status === 'accepted' ? 'ok' : ''}">${x.status === 'accepted' ? 'Now a client' : 'Declined'}</span>`}</li>`).join('')}</ul>` : '<p class="mut">No requests yet.</p>'}</div></div>
  <form class="card" data-form="listing"><h3>Your listing</h3><label class="chk" style="margin:8px 0"><input type="checkbox" name="listed" ${l.listed ? 'checked' : ''}> Show me in the trainer directory</label>
  <label class="f">Headline<input name="headline" value="${esc(l.headline)}" maxlength="80" placeholder="e.g. Strength coach for busy people"></label><label class="f">Where you train<input name="location" value="${esc(l.location)}" placeholder="Suburb or city"></label><label class="chk" style="margin:8px 0"><input type="checkbox" name="online" ${l.online ? 'checked' : ''}> I coach online too</label>
  <label class="f">Pricing note<input name="price_note" value="${esc(l.price_note)}" placeholder="e.g. From A$70 a session"></label><div class="sm" style="margin:8px 0 4px"><b>Specialties</b></div><div class="row" style="flex-wrap:wrap;gap:10px">${TH.SPECIALTIES.map(s => `<label class="chk"><input type="checkbox" name="sp:${esc(s)}" ${l.specialties.includes(s) ? 'checked' : ''}> ${esc(s)}</label>`).join('')}</div><button class="btn p" style="margin-top:12px">Save listing</button></form></div>`; };
TH.FORMS.listing = async (fd, f) => { await A().saveListing({ listed: !!fd.listed, headline: fd.headline, location: fd.location, online: !!fd.online, price_note: fd.price_note, specialties: [...f.querySelectorAll('input[name^="sp:"]')].filter(x => x.checked).map(x => x.name.slice(3)) }); ui().toast('Listing saved'); return ui().render(); };
TH.ACTIONS.lead = async d => { await A().answerLead(+d.id, d.v === '1'); ui().toast(d.v === '1' ? 'Added as your client' : 'Declined'); return ui().render(); };

/* ---------- Wearables: activity on Progress, Profile and the trainer's client page ---------- */
async function activityCard(uid, own) {
  const a = await A().activity(uid, 30);
  if (!a.devices.length && !a.days.length) return own ? `<div class="card"><h3>Activity</h3><p class="mut">Connect Apple Health, Health Connect, Garmin or Fitbit in Profile to see steps, sleep and resting heart rate here.</p></div>` : '';
  const hr = a.resting_hr != null && a.resting_hr_prev != null ? round(a.resting_hr - a.resting_hr_prev, 1) : null;
  return `<div class="card"><div class="ch"><h3>Activity from ${a.devices.map(d => esc(d.name)).join(', ') || 'devices'}</h3><span class="mut sm">${a.devices[0] ? 'Synced ' + ago(a.devices[0].last_sync) : ''}</span></div>
  <div class="stats">${ui().stat(a.today ? a.today.steps.toLocaleString('en-AU') : '–', 'Steps today', '', true)}${ui().stat(a.avg_steps_7 ? Math.round(a.avg_steps_7).toLocaleString('en-AU') : '–', 'Steps a day', 'Last 7 days')}${ui().stat(a.avg_sleep_7 ? round(a.avg_sleep_7, 1) + ' h' : '–', 'Sleep a night', 'Last 7 days')}${ui().stat(a.resting_hr ? Math.round(a.resting_hr) + ' bpm' : '–', 'Resting heart rate', hr == null ? '' : (hr <= 0 ? '▼ ' : '▲ ') + Math.abs(hr) + ' vs week before')}</div>
  ${ui().fig('steps' + uid, { label: 'Daily steps', unit: ' steps', lines: [{ name: 'Steps', color: '#0f9d8a', dots: true, area: true, points: a.days.map(d => ({ x: d.date, y: d.steps })) }] }, 200)}</div>`;
}
const progressBase = TH.VIEWS.progress;
TH.VIEWS.progress = async () => { const html = await progressBase(), me = ui().st.me; return me.modules.wearables ? html + await activityCard(me.id, true) : html; };
const clientBase4 = TH.VIEWS.client;
TH.VIEWS.client = async () => { const html = await clientBase4(), st = ui().st, p = await A().person(st.p.id); return p.modules.wearables ? html + await activityCard(p.id, false) : html; };
const profileBase = TH.VIEWS.profile;
TH.VIEWS.profile = async () => {
  let html = await profileBase(); const me = ui().st.me;
  if (me.modules.wearables && ['client', 'solo'].includes(me.role)) { const a = await A().activity(me.id, 1), on = a.devices.map(d => d.source);
    html += `<div class="card"><h3>Connected devices</h3><p class="mut sm">Steps, sleep, resting heart rate and workouts sync in the background. Your coach can see the totals.</p><ul class="list">${Object.entries(TH.DEVICES).map(([k, [n, kind]]) => `<li><span><b>${esc(n)}</b>${on.includes(k) ? ` <span class="pill ok">Connected</span> <span class="mut sm">synced ${ago(a.devices.find(d => d.source === k).last_sync)}</span>` : kind === 'phone' ? ' <span class="mut sm">connects from the phone app</span>' : ''}</span>${on.includes(k) ? `<button class="btn s ghost" data-act="devoff" data-v="${k}">Disconnect</button>` : `<button class="btn s" data-act="devon" data-v="${k}">Connect</button>`}</li>`).join('')}</ul></div>`; }
  if (me.modules.offline && A().demo) html += `<div class="card"><h3>Offline mode</h3><p class="mut sm">Workouts, food, weigh-ins and habit ticks you log with no signal are saved on the device and sent when you're back online. Try it: switch off the connection, log something, then switch it back on.</p><label class="chk"><input type="checkbox" id="simoff" ${TH.simOffline ? 'checked' : ''}> Pretend I have no signal</label></div>`;
  return html;
};
TH.ACTIONS.devon = async d => { await A().connectDevice(d.v); ui().toast(`${TH.DEVICES[d.v][0]} connected`); return ui().render(); };
TH.ACTIONS.devoff = async d => { await A().disconnectDevice(d.v); ui().toast('Disconnected'); return ui().render(); };
TH.CHANGES.simoff = async t => { TH.simOffline = t.checked; if (!t.checked) { await flush(); } ui().toast(t.checked ? 'Offline. Changes now wait on this device.' : 'Back online'); return ui().render(); };
}
